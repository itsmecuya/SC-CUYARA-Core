import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeDiagnosticMessage } from './runtimeLifecycle.ts';
import type {
  BotRuntimeInfo,
  PluginRegistrySnapshot,
  RuntimeApiLatencySummary,
  RuntimeCrashLoopStatus,
  RuntimeHealthDeduction,
  RuntimeHealthRecommendation,
  RuntimeIncidentCause,
  RuntimeIncidentRecord,
  RuntimeIntelligenceDiagnosticReport,
  RuntimeIntelligenceRecoveryResult,
  RuntimeIntelligenceSnapshot,
  RuntimeRecoveryAction,
  RuntimeResourceMetrics,
  ThermalState,
} from './types.ts';

interface PersistedIntelligenceState {
  version: number;
  totalAutoRecoveries: number;
  lastRecoveryAction: RuntimeRecoveryAction | null;
  lastRecoveryAtMs: number | null;
  lastFailureCause: RuntimeIncidentCause | null;
  locked: boolean;
  lockReason: string | null;
  backoffAttempt: number;
  cooldownUntilMs: number | null;
  lastCrashAtMs: number | null;
  failureTimestamps: number[];
  incidents: RuntimeIncidentRecord[];
}

export interface RuntimeIntelligenceHooks {
  getLifecycleStatus?: () => {
    instanceId?: string;
    lifecycleState: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';
    warningCount?: number;
    fatalCount?: number;
    lastError?: string | null;
  };
  getAccountsSnapshot: () => Array<{
    botId: string;
    enabled: boolean;
    info: BotRuntimeInfo;
  }>;
  getPluginsSnapshots: () => PluginRegistrySnapshot[];
  reconnectWhatsAppAccounts: () => Promise<{
    reconnectedIds: string[];
    healthyIds: string[];
    skippedIds: string[];
  }>;
  recoverPlugins: () => Promise<{
    recoveredPluginIds: string[];
    isolatedPluginIds: string[];
  }>;
  syncStateAndAutoResume: () => Promise<{ resumedIds: string[] }>;
  requestSafeRuntimeRestart?: (reason: string) => Promise<{ ok: boolean; detail: string }>;
  onRuntimeEvent?: (
    event: 'RUNTIME_DEGRADED' | 'RUNTIME_RECOVERED' | 'PLUGIN_ERROR',
    detail: { cause: RuntimeIncidentCause; message: string; botId?: string }
  ) => void;
}

function round1(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10;
}

function getDirBytesSafe(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const full = path.join(current, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        try {
          total += fs.statSync(full).size;
        } catch {
          // Ignore file race errors
        }
      }
    }
  }
  return total;
}

export function classifyIncidentCause(rawMessage: unknown, hintSubsystem?: RuntimeIncidentRecord['subsystem']): RuntimeIncidentCause {
  const msg = sanitizeDiagnosticMessage(rawMessage, 400).toLowerCase();
  if (
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('enetunreach') ||
    msg.includes('eai_again') ||
    msg.includes('network') ||
    msg.includes('dns') ||
    msg.includes('internet') ||
    msg.includes('offline')
  ) {
    return 'NETWORK_LOSS';
  }
  if (
    msg.includes('stream errored') ||
    msg.includes('connection closed') ||
    msg.includes('restartrequired') ||
    msg.includes('socket') ||
    msg.includes('baileys') ||
    msg.includes('515') ||
    msg.includes('408')
  ) {
    return 'SOCKET_FAILURE';
  }
  if (hintSubsystem === 'PLUGIN' || msg.includes('plugin') || msg.includes('openpluginhost')) {
    return 'PLUGIN_FAULT';
  }
  if (msg.includes('event loop') || msg.includes('heartbeat') || msg.includes('watchdog_health_timeout') || msg.includes('stall')) {
    return 'EVENT_LOOP_STALL';
  }
  if (msg.includes('enomem') || msg.includes('out of memory') || msg.includes('allocation failed') || msg.includes('heap')) {
    return 'MEMORY_PRESSURE';
  }
  if (msg.includes('thermal') || msg.includes('overheat') || msg.includes('temperature')) {
    return 'THERMAL_THROTTLE';
  }
  if (msg.includes('startup') || msg.includes('eaddrinuse') || msg.includes('eacces')) {
    return 'STARTUP_FAILURE';
  }
  if (msg.includes('crash') || msg.includes('fatal') || msg.includes('unexpected_runtime_exit')) {
    return 'PROCESS_CRASH';
  }
  return hintSubsystem === 'WHATSAPP' ? 'SOCKET_FAILURE' : 'UNKNOWN';
}

export function mapCauseToRecommendedRecovery(cause: RuntimeIncidentCause): Exclude<RuntimeRecoveryAction, 'AUTO'> {
  switch (cause) {
    case 'NETWORK_LOSS':
    case 'SOCKET_FAILURE':
      return 'RECONNECT_WA';
    case 'PLUGIN_FAULT':
      return 'RECOVER_PLUGINS';
    case 'EVENT_LOOP_STALL':
    case 'MEMORY_PRESSURE':
    case 'PROCESS_CRASH':
    case 'STARTUP_FAILURE':
      return 'SAFE_RUNTIME_RESTART';
    case 'THERMAL_THROTTLE':
      return 'THROTTLE_QUEUES';
    default:
      return 'SYNC_STATE';
  }
}

export class RuntimeIntelligenceService {
  private readonly storageRootDir: string;
  private readonly statePath: string;
  private readonly bootTimeMs: number;
  private readonly bootReason: string;
  private readonly maxAttemptsInWindow: number;
  private readonly windowMs: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;

  private hooks: RuntimeIntelligenceHooks;
  private state: PersistedIntelligenceState;
  private prevCpuUsage: NodeJS.CpuUsage;
  private prevCpuSampleAtMs: number;
  private lastCpuPercent = 0;
  private lastEventLoopLagMs = 0;
  private lagSampleTimer: ReturnType<typeof setInterval> | null = null;

  private readonly apiLatencySamples: number[] = [];
  private apiTotalRequests = 0;
  private apiSumMs = 0;
  private apiMaxMs = 0;
  private apiSlowCount = 0;
  private apiErrorCount = 0;
  private apiLastRecordedAtMs: number | null = null;

  constructor(
    storageRootDir: string,
    hooks: RuntimeIntelligenceHooks,
    options?: {
      bootReason?: string;
      maxAttemptsInWindow?: number;
      windowMs?: number;
      baseBackoffMs?: number;
      maxBackoffMs?: number;
    }
  ) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    this.statePath = resolveSafeSubpath(this.storageRootDir, 'runtime-intelligence.json');
    this.hooks = hooks;
    this.bootTimeMs = Date.now();
    this.bootReason = sanitizeDiagnosticMessage(
      options?.bootReason || process.env.CUYARA_BOOT_REASON || 'normal_boot',
      120
    );
    this.maxAttemptsInWindow = Math.max(2, Math.floor(options?.maxAttemptsInWindow ?? 4));
    this.windowMs = Math.max(10_000, Math.floor(options?.windowMs ?? 5 * 60_000));
    this.baseBackoffMs = Math.max(200, Math.floor(options?.baseBackoffMs ?? 1500));
    this.maxBackoffMs = Math.max(this.baseBackoffMs, Math.floor(options?.maxBackoffMs ?? 60_000));

    this.prevCpuUsage = process.cpuUsage();
    this.prevCpuSampleAtMs = Date.now();
    this.state = this.loadState();

    this.startEventLoopSampler();
  }

  setHooks(partialHooks: Partial<RuntimeIntelligenceHooks>): void {
    this.hooks = { ...this.hooks, ...partialHooks };
  }

  private loadState(): PersistedIntelligenceState {
    const empty: PersistedIntelligenceState = {
      version: 1,
      totalAutoRecoveries: 0,
      lastRecoveryAction: null,
      lastRecoveryAtMs: null,
      lastFailureCause: null,
      locked: false,
      lockReason: null,
      backoffAttempt: 0,
      cooldownUntilMs: null,
      lastCrashAtMs: null,
      failureTimestamps: [],
      incidents: [],
    };
    if (!fs.existsSync(this.statePath)) return empty;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.statePath, 'utf8')) as Partial<PersistedIntelligenceState>;
      return {
        version: 1,
        totalAutoRecoveries: Number(parsed.totalAutoRecoveries) || 0,
        lastRecoveryAction: parsed.lastRecoveryAction ?? null,
        lastRecoveryAtMs: typeof parsed.lastRecoveryAtMs === 'number' ? parsed.lastRecoveryAtMs : null,
        lastFailureCause: parsed.lastFailureCause ?? null,
        locked: Boolean(parsed.locked),
        lockReason: typeof parsed.lockReason === 'string' ? parsed.lockReason : null,
        backoffAttempt: Number(parsed.backoffAttempt) || 0,
        cooldownUntilMs: typeof parsed.cooldownUntilMs === 'number' ? parsed.cooldownUntilMs : null,
        lastCrashAtMs: typeof parsed.lastCrashAtMs === 'number' ? parsed.lastCrashAtMs : null,
        failureTimestamps: Array.isArray(parsed.failureTimestamps)
          ? parsed.failureTimestamps.filter((x): x is number => typeof x === 'number').slice(-30)
          : [],
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents.slice(0, 40) : [],
      };
    } catch {
      return empty;
    }
  }

  private saveState(): void {
    try {
      const tmp = `${this.statePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.statePath);
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  private startEventLoopSampler(): void {
    if (this.lagSampleTimer) return;
    let lastTick = performance.now();
    this.lagSampleTimer = setInterval(() => {
      const now = performance.now();
      const lag = Math.max(0, now - lastTick - 1000);
      this.lastEventLoopLagMs = round1(lag);
      lastTick = now;
    }, 1000);
    this.lagSampleTimer.unref?.();
  }

  dispose(): void {
    if (this.lagSampleTimer) {
      clearInterval(this.lagSampleTimer);
      this.lagSampleTimer = null;
    }
  }

  recordApiLatency(durationMs: number, statusCode: number): void {
    const safeMs = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
    this.apiTotalRequests += 1;
    this.apiSumMs += safeMs;
    if (safeMs > this.apiMaxMs) this.apiMaxMs = safeMs;
    if (safeMs >= 1000) this.apiSlowCount += 1;
    if (statusCode >= 500) this.apiErrorCount += 1;
    this.apiLastRecordedAtMs = Date.now();
    this.apiLatencySamples.push(safeMs);
    if (this.apiLatencySamples.length > 150) {
      this.apiLatencySamples.shift();
    }
  }

  private getApiLatencySummary(): RuntimeApiLatencySummary {
    let p95 = 0;
    if (this.apiLatencySamples.length > 0) {
      const sorted = [...this.apiLatencySamples].sort((a, b) => a - b);
      p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
    }
    return {
      totalRequests: this.apiTotalRequests,
      avgMs: this.apiTotalRequests > 0 ? round1(this.apiSumMs / this.apiTotalRequests) : 0,
      p95Ms: round1(p95),
      maxMs: round1(this.apiMaxMs),
      slowRequestsCount: this.apiSlowCount,
      errorResponsesCount: this.apiErrorCount,
      lastRecordedAtMs: this.apiLastRecordedAtMs,
    };
  }

  private collectResourceMetrics(): RuntimeResourceMetrics {
    const now = Date.now();
    const elapsedMs = Math.max(100, now - this.prevCpuSampleAtMs);
    const deltaUsage = process.cpuUsage(this.prevCpuUsage);
    const cores = Math.max(1, os.cpus()?.length || 1);
    if (elapsedMs >= 200) {
      const totalCpuMicros = deltaUsage.user + deltaUsage.system;
      const pct = ((totalCpuMicros / 1000) / (elapsedMs * cores)) * 100;
      this.lastCpuPercent = Math.min(100, Math.max(0, round1(pct)));
      this.prevCpuUsage = process.cpuUsage();
      this.prevCpuSampleAtMs = now;
    }

    const mem = process.memoryUsage();
    const osTotal = os.totalmem();
    const osFree = os.freemem();
    const osUsedPct = osTotal > 0 ? round1(((osTotal - osFree) / osTotal) * 100) : 0;
    const storageBytes = getDirBytesSafe(this.storageRootDir);

    let storageFreeMb: number | null = null;
    let storageTotalMb: number | null = null;
    try {
      const statFs = (fs as unknown as {
        statfsSync?: (p: string) => { bavail: number; blocks: number; bsize: number };
      }).statfsSync?.(this.storageRootDir);
      if (statFs && statFs.bsize > 0) {
        storageFreeMb = Math.round((Number(statFs.bavail) * Number(statFs.bsize)) / (1024 * 1024));
        storageTotalMb = Math.round((Number(statFs.blocks) * Number(statFs.bsize)) / (1024 * 1024));
      }
    } catch {
      storageFreeMb = null;
      storageTotalMb = null;
    }

    return {
      cpuPercent: this.lastCpuPercent,
      cpuCores: cores,
      loadAvg1m: round1(os.loadavg()[0] ?? 0),
      memoryRssMb: round1(mem.rss / (1024 * 1024)),
      heapUsedMb: round1(mem.heapUsed / (1024 * 1024)),
      heapTotalMb: round1(mem.heapTotal / (1024 * 1024)),
      osTotalRamMb: Math.round(osTotal / (1024 * 1024)),
      osFreeRamMb: Math.round(osFree / (1024 * 1024)),
      osRamUsedPercent: osUsedPct,
      storageDataMb: round1(storageBytes / (1024 * 1024)),
      storageFreeMb,
      storageTotalMb,
      eventLoopLagMs: this.lastEventLoopLagMs,
    };
  }

  private computeNextRetryDelayMs(attemptZeroBased: number): number {
    const exp = Math.min(this.maxBackoffMs, this.baseBackoffMs * Math.pow(2, Math.max(0, attemptZeroBased)));
    // Bounded deterministic jitter based on attempt + count so tests stay predictable
    const jitter = Math.round(exp * 0.1);
    return Math.min(this.maxBackoffMs, exp + jitter);
  }

  private pruneWindow(nowMs: number): void {
    this.state.failureTimestamps = this.state.failureTimestamps.filter((ts) => nowMs - ts <= this.windowMs);
  }

  recordIncident(input: {
    subsystem: RuntimeIncidentRecord['subsystem'];
    message: string;
    cause?: RuntimeIncidentCause;
    countTowardCrashLoop?: boolean;
    nowMs?: number;
  }): RuntimeIncidentRecord {
    const now = input.nowMs ?? Date.now();
    const cleanMsg = sanitizeDiagnosticMessage(input.message, 280);
    const cause = input.cause ?? classifyIncidentCause(cleanMsg, input.subsystem);
    this.pruneWindow(now);

    if (input.countTowardCrashLoop) {
      this.state.failureTimestamps.push(now);
      this.state.lastCrashAtMs = now;
      this.state.backoffAttempt += 1;
      const delayMs = this.computeNextRetryDelayMs(this.state.backoffAttempt - 1);
      this.state.cooldownUntilMs = now + delayMs;
      if (this.state.failureTimestamps.length >= this.maxAttemptsInWindow) {
        this.state.locked = true;
        this.state.lockReason = `Crash-loop protection aktif: ${this.state.failureTimestamps.length} insiden dalam ${Math.round(this.windowMs / 1000)} detik (${cause}).`;
      }
    }

    this.state.lastFailureCause = cause;
    const record: RuntimeIncidentRecord = {
      id: `inc_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: now,
      subsystem: input.subsystem,
      cause,
      message: cleanMsg,
      actionTaken: null,
      outcome: 'RECORDED',
      durationMs: 0,
      attempt: this.state.backoffAttempt,
    };
    this.state.incidents = [record, ...this.state.incidents].slice(0, 40);
    this.saveState();

    this.hooks.onRuntimeEvent?.(cause === 'PLUGIN_FAULT' ? 'PLUGIN_ERROR' : 'RUNTIME_DEGRADED', {
      cause,
      message: cleanMsg,
    });
    return record;
  }

  manualOverrideCrashLoop(note = 'Owner manual override'): RuntimeIntelligenceSnapshot {
    this.state.locked = false;
    this.state.lockReason = null;
    this.state.backoffAttempt = 0;
    this.state.cooldownUntilMs = null;
    this.state.failureTimestamps = [];
    const record: RuntimeIncidentRecord = {
      id: `ovr_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: Date.now(),
      subsystem: 'RUNTIME',
      cause: this.state.lastFailureCause ?? 'UNKNOWN',
      message: sanitizeDiagnosticMessage(note, 180),
      actionTaken: 'SYNC_STATE',
      outcome: 'SUCCESS',
      durationMs: 0,
      attempt: 0,
    };
    this.state.incidents = [record, ...this.state.incidents].slice(0, 40);
    this.saveState();
    this.hooks.onRuntimeEvent?.('RUNTIME_RECOVERED', {
      cause: record.cause,
      message: 'Crash loop lock overridden by owner',
    });
    return this.getSnapshot();
  }

  async executeRecovery(options?: {
    action?: RuntimeRecoveryAction;
    causeHint?: RuntimeIncidentCause;
    forceOverride?: boolean;
    reason?: string;
    nowMs?: number;
  }): Promise<RuntimeIntelligenceRecoveryResult> {
    const now = options?.nowMs ?? Date.now();
    const startMs = Date.now();
    this.pruneWindow(now);

    const requestedAction = options?.action ?? 'AUTO';
    const cause =
      options?.causeHint ??
      this.detectPrimaryActiveCause() ??
      this.state.lastFailureCause ??
      'UNKNOWN';

    const resolvedAction: Exclude<RuntimeRecoveryAction, 'AUTO'> =
      requestedAction === 'AUTO' ? mapCauseToRecommendedRecovery(cause) : requestedAction;

    if (options?.forceOverride) {
      this.state.locked = false;
      this.state.lockReason = null;
      this.state.cooldownUntilMs = null;
    }

    if (this.state.locked && !options?.forceOverride) {
      const incident: RuntimeIncidentRecord = {
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        timestampMs: now,
        subsystem: 'RUNTIME',
        cause,
        message: this.state.lockReason || 'Recovery diblokir oleh Crash-Loop Protection.',
        actionTaken: resolvedAction,
        outcome: 'LOCKED',
        durationMs: 0,
        attempt: this.state.backoffAttempt,
      };
      this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
      this.saveState();
      return {
        ok: false,
        blockedByCrashLoop: true,
        action: requestedAction,
        resolvedAction,
        cause,
        detail: incident.message,
        incident,
        snapshot: this.getSnapshot(now),
      };
    }

    if (
      !options?.forceOverride &&
      this.state.cooldownUntilMs &&
      now < this.state.cooldownUntilMs &&
      resolvedAction === 'SAFE_RUNTIME_RESTART'
    ) {
      const waitSec = Math.max(1, Math.ceil((this.state.cooldownUntilMs - now) / 1000));
      const detail = `Cooldown recovery aktif (${waitSec}d tersisa) untuk mencegah restart beruntun.`;
      const incident: RuntimeIncidentRecord = {
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        timestampMs: now,
        subsystem: 'RUNTIME',
        cause,
        message: detail,
        actionTaken: resolvedAction,
        outcome: 'SKIPPED',
        durationMs: 0,
        attempt: this.state.backoffAttempt,
      };
      this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
      this.saveState();
      return {
        ok: false,
        blockedByCrashLoop: false,
        action: requestedAction,
        resolvedAction,
        cause,
        detail,
        incident,
        snapshot: this.getSnapshot(now),
      };
    }

    let detail = '';
    let outcome: RuntimeIncidentRecord['outcome'] = 'SUCCESS';
    let subsystem: RuntimeIncidentRecord['subsystem'] = 'RUNTIME';

    try {
      if (resolvedAction === 'RECONNECT_WA') {
        subsystem = 'WHATSAPP';
        const res = await this.hooks.reconnectWhatsAppAccounts();
        detail = `Reconnect WA selesai: ${res.reconnectedIds.length} disambungkan ulang, ${res.healthyIds.length} sudah sehat, ${res.skippedIds.length} dilewati.`;
        outcome = res.reconnectedIds.length > 0 || res.healthyIds.length > 0 ? 'SUCCESS' : 'PARTIAL';
      } else if (resolvedAction === 'RECOVER_PLUGINS') {
        subsystem = 'PLUGIN';
        const res = await this.hooks.recoverPlugins();
        detail = `Pemulihan plugin selesai: ${res.recoveredPluginIds.length} plugin pulih, ${res.isolatedPluginIds.length} tetap terisolasi.`;
        outcome = res.isolatedPluginIds.length > 0 && res.recoveredPluginIds.length === 0 ? 'PARTIAL' : 'SUCCESS';
      } else if (resolvedAction === 'SAFE_RUNTIME_RESTART') {
        subsystem = 'RUNTIME';
        if (this.hooks.requestSafeRuntimeRestart) {
          const res = await this.hooks.requestSafeRuntimeRestart(
            options?.reason || `self_healing_${cause.toLowerCase()}`
          );
          detail = res.detail;
          outcome = res.ok ? 'SUCCESS' : 'FAILED';
        } else {
          const syncRes = await this.hooks.syncStateAndAutoResume();
          detail = `Sinkronisasi & resume aman dijalankan (${syncRes.resumedIds.length} bot dilanjutkan).`;
          outcome = 'SUCCESS';
        }
      } else if (resolvedAction === 'THROTTLE_QUEUES') {
        subsystem = 'RUNTIME';
        const syncRes = await this.hooks.syncStateAndAutoResume();
        detail = `Mode stabilisasi antrean & koneksi diterapkan (${syncRes.resumedIds.length} bot disinkronkan).`;
        outcome = 'SUCCESS';
      } else {
        subsystem = 'RUNTIME';
        const syncRes = await this.hooks.syncStateAndAutoResume();
        detail = `Sinkronisasi status & layanan selesai (${syncRes.resumedIds.length} bot aktif kembali).`;
        outcome = 'SUCCESS';
      }
    } catch (err) {
      outcome = 'FAILED';
      detail = sanitizeDiagnosticMessage(err, 220);
      this.state.failureTimestamps.push(now);
      this.state.backoffAttempt += 1;
      this.state.cooldownUntilMs = now + this.computeNextRetryDelayMs(this.state.backoffAttempt - 1);
      if (this.state.failureTimestamps.length >= this.maxAttemptsInWindow) {
        this.state.locked = true;
        this.state.lockReason = `Crash-loop protection aktif setelah kegagalan beruntun (${this.state.failureTimestamps.length}x).`;
      }
    }

    if (outcome === 'SUCCESS') {
      this.state.totalAutoRecoveries += 1;
      this.state.backoffAttempt = Math.max(0, this.state.backoffAttempt - 1);
      if (options?.forceOverride) {
        this.state.locked = false;
        this.state.lockReason = null;
        this.state.failureTimestamps = [];
      }
    }

    this.state.lastRecoveryAction = resolvedAction;
    this.state.lastRecoveryAtMs = now;

    const incident: RuntimeIncidentRecord = {
      id: `rec_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: now,
      subsystem,
      cause,
      message: detail,
      actionTaken: resolvedAction,
      outcome,
      durationMs: Math.max(0, Date.now() - startMs),
      attempt: this.state.backoffAttempt,
    };
    this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
    this.saveState();

    if (outcome === 'SUCCESS') {
      this.hooks.onRuntimeEvent?.('RUNTIME_RECOVERED', { cause, message: detail });
    }

    return {
      ok: outcome === 'SUCCESS' || outcome === 'PARTIAL',
      blockedByCrashLoop: false,
      action: requestedAction,
      resolvedAction,
      cause,
      detail,
      incident,
      snapshot: this.getSnapshot(now),
    };
  }

  private detectPrimaryActiveCause(): RuntimeIncidentCause | null {
    const accounts = this.hooks.getAccountsSnapshot();
    const erroredAccounts = accounts.filter(
      (a) => a.enabled && (a.info.connectionState === 'ERROR' || a.info.lastError)
    );
    if (erroredAccounts.length > 0) {
      return classifyIncidentCause(erroredAccounts[0].info.lastError || 'socket error', 'WHATSAPP');
    }
    const pluginSnaps = this.hooks.getPluginsSnapshots();
    const erroredPlugin = pluginSnaps.flatMap((s) => s.plugins).find((p) => Boolean(p.lastError));
    if (erroredPlugin) {
      return 'PLUGIN_FAULT';
    }
    const life = this.hooks.getLifecycleStatus?.();
    if (life?.lastError) {
      return classifyIncidentCause(life.lastError, 'RUNTIME');
    }
    if (this.lastEventLoopLagMs > 300) {
      return 'EVENT_LOOP_STALL';
    }
    return null;
  }

  getSnapshot(nowMs = Date.now()): RuntimeIntelligenceSnapshot {
    this.pruneWindow(nowMs);
    const resources = this.collectResourceMetrics();
    const apiLatency = this.getApiLatencySummary();
    const life = this.hooks.getLifecycleStatus?.() ?? {
      instanceId: 'core-runtime',
      lifecycleState: 'READY' as const,
      warningCount: 0,
      fatalCount: 0,
      lastError: null,
    };

    const accounts = this.hooks.getAccountsSnapshot();
    const waConnectedAccounts = accounts.filter((a) => a.info.connectionState === 'CONNECTED').length;
    const waReconnectingAccounts = accounts.filter((a) => a.info.connectionState === 'RECONNECTING').length;
    const waErrorAccounts = accounts.filter(
      (a) => a.info.connectionState === 'ERROR' || a.info.connectionState === 'LOGGED_OUT'
    ).length;

    const allPlugins = this.hooks.getPluginsSnapshots().flatMap((s) => s.plugins);
    const pluginsEnabled = allPlugins.filter((p) => p.enabled).length;
    const pluginsErrored = allPlugins.filter((p) => Boolean(p.lastError)).length;

    const primaryPower = accounts[0]?.info.powerThermal;
    const thermalState: ThermalState = primaryPower?.thermalState ?? 'NORMAL';
    const batteryPercent: number | null = primaryPower?.lastBatteryPercent ?? null;

    const deductions: RuntimeHealthDeduction[] = [];
    const recommendations: RuntimeHealthRecommendation[] = [];

    if (life.lifecycleState === 'ERROR') {
      deductions.push({
        code: 'RUNTIME_ERROR',
        component: 'RUNTIME',
        points: 30,
        reasonId: `Lifecycle runtime berada pada status ERROR (${life.lastError || 'fatal error'}).`,
        reasonEn: `Runtime lifecycle is in ERROR state (${life.lastError || 'fatal error'}).`,
      });
      recommendations.push({
        id: 'rec-runtime-restart',
        severity: 'CRITICAL',
        titleId: 'Pulihkan Runtime Node.js',
        titleEn: 'Recover Node.js Runtime',
        detailId: 'Runtime melaporkan status ERROR. Jalankan pemulihan aman atau sinkronisasi layanan.',
        detailEn: 'Runtime reported an ERROR state. Run safe recovery or service sync.',
        actionLabelId: 'Jalankan Pemulihan',
        actionLabelEn: 'Run Recovery',
        suggestedRecovery: 'SAFE_RUNTIME_RESTART',
      });
    } else if (life.lifecycleState === 'RECOVERING' || life.lifecycleState === 'RESTARTING') {
      deductions.push({
        code: 'RUNTIME_RECOVERING',
        component: 'RUNTIME',
        points: 12,
        reasonId: `Runtime sedang dalam transisi pemulihan (${life.lifecycleState}).`,
        reasonEn: `Runtime is undergoing recovery transition (${life.lifecycleState}).`,
      });
    }

    if (this.state.locked) {
      deductions.push({
        code: 'CRASH_LOOP_LOCK',
        component: 'CRASH_LOOP',
        points: 25,
        reasonId: this.state.lockReason || 'Crash-loop protection mengunci restart otomatis.',
        reasonEn: this.state.lockReason || 'Crash-loop protection locked automatic restarts.',
      });
      recommendations.push({
        id: 'rec-crash-loop-override',
        severity: 'CRITICAL',
        titleId: 'Crash-Loop Protection Aktif',
        titleEn: 'Crash-Loop Protection Active',
        detailId: 'Terlalu banyak kegagalan beruntun terdeteksi. Periksa insiden terakhir lalu gunakan Manual Override untuk membuka kunci pemulihan.',
        detailEn: 'Repeated rapid failures triggered crash-loop lock. Inspect latest incident and use Manual Override once safe.',
        actionLabelId: 'Buka Kunci & Pulihkan',
        actionLabelEn: 'Override Lock & Recover',
        suggestedRecovery: 'SYNC_STATE',
      });
    }

    if (waErrorAccounts > 0) {
      const pts = Math.min(25, waErrorAccounts * 15);
      deductions.push({
        code: 'WA_ACCOUNT_ERROR',
        component: 'WHATSAPP',
        points: pts,
        reasonId: `${waErrorAccounts} akun WhatsApp berada pada status ERROR / LOGGED_OUT.`,
        reasonEn: `${waErrorAccounts} WhatsApp account(s) in ERROR / LOGGED_OUT state.`,
      });
      recommendations.push({
        id: 'rec-wa-reconnect',
        severity: 'WARNING',
        titleId: 'Sambungkan Ulang Akun WhatsApp',
        titleEn: 'Reconnect WhatsApp Accounts',
        detailId: 'Gunakan Reconnect WA jika sesi masih ada, atau lakukan pairing ulang bila LOGGED_OUT.',
        detailEn: 'Dispatch WA reconnect if session remains valid, or re-pair if logged out.',
        actionLabelId: 'Reconnect WA',
        actionLabelEn: 'Reconnect WA',
        suggestedRecovery: 'RECONNECT_WA',
      });
    } else if (waReconnectingAccounts > 0) {
      deductions.push({
        code: 'WA_RECONNECTING',
        component: 'WHATSAPP',
        points: 8,
        reasonId: `${waReconnectingAccounts} akun WhatsApp sedang menyambung ulang.`,
        reasonEn: `${waReconnectingAccounts} WhatsApp account(s) currently reconnecting.`,
      });
    }

    if (pluginsErrored > 0) {
      const pts = Math.min(20, pluginsErrored * 8);
      deductions.push({
        code: 'PLUGIN_ERRORS',
        component: 'PLUGINS',
        points: pts,
        reasonId: `${pluginsErrored} plugin mengalami error terisolasi di OpenPluginHost.`,
        reasonEn: `${pluginsErrored} plugin(s) encountered isolated errors in OpenPluginHost.`,
      });
      recommendations.push({
        id: 'rec-plugin-recover',
        severity: 'WARNING',
        titleId: 'Pulihkan Plugin Bermasalah',
        titleEn: 'Recover Errored Plugins',
        detailId: 'Muat ulang plugin yang mengalami error atau nonaktifkan plugin yang tetap gagal.',
        detailEn: 'Reload errored plugins cleanly or isolate persistently failing plugins.',
        actionLabelId: 'Pulihkan Plugin',
        actionLabelEn: 'Recover Plugins',
        suggestedRecovery: 'RECOVER_PLUGINS',
      });
    }

    const osFreeRatio = resources.osTotalRamMb > 0 ? resources.osFreeRamMb / resources.osTotalRamMb : 1;
    if (osFreeRatio < 0.08) {
      deductions.push({
        code: 'LOW_OS_RAM',
        component: 'MEMORY',
        points: 18,
        reasonId: `Memori bebas sistem sangat rendah (${resources.osFreeRamMb} MB tersisa).`,
        reasonEn: `System free RAM critically low (${resources.osFreeRamMb} MB remaining).`,
      });
    } else if (osFreeRatio < 0.15) {
      deductions.push({
        code: 'RAM_PRESSURE',
        component: 'MEMORY',
        points: 10,
        reasonId: `Tekanan RAM sistem terdeteksi (${resources.osRamUsedPercent}% terpakai).`,
        reasonEn: `Moderate system RAM pressure (${resources.osRamUsedPercent}% used).`,
      });
    }

    if (resources.storageFreeMb !== null && resources.storageFreeMb < 200) {
      deductions.push({
        code: 'LOW_STORAGE',
        component: 'STORAGE',
        points: 15,
        reasonId: `Sisa penyimpanan perangkat rendah (${resources.storageFreeMb} MB).`,
        reasonEn: `Device free storage is low (${resources.storageFreeMb} MB free).`,
      });
    }

    if (resources.eventLoopLagMs > 250) {
      deductions.push({
        code: 'EVENT_LOOP_LAG',
        component: 'LATENCY',
        points: 12,
        reasonId: `Lonjakan lag event loop Node.js terukur (${resources.eventLoopLagMs} ms).`,
        reasonEn: `Elevated Node.js event loop lag (${resources.eventLoopLagMs} ms).`,
      });
    }

    if (apiLatency.p95Ms > 1500) {
      deductions.push({
        code: 'HIGH_API_LATENCY',
        component: 'LATENCY',
        points: 10,
        reasonId: `Latensi P95 API lokal tinggi (${apiLatency.p95Ms} ms).`,
        reasonEn: `Elevated local API P95 latency (${apiLatency.p95Ms} ms).`,
      });
    }

    if (thermalState === 'HIGH' || thermalState === 'CRITICAL') {
      deductions.push({
        code: 'THERMAL_HIGH',
        component: 'THERMAL',
        points: thermalState === 'CRITICAL' ? 14 : 8,
        reasonId: `Suhu perangkat ${thermalState}; pembatasan antrean otomatis aktif.`,
        reasonEn: `Device thermal state ${thermalState}; queue throttling active.`,
      });
    }

    if ((life.warningCount ?? 0) > 0) {
      const warnPts = Math.min(5, life.warningCount ?? 0);
      deductions.push({
        code: 'NON_FATAL_WARNINGS',
        component: 'RUNTIME',
        points: warnPts,
        reasonId: `${life.warningCount} peringatan async terisolasi tercatat pada sesi ini.`,
        reasonEn: `${life.warningCount} isolated async warning(s) recorded this session.`,
      });
    }

    const totalDeducted = deductions.reduce((sum, item) => sum + item.points, 0);
    const healthScore = Math.max(0, Math.min(100, 100 - totalDeducted));
    const healthGrade: RuntimeIntelligenceSnapshot['healthGrade'] =
      healthScore >= 85 ? 'OPTIMAL' : healthScore >= 60 ? 'DEGRADED' : 'CRITICAL';

    if (recommendations.length === 0) {
      recommendations.push({
        id: 'rec-healthy',
        severity: 'INFO',
        titleId: 'Seluruh Komponen Runtime Sehat',
        titleEn: 'All Runtime Subsystems Healthy',
        detailId: 'Memori, latensi API, WhatsApp transport, dan OpenPluginHost beroperasi normal tanpa anomali.',
        detailEn: 'Memory, API latency, WhatsApp transport, and OpenPluginHost are operating normally.',
      });
    }

    const crashLoopStatus: RuntimeCrashLoopStatus = {
      locked: this.state.locked,
      lockReason: this.state.lockReason,
      attemptsInWindow: this.state.failureTimestamps.length,
      maxAttemptsInWindow: this.maxAttemptsInWindow,
      windowMs: this.windowMs,
      nextRetryDelayMs: this.computeNextRetryDelayMs(this.state.backoffAttempt),
      cooldownUntilMs:
        this.state.cooldownUntilMs && this.state.cooldownUntilMs > nowMs
          ? this.state.cooldownUntilMs
          : null,
      backoffAttempt: this.state.backoffAttempt,
      lastCrashAtMs: this.state.lastCrashAtMs,
      totalAutoRecoveries: this.state.totalAutoRecoveries,
      lastRecoveryAction: this.state.lastRecoveryAction,
      lastRecoveryAtMs: this.state.lastRecoveryAtMs,
      lastFailureCause: this.state.lastFailureCause,
    };

    return {
      capturedAtMs: nowMs,
      uptimeMs: Math.max(0, nowMs - this.bootTimeMs),
      instanceId: life.instanceId || 'core-runtime',
      lifecycleState: life.lifecycleState,
      bootReason: this.bootReason,
      healthScore,
      healthGrade,
      deductions,
      recommendations,
      resources,
      apiLatency,
      subsystems: {
        waTotalAccounts: accounts.length,
        waConnectedAccounts,
        waReconnectingAccounts,
        waErrorAccounts,
        pluginsTotal: allPlugins.length,
        pluginsEnabled,
        pluginsErrored,
        thermalState,
        batteryPercent,
      },
      crashLoopProtection: crashLoopStatus,
      incidents: this.state.incidents.slice(0, 25),
    };
  }

  buildSanitizedDiagnosticReport(): RuntimeIntelligenceDiagnosticReport {
    const snapshot = this.getSnapshot();
    const notes: string[] = [
      `Health Score: ${snapshot.healthScore}/100 (${snapshot.healthGrade})`,
      `Runtime: ${snapshot.lifecycleState} · uptime ${Math.floor(snapshot.uptimeMs / 1000)}s · boot=${snapshot.bootReason}`,
      `CPU ${snapshot.resources.cpuPercent}% (${snapshot.resources.cpuCores} cores) · RSS ${snapshot.resources.memoryRssMb} MB · Free RAM ${snapshot.resources.osFreeRamMb}/${snapshot.resources.osTotalRamMb} MB`,
      `WhatsApp accounts: ${snapshot.subsystems.waConnectedAccounts}/${snapshot.subsystems.waTotalAccounts} connected, ${snapshot.subsystems.waErrorAccounts} error`,
      `Plugins: ${snapshot.subsystems.pluginsEnabled}/${snapshot.subsystems.pluginsTotal} enabled, ${snapshot.subsystems.pluginsErrored} error`,
      `Crash-Loop Protection: ${snapshot.crashLoopProtection.locked ? 'LOCKED' : 'ARMED'} (${snapshot.crashLoopProtection.attemptsInWindow}/${snapshot.crashLoopProtection.maxAttemptsInWindow} failures in window)`,
    ];
    return {
      generatedAtIso: new Date(snapshot.capturedAtMs).toISOString(),
      product: 'CUYARA Core',
      packageName: 'com.cuyara.core',
      excludesCredentials: true,
      snapshot,
      sanitizedNotes: notes,
    };
  }
}
