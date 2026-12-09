import type {
  AutoResponderRule,
  ProcessedMediaItem,
  RuntimeLogEntry,
  ScheduledTask,
  WhatsAppAccount,
} from './types';

export interface HourlyActivityBucket {
  id: string;
  label: string;
  count: number;
  ratioPct: number;
}

export interface AccountAnalyticsRow {
  accountId: string;
  label: string;
  totalLogs24h: number;
  warnOrErrorLogs24h: number;
  boundTasks: number;
  enabledAliases: number;
  maintenanceMode: boolean;
}

export interface TopAutoResponderItem {
  id: string;
  name: string;
  pattern: string;
  matchMode: AutoResponderRule['matchMode'];
  hitCount: number;
  enabled: boolean;
}

export interface DailyAnalyticsSummary {
  windowHours: 24;
  totalEvents24h: number;
  infoCount24h: number;
  warnCount24h: number;
  errorCount24h: number;
  guardBlocksCount24h: number;
  reconnectEvents24h: number;
  totalAutoResponderHits: number;
  activeAutoResponderCount: number;
  topAutoResponderRules: TopAutoResponderItem[];
  schedulerExecutionsTotal: number;
  schedulerSuccessOrDryRun: number;
  schedulerSkippedOrFailed: number;
  schedulerSuccessRatePct: number;
  totalMediaCount: number;
  imageMediaCount: number;
  videoMediaCount: number;
  hourlyBuckets: HourlyActivityBucket[];
  busiestWindowLabel: string;
  perAccountBreakdown: AccountAnalyticsRow[];
}

const WINDOW_DEFS = [
  { id: '00_03', label: '00–03', startHour: 0, endHour: 3 },
  { id: '04_07', label: '04–07', startHour: 4, endHour: 7 },
  { id: '08_11', label: '08–11', startHour: 8, endHour: 11 },
  { id: '12_15', label: '12–15', startHour: 12, endHour: 15 },
  { id: '16_19', label: '16–19', startHour: 16, endHour: 19 },
  { id: '20_23', label: '20–23', startHour: 20, endHour: 23 },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeDailyAnalytics(input: {
  accounts: WhatsAppAccount[];
  logs: RuntimeLogEntry[];
  autoResponderRules: AutoResponderRule[];
  tasks: ScheduledTask[];
  processedMedia: ProcessedMediaItem[];
  nowMs?: number;
}): DailyAnalyticsSummary {
  const nowMs = input.nowMs ?? Date.now();
  const cutoffMs = nowMs - DAY_MS;

  const logs24h = input.logs.filter((entry) => entry.timestampMs >= cutoffMs);

  let infoCount24h = 0;
  let warnCount24h = 0;
  let errorCount24h = 0;
  let guardBlocksCount24h = 0;
  let reconnectEvents24h = 0;

  const bucketCounts = new Array<number>(WINDOW_DEFS.length).fill(0);

  for (const entry of logs24h) {
    if (entry.severity === 'INFO') infoCount24h += 1;
    else if (entry.severity === 'WARN') warnCount24h += 1;
    else if (entry.severity === 'ERROR') errorCount24h += 1;

    const msgLower = entry.message.toLowerCase();
    if (
      msgLower.includes('blocked') ||
      msgLower.includes('duplicate') ||
      msgLower.includes('rate-limited') ||
      msgLower.includes('cooldown') ||
      msgLower.includes('maintenance')
    ) {
      guardBlocksCount24h += 1;
    }
    if (msgLower.includes('reconnect') || msgLower.includes('recovery')) {
      reconnectEvents24h += 1;
    }

    const hour = new Date(entry.timestampMs).getHours();
    const bucketIndex = Math.min(WINDOW_DEFS.length - 1, Math.floor(hour / 4));
    bucketCounts[bucketIndex] += 1;
  }

  const maxBucketCount = Math.max(0, ...bucketCounts);
  const hourlyBuckets: HourlyActivityBucket[] = WINDOW_DEFS.map((def, idx) => ({
    id: def.id,
    label: def.label,
    count: bucketCounts[idx],
    ratioPct: maxBucketCount > 0 ? Math.round((bucketCounts[idx] / maxBucketCount) * 100) : 0,
  }));

  let busiestWindowLabel = 'Belum ada aktivitas';
  if (maxBucketCount > 0) {
    const peakIdx = bucketCounts.findIndex((c) => c === maxBucketCount);
    const peakDef = WINDOW_DEFS[peakIdx];
    busiestWindowLabel = `${String(peakDef.startHour).padStart(2, '0')}:00–${String(peakDef.endHour).padStart(2, '0')}:59`;
  }

  const totalAutoResponderHits = input.autoResponderRules.reduce(
    (sum, rule) => sum + (rule.hitCount || 0),
    0
  );
  const activeAutoResponderCount = input.autoResponderRules.filter((r) => r.enabled).length;
  const topAutoResponderRules: TopAutoResponderItem[] = [...input.autoResponderRules]
    .sort((a, b) => b.hitCount - a.hitCount)
    .slice(0, 5)
    .map((rule) => ({
      id: rule.id,
      name: rule.name,
      pattern: rule.pattern,
      matchMode: rule.matchMode,
      hitCount: rule.hitCount,
      enabled: rule.enabled,
    }));

  let schedulerSuccessOrDryRun = 0;
  let schedulerSkippedOrFailed = 0;
  for (const task of input.tasks) {
    for (const rec of task.history ?? []) {
      if (rec.timestampMs < cutoffMs) continue;
      if (rec.status === 'EXECUTED' || rec.status === 'DRY_RUN') {
        schedulerSuccessOrDryRun += 1;
      } else {
        schedulerSkippedOrFailed += 1;
      }
    }
  }
  const schedulerExecutionsTotal = schedulerSuccessOrDryRun + schedulerSkippedOrFailed;
  const schedulerSuccessRatePct =
    schedulerExecutionsTotal > 0
      ? Math.round((schedulerSuccessOrDryRun / schedulerExecutionsTotal) * 100)
      : 100;

  const imageMediaCount = input.processedMedia.filter((m) => m.media.kind === 'IMAGE').length;
  const videoMediaCount = input.processedMedia.filter((m) => m.media.kind === 'VIDEO').length;

  const perAccountBreakdown: AccountAnalyticsRow[] = input.accounts.map((account) => {
    const accLogs = logs24h.filter((l) => l.accountId === account.id);
    const warnOrError = accLogs.filter(
      (l) => l.severity === 'WARN' || l.severity === 'ERROR'
    ).length;
    const boundTasks = input.tasks.filter((t) => t.accountId === account.id).length;
    const enabledAliases = (account.config.commandAliases ?? []).filter((a) => a.enabled).length;
    return {
      accountId: account.id,
      label: account.label,
      totalLogs24h: accLogs.length,
      warnOrErrorLogs24h: warnOrError,
      boundTasks,
      enabledAliases,
      maintenanceMode: Boolean(account.config.maintenanceMode),
    };
  });

  return {
    windowHours: 24,
    totalEvents24h: logs24h.length,
    infoCount24h,
    warnCount24h,
    errorCount24h,
    guardBlocksCount24h,
    reconnectEvents24h,
    totalAutoResponderHits,
    activeAutoResponderCount,
    topAutoResponderRules,
    schedulerExecutionsTotal,
    schedulerSuccessOrDryRun,
    schedulerSkippedOrFailed,
    schedulerSuccessRatePct,
    totalMediaCount: input.processedMedia.length,
    imageMediaCount,
    videoMediaCount,
    hourlyBuckets,
    busiestWindowLabel,
    perAccountBreakdown,
  };
}
