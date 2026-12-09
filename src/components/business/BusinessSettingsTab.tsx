import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Lock,
  MessageSquare,
  Plus,
  Shield,
  Store,
  Upload,
} from 'lucide-react';
import type {
  BackupRestoreReport,
  BusinessCenterSnapshot,
  BusinessRole,
} from '../../core/businessTypes';
import {
  BUSINESS_ROLE_PERMISSIONS,
  hasBusinessPermission,
} from '../../core/businessTypes';
import type { BotAssignmentScope, MultiBotSnapshot } from '../../core/autoReadStoryTypes';
import { controlApiClient } from '../../core/controlApiClient';
import {
  ALL_BUSINESS_ROLES,
  downloadTextFile,
  formatDateTimeId,
  readFileAsBase64DataUrl,
  type BusinessConfirmRequest,
} from './BusinessFormatters';

interface BusinessSettingsTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  botsSnapshot: MultiBotSnapshot | null;
  onChangeRole: (role: BusinessRole) => void;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessSettingsTab: React.FC<BusinessSettingsTabProps> = ({
  snapshot,
  activeRole,
  botsSnapshot,
  onChangeRole,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canManageStore = hasBusinessPermission(activeRole, 'store:manage');
  const canArchiveStore = hasBusinessPermission(activeRole, 'store:archive');
  const canManageSettings = hasBusinessPermission(activeRole, 'settings:manage');
  const canReadAudit = hasBusinessPermission(activeRole, 'audit:read');

  const [subTab, setSubTab] = useState<'stores' | 'whatsapp' | 'rbac'>('stores');
  const [busy, setBusy] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'REPLACE' | 'MERGE'>('MERGE');
  const [restoreReport, setRestoreReport] = useState<BackupRestoreReport | null>(null);
  const [recoveryWarnings, setRecoveryWarnings] = useState<string[]>([]);

  // Edit active store state
  const [name, setName] = useState(activeStore?.name || '');
  const [tagline, setTagline] = useState(activeStore?.tagline || '');
  const [phoneNumber, setPhoneNumber] = useState(activeStore?.phoneNumber || '');
  const [address, setAddress] = useState(activeStore?.address || '');
  const [openHours, setOpenHours] = useState(activeStore?.openHours || '');
  const [adminPhonesRaw, setAdminPhonesRaw] = useState(
    (activeStore?.adminPhones || []).join(', ')
  );
  const [assignedBotMode, setAssignedBotMode] = useState<BotAssignmentScope>(
    activeStore?.assignedBotMode || 'GLOBAL'
  );
  const [assignedBotId, setAssignedBotId] = useState(activeStore?.assignedBotId || 'default');
  const [allowNegativeStock, setAllowNegativeStock] = useState(
    Boolean(activeStore?.settings.allowNegativeStock)
  );
  const [taxRatePercent, setTaxRatePercent] = useState(
    String(activeStore?.settings.taxRatePercent ?? 0)
  );
  const [defaultShipping, setDefaultShipping] = useState(
    String(activeStore?.settings.defaultShippingCost ?? 0)
  );
  const [receiptFooter, setReceiptFooter] = useState(
    activeStore?.settings.receiptFooter || ''
  );

  // Create new branch store
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCode, setNewStoreCode] = useState('');

  // Staff member form
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState<BusinessRole>('CASHIER');

  useEffect(() => {
    if (!activeStore) return;
    setName(activeStore.name);
    setTagline(activeStore.tagline);
    setPhoneNumber(activeStore.phoneNumber);
    setAddress(activeStore.address);
    setOpenHours(activeStore.openHours);
    setAdminPhonesRaw((activeStore.adminPhones || []).join(', '));
    setAssignedBotMode(activeStore.assignedBotMode);
    setAssignedBotId(activeStore.assignedBotId);
    setAllowNegativeStock(Boolean(activeStore.settings.allowNegativeStock));
    setTaxRatePercent(String(activeStore.settings.taxRatePercent ?? 0));
    setDefaultShipping(String(activeStore.settings.defaultShippingCost ?? 0));
    setReceiptFooter(activeStore.settings.receiptFooter || '');
  }, [activeStore]);

  useEffect(() => {
    let active = true;
    void controlApiClient
      .getBusinessPrinters(activeStore?.id)
      .then((res) => {
        if (active && Array.isArray(res.recoveryWarnings)) {
          setRecoveryWarnings(res.recoveryWarnings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeStore?.id]);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canManageStore) return;
    setBusy(true);
    try {
      const res = await controlApiClient.updateBusinessStore(activeStore.id, {
        name: name.trim(),
        tagline: tagline.trim(),
        phoneNumber: phoneNumber.trim(),
        address: address.trim(),
        openHours: openHours.trim(),
        assignedBotMode,
        assignedBotId,
        adminPhones: adminPhonesRaw
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        settings: {
          allowNegativeStock,
          taxRatePercent: Number(taxRatePercent || 0),
          defaultShippingCost: Number(defaultShipping || 0),
          receiptFooter: receiptFooter.trim(),
        },
      });
      onSnapshotUpdated(res.snapshot);
      onNotify(`Pengaturan toko "${res.store.name}" disimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan toko.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStore || !newStoreName.trim()) return;
    setBusy(true);
    try {
      const res = await controlApiClient.createBusinessStore({
        name: newStoreName.trim(),
        code: newStoreCode.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      setNewStoreName('');
      setNewStoreCode('');
      onNotify(`Cabang toko baru "${res.store.name}" dibuat.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat toko baru.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleWaPref = async (
    key: keyof NonNullable<typeof activeStore>['settings']['whatsappNotifications']
  ) => {
    if (!activeStore || !canManageStore) return;
    setBusy(true);
    try {
      const nextVal = !activeStore.settings.whatsappNotifications[key];
      const res = await controlApiClient.updateBusinessStore(activeStore.id, {
        settings: {
          whatsappNotifications: {
            ...activeStore.settings.whatsappNotifications,
            [key]: nextVal,
          },
        },
      });
      onSnapshotUpdated(res.snapshot);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengubah pengaturan WhatsApp.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canManageSettings) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessStaff({
        storeId: activeStore.id,
        name: staffName.trim(),
        phone: staffPhone.trim() || undefined,
        role: staffRole,
      });
      onSnapshotUpdated(res.snapshot);
      setStaffName('');
      setStaffPhone('');
      onNotify(`Staf "${res.member.name}" (${res.member.role}) disimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan staf.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E293B] bg-[#0E1523] p-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'stores', label: 'Multi-Store & Kebijakan' },
              { id: 'whatsapp', label: 'WhatsApp Commerce' },
              { id: 'rbac', label: 'Staf, RBAC & Audit Log' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                subTab === t.id
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                  : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={restoreMode}
            onChange={(e) => setRestoreMode(e.target.value as 'REPLACE' | 'MERGE')}
            disabled={!canManageSettings || busy}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-40"
            title="Mode Restore Backup"
          >
            <option value="MERGE">Restore Mode: MERGE</option>
            <option value="REPLACE">Restore Mode: REPLACE</option>
          </select>

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 ${
              !canManageSettings || busy ? 'pointer-events-none opacity-40' : 'hover:border-[#10B981]'
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-[#10B981]" /> Import / Restore JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              disabled={!canManageSettings || busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const rawJson = await file.text();
                onRequestConfirm({
                  title: `Restore Backup Business (${restoreMode})?`,
                  description:
                    restoreMode === 'REPLACE'
                      ? `Data Business Center saat ini akan diganti dengan isi file "${file.name}". Backup otomatis (.bak) tetap disimpan sebelum ditimpa.`
                      : `Data baru dari file "${file.name}" akan digabungkan (MERGE) ke Business Center tanpa menimpa record yang sudah ada.`,
                  confirmLabel: `Jalankan Restore (${restoreMode})`,
                  confirmTone: restoreMode === 'REPLACE' ? 'danger' : 'primary',
                  onConfirm: async () => {
                    try {
                      const res = await controlApiClient.restoreBusinessBackup(rawJson, restoreMode);
                      setRestoreReport(res.report);
                      onSnapshotUpdated(res.snapshot);
                      onNotify(
                        `Restore ${res.report.mode} selesai: ${res.report.restoredStores} toko, ${res.report.restoredProducts} produk, ${res.report.restoredOrders} order.`
                      );
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Gagal merestore file backup.');
                    }
                  },
                });
              }}
            />
          </label>

          <button
            type="button"
            disabled={!canManageSettings}
            onClick={() => {
              downloadTextFile(
                `cuyara-business-backup-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(snapshot, null, 2),
                'application/json'
              );
              onNotify('Backup JSON Business Center diunduh.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#06B6D4]" /> Export Backup JSON
          </button>
        </div>
      </div>

      {recoveryWarnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Catatan Pemulihan Penyimpanan Otomatis (WAL / Backup):
          </div>
          <ul className="list-disc space-y-0.5 pl-5">
            {recoveryWarnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {restoreReport && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <div className="font-semibold">
            Laporan Restore ({restoreReport.mode}): {restoreReport.restoredStores} toko ·{' '}
            {restoreReport.restoredProducts} produk · {restoreReport.restoredOrders} order ·{' '}
            {restoreReport.restoredTransactions} transaksi · {restoreReport.restoredPrinters} printer
          </div>
          {restoreReport.warnings.length > 0 && (
            <div className="mt-1 text-amber-200">
              Peringatan: {restoreReport.warnings.join(' | ')}
            </div>
          )}
        </div>
      )}

      {subTab === 'stores' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Edit Active Store */}
          <form
            onSubmit={handleSaveStore}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-7"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Store className="h-4 w-4 text-[#10B981]" />
              Pengaturan Toko Aktif ({activeStore?.code})
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama toko"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Tagline"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="No WA toko"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={openHours}
                onChange={(e) => setOpenHours(e.target.value)}
                placeholder="Jam buka"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Alamat toko"
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={adminPhonesRaw}
                onChange={(e) => setAdminPhonesRaw(e.target.value)}
                placeholder="No Admin Toko (pisahkan koma: 62812..., 62813...)"
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <select
                value={assignedBotMode}
                onChange={(e) => setAssignedBotMode(e.target.value as BotAssignmentScope)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="GLOBAL">Semua Bot WhatsApp (GLOBAL)</option>
                <option value="SPECIFIC">Bot Tertentu (SPECIFIC)</option>
              </select>
              <select
                value={assignedBotId}
                onChange={(e) => setAssignedBotId(e.target.value)}
                disabled={assignedBotMode === 'GLOBAL'}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                {(botsSnapshot?.bots || [{ id: 'default', label: 'Default Bot' }]).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.id})
                  </option>
                ))}
              </select>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Pajak (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={taxRatePercent}
                  onChange={(e) => setTaxRatePercent(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Ongkir Default (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={defaultShipping}
                  onChange={(e) => setDefaultShipping(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder="Footer struk belanja"
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
              />
              Izinkan penjualan ketika stok menjadi negatif (default nonaktif untuk cegah oversell)
            </label>

            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-300">
                <Upload className="h-3.5 w-3.5" /> Upload Logo Toko
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f && activeStore) {
                      const b64 = await readFileAsBase64DataUrl(f);
                      const res = await controlApiClient.uploadBusinessStoreLogo(
                        activeStore.id,
                        b64
                      );
                      onSnapshotUpdated(res.snapshot);
                      onNotify('Logo toko diperbarui.');
                    }
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={busy || !canManageStore}
                className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Simpan Pengaturan Toko
              </button>
            </div>
          </form>

          {/* Branch List & New Branch */}
          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={handleCreateStore}
              className="space-y-2.5 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Plus className="h-4 w-4 text-[#06B6D4]" />
                Tambah Cabang / Toko Baru
              </h3>
              <input
                type="text"
                required
                value={newStoreName}
                onChange={(e) => setNewStoreName(e.target.value)}
                placeholder="Nama cabang baru *"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={newStoreCode}
                onChange={(e) => setNewStoreCode(e.target.value.toUpperCase())}
                placeholder="Kode cabang (opsional, mis. BDG-02)"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canManageStore}
                className="w-full rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Buat Cabang Baru
              </button>
            </form>

            <div className="space-y-2 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <h4 className="text-xs font-semibold text-slate-300">
                Daftar Toko ({snapshot.stores.length})
              </h4>
              {snapshot.stores.map((st) => (
                <div
                  key={st.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {st.name} <span className="text-slate-400">({st.code})</span>
                    </div>
                    <div className="text-[11px] text-slate-400">Status: {st.status}</div>
                  </div>
                  <div className="flex gap-1.5">
                    {st.id !== snapshot.activeStoreId && st.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const snap = await controlApiClient.activateBusinessStore(st.id);
                          onSnapshotUpdated(snap);
                          onNotify(`Beralih ke toko ${st.name}`);
                        }}
                        className="rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399]"
                      >
                        Aktifkan
                      </button>
                    )}
                    {canArchiveStore && (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestConfirm({
                            title:
                              st.status === 'ACTIVE'
                                ? `Arsipkan Toko "${st.name}"?`
                                : `Pulihkan Toko "${st.name}"?`,
                            description:
                              st.status === 'ACTIVE'
                                ? `Toko "${st.name}" (${st.code}) akan disembunyikan dari switcher cabang aktif tanpa menghapus riwayat order.`
                                : `Toko "${st.name}" (${st.code}) akan diaktifkan kembali.`,
                            confirmLabel: st.status === 'ACTIVE' ? 'Arsipkan' : 'Pulihkan',
                            confirmTone: st.status === 'ACTIVE' ? 'danger' : 'primary',
                            onConfirm: async () => {
                              try {
                                const res = await controlApiClient.archiveBusinessStore(
                                  st.id,
                                  st.status === 'ACTIVE'
                                );
                                onSnapshotUpdated(res.snapshot);
                                onNotify(`Status toko "${st.name}" diperbarui.`);
                              } catch (err) {
                                onError(err instanceof Error ? err.message : 'Gagal mengubah arsip.');
                              }
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[11px] text-slate-300"
                      >
                        <Archive className="h-3 w-3" />
                        {st.status === 'ACTIVE' ? 'Arsipkan' : 'Pulihkan'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'whatsapp' && activeStore && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <MessageSquare className="h-4 w-4 text-[#10B981]" />
              Otomasi & Notifikasi WhatsApp Commerce
            </h3>
            {(
              [
                ['enableCatalogBot', 'Aktifkan Bot Storefront Katalog (#katalog, #produk, #harga, #stok)'],
                ['enableInteractiveCartBot', 'Aktifkan Keranjang & Checkout Interaktif (#keranjang, #checkout)'],
                ['notifyOwnerNewOrder', 'Kirim Notifikasi ke Admin/Owner saat Pesanan Baru masuk'],
                ['notifyOwnerLowStock', 'Kirim Peringatan Stok Menipis ke Admin/Owner'],
                ['notifyCustomerOrderStatus', 'Kirim Update Status Pesanan ke WhatsApp Pelanggan'],
                ['notifyCustomerPaymentStatus', 'Kirim Notifikasi Status Pembayaran ke Pelanggan'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2.5 text-xs text-slate-200"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  disabled={busy || !canManageStore}
                  checked={Boolean(activeStore.settings.whatsappNotifications[key])}
                  onChange={() => handleToggleWaPref(key)}
                />
              </label>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="text-sm font-semibold text-white">Referensi Perintah Bot WhatsApp</h3>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
                <div className="mb-1 font-semibold text-[#34D399]">Perintah Pelanggan</div>
                <div className="space-y-1 font-mono text-[11px] text-slate-300">
                  <div>#katalog [kategori] — Lihat daftar kategori & produk</div>
                  <div>#produk &lt;SKU/nama&gt; — Detail produk + varian</div>
                  <div>#keranjang add &lt;SKU&gt; [qty] — Tambah ke keranjang WA</div>
                  <div>#keranjang — Lihat ringkasan & total keranjang</div>
                  <div>#checkout &lt;Nama&gt; — Checkout keranjang ke order baru</div>
                  <div>#order &lt;SKU&gt; &lt;qty&gt; — Order cepat 1 produk</div>
                  <div>#cekorder &lt;KODE&gt; — Lacak status order</div>
                  <div>#stoppromo / #mulaipromo — Kendali opt-out/opt-in</div>
                </div>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
                <div className="mb-1 font-semibold text-cyan-300">
                  Perintah Khusus Owner / Admin Toko
                </div>
                <div className="space-y-1 font-mono text-[11px] text-slate-300">
                  <div>#bisnis — Ringkasan omzet, HPP, & laba hari ini</div>
                  <div>#omzet [hari|minggu|bulan] — Laporan pendapatan cepat</div>
                  <div>#laporanstok — Daftar produk stok menipis</div>
                  <div>#orderstatus &lt;KODE&gt; &lt;STATUS&gt; — Ubah status order</div>
                  <div>#stok update &lt;SKU&gt; &lt;jumlah&gt; — Koreksi stok</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'rbac' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Active Role Switcher & Staff CRUD */}
            <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Shield className="h-4 w-4 text-[#10B981]" />
                Peran Aktif & Daftar Staf RBAC
              </h3>

              <div className="rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
                <label className="mb-1 block text-[11px] text-slate-400">
                  Mode Peran Akses Saat Ini (Divalidasi Backend x-business-role)
                </label>
                <select
                  value={activeRole}
                  onChange={(e) => onChangeRole(e.target.value as BusinessRole)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs font-semibold text-[#34D399]"
                >
                  {ALL_BUSINESS_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r} ({BUSINESS_ROLE_PERMISSIONS[r].length} izin)
                    </option>
                  ))}
                </select>
              </div>

              <form onSubmit={handleAddStaff} className="space-y-2 border-t border-[#1E293B] pt-3">
                <div className="text-xs font-semibold text-slate-300">Tambah Staf Toko</div>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Nama staf *"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="No WA staf (opsional)"
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as BusinessRole)}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                  >
                    {ALL_BUSINESS_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy || !canManageSettings}
                  className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
                >
                  Simpan Staf
                </button>
              </form>

              <div className="space-y-1.5">
                {snapshot.staff.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">{st.name}</span>{' '}
                      <span className="text-cyan-300">[{st.role}]</span>
                    </div>
                    {st.id !== 'staff_owner' && canManageSettings && (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestConfirm({
                            title: `Hapus Staf "${st.name}"?`,
                            description: `Akses peran ${st.role} untuk staf ini akan dicabut.`,
                            confirmLabel: 'Hapus Staf',
                            onConfirm: async () => {
                              const res = await controlApiClient.deleteBusinessStaff(
                                st.id,
                                st.storeId
                              );
                              onSnapshotUpdated(res.snapshot);
                              onNotify(`Staf "${st.name}" dihapus.`);
                            },
                          })
                        }
                        className="text-rose-400 hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Role Matrix & Audit Log */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                  <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  Izin Peran Aktif: {activeRole}
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {BUSINESS_ROLE_PERMISSIONS[activeRole].map((perm) => (
                    <span
                      key={perm}
                      className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <Lock className="h-4 w-4 text-[#06B6D4]" />
                  Audit Log Bisnis ({snapshot.auditLogs.length})
                </h4>
                {!canReadAudit ? (
                  <div className="text-xs text-rose-300">
                    Audit log hanya dapat dilihat oleh peran OWNER, ADMIN, atau AUDITOR.
                  </div>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {snapshot.auditLogs.slice(0, 40).map((log) => (
                      <div
                        key={log.id}
                        className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                      >
                        <div className="flex justify-between font-semibold text-white">
                          <span>
                            {log.action} · {log.entityType}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {log.actor} ({log.role}) · {formatDateTimeId(log.createdAtMs)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300">{log.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
