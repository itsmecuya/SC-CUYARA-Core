import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Bluetooth,
  CheckCircle2,
  ExternalLink,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  createSystemReliabilityBridge,
  readAppPermissionsStatus,
  requestNativeBluetoothPermission,
  requestNativeLocationPermission,
  subscribeAppPermissions,
  type AppPermissionItemStatus,
  type AppPermissionsSnapshot,
} from '../core/reliabilityBridge';

interface AppPermissionsPanelProps {
  isId: boolean;
}

function getStatusBadge(item: AppPermissionItemStatus, isId: boolean) {
  if (item.granted || item.state === 'GRANTED') {
    return {
      label: isId ? 'DIIZINKAN' : 'GRANTED',
      className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    };
  }
  if (item.state === 'PERMANENTLY_DENIED') {
    return {
      label: isId ? 'DITOLAK PERMANEN' : 'BLOCKED',
      className: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    };
  }
  if (item.state === 'DENIED') {
    return {
      label: isId ? 'DITOLAK' : 'DENIED',
      className: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    };
  }
  if (item.state === 'UNAVAILABLE') {
    return {
      label: isId ? 'MODE WEB' : 'WEB PREVIEW',
      className: 'border-slate-600/50 bg-slate-800/60 text-slate-300',
    };
  }
  return {
    label: isId ? 'BELUM DIMINTA' : 'NOT REQUESTED',
    className: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  };
}

export const AppPermissionsPanel: React.FC<AppPermissionsPanelProps> = ({ isId }) => {
  const bridge = useMemo(() => createSystemReliabilityBridge(), []);
  const [snapshot, setSnapshot] = useState<AppPermissionsSnapshot>(() =>
    readAppPermissionsStatus()
  );

  const refresh = useCallback(() => {
    setSnapshot(readAppPermissionsStatus());
  }, []);

  useEffect(() => {
    refresh();
    const unsubPerms = subscribeAppPermissions((next) => {
      setSnapshot(next);
    });
    const unsubRel = bridge.subscribe(() => {
      refresh();
    });
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      unsubPerms();
      unsubRel();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [bridge, refresh]);

  const items = [
    {
      key: 'notifications',
      title: isId ? 'Notifikasi Foreground Service' : 'Foreground Service Notifications',
      status: snapshot.notifications,
      icon: Bell,
      purpose: isId
        ? 'Wajib agar Android menampilkan status runtime aktif dan mencegah bot dihentikan di latar belakang.'
        : 'Required so Android keeps the active runtime notification visible in the background.',
      actionLabel: isId ? 'Minta Izin Notifikasi' : 'Request Notifications',
      onRequest: () => {
        bridge.requestNotifications();
        setTimeout(refresh, 300);
      },
    },
    {
      key: 'batteryOptimization',
      title: isId ? 'Pengecualian Optimasi Baterai' : 'Battery Optimization Exemption',
      status: snapshot.batteryOptimization,
      icon: BatteryCharging,
      purpose: isId
        ? 'Wajib agar koneksi WhatsApp WebSocket tidak diputus oleh Doze Mode saat layar mati.'
        : 'Required so Android Doze Mode does not suspend the WhatsApp WebSocket connection.',
      actionLabel: isId ? 'Atur Baterai' : 'Configure Battery',
      onRequest: () => {
        bridge.requestDisableBatteryOptimization();
        setTimeout(refresh, 300);
      },
    },
    {
      key: 'location',
      title: isId ? 'Lokasi / GPS Perangkat (Opsional)' : 'Device Location / GPS (Optional)',
      status: snapshot.location,
      icon: MapPin,
      purpose: isId
        ? 'Opsional & hanya diminta saat Anda menekan tombol. Dipakai untuk status lokasi perangkat (opt-in) tanpa mencuri lokasi di latar belakang.'
        : 'Optional and only requested when you tap the button. Used solely for opt-in device location status without background tracking.',
      actionLabel: isId ? 'Minta Izin Lokasi / GPS' : 'Request Location / GPS',
      onRequest: () => {
        requestNativeLocationPermission();
        setTimeout(refresh, 300);
      },
    },
    {
      key: 'bluetooth',
      title: isId ? 'Bluetooth & Printer (Opsional)' : 'Bluetooth & Printer (Optional)',
      status: snapshot.bluetooth,
      icon: Bluetooth,
      purpose: isId
        ? 'Opsional untuk memindai dan menghubungkan printer struk Bluetooth pada fitur kasir/toko.'
        : 'Optional for scanning and connecting Bluetooth thermal receipt printers.',
      actionLabel: isId ? 'Minta Izin Bluetooth' : 'Request Bluetooth',
      onRequest: () => {
        requestNativeBluetoothPermission();
        setTimeout(refresh, 300);
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              {isId ? 'Pusat Izin Aplikasi Android' : 'Android App Permissions Center'}
            </h3>
          </div>
          <p className="text-xs text-[#94A3B8]">
            {snapshot.isNativeAndroid
              ? isId
                ? `Terhubung langsung ke native Android SDK ${snapshot.androidSdk}. Status otomatis disinkronkan saat kembali ke aplikasi.`
                : `Connected to native Android SDK ${snapshot.androidSdk}. Status syncs automatically when returning to the app.`
              : isId
                ? 'Mode pratinjau browser: izin native Android hanya aktif di dalam APK CUYARA Core.'
                : 'Browser preview mode: native Android permissions are active inside the CUYARA Core APK.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#162033] px-3 py-2 text-xs font-semibold text-[#E2E8F0] transition hover:border-emerald-500/40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isId ? 'Segarkan' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => bridge.openAppPermissionsSettings()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {isId ? 'Buka Pengaturan Android' : 'Open Android Settings'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          const badge = getStatusBadge(item.status, isId);
          const isGranted = item.status.granted || item.status.state === 'GRANTED';
          const isBlocked = item.status.state === 'PERMANENTLY_DENIED';
          return (
            <div
              key={item.key}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0B111E] text-emerald-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-[#F1F5F9]">{item.title}</h4>
                      <span className="text-[11px] font-medium text-[#64748B]">
                        {item.status.required
                          ? isId
                            ? 'Wajib untuk stabilitas 24/7'
                            : 'Required for 24/7 stability'
                          : isId
                            ? 'Opsional · Tidak diminta otomatis'
                            : 'Optional · Never auto-requested'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">{item.purpose}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {isGranted ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {item.key === 'location' && snapshot.isNativeAndroid
                      ? isId
                        ? `Aktif (${item.status.fineGranted ? 'GPS Presisi' : 'Lokasi Perkiraan'})`
                        : `Active (${item.status.fineGranted ? 'Precise GPS' : 'Approximate'})`
                      : isId
                        ? 'Aktif & siap digunakan'
                        : 'Active and ready'}
                  </span>
                ) : isBlocked ? (
                  <button
                    type="button"
                    onClick={() => bridge.openAppPermissionsSettings()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {isId ? 'Izinkan di Pengaturan Android' : 'Allow in Android Settings'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!snapshot.isNativeAndroid}
                      onClick={item.onRequest}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {item.actionLabel}
                    </button>
                    {snapshot.isNativeAndroid && item.status.state === 'DENIED' && (
                      <button
                        type="button"
                        onClick={() => bridge.openAppPermissionsSettings()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#162033] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-emerald-500/40"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {isId ? 'Pengaturan' : 'Settings'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
