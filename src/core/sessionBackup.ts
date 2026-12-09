import { provisionAccountPaths, sanitizeLogMessage } from './runtimeManager';
import type {
  AccessControlRule,
  ScheduledTask,
  V2PluginDeclaration,
  WhatsAppAccount,
} from './types';

export const BACKUP_FORMAT_ID = 'CUYARA_ENCRYPTED_SESSION_BACKUP' as const;
export const BACKUP_VERSION = 1 as const;
export const BACKUP_KDF = 'PBKDF2-SHA256' as const;
export const BACKUP_CIPHER = 'AES-256-GCM' as const;
export const BACKUP_PBKDF2_ITERATIONS = 250_000;
export const MIN_BACKUP_PASSPHRASE_LENGTH = 8;

const BACKUP_AAD_TEXT = 'CUYARA_ENCRYPTED_SESSION_BACKUP:v1';

export type BackupScope = 'ALL_ACCOUNTS' | 'SINGLE_ACCOUNT';
export type RestoreMergeMode = 'MERGE' | 'REPLACE';

export interface SessionBackupPayload {
  version: 1;
  exportedAtMs: number;
  scope: BackupScope;
  accounts: WhatsAppAccount[];
  accessRules?: AccessControlRule[];
  tasks?: ScheduledTask[];
  plugins?: V2PluginDeclaration[];
}

export interface EncryptedSessionBackupEnvelope {
  format: typeof BACKUP_FORMAT_ID;
  version: typeof BACKUP_VERSION;
  kdf: typeof BACKUP_KDF;
  iterations: number;
  cipher: typeof BACKUP_CIPHER;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  exportedAtIso: string;
  accountCount: number;
  scope: BackupScope;
}

export interface CreateEncryptedBackupInput {
  passphrase: string;
  accounts: WhatsAppAccount[];
  scope: BackupScope;
  targetAccountId?: string;
  accessRules?: AccessControlRule[];
  tasks?: ScheduledTask[];
  plugins?: V2PluginDeclaration[];
  includeWorkspaceRules?: boolean;
  nowMs?: number;
}

export interface RestoreSessionApplyInput {
  accounts: WhatsAppAccount[];
  accessRules: AccessControlRule[];
  tasks: ScheduledTask[];
  plugins: V2PluginDeclaration[];
}

export interface RestoreSessionApplyResult extends RestoreSessionApplyInput {
  restoredAccountCount: number;
  addedAccountCount: number;
  updatedAccountCount: number;
}

function getWebCrypto(): Crypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto API (AES-GCM / PBKDF2) tidak tersedia di environment ini.');
  }
  return cryptoObj;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function validateBackupPassphrase(passphrase: string): string | null {
  if (!passphrase || passphrase.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
    return `Passphrase minimal ${MIN_BACKUP_PASSPHRASE_LENGTH} karakter untuk melindungi sesi terenkripsi.`;
  }
  return null;
}

function sanitizeAccountForBackup(account: WhatsAppAccount): WhatsAppAccount {
  const stableState =
    account.state === 'QR_REQUIRED' || account.state === 'LOGGED_OUT'
      ? account.state
      : 'STOPPED';

  return {
    ...account,
    state: stableState,
    activeSocketId: null,
    qrPayload: null,
    pairingCode: null,
    reconnectAttempts: 0,
    lastError: null,
    config: {
      ...account.config,
      allowedJids: [...account.config.allowedJids],
      blockedJids: [...account.config.blockedJids],
    },
    storagePaths: provisionAccountPaths(account.id),
  };
}

async function deriveAesKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const cryptoObj = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoObj.subtle.importKey(
    'raw',
    toArrayBuffer(encoder.encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return cryptoObj.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    [usage]
  );
}

export async function createEncryptedSessionBackup(
  input: CreateEncryptedBackupInput
): Promise<EncryptedSessionBackupEnvelope> {
  const passphraseError = validateBackupPassphrase(input.passphrase);
  if (passphraseError) {
    throw new Error(passphraseError);
  }

  const selectedAccounts =
    input.scope === 'SINGLE_ACCOUNT'
      ? input.accounts.filter((acc) => acc.id === input.targetAccountId)
      : input.accounts;

  if (selectedAccounts.length === 0) {
    throw new Error('Tidak ada akun/sesi yang dipilih untuk di-backup.');
  }

  const nowMs = input.nowMs ?? Date.now();
  const includeRules =
    input.scope === 'ALL_ACCOUNTS' && input.includeWorkspaceRules !== false;

  const payload: SessionBackupPayload = {
    version: BACKUP_VERSION,
    exportedAtMs: nowMs,
    scope: input.scope,
    accounts: selectedAccounts.map(sanitizeAccountForBackup),
    ...(includeRules && input.accessRules ? { accessRules: input.accessRules } : {}),
    ...(includeRules && input.tasks ? { tasks: input.tasks } : {}),
    ...(includeRules && input.plugins ? { plugins: input.plugins } : {}),
  };

  const cryptoObj = getWebCrypto();
  const salt = cryptoObj.getRandomValues(new Uint8Array(16));
  const iv = cryptoObj.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKeyFromPassphrase(
    input.passphrase,
    salt,
    BACKUP_PBKDF2_ITERATIONS,
    'encrypt'
  );

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(payload));
  const aadBytes = encoder.encode(BACKUP_AAD_TEXT);

  const cipherBuffer = await cryptoObj.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
    },
    aesKey,
    toArrayBuffer(plaintextBytes)
  );

  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_VERSION,
    kdf: BACKUP_KDF,
    iterations: BACKUP_PBKDF2_ITERATIONS,
    cipher: BACKUP_CIPHER,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAtIso: new Date(nowMs).toISOString(),
    accountCount: selectedAccounts.length,
    scope: input.scope,
  };
}

export function parseBackupEnvelope(rawText: string): EncryptedSessionBackupEnvelope {
  let parsed: Partial<EncryptedSessionBackupEnvelope>;
  try {
    parsed = JSON.parse(rawText) as Partial<EncryptedSessionBackupEnvelope>;
  } catch {
    throw new Error('Format file backup tidak valid (bukan JSON yang sah).');
  }

  if (
    !parsed ||
    parsed.format !== BACKUP_FORMAT_ID ||
    parsed.version !== BACKUP_VERSION ||
    parsed.kdf !== BACKUP_KDF ||
    parsed.cipher !== BACKUP_CIPHER ||
    typeof parsed.iterations !== 'number' ||
    !Number.isFinite(parsed.iterations) ||
    parsed.iterations < 100_000 ||
    parsed.iterations > 2_000_000 ||
    typeof parsed.saltB64 !== 'string' ||
    !parsed.saltB64.trim() ||
    typeof parsed.ivB64 !== 'string' ||
    !parsed.ivB64.trim() ||
    typeof parsed.ciphertextB64 !== 'string' ||
    !parsed.ciphertextB64.trim()
  ) {
    throw new Error('File bukan backup sesi terenkripsi CUYARA yang valid.');
  }

  return parsed as EncryptedSessionBackupEnvelope;
}

export async function decryptSessionBackup(
  rawOrEnvelope: string | EncryptedSessionBackupEnvelope,
  passphrase: string
): Promise<SessionBackupPayload> {
  if (!passphrase) {
    throw new Error('Masukkan passphrase untuk membuka dan memulihkan sesi terenkripsi.');
  }

  const envelope =
    typeof rawOrEnvelope === 'string' ? parseBackupEnvelope(rawOrEnvelope) : rawOrEnvelope;

  const salt = base64ToBytes(envelope.saltB64);
  const iv = base64ToBytes(envelope.ivB64);
  const ciphertext = base64ToBytes(envelope.ciphertextB64);

  if (salt.length < 8 || iv.length !== 12 || ciphertext.length < 16) {
    throw new Error('Metadata enkripsi backup rusak atau terpotong.');
  }

  const cryptoObj = getWebCrypto();
  const aesKey = await deriveAesKeyFromPassphrase(
    passphrase,
    salt,
    envelope.iterations,
    'decrypt'
  );

  let plaintextBuffer: ArrayBuffer;
  try {
    const aadBytes = new TextEncoder().encode(BACKUP_AAD_TEXT);
    plaintextBuffer = await cryptoObj.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aadBytes),
      },
      aesKey,
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new Error('Passphrase salah atau file backup rusak / telah dimodifikasi.');
  }

  let payload: Partial<SessionBackupPayload>;
  try {
    const decodedText = new TextDecoder().decode(plaintextBuffer);
    payload = JSON.parse(decodedText) as Partial<SessionBackupPayload>;
  } catch {
    throw new Error('Isi backup terdekripsi tidak dapat dibaca.');
  }

  if (payload.version !== BACKUP_VERSION || !Array.isArray(payload.accounts)) {
    throw new Error('Struktur payload sesi di dalam backup tidak valid.');
  }

  const normalizedAccounts = payload.accounts.map((rawAcc, index) => {
    const safeId =
      typeof rawAcc.id === 'string' && rawAcc.id.trim()
        ? rawAcc.id.trim()
        : `acc_restored_${index}`;
    return sanitizeAccountForBackup({
      ...rawAcc,
      id: safeId,
      label: typeof rawAcc.label === 'string' && rawAcc.label.trim() ? rawAcc.label : `Restored ${index + 1}`,
      phoneNumberHint: typeof rawAcc.phoneNumberHint === 'string' ? rawAcc.phoneNumberHint : '',
    });
  });

  return {
    version: BACKUP_VERSION,
    exportedAtMs: typeof payload.exportedAtMs === 'number' ? payload.exportedAtMs : Date.now(),
    scope: payload.scope === 'SINGLE_ACCOUNT' ? 'SINGLE_ACCOUNT' : 'ALL_ACCOUNTS',
    accounts: normalizedAccounts,
    accessRules: Array.isArray(payload.accessRules) ? payload.accessRules : undefined,
    tasks: Array.isArray(payload.tasks) ? payload.tasks : undefined,
    plugins: Array.isArray(payload.plugins) ? payload.plugins : undefined,
  };
}

export function applyRestoredSessionBackup(
  current: RestoreSessionApplyInput,
  payload: SessionBackupPayload,
  mode: RestoreMergeMode
): RestoreSessionApplyResult {
  const restoredAccounts = payload.accounts.map(sanitizeAccountForBackup);

  if (mode === 'REPLACE') {
    return {
      accounts: restoredAccounts,
      accessRules: payload.accessRules ?? current.accessRules,
      tasks: payload.tasks ?? current.tasks,
      plugins: payload.plugins ?? current.plugins,
      restoredAccountCount: restoredAccounts.length,
      addedAccountCount: restoredAccounts.length,
      updatedAccountCount: 0,
    };
  }

  // MERGE mode: preserve existing accounts, update matching IDs and append new ones
  const existingMap = new Map(current.accounts.map((acc) => [acc.id, acc]));
  let addedAccountCount = 0;
  let updatedAccountCount = 0;

  const mergedAccounts = [...current.accounts];
  for (const restored of restoredAccounts) {
    const idx = mergedAccounts.findIndex((a) => a.id === restored.id);
    if (idx >= 0) {
      mergedAccounts[idx] = {
        ...restored,
        // Keep current runtime state stopped so user starts cleanly after restore
        state: restored.state,
        activeSocketId: null,
        qrPayload: null,
      };
      updatedAccountCount += 1;
    } else if (!existingMap.has(restored.id)) {
      mergedAccounts.push(restored);
      addedAccountCount += 1;
    }
  }

  // Merge access rules by JID
  const mergedRules = [...current.accessRules];
  if (payload.accessRules) {
    const existingJids = new Set(mergedRules.map((r) => r.jid));
    for (const rule of payload.accessRules) {
      if (!existingJids.has(rule.jid)) {
        mergedRules.push(rule);
        existingJids.add(rule.jid);
      }
    }
  }

  // Merge tasks by ID
  const mergedTasks = [...current.tasks];
  if (payload.tasks) {
    const existingTaskIds = new Set(mergedTasks.map((t) => t.id));
    for (const task of payload.tasks) {
      if (!existingTaskIds.has(task.id)) {
        mergedTasks.push(task);
        existingTaskIds.add(task.id);
      }
    }
  }

  // Merge plugins by name
  let mergedPlugins = current.plugins;
  if (payload.plugins) {
    const backupPluginMap = new Map(payload.plugins.map((p) => [p.name, p]));
    mergedPlugins = current.plugins.map((plugin) => {
      const fromBackup = backupPluginMap.get(plugin.name);
      return fromBackup ? { ...plugin, enabled: fromBackup.enabled } : plugin;
    });
  }

  return {
    accounts: mergedAccounts,
    accessRules: mergedRules,
    tasks: mergedTasks,
    plugins: mergedPlugins,
    restoredAccountCount: restoredAccounts.length,
    addedAccountCount,
    updatedAccountCount,
  };
}

export function formatBackupFilename(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(
    d.getUTCHours()
  )}${pad(d.getUTCMinutes())}`;
  return `cuyara-session-backup-${stamp}.cuyara.json`;
}

export function buildBackupAuditLogMessage(
  action: 'EXPORTED' | 'RESTORED',
  accountCount: number,
  mode?: RestoreMergeMode
): string {
  const raw =
    action === 'EXPORTED'
      ? `Encrypted session backup exported (${accountCount} account(s), AES-256-GCM + PBKDF2-SHA256).`
      : `Encrypted session backup restored (${accountCount} account(s), mode=${mode ?? 'MERGE'}).`;
  return sanitizeLogMessage(raw);
}
