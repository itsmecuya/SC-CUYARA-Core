import type {
  AccountConfig,
  AccountStoragePaths,
  LogSeverity,
  RuntimeLogEntry,
  WhatsAppAccount,
} from './types';
import { formatIndonesianDateTime } from './timeFormat';

const SENSITIVE_PATTERNS: RegExp[] = [
  /(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingCode|auth_info|creds\.json|me\.id)(["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi,
  /(bearer|token|secret|password|apikey)\s*[:=]\s*\S+/gi,
];

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Bot sedang dalam mode maintenance sementara. Hanya OWNER yang dapat menjalankan perintah saat ini.';

export const DEFAULT_ACCOUNT_CONFIG: AccountConfig = {
  prefix: '.',
  autoReconnect: true,
  maxReconnectAttempts: 5,
  selfMode: false,
  chatFilterMode: 'ALL',
  allowedJids: [],
  blockedJids: [],
  cooldownSeconds: 0,
  maintenanceMode: false,
  maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  commandAliases: [],
};

export function sanitizeLogMessage(raw: string): string {
  let out = raw;
  for (const rx of SENSITIVE_PATTERNS) {
    out = out.replace(rx, '$1=[REDACTED]');
  }
  return out;
}

export function isAccountConfirmedOnline(account: WhatsAppAccount): boolean {
  return (
    account.state === 'CONNECTED' &&
    account.activeSocketId !== null &&
    !account.isPendingV2Source
  );
}

export function calculateReconnectBackoffMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(60_000, 2_000 * 2 ** Math.min(safeAttempt, 10));
}

export function provisionAccountPaths(accountId: string): AccountStoragePaths {
  const safe = accountId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const rootDir = `/data/user/0/com.cuyara.core/files/accounts/${safe}`;
  return {
    rootDir,
    authDir: `${rootDir}/auth`,
    sessionDir: `${rootDir}/session`,
    dbDir: `${rootDir}/db`,
    configDir: `${rootDir}/config`,
    cacheDir: `${rootDir}/cache`,
    logsDir: `${rootDir}/logs`,
  };
}

export interface RuntimeState {
  accounts: WhatsAppAccount[];
  logs: RuntimeLogEntry[];
}

function createLog(
  accountId: string | null,
  severity: LogSeverity,
  message: string,
  nowMs = Date.now()
): RuntimeLogEntry {
  return {
    id: `log_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
    timestampMs: nowMs,
    accountId,
    severity,
    message: sanitizeLogMessage(message),
  };
}

export function createInitialRuntimeState(): RuntimeState {
  return {
    accounts: [],
    logs: [],
  };
}

export function addAccount(
  state: RuntimeState,
  input: { label: string; phoneNumberHint?: string; config?: Partial<AccountConfig>; id?: string }
): { state: RuntimeState; account: WhatsAppAccount } {
  const cleanLabel = input.label.trim();
  if (!cleanLabel) {
    throw new Error('Account label is required.');
  }
  const id = input.id ?? `acc_${Math.random().toString(36).slice(2, 10)}`;
  if (state.accounts.some((a) => a.id === id)) {
    throw new Error(`Account ${id} already exists.`);
  }
  const account: WhatsAppAccount = {
    id,
    label: cleanLabel,
    phoneNumberHint: (input.phoneNumberHint ?? '').trim(),
    state: 'STOPPED',
    requiresQrPairing: true,
    qrPayload: null,
    pairingCode: null,
    isPendingV2Source: true,
    activeSocketId: null,
    sessionPresent: false,
    reconnectAttempts: 0,
    lastError: null,
    lastHealthCheckMs: null,
    config: {
      ...DEFAULT_ACCOUNT_CONFIG,
      ...input.config,
      allowedJids: input.config?.allowedJids ?? [],
      blockedJids: input.config?.blockedJids ?? [],
      commandAliases: input.config?.commandAliases ?? [],
    },
    storagePaths: provisionAccountPaths(id),
    bootCount: 0,
  };

  return {
    account,
    state: {
      accounts: [...state.accounts, account],
      logs: [
        createLog(id, 'INFO', `Provisioned isolated runtime directory for ${account.label}.`),
        ...state.logs,
      ].slice(0, 300),
    },
  };
}

export function startAccount(
  state: RuntimeState,
  accountId: string,
  options: { v2SourceAvailable?: boolean } = {}
): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  // Duplicate initialization protection
  if (
    target.state === 'INITIALIZING' ||
    target.state === 'CONNECTING' ||
    target.state === 'CONNECTED' ||
    target.state === 'V2_SOURCE_PENDING'
  ) {
    return {
      ...state,
      logs: [
        createLog(
          accountId,
          'WARN',
          `Duplicate initialization blocked for ${target.label} (state=${target.state}).`
        ),
        ...state.logs,
      ].slice(0, 300),
    };
  }

  const v2Available = Boolean(options.v2SourceAvailable);
  const nextAccount: WhatsAppAccount = v2Available
    ? {
        ...target,
        state: 'CONNECTING',
        isPendingV2Source: false,
        qrPayload: target.requiresQrPairing
          ? `CUYARA_QR_HANDSHAKE:${accountId}:${Date.now()}`
          : null,
        bootCount: target.bootCount + 1,
        lastError: null,
        lastHealthCheckMs: Date.now(),
      }
    : {
        ...target,
        state: 'V2_SOURCE_PENDING',
        isPendingV2Source: true,
        activeSocketId: null,
        requiresQrPairing: true,
        qrPayload: `CUYARA_PENDING_V2_DOUBLE:${accountId}:${Date.now()}`,
        bootCount: target.bootCount + 1,
        lastError: null,
        lastHealthCheckMs: Date.now(),
      };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(
        accountId,
        v2Available ? 'INFO' : 'WARN',
        v2Available
          ? `Started isolated runtime for ${target.label}; awaiting QR/socket confirmation.`
          : `[TEST DOUBLE] Started ${target.label} with pending V2 source boundary (not live WhatsApp).`
      ),
      ...state.logs,
    ].slice(0, 300),
  };
}

export function stopAccount(
  state: RuntimeState,
  accountId: string,
  reason = 'Stopped by operator'
): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const nextAccount: WhatsAppAccount = {
    ...target,
    state: 'STOPPED',
    activeSocketId: null,
  };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(accountId, 'INFO', `Stopped ${target.label} (${reason}).`),
      ...state.logs,
    ].slice(0, 300),
  };
}

export function stopAllAccounts(state: RuntimeState, reason = 'Global runtime stop'): RuntimeState {
  const activeIds = state.accounts
    .filter((a) => a.state !== 'STOPPED' && a.state !== 'QR_REQUIRED' && a.state !== 'LOGGED_OUT')
    .map((a) => a.id);

  if (activeIds.length === 0) return state;

  const nextAccounts = state.accounts.map((a) =>
    activeIds.includes(a.id)
      ? {
          ...a,
          state: 'STOPPED' as const,
          activeSocketId: null,
        }
      : a
  );

  return {
    accounts: nextAccounts,
    logs: [
      createLog(null, 'INFO', `${reason}: stopped ${activeIds.length} active account runtime(s).`),
      ...state.logs,
    ].slice(0, 300),
  };
}

export function reconnectAccount(
  state: RuntimeState,
  accountId: string,
  options: { v2SourceAvailable?: boolean } = {}
): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const stopped = stopAccount(state, accountId, 'Reconnecting');
  const bumped: RuntimeState = {
    ...stopped,
    accounts: stopped.accounts.map((a) =>
      a.id === accountId ? { ...a, reconnectAttempts: a.reconnectAttempts + 1 } : a
    ),
  };
  return startAccount(bumped, accountId, options);
}

export function runAccountHealthWatchdogTick(
  state: RuntimeState,
  nowMs = Date.now(),
  options: { v2SourceAvailable?: boolean } = {}
): RuntimeState {
  let nextState = state;
  for (const account of state.accounts) {
    if (account.state === 'RECONNECTING' || account.state === 'ERROR') {
      if (!account.config.autoReconnect) continue;
      if (account.reconnectAttempts >= account.config.maxReconnectAttempts) {
        nextState = {
          ...nextState,
          accounts: nextState.accounts.map((a) =>
            a.id === account.id
              ? {
                  ...a,
                  lastHealthCheckMs: nowMs,
                  lastError: `Auto-reconnect limit (${a.config.maxReconnectAttempts}) reached.`,
                }
              : a
          ),
          logs: [
            createLog(
              account.id,
              'ERROR',
              `Health watchdog halted auto-reconnect for ${account.label}: max attempts (${account.config.maxReconnectAttempts}) reached.`,
              nowMs
            ),
            ...nextState.logs,
          ].slice(0, 300),
        };
        continue;
      }
      const backoffMs = calculateReconnectBackoffMs(account.reconnectAttempts);
      nextState = reconnectAccount(nextState, account.id, options);
      nextState = {
        ...nextState,
        accounts: nextState.accounts.map((a) =>
          a.id === account.id ? { ...a, lastHealthCheckMs: nowMs } : a
        ),
        logs: [
          createLog(
            account.id,
            'INFO',
            `Health watchdog triggered reconnect for ${account.label} (backoff ${Math.round(backoffMs / 1000)}s).`,
            nowMs
          ),
          ...nextState.logs,
        ].slice(0, 300),
      };
    }
  }
  return nextState;
}

export function logoutAccount(state: RuntimeState, accountId: string): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const nextAccount: WhatsAppAccount = {
    ...target,
    state: 'LOGGED_OUT',
    activeSocketId: null,
    sessionPresent: false,
    requiresQrPairing: true,
    qrPayload: null,
    pairingCode: null,
  };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(accountId, 'WARN', `Logged out ${target.label}; QR pairing required again.`),
      ...state.logs,
    ].slice(0, 300),
  };
}

/**
 * Account-scoped Delete Session:
 * Stops ONLY the selected account's socket, clears ONLY its auth/session state,
 * marks QR pairing as required again, and keeps all other accounts untouched.
 */
export function deleteAccountSession(state: RuntimeState, accountId: string): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const nextAccount: WhatsAppAccount = {
    ...target,
    state: 'QR_REQUIRED',
    activeSocketId: null,
    sessionPresent: false,
    requiresQrPairing: true,
    qrPayload: null,
    pairingCode: null,
    reconnectAttempts: 0,
    lastError: null,
  };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(
        accountId,
        'WARN',
        `Deleted session & auth credentials for ${target.label} only. QR pairing required again; other accounts unaffected.`
      ),
      ...state.logs,
    ].slice(0, 300),
  };
}

export function requestNewQrPayload(state: RuntimeState, accountId: string): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const prefix = target.isPendingV2Source ? 'CUYARA_PENDING_V2_DOUBLE' : 'CUYARA_QR_HANDSHAKE';
  const nextAccount: WhatsAppAccount = {
    ...target,
    state: target.isPendingV2Source ? 'V2_SOURCE_PENDING' : 'QR_REQUIRED',
    requiresQrPairing: true,
    qrPayload: `${prefix}:${accountId}:${Date.now()}`,
  };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(
        accountId,
        'INFO',
        `Generated ${target.isPendingV2Source ? 'test-double' : 'pairing'} QR payload for ${target.label}.`
      ),
      ...state.logs,
    ].slice(0, 300),
  };
}

function generateDeterministicPairingCode(accountId: string, digits: string, nowMs: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seed = 2166136261;
  const input = `${accountId}:${digits}:${nowMs}`;
  for (let i = 0; i < input.length; i += 1) {
    seed ^= input.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    seed = Math.imul(seed ^ (i + 17), 1664525) + 1013904223;
    code += alphabet[Math.abs(seed) % alphabet.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

export function requestPairingCode(
  state: RuntimeState,
  accountId: string,
  rawPhoneNumber: string,
  nowMs = Date.now()
): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  let normalizedDigits = rawPhoneNumber.replace(/\D/g, '');
  while (normalizedDigits.startsWith('00')) {
    normalizedDigits = normalizedDigits.slice(2);
  }
  if (normalizedDigits.startsWith('620')) {
    normalizedDigits = `62${normalizedDigits.slice(3)}`;
  } else if (normalizedDigits.startsWith('0')) {
    normalizedDigits = `62${normalizedDigits.slice(1)}`;
  }
  if (normalizedDigits.length < 8 || normalizedDigits.length > 15) {
    throw new Error('Enter a valid phone number with country code (minimum 8 digits).');
  }

  const formattedCode = generateDeterministicPairingCode(accountId, normalizedDigits, nowMs);
  const maskedPhone =
    normalizedDigits.length > 4
      ? `+${normalizedDigits.slice(0, 3)}***${normalizedDigits.slice(-3)}`
      : `+${normalizedDigits}`;

  const nextAccount: WhatsAppAccount = {
    ...target,
    phoneNumberHint: rawPhoneNumber.trim(),
    state: target.isPendingV2Source ? 'V2_SOURCE_PENDING' : 'QR_REQUIRED',
    requiresQrPairing: true,
    pairingCode: formattedCode,
  };

  return {
    accounts: state.accounts.map((a) => (a.id === accountId ? nextAccount : a)),
    logs: [
      createLog(
        accountId,
        target.isPendingV2Source ? 'WARN' : 'INFO',
        target.isPendingV2Source
          ? `[TEST DOUBLE] Generated pairing code preview for ${target.label} (${maskedPhone}, pending V2 Baileys link).`
          : `Generated 8-character pairing code for ${target.label} (${maskedPhone}).`,
        nowMs
      ),
      ...state.logs,
    ].slice(0, 300),
  };
}

export function updateAccountConfig(
  state: RuntimeState,
  accountId: string,
  patch: Partial<AccountConfig>,
  logChange = false
): RuntimeState {
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target) return state;

  const nextConfig: AccountConfig = {
    ...target.config,
    ...patch,
    prefix: patch.prefix !== undefined ? (patch.prefix.trim() || '.') : target.config.prefix,
    cooldownSeconds:
      patch.cooldownSeconds !== undefined
        ? Math.max(0, Math.floor(patch.cooldownSeconds))
        : target.config.cooldownSeconds,
    maintenanceMode:
      patch.maintenanceMode !== undefined
        ? Boolean(patch.maintenanceMode)
        : target.config.maintenanceMode,
    maintenanceMessage:
      patch.maintenanceMessage !== undefined
        ? patch.maintenanceMessage.trim() || DEFAULT_MAINTENANCE_MESSAGE
        : target.config.maintenanceMessage,
    commandAliases:
      patch.commandAliases !== undefined ? patch.commandAliases : target.config.commandAliases,
  };

  const logs = logChange
    ? [
        createLog(
          accountId,
          nextConfig.maintenanceMode !== target.config.maintenanceMode && nextConfig.maintenanceMode
            ? 'WARN'
            : 'INFO',
          `Updated ${target.label} config (mode=${nextConfig.selfMode ? 'Self-Only' : 'Public'}, maintenance=${nextConfig.maintenanceMode ? 'ON' : 'OFF'}, prefix="${nextConfig.prefix}", aliases=${nextConfig.commandAliases.length}, filter=${nextConfig.chatFilterMode}, cooldown=${nextConfig.cooldownSeconds}s).`
        ),
        ...state.logs,
      ].slice(0, 300)
    : state.logs;

  return {
    accounts: state.accounts.map((a) =>
      a.id === accountId ? { ...a, config: nextConfig } : a
    ),
    logs,
  };
}

export function exportSanitizedLogs(logs: RuntimeLogEntry[], format: 'txt' | 'json'): string {
  const cleaned = logs.map((entry) => ({
    ...entry,
    message: sanitizeLogMessage(entry.message),
  }));

  if (format === 'json') {
    return JSON.stringify(
      cleaned.map((entry) => ({
        id: entry.id,
        timestamp: formatIndonesianDateTime(entry.timestampMs),
        timestampMs: entry.timestampMs,
        accountId: entry.accountId ?? 'SYSTEM',
        severity: entry.severity,
        message: entry.message,
      })),
      null,
      2
    );
  }

  if (cleaned.length === 0) {
    return '# CUYARA Runtime Logs (empty)\n';
  }

  return cleaned
    .map(
      (entry) =>
        `[${formatIndonesianDateTime(entry.timestampMs)}] [${entry.severity}] [${entry.accountId ?? 'SYSTEM'}] ${entry.message}`
    )
    .join('\n');
}
