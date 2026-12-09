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
      <div className="w-full max-w-md rounded-2xl border border-[#302833] bg-[#141217] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#302833] pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[#E92E9A] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#F6F2F6]">
                Konfirmasi Ulang PIN Owner
              </h2>
              <p className="text-[11px] text-[#AAA1AC]">
                Izin berlaku 10 menit untuk tindakan sensitif.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#AAA1AC] leading-relaxed">
          {reason ||
            'Pengaturan sensitif (hapus sesi/bot, API key AI, pembayaran, plugin custom, backup, PIN Owner, atau kontrol #DASBOR LAN) memerlukan verifikasi ulang PIN Owner.'}
        </p>

        {errorMsg && (
          <div className="rounded-lg border border-[#F06476]/45 bg-[#F06476]/10 px-3 py-2 text-xs text-[#F06476]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
          <div>
            <label className="block text-[#AAA1AC] mb-1">PIN / Kata Sandi Owner</label>
            <input
              type="password"
              required
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN Owner"
              className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2.5 text-sm text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-[#AAA1AC] hover:text-[#F6F2F6]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy || !pin.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-bold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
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
