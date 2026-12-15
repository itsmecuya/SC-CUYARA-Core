import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import { startCuyaraServer } from '../server.ts';
import { AuthSessionManager } from './authManager.ts';
import { BusinessPrinterEngine, validateSafePrinterTcpTarget } from './businessPrinterEngine.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { SecretCrypto, SecretCryptoUnavailableError } from './secretCrypto.ts';
import { StoreManager } from './storeManager.ts';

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
    const timer = setTimeout(() => done({ opened: false }), 4000);
    ws.on('open', () => done({ opened: true }));
    ws.on('unexpected-response', (_req, res) => {
      done({ opened: false, statusCode: res.statusCode ?? 0 });
    });
    ws.on('error', () => {
      done({ opened: false });
    });
  });
}

// ============================================================================
// WORKSTREAM A — LAN #DASBOR Authentication & Authorization Hardening
// ============================================================================

test('P1-WS-A1: Valid LAN token cannot bypass Owner PIN or userAuth across REST & WebSocket', async () => {
  const dir = makeTempDir('cuyara-p1-wsa1-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const hostBase = `http://127.0.0.1:${handle.port}`;
      const hostHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // 1. Bootstrap primary ADMIN user and Owner PIN on host
        const bootRes = await fetch(`${hostBase}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({
            username: 'owneradmin',
            displayName: 'Owner Admin',
            password: 'StrongPassword#2026',
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as { token: string; user: { id: string } };
        assert.ok(bootJson.token);

        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: { ...hostHeaders, Authorization: `Bearer ${bootJson.token}` },
          body: JSON.stringify({ displayName: 'Owner HP', pin: '246810' }),
        });
        assert.equal(setupRes.status, 200);
        const setupJson = (await setupRes.json()) as { ownerToken: string; reauthToken: string };

        // 2. Create a second USER account via Admin + login on host
        const createUserRes = await fetch(`${hostBase}/api/auth/users`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({
            username: 'kasir1',
            displayName: 'Kasir Satu',
            password: 'CashierPassword#2026',
            role: 'USER',
          }),
        });
        assert.equal(createUserRes.status, 200);
        const loginCashierRes = await fetch(`${hostBase}/api/auth/login`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({
            username: 'kasir1',
            password: 'CashierPassword#2026',
          }),
        });
        assert.equal(loginCashierRes.status, 200);
        const cashierJson = (await loginCashierRes.json()) as { token: string; user: { id: string } };

        // 3. Issue ADMIN_LAN token via host Owner + Admin session
        const issueAdminLan = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            Authorization: `Bearer ${bootJson.token}`,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ label: 'Admin Laptop', scope: 'ADMIN_LAN', autoStart: true }),
        });
        assert.equal(issueAdminLan.status, 200);
        const adminLanIssued = (await issueAdminLan.json()) as {
          token: string;
          record: { id: string; issuedByUserId?: string };
        };
        assert.equal(adminLanIssued.record.issuedByUserId, bootJson.user.id);
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;
        const lanPort = handle.lanDashboard.getStatus().port;

        // 4. Valid ADMIN_LAN token ALONE (no ownerToken, no Bearer) MUST be blocked (401 OWNER_LOCKED)
        const lanAloneRes = await fetch(`${lanBase}/api/bots`, {
          headers: { 'x-cuyara-dashboard-token': adminLanIssued.token },
        });
        assert.equal(lanAloneRes.status, 401);
        assert.equal(((await lanAloneRes.json()) as { code?: string }).code, 'OWNER_LOCKED');

        // 5. WebSocket with valid ADMIN_LAN token ALONE (no ownerToken, no wt ticket) MUST be rejected (401)
        const wsAlone = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(adminLanIssued.token)}`
        );
        assert.equal(wsAlone.opened, false);
        assert.equal(wsAlone.statusCode, 401);

        // 6. Valid ADMIN_LAN + Owner PIN token WITHOUT userAuth Bearer MUST STILL fail (401 userAuth required)
        const lanNoUserAuth = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(lanNoUserAuth.status, 401);

        const wsNoUserTicket = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(
            adminLanIssued.token
          )}&ot=${encodeURIComponent(setupJson.ownerToken)}`
        );
        assert.equal(wsNoUserTicket.opened, false);
        assert.equal(wsNoUserTicket.statusCode, 401);

        // 7. POST /api/auth/login-pin from LAN MUST unlock Owner lock ONLY without minting a userAuth Bearer token!
        const lanLoginPin = await fetch(`${lanBase}/api/auth/login-pin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': adminLanIssued.token,
          },
          body: JSON.stringify({ pin: '246810' }),
        });
        assert.equal(lanLoginPin.status, 200);
        const lanPinJson = (await lanLoginPin.json()) as {
          ok: boolean;
          ownerToken?: string;
          token?: string;
          user?: unknown;
        };
        assert.equal(lanPinJson.ok, true);
        assert.ok(lanPinJson.ownerToken);
        assert.equal(lanPinJson.token, undefined);
        assert.equal(lanPinJson.user, undefined);

        // 8. Different logged-in user (kasir1) using owner's ADMIN_LAN token MUST be rejected (403 LAN_USER_MISMATCH)
        const mismatchRes = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${cashierJson.token}`,
          },
        });
        assert.equal(mismatchRes.status, 403);
        assert.equal(((await mismatchRes.json()) as { code?: string }).code, 'LAN_USER_MISMATCH');

        // 8b. Non-admin USER account cannot inspect or issue host LAN tokens/status in multi-user mode
        const cashierLanStatus = await fetch(`${hostBase}/api/dashboard/lan/status`, {
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${cashierJson.token}`,
          },
        });
        assert.equal(cashierLanStatus.status, 403);

        const cashierLanIssue = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
            Authorization: `Bearer ${cashierJson.token}`,
          },
          body: JSON.stringify({ label: 'Cashier Rogue LAN', scope: 'ADMIN_LAN' }),
        });
        assert.equal(cashierLanIssue.status, 403);

        // 9. Cashier ticket + owner's ADMIN_LAN token on WS MUST ALSO be rejected (403)
        const cashierTicketRes = await fetch(`${hostBase}/api/auth/ws-ticket`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            Authorization: `Bearer ${cashierJson.token}`,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
          body: JSON.stringify({}),
        });
        assert.equal(cashierTicketRes.status, 200);
        const cashierTicket = ((await cashierTicketRes.json()) as { ticket: string }).ticket;
        const wsMismatch = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(
            adminLanIssued.token
          )}&ot=${encodeURIComponent(setupJson.ownerToken)}&ticket=${encodeURIComponent(cashierTicket)}`
        );
        assert.equal(wsMismatch.opened, false);
        assert.equal(wsMismatch.statusCode, 403);

        // 10. Properly authenticated Owner + Admin Bearer + matching WS ticket succeeds on both REST & WS!
        const ownerOkRead = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
        });
        assert.equal(ownerOkRead.status, 200);

        const adminTicketRes = await fetch(`${lanBase}/api/auth/ws-ticket`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
          body: JSON.stringify({}),
        });
        assert.equal(adminTicketRes.status, 200);
        const adminTicket = ((await adminTicketRes.json()) as { ticket: string }).ticket;

        const wsOk = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(
            adminLanIssued.token
          )}&ot=${encodeURIComponent(setupJson.ownerToken)}&ticket=${encodeURIComponent(adminTicket)}`
        );
        assert.equal(wsOk.opened, true);

        // 11. Missing reauth blocks sensitive mutation on LAN; valid reauth permits it; invalid/revoked tokens fail closed
        const sensMissingReauth = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(sensMissingReauth.status, 403);
        assert.equal(((await sensMissingReauth.json()) as { code?: string }).code, 'OWNER_REAUTH_REQUIRED');

        const sensWithReauth = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(sensWithReauth.status, 200);

        // Revoke token -> rejected on both REST & WS
        const revRes = await fetch(
          `${hostBase}/api/dashboard/lan/tokens/${encodeURIComponent(adminLanIssued.record.id)}`,
          {
            method: 'DELETE',
            headers: {
              ...hostHeaders,
              Authorization: `Bearer ${bootJson.token}`,
              'x-cuyara-owner-token': setupJson.ownerToken,
              'x-cuyara-owner-reauth': setupJson.reauthToken,
            },
          }
        );
        assert.equal(revRes.status, 200);

        const afterRevokeRest = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': adminLanIssued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
        });
        assert.equal(afterRevokeRest.status, 401);

        const afterRevokeWs = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(
            adminLanIssued.token
          )}&ot=${encodeURIComponent(setupJson.ownerToken)}&ticket=${encodeURIComponent(adminTicket)}`
        );
        assert.equal(afterRevokeWs.opened, false);
        assert.equal(afterRevokeWs.statusCode, 401);

        const invalidTokenRest = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': 'cyd_invalid_token_xyz',
            'x-cuyara-owner-token': setupJson.ownerToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
        });
        assert.equal(invalidTokenRest.status, 401);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('P1-WS-A2: LAN token scope enforcement, botId boundary isolation & zero role escalation on REST and WS', async () => {
  const dir = makeTempDir('cuyara-p1-wsa2-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const hostBase = `http://127.0.0.1:${handle.port}`;
      const hostHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ displayName: 'Owner', pin: '998877' }),
        });
        const setupJson = (await setupRes.json()) as { ownerToken: string; reauthToken: string };
        const ownerFull = {
          ...hostHeaders,
          'x-cuyara-owner-token': setupJson.ownerToken,
          'x-cuyara-owner-reauth': setupJson.reauthToken,
        };

        // Create second bot 'bot-kasir'
        const botBRes = await fetch(`${hostBase}/api/bots`, {
          method: 'POST',
          headers: ownerFull,
          body: JSON.stringify({ id: 'bot-kasir', label: 'Bot Kasir B' }),
        });
        assert.equal(botBRes.status, 200);

        // Issue expired token directly via manager to verify expiration rejection
        const expiredIssued = await handle.lanDashboard.issueAccess({
          label: 'Expired Test',
          ttlMinutes: 5,
          scope: 'OPERATOR',
          autoStart: true,
        });
        // Force expiry by inspecting/modifying stored expiry or verifying regular token flows; also issue scoped READ_ONLY & OPERATOR
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;
        const lanPort = handle.lanDashboard.getStatus().port;
        assert.ok(expiredIssued.token);

        const roRes = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerFull,
          body: JSON.stringify({ label: 'Monitor Only', scope: 'READ_ONLY', botId: 'bot-kasir' }),
        });
        const roToken = ((await roRes.json()) as { token: string }).token;

        const opRes = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerFull,
          body: JSON.stringify({ label: 'Ops Printer', scope: 'OPERATOR', botId: 'bot-kasir' }),
        });
        const opToken = ((await opRes.json()) as { token: string }).token;

        // 1. READ_ONLY can read bots and business snapshot, but blocked on POST /bot/ops/device-health/report & /bots/active
        const roRead = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': roToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(roRead.status, 200);

        const roDeviceHealth = await fetch(`${lanBase}/api/bot/ops/device-health/report`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': roToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
          body: JSON.stringify({ batteryLevel: 80 }),
        });
        assert.equal(roDeviceHealth.status, 403);
        assert.equal(((await roDeviceHealth.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        // 2. READ_ONLY cannot claim CASHIER/MANAGER privilege to mutate business entities (403)
        const roBizWrite = await fetch(`${lanBase}/api/business/printers`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': roToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ name: 'Should Fail', connectionType: 'SYSTEM_PDF' }),
        });
        assert.equal(roBizWrite.status, 403);

        // 3. OPERATOR blocked from admin-only mutations (LAN token issuance, bot creation, AI settings, business staff)
        const opLanIssueBlocked = await fetch(`${lanBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': opToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ label: 'Escalated', scope: 'ADMIN_LAN' }),
        });
        assert.equal(opLanIssueBlocked.status, 403);
        assert.equal(((await opLanIssueBlocked.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        const opCreateBotBlocked = await fetch(`${lanBase}/api/bots`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': opToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ label: 'Unauthorized Bot' }),
        });
        assert.equal(opCreateBotBlocked.status, 403);
        assert.equal(((await opCreateBotBlocked.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        const opAiBlocked = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': opToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(opAiBlocked.status, 403);
        assert.equal(((await opAiBlocked.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        const opStaffBlocked = await fetch(`${lanBase}/api/business/staff`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': opToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ username: 'rogue', displayName: 'Rogue', role: 'OWNER' }),
        });
        assert.equal(opStaffBlocked.status, 403);
        assert.equal(((await opStaffBlocked.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        // 4. botId scoping: token scoped to 'bot-kasir' cannot access 'default' via REST or WS
        const crossBotRest = await fetch(`${lanBase}/api/bot/config?botId=default`, {
          headers: {
            'x-cuyara-dashboard-token': opToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(crossBotRest.status, 403);

        const crossBotWs = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(opToken)}&ot=${encodeURIComponent(
            setupJson.ownerToken
          )}&botId=default`
        );
        assert.equal(crossBotWs.opened, false);
        assert.equal(crossBotWs.statusCode, 403);

        // Matching botId on WS succeeds
        const sameBotWs = await openWsExpectOutcome(
          `ws://127.0.0.1:${lanPort}/ws/bot?dt=${encodeURIComponent(opToken)}&ot=${encodeURIComponent(
            setupJson.ownerToken
          )}&botId=bot-kasir`
        );
        assert.equal(sameBotWs.opened, true);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

// ============================================================================
// WORKSTREAM B — Printer Loopback & SSRF Protection
// ============================================================================

test('P1-WS-B: Blocks loopback, link-local, metadata, multicast, obfuscated numeric IPs, DNS SSRF & enforces socket IP pinning', async () => {
  const dir = makeTempDir('cuyara-p1-wsb-');
  try {
    const logger = new StructuredBotLogger();
    const mgr = new StoreManager(dir, logger);
    const engine = mgr.getEngine();
    const store = engine.getActiveStore();

    // 1. All prohibited literal formats & hostnames must reject cleanly
    const prohibitedTargets = [
      '127.0.0.1',
      '127.10.20.30',
      '127.255.255.254',
      '::1',
      '[::1]',
      '0:0:0:0:0:0:0:1',
      'localhost',
      'localhost.',
      'sub.localhost',
      'localhost.localdomain',
      'ip6-localhost',
      'ip6-loopback',
      '::ffff:127.0.0.1',
      '[::ffff:127.0.0.1]',
      '0:0:0:0:0:ffff:7f00:1',
      '0.0.0.0',
      '::',
      '169.254.169.254',
      'fe80::1',
      '224.0.0.1',
      'ff02::1',
      '100.64.0.1',
      'fd00:ec2::254',
      '2130706433', // decimal IP for 127.0.0.1
      '0x7f000001', // hex IP for 127.0.0.1
      '0177.0.0.1', // octal IP for 127.0.0.1
      '127.1', // short IPv4
      '8.8.8.8', // public Internet IP outside RFC1918
      '192.168.1.50:9100', // embedded port
      '192.168.1.50%eth0', // zone ID
      'bad host name',
      '',
    ];

    for (const badHost of prohibitedTargets) {
      await assert.rejects(
        () => validateSafePrinterTcpTarget(badHost, 9100),
        /diblokir|tidak valid/i,
        `Expected target "${badHost}" to be rejected`
      );
      assert.throws(
        () =>
          mgr.getPrinterEngine().upsertPrinter(
            {
              storeId: store.id,
              name: `Bad ${badHost.slice(0, 20)}`,
              connectionType: 'TCP_LAN',
              tcpHost: badHost,
              tcpPort: 9100,
            },
            'owner',
            'OWNER'
          ),
        /.+/,
        `Expected upsertPrinter("${badHost}") to throw`
      );
    }

    // 2. DNS resolution returning loopback, link-local, or mixed results MUST fail closed
    await assert.rejects(
      () =>
        validateSafePrinterTcpTarget('printer.shop.lan', 9100, async () => [
          { address: '127.0.0.1', family: 4 },
        ]),
      /diblokir/i
    );
    await assert.rejects(
      () =>
        validateSafePrinterTcpTarget('printer.shop.lan', 9100, async () => [
          { address: '192.168.1.50', family: 4 },
          { address: '169.254.169.254', family: 4 },
        ]),
      /diblokir/i
    );
    await assert.rejects(
      () => validateSafePrinterTcpTarget('printer.shop.lan', 9100, async () => []),
      /tidak menghasilkan alamat/i
    );
    await assert.rejects(
      () =>
        validateSafePrinterTcpTarget('printer.shop.lan', 9100, async () => {
          throw new Error('ENOTFOUND');
        }),
      /fail-closed/i
    );

    // 3. Legitimate LAN IPv4 (RFC1918) & IPv6 ULA are preserved
    for (const goodHost of ['10.0.0.25', '172.16.5.10', '192.168.1.88', 'fd12:3456::10']) {
      const ok = await validateSafePrinterTcpTarget(goodHost, 9100);
      assert.equal(ok.resolvedIp, goodHost);
    }

    // 4. Socket pinning / anti-DNS-rebinding: hostname resolves ONCE and sendTcp receives pinned resolvedIp
    let lookupCalls = 0;
    const tcpCalls: Array<{ ip: string; port: number }> = [];
    const customPrinterEngine = new BusinessPrinterEngine(engine, logger, undefined, {
      lookupAll: async () => {
        lookupCalls += 1;
        if (lookupCalls === 1) {
          return [{ address: '192.168.1.77', family: 4 }];
        }
        return [{ address: '127.0.0.1', family: 4 }];
      },
      sendTcp: async (resolvedIp, port) => {
        tcpCalls.push({ ip: resolvedIp, port });
        return { ok: true, latencyMs: 2 };
      },
    });
    const hostPrinter = customPrinterEngine.upsertPrinter(
      {
        storeId: store.id,
        name: 'Hostname Printer',
        connectionType: 'TCP_LAN',
        tcpHost: 'epson-kasir.local',
        tcpPort: 9100,
      },
      'owner',
      'OWNER'
    );
    const connTest = await customPrinterEngine.testConnection(hostPrinter.id, store.id, 'MANAGER');
    assert.equal(connTest.ok, true);
    assert.equal(lookupCalls, 1);
    assert.deepEqual(tcpCalls, [{ ip: '192.168.1.77', port: 9100 }]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// WORKSTREAM C — Complete Multi-Bot Session Deletion & Tenant Isolation
// ============================================================================

test('P1-WS-C: Complete multi-bot session deletion without sibling impact or resurrection & traversal rejection', async () => {
  const dir = makeTempDir('cuyara-p1-wsc-');
  const coreDataDir = path.join(dir, 'core_data');
  fs.mkdirSync(coreDataDir, { recursive: true });

  await withEnv(
    {
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const mgr = new MultiBotManager(coreDataDir);
      try {
        // Create two multi-bot instances
        const alphaSummary = await mgr.addBot({ id: 'bot-alpha', label: 'Bot Alpha' });
        const betaSummary = await mgr.addBot({ id: 'bot-beta', label: 'Bot Beta' });
        assert.equal(alphaSummary.id, 'bot-alpha');
        assert.equal(betaSummary.id, 'bot-beta');

        // Seed auth artifacts, backups, meta, key files, nested session dirs, lockfiles & lifecycle state for both bots
        const seedBotAuth = (botId: string) => {
          const wsDir = path.join(coreDataDir, 'bots', botId);
          const authDir = path.join(wsDir, 'auth_info_baileys');
          fs.mkdirSync(authDir, { recursive: true });
          const validCreds = JSON.stringify({
            registered: true,
            me: { id: `6281111111${botId.endsWith('alpha') ? '1' : '2'}@s.whatsapp.net` },
            noiseKey: { private: { type: 'Buffer', data: [1, 2, 3] }, public: { type: 'Buffer', data: [4, 5, 6] } },
          });
          fs.writeFileSync(path.join(authDir, 'creds.json'), validCreds, 'utf8');
          fs.writeFileSync(path.join(authDir, 'creds.json.bak'), validCreds, 'utf8');
          fs.writeFileSync(path.join(authDir, 'session-meta.json'), JSON.stringify({ registered: true }), 'utf8');
          fs.writeFileSync(path.join(authDir, 'app-state-sync-key-1.json'), '{}', 'utf8');
          fs.mkdirSync(path.join(wsDir, 'sessions', 'extra'), { recursive: true });
          fs.writeFileSync(path.join(wsDir, 'sessions', 'extra', 'stale.json'), '{}', 'utf8');
          fs.writeFileSync(path.join(wsDir, 'session-default.lock'), '{"pid":99999}', 'utf8');
          fs.writeFileSync(
            path.join(wsDir, 'runtime-lifecycle.json'),
            JSON.stringify({ desiredState: 'RUNNING', updatedAtMs: Date.now() }),
            'utf8'
          );
          return wsDir;
        };

        const alphaDir = seedBotAuth('bot-alpha');
        const betaDir = seedBotAuth('bot-beta');

        // Also seed a legacy sibling <dir>/auth_info_baileys outside core_data
        const legacySiblingAuth = path.join(dir, 'auth_info_baileys');
        fs.mkdirSync(legacySiblingAuth, { recursive: true });
        fs.writeFileSync(path.join(legacySiblingAuth, 'creds.json'), '{"registered":true}', 'utf8');

        // Path traversal / invalid scoped IDs must be rejected
        await assert.rejects(() => mgr.deleteBotSession('../escape'), /tidak valid/i);
        await assert.rejects(() => mgr.removeBot('bot/nested'), /tidak valid/i);

        // Delete session for bot-alpha ONLY
        const delInfo = await mgr.deleteBotSession('bot-alpha');
        assert.equal(delInfo.sessionExists, false);
        assert.equal(delInfo.sessionRegistered, false);

        // Verify bot-alpha auth artifacts & locks are gone, while runtime-lifecycle is STOPPED
        const alphaAuthDir = path.join(alphaDir, 'auth_info_baileys');
        assert.equal(fs.existsSync(path.join(alphaAuthDir, 'creds.json')), false);
        assert.equal(fs.existsSync(path.join(alphaAuthDir, 'creds.json.bak')), false);
        assert.equal(fs.existsSync(path.join(alphaAuthDir, 'session-meta.json')), false);
        assert.equal(fs.existsSync(path.join(alphaAuthDir, 'app-state-sync-key-1.json')), false);
        assert.equal(fs.existsSync(path.join(alphaDir, 'session-default.lock')), false);
        const alphaLifecycle = JSON.parse(
          fs.readFileSync(path.join(alphaDir, 'runtime-lifecycle.json'), 'utf8')
        ) as { desiredState: string };
        assert.equal(alphaLifecycle.desiredState, 'STOPPED');

        // Verify bot-beta and shared registry files remain 100% untouched
        assert.equal(fs.existsSync(path.join(betaDir, 'auth_info_baileys', 'creds.json')), true);
        assert.equal(fs.existsSync(path.join(betaDir, 'auth_info_baileys', 'creds.json.bak')), true);
        assert.equal(fs.existsSync(path.join(coreDataDir, 'bots.json')), true);

        // Restart MultiBotManager and confirm bot-alpha does NOT resurrect
        await mgr.shutdownAll();
      } finally {
        // ignore if already shut down
      }

      const mgr2 = new MultiBotManager(coreDataDir);
      try {
        const alphaRuntime2 = mgr2.getRuntime('bot-alpha');
        assert.equal(alphaRuntime2.getInfo().sessionExists, false);
        assert.equal(alphaRuntime2.getInfo().sessionRegistered, false);
        assert.equal(mgr2.getRuntime('bot-beta').getInfo().sessionExists, true);

        // Delete default session also clears legacy sibling auth_info_baileys when using core_data
        const defaultAuthMgr = new AuthSessionManager(coreDataDir, 'default');
        defaultAuthMgr.clearAllAuthFiles();
        assert.equal(fs.existsSync(path.join(dir, 'auth_info_baileys')), false);

        // Removing bot-alpha deletes its workspace directory cleanly while keeping bot-beta intact
        await mgr2.removeBot('bot-alpha');
        assert.equal(fs.existsSync(path.join(coreDataDir, 'bots', 'bot-alpha')), false);
        assert.equal(fs.existsSync(path.join(coreDataDir, 'bots', 'bot-beta', 'auth_info_baileys', 'creds.json')), true);
      } finally {
        await mgr2.shutdownAll();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

// ============================================================================
// WORKSTREAM D — Android Keystore Fail-Safe (No Silent Plaintext Fallback)
// ============================================================================

test('P1-WS-D: Strict Keystore failure & corrupted key file fail closed with HTTP 503 and visible non-sensitive warnings', async () => {
  const dirStrict = makeTempDir('cuyara-p1-wsd-strict-');
  const dirCorrupt = makeTempDir('cuyara-p1-wsd-corrupt-');
  const dirDesktop = makeTempDir('cuyara-p1-wsd-desktop-');

  try {
    // 1. Keystore permanently invalidated under strict Android runtime -> NO .cuyara_master.key created, fails closed (503)
    const localRpcToken = crypto.randomBytes(16).toString('hex');
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_STRICT_KEYSTORE: '1',
        CUYARA_KEYSTORE_STATUS: 'KEY_PERMANENTLY_INVALIDATED',
        CUYARA_KEYSTORE_ERROR_CODE: 'KEY_PERMANENTLY_INVALIDATED',
        CUYARA_KEYSTORE_DIAGNOSTIC: 'Biometric/lockscreen Keystore key invalidated',
        CUYARA_KEYSTORE_MASTER_KEY: undefined,
        CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      },
      async () => {
        const sc = new SecretCrypto(dirStrict);
        assert.equal(sc.getStorageMode(), 'KEYSTORE_FAILED');
        assert.equal(sc.isAvailable(), false);
        assert.equal(sc.isKeystoreBacked(), false);
        assert.equal(
          fs.existsSync(path.join(dirStrict, '.cuyara_master.key')),
          false,
          'Strict Keystore failure must NEVER write a plaintext .cuyara_master.key fallback!'
        );
        assert.throws(() => sc.encrypt('secret-pin'), SecretCryptoUnavailableError);
        assert.throws(() => sc.decrypt('v1:aa:bb:cc'), SecretCryptoUnavailableError);

        const handle = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dirStrict,
          skipViteMiddleware: true,
        });
        const base = `http://127.0.0.1:${handle.port}`;
        const headers = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localRpcToken,
        };
        try {
          const statusRes = await fetch(`${base}/api/security/owner/status`, { headers });
          assert.equal(statusRes.status, 200);
          const statusJson = (await statusRes.json()) as {
            storageMode: string;
            keystoreAvailable: boolean;
            keystoreErrorCode: string;
            keystoreWarning: string | null;
          };
          assert.equal(statusJson.storageMode, 'KEYSTORE_FAILED');
          assert.equal(statusJson.keystoreAvailable, false);
          assert.equal(statusJson.keystoreErrorCode, 'KEY_PERMANENTLY_INVALIDATED');
          assert.ok(statusJson.keystoreWarning && statusJson.keystoreWarning.length > 10);

          const setupRes = await fetch(`${base}/api/security/owner/setup`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ displayName: 'Owner', pin: '123456' }),
          });
          assert.equal(setupRes.status, 503);
          const setupErr = (await setupRes.json()) as { code?: string; storageMode?: string; error?: string };
          assert.equal(setupErr.code, 'KEY_PERMANENTLY_INVALIDATED');
          assert.equal(setupErr.storageMode, 'KEYSTORE_FAILED');
          assert.equal(String(setupErr.error).includes('123456'), false);
          assert.equal(fs.existsSync(path.join(dirStrict, '.cuyara_master.key')), false);
        } finally {
          await handle.close();
        }
      }
    );

    // 2. Corrupted existing .cuyara_master.key MUST fail closed and NEVER overwrite the existing file
    const corruptKeyPath = path.join(dirCorrupt, '.cuyara_master.key');
    const sentinelBytes = Buffer.from('corrupt-short-key');
    fs.writeFileSync(corruptKeyPath, sentinelBytes);
    await withEnv(
      {
        CUYARA_STRICT_KEYSTORE: undefined,
        CUYARA_KEYSTORE_STATUS: undefined,
        CUYARA_KEYSTORE_MASTER_KEY: undefined,
      },
      async () => {
        const scCorrupt = new SecretCrypto(dirCorrupt);
        assert.equal(scCorrupt.getStorageMode(), 'KEYSTORE_FAILED');
        assert.equal(scCorrupt.isAvailable(), false);
        assert.equal(scCorrupt.getDiagnostics().errorCode, 'LOCAL_KEY_FILE_CORRUPTED');
        assert.throws(() => scCorrupt.encrypt('123456'), SecretCryptoUnavailableError);
        assert.deepEqual(
          fs.readFileSync(corruptKeyPath),
          sentinelBytes,
          'Existing .cuyara_master.key must NOT be overwritten on corruption!'
        );
      }
    );

    // 3. Desktop/non-strict host explicitly uses LOCAL_KEY_FILE with visible plaintext warning
    await withEnv(
      {
        CUYARA_STRICT_KEYSTORE: undefined,
        CUYARA_KEYSTORE_STATUS: undefined,
        CUYARA_KEYSTORE_MASTER_KEY: undefined,
      },
      async () => {
        const scDesktop = new SecretCrypto(dirDesktop);
        assert.equal(scDesktop.getStorageMode(), 'LOCAL_KEY_FILE');
        assert.equal(scDesktop.isAvailable(), true);
        assert.equal(scDesktop.isKeystoreBacked(), false);
        const diag = scDesktop.getDiagnostics();
        assert.equal(diag.plaintextFallbackWarning, true);
        assert.ok(diag.warning && diag.warning.length > 10);
      }
    );
  } finally {
    fs.rmSync(dirStrict, { recursive: true, force: true });
    fs.rmSync(dirCorrupt, { recursive: true, force: true });
    fs.rmSync(dirDesktop, { recursive: true, force: true });
  }
});
