import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessPaymentMethod,
  BusinessProduct,
  BusinessRole,
  CartLineInput,
  InvoiceRenderPayload,
  SplitPaymentLine,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { printHtmlViaHiddenIframe } from '../../core/nativePrinterBridge';
import {
  clearSyncedOfflinePosRecords,
  enqueueOfflinePosTransaction,
  loadOfflinePosQueue,
  removeOfflinePosRecord,
  resolveOfflinePosConflictAction,
  runOfflinePosQueueSync,
  type OfflinePosQueuedRecord,
} from '../../core/posOfflineQueue';
import { controlApiClient } from '../../core/controlApiClient';
import { formatDateTimeId, formatRp } from './BusinessFormatters';
import { executePrinterDispatchWithBridge } from './printerDispatchHelper';

interface BusinessPosTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  isOnline: boolean;
  offlineQueue: OfflinePosQueuedRecord[];
  onRefreshQueue: (q: OfflinePosQueuedRecord[]) => void;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessPosTab: React.FC<BusinessPosTabProps> = ({
  snapshot,
  activeRole,
  isOnline,
  offlineQueue,
  onRefreshQueue,
  onSnapshotUpdated,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canOperate = hasBusinessPermission(activeRole, 'pos:operate');
  const canShift = hasBusinessPermission(activeRole, 'pos:shift');
  const canPrint = hasBusinessPermission(activeRole, 'printer:print');

  const storePrinters = useMemo(
    () => (snapshot.printers ?? []).filter((p) => p.storeId === activeStore?.id && p.enabled),
    [snapshot.printers, activeStore?.id]
  );

  const storeProducts = useMemo(
    () => snapshot.products.filter((p) => p.storeId === activeStore?.id && p.status !== 'DRAFT'),
    [snapshot.products, activeStore?.id]
  );
  const storeCategories = useMemo(
    () => snapshot.categories.filter((c) => c.storeId === activeStore?.id),
    [snapshot.categories, activeStore?.id]
  );
  const openShift = snapshot.shifts.find(
    (s) => s.storeId === activeStore?.id && s.status === 'OPEN'
  );

  // Shift form states
  const [cashierName, setCashierName] = useState('Kasir Utama');
  const [openingCash, setOpeningCash] = useState('200000');
  const [actualClosingCash, setActualClosingCash] = useState('');
  const [closingNote, setClosingNote] = useState('');

  // POS Workbench states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [cartLines, setCartLines] = useState<
    Array<{ product: BusinessProduct; variantName?: string; qty: number; manualDiscount: number }>
  >([]);
  const [promoCode, setPromoCode] = useState('');
  const [manualDiscount, setManualDiscount] = useState('0');
  const [customerName, setCustomerName] = useState('Pelanggan Toko');
  const [customerPhone, setCustomerPhone] = useState('');
  const [resellerId, setResellerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<BusinessPaymentMethod>('CASH');
  const [cashTendered, setCashTendered] = useState('');
  const [splitMethodA, setSplitMethodA] = useState<Exclude<BusinessPaymentMethod, 'SPLIT'>>('CASH');
  const [splitAmountA, setSplitAmountA] = useState('0');
  const [splitMethodB, setSplitMethodB] = useState<Exclude<BusinessPaymentMethod, 'SPLIT'>>('QRIS');
  const [splitAmountB, setSplitAmountB] = useState('0');
  const [paymentRef, setPaymentRef] = useState('');
  const [forceOfflineMode, setForceOfflineMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [lastReceiptOrderCode, setLastReceiptOrderCode] = useState<string | null>(null);
  const [lastReceiptInvoice, setLastReceiptInvoice] = useState<InvoiceRenderPayload | null>(null);
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>('');
  const [printingReceipt, setPrintingReceipt] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return storeProducts.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [storeProducts, selectedCategory, searchQuery]);

  // Live local pricing estimation matching server calculateCart
  const cartSummary = useMemo(() => {
    const selectedReseller = resellerId
      ? snapshot.resellers.find((r) => r.id === resellerId && r.storeId === activeStore?.id)
      : undefined;
    const tierRule = selectedReseller
      ? snapshot.wholesaleTiers.find((t) => t.tier === selectedReseller.tier)
      : undefined;
    const resellerPct = selectedReseller
      ? selectedReseller.discountPercentOverride ?? tierRule?.discountPercent ?? 0
      : 0;

    let subtotal = 0;
    let itemDiscountTotal = 0;
    for (const line of cartLines) {
      let unitPrice = line.product.price;
      if (line.variantName) {
        const v = line.product.variants.find((vt) => vt.name === line.variantName);
        if (v) unitPrice = Math.max(0, unitPrice + (v.priceDelta || 0));
      }
      if (
        line.product.wholesalePrice > 0 &&
        (selectedReseller || line.qty >= (line.product.wholesaleMinQty || 5))
      ) {
        unitPrice = Math.min(unitPrice, line.product.wholesalePrice);
      } else if (selectedReseller && resellerPct > 0) {
        unitPrice = Math.max(0, Math.round(unitPrice * (1 - resellerPct / 100)));
      }
      subtotal += unitPrice * line.qty;
      itemDiscountTotal += Math.max(0, line.manualDiscount || 0);
    }

    const netAfterItems = Math.max(0, subtotal - itemDiscountTotal);
    let promoDiscount = 0;
    const pCode = promoCode.trim().toUpperCase();
    const matchedPromo = pCode
      ? snapshot.promotions.find(
          (pr) => pr.storeId === activeStore?.id && pr.code.toUpperCase() === pCode && pr.active
        )
      : undefined;
    if (matchedPromo && netAfterItems >= matchedPromo.minPurchase) {
      if (matchedPromo.type === 'PERCENT') {
        promoDiscount = Math.round((netAfterItems * matchedPromo.value) / 100);
        if (matchedPromo.maxDiscount) {
          promoDiscount = Math.min(promoDiscount, matchedPromo.maxDiscount);
        }
      } else {
        promoDiscount = Math.round(matchedPromo.value);
      }
      promoDiscount = Math.min(netAfterItems, promoDiscount);
    }

    const extraDisc = Math.min(
      Math.max(0, netAfterItems - promoDiscount),
      Math.max(0, Math.round(Number(manualDiscount || 0)))
    );
    const totalDiscount = itemDiscountTotal + promoDiscount + extraDisc;
    const afterDiscount = Math.max(0, subtotal - totalDiscount);
    const taxPct = activeStore?.settings.taxRatePercent ?? 0;
    const taxAmount = taxPct > 0 ? Math.round((afterDiscount * taxPct) / 100) : 0;
    const totalAmount = afterDiscount + taxAmount;
    const tendered = Number(cashTendered || totalAmount);
    const change = paymentMethod === 'CASH' ? Math.max(0, tendered - totalAmount) : 0;

    return {
      subtotal,
      promoDiscount,
      totalDiscount,
      taxAmount,
      totalAmount,
      change,
      matchedPromo,
    };
  }, [
    cartLines,
    resellerId,
    promoCode,
    manualDiscount,
    cashTendered,
    paymentMethod,
    snapshot.resellers,
    snapshot.wholesaleTiers,
    snapshot.promotions,
    activeStore,
  ]);

  const addProductToCart = (product: BusinessProduct, variantName?: string) => {
    setCartLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.product.id === product.id && (l.variantName || '') === (variantName || '')
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [...prev, { product, variantName, qty: 1, manualDiscount: 0 }];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = barcodeInput.trim().toLowerCase();
    if (!q) return;
    const found = storeProducts.find(
      (p) =>
        p.sku.toLowerCase() === q ||
        (p.barcode && p.barcode.toLowerCase() === q) ||
        p.name.toLowerCase().includes(q)
    );
    if (!found) {
      onError(`Produk dengan SKU/Barcode "${barcodeInput}" tidak ditemukan.`);
      return;
    }
    addProductToCart(found, found.variants[0]?.name);
    setBarcodeInput('');
  };

  const handleOpenShift = async () => {
    if (!activeStore || !canShift) return;
    setBusy(true);
    try {
      const res = await controlApiClient.openCashierShift({
        storeId: activeStore.id,
        cashierName,
        openingCash: Number(openingCash || 0),
      });
      onSnapshotUpdated(res.snapshot);
      onNotify(`Shift kasir "${res.shift.cashierName}" dibuka.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuka shift kasir.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async () => {
    if (!openShift || !canShift) return;
    setBusy(true);
    try {
      const actual = Number(actualClosingCash || openShift.expectedClosingCash);
      const res = await controlApiClient.closeCashierShift(openShift.id, {
        actualClosingCash: actual,
        closingNote,
      });
      onSnapshotUpdated(res.snapshot);
      setActualClosingCash('');
      setClosingNote('');
      onNotify(
        `Shift ditutup. Selisih kas: ${formatRp(res.shift.variance ?? 0)}.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menutup shift kasir.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async () => {
    if (!activeStore || !canOperate) return;
    if (cartLines.length === 0) {
      onError('Keranjang POS masih kosong.');
      return;
    }

    const itemsPayload: CartLineInput[] = cartLines.map((l) => ({
      productIdOrSku: l.product.id,
      variantName: l.variantName,
      qty: l.qty,
      manualDiscount: l.manualDiscount || undefined,
    }));

    let splitLines: SplitPaymentLine[] | undefined;
    if (paymentMethod === 'SPLIT') {
      splitLines = [
        { method: splitMethodA, amount: Math.round(Number(splitAmountA || 0)) },
        { method: splitMethodB, amount: Math.round(Number(splitAmountB || 0)) },
      ];
    }

    const paidAmt = paymentMethod === 'CREDIT' ? 0 : cartSummary.totalAmount;
    const idemKey = `pos_${activeStore.id}_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const shouldQueueOffline = !isOnline || forceOfflineMode;

    if (shouldQueueOffline) {
      enqueueOfflinePosTransaction(
        {
          idempotencyKey: idemKey,
          storeId: activeStore.id,
          shiftId: openShift?.id,
          customerName: customerName.trim() || 'Pelanggan POS Offline',
          customerPhone: customerPhone.trim() || undefined,
          items: itemsPayload,
          promoCode: promoCode.trim() || undefined,
          manualDiscountAmount: Number(manualDiscount || 0) || undefined,
          shippingCost: 0,
          paymentMethod,
          paidAmount: paidAmt,
          cashTendered:
            paymentMethod === 'CASH'
              ? Number(cashTendered || cartSummary.totalAmount)
              : undefined,
          splitLines,
          paymentRef: paymentRef.trim() || undefined,
          note: 'Dibuat dari Kasir POS Offline',
        },
        forceOfflineMode ? 'Mode offline manual aktif' : 'Jaringan offline'
      );
      onRefreshQueue(loadOfflinePosQueue());
      setCartLines([]);
      setPromoCode('');
      setManualDiscount('0');
      setCashTendered('');
      onNotify('Transaksi disimpan ke Antrean POS Offline (localStorage).');
      return;
    }

    setBusy(true);
    try {
      const res = await controlApiClient.createBusinessOrder({
        storeId: activeStore.id,
        idempotencyKey: idemKey,
        channel: 'POS',
        customerName: customerName.trim() || 'Pelanggan Toko',
        customerPhone: customerPhone.trim() || undefined,
        resellerId: resellerId || undefined,
        shiftId: openShift?.id,
        items: itemsPayload,
        promoCode: promoCode.trim() || undefined,
        manualDiscountAmount: Number(manualDiscount || 0) || undefined,
        shippingCost: 0,
        paymentMethod,
        paidAmount: paidAmt,
        cashTendered:
          paymentMethod === 'CASH'
            ? Number(cashTendered || cartSummary.totalAmount)
            : undefined,
        splitLines,
        paymentRef: paymentRef.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      const receipt = await controlApiClient.getBusinessOrderReceipt(res.order.orderCode);
      setLastReceiptOrderCode(res.order.orderCode);
      setReceiptPreview(receipt.receiptText);
      try {
        const previewPayload = await controlApiClient.previewBusinessInvoice({
          storeId: activeStore.id,
          orderIdOrCode: res.order.orderCode,
          printerId: selectedPrinterId || undefined,
        });
        setLastReceiptInvoice(previewPayload);
      } catch {
        setLastReceiptInvoice(null);
      }
      setCartLines([]);
      setPromoCode('');
      setManualDiscount('0');
      setCashTendered('');
      onNotify(`Transaksi POS ${res.order.orderCode} berhasil dicatat!`);
    } catch (err) {
      // Auto-fallback to offline queue if fetch network failed
      const msg = err instanceof Error ? err.message : 'Gagal checkout POS.';
      if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('terputus')) {
        enqueueOfflinePosTransaction(
          {
            idempotencyKey: idemKey,
            storeId: activeStore.id,
            shiftId: openShift?.id,
            customerName: customerName.trim() || 'Pelanggan POS Offline',
            customerPhone: customerPhone.trim() || undefined,
            items: itemsPayload,
            promoCode: promoCode.trim() || undefined,
            manualDiscountAmount: Number(manualDiscount || 0) || undefined,
            shippingCost: 0,
            paymentMethod,
            paidAmount: paidAmt,
            cashTendered:
              paymentMethod === 'CASH'
                ? Number(cashTendered || cartSummary.totalAmount)
                : undefined,
            splitLines,
            paymentRef: paymentRef.trim() || undefined,
          },
          msg
        );
        onRefreshQueue(loadOfflinePosQueue());
        setCartLines([]);
        onNotify('Server tidak terjangkau — transaksi otomatis masuk Antrean POS Offline.');
      } else {
        onError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSyncOfflineNow = async () => {
    setBusy(true);
    try {
      const res = await runOfflinePosQueueSync((batch) =>
        controlApiClient.syncOfflinePosBatch(batch)
      );
      onRefreshQueue(res.queue);
      const snap = await controlApiClient.getBusinessSnapshot(activeStore?.id);
      onSnapshotUpdated(snap);
      onNotify(
        `Sync POS selesai: ${res.syncedCount} berhasil, ${res.duplicateCount} duplikat dilewati, ${res.conflictCount} konflik.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal sinkronisasi antrean POS.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Shift & Connectivity Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white">
              POS Kasir — {activeStore?.name}
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                isOnline && !forceOfflineMode
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              {isOnline && !forceOfflineMode ? 'ONLINE' : 'MODE OFFLINE AKTIF'}
            </span>
          </div>
          {openShift ? (
            <p className="text-xs text-slate-400">
              Shift: <span className="text-emerald-300">{openShift.cashierName}</span> · Modal:{' '}
              {formatRp(openShift.openingCash)} · Kas Diharapkan:{' '}
              <span className="font-semibold text-white">
                {formatRp(openShift.expectedClosingCash)}
              </span>{' '}
              · Non-Tunai: {formatRp(openShift.nonCashSalesTotal)}
            </p>
          ) : (
            <p className="text-xs text-amber-300">
              Belum ada shift kasir terbuka (opsional, disarankan buka shift untuk rekonsiliasi kas).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setForceOfflineMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              forceOfflineMode
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-[#1E293B] bg-[#131D2E] text-slate-300 hover:border-slate-500'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" />
            {forceOfflineMode ? 'Matikan Simulasi Offline' : 'Mode Antrean Offline'}
          </button>

          {canShift && !openShift && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                placeholder="Nama kasir"
                className="w-32 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="Modal kas"
                className="w-28 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleOpenShift}
                className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070B12] hover:bg-[#34D399]"
              >
                Buka Shift
              </button>
            </div>
          )}

          {canShift && openShift && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                value={actualClosingCash}
                onChange={(e) => setActualClosingCash(e.target.value)}
                placeholder={`Kas fisik (${openShift.expectedClosingCash})`}
                className="w-40 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                placeholder="Catatan tutup shift"
                className="w-36 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleCloseShift}
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
              >
                Tutup Shift
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split Grid: Product Selector & Active Cart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Product Grid */}
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-7">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk, SKU, atau barcode..."
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] py-2 pl-9 pr-3 text-xs text-white"
              />
            </div>
            <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
              <div className="relative">
                <Barcode className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#06B6D4]" />
                <input
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode / SKU + Enter"
                  className="w-48 rounded-lg border border-[#1E293B] bg-[#070B12] py-2 pl-8 pr-2.5 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg border border-[#06B6D4]/40 bg-[#06B6D4]/10 px-3 py-1.5 text-xs font-medium text-[#06B6D4] hover:bg-[#06B6D4]/20"
              >
                Scan
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`rounded-lg border px-2.5 py-1 text-xs ${
                selectedCategory === 'ALL'
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                  : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
              }`}
            >
              Semua ({storeProducts.length})
            </button>
            {storeCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.name)}
                className={`rounded-lg border px-2.5 py-1 text-xs ${
                  selectedCategory === c.name
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-8 text-center text-xs text-slate-400">
              Tidak ada produk cocok. Tambahkan produk terlebih dahulu di tab Produk & Stok.
            </div>
          ) : (
            <div className="grid max-h-[480px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {filteredProducts.map((p) => {
                const low = p.stock <= p.lowStockThreshold;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] p-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{p.name}</span>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${
                            p.stock <= 0
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                              : low
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          Stok: {p.stock} {p.unit}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {p.sku} · {p.category}
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-[#34D399]">
                        {formatRp(p.price)}
                        {p.wholesalePrice > 0 && (
                          <span className="ml-2 text-[11px] font-normal text-cyan-300">
                            Grosir {formatRp(p.wholesalePrice)} (min {p.wholesaleMinQty})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {p.variants.length > 0 ? (
                        p.variants.map((v) => (
                          <button
                            key={v.name}
                            type="button"
                            disabled={!canOperate}
                            onClick={() => addProductToCart(p, v.name)}
                            className="rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-40"
                          >
                            + {v.name} ({formatRp(p.price + (v.priceDelta || 0))})
                          </button>
                        ))
                      ) : (
                        <button
                          type="button"
                          disabled={!canOperate}
                          onClick={() => addProductToCart(p)}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" /> Tambah ke Keranjang
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Cart & Checkout */}
        <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShoppingCart className="h-4 w-4 text-[#10B981]" />
                Keranjang Kasir ({cartLines.reduce((s, l) => s + l.qty, 0)} item)
              </h3>
              {cartLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCartLines([])}
                  className="text-xs text-rose-400 hover:underline"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {cartLines.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
                Pilih produk di sebelah kiri atau scan barcode untuk memulai transaksi POS.
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {cartLines.map((line, idx) => (
                  <div
                    key={`${line.product.id}_${line.variantName || 'base'}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-white">
                        {line.product.name}
                        {line.variantName ? ` (${line.variantName})` : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatRp(line.product.price)} x {line.qty}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCartLines((prev) =>
                            prev
                              .map((l, i) => (i === idx ? { ...l, qty: l.qty - 1 } : l))
                              .filter((l) => l.qty > 0)
                          )
                        }
                        className="rounded border border-[#1E293B] bg-[#070B12] p-1 text-slate-300 hover:text-white"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center font-semibold text-white">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCartLines((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l))
                          )
                        }
                        className="rounded border border-[#1E293B] bg-[#070B12] p-1 text-slate-300 hover:text-white"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCartLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="ml-1 rounded p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Customer, Promo & Payment Controls */}
            <div className="grid grid-cols-2 gap-2 border-t border-[#1E293B] pt-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama pelanggan"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="No WA (opsional)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Kode promo"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                value={manualDiscount}
                onChange={(e) => setManualDiscount(e.target.value)}
                placeholder="Diskon manual (Rp)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <select
                value={resellerId}
                onChange={(e) => setResellerId(e.target.value)}
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">Harga Retail / Grosir Otomatis</option>
                {snapshot.resellers
                  .filter((r) => r.storeId === activeStore?.id && r.active)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      Reseller: {r.name} ({r.tier})
                    </option>
                  ))}
              </select>
            </div>

            {/* Payment Method */}
            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              <div className="grid grid-cols-3 gap-1.5">
                {(['CASH', 'QRIS', 'BANK_TRANSFER', 'EWALLET', 'SPLIT', 'CREDIT'] as BusinessPaymentMethod[]).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                        paymentMethod === m
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  )
                )}
              </div>

              {paymentMethod === 'CASH' && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder={`Uang diterima (${cartSummary.totalAmount})`}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs">
                    <span className="text-slate-400">Kembalian:</span>
                    <span className="font-semibold text-[#34D399]">
                      {formatRp(cartSummary.change)}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'SPLIT' && (
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-2">
                  <div className="space-y-1">
                    <select
                      value={splitMethodA}
                      onChange={(e) =>
                        setSplitMethodA(e.target.value as Exclude<BusinessPaymentMethod, 'SPLIT'>)
                      }
                      className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                    >
                      <option value="CASH">CASH</option>
                      <option value="QRIS">QRIS</option>
                      <option value="BANK_TRANSFER">TRANSFER</option>
                      <option value="EWALLET">EWALLET</option>
                    </select>
                    <input
                      type="number"
                      value={splitAmountA}
                      onChange={(e) => setSplitAmountA(e.target.value)}
                      placeholder="Nominal 1"
                      className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <select
                      value={splitMethodB}
                      onChange={(e) =>
                        setSplitMethodB(e.target.value as Exclude<BusinessPaymentMethod, 'SPLIT'>)
                      }
                      className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                    >
                      <option value="QRIS">QRIS</option>
                      <option value="CASH">CASH</option>
                      <option value="BANK_TRANSFER">TRANSFER</option>
                      <option value="EWALLET">EWALLET</option>
                    </select>
                    <input
                      type="number"
                      value={splitAmountB}
                      onChange={(e) => setSplitAmountB(e.target.value)}
                      placeholder="Nominal 2"
                      className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>
              )}

              {(paymentMethod === 'QRIS' ||
                paymentMethod === 'BANK_TRANSFER' ||
                paymentMethod === 'EWALLET') && (
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Referensi pembayaran / kode approval (opsional)"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                />
              )}
            </div>
          </div>

          {/* Totals & Submit */}
          <div className="space-y-2 border-t border-[#1E293B] pt-3">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Subtotal</span>
              <span>{formatRp(cartSummary.subtotal)}</span>
            </div>
            {cartSummary.totalDiscount > 0 && (
              <div className="flex justify-between text-xs text-amber-300">
                <span>
                  Diskon {cartSummary.matchedPromo ? `(${cartSummary.matchedPromo.code})` : ''}
                </span>
                <span>-{formatRp(cartSummary.totalDiscount)}</span>
              </div>
            )}
            {cartSummary.taxAmount > 0 && (
              <div className="flex justify-between text-xs text-slate-400">
                <span>Pajak ({activeStore?.settings.taxRatePercent}%)</span>
                <span>{formatRp(cartSummary.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-white">
              <span>TOTAL BAYAR</span>
              <span className="text-[#34D399]">{formatRp(cartSummary.totalAmount)}</span>
            </div>

            <button
              type="button"
              disabled={busy || cartLines.length === 0 || !canOperate}
              onClick={handleCheckout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-40"
            >
              <CreditCard className="h-4 w-4" />
              {!isOnline || forceOfflineMode
                ? 'Simpan Transaksi POS Offline'
                : 'Proses & Selesaikan Pembayaran POS'}
            </button>
          </div>
        </div>
      </div>

      {/* Offline POS Sync Queue Panel */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Antrean Sinkronisasi POS Offline ({offlineQueue.length})
            </h3>
            <p className="text-xs text-slate-400">
              Transaksi offline disimpan aman di perangkat dengan idempotency key anti-duplikat.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onRefreshQueue(clearSyncedOfflinePosRecords())}
              className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              Bersihkan Synced
            </button>
            <button
              type="button"
              disabled={busy || offlineQueue.length === 0 || !isOnline}
              onClick={handleSyncOfflineNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#06B6D4] px-3 py-1.5 text-xs font-semibold text-[#070B12] hover:bg-cyan-300 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync ke Server Sekarang
            </button>
          </div>
        </div>

        {offlineQueue.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#1E293B] p-4 text-center text-xs text-slate-400">
            Tidak ada transaksi POS tertunda di antrean offline.
          </div>
        ) : (
          <div className="space-y-2">
            {offlineQueue.map((item) => (
              <div
                key={item.clientTxId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <span>{item.customerName || 'Pelanggan POS'}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] ${
                        item.syncStatus === 'SYNCED'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : item.syncStatus === 'CONFLICT'
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {item.syncStatus}
                    </span>
                    {item.syncedOrderCode && (
                      <span className="text-[#34D399]">Order: {item.syncedOrderCode}</span>
                    )}
                  </div>
                  <div className="text-slate-400">
                    {item.items.length} baris · {item.paymentMethod} {formatRp(item.paidAmount)} ·{' '}
                    {formatDateTimeId(item.createdAtMs)}
                  </div>
                  {item.conflictReason && (
                    <div className="flex items-center gap-1 text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" /> {item.conflictReason}
                    </div>
                  )}
                  {item.lastError && !item.conflictReason && (
                    <div className="text-amber-300">{item.lastError}</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {item.syncStatus === 'CONFLICT' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onRefreshQueue(
                            resolveOfflinePosConflictAction(item.clientTxId, 'ADJUST_QTY')
                          )
                        }
                        className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                      >
                        Sesuaikan Stok Tersedia
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRefreshQueue(
                            resolveOfflinePosConflictAction(item.clientTxId, 'FORCE_APPLY')
                          )
                        }
                        className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/20"
                      >
                        Paksa Catat
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onRefreshQueue(removeOfflinePosRecord(item.clientTxId))}
                    className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Receipt Preview Modal */}
      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#1E293B] bg-[#0E1523] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" /> Struk Transaksi POS
              </h4>
              <button
                type="button"
                onClick={() => {
                  setReceiptPreview(null);
                  setLastReceiptInvoice(null);
                }}
                className="text-xs text-slate-400 hover:text-white"
              >
                Tutup
              </button>
            </div>
            <pre className="max-h-80 overflow-auto rounded-lg border border-[#1E293B] bg-[#070B12] p-3 font-mono text-xs text-slate-200">
              {lastReceiptInvoice?.receiptText || receiptPreview}
            </pre>

            {storePrinters.length > 0 && (
              <div className="mt-3">
                <select
                  value={selectedPrinterId}
                  onChange={(e) => setSelectedPrinterId(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Gunakan Printer Default Toko</option>
                  {storePrinters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.connectionType} · {p.template.paperSize})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(lastReceiptInvoice?.receiptText || receiptPreview);
                  onNotify('Struk disalin ke clipboard.');
                }}
                className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200"
              >
                Salin
              </button>
              {lastReceiptInvoice && (
                <button
                  type="button"
                  onClick={() => void printHtmlViaHiddenIframe(lastReceiptInvoice.a4Html)}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300"
                >
                  PDF / A4
                </button>
              )}
              {canPrint && lastReceiptOrderCode && (
                <button
                  type="button"
                  disabled={printingReceipt}
                  onClick={async () => {
                    if (!activeStore) return;
                    setPrintingReceipt(true);
                    try {
                      const out = await executePrinterDispatchWithBridge({
                        storeId: activeStore.id,
                        printerId: selectedPrinterId || undefined,
                        orderIdOrCode: lastReceiptOrderCode,
                        isReprint: false,
                      });
                      onSnapshotUpdated(out.snapshot);
                      if (out.ok) {
                        onNotify(out.message);
                      } else {
                        onError(out.message);
                      }
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Gagal mencetak struk POS.');
                    } finally {
                      setPrintingReceipt(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070B12] disabled:opacity-40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {printingReceipt ? 'Mencetak...' : 'Cetak Thermal'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
