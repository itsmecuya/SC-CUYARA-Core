import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { isAccountConfirmedOnline } from '../core/runtimeManager';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import type {
  AutoResponderRule,
  ProcessedMediaItem,
  RuntimeLogEntry,
  ScheduledTask,
  VerificationItem,
  WhatsAppAccount,
} from '../core/types';
import { AccountStateText, PulseStatusDot, type PulseStatusTone } from './StatusPrimitives';
import { GitHubRepoPreview, GitHubGlyph } from './GitHubRepoPreview';
import { CuyaraMark } from './CuyaraMark';
import { DailyAnalyticsPanel } from './DailyAnalyticsPanel';
import {
  UserPlus,
  Users,
  Terminal,
  Settings,
  Check,
  Clock,
  ShieldAlert,
  Activity,
  Cpu,
  AlertTriangle,
  Info,
  XCircle,
  Radio,
  ArrowRight,
  ScrollText,
} from 'lucide-react';

interface DashboardViewProps {
  accounts: WhatsAppAccount[];
  logs: RuntimeLogEntry[];
  tasks: ScheduledTask[];
  autoResponderRules: AutoResponderRule[];
  processedMedia: ProcessedMediaItem[];
  verificationMatrix: VerificationItem[];
  onQuickAddAccount: () => void;
  onNavigateAccounts: () => void;
  onNavigateBotControls: () => void;
  onNavigateLogs: () => void;
  onNavigateSettings: () => void;
  onOpenGithub: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  accounts,
  logs,
  tasks,
  autoResponderRules,
  processedMedia,
  verificationMatrix,
  onQuickAddAccount,
  onNavigateAccounts,
  onNavigateBotControls,
  onNavigateLogs,
  onNavigateSettings,
  onOpenGithub,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const confirmedOnlineCount = accounts.filter(isAccountConfirmedOnline).length;
  const activeSandboxCount = accounts.filter(
    (a) => a.state !== 'STOPPED' && a.state !== 'QR_REQUIRED' && a.state !== 'LOGGED_OUT'
  ).length;
  const pendingV2Count = accounts.filter((a) => a.state === 'V2_SOURCE_PENDING').length;
  const enabledTasksCount = tasks.filter((t) => t.enabled).length;

  const actualRuntimeSummary =
    accounts.length === 0
      ? 'Idle (Belum Ada Akun)'
      : confirmedOnlineCount > 0
      ? `${confirmedOnlineCount} Terkoneksi Nyata`
      : pendingV2Count > 0
      ? `${pendingV2Count} Sandbox Pending V2`
      : activeSandboxCount > 0
      ? `${activeSandboxCount} Menghubungkan`
      : 'Semua Runtime Berhenti';

  const nodeJavetStatus =
    pendingV2Count > 0
      ? 'Boundary Ready · V2 Pending'
      : confirmedOnlineCount > 0
      ? 'Javet Runtime Aktif'
      : 'Siap (ARM64 Target)';

  const serviceStatus =
    activeSandboxCount > 0
      ? `Aktif (${activeSandboxCount} isolasi)`
      : 'Standby (0 runtime aktif)';

  const recentEvents = logs.slice(0, 5);

  const quickActions = [
    {
      label: 'Add Account',
      subtitle: 'Buat isolasi runtime baru',
      icon: UserPlus,
      onClick: onQuickAddAccount,
      primary: true,
    },
    {
      label: 'Manage Accounts',
      subtitle: 'Pairing QR & kontrol sesi',
      icon: Users,
      onClick: onNavigateAccounts,
      primary: false,
    },
    {
      label: 'Runtime Console',
      subtitle: 'Inspeksi log ter-sanitasi',
      icon: Terminal,
      onClick: onNavigateLogs,
      primary: false,
    },
    {
      label: 'Settings',
      subtitle: 'Tata kelola & preferensi',
      icon: Settings,
      onClick: onNavigateSettings,
      primary: false,
    },
  ];

  const overviewMetrics: Array<{
    label: string;
    value: string;
    detail: string;
    valueClass: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    pulseActive?: boolean;
    pulseTone?: PulseStatusTone;
  }> = [
    {
      label: 'Total Akun Terdaftar',
      value: String(accounts.length),
      detail: 'Isolasi auth, DB, dan sesi per akun',
      valueClass: 'text-[#F6F2F6]',
      icon: Users,
      iconClass: 'text-[#E92E9A]',
    },
    {
      label: 'Akun Aktif / Terhubung',
      value: String(confirmedOnlineCount),
      detail:
        confirmedOnlineCount > 0
          ? 'Sesi terkonfirmasi socket Baileys'
          : 'Menunggu handshake socket V2',
      valueClass: confirmedOnlineCount > 0 ? 'text-[#35C98A]' : 'text-[#F0B44D]',
      icon: Radio,
      iconClass: confirmedOnlineCount > 0 ? 'text-[#35C98A]' : 'text-[#F0B44D]',
      pulseActive: confirmedOnlineCount > 0,
      pulseTone: confirmedOnlineCount > 0 ? 'success' : 'warning',
    },
    {
      label: 'Status Node.js / Javet',
      value: nodeJavetStatus,
      detail: 'Embedded arm64-v8a V2 boundary',
      valueClass: 'text-[#F6F2F6] text-base sm:text-lg',
      icon: Cpu,
      iconClass: 'text-[#E92E9A]',
      pulseActive: activeSandboxCount > 0,
      pulseTone: confirmedOnlineCount > 0 ? 'success' : activeSandboxCount > 0 ? 'warning' : 'muted',
    },
    {
      label: 'Engine & Foreground Service',
      value: serviceStatus,
      detail: `${enabledTasksCount} dari ${tasks.length} jadwal aktif`,
      valueClass: 'text-[#F6F2F6] text-base sm:text-lg',
      icon: Activity,
      iconClass: activeSandboxCount > 0 ? 'text-[#35C98A]' : 'text-[#AAA1AC]',
      pulseActive: activeSandboxCount > 0,
      pulseTone: activeSandboxCount > 0 ? 'success' : 'muted',
    },
  ];

  const fadeUp = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="min-w-0 w-full space-y-6">
      {/* A. Hero Control Panel — Layered Futuristic Composition */}
      <motion.section
        {...fadeUp(0)}
        className="relative overflow-hidden rounded-2xl border border-[#302833] bg-[#141217] cuyara-control-grid shadow-[0_18px_50px_rgba(0,0,0,0.5)]"
      >
        {/* Top precision magenta hairline & controlled ambient depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E92E9A]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#E92E9A]/14 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/4 h-56 w-80 rounded-full bg-[#F44BAA]/8 blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-stretch lg:grid-cols-12">
          {/* Primary Identity & Welcome Zone */}
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <CuyaraMark
                  size={40}
                  glow
                  pulseActive={activeSandboxCount > 0}
                  pulseTone={confirmedOnlineCount > 0 ? 'success' : 'warning'}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#AAA1AC]">
                    <span className="font-display font-bold tracking-wide text-[#E92E9A]">
                      CUYARA
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#F6F2F6]">SURYA ALFARIZKY</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#AAA1AC]">@ITSME.CUYA</span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#AAA1AC]">
                    com.cuyara.core · Multi-Device Automation Panel
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 max-w-2xl">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F6F2F6] sm:text-3xl [text-wrap:balance]">
                  Pusat Otomasi WhatsApp Multi-Device Native
                </h2>
                <p className="text-sm leading-relaxed text-[#AAA1AC]">
                  Arsitektur terisolasi per-akun dengan direktori auth, session, database, dan
                  siklus hidup runtime independen di atas fondasi Android native dan Javet Node.js.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onQuickAddAccount}
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] shadow-[0_0_24px_rgba(233,46,154,0.28)] hover:bg-[#F44BAA] hover:shadow-[0_0_28px_rgba(244,75,170,0.4)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F44BAA]"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add Account</span>
              </button>

              <button
                type="button"
                onClick={onOpenGithub}
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#302833] bg-[#1C1720]/90 px-4 py-2 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E92E9A]"
              >
                <GitHubGlyph className="h-3.5 w-3.5 text-[#E92E9A]" />
                <span>GITHUB README</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#AAA1AC]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Integrated Actual Runtime Telemetry Matrix */}
          <div className="border-t border-[#302833] bg-[#09090B]/70 p-6 sm:p-8 lg:col-span-5 lg:border-l lg:border-t-0 flex flex-col justify-between gap-5 backdrop-blur-sm">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#AAA1AC]">Status Runtime Aktual</p>
              <div className="flex items-center gap-2.5">
                <PulseStatusDot
                  active={confirmedOnlineCount > 0 || activeSandboxCount > 0}
                  tone={
                    confirmedOnlineCount > 0
                      ? 'success'
                      : activeSandboxCount > 0
                      ? 'warning'
                      : 'muted'
                  }
                  size="md"
                />
                <p className="font-display text-xl font-bold text-[#F6F2F6]">
                  {actualRuntimeSummary}
                </p>
              </div>
            </div>

            <dl className="divide-y divide-[#302833]/80 border-y border-[#302833]/80 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Operator</dt>
                <dd className="font-medium text-[#F6F2F6] text-right">
                  SURYA ALFARIZKY (@ITSME.CUYA)
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Target ABI &amp; Bridge</dt>
                <dd className="font-mono text-[#F6F2F6]">arm64-v8a · Javet</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Akun &amp; Jadwal</dt>
                <dd className="font-mono tabular-nums text-[#F6F2F6]">
                  {accounts.length} Akun · {tasks.length} Jadwal
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Kebijakan AI</dt>
                <dd className="font-medium text-[#F0B44D]">Nonaktif (Owner Policy)</dd>
              </div>
            </dl>

            <p className="text-[11px] leading-relaxed text-[#AAA1AC]">
              Status koneksi nyata hanya dinyatakan aktif setelah handshake socket Baileys V2
              terverifikasi.
            </p>
          </div>
        </div>
      </motion.section>

      {/* B. Unified Runtime Overview Rail (Hairline Segmented Surface) */}
      <motion.section
        {...fadeUp(0.06)}
        aria-label="Runtime Overview"
        className="overflow-hidden rounded-2xl border border-[#302833] bg-[#141217]"
      >
        <div className="grid grid-cols-1 divide-y divide-[#302833] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
          {overviewMetrics.map((metric, idx) => {
            const Icon = metric.icon;
            return (
              <motion.div
                key={metric.label}
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0.05 : 0.24,
                  delay: prefersReducedMotion ? 0 : 0.08 + idx * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`p-5 ${
                  idx % 2 === 1 ? 'sm:border-l sm:border-[#302833] xl:border-l-0' : ''
                } ${idx >= 2 ? 'sm:border-t sm:border-[#302833] xl:border-t-0' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#AAA1AC]">{metric.label}</p>
                  <Icon className={`h-4 w-4 shrink-0 ${metric.iconClass}`} aria-hidden="true" />
                </div>
                <div className="mt-2.5 flex items-center gap-2.5">
                  {metric.pulseTone && (
                    <PulseStatusDot
                      active={Boolean(metric.pulseActive)}
                      tone={metric.pulseTone}
                      size="sm"
                    />
                  )}
                  <p className={`font-display text-2xl font-bold tabular-nums ${metric.valueClass}`}>
                    {metric.value}
                  </p>
                </div>
                <p className="mt-1 text-xs text-[#AAA1AC]">{metric.detail}</p>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* C. Quick Actions Command Strip */}
      <motion.section {...fadeUp(0.12)} aria-label="Quick Actions">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <motion.button
                key={action.label}
                type="button"
                onClick={action.onClick}
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0.05 : 0.22,
                  delay: prefersReducedMotion ? 0 : 0.14 + index * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.01 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                className={`cuyara-btn-interactive group flex min-h-[68px] items-center gap-3.5 rounded-xl border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E92E9A] ${
                  action.primary
                    ? 'border-[#E92E9A]/50 bg-[#1C1720] hover:border-[#F44BAA] hover:shadow-[0_0_24px_rgba(233,46,154,0.24)]'
                    : 'border-[#302833] bg-[#141217] hover:border-[#E92E9A]/50 hover:bg-[#1C1720] hover:shadow-[0_0_20px_rgba(233,46,154,0.12)]'
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    action.primary
                      ? 'border-[#E92E9A]/40 bg-[#E92E9A] text-[#F6F2F6]'
                      : 'border-[#302833] bg-[#09090B] text-[#E92E9A] group-hover:border-[#E92E9A]/45'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F6F2F6]">{action.label}</p>
                  <p className="truncate text-xs text-[#AAA1AC]">{action.subtitle}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* C2. Daily Analytics & Usage Insights (#4) */}
      <motion.div {...fadeUp(0.15)}>
        <DailyAnalyticsPanel
          accounts={accounts}
          logs={logs}
          autoResponderRules={autoResponderRules}
          tasks={tasks}
          processedMedia={processedMedia}
          onNavigateBotControls={onNavigateBotControls}
          onNavigateLogs={onNavigateLogs}
        />
      </motion.div>

      {/* D & F. Dual Activity Workspace (Account Activity + System Activity) */}
      <motion.section {...fadeUp(0.18)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Account Activity */}
        <div className="rounded-2xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-[#302833] pb-4">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-[#F6F2F6]">
                Account Activity
              </h3>
              <p className="text-xs text-[#AAA1AC]">
                Status koneksi aktual dan isolasi runtime per akun
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateAccounts}
              className="text-xs font-medium text-[#E92E9A] hover:text-[#F44BAA] whitespace-nowrap shrink-0"
            >
              Kelola Akun
            </button>
          </div>

          {accounts.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center space-y-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#302833] bg-[#1C1720] text-[#E92E9A]">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1 max-w-xs">
                <p className="text-sm font-semibold text-[#F6F2F6]">
                  Belum ada akun terhubung
                </p>
                <p className="text-xs leading-relaxed text-[#AAA1AC]">
                  Tambahkan akun untuk membuat direktori auth dan runtime WhatsApp terisolasi.
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickAddAccount}
                className="cuyara-btn-interactive inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Account</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#302833]">
              {accounts.map((account) => {
                const latestAccountLog = logs.find((l) => l.accountId === account.id);
                return (
                  <div
                    key={account.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#F6F2F6]">
                          {account.label}
                        </p>
                        <span className="font-mono text-xs text-[#AAA1AC]">{account.id}</span>
                      </div>
                      <p className="truncate text-xs text-[#AAA1AC]">
                        {latestAccountLog
                          ? latestAccountLog.message
                          : `Direktori terisolasi siap (${account.storagePaths.authDir})`}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <AccountStateText
                        state={account.state}
                        isConfirmedOnline={isAccountConfirmedOnline(account)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* System Activity */}
        <div className="rounded-2xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-[#302833] pb-4">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-[#F6F2F6]">
                System Activity
              </h3>
              <p className="text-xs text-[#AAA1AC]">
                Event dan log runtime aktual ter-sanitasi
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateLogs}
              className="text-xs font-medium text-[#E92E9A] hover:text-[#F44BAA] whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center space-y-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#302833] bg-[#1C1720] text-[#AAA1AC]">
                <ScrollText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1 max-w-xs">
                <p className="text-sm font-semibold text-[#F6F2F6]">
                  Belum ada aktivitas sistem
                </p>
                <p className="text-xs leading-relaxed text-[#AAA1AC]">
                  Event provisioning akun, lifecycle runtime, dan scheduler akan tercatat otomatis di
                  sini.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#302833]">
              {recentEvents.map((entry) => {
                const SeverityIcon =
                  entry.severity === 'ERROR'
                    ? XCircle
                    : entry.severity === 'WARN'
                    ? AlertTriangle
                    : Info;
                const iconColor =
                  entry.severity === 'ERROR'
                    ? 'text-[#F06476]'
                    : entry.severity === 'WARN'
                    ? 'text-[#F0B44D]'
                    : 'text-[#35C98A]';
                return (
                  <div key={entry.id} className="flex items-start gap-3 py-3.5">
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
                        · {entry.accountId ?? 'SYSTEM'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.section>

      {/* E. GitHub Repository Panel */}
      <motion.div {...fadeUp(0.22)}>
        <GitHubRepoPreview primaryButtonLabel="View Repository" onOpenReadme={onOpenGithub} />
      </motion.div>

      {/* Honest Verification Matrix (Compact Hairline Panel) */}
      <motion.section
        {...fadeUp(0.26)}
        aria-label="Honest Verification Matrix"
        className="rounded-2xl border border-[#302833] bg-[#141217] p-6"
      >
        <div className="flex flex-col gap-2 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
              Status Verifikasi Implementasi
            </h3>
            <p className="text-xs text-[#AAA1AC]">
              Pemisahan transparan antara tahap perangkat lunak dan perangkat fisik ARM64
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#F0B44D]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>V2 source pending</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {verificationMatrix.map((item) => (
            <div
              key={item.tier}
              className="flex items-start justify-between gap-3 border-b border-[#302833]/60 pb-3 last:border-b-0 sm:last:border-b"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-[#F6F2F6]">{item.tier}</p>
                <p className="text-[11px] leading-relaxed text-[#AAA1AC]">{item.summary}</p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${
                  item.completed ? 'text-[#35C98A]' : 'text-[#AAA1AC]'
                }`}
              >
                {item.completed ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Clock className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{item.completed ? 'Done' : 'Pending'}</span>
              </span>
            </div>
          ))}
        </div>
      </motion.section>
    </div>
  );
};
