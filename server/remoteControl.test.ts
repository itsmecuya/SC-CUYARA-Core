import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import { startCuyaraServer } from '../server.ts';
import {
  RemoteControlManager,
  validateRemoteRelayOrOriginUrl,
} from './remoteControlManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
}

async function openWsExpectOutcome(url: string): Promise<{ opened: boolean; statusCode?: number }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    let settled = false;
    const done = (result: { opened: boolean; statusCode?: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.terminate();
      } catch {
        // ignore
      }
      resolve(result);
    };
    const timer = setTimeout(() => done({ opened: false }), 5000);
    ws.on('open', () => done({ opened: true }));
    ws.on('unexpected-response', (_req, res) => {
      done({ opened: false, statusCode: res.statusCode ?? 0 });
    });
    ws.on('error', () => {
      done({ opened: false });
    });
  });
}

async function waitForCondition(
  check: () => boolean,
  timeoutMs = 6000,
  stepMs = 40
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  throw new Error(`Condition did not become true within ${timeoutMs}ms`);
}

// ============================================================================
// 1. SSRF & URL Validation Unit Tests
// ============================================================================

test('RemoteControl: SSRF & TLS URL validator enforces strict production rules', () => {
  // Reject non-TLS / private / metadata URLs when allowLocalNetwork is false
  assert.throws(() => validateRemoteRelayOrOriginUrl('http://127.0.0.1:3000'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://localhost:3000'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://169.254.169.254/latest/meta-data'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://192.168.1.50'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://10.0.0.5'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://172.16.0.10'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('https://user:pass@relay.example.workers.dev'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('http://relay.example.workers.dev'));
  assert.throws(() => validateRemoteRelayOrOriginUrl('ftp://relay.example.workers.dev'));

  // Accept valid public HTTPS/WSS URLs
  const cleanHttps = validateRemoteRelayOrOriginUrl('https://cuyara-relay.example.workers.dev/');
  assert.equal(cleanHttps.origin, 'https://cuyara-relay.example.workers.dev');

  const cleanWss = validateRemoteRelayOrOriginUrl('wss://cuyara-relay.example.workers.dev/');
  assert.equal(cleanWss.protocol, 'wss:');

  // Allow loopback only when explicitly enabled for dev/test harness
  const localLoop = validateRemoteRelayOrOriginUrl('http://127.0.0.1:3456', {
    allowLocalNetwork: true,
  });
  assert.equal(localLoop.origin, 'http://127.0.0.1:3456');
});

// ============================================================================
// 2. RemoteControlManager Unit Tests (Encryption, Pairing, Anti-Replay, Lockout)
// ============================================================================

test('RemoteControlManager: encrypted disk persistence, pairing QR/anti-replay, lockout & token rotation', async () => {
  const dir = makeTempDir('cuyara-rc-unit-');
  const masterKey = crypto.randomBytes(32).toString('base64');

  await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: masterKey }, async () => {
    const mgr = new RemoteControlManager(dir);

    const cfg = mgr.updateRelayConfig({
      mode: 'RELAY_TUNNEL',
      enabled: true,
      relayUrl: 'https://relay.cuyara.workers.dev',
      hostId: 'hp-rumah-test',
      hostLabel: 'HP Utama Rumah',
    });
    assert.equal(cfg.enabled, true);
    assert.equal(cfg.mode, 'RELAY_TUNNEL');
    assert.equal(cfg.hostId, 'hp-rumah-test');
    assert.ok(cfg.hasRelaySecret);

    const pairing = await mgr.createPairingChallenge({
      deviceLabel: 'HP B Kerja',
      scope: 'OPERATOR',
      ttlMinutes: 10,
      issuedByUserId: 'usr-admin-1',
    });
    assert.match(pairing.pairingCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.ok(pairing.qrDataUrl?.startsWith('data:image/png;base64,'));
    assert.ok(pairing.claimUrl?.includes('https://relay.cuyara.workers.dev/remote/hp-rumah-test/?rt_pair='));

    // Mask pairing code for non-host inspection
    const masked = mgr.listPairings(true);
    assert.equal(masked.length, 1);
    assert.equal(masked[0].pairingCode, '••••••••');
    assert.equal(masked[0].claimUrl, null);

    // 5 wrong 8-char attempts trigger 5-minute temporary lockout on subsequent calls
    for (let i = 0; i < 5; i += 1) {
      assert.throws(() =>
        mgr.claimPairingChallenge({
          pairingCode: 'WRNG-1234',
          deviceName: 'Attacker',
        })
      );
    }
    assert.throws(
      () =>
        mgr.claimPairingChallenge({
          pairingCode: 'WRNG-1234',
          deviceName: 'Attacker',
        }),
      /Terlalu banyak percobaan/
    );
    // Even valid code is blocked during lockout!
    assert.throws(
      () =>
        mgr.claimPairingChallenge({
          pairingCode: pairing.pairingCode,
          deviceName: 'HP B Kerja',
        }),
      /Terlalu banyak percobaan/
    );

    // Fresh manager to test single-use claim, replay rejection, rotation, and encrypted reload
    const dir2 = makeTempDir('cuyara-rc-unit2-');
    const mgr2 = new RemoteControlManager(dir2);
    mgr2.updateRelayConfig({
      mode: 'RELAY_TUNNEL',
      enabled: true,
      relayUrl: 'https://relay.cuyara.workers.dev',
      hostId: 'hp-rumah-2',
    });
    const pair2 = await mgr2.createPairingChallenge({
      deviceLabel: 'Laptop Remote',
      scope: 'VIEW_ONLY',
      issuedByUserId: 'usr-admin-1',
    });
    const claimed = mgr2.claimPairingChallenge({
      pairingCode: pair2.pairingCode.replace('-', '').toLowerCase(),
      deviceName: 'Chrome Laptop',
      clientIp: '114.79.12.88',
      transport: 'REMOTE_TUNNEL',
    });
    assert.ok(claimed.token.startsWith('cyr_'));
    assert.equal(claimed.device.scope, 'VIEW_ONLY');
    assert.equal(claimed.device.lastIpHint, '114.79.x.x');
    assert.equal(claimed.device.issuedByUserId, 'usr-admin-1');

    // Replay attack MUST fail
    assert.throws(
      () =>
        mgr2.claimPairingChallenge({
          pairingCode: pair2.pairingCode,
          deviceName: 'Replay Device',
        }),
      /sudah digunakan/
    );

    // Token verification & rotation
    assert.ok(mgr2.verifyRemoteToken(claimed.token));
    const rotated = mgr2.rotateDeviceToken(claimed.device.deviceId);
    assert.ok(rotated.token.startsWith('cyr_'));
    assert.notEqual(rotated.token, claimed.token);
    assert.equal(mgr2.verifyRemoteToken(claimed.token), null);
    assert.ok(mgr2.verifyRemoteToken(rotated.token));

    // Persistence verification: reload from encrypted file & assert NO plaintext token on disk
    const storePath = path.join(dir2, 'remote-control-devices.enc');
    const rawDisk = fs.readFileSync(storePath, 'utf8');
    assert.equal(rawDisk.includes(claimed.token), false);
    assert.equal(rawDisk.includes(rotated.token), false);
    assert.equal(rawDisk.includes(mgr2.getInternalRelayConfig().relaySecret), false);

    const mgr2Reloaded = new RemoteControlManager(dir2);
    assert.ok(mgr2Reloaded.verifyRemoteToken(rotated.token));

    // Rate limiter sanity
    for (let i = 0; i < 3; i += 1) {
      assert.equal(mgr2Reloaded.checkRateLimit('test-key', 3, 60_000), true);
    }
    assert.equal(mgr2Reloaded.checkRateLimit('test-key', 3, 60_000), false);

    // Revoke device
    assert.equal(mgr2Reloaded.revokeDevice(claimed.device.deviceId), true);
    assert.equal(mgr2Reloaded.verifyRemoteToken(rotated.token), null);
  });
});

// ============================================================================
// 3. Full 2-Node Live E2E Relay Tunnel, RBAC, WS Sync, Eviction & Recovery Tests
// ============================================================================

test('RemoteControl Live 2-Node Tunnel E2E: Pairing, PIN Lock, RBAC, Live WS, Ops Summary, Rotation, Eviction & Reconnect', async () => {
  const relayDir = makeTempDir('cuyara-rc-relay-');
  const hostDir = makeTempDir('cuyara-rc-host-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  const masterKey = crypto.randomBytes(32).toString('base64');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: masterKey,
    },
    async () => {
      // Node 1: Free Relay Hub Server (simulating Internet Relay / Cloudflare Worker endpoint)
      const relayServer = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: relayDir,
        skipViteMiddleware: true,
      });
      const relayBaseUrl = `http://127.0.0.1:${relayServer.port}`;

      // Node 2: Host Server (simulating HP A at home behind Wi-Fi / CGNAT)
      const hostServer = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: hostDir,
        skipViteMiddleware: true,
      });
      const hostBaseUrl = `http://127.0.0.1:${hostServer.port}`;
      const hostLocalHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // 1. Bootstrap Primary Admin + Owner PIN on HP A
        const bootRes = await fetch(`${hostBaseUrl}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: hostLocalHeaders,
          body: JSON.stringify({
            username: 'ownerutama',
            displayName: 'Owner Utama',
            password: 'MasterPassword#2026',
            pin: '135790',
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as {
          token: string;
          ownerToken: string;
          reauthToken: string;
          user: { id: string };
        };
        assert.ok(bootJson.token);
        assert.ok(bootJson.ownerToken);
        assert.ok(bootJson.reauthToken);

        const hostAdminHeaders = {
          ...hostLocalHeaders,
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-owner-token': bootJson.ownerToken,
          'x-cuyara-owner-reauth': bootJson.reauthToken,
        };

        // 2. Configure Remote Relay Tunnel on HP A pointing to Node 1 Relay Hub
        const cfgRes = await fetch(`${hostBaseUrl}/api/remote/relay/config`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            mode: 'RELAY_TUNNEL',
            enabled: true,
            relayUrl: relayBaseUrl,
            hostId: 'hp-a-rumah',
            hostLabel: 'HP A Rumah',
            autoReconnect: true,
            allowLocalRelay: true,
          }),
        });
        assert.equal(cfgRes.status, 200);

        await waitForCondition(
          () =>
            Boolean(
              hostServer.remoteControl.getTunnelStatus().connected &&
                relayServer.remoteRelayHub?.hasConnectedHost('hp-a-rumah')
            )
        );

        const remoteTunnelBase = `${relayBaseUrl}/remote/hp-a-rumah`;

        // 3. Relay health check & trailing slash redirect check
        const relayHealth = await fetch(`${relayBaseUrl}/relay/health`);
        assert.equal(relayHealth.status, 200);
        const relayHealthJson = (await relayHealth.json()) as {
          ok: boolean;
          connectedHosts: number;
        };
        assert.equal(relayHealthJson.ok, true);
        assert.equal(relayHealthJson.connectedHosts, 1);

        const noSlashRes = await fetch(remoteTunnelBase, { redirect: 'manual' });
        assert.equal(noSlashRes.status, 302);
        assert.equal(noSlashRes.headers.get('location'), '/remote/hp-a-rumah/');

        // 4. Spoofing x-cuyara-remote-tunnel-internal directly against Host port MUST be rejected
        const spoofRes = await fetch(`${hostBaseUrl}/api/bots`, {
          headers: {
            'x-cuyara-remote-tunnel-internal': 'forged-secret',
            'x-cuyara-local-token': localRpcToken,
          },
        });
        assert.equal(spoofRes.status, 401);

        // Spoofed tunnel header forwarded through Relay MUST be stripped by RemoteRelayHub
        const spoofViaRelay = await fetch(`${remoteTunnelBase}/api/bots`, {
          headers: {
            'x-cuyara-remote-tunnel-internal': 'forged-secret',
          },
        });
        assert.equal(spoofViaRelay.status, 401);
        assert.equal(((await spoofViaRelay.json()) as { code?: string }).code, 'REMOTE_TOKEN_REQUIRED');

        // 5. Issue OPERATOR and VIEW_ONLY pairings from HP A
        const opPairRes = await fetch(`${hostBaseUrl}/api/remote/pairings`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            deviceLabel: 'HP B Operator',
            scope: 'OPERATOR',
            ttlMinutes: 15,
          }),
        });
        assert.equal(opPairRes.status, 200);
        const opPairJson = (await opPairRes.json()) as {
          pairing: { pairingCode: string; qrDataUrl: string };
        };
        assert.ok(opPairJson.pairing.qrDataUrl.startsWith('data:image/png;base64,'));

        const viewPairRes = await fetch(`${hostBaseUrl}/api/remote/pairings`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            deviceLabel: 'Laptop Monitor',
            scope: 'VIEW_ONLY',
            ttlMinutes: 15,
          }),
        });
        assert.equal(viewPairRes.status, 200);
        const viewPairJson = (await viewPairRes.json()) as {
          pairing: { pairingCode: string };
        };

        // 6. HP B claims OPERATOR pairing code THROUGH the internet Relay Tunnel!
        const claimOpRes = await fetch(`${remoteTunnelBase}/api/remote/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingCode: opPairJson.pairing.pairingCode,
            deviceName: 'HP B Seluler',
          }),
        });
        assert.equal(claimOpRes.status, 200);
        const claimOpJson = (await claimOpRes.json()) as {
          ok: boolean;
          token: string;
          device: { deviceId: string; scope: string };
        };
        assert.equal(claimOpJson.ok, true);
        assert.ok(claimOpJson.token.startsWith('cyr_'));
        assert.equal(claimOpJson.device.scope, 'OPERATOR');

        // Also claim VIEW_ONLY device
        const claimViewRes = await fetch(`${remoteTunnelBase}/api/remote/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingCode: viewPairJson.pairing.pairingCode,
            deviceName: 'Browser Viewer',
          }),
        });
        assert.equal(claimViewRes.status, 200);
        const claimViewJson = (await claimViewRes.json()) as {
          token: string;
          device: { deviceId: string };
        };

        // 7. Remote token ALONE cannot bypass Owner PIN lock (`401 OWNER_LOCKED`)
        const lockedRes = await fetch(`${remoteTunnelBase}/api/bots`, {
          headers: { 'x-cuyara-remote-token': claimOpJson.token },
        });
        assert.equal(lockedRes.status, 401);
        assert.equal(((await lockedRes.json()) as { code?: string }).code, 'OWNER_LOCKED');

        // Remote client unlocks PIN via /api/auth/login-pin (gets ownerToken, NO userAuth token!)
        const pinUnlockRes = await fetch(`${remoteTunnelBase}/api/auth/login-pin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-remote-token': claimOpJson.token,
          },
          body: JSON.stringify({ pin: '135790' }),
        });
        assert.equal(pinUnlockRes.status, 200);
        const pinUnlockJson = (await pinUnlockRes.json()) as {
          ok: boolean;
          ownerToken: string;
          token?: string;
        };
        assert.equal(pinUnlockJson.ok, true);
        assert.ok(pinUnlockJson.ownerToken);
        assert.equal(pinUnlockJson.token, undefined);

        // With remote + ownerToken ONLY (no user Bearer), protected route MUST require userAuth
        const noBearerRes = await fetch(`${remoteTunnelBase}/api/bots`, {
          headers: {
            'x-cuyara-remote-token': claimOpJson.token,
            'x-cuyara-owner-token': pinUnlockJson.ownerToken,
          },
        });
        assert.equal(noBearerRes.status, 401);

        // Remote client logs in with Owner account through tunnel
        const remoteLoginRes = await fetch(`${remoteTunnelBase}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-remote-token': claimOpJson.token,
          },
          body: JSON.stringify({
            username: 'ownerutama',
            password: 'MasterPassword#2026',
          }),
        });
        assert.equal(remoteLoginRes.status, 200);
        const remoteLoginJson = (await remoteLoginRes.json()) as { token: string };
        assert.ok(remoteLoginJson.token);

        const opHeaders = {
          'Content-Type': 'application/json',
          'x-cuyara-remote-token': claimOpJson.token,
          'x-cuyara-owner-token': pinUnlockJson.ownerToken,
          Authorization: `Bearer ${remoteLoginJson.token}`,
        };

        const viewHeaders = {
          'Content-Type': 'application/json',
          'x-cuyara-remote-token': claimViewJson.token,
          'x-cuyara-owner-token': pinUnlockJson.ownerToken,
          Authorization: `Bearer ${remoteLoginJson.token}`,
        };

        // 8. Verify owner status identifies remote transport accurately
        const ownerStatusRes = await fetch(`${remoteTunnelBase}/api/security/owner/status`, {
          headers: opHeaders,
        });
        assert.equal(ownerStatusRes.status, 200);
        const ownerStatusJson = (await ownerStatusRes.json()) as {
          isRemoteClient: boolean;
          remoteTransport: string;
          remoteScope: string;
          remoteDeviceName: string;
        };
        assert.equal(ownerStatusJson.isRemoteClient, true);
        assert.equal(ownerStatusJson.remoteTransport, 'REMOTE_TUNNEL');
        assert.equal(ownerStatusJson.remoteScope, 'OPERATOR');
        assert.equal(ownerStatusJson.remoteDeviceName, 'HP B Seluler');

        // 9. Verify Ops Summary & Remote Connection Recovery over Tunnel
        const opsRes = await fetch(`${remoteTunnelBase}/api/system/ops-summary`, {
          headers: opHeaders,
        });
        assert.equal(opsRes.status, 200);
        const opsJson = (await opsRes.json()) as {
          lifecycleState: string;
          remoteMode: string;
          remoteTunnelState: string;
          waTotalCount: number;
          healthScore: number;
        };
        assert.equal(opsJson.lifecycleState, 'READY');
        assert.equal(opsJson.remoteMode, 'RELAY_TUNNEL');
        assert.equal(opsJson.remoteTunnelState, 'CONNECTED');
        assert.ok(opsJson.waTotalCount >= 1);
        assert.ok(opsJson.healthScore > 0);

        const recoverRes = await fetch(`${remoteTunnelBase}/api/bot/recover-connection`, {
          method: 'POST',
          headers: opHeaders,
          body: JSON.stringify({}),
        });
        assert.equal(recoverRes.status, 200);
        const recoverJson = (await recoverRes.json()) as { ok: boolean; message: string };
        assert.equal(recoverJson.ok, true);

        // Recover triggers tunnel reconnect; wait briefly until back in CONNECTED state
        await waitForCondition(
          () =>
            Boolean(
              hostServer.remoteControl.getTunnelStatus().connected &&
                relayServer.remoteRelayHub?.hasConnectedHost('hp-a-rumah')
            )
        );

        // 10. RBAC Tests over Tunnel:
        // VIEW_ONLY cannot execute operational mutations
        const viewBlockedMutate = await fetch(`${remoteTunnelBase}/api/bot/recover-connection`, {
          method: 'POST',
          headers: viewHeaders,
          body: JSON.stringify({}),
        });
        assert.equal(viewBlockedMutate.status, 403);
        assert.equal(
          ((await viewBlockedMutate.json()) as { code?: string }).code,
          'REMOTE_SCOPE_FORBIDDEN'
        );

        // VIEW_ONLY cannot read vault/backups or remote admin status
        const viewBlockedVault = await fetch(`${remoteTunnelBase}/api/bot/vault/items`, {
          headers: viewHeaders,
        });
        assert.equal(viewBlockedVault.status, 403);

        // OPERATOR cannot modify remote config, AI API settings, or Owner PIN
        const opBlockedRemoteCfg = await fetch(`${remoteTunnelBase}/api/remote/relay/config`, {
          method: 'POST',
          headers: opHeaders,
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(opBlockedRemoteCfg.status, 403);

        const opBlockedAi = await fetch(`${remoteTunnelBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: opHeaders,
          body: JSON.stringify({ apiKey: 'AIzaTestBlocked' }),
        });
        assert.equal(opBlockedAi.status, 403);

        const opBlockedPin = await fetch(`${remoteTunnelBase}/api/security/owner/change-pin`, {
          method: 'POST',
          headers: opHeaders,
          body: JSON.stringify({ currentPin: '135790', newPin: '999999' }),
        });
        assert.equal(opBlockedPin.status, 403);

        // 11. Live WebSocket Sync over Internet Relay Tunnel
        const wsTicketRes = await fetch(`${remoteTunnelBase}/api/auth/ws-ticket`, {
          method: 'POST',
          headers: opHeaders,
          body: JSON.stringify({}),
        });
        assert.equal(wsTicketRes.status, 200);
        const wsTicketJson = (await wsTicketRes.json()) as { ticket: string };
        assert.ok(wsTicketJson.ticket);

        const wsUrl = `ws://127.0.0.1:${relayServer.port}/remote/hp-a-rumah/ws/bot?rt=${encodeURIComponent(
          claimOpJson.token
        )}&ot=${encodeURIComponent(pinUnlockJson.ownerToken)}&ticket=${encodeURIComponent(
          wsTicketJson.ticket
        )}`;

        const liveWs = await new Promise<{ ws: WebSocket; firstSnapshot: Record<string, unknown> }>(
          (resolve, reject) => {
            const ws = new WebSocket(wsUrl);
            const timer = setTimeout(() => {
              ws.terminate();
              reject(new Error('WS tunnel timeout'));
            }, 6000);
            ws.on('message', (raw) => {
              clearTimeout(timer);
              try {
                const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
                resolve({ ws, firstSnapshot: parsed });
              } catch (e) {
                reject(e);
              }
            });
            ws.on('error', (err) => {
              clearTimeout(timer);
              reject(err);
            });
          }
        );
        assert.equal(liveWs.firstSnapshot.type, 'snapshot');

        // Confirm ONLINE (WS) reflects in remote status on host
        await waitForCondition(() => {
          const snap = hostServer.remoteControl.getStatusSnapshot();
          return snap.onlineDeviceCount >= 1;
        });

        // 12. Token Rotation invalidates old token AND immediately evicts active WS (code 4001)
        const evictedPromise = new Promise<number>((resolve) => {
          liveWs.ws.on('close', (code) => resolve(code));
        });

        const rotateRes = await fetch(`${remoteTunnelBase}/api/remote/auth/rotate`, {
          method: 'POST',
          headers: opHeaders,
          body: JSON.stringify({}),
        });
        assert.equal(rotateRes.status, 200);
        const rotateJson = (await rotateRes.json()) as { token: string };
        assert.ok(rotateJson.token.startsWith('cyr_'));
        assert.notEqual(rotateJson.token, claimOpJson.token);

        const closeCode = await evictedPromise;
        assert.equal(closeCode, 4001);

        // Old token rejected immediately
        const oldTokenRes = await fetch(`${remoteTunnelBase}/api/system/ops-summary`, {
          headers: opHeaders,
        });
        assert.equal(oldTokenRes.status, 401);

        // Rotated token works immediately
        const rotatedHeaders = {
          ...opHeaders,
          'x-cuyara-remote-token': rotateJson.token,
        };
        const newTokenRes = await fetch(`${remoteTunnelBase}/api/system/ops-summary`, {
          headers: rotatedHeaders,
        });
        assert.equal(newTokenRes.status, 200);

        // 13. Host revokes remote device -> subsequent calls blocked immediately
        const revokeRes = await fetch(
          `${hostBaseUrl}/api/remote/devices/${encodeURIComponent(claimOpJson.device.deviceId)}`,
          {
            method: 'DELETE',
            headers: hostAdminHeaders,
          }
        );
        assert.equal(revokeRes.status, 200);

        const afterRevokeRes = await fetch(`${remoteTunnelBase}/api/system/ops-summary`, {
          headers: rotatedHeaders,
        });
        assert.equal(afterRevokeRes.status, 401);

        // Also check unauthenticated WS rejection directly on host (401) and via tunnel (closed without snapshot)
        const directRejectedWs = await openWsExpectOutcome(
          `ws://127.0.0.1:${hostServer.port}/ws/bot?rt=cyr_invalid`
        );
        assert.equal(directRejectedWs.opened, false);
        assert.equal(directRejectedWs.statusCode, 401);

        const tunneledRejectedWs = await new Promise<{ closed: boolean; receivedSnapshot: boolean }>(
          (resolve) => {
            const ws = new WebSocket(
              `ws://127.0.0.1:${relayServer.port}/remote/hp-a-rumah/ws/bot?rt=cyr_invalid`
            );
            let receivedSnapshot = false;
            const timer = setTimeout(() => {
              ws.terminate();
              resolve({ closed: false, receivedSnapshot });
            }, 4000);
            ws.on('message', () => {
              receivedSnapshot = true;
            });
            ws.on('close', () => {
              clearTimeout(timer);
              resolve({ closed: true, receivedSnapshot });
            });
            ws.on('error', () => {
              // ignore, close follows
            });
          }
        );
        assert.equal(tunneledRejectedWs.closed, true);
        assert.equal(tunneledRejectedWs.receivedSnapshot, false);

        // Verify remote audit log recorded actions & blocks
        const auditRes = await fetch(`${hostBaseUrl}/api/remote/audit?limit=50`, {
          headers: hostAdminHeaders,
        });
        assert.equal(auditRes.status, 200);
        const auditJson = (await auditRes.json()) as {
          auditLogs: Array<{ path: string; statusCode: number; allowed: boolean }>;
        };
        assert.ok(auditJson.auditLogs.length >= 4);
      } finally {
        await hostServer.close();
        await relayServer.close();
      }
    }
  );
});
