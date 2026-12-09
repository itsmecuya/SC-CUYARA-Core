import React, { useCallback, useEffect, useState } from 'react';
import type { AuthPolicyPayload, AuthUserAccount } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { ShieldCheck, UserPlus, Users, X, Ban, CheckCircle2, KeyRound } from 'lucide-react';

interface AdminUsersModalProps {
  open: boolean;
  onClose: () => void;
}

export const AdminUsersModal: React.FC<AdminUsersModalProps> = ({ open, onClose }) => {
  const [users, setUsers] = useState<AuthUserAccount[]>([]);
  const [policy, setPolicy] = useState<AuthPolicyPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newMaxBots, setNewMaxBots] = useState(5);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await controlApiClient.listUsers();
      setUsers(res.users);
      setPolicy(res.policy);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadData();
    }
  }, [open, loadData]);

  if (!open) return null;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await controlApiClient.createUser({
        username: newUsername,
        displayName: newDisplayName || newUsername,
        password: newPassword,
        role: 'USER',
        maxBots: newMaxBots,
      });
      setUsers((prev) => [...prev, created]);
      setNewUsername('');
      setNewDisplayName('');
      setNewPassword('');
      setMsg(`Akun "${created.username}" berhasil dibuat (maks. ${created.maxBots} bot).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal membuat akun pengguna.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDisabled = async (u: AuthUserAccount) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const updated = await controlApiClient.updateUser(u.id, { disabled: !u.disabled });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setMsg(
        updated.disabled
          ? `Akun ${updated.username} dinonaktifkan.`
          : `Akun ${updated.username} diaktifkan kembali.`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui status akun.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (userId: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await controlApiClient.updateUser(userId, { newPassword: resetPasswordInput });
      setResetTargetId(null);
      setResetPasswordInput('');
      setMsg('Kata sandi akun diperbarui dan token sesi lama dicabut.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mereset kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSelfReg = async () => {
    if (!policy) return;
    setBusy(true);
    setErr(null);
    try {
      const next = await controlApiClient.updateAuthPolicy({
        allowSelfRegistration: !policy.allowSelfRegistration,
      });
      setPolicy(next);
      setMsg(
        next.allowSelfRegistration
          ? 'Pendaftaran mandiri dibuka (siapa saja yang punya URL bisa daftar).'
          : 'Mode undangan aktif (hanya Admin yang dapat menambah akun).'
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mengubah kebijakan pendaftaran.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-[#1E293B] bg-[#0E1523] p-4 sm:p-6 shadow-2xl space-y-5 my-2 sm:my-auto">
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#10B981]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                Kelola Akun Pengguna & Kuota Bot
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Tambahkan teman agar mereka memakai workspace & sesi WhatsApp terisolasi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel pengguna"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {msg && (
          <div className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#34D399]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FB7185]">
            {err}
          </div>
        )}

        {policy && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#070B12] p-3.5 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[#F1F5F9]">Kebijakan Pendaftaran Akun</p>
              <p className="text-[#94A3B8]">
                {policy.allowSelfRegistration
                  ? 'Terbuka: Pengunjung bisa membuat akun USER baru dari halaman login.'
                  : 'Mode Undangan (Direkomendasikan): Hanya Admin yang bisa membuat akun baru.'}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleSelfReg()}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                policy.allowSelfRegistration
                  ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]'
                  : 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
              }`}
            >
              {policy.allowSelfRegistration ? 'Tutup Pendaftaran Mandiri' : 'Izinkan Daftar Mandiri'}
            </button>
          </div>
        )}

        {/* Create User Form */}
        <form
          onSubmit={(e) => void handleCreateUser(e)}
          className="rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-3 text-xs"
        >
          <p className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[#10B981]" />
            <span>Buat Akun Teman Baru</span>
          </p>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="username (huruf kecil)"
              className="rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
            <input
              type="text"
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="Nama Tampilan"
              className="rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi (min 8)"
              className="rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={25}
                value={newMaxBots}
                onChange={(e) => setNewMaxBots(Math.max(1, Number(e.target.value) || 5))}
                title="Maksimal bot WhatsApp"
                className="w-16 rounded-lg border border-[#1E293B] bg-[#0E1523] px-2 py-2 text-center font-mono text-[#F1F5F9]"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
              >
                Tambah
              </button>
            </div>
          </div>
        </form>

        {/* Users List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-[#1E293B] rounded-xl border border-[#1E293B] bg-[#070B12]">
          {loading ? (
            <p className="p-4 text-xs text-[#94A3B8]">Memuat daftar akun...</p>
          ) : users.length === 0 ? (
            <p className="p-4 text-xs text-[#94A3B8]">Belum ada akun pengguna.</p>
          ) : (
            users.map((u) => (
              <div key={u.id} className="p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#F1F5F9]">{u.displayName}</span>
                      <span className="font-mono text-[11px] text-[#22D3EE]">@{u.username}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                          u.role === 'ADMIN'
                            ? 'border-[#10B981]/45 bg-[#10B981]/15 text-[#34D399]'
                            : 'border-[#1E293B] bg-[#0E1523] text-[#94A3B8]'
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.disabled && (
                        <span className="rounded border border-[#F43F5E]/45 bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#FB7185]">
                          NONAKTIF
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[#94A3B8]">
                      ID: {u.id} · Kuota Maks: {u.maxBots} bot
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(resetTargetId === u.id ? null : u.id);
                        setResetPasswordInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Reset Sandi</span>
                    </button>
                    {u.id !== 'admin' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleDisabled(u)}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                          u.disabled
                            ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                            : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                        }`}
                      >
                        {u.disabled ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Aktifkan</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-3 w-3" />
                            <span>Nonaktifkan</span>
                          </>
                        )}
                      </button>
                    )}
                    {u.id === 'admin' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#34D399]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Owner</span>
                      </span>
                    )}
                  </div>
                </div>

                {resetTargetId === u.id && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="password"
                      minLength={8}
                      value={resetPasswordInput}
                      onChange={(e) => setResetPasswordInput(e.target.value)}
                      placeholder="Kata sandi baru (min. 8 karakter)"
                      className="flex-1 rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-1.5 text-xs text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      disabled={busy || resetPasswordInput.length < 8}
                      onClick={() => void handleResetPassword(u.id)}
                      className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
                    >
                      Simpan
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
