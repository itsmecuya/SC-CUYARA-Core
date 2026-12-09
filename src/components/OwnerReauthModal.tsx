import React, { useState } from 'react';
import { setOwnerReauthToken } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { KeyRound, ShieldAlert, X } from 'lucide-react';

interface OwnerReauthModalProps {
  open: boolean;
  reason?: string | null;
  onClose: () => void;
  onVerified: (expiresAtMs: number) => void;
}

export const OwnerReauthModal: React.FC<OwnerReauthModalProps> = ({
  open,
  reason,
  onClose,
  onVerified,
}) => {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await controlApiClient.reauthLocalOwner(pin);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setPin('');
      onVerified(res.reauthExpiresAtMs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verifikasi ulang PIN Owner gagal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#1E293B] bg-[#0E1523] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#1E293B] pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[#10B981] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                Konfirmasi Ulang PIN Owner
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                Izin berlaku 10 menit untuk tindakan sensitif.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#94A3B8] leading-relaxed">
          {reason ||
            'Pengaturan sensitif (hapus sesi/bot, API key AI, pembayaran, plugin custom, backup, PIN Owner, atau kontrol #DASBOR LAN) memerlukan verifikasi ulang PIN Owner.'}
        </p>

        {errorMsg && (
          <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FB7185]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
          <div>
            <label className="block text-[#94A3B8] mb-1">PIN / Kata Sandi Owner</label>
            <input
              type="password"
              required
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN Owner"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2 text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy || !pin.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{busy ? 'Memverifikasi...' : 'Verifikasi & Lanjutkan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
