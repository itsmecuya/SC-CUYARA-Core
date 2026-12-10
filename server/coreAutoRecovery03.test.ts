import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import type { WASocket } from '@whiskeysockets/baileys';
import { AuthSessionManager } from './authManager.ts';
import {
  parseAuthCredsJson,
  resolveAuthSessionStatus,
} from './connectionResilience.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockSocket(opts?: { isOpen?: boolean; userId?: string }) {
  const ev = new EventEmitter();
  let ended = false;
  let openState = opts?.isOpen ?? true;
  const sock = {
    ev,
    user: { id: opts?.userId ?? '628172300004:1@s.whatsapp.net', name: 'CUYARA Core' },
    sendPresenceUpdate: async () => undefined,
    fetchPrivacySettings: async () => ({
      last: 'contacts',
      online: 'match_last_seen',
      readreceipts: 'none',
      profile: 'all',
      status: 'contacts',
    }),
    end: () => {
      ended = true;
      openState = false;
    },
    ws: {
      close: () => {
        openState = false;
      },
      get isOpen() {
        return openState;
      },
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    wasEnded: () => ended,
    setOpen: (val: boolean) => {
      openState = val;
    },
    emitConnectionUpdate: (update: Record<string, unknown>) => {
      ev.emit('connection.update', update);
    },
  };
}

test('Baileys 7.0.2 QR-paired creds (registered=false with me+account+signalIdentities) resolve as registered while unconfirmed temp pairing creds do not', async () => {
  const dir = makeTempDir('cuyara-core03-qr-creds-');
  try {
    const qrPairedCreds = JSON.stringify({
      registered: false,
      me: { id: '628172300004:2@s.whatsapp.net', lid: '12345@lid', name: 'CUYARA Owner' },
      account: { details: 'mock-details', accountSignatureKey: 'abc' },
      signalIdentities: [{ identifier: { name: '628172300004:2@s.whatsapp.net', deviceId: 2 } }],
      noiseKey: { private: 'k1', public: 'k2' },
    });

    const parsedQr = parseAuthCredsJson(qrPairedCreds);
    assert.equal(parsedQr?.registered, true);
    assert.equal(parsedQr?.meId, '628172300004:2@s.whatsapp.net');

    const unconfirmedPairingCodeCreds = JSON.stringify({
      registered: false,
      me: { id: '628172300004@s.whatsapp.net', name: '~' },
      pairingCode: 'ABCD1234',
      noiseKey: { private: 'k1', public: 'k2' },
    });
    const parsedUnconfirmed = parseAuthCredsJson(unconfirmedPairingCodeCreds);
    assert.equal(parsedUnconfirmed?.registered, false);

    const authMgr = new AuthSessionManager(dir);
    const credsFilePath = path.join(authMgr.getSessionDirectory(), 'creds.json');
    fs.writeFileSync(credsFilePath, qrPairedCreds, 'utf8');
    assert.equal(authMgr.isRegisteredSession(), true);
    // Primary creds.json is valid, so no backup restore is needed yet; corrupting it triggers .bak auto-heal returning true
    assert.equal(authMgr.restoreCredsFromBackupIfNeeded(), false);
    fs.writeFileSync(credsFilePath, '{corrupted-json', 'utf8');
    assert.equal(authMgr.restoreCredsFromBackupIfNeeded(), true);
    assert.equal(authMgr.isRegisteredSession(), true);

    authMgr.ensureOpenSessionMarkedRegistered('628172300004:2@s.whatsapp.net');
    const normalizedDisk = JSON.parse(
      fs.readFileSync(credsFilePath, 'utf8')
    ) as { registered?: boolean };
    assert.equal(normalizedDisk.registered, true);

    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_VALID'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'DISCONNECTED',
        runtimeState: 'STOPPED',
        reconnectRecoveryStatus: 'RESTORING_SESSION',
      }),
      'AUTH_SESSION_VALID'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'CONNECTING',
        runtimeState: 'STARTING',
        reconnectRecoveryStatus: 'RESTORING_SESSION',
      }),
      'AUTH_SESSION_RESTORING'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: false,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_PRESENT'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: false,
        hasRegisteredCreds: false,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_MISSING'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WhatsAppBotRuntime startBot() rejects when unpaired, resumes stalled RECONNECTING state when socket closed, and respects explicit Stop vs autoStart on restart', async () => {
  const dir = makeTempDir('cuyara-core03-runtime-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let online = true;

  try {
    // 1. Unpaired runtime -> startBot() throws explicit error and exposes AUTH_SESSION_MISSING
    const unpairedRuntime = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => online,
      socketHealthProbe: async () => online,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(unpairedRuntime.getInfo().authSessionStatus, 'AUTH_SESSION_MISSING');
    await assert.rejects(() => unpairedRuntime.startBot(), /tautkan WhatsApp|pairing/i);
    await unpairedRuntime.stopBot();

    // 2. Seed Baileys 7.0.2 QR-paired session (registered: false + account + signalIdentities)
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({
        registered: false,
        me: { id: '628172300004:3@s.whatsapp.net', name: 'Core QR' },
        account: { details: 'qr-paired' },
        signalIdentities: [{ identifier: { name: '628172300004:3@s.whatsapp.net', deviceId: 3 } }],
        noiseKey: { private: 'p', public: 'q' },
      }),
      'utf8'
    );

    const rt1 = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => online,
      socketHealthProbe: async () => online,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });

    const initialInfo = rt1.getInfo();
    assert.equal(initialInfo.sessionExists, true);
    assert.equal(initialInfo.authSessionStatus, 'AUTH_SESSION_VALID');

    // Start bot -> connects cleanly
    await rt1.startBot();
    assert.equal(sockets.length, 1);
    sockets[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');
    assert.equal(rt1.getInfo().stoppedByUser, false);
    assert.equal(rt1.getInfo().desiredState, 'STARTED');

    // Simulate network drop -> desiredState stays STARTED & bot enters NETWORK_OFFLINE
    online = false;
    await rt1.notifyNetworkState({ online: false, transport: 'NONE', reason: 'wifi_off' });
    assert.equal(rt1.getInfo().connectionState, 'NETWORK_OFFLINE');
    assert.equal(rt1.getInfo().desiredState, 'STARTED');
    assert.equal(rt1.getInfo().stoppedByUser, false);

    // Simulate network back -> auto reconnect opens socket 2 without manual startBot
    online = true;
    await rt1.notifyNetworkState({ online: true, transport: 'WIFI', reason: 'wifi_on' });
    assert.equal(sockets.length, 2);

    // Simulate stalled RECONNECTING where socket closed while pending -> manual startBot() MUST recover
    sockets[1].setOpen(false);
    const rtInternal = rt1 as unknown as {
      sock: WASocket | null;
      connectionState: string;
      reconnectTimer: NodeJS.Timeout | null;
    };
    if (rtInternal.reconnectTimer) {
      clearTimeout(rtInternal.reconnectTimer);
      rtInternal.reconnectTimer = null;
    }
    rtInternal.sock = null;
    rtInternal.connectionState = 'RECONNECTING';

    await rt1.startBot();
    assert.equal(sockets.length, 3, 'startBot() must recover stalled RECONNECTING state without live socket');
    sockets[2].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');

    // 3. Simulate app/phone reboot while bot was RUNNING (desiredState === STARTED)
    const rtAfterRebootWhileStarted = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => true,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(rtAfterRebootWhileStarted.getInfo().authSessionStatus, 'AUTH_SESSION_VALID');
    assert.equal(rtAfterRebootWhileStarted.getInfo().desiredState, 'STARTED');
    const autoResumed = await rtAfterRebootWhileStarted.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(autoResumed, true);
    assert.equal(sockets.length, 4);

    // 4. Explicit stopBot() -> desiredState=STOPPED, stoppedByUser=true, autoStartEnabled=false
    await rtAfterRebootWhileStarted.stopBot();
    assert.equal(rtAfterRebootWhileStarted.getInfo().desiredState, 'STOPPED');
    assert.equal(rtAfterRebootWhileStarted.getInfo().stoppedByUser, true);
    assert.equal(rtAfterRebootWhileStarted.getInfo().autoStartEnabled, false);
    assert.equal(rtAfterRebootWhileStarted.getInfo().authSessionStatus, 'AUTH_SESSION_VALID');

    // Reboot after explicit Stop Bot -> must NOT auto-start
    const rtAfterRebootWhileStopped = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => true,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(rtAfterRebootWhileStopped.getInfo().desiredState, 'STOPPED');
    assert.equal(rtAfterRebootWhileStopped.getInfo().stoppedByUser, true);
    const shouldNotResume = await rtAfterRebootWhileStopped.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(shouldNotResume, false);
    assert.equal(sockets.length, 4);

    await rt1.stopBot();
    await rtAfterRebootWhileStopped.stopBot();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-03 regression: startBot succeeds from DISCONNECTED/ERROR even if DNS probe fails while online, clears stale pairingSocketPendingCode, and recovers stale CONNECTING socket on network return', async () => {
  const dir = makeTempDir('cuyara-core03-start-recover-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let dnsProbeOnline = false; // Simulates Android/Javet transient DNS lookup failure while socket transport works

  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({
        registered: true,
        me: { id: '628172300004:4@s.whatsapp.net', name: 'Core03 Start' },
      }),
      'utf8'
    );

    const rt = new WhatsAppBotRuntime(dir, {
      botId: 'core03-start',
      botLabel: 'Core 03 Start',
      networkConnectivityProbe: async () => dnsProbeOnline,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });

    const rtAny = rt as unknown as {
      pairingSocketPendingCode: boolean;
      connectionState: string;
      activeSocket: WASocket | null;
    };
    // Simulate stale pairingSocketPendingCode left behind before registered creds were healed
    rtAny.pairingSocketPendingCode = true;
    rtAny.connectionState = 'ERROR';

    // startBot() must NOT be blocked by stale pairingSocketPendingCode or DNS lookup timeout when networkOnline !== false
    await rt.startBot();
    assert.equal(rtAny.pairingSocketPendingCode, false);
    assert.equal(sockets.length, 1);

    // Simulate half-dead CONNECTING socket (ws.isOpen = false) when Android fires network-state online=true
    sockets[0].setOpen(false);
    const outcome = await rt.notifyNetworkState({
      online: true,
      transport: 'WIFI',
      reason: 'network_validated',
    });
    assert.equal(outcome, 'RECONNECTED');
    assert.equal(sockets.length, 2, 'Stale closed CONNECTING socket must trigger fresh recovery socket on NETWORK_ONLINE');

    sockets[1].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');

    await rt.stopBot();
    await rt.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
