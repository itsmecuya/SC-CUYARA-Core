import React, { useMemo } from 'react';
import { computeDailyAnalytics } from '../core/analytics';
import type {
  AutoResponderRule,
  ProcessedMediaItem,
  RuntimeLogEntry,
  ScheduledTask,
  WhatsAppAccount,
} from '../core/types';
import {
  BarChart3,
  Clock,
  MessageSquareReply,
  ShieldCheck,
  CalendarClock,
  Wrench,
} from 'lucide-react';

interface DailyAnalyticsPanelProps {
  accounts: WhatsAppAccount[];
  logs: RuntimeLogEntry[];
  autoResponderRules: AutoResponderRule[];
  tasks: ScheduledTask[];
  processedMedia: ProcessedMediaItem[];
  onNavigateBotControls: () => void;
  onNavigateLogs: () => void;
}

export const DailyAnalyticsPanel: React.FC<DailyAnalyticsPanelProps> = ({
  accounts,
  logs,
  autoResponderRules,
  tasks,
  processedMedia,
  onNavigateBotControls,
  onNavigateLogs,
}) => {
  const analytics = useMemo(
    () =>
      computeDailyAnalytics({
        accounts,
        logs,
        autoResponderRules,
        tasks,
        processedMedia,
      }),
    [accounts, logs, autoResponderRules, tasks, processedMedia]
  );

  const maxRuleHits = Math.max(
    1,
    ...analytics.topAutoResponderRules.map((r) => r.hitCount)
  );

  return (
    <section
      aria-label="Statistik dan Analitik Harian Bot"
      className="rounded-2xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#1E293B] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Statistik &amp; Analitik Harian (24 Jam)
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Ringkasan trafik event, hit Auto-Responder, performa Scheduler, dan deteksi jam tersibuk per akun.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 font-mono text-[#F1F5F9]">
            <Clock className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span>Puncak: {analytics.busiestWindowLabel}</span>
          </span>
          <button
            type="button"
            onClick={onNavigateLogs}
            className="text-xs font-medium text-[#10B981] hover:text-[#34D399] whitespace-nowrap"
          >
            Audit Logs
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/80 p-4 space-y-1">
          <p className="text-xs text-[#94A3B8]">Event Runtime (24j)</p>
          <p className="font-display text-2xl font-bold tabular-nums text-[#F1F5F9]">
            {analytics.totalEvents24h}
          </p>
          <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
            <span className="text-[#34D399]">{analytics.infoCount24h} INFO</span> ·{' '}
            <span className="text-[#FBBF24]">{analytics.warnCount24h} WARN</span> ·{' '}
            <span className="text-[#FB7185]">{analytics.errorCount24h} ERR</span>
          </p>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/80 p-4 space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Trigger Auto-Responder</p>
            <MessageSquareReply className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[#F1F5F9]">
            {analytics.totalAutoResponderHits}
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            {analytics.activeAutoResponderCount} aturan aktif tanpa AI
          </p>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/80 p-4 space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Rasio Eksekusi Scheduler</p>
            <CalendarClock className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[#34D399]">
            {analytics.schedulerSuccessRatePct}%
          </p>
          <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
            {analytics.schedulerSuccessOrDryRun} jalan · {analytics.schedulerSkippedOrFailed} skip/fail
          </p>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/80 p-4 space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Guard Blokir &amp; Media</p>
            <ShieldCheck className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[#F1F5F9]">
            {analytics.guardBlocksCount24h}
          </p>
          <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
            {analytics.reconnectEvents24h} recovery · {analytics.imageMediaCount} img /{' '}
            {analytics.videoMediaCount} vid
          </p>
        </div>
      </div>

      {/* Charts & Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 24h Distribution Chart */}
        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#F1F5F9]">
                Distribusi Aktivitas per 4 Jam
              </h4>
              <p className="text-[11px] text-[#94A3B8]">
                Gunakan untuk menyelaraskan Quiet Hours dan batas anti-ban
              </p>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2.5 items-end h-36 pt-3">
            {analytics.hourlyBuckets.map((bucket) => {
              const barHeight = bucket.count > 0 ? Math.max(14, bucket.ratioPct) : 6;
              return (
                <div
                  key={bucket.id}
                  className="flex flex-col items-center justify-end gap-1.5 h-full"
                >
                  <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                    {bucket.count}
                  </span>
                  <div className="w-full flex-1 flex items-end rounded-md bg-[#0E1523] p-1 border border-[#1E293B]/70">
                    <div
                      style={{ height: `${barHeight}%` }}
                      className={`w-full rounded-sm transition-all duration-300 ${
                        bucket.count > 0
                          ? 'bg-gradient-to-t from-[#10B981] to-[#22D3EE]'
                          : 'bg-[#1E293B]/50'
                      }`}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Auto-Responder + Per-Account Health */}
        <div className="rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#1E293B] pb-2.5">
            <h4 className="text-sm font-semibold text-[#F1F5F9]">
              Performa Akun, Maintenance &amp; Top Auto-Responder
            </h4>
            <button
              type="button"
              onClick={onNavigateBotControls}
              className="text-xs font-medium text-[#10B981] hover:text-[#34D399]"
            >
              Atur Bot Controls
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Account Summary */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Ringkasan Per Akun
              </p>
              {analytics.perAccountBreakdown.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">Belum ada akun.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.perAccountBreakdown.map((acc) => (
                    <div
                      key={acc.accountId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium text-[#F1F5F9]">{acc.label}</span>
                          {acc.maintenanceMode && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#FBBF24]/40 bg-[#FBBF24]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#FBBF24]">
                              <Wrench className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>MAINT</span>
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                          {acc.boundTasks} jadwal · {acc.enabledAliases} alias
                        </p>
                      </div>
                      <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                        <span className="text-[#F1F5F9]">{acc.totalLogs24h} ev</span>
                        {acc.warnOrErrorLogs24h > 0 && (
                          <span className="ml-1.5 text-[#FBBF24]">
                            ({acc.warnOrErrorLogs24h} warn)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Auto-Responder Rules */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Top Aturan Auto-Responder
              </p>
              {analytics.topAutoResponderRules.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">Belum ada aturan auto-responder.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.topAutoResponderRules.map((rule) => {
                    const widthPct =
                      rule.hitCount > 0 ? Math.max(8, Math.round((rule.hitCount / maxRuleHits) * 100)) : 0;
                    return (
                      <div
                        key={rule.id}
                        className="rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-[#F1F5F9]">{rule.name}</span>
                          <span className="font-mono text-[11px] font-semibold text-[#22D3EE] tabular-nums shrink-0">
                            {rule.hitCount} hit
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#070B12]">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-[#10B981]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
