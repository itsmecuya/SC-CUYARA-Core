import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  confirmTone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isPrimary = confirmTone === 'primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cuyara-confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#1E293B] bg-[#0E1523] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                isPrimary
                  ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]'
                  : 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FB7185]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="cuyara-confirm-modal-title"
                className="font-display text-base font-bold text-[#F1F5F9]"
              >
                {title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={cancelLabel}
            className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#131D2E] hover:text-[#F1F5F9] disabled:opacity-45"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#1E293B] pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[36px] rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#334155] disabled:opacity-45"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-45 ${
              isPrimary
                ? 'bg-[#10B981] text-[#052E16] hover:bg-[#34D399]'
                : 'bg-[#F43F5E] text-white hover:bg-[#E11D48]'
            }`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
