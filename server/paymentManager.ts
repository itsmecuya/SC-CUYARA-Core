import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { validateSafeWebhookUrl } from './ecosystemServices.ts';
import type { StructuredBotLogger } from './logger.ts';
import { SecretCrypto } from './secretCrypto.ts';
import { detectImageExtensionFromBuffer, formatRupiah } from './storeManager.ts';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';
import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  BankAccountEntry,
  BotAssignmentScope,
  DynamicQrisProvider,
  DynamicQrisTransaction,
  EncryptedSecretPayload,
  EwalletAccountEntry,
  PaymentSettingsPublic,
} from './types.ts';

interface StoredPaymentFile {
  botScope: BotAssignmentScope;
  assignedBotId: string;
  bankAccounts: BankAccountEntry[];
  ewallets: EwalletAccountEntry[];
  paymentNote: string;
  staticQrisEnabled: boolean;
  staticQrisFileName: string | null;
  staticQrisMimeType: string | null;
  staticQrisUpdatedAtMs: number | null;
  staticQrisPayload: string;
  staticQrisMerchantName: string;
  dynamicQrisEnabled: boolean;
  dynamicProvider: DynamicQrisProvider;
  dynamicMerchantId: string;
  dynamicMerchantName: string;
  dynamicSandboxMode: boolean;
  dynamicCustomEndpointUrl: string;
  dynamicExpiryMinutes: number;
  encryptedServerKey: EncryptedSecretPayload | null;
  maskedServerKey: string;
  encryptedWebhookSecret: EncryptedSecretPayload | null;
  maskedWebhookSecret: string;
  transactions: DynamicQrisTransaction[];
  updatedAtMs: number;
}

export interface EmvCoTlvTag {
  tag: string;
  value: string;
}

export function computeEmvCoCrc16(payloadWithoutCrcValue: string): string {
  const bytes = Buffer.from(payloadWithoutCrcValue, 'utf8');
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function parseEmvCoTlv(rawPayload: string): EmvCoTlvTag[] {
  const payload = String(rawPayload ?? '').trim();
  if (!payload || payload.length < 16) {
    throw new Error('Payload EMVCo QRIS kosong atau terlalu pendek.');
  }
  const tags: EmvCoTlvTag[] = [];
  let offset = 0;
  while (offset < payload.length) {
    if (offset + 4 > payload.length) {
      throw new Error(`Struktur TLV QRIS terpotong pada offset ${offset}.`);
    }
    const tag = payload.slice(offset, offset + 2);
    const lenStr = payload.slice(offset + 2, offset + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) {
      throw new Error(`Tag/panjang TLV EMVCo tidak valid pada offset ${offset}.`);
    }
    const len = Number(lenStr);
    const valStart = offset + 4;
    const valEnd = valStart + len;
    if (valEnd > payload.length) {
      throw new Error(`Panjang tag ${tag} (${len}) melebihi panjang payload.`);
    }
    tags.push({ tag, value: payload.slice(valStart, valEnd) });
    offset = valEnd;
  }
  return tags;
}

export function serializeEmvCoTlv(tags: EmvCoTlvTag[]): string {
  return tags
    .map((t) => {
      const lenStr = String(t.value.length).padStart(2, '0');
      return `${t.tag}${lenStr}${t.value}`;
    })
    .join('');
}

export function validateMerchantEmvCoQrisPayload(rawPayload: string): {
  valid: boolean;
  normalizedPayload: string;
  merchantName: string;
  merchantCity: string;
  reason?: string;
} {
  const normalized = String(rawPayload ?? '').trim();
  let tags: EmvCoTlvTag[];
  try {
    tags = parseEmvCoTlv(normalized);
  } catch (err) {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: err instanceof Error ? err.message : 'Format EMVCo QRIS tidak valid.',
    };
  }

  const tag00 = tags.find((t) => t.tag === '00')?.value;
  if (tag00 !== '01') {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: 'Payload QRIS wajib diawali tag 00=01 (EMVCo Payload Format Indicator).',
    };
  }

  const lastTag = tags[tags.length - 1];
  if (!lastTag || lastTag.tag !== '63' || !/^[0-9A-Fa-f]{4}$/.test(lastTag.value)) {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: 'Payload QRIS wajib diakhiri checksum CRC-16 (tag 63 sepanjang 4 karakter hex).',
    };
  }

  const expectedCrc = computeEmvCoCrc16(normalized.slice(0, -4));
  if (expectedCrc !== lastTag.value.toUpperCase()) {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: `Checksum CRC-16 EMVCo QRIS tidak cocok (terbaca ${lastTag.value.toUpperCase()}, seharusnya ${expectedCrc}).`,
    };
  }

  const hasMerchantInfo = tags.some((t) => {
    const n = Number(t.tag);
    return n >= 26 && n <= 51;
  });
  if (!hasMerchantInfo) {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: 'Payload EMVCo tidak mengandung informasi akun merchant QRIS (tag 26–51).',
    };
  }

  const tag53 = tags.find((t) => t.tag === '53')?.value;
  if (tag53 && tag53 !== '360') {
    return {
      valid: false,
      normalizedPayload: normalized,
      merchantName: '',
      merchantCity: '',
      reason: `Kode mata uang QRIS (${tag53}) bukan IDR (360).`,
    };
  }

  const merchantName = (tags.find((t) => t.tag === '59')?.value || '').trim();
  const merchantCity = (tags.find((t) => t.tag === '60')?.value || '').trim();
  return {
    valid: true,
    normalizedPayload: normalized,
    merchantName,
    merchantCity,
  };
}

export function buildLocalDynamicQrisPayload(
  baseStaticPayload: string,
  amount: number
): { dynamicPayload: string; merchantName: string; crc: string } {
  const check = validateMerchantEmvCoQrisPayload(baseStaticPayload);
  if (!check.valid) {
    throw new Error(check.reason || 'Payload EMVCo Static QRIS merchant tidak valid.');
  }
  const intAmount = Math.floor(Number(amount));
  if (!Number.isFinite(intAmount) || intAmount < 1000 || intAmount > 100_000_000) {
    throw new Error('Nominal Dynamic QRIS wajib berupa angka bulat Rp 1.000 – Rp 100.000.000.');
  }

  const parsedTags = parseEmvCoTlv(check.normalizedPayload).filter((t) => t.tag !== '63');
  const nextTags: EmvCoTlvTag[] = [];
  let hasTag01 = false;
  let hasTag54 = false;
  const amountStr = String(intAmount);

  for (const t of parsedTags) {
    if (t.tag === '00') {
      nextTags.push(t);
      continue;
    }
    if (t.tag === '01') {
      hasTag01 = true;
      nextTags.push({ tag: '01', value: '12' }); // 12 = Dynamic QR
      continue;
    }
    if (t.tag === '54') {
      hasTag54 = true;
      nextTags.push({ tag: '54', value: amountStr });
      continue;
    }
    if (t.tag === '58' && !hasTag54) {
      hasTag54 = true;
      nextTags.push({ tag: '54', value: amountStr });
    }
    nextTags.push(t);
    if (t.tag === '53' && !hasTag54) {
      hasTag54 = true;
      nextTags.push({ tag: '54', value: amountStr });
    }
  }

  if (!hasTag01) {
    nextTags.splice(1, 0, { tag: '01', value: '12' });
  }
  if (!hasTag54) {
    nextTags.push({ tag: '54', value: amountStr });
  }

  const bodyWithTag63Header = `${serializeEmvCoTlv(nextTags)}6304`;
  const crc = computeEmvCoCrc16(bodyWithTag63Header);
  const dynamicPayload = `${bodyWithTag63Header}${crc}`;
  return {
    dynamicPayload,
    merchantName: check.merchantName,
    crc,
  };
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function buildDefaultStoredPayment(): StoredPaymentFile {
  return {
    botScope: 'GLOBAL',
    assignedBotId: 'default',
    bankAccounts: [],
    ewallets: [],
    paymentNote: 'Kirim bukti transfer atau selesaikan QRIS sesuai nominal pesanan.',
    staticQrisEnabled: false,
    staticQrisFileName: null,
    staticQrisMimeType: null,
    staticQrisUpdatedAtMs: null,
    staticQrisPayload: '',
    staticQrisMerchantName: '',
    dynamicQrisEnabled: false,
    dynamicProvider: 'NONE',
    dynamicMerchantId: '',
    dynamicMerchantName: '',
    dynamicSandboxMode: true,
    dynamicCustomEndpointUrl: '',
    dynamicExpiryMinutes: 15,
    encryptedServerKey: null,
    maskedServerKey: '',
    encryptedWebhookSecret: null,
    maskedWebhookSecret: '',
    transactions: [],
    updatedAtMs: Date.now(),
  };
}

export class PaymentManager {
  private readonly filePath: string;
  private readonly paymentsDir: string;
  private readonly crypto: SecretCrypto;
  private readonly logger: StructuredBotLogger;
  private readonly onOrderPaid?: (orderCodeOrId: string, paymentRef: string) => boolean;
  private state: StoredPaymentFile;

  constructor(
    storageRootDir: string,
    secretCrypto: SecretCrypto,
    logger: StructuredBotLogger,
    onOrderPaid?: (orderCodeOrId: string, paymentRef: string) => boolean
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'payments.json');
    this.paymentsDir = resolveSafeSubpath(resolvedRoot, 'payments');
    fs.mkdirSync(this.paymentsDir, { recursive: true });
    this.crypto = secretCrypto;
    this.logger = logger;
    this.onOrderPaid = onOrderPaid;
    this.state = buildDefaultStoredPayment();
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<StoredPaymentFile>;
      this.state = {
        ...buildDefaultStoredPayment(),
        ...parsed,
        bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
        ewallets: Array.isArray(parsed.ewallets) ? parsed.ewallets : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions.slice(0, 300) : [],
      };
    } catch {
      this.state = buildDefaultStoredPayment();
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }

  isBotAllowed(botId: string): boolean {
    if (this.state.botScope === 'GLOBAL') return true;
    return this.state.assignedBotId === botId;
  }

  getPublicSettings(): PaymentSettingsPublic {
    return {
      botScope: this.state.botScope,
      assignedBotId: this.state.assignedBotId,
      bankAccounts: this.state.bankAccounts.map((b) => ({ ...b })),
      ewallets: this.state.ewallets.map((e) => ({ ...e })),
      paymentNote: this.state.paymentNote,
      staticQrisEnabled: this.state.staticQrisEnabled,
      staticQrisUploaded: Boolean(
        this.state.staticQrisFileName &&
          fs.existsSync(resolveSafeSubpath(this.paymentsDir, path.basename(this.state.staticQrisFileName)))
      ),
      staticQrisFileName: this.state.staticQrisFileName,
      staticQrisMimeType: this.state.staticQrisMimeType,
      staticQrisUpdatedAtMs: this.state.staticQrisUpdatedAtMs,
      staticQrisPayloadConfigured: Boolean(this.state.staticQrisPayload),
      staticQrisPayload: this.state.staticQrisPayload || '',
      staticQrisMerchantName: this.state.staticQrisMerchantName || '',
      dynamicQrisEnabled: this.state.dynamicQrisEnabled,
      dynamicProvider: this.state.dynamicProvider,
      dynamicMerchantId: this.state.dynamicMerchantId,
      dynamicMerchantName: this.state.dynamicMerchantName,
      dynamicSandboxMode: this.state.dynamicSandboxMode,
      dynamicCustomEndpointUrl: this.state.dynamicCustomEndpointUrl,
      dynamicExpiryMinutes: this.state.dynamicExpiryMinutes,
      dynamicServerKeyConfigured: Boolean(this.state.encryptedServerKey),
      dynamicServerKeyMasked: this.state.maskedServerKey,
      dynamicWebhookSecretConfigured: Boolean(this.state.encryptedWebhookSecret),
      dynamicWebhookSecretMasked: this.state.maskedWebhookSecret,
      transactions: this.state.transactions.map((t) => ({ ...t })),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  updateGeneralSettings(input: {
    botScope?: BotAssignmentScope;
    assignedBotId?: string;
    bankAccounts?: BankAccountEntry[];
    ewallets?: EwalletAccountEntry[];
    paymentNote?: string;
    staticQrisEnabled?: boolean;
  }): PaymentSettingsPublic {
    if (input.botScope === 'GLOBAL' || input.botScope === 'SPECIFIC') {
      this.state.botScope = input.botScope;
    }
    if (typeof input.assignedBotId === 'string' && input.assignedBotId.trim()) {
      this.state.assignedBotId = input.assignedBotId.trim();
    }
    if (Array.isArray(input.bankAccounts)) {
      this.state.bankAccounts = input.bankAccounts
        .filter((b) => b && b.bankName?.trim() && b.accountNumber?.trim())
        .map((b) => ({
          id: b.id || generateId('bank'),
          bankName: b.bankName.trim().slice(0, 60),
          accountNumber: b.accountNumber.trim().slice(0, 40),
          accountHolder: String(b.accountHolder ?? '').trim().slice(0, 80),
          enabled: b.enabled !== false,
        }));
    }
    if (Array.isArray(input.ewallets)) {
      this.state.ewallets = input.ewallets
        .filter((e) => e && e.provider?.trim() && e.number?.trim())
        .map((e) => ({
          id: e.id || generateId('ewallet'),
          provider: e.provider.trim().slice(0, 40),
          number: e.number.trim().slice(0, 40),
          holder: String(e.holder ?? '').trim().slice(0, 80),
          enabled: e.enabled !== false,
        }));
    }
    if (typeof input.paymentNote === 'string') {
      this.state.paymentNote = input.paymentNote.trim().slice(0, 400);
    }
    if (typeof input.staticQrisEnabled === 'boolean') {
      this.state.staticQrisEnabled = input.staticQrisEnabled;
    }
    this.state.updatedAtMs = Date.now();
    this.save();
    this.logger.push('INFO', 'PAYMENT', 'Pengaturan rekening, e-wallet, & Static QRIS diperbarui.');
    return this.getPublicSettings();
  }

  uploadStaticQris(imageBase64: string, emvcoPayload?: string): PaymentSettingsPublic {
    const stripped = String(imageBase64 ?? '')
      .replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '')
      .trim();
    const buf = Buffer.from(stripped, 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      throw new Error('Gambar Static QRIS tidak valid atau melebihi batas 5MB.');
    }
    const detected = detectImageExtensionFromBuffer(buf);
    if (!detected) {
      throw new Error('Gambar Static QRIS harus berupa PNG, JPEG, atau WebP asli.');
    }

    if (typeof emvcoPayload === 'string' && emvcoPayload.trim().length > 0) {
      const validated = validateMerchantEmvCoQrisPayload(emvcoPayload);
      if (!validated.valid) {
        throw new Error(validated.reason || 'Payload EMVCo QRIS tidak valid.');
      }
      this.state.staticQrisPayload = validated.normalizedPayload;
      this.state.staticQrisMerchantName = validated.merchantName;
    }

    const prevName = this.state.staticQrisFileName;
    const nextName = `static_qris_${Date.now().toString(36)}.${detected.ext}`;
    const absPath = resolveSafeSubpath(this.paymentsDir, nextName);
    fs.writeFileSync(absPath, buf);

    this.state.staticQrisFileName = nextName;
    this.state.staticQrisMimeType = detected.mime;
    this.state.staticQrisEnabled = true;
    this.state.staticQrisUpdatedAtMs = Date.now();
    this.state.updatedAtMs = Date.now();
    this.save();

    if (prevName && prevName !== nextName) {
      const oldAbs = resolveSafeSubpath(this.paymentsDir, path.basename(prevName));
      if (fs.existsSync(oldAbs)) fs.unlinkSync(oldAbs);
    }

    this.logger.push('INFO', 'PAYMENT', `Gambar Static QRIS asli diunggah (${nextName}).`);
    return this.getPublicSettings();
  }

  removeStaticQris(): PaymentSettingsPublic {
    if (this.state.staticQrisFileName) {
      const abs = resolveSafeSubpath(this.paymentsDir, path.basename(this.state.staticQrisFileName));
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
    this.state.staticQrisFileName = null;
    this.state.staticQrisMimeType = null;
    this.state.staticQrisEnabled = false;
    this.state.staticQrisPayload = '';
    this.state.staticQrisMerchantName = '';
    this.state.staticQrisUpdatedAtMs = Date.now();
    this.state.updatedAtMs = Date.now();
    this.save();
    this.logger.push('WARN', 'PAYMENT', 'Gambar Static QRIS dihapus.');
    return this.getPublicSettings();
  }

  getStaticQrisFile(): { absPath: string; buffer: Buffer; mimeType: string; fileName: string } | null {
    if (!this.state.staticQrisFileName) return null;
    const absPath = resolveSafeSubpath(this.paymentsDir, path.basename(this.state.staticQrisFileName));
    if (!fs.existsSync(absPath)) return null;
    const buffer = fs.readFileSync(absPath);
    if (buffer.length === 0) return null;
    return {
      absPath,
      buffer,
      mimeType: this.state.staticQrisMimeType || 'image/png',
      fileName: this.state.staticQrisFileName,
    };
  }

  async updateDynamicQrisConfig(input: {
    dynamicQrisEnabled?: boolean;
    dynamicProvider?: DynamicQrisProvider;
    dynamicMerchantId?: string;
    dynamicMerchantName?: string;
    dynamicSandboxMode?: boolean;
    dynamicCustomEndpointUrl?: string;
    dynamicExpiryMinutes?: number;
    emvcoPayload?: string;
    serverKey?: string;
    webhookSecret?: string;
    clearSecrets?: boolean;
  }): Promise<PaymentSettingsPublic> {
    const nextEnabled =
      typeof input.dynamicQrisEnabled === 'boolean'
        ? input.dynamicQrisEnabled
        : this.state.dynamicQrisEnabled;
    const nextProvider =
      input.dynamicProvider &&
      ['NONE', 'LOCAL_EMVCO', 'MIDTRANS', 'XENDIT', 'CUSTOM'].includes(input.dynamicProvider)
        ? input.dynamicProvider
        : this.state.dynamicProvider;

    let nextStaticPayload = this.state.staticQrisPayload;
    let nextStaticMerchantName = this.state.staticQrisMerchantName;
    if (typeof input.emvcoPayload === 'string') {
      const cleanPayload = input.emvcoPayload.trim();
      if (!cleanPayload) {
        nextStaticPayload = '';
        nextStaticMerchantName = '';
      } else {
        const validated = validateMerchantEmvCoQrisPayload(cleanPayload);
        if (!validated.valid) {
          throw new Error(validated.reason || 'Payload EMVCo QRIS merchant tidak valid.');
        }
        nextStaticPayload = validated.normalizedPayload;
        nextStaticMerchantName = validated.merchantName;
      }
    }

    if (nextEnabled && nextProvider === 'LOCAL_EMVCO' && !nextStaticPayload) {
      throw new Error(
        'Payload EMVCo Static QRIS merchant wajib diisi untuk mengaktifkan Dynamic QRIS Lokal.'
      );
    }

    this.state.dynamicQrisEnabled = nextEnabled;
    this.state.dynamicProvider = nextProvider;
    this.state.staticQrisPayload = nextStaticPayload;
    this.state.staticQrisMerchantName = nextStaticMerchantName;
    if (!this.state.dynamicMerchantName && nextStaticMerchantName) {
      this.state.dynamicMerchantName = nextStaticMerchantName;
    }
    if (typeof input.dynamicMerchantId === 'string') {
      this.state.dynamicMerchantId = input.dynamicMerchantId.trim().slice(0, 80);
    }
    if (typeof input.dynamicMerchantName === 'string') {
      this.state.dynamicMerchantName = input.dynamicMerchantName.trim().slice(0, 80);
    }
    if (typeof input.dynamicSandboxMode === 'boolean') {
      this.state.dynamicSandboxMode = input.dynamicSandboxMode;
    }
    if (typeof input.dynamicCustomEndpointUrl === 'string') {
      const cleanUrl = input.dynamicCustomEndpointUrl.trim();
      if (cleanUrl) {
        await validateSafeWebhookUrl(cleanUrl);
      }
      this.state.dynamicCustomEndpointUrl = cleanUrl;
    }
    if (typeof input.dynamicExpiryMinutes === 'number' && Number.isFinite(input.dynamicExpiryMinutes)) {
      this.state.dynamicExpiryMinutes = Math.min(1440, Math.max(1, Math.floor(input.dynamicExpiryMinutes)));
    }
    if (input.clearSecrets) {
      this.state.encryptedServerKey = null;
      this.state.maskedServerKey = '';
      this.state.encryptedWebhookSecret = null;
      this.state.maskedWebhookSecret = '';
    } else {
      if (typeof input.serverKey === 'string' && input.serverKey.trim().length > 0) {
        const raw = input.serverKey.trim();
        this.state.encryptedServerKey = this.crypto.encrypt(raw);
        this.state.maskedServerKey = SecretCrypto.maskSecret(raw);
      }
      if (typeof input.webhookSecret === 'string' && input.webhookSecret.trim().length > 0) {
        const raw = input.webhookSecret.trim();
        this.state.encryptedWebhookSecret = this.crypto.encrypt(raw);
        this.state.maskedWebhookSecret = SecretCrypto.maskSecret(raw);
      }
    }

    this.state.updatedAtMs = Date.now();
    this.save();
    this.logger.push(
      'INFO',
      'PAYMENT',
      `Konfigurasi Dynamic QRIS (${this.state.dynamicProvider}) disimpan.`
    );
    return this.getPublicSettings();
  }

  async createDynamicQrisTransaction(params: {
    amount: number;
    orderCode?: string;
    customerName?: string;
  }): Promise<{ transaction: DynamicQrisTransaction; qrImageBuffer: Buffer }> {
    const amount = Math.floor(Number(params.amount));
    if (!Number.isFinite(amount) || amount < 1000 || amount > 100_000_000) {
      throw new Error('Nominal Dynamic QRIS wajib berupa angka bulat minimal Rp 1.000.');
    }

    if (!this.state.dynamicQrisEnabled || this.state.dynamicProvider === 'NONE') {
      throw new Error(
        'Dynamic QRIS belum aktif atau provider belum dipilih. Gunakan #qris tanpa nominal untuk Static QRIS atau aktifkan Dynamic QRIS (Lokal EMVCo / Gateway) di Pengaturan Pembayaran.'
      );
    }

    const txId = generateId('qris');
    const refId = params.orderCode?.trim() || `CUYARA-${Date.now().toString(36).toUpperCase()}`;
    const expiresAtMs = Date.now() + this.state.dynamicExpiryMinutes * 60_000;
    let qrString: string | undefined;
    let qrImageUrl: string | undefined;
    let gatewayTxId = refId;

    if (this.state.dynamicProvider === 'LOCAL_EMVCO') {
      if (!this.state.staticQrisPayload) {
        throw new Error(
          'Payload EMVCo Static QRIS merchant belum tersedia. Unggah Static QRIS atau tempel string payload EMVCo merchant asli di Pengaturan Pembayaran.'
        );
      }
      const built = buildLocalDynamicQrisPayload(this.state.staticQrisPayload, amount);
      qrString = built.dynamicPayload;
    } else {
      const serverKey = this.state.encryptedServerKey
        ? this.crypto.decrypt(this.state.encryptedServerKey)
        : '';
      if (!serverKey) {
        throw new Error(
          `Server Key untuk Dynamic QRIS (${this.state.dynamicProvider}) belum dikonfigurasi.`
        );
      }

      if (this.state.dynamicProvider === 'MIDTRANS') {
      const url = this.state.dynamicSandboxMode
        ? 'https://api.sandbox.midtrans.com/v2/charge'
        : 'https://api.midtrans.com/v2/charge';
      const auth = Buffer.from(`${serverKey}:`).toString('base64');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          payment_type: 'qris',
          transaction_details: {
            order_id: refId,
            gross_amount: amount,
          },
          qris: {
            acquirer: 'gopay',
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json()) as {
        status_code?: string;
        status_message?: string;
        transaction_id?: string;
        qr_string?: string;
        actions?: Array<{ name?: string; url?: string }>;
      };
      if (!res.ok || (json.status_code && !['200', '201'].includes(json.status_code))) {
        throw new Error(`Midtrans QRIS gagal: ${json.status_message || `HTTP ${res.status}`}`);
      }
      gatewayTxId = json.transaction_id || refId;
      qrString = json.qr_string;
      qrImageUrl = json.actions?.find((a) => a.name === 'generate-qr-code')?.url;
    } else if (this.state.dynamicProvider === 'XENDIT') {
      const auth = Buffer.from(`${serverKey}:`).toString('base64');
      const res = await fetch('https://api.xendit.co/qr_codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          reference_id: refId,
          type: 'DYNAMIC',
          currency: 'IDR',
          amount,
          expires_at: new Date(expiresAtMs).toISOString(),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json()) as {
        id?: string;
        qr_string?: string;
        message?: string;
      };
      if (!res.ok || !json.qr_string) {
        throw new Error(`Xendit QRIS gagal: ${json.message || `HTTP ${res.status}`}`);
      }
      gatewayTxId = json.id || refId;
      qrString = json.qr_string;
    } else {
      if (!this.state.dynamicCustomEndpointUrl) {
        throw new Error('URL endpoint Dynamic QRIS Custom belum dikonfigurasi.');
      }
      const safeEndpoint = await validateSafeWebhookUrl(this.state.dynamicCustomEndpointUrl);
      const res = await fetch(safeEndpoint, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverKey}`,
        },
        body: JSON.stringify({
          referenceId: refId,
          orderCode: params.orderCode,
          merchantId: this.state.dynamicMerchantId,
          merchantName: this.state.dynamicMerchantName,
          amount,
          currency: 'IDR',
          expiresAtMs,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status >= 300 && res.status < 400) {
        throw new Error(`Custom QRIS endpoint mengembalikan redirect HTTP ${res.status} yang ditolak.`);
      }
      const json = (await res.json()) as {
        referenceId?: string;
        qrString?: string;
        qr_string?: string;
        qrImageUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(`Custom QRIS endpoint HTTP ${res.status}: ${json.error || 'Gagal membuat QRIS'}`);
      }
      gatewayTxId = json.referenceId || refId;
      qrString = json.qrString || json.qr_string;
      qrImageUrl = json.qrImageUrl;
    }
    }

    let qrImageBuffer: Buffer;
    if (qrString && qrString.trim().length > 0) {
      qrImageBuffer = await QRCode.toBuffer(qrString.trim(), {
        type: 'png',
        width: 560,
        margin: 2,
        errorCorrectionLevel: 'M',
      });
    } else if (qrImageUrl) {
      let currentUrl = await validateSafeWebhookUrl(qrImageUrl);
      let imgRes: Response | null = null;
      for (let hops = 0; hops < 3; hops += 1) {
        const resAttempt = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(10_000),
        });
        if (resAttempt.status >= 300 && resAttempt.status < 400) {
          const loc = resAttempt.headers.get('location');
          if (!loc) {
            throw new Error(`Redirect gambar QRIS tanpa location (${resAttempt.status}).`);
          }
          currentUrl = await validateSafeWebhookUrl(new URL(loc, currentUrl).toString());
          continue;
        }
        imgRes = resAttempt;
        break;
      }
      if (!imgRes) {
        throw new Error('Terlalu banyak redirect saat mengunduh gambar QRIS.');
      }
      if (!imgRes.ok) {
        throw new Error(`Gagal mengunduh gambar QRIS dari gateway (HTTP ${imgRes.status}).`);
      }
      const declaredLen = Number(imgRes.headers.get('content-length') || 0);
      if (Number.isFinite(declaredLen) && declaredLen > 10 * 1024 * 1024) {
        throw new Error('Ukuran gambar QRIS dari gateway melebihi batas 10 MB.');
      }
      qrImageBuffer = Buffer.from(await imgRes.arrayBuffer());
      if (qrImageBuffer.length > 10 * 1024 * 1024) {
        throw new Error('Ukuran gambar QRIS dari gateway melebihi batas 10 MB.');
      }
    } else {
      throw new Error('Gateway Dynamic QRIS tidak mengembalikan qr_string maupun qrImageUrl.');
    }

    const tx: DynamicQrisTransaction = {
      id: txId,
      orderCode: params.orderCode,
      provider: this.state.dynamicProvider,
      referenceId: gatewayTxId,
      amount,
      status: 'PENDING',
      qrString,
      qrImageUrl,
      expiresAtMs,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
    this.state.transactions = [tx, ...this.state.transactions].slice(0, 300);
    this.save();
    this.logger.push(
      'SUCCESS',
      'PAYMENT',
      `Dynamic QRIS (${tx.provider}) dibuat untuk ${formatRupiah(amount)} (ref=${gatewayTxId}).`
    );
    return { transaction: tx, qrImageBuffer };
  }

  handleWebhookCallback(params: {
    headers: Record<string, string | string[] | undefined>;
    body: Record<string, unknown>;
  }): { ok: boolean; updatedTransactionId?: string; orderUpdated?: boolean; orderCode?: string; amount?: number; status: string } {
    const body = params.body ?? {};
    const provider = this.state.dynamicProvider;
    const webhookSecret = this.state.encryptedWebhookSecret
      ? this.crypto.decrypt(this.state.encryptedWebhookSecret)
      : '';
    const serverKey = this.state.encryptedServerKey
      ? this.crypto.decrypt(this.state.encryptedServerKey)
      : '';

    const getHeader = (name: string): string => {
      const val = params.headers[name.toLowerCase()];
      return Array.isArray(val) ? val[0] ?? '' : val ?? '';
    };

    if (provider === 'MIDTRANS') {
      if (!serverKey && !webhookSecret) {
        throw new Error('Webhook ditolak: Server Key / Webhook Secret Midtrans belum dikonfigurasi.');
      }
      if (serverKey) {
        const orderId = String(body.order_id ?? '');
        const statusCode = String(body.status_code ?? '');
        const grossAmount = String(body.gross_amount ?? '');
        const signatureKey = String(body.signature_key ?? '').trim().toLowerCase();
        if (!signatureKey) {
          throw new Error('Webhook Midtrans ditolak: signature_key wajib disertakan.');
        }
        const expected = crypto
          .createHash('sha512')
          .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
          .digest('hex')
          .toLowerCase();
        if (
          expected.length !== signatureKey.length ||
          !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureKey))
        ) {
          throw new Error('Signature webhook Midtrans tidak valid.');
        }
      } else {
        const tokenHeader = getHeader('x-callback-token') || getHeader('x-cuyara-signature');
        if (
          !tokenHeader ||
          tokenHeader.length !== webhookSecret.length ||
          !crypto.timingSafeEqual(Buffer.from(tokenHeader), Buffer.from(webhookSecret))
        ) {
          throw new Error('Token webhook pembayaran tidak valid.');
        }
      }
    } else {
      if (!webhookSecret) {
        throw new Error('Webhook ditolak: Webhook Secret belum dikonfigurasi.');
      }
      const tokenHeader = getHeader('x-callback-token') || getHeader('x-cuyara-signature');
      if (
        !tokenHeader ||
        tokenHeader.length !== webhookSecret.length ||
        !crypto.timingSafeEqual(Buffer.from(tokenHeader), Buffer.from(webhookSecret))
      ) {
        throw new Error('Token webhook pembayaran tidak valid.');
      }
    }

    const refCandidate = String(
      body.referenceId ?? body.reference_id ?? body.order_id ?? body.external_id ?? ''
    ).trim();
    const rawStatus = String(
      body.transaction_status ?? body.status ?? body.paymentStatus ?? ''
    ).toUpperCase();

    const mappedStatus: DynamicQrisTransaction['status'] =
      rawStatus === 'SETTLEMENT' ||
      rawStatus === 'PAID' ||
      rawStatus === 'SUCCEEDED' ||
      rawStatus === 'COMPLETED' ||
      rawStatus === 'CAPTURE'
        ? 'PAID'
        : rawStatus === 'EXPIRE' || rawStatus === 'EXPIRED'
        ? 'EXPIRED'
        : rawStatus === 'CANCEL' || rawStatus === 'DENY' || rawStatus === 'FAILED'
        ? 'FAILED'
        : 'PENDING';

    const tx = this.state.transactions.find(
      (t) => t.referenceId === refCandidate || t.orderCode === refCandidate || t.id === refCandidate
    );
    const payloadAmountRaw = body.gross_amount ?? body.amount;
    const payloadAmount = payloadAmountRaw != null ? Number(payloadAmountRaw) : NaN;
    if (
      tx &&
      mappedStatus === 'PAID' &&
      Number.isFinite(payloadAmount) &&
      payloadAmount > 0 &&
      payloadAmount < tx.amount
    ) {
      throw new Error(
        `Webhook pembayaran ditolak: nominal (${payloadAmount}) kurang dari tagihan (${tx.amount}).`
      );
    }

    let orderUpdated = false;
    if (tx) {
      tx.status = mappedStatus;
      tx.updatedAtMs = Date.now();
      this.save();
    }
    const orderRef = tx?.orderCode || refCandidate;
    if (mappedStatus === 'PAID' && refCandidate && this.onOrderPaid) {
      orderUpdated = this.onOrderPaid(orderRef, refCandidate);
    }

    this.logger.push(
      mappedStatus === 'PAID'
        ? 'SUCCESS'
        : mappedStatus === 'FAILED' || mappedStatus === 'EXPIRED'
        ? 'WARN'
        : 'INFO',
      'PAYMENT',
      `Webhook pembayaran diterima (ref=${refCandidate || '-'}, status=${mappedStatus}, orderUpdated=${String(
        orderUpdated
      )}).`
    );

    return {
      ok: true,
      updatedTransactionId: tx?.id,
      orderUpdated,
      orderCode: orderRef || undefined,
      amount: tx?.amount ?? (Number.isFinite(payloadAmount) ? payloadAmount : undefined),
      status: mappedStatus,
    };
  }

  confirmManualPaymentTransaction(
    txId: string,
    status: 'PAID' | 'FAILED' | 'EXPIRED'
  ): { transaction: DynamicQrisTransaction; orderUpdated: boolean } {
    const tx = this.state.transactions.find((t) => t.id === txId || t.referenceId === txId);
    if (!tx) {
      throw new Error('Transaksi QRIS tidak ditemukan.');
    }
    tx.status = status;
    tx.updatedAtMs = Date.now();
    this.save();

    let orderUpdated = false;
    const orderRef = tx.orderCode || tx.referenceId;
    if (status === 'PAID' && orderRef && this.onOrderPaid) {
      orderUpdated = this.onOrderPaid(orderRef, tx.referenceId);
    }

    this.logger.push(
      status === 'PAID' ? 'SUCCESS' : 'WARN',
      'PAYMENT',
      `Konfirmasi manual Owner untuk transaksi QRIS ${tx.referenceId}: status=${status}, orderUpdated=${String(
        orderUpdated
      )}.`
    );
    return { transaction: { ...tx }, orderUpdated };
  }

  buildManualPaymentSummaryText(): string {
    const enabledBanks = this.state.bankAccounts.filter((b) => b.enabled);
    const enabledWallets = this.state.ewallets.filter((e) => e.enabled);
    const lines: string[] = [];
    if (enabledBanks.length > 0) {
      lines.push('*Transfer Bank:*');
      for (const b of enabledBanks) {
        lines.push(`• ${b.bankName}: \`${b.accountNumber}\` (${b.accountHolder || '-'})`);
      }
    }
    if (enabledWallets.length > 0) {
      lines.push('*E-Wallet:*');
      for (const e of enabledWallets) {
        lines.push(`• ${e.provider}: \`${e.number}\` (${e.holder || '-'})`);
      }
    }
    if (this.state.paymentNote) {
      lines.push(`\nCatatan: ${this.state.paymentNote}`);
    }
    return lines.join('\n');
  }

  async handleWhatsAppQrisCommand(
    sock: WASocket,
    msg: WAMessage,
    argsText: string,
    prefix: string,
    botId: string,
    rememberSentId: (id: string | undefined | null) => void,
    onSent: () => void
  ): Promise<boolean> {
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid) return false;

    if (!this.isBotAllowed(botId)) {
      const sent = await sock.sendMessage(
        remoteJid,
        { text: 'Pembayaran QRIS tidak diaktifkan untuk sesi bot ini.' },
        { quoted: msg }
      );
      rememberSentId(sent?.key?.id);
      onSent();
      this.logger.push('WARN', 'PAYMENT', `[bot:${botId}] Perintah ${prefix}qris ditolak karena scope bot nonaktif.`);
      return true;
    }

    const args = argsText.trim();
    if (!args) {
      // Static QRIS flow
      const staticFile = this.getStaticQrisFile();
      const summary = this.buildManualPaymentSummaryText();
      try {
        if (this.state.staticQrisEnabled && staticFile) {
          const caption = [
            '*PEMBAYARAN QRIS STATIS*',
            'Silakan scan gambar QRIS di atas dan masukkan nominal secara manual.',
            summary ? `\n${summary}` : '',
            `\nCUYARA Payment`,
          ]
            .filter(Boolean)
            .join('\n');
          const sent = await withScopedBaileysTempWorkspace(
            { feature: 'qris-static-upload', botId },
            async () =>
              await sock.sendMessage(
                remoteJid,
                {
                  image: staticFile.buffer,
                  mimetype: staticFile.mimeType,
                  caption,
                },
                { quoted: msg }
              )
          );
          rememberSentId(sent?.key?.id);
          this.logger.push('SUCCESS', 'PAYMENT', `[bot:${botId}] QRIS Statis terkirim ke WhatsApp.`);
        } else {
          const text = [
            '*INFO PEMBAYARAN*',
            staticFile
              ? 'Static QRIS saat ini sedang dinonaktifkan.'
              : 'Static QRIS belum diunggah di Pengaturan Pembayaran.',
            summary || 'Belum ada rekening bank atau e-wallet aktif.',
            `\nUntuk QR Maker biasa gunakan \`${prefix}qr <teks/url>\`.`,
          ]
            .filter(Boolean)
            .join('\n\n');
          const sent = await sock.sendMessage(remoteJid, { text }, { quoted: msg });
          rememberSentId(sent?.key?.id);
          this.logger.push('INFO', 'PAYMENT', `[bot:${botId}] Info pembayaran manual terkirim (${prefix}qris).`);
        }
        onSent();
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        this.logger.push('ERROR', 'PAYMENT', `[bot:${botId}] Gagal mengirim ${prefix}qris: ${reason}`);
      }
      return true;
    }

    // Dynamic QRIS flow: #qris <nominal> [orderCode]
    const tokens = args.split(/\s+/).filter(Boolean);
    const numericRaw = tokens[0].replace(/[^0-9]/g, '');
    const amount = Number(numericRaw);
    const orderCode = tokens[1] ? tokens[1].toUpperCase() : undefined;

    if (!numericRaw || !Number.isFinite(amount) || amount < 1000) {
      const sent = await sock.sendMessage(
        remoteJid,
        {
          text: `Format Dynamic QRIS: \`${prefix}qris <nominal>\` (minimal 1000), contoh \`${prefix}qris 25000\`. Gunakan \`${prefix}qris\` tanpa nominal untuk QRIS Statis.`,
        },
        { quoted: msg }
      );
      rememberSentId(sent?.key?.id);
      onSent();
      return true;
    }

    try {
      const created = await this.createDynamicQrisTransaction({
        amount,
        orderCode,
        customerName: (msg.pushName ?? '').trim() || 'Pelanggan WA',
      });
      const isLocalEmvco = created.transaction.provider === 'LOCAL_EMVCO';
      const merchantLabel = this.state.staticQrisMerchantName || this.state.dynamicMerchantName;
      const caption = [
        isLocalEmvco ? '*DYNAMIC QRIS LOKAL (EMVCo)*' : '*DYNAMIC QRIS PAYMENT*',
        merchantLabel ? `Merchant: ${merchantLabel}` : '',
        `Nominal: *${formatRupiah(created.transaction.amount)}*`,
        created.transaction.orderCode ? `Pesanan: ${created.transaction.orderCode}` : '',
        `Referensi: ${created.transaction.referenceId}`,
        `Mode: ${created.transaction.provider}`,
        `Berlaku s/d: ${formatIndonesianDateTimeWithZone(created.transaction.expiresAtMs)}`,
        isLocalEmvco
          ? 'ℹ️ Catatan: QRIS lokal tidak memverifikasi transfer otomatis; kirim bukti transfer ke admin untuk konfirmasi manual.'
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      const sent = await withScopedBaileysTempWorkspace(
        { feature: 'qris-dynamic-upload', botId },
        async () =>
          await sock.sendMessage(
            remoteJid,
            {
              image: created.qrImageBuffer,
              mimetype: 'image/png',
              caption,
            },
            { quoted: msg }
          )
      );
      rememberSentId(sent?.key?.id);
      this.logger.push(
        'SUCCESS',
        'PAYMENT',
        `[bot:${botId}] Dynamic QRIS ${formatRupiah(created.transaction.amount)} (${created.transaction.referenceId}) terkirim ke WhatsApp.`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Gagal membuat Dynamic QRIS';
      this.logger.push('ERROR', 'PAYMENT', `[bot:${botId}] Gagal Dynamic QRIS: ${reason}`);
      const sent = await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ Dynamic QRIS tidak dapat dibuat untuk ${formatRupiah(amount)}:\n${reason}`,
        },
        { quoted: msg }
      );
      rememberSentId(sent?.key?.id);
    }
    onSent();
    return true;
  }
}
