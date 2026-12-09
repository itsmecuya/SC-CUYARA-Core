import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  AutoReadStoryConfig,
  BotLogEntry,
  BotRuntimeInfo,
} from '../core/autoReadStoryTypes';
import {
  AUTOREADSTORY_SOURCE_REPO,
  formatPhoneWithSensor,
} from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import type {
  AiProviderPublicSettings,
  PaymentSettingsPublic,
  PersonalReminderTodoSnapshot,
  PersonalVaultSnapshot,
  PrivateForwarderSnapshot,
} from '../core/autoReadStoryTypes';
import {
  formatInstalledVersionLabel,
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  isPreReleaseVersion,
  type ReleaseCheckResult,
} from '../core/releaseNotifier';
import type { BackgroundReliabilityStatus } from '../core/reliabilityBridge';
import type { LocalRuntimeStatusPayload } from '../core/apiBase';
import { UI_COPY } from '../core/i18n';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { AppMark } from './AppMark';
import { BotConnectionStateBadge, PulseStatusDot } from './StatusPrimitives';
import {
  Play,
  Square,
  RotateCw,
  QrCode,
  Sliders,
  ShieldBan,
  Send,
  Eye,
  Heart,
  Download,
  PhoneOff,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
  ScrollText,
  Radio,
  Lock,
  BellRing,
  ShieldCheck,
  Package,
  GitBranch,
  Cpu,
  Thermometer,
} from 'lucide-react';

interface BotDashboardViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  logs: BotLogEntry[];
  busy: boolean;
  backendReachable?: boolean;
  wsConnected?: boolean;
  localRuntimeStatus?: LocalRuntimeStatusPayload | null;
  onStart: () => void;
  onStop: () => void;
  onReconnect: () => void;
  pairingSuccessNotice?: string | null;
  onDismissPairingSuccessNotice?: () => void;
  releaseStatus?: ReleaseCheckResult | null;
  reliabilityStatus?: BackgroundReliabilityStatus | null;
  onOpenWelcome?: () => void;
  onOpenBackgroundSetup?: () => void;
  onNavigate: (
    section:
      | 'pairing'
      | 'features'
      | 'lists'
      | 'post-story'
      | 'contacts'
      | 'routing-control'
      | 'private-forwarder'
      | 'scheduler-broadcast'
      | 'personal-reminders'
      | 'personal-vault'
      | 'payment-settings'
      | 'qr-pdf-tools'
      | 'student-workspace'
      | 'system-control'
      | 'logs'
      | 'architecture'
      | 'github'
  ) => void;
}

export const BotDashboardView: React.FC<BotDashboardViewProps> = ({
  info,
  config,
  logs,
  busy,
  backendReachable = true,
  wsConnected = false,
  localRuntimeStatus = null,
  onStart,
  onStop,
  onReconnect,
  pairingSuccessNotice = null,
  onDismissPairingSuccessNotice,
  releaseStatus = null,
  reliabilityStatus = null,
  onOpenBackgroundSetup,
  onNavigate,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const lang = config.language;
  const copy = UI_COPY[lang];
  const installedInfo = React.useMemo(() => getInstalledAppVersionInfo(), []);
  const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
  const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [readinessData, setReadinessData] = React.useState<{
    forwarder: PrivateForwarderSnapshot | null;
    payments: PaymentSettingsPublic | null;
    ai: AiProviderPublicSettings | null;
    reminders: PersonalReminderTodoSnapshot | null;
    vault: PersonalVaultSnapshot | null;
  }>({
    forwarder: null,
    payments: null,
    ai: null,
    reminders: null,
    vault: null,
  });

  React.useEffect(() => {
    if (info.isMock || !backendReachable) return;
    let active = true;
    void Promise.all([
      controlApiClient.getPrivateForwarder().catch(() => null),
      controlApiClient.getPaymentSettings().catch(() => null),
      controlApiClient.getAiSettings().catch(() => null),
      controlApiClient.getPersonalReminders().catch(() => null),
      controlApiClient.getPersonalVault().catch(() => null),
    ]).then(([forwarder, payments, ai, reminders, vault]) => {
      if (!active) return;
      setReadinessData({ forwarder, payments, ai, reminders, vault });
    });
    return () => {
      active = false;
    };
  }, [info.isMock, info.botId, backendReachable]);

  React.useEffect(() => {
    if (info.connectionState !== 'CONNECTED' || !info.uptimeMs) return;
    let timer: number | null = null;
    const syncTick = () => setNowMs(Date.now());
    const startIfVisible = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncTick();
      timer = window.setInterval(syncTick, 1000);
    };
    startIfVisible();
    const onVisibilityChange = () => startIfVisible();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [info.connectionState, info.uptimeMs, info.lastUpdatedAtMs]);

  const liveUptimeMs =
    info.connectionState === 'CONNECTED' && info.uptimeMs
      ? info.uptimeMs + Math.max(0, nowMs - info.lastUpdatedAtMs)
      : 0;

  const isRunning =
    info.connectionState === 'CONNECTED' ||
    info.connectionState === 'CONNECTING' ||
    info.connectionState === 'QR_REQUIRED' ||
    info.connectionState === 'PAIRING_CODE_REQUIRED' ||
    info.connectionState === 'RECONNECTING';

  const activeBotLabel = info.botLabel || 'Bot Utama';
  const botOperational = Boolean(
    info.botOperational ?? (info.connectionState === 'CONNECTED' && info.messageListenerAttached !== false)
  );
  const hostStateUpper = String(localRuntimeStatus?.state ?? '').toUpperCase();
  const runtimeLifecycleLabel = info.isMock
    ? 'MOCK_PREVIEW'
    : !backendReachable
      ? hostStateUpper === 'RESTARTING' || hostStateUpper === 'STARTING' || hostStateUpper === 'ERROR'
        ? hostStateUpper
        : 'OFFLINE'
      : 'RUNTIME READY';
  const botOperationalLabel =
    info.connectionState === 'CONNECTED'
      ? botOperational
        ? 'BOT OPERATIONAL'
        : 'LISTENER SYNCING'
      : info.connectionState;

  const maskedConnectedPhone = info.connectedPhone
    ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
    : copy.dashboard.notConnected;

  const powerThermal = info.powerThermal;
  const activeBatteryMode = powerThermal?.batteryMode ?? config.batteryMode ?? 'BALANCED';
  const thermalState = powerThermal?.thermalState ?? 'NORMAL';

  const recentLogs = logs.slice(0, 6);

  const featureSummary = [
    { label: 'Auto Read Status', active: config.autoReadStatus },
    { label: 'Auto Like Status', active: config.autoLikeStatus },
    { label: 'Download Media Status', active: config.downloadMediaStatus },
    { label: 'Sensor Nomor', active: config.sensorNomor },
    { label: 'Anti-Telpon', active: config.antiTelpon },
    { label: 'Auto Kick Story Grup', active: config.autoKickStory },
    { label: 'View Once', active: config.viewOnce },
    { label: 'Anti-Delete Pesan', active: Boolean(config.antiDeleteMessage ?? true) },
    { label: 'Anti-Edit Pesan', active: Boolean(config.antiEditMessage ?? true) },
  ];

  const fadeUp = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.24, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="min-w-0 w-full space-y-6">
      {/* Hero Control Panel */}
      <motion.section
        {...fadeUp(0)}
        className="relative overflow-hidden rounded-2xl border border-[#302833] bg-[#141217] cuyara-control-grid shadow-[0_18px_50px_rgba(0,0,0,0.5)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E92E9A]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#E92E9A]/14 blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <AppMark
                  size={42}
                  glow
                  pulseActive={isRunning}
                  pulseTone={
                    info.connectionState === 'CONNECTED' && !info.isMock ? 'success' : 'warning'
                  }
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAA1AC]">
                    <span className="font-display font-bold tracking-wide text-[#E92E9A]">
                      {copy.appTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#F6F2F6]">
                      {installedInfo.packageName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#F6F2F6]">
                      {formatInstalledVersionLabel(installedInfo)}
                    </span>
                    {isPrerelease && (
                      <span className="rounded border border-[#F0B44D]/45 bg-[#F0B44D]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#F0B44D]">
                        {releaseChannel}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#F44BAA]">
                      {activeBotLabel} ({botOperationalLabel})
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#AAA1AC]">
                    {copy.appSubtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-2 max-w-2xl">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F6F2F6] sm:text-3xl [text-wrap:balance]">
                  {copy.dashboard.heroTitle}
                </h2>
                <p className="text-sm leading-relaxed text-[#AAA1AC]">
                  {copy.dashboard.heroDesc}
                </p>
              </div>

              {/* Scannable 3-layer status strip: App/Backend vs Background Service vs Power/Thermal */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                <div className="rounded-xl border border-[#302833] bg-[#09090B]/85 px-3 py-2.5">
                  <p className="text-[10px] font-mono uppercase tracking-wide text-[#AAA1AC]">
                    {lang === 'id' ? 'Runtime Node.js' : 'Node.js Runtime'}
                  </p>
                  <p
                    className={`mt-0.5 font-mono font-semibold ${
                      info.isMock
                        ? 'text-[#F0B44D]'
                        : backendReachable
                        ? 'text-[#35C98A]'
                        : hostStateUpper === 'RESTARTING' || hostStateUpper === 'STARTING'
                        ? 'text-[#F0B44D]'
                        : 'text-[#F06476]'
                    }`}
                  >
                    {info.isMock
                      ? 'MOCK PREVIEW'
                      : backendReachable
                      ? `${runtimeLifecycleLabel} · ${wsConnected ? 'WS Live' : 'Polling'}`
                      : runtimeLifecycleLabel}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[#AAA1AC]">
                    WA: {info.connectionState}
                    {localRuntimeStatus?.instanceId
                      ? ` · ${localRuntimeStatus.instanceId.slice(-8)}`
                      : localRuntimeStatus?.state
                      ? ` · Host ${localRuntimeStatus.state}`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenBackgroundSetup}
                  className="rounded-xl border border-[#302833] bg-[#09090B]/85 px-3 py-2.5 text-left hover:border-[#E92E9A]/50 transition-colors"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wide text-[#AAA1AC]">
                    {lang === 'id' ? 'Izin Latar' : 'Background Guard'}
                  </p>
                  <p
                    className={`mt-0.5 font-mono font-semibold ${
                      reliabilityStatus?.allRequiredReady ? 'text-[#35C98A]' : 'text-[#F0B44D]'
                    }`}
                  >
                    {reliabilityStatus?.allRequiredReady
                      ? lang === 'id'
                        ? 'Siap (3/3 Wajib)'
                        : 'Ready (3/3 Required)'
                      : lang === 'id'
                      ? 'Perlu Konfigurasi'
                      : 'Setup Required'}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[#AAA1AC]">
                    {lang === 'id' ? 'Ketuk untuk cek izin' : 'Tap to inspect'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('system-control')}
                  className="rounded-xl border border-[#302833] bg-[#09090B]/85 px-3 py-2.5 text-left hover:border-[#E92E9A]/50 transition-colors"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wide text-[#AAA1AC]">
                    {lang === 'id' ? 'Daya & Termal' : 'Power & Thermal'}
                  </p>
                  <p
                    className={`mt-0.5 font-mono font-semibold ${
                      thermalState === 'CRITICAL' || thermalState === 'HIGH'
                        ? 'text-[#F06476]'
                        : thermalState === 'MODERATE'
                        ? 'text-[#F0B44D]'
                        : 'text-[#35C98A]'
                    }`}
                  >
                    {activeBatteryMode} · {thermalState}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[#AAA1AC]">
                    {powerThermal?.lastTemperatureC !== null && powerThermal?.lastTemperatureC !== undefined
                      ? `${powerThermal.lastTemperatureC}°C${
                          powerThermal.lastBatteryPercent !== null
                            ? ` · Bat ${powerThermal.lastBatteryPercent}%`
                            : ''
                        }`
                      : `Tick ${Math.round((powerThermal?.schedulerIntervalMs ?? 15000) / 1000)}s`}
                  </p>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!info.sessionExists && info.connectionState !== 'CONNECTED' && (
                <div className="rounded-xl border border-[#F0B44D]/40 bg-[#F0B44D]/10 px-3.5 py-2.5 text-xs text-[#F6F2F6] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {lang === 'id'
                      ? 'WhatsApp belum terhubung. Tekan Start Bot atau buka halaman Pairing untuk menautkan nomor Anda.'
                      : 'WhatsApp is not linked yet. Tap Start Bot or open Pairing to link your number.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('pairing')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E92E9A] px-3 py-1.5 font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'id' ? 'Tautkan WhatsApp' : 'Link WhatsApp'}</span>
                  </button>
                </div>
              )}

              {pairingSuccessNotice && (
                <div className="rounded-xl border border-[#35C98A]/45 bg-[#35C98A]/10 px-3.5 py-2.5 text-xs text-[#35C98A] flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{pairingSuccessNotice}</span>
                  </span>
                  {onDismissPairingSuccessNotice && (
                    <button
                      type="button"
                      onClick={onDismissPairingSuccessNotice}
                      className="text-[11px] font-mono underline hover:text-[#F6F2F6]"
                    >
                      {lang === 'id' ? 'Tutup' : 'Dismiss'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busy || info.connectionState === 'CONNECTED'}
                onClick={onStart}
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] shadow-[0_0_24px_rgba(233,46,154,0.28)] hover:bg-[#F44BAA] disabled:opacity-45 whitespace-nowrap"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>
                  {!info.sessionExists && info.connectionState === 'DISCONNECTED'
                    ? lang === 'id'
                      ? 'Start Bot (Tautkan WA)'
                      : 'Start Bot (Link WA)'
                    : copy.controls.start}
                </span>
              </button>

              <button
                type="button"
                disabled={busy || info.connectionState === 'DISCONNECTED'}
                onClick={onStop}
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#302833] bg-[#1C1720]/90 px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:border-[#F06476]/60 disabled:opacity-45 whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 text-[#F06476]" aria-hidden="true" />
                <span>{copy.controls.stop}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={onReconnect}
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#302833] bg-[#1C1720]/90 px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60 disabled:opacity-45 whitespace-nowrap"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#F44BAA]" aria-hidden="true" />
                <span>{copy.controls.reconnect}</span>
              </button>
            </div>
          </div>

          {/* Right Status Panel */}
          <div className="border-t border-[#302833] bg-[#09090B]/70 p-6 sm:p-8 lg:col-span-5 lg:border-l lg:border-t-0 flex flex-col justify-between gap-5 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#AAA1AC]">
                  {copy.dashboard.runtimeStatusTitle}
                </p>
                <BotConnectionStateBadge
                  state={info.connectionState}
                  isMock={info.isMock}
                  language={lang}
                  sessionExists={info.sessionExists}
                  runtimeState={info.runtimeState}
                />
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#302833] bg-[#141217] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F6F2F6]">
                <Cpu className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                <span>{runtimeLifecycleLabel}</span>
              </span>
            </div>

            <dl className="divide-y divide-[#302833]/80 border-y border-[#302833]/80 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{lang === 'id' ? 'Bot Aktif' : 'Active Bot'}</dt>
                <dd className="font-mono font-medium text-[#F6F2F6] text-right">
                  {activeBotLabel} ({info.connectionState})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{copy.dashboard.connectedNumberLabel}</dt>
                <dd className="font-mono font-medium text-[#F6F2F6] text-right">
                  {maskedConnectedPhone}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{copy.dashboard.sessionStatusLabel}</dt>
                <dd
                  className={`font-medium text-right ${
                    info.sessionExists ? 'text-[#35C98A]' : 'text-[#F0B44D]'
                  }`}
                >
                  {info.sessionExists
                    ? copy.dashboard.sessionPresent
                    : copy.dashboard.sessionMissing}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Bridge Runtime</dt>
                <dd className="font-mono text-[#F44BAA] text-right break-words max-w-[230px]">
                  {info.isMock ? 'Mock Adapter (Preview)' : info.runtimeLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">
                  {lang === 'id' ? 'Uptime & Pesan (Masuk / Keluar)' : 'Uptime & Messages (In / Out)'}
                </dt>
                <dd className="font-mono text-[#F6F2F6] text-right tabular-nums">
                  {liveUptimeMs > 0
                    ? `${Math.floor(liveUptimeMs / 60000)}m ${Math.floor((liveUptimeMs % 60000) / 1000)}s`
                    : '0m 0s'}{' '}
                  · {info.stats.messagesIn ?? 0} / {info.stats.messagesOut ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">
                  {lang === 'id' ? 'Bahasa, Mode & Daya' : 'Language, Mode & Power'}
                </dt>
                <dd className="font-mono text-[#F6F2F6] text-right">
                  {config.language.toUpperCase()} · {config.accessMode ?? 'SELF'} · {activeBatteryMode}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">
                  {lang === 'id' ? 'Recovery Reconnect' : 'Reconnect Recovery'}
                </dt>
                <dd className="font-mono text-right">
                  <span
                    className={`font-semibold ${
                      info.reconnectRecoveryStatus === 'EXHAUSTED'
                        ? 'text-[#F06476]'
                        : info.reconnectRecoveryStatus === 'RECONNECTING'
                        ? 'text-[#F0B44D]'
                        : info.reconnectRecoveryStatus === 'RECOVERED'
                        ? 'text-[#35C98A]'
                        : 'text-[#F6F2F6]'
                    }`}
                  >
                    {info.reconnectRecoveryStatus ?? 'IDLE'}
                  </span>
                  <span className="text-[#AAA1AC]">
                    {' '}
                    ({info.reconnectAttempts}/{info.maxReconnectAttempts ?? 12})
                  </span>
                  {info.lastReconnectReason && (
                    <span className="block text-[10px] text-[#AAA1AC] truncate max-w-[230px]">
                      {info.lastReconnectReason}
                    </span>
                  )}
                </dd>
              </div>
              {info.latencySummary && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#AAA1AC]">
                    {lang === 'id' ? 'Latensi & Antrean' : 'Latency & Queues'}
                  </dt>
                  <dd className="font-mono text-[11px] text-[#F6F2F6] text-right tabular-nums">
                    avg {info.latencySummary.avgLatencyMs}ms · max {info.latencySummary.maxLatencyMs}ms
                    {info.latencySummary.slowHandlersCount > 0 && (
                      <span className="text-[#F0B44D]">
                        {' '}
                        · slow {info.latencySummary.slowHandlersCount}
                      </span>
                    )}
                    {info.queueSummary && (
                      <span className="block text-[10px] text-[#AAA1AC]">
                        Q: st {info.queueSummary.storyPending} · md {info.queueSummary.mediaPending} · bg{' '}
                        {info.queueSummary.backgroundPending} · ai {info.queueSummary.aiReplyPending}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">
                  {lang === 'id' ? 'Trigger & Privasi WA' : 'Trigger & WA Privacy'}
                </dt>
                <dd className="font-mono text-[11px] text-[#F6F2F6] text-right">
                  {(config.commandTriggerMode ?? 'PREFIX_OPTIONAL') === 'PREFIX_OPTIONAL'
                    ? lang === 'id'
                      ? 'Prefix Opsional'
                      : 'Prefix Optional'
                    : lang === 'id'
                    ? 'Wajib Prefix'
                    : 'Prefix Required'}
                  {config.customCommandPrefix ? ` (${config.customCommandPrefix})` : ''} ·{' '}
                  <span
                    className={
                      (info.privacySummary?.markOnlineOnConnect ??
                        config.privacySettings?.markOnlineOnConnect ??
                        false)
                        ? 'text-[#F0B44D]'
                        : 'text-[#35C98A]'
                    }
                  >
                    {(info.privacySummary?.markOnlineOnConnect ??
                      config.privacySettings?.markOnlineOnConnect ??
                      false)
                      ? 'Online: ON'
                      : 'Online: OFF'}
                  </span>
                  {' · '}
                  {(info.privacySummary?.readReceiptsPrivacy ??
                    config.privacySettings?.readReceiptsPrivacy ??
                    'all') === 'none'
                    ? 'Ticks: Grey'
                    : 'Ticks: Blue'}
                </dd>
              </div>
              {(info.lastError || powerThermal?.thermalThrottled) && (
                <div className="py-2.5 space-y-1.5">
                  {info.lastError && (
                    <div className="rounded-lg border border-[#F06476]/40 bg-[#F06476]/10 px-2.5 py-2">
                      <dt className="text-[#F06476] font-semibold">
                        {lang === 'id' ? 'Peringatan / Error Terakhir' : 'Latest Warning / Error'}
                      </dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-[#F06476] break-words">
                        {info.lastError}
                      </dd>
                    </div>
                  )}
                  {powerThermal?.thermalThrottled && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#F0B44D]/40 bg-[#F0B44D]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#F0B44D]">
                      <Thermometer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Thermal Governor: {powerThermal.thermalState}
                        {powerThermal.nonEssentialPaused ? ' (tugas berat ditunda)' : ' (concurrency diturunkan)'}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {reliabilityStatus && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#AAA1AC]">
                    {lang === 'id' ? 'Izin Latar Belakang' : 'Background Guard'}
                  </dt>
                  <dd className="text-right">
                    <button
                      type="button"
                      onClick={onOpenBackgroundSetup}
                      className={`font-mono font-semibold underline decoration-dotted underline-offset-4 ${
                        reliabilityStatus.allRequiredReady
                          ? 'text-[#35C98A]'
                          : 'text-[#F0B44D]'
                      }`}
                    >
                      {reliabilityStatus.allRequiredReady
                        ? lang === 'id'
                          ? 'Siap (3/3 Wajib)'
                          : 'Ready (3/3 Required)'
                        : lang === 'id'
                        ? 'Perlu Konfigurasi'
                        : 'Setup Required'}
                    </button>
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[#AAA1AC]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#35C98A]" aria-hidden="true" />
              <span className="break-all">
                {lang === 'id'
                  ? `Direktori sesi: ${info.sessionDirectory} (tersimpan lokal di perangkat).`
                  : `Session directory: ${info.sessionDirectory} (stored locally on device).`}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 4-column Activity Rail */}
      <motion.section
        {...fadeUp(0.05)}
        aria-label={copy.dashboard.quickStatsTitle}
        className="overflow-hidden rounded-2xl border border-[#302833] bg-[#141217]"
      >
        <div className="grid grid-cols-1 divide-y divide-[#302833] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#AAA1AC]">Auto Read Status</p>
              <Eye className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[#F6F2F6]">
              {info.stats.storiesRead}
            </p>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              {config.autoReadStatus ? 'ON · Siap membaca status' : 'OFF · Dinonaktifkan'}
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-[#302833] xl:border-l-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#AAA1AC]">Auto Like Status</p>
              <Heart className="h-4 w-4 text-[#F44BAA]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[#F6F2F6]">
              {info.stats.storiesLiked}
            </p>
            <p className="mt-1 truncate text-xs text-[#AAA1AC]">
              Emoji: {config.emojis.length > 0 ? config.emojis.join(' ') : '-'}
            </p>
          </div>

          <div className="p-5 sm:border-t sm:border-[#302833] xl:border-t-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#AAA1AC]">Download Media &amp; View Once</p>
              <Download className="h-4 w-4 text-[#35C98A]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[#F6F2F6]">
              {info.stats.mediaDownloaded + info.stats.viewOnceCaptured}
            </p>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              {info.stats.mediaDownloaded} story · {info.stats.viewOnceCaptured} view-once
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-t sm:border-[#302833] xl:border-l-0 xl:border-t-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#AAA1AC]">Proteksi &amp; Plugin Bot</p>
              <PhoneOff className="h-4 w-4 text-[#F0B44D]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[#F6F2F6]">
              {info.stats.callsRejected +
                info.stats.groupKicks +
                (info.stats.deletedCaptured ?? 0) +
                (info.stats.editedCaptured ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              {info.stats.callsRejected} call · {info.stats.deletedCaptured ?? 0} del ·{' '}
              {info.stats.editedCaptured ?? 0} edit · {info.stats.stickersCreated ?? 0} stiker
            </p>
          </div>
        </div>
      </motion.section>

      {/* Quick Navigation Strip */}
      <motion.section {...fadeUp(0.08)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: lang === 'id' ? 'QR & Pairing Code' : 'QR & Pairing Code',
            desc: lang === 'id' ? 'Tautkan & kelola sesi WhatsApp' : 'Link & manage WhatsApp sessions',
            icon: QrCode,
            target: 'pairing' as const,
            primary: true,
          },
          {
            label: lang === 'id' ? 'Fitur & Perintah' : 'Features & Commands',
            desc: lang === 'id' ? 'Status, Auto-Reply AI, & proteksi' : 'Status, AI Auto-Reply & protection',
            icon: Sliders,
            target: 'features' as const,
            primary: false,
          },
          {
            label: 'Blacklist & Whitelist',
            desc: `${config.blackList.length} black · ${config.whiteList.length} white`,
            icon: ShieldBan,
            target: 'lists' as const,
            primary: false,
          },
          {
            label: 'Post Story (#poststory)',
            desc: lang === 'id' ? 'Publikasi teks, foto, video & audio' : 'Publish text, photo, video & audio',
            icon: Send,
            target: 'post-story' as const,
            primary: false,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.target}
              type="button"
              onClick={() => onNavigate(card.target)}
              className={`cuyara-btn-interactive group flex min-h-[68px] items-center gap-3.5 rounded-xl border p-4 text-left ${
                card.primary
                  ? 'border-[#E92E9A]/50 bg-[#1C1720] hover:border-[#F44BAA]'
                  : 'border-[#302833] bg-[#141217] hover:border-[#E92E9A]/50 hover:bg-[#1C1720]'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                  card.primary
                    ? 'border-[#E92E9A]/40 bg-[#E92E9A] text-[#F6F2F6]'
                    : 'border-[#302833] bg-[#09090B] text-[#E92E9A]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F6F2F6]">{card.label}</p>
                <p className="truncate text-xs text-[#AAA1AC]">{card.desc}</p>
              </div>
            </button>
          );
        })}
      </motion.section>

      {/* Dual Section: Active Features + Recent Logs */}
      <motion.section {...fadeUp(0.12)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#302833] bg-[#141217] p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#302833] pb-3.5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                {copy.dashboard.featureSummaryTitle}
              </h3>
              <p className="text-xs text-[#AAA1AC]">
                {lang === 'id'
                  ? 'Konfigurasi aktif yang berjalan pada runtime lokal perangkat'
                  : 'Active configuration running on the local device runtime'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="text-xs font-medium text-[#E92E9A] hover:text-[#F44BAA] shrink-0"
            >
              {lang === 'id' ? 'Atur Fitur' : 'Configure'}
            </button>
          </div>

          <div className="divide-y divide-[#302833]/70">
            {featureSummary.map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2.5 text-xs">
                <span className="text-[#F6F2F6]">{item.label}</span>
                <span className="inline-flex items-center gap-2 font-mono">
                  <PulseStatusDot
                    active={item.active}
                    tone={item.active ? 'success' : 'muted'}
                  />
                  <span className={item.active ? 'text-[#35C98A]' : 'text-[#AAA1AC]'}>
                    {item.active ? 'ON' : 'OFF'}
                  </span>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="text-[#F6F2F6]">Filter &amp; Prioritas</span>
              <button
                type="button"
                onClick={() => onNavigate('lists')}
                className="font-mono text-[#AAA1AC] hover:text-[#E92E9A] text-right transition-colors"
              >
                {config.blackList.length} black · {config.whiteList.length} white ·{' '}
                <span className="text-[#F0B44D]">{(config.priorityNumbers ?? []).length} prioritas</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#F6F2F6]">
                <GitBranch className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                <span>Tujuan Penerusan (#tujuan)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('routing-control')}
                className="font-mono text-[#F44BAA] hover:underline text-right break-all"
                title={lang === 'id' ? 'Buka Destination Manager (#tujuan)' : 'Open Destination Manager'}
              >
                {config.forwardTargetMode ?? 'OWNER'}
                {config.forwardTargetMode && config.forwardTargetMode !== 'OWNER' && config.forwardTargetJid
                  ? ` · ${config.forwardTargetJid}`
                  : ''}
              </button>
            </div>
            <div className="flex items-center justify-between py-2.5 text-xs">
              <span className="text-[#F6F2F6]">Mode Akses (#self / #public)</span>
              <span
                className={`font-mono font-semibold ${
                  (config.accessMode ?? 'SELF') === 'SELF' ? 'text-[#F0B44D]' : 'text-[#35C98A]'
                }`}
              >
                {config.accessMode ?? 'SELF'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#302833] bg-[#141217] p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-[#302833] pb-3.5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                {copy.dashboard.recentLogsTitle}
              </h3>
              <p className="text-xs text-[#AAA1AC]">
                {lang === 'id'
                  ? 'Pemantauan aktivitas bot dan sistem secara real-time (data sensitif disanitasi)'
                  : 'Real-time bot & system activity monitoring (sensitive data redacted)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('logs')}
              className="text-xs font-medium text-[#E92E9A] hover:text-[#F44BAA] shrink-0"
            >
              {lang === 'id' ? 'Lihat Semua' : 'View All'}
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center space-y-2">
              <ScrollText className="h-6 w-6 text-[#AAA1AC]" aria-hidden="true" />
              <p className="text-xs text-[#AAA1AC]">
                {lang === 'id' ? 'Belum ada aktivitas tercatat.' : 'No runtime activity recorded yet.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#302833]">
              {recentLogs.map((entry) => {
                const SeverityIcon =
                  entry.severity === 'ERROR'
                    ? XCircle
                    : entry.severity === 'WARN'
                    ? AlertTriangle
                    : entry.severity === 'SUCCESS'
                    ? CheckCircle2
                    : Info;
                const iconColor =
                  entry.severity === 'ERROR'
                    ? 'text-[#F06476]'
                    : entry.severity === 'WARN'
                    ? 'text-[#F0B44D]'
                    : entry.severity === 'SUCCESS'
                    ? 'text-[#35C98A]'
                    : 'text-[#38BDF8]';
                return (
                  <div key={entry.id} className="flex items-start gap-3 py-3">
                    <SeverityIcon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs leading-relaxed text-[#F6F2F6] break-words">
                        {entry.message}
                      </p>
                      <p className="font-mono text-[11px] text-[#AAA1AC] tabular-nums">
                        {formatIndonesianTimeOnly(entry.timestampMs)}{' '}
                        · {entry.category}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.section>

      {/* Feature Readiness Matrix */}
      <motion.section
        {...fadeUp(0.14)}
        className="rounded-2xl border border-[#302833] bg-[#141217] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-3.5">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
              {lang === 'id' ? 'Status Kesiapan Fitur & Alat Pribadi' : 'Feature & Personal Tools Readiness'}
            </h3>
            <p className="text-xs text-[#AAA1AC]">
              {lang === 'id'
                ? 'Status aktual setiap modul berdasarkan konfigurasi dan ketersediaan runtime perangkat'
                : 'Actual module readiness based on current configuration and device runtime state'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(() => {
            type ReadinessBadge = 'Available' | 'Needs Configuration' | 'Disabled' | 'Unsupported';
            const badgeStyle = (badge: ReadinessBadge) => {
              if (badge === 'Available') {
                return 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]';
              }
              if (badge === 'Needs Configuration') {
                return 'border-[#F0B44D]/45 bg-[#F0B44D]/10 text-[#F0B44D]';
              }
              if (badge === 'Disabled') {
                return 'border-[#302833] bg-[#09090B] text-[#AAA1AC]';
              }
              return 'border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]';
            };

            const fwd = readinessData.forwarder;
            const fwdActiveDest = fwd ? fwd.destinations.filter((d) => d.enabled).length : 0;
            const fwdBadge: ReadinessBadge = info.isMock
              ? 'Unsupported'
              : !fwd
              ? 'Needs Configuration'
              : !fwd.enabled
              ? 'Disabled'
              : fwdActiveDest > 0
              ? 'Available'
              : 'Needs Configuration';

            const pay = readinessData.payments;
            const qrisReady = Boolean(
              pay &&
                ((pay.staticQrisEnabled && (pay.staticQrisPayloadConfigured || pay.staticQrisUploaded)) ||
                  (pay.dynamicQrisEnabled && pay.dynamicProvider !== 'NONE'))
            );
            const qrisBadge: ReadinessBadge = info.isMock
              ? 'Unsupported'
              : !pay
              ? 'Needs Configuration'
              : qrisReady
              ? 'Available'
              : !pay.staticQrisEnabled && !pay.dynamicQrisEnabled
              ? 'Disabled'
              : 'Needs Configuration';

            const ai = readinessData.ai;
            const activeAiProvider = ai?.providers?.[ai.activeProvider];
            const aiBadge: ReadinessBadge = info.isMock
              ? 'Unsupported'
              : !ai
              ? 'Needs Configuration'
              : !ai.enabled
              ? 'Disabled'
              : activeAiProvider?.configured
              ? 'Available'
              : 'Needs Configuration';

            const remSnap = readinessData.reminders;
            const remActive = remSnap
              ? remSnap.reminders.filter((r) => r.status !== 'COMPLETED').length
              : 0;
            const remTodoOpen = remSnap ? remSnap.todos.filter((t) => !t.completed).length : 0;

            const vaultSnap = readinessData.vault;

            const cards: Array<{
              title: string;
              badge: ReadinessBadge;
              detail: string;
              target: Parameters<typeof onNavigate>[0];
            }> = [
              {
                title: 'Private Chat Forwarder',
                badge: fwdBadge,
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : fwd?.enabled
                  ? `${fwdActiveDest} tujuan aktif · format [ PENERUSAN CHAT PRIBADI ]`
                  : 'Aktifkan untuk meneruskan chat pribadi 1-on-1',
                target: 'private-forwarder',
              },
              {
                title: 'Message Scheduler (#jadwal)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : 'Jadwal sekali, harian & mingguan (Asia/Jakarta)',
                target: 'scheduler-broadcast',
              },
              {
                title: 'Reminder & To-Do (#ingat / #todo)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : `${remActive} pengingat aktif · ${remTodoOpen} to-do terbuka · tanpa API key`,
                target: 'personal-reminders',
              },
              {
                title: 'Personal Vault (#save / #vault)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : `${vaultSnap?.stats.totalItems ?? 0} item tersimpan lokal · tanpa API key`,
                target: 'personal-vault',
              },
              {
                title: 'QRIS Statis & Dinamis (#qris)',
                badge: qrisBadge,
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : pay?.dynamicQrisEnabled
                  ? `Provider: ${pay.dynamicProvider} · konfirmasi Owner manual`
                  : pay?.staticQrisEnabled
                  ? 'QRIS Statis siap dipakai'
                  : 'Unggah payload QRIS statis / aktifkan LOCAL_EMVCO',
                target: 'payment-settings',
              },
              {
                title: 'AI Gemini (#ai / Smart Reply)',
                badge: aiBadge,
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : activeAiProvider?.configured
                  ? `Provider aktif: ${ai?.activeProvider} (${activeAiProvider.model})`
                  : 'Opsional — isi API key jika ingin fitur AI',
                target: 'qr-pdf-tools',
              },
              {
                title: 'Group Intelligence & Otomasi (34 Fitur)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : 'Dasbor grup, Smart Moderation, Visual Builder, Audit Rollback, Multi-Akun & Keandalan',
                target: 'features',
              },
            ];

            return cards.map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() => onNavigate(card.target)}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#302833] bg-[#09090B] p-4 text-left transition-colors hover:border-[#E92E9A]/55 hover:bg-[#1C1720]/70"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[#F6F2F6]">
                    {card.title}
                  </span>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badgeStyle(
                      card.badge
                    )}`}
                  >
                    {card.badge}
                  </span>
                </div>
                <p className="text-[11px] text-[#AAA1AC] leading-relaxed">{card.detail}</p>
              </button>
            ));
          })()}
        </div>
      </motion.section>

      {/* Source Script Attribution Card */}
      <motion.section
        {...fadeUp(0.15)}
        className="rounded-2xl border border-[#302833] bg-[#141217] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#AAA1AC]">
            <Radio className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
            <span>@ITSME.CUYA</span>
          </div>
          <p className="font-mono text-sm font-semibold text-[#F6F2F6]">
            itsmeecuya/CUYARA-Core
          </p>
          <p className="text-xs text-[#AAA1AC]">
            {lang === 'id'
              ? 'Platform otomasi WhatsApp mandiri di Android dengan manajemen multi-bot, AI Gemini, media, dan pemantauan aktivitas.'
              : 'Self-contained Android WhatsApp automation platform with multi-bot management, Gemini AI, media tools, and live monitoring.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenBackgroundSetup && (
            <button
              type="button"
              onClick={onOpenBackgroundSetup}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
                reliabilityStatus?.allRequiredReady
                  ? 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A] hover:border-[#35C98A]'
                  : 'border-[#F0B44D]/55 bg-[#F0B44D]/15 text-[#F0B44D] hover:bg-[#F0B44D]/25'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'id' ? 'Izin Latar Belakang' : 'Background Setup'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('github')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
              releaseStatus?.hasUpdate
                ? 'border-[#F0B44D]/60 bg-[#F0B44D]/15 text-[#F0B44D] hover:bg-[#F0B44D]/25'
                : 'border-[#302833] bg-[#1C1720] text-[#F6F2F6] hover:border-[#E92E9A]/60'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {releaseStatus?.hasUpdate
                ? `Update ${releaseStatus.latestVersion}`
                : copy.controls.checkUpdate}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('architecture')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
          >
            <Package className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
            <span>{lang === 'id' ? 'Cek Dependencies & Bridge' : 'View Dependencies & Bridge'}</span>
          </button>
          <a
            href={AUTOREADSTORY_SOURCE_REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E92E9A] px-3.5 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
          >
            <span>GitHub Repo</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </motion.section>
    </div>
  );
};
