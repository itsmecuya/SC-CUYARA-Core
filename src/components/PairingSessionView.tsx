import React, { useEffect, useRef, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotRuntimeInfo,
  PairingMode,
} from '../core/autoReadStoryTypes';
import {
  formatPhoneWithSensor,
  validateWhatsAppPhoneInput,
} from '../core/botBridge';
import { UI_COPY } from '../core/i18n';
import { BotConnectionStateBadge, ScannableQrSvg } from './StatusPrimitives';
import {
  QrCode,
  KeyRound,
  RotateCw,
  Square,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  ShieldCheck,
  Smartphone,
  HardDrive,
  Phone,
  RefreshCw,
  X,
  Clock,
  Loader2,
} from 'lucide-react';

interface PairingSessionViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  qrData: string | null;
  busy: boolean;
  pairingMode?: PairingMode;
  onPairingModeChange?: (mode: PairingMode) => void;
  phoneNumber?: string;
  onPhoneNumberChange?: (phoneNumber: string) => void;
  onStart: () => void;
  onRequestQr?: (isRefresh?: boolean) => Promise<void>;
  onStop: () => void;
  onReconnect: () => void;
  onRequestPairingCode: (phoneNumber: string) => Promise<void>;
  onDeleteSession: () => Promise<void>;
  redirectNotice?: string | null;
  onDismissRedirectNotice?: () => void;
  onBackToDashboard?: () => void;
}

export const PairingSessionView: React.FC<PairingSessionViewProps> = ({
  info,
  config,
  qrData,
  busy,
  pairingMode: controlledPairingMode,
  onPairingModeChange,
  phoneNumber: controlledPhoneNumber,
  onPhoneNumberChange,
  onStart,
  onRequestQr,
  onStop,
  onReconnect,
  onRequestPairingCode,
  onDeleteSession,
  redirectNotice = null,
  onDismissRedirectNotice,
  onBackToDashboard,
}) => {
  const lang = config.language;
  const copy = UI_COPY[lang];
  const [internalPairingMode, setInternalPairingMode] = useState<PairingMode>('QR');
  const [internalPhoneInput, setInternalPhoneInput] = useState('');
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [isRequestingCode, setIsRequestingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const qrTabRef = useRef<HTMLButtonElement | null>(null);
  const codeTabRef = useRef<HTMLButtonElement | null>(null);
  const requestLockRef = useRef(false);

  const pairingMode = controlledPairingMode ?? internalPairingMode;
  const phoneInput = controlledPhoneNumber ?? internalPhoneInput;

  useEffect(() => {
    const expiresAt = info.qrExpiresAtMs;
    if (!expiresAt || info.connectionState === 'CONNECTED') return;

    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const current = Date.now();
      setNowMs(current);
      if (current >= expiresAt && timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    let timer: number | null =
      Date.now() < expiresAt ? window.setInterval(tick, 1000) : null;
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setNowMs(Date.now());
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [info.qrExpiresAtMs, info.connectionState]);

  const setPairingMode = (nextMode: PairingMode) => {
    if (controlledPairingMode === undefined) {
      setInternalPairingMode(nextMode);
    }
    onPairingModeChange?.(nextMode);
  };

  const setPhoneInput = (nextPhone: string) => {
    if (controlledPhoneNumber === undefined) {
      setInternalPhoneInput(nextPhone);
    }
    onPhoneNumberChange?.(nextPhone);
  };

  const phoneValidation = validateWhatsAppPhoneInput(phoneInput, lang);
  const normalizedEnteredPhone = phoneValidation.digits;

  const handleModeSwitch = (nextMode: PairingMode) => {
    setPairingMode(nextMode);
    setPairingError(null);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextMode: PairingMode = pairingMode === 'QR' ? 'PAIRING_CODE' : 'QR';
      handleModeSwitch(nextMode);
      if (nextMode === 'QR') {
        qrTabRef.current?.focus();
      } else {
        codeTabRef.current?.focus();
      }
    }
  };

  const handleTriggerQr = async (refresh: boolean) => {
    setPairingError(null);
    try {
      if (onRequestQr) {
        await onRequestQr(refresh);
      } else {
        onStart();
      }
    } catch (err) {
      setPairingError(err instanceof Error ? err.message : 'Failed to request QR code.');
    }
  };

  const handleGenerateCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (requestLockRef.current || isRequestingCode) {
      return;
    }
    setPairingError(null);
    if (!phoneValidation.valid) {
      setPairingError(
        phoneValidation.reason ||
          (lang === 'id'
            ? 'Masukkan nomor WhatsApp format internasional tanpa tanda + (contoh: 6281234567890).'
            : 'Enter a valid WhatsApp phone number without + (e.g. 6281234567890).')
      );
      phoneInputRef.current?.focus();
      return;
    }
    requestLockRef.current = true;
    setIsRequestingCode(true);
    try {
      await onRequestPairingCode(normalizedEnteredPhone);
    } catch (err) {
      setPairingError(err instanceof Error ? err.message : 'Failed to request pairing code.');
    } finally {
      requestLockRef.current = false;
      setIsRequestingCode(false);
    }
  };

  const handleCopyCode = () => {
    if (!info.lastPairingCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(info.lastPairingCode).catch(() => undefined);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const qrSecondsRemaining =
    info.qrExpiresAtMs && qrData ? Math.max(0, Math.ceil((info.qrExpiresAtMs - nowMs) / 1000)) : null;
  const isQrExpired =
    info.qrStatus === 'expired' || (qrSecondsRemaining !== null && qrSecondsRemaining <= 0);

  const getQrLifecycleLabel = (): { text: string; toneClass: string } => {
    if (info.connectionState === 'CONNECTED') {
      return {
        text: lang === 'id' ? 'Terhubung' : 'Connected',
        toneClass: 'border-[#35C98A]/50 bg-[#35C98A]/10 text-[#35C98A]',
      };
    }
    if (info.connectionState === 'ERROR' || info.qrStatus === 'failed') {
      return {
        text: lang === 'id' ? 'Login gagal' : 'Login failed',
        toneClass: 'border-[#F06476]/50 bg-[#F06476]/10 text-[#F06476]',
      };
    }
    if (isQrExpired) {
      return {
        text: lang === 'id' ? 'QR kedaluwarsa' : 'QR expired',
        toneClass: 'border-[#F06476]/50 bg-[#F06476]/10 text-[#F06476]',
      };
    }
    if (info.qrStatus === 'refreshed' && qrData) {
      return {
        text: lang === 'id' ? 'QR diperbarui · Menunggu scan' : 'QR refreshed · Waiting scan',
        toneClass: 'border-[#F0B44D]/50 bg-[#F0B44D]/10 text-[#F0B44D]',
      };
    }
    if (qrData) {
      return {
        text: lang === 'id' ? 'QR tersedia · Menunggu scan' : 'QR available · Waiting scan',
        toneClass: 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]',
      };
    }
    if (info.connectionState === 'CONNECTING' || info.connectionState === 'RECONNECTING') {
      return {
        text: lang === 'id' ? 'Membuat socket QR…' : 'Initializing QR socket…',
        toneClass: 'border-[#E92E9A]/45 bg-[#E92E9A]/10 text-[#F44BAA]',
      };
    }
    return {
      text: lang === 'id' ? 'Belum ada QR aktif' : 'No active QR',
      toneClass: 'border-[#302833] bg-[#09090B] text-[#AAA1AC]',
    };
  };

  const qrLifecycle = getQrLifecycleLabel();
  const isPairingActive =
    info.connectionState === 'QR_REQUIRED' ||
    info.connectionState === 'PAIRING_CODE_REQUIRED' ||
    info.connectionState === 'CONNECTING' ||
    info.connectionState === 'RECONNECTING';

  return (
    <div className="space-y-6">
      {redirectNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E92E9A]/45 bg-[#E92E9A]/10 px-4 py-3 text-xs text-[#F6F2F6]"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#E92E9A]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Perlu Menautkan WhatsApp Terlebih Dahulu' : 'WhatsApp Pairing Required First'}
              </p>
              <p className="text-[#AAA1AC] leading-relaxed">{redirectNotice}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="rounded-lg border border-[#302833] bg-[#141217] px-3 py-1.5 font-medium text-[#AAA1AC] hover:text-[#F6F2F6]"
              >
                {lang === 'id' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}
              </button>
            )}
            {onDismissRedirectNotice && (
              <button
                type="button"
                onClick={onDismissRedirectNotice}
                aria-label="Tutup pesan"
                className="rounded p-1 text-[#AAA1AC] hover:text-[#F6F2F6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {info.connectionState === 'CONNECTED' && info.sessionExists && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#35C98A]/45 bg-[#35C98A]/10 px-4 py-3 text-xs text-[#35C98A]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'id'
                ? `WhatsApp sudah terhubung (${info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : 'Aktif'}). Sesi tersimpan aman.`
                : `WhatsApp is connected (${info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : 'Active'}). Session saved securely.`}
            </span>
          </div>
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="rounded-lg bg-[#35C98A] px-3 py-1.5 font-semibold text-[#09090B] hover:bg-[#35C98A]/90"
            >
              {lang === 'id' ? 'Buka Dashboard' : 'Go to Dashboard'}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 xl:col-span-7 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#302833] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Pairing Perangkat WhatsApp' : 'WhatsApp Device Pairing'}
              </h2>
              <p className="text-xs text-[#AAA1AC]">
                {lang === 'id'
                  ? 'Ikuti 3 langkah mudah di bawah untuk menautkan akun WhatsApp Anda dengan aman.'
                  : 'Follow the 3 simple steps below to link your WhatsApp account securely.'}
              </p>
            </div>
            <BotConnectionStateBadge
              state={info.connectionState}
              isMock={info.isMock}
              language={lang}
              sessionExists={info.sessionExists}
              runtimeState={info.runtimeState}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-lg border border-[#302833] bg-[#09090B]/70 p-2.5">
              <span className="font-mono font-bold text-[#E92E9A]">1.</span>{' '}
              <span className="font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Pilih Metode' : 'Pick Method'}
              </span>
              <p className="mt-0.5 text-[#AAA1AC]">
                {lang === 'id' ? 'QR Code atau Pairing Code 8 digit.' : 'QR Code or 8-digit Pairing Code.'}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833] bg-[#09090B]/70 p-2.5">
              <span className="font-mono font-bold text-[#E92E9A]">2.</span>{' '}
              <span className="font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Minta & Tautkan' : 'Request & Link'}
              </span>
              <p className="mt-0.5 text-[#AAA1AC]">
                {lang === 'id' ? 'Buka WA HP → Perangkat Tertaut.' : 'Open phone WA → Linked Devices.'}
              </p>
            </div>
            <div className="rounded-lg border border-[#302833] bg-[#09090B]/70 p-2.5">
              <span className="font-mono font-bold text-[#E92E9A]">3.</span>{' '}
              <span className="font-semibold text-[#F6F2F6]">
                {lang === 'id' ? 'Otomatis Siap' : 'Auto Ready'}
              </span>
              <p className="mt-0.5 text-[#AAA1AC]">
                {lang === 'id' ? 'Sesi disimpan & kembali ke Dashboard.' : 'Session saved & returns to Dashboard.'}
              </p>
            </div>
          </div>

          {/* Step 1: Login Method Switcher */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#F6F2F6]">
              {lang === 'id' ? 'Metode Login WhatsApp' : 'WhatsApp Login Method'}
            </p>
            <div
              role="tablist"
              aria-label="WhatsApp Login Method"
              className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] p-1 sm:inline-grid"
            >
              <button
                ref={qrTabRef}
                id="pairing-tab-qr"
                type="button"
                role="tab"
                aria-selected={pairingMode === 'QR'}
                aria-controls="pairing-panel-qr"
                tabIndex={pairingMode === 'QR' ? 0 : -1}
                onClick={() => handleModeSwitch('QR')}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  pairingMode === 'QR'
                    ? 'bg-[#E92E9A] text-[#F6F2F6] shadow-[0_0_16px_rgba(233,46,154,0.22)]'
                    : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'id' ? 'Login dengan QR' : 'Login with QR'}</span>
              </button>
              <button
                ref={codeTabRef}
                id="pairing-tab-code"
                type="button"
                role="tab"
                aria-selected={pairingMode === 'PAIRING_CODE'}
                aria-controls="pairing-panel-code"
                tabIndex={pairingMode === 'PAIRING_CODE' ? 0 : -1}
                onClick={() => handleModeSwitch('PAIRING_CODE')}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                  pairingMode === 'PAIRING_CODE'
                    ? 'bg-[#E92E9A] text-[#F6F2F6] shadow-[0_0_16px_rgba(233,46,154,0.22)]'
                    : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'id' ? 'Login dengan Pairing Code' : 'Login with Pairing Code'}
                </span>
              </button>
            </div>
          </div>

          {pairingError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F06476]/45 bg-[#F06476]/10 p-3 text-xs text-[#F06476]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{pairingError}</span>
            </div>
          )}

          {info.lastError && !pairingError && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F06476]/40 bg-[#F06476]/10 p-3 text-xs text-[#F06476]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{info.lastError}</span>
            </div>
          )}

          {/* Flow A: LOGIN DENGAN QR (NO phone number input here) */}
          {pairingMode === 'QR' ? (
            <div
              id="pairing-panel-qr"
              role="tabpanel"
              aria-labelledby="pairing-tab-qr"
              className="flex flex-col items-center gap-6 sm:flex-row sm:items-start rounded-xl border border-[#302833] bg-[#09090B]/55 p-5"
            >
              <div className="flex flex-col items-center gap-2 shrink-0">
                {qrData ? (
                  <ScannableQrSvg
                    payload={qrData}
                    label="CUYARA Core WhatsApp QR"
                    expired={isQrExpired}
                  />
                ) : (
                  <div className="flex h-[220px] w-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#302833] bg-[#09090B] p-4 text-center">
                    <QrCode className="h-9 w-9 text-[#AAA1AC]" aria-hidden="true" />
                    <p className="mt-2.5 text-xs text-[#AAA1AC]">
                      {lang === 'id'
                        ? 'Tekan "Minta QR" untuk menerima QR code asli dari WhatsApp Web.'
                        : 'Click "Request QR" to receive a live QR code from WhatsApp Web.'}
                    </p>
                  </div>
                )}

                {qrSecondsRemaining !== null && qrData && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#AAA1AC]">
                    <Clock className="h-3 w-3 text-[#E92E9A]" aria-hidden="true" />
                    {isQrExpired
                      ? lang === 'id'
                        ? 'QR kedaluwarsa — tekan Refresh QR'
                        : 'QR expired — press Refresh QR'
                      : `${lang === 'id' ? 'Berlaku' : 'Valid'} ${qrSecondsRemaining}s`}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold ${qrLifecycle.toneClass}`}
                  >
                    {qrLifecycle.text}
                  </span>
                </div>

                {info.isMock && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#F0B44D]/40 bg-[#F0B44D]/10 p-3 text-[#F0B44D]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'id'
                        ? 'Mode Mock Preview aktif. Hubungkan ke Node.js backend untuk QR WhatsApp nyata.'
                        : 'Mock Preview active. Connect to Node.js backend for real WhatsApp QR.'}
                    </span>
                  </div>
                )}

                <ol className="list-decimal pl-4 space-y-1 text-[#AAA1AC] leading-relaxed">
                  <li>
                    {lang === 'id'
                      ? 'Tekan tombol Minta QR di bawah ini.'
                      : 'Click Request QR below.'}
                  </li>
                  <li>
                    {lang === 'id'
                      ? 'Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat.'
                      : 'Open WhatsApp on your phone → Linked Devices → Link a Device.'}
                  </li>
                  <li>
                    {lang === 'id'
                      ? 'Pindai QR code di samping sebelum waktu habis. Jika kedaluwarsa, klik Refresh QR.'
                      : 'Scan the QR code before expiry. If expired, click Refresh QR.'}
                  </li>
                </ol>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy || info.connectionState === 'CONNECTED'}
                    onClick={() => void handleTriggerQr(false)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E92E9A] px-4 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {info.connectionState === 'ERROR'
                        ? lang === 'id'
                          ? 'Coba Minta QR Lagi'
                          : 'Retry Request QR'
                        : lang === 'id'
                        ? 'Minta QR'
                        : 'Request QR'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy || info.connectionState === 'CONNECTED'}
                    onClick={() => void handleTriggerQr(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 disabled:opacity-45"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#F44BAA]" aria-hidden="true" />
                    <span>{isQrExpired ? (lang === 'id' ? 'Buat QR Baru' : 'New QR') : 'Refresh QR'}</span>
                  </button>
                  {isPairingActive && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onStop}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F06476]/45 bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F06476] hover:bg-[#F06476]/10 disabled:opacity-45"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'id' ? 'Batalkan Pairing' : 'Cancel Pairing'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Flow B: LOGIN DENGAN PAIRING CODE */
            <form
              id="pairing-panel-code"
              role="tabpanel"
              aria-labelledby="pairing-tab-code"
              onSubmit={handleGenerateCode}
              className="space-y-4 rounded-xl border border-[#302833] bg-[#09090B]/55 p-5"
            >
              {info.isMock && (
                <div className="flex items-start gap-2 rounded-lg border border-[#F0B44D]/40 bg-[#F0B44D]/10 p-3 text-xs text-[#F0B44D]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'id'
                      ? '[MOCK PREVIEW] Pairing Code dibuat oleh mock adapter, bukan dari server WhatsApp.'
                      : '[MOCK PREVIEW] Pairing code is generated by mock adapter, not WhatsApp servers.'}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="pairing-phone-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F6F2F6]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  <span>
                    {lang === 'id'
                      ? 'Masukkan nomor WhatsApp (format internasional tanpa +, contoh: 6281234567890)'
                      : 'Enter WhatsApp number (international digits without +, e.g. 6281234567890)'}
                  </span>
                </label>

                <div className="relative">
                  <input
                    ref={phoneInputRef}
                    id="pairing-phone-input"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      if (pairingError) setPairingError(null);
                    }}
                    disabled={busy || isRequestingCode}
                    placeholder="6281234567890"
                    className="w-full rounded-lg border border-[#302833] bg-[#141217] py-2.5 pl-3 pr-9 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none disabled:opacity-60"
                  />
                  {phoneInput.length > 0 && !isRequestingCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneInput('');
                        setPairingError(null);
                        phoneInputRef.current?.focus();
                      }}
                      aria-label={lang === 'id' ? 'Hapus nomor WhatsApp' : 'Clear phone number'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#AAA1AC] hover:text-[#F6F2F6]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#AAA1AC]">
                  <span>
                    {lang === 'id'
                      ? 'Mendukung 628..., 08..., atau +62 8... (otomatis dinormalisasi ke digit internasional).'
                      : 'Supports 628..., 08..., or +62 8... (auto-normalized to international digits).'}
                  </span>
                  {normalizedEnteredPhone && (
                    <span
                      className={`font-mono ${
                        phoneValidation.valid ? 'text-[#35C98A]' : 'text-[#F0B44D]'
                      }`}
                    >
                      {lang === 'id' ? 'Format terkirim' : 'Normalized'}: {normalizedEnteredPhone}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={busy || isRequestingCode || info.connectionState === 'CONNECTED'}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45 whitespace-nowrap"
                >
                  {isRequestingCode ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isRequestingCode
                      ? lang === 'id'
                        ? 'Meminta Pairing Code…'
                        : 'Requesting Pairing Code…'
                      : lang === 'id'
                      ? 'Minta Pairing Code'
                      : 'Request Pairing Code'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={
                    busy ||
                    isRequestingCode ||
                    (info.connectionState === 'PAIRING_CODE_REQUIRED' && !info.sessionExists)
                  }
                  onClick={onReconnect}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 disabled:opacity-45"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#F44BAA]" aria-hidden="true" />
                  <span>{copy.controls.reconnect}</span>
                </button>
                {isPairingActive && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onStop}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F06476]/45 bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F06476] hover:bg-[#F06476]/10 disabled:opacity-45"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'id' ? 'Batalkan Pairing' : 'Cancel Pairing'}</span>
                  </button>
                )}
              </div>

              {isRequestingCode ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E92E9A]/40 bg-[#141217] px-4 py-3 text-xs text-[#F6F2F6]">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#E92E9A]" aria-hidden="true" />
                  <span>
                    {lang === 'id'
                      ? 'Menyiapkan WebSocket & enkripsi Noise WhatsApp sebelum meminta Pairing Code…'
                      : 'Waiting for WhatsApp WebSocket & Noise handshake before requesting Pairing Code…'}
                  </span>
                </div>
              ) : info.connectionState === 'PAIRING_CODE_REQUIRED' && info.lastPairingCode ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E92E9A]/45 bg-[#141217] px-5 py-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#AAA1AC]">
                        {info.isMock ? 'Mock Preview Code' : 'WhatsApp Pairing Code'}
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tracking-[0.2em] text-[#F6F2F6]">
                        {info.lastPairingCode}
                      </p>
                      <p className="mt-1 text-[11px] text-[#35C98A]">
                        {lang === 'id'
                          ? 'Menunggu Anda memasukkan kode ini di WhatsApp HP…'
                          : 'Waiting for you to enter this code on WhatsApp phone…'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
                          <span>{lang === 'id' ? 'Disalin' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{lang === 'id' ? 'Salin Kode' : 'Copy Code'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-[#AAA1AC]">
                    {lang === 'id'
                      ? 'Cara memasukkan kode: Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat → Tautkan dengan Nomor Telepon, lalu ketik kode di atas.'
                      : 'How to link: Open WhatsApp on your phone → Linked Devices → Link a Device → Link with phone number instead, then enter the code above.'}
                  </p>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-[#AAA1AC]">
                  {lang === 'id'
                    ? 'Masukkan nomor WhatsApp Anda lalu tekan "Minta Pairing Code". Kode 8 karakter dari WhatsApp Web akan muncul di sini untuk dimasukkan di menu Perangkat Tertaut.'
                    : 'Enter your WhatsApp number and click "Request Pairing Code". An 8-character code from WhatsApp Web will appear here for Linked Devices.'}
                </p>
              )}
            </form>
          )}
        </section>

        {/* Connected Number & Session Security Info */}
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 xl:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#302833] pb-4">
              <Smartphone className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                  {copy.pairing.sessionTitle}
                </h2>
                <p className="text-xs text-[#AAA1AC]">
                  {lang === 'id'
                    ? 'Informasi akun, runtime & lokasi penyimpanan sesi'
                    : 'Connected account, runtime & session directory'}
                </p>
              </div>
            </div>

            <dl className="divide-y divide-[#302833]/70 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{copy.dashboard.connectedNumberLabel}</dt>
                <dd className="font-mono font-semibold text-[#F6F2F6]">
                  {info.connectedPhone
                    ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
                    : copy.dashboard.notConnected}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{lang === 'id' ? 'Nama Profil' : 'Profile Name'}</dt>
                <dd className="text-[#F6F2F6]">{info.connectedName ?? '-'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">{copy.dashboard.sessionStatusLabel}</dt>
                <dd className={info.sessionExists ? 'font-medium text-[#35C98A]' : 'text-[#F0B44D]'}>
                  {info.sessionExists
                    ? copy.dashboard.sessionPresent
                    : copy.dashboard.sessionMissing}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[#AAA1AC]">Runtime</dt>
                <dd className="font-mono text-[#F44BAA] text-right truncate max-w-[230px]">
                  {info.runtimeLabel}
                </dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="flex items-center gap-1.5 text-[#AAA1AC]">
                  <HardDrive className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Direktori Auth Sesi' : 'Session Auth Directory'}</span>
                </dt>
                <dd className="truncate font-mono text-[11px] text-[#F6F2F6]">
                  {info.sessionDirectory}
                </dd>
              </div>
            </dl>

            <div className="rounded-lg border border-[#35C98A]/30 bg-[#35C98A]/5 p-3 space-y-1.5 text-[11px] text-[#AAA1AC]">
              <p className="flex items-center gap-1.5 font-semibold text-[#35C98A]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'id' ? 'Aturan Keamanan Sesi' : 'Session Security Rules'}</span>
              </p>
              <p>{copy.pairing.sessionNotice}</p>
              <p>{copy.pairing.stopKeepSessionNote}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#302833] pt-4">
            <button
              type="button"
              disabled={busy || info.connectionState === 'DISCONNECTED'}
              onClick={onStop}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#AAA1AC] disabled:opacity-45"
            >
              <Square className="h-3.5 w-3.5 text-[#AAA1AC]" aria-hidden="true" />
              <span>{copy.controls.stop}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setDeleteDialogOpen(true)}
              className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F06476]/45 bg-[#1C1720] px-3.5 py-1.5 text-xs font-semibold text-[#F06476] hover:bg-[#F06476]/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.controls.deleteSession}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Delete Session Confirmation Modal */}
      {deleteDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-wa-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#302833] bg-[#141217] p-6 shadow-2xl space-y-4">
            <h3
              id="delete-wa-session-title"
              className="font-display text-lg font-semibold text-[#F6F2F6]"
            >
              {copy.pairing.deleteConfirmTitle}
            </h3>
            <p className="text-sm leading-relaxed text-[#AAA1AC]">
              {copy.pairing.deleteConfirmBody}
            </p>
            <p className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-[11px] text-[#F0B44D]">
              {info.sessionDirectory}
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(false)}
                className="min-h-[40px] rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-2 text-xs font-medium text-[#F6F2F6]"
              >
                {copy.pairing.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteDialogOpen(false);
                  void onDeleteSession();
                }}
                className="min-h-[40px] rounded-lg bg-[#F06476] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#F06476]/90"
              >
                {copy.pairing.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
