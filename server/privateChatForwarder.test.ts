import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import http from 'node:http';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { PrivateChatForwarder } from './privateChatForwarder.ts';
import { createBotApiRouter } from './apiController.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import type { BotActivityStats } from './types.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeFakeSocket(options?: {
  ownerJid?: string;
  sentRecords?: Array<{ jid: string; payload: Record<string, unknown> }>;
  onWhatsAppExists?: boolean;
  groupAvailable?: boolean;
}) {
  const sentRecords = options?.sentRecords ?? [];
  const ownerJid = options?.ownerJid ?? '628999000111@s.whatsapp.net';
  let seq = 0;

  const sock = {
    user: { id: ownerJid, name: 'OwnerBot' },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      sentRecords.push({ jid, payload });
      return { key: { id: `BOT_SENT_${seq}`, remoteJid: jid, fromMe: true } };
    },
    onWhatsApp: async (jid: string) => [{ jid, exists: options?.onWhatsAppExists !== false }],
    groupMetadata: async (jid: string) => {
      if (options?.groupAvailable === false) {
        throw new Error('Group metadata unavailable');
      }
      return { id: jid, subject: 'Grup Log Owner', participants: [] };
    },
  } as unknown as WASocket;

  return { sock, sentRecords };
}

function createForwarderSetup(dir: string, options?: { downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer> }) {
  const configManager = new ConfigManager(dir);
  const logger = new StructuredBotLogger(100, { botId: 'bot-a', botLabel: 'Bot A' });
  const sentIds = new Set<string>();
  let stats: BotActivityStats = {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
  const forwarder = new PrivateChatForwarder(dir, configManager, logger, {
    botId: 'bot-a',
    botLabel: 'Bot A',
    rememberSentId: (id) => {
      if (id) sentIds.add(id);
    },
    isBotOwnMessageId: (id) => Boolean(id && sentIds.has(id)),
    patchStats: (updater) => {
      stats = updater(stats);
    },
    downloadMediaFn: options?.downloadMediaFn,
  });
  return { configManager, logger, forwarder, sentIds, getStats: () => stats };
}

test('PrivateChatForwarder formats incoming 1-on-1 text with exact template, Asia/Jakarta original timestamp, and delivers to multi-destinations', async () => {
  const dir = makeTempDir('cuyara-pforward-');
  try {
    const { forwarder } = createForwarderSetup(dir);
    forwarder.updateSettings({ enabled: true });
    forwarder.upsertDestination({ label: 'Owner Utama', mode: 'OWNER', enabled: true });
    forwarder.upsertDestination({
      label: 'Nomor Cadangan',
      mode: 'NUMBER',
      targetJid: '628111222333',
      enabled: true,
    });
    forwarder.upsertDestination({
      label: 'Grup Arsip',
      mode: 'GROUP',
      targetJid: '1203630111222333@g.us',
      enabled: true,
    });

    const { sock, sentRecords } = makeFakeSocket();
    // 2026-12-08T10:15:30Z -> 17:15:30 WIB on Selasa, 8 Desember 2026
    const originalSec = Math.floor(Date.UTC(2026, 11, 8, 10, 15, 30) / 1000);
    const msg: WAMessage = {
      key: {
        id: 'MSG_IN_1',
        remoteJid: '628555666777@s.whatsapp.net',
        fromMe: false,
      },
      pushName: 'Budi Santoso',
      messageTimestamp: originalSec,
      message: { conversation: 'Halo, cek pesanan saya dong' },
    };

    const res = await forwarder.processIncomingPrivateMessage(sock, msg);
    assert.equal(res.forwardedCount, 3);
    assert.equal(sentRecords.length, 3);

    const text = String(sentRecords[0].payload.text);
    assert.match(text, /^\[ PENERUSAN CHAT PRIBADI \]/);
    assert.match(text, /Nama  : Budi Santoso/);
    assert.match(text, /Nomor : 628555666777/);
    assert.match(text, /Waktu : 17:15:30, Selasa, 8 Desember 2026 \(WIB\)/);
    assert.match(text, /Isi pesan : Halo, cek pesanan saya dong/);
    assert.match(text, /Cuyara - Assistant\n@ITSME\.CUYA$/);

    // Check destinations received it
    const targets = sentRecords.map((r) => r.jid).sort();
    assert.deepEqual(targets, [
      '1203630111222333@g.us',
      '628111222333@s.whatsapp.net',
      '628999000111@s.whatsapp.net',
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PrivateChatForwarder excludes groups, stories, broadcasts, newsletters, fromMe, bot-sent IDs, and excluded digits', async () => {
  const dir = makeTempDir('cuyara-pforward-excl-');
  try {
    const { forwarder, sentIds } = createForwarderSetup(dir);
    forwarder.updateSettings({ enabled: true, excludedDigits: ['628777888999'] });
    forwarder.upsertDestination({ label: 'Owner', mode: 'OWNER', enabled: true });

    const { sock, sentRecords } = makeFakeSocket();
    const cases: WAMessage[] = [
      {
        key: { id: 'G1', remoteJid: '120363999888777@g.us', fromMe: false },
        message: { conversation: 'Pesan grup' },
      },
      {
        key: { id: 'S1', remoteJid: 'status@broadcast', fromMe: false },
        message: { conversation: 'Story' },
      },
      {
        key: { id: 'N1', remoteJid: '120363123@newsletter', fromMe: false },
        message: { conversation: 'Channel' },
      },
      {
        key: { id: 'FM1', remoteJid: '628111222333@s.whatsapp.net', fromMe: true },
        message: { conversation: 'From me' },
      },
      {
        key: { id: 'EXCL1', remoteJid: '628777888999@s.whatsapp.net', fromMe: false },
        message: { conversation: 'Excluded contact' },
      },
      {
        key: { id: 'PROTO1', remoteJid: '628111222333@s.whatsapp.net', fromMe: false },
        message: { protocolMessage: { type: 0, key: { id: 'TARGET1' } } },
      },
    ];

    sentIds.add('BOT_ECHO_1');
    cases.push({
      key: { id: 'BOT_ECHO_1', remoteJid: '628111222333@s.whatsapp.net', fromMe: false },
      message: { conversation: 'Own echo ID' },
    });

    for (const msg of cases) {
      const res = await forwarder.processIncomingPrivateMessage(sock, msg);
      assert.equal(res.forwardedCount, 0);
    }
    assert.equal(sentRecords.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PrivateChatForwarder preserves original media (image, video, document, voice note ptt, sticker) and falls back safely on download error', async () => {
  const dir = makeTempDir('cuyara-pforward-media-');
  try {
    let failDownload = false;
    const { forwarder } = createForwarderSetup(dir, {
      downloadMediaFn: async () => {
        if (failDownload) throw new Error('410 Gone');
        return Buffer.from('FAKE_MEDIA_BYTES');
      },
    });
    forwarder.updateSettings({ enabled: true });
    forwarder.upsertDestination({ label: 'Owner', mode: 'OWNER', enabled: true });

    const { sock, sentRecords } = makeFakeSocket();

    // 1. Image with caption
    await forwarder.processIncomingPrivateMessage(sock, {
      key: { id: 'IMG1', remoteJid: '628123123123@s.whatsapp.net', fromMe: false },
      pushName: 'Ani',
      messageTimestamp: 1765188000,
      message: { imageMessage: { caption: 'Bukti transfer', mimetype: 'image/png' } },
    });
    assert.ok(Buffer.isBuffer(sentRecords[0].payload.image));
    assert.equal(sentRecords[0].payload.mimetype, 'image/png');
    assert.match(String(sentRecords[0].payload.caption), /\[Gambar\] Bukti transfer/);

    // 2. Document
    await forwarder.processIncomingPrivateMessage(sock, {
      key: { id: 'DOC1', remoteJid: '628123123123@s.whatsapp.net', fromMe: false },
      pushName: 'Ani',
      messageTimestamp: 1765188010,
      message: {
        documentMessage: {
          fileName: 'invoice.pdf',
          mimetype: 'application/pdf',
          caption: 'Tagihan',
        },
      },
    });
    assert.ok(Buffer.isBuffer(sentRecords[1].payload.document));
    assert.equal(sentRecords[1].payload.fileName, 'invoice.pdf');
    assert.equal(sentRecords[1].payload.mimetype, 'application/pdf');

    // 3. Voice Note (ptt: true) -> text header + ptt audio
    await forwarder.processIncomingPrivateMessage(sock, {
      key: { id: 'VN1', remoteJid: '628123123123@s.whatsapp.net', fromMe: false },
      pushName: 'Ani',
      messageTimestamp: 1765188020,
      message: {
        audioMessage: { ptt: true, mimetype: 'audio/ogg; codecs=opus' },
      },
    });
    assert.match(String(sentRecords[2].payload.text), /Voice Note/);
    assert.ok(Buffer.isBuffer(sentRecords[3].payload.audio));
    assert.equal(sentRecords[3].payload.ptt, true);

    // 4. Sticker -> text header + sticker buffer
    await forwarder.processIncomingPrivateMessage(sock, {
      key: { id: 'STK1', remoteJid: '628123123123@s.whatsapp.net', fromMe: false },
      pushName: 'Ani',
      messageTimestamp: 1765188030,
      message: {
        stickerMessage: { mimetype: 'image/webp' },
      },
    });
    assert.match(String(sentRecords[4].payload.text), /Stiker/);
    assert.ok(Buffer.isBuffer(sentRecords[5].payload.sticker));

    // 5. Fallback to text on media download failure
    failDownload = true;
    const beforeCount = sentRecords.length;
    const fallbackRes = await forwarder.processIncomingPrivateMessage(sock, {
      key: { id: 'IMG_FAIL', remoteJid: '628123123123@s.whatsapp.net', fromMe: false },
      pushName: 'Ani',
      messageTimestamp: 1765188040,
      message: { imageMessage: { caption: 'Foto rusak', mimetype: 'image/jpeg' } },
    });
    assert.equal(fallbackRes.forwardedCount, 1);
    assert.equal(sentRecords.length, beforeCount + 1);
    assert.match(String(sentRecords[beforeCount].payload.text), /gagal diunduh/);
    assert.equal(forwarder.getSnapshot().logs[0].status, 'FALLBACK_TEXT');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PrivateChatForwarder enforces loop prevention, deduplication across restarts, and per-bot isolation', async () => {
  const dirA = makeTempDir('cuyara-pf-a-');
  const dirB = makeTempDir('cuyara-pf-b-');
  try {
    const setupA = createForwarderSetup(dirA);
    const setupB = createForwarderSetup(dirB);

    setupA.forwarder.updateSettings({ enabled: true });
    setupA.forwarder.upsertDestination({
      label: 'Target Sama Dengan Pengirim',
      mode: 'NUMBER',
      targetJid: '628123450000',
      enabled: true,
    });
    setupA.forwarder.upsertDestination({
      label: 'Target Sah',
      mode: 'NUMBER',
      targetJid: '628123459999',
      enabled: true,
    });

    // Bot B remains disabled & empty (per-bot isolation)
    assert.equal(setupB.forwarder.getSnapshot().enabled, false);
    assert.equal(setupB.forwarder.getSnapshot().destinations.length, 0);

    const { sock, sentRecords } = makeFakeSocket();
    const incoming: WAMessage = {
      key: { id: 'DEDUP_MSG_1', remoteJid: '628123450000@s.whatsapp.net', fromMe: false },
      pushName: 'Riko',
      messageTimestamp: 1765188100,
      message: { conversation: 'Tes dedup & anti loop' },
    };

    const res1 = await setupA.forwarder.processIncomingPrivateMessage(sock, incoming);
    assert.equal(res1.forwardedCount, 1);
    assert.equal(sentRecords.length, 1);
    assert.equal(sentRecords[0].jid, '628123459999@s.whatsapp.net');
    const logs = setupA.forwarder.getSnapshot().logs;
    assert.ok(logs.some((l) => l.status === 'SKIPPED_LOOP'));
    assert.ok(logs.some((l) => l.status === 'DELIVERED'));

    // Duplicate message ID should not re-send, even after reloading from disk!
    const reloadedSetupA = createForwarderSetup(dirA);
    const res2 = await reloadedSetupA.forwarder.processIncomingPrivateMessage(sock, incoming);
    assert.equal(res2.forwardedCount, 0);
    assert.equal(sentRecords.length, 1);
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('PrivateChatForwarder testDestination validates reachability and sends real test confirmation', async () => {
  const dir = makeTempDir('cuyara-pf-testdest-');
  try {
    const { forwarder } = createForwarderSetup(dir);
    const snap = forwarder.upsertDestination({
      label: 'Nomor Uji',
      mode: 'NUMBER',
      targetJid: '6281999888777',
      enabled: true,
    });
    const destId = snap.destinations[0].id;

    // Fails if number not registered on WA
    const badSock = makeFakeSocket({ onWhatsAppExists: false }).sock;
    await assert.rejects(
      () => forwarder.testDestination(badSock, destId),
      /tidak terdaftar di WhatsApp/
    );

    // Succeeds when valid
    const { sock, sentRecords } = makeFakeSocket({ onWhatsAppExists: true });
    const res = await forwarder.testDestination(sock, destId);
    assert.equal(res.ok, true);
    assert.equal(res.targetJid, '6281999888777@s.whatsapp.net');
    assert.equal(sentRecords.length, 1);
    assert.match(String(sentRecords[0].payload.text), /UJI KONEKSI PENERUSAN CHAT PRIBADI/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('API routes /api/bot/private-forwarder support CRUD settings, destinations, and logs cleanly', async () => {
  const dir = makeTempDir('cuyara-pf-api-');
  let runtime: WhatsAppBotRuntime | null = null;
  let server: http.Server | null = null;
  try {
    runtime = new WhatsAppBotRuntime(dir, { botId: 'test-bot', botLabel: 'Test Bot' });
    const app = express();
    app.use('/api', createBotApiRouter(runtime));
    server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const r1 = await fetch(`${baseUrl}/bot/private-forwarder`);
    assert.equal(r1.status, 200);
    const snap1 = (await r1.json()) as { enabled: boolean; destinations: unknown[] };
    assert.equal(snap1.enabled, false);
    assert.equal(snap1.destinations.length, 0);

    const r2 = await fetch(`${baseUrl}/bot/private-forwarder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: true,
        mediaFilter: { sticker: false },
        excludedDigits: ['628111111111'],
      }),
    });
    assert.equal(r2.status, 200);
    const snap2 = (await r2.json()) as {
      enabled: boolean;
      mediaFilter: { sticker: boolean; text: boolean };
      excludedDigits: string[];
    };
    assert.equal(snap2.enabled, true);
    assert.equal(snap2.mediaFilter.sticker, false);
    assert.equal(snap2.mediaFilter.text, true);
    assert.deepEqual(snap2.excludedDigits, ['628111111111']);

    const r3 = await fetch(`${baseUrl}/bot/private-forwarder/destinations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'Owner Phone',
        mode: 'NUMBER',
        targetJid: '6289876543210',
      }),
    });
    assert.equal(r3.status, 200);
    const snap3 = (await r3.json()) as { destinations: Array<{ id: string; targetJid: string }> };
    assert.equal(snap3.destinations.length, 1);
    assert.equal(snap3.destinations[0].targetJid, '6289876543210@s.whatsapp.net');

    const destId = snap3.destinations[0].id;
    const r4 = await fetch(`${baseUrl}/bot/private-forwarder/destinations/${destId}`, {
      method: 'DELETE',
    });
    assert.equal(r4.status, 200);
    const snap4 = (await r4.json()) as { destinations: unknown[] };
    assert.equal(snap4.destinations.length, 0);
  } finally {
    if (server) server.close();
    if (runtime) await runtime.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
