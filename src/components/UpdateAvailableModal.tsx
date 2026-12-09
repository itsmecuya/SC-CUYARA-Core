import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import type { AppUpdateProgressPayload } from '../core/reliabilityBridge';
import {
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  GITHUB_RELEASES_PAGE_URL,
  isOfficialReleaseAssetUrl,
  isPreReleaseVersion,
  type ReleaseCheckResult,
} from '../core/releaseNotifier';
import { AppMark } from './AppMark';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

interface UpdateAvailableModalProps {
  open: boolean;
  language: BotLanguage;
  releaseStatus: ReleaseCheckResult | null;
  onRemindLater: () => void;
  onClose: () => void;
}

function formatBytesMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export const UpdateAvailableModal: React.FC<UpdateAvailableModalProps> = ({
  open,
  language,
  releaseStatus,
  onRemindLater,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isId = language === 'id';
  const installedInfo = getInstalledAppVersionInfo();
  const nativeBridge =
    typeof window !== 'undefined' ? window.__CuyaraCoreSystemBridge : undefined;
  const hasNativeUpdater = Boolean(
    nativeBridge && typeof nativeBridge.startAppUpdateDownload === 'function'
  );

  const [progress, setProgress] = useState<AppUpdateProgressPayload | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prev = window.__cuyaraOnAppUpdateProgress;
    window.__cuyaraOnAppUpdateProgress = (payload) => {
      prev?.(payload);
      setProgress(payload);
    };
    return () => {
      window.__cuyaraOnAppUpdateProgress = prev;
    };
  }, []);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && progress?.state !== 'DOWNLOADING') {
        onRemindLater();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onRemindLater, progress?.state]);

  if (!releaseStatus) return null;

  const apk = releaseStatus.apkAsset;
  const hasVerifiedApkUrl = Boolean(apk && isOfficialReleaseAssetUrl(apk.downloadUrl));
  const safeExternalUrl =
    (hasVerifiedApkUrl ? apk?.downloadUrl : null) ||
    releaseStatus.releaseUrl ||
    GITHUB_RELEASES_PAGE_URL;

  const isDownloading = progress?.state === 'DOWNLOADING' || progress?.state === 'VERIFYING';
  const isReady = progress?.state === 'READY_TO_INSTALL' || progress?.state === 'INSTALLER_LAUNCHED';
  const needsInstallPerm = progress?.state === 'NEEDS_INSTALL_PERMISSION';
  const hasError = progress?.state === 'ERROR';

  const handleStartDownload = () => {
    if (!hasNativeUpdater || !nativeBridge?.startAppUpdateDownload || !apk) return;
    const expectedCode = releaseStatus.latestVersionCode ?? 0;
    const raw = nativeBridge.startAppUpdateDownload(
      apk.downloadUrl,
      expectedCode,
      apk.sha256 ?? '',
      apk.name
    );
    try {
      setProgress(JSON.parse(raw) as AppUpdateProgressPayload);
    } catch {
      // Event callback updates state
    }
  };

  const handleInstallApk = () => {
    if (!nativeBridge?.installDownloadedApk) return;
    const raw = nativeBridge.installDownloadedApk();
    try {
      setProgress(JSON.parse(raw) as AppUpdateProgressPayload);
    } catch {
      // Event callback updates state
    }
  };

  const handleOpenUnknownSources = () => {
    nativeBridge?.openUnknownSourcesSettings?.();
  };

  const handleCancelDownload = () => {
    const raw = nativeBridge?.cancelAppUpdateDownload?.();
    if (raw) {
      try {
        setProgress(JSON.parse(raw) as AppUpdateProgressPayload);
      } catch {
        // Ignore parse error
      }
    }
  };

  const changelogLines = (releaseStatus.releaseNotes ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cuyara-update-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.2 }}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/82 p-3 sm:p-4 backdrop-blur-md"
          onClick={() => {
            if (!isDownloading) onRemindLater();
          }}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: prefersReducedMotion ? 0.05 : 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[#F0B44D]/45 bg-[#141217] p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.88),0_0_36px_rgba(240,180,77,0.16)] space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AppMark size={40} glow />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded border border-[#F0B44D]/40 bg-[#F0B44D]/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F0B44D]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Pembaruan Tersedia' : 'Update Available'}</span>
                  </span>
                  <h2
                    id="cuyara-update-modal-title"
                    className="mt-1 font-display text-lg font-bold text-[#F6F2F6] truncate"
                  >
                    CUYARA Core
                  </h2>
                </div>
              </div>

              <button
                type="button"
                disabled={isDownloading}
                onClick={onClose}
                aria-label={isId ? 'Tutup dialog pembaruan' : 'Close update dialog'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#302833] bg-[#1C1720] text-[#AAA1AC] hover:text-[#F6F2F6] disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Version Comparison */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#302833] bg-[#09090B] p-3.5 text-xs">
              <div>
                <p className="text-[11px] text-[#AAA1AC]">
                  {isId ? 'Versi Terpasang' : 'Installed Version'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#F6F2F6]">
                  v{installedInfo.versionName}
                </p>
                <p className="font-mono text-[11px] text-[#AAA1AC]">
                  Build {installedInfo.versionCode}
                  {isPreReleaseVersion(installedInfo.versionName)
                    ? ` · ${getReleaseChannelLabel(installedInfo.versionName)}`
                    : ''}
                </p>
              </div>
              <div className="border-l border-[#302833] pl-3">
                <p className="text-[11px] text-[#F0B44D]">
                  {isId ? 'Versi Terbaru' : 'Latest Version'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#35C98A]">
                  {releaseStatus.latestVersion ?? '-'}
                </p>
                <p className="font-mono text-[11px] text-[#AAA1AC]">
                  {releaseStatus.latestVersionCode
                    ? `Build ${releaseStatus.latestVersionCode}`
                    : isId
                    ? 'Rilis Resmi GitHub'
                    : 'Official GitHub Release'}
                </p>
              </div>
            </div>

            {/* Changelog */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-semibold text-[#F6F2F6]">
                  {isId ? 'Catatan Pembaruan (Changelog)' : 'Release Notes'}
                </h3>
                {apk && (
                  <span className="font-mono text-[11px] text-[#AAA1AC]">
                    {apk.name} {apk.sizeBytes > 0 ? `(${formatBytesMb(apk.sizeBytes)})` : ''}
                  </span>
                )}
              </div>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[#302833] bg-[#09090B] p-3 text-xs leading-relaxed text-[#D7CED9] space-y-1">
                {changelogLines.length > 0 ? (
                  changelogLines.map((line, idx) => (
                    <p key={idx} className="break-words">
                      {line}
                    </p>
                  ))
                ) : (
                  <p className="text-[#AAA1AC]">
                    {isId
                      ? 'Peningkatan stabilitas koneksi WhatsApp, perbaikan bug, dan keamanan aplikasi tanpa menghapus data atau sesi yang sudah tertaut.'
                      : 'Stability improvements, bug fixes, and security updates without erasing your existing WhatsApp session.'}
                  </p>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-[#35C98A]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Sumber terverifikasi: github.com/itsmeecuya/CUYARA-Core · Data & sesi WA tetap aman.'
                    : 'Verified source: github.com/itsmeecuya/CUYARA-Core · App data & WA session preserved.'}
                </span>
              </p>
            </div>

            {/* Download / Verification / Permission Progress */}
            {progress && progress.state !== 'IDLE' && (
              <div className="rounded-xl border border-[#302833] bg-[#09090B] p-3.5 space-y-2.5 text-xs">
                {isDownloading && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F6F2F6]">
                        {progress.state === 'VERIFYING'
                          ? isId
                            ? 'Memverifikasi integritas & sertifikat APK…'
                            : 'Verifying APK integrity & signature…'
                          : isId
                          ? 'Mengunduh APK pembaruan…'
                          : 'Downloading update APK…'}
                      </span>
                      <span className="font-mono text-[#F0B44D]">
                        {progress.progressPercent >= 0 ? `${progress.progressPercent}%` : '…'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C1720]">
                      <div
                        className="h-full bg-[#E92E9A] transition-all duration-150"
                        style={{
                          width: `${
                            progress.progressPercent >= 0
                              ? Math.min(100, progress.progressPercent)
                              : 45
                          }%`,
                        }}
                      />
                    </div>
                    {progress.bytesDownloaded > 0 && (
                      <p className="font-mono text-[11px] text-[#AAA1AC]">
                        {formatBytesMb(progress.bytesDownloaded)}
                        {progress.totalBytes > 0 ? ` / ${formatBytesMb(progress.totalBytes)}` : ''}
                      </p>
                    )}
                  </>
                )}

                {isReady && (
                  <div className="flex items-start gap-2.5 text-[#35C98A]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        {progress.state === 'INSTALLER_LAUNCHED'
                          ? isId
                            ? 'Pemasang Android dibuka. Ketuk Update/Pasang pada dialog sistem.'
                            : 'Android Installer opened. Tap Update/Install on the system prompt.'
                          : isId
                          ? 'APK lolos verifikasi keamanan (Package ID, VersionCode & Sertifikat cocok).'
                          : 'APK verified successfully (Package ID, VersionCode & Signing key match).'}
                      </p>
                      {progress.apkVersionCode > 0 && (
                        <p className="mt-0.5 font-mono text-[11px] text-[#AAA1AC]">
                          Build {progress.apkVersionCode}
                          {progress.apkVersionName ? ` (v${progress.apkVersionName})` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {needsInstallPerm && (
                  <div className="space-y-2 text-[#F0B44D]">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <p>
                        {progress.errorMessage ||
                          (isId
                            ? 'Aktifkan izin "Pasang aplikasi yang tidak dikenal" untuk CUYARA Core, lalu tekan Pasang APK.'
                            : 'Allow "Install unknown apps" for CUYARA Core, then tap Install APK.')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleOpenUnknownSources}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#F0B44D]/60 bg-[#F0B44D]/15 px-3 py-1.5 font-semibold text-[#F0B44D] hover:bg-[#F0B44D]/25"
                      >
                        <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Buka Izin Pasang APK' : 'Open Install Permission'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleInstallApk}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#35C98A] px-3 py-1.5 font-semibold text-[#09090B] hover:bg-[#49DBA0]"
                      >
                        <span>{isId ? 'Pasang APK Sekarang' : 'Install APK Now'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {hasError && (
                  <div className="flex items-start gap-2 text-[#F06476]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>{progress.errorMessage || (isId ? 'Gagal memproses pembaruan.' : 'Update failed.')}</p>
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
              {isDownloading ? (
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#F06476]/50 bg-[#F06476]/10 px-4 py-2 text-xs font-semibold text-[#F06476] hover:bg-[#F06476]/20"
                >
                  {isId ? 'Batalkan Unduhan' : 'Cancel Download'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRemindLater}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#302833] bg-[#1C1720] px-4 py-2 text-xs font-semibold text-[#AAA1AC] hover:border-[#E92E9A]/40 hover:text-[#F6F2F6]"
                >
                  {isId ? 'Nanti' : 'Later'}
                </button>
              )}

              {hasNativeUpdater && hasVerifiedApkUrl ? (
                isReady ? (
                  <button
                    type="button"
                    onClick={handleInstallApk}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#35C98A] px-5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#49DBA0]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{isId ? 'Pasang Pembaruan' : 'Install Update'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={handleStartDownload}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#E92E9A] px-5 py-2 text-xs font-bold text-[#F6F2F6] shadow-[0_0_24px_rgba(233,46,154,0.35)] hover:bg-[#F44BAA] disabled:opacity-55"
                  >
                    {hasError ? (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {hasError
                        ? isId
                          ? 'Coba Unduh Ulang'
                          : 'Retry Download'
                        : isId
                        ? 'Download Update'
                        : 'Download Update'}
                    </span>
                  </button>
                )
              ) : (
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#E92E9A] px-5 py-2 text-xs font-bold text-[#F6F2F6] shadow-[0_0_24px_rgba(233,46,154,0.35)] hover:bg-[#F44BAA]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download Update</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
