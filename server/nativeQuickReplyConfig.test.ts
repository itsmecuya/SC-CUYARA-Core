import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WAProto,
  WAMessageStatus,
  type BinaryNode,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000888'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'QuickReplyConfigTestBot' },
    }),
    'utf8'
  );
}

function createHarnessSocket(botPhone = '628111000888') {
  const ev = new EventEmitter();
  const relayedMessages: Array<{ jid: string; message: WAProto.IMessage; messageId?: string }> = [];
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Config-Test' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    signalRepository: {
      lidMapping: {
        getPNForLID: async () => undefined,
        getLIDForPN: async () => undefined,
      },
    },
    relayMessage: async (
      jid: string,
      message: WAProto.IMessage,
      opts: { messageId?: string; additionalNodes?: BinaryNode[] }
    ) => {
      seq += 1;
      const msgId = opts?.messageId || `REL_${seq}`;
      relayedMessages.push({ jid, message, messageId: msgId });
      setTimeout(() => {
        ev.emit('messages.update', [
          {
            key: { remoteJid: jid, fromMe: true, id: msgId },
            update: { status: WAMessageStatus.DELIVERY_ACK },
          },
        ]);
      }, 10);
      return msgId;
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      const id = `SENT_${seq}`;
      sentMessages.push({ jid, payload });
      return { key: { remoteJid: jid, fromMe: true, id } };
    },
  } as unknown as WASocket;

  return { ev, sock, relayedMessages, sentMessages };
}

async function startConnectedRuntime(
  workspaceDir: string,
  harness: ReturnType<typeof createHarnessSocket>,
  options?: { quickReplyAckTimeoutMs?: number }
): Promise<WhatsAppBotRuntime> {
  seedRegisteredCreds(workspaceDir);
  const rt = new WhatsAppBotRuntime(workspaceDir, {
    botId: 'default',
    botLabel: 'ConfigTestBot',
    createSocket: () => harness.sock,
    networkConnectivityProbe: async () => true,
    socketHealthProbe: async () => true,
    quickReplyAckTimeoutMs: options?.quickReplyAckTimeoutMs ?? 100,
  });
  await rt.startBot();
  harness.ev.emit('connection.update', { connection: 'open' });
  await new Promise((r) => setTimeout(r, 35));
  harness.relayedMessages.length = 0;
  harness.sentMessages.length = 0;
  return rt;
}

test('Regression 1: Default install stays false and unconfigured bot rejects #testbutton with safe diagnostics', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_SERVER_CONFIG.nativeInteractiveEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeInteractiveEnabled, false);

  const dir = makeTempDir('cuyara-qr-cfg1-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness);

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);

  const diag = rt.getConfigDiagnostics();
  assert.equal(diag.nativeQuickReplyTestEnabled, false);
  assert.equal(diag.nativeInteractiveEnabled, false);
  assert.equal(diag.restartRequired, false);
  assert.match(diag.configFileLabel, /config\.json$/);

  const cmdRes = await rt.executeCommand('#testbutton', 'DASHBOARD', true);
  assert.equal(cmdRes.ok, false);
  assert.match(cmdRes.output, /nativeQuickReplyTestEnabled=false/);
  assert.match(cmdRes.output, /nativeInteractiveEnabled:\s*false/);
  assert.match(cmdRes.output, /Sumber konfigurasi:/);
  assert.match(cmdRes.output, /set testbutton on/);

  // Incoming WhatsApp #testbutton from owner while disabled must not relay native card
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000888@s.whatsapp.net', fromMe: true, id: 'IN_DISABLED_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);
  await rt.stopBot();
});

test('Regression 2: Legacy config.json and global-config.json migrate missing flags to false without auto-enabling', () => {
  const dir = makeTempDir('cuyara-qr-cfg2-');
  const legacyConfig = {
    autoReadStatus: true,
    autoLikeStatus: false,
    downloadMediaStatus: true,
    sensorNomor: false,
    antiTelpon: false,
    autoKickStory: false,
    viewOnce: true,
    antiDeleteMessage: true,
    antiEditMessage: true,
    accessMode: 'SELF',
    language: 'id',
    emojis: ['❤️'],
    blackList: [],
    whiteList: [],
    priorityNumbers: [],
    forwardTargetMode: 'OWNER',
    forwardTargetJid: '',
    reconnectNotifyDeveloperEnabled: true,
    reconnectNotifyDeveloperNumber: '628172300004',
  };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(legacyConfig, null, 2), 'utf8');
  fs.writeFileSync(
    path.join(dir, 'global-config.json'),
    JSON.stringify(legacyConfig, null, 2),
    'utf8'
  );

  const cm = new ConfigManager(dir);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);
  assert.equal(cm.get().nativeInteractiveEnabled, false);
  assert.equal(cm.get().autoReadStatus, true);

  const migratedDisk = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  assert.equal(migratedDisk.nativeQuickReplyTestEnabled, false);
  assert.equal(migratedDisk.nativeInteractiveEnabled, false);

  const mbm = new MultiBotManager(dir);
  const globalCfg = mbm.getGlobalConfig();
  assert.equal(globalCfg.nativeQuickReplyTestEnabled, false);
  assert.equal(globalCfg.nativeInteractiveEnabled, false);
  const migratedGlobalDisk = JSON.parse(
    fs.readFileSync(path.join(dir, 'global-config.json'), 'utf8')
  ) as Record<string, unknown>;
  assert.equal(migratedGlobalDisk.nativeQuickReplyTestEnabled, false);
  assert.equal(migratedGlobalDisk.nativeInteractiveEnabled, false);
});

test('Regression 3: External edit on config.json hot-syncs into active runtime without restart and survives unrelated updates', async () => {
  const dir = makeTempDir('cuyara-qr-cfg3-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness, { quickReplyAckTimeoutMs: 120 });

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);

  // Simulate operator manually editing config.json while runtime is already running
  const cfgPath = path.join(dir, 'config.json');
  const onDisk = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Record<string, unknown>;
  onDisk.nativeQuickReplyTestEnabled = true;
  fs.writeFileSync(cfgPath, JSON.stringify(onDisk, null, 2), 'utf8');
  const futureTime = new Date(Date.now() + 2000);
  fs.utimesSync(cfgPath, futureTime, futureTime);

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, true);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);
  const diag = rt.getConfigDiagnostics();
  assert.equal(diag.reloadedFromDiskOnSync, true);
  assert.equal(diag.lastUpdateChannel, 'DISK_HOT_RELOAD');

  // Updating an unrelated field must preserve the synced true value
  const afterUnrelated = rt.updateConfig({ autoReadStatus: true });
  assert.equal(afterUnrelated.nativeQuickReplyTestEnabled, true);
  assert.equal(afterUnrelated.nativeInteractiveEnabled, false);

  // Active runtime now executes #testbutton in private chat without restart
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_HOT_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  // SELF mode ignores non-owner; test with owner JID
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000888@s.whatsapp.net', fromMe: true, id: 'IN_HOT_OWNER' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.relayedMessages.length, 1);

  await rt.stopBot();
});

test('Regression 4: Owner #set testbutton on/off applies live on active runtime while blocking non-owner', async () => {
  const dir = makeTempDir('cuyara-qr-cfg4-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness, { quickReplyAckTimeoutMs: 120 });
  const ownerJid = '628111000888@s.whatsapp.net';

  // Non-owner cannot toggle or inspect diagnostics
  const cm = new ConfigManager(dir);
  const contacts = new ContactManager(dir);
  const logger = new StructuredBotLogger(50);
  const cmdHandler = new CommandHandler({
    configManager: cm,
    contactManager: contacts,
    logger,
    getUptimeMs: () => 1000,
    isConnected: () => true,
    postStory: async () => ({
      accepted: true,
      isMock: true,
      commandPreview: '',
      message: 'ok',
    }),
  });
  const nonOwnerSet = await cmdHandler.execute('#set testbutton on', 'WHATSAPP', false, {
    remoteJid: '628999888777@s.whatsapp.net',
  });
  assert.equal(nonOwnerSet.ok, false);
  assert.match(nonOwnerSet.output, /ditolak|owner/i);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);

  const nonOwnerDiag = await cmdHandler.execute('#testbutton diag', 'WHATSAPP', false, {
    remoteJid: '628999888777@s.whatsapp.net',
  });
  assert.equal(nonOwnerDiag.ok, false);
  assert.match(nonOwnerDiag.output, /ditolak|restricted/i);

  // Owner enables via WhatsApp command on live runtime
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_SET_ON' },
        message: { conversation: '#set testbutton on' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, true);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);
  const enableAckText = String(harness.sentMessages.at(-1)?.payload?.text ?? '');
  assert.match(enableAckText, /nativeQuickReplyTestEnabled:\s*true/);
  assert.match(enableAckText, /nativeInteractiveEnabled:\s*false/);
  assert.match(enableAckText, /tanpa restart/i);

  // #testbutton diag returns safe diagnostics as text (NOT triggering relayMessage)
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_DIAG_1' },
        message: { conversation: '#testbutton diag' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);
  const diagText = String(harness.sentMessages.at(-1)?.payload?.text ?? '');
  assert.match(diagText, /nativeQuickReplyTestEnabled:\s*true/);
  assert.match(diagText, /nativeInteractiveEnabled:\s*false/);
  assert.match(diagText, /Sumber Konfigurasi:/);

  // Now #testbutton relays the isolated 2-button quick_reply test
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_TESTBTN_ON' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.relayedMessages.length, 1);

  // Owner disables via #set testbutton off -> immediately stops #testbutton
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_SET_OFF' },
        message: { conversation: '#set testbutton off' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);

  harness.relayedMessages.length = 0;
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_TESTBTN_OFF' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);

  await rt.stopBot();
});

test('Regression 5: Official HTTP API endpoints (/api/bot/config, /api/bots/:botId/config, /api/bots/global-config, diagnostics) update active runtime cleanly without exposing secrets', async () => {
  const dir = makeTempDir('cuyara-qr-cfg5-');
  const prevRequireAuth = process.env.CUYARA_REQUIRE_AUTH;
  process.env.CUYARA_REQUIRE_AUTH = 'false';

  const handle = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const baseUrl = `http://127.0.0.1:${handle.port}`;
    const headers = { 'Content-Type': 'application/json' };

    // 1. Fresh server defaults to false
    const initDiagRes = await fetch(`${baseUrl}/api/bot/config/diagnostics`);
    assert.equal(initDiagRes.status, 200);
    const initDiag = (await initDiagRes.json()) as Record<string, unknown>;
    assert.equal(initDiag.nativeQuickReplyTestEnabled, false);
    assert.equal(initDiag.nativeInteractiveEnabled, false);
    assert.equal(initDiag.restartRequired, false);

    // Diagnostics never include secret keys, tokens, pairing codes, or numbers
    const serializedDiag = JSON.stringify(initDiag).toLowerCase();
    assert.equal(serializedDiag.includes('token'), false);
    assert.equal(serializedDiag.includes('secret'), false);
    assert.equal(serializedDiag.includes('pairing'), false);
    assert.equal(serializedDiag.includes('password'), false);

    // 2. PUT /api/bots/default/config activates on default runtime without restart
    const putBotRes = await fetch(`${baseUrl}/api/bots/default/config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ nativeQuickReplyTestEnabled: true }),
    });
    assert.equal(putBotRes.status, 200);
    const updatedBotCfg = (await putBotRes.json()) as Record<string, unknown>;
    assert.equal(updatedBotCfg.nativeQuickReplyTestEnabled, true);
    assert.equal(updatedBotCfg.nativeInteractiveEnabled, false);

    const getBotRes = await fetch(`${baseUrl}/api/bots/default/config`);
    assert.equal(getBotRes.status, 200);
    const fetchedBotCfg = (await getBotRes.json()) as Record<string, unknown>;
    assert.equal(fetchedBotCfg.nativeQuickReplyTestEnabled, true);
    assert.equal(fetchedBotCfg.nativeInteractiveEnabled, false);

    const activeRuntime = handle.multiBotManager.getRuntime('default');
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, true);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    // 3. PUT /api/bot/config disables it cleanly
    const putActiveRes = await fetch(`${baseUrl}/api/bot/config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ nativeQuickReplyTestEnabled: false }),
    });
    assert.equal(putActiveRes.status, 200);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, false);

    // 4. PUT /api/bots/global-config with applyToExistingBots=true pushes to existing bots, while ignoring non-boolean garbage
    const putGlobalBadRes = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        config: { nativeQuickReplyTestEnabled: 'yes_please', nativeInteractiveEnabled: 'true' },
        applyToExistingBots: true,
      }),
    });
    assert.equal(putGlobalBadRes.status, 200);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, false);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    const putGlobalTrueRes = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        config: { nativeQuickReplyTestEnabled: true },
        applyToExistingBots: true,
      }),
    });
    assert.equal(putGlobalTrueRes.status, 200);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, true);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    const botDiagRes = await fetch(`${baseUrl}/api/bots/default/config/diagnostics`);
    assert.equal(botDiagRes.status, 200);
    const botDiag = (await botDiagRes.json()) as Record<string, unknown>;
    assert.equal(botDiag.botId, 'default');
    assert.equal(botDiag.nativeQuickReplyTestEnabled, true);
    assert.equal(botDiag.nativeInteractiveEnabled, false);

    // #menu, #help, #bantuan, #fitur, #status stay healthy and #status exposes safe diagnostics
    const statusCmd = await activeRuntime.executeCommand('#status', 'DASHBOARD', true);
    assert.equal(statusCmd.ok, true);
    assert.match(statusCmd.output, /nativeQuickReplyTestEnabled=true/);
    assert.match(statusCmd.output, /nativeInteractiveEnabled=false/);

    for (const cmd of ['#menu', '#fitur', '#help', '#bantuan', '#ping']) {
      const res = await activeRuntime.executeCommand(cmd, 'DASHBOARD', true);
      assert.equal(res.ok, true);
      assert.ok(res.output.trim().length > 0);
    }
  } finally {
    await handle.close();
    if (prevRequireAuth === undefined) {
      delete process.env.CUYARA_REQUIRE_AUTH;
    } else {
      process.env.CUYARA_REQUIRE_AUTH = prevRequireAuth;
    }
  }
});
