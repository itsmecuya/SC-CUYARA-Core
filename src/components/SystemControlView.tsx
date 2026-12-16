import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnalyticsSnapshot,
  AutoReadStoryConfig,
  BackupRecord,
  BatteryMode,
  BotLanguage,
  BotRuntimeInfo,
  CoreErrorCategory,
  CoreTelemetryEvent,
  CoreTelemetrySnapshot,
  IncidentOverviewSnapshot,
  JobTraceFinalStatus,
  JobTraceQuerySnapshot,
  JobTraceRecord,
  PluginRegistrySnapshot,
  RuntimeHealthDiagnosisStatus,
  RuntimeIntelligenceSnapshot,
  RuntimeRecoveryAction,
  SecurityAuditLog,
  SystemMonitorSnapshot,
  TelemetryEventSeverity,
  TelemetryEventSource,
  WebhookDeliveryLog,
  WebhookEndpoint,
} from '../core/autoReadStoryTypes';
import { buildAuthenticatedMediaUrl, type LocalRuntimeStatusPayload } from '../core/apiBase';
import {
  backendReliability,
  type BackendReliabilitySnapshot,
} from '../core/backendReliability';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import {
  DEFAULT_CORE_PREFERENCES,
  type CoreUiPreferences,
  type TechnicalDrawerTab,
} from '../core/corePreferences';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import { ActivityMonitorSection, ErrorRecoveryCenterSection } from './ActivityRecoveryPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import { CoreSettingsPanel } from './CoreSettingsPanel';
import { EncryptedConfigMigrationPanel } from './EncryptedConfigMigrationPanel';
import { LocalSecurityLanPanel } from './LocalSecurityLanPanel';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FolderLock,
  GitCommitHorizontal,
  Image as ImageIcon,
  LifeBuoy,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sliders,
  Thermometer,
  Trash2,
  Upload,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import type { BotLogEntry } from '../core/autoReadStoryTypes';
import { AssetImageSettingsPanel } from './AssetImageSettingsPanel';
import { AppPermissionsPanel } from './AppPermissionsPanel';

export type SystemControlTab =
  | 'monitor'
  | 'activity'
  | 'recovery'
  | 'analytics'
  | 'migration'
  | 'settings'
  | 'permissions'
  | 'assets'
  | 'security'
  | 'webhooks';

interface SystemControlViewProps {
  language: BotLanguage;
  isMock: boolean;
  info?: BotRuntimeInfo;
  logs?: BotLogEntry[];
  activeTab?: SystemControlTab;
  onTabChange?: (tab: SystemControlTab) => void;
  systemMonitorProp?: SystemMonitorSnapshot | null;
  analyticsProp?: AnalyticsSnapshot | null;
  pluginSnapshot?: PluginRegistrySnapshot | null;
  localRuntimeStatus?: LocalRuntimeStatusPayload | null;
  reliabilitySnap?: BackendReliabilitySnapshot;
  preferences?: CoreUiPreferences;
  onUpdatePreferences?: (patch: Partial<CoreUiPreferences>) => void;
  onResetPreferences?: () => void;
  config?: AutoReadStoryConfig;
  onUpdateConfig?: (patch: Partial<AutoReadStoryConfig>) => Promise<void>;
  onOpenTechnicalDrawer?: (tab?: TechnicalDrawerTab) => void;
  onProbeBackend?: () => Promise<void>;
  onReconnectWhatsApp?: () => Promise<void>;
  onRestartLocalRuntime?: () => void;
  onOpenDiagnostics?: () => void;
  onOpenAbout?: () => void;
  batteryMode?: BatteryMode;
  onChangeBatteryMode?: (mode: BatteryMode) => Promise<void>;
  onSyncConfigState: () => Promise<void>;
  onOwnerStatusChanged?: () => Promise<void> | void;
  onOwnerLocked?: () => void;
  onOpenAiSettings?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SystemControlView: React.FC<SystemControlViewProps> = ({
  language,
  isMock,
  info,
  logs = [],
  activeTab,
  onTabChange,
  systemMonitorProp = null,
  analyticsProp = null,
  pluginSnapshot = null,
  localRuntimeStatus = null,
  reliabilitySnap,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  config,
  onUpdateConfig,
  onOpenTechnicalDrawer,
  onProbeBackend,
  onReconnectWhatsApp,
  onRestartLocalRuntime,
  onOpenDiagnostics,
  onOpenAbout,
  batteryMode = 'BALANCED',
  onChangeBatteryMode,
  onSyncConfigState,
  onOwnerStatusChanged,
  onOwnerLocked,
  onOpenAiSettings,
}) => {
  const isId = language === 'id';
  const [internalTab, setInternalTab] = useState<SystemControlTab>(activeTab ?? 'monitor');
  const currentTab = activeTab ?? internalTab;
  const setCurrentTab = useCallback(
    (next: SystemControlTab) => {
      setInternalTab(next);
      onTabChange?.(next);
    },
    [onTabChange]
  );

  const [monitor, setMonitor] = useState<SystemMonitorSnapshot | null>(systemMonitorProp);
  const [analytics, setAnalytics] = useState<AnalyticsSnapshot | null>(analyticsProp);
  const [securityLogs, setSecurityLogs] = useState<SecurityAuditLog[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [webhooks, setWebhooks] = useState<{
    endpoints: WebhookEndpoint[];
    logs: WebhookDeliveryLog[];
  }>({ endpoints: [], logs: [] });
  const [intelligence, setIntelligence] = useState<RuntimeIntelligenceSnapshot | null>(null);
  const [telemetrySnap, setTelemetrySnap] = useState<CoreTelemetrySnapshot | null>(null);
  const [telemetrySourceFilter, setTelemetrySourceFilter] = useState<TelemetryEventSource | 'ALL'>('ALL');
  const [telemetrySeverityFilter, setTelemetrySeverityFilter] = useState<TelemetryEventSeverity | 'ALL'>('ALL');
  const [incidentOverview, setIncidentOverview] = useState<IncidentOverviewSnapshot | null>(null);
  const [traceSnapshot, setTraceSnapshot] = useState<JobTraceQuerySnapshot | null>(null);
  const [traceStatusFilter, setTraceStatusFilter] = useState<JobTraceFinalStatus | 'ALL'>('ALL');
  const [traceErrorCategoryFilter, setTraceErrorCategoryFilter] = useState<CoreErrorCategory | 'ALL'>('ALL');
  const [selectedTraceDetail, setSelectedTraceDetail] = useState<JobTraceRecord | null>(null);
  const [traceDetailLoading, setTraceDetailLoading] = useState(false);
  const [traceErrorMsg, setTraceErrorMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [restoreJson, setRestoreJson] = useState('');
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whSecret, setWhSecret] = useState('');
  const [pendingDeleteWebhook, setPendingDeleteWebhook] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const effectiveMonitor = monitor ?? systemMonitorProp;
  const effectiveAnalytics = analytics ?? analyticsProp;
  const effectivePrefs = preferences ?? DEFAULT_CORE_PREFERENCES;
  const effectiveReliability = reliabilitySnap ?? backendReliability.getSnapshot();

  const pollInFlightRef = useRef(false);

  const loadAll = useCallback(async () => {
    if (isMock || pollInFlightRef.current) return;
    pollInFlightRef.current = true;
    setLoading(true);
    setErrorMsg(null);
    setTraceErrorMsg(null);
    try {
      const [mon, ana, sec, baks, wh, intelRes, telRes, incRes, tracesRes] = await Promise.all([
        controlApiClient.getSystemMonitor(),
        controlApiClient.getAnalytics(),
        controlApiClient.getSecurityLogs(),
        controlApiClient.listBackups(),
        controlApiClient.getWebhooksSnapshot(),
        controlApiClient.getRuntimeIntelligence().catch(() => null),
        controlApiClient
          .getSystemTelemetry({
            source: telemetrySourceFilter,
            severity: telemetrySeverityFilter,
            limit: 60,
          })
          .catch(() => null),
        controlApiClient.getIncidentOverview({ limit: 15 }).catch(() => null),
        controlApiClient
          .getJobTraces({
            status: traceStatusFilter,
            errorCategory: traceErrorCategoryFilter,
            limit: 30,
          })
          .catch((err) => {
            setTraceErrorMsg(
              err instanceof Error ? err.message : 'Gagal memuat riwayat job trace.'
            );
            return null;
          }),
      ]);
      setMonitor(mon);
      setAnalytics(ana);
      setSecurityLogs(sec);
      setBackups(baks);
      setWebhooks(wh);
      if (intelRes) setIntelligence(intelRes);
      if (telRes) setTelemetrySnap(telRes);
      if (incRes) setIncidentOverview(incRes);
      if (tracesRes) setTraceSnapshot(tracesRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat monitor sistem.');
    } finally {
      pollInFlightRef.current = false;
      setLoading(false);
    }
  }, [
    isMock,
    telemetrySourceFilter,
    telemetrySeverityFilter,
    traceStatusFilter,
    traceErrorCategoryFilter,
  ]);

  const handleOpenTraceDetail = useCallback(async (seed: JobTraceRecord) => {
    setSelectedTraceDetail(seed);
    setTraceDetailLoading(true);
    try {
      const detail = await controlApiClient.getJobTraceDetail(seed.traceId);
      if (detail?.trace) {
        setSelectedTraceDetail(detail.trace);
      }
    } catch {
      // Keep cached trace detail if refresh fails
    } finally {
      setTraceDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (isMock || currentTab !== 'monitor') return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      void loadAll();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [isMock, currentTab, loadAll]);

  const handleIntelligenceRecover = async (
    action: RuntimeRecoveryAction,
    botId?: string,
    forceOverride = false
  ) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.recoverRuntimeIntelligence({
        action,
        botId,
        forceOverride,
        reason: botId ? `Isolated recovery for ${botId}` : 'Control Center manual recovery',
      });
      setIntelligence(res.snapshot);
      if (res.ok) {
        setNoticeMsg(res.detail);
      } else {
        setErrorMsg(res.detail);
      }
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan pemulihan runtime.');
    } finally {
      setBusy(false);
    }
  };

  const handleOverrideCrashLoop = async (botId?: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.overrideRuntimeCrashLoop(
        botId ? `Override manual untuk akun ${botId}` : 'Override manual dari System Control',
        botId
      );
      setIntelligence(res.snapshot);
      setNoticeMsg(
        botId
          ? `Kunci crash-loop akun "${botId}" berhasil dibuka.`
          : 'Kunci crash-loop runtime berhasil dibuka.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka kunci crash-loop.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDiagnostics = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const report = await controlApiClient.getRuntimeDiagnosticReport();
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cuyara-core-diagnostics-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNoticeMsg('Laporan diagnostik tersanitasi berhasil diunduh.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunduh laporan diagnostik.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBackup = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const rec = await controlApiClient.createBackup();
      setBackups((prev) => [rec, ...prev]);
      setNoticeMsg(`Backup ${rec.fileName} dibuat (tanpa kredensial sesi WA).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat backup.');
    } finally {
      setBusy(false);
    }
  };

  const executeRestoreBackup = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(restoreJson) as Record<string, unknown>;
      const res = await controlApiClient.restoreBackup(parsed);
      await onSyncConfigState();
      setRestoreJson('');
      setConfirmRestoreOpen(false);
      setNoticeMsg(`Restore selesai (${res.restoredSections.join(', ')}).`);
    } catch (err) {
      setConfirmRestoreOpen(false);
      setErrorMsg(err instanceof Error ? err.message : 'JSON backup tidak valid.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreBackup = () => {
    if (effectivePrefs.confirmRiskyActions) {
      setConfirmRestoreOpen(true);
    } else {
      void executeRestoreBackup();
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.upsertWebhook({
        name: whName,
        url: whUrl,
        secretHeader: whSecret || undefined,
        events: ['*'],
        enabled: true,
      });
      setWebhooks(next);
      setWhName('');
      setWhUrl('');
      setWhSecret('');
      setNoticeMsg('Webhook tersimpan dengan validasi proteksi SSRF.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Webhook ditolak.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectBatteryMode = async (mode: BatteryMode) => {
    if (!onChangeBatteryMode) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await onChangeBatteryMode(mode);
      await loadAll();
      setNoticeMsg(
        isId
          ? `Mode performa & baterai diubah ke ${mode}.`
          : `Battery & performance mode set to ${mode}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah mode baterai.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteWebhook = async () => {
    if (!pendingDeleteWebhook) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.deleteWebhook(pendingDeleteWebhook.id);
      setWebhooks(next);
      setNoticeMsg(`Webhook "${pendingDeleteWebhook.name}" dihapus.`);
      setPendingDeleteWebhook(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus webhook.');
    } finally {
      setBusy(false);
    }
  };

  const tabDefinitions: Array<{
    id: SystemControlTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'monitor', label: isId ? 'Runtime' : 'Monitor', icon: Cpu },
    { id: 'activity', label: isId ? 'Aktivitas' : 'Activity', icon: Activity },
    { id: 'recovery', label: isId ? 'Pemulihan' : 'Recovery', icon: LifeBuoy },
    { id: 'migration', label: isId ? 'Migrasi' : 'Migration', icon: FolderLock },
    { id: 'settings', label: isId ? 'Setelan' : 'Settings', icon: Settings },
    { id: 'permissions', label: isId ? 'Izin Aplikasi' : 'Permissions', icon: ShieldCheck },
    { id: 'assets', label: isId ? 'Aset Gambar' : 'Assets', icon: ImageIcon },
    { id: 'analytics', label: isId ? 'Analitik' : 'Analytics', icon: BarChart3 },
    { id: 'security', label: isId ? 'Keamanan' : 'Security', icon: ShieldCheck },
    { id: 'webhooks', label: 'Webhooks', icon: Webhook },
  ];

  const fallbackBotInfo: BotRuntimeInfo = info ?? {
    isMock,
    runtimeLabel: isMock ? 'Mock Preview' : 'Node.js Runtime',
    runtimeEnvironment: isMock ? 'MOCK_PREVIEW' : 'NODE_BACKEND',
    sourceRepository: '',
    connectionState: 'DISCONNECTED',
    connectedPhone: null,
    connectedName: null,
    connectedJid: null,
    sessionExists: false,
    sessionDirectory: 'core_bot/auth_info_baileys',
    lastQrData: null,
    lastPairingCode: null,
    lastUpdatedAtMs: Date.now(),
    lastError: null,
    stats: {
      storiesRead: 0,
      storiesLiked: 0,
      mediaDownloaded: 0,
      viewOnceCaptured: 0,
      callsRejected: 0,
      groupKicks: 0,
      storiesPosted: 0,
      messagesIn: 0,
      messagesOut: 0,
    },
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-extrabold text-[#F1F5F9]">
              {isId ? 'Pusat Sistem & Kontrol CUYARA Core' : 'CUYARA Core System Control'}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {isId
                ? 'Monitor runtime Node.js, aktivitas nyata, pemulihan insiden, migrasi terenkripsi AES-256-GCM, preferensi aplikasi, keamanan LAN, dan webhook.'
                : 'Node.js runtime monitor, observed activity, incident recovery, AES-256-GCM encrypted migration, app preferences, LAN security, and webhooks.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenTechnicalDrawer && (
              <button
                type="button"
                onClick={() => onOpenTechnicalDrawer('runtime')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-3 py-1.5 text-xs font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22"
              >
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Inspector Teknis' : 'Technical Drawer'}</span>
              </button>
            )}
            {!isMock && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadAll()}
                aria-label="Refresh monitor"
                className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-2 text-[#94A3B8] hover:border-[#10B981]/50 hover:text-[#F1F5F9] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-[#10B981]' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Control Center Sub-navigation */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-[#1E293B] bg-[#070B12] p-1.5">
          {tabDefinitions.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#10B981] text-[#052E16]'
                    : 'text-[#94A3B8] hover:bg-[#131D2E] hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                : 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
            }`}
          >
            {errorMsg ? (
              <XCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {/* TAB: ACTIVITY MONITOR */}
      {currentTab === 'activity' && (
        <ActivityMonitorSection
          language={language}
          logs={logs}
          analytics={effectiveAnalytics}
          systemMonitor={effectiveMonitor}
          onRefreshAnalytics={isMock ? undefined : loadAll}
        />
      )}

      {/* TAB: ERROR & RECOVERY CENTER */}
      {currentTab === 'recovery' && (
        <ErrorRecoveryCenterSection
          language={language}
          botInfo={fallbackBotInfo}
          localRuntimeStatus={localRuntimeStatus}
          reliabilitySnap={effectiveReliability}
          pluginSnapshot={pluginSnapshot}
          onProbeBackend={onProbeBackend ?? loadAll}
          onReconnectWhatsApp={onReconnectWhatsApp ?? (async () => {})}
          onRestartLocalRuntime={onRestartLocalRuntime}
          onOpenMigration={() => setCurrentTab('migration')}
        />
      )}

      {/* TAB: APPLICATION SETTINGS */}
      {currentTab === 'settings' && (
        <CoreSettingsPanel
          language={language}
          preferences={effectivePrefs}
          onUpdatePreferences={onUpdatePreferences ?? (() => {})}
          onResetPreferences={onResetPreferences ?? (() => {})}
          config={config ?? DEFAULT_AUTOREADSTORY_CONFIG}
          onUpdateConfig={onUpdateConfig ?? (async () => {})}
          onOpenTechnicalDrawer={onOpenTechnicalDrawer ?? (() => {})}
          onOpenMigrationTab={() => setCurrentTab('migration')}
          onOpenDiagnostics={onOpenDiagnostics}
          onOpenAbout={onOpenAbout}
        />
      )}

      {/* TAB: ENCRYPTED CONFIGURATION MIGRATION */}
      {currentTab === 'migration' &&
        (isMock ? (
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-2">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              {isId ? 'Migrasi Konfigurasi Terenkripsi' : 'Encrypted Configuration Migration'}
            </h3>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              {isId
                ? 'Ekspor dan impor konfigurasi terenkripsi AES-256-GCM memerlukan backend Node.js aktif agar validasi skema, dekripsi, dan penulisan terisolasi berjalan aman.'
                : 'AES-256-GCM encrypted export/import requires the active Node.js backend.'}
            </p>
          </section>
        ) : (
          <EncryptedConfigMigrationPanel
            language={language}
            onSyncConfigState={async () => {
              await onSyncConfigState();
              await loadAll();
            }}
          />
        ))}

      {/* MOCK FALLBACK FOR BACKEND-ONLY TABS */}
      {isMock &&
        (currentTab === 'monitor' ||
          currentTab === 'analytics' ||
          currentTab === 'security' ||
          currentTab === 'webhooks') && (
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-2">
            <h3 className="font-display text-lg font-bold text-[#F1F5F9]">
              System Monitor, Analytics, Security &amp; Webhooks
            </h3>
            <p className="text-sm text-[#94A3B8]">
              {isId
                ? 'Telemetri memori Node.js, audit keamanan, backup JSON, dan webhook SSRF-safe memerlukan backend Node.js aktif. Gunakan tab Aktivitas, Pemulihan, atau Setelan di atas untuk simulasi preview.'
                : 'Node.js memory telemetry, security audit, backups, and SSRF-safe webhooks require an active backend.'}
            </p>
          </section>
        )}

      {/* TAB: MONITOR */}
      {!isMock && currentTab === 'monitor' && !effectiveMonitor && (
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              {loading
                ? isId
                  ? 'Memuat Telemetri Runtime Node.js...'
                  : 'Loading Node.js Runtime Telemetry...'
                : isId
                  ? 'Telemetri Runtime Belum Tersedia'
                  : 'Runtime Telemetry Unavailable'}
            </h3>
            <p className="text-xs text-[#94A3B8]">
              {loading
                ? isId
                  ? 'Mengambil snapshot memori, thermal, antrean worker, dan koneksi loopback.'
                  : 'Fetching live memory, thermal, worker queue, and loopback snapshot.'
                : isId
                  ? 'Pastikan backend CUYARA Core berjalan lalu muat ulang snapshot monitor.'
                  : 'Ensure the CUYARA Core backend is reachable and retry loading the monitor snapshot.'}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? (isId ? 'Memuat...' : 'Loading...') : isId ? 'Muat Ulang' : 'Retry'}</span>
          </button>
        </section>
      )}
      {!isMock && currentTab === 'monitor' && effectiveMonitor && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <p className="text-[11px] uppercase text-[#94A3B8]">Node RSS / Heap</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums">
                {effectiveMonitor.memoryRssMb} / {effectiveMonitor.heapUsedMb} MB
              </p>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <p className="text-[11px] uppercase text-[#94A3B8]">OS Free / Total RAM</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums">
                {effectiveMonitor.systemFreeMb} / {effectiveMonitor.systemTotalMb} MB
              </p>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <p className="text-[11px] uppercase text-[#94A3B8]">Storage data/</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#34D399] tabular-nums">
                {formatBytes(effectiveMonitor.storageUsedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <p className="text-[11px] uppercase text-[#94A3B8]">Connected Uptime</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#22D3EE] tabular-nums">
                {Math.floor(effectiveMonitor.uptimeMs / 1000)}s
              </p>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#1E293B]">
                <Activity className="h-4 w-4 text-[#10B981]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Runtime Environment &amp; Active Queues
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono">
                <span className="text-[#94A3B8]">CUYARA Core:</span>
                <span className="text-[#F1F5F9]">v{effectiveMonitor.cuyaraCoreVersion}</span>
                <span className="text-[#94A3B8]">Baileys Locked:</span>
                <span className="text-[#F1F5F9]">{effectiveMonitor.baileysVersion}</span>
                <span className="text-[#94A3B8]">Node.js:</span>
                <span className="text-[#F1F5F9]">
                  {effectiveMonitor.nodeVersion} ({effectiveMonitor.platform}/
                  {effectiveMonitor.arch})
                </span>
                <span className="text-[#94A3B8]">Active Scheduler:</span>
                <span className="text-[#F1F5F9] tabular-nums">
                  {effectiveMonitor.activeQueues.scheduler}
                </span>
                <span className="text-[#94A3B8]">Active Workflows:</span>
                <span className="text-[#F1F5F9] tabular-nums">
                  {effectiveMonitor.activeQueues.workflows}
                </span>
                <span className="text-[#94A3B8]">Active Webhooks:</span>
                <span className="text-[#F1F5F9] tabular-nums">
                  {effectiveMonitor.activeQueues.webhooks}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#F1F5F9] border-b border-[#1E293B] pb-2">
                Deteksi Dependensi &amp; Kapabilitas
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {Object.entries(effectiveMonitor.dependencies).map(([k, ok]) => (
                  <span
                    key={k}
                    className={`rounded border px-2.5 py-1 font-mono text-[11px] ${
                      ok
                        ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                        : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8]'
                    }`}
                  >
                    {k}: {ok ? 'READY' : 'UNSET'}
                  </span>
                ))}
                {onOpenAiSettings && (
                  <button
                    type="button"
                    onClick={onOpenAiSettings}
                    className="rounded border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22"
                  >
                    Atur Gemini Global →
                  </button>
                )}
              </div>
              <p className="text-[#94A3B8]">
                {effectiveMonitor.runtimeCapabilities.docxConversionNote}
              </p>
              <p className="text-[#94A3B8]">
                {effectiveMonitor.runtimeCapabilities.qrMediaUrlNote}
              </p>
              <p className="text-[#94A3B8]">
                {effectiveMonitor.runtimeCapabilities.stickerAudioEngineNote}
              </p>
            </div>
          </section>

          {/* Power & Thermal Governor */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-4 w-4 text-[#10B981]" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Power &amp; Thermal Governor (Android Performance Mode)
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
                    Atur konkurensi worker &amp; interval scheduler agar hemat baterai dan mencegah
                    overheat saat bot berjalan 24/7.
                  </p>
                </div>
              </div>
              {effectiveMonitor.powerThermal && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[11px] font-semibold ${
                      effectiveMonitor.powerThermal.thermalState === 'CRITICAL'
                        ? 'border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FB7185]'
                        : effectiveMonitor.powerThermal.thermalState === 'HIGH'
                        ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]'
                        : effectiveMonitor.powerThermal.thermalState === 'MODERATE'
                        ? 'border-[#06B6D4]/45 bg-[#06B6D4]/10 text-[#22D3EE]'
                        : 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                    }`}
                  >
                    <Thermometer className="h-3 w-3" />
                    <span>Thermal: {effectiveMonitor.powerThermal.thermalState}</span>
                  </span>
                  <span className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 font-mono text-[11px] text-[#94A3B8]">
                    Android OS: {effectiveMonitor.powerThermal.androidThermalStatus}
                  </span>
                </div>
              )}
            </div>

            {onChangeBatteryMode && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      mode: 'BATTERY_SAVER' as BatteryMode,
                      title: 'Hemat Baterai',
                      desc: 'Interval scheduler 45s, konkurensi minimal (1 worker), prioritas efisiensi daya.',
                    },
                    {
                      mode: 'BALANCED' as BatteryMode,
                      title: 'Seimbang (Default)',
                      desc: 'Scheduler adaptif 15s, konkurensi optimal untuk stabilitas & daya tahan 24 jam.',
                    },
                    {
                      mode: 'PERFORMANCE' as BatteryMode,
                      title: 'Performa Penuh',
                      desc: 'Scheduler cepat 10s, antrean paralel maksimal (tetap dibatasi otomatis jika panas).',
                    },
                  ] as const
                ).map((item) => {
                  const activeMode =
                    (effectiveMonitor.powerThermal?.batteryMode ?? batteryMode) === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSelectBatteryMode(item.mode)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        activeMode
                          ? 'border-[#10B981] bg-[#10B981]/12'
                          : 'border-[#1E293B] bg-[#070B12] hover:border-[#334155]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#F1F5F9]">
                          {item.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            activeMode
                              ? 'bg-[#10B981] text-[#052E16]'
                              : 'bg-[#0E1523] text-[#94A3B8]'
                          }`}
                        >
                          {item.mode}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#94A3B8] leading-relaxed">
                        {item.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {effectiveMonitor.powerThermal && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono">
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Scheduler Interval</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {(effectiveMonitor.powerThermal.schedulerIntervalMs / 1000).toFixed(0)}s
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Thermal Throttling</p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      effectiveMonitor.powerThermal.thermalThrottled
                        ? 'text-[#FBBF24]'
                        : 'text-[#34D399]'
                    }`}
                  >
                    {effectiveMonitor.powerThermal.thermalThrottled ? 'ACTIVE' : 'NORMAL'}
                  </p>
                  {effectiveMonitor.powerThermal.reason && (
                    <p
                      className="mt-0.5 text-[10px] text-[#94A3B8] truncate"
                      title={effectiveMonitor.powerThermal.reason}
                    >
                      {effectiveMonitor.powerThermal.reason}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Suhu &amp; Baterai</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {effectiveMonitor.powerThermal.lastTemperatureC !== null
                      ? `${effectiveMonitor.powerThermal.lastTemperatureC}°C`
                      : '--'}{' '}
                    ·{' '}
                    {effectiveMonitor.powerThermal.lastBatteryPercent !== null
                      ? `${effectiveMonitor.powerThermal.lastBatteryPercent}%`
                      : '--'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Non-Essential Deferral</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {effectiveMonitor.powerThermal.nonEssentialPaused ? 'DEFERRED' : 'RUNNING'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#94A3B8] tabular-nums">
                    bg {effectiveMonitor.powerThermal.deferredBackgroundTasks} · media{' '}
                    {effectiveMonitor.powerThermal.deferredStoryDownloads}
                  </p>
                </div>
              </div>
            )}
          </section>

          {effectiveMonitor.performance && (
            <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2">
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Performa &amp; Latency Runtime
                </h3>
                <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                  Rate-limited publik: {effectiveMonitor.performance.rateLimitedCommands}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    ['story', 'Story Queue'],
                    ['media', 'Media Worker'],
                    ['background', 'Background Worker'],
                    ['aiReply', 'AI Reply Queue'],
                  ] as const
                ).map(([qKey, label]) => {
                  const q = effectiveMonitor.performance!.queues[qKey];
                  return (
                    <div
                      key={qKey}
                      className={`rounded-lg border p-3 font-mono ${
                        q.backlogged
                          ? 'border-[#F59E0B]/55 bg-[#F59E0B]/8'
                          : 'border-[#1E293B] bg-[#070B12]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[11px] text-[#94A3B8]">{label}</p>
                        {q.backlogged && (
                          <span className="rounded border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-1 py-0.5 text-[9px] font-bold text-[#FBBF24]">
                            BACKLOG
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                        {q.active}/{q.concurrency} aktif · {q.pending} antre
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#94A3B8] tabular-nums">
                        ok {q.completed} · fail {q.failed} · to {q.timedOut ?? 0} · rty {q.retried ?? 0}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#22D3EE] tabular-nums">
                        avg {q.avgExecMs ?? 0}ms · p95 {q.p95ExecMs ?? 0}ms
                        {(q.oldestPendingAgeMs ?? 0) > 0
                          ? ` · wait ${((q.oldestPendingAgeMs ?? 0) / 1000).toFixed(1)}s`
                          : ''}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#1E293B] bg-[#070B12]">
                <table className="w-full text-left font-mono text-[11px] tabular-nums">
                  <thead className="border-b border-[#1E293B] text-[#94A3B8]">
                    <tr>
                      <th className="px-3 py-2">Kategori</th>
                      <th className="px-3 py-2 text-right">Hit</th>
                      <th className="px-3 py-2 text-right">Avg (ms)</th>
                      <th className="px-3 py-2 text-right">P95 (ms)</th>
                      <th className="px-3 py-2 text-right">Max (ms)</th>
                      <th className="px-3 py-2 text-right">Last (ms)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/60 text-[#F1F5F9]">
                    {(
                      [
                        'MESSAGE_INCOMING',
                        'COMMAND_LIGHT',
                        'COMMAND_MEDIA',
                        'COMMAND_AI',
                        'AI_AUTO_REPLY',
                        'STORY_WATCHER',
                        'BACKGROUND_MEDIA',
                      ] as const
                    ).map((cat) => {
                      const row = effectiveMonitor.performance!.categories[cat];
                      if (!row) return null;
                      return (
                        <tr key={cat}>
                          <td className="px-3 py-1.5 text-[#22D3EE]">{cat}</td>
                          <td className="px-3 py-1.5 text-right">{row.count}</td>
                          <td className="px-3 py-1.5 text-right">{row.avgMs}</td>
                          <td className="px-3 py-1.5 text-right">{row.p95Ms}</td>
                          <td className="px-3 py-1.5 text-right">{row.maxMs}</td>
                          <td className="px-3 py-1.5 text-right">{row.lastMs}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {info && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono pt-1">
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                    <p className="text-[10px] text-[#94A3B8]">Recovery Status</p>
                    <p
                      className={`mt-1 text-sm font-bold ${
                        info.reconnectRecoveryStatus === 'EXHAUSTED'
                          ? 'text-[#FB7185]'
                          : info.reconnectRecoveryStatus === 'WAITING_NETWORK'
                          ? 'text-[#22D3EE]'
                          : info.reconnectRecoveryStatus === 'RECONNECTING'
                          ? 'text-[#FBBF24]'
                          : info.reconnectRecoveryStatus === 'RECOVERED'
                          ? 'text-[#34D399]'
                          : 'text-[#F1F5F9]'
                      }`}
                    >
                      {info.reconnectRecoveryStatus ?? 'IDLE'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                    <p className="text-[10px] text-[#94A3B8]">Reconnect Attempts</p>
                    <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                      #{info.reconnectAttempts ?? 0}
                      {info.networkState ? ` · ${info.networkState}` : ''}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                    <p className="text-[10px] text-[#94A3B8]">Slow Handler (&ge;1.5s)</p>
                    <p className="mt-1 text-sm font-bold text-[#FBBF24] tabular-nums">
                      {info.latencySummary?.slowHandlersCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                    <p className="text-[10px] text-[#94A3B8]">Last Disconnect / Reason</p>
                    <p
                      className="mt-1 text-[11px] font-semibold text-[#F1F5F9] truncate"
                      title={info.lastReconnectReason ?? undefined}
                    >
                      {info.lastReconnectReason ||
                        (info.lastRecoveredAtMs
                          ? `Recovered ${formatIndonesianTimeOnly(info.lastRecoveredAtMs)}`
                          : '-')}
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* CORE-INTELLIGENCE-01: Runtime Self-Healing & Per-Account Recovery Isolation */}
          {intelligence && (
            <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                      Runtime Intelligence &amp; Self-Healing
                    </h3>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${
                        intelligence.healthGrade === 'OPTIMAL'
                          ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                          : intelligence.healthGrade === 'DEGRADED'
                            ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]'
                            : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                      }`}
                    >
                      Score {intelligence.healthScore}/100 ({intelligence.healthGrade})
                    </span>
                    {intelligence.diagnosis && (
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${
                          intelligence.diagnosis.status === 'HEALTHY'
                            ? 'border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]'
                            : intelligence.diagnosis.status === 'RECOVERING' ||
                                intelligence.diagnosis.status === 'HIGH_LOAD'
                              ? 'border-[#22D3EE]/45 bg-[#06B6D4]/12 text-[#22D3EE]'
                              : intelligence.diagnosis.status === 'DEGRADED'
                                ? 'border-[#F59E0B]/50 bg-[#F59E0B]/12 text-[#FBBF24]'
                                : 'border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FB7185]'
                        }`}
                      >
                        Diagnosis: {intelligence.diagnosis.status}
                      </span>
                    )}
                    {intelligence.crashLoopProtection.locked && (
                      <span className="rounded border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FB7185]">
                        CRASH-LOOP LOCKED
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    Monitor event-loop lag, tekanan memori, backoff eksponensial, isolasi crash per akun, diagnosis runtime kontekstual, dan laporan diagnostik tersanitasi.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleIntelligenceRecover('AUTO')}
                    className="rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
                  >
                    Auto-Heal Runtime
                  </button>
                  {intelligence.crashLoopProtection.locked && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleOverrideCrashLoop()}
                      className="rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3 py-1.5 font-semibold text-[#FBBF24] hover:bg-[#F59E0B]/25 disabled:opacity-50"
                    >
                      Buka Kunci Crash-Loop
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDownloadDiagnostics()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-3 py-1.5 font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh Diagnostik JSON</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 font-mono">
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Event Loop Lag</p>
                  <p className="mt-1 text-sm font-bold text-[#22D3EE] tabular-nums">
                    {intelligence.resources.eventLoopLagMs} ms
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Heap &amp; RSS RAM</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {intelligence.resources.heapUsedMb} / {intelligence.resources.memoryRssMb} MB
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">CPU &amp; Load (1m)</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {intelligence.resources.cpuPercent}% · {intelligence.resources.loadAvg1m.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">WhatsApp Accounts</p>
                  <p className="mt-1 text-sm font-bold text-[#34D399] tabular-nums">
                    {intelligence.subsystems.waConnectedAccounts}/{intelligence.subsystems.waTotalAccounts} online
                    {(intelligence.subsystems.waOfflineAccounts ?? 0) > 0 && (
                      <span className="ml-1.5 text-xs font-normal text-[#FBBF24]">
                        ({intelligence.subsystems.waOfflineAccounts} net-wait)
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Backpressure</p>
                  <p
                    className={`mt-1 text-sm font-bold tabular-nums ${
                      intelligence.backpressure?.level === 'CRITICAL'
                        ? 'text-[#FB7185]'
                        : intelligence.backpressure?.level === 'HIGH' ||
                            intelligence.backpressure?.level === 'ELEVATED'
                          ? 'text-[#FBBF24]'
                          : 'text-[#34D399]'
                    }`}
                  >
                    {intelligence.backpressure?.level ?? 'NORMAL'}
                  </p>
                  {intelligence.backpressure && (
                    <p
                      className="mt-0.5 text-[10px] text-[#94A3B8] truncate"
                      title={intelligence.backpressure.reason}
                    >
                      caps s:{intelligence.backpressure.concurrencyCaps.story} m:
                      {intelligence.backpressure.concurrencyCaps.media} b:
                      {intelligence.backpressure.concurrencyCaps.background} ai:
                      {intelligence.backpressure.concurrencyCaps.aiReply}
                    </p>
                  )}
                </div>
              </div>

              {intelligence.diagnosis && (
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xs font-bold text-[#F1F5F9]">
                        Operational Diagnosis:
                      </span>
                      <span className="font-mono text-xs text-[#22D3EE]">
                        {intelligence.diagnosis.summary}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                      API avg {intelligence.apiLatency.avgMs}ms · p95 {intelligence.apiLatency.p95Ms}ms
                      {intelligence.diagnosis.previousStatus
                        ? ` · Prev: ${intelligence.diagnosis.previousStatus}`
                        : ''}
                      {intelligence.diagnosis.changedAtMs
                        ? ` (${formatIndonesianTimeOnly(intelligence.diagnosis.changedAtMs)})`
                        : ''}
                    </span>
                  </div>
                  {intelligence.diagnosis.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {intelligence.diagnosis.reasons.map((reason, rIdx) => (
                        <span
                          key={rIdx}
                          className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-0.5 text-[11px] text-[#CBD5E1]"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {intelligence.queueSummary && (
                <div className="space-y-3 rounded-lg border border-[#1E293B] bg-[#070B12] p-4 font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2">
                    <span className="font-display text-xs font-bold text-[#F1F5F9]">
                      Queue &amp; Worker Intelligence (Backend Live)
                    </span>
                    <span className="text-[10px] text-[#94A3B8] tabular-nums">
                      Sockets {intelligence.queueSummary.activeSockets} · Listeners{' '}
                      {intelligence.queueSummary.attachedListeners} · Success{' '}
                      {intelligence.queueSummary.successRatePercent}% · Non-TO Fail{' '}
                      {intelligence.queueSummary.failureExcludingTimeoutRatePercent ??
                        intelligence.queueSummary.failureRatePercent}% · Timeout{' '}
                      {intelligence.queueSummary.timeoutRatePercent}%
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Queued / Active</p>
                      <p className="mt-0.5 text-xs font-bold text-[#22D3EE] tabular-nums">
                        {intelligence.queueSummary.queuedTotal} / {intelligence.queueSummary.activeTotal}
                      </p>
                    </div>
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Completed / Failed</p>
                      <p className="mt-0.5 text-xs font-bold text-[#34D399] tabular-nums">
                        {intelligence.queueSummary.completedTotal} /{' '}
                        <span className="text-[#FB7185]">
                          {intelligence.queueSummary.failedTotal}
                        </span>
                      </p>
                    </div>
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Timeout / Retry</p>
                      <p className="mt-0.5 text-xs font-bold text-[#FBBF24] tabular-nums">
                        {intelligence.queueSummary.timedOutTotal} / {intelligence.queueSummary.retriedTotal}
                      </p>
                    </div>
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Dedup / Cancel</p>
                      <p className="mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums">
                        {intelligence.queueSummary.deduplicatedTotal} /{' '}
                        {intelligence.queueSummary.cancelledTotal}
                      </p>
                    </div>
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Wait / Oldest Age</p>
                      <p className="mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums">
                        {intelligence.queueSummary.avgWaitMs}ms /{' '}
                        {(intelligence.queueSummary.oldestPendingAgeMs / 1000).toFixed(1)}s
                      </p>
                    </div>
                    <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2">
                      <p className="text-[10px] text-[#94A3B8]">Exec Avg / P95</p>
                      <p className="mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums">
                        {intelligence.queueSummary.avgExecMs} / {intelligence.queueSummary.p95ExecMs} ms
                      </p>
                    </div>
                  </div>

                  {intelligence.queueSummary.bottlenecks.length > 0 && (
                    <div className="space-y-1.5 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/8 p-2.5 text-[11px]">
                      <p className="font-semibold text-[#FBBF24]">
                        Indikator Bottleneck &amp; Rekomendasi Antrean
                      </p>
                      {intelligence.queueSummary.bottlenecks.map((b) => (
                        <div key={b.id} className="text-[#F1F5F9]">
                          <span
                            className={`mr-1.5 font-bold ${
                              b.severity === 'CRITICAL' ? 'text-[#FB7185]' : 'text-[#FBBF24]'
                            }`}
                          >
                            [{b.severity}]
                          </span>
                          <span>{b.indicator}</span>
                          <span className="text-[#94A3B8]"> — {b.recommendationId}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {intelligence.queueSummary.perAccount.length > 0 && (
                    <div className="overflow-x-auto rounded border border-[#1E293B] bg-[#0E1523]">
                      <table className="w-full text-left text-[11px] tabular-nums">
                        <thead className="border-b border-[#1E293B] text-[#94A3B8]">
                          <tr>
                            <th className="px-2.5 py-1.5">Akun Bot</th>
                            <th className="px-2.5 py-1.5 text-right">Queue</th>
                            <th className="px-2.5 py-1.5 text-right">Active</th>
                            <th className="px-2.5 py-1.5 text-right">Done/Fail</th>
                            <th className="px-2.5 py-1.5 text-right">Timeout/Retry</th>
                            <th className="px-2.5 py-1.5 text-right">Avg/P95 ms</th>
                            <th className="px-2.5 py-1.5 text-right">Sock/List</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E293B]/60 text-[#F1F5F9]">
                          {intelligence.queueSummary.perAccount.map((acc) => (
                            <tr key={acc.botId}>
                              <td className="px-2.5 py-1.5">
                                <span className="text-[#22D3EE]">{acc.botLabel || acc.botId}</span>
                                {acc.backlogged && (
                                  <span className="ml-1.5 rounded border border-[#F59E0B]/45 px-1 text-[9px] text-[#FBBF24]">
                                    BACKLOG
                                  </span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">{acc.queued}</td>
                              <td className="px-2.5 py-1.5 text-right">{acc.active}</td>
                              <td className="px-2.5 py-1.5 text-right">
                                {acc.completed}/{acc.failed}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">
                                {acc.timedOut}/{acc.retried}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">
                                {acc.avgExecMs}/{acc.p95ExecMs}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">
                                {acc.activeSockets}/{acc.attachedListeners}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Per-Account Isolation Grid */}
              {intelligence.accountIsolation && Object.keys(intelligence.accountIsolation).length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-[#F1F5F9]">Isolasi Pemulihan Per-Akun</p>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.values(intelligence.accountIsolation).map((acc) => (
                      <div
                        key={acc.botId}
                        className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#F1F5F9]">{acc.botId}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              acc.locked
                                ? 'border-[#F43F5E]/50 text-[#FB7185]'
                                : acc.attemptsInWindow > 0
                                  ? 'border-[#F59E0B]/50 text-[#FBBF24]'
                                  : 'border-[#10B981]/45 text-[#34D399]'
                            }`}
                          >
                            {acc.locked
                              ? 'ISOLATED LOCK'
                              : `${acc.attemptsInWindow} fail · recovery ${acc.totalRecoveries}`}
                          </span>
                        </div>
                        {acc.lastError && (
                          <p className="text-[11px] text-[#94A3B8] truncate" title={acc.lastError}>
                            {acc.lastError}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleIntelligenceRecover('RECONNECT_WA', acc.botId)}
                            className="rounded border border-[#10B981]/45 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399] hover:bg-[#10B981]/20"
                          >
                            Reconnect Akun
                          </button>
                          {acc.locked && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleOverrideCrashLoop(acc.botId)}
                              className="rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-1 text-[11px] text-[#FBBF24]"
                            >
                              Unlock Akun
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(intelligence.deductions.length > 0 || intelligence.recommendations.length > 0) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-1">
                    <p className="font-semibold text-[#F1F5F9]">Faktor Penalti Kesehatan</p>
                    {intelligence.deductions.length === 0 ? (
                      <p className="text-[#34D399]">Tidak ada penalti kesehatan saat ini.</p>
                    ) : (
                      intelligence.deductions.map((d, idx) => (
                        <p key={idx} className="text-[11px] text-[#FBBF24]">
                          -{d.points} pts · {d.reasonId}
                        </p>
                      ))
                    )}
                  </div>
                  <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-1">
                    <p className="font-semibold text-[#F1F5F9]">Rekomendasi Otomatis</p>
                    {intelligence.recommendations.slice(0, 4).map((rec, idx) => (
                      <p key={rec.id || idx} className="text-[11px] text-[#94A3B8]">
                        • {rec.titleId}: {rec.detailId}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {intelligence.incidents.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#F1F5F9]">Riwayat Insiden &amp; Pemulihan Terbaru</p>
                  <div className="max-h-40 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                    {intelligence.incidents.slice(0, 10).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                        <div className="min-w-0">
                          <span
                            className={`font-mono font-semibold ${
                              item.outcome === 'SUCCESS' ? 'text-[#34D399]' : 'text-[#FB7185]'
                            }`}
                          >
                            [{item.actionTaken ?? item.subsystem}]
                          </span>{' '}
                          <span className="text-[#F1F5F9]">{item.message}</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#94A3B8] shrink-0 tabular-nums">
                          {formatIndonesianTimeOnly(item.timestampMs)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Incident Overview & End-to-End Job Trace Explorer */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <GitCommitHorizontal className="h-4 w-4 text-[#22D3EE]" />
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Incident Overview &amp; End-to-End Job Traces
                  </h3>
                  {incidentOverview && (
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        incidentOverview.recentFailedCount > 0
                          ? 'border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#FB7185]'
                          : 'border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]'
                      }`}
                    >
                      {incidentOverview.recentFailedCount} failed / {incidentOverview.totalTrackedTraces} tracked
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Pelacakan traceId, jobId, retry history, klasifikasi error berbasis bukti, dan timeline eksekusi terisolasi per akun.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter status job trace"
                  value={traceStatusFilter}
                  onChange={(e) => setTraceStatusFilter(e.target.value as JobTraceFinalStatus | 'ALL')}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                >
                  <option value="ALL">ALL STATUS</option>
                  <option value="FAILED">FAILED</option>
                  <option value="RETRYING">RETRYING</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
                <select
                  aria-label="Filter kategori error"
                  value={traceErrorCategoryFilter}
                  onChange={(e) =>
                    setTraceErrorCategoryFilter(e.target.value as CoreErrorCategory | 'ALL')
                  }
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                >
                  <option value="ALL">ALL ERROR CLASSES</option>
                  <option value="NETWORK_ERROR">NETWORK_ERROR</option>
                  <option value="WHATSAPP_DISCONNECTED">WHATSAPP_DISCONNECTED</option>
                  <option value="BAILEYS_ERROR">BAILEYS_ERROR</option>
                  <option value="TEMP_STORAGE_ERROR">TEMP_STORAGE_ERROR</option>
                  <option value="MEDIA_PROCESSING_ERROR">MEDIA_PROCESSING_ERROR</option>
                  <option value="TIMEOUT">TIMEOUT</option>
                  <option value="ABORTED">ABORTED</option>
                  <option value="RESOURCE_LIMIT">RESOURCE_LIMIT</option>
                  <option value="AUTHORIZATION_ERROR">AUTHORIZATION_ERROR</option>
                  <option value="PLUGIN_ERROR">PLUGIN_ERROR</option>
                  <option value="UNKNOWN_ERROR">UNKNOWN_ERROR</option>
                </select>
              </div>
            </div>

            {incidentOverview && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 font-mono">
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Tracked / Active</p>
                  <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
                    {incidentOverview.totalTrackedTraces} / {incidentOverview.activeCount}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Total Failures</p>
                  <p className="mt-1 text-sm font-bold text-[#FB7185] tabular-nums">
                    {incidentOverview.recentFailedCount}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Transient Retryable</p>
                  <p className="mt-1 text-sm font-bold text-[#FBBF24] tabular-nums">
                    {incidentOverview.retryableFailedCount}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Permanent Error</p>
                  <p className="mt-1 text-sm font-bold text-[#F43F5E] tabular-nums">
                    {incidentOverview.permanentFailedCount}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <p className="text-[10px] text-[#94A3B8]">Owner Action Req</p>
                  <p className="mt-1 text-sm font-bold text-[#22D3EE] tabular-nums">
                    {incidentOverview.ownerActionRequiredCount}
                  </p>
                </div>
              </div>
            )}

            {incidentOverview && Object.keys(incidentOverview.countsByCategory).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {Object.entries(incidentOverview.countsByCategory).map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setTraceErrorCategoryFilter(
                        traceErrorCategoryFilter === cat
                          ? 'ALL'
                          : (cat as CoreErrorCategory)
                      )
                    }
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                      traceErrorCategoryFilter === cat
                        ? 'border-[#22D3EE] bg-[#06B6D4]/20 text-[#22D3EE]'
                        : 'border-[#F43F5E]/35 bg-[#F43F5E]/10 text-[#FB7185] hover:border-[#F43F5E]'
                    }`}
                  >
                    {cat}: {count}
                  </button>
                ))}
              </div>
            )}

            {traceErrorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-[11px] text-[#FB7185]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{traceErrorMsg}</span>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
              {loading && !traceSnapshot ? (
                <p className="p-4 font-mono text-[11px] text-[#94A3B8]">
                  Memuat job trace dan klasifikasi insiden...
                </p>
              ) : !traceSnapshot || traceSnapshot.traces.length === 0 ? (
                <p className="p-4 text-[11px] text-[#94A3B8]">
                  Belum ada job trace yang cocok dengan filter aktif.
                </p>
              ) : (
                traceSnapshot.traces.map((tr) => (
                  <button
                    key={tr.traceId}
                    type="button"
                    onClick={() => void handleOpenTraceDetail(tr)}
                    className="w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[#131D2E]/80"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            tr.finalStatus === 'COMPLETED'
                              ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                              : tr.finalStatus === 'FAILED'
                                ? 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                                : tr.finalStatus === 'CANCELLED'
                                  ? 'border-[#64748B]/45 bg-[#64748B]/10 text-[#CBD5E1]'
                                  : 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]'
                          }`}
                        >
                          {tr.finalStatus}
                        </span>
                        <span className="font-semibold text-[#F1F5F9]">{tr.jobType}</span>
                        <span className="text-[#22D3EE]">{tr.botId}</span>
                        <span className="text-[#94A3B8]">{tr.traceId}</span>
                        {tr.retryCount > 0 && (
                          <span className="rounded border border-[#F59E0B]/45 px-1 text-[10px] text-[#FBBF24]">
                            retry x{tr.retryCount}
                          </span>
                        )}
                        {tr.errorClassification && (
                          <span className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-1.5 py-0.5 text-[10px] text-[#FB7185]">
                            {tr.errorClassification.category} · {tr.errorClassification.disposition}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                        {tr.durationMs !== null ? `${tr.durationMs}ms · ` : ''}
                        {formatIndonesianTimeOnly(tr.startedAtMs)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-[#94A3B8]">
                      Stage: <span className="font-mono text-[#CBD5E1]">{tr.stage}</span>
                      {tr.errorClassification?.sanitizedMessage
                        ? ` — ${tr.errorClassification.sanitizedMessage}`
                        : tr.timeline[tr.timeline.length - 1]?.message
                          ? ` — ${tr.timeline[tr.timeline.length - 1].message}`
                          : ''}
                    </p>
                  </button>
                ))
              )}
            </div>
          </section>

          {/* Unified Telemetry Event Bus Stream */}
          {telemetrySnap && (
            <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Unified Telemetry Event Bus ({telemetrySnap.totalRecorded} recorded)
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
                    Aliran telemetri terpusat dari WhatsApp, Runtime, Workflow, Plugin, LAN Remote, AI Assistant, dan Keamanan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={telemetrySourceFilter}
                    onChange={(e) => setTelemetrySourceFilter(e.target.value as TelemetryEventSource | 'ALL')}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                  >
                    <option value="ALL">ALL SOURCES</option>
                    <option value="RUNTIME">RUNTIME</option>
                    <option value="RECOVERY">RECOVERY</option>
                    <option value="WATCHDOG">WATCHDOG</option>
                    <option value="WHATSAPP">WHATSAPP</option>
                    <option value="WORKFLOW">WORKFLOW</option>
                    <option value="PLUGIN">PLUGIN</option>
                    <option value="REMOTE_LAN">REMOTE_LAN</option>
                    <option value="AI_ASSISTANT">AI_ASSISTANT</option>
                    <option value="SECURITY">SECURITY</option>
                    <option value="BUSINESS">BUSINESS</option>
                    <option value="SYSTEM">SYSTEM</option>
                  </select>
                  <select
                    value={telemetrySeverityFilter}
                    onChange={(e) => setTelemetrySeverityFilter(e.target.value as TelemetryEventSeverity | 'ALL')}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                  >
                    <option value="ALL">ALL LEVELS</option>
                    <option value="INFO">INFO</option>
                    <option value="WARN">WARN</option>
                    <option value="ERROR">ERROR</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                {telemetrySnap.events.length === 0 ? (
                  <p className="p-4 text-[#94A3B8]">Belum ada telemetry event pada filter ini.</p>
                ) : (
                  telemetrySnap.events.map((ev: CoreTelemetryEvent) => (
                    <div key={ev.id} className="flex items-start justify-between gap-3 px-3 py-2 text-[11px]">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              ev.severity === 'CRITICAL' || ev.severity === 'ERROR'
                                ? 'border-[#F43F5E]/45 text-[#FB7185]'
                                : ev.severity === 'WARN'
                                  ? 'border-[#F59E0B]/45 text-[#FBBF24]'
                                  : 'border-[#06B6D4]/45 text-[#22D3EE]'
                            }`}
                          >
                            {ev.source}:{ev.severity}
                          </span>
                          <span className="text-[#34D399]">{ev.eventType}</span>
                          {ev.botId && <span className="text-[#94A3B8]">bot={ev.botId}</span>}
                        </div>
                        <p className="text-[#F1F5F9] break-words">{ev.message}</p>
                      </div>
                      <span className="font-mono text-[10px] text-[#94A3B8] shrink-0 tabular-nums">
                        {formatIndonesianTimeOnly(ev.timestampMs)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB: ANALYTICS */}
      {!isMock && currentTab === 'analytics' && !effectiveAnalytics && (
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              {loading
                ? isId
                  ? 'Memuat Analitik Aktivitas Aktual...'
                  : 'Loading Observed Analytics...'
                : isId
                  ? 'Snapshot Analitik Belum Tersedia'
                  : 'Analytics Snapshot Unavailable'}
            </h3>
            <p className="text-xs text-[#94A3B8]">
              {loading
                ? isId
                  ? 'Mengambil metrik pesan, story, moderasi, QR/PDF, dan webhook langsung dari runtime.'
                  : 'Fetching live message, story, moderation, QR/PDF, and webhook counters.'
                : isId
                  ? 'Klik Muat Ulang untuk menyinkronkan statistik terbaru dari server CUYARA Core.'
                  : 'Click Retry to sync latest counters from the CUYARA Core server.'}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? (isId ? 'Memuat...' : 'Loading...') : isId ? 'Muat Ulang' : 'Retry'}</span>
          </button>
        </section>
      )}
      {!isMock && currentTab === 'analytics' && effectiveAnalytics && (
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <h3 className="font-display text-base font-bold text-[#F1F5F9]">
            Analitik Aktivitas Bot (Data Aktual Server)
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {[
              ['Pesan Masuk', effectiveAnalytics.messagesIn],
              ['Pesan Keluar', effectiveAnalytics.messagesOut],
              ['Story Dibaca', effectiveAnalytics.storiesRead],
              ['Story Disukai', effectiveAnalytics.storiesLiked],
              ['Media Diunduh', effectiveAnalytics.mediaDownloaded],
              ['View-Once', effectiveAnalytics.viewOnceCaptured],
              ['Anti-Delete', effectiveAnalytics.antiDeleteTriggered],
              ['Anti-Edit', effectiveAnalytics.antiEditTriggered],
              ['Prioritas Forward', effectiveAnalytics.priorityForwarded],
              ['Stiker Dibuat', effectiveAnalytics.stickersCreated],
              ['Auto-Reply', effectiveAnalytics.autoRepliesSent],
              ['Terjadwal Terkirim', effectiveAnalytics.scheduledSent],
              ['Workflow Run', effectiveAnalytics.workflowsExecuted],
              ['QR Dibuat', effectiveAnalytics.qrGenerated],
              ['PDF Dibuat', effectiveAnalytics.pdfGenerated],
              ['Webhook Terkirim', effectiveAnalytics.webhooksDispatched],
              ['Keyword Alerts', effectiveAnalytics.keywordAlertsTriggered],
              ['Log Error', effectiveAnalytics.errorsCount],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3"
              >
                <p className="text-[11px] text-[#94A3B8]">{label}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums">
                  {val}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: SECURITY & LEGACY BACKUP */}
      {!isMock && currentTab === 'security' && (
        <div className="space-y-6">
          <LocalSecurityLanPanel
            onOwnerStatusChanged={onOwnerStatusChanged}
            onLocked={onOwnerLocked}
          />
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3">
                <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                  Backup &amp; Restore Konfigurasi JSON
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentTab('migration')}
                    className="rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22"
                  >
                    Migrasi Terenkripsi →
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateBackup()}
                    className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]"
                  >
                    + Buat Backup JSON
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Backup mengekspor konfigurasi, prioritas, routing, workflow, alert, dan template —{' '}
                <strong className="text-[#F1F5F9]">tanpa menyertakan</strong> folder kredensial{' '}
                <code className="font-mono text-[#22D3EE]">auth_info_baileys</code> atau secret API.
              </p>

              <div className="max-h-44 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                {backups.length === 0 ? (
                  <p className="p-4 text-xs text-[#94A3B8]">Belum ada file backup.</p>
                ) : (
                  backups.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[#F1F5F9] truncate">{b.fileName}</p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {b.sizeLabel} · {formatIndonesianDateTime(b.createdAtMs)}
                        </p>
                      </div>
                      <a
                        href={buildAuthenticatedMediaUrl(
                          `/api/bot/backups/${encodeURIComponent(b.id)}/download`,
                          { download: true }
                        )}
                        className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-[11px] font-medium text-[#22D3EE] hover:border-[#06B6D4]/60"
                      >
                        <Download className="h-3 w-3" />
                        <span>JSON</span>
                      </a>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2 border-t border-[#1E293B] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F1F5F9]">
                    Restore dari Backup JSON
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#22D3EE] hover:text-[#10B981]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Pilih File .json</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setRestoreJson(await f.text());
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={4}
                  value={restoreJson}
                  onChange={(e) => setRestoreJson(e.target.value)}
                  placeholder="Tempel JSON hasil backup atau unggah file .json..."
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 font-mono text-[11px] text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy || !restoreJson.trim()}
                  onClick={handleRestoreBackup}
                  className="w-full rounded-lg border border-[#10B981]/45 bg-[#10B981]/12 px-4 py-2 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-45"
                >
                  Jalankan Restore Konfigurasi
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                Security Audit Log ({securityLogs.length})
              </h3>
              <div className="max-h-96 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                {securityLogs.length === 0 ? (
                  <p className="p-4 text-xs text-[#94A3B8]">Belum ada event keamanan tercatat.</p>
                ) : (
                  securityLogs.map((s) => (
                    <div key={s.id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            s.allowed ? 'text-[#34D399]' : 'text-[#FB7185]'
                          }`}
                        >
                          {s.allowed ? 'ALLOWED' : 'BLOCKED'} · {s.action}
                        </span>
                        <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                          {formatIndonesianTimeOnly(s.timestampMs)}
                        </span>
                      </div>
                      <p className="text-[#94A3B8]">
                        <span className="font-mono text-[#F1F5F9]">{s.actor}</span> — {s.detail}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB: PERMISSIONS */}
      {currentTab === 'permissions' && <AppPermissionsPanel isId={isId} />}

      {/* TAB: ASSETS */}
      {!isMock && currentTab === 'assets' && <AssetImageSettingsPanel isId={isId} />}

      {/* TAB: WEBHOOKS */}
      {!isMock && currentTab === 'webhooks' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5 space-y-3">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Tambah Webhook Keluar (SSRF-Protected)
            </h3>
            <p className="text-xs text-[#94A3B8]">
              URL loopback (`127.0.0.1`, `localhost`), IP privat (`10.x`, `192.168.x`), dan
              metadata cloud (`169.254.x`) otomatis diblokir.
            </p>
            <form onSubmit={(e) => void handleSaveWebhook(e)} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Nama Endpoint"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://example.com/webhook"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
              <input
                type="text"
                value={whSecret}
                onChange={(e) => setWhSecret(e.target.value)}
                placeholder="X-Cuyara-Secret (opsional)"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399]"
              >
                Simpan Webhook
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7 space-y-4">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Endpoints ({webhooks.endpoints.length})
            </h3>
            <div className="divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
              {webhooks.endpoints.length === 0 ? (
                <p className="p-4 text-xs text-[#94A3B8]">Belum ada webhook aktif.</p>
              ) : (
                webhooks.endpoints.map((ep) => (
                  <div key={ep.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F1F5F9]">{ep.name}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8] truncate">{ep.url}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void controlApiClient
                            .testWebhook(ep.id)
                            .then((logsRes) => setWebhooks((prev) => ({ ...prev, logs: logsRes })))
                        }
                        className="rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-[11px] text-[#F1F5F9] hover:border-[#06B6D4]/60"
                      >
                        Test Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteWebhook({ id: ep.id, name: ep.name })}
                        aria-label={`Hapus webhook ${ep.name}`}
                        className="text-[#FB7185] hover:text-[#F43F5E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <h4 className="font-display text-sm font-bold text-[#F1F5F9]">Delivery Logs</h4>
            <div className="max-h-44 overflow-y-auto divide-y divide-[#1E293B]/70 text-xs">
              {webhooks.logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="truncate text-[#94A3B8]">
                    <span className={l.ok ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      [{l.statusCode ?? 'ERR'}]
                    </span>{' '}
                    {l.webhookName} · {l.event} · {l.detail}
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                    {formatIndonesianTimeOnly(l.timestampMs)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingDeleteWebhook)}
        title="Hapus Webhook Endpoint?"
        description={
          pendingDeleteWebhook
            ? `Webhook "${pendingDeleteWebhook.name}" akan dihapus permanen dan tidak lagi menerima event runtime.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteWebhook(null)}
        onConfirm={() => void handleConfirmDeleteWebhook()}
      />

      <ConfirmActionModal
        open={confirmRestoreOpen}
        confirmTone="primary"
        title="Terapkan Restore Konfigurasi JSON?"
        description="Konfigurasi aktif saat ini akan diperbarui berdasarkan berkas backup JSON. Sesi WhatsApp dan secret key tidak berubah."
        confirmLabel="Ya, Restore Sekarang"
        busy={busy}
        onCancel={() => setConfirmRestoreOpen(false)}
        onConfirm={() => void executeRestoreBackup()}
      />

      {/* Interactive Job Trace Detail Modal */}
      {selectedTraceDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Job Trace Detail"
        >
          <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#1E293B] pb-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${
                      selectedTraceDetail.finalStatus === 'COMPLETED'
                        ? 'border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]'
                        : selectedTraceDetail.finalStatus === 'FAILED'
                          ? 'border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#FB7185]'
                          : selectedTraceDetail.finalStatus === 'CANCELLED'
                            ? 'border-[#64748B]/45 bg-[#64748B]/12 text-[#CBD5E1]'
                            : 'border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]'
                    }`}
                  >
                    {selectedTraceDetail.finalStatus}
                  </span>
                  <h4 className="font-display text-base font-bold text-[#F1F5F9]">
                    {selectedTraceDetail.jobType}
                  </h4>
                  {traceDetailLoading && (
                    <span className="font-mono text-[10px] text-[#22D3EE]">Syncing...</span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-[#94A3B8] break-all">
                  traceId: <span className="text-[#F1F5F9]">{selectedTraceDetail.traceId}</span> ·
                  jobId: <span className="text-[#F1F5F9]">{selectedTraceDetail.jobId}</span> · bot:{' '}
                  <span className="text-[#22D3EE]">{selectedTraceDetail.botId}</span>
                  {selectedTraceDetail.jobKey ? ` · key: ${selectedTraceDetail.jobKey}` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail trace"
                onClick={() => setSelectedTraceDetail(null)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono">
              <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Mulai</p>
                <p className="mt-0.5 text-[11px] text-[#F1F5F9] tabular-nums">
                  {formatIndonesianDateTime(selectedTraceDetail.startedAtMs, {
                    includeSeconds: true,
                  })}
                </p>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Durasi Total</p>
                <p className="mt-0.5 text-[11px] text-[#22D3EE] tabular-nums">
                  {selectedTraceDetail.durationMs !== null
                    ? `${selectedTraceDetail.durationMs} ms`
                    : 'Running'}
                </p>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Retry / Stage</p>
                <p className="mt-0.5 text-[11px] text-[#F1F5F9] truncate">
                  x{selectedTraceDetail.retryCount} · {selectedTraceDetail.stage}
                </p>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Failure Source</p>
                <p className="mt-0.5 text-[11px] text-[#F1F5F9] truncate">
                  {selectedTraceDetail.failureSource || '-'}
                </p>
              </div>
            </div>

            {selectedTraceDetail.errorClassification && (
              <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/8 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#FB7185]">
                    {selectedTraceDetail.errorClassification.category} (
                    {selectedTraceDetail.errorClassification.disposition})
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    {selectedTraceDetail.errorClassification.originalErrorName}
                    {selectedTraceDetail.errorClassification.errorCode
                      ? ` · code=${selectedTraceDetail.errorClassification.errorCode}`
                      : ''}
                  </span>
                </div>
                <p className="text-[11px] text-[#F1F5F9] break-words">
                  {selectedTraceDetail.errorClassification.sanitizedMessage}
                </p>
                {selectedTraceDetail.errorClassification.evidence.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedTraceDetail.errorClassification.evidence.map((ev, idx) => (
                      <span
                        key={idx}
                        className="rounded border border-[#1E293B] bg-[#070B12] px-1.5 py-0.5 font-mono text-[10px] text-[#CBD5E1]"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(Object.keys(selectedTraceDetail.stageDurationsMs).length > 0 ||
              selectedTraceDetail.tempWorkspaces.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(selectedTraceDetail.stageDurationsMs).map(([st, ms]) => (
                  <span
                    key={st}
                    className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 font-mono text-[10px] text-[#94A3B8] tabular-nums"
                  >
                    {st}: <strong className="text-[#F1F5F9]">{ms}ms</strong>
                  </span>
                ))}
                {selectedTraceDetail.tempWorkspaces.map((ws) => (
                  <span
                    key={ws}
                    className="rounded border border-[#06B6D4]/40 bg-[#06B6D4]/10 px-2 py-1 font-mono text-[10px] text-[#22D3EE]"
                  >
                    tmp: {ws}
                  </span>
                ))}
              </div>
            )}

            {selectedTraceDetail.retryHistory.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-[#F1F5F9]">Retry Attempts</p>
                <div className="divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                  {selectedTraceDetail.retryHistory.map((r) => (
                    <div key={r.attemptId} className="px-3 py-2 font-mono text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#FBBF24]">
                          {r.attemptId} · {r.errorCategory} · backoff {r.delayMs}ms
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">
                          {formatIndonesianTimeOnly(r.failedAtMs)}
                        </span>
                      </div>
                      <p className="text-[#94A3B8] break-words">{r.sanitizedMessage}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#22D3EE]" />
                <p className="font-semibold text-[#F1F5F9]">
                  Incident &amp; Execution Timeline ({selectedTraceDetail.timeline.length})
                </p>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                {selectedTraceDetail.timeline.map((ev, idx) => (
                  <div
                    key={`${ev.eventType}-${ev.timestampMs}-${idx}`}
                    className="flex items-start justify-between gap-3 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span className="font-bold text-[#34D399]">{ev.eventType}</span>
                        <span className="text-[#22D3EE]">{ev.stage}</span>
                        {ev.attemptId && <span className="text-[#94A3B8]">{ev.attemptId}</span>}
                        {typeof ev.durationMs === 'number' && (
                          <span className="text-[#FBBF24] tabular-nums">{ev.durationMs}ms</span>
                        )}
                        {ev.errorCategory && (
                          <span className="text-[#FB7185]">{ev.errorCategory}</span>
                        )}
                      </div>
                      <p className="text-[#CBD5E1] break-words">{ev.message}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                      {formatIndonesianTimeOnly(ev.timestampMs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
