import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessProduct,
  BusinessProductVariant,
  BusinessRole,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import type { StoreProductStatus } from '../../core/autoReadStoryTypes';
import { controlApiClient } from '../../core/controlApiClient';
import { buildAuthenticatedMediaUrl } from '../../core/apiBase';
import {
  downloadTextFile,
  formatDateTimeId,
  formatRp,
  readFileAsBase64DataUrl,
  type BusinessConfirmRequest,
} from './BusinessFormatters';

interface BusinessCatalogInventoryTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BusinessCatalogInventoryTab: React.FC<BusinessCatalogInventoryTabProps> = ({
  snapshot,
  activeRole,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];
  const canWriteProduct = hasBusinessPermission(activeRole, 'product:write');
  const canWriteInv = hasBusinessPermission(activeRole, 'inventory:write');
  const canTransfer = hasBusinessPermission(activeRole, 'inventory:transfer');

  const [subTab, setSubTab] = useState<'products' | 'categories' | 'movements' | 'suppliers'>(
    'products'
  );
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  // Product editor state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Umum');
  const [unit, setUnit] = useState('pcs');
  const [costPrice, setCostPrice] = useState('15000');
  const [price, setPrice] = useState('25000');
  const [wholesalePrice, setWholesalePrice] = useState('20000');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('5');
  const [stock, setStock] = useState('20');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [status, setStatus] = useState<StoreProductStatus>('ACTIVE');
  const [description, setDescription] = useState('');
  const [variants, setVariants] = useState<BusinessProductVariant[]>([]);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [csvImportText, setCsvImportText] = useState('');

  // Category state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Stock movement & transfer state
  const [movProductId, setMovProductId] = useState('');
  const [movType, setMovType] = useState<'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT'>('STOCK_IN');
  const [movQty, setMovQty] = useState('10');
  const [movReason, setMovReason] = useState('Restock gudang');
  const [trfToStoreId, setTrfToStoreId] = useState('');
  const [trfProductId, setTrfProductId] = useState('');
  const [trfQty, setTrfQty] = useState('5');
  const [trfReason, setTrfReason] = useState('Distribusi cabang');

  // Supplier & Purchase state
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [purSupplierId, setPurSupplierId] = useState('');
  const [purProductId, setPurProductId] = useState('');
  const [purQty, setPurQty] = useState('25');
  const [purUnitCost, setPurUnitCost] = useState('14000');

  const storeProducts = useMemo(
    () => snapshot.products.filter((p) => p.storeId === activeStore?.id),
    [snapshot.products, activeStore?.id]
  );
  const storeCategories = useMemo(
    () => snapshot.categories.filter((c) => c.storeId === activeStore?.id),
    [snapshot.categories, activeStore?.id]
  );
  const storeMovements = useMemo(
    () => snapshot.stockMovements.filter((m) => m.storeId === activeStore?.id),
    [snapshot.stockMovements, activeStore?.id]
  );
  const storeSuppliers = useMemo(
    () => snapshot.suppliers.filter((s) => s.storeId === activeStore?.id),
    [snapshot.suppliers, activeStore?.id]
  );
  const storePurchases = useMemo(
    () => snapshot.purchases.filter((p) => p.storeId === activeStore?.id),
    [snapshot.purchases, activeStore?.id]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return storeProducts;
    return storeProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [storeProducts, search]);

  const resetProductForm = () => {
    setEditingId(undefined);
    setSku('');
    setBarcode('');
    setName('');
    setCategory(storeCategories[0]?.name || 'Umum');
    setUnit('pcs');
    setCostPrice('15000');
    setPrice('25000');
    setWholesalePrice('20000');
    setWholesaleMinQty('5');
    setStock('20');
    setLowStockThreshold('5');
    setStatus('ACTIVE');
    setDescription('');
    setVariants([]);
    setImageBase64(undefined);
  };

  const loadProductToEdit = (p: BusinessProduct) => {
    setEditingId(p.id);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setName(p.name);
    setCategory(p.category);
    setUnit(p.unit || 'pcs');
    setCostPrice(String(p.costPrice ?? 0));
    setPrice(String(p.price ?? 0));
    setWholesalePrice(String(p.wholesalePrice ?? 0));
    setWholesaleMinQty(String(p.wholesaleMinQty ?? 5));
    setStock(String(p.stock ?? 0));
    setLowStockThreshold(String(p.lowStockThreshold ?? 5));
    setStatus(p.status);
    setDescription(p.description || '');
    setVariants(p.variants ? p.variants.map((v) => ({ ...v })) : []);
    setImageBase64(undefined);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteProduct) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessProduct({
        id: editingId,
        storeId: activeStore.id,
        sku: sku.trim() || undefined,
        barcode: barcode.trim() || undefined,
        name: name.trim(),
        category: category.trim() || 'Umum',
        unit: unit.trim() || 'pcs',
        costPrice: Number(costPrice || 0),
        price: Number(price || 0),
        wholesalePrice: Number(wholesalePrice || 0),
        wholesaleMinQty: Number(wholesaleMinQty || 5),
        stock: Number(stock || 0),
        lowStockThreshold: Number(lowStockThreshold || 5),
        status,
        description: description.trim(),
        variants,
        imageBase64,
      });
      onSnapshotUpdated(res.snapshot);
      resetProductForm();
      onNotify(`Produk "${res.product.name}" disimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = (p: BusinessProduct) => {
    if (!activeStore || !canWriteProduct) return;
    onRequestConfirm({
      title: `Hapus Produk "${p.name}"?`,
      description: `SKU ${p.sku} akan dihapus permanen dari katalog ${activeStore.name}.`,
      confirmLabel: 'Hapus Produk',
      onConfirm: async () => {
        setBusy(true);
        try {
          const res = await controlApiClient.deleteBusinessProduct(p.id, activeStore.id);
          onSnapshotUpdated(res.snapshot);
          onNotify(`Produk "${p.name}" dihapus.`);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Gagal menghapus produk.');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleExportProductsCsv = () => {
    const header = 'sku,name,category,unit,costPrice,price,wholesalePrice,wholesaleMinQty,stock,lowStockThreshold,status';
    const rows = storeProducts.map((p) =>
      [
        p.sku,
        `"${p.name.replace(/"/g, '""')}"`,
        `"${p.category.replace(/"/g, '""')}"`,
        p.unit,
        p.costPrice,
        p.price,
        p.wholesalePrice,
        p.wholesaleMinQty,
        p.stock,
        p.lowStockThreshold,
        p.status,
      ].join(',')
    );
    downloadTextFile(`cuyara-produk-${activeStore?.code || 'store'}.csv`, [header, ...rows].join('\n'), 'text/csv');
    onNotify('CSV produk diekspor.');
  };

  const handleImportCsv = async () => {
    if (!activeStore || !csvImportText.trim()) return;
    setBusy(true);
    try {
      const res = await controlApiClient.importBusinessProductsCsv(activeStore.id, csvImportText);
      onSnapshotUpdated(res.snapshot);
      setCsvImportText('');
      onNotify(
        `Impor CSV selesai: ${res.imported} produk berhasil.${
          res.errors.length > 0 ? ` (${res.errors.length} baris dilewati)` : ''
        }`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteProduct) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessCategory({
        storeId: activeStore.id,
        name: catName.trim(),
        description: catDesc.trim(),
      });
      onSnapshotUpdated(res.snapshot);
      setCatName('');
      setCatDesc('');
      onNotify(`Kategori "${res.category.name}" ditambahkan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteInv) return;
    const pid = movProductId || storeProducts[0]?.id;
    if (!pid) {
      onError('Pilih produk terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.recordBusinessStockMovement({
        storeId: activeStore.id,
        productIdOrSku: pid,
        type: movType,
        qty: Number(movQty || 0),
        reason: movReason.trim(),
      });
      onSnapshotUpdated(res.snapshot);
      onNotify(`Stok "${res.product.name}" -> ${res.product.stock} ${res.product.unit}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat mutasi stok.');
    } finally {
      setBusy(false);
    }
  };

  const handleTransferStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canTransfer) return;
    const targetStoreId =
      trfToStoreId ||
      snapshot.stores.find((s) => s.id !== activeStore.id && s.status === 'ACTIVE')?.id;
    const prodId = trfProductId || storeProducts[0]?.id;
    if (!targetStoreId || !prodId) {
      onError('Pilih toko tujuan dan produk yang akan ditransfer.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.transferBusinessStock({
        fromStoreId: activeStore.id,
        toStoreId: targetStoreId,
        productIdOrSku: prodId,
        qty: Number(trfQty || 0),
        reason: trfReason.trim(),
      });
      onSnapshotUpdated(res.snapshot);
      onNotify(`Transfer stok ${res.fromProduct.sku} berhasil (${res.transferId}).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mentransfer stok antar toko.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteInv) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessSupplier({
        storeId: activeStore.id,
        name: supName.trim(),
        phone: supPhone.trim(),
        address: supAddress.trim(),
      });
      onSnapshotUpdated(res.snapshot);
      setSupName('');
      setSupPhone('');
      setSupAddress('');
      onNotify(`Supplier "${res.supplier.name}" tersimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan supplier.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canWriteInv) return;
    const pid = purProductId || storeProducts[0]?.id;
    if (!pid) {
      onError('Pilih produk yang dibeli.');
      return;
    }
    setBusy(true);
    try {
      const res = await controlApiClient.recordBusinessPurchase({
        storeId: activeStore.id,
        supplierId: purSupplierId || undefined,
        items: [
          {
            productIdOrSku: pid,
            qty: Number(purQty || 1),
            unitCost: Number(purUnitCost || 0),
          },
        ],
      });
      onSnapshotUpdated(res.snapshot);
      onNotify('Pembelian stok (Purchase Order) tercatat dan stok bertambah.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat pembelian stok.');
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
              { id: 'products', label: 'Produk & Harga HPP' },
              { id: 'categories', label: 'Kategori Produk' },
              { id: 'movements', label: 'Ledger & Transfer Stok' },
              { id: 'suppliers', label: 'Supplier & Pembelian' },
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

        <button
          type="button"
          onClick={handleExportProductsCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 hover:border-[#06B6D4]"
        >
          <Download className="h-3.5 w-3.5 text-[#06B6D4]" /> Export CSV Produk
        </button>
      </div>

      {subTab === 'products' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Product Editor */}
          <form
            onSubmit={handleSaveProduct}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {editingId ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama produk *"
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU (otomatis jika kosong)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Barcode (opsional)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                {storeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {!storeCategories.some((c) => c.name === category) && (
                  <option value={category}>{category}</option>
                )}
              </select>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Satuan (pcs/box/kg)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Harga Modal / HPP (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Harga Jual Retail (Rp)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Harga Grosir (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={wholesalePrice}
                  onChange={(e) => setWholesalePrice(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Min Qty Grosir</label>
                <input
                  type="number"
                  min={1}
                  value={wholesaleMinQty}
                  onChange={(e) => setWholesaleMinQty(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Stok Awal / Saat Ini</label>
                <input
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Batas Alert Stok</label>
                <input
                  type="number"
                  min={0}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StoreProductStatus)}
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="ACTIVE">ACTIVE (Tampil di Katalog & POS)</option>
                <option value="DRAFT">DRAFT (Disembunyikan)</option>
                <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
              </select>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deskripsi produk..."
                className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>

            {/* Variants */}
            <div className="space-y-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-300">
                  Varian Produk ({variants.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((v) => [...v, { name: `Varian ${v.length + 1}`, priceDelta: 0 }])
                  }
                  className="text-[11px] text-[#34D399] hover:underline"
                >
                  + Tambah Varian
                </button>
              </div>
              {variants.map((v, i) => (
                <div key={i} className="grid grid-cols-12 gap-1.5">
                  <input
                    type="text"
                    value={v.name}
                    onChange={(e) =>
                      setVariants((arr) =>
                        arr.map((it, idx) => (idx === i ? { ...it, name: e.target.value } : it))
                      )
                    }
                    placeholder="Nama varian"
                    className="col-span-6 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={v.priceDelta}
                    onChange={(e) =>
                      setVariants((arr) =>
                        arr.map((it, idx) =>
                          idx === i ? { ...it, priceDelta: Number(e.target.value) } : it
                        )
                      )
                    }
                    placeholder="+/- Rp"
                    className="col-span-4 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setVariants((arr) => arr.filter((_, idx) => idx !== i))}
                    className="col-span-2 text-xs text-rose-400"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-300 hover:border-[#10B981]">
                <Upload className="h-3.5 w-3.5" />
                {imageBase64 ? 'Gambar Dipilih' : 'Upload Foto'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const b64 = await readFileAsBase64DataUrl(f);
                      setImageBase64(b64);
                    }
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={busy || !canWriteProduct}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingId ? 'Simpan Perubahan' : 'Simpan Produk'}
              </button>
            </div>
          </form>

          {/* Product List & CSV Import */}
          <div className="space-y-3 lg:col-span-7">
            <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Package className="h-4 w-4 text-[#10B981]" />
                  Daftar Produk ({filteredProducts.length})
                </h3>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter produk..."
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] py-1.5 pl-8 pr-3 text-xs text-white"
                  />
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
                  Belum ada produk di toko ini.
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto">
                  {filteredProducts.map((p) => {
                    const margin = p.price - (p.costPrice || 0);
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          {p.imageFileName && (
                            <img
                              src={buildAuthenticatedMediaUrl(
                                `/api/bot/store/media/${encodeURIComponent(p.imageFileName)}`
                              )}
                              alt={p.name}
                              className="h-11 w-11 rounded-lg border border-[#1E293B] object-cover"
                            />
                          )}
                          <div>
                            <div className="font-semibold text-white">
                              {p.name}{' '}
                              <span className="text-slate-400">
                                ({p.sku})
                              </span>
                            </div>
                            <div className="mt-0.5 text-slate-400">
                              {p.category} · Jual {formatRp(p.price)} · HPP {formatRp(p.costPrice)}{' '}
                              · Margin {formatRp(margin)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-cyan-300">
                              Stok: {p.stock} {p.unit} (Alert &le; {p.lowStockThreshold}) ·{' '}
                              {p.status}
                            </div>
                          </div>
                        </div>

                        {canWriteProduct && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => loadProductToEdit(p)}
                              className="rounded border border-[#1E293B] bg-[#070B12] p-1.5 text-slate-300 hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="rounded border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {canWriteProduct && (
              <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
                <h4 className="mb-1 text-xs font-semibold text-white">Impor Massal CSV Produk</h4>
                <p className="mb-2 text-[11px] text-slate-400">
                  Format: sku,name,category,unit,costPrice,price,wholesalePrice,wholesaleMinQty,stock
                </p>
                <textarea
                  rows={3}
                  value={csvImportText}
                  onChange={(e) => setCsvImportText(e.target.value)}
                  placeholder="SKU-01,Kopi Arabika 250g,Minuman,pcs,35000,65000,52000,5,30"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2 font-mono text-xs text-white"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !csvImportText.trim()}
                    onClick={handleImportCsv}
                    className="rounded-lg border border-[#06B6D4]/40 bg-[#06B6D4]/15 px-3 py-1.5 text-xs font-semibold text-[#06B6D4] disabled:opacity-40"
                  >
                    Jalankan Impor CSV
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'categories' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form
            onSubmit={handleSaveCategory}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
          >
            <h3 className="text-sm font-semibold text-white">Tambah Kategori Baru</h3>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Nama kategori *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Deskripsi singkat"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy || !canWriteProduct}
              className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Simpan Kategori
            </button>
          </form>

          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="mb-3 text-sm font-semibold text-white">
              Kategori {activeStore?.name} ({storeCategories.length})
            </h3>
            <div className="space-y-2">
              {storeCategories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{c.name}</div>
                    <div className="text-slate-400">{c.description || c.slug}</div>
                  </div>
                  {canWriteProduct && c.slug !== 'umum' && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: `Hapus Kategori "${c.name}"?`,
                          description: `Kategori akan dihapus dari ${activeStore.name}.`,
                          confirmLabel: 'Hapus Kategori',
                          onConfirm: async () => {
                            const res = await controlApiClient.deleteBusinessCategory(
                              c.id,
                              activeStore.id
                            );
                            onSnapshotUpdated(res.snapshot);
                            onNotify(`Kategori "${c.name}" dihapus.`);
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
        </div>
      )}

      {subTab === 'movements' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Stock In / Out / Adjustment */}
            <form
              onSubmit={handleRecordMovement}
              className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
            >
              <h3 className="text-sm font-semibold text-white">Catat Mutasi Stok</h3>
              <select
                value={movProductId}
                onChange={(e) => setMovProductId(e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                {storeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — Stok: {p.stock}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={movType}
                  onChange={(e) =>
                    setMovType(e.target.value as 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT')
                  }
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  <option value="STOCK_IN">STOCK_IN (Tambah Stok)</option>
                  <option value="STOCK_OUT">STOCK_OUT (Kurangi Stok)</option>
                  <option value="ADJUSTMENT">ADJUSTMENT (Set Opname)</option>
                </select>
                <input
                  type="number"
                  value={movQty}
                  onChange={(e) => setMovQty(e.target.value)}
                  placeholder="Jumlah"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                required
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder="Alasan mutasi stok *"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canWriteInv || storeProducts.length === 0}
                className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Catat Mutasi Stok
              </button>
            </form>

            {/* Cross-store Stock Transfer */}
            <form
              onSubmit={handleTransferStock}
              className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <ArrowLeftRight className="h-4 w-4 text-[#06B6D4]" />
                Transfer Stok Antar Cabang
              </h3>
              <select
                value={trfToStoreId}
                onChange={(e) => setTrfToStoreId(e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              >
                <option value="">-- Pilih Toko Tujuan --</option>
                {snapshot.stores
                  .filter((s) => s.id !== activeStore?.id && s.status === 'ACTIVE')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      Ke: {s.name} ({s.code})
                    </option>
                  ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={trfProductId}
                  onChange={(e) => setTrfProductId(e.target.value)}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  {storeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stock})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={trfQty}
                  onChange={(e) => setTrfQty(e.target.value)}
                  placeholder="Qty"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={trfReason}
                onChange={(e) => setTrfReason(e.target.value)}
                placeholder="Catatan transfer"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !canTransfer || snapshot.stores.length < 2}
                className="rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
              >
                Kirim Transfer Stok
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <h3 className="mb-3 text-sm font-semibold text-white">
              Riwayat Pergerakan Stok ({storeMovements.length})
            </h3>
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {storeMovements.slice(0, 40).map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{m.productName}</span>{' '}
                    <span className="text-slate-400">({m.sku})</span> ·{' '}
                    <span className="text-cyan-300">{m.type}</span>
                    <div className="text-[11px] text-slate-400">
                      {m.reason} · Oleh {m.actor} · {formatDateTimeId(m.createdAtMs)}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span
                      className={
                        m.qtyDelta >= 0 ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'
                      }
                    >
                      {m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                    </span>
                    <div className="text-[11px] text-slate-400">
                      {m.stockBefore} &rarr; {m.stockAfter}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'suppliers' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSupplier}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Truck className="h-4 w-4 text-[#10B981]" />
              Tambah Supplier
            </h3>
            <input
              type="text"
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Nama supplier *"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="No WhatsApp supplier"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="Alamat / catatan"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy || !canWriteInv}
              className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Simpan Supplier
            </button>

            <div className="space-y-1.5 border-t border-[#1E293B] pt-3">
              {storeSuppliers.map((s) => (
                <div
                  key={s.id}
                  className="flex justify-between rounded border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                >
                  <span className="font-medium text-white">{s.name}</span>
                  <span className="text-slate-400">{s.phone}</span>
                </div>
              ))}
            </div>
          </form>

          <form
            onSubmit={handleRecordPurchase}
            className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4"
          >
            <h3 className="text-sm font-semibold text-white">Catat Pembelian Stok (Purchase In)</h3>
            <select
              value={purSupplierId}
              onChange={(e) => setPurSupplierId(e.target.value)}
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              <option value="">Supplier Umum</option>
              {storeSuppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={purProductId}
              onChange={(e) => setPurProductId(e.target.value)}
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              {storeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={purQty}
                onChange={(e) => setPurQty(e.target.value)}
                placeholder="Qty beli"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                value={purUnitCost}
                onChange={(e) => setPurUnitCost(e.target.value)}
                placeholder="Harga beli/unit (HPP baru)"
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !canWriteInv || storeProducts.length === 0}
              className="rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#070B12] disabled:opacity-40"
            >
              Simpan Pembelian & Tambah Stok
            </button>

            <div className="max-h-48 space-y-1.5 overflow-y-auto border-t border-[#1E293B] pt-3">
              {storePurchases.map((po) => (
                <div
                  key={po.id}
                  className="flex justify-between rounded border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{po.purchaseCode}</span> ·{' '}
                    {po.supplierName}
                  </div>
                  <span className="font-semibold text-[#34D399]">{formatRp(po.totalCost)}</span>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
