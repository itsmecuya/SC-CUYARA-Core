import { sanitizeLogMessage } from './runtimeManager';
import type {
  AutoResponderRule,
  BroadcastTemplate,
  MediaAttachment,
  MediaKind,
  MediaSourceCategory,
  ProcessedMediaItem,
  ScheduledTask,
  WhatsAppAccount,
} from './types';

export function createProcessedMediaItem(input: {
  media: MediaAttachment;
  source: MediaSourceCategory;
  sourceLabel: string;
  accountId: string;
  targetJid?: string;
  caption?: string;
  processedAtMs?: number;
  id?: string;
}): ProcessedMediaItem {
  return {
    id: input.id ?? `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    media: input.media,
    source: input.source,
    sourceLabel: input.sourceLabel.trim() || 'Media Item',
    accountId: input.accountId || 'ALL',
    targetJid: (input.targetJid ?? '').trim(),
    caption: (input.caption ?? input.media.caption ?? '').trim(),
    processedAtMs: input.processedAtMs ?? Date.now(),
  };
}

export function collectMediaGalleryItems(input: {
  processedMedia: ProcessedMediaItem[];
  autoResponderRules: AutoResponderRule[];
  broadcastTemplates: BroadcastTemplate[];
  tasks: ScheduledTask[];
}): ProcessedMediaItem[] {
  const bySignature = new Map<string, ProcessedMediaItem>();

  // 1. Add explicit processed media events (newest first)
  for (const item of input.processedMedia) {
    bySignature.set(item.id, item);
  }

  // 2. Include media currently configured on Auto-Responder, Broadcast Templates, and Scheduler Tasks
  for (const rule of input.autoResponderRules) {
    if (!rule.media) continue;
    const derivedId = `cfg_ar_${rule.id}`;
    const alreadyLogged = input.processedMedia.some(
      (p) =>
        p.source === 'AUTO_RESPONDER' &&
        p.media.fileName === rule.media?.fileName &&
        p.sourceLabel === rule.name
    );
    if (!alreadyLogged && !bySignature.has(derivedId)) {
      bySignature.set(derivedId, {
        id: derivedId,
        media: rule.media,
        source: 'AUTO_RESPONDER',
        sourceLabel: rule.name,
        accountId: rule.accountId,
        targetJid: '',
        caption: rule.replyText,
        processedAtMs: rule.lastTriggeredAtMs ?? 0,
      });
    }
  }

  for (const tpl of input.broadcastTemplates) {
    if (!tpl.media) continue;
    const derivedId = `cfg_bc_${tpl.id}`;
    const alreadyLogged = input.processedMedia.some(
      (p) =>
        p.source === 'BROADCAST' &&
        p.media.fileName === tpl.media?.fileName &&
        p.sourceLabel === tpl.name
    );
    if (!alreadyLogged && !bySignature.has(derivedId)) {
      bySignature.set(derivedId, {
        id: derivedId,
        media: tpl.media,
        source: 'BROADCAST',
        sourceLabel: tpl.name,
        accountId: 'ALL',
        targetJid: '',
        caption: tpl.messageText,
        processedAtMs: tpl.createdAtMs,
      });
    }
  }

  for (const task of input.tasks) {
    if (!task.media) continue;
    const derivedId = `cfg_task_${task.id}`;
    const alreadyLogged = input.processedMedia.some(
      (p) =>
        p.source === 'SCHEDULER' &&
        p.media.fileName === task.media?.fileName &&
        p.sourceLabel === task.title
    );
    if (!alreadyLogged && !bySignature.has(derivedId)) {
      bySignature.set(derivedId, {
        id: derivedId,
        media: task.media,
        source: 'SCHEDULER',
        sourceLabel: task.title,
        accountId: task.accountId,
        targetJid: task.targetJid,
        caption: task.messagePayload,
        processedAtMs: task.lastExecutedAtMs ?? 0,
      });
    }
  }

  return Array.from(bySignature.values()).sort((a, b) => b.processedAtMs - a.processedAtMs);
}

export function filterMediaGalleryItems(
  items: ProcessedMediaItem[],
  filters: {
    kind: 'ALL' | MediaKind;
    source: 'ALL' | MediaSourceCategory;
    query: string;
  }
): ProcessedMediaItem[] {
  const q = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.kind !== 'ALL' && item.media.kind !== filters.kind) {
      return false;
    }
    if (filters.source !== 'ALL' && item.source !== filters.source) {
      return false;
    }
    if (!q) return true;
    return (
      item.media.fileName.toLowerCase().includes(q) ||
      item.sourceLabel.toLowerCase().includes(q) ||
      item.caption.toLowerCase().includes(q) ||
      item.targetJid.toLowerCase().includes(q)
    );
  });
}

export function prepareMediaResend(input: {
  item: ProcessedMediaItem;
  account: WhatsAppAccount | null;
  targetJid: string;
  caption?: string;
  nowMs?: number;
}): {
  newEntry: ProcessedMediaItem;
  dryRun: boolean;
  logSeverity: 'INFO' | 'WARN';
  logMessage: string;
} {
  const cleanJid = input.targetJid.trim();
  if (!cleanJid) {
    throw new Error('Target Chat / Group JID is required to resend media.');
  }
  const normalizedJid = cleanJid.includes('@')
    ? cleanJid
    : `${cleanJid.replace(/\D/g, '')}@s.whatsapp.net`;

  if (!normalizedJid || normalizedJid === '@s.whatsapp.net') {
    throw new Error('Enter a valid WhatsApp phone number or JID (e.g. 62812...@s.whatsapp.net).');
  }

  const nowMs = input.nowMs ?? Date.now();
  const accountLabel = input.account?.label ?? (input.account?.id || 'Unbound');
  const accountId = input.account?.id ?? input.item.accountId;
  const dryRun = input.account ? input.account.isPendingV2Source : true;
  const finalCaption = (input.caption ?? input.item.caption).trim();

  const newEntry = createProcessedMediaItem({
    media: input.item.media,
    source: 'RESEND',
    sourceLabel: `Resent: ${input.item.media.fileName}`,
    accountId,
    targetJid: normalizedJid,
    caption: finalCaption,
    processedAtMs: nowMs,
  });

  const rawLog = dryRun
    ? `[TEST DOUBLE] Queued ${input.item.media.kind} resend ("${input.item.media.fileName}") to ${normalizedJid} via ${accountLabel} (V2 source pending).`
    : `Resent ${input.item.media.kind} ("${input.item.media.fileName}") to ${normalizedJid} via ${accountLabel}.`;

  return {
    newEntry,
    dryRun,
    logSeverity: dryRun ? 'WARN' : 'INFO',
    logMessage: sanitizeLogMessage(rawLog),
  };
}
