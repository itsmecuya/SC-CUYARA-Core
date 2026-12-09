import fs from 'node:fs';
import path from 'node:path';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import type {
  BotAssignmentScope,
  StoreOrder,
  StoreOrderItem,
  StoreOrderStatus,
  StorePaymentStatus,
  StoreProduct,
  StoreProductStatus,
  StoreProductVariant,
  StoreProfile,
  StoreSnapshot,
} from './types.ts';

interface StoredBusinessFile {
  profile: StoreProfile;
  products: StoreProduct[];
  orders: StoreOrder[];
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function generateOrderCode(): string {
  const now = new Date();
  const ymd = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ORD-${ymd}-${rand}`;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function detectImageExtensionFromBuffer(buf: Buffer): { ext: 'png' | 'jpg' | 'webp'; mime: string } | null {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WebP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const DEFAULT_STORE_PROFILE: StoreProfile = {
  storeName: 'CUYARA Store',
  tagline: 'Produk & Layanan Digital Otomatis',
  description: 'Katalog resmi yang terhubung ke bot WhatsApp CUYARA Core.',
  phoneNumber: '',
  address: '',
  openHours: '08:00 - 22:00 WIB',
  logoFileName: null,
  assignedBotMode: 'GLOBAL',
  assignedBotId: 'default',
  adminPhones: [],
  enabled: true,
  updatedAtMs: Date.now(),
};

export class StoreManager {
  private readonly filePath: string;
  private readonly mediaDir: string;
  private readonly logger: StructuredBotLogger;
  private state: StoredBusinessFile;

  constructor(storageRootDir: string, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'business-store.json');
    this.mediaDir = resolveSafeSubpath(resolvedRoot, 'store_media');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    this.logger = logger;
    this.state = {
      profile: { ...DEFAULT_STORE_PROFILE },
      products: [],
      orders: [],
    };
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<StoredBusinessFile>;
      this.state = {
        profile: {
          ...DEFAULT_STORE_PROFILE,
          ...(parsed.profile ?? {}),
          adminPhones: Array.isArray(parsed.profile?.adminPhones)
            ? parsed.profile!.adminPhones.map((n) => normalizePhoneDigits(n)).filter(Boolean)
            : [],
        },
        products: Array.isArray(parsed.products) ? parsed.products : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      };
    } catch {
      this.state = {
        profile: { ...DEFAULT_STORE_PROFILE },
        products: [],
        orders: [],
      };
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): StoreSnapshot {
    return {
      profile: {
        ...this.state.profile,
        adminPhones: [...this.state.profile.adminPhones],
      },
      products: this.state.products.map((p) => ({
        ...p,
        variants: p.variants.map((v) => ({ ...v })),
      })),
      orders: this.state.orders.map((o) => ({
        ...o,
        items: o.items.map((i) => ({ ...i })),
        history: o.history.map((h) => ({ ...h })),
      })),
    };
  }

  isBotAllowed(botId: string): boolean {
    if (!this.state.profile.enabled) return false;
    if (this.state.profile.assignedBotMode === 'GLOBAL') return true;
    return this.state.profile.assignedBotId === botId;
  }

  isStoreAdmin(isOwner: boolean, senderDigits: string): boolean {
    if (isOwner) return true;
    const clean = normalizePhoneDigits(senderDigits);
    return Boolean(clean && this.state.profile.adminPhones.includes(clean));
  }

  updateProfile(patch: Partial<StoreProfile>): StoreSnapshot {
    const nextScope: BotAssignmentScope =
      patch.assignedBotMode === 'SPECIFIC' ? 'SPECIFIC' : patch.assignedBotMode === 'GLOBAL' ? 'GLOBAL' : this.state.profile.assignedBotMode;

    this.state.profile = {
      ...this.state.profile,
      storeName:
        typeof patch.storeName === 'string' && patch.storeName.trim()
          ? patch.storeName.trim().slice(0, 80)
          : this.state.profile.storeName,
      tagline:
        typeof patch.tagline === 'string'
          ? patch.tagline.trim().slice(0, 140)
          : this.state.profile.tagline,
      description:
        typeof patch.description === 'string'
          ? patch.description.trim().slice(0, 500)
          : this.state.profile.description,
      phoneNumber:
        typeof patch.phoneNumber === 'string'
          ? normalizePhoneDigits(patch.phoneNumber)
          : this.state.profile.phoneNumber,
      address:
        typeof patch.address === 'string'
          ? patch.address.trim().slice(0, 200)
          : this.state.profile.address,
      openHours:
        typeof patch.openHours === 'string'
          ? patch.openHours.trim().slice(0, 80)
          : this.state.profile.openHours,
      assignedBotMode: nextScope,
      assignedBotId:
        typeof patch.assignedBotId === 'string' && patch.assignedBotId.trim()
          ? patch.assignedBotId.trim()
          : this.state.profile.assignedBotId,
      adminPhones: Array.isArray(patch.adminPhones)
        ? Array.from(new Set(patch.adminPhones.map((n) => normalizePhoneDigits(n)).filter(Boolean)))
        : this.state.profile.adminPhones,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : this.state.profile.enabled,
      updatedAtMs: Date.now(),
    };
    this.save();
    this.logger.push('INFO', 'STORE', `Profil toko "${this.state.profile.storeName}" diperbarui.`);
    return this.getSnapshot();
  }

  private saveImageFromBase64(base64Raw: string, prefix: string): string {
    const stripped = base64Raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').trim();
    const buf = Buffer.from(stripped, 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      throw new Error('Ukuran gambar maksimal 5MB dan tidak boleh kosong.');
    }
    const detected = detectImageExtensionFromBuffer(buf);
    if (!detected) {
      throw new Error('Format gambar harus PNG, JPEG, atau WebP asli.');
    }
    const fileName = `${prefix}_${Date.now().toString(36)}.${detected.ext}`;
    const absPath = resolveSafeSubpath(this.mediaDir, fileName);
    fs.writeFileSync(absPath, buf);
    return fileName;
  }

  getMediaFile(fileName: string): { absPath: string; mimeType: string; fileName: string } | null {
    const clean = path.basename(String(fileName ?? '').trim());
    if (!clean) return null;
    const absPath = resolveSafeSubpath(this.mediaDir, clean);
    if (!fs.existsSync(absPath)) return null;
    const ext = path.extname(clean).toLowerCase();
    const mimeType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { absPath, mimeType, fileName: clean };
  }

  uploadProfileLogo(imageBase64: string): StoreSnapshot {
    const prevLogo = this.state.profile.logoFileName;
    const fileName = this.saveImageFromBase64(imageBase64, 'store_logo');
    this.state.profile.logoFileName = fileName;
    this.state.profile.updatedAtMs = Date.now();
    this.save();
    if (prevLogo && prevLogo !== fileName) {
      const oldAbs = resolveSafeSubpath(this.mediaDir, path.basename(prevLogo));
      if (fs.existsSync(oldAbs)) fs.unlinkSync(oldAbs);
    }
    return this.getSnapshot();
  }

  upsertProduct(input: {
    id?: string;
    sku?: string;
    name: string;
    category?: string;
    price: number;
    stock: number;
    status?: StoreProductStatus;
    description?: string;
    variants?: StoreProductVariant[];
    imageBase64?: string;
    removeImage?: boolean;
  }): StoreSnapshot {
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama produk wajib diisi.');
    const price = Math.max(0, Math.round(Number(input.price ?? 0)));
    if (!Number.isFinite(price)) throw new Error('Harga produk tidak valid.');
    const stock = Math.max(0, Math.floor(Number(input.stock ?? 0)));
    if (!Number.isFinite(stock)) throw new Error('Stok produk tidak valid.');

    const existing = input.id
      ? this.state.products.find((p) => p.id === input.id)
      : undefined;

    const cleanSku = String(
      input.sku ||
        existing?.sku ||
        `${name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'PRD'}-${Math.floor(
          100 + Math.random() * 899
        )}`
    )
      .trim()
      .toUpperCase();

    const conflictSku = this.state.products.find(
      (p) => p.sku.toUpperCase() === cleanSku && p.id !== existing?.id
    );
    if (conflictSku) {
      throw new Error(`SKU "${cleanSku}" sudah digunakan oleh produk lain.`);
    }

    let imageFileName = existing?.imageFileName ?? null;
    if (input.removeImage) {
      imageFileName = null;
    } else if (typeof input.imageBase64 === 'string' && input.imageBase64.trim().length > 0) {
      imageFileName = this.saveImageFromBase64(input.imageBase64, 'prod');
    }

    const variants: StoreProductVariant[] = Array.isArray(input.variants)
      ? input.variants
          .filter((v) => v && typeof v.name === 'string' && v.name.trim())
          .map((v) => ({
            name: v.name.trim().slice(0, 60),
            priceDelta: Number.isFinite(Number(v.priceDelta)) ? Math.round(Number(v.priceDelta)) : 0,
            stock: typeof v.stock === 'number' && Number.isFinite(v.stock) ? Math.max(0, Math.floor(v.stock)) : undefined,
          }))
      : existing?.variants ?? [];

    let status: StoreProductStatus =
      input.status === 'DRAFT' || input.status === 'OUT_OF_STOCK' || input.status === 'ACTIVE'
        ? input.status
        : existing?.status || 'ACTIVE';
    if (stock === 0 && status === 'ACTIVE') {
      status = 'OUT_OF_STOCK';
    } else if (stock > 0 && status === 'OUT_OF_STOCK' && input.status !== 'OUT_OF_STOCK') {
      status = 'ACTIVE';
    }

    const product: StoreProduct = {
      id: existing?.id || generateId('prod'),
      sku: cleanSku,
      name: name.slice(0, 120),
      category: String(input.category || existing?.category || 'UMUM').trim().slice(0, 50),
      price,
      stock,
      status,
      description: String(input.description ?? existing?.description ?? '').trim().slice(0, 1000),
      variants,
      imageFileName,
      updatedAtMs: Date.now(),
    };

    this.state.products = [product, ...this.state.products.filter((p) => p.id !== product.id)];
    this.save();
    this.logger.push('INFO', 'STORE', `Produk "${product.name}" (${product.sku}) disimpan.`);
    return this.getSnapshot();
  }

  deleteProduct(id: string): StoreSnapshot {
    const cleanId = String(id ?? '').trim();
    const target = this.state.products.find((p) => p.id === cleanId);
    this.state.products = this.state.products.filter((p) => p.id !== cleanId);
    this.save();
    if (target?.imageFileName) {
      const abs = resolveSafeSubpath(this.mediaDir, path.basename(target.imageFileName));
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
    if (target) {
      this.logger.push('WARN', 'STORE', `Produk "${target.name}" (${target.sku}) dihapus.`);
    }
    return this.getSnapshot();
  }

  findProductByQuery(query: string): StoreProduct | null {
    const q = String(query ?? '').trim().toLowerCase();
    if (!q) return null;
    return (
      this.state.products.find((p) => p.sku.toLowerCase() === q) ||
      this.state.products.find((p) => p.name.toLowerCase() === q) ||
      this.state.products.find(
        (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      ) ||
      null
    );
  }

  adjustProductStock(queryOrId: string, newStock: number): StoreProduct {
    const target =
      this.state.products.find((p) => p.id === queryOrId) || this.findProductByQuery(queryOrId);
    if (!target) {
      throw new Error(`Produk "${queryOrId}" tidak ditemukan.`);
    }
    const safeStock = Math.max(0, Math.floor(Number(newStock)));
    if (!Number.isFinite(safeStock)) throw new Error('Nilai stok tidak valid.');
    target.stock = safeStock;
    target.status = safeStock === 0 ? 'OUT_OF_STOCK' : target.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE';
    target.updatedAtMs = Date.now();
    this.save();
    this.logger.push('INFO', 'STORE', `Stok "${target.name}" (${target.sku}) diubah menjadi ${safeStock}.`);
    return { ...target };
  }

  createOrder(input: {
    customerName: string;
    customerPhone: string;
    botId?: string;
    items: Array<{ productIdOrSku: string; variantName?: string; qty: number }>;
    note?: string;
  }): { order: StoreOrder; snapshot: StoreSnapshot } {
    const customerName = String(input.customerName ?? '').trim() || 'Pelanggan';
    const customerPhone = normalizePhoneDigits(input.customerPhone);
    if (!customerPhone || customerPhone.length < 6) {
      throw new Error('Nomor WhatsApp pelanggan wajib diisi dengan format valid.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('Minimal 1 item produk wajib dipilih untuk membuat pesanan.');
    }

    const builtItems: StoreOrderItem[] = [];
    for (const reqItem of input.items) {
      const qty = Math.max(1, Math.floor(Number(reqItem.qty || 1)));
      const prod =
        this.state.products.find((p) => p.id === reqItem.productIdOrSku) ||
        this.findProductByQuery(reqItem.productIdOrSku);
      if (!prod) {
        throw new Error(`Produk "${reqItem.productIdOrSku}" tidak ditemukan.`);
      }
      if (prod.stock < qty) {
        throw new Error(`Stok produk "${prod.name}" tersisa ${prod.stock} (diminta ${qty}).`);
      }
      let unitPrice = prod.price;
      let matchedVariantName: string | undefined;
      if (reqItem.variantName) {
        const variant = prod.variants.find(
          (v) => v.name.toLowerCase() === reqItem.variantName!.trim().toLowerCase()
        );
        if (variant) {
          matchedVariantName = variant.name;
          unitPrice = Math.max(0, prod.price + (variant.priceDelta ?? 0));
        }
      }
      prod.stock -= qty;
      if (prod.stock === 0 && prod.status === 'ACTIVE') {
        prod.status = 'OUT_OF_STOCK';
      }
      prod.updatedAtMs = Date.now();
      builtItems.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        variantName: matchedVariantName,
        qty,
        unitPrice,
      });
    }

    const totalAmount = builtItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const now = Date.now();
    const order: StoreOrder = {
      id: generateId('ord'),
      orderCode: generateOrderCode(),
      customerName,
      customerPhone,
      botId: input.botId || 'default',
      items: builtItems,
      totalAmount,
      orderStatus: 'NEW',
      paymentStatus: 'UNPAID',
      note: typeof input.note === 'string' ? input.note.trim().slice(0, 300) : undefined,
      history: [
        {
          atMs: now,
          note: 'Pesanan dibuat',
          orderStatus: 'NEW',
          paymentStatus: 'UNPAID',
        },
      ],
      createdAtMs: now,
      updatedAtMs: now,
    };

    this.state.orders = [order, ...this.state.orders].slice(0, 500);
    this.save();
    this.logger.push(
      'SUCCESS',
      'STORE',
      `[bot:${order.botId}] Pesanan baru ${order.orderCode} dari ${maskPhoneNumber(customerPhone, true)} total ${formatRupiah(
        order.totalAmount
      )}.`
    );
    return { order, snapshot: this.getSnapshot() };
  }

  updateOrderStatus(
    idOrCode: string,
    patch: {
      orderStatus?: StoreOrderStatus;
      paymentStatus?: StorePaymentStatus;
      paymentRef?: string;
      note?: string;
    }
  ): StoreSnapshot {
    const q = String(idOrCode ?? '').trim().toUpperCase();
    const order = this.state.orders.find(
      (o) => o.id.toUpperCase() === q || o.orderCode.toUpperCase() === q
    );
    if (!order) {
      throw new Error(`Pesanan "${idOrCode}" tidak ditemukan.`);
    }

    const prevStatus = order.orderStatus;
    const nextOrderStatus = patch.orderStatus ?? order.orderStatus;
    const nextPaymentStatus = patch.paymentStatus ?? order.paymentStatus;

    // Restock items automatically if transitioning into CANCELLED from non-cancelled
    if (prevStatus !== 'CANCELLED' && nextOrderStatus === 'CANCELLED') {
      for (const item of order.items) {
        const prod = this.state.products.find((p) => p.id === item.productId);
        if (prod) {
          prod.stock += item.qty;
          if (prod.stock > 0 && prod.status === 'OUT_OF_STOCK') {
            prod.status = 'ACTIVE';
          }
          prod.updatedAtMs = Date.now();
        }
      }
    }

    order.orderStatus = nextOrderStatus;
    order.paymentStatus = nextPaymentStatus;
    if (patch.paymentRef) {
      order.paymentRef = patch.paymentRef;
    }
    if (patch.note) {
      order.note = patch.note;
    }
    order.updatedAtMs = Date.now();
    order.history.unshift({
      atMs: Date.now(),
      note: patch.note || `Status -> ${nextOrderStatus} / Pembayaran -> ${nextPaymentStatus}`,
      orderStatus: nextOrderStatus,
      paymentStatus: nextPaymentStatus,
    });
    this.save();
    this.logger.push(
      nextPaymentStatus === 'PAID' || nextOrderStatus === 'COMPLETED' ? 'SUCCESS' : 'INFO',
      'STORE',
      `[bot:${order.botId}] Pesanan ${order.orderCode} diperbarui (${nextOrderStatus} / ${nextPaymentStatus}).`
    );
    return this.getSnapshot();
  }

  markOrderPaidByRef(orderCodeOrId: string, paymentRef: string): boolean {
    const clean = String(orderCodeOrId ?? '').trim().toUpperCase();
    if (!clean) return false;
    const order = this.state.orders.find(
      (o) => o.orderCode.toUpperCase() === clean || o.id.toUpperCase() === clean
    );
    if (!order) return false;
    this.updateOrderStatus(order.id, {
      paymentStatus: 'PAID',
      orderStatus: order.orderStatus === 'NEW' ? 'PROCESSING' : order.orderStatus,
      paymentRef,
      note: `Pembayaran QRIS terverifikasi (ref: ${paymentRef})`,
    });
    return true;
  }

  deleteOrder(id: string): StoreSnapshot {
    const cleanId = String(id ?? '').trim();
    this.state.orders = this.state.orders.filter((o) => o.id !== cleanId && o.orderCode !== cleanId);
    this.save();
    return this.getSnapshot();
  }

  executeTextCommand(params: {
    commandName: string;
    argsText: string;
    prefix: string;
    botId: string;
    senderDigits: string;
    senderName: string;
    isOwner: boolean;
  }): { text: string; imageAbsPath?: string; imageMimeType?: string } {
    if (!this.isBotAllowed(params.botId)) {
      return {
        text: `Store "${this.state.profile.storeName}" tidak diaktifkan untuk bot ini.`,
      };
    }

    const name = params.commandName.toLowerCase();
    const args = params.argsText.trim();
    const isAdmin = this.isStoreAdmin(params.isOwner, params.senderDigits);

    if (name === 'bantuanstore') {
      return {
        text: [
          `=== BANTUAN ${this.state.profile.storeName.toUpperCase()} ===`,
          this.state.profile.tagline ? `${this.state.profile.tagline}` : '',
          '',
          `• ${params.prefix}produk — Lihat daftar produk aktif`,
          `• ${params.prefix}produk [nama/SKU] — Detail & foto produk`,
          `• ${params.prefix}harga [nama/SKU] — Cek harga & varian produk`,
          `• ${params.prefix}stok [nama/SKU] — Cek ketersediaan stok`,
          `• ${params.prefix}pesanan — Cek riwayat pesanan Anda`,
          `• ${params.prefix}pesanan buat [SKU/nama] x[qty] — Buat pesanan cepat`,
          `• ${params.prefix}qris / ${params.prefix}qris <nominal> — Pembayaran QRIS & rekening`,
          isAdmin
            ? `\n*Admin Toko:*\n• ${params.prefix}stok update [SKU/nama] [jumlah]\n• ${params.prefix}pesanan [kode] status [NEW|PROCESSING|COMPLETED|CANCELLED]`
            : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (name === 'produk') {
      if (!args) {
        const active = this.state.products.filter((p) => p.status !== 'DRAFT');
        if (active.length === 0) {
          return {
            text: `${this.state.profile.storeName}: belum ada produk aktif di katalog saat ini.`,
          };
        }
        return {
          text: [
            `*KATALOG ${this.state.profile.storeName.toUpperCase()}*`,
            ...active.slice(0, 20).map(
              (p, i) =>
                `${i + 1}. *${p.name}* (${p.sku})\n   Harga: ${formatRupiah(p.price)} · Stok: ${p.stock} (${p.status})`
            ),
            '',
            `Ketik \`${params.prefix}produk [nama/SKU]\` untuk detail atau \`${params.prefix}pesanan buat [SKU] x1\` untuk pesan.`,
          ].join('\n'),
        };
      }

      const prod = this.findProductByQuery(args);
      if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
        return { text: `Produk "${args}" tidak ditemukan di katalog ${this.state.profile.storeName}.` };
      }

      const variantsLine =
        prod.variants.length > 0
          ? `Varian: ${prod.variants
              .map((v) => `${v.name} (${formatRupiah(prod.price + (v.priceDelta ?? 0))})`)
              .join(', ')}`
          : '';
      const text = [
        `*${prod.name}*`,
        `SKU: ${prod.sku} · Kategori: ${prod.category}`,
        `Harga: ${formatRupiah(prod.price)}`,
        `Stok: ${prod.stock} · Status: ${prod.status}`,
        variantsLine,
        prod.description ? `\n${prod.description}` : '',
        `\nPesan cepat: \`${params.prefix}pesanan buat ${prod.sku} x1\``,
      ]
        .filter(Boolean)
        .join('\n');

      const media = prod.imageFileName ? this.getMediaFile(prod.imageFileName) : null;
      return media
        ? { text, imageAbsPath: media.absPath, imageMimeType: media.mimeType }
        : { text };
    }

    if (name === 'harga') {
      if (!args) {
        return { text: `Gunakan: ${params.prefix}harga <nama atau SKU produk>` };
      }
      const prod = this.findProductByQuery(args);
      if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
        return { text: `Produk "${args}" tidak ditemukan.` };
      }
      const variantLines = prod.variants.map(
        (v) => `  - ${v.name}: ${formatRupiah(prod.price + (v.priceDelta ?? 0))}`
      );
      return {
        text: [
          `Harga *${prod.name}* (${prod.sku}): ${formatRupiah(prod.price)}`,
          ...(variantLines.length > 0 ? ['Daftar Varian:', ...variantLines] : []),
          `Stok tersedia: ${prod.stock}`,
        ].join('\n'),
      };
    }

    if (name === 'stok') {
      const tokens = args.split(/\s+/).filter(Boolean);
      if (
        tokens.length >= 3 &&
        (tokens[0].toLowerCase() === 'update' || tokens[0].toLowerCase() === 'set')
      ) {
        if (!isAdmin) {
          return { text: 'Akses ditolak: hanya pemilik/admin toko yang dapat mengubah stok produk.' };
        }
        const qtyRaw = tokens[tokens.length - 1];
        const qty = Number(qtyRaw);
        const query = tokens.slice(1, -1).join(' ');
        if (!Number.isFinite(qty) || qty < 0) {
          return { text: `Jumlah stok tidak valid: ${qtyRaw}` };
        }
        const updated = this.adjustProductStock(query, qty);
        return {
          text: `Stok *${updated.name}* (${updated.sku}) berhasil diubah menjadi *${updated.stock}* (${updated.status}).`,
        };
      }

      if (!args) {
        const active = this.state.products.filter((p) => p.status !== 'DRAFT');
        if (active.length === 0) return { text: 'Belum ada produk terdaftar.' };
        return {
          text: [
            `*RINGKASAN STOK ${this.state.profile.storeName.toUpperCase()}*`,
            ...active.slice(0, 25).map((p) => `• ${p.sku} · ${p.name}: *${p.stock}* (${p.status})`),
          ].join('\n'),
        };
      }

      const prod = this.findProductByQuery(args);
      if (!prod) return { text: `Produk "${args}" tidak ditemukan.` };
      return {
        text: `Stok *${prod.name}* (${prod.sku}): *${prod.stock}* unit (Status: ${prod.status}).`,
      };
    }

    if (name === 'pesanan') {
      const tokens = args.split(/\s+/).filter(Boolean);
      const sub = (tokens[0] || '').toLowerCase();

      if (sub === 'buat' || sub === 'order') {
        const skuOrName = tokens[1];
        if (!skuOrName) {
          return { text: `Format: ${params.prefix}pesanan buat <SKU|nama> x<jumlah>` };
        }
        const maybeQty = tokens[2]?.toLowerCase().startsWith('x')
          ? Number(tokens[2].slice(1))
          : Number(tokens[2] || 1);
        const qty = Number.isFinite(maybeQty) && maybeQty > 0 ? Math.floor(maybeQty) : 1;
        const prod = this.findProductByQuery(skuOrName);
        if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
          return { text: `Produk "${skuOrName}" tidak ditemukan.` };
        }
        const phone = params.senderDigits || this.state.profile.phoneNumber || '628000000000';
        const { order } = this.createOrder({
          customerName: params.senderName || 'Pelanggan WA',
          customerPhone: phone,
          botId: params.botId,
          items: [{ productIdOrSku: prod.id, qty }],
        });
        return {
          text: [
            `✅ *PESANAN BERHASIL DIBUAT*`,
            `Kode Pesanan: *${order.orderCode}*`,
            `Produk: ${prod.name} x${qty}`,
            `Total: *${formatRupiah(order.totalAmount)}*`,
            `Status: ${order.orderStatus} · Pembayaran: ${order.paymentStatus}`,
            `\nLakukan pembayaran via \`${params.prefix}qris\` atau \`${params.prefix}qris ${order.totalAmount} ${order.orderCode}\`.`,
          ].join('\n'),
        };
      }

      if (tokens.length >= 3 && tokens[1].toLowerCase() === 'status') {
        if (!isAdmin) {
          return { text: 'Akses ditolak: hanya pemilik/admin toko yang dapat mengubah status pesanan.' };
        }
        const code = tokens[0];
        const nextStatus = tokens[2].toUpperCase() as StoreOrderStatus;
        if (!['NEW', 'PROCESSING', 'COMPLETED', 'CANCELLED'].includes(nextStatus)) {
          return { text: 'Status valid: NEW, PROCESSING, COMPLETED, CANCELLED.' };
        }
        this.updateOrderStatus(code, { orderStatus: nextStatus });
        return { text: `Status pesanan *${code.toUpperCase()}* diperbarui menjadi *${nextStatus}*.` };
      }

      if (tokens.length >= 3 && tokens[1].toLowerCase() === 'bayar') {
        if (!isAdmin) {
          return { text: 'Akses ditolak: hanya pemilik/admin toko yang dapat mengubah status pembayaran.' };
        }
        const code = tokens[0];
        const payStatus = tokens[2].toUpperCase() as StorePaymentStatus;
        if (!['UNPAID', 'PENDING', 'PAID', 'FAILED', 'EXPIRED'].includes(payStatus)) {
          return { text: 'Status pembayaran valid: UNPAID, PENDING, PAID, FAILED, EXPIRED.' };
        }
        this.updateOrderStatus(code, { paymentStatus: payStatus });
        return { text: `Pembayaran pesanan *${code.toUpperCase()}* diperbarui menjadi *${payStatus}*.` };
      }

      if (tokens.length === 1) {
        const code = tokens[0].toUpperCase();
        const found = this.state.orders.find((o) => o.orderCode.toUpperCase() === code || o.id.toUpperCase() === code);
        if (!found) return { text: `Pesanan "${tokens[0]}" tidak ditemukan.` };
        if (!isAdmin && found.customerPhone !== normalizePhoneDigits(params.senderDigits)) {
          return { text: 'Akses ditolak: Anda hanya dapat melihat detail pesanan milik nomor Anda sendiri.' };
        }
        return {
          text: [
            `📦 *DETAIL PESANAN ${found.orderCode}*`,
            `Pelanggan: ${found.customerName}`,
            `Total: ${formatRupiah(found.totalAmount)}`,
            `Status Pesanan: ${found.orderStatus}`,
            `Pembayaran: ${found.paymentStatus}`,
            'Item:',
            ...found.items.map((it) => `• ${it.name} (${it.sku}) x${it.qty} = ${formatRupiah(it.unitPrice * it.qty)}`),
          ].join('\n'),
        };
      }

      const visibleOrders = isAdmin
        ? this.state.orders
        : this.state.orders.filter(
            (o) => o.customerPhone === normalizePhoneDigits(params.senderDigits)
          );
      if (visibleOrders.length === 0) {
        return {
          text: isAdmin
            ? 'Belum ada pesanan tercatat di Business Store.'
            : `Anda belum memiliki pesanan aktif. Buat pesanan via \`${params.prefix}pesanan buat <SKU> x1\`.`,
        };
      }
      return {
        text: [
          isAdmin ? `*DAFTAR PESANAN TOKO (${visibleOrders.length})*` : '*PESANAN ANDA*',
          ...visibleOrders.slice(0, 12).map(
            (o) =>
              `• *${o.orderCode}* — ${formatRupiah(o.totalAmount)} · ${o.orderStatus} · Bayar: ${o.paymentStatus}`
          ),
          `\nCek detail: \`${params.prefix}pesanan <kode_pesanan>\``,
        ].join('\n'),
      };
    }

    return { text: `Perintah store tidak dikenal. Ketik ${params.prefix}bantuanstore.` };
  }

  async handleWhatsAppStoreCommand(
    sock: WASocket,
    msg: WAMessage,
    commandName: string,
    argsText: string,
    prefix: string,
    botId: string,
    senderDigits: string,
    isOwner: boolean,
    rememberSentId: (id: string | undefined | null) => void,
    onSent: () => void
  ): Promise<boolean> {
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid) return false;
    const result = this.executeTextCommand({
      commandName,
      argsText,
      prefix,
      botId,
      senderDigits,
      senderName: (msg.pushName ?? '').trim() || 'Pelanggan WA',
      isOwner,
    });
    try {
      if (result.imageAbsPath && fs.existsSync(result.imageAbsPath)) {
        const sent = await sock.sendMessage(
          remoteJid,
          {
            image: fs.readFileSync(result.imageAbsPath),
            mimetype: result.imageMimeType || 'image/jpeg',
            caption: result.text,
          },
          { quoted: msg }
        );
        rememberSentId(sent?.key?.id);
      } else {
        const sent = await sock.sendMessage(remoteJid, { text: result.text }, { quoted: msg });
        rememberSentId(sent?.key?.id);
      }
      onSent();
      this.logger.push(
        'SUCCESS',
        'STORE',
        `[bot:${botId}] Balasan perintah ${prefix}${commandName} terkirim ke WhatsApp.`
      );
      return true;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push(
        'ERROR',
        'STORE',
        `[bot:${botId}] Gagal mengirim balasan ${prefix}${commandName}: ${reason}`
      );
      return false;
    }
  }
}
