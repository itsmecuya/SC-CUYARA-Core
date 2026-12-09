import React, { useCallback, useEffect, useState } from 'react';
import type {
  BankAccountEntry,
  BotAssignmentScope,
  BotLanguage,
  DynamicQrisProvider,
  DynamicQrisTransaction,
  EwalletAccountEntry,
  MultiBotSnapshot,
  PaymentSettingsPublic,
} from '../core/autoReadStoryTypes';
import { buildAuthenticatedMediaUrl } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianDateTime } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';

interface PaymentSettingsViewProps {
  language: BotLanguage;
  isMock: boolean;
  botsSnapshot: MultiBotSnapshot | null;
}

function readFileAsBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca gambar Static QRIS.'));
    reader.readAsDataURL(file);
  });
}

export const PaymentSettingsView: React.FC<PaymentSettingsViewProps> = ({
  language,
  isMock,
  botsSnapshot,
}) => {
  const [settings, setSettings] = useState<PaymentSettingsPublic | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<
    | null
    | { type: 'remove_qris' }
    | { type: 'clear_secrets' }
    | { type: 'confirm_tx'; txId: string; status: 'PAID' | 'FAILED'; label: string }
  >(null);

  // General Bank & Ewallet state
  const [botScope, setBotScope] = useState<BotAssignmentScope>('GLOBAL');
  const [assignedBotId, setAssignedBotId] = useState('default');
  const [paymentNote, setPaymentNote] = useState('');
  const [staticQrisEnabled, setStaticQrisEnabled] = useState(false);
  const [banks, setBanks] = useState<BankAccountEntry[]>([]);
  const [ewallets, setEwallets] = useState<EwalletAccountEntry[]>([]);

  // Dynamic QRIS state
  const [dynamicEnabled, setDynamicEnabled] = useState(false);
  const [dynamicProvider, setDynamicProvider] = useState<DynamicQrisProvider>('NONE');
  const [merchantId, setMerchantId] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [emvcoPayload, setEmvcoPayload] = useState('');
  const [sandboxMode, setSandboxMode] = useState(true);
  const [customEndpointUrl, setCustomEndpointUrl] = useState('');
  const [expiryMinutes, setExpiryMinutes] = useState(15);
  const [serverKeyInput, setServerKeyInput] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');

  // Dynamic QRIS test generator
  const [testAmount, setTestAmount] = useState('15000');
  const [testOrderCode, setTestOrderCode] = useState('');
  const [testCustomerName, setTestCustomerName] = useState('');
  const [generatedTx, setGeneratedTx] = useState<{
    transaction: DynamicQrisTransaction;
    qrDataUrl: string;
  } | null>(null);

  const hydrate = useCallback((p: PaymentSettingsPublic) => {
    setSettings(p);
    setBotScope(p.botScope);
    setAssignedBotId(p.assignedBotId || 'default');
    setPaymentNote(p.paymentNote);
    setStaticQrisEnabled(p.staticQrisEnabled);
    setBanks(p.bankAccounts ?? []);
    setEwallets(p.ewallets ?? []);
    setDynamicEnabled(p.dynamicQrisEnabled);
    setDynamicProvider(p.dynamicProvider);
    setMerchantId(p.dynamicMerchantId);
    setMerchantName(p.dynamicMerchantName);
    setEmvcoPayload(p.staticQrisPayload || '');
    setSandboxMode(p.dynamicSandboxMode);
    setCustomEndpointUrl(p.dynamicCustomEndpointUrl);
    setExpiryMinutes(p.dynamicExpiryMinutes);
  }, []);

  const loadPayments = useCallback(async () => {
    if (isMock) return;
    setErrorMsg(null);
    try {
      const data = await controlApiClient.getPaymentSettings();
      hydrate(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pengaturan pembayaran.');
    }
  }, [isMock, hydrate]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await controlApiClient.updatePaymentGeneral({
        botScope,
        assignedBotId,
        paymentNote,
        staticQrisEnabled,
        bankAccounts: banks.filter((b) => b.bankName.trim() && b.accountNumber.trim()),
        ewallets: ewallets.filter((w) => w.provider.trim() && w.number.trim()),
      });
      hydrate(updated);
      setNoticeMsg('Rekening Bank, E-Wallet & Static QRIS toggle tersimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pembayaran.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadStaticQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const b64 = await readFileAsBase64DataUrl(file);
      let detectedEmvcoPayload: string | undefined;
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window && typeof createImageBitmap === 'function') {
        try {
          const DetectorCtor = (window as unknown as {
            BarcodeDetector: new (opts?: { formats?: string[] }) => {
              detect: (src: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
            };
          }).BarcodeDetector;
          const detector = new DetectorCtor({ formats: ['qr_code'] });
          const bitmap = await createImageBitmap(file);
          try {
            const barcodes = await detector.detect(bitmap);
            const raw = barcodes.find((b) => typeof b.rawValue === 'string' && b.rawValue.startsWith('000201'))?.rawValue;
            if (raw) detectedEmvcoPayload = raw.trim();
          } finally {
            bitmap.close();
          }
        } catch {
          // Abaikan jika browser/WebView belum mendukung BarcodeDetector; upload gambar tetap lanjut.
        }
      }

      const updated = await controlApiClient.uploadStaticQris(b64, detectedEmvcoPayload);
      hydrate(updated);
      if (detectedEmvcoPayload && updated.staticQrisPayloadConfigured) {
        setNoticeMsg(
          `Gambar Static QRIS tersimpan & payload EMVCo QRIS terdeteksi otomatis (${updated.staticQrisMerchantName || 'Merchant QRIS'}).`
        );
      } else {
        setNoticeMsg(
          'Gambar Static QRIS berhasil diunggah untuk #qris. Untuk mengaktifkan #qris <nominal> tanpa payment gateway, tempel payload EMVCo QRIS di panel Dynamic QRIS.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah Static QRIS.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveStaticQris = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await controlApiClient.removeStaticQris();
      hydrate(updated);
      setNoticeMsg('Gambar Static QRIS dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus Static QRIS.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDynamic = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await controlApiClient.updateDynamicQrisConfig({
        dynamicQrisEnabled: dynamicEnabled,
        dynamicProvider,
        dynamicMerchantId: merchantId,
        dynamicMerchantName: merchantName,
        dynamicSandboxMode: sandboxMode,
        dynamicCustomEndpointUrl: customEndpointUrl,
        dynamicExpiryMinutes: expiryMinutes,
        emvcoPayload: dynamicProvider === 'LOCAL_EMVCO' || emvcoPayload.trim() ? emvcoPayload.trim() : undefined,
        serverKey: serverKeyInput.trim() || undefined,
        webhookSecret: webhookSecretInput.trim() || undefined,
      });
      setServerKeyInput('');
      setWebhookSecretInput('');
      hydrate(updated);
      setNoticeMsg(
        dynamicProvider === 'LOCAL_EMVCO'
          ? 'Konfigurasi Dynamic QRIS Lokal (EMVCo tanpa gateway) tersimpan. Pembayaran pembeli wajib dikonfirmasi manual lewat mutasi.'
          : 'Konfigurasi Dynamic QRIS & kredensial terenkripsi AES-256-GCM tersimpan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi Dynamic QRIS.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearSecrets = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await controlApiClient.updateDynamicQrisConfig({
        dynamicQrisEnabled: false,
        clearSecrets: true,
      });
      hydrate(updated);
      setNoticeMsg('Kredensial server key & webhook secret Dynamic QRIS dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan secret gateway.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDynamicQris = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.createDynamicQris({
        amount: Number(testAmount) || 0,
        orderCode: testOrderCode.trim() || undefined,
        customerName: testCustomerName.trim() || undefined,
      });
      setGeneratedTx(res);
      await loadPayments();
      setNoticeMsg(`Dynamic QRIS dibuat (${res.transaction.referenceId}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat Dynamic QRIS.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmTransaction = async (txId: string, status: 'PAID' | 'FAILED') => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.confirmPaymentTransaction(txId, status);
      await loadPayments();
      if (generatedTx && generatedTx.transaction.id === res.transaction.id) {
        setGeneratedTx({ ...generatedTx, transaction: res.transaction });
      }
      setNoticeMsg(
        status === 'PAID'
          ? `Transaksi ${res.transaction.referenceId} dikonfirmasi LUNAS secara manual${res.orderUpdated ? ' & pesanan diperbarui' : ''}.`
          : `Transaksi ${res.transaction.referenceId} ditandai ${status}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status transaksi.');
    } finally {
      setBusy(false);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6">
        <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
          Payment Settings & QRIS (Backend Diperlukan)
        </h2>
        <p className="mt-2 text-sm text-[#94A3B8]">
          Pengelolaan Rekening Bank, E-Wallet, Static QRIS, Dynamic QRIS, dan enkripsi secret payment gateway berjalan di backend Node.js.
        </p>
      </section>
    );
  }

  const bots = botsSnapshot?.bots ?? [];
  const txs = settings?.transactions ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Clarity Banner (#qris vs #qr) */}
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#10B981]" />
              <h2 className="font-display text-xl font-extrabold text-[#F1F5F9]">
                {language === 'id' ? 'Pengaturan Pembayaran & QRIS' : 'Payments & QRIS Settings'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Rekening Bank, E-Wallet, Static QRIS Upload, Dynamic QRIS Lokal (EMVCo tanpa gateway), dan Gateway API (Midtrans / Xendit / Custom) terenkripsi AES-256-GCM.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#34D399]/45 bg-[#34D399]/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#34D399]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{dynamicProvider === 'LOCAL_EMVCO' ? 'Konfirmasi Manual Pemilik' : 'Webhook Fail-Closed Verification'}</span>
          </span>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Pemisahan Perintah WA:</strong>{' '}
            <code className="font-mono font-bold">#qris</code> / <code className="font-mono font-bold">#bayar</code> mengirim informasi pembayaran & QRIS di halaman ini, sedangkan{' '}
            <code className="font-mono font-bold">#qr</code> / <code className="font-mono font-bold">#qrmedia</code> tetap khusus untuk fitur utilitas QR Maker (bukan pembayaran).
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]'
                : 'border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {/* Bank, E-Wallet & Static QRIS */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#1E293B] pb-3">
            <Building2 className="h-4 w-4 text-[#10B981]" />
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Transfer Bank, E-Wallet & Catatan Pembayaran
            </h3>
          </div>

          <form onSubmit={(e) => void handleSaveGeneral(e)} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[#94A3B8]">Cakupan Bot Pembayaran</label>
                <select
                  value={botScope}
                  onChange={(e) => setBotScope(e.target.value as BotAssignmentScope)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                >
                  <option value="GLOBAL">GLOBAL (Semua Bot)</option>
                  <option value="SPECIFIC">SPECIFIC (Satu Bot)</option>
                </select>
              </div>
              {botScope === 'SPECIFIC' && (
                <div>
                  <label className="block text-[#94A3B8]">Bot Pembayaran</label>
                  <select
                    value={assignedBotId}
                    onChange={(e) => setAssignedBotId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  >
                    {bots.length === 0 ? (
                      <option value="default">default</option>
                    ) : (
                      bots.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label} ({b.id})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>

            {/* Bank Accounts */}
            <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#F1F5F9]">Rekening Bank ({banks.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setBanks((prev) => [
                      ...prev,
                      {
                        id: `bank_${Date.now()}`,
                        bankName: '',
                        accountNumber: '',
                        accountHolder: '',
                        enabled: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22D3EE]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Tambah Bank</span>
                </button>
              </div>
              {banks.map((b, idx) => (
                <div key={b.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={b.bankName}
                    onChange={(e) =>
                      setBanks((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, bankName: e.target.value } : item))
                      )
                    }
                    placeholder="BCA / BRI"
                    className="col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={b.accountNumber}
                    onChange={(e) =>
                      setBanks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, accountNumber: e.target.value } : item
                        )
                      )
                    }
                    placeholder="No. Rekening"
                    className="col-span-4 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={b.accountHolder}
                    onChange={(e) =>
                      setBanks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, accountHolder: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Atas Nama"
                    className="col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                  />
                  <input
                    type="checkbox"
                    checked={b.enabled}
                    onChange={(e) =>
                      setBanks((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, enabled: e.target.checked } : item))
                      )
                    }
                    className="col-span-1 mx-auto accent-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={() => setBanks((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* E-Wallets */}
            <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F1F5F9]">
                  <Wallet className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>E-Wallet ({ewallets.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEwallets((prev) => [
                      ...prev,
                      {
                        id: `ew_${Date.now()}`,
                        provider: 'DANA',
                        number: '',
                        holder: '',
                        enabled: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22D3EE]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Tambah E-Wallet</span>
                </button>
              </div>
              {ewallets.map((w, idx) => (
                <div key={w.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={w.provider}
                    onChange={(e) =>
                      setEwallets((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, provider: e.target.value } : item))
                      )
                    }
                    placeholder="DANA/OVO/GoPay"
                    className="col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={w.number}
                    onChange={(e) =>
                      setEwallets((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, number: e.target.value } : item))
                      )
                    }
                    placeholder="08xxx"
                    className="col-span-4 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={w.holder}
                    onChange={(e) =>
                      setEwallets((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, holder: e.target.value } : item))
                      )
                    }
                    placeholder="Atas Nama"
                    className="col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                  />
                  <input
                    type="checkbox"
                    checked={w.enabled}
                    onChange={(e) =>
                      setEwallets((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, enabled: e.target.checked } : item))
                      )
                    }
                    className="col-span-1 mx-auto accent-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={() => setEwallets((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[#94A3B8]">Catatan Instruksi Pembayaran (`#bayar` / `#qris`)</label>
              <textarea
                rows={2}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-[#F1F5F9]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              Simpan Rekening & Pengaturan Umum
            </button>
          </form>
        </section>

        {/* Static QRIS Upload */}
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#10B981]" />
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">Static QRIS Image</h3>
            </div>
            <label className="flex items-center gap-1.5 text-xs text-[#F1F5F9]">
              <input
                type="checkbox"
                checked={staticQrisEnabled}
                onChange={(e) => setStaticQrisEnabled(e.target.checked)}
                className="accent-[#10B981]"
              />
              <span>Aktif</span>
            </label>
          </div>

          <p className="text-xs text-[#94A3B8]">
            Unggah gambar Static QRIS merchant Anda (PNG/JPEG/WebP, maks 4 MB). Akan dikirim ketika pengguna mengirim <code className="font-mono text-[#22D3EE]">#qris</code> tanpa nominal.
          </p>

          {settings?.staticQrisUploaded ? (
            <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-4 space-y-3 text-center">
              <img
                src={buildAuthenticatedMediaUrl(
                  `/api/bot/payments/static-qris/file?v=${settings.staticQrisUpdatedAtMs ?? 0}`
                )}
                alt="Static QRIS Merchant"
                className="mx-auto max-h-56 rounded bg-white p-2 object-contain"
              />
              <div className="flex items-center justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-3 py-1.5 text-xs text-[#F1F5F9]">
                  <Upload className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Ganti Gambar</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleUploadStaticQris(e)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingConfirm({ type: 'remove_qris' })}
                  className="inline-flex items-center gap-1 rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-3 py-1.5 text-xs text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] p-8 text-xs text-[#94A3B8] hover:border-[#10B981]">
              <Upload className="h-6 w-6 text-[#10B981]" />
              <span>Pilih Gambar Static QRIS (PNG/JPG/WebP)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadStaticQris(e)}
                className="hidden"
              />
            </label>
          )}
        </section>
      </div>

      {/* Dynamic QRIS Config & Test Generator */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              {dynamicProvider === 'LOCAL_EMVCO'
                ? 'Dynamic QRIS Lokal (EMVCo Tanpa Gateway)'
                : 'Dynamic QRIS (Lokal EMVCo / Gateway Terenkripsi)'}
            </h3>
            <span className="font-mono text-[10px] text-[#34D399]">
              {dynamicProvider === 'LOCAL_EMVCO' ? 'EMVCo CRC-16' : 'AES-256-GCM'}
            </span>
          </div>

          <form onSubmit={(e) => void handleSaveDynamic(e)} className="space-y-3 text-xs">
            <div className={dynamicProvider === 'LOCAL_EMVCO' ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-2 gap-3'}>
              <label className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]">
                <span>Aktifkan Dynamic QRIS (#qris &lt;nominal&gt;)</span>
                <input
                  type="checkbox"
                  checked={dynamicEnabled}
                  onChange={(e) => setDynamicEnabled(e.target.checked)}
                  className="accent-[#10B981]"
                />
              </label>
              {dynamicProvider !== 'LOCAL_EMVCO' && (
                <label className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]">
                  <span>Mode Sandbox</span>
                  <input
                    type="checkbox"
                    checked={sandboxMode}
                    onChange={(e) => setSandboxMode(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#94A3B8]">Mode / Provider QRIS</label>
                <select
                  value={dynamicProvider}
                  onChange={(e) => setDynamicProvider(e.target.value as DynamicQrisProvider)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                >
                  <option value="NONE">NONE (Nonaktif)</option>
                  <option value="LOCAL_EMVCO">LOCAL_EMVCO (Lokal Tanpa Gateway — Konfirmasi Manual)</option>
                  <option value="MIDTRANS">MIDTRANS Core API</option>
                  <option value="XENDIT">XENDIT QR Codes API</option>
                  <option value="CUSTOM">CUSTOM HTTPS Gateway</option>
                </select>
              </div>
              <div>
                <label className="block text-[#94A3B8]">Kedaluwarsa (Menit)</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={expiryMinutes}
                  onChange={(e) => setExpiryMinutes(Number(e.target.value) || 15)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                />
              </div>
            </div>

            {dynamicProvider === 'LOCAL_EMVCO' ? (
              <div className="space-y-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#F1F5F9]">
                    Payload EMVCo Static QRIS Merchant
                  </label>
                  <span className="font-mono text-[10px] text-[#34D399]">
                    {settings?.staticQrisMerchantName
                      ? `Merchant: ${settings.staticQrisMerchantName}`
                      : settings?.staticQrisPayloadConfigured
                      ? 'EMVCo Valid'
                      : 'Belum diisi'}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={emvcoPayload}
                  onChange={(e) => setEmvcoPayload(e.target.value)}
                  placeholder="Tempel string EMVCo QRIS merchant (diawali 000201... dan diakhiri checksum 6304XXXX)"
                  className="w-full rounded border border-[#1E293B] bg-[#0E1523] p-2.5 font-mono text-[11px] text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="Nama Merchant tampilan (opsional, otomatis membaca tag 59 jika kosong)"
                  className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[#F1F5F9]"
                />
                <div className="flex items-start gap-2 rounded border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3 py-2 text-[11px] text-[#FBBF24]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>
                    Mode Lokal mengubah tag EMVCo <code className="font-mono">010211→010212</code>, menyisipkan tag nominal (<code className="font-mono">54</code>), dan menghitung ulang CRC-16 tanpa gateway. Sebagian bank/acquirer membatasi QR dinamis lokal hanya lewat API resmi, dan mutasi tetap harus Anda cek & konfirmasi manual (tidak pernah lunas otomatis dari chat/gambar).
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={merchantId}
                    onChange={(e) => setMerchantId(e.target.value)}
                    placeholder="Merchant ID (opsional)"
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Nama Merchant"
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  />
                </div>

                {dynamicProvider === 'CUSTOM' && (
                  <input
                    type="url"
                    value={customEndpointUrl}
                    onChange={(e) => setCustomEndpointUrl(e.target.value)}
                    placeholder="https://gateway-anda.example/v1/qris (anti-SSRF enforced)"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                  />
                )}

                <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#94A3B8]">
                      Server Key:{' '}
                      <strong className="font-mono text-[#34D399]">
                        {settings?.dynamicServerKeyConfigured
                          ? settings.dynamicServerKeyMasked
                          : 'Belum diisi'}
                      </strong>
                    </span>
                    <span className="text-[#94A3B8]">
                      Webhook Secret:{' '}
                      <strong className="font-mono text-[#34D399]">
                        {settings?.dynamicWebhookSecretConfigured
                          ? settings.dynamicWebhookSecretMasked
                          : 'Belum diisi'}
                      </strong>
                    </span>
                  </div>
                  <input
                    type="password"
                    value={serverKeyInput}
                    onChange={(e) => setServerKeyInput(e.target.value)}
                    placeholder="Masukkan Server Key baru (kosongkan jika tidak diubah)"
                    className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-[#F1F5F9]"
                  />
                  <input
                    type="password"
                    value={webhookSecretInput}
                    onChange={(e) => setWebhookSecretInput(e.target.value)}
                    placeholder="Masukkan Webhook Secret / Callback Token (wajib untuk verifikasi webhook)"
                    className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-[#F1F5F9]"
                  />
                  <p className="font-mono text-[10px] text-[#94A3B8]">
                    Webhook Endpoint: POST /api/bot/payments/webhook
                  </p>
                </div>
              </>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
              >
                Simpan Dynamic QRIS
              </button>
              {dynamicProvider !== 'LOCAL_EMVCO' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingConfirm({ type: 'clear_secrets' })}
                  className="rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3 py-2 font-semibold text-[#FB7185]"
                >
                  Hapus Key/Secret
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Test Generate Dynamic QRIS & History */}
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#F1F5F9]">
            Uji Generate Dynamic QRIS & Riwayat ({txs.length})
          </h3>

          <form onSubmit={(e) => void handleCreateDynamicQris(e)} className="grid grid-cols-12 gap-2 text-xs">
            <input
              type="number"
              min={1000}
              required
              value={testAmount}
              onChange={(e) => setTestAmount(e.target.value)}
              placeholder="Nominal"
              className="col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
            />
            <input
              type="text"
              value={testOrderCode}
              onChange={(e) => setTestOrderCode(e.target.value)}
              placeholder="Kode Order (opsional)"
              className="col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
            />
            <input
              type="text"
              value={testCustomerName}
              onChange={(e) => setTestCustomerName(e.target.value)}
              placeholder="Pelanggan"
              className="col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
            />
            <button
              type="submit"
              disabled={busy}
              className="col-span-12 rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 font-semibold text-[#F1F5F9] hover:bg-[#10B981]/25"
            >
              {dynamicProvider === 'LOCAL_EMVCO'
                ? 'Generate Dynamic QRIS Lokal (EMVCo)'
                : 'Generate Dynamic QRIS Real Gateway'}
            </button>
          </form>

          {generatedTx && (
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[#34D399]/45 bg-[#070B12] p-4">
              <img
                src={generatedTx.qrDataUrl}
                alt="Dynamic QRIS"
                className="h-32 w-32 rounded bg-white p-1.5 object-contain"
              />
              <div className="space-y-1 text-xs">
                <p className="font-mono font-bold text-[#34D399]">
                  {generatedTx.transaction.referenceId} ({generatedTx.transaction.provider})
                </p>
                <p className="font-mono text-[#F1F5F9]">
                  Rp {generatedTx.transaction.amount.toLocaleString('id-ID')} · {generatedTx.transaction.status}
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Kedaluwarsa: {formatIndonesianDateTime(generatedTx.transaction.expiresAtMs)}
                </p>
                {generatedTx.transaction.provider === 'LOCAL_EMVCO' && (
                  <p className="text-[11px] text-[#FBBF24]">
                    Status tetap PENDING sampai Anda mengonfirmasi mutasi masuk secara manual.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12] text-xs">
            {txs.length === 0 ? (
              <p className="p-4 text-[#94A3B8]">Belum ada transaksi Dynamic QRIS.</p>
            ) : (
              txs.slice(0, 20).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                  <div>
                    <span className="font-mono text-[#22D3EE]">{t.referenceId}</span>{' '}
                    <span className="text-[#94A3B8]">({t.provider})</span>
                    {t.orderCode && (
                      <span className="ml-2 font-mono text-[10px] text-[#F1F5F9]">Order: {t.orderCode}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-right font-mono tabular-nums">
                    <span className="text-[#F1F5F9]">Rp {t.amount.toLocaleString('id-ID')}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        t.status === 'PAID'
                          ? 'bg-[#34D399]/15 text-[#34D399]'
                          : t.status === 'FAILED'
                          ? 'bg-[#FB7185]/15 text-[#FB7185]'
                          : 'bg-[#FBBF24]/15 text-[#FBBF24]'
                      }`}
                    >
                      {t.status}
                    </span>
                    {t.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              type: 'confirm_tx',
                              txId: t.id,
                              status: 'PAID',
                              label: `${t.referenceId} · Rp ${t.amount.toLocaleString('id-ID')}`,
                            })
                          }
                          className="rounded border border-[#34D399]/45 bg-[#34D399]/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#34D399] hover:bg-[#34D399]/20"
                        >
                          Konfirmasi Lunas
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              type: 'confirm_tx',
                              txId: t.id,
                              status: 'FAILED',
                              label: `${t.referenceId} · Rp ${t.amount.toLocaleString('id-ID')}`,
                            })
                          }
                          className="rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#FB7185] hover:bg-[#FB7185]/20"
                        >
                          Gagal
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.type === 'remove_qris'
            ? 'Hapus Gambar Static QRIS?'
            : pendingConfirm?.type === 'clear_secrets'
            ? 'Hapus Key & Webhook Secret Gateway?'
            : pendingConfirm?.status === 'PAID'
            ? 'Konfirmasi Pembayaran Lunas?'
            : 'Tandai Transaksi Gagal?'
        }
        description={
          pendingConfirm?.type === 'remove_qris'
            ? 'Gambar Static QRIS merchant akan dihapus dan perintah #qris tidak lagi mengirimkan gambar tersebut.'
            : pendingConfirm?.type === 'clear_secrets'
            ? 'Server Key dan Webhook Secret terenkripsi akan dihapus serta Dynamic QRIS dinonaktifkan.'
            : pendingConfirm?.status === 'PAID'
            ? `Pastikan dana untuk ${pendingConfirm?.label} benar-benar sudah masuk di mutasi rekening/merchant Anda sebelum mengonfirmasi lunas.`
            : `Transaksi ${pendingConfirm?.label ?? ''} akan ditandai sebagai GAGAL.`
        }
        confirmLabel={
          pendingConfirm?.type === 'confirm_tx'
            ? pendingConfirm.status === 'PAID'
              ? 'Ya, Sudah Masuk & Lunas'
              : 'Ya, Tandai Gagal'
            : 'Ya, Hapus'
        }
        busy={busy}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const action = pendingConfirm;
          void (async () => {
            if (action?.type === 'remove_qris') {
              await handleRemoveStaticQris();
            } else if (action?.type === 'clear_secrets') {
              await handleClearSecrets();
            } else if (action?.type === 'confirm_tx') {
              await handleConfirmTransaction(action.txId, action.status);
            }
            setPendingConfirm(null);
          })();
        }}
      />
    </div>
  );
};
