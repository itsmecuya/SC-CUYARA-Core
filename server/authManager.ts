import fs from 'node:fs';
import path from 'node:path';
import { BufferJSON, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import {
  atomicWriteFileWithFsync,
  getKernelBootId,
  parseAuthCredsJson,
} from './connectionResilience.ts';

export interface AuthStateHandle {
  state: Awaited<ReturnType<typeof useMultiFileAuthState>>['state'];
  saveCreds: Awaited<ReturnType<typeof useMultiFileAuthState>>['saveCreds'];
  sessionDirectory: string;
}

export type BackupRecoveryStatus = 'NONE' | 'STANDBY' | 'RESTORED_FROM_BACKUP' | 'CORRUPT';

export interface AuthStorageDiagnostics {
  sessionPersisted: boolean;
  sessionRegistered: boolean;
  authStorageReadable: boolean;
  authStorageWritable: boolean;
  authFilesCount: number;
  lastAuthSaveAtMs: number | null;
  backupRecoveryStatus: BackupRecoveryStatus;
}

function fixBaileysKeyFileName(file: string): string {
  return file.replace(/\//g, '__').replace(/\\/g, '__').replace(/:/g, '-');
}

export class AuthSessionManager {
  private readonly storageRootDir: string;
  private readonly namespace: string;
  private readonly sessionDir: string;
  private readonly lockFilePath: string;
  private activeLockOwned = false;
  private saveWriteChain: Promise<void> = Promise.resolve();
  private clearEpoch = 0;
  private lastAuthSaveAtMs: number | null = null;
  private backupRecoveryStatus: BackupRecoveryStatus = 'NONE';

  constructor(storageRootDir: string, namespace = 'default') {
    this.storageRootDir = path.resolve(storageRootDir);
    const cleanNamespace = namespace.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    this.namespace = cleanNamespace;
    const relativeSession =
      cleanNamespace === 'default'
        ? 'auth_info_baileys'
        : path.join('sessions', cleanNamespace, 'auth_info_baileys');
    this.sessionDir = resolveSafeSubpath(this.storageRootDir, relativeSession);
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.lockFilePath = resolveSafeSubpath(this.storageRootDir, `session-${cleanNamespace}.lock`);
    this.migrateSiblingCoreLayoutIfNeeded();
    this.restoreCredsFromBackupIfNeeded();
  }

  private getCredsPath(): string {
    return path.join(this.sessionDir, 'creds.json');
  }

  private getBackupPath(): string {
    return path.join(this.sessionDir, 'creds.json.bak');
  }

  getSessionDirectory(): string {
    return this.sessionDir;
  }

  /**
   * One-time safe migration strictly within the same com.cuyara.core files root
   * (e.g. legacy `<filesDir>/auth_info_baileys` -> `<filesDir>/core_data/auth_info_baileys`).
   * Never scans or reads external app storage directories (never touches Lite).
   */
  private migrateSiblingCoreLayoutIfNeeded(): void {
    if (this.namespace !== 'default') return;
    if (path.basename(this.storageRootDir) !== 'core_data') return;

    const currentCreds = this.getCredsPath();
    if (fs.existsSync(currentCreds)) {
      try {
        const parsed = parseAuthCredsJson(fs.readFileSync(currentCreds, 'utf8'));
        if (parsed.valid && parsed.registered) return;
      } catch {
        // Proceed to check sibling or backup
      }
    }

    const legacyDir = path.join(path.dirname(this.storageRootDir), 'auth_info_baileys');
    if (legacyDir === this.sessionDir || !fs.existsSync(legacyDir)) return;
    const legacyCreds = path.join(legacyDir, 'creds.json');
    if (!fs.existsSync(legacyCreds)) return;

    try {
      const rawLegacy = fs.readFileSync(legacyCreds, 'utf8');
      const parsedLegacy = parseAuthCredsJson(rawLegacy);
      if (!parsedLegacy.valid || !parsedLegacy.registered) return;

      const entries = fs.readdirSync(legacyDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const srcPath = path.join(legacyDir, entry.name);
        const dstPath = path.join(this.sessionDir, entry.name);
        if (!fs.existsSync(dstPath) || entry.name === 'creds.json') {
          const content = fs.readFileSync(srcPath, 'utf8');
          atomicWriteFileWithFsync(dstPath, content);
        }
      }
      atomicWriteFileWithFsync(this.getBackupPath(), rawLegacy);
      this.backupRecoveryStatus = 'STANDBY';
      this.lastAuthSaveAtMs = Date.now();
    } catch {
      // Non-fatal legacy Core migration fallback
    }
  }

  restoreCredsFromBackupIfNeeded(): boolean {
    const credsPath = this.getCredsPath();
    const bakPath = this.getBackupPath();

    if (fs.existsSync(credsPath)) {
      try {
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = parseAuthCredsJson(raw);
        if (parsed.valid) {
          if (parsed.registered) {
            if (!fs.existsSync(bakPath)) {
              try {
                atomicWriteFileWithFsync(bakPath, raw);
              } catch {
                // Non-fatal backup heal
              }
            }
            if (this.backupRecoveryStatus === 'NONE') {
              this.backupRecoveryStatus = 'STANDBY';
            }
          }
          return false;
        }
      } catch {
        // Fall through to restore from backup
      }
    }

    if (!fs.existsSync(bakPath)) {
      if (fs.existsSync(credsPath)) {
        try {
          const raw = fs.readFileSync(credsPath, 'utf8');
          if (!parseAuthCredsJson(raw).valid) {
            this.backupRecoveryStatus = 'CORRUPT';
          }
        } catch {
          this.backupRecoveryStatus = 'CORRUPT';
        }
      }
      return false;
    }

    try {
      const bakRaw = fs.readFileSync(bakPath, 'utf8');
      const bakParsed = parseAuthCredsJson(bakRaw);
      if (bakParsed.valid && bakParsed.registered) {
        atomicWriteFileWithFsync(credsPath, bakRaw);
        this.backupRecoveryStatus = 'RESTORED_FROM_BACKUP';
        this.lastAuthSaveAtMs = Date.now();
        return true;
      }
    } catch {
      this.backupRecoveryStatus = 'CORRUPT';
    }
    return false;
  }

  hasCredsFile(): boolean {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    try {
      const stat = fs.statSync(credsPath);
      return stat.isFile() && stat.size > 10;
    } catch {
      return false;
    }
  }

  isRegisteredSession(): boolean {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    try {
      const parsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
      return parsed.registered;
    } catch {
      return false;
    }
  }

  async flushWrites(): Promise<void> {
    try {
      await this.saveWriteChain;
    } catch {
      // Ignore write chain error during flush; already guarded per-write.
    }
  }

  getStorageDiagnostics(): AuthStorageDiagnostics {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    const bakPath = this.getBackupPath();

    let readable = false;
    let writable = false;
    let authFilesCount = 0;
    let sessionPersisted = false;
    let sessionRegistered = false;
    let latestMtimeMs: number | null = this.lastAuthSaveAtMs;

    try {
      fs.accessSync(this.sessionDir, fs.constants.R_OK);
      readable = true;
      const files = fs.readdirSync(this.sessionDir);
      authFilesCount = files.filter((f) => f.endsWith('.json') || f.endsWith('.bak')).length;
    } catch {
      readable = false;
    }

    try {
      fs.accessSync(this.sessionDir, fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }

    if (fs.existsSync(credsPath)) {
      try {
        const stat = fs.statSync(credsPath);
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = parseAuthCredsJson(raw);
        if (parsed.valid) {
          sessionPersisted = true;
          sessionRegistered = parsed.registered;
          if (!latestMtimeMs || stat.mtimeMs > latestMtimeMs) {
            latestMtimeMs = Math.round(stat.mtimeMs);
          }
        }
      } catch {
        sessionPersisted = false;
      }
    }

    let backupStatus = this.backupRecoveryStatus;
    if (backupStatus === 'NONE' && fs.existsSync(bakPath)) {
      try {
        const bakParsed = parseAuthCredsJson(fs.readFileSync(bakPath, 'utf8'));
        backupStatus = bakParsed.valid && bakParsed.registered ? 'STANDBY' : 'CORRUPT';
      } catch {
        backupStatus = 'CORRUPT';
      }
    }

    return {
      sessionPersisted,
      sessionRegistered,
      authStorageReadable: readable,
      authStorageWritable: writable,
      authFilesCount,
      lastAuthSaveAtMs: latestMtimeMs,
      backupRecoveryStatus: backupStatus,
    };
  }

  acquireProcessLock(): void {
    if (this.activeLockOwned) return;
    const currentBootId = getKernelBootId();
    const currentInstanceId = String(process.env.CUYARA_RUNTIME_INSTANCE_ID ?? '').trim();

    if (fs.existsSync(this.lockFilePath)) {
      try {
        const raw = fs.readFileSync(this.lockFilePath, 'utf8');
        const parsed = JSON.parse(raw) as {
          pid?: number;
          bootId?: string;
          instanceId?: string;
        };
        const sameBoot =
          !parsed.bootId || !currentBootId || parsed.bootId === currentBootId;
        const differentExternalProcess =
          Boolean(parsed.pid) &&
          parsed.pid !== process.pid &&
          (!currentInstanceId || parsed.instanceId !== currentInstanceId);

        if (sameBoot && differentExternalProcess && parsed.pid) {
          try {
            process.kill(parsed.pid, 0);
            throw new Error(
              `Session directory already locked by active PID ${parsed.pid}. Stop the existing instance first.`
            );
          } catch (err) {
            if (err instanceof Error && err.message.includes('already locked')) {
              throw err;
            }
            // Stale lockfile from crashed/rebooted process — safe to reclaim.
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('already locked')) {
          throw err;
        }
      }
    }
    atomicWriteFileWithFsync(
      this.lockFilePath,
      JSON.stringify({
        pid: process.pid,
        bootId: currentBootId || undefined,
        instanceId: currentInstanceId || undefined,
        acquiredAtMs: Date.now(),
      })
    );
    this.activeLockOwned = true;
  }

  releaseProcessLock(): void {
    if (!this.activeLockOwned) return;
    this.activeLockOwned = false;
    try {
      if (fs.existsSync(this.lockFilePath)) {
        fs.unlinkSync(this.lockFilePath);
      }
    } catch {
      // Ignore cleanup errors.
    }
  }

  async loadMultiFileAuthState(): Promise<AuthStateHandle> {
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.restoreCredsFromBackupIfNeeded();
    const loadedEpoch = this.clearEpoch;
    const { state } = await useMultiFileAuthState(this.sessionDir);

    const atomicSaveCreds = async (): Promise<void> => {
      const runSave = this.saveWriteChain
        .catch(() => undefined)
        .then(async () => {
          if (loadedEpoch !== this.clearEpoch) {
            // Explicitly cleared session must never be overwritten by an older socket's creds.update
            return;
          }
          const credsPath = this.getCredsPath();
          const bakPath = this.getBackupPath();

          const memCreds = state.creds as unknown as {
            registered?: unknown;
            me?: { id?: unknown };
            account?: unknown;
          };
          const incomingRegistered =
            memCreds?.registered === true &&
            typeof memCreds?.me?.id === 'string' &&
            memCreds.me.id.trim().length > 0;
          const incomingHasIdentity =
            incomingRegistered ||
            Boolean(typeof memCreds?.me?.id === 'string' && memCreds.me.id.trim().length > 0) ||
            Boolean(memCreds?.account && typeof memCreds.account === 'object');

          if (fs.existsSync(credsPath)) {
            try {
              const diskParsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
              if (diskParsed.registered && !incomingRegistered) {
                // Strict anti-downgrade: never overwrite a registered session on disk with unregistered creds.
                return;
              }
              if (diskParsed.hasAccountIdentity && !incomingHasIdentity) {
                return;
              }
            } catch {
              if (this.restoreCredsFromBackupIfNeeded()) {
                return;
              }
            }
          }

          const serialized = JSON.stringify(state.creds, BufferJSON.replacer, 2);
          const parsedSerialized = parseAuthCredsJson(serialized);
          if (!parsedSerialized.valid) {
            this.restoreCredsFromBackupIfNeeded();
            return;
          }

          atomicWriteFileWithFsync(credsPath, serialized);
          this.lastAuthSaveAtMs = Date.now();
          if (parsedSerialized.registered) {
            atomicWriteFileWithFsync(bakPath, serialized);
            if (this.backupRecoveryStatus === 'NONE') {
              this.backupRecoveryStatus = 'STANDBY';
            }
          }
        });
      this.saveWriteChain = runSave;
      return runSave;
    };

    const rawKeys = state.keys;
    const atomicKeys: AuthStateHandle['state']['keys'] = {
      get: rawKeys.get.bind(rawKeys),
      set: async (data) => {
        const runKeyWrite = this.saveWriteChain
          .catch(() => undefined)
          .then(async () => {
            if (loadedEpoch !== this.clearEpoch) return;
            for (const category of Object.keys(data)) {
              const categoryMap = (data as Record<string, Record<string, unknown> | undefined>)[category];
              if (!categoryMap || typeof categoryMap !== 'object') continue;
              for (const id of Object.keys(categoryMap)) {
                const value = categoryMap[id];
                const fileName = fixBaileysKeyFileName(`${category}-${id}.json`);
                const targetPath = path.join(this.sessionDir, fileName);
                if (value) {
                  atomicWriteFileWithFsync(
                    targetPath,
                    JSON.stringify(value, BufferJSON.replacer)
                  );
                } else {
                  try {
                    if (fs.existsSync(targetPath)) {
                      fs.unlinkSync(targetPath);
                    }
                  } catch {
                    // Ignore key unlink error
                  }
                }
              }
            }
            this.lastAuthSaveAtMs = Date.now();
          });
        this.saveWriteChain = runKeyWrite;
        return runKeyWrite;
      },
    };

    return {
      state: {
        creds: state.creds,
        keys: atomicKeys,
      },
      saveCreds: atomicSaveCreds,
      sessionDirectory: this.sessionDir,
    };
  }

  clearPendingUnregisteredCredsIfCorrupt(): boolean {
    // Always attempt backup recovery FIRST so a valid registered session is never lost.
    if (this.restoreCredsFromBackupIfNeeded()) {
      return false;
    }
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    let raw = '';
    try {
      raw = fs.readFileSync(credsPath, 'utf8');
    } catch {
      // Do NOT wipe auth files on transient filesystem read/permission error.
      return false;
    }
    const parsed = parseAuthCredsJson(raw);
    if (parsed.valid && (parsed.registered || parsed.hasAccountIdentity)) {
      return false;
    }
    if (!parsed.valid || !parsed.registered) {
      // Safe to clear half-finished unregistered pairing artifact when no account identity or registered backup exists.
      this.clearAllAuthFiles();
      return true;
    }
    return false;
  }

  clearAllAuthFiles(): void {
    this.clearEpoch += 1;
    this.backupRecoveryStatus = 'NONE';
    if (fs.existsSync(this.sessionDir)) {
      fs.rmSync(this.sessionDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this.sessionDir, { recursive: true });
  }
}
