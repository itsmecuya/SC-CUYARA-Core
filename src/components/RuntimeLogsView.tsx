import React, { useState } from 'react';
import { exportSanitizedLogs } from '../core/runtimeManager';
import type { LogSeverity, RuntimeLogEntry, WhatsAppAccount } from '../core/types';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { Download, Trash2 } from 'lucide-react';

interface RuntimeLogsViewProps {
  logs: RuntimeLogEntry[];
  accounts: WhatsAppAccount[];
  onClearLogs: () => void;
}

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const RuntimeLogsView: React.FC<RuntimeLogsViewProps> = ({
  logs,
  accounts,
  onClearLogs,
}) => {
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | LogSeverity>('ALL');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const filtered = logs.filter((entry) => {
    if (accountFilter !== 'ALL' && entry.accountId !== accountFilter) return false;
    if (severityFilter !== 'ALL' && entry.severity !== severityFilter) return false;
    return true;
  });

  const handleExport = (format: 'txt' | 'json') => {
    const payload = exportSanitizedLogs(filtered, format);
    const filename = `cuyara-runtime-logs.${format}`;
    triggerTextDownload(
      filename,
      payload,
      format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'
    );
    setExportStatus(`Exported ${filtered.length} sanitized log entry(s) as ${filename}.`);
  };

  return (
    <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
      <div className="flex flex-col gap-4 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
            Sanitized Runtime Logs
          </h2>
          <p className="text-xs text-[#AAA1AC]">
            Sensitive session tokens, Noise keys, and credentials are automatically redacted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="log-account-filter" className="sr-only">
            Filter logs by account
          </label>
          <select
            id="log-account-filter"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
          >
            <option value="ALL">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>

          <label htmlFor="log-severity-filter" className="sr-only">
            Filter logs by severity
          </label>
          <select
            id="log-severity-filter"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | LogSeverity)}
            className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="INFO">INFO</option>
            <option value="WARN">WARN</option>
            <option value="ERROR">ERROR</option>
          </select>

          <button
            type="button"
            onClick={() => handleExport('txt')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
            <span>Export .txt</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('json')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
            <span>Export .json</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#AAA1AC] hover:text-[#F6F2F6]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <p className="mt-3 text-xs font-medium text-[#35C98A]">{exportStatus}</p>
      )}

      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#AAA1AC]">
          No runtime logs match the selected filter.
        </p>
      ) : (
        <div className="divide-y divide-[#302833]">
          {filtered.map((entry) => {
            const severityColor =
              entry.severity === 'ERROR'
                ? 'text-[#F06476]'
                : entry.severity === 'WARN'
                ? 'text-[#F0B44D]'
                : 'text-[#35C98A]';
            return (
              <div
                key={entry.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                  <span className="text-[#AAA1AC]">
                    {formatIndonesianTimeOnly(entry.timestampMs)}
                  </span>
                  <span className={severityColor}>{entry.severity}</span>
                  <span className="text-[#AAA1AC]">{entry.accountId ?? 'SYSTEM'}</span>
                </div>
                <p className="font-mono text-xs leading-relaxed text-[#F6F2F6] break-words">
                  {entry.message}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
