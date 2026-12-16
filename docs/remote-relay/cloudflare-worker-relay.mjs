/**
 * CUYARA Core — Free-Tier Cloudflare Workers + Durable Objects Reverse Tunnel Relay (Rp0)
 *
 * Arsitektur tanpa VPS berbayar, tanpa port-forwarding, dan tanpa IP publik statis:
 * - HP A (CUYARA Host) membuka outbound WebSocket ke `/ws/relay-host?hostId=...&secret=...`
 * - HP B / Laptop Remote membuka `https://<worker>.workers.dev/remote/<hostId>/?rt_pair=...`
 * - Durable Object `RelayHostRoom` menyalurkan HTTP request/response dan WebSocket stream
 *   langsung ke HP A tanpa menyimpan payload sensitif WhatsApp, PIN, atau API key.
 *
 * Batas Cloudflare Workers Free Plan (transparan):
 * - 100.000 permintaan/hari
 * - 10ms CPU time per invocation
 * - Cocok untuk kendali personal & tim kecil tanpa biaya bulanan (Rp0)
 */

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);

function timingSafeEqualString(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a || ''));
  const bb = enc.encode(String(b || ''));
  if (ab.length !== bb.length || ab.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(b64) {
  if (!b64) return new Uint8Array(0);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export class RelayHostRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.hostSocket = null;
    this.hostMeta = null;
    this.pendingHttp = new Map();
    this.clientWs = new Map();
  }

  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/ws/relay-host') {
      if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('WebSocket upgrade required', { status: 426 });
      }
      const expectedSecret = String(this.env.CUYARA_RELAY_SECRET || '').trim();
      const providedSecret =
        request.headers.get('x-cuyara-relay-secret') || url.searchParams.get('secret') || '';
      if (!expectedSecret || !timingSafeEqualString(providedSecret, expectedSecret)) {
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized relay secret' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();

      if (this.hostSocket) {
        try {
          this.hostSocket.close(1012, 'Replaced by newer host connection');
        } catch {
          // Ignore close errors
        }
      }

      this.hostSocket = server;
      this.hostMeta = {
        hostId: url.searchParams.get('hostId') || 'default',
        hostLabel: url.searchParams.get('hostLabel') || 'CUYARA Host',
        connectedAtMs: Date.now(),
      };

      server.addEventListener('message', (event) => {
        this.handleHostFrame(event.data);
      });
      const cleanupHost = () => {
        if (this.hostSocket === server) {
          this.hostSocket = null;
          this.hostMeta = null;
          for (const [, pending] of this.pendingHttp.entries()) {
            clearTimeout(pending.timer);
            pending.resolve(
              new Response(JSON.stringify({ ok: false, error: 'Host tunnel disconnected' }), {
                status: 502,
                headers: { 'content-type': 'application/json' },
              })
            );
          }
          this.pendingHttp.clear();
          for (const [, ws] of this.clientWs.entries()) {
            try {
              ws.close(1012, 'Host tunnel disconnected');
            } catch {
              // Ignore
            }
          }
          this.clientWs.clear();
        }
      };
      server.addEventListener('close', cleanupHost);
      server.addEventListener('error', cleanupHost);

      return new Response(null, { status: 101, webSocket: client });
    }

    if (!this.hostSocket) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'REMOTE_HOST_OFFLINE',
          error: 'HP host CUYARA Core sedang offline dari relay tunnel.',
        }),
        { status: 503, headers: { 'content-type': 'application/json' } }
      );
    }

    const match = /^\/remote\/([^/]+)(\/.*)?$/.exec(pathname);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    if (!match[2]) {
      return Response.redirect(`${url.origin}${pathname}/${url.search}`, 302);
    }

    const forwardedPath = `${match[2] || '/'}${url.search}`;

    // Tunneled client WebSocket (/remote/:hostId/ws/bot)
    if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();

      const streamId = crypto.randomUUID();
      this.clientWs.set(streamId, server);

      const headers = {};
      for (const [k, v] of request.headers.entries()) {
        const lower = k.toLowerCase();
        if (!HOP_BY_HOP_HEADERS.has(lower) && !lower.startsWith('x-cuyara-remote-tunnel')) {
          headers[lower] = v;
        }
      }
      const cfIp = request.headers.get('cf-connecting-ip') || '';
      if (cfIp) headers['x-forwarded-for'] = cfIp;

      this.sendHost({
        type: 'ws_open',
        streamId,
        path: forwardedPath,
        headers,
      });

      server.addEventListener('message', (event) => {
        const isBinary = typeof event.data !== 'string';
        const dataB64 = isBinary
          ? arrayBufferToBase64(event.data)
          : arrayBufferToBase64(new TextEncoder().encode(event.data).buffer);
        this.sendHost({
          type: 'ws_data',
          streamId,
          isBinary,
          dataB64,
        });
      });

      server.addEventListener('close', (event) => {
        this.clientWs.delete(streamId);
        this.sendHost({
          type: 'ws_close',
          streamId,
          code: event.code || 1000,
          reason: event.reason || '',
        });
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    // Tunneled HTTP request
    const reqId = crypto.randomUUID();
    const method = request.method || 'GET';
    const rawBody =
      method !== 'GET' && method !== 'HEAD' ? await request.arrayBuffer() : new ArrayBuffer(0);
    if (rawBody.byteLength > 8 * 1024 * 1024) {
      return new Response(JSON.stringify({ ok: false, error: 'Payload exceeds 8 MiB relay limit' }), {
        status: 413,
        headers: { 'content-type': 'application/json' },
      });
    }

    const headers = {};
    for (const [k, v] of request.headers.entries()) {
      const lower = k.toLowerCase();
      if (!HOP_BY_HOP_HEADERS.has(lower) && !lower.startsWith('x-cuyara-remote-tunnel')) {
        headers[lower] = v;
      }
    }
    const cfIp = request.headers.get('cf-connecting-ip') || '';
    if (cfIp) headers['x-forwarded-for'] = cfIp;

    return await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingHttp.delete(reqId);
        resolve(
          new Response(JSON.stringify({ ok: false, error: 'Host tunnel response timeout' }), {
            status: 504,
            headers: { 'content-type': 'application/json' },
          })
        );
      }, 25_000);

      this.pendingHttp.set(reqId, { resolve, timer });
      this.sendHost({
        type: 'http_req',
        reqId,
        method,
        path: forwardedPath,
        headers,
        bodyB64: rawBody.byteLength > 0 ? arrayBufferToBase64(rawBody) : undefined,
      });
    });
  }

  sendHost(frame) {
    if (!this.hostSocket) return;
    try {
      this.hostSocket.send(JSON.stringify(frame));
    } catch {
      // Ignore send error; close listener cleans up
    }
  }

  handleHostFrame(raw) {
    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      this.sendHost({ type: 'pong', ts: msg.ts });
      return;
    }

    if (msg.type === 'http_res' && msg.reqId) {
      const pending = this.pendingHttp.get(msg.reqId);
      if (!pending) return;
      this.pendingHttp.delete(msg.reqId);
      clearTimeout(pending.timer);
      const outHeaders = new Headers();
      if (msg.headers && typeof msg.headers === 'object') {
        for (const [k, v] of Object.entries(msg.headers)) {
          const lower = k.toLowerCase();
          if (!HOP_BY_HOP_HEADERS.has(lower)) {
            outHeaders.set(k, Array.isArray(v) ? v.join(', ') : String(v));
          }
        }
      }
      const bytes = msg.bodyB64 ? base64ToUint8Array(msg.bodyB64) : null;
      pending.resolve(
        new Response(bytes, {
          status: Number(msg.status) || 200,
          headers: outHeaders,
        })
      );
      return;
    }

    if (msg.type === 'ws_data' && msg.streamId) {
      const ws = this.clientWs.get(msg.streamId);
      if (!ws) return;
      try {
        const bytes = base64ToUint8Array(msg.dataB64 || '');
        if (msg.isBinary) {
          ws.send(bytes);
        } else {
          ws.send(new TextDecoder().decode(bytes));
        }
      } catch {
        // Ignore broken client socket
      }
      return;
    }

    if (msg.type === 'ws_close' && msg.streamId) {
      const ws = this.clientWs.get(msg.streamId);
      if (!ws) return;
      this.clientWs.delete(msg.streamId);
      try {
        ws.close(Number(msg.code) || 1000, String(msg.reason || 'Closed'));
      } catch {
        // Ignore
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/relay/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'cuyara-cloudflare-relay',
          freeTierModel: 'Cloudflare Workers + Durable Objects',
          limits: '100,000 req/day · 10ms CPU/invocation (Free Plan)',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    let hostId = '';
    if (url.pathname === '/ws/relay-host') {
      hostId = (url.searchParams.get('hostId') || '').trim();
    } else {
      const match = /^\/remote\/([^/]+)(?:\/|$)/.exec(url.pathname);
      hostId = match ? decodeURIComponent(match[1]) : '';
    }

    if (!hostId || !/^[a-zA-Z0-9_-]{4,64}$/.test(hostId)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Valid hostId required (/remote/:hostId/)' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }

    const id = env.RELAY_HOST_ROOM.idFromName(hostId);
    const stub = env.RELAY_HOST_ROOM.get(id);
    return stub.fetch(request);
  },
};
