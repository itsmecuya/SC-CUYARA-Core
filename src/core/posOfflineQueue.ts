import type { OfflinePosSyncItem, OfflinePosSyncOutcome } from './businessTypes';

export type OfflineQueueStatus = 'PENDING' | 'SYNCING' | 'SYNCED' | 'CONFLICT' | 'FAILED';

export interface OfflinePosQueuedRecord extends OfflinePosSyncItem {
  syncStatus: OfflineQueueStatus;
  retryCount: number;
  lastError?: string;
  conflictReason?: string;
  conflictDetails?: Array<{ sku: string; name: string; requested: number; available: number }>;
  syncedOrderCode?: string;
  updatedAtMs: number;
}

const STORAGE_KEY = 'cuyara_core_pos_offline_queue_v1';
const memoryFallback = new Map<string, string>();

function readStorage(key: string): string | null {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Fallback to in-memory storage during restricted test runs
  }
  return memoryFallback.get(key) ?? null;
}

function writeStorage(key: string, val: string): void {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, val);
      return;
    }
  } catch {
    // Fallback to in-memory storage
  }
  memoryFallback.set(key, val);
}

export function loadOfflinePosQueue(): OfflinePosQueuedRecord[] {
  const raw = readStorage(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflinePosQueuedRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflinePosQueue(items: OfflinePosQueuedRecord[]): OfflinePosQueuedRecord[] {
  const trimmed = items.slice(0, 300);
  writeStorage(STORAGE_KEY, JSON.stringify(trimmed));
  return trimmed;
}

export function enqueueOfflinePosTransaction(
  item: Omit<OfflinePosSyncItem, 'clientTxId' | 'idempotencyKey' | 'createdAtMs'> & {
    clientTxId?: string;
    idempotencyKey?: string;
    createdAtMs?: number;
  },
  reason?: string
): OfflinePosQueuedRecord {
  const now = item.createdAtMs ?? Date.now();
  const suffix = Math.random().toString(36).slice(2, 8);
  const clientTxId = item.clientTxId || `pos_off_${now.toString(36)}_${suffix}`;
  const idempotencyKey = item.idempotencyKey || `idem_${clientTxId}`;
  const rec: OfflinePosQueuedRecord = {
    ...item,
    clientTxId,
    idempotencyKey,
    createdAtMs: now,
    syncStatus: 'PENDING',
    retryCount: 0,
    lastError: reason,
    updatedAtMs: now,
  };
  const current = loadOfflinePosQueue().filter((x) => x.idempotencyKey !== idempotencyKey);
  saveOfflinePosQueue([rec, ...current]);
  return rec;
}

export function resolveOfflinePosConflictAction(
  clientTxId: string,
  resolution: 'FORCE_APPLY' | 'ADJUST_QTY' | 'DISCARD'
): OfflinePosQueuedRecord[] {
  const queue = loadOfflinePosQueue();
  const updated = queue.map((rec) =>
    rec.clientTxId === clientTxId
      ? {
          ...rec,
          conflictResolution: resolution,
          syncStatus: 'PENDING' as OfflineQueueStatus,
          updatedAtMs: Date.now(),
        }
      : rec
  );
  return saveOfflinePosQueue(updated);
}

export function removeOfflinePosRecord(clientTxId: string): OfflinePosQueuedRecord[] {
  const updated = loadOfflinePosQueue().filter((r) => r.clientTxId !== clientTxId);
  return saveOfflinePosQueue(updated);
}

export function clearSyncedOfflinePosRecords(): OfflinePosQueuedRecord[] {
  const updated = loadOfflinePosQueue().filter((r) => r.syncStatus !== 'SYNCED');
  return saveOfflinePosQueue(updated);
}

export function applyOfflineSyncOutcomes(
  outcomes: OfflinePosSyncOutcome[]
): OfflinePosQueuedRecord[] {
  const byId = new Map(outcomes.map((o) => [o.clientTxId, o]));
  const now = Date.now();
  const next: OfflinePosQueuedRecord[] = [];
  for (const rec of loadOfflinePosQueue()) {
    const out = byId.get(rec.clientTxId);
    if (!out) {
      next.push(rec);
      continue;
    }
    if (out.status === 'DISCARDED') {
      continue;
    }
    if (out.status === 'SYNCED' || out.status === 'DUPLICATE_SKIPPED') {
      next.push({
        ...rec,
        syncStatus: 'SYNCED',
        syncedOrderCode: out.orderCode,
        conflictReason: undefined,
        conflictDetails: undefined,
        lastError: undefined,
        updatedAtMs: now,
      });
    } else if (out.status === 'CONFLICT') {
      next.push({
        ...rec,
        syncStatus: 'CONFLICT',
        retryCount: rec.retryCount + 1,
        conflictReason: out.conflictReason,
        conflictDetails: out.conflictDetails,
        updatedAtMs: now,
      });
    } else {
      next.push({
        ...rec,
        syncStatus: 'FAILED',
        retryCount: rec.retryCount + 1,
        lastError: out.error || 'Sinkronisasi gagal.',
        updatedAtMs: now,
      });
    }
  }
  return saveOfflinePosQueue(next);
}

export async function runOfflinePosQueueSync(
  dispatcher: (
    batch: OfflinePosSyncItem[]
  ) => Promise<{
    outcomes: OfflinePosSyncOutcome[];
    syncedCount: number;
    conflictCount: number;
    duplicateCount: number;
  }>
): Promise<{
  queue: OfflinePosQueuedRecord[];
  outcomes: OfflinePosSyncOutcome[];
  syncedCount: number;
  conflictCount: number;
  duplicateCount: number;
}> {
  const current = loadOfflinePosQueue();
  const toSync = current.filter(
    (r) => r.syncStatus === 'PENDING' || r.syncStatus === 'FAILED' || Boolean(r.conflictResolution)
  );
  if (toSync.length === 0) {
    return {
      queue: current,
      outcomes: [],
      syncedCount: 0,
      conflictCount: 0,
      duplicateCount: 0,
    };
  }

  saveOfflinePosQueue(
    current.map((r) =>
      toSync.some((t) => t.clientTxId === r.clientTxId)
        ? { ...r, syncStatus: 'SYNCING' as OfflineQueueStatus }
        : r
    )
  );

  try {
    const res = await dispatcher(toSync);
    const updated = applyOfflineSyncOutcomes(res.outcomes);
    return {
      queue: updated,
      outcomes: res.outcomes,
      syncedCount: res.syncedCount,
      conflictCount: res.conflictCount,
      duplicateCount: res.duplicateCount,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Koneksi server terputus saat sinkronisasi POS.';
    const reverted = saveOfflinePosQueue(
      loadOfflinePosQueue().map((r) =>
        r.syncStatus === 'SYNCING'
          ? { ...r, syncStatus: 'FAILED' as OfflineQueueStatus, retryCount: r.retryCount + 1, lastError: msg }
          : r
      )
    );
    return {
      queue: reverted,
      outcomes: [],
      syncedCount: 0,
      conflictCount: 0,
      duplicateCount: 0,
    };
  }
}
