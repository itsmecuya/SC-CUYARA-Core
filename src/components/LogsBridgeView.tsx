import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotLogCategory,
  BotLogEntry,
  BotLogSeverity,
  BotRuntimeInfo,
} from '../core/autoReadStoryTypes';
import type { MockAutoReadStoryBridge } from '../core/botBridge';
import type { BackendReliabilitySnapshot } from '../core/backendReliability';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  Trash2,
  Download,
  FlaskConical,
  Wifi,
  Eye,
  PhoneOff,
  UserX,
  ScanEye,
  Lock,
  Terminal,
  Pause,
  Play,
  ArrowDown,
  Search,
  Bot,
  Activity,
  RefreshCw,
} from 'lucide-react';

interface LogsBridgeViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  logs: BotLogEntry[];
  wsConnected?: boolean;
  reliabilitySnap?: BackendReliabilitySnapshot | null;
  onRetryBackend?: () => Promise<void>;
  mockController: MockAutoReadStoryBridge | null;
  onClearLogs: () => void;
  onRefreshState: () => Promise<void>;
}

export const ALL_BOT_LOG_CATEGORIES: readonly BotLogCategory[] = [
  'CONNECTION',
  'STORY',
  'CALL',
  'GROUP',
  'VIEW_ONCE',
  'ANTI_DELETE',
  'ANTI_EDIT',
  'PRIORITY',
  'STICKER',
  'PLUGIN',
  'COMMAND',
  'POST_STORY',
  'CONTACTS',
  'AUTOMATION',
  'SCHEDULER',
  'QR_PDF',
  'WEBHOOK',
  'SECURITY',
  'BACKUP',
  'AI',
  'STORE',
  'PAYMENT',
  'NEWSLETTER',
  'SYSTEM',
] as const;

const LOG_CATEGORY_FILTERS: Array<'ALL' | BotLogCategory> = [
  'ALL',
  ...ALL_BOT_LOG_CATEGORIES,
];

const SEVERITY_FILTERS: Array<'ALL' | BotLogSeverity> = [
  'ALL',
  'INFO',
  'SUCCESS',
  'WARN',
  'ERROR',
];

function formatTerminalTime(timestampMs: number): string {
  return formatIndonesianTimeOnly(timestampMs);
}

function getSeverityTextColor(severity: BotLogSeverity): string {
  switch (severity) {
    case 'SUCCESS':
      return 'text-[#35C98A]';
    case 'WARN':
      return 'text-[#F0B44D]';
    case 'ERROR':
      return 'text-[#F06476]';
    case 'INFO':
    default:
      return 'text-[#38BDF8]';
  }
}

function getSeverityFilterClass(sev: 'ALL' | BotLogSeverity, active: boolean): string {
  if (!active) {
    return 'text-[#AAA1AC] hover:text-[#F6F2F6]';
  }
  switch (sev) {
    case 'INFO':
      return 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/50';
    case 'SUCCESS':
      return 'bg-[#35C98A]/20 text-[#35C98A] border border-[#35C98A]/50';
    case 'WARN':
      return 'bg-[#F0B44D]/20 text-[#F0B44D] border border-[#F0B44D]/50';
    case 'ERROR':
      return 'bg-[#F06476]/20 text-[#F06476] border border-[#F06476]/50';
    case 'ALL':
    default:
      return 'bg-[#E92E9A] text-[#F6F2F6]';
  }
}

export const LogsBridgeView: React.FC<LogsBridgeViewProps> = ({
  info,
  config,
  logs,
  wsConnected = false,
  reliabilitySnap = null,
  onRetryBackend,
  mockController,
  onClearLogs,
  onRefreshState,
}) => {
  const lang = config.language;
  const [severityFilter, setSeverityFilter] = useState<'ALL' | BotLogSeverity>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BotLogCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [probingBackend, setProbingBackend] = useState(false);

  const terminalRef = useRef<HTMLDivElement | null>(null);

  const activeBotName = info.botLabel?.trim() || info.botId?.trim() || 'Bot Utama';
  const activeBotId = info.botId?.trim() || 'default';

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (severityFilter !== 'ALL' && entry.severity !== severityFilter) return false;
      if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
      if (query) {
        const hay = `${entry.category} ${entry.severity} ${entry.message}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [logs, severityFilter, categoryFilter, searchQuery]);

  // Backend & state store newest-first; terminal renders oldest -> newest (tail -f).
  const chronologicalLogs = useMemo(() => {
    if (filteredLogs.length <= 1) return filteredLogs;
    return [...filteredLogs].sort((a, b) => a.timestampMs - b.timestampMs);
  }, [filteredLogs]);

  const scrollToBottom = () => {
    const el = terminalRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  };

  useEffect(() => {
    if (autoScroll && !userScrolledUp) {
      scrollToBottom();
    }
  }, [chronologicalLogs, autoScroll, userScrolledUp]);

  const handleTerminalScroll = () => {
    const el = terminalRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 36;
    if (nearBottom && userScrolledUp) {
      setUserScrolledUp(false);
    } else if (!nearBottom && !userScrolledUp) {
      setUserScrolledUp(true);
    }
  };

  const handleToggleAutoScroll = () => {
    setAutoScroll((prev) => {
      const next = !prev;
      if (next) {
        setUserScrolledUp(false);
        requestAnimationFrame(() => scrollToBottom());
      }
      return next;
    });
  };

  const handleJumpToLatest = () => {
    setUserScrolledUp(false);
    setAutoScroll(true);
    scrollToBottom();
  };

  const handleExportLogs = () => {
    const content = chronologicalLogs
      .map(
        (l) =>
          `[${formatIndonesianDateTime(l.timestampMs)}] [${l.category}] [${l.severity}] ${l.message}`
      )
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeBotSlug = activeBotId.replace(/[^a-z0-9_-]/gi, '_');
    a.href = url;
    a.download = `cuyara-${safeBotSlug}-running-bot-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLiveStreaming = !info.isMock && wsConnected;
  const isSocketReconnecting =
    !info.isMock &&
    !wsConnected &&
    (info.connectionState === 'RECONNECTING' || info.connectionState === 'CONNECTING');

  const connectionTone =
    info.connectionState === 'CONNECTED'
      ? 'text-[#35C98A] border-[#35C98A]/40 bg-[#35C98A]/10'
      : info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT'
      ? 'text-[#F06476] border-[#F06476]/40 bg-[#F06476]/10'
      : info.connectionState === 'RECONNECTING' ||
        info.connectionState === 'CONNECTING' ||
        info.connectionState === 'QR_REQUIRED' ||
        info.connectionState === 'PAIRING_CODE_REQUIRED'
      ? 'text-[#F0B44D] border-[#F0B44D]/40 bg-[#F0B44D]/10'
      : 'text-[#AAA1AC] border-[#302833] bg-[#0B0A0D]';

  const handleProbeAndRecover = async () => {
    if (!onRetryBackend || probingBackend) return;
    setProbingBackend(true);
    try {
      await onRetryBackend();
    } finally {
      setProbingBackend(false);
    }
  };

  const reliabilityBadgeTone =
    reliabilitySnap?.lifecycleState === 'READY'
      ? 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
      : reliabilitySnap?.lifecycleState === 'STARTING' ||
          reliabilitySnap?.lifecycleState === 'RESTARTING'
        ? 'border-[#F0B44D]/45 bg-[#F0B44D]/10 text-[#F0B44D]'
        : 'border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]';

  return (
    <div className="space-y-4">
      {/* Safe Backend Connection Diagnostics Card (no secrets logged) */}
      {!info.isMock && reliabilitySnap && (
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Diagnostik Koneksi Backend' : 'Backend Connection Diagnostics'}
              </h2>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${reliabilityBadgeTone}`}
              >
                {reliabilitySnap.lifecycleState}
              </span>
            </div>
            {onRetryBackend && (
              <button
                type="button"
                disabled={probingBackend}
                onClick={() => void handleProbeAndRecover()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1 font-mono text-[11px] font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 text-[#E92E9A] ${probingBackend ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {probingBackend
                    ? lang === 'id'
                      ? 'Memeriksa...'
                      : 'Checking...'
                    : lang === 'id'
                      ? 'Uji & Pulihkan Koneksi'
                      : 'Probe & Recover'}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]">
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Readiness</p>
              <p className="font-semibold text-[#F6F2F6]">
                {reliabilitySnap.ready ? 'READY' : 'WAITING'} ·{' '}
                {wsConnected ? 'WS LIVE' : 'WS IDLE'}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Startup Duration</p>
              <p className="font-semibold text-[#F6F2F6]">
                {typeof reliabilitySnap.startupDurationMs === 'number'
                  ? `${reliabilitySnap.startupDurationMs} ms`
                  : '-'}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Health Latency</p>
              <p className="font-semibold text-[#F6F2F6]">
                {typeof reliabilitySnap.lastHealthLatencyMs === 'number'
                  ? `${reliabilitySnap.lastHealthLatencyMs} ms`
                  : '-'}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Restarts / Recovery</p>
              <p className="font-semibold text-[#F6F2F6]">
                {reliabilitySnap.restartCount}x
                {reliabilitySnap.lastRecoveredAtMs
                  ? ` · ${formatTerminalTime(reliabilitySnap.lastRecoveredAtMs)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[11px]">
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">WA Reconnect Recovery</p>
              <p className="font-semibold text-[#F6F2F6]">
                {info.reconnectRecoveryStatus ?? 'IDLE'} · {info.reconnectAttempts}/
                {info.maxReconnectAttempts ?? 12}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Handler Latency</p>
              <p className="font-semibold text-[#F6F2F6]">
                avg {info.latencySummary?.avgLatencyMs ?? 0}ms · slow{' '}
                {info.latencySummary?.slowHandlersCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-2">
              <p className="text-[10px] text-[#AAA1AC]">Last Reconnect Reason</p>
              <p className="font-semibold text-[#F6F2F6] truncate" title={info.lastReconnectReason ?? undefined}>
                {info.lastReconnectReason || '-'}
              </p>
            </div>
          </div>

          {reliabilitySnap.lastError && (
            <div className="rounded-lg border border-[#F06476]/35 bg-[#09090B] px-3 py-2 font-mono text-[11px] space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[#F06476]">
                <span className="font-semibold">[{reliabilitySnap.lastError.domain}]</span>
                <span>{reliabilitySnap.lastError.category}</span>
                {reliabilitySnap.lastError.httpStatus !== null && (
                  <span>HTTP {reliabilitySnap.lastError.httpStatus}</span>
                )}
                <span className="text-[#AAA1AC]">{reliabilitySnap.lastError.localTime}</span>
                <span className="text-[#AAA1AC]">id:{reliabilitySnap.lastError.correlationId}</span>
              </div>
              <p className="text-[#F6F2F6] break-words">
                {reliabilitySnap.lastError.endpoint}: {reliabilitySnap.lastError.message}
              </p>
            </div>
          )}
        </section>
      )}
      {/* Explicit Mock Adapter Simulator (Preview-Only Testing Tool) */}
      {info.isMock && mockController && (
        <section className="rounded-xl border border-[#F0B44D]/40 bg-[#141217] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#302833] pb-3">
            <div className="flex items-start gap-2.5">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#F0B44D]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm sm:text-base font-semibold text-[#F6F2F6]">
                  {lang === 'id'
                    ? 'Simulator Event Mock Adapter (Khusus Preview UI)'
                    : 'Mock Adapter Event Simulator (UI Preview Only)'}
                </h2>
                <p className="text-xs text-[#AAA1AC]">
                  {lang === 'id'
                    ? 'Uji alur UI tanpa koneksi WhatsApp nyata. Setiap event tetap ditandai [MOCK] dan mematuhi toggle fitur Anda.'
                    : 'Test UI workflows without a live WhatsApp socket. All triggered events stay clearly labeled [MOCK] and obey your active feature flags.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => {
                mockController.simulateMockHandshake();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#35C98A] hover:border-[#35C98A]/60"
            >
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Handshake</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockIncomingStory();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#F44BAA] hover:border-[#E92E9A]/60"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Story Masuk</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockIncomingCall();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#F0B44D] hover:border-[#F0B44D]/60"
            >
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Panggilan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockGroupStoryTag();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#F06476] hover:border-[#F06476]/60"
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Tag Story Grup</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockViewOnce();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60"
            >
              <ScanEye className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
              <span>Simulasi View Once</span>
            </button>
          </div>
        </section>
      )}

      {/* Termux / Linux Terminal Container */}
      <section className="overflow-hidden rounded-xl border border-[#232028] bg-[#050507] shadow-2xl">
        {/* Terminal Top Window Header */}
        <div className="flex flex-col gap-3 border-b border-[#1E1B24] bg-[#0C0B0F] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#35C98A]" aria-hidden="true" />
              <h2 className="font-mono text-sm font-semibold text-[#F6F2F6] tracking-tight">
                cuyara@{activeBotId}:~# tail -f runtime.log
              </h2>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded border border-[#2B2632] bg-[#131118] px-2 py-0.5 font-mono text-[11px] text-[#F6F2F6]">
              <Bot className="h-3 w-3 text-[#E92E9A]" aria-hidden="true" />
              <span className="truncate max-w-[180px] sm:max-w-[260px]">{activeBotName}</span>
            </span>

            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${connectionTone}`}
            >
              {info.connectionState}
            </span>

            {isLiveStreaming ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#35C98A]/45 bg-[#35C98A]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#35C98A]">
                <span className="h-2 w-2 rounded-full bg-[#35C98A] animate-pulse" />
                <span>LIVE</span>
              </span>
            ) : info.isMock ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#F0B44D]/45 bg-[#F0B44D]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F0B44D]">
                <span className="h-2 w-2 rounded-full bg-[#F0B44D]" />
                <span>MOCK PREVIEW</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#F06476]/45 bg-[#F06476]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F06476]">
                <span className="h-2 w-2 rounded-full bg-[#F06476]" />
                <span>{isSocketReconnecting ? 'STREAM RECONNECTING' : 'STREAM OFFLINE'}</span>
              </span>
            )}
          </div>

          {/* Terminal Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAutoScroll}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                autoScroll && !userScrolledUp
                  ? 'border-[#35C98A]/50 bg-[#35C98A]/10 text-[#35C98A]'
                  : 'border-[#F0B44D]/50 bg-[#F0B44D]/10 text-[#F0B44D]'
              }`}
              title={
                lang === 'id'
                  ? 'Jeda atau lanjutkan auto-scroll tail -f'
                  : 'Pause or resume tail -f auto-scroll'
              }
            >
              {autoScroll && !userScrolledUp ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  <span>Auto-Scroll: ON</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Auto-Scroll: PAUSED</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportLogs}
              disabled={chronologicalLogs.length === 0}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#2B2632] bg-[#131118] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F6F2F6] hover:border-[#38BDF8]/60 disabled:opacity-45"
            >
              <Download className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
              <span>Export .txt</span>
            </button>

            <button
              type="button"
              onClick={onClearLogs}
              disabled={logs.length === 0}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#2B2632] bg-[#131118] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F06476] hover:border-[#F06476]/60 disabled:opacity-45"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>{lang === 'id' ? 'Clear' : 'Clear'}</span>
            </button>
          </div>
        </div>

        {/* Terminal Filter Toolbar */}
        <div className="flex flex-col gap-2.5 border-b border-[#1A1720] bg-[#08070B] px-4 py-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded border border-[#24202B] bg-[#000000] p-0.5 font-mono text-[11px]">
              {SEVERITY_FILTERS.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded px-2 py-1 font-semibold transition-colors ${getSeverityFilterClass(
                    sev,
                    severityFilter === sev
                  )}`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by log category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | BotLogCategory)}
              className="min-h-[30px] rounded border border-[#24202B] bg-[#000000] px-2.5 py-1 font-mono text-[11px] text-[#F6F2F6] focus:border-[#38BDF8] focus:outline-none"
            >
              {LOG_CATEGORY_FILTERS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL'
                    ? lang === 'id'
                      ? `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})`
                      : `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})`
                    : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#7A7485]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'id' ? 'grep log runtime...' : 'grep runtime logs...'}
                aria-label={lang === 'id' ? 'Cari log' : 'Search logs'}
                className="w-full rounded border border-[#24202B] bg-[#000000] py-1 pl-7 pr-2.5 font-mono text-[11px] text-[#F6F2F6] placeholder-[#6E6877] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <span className="shrink-0 font-mono text-[11px] text-[#8B8594] tabular-nums">
              {chronologicalLogs.length}/{logs.length}
            </span>
          </div>
        </div>

        {/* Pure Black Monospace Terminal Output */}
        <div className="relative bg-[#000000]">
          <div
            ref={terminalRef}
            onScroll={handleTerminalScroll}
            className="h-[58vh] min-h-[340px] max-h-[680px] overflow-y-auto px-3 py-3 sm:px-4 font-mono text-[12px] leading-[1.6] text-[#E6E1EA] selection:bg-[#38BDF8]/30"
          >
            {chronologicalLogs.length === 0 ? (
              <div className="py-10 text-center font-mono text-xs text-[#7A7485]">
                {logs.length === 0
                  ? lang === 'id'
                    ? '[--:--:--] [SYSTEM] [INFO] Menunggu output runtime bot...'
                    : '[--:--:--] [SYSTEM] [INFO] Waiting for bot runtime output...'
                  : lang === 'id'
                  ? '[FILTER] Tidak ada baris log yang cocok dengan filter aktif.'
                  : '[FILTER] No log lines match the active filter.'}
              </div>
            ) : (
              <div className="space-y-0.5">
                {chronologicalLogs.map((entry) => {
                  const sevColor = getSeverityTextColor(entry.severity);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start gap-x-1.5 rounded px-1 py-0.5 hover:bg-[#0D0C12] break-words"
                    >
                      <span className="shrink-0 text-[#7A7485] tabular-nums">
                        [{formatTerminalTime(entry.timestampMs)}]
                      </span>
                      <span className="shrink-0 text-[#B4ABC0]">[{entry.category}]</span>
                      <span className={`shrink-0 font-semibold ${sevColor}`}>
                        [{entry.severity}]
                      </span>
                      <span className="min-w-0 flex-1 text-[#F6F2F6] whitespace-pre-wrap break-words">
                        {entry.message}
                      </span>
                    </div>
                  );
                })}
                <div className="pt-1 font-mono text-[11px] text-[#554F5E] select-none">
                  <span className="text-[#35C98A]">$</span>{' '}
                  <span className={isLiveStreaming ? 'animate-pulse text-[#8B8594]' : ''}>
                    {isLiveStreaming ? '█' : '_'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Floating Jump-to-Latest Button when User Scrolls Up or Auto-Scroll is Paused */}
          {(!autoScroll || userScrolledUp) && chronologicalLogs.length > 0 && (
            <button
              type="button"
              onClick={handleJumpToLatest}
              className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/60 bg-[#0A0A0E]/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#38BDF8] shadow-lg backdrop-blur hover:bg-[#131520]"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Ke Baris Terbaru' : 'Jump to Latest'}</span>
            </button>
          )}
        </div>

        {/* Terminal Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A1720] bg-[#08070B] px-4 py-2 font-mono text-[11px] text-[#8B8594]">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-[#35C98A]" aria-hidden="true" />
            <span>
              {lang === 'id'
                ? 'Output disanitasi otomatis (auth credentials, key, token, dan digit sensitif disensor).'
                : 'Output auto-sanitized (auth credentials, keys, tokens, and sensitive digits redacted).'}
            </span>
          </div>
          {info.lastError && (
            <span className="text-[#F06476] truncate max-w-full sm:max-w-md">
              lastError: {info.lastError}
            </span>
          )}
        </div>
      </section>
    </div>
  );
};
