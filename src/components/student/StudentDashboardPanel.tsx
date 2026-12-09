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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#3DD68C]/35 bg-[#3DD68C]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#3DD68C]">
              OFFLINE-FIRST · v{snapshot.schemaVersion}
            </span>
            <span className="font-mono text-xs text-[#94A3B8]">
              Bot Aktif: <strong className="text-[#F1F5F9]">{snapshot.activeBotId}</strong>
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] truncate">
            {isId ? 'Penyimpanan Lokal:' : 'Local Storage:'} {snapshot.diagnostics.storageDir}
          </p>
          {snapshot.diagnostics.quarantinedFiles.length > 0 && (
            <p className="text-xs text-[#FBBF24]">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{isId ? 'Export JSON' : 'Export JSON'}</span>
          </button>

          <select
            aria-label="Import mode"
            value={importMode}
            onChange={(e) => setImportMode(e.target.value as 'MERGE' | 'REPLACE')}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-xs text-[#F1F5F9]"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-[#10B981]/25 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{isId ? 'Import JSON' : 'Import JSON'}</span>
          </button>
        </div>
      </div>

      {/* Schedule Conflict Warning */}
      {snapshot.scheduleConflicts.length > 0 && (
        <div className="rounded-xl border border-[#FBBF24]/45 bg-[#FBBF24]/10 p-4 text-xs text-[#FBBF24]">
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
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'Kuliah Hari Ini' : 'Today Classes'}</span>
            <CalendarDays className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F1F5F9]">{todayClasses.length}</p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {pendingTasks.length} {isId ? 'to-do aktif' : 'active to-dos'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('assignments')}
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'Deadline Tugas' : 'Assignments'}</span>
            <Clock className="h-4 w-4 text-[#FBBF24]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F1F5F9]">
            {snapshot.assignments.activeCount}
          </p>
          <p className={`mt-1 text-[11px] ${snapshot.assignments.overdueCount > 0 ? 'text-[#FB7185] font-semibold' : 'text-[#94A3B8]'}`}>
            {snapshot.assignments.overdueCount} {isId ? 'terlambat' : 'overdue'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('focus')}
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'Fokus Hari Ini' : 'Focus Today'}</span>
            <Timer className="h-4 w-4 text-[#3DD68C]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F1F5F9]">
            {snapshot.focus.todayFocusMinutes}m
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Target {snapshot.planner.goals.dailyFocusTargetMinutes}m · {snapshot.focus.weekFocusMinutes}m/mgg
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('flashcards')}
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'Flashcard Due' : 'Due Cards'}</span>
            <Layers className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F1F5F9]">
            {snapshot.flashcards.dueCount}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {snapshot.flashcards.decks.length} deck · {snapshot.flashcards.cards.length} kartu
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('gpa')}
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'IPK / GPA' : 'Current GPA'}</span>
            <GraduationCap className="h-4 w-4 text-[#3DD68C]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#F1F5F9]">
            {snapshot.gpa.summary.gpa.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{snapshot.gpa.summary.totalCredits} SKS</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('finance')}
          className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-left hover:border-[#10B981]/50 transition"
        >
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{isId ? 'Saldo Bulan Ini' : 'Month Balance'}</span>
            <Wallet className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-2 font-display text-lg font-bold text-[#F1F5F9] truncate">
            {formatRupiah(snapshot.finance.monthSummary.balance)}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {snapshot.finance.monthlyBudget > 0
              ? `${snapshot.finance.monthSummary.budgetUsedPercent}% budget`
              : `${snapshot.finance.transactions.length} transaksi`}
          </p>
        </button>
      </div>

      {/* Main Two-Column Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Classes + Active To-Dos */}
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
              <CalendarDays className="h-4 w-4 text-[#10B981]" />
              <span>
                {isId
                  ? `Jadwal Hari Ini (${DAY_NAMES_ID[todayDow]})`
                  : `Today's Schedule (${DAY_NAMES_EN[todayDow]})`}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="text-xs font-semibold text-[#10B981] hover:underline"
            >
              {isId ? 'Kelola Jadwal →' : 'Manage Planner →'}
            </button>
          </div>
          {todayClasses.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#1E293B] p-4 text-xs text-[#94A3B8]">
              {isId
                ? 'Tidak ada jadwal kuliah hari ini. Tambahkan jadwal di tab Study Planner atau via #kuliah add.'
                : 'No classes scheduled today. Add blocks in Study Planner or via #kuliah add.'}
            </p>
          ) : (
            <div className="space-y-2">
              {todayClasses.map((blk) => (
                <div
                  key={blk.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">{blk.courseName}</p>
                    <p className="text-[#94A3B8]">
                      {blk.room || '-'} {blk.lecturer ? `· ${blk.lecturer}` : ''}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#10B981]">
                    {blk.startTimeHhMm}–{blk.endTimeHhMm}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#1E293B] pt-4">
            <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
              <Flame className="h-3.5 w-3.5 text-[#FBBF24]" />
              <span>{isId ? 'To-Do Belajar Prioritas' : 'Active Study To-Dos'}</span>
            </h4>
            {pendingTasks.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                {isId ? 'Semua to-do selesai.' : 'All study tasks completed.'}
              </p>
            ) : (
              <div className="space-y-2">
                {pendingTasks.slice(0, 5).map((task) => (
                  <label
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs cursor-pointer hover:border-[#10B981]/40"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.status === 'DONE'}
                        onChange={(e) => void onToggleTaskDone(task.id, e.target.checked)}
                        className="accent-[#10B981]"
                      />
                      <span className="truncate font-medium text-[#F1F5F9]">{task.title}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#94A3B8]">
                      {task.dueDateYmd || task.course || task.priority}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Deadlines + Notes + WA Queue Status */}
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
              <CheckCircle2 className="h-4 w-4 text-[#3DD68C]" />
              <span>{isId ? 'Deadline Tugas Terdekat' : 'Upcoming Assignment Deadlines'}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('assignments')}
              className="text-xs font-semibold text-[#10B981] hover:underline"
            >
              {isId ? 'Lihat Semua →' : 'View All →'}
            </button>
          </div>
          {activeAssignments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#1E293B] p-4 text-xs text-[#94A3B8]">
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
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F1F5F9]">{asg.title}</p>
                      <p className="truncate text-[#94A3B8]">{asg.course || '-'}</p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] ${
                        overdue ? 'text-[#FB7185] font-bold' : 'text-[#FBBF24]'
                      }`}
                    >
                      {asg.dueDateYmd ? `${asg.dueDateYmd} ${asg.dueTimeHhMm}` : 'No deadline'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-[#1E293B] pt-4">
            <button
              type="button"
              onClick={() => onNavigateTab('notes')}
              className="flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-left text-xs hover:border-[#10B981]/45"
            >
              <BookOpen className="h-4 w-4 text-[#10B981] shrink-0" />
              <div>
                <p className="font-semibold text-[#F1F5F9]">{snapshot.notes.notes.length} Catatan</p>
                <p className="text-[11px] text-[#94A3B8]">Smart Notes Offline</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('wa-archive')}
              className="flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-left text-xs hover:border-[#10B981]/45"
            >
              <Send className="h-4 w-4 text-[#3DD68C] shrink-0" />
              <div>
                <p className="font-semibold text-[#F1F5F9]">{pendingWaCount} Antrean WA</p>
                <p className="text-[11px] text-[#94A3B8]">
                  {snapshot.botArchive.length} {isId ? 'Arsip Bot' : 'Bot Archives'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('calculator')}
              className="flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-left text-xs hover:border-[#10B981]/45"
            >
              <FileText className="h-4 w-4 text-[#FBBF24] shrink-0" />
              <div>
                <p className="font-semibold text-[#F1F5F9]">Kalkulator & Sitasi</p>
                <p className="text-[11px] text-[#94A3B8]">
                  {snapshot.citations.citations.length} {isId ? 'sitasi tersimpan' : 'saved citations'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('text-tools')}
              className="flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-left text-xs hover:border-[#10B981]/45"
            >
              <Layers className="h-4 w-4 text-[#10B981] shrink-0" />
              <div>
                <p className="font-semibold text-[#F1F5F9]">Text Toolkit</p>
                <p className="text-[11px] text-[#94A3B8]">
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
