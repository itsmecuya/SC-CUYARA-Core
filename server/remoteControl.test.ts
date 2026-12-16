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
import { toRelayWsUrl } from './remoteTunnelClient.ts';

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
    assert.ok(
      pairing.claimUrl?.startsWith('https://itsmecuya.vercel.app/remote/hp-rumah-test/?rt_pair=')
    );
    assert.equal(pairing.claimUrl?.includes('workers.dev'), false);
    assert.equal(
      mgr.getTunnelStatus().remoteDashboardUrl,
      'https://itsmecuya.vercel.app/remote/hp-rumah-test/'
    );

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

// ============================================================================
// 4. Cloudflare Worker Relay Protocol Compatibility (DO + WebSocket Hibernation)
// ============================================================================

test('Cloudflare Worker Relay (cloudflare-worker-relay.mjs): authenticates, normalizes hostId, relays HTTP/WS & auto-responds ping', async () => {
  const workerMod = (await import('../docs/remote-relay/cloudflare-worker-relay.mjs')) as {
    default: { fetch: (req: Request, env: Record<string, unknown>) => Promise<Response> };
    RelayHostRoom: new (state: unknown, env: Record<string, unknown>) => {
      fetch: (req: Request) => Promise<Response>;
      webSocketMessage: (ws: unknown, message: unknown) => void;
      webSocketClose: (ws: unknown, code: number, reason: string) => void;
    };
  };
  const { RemoteTunnelClient } = await import('./remoteTunnelClient.ts');
  const http = await import('node:http');
  const { WebSocketServer } = await import('ws');

  // Lightweight in-memory shim of Cloudflare WebSocketPair + Durable Object Hibernation
  class MockWorkerSocket {
    peer: MockWorkerSocket | null = null;
    attachment: unknown = null;
    tags: string[] = [];
    closed = false;
    listeners: Record<string, Array<(ev: any) => void>> = { message: [], close: [], error: [] };
    onMessageForward?: (data: any) => void;
    onCloseForward?: (code: number, reason: string) => void;

    accept(): void {}
    serializeAttachment(val: unknown): void {
      this.attachment = JSON.parse(JSON.stringify(val));
    }
    deserializeAttachment(): unknown {
      return this.attachment ? JSON.parse(JSON.stringify(this.attachment)) : null;
    }
    addEventListener(type: string, cb: (ev: any) => void): void {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(cb);
    }
    send(data: unknown): void {
      if (this.closed || !this.peer || this.peer.closed) return;
      if (this.peer.onMessageForward) {
        this.peer.onMessageForward(data);
      } else {
        for (const cb of this.peer.listeners.message || []) {
          cb({ data });
        }
      }
    }
    close(code = 1000, reason = ''): void {
      if (this.closed) return;
      this.closed = true;
      if (this.peer && !this.peer.closed) {
        this.peer.closed = true;
        if (this.peer.onCloseForward) {
          this.peer.onCloseForward(code, reason);
        } else {
          for (const cb of this.peer.listeners.close || []) {
            cb({ code, reason });
          }
        }
      }
    }
  }

  class MockWebSocketPair {
    0: MockWorkerSocket;
    1: MockWorkerSocket;
    constructor() {
      const a = new MockWorkerSocket();
      const b = new MockWorkerSocket();
      a.peer = b;
      b.peer = a;
      this[0] = a;
      this[1] = b;
    }
  }

  class MockAutoResponsePair {
    request: string;
    response: string;
    constructor(request: string, response: string) {
      this.request = request;
      this.response = response;
    }
  }

  const prevPair = (globalThis as Record<string, unknown>).WebSocketPair;
  const prevAuto = (globalThis as Record<string, unknown>).WebSocketRequestResponsePair;
  const prevResponse = globalThis.Response;

  // Polyfill Cloudflare Response(null, { status: 101, webSocket }) which Node's native Response rejects for status 101
  class CloudflareCompatResponse extends prevResponse {
    webSocket?: MockWorkerSocket;
    private readonly customStatus: number;
    private readonly customHeaders: Headers;
    constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: MockWorkerSocket }) {
      if (init?.status === 101 && init.webSocket) {
        super(null, { status: 200 });
        this.customStatus = 101;
        this.customHeaders = new Headers(init.headers);
        this.webSocket = init.webSocket;
      } else {
        super(body, init);
        this.customStatus = init?.status ?? 200;
        this.customHeaders = new Headers(init?.headers);
      }
    }
    get status(): number {
      return this.customStatus;
    }
  }

  (globalThis as Record<string, unknown>).WebSocketPair = MockWebSocketPair;
  (globalThis as Record<string, unknown>).WebSocketRequestResponsePair = MockAutoResponsePair;
  (globalThis as unknown as { Response: typeof Response }).Response =
    CloudflareCompatResponse as unknown as typeof Response;

  const workerSecret = 'cf-worker-shared-secret-2026';
  let doWakeups = 0;
  const rooms = new Map<string, { instance: InstanceType<typeof workerMod.RelayHostRoom>; sockets: MockWorkerSocket[]; autoPair: MockAutoResponsePair | null }>();

  const env = {
    CUYARA_RELAY_SECRET: workerSecret,
    RELAY_HOST_ROOM: {
      idFromName(name: string) {
        return name;
      },
      get(id: string) {
        if (!rooms.has(id)) {
          const sockets: MockWorkerSocket[] = [];
          const roomData = {
            instance: null as unknown as InstanceType<typeof workerMod.RelayHostRoom>,
            sockets,
            autoPair: null as MockAutoResponsePair | null,
          };
          const state = {
            setWebSocketAutoResponse(pair: MockAutoResponsePair) {
              roomData.autoPair = pair;
            },
            acceptWebSocket(ws: MockWorkerSocket, tags: string[] = []) {
              ws.tags = tags;
              sockets.push(ws);
            },
            getWebSockets(tag?: string) {
              return sockets.filter((s) => !s.closed && (!tag || s.tags.includes(tag)));
            },
          };
          roomData.instance = new workerMod.RelayHostRoom(state, env);
          rooms.set(id, roomData);
        }
        const entry = rooms.get(id)!;
        return {
          fetch(req: Request) {
            doWakeups += 1;
            return entry.instance.fetch(req);
          },
        };
      },
    },
  };

  // Wire a Node HTTP + WS server bridging real sockets to workerMod.default.fetch
  let maxWorkerWsFrameBytes = 0;
  const workerWss = new WebSocketServer({ noServer: true, maxPayload: 1_048_576 });
  const workerHttpServer = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
    const url = `http://127.0.0.1${req.url || '/'}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v);
    }
    const fetchReq = new Request(url, {
      method: req.method,
      headers,
      body: req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined,
    });
    const workerRes = await workerMod.default.fetch(fetchReq, env);
    res.writeHead(workerRes.status, Object.fromEntries(workerRes.headers.entries()));
    const ab = await workerRes.arrayBuffer();
    res.end(Buffer.from(ab));
  });

  workerHttpServer.on('upgrade', async (req, socket, head) => {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v);
    }
    const fetchReq = new Request(`http://127.0.0.1${req.url || '/'}`, {
      method: 'GET',
      headers,
    });
    const workerRes = (await workerMod.default.fetch(fetchReq, env)) as CloudflareCompatResponse;
    if (workerRes.status !== 101 || !workerRes.webSocket) {
      socket.write(`HTTP/1.1 ${workerRes.status} Rejected\r\nConnection: close\r\n\r\n`);
      socket.destroy();
      return;
    }

    const clientPeer = workerRes.webSocket;
    const serverSide = clientPeer.peer!;
    const roomId = Array.from(rooms.keys()).find((k) =>
      rooms.get(k)!.sockets.includes(serverSide)
    )!;
    const room = rooms.get(roomId)!;

    workerWss.handleUpgrade(req, socket, head, (nodeWs) => {
      clientPeer.onMessageForward = (data: unknown) => {
        const frameBytes =
          typeof data === 'string'
            ? Buffer.byteLength(data, 'utf8')
            : (data as Uint8Array).byteLength;
        if (frameBytes > maxWorkerWsFrameBytes) {
          maxWorkerWsFrameBytes = frameBytes;
        }
        if (nodeWs.readyState === WebSocket.OPEN) {
          nodeWs.send(typeof data === 'string' ? data : Buffer.from(data as Uint8Array));
        }
      };
      clientPeer.onCloseForward = (code: number, reason: string) => {
        try {
          nodeWs.close(code, reason);
        } catch {
          nodeWs.terminate();
        }
      };
      nodeWs.on('message', (data, isBinary) => {
        const frameBytes = isBinary
          ? (data as Buffer).length
          : Buffer.byteLength(data.toString(), 'utf8');
        if (frameBytes > maxWorkerWsFrameBytes) {
          maxWorkerWsFrameBytes = frameBytes;
        }
        const textOrBuf = isBinary ? new Uint8Array(data as Buffer) : data.toString();
        if (
          typeof textOrBuf === 'string' &&
          room.autoPair &&
          textOrBuf === room.autoPair.request
        ) {
          // Edge auto-response without calling room.instance.webSocketMessage (0 DO wakeup!)
          serverSide.send(room.autoPair.response);
          return;
        }
        room.instance.webSocketMessage(serverSide, textOrBuf);
      });
      nodeWs.on('close', (code, reason) => {
        serverSide.closed = true;
        room.instance.webSocketClose(serverSide, code, reason.toString());
      });
    });
  });

  // Tiny local target HTTP + WS app representing HP A's CUYARA server
  let lastLocalSeenClientIp = '';
  let lastLocalSeenSpoofHeader = '';
  const targetWss = new WebSocketServer({ noServer: true });
  targetWss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'hello', from: 'local-host' }));
    ws.on('message', (msg) => {
      ws.send(`echo:${msg.toString()}`);
    });
  });
  const localTargetServer = http.createServer(async (req, res) => {
    lastLocalSeenClientIp = String(req.headers['x-cuyara-remote-client-ip'] || '');
    lastLocalSeenSpoofHeader = String(req.headers['x-cuyara-remote-tunnel-internal'] || '');
    if (req.url === '/api/empty-204') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.url === '/api/large-echo' && req.method === 'POST') {
      const reqChunks: Buffer[] = [];
      for await (const c of req) reqChunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const reqBody = Buffer.concat(reqChunks).toString('utf8');
      const paddedResponse = JSON.stringify({
        ok: true,
        receivedBytes: Buffer.byteLength(reqBody, 'utf8'),
        echoSample: reqBody.slice(0, 64),
        largePad: 'Z'.repeat(1_250_000),
      });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(paddedResponse);
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, path: req.url, clientIp: lastLocalSeenClientIp }));
  });
  localTargetServer.on('upgrade', (req, socket, head) => {
    targetWss.handleUpgrade(req, socket, head, (ws) => targetWss.emit('connection', ws, req));
  });

  const dir = makeTempDir('cuyara-cf-sim-');
  const masterKey = crypto.randomBytes(32).toString('base64');
  let tunnelClient: InstanceType<typeof RemoteTunnelClient> | null = null;

  try {
    await new Promise<void>((resolve) => workerHttpServer.listen(0, '127.0.0.1', resolve));
    await new Promise<void>((resolve) => localTargetServer.listen(0, '127.0.0.1', resolve));
    const workerPort = (workerHttpServer.address() as { port: number }).port;
    const targetPort = (localTargetServer.address() as { port: number }).port;
    const workerBaseUrl = `http://127.0.0.1:${workerPort}`;

    // 1. Worker health check
    const health = await fetch(`${workerBaseUrl}/relay/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { protocolVersion: number };
    assert.equal(healthJson.protocolVersion, 2);

    // 2. Unauthorized /ws/relay-host MUST fail 401 BEFORE waking Durable Object
    const beforeWakeups = doWakeups;
    const unauthWs = await openWsExpectOutcome(
      `ws://127.0.0.1:${workerPort}/ws/relay-host?hostId=hp-cf-test`
    );
    assert.equal(unauthWs.opened, false);
    assert.equal(unauthWs.statusCode, 401);
    assert.equal(doWakeups, beforeWakeups);

    // 3. Connect real RemoteTunnelClient to Cloudflare Worker Relay
    await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: masterKey }, async () => {
      const rc = new RemoteControlManager(dir);
      rc.updateRelayConfig({
        mode: 'RELAY_TUNNEL',
        enabled: true,
        relayUrl: workerBaseUrl,
        hostId: 'hp-cf-test',
        hostLabel: 'CF Test Host',
        relaySecret: workerSecret,
        allowLocalRelay: true,
      });

      tunnelClient = new RemoteTunnelClient({
        remoteManager: rc,
        getLocalPort: () => targetPort,
        internalTunnelSecret: 'internal-secret-999',
      });
      tunnelClient.start();

      await waitForCondition(() => rc.getTunnelStatus().connected === true);

      // 4. Case-insensitive /remote/HP-CF-TEST/ routes to the same normalized DO room
      const forwardedRes = await fetch(`${workerBaseUrl}/remote/HP-CF-TEST/api/ping-check?x=1`, {
        headers: {
          'cf-connecting-ip': '203.0.113.42',
          'x-cuyara-remote-tunnel-internal': 'forged-by-attacker',
        },
      });
      assert.equal(forwardedRes.status, 200);
      const forwardedJson = (await forwardedRes.json()) as { ok: boolean; path: string; clientIp: string };
      assert.equal(forwardedJson.ok, true);
      assert.equal(forwardedJson.path, '/api/ping-check?x=1');
      assert.equal(forwardedJson.clientIp, '203.0.113.42');
      assert.equal(lastLocalSeenClientIp, '203.0.113.42');
      assert.equal(lastLocalSeenSpoofHeader, 'internal-secret-999');

      // 5. Tunneled client WebSocket over Cloudflare Worker DO (including early frame queue)
      const clientWs = new WebSocket(`ws://127.0.0.1:${workerPort}/remote/hp-cf-test/ws/bot`);
      clientWs.on('open', () => {
        clientWs.send('early-frame-cf');
      });
      const wsReplies = await new Promise<string[]>((resolve, reject) => {
        const collected: string[] = [];
        const timer = setTimeout(() => reject(new Error('CF WS timeout')), 5000);
        clientWs.on('message', (data) => {
          const text = data.toString();
          collected.push(text);
          if (text.includes('local-host')) {
            clientWs.send('halo-cf');
          }
          if (collected.includes('echo:early-frame-cf') && collected.includes('echo:halo-cf')) {
            clearTimeout(timer);
            resolve(collected);
          }
        });
        clientWs.on('error', reject);
      });
      assert.ok(wsReplies.includes('echo:early-frame-cf'));
      assert.ok(wsReplies.includes('echo:halo-cf'));

      // 6. Chunked > 1 MiB HTTP payload relay stays strictly < 1 MiB per WS frame on Workers/DO
      const largeBody = JSON.stringify({ blob: 'A'.repeat(1_150_000) });
      const largeRes = await fetch(`${workerBaseUrl}/remote/hp-cf-test/api/large-echo`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: largeBody,
      });
      assert.equal(largeRes.status, 200);
      const largeJson = (await largeRes.json()) as {
        ok: boolean;
        receivedBytes: number;
        largePad: string;
      };
      assert.equal(largeJson.ok, true);
      assert.equal(largeJson.receivedBytes, Buffer.byteLength(largeBody, 'utf8'));
      assert.equal(largeJson.largePad.length, 1_250_000);
      assert.ok(
        maxWorkerWsFrameBytes > 0 && maxWorkerWsFrameBytes < 1_048_576,
        `Expected all DO WS frames < 1 MiB, saw ${maxWorkerWsFrameBytes}`
      );

      // 7. Null-body 204 response does not throw TypeError in Workers Response
      const emptyRes = await fetch(`${workerBaseUrl}/remote/hp-cf-test/api/empty-204`);
      assert.equal(emptyRes.status, 204);

      // 8. Host reconnect replacement keeps room healthy and records timestamps
      const beforeReconnectCount = rc.getTunnelStatus().lastConnectedAtMs;
      assert.ok(typeof beforeReconnectCount === 'number' && beforeReconnectCount > 0);
      tunnelClient.reconnectNow();
      await waitForCondition(
        () =>
          rc.getTunnelStatus().connected === true &&
          (rc.getTunnelStatus().lastConnectedAtMs ?? 0) >= (beforeReconnectCount ?? 0)
      );
      const postReconnectCheck = await fetch(`${workerBaseUrl}/remote/hp-cf-test/api/after-reconnect`);
      assert.equal(postReconnectCheck.status, 200);

      clientWs.close();
      tunnelClient.stop();
    });
  } finally {
    (tunnelClient as InstanceType<typeof RemoteTunnelClient> | null)?.stop();
    workerWss.close();
    targetWss.close();
    workerHttpServer.close();
    localTargetServer.close();
    (globalThis as Record<string, unknown>).WebSocketPair = prevPair;
    (globalThis as Record<string, unknown>).WebSocketRequestResponsePair = prevAuto;
    (globalThis as unknown as { Response: typeof Response }).Response = prevResponse;
  }
});

// ============================================================================
// 5. Android Network Lifecycle, Auth Rejection Loop Prevention & Security Hygiene
// ============================================================================

test('RemoteTunnelClient: pauses when offline, recovers on WIFI->CELLULAR switch without duplicate sockets, and halts loop on 4003 secret rejection', async () => {
  const { RemoteRelayHub } = await import('./remoteRelayHub.ts');
  const { RemoteTunnelClient } = await import('./remoteTunnelClient.ts');
  const http = await import('node:http');

  const dir = makeTempDir('cuyara-rc-lifecycle-');
  const masterKey = crypto.randomBytes(32).toString('base64');
  const hub = new RemoteRelayHub({ requireKnownHosts: true });
  hub.allowHostSecret('hp-android-1', 'valid-secret-123456');

  const hubServer = http.createServer((req, res) => {
    void hub.handleHttpRequest(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  hubServer.on('upgrade', (req, socket, head) => {
    if (!hub.handleUpgrade(req, socket, head)) {
      socket.destroy();
    }
  });

  await new Promise<void>((resolve) => hubServer.listen(0, '127.0.0.1', resolve));
  const hubPort = (hubServer.address() as { port: number }).port;
  const hubUrl = `http://127.0.0.1:${hubPort}`;

  let client: InstanceType<typeof RemoteTunnelClient> | null = null;
  try {
    await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: masterKey }, async () => {
      const mgr = new RemoteControlManager(dir);

      // 1. Bad secret MUST NOT cause infinite reconnect loop (4003 stops backoff cleanly)
      mgr.updateRelayConfig({
        mode: 'RELAY_TUNNEL',
        enabled: true,
        relayUrl: hubUrl,
        hostId: 'hp-android-1',
        relaySecret: 'wrong-secret-99999999',
        allowLocalRelay: true,
      });
      client = new RemoteTunnelClient({
        remoteManager: mgr,
        getLocalPort: () => 3000,
        internalTunnelSecret: 'internal',
      });
      client.start();

      await waitForCondition(() => mgr.getTunnelStatus().state === 'ERROR');
      const authErrStatus = mgr.getTunnelStatus();
      assert.equal(authErrStatus.connected, false);
      assert.equal(authErrStatus.nextRetryDelayMs, null);
      const countAtErr = authErrStatus.reconnectCount;
      await new Promise((r) => setTimeout(r, 350));
      assert.equal(mgr.getTunnelStatus().reconnectCount, countAtErr);

      // 2. Fix secret via updateRelayConfig + syncWithConfig -> immediately connects
      mgr.updateRelayConfig({
        relaySecret: 'valid-secret-123456',
        allowLocalRelay: true,
      });
      client.syncWithConfig();
      await waitForCondition(() => mgr.getTunnelStatus().connected && hub.hasConnectedHost('hp-android-1'));
      assert.equal(hub.getConnectedHostCount(), 1);

      // 3. Android reports offline (e.g. lost connectivity) -> pauses tunnel cleanly with no retry timer
      client.onNetworkStateChange({ online: false, transport: 'NONE', reason: 'network_lost' });
      await waitForCondition(() => !hub.hasConnectedHost('hp-android-1'));
      const offlineStatus = mgr.getTunnelStatus();
      assert.equal(offlineStatus.connected, false);
      assert.equal(offlineStatus.state, 'DISCONNECTED');
      assert.equal(offlineStatus.nextRetryDelayMs, null);

      // 4. Android regains network on CELLULAR -> reconnects cleanly (single host socket)
      client.onNetworkStateChange({ online: true, transport: 'CELLULAR', reason: 'network_available' });
      await waitForCondition(() => mgr.getTunnelStatus().connected && hub.hasConnectedHost('hp-android-1'));
      assert.equal(hub.getConnectedHostCount(), 1);

      // 5. Transport switch CELLULAR -> WIFI while socket open -> replaces stale socket without duplicates
      client.onNetworkStateChange({ online: true, transport: 'WIFI', reason: 'transport_switched' });
      await waitForCondition(() => mgr.getTunnelStatus().connected && hub.hasConnectedHost('hp-android-1'));
      assert.equal(hub.getConnectedHostCount(), 1);

      client.stop();
    });
  } finally {
    (client as InstanceType<typeof RemoteTunnelClient> | null)?.stop();
    hub.close();
    hubServer.close();
  }
});

test('Security Hygiene: sanitizeLogText redacts cyr_ remote tokens & secrets, and RemoteControlManager prunes & expires pairings', async () => {
  const { sanitizeLogText } = await import('./logger.ts');
  const sampleLog =
    'Auth fail Authorization: Bearer cyr_AbCdEf1234567890xyz token=cyr_9876543210abcdef url=https://w.dev/remote/h/?rt=cyr_111222333444&secret=supersecret123 x-cuyara-relay-secret=relsec999';
  const cleaned = sanitizeLogText(sampleLog);
  assert.equal(cleaned.includes('cyr_AbCdEf1234567890xyz'), false);
  assert.equal(cleaned.includes('cyr_9876543210abcdef'), false);
  assert.equal(cleaned.includes('cyr_111222333444'), false);
  assert.equal(cleaned.includes('supersecret123'), false);
  assert.equal(cleaned.includes('relsec999'), false);

  const dir = makeTempDir('cuyara-rc-prune-');
  const masterKey = crypto.randomBytes(32).toString('base64');
  await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: masterKey }, async () => {
    const mgr = new RemoteControlManager(dir);
    // Create 35 pairings (> MAX_PAIRINGS=30); claim/revoke a few, verify cap=30 preserves active PENDING items
    const createdCodes: string[] = [];
    for (let i = 0; i < 35; i += 1) {
      const p = await mgr.createPairingChallenge({ deviceLabel: `Dev-${i}`, scope: 'OPERATOR' });
      createdCodes.push(p.pairingCode);
    }
    const pairings = mgr.listPairings(false);
    assert.equal(pairings.length, 30);

    // Expire an internal pairing challenge and assert claim rejects AND persists EXPIRED status
    const first = pairings[0];
    const internalMgr = mgr as unknown as {
      state: { pairings: Array<{ pairingId: string; expiresAtMs: number; status: string }> };
    };
    const internalTarget = internalMgr.state.pairings.find((p) => p.pairingId === first.pairingId);
    assert.ok(internalTarget);
    internalTarget.expiresAtMs = Date.now() - 1000;
    assert.throws(() =>
      mgr.claimPairingChallenge({
        pairingCode: first.pairingCode,
        deviceName: 'Late Device',
      })
    );
    const reloadedAfterExpire = new RemoteControlManager(dir);
    const reloadedPairing = reloadedAfterExpire
      .listPairings(false)
      .find((p) => p.pairingId === first.pairingId);
    assert.equal(reloadedPairing?.status, 'EXPIRED');
  });
});

test('Remote RBAC & Security Refinement: cross-device token rotation, HOST_ONLY barriers, and REMOTE_DISABLED eviction', async () => {
  const { RemoteRelayHub } = await import('./remoteRelayHub.ts');
  const http = await import('node:http');
  const dir = makeTempDir('cuyara-rc-rbac-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  const masterKey = crypto.randomBytes(32).toString('base64');

  const relayHub = new RemoteRelayHub();
  const relayHttp = http.createServer((req, res) => {
    void relayHub.handleHttpRequest(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  relayHttp.on('upgrade', (req, socket, head) => {
    if (!relayHub.handleUpgrade(req, socket, head)) {
      socket.destroy();
    }
  });
  await new Promise<void>((resolve) => relayHttp.listen(0, '127.0.0.1', resolve));
  const relayPort = (relayHttp.address() as { port: number }).port;

  let hostServer: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;
  try {
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '1',
        CUYARA_REQUIRE_AUTH: 'true',
        CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
        CUYARA_KEYSTORE_MASTER_KEY: masterKey,
        CUYARA_ALLOW_LOCAL_RELAY: '1',
      },
      async () => {
        hostServer = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const hostBase = `http://127.0.0.1:${hostServer.port}`;
        const localHdr = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localRpcToken,
        };
        const adminPass = 'AdminSec#2026!';
        const userPass = 'UserSec#2026!';
        const pin = '246810';

        const bootRes = await fetch(`${hostBase}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: localHdr,
          body: JSON.stringify({
            username: 'owneradmin',
            displayName: 'Owner Admin',
            password: adminPass,
            pin,
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as {
          token: string;
          ownerToken: string;
          reauthToken: string;
        };

        // Create a regular non-admin USER account
        const createUserRes = await fetch(`${hostBase}/api/auth/users`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
            'x-cuyara-owner-reauth': bootJson.reauthToken,
          },
          body: JSON.stringify({
            username: 'staffbiasa',
            displayName: 'Staff Biasa',
            password: userPass,
            role: 'USER',
          }),
        });
        assert.equal(createUserRes.status, 200);

        const userLoginRes = await fetch(`${hostBase}/api/auth/login`, {
          method: 'POST',
          headers: localHdr,
          body: JSON.stringify({ username: 'staffbiasa', password: userPass }),
        });
        assert.equal(userLoginRes.status, 200);
        const userLoginJson = (await userLoginRes.json()) as { token: string };

        // Enable tunnel to local relay
        const cfgRes = await fetch(`${hostBase}/api/remote/relay/config`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
            'x-cuyara-owner-reauth': bootJson.reauthToken,
          },
          body: JSON.stringify({
            mode: 'RELAY_TUNNEL',
            enabled: true,
            relayUrl: `http://127.0.0.1:${relayPort}`,
            hostId: 'hp-rbac-test',
            relaySecret: 'super-secret-rbac-2026',
            allowLocalRelay: true,
          }),
        });
        assert.equal(cfgRes.status, 200);
        await waitForCondition(
          () =>
            Boolean(hostServer?.remoteControl.getTunnelStatus().connected) &&
            relayHub.hasConnectedHost('hp-rbac-test')
        );

        const tunnelBase = `http://127.0.0.1:${relayPort}/remote/hp-rbac-test`;

        // Create two remote pairings: REMOTE_ADMIN and OPERATOR
        const adminPairRes = await fetch(`${hostBase}/api/remote/pairings`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
            'x-cuyara-owner-reauth': bootJson.reauthToken,
          },
          body: JSON.stringify({ deviceLabel: 'Admin Laptop', scope: 'REMOTE_ADMIN' }),
        });
        const adminPairJson = (await adminPairRes.json()) as { pairing: { pairingCode: string } };

        const opPairRes = await fetch(`${hostBase}/api/remote/pairings`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
            'x-cuyara-owner-reauth': bootJson.reauthToken,
          },
          body: JSON.stringify({ deviceLabel: 'Operator HP', scope: 'OPERATOR' }),
        });
        const opPairJson = (await opPairRes.json()) as { pairing: { pairingCode: string } };

        const claimAdmin = (await (
          await fetch(`${tunnelBase}/api/remote/pairings/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pairingCode: adminPairJson.pairing.pairingCode }),
          })
        ).json()) as { token: string; device: { deviceId: string } };

        const claimOp = (await (
          await fetch(`${tunnelBase}/api/remote/pairings/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pairingCode: opPairJson.pairing.pairingCode }),
          })
        ).json()) as { token: string; device: { deviceId: string } };

        const remoteAdminHeaders = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-remote-token': claimAdmin.token,
          'x-cuyara-owner-token': bootJson.ownerToken,
          'x-cuyara-owner-reauth': bootJson.reauthToken,
        };
        const remoteOpHeaders = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-remote-token': claimOp.token,
          'x-cuyara-owner-token': bootJson.ownerToken,
        };

        // 1. Regular non-admin USER on host CANNOT rotate remote device tokens (403)
        const userRotateRes = await fetch(`${hostBase}/api/remote/auth/rotate`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${userLoginJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
          },
          body: JSON.stringify({ deviceId: claimOp.device.deviceId }),
        });
        assert.equal(userRotateRes.status, 403);

        // 2. OPERATOR remote device CANNOT rotate another device's token (403)
        const opCrossRotate = await fetch(`${tunnelBase}/api/remote/auth/rotate`, {
          method: 'POST',
          headers: remoteOpHeaders,
          body: JSON.stringify({ deviceId: claimAdmin.device.deviceId }),
        });
        assert.equal(opCrossRotate.status, 403);

        // 3. REMOTE_ADMIN CAN rotate another remote device's token cleanly
        const adminCrossRotate = await fetch(`${tunnelBase}/api/remote/auth/rotate`, {
          method: 'POST',
          headers: remoteAdminHeaders,
          body: JSON.stringify({ deviceId: claimOp.device.deviceId }),
        });
        assert.equal(adminCrossRotate.status, 200);
        const adminRotateJson = (await adminCrossRotate.json()) as {
          token: string;
          device: { deviceId: string };
        };
        assert.equal(adminRotateJson.device.deviceId, claimOp.device.deviceId);
        assert.notEqual(adminRotateJson.token, claimOp.token);

        // 4. HOST_ONLY sensitive routes remain blocked even for REMOTE_ADMIN with valid reauth
        const remotePinChange = await fetch(`${tunnelBase}/api/security/owner/change-pin`, {
          method: 'POST',
          headers: remoteAdminHeaders,
          body: JSON.stringify({ currentPin: pin, newPin: '998877' }),
        });
        assert.equal(remotePinChange.status, 403);
        assert.equal(
          ((await remotePinChange.json()) as { code?: string }).code,
          'HOST_ONLY_OWNER_PIN'
        );

        const remotePluginInstall = await fetch(`${tunnelBase}/api/bot/plugins/custom`, {
          method: 'POST',
          headers: remoteAdminHeaders,
          body: JSON.stringify({
            id: 'remote-evil',
            name: 'Remote Evil',
            code: 'module.exports = {};',
            acceptUntrustedRisk: true,
          }),
        });
        assert.equal(remotePluginInstall.status, 403);
        assert.equal(
          ((await remotePluginInstall.json()) as { code?: string }).code,
          'HOST_ONLY_PLUGIN_INSTALL'
        );

        // 5. Disabling remote access closes active remote WS (4001 REMOTE_DISABLED) and rejects HTTP
        const wsTicketJson = (await (
          await fetch(`${tunnelBase}/api/auth/ws-ticket`, {
            method: 'POST',
            headers: remoteAdminHeaders,
            body: JSON.stringify({}),
          })
        ).json()) as { ticket: string };

        const remoteWs = new WebSocket(
          `ws://127.0.0.1:${relayPort}/remote/hp-rbac-test/ws/bot?rt=${encodeURIComponent(
            claimAdmin.token
          )}&ot=${encodeURIComponent(bootJson.ownerToken)}&ticket=${encodeURIComponent(
            wsTicketJson.ticket
          )}`
        );
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Remote WS open timeout')), 5000);
          remoteWs.on('message', () => {
            clearTimeout(timer);
            resolve();
          });
          remoteWs.on('error', reject);
        });

        const wsClosedPromise = new Promise<{ code: number; reason: string }>((resolve) => {
          remoteWs.on('close', (code, reason) => resolve({ code, reason: reason.toString() }));
        });

        const disableRes = await fetch(`${hostBase}/api/remote/relay/config`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': bootJson.ownerToken,
            'x-cuyara-owner-reauth': bootJson.reauthToken,
          },
          body: JSON.stringify({ mode: 'DISABLED', enabled: false }),
        });
        assert.equal(disableRes.status, 200);
        const closedInfo = await wsClosedPromise;
        assert.equal(closedInfo.code, 4001);
        assert.equal(closedInfo.reason, 'REMOTE_DISABLED');

        const disabledHttpRes = await fetch(`${hostBase}/api/system/ops-summary`, {
          headers: remoteAdminHeaders,
        });
        assert.equal(disabledHttpRes.status, 403);
        assert.equal(
          ((await disabledHttpRes.json()) as { code?: string }).code,
          'REMOTE_DISABLED'
        );
      }
    );
  } finally {
    if (hostServer) {
      await (hostServer as Awaited<ReturnType<typeof startCuyaraServer>>).close();
    }
    relayHub.close();
    relayHttp.closeAllConnections?.();
    relayHttp.close();
  }
});

test('Regression: browser/controller URLs use Vercel proxy while Host outbound tunnel remains on Cloudflare Worker and API never leaks workers.dev', async () => {
  const dir = makeTempDir('cuyara-rc-vercel-proxy-');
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
      const mgr = new RemoteControlManager(dir);
      mgr.updateRelayConfig({
        mode: 'RELAY_TUNNEL',
        enabled: true,
        relayUrl: 'https://cuyara-remote-relay.kontakcuya.workers.dev',
        hostId: 'hp-pixel-01',
        hostLabel: 'HP Pixel Prod',
      });

      // 1. Host outbound tunnel STILL connects directly to Cloudflare Worker (never Vercel)
      const internalCfg = mgr.getInternalRelayConfig();
      assert.equal(internalCfg.relayUrl, 'https://cuyara-remote-relay.kontakcuya.workers.dev');
      assert.equal(
        toRelayWsUrl(internalCfg.relayUrl, internalCfg.hostId),
        'wss://cuyara-remote-relay.kontakcuya.workers.dev/ws/relay-host?hostId=hp-pixel-01'
      );

      // 2. All browser/controller URLs & QR point exclusively to Vercel canonical proxy
      const tunnelSnap = mgr.getTunnelStatus();
      assert.equal(
        tunnelSnap.remoteDashboardUrl,
        'https://itsmecuya.vercel.app/remote/hp-pixel-01/'
      );
      const pairing = await mgr.createPairingChallenge({
        deviceLabel: 'Browser Controller',
        scope: 'REMOTE_ADMIN',
      });
      assert.equal(
        pairing.claimUrl,
        `https://itsmecuya.vercel.app/remote/hp-pixel-01/?rt_pair=${encodeURIComponent(pairing.pairingCode)}`
      );
      assert.ok(pairing.qrDataUrl?.startsWith('data:image/png;base64,'));
      assert.equal(pairing.claimUrl?.includes('workers.dev'), false);

      // 3. Reject attempts to set workers.dev as publicOriginUrl for browsers
      assert.throws(
        () =>
          mgr.updateRelayConfig({
            publicOriginUrl: 'https://cuyara-remote-relay.kontakcuya.workers.dev',
          }),
        /workers\.dev/
      );

      // 4. Redacted view for remote browsers strips workers.dev from config, tunnel, and lastError
      mgr.updateTunnelTelemetry({
        lastError:
          'connect ECONNREFUSED wss://cuyara-remote-relay.kontakcuya.workers.dev/ws/relay-host',
      });
      const browserView = mgr.getStatusSnapshot({
        redactRelayUrl: true,
        maskPairingCodes: true,
      });
      assert.equal(browserView.config.relayUrl, '');
      assert.equal(browserView.tunnel.relayUrl, '');
      assert.equal(
        browserView.tunnel.remoteDashboardUrl,
        'https://itsmecuya.vercel.app/remote/hp-pixel-01/'
      );
      assert.equal(JSON.stringify(browserView).includes('workers.dev'), false);

      // 5. Live HTTP endpoint & CORS checks via startCuyaraServer
      const hostDir = makeTempDir('cuyara-rc-vercel-srv-');
      const hostServer = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: hostDir,
        skipViteMiddleware: true,
      });
      const hostBase = `http://127.0.0.1:${hostServer.port}`;
      const localHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };
      try {
        const bootRes = await fetch(`${hostBase}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: localHeaders,
          body: JSON.stringify({
            username: 'ownervercel',
            displayName: 'Owner Vercel',
            password: 'MasterPassword#2026',
            pin: '246810',
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as {
          token: string;
          ownerToken: string;
          reauthToken: string;
        };
        const hostAdminHeaders = {
          ...localHeaders,
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-owner-token': bootJson.ownerToken,
          'x-cuyara-owner-reauth': bootJson.reauthToken,
        };

        const cfgRes = await fetch(`${hostBase}/api/remote/relay/config`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            mode: 'RELAY_TUNNEL',
            enabled: true,
            relayUrl: 'https://cuyara-remote-relay.kontakcuya.workers.dev',
            hostId: 'hp-srv-01',
          }),
        });
        assert.equal(cfgRes.status, 200);
        const cfgJson = (await cfgRes.json()) as {
          status: { tunnel: { remoteDashboardUrl: string | null } };
        };
        assert.equal(
          cfgJson.status.tunnel.remoteDashboardUrl,
          'https://itsmecuya.vercel.app/remote/hp-srv-01/'
        );

        // Public /api/remote/health never leaks workers.dev
        const healthRes = await fetch(`${hostBase}/api/remote/health`);
        assert.equal(healthRes.status, 200);
        const healthText = await healthRes.text();
        assert.equal(healthText.includes('workers.dev'), false);
        assert.equal(
          (JSON.parse(healthText) as { remoteDashboardUrl: string }).remoteDashboardUrl,
          'https://itsmecuya.vercel.app/remote/hp-srv-01/'
        );

        // Issue & claim REMOTE_ADMIN pairing, then verify remote client never sees workers.dev in API responses
        const pairRes = await fetch(`${hostBase}/api/remote/pairings`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            deviceLabel: 'Vercel Remote Admin',
            scope: 'REMOTE_ADMIN',
          }),
        });
        assert.equal(pairRes.status, 200);
        const pairJson = (await pairRes.json()) as {
          pairing: { pairingCode: string; claimUrl: string };
        };
        assert.equal(
          pairJson.pairing.claimUrl.startsWith(
            'https://itsmecuya.vercel.app/remote/hp-srv-01/?rt_pair='
          ),
          true
        );

        const claimRes = await fetch(`${hostBase}/api/remote/pairings/claim`, {
          method: 'POST',
          headers: hostAdminHeaders,
          body: JSON.stringify({
            pairingCode: pairJson.pairing.pairingCode,
            deviceName: 'Chrome Vercel',
          }),
        });
        assert.equal(claimRes.status, 200);
        const claimJson = (await claimRes.json()) as { token: string };

        const remoteAdminHeaders = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-owner-token': bootJson.ownerToken,
          'x-cuyara-owner-reauth': bootJson.reauthToken,
          'x-cuyara-remote-token': claimJson.token,
        };

        const remoteStatusRes = await fetch(`${hostBase}/api/remote/status`, {
          headers: remoteAdminHeaders,
        });
        assert.equal(remoteStatusRes.status, 200);
        const remoteStatusText = await remoteStatusRes.text();
        assert.equal(remoteStatusText.includes('workers.dev'), false);
        const remoteStatusParsed = JSON.parse(remoteStatusText) as {
          config: { relayUrl: string };
          tunnel: { relayUrl: string; remoteDashboardUrl: string | null };
        };
        assert.equal(remoteStatusParsed.config.relayUrl, '');
        assert.equal(remoteStatusParsed.tunnel.relayUrl, '');
        assert.equal(
          remoteStatusParsed.tunnel.remoteDashboardUrl,
          'https://itsmecuya.vercel.app/remote/hp-srv-01/'
        );

        const recoverRes = await fetch(`${hostBase}/api/bot/recover-connection`, {
          method: 'POST',
          headers: remoteAdminHeaders,
          body: JSON.stringify({}),
        });
        assert.equal(recoverRes.status, 200);
        const recoverText = await recoverRes.text();
        assert.equal(recoverText.includes('workers.dev'), false);

        // Remote admin saving config with empty relayUrl MUST preserve Host's outbound Worker relayUrl
        const remoteSaveRes = await fetch(`${hostBase}/api/remote/relay/config`, {
          method: 'POST',
          headers: remoteAdminHeaders,
          body: JSON.stringify({
            mode: 'RELAY_TUNNEL',
            enabled: true,
            relayUrl: '',
            hostLabel: 'HP Prod Updated',
          }),
        });
        assert.equal(remoteSaveRes.status, 200);
        assert.equal(
          hostServer.remoteControl.getInternalRelayConfig().relayUrl,
          'https://cuyara-remote-relay.kontakcuya.workers.dev'
        );

        // CORS allows canonical Vercel origin and rejects workers.dev origin
        const vercelCorsRes = await fetch(`${hostBase}/api/remote/health`, {
          method: 'OPTIONS',
          headers: { Origin: 'https://itsmecuya.vercel.app' },
        });
        assert.equal(vercelCorsRes.status, 204);
        assert.equal(
          vercelCorsRes.headers.get('access-control-allow-origin'),
          'https://itsmecuya.vercel.app'
        );

        const workerCorsRes = await fetch(`${hostBase}/api/remote/health`, {
          method: 'OPTIONS',
          headers: { Origin: 'https://cuyara-remote-relay.kontakcuya.workers.dev' },
        });
        assert.equal(workerCorsRes.status, 403);
      } finally {
        await hostServer.close();
      }
    }
  );
});


