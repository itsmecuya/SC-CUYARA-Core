import type { BotAssignmentScope, StoreOrderStatus, StorePaymentStatus, StoreProductStatus } from './types.ts';

export type BusinessStoreStatus = 'ACTIVE' | 'ARCHIVED';
export type BusinessOrderChannel = 'POS' | 'WHATSAPP' | 'ONLINE' | 'WHOLESALE';

export type BusinessOrderWorkflowStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'READY'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDED';

export type BusinessPaymentStatus =
  | 'UNPAID'
  | 'PENDING'
  | 'PARTIAL'
  | 'PAID'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUNDED';

export type BusinessPaymentMethod =
  | 'CASH'
  | 'QRIS'
  | 'BANK_TRANSFER'
  | 'EWALLET'
  | 'SPLIT'
  | 'CREDIT';

export type StockMovementType =
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'ADJUSTMENT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'SALE'
  | 'CANCEL_RESTOCK'
  | 'REFUND_RESTOCK'
  | 'PURCHASE_IN';

export type CustomerSegment = 'NEW' | 'REPEAT' | 'VIP' | 'WHOLESALE' | 'AT_RISK';
export type ResellerTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'DISTRIBUTOR';
export type PromotionType = 'PERCENT' | 'FIXED' | 'BUNDLE';
export type ExpenseCategory =
  | 'RENT'
  | 'UTILITIES'
  | 'SALARY'
  | 'MARKETING'
  | 'PACKAGING'
  | 'SHIPPING'
  | 'OTHER';

export type BusinessRole =
  | 'OWNER'
  | 'ADMIN'
  | 'MANAGER'
  | 'CASHIER'
  | 'INVENTORY'
  | 'MARKETING'
  | 'AUDITOR';

export const BUSINESS_ROLE_RANK: Record<BusinessRole, number> = {
  AUDITOR: 10,
  MARKETING: 20,
  INVENTORY: 30,
  CASHIER: 40,
  MANAGER: 50,
  ADMIN: 60,
  OWNER: 70,
};

export type BusinessPermission =
  | 'store:manage'
  | 'store:archive'
  | 'product:read'
  | 'product:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'inventory:transfer'
  | 'pos:operate'
  | 'pos:shift'
  | 'order:read'
  | 'order:write'
  | 'transaction:read'
  | 'transaction:refund'
  | 'customer:read'
  | 'customer:write'
  | 'marketing:manage'
  | 'reseller:manage'
  | 'finance:read'
  | 'finance:write'
  | 'ai:query'
  | 'ai:execute'
  | 'printer:read'
  | 'printer:print'
  | 'printer:manage'
  | 'settings:manage'
  | 'audit:read'
  | 'secrets:manage';

export const BUSINESS_ROLE_PERMISSIONS: Record<BusinessRole, BusinessPermission[]> = {
  OWNER: [
    'store:manage',
    'store:archive',
    'product:read',
    'product:write',
    'inventory:read',
    'inventory:write',
    'inventory:transfer',
    'pos:operate',
    'pos:shift',
    'order:read',
    'order:write',
    'transaction:read',
    'transaction:refund',
    'customer:read',
    'customer:write',
    'marketing:manage',
    'reseller:manage',
    'finance:read',
    'finance:write',
    'ai:query',
    'ai:execute',
    'printer:read',
    'printer:print',
    'printer:manage',
    'settings:manage',
    'audit:read',
    'secrets:manage',
  ],
  ADMIN: [
    'store:manage',
    'product:read',
    'product:write',
    'inventory:read',
    'inventory:write',
    'inventory:transfer',
    'pos:operate',
    'pos:shift',
    'order:read',
    'order:write',
    'transaction:read',
    'transaction:refund',
    'customer:read',
    'customer:write',
    'marketing:manage',
    'reseller:manage',
    'finance:read',
    'finance:write',
    'ai:query',
    'ai:execute',
    'printer:read',
    'printer:print',
    'printer:manage',
    'settings:manage',
    'audit:read',
  ],
  MANAGER: [
    'store:manage',
    'product:read',
    'product:write',
    'inventory:read',
    'inventory:write',
    'inventory:transfer',
    'pos:operate',
    'pos:shift',
    'order:read',
    'order:write',
    'transaction:read',
    'transaction:refund',
    'customer:read',
    'customer:write',
    'marketing:manage',
    'reseller:manage',
    'finance:read',
    'ai:query',
    'printer:read',
    'printer:print',
    'printer:manage',
  ],
  CASHIER: [
    'product:read',
    'inventory:read',
    'pos:operate',
    'pos:shift',
    'order:read',
    'order:write',
    'transaction:read',
    'customer:read',
    'customer:write',
    'printer:read',
    'printer:print',
  ],
  INVENTORY: [
    'product:read',
    'product:write',
    'inventory:read',
    'inventory:write',
    'inventory:transfer',
    'order:read',
    'printer:read',
  ],
  MARKETING: [
    'product:read',
    'customer:read',
    'customer:write',
    'marketing:manage',
    'reseller:manage',
    'ai:query',
  ],
  AUDITOR: [
    'product:read',
    'inventory:read',
    'order:read',
    'transaction:read',
    'customer:read',
    'finance:read',
    'audit:read',
    'ai:query',
    'printer:read',
  ],
};

export interface BusinessStoreSettings {
  allowNegativeStock: boolean;
  taxRatePercent: number;
  defaultShippingCost: number;
  lowStockDefaultThreshold: number;
  whatsappNotifications: {
    notifyOwnerNewOrder: boolean;
    notifyOwnerLowStock: boolean;
    notifyCustomerOrderStatus: boolean;
    notifyCustomerPaymentStatus: boolean;
    enableCatalogBot: boolean;
    enableInteractiveCartBot: boolean;
  };
  receiptFooter: string;
}

export interface BusinessStore {
  id: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  phoneNumber: string;
  address: string;
  openHours: string;
  logoFileName: string | null;
  status: BusinessStoreStatus;
  assignedBotMode: BotAssignmentScope;
  assignedBotId: string;
  adminPhones: string[];
  enabled: boolean;
  settings: BusinessStoreSettings;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProductCategory {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BusinessProductVariant {
  name: string;
  skuSuffix?: string;
  priceDelta: number;
  costDelta?: number;
  stock?: number;
}

export interface BusinessProduct {
  id: string;
  storeId: string;
  sku: string;
  barcode?: string;
  name: string;
  categoryId?: string;
  category: string;
  unit: string;
  costPrice: number;
  price: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
  stock: number;
  lowStockThreshold: number;
  status: StoreProductStatus;
  description: string;
  variants: BusinessProductVariant[];
  imageFileName: string | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StockMovementRecord {
  id: string;
  storeId: string;
  productId: string;
  sku: string;
  productName: string;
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
  createdAtMs: number;
}

export interface BusinessSupplier {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BusinessPurchaseItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
  lineTotal: number;
}

export interface BusinessPurchaseRecord {
  id: string;
  storeId: string;
  purchaseCode: string;
  supplierId?: string;
  supplierName: string;
  items: BusinessPurchaseItem[];
  totalCost: number;
  note?: string;
  actor: string;
  createdAtMs: number;
}

export interface BusinessCustomer {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  tags: string[];
  segment: CustomerSegment;
  loyaltyPoints: number;
  totalOrders: number;
  totalSpent: number;
  marketingOptIn: boolean;
  optOutAtMs: number | null;
  lastOrderAtMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CartLineInput {
  productIdOrSku: string;
  variantName?: string;
  qty: number;
  manualDiscount?: number;
}

export interface CartCalculationInput {
  storeId: string;
  items: CartLineInput[];
  promoCode?: string;
  resellerId?: string;
  manualDiscountAmount?: number;
  shippingCost?: number;
  applyTax?: boolean;
}

export interface CalculatedCartLine {
  productId: string;
  sku: string;
  name: string;
  category: string;
  variantName?: string;
  qty: number;
  unit: string;
  baseUnitPrice: number;
  effectiveUnitPrice: number;
  costPriceSnapshot: number;
  lineDiscount: number;
  lineTotal: number;
  wholesaleApplied: boolean;
  availableStock: number;
}

export interface CartCalculationResult {
  storeId: string;
  items: CalculatedCartLine[];
  subtotal: number;
  itemDiscountTotal: number;
  promoDiscountAmount: number;
  manualDiscountAmount: number;
  discountAmount: number;
  appliedPromoCode: string | null;
  taxRatePercent: number;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  estimatedCogs: number;
  estimatedGrossProfit: number;
  stockIssues: Array<{ sku: string; name: string; requested: number; available: number }>;
  valid: boolean;
}

export interface BusinessOrderItem {
  productId: string;
  sku: string;
  name: string;
  category?: string;
  variantName?: string;
  qty: number;
  unit?: string;
  unitPrice: number;
  costPriceSnapshot: number;
  discountAmount: number;
  lineTotal: number;
}

export interface BusinessOrderHistoryEntry {
  atMs: number;
  note: string;
  orderStatus: BusinessOrderWorkflowStatus;
  legacyOrderStatus?: StoreOrderStatus;
  paymentStatus: BusinessPaymentStatus;
  actor: string;
}

export interface BusinessOrder {
  id: string;
  storeId: string;
  orderCode: string;
  idempotencyKey?: string;
  channel: BusinessOrderChannel;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  resellerId?: string;
  botId: string;
  shiftId?: string;
  items: BusinessOrderItem[];
  subtotal: number;
  discountAmount: number;
  promoCode?: string;
  taxAmount: number;
  shippingCost: number;
  totalAmount: number;
  paidAmount: number;
  cogsTotal: number;
  orderStatus: BusinessOrderWorkflowStatus;
  legacyOrderStatus: StoreOrderStatus;
  paymentStatus: BusinessPaymentStatus;
  legacyPaymentStatus: StorePaymentStatus;
  paymentMethod: BusinessPaymentMethod;
  paymentRef?: string;
  note?: string;
  stockRestocked?: boolean;
  refundedAmount?: number;
  history: BusinessOrderHistoryEntry[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SplitPaymentLine {
  method: Exclude<BusinessPaymentMethod, 'SPLIT'>;
  amount: number;
  reference?: string;
}

export interface BusinessTransaction {
  id: string;
  storeId: string;
  txCode: string;
  orderId: string;
  orderCode: string;
  idempotencyKey?: string;
  type: 'PAYMENT' | 'REFUND';
  method: BusinessPaymentMethod;
  amount: number;
  cashTendered?: number;
  changeAmount?: number;
  splitLines?: SplitPaymentLine[];
  reference?: string;
  status: 'RECORDED' | 'VOIDED';
  shiftId?: string;
  actor: string;
  note?: string;
  createdAtMs: number;
}

export interface CashierShift {
  id: string;
  storeId: string;
  cashierName: string;
  status: 'OPEN' | 'CLOSED';
  openingCash: number;
  cashSalesTotal: number;
  nonCashSalesTotal: number;
  refundCashTotal: number;
  expectedClosingCash: number;
  actualClosingCash: number | null;
  variance: number | null;
  transactionCount: number;
  openedAtMs: number;
  closedAtMs: number | null;
  closingNote?: string;
}

export interface OfflinePosSyncItem {
  clientTxId: string;
  idempotencyKey: string;
  storeId: string;
  shiftId?: string;
  customerName?: string;
  customerPhone?: string;
  items: CartLineInput[];
  promoCode?: string;
  manualDiscountAmount?: number;
  shippingCost?: number;
  paymentMethod: BusinessPaymentMethod;
  paidAmount: number;
  cashTendered?: number;
  splitLines?: SplitPaymentLine[];
  paymentRef?: string;
  note?: string;
  createdAtMs: number;
  conflictResolution?: 'FORCE_APPLY' | 'ADJUST_QTY' | 'DISCARD';
}

export interface OfflinePosSyncOutcome {
  clientTxId: string;
  idempotencyKey: string;
  status: 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT' | 'FAILED' | 'DISCARDED';
  orderId?: string;
  orderCode?: string;
  conflictReason?: string;
  conflictDetails?: Array<{ sku: string; name: string; requested: number; available: number }>;
  error?: string;
}

export interface BusinessExpense {
  id: string;
  storeId: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  note?: string;
  incurredAtMs: number;
  actor: string;
  createdAtMs: number;
}

export interface BusinessPromotion {
  id: string;
  storeId: string;
  code: string;
  name: string;
  type: PromotionType;
  value: number;
  minPurchase: number;
  maxDiscount?: number;
  bundleProductIds?: string[];
  targetSegment?: CustomerSegment | 'ALL';
  usageLimit: number;
  usedCount: number;
  validFromMs: number;
  validUntilMs: number;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BusinessCampaign {
  id: string;
  storeId: string;
  title: string;
  messageTemplate: string;
  targetSegment: CustomerSegment | 'ALL';
  promotionCode?: string;
  eligibleCount: number;
  sentCount: number;
  failedCount: number;
  status: 'DRAFT' | 'APPROVED' | 'SENT';
  approvedBy?: string;
  approvedAtMs?: number | null;
  sentAtMs?: number | null;
  createdAtMs: number;
}

export interface WholesaleTierRule {
  tier: ResellerTier;
  discountPercent: number;
  minOrderQty: number;
  label: string;
}

export interface BusinessReseller {
  id: string;
  storeId: string;
  name: string;
  businessName: string;
  phone: string;
  tier: ResellerTier;
  discountPercentOverride?: number;
  creditLimit: number;
  currentBalance: number;
  totalOrders: number;
  totalPurchased: number;
  active: boolean;
  notes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BusinessStaffMember {
  id: string;
  storeId: string;
  name: string;
  phone?: string;
  username?: string;
  role: BusinessRole;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BusinessAuditEntry {
  id: string;
  storeId: string;
  actor: string;
  role: BusinessRole;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  createdAtMs: number;
}

export interface FinancialReportSnapshot {
  storeId: string | 'ALL';
  period: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
  fromMs: number;
  toMs: number;
  orderCount: number;
  completedOrderCount: number;
  cancelledOrderCount: number;
  refundedOrderCount: number;
  grossSales: number;
  discountsTotal: number;
  taxCollected: number;
  shippingCollected: number;
  refundsTotal: number;
  netRevenue: number;
  cogsTotal: number;
  grossProfit: number;
  grossMarginPercent: number;
  purchaseSpendTotal: number;
  operationalExpensesTotal: number;
  netProfit: number | null;
  netMarginPercent: number | null;
  hasCompleteCostData: boolean;
  missingCostItemCount: number;
  averageOrderValue: number;
  cashCollected: number;
  nonCashCollected: number;
  outstandingReceivables: number;
  inventoryValuationAtCost: number;
  inventoryValuationAtRetail: number;
  lowStockCount: number;
  byPaymentMethod: Record<string, { count: number; amount: number }>;
  byCategory: Array<{ category: string; qty: number; revenue: number; cogs: number; grossProfit: number }>;
  topProducts: Array<{ productId: string; sku: string; name: string; qty: number; revenue: number; grossProfit: number }>;
  byCustomer: Array<{ customerKey: string; customerName: string; orders: number; totalSpent: number }>;
  byStore: Array<{
    storeId: string;
    storeName: string;
    orders: number;
    revenue: number;
    cogs: number;
    grossProfit: number;
    expenses: number;
    netProfit: number | null;
  }>;
  expensesByCategory: Record<string, number>;
  sourceOrderIds: string[];
}

export type PrinterConnectionType = 'BLUETOOTH_SPP' | 'TCP_LAN' | 'SYSTEM_PDF';
export type PrinterPaperSize = '58MM' | '80MM' | 'A4' | 'CUSTOM';
export type PrinterStatus = 'UNKNOWN' | 'ONLINE' | 'OFFLINE' | 'ERROR';

export interface PrinterTemplateConfig {
  paperSize: PrinterPaperSize;
  customColumns?: number;
  showLogoText: boolean;
  headerTitle?: string;
  headerSubtitle?: string;
  footerText?: string;
  showOrderQr: boolean;
  showCashierName: boolean;
  showCustomerInfo: boolean;
  autoCut: boolean;
  openCashDrawer: boolean;
  feedLinesAfter: number;
  marginCols: number;
}

export interface PrinterProfile {
  id: string;
  storeId: string;
  name: string;
  connectionType: PrinterConnectionType;
  bluetoothAddress?: string;
  bluetoothName?: string;
  tcpHost?: string;
  tcpPort?: number;
  isDefault: boolean;
  enabled: boolean;
  status: PrinterStatus;
  lastError?: string;
  lastTestedAtMs?: number | null;
  template: PrinterTemplateConfig;
  createdAtMs: number;
  updatedAtMs: number;
}

export type PrintJobKind = 'ORDER_RECEIPT' | 'A4_INVOICE' | 'TEST_PRINT' | 'SHIFT_REPORT';
export type PrintJobStatus = 'QUEUED' | 'SENT_TO_DEVICE' | 'PRINTED' | 'FAILED';

export interface PrintJobRecord {
  id: string;
  storeId: string;
  printerId: string;
  printerName: string;
  connectionType: PrinterConnectionType;
  paperSize: PrinterPaperSize;
  kind: PrintJobKind;
  orderId?: string;
  orderCode?: string;
  isReprint: boolean;
  copies: number;
  status: PrintJobStatus;
  attemptCount: number;
  lastError?: string;
  receiptTextPreview: string;
  escposBase64?: string;
  actor: string;
  createdAtMs: number;
  updatedAtMs: number;
  printedAtMs?: number | null;
}

export interface InvoiceRenderPayload {
  orderId: string;
  orderCode: string;
  storeId: string;
  storeName: string;
  paperSize: PrinterPaperSize;
  columns: number;
  receiptText: string;
  a4Html: string;
  escposBase64: string;
  qrPayload: string;
  isReprint: boolean;
}

export interface BackupRestoreReport {
  ok: boolean;
  mode: 'REPLACE' | 'MERGE';
  restoredStores: number;
  restoredProducts: number;
  restoredOrders: number;
  restoredTransactions: number;
  restoredCustomers: number;
  restoredPrinters: number;
  warnings: string[];
}

export interface BusinessCenterSnapshot {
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
  updatedAtMs: number;
}

export interface WhatsAppCartSession {
  senderDigits: string;
  storeId: string;
  items: Array<{ productId: string; sku: string; name: string; variantName?: string; qty: number }>;
  promoCode?: string;
  updatedAtMs: number;
}

export interface BusinessAiQueryResponse {
  answer: string;
  usedGemini: boolean;
  citations: Array<{ label: string; value: string }>;
  suggestedActions: Array<{
    id: string;
    kind: 'RESTOCK_DRAFT' | 'PROMOTION_DRAFT' | 'CAMPAIGN_DRAFT' | 'WORKFLOW_DRAFT';
    title: string;
    description: string;
    payload: Record<string, unknown>;
    requiresApproval: true;
    approved: false;
  }>;
  warnings: string[];
}
