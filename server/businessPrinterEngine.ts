import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { BusinessStoreEngine } from './businessStoreEngine.ts';
import { formatRupiah } from './businessStoreEngine.ts';
import type {
  BusinessOrder,
  BusinessRole,
  BusinessStore,
  InvoiceRenderPayload,
  PrintJobKind,
  PrintJobRecord,
  PrinterConnectionType,
  PrinterPaperSize,
  PrinterProfile,
  PrinterTemplateConfig,
} from './businessTypes.ts';
import type { StructuredBotLogger } from './logger.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';

export const DEFAULT_PRINTER_TEMPLATE: PrinterTemplateConfig = {
  paperSize: '58MM',
  customColumns: 32,
  showLogoText: true,
  headerTitle: '',
  headerSubtitle: '',
  footerText: '',
  showOrderQr: true,
  showCashierName: true,
  showCustomerInfo: true,
  autoCut: true,
  openCashDrawer: false,
  feedLinesAfter: 3,
  marginCols: 0,
};

function genPrinterId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function resolvePaperColumns(template: PrinterTemplateConfig): number {
  const margin = Math.max(0, Math.min(4, Math.floor(Number(template.marginCols || 0))));
  let raw = 32;
  if (template.paperSize === '80MM') raw = 48;
  else if (template.paperSize === 'A4') raw = 64;
  else if (template.paperSize === 'CUSTOM') {
    raw = Math.max(20, Math.min(64, Math.floor(Number(template.customColumns ?? 40))));
  }
  return Math.max(20, raw - margin * 2);
}

export function sanitizeEscPosText(raw: string): string {
  return String(raw ?? '')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/×/g, 'x')
    .replace(/•/g, '*')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e\n]/g, '?');
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function padTwoCol(left: string, right: string, width: number): string {
  const cleanL = sanitizeEscPosText(left);
  const cleanR = sanitizeEscPosText(right);
  if (cleanL.length + cleanR.length + 1 <= width) {
    return cleanL + ' '.repeat(width - cleanL.length - cleanR.length) + cleanR;
  }
  const minRightBudget = Math.min(cleanR.length, Math.max(8, Math.floor(width * 0.55)));
  const maxLeft = Math.max(3, width - minRightBudget - 1);
  const truncatedL =
    cleanL.length > maxLeft
      ? maxLeft >= 2
        ? `${cleanL.slice(0, maxLeft - 1)}.`
        : cleanL.slice(0, maxLeft)
      : cleanL;
  const maxRight = Math.max(4, width - truncatedL.length - 1);
  const truncatedR =
    cleanR.length > maxRight
      ? maxRight >= 3
        ? `${cleanR.slice(0, maxRight - 2)}..`
        : cleanR.slice(0, maxRight)
      : cleanR;
  const gap = Math.max(1, width - truncatedL.length - truncatedR.length);
  return `${truncatedL}${' '.repeat(gap)}${truncatedR}`;
}

function wrapTextCols(text: string, width: number): string[] {
  const clean = sanitizeEscPosText(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const out: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w.slice(0, width);
    } else if (current.length + 1 + w.length <= width) {
      current += ` ${w}`;
    } else {
      out.push(current);
      current = w.slice(0, width);
    }
  }
  if (current) out.push(current);
  return out;
}

function centerTextCols(text: string, width: number): string {
  const clean = sanitizeEscPosText(text).trim().slice(0, width);
  const pad = Math.max(0, Math.floor((width - clean.length) / 2));
  return `${' '.repeat(pad)}${clean}`;
}

function buildEscPosQrBytes(payload: string): Buffer {
  const clean = Buffer.from(sanitizeEscPosText(payload).slice(0, 220), 'ascii');
  if (clean.length === 0) return Buffer.alloc(0);
  const storeLen = clean.length + 3;
  const pL = storeLen & 0xff;
  const pH = (storeLen >> 8) & 0xff;
  return Buffer.concat([
    // Center QR
    Buffer.from([0x1b, 0x61, 0x01]),
    // Select QR model 2
    Buffer.from([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]),
    // Module size = 5
    Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05]),
    // Error correction level M (49)
    Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]),
    // Store QR payload
    Buffer.from([0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]),
    clean,
    // Print QR
    Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]),
    Buffer.from([0x0a, 0x1b, 0x61, 0x00]),
  ]);
}

function isDisallowedMetadataOrPrivateRiskIp(ip: string): boolean {
  const lower = ip.toLowerCase().trim();
  if (!lower) return true;
  if (lower === '0.0.0.0' || lower === '::') return true;
  // Block link-local / cloud metadata (e.g., 169.254.169.254)
  if (lower.startsWith('169.254.')) return true;
  if (lower.startsWith('fe80:') || lower.startsWith('::ffff:169.254.')) return true;
  // Block CGNAT Alibaba/carrier metadata 100.100.100.200
  if (lower === '100.100.100.200') return true;
  return false;
}

export function validatePrinterTcpInputSync(
  hostRaw: string,
  portRaw: number | undefined
): { host: string; port: number } {
  const host = String(hostRaw ?? '').trim();
  if (!host || host.length > 180 || /[\s/@\\]/.test(host)) {
    throw new Error('Alamat IP / host printer TCP tidak valid.');
  }
  const lowerHost = host.toLowerCase();
  if (
    lowerHost === 'metadata.google.internal' ||
    lowerHost === 'metadata' ||
    isDisallowedMetadataOrPrivateRiskIp(lowerHost)
  ) {
    throw new Error(`Target TCP printer "${host}" diblokir oleh kebijakan keamanan.`);
  }

  const port = Math.floor(Number(portRaw ?? 9100));
  const allowedWellKnown = new Set([515, 631, 9100, 9101, 9102]);
  if (!Number.isFinite(port) || port < 1 || port > 65535 || (port < 1024 && !allowedWellKnown.has(port))) {
    throw new Error(`Port TCP ${port} diblokir / tidak diizinkan. Gunakan port printer (9100/9101/9102/515/631) atau >= 1024.`);
  }
  return { host, port };
}

export async function validateSafePrinterTcpTarget(
  hostRaw: string,
  portRaw: number
): Promise<{ host: string; port: number }> {
  const { host, port } = validatePrinterTcpInputSync(hostRaw, portRaw);

  if (net.isIP(host) === 0) {
    try {
      const resolved = await dns.lookup(host);
      if (isDisallowedMetadataOrPrivateRiskIp(resolved.address)) {
        throw new Error(`Host "${host}" meresolusi ke IP yang diblokir (${resolved.address}).`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('diblokir')) {
        throw err;
      }
      // Allow DNS errors to surface on actual socket connect cleanly
    }
  }
  return { host, port };
}

export async function sendRawTcpBuffer(
  host: string,
  port: number,
  payload: Buffer,
  timeoutMs = 4500
): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {
        // Ignore cleanup failure
      }
      resolve({ ok, latencyMs: Math.max(1, Date.now() - start), error });
    };

    const socket = net.createConnection({ host, port });
    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      if (payload.length === 0) {
        socket.end(() => finish(true));
        return;
      }
      socket.write(payload, (writeErr) => {
        if (writeErr) {
          finish(false, writeErr.message);
          return;
        }
        socket.end(() => finish(true));
      });
    });

    socket.once('timeout', () => {
      finish(false, `Koneksi TCP ke ${host}:${port} timeout (${timeoutMs} ms).`);
    });

    socket.once('error', (err) => {
      finish(false, `Koneksi TCP ke ${host}:${port} gagal: ${err.message}`);
    });
  });
}

export class BusinessPrinterEngine {
  private readonly engine: BusinessStoreEngine;
  private readonly logger: StructuredBotLogger;
  private readonly telemetryBus?: CoreTelemetryBus;

  constructor(
    engine: BusinessStoreEngine,
    logger: StructuredBotLogger,
    telemetryBus?: CoreTelemetryBus
  ) {
    this.engine = engine;
    this.logger = logger;
    this.telemetryBus = telemetryBus;
  }

  private emitTelemetry(
    eventType: string,
    message: string,
    options?: {
      severity?: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
      outcome?: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'INFO';
      metadata?: Record<string, unknown>;
    }
  ): void {
    try {
      this.telemetryBus?.emit({
        source: 'BUSINESS',
        category: 'THERMAL_PRINTER',
        eventType,
        severity: options?.severity ?? 'INFO',
        outcome: options?.outcome ?? 'INFO',
        message,
        metadata: options?.metadata,
      });
    } catch {
      // Non-fatal
    }
  }

  private normalizeTemplate(
    raw?: Partial<PrinterTemplateConfig>,
    existing?: PrinterTemplateConfig
  ): PrinterTemplateConfig {
    const base = existing ?? DEFAULT_PRINTER_TEMPLATE;
    const rawPaper = String(raw?.paperSize ?? base.paperSize).toUpperCase();
    const paperSize: PrinterPaperSize =
      rawPaper === '80MM' || rawPaper === 'A4' || rawPaper === 'CUSTOM' ? rawPaper : '58MM';
    return {
      paperSize,
      customColumns: Math.max(
        20,
        Math.min(64, Math.floor(Number(raw?.customColumns ?? base.customColumns ?? 32)))
      ),
      showLogoText:
        typeof raw?.showLogoText === 'boolean' ? raw.showLogoText : base.showLogoText,
      headerTitle:
        typeof raw?.headerTitle === 'string'
          ? raw.headerTitle.trim().slice(0, 80)
          : base.headerTitle ?? '',
      headerSubtitle:
        typeof raw?.headerSubtitle === 'string'
          ? raw.headerSubtitle.trim().slice(0, 120)
          : base.headerSubtitle ?? '',
      footerText:
        typeof raw?.footerText === 'string'
          ? raw.footerText.trim().slice(0, 200)
          : base.footerText ?? '',
      showOrderQr:
        typeof raw?.showOrderQr === 'boolean' ? raw.showOrderQr : base.showOrderQr,
      showCashierName:
        typeof raw?.showCashierName === 'boolean' ? raw.showCashierName : base.showCashierName,
      showCustomerInfo:
        typeof raw?.showCustomerInfo === 'boolean' ? raw.showCustomerInfo : base.showCustomerInfo,
      autoCut: typeof raw?.autoCut === 'boolean' ? raw.autoCut : base.autoCut,
      openCashDrawer:
        typeof raw?.openCashDrawer === 'boolean' ? raw.openCashDrawer : base.openCashDrawer,
      feedLinesAfter: Math.max(
        0,
        Math.min(8, Math.floor(Number(raw?.feedLinesAfter ?? base.feedLinesAfter ?? 3)))
      ),
      marginCols: Math.max(
        0,
        Math.min(4, Math.floor(Number(raw?.marginCols ?? base.marginCols ?? 0)))
      ),
    };
  }

  listPrinters(storeId: string | undefined, role: BusinessRole): PrinterProfile[] {
    this.engine.requirePermission(role, 'printer:read');
    const store = storeId ? this.engine.getStoreById(storeId) : this.engine.getActiveStore();
    return this.engine.listPrinters(store.id);
  }

  listPrintJobs(storeId: string | undefined, role: BusinessRole, limit = 80): PrintJobRecord[] {
    this.engine.requirePermission(role, 'printer:read');
    const store = storeId ? this.engine.getStoreById(storeId) : this.engine.getActiveStore();
    return this.engine.listPrintJobs(store.id, limit);
  }

  upsertPrinter(
    input: {
      id?: string;
      storeId?: string;
      name: string;
      connectionType: PrinterConnectionType;
      bluetoothAddress?: string;
      bluetoothName?: string;
      tcpHost?: string;
      tcpPort?: number;
      isDefault?: boolean;
      enabled?: boolean;
      template?: Partial<PrinterTemplateConfig>;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): PrinterProfile {
    this.engine.requirePermission(role, 'printer:manage');
    const store = input.storeId ? this.engine.getStoreById(input.storeId) : this.engine.getActiveStore();
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama printer wajib diisi.');

    const existing = input.id ? this.engine.getPrinterById(input.id, store.id) : null;
    const rawConn = String(input.connectionType ?? existing?.connectionType ?? 'BLUETOOTH_SPP').toUpperCase();
    const connectionType: PrinterConnectionType =
      rawConn === 'TCP_LAN' || rawConn === 'SYSTEM_PDF' ? rawConn : 'BLUETOOTH_SPP';

    const bluetoothAddress =
      typeof input.bluetoothAddress === 'string'
        ? input.bluetoothAddress.trim().toUpperCase().slice(0, 64)
        : existing?.bluetoothAddress;
    const bluetoothName =
      typeof input.bluetoothName === 'string'
        ? input.bluetoothName.trim().slice(0, 80)
        : existing?.bluetoothName;
    const tcpHost =
      typeof input.tcpHost === 'string'
        ? input.tcpHost.trim().slice(0, 180)
        : existing?.tcpHost;
    const tcpPort =
      input.tcpPort !== undefined
        ? Math.max(1, Math.min(65535, Math.floor(Number(input.tcpPort))))
        : existing?.tcpPort ?? 9100;

    if (connectionType === 'BLUETOOTH_SPP' && !bluetoothAddress) {
      throw new Error('Alamat MAC Bluetooth printer wajib diisi untuk tipe Bluetooth SPP.');
    }
    if (connectionType === 'TCP_LAN') {
      if (!tcpHost) {
        throw new Error('IP/Host printer jaringan wajib diisi untuk tipe TCP LAN.');
      }
      validatePrinterTcpInputSync(tcpHost, tcpPort);
    }

    const existingList = this.engine.listPrinters(store.id);
    const shouldBeDefault =
      typeof input.isDefault === 'boolean'
        ? input.isDefault
        : existing?.isDefault ?? existingList.length === 0;

    const now = Date.now();
    const profile: PrinterProfile = {
      id: existing?.id || genPrinterId('prt'),
      storeId: store.id,
      name: name.slice(0, 80),
      connectionType,
      bluetoothAddress,
      bluetoothName,
      tcpHost,
      tcpPort,
      isDefault: shouldBeDefault,
      enabled: typeof input.enabled === 'boolean' ? input.enabled : existing?.enabled ?? true,
      status: existing?.status ?? 'UNKNOWN',
      lastError: existing?.lastError,
      lastTestedAtMs: existing?.lastTestedAtMs ?? null,
      template: this.normalizeTemplate(input.template, existing?.template),
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    const saved = this.engine.savePrinterProfile(
      profile,
      actor,
      role,
      existing ? 'PRINTER_UPDATED' : 'PRINTER_CREATED'
    );
    this.emitTelemetry('PRINTER_PROFILE_SAVED', `Printer "${saved.name}" (${saved.connectionType}) disimpan.`, {
      outcome: 'SUCCESS',
      metadata: { storeId: store.id, printerId: saved.id, connectionType: saved.connectionType },
    });
    return saved;
  }

  deletePrinter(printerId: string, storeId: string | undefined, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    const store = storeId ? this.engine.getStoreById(storeId) : this.engine.getActiveStore();
    this.engine.deletePrinterProfile(printerId, store.id, actor, role);
  }

  async testConnection(
    printerId: string,
    storeId: string | undefined,
    role: BusinessRole = 'MANAGER'
  ): Promise<{ ok: boolean; printer: PrinterProfile; latencyMs?: number; message: string; requiresNativeBridge?: boolean }> {
    this.engine.requirePermission(role, 'printer:read');
    const store = storeId ? this.engine.getStoreById(storeId) : this.engine.getActiveStore();
    const printer = this.engine.getPrinterById(printerId, store.id);
    if (!printer) throw new Error(`Printer "${printerId}" tidak ditemukan.`);

    const now = Date.now();
    if (printer.connectionType === 'SYSTEM_PDF') {
      const updated =
        this.engine.updatePrinterRuntimeStatus(printer.id, {
          status: 'ONLINE',
          lastError: undefined,
          lastTestedAtMs: now,
        }) ?? printer;
      return {
        ok: true,
        printer: updated,
        message: 'Profil cetak PDF / System Print siap digunakan.',
      };
    }

    if (printer.connectionType === 'BLUETOOTH_SPP') {
      return {
        ok: true,
        printer,
        requiresNativeBridge: true,
        message: `Profil Bluetooth SPP (${printer.bluetoothAddress}) siap diuji melalui bridge Android native.`,
      };
    }

    // TCP_LAN real socket connect test (writes empty probe only)
    const { host, port } = await validateSafePrinterTcpTarget(printer.tcpHost || '', printer.tcpPort || 9100);
    const probe = await sendRawTcpBuffer(host, port, Buffer.alloc(0), 4000);
    const updated =
      this.engine.updatePrinterRuntimeStatus(printer.id, {
        status: probe.ok ? 'ONLINE' : 'ERROR',
        lastError: probe.ok ? undefined : probe.error,
        lastTestedAtMs: now,
      }) ?? printer;

    this.emitTelemetry(
      probe.ok ? 'PRINTER_CONNECTION_OK' : 'PRINTER_CONNECTION_FAILED',
      probe.ok
        ? `Printer TCP ${printer.name} (${host}:${port}) online (${probe.latencyMs}ms).`
        : `Printer TCP ${printer.name} (${host}:${port}) gagal: ${probe.error}`,
      {
        severity: probe.ok ? 'INFO' : 'WARN',
        outcome: probe.ok ? 'SUCCESS' : 'FAILED',
        metadata: { printerId: printer.id, host, port, latencyMs: probe.latencyMs },
      }
    );

    return {
      ok: probe.ok,
      printer: updated,
      latencyMs: probe.latencyMs,
      message: probe.ok
        ? `Koneksi TCP berhasil ke ${host}:${port} (${probe.latencyMs} ms).`
        : probe.error || `Gagal terhubung ke ${host}:${port}.`,
    };
  }

  private resolveTemplateForPreview(
    store: BusinessStore,
    opts?: { printerId?: string; templateOverride?: Partial<PrinterTemplateConfig>; paperSize?: PrinterPaperSize }
  ): { printer: PrinterProfile | null; template: PrinterTemplateConfig } {
    const printers = this.engine.listPrinters(store.id);
    const printer = opts?.printerId
      ? this.engine.getPrinterById(opts.printerId, store.id)
      : printers.find((p) => p.isDefault && p.enabled) ?? printers[0] ?? null;
    const baseTemplate = printer?.template ?? DEFAULT_PRINTER_TEMPLATE;
    const template = this.normalizeTemplate(
      {
        ...(opts?.templateOverride ?? {}),
        ...(opts?.paperSize ? { paperSize: opts.paperSize } : {}),
      },
      baseTemplate
    );
    return { printer, template };
  }

  buildThermalPayload(params: {
    store: BusinessStore;
    order: BusinessOrder;
    template: PrinterTemplateConfig;
    isReprint: boolean;
    cashierLabel?: string;
  }): { receiptText: string; escposBuffer: Buffer; columns: number; qrPayload: string } {
    const { store, order, template, isReprint, cashierLabel } = params;
    const cols = resolvePaperColumns(template);
    const marginPrefix = template.marginCols > 0 ? ' '.repeat(template.marginCols) : '';
    const sepEq = '='.repeat(cols);
    const sepDash = '-'.repeat(cols);

    const headerTitle = (template.headerTitle || store.name || 'CUYARA STORE').toUpperCase();
    const headerSub = template.headerSubtitle || store.tagline || '';
    const footerText = template.footerText || store.settings.receiptFooter || 'Terima kasih atas kunjungan Anda!';
    const qrPayload = `${order.orderCode}|${store.code}|${order.totalAmount}|${order.paymentStatus}`;

    const textLines: string[] = [];
    const chunks: Buffer[] = [Buffer.from([0x1b, 0x40])]; // ESC @ Init

    const pushEscText = (line: string, opts?: { center?: boolean; bold?: boolean; double?: boolean }) => {
      const clean = sanitizeEscPosText(line);
      textLines.push(opts?.center ? centerTextCols(clean, cols) : `${marginPrefix}${clean}`);
      if (opts?.center) chunks.push(Buffer.from([0x1b, 0x61, 0x01]));
      else chunks.push(Buffer.from([0x1b, 0x61, 0x00]));
      if (opts?.bold) chunks.push(Buffer.from([0x1b, 0x45, 0x01]));
      if (opts?.double) chunks.push(Buffer.from([0x1d, 0x21, 0x11]));
      chunks.push(Buffer.from(`${opts?.center ? clean : `${marginPrefix}${clean}`}\n`, 'ascii'));
      if (opts?.double) chunks.push(Buffer.from([0x1d, 0x21, 0x00]));
      if (opts?.bold) chunks.push(Buffer.from([0x1b, 0x45, 0x00]));
      if (opts?.center) chunks.push(Buffer.from([0x1b, 0x61, 0x00]));
    };

    if (isReprint) {
      for (const line of wrapTextCols('[REPRINT / CETAK ULANG]', cols)) {
        pushEscText(line, { center: true, bold: true });
      }
    }
    if (template.showLogoText) {
      const logoCols = Math.max(10, Math.floor(cols / 2));
      for (const line of wrapTextCols(headerTitle, logoCols)) {
        pushEscText(line, { center: true, bold: true, double: true });
      }
    }
    if (headerSub) {
      for (const line of wrapTextCols(headerSub, cols)) {
        pushEscText(line, { center: true });
      }
    }
    if (store.address) {
      for (const line of wrapTextCols(store.address, cols)) {
        pushEscText(line, { center: true });
      }
    }
    if (store.phoneNumber) {
      for (const line of wrapTextCols(`WA/Telp: ${store.phoneNumber}`, cols)) {
        pushEscText(line, { center: true });
      }
    }
    pushEscText(sepEq);

    pushEscText(padTwoCol('No Order', order.orderCode, cols), { bold: true });
    pushEscText(padTwoCol('Tanggal', new Date(order.createdAtMs).toLocaleString('id-ID'), cols));
    pushEscText(padTwoCol('Kanal', order.channel, cols));
    if (template.showCashierName) {
      pushEscText(padTwoCol('Kasir', cashierLabel || order.history[order.history.length - 1]?.actor || 'POS', cols));
    }
    if (template.showCustomerInfo) {
      pushEscText(padTwoCol('Pelanggan', order.customerName || 'Umum', cols));
      if (order.customerPhone) {
        pushEscText(padTwoCol('Telp', order.customerPhone, cols));
      }
    }
    pushEscText(sepDash);

    for (const item of order.items) {
      const itemTitle = `${item.name}${item.variantName ? ` (${item.variantName})` : ''}`;
      for (const line of wrapTextCols(itemTitle, cols)) {
        pushEscText(line, { bold: true });
      }
      const left = `  ${item.qty} x ${formatRupiah(item.unitPrice)}`;
      const right = formatRupiah(item.lineTotal);
      pushEscText(padTwoCol(left, right, cols));
      if (item.discountAmount > 0) {
        pushEscText(padTwoCol('  Diskon Item', `-${formatRupiah(item.discountAmount)}`, cols));
      }
    }

    pushEscText(sepDash);
    pushEscText(padTwoCol('Subtotal', formatRupiah(order.subtotal), cols));
    if (order.discountAmount > 0) {
      pushEscText(padTwoCol('Diskon', `-${formatRupiah(order.discountAmount)}`, cols));
    }
    if (order.taxAmount > 0) {
      pushEscText(padTwoCol('Pajak', formatRupiah(order.taxAmount), cols));
    }
    if (order.shippingCost > 0) {
      pushEscText(padTwoCol('Ongkir', formatRupiah(order.shippingCost), cols));
    }
    pushEscText(padTwoCol('TOTAL', formatRupiah(order.totalAmount), cols), { bold: true });
    pushEscText(padTwoCol('Bayar', formatRupiah(order.paidAmount), cols));
    pushEscText(padTwoCol('Metode', `${order.paymentMethod} (${order.paymentStatus})`, cols));
    if (order.paymentRef) {
      pushEscText(padTwoCol('Ref', order.paymentRef, cols));
    }
    pushEscText(sepEq);

    if (template.showOrderQr) {
      chunks.push(buildEscPosQrBytes(qrPayload));
      textLines.push(centerTextCols(`[QR: ${order.orderCode}]`, cols));
    }

    for (const line of wrapTextCols(footerText, cols)) {
      pushEscText(line, { center: true });
    }
    if (isReprint) {
      for (const line of wrapTextCols(`Dicetak ulang: ${new Date().toLocaleString('id-ID')}`, cols)) {
        pushEscText(line, { center: true });
      }
    }

    const feedCount = Math.max(0, Math.min(8, template.feedLinesAfter));
    if (feedCount > 0) {
      chunks.push(Buffer.from([0x1b, 0x64, feedCount]));
    }
    if (template.openCashDrawer) {
      chunks.push(Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]));
    }
    if (template.autoCut) {
      chunks.push(Buffer.from([0x1d, 0x56, 0x42, 0x00]));
    }

    return {
      receiptText: textLines.join('\n'),
      escposBuffer: Buffer.concat(chunks),
      columns: cols,
      qrPayload,
    };
  }

  buildA4InvoiceHtml(params: {
    store: BusinessStore;
    order: BusinessOrder;
    template: PrinterTemplateConfig;
    isReprint: boolean;
  }): string {
    const { store, order, template, isReprint } = params;
    const title = template.headerTitle || store.name || 'CUYARA STORE';
    const subtitle = template.headerSubtitle || store.tagline || 'Invoice Resmi Transaksi';
    const footer = template.footerText || store.settings.receiptFooter || 'Terima kasih atas kepercayaan Anda.';
    const itemRows = order.items
      .map(
        (it, idx) => `<tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHtml(it.name)}</strong>${it.variantName ? `<div class="muted">${escapeHtml(it.variantName)}</div>` : ''}<div class="mono muted">${escapeHtml(it.sku)}</div></td>
          <td class="num">${it.qty} ${escapeHtml(it.unit || 'pcs')}</td>
          <td class="num">${escapeHtml(formatRupiah(it.unitPrice))}</td>
          <td class="num">${it.discountAmount > 0 ? `-${escapeHtml(formatRupiah(it.discountAmount))}` : '-'}</td>
          <td class="num"><strong>${escapeHtml(formatRupiah(it.lineTotal))}</strong></td>
        </tr>`
      )
      .join('\n');

    return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Invoice ${escapeHtml(order.orderCode)} - ${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 20px; background: #fff; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #10b981; padding-bottom: 14px; margin-bottom: 18px; }
  .brand h1 { margin: 0; font-size: 22px; color: #064e3b; }
  .brand p { margin: 4px 0 0; font-size: 12px; color: #475569; }
  .meta { text-align: right; font-size: 12px; }
  .meta .code { font-size: 16px; font-weight: 700; font-family: monospace; color: #0f172a; }
  .reprint { display: inline-block; margin-top: 6px; padding: 3px 8px; border: 1px solid #d97706; color: #b45309; background: #fef3c7; font-size: 11px; font-weight: 700; border-radius: 4px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; font-size: 12px; }
  .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; }
  .card h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; vertical-align: top; text-align: left; }
  th { background: #f8fafc; font-weight: 700; color: #334155; }
  .num { text-align: right; white-space: nowrap; }
  .mono { font-family: monospace; font-size: 11px; }
  .muted { color: #64748b; font-size: 11px; }
  .totals { margin-left: auto; width: 300px; font-size: 12px; }
  .totals .row { display: flex; justify-content: space-between; padding: 4px 0; }
  .totals .grand { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 8px; font-size: 15px; font-weight: 700; color: #064e3b; }
  .footer { margin-top: 28px; border-top: 1px dashed #cbd5e1; padding-top: 12px; font-size: 11px; color: #475569; display: flex; justify-content: space-between; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
      ${store.address ? `<p>${escapeHtml(store.address)}</p>` : ''}
      ${store.phoneNumber ? `<p>WA/Telp: ${escapeHtml(store.phoneNumber)}</p>` : ''}
    </div>
    <div class="meta">
      <div class="code">INVOICE ${escapeHtml(order.orderCode)}</div>
      <div>Tanggal: ${escapeHtml(new Date(order.createdAtMs).toLocaleString('id-ID'))}</div>
      <div>Kanal: ${escapeHtml(order.channel)} · Status: <strong>${escapeHtml(order.orderStatus)}</strong></div>
      ${isReprint ? '<div class="reprint">CETAK ULANG / REPRINT</div>' : ''}
    </div>
  </div>
  <div class="grid">
    <div class="card">
      <h3>Ditagihkan Kepada</h3>
      <div><strong>${escapeHtml(order.customerName || 'Pelanggan Umum')}</strong></div>
      ${order.customerPhone ? `<div>Telp/WA: ${escapeHtml(order.customerPhone)}</div>` : ''}
      ${order.note ? `<div class="muted">Catatan: ${escapeHtml(order.note)}</div>` : ''}
    </div>
    <div class="card">
      <h3>Status Pembayaran</h3>
      <div>Metode: <strong>${escapeHtml(order.paymentMethod)}</strong></div>
      <div>Status: <strong>${escapeHtml(order.paymentStatus)}</strong></div>
      <div>Terbayar: ${escapeHtml(formatRupiah(order.paidAmount))}</div>
      ${order.paymentRef ? `<div class="mono">Ref: ${escapeHtml(order.paymentRef)}</div>` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:32px">#</th>
        <th>Produk &amp; SKU</th>
        <th class="num">Qty</th>
        <th class="num">Harga Satuan</th>
        <th class="num">Diskon</th>
        <th class="num">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>
  <div class="totals">
    <div class="row"><span>Subtotal</span><span>${escapeHtml(formatRupiah(order.subtotal))}</span></div>
    ${order.discountAmount > 0 ? `<div class="row"><span>Total Diskon</span><span>-${escapeHtml(formatRupiah(order.discountAmount))}</span></div>` : ''}
    ${order.taxAmount > 0 ? `<div class="row"><span>Pajak</span><span>${escapeHtml(formatRupiah(order.taxAmount))}</span></div>` : ''}
    ${order.shippingCost > 0 ? `<div class="row"><span>Ongkir</span><span>${escapeHtml(formatRupiah(order.shippingCost))}</span></div>` : ''}
    <div class="row grand"><span>TOTAL TAGIHAN</span><span>${escapeHtml(formatRupiah(order.totalAmount))}</span></div>
    <div class="row"><span>Dibayar</span><span>${escapeHtml(formatRupiah(order.paidAmount))}</span></div>
  </div>
  <div class="footer">
    <div>${escapeHtml(footer)}</div>
    <div class="mono">QR Ref: ${escapeHtml(order.orderCode)}|${escapeHtml(store.code)}</div>
  </div>
</body>
</html>`;
  }

  previewInvoice(
    input: {
      storeId?: string;
      orderIdOrCode: string;
      printerId?: string;
      paperSize?: PrinterPaperSize;
      isReprint?: boolean;
      templateOverride?: Partial<PrinterTemplateConfig>;
    },
    role: BusinessRole = 'CASHIER'
  ): InvoiceRenderPayload {
    this.engine.requirePermission(role, 'printer:read');
    const store = input.storeId ? this.engine.getStoreById(input.storeId) : this.engine.getActiveStore();
    const order = this.engine.getOrderByIdOrCode(input.orderIdOrCode, store.id);
    const { template } = this.resolveTemplateForPreview(store, {
      printerId: input.printerId,
      paperSize: input.paperSize,
      templateOverride: input.templateOverride,
    });
    const isReprint = Boolean(input.isReprint);
    const thermal = this.buildThermalPayload({
      store,
      order,
      template,
      isReprint,
    });
    const a4Html = this.buildA4InvoiceHtml({
      store,
      order,
      template,
      isReprint,
    });
    return {
      orderId: order.id,
      orderCode: order.orderCode,
      storeId: store.id,
      storeName: store.name,
      paperSize: template.paperSize,
      columns: thermal.columns,
      receiptText: thermal.receiptText,
      a4Html,
      escposBase64: thermal.escposBuffer.toString('base64'),
      qrPayload: thermal.qrPayload,
      isReprint,
    };
  }

  private buildTestPrintPayload(
    store: BusinessStore,
    printer: PrinterProfile
  ): { receiptText: string; escposBuffer: Buffer } {
    const cols = resolvePaperColumns(printer.template);
    const lines = [
      centerTextCols('*** CUYARA THERMAL TEST ***', cols),
      centerTextCols(store.name.toUpperCase(), cols),
      '='.repeat(cols),
      padTwoCol('Printer', printer.name, cols),
      padTwoCol('Tipe', printer.connectionType, cols),
      padTwoCol('Kertas', `${printer.template.paperSize} (${cols} kol)`, cols),
      padTwoCol('Waktu', new Date().toLocaleString('id-ID'), cols),
      '-'.repeat(cols),
      centerTextCols('ESC/POS READY & OK', cols),
      '='.repeat(cols),
    ];
    const chunks: Buffer[] = [
      Buffer.from([0x1b, 0x40, 0x1b, 0x61, 0x00]),
      Buffer.from(`${lines.join('\n')}\n`, 'ascii'),
    ];
    if (printer.template.showOrderQr) {
      chunks.push(buildEscPosQrBytes(`TEST|${store.code}|${printer.id}`));
    }
    const feedCount = Math.max(1, Math.min(8, printer.template.feedLinesAfter));
    chunks.push(Buffer.from([0x1b, 0x64, feedCount]));
    if (printer.template.autoCut) {
      chunks.push(Buffer.from([0x1d, 0x56, 0x42, 0x00]));
    }
    return {
      receiptText: lines.join('\n'),
      escposBuffer: Buffer.concat(chunks),
    };
  }

  private async executeJobDelivery(
    printer: PrinterProfile,
    job: PrintJobRecord,
    escposBuffer: Buffer
  ): Promise<PrintJobRecord> {
    const now = Date.now();
    if (printer.connectionType === 'TCP_LAN') {
      try {
        const { host, port } = await validateSafePrinterTcpTarget(
          printer.tcpHost || '',
          printer.tcpPort || 9100
        );
        const res = await sendRawTcpBuffer(host, port, escposBuffer, 5000);
        if (res.ok) {
          job.status = 'PRINTED';
          job.printedAtMs = Date.now();
          job.lastError = undefined;
          this.engine.updatePrinterRuntimeStatus(printer.id, {
            status: 'ONLINE',
            lastError: undefined,
            lastTestedAtMs: job.printedAtMs,
          });
        } else {
          job.status = 'FAILED';
          job.lastError = res.error || 'TCP print failed.';
          this.engine.updatePrinterRuntimeStatus(printer.id, {
            status: 'ERROR',
            lastError: job.lastError,
            lastTestedAtMs: Date.now(),
          });
        }
      } catch (err) {
        job.status = 'FAILED';
        job.lastError = err instanceof Error ? err.message : 'Gagal mengirim ke printer TCP.';
        this.engine.updatePrinterRuntimeStatus(printer.id, {
          status: 'ERROR',
          lastError: job.lastError,
          lastTestedAtMs: now,
        });
      }
      job.updatedAtMs = Date.now();
      return job;
    }

    if (printer.connectionType === 'SYSTEM_PDF') {
      job.status = 'PRINTED';
      job.printedAtMs = now;
      job.updatedAtMs = now;
      return job;
    }

    // BLUETOOTH_SPP: prepared with ESC/POS Base64 for Android Native Bridge RFCOMM SPP dispatch
    job.status = 'QUEUED';
    job.updatedAtMs = now;
    return job;
  }

  async dispatchPrintJob(
    input: {
      storeId?: string;
      printerId?: string;
      orderIdOrCode?: string;
      kind?: PrintJobKind;
      isReprint?: boolean;
      copies?: number;
    },
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): Promise<{ job: PrintJobRecord; printer: PrinterProfile; invoice?: InvoiceRenderPayload }> {
    this.engine.requirePermission(role, 'printer:print');
    const store = input.storeId ? this.engine.getStoreById(input.storeId) : this.engine.getActiveStore();
    const printers = this.engine.listPrinters(store.id);
    const printer = input.printerId
      ? this.engine.getPrinterById(input.printerId, store.id)
      : printers.find((p) => p.isDefault && p.enabled) ?? printers.find((p) => p.enabled) ?? null;

    if (!printer) {
      throw new Error('Belum ada printer aktif terdaftar di toko ini. Tambahkan printer di tab Printer & Invoice.');
    }
    if (!printer.enabled) {
      throw new Error(`Printer "${printer.name}" sedang dinonaktifkan.`);
    }

    const kind: PrintJobKind =
      input.kind ?? (printer.template.paperSize === 'A4' ? 'A4_INVOICE' : 'ORDER_RECEIPT');
    const copies = Math.max(1, Math.min(5, Math.floor(Number(input.copies ?? 1))));
    const isReprint = Boolean(input.isReprint);
    const now = Date.now();

    let escposBuffer: Buffer;
    let receiptText = '';
    let invoice: InvoiceRenderPayload | undefined;
    let orderId: string | undefined;
    let orderCode: string | undefined;

    if (kind === 'TEST_PRINT') {
      const testOut = this.buildTestPrintPayload(store, printer);
      escposBuffer = testOut.escposBuffer;
      receiptText = testOut.receiptText;
    } else {
      if (!input.orderIdOrCode) {
        throw new Error('orderIdOrCode wajib diisi untuk mencetak struk/invoice.');
      }
      const order = this.engine.getOrderByIdOrCode(input.orderIdOrCode, store.id);
      orderId = order.id;
      orderCode = order.orderCode;
      const thermal = this.buildThermalPayload({
        store,
        order,
        template: printer.template,
        isReprint,
        cashierLabel: actor,
      });
      const a4Html = this.buildA4InvoiceHtml({
        store,
        order,
        template: printer.template,
        isReprint,
      });
      receiptText = thermal.receiptText;
      escposBuffer =
        copies > 1
          ? Buffer.concat(Array.from({ length: copies }, () => thermal.escposBuffer))
          : thermal.escposBuffer;
      invoice = {
        orderId: order.id,
        orderCode: order.orderCode,
        storeId: store.id,
        storeName: store.name,
        paperSize: printer.template.paperSize,
        columns: thermal.columns,
        receiptText,
        a4Html,
        escposBase64: escposBuffer.toString('base64'),
        qrPayload: thermal.qrPayload,
        isReprint,
      };
    }

    const job: PrintJobRecord = {
      id: genPrinterId('pjob'),
      storeId: store.id,
      printerId: printer.id,
      printerName: printer.name,
      connectionType: printer.connectionType,
      paperSize: printer.template.paperSize,
      kind,
      orderId,
      orderCode,
      isReprint,
      copies,
      status: 'QUEUED',
      attemptCount: 1,
      receiptTextPreview: receiptText,
      escposBase64: escposBuffer.toString('base64'),
      actor,
      createdAtMs: now,
      updatedAtMs: now,
      printedAtMs: null,
    };

    const delivered = await this.executeJobDelivery(printer, job, escposBuffer);
    const saved = this.engine.savePrintJob(delivered, {
      action: delivered.status === 'FAILED' ? 'PRINT_JOB_FAILED' : isReprint ? 'PRINT_REPRINT' : 'PRINT_JOB_CREATED',
      role,
      detail: `${kind} ${orderCode || printer.name}${isReprint ? ' [REPRINT]' : ''} -> ${delivered.status}`,
    });

    this.emitTelemetry(
      delivered.status === 'FAILED' ? 'PRINT_JOB_FAILED' : 'PRINT_JOB_DISPATCHED',
      `Print job ${saved.id} (${printer.name}) status ${saved.status}.`,
      {
        severity: delivered.status === 'FAILED' ? 'WARN' : 'INFO',
        outcome: delivered.status === 'FAILED' ? 'FAILED' : 'SUCCESS',
        metadata: { jobId: saved.id, printerId: printer.id, orderCode, isReprint, status: saved.status },
      }
    );

    if (saved.status === 'FAILED') {
      this.logger.push('WARN', 'STORE', `Gagal mencetak ke ${printer.name}: ${saved.lastError || 'unknown error'}`);
    }

    const updatedPrinter = this.engine.getPrinterById(printer.id, store.id) ?? printer;
    return { job: saved, printer: updatedPrinter, invoice };
  }

  ackNativePrintJob(
    jobId: string,
    input: { storeId?: string; success: boolean; error?: string },
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): { job: PrintJobRecord; printer: PrinterProfile | null } {
    this.engine.requirePermission(role, 'printer:print');
    const store = input.storeId ? this.engine.getStoreById(input.storeId) : this.engine.getActiveStore();
    const job = this.engine.getPrintJobById(jobId, store.id);
    if (!job) throw new Error(`Print job "${jobId}" tidak ditemukan.`);
    const now = Date.now();
    job.status = input.success ? 'PRINTED' : 'FAILED';
    job.lastError = input.success ? undefined : String(input.error || 'Gagal mencetak via Bluetooth SPP.').slice(0, 240);
    job.updatedAtMs = now;
    if (input.success) job.printedAtMs = now;

    const printer = this.engine.updatePrinterRuntimeStatus(job.printerId, {
      status: input.success ? 'ONLINE' : 'ERROR',
      lastError: job.lastError,
      lastTestedAtMs: now,
    });
    const saved = this.engine.savePrintJob(
      { ...job, actor },
      {
        action: input.success ? 'PRINT_JOB_CONFIRMED' : 'PRINT_JOB_NATIVE_FAILED',
        role,
        detail: `${job.id} (${job.orderCode || job.kind}) -> ${job.status}`,
      }
    );
    return { job: saved, printer };
  }

  async retryPrintJob(
    jobId: string,
    storeId: string | undefined,
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): Promise<{ job: PrintJobRecord; printer: PrinterProfile }> {
    this.engine.requirePermission(role, 'printer:print');
    const store = storeId ? this.engine.getStoreById(storeId) : this.engine.getActiveStore();
    const job = this.engine.getPrintJobById(jobId, store.id);
    if (!job) throw new Error(`Print job "${jobId}" tidak ditemukan.`);
    const printer = this.engine.getPrinterById(job.printerId, store.id);
    if (!printer) throw new Error(`Printer "${job.printerName}" sudah dihapus.`);

    const escposBuffer = job.escposBase64
      ? Buffer.from(job.escposBase64, 'base64')
      : Buffer.from(sanitizeEscPosText(job.receiptTextPreview) + '\n\n\n', 'ascii');

    job.attemptCount += 1;
    job.lastError = undefined;
    job.actor = actor;
    const retried = await this.executeJobDelivery(printer, job, escposBuffer);
    const saved = this.engine.savePrintJob(retried, {
      action: 'PRINT_JOB_RETRIED',
      role,
      detail: `Retry ke-${retried.attemptCount} job ${retried.id} -> ${retried.status}`,
    });
    const updatedPrinter = this.engine.getPrinterById(printer.id, store.id) ?? printer;
    return { job: saved, printer: updatedPrinter };
  }
}
