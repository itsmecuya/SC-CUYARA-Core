import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import { isGroupTransportJid, parseGroupIdentity, resolveBaileysTargetJid } from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { resolveOwnerPrivateChatJid } from './messageMonitor.ts';
import type {
  ForwardTargetEndpoint,
  ForwardTargetMode,
  ForwardingDeliveryLog,
  ForwardingRule,
  ForwardingSnapshot,
} from './types.ts';

interface PersistedForwardingState {
  rules: ForwardingRule[];
  history: ForwardingDeliveryLog[];
  deliveredCount?: number;
  failedCount?: number;
  dedupSuppressedCount?: number;
}

export class ForwardingRouter {
  private readonly filePath: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private rules: ForwardingRule[] = [];
  private history: ForwardingDeliveryLog[] = [];
  private deliveredCount = 0;
  private failedCount = 0;
  private dedupSuppressedCount = 0;
  private readonly dedupKeys = new Set<string>();

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'forwarding.json');
    this.configManager = configManager;
    this.logger = logger;
    this.loadFromDisk();
  }

  private normalizeExtraTargets(
    rawTargets: ForwardTargetEndpoint[] | undefined,
    primaryMode: ForwardTargetMode,
    primaryTargetJid: string
  ): { targets: ForwardTargetEndpoint[]; changed: boolean } {
    if (!Array.isArray(rawTargets) || rawTargets.length === 0) {
      return { targets: [], changed: false };
    }
    let changed = false;
    const seen = new Set<string>([`${primaryMode}:${primaryTargetJid}`]);
    const out: ForwardTargetEndpoint[] = [];
    for (const item of rawTargets.slice(0, 6)) {
      if (!item || typeof item !== 'object') {
        changed = true;
        continue;
      }
      if (item.mode === 'OWNER') {
        const key = 'OWNER:';
        if (seen.has(key)) {
          changed = true;
          continue;
        }
        seen.add(key);
        out.push({
          mode: 'OWNER',
          targetJid: '',
          ...(typeof item.label === 'string' && item.label.trim() ? { label: item.label.trim() } : {}),
        });
        continue;
      }
      const resolved = resolveBaileysTargetJid(String(item.targetJid ?? ''));
      if (!resolved) {
        changed = true;
        continue;
      }
      const nextMode: ForwardTargetMode = isGroupTransportJid(resolved) ? 'GROUP' : 'NUMBER';
      const key = `${nextMode}:${resolved}`;
      if (seen.has(key)) {
        changed = true;
        continue;
      }
      if (nextMode !== item.mode || resolved !== item.targetJid) {
        changed = true;
      }
      seen.add(key);
      out.push({
        mode: nextMode,
        targetJid: resolved,
        ...(typeof item.label === 'string' && item.label.trim() ? { label: item.label.trim() } : {}),
      });
    }
    return { targets: out, changed };
  }

  private normalizePersistedRules(rawRules: ForwardingRule[]): { rules: ForwardingRule[]; changed: boolean } {
    let changed = false;
    const seenIds = new Set<string>();
    const normalized: ForwardingRule[] = [];
    for (const r of rawRules) {
      if (!r || typeof r.id !== 'string' || seenIds.has(r.id)) {
        changed = true;
        continue;
      }
      seenIds.add(r.id);
      if (r.mode === 'OWNER') {
        if (r.targetJid !== '') changed = true;
        const extra = this.normalizeExtraTargets(r.extraTargets, 'OWNER', '');
        if (extra.changed) changed = true;
        normalized.push({
          ...r,
          targetJid: '',
          ...(extra.targets.length > 0 ? { extraTargets: extra.targets } : { extraTargets: undefined }),
        });
        continue;
      }
      const nextTarget = resolveBaileysTargetJid(r.targetJid);
      if (!nextTarget) {
        changed = true;
        normalized.push({ ...r, enabled: false });
        continue;
      }
      const nextMode: ForwardTargetMode = isGroupTransportJid(nextTarget) ? 'GROUP' : 'NUMBER';
      if (nextTarget !== r.targetJid || nextMode !== r.mode) {
        changed = true;
      }
      const extra = this.normalizeExtraTargets(r.extraTargets, nextMode, nextTarget);
      if (extra.changed) changed = true;
      normalized.push({
        ...r,
        mode: nextMode,
        targetJid: nextTarget,
        ...(extra.targets.length > 0 ? { extraTargets: extra.targets } : { extraTargets: undefined }),
      });
    }
    return { rules: normalized, changed };
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedForwardingState>;
      const rawRules = Array.isArray(parsed.rules) ? parsed.rules : [];
      const migrated = this.normalizePersistedRules(rawRules);
      this.rules = migrated.rules;
      this.history = Array.isArray(parsed.history) ? parsed.history.slice(0, 150) : [];
      this.deliveredCount =
        typeof parsed.deliveredCount === 'number'
          ? parsed.deliveredCount
          : this.history.filter((h) => h.status === 'DELIVERED').length;
      this.failedCount =
        typeof parsed.failedCount === 'number'
          ? parsed.failedCount
          : this.history.filter((h) => h.status === 'FAILED').length;
      this.dedupSuppressedCount =
        typeof parsed.dedupSuppressedCount === 'number'
          ? parsed.dedupSuppressedCount
          : this.history.filter((h) => h.status === 'DEDUP_SKIPPED').length;
      if (migrated.changed) {
        this.saveToDisk();
      }
    } catch {
      this.rules = [];
      this.history = [];
      this.deliveredCount = 0;
      this.failedCount = 0;
      this.dedupSuppressedCount = 0;
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: PersistedForwardingState = {
      rules: this.rules,
      history: this.history.slice(0, 150),
      deliveredCount: this.deliveredCount,
      failedCount: this.failedCount,
      dedupSuppressedCount: this.dedupSuppressedCount,
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): ForwardingSnapshot {
    const cfg = this.configManager.get();
    return {
      defaultMode: cfg.forwardTargetMode ?? 'OWNER',
      defaultTargetJid: cfg.forwardTargetJid ?? '',
      rules: this.rules.map((r) => ({
        ...r,
        ...(r.extraTargets ? { extraTargets: r.extraTargets.map((t) => ({ ...t })) } : {}),
      })),
      history: this.history.map((h) => ({ ...h })),
      deliveredCount: this.deliveredCount,
      failedCount: this.failedCount,
      dedupSuppressedCount: this.dedupSuppressedCount,
    };
  }

  setDefaultTarget(mode: ForwardTargetMode, rawTarget?: string): ForwardingSnapshot {
    if (mode === 'OWNER') {
      this.configManager.update({ forwardTargetMode: 'OWNER', forwardTargetJid: '' });
    } else {
      if (mode === 'GROUP' && !parseGroupIdentity(rawTarget ?? '')) {
        throw new Error('ID grup tidak valid. Pilih grup yang terhubung atau masukkan ID grup / JID @g.us yang valid.');
      }
      const sanitized = sanitizeForwardTargetJid(rawTarget ?? '');
      if (!sanitized) {
        throw new Error('Target penerusan tidak valid. Masukkan nomor WA atau ID grup yang valid.');
      }
      const resolvedMode: ForwardTargetMode = isGroupTransportJid(sanitized) ? 'GROUP' : 'NUMBER';
      this.configManager.update({ forwardTargetMode: resolvedMode, forwardTargetJid: sanitized });
    }
    this.logger.push('INFO', 'SYSTEM', `Default Forwarding Router diperbarui (${this.configManager.get().forwardTargetMode}).`);
    return this.getSnapshot();
  }

  upsertRule(input: {
    id?: string;
    scope: 'PLUGIN' | 'CONTACT' | 'CATEGORY';
    key: string;
    mode: ForwardTargetMode;
    targetJid: string;
    extraTargets?: ForwardTargetEndpoint[];
    enabled?: boolean;
  }): ForwardingSnapshot {
    const cleanKey = String(input.key ?? '').trim();
    if (!cleanKey) throw new Error('Key rule forwarding wajib diisi.');

    let normalizedTarget = '';
    let normalizedMode: ForwardTargetMode = input.mode;
    if (normalizedMode !== 'OWNER') {
      if (normalizedMode === 'GROUP' && !parseGroupIdentity(input.targetJid)) {
        throw new Error('ID grup rule forwarding tidak valid.');
      }
      normalizedTarget = sanitizeForwardTargetJid(input.targetJid);
      if (!normalizedTarget) {
        throw new Error('Target JID rule forwarding tidak valid.');
      }
      normalizedMode = isGroupTransportJid(normalizedTarget) ? 'GROUP' : 'NUMBER';
    }

    const extra = this.normalizeExtraTargets(input.extraTargets, normalizedMode, normalizedTarget);

    const rule: ForwardingRule = {
      id: input.id || `fwd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      scope: input.scope,
      key: cleanKey,
      mode: normalizedMode,
      targetJid: normalizedTarget,
      ...(extra.targets.length > 0 ? { extraTargets: extra.targets } : {}),
      enabled: input.enabled !== false,
      updatedAtMs: Date.now(),
    };
    this.rules = [rule, ...this.rules.filter((r) => r.id !== rule.id)];
    this.saveToDisk();
    return this.getSnapshot();
  }

  deleteRule(id: string): ForwardingSnapshot {
    this.rules = this.rules.filter((r) => r.id !== id);
    this.saveToDisk();
    return this.getSnapshot();
  }

  replaceRules(
    rules: ForwardingRule[],
    defaultTarget?: { defaultMode?: ForwardTargetMode; defaultTargetJid?: string }
  ): ForwardingSnapshot {
    if (defaultTarget?.defaultMode) {
      if (defaultTarget.defaultMode === 'OWNER') {
        this.configManager.update({ forwardTargetMode: 'OWNER', forwardTargetJid: '' });
      } else if (defaultTarget.defaultTargetJid) {
        this.setDefaultTarget(defaultTarget.defaultMode, defaultTarget.defaultTargetJid);
      }
    }
    const normalized = this.normalizePersistedRules(Array.isArray(rules) ? rules : []);
    this.rules = normalized.rules;
    this.saveToDisk();
    return this.getSnapshot();
  }

  private findMatchedRule(ctx: {
    pluginId?: string;
    contactDigits?: string;
    category?: string;
    fallbackCategory?: string;
  }): ForwardingRule | undefined {
    const contactMatch = ctx.contactDigits
      ? this.rules.find(
          (r) => r.enabled && r.scope === 'CONTACT' && r.key.replace(/\D/g, '') === ctx.contactDigits
        )
      : undefined;
    const pluginMatch = ctx.pluginId
      ? this.rules.find((r) => r.enabled && r.scope === 'PLUGIN' && r.key === ctx.pluginId)
      : undefined;
    const categoryMatch = ctx.category
      ? this.rules.find((r) => r.enabled && r.scope === 'CATEGORY' && r.key === ctx.category)
      : undefined;
    const fallbackCategoryMatch =
      !categoryMatch && ctx.fallbackCategory
        ? this.rules.find(
            (r) => r.enabled && r.scope === 'CATEGORY' && r.key === ctx.fallbackCategory
          )
        : undefined;
    return contactMatch ?? pluginMatch ?? categoryMatch ?? fallbackCategoryMatch;
  }

  resolveDestination(
    sock: WASocket | null | undefined,
    ctx: { pluginId?: string; contactDigits?: string; category?: string; fallbackCategory?: string }
  ): { mode: ForwardTargetMode; jid: string | null; matchedRuleId?: string } {
    const matched = this.findMatchedRule(ctx);
    if (matched) {
      if (matched.mode === 'OWNER') {
        return {
          mode: 'OWNER',
          jid: resolveOwnerPrivateChatJid(sock),
          matchedRuleId: matched.id,
        };
      }
      const boundaryTarget = resolveBaileysTargetJid(matched.targetJid);
      return {
        mode: matched.mode,
        jid: boundaryTarget || resolveOwnerPrivateChatJid(sock),
        matchedRuleId: matched.id,
      };
    }

    const cfg = this.configManager.get();
    const defaultBoundaryTarget = resolveBaileysTargetJid(cfg.forwardTargetJid);
    if (cfg.forwardTargetMode !== 'OWNER' && defaultBoundaryTarget) {
      return {
        mode: isGroupTransportJid(defaultBoundaryTarget) ? 'GROUP' : cfg.forwardTargetMode,
        jid: defaultBoundaryTarget,
      };
    }
    return { mode: 'OWNER', jid: resolveOwnerPrivateChatJid(sock) };
  }

  resolveDestinations(
    sock: WASocket | null | undefined,
    ctx: { pluginId?: string; contactDigits?: string; category?: string; fallbackCategory?: string }
  ): Array<{ mode: ForwardTargetMode; jid: string; matchedRuleId?: string }> {
    const matched = this.findMatchedRule(ctx);
    const primary = this.resolveDestination(sock, ctx);
    const out: Array<{ mode: ForwardTargetMode; jid: string; matchedRuleId?: string }> = [];
    const seen = new Set<string>();

    if (primary.jid && primary.jid !== 'status@broadcast') {
      seen.add(primary.jid);
      out.push({
        mode: primary.mode,
        jid: primary.jid,
        ...(primary.matchedRuleId ? { matchedRuleId: primary.matchedRuleId } : {}),
      });
    }

    if (matched?.extraTargets && matched.extraTargets.length > 0) {
      for (const extra of matched.extraTargets) {
        const jid =
          extra.mode === 'OWNER'
            ? resolveOwnerPrivateChatJid(sock)
            : resolveBaileysTargetJid(extra.targetJid);
        if (!jid || jid === 'status@broadcast' || seen.has(jid)) continue;
        seen.add(jid);
        out.push({
          mode: extra.mode,
          jid,
          matchedRuleId: matched.id,
        });
      }
    }
    return out;
  }

  checkAndMarkDedup(dedupKey: string): boolean {
    if (!dedupKey) return true;
    if (this.dedupKeys.has(dedupKey)) {
      this.dedupSuppressedCount += 1;
      return false;
    }
    this.dedupKeys.add(dedupKey);
    if (this.dedupKeys.size > 2000) {
      const oldest = this.dedupKeys.values().next().value;
      if (oldest) this.dedupKeys.delete(oldest);
    }
    return true;
  }

  recordDelivery(entry: Omit<ForwardingDeliveryLog, 'id' | 'timestampMs'>): void {
    const item: ForwardingDeliveryLog = {
      id: `fd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestampMs: Date.now(),
      ...entry,
    };
    if (entry.status === 'DELIVERED') this.deliveredCount += 1;
    else if (entry.status === 'FAILED') this.failedCount += 1;
    else if (entry.status === 'DEDUP_SKIPPED') this.dedupSuppressedCount += 1;
    this.history = [item, ...this.history].slice(0, 150);
    this.saveToDisk();
  }
}
