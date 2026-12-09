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
            className="my-2 sm:my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-[#E92E9A]/45 bg-[#0E0C10] shadow-[0_24px_90px_rgba(0,0,0,0.9),0_0_42px_rgba(233,46,154,0.16)]"
          >
            {/* Header */}
            <div className="relative border-b border-[#302833] bg-[#141217] px-4 py-3.5 sm:px-6 sm:py-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E92E9A]/80 to-transparent"
              />
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <CuyaraMark size={40} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#E92E9A]/45 bg-[#E92E9A]/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F44BAA]">
                        {status.isNativeAndroid
                          ? isId
                            ? 'WAJIB SAAT AWAL INSTALL'
                            : 'REQUIRED INITIAL SETUP'
                          : isId
                          ? 'OPTIMASI LATAR BELAKANG'
                          : 'BACKGROUND OPTIMIZATION'}
                      </span>
                      <span className="font-mono text-[11px] text-[#AAA1AC]">
                        {status.manufacturer}
                        {status.model ? ` ${status.model}` : ''} · API {status.androidSdk}
                      </span>
                    </div>
                    <h2
                      id="cuyara-bg-setup-title"
                      className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F6F2F6]"
                    >
                      {isId
                        ? 'Aktifkan Izin Latar Belakang Agar Bot Tidak Mati'
                        : 'Enable Background Permissions to Keep Bot Alive'}
                    </h2>
                    <p className="text-xs leading-relaxed text-[#AAA1AC]">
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
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:border-[#E92E9A] hover:text-[#F6F2F6]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span
                    title={isId ? 'Lengkapi 3 izin wajib terlebih dahulu' : 'Complete required steps first'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#302833] bg-[#09090B] text-[#F0B44D]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>

              {/* Progress Strip */}
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#AAA1AC]">
                    {isId
                      ? `Izin Wajib: ${completedRequiredCount}/3 · Total Pemeriksaan: ${completedAllCount}/4`
                      : `Required: ${completedRequiredCount}/3 · Total Checks: ${completedAllCount}/4`}
                  </span>
                  <span
                    className={
                      status.allRequiredReady ? 'font-semibold text-[#35C98A]' : 'text-[#F0B44D]'
                    }
                  >
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#09090B] border border-[#302833]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      status.allRequiredReady ? 'bg-[#35C98A]' : 'bg-[#E92E9A]'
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
                    ? 'border-[#35C98A]/45 bg-[#141217]'
                    : 'border-[#302833] bg-[#141217]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.autostartConfirmedByUser
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/15 text-[#35C98A]'
                          : 'border-[#E92E9A]/40 bg-[#E92E9A]/15 text-[#F44BAA]'
                      }`}
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F6F2F6]">
                          {isId
                            ? '1. Jalankan Otomatis / Mulai Otomatis (Autostart)'
                            : '1. Enable Autostart / Background Launch'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.autostartConfirmedByUser
                              ? 'bg-[#35C98A]/15 text-[#35C98A]'
                              : 'bg-[#F06476]/15 text-[#F06476]'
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
                      <p className="text-xs leading-relaxed text-[#AAA1AC]">
                        {isId
                          ? 'Aktifkan sakelar Mulai Otomatis (Autostart / Auto-launch) untuk CUYARA Core agar layanan latar belakang tidak dicegah oleh sistem Xiaomi/OPPO/Vivo.'
                          : 'Enable the OEM Autostart / Auto-launch switch for CUYARA Core so the OS allows background execution.'}
                      </p>
                      <p className="text-[11px] text-[#8E8492]">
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
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E92E9A]/50 bg-[#1C1720] px-3 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:border-[#F44BAA]"
                  >
                    <span>
                      {isId ? 'Buka Pengaturan Mulai Otomatis' : 'Open Autostart Settings'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      adapter.confirmAutostartEnabled(!status.autostartConfirmedByUser)
                    }
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      status.autostartConfirmedByUser
                        ? 'border-[#35C98A]/60 bg-[#35C98A]/15 text-[#35C98A]'
                        : 'border-[#302833] bg-[#09090B] text-[#F6F2F6] hover:border-[#35C98A]/50'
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
                    ? 'border-[#35C98A]/45 bg-[#141217]'
                    : 'border-[#302833] bg-[#141217]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.notificationsEnabled
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/15 text-[#35C98A]'
                          : 'border-[#E92E9A]/40 bg-[#E92E9A]/15 text-[#F44BAA]'
                      }`}
                    >
                      <Bell className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F6F2F6]">
                          {isId ? '2. Izin Seluruh Notifikasi' : '2. Allow All Notifications'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.notificationsEnabled
                              ? 'bg-[#35C98A]/15 text-[#35C98A]'
                              : 'bg-[#F06476]/15 text-[#F06476]'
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
                      <p className="text-xs leading-relaxed text-[#AAA1AC]">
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
                        ? 'border-[#35C98A]/50 bg-[#35C98A]/10 text-[#35C98A]'
                        : 'border-[#E92E9A] bg-[#E92E9A] text-[#F6F2F6] hover:bg-[#F44BAA]'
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
                    ? 'border-[#35C98A]/45 bg-[#141217]'
                    : 'border-[#302833] bg-[#141217]'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.batteryOptimizationIgnored
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/15 text-[#35C98A]'
                          : 'border-[#E92E9A]/40 bg-[#E92E9A]/15 text-[#F44BAA]'
                      }`}
                    >
                      <BatteryCharging className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F6F2F6]">
                          {isId
                            ? '3. Matikan Penghematan Baterai (Tidak Dibatasi)'
                            : '3. Disable Battery Optimization (Unrestricted)'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.batteryOptimizationIgnored
                              ? 'bg-[#35C98A]/15 text-[#35C98A]'
                              : 'bg-[#F06476]/15 text-[#F06476]'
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
                      <p className="text-xs leading-relaxed text-[#AAA1AC]">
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
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/10 text-[#35C98A]'
                          : 'border-[#E92E9A] bg-[#E92E9A] text-[#F6F2F6] hover:bg-[#F44BAA]'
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
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
                      >
                        <span>
                          {isId ? 'Setelan Baterai OEM (MIUI/HyperOS)' : 'OEM Battery Saver'}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#AAA1AC]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. App Permissions & Auto-Revoke Exemption */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.autoRevokeWhitelisted
                    ? 'border-[#35C98A]/45 bg-[#141217]'
                    : 'border-[#302833] bg-[#141217]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.autoRevokeWhitelisted
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/15 text-[#35C98A]'
                          : 'border-[#F0B44D]/40 bg-[#F0B44D]/15 text-[#F0B44D]'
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
                        <h3 className="text-sm font-semibold text-[#F6F2F6]">
                          {isId
                            ? '4. Semua Izin Aplikasi & Nonaktifkan Auto-Revoke'
                            : '4. App Permissions & Disable Auto-Revoke'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.autoRevokeWhitelisted
                              ? 'bg-[#35C98A]/15 text-[#35C98A]'
                              : 'bg-[#F0B44D]/15 text-[#F0B44D]'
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
                      <p className="text-xs leading-relaxed text-[#AAA1AC]">
                        {isId
                          ? 'Pastikan semua izin yang dibutuhkan aktif dan nonaktifkan "Jeda aktivitas aplikasi jika tidak digunakan" agar Android tidak mencabut izin otomatis.'
                          : 'Ensure required app permissions stay granted and disable "Pause app activity if unused".'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => adapter.openAppPermissionsSettings()}
                    className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60"
                  >
                    <span>{isId ? 'Buka Izin Aplikasi' : 'Open App Permissions'}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 5. Optional Foreground City/Region Location */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  status.locationPermissionGranted
                    ? 'border-[#35C98A]/45 bg-[#141217]'
                    : 'border-[#302833] bg-[#141217]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        status.locationPermissionGranted
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/15 text-[#35C98A]'
                          : 'border-[#302833] bg-[#1C1720] text-[#AAA1AC]'
                      }`}
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F6F2F6]">
                          {isId
                            ? '5. Izin Lokasi Kota/Wilayah (Opsional)'
                            : '5. Foreground City/Region Location (Optional)'}
                        </h3>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            status.locationPermissionGranted
                              ? 'bg-[#35C98A]/15 text-[#35C98A]'
                              : 'bg-[#302833] text-[#AAA1AC]'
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
                      <p className="text-xs leading-relaxed text-[#AAA1AC]">
                        {isId
                          ? 'Hanya dipakai saat aplikasi dibuka untuk menampilkan nama kota/wilayah pada notifikasi status koneksi (tanpa koordinat GPS mentah & tanpa lokasi latar belakang).'
                          : 'Used only in foreground to resolve city/region name for connection alerts (no raw GPS coordinates or background location).'}
                      </p>
                      {status.deviceLocationLabel && (
                        <p
                          className={`font-mono text-[11px] ${
                            status.locationPermissionGranted ? 'text-[#35C98A]' : 'text-[#F0B44D]'
                          }`}
                        >
                          {isId ? 'Wilayah terdeteksi: ' : 'Detected region: '}
                          {status.deviceLocationLabel}
                        </p>
                      )}
                      {!status.locationPermissionGranted && (
                        <p className="text-[11px] leading-relaxed text-[#F0B44D]">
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
                          ? 'border-[#35C98A]/50 bg-[#35C98A]/10 text-[#35C98A]'
                          : 'border-[#302833] bg-[#1C1720] text-[#F6F2F6] hover:border-[#E92E9A]/60'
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
                        className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-[#AAA1AC] hover:border-[#E92E9A]/60 hover:text-[#F6F2F6]"
                      >
                        <span>{isId ? 'Setelan Aplikasi' : 'App Settings'}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-[#302833] bg-[#141217] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-[11px] text-[#AAA1AC]">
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
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/50"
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
                  className="cuyara-btn-interactive inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-1.5 text-xs font-semibold text-[#F6F2F6] shadow-[0_0_24px_rgba(233,46,154,0.3)] hover:bg-[#F44BAA] disabled:cursor-not-allowed disabled:opacity-40"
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
