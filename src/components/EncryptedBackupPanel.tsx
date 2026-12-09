import React, { useEffect, useState } from 'react';
import {
  createEncryptedSessionBackup,
  decryptSessionBackup,
  formatBackupFilename,
  MIN_BACKUP_PASSPHRASE_LENGTH,
  validateBackupPassphrase,
  type BackupScope,
  type RestoreMergeMode,
  type SessionBackupPayload,
} from '../core/sessionBackup';
import type {
  AccessControlRule,
  ScheduledTask,
  V2PluginDeclaration,
  WhatsAppAccount,
} from '../core/types';
import { formatIndonesianDateTime } from '../core/timeFormat';
import {
  ShieldAlert,
  Download,
  Upload,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  Copy,
  Check,
  FileKey2,
  RefreshCw,
} from 'lucide-react';

interface EncryptedBackupPanelProps {
  accounts: WhatsAppAccount[];
  accessRules: AccessControlRule[];
  tasks: ScheduledTask[];
  plugins: V2PluginDeclaration[];
  onRestoreBackup: (payload: SessionBackupPayload, mode: RestoreMergeMode) => void;
  onBackupExportedLog: (accountCount: number) => void;
}

export const EncryptedBackupPanel: React.FC<EncryptedBackupPanelProps> = ({
  accounts,
  accessRules,
  tasks,
  plugins,
  onRestoreBackup,
  onBackupExportedLog,
}) => {
  // Export state
  const [scope, setScope] = useState<BackupScope>('ALL_ACCOUNTS');
  const [targetAccountId, setTargetAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [includeWorkspaceRules, setIncludeWorkspaceRules] = useState(true);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportPassphraseConfirm, setExportPassphraseConfirm] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [lastEncryptedJson, setLastEncryptedJson] = useState<string | null>(null);
  const [copiedBackupJson, setCopiedBackupJson] = useState(false);

  // Restore state
  const [restoreInputMode, setRestoreInputMode] = useState<'FILE' | 'PASTE'>('FILE');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [rawBackupText, setRawBackupText] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [showRestorePass, setShowRestorePass] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [decryptedPreview, setDecryptedPreview] = useState<SessionBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMergeMode>('MERGE');
  const [restoreSuccess, setRestoreSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === targetAccountId)) {
      setTargetAccountId(accounts[0].id);
    }
  }, [accounts, targetAccountId]);

  const handleExportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportError(null);
    setExportSuccess(null);

    const passError = validateBackupPassphrase(exportPassphrase);
    if (passError) {
      setExportError(passError);
      return;
    }
    if (exportPassphrase !== exportPassphraseConfirm) {
      setExportError('Konfirmasi passphrase tidak cocok. Periksa kembali agar backup bisa dipulihkan nanti.');
      return;
    }
    if (accounts.length === 0) {
      setExportError('Belum ada akun sesi yang tersedia untuk di-backup.');
      return;
    }

    setExportBusy(true);
    try {
      const nowMs = Date.now();
      const envelope = await createEncryptedSessionBackup({
        passphrase: exportPassphrase,
        accounts,
        scope,
        targetAccountId,
        accessRules,
        tasks,
        plugins,
        includeWorkspaceRules,
        nowMs,
      });

      const serialized = JSON.stringify(envelope, null, 2);
      setLastEncryptedJson(serialized);

      const filename = formatBackupFilename(nowMs);
      if (typeof document !== 'undefined') {
        const blob = new Blob([serialized], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
      }

      onBackupExportedLog(envelope.accountCount);
      setExportSuccess(
        `Backup terenkripsi berhasil dibuat (${envelope.accountCount} akun) dan diunduh sebagai ${filename}.`
      );
      setExportPassphrase('');
      setExportPassphraseConfirm('');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengenkripsi backup sesi.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleCopyEncryptedJson = () => {
    if (!lastEncryptedJson) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(lastEncryptedJson).catch(() => undefined);
    }
    setCopiedBackupJson(true);
    window.setTimeout(() => setCopiedBackupJson(false), 1800);
  };

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    setRestoreSuccess(null);
    setDecryptedPreview(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFileName(null);
      setRawBackupText('');
      return;
    }
    setSelectedFileName(file.name);
    try {
      const content = await file.text();
      setRawBackupText(content);
    } catch {
      setRestoreError('Gagal membaca file backup dari perangkat.');
      setRawBackupText('');
    }
  };

  const handleDecryptPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreError(null);
    setRestoreSuccess(null);
    setDecryptedPreview(null);

    if (!rawBackupText.trim()) {
      setRestoreError('Pilih file backup (.cuyara.json / .json) atau tempel teks JSON backup terlebih dahulu.');
      return;
    }
    if (!restorePassphrase) {
      setRestoreError('Passphrase wajib dimasukkan untuk membuka dan memulihkan sesi.');
      return;
    }

    setRestoreBusy(true);
    try {
      const payload = await decryptSessionBackup(rawBackupText.trim(), restorePassphrase);
      setDecryptedPreview(payload);
    } catch (err) {
      setRestoreError(
        err instanceof Error
          ? err.message
          : 'Passphrase salah atau file backup tidak valid.'
      );
    } finally {
      setRestoreBusy(false);
    }
  };

  const handleConfirmRestore = () => {
    if (!decryptedPreview) return;
    onRestoreBackup(decryptedPreview, restoreMode);
    const restoredCount = decryptedPreview.accounts.length;
    setRestoreSuccess(
      `Berhasil memulihkan ${restoredCount} sesi akun (${
        restoreMode === 'MERGE' ? 'Mode Gabungkan' : 'Mode Ganti Semua'
      }).`
    );
    setDecryptedPreview(null);
    setRestorePassphrase('');
    setRawBackupText('');
    setSelectedFileName(null);
  };

  return (
    <section
      id="encrypted-session-backup"
      className="rounded-xl border border-[#E92E9A]/35 bg-[#141217] p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <FileKey2 className="mt-0.5 h-5 w-5 shrink-0 text-[#E92E9A]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Backup &amp; Pemulihan Sesi Terenkripsi (Passphrase)
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#AAA1AC]">
              Simpan cadangan sesi terenkripsi lokal (AES-256-GCM + PBKDF2-SHA256) agar aman saat pindah HP atau aplikasi terhapus tanpa sengaja. Pemulihan wajib memasukkan passphrase.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-md border border-[#35C98A]/40 bg-[#35C98A]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#35C98A] whitespace-nowrap">
          AES-256-GCM · 250k PBKDF2
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Export / Create Encrypted Backup */}
        <form
          onSubmit={handleExportBackup}
          className="flex flex-col justify-between space-y-4 rounded-xl border border-[#302833] bg-[#09090B]/80 p-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#F6F2F6]">
                1. Buat Backup Terenkripsi
              </h3>
              <span className="text-[11px] text-[#AAA1AC]">{accounts.length} akun tersedia</span>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#AAA1AC]">Cakupan Backup</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope('ALL_ACCOUNTS')}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    scope === 'ALL_ACCOUNTS'
                      ? 'border-[#E92E9A] bg-[#E92E9A]/15 text-[#F6F2F6]'
                      : 'border-[#302833] bg-[#141217] text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  Semua Akun ({accounts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('SINGLE_ACCOUNT')}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    scope === 'SINGLE_ACCOUNT'
                      ? 'border-[#E92E9A] bg-[#E92E9A]/15 text-[#F6F2F6]'
                      : 'border-[#302833] bg-[#141217] text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  1 Akun Spesifik
                </button>
              </div>
            </div>

            {scope === 'SINGLE_ACCOUNT' ? (
              <div>
                <label
                  htmlFor="backup-target-account"
                  className="block text-xs font-medium text-[#AAA1AC]"
                >
                  Pilih Akun yang Di-backup
                </label>
                <select
                  id="backup-target-account"
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.label} ({acc.id})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#F6F2F6]">
                <input
                  type="checkbox"
                  checked={includeWorkspaceRules}
                  onChange={(e) => setIncludeWorkspaceRules(e.target.checked)}
                  className="h-4 w-4 accent-[#E92E9A]"
                />
                <span>Sertakan Access Control, Scheduler &amp; status Plugin</span>
              </label>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="backup-export-passphrase"
                  className="block text-xs font-medium text-[#AAA1AC]"
                >
                  Passphrase Enkripsi (min. {MIN_BACKUP_PASSPHRASE_LENGTH} karakter)
                </label>
                <button
                  type="button"
                  onClick={() => setShowExportPass((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#AAA1AC] hover:text-[#F6F2F6]"
                >
                  {showExportPass ? (
                    <>
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                      <span>Sembunyikan</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span>Tampilkan</span>
                    </>
                  )}
                </button>
              </div>
              <input
                id="backup-export-passphrase"
                type={showExportPass ? 'text' : 'password'}
                value={exportPassphrase}
                onChange={(e) => setExportPassphrase(e.target.value)}
                placeholder="Masukkan passphrase kuat yang mudah Anda ingat"
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/50 focus:border-[#E92E9A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="backup-export-passphrase-confirm"
                className="block text-xs font-medium text-[#AAA1AC]"
              >
                Konfirmasi Passphrase
              </label>
              <input
                id="backup-export-passphrase-confirm"
                type={showExportPass ? 'text' : 'password'}
                value={exportPassphraseConfirm}
                onChange={(e) => setExportPassphraseConfirm(e.target.value)}
                placeholder="Ketik ulang passphrase"
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/50 focus:border-[#E92E9A] focus:outline-none"
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[#F0B44D]/30 bg-[#F0B44D]/5 p-3 text-[11px] leading-relaxed text-[#AAA1AC]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F0B44D]" aria-hidden="true" />
              <span>
                Passphrase tidak pernah disimpan di server atau di file backup. Jika passphrase lupa, file backup tidak dapat didekripsi.
              </span>
            </div>

            {exportError && (
              <p role="alert" className="text-xs font-medium text-[#F06476]">
                {exportError}
              </p>
            )}
            {exportSuccess && (
              <p className="text-xs font-medium text-[#35C98A]">{exportSuccess}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="submit"
              disabled={exportBusy || accounts.length === 0}
              className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exportBusy ? 'Mengenkripsi...' : 'Enkripsi & Unduh Backup'}</span>
            </button>

            {lastEncryptedJson && (
              <button
                type="button"
                onClick={handleCopyEncryptedJson}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-2 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
              >
                {copiedBackupJson ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
                    <span>JSON Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salin Teks Backup</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Import / Restore Encrypted Backup */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[#302833] bg-[#09090B]/80 p-5">
          <form onSubmit={handleDecryptPreview} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#F6F2F6]">
                2. Pulihkan Sesi dari Backup
              </h3>
              <div className="inline-flex rounded-md border border-[#302833] bg-[#141217] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRestoreInputMode('FILE')}
                  className={`rounded px-2 py-1 font-medium ${
                    restoreInputMode === 'FILE'
                      ? 'bg-[#E92E9A] text-[#F6F2F6]'
                      : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  Pilih File
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreInputMode('PASTE')}
                  className={`rounded px-2 py-1 font-medium ${
                    restoreInputMode === 'PASTE'
                      ? 'bg-[#E92E9A] text-[#F6F2F6]'
                      : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  Tempel JSON
                </button>
              </div>
            </div>

            {restoreInputMode === 'FILE' ? (
              <div>
                <label
                  htmlFor="backup-restore-file"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#302833] bg-[#141217] px-4 py-4 text-center transition-colors hover:border-[#E92E9A]/60"
                >
                  <Upload className="h-5 w-5 text-[#E92E9A]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#F6F2F6]">
                    {selectedFileName
                      ? `File terpilih: ${selectedFileName}`
                      : 'Pilih file .cuyara.json / .json dari perangkat'}
                  </span>
                  <span className="text-[11px] text-[#AAA1AC]">
                    File didekripsi lokal di perangkat ini — tidak dikirim ke server.
                  </span>
                </label>
                <input
                  id="backup-restore-file"
                  type="file"
                  accept=".json,.cuyara,application/json"
                  onChange={handleBackupFileChange}
                  className="sr-only"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="backup-restore-paste"
                  className="block text-xs font-medium text-[#AAA1AC]"
                >
                  Tempel Isi JSON Backup Terenkripsi
                </label>
                <textarea
                  id="backup-restore-paste"
                  rows={4}
                  value={rawBackupText}
                  onChange={(e) => {
                    setRawBackupText(e.target.value);
                    setDecryptedPreview(null);
                    setRestoreError(null);
                    setRestoreSuccess(null);
                  }}
                  placeholder='{"format":"CUYARA_ENCRYPTED_SESSION_BACKUP",...}'
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 font-mono text-[11px] text-[#F6F2F6] placeholder-[#AAA1AC]/40 focus:border-[#E92E9A] focus:outline-none"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="backup-restore-passphrase"
                  className="block text-xs font-medium text-[#AAA1AC]"
                >
                  Passphrase Pemulihan (Wajib)
                </label>
                <button
                  type="button"
                  onClick={() => setShowRestorePass((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#AAA1AC] hover:text-[#F6F2F6]"
                >
                  {showRestorePass ? (
                    <>
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                      <span>Sembunyikan</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span>Tampilkan</span>
                    </>
                  )}
                </button>
              </div>
              <input
                id="backup-restore-passphrase"
                type={showRestorePass ? 'text' : 'password'}
                value={restorePassphrase}
                onChange={(e) => setRestorePassphrase(e.target.value)}
                placeholder="Masukkan passphrase yang dipakai saat membuat backup"
                autoComplete="current-password"
                className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/50 focus:border-[#E92E9A] focus:outline-none"
              />
            </div>

            {restoreError && (
              <p role="alert" className="text-xs font-medium text-[#F06476]">
                {restoreError}
              </p>
            )}
            {restoreSuccess && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#35C98A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{restoreSuccess}</span>
              </p>
            )}

            {!decryptedPreview && (
              <button
                type="submit"
                disabled={restoreBusy}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E92E9A]/60 bg-[#1C1720] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#E92E9A]/20 disabled:opacity-50"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                <span>
                  {restoreBusy ? 'Memverifikasi Passphrase...' : 'Dekripsi & Cek Isi Backup'}
                </span>
              </button>
            )}
          </form>

          {decryptedPreview && (
            <div className="space-y-3 rounded-lg border border-[#35C98A]/40 bg-[#141217] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#35C98A]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Passphrase Terverifikasi</span>
                </div>
                <span className="font-mono text-[11px] text-[#AAA1AC]">
                  {formatIndonesianDateTime(decryptedPreview.exportedAtMs)}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-[#AAA1AC]">
                <p>
                  Akun ditemukan:{' '}
                  <strong className="text-[#F6F2F6]">{decryptedPreview.accounts.length}</strong>
                  {decryptedPreview.accessRules
                    ? ` · Access Rules: ${decryptedPreview.accessRules.length}`
                    : ''}
                  {decryptedPreview.tasks ? ` · Scheduler: ${decryptedPreview.tasks.length}` : ''}
                </p>
                <ul className="space-y-1 rounded border border-[#302833] bg-[#09090B] p-2.5 font-mono text-[11px]">
                  {decryptedPreview.accounts.map((acc) => (
                    <li key={acc.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#F6F2F6]">
                        {acc.label} ({acc.id})
                      </span>
                      <span className="shrink-0 text-[#AAA1AC]">
                        {acc.sessionPresent ? 'Session Ready' : 'Perlu Pairing'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#AAA1AC]">
                  Mode Pemulihan
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRestoreMode('MERGE')}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-medium ${
                      restoreMode === 'MERGE'
                        ? 'border-[#35C98A] bg-[#35C98A]/15 text-[#F6F2F6]'
                        : 'border-[#302833] bg-[#09090B] text-[#AAA1AC]'
                    }`}
                  >
                    Gabungkan (Merge)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestoreMode('REPLACE')}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-medium ${
                      restoreMode === 'REPLACE'
                        ? 'border-[#F0B44D] bg-[#F0B44D]/15 text-[#F6F2F6]'
                        : 'border-[#302833] bg-[#09090B] text-[#AAA1AC]'
                    }`}
                  >
                    Ganti Semua (Replace)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="cuyara-btn-interactive inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#35C98A] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#35C98A]/90"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pulihkan Sesi Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDecryptedPreview(null)}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-2 text-xs font-medium text-[#AAA1AC] hover:text-[#F6F2F6]"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
