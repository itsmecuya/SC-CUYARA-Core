import type { BatteryMode, ThermalState } from './types.ts';

export type RuntimeLatencyCategory =
  | 'COMMAND_LIGHT'
  | 'COMMAND_MEDIA'
  | 'COMMAND_AI'
  | 'MESSAGE_INCOMING'
  | 'AI_AUTO_REPLY'
  | 'STORY_WATCHER'
  | 'BACKGROUND_MEDIA';

export interface PowerProfile {
  story: number;
  media: number;
  background: number;
  aiReply: number;
  schedulerIntervalMs: number;
  nonEssentialPaused: boolean;
}

export function sanitizeBatteryMode(raw: unknown): BatteryMode {
  if (raw === 'BATTERY_SAVER' || raw === 'PERFORMANCE' || raw === 'BALANCED') {
    return raw;
  }
  return 'BALANCED';
}

export function resolveBatteryModeProfile(mode: BatteryMode): PowerProfile {
  if (mode === 'BATTERY_SAVER') {
    return {
      story: 1,
      media: 1,
      background: 1,
      aiReply: 2,
      schedulerIntervalMs: 45_000,
      nonEssentialPaused: false,
    };
  }
  if (mode === 'PERFORMANCE') {
    return {
      story: 3,
      media: 3,
      background: 4,
      aiReply: 4,
      schedulerIntervalMs: 10_000,
      nonEssentialPaused: false,
    };
  }
  return {
    story: 2,
    media: 2,
    background: 3,
    aiReply: 3,
    schedulerIntervalMs: 15_000,
    nonEssentialPaused: false,
  };
}

export function applyThermalCapToProfile(
  base: PowerProfile,
  thermalState: ThermalState
): PowerProfile {
  if (thermalState === 'NORMAL') {
    return { ...base };
  }
  if (thermalState === 'MODERATE') {
    return {
      story: Math.min(base.story, 1),
      media: Math.min(base.media, 1),
      background: Math.min(base.background, 2),
      aiReply: Math.min(base.aiReply, 2),
      schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 30_000),
      nonEssentialPaused: false,
    };
  }
  if (thermalState === 'HIGH') {
    return {
      story: 1,
      media: 1,
      background: 1,
      aiReply: 1,
      schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 45_000),
      nonEssentialPaused: true,
    };
  }
  return {
    story: 1,
    media: 1,
    background: 1,
    aiReply: 1,
    schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 60_000),
    nonEssentialPaused: true,
  };
}

export interface LatencyCategoryStats {
  count: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  lastMs: number;
  lastQueueDelayMs: number;
  lastExecMs: number;
  lastAtMs: number | null;
}

export interface TaskQueueStats {
  name: string;
  concurrency: number;
  active: number;
  pending: number;
  priorityPending: number;
  completed: number;
  failed: number;
  dropped: number;
  avgQueueDelayMs: number;
  maxQueueDelayMs: number;
}

export interface RuntimePerformanceSnapshot {
  categories: Record<RuntimeLatencyCategory, LatencyCategoryStats>;
  queues: {
    story: TaskQueueStats;
    media: TaskQueueStats;
    background: TaskQueueStats;
    aiReply: TaskQueueStats;
  };
  rateLimitedCommands: number;
  updatedAtMs: number;
}

interface LatencyBucket {
  samples: number[];
  count: number;
  sumMs: number;
  maxMs: number;
  lastMs: number;
  lastQueueDelayMs: number;
  lastExecMs: number;
  lastAtMs: number | null;
}

const ALL_CATEGORIES: RuntimeLatencyCategory[] = [
  'COMMAND_LIGHT',
  'COMMAND_MEDIA',
  'COMMAND_AI',
  'MESSAGE_INCOMING',
  'AI_AUTO_REPLY',
  'STORY_WATCHER',
  'BACKGROUND_MEDIA',
];

function createEmptyBucket(): LatencyBucket {
  return {
    samples: [],
    count: 0,
    sumMs: 0,
    maxMs: 0,
    lastMs: 0,
    lastQueueDelayMs: 0,
    lastExecMs: 0,
    lastAtMs: null,
  };
}

function roundMs(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 10) / 10;
}

export class RuntimeLatencyTracker {
  private readonly maxSamples: number;
  private readonly buckets = new Map<RuntimeLatencyCategory, LatencyBucket>();

  constructor(maxSamples = 120) {
    this.maxSamples = Math.max(10, Math.floor(maxSamples));
    for (const cat of ALL_CATEGORIES) {
      this.buckets.set(cat, createEmptyBucket());
    }
  }

  record(
    category: RuntimeLatencyCategory,
    sample: { totalMs: number; queueDelayMs?: number; execMs?: number; atMs?: number }
  ): void {
    const bucket = this.buckets.get(category) ?? createEmptyBucket();
    const total = Math.max(0, Number.isFinite(sample.totalMs) ? sample.totalMs : 0);
    const queueDelay = Math.max(0, Number.isFinite(sample.queueDelayMs ?? 0) ? (sample.queueDelayMs ?? 0) : 0);
    const exec = Math.max(
      0,
      Number.isFinite(sample.execMs ?? total - queueDelay)
        ? (sample.execMs ?? Math.max(0, total - queueDelay))
        : 0
    );

    bucket.count += 1;
    bucket.sumMs += total;
    if (total > bucket.maxMs) bucket.maxMs = total;
    bucket.lastMs = total;
    bucket.lastQueueDelayMs = queueDelay;
    bucket.lastExecMs = exec;
    bucket.lastAtMs = sample.atMs ?? Date.now();
    bucket.samples.push(total);
    if (bucket.samples.length > this.maxSamples) {
      bucket.samples.shift();
    }
    this.buckets.set(category, bucket);
  }

  getCategoryStats(category: RuntimeLatencyCategory): LatencyCategoryStats {
    const b = this.buckets.get(category) ?? createEmptyBucket();
    let p95 = 0;
    if (b.samples.length > 0) {
      const sorted = [...b.samples].sort((a, bVal) => a - bVal);
      const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
      p95 = sorted[idx] ?? 0;
    }
    return {
      count: b.count,
      avgMs: b.count > 0 ? roundMs(b.sumMs / b.count) : 0,
      p95Ms: roundMs(p95),
      maxMs: roundMs(b.maxMs),
      lastMs: roundMs(b.lastMs),
      lastQueueDelayMs: roundMs(b.lastQueueDelayMs),
      lastExecMs: roundMs(b.lastExecMs),
      lastAtMs: b.lastAtMs,
    };
  }

  getAllStats(): Record<RuntimeLatencyCategory, LatencyCategoryStats> {
    const out = {} as Record<RuntimeLatencyCategory, LatencyCategoryStats>;
    for (const cat of ALL_CATEGORIES) {
      out[cat] = this.getCategoryStats(cat);
    }
    return out;
  }
}

export interface BoundedQueueTaskMeta {
  enqueuedAtMs: number;
  startedAtMs: number;
  queueDelayMs: number;
}

export class BoundedTaskQueue {
  private readonly name: string;
  private concurrency: number;
  private readonly maxQueueSize: number;
  private readonly yieldBeforeStart: boolean;
  private nonEssentialPaused = false;
  private activeCount = 0;
  private readonly priorityQueue: Array<{ run: () => void; onDrop: () => void }> = [];
  private readonly normalQueue: Array<{ run: () => void; onDrop: () => void }> = [];
  private completed = 0;
  private failed = 0;
  private dropped = 0;
  private deferred = 0;
  private totalQueueDelayMs = 0;
  private queueDelayCount = 0;
  private maxQueueDelayMs = 0;

  constructor(options: {
    name: string;
    concurrency: number;
    maxQueueSize?: number;
    yieldBeforeStart?: boolean;
  }) {
    this.name = options.name;
    this.concurrency = Math.max(1, Math.floor(options.concurrency));
    this.maxQueueSize = Math.max(4, Math.floor(options.maxQueueSize ?? 100));
    this.yieldBeforeStart = options.yieldBeforeStart !== false;
  }

  setConcurrency(nextConcurrency: number): void {
    const safe = Math.max(1, Math.floor(Number(nextConcurrency) || 1));
    if (safe === this.concurrency) return;
    this.concurrency = safe;
    this.pump();
  }

  getConcurrency(): number {
    return this.concurrency;
  }

  setNonEssentialPaused(paused: boolean): void {
    this.nonEssentialPaused = Boolean(paused);
  }

  isNonEssentialPaused(): boolean {
    return this.nonEssentialPaused;
  }

  getDeferredCount(): number {
    return this.deferred;
  }

  private pump(): void {
    while (this.activeCount < this.concurrency) {
      const next = this.priorityQueue.shift() ?? this.normalQueue.shift();
      if (!next) break;
      next.run();
    }
  }

  enqueue<T>(
    task: (meta: BoundedQueueTaskMeta) => Promise<T>,
    options?: { priority?: boolean; dropWhenFull?: boolean; isNonEssential?: boolean }
  ): Promise<T | null> {
    const isPriority = Boolean(options?.priority);
    if (this.nonEssentialPaused && options?.isNonEssential && !isPriority) {
      this.deferred += 1;
      return Promise.resolve(null);
    }
    const totalPending = this.priorityQueue.length + this.normalQueue.length;

    if (totalPending >= this.maxQueueSize) {
      if (isPriority && this.normalQueue.length > 0) {
        const evicted = this.normalQueue.shift();
        this.dropped += 1;
        evicted?.onDrop();
      } else {
        this.dropped += 1;
        if (options?.dropWhenFull !== false) {
          return Promise.resolve(null);
        }
        return Promise.reject(
          new Error(`Antrean ${this.name} sedang penuh (${this.maxQueueSize} tugas menunggu). Coba lagi sebentar.`)
        );
      }
    }

    const enqueuedAtMs = Date.now();
    return new Promise<T | null>((resolve, reject) => {
      const execute = () => {
        const startedAtMs = Date.now();
        const queueDelayMs = Math.max(0, startedAtMs - enqueuedAtMs);
        this.totalQueueDelayMs += queueDelayMs;
        this.queueDelayCount += 1;
        if (queueDelayMs > this.maxQueueDelayMs) {
          this.maxQueueDelayMs = queueDelayMs;
        }
        Promise.resolve()
          .then(() => task({ enqueuedAtMs, startedAtMs, queueDelayMs }))
          .then(
            (val) => {
              this.completed += 1;
              resolve(val);
            },
            (err) => {
              this.failed += 1;
              reject(err);
            }
          )
          .finally(() => {
            this.activeCount -= 1;
            this.pump();
          });
      };

      const startRunner = () => {
        this.activeCount += 1;
        if (this.yieldBeforeStart) {
          setImmediate(execute);
        } else {
          execute();
        }
      };

      const entry = {
        run: startRunner,
        onDrop: () => resolve(null),
      };

      if (this.activeCount < this.concurrency) {
        startRunner();
      } else if (isPriority) {
        this.priorityQueue.push(entry);
      } else {
        this.normalQueue.push(entry);
      }
    });
  }

  async drain(timeoutMs = 3000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (
      (this.activeCount > 0 || this.priorityQueue.length > 0 || this.normalQueue.length > 0) &&
      Date.now() < deadline
    ) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  getStats(): TaskQueueStats {
    return {
      name: this.name,
      concurrency: this.concurrency,
      active: this.activeCount,
      pending: this.priorityQueue.length + this.normalQueue.length,
      priorityPending: this.priorityQueue.length,
      completed: this.completed,
      failed: this.failed,
      dropped: this.dropped,
      avgQueueDelayMs:
        this.queueDelayCount > 0 ? roundMs(this.totalQueueDelayMs / this.queueDelayCount) : 0,
      maxQueueDelayMs: roundMs(this.maxQueueDelayMs),
    };
  }
}

export type PublicCommandTier = 'LIGHT' | 'MEDIA' | 'AI';

const TIER_LIMITS: Record<PublicCommandTier, { maxHits: number; windowMs: number }> = {
  LIGHT: { maxHits: 8, windowMs: 10_000 },
  MEDIA: { maxHits: 3, windowMs: 20_000 },
  AI: { maxHits: 4, windowMs: 30_000 },
};

/**
 * Lightweight sliding-window anti-spam guard for NON-OWNER callers in PUBLIC mode.
 * Owner & SELF mode bypass this completely so owner commands remain instantaneous.
 */
export class PublicCommandRateLimiter {
  private readonly hitsByKey = new Map<string, number[]>();
  private blockedCount = 0;
  private readonly maxKeys = 1000;

  check(
    senderKey: string,
    tier: PublicCommandTier,
    nowMs: number = Date.now()
  ): { allowed: boolean; retryAfterSec: number } {
    const cleanSender = String(senderKey || '').trim() || 'unknown';
    const limit = TIER_LIMITS[tier];
    const mapKey = `${tier}:${cleanSender}`;
    const prev = this.hitsByKey.get(mapKey) ?? [];
    const active = prev.filter((ts) => nowMs - ts < limit.windowMs);

    if (active.length >= limit.maxHits) {
      this.hitsByKey.set(mapKey, active);
      this.blockedCount += 1;
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((limit.windowMs - (nowMs - oldest)) / 1000));
      return { allowed: false, retryAfterSec };
    }

    active.push(nowMs);
    this.hitsByKey.set(mapKey, active);

    if (this.hitsByKey.size > this.maxKeys) {
      for (const [k, list] of this.hitsByKey.entries()) {
        if (list.length === 0 || nowMs - list[list.length - 1] > 60_000) {
          this.hitsByKey.delete(k);
        }
      }
      while (this.hitsByKey.size > this.maxKeys) {
        const first = this.hitsByKey.keys().next().value;
        if (first) this.hitsByKey.delete(first);
        else break;
      }
    }

    return { allowed: true, retryAfterSec: 0 };
  }

  getBlockedCount(): number {
    return this.blockedCount;
  }
}
