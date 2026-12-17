import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WAProto,
  normalizeMessageContent,
  type BinaryNode,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { AssetConfigManager } from './assetConfigManager.ts';
import {
  InteractiveValidationError,
  buildInteractiveNodes,
  buildNativeInteractiveMessageContent,
  sendNativeInteractiveMessage,
} from './buttonHelper.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { AUTO_FOLLOW_CHANNELS } from './newsletterAutoFollow.ts';
import {
  WhatsAppInteractiveUiManager,
  extractInteractiveSelection,
} from './whatsappInteractiveUi.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000777'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'NativeBot' },
    }),
    'utf8'
  );
}

interface CapturedRelay {
  jid: string;
  message: WAProto.IMessage;
  messageId?: string;
  additionalNodes?: BinaryNode[];
}

interface CapturedSend {
  jid: string;
  payload: Record<string, unknown>;
}

function createInteractiveHarnessSocket(options?: {
  botPhone?: string;
  failRelayWith?: Error | null;
  hangRelayMs?: number;
  failUpload?: boolean;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000777';
  const relayedMessages: CapturedRelay[] = [];
  const sentMessages: CapturedSend[] = [];
  let seq = 0;

  let failRelayError = options?.failRelayWith ?? null;
  let hangRelayMs = options?.hangRelayMs ?? 0;
  let failUpload = options?.failUpload ?? false;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Native' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    waUploadToServer: async () => {
      if (failUpload) {
        throw new Error('Simulated media upload timeout');
      }
      return {
        mediaUrl: 'https://mmg.whatsapp.net/d/f/mock-banner.jpg',
        directPath: '/d/f/mock-banner.jpg',
      };
    },
    relayMessage: async (
      jid: string,
      message: WAProto.IMessage,
      opts: { messageId?: string; additionalNodes?: BinaryNode[] }
    ) => {
      if (hangRelayMs > 0) {
        await new Promise((r) => setTimeout(r, hangRelayMs));
      }
      if (failRelayError) {
        throw failRelayError;
      }
      seq += 1;
      relayedMessages.push({
        jid,
        message,
        messageId: opts?.messageId,
        additionalNodes: opts?.additionalNodes,
      });
      return opts?.messageId || `RELAY_${seq}`;
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      sentMessages.push({ jid, payload });
      return { key: { id: `SEND_${seq}_${Date.now()}`, remoteJid: jid, fromMe: true } };
    },
    logout: async () => undefined,
    end: () => undefined,
  } as unknown as WASocket;

  return {
    sock,
    ev,
    relayedMessages,
    sentMessages,
    setFailRelay: (err: Error | null) => {
      failRelayError = err;
    },
    setHangRelayMs: (ms: number) => {
      hangRelayMs = ms;
    },
    setFailUpload: (next: boolean) => {
      failUpload = next;
    },
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitUpsert: (messages: WAMessage[]) =>
      ev.emit('messages.upsert', { type: 'notify', messages }),
  };
}

async function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 15));
  }
  return predicate();
}

test('CommandHandler sets preferNativeInteractive=true for #menu, #menu <kategori>, and #fitur without duplicate IDs', () => {
  const dir = makeTempDir('cuyara-native-flag-');
  try {
    const configMgr = new ConfigManager(dir);
    const contactMgr = new ContactManager(dir);
    const logger = new StructuredBotLogger(100);
    const handler = new CommandHandler({
      configManager: configMgr,
      contactManager: contactMgr,
      logger,
      getUptimeMs: () => 5000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    const ownerMenu = handler.buildInteractiveMenuPayload({ isOwner: true, prefix: '#' });
    assert.equal(ownerMenu.preferNativeInteractive, true);
    assert.ok((ownerMenu.sections?.[0]?.rows.length ?? 0) >= 5);
    assert.ok((ownerMenu.buttons?.length ?? 0) >= 3);

    const ownerRemote = handler.buildInteractiveMenuPayload({
      categoryRaw: 'remote',
      isOwner: true,
      prefix: '#',
    });
    assert.equal(ownerRemote.preferNativeInteractive, true);
    assert.ok(
      ownerRemote.buttons?.some(
        (b) => b.type === 'cta_url' && b.url === 'https://itsmecuya.vercel.app'
      ),
      'Owner #menu remote must include safe Portal Remote CTA URL'
    );

    const publicFitur = handler.buildInteractiveFiturPayload({ isOwner: false, prefix: '#' });
    assert.equal(publicFitur.preferNativeInteractive, true);
    assert.ok(publicFitur.buttons?.some((b) => b.id === '#menu'));

    // Non-owner requesting owner-only category falls back cleanly to public menu overview
    const guestRemote = handler.buildInteractiveMenuPayload({
      categoryRaw: 'remote',
      isOwner: false,
      prefix: '#',
    });
    assert.equal(guestRemote.preferNativeInteractive, true);
    assert.equal(guestRemote.title, 'CUYARA CORE ASSISTANT');
    assert.equal(
      guestRemote.sections?.[0]?.rows.some((r) => r.id.includes('remote')),
      false
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WhatsAppBotRuntime sends native interactive #menu and #fitur via relayMessage with single_select + quick_reply and ZERO duplicate fallback sendMessage', async () => {
  const dir = makeTempDir('cuyara-native-rt-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({ botPhone: '628111000777' });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'native-rt-1',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    const baseOut = rt.getInfo().stats.messagesOut ?? 0;

    const privateJid = '628555222333@s.whatsapp.net';

    // 1) #menu -> native interactive via relayMessage ONLY
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'REQ_MENU_NATIVE', fromMe: false },
        pushName: 'UserA',
        messageTimestamp: 1765400001,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(harness.relayedMessages.length, 1, 'Expected 1 native relay for #menu');
    assert.equal(harness.sentMessages.length, 0, 'Must NOT send fallback text/image when native relay succeeds');
    assert.equal(rt.getInfo().stats.messagesOut, baseOut + 1);

    const menuRelay = harness.relayedMessages[0];
    assert.equal(menuRelay.jid, privateJid);
    // Verify Baileys protobuf roundtrip on relayed message
    const encoded = WAProto.Message.encode(menuRelay.message).finish();
    const decoded = WAProto.Message.decode(encoded);
    const norm = normalizeMessageContent(decoded);
    const buttons = norm?.interactiveMessage?.nativeFlowMessage?.buttons ?? [];
    assert.equal(buttons[0]?.name, 'single_select');
    const singleSelectParams = JSON.parse(buttons[0]?.buttonParamsJson || '{}') as {
      sections?: Array<{ rows: Array<{ id: string }> }>;
    };
    assert.ok((singleSelectParams.sections?.[0]?.rows.length ?? 0) >= 3);
    assert.ok(buttons.slice(1).every((b) => b.name === 'quick_reply'));
    // Private chat additionalNodes includes <biz> + <bot biz_bot="1">
    assert.deepEqual(
      (menuRelay.additionalNodes ?? []).map((n) => n.tag),
      ['biz', 'bot']
    );

    // Log must honestly note wa_render=UNVERIFIED
    const logs = rt.getLogs();
    assert.ok(
      logs.some((l) => l.message.includes('NATIVE_INTERACTIVE') && l.message.includes('wa_render=UNVERIFIED')),
      'Logs must distinguish relayed payload from unverified real WhatsApp UI render'
    );

    // 2) #fitur -> native interactive via relayMessage ONLY
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'REQ_FITUR_NATIVE', fromMe: false },
        pushName: 'UserA',
        messageTimestamp: 1765400002,
        message: { conversation: '#fitur' },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 2), true);
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(harness.relayedMessages.length, 2);
    assert.equal(harness.sentMessages.length, 0, 'Must NOT send fallback when #fitur native relay succeeds');
    assert.equal(rt.getInfo().stats.messagesOut, baseOut + 2);
    const fiturNorm = normalizeMessageContent(harness.relayedMessages[1].message);
    const fiturButtons = fiturNorm?.interactiveMessage?.nativeFlowMessage?.buttons ?? [];
    assert.equal(fiturButtons[0]?.name, 'single_select');
    assert.ok(
      fiturButtons.some(
        (b) =>
          b.name === 'quick_reply' &&
          JSON.parse(b.buttonParamsJson || '{}').id === '#menu'
      ),
      '#fitur must include Menu Utama quick_reply back button'
    );
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Interactive click responses (interactiveResponseMessage, buttonsResponseMessage, listResponseMessage, deviceSentMessage) route to real commands in Private & Group chats', async () => {
  const dir = makeTempDir('cuyara-native-clicks-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({ botPhone: '628111000777' });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'native-click-rt',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 40));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;

    const privateJid = '628555222444@s.whatsapp.net';
    const groupJid = '120363000999888@g.us';

    // 1) Click single_select category (#menu media) via interactiveResponseMessage -> opens Media submenu natively
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'CLICK_SINGLE_1', fromMe: false },
        pushName: 'Clicker',
        messageTimestamp: 1765400010,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Media, Stiker & Dokumen' },
            nativeFlowResponseMessage: {
              name: 'single_select',
              paramsJson: JSON.stringify({
                id: '#menu media',
                display_text: 'Media, Stiker & Dokumen',
              }),
            },
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 1), true);
    const mediaSubmenu = normalizeMessageContent(harness.relayedMessages[0].message);
    assert.match(mediaSubmenu?.interactiveMessage?.header?.title ?? '', /MEDIA, STIKER/i);
    assert.equal(harness.sentMessages.length, 0);

    // 2) Click quick_reply inside Group Chat (@g.us) -> group additionalNodes MUST omit <bot> node!
    harness.emitUpsert([
      {
        key: {
          remoteJid: groupJid,
          participant: '628555222444@s.whatsapp.net',
          id: 'CLICK_GROUP_FITUR',
          fromMe: false,
        },
        pushName: 'GroupMember',
        messageTimestamp: 1765400011,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Semua Fitur' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: '#fitur', displayText: 'Semua Fitur' }),
            },
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 2), true);
    const groupRelay = harness.relayedMessages[1];
    assert.equal(groupRelay.jid, groupJid);
    assert.deepEqual(
      (groupRelay.additionalNodes ?? []).map((n) => n.tag),
      ['biz'],
      'Group chat interactive relay must include <biz> without <bot biz_bot=1>'
    );

    // 3) Legacy buttonsResponseMessage & listResponseMessage & deviceSentMessage wrapper all route cleanly
    harness.emitUpsert([
      {
        key: {
          remoteJid: groupJid,
          participant: '628555222444@s.whatsapp.net',
          id: 'CLICK_PING_BTN',
          fromMe: false,
        },
        pushName: 'GroupMember',
        messageTimestamp: 1765400012,
        message: {
          buttonsResponseMessage: {
            selectedButtonId: '#ping',
            selectedDisplayText: 'Cek Ping',
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    assert.match(String(harness.sentMessages[0].payload.text ?? ''), /pong!/i);

    const multiDeviceExtracted = extractInteractiveSelection({
      deviceSentMessage: {
        destinationJid: privateJid,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Donasi / QRIS' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ selected_row_id: '#donasi' }),
            },
          },
        },
      },
    });
    assert.equal(multiDeviceExtracted?.selectedId, '#donasi');
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Single-shot fallback when native relay fails or times out, sanitized logs, and resilience to media upload errors', async () => {
  const dir = makeTempDir('cuyara-native-fallback-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({
      botPhone: '628111000777',
      failRelayWith: new Error('Relay rejected token=SECRET_SHOULD_REDACT'),
    });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'native-fb-rt',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    const baseOut = rt.getInfo().stats.messagesOut ?? 0;

    const userJid = '628555999000@s.whatsapp.net';

    // 1) Relay error -> falls back cleanly ONCE (1 banner image fallback message, no loop)
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'FB_ERR_1', fromMe: false },
        pushName: 'FallbackUser',
        messageTimestamp: 1765400020,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 70));
    assert.equal(harness.sentMessages.length, 1, 'Fallback must send exactly ONE message (no infinite retry)');
    assert.ok(Buffer.isBuffer(harness.sentMessages[0].payload.image));
    assert.equal(rt.getInfo().stats.messagesOut, baseOut + 1);

    // Logs must redact token=...
    const warnLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.equal(warnLogs.includes('SECRET_SHOULD_REDACT'), false, 'Fallback log must redact token secrets');

    // Numbered reply still works after fallback
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'FB_NUM_1', fromMe: false },
        pushName: 'FallbackUser',
        messageTimestamp: 1765400021,
        message: { conversation: '1' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 2), true);

    // 2) Relay timeout in WhatsAppInteractiveUiManager triggers clean single fallback without stalling
    harness.setFailRelay(null);
    harness.setHangRelayMs(350);
    harness.sentMessages.length = 0;
    const uiMgr = new WhatsAppInteractiveUiManager({
      assetConfigManager: new AssetConfigManager({ sharedRootDir: dir }),
      logger: new StructuredBotLogger(50),
    });
    const timeoutOutcome = await uiMgr.sendInteractiveOrFallback(
      harness.sock,
      'timeout-bot',
      userJid,
      {
        title: 'Timeout Test',
        bodyText: 'Body',
        assetKey: 'CUYARA_MENU_BANNER_URL',
        preferNativeInteractive: true,
        buttons: [{ id: '#ping', displayText: 'Ping' }],
      },
      { relayTimeoutMs: 60 }
    );
    assert.equal(timeoutOutcome.deliveryMode, 'CAPTURED_IMAGE_FALLBACK');
    assert.equal(timeoutOutcome.nativeRelayed, false);
    assert.match(timeoutOutcome.fallbackReason ?? '', /batas waktu/i);
    assert.equal(harness.sentMessages.length, 1);

    // 3) If waUploadToServer fails, sendNativeInteractiveMessage degrades headerMedia cleanly and still sends native card
    harness.setHangRelayMs(0);
    harness.setFailUpload(true);
    harness.relayedMessages.length = 0;
    const mediaDegraded = await sendNativeInteractiveMessage(
      harness.sock,
      userJid,
      {
        title: 'Header Degraded',
        bodyText: 'Body text',
        buttons: [{ type: 'quick_reply', displayText: 'Menu', id: '#menu' }],
      },
      {
        mediaBuf: { buffer: Buffer.from([1, 2, 3]), mimeType: 'image/jpeg' },
      }
    );
    assert.ok(mediaDegraded.messageId);
    assert.equal(harness.relayedMessages.length, 1);
    const degradedNorm = normalizeMessageContent(harness.relayedMessages[0].message);
    assert.equal(degradedNorm?.interactiveMessage?.header?.hasMediaAttachment, false);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buttonHelper rejects duplicate interactive IDs and preserves official 9 channels, Baileys 7.0.2, and CTA fallback formatting', () => {
  assert.throws(
    () =>
      buildNativeInteractiveMessageContent({
        title: 'Dup Test',
        bodyText: 'Test body',
        buttons: [
          { type: 'quick_reply', displayText: 'A', id: '#same' },
          { type: 'quick_reply', displayText: 'B', id: '#same' },
        ],
      }),
    InteractiveValidationError
  );

  // CTA buttons in fallback text don't pollute numbered command slots
  const uiMgr = new WhatsAppInteractiveUiManager();
  const card = {
    title: 'Remote Submenu',
    bodyText: 'Kelola akses remote',
    buttons: [
      { id: '#menu', displayText: 'Menu Utama' },
      {
        id: 'cta:remote_portal',
        type: 'cta_url' as const,
        displayText: 'Portal Remote',
        url: 'https://itsmecuya.vercel.app',
      },
    ],
  };
  const slots = uiMgr.recordNumberedMenuSession('cta-bot', '628111@s.whatsapp.net', card);
  assert.equal(slots, 1, 'Only quick_reply command buttons get numbered reply slots');
  const fallbackText = uiMgr.formatFallbackCardText(card);
  assert.match(fallbackText, /1\. \*Menu Utama\* → `#menu`/);
  assert.match(fallbackText, /\*Portal Remote\*: https:\/\/itsmecuya\.vercel\.app/);

  // Official nodes & package version preserved
  assert.equal(buildInteractiveNodes('120363000111@g.us').length, 1);
  assert.equal(buildInteractiveNodes('628123456@lid').length, 2);
  assert.equal(AUTO_FOLLOW_CHANNELS.length, 9);
  const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkgJson.dependencies?.['@whiskeysockets/baileys'], '7.0.2');
});
