import React, { useEffect, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import type {
  FocusConfig,
  FocusPhase,
  StudentCourse,
  StudentWorkspaceClientSnapshot,
  StudyGoals,
  StudyScheduleBlock,
  StudyTask,
  TaskPriority,
} from '../../core/studentTypes';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';

interface Props {
  mode: 'planner' | 'focus';
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onUpsertCourse: (c: Partial<StudentCourse> & { name: string }) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
  onUpsertSchedule: (
    b: Partial<StudyScheduleBlock> & {
      courseName: string;
      dayOfWeek: number;
      startTimeHhMm: string;
      endTimeHhMm: string;
    }
  ) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onUpsertTask: (t: Partial<StudyTask> & { title: string }) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onUpdateGoals: (g: Partial<StudyGoals>) => Promise<void>;
  onControlFocus: (
    action: 'START' | 'PAUSE' | 'RESUME' | 'RESET' | 'COMPLETE',
    opts?: { phase?: FocusPhase; durationMinutes?: number; linkedCourse?: string }
  ) => Promise<void>;
  onUpdateFocusConfig: (patch: Partial<FocusConfig>) => Promise<void>;
}

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudentPlannerFocusPanel: React.FC<Props> = ({
  mode,
  language,
  snapshot,
  busy,
  onUpsertCourse,
  onDeleteCourse,
  onUpsertSchedule,
  onDeleteSchedule,
  onUpsertTask,
  onDeleteTask,
  onUpdateGoals,
  onControlFocus,
  onUpdateFocusConfig,
}) => {
  const isId = language === 'id';
  const dayNames = isId ? DAYS_ID : DAYS_EN;

  // Course form
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseLecturer, setCourseLecturer] = useState('');
  const [courseRoom, setCourseRoom] = useState('');
  const [courseCredits, setCourseCredits] = useState(3);

  // Schedule block form
  const [schedDay, setSchedDay] = useState(new Date().getDay());
  const [schedStart, setSchedStart] = useState('08:00');
  const [schedEnd, setSchedEnd] = useState('10:00');
  const [schedCourse, setSchedCourse] = useState('');
  const [schedRoom, setSchedRoom] = useState('');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCourse, setTaskCourse] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskFilter, setTaskFilter] = useState<'ALL' | 'ACTIVE' | 'DONE'>('ALL');

  // Goals form
  const [goalDailyMin, setGoalDailyMin] = useState(snapshot.planner.goals.dailyFocusTargetMinutes);
  const [goalWeeklyTasks, setGoalWeeklyTasks] = useState(snapshot.planner.goals.weeklyTaskTarget);

  // Focus live tick & config
  const [liveRemainingMs, setLiveRemainingMs] = useState(snapshot.focus.computedRemainingMs);
  const [focusCourse, setFocusCourse] = useState(snapshot.focus.timer.linkedCourse || '');
  const [cfgFocusMin, setCfgFocusMin] = useState(snapshot.focus.config.focusMinutes);
  const [cfgShortMin, setCfgShortMin] = useState(snapshot.focus.config.shortBreakMinutes);
  const [cfgLongMin, setCfgLongMin] = useState(snapshot.focus.config.longBreakMinutes);
  const completedNotifiedRef = React.useRef<number | null>(null);

  useEffect(() => {
    const t = snapshot.focus.timer;
    const compute = () => {
      if (t.status === 'RUNNING' && t.targetEndAtMs !== null) {
        return Math.max(0, t.targetEndAtMs - Date.now());
      }
      if (t.status === 'PAUSED' && t.pausedRemainingMs !== null) {
        return Math.max(0, t.pausedRemainingMs);
      }
      return t.durationMs;
    };
    const syncRemaining = () => {
      const rem = compute();
      setLiveRemainingMs(rem);
      if (rem <= 0 && t.targetEndAtMs && completedNotifiedRef.current !== t.targetEndAtMs) {
        completedNotifiedRef.current = t.targetEndAtMs;
        void onControlFocus('COMPLETE');
      }
    };

    setLiveRemainingMs(compute());
    if (t.status !== 'RUNNING') return;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncRemaining();
    }, 1000);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncRemaining();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [snapshot.focus.timer, snapshot.focus.computedRemainingMs, onControlFocus]);

  if (mode === 'focus') {
    const t = snapshot.focus.timer;
    const progressPct =
      t.durationMs > 0 ? Math.min(100, Math.max(0, Math.round(((t.durationMs - liveRemainingMs) / t.durationMs) * 100))) : 0;

    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#F1F5F9]">
              <Timer className="h-5 w-5 text-[#10B981]" />
              <span>{isId ? 'Timer Fokus & Pomodoro' : 'Focus & Pomodoro Timer'}</span>
            </h3>
            <span className="rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 font-mono text-xs text-[#10B981]">
              {t.phase} · {t.status}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'] as FocusPhase[]).map((ph) => (
              <button
                key={ph}
                type="button"
                disabled={busy || t.status === 'RUNNING'}
                onClick={() => void onControlFocus('RESET', { phase: ph })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  t.phase === ph
                    ? 'border-[#10B981]/60 bg-[#10B981]/20 text-[#F1F5F9]'
                    : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]'
                } disabled:opacity-50`}
              >
                {ph === 'FOCUS'
                  ? isId
                    ? 'Fokus'
                    : 'Focus'
                  : ph === 'SHORT_BREAK'
                    ? isId
                      ? 'Istirahat Singkat'
                      : 'Short Break'
                    : isId
                      ? 'Istirahat Panjang'
                      : 'Long Break'}
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#1E293B] bg-[#070B12] py-8 px-4 text-center">
            <p className="font-mono text-5xl sm:text-6xl font-extrabold tracking-tight text-[#F1F5F9]">
              {formatCountdown(liveRemainingMs)}
            </p>
            <div className="mt-4 h-2 w-full max-w-sm overflow-hidden rounded-full bg-[#131D2E]">
              <div
                className="h-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-[#94A3B8]">
              {isId ? 'Siklus selesai:' : 'Completed cycles:'}{' '}
              <strong className="text-[#F1F5F9]">{t.completedCycles}</strong> ·{' '}
              {isId ? 'Fokus hari ini:' : 'Today focus:'}{' '}
              <strong className="text-[#3DD68C]">{snapshot.focus.todayFocusMinutes} mnt</strong>
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={focusCourse}
              onChange={(e) => setFocusCourse(e.target.value)}
              placeholder={isId ? 'Mata kuliah / topik fokus (opsional)' : 'Course / topic (optional)'}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
            />
            <div className="flex flex-wrap gap-2">
              {t.status === 'IDLE' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onControlFocus('START', {
                      phase: t.phase,
                      linkedCourse: focusCourse,
                    })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#052E16] hover:bg-[#34D399]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isId ? 'Mulai' : 'Start'}</span>
                </button>
              )}
              {t.status === 'RUNNING' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onControlFocus('PAUSE')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#FBBF24]/50 bg-[#FBBF24]/15 px-4 py-2 text-xs font-bold text-[#FBBF24]"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>{isId ? 'Jeda' : 'Pause'}</span>
                </button>
              )}
              {t.status === 'PAUSED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onControlFocus('RESUME')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#3DD68C] px-4 py-2 text-xs font-bold text-[#070B12]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isId ? 'Lanjut' : 'Resume'}</span>
                </button>
              )}
              {(t.status === 'RUNNING' || t.status === 'PAUSED') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onControlFocus('COMPLETE')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3DD68C]/40 bg-[#3DD68C]/15 px-3 py-2 text-xs font-semibold text-[#3DD68C]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isId ? 'Catat Selesai' : 'Complete'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void onControlFocus('RESET')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#1E293B] pt-4 text-xs">
            <label className="space-y-1">
              <span className="text-[#94A3B8]">Fokus (mnt)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={cfgFocusMin}
                onChange={(e) => setCfgFocusMin(Number(e.target.value))}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-[#F1F5F9]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94A3B8]">Short Break</span>
              <input
                type="number"
                min={1}
                max={60}
                value={cfgShortMin}
                onChange={(e) => setCfgShortMin(Number(e.target.value))}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-[#F1F5F9]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94A3B8]">Long Break</span>
              <input
                type="number"
                min={1}
                max={90}
                value={cfgLongMin}
                onChange={(e) => setCfgLongMin(Number(e.target.value))}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-[#F1F5F9]"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void onUpdateFocusConfig({
                focusMinutes: cfgFocusMin,
                shortBreakMinutes: cfgShortMin,
                longBreakMinutes: cfgLongMin,
              })
            }
            className="rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#F1F5F9]"
          >
            {isId ? 'Simpan Durasi Timer' : 'Save Timer Durations'}
          </button>
        </div>

        {/* Session Log */}
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
          <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
            {isId ? `Riwayat Sesi (${snapshot.focus.sessions.length})` : `Session History (${snapshot.focus.sessions.length})`}
          </h4>
          {snapshot.focus.sessions.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              {isId ? 'Belum ada sesi fokus tercatat.' : 'No focus sessions recorded yet.'}
            </p>
          ) : (
            <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
              {snapshot.focus.sessions.slice(0, 25).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">
                      {s.phase} · {s.durationMinutes} mnt
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {s.course || 'Umum'} · {s.source}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {new Date(s.completedAtMs).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // STUDY PLANNER MODE
  const filteredTasks = snapshot.planner.tasks.filter((t) => {
    if (taskFilter === 'ACTIVE') return t.status !== 'DONE';
    if (taskFilter === 'DONE') return t.status === 'DONE';
    return true;
  });

  return (
    <div className="space-y-6">
      {snapshot.scheduleConflicts.length > 0 && (
        <div className="rounded-xl border border-[#FBBF24]/45 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{snapshot.scheduleConflicts[0].reason}</span>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Weekly Schedule Builder */}
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
            <Calendar className="h-4 w-4 text-[#10B981]" />
            <span>{isId ? 'Jadwal Kuliah Mingguan' : 'Weekly Class Schedule'}</span>
          </h3>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={schedDay}
              onChange={(e) => setSchedDay(Number(e.target.value))}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              {dayNames.map((d, idx) => (
                <option key={d} value={idx}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={schedCourse}
              onChange={(e) => setSchedCourse(e.target.value)}
              placeholder={isId ? 'Nama mata kuliah' : 'Course name'}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="time"
              value={schedStart}
              onChange={(e) => setSchedStart(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="time"
              value={schedEnd}
              onChange={(e) => setSchedEnd(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={schedRoom}
              onChange={(e) => setSchedRoom(e.target.value)}
              placeholder={isId ? 'Ruang / Lab' : 'Room / Lab'}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <button
              type="button"
              disabled={busy || !schedCourse.trim()}
              onClick={async () => {
                await onUpsertSchedule({
                  dayOfWeek: schedDay,
                  startTimeHhMm: schedStart,
                  endTimeHhMm: schedEnd,
                  courseName: schedCourse,
                  room: schedRoom,
                });
                setSchedCourse('');
                setSchedRoom('');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isId ? 'Tambah Jadwal' : 'Add Class'}</span>
            </button>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {snapshot.planner.scheduleBlocks.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                {isId ? 'Belum ada blok jadwal kuliah.' : 'No schedule blocks yet.'}
              </p>
            ) : (
              snapshot.planner.scheduleBlocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">
                      <span className="text-[#10B981]">{dayNames[b.dayOfWeek]}</span> · {b.startTimeHhMm}–{b.endTimeHhMm}
                    </p>
                    <p className="text-[#94A3B8]">
                      {b.courseName} {b.room ? `(${b.room})` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete schedule block"
                    onClick={() => void onDeleteSchedule(b.id)}
                    className="rounded p-1.5 text-[#94A3B8] hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Study To-Do List + Goals */}
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              {isId ? 'To-Do & Target Belajar' : 'Study To-Do & Goals'}
            </h3>
            <div className="flex gap-1 text-[11px]">
              {(['ALL', 'ACTIVE', 'DONE'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTaskFilter(f)}
                  className={`rounded px-2 py-1 font-semibold ${
                    taskFilter === f ? 'bg-[#10B981] text-[#052E16]' : 'bg-[#070B12] text-[#94A3B8]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={isId ? 'Judul to-do belajar' : 'Study task title'}
              className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={taskCourse}
              onChange={(e) => setTaskCourse(e.target.value)}
              placeholder={isId ? 'Mata kuliah' : 'Course'}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
            <input
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <button
              type="button"
              disabled={busy || !taskTitle.trim()}
              onClick={async () => {
                await onUpsertTask({
                  title: taskTitle,
                  course: taskCourse,
                  priority: taskPriority,
                  dueDateYmd: taskDueDate,
                });
                setTaskTitle('');
                setTaskCourse('');
                setTaskDueDate('');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isId ? 'Tambah To-Do' : 'Add To-Do'}</span>
            </button>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {filteredTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs"
              >
                <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={t.status === 'DONE'}
                    onChange={(e) =>
                      void onUpsertTask({
                        id: t.id,
                        title: t.title,
                        status: e.target.checked ? 'DONE' : 'TODO',
                      })
                    }
                    className="accent-[#10B981]"
                  />
                  <div className="min-w-0">
                    <p
                      className={`truncate font-medium ${
                        t.status === 'DONE' ? 'line-through text-[#94A3B8]' : 'text-[#F1F5F9]'
                      }`}
                    >
                      {t.title}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {t.course || '-'} · {t.priority} {t.dueDateYmd ? `· ${t.dueDateYmd}` : ''}
                    </p>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => void onDeleteTask(t.id)}
                  className="rounded p-1 text-[#94A3B8] hover:text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Target Goals */}
          <div className="flex flex-wrap items-end gap-2 border-t border-[#1E293B] pt-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[#94A3B8]">Target Fokus/Hari (mnt)</span>
              <input
                type="number"
                value={goalDailyMin}
                onChange={(e) => setGoalDailyMin(Number(e.target.value))}
                className="w-28 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-[#F1F5F9]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#94A3B8]">Target Tugas/Minggu</span>
              <input
                type="number"
                value={goalWeeklyTasks}
                onChange={(e) => setGoalWeeklyTasks(Number(e.target.value))}
                className="w-28 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-[#F1F5F9]"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void onUpdateGoals({
                  dailyFocusTargetMinutes: goalDailyMin,
                  weeklyTaskTarget: goalWeeklyTasks,
                })
              }
              className="rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 px-3 py-1.5 font-semibold text-[#F1F5F9]"
            >
              {isId ? 'Simpan Target' : 'Save Goals'}
            </button>
          </div>
        </div>
      </div>

      {/* Courses List */}
      <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
        <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
          {isId ? `Daftar Mata Kuliah (${snapshot.planner.courses.length})` : `Courses (${snapshot.planner.courses.length})`}
        </h3>
        <div className="grid gap-2 sm:grid-cols-5 text-xs">
          <input
            type="text"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            placeholder="Kode (IF101)"
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
          />
          <input
            type="text"
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder={isId ? 'Nama Mata Kuliah' : 'Course Name'}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
          />
          <input
            type="text"
            value={courseLecturer}
            onChange={(e) => setCourseLecturer(e.target.value)}
            placeholder={isId ? 'Dosen' : 'Lecturer'}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={courseRoom}
              onChange={(e) => setCourseRoom(e.target.value)}
              placeholder={isId ? 'Ruang' : 'Room'}
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={courseCredits}
              onChange={(e) => setCourseCredits(Number(e.target.value))}
              className="w-16 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 text-[#F1F5F9]"
            />
          </div>
          <button
            type="button"
            disabled={busy || !courseName.trim()}
            onClick={async () => {
              await onUpsertCourse({
                code: courseCode,
                name: courseName,
                lecturer: courseLecturer,
                room: courseRoom,
                credits: courseCredits,
              });
              setCourseCode('');
              setCourseName('');
              setCourseLecturer('');
              setCourseRoom('');
            }}
            className="rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
          >
            {isId ? '+ Mata Kuliah' : '+ Add Course'}
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {snapshot.planner.courses.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
            >
              <div>
                <p className="font-semibold text-[#F1F5F9]">
                  {c.code ? `[${c.code}] ` : ''}
                  {c.name}
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  {c.credits} SKS · {c.lecturer || '-'} {c.room ? `· ${c.room}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onDeleteCourse(c.id)}
                className="p-1 text-[#94A3B8] hover:text-[#FB7185]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
