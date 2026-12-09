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
    <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
      <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <BatteryCharging className="mt-0.5 h-5 w-5 shrink-0 text-[#35C98A]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Watchdog Baterai, Network &amp; Auto-Recovery
            </h2>
            <p className="mt-0.5 text-xs text-[#AAA1AC]">
              Kebijakan Doze-mode whitelist, wake-lock terjadwal, dan pemulihan otomatis socket Baileys saat koneksi jaringan kembali stabil.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs">
          <PulseStatusDot
            active={!isOffline}
            tone={isOffline ? 'error' : 'success'}
          />
          {isOffline ? (
            <WifiOff className="h-3.5 w-3.5 text-[#F06476]" aria-hidden="true" />
          ) : (
            <Wifi className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
          )}
          <span className="font-mono text-[#F6F2F6]">{networkStatus}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7 text-xs">
          <label className="flex cursor-pointer items-center gap-3 text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={config.batteryOptimizationExempt}
              onChange={(e) =>
                onUpdateConfig({ ...config, batteryOptimizationExempt: e.target.checked })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Minta izin abaikan Optimasi Baterai (Doze Mode Whitelist Android)</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={config.wakeLockForScheduler}
              onChange={(e) =>
                onUpdateConfig({ ...config, wakeLockForScheduler: e.target.checked })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Gunakan Partial WakeLock singkat saat mengeksekusi Scheduler &amp; Broadcast</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={config.autoRecoverOnNetworkRestore}
              onChange={(e) =>
                onUpdateConfig({ ...config, autoRecoverOnNetworkRestore: e.target.checked })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Auto-Recover semua akun berstatus ERROR/RECONNECTING saat jaringan pulih</span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={config.autoRecoverOnError}
              onChange={(e) =>
                onUpdateConfig({ ...config, autoRecoverOnError: e.target.checked })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Auto-Retry berkala untuk socket error sesuai batas maksimal per akun</span>
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[#AAA1AC]">Interval Cek Kesehatan:</span>
            {[15, 30, 60].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdateConfig({ ...config, networkCheckIntervalSec: sec })}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                  config.networkCheckIntervalSec === sec
                    ? 'border-[#E92E9A] bg-[#E92E9A]/20 text-[#F6F2F6]'
                    : 'border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#302833] bg-[#09090B]/80 p-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F6F2F6]">
            <ShieldCheck className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
            <span>Simulasi Kondisi Jaringan &amp; Recovery</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#AAA1AC]">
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
                      ? 'border-[#F06476] bg-[#F06476]/15 text-[#F06476]'
                      : 'border-[#35C98A] bg-[#35C98A]/15 text-[#35C98A]'
                    : 'border-[#302833] bg-[#141217] text-[#AAA1AC] hover:text-[#F6F2F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRunWatchdogNow}
            className="cuyara-btn-interactive inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Jalankan Watchdog &amp; Recovery</span>
          </button>

          {lastRecoverySummary && (
            <p className="rounded-md border border-[#302833] bg-[#141217] px-3 py-2 text-[11px] text-[#35C98A]">
              {lastRecoverySummary}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
