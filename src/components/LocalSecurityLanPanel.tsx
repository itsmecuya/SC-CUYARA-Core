import React, { useCallback, useEffect, useState } from 'react';
import {
  clearOwnerSecurityTokens,
  setOwnerReauthToken,
  setOwnerToken,
  type LanDashboardStatusPayload,
  type LocalOwnerStatusPayload,
} from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';

interface LocalSecurityLanPanelProps {
  onOwnerStatusChanged?: () => Promise<void> | void;
  onLocked?: () => void;
}

export const LocalSecurityLanPanel: React.FC<LocalSecurityLanPanelProps> = ({
  onOwnerStatusChanged,
  onLocked,
}) => {
  const [ownerStatus, setOwnerStatus] = useState<LocalOwnerStatusPayload | null>(null);
  const [lanStatus, setLanStatus] = useState<LanDashboardStatusPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Setup PIN (when not yet configured on host)
  const [setupName, setSetupName] = useState('Owner CUYARA');
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirmPin, setSetupConfirmPin] = useState('');

  // Change PIN
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');

  // Regenerate recovery codes
  const [regenPin, setRegenPin] = useState('');
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[] | null>(null);

  // Issue LAN dashboard token
  const [tokenLabel, setTokenLabel] = useState('Perangkat Wi-Fi');
  const [ttlMinutes, setTtlMinutes] = useState<number>(120);
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
  const [issuedExpiresAt, setIssuedExpiresAt] = useState<number | null>(null);

  const loadPanels = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [owner, lan] = await Promise.all([
        controlApiClient.getOwnerSecurityStatus(),
        controlApiClient.getLanDashboardStatus().catch(() => null),
      ]);
      setOwnerStatus(owner);
      setLanStatus(lan);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat status keamanan lokal.');
    }
  }, []);

  useEffect(() => {
    void loadPanels();
  }, [loadPanels]);

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNoticeMsg(`${label} disalin ke clipboard.`);
    } catch {
      setErrorMsg(`Gagal menyalin ${label}. Salin secara manual.`);
    }
  };

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (setupPin.trim().length < 6) {
      setErrorMsg('PIN / kata sandi Owner minimal 6 karakter.');
      return;
    }
    if (setupPin !== setupConfirmPin) {
      setErrorMsg('Konfirmasi PIN tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.setupLocalOwner({
        displayName: setupName.trim() || 'Owner CUYARA',
        pin: setupPin,
      });
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setNewRecoveryCodes(res.recoveryCodes);
      setSetupPin('');
      setSetupConfirmPin('');
      setNoticeMsg('PIN Owner lokal aktif. Simpan 6 kode pemulihan di bawah ini!');
      await loadPanels();
      await onOwnerStatusChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat PIN Owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (newPin.trim().length < 6) {
      setErrorMsg('PIN baru minimal 6 karakter.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setErrorMsg('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.changeLocalOwnerPin({
        currentPin,
        newPin,
      });
      setOwnerToken(res.ownerToken);
      setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setNoticeMsg('PIN Owner berhasil diperbarui. Sesi lama telah dicabut.');
      await loadPanels();
      await onOwnerStatusChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengganti PIN Owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await controlApiClient.regenerateRecoveryCodes(regenPin);
      setNewRecoveryCodes(res.recoveryCodes);
      setRegenPin('');
      setNoticeMsg('6 kode pemulihan baru dibuat. Kode lama tidak lagi berlaku.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat ulang kode pemulihan.');
    } finally {
      setBusy(false);
    }
  };

  const handleLockApp = async () => {
    setBusy(true);
    try {
      await controlApiClient.lockLocalOwner();
    } catch {
      // Ignore network hiccup during lock
    } finally {
      clearOwnerSecurityTokens();
      setBusy(false);
      onLocked?.();
    }
  };

  const handleToggleLan = async (start: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = start
        ? await controlApiClient.startLanDashboard()
        : await controlApiClient.stopLanDashboard();
      setLanStatus(next);
      setNoticeMsg(
        start
          ? `Local Web Dashboard aktif di port ${next.port} (khusus jaringan Wi-Fi/LAN privat).`
          : 'Local Web Dashboard LAN dihentikan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status dashboard LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueLanToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.issueLanDashboardToken({
        label: tokenLabel.trim() || 'Perangkat Wi-Fi',
        ttlMinutes,
        autoStart: true,
      });
      setIssuedUrl(res.url);
      setIssuedExpiresAt(res.expiresAtMs);
      setNoticeMsg('Token dashboard LAN diterbitkan. Tautan hanya ditampilkan sekali.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerbitkan token dashboard LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await controlApiClient.revokeLanDashboardToken(id);
      setNoticeMsg('Token dashboard dicabut.');
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut token.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.revokeAllLanDashboardTokens();
      setIssuedUrl(null);
      setNoticeMsg(`${res.revokedCount} token dashboard LAN dicabut.`);
      await loadPanels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencabut semua token.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {(errorMsg || noticeMsg) && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
            errorMsg
              ? 'border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]'
              : 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
          }`}
        >
          {errorMsg ? (
            <XCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{errorMsg || noticeMsg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Local Owner Security Card */}
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#E92E9A]" />
              <div>
                <h3 className="font-display text-base font-bold text-[#F6F2F6]">
                  Keamanan Owner Lokal
                </h3>
                <p className="text-[11px] text-[#AAA1AC]">
                  {ownerStatus?.keystoreBacked
                    ? 'Terenkripsi Android Keystore (AES-256-GCM)'
                    : 'Terenkripsi AES-256-GCM lokal · Validasi di runtime'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {ownerStatus?.configured && !ownerStatus?.isLanClient && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLockApp()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0B44D]/45 bg-[#F0B44D]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#F0B44D] hover:bg-[#F0B44D]/20"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kunci Aplikasi</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadPanels()}
                aria-label="Segarkan keamanan lokal"
                className="rounded-lg border border-[#302833] bg-[#09090B] p-1.5 text-[#AAA1AC] hover:text-[#F6F2F6]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {ownerStatus && (
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
                <p className="text-[10px] uppercase text-[#AAA1AC]">Status PIN</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    ownerStatus.configured ? 'text-[#35C98A]' : 'text-[#F0B44D]'
                  }`}
                >
                  {ownerStatus.configured ? 'AKTIF' : 'BELUM DIATUR'}
                </p>
              </div>
              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
                <p className="text-[10px] uppercase text-[#AAA1AC]">Kode Pemulihan</p>
                <p className="mt-0.5 font-mono font-semibold text-[#F6F2F6]">
                  {ownerStatus.remainingRecoveryCodes} tersisa
                </p>
              </div>
              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
                <p className="text-[10px] uppercase text-[#AAA1AC]">Izin Sensitif</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    ownerStatus.reauthValid ? 'text-[#35C98A]' : 'text-[#AAA1AC]'
                  }`}
                >
                  {ownerStatus.reauthValid ? 'TERVERIFIKASI' : 'PERLU PIN'}
                </p>
              </div>
            </div>
          )}

          {newRecoveryCodes && (
            <div className="rounded-xl border border-[#35C98A]/45 bg-[#35C98A]/10 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#35C98A]">
                  Simpan 6 Kode Pemulihan (Sekali Tampil)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      newRecoveryCodes.map((c, i) => `${i + 1}. ${c}`).join('\n'),
                      'Kode pemulihan'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-[#35C98A]/40 bg-[#09090B] px-2 py-1 text-[11px] text-[#35C98A]"
                >
                  <Copy className="h-3 w-3" />
                  <span>Salin</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[#F6F2F6]">
                {newRecoveryCodes.map((code) => (
                  <div
                    key={code}
                    className="rounded border border-[#302833] bg-[#09090B] px-2 py-1.5 text-center"
                  >
                    {code}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setNewRecoveryCodes(null)}
                className="text-[11px] text-[#AAA1AC] underline hover:text-[#F6F2F6]"
              >
                Tutup (saya sudah menyimpannya)
              </button>
            </div>
          )}

          {!ownerStatus?.configured ? (
            ownerStatus?.isLanClient ? (
              <div className="rounded-lg border border-[#F0B44D]/35 bg-[#F0B44D]/10 p-3 text-xs text-[#F0B44D]">
                Setup awal PIN Owner hanya dapat dilakukan langsung di HP host (127.0.0.1).
              </div>
            ) : (
              <form onSubmit={(e) => void handleSetupPin(e)} className="space-y-2.5 text-xs">
                <p className="text-[#AAA1AC]">
                  Atur PIN atau kata sandi Owner lokal agar pengaturan sensitif dan akses dashboard terlindungi.
                </p>
                <input
                  type="text"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Nama Owner"
                  className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupPin}
                    onChange={(e) => setSetupPin(e.target.value)}
                    placeholder="PIN / Sandi (min. 6)"
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupConfirmPin}
                    onChange={(e) => setSetupConfirmPin(e.target.value)}
                    placeholder="Ulangi PIN / Sandi"
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#E92E9A] px-4 py-2 font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
                >
                  Aktifkan PIN Owner Lokal
                </button>
              </form>
            )
          ) : (
            <div className="space-y-4 text-xs">
              <form
                onSubmit={(e) => void handleChangePin(e)}
                className="space-y-2 border-t border-[#302833] pt-3"
              >
                <p className="font-semibold text-[#F6F2F6] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#E92E9A]" />
                  <span>Ganti PIN / Kata Sandi Owner</span>
                </p>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  placeholder="PIN / Sandi saat ini"
                  className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="PIN baru (min. 6)"
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value)}
                    placeholder="Ulangi PIN baru"
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#E92E9A] px-3.5 py-2 font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
                >
                  Simpan PIN Baru
                </button>
              </form>

              <form
                onSubmit={(e) => void handleRegenerateCodes(e)}
                className="space-y-2 border-t border-[#302833] pt-3"
              >
                <p className="font-semibold text-[#F6F2F6]">Buat Ulang 6 Kode Pemulihan</p>
                <p className="text-[11px] text-[#AAA1AC]">
                  Jika lupa PIN, Anda juga bisa mengirim <code className="font-mono text-[#F44BAA]">#pinreset</code> dari WhatsApp Owner (OTP 5 menit, hanya berlaku di HP host).
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    required
                    value={regenPin}
                    onChange={(e) => setRegenPin(e.target.value)}
                    placeholder="Konfirmasi PIN Owner"
                    className="flex-1 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-semibold text-[#F44BAA] hover:border-[#E92E9A]"
                  >
                    Regenerate
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>

        {/* Local Web Dashboard (#DASBOR) LAN Card */}
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-3">
            <div className="flex items-center gap-2">
              {lanStatus?.running ? (
                <Wifi className="h-5 w-5 text-[#35C98A]" />
              ) : (
                <WifiOff className="h-5 w-5 text-[#AAA1AC]" />
              )}
              <div>
                <h3 className="font-display text-base font-bold text-[#F6F2F6]">
                  Local Web Dashboard (<code className="font-mono text-[#F44BAA]">#DASBOR</code>)
                </h3>
                <p className="text-[11px] text-[#AAA1AC]">
                  Khusus Wi-Fi / LAN privat · Internet publik diblokir otomatis
                </p>
              </div>
            </div>
            {lanStatus && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleLan(!lanStatus.running)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  lanStatus.running
                    ? 'border border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]'
                    : 'bg-[#35C98A] text-[#09090B]'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{lanStatus.running ? 'Matikan LAN' : 'Nyalakan LAN'}</span>
              </button>
            )}
          </div>

          {!lanStatus ? (
            <p className="text-xs text-[#AAA1AC]">
              Status Local Web Dashboard tidak tersedia pada mode ini.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
                  <p className="text-[10px] uppercase text-[#AAA1AC]">Status Listener</p>
                  <p
                    className={`mt-0.5 font-mono font-semibold ${
                      lanStatus.running ? 'text-[#35C98A]' : 'text-[#AAA1AC]'
                    }`}
                  >
                    {lanStatus.running ? `ONLINE :${lanStatus.port}` : 'NONAKTIF'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
                  <p className="text-[10px] uppercase text-[#AAA1AC]">IP LAN Terdeteksi</p>
                  <p className="mt-0.5 font-mono text-[#F6F2F6] truncate">
                    {lanStatus.lanIps.length > 0 ? lanStatus.lanIps.join(', ') : '127.0.0.1'}
                  </p>
                </div>
              </div>

              {issuedUrl && (
                <div className="rounded-xl border border-[#E92E9A]/45 bg-[#E92E9A]/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F6F2F6]">
                      URL Akses LAN (Sekali Tampil)
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText(issuedUrl, 'URL dashboard LAN')}
                      className="inline-flex items-center gap-1 rounded border border-[#E92E9A]/50 bg-[#09090B] px-2 py-1 text-[11px] text-[#F44BAA]"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Salin URL</span>
                    </button>
                  </div>
                  <p className="break-all rounded bg-[#09090B] p-2 font-mono text-[11px] text-[#35C98A]">
                    {issuedUrl}
                  </p>
                  {issuedExpiresAt && (
                    <p className="text-[10px] text-[#AAA1AC]">
                      Berlaku hingga: {formatIndonesianDateTime(issuedExpiresAt)}
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleIssueLanToken(e)} className="space-y-2">
                <p className="font-semibold text-[#F6F2F6]">
                  Terbitkan Token Akses LAN Baru (atau ketik{' '}
                  <code className="font-mono text-[#F44BAA]">#DASBOR</code> di WA)
                </p>
                <div className="grid gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={tokenLabel}
                    onChange={(e) => setTokenLabel(e.target.value)}
                    placeholder="Label (mis. Laptop Rumah)"
                    className="sm:col-span-6 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                  />
                  <select
                    value={ttlMinutes}
                    onChange={(e) => setTtlMinutes(Number(e.target.value))}
                    className="sm:col-span-3 rounded-lg border border-[#302833] bg-[#09090B] px-2 py-2 text-[#F6F2F6]"
                  >
                    <option value={15}>15 mnt</option>
                    <option value={60}>1 jam</option>
                    <option value={120}>2 jam</option>
                    <option value={480}>8 jam</option>
                    <option value={1440}>24 jam</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="sm:col-span-3 rounded-lg bg-[#E92E9A] px-3 py-2 font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-45"
                  >
                    Buat URL
                  </button>
                </div>
              </form>

              <div className="space-y-2 border-t border-[#302833] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F6F2F6]">
                    Token Aktif ({lanStatus.activeTokenCount})
                  </span>
                  {lanStatus.activeTokenCount > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRevokeAll()}
                      className="text-[11px] font-semibold text-[#F06476] hover:underline"
                    >
                      Cabut Semua
                    </button>
                  )}
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
                  {lanStatus.tokens.length === 0 ? (
                    <p className="p-3 text-[#AAA1AC]">Belum ada token dashboard LAN.</p>
                  ) : (
                    lanStatus.tokens.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 p-2.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#F6F2F6] truncate">
                            {t.label}{' '}
                            <span className="font-mono text-[#AAA1AC]">({t.tokenPreview})</span>
                          </p>
                          <p className="text-[10px] text-[#AAA1AC]">
                            {t.active
                              ? `Aktif s/d ${formatIndonesianTimeOnly(t.expiresAtMs)}`
                              : t.revoked
                                ? 'Dicabut'
                                : 'Kedaluwarsa'}
                            {t.lastIp ? ` · IP terakhir: ${t.lastIp}` : ''}
                          </p>
                        </div>
                        {t.active && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRevokeToken(t.id)}
                            title="Cabut token ini"
                            className="inline-flex items-center gap-1 rounded border border-[#F06476]/40 px-2 py-1 text-[10px] text-[#F06476] hover:bg-[#F06476]/10"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Cabut</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
