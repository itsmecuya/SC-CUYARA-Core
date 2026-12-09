import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import type {
  StudentAlarmCapabilities,
  StudentAlarmDescriptor,
  SystemReliabilityAdapter,
} from '../core/reliabilityBridge';
import {
  calculateGpaSummary,
  computeNextFlashcardReview,
  DEFAULT_GPA_SCALE,
  evaluateScientificExpression,
  formatAcademicCitation,
  type AngleMode,
  type CitationInput,
  type GpaCourseEntry,
  type GpaGradeScaleEntry,
} from '../core/studentTools';
import type {
  ArchiveKind,
  AssignmentItem,
  FinanceEntryType,
  FocusConfig,
  FocusPhase,
  SmartNote,
  StudentCourse,
  StudentWorkspaceClientSnapshot,
  StudyGoals,
  StudyScheduleBlock,
  StudyTask,
} from '../core/studentTypes';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Quote,
  RefreshCw,
  Send,
  Timer,
  Wallet,
} from 'lucide-react';
import { StudentDashboardPanel, type StudentTabId } from './student/StudentDashboardPanel';
import { StudentPlannerFocusPanel } from './student/StudentPlannerFocusPanel';
import { StudentNotesFlashcardsPanel } from './student/StudentNotesFlashcardsPanel';
import { StudentAssignmentsAlarmsPanel } from './student/StudentAssignmentsAlarmsPanel';
import { StudentAcademicToolsPanel } from './student/StudentAcademicToolsPanel';
import { StudentFinanceArchiveWaPanel } from './student/StudentFinanceArchiveWaPanel';

interface Props {
  language: BotLanguage;
  isMock: boolean;
  activeBotId: string;
  reliabilityAdapter: SystemReliabilityAdapter;
  onOpenPdfConverter: () => void;
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseDueAtMs(dueDateYmd: string, dueTimeHhMm: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateYmd)) return null;
  const timeStr = /^\d{2}:\d{2}$/.test(dueTimeHhMm) ? dueTimeHhMm : '23:59';
  const parsed = Date.parse(`${dueDateYmd}T${timeStr}:00`);
  return Number.isFinite(parsed) ? parsed : null;
}

function createInitialMockSnapshot(activeBotId: string): StudentWorkspaceClientSnapshot {
  return {
    schemaVersion: 1,
    activeBotId,
    planner: {
      courses: [],
      scheduleBlocks: [],
      tasks: [],
      goals: {
        dailyFocusTargetMinutes: 90,
        weeklyTaskTarget: 10,
        weeklyFocusTargetMinutes: 450,
      },
    },
    scheduleConflicts: [],
    focus: {
      config: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
        autoStartNext: false,
        notifyOnFinish: true,
      },
      timer: {
        status: 'IDLE',
        phase: 'FOCUS',
        durationMs: 25 * 60_000,
        startedAtMs: null,
        pausedRemainingMs: null,
        targetEndAtMs: null,
        completedCycles: 0,
        linkedTaskId: null,
        linkedCourse: '',
      },
      sessions: [],
      computedRemainingMs: 25 * 60_000,
      todayFocusMinutes: 0,
      weekFocusMinutes: 0,
    },
    flashcards: {
      decks: [],
      cards: [],
      dueCount: 0,
    },
    notes: {
      notes: [],
    },
    assignments: {
      assignments: [],
      overdueCount: 0,
      activeCount: 0,
    },
    calcHistory: {
      history: [],
    },
    gpa: {
      scale: [...DEFAULT_GPA_SCALE],
      courses: [],
      targetGpa: null,
      summary: calculateGpaSummary([], DEFAULT_GPA_SCALE),
    },
    citations: {
      citations: [],
    },
    templates: {
      templates: [],
    },
    finance: {
      monthlyBudget: 0,
      categoryBudgets: {},
      transactions: [],
      monthSummary: {
        ym: new Date().toISOString().slice(0, 7),
        income: 0,
        expense: 0,
        balance: 0,
        budgetUsedPercent: 0,
      },
    },
    archive: {
      items: [],
    },
    botArchive: [],
    waQueue: {
      queue: [],
      announcements: [],
      announcementSentTimestamps: [],
    },
    activeAlarms: [],
    diagnostics: {
      storageDir: `preview://localStorage/student/${activeBotId}`,
      quarantinedFiles: [],
      schemaVersion: 1,
    },
  };
}

function recomputeMockDerived(snap: StudentWorkspaceClientSnapshot): StudentWorkspaceClientSnapshot {
  const now = Date.now();
  // Schedule conflicts
  const conflicts: StudentWorkspaceClientSnapshot['scheduleConflicts'] = [];
  const blocks = snap.planner.scheduleBlocks;
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      const a = blocks[i];
      const b = blocks[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (toMin(a.startTimeHhMm) < toMin(b.endTimeHhMm) && toMin(b.startTimeHhMm) < toMin(a.endTimeHhMm)) {
        conflicts.push({
          blockAId: a.id,
          blockBId: b.id,
          dayOfWeek: a.dayOfWeek,
          reason: `${a.courseName} (${a.startTimeHhMm}-${a.endTimeHhMm}) bentrok dengan ${b.courseName} (${b.startTimeHhMm}-${b.endTimeHhMm})`,
        });
      }
    }
  }

  // Assignments + Active Alarms
  const activeAssignments = snap.assignments.assignments.filter((a) => a.status !== 'DONE');
  const overdueCount = activeAssignments.filter((a) => a.dueAtMs !== null && a.dueAtMs < now).length;
  const activeAlarms = activeAssignments
    .filter((a) => a.reminderEnabled && a.dueAtMs !== null)
    .map((a) => {
      const triggerAtMs = (a.dueAtMs as number) - Math.max(0, a.reminderMinutesBefore) * 60_000;
      return {
        alarmId: a.alarmId,
        assignmentId: a.id,
        title: `Deadline Tugas: ${a.title}`,
        course: a.course,
        dueAtMs: a.dueAtMs as number,
        triggerAtMs,
      };
    })
    .filter((al) => al.triggerAtMs > now - 60_000);

  // Finance summary
  const ym = new Date().toISOString().slice(0, 7);
  let income = 0;
  let expense = 0;
  for (const tx of snap.finance.transactions) {
    if (tx.dateYmd.startsWith(ym)) {
      if (tx.type === 'INCOME') income += tx.amount;
      else expense += tx.amount;
    }
  }
  const budgetUsedPercent =
    snap.finance.monthlyBudget > 0 ? Math.round((expense / snap.finance.monthlyBudget) * 100) : 0;

  // Focus computed
  let computedRemainingMs = snap.focus.timer.durationMs;
  if (snap.focus.timer.status === 'RUNNING' && snap.focus.timer.targetEndAtMs) {
    computedRemainingMs = Math.max(0, snap.focus.timer.targetEndAtMs - now);
  } else if (snap.focus.timer.status === 'PAUSED' && snap.focus.timer.pausedRemainingMs !== null) {
    computedRemainingMs = Math.max(0, snap.focus.timer.pausedRemainingMs);
  }

  return {
    ...snap,
    scheduleConflicts: conflicts,
    focus: {
      ...snap.focus,
      computedRemainingMs,
    },
    flashcards: {
      ...snap.flashcards,
      dueCount: snap.flashcards.cards.filter((c) => c.dueAtMs <= now).length,
    },
    assignments: {
      ...snap.assignments,
      activeCount: activeAssignments.length,
      overdueCount,
    },
    gpa: {
      ...snap.gpa,
      summary: calculateGpaSummary(snap.gpa.courses, snap.gpa.scale),
    },
    finance: {
      ...snap.finance,
      monthSummary: {
        ym,
        income,
        expense,
        balance: income - expense,
        budgetUsedPercent,
      },
    },
    activeAlarms,
  };
}

const TAB_ITEMS: Array<{
  id: StudentTabId;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', labelId: 'Ringkasan', labelEn: 'Dashboard', icon: LayoutDashboard },
  { id: 'planner', labelId: 'Planner', labelEn: 'Planner', icon: CalendarDays },
  { id: 'focus', labelId: 'Fokus', labelEn: 'Focus', icon: Timer },
  { id: 'flashcards', labelId: 'Flashcard', labelEn: 'Flashcards', icon: Layers },
  { id: 'notes', labelId: 'Catatan', labelEn: 'Notes', icon: BookOpen },
  { id: 'assignments', labelId: 'Tugas & Alarm', labelEn: 'Assignments', icon: Clock },
  { id: 'calculator', labelId: 'Kalkulator', labelEn: 'Calculator', icon: Calculator },
  { id: 'gpa', labelId: 'IPK / GPA', labelEn: 'GPA', icon: GraduationCap },
  { id: 'citations', labelId: 'Sitasi', labelEn: 'Citations', icon: Quote },
  { id: 'text-tools', labelId: 'Text Toolkit', labelEn: 'Text Tools', icon: FileText },
  { id: 'finance', labelId: 'Keuangan', labelEn: 'Finance', icon: Wallet },
  { id: 'wa-archive', labelId: 'WA & Arsip', labelEn: 'WA & Archive', icon: Send },
];

export const StudentWorkspaceView: React.FC<Props> = ({
  language,
  isMock,
  activeBotId,
  reliabilityAdapter,
  onOpenPdfConverter,
}) => {
  const isId = language === 'id';
  const mockStorageKey = `cuyara_student_mock_v1_${activeBotId}`;
  const [activeTab, setActiveTab] = useState<StudentTabId>('dashboard');
  const [snapshot, setSnapshot] = useState<StudentWorkspaceClientSnapshot>(() => {
    if (isMock && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(mockStorageKey);
        if (raw) {
          return recomputeMockDerived(JSON.parse(raw) as StudentWorkspaceClientSnapshot);
        }
      } catch {
        // fallback below
      }
    }
    return createInitialMockSnapshot(activeBotId);
  });
  const [loading, setLoading] = useState(!isMock);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alarmCaps, setAlarmCaps] = useState<StudentAlarmCapabilities>(() =>
    reliabilityAdapter.getStudentAlarmCapabilities()
  );
  const lastFinishedTimerEndRef = useRef<number | null>(null);

  const syncNativeAlarms = useCallback(
    (snap: StudentWorkspaceClientSnapshot) => {
      try {
        const descriptors: StudentAlarmDescriptor[] = snap.activeAlarms.map((al) => ({
          alarmId: al.alarmId,
          title: al.title,
          body: al.course
            ? `${al.course} · Jatuh tempo ${new Date(al.dueAtMs).toLocaleString()}`
            : `Jatuh tempo ${new Date(al.dueAtMs).toLocaleString()}`,
          triggerAtMs: al.triggerAtMs,
          category: 'ASSIGNMENT',
          accountId: snap.activeBotId,
        }));
        reliabilityAdapter.syncStudentAlarms(descriptors, snap.activeBotId);
        setAlarmCaps(reliabilityAdapter.getStudentAlarmCapabilities());
      } catch {
        // ignore native alarm bridge error in web browser
      }
    },
    [reliabilityAdapter]
  );

  const loadSnapshot = useCallback(async () => {
    if (isMock) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await controlApiClient.getStudentSnapshot();
      setSnapshot(data);
      syncNativeAlarms(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat Student Workspace.');
    } finally {
      setLoading(false);
    }
  }, [isMock, syncNativeAlarms]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot, activeBotId]);

  useEffect(() => {
    if (!isMock || typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(mockStorageKey, JSON.stringify(snapshot));
    } catch {
      // ignore quota error
    }
  }, [isMock, mockStorageKey, snapshot]);

  // Watch running focus timer finish for notification / auto-sync
  useEffect(() => {
    if (snapshot.focus.timer.status !== 'RUNNING' || !snapshot.focus.timer.targetEndAtMs) {
      return;
    }
    const targetEnd = snapshot.focus.timer.targetEndAtMs;
    const msLeft = targetEnd - Date.now();
    if (msLeft <= 0) {
      if (lastFinishedTimerEndRef.current !== targetEnd) {
        lastFinishedTimerEndRef.current = targetEnd;
        setNotice(
          isId
            ? 'Sesi Fokus Pomodoro selesai! Klik Selesai atau Mulai sesi berikutnya.'
            : 'Pomodoro focus session finished!'
        );
        if (!isMock) {
          void loadSnapshot();
        }
      }
      return;
    }
    const timer = window.setTimeout(() => {
      lastFinishedTimerEndRef.current = targetEnd;
      setNotice(
        isId
          ? 'Sesi Fokus Pomodoro selesai! Klik Selesai atau Mulai sesi berikutnya.'
          : 'Pomodoro focus session finished!'
      );
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('CUYARA Core · Focus Timer', {
            body: isId ? 'Sesi fokus selesai!' : 'Focus session complete!',
          });
        } catch {
          // ignore browser notification block
        }
      }
      if (!isMock) {
        void loadSnapshot();
      }
    }, Math.min(msLeft + 250, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [
    snapshot.focus.timer.status,
    snapshot.focus.timer.targetEndAtMs,
    isMock,
    isId,
    loadSnapshot,
  ]);

  const applyMockMutation = useCallback(
    (mutator: (prev: StudentWorkspaceClientSnapshot) => StudentWorkspaceClientSnapshot) => {
      setSnapshot((prev) => {
        const next = recomputeMockDerived(mutator(prev));
        syncNativeAlarms(next);
        return next;
      });
    },
    [syncNativeAlarms]
  );

  const runApiMutation = useCallback(
    async <T extends { snapshot?: StudentWorkspaceClientSnapshot }>(
      fn: () => Promise<T>,
      successMsg?: string,
      shouldSyncAlarms = false
    ): Promise<T | null> => {
      setBusy(true);
      setError(null);
      try {
        const res = await fn();
        if (res.snapshot) {
          setSnapshot(res.snapshot);
          if (shouldSyncAlarms) syncNativeAlarms(res.snapshot);
        }
        if (successMsg) setNotice(successMsg);
        return res;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Operasi gagal.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [syncNativeAlarms]
  );

  const downloadTextFile = (filename: string, mimeType: string, content: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // --- Handlers passed to child panels ---

  const handleToggleTaskDone = async (taskId: string, done: boolean) => {
    const target = snapshot.planner.tasks.find((t) => t.id === taskId);
    if (!target) return;
    await handleUpsertTask({
      ...target,
      status: done ? 'DONE' : 'TODO',
    });
  };

  const handleExportBundle = async () => {
    if (isMock) {
      downloadTextFile(
        `cuyara-student-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
        JSON.stringify(
          {
            schemaVersion: 1,
            exportedAtIso: new Date().toISOString(),
            domains: {
              planner: snapshot.planner,
              focus: {
                config: snapshot.focus.config,
                timer: snapshot.focus.timer,
                sessions: snapshot.focus.sessions,
              },
              flashcards: {
                decks: snapshot.flashcards.decks,
                cards: snapshot.flashcards.cards,
              },
              notes: snapshot.notes,
              assignments: { assignments: snapshot.assignments.assignments },
              calc_history: snapshot.calcHistory,
              gpa: {
                scale: snapshot.gpa.scale,
                courses: snapshot.gpa.courses,
                targetGpa: snapshot.gpa.targetGpa,
              },
              citations: snapshot.citations,
              templates: snapshot.templates,
              finance: {
                monthlyBudget: snapshot.finance.monthlyBudget,
                categoryBudgets: snapshot.finance.categoryBudgets,
                transactions: snapshot.finance.transactions,
              },
              archive: snapshot.archive,
            },
          },
          null,
          2
        )
      );
      setNotice(isId ? 'Bundle JSON Student Workspace diunduh.' : 'Student JSON bundle downloaded.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const bundle = await controlApiClient.exportStudentBundle();
      downloadTextFile(
        `cuyara-student-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
        JSON.stringify(bundle, null, 2)
      );
      setNotice(isId ? 'Bundle JSON Student Workspace diunduh.' : 'Student JSON bundle downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal export JSON.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportBundle = async (file: File, mode: 'MERGE' | 'REPLACE') => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (isMock) {
        const d = (parsed.domains ?? parsed) as Record<string, unknown>;
        applyMockMutation((prev) => ({
          ...prev,
          planner: (d.planner as typeof prev.planner) ?? prev.planner,
          notes: (d.notes as typeof prev.notes) ?? prev.notes,
          assignments: d.assignments
            ? {
                ...prev.assignments,
                assignments:
                  ((d.assignments as { assignments?: AssignmentItem[] }).assignments ??
                    prev.assignments.assignments),
              }
            : prev.assignments,
        }));
        setNotice(isId ? 'Import mock selesai.' : 'Mock import complete.');
        return;
      }
      await runApiMutation(
        () => controlApiClient.importStudentBundle(parsed, mode),
        isId ? 'Data Student Workspace berhasil di-import.' : 'Student Workspace bundle imported.',
        true
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File JSON import tidak valid.');
    }
  };

  const handleUpsertCourse = async (c: Partial<StudentCourse> & { name: string }) => {
    if (isMock) {
      applyMockMutation((prev) => {
        const item: StudentCourse = {
          id: c.id || makeLocalId('crs'),
          code: c.code || '',
          name: c.name.trim(),
          lecturer: c.lecturer || '',
          room: c.room || '',
          credits: c.credits ?? 3,
          color: c.color || '#10B981',
        };
        return {
          ...prev,
          planner: {
            ...prev.planner,
            courses: [item, ...prev.planner.courses.filter((x) => x.id !== item.id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentCourse(c));
  };

  const handleDeleteCourse = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        planner: { ...prev.planner, courses: prev.planner.courses.filter((x) => x.id !== id) },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentCourse(id));
  };

  const handleUpsertSchedule = async (
    b: Partial<StudyScheduleBlock> & {
      courseName: string;
      dayOfWeek: number;
      startTimeHhMm: string;
      endTimeHhMm: string;
    }
  ) => {
    if (isMock) {
      applyMockMutation((prev) => {
        const item: StudyScheduleBlock = {
          id: b.id || makeLocalId('sch'),
          dayOfWeek: b.dayOfWeek,
          startTimeHhMm: b.startTimeHhMm,
          endTimeHhMm: b.endTimeHhMm,
          courseName: b.courseName.trim(),
          room: b.room || '',
          lecturer: b.lecturer || '',
          notes: b.notes || '',
          reminderEnabled: b.reminderEnabled ?? true,
        };
        return {
          ...prev,
          planner: {
            ...prev.planner,
            scheduleBlocks: [item, ...prev.planner.scheduleBlocks.filter((x) => x.id !== item.id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentSchedule(b));
  };

  const handleDeleteSchedule = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        planner: {
          ...prev.planner,
          scheduleBlocks: prev.planner.scheduleBlocks.filter((x) => x.id !== id),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentSchedule(id));
  };

  const handleUpsertTask = async (t: Partial<StudyTask> & { title: string }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const existing = t.id ? prev.planner.tasks.find((x) => x.id === t.id) : undefined;
        const status = t.status ?? existing?.status ?? 'TODO';
        const item: StudyTask = {
          id: existing?.id || t.id || makeLocalId('tsk'),
          title: t.title.trim(),
          course: t.course ?? existing?.course ?? '',
          priority: t.priority ?? existing?.priority ?? 'MEDIUM',
          status,
          dueDateYmd: t.dueDateYmd ?? existing?.dueDateYmd ?? '',
          dueTimeHhMm: t.dueTimeHhMm ?? existing?.dueTimeHhMm ?? '',
          estimatedMinutes: t.estimatedMinutes ?? existing?.estimatedMinutes ?? 30,
          source: existing?.source ?? 'UI',
          createdAtMs: existing?.createdAtMs ?? now,
          updatedAtMs: now,
          completedAtMs: status === 'DONE' ? existing?.completedAtMs ?? now : null,
        };
        return {
          ...prev,
          planner: {
            ...prev.planner,
            tasks: [item, ...prev.planner.tasks.filter((x) => x.id !== item.id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentTask(t));
  };

  const handleDeleteTask = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        planner: { ...prev.planner, tasks: prev.planner.tasks.filter((x) => x.id !== id) },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentTask(id));
  };

  const handleUpdateGoals = async (g: Partial<StudyGoals>) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        planner: { ...prev.planner, goals: { ...prev.planner.goals, ...g } },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.updateStudentGoals(g));
  };

  const handleControlFocus = async (
    action: 'START' | 'PAUSE' | 'RESUME' | 'RESET' | 'COMPLETE',
    opts?: { phase?: FocusPhase; durationMinutes?: number; linkedCourse?: string }
  ) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const cfg = prev.focus.config;
        const timer = { ...prev.focus.timer };
        let sessions = [...prev.focus.sessions];
        if (action === 'START') {
          const phase = opts?.phase ?? timer.phase ?? 'FOCUS';
          const mins =
            opts?.durationMinutes ??
            (phase === 'FOCUS'
              ? cfg.focusMinutes
              : phase === 'SHORT_BREAK'
                ? cfg.shortBreakMinutes
                : cfg.longBreakMinutes);
          const durMs = Math.max(1, mins) * 60_000;
          timer.status = 'RUNNING';
          timer.phase = phase;
          timer.durationMs = durMs;
          timer.startedAtMs = now;
          timer.pausedRemainingMs = null;
          timer.targetEndAtMs = now + durMs;
          timer.linkedCourse = opts?.linkedCourse ?? '';
        } else if (action === 'PAUSE' && timer.status === 'RUNNING') {
          timer.pausedRemainingMs = Math.max(0, (timer.targetEndAtMs ?? now) - now);
          timer.targetEndAtMs = null;
          timer.status = 'PAUSED';
        } else if (action === 'RESUME' && timer.status === 'PAUSED') {
          const rem = timer.pausedRemainingMs ?? timer.durationMs;
          timer.status = 'RUNNING';
          timer.targetEndAtMs = now + rem;
          timer.pausedRemainingMs = null;
        } else if (action === 'RESET') {
          timer.status = 'IDLE';
          timer.startedAtMs = null;
          timer.pausedRemainingMs = null;
          timer.targetEndAtMs = null;
        } else if (action === 'COMPLETE') {
          if (timer.phase === 'FOCUS') {
            sessions = [
              {
                id: makeLocalId('foc'),
                phase: 'FOCUS',
                durationMinutes: Math.max(1, Math.round(timer.durationMs / 60_000)),
                course: timer.linkedCourse,
                taskTitle: '',
                source: 'UI',
                completedAtMs: now,
              },
              ...sessions,
            ];
            timer.completedCycles += 1;
          }
          timer.status = 'IDLE';
          timer.startedAtMs = null;
          timer.pausedRemainingMs = null;
          timer.targetEndAtMs = null;
        }
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayFocusMinutes = sessions
          .filter((s) => s.phase === 'FOCUS' && s.completedAtMs >= todayStart.getTime())
          .reduce((acc, s) => acc + s.durationMinutes, 0);
        return {
          ...prev,
          focus: {
            ...prev.focus,
            timer,
            sessions,
            todayFocusMinutes,
            weekFocusMinutes: sessions
              .filter((s) => s.phase === 'FOCUS')
              .reduce((acc, s) => acc + s.durationMinutes, 0),
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.controlStudentFocus(action, opts));
  };

  const handleUpdateFocusConfig = async (patch: Partial<FocusConfig>) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        focus: { ...prev.focus, config: { ...prev.focus.config, ...patch } },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.updateStudentFocusConfig(patch));
  };

  const handleUpsertDeck = async (d: {
    id?: string;
    title: string;
    subject?: string;
    description?: string;
  }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const deck = {
          id: d.id || makeLocalId('deck'),
          title: d.title.trim(),
          subject: d.subject || '',
          description: d.description || '',
          createdAtMs: now,
          updatedAtMs: now,
        };
        return {
          ...prev,
          flashcards: {
            ...prev.flashcards,
            decks: [deck, ...prev.flashcards.decks.filter((x) => x.id !== deck.id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertFlashcardDeck(d));
  };

  const handleDeleteDeck = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        flashcards: {
          ...prev.flashcards,
          decks: prev.flashcards.decks.filter((x) => x.id !== id),
          cards: prev.flashcards.cards.filter((x) => x.deckId !== id),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteFlashcardDeck(id));
  };

  const handleUpsertCard = async (c: {
    id?: string;
    deckId: string;
    front: string;
    back: string;
    hint?: string;
  }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const card = {
          id: c.id || makeLocalId('fc'),
          deckId: c.deckId,
          front: c.front.trim(),
          back: c.back.trim(),
          hint: c.hint || '',
          tags: [],
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          dueAtMs: now,
          lastReviewedAtMs: null,
          createdAtMs: now,
        };
        return {
          ...prev,
          flashcards: {
            ...prev.flashcards,
            cards: [card, ...prev.flashcards.cards.filter((x) => x.id !== card.id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertFlashcard(c));
  };

  const handleDeleteCard = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        flashcards: {
          ...prev.flashcards,
          cards: prev.flashcards.cards.filter((x) => x.id !== id),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteFlashcard(id));
  };

  const handleReviewCard = async (id: string, quality: 0 | 1 | 2 | 3 | 4 | 5) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => ({
        ...prev,
        flashcards: {
          ...prev.flashcards,
          cards: prev.flashcards.cards.map((c) => {
            if (c.id !== id) return c;
            const next = computeNextFlashcardReview(c, quality, now);
            return { ...c, ...next, lastReviewedAtMs: now };
          }),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.reviewFlashcard(id, quality));
  };

  const handleUpsertNote = async (n: Partial<SmartNote> & { title: string; content: string }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const existing = n.id ? prev.notes.notes.find((x) => x.id === n.id) : undefined;
        const item: SmartNote = {
          id: existing?.id || n.id || makeLocalId('note'),
          title: n.title.trim(),
          subject: n.subject ?? existing?.subject ?? 'Umum',
          content: n.content,
          tags: n.tags ?? existing?.tags ?? [],
          pinned: n.pinned ?? existing?.pinned ?? false,
          favorite: n.favorite ?? existing?.favorite ?? false,
          source: existing?.source ?? 'UI',
          createdAtMs: existing?.createdAtMs ?? now,
          updatedAtMs: now,
        };
        return {
          ...prev,
          notes: { notes: [item, ...prev.notes.notes.filter((x) => x.id !== item.id)] },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentNote(n));
  };

  const handleDeleteNote = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        notes: { notes: prev.notes.notes.filter((x) => x.id !== id) },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentNote(id));
  };

  const handleRunNoteAiAssist = async (
    content: string,
    action: 'SUMMARIZE' | 'CLEANUP' | 'FLASHCARDS'
  ) => {
    if (isMock) {
      return {
        configured: false,
        output: '',
        note: isId
          ? 'Mode preview offline: fitur AI Assist opsional membutuhkan koneksi backend dan kunci AI aktif. Seluruh editor catatan tetap berfungsi 100% offline.'
          : 'Preview mode: optional AI Assist requires backend + configured AI key. Offline notes work 100% without AI.',
      };
    }
    return controlApiClient.runStudentNoteAiAssist(content, action);
  };

  const handleUpsertAssignment = async (input: Partial<AssignmentItem> & { title: string }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => {
        const existing = input.id
          ? prev.assignments.assignments.find((x) => x.id === input.id)
          : undefined;
        const dueDateYmd = input.dueDateYmd ?? existing?.dueDateYmd ?? '';
        const dueTimeHhMm = input.dueTimeHhMm ?? existing?.dueTimeHhMm ?? '23:59';
        const status = input.status ?? existing?.status ?? 'TODO';
        const id = existing?.id || input.id || makeLocalId('asg');
        const item: AssignmentItem = {
          id,
          title: input.title.trim(),
          course: input.course ?? existing?.course ?? '',
          description: input.description ?? existing?.description ?? '',
          dueDateYmd,
          dueTimeHhMm,
          dueAtMs: parseDueAtMs(dueDateYmd, dueTimeHhMm),
          priority: input.priority ?? existing?.priority ?? 'HIGH',
          status,
          reminderEnabled: input.reminderEnabled ?? existing?.reminderEnabled ?? true,
          reminderMinutesBefore:
            input.reminderMinutesBefore ?? existing?.reminderMinutesBefore ?? 60,
          alarmId: existing?.alarmId || `asg-${id}`,
          attachmentRefs: input.attachmentRefs ?? existing?.attachmentRefs ?? [],
          source: existing?.source ?? 'UI',
          createdAtMs: existing?.createdAtMs ?? now,
          updatedAtMs: now,
          completedAtMs: status === 'DONE' ? existing?.completedAtMs ?? now : null,
        };
        return {
          ...prev,
          assignments: {
            ...prev.assignments,
            assignments: [item, ...prev.assignments.assignments.filter((x) => x.id !== id)],
          },
        };
      });
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentAssignment(input), undefined, true);
  };

  const handleDeleteAssignment = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        assignments: {
          ...prev.assignments,
          assignments: prev.assignments.assignments.filter((x) => x.id !== id),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentAssignment(id), undefined, true);
  };

  const handleEvaluateCalc = async (expr: string, angleMode: AngleMode) => {
    if (isMock) {
      const res = evaluateScientificExpression(expr, angleMode);
      if (!res.ok || res.value === undefined || !res.formatted) {
        setError(res.error || 'Ekspresi tidak valid.');
        return;
      }
      applyMockMutation((prev) => ({
        ...prev,
        calcHistory: {
          history: [
            {
              id: makeLocalId('calc'),
              expression: expr,
              angleMode,
              result: res.value!,
              formatted: res.formatted!,
              createdAtMs: Date.now(),
            },
            ...prev.calcHistory.history,
          ].slice(0, 60),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.evaluateStudentCalc(expr, angleMode));
  };

  const handleClearCalc = async () => {
    if (isMock) {
      applyMockMutation((prev) => ({ ...prev, calcHistory: { history: [] } }));
      return;
    }
    await runApiMutation(() => controlApiClient.clearStudentCalc());
  };

  const handleUpdateGpa = async (input: {
    scale?: GpaGradeScaleEntry[];
    courses?: GpaCourseEntry[];
    targetGpa?: number | null;
  }) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        gpa: {
          ...prev.gpa,
          scale: input.scale ?? prev.gpa.scale,
          courses: input.courses ?? prev.gpa.courses,
          targetGpa: input.targetGpa !== undefined ? input.targetGpa : prev.gpa.targetGpa,
        },
      }));
      return;
    }
    await runApiMutation(
      () => controlApiClient.updateStudentGpa(input),
      isId ? 'Data IPK tersimpan offline.' : 'GPA data saved.'
    );
  };

  const handleAddCitation = async (input: CitationInput) => {
    if (isMock) {
      const formattedText = formatAcademicCitation(input);
      applyMockMutation((prev) => ({
        ...prev,
        citations: {
          citations: [
            {
              id: makeLocalId('cit'),
              style: input.style,
              sourceType: input.sourceType,
              authors: input.authors,
              title: input.title,
              year: input.year ?? '',
              publisherOrJournal: input.publisherOrJournal || '',
              volume: input.volume || '',
              issue: input.issue || '',
              pages: input.pages || '',
              url: input.url || '',
              doi: input.doi || '',
              accessedDate: input.accessedDate || '',
              formattedText,
              createdAtMs: Date.now(),
            },
            ...prev.citations.citations,
          ],
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.addStudentCitation(input));
  };

  const handleDeleteCitation = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        citations: { citations: prev.citations.citations.filter((x) => x.id !== id) },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentCitation(id));
  };

  const handleUpsertTemplate = async (input: {
    name: string;
    category?: string;
    content: string;
  }) => {
    if (isMock) {
      const now = Date.now();
      applyMockMutation((prev) => ({
        ...prev,
        templates: {
          templates: [
            {
              id: makeLocalId('tpl'),
              name: input.name,
              category: input.category || 'Umum',
              content: input.content,
              createdAtMs: now,
              updatedAtMs: now,
            },
            ...prev.templates.templates,
          ],
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.upsertStudentTemplate(input));
  };

  const handleDeleteTemplate = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        templates: { templates: prev.templates.templates.filter((x) => x.id !== id) },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentTemplate(id));
  };

  const handleAddFinanceTx = async (input: {
    type: FinanceEntryType;
    amount: number;
    category?: string;
    note?: string;
    dateYmd?: string;
  }) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        finance: {
          ...prev.finance,
          transactions: [
            {
              id: makeLocalId('fin'),
              type: input.type,
              amount: input.amount,
              category: input.category || 'Lainnya',
              note: input.note || '',
              dateYmd: input.dateYmd || new Date().toISOString().slice(0, 10),
              createdAtMs: Date.now(),
            },
            ...prev.finance.transactions,
          ],
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.addStudentFinanceTx(input));
  };

  const handleDeleteFinanceTx = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        finance: {
          ...prev.finance,
          transactions: prev.finance.transactions.filter((x) => x.id !== id),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentFinanceTx(id));
  };

  const handleUpdateFinanceBudget = async (monthlyBudget: number) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        finance: { ...prev.finance, monthlyBudget },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.updateStudentFinanceBudget(monthlyBudget));
  };

  const handleDownloadFinanceCsv = async () => {
    if (isMock) {
      const header = 'id,dateYmd,type,category,amount,note\n';
      const rows = snapshot.finance.transactions
        .map(
          (t) =>
            `${t.id},${t.dateYmd},${t.type},"${t.category.replace(/"/g, '""')}",${t.amount},"${t.note.replace(/"/g, '""')}"`
        )
        .join('\n');
      downloadTextFile(
        `cuyara-student-finance-${new Date().toISOString().slice(0, 10)}.csv`,
        'text/csv;charset=utf-8',
        header + rows
      );
      return;
    }
    try {
      const csv = await controlApiClient.downloadStudentFinanceCsv();
      downloadTextFile(
        `cuyara-student-finance-${new Date().toISOString().slice(0, 10)}.csv`,
        'text/csv;charset=utf-8',
        csv
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal export CSV.');
    }
  };

  const handleAddArchive = async (input: {
    scope: 'TENANT' | 'BOT';
    kind: ArchiveKind;
    title: string;
    content: string;
  }) => {
    if (isMock) {
      const entry = {
        id: makeLocalId('arc'),
        kind: input.kind,
        title: input.title,
        content: input.content,
        tags: [],
        chatJid: '',
        senderName: 'UI',
        sourceBotId: activeBotId,
        createdAtMs: Date.now(),
      };
      applyMockMutation((prev) => ({
        ...prev,
        archive:
          input.scope === 'TENANT'
            ? { items: [entry, ...prev.archive.items] }
            : prev.archive,
        botArchive: input.scope === 'BOT' ? [entry, ...prev.botArchive] : prev.botArchive,
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.addStudentArchive(input));
  };

  const handleDeleteArchive = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        archive: { items: prev.archive.items.filter((x) => x.id !== id) },
        botArchive: prev.botArchive.filter((x) => x.id !== id),
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.deleteStudentArchive(id));
  };

  const handleQueueWaMessage = async (targetJid: string, messageText: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        waQueue: {
          ...prev.waQueue,
          queue: [
            {
              id: makeLocalId('waq'),
              idempotencyKey: `mock-${Date.now()}`,
              botId: activeBotId,
              targetJid,
              messageText,
              kind: 'PRODUCTIVITY',
              status: 'PENDING',
              attempts: 0,
              maxAttempts: 5,
              createdAtMs: Date.now(),
              expiresAtMs: Date.now() + 86_400_000,
              sentAtMs: null,
              lastError: 'Mock preview: pesan ditampung di antrean lokal.',
            },
            ...prev.waQueue.queue,
          ],
        },
      }));
      return;
    }
    const res = await runApiMutation(
      () => controlApiClient.sendOrQueueWaMessage({ targetJid, messageText }),
      undefined
    );
    if (res) {
      setNotice(
        res.sent
          ? isId
            ? 'Pesan WhatsApp berhasil dikirim.'
            : 'WhatsApp message sent.'
          : isId
            ? 'Bot offline/reconnect — pesan disimpan aman di antrean persisten.'
            : 'Bot offline — queued safely for auto-delivery on reconnect.'
      );
    }
  };

  const handleFlushWaQueue = async () => {
    if (isMock) {
      setNotice(isId ? 'Mode Mock Preview tidak mengirim pesan WhatsApp asli.' : 'Mock preview cannot send real WhatsApp messages.');
      return;
    }
    const res = await runApiMutation(() => controlApiClient.flushWaQueue());
    if (res) {
      setNotice(
        isId
          ? `Flush selesai: ${res.sentCount} terkirim, ${res.remainingCount} tersisa.`
          : `Flush complete: ${res.sentCount} sent, ${res.remainingCount} remaining.`
      );
    }
  };

  const handleCancelWaQueue = async (id: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        waQueue: {
          ...prev.waQueue,
          queue: prev.waQueue.queue.map((q) =>
            q.id === id ? { ...q, status: 'CANCELLED' } : q
          ),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.cancelWaQueueItem(id));
  };

  const handleCreateAnnouncementDraft = async (targetGroupJids: string[], messageText: string) => {
    if (isMock) {
      const token = Math.random().toString(36).slice(2, 8).toUpperCase();
      applyMockMutation((prev) => ({
        ...prev,
        waQueue: {
          ...prev.waQueue,
          announcements: [
            {
              id: makeLocalId('ann'),
              token,
              botId: activeBotId,
              targetGroupJids,
              targetGroupNames: [],
              messageText,
              createdBySender: 'UI',
              status: 'PENDING_CONFIRM',
              createdAtMs: Date.now(),
              expiresAtMs: Date.now() + 15 * 60_000,
              sentAtMs: null,
            },
            ...prev.waQueue.announcements,
          ],
        },
      }));
      return;
    }
    await runApiMutation(
      () => controlApiClient.createAnnouncementDraft({ targetGroupJids, messageText }),
      isId
        ? 'Draft pengumuman dibuat. Cek pratinjau lalu klik Konfirmasi & Kirim.'
        : 'Announcement draft created. Review preview and confirm to send.'
    );
  };

  const handleConfirmAnnouncementDraft = async (token: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        waQueue: {
          ...prev.waQueue,
          announcements: prev.waQueue.announcements.map((a) =>
            a.token === token ? { ...a, status: 'SENT', sentAtMs: Date.now() } : a
          ),
        },
      }));
      return;
    }
    await runApiMutation(
      () => controlApiClient.confirmAnnouncementDraft(token),
      isId ? 'Pengumuman diproses untuk grup target.' : 'Announcement dispatched to target groups.'
    );
  };

  const handleCancelAnnouncementDraft = async (token: string) => {
    if (isMock) {
      applyMockMutation((prev) => ({
        ...prev,
        waQueue: {
          ...prev.waQueue,
          announcements: prev.waQueue.announcements.map((a) =>
            a.token === token ? { ...a, status: 'CANCELLED' } : a
          ),
        },
      }));
      return;
    }
    await runApiMutation(() => controlApiClient.cancelAnnouncementDraft(token));
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <StudentDashboardPanel
            language={language}
            snapshot={snapshot}
            busy={busy}
            onNavigateTab={setActiveTab}
            onToggleTaskDone={handleToggleTaskDone}
            onExportBundle={handleExportBundle}
            onImportBundle={handleImportBundle}
          />
        );
      case 'planner':
      case 'focus':
        return (
          <StudentPlannerFocusPanel
            mode={activeTab}
            language={language}
            snapshot={snapshot}
            busy={busy}
            onUpsertCourse={handleUpsertCourse}
            onDeleteCourse={handleDeleteCourse}
            onUpsertSchedule={handleUpsertSchedule}
            onDeleteSchedule={handleDeleteSchedule}
            onUpsertTask={handleUpsertTask}
            onDeleteTask={handleDeleteTask}
            onUpdateGoals={handleUpdateGoals}
            onControlFocus={handleControlFocus}
            onUpdateFocusConfig={handleUpdateFocusConfig}
          />
        );
      case 'flashcards':
      case 'notes':
        return (
          <StudentNotesFlashcardsPanel
            mode={activeTab}
            language={language}
            snapshot={snapshot}
            busy={busy}
            onUpsertDeck={handleUpsertDeck}
            onDeleteDeck={handleDeleteDeck}
            onUpsertCard={handleUpsertCard}
            onDeleteCard={handleDeleteCard}
            onReviewCard={handleReviewCard}
            onUpsertNote={handleUpsertNote}
            onDeleteNote={handleDeleteNote}
            onRunNoteAiAssist={handleRunNoteAiAssist}
          />
        );
      case 'assignments':
        return (
          <StudentAssignmentsAlarmsPanel
            language={language}
            snapshot={snapshot}
            busy={busy}
            alarmCaps={alarmCaps}
            onUpsertAssignment={handleUpsertAssignment}
            onDeleteAssignment={handleDeleteAssignment}
            onOpenExactAlarmSettings={() => {
              reliabilityAdapter.openExactAlarmSettings();
              setAlarmCaps(reliabilityAdapter.getStudentAlarmCapabilities());
            }}
            onTestAlarmSync={async () => {
              syncNativeAlarms(snapshot);
              setNotice(
                isId
                  ? `Sinkronisasi ${snapshot.activeAlarms.length} alarm ke Android selesai.`
                  : `Synced ${snapshot.activeAlarms.length} alarms to Android.`
              );
            }}
          />
        );
      case 'calculator':
      case 'gpa':
      case 'citations':
      case 'text-tools':
        return (
          <StudentAcademicToolsPanel
            mode={activeTab}
            language={language}
            snapshot={snapshot}
            busy={busy}
            onEvaluateCalc={handleEvaluateCalc}
            onClearCalc={handleClearCalc}
            onUpdateGpa={handleUpdateGpa}
            onAddCitation={handleAddCitation}
            onDeleteCitation={handleDeleteCitation}
            onUpsertTemplate={handleUpsertTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onSaveTextToNote={async (title, content) => {
              await handleUpsertNote({ title, content, subject: 'Text Toolkit' });
              setNotice(isId ? 'Teks disimpan ke Smart Notes.' : 'Text saved to Smart Notes.');
            }}
            onOpenPdfConverter={onOpenPdfConverter}
          />
        );
      case 'finance':
      case 'wa-archive':
        return (
          <StudentFinanceArchiveWaPanel
            mode={activeTab}
            language={language}
            snapshot={snapshot}
            busy={busy}
            onAddFinanceTx={handleAddFinanceTx}
            onDeleteFinanceTx={handleDeleteFinanceTx}
            onUpdateFinanceBudget={handleUpdateFinanceBudget}
            onDownloadFinanceCsv={handleDownloadFinanceCsv}
            onAddArchive={handleAddArchive}
            onDeleteArchive={handleDeleteArchive}
            onQueueWaMessage={handleQueueWaMessage}
            onFlushWaQueue={handleFlushWaQueue}
            onCancelWaQueue={handleCancelWaQueue}
            onCreateAnnouncementDraft={handleCreateAnnouncementDraft}
            onConfirmAnnouncementDraft={handleConfirmAnnouncementDraft}
            onCancelAnnouncementDraft={handleCancelAnnouncementDraft}
          />
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E293B] bg-[#0E1523] p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#10B981]" />
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Student Workspace &amp; Academic Studio
            </h2>
            <span className="rounded-md border border-[#3DD68C]/35 bg-[#3DD68C]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3DD68C]">
              100% OFFLINE-FIRST
            </span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            {isId
              ? 'Study planner, Pomodoro, SM-2 flashcard, catatan, alarm tugas native Android, kalkulator ilmiah, IPK, sitasi APA/IEEE/MLA, toolkit teks, keuangan mahasiswa, serta otomasi WhatsApp.'
              : 'Offline study planner, Pomodoro, SM-2 flashcards, smart notes, Android deadline alarms, scientific calculator, GPA, APA/IEEE/MLA citations, text tools, student finance, and WhatsApp productivity.'}
          </p>
        </div>

        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void loadSnapshot()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#10B981] ${loading ? 'animate-spin' : ''}`} />
          <span>{isId ? 'Refresh' : 'Refresh'}</span>
        </button>
      </div>

      {/* Notices & Errors */}
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#3DD68C]/40 bg-[#3DD68C]/10 px-4 py-2.5 text-xs text-[#3DD68C]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="font-mono text-[11px] underline">
            Tutup
          </button>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/10 px-4 py-2.5 text-xs text-[#FB7185]">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-mono text-[11px] underline">
            Tutup
          </button>
        </div>
      )}

      {/* Horizontal Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#1E293B] bg-[#0E1523] p-2">
        {TAB_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'border border-[#10B981]/60 bg-[#10B981]/20 text-[#F1F5F9]'
                  : 'border border-transparent text-[#94A3B8] hover:bg-[#131D2E] hover:text-[#F1F5F9]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#10B981]' : ''}`} />
              <span>{isId ? item.labelId : item.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {renderTabContent()}
    </div>
  );
};
