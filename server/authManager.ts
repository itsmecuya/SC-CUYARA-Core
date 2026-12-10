import fs from 'node:fs';
import path from 'node:path';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { atomicWriteFileWithFsync, parseAuthCredsJson } from './connectionResilience.ts';

export interface AuthStateHandle {
  state: Awaited<ReturnType<typeof useMultiFileAuthState>>['state'];
  saveCreds: Awaited<ReturnType<typeof useMultiFileAuthState>>['saveCreds'];
  sessionDirectory: string;
}

export class AuthSessionManager {
  private readonly sessionDir: string;
  private readonly lockFilePath: string;
  private activeLockOwned = false;
  private saveWriteChain: Promise<void> = Promise.resolve();
  private clearEpoch = 0;

  constructor(storageRootDir: string, namespace = 'default') {
    const cleanNamespace = namespace.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    const relativeSession =
      cleanNamespace === 'default'
        ? 'auth_info_baileys'
        : path.join('sessions', cleanNamespace, 'auth_info_baileys');
    this.sessionDir = resolveSafeSubpath(storageRootDir, relativeSession);
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.lockFilePath = resolveSafeSubpath(storageRootDir, `session-${cleanNamespace}.lock`);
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

  restoreCredsFromBackupIfNeeded(): boolean {
    const credsPath = this.getCredsPath();
    const bakPath = this.getBackupPath();

    if (fs.existsSync(credsPath)) {
      try {
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = parseAuthCredsJson(raw);
        if (parsed.valid) {
          // Heal missing backup lazily if primary creds.json is registered & valid.
          if (parsed.registered && !fs.existsSync(bakPath)) {
            try {
              atomicWriteFileWithFsync(bakPath, raw);
            } catch {
              // Non-fatal backup heal
            }
          }
          return false;
        }
      } catch {
        // Fall through to restore from backup
      }
    }

    if (!fs.existsSync(bakPath)) {
      return false;
    }

    try {
      const bakRaw = fs.readFileSync(bakPath, 'utf8');
      const bakParsed = parseAuthCredsJson(bakRaw);
      if (bakParsed.valid && bakParsed.registered) {
        atomicWriteFileWithFsync(credsPath, bakRaw);
        return true;
      }
    } catch {
      // Ignore corrupt backup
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

  acquireProcessLock(): void {
    if (this.activeLockOwned) return;
    if (fs.existsSync(this.lockFilePath)) {
      try {
        const raw = fs.readFileSync(this.lockFilePath, 'utf8');
        const parsed = JSON.parse(raw) as { pid?: number };
        if (parsed.pid && parsed.pid !== process.pid) {
          try {
            process.kill(parsed.pid, 0);
            throw new Error(
              `Session directory already locked by active PID ${parsed.pid}. Stop the existing instance first.`
            );
          } catch (err) {
            if (err instanceof Error && err.message.includes('already locked')) {
              throw err;
            }
            // Stale lockfile from crashed process — safe to reclaim.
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
      JSON.stringify({ pid: process.pid, acquiredAtMs: Date.now() })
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
    const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);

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
          };
          const incomingRegistered =
            memCreds?.registered === true &&
            typeof memCreds?.me?.id === 'string' &&
            memCreds.me.id.trim().length > 0;

          if (!incomingRegistered && fs.existsSync(credsPath)) {
            try {
              const diskParsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
              if (diskParsed.registered) {
                // Guard against accidental downgrade of a registered session on disk.
                return;
              }
            } catch {
              // Restore backup before giving up
              if (this.restoreCredsFromBackupIfNeeded()) {
                return;
              }
            }
          }

          await saveCreds();

          if (fs.existsSync(credsPath)) {
            const raw = fs.readFileSync(credsPath, 'utf8');
            const parsed = parseAuthCredsJson(raw);
            if (parsed.valid) {
              atomicWriteFileWithFsync(credsPath, raw);
              if (parsed.registered) {
                atomicWriteFileWithFsync(bakPath, raw);
              }
            } else {
              this.restoreCredsFromBackupIfNeeded();
            }
          }
        });
      this.saveWriteChain = runSave;
      return runSave;
    };

    return {
      state,
      saveCreds: atomicSaveCreds,
      sessionDirectory: this.sessionDir,
    };
  }

  clearPendingUnregisteredCredsIfCorrupt(): boolean {
    // Always attempt backup recovery FIRST so a valid registered session is never lost if creds.json got truncated.
    if (this.restoreCredsFromBackupIfNeeded()) {
      return false;
    }
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    try {
      const parsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
      if (parsed.valid && parsed.registered) {
        return false;
      }
      if (parsed.valid && !parsed.registered) {
        // Fresh unregistered pairing artifacts from an aborted pairing attempt can block new QR/pairing codes cleanly;
        // do NOT wipe if registered === true.
        this.clearAllAuthFiles();
        return true;
      }
      if (!parsed.valid) {
        this.clearAllAuthFiles();
        return true;
      }
      return false;
    } catch {
      this.clearAllAuthFiles();
      return true;
    }
  }

  clearAllAuthFiles(): void {
    this.clearEpoch += 1;
    if (fs.existsSync(this.sessionDir)) {
      fs.rmSync(this.sessionDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this.sessionDir, { recursive: true });
  }
}
