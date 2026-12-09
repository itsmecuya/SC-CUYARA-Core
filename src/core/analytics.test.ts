import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDailyAnalytics } from './analytics';
import { DEFAULT_ACCOUNT_CONFIG } from './runtimeManager';
import type {
  AutoResponderRule,
  ProcessedMediaItem,
  RuntimeLogEntry,
  ScheduledTask,
  WhatsAppAccount,
} from './types';

function makeAccount(id: string, label: string, maintenanceMode = false): WhatsAppAccount {
  return {
    id,
    label,
    phoneNumberHint: '+628120000001',
    state: 'V2_SOURCE_PENDING',
    requiresQrPairing: false,
    qrPayload: null,
    pairingCode: null,
    isPendingV2Source: true,
    activeSocketId: null,
    sessionPresent: true,
    reconnectAttempts: 0,
    lastError: null,
    lastHealthCheckMs: null,
    config: {
      ...DEFAULT_ACCOUNT_CONFIG,
      maintenanceMode,
      commandAliases: [{ id: 'a1', alias: 'm', targetCommand: 'menu', enabled: true }],
    },
    storagePaths: {
      rootDir: `/accounts/${id}`,
      authDir: `/accounts/${id}/auth`,
      sessionDir: `/accounts/${id}/session`,
      dbDir: `/accounts/${id}/db`,
      configDir: `/accounts/${id}/config`,
      cacheDir: `/accounts/${id}/cache`,
      logsDir: `/accounts/${id}/logs`,
    },
    bootCount: 1,
  };
}

test('computeDailyAnalytics aggregates 24h logs, busiest window, auto-responder hits, scheduler rate, and per-account stats', () => {
  const now = new Date('2026-12-04T14:30:00Z').getTime();
  const h14 = new Date('2026-12-04T14:15:00').getTime();
  const h09 = new Date('2026-12-04T09:10:00').getTime();
  const stale = now - 30 * 60 * 60 * 1000; // older than 24h

  const accounts = [
    makeAccount('acc_1', 'Primary Ops', true),
    makeAccount('acc_2', 'Support Desk', false),
  ];

  const logs: RuntimeLogEntry[] = [
    { id: 'l1', timestampMs: h14, accountId: 'acc_1', severity: 'INFO', message: 'Message processed' },
    { id: 'l2', timestampMs: h14 + 1000, accountId: 'acc_1', severity: 'WARN', message: 'Blocked by Maintenance Mode' },
    { id: 'l3', timestampMs: h09, accountId: 'acc_2', severity: 'ERROR', message: 'Auto-reconnect error' },
    { id: 'l4', timestampMs: stale, accountId: 'acc_1', severity: 'INFO', message: 'Old stale log' },
  ];

  const autoResponderRules: AutoResponderRule[] = [
    {
      id: 'ar_1',
      name: 'Harga Paket',
      accountId: 'ALL',
      matchMode: 'CONTAINS',
      pattern: 'harga',
      caseSensitive: false,
      replyText: 'Cek harga',
      cooldownSeconds: 10,
      ignoreGroups: false,
      enabled: true,
      hitCount: 12,
      lastTriggeredAtMs: h14,
    },
    {
      id: 'ar_2',
      name: 'Jam Buka',
      accountId: 'ALL',
      matchMode: 'EXACT',
      pattern: 'jam',
      caseSensitive: false,
      replyText: '08-21',
      cooldownSeconds: 10,
      ignoreGroups: true,
      enabled: false,
      hitCount: 4,
      lastTriggeredAtMs: h09,
    },
  ];

  const tasks: ScheduledTask[] = [
    {
      id: 't1',
      title: 'Digest',
      accountId: 'acc_1',
      targetJid: '123@g.us',
      messagePayload: 'Hello',
      intervalMinutes: 60,
      enabled: true,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      lastExecutedAtMs: h14,
      lastResultNote: 'OK',
      history: [
        { id: 'h1', timestampMs: h14, status: 'DRY_RUN', note: 'Dry run' },
        { id: 'h2', timestampMs: h09, status: 'SKIPPED', note: 'Quiet hours' },
      ],
    },
  ];

  const processedMedia: ProcessedMediaItem[] = [
    {
      id: 'pm1',
      media: { kind: 'IMAGE', fileName: 'pic.png', mimeType: 'image/png', sizeBytes: 100, sourceUrl: 'data:image/png;base64,a' },
      source: 'MANUAL',
      sourceLabel: 'Upload',
      accountId: 'acc_1',
      targetJid: '',
      caption: '',
      processedAtMs: h14,
    },
  ];

  const summary = computeDailyAnalytics({
    accounts,
    logs,
    autoResponderRules,
    tasks,
    processedMedia,
    nowMs: now,
  });

  assert.equal(summary.totalEvents24h, 3);
  assert.equal(summary.infoCount24h, 1);
  assert.equal(summary.warnCount24h, 1);
  assert.equal(summary.errorCount24h, 1);
  assert.equal(summary.guardBlocksCount24h, 1);
  assert.equal(summary.reconnectEvents24h, 1);
  assert.equal(summary.totalAutoResponderHits, 16);
  assert.equal(summary.activeAutoResponderCount, 1);
  assert.equal(summary.topAutoResponderRules[0].id, 'ar_1');
  assert.equal(summary.schedulerExecutionsTotal, 2);
  assert.equal(summary.schedulerSuccessOrDryRun, 1);
  assert.equal(summary.schedulerSkippedOrFailed, 1);
  assert.equal(summary.schedulerSuccessRatePct, 50);
  assert.equal(summary.totalMediaCount, 1);
  assert.equal(summary.imageMediaCount, 1);
  assert.equal(summary.videoMediaCount, 0);
  assert.equal(summary.perAccountBreakdown[0].maintenanceMode, true);
  assert.equal(summary.perAccountBreakdown[0].totalLogs24h, 2);
  assert.equal(summary.perAccountBreakdown[0].warnOrErrorLogs24h, 1);
  assert.equal(summary.perAccountBreakdown[0].enabledAliases, 1);
  assert.equal(summary.perAccountBreakdown[1].totalLogs24h, 1);
});
