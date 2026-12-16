import crypto from 'node:crypto';
import http from 'node:http';
import { WebSocket } from 'ws';
import type { RemoteControlManager } from './remoteControlManager.ts';
import { sanitizeLogText } from './logger.ts';

const INITIAL_BACKOFF_MS = 1_500;
const MAX_BACKOFF_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 20_000;
const MAX_HTTP_RESPONSE_BYTES = 10 * 1024 * 1024;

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

function toRelayWsUrl(rawUrl: string): string {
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
  return `${wsProto}//${parsed.host}${pathname}${parsed.search}`;
}

export class RemoteTunnelClient {
  private readonly remoteManager: RemoteControlManager;
  private readonly getLocalPort: () => number;
  private readonly internalTunnelSecret: string;
  private readonly onTelemetryEvent?: RemoteTunnelClientOptions['onTelemetryEvent'];

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly localWsStreams = new Map<string, WebSocket>();
  private stopped = false;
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

  syncWithConfig(): void {
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) {
      this.teardownSocketOnly();
      this.clearReconnectTimer();
      if (!cfg.enabled || cfg.mode === 'DISABLED') {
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

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.connectNow();
  }

  reconnectNow(): void {
    this.clearReconnectTimer();
    this.teardownSocketOnly();
    this.backoffAttempt = 0;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!this.stopped && cfg.enabled && cfg.mode === 'RELAY_TUNNEL' && cfg.relayUrl) {
      this.connectNow();
    }
  }

  onNetworkRecovered(): void {
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL') return;
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      this.reconnectNow();
    }
  }

  stop(): void {
    this.stopped = true;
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

  private teardownSocketOnly(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const localWs of this.localWsStreams.values()) {
      try {
        localWs.close(1001, 'TUNNEL_CLOSED');
      } catch {
        localWs.terminate();
      }
    }
    this.localWsStreams.clear();
    if (this.socket) {
      try {
        this.socket.removeAllListeners();
        this.socket.close(1000, 'CLIENT_STOP');
      } catch {
        try {
          this.socket.terminate();
        } catch {
          // Ignore
        }
      }
      this.socket = null;
    }
  }

  private scheduleReconnect(reason: string): void {
    if (this.stopped) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.autoReconnect) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        nextRetryDelayMs: null,
        lastError: reason,
      });
      return;
    }
    this.clearReconnectTimer();
    const delayMs = Math.min(
      MAX_BACKOFF_MS,
      Math.round(INITIAL_BACKOFF_MS * Math.pow(1.8, this.backoffAttempt))
    );
    this.backoffAttempt = Math.min(this.backoffAttempt + 1, 10);
    const prevStatus = this.remoteManager.getTunnelStatus();
    this.remoteManager.updateTunnelTelemetry({
      state: 'RECONNECTING',
      connected: false,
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
    if (this.stopped) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) return;

    let wsUrl: string;
    try {
      wsUrl = toRelayWsUrl(cfg.relayUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'URL relay tidak valid.';
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        lastError: msg,
      });
      return;
    }

    this.teardownSocketOnly();
    this.remoteManager.updateTunnelTelemetry({
      state: 'CONNECTING',
      connected: false,
      lastAttemptAtMs: Date.now(),
      nextRetryDelayMs: null,
    });

    const ws = new WebSocket(wsUrl, {
      handshakeTimeout: 12_000,
    });
    this.socket = ws;

    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          type: 'register',
          hostId: cfg.hostId,
          hostSecret: cfg.relaySecret,
          hostLabel: cfg.hostLabel,
        })
      );
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'register_ack') {
        if (msg.ok) {
          this.backoffAttempt = 0;
          this.remoteManager.updateTunnelTelemetry({
            state: 'CONNECTED',
            connected: true,
            connectedSinceMs: Date.now(),
            lastError: null,
            nextRetryDelayMs: null,
          });
          this.onTelemetryEvent?.({
            eventType: 'REMOTE_TUNNEL_CONNECTED',
            message: `Tunnel remote aktif ke relay (${cfg.hostId}).`,
            severity: 'INFO',
            outcome: 'SUCCESS',
          });
          this.startHeartbeat(ws);
        } else {
          const errCode = String(msg.error || 'REGISTER_REJECTED');
          this.remoteManager.updateTunnelTelemetry({
            state: 'ERROR',
            connected: false,
            lastError: `Relay menolak registrasi: ${errCode}`,
          });
          ws.close(4003, errCode);
        }
        return;
      }

      if (msg.type === 'pong') {
        const sentTs = Number(msg.ts);
        if (Number.isFinite(sentTs) && sentTs > 0) {
          this.remoteManager.updateTunnelTelemetry({
            lastPingMs: Date.now(),
            latencyMs: Math.max(0, Date.now() - sentTs),
          });
        }
        return;
      }

      if (msg.type === 'http_request') {
        void this.handleTunneledHttpRequest(ws, msg);
        return;
      }

      if (msg.type === 'ws_open') {
        this.handleTunneledWsOpen(ws, msg);
        return;
      }

      if (msg.type === 'ws_frame') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (localWs && localWs.readyState === WebSocket.OPEN) {
          const isBinary = Boolean(msg.isBinary);
          if (isBinary && typeof msg.dataB64 === 'string') {
            localWs.send(Buffer.from(msg.dataB64, 'base64'), { binary: true });
          } else if (typeof msg.data === 'string') {
            localWs.send(msg.data, { binary: false });
          }
        }
        return;
      }

      if (msg.type === 'ws_close') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (localWs) {
          this.localWsStreams.delete(streamId);
          this.remoteManager.updateTunnelTelemetry({
            activeTunneledWsStreams: this.localWsStreams.size,
          });
          try {
            localWs.close(Number(msg.code) || 1000, String(msg.reason ?? '').slice(0, 120));
          } catch {
            localWs.terminate();
          }
        }
      }
    });

    ws.on('error', (err) => {
      const msg = sanitizeLogText(err?.message || 'Tunnel socket error');
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        lastError: msg,
      });
    });

    ws.on('close', (code, reason) => {
      if (this.socket !== ws) return;
      this.teardownSocketOnly();
      const reasonText = sanitizeLogText(reason?.toString() || `code ${code}`);
      if (!this.stopped) {
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_DISCONNECTED',
          message: `Tunnel remote terputus (${reasonText}), menjadwalkan reconnect.`,
          severity: 'WARN',
          outcome: 'INFO',
        });
        this.scheduleReconnect(`Koneksi tunnel terputus (${reasonText})`);
      }
    });
  }

  private startHeartbeat(ws: WebSocket): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
    }
    this.heartbeatTimer = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
    }, HEARTBEAT_INTERVAL_MS);
    if (typeof (this.heartbeatTimer as { unref?: () => void }).unref === 'function') {
      (this.heartbeatTimer as { unref: () => void }).unref();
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
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response',
          reqId,
          status: 503,
          headers: { 'content-type': 'application/json' },
          bodyB64: Buffer.from(JSON.stringify({ error: 'Local server not ready' })).toString('base64'),
        })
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
    reqHeaders['x-cuyara-remote-tunnel-internal'] = this.internalTunnelSecret;
    reqHeaders['x-cuyara-remote-transport'] = 'REMOTE_TUNNEL';
    reqHeaders['x-cuyara-remote-client-ip'] = String(msg.clientIp ?? 'relay-client').slice(0, 80);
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

      if (tunnelWs.readyState === WebSocket.OPEN) {
        tunnelWs.send(
          JSON.stringify({
            type: 'http_response',
            reqId,
            status: localRes.status,
            headers: localRes.headers,
            bodyB64: localRes.body.toString('base64'),
          })
        );
      }
    } catch (err) {
      if (tunnelWs.readyState === WebSocket.OPEN) {
        const errMsg = err instanceof Error ? err.message : 'Local dispatch error';
        tunnelWs.send(
          JSON.stringify({
            type: 'http_response',
            reqId,
            status: 502,
            headers: { 'content-type': 'application/json' },
            bodyB64: Buffer.from(JSON.stringify({ error: errMsg })).toString('base64'),
          })
        );
      }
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

    const wsHeaders: Record<string, string> = {
      'x-cuyara-remote-tunnel-internal': this.internalTunnelSecret,
      'x-cuyara-remote-transport': 'REMOTE_TUNNEL',
      'x-cuyara-remote-client-ip': String(msg.clientIp ?? 'relay-client').slice(0, 80),
    };
    if (msg.headers && typeof msg.headers === 'object') {
      const hdrs = msg.headers as Record<string, unknown>;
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
    }

    const localWs = new WebSocket(
      `ws://127.0.0.1:${localPort}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`,
      { headers: wsHeaders }
    );
    this.localWsStreams.set(streamId, localWs);
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledWsStreams: this.localWsStreams.size,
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
