import React from 'react';
import type { NetworkStatusMode, WatchdogConfig } from '../core/types';
import { BatteryCharging, Wifi, WifiOff, RefreshCw, ShieldCheck } from 'lucide-react';
import { PulseStatusDot } from './StatusPrimitives';

interface WatchdogPanelProps {
  config: WatchdogConfig;
  networkStatus: NetworkStatusMode;
  lastRecoverySummary: string | null;
  onUpdateConfig: (next: WatchdogConfig) => void;
  onSimulateNetwork: (next: NetworkStatusMode) => void;
  onRunWatchdogNow: () => void;
}

export const WatchdogPanel: React.FC<WatchdogPanelProps> = ({
  config,
  networkStatus,
  lastRecoverySummary,
  onUpdateConfig,
  onSimulateNetwork,
  onRunWatchdogNow,
}) => {
  const isOffline = networkStatus === 'OFFLINE';

  return (
    <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6">
      <div className="flex flex-col gap-3 border-b border-[#1E293B] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <BatteryCharging className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Watchdog Baterai, Network &amp; Auto-Recovery
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Kebijakan Doze-mode whitelist, wake-lock terjadwal, dan pemulihan otomatis socket Baileys saat koneksi jaringan kembali stabil.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs">
          <PulseStatusDot
            active={!isOffline}
            tone={isOffline ? 'error' : 'success'}
          />
          {isOffline ? (
            <WifiOff className="h-3.5 w-3.5 text-[#FB7185]" aria-hidden="true" />
          ) : (
            <Wifi className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
          )}
          <span className="font-mono text-[#F1F5F9]">{networkStatus}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7 text-xs">
          <label className="flex cursor-pointer items-center gap-3 text-[#F1F5F9]">
            <input
              type="checkbox"
              checked={config.batteryOptimizationExempt}
              onChange={(e) =>
                onUpdateConfig({ ...config, batteryOptimizationExempt: e.target.checked })
              }
              className="h-4 w-4 accent-[#10B981]"
            />
            <span>Minta izin abaikan Optimasi Baterai (Doze Mode Whitelist Android)</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F1F5F9]">
            <input
              type="checkbox"
              checked={config.wakeLockForScheduler}
              onChange={(e) =>
                onUpdateConfig({ ...config, wakeLockForScheduler: e.target.checked })
              }
              className="h-4 w-4 accent-[#10B981]"
            />
            <span>Gunakan Partial WakeLock singkat saat mengeksekusi Scheduler &amp; Broadcast</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F1F5F9]">
            <input
              type="checkbox"
              checked={config.autoRecoverOnNetworkRestore}
              onChange={(e) =>
                onUpdateConfig({ ...config, autoRecoverOnNetworkRestore: e.target.checked })
              }
              className="h-4 w-4 accent-[#10B981]"
            />
            <span>Auto-Recover semua akun berstatus ERROR/RECONNECTING saat jaringan pulih</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F1F5F9]">
            <input
              type="checkbox"
              checked={config.autoRecoverOnError}
              onChange={(e) =>
                onUpdateConfig({ ...config, autoRecoverOnError: e.target.checked })
              }
              className="h-4 w-4 accent-[#10B981]"
            />
            <span>Auto-Retry berkala untuk socket error sesuai batas maksimal per akun</span>
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[#94A3B8]">Interval Cek Kesehatan:</span>
            {[15, 30, 60].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdateConfig({ ...config, networkCheckIntervalSec: sec })}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                  config.networkCheckIntervalSec === sec
                    ? 'border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]'
                    : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#070B12]/80 p-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
            <ShieldCheck className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <span>Simulasi Kondisi Jaringan &amp; Recovery</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#94A3B8]">
            Uji transisi Wi-Fi ↔ Seluler ↔ Offline untuk memverifikasi perilaku auto-recovery sebelum di-build ke perangkat Android.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'ONLINE_WIFI', label: 'Wi-Fi' },
                { id: 'ONLINE_CELLULAR', label: 'Seluler' },
                { id: 'OFFLINE', label: 'Offline' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSimulateNetwork(opt.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  networkStatus === opt.id
                    ? opt.id === 'OFFLINE'
                      ? 'border-[#FB7185] bg-[#FB7185]/15 text-[#FB7185]'
                      : 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#0E1523] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRunWatchdogNow}
            className="cuyara-btn-interactive inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Jalankan Watchdog &amp; Recovery</span>
          </button>

          {lastRecoverySummary && (
            <p className="rounded-md border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[11px] text-[#34D399]">
              {lastRecoverySummary}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
