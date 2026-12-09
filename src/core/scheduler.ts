import type {
  MediaAttachment,
  ScheduledTask,
  TaskExecutionRecord,
  WhatsAppAccount,
} from './types';

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function resolveSchedulerTemplate(
  template: string,
  context: { accountLabel: string; nowMs?: number }
): string {
  const date = new Date(context.nowMs ?? Date.now());
  const tanggal = `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
  const hari = INDONESIAN_DAYS[date.getDay()] ?? 'Senin';
  const jam = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

  return template
    .replace(/\{tanggal\}/gi, tanggal)
    .replace(/\{hari\}/gi, hari)
    .replace(/\{jam\}/gi, jam)
    .replace(/\{akun\}/gi, context.accountLabel);
}

function parseMinutesOfDay(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isWithinQuietHours(
  nowMs: number,
  startHHMM: string,
  endHHMM: string
): boolean {
  const startMin = parseMinutesOfDay(startHHMM);
  const endMin = parseMinutesOfDay(endHHMM);
  if (startMin === null || endMin === null || startMin === endMin) {
    return false;
  }

  const now = new Date(nowMs);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  // Overnight quiet window (e.g. 22:00 - 06:00)
  return nowMin >= startMin || nowMin < endMin;
}

export function createScheduledTask(input: {
  title: string;
  accountId: string;
  targetJid: string;
  messagePayload: string;
  media?: MediaAttachment | null;
  intervalMinutes: number;
  quietHoursEnabled?: boolean;
  quietStart?: string;
  quietEnd?: string;
}): ScheduledTask {
  const title = input.title.trim();
  const targetJid = input.targetJid.trim();
  if (!title) throw new Error('Task title is required.');
  if (!input.accountId) throw new Error('Executing account must be selected.');
  if (!targetJid) throw new Error('Target chat JID is required.');
  if (!Number.isFinite(input.intervalMinutes) || input.intervalMinutes < 1) {
    throw new Error('Interval must be at least 1 minute.');
  }

  return {
    id: `task_${Math.random().toString(36).slice(2, 10)}`,
    title,
    accountId: input.accountId,
    targetJid,
    messagePayload: input.messagePayload,
    media: input.media ?? null,
    intervalMinutes: Math.floor(input.intervalMinutes),
    enabled: true,
    quietHoursEnabled: Boolean(input.quietHoursEnabled),
    quietStart: input.quietStart ?? '22:00',
    quietEnd: input.quietEnd ?? '06:00',
    lastExecutedAtMs: null,
    lastResultNote: null,
    history: [],
  };
}

function appendHistory(
  task: ScheduledTask,
  record: Omit<TaskExecutionRecord, 'id'>
): TaskExecutionRecord[] {
  const entry: TaskExecutionRecord = {
    ...record,
    id: `hist_${record.timestampMs}_${Math.random().toString(36).slice(2, 6)}`,
  };
  return [entry, ...(task.history ?? [])].slice(0, 15);
}

export function evaluateTaskExecution(
  task: ScheduledTask,
  accounts: WhatsAppAccount[],
  nowMs = Date.now()
): { executed: boolean; updatedTask: ScheduledTask } {
  const executingAccount = accounts.find((a) => a.id === task.accountId);
  if (!executingAccount) {
    const note = `Failed: bound account ${task.accountId} no longer exists.`;
    return {
      executed: false,
      updatedTask: {
        ...task,
        lastExecutedAtMs: nowMs,
        lastResultNote: note,
        history: appendHistory(task, { timestampMs: nowMs, status: 'FAILED', note }),
      },
    };
  }

  const resolvedPayload = resolveSchedulerTemplate(task.messagePayload, {
    accountLabel: executingAccount.label,
    nowMs,
  });

  if (task.quietHoursEnabled && isWithinQuietHours(nowMs, task.quietStart, task.quietEnd)) {
    const note = `Skipped: within quiet hours (${task.quietStart}-${task.quietEnd}).`;
    return {
      executed: false,
      updatedTask: {
        ...task,
        lastExecutedAtMs: nowMs,
        lastResultNote: note,
        history: appendHistory(task, {
          timestampMs: nowMs,
          status: 'SKIPPED',
          note,
          resolvedPayload,
        }),
      },
    };
  }

  if (
    executingAccount.state === 'STOPPED' ||
    executingAccount.state === 'QR_REQUIRED' ||
    executingAccount.state === 'LOGGED_OUT'
  ) {
    const note = `Skipped: ${executingAccount.label} is ${executingAccount.state}.`;
    return {
      executed: false,
      updatedTask: {
        ...task,
        lastExecutedAtMs: nowMs,
        lastResultNote: note,
        history: appendHistory(task, {
          timestampMs: nowMs,
          status: 'SKIPPED',
          note,
          resolvedPayload,
        }),
      },
    };
  }

  if (executingAccount.isPendingV2Source) {
    const note = `Routed to ${executingAccount.label} (dry-run only: V2 source pending).`;
    return {
      executed: false,
      updatedTask: {
        ...task,
        lastExecutedAtMs: nowMs,
        lastResultNote: note,
        history: appendHistory(task, {
          timestampMs: nowMs,
          status: 'DRY_RUN',
          note,
          resolvedPayload,
        }),
      },
    };
  }

  const note = `Dispatched on ${executingAccount.label} (${executingAccount.id}).`;
  return {
    executed: true,
    updatedTask: {
      ...task,
      lastExecutedAtMs: nowMs,
      lastResultNote: note,
      history: appendHistory(task, {
        timestampMs: nowMs,
        status: 'EXECUTED',
        note,
        resolvedPayload,
      }),
    },
  };
}
