import React, { useMemo, useState } from 'react';
import { Award, Megaphone, Send, Tag, Users } from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessRole,
  CustomerSegment,
  PromotionType,
  ResellerTier,
  WholesaleTierRule,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { formatPhoneWithSensor } from '../../core/botBridge';
import { controlApiClient } from '../../core/controlApiClient';
import { formatRp, type BusinessConfirmRequest } from './BusinessFormatters';

interface BusinessCrmMarketingTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  sensorNomor: boolean;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessCrmMarketingTab: React.FC<BusinessCrmMarketingTabProps> = ({
  snapshot,
  activeRole,
  sensorNomor,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canCustomerWrite = hasBusinessPermission(activeRole, 'customer:write');
  const canMarketing = hasBusinessPermission(activeRole, 'marketing:manage');
  const canReseller = hasBusinessPermission(activeRole, 'reseller:manage');

  const [subTab, setSubTab] = useState<'customers' | 'marketing' | 'resellers'>('customers');
  const [busy, setBusy] = useState(false);

  // Customer form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custTags, setCustTags] = useState('loyal');
  const [custSegment, setCustSegment] = useState<CustomerSegment>('NEW');
  const [custOptIn, setCustOptIn] = useState(true);

  // Promotion form
  const [promoCode, setPromoCode] = useState('');
  const [promoName, setPromoName] = useState('');
  const [promoType, setPromoType] = useState<PromotionType>('PERCENT');
  const [promoValue, setPromoValue] = useState('10');
  const [promoMinPurchase, setPromoMinPurchase] = useState('50000');

  // Campaign form
  const [campTitle, setCampTitle] = useState('');
  const [campTemplate, setCampTemplate] = useState(
    'Halo {nama}! Gunakan kode promo {promo} di toko kami hari ini.'
  );
  const [campSegment, setCampSegment] = useState<CustomerSegment | 'ALL'>('ALL');
  const [campPromoCode, setCampPromoCode] = useState('');

  // Reseller form
  const [resName, setResName] = useState('');
  const [resBizName, setResBizName] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resTier, setResTier] = useState<ResellerTier>('BRONZE');
  const [resCreditLimit, setResCreditLimit] = useState('2000000');
  const [tiersDraft, setTiersDraft] = useState<WholesaleTierRule[]>(snapshot.wholesaleTiers);

  const storeCustomers = useMemo(
    () => snapshot.customers.filter((c) => c.storeId === activeStore?.id),
    [snapshot.customers, activeStore?.id]
  );
  const storePromos = useMemo(
    () => snapshot.promotions.filter((p) => p.storeId === activeStore?.id),
    [snapshot.promotions, activeStore?.id]
  );
  const storeCampaigns = useMemo(
    () => snapshot.campaigns.filter((c) => c.storeId === activeStore?.id),
    [snapshot.campaigns, activeStore?.id]
  );
  const storeResellers = useMemo(
    () => snapshot.resellers.filter((r) => r.storeId === activeStore?.id),
    [snapshot.resellers, activeStore?.id]
  );

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canCustomerWrite) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessCustomer({
        storeId: activeStore.id,
        name: custName.trim(),
        phone: custPhone.trim(),
        address: custAddress.trim(),
        tags: custTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        segment: custSegment,
        marketingOptIn: custOptIn,
      });
      onSnapshotUpdated(res.snapshot);
      setCustName('');
      setCustPhone('');
      setCustAddress('');
      onNotify(`Pelanggan "${res.customer.name}" disimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canMarketing) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessPromotion({
        storeId: activeStore.id,
        code: promoCode.trim().toUpperCase(),
        name: promoName.trim(),
        type: promoType,
        value: Number(promoValue || 0),
        minPurchase: Number(promoMinPurchase || 0),
      });
      onSnapshotUpdated(res.snapshot);
      setPromoCode('');
      setPromoName('');
      onNotify(`Promo ${res.promotion.code} tersimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan promosi.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canMarketing) return;
    setBusy(true);
    try {
      const res = await controlApiClient.createBusinessCampaign({
        storeId: activeStore.id,
        title: campTitle.trim(),
        messageTemplate: campTemplate.trim(),
        targetSegment: campSegment,
        promotionCode: campPromoCode.trim() || undefined,
      });
      onSnapshotUpdated(res.snapshot);
      setCampTitle('');
      onNotify(
        `Draft campaign "${res.campaign.title}" dibuat (${res.campaign.eligibleCount} target opt-in).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat campaign.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canReseller) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessReseller({
        storeId: activeStore.id,
        name: resName.trim(),
        businessName: resBizName.trim(),
        phone: resPhone.trim(),
        tier: resTier,
        creditLimit: Number(resCreditLimit || 0),
      });
      onSnapshotUpdated(res.snapshot);
      setResName('');
      setResBizName('');
      setResPhone('');
      onNotify(`Reseller "${res.reseller.name}" (${res.reseller.tier}) tersimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan reseller.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#1E293B] bg-[#0E1523] p-3">
        {(
          [
            { id: 'customers', label: `CRM Pelanggan (${storeCustomers.length})` },
            { id: 'marketing', label: `Promo & Campaign WA (${storePromos.length})` },
            { id: 'resellers', label: `Reseller & Grosir (${storeResellers.length})` },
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

      {subTab === 'customers' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSaveCustomer}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="h-4 w-4 text-[#10B981]" />
              Tambah / Perbarui Pelanggan
            </h3>
            <input
              type="text"
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Nama pelanggan *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="No WhatsApp (628...) *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              placeholder="Alamat pelanggan"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={custSegment}
                onChange={(e) => setCustSegment(e.target.value as CustomerSegment)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="NEW">NEW</option>
                <option value="REPEAT">REPEAT</option>
                <option value="VIP">VIP</option>
                <option value="WHOLESALE">WHOLESALE</option>
                <option value="AT_RISK">AT_RISK</option>
              </select>
              <input
                type="text"
                value={custTags}
                onChange={(e) => setCustTags(e.target.value)}
                placeholder="Tag (koma)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={custOptIn}
                onChange={(e) => setCustOptIn(e.target.checked)}
              />
              Setuju menerima promo WhatsApp (Opt-In)
            </label>
            <button
              type="submit"
              disabled={busy || !canCustomerWrite}
              className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Simpan Pelanggan
            </button>
          </form>

          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-8">
            <h3 className="mb-3 text-sm font-semibold text-white">Direktori CRM Pelanggan</h3>
            <div className="max-h-[460px] space-y-2 overflow-y-auto">
              {storeCustomers.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {c.name}{' '}
                      <span className="text-slate-400">
                        ({formatPhoneWithSensor(c.phone, sensorNomor)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Segmen: <span className="text-cyan-300">{c.segment}</span> · Order:{' '}
                      {c.totalOrders} · Belanja: {formatRp(c.totalSpent)} · Poin: {c.loyaltyPoints}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canCustomerWrite}
                    onClick={async () => {
                      const res = await controlApiClient.setCustomerOptIn(
                        activeStore.id,
                        c.phone,
                        !c.marketingOptIn
                      );
                      onSnapshotUpdated(res.snapshot);
                    }}
                    className={`rounded border px-2.5 py-1 text-[11px] ${
                      c.marketingOptIn
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {c.marketingOptIn ? 'Opt-In Promo' : 'Opt-Out'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'marketing' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Promotions */}
          <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Tag className="h-4 w-4 text-[#10B981]" />
              Kode Promo & Diskon
            </h3>
            <form onSubmit={handleSavePromo} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Kode (HEMAT10) *"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                value={promoName}
                onChange={(e) => setPromoName(e.target.value)}
                placeholder="Nama promo *"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <select
                value={promoType}
                onChange={(e) => setPromoType(e.target.value as PromotionType)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="PERCENT">PERCENT (%)</option>
                <option value="FIXED">FIXED (Rp)</option>
                <option value="BUNDLE">BUNDLE</option>
              </select>
              <input
                type="number"
                required
                value={promoValue}
                onChange={(e) => setPromoValue(e.target.value)}
                placeholder="Nilai diskon"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={promoMinPurchase}
                onChange={(e) => setPromoMinPurchase(e.target.value)}
                placeholder="Min belanja (Rp)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canMarketing}
                className="rounded-lg bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Simpan Promo
              </button>
            </form>

            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              {storePromos.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#34D399]">
                      {pr.code} · {pr.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {pr.type === 'PERCENT' ? `${pr.value}%` : formatRp(pr.value)} · Min{' '}
                      {formatRp(pr.minPurchase)} · Dipakai {pr.usedCount}x
                    </div>
                  </div>
                  {canMarketing && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: `Hapus Kode Promo ${pr.code}?`,
                          description: `Promo "${pr.name}" tidak lagi dapat dipakai saat checkout.`,
                          confirmLabel: 'Hapus Promo',
                          onConfirm: async () => {
                            const res = await controlApiClient.deleteBusinessPromotion(
                              pr.id,
                              activeStore.id
                            );
                            onSnapshotUpdated(res.snapshot);
                            onNotify(`Promo ${pr.code} dihapus.`);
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

          {/* WhatsApp Opt-In Campaigns */}
          <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Megaphone className="h-4 w-4 text-[#06B6D4]" />
              Campaign WhatsApp (Opt-In Terlindungi)
            </h3>
            <form onSubmit={handleCreateCampaign} className="space-y-2">
              <input
                type="text"
                required
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                placeholder="Judul campaign *"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={campSegment}
                  onChange={(e) => setCampSegment(e.target.value as CustomerSegment | 'ALL')}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  <option value="ALL">Semua Opt-In</option>
                  <option value="VIP">VIP Opt-In</option>
                  <option value="REPEAT">REPEAT Opt-In</option>
                  <option value="WHOLESALE">WHOLESALE Opt-In</option>
                </select>
                <input
                  type="text"
                  value={campPromoCode}
                  onChange={(e) => setCampPromoCode(e.target.value.toUpperCase())}
                  placeholder="Kode promo opsional"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
              </div>
              <textarea
                rows={3}
                required
                value={campTemplate}
                onChange={(e) => setCampTemplate(e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canMarketing}
                className="w-full rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Buat Draft Campaign (Hitung Penerima Opt-In)
              </button>
            </form>

            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              {storeCampaigns.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {c.title}{' '}
                      <span className="text-cyan-300">[{c.status}]</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Target opt-in: {c.eligibleCount} · Terkirim: {c.sentCount} · Gagal:{' '}
                      {c.failedCount}
                    </div>
                  </div>
                  {c.status !== 'SENT' && canMarketing && (
                    <button
                      type="button"
                      disabled={busy || c.eligibleCount === 0}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await controlApiClient.sendBusinessCampaign(c.id, true);
                          onSnapshotUpdated(res.snapshot);
                          onNotify(`Campaign dikirim ke ${res.campaign.sentCount} pelanggan opt-in.`);
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Gagal mengirim campaign.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-[#070B12] disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" /> Konfirmasi & Kirim WA
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'resellers' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSaveReseller}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-5"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Award className="h-4 w-4 text-[#10B981]" />
              Tambah Reseller / Mitra Grosir
            </h3>
            <input
              type="text"
              required
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Nama kontak reseller *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={resBizName}
              onChange={(e) => setResBizName(e.target.value)}
              placeholder="Nama toko/usaha reseller"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={resPhone}
              onChange={(e) => setResPhone(e.target.value)}
              placeholder="No WhatsApp (628...) *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={resTier}
                onChange={(e) => setResTier(e.target.value as ResellerTier)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="BRONZE">BRONZE</option>
                <option value="SILVER">SILVER</option>
                <option value="GOLD">GOLD</option>
                <option value="DISTRIBUTOR">DISTRIBUTOR</option>
              </select>
              <input
                type="number"
                value={resCreditLimit}
                onChange={(e) => setResCreditLimit(e.target.value)}
                placeholder="Limit kredit"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !canReseller}
              className="w-full rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Simpan Reseller
            </button>

            {/* Tier Rules */}
            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              <div className="text-xs font-semibold text-slate-300">Aturan Tier Grosir</div>
              {tiersDraft.map((t, i) => (
                <div key={t.tier} className="grid grid-cols-3 gap-1.5 text-xs">
                  <span className="self-center font-medium text-cyan-300">{t.tier}</span>
                  <input
                    type="number"
                    value={t.discountPercent}
                    onChange={(e) =>
                      setTiersDraft((arr) =>
                        arr.map((it, idx) =>
                          idx === i ? { ...it, discountPercent: Number(e.target.value) } : it
                        )
                      )
                    }
                    className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-white"
                    title="Diskon %"
                  />
                  <input
                    type="number"
                    value={t.minOrderQty}
                    onChange={(e) =>
                      setTiersDraft((arr) =>
                        arr.map((it, idx) =>
                          idx === i ? { ...it, minOrderQty: Number(e.target.value) } : it
                        )
                      )
                    }
                    className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-white"
                    title="Min Qty"
                  />
                </div>
              ))}
              {canReseller && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await controlApiClient.updateWholesaleTiers(tiersDraft);
                    onSnapshotUpdated(res.snapshot);
                    onNotify('Tier harga grosir diperbarui.');
                  }}
                  className="rounded border border-[#06B6D4]/40 bg-[#06B6D4]/10 px-3 py-1 text-xs text-[#06B6D4]"
                >
                  Simpan Tier Grosir
                </button>
              )}
            </div>
          </form>

          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-7">
            <h3 className="mb-3 text-sm font-semibold text-white">Daftar Reseller & Grosir</h3>
            <div className="space-y-2">
              {storeResellers.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {r.name} {r.businessName ? `(${r.businessName})` : ''}{' '}
                      <span className="text-[#34D399]">[{r.tier}]</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatPhoneWithSensor(r.phone, sensorNomor)} · Order: {r.totalOrders} · Total:{' '}
                      {formatRp(r.totalPurchased)}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-300">
                    Limit Kredit: {formatRp(r.creditLimit)}
                    <div className="text-amber-300">Piutang: {formatRp(r.currentBalance)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
