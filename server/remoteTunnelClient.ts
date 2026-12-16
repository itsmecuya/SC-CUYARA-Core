import crypto from 'node:crypto';
import http from 'node:http';
import { WebSocket } from 'ws';
import { sanitizeRemoteTextForBrowser, type RemoteControlManager } from './remoteControlManager.ts';
import { sanitizeLogText } from './logger.ts';

const INITIAL_BACKOFF_MS = 1_500;
const MAX_BACKOFF_MS = 120_000;
const HEARTBEAT_INTERVAL_MS = 45_000;
const PONG_TIMEOUT_MS = 15_000;
const REGISTER_ACK_TIMEOUT_MS = 10_000;
const MAX_HTTP_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_RELAY_BODY_BYTES = 8 * 1024 * 1024;
const CHUNK_THRESHOLD_B64_CHARS = 520_000;
const CHUNK_B64_SIZE = 440_000;
const MAX_PENDING_WS_FRAMES_PER_STREAM = 64;
const MAX_PENDING_WS_BYTES_PER_STREAM = 512 * 1024;

interface ChunkedHttpRequestBuffer {
  method: string;
  path: string;
  headers: Record<string, unknown>;
  clientIp: string;
  chunks: string[];
  totalB64Len: number;
}

interface PendingLocalWsEntry {
  frames: Array<{ data: Buffer | string; isBinary: boolean }>;
  bytes: number;
  closeFrame?: { code: number; reason: string };
}

export interface RemoteTunnelClientOptions {
  remoteManager: RemoteControlManager;
  getLocalPort: () => number;
  internalTunnelSecret: string;
  onTelemetryEvent?: (event: {
    eventType: string;
    message: string;
    severity?: 'INFO' | 'WARN' | 'ERROR';
    outcome?: 'SUCCESS' | 'FAILED' | 'INFO';
  }) => void;
}

export function toRelayWsUrl(rawUrl: string, hostId?: string): string {
  const parsed = new URL(rawUrl.trim());
  const wsProto =
    parsed.protocol === 'https:'
      ? 'wss:'
      : parsed.protocol === 'http:'
        ? 'ws:'
        : parsed.protocol;
  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (!pathname.endsWith('/ws/relay-host')) {
    pathname = `${pathname}/ws/relay-host`;
  }
  const params = new URLSearchParams(parsed.search);
  params.delete('secret');
  if (hostId && hostId.trim()) {
    params.set('hostId', hostId.trim().toLowerCase());
  }
  const qs = params.toString();
  return `${wsProto}//${parsed.host}${pathname}${qs ? `?${qs}` : ''}`;
}

export class RemoteTunnelClient {
  private readonly remoteManager: RemoteControlManager;
  private readonly getLocalPort: () => number;
  private readonly internalTunnelSecret: string;
  private readonly onTelemetryEvent?: RemoteTunnelClientOptions['onTelemetryEvent'];

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private registerAckTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly localWsStreams = new Map<string, WebSocket>();
  private readonly pendingLocalWsFrames = new Map<string, PendingLocalWsEntry>();
  private readonly pendingChunkedRequests = new Map<string, ChunkedHttpRequestBuffer>();
  private stopped = false;
  private networkOnline = true;
  private lastTransportSignature: string | null = null;
  private lastConfigSignature: string | null = null;
  private permanentAuthError: string | null = null;
  private awaitingPong = false;
  private lastPingSentAtMs = 0;
  private connectAttemptSeq = 0;
  private backoffAttempt = 0;
  private activeHttpRequests = 0;

  constructor(options: RemoteTunnelClientOptions) {
    this.remoteManager = options.remoteManager;
    this.getLocalPort = options.getLocalPort;
    this.internalTunnelSecret = options.internalTunnelSecret;
    this.onTelemetryEvent = options.onTelemetryEvent;
  }

  start(): void {
    this.stopped = false;
    this.syncWithConfig();
  }

  private buildConfigSignature(): string {
    const cfg = this.remoteManager.getInternalRelayConfig();
    const secretDigest = cfg.relaySecret
      ? crypto.createHash('sha256').update(cfg.relaySecret).digest('hex').slice(0, 12)
      : '';
    return `${cfg.enabled}|${cfg.mode}|${cfg.relayUrl}|${cfg.hostId}|${cfg.hostLabel}|${secretDigest}`;
  }

  syncWithConfig(): void {
    const cfg = this.remoteManager.getInternalRelayConfig();
    const nextConfigSig = this.buildConfigSignature();
    const configChanged =
      this.lastConfigSignature !== null && this.lastConfigSignature !== nextConfigSig;
    this.lastConfigSignature = nextConfigSig;

    if (configChanged) {
      this.permanentAuthError = null;
      this.backoffAttempt = 0;
    }

    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) {
      const disabledByOwner = !cfg.enabled || cfg.mode === 'DISABLED';
      this.teardownSocketOnly(disabledByOwner);
      this.clearReconnectTimer();
      this.permanentAuthError = null;
      if (disabledByOwner) {
        this.remoteManager.updateTunnelTelemetry({
          state: 'DISABLED',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: null,
        });
      }
      return;
    }

    if (!this.networkOnline) {
      this.teardownSocketOnly();
      this.clearReconnectTimer();
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host sedang offline — tunnel menunggu internet.',
      });
      return;
    }

    if (
      !configChanged &&
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (configChanged) {
      this.clearReconnectTimer();
      this.teardownSocketOnly();
    }
    this.connectNow();
  }

  reconnectNow(): void {
    this.clearReconnectTimer();
    this.teardownSocketOnly();
    this.backoffAttempt = 0;
    this.permanentAuthError = null;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) return;
    if (!this.networkOnline) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host sedang offline — tunnel menunggu internet.',
      });
      return;
    }
    this.connectNow();
  }

  onNetworkStateChange(state: { online: boolean; transport?: string; reason?: string }): void {
    const prevOnline = this.networkOnline;
    this.networkOnline = Boolean(state.online);
    const transportSig = String(state.transport || (this.networkOnline ? 'ONLINE' : 'NONE'))
      .trim()
      .toUpperCase();
    const transportChanged =
      this.lastTransportSignature !== null && this.lastTransportSignature !== transportSig;
    this.lastTransportSignature = transportSig;

    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) {
      return;
    }

    if (!this.networkOnline) {
      const wasActive = Boolean(this.socket || this.reconnectTimer);
      this.clearReconnectTimer();
      this.teardownSocketOnly();
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host offline — tunnel dijeda untuk hemat baterai & kuota.',
      });
      if (prevOnline || wasActive) {
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_PAUSED_OFFLINE',
          message: `Tunnel remote dijeda karena jaringan HP host offline (${state.reason || transportSig}).`,
          severity: 'INFO',
          outcome: 'INFO',
        });
      }
      return;
    }

    // Online: do not burn retries if auth credentials were permanently rejected until config/manual reconnect
    if (this.permanentAuthError) return;

    const socketHealthy = Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
    if (!socketHealthy || transportChanged || this.awaitingPong || !prevOnline) {
      this.onTelemetryEvent?.({
        eventType: 'REMOTE_TUNNEL_NETWORK_RECOVERY',
        message: `Jaringan HP host pulih (${transportSig}); menyambungkan ulang tunnel remote.`,
        severity: 'INFO',
        outcome: 'INFO',
      });
      this.reconnectNow();
    }
  }

  onNetworkRecovered(): void {
    this.onNetworkStateChange({
      online: true,
      transport: this.lastTransportSignature || 'ONLINE',
      reason: 'network_recovered',
    });
  }

  stop(): void {
    this.stopped = true;
    this.permanentAuthError = null;
    this.clearReconnectTimer();
    this.teardownSocketOnly();
    this.remoteManager.updateTunnelTelemetry({
      state: 'DISCONNECTED',
      connected: false,
      connectedSinceMs: null,
      nextRetryDelayMs: null,
      activeTunneledHttpRequests: 0,
      activeTunneledWsStreams: 0,
    });
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearPongTimer(): void {
    this.awaitingPong = false;
    if (this.pongTimer !== null) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }
  }

  private clearRegisterAckTimer(): void {
    if (this.registerAckTimer !== null) {
      clearTimeout(this.registerAckTimer);
      this.registerAckTimer = null;
    }
  }

  private teardownSocketOnly(disabledByOwner = false): void {
    this.clearPongTimer();
    this.clearRegisterAckTimer();
    this.pendingChunkedRequests.clear();
    this.pendingLocalWsFrames.clear();
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (disabledByOwner && this.socket && this.socket.readyState === WebSocket.OPEN) {
      for (const streamId of this.localWsStreams.keys()) {
        try {
          this.socket.send(
            JSON.stringify({
              type: 'ws_close',
              streamId,
              code: 4001,
              reason: 'REMOTE_DISABLED',
            })
          );
        } catch {
          // Ignore send error during shutdown
        }
      }
    }
    for (const localWs of this.localWsStreams.values()) {
      try {
        localWs.close(disabledByOwner ? 4001 : 1001, disabledByOwner ? 'REMOTE_DISABLED' : 'TUNNEL_CLOSED');
      } catch {
        localWs.terminate();
      }
    }
    this.localWsStreams.clear();
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledWsStreams: 0,
    });
    if (this.socket) {
      const staleSocket = this.socket;
      this.socket = null;
      try {
        staleSocket.removeAllListeners();
        staleSocket.on('error', () => {});
        if (staleSocket.readyState === WebSocket.OPEN) {
          staleSocket.close(1000, 'CLIENT_STOP');
        } else {
          staleSocket.terminate();
        }
      } catch {
        try {
          staleSocket.terminate();
        } catch {
          // Ignore
        }
      }
    }
  }

  private scheduleReconnect(reason: string): void {
    if (this.stopped || this.permanentAuthError) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!this.networkOnline) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host offline — menunggu koneksi kembali.',
      });
      return;
    }
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.autoReconnect) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: reason,
      });
      return;
    }
    this.clearReconnectTimer();
    const baseDelay = Math.min(
      MAX_BACKOFF_MS,
      Math.round(INITIAL_BACKOFF_MS * Math.pow(1.8, this.backoffAttempt))
    );
    const jitterMs = Math.floor(Math.random() * 400);
    const delayMs = Math.min(MAX_BACKOFF_MS, baseDelay + jitterMs);
    this.backoffAttempt = Math.min(this.backoffAttempt + 1, 10);
    const prevStatus = this.remoteManager.getTunnelStatus();
    this.remoteManager.updateTunnelTelemetry({
      state: 'RECONNECTING',
      connected: false,
      connectedSinceMs: null,
      reconnectCount: prevStatus.reconnectCount + 1,
      nextRetryDelayMs: delayMs,
      lastError: reason,
    });
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectNow();
    }, delayMs);
    if (typeof (this.reconnectTimer as { unref?: () => void }).unref === 'function') {
      (this.reconnectTimer as { unref: () => void }).unref();
    }
  }

  private connectNow(): void {
    if (this.stopped || !this.networkOnline || this.permanentAuthError) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) return;

    let wsUrl: string;
    try {
      wsUrl = toRelayWsUrl(cfg.relayUrl, cfg.hostId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'URL relay tidak valid.';
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        nextRetryDelayMs: null,
        lastError: msg,
      });
      return;
    }

    this.teardownSocketOnly();
    const attemptSeq = ++this.connectAttemptSeq;

    this.remoteManager.updateTunnelTelemetry({
      state: 'CONNECTING',
      connected: false,
      lastAttemptAtMs: Date.now(),
      nextRetryDelayMs: null,
    });

    const ws = new WebSocket(wsUrl, {
      handshakeTimeout: 12_000,
      headers: {
        'x-cuyara-relay-secret': cfg.relaySecret,
        'x-cuyara-host-label': cfg.hostLabel || 'CUYARA Host',
      },
    });
    this.socket = ws;

    ws.on('open', () => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) {
        ws.terminate();
        return;
      }
      this.clearRegisterAckTimer();
      this.registerAckTimer = setTimeout(() => {
        if (this.socket === ws && attemptSeq === this.connectAttemptSeq) {
          this.remoteManager.updateTunnelTelemetry({
            lastError: 'Relay tidak merespons handshake register_ack tepat waktu — menyambung ulang.',
          });
          try {
            ws.terminate();
          } catch {
            // Ignore
          }
        }
      }, REGISTER_ACK_TIMEOUT_MS);
      if (typeof (this.registerAckTimer as { unref?: () => void }).unref === 'function') {
        (this.registerAckTimer as { unref: () => void }).unref();
      }
      ws.send(
        JSON.stringify({
          type: 'register',
          hostId: cfg.hostId,
          hostSecret: cfg.relaySecret,
          hostLabel: cfg.hostLabel,
        })
      );
    });

    ws.on('unexpected-response', (_req, res) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      const code = res.statusCode || 0;
      if (code === 401 || code === 403 || code === 400) {
        this.permanentAuthError = `HTTP_${code}`;
        const friendly =
          code === 401 || code === 403
            ? `Autentikasi Relay ditolak (HTTP ${code}). Pastikan CUYARA_RELAY_SECRET di Worker sama dengan Relay Secret di Host.`
            : `Relay menolak Host ID "${cfg.hostId}" (HTTP ${code}).`;
        this.teardownSocketOnly();
        this.remoteManager.updateTunnelTelemetry({
          state: 'ERROR',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: friendly,
        });
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_AUTH_REJECTED',
          message: friendly,
          severity: 'ERROR',
          outcome: 'FAILED',
        });
      }
    });

    ws.on('message', (raw) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'register_ack') {
        this.clearRegisterAckTimer();
        if (msg.ok) {
          const connectedAt = Date.now();
          this.backoffAttempt = 0;
          this.permanentAuthError = null;
          this.remoteManager.updateTunnelTelemetry({
            state: 'CONNECTED',
            connected: true,
            connectedSinceMs: connectedAt,
            lastConnectedAtMs: connectedAt,
            lastError: null,
            nextRetryDelayMs: null,
          });
          this.onTelemetryEvent?.({
            eventType: 'REMOTE_TUNNEL_CONNECTED',
            message: `Tunnel remote aktif ke relay (${cfg.hostId}).`,
            severity: 'INFO',
            outcome: 'SUCCESS',
          });
          this.startHeartbeat(ws, attemptSeq);
        } else {
          const errCode = String(msg.error || 'REGISTER_REJECTED');
          this.permanentAuthError = errCode;
          this.remoteManager.updateTunnelTelemetry({
            state: 'ERROR',
            connected: false,
            connectedSinceMs: null,
            nextRetryDelayMs: null,
            lastError: `Relay menolak registrasi (${errCode}). Periksa Relay Secret / Host ID lalu klik Simpan atau Reconnect.`,
          });
          ws.close(4003, errCode);
        }
        return;
      }

      if (msg.type === 'pong') {
        this.clearPongTimer();
        const now = Date.now();
        const rawTs = Number(msg.ts);
        const sentTs = Number.isFinite(rawTs) && rawTs > 0 ? rawTs : this.lastPingSentAtMs;
        this.remoteManager.updateTunnelTelemetry({
          lastPingMs: now,
          latencyMs: sentTs > 0 ? Math.max(0, now - sentTs) : 0,
        });
        return;
      }

      if (msg.type === 'http_request_start') {
        const reqId = String(msg.reqId ?? '');
        if (reqId) {
          this.pendingChunkedRequests.set(reqId, {
            method: String(msg.method ?? 'GET').toUpperCase(),
            path: String(msg.path ?? '/'),
            headers:
              msg.headers && typeof msg.headers === 'object'
                ? (msg.headers as Record<string, unknown>)
                : {},
            clientIp: String(msg.clientIp ?? ''),
            chunks: [],
            totalB64Len: 0,
          });
        }
        return;
      }

      if (msg.type === 'http_request_chunk') {
        const reqId = String(msg.reqId ?? '');
        const entry = this.pendingChunkedRequests.get(reqId);
        if (!entry) return;
        const chunkB64 = typeof msg.chunkB64 === 'string' ? msg.chunkB64 : '';
        entry.totalB64Len += chunkB64.length;
        if (Math.ceil((entry.totalB64Len * 3) / 4) > MAX_RELAY_BODY_BYTES) {
          this.pendingChunkedRequests.delete(reqId);
          this.sendHttpResponseFrames(ws, reqId, 413, { 'content-type': 'application/json' }, Buffer.from(JSON.stringify({ error: 'Payload permintaan melebihi batas 8 MB relay.' })));
          return;
        }
        entry.chunks.push(chunkB64);
        return;
      }

      if (msg.type === 'http_request_end') {
        const reqId = String(msg.reqId ?? '');
        const entry = this.pendingChunkedRequests.get(reqId);
        this.pendingChunkedRequests.delete(reqId);
        if (entry) {
          void this.handleTunneledHttpRequest(ws, {
            reqId,
            method: entry.method,
            path: entry.path,
            headers: entry.headers,
            clientIp: entry.clientIp,
            bodyB64: entry.chunks.join(''),
          });
        }
        return;
      }

      if (msg.type === 'http_request' || msg.type === 'http_req') {
        void this.handleTunneledHttpRequest(ws, msg);
        return;
      }

      if (msg.type === 'ws_open') {
        this.handleTunneledWsOpen(ws, msg);
        return;
      }

      if (msg.type === 'ws_frame' || msg.type === 'ws_data') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (!localWs) return;
        const isBinary = Boolean(msg.isBinary);
        let payload: Buffer | string | null = null;
        if (isBinary && typeof msg.dataB64 === 'string') {
          payload = Buffer.from(msg.dataB64, 'base64');
        } else if (typeof msg.data === 'string') {
          payload = msg.data;
        } else if (typeof msg.dataB64 === 'string') {
          payload = Buffer.from(msg.dataB64, 'base64').toString('utf8');
        }
        if (payload === null) return;
        if (localWs.readyState === WebSocket.OPEN) {
          localWs.send(payload, { binary: isBinary });
        } else if (localWs.readyState === WebSocket.CONNECTING) {
          const pending = this.pendingLocalWsFrames.get(streamId) ?? { frames: [], bytes: 0 };
          const payloadSize = typeof payload === 'string' ? Buffer.byteLength(payload, 'utf8') : payload.length;
          if (
            pending.frames.length < MAX_PENDING_WS_FRAMES_PER_STREAM &&
            pending.bytes + payloadSize <= MAX_PENDING_WS_BYTES_PER_STREAM
          ) {
            pending.frames.push({ data: payload, isBinary });
            pending.bytes += payloadSize;
            this.pendingLocalWsFrames.set(streamId, pending);
          }
        }
        return;
      }

      if (msg.type === 'ws_close') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (localWs) {
          const closeCode = Number(msg.code) || 1000;
          const closeReason = String(msg.reason ?? '').slice(0, 120);
          if (localWs.readyState === WebSocket.CONNECTING) {
            const pending = this.pendingLocalWsFrames.get(streamId) ?? { frames: [], bytes: 0 };
            pending.closeFrame = { code: closeCode, reason: closeReason };
            this.pendingLocalWsFrames.set(streamId, pending);
            return;
          }
          this.localWsStreams.delete(streamId);
          this.pendingLocalWsFrames.delete(streamId);
          this.remoteManager.updateTunnelTelemetry({
            activeTunneledWsStreams: this.localWsStreams.size,
          });
          try {
            localWs.close(closeCode, closeReason);
          } catch {
            localWs.terminate();
          }
        }
      }
    });

    ws.on('error', (err) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      if (this.permanentAuthError) return;
      const msg = sanitizeLogText(err?.message || 'Tunnel socket error');
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        lastError: msg,
      });
    });

    ws.on('close', (code, reason) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      const wasConnected = this.remoteManager.getTunnelStatus().connected;
      this.teardownSocketOnly();
      if (wasConnected) {
        this.remoteManager.updateTunnelTelemetry({
          lastDisconnectedAtMs: Date.now(),
        });
      }
      const reasonText = sanitizeLogText(reason?.toString() || `code ${code}`);

      if (code === 4003 || this.permanentAuthError) {
        if (!this.permanentAuthError) {
          this.permanentAuthError = reasonText;
        }
        this.remoteManager.updateTunnelTelemetry({
          state: 'ERROR',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: `Autentikasi relay ditolak (${reasonText}). Perbaiki konfigurasi sebelum menyambung ulang.`,
        });
        return;
      }

      if (!this.stopped) {
        const safeReasonForTelemetry = sanitizeRemoteTextForBrowser(reasonText) || reasonText;
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_DISCONNECTED',
          message: `Tunnel remote terputus (${safeReasonForTelemetry})${this.networkOnline ? ', menjadwalkan reconnect.' : ' (offline).'}`,
          severity: 'WARN',
          outcome: 'INFO',
        });
        this.scheduleReconnect(`Koneksi tunnel terputus (${reasonText})`);
      }
    });
  }

  private startHeartbeat(ws: WebSocket, attemptSeq: number): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
    }
    this.clearPongTimer();
    this.heartbeatTimer = setInterval(() => {
      if (
        this.socket !== ws ||
        attemptSeq !== this.connectAttemptSeq ||
        ws.readyState !== WebSocket.OPEN
      ) {
        return;
      }
      if (this.awaitingPong) {
        // Previous ping still unanswered -> stale zombie socket
        ws.terminate();
        return;
      }
      this.awaitingPong = true;
      this.lastPingSentAtMs = Date.now();
      // Exact payload matches Cloudflare Durable Object setWebSocketAutoResponse('{"type":"ping"}', '{"type":"pong"}')
      ws.send('{"type":"ping"}');
      this.pongTimer = setTimeout(() => {
        if (
          this.awaitingPong &&
          this.socket === ws &&
          attemptSeq === this.connectAttemptSeq
        ) {
          this.remoteManager.updateTunnelTelemetry({
            lastError: 'Heartbeat pong timeout dari relay — menyambung ulang tunnel.',
          });
          try {
            ws.terminate();
          } catch {
            // Ignore
          }
        }
      }, PONG_TIMEOUT_MS);
      if (typeof (this.pongTimer as { unref?: () => void }).unref === 'function') {
        (this.pongTimer as { unref: () => void }).unref();
      }
    }, HEARTBEAT_INTERVAL_MS);
    if (typeof (this.heartbeatTimer as { unref?: () => void }).unref === 'function') {
      (this.heartbeatTimer as { unref: () => void }).unref();
    }
  }

  private sendHttpResponseFrames(
    tunnelWs: WebSocket,
    reqId: string,
    status: number,
    headers: Record<string, string>,
    body: Buffer
  ): void {
    if (tunnelWs.readyState !== WebSocket.OPEN) return;
    const bodyB64 = body.length > 0 ? body.toString('base64') : '';
    if (bodyB64.length <= CHUNK_THRESHOLD_B64_CHARS) {
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response',
          reqId,
          status,
          headers,
          bodyB64,
        })
      );
      return;
    }
    tunnelWs.send(
      JSON.stringify({
        type: 'http_response_start',
        reqId,
        status,
        headers,
      })
    );
    for (let offset = 0; offset < bodyB64.length; offset += CHUNK_B64_SIZE) {
      if (tunnelWs.readyState !== WebSocket.OPEN) return;
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response_chunk',
          reqId,
          chunkB64: bodyB64.slice(offset, offset + CHUNK_B64_SIZE),
        })
      );
    }
    if (tunnelWs.readyState === WebSocket.OPEN) {
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response_end',
          reqId,
        })
      );
    }
  }

  private async handleTunneledHttpRequest(
    tunnelWs: WebSocket,
    msg: Record<string, unknown>
  ): Promise<void> {
    const reqId = String(msg.reqId ?? '');
    if (!reqId) return;
    const localPort = this.getLocalPort();
    if (!localPort || localPort <= 0) {
      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        503,
        { 'content-type': 'application/json' },
        Buffer.from(JSON.stringify({ error: 'Local server not ready' }))
      );
      return;
    }

    this.activeHttpRequests += 1;
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledHttpRequests: this.activeHttpRequests,
    });

    const method = String(msg.method ?? 'GET').toUpperCase();
    const targetPath = String(msg.path ?? '/');
    const bodyBuf = typeof msg.bodyB64 === 'string' && msg.bodyB64
      ? Buffer.from(msg.bodyB64, 'base64')
      : Buffer.alloc(0);

    const reqHeaders: Record<string, string> = {};
    if (msg.headers && typeof msg.headers === 'object') {
      for (const [k, v] of Object.entries(msg.headers as Record<string, unknown>)) {
        const lower = k.toLowerCase();
        if (
          typeof v === 'string' &&
          lower !== 'host' &&
          lower !== 'content-length' &&
          lower !== 'x-cuyara-remote-tunnel-internal'
        ) {
          reqHeaders[lower] = v;
        }
      }
    }
    const clientIp =
      String(msg.clientIp ?? '').trim() ||
      (typeof reqHeaders['x-forwarded-for'] === 'string'
        ? reqHeaders['x-forwarded-for'].split(',')[0].trim()
        : 'relay-client');
    reqHeaders['x-cuyara-remote-tunnel-internal'] = this.internalTunnelSecret;
    reqHeaders['x-cuyara-remote-transport'] = 'REMOTE_TUNNEL';
    reqHeaders['x-cuyara-remote-client-ip'] = clientIp.slice(0, 80);
    if (bodyBuf.length > 0 && !reqHeaders['content-length']) {
      reqHeaders['content-length'] = String(bodyBuf.length);
    }

    try {
      const localRes = await new Promise<{
        status: number;
        headers: Record<string, string>;
        body: Buffer;
      }>((resolve, reject) => {
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: localPort,
            path: targetPath.startsWith('/') ? targetPath : `/${targetPath}`,
            method,
            headers: reqHeaders,
            timeout: 22_000,
          },
          (res) => {
            const chunks: Buffer[] = [];
            let total = 0;
            res.on('data', (chunk) => {
              const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
              total += b.length;
              if (total > MAX_HTTP_RESPONSE_BYTES) {
                req.destroy(new Error('LOCAL_RESPONSE_TOO_LARGE'));
                return;
              }
              chunks.push(b);
            });
            res.on('end', () => {
              const outHeaders: Record<string, string> = {};
              for (const [k, v] of Object.entries(res.headers)) {
                if (typeof v === 'string') outHeaders[k] = v;
                else if (Array.isArray(v)) outHeaders[k] = v.join(', ');
              }
              resolve({
                status: res.statusCode || 200,
                headers: outHeaders,
                body: Buffer.concat(chunks),
              });
            });
          }
        );
        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('LOCAL_REQUEST_TIMEOUT')));
        if (bodyBuf.length > 0) {
          req.write(bodyBuf);
        }
        req.end();
      });

      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        localRes.status,
        localRes.headers,
        localRes.body
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Local dispatch error';
      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        502,
        { 'content-type': 'application/json' },
        Buffer.from(JSON.stringify({ error: errMsg }))
      );
    } finally {
      this.activeHttpRequests = Math.max(0, this.activeHttpRequests - 1);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledHttpRequests: this.activeHttpRequests,
      });
    }
  }

  private handleTunneledWsOpen(tunnelWs: WebSocket, msg: Record<string, unknown>): void {
    const streamId = String(msg.streamId ?? '');
    const targetPath = String(msg.path ?? '/ws/bot');
    const localPort = this.getLocalPort();
    if (!streamId || !localPort || localPort <= 0) return;

    const hdrs =
      msg.headers && typeof msg.headers === 'object'
        ? (msg.headers as Record<string, unknown>)
        : {};
    const clientIp =
      String(msg.clientIp ?? '').trim() ||
      (typeof hdrs['x-forwarded-for'] === 'string'
        ? hdrs['x-forwarded-for'].split(',')[0].trim()
        : 'relay-client');

    const wsHeaders: Record<string, string> = {
      'x-cuyara-remote-tunnel-internal': this.internalTunnelSecret,
      'x-cuyara-remote-transport': 'REMOTE_TUNNEL',
      'x-cuyara-remote-client-ip': clientIp.slice(0, 80),
    };
    for (const copyHeader of [
      'authorization',
      'x-cuyara-remote-token',
      'x-cuyara-owner-token',
      'user-agent',
    ]) {
      if (typeof hdrs[copyHeader] === 'string' && hdrs[copyHeader]) {
        wsHeaders[copyHeader] = String(hdrs[copyHeader]);
      }
    }

    const localWs = new WebSocket(
      `ws://127.0.0.1:${localPort}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`,
      { headers: wsHeaders }
    );
    this.localWsStreams.set(streamId, localWs);
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledWsStreams: this.localWsStreams.size,
    });

    localWs.on('open', () => {
      const pending = this.pendingLocalWsFrames.get(streamId);
      if (!pending) return;
      this.pendingLocalWsFrames.delete(streamId);
      for (const frame of pending.frames) {
        if (localWs.readyState !== WebSocket.OPEN) break;
        localWs.send(frame.data, { binary: frame.isBinary });
      }
      if (pending.closeFrame) {
        this.localWsStreams.delete(streamId);
        this.remoteManager.updateTunnelTelemetry({
          activeTunneledWsStreams: this.localWsStreams.size,
        });
        try {
          localWs.close(pending.closeFrame.code, pending.closeFrame.reason);
        } catch {
          localWs.terminate();
        }
      }
    });

    localWs.on('message', (data, isBinary) => {
      if (tunnelWs.readyState !== WebSocket.OPEN) return;
      tunnelWs.send(
        JSON.stringify({
          type: 'ws_frame',
          streamId,
          isBinary,
          data: isBinary ? undefined : data.toString(),
          dataB64: isBinary ? Buffer.from(data as Buffer).toString('base64') : undefined,
        })
      );
    });

    localWs.on('close', (code, reason) => {
      this.localWsStreams.delete(streamId);
      this.pendingLocalWsFrames.delete(streamId);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledWsStreams: this.localWsStreams.size,
      });
      if (tunnelWs.readyState === WebSocket.OPEN) {
        tunnelWs.send(
          JSON.stringify({
            type: 'ws_close',
            streamId,
            code,
            reason: reason.toString(),
          })
        );
      }
    });

    localWs.on('error', () => {
      this.localWsStreams.delete(streamId);
      this.pendingLocalWsFrames.delete(streamId);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledWsStreams: this.localWsStreams.size,
      });
      if (tunnelWs.readyState === WebSocket.OPEN) {
        tunnelWs.send(
          JSON.stringify({
            type: 'ws_close',
            streamId,
            code: 4001,
            reason: 'LOCAL_WS_REJECTED',
          })
        );
      }
    });
  }
}
