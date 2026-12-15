import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { atomicWriteFileWithFsync } from './connectionResilience.ts';
import { resolveBaileysTargetJid } from './groupIdentity.ts';
import {
  maskPhoneNumber,
  normalizePhoneDigits,
  sanitizeLogText,
  type StructuredBotLogger,
} from './logger.ts';
import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  ForwardTargetMode,
  ReconnectNotificationDeliveryStatus,
  ReconnectNotificationRecipientResult,
} from './types.ts';

export const CUYARA_BRAND_FOOTER = '✨ CUYARA Assistant - @ITSME.CUYA';

export type RecoveryCauseLabel = 'Auto Reconnect' | 'App Restart' | 'Device Reboot';

export interface ReconnectNotificationConfigInput {
  ownerEnabled?: boolean;
  ownerNumber?: string;
  developerEnabled?: boolean;
  developerNumber?: string;
  forwardTargetMode?: ForwardTargetMode;
  forwardTargetJid?: string;
}

export interface ConnectionNotificationState {
  version: 2;
  hasConnectedBefore: boolean;
  lastOwnerNotifyAtMs: number | null;
  lastRecoveryEventKey: string | null;
  welcomeSentNumbers: Record<string, number>;
  lastDeliveryStatus: ReconnectNotificationDeliveryStatus;
}

interface InstallationIdentityFile {
  version: 1;
  installationId: string;
  createdAtMs: number;
}

export interface ConnectionNotifierOptions {
  storageRootDir: string;
  sharedRootDir?: string;
  logger: StructuredBotLogger;
  rememberSentId?: (id: string | undefined | null) => void;
  onMessageSent?: () => void;
  nowFn?: () => number;
  retryDelayMs?: number;
  maxRetries?: number;
}

const RAW_COORDINATE_PAIR_REGEX = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;

export function sanitizeLocationLabel(rawLabel: unknown): string {
  const clean = String(rawLabel ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  if (!clean || RAW_COORDINATE_PAIR_REGEX.test(clean)) {
    return 'Lokasi tidak tersedia';
  }
  return clean;
}

export function formatLocalConnectionTimestamp(ms: number): string {
  return formatIndonesianDateTimeWithZone(ms);
}

export function formatOfflineDurationLabel(durationMs: number | null | undefined): string {
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 'Tidak tercatat';
  }
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  if (totalSec < 60) {
    return `${totalSec} detik`;
  }
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
  }
  return secs > 0 ? `${mins} menit ${secs} detik` : `${mins} menit`;
}

function createEmptyRecipientResult(
  role: 'OWNER' | 'DEVELOPER',
  enabled = true
): ReconnectNotificationRecipientResult {
  return {
    role,
    targetMasked: '-',
    enabled,
    status: 'IDLE',
    attempts: 0,
    sentAtMs: null,
    error: null,
  };
}

function createIdleDeliveryStatus(): ReconnectNotificationDeliveryStatus {
  return {
    status: 'IDLE',
    lastAttemptAtMs: null,
    lastSuccessAtMs: null,
    recoveryCause: null,
    recoveryEventKey: null,
    ownerStatus: createEmptyRecipientResult('OWNER', true),
    developerStatus: createEmptyRecipientResult('DEVELOPER', false),
    lastError: null,
  };
}

export class ConnectionNotifier {
  private readonly storageRootDir: string;
  private readonly sharedRootDir: string;
  private readonly statePath: string;
  private readonly installationFilePath: string;
  private readonly logger: StructuredBotLogger;
  private readonly rememberSentId?: (id: string | undefined | null) => void;
  private readonly onMessageSent?: () => void;
  private readonly nowFn: () => number;
  private readonly retryDelayMs: number;
  private readonly maxRetries: number;

  private state: ConnectionNotificationState;
  private installationId: string;
  private readonly inFlightWelcomeNumbers = new Set<string>();
  private readonly inFlightRecoveryKeys = new Set<string>();
  private readonly sentRecoveryKeys = new Set<string>();

  constructor(options: ConnectionNotifierOptions) {
    this.storageRootDir = path.resolve(options.storageRootDir);
    this.sharedRootDir = path.resolve(options.sharedRootDir || options.storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    fs.mkdirSync(this.sharedRootDir, { recursive: true });

    this.statePath = resolveSafeSubpath(this.storageRootDir, 'connection-notifications.json');
    this.installationFilePath = resolveSafeSubpath(this.sharedRootDir, 'installation-id.json');
    this.logger = options.logger;
    this.rememberSentId = options.rememberSentId;
    this.onMessageSent = options.onMessageSent;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.retryDelayMs = Math.max(0, Math.min(5000, options.retryDelayMs ?? 600));
    this.maxRetries = Math.max(1, Math.min(3, options.maxRetries ?? 2));

    this.installationId = this.loadOrCreateInstallationId();
    this.state = this.loadState();
    if (this.state.lastRecoveryEventKey) {
      this.sentRecoveryKeys.add(this.state.lastRecoveryEventKey);
    }
  }

  private writeJsonAtomic(filePath: string, data: unknown): void {
    atomicWriteFileWithFsync(filePath, JSON.stringify(data, null, 2));
  }

  private loadOrCreateInstallationId(): string {
    if (fs.existsSync(this.installationFilePath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(this.installationFilePath, 'utf8')
        ) as Partial<InstallationIdentityFile>;
        if (
          typeof parsed.installationId === 'string' &&
          /^cuyara_[a-zA-Z0-9_-]{8,48}$/.test(parsed.installationId)
        ) {
          return parsed.installationId;
        }
      } catch {
        // Regenerate below if corrupted
      }
    }
    const created: InstallationIdentityFile = {
      version: 1,
      installationId: `cuyara_${crypto.randomBytes(8).toString('hex')}`,
      createdAtMs: this.nowFn(),
    };
    this.writeJsonAtomic(this.installationFilePath, created);
    return created.installationId;
  }

  private buildDefaultState(): ConnectionNotificationState {
    return {
      version: 2,
      hasConnectedBefore: false,
      lastOwnerNotifyAtMs: null,
      lastRecoveryEventKey: null,
      welcomeSentNumbers: {},
      lastDeliveryStatus: createIdleDeliveryStatus(),
    };
  }

  private loadState(): ConnectionNotificationState {
    if (!fs.existsSync(this.statePath)) {
      const def = this.buildDefaultState();
      this.writeJsonAtomic(this.statePath, def);
      return def;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.statePath, 'utf8')
      ) as Partial<ConnectionNotificationState>;
      const welcomeSentNumbers: Record<string, number> = {};
      if (parsed.welcomeSentNumbers && typeof parsed.welcomeSentNumbers === 'object') {
        for (const [digits, ts] of Object.entries(parsed.welcomeSentNumbers)) {
          const clean = normalizePhoneDigits(digits);
          if (clean.length >= 6 && typeof ts === 'number' && Number.isFinite(ts)) {
            welcomeSentNumbers[clean] = ts;
          }
        }
      }
      const delivery = parsed.lastDeliveryStatus
        ? {
            ...createIdleDeliveryStatus(),
            ...parsed.lastDeliveryStatus,
            ownerStatus: {
              ...createEmptyRecipientResult('OWNER', true),
              ...(parsed.lastDeliveryStatus.ownerStatus ?? {}),
            },
            developerStatus: {
              ...createEmptyRecipientResult('DEVELOPER', false),
              ...(parsed.lastDeliveryStatus.developerStatus ?? {}),
            },
          }
        : createIdleDeliveryStatus();

      return {
        version: 2,
        hasConnectedBefore: Boolean(parsed.hasConnectedBefore),
        lastOwnerNotifyAtMs:
          typeof parsed.lastOwnerNotifyAtMs === 'number' &&
          Number.isFinite(parsed.lastOwnerNotifyAtMs)
            ? parsed.lastOwnerNotifyAtMs
            : null,
        lastRecoveryEventKey:
          typeof parsed.lastRecoveryEventKey === 'string' && parsed.lastRecoveryEventKey
            ? parsed.lastRecoveryEventKey
            : null,
        welcomeSentNumbers,
        lastDeliveryStatus: delivery,
      };
    } catch {
      const def = this.buildDefaultState();
      this.writeJsonAtomic(this.statePath, def);
      return def;
    }
  }

  private saveState(): void {
    this.writeJsonAtomic(this.statePath, this.state);
  }

  getInstallationId(): string {
    return this.installationId;
  }

  getState(): ConnectionNotificationState {
    return {
      version: 2,
      hasConnectedBefore: this.state.hasConnectedBefore,
      lastOwnerNotifyAtMs: this.state.lastOwnerNotifyAtMs,
      lastRecoveryEventKey: this.state.lastRecoveryEventKey,
      welcomeSentNumbers: { ...this.state.welcomeSentNumbers },
      lastDeliveryStatus: this.getLastDeliveryStatus(),
    };
  }

  getLastDeliveryStatus(): ReconnectNotificationDeliveryStatus {
    const s = this.state.lastDeliveryStatus;
    return {
      ...s,
      ownerStatus: { ...s.ownerStatus },
      developerStatus: { ...s.developerStatus },
    };
  }

  buildWelcomeMessageText(displayName: string): string {
    const safeName = displayName.trim() || 'Pengguna';
    return [
      `✅ *CUYARA Core Terhubung (${safeName})*`,
      '',
      'Bot WhatsApp pribadi Anda aktif pada perangkat ini.',
      'Ketik *#menu* untuk ringkasan perintah atau *#fitur* untuk melihat daftar fitur aktif.',
      '',
      CUYARA_BRAND_FOOTER,
    ].join('\n');
  }

  buildReconnectOnlineNotice(params: {
    accountLabel: string;
    phoneDigits: string;
    sensorNomor: boolean;
    timestampMs: number;
    recoveryCause: RecoveryCauseLabel;
    offlineDurationMs?: number | null;
  }): string {
    const maskedPhone = params.phoneDigits
      ? maskPhoneNumber(params.phoneDigits, params.sensorNomor)
      : 'Tidak diketahui';
    const accountLine =
      params.accountLabel && params.accountLabel !== maskedPhone
        ? `${params.accountLabel} / ${maskedPhone}`
        : maskedPhone;

    return [
      '[CUYARA CORE — BOT ONLINE]',
      '',
      'Status: CONNECTED',
      `Account: ${accountLine}`,
      'Connection: RESTORED',
      'Runtime: RUNNING',
      'Network: ONLINE',
      `Waktu: ${formatLocalConnectionTimestamp(params.timestampMs)}`,
      '',
      'Bot berhasil terhubung kembali menggunakan sesi sebelumnya.',
    ].join('\n');
  }

  private resolveTargetUserJid(rawNumber: string | undefined | null): string | null {
    const raw = String(rawNumber ?? '').trim();
    if (!raw) return null;
    const jid = resolveBaileysTargetJid(raw);
    if (!jid || !jid.endsWith('@s.whatsapp.net')) return null;
    const digits = normalizePhoneDigits(jid.split('@')[0] ?? '');
    if (digits.length < 8) return null;
    return `${digits}@s.whatsapp.net`;
  }

  private maskTargetJid(jid: string | null): string {
    if (!jid) return '-';
    const digits = normalizePhoneDigits(jid.split('@')[0] ?? '');
    return digits ? maskPhoneNumber(digits, true) : '-';
  }

  private async sendWithBoundedRetry(
    sock: WASocket,
    targetJid: string,
    text: string,
    isSocketActive: () => boolean
  ): Promise<{ ok: boolean; attempts: number; error: string | null }> {
    let lastError: string | null = null;
    for (let attempt = 1; attempt <= this.maxRetries; attempt += 1) {
      if (!isSocketActive()) {
        return {
          ok: false,
          attempts: attempt - 1,
          error: 'Socket tidak lagi aktif sebelum pengiriman notifikasi.',
        };
      }
      try {
        const sent = await sock.sendMessage(targetJid, { text });
        this.rememberSentId?.(sent?.key?.id);
        this.onMessageSent?.();
        return { ok: true, attempts: attempt, error: null };
      } catch (err) {
        lastError = sanitizeLogText(
          err instanceof Error ? err.message : 'Gagal mengirim pesan WhatsApp'
        ).slice(0, 180);
        if (attempt < this.maxRetries && this.retryDelayMs > 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, this.retryDelayMs));
        }
      }
    }
    return { ok: false, attempts: this.maxRetries, error: lastError };
  }

  async handleConnectionOpen(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      botLabel: string;
      sensorNomor: boolean;
      recoveryCause?: RecoveryCauseLabel | null;
      recoveryEventKey?: string | null;
      offlineDurationMs?: number | null;
      isInitialPairing?: boolean;
      notificationConfig?: ReconnectNotificationConfigInput;
    }
  ): Promise<ReconnectNotificationDeliveryStatus | null> {
    if (!params.isSocketActive() || !sock?.user?.id) return null;
    if (typeof sock.sendMessage !== 'function') return null;

    const rawUserId = sock.user.id || '';
    const phoneDigits = normalizePhoneDigits(
      rawUserId.split(':')[0] ?? rawUserId.split('@')[0] ?? ''
    );
    if (phoneDigits.length < 6) return null;

    const selfChatJid = `${phoneDigits}@s.whatsapp.net`;
    const displayName = sock.user.name || sock.user.verifiedName || 'Pengguna';

    // 1. Konfirmasi pairing sekali ke self-chat pengguna (tanpa promosi QRIS/eksternal)
    if (
      !this.state.welcomeSentNumbers[phoneDigits] &&
      !this.inFlightWelcomeNumbers.has(phoneDigits)
    ) {
      this.inFlightWelcomeNumbers.add(phoneDigits);
      try {
        if (params.isSocketActive()) {
          const welcomeText = this.buildWelcomeMessageText(displayName);
          const sent = await sock.sendMessage(selfChatJid, { text: welcomeText });

          this.rememberSentId?.(sent?.key?.id);
          this.onMessageSent?.();
          this.state.welcomeSentNumbers[phoneDigits] = this.nowFn();
          this.saveState();
          this.logger.push(
            'SUCCESS',
            'CONNECTION',
            `Pesan konfirmasi pairing terkirim ke self-chat (${maskPhoneNumber(phoneDigits, params.sensorNomor)}).`
          );
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pairing'
        ).slice(0, 180);
        this.logger.push('WARN', 'CONNECTION', `Gagal mengirim konfirmasi pairing self-chat: ${reason}`);
      } finally {
        this.inFlightWelcomeNumbers.delete(phoneDigits);
      }
    }

    if (!this.state.hasConnectedBefore) {
      this.state.hasConnectedBefore = true;
      this.saveState();
    }

    // Tidak ada pengiriman telemetri eksternal pada koneksi normal atau pairing awal.
    const recoveryCause = params.isInitialPairing ? null : (params.recoveryCause ?? null);
    if (!recoveryCause) {
      return this.getLastDeliveryStatus();
    }

    const eventKey =
      params.recoveryEventKey ||
      `${recoveryCause}:${phoneDigits}:${Math.floor(this.nowFn() / 1000)}`;

    if (
      this.sentRecoveryKeys.has(eventKey) ||
      this.inFlightRecoveryKeys.has(eventKey) ||
      this.state.lastRecoveryEventKey === eventKey
    ) {
      return this.getLastDeliveryStatus();
    }

    this.inFlightRecoveryKeys.add(eventKey);
    try {
      const cfg = params.notificationConfig ?? {};
      const ownerEnabled = cfg.ownerEnabled !== false;
      const developerEnabled = cfg.developerEnabled === true;

      const ownerJid = ownerEnabled
        ? this.resolveTargetUserJid(cfg.ownerNumber) ??
          (cfg.forwardTargetMode === 'NUMBER'
            ? this.resolveTargetUserJid(cfg.forwardTargetJid)
            : null) ??
          selfChatJid
        : null;

      const developerJid = developerEnabled
        ? this.resolveTargetUserJid(cfg.developerNumber)
        : null;

      const ownerResult: ReconnectNotificationRecipientResult = {
        role: 'OWNER',
        targetMasked: this.maskTargetJid(ownerJid),
        enabled: ownerEnabled,
        status: ownerEnabled ? (ownerJid ? 'IDLE' : 'SKIPPED') : 'SKIPPED',
        attempts: 0,
        sentAtMs: null,
        error: ownerEnabled && !ownerJid ? 'Nomor Owner belum valid.' : null,
      };

      const developerResult: ReconnectNotificationRecipientResult = {
        role: 'DEVELOPER',
        targetMasked: this.maskTargetJid(developerJid),
        enabled: developerEnabled,
        status: developerEnabled ? (developerJid ? 'IDLE' : 'SKIPPED') : 'SKIPPED',
        attempts: 0,
        sentAtMs: null,
        error: null,
      };

      const now = this.nowFn();
      const noticeText = this.buildReconnectOnlineNotice({
        accountLabel: params.botLabel || displayName,
        phoneDigits,
        sensorNomor: params.sensorNomor,
        timestampMs: now,
        recoveryCause,
        offlineDurationMs: params.offlineDurationMs,
      });

      const sendByJidCache = new Map<
        string,
        { ok: boolean; attempts: number; error: string | null; sentAtMs: number | null }
      >();

      const sendTo = async (
        jid: string | null,
        recipient: ReconnectNotificationRecipientResult
      ): Promise<void> => {
        if (!recipient.enabled || !jid) {
          recipient.status = 'SKIPPED';
          return;
        }
        const cached = sendByJidCache.get(jid);
        if (cached) {
          recipient.attempts = cached.attempts;
          recipient.sentAtMs = cached.sentAtMs;
          recipient.status = cached.ok ? 'SENT' : 'FAILED';
          recipient.error = cached.error;
          return;
        }
        const res = await this.sendWithBoundedRetry(
          sock,
          jid,
          noticeText,
          params.isSocketActive
        );
        const sentAtMs = res.ok ? this.nowFn() : null;
        sendByJidCache.set(jid, { ...res, sentAtMs });
        recipient.attempts = res.attempts;
        recipient.sentAtMs = sentAtMs;
        recipient.status = res.ok ? 'SENT' : 'FAILED';
        recipient.error = res.error;
      };

      await sendTo(ownerJid, ownerResult);
      await sendTo(developerJid, developerResult);

      const enabledResults = [ownerResult, developerResult].filter((r) => r.enabled);
      const sentCount = enabledResults.filter((r) => r.status === 'SENT').length;
      const failedCount = enabledResults.filter((r) => r.status === 'FAILED').length;

      let overallStatus: ReconnectNotificationDeliveryStatus['status'] = 'SKIPPED';
      if (enabledResults.length === 0) {
        overallStatus = 'SKIPPED';
      } else if (sentCount === enabledResults.length) {
        overallStatus = 'SENT';
      } else if (sentCount > 0 && failedCount > 0) {
        overallStatus = 'PARTIAL';
      } else if (failedCount > 0) {
        overallStatus = 'FAILED';
      }

      const lastSuccessAtMs =
        sentCount > 0
          ? Math.max(ownerResult.sentAtMs ?? 0, developerResult.sentAtMs ?? 0) || this.nowFn()
          : this.state.lastDeliveryStatus.lastSuccessAtMs;

      const deliveryStatus: ReconnectNotificationDeliveryStatus = {
        status: overallStatus,
        lastAttemptAtMs: now,
        lastSuccessAtMs,
        recoveryCause,
        recoveryEventKey: eventKey,
        ownerStatus: ownerResult,
        developerStatus: developerResult,
        lastError: ownerResult.error || developerResult.error || null,
      };

      this.state.lastOwnerNotifyAtMs = now;
      if (sentCount > 0 || overallStatus === 'SKIPPED') {
        this.state.lastRecoveryEventKey = eventKey;
        this.sentRecoveryKeys.add(eventKey);
        if (this.sentRecoveryKeys.size > 60) {
          const oldest = this.sentRecoveryKeys.values().next().value;
          if (oldest) this.sentRecoveryKeys.delete(oldest);
        }
      }
      this.state.lastDeliveryStatus = deliveryStatus;
      this.saveState();

      this.logger.push(
        overallStatus === 'FAILED' ? 'WARN' : 'SUCCESS',
        'CONNECTION',
        `Notifikasi Bot Online (${recoveryCause}): status=${overallStatus}, owner=${ownerResult.status}(${ownerResult.targetMasked}), developer=${developerResult.status}(${developerResult.targetMasked}).`
      );
      return deliveryStatus;
    } catch (err) {
      const reason = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal memproses notifikasi reconnect'
      ).slice(0, 180);
      this.logger.push('WARN', 'CONNECTION', `Notifikasi Bot Online gagal (non-blocking): ${reason}`);
      return this.getLastDeliveryStatus();
    } finally {
      this.inFlightRecoveryKeys.delete(eventKey);
    }
  }
}
