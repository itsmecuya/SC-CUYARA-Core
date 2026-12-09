import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CreditCard,
  DollarSign,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessRole,
  FinancialReportSnapshot,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { ORDER_STATUS_STYLE, PAYMENT_STATUS_STYLE, formatDateTimeId, formatRp } from './BusinessFormatters';

interface BusinessDashboardTabProps {
  snapshot: BusinessCenterSnapshot;
  report: FinancialReportSnapshot | null;
  activeRole: BusinessRole;
  offlinePendingCount: number;
  onNavigateTab: (
    tab:
      | 'dashboard'
      | 'pos'
      | 'catalog'
      | 'orders'
      | 'crm'
      | 'finance'
      | 'printer'
      | 'settings'
  ) => void;
}

export const BusinessDashboardTab: React.FC<BusinessDashboardTabProps> = ({
  snapshot,
  report,
  activeRole,
  offlinePendingCount,
  onNavigateTab,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canReadFinance = hasBusinessPermission(activeRole, 'finance:read');

  const storeProducts = snapshot.products.filter((p) => p.storeId === activeStore?.id);
  const lowStockProducts = storeProducts.filter((p) => p.stock <= p.lowStockThreshold);
  const storeOrders = snapshot.orders.filter((o) => o.storeId === activeStore?.id);
  const pendingOrders = storeOrders.filter(
    (o) => o.orderStatus === 'PENDING' || o.orderStatus === 'CONFIRMED' || o.orderStatus === 'PROCESSING'
  );
  const storeCustomers = snapshot.customers.filter((c) => c.storeId === activeStore?.id);
  const openShift = snapshot.shifts.find(
    (s) => s.storeId === activeStore?.id && s.status === 'OPEN'
  );

  const inventoryCostVal = storeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stock) * (p.costPrice || 0),
    0
  );

  return (
    <div className="space-y-4">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Omzet 30 Hari</span>
            <DollarSign className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-2 text-xl font-semibold text-white">
            {canReadFinance && report ? formatRp(report.netRevenue) : 'Terkunci (RBAC)'}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {canReadFinance && report
              ? `${report.orderCount} pesanan · rata-rata ${formatRp(report.averageOrderValue)}`
              : `Peran ${activeRole} tidak memiliki izin finance:read`}
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Laba Kotor & Margin</span>
            <TrendingUp className="h-4 w-4 text-[#34D399]" />
          </div>
          <div className="mt-2 text-xl font-semibold text-[#34D399]">
            {canReadFinance && report ? formatRp(report.grossProfit) : 'Terkunci'}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {canReadFinance && report
              ? `Margin kotor ${report.grossMarginPercent}% · HPP ${formatRp(report.cogsTotal)}`
              : 'Membutuhkan akses laporan keuangan'}
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pesanan Aktif & Piutang</span>
            <ShoppingBag className="h-4 w-4 text-[#06B6D4]" />
          </div>
          <div className="mt-2 text-xl font-semibold text-white">
            {pendingOrders.length} Diproses
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {report
              ? `Piutang belum lunas: ${formatRp(report.outstandingReceivables)}`
              : `Total pesanan toko: ${storeOrders.length}`}
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Inventori & Pelanggan</span>
            <Boxes className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-xl font-semibold text-white">
            {storeProducts.length} SKU ({lowStockProducts.length} menipis)
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Nilai modal stok: {formatRp(inventoryCostVal)} · {storeCustomers.length} pelanggan
          </div>
        </div>
      </div>

      {/* Shift & Offline Queue Status Bar */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Status Kasir / POS
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('pos')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-xs font-medium text-[#34D399] hover:bg-[#10B981]/20"
            >
              Buka Kasir <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {openShift ? (
            <div className="mt-2 space-y-1 text-sm">
              <div className="font-medium text-emerald-300">
                Shift Aktif: {openShift.cashierName}
              </div>
              <div className="text-xs text-slate-400">
                Modal: {formatRp(openShift.openingCash)} · Tunai Masuk:{' '}
                {formatRp(openShift.cashSalesTotal)} · {openShift.transactionCount} trx
              </div>
            </div>
          ) : (
            <div className="mt-2 text-sm text-slate-400">
              Belum ada shift kasir terbuka untuk toko {activeStore?.name}.
            </div>
          )}
          {offlinePendingCount > 0 && (
            <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">
              {offlinePendingCount} transaksi POS offline menunggu sinkronisasi.
            </div>
          )}
        </div>

        {/* Low Stock Alert Card */}
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Peringatan Stok Menipis ({lowStockProducts.length})
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('catalog')}
              className="text-xs text-[#06B6D4] hover:underline"
            >
              Kelola Stok
            </button>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">
              Semua produk pada {activeStore?.name} berada di atas batas minimum.
            </p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {lowStockProducts.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-medium text-slate-200">
                    {p.name} <span className="text-slate-500">({p.sku})</span>
                  </span>
                  <span className="ml-2 shrink-0 font-semibold text-amber-300">
                    {p.stock} {p.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Multi-Store Quick Comparison */}
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
              <Store className="h-3.5 w-3.5 text-[#10B981]" />
              Ringkasan Multi-Toko ({snapshot.stores.filter((s) => s.status === 'ACTIVE').length})
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="text-xs text-[#06B6D4] hover:underline"
            >
              Kelola Cabang
            </button>
          </div>
          <div className="mt-2 space-y-1.5">
            {snapshot.stores.slice(0, 4).map((st) => {
              const stOrders = snapshot.orders.filter((o) => o.storeId === st.id);
              const stRev = stOrders
                .filter((o) => o.orderStatus !== 'CANCELLED' && o.orderStatus !== 'REFUNDED')
                .reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate text-slate-200">
                    {st.name}{' '}
                    {st.id === snapshot.activeStoreId && (
                      <span className="text-[#34D399]">(Aktif)</span>
                    )}
                  </span>
                  <span className="shrink-0 font-medium text-slate-300">
                    {stOrders.length} ord · {formatRp(stRev)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Orders & Top Products */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CreditCard className="h-4 w-4 text-[#06B6D4]" />
              Pesanan Terbaru ({activeStore?.name})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs text-[#34D399] hover:underline"
            >
              Lihat Semua
            </button>
          </div>
          {storeOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
              Belum ada pesanan tercatat untuk toko ini. Mulai transaksi melalui Kasir POS, WhatsApp Bot, atau buat pesanan manual.
            </div>
          ) : (
            <div className="space-y-2">
              {storeOrders.slice(0, 6).map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {ord.orderCode} · {ord.customerName}
                    </div>
                    <div className="text-slate-400">
                      {ord.channel} · {formatDateTimeId(ord.createdAtMs)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] ${
                        ORDER_STATUS_STYLE[ord.orderStatus]
                      }`}
                    >
                      {ord.orderStatus}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] ${
                        PAYMENT_STATUS_STYLE[ord.paymentStatus]
                      }`}
                    >
                      {ord.paymentStatus}
                    </span>
                    <span className="font-semibold text-emerald-300">
                      {formatRp(ord.totalAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="h-4 w-4 text-[#10B981]" />
              Produk Terlaris & Performa
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('finance')}
              className="text-xs text-[#06B6D4] hover:underline"
            >
              Analisis Laba Rugi
            </button>
          </div>
          {!canReadFinance ? (
            <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-4 text-xs text-slate-400">
              Data analitik margin produk disembunyikan untuk peran {activeRole}.
            </div>
          ) : !report || report.topProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
              Belum ada data penjualan produk dalam periode 30 hari terakhir.
            </div>
          ) : (
            <div className="space-y-2">
              {report.topProducts.slice(0, 6).map((tp, idx) => (
                <div
                  key={tp.productId}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="mr-2 font-semibold text-[#34D399]">#{idx + 1}</span>
                    <span className="font-medium text-white">{tp.name}</span>
                    <span className="ml-2 text-slate-500">({tp.sku})</span>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-white">{formatRp(tp.revenue)}</div>
                    <div className="text-slate-400">
                      {tp.qty} unit · Laba {formatRp(tp.grossProfit)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
