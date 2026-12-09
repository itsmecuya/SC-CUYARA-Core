import { runAccountHealthWatchdogTick, sanitizeLogMessage, type RuntimeState } from './runtimeManager';
import type { NetworkStatusMode, WatchdogConfig } from './types';

export const DEFAULT_WATCHDOG_CONFIG: WatchdogConfig = {
  batteryOptimizationExempt: true,
  wakeLockForScheduler: true,
  autoRecoverOnNetworkRestore: true,
  autoRecoverOnError: true,
  networkCheckIntervalSec: 30,
};

export function detectBrowserNetworkStatus(): NetworkStatusMode {
  if (typeof navigator === 'undefined') return 'ONLINE_WIFI';
  if (navigator.onLine === false) return 'OFFLINE';

  const navWithConn = navigator as Navigator & {
    connection?: { type?: string; effectiveType?: string };
  };
  const connType = navWithConn.connection?.type?.toLowerCase();
  if (connType === 'cellular') return 'ONLINE_CELLULAR';
  return 'ONLINE_WIFI';
}

export interface WatchdogEvaluationResult {
  state: RuntimeState;
  recoveredAccountIds: string[];
  summary: string;
}

export function evaluateWatchdogRecovery(params: {
  runtime: RuntimeState;
  watchdog: WatchdogConfig;
  prevNetwork: NetworkStatusMode;
  nextNetwork: NetworkStatusMode;
  nowMs?: number;
  v2SourceAvailable?: boolean;
}): WatchdogEvaluationResult {
  const nowMs = params.nowMs ?? Date.now();
  const { runtime, watchdog, prevNetwork, nextNetwork } = params;

  if (nextNetwork === 'OFFLINE') {
    const summary = 'Watchdog: jaringan perangkat OFFLINE — retry socket ditunda hingga koneksi kembali.';
    return {
      state: {
        ...runtime,
        logs: [
          {
            id: `log_${nowMs}_net_off`,
            timestampMs: nowMs,
            accountId: null,
            severity: 'WARN' as const,
            message: sanitizeLogMessage(summary),
          },
          ...runtime.logs,
        ].slice(0, 300),
      },
      recoveredAccountIds: [],
      summary,
    };
  }

  const networkRestored = prevNetwork === 'OFFLINE';
  const candidates = runtime.accounts.filter(
    (a) =>
      a.config.autoReconnect &&
      (a.state === 'ERROR' || a.state === 'RECONNECTING') &&
      a.reconnectAttempts < a.config.maxReconnectAttempts
  );

  const shouldRecover =
    (networkRestored && watchdog.autoRecoverOnNetworkRestore) ||
    (!networkRestored && watchdog.autoRecoverOnError);

  if (!shouldRecover || candidates.length === 0) {
    const summary = networkRestored
      ? `Watchdog: jaringan pulih (${nextNetwork}); tidak ada akun yang perlu auto-recover.`
      : `Watchdog check selesai (${nextNetwork}) — semua runtime dalam kondisi stabil.`;
    return {
      state: {
        ...runtime,
        logs: [
          {
            id: `log_${nowMs}_wd_ok`,
            timestampMs: nowMs,
            accountId: null,
            severity: 'INFO' as const,
            message: sanitizeLogMessage(summary),
          },
          ...runtime.logs,
        ].slice(0, 300),
      },
      recoveredAccountIds: [],
      summary,
    };
  }

  const nextState = runAccountHealthWatchdogTick(runtime, nowMs, {
    v2SourceAvailable: Boolean(params.v2SourceAvailable),
  });
  const recoveredIds = candidates.map((c) => c.id);
  const summary = networkRestored
    ? `Watchdog Auto-Recovery (${nextNetwork}): memulihkan ${recoveredIds.length} akun setelah koneksi kembali.`
    : `Watchdog Error Recovery (${nextNetwork}): mencoba reconnect ${recoveredIds.length} akun.`;

  return {
    state: {
      ...nextState,
      logs: [
        {
          id: `log_${nowMs}_wd_rec`,
          timestampMs: nowMs,
          accountId: null,
          severity: 'INFO' as const,
          message: sanitizeLogMessage(summary),
        },
        ...nextState.logs,
      ].slice(0, 300),
    },
    recoveredAccountIds: recoveredIds,
    summary,
  };
}
