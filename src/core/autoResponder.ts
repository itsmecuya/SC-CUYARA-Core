import type {
  AutoResponderRule,
  KeywordMatchMode,
  MediaAttachment,
  WhatsAppAccount,
} from './types';

export interface AutoResponderEvaluation {
  matched: boolean;
  rule: AutoResponderRule | null;
  blockedByCooldown: boolean;
  blockedByGroupPolicy: boolean;
  cooldownRemainingSec: number;
  resolvedReply: string;
  media: MediaAttachment | null;
  reason: string;
}

export function validateAutoResponderInput(input: {
  name: string;
  pattern: string;
  matchMode: KeywordMatchMode;
  replyText: string;
  media?: MediaAttachment | null;
}): string | null {
  if (!input.name.trim()) return 'Nama aturan auto-responder wajib diisi.';
  if (!input.pattern.trim()) return 'Kata kunci atau pola trigger wajib diisi.';
  if (input.pattern.length > 200) return 'Pola trigger maksimal 200 karakter.';
  if (!input.replyText.trim() && !input.media) {
    return 'Teks balasan atau lampiran foto/video wajib diisi.';
  }
  if (input.matchMode === 'REGEX') {
    try {
      new RegExp(input.pattern.trim());
    } catch {
      return 'Pola REGEX tidak valid. Periksa tanda kurung atau karakter khusus.';
    }
  }
  return null;
}

export function createAutoResponderRule(input: {
  name: string;
  accountId: string;
  matchMode: KeywordMatchMode;
  pattern: string;
  caseSensitive?: boolean;
  replyText: string;
  media?: MediaAttachment | null;
  cooldownSeconds?: number;
  ignoreGroups?: boolean;
}): AutoResponderRule {
  const err = validateAutoResponderInput(input);
  if (err) {
    throw new Error(err);
  }
  return {
    id: `ar_${Math.random().toString(36).slice(2, 10)}`,
    name: input.name.trim(),
    accountId: input.accountId || 'ALL',
    matchMode: input.matchMode,
    pattern: input.pattern.trim(),
    caseSensitive: Boolean(input.caseSensitive),
    replyText: input.replyText.trim(),
    media: input.media ?? null,
    cooldownSeconds: Math.max(0, Math.floor(input.cooldownSeconds ?? 15)),
    ignoreGroups: Boolean(input.ignoreGroups),
    enabled: true,
    hitCount: 0,
    lastTriggeredAtMs: null,
  };
}

function matchesRulePattern(rule: AutoResponderRule, text: string): boolean {
  const haystack = rule.caseSensitive ? text.trim() : text.trim().toLowerCase();
  const needle = rule.caseSensitive ? rule.pattern.trim() : rule.pattern.trim().toLowerCase();
  if (!needle) return false;

  switch (rule.matchMode) {
    case 'EXACT':
      return haystack === needle;
    case 'STARTS_WITH':
      return haystack.startsWith(needle);
    case 'CONTAINS':
      return haystack.includes(needle);
    case 'REGEX': {
      try {
        const flags = rule.caseSensitive ? '' : 'i';
        const rx = new RegExp(rule.pattern.trim(), flags);
        return rx.test(text);
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

export function resolveAutoResponderReply(
  template: string,
  context: { senderJid: string; accountLabel: string; nowMs: number }
): string {
  const senderShort = context.senderJid.split('@')[0] || context.senderJid;
  const date = new Date(context.nowMs);
  const jam = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(
    2,
    '0'
  )}`;
  return template
    .replace(/\{pengirim\}/gi, senderShort)
    .replace(/\{akun\}/gi, context.accountLabel)
    .replace(/\{jam\}/gi, jam);
}

export function evaluateAutoResponderMatch(input: {
  rules: AutoResponderRule[];
  account: WhatsAppAccount | null;
  accountId: string;
  senderJid: string;
  incomingText: string;
  nowMs?: number;
  cooldownTracker?: Map<string, number>;
}): AutoResponderEvaluation {
  const nowMs = input.nowMs ?? Date.now();
  const isGroup = input.senderJid.trim().endsWith('@g.us');
  const accountLabel = input.account?.label ?? input.accountId;

  for (const rule of input.rules) {
    if (!rule.enabled) continue;
    if (rule.accountId !== 'ALL' && rule.accountId !== input.accountId) continue;
    if (!matchesRulePattern(rule, input.incomingText)) continue;

    if (rule.ignoreGroups && isGroup) {
      return {
        matched: false,
        rule,
        blockedByCooldown: false,
        blockedByGroupPolicy: true,
        cooldownRemainingSec: 0,
        resolvedReply: '',
        media: null,
        reason: `Cocok dengan "${rule.name}", tetapi diabaikan karena pengirim adalah grup (@g.us).`,
      };
    }

    const trackerKey = `${rule.id}:${input.accountId}:${input.senderJid.trim()}`;
    const cooldownMs = Math.max(0, rule.cooldownSeconds) * 1000;
    const lastHit = input.cooldownTracker?.get(trackerKey);

    if (cooldownMs > 0 && lastHit !== undefined && nowMs - lastHit < cooldownMs) {
      const remainingSec = Math.ceil((cooldownMs - (nowMs - lastHit)) / 1000);
      return {
        matched: false,
        rule,
        blockedByCooldown: true,
        blockedByGroupPolicy: false,
        cooldownRemainingSec: remainingSec,
        resolvedReply: '',
        media: null,
        reason: `Anti-loop cooldown aktif untuk "${rule.name}" (${remainingSec}s tersisa).`,
      };
    }

    input.cooldownTracker?.set(trackerKey, nowMs);
    const resolvedReply = resolveAutoResponderReply(rule.replyText, {
      senderJid: input.senderJid.trim(),
      accountLabel,
      nowMs,
    });

    return {
      matched: true,
      rule,
      blockedByCooldown: false,
      blockedByGroupPolicy: false,
      cooldownRemainingSec: 0,
      resolvedReply,
      media: rule.media ?? null,
      reason: `Cocok aturan "${rule.name}" (${rule.matchMode})${
        rule.media ? ` + lampiran ${rule.media.kind}` : ''
      }.`,
    };
  }

  return {
    matched: false,
    rule: null,
    blockedByCooldown: false,
    blockedByGroupPolicy: false,
    cooldownRemainingSec: 0,
    resolvedReply: '',
    media: null,
    reason: 'Tidak ada aturan auto-responder yang cocok dengan pesan masuk.',
  };
}
