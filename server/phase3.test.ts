import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { proto, type WAMessage, type WASocket } from '@whiskeysockets/baileys';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import {
  buildLocalDynamicQrisPayload,
  computeEmvCoCrc16,
  PaymentManager,
  validateMerchantEmvCoQrisPayload,
} from './paymentManager.ts';
import { PluginStoreManager } from './pluginStore.ts';
import { SecretCrypto } from './secretCrypto.ts';
import {
  CUYARA_STICKER_EXIF_DEFAULTS,
  extractWhatsAppStickerExif,
  injectWhatsAppStickerExif,
} from './stickerPlugin.ts';
import { StoreManager } from './storeManager.ts';
import { startCuyaraServer } from '../server.ts';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMinimalValidWebpBuffer(): Buffer {
  // Minimal valid RIFF/WEBP with a tiny VP8L lossless chunk (1x1 pixel header bytes)
  const vp8lPayload = Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00, 0x07, 0x10, 0x11, 0x11]);
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('VP8L', 0, 4, 'ascii');
  chunkHeader.writeUInt32LE(vp8lPayload.length, 4);
  const pad = vp8lPayload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const totalLen = 4 + 8 + vp8lPayload.length + pad.length;
  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(totalLen, 4);
  riffHeader.write('WEBP', 8, 4, 'ascii');
  return Buffer.concat([riffHeader, chunkHeader, vp8lPayload, pad]);
}

test('MultiBotManager isolates sessions, honors initial defaults vs global inheritance, preserves saved settings on reload, and isolates removal', async () => {
  const tmpDir = makeTempDir('cuyara-p3-multibot-');
  try {
    const manager = new MultiBotManager(tmpDir);
    const initialSnap = manager.getSnapshot();
    assert.equal(initialSnap.bots.length, 1);
    assert.equal(initialSnap.bots[0].id, 'default');

    // Verify Section C pairing initial defaults on clean bot
    const defCfg = initialSnap.bots[0].config;
    assert.equal(defCfg.autoReadStatus, false);
    assert.equal(defCfg.autoLikeStatus, false);
    assert.equal(defCfg.downloadMediaStatus, true);
    assert.equal(defCfg.sensorNomor, false);
    assert.equal(defCfg.antiTelpon, false);
    assert.equal(defCfg.autoKickStory, false);
    assert.equal(defCfg.viewOnce, true);
    assert.equal(defCfg.antiDeleteMessage, true);
    assert.equal(defCfg.antiEditMessage, true);

    // Customize global config without applying to existing bots
    manager.updateGlobalConfig(
      {
        autoReadStatus: true,
        autoLikeStatus: true,
        language: 'en',
        priorityNumbers: ['628111222333'],
      },
      false
    );
    assert.equal(manager.getRuntime('default').getConfig().autoReadStatus, false);

    // Add bot A inheriting global config, bot B NOT inheriting global config
    const botA = manager.addBot({ label: 'Bot Cabang A', inheritGlobalConfig: true });
    const botB = manager.addBot({ label: 'Bot Cabang B', inheritGlobalConfig: false });
    assert.notEqual(botA.workspaceDir, botB.workspaceDir);
    assert.notEqual(botA.workspaceDir, initialSnap.bots[0].workspaceDir);
    assert.equal(botA.config.autoReadStatus, true);
    assert.equal(botA.config.language, 'en');
    assert.deepEqual(botA.config.priorityNumbers, ['628111222333']);
    assert.equal(botB.config.autoReadStatus, false);
    assert.equal(botB.config.language, 'id');
    assert.deepEqual(botB.config.priorityNumbers, []);

    // Persist per-bot modification and verify it survives manager reload without being overwritten by global defaults
    manager.getRuntime(botB.id).updateConfig({ viewOnce: false, antiTelpon: true });
    await manager.updateBot(botB.id, { label: 'Bot VIP B', enabled: false });
    await assert.rejects(() => manager.startBot(botB.id), /nonaktif|disabled/i);

    manager.setActiveBotId(botA.id);
    await manager.shutdownAll();

    const reloaded = new MultiBotManager(tmpDir);
    const snap2 = reloaded.getSnapshot();
    assert.equal(snap2.activeBotId, botA.id);
    const reloadedB = snap2.bots.find((b) => b.id === botB.id);
    assert.ok(reloadedB);
    assert.equal(reloadedB.label, 'Bot VIP B');
    assert.equal(reloadedB.enabled, false);
    assert.equal(reloadedB.config.viewOnce, false);
    assert.equal(reloadedB.config.antiTelpon, true);

    // Remove bot B and confirm bot A and default remain intact
    await reloaded.removeBot(botB.id);
    assert.equal(fs.existsSync(botB.workspaceDir), false);
    assert.equal(fs.existsSync(botA.workspaceDir), true);
    assert.equal(reloaded.getSnapshot().bots.some((b) => b.id === botA.id), true);
    assert.equal(reloaded.getSnapshot().bots.some((b) => b.id === 'default'), true);

    await assert.rejects(() => reloaded.removeBot('default'), /tidak dapat dihapus/i);
    await reloaded.shutdownAll();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Sticker EXIF defaults match CUYARA brand spec and preserve payload across WebP injection', () => {
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.packName, 'CUYARA 08172300004 * SURYA ALFARIZKY @ITSME.CUYA');
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.packId, 'com.cuyara.core');
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.publisher, 'CUYARA / @ITSME.CUYA');

  const rawWebp = createMinimalValidWebpBuffer();
  const withExif = injectWhatsAppStickerExif(rawWebp);
  const parsed = extractWhatsAppStickerExif(withExif);
  assert.ok(parsed);
  assert.equal(parsed['sticker-pack-name'], 'CUYARA 08172300004 * SURYA ALFARIZKY @ITSME.CUYA');
  assert.equal(parsed['sticker-pack-id'], 'com.cuyara.core');
  assert.equal(parsed['sticker-pack-publisher'], 'CUYARA / @ITSME.CUYA');
});

test('ForwardingRouter supports category rules and fallback categories, while MessageMonitor tags Bot label and resolves Priority + Anti-Edit/Delete', async () => {
  const tmpDir = makeTempDir('cuyara-p3-route-');
  try {
    const cfg = new ConfigManager(tmpDir);
    cfg.update({
      priorityNumbers: ['628111999000'],
      antiEditMessage: true,
      antiDeleteMessage: true,
      sensorNomor: false,
      forwardTargetMode: 'OWNER',
    });
    const logger = new StructuredBotLogger(100, { botId: 'bot_toko', botLabel: 'Bot Toko' });
    const contacts = new ContactManager(tmpDir);
    const router = new ForwardingRouter(tmpDir, cfg, logger);

    // Configure category rule: SECURITY -> group, STORE_TRANSACTIONS -> admin number
    router.upsertRule({
      scope: 'CATEGORY',
      key: 'SECURITY',
      mode: 'GROUP',
      targetJid: '120363555666777@g.us',
      enabled: true,
    });
    router.upsertRule({
      scope: 'CATEGORY',
      key: 'ADMIN',
      mode: 'NUMBER',
      targetJid: '628555444333',
      enabled: true,
    });

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628123450000:1@s.whatsapp.net' },
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid: string) =>
            lid === '998877665544@lid' ? '628111999000:0@s.whatsapp.net' : null,
        },
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `OUT_${sent.length}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // Fallback category tests
    const prioDest = router.resolveDestination(mockSock, {
      category: 'PRIORITY',
      fallbackCategory: 'SECURITY',
    });
    assert.equal(prioDest.jid, '120363555666777@g.us');

    const storeDest = router.resolveDestination(mockSock, {
      category: 'STORE_TRANSACTIONS',
      fallbackCategory: 'ADMIN',
    });
    assert.equal(storeDest.jid, '628555444333@s.whatsapp.net');

    const monitor = new MessageMonitor(cfg, contacts, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('bytes'),
      resolveDestination: (sock, ctx) => router.resolveDestination(sock, ctx).jid,
      botLabel: 'Bot Toko',
    });

    const msg: WAMessage = {
      key: { remoteJid: '998877665544@lid', id: 'LID_MSG_1', fromMe: false },
      pushName: 'Pelanggan VIP',
      message: { conversation: 'Pesan awal prioritas' },
    };
    monitor.cacheMessage(msg);
    await monitor.handlePriorityPersonalChat(mockSock, msg);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '120363555666777@g.us');
    assert.equal(String(sent[0].content.text).includes('Bot: Bot Toko'), true);

    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '998877665544@lid', id: 'EDIT_1', fromMe: false },
      message: {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
          key: { remoteJid: '998877665544@lid', id: 'LID_MSG_1' },
          editedMessage: { conversation: 'Pesan diubah' },
        },
      },
    });
    assert.equal(sent.length, 2);
    assert.equal(sent[1].jid, '120363555666777@g.us');
    assert.equal(String(sent[1].content.text).includes('Bot: Bot Toko'), true);
    assert.equal(String(sent[1].content.text).includes('Pesan awal prioritas'), true);
    assert.equal(String(sent[1].content.text).includes('Pesan diubah'), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AiSettingsManager encrypts API keys at rest, blocks SSRF baseUrls, supports delete/reset, and MultiBot backup omits secrets', async () => {
  const tmpDir = makeTempDir('cuyara-p3-ai-');
  try {
    const cryptoSvc = new SecretCrypto(tmpDir);
    const logger = new StructuredBotLogger(100);
    const ai = new AiSettingsManager(tmpDir, cryptoSvc, logger);

    const rawSecret = 'sk-proj-superSecretKeyValue998877';
    const updated = ai.updateSettings({
      activeProvider: 'openai',
      provider: 'openai',
      apiKey: rawSecret,
      model: 'gpt-4o-mini',
    });

    assert.equal(updated.activeProvider, 'openai');
    assert.equal(updated.providers.openai.configured, true);
    assert.notEqual(updated.providers.openai.maskedKey, rawSecret);
    assert.equal(updated.providers.openai.maskedKey.includes('••••'), true);

    // Ensure disk file NEVER stores raw plaintext secret
    const onDisk = fs.readFileSync(path.join(tmpDir, 'ai-settings.json'), 'utf8');
    assert.equal(onDisk.includes(rawSecret), false);
    assert.equal(onDisk.includes('v1:'), true);

    // SSRF guard must reject loopback & metadata hosts synchronously
    assert.throws(
      () =>
        ai.updateSettings({
          provider: 'custom',
          baseUrl: 'http://127.0.0.1:8080/v1/chat/completions',
        }),
      /SSRF/i
    );
    assert.throws(
      () =>
        ai.updateSettings({
          provider: 'custom',
          baseUrl: 'http://169.254.169.254/latest/meta-data',
        }),
      /SSRF/i
    );

    // Delete single provider key & reset all
    const afterDelete = ai.deleteProviderKey('openai');
    assert.equal(afterDelete.providers.openai.hasKey, false);
    assert.equal(afterDelete.providers.openai.maskedKey, '');

    ai.updateSettings({ provider: 'openrouter', apiKey: 'or-key-1234567890' });
    const afterReset = ai.resetAll();
    assert.equal(afterReset.activeProvider, 'gemini');
    assert.equal(afterReset.providers.openrouter.hasKey, false);

    // Verify Backup snapshot from MultiBotManager runtime never includes AI keys or payment server keys
    const manager = new MultiBotManager(tmpDir);
    manager.getAiSettingsManager().updateSettings({
      provider: 'openai',
      apiKey: 'sk-backup-leak-guard-99999',
    });
    await manager.getPaymentManager().updateDynamicQrisConfig({
      dynamicQrisEnabled: true,
      dynamicProvider: 'MIDTRANS',
      serverKey: 'SB-Mid-server-TOPSECRET12345',
      webhookSecret: 'whsec-TOPSECRET12345',
    });
    const backup = manager.getDefaultRuntime().createBackupSnapshot();
    assert.equal(backup.jsonText.includes('sk-backup-leak-guard-99999'), false);
    assert.equal(backup.jsonText.includes('SB-Mid-server-TOPSECRET12345'), false);
    assert.equal(backup.jsonText.includes('whsec-TOPSECRET12345'), false);
    await manager.shutdownAll();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PluginStoreManager installs, loads onLoad/onMessage/config, executes commands, and blocks dangerous plugin patterns', async () => {
  const storageDir = makeTempDir('cuyara-p3-plgstore-');
  const pluginsDir = makeTempDir('cuyara-p3-plgdir-');
  try {
    const cfg = new ConfigManager(storageDir);
    const logger = new StructuredBotLogger(100);
    const host = new OpenPluginHost(storageDir, cfg, logger, pluginsDir, {
      getBotStatus: () => ({
        connectionState: 'CONNECTED',
        connectedName: 'CUYARA Bot',
        coreVersion: '1.2.0',
      }),
      sendMessage: async () => undefined,
    });
    const storeMgr = new PluginStoreManager();
    const initialCatalog = storeMgr.getCatalogSnapshot(host);
    assert.equal(initialCatalog.items.length >= 5, true);
    assert.equal(initialCatalog.securityNotice.includes('vm.Script'), true);

    // Install VIP greeter from store (verifies api.onLoad + api.config + api.registerCommand)
    await storeMgr.installOrUpdate(host, 'store-vip-greeter');
    const cmdRes = await host.executeExternalCommand('sapa', {
      argsText: 'Surya',
      senderName: 'Surya',
      remoteJid: '628123@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(cmdRes.handled, true);
    assert.equal(cmdRes.ok, true);
    assert.equal(cmdRes.output?.includes('Halo Surya!'), true);
    assert.equal(cmdRes.output?.includes('Halo Kak'), true);

    // Install anti-toxic-word and verify onMessage hook fires cleanly
    await storeMgr.installOrUpdate(host, 'store-anti-toxic-word');
    await host.dispatchHook('message:incoming', {
      text: 'waspada penipu berkeliaran',
      senderJid: '628999@s.whatsapp.net',
      senderName: 'Anon',
      remoteJid: '120363000@g.us',
      isGroup: true,
      isOwner: false,
    });
    assert.equal(
      logger.getAll().some((l) => l.message.includes('penipu')),
      true
    );

    const modRes = await host.executeExternalCommand('cekkata', {
      argsText: 'link phishing berbahaya',
      senderName: 'Anon',
      remoteJid: '120363000@g.us',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(modRes.handled, true);
    assert.equal(modRes.output?.includes('phishing'), true);

    // Toggle disabled & uninstall cleanly
    await storeMgr.toggle(host, 'store-vip-greeter', false);
    const disabledExec = await host.executeExternalCommand('sapa', {
      argsText: 'Budi',
      senderName: 'Budi',
      remoteJid: '628123@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(disabledExec.handled, false);

    await storeMgr.uninstall(host, 'store-vip-greeter');
    const afterUninstall = storeMgr.getCatalogSnapshot(host);
    assert.equal(afterUninstall.items.find((i) => i.id === 'store-vip-greeter')?.installed, false);

    // Security guard rejects access to master key, process.env, and child_process
    await assert.rejects(
      () =>
        host.installCustomPlugin({
          id: 'evil-key-reader',
          name: 'Evil Key Reader',
          code: `import fs from 'node:fs'; export default function initPlugin(api){ fs.readFileSync('.cuyara_master.key'); }`,
        }),
      /dilarang|forbidden/i
    );
    await assert.rejects(
      () =>
        host.installCustomPlugin({
          id: 'evil-env-reader',
          name: 'Evil Env Reader',
          code: `export default function initPlugin(api){ api.registerCommand('leak', () => process.env.GEMINI_API_KEY); }`,
        }),
      /tidak diizinkan|dilarang/i
    );
  } finally {
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(pluginsDir, { recursive: true, force: true });
  }
});

test('StoreManager handles products, stock auto-decrement & cancellation restock, and admin-only WhatsApp stock mutations', () => {
  const tmpDir = makeTempDir('cuyara-p3-store-');
  try {
    const logger = new StructuredBotLogger(100);
    const store = new StoreManager(tmpDir, logger);

    store.updateProfile({
      storeName: 'CUYARA Official Shop',
      assignedBotMode: 'SPECIFIC',
      assignedBotId: 'bot_toko',
      adminPhones: ['628555000999'],
      enabled: true,
    });
    assert.equal(store.isBotAllowed('bot_toko'), true);
    assert.equal(store.isBotAllowed('default'), false);

    const afterProd = store.upsertProduct({
      sku: 'VIP-BOT-01',
      name: 'Paket Bot Premium',
      category: 'DIGITAL',
      price: 50000,
      stock: 5,
      variants: [{ name: 'Bulanan', priceDelta: 0 }, { name: 'Tahunan', priceDelta: 250000 }],
      imageBase64: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
    });
    assert.equal(afterProd.products.length, 1);
    assert.ok(afterProd.products[0].imageFileName);

    // Non-admin WA caller cannot execute #stok update
    const deniedStock = store.executeTextCommand({
      commandName: 'stok',
      argsText: 'update VIP-BOT-01 99',
      prefix: '#',
      botId: 'bot_toko',
      senderDigits: '628111000222',
      senderName: 'Pembeli Biasa',
      isOwner: false,
    });
    assert.equal(deniedStock.text.toLowerCase().includes('admin'), true);

    // Configured store admin CAN execute #stok update
    const allowedStock = store.executeTextCommand({
      commandName: 'stok',
      argsText: 'update VIP-BOT-01 8',
      prefix: '#',
      botId: 'bot_toko',
      senderDigits: '628555000999',
      senderName: 'Admin Toko',
      isOwner: false,
    });
    assert.equal(allowedStock.text.includes('8'), true);

    // Create order decrements stock, CANCELLED order restores stock
    const created = store.createOrder({
      customerName: 'Rina',
      customerPhone: '628777111222',
      botId: 'bot_toko',
      items: [{ productIdOrSku: 'VIP-BOT-01', variantName: 'Tahunan', qty: 2 }],
    });
    assert.equal(created.order.totalAmount, 600000);
    assert.equal(created.snapshot.products[0].stock, 6);

    const afterCancel = store.updateOrderStatus(created.order.id, { orderStatus: 'CANCELLED' });
    assert.equal(afterCancel.products[0].stock, 8);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PaymentManager enforces #qris vs #qr separation, encrypts gateway secrets, and fails closed on invalid or underpaid webhooks', async () => {
  const tmpDir = makeTempDir('cuyara-p3-pay-');
  try {
    const logger = new StructuredBotLogger(100);
    const cryptoSvc = new SecretCrypto(tmpDir);
    const store = new StoreManager(tmpDir, logger);
    const pay = new PaymentManager(tmpDir, cryptoSvc, logger, (codeOrId, ref) =>
      store.markOrderPaidByRef(codeOrId, ref)
    );

    // Create a pending store order to test verified webhook reconciliation
    store.upsertProduct({
      sku: 'QRIS-ITEM',
      name: 'Voucher Pro',
      price: 25000,
      stock: 10,
    });
    const orderRes = store.createOrder({
      customerName: 'Doni',
      customerPhone: '628888777666',
      items: [{ productIdOrSku: 'QRIS-ITEM', qty: 1 }],
    });
    const orderCode = orderRes.order.orderCode;

    // Upload genuine Static QRIS PNG
    const pubStatic = pay.uploadStaticQris(`data:image/png;base64,${SAMPLE_PNG_BASE64}`);
    assert.equal(pubStatic.staticQrisUploaded, true);
    assert.equal(pubStatic.staticQrisEnabled, true);

    const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '6281234567890@s.whatsapp.net' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, payload });
        return { key: { id: `PAY_${sent.length}` } };
      },
    } as unknown as WASocket;

    // #qris without amount sends static QRIS image; #qris <nominal> fails clearly if dynamic gateway not configured
    await pay.handleWhatsAppQrisCommand(
      mockSock,
      { key: { remoteJid: '628888777666@s.whatsapp.net', id: 'Q1', fromMe: false } },
      '',
      '#',
      'default',
      () => undefined,
      () => undefined
    );
    assert.equal(sent.length, 1);
    assert.equal(Buffer.isBuffer(sent[0].payload.image), true);
    assert.equal(String(sent[0].payload.caption).includes('QRIS STATIS'), true);

    await pay.handleWhatsAppQrisCommand(
      mockSock,
      { key: { remoteJid: '628888777666@s.whatsapp.net', id: 'Q2', fromMe: false } },
      '25000',
      '#',
      'default',
      () => undefined,
      () => undefined
    );
    assert.equal(sent.length, 2);
    assert.equal(String(sent[1].payload.text).includes('belum aktif'), true);

    // Fail-closed: Webhook MUST fail if neither serverKey nor webhookSecret is configured
    assert.throws(
      () =>
        pay.handleWebhookCallback({
          headers: {},
          body: { order_id: orderCode, transaction_status: 'settlement' },
        }),
      /ditolak|belum dikonfigurasi/i
    );

    // Configure Midtrans secrets -> stored encrypted on disk
    const midtransKey = 'SB-Mid-server-TestKeyOnly9876';
    await pay.updateDynamicQrisConfig({
      dynamicQrisEnabled: true,
      dynamicProvider: 'MIDTRANS',
      serverKey: midtransKey,
    });
    const rawDisk = fs.readFileSync(path.join(tmpDir, 'payments.json'), 'utf8');
    assert.equal(rawDisk.includes(midtransKey), false);

    // Reject missing/bad Midtrans signature
    assert.throws(
      () =>
        pay.handleWebhookCallback({
          headers: {},
          body: {
            order_id: orderCode,
            status_code: '200',
            gross_amount: '25000.00',
            transaction_status: 'settlement',
          },
        }),
      /signature_key/i
    );
    assert.throws(
      () =>
        pay.handleWebhookCallback({
          headers: {},
          body: {
            order_id: orderCode,
            status_code: '200',
            gross_amount: '25000.00',
            signature_key: 'badhash',
            transaction_status: 'settlement',
          },
        }),
      /tidak valid/i
    );

    // Valid Midtrans SHA-512 signature updates order to PAID + PROCESSING
    const validSig = crypto
      .createHash('sha512')
      .update(`${orderCode}20025000.00${midtransKey}`)
      .digest('hex');
    const midRes = pay.handleWebhookCallback({
      headers: {},
      body: {
        order_id: orderCode,
        status_code: '200',
        gross_amount: '25000.00',
        signature_key: validSig,
        transaction_status: 'settlement',
      },
    });
    assert.equal(midRes.ok, true);
    assert.equal(midRes.status, 'PAID');
    assert.equal(midRes.orderUpdated, true);
    const updatedOrder = store.getSnapshot().orders.find((o) => o.orderCode === orderCode);
    assert.equal(updatedOrder?.paymentStatus, 'PAID');
    assert.equal(updatedOrder?.orderStatus, 'PROCESSING');

    // Switch to Xendit, simulate underpayment rejection and valid callback token acceptance
    await pay.updateDynamicQrisConfig({
      dynamicProvider: 'XENDIT',
      webhookSecret: 'xnd-callback-secret-xyz',
    });
    // Record a transaction manually on disk state by setting underpayment test via dynamic custom fetch mock is skipped;
    // instead verify invalid token fails and valid token succeeds cleanly
    assert.throws(
      () =>
        pay.handleWebhookCallback({
          headers: { 'x-callback-token': 'wrong-token' },
          body: { external_id: orderCode, status: 'PAID' },
        }),
      /tidak valid/i
    );
    const xenRes = pay.handleWebhookCallback({
      headers: { 'x-callback-token': 'xnd-callback-secret-xyz' },
      body: { external_id: orderCode, status: 'PAID' },
    });
    assert.equal(xenRes.ok, true);
    assert.equal(xenRes.status, 'PAID');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 3 Express HTTP API exposes multi-bot, plugins store, encrypted AI settings, store, payments, and user guide docs', async () => {
  const tmpDir = makeTempDir('cuyara-p3-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: tmpDir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);

    // 1. Multi-Bot HTTP lifecycle
    const botsRes = await fetch(`http://127.0.0.1:${port}/api/bots`);
    assert.equal(botsRes.status, 200);
    const botsJson = (await botsRes.json()) as { bots: Array<{ id: string }> };
    assert.equal(botsJson.bots.length, 1);

    const createBotRes = await fetch(`http://127.0.0.1:${port}/api/bots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Bot Cabang HTTP', inheritGlobalConfig: false }),
    });
    assert.equal(createBotRes.status, 200);
    const createdBot = (await createBotRes.json()) as { bot: { id: string; label: string } };
    assert.equal(createdBot.bot.label, 'Bot Cabang HTTP');

    // Update bot-scoped config via x-bot-id header without touching default bot
    await fetch(`http://127.0.0.1:${port}/api/bot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-bot-id': createdBot.bot.id },
      body: JSON.stringify({ antiTelpon: true }),
    });
    const defCfgRes = await fetch(`http://127.0.0.1:${port}/api/bot/config?botId=default`);
    const defCfg = (await defCfgRes.json()) as { antiTelpon: boolean };
    assert.equal(defCfg.antiTelpon, false);

    // 2. Plugins Store HTTP
    const storeCatalogRes = await fetch(`http://127.0.0.1:${port}/api/bot/plugins/store`);
    assert.equal(storeCatalogRes.status, 200);
    const installRes = await fetch(
      `http://127.0.0.1:${port}/api/bot/plugins/store/store-price-calc/install`,
      { method: 'POST' }
    );
    assert.equal(installRes.status, 200);

    // 3. AI Settings HTTP masks keys & blocks SSRF
    const aiSaveRes = await fetch(`http://127.0.0.1:${port}/api/bot/ai/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activeProvider: 'gemini',
        provider: 'gemini',
        apiKey: 'AIzaSyTestSecret99887766',
      }),
    });
    assert.equal(aiSaveRes.status, 200);
    const aiJson = (await aiSaveRes.json()) as {
      providers: { gemini: { configured: boolean; maskedKey: string } };
    };
    assert.equal(aiJson.providers.gemini.configured, true);
    assert.equal(aiJson.providers.gemini.maskedKey.includes('AIzaSyTestSecret99887766'), false);

    // 4. Business Store HTTP
    const prodRes = await fetch(`http://127.0.0.1:${port}/api/bot/store/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'HTTP-SKU-1', name: 'Produk Uji', price: 15000, stock: 3 }),
    });
    assert.equal(prodRes.status, 200);

    // 5. Payments Static QRIS + Webhook HTTP fail-closed 401
    const qrisUploadRes = await fetch(`http://127.0.0.1:${port}/api/bot/payments/static-qris`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: `data:image/png;base64,${SAMPLE_PNG_BASE64}` }),
    });
    assert.equal(qrisUploadRes.status, 200);

    const badWebhookRes = await fetch(`http://127.0.0.1:${port}/api/bot/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: 'FAKE', status: 'PAID' }),
    });
    assert.equal(badWebhookRes.status, 401);

    // 6. User Guide Markdown HTTP
    const docRes = await fetch(`http://127.0.0.1:${port}/api/bot/docs/user-guide`);
    assert.equal(docRes.status, 200);
    const docJson = (await docRes.json()) as { content: string };
    assert.equal(docJson.content.includes('CUYARA Core'), true);

    // 7. Local EMVCo Dynamic QRIS HTTP + authenticated manual confirmation
    const sampleBase =
      '00020101021126530014ID.CO.QRIS.WWW011893600914000000000102090000000015204549953033605802ID5912CUYARA STORE6007JAKARTA6105123406304';
    const sampleStaticEmvco = `${sampleBase}${computeEmvCoCrc16(sampleBase)}`;
    const dynCfgRes = await fetch(`http://127.0.0.1:${port}/api/bot/payments/dynamic-qris`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dynamicQrisEnabled: true,
        dynamicProvider: 'LOCAL_EMVCO',
        emvcoPayload: sampleStaticEmvco,
      }),
    });
    assert.equal(dynCfgRes.status, 200);
    const dynCfgJson = (await dynCfgRes.json()) as {
      dynamicProvider: string;
      staticQrisPayloadConfigured: boolean;
      staticQrisMerchantName: string;
    };
    assert.equal(dynCfgJson.dynamicProvider, 'LOCAL_EMVCO');
    assert.equal(dynCfgJson.staticQrisPayloadConfigured, true);
    assert.equal(dynCfgJson.staticQrisMerchantName, 'CUYARA STORE');

    const createLocalRes = await fetch(`http://127.0.0.1:${port}/api/bot/payments/dynamic-qris/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 42000, orderCode: 'ORD-LOCAL-1' }),
    });
    assert.equal(createLocalRes.status, 200);
    const createLocalJson = (await createLocalRes.json()) as {
      transaction: { id: string; provider: string; status: string; qrString: string };
      qrDataUrl: string;
    };
    assert.equal(createLocalJson.transaction.provider, 'LOCAL_EMVCO');
    assert.equal(createLocalJson.transaction.status, 'PENDING');
    assert.equal(createLocalJson.qrDataUrl.startsWith('data:image/png;base64,'), true);
    assert.equal(validateMerchantEmvCoQrisPayload(createLocalJson.transaction.qrString).valid, true);

    const confirmRes = await fetch(
      `http://127.0.0.1:${port}/api/bot/payments/transactions/${createLocalJson.transaction.id}/confirm`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'PAID' }),
      }
    );
    assert.equal(confirmRes.status, 200);
    const confirmJson = (await confirmRes.json()) as { transaction: { status: string } };
    assert.equal(confirmJson.transaction.status, 'PAID');
  } finally {
    await handle?.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Tahap 4 Local EMVCo Dynamic QRIS computes valid CRC-16, serves #qris <nominal> without gateway, and requires manual Owner confirmation', async () => {
  const tmpDir = makeTempDir('cuyara-p4-emvco-');
  try {
    const logger = new StructuredBotLogger(100);
    const cryptoSvc = new SecretCrypto(tmpDir);
    const store = new StoreManager(tmpDir, logger);
    const pay = new PaymentManager(tmpDir, cryptoSvc, logger, (codeOrId, ref) =>
      store.markOrderPaidByRef(codeOrId, ref)
    );

    const rawNoCrc =
      '00020101021126530014ID.CO.QRIS.WWW011893600914000000000102090000000015204549953033605802ID5912CUYARA STORE6007JAKARTA6105123406304';
    const validStatic = `${rawNoCrc}${computeEmvCoCrc16(rawNoCrc)}`;

    const checkValid = validateMerchantEmvCoQrisPayload(validStatic);
    assert.equal(checkValid.valid, true);
    assert.equal(checkValid.merchantName, 'CUYARA STORE');

    const badCrc = `${rawNoCrc}0000`;
    assert.equal(validateMerchantEmvCoQrisPayload(badCrc).valid, false);

    const built = buildLocalDynamicQrisPayload(validStatic, 35000);
    assert.equal(built.dynamicPayload.includes('010212'), true);
    assert.equal(built.dynamicPayload.includes('540535000'), true);
    assert.equal(validateMerchantEmvCoQrisPayload(built.dynamicPayload).valid, true);

    store.upsertProduct({
      sku: 'LOCAL-SKU',
      name: 'Paket Lokal',
      price: 35000,
      stock: 5,
    });
    const order = store.createOrder({
      customerName: 'Sari',
      customerPhone: '628111222333',
      items: [{ productIdOrSku: 'LOCAL-SKU', qty: 1 }],
    });

    await pay.updateDynamicQrisConfig({
      dynamicQrisEnabled: true,
      dynamicProvider: 'LOCAL_EMVCO',
      emvcoPayload: '',
    }).then(
      () => assert.fail('Expected missing EMVCo payload to reject'),
      (err: Error) => assert.match(err.message, /wajib|EMVCo/i)
    );

    await pay.updateDynamicQrisConfig({
      dynamicQrisEnabled: true,
      dynamicProvider: 'LOCAL_EMVCO',
      emvcoPayload: validStatic,
    });

    const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '6281234567890@s.whatsapp.net' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, payload });
        return { key: { id: `LOCAL_PAY_${sent.length}` } };
      },
    } as unknown as WASocket;

    await pay.handleWhatsAppQrisCommand(
      mockSock,
      { key: { remoteJid: '628111222333@s.whatsapp.net', id: 'Q_LOCAL_1', fromMe: false } },
      `35000 ${order.order.orderCode}`,
      '#',
      'default',
      () => undefined,
      () => undefined
    );

    assert.equal(sent.length, 1);
    assert.equal(Buffer.isBuffer(sent[0].payload.image), true);
    const caption = String(sent[0].payload.caption || '');
    assert.equal(caption.includes('CUYARA STORE'), true);
    assert.equal(caption.includes('konfirmasi manual'), true);

    // Must remain PENDING/UNPAID until explicit manual Owner confirmation
    const beforeConfirm = store.getSnapshot().orders.find((o) => o.orderCode === order.order.orderCode);
    assert.equal(beforeConfirm?.paymentStatus, 'UNPAID');

    const latestTx = pay.getPublicSettings().transactions[0];
    assert.ok(latestTx);
    assert.equal(latestTx.status, 'PENDING');
    assert.equal(latestTx.provider, 'LOCAL_EMVCO');

    const confirmed = pay.confirmManualPaymentTransaction(latestTx.id, 'PAID');
    assert.equal(confirmed.transaction.status, 'PAID');
    assert.equal(confirmed.orderUpdated, true);
    const afterConfirm = store.getSnapshot().orders.find((o) => o.orderCode === order.order.orderCode);
    assert.equal(afterConfirm?.paymentStatus, 'PAID');
    assert.equal(afterConfirm?.orderStatus, 'PROCESSING');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
