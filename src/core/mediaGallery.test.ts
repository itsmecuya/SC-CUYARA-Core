import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectMediaGalleryItems,
  createProcessedMediaItem,
  filterMediaGalleryItems,
  prepareMediaResend,
} from './mediaGallery';
import type {
  AutoResponderRule,
  BroadcastTemplate,
  MediaAttachment,
  ScheduledTask,
  WhatsAppAccount,
} from './types';
import { DEFAULT_ACCOUNT_CONFIG } from './runtimeManager';

const sampleImage: MediaAttachment = {
  kind: 'IMAGE',
  fileName: 'promo-banner.png',
  mimeType: 'image/png',
  sizeBytes: 24576,
  sourceUrl: 'data:image/png;base64,iVBORw0KGgo=',
};

const sampleVideo: MediaAttachment = {
  kind: 'VIDEO',
  fileName: 'tutorial-bot.mp4',
  mimeType: 'video/mp4',
  sizeBytes: 1048576,
  sourceUrl: 'https://example.com/tutorial-bot.mp4',
};

const sampleAccount: WhatsAppAccount = {
  id: 'acc_primary',
  label: 'Primary Bot',
  phoneNumberHint: '+6281200000001',
  state: 'V2_SOURCE_PENDING',
  requiresQrPairing: false,
  qrPayload: null,
  pairingCode: null,
  isPendingV2Source: true,
  activeSocketId: 'sock_1',
  sessionPresent: true,
  reconnectAttempts: 0,
  lastError: null,
  lastHealthCheckMs: null,
  config: DEFAULT_ACCOUNT_CONFIG,
  storagePaths: {
    rootDir: '/accounts/acc_primary',
    authDir: '/accounts/acc_primary/auth',
    sessionDir: '/accounts/acc_primary/session',
    dbDir: '/accounts/acc_primary/db',
    configDir: '/accounts/acc_primary/config',
    cacheDir: '/accounts/acc_primary/cache',
    logsDir: '/accounts/acc_primary/logs',
  },
  bootCount: 1,
};

test('collectMediaGalleryItems aggregates explicit history and configured attachments without duplicates', () => {
  const explicitEvent = createProcessedMediaItem({
    id: 'media_1',
    media: sampleImage,
    source: 'AUTO_RESPONDER',
    sourceLabel: 'Katalog Produk',
    accountId: 'acc_primary',
    targetJid: '6281299990000@s.whatsapp.net',
    caption: 'Berikut banner promo terbaru',
    processedAtMs: 5000,
  });

  const autoRules: AutoResponderRule[] = [
    {
      id: 'ar_1',
      name: 'Katalog Produk',
      accountId: 'acc_primary',
      matchMode: 'CONTAINS',
      pattern: 'katalog',
      caseSensitive: false,
      replyText: 'Berikut banner promo terbaru',
      media: sampleImage, // already recorded in explicitEvent
      cooldownSeconds: 10,
      ignoreGroups: true,
      enabled: true,
      hitCount: 1,
      lastTriggeredAtMs: 5000,
    },
    {
      id: 'ar_2',
      name: 'Video Tutorial',
      accountId: 'ALL',
      matchMode: 'EXACT',
      pattern: 'tutorial',
      caseSensitive: false,
      replyText: 'Tonton video ini',
      media: sampleVideo,
      cooldownSeconds: 15,
      ignoreGroups: false,
      enabled: true,
      hitCount: 0,
      lastTriggeredAtMs: null,
    },
  ];

  const templates: BroadcastTemplate[] = [
    {
      id: 'tpl_1',
      name: 'Weekend Blast',
      messageText: 'Promo!',
      media: sampleImage,
      createdAtMs: 3000,
    },
  ];

  const tasks: ScheduledTask[] = [
    {
      id: 'task_1',
      title: 'Morning Digest',
      accountId: 'acc_primary',
      targetJid: '1203630000001@g.us',
      messagePayload: 'Pagi!',
      media: sampleVideo,
      intervalMinutes: 60,
      enabled: true,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      lastExecutedAtMs: 2000,
      lastResultNote: null,
      history: [],
    },
  ];

  const collected = collectMediaGalleryItems({
    processedMedia: [explicitEvent],
    autoResponderRules: autoRules,
    broadcastTemplates: templates,
    tasks,
  });

  assert.equal(collected.length, 4);
  assert.equal(collected[0].id, 'media_1');
  assert.ok(collected.some((i) => i.id === 'cfg_ar_ar_2'));
  assert.ok(collected.some((i) => i.id === 'cfg_bc_tpl_1'));
  assert.ok(collected.some((i) => i.id === 'cfg_task_task_1'));
  // Ensure ar_1 wasn't duplicated because explicitEvent matched source + label + fileName
  assert.equal(collected.some((i) => i.id === 'cfg_ar_ar_1'), false);
});

test('filterMediaGalleryItems filters by kind, source, and search query', () => {
  const items = [
    createProcessedMediaItem({
      id: '1',
      media: sampleImage,
      source: 'BROADCAST',
      sourceLabel: 'Promo Banner',
      accountId: 'acc_primary',
      targetJid: '628111@s.whatsapp.net',
      caption: 'Diskon 50%',
      processedAtMs: 1000,
    }),
    createProcessedMediaItem({
      id: '2',
      media: sampleVideo,
      source: 'SCHEDULER',
      sourceLabel: 'Daily Video',
      accountId: 'acc_primary',
      targetJid: '120363999@g.us',
      caption: 'Panduan penggunaan',
      processedAtMs: 2000,
    }),
  ];

  assert.equal(
    filterMediaGalleryItems(items, { kind: 'IMAGE', source: 'ALL', query: '' }).length,
    1
  );
  assert.equal(
    filterMediaGalleryItems(items, { kind: 'ALL', source: 'SCHEDULER', query: '' }).length,
    1
  );
  assert.equal(
    filterMediaGalleryItems(items, { kind: 'ALL', source: 'ALL', query: 'diskon' }).length,
    1
  );
  assert.equal(
    filterMediaGalleryItems(items, { kind: 'VIDEO', source: 'BROADCAST', query: '' }).length,
    0
  );
});

test('prepareMediaResend validates JID, preserves V2 pending dry-run boundary, and creates RESEND entry', () => {
  const baseItem = createProcessedMediaItem({
    id: 'orig_1',
    media: sampleImage,
    source: 'MANUAL',
    sourceLabel: 'Upload',
    accountId: 'acc_primary',
    caption: 'Initial caption',
    processedAtMs: 1000,
  });

  assert.throws(() =>
    prepareMediaResend({
      item: baseItem,
      account: sampleAccount,
      targetJid: '   ',
    })
  );

  const dryRunResult = prepareMediaResend({
    item: baseItem,
    account: sampleAccount,
    targetJid: '+62 812-3456-7890',
    caption: 'Updated resend caption',
    nowMs: 9000,
  });

  assert.equal(dryRunResult.dryRun, true);
  assert.equal(dryRunResult.logSeverity, 'WARN');
  assert.equal(dryRunResult.newEntry.source, 'RESEND');
  assert.equal(dryRunResult.newEntry.targetJid, '6281234567890@s.whatsapp.net');
  assert.equal(dryRunResult.newEntry.caption, 'Updated resend caption');
  assert.match(dryRunResult.logMessage, /TEST DOUBLE/);

  const liveResult = prepareMediaResend({
    item: baseItem,
    account: { ...sampleAccount, isPendingV2Source: false },
    targetJid: '1203630000001@g.us',
    nowMs: 9500,
  });
  assert.equal(liveResult.dryRun, false);
  assert.equal(liveResult.logSeverity, 'INFO');
  assert.equal(liveResult.newEntry.targetJid, '1203630000001@g.us');
});
