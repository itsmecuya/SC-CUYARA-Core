import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';

const MASTER_KEY_FILE = '.cuyara_master.key';

export class SecretCrypto {
  private readonly keyBuffer: Buffer;

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });

    const keystoreB64 = (process.env.CUYARA_KEYSTORE_MASTER_KEY || '').trim();
    if (keystoreB64.length > 0) {
      try {
        const decoded = Buffer.from(keystoreB64, 'base64');
        if (decoded.length === 32) {
          this.keyBuffer = decoded;
          return;
        }
      } catch {
        // Fallback to env/file key below
      }
    }

    const envSecret = (process.env.CUYARA_SECRET_KEY || '').trim();
    if (envSecret.length > 0) {
      this.keyBuffer = crypto.scryptSync(envSecret, 'cuyara-core-secret-salt-v1', 32);
      return;
    }

    const keyFilePath = resolveSafeSubpath(resolvedRoot, MASTER_KEY_FILE);
    if (fs.existsSync(keyFilePath)) {
      try {
        const raw = fs.readFileSync(keyFilePath, 'utf8').trim();
        const decoded = Buffer.from(raw, 'base64');
        if (decoded.length === 32) {
          this.keyBuffer = decoded;
          return;
        }
      } catch {
        // Regenerate if unreadable/corrupt
      }
    }

    const generated = crypto.randomBytes(32);
    const tmpPath = `${keyFilePath}.tmp`;
    fs.writeFileSync(tmpPath, generated.toString('base64'), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, keyFilePath);
    try {
      fs.chmodSync(keyFilePath, 0o600);
    } catch {
      // Ignore chmod issues on filesystems without POSIX permissions
    }
    this.keyBuffer = generated;
  }

  static decryptWithFallbackKeyFile(storageRootDir: string, payload: string): string | null {
    try {
      const keyFilePath = resolveSafeSubpath(path.resolve(storageRootDir), MASTER_KEY_FILE);
      if (!fs.existsSync(keyFilePath)) return null;
      const raw = fs.readFileSync(keyFilePath, 'utf8').trim();
      const decoded = Buffer.from(raw, 'base64');
      if (decoded.length !== 32) return null;
      const parts = String(payload ?? '').trim().split(':');
      if (parts.length !== 4 || parts[0] !== 'v1') return null;
      const iv = Buffer.from(parts[1], 'hex');
      const tag = Buffer.from(parts[2], 'hex');
      const ciphertext = Buffer.from(parts[3], 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', decoded, iv);
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  encrypt(plainText: string): string {
    const clean = String(plainText ?? '');
    if (!clean) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.keyBuffer, iv);
    const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(payload: string): string {
    const clean = String(payload ?? '').trim();
    if (!clean) return '';
    const parts = clean.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new Error('Format secret terenkripsi tidak valid.');
    }
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const ciphertext = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.keyBuffer, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  }

  static maskSecret(raw: string): string {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return '';
    if (trimmed.length <= 8) return '••••••••';
    return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
  }
}
