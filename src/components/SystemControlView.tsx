import React, { useCallback, useEffect, useState } from 'react';
import type {
  AnalyticsSnapshot,
  BackupRecord,
  BatteryMode,
  BotLanguage,
  BotRuntimeInfo,
  SecurityAuditLog,
  SystemMonitorSnapshot,
  WebhookDeliveryLog,
  WebhookEndpoint,
} from '../core/autoReadStoryTypes';
import { buildAuthenticatedMediaUrl } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import { LocalSecurityLanPanel } from './LocalSecurityLanPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  Activity,
  BarChart3,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Download,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Trash2,
  Upload,
  Webhook,
  XCircle,
} from 'lucide-react';

interface SystemControlViewProps {
  language: BotLanguage;
  isMock: boolean;
  info?: BotRuntimeInfo;
  batteryMode?: BatteryMode;
  onChangeBatteryMode?: (mode: BatteryMode) => Promise<void>;
  onSyncConfigState: () => Promise<void>;
  onOwnerStatusChanged?: () => Promise<void> | void;
  onOwnerLocked?: () => void;
  onOpenAiSettings?: () => void;
}

type SysTab = 'monitor' | 'analytics' | 'security' | 'webhooks';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SystemControlView: React.FC<SystemControlViewProps> = ({
  language,
  isMock,
  info,
  batteryMode = 'BALANCED',
  onChangeBatteryMode,
  onSyncConfigState,
  onOwnerStatusChanged,
  onOwnerLocked,
  onOpenAiSettings,
}) => {
  const [tab, setTab] = useState<SysTab>('monitor');
  const [monitor, setMonitor] = useState<SystemMonitorSnapshot | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSnapshot | null>(null);
  const [securityLogs, setSecurityLogs] = useState<SecurityAuditLog[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [webhooks, setWebhooks] = useState<{
    endpoints: WebhookEndpoint[];
    logs: WebhookDeliveryLog[];
  }>({ endpoints: [], logs: [] });

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [restoreJson, setRestoreJson] = useState('');
  const [encExportPass, setEncExportPass] = useState('');
  const [encRestorePass, setEncRestorePass] = useState('');
  const [encRestoreText, setEncRestoreText] = useState('');

  // Webhook Form & Delete Confirmation
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whSecret, setWhSecret] = useState('');
  const [pendingDeleteWebhook, setPendingDeleteWebhook] = useState<{ id: string; name: string } | null>(null);

  const loadAll = useCallback(async () => {
    if (isMock) return;
    setErrorMsg(null);
    try {
      const [mon, ana, sec, baks, wh] = await Promise.all([
        controlApiClient.getSystemMonitor(),
        controlApiClient.getAnalytics(),
        controlApiClient.getSecurityLogs(),
        controlApiClient.listBackups(),
        controlApiClient.getWebhooksSnapshot(),
      ]);
      setMonitor(mon);
      setAnalytics(ana);
      setSecurityLogs(sec);
      setBackups(baks);
      setWebhooks(wh);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat monitor sistem.');
    }
  }, [isMock]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateBackup = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const rec = await controlApiClient.createBackup();
      setBackups((prev) => [rec, ...prev]);
      setNoticeMsg(`Backup ${rec.fileName} dibuat (tanpa credential sesi auth).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreBackup = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(restoreJson) as Record<string, unknown>;
      const res = await controlApiClient.restoreBackup(parsed);
      await onSyncConfigState();
      setRestoreJson('');
      setNoticeMsg(`Restore selesai (${res.restoredSections.join(', ')}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'JSON backup tidak valid.');
    } finally {
      setBusy(false);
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
        language === 'id'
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

  if (isMock) {
    return (
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <h2 className="font-display text-lg font-bold text-[#F6F2F6]">
          System Monitor, Analytics, Security & Webhooks
        </h2>
        <p className="mt-2 text-sm text-[#AAA1AC]">
          Telemetri memori Node.js, audit keamanan, backup JSON, dan webhook SSRF-safe memerlukan backend aktif.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#302833] pb-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#F6F2F6]">
              System Monitor, Analytics, Security & Webhooks
            </h2>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              Metrik aktual proses Node.js, analitik runtime, audit keamanan `#backup`, dan webhook keluar dengan proteksi SSRF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-lg border border-[#302833] bg-[#09090B] p-1">
              {[
                { id: 'monitor' as const, label: 'Monitor', icon: Cpu },
                { id: 'analytics' as const, label: 'Analytics', icon: BarChart3 },
                { id: 'security' as const, label: 'Security & Backup', icon: ShieldCheck },
                { id: 'webhooks' as const, label: 'Webhooks', icon: Webhook },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                      tab === item.id ? 'bg-[#E92E9A] text-[#F6F2F6]' : 'text-[#AAA1AC]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Refresh monitor"
              className="rounded-lg border border-[#302833] bg-[#1C1720] p-2 text-[#AAA1AC] hover:text-[#F6F2F6]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]'
                : 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {tab === 'monitor' && monitor && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
              <p className="text-[11px] uppercase text-[#AAA1AC]">Node RSS / Heap</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F6F2F6] tabular-nums">
                {monitor.memoryRssMb} / {monitor.heapUsedMb} MB
              </p>
            </div>
            <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
              <p className="text-[11px] uppercase text-[#AAA1AC]">OS Free / Total RAM</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F6F2F6] tabular-nums">
                {monitor.systemFreeMb} / {monitor.systemTotalMb} MB
              </p>
            </div>
            <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
              <p className="text-[11px] uppercase text-[#AAA1AC]">Storage data/</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#35C98A] tabular-nums">
                {formatBytes(monitor.storageUsedBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
              <p className="text-[11px] uppercase text-[#AAA1AC]">Connected Uptime</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F44BAA] tabular-nums">
                {Math.floor(monitor.uptimeMs / 1000)}s
              </p>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#302833] bg-[#141217] p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#302833]">
                <Activity className="h-4 w-4 text-[#E92E9A]" />
                <h3 className="font-display text-sm font-bold text-[#F6F2F6]">
                  Runtime Environment & Active Queues
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono">
                <span className="text-[#AAA1AC]">CUYARA Core:</span>
                <span className="text-[#F6F2F6]">v{monitor.cuyaraCoreVersion}</span>
                <span className="text-[#AAA1AC]">Baileys Locked:</span>
                <span className="text-[#F6F2F6]">{monitor.baileysVersion}</span>
                <span className="text-[#AAA1AC]">Node.js:</span>
                <span className="text-[#F6F2F6]">
                  {monitor.nodeVersion} ({monitor.platform}/{monitor.arch})
                </span>
                <span className="text-[#AAA1AC]">Active Scheduler:</span>
                <span className="text-[#F6F2F6] tabular-nums">{monitor.activeQueues.scheduler}</span>
                <span className="text-[#AAA1AC]">Active Workflows:</span>
                <span className="text-[#F6F2F6] tabular-nums">{monitor.activeQueues.workflows}</span>
                <span className="text-[#AAA1AC]">Active Webhooks:</span>
                <span className="text-[#F6F2F6] tabular-nums">{monitor.activeQueues.webhooks}</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#302833] bg-[#141217] p-5 space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#F6F2F6] border-b border-[#302833] pb-2">
                Deteksi Dependensi & Kapabilitas
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {Object.entries(monitor.dependencies).map(([k, ok]) => (
                  <span
                    key={k}
                    className={`rounded border px-2.5 py-1 font-mono text-[11px] ${
                      ok
                        ? 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
                        : 'border-[#302833] bg-[#09090B] text-[#AAA1AC]'
                    }`}
                  >
                    {k}: {ok ? 'READY' : 'UNSET'}
                  </span>
                ))}
                {onOpenAiSettings && (
                  <button
                    type="button"
                    onClick={onOpenAiSettings}
                    className="rounded border border-[#E92E9A]/45 bg-[#E92E9A]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F44BAA] hover:bg-[#E92E9A]/20"
                  >
                    Atur Gemini Global →
                  </button>
                )}
              </div>
              <p className="text-[#AAA1AC]">{monitor.runtimeCapabilities.docxConversionNote}</p>
              <p className="text-[#AAA1AC]">{monitor.runtimeCapabilities.qrMediaUrlNote}</p>
              <p className="text-[#AAA1AC]">{monitor.runtimeCapabilities.stickerAudioEngineNote}</p>
            </div>
          </section>

          {/* Power & Thermal Governor */}
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#302833] pb-3">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-4 w-4 text-[#35C98A]" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F6F2F6]">
                    Power &amp; Thermal Governor (Android Performance Mode)
                  </h3>
                  <p className="text-[11px] text-[#AAA1AC]">
                    Atur konkurensi worker &amp; interval scheduler agar hemat baterai dan mencegah overheat saat bot berjalan 24/7.
                  </p>
                </div>
              </div>
              {monitor.powerThermal && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[11px] font-semibold ${
                      monitor.powerThermal.thermalState === 'CRITICAL'
                        ? 'border-[#F06476]/50 bg-[#F06476]/15 text-[#F06476]'
                        : monitor.powerThermal.thermalState === 'HIGH'
                        ? 'border-[#F0B44D]/50 bg-[#F0B44D]/15 text-[#F0B44D]'
                        : monitor.powerThermal.thermalState === 'MODERATE'
                        ? 'border-[#38BDF8]/45 bg-[#38BDF8]/10 text-[#38BDF8]'
                        : 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
                    }`}
                  >
                    <Thermometer className="h-3 w-3" />
                    <span>Thermal: {monitor.powerThermal.thermalState}</span>
                  </span>
                  <span className="rounded border border-[#302833] bg-[#09090B] px-2 py-1 font-mono text-[11px] text-[#AAA1AC]">
                    Android OS: {monitor.powerThermal.androidThermalStatus}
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
                  const activeMode = (monitor.powerThermal?.batteryMode ?? batteryMode) === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSelectBatteryMode(item.mode)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        activeMode
                          ? 'border-[#E92E9A] bg-[#E92E9A]/12'
                          : 'border-[#302833] bg-[#09090B] hover:border-[#AAA1AC]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#F6F2F6]">
                          {item.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            activeMode
                              ? 'bg-[#E92E9A] text-[#F6F2F6]'
                              : 'bg-[#141217] text-[#AAA1AC]'
                          }`}
                        >
                          {item.mode}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#AAA1AC] leading-relaxed">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {monitor.powerThermal && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono">
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                  <p className="text-[10px] text-[#AAA1AC]">Scheduler Interval</p>
                  <p className="mt-1 text-sm font-bold text-[#F6F2F6] tabular-nums">
                    {(monitor.powerThermal.schedulerIntervalMs / 1000).toFixed(0)}s
                  </p>
                </div>
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                  <p className="text-[10px] text-[#AAA1AC]">Thermal Throttling</p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      monitor.powerThermal.thermalThrottled ? 'text-[#F0B44D]' : 'text-[#35C98A]'
                    }`}
                  >
                    {monitor.powerThermal.thermalThrottled ? 'ACTIVE' : 'NORMAL'}
                  </p>
                  {monitor.powerThermal.reason && (
                    <p className="mt-0.5 text-[10px] text-[#AAA1AC] truncate" title={monitor.powerThermal.reason}>
                      {monitor.powerThermal.reason}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                  <p className="text-[10px] text-[#AAA1AC]">Suhu &amp; Baterai</p>
                  <p className="mt-1 text-sm font-bold text-[#F6F2F6] tabular-nums">
                    {monitor.powerThermal.lastTemperatureC !== null
                      ? `${monitor.powerThermal.lastTemperatureC}°C`
                      : '--'}{' '}
                    ·{' '}
                    {monitor.powerThermal.lastBatteryPercent !== null
                      ? `${monitor.powerThermal.lastBatteryPercent}%`
                      : '--'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                  <p className="text-[10px] text-[#AAA1AC]">Non-Essential Deferral</p>
                  <p className="mt-1 text-sm font-bold text-[#F6F2F6] tabular-nums">
                    {monitor.powerThermal.nonEssentialPaused ? 'DEFERRED' : 'RUNNING'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#AAA1AC] tabular-nums">
                    bg {monitor.powerThermal.deferredBackgroundTasks} · media {monitor.powerThermal.deferredStoryDownloads}
                  </p>
                </div>
              </div>
            )}
          </section>

          {monitor.performance && (
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-2">
                <h3 className="font-display text-sm font-bold text-[#F6F2F6]">
                  Performa & Latency Runtime
                </h3>
                <span className="font-mono text-[11px] text-[#AAA1AC] tabular-nums">
                  Rate-limited publik: {monitor.performance.rateLimitedCommands}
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
                  const q = monitor.performance!.queues[qKey];
                  return (
                    <div
                      key={qKey}
                      className="rounded-lg border border-[#302833] bg-[#09090B] p-3 font-mono"
                    >
                      <p className="text-[11px] text-[#AAA1AC]">{label}</p>
                      <p className="mt-1 text-sm font-bold text-[#F6F2F6] tabular-nums">
                        {q.active}/{q.concurrency} aktif · {q.pending} antre
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#AAA1AC] tabular-nums">
                        ok {q.completed} · fail {q.failed} · drop {q.dropped}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#302833] bg-[#09090B]">
                <table className="w-full text-left font-mono text-[11px] tabular-nums">
                  <thead className="border-b border-[#302833] text-[#AAA1AC]">
                    <tr>
                      <th className="px-3 py-2">Kategori</th>
                      <th className="px-3 py-2 text-right">Hit</th>
                      <th className="px-3 py-2 text-right">Avg (ms)</th>
                      <th className="px-3 py-2 text-right">P95 (ms)</th>
                      <th className="px-3 py-2 text-right">Max (ms)</th>
                      <th className="px-3 py-2 text-right">Last (ms)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#302833]/60 text-[#F6F2F6]">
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
                      const row = monitor.performance!.categories[cat];
                      if (!row) return null;
                      return (
                        <tr key={cat}>
                          <td className="px-3 py-1.5 text-[#F44BAA]">{cat}</td>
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
                  <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                    <p className="text-[10px] text-[#AAA1AC]">Recovery Status</p>
                    <p
                      className={`mt-1 text-sm font-bold ${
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
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                    <p className="text-[10px] text-[#AAA1AC]">Reconnect Attempts</p>
                    <p className="mt-1 text-sm font-bold text-[#F6F2F6] tabular-nums">
                      {info.reconnectAttempts} / {info.maxReconnectAttempts ?? 12}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                    <p className="text-[10px] text-[#AAA1AC]">Slow Handler (&ge;1.5s)</p>
                    <p className="mt-1 text-sm font-bold text-[#F0B44D] tabular-nums">
                      {info.latencySummary?.slowHandlersCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                    <p className="text-[10px] text-[#AAA1AC]">Last Disconnect / Reason</p>
                    <p
                      className="mt-1 text-[11px] font-semibold text-[#F6F2F6] truncate"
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
        </div>
      )}

      {tab === 'analytics' && analytics && (
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-5">
          <h3 className="font-display text-base font-bold text-[#F6F2F6]">
            Analitik Aktivitas Bot (Data Aktual Server)
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {[
              ['Pesan Masuk', analytics.messagesIn],
              ['Pesan Keluar', analytics.messagesOut],
              ['Story Dibaca', analytics.storiesRead],
              ['Story Disukai', analytics.storiesLiked],
              ['Media Diunduh', analytics.mediaDownloaded],
              ['View-Once', analytics.viewOnceCaptured],
              ['Anti-Delete', analytics.antiDeleteTriggered],
              ['Anti-Edit', analytics.antiEditTriggered],
              ['Prioritas Forward', analytics.priorityForwarded],
              ['Stiker Dibuat', analytics.stickersCreated],
              ['Auto-Reply', analytics.autoRepliesSent],
              ['Terjadwal Terkirim', analytics.scheduledSent],
              ['Workflow Run', analytics.workflowsExecuted],
              ['QR Dibuat', analytics.qrGenerated],
              ['PDF Dibuat', analytics.pdfGenerated],
              ['Webhook Terkirim', analytics.webhooksDispatched],
              ['Keyword Alerts', analytics.keywordAlertsTriggered],
              ['Log Error', analytics.errorsCount],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-lg border border-[#302833] bg-[#09090B] p-3">
                <p className="text-[11px] text-[#AAA1AC]">{label}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#F6F2F6] tabular-nums">
                  {val}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'security' && (
        <div className="space-y-6">
          <LocalSecurityLanPanel
            onOwnerStatusChanged={onOwnerStatusChanged}
            onLocked={onOwnerLocked}
          />
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#302833] pb-3">
              <h3 className="font-display text-base font-bold text-[#F6F2F6]">
                Backup & Restore Konfigurasi
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateBackup()}
                className="rounded-lg bg-[#E92E9A] px-3 py-1.5 text-xs font-semibold text-[#F6F2F6]"
              >
                + Buat Backup JSON
              </button>
            </div>
            <p className="text-xs text-[#AAA1AC]">
              Backup mengekspor konfigurasi, prioritas, routing, workflow, alert, dan template — <strong>tanpa menyertakan</strong> folder kredensial <code className="font-mono">auth_info_baileys</code> atau secret API.
            </p>

            <div className="max-h-44 overflow-y-auto divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
              {backups.length === 0 ? (
                <p className="p-4 text-xs text-[#AAA1AC]">Belum ada file backup.</p>
              ) : (
                backups.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 p-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-[#F6F2F6] truncate">{b.fileName}</p>
                      <p className="text-[11px] text-[#AAA1AC]">
                        {b.sizeLabel} · {formatIndonesianDateTime(b.createdAtMs)}
                      </p>
                    </div>
                    <a
                      href={buildAuthenticatedMediaUrl(`/api/bot/backups/${encodeURIComponent(b.id)}/download`, {
                        download: true,
                      })}
                      className="inline-flex items-center gap-1 rounded border border-[#302833] bg-[#141217] px-2.5 py-1 text-[11px] text-[#F44BAA]"
                    >
                      <Download className="h-3 w-3" />
                      <span>JSON</span>
                    </a>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 border-t border-[#302833] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F6F2F6]">Restore dari Backup JSON</span>
                <label className="inline-flex cursor-pointer items-center gap-1 text-xs text-[#F44BAA]">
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
                className="w-full rounded-lg border border-[#302833] bg-[#09090B] p-2.5 font-mono text-[11px] text-[#F6F2F6]"
              />
              <button
                type="button"
                disabled={busy || !restoreJson.trim()}
                onClick={() => void handleRestoreBackup()}
                className="w-full rounded-lg border border-[#35C98A]/45 bg-[#35C98A]/10 px-4 py-2 text-xs font-semibold text-[#35C98A] disabled:opacity-45"
              >
                Jalankan Restore Konfigurasi
              </button>
            </div>

            {/* Backup & Restore Terenkripsi AES-256-GCM (.cuyara.enc) */}
            <div className="space-y-3 border-t border-[#302833] pt-4">
              <div>
                <h4 className="text-xs font-bold text-[#F6F2F6]">
                  Backup &amp; Restore Terenkripsi (AES-256-GCM)
                </h4>
                <p className="text-[11px] text-[#AAA1AC]">
                  Cocok saat pindah HP: mengenkripsi konfigurasi bot, Auto-Reply, AFK, Jam Toko, Group Guard, template &amp; profil dengan password pribadi (tanpa sesi WA).
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  value={encExportPass}
                  onChange={(e) => setEncExportPass(e.target.value)}
                  placeholder="Password backup (min. 8 karakter)"
                  className="flex-1 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6]"
                />
                <button
                  type="button"
                  disabled={busy || encExportPass.length < 8}
                  onClick={async () => {
                    setBusy(true);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                    try {
                      const res = await controlApiClient.exportEncryptedBackup(encExportPass);
                      const blob = new Blob([JSON.stringify(res.envelope, null, 2)], {
                        type: 'application/json',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = res.fileName;
                      a.click();
                      URL.revokeObjectURL(url);
                      setEncExportPass('');
                      setNoticeMsg(`File terenkripsi ${res.fileName} berhasil diunduh.`);
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error ? err.message : 'Gagal membuat backup terenkripsi.'
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#E92E9A] px-3.5 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Ekspor .cuyara.enc</span>
                </button>
              </div>

              <div className="space-y-2 rounded-lg border border-[#302833] bg-[#09090B] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#F6F2F6]">Pulihkan File .cuyara.enc</span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[#F44BAA]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Pilih File</span>
                    <input
                      type="file"
                      accept=".enc,.json,application/json"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setEncRestoreText(await f.text());
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {encRestoreText && (
                  <p className="font-mono text-[10px] text-[#35C98A]">
                    File siap didekripsi ({encRestoreText.length.toLocaleString()} karakter).
                  </p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={encRestorePass}
                    onChange={(e) => setEncRestorePass(e.target.value)}
                    placeholder="Masukkan password dekripsi"
                    className="flex-1 rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6]"
                  />
                  <button
                    type="button"
                    disabled={busy || !encRestoreText.trim() || encRestorePass.length < 8}
                    onClick={async () => {
                      setBusy(true);
                      setErrorMsg(null);
                      setNoticeMsg(null);
                      try {
                        const envelope = JSON.parse(encRestoreText);
                        const res = await controlApiClient.restoreEncryptedBackup(
                          envelope,
                          encRestorePass
                        );
                        setEncRestorePass('');
                        setEncRestoreText('');
                        await onSyncConfigState();
                        await loadAll();
                        setNoticeMsg(
                          `Backup terenkripsi dipulihkan (${res.restoredSections.join(', ')}).`
                        );
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Gagal memulihkan backup terenkripsi.'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#35C98A]/50 bg-[#35C98A]/12 px-3.5 py-2 text-xs font-semibold text-[#35C98A] disabled:opacity-45"
                  >
                    Dekripsi &amp; Pulihkan
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#F6F2F6]">
              Security Audit Log ({securityLogs.length})
            </h3>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
              {securityLogs.length === 0 ? (
                <p className="p-4 text-xs text-[#AAA1AC]">Belum ada event keamanan tercatat.</p>
              ) : (
                securityLogs.map((s) => (
                  <div key={s.id} className="p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          s.allowed ? 'text-[#35C98A]' : 'text-[#F06476]'
                        }`}
                      >
                        {s.allowed ? 'ALLOWED' : 'BLOCKED'} · {s.action}
                      </span>
                      <span className="font-mono text-[10px] text-[#AAA1AC] tabular-nums">
                        {formatIndonesianTimeOnly(s.timestampMs)}
                      </span>
                    </div>
                    <p className="text-[#AAA1AC]">
                      <span className="font-mono text-[#F6F2F6]">{s.actor}</span> — {s.detail}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
          </div>
        </div>
      )}

      {tab === 'webhooks' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-5 space-y-3">
            <h3 className="font-display text-base font-bold text-[#F6F2F6]">
              Tambah Webhook Keluar (SSRF-Protected)
            </h3>
            <p className="text-xs text-[#AAA1AC]">
              URL loopback (`127.0.0.1`, `localhost`), IP privat (`10.x`, `192.168.x`), dan metadata cloud (`169.254.x`) otomatis diblokir.
            </p>
            <form onSubmit={(e) => void handleSaveWebhook(e)} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Nama Endpoint"
                className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
              />
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://example.com/webhook"
                className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-[#F6F2F6]"
              />
              <input
                type="text"
                value={whSecret}
                onChange={(e) => setWhSecret(e.target.value)}
                placeholder="X-Cuyara-Secret (opsional)"
                className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-[#F6F2F6]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#E92E9A] px-4 py-2 font-semibold text-[#F6F2F6]"
              >
                Simpan Webhook
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-7 space-y-4">
            <h3 className="font-display text-base font-bold text-[#F6F2F6]">
              Endpoints ({webhooks.endpoints.length})
            </h3>
            <div className="divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
              {webhooks.endpoints.length === 0 ? (
                <p className="p-4 text-xs text-[#AAA1AC]">Belum ada webhook aktif.</p>
              ) : (
                webhooks.endpoints.map((ep) => (
                  <div key={ep.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F6F2F6]">{ep.name}</p>
                      <p className="font-mono text-[11px] text-[#AAA1AC] truncate">{ep.url}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void controlApiClient
                            .testWebhook(ep.id)
                            .then((logs) => setWebhooks((prev) => ({ ...prev, logs })))
                        }
                        className="rounded border border-[#302833] bg-[#141217] px-2.5 py-1 text-[11px] text-[#F6F2F6]"
                      >
                        Test Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteWebhook({ id: ep.id, name: ep.name })}
                        aria-label={`Hapus webhook ${ep.name}`}
                        className="text-[#F06476]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <h4 className="font-display text-sm font-bold text-[#F6F2F6]">Delivery Logs</h4>
            <div className="max-h-44 overflow-y-auto divide-y divide-[#302833]/70 text-xs">
              {webhooks.logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="truncate text-[#AAA1AC]">
                    <span className={l.ok ? 'text-[#35C98A]' : 'text-[#F06476]'}>
                      [{l.statusCode ?? 'ERR'}]
                    </span>{' '}
                    {l.webhookName} · {l.event} · {l.detail}
                  </span>
                  <span className="font-mono text-[10px] text-[#AAA1AC] tabular-nums">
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
    </div>
  );
};
