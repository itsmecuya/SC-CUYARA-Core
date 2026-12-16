import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  BotAssignmentScope,
  StoreOrder,
  StoreOrderStatus,
  StorePaymentStatus,
  StoreProduct,
  StoreProductStatus,
  StoreProfile,
} from './types.ts';
import {
  BUSINESS_ROLE_PERMISSIONS,
  type BackupRestoreReport,
  type BusinessAuditEntry,
  type BusinessCampaign,
  type BusinessCenterSnapshot,
  type BusinessCustomer,
  type BusinessExpense,
  type BusinessOrder,
  type BusinessOrderChannel,
  type BusinessOrderItem,
  type BusinessOrderWorkflowStatus,
  type BusinessPaymentMethod,
  type BusinessPaymentStatus,
  type BusinessPermission,
  type BusinessProduct,
  type BusinessProductVariant,
  type BusinessPromotion,
  type BusinessPurchaseItem,
  type BusinessPurchaseRecord,
  type BusinessReseller,
  type BusinessRole,
  type BusinessStaffMember,
  type BusinessStore,
  type BusinessStoreSettings,
  type BusinessSupplier,
  type BusinessTransaction,
  type CartCalculationInput,
  type CartCalculationResult,
  type CashierShift,
  type CustomerSegment,
  type ExpenseCategory,
  type FinancialReportSnapshot,
  type OfflinePosSyncItem,
  type OfflinePosSyncOutcome,
  type PrintJobRecord,
  type PrinterProfile,
  type ProductCategory,
  type PromotionType,
  type ResellerTier,
  type SplitPaymentLine,
  type StockMovementRecord,
  type StockMovementType,
  type WholesaleTierRule,
} from './businessTypes.ts';

export const DEFAULT_STORE_ID = 'store_default';

export const ALLOWED_ORDER_TRANSITIONS: Record<
  BusinessOrderWorkflowStatus,
  BusinessOrderWorkflowStatus[]
> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  PROCESSING: ['READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  READY: ['SHIPPED', 'COMPLETED', 'CANCELLED'],
  SHIPPED: ['COMPLETED', 'CANCELLED', 'REFUNDED'],
  COMPLETED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

export const DEFAULT_WHOLESALE_TIERS: WholesaleTierRule[] = [
  { tier: 'BRONZE', discountPercent: 5, minOrderQty: 5, label: 'Reseller Bronze' },
  { tier: 'SILVER', discountPercent: 10, minOrderQty: 10, label: 'Reseller Silver' },
  { tier: 'GOLD', discountPercent: 15, minOrderQty: 25, label: 'Reseller Gold' },
  { tier: 'DISTRIBUTOR', discountPercent: 22, minOrderQty: 50, label: 'Distributor Utama' },
];

export const DEFAULT_STORE_SETTINGS: BusinessStoreSettings = {
  allowNegativeStock: false,
  taxRatePercent: 0,
  defaultShippingCost: 0,
  lowStockDefaultThreshold: 5,
  whatsappNotifications: {
    notifyOwnerNewOrder: true,
    notifyOwnerLowStock: true,
    notifyCustomerOrderStatus: true,
    notifyCustomerPaymentStatus: true,
    enableCatalogBot: true,
    enableInteractiveCartBot: true,
  },
  receiptFooter: 'Terima kasih telah berbelanja di CUYARA Business Center.',
};

interface PersistedBusinessCenter {
  version: 2;
  activeStoreId: string;
  stores: BusinessStore[];
  categories: ProductCategory[];
  products: BusinessProduct[];
  stockMovements: StockMovementRecord[];
  suppliers: BusinessSupplier[];
  purchases: BusinessPurchaseRecord[];
  customers: BusinessCustomer[];
  orders: BusinessOrder[];
  transactions: BusinessTransaction[];
  shifts: CashierShift[];
  expenses: BusinessExpense[];
  promotions: BusinessPromotion[];
  campaigns: BusinessCampaign[];
  resellers: BusinessReseller[];
  wholesaleTiers: WholesaleTierRule[];
  staff: BusinessStaffMember[];
  auditLogs: BusinessAuditEntry[];
  printers: PrinterProfile[];
  printJobs: PrintJobRecord[];
  processedIdempotencyKeys: Record<string, { kind: 'ORDER' | 'TX'; entityId: string; atMs: number }>;
  updatedAtMs: number;
}

export interface BusinessAutomationHookEvent {
  trigger: 'BUSINESS_LOW_STOCK' | 'BUSINESS_ORDER_CREATED' | 'BUSINESS_PAYMENT_PAID';
  storeId: string;
  botId: string;
  summary: string;
  metadata: Record<string, unknown>;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function genCode(prefix: string): string {
  const now = new Date();
  const ymd = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${ymd}-${rand}`;
}

function slugify(raw: string): string {
  return (
    String(raw ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'umum'
  );
}

export function formatRupiah(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(safe).toLocaleString('id-ID')}`;
}

export function detectImageExtensionFromBuffer(
  buf: Buffer
): { ext: 'png' | 'jpg' | 'webp'; mime: string } | null {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function mapWorkflowToLegacyOrderStatus(status: BusinessOrderWorkflowStatus): StoreOrderStatus {
  if (status === 'PENDING' || status === 'CONFIRMED') return 'NEW';
  if (status === 'PROCESSING' || status === 'READY' || status === 'SHIPPED') return 'PROCESSING';
  if (status === 'COMPLETED') return 'COMPLETED';
  return 'CANCELLED';
}

export function mapLegacyToWorkflowOrderStatus(status: StoreOrderStatus | string): BusinessOrderWorkflowStatus {
  const up = String(status ?? '').toUpperCase();
  if (up === 'NEW' || up === 'PENDING') return 'PENDING';
  if (up === 'CONFIRMED') return 'CONFIRMED';
  if (up === 'PROCESSING') return 'PROCESSING';
  if (up === 'READY') return 'READY';
  if (up === 'SHIPPED') return 'SHIPPED';
  if (up === 'COMPLETED') return 'COMPLETED';
  if (up === 'REFUNDED') return 'REFUNDED';
  if (up === 'CANCELLED') return 'CANCELLED';
  return 'PENDING';
}

export function mapPaymentToLegacyStatus(status: BusinessPaymentStatus): StorePaymentStatus {
  if (status === 'PAID') return 'PAID';
  if (status === 'FAILED') return 'FAILED';
  if (status === 'EXPIRED' || status === 'REFUNDED') return 'EXPIRED';
  if (status === 'PENDING' || status === 'PARTIAL') return 'PENDING';
  return 'UNPAID';
}

function buildDefaultStore(now = Date.now()): BusinessStore {
  return {
    id: DEFAULT_STORE_ID,
    code: 'MAIN-01',
    name: 'CUYARA Store',
    tagline: 'Produk & Layanan Otomatis',
    description: 'Toko utama CUYARA Core Business Center.',
    phoneNumber: '',
    address: '',
    openHours: '08:00 - 22:00 WIB',
    logoFileName: null,
    status: 'ACTIVE',
    assignedBotMode: 'GLOBAL',
    assignedBotId: 'default',
    adminPhones: [],
    enabled: true,
    settings: {
      ...DEFAULT_STORE_SETTINGS,
      whatsappNotifications: { ...DEFAULT_STORE_SETTINGS.whatsappNotifications },
    },
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export class BusinessStoreEngine {
  private readonly storageRootDir: string;
  private readonly centerFilePath: string;
  private readonly walFilePath: string;
  private readonly bakFilePath: string;
  private readonly legacyFilePath: string;
  private readonly mediaDir: string;
  private readonly logger: StructuredBotLogger;
  private telemetryBus: CoreTelemetryBus | null = null;
  private automationHook: ((ev: BusinessAutomationHookEvent) => void) | null = null;
  private notificationHook: ((params: {
    storeId: string;
    botId: string;
    targetPhones: string[];
    message: string;
    kind: string;
  }) => Promise<void> | void) | null = null;
  private readonly automationHooksByBot = new Map<string, (ev: BusinessAutomationHookEvent) => void>();
  private readonly notificationHooksByBot = new Map<
    string,
    (params: {
      storeId: string;
      botId: string;
      targetPhones: string[];
      message: string;
      kind: string;
    }) => Promise<void> | void
  >();
  private state: PersistedBusinessCenter;
  private txQueue: Promise<unknown> = Promise.resolve();
  private recoveryWarnings: string[] = [];

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    options?: {
      telemetryBus?: CoreTelemetryBus;
    }
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.storageRootDir = resolvedRoot;
    this.centerFilePath = resolveSafeSubpath(resolvedRoot, 'business-center.json');
    this.walFilePath = resolveSafeSubpath(resolvedRoot, 'business-center.wal.jsonl');
    this.bakFilePath = resolveSafeSubpath(resolvedRoot, 'business-center.json.bak');
    this.legacyFilePath = resolveSafeSubpath(resolvedRoot, 'business-store.json');
    this.mediaDir = resolveSafeSubpath(resolvedRoot, 'store_media');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    this.logger = logger;
    this.telemetryBus = options?.telemetryBus ?? null;
    this.state = this.createEmptyState();
    this.loadOrMigrate();
  }

  runExclusiveTransaction<T>(fn: () => Promise<T> | T): Promise<T> {
    const run = this.txQueue.then(() => fn());
    this.txQueue = run.catch(() => {});
    return run;
  }

  getRecoveryWarnings(): string[] {
    return [...this.recoveryWarnings];
  }

  setTelemetryBus(bus: CoreTelemetryBus | null): void {
    this.telemetryBus = bus;
  }

  setAutomationHook(hook: ((ev: BusinessAutomationHookEvent) => void) | null): void {
    this.automationHook = hook;
  }

  registerAutomationHook(botId: string, hook: (ev: BusinessAutomationHookEvent) => void): void {
    const clean = String(botId || '').trim();
    if (!clean) return;
    this.automationHooksByBot.set(clean, hook);
  }

  unregisterAutomationHook(botId: string): void {
    const clean = String(botId || '').trim();
    if (!clean) return;
    this.automationHooksByBot.delete(clean);
  }

  setNotificationHook(
    hook:
      | ((params: {
          storeId: string;
          botId: string;
          targetPhones: string[];
          message: string;
          kind: string;
        }) => Promise<void> | void)
      | null
  ): void {
    this.notificationHook = hook;
  }

  registerNotificationHook(
    botId: string,
    hook: (params: {
      storeId: string;
      botId: string;
      targetPhones: string[];
      message: string;
      kind: string;
    }) => Promise<void> | void
  ): void {
    const clean = String(botId || '').trim();
    if (!clean) return;
    this.notificationHooksByBot.set(clean, hook);
  }

  unregisterNotificationHook(botId: string): void {
    const clean = String(botId || '').trim();
    if (!clean) return;
    this.notificationHooksByBot.delete(clean);
  }

  private emitAutomationHook(ev: BusinessAutomationHookEvent): void {
    const targetId = String(ev.botId || '').trim();
    const scoped = targetId ? this.automationHooksByBot.get(targetId) : undefined;
    if (scoped) {
      scoped(ev);
      return;
    }
    const fallback = this.automationHook ?? this.automationHooksByBot.values().next().value;
    fallback?.(ev);
  }

  private emitNotificationHook(params: {
    storeId: string;
    botId: string;
    targetPhones: string[];
    message: string;
    kind: string;
  }): void {
    const targetId = String(params.botId || '').trim();
    const scoped = targetId ? this.notificationHooksByBot.get(targetId) : undefined;
    if (scoped) {
      void scoped(params);
      return;
    }
    const fallback = this.notificationHook ?? this.notificationHooksByBot.values().next().value;
    if (fallback) {
      void fallback(params);
    }
  }

  private createEmptyState(): PersistedBusinessCenter {
    const now = Date.now();
    return {
      version: 2,
      activeStoreId: DEFAULT_STORE_ID,
      stores: [buildDefaultStore(now)],
      categories: [
        {
          id: 'cat_umum',
          storeId: DEFAULT_STORE_ID,
          name: 'Umum',
          slug: 'umum',
          description: 'Kategori produk umum',
          sortOrder: 0,
          createdAtMs: now,
          updatedAtMs: now,
        },
      ],
      products: [],
      stockMovements: [],
      suppliers: [],
      purchases: [],
      customers: [],
      orders: [],
      transactions: [],
      shifts: [],
      expenses: [],
      promotions: [],
      campaigns: [],
      resellers: [],
      wholesaleTiers: DEFAULT_WHOLESALE_TIERS.map((t) => ({ ...t })),
      staff: [
        {
          id: 'staff_owner',
          storeId: DEFAULT_STORE_ID,
          name: 'Owner Utama',
          role: 'OWNER',
          active: true,
          createdAtMs: now,
          updatedAtMs: now,
        },
      ],
      auditLogs: [],
      printers: [],
      printJobs: [],
      processedIdempotencyKeys: {},
      updatedAtMs: now,
    };
  }

  private hydrateParsedState(parsed: Partial<PersistedBusinessCenter>): PersistedBusinessCenter {
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.stores) || parsed.stores.length === 0) {
      throw new Error('Struktur JSON Business Center tidak valid atau daftar toko kosong.');
    }
    const empty = this.createEmptyState();
    const hydrated: PersistedBusinessCenter = {
      ...empty,
      ...parsed,
      version: 2,
      stores: parsed.stores,
      categories: Array.isArray(parsed.categories) ? parsed.categories : empty.categories,
      products: Array.isArray(parsed.products) ? parsed.products : [],
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      promotions: Array.isArray(parsed.promotions) ? parsed.promotions : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      resellers: Array.isArray(parsed.resellers) ? parsed.resellers : [],
      wholesaleTiers:
        Array.isArray(parsed.wholesaleTiers) && parsed.wholesaleTiers.length > 0
          ? parsed.wholesaleTiers
          : empty.wholesaleTiers,
      staff: Array.isArray(parsed.staff) && parsed.staff.length > 0 ? parsed.staff : empty.staff,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      printers: Array.isArray(parsed.printers) ? parsed.printers : [],
      printJobs: Array.isArray(parsed.printJobs) ? parsed.printJobs : [],
      processedIdempotencyKeys:
        parsed.processedIdempotencyKeys && typeof parsed.processedIdempotencyKeys === 'object'
          ? parsed.processedIdempotencyKeys
          : {},
    };
    if (!hydrated.stores.some((s) => s.id === hydrated.activeStoreId)) {
      hydrated.activeStoreId = hydrated.stores[0].id;
    }
    return hydrated;
  }

  private tryReadValidWalSnapshot(): PersistedBusinessCenter | null {
    if (!fs.existsSync(this.walFilePath)) return null;
    try {
      const lines = fs
        .readFileSync(this.walFilePath, 'utf8')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        try {
          const entry = JSON.parse(lines[i]) as {
            sha256?: string;
            payload?: string;
          };
          if (!entry || typeof entry.payload !== 'string') continue;
          if (entry.sha256) {
            const actualSha = crypto.createHash('sha256').update(entry.payload, 'utf8').digest('hex');
            if (actualSha !== entry.sha256) continue;
          }
          const parsed = JSON.parse(entry.payload) as Partial<PersistedBusinessCenter>;
          return this.hydrateParsedState(parsed);
        } catch {
          // Try earlier WAL record
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  private tryReadBackupFile(): PersistedBusinessCenter | null {
    if (!fs.existsSync(this.bakFilePath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.bakFilePath, 'utf8')) as Partial<PersistedBusinessCenter>;
      return this.hydrateParsedState(parsed);
    } catch {
      return null;
    }
  }

  private writeAtomicFsync(filePath: string, content: string): void {
    const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(2).toString('hex')}.tmp`;
    const fd = fs.openSync(tmp, 'w', 0o600);
    try {
      fs.writeFileSync(fd, content, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, filePath);
  }

  private loadOrMigrate(): void {
    const walRecovered = this.tryReadValidWalSnapshot();
    if (fs.existsSync(this.centerFilePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.centerFilePath, 'utf8')) as Partial<PersistedBusinessCenter>;
        const mainState = this.hydrateParsedState(parsed);
        if (walRecovered && walRecovered.updatedAtMs > mainState.updatedAtMs) {
          this.state = walRecovered;
          this.recoveryWarnings.push('State dipulihkan ke checkpoint WAL terbaru setelah penulisan terhenti.');
          this.logger.push('WARN', 'STORE', 'Memulihkan snapshot Business Center dari WAL terbaru.');
          this.save();
          return;
        }
        this.state = mainState;
        return;
      } catch (err) {
        const corruptName = `business-center.corrupt-${Date.now()}.json`;
        try {
          const corruptPath = resolveSafeSubpath(this.storageRootDir, corruptName);
          fs.renameSync(this.centerFilePath, corruptPath);
        } catch {
          // Best effort quarantine
        }
        const errMsg = err instanceof Error ? err.message : 'Corrupt JSON';
        if (walRecovered) {
          this.state = walRecovered;
          const warn = `File business-center.json rusak (${errMsg}); dipulihkan dari WAL & salinan rusak disimpan ke ${corruptName}.`;
          this.recoveryWarnings.push(warn);
          this.logger.push('WARN', 'STORE', warn);
          this.emitTelemetry('BUSINESS_STATE_RECOVERED', warn, { severity: 'WARN', outcome: 'INFO' });
          this.save();
          return;
        }
        const bakRecovered = this.tryReadBackupFile();
        if (bakRecovered) {
          this.state = bakRecovered;
          const warn = `File business-center.json rusak (${errMsg}); dipulihkan dari .bak & salinan rusak disimpan ke ${corruptName}.`;
          this.recoveryWarnings.push(warn);
          this.logger.push('WARN', 'STORE', warn);
          this.emitTelemetry('BUSINESS_STATE_RECOVERED', warn, { severity: 'WARN', outcome: 'INFO' });
          this.save();
          return;
        }
        const warn = `File business-center.json rusak (${errMsg}) dan tidak ada WAL/.bak valid; arsip rusak disimpan ke ${corruptName}.`;
        this.recoveryWarnings.push(warn);
        this.logger.push('ERROR', 'STORE', warn);
        this.emitTelemetry('BUSINESS_STATE_QUARANTINED', warn, { severity: 'ERROR', outcome: 'FAILED' });
        this.state = this.createEmptyState();
        this.save();
        return;
      }
    }

    if (walRecovered) {
      this.state = walRecovered;
      const warn = 'File utama belum ada; memulihkan state Business Center dari WAL.';
      this.recoveryWarnings.push(warn);
      this.logger.push('WARN', 'STORE', warn);
      this.save();
      return;
    }

    const bakRecovered = this.tryReadBackupFile();
    if (bakRecovered) {
      this.state = bakRecovered;
      const warn = 'File utama belum ada; memulihkan state Business Center dari .bak.';
      this.recoveryWarnings.push(warn);
      this.logger.push('WARN', 'STORE', warn);
      this.save();
      return;
    }

    // One-way migration from legacy business-store.json if present
    if (fs.existsSync(this.legacyFilePath)) {
      try {
        const legacy = JSON.parse(fs.readFileSync(this.legacyFilePath, 'utf8')) as {
          profile?: Partial<StoreProfile>;
          products?: StoreProduct[];
          orders?: StoreOrder[];
        };
        const base = this.createEmptyState();
        const now = Date.now();
        if (legacy.profile) {
          base.stores[0] = {
            ...base.stores[0],
            name: legacy.profile.storeName || base.stores[0].name,
            tagline: legacy.profile.tagline ?? base.stores[0].tagline,
            description: legacy.profile.description ?? base.stores[0].description,
            phoneNumber: normalizePhoneDigits(legacy.profile.phoneNumber ?? ''),
            address: legacy.profile.address ?? '',
            openHours: legacy.profile.openHours ?? base.stores[0].openHours,
            logoFileName: legacy.profile.logoFileName ?? null,
            assignedBotMode: legacy.profile.assignedBotMode ?? 'GLOBAL',
            assignedBotId: legacy.profile.assignedBotId ?? 'default',
            adminPhones: Array.isArray(legacy.profile.adminPhones)
              ? legacy.profile.adminPhones.map((n) => normalizePhoneDigits(n)).filter(Boolean)
              : [],
            enabled: typeof legacy.profile.enabled === 'boolean' ? legacy.profile.enabled : true,
            updatedAtMs: legacy.profile.updatedAtMs ?? now,
          };
        }
        if (Array.isArray(legacy.products)) {
          base.products = legacy.products.map((p) => ({
            id: p.id,
            storeId: DEFAULT_STORE_ID,
            sku: p.sku,
            name: p.name,
            category: p.category || 'Umum',
            unit: 'pcs',
            costPrice: 0,
            price: p.price,
            wholesalePrice: 0,
            wholesaleMinQty: 5,
            stock: p.stock,
            lowStockThreshold: 5,
            status: p.status,
            description: p.description || '',
            variants: Array.isArray(p.variants) ? p.variants : [],
            imageFileName: p.imageFileName ?? null,
            createdAtMs: p.updatedAtMs ?? now,
            updatedAtMs: p.updatedAtMs ?? now,
          }));
        }
        if (Array.isArray(legacy.orders)) {
          base.orders = legacy.orders.map((o) => {
            const wfStatus = mapLegacyToWorkflowOrderStatus(o.orderStatus);
            const payStatus = (o.paymentStatus || 'UNPAID') as BusinessPaymentStatus;
            return {
              id: o.id,
              storeId: DEFAULT_STORE_ID,
              orderCode: o.orderCode,
              channel: 'WHATSAPP',
              customerName: o.customerName,
              customerPhone: o.customerPhone,
              botId: o.botId || 'default',
              items: (o.items ?? []).map((it) => ({
                productId: it.productId,
                sku: it.sku,
                name: it.name,
                variantName: it.variantName,
                qty: it.qty,
                unit: 'pcs',
                unitPrice: it.unitPrice,
                costPriceSnapshot: 0,
                discountAmount: 0,
                lineTotal: it.unitPrice * it.qty,
              })),
              subtotal: o.totalAmount,
              discountAmount: 0,
              taxAmount: 0,
              shippingCost: 0,
              totalAmount: o.totalAmount,
              paidAmount: payStatus === 'PAID' ? o.totalAmount : 0,
              cogsTotal: 0,
              orderStatus: wfStatus,
              legacyOrderStatus: o.orderStatus,
              paymentStatus: payStatus,
              legacyPaymentStatus: o.paymentStatus,
              paymentMethod: 'QRIS',
              paymentRef: o.paymentRef,
              note: o.note,
              history: (o.history ?? []).map((h) => ({
                atMs: h.atMs,
                note: h.note,
                orderStatus: mapLegacyToWorkflowOrderStatus(h.orderStatus),
                legacyOrderStatus: h.orderStatus,
                paymentStatus: (h.paymentStatus || 'UNPAID') as BusinessPaymentStatus,
                actor: 'legacy-migration',
              })),
              createdAtMs: o.createdAtMs,
              updatedAtMs: o.updatedAtMs,
            };
          });
        }
        this.state = base;
      } catch {
        this.state = this.createEmptyState();
      }
    }
    this.save();
  }

  private save(): void {
    this.state.updatedAtMs = Date.now();
    const serialized = JSON.stringify(this.state, null, 2);
    const sha256 = crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
    const walLine = JSON.stringify({ ts: this.state.updatedAtMs, sha256, payload: serialized }) + '\n';
    const walFd = fs.openSync(this.walFilePath, 'a', 0o600);
    try {
      fs.writeFileSync(walFd, walLine, 'utf8');
      fs.fsyncSync(walFd);
    } finally {
      fs.closeSync(walFd);
    }
    if (fs.existsSync(this.centerFilePath)) {
      try {
        const prev = fs.readFileSync(this.centerFilePath, 'utf8');
        if (prev.trim()) {
          this.writeAtomicFsync(this.bakFilePath, prev);
        }
      } catch {
        // Non-fatal backup copy
      }
    }
    this.writeAtomicFsync(this.centerFilePath, serialized);
    try {
      fs.truncateSync(this.walFilePath, 0);
    } catch {
      // Non-fatal WAL truncate
    }
  }

  private emitTelemetry(
    eventType: string,
    message: string,
    options?: {
      severity?: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
      outcome?: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'SKIPPED' | 'INFO';
      botId?: string;
      metadata?: Record<string, unknown>;
    }
  ): void {
    try {
      this.telemetryBus?.emit({
        source: 'BUSINESS',
        category: 'BUSINESS_CENTER',
        eventType,
        severity: options?.severity ?? 'INFO',
        outcome: options?.outcome ?? 'INFO',
        botId: options?.botId,
        message,
        metadata: options?.metadata,
      });
    } catch {
      // Non-fatal
    }
  }

  private appendAudit(
    storeId: string,
    actor: string,
    role: BusinessRole,
    action: string,
    entityType: string,
    entityId: string,
    detail: string
  ): void {
    const entry: BusinessAuditEntry = {
      id: genId('aud'),
      storeId,
      actor: actor || 'owner',
      role,
      action,
      entityType,
      entityId,
      detail,
      createdAtMs: Date.now(),
    };
    this.state.auditLogs = [entry, ...this.state.auditLogs].slice(0, 800);
  }

  recordSecurityAudit(params: {
    storeId?: string;
    actor: string;
    role: BusinessRole;
    action: string;
    entityType: string;
    entityId: string;
    detail: string;
    outcome?: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'INFO';
  }): void {
    const sid = params.storeId || this.state.activeStoreId;
    this.appendAudit(sid, params.actor, params.role, params.action, params.entityType, params.entityId, params.detail);
    this.save();
    this.emitTelemetry(params.action, params.detail, {
      severity: params.outcome === 'BLOCKED' || params.outcome === 'FAILED' ? 'WARN' : 'INFO',
      outcome: params.outcome ?? 'INFO',
      metadata: { storeId: sid, actor: params.actor, role: params.role, entityId: params.entityId },
    });
  }

  checkPermission(role: BusinessRole, permission: BusinessPermission): boolean {
    const list = BUSINESS_ROLE_PERMISSIONS[role] ?? [];
    return list.includes(permission);
  }

  requirePermission(role: BusinessRole, permission: BusinessPermission): void {
    if (!this.checkPermission(role, permission)) {
      throw new Error(`Akses ditolak: peran ${role} tidak memiliki izin ${permission}.`);
    }
  }

  getStaffMemberByUsername(username: string, storeId?: string): BusinessStaffMember | null {
    const clean = String(username ?? '').trim().toLowerCase();
    if (!clean) return null;
    const explicitStoreId = String(storeId ?? '').trim();
    const targetStoreId = explicitStoreId || this.state.activeStoreId;
    const exact = this.state.staff.find(
      (s) => s.storeId === targetStoreId && s.username && s.username.trim().toLowerCase() === clean
    );
    if (exact) return { ...exact };
    if (explicitStoreId) {
      return null;
    }
    const anyStore = this.state.staff.find(
      (s) => s.username && s.username.trim().toLowerCase() === clean
    );
    return anyStore ? { ...anyStore } : null;
  }

  // --- Store Resolution & Snapshot ---
  getActiveStore(): BusinessStore {
    return (
      this.state.stores.find((s) => s.id === this.state.activeStoreId) ||
      this.state.stores[0]
    );
  }

  getStoreById(storeId?: string): BusinessStore {
    const id = String(storeId || this.state.activeStoreId || DEFAULT_STORE_ID).trim();
    const found = this.state.stores.find((s) => s.id === id);
    if (!found) {
      throw new Error(`Toko "${id}" tidak ditemukan.`);
    }
    return found;
  }

  setActiveStore(storeId: string): BusinessCenterSnapshot {
    const found = this.getStoreById(storeId);
    if (found.status === 'ARCHIVED') {
      throw new Error(`Toko "${found.name}" berstatus ARCHIVED dan tidak dapat dijadikan toko aktif.`);
    }
    this.state.activeStoreId = found.id;
    this.save();
    return this.getCenterSnapshot(found.id);
  }

  getCenterSnapshot(storeId?: string): BusinessCenterSnapshot {
    const scopedStoreId = storeId || this.state.activeStoreId;
    const filterByStore = storeId === 'ALL' ? () => true : <T extends { storeId: string }>(item: T) => item.storeId === scopedStoreId;
    return {
      activeStoreId: this.state.activeStoreId,
      stores: this.state.stores.map((s) => ({
        ...s,
        adminPhones: [...s.adminPhones],
        settings: {
          ...s.settings,
          whatsappNotifications: { ...s.settings.whatsappNotifications },
        },
      })),
      categories: this.state.categories.filter(filterByStore).map((c) => ({ ...c })),
      products: this.state.products.filter(filterByStore).map((p) => ({
        ...p,
        variants: p.variants.map((v) => ({ ...v })),
      })),
      stockMovements: this.state.stockMovements.filter(filterByStore).slice(0, 300).map((m) => ({ ...m })),
      suppliers: this.state.suppliers.filter(filterByStore).map((s) => ({ ...s })),
      purchases: this.state.purchases.filter(filterByStore).slice(0, 200).map((p) => ({ ...p, items: p.items.map((i) => ({ ...i })) })),
      customers: this.state.customers.filter(filterByStore).map((c) => ({ ...c, tags: [...c.tags] })),
      orders: this.state.orders.filter(filterByStore).slice(0, 500).map((o) => ({
        ...o,
        items: o.items.map((i) => ({ ...i })),
        history: o.history.map((h) => ({ ...h })),
      })),
      transactions: this.state.transactions.filter(filterByStore).slice(0, 500).map((t) => ({ ...t })),
      shifts: this.state.shifts.filter(filterByStore).slice(0, 120).map((s) => ({ ...s })),
      expenses: this.state.expenses.filter(filterByStore).slice(0, 300).map((e) => ({ ...e })),
      promotions: this.state.promotions.filter(filterByStore).map((p) => ({ ...p })),
      campaigns: this.state.campaigns.filter(filterByStore).slice(0, 120).map((c) => ({ ...c })),
      resellers: this.state.resellers.filter(filterByStore).map((r) => ({ ...r })),
      wholesaleTiers: this.state.wholesaleTiers.map((w) => ({ ...w })),
      staff: this.state.staff.filter(filterByStore).map((st) => ({ ...st })),
      auditLogs: this.state.auditLogs.filter(filterByStore).slice(0, 250).map((a) => ({ ...a })),
      printers: this.state.printers.filter(filterByStore).map((pr) => ({
        ...pr,
        template: { ...pr.template },
      })),
      printJobs: this.state.printJobs.filter(filterByStore).slice(0, 200).map((pj) => ({ ...pj })),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  // --- Printer & Print Job Persistence (Store-Scoped) ---
  listPrinters(storeId?: string): PrinterProfile[] {
    const sid = storeId || this.state.activeStoreId;
    return this.state.printers
      .filter((p) => p.storeId === sid)
      .map((p) => ({ ...p, template: { ...p.template } }));
  }

  getPrinterById(printerId: string, storeId?: string): PrinterProfile | null {
    const cleanId = String(printerId ?? '').trim();
    const found = this.state.printers.find((p) => p.id === cleanId);
    if (!found) return null;
    if (storeId && found.storeId !== storeId) {
      throw new Error(`Akses ditolak: printer "${found.name}" bukan milik toko yang diminta.`);
    }
    return { ...found, template: { ...found.template } };
  }

  savePrinterProfile(
    profile: PrinterProfile,
    actor = 'owner',
    role: BusinessRole = 'OWNER',
    actionName = 'PRINTER_SAVED'
  ): PrinterProfile {
    this.requirePermission(role, 'printer:manage');
    const store = this.getStoreById(profile.storeId);
    if (profile.isDefault) {
      for (const p of this.state.printers) {
        if (p.storeId === store.id && p.id !== profile.id) {
          p.isDefault = false;
        }
      }
    }
    this.state.printers = [
      { ...profile, template: { ...profile.template } },
      ...this.state.printers.filter((p) => p.id !== profile.id),
    ];
    this.appendAudit(store.id, actor, role, actionName, 'PRINTER', profile.id, `Printer "${profile.name}" (${profile.connectionType}) disimpan.`);
    this.save();
    return { ...profile, template: { ...profile.template } };
  }

  deletePrinterProfile(printerId: string, storeId: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'printer:manage');
    const existing = this.getPrinterById(printerId, storeId);
    if (!existing) throw new Error(`Printer "${printerId}" tidak ditemukan.`);
    this.state.printers = this.state.printers.filter((p) => p.id !== existing.id);
    this.appendAudit(storeId, actor, role, 'PRINTER_DELETED', 'PRINTER', existing.id, `Printer "${existing.name}" dihapus.`);
    this.save();
  }

  updatePrinterRuntimeStatus(
    printerId: string,
    patch: { status: PrinterProfile['status']; lastError?: string; lastTestedAtMs?: number | null }
  ): PrinterProfile | null {
    const target = this.state.printers.find((p) => p.id === printerId);
    if (!target) return null;
    target.status = patch.status;
    target.lastError = patch.lastError;
    if (patch.lastTestedAtMs !== undefined) target.lastTestedAtMs = patch.lastTestedAtMs;
    target.updatedAtMs = Date.now();
    this.save();
    return { ...target, template: { ...target.template } };
  }

  listPrintJobs(storeId?: string, limit = 80): PrintJobRecord[] {
    const sid = storeId || this.state.activeStoreId;
    return this.state.printJobs
      .filter((j) => j.storeId === sid)
      .slice(0, limit)
      .map((j) => ({ ...j }));
  }

  getPrintJobById(jobId: string, storeId?: string): PrintJobRecord | null {
    const clean = String(jobId ?? '').trim();
    const found = this.state.printJobs.find((j) => j.id === clean);
    if (!found) return null;
    if (storeId && found.storeId !== storeId) {
      throw new Error('Akses ditolak: print job bukan milik toko yang diminta.');
    }
    return { ...found };
  }

  savePrintJob(job: PrintJobRecord, auditAction?: { action: string; role: BusinessRole; detail: string }): PrintJobRecord {
    this.state.printJobs = [
      { ...job },
      ...this.state.printJobs.filter((j) => j.id !== job.id),
    ].slice(0, 300);
    if (auditAction) {
      this.appendAudit(job.storeId, job.actor, auditAction.role, auditAction.action, 'PRINT_JOB', job.id, auditAction.detail);
    }
    this.save();
    return { ...job };
  }

  getOrderByIdOrCode(orderIdOrCode: string, storeId?: string): BusinessOrder {
    const q = String(orderIdOrCode ?? '').trim().toUpperCase();
    const found = this.state.orders.find((o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q);
    if (!found) throw new Error(`Pesanan "${orderIdOrCode}" tidak ditemukan.`);
    if (storeId && found.storeId !== storeId) {
      throw new Error(`Akses ditolak: pesanan ${found.orderCode} bukan milik toko yang diminta.`);
    }
    return { ...found, items: found.items.map((i) => ({ ...i })), history: found.history.map((h) => ({ ...h })) };
  }

  // --- Legacy StoreSnapshot Compatibility ---
  getLegacyStoreSnapshot(storeId?: string): {
    profile: StoreProfile;
    products: StoreProduct[];
    orders: StoreOrder[];
  } {
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    return {
      profile: {
        storeName: store.name,
        tagline: store.tagline,
        description: store.description,
        phoneNumber: store.phoneNumber,
        address: store.address,
        openHours: store.openHours,
        logoFileName: store.logoFileName,
        assignedBotMode: store.assignedBotMode,
        assignedBotId: store.assignedBotId,
        adminPhones: [...store.adminPhones],
        enabled: store.enabled,
        updatedAtMs: store.updatedAtMs,
      },
      products: this.state.products
        .filter((p) => p.storeId === store.id)
        .map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          price: p.price,
          stock: p.stock,
          status: p.status,
          description: p.description,
          variants: p.variants.map((v) => ({
            name: v.name,
            priceDelta: v.priceDelta,
            stock: v.stock,
          })),
          imageFileName: p.imageFileName,
          updatedAtMs: p.updatedAtMs,
        })),
      orders: this.state.orders
        .filter((o) => o.storeId === store.id)
        .map((o) => ({
          id: o.id,
          orderCode: o.orderCode,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          botId: o.botId,
          items: o.items.map((it) => ({
            productId: it.productId,
            sku: it.sku,
            name: it.name,
            variantName: it.variantName,
            qty: it.qty,
            unitPrice: it.unitPrice,
          })),
          totalAmount: o.totalAmount,
          orderStatus: o.legacyOrderStatus,
          paymentStatus: o.legacyPaymentStatus,
          paymentRef: o.paymentRef,
          note: o.note,
          history: o.history.map((h) => ({
            atMs: h.atMs,
            note: h.note,
            orderStatus: h.legacyOrderStatus ?? mapWorkflowToLegacyOrderStatus(h.orderStatus),
            paymentStatus: mapPaymentToLegacyStatus(h.paymentStatus),
          })),
          createdAtMs: o.createdAtMs,
          updatedAtMs: o.updatedAtMs,
        })),
    };
  }

  isBotAllowed(botId: string, storeId?: string): boolean {
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    if (!store.enabled || store.status === 'ARCHIVED') return false;
    if (store.assignedBotMode === 'GLOBAL') return true;
    return store.assignedBotId === botId;
  }

  resolveStoreForBot(botId: string, preferredStoreId?: string): BusinessStore {
    if (preferredStoreId) {
      const target = this.getStoreById(preferredStoreId);
      if (target.status === 'ACTIVE') return target;
    }
    const active = this.getActiveStore();
    if (active.enabled && active.status === 'ACTIVE' && (active.assignedBotMode === 'GLOBAL' || active.assignedBotId === botId)) {
      return active;
    }
    const specific = this.state.stores.find(
      (s) => s.status === 'ACTIVE' && s.enabled && s.assignedBotMode === 'SPECIFIC' && s.assignedBotId === botId
    );
    if (specific) return specific;
    return active;
  }

  isStoreAdmin(isOwner: boolean, senderDigits: string, storeId?: string): boolean {
    if (isOwner) return true;
    const clean = normalizePhoneDigits(senderDigits);
    if (!clean) return false;
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    if (store.adminPhones.includes(clean)) return true;
    const staff = this.state.staff.find(
      (st) =>
        st.storeId === store.id &&
        st.active &&
        st.phone &&
        normalizePhoneDigits(st.phone) === clean &&
        ['OWNER', 'ADMIN', 'MANAGER'].includes(st.role)
    );
    return Boolean(staff);
  }

  // --- Store CRUD ---
  createStore(
    input: {
      name: string;
      code?: string;
      tagline?: string;
      description?: string;
      phoneNumber?: string;
      address?: string;
      openHours?: string;
      assignedBotMode?: BotAssignmentScope;
      assignedBotId?: string;
      adminPhones?: string[];
      settings?: Partial<BusinessStoreSettings>;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessStore {
    this.requirePermission(role, 'store:manage');
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama toko wajib diisi.');
    const now = Date.now();
    const code = (
      String(input.code ?? '').trim().toUpperCase() ||
      `STR-${(this.state.stores.length + 1).toString().padStart(2, '0')}`
    ).slice(0, 24);
    if (this.state.stores.some((s) => s.code.toUpperCase() === code)) {
      throw new Error(`Kode toko "${code}" sudah digunakan.`);
    }
    const store: BusinessStore = {
      id: genId('store'),
      code,
      name: name.slice(0, 80),
      tagline: String(input.tagline ?? '').trim().slice(0, 140),
      description: String(input.description ?? '').trim().slice(0, 500),
      phoneNumber: normalizePhoneDigits(input.phoneNumber ?? ''),
      address: String(input.address ?? '').trim().slice(0, 200),
      openHours: String(input.openHours ?? '08:00 - 22:00 WIB').trim().slice(0, 80),
      logoFileName: null,
      status: 'ACTIVE',
      assignedBotMode: input.assignedBotMode === 'SPECIFIC' ? 'SPECIFIC' : 'GLOBAL',
      assignedBotId: String(input.assignedBotId ?? 'default').trim() || 'default',
      adminPhones: Array.isArray(input.adminPhones)
        ? Array.from(new Set(input.adminPhones.map((n) => normalizePhoneDigits(n)).filter(Boolean)))
        : [],
      enabled: true,
      settings: {
        ...DEFAULT_STORE_SETTINGS,
        ...(input.settings ?? {}),
        whatsappNotifications: {
          ...DEFAULT_STORE_SETTINGS.whatsappNotifications,
          ...(input.settings?.whatsappNotifications ?? {}),
        },
      },
      createdAtMs: now,
      updatedAtMs: now,
    };
    this.state.stores.push(store);
    this.state.categories.push({
      id: genId('cat'),
      storeId: store.id,
      name: 'Umum',
      slug: 'umum',
      description: 'Kategori default toko',
      sortOrder: 0,
      createdAtMs: now,
      updatedAtMs: now,
    });
    this.appendAudit(store.id, actor, role, 'STORE_CREATED', 'STORE', store.id, `Toko baru "${store.name}" (${store.code}) dibuat.`);
    this.save();
    this.emitTelemetry('STORE_CREATED', `Toko "${store.name}" (${store.code}) dibuat.`, {
      outcome: 'SUCCESS',
      metadata: { storeId: store.id, code: store.code },
    });
    return { ...store };
  }

  updateStore(
    storeId: string,
    patch: Partial<Omit<BusinessStore, 'id' | 'createdAtMs' | 'settings'>> & {
      settings?: Partial<Omit<BusinessStoreSettings, 'whatsappNotifications'>> & {
        whatsappNotifications?: Partial<BusinessStoreSettings['whatsappNotifications']>;
      };
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessStore {
    this.requirePermission(role, 'store:manage');
    const store = this.getStoreById(storeId);
    if (typeof patch.code === 'string' && patch.code.trim()) {
      const nextCode = patch.code.trim().toUpperCase().slice(0, 24);
      if (this.state.stores.some((s) => s.id !== store.id && s.code.toUpperCase() === nextCode)) {
        throw new Error(`Kode toko "${nextCode}" sudah dipakai toko lain.`);
      }
      store.code = nextCode;
    }
    if (typeof patch.name === 'string' && patch.name.trim()) {
      store.name = patch.name.trim().slice(0, 80);
    }
    if (typeof patch.tagline === 'string') store.tagline = patch.tagline.trim().slice(0, 140);
    if (typeof patch.description === 'string') store.description = patch.description.trim().slice(0, 500);
    if (typeof patch.phoneNumber === 'string') store.phoneNumber = normalizePhoneDigits(patch.phoneNumber);
    if (typeof patch.address === 'string') store.address = patch.address.trim().slice(0, 200);
    if (typeof patch.openHours === 'string') store.openHours = patch.openHours.trim().slice(0, 80);
    if (patch.assignedBotMode === 'GLOBAL' || patch.assignedBotMode === 'SPECIFIC') {
      store.assignedBotMode = patch.assignedBotMode;
    }
    if (typeof patch.assignedBotId === 'string' && patch.assignedBotId.trim()) {
      store.assignedBotId = patch.assignedBotId.trim();
    }
    if (Array.isArray(patch.adminPhones)) {
      store.adminPhones = Array.from(new Set(patch.adminPhones.map((n) => normalizePhoneDigits(n)).filter(Boolean)));
    }
    if (typeof patch.enabled === 'boolean') store.enabled = patch.enabled;
    if (patch.settings) {
      store.settings = {
        ...store.settings,
        ...patch.settings,
        allowNegativeStock:
          typeof patch.settings.allowNegativeStock === 'boolean'
            ? patch.settings.allowNegativeStock
            : store.settings.allowNegativeStock,
        taxRatePercent:
          patch.settings.taxRatePercent !== undefined
            ? Math.max(0, Math.min(50, Number(patch.settings.taxRatePercent) || 0))
            : store.settings.taxRatePercent,
        defaultShippingCost:
          patch.settings.defaultShippingCost !== undefined
            ? Math.max(0, Math.round(Number(patch.settings.defaultShippingCost) || 0))
            : store.settings.defaultShippingCost,
        lowStockDefaultThreshold:
          patch.settings.lowStockDefaultThreshold !== undefined
            ? Math.max(0, Math.floor(Number(patch.settings.lowStockDefaultThreshold) || 0))
            : store.settings.lowStockDefaultThreshold,
        whatsappNotifications: {
          ...store.settings.whatsappNotifications,
          ...(patch.settings.whatsappNotifications ?? {}),
        },
      };
    }
    store.updatedAtMs = Date.now();
    this.appendAudit(store.id, actor, role, 'STORE_UPDATED', 'STORE', store.id, `Pengaturan toko "${store.name}" diperbarui.`);
    this.save();
    this.logger.push('INFO', 'STORE', `Profil toko "${store.name}" diperbarui.`);
    return { ...store };
  }

  archiveStore(storeId: string, archive = true, actor = 'owner', role: BusinessRole = 'OWNER'): BusinessStore {
    this.requirePermission(role, 'store:archive');
    const store = this.getStoreById(storeId);
    if (archive && this.state.stores.filter((s) => s.status === 'ACTIVE').length <= 1 && store.status === 'ACTIVE') {
      throw new Error('Minimal satu toko aktif harus dipertahankan.');
    }
    store.status = archive ? 'ARCHIVED' : 'ACTIVE';
    store.updatedAtMs = Date.now();
    if (archive && this.state.activeStoreId === store.id) {
      const nextActive = this.state.stores.find((s) => s.id !== store.id && s.status === 'ACTIVE');
      if (nextActive) this.state.activeStoreId = nextActive.id;
    }
    this.appendAudit(store.id, actor, role, archive ? 'STORE_ARCHIVED' : 'STORE_RESTORED', 'STORE', store.id, `Status toko "${store.name}" -> ${store.status}`);
    this.save();
    return { ...store };
  }

  private saveImageFromBase64(base64Raw: string, prefix: string): string {
    const stripped = base64Raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').trim();
    const buf = Buffer.from(stripped, 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      throw new Error('Ukuran gambar maksimal 5MB dan tidak boleh kosong.');
    }
    const detected = detectImageExtensionFromBuffer(buf);
    if (!detected) {
      throw new Error('Format gambar harus PNG, JPEG, atau WebP asli.');
    }
    const fileName = `${prefix}_${Date.now().toString(36)}.${detected.ext}`;
    const absPath = resolveSafeSubpath(this.mediaDir, fileName);
    fs.writeFileSync(absPath, buf);
    return fileName;
  }

  getMediaFile(fileName: string): { absPath: string; mimeType: string; fileName: string } | null {
    const clean = path.basename(String(fileName ?? '').trim());
    if (!clean) return null;
    const absPath = resolveSafeSubpath(this.mediaDir, clean);
    if (!fs.existsSync(absPath)) return null;
    const ext = path.extname(clean).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { absPath, mimeType, fileName: clean };
  }

  uploadProfileLogo(imageBase64: string, storeId?: string): BusinessStore {
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    const prevLogo = store.logoFileName;
    const fileName = this.saveImageFromBase64(imageBase64, 'store_logo');
    store.logoFileName = fileName;
    store.updatedAtMs = Date.now();
    this.save();
    if (prevLogo && prevLogo !== fileName) {
      const oldAbs = resolveSafeSubpath(this.mediaDir, path.basename(prevLogo));
      if (fs.existsSync(oldAbs)) fs.unlinkSync(oldAbs);
    }
    return { ...store };
  }

  // --- Categories ---
  upsertCategory(
    input: { id?: string; storeId?: string; name: string; description?: string; sortOrder?: number },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): ProductCategory {
    this.requirePermission(role, 'product:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama kategori wajib diisi.');
    const slug = slugify(name);
    const existing = input.id ? this.state.categories.find((c) => c.id === input.id && c.storeId === store.id) : undefined;
    const conflict = this.state.categories.find(
      (c) => c.storeId === store.id && c.slug === slug && c.id !== existing?.id
    );
    if (conflict) throw new Error(`Kategori "${name}" sudah ada di toko ini.`);
    const now = Date.now();
    const cat: ProductCategory = {
      id: existing?.id || genId('cat'),
      storeId: store.id,
      name: name.slice(0, 60),
      slug,
      description: String(input.description ?? existing?.description ?? '').trim().slice(0, 200),
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : existing?.sortOrder ?? 0,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.categories = [cat, ...this.state.categories.filter((c) => c.id !== cat.id)];
    this.appendAudit(store.id, actor, role, 'CATEGORY_UPSERT', 'CATEGORY', cat.id, `Kategori "${cat.name}" disimpan.`);
    this.save();
    return { ...cat };
  }

  deleteCategory(storeId: string, categoryId: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'product:write');
    this.state.categories = this.state.categories.filter((c) => !(c.id === categoryId && c.storeId === storeId));
    this.appendAudit(storeId, actor, role, 'CATEGORY_DELETED', 'CATEGORY', categoryId, `Kategori ${categoryId} dihapus.`);
    this.save();
  }

  // --- Products ---
  upsertProduct(
    input: {
      id?: string;
      storeId?: string;
      sku?: string;
      barcode?: string;
      name: string;
      categoryId?: string;
      category?: string;
      unit?: string;
      costPrice?: number;
      price: number;
      wholesalePrice?: number;
      wholesaleMinQty?: number;
      stock: number;
      lowStockThreshold?: number;
      status?: StoreProductStatus;
      description?: string;
      variants?: BusinessProductVariant[];
      imageBase64?: string;
      removeImage?: boolean;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessProduct {
    this.requirePermission(role, 'product:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama produk wajib diisi.');
    const price = Math.max(0, Math.round(Number(input.price ?? 0)));
    if (!Number.isFinite(price)) throw new Error('Harga jual tidak valid.');
    const costPrice = Math.max(0, Math.round(Number(input.costPrice ?? 0)));
    if (!Number.isFinite(costPrice)) throw new Error('Harga modal (HPP) tidak valid.');
    const wholesalePrice = Math.max(0, Math.round(Number(input.wholesalePrice ?? 0)));
    const wholesaleMinQty = Math.max(1, Math.floor(Number(input.wholesaleMinQty ?? 5) || 5));
    const rawStock = Math.floor(Number(input.stock ?? 0));
    if (!Number.isFinite(rawStock)) throw new Error('Stok produk tidak valid.');
    if (!store.settings.allowNegativeStock && rawStock < 0) {
      throw new Error('Stok negatif tidak diizinkan oleh kebijakan toko.');
    }

    const existing = input.id
      ? this.state.products.find((p) => p.id === input.id && p.storeId === store.id)
      : undefined;

    const cleanSku = String(
      input.sku ||
        existing?.sku ||
        `${name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'PRD'}-${Math.floor(
          100 + Math.random() * 899
        )}`
    )
      .trim()
      .toUpperCase();

    const conflictSku = this.state.products.find(
      (p) => p.storeId === store.id && p.sku.toUpperCase() === cleanSku && p.id !== existing?.id
    );
    if (conflictSku) {
      throw new Error(`SKU "${cleanSku}" sudah digunakan di toko ${store.name}.`);
    }

    const barcode = typeof input.barcode === 'string' ? input.barcode.trim().slice(0, 64) : existing?.barcode;
    if (barcode) {
      const conflictBarcode = this.state.products.find(
        (p) => p.storeId === store.id && p.barcode === barcode && p.id !== existing?.id
      );
      if (conflictBarcode) {
        throw new Error(`Barcode "${barcode}" sudah dipakai produk "${conflictBarcode.name}".`);
      }
    }

    let imageFileName = existing?.imageFileName ?? null;
    if (input.removeImage) {
      imageFileName = null;
    } else if (typeof input.imageBase64 === 'string' && input.imageBase64.trim().length > 0) {
      imageFileName = this.saveImageFromBase64(input.imageBase64, 'prod');
    }

    const variants: BusinessProductVariant[] = Array.isArray(input.variants)
      ? input.variants
          .filter((v) => v && typeof v.name === 'string' && v.name.trim())
          .map((v) => ({
            name: v.name.trim().slice(0, 60),
            skuSuffix: typeof v.skuSuffix === 'string' ? v.skuSuffix.trim().slice(0, 20) : undefined,
            priceDelta: Number.isFinite(Number(v.priceDelta)) ? Math.round(Number(v.priceDelta)) : 0,
            costDelta: Number.isFinite(Number(v.costDelta)) ? Math.round(Number(v.costDelta)) : 0,
            stock:
              typeof v.stock === 'number' && Number.isFinite(v.stock)
                ? Math.max(0, Math.floor(v.stock))
                : undefined,
          }))
      : existing?.variants ?? [];

    let status: StoreProductStatus =
      input.status === 'DRAFT' || input.status === 'OUT_OF_STOCK' || input.status === 'ACTIVE'
        ? input.status
        : existing?.status || 'ACTIVE';
    if (rawStock <= 0 && status === 'ACTIVE') {
      status = 'OUT_OF_STOCK';
    } else if (rawStock > 0 && status === 'OUT_OF_STOCK' && input.status !== 'OUT_OF_STOCK') {
      status = 'ACTIVE';
    }

    const catName = String(input.category || existing?.category || 'Umum').trim().slice(0, 50) || 'Umum';
    let catObj = this.state.categories.find(
      (c) => c.storeId === store.id && (c.id === input.categoryId || c.name.toLowerCase() === catName.toLowerCase())
    );
    if (!catObj) {
      catObj = this.upsertCategory({ storeId: store.id, name: catName }, actor, role);
    }

    const now = Date.now();
    const product: BusinessProduct = {
      id: existing?.id || genId('prod'),
      storeId: store.id,
      sku: cleanSku,
      barcode: barcode || undefined,
      name: name.slice(0, 120),
      categoryId: catObj.id,
      category: catObj.name,
      unit: String(input.unit ?? existing?.unit ?? 'pcs').trim().slice(0, 20) || 'pcs',
      costPrice,
      price,
      wholesalePrice,
      wholesaleMinQty,
      stock: rawStock,
      lowStockThreshold: Math.max(
        0,
        Math.floor(
          Number(
            input.lowStockThreshold ??
              existing?.lowStockThreshold ??
              store.settings.lowStockDefaultThreshold
          )
        )
      ),
      status,
      description: String(input.description ?? existing?.description ?? '').trim().slice(0, 1000),
      variants,
      imageFileName,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    const stockBefore = existing ? existing.stock : 0;
    this.state.products = [product, ...this.state.products.filter((p) => p.id !== product.id)];

    if (!existing && product.stock !== 0) {
      this.pushStockMovement({
        storeId: store.id,
        product,
        type: 'STOCK_IN',
        qtyDelta: product.stock,
        stockBefore: 0,
        stockAfter: product.stock,
        unitCost: product.costPrice,
        reason: 'Stok awal produk baru',
        actor,
      });
    } else if (existing && product.stock !== stockBefore) {
      this.pushStockMovement({
        storeId: store.id,
        product,
        type: 'ADJUSTMENT',
        qtyDelta: product.stock - stockBefore,
        stockBefore,
        stockAfter: product.stock,
        unitCost: product.costPrice,
        reason: 'Penyesuaian stok via edit produk',
        actor,
      });
    }

    this.appendAudit(store.id, actor, role, existing ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED', 'PRODUCT', product.id, `${product.sku} - ${product.name}`);
    this.save();
    this.emitTelemetry('PRODUCT_SAVED', `Produk ${product.sku} (${product.name}) disimpan di ${store.name}.`, {
      outcome: 'SUCCESS',
      metadata: { storeId: store.id, productId: product.id, sku: product.sku, stock: product.stock },
    });
    this.checkLowStockAndNotify(store, product);
    return { ...product, variants: product.variants.map((v) => ({ ...v })) };
  }

  deleteProduct(id: string, storeId?: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'product:write');
    const cleanId = String(id ?? '').trim();
    const target = this.state.products.find((p) => p.id === cleanId && (!storeId || p.storeId === storeId));
    if (!target) return;
    this.state.products = this.state.products.filter((p) => p.id !== target.id);
    if (target.imageFileName) {
      const abs = resolveSafeSubpath(this.mediaDir, path.basename(target.imageFileName));
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
    this.appendAudit(target.storeId, actor, role, 'PRODUCT_DELETED', 'PRODUCT', target.id, `${target.sku} - ${target.name} dihapus.`);
    this.save();
  }

  findProductByQuery(query: string, storeId?: string): BusinessProduct | null {
    const sid = storeId || this.state.activeStoreId;
    const q = String(query ?? '').trim().toLowerCase();
    if (!q) return null;
    const list = this.state.products.filter((p) => p.storeId === sid);
    return (
      list.find((p) => p.sku.toLowerCase() === q || (p.barcode && p.barcode.toLowerCase() === q)) ||
      list.find((p) => p.name.toLowerCase() === q) ||
      list.find((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) ||
      null
    );
  }

  exportProductsCsv(storeId?: string): string {
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    const list = this.state.products.filter((p) => p.storeId === store.id);
    const header = ['sku', 'barcode', 'name', 'category', 'unit', 'costPrice', 'price', 'wholesalePrice', 'wholesaleMinQty', 'stock', 'lowStockThreshold', 'status'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = list.map((p) =>
      [
        p.sku,
        p.barcode ?? '',
        p.name,
        p.category,
        p.unit,
        p.costPrice,
        p.price,
        p.wholesalePrice,
        p.wholesaleMinQty,
        p.stock,
        p.lowStockThreshold,
        p.status,
      ]
        .map(esc)
        .join(',')
    );
    return [header.join(','), ...rows].join('\n');
  }

  importProductsCsv(csvText: string, storeId?: string, actor = 'owner', role: BusinessRole = 'OWNER'): { imported: number; errors: string[] } {
    this.requirePermission(role, 'product:write');
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    const lines = String(csvText ?? '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      throw new Error('CSV minimal berisi header dan 1 baris produk.');
    }
    const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
    let imported = 0;
    const errors: string[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].match(/("([^"]|"")*"|[^,]*)/g)?.filter((_, idx) => idx % 2 === 0) ?? lines[i].split(',');
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = String(cols[idx] ?? '').replace(/^"|"$/g, '').replace(/""/g, '"').trim();
      });
      try {
        const existing = row.sku
          ? this.state.products.find((p) => p.storeId === store.id && p.sku.toUpperCase() === row.sku.toUpperCase())
          : undefined;
        this.upsertProduct(
          {
            id: existing?.id,
            storeId: store.id,
            sku: row.sku || undefined,
            barcode: row.barcode || undefined,
            name: row.name,
            category: row.category || 'Umum',
            unit: row.unit || 'pcs',
            costPrice: Number(row.costprice || 0),
            price: Number(row.price || 0),
            wholesalePrice: Number(row.wholesaleprice || 0),
            wholesaleMinQty: Number(row.wholesaleminqty || 5),
            stock: Number(row.stock || 0),
            lowStockThreshold: Number(row.lowstockthreshold || store.settings.lowStockDefaultThreshold),
            status: (['ACTIVE', 'DRAFT', 'OUT_OF_STOCK'].includes((row.status || '').toUpperCase())
              ? row.status.toUpperCase()
              : 'ACTIVE') as StoreProductStatus,
          },
          actor,
          role
        );
        imported += 1;
      } catch (err) {
        errors.push(`Baris ${i + 1}: ${err instanceof Error ? err.message : 'Gagal impor'}`);
      }
    }
    return { imported, errors };
  }

  // --- Inventory Management ---
  private pushStockMovement(params: {
    storeId: string;
    product: BusinessProduct;
    variantName?: string;
    type: StockMovementType;
    qtyDelta: number;
    stockBefore: number;
    stockAfter: number;
    unitCost: number;
    reason: string;
    referenceId?: string;
    transferPairStoreId?: string;
    actor: string;
  }): StockMovementRecord {
    const rec: StockMovementRecord = {
      id: genId('stk'),
      storeId: params.storeId,
      productId: params.product.id,
      sku: params.product.sku,
      productName: params.product.name,
      variantName: params.variantName,
      type: params.type,
      qtyDelta: params.qtyDelta,
      stockBefore: params.stockBefore,
      stockAfter: params.stockAfter,
      unitCost: params.unitCost,
      reason: params.reason.trim().slice(0, 200) || params.type,
      referenceId: params.referenceId,
      transferPairStoreId: params.transferPairStoreId,
      actor: params.actor || 'system',
      createdAtMs: Date.now(),
    };
    this.state.stockMovements = [rec, ...this.state.stockMovements].slice(0, 2000);
    return rec;
  }

  private checkLowStockAndNotify(store: BusinessStore, product: BusinessProduct): void {
    if (product.stock > product.lowStockThreshold) return;
    this.emitTelemetry(
      'INVENTORY_LOW_STOCK',
      `Stok rendah "${product.name}" (${product.sku}) di ${store.name}: tersisa ${product.stock} ${product.unit}.`,
      {
        severity: product.stock <= 0 ? 'ERROR' : 'WARN',
        outcome: 'INFO',
        botId: store.assignedBotId,
        metadata: { storeId: store.id, productId: product.id, sku: product.sku, stock: product.stock, threshold: product.lowStockThreshold },
      }
    );
    this.emitAutomationHook({
      trigger: 'BUSINESS_LOW_STOCK',
      storeId: store.id,
      botId: store.assignedBotId,
      summary: `Stok rendah ${product.name} (${product.sku}): ${product.stock} ${product.unit}`,
      metadata: { storeId: store.id, sku: product.sku, stock: product.stock },
    });
    if (store.settings.whatsappNotifications.notifyOwnerLowStock && store.adminPhones.length > 0) {
      this.emitNotificationHook({
        storeId: store.id,
        botId: store.assignedBotId,
        targetPhones: store.adminPhones,
        kind: 'LOW_STOCK',
        message: `⚠️ *ALERT STOK RENDAH (${store.name})*\nProduk: *${product.name}* (${product.sku})\nSisa Stok: *${product.stock} ${product.unit}* (Batas: ${product.lowStockThreshold})`,
      });
    }
  }

  recordStockMovement(
    input: {
      storeId?: string;
      productIdOrSku: string;
      type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT';
      qty: number;
      unitCost?: number;
      reason: string;
      referenceId?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): { product: BusinessProduct; movement: StockMovementRecord } {
    this.requirePermission(role, 'inventory:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const product =
      this.state.products.find((p) => p.storeId === store.id && p.id === input.productIdOrSku) ||
      this.findProductByQuery(input.productIdOrSku, store.id);
    if (!product) throw new Error(`Produk "${input.productIdOrSku}" tidak ditemukan di toko ${store.name}.`);
    const reason = String(input.reason ?? '').trim();
    if (!reason) throw new Error('Alasan pergerakan stok wajib diisi.');

    const qtyNum = Math.floor(Number(input.qty));
    if (!Number.isFinite(qtyNum)) throw new Error('Jumlah stok tidak valid.');

    const before = product.stock;
    let delta = 0;
    if (input.type === 'STOCK_IN') {
      if (qtyNum <= 0) throw new Error('Jumlah stok masuk harus > 0.');
      delta = qtyNum;
    } else if (input.type === 'STOCK_OUT') {
      if (qtyNum <= 0) throw new Error('Jumlah stok keluar harus > 0.');
      delta = -qtyNum;
    } else {
      // ADJUSTMENT sets exact target quantity
      if (!store.settings.allowNegativeStock && qtyNum < 0) {
        throw new Error('Penyesuaian ke stok negatif ditolak oleh kebijakan toko.');
      }
      delta = qtyNum - before;
    }

    const after = before + delta;
    if (!store.settings.allowNegativeStock && after < 0) {
      throw new Error(`Stok "${product.name}" tidak mencukupi (tersedia ${before}, diminta keluar ${Math.abs(delta)}).`);
    }

    product.stock = after;
    if (typeof input.unitCost === 'number' && Number.isFinite(input.unitCost) && input.unitCost >= 0) {
      product.costPrice = Math.round(input.unitCost);
    }
    product.status = after <= 0 ? 'OUT_OF_STOCK' : product.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE';
    product.updatedAtMs = Date.now();

    const movement = this.pushStockMovement({
      storeId: store.id,
      product,
      type: input.type,
      qtyDelta: delta,
      stockBefore: before,
      stockAfter: after,
      unitCost: product.costPrice,
      reason,
      referenceId: input.referenceId,
      actor,
    });
    this.appendAudit(store.id, actor, role, `INVENTORY_${input.type}`, 'PRODUCT', product.id, `${product.sku}: ${before} -> ${after} (${reason})`);
    this.save();
    this.emitTelemetry('INVENTORY_MOVEMENT', `${input.type} ${product.sku}: ${before} -> ${after} (${reason})`, {
      outcome: 'SUCCESS',
      metadata: { storeId: store.id, sku: product.sku, before, after, type: input.type },
    });
    this.checkLowStockAndNotify(store, product);
    return { product: { ...product }, movement };
  }

  adjustProductStock(queryOrId: string, newStock: number, storeId?: string, actor = 'owner'): BusinessProduct {
    const res = this.recordStockMovement(
      {
        storeId,
        productIdOrSku: queryOrId,
        type: 'ADJUSTMENT',
        qty: newStock,
        reason: 'Penyesuaian stok cepat',
      },
      actor,
      'OWNER'
    );
    return res.product;
  }

  transferStockBetweenStores(
    input: {
      fromStoreId: string;
      toStoreId: string;
      productIdOrSku: string;
      qty: number;
      reason?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): { fromProduct: BusinessProduct; toProduct: BusinessProduct; transferId: string } {
    this.requirePermission(role, 'inventory:transfer');
    const fromStore = this.getStoreById(input.fromStoreId);
    const toStore = this.getStoreById(input.toStoreId);
    if (fromStore.id === toStore.id) throw new Error('Toko asal dan tujuan transfer harus berbeda.');
    const qty = Math.floor(Number(input.qty));
    if (!Number.isFinite(qty) || qty <= 0) throw new Error('Jumlah transfer harus > 0.');

    const src =
      this.state.products.find((p) => p.storeId === fromStore.id && p.id === input.productIdOrSku) ||
      this.findProductByQuery(input.productIdOrSku, fromStore.id);
    if (!src) throw new Error(`Produk "${input.productIdOrSku}" tidak ditemukan di ${fromStore.name}.`);
    if (!fromStore.settings.allowNegativeStock && src.stock < qty) {
      throw new Error(`Stok "${src.name}" di ${fromStore.name} hanya ${src.stock} (diminta ${qty}).`);
    }

    let dest = this.state.products.find(
      (p) => p.storeId === toStore.id && p.sku.toUpperCase() === src.sku.toUpperCase()
    );
    const now = Date.now();
    const transferId = genId('trf');
    const reason = String(input.reason ?? '').trim() || `Transfer stok ${fromStore.code} -> ${toStore.code}`;

    const srcBefore = src.stock;
    src.stock -= qty;
    src.status = src.stock <= 0 ? 'OUT_OF_STOCK' : src.status;
    src.updatedAtMs = now;
    this.pushStockMovement({
      storeId: fromStore.id,
      product: src,
      type: 'TRANSFER_OUT',
      qtyDelta: -qty,
      stockBefore: srcBefore,
      stockAfter: src.stock,
      unitCost: src.costPrice,
      reason,
      referenceId: transferId,
      transferPairStoreId: toStore.id,
      actor,
    });

    if (!dest) {
      dest = {
        ...src,
        id: genId('prod'),
        storeId: toStore.id,
        stock: 0,
        status: 'ACTIVE',
        variants: src.variants.map((v) => ({ ...v })),
        createdAtMs: now,
        updatedAtMs: now,
      };
      this.state.products.unshift(dest);
    }
    const destBefore = dest.stock;
    dest.stock += qty;
    dest.status = dest.stock > 0 && dest.status === 'OUT_OF_STOCK' ? 'ACTIVE' : dest.status;
    dest.updatedAtMs = now;
    this.pushStockMovement({
      storeId: toStore.id,
      product: dest,
      type: 'TRANSFER_IN',
      qtyDelta: qty,
      stockBefore: destBefore,
      stockAfter: dest.stock,
      unitCost: src.costPrice,
      reason,
      referenceId: transferId,
      transferPairStoreId: fromStore.id,
      actor,
    });

    this.appendAudit(fromStore.id, actor, role, 'STOCK_TRANSFER', 'PRODUCT', src.id, `Transfer ${qty} ${src.sku} ke ${toStore.name}`);
    this.save();
    this.emitTelemetry('STOCK_TRANSFER', `Transfer ${qty}x ${src.sku}: ${fromStore.name} -> ${toStore.name}`, {
      outcome: 'SUCCESS',
      metadata: { transferId, fromStoreId: fromStore.id, toStoreId: toStore.id, sku: src.sku, qty },
    });
    this.checkLowStockAndNotify(fromStore, src);
    return { fromProduct: { ...src }, toProduct: { ...dest }, transferId };
  }

  upsertSupplier(
    input: { id?: string; storeId?: string; name: string; phone: string; email?: string; address?: string; notes?: string },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessSupplier {
    this.requirePermission(role, 'inventory:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama supplier wajib diisi.');
    const existing = input.id ? this.state.suppliers.find((s) => s.id === input.id && s.storeId === store.id) : undefined;
    const now = Date.now();
    const sup: BusinessSupplier = {
      id: existing?.id || genId('sup'),
      storeId: store.id,
      name: name.slice(0, 100),
      phone: normalizePhoneDigits(input.phone ?? ''),
      email: typeof input.email === 'string' ? input.email.trim().slice(0, 100) : existing?.email,
      address: typeof input.address === 'string' ? input.address.trim().slice(0, 200) : existing?.address,
      notes: typeof input.notes === 'string' ? input.notes.trim().slice(0, 300) : existing?.notes,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.suppliers = [sup, ...this.state.suppliers.filter((s) => s.id !== sup.id)];
    this.appendAudit(store.id, actor, role, 'SUPPLIER_SAVED', 'SUPPLIER', sup.id, `Supplier "${sup.name}" disimpan.`);
    this.save();
    return { ...sup };
  }

  recordPurchase(
    input: {
      storeId?: string;
      supplierId?: string;
      supplierName?: string;
      items: Array<{ productIdOrSku: string; qty: number; unitCost: number }>;
      note?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessPurchaseRecord {
    this.requirePermission(role, 'inventory:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('Minimal 1 item pembelian stok wajib dipilih.');
    }
    const supplier = input.supplierId
      ? this.state.suppliers.find((s) => s.id === input.supplierId && s.storeId === store.id)
      : undefined;
    const supplierName = supplier?.name || String(input.supplierName ?? '').trim() || 'Supplier Umum';
    const purchaseId = genId('pur');
    const builtItems: BusinessPurchaseItem[] = [];

    for (const reqItem of input.items) {
      const qty = Math.floor(Number(reqItem.qty));
      const unitCost = Math.max(0, Math.round(Number(reqItem.unitCost)));
      if (!Number.isFinite(qty) || qty <= 0) throw new Error('Qty pembelian harus > 0.');
      const prod =
        this.state.products.find((p) => p.storeId === store.id && p.id === reqItem.productIdOrSku) ||
        this.findProductByQuery(reqItem.productIdOrSku, store.id);
      if (!prod) throw new Error(`Produk "${reqItem.productIdOrSku}" tidak ditemukan.`);
      builtItems.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        qty,
        unitCost,
        lineTotal: qty * unitCost,
      });
    }

    // Apply atomically after all items validate
    for (const item of builtItems) {
      const prod = this.state.products.find((p) => p.id === item.productId)!;
      const before = prod.stock;
      prod.stock += item.qty;
      prod.costPrice = item.unitCost;
      if (prod.stock > 0 && prod.status === 'OUT_OF_STOCK') prod.status = 'ACTIVE';
      prod.updatedAtMs = Date.now();
      this.pushStockMovement({
        storeId: store.id,
        product: prod,
        type: 'PURCHASE_IN',
        qtyDelta: item.qty,
        stockBefore: before,
        stockAfter: prod.stock,
        unitCost: item.unitCost,
        reason: `Pembelian dari ${supplierName}`,
        referenceId: purchaseId,
        actor,
      });
    }

    const totalCost = builtItems.reduce((s, i) => s + i.lineTotal, 0);
    const record: BusinessPurchaseRecord = {
      id: purchaseId,
      storeId: store.id,
      purchaseCode: genCode('PO'),
      supplierId: supplier?.id,
      supplierName,
      items: builtItems,
      totalCost,
      note: typeof input.note === 'string' ? input.note.trim().slice(0, 250) : undefined,
      actor,
      createdAtMs: Date.now(),
    };
    this.state.purchases = [record, ...this.state.purchases].slice(0, 300);
    this.appendAudit(store.id, actor, role, 'PURCHASE_RECORDED', 'PURCHASE', record.id, `${record.purchaseCode} total ${formatRupiah(totalCost)}`);
    this.save();
    return { ...record };
  }

  getInventoryValuation(storeId?: string): {
    storeId: string;
    skuCount: number;
    totalUnits: number;
    valuationAtCost: number;
    valuationAtRetail: number;
    lowStockProducts: BusinessProduct[];
  } {
    const store = storeId ? this.getStoreById(storeId) : this.getActiveStore();
    const prods = this.state.products.filter((p) => p.storeId === store.id);
    let totalUnits = 0;
    let valuationAtCost = 0;
    let valuationAtRetail = 0;
    const lowStockProducts: BusinessProduct[] = [];
    for (const p of prods) {
      const qty = Math.max(0, p.stock);
      totalUnits += qty;
      valuationAtCost += qty * (p.costPrice || 0);
      valuationAtRetail += qty * (p.price || 0);
      if (p.stock <= p.lowStockThreshold) {
        lowStockProducts.push({ ...p });
      }
    }
    return {
      storeId: store.id,
      skuCount: prods.length,
      totalUnits,
      valuationAtCost,
      valuationAtRetail,
      lowStockProducts,
    };
  }

  // --- Customer CRM ---
  upsertCustomer(
    input: {
      id?: string;
      storeId?: string;
      name: string;
      phone: string;
      address?: string;
      notes?: string;
      tags?: string[];
      segment?: CustomerSegment;
      marketingOptIn?: boolean;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessCustomer {
    this.requirePermission(role, 'customer:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const phone = normalizePhoneDigits(input.phone);
    if (!phone || phone.length < 6) throw new Error('Nomor WhatsApp pelanggan tidak valid.');
    const existing =
      (input.id && this.state.customers.find((c) => c.id === input.id && c.storeId === store.id)) ||
      this.state.customers.find((c) => c.storeId === store.id && c.phone === phone);
    const now = Date.now();
    const nextOptIn =
      typeof input.marketingOptIn === 'boolean'
        ? input.marketingOptIn
        : existing?.marketingOptIn ?? true;

    const cust: BusinessCustomer = {
      id: existing?.id || genId('cust'),
      storeId: store.id,
      name: String(input.name ?? existing?.name ?? 'Pelanggan').trim().slice(0, 100) || 'Pelanggan',
      phone,
      address: typeof input.address === 'string' ? input.address.trim().slice(0, 250) : existing?.address ?? '',
      notes: typeof input.notes === 'string' ? input.notes.trim().slice(0, 400) : existing?.notes ?? '',
      tags: Array.isArray(input.tags)
        ? Array.from(new Set(input.tags.map((t) => String(t).trim()).filter(Boolean))).slice(0, 15)
        : existing?.tags ?? [],
      segment: input.segment ?? existing?.segment ?? 'NEW',
      loyaltyPoints: existing?.loyaltyPoints ?? 0,
      totalOrders: existing?.totalOrders ?? 0,
      totalSpent: existing?.totalSpent ?? 0,
      marketingOptIn: nextOptIn,
      optOutAtMs: nextOptIn ? null : existing?.optOutAtMs ?? now,
      lastOrderAtMs: existing?.lastOrderAtMs ?? null,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.customers = [cust, ...this.state.customers.filter((c) => c.id !== cust.id)];
    this.appendAudit(store.id, actor, role, 'CUSTOMER_SAVED', 'CUSTOMER', cust.id, `${cust.name} (${maskPhoneNumber(cust.phone, true)})`);
    this.save();
    return { ...cust, tags: [...cust.tags] };
  }

  setCustomerMarketingOptIn(storeId: string, phoneRaw: string, optIn: boolean): BusinessCustomer | null {
    const phone = normalizePhoneDigits(phoneRaw);
    if (!phone) return null;
    const cust = this.state.customers.find((c) => c.storeId === storeId && c.phone === phone);
    if (!cust) return null;
    cust.marketingOptIn = optIn;
    cust.optOutAtMs = optIn ? null : Date.now();
    cust.updatedAtMs = Date.now();
    this.save();
    return { ...cust };
  }

  private touchCustomerOnOrder(
    storeId: string,
    customerName: string,
    customerPhone: string,
    orderTotal: number,
    isWholesale: boolean
  ): BusinessCustomer | null {
    const phone = normalizePhoneDigits(customerPhone);
    if (!phone || phone.length < 6) return null;
    const now = Date.now();
    let cust = this.state.customers.find((c) => c.storeId === storeId && c.phone === phone);
    if (!cust) {
      cust = {
        id: genId('cust'),
        storeId,
        name: customerName || 'Pelanggan',
        phone,
        address: '',
        notes: '',
        tags: isWholesale ? ['reseller'] : [],
        segment: isWholesale ? 'WHOLESALE' : 'NEW',
        loyaltyPoints: 0,
        totalOrders: 0,
        totalSpent: 0,
        marketingOptIn: true,
        optOutAtMs: null,
        lastOrderAtMs: null,
        createdAtMs: now,
        updatedAtMs: now,
      };
      this.state.customers.unshift(cust);
    }
    if (customerName && customerName !== 'Pelanggan') {
      cust.name = customerName.slice(0, 100);
    }
    cust.totalOrders += 1;
    cust.totalSpent += Math.max(0, Math.round(orderTotal));
    cust.loyaltyPoints += Math.floor(Math.max(0, orderTotal) / 10_000);
    cust.lastOrderAtMs = now;
    cust.updatedAtMs = now;
    if (isWholesale) {
      cust.segment = 'WHOLESALE';
    } else if (cust.totalSpent >= 2_000_000 || cust.totalOrders >= 10) {
      cust.segment = 'VIP';
    } else if (cust.totalOrders >= 2) {
      cust.segment = 'REPEAT';
    }
    return cust;
  }

  // --- Cart & Pricing Engine ---
  calculateCart(input: CartCalculationInput): CartCalculationResult {
    const store = this.getStoreById(input.storeId);
    const reseller = input.resellerId
      ? this.state.resellers.find((r) => r.id === input.resellerId && r.storeId === store.id && r.active)
      : undefined;
    const resellerRule = reseller
      ? this.state.wholesaleTiers.find((t) => t.tier === reseller.tier)
      : undefined;
    const resellerDiscountPct = reseller
      ? reseller.discountPercentOverride ?? resellerRule?.discountPercent ?? 0
      : 0;

    const lines: CartCalculationResult['items'] = [];
    const stockIssues: CartCalculationResult['stockIssues'] = [];

    for (const reqLine of input.items ?? []) {
      const qty = Math.max(1, Math.floor(Number(reqLine.qty || 1)));
      const prod =
        this.state.products.find((p) => p.storeId === store.id && p.id === reqLine.productIdOrSku) ||
        this.findProductByQuery(reqLine.productIdOrSku, store.id);
      if (!prod) {
        throw new Error(`Produk "${reqLine.productIdOrSku}" tidak ditemukan di toko ${store.name}.`);
      }

      let baseUnitPrice = prod.price;
      let costUnit = prod.costPrice || 0;
      let variantName: string | undefined;
      if (reqLine.variantName) {
        const v = prod.variants.find(
          (item) => item.name.toLowerCase() === reqLine.variantName!.trim().toLowerCase()
        );
        if (v) {
          variantName = v.name;
          baseUnitPrice = Math.max(0, prod.price + (v.priceDelta || 0));
          costUnit = Math.max(0, costUnit + (v.costDelta || 0));
        }
      }

      let effectiveUnitPrice = baseUnitPrice;
      let wholesaleApplied = false;

      // Apply wholesale tier price if reseller or quantity meets wholesaleMinQty
      if (prod.wholesalePrice > 0 && (reseller || qty >= (prod.wholesaleMinQty || 5))) {
        effectiveUnitPrice = Math.min(effectiveUnitPrice, prod.wholesalePrice);
        wholesaleApplied = true;
      } else if (reseller && resellerDiscountPct > 0) {
        effectiveUnitPrice = Math.max(0, Math.round(baseUnitPrice * (1 - resellerDiscountPct / 100)));
        wholesaleApplied = true;
      }

      const rawLineGross = effectiveUnitPrice * qty;
      const lineDiscount = Math.min(rawLineGross, Math.max(0, Math.round(Number(reqLine.manualDiscount || 0))));
      const lineTotal = Math.max(0, rawLineGross - lineDiscount);

      if (!store.settings.allowNegativeStock && prod.stock < qty) {
        stockIssues.push({
          sku: prod.sku,
          name: prod.name,
          requested: qty,
          available: prod.stock,
        });
      }

      lines.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        variantName,
        qty,
        unit: prod.unit,
        baseUnitPrice,
        effectiveUnitPrice,
        costPriceSnapshot: costUnit,
        lineDiscount,
        lineTotal,
        wholesaleApplied,
        availableStock: prod.stock,
      });
    }

    const subtotal = lines.reduce((s, l) => s + l.effectiveUnitPrice * l.qty, 0);
    const itemDiscountTotal = lines.reduce((s, l) => s + l.lineDiscount, 0);
    const netAfterItemDiscount = Math.max(0, subtotal - itemDiscountTotal);

    let promoDiscountAmount = 0;
    let appliedPromoCode: string | null = null;
    const promoRaw = String(input.promoCode ?? '').trim().toUpperCase();
    if (promoRaw) {
      const now = Date.now();
      const promo = this.state.promotions.find(
        (p) => p.storeId === store.id && p.code.toUpperCase() === promoRaw
      );
      if (!promo) throw new Error(`Kode promo "${promoRaw}" tidak ditemukan.`);
      if (!promo.active) throw new Error(`Kode promo "${promoRaw}" sedang tidak aktif.`);
      if (now < promo.validFromMs || now > promo.validUntilMs) {
        throw new Error(`Kode promo "${promoRaw}" berada di luar periode berlaku.`);
      }
      if (promo.usageLimit > 0 && promo.usedCount >= promo.usageLimit) {
        throw new Error(`Kuota penggunaan kode promo "${promoRaw}" telah habis.`);
      }
      if (netAfterItemDiscount < promo.minPurchase) {
        throw new Error(
          `Minimum belanja promo "${promoRaw}" adalah ${formatRupiah(promo.minPurchase)}.`
        );
      }
      if (promo.type === 'BUNDLE' && Array.isArray(promo.bundleProductIds) && promo.bundleProductIds.length > 0) {
        const inCartIds = new Set(lines.map((l) => l.productId));
        const hasAll = promo.bundleProductIds.every((pid) => inCartIds.has(pid));
        if (!hasAll) {
          throw new Error(`Promo bundle "${promoRaw}" memerlukan semua produk bundle ada di keranjang.`);
        }
      }
      if (promo.type === 'PERCENT') {
        promoDiscountAmount = Math.round((netAfterItemDiscount * Math.min(100, Math.max(0, promo.value))) / 100);
        if (promo.maxDiscount && promo.maxDiscount > 0) {
          promoDiscountAmount = Math.min(promoDiscountAmount, promo.maxDiscount);
        }
      } else {
        promoDiscountAmount = Math.round(Math.max(0, promo.value));
      }
      promoDiscountAmount = Math.min(netAfterItemDiscount, promoDiscountAmount);
      appliedPromoCode = promo.code;
    }

    const manualDiscountAmount = Math.min(
      Math.max(0, netAfterItemDiscount - promoDiscountAmount),
      Math.max(0, Math.round(Number(input.manualDiscountAmount || 0)))
    );
    const discountAmount = itemDiscountTotal + promoDiscountAmount + manualDiscountAmount;
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const applyTax = input.applyTax !== false;
    const taxRatePercent = applyTax ? store.settings.taxRatePercent : 0;
    const taxAmount = taxRatePercent > 0 ? Math.round((taxableBase * taxRatePercent) / 100) : 0;
    const shippingCost = Math.max(
      0,
      Math.round(
        input.shippingCost !== undefined ? Number(input.shippingCost) : store.settings.defaultShippingCost
      )
    );
    const totalAmount = taxableBase + taxAmount + shippingCost;
    const estimatedCogs = lines.reduce((s, l) => s + l.costPriceSnapshot * l.qty, 0);
    const estimatedGrossProfit = taxableBase - estimatedCogs;

    return {
      storeId: store.id,
      items: lines,
      subtotal,
      itemDiscountTotal,
      promoDiscountAmount,
      manualDiscountAmount,
      discountAmount,
      appliedPromoCode,
      taxRatePercent,
      taxAmount,
      shippingCost,
      totalAmount,
      estimatedCogs,
      estimatedGrossProfit,
      stockIssues,
      valid: lines.length > 0 && stockIssues.length === 0,
    };
  }

  // --- Orders & Stock Integrity ---
  createOrder(
    input: {
      storeId?: string;
      idempotencyKey?: string;
      channel?: BusinessOrderChannel;
      customerName: string;
      customerPhone?: string;
      resellerId?: string;
      botId?: string;
      shiftId?: string;
      items: Array<{ productIdOrSku: string; variantName?: string; qty: number; manualDiscount?: number }>;
      promoCode?: string;
      manualDiscountAmount?: number;
      shippingCost?: number;
      paymentMethod?: BusinessPaymentMethod;
      paidAmount?: number;
      cashTendered?: number;
      splitLines?: SplitPaymentLine[];
      paymentRef?: string;
      note?: string;
      allowStockOverride?: boolean;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): { order: BusinessOrder; duplicateSkipped: boolean; transaction?: BusinessTransaction } {
    this.requirePermission(role, 'order:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const idemKey = String(input.idempotencyKey ?? '').trim();
    if (idemKey) {
      const prev = this.state.processedIdempotencyKeys[`${store.id}:${idemKey}`];
      if (prev && prev.kind === 'ORDER') {
        const existingOrder = this.state.orders.find((o) => o.id === prev.entityId);
        if (existingOrder) {
          return { order: { ...existingOrder }, duplicateSkipped: true };
        }
      }
    }

    const channel: BusinessOrderChannel = input.channel ?? 'ONLINE';
    const rawPhone = normalizePhoneDigits(input.customerPhone ?? '');
    if (channel !== 'POS' && (!rawPhone || rawPhone.length < 6)) {
      throw new Error('Nomor WhatsApp pelanggan wajib diisi dengan format valid.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('Minimal 1 item produk wajib dipilih untuk membuat pesanan.');
    }

    const cart = this.calculateCart({
      storeId: store.id,
      items: input.items,
      promoCode: input.promoCode,
      resellerId: input.resellerId,
      manualDiscountAmount: input.manualDiscountAmount,
      shippingCost: input.shippingCost,
    });

    if (!input.allowStockOverride && cart.stockIssues.length > 0) {
      const first = cart.stockIssues[0];
      throw new Error(`Stok produk "${first.name}" tersisa ${first.available} (diminta ${first.requested}).`);
    }

    const orderId = genId('ord');
    const orderCode = genCode('ORD');
    const now = Date.now();

    // Deduct stock atomically after validation
    const builtItems: BusinessOrderItem[] = [];
    for (const line of cart.items) {
      const prod = this.state.products.find((p) => p.id === line.productId)!;
      const before = prod.stock;
      prod.stock -= line.qty;
      if (prod.stock <= 0 && prod.status === 'ACTIVE') {
        prod.status = 'OUT_OF_STOCK';
      }
      prod.updatedAtMs = now;
      this.pushStockMovement({
        storeId: store.id,
        product: prod,
        variantName: line.variantName,
        type: 'SALE',
        qtyDelta: -line.qty,
        stockBefore: before,
        stockAfter: prod.stock,
        unitCost: line.costPriceSnapshot,
        reason: `Penjualan ${orderCode} (${channel})`,
        referenceId: orderId,
        actor,
      });

      builtItems.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        variantName: line.variantName,
        qty: line.qty,
        unit: line.unit,
        unitPrice: line.effectiveUnitPrice,
        costPriceSnapshot: line.costPriceSnapshot,
        discountAmount: line.lineDiscount,
        lineTotal: line.lineTotal,
      });
    }

    if (cart.appliedPromoCode) {
      const promo = this.state.promotions.find(
        (p) => p.storeId === store.id && p.code === cart.appliedPromoCode
      );
      if (promo) {
        promo.usedCount += 1;
        promo.updatedAtMs = now;
      }
    }

    const customerName = String(input.customerName ?? '').trim() || (channel === 'POS' ? 'Pelanggan Toko' : 'Pelanggan');
    const touchedCustomer = rawPhone
      ? this.touchCustomerOnOrder(
          store.id,
          customerName,
          rawPhone,
          cart.totalAmount,
          Boolean(input.resellerId || channel === 'WHOLESALE')
        )
      : null;

    if (input.resellerId) {
      const res = this.state.resellers.find((r) => r.id === input.resellerId && r.storeId === store.id);
      if (res) {
        res.totalOrders += 1;
        res.totalPurchased += cart.totalAmount;
        if (input.paymentMethod === 'CREDIT') {
          res.currentBalance += cart.totalAmount;
        }
        res.updatedAtMs = now;
      }
    }

    const initialWorkflowStatus: BusinessOrderWorkflowStatus =
      channel === 'POS' && (input.paidAmount ?? 0) >= cart.totalAmount ? 'COMPLETED' : 'PENDING';
    const paymentMethod: BusinessPaymentMethod = input.paymentMethod ?? (channel === 'POS' ? 'CASH' : 'QRIS');

    const order: BusinessOrder = {
      id: orderId,
      storeId: store.id,
      orderCode,
      idempotencyKey: idemKey || undefined,
      channel,
      customerId: touchedCustomer?.id,
      customerName,
      customerPhone: rawPhone,
      resellerId: input.resellerId,
      botId: input.botId || store.assignedBotId || 'default',
      shiftId: input.shiftId,
      items: builtItems,
      subtotal: cart.subtotal,
      discountAmount: cart.discountAmount,
      promoCode: cart.appliedPromoCode ?? undefined,
      taxAmount: cart.taxAmount,
      shippingCost: cart.shippingCost,
      totalAmount: cart.totalAmount,
      paidAmount: 0,
      cogsTotal: cart.estimatedCogs,
      orderStatus: initialWorkflowStatus,
      legacyOrderStatus: mapWorkflowToLegacyOrderStatus(initialWorkflowStatus),
      paymentStatus: 'UNPAID',
      legacyPaymentStatus: 'UNPAID',
      paymentMethod,
      paymentRef: input.paymentRef,
      note: typeof input.note === 'string' ? input.note.trim().slice(0, 300) : undefined,
      history: [
        {
          atMs: now,
          note: `Pesanan dibuat via ${channel}`,
          orderStatus: initialWorkflowStatus,
          legacyOrderStatus: mapWorkflowToLegacyOrderStatus(initialWorkflowStatus),
          paymentStatus: 'UNPAID',
          actor,
        },
      ],
      createdAtMs: now,
      updatedAtMs: now,
    };

    this.state.orders = [order, ...this.state.orders].slice(0, 1000);
    if (idemKey) {
      this.state.processedIdempotencyKeys[`${store.id}:${idemKey}`] = {
        kind: 'ORDER',
        entityId: order.id,
        atMs: now,
      };
    }

    let createdTx: BusinessTransaction | undefined;
    if (typeof input.paidAmount === 'number' && input.paidAmount > 0) {
      createdTx = this.recordTransactionInternal(order, {
        amount: input.paidAmount,
        method: paymentMethod,
        cashTendered: input.cashTendered,
        splitLines: input.splitLines,
        reference: input.paymentRef,
        shiftId: input.shiftId,
        actor,
        note: `Pembayaran awal (${channel})`,
      });
    }

    this.appendAudit(store.id, actor, role, 'ORDER_CREATED', 'ORDER', order.id, `${order.orderCode} (${channel}) total ${formatRupiah(order.totalAmount)}`);
    this.save();

    this.logger.push(
      'SUCCESS',
      'STORE',
      `[${store.code}] Pesanan ${order.orderCode} (${channel}) ${rawPhone ? maskPhoneNumber(rawPhone, true) : customerName} total ${formatRupiah(order.totalAmount)}.`
    );
    this.emitTelemetry('ORDER_CREATED', `Order ${order.orderCode} (${channel}) dibuat: ${formatRupiah(order.totalAmount)}`, {
      outcome: 'SUCCESS',
      botId: order.botId,
      metadata: { storeId: store.id, orderCode: order.orderCode, channel, totalAmount: order.totalAmount },
    });
    this.emitAutomationHook({
      trigger: 'BUSINESS_ORDER_CREATED',
      storeId: store.id,
      botId: order.botId,
      summary: `Order baru ${order.orderCode} senilai ${formatRupiah(order.totalAmount)}`,
      metadata: { storeId: store.id, orderCode: order.orderCode, totalAmount: order.totalAmount, channel },
    });

    for (const line of builtItems) {
      const prod = this.state.products.find((p) => p.id === line.productId);
      if (prod) this.checkLowStockAndNotify(store, prod);
    }

    if (store.settings.whatsappNotifications.notifyOwnerNewOrder && store.adminPhones.length > 0 && channel !== 'POS') {
      this.emitNotificationHook({
        storeId: store.id,
        botId: order.botId,
        targetPhones: store.adminPhones,
        kind: 'NEW_ORDER_OWNER',
        message: `🛒 *PESANAN BARU ${order.orderCode}*\nToko: ${store.name}\nPelanggan: ${order.customerName}\nTotal: *${formatRupiah(order.totalAmount)}*\nStatus: ${order.orderStatus} · Bayar: ${order.paymentStatus}`,
      });
    }

    return { order: { ...order }, duplicateSkipped: false, transaction: createdTx };
  }

  updateOrderStatus(
    idOrCode: string,
    patch: {
      storeId?: string;
      orderStatus?: BusinessOrderWorkflowStatus | StoreOrderStatus;
      paymentStatus?: BusinessPaymentStatus | StorePaymentStatus;
      paymentRef?: string;
      note?: string;
      forceTransition?: boolean;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessOrder {
    this.requirePermission(role, 'order:write');
    const q = String(idOrCode ?? '').trim().toUpperCase();
    const order = this.state.orders.find(
      (o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q
    );
    if (!order) {
      throw new Error(`Pesanan "${idOrCode}" tidak ditemukan.`);
    }
    if (patch.storeId && order.storeId !== patch.storeId) {
      throw new Error(`Akses ditolak: pesanan ${order.orderCode} bukan milik toko "${patch.storeId}".`);
    }

    const prevStatus = order.orderStatus;
    const nextOrderStatus: BusinessOrderWorkflowStatus = patch.orderStatus
      ? mapLegacyToWorkflowOrderStatus(patch.orderStatus)
      : order.orderStatus;

    if (nextOrderStatus !== prevStatus && !patch.forceTransition) {
      const allowed = ALLOWED_ORDER_TRANSITIONS[prevStatus] ?? [];
      if (!allowed.includes(nextOrderStatus)) {
        throw new Error(
          `Transisi status pesanan tidak valid: ${prevStatus} -> ${nextOrderStatus}.`
        );
      }
    }

    const nextPaymentStatus: BusinessPaymentStatus = patch.paymentStatus
      ? (String(patch.paymentStatus).toUpperCase() as BusinessPaymentStatus)
      : order.paymentStatus;

    // Auto-restock at most once when transitioning into CANCELLED from active state
    if (
      !order.stockRestocked &&
      prevStatus !== 'CANCELLED' &&
      prevStatus !== 'REFUNDED' &&
      nextOrderStatus === 'CANCELLED'
    ) {
      for (const item of order.items) {
        const prod = this.state.products.find((p) => p.id === item.productId && p.storeId === order.storeId);
        if (prod) {
          const before = prod.stock;
          prod.stock += item.qty;
          if (prod.stock > 0 && prod.status === 'OUT_OF_STOCK') {
            prod.status = 'ACTIVE';
          }
          prod.updatedAtMs = Date.now();
          this.pushStockMovement({
            storeId: order.storeId,
            product: prod,
            variantName: item.variantName,
            type: 'CANCEL_RESTOCK',
            qtyDelta: item.qty,
            stockBefore: before,
            stockAfter: prod.stock,
            unitCost: item.costPriceSnapshot,
            reason: `Restock pembatalan ${order.orderCode}`,
            referenceId: order.id,
            actor,
          });
        }
      }
      order.stockRestocked = true;
    }

    order.orderStatus = nextOrderStatus;
    order.legacyOrderStatus = mapWorkflowToLegacyOrderStatus(nextOrderStatus);
    order.paymentStatus = nextPaymentStatus;
    order.legacyPaymentStatus = mapPaymentToLegacyStatus(nextPaymentStatus);
    if (nextPaymentStatus === 'PAID' && order.paidAmount < order.totalAmount) {
      order.paidAmount = order.totalAmount;
    }
    if (patch.paymentRef) order.paymentRef = patch.paymentRef;
    if (patch.note) order.note = patch.note;
    const now = Date.now();
    order.updatedAtMs = now;
    order.history.unshift({
      atMs: now,
      note: patch.note || `Status -> ${nextOrderStatus} / Pembayaran -> ${nextPaymentStatus}`,
      orderStatus: nextOrderStatus,
      legacyOrderStatus: order.legacyOrderStatus,
      paymentStatus: nextPaymentStatus,
      actor,
    });

    this.appendAudit(order.storeId, actor, role, 'ORDER_STATUS_UPDATED', 'ORDER', order.id, `${order.orderCode}: ${prevStatus} -> ${nextOrderStatus} (${nextPaymentStatus})`);
    this.save();

    this.emitTelemetry('ORDER_UPDATED', `Order ${order.orderCode} diperbarui (${nextOrderStatus} / ${nextPaymentStatus}).`, {
      outcome: 'SUCCESS',
      botId: order.botId,
      metadata: { orderCode: order.orderCode, orderStatus: nextOrderStatus, paymentStatus: nextPaymentStatus },
    });

    const store = this.getStoreById(order.storeId);
    if (
      store.settings.whatsappNotifications.notifyCustomerOrderStatus &&
      order.customerPhone &&
      order.channel !== 'POS' &&
      prevStatus !== nextOrderStatus
    ) {
      this.emitNotificationHook({
        storeId: store.id,
        botId: order.botId,
        targetPhones: [order.customerPhone],
        kind: 'CUSTOMER_ORDER_STATUS',
        message: `📦 *UPDATE PESANAN ${order.orderCode}*\nToko: ${store.name}\nStatus Pesanan: *${nextOrderStatus}*\nPembayaran: *${nextPaymentStatus}*\nTotal: ${formatRupiah(order.totalAmount)}`,
      });
    }

    return { ...order };
  }

  private recordTransactionInternal(
    order: BusinessOrder,
    input: {
      idempotencyKey?: string;
      method: BusinessPaymentMethod;
      amount: number;
      cashTendered?: number;
      splitLines?: SplitPaymentLine[];
      reference?: string;
      shiftId?: string;
      actor: string;
      note?: string;
    }
  ): BusinessTransaction {
    const amount = Math.max(0, Math.round(Number(input.amount)));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Nominal pembayaran harus lebih dari 0.');
    }
    if (input.method === 'SPLIT') {
      if (!Array.isArray(input.splitLines) || input.splitLines.length < 2) {
        throw new Error('Split payment memerlukan minimal 2 metode pembayaran.');
      }
      const splitSum = input.splitLines.reduce((s, l) => s + Math.round(Number(l.amount || 0)), 0);
      if (splitSum !== amount) {
        throw new Error(`Total split payment (${formatRupiah(splitSum)}) tidak sama dengan nominal (${formatRupiah(amount)}).`);
      }
    }

    const now = Date.now();
    const cashTendered =
      input.method === 'CASH' && typeof input.cashTendered === 'number'
        ? Math.max(amount, Math.round(input.cashTendered))
        : undefined;
    const changeAmount = cashTendered !== undefined ? cashTendered - amount : undefined;

    const tx: BusinessTransaction = {
      id: genId('tx'),
      storeId: order.storeId,
      txCode: genCode('TRX'),
      orderId: order.id,
      orderCode: order.orderCode,
      idempotencyKey: input.idempotencyKey,
      type: 'PAYMENT',
      method: input.method,
      amount,
      cashTendered,
      changeAmount,
      splitLines: input.splitLines,
      reference: input.reference,
      status: 'RECORDED',
      shiftId: input.shiftId || order.shiftId,
      actor: input.actor || 'owner',
      note: input.note,
      createdAtMs: now,
    };

    this.state.transactions = [tx, ...this.state.transactions].slice(0, 1500);
    if (input.idempotencyKey) {
      this.state.processedIdempotencyKeys[`${order.storeId}:tx:${input.idempotencyKey}`] = {
        kind: 'TX',
        entityId: tx.id,
        atMs: now,
      };
    }

    order.paidAmount = Math.min(order.totalAmount, order.paidAmount + amount);
    const prevPay = order.paymentStatus;
    if (order.paidAmount >= order.totalAmount) {
      order.paymentStatus = 'PAID';
      order.legacyPaymentStatus = 'PAID';
      if (order.orderStatus === 'PENDING') {
        order.orderStatus = order.channel === 'POS' ? 'COMPLETED' : 'PROCESSING';
        order.legacyOrderStatus = mapWorkflowToLegacyOrderStatus(order.orderStatus);
      }
    } else {
      order.paymentStatus = 'PARTIAL';
      order.legacyPaymentStatus = 'PENDING';
    }
    order.paymentMethod = input.method;
    if (input.reference) order.paymentRef = input.reference;
    order.updatedAtMs = now;
    order.history.unshift({
      atMs: now,
      note: `Pembayaran ${formatRupiah(amount)} via ${input.method} (${tx.txCode})`,
      orderStatus: order.orderStatus,
      legacyOrderStatus: order.legacyOrderStatus,
      paymentStatus: order.paymentStatus,
      actor: input.actor,
    });

    // Update shift cash ledger if shiftId attached
    const shiftId = tx.shiftId;
    if (shiftId) {
      const shift = this.state.shifts.find((s) => s.id === shiftId && s.status === 'OPEN');
      if (shift) {
        shift.transactionCount += 1;
        if (input.method === 'CASH') {
          shift.cashSalesTotal += amount;
        } else if (input.method === 'SPLIT' && input.splitLines) {
          for (const line of input.splitLines) {
            if (line.method === 'CASH') shift.cashSalesTotal += line.amount;
            else shift.nonCashSalesTotal += line.amount;
          }
        } else {
          shift.nonCashSalesTotal += amount;
        }
        shift.expectedClosingCash = shift.openingCash + shift.cashSalesTotal - shift.refundCashTotal;
      }
    }

    if (prevPay !== 'PAID' && order.paymentStatus === 'PAID') {
      this.emitTelemetry('PAYMENT_PAID', `Pembayaran lunas ${order.orderCode} (${formatRupiah(order.totalAmount)}) via ${input.method}.`, {
        outcome: 'SUCCESS',
        botId: order.botId,
        metadata: { orderCode: order.orderCode, txCode: tx.txCode, method: input.method, amount: order.totalAmount },
      });
      this.emitAutomationHook({
        trigger: 'BUSINESS_PAYMENT_PAID',
        storeId: order.storeId,
        botId: order.botId,
        summary: `Pembayaran lunas ${order.orderCode} (${formatRupiah(order.totalAmount)})`,
        metadata: { orderCode: order.orderCode, txCode: tx.txCode, method: input.method },
      });
    }

    return tx;
  }

  recordTransaction(
    input: {
      storeId?: string;
      orderIdOrCode: string;
      idempotencyKey?: string;
      method: BusinessPaymentMethod;
      amount: number;
      cashTendered?: number;
      splitLines?: SplitPaymentLine[];
      reference?: string;
      shiftId?: string;
      note?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): { transaction: BusinessTransaction; order: BusinessOrder; duplicateSkipped: boolean } {
    this.requirePermission(role, 'order:write');
    const q = String(input.orderIdOrCode ?? '').trim().toUpperCase();
    const order = this.state.orders.find(
      (o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q
    );
    if (!order) throw new Error(`Pesanan "${input.orderIdOrCode}" tidak ditemukan.`);
    if (input.storeId && order.storeId !== input.storeId) {
      throw new Error(`Akses ditolak: pesanan ${order.orderCode} bukan milik toko "${input.storeId}".`);
    }
    if (order.orderStatus === 'CANCELLED' || order.orderStatus === 'REFUNDED') {
      throw new Error(`Pesanan ${order.orderCode} berstatus ${order.orderStatus} dan tidak menerima pembayaran.`);
    }

    const idemKey = String(input.idempotencyKey ?? '').trim();
    if (idemKey) {
      const prev = this.state.processedIdempotencyKeys[`${order.storeId}:tx:${idemKey}`];
      if (prev && prev.kind === 'TX') {
        const existingTx = this.state.transactions.find((t) => t.id === prev.entityId);
        if (existingTx) {
          return { transaction: { ...existingTx }, order: { ...order }, duplicateSkipped: true };
        }
      }
    }

    const tx = this.recordTransactionInternal(order, {
      idempotencyKey: idemKey || undefined,
      method: input.method,
      amount: input.amount,
      cashTendered: input.cashTendered,
      splitLines: input.splitLines,
      reference: input.reference,
      shiftId: input.shiftId,
      actor,
      note: input.note,
    });
    this.appendAudit(order.storeId, actor, role, 'PAYMENT_RECORDED', 'TRANSACTION', tx.id, `${tx.txCode} untuk ${order.orderCode}: ${formatRupiah(tx.amount)}`);
    this.save();

    const store = this.getStoreById(order.storeId);
    if (
      store.settings.whatsappNotifications.notifyCustomerPaymentStatus &&
      order.customerPhone &&
      order.channel !== 'POS'
    ) {
      this.emitNotificationHook({
        storeId: store.id,
        botId: order.botId,
        targetPhones: [order.customerPhone],
        kind: 'CUSTOMER_PAYMENT_STATUS',
        message: `💳 *PEMBAYARAN TERCATAT (${order.orderCode})*\nNominal: ${formatRupiah(tx.amount)} (${tx.method})\nStatus Pembayaran: *${order.paymentStatus}*\nRef: ${tx.txCode}`,
      });
    }

    return { transaction: { ...tx }, order: { ...order }, duplicateSkipped: false };
  }

  processRefund(
    input: {
      storeId?: string;
      orderIdOrCode: string;
      amount?: number;
      method?: BusinessPaymentMethod;
      restockItems?: boolean;
      reason: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): { transaction: BusinessTransaction; order: BusinessOrder } {
    this.requirePermission(role, 'transaction:refund');
    const q = String(input.orderIdOrCode ?? '').trim().toUpperCase();
    const order = this.state.orders.find(
      (o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q
    );
    if (!order) throw new Error(`Pesanan "${input.orderIdOrCode}" tidak ditemukan.`);
    if (input.storeId && order.storeId !== input.storeId) {
      throw new Error(`Akses ditolak: pesanan ${order.orderCode} bukan milik toko "${input.storeId}".`);
    }
    if (order.orderStatus === 'REFUNDED') {
      throw new Error(`Pesanan ${order.orderCode} sudah pernah direfund.`);
    }
    const reason = String(input.reason ?? '').trim();
    if (!reason) throw new Error('Alasan refund wajib diisi.');

    const maxRefundable = Math.max(0, order.paidAmount);
    if (maxRefundable <= 0) {
      throw new Error(`Pesanan ${order.orderCode} belum memiliki pembayaran tercatat untuk direfund.`);
    }
    const refundAmount =
      input.amount !== undefined
        ? Math.min(maxRefundable, Math.max(1, Math.round(Number(input.amount))))
        : maxRefundable;

    const now = Date.now();
    const method = input.method ?? order.paymentMethod ?? 'CASH';
    const tx: BusinessTransaction = {
      id: genId('tx'),
      storeId: order.storeId,
      txCode: genCode('RFD'),
      orderId: order.id,
      orderCode: order.orderCode,
      type: 'REFUND',
      method,
      amount: refundAmount,
      status: 'RECORDED',
      shiftId: order.shiftId,
      actor,
      note: reason,
      createdAtMs: now,
    };
    this.state.transactions = [tx, ...this.state.transactions].slice(0, 1500);
    order.paidAmount = Math.max(0, order.paidAmount - refundAmount);
    order.refundedAmount = (order.refundedAmount ?? 0) + refundAmount;
    if (order.paidAmount === 0) {
      order.orderStatus = 'REFUNDED';
      order.legacyOrderStatus = 'CANCELLED';
      order.paymentStatus = 'REFUNDED';
      order.legacyPaymentStatus = 'EXPIRED';
    } else {
      order.paymentStatus = 'PARTIAL';
      order.legacyPaymentStatus = 'PENDING';
    }

    if (input.restockItems && !order.stockRestocked) {
      for (const item of order.items) {
        const prod = this.state.products.find((p) => p.id === item.productId && p.storeId === order.storeId);
        if (prod) {
          const before = prod.stock;
          prod.stock += item.qty;
          if (prod.stock > 0 && prod.status === 'OUT_OF_STOCK') prod.status = 'ACTIVE';
          prod.updatedAtMs = now;
          this.pushStockMovement({
            storeId: order.storeId,
            product: prod,
            variantName: item.variantName,
            type: 'REFUND_RESTOCK',
            qtyDelta: item.qty,
            stockBefore: before,
            stockAfter: prod.stock,
            unitCost: item.costPriceSnapshot,
            reason: `Restock refund ${order.orderCode}: ${reason}`,
            referenceId: tx.id,
            actor,
          });
        }
      }
      order.stockRestocked = true;
    }

    if (order.shiftId && method === 'CASH') {
      const shift = this.state.shifts.find((s) => s.id === order.shiftId && s.status === 'OPEN');
      if (shift) {
        shift.refundCashTotal += refundAmount;
        shift.expectedClosingCash = shift.openingCash + shift.cashSalesTotal - shift.refundCashTotal;
      }
    }

    order.updatedAtMs = now;
    order.history.unshift({
      atMs: now,
      note: `Refund ${formatRupiah(refundAmount)} (${reason})${input.restockItems ? ' + restock' : ''}`,
      orderStatus: order.orderStatus,
      legacyOrderStatus: order.legacyOrderStatus,
      paymentStatus: order.paymentStatus,
      actor,
    });

    this.appendAudit(order.storeId, actor, role, 'ORDER_REFUNDED', 'ORDER', order.id, `Refund ${order.orderCode} ${formatRupiah(refundAmount)}`);
    this.save();
    this.emitTelemetry('PAYMENT_REFUND', `Refund ${order.orderCode}: ${formatRupiah(refundAmount)} (${reason})`, {
      severity: 'WARN',
      outcome: 'SUCCESS',
      metadata: { orderCode: order.orderCode, refundAmount, restockItems: Boolean(input.restockItems) },
    });
    return { transaction: { ...tx }, order: { ...order } };
  }

  markOrderPaidByRef(orderCodeOrId: string, paymentRef: string): boolean {
    const clean = String(orderCodeOrId ?? '').trim().toUpperCase();
    if (!clean) return false;
    const order = this.state.orders.find(
      (o) => o.orderCode.toUpperCase() === clean || o.id.toUpperCase() === clean
    );
    if (!order) return false;
    const idemKey = `qris_webhook:${paymentRef}:${order.orderCode}`;
    const remaining = Math.max(0, order.totalAmount - order.paidAmount);
    if (remaining <= 0) return true;
    this.recordTransaction(
      {
        storeId: order.storeId,
        orderIdOrCode: order.id,
        idempotencyKey: idemKey,
        method: 'QRIS',
        amount: remaining,
        reference: paymentRef,
        note: `Pembayaran QRIS terverifikasi (ref: ${paymentRef})`,
      },
      'payment-webhook',
      'ADMIN'
    );
    return true;
  }

  deleteOrder(id: string, storeId?: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'order:write');
    const cleanId = String(id ?? '').trim();
    const target = this.state.orders.find((o) => o.id === cleanId || o.orderCode === cleanId);
    if (!target) return;
    if (storeId && target.storeId !== storeId) {
      throw new Error(`Akses ditolak: pesanan ${target.orderCode} bukan milik toko "${storeId}".`);
    }
    this.state.orders = this.state.orders.filter((o) => o.id !== target.id);
    this.appendAudit(target.storeId, actor, role, 'ORDER_DELETED', 'ORDER', target.id, `${target.orderCode} dihapus.`);
    this.save();
  }

  buildReceiptText(orderIdOrCode: string): string {
    const q = String(orderIdOrCode ?? '').trim().toUpperCase();
    const order = this.state.orders.find((o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q);
    if (!order) throw new Error(`Pesanan "${orderIdOrCode}" tidak ditemukan.`);
    const store = this.getStoreById(order.storeId);
    const lines = [
      `==============================`,
      `${store.name.toUpperCase()}`,
      store.address ? store.address : '',
      store.phoneNumber ? `Telp/WA: ${store.phoneNumber}` : '',
      `==============================`,
      `No Order : ${order.orderCode}`,
      `Tanggal  : ${new Date(order.createdAtMs).toLocaleString('id-ID')}`,
      `Kanal    : ${order.channel}`,
      `Pelanggan: ${order.customerName}`,
      `------------------------------`,
      ...order.items.map(
        (it) =>
          `${it.name}${it.variantName ? ` (${it.variantName})` : ''}\n  ${it.qty} x ${formatRupiah(it.unitPrice)} = ${formatRupiah(it.lineTotal)}`
      ),
      `------------------------------`,
      `Subtotal : ${formatRupiah(order.subtotal)}`,
      order.discountAmount > 0 ? `Diskon   : -${formatRupiah(order.discountAmount)}` : '',
      order.taxAmount > 0 ? `Pajak    : ${formatRupiah(order.taxAmount)}` : '',
      order.shippingCost > 0 ? `Ongkir   : ${formatRupiah(order.shippingCost)}` : '',
      `TOTAL    : ${formatRupiah(order.totalAmount)}`,
      `Bayar    : ${formatRupiah(order.paidAmount)} (${order.paymentMethod} - ${order.paymentStatus})`,
      `==============================`,
      store.settings.receiptFooter || 'Terima kasih!',
    ];
    return lines.filter(Boolean).join('\n');
  }

  // --- POS Shifts & Offline Sync ---
  openCashierShift(
    input: { storeId?: string; cashierName: string; openingCash: number },
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): CashierShift {
    this.requirePermission(role, 'pos:shift');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const existingOpen = this.state.shifts.find((s) => s.storeId === store.id && s.status === 'OPEN');
    if (existingOpen) {
      throw new Error(`Shift kasir "${existingOpen.cashierName}" masih terbuka. Tutup shift sebelumnya terlebih dahulu.`);
    }
    const openingCash = Math.max(0, Math.round(Number(input.openingCash || 0)));
    const shift: CashierShift = {
      id: genId('shf'),
      storeId: store.id,
      cashierName: String(input.cashierName ?? '').trim() || actor || 'Kasir',
      status: 'OPEN',
      openingCash,
      cashSalesTotal: 0,
      nonCashSalesTotal: 0,
      refundCashTotal: 0,
      expectedClosingCash: openingCash,
      actualClosingCash: null,
      variance: null,
      transactionCount: 0,
      openedAtMs: Date.now(),
      closedAtMs: null,
    };
    this.state.shifts = [shift, ...this.state.shifts].slice(0, 150);
    this.appendAudit(store.id, actor, role, 'SHIFT_OPENED', 'SHIFT', shift.id, `Shift ${shift.cashierName} dibuka modal ${formatRupiah(openingCash)}`);
    this.save();
    this.emitTelemetry('POS_SHIFT_OPENED', `Shift kasir "${shift.cashierName}" dibuka di ${store.name}.`, {
      outcome: 'SUCCESS',
      metadata: { storeId: store.id, shiftId: shift.id, openingCash },
    });
    return { ...shift };
  }

  closeCashierShift(
    shiftId: string,
    input: { actualClosingCash: number; closingNote?: string },
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): CashierShift {
    this.requirePermission(role, 'pos:shift');
    const shift = this.state.shifts.find((s) => s.id === shiftId);
    if (!shift) throw new Error('Shift kasir tidak ditemukan.');
    if (shift.status === 'CLOSED') throw new Error('Shift kasir sudah ditutup.');
    const actual = Math.max(0, Math.round(Number(input.actualClosingCash || 0)));
    shift.status = 'CLOSED';
    shift.actualClosingCash = actual;
    shift.variance = actual - shift.expectedClosingCash;
    shift.closedAtMs = Date.now();
    shift.closingNote = typeof input.closingNote === 'string' ? input.closingNote.trim().slice(0, 250) : undefined;
    this.appendAudit(
      shift.storeId,
      actor,
      role,
      'SHIFT_CLOSED',
      'SHIFT',
      shift.id,
      `Shift ${shift.cashierName} ditutup. Selisih kas: ${formatRupiah(shift.variance)}`
    );
    this.save();
    this.emitTelemetry('POS_SHIFT_CLOSED', `Shift kasir "${shift.cashierName}" ditutup (selisih ${formatRupiah(shift.variance)}).`, {
      severity: shift.variance !== 0 ? 'WARN' : 'INFO',
      outcome: 'SUCCESS',
      metadata: { shiftId: shift.id, expected: shift.expectedClosingCash, actual, variance: shift.variance },
    });
    return { ...shift };
  }

  syncOfflinePosBatch(
    items: OfflinePosSyncItem[],
    actor = 'cashier',
    role: BusinessRole = 'CASHIER'
  ): { outcomes: OfflinePosSyncOutcome[]; syncedCount: number; conflictCount: number; duplicateCount: number } {
    this.requirePermission(role, 'pos:operate');
    const outcomes: OfflinePosSyncOutcome[] = [];
    let syncedCount = 0;
    let conflictCount = 0;
    let duplicateCount = 0;

    for (const item of items ?? []) {
      const idemKey = String(item.idempotencyKey || item.clientTxId || '').trim();
      if (!idemKey) {
        outcomes.push({
          clientTxId: item.clientTxId,
          idempotencyKey: '',
          status: 'FAILED',
          error: 'idempotencyKey wajib ada untuk sinkronisasi POS offline.',
        });
        continue;
      }

      if (item.conflictResolution === 'DISCARD') {
        outcomes.push({
          clientTxId: item.clientTxId,
          idempotencyKey: idemKey,
          status: 'DISCARDED',
        });
        continue;
      }

      try {
        const store = this.getStoreById(item.storeId);
        const existingKey = this.state.processedIdempotencyKeys[`${store.id}:${idemKey}`];
        if (existingKey && existingKey.kind === 'ORDER') {
          const ord = this.state.orders.find((o) => o.id === existingKey.entityId);
          duplicateCount += 1;
          outcomes.push({
            clientTxId: item.clientTxId,
            idempotencyKey: idemKey,
            status: 'DUPLICATE_SKIPPED',
            orderId: ord?.id,
            orderCode: ord?.orderCode,
          });
          continue;
        }

        let effectiveItems = item.items;
        if (item.conflictResolution === 'ADJUST_QTY') {
          effectiveItems = item.items
            .map((line) => {
              const prod =
                this.state.products.find((p) => p.storeId === store.id && p.id === line.productIdOrSku) ||
                this.findProductByQuery(line.productIdOrSku, store.id);
              if (!prod || prod.stock <= 0) return null;
              return { ...line, qty: Math.min(line.qty, prod.stock) };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
          if (effectiveItems.length === 0) {
            outcomes.push({
              clientTxId: item.clientTxId,
              idempotencyKey: idemKey,
              status: 'CONFLICT',
              conflictReason: 'Semua produk dalam transaksi offline kehabisan stok saat ini.',
            });
            conflictCount += 1;
            continue;
          }
        }

        const cart = this.calculateCart({
          storeId: store.id,
          items: effectiveItems,
          promoCode: item.promoCode,
          manualDiscountAmount: item.manualDiscountAmount,
          shippingCost: item.shippingCost,
        });

        if (cart.stockIssues.length > 0 && item.conflictResolution !== 'FORCE_APPLY') {
          conflictCount += 1;
          outcomes.push({
            clientTxId: item.clientTxId,
            idempotencyKey: idemKey,
            status: 'CONFLICT',
            conflictReason: `Stok berubah saat offline (${cart.stockIssues[0].name}: diminta ${cart.stockIssues[0].requested}, tersisa ${cart.stockIssues[0].available}).`,
            conflictDetails: cart.stockIssues,
          });
          continue;
        }

        const created = this.createOrder(
          {
            storeId: store.id,
            idempotencyKey: idemKey,
            channel: 'POS',
            customerName: item.customerName || 'Pelanggan POS Offline',
            customerPhone: item.customerPhone,
            shiftId: item.shiftId,
            items: effectiveItems,
            promoCode: item.promoCode,
            manualDiscountAmount: item.manualDiscountAmount,
            shippingCost: item.shippingCost,
            paymentMethod: item.paymentMethod,
            paidAmount: item.paidAmount > 0 ? item.paidAmount : cart.totalAmount,
            cashTendered: item.cashTendered,
            splitLines: item.splitLines,
            paymentRef: item.paymentRef,
            note: `${item.note ? `${item.note} · ` : ''}[POS Offline Sync]`,
            allowStockOverride: item.conflictResolution === 'FORCE_APPLY',
          },
          actor,
          role
        );
        syncedCount += 1;
        outcomes.push({
          clientTxId: item.clientTxId,
          idempotencyKey: idemKey,
          status: 'SYNCED',
          orderId: created.order.id,
          orderCode: created.order.orderCode,
        });
      } catch (err) {
        outcomes.push({
          clientTxId: item.clientTxId,
          idempotencyKey: idemKey,
          status: 'FAILED',
          error: err instanceof Error ? err.message : 'Gagal sinkronisasi transaksi POS.',
        });
      }
    }

    this.emitTelemetry(
      'POS_OFFLINE_SYNC',
      `Sinkronisasi POS offline selesai: ${syncedCount} synced, ${duplicateCount} duplikat dilewati, ${conflictCount} konflik.`,
      {
        severity: conflictCount > 0 ? 'WARN' : 'INFO',
        outcome: conflictCount > 0 ? 'INFO' : 'SUCCESS',
        metadata: { syncedCount, duplicateCount, conflictCount },
      }
    );

    return { outcomes, syncedCount, conflictCount, duplicateCount };
  }

  // --- Marketing & Promotions ---
  upsertPromotion(
    input: {
      id?: string;
      storeId?: string;
      code: string;
      name: string;
      type: PromotionType;
      value: number;
      minPurchase?: number;
      maxDiscount?: number;
      bundleProductIds?: string[];
      targetSegment?: CustomerSegment | 'ALL';
      usageLimit?: number;
      validFromMs?: number;
      validUntilMs?: number;
      active?: boolean;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessPromotion {
    this.requirePermission(role, 'marketing:manage');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const code = String(input.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) throw new Error('Kode promo wajib diisi (huruf/angka).');
    const name = String(input.name ?? '').trim() || code;
    const existing = input.id ? this.state.promotions.find((p) => p.id === input.id && p.storeId === store.id) : undefined;
    const conflict = this.state.promotions.find(
      (p) => p.storeId === store.id && p.code === code && p.id !== existing?.id
    );
    if (conflict) throw new Error(`Kode promo "${code}" sudah ada di toko ini.`);
    const now = Date.now();
    const promo: BusinessPromotion = {
      id: existing?.id || genId('prm'),
      storeId: store.id,
      code,
      name: name.slice(0, 80),
      type: input.type,
      value: Math.max(0, Number(input.value || 0)),
      minPurchase: Math.max(0, Math.round(Number(input.minPurchase ?? 0))),
      maxDiscount: input.maxDiscount ? Math.max(0, Math.round(Number(input.maxDiscount))) : undefined,
      bundleProductIds: Array.isArray(input.bundleProductIds) ? input.bundleProductIds : existing?.bundleProductIds,
      targetSegment: input.targetSegment ?? existing?.targetSegment ?? 'ALL',
      usageLimit: Math.max(0, Math.floor(Number(input.usageLimit ?? existing?.usageLimit ?? 0))),
      usedCount: existing?.usedCount ?? 0,
      validFromMs: input.validFromMs ?? existing?.validFromMs ?? now - 60_000,
      validUntilMs: input.validUntilMs ?? existing?.validUntilMs ?? now + 30 * 86_400_000,
      active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.promotions = [promo, ...this.state.promotions.filter((p) => p.id !== promo.id)];
    this.appendAudit(store.id, actor, role, 'PROMO_SAVED', 'PROMOTION', promo.id, `Promo ${promo.code} (${promo.type} ${promo.value})`);
    this.save();
    return { ...promo };
  }

  deletePromotion(storeId: string, promoId: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'marketing:manage');
    this.state.promotions = this.state.promotions.filter((p) => !(p.id === promoId && p.storeId === storeId));
    this.appendAudit(storeId, actor, role, 'PROMO_DELETED', 'PROMOTION', promoId, `Promo ${promoId} dihapus.`);
    this.save();
  }

  createCampaign(
    input: {
      storeId?: string;
      title: string;
      messageTemplate: string;
      targetSegment?: CustomerSegment | 'ALL';
      promotionCode?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessCampaign {
    this.requirePermission(role, 'marketing:manage');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const targetSegment = input.targetSegment ?? 'ALL';
    const eligible = this.state.customers.filter(
      (c) =>
        c.storeId === store.id &&
        c.marketingOptIn &&
        (targetSegment === 'ALL' || c.segment === targetSegment)
    );
    const campaign: BusinessCampaign = {
      id: genId('cmp'),
      storeId: store.id,
      title: String(input.title ?? '').trim().slice(0, 100) || 'Campaign Promo',
      messageTemplate: String(input.messageTemplate ?? '').trim().slice(0, 1000),
      targetSegment,
      promotionCode: input.promotionCode?.trim().toUpperCase() || undefined,
      eligibleCount: eligible.length,
      sentCount: 0,
      failedCount: 0,
      status: 'DRAFT',
      approvedAtMs: null,
      sentAtMs: null,
      createdAtMs: Date.now(),
    };
    if (!campaign.messageTemplate) throw new Error('Template pesan campaign wajib diisi.');
    this.state.campaigns = [campaign, ...this.state.campaigns].slice(0, 150);
    this.appendAudit(store.id, actor, role, 'CAMPAIGN_DRAFTED', 'CAMPAIGN', campaign.id, `Draft "${campaign.title}" (${eligible.length} target opt-in)`);
    this.save();
    return { ...campaign };
  }

  getEligibleCampaignRecipients(campaignId: string): { campaign: BusinessCampaign; recipients: BusinessCustomer[] } {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error('Campaign tidak ditemukan.');
    const recipients = this.state.customers.filter(
      (c) =>
        c.storeId === campaign.storeId &&
        c.marketingOptIn &&
        (campaign.targetSegment === 'ALL' || c.segment === campaign.targetSegment)
    );
    return { campaign: { ...campaign }, recipients };
  }

  markCampaignDispatched(
    campaignId: string,
    result: { sentCount: number; failedCount: number },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessCampaign {
    this.requirePermission(role, 'marketing:manage');
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error('Campaign tidak ditemukan.');
    const now = Date.now();
    campaign.status = 'SENT';
    campaign.approvedBy = actor;
    campaign.approvedAtMs = now;
    campaign.sentAtMs = now;
    campaign.sentCount = result.sentCount;
    campaign.failedCount = result.failedCount;
    this.appendAudit(campaign.storeId, actor, role, 'CAMPAIGN_SENT', 'CAMPAIGN', campaign.id, `Campaign "${campaign.title}" terkirim ${result.sentCount}, gagal ${result.failedCount}`);
    this.save();
    return { ...campaign };
  }

  // --- Reseller & Wholesale ---
  upsertReseller(
    input: {
      id?: string;
      storeId?: string;
      name: string;
      businessName?: string;
      phone: string;
      tier?: ResellerTier;
      discountPercentOverride?: number;
      creditLimit?: number;
      active?: boolean;
      notes?: string;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessReseller {
    this.requirePermission(role, 'reseller:manage');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const phone = normalizePhoneDigits(input.phone);
    if (!phone || phone.length < 6) throw new Error('Nomor WhatsApp reseller wajib diisi dengan format valid.');
    const existing = input.id ? this.state.resellers.find((r) => r.id === input.id && r.storeId === store.id) : undefined;
    const now = Date.now();
    const reseller: BusinessReseller = {
      id: existing?.id || genId('rsl'),
      storeId: store.id,
      name: String(input.name ?? '').trim().slice(0, 100) || 'Reseller',
      businessName: String(input.businessName ?? existing?.businessName ?? '').trim().slice(0, 120),
      phone,
      tier: input.tier ?? existing?.tier ?? 'BRONZE',
      discountPercentOverride:
        typeof input.discountPercentOverride === 'number' && Number.isFinite(input.discountPercentOverride)
          ? Math.max(0, Math.min(80, input.discountPercentOverride))
          : existing?.discountPercentOverride,
      creditLimit: Math.max(0, Math.round(Number(input.creditLimit ?? existing?.creditLimit ?? 0))),
      currentBalance: existing?.currentBalance ?? 0,
      totalOrders: existing?.totalOrders ?? 0,
      totalPurchased: existing?.totalPurchased ?? 0,
      active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
      notes: typeof input.notes === 'string' ? input.notes.trim().slice(0, 300) : existing?.notes,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.resellers = [reseller, ...this.state.resellers.filter((r) => r.id !== reseller.id)];
    this.appendAudit(store.id, actor, role, 'RESELLER_SAVED', 'RESELLER', reseller.id, `Reseller "${reseller.name}" (${reseller.tier})`);
    this.save();
    return { ...reseller };
  }

  updateWholesaleTiers(tiers: WholesaleTierRule[], actor = 'owner', role: BusinessRole = 'OWNER'): WholesaleTierRule[] {
    this.requirePermission(role, 'reseller:manage');
    this.state.wholesaleTiers = tiers.map((t) => ({
      tier: t.tier,
      discountPercent: Math.max(0, Math.min(80, Number(t.discountPercent) || 0)),
      minOrderQty: Math.max(1, Math.floor(Number(t.minOrderQty) || 1)),
      label: String(t.label || t.tier).slice(0, 50),
    }));
    this.appendAudit(this.state.activeStoreId, actor, role, 'WHOLESALE_TIERS_UPDATED', 'WHOLESALE', 'tiers', 'Tier harga grosir diperbarui.');
    this.save();
    return this.state.wholesaleTiers.map((t) => ({ ...t }));
  }

  // --- Expenses & Finance Intelligence ---
  recordExpense(
    input: {
      storeId?: string;
      category: ExpenseCategory;
      title: string;
      amount: number;
      note?: string;
      incurredAtMs?: number;
    },
    actor = 'owner',
    role: BusinessRole = 'OWNER'
  ): BusinessExpense {
    this.requirePermission(role, 'finance:write');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const title = String(input.title ?? '').trim();
    if (!title) throw new Error('Judul biaya operasional wajib diisi.');
    const amount = Math.max(1, Math.round(Number(input.amount || 0)));
    const expense: BusinessExpense = {
      id: genId('exp'),
      storeId: store.id,
      category: input.category,
      title: title.slice(0, 120),
      amount,
      note: typeof input.note === 'string' ? input.note.trim().slice(0, 250) : undefined,
      incurredAtMs: input.incurredAtMs ?? Date.now(),
      actor,
      createdAtMs: Date.now(),
    };
    this.state.expenses = [expense, ...this.state.expenses].slice(0, 1000);
    this.appendAudit(store.id, actor, role, 'EXPENSE_RECORDED', 'EXPENSE', expense.id, `${expense.category}: ${expense.title} (${formatRupiah(expense.amount)})`);
    this.save();
    return { ...expense };
  }

  deleteExpense(storeId: string, expenseId: string, actor = 'owner', role: BusinessRole = 'OWNER'): void {
    this.requirePermission(role, 'finance:write');
    this.state.expenses = this.state.expenses.filter((e) => !(e.id === expenseId && e.storeId === storeId));
    this.appendAudit(storeId, actor, role, 'EXPENSE_DELETED', 'EXPENSE', expenseId, `Biaya ${expenseId} dihapus.`);
    this.save();
  }

  generateFinancialReport(
    query?: {
      storeId?: string | 'ALL';
      period?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
      fromMs?: number;
      toMs?: number;
    },
    role: BusinessRole = 'OWNER'
  ): FinancialReportSnapshot {
    this.requirePermission(role, 'finance:read');
    const period = query?.period ?? 'MONTHLY';
    const now = Date.now();
    let fromMs = query?.fromMs ?? 0;
    let toMs = query?.toMs ?? now;
    if (query?.fromMs === undefined) {
      if (period === 'DAILY') {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        fromMs = d.getTime();
      } else if (period === 'WEEKLY') {
        fromMs = now - 7 * 86_400_000;
      } else if (period === 'MONTHLY') {
        fromMs = now - 30 * 86_400_000;
      }
    }

    const targetStoreId = query?.storeId ?? this.state.activeStoreId;
    const matchStore = (sid: string) => targetStoreId === 'ALL' || sid === targetStoreId;

    const ordersInRange = this.state.orders.filter(
      (o) => matchStore(o.storeId) && o.createdAtMs >= fromMs && o.createdAtMs <= toMs
    );
    const activeOrders = ordersInRange.filter(
      (o) => o.orderStatus !== 'CANCELLED' && o.orderStatus !== 'REFUNDED'
    );
    const cancelledOrderCount = ordersInRange.filter((o) => o.orderStatus === 'CANCELLED').length;
    const refundedOrderCount = ordersInRange.filter((o) => o.orderStatus === 'REFUNDED').length;
    const completedOrderCount = activeOrders.filter((o) => o.orderStatus === 'COMPLETED').length;

    let grossSales = 0;
    let discountsTotal = 0;
    let taxCollected = 0;
    let shippingCollected = 0;
    let cogsTotal = 0;
    let missingCostItemCount = 0;

    const byCategoryMap = new Map<string, { category: string; qty: number; revenue: number; cogs: number; grossProfit: number }>();
    const topProductsMap = new Map<string, { productId: string; sku: string; name: string; qty: number; revenue: number; grossProfit: number }>();
    const byCustomerMap = new Map<string, { customerKey: string; customerName: string; orders: number; totalSpent: number }>();

    for (const o of activeOrders) {
      grossSales += o.subtotal;
      discountsTotal += o.discountAmount;
      taxCollected += o.taxAmount;
      shippingCollected += o.shippingCost;

      const custKey = o.customerPhone || o.customerName;
      const custAgg = byCustomerMap.get(custKey) ?? {
        customerKey: custKey,
        customerName: o.customerName,
        orders: 0,
        totalSpent: 0,
      };
      custAgg.orders += 1;
      custAgg.totalSpent += o.totalAmount;
      byCustomerMap.set(custKey, custAgg);

      for (const item of o.items) {
        const lineCost = (item.costPriceSnapshot || 0) * item.qty;
        if (!item.costPriceSnapshot || item.costPriceSnapshot <= 0) {
          missingCostItemCount += 1;
        }
        cogsTotal += lineCost;
        const lineProfit = item.lineTotal - lineCost;

        const catName = item.category || 'Umum';
        const catAgg = byCategoryMap.get(catName) ?? {
          category: catName,
          qty: 0,
          revenue: 0,
          cogs: 0,
          grossProfit: 0,
        };
        catAgg.qty += item.qty;
        catAgg.revenue += item.lineTotal;
        catAgg.cogs += lineCost;
        catAgg.grossProfit += lineProfit;
        byCategoryMap.set(catName, catAgg);

        const prodAgg = topProductsMap.get(item.productId) ?? {
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          qty: 0,
          revenue: 0,
          grossProfit: 0,
        };
        prodAgg.qty += item.qty;
        prodAgg.revenue += item.lineTotal;
        prodAgg.grossProfit += lineProfit;
        topProductsMap.set(item.productId, prodAgg);
      }
    }

    const txInRange = this.state.transactions.filter(
      (t) => matchStore(t.storeId) && t.createdAtMs >= fromMs && t.createdAtMs <= toMs && t.status === 'RECORDED'
    );
    let refundsTotal = 0;
    let cashCollected = 0;
    let nonCashCollected = 0;
    const byPaymentMethod: Record<string, { count: number; amount: number }> = {};

    for (const tx of txInRange) {
      if (tx.type === 'REFUND') {
        refundsTotal += tx.amount;
        continue;
      }
      const pm = byPaymentMethod[tx.method] ?? { count: 0, amount: 0 };
      pm.count += 1;
      pm.amount += tx.amount;
      byPaymentMethod[tx.method] = pm;

      if (tx.method === 'CASH') {
        cashCollected += tx.amount;
      } else if (tx.method === 'SPLIT' && Array.isArray(tx.splitLines)) {
        for (const sl of tx.splitLines) {
          if (sl.method === 'CASH') cashCollected += sl.amount;
          else nonCashCollected += sl.amount;
        }
      } else {
        nonCashCollected += tx.amount;
      }
    }

    const netRevenue = Math.max(0, grossSales - discountsTotal);
    const grossProfit = netRevenue - cogsTotal;
    const grossMarginPercent = netRevenue > 0 ? Math.round((grossProfit / netRevenue) * 1000) / 10 : 0;

    const purchasesInRange = this.state.purchases.filter(
      (p) => matchStore(p.storeId) && p.createdAtMs >= fromMs && p.createdAtMs <= toMs
    );
    const purchaseSpendTotal = purchasesInRange.reduce((s, p) => s + p.totalCost, 0);

    const expensesInRange = this.state.expenses.filter(
      (e) => matchStore(e.storeId) && e.incurredAtMs >= fromMs && e.incurredAtMs <= toMs
    );
    const operationalExpensesTotal = expensesInRange.reduce((s, e) => s + e.amount, 0);
    const expensesByCategory: Record<string, number> = {};
    for (const exp of expensesInRange) {
      expensesByCategory[exp.category] = (expensesByCategory[exp.category] ?? 0) + exp.amount;
    }

    const hasCompleteCostData = activeOrders.length > 0 && missingCostItemCount === 0;
    const netProfit = hasCompleteCostData ? grossProfit - operationalExpensesTotal : null;
    const netMarginPercent =
      netProfit !== null && netRevenue > 0 ? Math.round((netProfit / netRevenue) * 1000) / 10 : null;

    const outstandingReceivables = activeOrders.reduce(
      (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
      0
    );

    const matchingProducts = this.state.products.filter((p) => matchStore(p.storeId));
    const inventoryValuationAtCost = matchingProducts.reduce((s, p) => s + Math.max(0, p.stock) * (p.costPrice || 0), 0);
    const inventoryValuationAtRetail = matchingProducts.reduce((s, p) => s + Math.max(0, p.stock) * (p.price || 0), 0);
    const lowStockCount = matchingProducts.filter((p) => p.stock <= p.lowStockThreshold).length;

    const byStore = this.state.stores
      .filter((st) => targetStoreId === 'ALL' || st.id === targetStoreId)
      .map((st) => {
        const stOrders = activeOrders.filter((o) => o.storeId === st.id);
        const rev = stOrders.reduce((s, o) => s + Math.max(0, o.subtotal - o.discountAmount), 0);
        const cogs = stOrders.reduce((s, o) => s + o.cogsTotal, 0);
        const gp = rev - cogs;
        const ex = expensesInRange.filter((e) => e.storeId === st.id).reduce((s, e) => s + e.amount, 0);
        const missingCost = stOrders.some((o) => o.items.some((i) => !i.costPriceSnapshot || i.costPriceSnapshot <= 0));
        return {
          storeId: st.id,
          storeName: st.name,
          orders: stOrders.length,
          revenue: rev,
          cogs,
          grossProfit: gp,
          expenses: ex,
          netProfit: stOrders.length > 0 && !missingCost ? gp - ex : null,
        };
      });

    return {
      storeId: targetStoreId,
      period,
      fromMs,
      toMs,
      orderCount: activeOrders.length,
      completedOrderCount,
      cancelledOrderCount,
      refundedOrderCount,
      grossSales,
      discountsTotal,
      taxCollected,
      shippingCollected,
      refundsTotal,
      netRevenue,
      cogsTotal,
      grossProfit,
      grossMarginPercent,
      purchaseSpendTotal,
      operationalExpensesTotal,
      netProfit,
      netMarginPercent,
      hasCompleteCostData,
      missingCostItemCount,
      averageOrderValue: activeOrders.length > 0 ? Math.round(netRevenue / activeOrders.length) : 0,
      cashCollected,
      nonCashCollected,
      outstandingReceivables,
      inventoryValuationAtCost,
      inventoryValuationAtRetail,
      lowStockCount,
      byPaymentMethod,
      byCategory: Array.from(byCategoryMap.values()).sort((a, b) => b.revenue - a.revenue),
      topProducts: Array.from(topProductsMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 15),
      byCustomer: Array.from(byCustomerMap.values()).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 15),
      byStore,
      expensesByCategory,
      sourceOrderIds: activeOrders.map((o) => o.id),
    };
  }

  exportFinancialReportCsv(report: FinancialReportSnapshot): string {
    const lines = [
      'Section,Metric,Value',
      `Summary,Period,${report.period}`,
      `Summary,Orders,${report.orderCount}`,
      `Summary,GrossSales,${report.grossSales}`,
      `Summary,Discounts,${report.discountsTotal}`,
      `Summary,NetRevenue,${report.netRevenue}`,
      `Summary,COGS,${report.cogsTotal}`,
      `Summary,GrossProfit,${report.grossProfit}`,
      `Summary,OperationalExpenses,${report.operationalExpensesTotal}`,
      `Summary,NetProfit,${report.netProfit ?? 'INCOMPLETE_COST_DATA'}`,
      `Summary,CashCollected,${report.cashCollected}`,
      `Summary,NonCashCollected,${report.nonCashCollected}`,
      ...report.topProducts.map((p) => `TopProduct,${p.sku} - ${p.name.replace(/,/g, ' ')},${p.revenue}`),
      ...report.byCategory.map((c) => `Category,${c.category.replace(/,/g, ' ')},${c.revenue}`),
    ];
    return lines.join('\n');
  }

  // --- Staff & RBAC ---
  upsertStaffMember(
    input: { id?: string; storeId?: string; name: string; phone?: string; username?: string; role: BusinessRole; active?: boolean },
    actor = 'owner',
    actorRole: BusinessRole = 'OWNER'
  ): BusinessStaffMember {
    this.requirePermission(actorRole, 'settings:manage');
    const store = input.storeId ? this.getStoreById(input.storeId) : this.getActiveStore();
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama staf wajib diisi.');
    const existing = input.id ? this.state.staff.find((s) => s.id === input.id && s.storeId === store.id) : undefined;
    const now = Date.now();
    const member: BusinessStaffMember = {
      id: existing?.id || genId('stf'),
      storeId: store.id,
      name: name.slice(0, 80),
      phone: input.phone ? normalizePhoneDigits(input.phone) : existing?.phone,
      username: typeof input.username === 'string' ? input.username.trim().slice(0, 50) : existing?.username,
      role: input.role,
      active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };
    this.state.staff = [member, ...this.state.staff.filter((s) => s.id !== member.id)];
    this.appendAudit(store.id, actor, actorRole, 'STAFF_SAVED', 'STAFF', member.id, `Staf "${member.name}" peran ${member.role}`);
    this.save();
    return { ...member };
  }

  deleteStaffMember(storeId: string, staffId: string, actor = 'owner', actorRole: BusinessRole = 'OWNER'): void {
    this.requirePermission(actorRole, 'settings:manage');
    if (staffId === 'staff_owner') throw new Error('Akun Owner utama tidak dapat dihapus.');
    this.state.staff = this.state.staff.filter((s) => !(s.id === staffId && s.storeId === storeId));
    this.appendAudit(storeId, actor, actorRole, 'STAFF_DELETED', 'STAFF', staffId, `Staf ${staffId} dihapus.`);
    this.save();
  }

  exportBackupJson(): string {
    return JSON.stringify(this.state, null, 2);
  }

  importBackupJson(
    rawJson: string,
    options?: { mode?: 'REPLACE' | 'MERGE'; actor?: string; role?: BusinessRole }
  ): BackupRestoreReport {
    const actor = options?.actor ?? 'owner';
    const role = options?.role ?? 'OWNER';
    const mode = options?.mode === 'MERGE' ? 'MERGE' : 'REPLACE';
    this.requirePermission(role, 'settings:manage');

    let parsed: unknown;
    try {
      parsed = JSON.parse(String(rawJson ?? ''));
    } catch {
      throw new Error('File backup JSON tidak valid (format JSON rusak).');
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Payload backup harus berupa objek JSON.');
    }
    const candidate = parsed as Partial<PersistedBusinessCenter>;
    if (!Array.isArray(candidate.stores) || candidate.stores.length === 0) {
      throw new Error('Backup ditolak: daftar toko (stores) wajib ada dan minimal 1 toko.');
    }

    const warnings: string[] = [];
    const seenStoreIds = new Set<string>();
    for (const s of candidate.stores) {
      if (!s || typeof s.id !== 'string' || !s.id.trim() || typeof s.name !== 'string' || !s.name.trim()) {
        throw new Error('Backup ditolak: setiap toko wajib memiliki id dan name valid.');
      }
      if (seenStoreIds.has(s.id)) {
        throw new Error(`Backup ditolak: duplikat store id "${s.id}".`);
      }
      seenStoreIds.add(s.id);
    }

    const checkListIdsAndStores = (
      items: unknown,
      label: string,
      optionsCheck?: { requireNonNegFields?: string[] }
    ) => {
      if (items === undefined) return;
      if (!Array.isArray(items)) throw new Error(`Backup ditolak: field "${label}" harus berupa array.`);
      const ids = new Set<string>();
      for (const it of items) {
        if (!it || typeof it !== 'object') throw new Error(`Backup ditolak: item tidak valid di "${label}".`);
        const rec = it as Record<string, unknown>;
        if (typeof rec.id !== 'string' || !rec.id.trim()) {
          throw new Error(`Backup ditolak: entri di "${label}" tidak memiliki id.`);
        }
        if (ids.has(rec.id)) {
          throw new Error(`Backup ditolak: duplikat id "${rec.id}" di "${label}".`);
        }
        ids.add(rec.id);
        if (typeof rec.storeId === 'string' && !seenStoreIds.has(rec.storeId)) {
          throw new Error(
            `Backup ditolak: referensi storeId "${rec.storeId}" di "${label}" (${rec.id}) tidak ditemukan dalam stores.`
          );
        }
        if (optionsCheck?.requireNonNegFields) {
          for (const field of optionsCheck.requireNonNegFields) {
            const val = rec[field];
            if (val !== undefined && (typeof val !== 'number' || !Number.isFinite(val) || val < 0)) {
              throw new Error(`Backup ditolak: nilai numerik tidak valid untuk "${field}" di "${label}" (${rec.id}).`);
            }
          }
        }
      }
    };

    checkListIdsAndStores(candidate.categories, 'categories');
    checkListIdsAndStores(candidate.products, 'products', {
      requireNonNegFields: ['price', 'costPrice', 'wholesalePrice'],
    });
    checkListIdsAndStores(candidate.orders, 'orders', {
      requireNonNegFields: ['subtotal', 'discountAmount', 'taxAmount', 'shippingCost', 'totalAmount', 'paidAmount'],
    });
    checkListIdsAndStores(candidate.transactions, 'transactions', {
      requireNonNegFields: ['amount'],
    });
    checkListIdsAndStores(candidate.customers, 'customers');
    checkListIdsAndStores(candidate.printers, 'printers');
    checkListIdsAndStores(candidate.printJobs, 'printJobs');

    // Cross-verify order <-> transaction integrity when both exist
    const orderIds = new Set((candidate.orders ?? []).map((o) => o.id));
    for (const tx of candidate.transactions ?? []) {
      if (tx.orderId && orderIds.size > 0 && !orderIds.has(tx.orderId)) {
        warnings.push(`Transaksi ${tx.txCode || tx.id} merujuk orderId ${tx.orderId} yang tidak ada dalam daftar order.`);
      }
    }

    const normalized = this.hydrateParsedState(candidate);
    if (mode === 'REPLACE') {
      this.state = normalized;
    } else {
      const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
        const map = new Map<string, T>();
        for (const item of current) map.set(item.id, item);
        for (const item of incoming) map.set(item.id, item);
        return Array.from(map.values());
      };
      this.state = {
        ...this.state,
        stores: mergeById(this.state.stores, normalized.stores),
        categories: mergeById(this.state.categories, normalized.categories),
        products: mergeById(this.state.products, normalized.products),
        stockMovements: mergeById(this.state.stockMovements, normalized.stockMovements).slice(0, 2000),
        suppliers: mergeById(this.state.suppliers, normalized.suppliers),
        purchases: mergeById(this.state.purchases, normalized.purchases).slice(0, 300),
        customers: mergeById(this.state.customers, normalized.customers),
        orders: mergeById(this.state.orders, normalized.orders).slice(0, 1000),
        transactions: mergeById(this.state.transactions, normalized.transactions).slice(0, 1500),
        shifts: mergeById(this.state.shifts, normalized.shifts).slice(0, 150),
        expenses: mergeById(this.state.expenses, normalized.expenses).slice(0, 1000),
        promotions: mergeById(this.state.promotions, normalized.promotions),
        campaigns: mergeById(this.state.campaigns, normalized.campaigns).slice(0, 150),
        resellers: mergeById(this.state.resellers, normalized.resellers),
        staff: mergeById(this.state.staff, normalized.staff),
        printers: mergeById(this.state.printers, normalized.printers),
        printJobs: mergeById(this.state.printJobs, normalized.printJobs).slice(0, 300),
        processedIdempotencyKeys: {
          ...this.state.processedIdempotencyKeys,
          ...normalized.processedIdempotencyKeys,
        },
      };
    }

    this.appendAudit(
      this.state.activeStoreId,
      actor,
      role,
      'BACKUP_RESTORED',
      'SYSTEM',
      mode,
      `Restore backup (${mode}): ${normalized.stores.length} toko, ${normalized.products.length} produk, ${normalized.orders.length} order.`
    );
    this.save();
    this.emitTelemetry('BUSINESS_BACKUP_RESTORED', `Backup Business Center direstore (${mode}).`, {
      severity: 'INFO',
      outcome: 'SUCCESS',
      metadata: {
        mode,
        stores: normalized.stores.length,
        products: normalized.products.length,
        orders: normalized.orders.length,
      },
    });

    return {
      ok: true,
      mode,
      restoredStores: normalized.stores.length,
      restoredProducts: normalized.products.length,
      restoredOrders: normalized.orders.length,
      restoredTransactions: normalized.transactions.length,
      restoredCustomers: normalized.customers.length,
      restoredPrinters: normalized.printers.length,
      warnings,
    };
  }
}
