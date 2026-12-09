import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotAssignmentScope,
  BotLanguage,
  MultiBotSnapshot,
  StoreOrderStatus,
  StorePaymentStatus,
  StoreProduct,
  StoreProductStatus,
  StoreProductVariant,
  StoreSnapshot,
} from '../core/autoReadStoryTypes';
import { buildAuthenticatedMediaUrl } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { formatPhoneWithSensor } from '../core/botBridge';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  Package,
  Plus,
  Store,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';

interface BusinessStoreViewProps {
  language: BotLanguage;
  isMock: boolean;
  sensorNomor: boolean;
  botsSnapshot: MultiBotSnapshot | null;
}

type StoreTab = 'products' | 'orders' | 'profile';

function readFileAsBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export const BusinessStoreView: React.FC<BusinessStoreViewProps> = ({
  language,
  isMock,
  sensorNomor,
  botsSnapshot,
}) => {
  const [tab, setTab] = useState<StoreTab>('products');
  const [snapshot, setSnapshot] = useState<StoreSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    { kind: 'product'; id: string; label: string } | { kind: 'order'; id: string; label: string } | null
  >(null);

  // Profile form state
  const [storeName, setStoreName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [openHours, setOpenHours] = useState('');
  const [assignedBotMode, setAssignedBotMode] = useState<BotAssignmentScope>('GLOBAL');
  const [assignedBotId, setAssignedBotId] = useState('default');
  const [adminPhonesRaw, setAdminPhonesRaw] = useState('');
  const [storeEnabled, setStoreEnabled] = useState(true);

  // Product form state
  const [editingProdId, setEditingProdId] = useState<string | undefined>(undefined);
  const [prodSku, setProdSku] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Umum');
  const [prodPrice, setProdPrice] = useState('25000');
  const [prodStock, setProdStock] = useState('10');
  const [prodStatus, setProdStatus] = useState<StoreProductStatus>('ACTIVE');
  const [prodDesc, setProdDesc] = useState('');
  const [prodVariants, setProdVariants] = useState<StoreProductVariant[]>([]);
  const [prodImageB64, setProdImageB64] = useState<string | undefined>(undefined);

  // Manual Order creation state
  const [orderCustName, setOrderCustName] = useState('');
  const [orderCustPhone, setOrderCustPhone] = useState('');
  const [orderItemSku, setOrderItemSku] = useState('');
  const [orderItemVariant, setOrderItemVariant] = useState('');
  const [orderItemQty, setOrderItemQty] = useState(1);
  const [orderNote, setOrderNote] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const hydrateProfile = useCallback((snap: StoreSnapshot) => {
    setSnapshot(snap);
    setStoreName(snap.profile.storeName);
    setTagline(snap.profile.tagline);
    setDescription(snap.profile.description);
    setPhoneNumber(snap.profile.phoneNumber);
    setAddress(snap.profile.address);
    setOpenHours(snap.profile.openHours);
    setAssignedBotMode(snap.profile.assignedBotMode);
    setAssignedBotId(snap.profile.assignedBotId || 'default');
    setAdminPhonesRaw((snap.profile.adminPhones ?? []).join(', '));
    setStoreEnabled(snap.profile.enabled);
    if (!orderItemSku && snap.products[0]) {
      setOrderItemSku(snap.products[0].sku);
    }
  }, [orderItemSku]);

  const loadStore = useCallback(async () => {
    if (isMock) return;
    setErrorMsg(null);
    try {
      const snap = await controlApiClient.getStoreSnapshot();
      hydrateProfile(snap);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat CUYARA Business Store.');
    }
  }, [isMock, hydrateProfile]);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const adminPhones = adminPhonesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const next = await controlApiClient.updateStoreProfile({
        storeName,
        tagline,
        description,
        phoneNumber,
        address,
        openHours,
        assignedBotMode,
        assignedBotId,
        adminPhones,
        enabled: storeEnabled,
      });
      hydrateProfile(next);
      setNoticeMsg('Profil CUYARA Business Store disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil toko.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const b64 = await readFileAsBase64DataUrl(file);
      const next = await controlApiClient.uploadStoreLogo(b64);
      hydrateProfile(next);
      setNoticeMsg('Logo toko berhasil diunggah.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah logo.');
    } finally {
      setBusy(false);
    }
  };

  const resetProductForm = () => {
    setEditingProdId(undefined);
    setProdSku('');
    setProdName('');
    setProdCategory('Umum');
    setProdPrice('25000');
    setProdStock('10');
    setProdStatus('ACTIVE');
    setProdDesc('');
    setProdVariants([]);
    setProdImageB64(undefined);
  };

  const startEditProduct = (p: StoreProduct) => {
    setEditingProdId(p.id);
    setProdSku(p.sku);
    setProdName(p.name);
    setProdCategory(p.category);
    setProdPrice(String(p.price));
    setProdStock(String(p.stock));
    setProdStatus(p.status);
    setProdDesc(p.description);
    setProdVariants(p.variants ?? []);
    setProdImageB64(undefined);
    setTab('products');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.upsertStoreProduct({
        id: editingProdId,
        sku: prodSku.trim() || undefined,
        name: prodName.trim(),
        category: prodCategory.trim() || 'Umum',
        price: Number(prodPrice) || 0,
        stock: Number(prodStock) || 0,
        status: prodStatus,
        description: prodDesc,
        variants: prodVariants.filter((v) => v.name.trim()),
        imageBase64: prodImageB64,
      });
      hydrateProfile(next);
      resetProductForm();
      setNoticeMsg('Produk berhasil disimpan ke katalog toko.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.deleteStoreProduct(id);
      hydrateProfile(next);
      setNoticeMsg('Produk dihapus dari katalog.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus produk.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderItemSku) {
      setErrorMsg('Pilih produk terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.createStoreOrder({
        customerName: orderCustName,
        customerPhone: orderCustPhone,
        items: [
          {
            productIdOrSku: orderItemSku,
            variantName: orderItemVariant.trim() || undefined,
            qty: Math.max(1, orderItemQty),
          },
        ],
        note: orderNote.trim() || undefined,
      });
      hydrateProfile(res.snapshot);
      setOrderCustName('');
      setOrderCustPhone('');
      setOrderItemVariant('');
      setOrderItemQty(1);
      setOrderNote('');
      setNoticeMsg(`Pesanan ${res.order.orderCode} dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateOrderStatus = async (
    id: string,
    orderStatus: StoreOrderStatus,
    paymentStatus: StorePaymentStatus
  ) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.updateStoreOrderStatus(id, { orderStatus, paymentStatus });
      hydrateProfile(next);
      setNoticeMsg('Status pesanan & pembayaran diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.');
    } finally {
      setBusy(false);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6">
        <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
          CUYARA Business Store (Backend Diperlukan)
        </h2>
        <p className="mt-2 text-sm text-[#94A3B8]">
          Katalog produk, manajemen stok, order WhatsApp (`#produk`, `#harga`, `#stok`, `#pesanan`), dan profil toko dikelola oleh backend Node.js.
        </p>
      </section>
    );
  }

  const products = snapshot?.products ?? [];
  const orders = snapshot?.orders ?? [];
  const bots = botsSnapshot?.bots ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Store className="h-5 w-5 text-[#10B981]" />
              <h2 className="font-display text-xl font-extrabold text-[#F1F5F9]">
                CUYARA Business Store
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Katalog produk, varian, stok, profil toko, dan order yang terhubung langsung dengan perintah WA `#produk`, `#harga`, `#stok`, `#pesanan`, `#bantuanstore`.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-1">
            {[
              { id: 'products' as const, label: `Produk (${products.length})`, icon: Package },
              { id: 'orders' as const, label: `Pesanan (${orders.length})`, icon: ClipboardList },
              { id: 'profile' as const, label: 'Profil & Bot Toko', icon: Store },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                    tab === item.id ? 'bg-[#10B981] text-[#052E16]' : 'text-[#94A3B8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5 font-mono text-[11px] text-[#94A3B8]">
          Perintah WA: <span className="text-[#22D3EE]">#produk [cari]</span> ·{' '}
          <span className="text-[#22D3EE]">#harga [sku]</span> ·{' '}
          <span className="text-[#22D3EE]">#stok</span> ·{' '}
          <span className="text-[#22D3EE]">#stok update [sku] [jumlah]</span> (admin) ·{' '}
          <span className="text-[#22D3EE]">#pesanan buat [sku] [qty] | [nama]</span> ·{' '}
          <span className="text-[#22D3EE]">#bantuanstore</span>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                : 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {tab === 'products' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Form Produk */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                {editingProdId ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h3>
              {editingProdId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs text-[#34D399] hover:underline"
                >
                  + Produk Baru
                </button>
              )}
            </div>

            <form onSubmit={(e) => void handleSaveProduct(e)} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#94A3B8]">SKU (opsional)</label>
                  <input
                    type="text"
                    value={prodSku}
                    onChange={(e) => setProdSku(e.target.value)}
                    placeholder="KOPI-01"
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8]">Kategori</label>
                  <input
                    type="text"
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8]">Nama Produk</label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Nama produk..."
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[#94A3B8]">Harga (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 font-mono text-[#F1F5F9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8]">Stok</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 font-mono text-[#F1F5F9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8]">Status</label>
                  <select
                    value={prodStatus}
                    onChange={(e) => setProdStatus(e.target.value as StoreProductStatus)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 text-[#F1F5F9]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#94A3B8]">Deskripsi</label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-[#F1F5F9]"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#94A3B8]">Varian Produk ({prodVariants.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProdVariants((prev) => [...prev, { name: '', priceDelta: 0 }])
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34D399]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tambah Varian</span>
                  </button>
                </div>
                {prodVariants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      value={v.name}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                        )
                      }
                      placeholder="Varian (mis: 250g)"
                      className="col-span-6 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                    />
                    <input
                      type="number"
                      value={v.priceDelta}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, priceDelta: Number(e.target.value) || 0 } : item
                          )
                        )
                      }
                      placeholder="+/- Harga"
                      className="col-span-4 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      onClick={() => setProdVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-2 flex justify-center text-[#FB7185]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] p-2.5 text-[#94A3B8]">
                <span>{prodImageB64 ? 'Gambar baru siap diunggah' : 'Opsional: Upload Foto Produk'}</span>
                <Upload className="h-4 w-4 text-[#10B981]" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setProdImageB64(await readFileAsBase64DataUrl(f));
                  }}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
              >
                {editingProdId ? 'Simpan Perubahan Produk' : 'Tambah Produk ke Katalog'}
              </button>
            </form>
          </section>

          {/* Catalog List */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Katalog Produk ({products.length})
            </h3>
            <div className="mt-4 divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
              {products.length === 0 ? (
                <p className="p-5 text-xs text-[#94A3B8]">Belum ada produk dalam katalog.</p>
              ) : (
                products.map((p) => (
                  <div key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      {p.imageFileName && (
                        <img
                          src={buildAuthenticatedMediaUrl(
                            `/api/bot/store/media/${encodeURIComponent(p.imageFileName)}?v=${p.updatedAtMs}`
                          )}
                          alt={p.name}
                          className="h-14 w-14 shrink-0 rounded-lg border border-[#1E293B] object-cover"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] text-[#22D3EE]">{p.sku}</span>
                          <h4 className="font-display text-sm font-bold text-[#F1F5F9]">{p.name}</h4>
                          <span className="rounded border border-[#1E293B] bg-[#0E1523] px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                            {p.category}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              p.status === 'ACTIVE'
                                ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                                : 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]'
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">{p.description || '-'}</p>
                        <p className="font-mono text-xs text-[#F1F5F9] tabular-nums">
                          Rp {p.price.toLocaleString('id-ID')} · Stok: {p.stock}
                        </p>
                        {p.variants.length > 0 && (
                          <p className="text-[11px] text-[#94A3B8]">
                            Varian: {p.variants.map((v) => `${v.name} (+Rp ${v.priceDelta.toLocaleString('id-ID')})`).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-xs text-[#F1F5F9]"
                      >
                        <Edit3 className="h-3 w-3 text-[#34D399]" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setPendingDelete({
                            kind: 'product',
                            id: p.id,
                            label: `${p.sku} - ${p.name}`,
                          })
                        }
                        aria-label={`Hapus produk ${p.name}`}
                        className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1.5 text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'orders' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-4 space-y-3">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Buat Pesanan Manual
            </h3>
            <form onSubmit={(e) => void handleCreateOrder(e)} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={orderCustName}
                onChange={(e) => setOrderCustName(e.target.value)}
                placeholder="Nama Pelanggan"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
              />
              <input
                type="text"
                required
                value={orderCustPhone}
                onChange={(e) => setOrderCustPhone(e.target.value)}
                placeholder="Nomor WA Pelanggan (628xxx)"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
              />
              <select
                value={orderItemSku}
                onChange={(e) => setOrderItemSku(e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.sku} - {p.name} (Rp {p.price.toLocaleString('id-ID')} · stok {p.stock})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={orderItemVariant}
                  onChange={(e) => setOrderItemVariant(e.target.value)}
                  placeholder="Varian (opsional)"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
                <input
                  type="number"
                  min={1}
                  value={orderItemQty}
                  onChange={(e) => setOrderItemQty(Number(e.target.value) || 1)}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                />
              </div>
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Catatan order"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
              />
              <button
                type="submit"
                disabled={busy || products.length === 0}
                className="w-full rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
              >
                Buat Pesanan
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-8">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Daftar Transaksi & Pesanan ({orders.length})
            </h3>
            <div className="mt-4 divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
              {orders.length === 0 ? (
                <p className="p-5 text-xs text-[#94A3B8]">Belum ada pesanan masuk.</p>
              ) : (
                orders.map((ord) => (
                  <div key={ord.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#22D3EE]">{ord.orderCode}</span>{' '}
                        <span className="font-semibold text-[#F1F5F9]">{ord.customerName}</span>{' '}
                        <span className="font-mono text-[#94A3B8]">
                          ({formatPhoneWithSensor(ord.customerPhone, sensorNomor)})
                        </span>
                      </div>
                      <span className="font-mono font-bold text-[#34D399] tabular-nums">
                        Rp {ord.totalAmount.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#94A3B8]">
                      {ord.items.map((it, i) => (
                        <span key={i} className="mr-3">
                          {it.qty}x {it.name}
                          {it.variantName ? ` (${it.variantName})` : ''}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.orderStatus}
                        onChange={(e) =>
                          void handleUpdateOrderStatus(
                            ord.id,
                            e.target.value as StoreOrderStatus,
                            ord.paymentStatus
                          )
                        }
                        className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                      >
                        <option value="NEW">NEW</option>
                        <option value="PROCESSING">PROCESSING</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                      <select
                        value={ord.paymentStatus}
                        onChange={(e) =>
                          void handleUpdateOrderStatus(
                            ord.id,
                            ord.orderStatus,
                            e.target.value as StorePaymentStatus
                          )
                        }
                        className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                      >
                        <option value="UNPAID">UNPAID</option>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="FAILED">FAILED</option>
                        <option value="EXPIRED">EXPIRED</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedOrderId((prev) => (prev === ord.id ? null : ord.id))
                        }
                        className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#94A3B8]"
                      >
                        Riwayat ({ord.history.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'order',
                            id: ord.id,
                            label: `${ord.orderCode} (${ord.customerName})`,
                          })
                        }
                        aria-label={`Hapus pesanan ${ord.orderCode}`}
                        className="ml-auto text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {expandedOrderId === ord.id && (
                      <div className="rounded border border-[#1E293B] bg-[#0E1523] p-2.5 space-y-1 text-[11px] text-[#94A3B8]">
                        {ord.history.map((h, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span>
                              [{h.orderStatus}/{h.paymentStatus}] {h.note}
                            </span>
                            <span className="font-mono tabular-nums">
                              {formatIndonesianTimeOnly(h.atMs)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'profile' && (
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
            <div className="flex items-center gap-3">
              {snapshot?.profile.logoFileName && (
                <img
                  src={buildAuthenticatedMediaUrl(
                    `/api/bot/store/media/${encodeURIComponent(snapshot.profile.logoFileName)}?v=${snapshot.profile.updatedAtMs}`
                  )}
                  alt="Logo Toko"
                  className="h-12 w-12 rounded-lg border border-[#1E293B] object-cover"
                />
              )}
              <div>
                <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                  Profil Toko & Penugasan Bot
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Tentukan bot mana yang melayani toko serta daftar nomor admin untuk update stok via WA.
                </p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]">
              <Upload className="h-3.5 w-3.5 text-[#10B981]" />
              <span>Upload Logo</span>
              <input type="file" accept="image/*" onChange={(e) => void handleUploadLogo(e)} className="hidden" />
            </label>
          </div>

          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3 text-xs">
            <label className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2.5 text-[#F1F5F9]">
              <span>Aktifkan Layanan Perintah Store WhatsApp (#produk, #pesanan)</span>
              <input
                type="checkbox"
                checked={storeEnabled}
                onChange={(e) => setStoreEnabled(e.target.checked)}
                className="accent-[#10B981]"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[#94A3B8]">Nama Toko</label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8]">Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[#94A3B8]">Deskripsi Toko</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-[#F1F5F9]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[#94A3B8]">No. CS / Kontak Toko</label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8]">Jam Operasional</label>
                <input
                  type="text"
                  value={openHours}
                  onChange={(e) => setOpenHours(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8]">Alamat</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[#94A3B8]">Cakupan Bot Toko</label>
                <select
                  value={assignedBotMode}
                  onChange={(e) => setAssignedBotMode(e.target.value as BotAssignmentScope)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                >
                  <option value="GLOBAL">GLOBAL (Aktif di semua nomor bot)</option>
                  <option value="SPECIFIC">SPECIFIC (Hanya satu nomor bot tertentu)</option>
                </select>
              </div>
              {assignedBotMode === 'SPECIFIC' && (
                <div>
                  <label className="block text-[#94A3B8]">Pilih Bot Toko</label>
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

            <div>
              <label className="block text-[#94A3B8]">
                Nomor Admin Toko (pisahkan dengan koma, diizinkan jalankan `#stok update`)
              </label>
              <input
                type="text"
                value={adminPhonesRaw}
                onChange={(e) => setAdminPhonesRaw(e.target.value)}
                placeholder="6281234567890, 6281398765432"
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              Simpan Profil Toko
            </button>
          </form>
        </section>
      )}

      <ConfirmActionModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.kind === 'product' ? 'Hapus Produk Katalog?' : 'Hapus Pesanan Toko?'}
        description={
          pendingDelete
            ? `"${pendingDelete.label}" akan dihapus permanen dari CUYARA Business Store.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          void (async () => {
            if (pendingDelete.kind === 'product') {
              await handleDeleteProduct(pendingDelete.id);
            } else {
              setBusy(true);
              setErrorMsg(null);
              try {
                const next = await controlApiClient.deleteStoreOrder(pendingDelete.id);
                hydrateProfile(next);
                setNoticeMsg('Pesanan dihapus dari daftar transaksi.');
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pesanan.');
              } finally {
                setBusy(false);
              }
            }
            setPendingDelete(null);
          })();
        }}
      />
    </div>
  );
};
