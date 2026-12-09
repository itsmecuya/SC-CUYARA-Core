import React, { useRef, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import type { StudentWorkspaceClientSnapshot } from '../../core/studentTypes';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  Send,
  Timer,
  Upload,
  Wallet,
} from 'lucide-react';

export type StudentTabId =
  | 'dashboard'
  | 'planner'
  | 'focus'
  | 'flashcards'
  | 'notes'
  | 'assignments'
  | 'calculator'
  | 'gpa'
  | 'citations'
  | 'text-tools'
  | 'finance'
  | 'wa-archive';

interface Props {
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onNavigateTab: (tab: StudentTabId) => void;
  onToggleTaskDone: (taskId: string, done: boolean) => Promise<void>;
  onExportBundle: () => Promise<void>;
  onImportBundle: (file: File, mode: 'MERGE' | 'REPLACE') => Promise<void>;
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatRupiah(n: number): string {
  return `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
}

export const StudentDashboardPanel: React.FC<Props> = ({
  language,
  snapshot,
  busy,
  onNavigateTab,
  onToggleTaskDone,
  onExportBundle,
  onImportBundle,
}) => {
  const isId = language === 'id';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'MERGE' | 'REPLACE'>('MERGE');
  const todayDow = new Date().getDay();
  const todayClasses = snapshot.planner.scheduleBlocks.filter((b) => b.dayOfWeek === todayDow);
  const pendingTasks = snapshot.planner.tasks.filter((t) => t.status !== 'DONE');
  const activeAssignments = snapshot.assignments.assignments.filter((a) => a.status !== 'DONE');
  const pendingWaCount = snapshot.waQueue.queue.filter((q) => q.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      {/* Header Actions: Offline Diagnostics & Bundle Export/Import */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302833] bg-[#141217] p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#3DD68C]/35 bg-[#3DD68C]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#3DD68C]">
              OFFLINE-FIRST · v{snapshot.schemaVersion}
            </span>
            <span className="font-mono text-xs text-[#AAA1AC]">
              Bot Aktif: <strong className="text-[#F6F2F6]">{snapshot.activeBotId}</strong>
            </span>
          </div>
          <p className="text-xs text-[#AAA1AC] truncate">
            {isId ? 'Penyimpanan Lokal:' : 'Local Storage:'} {snapshot.diagnostics.storageDir}
          </p>
          {snapshot.diagnostics.quarantinedFiles.length > 0 && (
            <p className="text-xs text-[#F0B44D]">
              ⚠️ {snapshot.diagnostics.quarantinedFiles.length}{' '}
              {isId
                ? 'file korup dikarantina otomatis tanpa menghapus data lain.'
                : 'corrupted files quarantined safely.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onExportBundle()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-2 text-xs font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[#E92E9A]" />
            <span>{isId ? 'Export JSON' : 'Export JSON'}</span>
          </button>

          <select
            aria-label="Import mode"
            value={importMode}
            onChange={(e) => setImportMode(e.target.value as 'MERGE' | 'REPLACE')}
            className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-xs text-[#F6F2F6]"
          >
            <option value="MERGE">{isId ? 'Mode: Gabung' : 'Mode: Merge'}</option>
            <option value="REPLACE">{isId ? 'Mode: Timpa' : 'Mode: Replace'}</option>
          </select>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImportBundle(f, importMode);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E92E9A]/45 bg-[#E92E9A]/15 px-3 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#E92E9A]/25 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#E92E9A]" />
            <span>{isId ? 'Import JSON' : 'Import JSON'}</span>
          </button>
        </div>
      </div>

      {/* Schedule Conflict Warning */}
      {snapshot.scheduleConflicts.length > 0 && (
        <div className="rounded-xl border border-[#F0B44D]/45 bg-[#F0B44D]/10 p-4 text-xs text-[#F0B44D]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {isId
                  ? `Terdeteksi ${snapshot.scheduleConflicts.length} Bentrok Jadwal Kuliah`
                  : `${snapshot.scheduleConflicts.length} Schedule Conflicts Detected`}
              </p>
              {snapshot.scheduleConflicts.slice(0, 3).map((c) => (
                <p key={`${c.blockAId}-${c.blockBId}`} className="opacity-90">
                  • {(isId ? DAY_NAMES_ID : DAY_NAMES_EN)[c.dayOfWeek]}: {c.reason}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => onNavigateTab('planner')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'Kuliah Hari Ini' : 'Today Classes'}</span>
            <CalendarDays className="h-4 w-4 text-[#E92E9A]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F6F2F6]">{todayClasses.length}</p>
          <p className="mt-1 text-[11px] text-[#AAA1AC]">
            {pendingTasks.length} {isId ? 'to-do aktif' : 'active to-dos'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('assignments')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'Deadline Tugas' : 'Assignments'}</span>
            <Clock className="h-4 w-4 text-[#F0B44D]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F6F2F6]">
            {snapshot.assignments.activeCount}
          </p>
          <p className={`mt-1 text-[11px] ${snapshot.assignments.overdueCount > 0 ? 'text-[#F06476] font-semibold' : 'text-[#AAA1AC]'}`}>
            {snapshot.assignments.overdueCount} {isId ? 'terlambat' : 'overdue'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('focus')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'Fokus Hari Ini' : 'Focus Today'}</span>
            <Timer className="h-4 w-4 text-[#3DD68C]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F6F2F6]">
            {snapshot.focus.todayFocusMinutes}m
          </p>
          <p className="mt-1 text-[11px] text-[#AAA1AC]">
            Target {snapshot.planner.goals.dailyFocusTargetMinutes}m · {snapshot.focus.weekFocusMinutes}m/mgg
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('flashcards')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'Flashcard Due' : 'Due Cards'}</span>
            <Layers className="h-4 w-4 text-[#E92E9A]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F6F2F6]">
            {snapshot.flashcards.dueCount}
          </p>
          <p className="mt-1 text-[11px] text-[#AAA1AC]">
            {snapshot.flashcards.decks.length} deck · {snapshot.flashcards.cards.length} kartu
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('gpa')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'IPK / GPA' : 'Current GPA'}</span>
            <GraduationCap className="h-4 w-4 text-[#3DD68C]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F6F2F6]">
            {snapshot.gpa.summary.gpa.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[#AAA1AC]">{snapshot.gpa.summary.totalCredits} SKS</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('finance')}
          className="rounded-xl border border-[#302833] bg-[#141217] p-4 text-left hover:border-[#E92E9A]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#AAA1AC]">
            <span>{isId ? 'Saldo Bulan Ini' : 'Month Balance'}</span>
            <Wallet className="h-4 w-4 text-[#E92E9A]" />
          </div>
          <p className="mt-2 font-display text-lg font-bold text-[#F6F2F6] truncate">
            {formatRupiah(snapshot.finance.monthSummary.balance)}
          </p>
          <p className="mt-1 text-[11px] text-[#AAA1AC]">
            {snapshot.finance.monthlyBudget > 0
              ? `${snapshot.finance.monthSummary.budgetUsedPercent}% budget`
              : `${snapshot.finance.transactions.length} transaksi`}
          </p>
        </button>
      </div>

      {/* Main Two-Column Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Classes + Active To-Dos */}
        <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
              <CalendarDays className="h-4 w-4 text-[#E92E9A]" />
              <span>
                {isId
                  ? `Jadwal Hari Ini (${DAY_NAMES_ID[todayDow]})`
                  : `Today's Schedule (${DAY_NAMES_EN[todayDow]})`}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="text-xs font-semibold text-[#E92E9A] hover:underline"
            >
              {isId ? 'Kelola Jadwal →' : 'Manage Planner →'}
            </button>
          </div>
          {todayClasses.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#302833] p-4 text-xs text-[#AAA1AC]">
              {isId
                ? 'Tidak ada jadwal kuliah hari ini. Tambahkan jadwal di tab Study Planner atau via #kuliah add.'
                : 'No classes scheduled today. Add blocks in Study Planner or via #kuliah add.'}
            </p>
          ) : (
            <div className="space-y-2">
              {todayClasses.map((blk) => (
                <div
                  key={blk.id}
                  className="flex items-center justify-between rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F6F2F6]">{blk.courseName}</p>
                    <p className="text-[#AAA1AC]">
                      {blk.room || '-'} {blk.lecturer ? `· ${blk.lecturer}` : ''}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#E92E9A]">
                    {blk.startTimeHhMm}–{blk.endTimeHhMm}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#302833] pt-4">
            <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#F6F2F6]">
              <Flame className="h-3.5 w-3.5 text-[#F0B44D]" />
              <span>{isId ? 'To-Do Belajar Prioritas' : 'Active Study To-Dos'}</span>
            </h4>
            {pendingTasks.length === 0 ? (
              <p className="text-xs text-[#AAA1AC]">
                {isId ? 'Semua to-do selesai.' : 'All study tasks completed.'}
              </p>
            ) : (
              <div className="space-y-2">
                {pendingTasks.slice(0, 5).map((task) => (
                  <label
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs cursor-pointer hover:border-[#E92E9A]/40"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.status === 'DONE'}
                        onChange={(e) => void onToggleTaskDone(task.id, e.target.checked)}
                        className="accent-[#E92E9A]"
                      />
                      <span className="truncate font-medium text-[#F6F2F6]">{task.title}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#AAA1AC]">
                      {task.dueDateYmd || task.course || task.priority}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Deadlines + Notes + WA Queue Status */}
        <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
              <CheckCircle2 className="h-4 w-4 text-[#3DD68C]" />
              <span>{isId ? 'Deadline Tugas Terdekat' : 'Upcoming Assignment Deadlines'}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('assignments')}
              className="text-xs font-semibold text-[#E92E9A] hover:underline"
            >
              {isId ? 'Lihat Semua →' : 'View All →'}
            </button>
          </div>
          {activeAssignments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#302833] p-4 text-xs text-[#AAA1AC]">
              {isId
                ? 'Belum ada tugas aktif. Tambah lewat tab Tugas & Alarm atau #tugas add.'
                : 'No active assignments yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {activeAssignments.slice(0, 5).map((asg) => {
                const overdue = asg.dueAtMs !== null && asg.dueAtMs < Date.now();
                return (
                  <div
                    key={asg.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F6F2F6]">{asg.title}</p>
                      <p className="truncate text-[#AAA1AC]">{asg.course || '-'}</p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] ${
                        overdue ? 'text-[#F06476] font-bold' : 'text-[#F0B44D]'
                      }`}
                    >
                      {asg.dueDateYmd ? `${asg.dueDateYmd} ${asg.dueTimeHhMm}` : 'No deadline'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-[#302833] pt-4">
            <button
              type="button"
              onClick={() => onNavigateTab('notes')}
              className="flex items-center gap-2.5 rounded-lg border border-[#302833] bg-[#09090B] p-3 text-left text-xs hover:border-[#E92E9A]/45"
            >
              <BookOpen className="h-4 w-4 text-[#E92E9A] shrink-0" />
              <div>
                <p className="font-semibold text-[#F6F2F6]">{snapshot.notes.notes.length} Catatan</p>
                <p className="text-[11px] text-[#AAA1AC]">Smart Notes Offline</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('wa-archive')}
              className="flex items-center gap-2.5 rounded-lg border border-[#302833] bg-[#09090B] p-3 text-left text-xs hover:border-[#E92E9A]/45"
            >
              <Send className="h-4 w-4 text-[#3DD68C] shrink-0" />
              <div>
                <p className="font-semibold text-[#F6F2F6]">{pendingWaCount} Antrean WA</p>
                <p className="text-[11px] text-[#AAA1AC]">
                  {snapshot.botArchive.length} {isId ? 'Arsip Bot' : 'Bot Archives'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('calculator')}
              className="flex items-center gap-2.5 rounded-lg border border-[#302833] bg-[#09090B] p-3 text-left text-xs hover:border-[#E92E9A]/45"
            >
              <FileText className="h-4 w-4 text-[#F0B44D] shrink-0" />
              <div>
                <p className="font-semibold text-[#F6F2F6]">Kalkulator & Sitasi</p>
                <p className="text-[11px] text-[#AAA1AC]">
                  {snapshot.citations.citations.length} {isId ? 'sitasi tersimpan' : 'saved citations'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('text-tools')}
              className="flex items-center gap-2.5 rounded-lg border border-[#302833] bg-[#09090B] p-3 text-left text-xs hover:border-[#E92E9A]/45"
            >
              <Layers className="h-4 w-4 text-[#E92E9A] shrink-0" />
              <div>
                <p className="font-semibold text-[#F6F2F6]">Text Toolkit</p>
                <p className="text-[11px] text-[#AAA1AC]">
                  {snapshot.templates.templates.length} template teks
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
