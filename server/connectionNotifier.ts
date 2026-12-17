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
import {
  CUYARA_ASSISTANT_FOOTER,
  CUYARA_BUILD_VERSION,
  PERMANENT_DEVELOPER_WHATSAPP,
  formatBrandedWhatsAppNotice,
  formatConnectionActivationTemplate,
} from './messageFormatter.ts';
import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  AdditionalOwnerRecipient,
  ForwardTargetMode,
  ReconnectNotificationDeliveryStatus,
  ReconnectNotificationRecipientResult,
} from './types.ts';

export const CUYARA_BRAND_FOOTER = CUYARA_ASSISTANT_FOOTER;
export { PERMANENT_DEVELOPER_WHATSAPP };

export type RecoveryCauseLabel = 'Auto Reconnect' | 'App Restart' | 'Device Reboot';

export interface ReconnectNotificationConfigInput {
  ownerEnabled?: boolean;
  ownerNumber?: string;
  developerEnabled?: boolean;
  developerNumber?: string;
  additionalOwners?: AdditionalOwnerRecipient[];
  forwardTargetMode?: ForwardTargetMode;
  forwardTargetJid?: string;
  locationOptInEnabled?: boolean;
  locationPermissionGranted?: boolean;
  locationLabel?: string;
  locationCoordinates?: string | null;
  cuyaraVersion?: string;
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

export interface WelcomeQrisPayload {
  buffer: Buffer;
  mimeType: string;
  source?: string;
}

export interface ConnectionNotifierOptions {
  storageRootDir: string;
  sharedRootDir?: string;
  logger: StructuredBotLogger;
  rememberSentId?: (id: string | undefined | null) => void;
  onMessageSent?: () => void;
  qrisResolver?: () => Promise<WelcomeQrisPayload | null>;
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
    return 'Lokasi tidak diizinkan';
  }
  return clean;
}

export function sanitizeLocationCoordinates(rawCoords: unknown): string | null {
  const raw = String(rawCoords ?? '').trim();
  if (!raw) return null;
  const match = /^(-?\d{1,3}(?:\.\d{1,7})?)\s*,\s*(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(raw);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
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
  role: 'OWNER' | 'DEVELOPER' | 'ADDITIONAL_OWNER',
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
    eventType: null,
    lastAttemptAtMs: null,
    lastSuccessAtMs: null,
    recoveryCause: null,
    recoveryEventKey: null,
    ownerStatus: createEmptyRecipientResult('OWNER', true),
    developerStatus: createEmptyRecipientResult('DEVELOPER', true),
    additionalOwnerResults: [],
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
  private readonly qrisResolver?: () => Promise<WelcomeQrisPayload | null>;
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
    this.qrisResolver = options.qrisResolver;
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
              ...createEmptyRecipientResult('DEVELOPER', true),
              ...(parsed.lastDeliveryStatus.developerStatus ?? {}),
            },
            additionalOwnerResults: Array.isArray(parsed.lastDeliveryStatus.additionalOwnerResults)
              ? parsed.lastDeliveryStatus.additionalOwnerResults.map((r) => ({ ...r }))
              : [],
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
      additionalOwnerResults: (s.additionalOwnerResults ?? []).map((r) => ({ ...r })),
    };
  }

  buildWelcomeMessageText(displayName: string): string {
    const safeName = displayName.trim() || 'Pengguna';
    return formatBrandedWhatsAppNotice({
      tone: 'SUCCESS',
      title: `SELAMAT DATANG DI CUYARA CORE (${safeName})`,
      subtitle: 'Bot WhatsApp Anda sudah terhubung & siap digunakan.',
      bodyLines: [
        'Panduan perintah cepat untuk memulai:',
        '• *#menu* — Buka menu utama & kategori',
        '• *#help* — Bantuan singkat penggunaan bot',
        '• *#fitur* — Lihat daftar semua fitur aktif',
        '• *#donasi* — Dukungan sukarela untuk pengembangan',
        '',
        'Jika Anda terbantu dan berkenan berbagi dukungan secara sukarela (seikhlasnya, tanpa paksaan), kode QRIS kami kirimkan terpisah.',
        '',
        'Pengembang: *SURYA ALFARIZKY* (@ITSME.CUYA)',
      ],
      footer: CUYARA_ASSISTANT_FOOTER,
    });
  }

  buildWelcomeQrisCaption(): string {
    return [
      '🙏 *Dukungan Sukarela — CUYARA Core*',
      'Terima kasih sudah menggunakan CUYARA Core.',
      'Jika berkenan mendukung pengembangan fitur & pemeliharaan sistem (seikhlasnya, tanpa paksaan), silakan scan QRIS ini.',
      '',
      'Pengembang: *SURYA ALFARIZKY* (@ITSME.CUYA)',
      CUYARA_ASSISTANT_FOOTER,
    ].join('\n');
  }

  private async resolveWelcomeQris(): Promise<WelcomeQrisPayload | null> {
    if (this.qrisResolver) {
      return await this.qrisResolver().catch(() => null);
    }
    const localQrisPath = path.resolve(process.cwd(), 'server/assets/menu/qris.jpg');
    if (fs.existsSync(localQrisPath) && fs.statSync(localQrisPath).isFile()) {
      const buffer = fs.readFileSync(localQrisPath);
      if (buffer.length > 0) {
        return { buffer, mimeType: 'image/jpeg', source: 'LOCAL_FALLBACK' };
      }
    }
    return null;
  }

  buildReconnectOnlineNotice(params: {
    accountLabel: string;
    phoneDigits: string;
    sensorNomor: boolean;
    timestampMs: number;
    recoveryCause?: RecoveryCauseLabel | null;
    eventLabel?: string;
    offlineDurationMs?: number | null;
    locationOptInEnabled?: boolean;
    locationPermissionGranted?: boolean;
    locationLabel?: string | null;
    locationCoordinates?: string | null;
    cuyaraVersion?: string;
  }): string {
    const maskedPhone = params.phoneDigits
      ? maskPhoneNumber(params.phoneDigits, params.sensorNomor)
      : 'Tidak diketahui';
    const numberDisplay =
      params.accountLabel && params.accountLabel !== maskedPhone
        ? `${maskedPhone} (${params.accountLabel})`
        : maskedPhone;
    const isReconnect = Boolean(params.recoveryCause);

    return formatConnectionActivationTemplate({
      installationId: this.installationId,
      botNumberLabel: numberDisplay,
      version: params.cuyaraVersion || CUYARA_BUILD_VERSION,
      timestampMs: params.timestampMs,
      eventLabel:
        params.eventLabel ||
        (params.recoveryCause ? `Reconnect (${params.recoveryCause})` : 'Koneksi / Aktivasi Bot'),
      offlineDurationLabel:
        isReconnect && params.offlineDurationMs != null
          ? formatOfflineDurationLabel(params.offlineDurationMs)
          : null,
      isReconnect,
      locationOptInEnabled: Boolean(params.locationOptInEnabled),
      locationPermissionGranted: Boolean(params.locationPermissionGranted),
      locationLabel: params.locationLabel,
      locationCoordinates: params.locationCoordinates,
    });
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

  async sendTestOperationalNotification(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      botLabel: string;
      sensorNomor: boolean;
      notificationConfig?: ReconnectNotificationConfigInput;
      targetNumber?: string;
    }
  ): Promise<ReconnectNotificationDeliveryStatus> {
    if (!params.isSocketActive() || !sock?.user?.id || typeof sock.sendMessage !== 'function') {
      throw new Error('WhatsApp belum terhubung untuk mengirim notifikasi uji coba.');
    }
    const rawUserId = sock.user.id || '';
    const phoneDigits = normalizePhoneDigits(
      rawUserId.split(':')[0] ?? rawUserId.split('@')[0] ?? ''
    );
    const selfChatJid = `${phoneDigits}@s.whatsapp.net`;
    const displayName = sock.user.name || sock.user.verifiedName || params.botLabel || 'CUYARA Core';
    const now = this.nowFn();
    const cfg = params.notificationConfig ?? {};
    const noticeText = this.buildReconnectOnlineNotice({
      accountLabel: params.botLabel || displayName,
      phoneDigits,
      sensorNomor: params.sensorNomor,
      timestampMs: now,
      eventLabel: 'Uji Coba Notifikasi Operasional',
      locationOptInEnabled: cfg.locationOptInEnabled,
      locationPermissionGranted: cfg.locationPermissionGranted,
      locationLabel: cfg.locationLabel,
      locationCoordinates: cfg.locationCoordinates,
      cuyaraVersion: cfg.cuyaraVersion,
    });

    const explicitTargetJid = params.targetNumber
      ? this.resolveTargetUserJid(params.targetNumber)
      : null;

    if (explicitTargetJid) {
      const res = await this.sendWithBoundedRetry(sock, explicitTargetJid, noticeText, params.isSocketActive);
      const status: ReconnectNotificationRecipientResult = {
        role: 'ADDITIONAL_OWNER',
        targetMasked: this.maskTargetJid(explicitTargetJid),
        enabled: true,
        status: res.ok ? 'SENT' : 'FAILED',
        attempts: res.attempts,
        sentAtMs: res.ok ? this.nowFn() : null,
        error: res.error,
      };
      return {
        status: res.ok ? 'SENT' : 'FAILED',
        eventType: null,
        lastAttemptAtMs: now,
        lastSuccessAtMs: status.sentAtMs,
        recoveryCause: null,
        recoveryEventKey: null,
        ownerStatus: createEmptyRecipientResult('OWNER', false),
        developerStatus: createEmptyRecipientResult('DEVELOPER', false),
        additionalOwnerResults: [status],
        lastError: res.error,
      };
    }

    return this.dispatchOperationalNotification(sock, {
      isSocketActive: params.isSocketActive,
      botLabel: params.botLabel,
      displayName,
      phoneDigits,
      selfChatJid,
      sensorNomor: params.sensorNomor,
      eventType: 'INITIAL_CONNECT',
      eventKey: `test:${phoneDigits}:${now}`,
      eventLabel: 'Uji Coba Notifikasi Operasional',
      recoveryCause: null,
      offlineDurationMs: null,
      notificationConfig: cfg,
      persistAsRecoveryKey: false,
    });
  }

  private async dispatchOperationalNotification(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      botLabel: string;
      displayName: string;
      phoneDigits: string;
      selfChatJid: string;
      sensorNomor: boolean;
      eventType: 'INITIAL_CONNECT' | 'RECONNECT' | 'PAIRING_ACTIVATION';
      eventKey: string;
      eventLabel: string;
      recoveryCause: RecoveryCauseLabel | null;
      offlineDurationMs: number | null;
      notificationConfig: ReconnectNotificationConfigInput;
      persistAsRecoveryKey: boolean;
    }
  ): Promise<ReconnectNotificationDeliveryStatus> {
    const cfg = params.notificationConfig;
    const ownerEnabled = cfg.ownerEnabled !== false;
    // Nomor Developer Permanen (628172300004) wajib aktif permanen untuk notifikasi operasional
    const developerEnabled = true;

    const explicitOwnerJid =
      this.resolveTargetUserJid(cfg.ownerNumber) ??
      (cfg.forwardTargetMode === 'NUMBER'
        ? this.resolveTargetUserJid(cfg.forwardTargetJid)
        : null);
    const ownerJid = ownerEnabled
      ? params.eventType === 'PAIRING_ACTIVATION'
        ? explicitOwnerJid && explicitOwnerJid !== params.selfChatJid
          ? explicitOwnerJid
          : null
        : explicitOwnerJid ?? params.selfChatJid
      : null;

    const developerJid = this.resolveTargetUserJid(PERMANENT_DEVELOPER_WHATSAPP)!;

    const ownerResult: ReconnectNotificationRecipientResult = {
      role: 'OWNER',
      targetMasked: this.maskTargetJid(ownerJid),
      enabled: ownerEnabled && Boolean(ownerJid),
      status: ownerEnabled ? (ownerJid ? 'IDLE' : 'SKIPPED') : 'SKIPPED',
      attempts: 0,
      sentAtMs: null,
      error:
        ownerEnabled && !ownerJid && params.eventType !== 'PAIRING_ACTIVATION'
          ? 'Nomor Owner belum valid.'
          : null,
    };

    const developerResult: ReconnectNotificationRecipientResult = {
      role: 'DEVELOPER',
      targetMasked: this.maskTargetJid(developerJid),
      enabled: developerEnabled,
      status: 'IDLE',
      attempts: 0,
      sentAtMs: null,
      error: null,
    };

    const additionalRecipients = (cfg.additionalOwners ?? []).filter((item) => item && item.enabled);
    const additionalResults: ReconnectNotificationRecipientResult[] = [];

    const now = this.nowFn();
    const noticeText = this.buildReconnectOnlineNotice({
      accountLabel: params.botLabel || params.displayName,
      phoneDigits: params.phoneDigits,
      sensorNomor: params.sensorNomor,
      timestampMs: now,
      recoveryCause: params.recoveryCause,
      eventLabel: params.eventLabel,
      offlineDurationMs: params.offlineDurationMs,
      locationOptInEnabled: cfg.locationOptInEnabled,
      locationPermissionGranted: cfg.locationPermissionGranted,
      locationLabel: cfg.locationLabel,
      locationCoordinates: cfg.locationCoordinates,
      cuyaraVersion: cfg.cuyaraVersion,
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

    for (const addItem of additionalRecipients) {
      const addJid = this.resolveTargetUserJid(addItem.number);
      const addResult: ReconnectNotificationRecipientResult = {
        role: 'ADDITIONAL_OWNER',
        targetMasked: this.maskTargetJid(addJid),
        enabled: true,
        status: addJid ? 'IDLE' : 'SKIPPED',
        attempts: 0,
        sentAtMs: null,
        error: addJid ? null : 'Nomor tambahan tidak valid.',
      };
      await sendTo(addJid, addResult);
      additionalResults.push(addResult);
    }

    const enabledResults = [ownerResult, developerResult, ...additionalResults].filter(
      (r) => r.enabled
    );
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

    const allSentTimestamps = enabledResults.map((r) => r.sentAtMs ?? 0).filter((t) => t > 0);
    const lastSuccessAtMs =
      allSentTimestamps.length > 0
        ? Math.max(...allSentTimestamps)
        : this.state.lastDeliveryStatus.lastSuccessAtMs;

    const firstError =
      enabledResults.find((r) => Boolean(r.error))?.error ?? null;

    const deliveryStatus: ReconnectNotificationDeliveryStatus = {
      status: overallStatus,
      eventType: params.eventType,
      lastAttemptAtMs: now,
      lastSuccessAtMs,
      recoveryCause: params.recoveryCause,
      recoveryEventKey: params.persistAsRecoveryKey ? params.eventKey : this.state.lastDeliveryStatus.recoveryEventKey,
      ownerStatus: ownerResult,
      developerStatus: developerResult,
      additionalOwnerResults: additionalResults,
      lastError: firstError,
    };

    if (params.persistAsRecoveryKey) {
      this.state.lastOwnerNotifyAtMs = now;
      if (sentCount > 0 || overallStatus === 'SKIPPED') {
        this.state.lastRecoveryEventKey = params.eventKey;
        this.sentRecoveryKeys.add(params.eventKey);
        if (this.sentRecoveryKeys.size > 60) {
          const oldest = this.sentRecoveryKeys.values().next().value;
          if (oldest) this.sentRecoveryKeys.delete(oldest);
        }
      }
      this.state.lastDeliveryStatus = deliveryStatus;
      this.saveState();
    }

    this.logger.push(
      overallStatus === 'FAILED' ? 'WARN' : 'SUCCESS',
      'CONNECTION',
      `Notifikasi Aktivasi/Online (${params.eventLabel}): status=${overallStatus}, owner=${ownerResult.status}(${ownerResult.targetMasked}), developer=${developerResult.status}(${developerResult.targetMasked}), extraSent=${additionalResults.filter((r) => r.status === 'SENT').length}/${additionalResults.length}.`
    );
    return deliveryStatus;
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
    const isFirstConnectEver = !this.state.hasConnectedBefore;
    const isNewNumberPairing = !this.state.welcomeSentNumbers[phoneDigits];

    // 1. Konfirmasi First Pairing User Welcome + QRIS terpisah (sekali per nomor, HANYA ke self-chat)
    if (isNewNumberPairing && !this.inFlightWelcomeNumbers.has(phoneDigits)) {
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
            `Pesan sambutan pairing pertama terkirim ke self-chat (${maskPhoneNumber(phoneDigits, params.sensorNomor)}).`
          );

          const welcomeQris = await this.resolveWelcomeQris();
          if (welcomeQris && welcomeQris.buffer.length > 0 && params.isSocketActive()) {
            try {
              const sentQris = await sock.sendMessage(selfChatJid, {
                image: welcomeQris.buffer,
                mimetype: welcomeQris.mimeType || 'image/jpeg',
                caption: this.buildWelcomeQrisCaption(),
              });
              this.rememberSentId?.(sentQris?.key?.id);
              this.onMessageSent?.();
              this.logger.push(
                'SUCCESS',
                'CONNECTION',
                `Gambar QRIS dukungan sukarela terkirim terpisah ke self-chat (${welcomeQris.source || 'QRIS'}).`
              );
            } catch (qrisErr) {
              const qrisReason = sanitizeLogText(
                qrisErr instanceof Error ? qrisErr.message : 'Gagal mengirim QRIS sambutan'
              ).slice(0, 180);
              this.logger.push(
                'WARN',
                'CONNECTION',
                `Pengiriman gambar QRIS sambutan gagal (non-blocking): ${qrisReason}`
              );
            }
          }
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

    const recoveryCause = params.isInitialPairing ? null : (params.recoveryCause ?? null);
    const shouldNotifyOperational = Boolean(
      params.isInitialPairing || isFirstConnectEver || isNewNumberPairing || recoveryCause
    );

    if (!shouldNotifyOperational) {
      return this.getLastDeliveryStatus();
    }

    const eventType: 'INITIAL_CONNECT' | 'RECONNECT' | 'PAIRING_ACTIVATION' =
      params.isInitialPairing || isNewNumberPairing
        ? 'PAIRING_ACTIVATION'
        : recoveryCause
          ? 'RECONNECT'
          : 'INITIAL_CONNECT';

    const eventLabel =
      eventType === 'PAIRING_ACTIVATION'
        ? 'Pairing / Aktivasi Awal'
        : recoveryCause
          ? `Reconnect (${recoveryCause})`
          : 'Koneksi Awal / Aktivasi';

    const eventKey =
      params.recoveryEventKey ||
      `${eventType}:${phoneDigits}:${Math.floor(this.nowFn() / 1000)}`;

    if (
      this.sentRecoveryKeys.has(eventKey) ||
      this.inFlightRecoveryKeys.has(eventKey) ||
      this.state.lastRecoveryEventKey === eventKey
    ) {
      return this.getLastDeliveryStatus();
    }

    this.inFlightRecoveryKeys.add(eventKey);
    try {
      return await this.dispatchOperationalNotification(sock, {
        isSocketActive: params.isSocketActive,
        botLabel: params.botLabel,
        displayName,
        phoneDigits,
        selfChatJid,
        sensorNomor: params.sensorNomor,
        eventType,
        eventKey,
        eventLabel,
        recoveryCause,
        offlineDurationMs: params.offlineDurationMs ?? null,
        notificationConfig: params.notificationConfig ?? {},
        persistAsRecoveryKey: true,
      });
    } catch (err) {
      const reason = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal memproses notifikasi operasional'
      ).slice(0, 180);
      this.logger.push('WARN', 'CONNECTION', `Notifikasi operasional gagal (non-blocking): ${reason}`);
      return this.getLastDeliveryStatus();
    } finally {
      this.inFlightRecoveryKeys.delete(eventKey);
    }
  }
}
