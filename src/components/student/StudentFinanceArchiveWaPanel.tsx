import React, { useMemo, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import type {
  ArchiveKind,
  FinanceEntryType,
  StudentWorkspaceClientSnapshot,
} from '../../core/studentTypes';
import {
  Archive,
  CheckCircle2,
  Download,
  Megaphone,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';

interface Props {
  mode: 'finance' | 'wa-archive';
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onAddFinanceTx: (input: {
    type: FinanceEntryType;
    amount: number;
    category?: string;
    note?: string;
    dateYmd?: string;
  }) => Promise<void>;
  onDeleteFinanceTx: (id: string) => Promise<void>;
  onUpdateFinanceBudget: (monthlyBudget: number) => Promise<void>;
  onDownloadFinanceCsv: () => Promise<void>;
  onAddArchive: (input: {
    scope: 'TENANT' | 'BOT';
    kind: ArchiveKind;
    title: string;
    content: string;
  }) => Promise<void>;
  onDeleteArchive: (id: string) => Promise<void>;
  onQueueWaMessage: (targetJid: string, messageText: string) => Promise<void>;
  onFlushWaQueue: () => Promise<void>;
  onCancelWaQueue: (id: string) => Promise<void>;
  onCreateAnnouncementDraft: (targetGroupJids: string[], messageText: string) => Promise<void>;
  onConfirmAnnouncementDraft: (token: string) => Promise<void>;
  onCancelAnnouncementDraft: (token: string) => Promise<void>;
}

function formatRupiah(n: number): string {
  return `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
}

export const StudentFinanceArchiveWaPanel: React.FC<Props> = ({
  mode,
  language,
  snapshot,
  busy,
  onAddFinanceTx,
  onDeleteFinanceTx,
  onUpdateFinanceBudget,
  onDownloadFinanceCsv,
  onAddArchive,
  onDeleteArchive,
  onQueueWaMessage,
  onFlushWaQueue,
  onCancelWaQueue,
  onCreateAnnouncementDraft,
  onConfirmAnnouncementDraft,
  onCancelAnnouncementDraft,
}) => {
  const isId = language === 'id';

  // Finance state
  const [txType, setTxType] = useState<FinanceEntryType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Konsumsi/Kuliah');
  const [txNote, setTxNote] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [budgetInput, setBudgetInput] = useState(String(snapshot.finance.monthlyBudget || 0));

  // Archive & WA state
  const [arcScope, setArcScope] = useState<'TENANT' | 'BOT'>('BOT');
  const [arcTitle, setArcTitle] = useState('');
  const [arcContent, setArcContent] = useState('');
  const [arcSearch, setArcSearch] = useState('');

  const [waTarget, setWaTarget] = useState('');
  const [waMsg, setWaMsg] = useState('');

  const [annGroups, setAnnGroups] = useState('');
  const [annMsg, setAnnMsg] = useState('');

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of snapshot.finance.transactions) {
      if (tx.type !== 'EXPENSE') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      total += tx.amount;
    }
    return {
      total,
      entries: Array.from(map.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [snapshot.finance.transactions]);

  if (mode === 'finance') {
    const ms = snapshot.finance.monthSummary;
    return (
      <div className="space-y-6">
        {/* Monthly KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
            <p className="text-xs text-[#AAA1AC]">Pemasukan ({ms.ym})</p>
            <p className="mt-1 font-display text-lg font-bold text-[#3DD68C]">
              {formatRupiah(ms.income)}
            </p>
          </div>
          <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
            <p className="text-xs text-[#AAA1AC]">Pengeluaran ({ms.ym})</p>
            <p className="mt-1 font-display text-lg font-bold text-[#F06476]">
              {formatRupiah(ms.expense)}
            </p>
          </div>
          <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
            <p className="text-xs text-[#AAA1AC]">Saldo Bersih</p>
            <p className="mt-1 font-display text-lg font-bold text-[#F6F2F6]">
              {formatRupiah(ms.balance)}
            </p>
          </div>
          <div className="rounded-xl border border-[#302833] bg-[#141217] p-4">
            <p className="text-xs text-[#AAA1AC]">Budget Bulanan</p>
            <p className="mt-1 font-display text-lg font-bold text-[#F0B44D]">
              {snapshot.finance.monthlyBudget > 0 ? `${ms.budgetUsedPercent}%` : 'Belum diatur'}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Add Transaction & Budget */}
          <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs lg:col-span-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
              <Wallet className="h-4 w-4 text-[#E92E9A]" />
              <span>{isId ? 'Catat Keuangan Mahasiswa' : 'Log Student Finance'}</span>
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTxType('EXPENSE')}
                className={`rounded-lg border py-2 font-bold ${
                  txType === 'EXPENSE'
                    ? 'border-[#F06476] bg-[#F06476]/20 text-[#F06476]'
                    : 'border-[#302833] text-[#AAA1AC]'
                }`}
              >
                {isId ? 'Pengeluaran' : 'Expense'}
              </button>
              <button
                type="button"
                onClick={() => setTxType('INCOME')}
                className={`rounded-lg border py-2 font-bold ${
                  txType === 'INCOME'
                    ? 'border-[#3DD68C] bg-[#3DD68C]/20 text-[#3DD68C]'
                    : 'border-[#302833] text-[#AAA1AC]'
                }`}
              >
                {isId ? 'Pemasukan' : 'Income'}
              </button>
            </div>

            <input
              type="number"
              min={1}
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="Nominal (Rp), mis: 25000"
              className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                placeholder="Kategori (Makan/Buku/Kos)"
                className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
              />
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
              />
            </div>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Catatan transaksi"
              className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
            />
            <button
              type="button"
              disabled={busy || !txAmount || Number(txAmount) <= 0}
              onClick={async () => {
                await onAddFinanceTx({
                  type: txType,
                  amount: Number(txAmount),
                  category: txCategory,
                  note: txNote,
                  dateYmd: txDate,
                });
                setTxAmount('');
                setTxNote('');
              }}
              className="w-full rounded-lg bg-[#E92E9A] py-2.5 font-bold text-white disabled:opacity-50"
            >
              {isId ? 'Simpan Transaksi' : 'Save Transaction'}
            </button>

            <div className="flex gap-2 border-t border-[#302833] pt-4">
              <input
                type="number"
                min={0}
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="Budget bulanan"
                className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-1.5 text-[#F6F2F6]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateFinanceBudget(Number(budgetInput) || 0)}
                className="shrink-0 rounded-lg border border-[#E92E9A]/45 bg-[#E92E9A]/15 px-3 py-1.5 font-semibold text-[#F6F2F6]"
              >
                Set Budget
              </button>
            </div>
          </div>

          {/* Analytics Bar Chart + History + CSV */}
          <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#F6F2F6]">
                {isId ? 'Ringkasan Kategori & Riwayat' : 'Category Breakdown & History'}
              </h4>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onDownloadFinanceCsv()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60"
              >
                <Download className="h-3.5 w-3.5 text-[#3DD68C]" />
                <span>Export CSV</span>
              </button>
            </div>

            {expenseByCategory.entries.length > 0 && (
              <div className="space-y-2 rounded-lg border border-[#302833] bg-[#09090B] p-3">
                {expenseByCategory.entries.slice(0, 5).map(([cat, amt]) => {
                  const pct =
                    expenseByCategory.total > 0
                      ? Math.max(4, Math.round((amt / expenseByCategory.total) * 100))
                      : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#F6F2F6]">{cat}</span>
                        <span className="font-mono text-[#F06476]">{formatRupiah(amt)}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#1C1720]">
                        <div className="h-full rounded-full bg-[#E92E9A]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {snapshot.finance.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2"
                >
                  <div>
                    <p className="font-semibold text-[#F6F2F6]">
                      {tx.category} {tx.note ? `· ${tx.note}` : ''}
                    </p>
                    <p className="text-[11px] text-[#AAA1AC]">{tx.dateYmd}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono font-bold ${
                        tx.type === 'INCOME' ? 'text-[#3DD68C]' : 'text-[#F06476]'
                      }`}
                    >
                      {tx.type === 'INCOME' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteFinanceTx(tx.id)}
                      className="text-[#AAA1AC] hover:text-[#F06476]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // WA QUEUE, ANNOUNCEMENT SAFETY, & ARCHIVE MODE
  const combinedArchives = [...snapshot.botArchive, ...snapshot.archive.items].filter((a) => {
    const q = arcSearch.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q);
  });

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Safe Announcement Composer + Offline Queue */}
      <div className="space-y-5 lg:col-span-6">
        <div className="space-y-3 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
            <Megaphone className="h-4 w-4 text-[#E92E9A]" />
            <span>
              {isId
                ? `Pengumuman Grup Aman (#pengumuman · Bot: ${snapshot.activeBotId})`
                : `Safe Group Announcement (Bot: ${snapshot.activeBotId})`}
            </span>
          </h3>
          <p className="text-[11px] text-[#AAA1AC]">
            {isId
              ? 'Wajib target grup eksplisit (@g.us) dan konfirmasi token sebelum dikirim. Otomatis masuk antrean offline jika bot terputus.'
              : 'Requires explicit @g.us group targets and preview/confirm token. Auto-queues safely if offline.'}
          </p>
          <input
            type="text"
            value={annGroups}
            onChange={(e) => setAnnGroups(e.target.value)}
            placeholder="Target JID Grup (@g.us, pisah koma)"
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <textarea
            rows={3}
            value={annMsg}
            onChange={(e) => setAnnMsg(e.target.value)}
            placeholder="Isi pengumuman grup..."
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <button
            type="button"
            disabled={busy || !annGroups.trim() || !annMsg.trim()}
            onClick={async () => {
              const jids = annGroups
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              await onCreateAnnouncementDraft(jids, annMsg);
              setAnnMsg('');
            }}
            className="w-full rounded-lg bg-[#E92E9A] py-2 font-bold text-white disabled:opacity-50"
          >
            {isId ? 'Buat Preview Pengumuman (Butuh Konfirmasi)' : 'Create Draft Preview'}
          </button>

          {snapshot.waQueue.announcements.length > 0 && (
            <div className="space-y-2 border-t border-[#302833] pt-3">
              {snapshot.waQueue.announcements.slice(0, 6).map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-[#302833] bg-[#09090B] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#E92E9A]">
                      TOKEN: {d.token} · {d.status}
                    </span>
                    <span className="text-[11px] text-[#AAA1AC]">
                      {d.targetGroupJids.length} grup
                    </span>
                  </div>
                  <p className="text-[#F6F2F6]">{d.messageText}</p>
                  {d.status === 'PENDING_CONFIRM' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onConfirmAnnouncementDraft(d.token)}
                        className="inline-flex items-center gap-1 rounded bg-[#3DD68C] px-3 py-1 font-bold text-[#09090B]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Konfirmasi Kirim</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onCancelAnnouncementDraft(d.token)}
                        className="inline-flex items-center gap-1 rounded border border-[#F06476]/40 px-3 py-1 text-[#F06476]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Batalkan</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Outbox Offline Queue */}
        <div className="space-y-3 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
              <Send className="h-4 w-4 text-[#3DD68C]" />
              <span>Antrean Pesan Offline ({snapshot.waQueue.queue.length})</span>
            </h4>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onFlushWaQueue()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#3DD68C]/45 bg-[#3DD68C]/15 px-2.5 py-1 font-semibold text-[#3DD68C]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Kirim Antrean</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={waTarget}
              onChange={(e) => setWaTarget(e.target.value)}
              placeholder="Nomor/JID tujuan"
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-1.5 text-[#F6F2F6]"
            />
            <input
              type="text"
              value={waMsg}
              onChange={(e) => setWaMsg(e.target.value)}
              placeholder="Pesan cepat..."
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-1.5 text-[#F6F2F6]"
            />
            <button
              type="button"
              disabled={busy || !waTarget.trim() || !waMsg.trim()}
              onClick={async () => {
                await onQueueWaMessage(waTarget, waMsg);
                setWaMsg('');
              }}
              className="rounded-lg bg-[#E92E9A] px-2.5 py-1.5 font-semibold text-white disabled:opacity-45"
            >
              Kirim/Antre
            </button>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto">
            {snapshot.waQueue.queue.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#F6F2F6]">{q.targetJid}</p>
                  <p className="truncate text-[11px] text-[#AAA1AC]">{q.messageText}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10px] text-[#E92E9A]">{q.status}</span>
                  {q.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => void onCancelWaQueue(q.id)}
                      className="text-[#F06476] hover:underline"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Archive */}
      <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs lg:col-span-6">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
            <Archive className="h-4 w-4 text-[#E92E9A]" />
            <span>{isId ? `Arsip Akademik & Chat (${combinedArchives.length})` : `Archive (${combinedArchives.length})`}</span>
          </h3>
          <input
            type="text"
            value={arcSearch}
            onChange={(e) => setArcSearch(e.target.value)}
            placeholder="Cari arsip..."
            className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-1.5 text-[#F6F2F6]"
          />
        </div>

        <div className="space-y-2 rounded-lg border border-[#302833] bg-[#09090B] p-3">
          <div className="flex gap-2">
            <select
              value={arcScope}
              onChange={(e) => setArcScope(e.target.value as 'TENANT' | 'BOT')}
              className="rounded border border-[#302833] bg-[#141217] px-2 py-1.5 text-[#F6F2F6]"
            >
              <option value="BOT">Per-Bot ({snapshot.activeBotId})</option>
              <option value="TENANT">Workspace Umum</option>
            </select>
            <input
              type="text"
              value={arcTitle}
              onChange={(e) => setArcTitle(e.target.value)}
              placeholder="Judul arsip"
              className="w-full rounded border border-[#302833] bg-[#141217] px-2.5 py-1.5 text-[#F6F2F6]"
            />
          </div>
          <textarea
            rows={2}
            value={arcContent}
            onChange={(e) => setArcContent(e.target.value)}
            placeholder="Isi catatan / pesan penting yang diarsipkan..."
            className="w-full rounded border border-[#302833] bg-[#141217] px-2.5 py-1.5 text-[#F6F2F6]"
          />
          <button
            type="button"
            disabled={busy || !arcContent.trim()}
            onClick={async () => {
              await onAddArchive({
                scope: arcScope,
                kind: 'NOTE',
                title: arcTitle || 'Arsip Manual',
                content: arcContent,
              });
              setArcTitle('');
              setArcContent('');
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#E92E9A] px-3 py-1.5 font-semibold text-white disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Simpan Arsip</span>
          </button>
        </div>

        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {combinedArchives.map((a) => (
            <div
              key={a.id}
              className="rounded-lg border border-[#302833] bg-[#09090B] p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[#F6F2F6]">{a.title}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10px] text-[#E92E9A]">{a.kind}</span>
                  <button
                    type="button"
                    onClick={() => void onDeleteArchive(a.id)}
                    className="text-[#AAA1AC] hover:text-[#F06476]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[#AAA1AC] whitespace-pre-wrap">{a.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
