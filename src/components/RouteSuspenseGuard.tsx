import React, { useEffect, useState } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export interface RouteSuspenseGuardProps {
  language: 'id' | 'en';
  timeoutMs?: number;
  onRetry?: () => void;
  onBackToDashboard?: () => void;
}

export function RouteSuspenseGuard({
  language,
  timeoutMs = 8_000,
  onRetry,
  onBackToDashboard,
}: RouteSuspenseGuardProps) {
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    setStalled(false);
    const delay = Math.max(500, Math.floor(timeoutMs));
    const timer = setTimeout(() => {
      setStalled(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [timeoutMs]);

  if (stalled) {
    return (
      <div
        role="alert"
        className="flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#F59E0B]/40 bg-[#0E1523]/95 p-8 text-center"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="max-w-md space-y-1.5">
          <p className="font-display text-sm font-semibold text-[#F1F5F9]">
            {language === 'id'
              ? 'Pemuatan modul halaman terlalu lama'
              : 'Page module is taking longer than expected'}
          </p>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            {language === 'id'
              ? 'Anda dapat mencoba memuat ulang modul ini atau kembali ke Dashboard tanpa kehilangan sesi.'
              : 'You can retry loading this module or return to the Dashboard safely.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] transition-colors hover:bg-[#34D399]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'id' ? 'Coba Muat Ulang' : 'Retry Module'}</span>
            </button>
          )}
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-4 py-2 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#10B981]/50"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'id' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#1E293B] bg-[#0E1523]/90 p-8 text-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#10B981]/30 border-t-[#10B981]" />
      <p className="font-mono text-xs text-[#94A3B8]">
        {language === 'id' ? 'Memuat modul halaman...' : 'Loading workspace module...'}
      </p>
    </div>
  );
}
