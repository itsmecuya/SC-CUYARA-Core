import { isWithinQuietHours, resolveSchedulerTemplate } from './scheduler';
import type {
  AntiBanThrottleConfig,
  BroadcastTemplate,
  MediaAttachment,
  WhatsAppAccount,
} from './types';

export const DEFAULT_ANTI_BAN_THROTTLE: AntiBanThrottleConfig = {
  minDelaySec: 4,
  maxDelaySec: 9,
  maxMessagesPerMinute: 10,
  rotateAccounts: true,
  pauseOnQuietHours: true,
};

export interface BroadcastBatchPlanItem {
  index: number;
  recipientJid: string;
  assignedAccountId: string;
  assignedAccountLabel: string;
  delayBeforeSendSec: number;
  cumulativeEtaSec: number;
  resolvedMessage: string;
  media: MediaAttachment | null;
  status: 'QUEUED' | 'DISPATCHED' | 'DRY_RUN' | 'SKIPPED';
  note: string;
}

export interface BroadcastPlanResult {
  items: BroadcastBatchPlanItem[];
  estimatedTotalSec: number;
  warnings: string[];
}

export function normalizeRecipientJidList(rawInput: string): string[] {
  const tokens = rawInput
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    let normalized = token;
    if (!token.includes('@')) {
      const digits = token.replace(/\D/g, '');
      if (digits.length < 7) continue;
      normalized = `${digits}@s.whatsapp.net`;
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      unique.push(normalized);
    }
  }
  return unique;
}

export function calculateJitterDelaySec(
  minDelaySec: number,
  maxDelaySec: number,
  randomValue = Math.random()
): number {
  const safeMin = Math.max(1, Math.floor(minDelaySec));
  const safeMax = Math.max(safeMin, Math.floor(maxDelaySec));
  const clampedRand = Math.min(0.999999, Math.max(0, randomValue));
  return safeMin + Math.floor(clampedRand * (safeMax - safeMin + 1));
}

export function buildBroadcastQueuePlan(input: {
  recipients: string[];
  messageTemplate: string;
  media?: MediaAttachment | null;
  accounts: WhatsAppAccount[];
  primaryAccountId: string;
  throttle: AntiBanThrottleConfig;
  quietHours?: { enabled: boolean; start: string; end: string };
  nowMs?: number;
  randomFn?: () => number;
}): BroadcastPlanResult {
  const nowMs = input.nowMs ?? Date.now();
  const randFn = input.randomFn ?? (() => Math.random());
  const warnings: string[] = [];

  if (input.recipients.length === 0) {
    return { items: [], estimatedTotalSec: 0, warnings: ['Daftar penerima masih kosong.'] };
  }

  const eligibleAccounts = input.throttle.rotateAccounts
    ? input.accounts.filter((a) => a.state !== 'LOGGED_OUT' && a.state !== 'QR_REQUIRED')
    : input.accounts.filter((a) => a.id === input.primaryAccountId);

  const fallbackPrimary =
    input.accounts.find((a) => a.id === input.primaryAccountId) ?? input.accounts[0] ?? null;

  const pool =
    eligibleAccounts.length > 0
      ? eligibleAccounts
      : fallbackPrimary
      ? [fallbackPrimary]
      : [];

  if (pool.length === 0) {
    return {
      items: [],
      estimatedTotalSec: 0,
      warnings: ['Tidak ada akun WhatsApp yang tersedia untuk mengirim broadcast.'],
    };
  }

  const inQuietHours =
    input.throttle.pauseOnQuietHours &&
    Boolean(input.quietHours?.enabled) &&
    isWithinQuietHours(
      nowMs,
      input.quietHours?.start ?? '22:00',
      input.quietHours?.end ?? '06:00'
    );

  if (inQuietHours) {
    warnings.push(
      `Sedang berada di Quiet Hours (${input.quietHours?.start}-${input.quietHours?.end}): seluruh antrean ditunda.`
    );
  }

  const maxPerMin = Math.max(1, Math.floor(input.throttle.maxMessagesPerMinute));
  if (input.throttle.minDelaySec < 3) {
    warnings.push(
      'Jeda minimum < 3 detik berisiko memicu rate-limit WhatsApp; disarankan minimal 3–8 detik.'
    );
  }

  const items: BroadcastBatchPlanItem[] = [];
  let cumulativeEtaSec = 0;

  input.recipients.forEach((recipientJid, index) => {
    const account = pool[index % pool.length];
    let delaySec =
      index === 0
        ? 0
        : calculateJitterDelaySec(
            input.throttle.minDelaySec,
            input.throttle.maxDelaySec,
            randFn()
          );

    // Enforce per-minute cap spacing when index crosses maxMessagesPerMinute boundary
    if (index > 0 && index % maxPerMin === 0) {
      delaySec += 15;
    }

    cumulativeEtaSec += delaySec;

    const resolvedMessage = resolveSchedulerTemplate(input.messageTemplate, {
      accountLabel: account.label,
      nowMs: nowMs + cumulativeEtaSec * 1000,
    });

    let status: BroadcastBatchPlanItem['status'] = 'QUEUED';
    let note = `Dijadwalkan via ${account.label}${input.media ? ` + ${input.media.kind}` : ''}`;

    if (inQuietHours) {
      status = 'SKIPPED';
      note = 'Ditunda: Quiet Hours aktif.';
    } else if (
      account.state === 'STOPPED' ||
      account.state === 'LOGGED_OUT' ||
      account.state === 'QR_REQUIRED'
    ) {
      status = 'SKIPPED';
      note = `Dilewati: ${account.label} berstatus ${account.state}.`;
    } else if (account.isPendingV2Source) {
      status = 'DRY_RUN';
      note = `Simulasi antrean via ${account.label} (jeda +${delaySec}s, V2 pending).`;
    } else {
      status = 'DISPATCHED';
      note = `Siap kirim via ${account.label} (jeda +${delaySec}s).`;
    }

    items.push({
      index: index + 1,
      recipientJid,
      assignedAccountId: account.id,
      assignedAccountLabel: account.label,
      delayBeforeSendSec: delaySec,
      cumulativeEtaSec,
      resolvedMessage,
      media: input.media ?? null,
      status,
      note,
    });
  });

  return {
    items,
    estimatedTotalSec: cumulativeEtaSec,
    warnings,
  };
}

export function createBroadcastTemplate(input: {
  name: string;
  messageText: string;
  media?: MediaAttachment | null;
  nowMs?: number;
}): BroadcastTemplate {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Nama template broadcast wajib diisi.');
  }
  if (!input.messageText.trim() && !input.media) {
    throw new Error('Isi pesan atau lampiran foto/video wajib tersedia.');
  }
  return {
    id: `tpl_${Math.random().toString(36).slice(2, 10)}`,
    name: cleanName,
    messageText: input.messageText.trim(),
    media: input.media ?? null,
    createdAtMs: input.nowMs ?? Date.now(),
  };
}
