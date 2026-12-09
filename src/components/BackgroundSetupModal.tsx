import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import type {
  BackgroundReliabilityStatus,
  SystemReliabilityAdapter,
} from '../core/reliabilityBridge';
import { CuyaraMark } from './CuyaraMark';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  ExternalLink,
  Lock,
  MapPin,
  Power,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface BackgroundSetupModalProps {
  open: boolean;
  language: BotLanguage;
  status: BackgroundReliabilityStatus;
  adapter: SystemReliabilityAdapter;
  onClosePreviewOrCompleted: () => void;
}

export const BackgroundSetupModal: React.FC<BackgroundSetupModalProps> = ({
  open,
  language,
  status,
  adapter,
  onClosePreviewOrCompleted,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isId = language === 'id';

  const canDismissWithoutCompleting =
    !status.isNativeAndroid || (status.allRequiredReady && status.setupCompleted);

  useEffect(() => {
    if (!open || !canDismissWithoutCompleting || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClosePreviewOrCompleted();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, canDismissWithoutCompleting, onClosePreviewOrCompleted]);

  const completedRequiredCount = [
    status.autostartConfirmedByUser,
    status.notificationsEnabled,
    status.batteryOptimizationIgnored,
  ].filter(Boolean).length;

  const completedAllCount = [
    status.autostartConfirmedByUser,
    status.notificationsEnabled,
    status.batteryOptimizationIgnored,
    status.autoRevokeWhitelisted,
  ].filter(Boolean).length;

  const progressPercent = Math.round((completedAllCount / 4) * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cuyara-bg-setup-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.2 }}
          onClick={() => {
            if (canDismissWithoutCompleting) {
              onClosePreviewOrCompleted();
            }
          }}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto overscroll-contain bg-black/85 p-3 sm:p-5 backdrop-blur-md"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: prefersReducedMotion ? 0.05 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="my-2 sm:my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-[#10B981]/45 bg-[#0B111C] shadow-[0_24px_90px_rgba(0,0,0,0.9),0_0_42px_rgba(16,185,129,0.16)]"
          >
            {/* Header */}
            <div className="relative border-b border-[#1E293B] bg-[#0E1523] px-4 py-3.5 sm:px-6 sm:py-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/80 to-transparent"
              />
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <CuyaraMark size={40} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#10B981]/45 bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                        {status.isNativeAndroid
                          ? isId
                            ? 'WAJIB SAAT AWAL INSTALL'
                            : 'REQUIRED INITIAL SETUP'
                          : isId
                          ? 'OPTIMASI LATAR BELAKANG'
                          : 'BACKGROUND OPTIMIZATION'}
                      </span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">
                        {status.manufacturer}
                        {status.model ? ` ${status.model}` : ''} · API {status.androidSdk}
                      </span>
                    </div>
                    <h2
                      id="cuyara-bg-setup-title"
                      className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F1F5F9]"
                    >
                      {isId
                        ? 'Aktifkan Izin Latar Belakang Agar Bot Tidak Mati'
                        : 'Enable Background Permissions to Keep Bot Alive'}
                    </h2>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      {isId
                        ? 'Android (terutama MIUI, HyperOS, ColorOS, & Vivo) sering menutup aplikasi bot di latar belakang. Lengkapi seluruh izin wajib di bawah ini sebelum menjalankan bot WhatsApp.'
                        : 'Android OEMs aggressively kill background apps. Complete every required permission below so CUYARA Core stays alive in the background.'}
                    </p>
                  </div>
                </div>

                {canDismissWithoutCompleting ? (
                  <button
                    type="button"
                    onClick={onClosePreviewOrCompleted}
                    aria-label={isId ? 'Tutup dialog izin latar belakang' : 'Close background setup'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:border-[#10B981] hover:text-[#F1F5F9]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span
                    title={isId ? 'Lengkapi 3 izin wajib terlebih dahulu' : 'Complete required steps first'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#070B12] text-[#FBBF24]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>

              {/* Progress Strip */}
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#94A3B8]">
                    {isId
                      ? `Izin Wajib: ${completedRequiredCount}/3 · Total Pemeriksaan: ${completedAllCount}/4`
                      : `Required: ${completedRequiredCount}/3 · Total Checks: ${completedAllCount}/4`}
                  </span>
                  <span
                    className={
                      status.allRequiredReady ? 'font-semibold text-[#34D399]' : 'text-[#FBBF24]'
                    }
                  >
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#070B12] border border-[#1E293B]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      status.allRequiredReady ? 'bg-[#10B981]' : 'bg-[#06B6D4]'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Body Checklist */}
            <div className="max-h-[64vh] space-y-3 overflow-y-auto px-5 py-4 sm:px-6">

              {/* 1. Autostart / Run Automatically in Background */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.autostartConfirmedByUser
                    ? 'border-[#10B981]/45 bg-[#0E1523]'
                    : 'border-[#1E293B] bg-[#0E1523]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.autostartConfirmedByUser
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#06B6D4]/40 bg-[#06B6D4]/15 text-[#22D3EE]'
                      }`}
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {isId
                            ? '1. Jalankan Otomatis / Mulai Otomatis (Autostart)'
                            : '1. Enable Autostart / Background Launch'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.autostartConfirmedByUser
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#F43F5E]/15 text-[#FB7185]'
                          }`}
                        >
                          {status.autostartConfirmedByUser
                            ? isId
                              ? 'DIKONFIRMASI'
                              : 'CONFIRMED'
                            : isId
                            ? 'WAJIB'
                            : 'REQUIRED'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        {isId
                          ? 'Aktifkan sakelar Mulai Otomatis (Autostart / Auto-launch) untuk CUYARA Core agar layanan latar belakang tidak dicegah oleh sistem Xiaomi/OPPO/Vivo.'
                          : 'Enable the OEM Autostart / Auto-launch switch for CUYARA Core so the OS allows background execution.'}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {isId
                          ? 'Android tidak menyediakan API publik untuk membaca sakelar Autostart OEM; setelah mengaktifkan di Setelan, centang konfirmasi di bawah.'
                          : 'Android provides no public API to read OEM Autostart state directly; confirm after enabling it in Settings.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12">
                  <button
                    type="button"
                    onClick={() => adapter.openAutostartSettings()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#10B981]/50 bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#34D399]"
                  >
                    <span>
                      {isId ? 'Buka Pengaturan Mulai Otomatis' : 'Open Autostart Settings'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      adapter.confirmAutostartEnabled(!status.autostartConfirmedByUser)
                    }
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      status.autostartConfirmedByUser
                        ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                        : 'border-[#1E293B] bg-[#070B12] text-[#F1F5F9] hover:border-[#10B981]/50'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {status.autostartConfirmedByUser
                        ? isId
                          ? 'Mulai Otomatis Sudah Aktif'
                          : 'Autostart Confirmed'
                        : isId
                        ? 'Saya Sudah Aktifkan Mulai Otomatis'
                        : 'I Have Enabled Autostart'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. All Notifications */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.notificationsEnabled
                    ? 'border-[#10B981]/45 bg-[#0E1523]'
                    : 'border-[#1E293B] bg-[#0E1523]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.notificationsEnabled
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#06B6D4]/40 bg-[#06B6D4]/15 text-[#22D3EE]'
                      }`}
                    >
                      <Bell className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {isId ? '2. Izin Seluruh Notifikasi' : '2. Allow All Notifications'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.notificationsEnabled
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#F43F5E]/15 text-[#FB7185]'
                          }`}
                        >
                          {status.notificationsEnabled
                            ? isId
                              ? 'AKTIF'
                              : 'GRANTED'
                            : isId
                            ? 'WAJIB'
                            : 'REQUIRED'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        {isId
                          ? 'Wajib agar Foreground Service status bot WhatsApp tetap terlihat oleh Android 13–17 dan tidak dihentikan diam-diam.'
                          : 'Required so Android 13–17 keeps the persistent bot Foreground Service alive.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => adapter.requestNotifications()}
                    className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                      status.notificationsEnabled
                        ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]'
                        : 'border-[#10B981] bg-[#10B981] text-[#052E16] hover:bg-[#34D399]'
                    }`}
                  >
                    <span>
                      {status.notificationsEnabled
                        ? isId
                          ? 'Sudah Aktif'
                          : 'Enabled'
                        : isId
                        ? 'Aktifkan Notifikasi'
                        : 'Enable Notifications'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3. Disable Battery Optimization */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.batteryOptimizationIgnored
                    ? 'border-[#10B981]/45 bg-[#0E1523]'
                    : 'border-[#1E293B] bg-[#0E1523]'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.batteryOptimizationIgnored
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#06B6D4]/40 bg-[#06B6D4]/15 text-[#22D3EE]'
                      }`}
                    >
                      <BatteryCharging className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {isId
                            ? '3. Matikan Penghematan Baterai (Tidak Dibatasi)'
                            : '3. Disable Battery Optimization (Unrestricted)'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.batteryOptimizationIgnored
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#F43F5E]/15 text-[#FB7185]'
                          }`}
                        >
                          {status.batteryOptimizationIgnored
                            ? isId
                              ? 'TANPA BATASAN'
                              : 'UNRESTRICTED'
                            : isId
                            ? 'WAJIB'
                            : 'REQUIRED'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        {isId
                          ? 'Matikan Penghemat Baterai / pilih "Tidak ada pembatasan" (No restrictions) agar Doze Mode Android tidak memutus koneksi WhatsApp.'
                          : 'Disable Battery Saver / choose "No restrictions" so Android Doze mode does not drop the WhatsApp socket.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12">
                    <button
                      type="button"
                      onClick={() => adapter.requestDisableBatteryOptimization()}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        status.batteryOptimizationIgnored
                          ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]'
                          : 'border-[#10B981] bg-[#10B981] text-[#052E16] hover:bg-[#34D399]'
                      }`}
                    >
                      <span>
                        {status.batteryOptimizationIgnored
                          ? isId
                            ? 'Penghemat Baterai Dimatikan'
                            : 'Unrestricted Active'
                          : isId
                          ? 'Matikan Penghematan Baterai'
                          : 'Disable Battery Saver'}
                      </span>
                    </button>

                    {status.hasOemAutostartScreen && (
                      <button
                        type="button"
                        onClick={() => adapter.openOemBatterySettings()}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60"
                      >
                        <span>
                          {isId ? 'Setelan Baterai OEM (MIUI/HyperOS)' : 'OEM Battery Saver'}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. App Permissions & Auto-Revoke Exemption */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.autoRevokeWhitelisted
                    ? 'border-[#10B981]/45 bg-[#0E1523]'
                    : 'border-[#1E293B] bg-[#0E1523]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.autoRevokeWhitelisted
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]'
                      }`}
                    >
                      {status.autoRevokeWhitelisted ? (
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {isId
                            ? '4. Semua Izin Aplikasi & Nonaktifkan Auto-Revoke'
                            : '4. App Permissions & Disable Auto-Revoke'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.autoRevokeWhitelisted
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#F59E0B]/15 text-[#FBBF24]'
                          }`}
                        >
                          {status.autoRevokeWhitelisted
                            ? isId
                              ? 'TERLINDUNGI'
                              : 'EXEMPT'
                            : isId
                            ? 'DISARANKAN'
                            : 'RECOMMENDED'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        {isId
                          ? 'Pastikan semua izin yang dibutuhkan aktif dan nonaktifkan "Jeda aktivitas aplikasi jika tidak digunakan" agar Android tidak mencabut izin otomatis.'
                          : 'Ensure required app permissions stay granted and disable "Pause app activity if unused".'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => adapter.openAppPermissionsSettings()}
                    className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3.5 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60"
                  >
                    <span>{isId ? 'Buka Izin Aplikasi' : 'Open App Permissions'}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 5. Optional Foreground City/Region Location */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.locationPermissionGranted
                    ? 'border-[#10B981]/45 bg-[#0E1523]'
                    : 'border-[#1E293B] bg-[#0E1523]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.locationPermissionGranted
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#131D2E] text-[#94A3B8]'
                      }`}
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {isId
                            ? '5. Izin Lokasi Kota/Wilayah (Opsional)'
                            : '5. Foreground City/Region Location (Optional)'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.locationPermissionGranted
                              ? 'bg-[#10B981]/15 text-[#34D399]'
                              : 'bg-[#1E293B] text-[#94A3B8]'
                          }`}
                        >
                          {status.locationPermissionGranted
                            ? isId
                              ? 'AKTIF'
                              : 'GRANTED'
                            : isId
                            ? 'OPSIONAL'
                            : 'OPTIONAL'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        {isId
                          ? 'Hanya dipakai saat aplikasi dibuka untuk menampilkan nama kota/wilayah pada notifikasi status koneksi (tanpa koordinat GPS mentah & tanpa lokasi latar belakang).'
                          : 'Used only in foreground to resolve city/region name for connection alerts (no raw GPS coordinates or background location).'}
                      </p>
                      {status.deviceLocationLabel && (
                        <p
                          className={`font-mono text-[11px] ${
                            status.locationPermissionGranted ? 'text-[#34D399]' : 'text-[#FBBF24]'
                          }`}
                        >
                          {isId ? 'Wilayah terdeteksi: ' : 'Detected region: '}
                          {status.deviceLocationLabel}
                        </p>
                      )}
                      {!status.locationPermissionGranted && (
                        <p className="text-[11px] leading-relaxed text-[#FBBF24]">
                          {isId
                            ? 'Jika izin ditolak, notifikasi koneksi tetap berjalan dengan label "Lokasi tidak tersedia". Anda dapat mengaktifkannya kapan saja lewat Pengaturan Aplikasi > Izin > Lokasi.'
                            : 'If denied, connection alerts still work using "Lokasi tidak tersedia". You can enable it anytime in App Settings > Permissions > Location.'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => adapter.requestLocationPermission?.()}
                      className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        status.locationPermissionGranted
                          ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] hover:border-[#10B981]/60'
                      }`}
                    >
                      <span>
                        {status.locationPermissionGranted
                          ? isId
                            ? 'Lokasi Aktif'
                            : 'Location Active'
                          : isId
                          ? 'Aktifkan Izin Lokasi'
                          : 'Enable Location'}
                      </span>
                    </button>
                    {!status.locationPermissionGranted && (
                      <button
                        type="button"
                        onClick={() => adapter.openAppPermissionsSettings()}
                        className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-[#10B981]/60 hover:text-[#F1F5F9]"
                      >
                        <span>{isId ? 'Setelan Aplikasi' : 'App Settings'}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-[#1E293B] bg-[#0E1523] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-[11px] text-[#94A3B8]">
                {status.allRequiredReady
                  ? isId
                    ? 'Semua izin wajib latar belakang sudah siap.'
                    : 'All required background permissions are ready.'
                  : isId
                  ? 'Lengkapi langkah 1, 2, dan 3 agar tombol lanjut aktif.'
                  : 'Complete steps 1, 2, and 3 to unlock the app.'}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {!status.isNativeAndroid && (
                  <button
                    type="button"
                    onClick={onClosePreviewOrCompleted}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] px-4 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/50"
                  >
                    {isId ? 'Tutup' : 'Close'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!status.allRequiredReady}
                  onClick={() => {
                    const updated = adapter.completeSetup();
                    if (updated.setupCompleted) {
                      onClosePreviewOrCompleted();
                    }
                  }}
                  className="cuyara-btn-interactive inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#052E16] shadow-[0_0_24px_rgba(16,185,129,0.28)] hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isId ? 'Selesai & Jalankan Aplikasi' : 'Complete & Launch App'}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
