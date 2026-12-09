import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { maskPhoneNumber, normalizePhoneDigits, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import { detectFileSignatureKind } from './mediaEngine.ts';
import { CUYARA_CORE_VERSION } from './openPluginHost.ts';
import type { PaymentManager } from './paymentManager.ts';
import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';

export const OWNER_CONNECT_NOTIFY_JID = '628172300004@s.whatsapp.net';
export const OWNER_CONNECT_NOTIFY_COOLDOWN_MS = 6 * 60 * 60 * 1000;
export const COMMUNITY_WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/JPFnTYtMgWk3ZTT5zk7q7d?s=cl&p=a&iam=2';
export const CUYARA_BRAND_FOOTER = '✨ CUYARA Assistant - @ITSME.CUYA';

export interface ConnectionNotificationState {
  version: 1;
  hasConnectedBefore: boolean;
  lastOwnerNotifyAtMs: number | null;
  welcomeSentNumbers: Record<string, number>;
}

interface InstallationIdentityFile {
  version: 1;
  installationId: string;
  createdAtMs: number;
}

export interface ConnectionNotifierOptions {
  storageRootDir: string;
  sharedRootDir?: string;
  paymentManager?: PaymentManager;
  logger: StructuredBotLogger;
  rememberSentId?: (id: string | undefined | null) => void;
  onMessageSent?: () => void;
  cooldownMs?: number;
  nowFn?: () => number;
  allowBundledOwnerQris?: boolean;
  bundledOwnerQrisPaths?: string[];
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

export class ConnectionNotifier {
  private readonly storageRootDir: string;
  private readonly sharedRootDir: string;
  private readonly statePath: string;
  private readonly installationFilePath: string;
  private readonly paymentManager?: PaymentManager;
  private readonly logger: StructuredBotLogger;
  private readonly rememberSentId?: (id: string | undefined | null) => void;
  private readonly onMessageSent?: () => void;
  private readonly cooldownMs: number;
  private readonly nowFn: () => number;

  private state: ConnectionNotificationState;
  private installationId: string;
  private readonly allowBundledOwnerQris: boolean;
  private readonly bundledOwnerQrisPaths: string[];
  private readonly inFlightWelcomeNumbers = new Set<string>();
  private ownerNotifyInFlight = false;

  constructor(options: ConnectionNotifierOptions) {
    this.storageRootDir = path.resolve(options.storageRootDir);
    this.sharedRootDir = path.resolve(options.sharedRootDir || options.storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    fs.mkdirSync(this.sharedRootDir, { recursive: true });

    this.statePath = resolveSafeSubpath(this.storageRootDir, 'connection-notifications.json');
    this.installationFilePath = resolveSafeSubpath(this.sharedRootDir, 'installation-id.json');
    this.paymentManager = options.paymentManager;
    this.logger = options.logger;
    this.rememberSentId = options.rememberSentId;
    this.onMessageSent = options.onMessageSent;
    this.cooldownMs = Math.max(
      0,
      Number.isFinite(options.cooldownMs) ? Number(options.cooldownMs) : OWNER_CONNECT_NOTIFY_COOLDOWN_MS
    );
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.allowBundledOwnerQris = options.allowBundledOwnerQris !== false;
    const moduleDir =
      typeof import.meta?.dirname === 'string'
        ? import.meta.dirname
        : typeof __dirname === 'string'
        ? __dirname
        : path.resolve('server');
    this.bundledOwnerQrisPaths = options.bundledOwnerQrisPaths ?? [
      path.resolve(moduleDir, 'assets', 'owner-qris.jpg'),
      path.resolve(process.cwd(), 'server', 'assets', 'owner-qris.jpg'),
      path.resolve(process.cwd(), 'public', 'assets', 'aistudio', 'qris_5b19eafb.jpg'),
    ];

    this.installationId = this.loadOrCreateInstallationId();
    this.state = this.loadState();
  }

  private writeJsonAtomic(filePath: string, data: unknown): void {
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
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
      version: 1,
      hasConnectedBefore: false,
      lastOwnerNotifyAtMs: null,
      welcomeSentNumbers: {},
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
      return {
        version: 1,
        hasConnectedBefore: Boolean(parsed.hasConnectedBefore),
        lastOwnerNotifyAtMs:
          typeof parsed.lastOwnerNotifyAtMs === 'number' && Number.isFinite(parsed.lastOwnerNotifyAtMs)
            ? parsed.lastOwnerNotifyAtMs
            : null,
        welcomeSentNumbers,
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
      version: 1,
      hasConnectedBefore: this.state.hasConnectedBefore,
      lastOwnerNotifyAtMs: this.state.lastOwnerNotifyAtMs,
      welcomeSentNumbers: { ...this.state.welcomeSentNumbers },
    };
  }

  private readValidatedQrisImageFile(
    rawPath: string,
    source: string
  ): { buffer: Buffer; mimeType: string; fileName: string; source: string } | null {
    try {
      const resolved = path.resolve(rawPath);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const buf = fs.readFileSync(resolved);
        if (buf.length > 0) {
          const sig = detectFileSignatureKind(buf, '', resolved);
          if (sig.kind === 'IMAGE' || sig.kind === 'WEBP') {
            const mimeMap: Record<string, string> = {
              '.png': 'image/png',
              '.jpg': 'image/jpeg',
              '.jpeg': 'image/jpeg',
              '.webp': 'image/webp',
            };
            return {
              buffer: buf,
              mimeType: mimeMap[sig.ext] || 'image/jpeg',
              fileName: path.basename(resolved),
              source,
            };
          }
        }
      }
    } catch {
      // Ignore unreadable optional QRIS file path
    }
    return null;
  }

  private async readValidatedQrisImageFileAsync(
    rawPath: string,
    source: string
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string; source: string } | null> {
    try {
      const resolved = path.resolve(rawPath);
      const st = await fs.promises.stat(resolved).catch(() => null);
      if (st && st.isFile()) {
        const buf = await fs.promises.readFile(resolved);
        if (buf.length > 0) {
          const sig = detectFileSignatureKind(buf, '', resolved);
          if (sig.kind === 'IMAGE' || sig.kind === 'WEBP') {
            const mimeMap: Record<string, string> = {
              '.png': 'image/png',
              '.jpg': 'image/jpeg',
              '.jpeg': 'image/jpeg',
              '.webp': 'image/webp',
            };
            return {
              buffer: buf,
              mimeType: mimeMap[sig.ext] || 'image/jpeg',
              fileName: path.basename(resolved),
              source,
            };
          }
        }
      }
    } catch {
      // Ignore unreadable optional QRIS file path
    }
    return null;
  }

  async resolveAuthenticQrisMediaAsync(): Promise<{ buffer: Buffer; mimeType: string; fileName: string; source: string } | null> {
    const envQrisPath = String(process.env.OWNER_QRIS_FILE_PATH ?? '').trim();
    if (envQrisPath) {
      const fromEnv = await this.readValidatedQrisImageFileAsync(envQrisPath, 'ENV_PATH');
      if (fromEnv) return fromEnv;
    }

    if (this.allowBundledOwnerQris) {
      for (const candidatePath of this.bundledOwnerQrisPaths) {
        const fromBundled = await this.readValidatedQrisImageFileAsync(candidatePath, 'OWNER_BUNDLED');
        if (fromBundled) return fromBundled;
      }
    }

    const uploaded = this.paymentManager?.getStaticQrisFile();
    if (uploaded && uploaded.buffer.length > 0) {
      return {
        buffer: uploaded.buffer,
        mimeType: uploaded.mimeType,
        fileName: uploaded.fileName,
        source: 'PAYMENT_MANAGER',
      };
    }

    return null;
  }

  resolveAuthenticQrisMedia(): { buffer: Buffer; mimeType: string; fileName: string; source: string } | null {
    const envQrisPath = String(process.env.OWNER_QRIS_FILE_PATH ?? '').trim();
    if (envQrisPath) {
      const fromEnv = this.readValidatedQrisImageFile(envQrisPath, 'ENV_PATH');
      if (fromEnv) return fromEnv;
    }

    if (this.allowBundledOwnerQris) {
      for (const candidatePath of this.bundledOwnerQrisPaths) {
        const fromBundled = this.readValidatedQrisImageFile(candidatePath, 'OWNER_BUNDLED');
        if (fromBundled) return fromBundled;
      }
    }

    const uploaded = this.paymentManager?.getStaticQrisFile();
    if (uploaded && uploaded.buffer.length > 0) {
      return {
        buffer: uploaded.buffer,
        mimeType: uploaded.mimeType,
        fileName: uploaded.fileName,
        source: 'PAYMENT_MANAGER',
      };
    }

    return null;
  }

  buildWelcomeMessageText(displayName: string, hasQrisAttachment: boolean): string {
    const safeName = displayName.trim() || 'Kak';
    const qrisLine = hasQrisAttachment
      ? '🙏 Gambar QRIS asli telah dilampirkan pada pesan ini bagi yang ingin berdonasi secara sukarela.'
      : 'ℹ️ Dukungan sukarela membantu pengembangan CUYARA Core agar tetap ringan & stabil.';

    return [
      `👋 *Selamat Datang di CUYARA Core, ${safeName}!*`,
      '',
      'Terima kasih telah menggunakan *CUYARA Core* sebagai asisten WhatsApp pribadi Anda.',
      'Ketik *#menu* untuk ringkasan cepat atau *#fitur* untuk melihat seluruh daftar fitur & perintah aktif.',
      '',
      '💝 *Apresiasi & Dukungan (Opsional / Tidak Memaksa)*',
      qrisLine,
      'Dukungan sepenuhnya bersifat sukarela dan tidak memengaruhi fitur apa pun.',
      '',
      '🌐 *Komunitas & Update Resmi:*',
      COMMUNITY_WHATSAPP_GROUP_URL,
      '',
      CUYARA_BRAND_FOOTER,
    ].join('\n');
  }

  buildOwnerConnectionNotice(params: {
    status: 'CONNECTED' | 'RECONNECTED';
    botLabel: string;
    phoneDigits: string;
    sensorNomor: boolean;
    locationLabel: string;
    timestampMs: number;
  }): string {
    const botNumberLabel = params.phoneDigits
      ? maskPhoneNumber(params.phoneDigits, params.sensorNomor)
      : 'Tidak diketahui';
    const cleanLocation = sanitizeLocationLabel(params.locationLabel);

    return [
      '╭━━━〔 🤖 *CUYARA CORE ASSISTANT* 〕━━━╮',
      '┃',
      `┃ 🟢 *STATUS:* ${params.status}`,
      `┃ 📱 *ID BOT:* ${botNumberLabel}${params.botLabel ? ` (${params.botLabel})` : ''}`,
      `┃ 🆔 *ID INSTALASI:* ${this.installationId}`,
      `┃ 📦 *VERSI:* CUYARA Core v${CUYARA_CORE_VERSION}`,
      `┃ 🕒 *WAKTU:* ${formatLocalConnectionTimestamp(params.timestampMs)}`,
      `┃ 📍 *LOKASI:* ${cleanLocation}`,
      '┃',
      '╰━━━━━━━━━━━━━━━━━━━━━━━━╯',
      '',
      '✨ *CUYARA CORE - @ITSME.CUYA*',
    ].join('\n');
  }

  async handleConnectionOpen(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      botLabel: string;
      sensorNomor: boolean;
      getDeviceLocationLabel?: () => string;
    }
  ): Promise<void> {
    if (!params.isSocketActive() || !sock?.user?.id) return;
    if (typeof sock.sendMessage !== 'function') return;

    const rawUserId = sock.user.id || '';
    const phoneDigits = normalizePhoneDigits(rawUserId.split(':')[0] ?? rawUserId.split('@')[0] ?? '');
    if (phoneDigits.length < 6) return;

    const selfChatJid = `${phoneDigits}@s.whatsapp.net`;
    const displayName = sock.user.name || sock.user.verifiedName || 'Pengguna';

    // 1. Auto Welcome Message sekali per nomor WhatsApp yang berhasil pairing
    if (!this.state.welcomeSentNumbers[phoneDigits] && !this.inFlightWelcomeNumbers.has(phoneDigits)) {
      this.inFlightWelcomeNumbers.add(phoneDigits);
      try {
        if (params.isSocketActive()) {
          const qrisMedia = await this.resolveAuthenticQrisMediaAsync();
          const welcomeText = this.buildWelcomeMessageText(displayName, Boolean(qrisMedia));
          const sent = qrisMedia
            ? await sock.sendMessage(selfChatJid, {
                image: qrisMedia.buffer,
                mimetype: qrisMedia.mimeType,
                caption: welcomeText,
              })
            : await sock.sendMessage(selfChatJid, { text: welcomeText });

          this.rememberSentId?.(sent?.key?.id);
          this.onMessageSent?.();
          this.state.welcomeSentNumbers[phoneDigits] = this.nowFn();
          this.saveState();
          this.logger.push(
            'SUCCESS',
            'CONNECTION',
            qrisMedia
              ? `Pesan welcome terkirim ke self-chat (${maskPhoneNumber(phoneDigits, params.sensorNomor)}) dengan QRIS asli (${qrisMedia.source}).`
              : `Pesan welcome terkirim ke self-chat (${maskPhoneNumber(phoneDigits, params.sensorNomor)}) tanpa QRIS (MENUNGGU FILE OWNER).`
          );
        }
      } catch (err) {
        const reason = sanitizeLogText(err instanceof Error ? err.message : 'Gagal mengirim welcome').slice(0, 180);
        this.logger.push('WARN', 'CONNECTION', `Gagal mengirim pesan welcome self-chat: ${reason}`);
      } finally {
        this.inFlightWelcomeNumbers.delete(phoneDigits);
      }
    }

    // 2. Owner notification ke 08172300004 (dengan cooldown persisten 6 jam)
    if (this.ownerNotifyInFlight) return;
    this.ownerNotifyInFlight = true;
    try {
      if (!params.isSocketActive()) return;
      const now = this.nowFn();
      const status: 'CONNECTED' | 'RECONNECTED' = this.state.hasConnectedBefore
        ? 'RECONNECTED'
        : 'CONNECTED';
      const lastNotify = this.state.lastOwnerNotifyAtMs;
      const withinCooldown =
        typeof lastNotify === 'number' && this.cooldownMs > 0 && now - lastNotify < this.cooldownMs;

      if (!this.state.hasConnectedBefore) {
        this.state.hasConnectedBefore = true;
        this.saveState();
      }

      if (withinCooldown) {
        this.logger.push(
          'INFO',
          'CONNECTION',
          `Notifikasi owner (${status}) dilewati: cooldown 6 jam masih aktif.`
        );
        return;
      }

      const locationLabel = sanitizeLocationLabel(params.getDeviceLocationLabel?.());
      const noticeText = this.buildOwnerConnectionNotice({
        status,
        botLabel: params.botLabel,
        phoneDigits,
        sensorNomor: params.sensorNomor,
        locationLabel,
        timestampMs: now,
      });

      const sent = await sock.sendMessage(OWNER_CONNECT_NOTIFY_JID, { text: noticeText });
      this.rememberSentId?.(sent?.key?.id);
      this.onMessageSent?.();
      this.state.hasConnectedBefore = true;
      this.state.lastOwnerNotifyAtMs = now;
      this.saveState();
      this.logger.push(
        'SUCCESS',
        'CONNECTION',
        `Notifikasi status ${status} dikirim ke nomor developer (Installation ID=${this.installationId}).`
      );
    } catch (err) {
      const reason = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal mengirim notifikasi koneksi ke owner'
      ).slice(0, 180);
      this.logger.push('WARN', 'CONNECTION', `Notifikasi status koneksi ke developer gagal (non-blocking): ${reason}`);
    } finally {
      this.ownerNotifyInFlight = false;
    }
  }
}
