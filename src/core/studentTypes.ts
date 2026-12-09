import type {
  AngleMode,
  CitationSourceType,
  CitationStyle,
  GpaCalculationSummary,
  GpaCourseEntry,
  GpaGradeScaleEntry,
} from './studentTools';
import type { StudentAlarmDescriptor } from './reliabilityBridge';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface StudentCourse {
  id: string;
  code: string;
  name: string;
  lecturer: string;
  room: string;
  credits: number;
  color: string;
}

export interface StudyScheduleBlock {
  id: string;
  dayOfWeek: number;
  startTimeHhMm: string;
  endTimeHhMm: string;
  courseName: string;
  room: string;
  lecturer: string;
  notes: string;
  reminderEnabled: boolean;
}

export interface StudyTask {
  id: string;
  title: string;
  course: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDateYmd: string;
  dueTimeHhMm: string;
  estimatedMinutes: number;
  source: 'UI' | 'WA';
  sourceBotId?: string;
  createdAtMs: number;
  updatedAtMs: number;
  completedAtMs: number | null;
}

export interface StudyGoals {
  dailyFocusTargetMinutes: number;
  weeklyTaskTarget: number;
  weeklyFocusTargetMinutes: number;
}

export type FocusPhase = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
export type FocusTimerRunState = 'IDLE' | 'RUNNING' | 'PAUSED';

export interface FocusConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartNext: boolean;
  notifyOnFinish: boolean;
}

export interface FocusTimerState {
  status: FocusTimerRunState;
  phase: FocusPhase;
  durationMs: number;
  startedAtMs: number | null;
  pausedRemainingMs: number | null;
  targetEndAtMs: number | null;
  completedCycles: number;
  linkedTaskId: string | null;
  linkedCourse: string;
  sourceBotId?: string;
}

export interface FocusSessionRecord {
  id: string;
  phase: FocusPhase;
  durationMinutes: number;
  course: string;
  taskTitle: string;
  source: 'UI' | 'WA';
  sourceBotId?: string;
  completedAtMs: number;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  description: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint: string;
  tags: string[];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAtMs: number;
  lastReviewedAtMs: number | null;
  createdAtMs: number;
}

export interface SmartNote {
  id: string;
  title: string;
  subject: string;
  content: string;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
  source: 'UI' | 'WA';
  sourceBotId?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AssignmentItem {
  id: string;
  title: string;
  course: string;
  description: string;
  dueDateYmd: string;
  dueTimeHhMm: string;
  dueAtMs: number | null;
  priority: TaskPriority;
  status: TaskStatus;
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  alarmId: string;
  attachmentRefs: string[];
  source: 'UI' | 'WA';
  sourceBotId?: string;
  createdAtMs: number;
  updatedAtMs: number;
  completedAtMs: number | null;
}

export interface CalcHistoryEntry {
  id: string;
  expression: string;
  angleMode: AngleMode;
  result: number;
  formatted: string;
  createdAtMs: number;
}

export interface SavedCitationEntry {
  id: string;
  style: CitationStyle;
  sourceType: CitationSourceType;
  authors: string[];
  title: string;
  year: string;
  publisherOrJournal: string;
  volume: string;
  issue: string;
  pages: string;
  url: string;
  doi: string;
  accessedDate: string;
  formattedText: string;
  createdAtMs: number;
}

export interface TextTemplateItem {
  id: string;
  name: string;
  category: string;
  content: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type FinanceEntryType = 'INCOME' | 'EXPENSE';

export interface FinanceTransaction {
  id: string;
  type: FinanceEntryType;
  amount: number;
  category: string;
  note: string;
  dateYmd: string;
  createdAtMs: number;
}

export type ArchiveKind = 'WA_CHAT' | 'NOTE' | 'DOC' | 'ANNOUNCEMENT';

export interface ArchiveEntry {
  id: string;
  kind: ArchiveKind;
  title: string;
  content: string;
  tags: string[];
  chatJid: string;
  senderName: string;
  sourceBotId?: string;
  createdAtMs: number;
}

export type WaQueueStatus = 'PENDING' | 'SENT' | 'CANCELLED' | 'EXPIRED' | 'FAILED';

export interface WaQueuedMessage {
  id: string;
  idempotencyKey: string;
  botId: string;
  targetJid: string;
  messageText: string;
  kind: 'PRODUCTIVITY' | 'ANNOUNCEMENT' | 'REMINDER';
  status: WaQueueStatus;
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  expiresAtMs: number;
  sentAtMs: number | null;
  lastError: string | null;
}

export interface WaAnnouncementDraft {
  id: string;
  token: string;
  botId: string;
  targetGroupJids: string[];
  targetGroupNames: string[];
  messageText: string;
  createdBySender: string;
  status: 'PENDING_CONFIRM' | 'APPROVED' | 'SENT' | 'CANCELLED' | 'EXPIRED';
  createdAtMs: number;
  expiresAtMs: number;
  sentAtMs: number | null;
}

export interface StudentWorkspaceClientSnapshot {
  schemaVersion: number;
  activeBotId: string;
  planner: {
    courses: StudentCourse[];
    scheduleBlocks: StudyScheduleBlock[];
    tasks: StudyTask[];
    goals: StudyGoals;
  };
  scheduleConflicts: Array<{ blockAId: string; blockBId: string; dayOfWeek: number; reason: string }>;
  focus: {
    config: FocusConfig;
    timer: FocusTimerState;
    sessions: FocusSessionRecord[];
    computedRemainingMs: number;
    todayFocusMinutes: number;
    weekFocusMinutes: number;
  };
  flashcards: {
    decks: FlashcardDeck[];
    cards: FlashcardItem[];
    dueCount: number;
  };
  notes: {
    notes: SmartNote[];
  };
  assignments: {
    assignments: AssignmentItem[];
    overdueCount: number;
    activeCount: number;
  };
  calcHistory: {
    history: CalcHistoryEntry[];
  };
  gpa: {
    scale: GpaGradeScaleEntry[];
    courses: GpaCourseEntry[];
    targetGpa: number | null;
    summary: GpaCalculationSummary;
  };
  citations: {
    citations: SavedCitationEntry[];
  };
  templates: {
    templates: TextTemplateItem[];
  };
  finance: {
    monthlyBudget: number;
    categoryBudgets: Record<string, number>;
    transactions: FinanceTransaction[];
    monthSummary: {
      ym: string;
      income: number;
      expense: number;
      balance: number;
      budgetUsedPercent: number;
    };
  };
  archive: {
    items: ArchiveEntry[];
  };
  botArchive: ArchiveEntry[];
  waQueue: {
    queue: WaQueuedMessage[];
    announcements: WaAnnouncementDraft[];
    announcementSentTimestamps: number[];
  };
  activeAlarms: Array<
    Omit<StudentAlarmDescriptor, 'body' | 'category' | 'accountId'> & {
      assignmentId: string;
      course: string;
      dueAtMs: number;
    }
  >;
  diagnostics: {
    storageDir: string;
    quarantinedFiles: string[];
    schemaVersion: number;
  };
}
