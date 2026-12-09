import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  Share2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  BotLanguage,
  ConfigMigrationApplySummary,
  ConfigMigrationExportResult,
  ConfigMigrationPreviewReport,
  MigrationConflictStrategy,
  MigrationSectionId,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  extractMigrationEnvelopeFromText,
  getAllMigrationSections,
  getEssentialMigrationSections,
  MIGRATION_CONFLICT_STRATEGIES,
  MIGRATION_SECTION_CATALOG,
  requiresPassphraseForEnvelope,
  summarizePreviewSelection,
  validateMigrationPassphrase,
} from '../core/migrationHelpers';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CoreActionButton,
  CoreCard,
  CoreErrorBanner,
  CoreSectionHeader,
  CoreStatTile,
  CoreStatusTag,
} from './CorePrimitives';

interface EncryptedConfigMigrationPanelProps {
  language?: BotLanguage;
  onSyncConfigState?: () => Promise<void> | void;
}

export const EncryptedConfigMigrationPanel: React.FC<EncryptedConfigMigrationPanelProps> = ({
  language = 'id',
  onSyncConfigState,
}) => {
  const isId = language === 'id';
  const [subMode, setSubMode] = useState<'export' | 'import'>('export');

  // Export state
  const [exportSections, setExportSections] = useState<MigrationSectionId[]>(
    getAllMigrationSections()
  );
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportConfirmPassphrase, setExportConfirmPassphrase] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ConfigMigrationExportResult | null>(null);
  const [copiedBundle, setCopiedBundle] = useState(false);

  // Import state
  const [rawImportText, setRawImportText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [showImportPass, setShowImportPass] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [previewReport, setPreviewReport] = useState<ConfigMigrationPreviewReport | null>(null);
  const [selectedImportSections, setSelectedImportSections] = useState<MigrationSectionId[]>([]);
  const [conflictStrategy, setConflictStrategy] =
    useState<MigrationConflictStrategy>('SKIP_EXISTING');
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);
  const [applySummary, setApplySummary] = useState<ConfigMigrationApplySummary | null>(null);

  const toggleExportSection = (id: MigrationSectionId) => {
    setExportSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleImportSection = (id: MigrationSectionId) => {
    setSelectedImportSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownloadJson = (result: ConfigMigrationExportResult) => {
    const json = JSON.stringify(result.envelope, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportError(null);
    if (exportSections.length === 0) {
      setExportError(
        isId ? 'Pilih minimal 1 bagian konfigurasi untuk diekspor.' : 'Select at least 1 section.'
      );
      return;
    }
    const passErr = validateMigrationPassphrase(exportPassphrase, exportConfirmPassphrase, true);
    if (passErr) {
      setExportError(passErr);
      return;
    }
    setExporting(true);
    try {
      const res = await controlApiClient.exportConfigMigration(exportPassphrase, exportSections);
      setExportResult(res);
      handleDownloadJson(res);
      setExportPassphrase('');
      setExportConfirmPassphrase('');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal mengekspor bundel migrasi terenkripsi.'
            : 'Failed to export encrypted migration bundle.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyExportedEnvelope = async () => {
    if (!exportResult) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(exportResult.envelope, null, 2));
      setCopiedBundle(true);
      window.setTimeout(() => setCopiedBundle(false), 2200);
    } catch {
      setExportError('Clipboard tidak tersedia. Gunakan tombol Unduh Ulang.');
    }
  };

  const canShareBundle =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShareExportedBundle = async () => {
    if (!exportResult || !canShareBundle) return;
    const json = JSON.stringify(exportResult.envelope, null, 2);
    try {
      const file = new File([json], exportResult.fileName, { type: 'application/json' });
      const navWithFiles = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (navWithFiles.canShare?.({ files: [file] })) {
        await navigator.share({
          title: exportResult.fileName,
          files: [file],
        });
      } else {
        await navigator.share({
          title: exportResult.fileName,
          text: json,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setExportError(
        isId
          ? 'Berbagi berkas tidak didukung pada browser/WebView ini. Gunakan Unduh atau Salin JSON.'
          : 'Native share is unavailable here. Use Download or Copy JSON.'
      );
    }
  };

  const handleImportFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setImportError(null);
    setPreviewReport(null);
    setApplySummary(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImportText(reader.result);
      }
    };
    reader.onerror = () => {
      setImportError(isId ? 'Gagal membaca berkas yang dipilih.' : 'Failed to read selected file.');
    };
    reader.readAsText(file);
  };

  const handlePreviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setApplySummary(null);
    const { parsed, error } = extractMigrationEnvelopeFromText(rawImportText);
    if (error || !parsed) {
      setImportError(error);
      return;
    }
    if (requiresPassphraseForEnvelope(parsed) && importPassphrase.trim().length < 8) {
      setImportError(
        isId
          ? 'Berkas migrasi terenkripsi memerlukan passphrase dekripsi (minimal 8 karakter).'
          : 'Encrypted bundle requires decryption passphrase (minimum 8 characters).'
      );
      return;
    }
    setPreviewing(true);
    try {
      const report = await controlApiClient.previewConfigMigration(
        parsed,
        importPassphrase.trim() ? importPassphrase : undefined
      );
      setPreviewReport(report);
      setSelectedImportSections(report.availableSections.map((s) => s.section));
    } catch (err) {
      setPreviewReport(null);
      setImportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal memvalidasi atau mendekripsi berkas migrasi.'
            : 'Failed to validate or decrypt migration bundle.'
      );
    } finally {
      setPreviewing(false);
    }
  };

  const handleConfirmApply = async () => {
    if (!previewReport) return;
    const { parsed, error } = extractMigrationEnvelopeFromText(rawImportText);
    if (error || !parsed) {
      setImportError(error);
      setConfirmApplyOpen(false);
      return;
    }
    setApplying(true);
    setImportError(null);
    try {
      const summary = await controlApiClient.importConfigMigration({
        envelopeOrPayload: parsed,
        passphrase: importPassphrase.trim() ? importPassphrase : undefined,
        conflictStrategy,
        selectedSections: selectedImportSections,
      });
      setApplySummary(summary);
      setConfirmApplyOpen(false);
      setImportPassphrase('');
      if (onSyncConfigState) {
        await onSyncConfigState();
      }
    } catch (err) {
      setConfirmApplyOpen(false);
      setImportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal menerapkan migrasi konfigurasi.'
            : 'Failed to apply configuration migration.'
      );
    } finally {
      setApplying(false);
    }
  };

  const previewSummary = useMemo(() => {
    if (!previewReport) return null;
    return summarizePreviewSelection(previewReport, selectedImportSections);
  }, [previewReport, selectedImportSections]);

  return (
    <div className="space-y-5">
      {/* Security & Isolation Guarantee */}
      <CoreCard>
        <CoreSectionHeader
          title={
            isId
              ? 'Migrasi Konfigurasi Terenkripsi (CUYARA Core)'
              : 'Encrypted Configuration Migration'
          }
          subtitle={
            isId
              ? 'Pindahkan pengaturan bot, template, forwarding, grup, dan workflow secara aman dengan enkripsi AES-256-GCM + scrypt. Mendukung berkas Core dan impor satu arah dari backup konfigurasi Lite.'
              : 'Safely migrate bot settings, templates, forwarding, group rules, and workflows using AES-256-GCM + scrypt encryption.'
          }
          action={
            <CoreStatusTag
              tone="emerald"
              icon={<Lock className="h-3.5 w-3.5 shrink-0" />}
              label="AES-256-GCM · No Session"
            />
          }
        />

        <div className="mt-4 rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/8 p-3.5 text-xs text-[#CBD5E1] flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-[#22D3EE]">
              {isId
                ? 'Jaminan Isolasi Sesi & Kredensial Sensitif'
                : 'Session & Secret Isolation Guarantee'}
            </p>
            <p className="leading-relaxed text-[#94A3B8]">
              {isId
                ? 'Sesi WhatsApp (auth_info_baileys / creds.json), token lokal, hash PIN Owner, webhook secret, dan API key TIDAK PERNAH diekspor maupun diimpor. Setelah impor, akun Core Anda tetap memakai sesi pairing mandiri.'
                : 'WhatsApp sessions (auth_info_baileys), local tokens, Owner PIN hashes, webhook secrets, and API keys are NEVER exported or imported.'}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubMode('export')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'export'
                ? 'bg-[#10B981] text-[#052E16]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Ekspor Konfigurasi' : 'Export Configuration'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('import')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${
              subMode === 'import'
                ? 'bg-[#06B6D4] text-[#042F2E]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Impor & Preview Konflik' : 'Import & Preview Conflicts'}</span>
          </button>
        </div>
      </CoreCard>

      {/* EXPORT FLOW */}
      {subMode === 'export' && (
        <CoreCard>
          <form onSubmit={(e) => void handleExportSubmit(e)} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9]">
                  {isId
                    ? '1. Pilih Bagian Konfigurasi Yang Akan Diekspor'
                    : '1. Select Sections to Export'}
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  {exportSections.length} / {MIGRATION_SECTION_CATALOG.length}{' '}
                  {isId ? 'bagian dipilih' : 'sections selected'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections(getEssentialMigrationSections())}
                >
                  {isId ? 'Konfigurasi Inti' : 'Essentials'}
                </CoreActionButton>
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections(getAllMigrationSections())}
                >
                  {isId ? 'Pilih Semua' : 'Select All'}
                </CoreActionButton>
                <CoreActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setExportSections([])}
                >
                  {isId ? 'Kosongkan' : 'Clear'}
                </CoreActionButton>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {MIGRATION_SECTION_CATALOG.map((item) => {
                const checked = exportSections.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#10B981]/50 bg-[#10B981]/8'
                        : 'border-[#1E293B] bg-[#070B12]/70 hover:border-[#334155]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExportSection(item.id)}
                      className="mt-0.5 accent-[#10B981]"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-xs font-semibold text-[#F1F5F9]">
                        {isId ? item.labelId : item.labelEn}
                      </span>
                      <span className="block text-[11px] leading-snug text-[#94A3B8]">
                        {isId ? item.descriptionId : item.descriptionEn}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="border-t border-[#1E293B] pt-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F1F5F9]">
                  {isId
                    ? '2. Tetapkan Passphrase Enkripsi (Minimal 8 Karakter)'
                    : '2. Set Encryption Passphrase (Min 8 Characters)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowExportPass((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F1F5F9]"
                >
                  {showExportPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showExportPass ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cuyara-mig-export-pass"
                    className="mb-1 block text-xs font-medium text-[#94A3B8]"
                  >
                    Passphrase Enkripsi
                  </label>
                  <input
                    id="cuyara-mig-export-pass"
                    type={showExportPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={exportPassphrase}
                    onChange={(e) => setExportPassphrase(e.target.value)}
                    placeholder="Minimal 8 karakter unik"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cuyara-mig-export-confirm"
                    className="mb-1 block text-xs font-medium text-[#94A3B8]"
                  >
                    Ulangi Passphrase
                  </label>
                  <input
                    id="cuyara-mig-export-confirm"
                    type={showExportPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={exportConfirmPassphrase}
                    onChange={(e) => setExportConfirmPassphrase(e.target.value)}
                    placeholder="Ketik ulang passphrase"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              </div>

              {exportError ? (
                <CoreErrorBanner
                  title={isId ? 'Ekspor Gagal Divalidasi' : 'Export Validation Error'}
                  message={exportError}
                />
              ) : null}

              {exportResult ? (
                <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#34D399]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {isId
                          ? 'Bundel Terenkripsi Berhasil Dibuat:'
                          : 'Encrypted Bundle Created:'}{' '}
                        <span className="font-mono">{exportResult.fileName}</span>
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      {exportResult.envelope.format}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CoreActionButton
                      size="sm"
                      variant="primary"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => handleDownloadJson(exportResult)}
                    >
                      {isId ? 'Unduh Ulang Berkas' : 'Download Again'}
                    </CoreActionButton>
                    <CoreActionButton
                      size="sm"
                      variant="secondary"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() => void handleCopyExportedEnvelope()}
                    >
                      {copiedBundle ? 'Tersalin!' : isId ? 'Salin JSON Amplop' : 'Copy Envelope JSON'}
                    </CoreActionButton>
                    {canShareBundle ? (
                      <CoreActionButton
                        size="sm"
                        variant="telemetry"
                        icon={<Share2 className="h-3.5 w-3.5" />}
                        onClick={() => void handleShareExportedBundle()}
                      >
                        {isId ? 'Bagikan Berkas' : 'Share File'}
                      </CoreActionButton>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex justify-end">
                <CoreActionButton
                  type="submit"
                  variant="primary"
                  loading={exporting}
                  icon={<Download className="h-4 w-4" />}
                >
                  {isId
                    ? 'Ekspor & Unduh Bundel (.cuyara.mig.enc)'
                    : 'Export & Download Bundle (.cuyara.mig.enc)'}
                </CoreActionButton>
              </div>
            </div>
          </form>
        </CoreCard>
      )}

      {/* IMPORT & PREVIEW FLOW */}
      {subMode === 'import' && (
        <div className="space-y-5">
          <CoreCard>
            <form onSubmit={(e) => void handlePreviewSubmit(e)} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F5F9]">
                    {isId
                      ? '1. Muat Berkas Migrasi (.cuyara.mig.enc / .cuyara.enc)'
                      : '1. Load Migration Bundle (.cuyara.mig.enc / .cuyara.enc)'}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    {isId
                      ? 'Unggah berkas dari penyimpanan HP atau tempel JSON secara langsung untuk diperiksa sebelum diterapkan.'
                      : 'Upload file or paste JSON directly to inspect contents and conflicts before importing.'}
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/15 px-3.5 py-2 text-xs font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/25 whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isId ? 'Pilih Berkas...' : 'Choose File...'}</span>
                  <input
                    type="file"
                    accept=".enc,.json,.mig.enc,application/json"
                    onChange={handleImportFileSelected}
                    className="sr-only"
                  />
                </label>
              </div>

              {uploadedFileName ? (
                <p className="font-mono text-xs text-[#22D3EE]">
                  File terpilih: {uploadedFileName}
                </p>
              ) : null}

              <div>
                <label
                  htmlFor="cuyara-mig-import-json"
                  className="mb-1 block text-xs font-medium text-[#94A3B8]"
                >
                  Konten Amplop Migrasi (JSON)
                </label>
                <textarea
                  id="cuyara-mig-import-json"
                  rows={5}
                  value={rawImportText}
                  onChange={(e) => {
                    setRawImportText(e.target.value);
                    setPreviewReport(null);
                  }}
                  placeholder='{"format":"CUYARA_CORE_CONFIG_MIGRATION_V1",...}'
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-3 font-mono text-xs text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[220px]">
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="cuyara-mig-import-pass"
                      className="text-xs font-medium text-[#94A3B8]"
                    >
                      Passphrase Dekripsi
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowImportPass((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
                    >
                      {showImportPass ? (
                        <EyeOff className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                      <span>{showImportPass ? 'Tutup' : 'Lihat'}</span>
                    </button>
                  </div>
                  <input
                    id="cuyara-mig-import-pass"
                    type={showImportPass ? 'text' : 'password'}
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    placeholder="Masukkan passphrase berkas terenkripsi"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
                  />
                </div>

                <CoreActionButton
                  type="submit"
                  variant="telemetry"
                  loading={previewing}
                  icon={<FileCheck2 className="h-4 w-4" />}
                >
                  {isId ? 'Validasi & Preview Konflik' : 'Validate & Preview Conflicts'}
                </CoreActionButton>
              </div>

              {importError ? (
                <CoreErrorBanner
                  title={isId ? 'Validasi / Impor Bermasalah' : 'Validation / Import Error'}
                  message={importError}
                />
              ) : null}
            </form>
          </CoreCard>

          {/* PREVIEW REPORT & CONFLICT RESOLUTION */}
          {previewReport && previewSummary ? (
            <CoreCard elevated>
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E293B] pb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F1F5F9]">
                      {isId
                        ? '2. Hasil Validasi & Pratinjau Konflik'
                        : '2. Validation Report & Conflict Preview'}
                    </h3>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Sumber: <strong className="text-[#F1F5F9]">{previewReport.sourceProduct}</strong>{' '}
                      · Format: <span className="font-mono text-[#22D3EE]">{previewReport.sourceFormat}</span>{' '}
                      {previewReport.exportedAtMs
                        ? `· ${new Date(previewReport.exportedAtMs).toLocaleString()}`
                        : ''}
                    </p>
                  </div>
                  <CoreStatusTag
                    tone={previewReport.valid ? 'emerald' : 'error'}
                    label={previewReport.valid ? 'Payload Terverifikasi' : 'Tidak Valid'}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <CoreStatTile
                    label={isId ? 'Bagian Tersedia' : 'Available Sections'}
                    value={previewReport.availableSections.length}
                    tone="cyan"
                  />
                  <CoreStatTile
                    label={isId ? 'Bagian Dipilih' : 'Selected Sections'}
                    value={previewSummary.selectedCount}
                    tone="emerald"
                  />
                  <CoreStatTile
                    label={isId ? 'Total Entri Masuk' : 'Incoming Entries'}
                    value={previewSummary.incomingItemsTotal}
                  />
                  <CoreStatTile
                    label={isId ? 'Konflik Terdeteksi' : 'Conflicts Detected'}
                    value={previewSummary.matchingConflictsCount}
                    tone={previewSummary.matchingConflictsCount > 0 ? 'warning' : 'emerald'}
                  />
                </div>

                {previewReport.warnings.length > 0 ? (
                  <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs space-y-1">
                    <p className="font-semibold text-[#FBBF24] flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{isId ? 'Peringatan Pratinjau' : 'Preview Warnings'}</span>
                    </p>
                    <ul className="list-disc pl-5 text-[#CBD5E1] space-y-0.5">
                      {previewReport.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* Sections Checkboxes */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#F1F5F9]">
                      {isId ? 'Pilih Bagian Untuk Diimpor:' : 'Select Sections to Import:'}
                    </p>
                    <div className="flex items-center gap-2">
                      <CoreActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSelectedImportSections(
                            previewReport.availableSections.map((s) => s.section)
                          )
                        }
                      >
                        Pilih Semua
                      </CoreActionButton>
                      <CoreActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedImportSections([])}
                      >
                        Kosongkan
                      </CoreActionButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {previewReport.availableSections.map((sec) => {
                      const active = selectedImportSections.includes(sec.section);
                      return (
                        <label
                          key={sec.section}
                          className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${
                            active
                              ? 'border-[#06B6D4]/50 bg-[#06B6D4]/10'
                              : 'border-[#1E293B] bg-[#070B12]/70'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => toggleImportSection(sec.section)}
                              className="accent-[#06B6D4]"
                            />
                            <span className="text-xs font-medium text-[#F1F5F9] truncate">
                              {sec.label}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[#94A3B8] shrink-0 tabular-nums">
                            +{sec.incomingCount} (saat ini {sec.currentCount}
                            {sec.conflictCount > 0 ? ` · ${sec.conflictCount} bentrok` : ''})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Conflicts Table */}
                {previewReport.conflicts.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#FBBF24]">
                      {isId
                        ? `Daftar Konflik (${previewReport.conflicts.length})`
                        : `Conflict Details (${previewReport.conflicts.length})`}
                    </p>
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-[#1E293B] bg-[#070B12] divide-y divide-[#1E293B]">
                      {previewReport.conflicts.map((c, idx) => (
                        <div key={`${c.section}-${c.key}-${idx}`} className="p-3 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#F1F5F9]">
                              {c.sectionLabel} · {c.label}
                            </span>
                            <span className="font-mono text-[10px] text-[#64748B]">{c.key}</span>
                          </div>
                          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-[11px]">
                            <p className="text-[#94A3B8]">
                              Saat ini: <span className="text-[#CBD5E1]">{c.currentSummary}</span>
                            </p>
                            <p className="text-[#22D3EE]">
                              Masuk: <span className="text-[#F1F5F9]">{c.incomingSummary}</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Conflict Strategy Selector */}
                <div className="space-y-2.5 border-t border-[#1E293B] pt-4">
                  <p className="text-xs font-semibold text-[#F1F5F9]">
                    {isId ? '3. Strategi Penanganan Konflik' : '3. Conflict Resolution Strategy'}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {MIGRATION_CONFLICT_STRATEGIES.map((strategy) => {
                      const selected = conflictStrategy === strategy.id;
                      return (
                        <label
                          key={strategy.id}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer ${
                            selected
                              ? strategy.caution
                                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10'
                                : 'border-[#10B981]/60 bg-[#10B981]/10'
                              : 'border-[#1E293B] bg-[#070B12]/70'
                          }`}
                        >
                          <input
                            type="radio"
                            name="cuyara-conflict-strategy"
                            checked={selected}
                            onChange={() => setConflictStrategy(strategy.id)}
                            className="mt-0.5 accent-[#10B981]"
                          />
                          <span className="space-y-0.5">
                            <span className="block text-xs font-semibold text-[#F1F5F9]">
                              {isId ? strategy.labelId : strategy.labelEn}
                            </span>
                            <span className="block text-[11px] leading-snug text-[#94A3B8]">
                              {isId ? strategy.summaryId : strategy.summaryEn}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#1E293B] pt-4">
                  <CoreActionButton
                    variant="secondary"
                    onClick={() => {
                      setPreviewReport(null);
                      setApplySummary(null);
                    }}
                  >
                    {isId ? 'Bersihkan Pratinjau' : 'Reset Preview'}
                  </CoreActionButton>
                  <CoreActionButton
                    variant="primary"
                    disabled={selectedImportSections.length === 0 || applying}
                    onClick={() => setConfirmApplyOpen(true)}
                  >
                    {isId ? 'Terapkan Migrasi Sekarang' : 'Apply Migration Now'}
                  </CoreActionButton>
                </div>
              </div>
            </CoreCard>
          ) : null}

          {applySummary ? (
            <CoreCard className="border-[#10B981]/45 bg-[#10B981]/10">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#34D399]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {isId
                        ? 'Migrasi Konfigurasi Berhasil Diterapkan'
                        : 'Configuration Migration Applied'}
                    </span>
                  </p>
                  <span className="font-mono text-xs text-[#94A3B8]">
                    Strategi: {applySummary.strategy}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <CoreStatTile label="Ditambahkan" value={applySummary.addedCount} tone="emerald" />
                  <CoreStatTile label="Ditimpa" value={applySummary.overwrittenCount} tone="cyan" />
                  <CoreStatTile label="Dilewati" value={applySummary.skippedCount} />
                  <CoreStatTile label="Diganti Nama" value={applySummary.renamedCount} />
                  <CoreStatTile
                    label="Konflik Selesai"
                    value={applySummary.conflictsResolved}
                    tone="emerald"
                  />
                </div>
              </div>
            </CoreCard>
          ) : null}
        </div>
      )}

      <ConfirmActionModal
        open={confirmApplyOpen}
        confirmTone="primary"
        busy={applying}
        title={isId ? 'Konfirmasi Terapkan Migrasi' : 'Confirm Apply Migration'}
        description={
          previewSummary
            ? `Anda akan menerapkan ${previewSummary.selectedCount} bagian (${previewSummary.incomingItemsTotal} entri, ${previewSummary.matchingConflictsCount} konflik) menggunakan strategi ${conflictStrategy}. Sesi WhatsApp Core saat ini TIDAK diubah.`
            : 'Terapkan migrasi konfigurasi terpilih?'
        }
        confirmLabel={isId ? 'Ya, Terapkan Migrasi' : 'Yes, Apply Migration'}
        cancelLabel={isId ? 'Batal' : 'Cancel'}
        onCancel={() => setConfirmApplyOpen(false)}
        onConfirm={handleConfirmApply}
      />
    </div>
  );
};
