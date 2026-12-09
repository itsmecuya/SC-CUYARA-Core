import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessOrder,
  BusinessOrderChannel,
  BusinessOrderWorkflowStatus,
  BusinessPaymentMethod,
  BusinessRole,
  InvoiceRenderPayload,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { formatPhoneWithSensor } from '../../core/botBridge';
import { controlApiClient } from '../../core/controlApiClient';
import { printHtmlViaHiddenIframe } from '../../core/nativePrinterBridge';
import { executePrinterDispatchWithBridge } from './printerDispatchHelper';
import {
  ALLOWED_NEXT_ORDER_STATUS,
  ORDER_STATUS_STYLE,
  PAYMENT_STATUS_STYLE,
  formatDateTimeId,
  formatRp,
  type BusinessConfirmRequest,
} from './BusinessFormatters';

interface BusinessOrdersTransactionsTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  sensorNomor: boolean;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessOrdersTransactionsTab: React.FC<BusinessOrdersTransactionsTabProps> = ({
  snapshot,
  activeRole,
  sensorNomor,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canWriteOrder = hasBusinessPermission(activeRole, 'order:write');
  const canRefund = hasBusinessPermission(activeRole, 'transaction:refund');
  const canPrint = hasBusinessPermission(activeRole, 'printer:print');

  const storePrinters = useMemo(
    () => (snapshot.printers ?? []).filter((p) => p.storeId === activeStore?.id && p.enabled),
    [snapshot.printers, activeStore?.id]
  );

  const [subTab, setSubTab] = useState<'orders' | 'transactions'>('orders');
  const [channelFilter, setChannelFilter] = useState<'ALL' | BusinessOrderChannel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BusinessOrderWorkflowStatus>('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptOrderCode, setReceiptOrderCode] = useState<string | null>(null);
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceRenderPayload | null>(null);
  const [receiptModalMode, setReceiptModalMode] = useState<'THERMAL' | 'A4'>('THERMAL');
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Manual Order form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [channel, setChannel] = useState<BusinessOrderChannel>('ONLINE');
  const [itemSku, setItemSku] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [promoCode, setPromoCode] = useState('');
  const [shippingCost, setShippingCost] = useState('0');
  const [orderNote, setOrderNote] = useState('');

  // Payment / Refund form
  const [payOrderCode, setPayOrderCode] = useState('');
  const [payMethod, setPayMethod] = useState<BusinessPaymentMethod>('QRIS');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');

  const [refundOrderCode, setRefundOrderCode] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundRestock, setRefundRestock] = useState(true);

  const storeProducts = useMemo(
    () => snapshot.products.filter((p) => p.storeId === activeStore?.id),
    [snapshot.products, activeStore?.id]
  );
  const storeOrders = useMemo(
    () =>
      snapshot.orders.filter((o) => {
        if (o.storeId !== activeStore?.id) return false;
        if (channelFilter !== 'ALL' && o.channel !== channelFilter) return false;
        if (statusFilter !== 'ALL' && o.orderStatus !== statusFilter) return false;
        return true;
      }),
    [snapshot.orders, activeStore?.id, channelFilter, statusFilter]
  );
  const storeTransactions = useMemo(
    () => snapshot.transactions.filter((t) => t.storeId === activeStore?.id),
    [snapshot.transactions, activeStore?.id]
  );

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteOrder) return;
    const skuTarget = itemSku || storeProducts[0]?.id;
    if (!skuTarget) {
      onError('Pilih produk untuk membuat pesanan.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.createBusinessOrder({
        storeId: activeStore.id,
        channel,
        customerName: custName.trim(),
        customerPhone: custPhone.trim(),
        items: [{ productIdOrSku: skuTarget, qty: Number(itemQty || 1) }],
        promoCode: promoCode.trim() || undefined,
        shippingCost: Number(shippingCost || 0),
        note: orderNote.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      setCustName('');
      setCustPhone('');
      setOrderNote('');
      onNotify(`Pesanan ${res.order.orderCode} dibuat.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusTransition = async (
    order: BusinessOrder,
    nextStatus: BusinessOrderWorkflowStatus
  ) => {
    if (!canWriteOrder) return;
    setBusy(true);
    try {
      const res = await controlApiClient.updateBusinessOrderStatus(order.id, {
        storeId: order.storeId,
        orderStatus: nextStatus,
      });
      onSnapshotUpdated(res.snapshot);
      onNotify(`Status ${order.orderCode} diperbarui -> ${nextStatus}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenReceipt = async (orderCode: string) => {
    try {
      const res = await controlApiClient.getBusinessOrderReceipt(orderCode);
      setReceiptOrderCode(orderCode);
      setReceiptPreview(res.receiptText);
      setReceiptModalMode('THERMAL');
      if (activeStore) {
        try {
          const inv = await controlApiClient.previewBusinessInvoice({
            storeId: activeStore.id,
            orderIdOrCode: orderCode,
            printerId: selectedPrinterId || undefined,
            isReprint: true,
          });
          setReceiptInvoice(inv);
        } catch {
          setReceiptInvoice(null);
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat struk.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteOrder) return;
    setBusy(true);
    try {
      const res = await controlApiClient.recordBusinessTransaction({
        storeId: activeStore.id,
        orderIdOrCode: payOrderCode.trim(),
        method: payMethod,
        amount: Number(payAmount || 0),
        reference: payRef.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      setPayAmount('');
      setPayRef('');
      onNotify(`Pembayaran ${res.transaction.txCode} tercatat (${res.order.paymentStatus}).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canRefund) return;
    setBusy(true);
    try {
      const res = await controlApiClient.refundBusinessOrder({
        storeId: activeStore.id,
        orderIdOrCode: refundOrderCode.trim(),
        amount: refundAmount ? Number(refundAmount) : undefined,
        restockItems: refundRestock,
        reason: refundReason.trim(),
      });
      onSnapshotUpdated(res.snapshot);
      setRefundReason('');
      setRefundAmount('');
      onNotify(`Refund ${res.transaction.txCode} berhasil diproses.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses refund.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E293B] bg-[#0E1523] p-3">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              subTab === 'orders'
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
            }`}
          >
            Pesanan ({storeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('transactions')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              subTab === 'transactions'
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
            }`}
          >
            Pembayaran & Refund ({storeTransactions.length})
          </button>
        </div>

        {subTab === 'orders' && (
          <div className="flex flex-wrap gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'ALL' | BusinessOrderChannel)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">Semua Kanal</option>
              <option value="POS">POS</option>
              <option value="WHATSAPP">WHATSAPP</option>
              <option value="ONLINE">ONLINE</option>
              <option value="WHOLESALE">WHOLESALE</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | BusinessOrderWorkflowStatus)
              }
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">PENDING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="READY">READY</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="REFUNDED">REFUNDED</option>
            </select>
          </div>
        )}
      </div>

      {subTab === 'orders' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Create Manual Order */}
          <form
            onSubmit={handleCreateOrder}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Plus className="h-4 w-4 text-[#10B981]" />
              Buat Pesanan Online / WA / Grosir
            </h3>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as BusinessOrderChannel)}
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              <option value="ONLINE">ONLINE</option>
              <option value="WHATSAPP">WHATSAPP</option>
              <option value="WHOLESALE">WHOLESALE</option>
            </select>
            <input
              type="text"
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Nama pelanggan *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="No WhatsApp (628...) *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <select
              value={itemSku}
              onChange={(e) => setItemSku(e.target.value)}
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              {storeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatRp(p.price)} (stok {p.stock})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={itemQty}
                onChange={(e) => setItemQty(e.target.value)}
                placeholder="Qty"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                value={shippingCost}
                onChange={(e) => setShippingCost(e.target.value)}
                placeholder="Ongkir (Rp)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Kode promo (opsional)"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Catatan pengiriman/order"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy || !canWriteOrder || storeProducts.length === 0}
              className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Buat Pesanan
            </button>
          </form>

          {/* Orders List */}
          <div className="space-y-2 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-8">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <ClipboardList className="h-4 w-4 text-[#06B6D4]" />
              Daftar Pesanan ({storeOrders.length})
            </h3>
            {storeOrders.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#1E293B] p-8 text-center text-xs text-slate-400">
                Belum ada pesanan sesuai filter saat ini.
              </div>
            ) : (
              <div className="max-h-[540px] space-y-2 overflow-y-auto">
                {storeOrders.map((ord) => {
                  const nextStates = ALLOWED_NEXT_ORDER_STATUS[ord.orderStatus] ?? [];
                  const expanded = expandedOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white">
                            {ord.orderCode} · {ord.customerName}{' '}
                            <span className="text-slate-400">
                              ({formatPhoneWithSensor(ord.customerPhone || '-', sensorNomor)})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {ord.channel} · Total{' '}
                            <span className="font-semibold text-[#34D399]">
                              {formatRp(ord.totalAmount)}
                            </span>{' '}
                            · Terbayar {formatRp(ord.paidAmount)} · {formatDateTimeId(ord.createdAtMs)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded border px-2 py-0.5 text-[11px] ${ORDER_STATUS_STYLE[ord.orderStatus]}`}>
                            {ord.orderStatus}
                          </span>
                          <span className={`rounded border px-2 py-0.5 text-[11px] ${PAYMENT_STATUS_STYLE[ord.paymentStatus]}`}>
                            {ord.paymentStatus}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(ord.orderCode)}
                            className="rounded border border-[#1E293B] bg-[#070B12] p-1.5 text-slate-300 hover:text-white"
                            title="Lihat Struk"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(expanded ? null : ord.id)}
                            className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[11px] text-cyan-300"
                          >
                            {expanded ? 'Tutup' : 'Kelola'}
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="mt-3 space-y-2 border-t border-[#1E293B] pt-2.5">
                          <div className="space-y-1">
                            {ord.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between text-[11px] text-slate-300">
                                <span>
                                  {it.name}
                                  {it.variantName ? ` (${it.variantName})` : ''} x{it.qty}
                                </span>
                                <span>{formatRp(it.lineTotal)}</span>
                              </div>
                            ))}
                          </div>

                          {canWriteOrder && nextStates.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[11px] text-slate-400">Ubah Status:</span>
                              {nextStates
                                .filter((st) => st !== 'REFUNDED')
                                .map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleStatusTransition(ord, st)}
                                    className="rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399] hover:bg-[#10B981]/20"
                                  >
                                    &rarr; {st}
                                  </button>
                                ))}
                            </div>
                          )}

                          <div className="space-y-1 border-t border-[#1E293B] pt-2 text-[11px] text-slate-400">
                            {ord.history.slice(0, 4).map((h, i) => (
                              <div key={i}>
                                • {formatDateTimeId(h.atMs)} [{h.actor}]: {h.note}
                              </div>
                            ))}
                          </div>

                          {canWriteOrder && (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSubTab('transactions');
                                  setPayOrderCode(ord.orderCode);
                                  setPayAmount(String(Math.max(0, ord.totalAmount - ord.paidAmount)));
                                }}
                                className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-300"
                              >
                                Catat Pembayaran
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onRequestConfirm({
                                    title: `Hapus Pesanan ${ord.orderCode}?`,
                                    description: `Catatan pesanan ${ord.customerName} (${formatRp(ord.totalAmount)}) akan dihapus dari daftar aktif.`,
                                    confirmLabel: 'Hapus Pesanan',
                                    onConfirm: async () => {
                                      const res = await controlApiClient.deleteBusinessOrder(
                                        ord.id,
                                        ord.storeId
                                      );
                                      onSnapshotUpdated(res.snapshot);
                                      onNotify(`Pesanan ${ord.orderCode} dihapus.`);
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300"
                              >
                                <Trash2 className="h-3 w-3" /> Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'transactions' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {/* Record Payment Form */}
            <form
              onSubmit={handleRecordPayment}
              className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CreditCard className="h-4 w-4 text-[#10B981]" />
                Catat Pembayaran / Cicilan Order
              </h3>
              <input
                type="text"
                required
                value={payOrderCode}
                onChange={(e) => setPayOrderCode(e.target.value)}
                placeholder="Kode Order (mis. ORD-...)"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as BusinessPaymentMethod)}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  <option value="QRIS">QRIS</option>
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  <option value="CASH">CASH</option>
                  <option value="EWALLET">EWALLET</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Nominal bayar (Rp)"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="No referensi / bukti transfer"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canWriteOrder}
                className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Simpan Pembayaran
              </button>
            </form>

            {/* Refund Form */}
            <form
              onSubmit={handleRefund}
              className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <RotateCcw className="h-4 w-4 text-orange-400" />
                Proses Refund & Restock
              </h3>
              <input
                type="text"
                required
                value={refundOrderCode}
                onChange={(e) => setRefundOrderCode(e.target.value)}
                placeholder="Kode Order *"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="Nominal refund (kosongkan = penuh)"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Alasan refund *"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={refundRestock}
                  onChange={(e) => setRefundRestock(e.target.checked)}
                />
                Kembalikan stok produk (Restock otomatis)
              </label>
              <button
                type="submit"
                disabled={busy || !canRefund}
                className="w-full rounded-lg border border-orange-500/40 bg-orange-500/15 px-4 py-2 text-xs font-semibold text-orange-300 disabled:opacity-40"
              >
                Jalankan Refund
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-7">
            <h3 className="mb-3 text-sm font-semibold text-white">
              Ledger Transaksi Pembayaran & Refund ({storeTransactions.length})
            </h3>
            <div className="max-h-[540px] space-y-2 overflow-y-auto">
              {storeTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {tx.txCode} · {tx.orderCode}{' '}
                      <span
                        className={
                          tx.type === 'REFUND' ? 'text-orange-300' : 'text-emerald-300'
                        }
                      >
                        [{tx.type}]
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Metode: {tx.method} {tx.reference ? `· Ref: ${tx.reference}` : ''} ·{' '}
                      {formatDateTimeId(tx.createdAtMs)}
                    </div>
                  </div>
                  <div
                    className={`font-semibold ${
                      tx.type === 'REFUND' ? 'text-orange-300' : 'text-[#34D399]'
                    }`}
                  >
                    {tx.type === 'REFUND' ? '-' : '+'}
                    {formatRp(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#1E293B] bg-[#0E1523] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                Struk &amp; Invoice Pesanan {receiptOrderCode || ''}
              </h4>
              <div className="flex items-center gap-1.5">
                {receiptInvoice && (
                  <>
                    <button
                      type="button"
                      onClick={() => setReceiptModalMode('THERMAL')}
                      className={`rounded border px-2 py-0.5 text-[11px] ${
                        receiptModalMode === 'THERMAL'
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                      }`}
                    >
                      Thermal
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiptModalMode('A4')}
                      className={`rounded border px-2 py-0.5 text-[11px] ${
                        receiptModalMode === 'A4'
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                      }`}
                    >
                      Invoice A4
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReceiptPreview(null);
                    setReceiptInvoice(null);
                  }}
                  className="ml-1 text-xs text-slate-400 hover:text-white"
                >
                  Tutup
                </button>
              </div>
            </div>

            {receiptModalMode === 'A4' && receiptInvoice ? (
              <iframe
                title="Invoice Order A4"
                srcDoc={receiptInvoice.a4Html}
                className="h-80 w-full rounded-lg border border-[#1E293B] bg-white"
              />
            ) : (
              <pre className="max-h-80 overflow-auto rounded-lg border border-[#1E293B] bg-[#070B12] p-3 font-mono text-xs text-slate-200">
                {receiptInvoice?.receiptText || receiptPreview}
              </pre>
            )}

            {storePrinters.length > 0 && (
              <div className="mt-3">
                <select
                  value={selectedPrinterId}
                  onChange={(e) => setSelectedPrinterId(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Printer Default Toko</option>
                  {storePrinters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.connectionType} · {p.template.paperSize})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              {receiptInvoice && (
                <button
                  type="button"
                  onClick={() => void printHtmlViaHiddenIframe(receiptInvoice.a4Html)}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300"
                >
                  Cetak PDF / A4
                </button>
              )}
              {canPrint && receiptOrderCode && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!activeStore) return;
                    setBusy(true);
                    try {
                      const out = await executePrinterDispatchWithBridge({
                        storeId: activeStore.id,
                        printerId: selectedPrinterId || undefined,
                        orderIdOrCode: receiptOrderCode,
                        isReprint: true,
                      });
                      onSnapshotUpdated(out.snapshot);
                      if (out.ok) {
                        onNotify(out.message);
                      } else {
                        onError(out.message);
                      }
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Gagal mencetak ulang struk.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070B12] disabled:opacity-40"
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak Ulang Thermal
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
