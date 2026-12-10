import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AutomationEngine } from './automationEngine.ts';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { StoreManager } from './storeManager.ts';
import { CoreTelemetryBus } from './telemetryEventBus.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
}

test('CORE-BUSINESS-01..06: All-in-One Business Engine (Multi-Store, Catalog, HPP, Inventory, Orders, Split/Refund, POS Shift & Sync, Marketing, Finance, RBAC)', () => {
  const dir = makeTempDir('cuyara-biz-');
  try {
    const logger = new StructuredBotLogger();
    const telemetryBus = new CoreTelemetryBus(dir);
    const triggeredEvents: string[] = [];
    const notifications: Array<{ kind: string; targetPhones: string[]; message: string }> = [];

    const manager = new StoreManager(dir, logger, { telemetryBus });
    const engine = manager.getEngine();
    engine.setAutomationHook((ev) => {
      triggeredEvents.push(ev.trigger);
    });
    engine.setNotificationHook(async (ev) => {
      notifications.push({ kind: ev.kind, targetPhones: ev.targetPhones, message: ev.message });
    });

    // 1. Multi-store CRUD, activation, isolation & archival
    const mainStore = engine.getActiveStore();
    assert.ok(mainStore.id);
    const branch = engine.createStore(
      {
        name: 'Cabang Bandung',
        code: 'BDG',
        phoneNumber: '628122223333',
        adminPhones: ['628111110000'],
      },
      'owner',
      'OWNER'
    );
    assert.equal(branch.code, 'BDG');
    engine.updateStore(
      mainStore.id,
      {
        adminPhones: ['628111110000'],
        settings: { allowNegativeStock: false, taxRatePercent: 0, lowStockDefaultThreshold: 5 },
      },
      'owner',
      'OWNER'
    );

    // 2. Product, Category, Variant, Wholesale, HPP & Stock Movements
    const cat = engine.upsertCategory({ storeId: mainStore.id, name: 'Minuman' }, 'owner', 'OWNER');
    assert.equal(cat.name, 'Minuman');

    const kopi = engine.upsertProduct(
      {
        storeId: mainStore.id,
        sku: 'KOPI-ARAB',
        barcode: '89910001',
        name: 'Kopi Arabika 250g',
        category: 'Minuman',
        unit: 'pack',
        costPrice: 30_000,
        price: 55_000,
        wholesalePrice: 45_000,
        wholesaleMinQty: 5,
        stock: 20,
        lowStockThreshold: 5,
        variants: [{ name: 'Giling Halus', priceDelta: 2_000, costDelta: 500 }],
      },
      'owner',
      'OWNER'
    );
    assert.equal(kopi.stock, 20);
    assert.equal(kopi.costPrice, 30_000);

    // Product without costPrice to later verify incomplete-cost netProfit guard
    const tanpaHpp = engine.upsertProduct(
      {
        storeId: mainStore.id,
        sku: 'NO-HPP',
        name: 'Merchandise Bonus',
        category: 'Aksesoris',
        costPrice: 0,
        price: 15_000,
        stock: 10,
      },
      'owner',
      'OWNER'
    );
    assert.equal(tanpaHpp.costPrice, 0);

    // Reject negative stock policy
    assert.throws(
      () =>
        engine.recordStockMovement(
          {
            storeId: mainStore.id,
            productIdOrSku: kopi.sku,
            type: 'STOCK_OUT',
            qty: 999,
            reason: 'Uji oversell',
          },
          'owner',
          'OWNER'
        ),
      /tidak mencukupi/i
    );

    // Supplier & purchase increments stock and records movement
    const sup = engine.upsertSupplier(
      { storeId: mainStore.id, name: 'Petani Gayo', phone: '6281999888777' },
      'owner',
      'OWNER'
    );
    engine.recordPurchase(
      {
        storeId: mainStore.id,
        supplierId: sup.id,
        items: [{ productIdOrSku: kopi.sku, qty: 10, unitCost: 30_000 }],
        note: 'Restock batch 1',
      },
      'owner',
      'OWNER'
    );
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 30);

    // Inter-store transfer moves stock cleanly & isolates stores
    const trf = engine.transferStockBetweenStores(
      {
        fromStoreId: mainStore.id,
        toStoreId: branch.id,
        productIdOrSku: kopi.sku,
        qty: 5,
        reason: 'Kirim stok pembukaan cabang',
      },
      'owner',
      'OWNER'
    );
    assert.equal(trf.fromProduct.stock, 25);
    assert.equal(trf.toProduct.stock, 5);
    assert.equal(engine.getCenterSnapshot(branch.id).products.length, 1);

    // 3. Promotions, Reseller Tiers & Shared Cart Calculator
    const promo = engine.upsertPromotion(
      {
        storeId: mainStore.id,
        code: 'HEMAT10',
        name: 'Diskon 10%',
        type: 'PERCENT',
        value: 10,
        minPurchase: 50_000,
      },
      'owner',
      'OWNER'
    );
    assert.equal(promo.code, 'HEMAT10');

    const reseller = engine.upsertReseller(
      {
        storeId: mainStore.id,
        name: 'Toko Mitra Jaya',
        phone: '628551234567',
        tier: 'GOLD',
      },
      'owner',
      'OWNER'
    );

    const retailCart = engine.calculateCart({
      storeId: mainStore.id,
      items: [{ productIdOrSku: 'KOPI-ARAB', variantName: 'Giling Halus', qty: 2 }],
      promoCode: 'HEMAT10',
    });
    // 2 * (55000 + 2000) = 114000, promo 10% = 11400 => 102600
    assert.equal(retailCart.subtotal, 114_000);
    assert.equal(retailCart.promoDiscountAmount, 11_400);
    assert.equal(retailCart.totalAmount, 102_600);

    const resellerCart = engine.calculateCart({
      storeId: mainStore.id,
      items: [{ productIdOrSku: 'KOPI-ARAB', qty: 2 }],
      resellerId: reseller.id,
    });
    assert.equal(resellerCart.items[0].wholesaleApplied, true);
    assert.equal(resellerCart.items[0].effectiveUnitPrice, 45_000);

    // 4. Order Lifecycle, Idempotency Deduplication, Split Payment, Cancel Restock & Refund
    const ordCreated = engine.createOrder(
      {
        storeId: mainStore.id,
        idempotencyKey: 'idem_order_abc',
        channel: 'ONLINE',
        customerName: 'Budi Santoso',
        customerPhone: '628123450001',
        items: [{ productIdOrSku: 'KOPI-ARAB', qty: 2 }],
      },
      'owner',
      'OWNER'
    );
    assert.equal(ordCreated.duplicateSkipped, false);
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 23);

    // Same idempotencyKey must NOT deduct stock twice or duplicate order
    const ordDup = engine.createOrder(
      {
        storeId: mainStore.id,
        idempotencyKey: 'idem_order_abc',
        channel: 'ONLINE',
        customerName: 'Budi Santoso',
        customerPhone: '628123450001',
        items: [{ productIdOrSku: 'KOPI-ARAB', qty: 2 }],
      },
      'owner',
      'OWNER'
    );
    assert.equal(ordDup.duplicateSkipped, true);
    assert.equal(ordDup.order.id, ordCreated.order.id);
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 23);

    // Valid progression PENDING -> CONFIRMED -> PROCESSING -> READY -> COMPLETED
    for (const nextStatus of ['CONFIRMED', 'PROCESSING', 'READY', 'COMPLETED'] as const) {
      engine.updateOrderStatus(
        ordCreated.order.orderCode,
        { storeId: mainStore.id, orderStatus: nextStatus },
        'owner',
        'OWNER'
      );
    }

    // Invalid state transition rejected (COMPLETED -> PENDING without forceTransition)
    assert.throws(
      () =>
        engine.updateOrderStatus(
          ordCreated.order.orderCode,
          { storeId: mainStore.id, orderStatus: 'PENDING' },
          'owner',
          'OWNER'
        ),
      /Transisi status pesanan tidak valid/i
    );

    // Split payment + duplicate tx idempotencyKey skip
    const splitPay = engine.recordTransaction(
      {
        storeId: mainStore.id,
        orderIdOrCode: ordCreated.order.orderCode,
        idempotencyKey: 'idem_tx_split_1',
        method: 'SPLIT',
        amount: 110_000,
        splitLines: [
          { method: 'CASH', amount: 60_000 },
          { method: 'QRIS', amount: 50_000 },
        ],
      },
      'cashier',
      'CASHIER'
    );
    assert.equal(splitPay.order.paymentStatus, 'PAID');
    assert.equal(splitPay.duplicateSkipped, false);

    const splitPayDup = engine.recordTransaction(
      {
        storeId: mainStore.id,
        orderIdOrCode: ordCreated.order.orderCode,
        idempotencyKey: 'idem_tx_split_1',
        method: 'SPLIT',
        amount: 110_000,
        splitLines: [
          { method: 'CASH', amount: 60_000 },
          { method: 'QRIS', amount: 50_000 },
        ],
      },
      'cashier',
      'CASHIER'
    );
    assert.equal(splitPayDup.duplicateSkipped, true);

    // Cancel auto-restock test
    const cancelOrd = engine.createOrder(
      {
        storeId: mainStore.id,
        channel: 'ONLINE',
        customerName: 'Sari',
        customerPhone: '628129990002',
        items: [{ productIdOrSku: 'KOPI-ARAB', qty: 3 }],
      },
      'owner',
      'OWNER'
    );
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 20);
    engine.updateOrderStatus(
      cancelOrd.order.orderCode,
      { storeId: mainStore.id, orderStatus: 'CANCELLED' },
      'owner',
      'OWNER'
    );
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 23);

    // Refund + restock test
    const refundOrd = engine.createOrder(
      {
        storeId: mainStore.id,
        channel: 'POS',
        customerName: 'Walk-in',
        items: [{ productIdOrSku: 'KOPI-ARAB', qty: 1 }],
        paymentMethod: 'CASH',
        paidAmount: 55_000,
      },
      'cashier',
      'CASHIER'
    );
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 22);
    const refundRes = engine.processRefund(
      {
        storeId: mainStore.id,
        orderIdOrCode: refundOrd.order.orderCode,
        restockItems: true,
        reason: 'Salah varian',
      },
      'owner',
      'OWNER'
    );
    assert.equal(refundRes.order.orderStatus, 'REFUNDED');
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 23);

    // 5. POS Cashier Shift & Offline Batch Sync (conflict, FORCE_APPLY/ADJUST_QTY, duplicate skip)
    const shift = engine.openCashierShift(
      { storeId: mainStore.id, cashierName: 'Kasir Pagi', openingCash: 200_000 },
      'kasir1',
      'CASHIER'
    );
    const sync1 = engine.syncOfflinePosBatch(
      [
        {
          clientTxId: 'off_tx_1',
          idempotencyKey: 'off_idem_1',
          storeId: mainStore.id,
          shiftId: shift.id,
          customerName: 'POS Offline Valid',
          items: [{ productIdOrSku: 'KOPI-ARAB', qty: 2 }],
          paymentMethod: 'CASH',
          paidAmount: 110_000,
          cashTendered: 150_000,
          createdAtMs: Date.now(),
        },
        {
          clientTxId: 'off_tx_conflict',
          idempotencyKey: 'off_idem_conflict',
          storeId: mainStore.id,
          customerName: 'POS Offline Oversell',
          items: [{ productIdOrSku: 'KOPI-ARAB', qty: 500 }],
          paymentMethod: 'CASH',
          paidAmount: 100_000,
          createdAtMs: Date.now(),
        },
      ],
      'kasir1',
      'CASHIER'
    );
    assert.equal(sync1.syncedCount, 1);
    assert.equal(sync1.conflictCount, 1);
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 21);

    // Retry same off_idem_1 -> DUPLICATE_SKIPPED
    const syncDup = engine.syncOfflinePosBatch(
      [
        {
          clientTxId: 'off_tx_1',
          idempotencyKey: 'off_idem_1',
          storeId: mainStore.id,
          items: [{ productIdOrSku: 'KOPI-ARAB', qty: 2 }],
          paymentMethod: 'CASH',
          paidAmount: 110_000,
          createdAtMs: Date.now(),
        },
      ],
      'kasir1',
      'CASHIER'
    );
    assert.equal(syncDup.duplicateCount, 1);
    assert.equal(engine.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 21);

    // Close shift & check variance
    const closedShift = engine.closeCashierShift(
      shift.id,
      { actualClosingCash: 310_000, closingNote: 'Pas sesuai laci' },
      'kasir1',
      'CASHIER'
    );
    assert.equal(closedShift.expectedClosingCash, 310_000);
    assert.equal(closedShift.variance, 0);

    // Receipt contains real line items and total
    const receipt = engine.buildReceiptText(ordCreated.order.orderCode);
    assert.match(receipt, /Kopi Arabika 250g/);
    assert.match(receipt, /Rp\s?110\.000/);

    // 6. CRM Opt-In / Opt-Out & Campaign Eligibility
    engine.upsertCustomer(
      { storeId: mainStore.id, name: 'Pelanggan OptOut', phone: '6287700001111', marketingOptIn: true },
      'owner',
      'OWNER'
    );
    engine.setCustomerMarketingOptIn(mainStore.id, '6287700001111', false);
    const camp = engine.createCampaign(
      {
        storeId: mainStore.id,
        title: 'Promo Akhir Pekan',
        messageTemplate: 'Diskon 10% dengan kode HEMAT10!',
        targetSegment: 'ALL',
      },
      'owner',
      'OWNER'
    );
    const elig = engine.getEligibleCampaignRecipients(camp.id);
    assert.equal(elig.recipients.some((r) => r.phone === '6287700001111'), false);

    // 7. Financial Report, Operational Expenses, Complete vs Incomplete Cost Guard & CSV
    engine.recordExpense(
      { storeId: mainStore.id, category: 'UTILITIES', title: 'Listrik Toko', amount: 25_000 },
      'owner',
      'OWNER'
    );
    const finBefore = engine.generateFinancialReport({ storeId: mainStore.id, period: 'MONTHLY' }, 'OWNER');
    assert.equal(finBefore.hasCompleteCostData, true);
    assert.equal(finBefore.netRevenue, 220_000); // 2 * 55k (ordCreated) + 2 * 55k (off_tx_1)
    assert.equal(finBefore.cogsTotal, 120_000); // 4 * 30k
    assert.equal(finBefore.grossProfit, 100_000);
    assert.equal(finBefore.operationalExpensesTotal, 25_000);
    assert.equal(finBefore.netProfit, 75_000);
    assert.match(engine.exportFinancialReportCsv(finBefore), /GrossProfit,100000/);

    // Order with missing costPrice (costPrice=0) causes netProfit -> null with warning flag
    engine.createOrder(
      {
        storeId: mainStore.id,
        channel: 'POS',
        customerName: 'Pembeli Merch',
        items: [{ productIdOrSku: 'NO-HPP', qty: 1 }],
        paymentMethod: 'CASH',
        paidAmount: 15_000,
      },
      'cashier',
      'CASHIER'
    );
    const finAfter = engine.generateFinancialReport({ storeId: mainStore.id, period: 'MONTHLY' }, 'OWNER');
    assert.equal(finAfter.hasCompleteCostData, false);
    assert.equal(finAfter.netProfit, null);

    // 8. RBAC Enforcement: CASHIER cannot read finance or manage store settings
    assert.throws(
      () => engine.generateFinancialReport({ storeId: mainStore.id, period: 'MONTHLY' }, 'CASHIER'),
      /Akses ditolak/i
    );
    assert.throws(
      () => engine.archiveStore(branch.id, true, 'kasir', 'CASHIER'),
      /Akses ditolak/i
    );

    // 9. Persistence Reload from Disk retains all entities cleanly
    const reloaded = new StoreManager(dir, logger, { telemetryBus }).getEngine();
    assert.equal(reloaded.getCenterSnapshot(mainStore.id).orders.length >= 4, true);
    assert.equal(reloaded.findProductByQuery('KOPI-ARAB', mainStore.id)?.stock, 21);

    // 10. Telemetry & Automation triggers verified
    const telQuery = telemetryBus.query({ source: 'BUSINESS', limit: 30 });
    assert.ok(telQuery.events.length >= 5);
    assert.ok(triggeredEvents.includes('BUSINESS_ORDER_CREATED'));
    assert.ok(triggeredEvents.includes('BUSINESS_PAYMENT_PAID'));
    assert.ok(notifications.some((n) => n.kind === 'NEW_ORDER_OWNER'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-BUSINESS-WHATSAPP & AI: Storefront Cart/Checkout, Owner Commands, RBAC Block & AI Approval Drafts', async () => {
  const dir = makeTempDir('cuyara-bwa-');
  try {
    const logger = new StructuredBotLogger();
    const manager = new StoreManager(dir, logger);
    const engine = manager.getEngine();
    const store = engine.getActiveStore();

    engine.updateStore(
      store.id,
      { name: 'Kedai Nusantara', adminPhones: ['628111222333'] },
      'owner',
      'OWNER'
    );
    engine.upsertProduct(
      {
        storeId: store.id,
        sku: 'TEH-01',
        name: 'Teh Melati Premium',
        category: 'Minuman',
        costPrice: 12_000,
        price: 25_000,
        stock: 3, // <= default threshold 5 -> triggers low stock draft
        lowStockThreshold: 5,
      },
      'owner',
      'OWNER'
    );

    // Non-owner can browse catalog, add to cart & checkout
    const katalogRes = manager.executeTextCommand({
      commandName: 'katalog',
      argsText: '',
      prefix: '#',
      botId: 'default',
      senderDigits: '6289988776655',
      senderName: 'Pembeli WA',
      isOwner: false,
    });
    assert.match(katalogRes.text, /Teh Melati Premium/);

    const addCartRes = manager.executeTextCommand({
      commandName: 'keranjang',
      argsText: 'tambah TEH-01 x2',
      prefix: '#',
      botId: 'default',
      senderDigits: '6289988776655',
      senderName: 'Pembeli WA',
      isOwner: false,
    });
    assert.match(addCartRes.text, /Rp\s?50\.000/);

    const checkoutRes = manager.executeTextCommand({
      commandName: 'checkout',
      argsText: '',
      prefix: '#',
      botId: 'default',
      senderDigits: '6289988776655',
      senderName: 'Pembeli WA',
      isOwner: false,
    });
    assert.match(checkoutRes.text, /CHECKOUT BERHASIL/);
    assert.equal(engine.findProductByQuery('TEH-01', store.id)?.stock, 1);

    // Opt-out via #stoppromo
    const stopRes = manager.executeTextCommand({
      commandName: 'stoppromo',
      argsText: '',
      prefix: '#',
      botId: 'default',
      senderDigits: '6289988776655',
      senderName: 'Pembeli WA',
      isOwner: false,
    });
    assert.match(stopRes.text, /berhenti berlangganan/i);
    assert.equal(
      engine.getCenterSnapshot(store.id).customers.find((c) => c.phone === '6289988776655')?.marketingOptIn,
      false
    );

    // Non-owner blocked from #bisnis, #omzet, #stok update
    const blockedBisnis = manager.executeTextCommand({
      commandName: 'bisnis',
      argsText: '',
      prefix: '#',
      botId: 'default',
      senderDigits: '6289988776655',
      senderName: 'Pembeli WA',
      isOwner: false,
    });
    assert.match(blockedBisnis.text, /Akses ditolak/i);

    // Owner/admin allowed for #bisnis & #laporanstok & #stok update
    const ownerBisnis = manager.executeTextCommand({
      commandName: 'bisnis',
      argsText: 'bulanan',
      prefix: '#',
      botId: 'default',
      senderDigits: '628111222333',
      senderName: 'Owner',
      isOwner: true,
    });
    assert.match(ownerBisnis.text, /Pendapatan Bersih/);
    assert.match(ownerBisnis.text, /Rp\s?50\.000/);

    const ownerStockUpdate = manager.executeTextCommand({
      commandName: 'stok',
      argsText: 'update TEH-01 12',
      prefix: '#',
      botId: 'default',
      senderDigits: '628111222333',
      senderName: 'Owner',
      isOwner: true,
    });
    assert.match(ownerStockUpdate.text, /12/);

    // Restore low stock so AI assistant proposes a restock draft
    engine.adjustProductStock('TEH-01', 2, store.id, 'owner');

    // AI Business Assistant: deterministic grounded query & approval-gated draft
    const aiOwner = await manager.getAiAssistant().queryBusinessAssistant({
      storeId: store.id,
      question: 'Apa produk yang stok hampir habis dan berapa laba bersih bulan ini?',
      role: 'OWNER',
      useGemini: false,
    });
    assert.equal(aiOwner.usedGemini, false);
    assert.ok(aiOwner.suggestedActions.some((a) => a.kind === 'RESTOCK_DRAFT' && a.requiresApproval));

    // RBAC check on AI Assistant: CASHIER blocked from ai:query; MARKETING has ai:query but finance is redacted
    await assert.rejects(
      () =>
        manager.getAiAssistant().queryBusinessAssistant({
          storeId: store.id,
          question: 'Berapa omzet bulan ini?',
          role: 'CASHIER',
          useGemini: false,
        }),
      /Akses ditolak/i
    );

    const aiMarketing = await manager.getAiAssistant().queryBusinessAssistant({
      storeId: store.id,
      question: 'Berapa omzet dan laba bulan ini?',
      role: 'MARKETING',
      useGemini: false,
    });
    assert.match(aiMarketing.answer, /dibatasi|izin/i);
    assert.ok(aiMarketing.warnings.some((w) => w.includes('finance:read')));

    // Plugin Host blocks overriding reserved Business Center commands & sensitive storage access
    const cfgMgr = new ConfigManager(dir);
    const pluginDir = path.join(dir, 'plugins');
    const host = new OpenPluginHost(dir, cfgMgr, logger, pluginDir);
    const cmdVal = await host.validatePluginSubmission({
      id: 'test-biz-cmd',
      code: 'export async function execute() { return "ok"; }',
      commands: ['bisnis', 'omzet', 'keranjang', 'checkout', 'stoppromo'],
    });
    assert.equal(cmdVal.valid, false);
    assert.ok(cmdVal.errors.some((e) => e.includes('bisnis')));
    assert.ok(cmdVal.errors.some((e) => e.includes('checkout')));

    const storageVal = await host.validatePluginSubmission({
      id: 'test-biz-storage',
      code: 'const s = "business-center.json"; export async function execute() { return s; }',
      commands: ['customok'],
    });
    assert.equal(storageVal.valid, false);

    // AutomationEngine accepts BUSINESS triggers cleanly
    const auto = new AutomationEngine(dir, cfgMgr, logger, {
      patchStats: () => {},
      rememberSentId: () => {},
      isPluginActive: () => false,
    });
    const wfSnap = auto.upsertWorkflow({
      name: 'Notif Stok Rendah',
      description: 'Alert stok menipis',
      enabled: true,
      trigger: 'BUSINESS_LOW_STOCK',
      conditionLogic: 'ALL',
      conditions: [],
      actions: [{ type: 'SEND_MESSAGE', target: '628111222333@s.whatsapp.net', template: '{pesan}' }],
    });
    assert.equal(wfSnap.workflows[0].trigger, 'BUSINESS_LOW_STOCK');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-BUSINESS HTTP API: /api/business/* RBAC x-business-role, Offline Sync & Reports', async () => {
  const dir = makeTempDir('cuyara-biz-http-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '0',
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const base = `http://127.0.0.1:${handle.port}`;
      const baseHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };
      try {
        // 1. Get initial snapshot
        const snapRes = await fetch(`${base}/api/business/snapshot`, { headers: baseHeaders });
        assert.equal(snapRes.status, 200);
        const snap = (await snapRes.json()) as { activeStoreId: string };
        assert.ok(snap.activeStoreId);

        // 2. Create product as OWNER
        const prodRes = await fetch(`${base}/api/business/products`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId: snap.activeStoreId,
            sku: 'SNACK-01',
            name: 'Keripik Pisang Coklat',
            costPrice: 8000,
            price: 15000,
            stock: 25,
          }),
        });
        assert.equal(prodRes.status, 200);

        // 3. Offline POS sync via API endpoint as CASHIER
        const syncRes = await fetch(`${base}/api/business/pos/sync`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'CASHIER' },
          body: JSON.stringify({
            items: [
              {
                clientTxId: 'http_pos_1',
                idempotencyKey: 'http_idem_1',
                storeId: snap.activeStoreId,
                customerName: 'Pelanggan HTTP POS',
                items: [{ productIdOrSku: 'SNACK-01', qty: 4 }],
                paymentMethod: 'QRIS',
                paidAmount: 60000,
                createdAtMs: Date.now(),
              },
            ],
          }),
        });
        assert.equal(syncRes.status, 200);
        const syncJson = (await syncRes.json()) as { syncedCount: number; conflictCount: number };
        assert.equal(syncJson.syncedCount, 1);

        // 4. CASHIER gets HTTP 403 on financial report
        const cashierFinRes = await fetch(
          `${base}/api/business/reports/financial?storeId=${encodeURIComponent(snap.activeStoreId)}`,
          { headers: { ...baseHeaders, 'x-business-role': 'CASHIER' } }
        );
        assert.equal(cashierFinRes.status, 403);

        // 5. OWNER gets HTTP 200 with accurate P&L metrics
        const ownerFinRes = await fetch(
          `${base}/api/business/reports/financial?storeId=${encodeURIComponent(snap.activeStoreId)}&period=MONTHLY`,
          { headers: { ...baseHeaders, 'x-business-role': 'OWNER' } }
        );
        assert.equal(ownerFinRes.status, 200);
        const ownerFin = (await ownerFinRes.json()) as {
          netRevenue: number;
          cogsTotal: number;
          grossProfit: number;
          netProfit: number | null;
        };
        assert.equal(ownerFin.netRevenue, 60_000);
        assert.equal(ownerFin.cogsTotal, 32_000);
        assert.equal(ownerFin.grossProfit, 28_000);
        assert.equal(ownerFin.netProfit, 28_000);

        // 6. AI Query endpoint responds with grounded citations
        const aiRes = await fetch(`${base}/api/business/ai/query`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId: snap.activeStoreId,
            question: 'Produk terlaris bulan ini?',
            useGemini: false,
          }),
        });
        assert.equal(aiRes.status, 200);
        const aiJson = (await aiRes.json()) as { answer: string; citations: unknown[] };
        assert.match(aiJson.answer, /Keripik Pisang Coklat/);
        assert.ok(aiJson.citations.length >= 2);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('CORE-BUSINESS-HARDENING: WAL recovery & quarantine, non-double-restock, backup/restore, concurrent checkout serialization & RBAC escalation 403', async () => {
  const dir = makeTempDir('cuyara-biz-harden-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  try {
    // Part A: WAL recovery & corrupt main JSON quarantine + non-double-restock
    const logger = new StructuredBotLogger();
    const mgr1 = new StoreManager(dir, logger);
    const eng1 = mgr1.getEngine();
    const store1 = eng1.getActiveStore();
    eng1.upsertProduct(
      {
        storeId: store1.id,
        sku: 'WAL-ITEM',
        name: 'Produk Uji WAL',
        costPrice: 10_000,
        price: 20_000,
        stock: 10,
      },
      'owner',
      'OWNER'
    );
    const ord = eng1.createOrder(
      {
        storeId: store1.id,
        channel: 'ONLINE',
        customerName: 'Uji Double Restock',
        customerPhone: '628123400011',
        items: [{ productIdOrSku: 'WAL-ITEM', qty: 3 }],
        paymentMethod: 'QRIS',
        paidAmount: 60_000,
      },
      'owner',
      'OWNER'
    );
    assert.equal(eng1.findProductByQuery('WAL-ITEM', store1.id)?.stock, 7);

    // Cancel paid order -> stock restored once to 10; stockRestocked guard blocks double-restock on subsequent refund
    eng1.updateOrderStatus(
      ord.order.orderCode,
      { storeId: store1.id, orderStatus: 'CANCELLED' },
      'owner',
      'OWNER'
    );
    assert.equal(eng1.findProductByQuery('WAL-ITEM', store1.id)?.stock, 10);
    assert.equal(eng1.getOrderByIdOrCode(ord.order.orderCode, store1.id).stockRestocked, true);

    eng1.processRefund(
      {
        storeId: store1.id,
        orderIdOrCode: ord.order.orderCode,
        restockItems: true,
        reason: 'Double restock guard check',
      },
      'owner',
      'OWNER'
    );
    assert.equal(eng1.findProductByQuery('WAL-ITEM', store1.id)?.stock, 10);

    // Export backup before simulating corruption
    const validBackupJson = JSON.stringify(eng1.getCenterSnapshot(store1.id));

    // Corrupt main JSON file directly on disk (WAL file stays intact)
    const mainJsonPath = path.join(dir, 'business-center.json');
    fs.writeFileSync(mainJsonPath, '{CORRUPT_NOT_VALID_JSON', 'utf8');

    const mgrRecovered = new StoreManager(dir, logger);
    const engRecovered = mgrRecovered.getEngine();
    assert.ok(engRecovered.getRecoveryWarnings().length >= 1);
    assert.equal(engRecovered.findProductByQuery('WAL-ITEM', store1.id)?.stock, 10);
    const filesInDir = fs.readdirSync(dir);
    assert.ok(filesInDir.some((f) => f.startsWith('business-center.corrupt-')));

    // Backup restore validation: reject negative stock/malformed JSON
    assert.throws(
      () => engRecovered.importBackupJson('{invalid', { mode: 'REPLACE', actor: 'owner', role: 'OWNER' }),
      /JSON/i
    );
    assert.throws(
      () =>
        engRecovered.importBackupJson(
          JSON.stringify({ stores: [{ id: 's1', name: 'X' }], products: [{ id: 'p1', storeId: 's1', sku: 'A', name: 'A', price: -50, stock: 1 }] }),
          { mode: 'REPLACE', actor: 'owner', role: 'OWNER' }
        ),
      /negatif|tidak valid/i
    );
    const restoreReport = engRecovered.importBackupJson(validBackupJson, {
      mode: 'MERGE',
      actor: 'owner',
      role: 'OWNER',
    });
    assert.equal(restoreReport.ok, true);

    // Part B: HTTP Server Concurrent Checkout Mutex + RBAC Escalation 403 Blocking
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '0',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
        CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
      },
      async () => {
        const handle = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const base = `http://127.0.0.1:${handle.port}`;
        const ownerHeaders = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localRpcToken,
          'x-business-role': 'OWNER',
        };
        try {
          // 1. Setup product with stock 3 and test concurrent 2x2 checkout serialization
          const upRes = await fetch(`${base}/api/business/products`, {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({
              storeId: store1.id,
              sku: 'RACE-01',
              name: 'Produk Konkuren',
              costPrice: 5_000,
              price: 10_000,
              stock: 3,
            }),
          });
          assert.equal(upRes.status, 200);

          const [r1, r2] = await Promise.all([
            fetch(`${base}/api/business/orders`, {
              method: 'POST',
              headers: ownerHeaders,
              body: JSON.stringify({
                storeId: store1.id,
                channel: 'POS',
                customerName: 'Race A',
                items: [{ productIdOrSku: 'RACE-01', qty: 2 }],
                paymentMethod: 'CASH',
                paidAmount: 20_000,
              }),
            }),
            fetch(`${base}/api/business/orders`, {
              method: 'POST',
              headers: ownerHeaders,
              body: JSON.stringify({
                storeId: store1.id,
                channel: 'POS',
                customerName: 'Race B',
                items: [{ productIdOrSku: 'RACE-01', qty: 2 }],
                paymentMethod: 'CASH',
                paidAmount: 20_000,
              }),
            }),
          ]);
          const statuses = [r1.status, r2.status].sort((a, b) => a - b);
          assert.deepEqual(statuses, [200, 400]);

          const afterSnap = (await (
            await fetch(`${base}/api/business/snapshot?storeId=${encodeURIComponent(store1.id)}`, {
              headers: ownerHeaders,
            })
          ).json()) as { products: Array<{ sku: string; stock: number }> };
          const raceProd = afterSnap.products.find((p) => p.sku === 'RACE-01');
          assert.equal(raceProd?.stock, 1);

          // 2. Reject bogus/unknown x-business-role header with HTTP 403
          const invalidRoleRes = await fetch(`${base}/api/business/snapshot`, {
            headers: { ...ownerHeaders, 'x-business-role': 'SUPER_HACKER' },
          });
          assert.equal(invalidRoleRes.status, 403);

          // 3. Issue a READ_ONLY LAN token and verify escalating to x-business-role: OWNER returns HTTP 403
          const issueLanRes = await fetch(`${base}/api/dashboard/lan/tokens`, {
            method: 'POST',
            headers: ownerHeaders,
            body: JSON.stringify({ label: 'ReadOnlyTester', scope: 'READ_ONLY' }),
          });
          assert.equal(issueLanRes.status, 200);
          const lanData = (await issueLanRes.json()) as { token?: { token: string } | string };
          const lanToken = typeof lanData.token === 'string' ? lanData.token : lanData.token?.token || '';
          assert.ok(lanToken.length > 8);

          const escalateRes = await fetch(`${base}/api/business/products`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-cuyara-dashboard-token': lanToken,
              'x-business-role': 'OWNER',
            },
            body: JSON.stringify({
              storeId: store1.id,
              sku: 'HACK-01',
              name: 'Should Fail',
              price: 1000,
            }),
          });
          assert.equal(escalateRes.status, 403);

          // Same READ_ONLY LAN token with role AUDITOR can read snapshot (200)
          const readOkRes = await fetch(`${base}/api/business/snapshot`, {
            headers: {
              'x-cuyara-dashboard-token': lanToken,
              'x-business-role': 'AUDITOR',
            },
          });
          assert.equal(readOkRes.status, 200);
        } finally {
          await handle.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
