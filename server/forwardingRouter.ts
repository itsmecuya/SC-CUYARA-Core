import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import { isGroupTransportJid, parseGroupIdentity, resolveBaileysTargetJid } from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { resolveOwnerPrivateChatJid } from './messageMonitor.ts';
import type {
  ForwardTargetMode,
  ForwardingDeliveryLog,
  ForwardingRule,
  ForwardingSnapshot,
} from './types.ts';

interface PersistedForwardingState {
  rules: ForwardingRule[];
  history: ForwardingDeliveryLog[];
}

export class ForwardingRouter {
  private readonly filePath: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private rules: ForwardingRule[] = [];
  private history: ForwardingDeliveryLog[] = [];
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
        normalized.push({ ...r, targetJid: '' });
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
      normalized.push({
        ...r,
        mode: nextMode,
        targetJid: nextTarget,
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
      if (migrated.changed) {
        this.saveToDisk();
      }
    } catch {
      this.rules = [];
      this.history = [];
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: PersistedForwardingState = {
      rules: this.rules,
      history: this.history.slice(0, 150),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): ForwardingSnapshot {
    const cfg = this.configManager.get();
    return {
      defaultMode: cfg.forwardTargetMode ?? 'OWNER',
      defaultTargetJid: cfg.forwardTargetJid ?? '',
      rules: this.rules.map((r) => ({ ...r })),
      history: this.history.map((h) => ({ ...h })),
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

    const rule: ForwardingRule = {
      id: input.id || `fwd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      scope: input.scope,
      key: cleanKey,
      mode: normalizedMode,
      targetJid: normalizedTarget,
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

  resolveDestination(
    sock: WASocket | null | undefined,
    ctx: { pluginId?: string; contactDigits?: string; category?: string; fallbackCategory?: string }
  ): { mode: ForwardTargetMode; jid: string | null; matchedRuleId?: string } {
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

    const matched = contactMatch ?? pluginMatch ?? categoryMatch ?? fallbackCategoryMatch;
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

  checkAndMarkDedup(dedupKey: string): boolean {
    if (!dedupKey) return true;
    if (this.dedupKeys.has(dedupKey)) return false;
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
    this.history = [item, ...this.history].slice(0, 150);
    this.saveToDisk();
  }
}
