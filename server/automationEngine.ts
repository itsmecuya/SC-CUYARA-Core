import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import {
  areSameGroupIdentity,
  canonicalizeGroupId,
  parseGroupIdentity,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { resolveForwardDestinationJid } from './messageMonitor.ts';
import type {
  AutomationAction,
  AutomationCondition,
  AutomationExecutionLog,
  AutomationSnapshot,
  AutomationTriggerType,
  AutomationWorkflow,
  BotActivityStats,
} from './types.ts';

export interface AutomationRuntimeContext {
  trigger: AutomationTriggerType;
  senderDigits?: string;
  senderName?: string;
  remoteJid?: string;
  messageText?: string;
  messageType?: string;
  isPriority?: boolean;
  pluginId?: string;
  loopDepth?: number;
}

export interface AutomationEngineCallbacks {
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  isPluginActive: (pluginId: string) => boolean;
  dispatchWebhook?: (eventName: string, payload: Record<string, unknown>, webhookId?: string) => Promise<void>;
}

interface PersistedWorkflows {
  workflows: AutomationWorkflow[];
  logs: AutomationExecutionLog[];
}

const MAX_LOOP_DEPTH = 3;

function renderTemplate(template: string, ctx: AutomationRuntimeContext): string {
  const now = new Date();
  const jam = now.toTimeString().slice(0, 5);
  return template
    .replace(/\{pengirim\}/gi, ctx.senderName || 'Kontak')
    .replace(/\{pesan\}/gi, ctx.messageText || '')
    .replace(/\{jam\}/gi, jam)
    .replace(/\{trigger\}/gi, ctx.trigger);
}

function evaluateCondition(
  cond: AutomationCondition,
  ctx: AutomationRuntimeContext,
  isPluginActive: (id: string) => boolean
): boolean {
  const val = (cond.value || '').trim();
  let actual = '';

  switch (cond.field) {
    case 'sender':
      actual = ctx.senderDigits || '';
      break;
    case 'groupJid': {
      const actualRaw = ctx.remoteJid || '';
      if (cond.operator === 'equals') {
        return areSameGroupIdentity(actualRaw, val);
      }
      if (cond.operator === 'isTrue') {
        return Boolean(canonicalizeGroupId(actualRaw) || actualRaw);
      }
      const parsedVal = parseGroupIdentity(val);
      const parsedActual = parseGroupIdentity(actualRaw);
      if (parsedVal && parsedActual) {
        if (cond.operator === 'contains') {
          return parsedActual.groupId === parsedVal.groupId || parsedActual.groupKey.includes(parsedVal.groupKey);
        }
      }
      actual = parsedActual?.groupKey || actualRaw;
      break;
    }
    case 'messageType':
      actual = ctx.messageType || '';
      break;
    case 'keyword':
      actual = ctx.messageText || '';
      break;
    case 'isPriority':
      return Boolean(ctx.isPriority) === (val.toLowerCase() !== 'false');
    case 'pluginActive':
      return isPluginActive(val);
    case 'timeWindow': {
      const parts = val.split('-').map((s) => s.trim());
      if (parts.length !== 2) return true;
      const toMin = (hhmm: string) => {
        const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
        return m ? Number(m[1]) * 60 + Number(m[2]) : null;
      };
      const start = toMin(parts[0]);
      const end = toMin(parts[1]);
      if (start === null || end === null) return true;
      const now = new Date();
      const cur = now.getHours() * 60 + now.getMinutes();
      return start <= end ? cur >= start && cur <= end : cur >= start || cur <= end;
    }
  }

  const hay = actual.toLowerCase();
  const needle = val.toLowerCase();
  switch (cond.operator) {
    case 'equals':
      return hay === needle;
    case 'contains':
      return Boolean(needle) && hay.includes(needle);
    case 'matches':
      try {
        return new RegExp(val, 'i').test(actual);
      } catch {
        return false;
      }
    case 'isTrue':
      return Boolean(actual) && hay !== 'false';
    default:
      return hay.includes(needle);
  }
}

export class AutomationEngine {
  private readonly filePath: string;
  private readonly outputFilesDir: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: AutomationEngineCallbacks;

  private workflows: AutomationWorkflow[] = [];
  private logs: AutomationExecutionLog[] = [];

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger,
    callbacks: AutomationEngineCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'workflows.json');
    this.outputFilesDir = resolveSafeSubpath(resolvedRoot, 'workflow_files');
    fs.mkdirSync(this.outputFilesDir, { recursive: true });
    this.configManager = configManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedWorkflows>;
      this.workflows = Array.isArray(parsed.workflows) ? parsed.workflows : [];
      this.logs = Array.isArray(parsed.logs) ? parsed.logs.slice(0, 200) : [];
    } catch {
      this.workflows = [];
      this.logs = [];
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ workflows: this.workflows, logs: this.logs.slice(0, 200) }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): AutomationSnapshot {
    return {
      workflows: this.workflows.map((w) => ({
        ...w,
        conditions: w.conditions.map((c) => ({ ...c })),
        actions: w.actions.map((a) => ({ ...a })),
      })),
      logs: this.logs.map((l) => ({ ...l })),
    };
  }

  upsertWorkflow(
    input: Omit<
      AutomationWorkflow,
      'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
    > & { id?: string }
  ): AutomationSnapshot {
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama workflow wajib diisi.');
    if (!Array.isArray(input.actions) || input.actions.length === 0) {
      throw new Error('Workflow harus memiliki minimal 1 action.');
    }
    const existing = input.id ? this.workflows.find((w) => w.id === input.id) : undefined;
    const now = Date.now();
    const wf: AutomationWorkflow = {
      id: existing?.id ?? `wf_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      description: String(input.description ?? '').trim(),
      enabled: input.enabled !== false,
      trigger: input.trigger,
      conditions: Array.isArray(input.conditions) ? input.conditions : [],
      actions: input.actions,
      executionCount: existing?.executionCount ?? 0,
      lastExecutedAtMs: existing?.lastExecutedAtMs ?? null,
      lastError: existing?.lastError ?? null,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    this.workflows = [wf, ...this.workflows.filter((w) => w.id !== wf.id)];
    this.saveToDisk();
    this.logger.push('SUCCESS', 'AUTOMATION', `Workflow "${wf.name}" disimpan (${wf.trigger}).`);
    return this.getSnapshot();
  }

  duplicateWorkflow(id: string): AutomationSnapshot {
    const existing = this.workflows.find((w) => w.id === id);
    if (!existing) throw new Error('Workflow tidak ditemukan.');
    return this.upsertWorkflow({
      name: `${existing.name} (Salinan)`,
      description: existing.description,
      enabled: false,
      trigger: existing.trigger,
      conditions: existing.conditions.map((c) => ({ ...c })),
      actions: existing.actions.map((a) => ({ ...a })),
    });
  }

  deleteWorkflow(id: string): AutomationSnapshot {
    this.workflows = this.workflows.filter((w) => w.id !== id);
    this.saveToDisk();
    return this.getSnapshot();
  }

  replaceWorkflows(workflows: AutomationWorkflow[]): AutomationSnapshot {
    this.workflows = Array.isArray(workflows)
      ? workflows.map((w) => ({
          ...w,
          conditions: Array.isArray(w.conditions) ? w.conditions.map((c) => ({ ...c })) : [],
          actions: Array.isArray(w.actions) ? w.actions.map((a) => ({ ...a })) : [],
        }))
      : [];
    this.saveToDisk();
    return this.getSnapshot();
  }

  private pushLog(entry: Omit<AutomationExecutionLog, 'id' | 'timestampMs'>): void {
    const item: AutomationExecutionLog = {
      id: `al_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestampMs: Date.now(),
      ...entry,
    };
    this.logs = [item, ...this.logs].slice(0, 200);
  }

  async testWorkflowDryRun(
    id: string,
    sampleCtx?: Partial<AutomationRuntimeContext>
  ): Promise<{ matched: boolean; actionPreviews: string[] }> {
    const wf = this.workflows.find((w) => w.id === id);
    if (!wf) throw new Error('Workflow tidak ditemukan.');
    const ctx: AutomationRuntimeContext = {
      trigger: wf.trigger,
      senderDigits: sampleCtx?.senderDigits ?? '6281234567890',
      senderName: sampleCtx?.senderName ?? 'Tester',
      remoteJid: sampleCtx?.remoteJid ?? '6281234567890@s.whatsapp.net',
      messageText: sampleCtx?.messageText ?? 'halo test workflow',
      messageType: sampleCtx?.messageType ?? 'TEXT',
      isPriority: sampleCtx?.isPriority ?? true,
      loopDepth: 0,
    };
    const matched = wf.conditions.every((c) =>
      evaluateCondition(c, ctx, this.callbacks.isPluginActive)
    );
    const previews = wf.actions.map((a) => `${a.type}: ${renderTemplate(a.template || a.target || '-', ctx)}`);
    this.pushLog({
      workflowId: wf.id,
      workflowName: wf.name,
      trigger: wf.trigger,
      status: matched ? 'SUCCESS' : 'SKIPPED',
      detail: matched ? `Dry-run cocok (${previews.length} aksi)` : 'Dry-run tidak memenuhi kondisi.',
    });
    this.saveToDisk();
    return { matched, actionPreviews: previews };
  }

  async handleTrigger(sock: WASocket | null, ctx: AutomationRuntimeContext): Promise<number> {
    const depth = ctx.loopDepth ?? 0;
    if (depth >= MAX_LOOP_DEPTH) {
      this.logger.push('WARN', 'AUTOMATION', `Loop guard memblokir eksekusi workflow pada depth=${depth}.`);
      return 0;
    }

    const matching = this.workflows.filter((w) => w.enabled && w.trigger === ctx.trigger);
    if (matching.length === 0) return 0;

    let executed = 0;
    const cfg = this.configManager.get();

    for (const wf of matching) {
      const condOk = wf.conditions.every((c) =>
        evaluateCondition(c, ctx, this.callbacks.isPluginActive)
      );
      if (!condOk) continue;

      try {
        for (const action of wf.actions) {
          await this.executeAction(sock, action, ctx, cfg);
        }
        wf.executionCount += 1;
        wf.lastExecutedAtMs = Date.now();
        wf.lastError = null;
        executed += 1;
        this.callbacks.patchStats((prev) => ({
          ...prev,
          workflowsExecuted: (prev.workflowsExecuted ?? 0) + 1,
        }));
        this.pushLog({
          workflowId: wf.id,
          workflowName: wf.name,
          trigger: wf.trigger,
          status: 'SUCCESS',
          detail: `${wf.actions.length} aksi selesai dieksekusi.`,
        });
        this.logger.push(
          'SUCCESS',
          'AUTOMATION',
          `Workflow "${wf.name}" (${wf.trigger}) berhasil mengeksekusi ${wf.actions.length} aksi.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Workflow execution error';
        wf.lastError = msg;
        this.pushLog({
          workflowId: wf.id,
          workflowName: wf.name,
          trigger: wf.trigger,
          status: 'FAILED',
          detail: msg,
        });
        this.logger.push('ERROR', 'AUTOMATION', `Workflow "${wf.name}" gagal: ${msg}`);
      }
    }

    this.saveToDisk();
    return executed;
  }

  private async executeAction(
    sock: WASocket | null,
    action: AutomationAction,
    ctx: AutomationRuntimeContext,
    cfg: ReturnType<ConfigManager['get']>
  ): Promise<void> {
    const text = renderTemplate(action.template || '', ctx);
    switch (action.type) {
      case 'DELAY': {
        const ms = Math.min(10_000, Math.max(50, Number(action.delayMs ?? 500)));
        await new Promise((r) => setTimeout(r, ms));
        return;
      }
      case 'CREATE_NOTIFICATION': {
        this.logger.push('INFO', 'AUTOMATION', `[Notifikasi Workflow] ${text || ctx.trigger}`);
        return;
      }
      case 'CREATE_FILE': {
        const safeName = `wf_${Date.now()}.txt`;
        const abs = resolveSafeSubpath(this.outputFilesDir, safeName);
        fs.writeFileSync(abs, text || JSON.stringify(ctx, null, 2), 'utf8');
        return;
      }
      case 'SEND_MESSAGE': {
        if (!sock?.user) return;
        const rawTarget = action.target?.trim() || ctx.remoteJid || '';
        const targetJid =
          resolveBaileysTargetJid(rawTarget) ||
          (rawTarget.includes('@') ? rawTarget : sanitizeForwardTargetJid(rawTarget));
        if (!targetJid || !text) return;
        const sent = await sock.sendMessage(targetJid, { text });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
        return;
      }
      case 'FORWARD_MESSAGE': {
        if (!sock?.user) return;
        const dest = action.target
          ? resolveBaileysTargetJid(action.target) || sanitizeForwardTargetJid(action.target)
          : resolveForwardDestinationJid(sock, cfg);
        if (!dest) return;
        const body = text || `[Workflow Forward] ${ctx.senderName ?? 'Kontak'}: ${ctx.messageText ?? ''}`;
        const sent = await sock.sendMessage(dest, { text: body });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
        return;
      }
      case 'CALL_WEBHOOK': {
        if (this.callbacks.dispatchWebhook) {
          await this.callbacks.dispatchWebhook(
            ctx.trigger,
            { ...ctx, messageText: text || ctx.messageText },
            action.webhookId
          );
        }
        return;
      }
      default:
        this.logger.push('INFO', 'AUTOMATION', `Aksi workflow "${action.type}" tercatat.`);
    }
  }
}
