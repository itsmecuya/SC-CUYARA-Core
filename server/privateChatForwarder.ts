import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  areJidsSameUser,
  downloadMediaMessage,
  type AnyMessageContent,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import {
  resolveSafeSubpath,
  sanitizeForwardTargetJid,
  type ConfigManager,
} from './configManager.ts';
import {
  isGroupTransportJid,
  parseGroupIdentity,
  resolveBaileysTargetJid,
  resolveGroupMetadataSafe,
} from './groupIdentity.ts';
import {
  maskPhoneNumber,
  normalizePhoneDigits,
  sanitizeLogText,
  type StructuredBotLogger,
} from './logger.ts';
import {
  extractCandidateDigits,
  extractMessageSummary,
  inspectProtocolOrEdit,
  isNonPersonJid,
  isPhoneNumberJid,
  resolveKeyIdentity,
  resolveOwnerPrivateChatJid,
  type ExtractedMessageSummary,
} from './messageMonitor.ts';
import { extractEventTimestampMs, formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  BotActivityStats,
  ForwardTargetMode,
  PrivateForwardDestination,
  PrivateForwarderSnapshot,
  PrivateForwardLogEntry,
  PrivateForwardMediaFilter,
} from './types.ts';

interface PersistedPrivateForwarderState {
  enabled: boolean;
  destinations: PrivateForwardDestination[];
  mediaFilter: PrivateForwardMediaFilter;
  excludedDigits: string[];
  logs: PrivateForwardLogEntry[];
  recentDedupIds: string[];
  updatedAtMs: number;
}

const DEFAULT_MEDIA_FILTER: PrivateForwardMediaFilter = {
  text: true,
  image: true,
  video: true,
  document: true,
  audio: true,
  voiceNote: true,
  sticker: true,
};

const MAX_LOG_ENTRIES = 200;
const MAX_DEDUP_IDS = 1200;

export interface PrivateChatForwarderCallbacks {
  botId: string;
  botLabel: string;
  rememberSentId: (id: string | undefined | null) => void;
  isBotOwnMessageId: (id: string | undefined | null) => boolean;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
}

function sanitizeDisplayCandidate(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter|hosted(?:\.lid)?)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function mapSummaryKind(summary: ExtractedMessageSummary): PrivateForwardLogEntry['messageKind'] {
  if (summary.mediaKind === 'IMAGE') return 'IMAGE';
  if (summary.mediaKind === 'VIDEO') return 'VIDEO';
  if (summary.mediaKind === 'DOCUMENT') return 'DOCUMENT';
  if (summary.mediaKind === 'STICKER') return 'STICKER';
  if (summary.mediaKind === 'AUDIO') return summary.ptt ? 'VOICE_NOTE' : 'AUDIO';
  if (
    summary.contentType === 'conversation' ||
    summary.contentType === 'extendedTextMessage' ||
    summary.contentType === 'locationMessage' ||
    summary.contentType === 'contactMessage'
  ) {
    return 'TEXT';
  }
  return summary.text ? 'TEXT' : 'OTHER';
}

function formatMessageBodyLabel(
  summary: ExtractedMessageSummary,
  kind: PrivateForwardLogEntry['messageKind']
): string {
  const cleanText = summary.text.trim();
  switch (kind) {
    case 'IMAGE':
      return cleanText ? `[Gambar] ${cleanText}` : '[Gambar]';
    case 'VIDEO':
      return cleanText
        ? `[${summary.gifPlayback ? 'GIF/Video' : 'Video'}] ${cleanText}`
        : summary.gifPlayback
          ? '[GIF/Video]'
          : '[Video]';
    case 'DOCUMENT': {
      const nameTag = summary.fileName ? `Dokumen: ${summary.fileName}` : 'Dokumen';
      return cleanText ? `[${nameTag}] ${cleanText}` : `[${nameTag}]`;
    }
    case 'VOICE_NOTE':
      return '[Voice Note / Pesan Suara]';
    case 'AUDIO':
      return '[Audio]';
    case 'STICKER':
      return '[Stiker]';
    case 'TEXT':
      return cleanText || '[Pesan Teks Kosong]';
    default:
      return cleanText || `[Tipe Pesan: ${summary.contentType || 'lainnya'}]`;
  }
}

export function formatPrivateForwardCaption(params: {
  senderName: string;
  senderNumber: string;
  originalTimestampMs: number | null | undefined;
  bodyText: string;
}): string {
  const waktu = formatIndonesianDateTimeWithZone(params.originalTimestampMs, {
    timeZone: 'Asia/Jakarta',
    fallback: 'Waktu tidak tersedia',
  });
  return [
    '[ PENERUSAN CHAT PRIBADI ]',
    `Nama  : ${params.senderName || 'Kontak WhatsApp'}`,
    `Nomor : ${params.senderNumber || '-'}`,
    `Waktu : ${waktu}`,
    `Isi pesan : ${params.bodyText || '-'}`,
    '',
    'Cuyara - Assistant',
    '@ITSME.CUYA',
  ].join('\n');
}

export class PrivateChatForwarder {
  private readonly filePath: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: PrivateChatForwarderCallbacks;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private readonly dedupSet = new Set<string>();
  private state: PersistedPrivateForwarderState = {
    enabled: false,
    destinations: [],
    mediaFilter: { ...DEFAULT_MEDIA_FILTER },
    excludedDigits: [],
    logs: [],
    recentDedupIds: [],
    updatedAtMs: Date.now(),
  };

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger,
    callbacks: PrivateChatForwarderCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'private_forwarder.json');
    this.configManager = configManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.loadFromDisk();
  }

  private normalizeDestinations(raw: unknown): PrivateForwardDestination[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: PrivateForwardDestination[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<PrivateForwardDestination>;
      if (typeof rec.id !== 'string' || !rec.id.trim() || seen.has(rec.id)) continue;
      seen.add(rec.id);
      const mode: ForwardTargetMode =
        rec.mode === 'GROUP' ? 'GROUP' : rec.mode === 'NUMBER' ? 'NUMBER' : 'OWNER';
      let targetJid = '';
      if (mode !== 'OWNER') {
        targetJid = resolveBaileysTargetJid(rec.targetJid);
        if (!targetJid) continue;
      }
      const resolvedMode: ForwardTargetMode =
        mode === 'OWNER' ? 'OWNER' : isGroupTransportJid(targetJid) ? 'GROUP' : 'NUMBER';
      out.push({
        id: rec.id.trim(),
        label:
          typeof rec.label === 'string' && rec.label.trim()
            ? rec.label.trim().slice(0, 64)
            : resolvedMode === 'OWNER'
              ? 'Pemilik Bot (OWNER)'
              : targetJid,
        mode: resolvedMode,
        targetJid,
        enabled: rec.enabled !== false,
        createdAtMs: typeof rec.createdAtMs === 'number' ? rec.createdAtMs : Date.now(),
        updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
      });
    }
    return out;
  }

  private normalizeMediaFilter(raw: unknown): PrivateForwardMediaFilter {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<PrivateForwardMediaFilter>;
    return {
      text: src.text !== false,
      image: src.image !== false,
      video: src.video !== false,
      document: src.document !== false,
      audio: src.audio !== false,
      voiceNote: src.voiceNote !== false,
      sticker: src.sticker !== false,
    };
  }

  private normalizeExcludedDigits(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    const out = new Set<string>();
    for (const entry of raw) {
      const digits = normalizePhoneDigits(String(entry ?? ''));
      if (digits.length >= 6 && digits.length <= 16) {
        out.add(digits);
      }
    }
    return Array.from(out);
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedPrivateForwarderState>;
      const recentDedup = Array.isArray(parsed.recentDedupIds)
        ? parsed.recentDedupIds.filter((s): s is string => typeof s === 'string').slice(-MAX_DEDUP_IDS)
        : [];
      for (const k of recentDedup) {
        this.dedupSet.add(k);
      }
      this.state = {
        enabled: parsed.enabled === true,
        destinations: this.normalizeDestinations(parsed.destinations),
        mediaFilter: this.normalizeMediaFilter(parsed.mediaFilter),
        excludedDigits: this.normalizeExcludedDigits(parsed.excludedDigits),
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_LOG_ENTRIES) : [],
        recentDedupIds: recentDedup,
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
      };
    } catch {
      this.state = {
        enabled: false,
        destinations: [],
        mediaFilter: { ...DEFAULT_MEDIA_FILTER },
        excludedDigits: [],
        logs: [],
        recentDedupIds: [],
        updatedAtMs: Date.now(),
      };
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: PersistedPrivateForwarderState = {
      ...this.state,
      logs: this.state.logs.slice(0, MAX_LOG_ENTRIES),
      recentDedupIds: Array.from(this.dedupSet).slice(-MAX_DEDUP_IDS),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  isEnabled(): boolean {
    return this.state.enabled;
  }

  setBotLabel(botLabel: string): void {
    this.callbacks.botLabel = botLabel;
  }

  getSnapshot(): PrivateForwarderSnapshot {
    return {
      botId: this.callbacks.botId,
      botLabel: this.callbacks.botLabel,
      enabled: this.state.enabled,
      destinations: this.state.destinations.map((d) => ({ ...d })),
      mediaFilter: { ...this.state.mediaFilter },
      excludedDigits: [...this.state.excludedDigits],
      logs: this.state.logs.map((l) => ({ ...l })),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  replaceAll(raw: Partial<PrivateForwarderSnapshot>): PrivateForwarderSnapshot {
    this.state = {
      ...this.state,
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : this.state.enabled,
      destinations:
        raw.destinations !== undefined
          ? this.normalizeDestinations(raw.destinations)
          : this.state.destinations,
      mediaFilter:
        raw.mediaFilter !== undefined
          ? this.normalizeMediaFilter(raw.mediaFilter)
          : this.state.mediaFilter,
      excludedDigits:
        raw.excludedDigits !== undefined
          ? this.normalizeExcludedDigits(raw.excludedDigits)
          : this.state.excludedDigits,
      updatedAtMs: Date.now(),
    };
    this.saveToDisk();
    return this.getSnapshot();
  }

  updateSettings(input: {
    enabled?: boolean;
    mediaFilter?: Partial<PrivateForwardMediaFilter>;
    excludedDigits?: string[];
  }): PrivateForwarderSnapshot {
    if (typeof input.enabled === 'boolean') {
      this.state.enabled = input.enabled;
    }
    if (input.mediaFilter && typeof input.mediaFilter === 'object') {
      this.state.mediaFilter = this.normalizeMediaFilter({
        ...this.state.mediaFilter,
        ...input.mediaFilter,
      });
    }
    if (Array.isArray(input.excludedDigits)) {
      this.state.excludedDigits = this.normalizeExcludedDigits(input.excludedDigits);
    }
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Pengaturan Penerusan Chat Pribadi diperbarui (aktif=${String(this.state.enabled)}, tujuan=${this.state.destinations.filter((d) => d.enabled).length}).`
    );
    return this.getSnapshot();
  }

  upsertDestination(input: {
    id?: string;
    label?: string;
    mode: ForwardTargetMode;
    targetJid?: string;
    enabled?: boolean;
  }): PrivateForwarderSnapshot {
    const mode = String(input.mode ?? '').toUpperCase() as ForwardTargetMode;
    if (mode !== 'OWNER' && mode !== 'NUMBER' && mode !== 'GROUP') {
      throw new Error('Mode tujuan tidak valid (gunakan OWNER, NUMBER, atau GROUP).');
    }

    let resolvedMode: ForwardTargetMode = mode;
    let normalizedTarget = '';
    if (mode !== 'OWNER') {
      const rawTarget = String(input.targetJid ?? '').trim();
      if (!rawTarget) {
        throw new Error(
          mode === 'GROUP'
            ? 'Masukkan ID grup atau JID @g.us tujuan yang valid.'
            : 'Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).'
        );
      }
      if (mode === 'GROUP' && !parseGroupIdentity(rawTarget)) {
        throw new Error('ID grup tidak valid. Pilih grup aktif atau masukkan ID @g.us yang benar.');
      }
      normalizedTarget = sanitizeForwardTargetJid(rawTarget);
      if (!normalizedTarget) {
        throw new Error('Format nomor/JID tujuan penerusan tidak valid.');
      }
      resolvedMode = isGroupTransportJid(normalizedTarget) ? 'GROUP' : 'NUMBER';
    } else {
      // Avoid duplicate OWNER destination when creating a new one
      const existingOwner = this.state.destinations.find(
        (d) => d.mode === 'OWNER' && (!input.id || d.id !== input.id)
      );
      if (existingOwner && !input.id) {
        throw new Error('Tujuan Pemilik Bot (OWNER) sudah terdaftar di daftar tujuan.');
      }
    }

    const now = Date.now();
    const existing = input.id ? this.state.destinations.find((d) => d.id === input.id) : undefined;
    const cleanLabel = String(input.label ?? '').trim().slice(0, 64);
    const defaultLabel =
      resolvedMode === 'OWNER'
        ? 'Pemilik Bot (OWNER)'
        : resolvedMode === 'GROUP'
          ? `Grup (${normalizedTarget})`
          : `+${normalizedTarget.split('@')[0]}`;

    const entry: PrivateForwardDestination = {
      id: existing?.id || input.id?.trim() || `pfd_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel || existing?.label || defaultLabel,
      mode: resolvedMode,
      targetJid: normalizedTarget,
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : existing ? existing.enabled : true,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    this.state.destinations = [
      entry,
      ...this.state.destinations.filter((d) => d.id !== entry.id),
    ];
    this.state.updatedAtMs = now;
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Tujuan Penerusan Chat Pribadi disimpan: ${entry.label} (${entry.mode}).`
    );
    return this.getSnapshot();
  }

  deleteDestination(id: string): PrivateForwarderSnapshot {
    const cleanId = id.trim();
    this.state.destinations = this.state.destinations.filter((d) => d.id !== cleanId);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  clearLogs(): PrivateForwarderSnapshot {
    this.state.logs = [];
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  private resolveDestinationJid(
    sock: WASocket | null | undefined,
    dest: PrivateForwardDestination
  ): string | null {
    if (dest.mode === 'OWNER') {
      return resolveOwnerPrivateChatJid(sock);
    }
    const target = resolveBaileysTargetJid(dest.targetJid);
    return target || null;
  }

  async testDestination(
    sock: WASocket | null | undefined,
    destinationId: string
  ): Promise<{ ok: boolean; targetJid: string; sentId: string | null; testedAtMs: number }> {
    const dest = this.state.destinations.find((d) => d.id === destinationId);
    if (!dest) {
      throw new Error('Tujuan penerusan tidak ditemukan.');
    }
    if (!sock || !sock.user) {
      throw new Error('WhatsApp bot belum terhubung. Hubungkan bot terlebih dahulu sebelum uji koneksi.');
    }
    const targetJid = this.resolveDestinationJid(sock, dest);
    if (!targetJid) {
      throw new Error('JID tujuan tidak dapat di-resolve. Periksa nomor atau status koneksi bot.');
    }

    if (dest.mode === 'GROUP') {
      const meta = await resolveGroupMetadataSafe(sock, targetJid);
      if (meta.metadataStatus === 'UNAVAILABLE') {
        throw new Error(
          `Bot tidak dapat mengakses metadata grup (${targetJid}). Pastikan bot tergabung di grup tersebut.`
        );
      }
    } else if (typeof sock.onWhatsApp === 'function' && isPhoneNumberJid(targetJid)) {
      try {
        const res = await sock.onWhatsApp(targetJid);
        const first = Array.isArray(res) ? res[0] : undefined;
        if (first && first.exists === false) {
          throw new Error(`Nomor tujuan (${targetJid.split('@')[0]}) tidak terdaftar di WhatsApp.`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('tidak terdaftar')) {
          throw err;
        }
        // Non-fatal if onWhatsApp fails transiently; sendMessage will verify delivery
      }
    }

    const testedAtMs = Date.now();
    const waktu = formatIndonesianDateTimeWithZone(testedAtMs, { timeZone: 'Asia/Jakarta' });
    const testMessage = [
      '[ UJI KONEKSI PENERUSAN CHAT PRIBADI ]',
      `Bot : ${this.callbacks.botLabel}`,
      `Tujuan : ${dest.label} (${dest.mode})`,
      `Waktu : ${waktu}`,
      'Status : Koneksi tujuan terverifikasi dan siap menerima penerusan.',
      '',
      'Cuyara - Assistant',
      '@ITSME.CUYA',
    ].join('\n');

    const sent = await sock.sendMessage(targetJid, { text: testMessage });
    const sentId = sent?.key?.id ?? null;
    this.callbacks.rememberSentId(sentId);
    this.callbacks.patchStats((prev) => ({
      ...prev,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));
    this.appendLog({
      msgId: sentId || `test_${testedAtMs}`,
      senderLabel: 'Uji Koneksi',
      senderNumber: '-',
      messageKind: 'TEXT',
      destinationId: dest.id,
      destinationLabel: dest.label,
      targetJid,
      status: 'DELIVERED',
      detail: 'Pesan uji koneksi berhasil dikirim.',
      timestampMs: testedAtMs,
    });
    this.logger.push(
      'SUCCESS',
      'AUTOMATION',
      `Uji koneksi tujuan "${dest.label}" berhasil (${targetJid}).`
    );
    return { ok: true, targetJid, sentId, testedAtMs };
  }

  private isMediaKindAllowed(kind: PrivateForwardLogEntry['messageKind']): boolean {
    const f = this.state.mediaFilter;
    switch (kind) {
      case 'TEXT':
        return f.text;
      case 'IMAGE':
        return f.image;
      case 'VIDEO':
        return f.video;
      case 'DOCUMENT':
        return f.document;
      case 'AUDIO':
        return f.audio;
      case 'VOICE_NOTE':
        return f.voiceNote;
      case 'STICKER':
        return f.sticker;
      default:
        return f.text;
    }
  }

  private appendLog(entry: Omit<PrivateForwardLogEntry, 'id'>): void {
    const record: PrivateForwardLogEntry = {
      id: `pflog_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    };
    this.state.logs = [record, ...this.state.logs].slice(0, MAX_LOG_ENTRIES);
    this.saveToDisk();
  }

  private hasDedupKey(key: string): boolean {
    return this.dedupSet.has(key);
  }

  private markDedupKey(key: string): void {
    if (!key || this.dedupSet.has(key)) return;
    this.dedupSet.add(key);
    while (this.dedupSet.size > MAX_DEDUP_IDS) {
      const oldest = this.dedupSet.values().next().value;
      if (oldest) this.dedupSet.delete(oldest);
      else break;
    }
  }

  private async downloadMediaBuffer(sock: WASocket, msg: WAMessage): Promise<Buffer | null> {
    const maxAttempts = 2;
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const buf = this.callbacks.downloadMediaFn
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
            );
        if (Buffer.isBuffer(buf) && buf.length > 0) {
          return buf;
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Download media gagal';
        const lower = reason.toLowerCase();
        const permanent =
          lower.includes('401') ||
          lower.includes('403') ||
          lower.includes('404') ||
          lower.includes('410') ||
          lower.includes('gone');
        if (attempt >= maxAttempts || permanent) {
          this.logger.push(
            'WARN',
            'AUTOMATION',
            `Gagal unduh media chat pribadi (msgId=${msg.key.id || '-'}): ${sanitizeLogText(reason)}`
          );
          return null;
        }
        await new Promise((r) => setTimeout(r, 180));
      }
    }
    return null;
  }

  private async sendWithRemember(
    sock: WASocket,
    targetJid: string,
    payload: AnyMessageContent
  ): Promise<string | null> {
    const sent = await sock.sendMessage(targetJid, payload);
    const sentId = sent?.key?.id ?? null;
    this.callbacks.rememberSentId(sentId);
    this.callbacks.patchStats((prev) => ({
      ...prev,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));
    return sentId;
  }

  async processIncomingPrivateMessage(
    sock: WASocket,
    msg: WAMessage,
    receivedAtMs: number = Date.now()
  ): Promise<{ forwardedCount: number; skippedReason?: string }> {
    if (!this.state.enabled) {
      return { forwardedCount: 0, skippedReason: 'DISABLED' };
    }
    const activeDestinations = this.state.destinations.filter((d) => d.enabled);
    if (activeDestinations.length === 0) {
      return { forwardedCount: 0, skippedReason: 'NO_ACTIVE_DESTINATIONS' };
    }

    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid || isGroupTransportJid(remoteJid) || isNonPersonJid(remoteJid)) {
      return { forwardedCount: 0, skippedReason: 'NOT_PRIVATE_CHAT' };
    }
    if (msg.key.fromMe || this.callbacks.isBotOwnMessageId(msg.key.id)) {
      return { forwardedCount: 0, skippedReason: 'FROM_SELF' };
    }
    if (!msg.message) {
      return { forwardedCount: 0, skippedReason: 'EMPTY_MESSAGE' };
    }
    if (inspectProtocolOrEdit(msg.message, msg.key) !== null) {
      return { forwardedCount: 0, skippedReason: 'PROTOCOL_OR_EDIT' };
    }

    const ownId = sock?.user?.id || '';
    const ownLid = (sock?.user as { lid?: string } | undefined)?.lid || '';
    if (
      (ownId && areJidsSameUser(remoteJid, ownId)) ||
      (ownLid && areJidsSameUser(remoteJid, ownLid))
    ) {
      return { forwardedCount: 0, skippedReason: 'SELF_CHAT_JID' };
    }

    const summary = extractMessageSummary(msg.message);
    if (
      summary.contentType === 'protocolMessage' ||
      summary.contentType === 'senderKeyDistributionMessage' ||
      summary.contentType === 'reactionMessage'
    ) {
      return { forwardedCount: 0, skippedReason: 'SYSTEM_CONTENT_TYPE' };
    }

    const messageKind = mapSummaryKind(summary);
    if (!this.isMediaKindAllowed(messageKind)) {
      return { forwardedCount: 0, skippedReason: `FILTERED_${messageKind}` };
    }

    // Resolve sender identity (supports both @s.whatsapp.net and @lid via cached LID lookup)
    let resolvedPnJids: string[] = [];
    let senderDigits = extractCandidateDigits(msg.key)[0] || '';
    if (!senderDigits) {
      const identity = await resolveKeyIdentity(sock, msg.key);
      resolvedPnJids = identity.pnJids;
      senderDigits = identity.digits[0] || '';
    } else {
      const altJid = msg.key.remoteJidAlt || msg.key.remoteJid || '';
      if (altJid && isPhoneNumberJid(altJid)) {
        resolvedPnJids = [altJid];
      }
    }

    if (senderDigits && this.state.excludedDigits.includes(senderDigits)) {
      return { forwardedCount: 0, skippedReason: 'EXCLUDED_CONTACT' };
    }

    const cfg = this.configManager.get();
    const senderName =
      sanitizeDisplayCandidate(msg.pushName) ||
      (senderDigits ? `+${senderDigits}` : 'Kontak WhatsApp');
    const senderNumberDisplay = senderDigits
      ? maskPhoneNumber(senderDigits, cfg.sensorNomor)
      : remoteJid.split('@')[0] || '-';
    const originalTsMs = extractEventTimestampMs(msg.messageTimestamp) ?? receivedAtMs;
    const bodyText = formatMessageBodyLabel(summary, messageKind);

    const caption = formatPrivateForwardCaption({
      senderName,
      senderNumber: senderNumberDisplay,
      originalTimestampMs: originalTsMs,
      bodyText,
    });

    const msgId = msg.key.id || `no_id_${originalTsMs}_${remoteJid}`;

    let mediaBuffer: Buffer | null = null;
    if (summary.mediaKind) {
      mediaBuffer = await this.downloadMediaBuffer(sock, msg);
    }

    let forwardedCount = 0;
    const logSenderLabel = senderName.replace(/\d{6,}/g, '[redacted]');

    for (const dest of activeDestinations) {
      const dedupKey = `${msgId}::${dest.id}`;
      if (this.hasDedupKey(dedupKey)) {
        continue;
      }

      const targetJid = this.resolveDestinationJid(sock, dest);
      if (!targetJid) {
        this.appendLog({
          msgId,
          senderLabel: logSenderLabel,
          senderNumber: senderNumberDisplay,
          messageKind,
          destinationId: dest.id,
          destinationLabel: dest.label,
          targetJid: dest.targetJid || '-',
          status: 'FAILED',
          detail: 'Target JID tidak dapat di-resolve.',
          timestampMs: Date.now(),
        });
        continue;
      }

      // Loop prevention: never forward back into the exact incoming chat JID or resolved sender PN JID
      const isSameAsSender =
        areJidsSameUser(targetJid, remoteJid) ||
        resolvedPnJids.some((pn) => areJidsSameUser(pn, targetJid));
      if (isSameAsSender) {
        this.markDedupKey(dedupKey);
        this.appendLog({
          msgId,
          senderLabel: logSenderLabel,
          senderNumber: senderNumberDisplay,
          messageKind,
          destinationId: dest.id,
          destinationLabel: dest.label,
          targetJid,
          status: 'SKIPPED_LOOP',
          detail: 'Dilewati karena tujuan identik dengan pengirim (pencegahan loop).',
          timestampMs: Date.now(),
        });
        continue;
      }

      this.markDedupKey(dedupKey);

      try {
        if (summary.mediaKind && mediaBuffer && mediaBuffer.length > 0) {
          if (summary.mediaKind === 'IMAGE') {
            await this.sendWithRemember(sock, targetJid, {
              image: mediaBuffer,
              caption,
              mimetype: summary.mimeType || 'image/jpeg',
            });
          } else if (summary.mediaKind === 'VIDEO') {
            await this.sendWithRemember(sock, targetJid, {
              video: mediaBuffer,
              caption,
              mimetype: summary.mimeType || 'video/mp4',
              gifPlayback: Boolean(summary.gifPlayback),
            });
          } else if (summary.mediaKind === 'DOCUMENT') {
            await this.sendWithRemember(sock, targetJid, {
              document: mediaBuffer,
              fileName: summary.fileName || 'dokumen',
              mimetype: summary.mimeType || 'application/octet-stream',
              caption,
            });
          } else if (summary.mediaKind === 'AUDIO') {
            await this.sendWithRemember(sock, targetJid, { text: caption });
            await this.sendWithRemember(sock, targetJid, {
              audio: mediaBuffer,
              mimetype: summary.mimeType || 'audio/ogg; codecs=opus',
              ptt: Boolean(summary.ptt),
            });
          } else if (summary.mediaKind === 'STICKER') {
            await this.sendWithRemember(sock, targetJid, { text: caption });
            await this.sendWithRemember(sock, targetJid, { sticker: mediaBuffer });
          }

          forwardedCount += 1;
          this.appendLog({
            msgId,
            senderLabel: logSenderLabel,
            senderNumber: senderNumberDisplay,
            messageKind,
            destinationId: dest.id,
            destinationLabel: dest.label,
            targetJid,
            status: 'DELIVERED',
            detail: `Diteruskan dengan media (${messageKind}).`,
            timestampMs: Date.now(),
          });
        } else if (summary.mediaKind) {
          // Safe fallback to formatted text when media failed to download
          const fallbackText = `${caption}\n\n[Media ${messageKind} gagal diunduh — diteruskan sebagai teks]`;
          await this.sendWithRemember(sock, targetJid, { text: fallbackText });
          forwardedCount += 1;
          this.appendLog({
            msgId,
            senderLabel: logSenderLabel,
            senderNumber: senderNumberDisplay,
            messageKind,
            destinationId: dest.id,
            destinationLabel: dest.label,
            targetJid,
            status: 'FALLBACK_TEXT',
            detail: 'Buffer media tidak tersedia; fallback teks berhasil dikirim.',
            timestampMs: Date.now(),
          });
        } else {
          await this.sendWithRemember(sock, targetJid, { text: caption });
          forwardedCount += 1;
          this.appendLog({
            msgId,
            senderLabel: logSenderLabel,
            senderNumber: senderNumberDisplay,
            messageKind,
            destinationId: dest.id,
            destinationLabel: dest.label,
            targetJid,
            status: 'DELIVERED',
            detail: 'Pesan teks berhasil diteruskan.',
            timestampMs: Date.now(),
          });
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Gagal mengirim ke tujuan'
        );
        // Attempt text fallback once if media send threw an error
        if (summary.mediaKind && mediaBuffer) {
          try {
            const fallbackText = `${caption}\n\n[Media gagal dikirim (${reason}) — diteruskan sebagai teks]`;
            await this.sendWithRemember(sock, targetJid, { text: fallbackText });
            forwardedCount += 1;
            this.appendLog({
              msgId,
              senderLabel: logSenderLabel,
              senderNumber: senderNumberDisplay,
              messageKind,
              destinationId: dest.id,
              destinationLabel: dest.label,
              targetJid,
              status: 'FALLBACK_TEXT',
              detail: `Kirim media gagal (${reason}); fallback teks terkirim.`,
              timestampMs: Date.now(),
            });
            continue;
          } catch {
            // Fall through to FAILED log below
          }
        }
        this.appendLog({
          msgId,
          senderLabel: logSenderLabel,
          senderNumber: senderNumberDisplay,
          messageKind,
          destinationId: dest.id,
          destinationLabel: dest.label,
          targetJid,
          status: 'FAILED',
          detail: reason,
          timestampMs: Date.now(),
        });
        this.logger.push(
          'WARN',
          'AUTOMATION',
          `Penerusan chat pribadi ke "${dest.label}" gagal: ${reason}`
        );
      }
    }

    if (forwardedCount > 0) {
      this.logger.push(
        'SUCCESS',
        'AUTOMATION',
        `Chat pribadi (${messageKind}) dari ${logSenderLabel} diteruskan ke ${forwardedCount} tujuan.`
      );
    }

    return { forwardedCount };
  }
}
