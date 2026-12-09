import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  Download,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  BusinessAiQueryResponse,
  BusinessCenterSnapshot,
  BusinessRole,
  ExpenseCategory,
  FinancialReportSnapshot,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { controlApiClient } from '../../core/controlApiClient';
import {
  downloadTextFile,
  formatDateTimeId,
  formatRp,
  type BusinessConfirmRequest,
} from './BusinessFormatters';

interface BusinessFinanceAiTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  report: FinancialReportSnapshot | null;
  reportPeriod: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
  reportStoreScope: 'ACTIVE' | 'ALL';
  onChangeReportFilter: (
    period: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM',
    scope: 'ACTIVE' | 'ALL'
  ) => void;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessFinanceAiTab: React.FC<BusinessFinanceAiTabProps> = ({
  snapshot,
  activeRole,
  report,
  reportPeriod,
  reportStoreScope,
  onChangeReportFilter,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canReadFinance = hasBusinessPermission(activeRole, 'finance:read');
  const canWriteFinance = hasBusinessPermission(activeRole, 'finance:write');
  const canQueryAi = hasBusinessPermission(activeRole, 'ai:query');
  const canExecuteAi = hasBusinessPermission(activeRole, 'ai:execute');

  const [subTab, setSubTab] = useState<'finance' | 'ai'>('finance');
  const [busy, setBusy] = useState(false);

  // Operational expense form
  const [expCat, setExpCat] = useState<ExpenseCategory>('OTHER');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');

  // AI Assistant state
  const [aiQuestion, setAiQuestion] = useState('Bagaimana omzet, laba kotor, dan stok menipis bulan ini?');
  const [aiResponse, setAiResponse] = useState<BusinessAiQueryResponse | null>(null);
  const [appliedDraftIds, setAppliedDraftIds] = useState<string[]>([]);

  const storeExpenses = useMemo(
    () => snapshot.expenses.filter((e) => e.storeId === activeStore?.id),
    [snapshot.expenses, activeStore?.id]
  );

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteFinance) return;
    setBusy(true);
    try {
      const res = await controlApiClient.recordBusinessExpense({
        storeId: activeStore.id,
        category: expCat,
        title: expTitle.trim(),
        amount: Number(expAmount || 0),
        note: expNote.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      setExpTitle('');
      setExpAmount('');
      setExpNote('');
      onNotify(`Biaya operasional "${res.expense.title}" tercatat.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat biaya operasional.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportReportCsv = () => {
    if (!report) return;
    const rows = [
      'Section,Metric,Value',
      `Summary,Period,${report.period}`,
      `Summary,NetRevenue,${report.netRevenue}`,
      `Summary,COGS,${report.cogsTotal}`,
      `Summary,GrossProfit,${report.grossProfit}`,
      `Summary,OperationalExpenses,${report.operationalExpensesTotal}`,
      `Summary,NetProfit,${report.netProfit ?? 'INCOMPLETE_COST_DATA'}`,
      ...report.byStore.map((s) => `Store,${s.storeName},${s.revenue}`),
      ...report.topProducts.map((p) => `Product,${p.sku} - ${p.name},${p.revenue}`),
    ];
    downloadTextFile(`cuyara-laporan-${report.period.toLowerCase()}.csv`, rows.join('\n'), 'text/csv');
    onNotify('Laporan keuangan CSV diunduh.');
  };

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canQueryAi || !aiQuestion.trim()) return;
    setBusy(true);
    try {
      const res = await controlApiClient.queryBusinessAiAssistant({
        storeId: activeStore?.id,
        question: aiQuestion.trim(),
        useGemini: true,
      });
      setAiResponse(res);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses AI Business Assistant.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyDraftAction = async (
    draft: BusinessAiQueryResponse['suggestedActions'][number]
  ) => {
    if (!activeStore || !canExecuteAi) return;
    setBusy(true);
    try {
      if (draft.kind === 'RESTOCK_DRAFT') {
        const res = await controlApiClient.recordBusinessStockMovement({
          storeId: String(draft.payload.storeId || activeStore.id),
          productIdOrSku: String(draft.payload.productIdOrSku || ''),
          type: 'STOCK_IN',
          qty: Number(draft.payload.qty || 10),
          reason: String(draft.payload.reason || 'Disetujui dari draft AI Business Assistant'),
        });
        onSnapshotUpdated(res.snapshot);
      } else if (draft.kind === 'PROMOTION_DRAFT') {
        const res = await controlApiClient.upsertBusinessPromotion({
          storeId: String(draft.payload.storeId || activeStore.id),
          code: String(draft.payload.code || 'PROMOAI'),
          name: String(draft.payload.name || 'Promo AI'),
          type: 'PERCENT',
          value: Number(draft.payload.value || 10),
          minPurchase: Number(draft.payload.minPurchase || 0),
        });
        onSnapshotUpdated(res.snapshot);
      } else if (draft.kind === 'CAMPAIGN_DRAFT') {
        const res = await controlApiClient.createBusinessCampaign({
          storeId: String(draft.payload.storeId || activeStore.id),
          title: String(draft.payload.title || 'Campaign AI'),
          messageTemplate: String(draft.payload.messageTemplate || ''),
          targetSegment: 'ALL',
        });
        onSnapshotUpdated(res.snapshot);
      }
      setAppliedDraftIds((ids) => [...ids, draft.id]);
      onNotify(`Draft "${draft.title}" berhasil disetujui & diterapkan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menerapkan draft AI.');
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
            onClick={() => setSubTab('finance')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              subTab === 'finance'
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
            }`}
          >
            Laporan Laba Rugi & Biaya
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ai')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              subTab === 'ai'
                ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#06B6D4]'
                : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
            }`}
          >
            AI Business Assistant
          </button>
        </div>

        {subTab === 'finance' && canReadFinance && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={reportPeriod}
              onChange={(e) =>
                onChangeReportFilter(
                  e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM',
                  reportStoreScope
                )
              }
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="DAILY">Hari Ini</option>
              <option value="WEEKLY">7 Hari Terakhir</option>
              <option value="MONTHLY">30 Hari Terakhir</option>
            </select>
            <select
              value={reportStoreScope}
              onChange={(e) =>
                onChangeReportFilter(reportPeriod, e.target.value as 'ACTIVE' | 'ALL')
              }
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ACTIVE">Toko Aktif ({activeStore?.name})</option>
              <option value="ALL">Konsolidasi Semua Toko</option>
            </select>
            <button
              type="button"
              onClick={handleExportReportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 hover:border-[#06B6D4]"
            >
              <Download className="h-3.5 w-3.5 text-[#06B6D4]" /> Export CSV
            </button>
          </div>
        )}
      </div>

      {subTab === 'finance' && (
        <>
          {!canReadFinance ? (
            <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              Akses Laporan Keuangan ditolak untuk peran {activeRole} (memerlukan izin finance:read).
            </div>
          ) : (
            <div className="space-y-4">
              {report && !report.hasCompleteCostData && report.orderCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                  Sebagian item terjual ({report.missingCostItemCount} baris) belum memiliki harga modal (HPP &gt; 0). Laba bersih ditahan agar tidak menampilkan angka keuntungan palsu.
                </div>
              )}

              {report && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                    <div className="text-xs text-slate-400">Omzet Bersih</div>
                    <div className="mt-1 text-lg font-bold text-white">
                      {formatRp(report.netRevenue)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Bruto {formatRp(report.grossSales)} · Diskon {formatRp(report.discountsTotal)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                    <div className="text-xs text-slate-400">HPP / Modal Terjual</div>
                    <div className="mt-1 text-lg font-bold text-cyan-300">
                      {formatRp(report.cogsTotal)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Belanja Stok: {formatRp(report.purchaseSpendTotal)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                    <div className="text-xs text-slate-400">Laba Kotor</div>
                    <div className="mt-1 text-lg font-bold text-[#34D399]">
                      {formatRp(report.grossProfit)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Margin Kotor: {report.grossMarginPercent}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                    <div className="text-xs text-slate-400">Biaya Operasional</div>
                    <div className="mt-1 text-lg font-bold text-amber-300">
                      {formatRp(report.operationalExpensesTotal)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Refund Tercatat: {formatRp(report.refundsTotal)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                    <div className="text-xs text-slate-400">Laba Bersih (Net Profit)</div>
                    <div className="mt-1 text-lg font-bold text-white">
                      {report.netProfit !== null ? formatRp(report.netProfit) : 'Data HPP Belum Lengkap'}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Tunai {formatRp(report.cashCollected)} · Non-Tunai {formatRp(report.nonCashCollected)}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Operational Expenses */}
                <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Plus className="h-4 w-4 text-[#10B981]" />
                    Catat Biaya Operasional
                  </h3>
                  <form onSubmit={handleRecordExpense} className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={expCat}
                        onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                        className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                      >
                        <option value="RENT">RENT (Sewa)</option>
                        <option value="UTILITIES">UTILITIES (Listrik/Internet)</option>
                        <option value="SALARY">SALARY (Gaji)</option>
                        <option value="MARKETING">MARKETING (Iklan)</option>
                        <option value="PACKAGING">PACKAGING</option>
                        <option value="SHIPPING">SHIPPING</option>
                        <option value="OTHER">OTHER</option>
                      </select>
                      <input
                        type="number"
                        required
                        min={1}
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="Nominal (Rp) *"
                        className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Judul biaya (mis. Listrik Toko Mei) *"
                      className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={expNote}
                      onChange={(e) => setExpNote(e.target.value)}
                      placeholder="Catatan tambahan"
                      className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy || !canWriteFinance}
                      className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
                    >
                      Simpan Biaya Operasional
                    </button>
                  </form>

                  <div className="max-h-48 space-y-1.5 overflow-y-auto border-t border-[#1E293B] pt-3">
                    {storeExpenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between rounded border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                      >
                        <div>
                          <div className="font-medium text-white">
                            [{ex.category}] {ex.title}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatDateTimeId(ex.incurredAtMs)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-amber-300">{formatRp(ex.amount)}</span>
                          {canWriteFinance && (
                            <button
                              type="button"
                              onClick={() =>
                                onRequestConfirm({
                                  title: `Hapus Biaya "${ex.title}"?`,
                                  description: `Pengeluaran sebesar ${formatRp(ex.amount)} akan dihapus dari kalkulasi laba bersih.`,
                                  confirmLabel: 'Hapus Biaya',
                                  onConfirm: async () => {
                                    const res = await controlApiClient.deleteBusinessExpense(
                                      ex.id,
                                      activeStore.id
                                    );
                                    onSnapshotUpdated(res.snapshot);
                                    onNotify(`Biaya "${ex.title}" dihapus.`);
                                  },
                                })
                              }
                              className="text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Breakdowns */}
                <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-7">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <BarChart3 className="h-4 w-4 text-[#06B6D4]" />
                    Breakdown Multi-Dimensi (Kategori, Toko, Metode Bayar)
                  </h3>
                  {report && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
                        <div className="mb-2 text-xs font-semibold text-slate-300">Per Toko</div>
                        <div className="space-y-1.5 text-xs">
                          {report.byStore.map((s) => (
                            <div key={s.storeId} className="flex justify-between">
                              <span className="text-slate-200">{s.storeName}</span>
                              <span className="font-semibold text-[#34D399]">
                                {formatRp(s.revenue)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
                        <div className="mb-2 text-xs font-semibold text-slate-300">
                          Metode Pembayaran
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {Object.entries(report.byPaymentMethod).length === 0 ? (
                            <div className="text-slate-400">Belum ada pembayaran tercatat.</div>
                          ) : (
                            Object.entries(report.byPaymentMethod).map(([m, info]) => (
                              <div key={m} className="flex justify-between">
                                <span className="text-slate-200">
                                  {m} ({info.count}x)
                                </span>
                                <span className="font-semibold text-cyan-300">
                                  {formatRp(info.amount)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 sm:col-span-2">
                        <div className="mb-2 text-xs font-semibold text-slate-300">
                          Laba Kotor per Kategori
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {report.byCategory.map((c) => (
                            <div key={c.category} className="flex justify-between">
                              <span className="text-slate-200">
                                {c.category} ({c.qty} unit)
                              </span>
                              <span className="text-slate-300">
                                Omzet {formatRp(c.revenue)} · Laba{' '}
                                <span className="font-semibold text-[#34D399]">
                                  {formatRp(c.grossProfit)}
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {subTab === 'ai' && (
        <div className="space-y-4">
          {!canQueryAi ? (
            <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              AI Business Assistant membutuhkan izin ai:query (peran saat ini: {activeRole}).
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Bot className="h-4 w-4 text-[#06B6D4]" />
                  AI Business Assistant — Terhubung Data Aktual {activeStore?.name}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Menganalisis produk terlaris, stok reorder, laba rugi aktual, dan menyiapkan draft rekomendasi yang memerlukan persetujuan eksplisit sebelum dijalankan.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Produk paling laku bulan ini?',
                  'Produk apa yang perlu segera direstock?',
                  'Berapa omzet & laba kotor minggu ini?',
                  'Bandingkan performa antar toko!',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAiQuestion(preset)}
                    className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1 text-[11px] text-slate-300 hover:border-[#06B6D4]"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAskAi} className="flex gap-2">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Tanyakan analisis bisnis aktual..."
                  className="flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#070B12]"
                >
                  <Send className="h-3.5 w-3.5" /> Tanya AI
                </button>
              </form>

              {aiResponse && (
                <div className="space-y-3 border-t border-[#1E293B] pt-3">
                  {aiResponse.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                    >
                      {w}
                    </div>
                  ))}

                  <div className="rounded-xl border border-[#1E293B] bg-[#131D2E] p-4">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Jawaban AI Business Assistant</span>
                      <span>
                        Sumber:{' '}
                        {aiResponse.usedGemini
                          ? 'Gemini API + Fakta Bisnis Aktual'
                          : 'Analitik Lokal Deterministik'}
                      </span>
                    </div>
                    <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-100">
                      {aiResponse.answer}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {aiResponse.citations.map((c, i) => (
                        <div
                          key={i}
                          className="rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-[11px]"
                        >
                          <span className="text-slate-400">{c.label}: </span>
                          <span className="font-semibold text-[#34D399]">{c.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {aiResponse.suggestedActions.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-300">
                        Draft Aksi (Memerlukan Persetujuan User)
                      </div>
                      {aiResponse.suggestedActions.map((act) => {
                        const done = appliedDraftIds.includes(act.id);
                        return (
                          <div
                            key={act.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-white">{act.title}</div>
                              <div className="text-[11px] text-slate-400">{act.description}</div>
                            </div>
                            {done ? (
                              <span className="inline-flex items-center gap-1 text-emerald-300">
                                <CheckCircle2 className="h-4 w-4" /> Diterapkan
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busy || !canExecuteAi}
                                onClick={() => handleApplyDraftAction(act)}
                                className="rounded-lg bg-[#10B981] px-3 py-1.5 text-[11px] font-semibold text-[#070B12] disabled:opacity-40"
                              >
                                Setujui & Terapkan Draft
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
