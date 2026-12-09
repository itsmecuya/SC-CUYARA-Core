import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { deduplicateGroupIdentities, toBaileysGroupJid } from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { escapeCsvCellSafe } from './opsToolkitManager.ts';
import {
  calculateGpaSummary,
  computeNextFlashcardReview,
  DEFAULT_GPA_SCALE,
  evaluateScientificExpression,
  formatAcademicCitation,
  type AngleMode,
  type CitationInput,
  type CitationSourceType,
  type CitationStyle,
  type GpaCalculationSummary,
  type GpaCourseEntry,
  type GpaGradeScaleEntry,
} from '../src/core/studentTools.ts';

export const STUDENT_SCHEMA_VERSION = 1;

export type StudentDomainName =
  | 'planner'
  | 'focus'
  | 'flashcards'
  | 'notes'
  | 'assignments'
  | 'calc_history'
  | 'gpa'
  | 'citations'
  | 'templates'
  | 'finance'
  | 'archive'
  | 'wa_queue';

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
  dayOfWeek: number; // 0=Minggu .. 6=Sabtu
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

export interface PlannerDomainState {
  courses: StudentCourse[];
  scheduleBlocks: StudyScheduleBlock[];
  tasks: StudyTask[];
  goals: StudyGoals;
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

export interface FocusDomainState {
  config: FocusConfig;
  timer: FocusTimerState;
  sessions: FocusSessionRecord[];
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

export interface FlashcardsDomainState {
  decks: FlashcardDeck[];
  cards: FlashcardItem[];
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

export interface NotesDomainState {
  notes: SmartNote[];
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

export interface AssignmentsDomainState {
  assignments: AssignmentItem[];
}

export interface CalcHistoryEntry {
  id: string;
  expression: string;
  angleMode: AngleMode;
  result: number;
  formatted: string;
  createdAtMs: number;
}

export interface CalcHistoryDomainState {
  history: CalcHistoryEntry[];
}

export interface GpaDomainState {
  scale: GpaGradeScaleEntry[];
  courses: GpaCourseEntry[];
  targetGpa: number | null;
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

export interface CitationsDomainState {
  citations: SavedCitationEntry[];
}

export interface TextTemplateItem {
  id: string;
  name: string;
  category: string;
  content: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TemplatesDomainState {
  templates: TextTemplateItem[];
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

export interface FinanceDomainState {
  monthlyBudget: number;
  categoryBudgets: Record<string, number>;
  transactions: FinanceTransaction[];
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

export interface ArchiveDomainState {
  items: ArchiveEntry[];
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

export type WaAnnouncementStatus =
  | 'PENDING_CONFIRM'
  | 'APPROVED'
  | 'SENT'
  | 'CANCELLED'
  | 'EXPIRED';

export interface WaAnnouncementDraft {
  id: string;
  token: string;
  botId: string;
  targetGroupJids: string[];
  targetGroupNames: string[];
  messageText: string;
  createdBySender: string;
  status: WaAnnouncementStatus;
  createdAtMs: number;
  expiresAtMs: number;
  sentAtMs: number | null;
}

export interface WaQueueDomainState {
  queue: WaQueuedMessage[];
  announcements: WaAnnouncementDraft[];
  announcementSentTimestamps: number[];
}

interface DomainEnvelope<T> {
  schemaVersion: number;
  updatedAtMs: number;
  data: T;
}

export interface StudentStorageDiagnostic {
  storageDir: string;
  quarantinedFiles: string[];
  schemaVersion: number;
}

export interface StudentWorkspaceSnapshot {
  schemaVersion: number;
  planner: PlannerDomainState;
  scheduleConflicts: Array<{ blockAId: string; blockBId: string; dayOfWeek: number; reason: string }>;
  focus: FocusDomainState & {
    computedRemainingMs: number;
    todayFocusMinutes: number;
    weekFocusMinutes: number;
  };
  flashcards: FlashcardsDomainState & { dueCount: number };
  notes: NotesDomainState;
  assignments: AssignmentsDomainState & { overdueCount: number; activeCount: number };
  calcHistory: CalcHistoryDomainState;
  gpa: GpaDomainState & { summary: GpaCalculationSummary };
  citations: CitationsDomainState;
  templates: TemplatesDomainState;
  finance: FinanceDomainState & {
    monthSummary: {
      ym: string;
      income: number;
      expense: number;
      balance: number;
      budgetUsedPercent: number;
    };
  };
  archive: ArchiveDomainState;
  waQueue: WaQueueDomainState;
  diagnostics: StudentStorageDiagnostic;
}

export interface StudentExportBundle {
  schemaVersion: number;
  exportedAtMs: number;
  planner: PlannerDomainState;
  focus: FocusDomainState;
  flashcards: FlashcardsDomainState;
  notes: NotesDomainState;
  assignments: AssignmentsDomainState;
  calcHistory: CalcHistoryDomainState;
  gpa: GpaDomainState;
  citations: CitationsDomainState;
  templates: TemplatesDomainState;
  finance: FinanceDomainState;
  archive: ArchiveDomainState;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function cleanText(raw: unknown, maxLen = 500): string {
  return String(raw ?? '')
    .replace(/\0/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeYmd(raw: unknown, fallback = ''): string {
  const s = String(raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

function sanitizeHhMm(raw: unknown, fallback = '23:59'): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(raw ?? '').trim());
  if (!m) return fallback;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function computeDueTimestamp(ymd: string, hhmm: string): number | null {
  if (!ymd) return null;
  const time = hhmm || '23:59';
  const parsed = Date.parse(`${ymd}T${time}:00`);
  if (Number.isFinite(parsed)) return parsed;
  return null;
}

function todayLocalYmd(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultPlanner(): PlannerDomainState {
  return {
    courses: [],
    scheduleBlocks: [],
    tasks: [],
    goals: {
      dailyFocusTargetMinutes: 90,
      weeklyTaskTarget: 10,
      weeklyFocusTargetMinutes: 450,
    },
  };
}

function createDefaultFocus(): FocusDomainState {
  return {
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
  };
}

function createDefaultTemplates(): TemplatesDomainState {
  const now = Date.now();
  return {
    templates: [
      {
        id: 'tpl_izin_kuliah',
        name: 'Izin Tidak Masuk Kuliah',
        category: 'Akademik',
        content:
          'Assalamualaikum/Selamat pagi Bapak/Ibu [Nama Dosen],\nSaya [Nama Lengkap] (NIM [NIM]) izin tidak dapat mengikuti perkuliahan [Mata Kuliah] hari ini dikarenakan [alasan]. Saya akan menyusul materi dan tugas terkait. Terima kasih atas pengertiannya.',
        createdAtMs: now,
        updatedAtMs: now,
      },
      {
        id: 'tpl_bimbingan',
        name: 'Follow-Up Dosen Pembimbing',
        category: 'Akademik',
        content:
          'Selamat pagi/siang Bapak/Ibu [Nama Dosen],\nSaya [Nama Lengkap] bermaksud mengonfirmasi jadwal bimbingan untuk pembahasan [topik]. Apakah Bapak/Ibu berkenan pada [hari/jam]? Terima kasih.',
        createdAtMs: now,
        updatedAtMs: now,
      },
      {
        id: 'tpl_tugas_kelompok',
        name: 'Pembagian Tugas Kelompok',
        category: 'Kolaborasi',
        content:
          'Halo teman-teman, berikut pembagian tugas [Nama Tugas] (Deadline: [Tanggal]):\n1. [Nama] - [Bagian]\n2. [Nama] - [Bagian]\nMohon progres dikumpulkan sebelum [Waktu]. Semangat!',
        createdAtMs: now,
        updatedAtMs: now,
      },
    ],
  };
}

export class StudentWorkspaceManager {
  private readonly studentDir: string;
  private readonly logger?: StructuredBotLogger;
  private readonly quarantinedFiles: string[] = [];

  private planner: PlannerDomainState;
  private focus: FocusDomainState;
  private flashcards: FlashcardsDomainState;
  private notes: NotesDomainState;
  private assignments: AssignmentsDomainState;
  private calcHistory: CalcHistoryDomainState;
  private gpa: GpaDomainState;
  private citations: CitationsDomainState;
  private templates: TemplatesDomainState;
  private finance: FinanceDomainState;
  private archive: ArchiveDomainState;
  private waQueue: WaQueueDomainState;

  constructor(storageRootDir: string, logger?: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.studentDir = resolveSafeSubpath(resolvedRoot, 'student');
    fs.mkdirSync(this.studentDir, { recursive: true });
    this.logger = logger;

    this.planner = this.loadDomain('planner', createDefaultPlanner, (d) => this.normalizePlanner(d));
    this.focus = this.loadDomain('focus', createDefaultFocus, (d) => this.normalizeFocus(d));
    this.flashcards = this.loadDomain(
      'flashcards',
      () => ({ decks: [], cards: [] }),
      (d) => this.normalizeFlashcards(d)
    );
    this.notes = this.loadDomain('notes', () => ({ notes: [] }), (d) => this.normalizeNotes(d));
    this.assignments = this.loadDomain(
      'assignments',
      () => ({ assignments: [] }),
      (d) => this.normalizeAssignments(d)
    );
    this.calcHistory = this.loadDomain(
      'calc_history',
      () => ({ history: [] }),
      (d) => this.normalizeCalcHistory(d)
    );
    this.gpa = this.loadDomain(
      'gpa',
      () => ({ scale: [...DEFAULT_GPA_SCALE], courses: [], targetGpa: null }),
      (d) => this.normalizeGpa(d)
    );
    this.citations = this.loadDomain(
      'citations',
      () => ({ citations: [] }),
      (d) => this.normalizeCitations(d)
    );
    this.templates = this.loadDomain('templates', createDefaultTemplates, (d) =>
      this.normalizeTemplates(d)
    );
    this.finance = this.loadDomain(
      'finance',
      () => ({ monthlyBudget: 0, categoryBudgets: {}, transactions: [] }),
      (d) => this.normalizeFinance(d)
    );
    this.archive = this.loadDomain(
      'archive',
      () => ({ items: [] }),
      (d) => this.normalizeArchive(d)
    );
    this.waQueue = this.loadDomain(
      'wa_queue',
      () => ({ queue: [], announcements: [], announcementSentTimestamps: [] }),
      (d) => this.normalizeWaQueue(d)
    );
  }

  getStudentDir(): string {
    return this.studentDir;
  }

  getQuarantinedFiles(): string[] {
    return [...this.quarantinedFiles];
  }

  private domainPath(domain: StudentDomainName): string {
    return resolveSafeSubpath(this.studentDir, `${domain}.json`);
  }

  private writeDomain<T>(domain: StudentDomainName, data: T): void {
    const filePath = this.domainPath(domain);
    const envelope: DomainEnvelope<T> = {
      schemaVersion: STUDENT_SCHEMA_VERSION,
      updatedAtMs: Date.now(),
      data,
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(envelope, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  private quarantineCorruptFile(domain: StudentDomainName, filePath: string, reason: string): void {
    try {
      const stamp = Date.now();
      const backupName = `${domain}.corrupt.${stamp}.json`;
      const backupPath = resolveSafeSubpath(this.studentDir, backupName);
      fs.copyFileSync(filePath, backupPath);
      this.quarantinedFiles.push(backupName);

      // Retain up to 5 latest corrupt quarantine backups per domain
      const prefix = `${domain}.corrupt.`;
      const matching = fs
        .readdirSync(this.studentDir)
        .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
        .sort();
      while (matching.length > 5) {
        const oldest = matching.shift();
        if (oldest) {
          try {
            fs.unlinkSync(resolveSafeSubpath(this.studentDir, oldest));
          } catch {
            // Non-fatal
          }
        }
      }
      this.logger?.push(
        'WARN',
        'BACKUP',
        `File student/${domain}.json korup (${reason}); salinan aman disimpan ke student/${backupName}.`
      );
    } catch {
      // Non-fatal quarantine fallback
    }
  }

  private loadDomain<T>(
    domain: StudentDomainName,
    createDefault: () => T,
    normalize: (raw: unknown) => T
  ): T {
    const filePath = this.domainPath(domain);
    if (!fs.existsSync(filePath)) {
      const fresh = createDefault();
      this.writeDomain(domain, fresh);
      return fresh;
    }
    try {
      const rawText = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(rawText) as Partial<DomainEnvelope<unknown>> | Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Root JSON bukan objek yang valid');
      }
      const hasEnvelope = 'schemaVersion' in parsed && 'data' in parsed;
      const rawPayload = hasEnvelope ? (parsed as DomainEnvelope<unknown>).data : parsed;
      const migrated = normalize(rawPayload);
      if (!hasEnvelope || Number((parsed as DomainEnvelope<unknown>).schemaVersion) !== STUDENT_SCHEMA_VERSION) {
        // Persist schema upgrade cleanly without data loss
        this.writeDomain(domain, migrated);
      }
      return migrated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON parse error';
      this.quarantineCorruptFile(domain, filePath, msg);
      const fresh = createDefault();
      this.writeDomain(domain, fresh);
      return fresh;
    }
  }

  // ── Domain Normalizers & Migration Guards ───────────────────────────────────

  private normalizePlanner(raw: unknown): PlannerDomainState {
    const def = createDefaultPlanner();
    if (!raw || typeof raw !== 'object') return def;
    const obj = raw as Partial<PlannerDomainState>;
    return {
      courses: Array.isArray(obj.courses) ? obj.courses.slice(0, 120) : [],
      scheduleBlocks: Array.isArray(obj.scheduleBlocks) ? obj.scheduleBlocks.slice(0, 200) : [],
      tasks: Array.isArray(obj.tasks) ? obj.tasks.slice(0, 1000) : [],
      goals: {
        dailyFocusTargetMinutes: Math.max(
          10,
          Math.min(720, Number(obj.goals?.dailyFocusTargetMinutes) || def.goals.dailyFocusTargetMinutes)
        ),
        weeklyTaskTarget: Math.max(
          1,
          Math.min(200, Number(obj.goals?.weeklyTaskTarget) || def.goals.weeklyTaskTarget)
        ),
        weeklyFocusTargetMinutes: Math.max(
          30,
          Math.min(4000, Number(obj.goals?.weeklyFocusTargetMinutes) || def.goals.weeklyFocusTargetMinutes)
        ),
      },
    };
  }

  private normalizeFocus(raw: unknown): FocusDomainState {
    const def = createDefaultFocus();
    if (!raw || typeof raw !== 'object') return def;
    const obj = raw as Partial<FocusDomainState>;
    const cfg = obj.config ?? def.config;
    const timer = obj.timer ?? def.timer;
    return {
      config: {
        focusMinutes: Math.max(1, Math.min(180, Number(cfg.focusMinutes) || 25)),
        shortBreakMinutes: Math.max(1, Math.min(60, Number(cfg.shortBreakMinutes) || 5)),
        longBreakMinutes: Math.max(1, Math.min(90, Number(cfg.longBreakMinutes) || 15)),
        cyclesBeforeLongBreak: Math.max(2, Math.min(8, Number(cfg.cyclesBeforeLongBreak) || 4)),
        autoStartNext: Boolean(cfg.autoStartNext),
        notifyOnFinish: cfg.notifyOnFinish !== false,
      },
      timer: {
        status: timer.status === 'RUNNING' || timer.status === 'PAUSED' ? timer.status : 'IDLE',
        phase:
          timer.phase === 'SHORT_BREAK' || timer.phase === 'LONG_BREAK' ? timer.phase : 'FOCUS',
        durationMs: Math.max(60_000, Number(timer.durationMs) || 25 * 60_000),
        startedAtMs: typeof timer.startedAtMs === 'number' ? timer.startedAtMs : null,
        pausedRemainingMs:
          typeof timer.pausedRemainingMs === 'number' ? timer.pausedRemainingMs : null,
        targetEndAtMs: typeof timer.targetEndAtMs === 'number' ? timer.targetEndAtMs : null,
        completedCycles: Math.max(0, Number(timer.completedCycles) || 0),
        linkedTaskId: typeof timer.linkedTaskId === 'string' ? timer.linkedTaskId : null,
        linkedCourse: cleanText(timer.linkedCourse, 120),
        sourceBotId: typeof timer.sourceBotId === 'string' ? timer.sourceBotId : undefined,
      },
      sessions: Array.isArray(obj.sessions) ? obj.sessions.slice(0, 1500) : [],
    };
  }

  private normalizeFlashcards(raw: unknown): FlashcardsDomainState {
    if (!raw || typeof raw !== 'object') return { decks: [], cards: [] };
    const obj = raw as Partial<FlashcardsDomainState>;
    return {
      decks: Array.isArray(obj.decks) ? obj.decks.slice(0, 200) : [],
      cards: Array.isArray(obj.cards) ? obj.cards.slice(0, 5000) : [],
    };
  }

  private normalizeNotes(raw: unknown): NotesDomainState {
    if (!raw || typeof raw !== 'object') return { notes: [] };
    const obj = raw as Partial<NotesDomainState>;
    return { notes: Array.isArray(obj.notes) ? obj.notes.slice(0, 1500) : [] };
  }

  private normalizeAssignments(raw: unknown): AssignmentsDomainState {
    if (!raw || typeof raw !== 'object') return { assignments: [] };
    const obj = raw as Partial<AssignmentsDomainState>;
    return { assignments: Array.isArray(obj.assignments) ? obj.assignments.slice(0, 1000) : [] };
  }

  private normalizeCalcHistory(raw: unknown): CalcHistoryDomainState {
    if (!raw || typeof raw !== 'object') return { history: [] };
    const obj = raw as Partial<CalcHistoryDomainState>;
    return { history: Array.isArray(obj.history) ? obj.history.slice(0, 200) : [] };
  }

  private normalizeGpa(raw: unknown): GpaDomainState {
    if (!raw || typeof raw !== 'object') {
      return { scale: [...DEFAULT_GPA_SCALE], courses: [], targetGpa: null };
    }
    const obj = raw as Partial<GpaDomainState>;
    return {
      scale: Array.isArray(obj.scale) && obj.scale.length > 0 ? obj.scale.slice(0, 30) : [...DEFAULT_GPA_SCALE],
      courses: Array.isArray(obj.courses) ? obj.courses.slice(0, 250) : [],
      targetGpa:
        typeof obj.targetGpa === 'number' && Number.isFinite(obj.targetGpa)
          ? Math.max(0, Math.min(4, obj.targetGpa))
          : null,
    };
  }

  private normalizeCitations(raw: unknown): CitationsDomainState {
    if (!raw || typeof raw !== 'object') return { citations: [] };
    const obj = raw as Partial<CitationsDomainState>;
    return { citations: Array.isArray(obj.citations) ? obj.citations.slice(0, 1000) : [] };
  }

  private normalizeTemplates(raw: unknown): TemplatesDomainState {
    if (!raw || typeof raw !== 'object') return createDefaultTemplates();
    const obj = raw as Partial<TemplatesDomainState>;
    return { templates: Array.isArray(obj.templates) ? obj.templates.slice(0, 300) : [] };
  }

  private normalizeFinance(raw: unknown): FinanceDomainState {
    if (!raw || typeof raw !== 'object') {
      return { monthlyBudget: 0, categoryBudgets: {}, transactions: [] };
    }
    const obj = raw as Partial<FinanceDomainState>;
    return {
      monthlyBudget: Math.max(0, Number(obj.monthlyBudget) || 0),
      categoryBudgets:
        obj.categoryBudgets && typeof obj.categoryBudgets === 'object' ? obj.categoryBudgets : {},
      transactions: Array.isArray(obj.transactions) ? obj.transactions.slice(0, 3000) : [],
    };
  }

  private normalizeArchive(raw: unknown): ArchiveDomainState {
    if (!raw || typeof raw !== 'object') return { items: [] };
    const obj = raw as Partial<ArchiveDomainState>;
    return { items: Array.isArray(obj.items) ? obj.items.slice(0, 2000) : [] };
  }

  private normalizeWaQueue(raw: unknown): WaQueueDomainState {
    if (!raw || typeof raw !== 'object') {
      return { queue: [], announcements: [], announcementSentTimestamps: [] };
    }
    const obj = raw as Partial<WaQueueDomainState>;
    return {
      queue: Array.isArray(obj.queue) ? obj.queue.slice(0, 500) : [],
      announcements: Array.isArray(obj.announcements) ? obj.announcements.slice(0, 200) : [],
      announcementSentTimestamps: Array.isArray(obj.announcementSentTimestamps)
        ? obj.announcementSentTimestamps.filter((n) => typeof n === 'number').slice(-50)
        : [],
    };
  }

  // ── Planner (Courses, Schedule + Conflict Detection, Tasks, Goals) ──────────

  detectScheduleConflicts(): Array<{
    blockAId: string;
    blockBId: string;
    dayOfWeek: number;
    reason: string;
  }> {
    const conflicts: Array<{ blockAId: string; blockBId: string; dayOfWeek: number; reason: string }> = [];
    const blocks = this.planner.scheduleBlocks;
    for (let i = 0; i < blocks.length; i += 1) {
      for (let j = i + 1; j < blocks.length; j += 1) {
        const a = blocks[i];
        const b = blocks[j];
        if (a.dayOfWeek !== b.dayOfWeek) continue;
        const aStart = hhmmToMinutes(a.startTimeHhMm);
        const aEnd = hhmmToMinutes(a.endTimeHhMm);
        const bStart = hhmmToMinutes(b.startTimeHhMm);
        const bEnd = hhmmToMinutes(b.endTimeHhMm);
        if (aStart < bEnd && bStart < aEnd) {
          conflicts.push({
            blockAId: a.id,
            blockBId: b.id,
            dayOfWeek: a.dayOfWeek,
            reason: `Bentrok waktu antara "${a.courseName}" (${a.startTimeHhMm}-${a.endTimeHhMm}) dan "${b.courseName}" (${b.startTimeHhMm}-${b.endTimeHhMm})`,
          });
        }
      }
    }
    return conflicts;
  }

  upsertCourse(input: Partial<StudentCourse> & { name: string }): StudentCourse {
    const name = cleanText(input.name, 120);
    if (!name) throw new Error('Nama mata kuliah wajib diisi.');
    const existingIdx = input.id ? this.planner.courses.findIndex((c) => c.id === input.id) : -1;
    const item: StudentCourse = {
      id: existingIdx >= 0 ? this.planner.courses[existingIdx].id : makeId('crs'),
      code: cleanText(input.code, 24),
      name,
      lecturer: cleanText(input.lecturer, 100),
      room: cleanText(input.room, 60),
      credits: Math.max(0, Math.min(20, Number(input.credits) || 2)),
      color: /^#[0-9a-fA-F]{6}$/.test(String(input.color ?? '')) ? String(input.color) : '#c026d3',
    };
    if (existingIdx >= 0) this.planner.courses[existingIdx] = item;
    else this.planner.courses.push(item);
    this.writeDomain('planner', this.planner);
    return item;
  }

  deleteCourse(id: string): boolean {
    const before = this.planner.courses.length;
    this.planner.courses = this.planner.courses.filter((c) => c.id !== id);
    if (this.planner.courses.length !== before) {
      this.writeDomain('planner', this.planner);
      return true;
    }
    return false;
  }

  upsertScheduleBlock(
    input: Partial<StudyScheduleBlock> & { courseName: string; dayOfWeek: number; startTimeHhMm: string; endTimeHhMm: string }
  ): StudyScheduleBlock {
    const courseName = cleanText(input.courseName, 120);
    if (!courseName) throw new Error('Nama mata kuliah/kegiatan wajib diisi.');
    const day = Math.floor(Number(input.dayOfWeek));
    if (!Number.isFinite(day) || day < 0 || day > 6) {
      throw new Error('Hari jadwal harus bernilai 0 (Minggu) sampai 6 (Sabtu).');
    }
    const start = sanitizeHhMm(input.startTimeHhMm, '');
    const end = sanitizeHhMm(input.endTimeHhMm, '');
    if (!start || !end) throw new Error('Format jam harus HH:MM (contoh 08:00).');
    if (hhmmToMinutes(end) <= hhmmToMinutes(start)) {
      throw new Error('Jam selesai harus lebih akhir daripada jam mulai.');
    }
    const existingIdx = input.id ? this.planner.scheduleBlocks.findIndex((b) => b.id === input.id) : -1;
    const block: StudyScheduleBlock = {
      id: existingIdx >= 0 ? this.planner.scheduleBlocks[existingIdx].id : makeId('blk'),
      dayOfWeek: day,
      startTimeHhMm: start,
      endTimeHhMm: end,
      courseName,
      room: cleanText(input.room, 60),
      lecturer: cleanText(input.lecturer, 100),
      notes: cleanText(input.notes, 300),
      reminderEnabled: Boolean(input.reminderEnabled),
    };
    if (existingIdx >= 0) this.planner.scheduleBlocks[existingIdx] = block;
    else this.planner.scheduleBlocks.push(block);
    this.planner.scheduleBlocks.sort(
      (a, b) => a.dayOfWeek - b.dayOfWeek || hhmmToMinutes(a.startTimeHhMm) - hhmmToMinutes(b.startTimeHhMm)
    );
    this.writeDomain('planner', this.planner);
    return block;
  }

  deleteScheduleBlock(id: string): boolean {
    const before = this.planner.scheduleBlocks.length;
    this.planner.scheduleBlocks = this.planner.scheduleBlocks.filter((b) => b.id !== id);
    if (this.planner.scheduleBlocks.length !== before) {
      this.writeDomain('planner', this.planner);
      return true;
    }
    return false;
  }

  upsertTask(input: Partial<StudyTask> & { title: string }): StudyTask {
    const title = cleanText(input.title, 200);
    if (!title) throw new Error('Judul to-do / rencana belajar wajib diisi.');
    const now = Date.now();
    const existingIdx = input.id ? this.planner.tasks.findIndex((t) => t.id === input.id) : -1;
    const prev = existingIdx >= 0 ? this.planner.tasks[existingIdx] : null;
    const status: TaskStatus =
      input.status === 'DONE' || input.status === 'IN_PROGRESS' || input.status === 'TODO'
        ? input.status
        : prev?.status ?? 'TODO';
    const priority: TaskPriority =
      input.priority === 'LOW' ||
      input.priority === 'MEDIUM' ||
      input.priority === 'HIGH' ||
      input.priority === 'URGENT'
        ? input.priority
        : prev?.priority ?? 'MEDIUM';

    const task: StudyTask = {
      id: prev ? prev.id : makeId('todo'),
      title,
      course: cleanText(input.course ?? prev?.course ?? '', 120),
      priority,
      status,
      dueDateYmd: sanitizeYmd(input.dueDateYmd, prev?.dueDateYmd ?? ''),
      dueTimeHhMm: input.dueTimeHhMm ? sanitizeHhMm(input.dueTimeHhMm, '23:59') : prev?.dueTimeHhMm ?? '',
      estimatedMinutes: Math.max(5, Math.min(600, Number(input.estimatedMinutes ?? prev?.estimatedMinutes) || 30)),
      source: input.source === 'WA' ? 'WA' : prev?.source ?? 'UI',
      sourceBotId: input.sourceBotId ?? prev?.sourceBotId,
      createdAtMs: prev ? prev.createdAtMs : now,
      updatedAtMs: now,
      completedAtMs: status === 'DONE' ? prev?.completedAtMs ?? now : null,
    };

    if (existingIdx >= 0) this.planner.tasks[existingIdx] = task;
    else this.planner.tasks.unshift(task);
    this.writeDomain('planner', this.planner);
    return task;
  }

  deleteTask(id: string): boolean {
    const before = this.planner.tasks.length;
    this.planner.tasks = this.planner.tasks.filter((t) => t.id !== id);
    if (this.planner.tasks.length !== before) {
      this.writeDomain('planner', this.planner);
      return true;
    }
    return false;
  }

  updateGoals(patch: Partial<StudyGoals>): StudyGoals {
    this.planner.goals = {
      dailyFocusTargetMinutes: Math.max(
        10,
        Math.min(720, Number(patch.dailyFocusTargetMinutes) || this.planner.goals.dailyFocusTargetMinutes)
      ),
      weeklyTaskTarget: Math.max(
        1,
        Math.min(200, Number(patch.weeklyTaskTarget) || this.planner.goals.weeklyTaskTarget)
      ),
      weeklyFocusTargetMinutes: Math.max(
        30,
        Math.min(4000, Number(patch.weeklyFocusTargetMinutes) || this.planner.goals.weeklyFocusTargetMinutes)
      ),
    };
    this.writeDomain('planner', this.planner);
    return { ...this.planner.goals };
  }

  // ── Focus / Pomodoro ────────────────────────────────────────────────────────

  private phaseDurationMs(phase: FocusPhase): number {
    if (phase === 'SHORT_BREAK') return this.focus.config.shortBreakMinutes * 60_000;
    if (phase === 'LONG_BREAK') return this.focus.config.longBreakMinutes * 60_000;
    return this.focus.config.focusMinutes * 60_000;
  }

  computeFocusRemainingMs(nowMs = Date.now()): number {
    const t = this.focus.timer;
    if (t.status === 'RUNNING' && t.targetEndAtMs !== null) {
      return Math.max(0, t.targetEndAtMs - nowMs);
    }
    if (t.status === 'PAUSED' && t.pausedRemainingMs !== null) {
      return Math.max(0, t.pausedRemainingMs);
    }
    return t.durationMs || this.phaseDurationMs(t.phase);
  }

  syncFocusProgress(nowMs = Date.now()): { completedNow: boolean; record?: FocusSessionRecord } {
    const t = this.focus.timer;
    if (t.status !== 'RUNNING' || t.targetEndAtMs === null || nowMs < t.targetEndAtMs) {
      return { completedNow: false };
    }
    const minutes = Math.max(1, Math.round(t.durationMs / 60_000));
    const rec: FocusSessionRecord = {
      id: makeId('pom'),
      phase: t.phase,
      durationMinutes: minutes,
      course: t.linkedCourse,
      taskTitle: '',
      source: t.sourceBotId ? 'WA' : 'UI',
      sourceBotId: t.sourceBotId,
      completedAtMs: t.targetEndAtMs,
    };
    this.focus.sessions.unshift(rec);
    if (this.focus.sessions.length > 1500) this.focus.sessions.length = 1500;

    let nextPhase: FocusPhase = 'FOCUS';
    let cycles = t.completedCycles;
    if (t.phase === 'FOCUS') {
      cycles += 1;
      nextPhase =
        cycles % this.focus.config.cyclesBeforeLongBreak === 0 ? 'LONG_BREAK' : 'SHORT_BREAK';
    }
    const nextDur = this.phaseDurationMs(nextPhase);
    this.focus.timer = {
      status: this.focus.config.autoStartNext ? 'RUNNING' : 'IDLE',
      phase: nextPhase,
      durationMs: nextDur,
      startedAtMs: this.focus.config.autoStartNext ? nowMs : null,
      pausedRemainingMs: null,
      targetEndAtMs: this.focus.config.autoStartNext ? nowMs + nextDur : null,
      completedCycles: cycles,
      linkedTaskId: t.linkedTaskId,
      linkedCourse: t.linkedCourse,
      sourceBotId: t.sourceBotId,
    };
    this.writeDomain('focus', this.focus);
    return { completedNow: true, record: rec };
  }

  updateFocusConfig(patch: Partial<FocusConfig>): FocusDomainState {
    this.focus.config = {
      focusMinutes: Math.max(1, Math.min(180, Number(patch.focusMinutes) || this.focus.config.focusMinutes)),
      shortBreakMinutes: Math.max(
        1,
        Math.min(60, Number(patch.shortBreakMinutes) || this.focus.config.shortBreakMinutes)
      ),
      longBreakMinutes: Math.max(
        1,
        Math.min(90, Number(patch.longBreakMinutes) || this.focus.config.longBreakMinutes)
      ),
      cyclesBeforeLongBreak: Math.max(
        2,
        Math.min(8, Number(patch.cyclesBeforeLongBreak) || this.focus.config.cyclesBeforeLongBreak)
      ),
      autoStartNext:
        typeof patch.autoStartNext === 'boolean'
          ? patch.autoStartNext
          : this.focus.config.autoStartNext,
      notifyOnFinish:
        typeof patch.notifyOnFinish === 'boolean'
          ? patch.notifyOnFinish
          : this.focus.config.notifyOnFinish,
    };
    if (this.focus.timer.status === 'IDLE') {
      this.focus.timer.durationMs = this.phaseDurationMs(this.focus.timer.phase);
    }
    this.writeDomain('focus', this.focus);
    return this.focus;
  }

  controlFocusTimer(
    action: 'START' | 'PAUSE' | 'RESUME' | 'RESET' | 'COMPLETE',
    opts?: {
      phase?: FocusPhase;
      durationMinutes?: number;
      linkedTaskId?: string | null;
      linkedCourse?: string;
      sourceBotId?: string;
      nowMs?: number;
    }
  ): FocusDomainState {
    const now = opts?.nowMs ?? Date.now();
    this.syncFocusProgress(now);
    const t = this.focus.timer;

    if (action === 'START') {
      const phase = opts?.phase ?? t.phase ?? 'FOCUS';
      const customDurMs =
        typeof opts?.durationMinutes === 'number' && opts.durationMinutes > 0
          ? Math.max(1, Math.min(180, opts.durationMinutes)) * 60_000
          : this.phaseDurationMs(phase);
      this.focus.timer = {
        status: 'RUNNING',
        phase,
        durationMs: customDurMs,
        startedAtMs: now,
        pausedRemainingMs: null,
        targetEndAtMs: now + customDurMs,
        completedCycles: t.completedCycles,
        linkedTaskId: opts?.linkedTaskId ?? t.linkedTaskId,
        linkedCourse: cleanText(opts?.linkedCourse ?? t.linkedCourse, 120),
        sourceBotId: opts?.sourceBotId ?? t.sourceBotId,
      };
    } else if (action === 'PAUSE') {
      if (t.status === 'RUNNING') {
        const rem = this.computeFocusRemainingMs(now);
        this.focus.timer = {
          ...t,
          status: 'PAUSED',
          pausedRemainingMs: rem,
          targetEndAtMs: null,
        };
      }
    } else if (action === 'RESUME') {
      if (t.status === 'PAUSED') {
        const rem = Math.max(1000, t.pausedRemainingMs ?? this.phaseDurationMs(t.phase));
        this.focus.timer = {
          ...t,
          status: 'RUNNING',
          startedAtMs: now,
          pausedRemainingMs: null,
          targetEndAtMs: now + rem,
        };
      }
    } else if (action === 'RESET') {
      const phase = opts?.phase ?? t.phase;
      const dur = this.phaseDurationMs(phase);
      this.focus.timer = {
        ...t,
        status: 'IDLE',
        phase,
        durationMs: dur,
        startedAtMs: null,
        pausedRemainingMs: null,
        targetEndAtMs: null,
      };
    } else if (action === 'COMPLETE') {
      const elapsedMs =
        t.status === 'RUNNING' && t.startedAtMs
          ? Math.min(t.durationMs, Math.max(60_000, now - t.startedAtMs))
          : t.durationMs;
      const rec: FocusSessionRecord = {
        id: makeId('pom'),
        phase: t.phase,
        durationMinutes: Math.max(1, Math.round(elapsedMs / 60_000)),
        course: t.linkedCourse,
        taskTitle: '',
        source: opts?.sourceBotId ? 'WA' : 'UI',
        sourceBotId: opts?.sourceBotId,
        completedAtMs: now,
      };
      this.focus.sessions.unshift(rec);
      const cycles = t.phase === 'FOCUS' ? t.completedCycles + 1 : t.completedCycles;
      const nextPhase: FocusPhase =
        t.phase === 'FOCUS'
          ? cycles % this.focus.config.cyclesBeforeLongBreak === 0
            ? 'LONG_BREAK'
            : 'SHORT_BREAK'
          : 'FOCUS';
      this.focus.timer = {
        ...t,
        status: 'IDLE',
        phase: nextPhase,
        durationMs: this.phaseDurationMs(nextPhase),
        startedAtMs: null,
        pausedRemainingMs: null,
        targetEndAtMs: null,
        completedCycles: cycles,
      };
    }

    this.writeDomain('focus', this.focus);
    return this.focus;
  }

  // ── Flashcards & SM-2 Spaced Repetition ─────────────────────────────────────

  upsertDeck(input: { id?: string; title: string; subject?: string; description?: string }): FlashcardDeck {
    const title = cleanText(input.title, 120);
    if (!title) throw new Error('Judul deck flashcard wajib diisi.');
    const now = Date.now();
    const idx = input.id ? this.flashcards.decks.findIndex((d) => d.id === input.id) : -1;
    const prev = idx >= 0 ? this.flashcards.decks[idx] : null;
    const deck: FlashcardDeck = {
      id: prev ? prev.id : makeId('deck'),
      title,
      subject: cleanText(input.subject ?? prev?.subject ?? '', 80),
      description: cleanText(input.description ?? prev?.description ?? '', 300),
      createdAtMs: prev ? prev.createdAtMs : now,
      updatedAtMs: now,
    };
    if (idx >= 0) this.flashcards.decks[idx] = deck;
    else this.flashcards.decks.unshift(deck);
    this.writeDomain('flashcards', this.flashcards);
    return deck;
  }

  deleteDeck(deckId: string): boolean {
    const before = this.flashcards.decks.length;
    this.flashcards.decks = this.flashcards.decks.filter((d) => d.id !== deckId);
    this.flashcards.cards = this.flashcards.cards.filter((c) => c.deckId !== deckId);
    if (this.flashcards.decks.length !== before) {
      this.writeDomain('flashcards', this.flashcards);
      return true;
    }
    return false;
  }

  upsertCard(input: {
    id?: string;
    deckId: string;
    front: string;
    back: string;
    hint?: string;
    tags?: string[];
  }): FlashcardItem {
    const deckExists = this.flashcards.decks.some((d) => d.id === input.deckId);
    if (!deckExists) throw new Error('Deck flashcard tidak ditemukan.');
    const front = cleanText(input.front, 1000);
    const back = cleanText(input.back, 2000);
    if (!front || !back) throw new Error('Pertanyaan (front) dan jawaban (back) wajib diisi.');
    const now = Date.now();
    const idx = input.id ? this.flashcards.cards.findIndex((c) => c.id === input.id) : -1;
    const prev = idx >= 0 ? this.flashcards.cards[idx] : null;
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => cleanText(t, 32)).filter(Boolean).slice(0, 10)
      : prev?.tags ?? [];
    const card: FlashcardItem = {
      id: prev ? prev.id : makeId('crd'),
      deckId: input.deckId,
      front,
      back,
      hint: cleanText(input.hint ?? prev?.hint ?? '', 300),
      tags,
      easeFactor: prev ? prev.easeFactor : 2.5,
      intervalDays: prev ? prev.intervalDays : 0,
      repetitions: prev ? prev.repetitions : 0,
      lapses: prev ? prev.lapses : 0,
      dueAtMs: prev ? prev.dueAtMs : now,
      lastReviewedAtMs: prev ? prev.lastReviewedAtMs : null,
      createdAtMs: prev ? prev.createdAtMs : now,
    };
    if (idx >= 0) this.flashcards.cards[idx] = card;
    else this.flashcards.cards.unshift(card);
    this.writeDomain('flashcards', this.flashcards);
    return card;
  }

  reviewCard(cardId: string, quality: 0 | 1 | 2 | 3 | 4 | 5, nowMs = Date.now()): FlashcardItem {
    const idx = this.flashcards.cards.findIndex((c) => c.id === cardId);
    if (idx < 0) throw new Error('Kartu flashcard tidak ditemukan.');
    const prev = this.flashcards.cards[idx];
    const outcome = computeNextFlashcardReview(prev, quality, nowMs);
    const updated: FlashcardItem = { ...prev, ...outcome };
    this.flashcards.cards[idx] = updated;
    this.writeDomain('flashcards', this.flashcards);
    return updated;
  }

  deleteCard(cardId: string): boolean {
    const before = this.flashcards.cards.length;
    this.flashcards.cards = this.flashcards.cards.filter((c) => c.id !== cardId);
    if (this.flashcards.cards.length !== before) {
      this.writeDomain('flashcards', this.flashcards);
      return true;
    }
    return false;
  }

  // ── Smart Notes ─────────────────────────────────────────────────────────────

  upsertNote(input: {
    id?: string;
    title: string;
    subject?: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
    favorite?: boolean;
    source?: 'UI' | 'WA';
    sourceBotId?: string;
  }): SmartNote {
    const title = cleanText(input.title, 180) || 'Catatan Tanpa Judul';
    const content = cleanText(input.content, 20000);
    if (!content) throw new Error('Isi catatan tidak boleh kosong.');
    const now = Date.now();
    const idx = input.id ? this.notes.notes.findIndex((n) => n.id === input.id) : -1;
    const prev = idx >= 0 ? this.notes.notes[idx] : null;
    const note: SmartNote = {
      id: prev ? prev.id : makeId('note'),
      title,
      subject: cleanText(input.subject ?? prev?.subject ?? 'Umum', 80) || 'Umum',
      content,
      tags: Array.isArray(input.tags)
        ? input.tags.map((t) => cleanText(t, 32)).filter(Boolean).slice(0, 12)
        : prev?.tags ?? [],
      pinned: typeof input.pinned === 'boolean' ? input.pinned : prev?.pinned ?? false,
      favorite: typeof input.favorite === 'boolean' ? input.favorite : prev?.favorite ?? false,
      source: input.source === 'WA' ? 'WA' : prev?.source ?? 'UI',
      sourceBotId: input.sourceBotId ?? prev?.sourceBotId,
      createdAtMs: prev ? prev.createdAtMs : now,
      updatedAtMs: now,
    };
    if (idx >= 0) this.notes.notes[idx] = note;
    else this.notes.notes.unshift(note);
    this.notes.notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAtMs - a.updatedAtMs);
    this.writeDomain('notes', this.notes);
    return note;
  }

  deleteNote(id: string): boolean {
    const before = this.notes.notes.length;
    this.notes.notes = this.notes.notes.filter((n) => n.id !== id);
    if (this.notes.notes.length !== before) {
      this.writeDomain('notes', this.notes);
      return true;
    }
    return false;
  }

  // ── Assignments & Deadline Tracker ──────────────────────────────────────────

  upsertAssignment(input: Partial<AssignmentItem> & { title: string }): AssignmentItem {
    const title = cleanText(input.title, 200);
    if (!title) throw new Error('Judul tugas wajib diisi.');
    const now = Date.now();
    const idx = input.id ? this.assignments.assignments.findIndex((a) => a.id === input.id) : -1;
    const prev = idx >= 0 ? this.assignments.assignments[idx] : null;
    const status: TaskStatus =
      input.status === 'DONE' || input.status === 'IN_PROGRESS' || input.status === 'TODO'
        ? input.status
        : prev?.status ?? 'TODO';
    const priority: TaskPriority =
      input.priority === 'LOW' ||
      input.priority === 'MEDIUM' ||
      input.priority === 'HIGH' ||
      input.priority === 'URGENT'
        ? input.priority
        : prev?.priority ?? 'HIGH';
    const dueDateYmd = sanitizeYmd(input.dueDateYmd, prev?.dueDateYmd ?? '');
    const dueTimeHhMm = input.dueTimeHhMm
      ? sanitizeHhMm(input.dueTimeHhMm, '23:59')
      : prev?.dueTimeHhMm ?? '23:59';
    const dueAtMs = computeDueTimestamp(dueDateYmd, dueTimeHhMm);
    const id = prev ? prev.id : makeId('asg');

    const item: AssignmentItem = {
      id,
      title,
      course: cleanText(input.course ?? prev?.course ?? '', 100),
      description: cleanText(input.description ?? prev?.description ?? '', 2000),
      dueDateYmd,
      dueTimeHhMm,
      dueAtMs,
      priority,
      status,
      reminderEnabled:
        typeof input.reminderEnabled === 'boolean'
          ? input.reminderEnabled
          : prev?.reminderEnabled ?? Boolean(dueDateYmd),
      reminderMinutesBefore: Math.max(
        0,
        Math.min(10080, Number(input.reminderMinutesBefore ?? prev?.reminderMinutesBefore) || 60)
      ),
      alarmId: prev?.alarmId || `student_alarm_${id}`,
      attachmentRefs: Array.isArray(input.attachmentRefs)
        ? input.attachmentRefs.map((r) => cleanText(r, 240)).filter(Boolean).slice(0, 12)
        : prev?.attachmentRefs ?? [],
      source: input.source === 'WA' ? 'WA' : prev?.source ?? 'UI',
      sourceBotId: input.sourceBotId ?? prev?.sourceBotId,
      createdAtMs: prev ? prev.createdAtMs : now,
      updatedAtMs: now,
      completedAtMs: status === 'DONE' ? prev?.completedAtMs ?? now : null,
    };

    if (idx >= 0) this.assignments.assignments[idx] = item;
    else this.assignments.assignments.unshift(item);
    this.writeDomain('assignments', this.assignments);
    return item;
  }

  deleteAssignment(id: string): AssignmentItem | null {
    const target = this.assignments.assignments.find((a) => a.id === id) ?? null;
    if (!target) return null;
    this.assignments.assignments = this.assignments.assignments.filter((a) => a.id !== id);
    this.writeDomain('assignments', this.assignments);
    return target;
  }

  listActiveAlarmDescriptors(nowMs = Date.now()): Array<{
    alarmId: string;
    assignmentId: string;
    title: string;
    course: string;
    triggerAtMs: number;
    dueAtMs: number;
  }> {
    const out: Array<{
      alarmId: string;
      assignmentId: string;
      title: string;
      course: string;
      triggerAtMs: number;
      dueAtMs: number;
    }> = [];
    for (const a of this.assignments.assignments) {
      if (a.status === 'DONE' || !a.reminderEnabled || !a.dueAtMs) continue;
      const triggerAtMs = a.dueAtMs - a.reminderMinutesBefore * 60_000;
      if (triggerAtMs > nowMs - 60_000) {
        out.push({
          alarmId: a.alarmId,
          assignmentId: a.id,
          title: a.title,
          course: a.course,
          triggerAtMs: Math.max(nowMs + 5000, triggerAtMs),
          dueAtMs: a.dueAtMs,
        });
      }
    }
    return out;
  }

  // ── Scientific Calculator History ───────────────────────────────────────────

  evaluateAndSaveCalc(expression: string, angleMode: AngleMode = 'DEG') {
    const res = evaluateScientificExpression(expression, angleMode);
    if (!res.ok || res.value === undefined || !res.formatted) {
      throw new Error(res.error || 'Ekspresi matematika tidak valid.');
    }
    const entry: CalcHistoryEntry = {
      id: makeId('calc'),
      expression: res.expression,
      angleMode,
      result: res.value,
      formatted: res.formatted,
      createdAtMs: Date.now(),
    };
    this.calcHistory.history.unshift(entry);
    if (this.calcHistory.history.length > 200) this.calcHistory.history.length = 200;
    this.writeDomain('calc_history', this.calcHistory);
    return entry;
  }

  clearCalcHistory(): void {
    this.calcHistory.history = [];
    this.writeDomain('calc_history', this.calcHistory);
  }

  // ── GPA / IPK ───────────────────────────────────────────────────────────────

  updateGpaState(input: {
    scale?: GpaGradeScaleEntry[];
    courses?: GpaCourseEntry[];
    targetGpa?: number | null;
  }): GpaDomainState & { summary: GpaCalculationSummary } {
    if (Array.isArray(input.scale) && input.scale.length > 0) {
      this.gpa.scale = input.scale.map((s) => ({
        letter: cleanText(s.letter, 6).toUpperCase(),
        points: Math.max(0, Math.min(4.5, Number(s.points) || 0)),
      }));
    }
    if (Array.isArray(input.courses)) {
      this.gpa.courses = input.courses.map((c) => ({
        id: c.id || makeId('gpa'),
        name: cleanText(c.name, 120) || 'Mata Kuliah',
        credits: Math.max(0, Math.min(24, Number(c.credits) || 0)),
        gradeLetter: cleanText(c.gradeLetter, 6).toUpperCase(),
        semester: cleanText(c.semester ?? 'Semester 1', 40) || 'Semester 1',
      }));
    }
    if (input.targetGpa !== undefined) {
      this.gpa.targetGpa =
        input.targetGpa === null
          ? null
          : Math.max(0, Math.min(4, Number(input.targetGpa) || 0));
    }
    this.writeDomain('gpa', this.gpa);
    return {
      ...this.gpa,
      summary: calculateGpaSummary(this.gpa.courses, this.gpa.scale),
    };
  }

  // ── Citations ───────────────────────────────────────────────────────────────

  addCitation(input: CitationInput): SavedCitationEntry {
    const formattedText = formatAcademicCitation(input);
    const entry: SavedCitationEntry = {
      id: makeId('cit'),
      style: input.style,
      sourceType: input.sourceType,
      authors: (input.authors ?? []).map((a) => cleanText(a, 100)).filter(Boolean),
      title: cleanText(input.title, 300),
      year: cleanText(input.year, 16),
      publisherOrJournal: cleanText(input.publisherOrJournal, 200),
      volume: cleanText(input.volume, 24),
      issue: cleanText(input.issue, 24),
      pages: cleanText(input.pages, 32),
      url: cleanText(input.url, 500),
      doi: cleanText(input.doi, 200),
      accessedDate: cleanText(input.accessedDate, 40),
      formattedText,
      createdAtMs: Date.now(),
    };
    this.citations.citations.unshift(entry);
    this.writeDomain('citations', this.citations);
    return entry;
  }

  deleteCitation(id: string): boolean {
    const before = this.citations.citations.length;
    this.citations.citations = this.citations.citations.filter((c) => c.id !== id);
    if (this.citations.citations.length !== before) {
      this.writeDomain('citations', this.citations);
      return true;
    }
    return false;
  }

  // ── Templates ───────────────────────────────────────────────────────────────

  upsertTemplate(input: { id?: string; name: string; category?: string; content: string }): TextTemplateItem {
    const name = cleanText(input.name, 120);
    const content = cleanText(input.content, 10000);
    if (!name || !content) throw new Error('Nama template dan isi template wajib diisi.');
    const now = Date.now();
    const idx = input.id ? this.templates.templates.findIndex((t) => t.id === input.id) : -1;
    const prev = idx >= 0 ? this.templates.templates[idx] : null;
    const item: TextTemplateItem = {
      id: prev ? prev.id : makeId('tpl'),
      name,
      category: cleanText(input.category ?? prev?.category ?? 'Umum', 48) || 'Umum',
      content,
      createdAtMs: prev ? prev.createdAtMs : now,
      updatedAtMs: now,
    };
    if (idx >= 0) this.templates.templates[idx] = item;
    else this.templates.templates.unshift(item);
    this.writeDomain('templates', this.templates);
    return item;
  }

  deleteTemplate(id: string): boolean {
    const before = this.templates.templates.length;
    this.templates.templates = this.templates.templates.filter((t) => t.id !== id);
    if (this.templates.templates.length !== before) {
      this.writeDomain('templates', this.templates);
      return true;
    }
    return false;
  }

  // ── Student Finance Tracker ─────────────────────────────────────────────────

  addFinanceTransaction(input: {
    type: FinanceEntryType;
    amount: number;
    category?: string;
    note?: string;
    dateYmd?: string;
  }): FinanceTransaction {
    const amount = Math.round(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) {
      throw new Error('Nominal transaksi harus berupa angka positif yang valid.');
    }
    const type: FinanceEntryType = input.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const tx: FinanceTransaction = {
      id: makeId('fin'),
      type,
      amount,
      category: cleanText(input.category, 48) || (type === 'INCOME' ? 'Uang Saku/Beasiswa' : 'Konsumsi/Kuliah'),
      note: cleanText(input.note, 240),
      dateYmd: sanitizeYmd(input.dateYmd, todayLocalYmd()),
      createdAtMs: Date.now(),
    };
    this.finance.transactions.unshift(tx);
    if (this.finance.transactions.length > 3000) this.finance.transactions.length = 3000;
    this.writeDomain('finance', this.finance);
    return tx;
  }

  deleteFinanceTransaction(id: string): boolean {
    const before = this.finance.transactions.length;
    this.finance.transactions = this.finance.transactions.filter((t) => t.id !== id);
    if (this.finance.transactions.length !== before) {
      this.writeDomain('finance', this.finance);
      return true;
    }
    return false;
  }

  updateFinanceBudget(monthlyBudget: number, categoryBudgets?: Record<string, number>): FinanceDomainState {
    const mb = Math.round(Number(monthlyBudget));
    if (!Number.isFinite(mb) || mb < 0) throw new Error('Anggaran bulanan tidak valid.');
    this.finance.monthlyBudget = mb;
    if (categoryBudgets && typeof categoryBudgets === 'object') {
      const next: Record<string, number> = {};
      for (const [k, v] of Object.entries(categoryBudgets)) {
        const cleanK = cleanText(k, 48);
        const val = Math.round(Number(v));
        if (cleanK && Number.isFinite(val) && val >= 0) next[cleanK] = val;
      }
      this.finance.categoryBudgets = next;
    }
    this.writeDomain('finance', this.finance);
    return this.finance;
  }

  exportFinanceCsv(): string {
    const rows = [
      ['ID', 'Tanggal', 'Tipe', 'Kategori', 'Nominal', 'Catatan'],
      ...this.finance.transactions.map((t) => [
        escapeCsvCellSafe(t.id),
        escapeCsvCellSafe(t.dateYmd),
        escapeCsvCellSafe(t.type),
        escapeCsvCellSafe(t.category),
        String(t.amount),
        escapeCsvCellSafe(t.note),
      ]),
    ];
    return rows.map((r) => r.join(',')).join('\n');
  }

  // ── Archive ─────────────────────────────────────────────────────────────────

  addArchiveEntry(input: {
    kind: ArchiveKind;
    title: string;
    content: string;
    tags?: string[];
    chatJid?: string;
    senderName?: string;
    sourceBotId?: string;
  }): ArchiveEntry {
    const title = cleanText(input.title, 180) || 'Arsip';
    const content = cleanText(input.content, 10000);
    if (!content) throw new Error('Konten arsip tidak boleh kosong.');
    const item: ArchiveEntry = {
      id: makeId('arc'),
      kind: input.kind,
      title,
      content,
      tags: Array.isArray(input.tags)
        ? input.tags.map((t) => cleanText(t, 32)).filter(Boolean).slice(0, 12)
        : [],
      chatJid: cleanText(input.chatJid, 120),
      senderName: cleanText(input.senderName, 100),
      sourceBotId: input.sourceBotId,
      createdAtMs: Date.now(),
    };
    this.archive.items.unshift(item);
    if (this.archive.items.length > 2000) this.archive.items.length = 2000;
    this.writeDomain('archive', this.archive);
    return item;
  }

  deleteArchiveEntry(id: string): boolean {
    const before = this.archive.items.length;
    this.archive.items = this.archive.items.filter((a) => a.id !== id);
    if (this.archive.items.length !== before) {
      this.writeDomain('archive', this.archive);
      return true;
    }
    return false;
  }

  // ── Offline WhatsApp Queue & Announcement Safety ────────────────────────────

  enqueueWhatsAppMessage(input: {
    botId: string;
    targetJid: string;
    messageText: string;
    kind: 'PRODUCTIVITY' | 'ANNOUNCEMENT' | 'REMINDER';
    idempotencyKey?: string;
    ttlMs?: number;
  }): { queued: WaQueuedMessage; deduplicated: boolean } {
    const cleanTarget = cleanText(input.targetJid, 120);
    const cleanBody = cleanText(input.messageText, 4000);
    if (!cleanTarget || !cleanBody) {
      throw new Error('Target JID dan isi pesan antrean WhatsApp wajib diisi.');
    }
    const now = Date.now();
    const idempotencyKey =
      cleanText(input.idempotencyKey, 120) ||
      crypto
        .createHash('sha256')
        .update(`${input.botId}:${cleanTarget}:${input.kind}:${cleanBody}`)
        .digest('hex')
        .slice(0, 24);

    const existing = this.waQueue.queue.find(
      (q) =>
        q.idempotencyKey === idempotencyKey &&
        (q.status === 'PENDING' || q.status === 'SENT') &&
        q.expiresAtMs > now
    );
    if (existing) {
      return { queued: existing, deduplicated: true };
    }

    const ttlMs = Math.max(60_000, Math.min(7 * 86_400_000, Number(input.ttlMs) || 24 * 3_600_000));
    const entry: WaQueuedMessage = {
      id: makeId('waq'),
      idempotencyKey,
      botId: input.botId,
      targetJid: cleanTarget,
      messageText: cleanBody,
      kind: input.kind,
      status: 'PENDING',
      attempts: 0,
      maxAttempts: 5,
      createdAtMs: now,
      expiresAtMs: now + ttlMs,
      sentAtMs: null,
      lastError: null,
    };
    this.waQueue.queue.unshift(entry);
    if (this.waQueue.queue.length > 500) this.waQueue.queue.length = 500;
    this.writeDomain('wa_queue', this.waQueue);
    return { queued: entry, deduplicated: false };
  }

  getPendingQueueForBot(botId: string, nowMs = Date.now()): WaQueuedMessage[] {
    let changed = false;
    for (const item of this.waQueue.queue) {
      if (item.status === 'PENDING' && item.expiresAtMs <= nowMs) {
        item.status = 'EXPIRED';
        changed = true;
      }
    }
    if (changed) this.writeDomain('wa_queue', this.waQueue);
    return this.waQueue.queue.filter((q) => q.botId === botId && q.status === 'PENDING');
  }

  markQueueItemResult(
    id: string,
    result: { sent: boolean; error?: string }
  ): WaQueuedMessage | null {
    const item = this.waQueue.queue.find((q) => q.id === id) ?? null;
    if (!item) return null;
    const now = Date.now();
    item.attempts += 1;
    if (result.sent) {
      item.status = 'SENT';
      item.sentAtMs = now;
      item.lastError = null;
    } else {
      item.lastError = cleanText(result.error || 'Send failed', 300);
      if (item.attempts >= item.maxAttempts) {
        item.status = 'FAILED';
      }
    }
    this.writeDomain('wa_queue', this.waQueue);
    return item;
  }

  cancelQueueItem(id: string): boolean {
    const item = this.waQueue.queue.find((q) => q.id === id);
    if (!item || item.status !== 'PENDING') return false;
    item.status = 'CANCELLED';
    this.writeDomain('wa_queue', this.waQueue);
    return true;
  }

  createAnnouncementDraft(input: {
    botId: string;
    targetGroupJids: string[];
    targetGroupNames?: string[];
    messageText: string;
    createdBySender: string;
  }): WaAnnouncementDraft {
    const rawTargets = Array.isArray(input.targetGroupJids) ? input.targetGroupJids : [];
    const parsedIdentities = deduplicateGroupIdentities(rawTargets.map((j) => cleanText(j, 120)));
    const jids = parsedIdentities
      .map((id) => toBaileysGroupJid(id))
      .filter((j): j is string => Boolean(j));
    if (jids.length === 0) {
      throw new Error('Minimal satu grup tujuan yang valid harus dipilih secara eksplisit.');
    }
    const text = cleanText(input.messageText, 3500);
    if (!text) throw new Error('Isi pengumuman tidak boleh kosong.');

    // Duplicate prevention within 10 minutes
    const now = Date.now();
    const recentDup = this.waQueue.announcements.find(
      (a) =>
        a.botId === input.botId &&
        now - a.createdAtMs < 10 * 60_000 &&
        a.status !== 'CANCELLED' &&
        a.status !== 'EXPIRED' &&
        a.messageText === text &&
        a.targetGroupJids.join(',') === jids.join(',')
    );
    if (recentDup) {
      throw new Error(`Pengumuman serupa baru saja dibuat (kode konfirmasi: ${recentDup.token}).`);
    }

    const token = crypto.randomBytes(3).toString('hex').toUpperCase();
    const names = jids.map((jid, idx) => cleanText(input.targetGroupNames?.[idx] ?? jid, 120) || jid);
    const draft: WaAnnouncementDraft = {
      id: makeId('ann'),
      token,
      botId: input.botId,
      targetGroupJids: jids,
      targetGroupNames: names,
      messageText: text,
      createdBySender: cleanText(input.createdBySender, 120),
      status: 'PENDING_CONFIRM',
      createdAtMs: now,
      expiresAtMs: now + 15 * 60_000,
      sentAtMs: null,
    };
    this.waQueue.announcements.unshift(draft);
    if (this.waQueue.announcements.length > 200) this.waQueue.announcements.length = 200;
    this.writeDomain('wa_queue', this.waQueue);
    return draft;
  }

  checkAnnouncementRateLimit(nowMs = Date.now(), maxPer10Min = 5): { allowed: boolean; retryAfterSec: number } {
    const windowMs = 10 * 60_000;
    this.waQueue.announcementSentTimestamps = this.waQueue.announcementSentTimestamps.filter(
      (ts) => nowMs - ts < windowMs
    );
    if (this.waQueue.announcementSentTimestamps.length >= maxPer10Min) {
      const oldest = this.waQueue.announcementSentTimestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldest)) / 1000));
      return { allowed: false, retryAfterSec };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  confirmAnnouncementDraft(token: string, botId: string, nowMs = Date.now()): WaAnnouncementDraft {
    const cleanTok = cleanText(token, 16).toUpperCase();
    const draft = this.waQueue.announcements.find(
      (a) => a.token === cleanTok && a.botId === botId
    );
    if (!draft) {
      throw new Error(`Kode konfirmasi pengumuman "${cleanTok}" tidak ditemukan.`);
    }
    if (draft.status === 'SENT') {
      throw new Error(`Pengumuman "${cleanTok}" sudah pernah dikirim.`);
    }
    if (draft.status === 'CANCELLED') {
      throw new Error(`Pengumuman "${cleanTok}" telah dibatalkan.`);
    }
    if (draft.expiresAtMs <= nowMs || draft.status === 'EXPIRED') {
      draft.status = 'EXPIRED';
      this.writeDomain('wa_queue', this.waQueue);
      throw new Error(`Kode konfirmasi pengumuman "${cleanTok}" sudah kedaluwarsa (>15 menit).`);
    }
    const rl = this.checkAnnouncementRateLimit(nowMs);
    if (!rl.allowed) {
      throw new Error(`Batas pengiriman pengumuman tercapai. Coba lagi dalam ${rl.retryAfterSec} detik.`);
    }
    draft.status = 'APPROVED';
    this.writeDomain('wa_queue', this.waQueue);
    return draft;
  }

  markAnnouncementSent(id: string, nowMs = Date.now()): void {
    const draft = this.waQueue.announcements.find((a) => a.id === id);
    if (draft) {
      draft.status = 'SENT';
      draft.sentAtMs = nowMs;
      this.waQueue.announcementSentTimestamps.push(nowMs);
      this.writeDomain('wa_queue', this.waQueue);
    }
  }

  cancelAnnouncementDraft(tokenOrId: string, botId: string): boolean {
    const clean = cleanText(tokenOrId, 40).toUpperCase();
    const draft = this.waQueue.announcements.find(
      (a) => a.botId === botId && (a.token === clean || a.id.toUpperCase() === clean)
    );
    if (!draft || draft.status !== 'PENDING_CONFIRM') return false;
    draft.status = 'CANCELLED';
    this.writeDomain('wa_queue', this.waQueue);
    return true;
  }

  // ── Export / Import & Snapshot ──────────────────────────────────────────────

  exportBundle(): StudentExportBundle {
    return {
      schemaVersion: STUDENT_SCHEMA_VERSION,
      exportedAtMs: Date.now(),
      planner: structuredClone(this.planner),
      focus: structuredClone(this.focus),
      flashcards: structuredClone(this.flashcards),
      notes: structuredClone(this.notes),
      assignments: structuredClone(this.assignments),
      calcHistory: structuredClone(this.calcHistory),
      gpa: structuredClone(this.gpa),
      citations: structuredClone(this.citations),
      templates: structuredClone(this.templates),
      finance: structuredClone(this.finance),
      archive: structuredClone(this.archive),
    };
  }

  importBundle(raw: unknown, mode: 'MERGE' | 'REPLACE' = 'MERGE'): { importedDomains: string[] } {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Bundle impor Student Workspace tidak valid.');
    }
    const bundle = raw as Partial<StudentExportBundle>;
    const importedDomains: string[] = [];

    if (bundle.planner) {
      const incoming = this.normalizePlanner(bundle.planner);
      if (mode === 'REPLACE') {
        this.planner = incoming;
      } else {
        const courseIds = new Set(this.planner.courses.map((c) => c.id));
        const blockIds = new Set(this.planner.scheduleBlocks.map((b) => b.id));
        const taskIds = new Set(this.planner.tasks.map((t) => t.id));
        this.planner.courses.push(...incoming.courses.filter((c) => !courseIds.has(c.id)));
        this.planner.scheduleBlocks.push(...incoming.scheduleBlocks.filter((b) => !blockIds.has(b.id)));
        this.planner.tasks.push(...incoming.tasks.filter((t) => !taskIds.has(t.id)));
      }
      this.writeDomain('planner', this.planner);
      importedDomains.push('planner');
    }

    if (bundle.flashcards) {
      const incoming = this.normalizeFlashcards(bundle.flashcards);
      if (mode === 'REPLACE') {
        this.flashcards = incoming;
      } else {
        const dIds = new Set(this.flashcards.decks.map((d) => d.id));
        const cIds = new Set(this.flashcards.cards.map((c) => c.id));
        this.flashcards.decks.push(...incoming.decks.filter((d) => !dIds.has(d.id)));
        this.flashcards.cards.push(...incoming.cards.filter((c) => !cIds.has(c.id)));
      }
      this.writeDomain('flashcards', this.flashcards);
      importedDomains.push('flashcards');
    }

    if (bundle.notes) {
      const incoming = this.normalizeNotes(bundle.notes);
      if (mode === 'REPLACE') this.notes = incoming;
      else {
        const ids = new Set(this.notes.notes.map((n) => n.id));
        this.notes.notes.push(...incoming.notes.filter((n) => !ids.has(n.id)));
      }
      this.writeDomain('notes', this.notes);
      importedDomains.push('notes');
    }

    if (bundle.assignments) {
      const incoming = this.normalizeAssignments(bundle.assignments);
      if (mode === 'REPLACE') this.assignments = incoming;
      else {
        const ids = new Set(this.assignments.assignments.map((a) => a.id));
        this.assignments.assignments.push(...incoming.assignments.filter((a) => !ids.has(a.id)));
      }
      this.writeDomain('assignments', this.assignments);
      importedDomains.push('assignments');
    }

    if (bundle.gpa) {
      this.gpa = this.normalizeGpa(bundle.gpa);
      this.writeDomain('gpa', this.gpa);
      importedDomains.push('gpa');
    }

    if (bundle.citations) {
      const incoming = this.normalizeCitations(bundle.citations);
      if (mode === 'REPLACE') this.citations = incoming;
      else {
        const ids = new Set(this.citations.citations.map((c) => c.id));
        this.citations.citations.push(...incoming.citations.filter((c) => !ids.has(c.id)));
      }
      this.writeDomain('citations', this.citations);
      importedDomains.push('citations');
    }

    if (bundle.templates) {
      const incoming = this.normalizeTemplates(bundle.templates);
      if (mode === 'REPLACE') this.templates = incoming;
      else {
        const ids = new Set(this.templates.templates.map((t) => t.id));
        this.templates.templates.push(...incoming.templates.filter((t) => !ids.has(t.id)));
      }
      this.writeDomain('templates', this.templates);
      importedDomains.push('templates');
    }

    if (bundle.finance) {
      const incoming = this.normalizeFinance(bundle.finance);
      if (mode === 'REPLACE') this.finance = incoming;
      else {
        const ids = new Set(this.finance.transactions.map((t) => t.id));
        this.finance.transactions.push(...incoming.transactions.filter((t) => !ids.has(t.id)));
      }
      this.writeDomain('finance', this.finance);
      importedDomains.push('finance');
    }

    if (bundle.archive) {
      const incoming = this.normalizeArchive(bundle.archive);
      if (mode === 'REPLACE') this.archive = incoming;
      else {
        const ids = new Set(this.archive.items.map((a) => a.id));
        this.archive.items.push(...incoming.items.filter((a) => !ids.has(a.id)));
      }
      this.writeDomain('archive', this.archive);
      importedDomains.push('archive');
    }

    return { importedDomains };
  }

  getSnapshot(nowMs = Date.now()): StudentWorkspaceSnapshot {
    this.syncFocusProgress(nowMs);
    const todayYmd = todayLocalYmd(nowMs);
    const monthPrefix = todayYmd.slice(0, 7);
    const weekAgoMs = nowMs - 7 * 86_400_000;
    const startOfDayMs = new Date(`${todayYmd}T00:00:00`).getTime();

    const todayFocusMinutes = this.focus.sessions
      .filter((s) => s.phase === 'FOCUS' && s.completedAtMs >= startOfDayMs)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    const weekFocusMinutes = this.focus.sessions
      .filter((s) => s.phase === 'FOCUS' && s.completedAtMs >= weekAgoMs)
      .reduce((acc, s) => acc + s.durationMinutes, 0);

    const dueCount = this.flashcards.cards.filter((c) => c.dueAtMs <= nowMs).length;
    const overdueCount = this.assignments.assignments.filter(
      (a) => a.status !== 'DONE' && a.dueAtMs !== null && a.dueAtMs < nowMs
    ).length;
    const activeCount = this.assignments.assignments.filter((a) => a.status !== 'DONE').length;

    let monthIncome = 0;
    let monthExpense = 0;
    for (const tx of this.finance.transactions) {
      if (!tx.dateYmd.startsWith(monthPrefix)) continue;
      if (tx.type === 'INCOME') monthIncome += tx.amount;
      else monthExpense += tx.amount;
    }
    const budgetUsedPercent =
      this.finance.monthlyBudget > 0
        ? Math.round((monthExpense / this.finance.monthlyBudget) * 100)
        : 0;

    return {
      schemaVersion: STUDENT_SCHEMA_VERSION,
      planner: this.planner,
      scheduleConflicts: this.detectScheduleConflicts(),
      focus: {
        ...this.focus,
        computedRemainingMs: this.computeFocusRemainingMs(nowMs),
        todayFocusMinutes,
        weekFocusMinutes,
      },
      flashcards: {
        ...this.flashcards,
        dueCount,
      },
      notes: this.notes,
      assignments: {
        ...this.assignments,
        overdueCount,
        activeCount,
      },
      calcHistory: this.calcHistory,
      gpa: {
        ...this.gpa,
        summary: calculateGpaSummary(this.gpa.courses, this.gpa.scale),
      },
      citations: this.citations,
      templates: this.templates,
      finance: {
        ...this.finance,
        monthSummary: {
          ym: monthPrefix,
          income: monthIncome,
          expense: monthExpense,
          balance: monthIncome - monthExpense,
          budgetUsedPercent,
        },
      },
      archive: this.archive,
      waQueue: this.waQueue,
      diagnostics: {
        storageDir: this.studentDir,
        quarantinedFiles: [...this.quarantinedFiles],
        schemaVersion: STUDENT_SCHEMA_VERSION,
      },
    };
  }
}
