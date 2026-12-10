import fs from 'node:fs';
import path from 'node:path';
import { DisconnectReason } from '@whiskeysockets/baileys';
import type {
  BotConnectionState,
  BotDesiredState,
  BotRuntimeLifecycleState,
  ConnectionNetworkState,
  ConnectionSessionState,
  UnifiedConnectionState,
} from './types.ts';

export interface ParsedCredsCheck {
  valid: boolean;
  registered: boolean;
  meId: string | null;
}

export function parseAuthCredsJson(raw: string): ParsedCredsCheck {
  if (!raw || raw.trim().length < 2) {
    return { valid: false, registered: false, meId: null };
  }
  try {
    const parsed = JSON.parse(raw) as {
      registered?: unknown;
      me?: { id?: unknown };
    };
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, registered: false, meId: null };
    }
    const meId =
      parsed.me && typeof parsed.me.id === 'string' && parsed.me.id.trim().length > 0
        ? parsed.me.id.trim()
        : null;
    const registered = parsed.registered === true && Boolean(meId);
    return {
      valid: true,
      registered,
      meId,
    };
  } catch {
    return { valid: false, registered: false, meId: null };
  }
}

export function atomicWriteFileWithFsync(targetPath: string, content: string): void {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmpPath, targetPath);
}

export type DisconnectClassification =
  | 'LOGGED_OUT'
  | 'SESSION_REPLACED'
  | 'RESTART_REQUIRED'
  | 'NETWORK_OUTAGE'
  | 'TRANSIENT_SOCKET';

const NETWORK_ERROR_REGEX =
  /enotfound|eai_again|enetunreach|enetdown|ehostunreach|econnrefused|etimedout|epipe|network is unreachable|socket hang up|fetch failed|getaddrinfo|internet|offline|dns/i;

export function isNetworkErrorText(message: string | undefined | null): boolean {
  if (!message) return false;
  return NETWORK_ERROR_REGEX.test(message);
}

export function classifyBaileysDisconnect(input: {
  statusCode?: number;
  errorMessage?: string | null;
  networkOnlineHint?: boolean | null;
}): DisconnectClassification {
  const { statusCode, errorMessage, networkOnlineHint } = input;

  if (statusCode === DisconnectReason.loggedOut) {
    return 'LOGGED_OUT';
  }
  if (statusCode === DisconnectReason.connectionReplaced) {
    return 'SESSION_REPLACED';
  }
  if (statusCode === DisconnectReason.restartRequired) {
    return 'RESTART_REQUIRED';
  }
  if (networkOnlineHint === false) {
    return 'NETWORK_OUTAGE';
  }
  if (isNetworkErrorText(errorMessage)) {
    return 'NETWORK_OUTAGE';
  }
  return 'TRANSIENT_SOCKET';
}

export function computeResilientReconnectDelayMs(options: {
  attempt: number;
  isRestartRequired?: boolean;
  isOffline?: boolean;
  jitterRandom?: number;
}): number {
  if (options.isRestartRequired) {
    return 800;
  }
  const safeAttempt = Math.max(1, Math.floor(options.attempt || 1));
  if (options.isOffline) {
    const offlineScheduleMs = [30_000, 45_000, 60_000];
    return offlineScheduleMs[Math.min(offlineScheduleMs.length - 1, safeAttempt - 1)] ?? 60_000;
  }

  // Smooth escalation: 2s -> 4s -> 8s -> 15s -> 30s -> 45s -> 60s max (+ bounded ±15% jitter)
  const scheduleMs = [2_000, 4_000, 8_000, 15_000, 30_000, 45_000, 60_000];
  const base = scheduleMs[Math.min(scheduleMs.length - 1, safeAttempt - 1)] ?? 60_000;
  const rand =
    typeof options.jitterRandom === 'number' && Number.isFinite(options.jitterRandom)
      ? Math.max(0, Math.min(1, options.jitterRandom))
      : Math.random();
  const jittered = Math.round(base * (0.85 + rand * 0.3));
  return Math.max(1_000, Math.min(60_000, jittered));
}

export function normalizeConnectionNetworkState(
  networkOnline: boolean | null,
  transport?: string | null
): ConnectionNetworkState {
  if (networkOnline === false) return 'OFFLINE';
  if (networkOnline === true) {
    const upper = String(transport ?? '').toUpperCase();
    if (upper.includes('WIFI')) return 'ONLINE_WIFI';
    if (upper.includes('CELL')) return 'ONLINE_CELLULAR';
    return 'ONLINE_OTHER';
  }
  return 'UNKNOWN';
}

export function resolveConnectionSessionState(input: {
  connectionState: BotConnectionState;
  hasRegisteredCreds: boolean;
  hasCredsFile: boolean;
}): ConnectionSessionState {
  if (input.connectionState === 'LOGGED_OUT') {
    return 'INVALID_LOGGED_OUT';
  }
  if (input.hasRegisteredCreds) {
    return 'VALID';
  }
  if (input.hasCredsFile) {
    return 'UNREGISTERED';
  }
  return 'NONE';
}

export function resolveUnifiedConnectionState(input: {
  connectionState: BotConnectionState;
  desiredState: BotDesiredState;
  runtimeState: BotRuntimeLifecycleState;
  sessionState: ConnectionSessionState;
  networkState: ConnectionNetworkState;
  reconnectRecoveryStatus?: string;
}): UnifiedConnectionState {
  if (input.connectionState === 'LOGGED_OUT' || input.sessionState === 'INVALID_LOGGED_OUT') {
    return 'SESSION_INVALID';
  }
  if (input.connectionState === 'CONNECTED') {
    return 'CONNECTED';
  }
  if (
    input.connectionState === 'NETWORK_OFFLINE' ||
    (input.networkState === 'OFFLINE' &&
      input.desiredState === 'STARTED' &&
      input.sessionState === 'VALID')
  ) {
    return 'NETWORK_OFFLINE';
  }
  if (input.connectionState === 'RECONNECTING') {
    return 'RECONNECTING';
  }
  if (
    input.connectionState === 'CONNECTING' ||
    input.connectionState === 'QR_REQUIRED' ||
    input.connectionState === 'PAIRING_CODE_REQUIRED'
  ) {
    return input.runtimeState === 'STARTING' ? 'STARTING' : 'CONNECTING';
  }
  if (input.connectionState === 'ERROR') {
    if (input.reconnectRecoveryStatus === 'EXHAUSTED') {
      return 'RECOVERY_FAILED';
    }
    return 'ERROR';
  }
  if (input.desiredState === 'STARTED' && input.runtimeState === 'STARTING') {
    return 'STARTING';
  }
  return 'STOPPED';
}
