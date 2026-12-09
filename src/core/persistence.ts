import { DEFAULT_ACCOUNT_CONFIG, type RuntimeState } from './runtimeManager';
import { DEFAULT_WATCHDOG_CONFIG } from './watchdog';
import { DEFAULT_ANTI_BAN_THROTTLE } from './broadcast';
import type {
  AccessControlRule,
  AiGovernanceConfig,
  AntiBanThrottleConfig,
  AutoResponderRule,
  BroadcastTemplate,
  MediaAttachment,
  ProcessedMediaItem,
  ScheduledTask,
  SecurityLockConfig,
  V2PluginDeclaration,
  WatchdogConfig,
  WhatsAppAccount,
} from './types';
import type { KeyValueStorage } from './githubReadme';

export const CONSOLE_STATE_STORAGE_KEY = 'cuyara_core_console_state_v1';

export const DEFAULT_SECURITY_LOCK: SecurityLockConfig = {
  pinLockEnabled: false,
  pinCode: '',
  biometricPreferred: false,
};

export interface PersistedConsoleState {
  version: 1;
  runtime: RuntimeState;
  accessRules: AccessControlRule[];
  tasks: ScheduledTask[];
  plugins: V2PluginDeclaration[];
  aiGovernance: AiGovernanceConfig;
  securityLock: SecurityLockConfig;
  watchdogConfig: WatchdogConfig;
  throttleConfig: AntiBanThrottleConfig;
  broadcastTemplates: BroadcastTemplate[];
  autoResponderRules: AutoResponderRule[];
  processedMedia: ProcessedMediaItem[];
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export function verifySecurityPin(config: SecurityLockConfig, candidate: string): boolean {
  if (!config.pinLockEnabled) return true;
  if (!isValidPinFormat(config.pinCode)) return false;
  return config.pinCode === candidate.trim();
}

function normalizeMedia(raw: MediaAttachment | null | undefined): MediaAttachment | null {
  if (!raw || typeof raw.fileName !== 'string' || typeof raw.sourceUrl !== 'string') {
    return null;
  }
  const kind = raw.kind === 'VIDEO' ? 'VIDEO' : 'IMAGE';
  // Drop ephemeral object URLs that cannot survive page reload
  if (raw.sourceUrl.startsWith('blob:')) {
    return null;
  }
  return {
    kind,
    fileName: raw.fileName,
    mimeType: raw.mimeType || (kind === 'VIDEO' ? 'video/mp4' : 'image/png'),
    sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : 0,
    sourceUrl: raw.sourceUrl,
    caption: typeof raw.caption === 'string' ? raw.caption : undefined,
  };
}

function normalizeAccount(raw: Partial<WhatsAppAccount>, index: number): WhatsAppAccount {
  const id = raw.id ?? `acc_restored_${index}`;
  return {
    id,
    label: raw.label ?? `Account ${index + 1}`,
    phoneNumberHint: raw.phoneNumberHint ?? '',
    state: raw.state ?? 'STOPPED',
    requiresQrPairing: raw.requiresQrPairing ?? true,
    qrPayload: raw.qrPayload ?? null,
    pairingCode: raw.pairingCode ?? null,
    isPendingV2Source: raw.isPendingV2Source ?? true,
    activeSocketId: raw.activeSocketId ?? null,
    sessionPresent: raw.sessionPresent ?? false,
    reconnectAttempts: raw.reconnectAttempts ?? 0,
    lastError: raw.lastError ?? null,
    lastHealthCheckMs: raw.lastHealthCheckMs ?? null,
    config: {
      ...DEFAULT_ACCOUNT_CONFIG,
      ...raw.config,
      allowedJids: Array.isArray(raw.config?.allowedJids) ? raw.config.allowedJids : [],
      blockedJids: Array.isArray(raw.config?.blockedJids) ? raw.config.blockedJids : [],
      cooldownSeconds:
        typeof raw.config?.cooldownSeconds === 'number' ? raw.config.cooldownSeconds : 0,
      maintenanceMode: Boolean(raw.config?.maintenanceMode),
      maintenanceMessage:
        typeof raw.config?.maintenanceMessage === 'string' && raw.config.maintenanceMessage.trim()
          ? raw.config.maintenanceMessage
          : DEFAULT_ACCOUNT_CONFIG.maintenanceMessage,
      commandAliases: Array.isArray(raw.config?.commandAliases)
        ? raw.config.commandAliases.filter(
            (a) =>
              a &&
              typeof a.alias === 'string' &&
              typeof a.targetCommand === 'string' &&
              a.alias.trim().length > 0 &&
              a.targetCommand.trim().length > 0
          )
        : [],
    },
    storagePaths: raw.storagePaths ?? {
      rootDir: `/data/user/0/com.cuyara.core/files/accounts/${id}`,
      authDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/auth`,
      sessionDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/session`,
      dbDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/db`,
      configDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/config`,
      cacheDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/cache`,
      logsDir: `/data/user/0/com.cuyara.core/files/accounts/${id}/logs`,
    },
    bootCount: raw.bootCount ?? 0,
  };
}

function normalizeTask(raw: Partial<ScheduledTask>, index: number): ScheduledTask {
  return {
    id: raw.id ?? `task_restored_${index}`,
    title: raw.title ?? 'Scheduled Task',
    accountId: raw.accountId ?? '',
    targetJid: raw.targetJid ?? '',
    messagePayload: raw.messagePayload ?? '',
    media: normalizeMedia(raw.media),
    intervalMinutes: typeof raw.intervalMinutes === 'number' ? raw.intervalMinutes : 60,
    enabled: raw.enabled ?? true,
    quietHoursEnabled: raw.quietHoursEnabled ?? false,
    quietStart: raw.quietStart ?? '22:00',
    quietEnd: raw.quietEnd ?? '06:00',
    lastExecutedAtMs: raw.lastExecutedAtMs ?? null,
    lastResultNote: raw.lastResultNote ?? null,
    history: Array.isArray(raw.history) ? raw.history.slice(0, 15) : [],
  };
}

function normalizeTemplate(raw: Partial<BroadcastTemplate>, index: number): BroadcastTemplate {
  return {
    id: raw.id ?? `tpl_restored_${index}`,
    name: raw.name ?? `Template ${index + 1}`,
    messageText: raw.messageText ?? '',
    media: normalizeMedia(raw.media),
    createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : Date.now(),
  };
}

function normalizeAutoResponder(raw: Partial<AutoResponderRule>, index: number): AutoResponderRule {
  const mode =
    raw.matchMode === 'EXACT' ||
    raw.matchMode === 'STARTS_WITH' ||
    raw.matchMode === 'REGEX' ||
    raw.matchMode === 'CONTAINS'
      ? raw.matchMode
      : 'CONTAINS';

  return {
    id: raw.id ?? `ar_restored_${index}`,
    name: raw.name ?? `Rule ${index + 1}`,
    accountId: raw.accountId ?? 'ALL',
    matchMode: mode,
    pattern: raw.pattern ?? '',
    caseSensitive: Boolean(raw.caseSensitive),
    replyText: raw.replyText ?? '',
    media: normalizeMedia(raw.media),
    cooldownSeconds:
      typeof raw.cooldownSeconds === 'number' ? Math.max(0, raw.cooldownSeconds) : 15,
    ignoreGroups: Boolean(raw.ignoreGroups),
    enabled: raw.enabled ?? true,
    hitCount: typeof raw.hitCount === 'number' ? raw.hitCount : 0,
    lastTriggeredAtMs: raw.lastTriggeredAtMs ?? null,
  };
}

export function loadPersistedConsoleState(
  storage: KeyValueStorage | null,
  fallback: Omit<PersistedConsoleState, 'version'>
): Omit<PersistedConsoleState, 'version'> {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(CONSOLE_STATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedConsoleState>;
    if (parsed.version !== 1) return fallback;

    const accounts = Array.isArray(parsed.runtime?.accounts)
      ? parsed.runtime.accounts.map(normalizeAccount)
      : fallback.runtime.accounts;
    const logs = Array.isArray(parsed.runtime?.logs)
      ? parsed.runtime.logs.slice(0, 300)
      : fallback.runtime.logs;

    const aiGov: AiGovernanceConfig = {
      enabled: false,
      ownerApprovedProvider: Boolean(parsed.aiGovernance?.ownerApprovedProvider),
      ownerApprovedDataScope: Boolean(parsed.aiGovernance?.ownerApprovedDataScope),
      ownerApprovedSpendLimit: Boolean(parsed.aiGovernance?.ownerApprovedSpendLimit),
    };

    const rawPin = typeof parsed.securityLock?.pinCode === 'string' ? parsed.securityLock.pinCode : '';
    const securityLock: SecurityLockConfig = {
      pinLockEnabled: Boolean(parsed.securityLock?.pinLockEnabled) && isValidPinFormat(rawPin),
      pinCode: isValidPinFormat(rawPin) ? rawPin : '',
      biometricPreferred: Boolean(parsed.securityLock?.biometricPreferred),
    };

    const watchdogConfig: WatchdogConfig = {
      ...DEFAULT_WATCHDOG_CONFIG,
      ...parsed.watchdogConfig,
    };

    const throttleConfig: AntiBanThrottleConfig = {
      ...DEFAULT_ANTI_BAN_THROTTLE,
      ...parsed.throttleConfig,
    };

    const broadcastTemplates = Array.isArray(parsed.broadcastTemplates)
      ? parsed.broadcastTemplates.map(normalizeTemplate)
      : fallback.broadcastTemplates;

    const autoResponderRules = Array.isArray(parsed.autoResponderRules)
      ? parsed.autoResponderRules.map(normalizeAutoResponder)
      : fallback.autoResponderRules;

    const processedMedia: ProcessedMediaItem[] = Array.isArray(parsed.processedMedia)
      ? parsed.processedMedia
          .map((item) => {
            const safeMedia = normalizeMedia(item?.media);
            if (!safeMedia) return null;
            return {
              id: typeof item.id === 'string' ? item.id : `media_${Date.now()}`,
              media: safeMedia,
              source: item.source ?? 'MANUAL',
              sourceLabel: typeof item.sourceLabel === 'string' ? item.sourceLabel : 'Media Item',
              accountId: typeof item.accountId === 'string' ? item.accountId : 'ALL',
              targetJid: typeof item.targetJid === 'string' ? item.targetJid : '',
              caption: typeof item.caption === 'string' ? item.caption : '',
              processedAtMs:
                typeof item.processedAtMs === 'number' ? item.processedAtMs : Date.now(),
            } satisfies ProcessedMediaItem;
          })
          .filter((x): x is ProcessedMediaItem => x !== null)
      : fallback.processedMedia;

    return {
      runtime: { accounts, logs },
      accessRules: Array.isArray(parsed.accessRules) ? parsed.accessRules : fallback.accessRules,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks.map(normalizeTask) : fallback.tasks,
      plugins: Array.isArray(parsed.plugins) ? parsed.plugins : fallback.plugins,
      aiGovernance: aiGov,
      securityLock,
      watchdogConfig,
      throttleConfig,
      broadcastTemplates,
      autoResponderRules,
      processedMedia,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedConsoleState(
  storage: KeyValueStorage | null,
  state: Omit<PersistedConsoleState, 'version'>
): void {
  if (!storage) return;
  try {
    const payload: PersistedConsoleState = {
      version: 1,
      runtime: {
        accounts: state.runtime.accounts,
        logs: state.runtime.logs.slice(0, 300),
      },
      accessRules: state.accessRules,
      tasks: state.tasks.map((t) => ({ ...t, media: normalizeMedia(t.media) })),
      plugins: state.plugins,
      aiGovernance: {
        ...state.aiGovernance,
        enabled: false,
      },
      securityLock: {
        pinLockEnabled:
          state.securityLock.pinLockEnabled && isValidPinFormat(state.securityLock.pinCode),
        pinCode: state.securityLock.pinCode,
        biometricPreferred: state.securityLock.biometricPreferred,
      },
      watchdogConfig: state.watchdogConfig,
      throttleConfig: state.throttleConfig,
      broadcastTemplates: state.broadcastTemplates.map((tpl) => ({
        ...tpl,
        media: normalizeMedia(tpl.media),
      })),
      autoResponderRules: state.autoResponderRules.map((rule) => ({
        ...rule,
        media: normalizeMedia(rule.media),
      })),
      processedMedia: state.processedMedia
        .map((item) => {
          const safeMedia = normalizeMedia(item.media);
          return safeMedia ? { ...item, media: safeMedia } : null;
        })
        .filter((x): x is ProcessedMediaItem => x !== null)
        .slice(0, 100),
    };
    storage.setItem(CONSOLE_STATE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPersistedConsoleState(storage: KeyValueStorage | null): void {
  if (!storage) return;
  try {
    storage.removeItem(CONSOLE_STATE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
