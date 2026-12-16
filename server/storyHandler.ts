import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  downloadMediaMessage,
  extractMessageContent,
  getContentType,
  jidNormalizedUser,
  type AnyMessageContent,
  type WACallEvent,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import {
  canonicalizeGroupParticipantId,
  isGroupTransportJid,
  resolveGroupMetadataSafe,
  toBaileysGroupJid,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  extractJidDigits,
  isLidJid,
  isPhoneNumberJid,
  resolveForwardDestinationJid,
  resolveKeyIdentity,
  resolveOwnerPrivateChatJid,
  unwrapMessageContainers,
} from './messageMonitor.ts';
import {
  withScopedBaileysTempWorkspace,
} from './tempDirectoryManager.ts';
import {
  extractEventTimestampMs,
  formatIndonesianDateTime,
} from './timeFormat.ts';
import { getActiveJobTraceContext } from './incidentDiagnostics.ts';
import {
  BoundedTaskQueue,
  type BoundedEnqueueOptions,
  type BoundedQueueTaskMeta,
  type TaskQueueStats,
} from './runtimePerformance.ts';
import type {
  BotActivityStats,
  CapturedStatusMedia,
  MediaFilterKind,
  MediaFilterSource,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  PostStoryPayload,
  PostStoryResult,
} from './types.ts';

const MAX_MEDIA_INDEX_ITEMS = 5000;
const MEDIA_KIND_ORDER = ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'OTHER'] as const;
const VALID_MEDIA_FILTER_KINDS = new Set<string>([
  'ALL',
  'IMAGE',
  'VIDEO',
  'AUDIO',
  'DOCUMENT',
  'OTHER',
]);
const VALID_MEDIA_FILTER_SOURCES = new Set<string>(['ALL', 'STATUS_STORY', 'VIEW_ONCE']);

function sanitizeStoredMediaItem(raw: unknown): CapturedStatusMedia | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  if (!id) return null;

  const mimeType =
    typeof rec.mimeType === 'string' && rec.mimeType.trim()
      ? rec.mimeType.trim()
      : 'application/octet-stream';
  const rawKind = typeof rec.kind === 'string' ? rec.kind.trim().toUpperCase() : '';
  let kind: CapturedStatusMedia['kind'] = 'IMAGE';
  if (rawKind === 'VIDEO' || (!rawKind && mimeType.toLowerCase().startsWith('video/'))) {
    kind = 'VIDEO';
  } else if (rawKind === 'AUDIO' || (!rawKind && mimeType.toLowerCase().startsWith('audio/'))) {
    kind = 'AUDIO';
  } else if (rawKind === 'IMAGE' || mimeType.toLowerCase().startsWith('image/')) {
    kind = 'IMAGE';
  } else if (rawKind === 'DOCUMENT' || rawKind === 'OTHER') {
    kind = rawKind as CapturedStatusMedia['kind'];
  }

  const rawSource = typeof rec.source === 'string' ? rec.source.trim().toUpperCase() : '';
  const source: CapturedStatusMedia['source'] =
    rawSource === 'VIEW_ONCE' ? 'VIEW_ONCE' : 'STATUS_STORY';
  const senderJid = typeof rec.senderJid === 'string' ? rec.senderJid.trim() : '';
  const senderName =
    typeof rec.senderName === 'string' && rec.senderName.trim()
      ? rec.senderName.trim()
      : normalizePhoneDigits((senderJid.split('@')[0] ?? '').split(':')[0] ?? '') || 'Unknown';
  const fileName =
    typeof rec.fileName === 'string' && rec.fileName.trim() ? rec.fileName.trim() : `${id}.bin`;
  const sizeLabel =
    typeof rec.sizeLabel === 'string' && rec.sizeLabel.trim() ? rec.sizeLabel.trim() : '—';
  const caption =
    typeof rec.caption === 'string' && rec.caption.trim() ? rec.caption.trim() : undefined;
  const capturedAtMs =
    typeof rec.capturedAtMs === 'number' && Number.isFinite(rec.capturedAtMs) && rec.capturedAtMs > 0
      ? rec.capturedAtMs
      : 0;
  const originalTimestampMs =
    typeof rec.originalTimestampMs === 'number' &&
    Number.isFinite(rec.originalTimestampMs) &&
    rec.originalTimestampMs > 0
      ? rec.originalTimestampMs
      : null;
  const localRelativePath =
    typeof rec.localRelativePath === 'string' ? rec.localRelativePath : '';

  return {
    id,
    senderJid,
    senderName,
    kind,
    source,
    fileName,
    mimeType,
    sizeLabel,
    caption,
    capturedAtMs,
    originalTimestampMs,
    localRelativePath,
    forwardedToOwner: Boolean(rec.forwardedToOwner),
  };
}

interface CachedMediaIndex {
  sorted: CapturedStatusMedia[];
  kindCounts: Record<string, number>;
  availableKinds: string[];
  sourceCounts: Record<string, number>;
}

export { resolveOwnerPrivateChatJid };

function formatReadableStoryTime(timestampMs: number | null | undefined): string {
  return formatIndonesianDateTime(timestampMs, { fallback: 'Waktu tidak tersedia' });
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter|hosted(?:\.lid)?)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtensionFromMime(mimeType: string, fallbackKind: 'IMAGE' | 'VIDEO' | 'AUDIO'): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('m4a')) return 'm4a';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('ogg') || lower.includes('opus')) return 'ogg';
  if (fallbackKind === 'IMAGE') return 'jpg';
  if (fallbackKind === 'VIDEO') return 'mp4';
  return 'ogg';
}

function safeSenderLabel(pushName: string | null | undefined): string {
  const raw = (pushName ?? '').trim();
  if (!raw) return 'Kontak';
  // Strip any long phone-like digit sequence from log display
  return raw.replace(/\d{6,}/g, '[redacted]') || 'Kontak';
}

interface DownloadedMediaOutcome {
  item: CapturedStatusMedia;
  buffer: Buffer;
  ptt?: boolean;
  gifPlayback?: boolean;
}

interface DeferredStoryEntry {
  msgId: string;
  traceId: string;
  sock: WASocket;
  msg: WAMessage;
  unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>;
  contentType: string;
  participantJid: string;
  senderInfo: { displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] };
  resolvedFilterDigits: string[];
  senderLabel: string;
  uploadedAtMs: number | null;
  receivedAtMs: number;
  attempts: number;
  maxAttempts: number;
  deferredAtMs: number;
  nextAttemptAtMs: number;
  lastReason: string;
}

const MAX_DEFERRED_STORIES = 100;

export function createStoryTraceId(): string {
  return `st_${crypto.randomBytes(4).toString('hex')}`;
}

function formatStoryErrorDetails(err: unknown): { code: string; cause: string } {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    statusCode?: unknown;
    errno?: unknown;
    name?: unknown;
    message?: unknown;
    output?: { statusCode?: unknown };
  };
  const rawCode =
    rec.code ??
    rec.output?.statusCode ??
    rec.statusCode ??
    rec.errno ??
    (err instanceof Error && err.name && err.name !== 'Error' ? err.name : undefined) ??
    'UNKNOWN_ERROR';
  const code = String(rawCode).trim() || 'UNKNOWN_ERROR';
  const rawCause = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const cause = sanitizeLogText(rawCause || 'Unknown error');
  return { code, cause };
}

export function isTransientMediaDownloadError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  if (!msg) return true;
  if (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('404') ||
    msg.includes('410') ||
    msg.includes('gone') ||
    msg.includes('not found') ||
    msg.includes('unauthorized') ||
    msg.includes('bad mac') ||
    msg.includes('decrypt')
  ) {
    return false;
  }
  return true;
}

export function isPermanentStorySendError(err: unknown): boolean {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    statusCode?: unknown;
    output?: { statusCode?: unknown };
  };
  const code = Number(rec.output?.statusCode ?? rec.statusCode ?? NaN);
  if (code === 400 || code === 401 || code === 403 || code === 404 || code === 410) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  if (!msg) return false;
  return (
    msg.includes('400') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('404') ||
    msg.includes('forbidden') ||
    msg.includes('unauthorized') ||
    msg.includes('not-acceptable') ||
    msg.includes('not registered') ||
    msg.includes('invalid jid') ||
    msg.includes('blocked')
  );
}

export class StoryPriorityQueue {
  private readonly inner: BoundedTaskQueue;

  constructor(
    concurrency = 2,
    options?: {
      maxQueueSize?: number;
      defaultTimeoutMs?: number;
      maxConsecutivePriority?: number;
      backlogThreshold?: number;
    }
  ) {
    this.inner = new BoundedTaskQueue({
      name: 'story',
      concurrency: Math.max(1, Math.floor(concurrency)),
      maxQueueSize: options?.maxQueueSize ?? 120,
      yieldBeforeStart: false,
      defaultTimeoutMs: options?.defaultTimeoutMs ?? 60_000,
      maxConsecutivePriority: options?.maxConsecutivePriority ?? 4,
      backlogThreshold: options?.backlogThreshold ?? 8,
    });
  }

  setConcurrency(nextConcurrency: number): void {
    this.inner.setConcurrency(nextConcurrency);
  }

  getConcurrency(): number {
    return this.inner.getConcurrency();
  }

  getPendingCount(): { priority: number; normal: number; active: number } {
    const stats = this.inner.getStats();
    return {
      priority: stats.priorityPending,
      normal: stats.normalPending,
      active: stats.active,
    };
  }

  getStats(): TaskQueueStats {
    return this.inner.getStats();
  }

  cancelPending(reason = 'Story pending queue cleared'): number {
    return this.inner.cancelPending(reason);
  }

  cancelAll(reason = 'Story queue cancelled'): { cancelledPending: number; abortedActive: number } {
    return this.inner.cancelAll(reason);
  }

  async drain(
    timeoutMs = 3000,
    options?: { cancelRemainingOnTimeout?: boolean; cancelReason?: string }
  ): Promise<void> {
    await this.inner.drain(timeoutMs, options);
  }

  enqueue<T>(
    task: (meta: BoundedQueueTaskMeta) => Promise<T>,
    isPriority: boolean,
    options?: Omit<BoundedEnqueueOptions, 'priority'>
  ): Promise<T> {
    return this.inner
      .enqueue(task, {
        ...options,
        priority: isPriority,
        dropWhenFull: options?.dropWhenFull ?? false,
      })
      .then((val) => val as T);
  }
}

export interface StoryHandlerCallbacks {
  botId?: string;
  botLabel?: string;
  sharedForwardedDedup?: Set<string>;
  getStats: () => BotActivityStats;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
  shouldDeferStoryMedia?: (ctx: { isPriority: boolean; senderDigits: string }) => {
    defer: boolean;
    reason?: string;
  };
  onStoryMediaDeferred?: () => void;
  isSocketActive?: (sock: WASocket) => boolean;
  enqueueDeferredResume?: (
    msgId: string,
    task: (signal: AbortSignal) => Promise<void>
  ) => Promise<void>;
  deferredRetryDelayMs?: number;
  maxDeferredRetries?: number;
  forwardRetryDelayMs?: number;
  maxForwardAttempts?: number;
  resolveDestination?: (
    sock: WASocket,
    ctx: { pluginId: string; contactDigits?: string; category: string }
  ) => string | null;
  onPriorityStory?: (
    sock: WASocket,
    msg: WAMessage,
    alreadyForwardedMedia: {
      kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
      caption?: string;
      fileName: string;
      buffer?: Buffer;
      mimeType?: string;
      gifPlayback?: boolean;
      ptt?: boolean;
    } | null
  ) => Promise<void>;
}

export class StoryAndMediaHandler {
  private readonly mediaIndexPath: string;
  private readonly configManager: ConfigManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: StoryHandlerCallbacks;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private capturedMedia: CapturedStatusMedia[] = [];
  private mediaByIdMap = new Map<string, CapturedStatusMedia>();
  private mediaIndexCache: CachedMediaIndex | null = null;
  private readonly seenStatusIds = new Set<string>();
  private readonly inFlightStatusIds = new Set<string>();
  private readonly seenCallIds = new Set<string>();
  private readonly deferredStories = new Map<string, DeferredStoryEntry>();
  private deferredFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private deferredFlushInFlight = false;
  private disposed = false;
  private readonly deferredRetryDelayMs: number;
  private readonly maxDeferredRetries: number;
  private readonly forwardRetryDelayMs: number;
  private readonly maxForwardAttempts: number;

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    contactManager: ContactManager,
    logger: StructuredBotLogger,
    callbacks: StoryHandlerCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.mediaIndexPath = resolveSafeSubpath(resolvedRoot, 'media_index.json');
    this.configManager = configManager;
    this.contactManager = contactManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.deferredRetryDelayMs = Math.max(20, Math.floor(callbacks.deferredRetryDelayMs ?? 3000));
    this.maxDeferredRetries = Math.max(1, Math.floor(callbacks.maxDeferredRetries ?? 6));
    this.forwardRetryDelayMs = Math.max(10, Math.floor(callbacks.forwardRetryDelayMs ?? 200));
    this.maxForwardAttempts = Math.max(1, Math.min(5, Math.floor(callbacks.maxForwardAttempts ?? 3)));
    this.loadMediaIndex();
  }

  private rebuildMediaLookup(): void {
    this.mediaByIdMap.clear();
    for (const item of this.capturedMedia) {
      this.mediaByIdMap.set(item.id, item);
    }
    this.mediaIndexCache = null;
  }

  private getOrBuildMediaIndex(): CachedMediaIndex {
    if (this.mediaIndexCache) {
      return this.mediaIndexCache;
    }
    const sorted = [...this.capturedMedia].sort((a, b) => {
      if (b.capturedAtMs !== a.capturedAtMs) return b.capturedAtMs - a.capturedAtMs;
      return a.id.localeCompare(b.id);
    });
    const kindCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    for (const item of sorted) {
      const k = String(item.kind || 'OTHER').toUpperCase();
      kindCounts[k] = (kindCounts[k] ?? 0) + 1;
      const s = item.source === 'VIEW_ONCE' ? 'VIEW_ONCE' : 'STATUS_STORY';
      sourceCounts[s] = (sourceCounts[s] ?? 0) + 1;
    }
    const availableKinds: string[] = [];
    for (const k of MEDIA_KIND_ORDER) {
      if ((kindCounts[k] ?? 0) > 0) availableKinds.push(k);
    }
    for (const k of Object.keys(kindCounts)) {
      if (!availableKinds.includes(k) && kindCounts[k] > 0) {
        availableKinds.push(k);
      }
    }
    this.mediaIndexCache = {
      sorted,
      kindCounts,
      availableKinds,
      sourceCounts,
    };
    return this.mediaIndexCache;
  }

  private loadMediaIndex(): void {
    if (!fs.existsSync(this.mediaIndexPath)) return;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.mediaIndexPath, 'utf8')
      ) as unknown[];
      if (Array.isArray(parsed)) {
        const cleaned: CapturedStatusMedia[] = [];
        const seen = new Set<string>();
        for (const raw of parsed) {
          if (cleaned.length >= MAX_MEDIA_INDEX_ITEMS) break;
          const item = sanitizeStoredMediaItem(raw);
          if (item && !seen.has(item.id)) {
            seen.add(item.id);
            cleaned.push(item);
            if (item.forwardedToOwner) {
              this.seenStatusIds.add(item.id);
            }
          }
        }
        this.capturedMedia = cleaned;
        this.rebuildMediaLookup();
      }
    } catch {
      this.capturedMedia = [];
      this.rebuildMediaLookup();
    }
  }

  private saveMediaIndex(): void {
    const tmpPath = `${this.mediaIndexPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify(this.capturedMedia.slice(0, MAX_MEDIA_INDEX_ITEMS), null, 2),
      'utf8'
    );
    fs.renameSync(tmpPath, this.mediaIndexPath);
  }

  getCapturedMediaCount(): number {
    return this.capturedMedia.length;
  }

  getCapturedMedia(): CapturedStatusMedia[] {
    return [...this.getOrBuildMediaIndex().sorted];
  }

  getCapturedMediaById(id: string): CapturedStatusMedia | null {
    return this.mediaByIdMap.get(id) ?? null;
  }

  queryCapturedMediaPaginated(options: PaginatedMediaQuery = {}): PaginatedMediaResponse {
    const rawLimit = Number(options.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 30;
    const rawOffset = Number(options.offset);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const q = String(options.q ?? '').trim().toLowerCase().slice(0, 120);
    const candidateKind = String(options.kind ?? 'ALL').trim().toUpperCase();
    const kind: MediaFilterKind = VALID_MEDIA_FILTER_KINDS.has(candidateKind)
      ? (candidateKind as MediaFilterKind)
      : 'ALL';
    const candidateSource = String(options.source ?? 'ALL').trim().toUpperCase();
    const source: MediaFilterSource = VALID_MEDIA_FILTER_SOURCES.has(candidateSource)
      ? (candidateSource as MediaFilterSource)
      : 'ALL';

    const index = this.getOrBuildMediaIndex();
    const needsFilter = Boolean(q) || kind !== 'ALL' || source !== 'ALL';
    const filtered = needsFilter
      ? index.sorted.filter((item) => {
          const itemKind = String(item.kind || 'OTHER').toUpperCase();
          if (kind !== 'ALL' && itemKind !== kind) return false;
          if (source !== 'ALL' && item.source !== source) return false;
          if (q) {
            const hit =
              item.fileName.toLowerCase().includes(q) ||
              item.senderName.toLowerCase().includes(q) ||
              item.senderJid.toLowerCase().includes(q) ||
              item.mimeType.toLowerCase().includes(q) ||
              itemKind.toLowerCase().includes(q) ||
              item.source.toLowerCase().includes(q) ||
              (typeof item.caption === 'string' && item.caption.toLowerCase().includes(q));
            if (!hit) return false;
          }
          return true;
        })
      : index.sorted;

    const items = filtered.slice(offset, offset + limit);
    const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;

    return {
      items,
      total: index.sorted.length,
      filteredTotal: filtered.length,
      limit,
      offset,
      hasMore: nextOffset !== null,
      nextOffset,
      kindCounts: { ...index.kindCounts },
      availableKinds: [...index.availableKinds],
      sourceCounts: { ...index.sourceCounts },
    };
  }

  clearCapturedMedia(): void {
    this.capturedMedia = [];
    this.rebuildMediaLookup();
    this.seenStatusIds.clear();
    if (fs.existsSync(this.mediaIndexPath)) {
      fs.unlinkSync(this.mediaIndexPath);
    }
  }

  private isAllowedByFilter(candidateDigits: string[]): { allowed: boolean; reason?: string } {
    const config = this.configManager.get();
    const normalizedBlack = config.blackList.map((n) => normalizePhoneDigits(n)).filter(Boolean);
    const normalizedWhite = config.whiteList.map((n) => normalizePhoneDigits(n)).filter(Boolean);
    const normalizedPriority = (config.priorityNumbers ?? [])
      .map((n) => normalizePhoneDigits(n))
      .filter((d) => d.length >= 6);

    if (candidateDigits.some((digits) => normalizedBlack.includes(digits))) {
      return { allowed: false, reason: 'masuk Blacklist' };
    }
    if (
      normalizedPriority.length > 0 &&
      candidateDigits.some((digits) => normalizedPriority.includes(digits))
    ) {
      return { allowed: true };
    }
    if (
      normalizedWhite.length > 0 &&
      !candidateDigits.some((digits) => normalizedWhite.includes(digits))
    ) {
      return { allowed: false, reason: 'tidak ada di Whitelist' };
    }
    return { allowed: true };
  }

  private buildStoryForwardCaption(params: {
    displayName: string;
    phoneNumberLabel: string;
    storyType: 'FOTO' | 'VIDEO' | 'SOUND' | 'TEKS';
    uploadedAtMs: number | null;
    bodyText?: string;
  }): string {
    const phonePart = params.phoneNumberLabel ? ` (${params.phoneNumberLabel})` : '';
    const lines = [
      'NEW STORY WA',
      '',
      `Dari: ${params.displayName}${phonePart}`,
      '',
      `Tipe: ${params.storyType}`,
      '',
      `Jam: ${formatReadableStoryTime(params.uploadedAtMs)}`,
    ];
    if (this.callbacks.botLabel) {
      lines.push(`Bot: ${this.callbacks.botLabel}`);
    }
    if (params.bodyText && params.bodyText.length > 0) {
      lines.push('');
      lines.push(params.bodyText);
    }
    lines.push('');
    lines.push('CUYARA Assistant - @ITSME.CUYA');
    return lines.join('\n');
  }

  private buildForwardCaption(
    senderLabel: string,
    phoneNumberLabel: string,
    kind: 'IMAGE' | 'VIDEO' | 'AUDIO',
    originalCaption: string | undefined,
    language: 'id' | 'en',
    source: 'STATUS_STORY' | 'VIEW_ONCE' = 'STATUS_STORY',
    uploadedAtMs: number | null = null
  ): string {
    if (source === 'STATUS_STORY') {
      const storyType = kind === 'IMAGE' ? 'FOTO' : kind === 'VIDEO' ? 'VIDEO' : 'SOUND';
      return this.buildStoryForwardCaption({
        displayName: senderLabel,
        phoneNumberLabel,
        storyType,
        uploadedAtMs,
        bodyText: originalCaption,
      });
    }
    const header =
      language === 'id'
        ? `[CUYARA Auto Downloader] View Once ${kind} dari ${senderLabel}`
        : `[CUYARA Auto Downloader] View Once ${kind} from ${senderLabel}`;
    const cleanCaption = originalCaption?.trim();
    return cleanCaption ? `${header}\n\n${cleanCaption}` : header;
  }

  private isStoryDedupedAcrossBots(destJid: string, msgId: string): boolean {
    if (!this.callbacks.sharedForwardedDedup) return false;
    return this.callbacks.sharedForwardedDedup.has(`story:${destJid}:${msgId}`);
  }

  private markStoryDedupedAcrossBots(destJid: string, msgId: string): void {
    if (!this.callbacks.sharedForwardedDedup) return;
    const key = `story:${destJid}:${msgId}`;
    this.callbacks.sharedForwardedDedup.add(key);
    if (this.callbacks.sharedForwardedDedup.size > 4000) {
      const first = this.callbacks.sharedForwardedDedup.values().next().value;
      if (first) this.callbacks.sharedForwardedDedup.delete(first);
    }
  }

  private async resolveStorySenderInfo(
    sock: WASocket,
    msg: WAMessage
  ): Promise<{ displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] }> {
    const config = this.configManager.get();
    const extraParticipant = (msg as { participant?: string }).participant;
    const identity = await resolveKeyIdentity(sock, msg.key, extraParticipant);
    const pnDigits =
      extractJidDigits(msg.key.participantAlt) ||
      extractJidDigits(msg.key.participant) ||
      extractJidDigits(extraParticipant) ||
      identity.digits[0] ||
      '';
    const knownContact = this.contactManager.getAll().find(
      (c) =>
        (pnDigits && c.phoneNumber === pnDigits) ||
        identity.pnJids.some((pn) => c.jid === pn) ||
        (msg.key.participantAlt && c.jid === msg.key.participantAlt)
    );
    const displayName =
      sanitizeDisplayName(knownContact?.name) ||
      sanitizeDisplayName(msg.pushName) ||
      (pnDigits ? `+${pnDigits}` : 'Kontak WhatsApp');
    const phoneLabel = pnDigits ? maskPhoneNumber(pnDigits, config.sensorNomor) : '';
    return { displayName, phoneLabel, pnDigits, allLidJids: identity.lidJids };
  }

  hasPendingOrHandledStory(msgId: string | undefined | null): boolean {
    if (!msgId) return false;
    return (
      this.seenStatusIds.has(msgId) ||
      this.inFlightStatusIds.has(msgId) ||
      this.deferredStories.has(msgId)
    );
  }

  private async sendMediaToOwnerPrivateChat(
    sock: WASocket,
    downloaded: DownloadedMediaOutcome,
    senderDisplayName: string,
    phoneNumberLabel: string,
    uploadedAtMs: number | null,
    options?: { traceId?: string; pnDigits?: string }
  ): Promise<boolean> {
    if (downloaded.item.forwardedToOwner) {
      return true;
    }
    const config = this.configManager.get();
    const traceId = options?.traceId || createStoryTraceId();
    const senderDigits =
      options?.pnDigits ||
      (isPhoneNumberJid(downloaded.item.senderJid)
        ? normalizePhoneDigits((downloaded.item.senderJid.split('@')[0] ?? '').split(':')[0] ?? '')
        : '');
    const pluginId = downloaded.item.source === 'VIEW_ONCE' ? 'view-once' : 'story-downloader';
    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId,
          contactDigits: senderDigits || undefined,
          category: downloaded.item.source === 'VIEW_ONCE' ? 'MEDIA' : 'STORY',
        })
      : resolveForwardDestinationJid(sock, config);
    const kind = downloaded.item.kind;
    const isStory = downloaded.item.source === 'STATUS_STORY';
    const logCat = isStory ? 'STORY' : 'VIEW_ONCE';

    if (!destJid || destJid === 'status@broadcast' || !destJid.includes('@')) {
      this.logger.push(
        'ERROR',
        logCat,
        `${isStory ? '[STORY_FORWARD_FAILED] ' : ''}Pengiriman media ${kind} gagal: tujuan penerusan tidak valid atau tidak tersedia (traceId=${traceId}, msgId=${downloaded.item.id}, mode=${config.forwardTargetMode}, target=${destJid ?? 'null'}).`
      );
      return false;
    }

    if (isStory && this.isStoryDedupedAcrossBots(destJid, downloaded.item.id)) {
      downloaded.item.forwardedToOwner = true;
      this.saveMediaIndex();
      this.logger.push(
        'INFO',
        logCat,
        `[STORY_DEDUP_SKIPPED] Pengiriman media ${kind} dilewati karena sudah diteruskan bot lain (traceId=${traceId}, msgId=${downloaded.item.id}).`
      );
      return true;
    }

    const destDomain = destJid.split('@')[1] ?? 'unknown';
    this.logger.push(
      'INFO',
      logCat,
      `${isStory ? '[STORY_FORWARD_STARTED] ' : ''}Forwarding media ${kind} dimulai (traceId=${traceId}, msgId=${downloaded.item.id}, mode=${config.forwardTargetMode}, domain=@${destDomain}, buffer=${downloaded.item.sizeLabel}, mime=${downloaded.item.mimeType}).`
    );

    const lang = config.language;
    const caption = this.buildForwardCaption(
      senderDisplayName,
      phoneNumberLabel,
      kind,
      downloaded.item.caption,
      lang,
      downloaded.item.source,
      uploadedAtMs
    );

    let audioCaptionSent = false;
    for (let attempt = 1; attempt <= this.maxForwardAttempts; attempt += 1) {
      if (this.disposed || (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(sock))) {
        this.logger.push(
          'WARN',
          logCat,
          `${isStory ? '[STORY_FORWARD_FAILED] ' : ''}Pengiriman media ${kind} dihentikan karena runtime/socket tidak lagi aktif (traceId=${traceId}, msgId=${downloaded.item.id}, attempt=${attempt}).`
        );
        return false;
      }

      try {
        let sentId: string | undefined | null;
        const activeTrace = getActiveJobTraceContext();
        if (activeTrace?.traceStore) {
          activeTrace.stage = 'STORY_FORWARD';
          activeTrace.traceStore.appendEvent(activeTrace.traceId, {
            eventType: 'PROCESSING',
            stage: 'STORY_FORWARD',
            attempt: activeTrace.attempt,
            attemptId: activeTrace.attemptId,
            message: `Mengirim media ${kind} (${downloaded.item.sizeLabel}) ke tujuan aktif (attempt=${attempt})`,
          });
        }
        if (kind === 'IMAGE') {
          const sent = await withScopedBaileysTempWorkspace(
            { feature: 'story-media-upload', botId: this.callbacks.botId },
            async () =>
              await sock.sendMessage(destJid, {
                image: downloaded.buffer,
                caption,
                mimetype: downloaded.item.mimeType || 'image/jpeg',
              })
          );
          sentId = sent?.key?.id;
          this.callbacks.rememberSentId(sentId);
          this.callbacks.patchStats((prev) => ({
            ...prev,
            messagesOut: (prev.messagesOut ?? 0) + 1,
          }));
        } else if (kind === 'VIDEO') {
          const sent = await withScopedBaileysTempWorkspace(
            { feature: 'story-media-upload', botId: this.callbacks.botId },
            async () =>
              await sock.sendMessage(destJid, {
                video: downloaded.buffer,
                caption,
                mimetype: downloaded.item.mimeType || 'video/mp4',
                gifPlayback: Boolean(downloaded.gifPlayback),
              })
          );
          sentId = sent?.key?.id;
          this.callbacks.rememberSentId(sentId);
          this.callbacks.patchStats((prev) => ({
            ...prev,
            messagesOut: (prev.messagesOut ?? 0) + 1,
          }));
        } else {
          if (isStory && !audioCaptionSent) {
            const textSent = await sock.sendMessage(destJid, { text: caption });
            audioCaptionSent = true;
            this.callbacks.rememberSentId(textSent?.key?.id);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          }
          const sent = await withScopedBaileysTempWorkspace(
            { feature: 'story-media-upload', botId: this.callbacks.botId },
            async () =>
              await sock.sendMessage(destJid, {
                audio: downloaded.buffer,
                mimetype: downloaded.item.mimeType || 'audio/ogg; codecs=opus',
                ptt: Boolean(downloaded.ptt),
              })
          );
          sentId = sent?.key?.id;
          this.callbacks.rememberSentId(sentId);
          this.callbacks.patchStats((prev) => ({
            ...prev,
            messagesOut: (prev.messagesOut ?? 0) + 1,
          }));
        }

        if (isStory) {
          this.markStoryDedupedAcrossBots(destJid, downloaded.item.id);
        }
        downloaded.item.forwardedToOwner = true;
        this.saveMediaIndex();

        this.logger.push(
          'INFO',
          logCat,
          `${isStory ? '[STORY_FORWARD_SUCCESS] ' : ''}Pengiriman media ${kind} ke tujuan aktif berhasil (traceId=${traceId}, msgId=${downloaded.item.id}, outMsgId=${sentId ?? 'ok'}, attempt=${attempt}).`
        );
        return true;
      } catch (err) {
        const { code, cause } = formatStoryErrorDetails(err);
        const permanent = isPermanentStorySendError(err);
        if (!permanent && attempt < this.maxForwardAttempts && !this.disposed) {
          const waitMs = this.forwardRetryDelayMs * attempt;
          this.logger.push(
            'WARN',
            logCat,
            `Pengiriman media ${kind} gagal sementara pada percobaan #${attempt}/${this.maxForwardAttempts} (traceId=${traceId}, msgId=${downloaded.item.id}, errorCode=${code}): ${cause} — mencoba ulang dalam ${waitMs}ms...`
          );
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        this.logger.push(
          'ERROR',
          logCat,
          `${isStory ? '[STORY_FORWARD_FAILED] ' : ''}Pengiriman media ${kind} ke tujuan aktif gagal (traceId=${traceId}, msgId=${downloaded.item.id}, errorCode=${code}, attempt=${attempt}): ${cause}`
        );
        return false;
      }
    }
    return false;
  }

  getDeferredStoriesCount(): number {
    return this.deferredStories.size;
  }

  cancelDeferredStories(reason = 'Cancelled'): number {
    if (this.deferredFlushTimer) {
      clearTimeout(this.deferredFlushTimer);
      this.deferredFlushTimer = null;
    }
    const count = this.deferredStories.size;
    if (count > 0) {
      this.deferredStories.clear();
      this.logger.push(
        'INFO',
        'STORY',
        `Membersihkan ${count} antrean story tertunda (${sanitizeLogText(reason)}).`
      );
    }
    return count;
  }

  dispose(reason = 'Disposed'): void {
    this.disposed = true;
    this.cancelDeferredStories(reason);
  }

  private scheduleDeferredFlush(): void {
    if (this.disposed || this.deferredStories.size === 0) return;
    if (this.deferredFlushTimer) {
      clearTimeout(this.deferredFlushTimer);
      this.deferredFlushTimer = null;
    }
    const now = Date.now();
    let earliestMs = now + this.deferredRetryDelayMs;
    for (const entry of this.deferredStories.values()) {
      if (entry.nextAttemptAtMs < earliestMs) {
        earliestMs = entry.nextAttemptAtMs;
      }
    }
    const waitMs = Math.max(15, earliestMs - now);
    this.deferredFlushTimer = setTimeout(() => {
      this.deferredFlushTimer = null;
      void this.resumeDeferredStories('retry_timer');
    }, waitMs);
    this.deferredFlushTimer.unref?.();
  }

  private isPrioritySenderDigits(candidateDigits: string[]): boolean {
    const config = this.configManager.get();
    const normalizedPriorityDigits = new Set(
      (config.priorityNumbers ?? []).map((n) => normalizePhoneDigits(n)).filter((d) => d.length >= 6)
    );
    return candidateDigits.some((d) => normalizedPriorityDigits.has(d));
  }

  private async executeStoryMediaAndForward(params: {
    sock: WASocket;
    msg: WAMessage;
    msgId: string;
    traceId: string;
    unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>;
    contentType: string;
    participantJid: string;
    senderInfo: { displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] };
    resolvedFilterDigits: string[];
    senderLabel: string;
    uploadedAtMs: number | null;
    receivedAtMs: number;
    isDeferredResume?: boolean;
  }): Promise<{
    deferred: boolean;
    deferReason?: string;
    markAsSeen: boolean;
    downloadMs: number;
    forwardMs: number;
    actionParts: string[];
    mediaResult: {
      kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
      caption?: string;
      fileName: string;
      buffer?: Buffer;
      mimeType?: string;
      gifPlayback?: boolean;
      ptt?: boolean;
    } | null;
  }> {
    const {
      sock,
      msg,
      msgId,
      traceId,
      unwrapped,
      contentType,
      participantJid,
      senderInfo,
      resolvedFilterDigits,
      senderLabel,
      uploadedAtMs,
      receivedAtMs,
      isDeferredResume,
    } = params;
    const config = this.configManager.get();
    const actionParts: string[] = [];
    let downloadMs = 0;
    let forwardMs = 0;

    if (!config.downloadMediaStatus) {
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Pengunduhan & forward story tidak memenuhi konfigurasi fitur (traceId=${traceId}, msgId=${msgId}, eligible=false, reason=downloadMediaStatus_disabled, downloadMediaStatus=OFF).`
      );
      return { deferred: false, markAsSeen: true, downloadMs, forwardMs, actionParts, mediaResult: null };
    }

    const isPrioritySenderStatus = this.isPrioritySenderDigits(resolvedFilterDigits);
    if (this.callbacks.shouldDeferStoryMedia) {
      const deferral = this.callbacks.shouldDeferStoryMedia({
        isPriority: isPrioritySenderStatus,
        senderDigits: senderInfo.pnDigits || resolvedFilterDigits[0] || '',
      });
      if (deferral.defer) {
        if (!isDeferredResume) {
          this.callbacks.onStoryMediaDeferred?.();
          if (!this.disposed && !this.deferredStories.has(msgId)) {
            if (this.deferredStories.size >= MAX_DEFERRED_STORIES) {
              const oldestKey = this.deferredStories.keys().next().value;
              if (oldestKey) {
                this.deferredStories.delete(oldestKey);
                this.logger.push(
                  'WARN',
                  'STORY',
                  `[STORY_DEFERRED] Antrean story tertunda penuh (${MAX_DEFERRED_STORIES}); entri tertua (msgId=${oldestKey}) dibersihkan.`
                );
              }
            }
            const now = Date.now();
            const reasonLabel = deferral.reason || 'proteksi termal/backpressure';
            this.deferredStories.set(msgId, {
              msgId,
              traceId,
              sock,
              msg,
              unwrapped,
              contentType,
              participantJid,
              senderInfo,
              resolvedFilterDigits,
              senderLabel,
              uploadedAtMs,
              receivedAtMs,
              attempts: 0,
              maxAttempts: this.maxDeferredRetries,
              deferredAtMs: now,
              nextAttemptAtMs: now + this.deferredRetryDelayMs,
              lastReason: reasonLabel,
            });
            this.scheduleDeferredFlush();
            this.logger.push(
              'WARN',
              'STORY',
              `[STORY_DEFERRED] Unduhan media story non-prioritas ditunda sementara (traceId=${traceId}, msgId=${msgId}, priority=false, reason=${reasonLabel}, retryIn=${this.deferredRetryDelayMs}ms, attempt=0/${this.maxDeferredRetries}).`
            );
          }
        }
        return {
          deferred: true,
          deferReason: deferral.reason || 'proteksi termal/backpressure',
          markAsSeen: false,
          downloadMs,
          forwardMs,
          actionParts,
          mediaResult: null,
        };
      }
    }

    if (contentType === 'conversation' || contentType === 'extendedTextMessage') {
      const textBody =
        contentType === 'conversation'
          ? unwrapped.conversation ?? ''
          : unwrapped.extendedTextMessage?.text ?? '';
      if (textBody.trim().length > 0) {
        const destJid = this.callbacks.resolveDestination
          ? this.callbacks.resolveDestination(sock, {
              pluginId: 'story-downloader',
              contactDigits: senderInfo.pnDigits || undefined,
              category: 'STORY',
            })
          : resolveForwardDestinationJid(sock, config);
        if (!destJid || destJid === 'status@broadcast' || !destJid.includes('@')) {
          this.logger.push(
            'ERROR',
            'STORY',
            `[STORY_FORWARD_FAILED] Pengiriman story teks gagal (traceId=${traceId}, msgId=${msgId}): tujuan penerusan tidak valid atau tidak tersedia (mode=${config.forwardTargetMode}, target=${destJid ?? 'null'}).`
          );
          return { deferred: false, markAsSeen: false, downloadMs, forwardMs, actionParts, mediaResult: null };
        }
        if (this.isStoryDedupedAcrossBots(destJid, msgId)) {
          this.logger.push(
            'INFO',
            'STORY',
            `[STORY_DEDUP_SKIPPED] Pengiriman story teks (traceId=${traceId}, msgId=${msgId}) dilewati karena sudah diteruskan bot lain.`
          );
          return { deferred: false, markAsSeen: true, downloadMs, forwardMs, actionParts, mediaResult: null };
        }
        const textCaption = this.buildStoryForwardCaption({
          displayName: senderInfo.displayName,
          phoneNumberLabel: senderInfo.phoneLabel,
          storyType: 'TEKS',
          uploadedAtMs,
          bodyText: textBody,
        });
        this.logger.push(
          'INFO',
          'STORY',
          `[STORY_FORWARD_STARTED] Forwarding story teks dimulai (traceId=${traceId}, msgId=${msgId}, mode=${config.forwardTargetMode}).`
        );
        const fwdStart = Date.now();
        let textSentOk = false;
        for (let attempt = 1; attempt <= this.maxForwardAttempts; attempt += 1) {
          if (this.disposed || (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(sock))) {
            break;
          }
          try {
            const sent = await sock.sendMessage(destJid, { text: textCaption });
            forwardMs = Date.now() - fwdStart;
            this.callbacks.rememberSentId(sent?.key?.id);
            this.markStoryDedupedAcrossBots(destJid, msgId);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
            this.logger.push(
              'INFO',
              'STORY',
              `[STORY_FORWARD_SUCCESS] Pengiriman story teks ke tujuan aktif berhasil (traceId=${traceId}, msgId=${msgId}, outMsgId=${sent?.key?.id ?? 'ok'}, forwardMs=${forwardMs}, attempt=${attempt}).`
            );
            actionParts.push('Teks Story');
            textSentOk = true;
            break;
          } catch (err) {
            forwardMs = Date.now() - fwdStart;
            const { code, cause } = formatStoryErrorDetails(err);
            const permanent = isPermanentStorySendError(err);
            if (!permanent && attempt < this.maxForwardAttempts && !this.disposed) {
              await new Promise((r) => setTimeout(r, this.forwardRetryDelayMs * attempt));
              continue;
            }
            this.logger.push(
              'ERROR',
              'STORY',
              `[STORY_FORWARD_FAILED] Pengiriman story teks gagal (traceId=${traceId}, msgId=${msgId}, errorCode=${code}, attempt=${attempt}): ${cause}`
            );
            break;
          }
        }
        return {
          deferred: false,
          markAsSeen: textSentOk,
          downloadMs,
          forwardMs,
          actionParts,
          mediaResult: null,
        };
      }
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Story teks (traceId=${traceId}, msgId=${msgId}) kosong — dilewati.`
      );
      return { deferred: false, markAsSeen: true, downloadMs, forwardMs, actionParts, mediaResult: null };
    }

    const dlStart = Date.now();
    const dlResult = await this.tryDownloadMedia(
      sock,
      msg,
      unwrapped,
      contentType,
      senderInfo.pnDigits ? `${senderInfo.pnDigits}@s.whatsapp.net` : participantJid,
      senderLabel,
      'STATUS_STORY',
      traceId
    );
    downloadMs = Date.now() - dlStart;
    if (!dlResult.outcome) {
      return {
        deferred: false,
        markAsSeen: !dlResult.transientFailure,
        downloadMs,
        forwardMs,
        actionParts,
        mediaResult: null,
      };
    }

    const downloaded = dlResult.outcome;
    this.callbacks.patchStats((prev) => ({
      ...prev,
      mediaDownloaded: prev.mediaDownloaded + 1,
    }));
    const fwdStart = Date.now();
    const sentOk = await this.sendMediaToOwnerPrivateChat(
      sock,
      downloaded,
      senderInfo.displayName,
      senderInfo.phoneLabel,
      uploadedAtMs,
      { traceId, pnDigits: senderInfo.pnDigits || undefined }
    );
    forwardMs = Date.now() - fwdStart;
    actionParts.push(`Media (${downloaded.item.fileName}, forwarded=${String(sentOk)})`);
    return {
      deferred: false,
      markAsSeen: sentOk,
      downloadMs,
      forwardMs,
      actionParts,
      mediaResult: {
        kind: downloaded.item.kind,
        caption: downloaded.item.caption,
        fileName: downloaded.item.fileName,
        buffer: downloaded.buffer,
        mimeType: downloaded.item.mimeType,
        gifPlayback: downloaded.gifPlayback,
        ptt: downloaded.ptt,
      },
    };
  }

  async resumeDeferredStories(
    trigger = 'manual',
    options?: { ignoreBackoff?: boolean }
  ): Promise<number> {
    if (this.disposed || this.deferredFlushInFlight || this.deferredStories.size === 0) {
      return 0;
    }
    this.deferredFlushInFlight = true;
    let resumedCount = 0;
    const scheduledTasks: Array<Promise<void>> = [];

    try {
      const now = Date.now();
      const snapshot = Array.from(this.deferredStories.values());
      for (const entry of snapshot) {
        if (this.disposed) break;
        if (!options?.ignoreBackoff && entry.nextAttemptAtMs > now) {
          continue;
        }

        if (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(entry.sock)) {
          this.deferredStories.delete(entry.msgId);
          this.logger.push(
            'WARN',
            'STORY',
            `[STORY_DEFERRED] Story tertunda dibatalkan karena koneksi WhatsApp tidak lagi aktif (traceId=${entry.traceId}, msgId=${entry.msgId}).`
          );
          continue;
        }

        const config = this.configManager.get();
        if (!config.downloadMediaStatus) {
          this.deferredStories.delete(entry.msgId);
          this.seenStatusIds.add(entry.msgId);
          this.logger.push(
            'INFO',
            'STORY',
            `[STORY_ELIGIBILITY_CHECK] Story tertunda dibatalkan karena downloadMediaStatus=OFF (traceId=${entry.traceId}, msgId=${entry.msgId}).`
          );
          continue;
        }

        const filterCheck = this.isAllowedByFilter(entry.resolvedFilterDigits);
        if (!filterCheck.allowed) {
          this.deferredStories.delete(entry.msgId);
          this.seenStatusIds.add(entry.msgId);
          this.logger.push(
            'INFO',
            'STORY',
            `[STORY_ELIGIBILITY_CHECK] Story tertunda dilewati karena perubahan filter (${filterCheck.reason}, traceId=${entry.traceId}, msgId=${entry.msgId}).`
          );
          continue;
        }

        const isPriority = this.isPrioritySenderDigits(entry.resolvedFilterDigits);
        if (this.callbacks.shouldDeferStoryMedia) {
          const deferral = this.callbacks.shouldDeferStoryMedia({
            isPriority,
            senderDigits: entry.senderInfo.pnDigits || entry.resolvedFilterDigits[0] || '',
          });
          if (deferral.defer) {
            entry.attempts += 1;
            entry.lastReason = deferral.reason || 'proteksi termal/backpressure';
            if (entry.attempts >= entry.maxAttempts) {
              this.deferredStories.delete(entry.msgId);
              this.logger.push(
                'ERROR',
                'STORY',
                `[STORY_DOWNLOAD_FAILED] Story tertunda melebihi batas retry (${entry.attempts}/${entry.maxAttempts}, traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${entry.lastReason}) — dibersihkan.`
              );
            } else {
              const backoffMs = Math.min(
                30_000,
                this.deferredRetryDelayMs * Math.pow(2, entry.attempts - 1)
              );
              entry.nextAttemptAtMs = Date.now() + backoffMs;
              this.logger.push(
                'WARN',
                'STORY',
                `[STORY_DEFERRED] Story tertunda masih menunggu kondisi pulih (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${entry.lastReason}, retryIn=${backoffMs}ms, attempt=${entry.attempts}/${entry.maxAttempts}).`
              );
            }
            continue;
          }
        }

        this.deferredStories.delete(entry.msgId);
        if (this.seenStatusIds.has(entry.msgId) || this.inFlightStatusIds.has(entry.msgId)) {
          this.logger.push(
            'INFO',
            'STORY',
            `[STORY_DEDUP_SKIPPED] Resume story tertunda dilewati dedup (traceId=${entry.traceId}, msgId=${entry.msgId}).`
          );
          continue;
        }

        const deferredDurationMs = Math.max(0, Date.now() - entry.deferredAtMs);
        this.logger.push(
          'INFO',
          'STORY',
          `[STORY_RESUMED] Story tertunda dilanjutkan kembali (traceId=${entry.traceId}, msgId=${entry.msgId}, trigger=${trigger}, deferredMs=${deferredDurationMs}, attempt=${entry.attempts + 1}).`
        );
        resumedCount += 1;

        const runResumed = async (signal?: AbortSignal) => {
          if (this.disposed || signal?.aborted) return;
          if (this.seenStatusIds.has(entry.msgId) || this.inFlightStatusIds.has(entry.msgId)) {
            return;
          }
          if (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(entry.sock)) {
            this.logger.push(
              'WARN',
              'STORY',
              `[STORY_DEFERRED] Resume story tertunda dibatalkan karena socket tidak lagi aktif (traceId=${entry.traceId}, msgId=${entry.msgId}).`
            );
            return;
          }
          this.inFlightStatusIds.add(entry.msgId);
          try {
            const outcome = await this.executeStoryMediaAndForward({
              sock: entry.sock,
              msg: entry.msg,
              msgId: entry.msgId,
              traceId: entry.traceId,
              unwrapped: entry.unwrapped,
              contentType: entry.contentType,
              participantJid: entry.participantJid,
              senderInfo: entry.senderInfo,
              resolvedFilterDigits: entry.resolvedFilterDigits,
              senderLabel: entry.senderLabel,
              uploadedAtMs: entry.uploadedAtMs,
              receivedAtMs: entry.receivedAtMs,
              isDeferredResume: true,
            });
            if (outcome.deferred) {
              entry.attempts += 1;
              entry.lastReason = outcome.deferReason || 'proteksi termal/backpressure';
              if (entry.attempts < entry.maxAttempts && !this.disposed) {
                const backoffMs = Math.min(
                  30_000,
                  this.deferredRetryDelayMs * Math.pow(2, entry.attempts - 1)
                );
                entry.nextAttemptAtMs = Date.now() + backoffMs;
                this.deferredStories.set(entry.msgId, entry);
                this.scheduleDeferredFlush();
                this.logger.push(
                  'WARN',
                  'STORY',
                  `[STORY_DEFERRED] Story tertunda kembali ditunda saat eksekusi (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${entry.lastReason}, retryIn=${backoffMs}ms, attempt=${entry.attempts}/${entry.maxAttempts}).`
                );
              } else {
                this.logger.push(
                  'ERROR',
                  'STORY',
                  `[STORY_DOWNLOAD_FAILED] Story tertunda gagal dilanjutkan setelah batas retry (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${entry.lastReason}).`
                );
              }
              return;
            }
            const totalLatencyMs = Math.max(0, Date.now() - entry.receivedAtMs);
            if (outcome.actionParts.length > 0) {
              this.logger.push(
                'INFO',
                'STORY',
                `Ringkasan status tertunda selesai (${entry.senderLabel}, traceId=${entry.traceId}): ${outcome.actionParts.join(' · ')} [dl=${outcome.downloadMs}ms, fwd=${outcome.forwardMs}ms, total=${totalLatencyMs}ms].`
              );
            }
            if (outcome.markAsSeen) {
              this.seenStatusIds.add(entry.msgId);
            }
          } finally {
            this.inFlightStatusIds.delete(entry.msgId);
          }
        };

        const p = this.callbacks.enqueueDeferredResume
          ? this.callbacks.enqueueDeferredResume(entry.msgId, (signal) => runResumed(signal))
          : runResumed();
        scheduledTasks.push(
          p.catch((err) => {
            const { code, cause } = formatStoryErrorDetails(err);
            this.logger.push(
              'ERROR',
              'STORY',
              `[STORY_DOWNLOAD_FAILED] Eksekusi ulang story tertunda gagal (traceId=${entry.traceId}, msgId=${entry.msgId}, errorCode=${code}): ${cause}`
            );
          })
        );
      }

      if (scheduledTasks.length > 0) {
        await Promise.allSettled(scheduledTasks);
      }
    } finally {
      this.deferredFlushInFlight = false;
      if (!this.disposed && this.deferredStories.size > 0) {
        this.scheduleDeferredFlush();
      }
    }
    return resumedCount;
  }

  async handleStatusMessage(
    sock: WASocket,
    msg: WAMessage,
    options?: { receivedAtMs?: number; queueDelayMs?: number; traceId?: string }
  ): Promise<void> {
    const receivedAtMs = options?.receivedAtMs ?? Date.now();
    const startedAtMs = Date.now();
    const queueDelayMs = options?.queueDelayMs ?? Math.max(0, startedAtMs - receivedAtMs);
    const traceId = options?.traceId || createStoryTraceId();

    if (!options?.traceId) {
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_RECEIVED] Event story diterima (traceId=${traceId}, msgId=${msg.key?.id ?? 'unknown'}, source=direct_handler).`
      );
    }

    if (!msg.message) {
      const stubType = (msg as { messageStubType?: unknown }).messageStubType;
      this.logger.push(
        'WARN',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Event status@broadcast diterima tanpa payload msg.message (traceId=${traceId}, msgId=${msg.key?.id ?? 'unknown'}, stub=${String(stubType ?? 'none')}, eligible=false, reason=missing_payload).`
      );
      return;
    }
    if (msg.key?.fromMe) {
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Status sendiri di status@broadcast dilewati (traceId=${traceId}, msgId=${msg.key?.id ?? 'unknown'}, fromMe=true, eligible=false, reason=from_me).`
      );
      return;
    }

    const msgId = msg.key.id || `status_${Date.now()}`;
    if (
      this.seenStatusIds.has(msgId) ||
      this.inFlightStatusIds.has(msgId) ||
      this.deferredStories.has(msgId)
    ) {
      const dedupReason = this.seenStatusIds.has(msgId)
        ? 'already_seen'
        : this.inFlightStatusIds.has(msgId)
          ? 'in_flight'
          : 'already_deferred';
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_DEDUP_SKIPPED] Status dilewati dedup (traceId=${traceId}, msgId=${msgId}, reason=${dedupReason}).`
      );
      return;
    }

    const deepContainer = unwrapMessageContainers(msg.message) ?? msg.message;
    const unwrapped = extractMessageContent(deepContainer) ?? deepContainer;
    if (!unwrapped) {
      this.logger.push(
        'WARN',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Status tidak dapat di-unwrap (traceId=${traceId}, msgId=${msgId}, tipeAwal=${getContentType(msg.message) ?? 'unknown'}, eligible=false, reason=unwrap_failed).`
      );
      return;
    }
    const contentType = getContentType(unwrapped);

    // Ignore protocol/revocation/reaction/key-distribution frames inside status@broadcast
    if (
      !contentType ||
      contentType === 'protocolMessage' ||
      contentType === 'senderKeyDistributionMessage' ||
      contentType === 'reactionMessage'
    ) {
      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Frame kontrol status@broadcast dilewati (traceId=${traceId}, msgId=${msgId}, tipe=${contentType ?? 'unknown'}, eligible=false, reason=control_frame).`
      );
      return;
    }

    const extraParticipant = (msg as { participant?: string }).participant || '';
    const participantJid =
      msg.key.participantAlt || msg.key.participant || extraParticipant || '';

    const config = this.configManager.get();
    const senderLabel = safeSenderLabel(msg.pushName);

    const uploadedAtMs = extractEventTimestampMs(msg.messageTimestamp);
    const senderInfo = await this.resolveStorySenderInfo(sock, msg);
    const rawParticipantDigits = Array.from(
      new Set(
        [msg.key.participantAlt, msg.key.participant, extraParticipant]
          .filter((j): j is string => Boolean(j) && isPhoneNumberJid(j))
          .map((j) => extractJidDigits(j))
          .filter(Boolean)
      )
    );
    const resolvedFilterDigits = Array.from(
      new Set([...(senderInfo.pnDigits ? [senderInfo.pnDigits] : []), ...rawParticipantDigits])
    );

    if (!participantJid && resolvedFilterDigits.length === 0) {
      this.logger.push(
        'WARN',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Status (traceId=${traceId}, msgId=${msgId}, tipe=${contentType}) tidak memiliki participant JID yang valid — dilewati (eligible=false, reason=missing_participant).`
      );
      return;
    }

    this.inFlightStatusIds.add(msgId);
    try {
      const isPrioritySenderStatus = this.isPrioritySenderDigits(resolvedFilterDigits);
      const hasLid = isLidJid(msg.key.participant) || isLidJid(extraParticipant);
      const lidResolved = hasLid ? (resolvedFilterDigits.length > 0 ? 'ya' : 'tidak') : 'na';
      this.logger.push(
        'INFO',
        'STORY',
        `Status terdeteksi (traceId=${traceId}, msgId=${msgId}, tipe=${contentType}, pengirim=${senderLabel}, priority=${String(isPrioritySenderStatus)}, autoDownload=${String(config.downloadMediaStatus)}, lid=${hasLid ? 'ya' : 'tidak'}, lidResolved=${lidResolved}, queueDelayMs=${queueDelayMs}).`
      );

      const filterCheck = this.isAllowedByFilter(resolvedFilterDigits);
      if (!filterCheck.allowed) {
        this.logger.push(
          'INFO',
          'STORY',
          `[STORY_ELIGIBILITY_CHECK] Status dari ${senderLabel} dilewati karena filter (${filterCheck.reason} — tidak memenuhi konfigurasi, traceId=${traceId}, msgId=${msgId}, eligible=false, priority=${String(isPrioritySenderStatus)}).`
        );
        this.seenStatusIds.add(msgId);
        return;
      }

      this.logger.push(
        'INFO',
        'STORY',
        `[STORY_ELIGIBILITY_CHECK] Story memenuhi konfigurasi downloader (traceId=${traceId}, msgId=${msgId}, eligible=true, priority=${String(isPrioritySenderStatus)}, downloadMediaStatus=${String(config.downloadMediaStatus)}, reason=${isPrioritySenderStatus ? 'eligible_priority' : 'eligible_non_priority'}).`
      );

      const actionParts: string[] = [];

      // Jalankan autoRead & autoLike secara paralel agar tidak memblokir unduh & forward story
      const runReadAndLike = async (): Promise<void> => {
        const subTasks: Array<Promise<void>> = [];
        if (config.autoReadStatus) {
          subTasks.push(
            (async () => {
              try {
                await sock.readMessages([msg.key]);
                this.callbacks.patchStats((prev) => ({
                  ...prev,
                  storiesRead: prev.storiesRead + 1,
                }));
                actionParts.push('Dibaca');
              } catch (err) {
                const reason = err instanceof Error ? err.message : 'Unknown error';
                this.logger.push('WARN', 'STORY', `Gagal Auto Read status (${senderLabel}): ${reason}`);
              }
            })()
          );
        }
        if (config.autoLikeStatus && config.emojis.length > 0) {
          subTasks.push(
            (async () => {
              const emoji = config.emojis[Math.floor(Math.random() * config.emojis.length)] ?? '❤️';
              const reactTargetJid = msg.key.participant || participantJid;
              try {
                const sent = await sock.sendMessage(
                  'status@broadcast',
                  {
                    react: {
                      text: emoji,
                      key: msg.key,
                    },
                  },
                  {
                    statusJidList: [reactTargetJid],
                  }
                );
                this.callbacks.rememberSentId(sent?.key?.id);
                this.callbacks.patchStats((prev) => ({
                  ...prev,
                  storiesLiked: prev.storiesLiked + 1,
                }));
                actionParts.push(`Like ${emoji}`);
              } catch (err) {
                const reason = err instanceof Error ? err.message : 'Unknown error';
                this.logger.push('WARN', 'STORY', `Gagal Auto Like status (${senderLabel}): ${reason}`);
              }
            })()
          );
        }
        if (subTasks.length > 0) {
          await Promise.allSettled(subTasks);
        }
      };

      const [, mediaOutcome] = await Promise.all([
        runReadAndLike(),
        this.executeStoryMediaAndForward({
          sock,
          msg,
          msgId,
          traceId,
          unwrapped,
          contentType,
          participantJid,
          senderInfo,
          resolvedFilterDigits,
          senderLabel,
          uploadedAtMs,
          receivedAtMs,
        }),
      ]);

      const combinedActionParts = [...actionParts, ...mediaOutcome.actionParts];

      if (this.callbacks.onPriorityStory) {
        try {
          await this.callbacks.onPriorityStory(sock, msg, mediaOutcome.mediaResult);
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Unknown priority story error';
          this.logger.push('ERROR', 'PRIORITY', `Forward story prioritas gagal: ${reason}`);
        }
      }

      const totalLatencyMs = Math.max(0, Date.now() - receivedAtMs);
      if (combinedActionParts.length > 0) {
        this.logger.push(
          'INFO',
          'STORY',
          `Ringkasan status (${senderLabel}, traceId=${traceId}): ${combinedActionParts.join(' · ')} [queue=${queueDelayMs}ms, dl=${mediaOutcome.downloadMs}ms, fwd=${mediaOutcome.forwardMs}ms, total=${totalLatencyMs}ms, originalEventAtMs=${uploadedAtMs ?? 'null'}].`
        );
      }

      if (!mediaOutcome.deferred && mediaOutcome.markAsSeen) {
        this.seenStatusIds.add(msgId);
      }
    } finally {
      this.inFlightStatusIds.delete(msgId);
    }
  }

  async handlePossibleViewOnce(sock: WASocket, msg: WAMessage): Promise<boolean> {
    if (!msg.message || msg.key.fromMe) return false;
    const rawMsg = msg.message;
    const isViewOnce = Boolean(
      rawMsg.viewOnceMessage ||
        rawMsg.viewOnceMessageV2 ||
        rawMsg.viewOnceMessageV2Extension ||
        rawMsg.imageMessage?.viewOnce ||
        rawMsg.videoMessage?.viewOnce ||
        rawMsg.audioMessage?.viewOnce
    );
    if (!isViewOnce) return false;

    const config = this.configManager.get();
    const senderJid = msg.key.participantAlt || msg.key.participant || msg.key.remoteJid || '';
    const senderLabel = safeSenderLabel(msg.pushName);

    if (!config.viewOnce) {
      this.logger.push(
        'INFO',
        'VIEW_ONCE',
        `Pesan View Once dari ${senderLabel} terdeteksi (fitur View Once OFF).`
      );
      return true;
    }

    const unwrapped = extractMessageContent(msg.message);
    const contentType = unwrapped ? getContentType(unwrapped) : undefined;
    if (!unwrapped || !contentType) {
      return true;
    }

    const dlRes = await this.tryDownloadMedia(
      sock,
      msg,
      unwrapped,
      contentType,
      senderJid,
      senderLabel,
      'VIEW_ONCE'
    );
    if (dlRes.outcome) {
      const downloaded = dlRes.outcome;
      this.callbacks.patchStats((prev) => ({
        ...prev,
        viewOnceCaptured: prev.viewOnceCaptured + 1,
      }));
      const forwardedOk = await this.sendMediaToOwnerPrivateChat(
        sock,
        downloaded,
        senderLabel,
        isPhoneNumberJid(senderJid) ? maskPhoneNumber(senderJid, config.sensorNomor) : '',
        extractEventTimestampMs(msg.messageTimestamp)
      );
      this.logger.push(
        'INFO',
        'VIEW_ONCE',
        `View Once diekstrak dari ${senderLabel}: ${downloaded.item.fileName} (forwarded=${String(forwardedOk)}).`
      );
    } else {
      this.logger.push(
        'WARN',
        'VIEW_ONCE',
        `View Once dari ${senderLabel} tidak dapat diunduh karena keterbatasan payload WhatsApp Web.`
      );
    }
    return true;
  }

  async handlePossibleGroupStoryTag(sock: WASocket, msg: WAMessage): Promise<boolean> {
    if (!msg.message || msg.key.fromMe) return false;
    const rawMsg = msg.message as Record<string, unknown>;
    const hasGroupStoryMention = Boolean(
      rawMsg['groupStatusMentionMessage'] || rawMsg['groupStatusMessageV2']
    );
    const remoteJid = msg.key.remoteJid || '';
    if (!hasGroupStoryMention || !isGroupTransportJid(remoteJid)) {
      return false;
    }

    const config = this.configManager.get();
    const participant = msg.key.participant || '';
    const masked = maskPhoneNumber(participant, config.sensorNomor);

    if (!config.autoKickStory) {
      this.logger.push(
        'INFO',
        'GROUP',
        `Tag story grup oleh ${masked} terdeteksi (Auto Kick Story Grup OFF).`
      );
      return true;
    }

    try {
      const meta = await resolveGroupMetadataSafe(sock, remoteJid);
      if (meta.metadataStatus === 'UNAVAILABLE') {
        this.logger.push(
          'WARN',
          'GROUP',
          `Auto Kick Story Grup dilewati: metadata grup tidak tersedia (${meta.groupId}).`
        );
        return true;
      }
      const meId = sock.user?.id;
      const meNormalized = meId ? jidNormalizedUser(meId) : '';
      const meCanon = canonicalizeGroupParticipantId(meId);
      const botParticipant = meta.participants.find(
        (p) =>
          p.id === meId ||
          p.id === meNormalized ||
          canonicalizeGroupParticipantId(p.id) === meCanon ||
          p.phoneNumber === meNormalized
      );
      if (!botParticipant || (botParticipant.admin !== 'admin' && botParticipant.admin !== 'superadmin')) {
        this.logger.push(
          'WARN',
          'GROUP',
          `Auto Kick Story Grup dilewati di "${meta.subject}": bot bukan admin grup.`
        );
        return true;
      }

      if (!participant) return true;
      const boundaryJid = meta.transportJid || toBaileysGroupJid(remoteJid) || remoteJid;
      await sock.groupParticipantsUpdate(boundaryJid, [participant], 'remove');
      this.callbacks.patchStats((prev) => ({
        ...prev,
        groupKicks: prev.groupKicks + 1,
      }));
      this.logger.push(
        'WARN',
        'GROUP',
        `Auto Kick Story Grup mengeksekusi remove pada ${masked} di "${meta.subject}".`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push('WARN', 'GROUP', `Auto Kick Story Grup gagal: ${reason}`);
    }
    return true;
  }

  async handleCalls(sock: WASocket, calls: WACallEvent[]): Promise<void> {
    const config = this.configManager.get();
    for (const call of calls) {
      if (call.status !== 'offer') continue;
      if (this.seenCallIds.has(call.id)) continue;
      this.seenCallIds.add(call.id);
      const masked = maskPhoneNumber(call.from, true);
      if (!config.antiTelpon) {
        this.logger.push('INFO', 'CALL', `Panggilan masuk dari ${masked} (Anti-Telpon OFF).`);
        continue;
      }
      try {
        await sock.rejectCall(call.id, call.from);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          callsRejected: prev.callsRejected + 1,
        }));
        this.logger.push('WARN', 'CALL', `Anti-Telpon menolak panggilan masuk dari ${masked}.`);
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        this.logger.push('ERROR', 'CALL', `Gagal menolak panggilan dari ${masked}: ${reason}`);
      }
    }
  }

  private async tryDownloadMedia(
    sock: WASocket,
    msg: WAMessage,
    unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>,
    contentType: string,
    senderJid: string,
    senderLabel: string,
    source: 'STATUS_STORY' | 'VIEW_ONCE',
    traceId?: string
  ): Promise<{ outcome: DownloadedMediaOutcome | null; transientFailure: boolean }> {
    const isStory = source === 'STATUS_STORY';
    const logCat = isStory ? 'STORY' : 'VIEW_ONCE';
    const effectiveTraceId = traceId || createStoryTraceId();

    let kind: 'IMAGE' | 'VIDEO' | 'AUDIO' | null = null;
    let mimeType = '';
    let caption: string | undefined;
    let ptt: boolean | undefined;
    let gifPlayback: boolean | undefined;

    if (contentType === 'imageMessage' && unwrapped.imageMessage) {
      kind = 'IMAGE';
      mimeType = unwrapped.imageMessage.mimetype || 'image/jpeg';
      caption = unwrapped.imageMessage.caption || undefined;
    } else if (contentType === 'videoMessage' && unwrapped.videoMessage) {
      kind = 'VIDEO';
      mimeType = unwrapped.videoMessage.mimetype || 'video/mp4';
      caption = unwrapped.videoMessage.caption || undefined;
      gifPlayback = Boolean(unwrapped.videoMessage.gifPlayback);
    } else if (contentType === 'audioMessage' && unwrapped.audioMessage) {
      kind = 'AUDIO';
      mimeType = unwrapped.audioMessage.mimetype || 'audio/ogg; codecs=opus';
      ptt = Boolean(unwrapped.audioMessage.ptt);
    } else {
      this.logger.push(
        'INFO',
        logCat,
        `Status/pesan tipe "${contentType}" bukan media foto/video/audio (traceId=${effectiveTraceId}) — dilewati tanpa error.`
      );
      return { outcome: null, transientFailure: false };
    }

    const msgId = (msg.key.id || `${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = this.mediaByIdMap.get(msgId);
    if (existing) {
      const existingAbs = resolveSafeSubpath(
        this.configManager.getDownloadsBaseDir(),
        existing.localRelativePath
      );
      if (fs.existsSync(existingAbs)) {
        const buf = fs.readFileSync(existingAbs);
        if (buf.length > 0) {
          this.logger.push(
            'INFO',
            logCat,
            `${isStory ? '[STORY_DOWNLOAD_SUCCESS] ' : ''}Media ditemukan di penyimpanan lokal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, fromCache=true).`
          );
          return {
            outcome: { item: existing, buffer: buf, ptt, gifPlayback },
            transientFailure: false,
          };
        }
      }
    }

    this.logger.push(
      'INFO',
      logCat,
      `${isStory ? '[STORY_DOWNLOAD_STARTED] ' : ''}Unduhan media dimulai (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, mime=${mimeType}).`
    );

    const maxAttempts = 3;
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;

    const activeTrace = getActiveJobTraceContext();
    if (activeTrace?.traceStore) {
      activeTrace.stage = `${source}_DOWNLOAD`;
      activeTrace.traceStore.appendEvent(activeTrace.traceId, {
        eventType: 'PROCESSING',
        stage: `${source}_DOWNLOAD`,
        attempt: activeTrace.attempt,
        attemptId: activeTrace.attemptId,
        message: `Mengunduh media ${kind} (${mimeType})`,
      });
    }

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const buffer = await withScopedBaileysTempWorkspace(
          { feature: 'story-media-download', botId: this.callbacks.botId },
          async () =>
            this.callbacks.downloadMediaFn
              ? await this.callbacks.downloadMediaFn(msg, sock)
              : await downloadMediaMessage(
                  msg,
                  'buffer',
                  {},
                  reuploadFn
                    ? {
                        logger: this.baileysSilentLogger,
                        reuploadRequest: reuploadFn,
                      }
                    : undefined
                )
        );

        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 180 * attempt));
            continue;
          }
          this.logger.push(
            'WARN',
            logCat,
            `${isStory ? '[STORY_DOWNLOAD_FAILED] ' : ''}Unduhan media gagal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}): buffer kosong setelah dekripsi.`
          );
          return { outcome: null, transientFailure: true };
        }

        const senderDigits =
          normalizePhoneDigits((senderJid.split('@')[0] ?? 'unknown').split(':')[0] ?? 'unknown') ||
          'unknown';
        const subFolder =
          source === 'VIEW_ONCE' ? path.join('viewonce', senderDigits) : path.join('status', senderDigits);
        const targetDir = this.configManager.getConfiguredDownloadDir(subFolder);
        const ext = getExtensionFromMime(mimeType, kind);
        const fileName = `${source.toLowerCase()}_${msgId}.${ext}`;
        const absFilePath = resolveSafeSubpath(targetDir, fileName);

        if (!fs.existsSync(absFilePath)) {
          fs.writeFileSync(absFilePath, buffer);
        }

        const sizeLabel = formatBytes(buffer.length);
        const relPath = path.relative(this.configManager.getDownloadsBaseDir(), absFilePath);
        const item: CapturedStatusMedia = {
          id: msgId,
          senderJid,
          senderName: senderLabel,
          kind,
          source,
          fileName,
          mimeType,
          sizeLabel,
          caption,
          capturedAtMs: Date.now(),
          originalTimestampMs: extractEventTimestampMs(msg.messageTimestamp),
          localRelativePath: relPath,
          forwardedToOwner: false,
        };
        this.capturedMedia = [item, ...this.capturedMedia.filter((m) => m.id !== msgId)].slice(
          0,
          MAX_MEDIA_INDEX_ITEMS
        );
        this.rebuildMediaLookup();
        this.saveMediaIndex();

        this.logger.push(
          'INFO',
          logCat,
          `${isStory ? '[STORY_DOWNLOAD_SUCCESS] ' : ''}Unduhan media berhasil (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, ukuran=${sizeLabel}, mime=${mimeType}, file=${fileName}${attempt > 1 ? `, retryAttempt=${attempt}` : ''}).`
        );
        return { outcome: { item, buffer, ptt, gifPlayback }, transientFailure: false };
      } catch (err) {
        const { code, cause } = formatStoryErrorDetails(err);
        const isTransient = isTransientMediaDownloadError(err);
        if (attempt < maxAttempts && isTransient) {
          this.logger.push(
            'WARN',
            logCat,
            `Unduhan media percobaan #${attempt} gagal sementara (attempt=${attempt}/${maxAttempts}, traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, errorCode=${code}): ${cause} — mencoba ulang...`
          );
          await new Promise((r) => setTimeout(r, 180 * attempt));
          continue;
        }
        this.logger.push(
          'ERROR',
          logCat,
          `${isStory ? '[STORY_DOWNLOAD_FAILED] ' : ''}Unduhan media gagal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, errorCode=${code}): ${cause}`
        );
        return { outcome: null, transientFailure: isTransient };
      }
    }
    return { outcome: null, transientFailure: true };
  }

  async postStory(sock: WASocket | null, payload: PostStoryPayload): Promise<PostStoryResult> {
    const lang = this.configManager.get().language;
    const cleanTargets = payload.targetNumbers
      .map((n) => normalizePhoneDigits(n))
      .filter((n) => n.length >= 6);
    const textPart = payload.text.trim();
    const targetSuffix = cleanTargets.length > 0 ? ` | ${cleanTargets.join(', ')}` : '';
    const commandPreview =
      payload.type === 'TEXT'
        ? `#poststory ${textPart}${targetSuffix}`.trim()
        : `#poststory${textPart ? ` ${textPart}` : ''}${targetSuffix} [${payload.type}${
            payload.mediaFileName ? `: ${payload.mediaFileName}` : ''
          }]`;

    if (!sock || !sock.user) {
      throw new Error(
        lang === 'id'
          ? 'WhatsApp belum terhubung. Lakukan Pairing QR / Pairing Code terlebih dahulu.'
          : 'WhatsApp is not connected yet. Pair your device first via QR or Pairing Code.'
      );
    }

    if (payload.type === 'TEXT' && !textPart) {
      throw new Error(
        lang === 'id'
          ? 'Isi teks story wajib diisi untuk Post Story teks.'
          : 'Story text is required for text story posting.'
      );
    }

    if (payload.type !== 'TEXT' && !payload.mediaBase64) {
      throw new Error(
        lang === 'id'
          ? 'Lampiran media (foto/video/audio) wajib dipilih dan dikirim sebagai payload media.'
          : 'Media attachment (image/video/audio) is required.'
      );
    }

    const syncedJids = this.contactManager.getAll().map((c) => c.jid);
    const explicitJids = cleanTargets.map((digits) => `${digits}@s.whatsapp.net`);
    const selfJid = resolveOwnerPrivateChatJid(sock);
    const statusJidList = Array.from(
      new Set([...(explicitJids.length > 0 ? explicitJids : syncedJids), ...(selfJid ? [selfJid] : [])].filter(Boolean))
    );

    if (payload.type === 'TEXT') {
      const sent = await sock.sendMessage(
        'status@broadcast',
        { text: textPart },
        {
          backgroundColor: payload.backgroundColor || '#9C1464',
          font: 1,
          statusJidList,
        }
      );
      this.callbacks.rememberSentId(sent?.key?.id);
    } else {
      const mediaBuf = Buffer.from(payload.mediaBase64!, 'base64');
      await withScopedBaileysTempWorkspace(
        { feature: 'post-story-media-upload', botId: this.callbacks.botId },
        async () => {
          if (payload.type === 'IMAGE') {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                image: mediaBuf,
                caption: textPart || undefined,
                mimetype: payload.mediaMimeType || 'image/jpeg',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          } else if (payload.type === 'VIDEO') {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                video: mediaBuf,
                caption: textPart || undefined,
                mimetype: payload.mediaMimeType || 'video/mp4',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          } else {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                audio: mediaBuf,
                mimetype: payload.mediaMimeType || 'audio/mp4',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          }
        }
      );
    }

    this.callbacks.patchStats((prev) => ({
      ...prev,
      storiesPosted: prev.storiesPosted + 1,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));

    const targetDesc =
      cleanTargets.length > 0
        ? `${cleanTargets.length} kontak target`
        : `${statusJidList.length} kontak`;

    this.logger.push(
      'INFO',
      'POST_STORY',
      `Story (${payload.type}) dikirim via Baileys ke status@broadcast (${targetDesc}).`
    );

    return {
      accepted: true,
      isMock: false,
      commandPreview,
      message:
        lang === 'id'
          ? `Story ${payload.type} berhasil dikirim ke WhatsApp (${targetDesc}).`
          : `${payload.type} story successfully posted to WhatsApp (${targetDesc}).`,
    };
  }
}
