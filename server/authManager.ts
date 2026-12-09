import fs from 'node:fs';
import path from 'node:path';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';

export interface AuthStateHandle {
  state: Awaited<ReturnType<typeof useMultiFileAuthState>>['state'];
  saveCreds: Awaited<ReturnType<typeof useMultiFileAuthState>>['saveCreds'];
  sessionDirectory: string;
}

export class AuthSessionManager {
  private readonly sessionDir: string;
  private readonly lockFilePath: string;
  private activeLockOwned = false;

  constructor(storageRootDir: string, namespace = 'default') {
    const cleanNamespace = namespace.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    const relativeSession =
      cleanNamespace === 'default'
        ? 'auth_info_baileys'
        : path.join('sessions', cleanNamespace, 'auth_info_baileys');
    this.sessionDir = resolveSafeSubpath(storageRootDir, relativeSession);
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.lockFilePath = resolveSafeSubpath(storageRootDir, `session-${cleanNamespace}.lock`);
  }

  getSessionDirectory(): string {
    return this.sessionDir;
  }

  hasCredsFile(): boolean {
    const credsPath = path.join(this.sessionDir, 'creds.json');
    if (!fs.existsSync(credsPath)) return false;
    try {
      const stat = fs.statSync(credsPath);
      return stat.isFile() && stat.size > 10;
    } catch {
      return false;
    }
  }

  isRegisteredSession(): boolean {
    const credsPath = path.join(this.sessionDir, 'creds.json');
    if (!fs.existsSync(credsPath)) return false;
    try {
      const raw = JSON.parse(fs.readFileSync(credsPath, 'utf8')) as {
        registered?: boolean;
        me?: { id?: string };
      };
      return Boolean(raw.registered && raw.me?.id);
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
    fs.writeFileSync(
      this.lockFilePath,
      JSON.stringify({ pid: process.pid, acquiredAtMs: Date.now() }),
      'utf8'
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
    const { state, saveCreds } = await useMultiFileAuthState(this.sessionDir);
    return {
      state,
      saveCreds,
      sessionDirectory: this.sessionDir,
    };
  }

  clearPendingUnregisteredCredsIfCorrupt(): boolean {
    // Only clear if creds.json exists AND is neither registered nor parseable
    const credsPath = path.join(this.sessionDir, 'creds.json');
    if (!fs.existsSync(credsPath)) return false;
    try {
      const parsed = JSON.parse(fs.readFileSync(credsPath, 'utf8')) as {
        registered?: boolean;
        me?: { id?: string };
      };
      if (parsed && parsed.registered === true && parsed.me?.id) {
        return false;
      }
      if (parsed && parsed.registered === false) {
        // Fresh unregistered pairing artifacts from an aborted pairing attempt can block new QR/pairing codes cleanly;
        // do NOT wipe if registered === true.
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
    if (fs.existsSync(this.sessionDir)) {
      fs.rmSync(this.sessionDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this.sessionDir, { recursive: true });
  }
}
