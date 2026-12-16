import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import fs from 'node:fs';
import { normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import { BusinessStoreEngine, formatRupiah } from './businessStoreEngine.ts';
import type { BusinessOrderWorkflowStatus, WhatsAppCartSession } from './businessTypes.ts';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';
import type { StoreOrderStatus, StorePaymentStatus } from './types.ts';

export class BusinessWhatsappHandler {
  private readonly engine: BusinessStoreEngine;
  private readonly logger: StructuredBotLogger;
  private readonly carts = new Map<string, WhatsAppCartSession>();
  private readonly recentInboundKeys = new Map<string, number>();

  constructor(engine: BusinessStoreEngine, logger: StructuredBotLogger) {
    this.engine = engine;
    this.logger = logger;
  }

  private cartKey(storeId: string, senderDigits: string): string {
    return `${storeId}:${normalizePhoneDigits(senderDigits) || 'anon'}`;
  }

  private getOrCreateCart(storeId: string, senderDigits: string): WhatsAppCartSession {
    const key = this.cartKey(storeId, senderDigits);
    let session = this.carts.get(key);
    if (!session || Date.now() - session.updatedAtMs > 6 * 3600_000) {
      session = {
        senderDigits: normalizePhoneDigits(senderDigits),
        storeId,
        items: [],
        updatedAtMs: Date.now(),
      };
      this.carts.set(key, session);
    }
    return session;
  }

  private clearCart(storeId: string, senderDigits: string): void {
    this.carts.delete(this.cartKey(storeId, senderDigits));
  }

  isDuplicateEvent(eventId: string): boolean {
    if (!eventId) return false;
    const now = Date.now();
    const prev = this.recentInboundKeys.get(eventId);
    if (prev && now - prev < 15_000) return true;
    this.recentInboundKeys.set(eventId, now);
    if (this.recentInboundKeys.size > 400) {
      for (const [k, ts] of this.recentInboundKeys.entries()) {
        if (now - ts >= 15_000) this.recentInboundKeys.delete(k);
      }
    }
    return false;
  }

  executeTextCommand(params: {
    commandName: string;
    argsText: string;
    prefix: string;
    botId: string;
    senderDigits: string;
    senderName: string;
    isOwner: boolean;
    storeId?: string;
  }): { text: string; imageAbsPath?: string; imageMimeType?: string } {
    const store = this.engine.resolveStoreForBot(params.botId, params.storeId);
    if (!this.engine.isBotAllowed(params.botId, store.id)) {
      return {
        text: `Store "${store.name}" tidak diaktifkan untuk bot ini.`,
      };
    }

    const name = params.commandName.toLowerCase();
    const args = params.argsText.trim();
    const isAdmin = this.engine.isStoreAdmin(params.isOwner, params.senderDigits, store.id);
    const snap = this.engine.getCenterSnapshot(store.id);
    const senderDigits = normalizePhoneDigits(params.senderDigits);

    if (name === 'bantuanstore') {
      return {
        text: [
          `=== BANTUAN ${store.name.toUpperCase()} ===`,
          store.tagline ? `${store.tagline}` : '',
          store.openHours ? `Jam Buka: ${store.openHours}` : '',
          '',
          `• ${params.prefix}katalog / ${params.prefix}produk — Lihat daftar produk`,
          `• ${params.prefix}kategori — Lihat kategori produk`,
          `• ${params.prefix}produk [nama/SKU] — Detail & foto produk`,
          `• ${params.prefix}harga [nama/SKU] — Cek harga, grosir & varian`,
          `• ${params.prefix}stok [nama/SKU] — Cek ketersediaan stok`,
          `• ${params.prefix}keranjang tambah [SKU] x[qty] — Tambah ke keranjang`,
          `• ${params.prefix}keranjang — Lihat isi & total keranjang`,
          `• ${params.prefix}keranjang promo [KODE] — Pakai kode promo`,
          `• ${params.prefix}checkout — Konfirmasi pesanan dari keranjang`,
          `• ${params.prefix}pesanan — Cek riwayat & status pesanan Anda`,
          `• ${params.prefix}pesanan buat [SKU] x[qty] — Pesan cepat 1 produk`,
          `• ${params.prefix}qris / ${params.prefix}qris <nominal> — Pembayaran QRIS`,
          `• ${params.prefix}stoppromo / ${params.prefix}mulaipromo — Atur izin pesan promo`,
          isAdmin
            ? [
                '',
                '*Admin / Owner Toko:*',
                `• ${params.prefix}bisnis — Ringkasan toko & metrik hari ini`,
                `• ${params.prefix}omzet [harian|mingguan|bulanan] — Laporan penjualan & laba`,
                `• ${params.prefix}laporanstok — Produk stok menipis & valuasi`,
                `• ${params.prefix}stok update [SKU] [jumlah]`,
                `• ${params.prefix}orderstatus [kode] [CONFIRMED|PROCESSING|READY|SHIPPED|COMPLETED|CANCELLED]`,
              ].join('\n')
            : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (name === 'stoppromo') {
      const updated = this.engine.setCustomerMarketingOptIn(store.id, senderDigits, false);
      return {
        text: updated
          ? `✅ Nomor Anda telah berhenti berlangganan pesan promo dari ${store.name}.`
          : `✅ Preferensi penolakan pesan promo dicatat untuk ${store.name}.`,
      };
    }

    if (name === 'mulaipromo') {
      const updated = this.engine.setCustomerMarketingOptIn(store.id, senderDigits, true);
      return {
        text: updated
          ? `✅ Nomor Anda aktif menerima info promo & penawaran resmi dari ${store.name}.`
          : `Nomor Anda belum terdaftar sebagai pelanggan ${store.name}.`,
      };
    }

    if (name === 'kategori') {
      if (snap.categories.length === 0) {
        return { text: `${store.name}: belum ada kategori produk.` };
      }
      const counts = new Map<string, number>();
      for (const p of snap.products) {
        if (p.status !== 'DRAFT') {
          counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
        }
      }
      return {
        text: [
          `*KATEGORI ${store.name.toUpperCase()}*`,
          ...snap.categories.map((c) => `• ${c.name} (${counts.get(c.name) ?? 0} produk)`),
          `\nKetik \`${params.prefix}katalog <nama_kategori>\` untuk memfilter produk.`,
        ].join('\n'),
      };
    }

    if (name === 'katalog' || name === 'produk') {
      if (!args || name === 'katalog') {
        let active = snap.products.filter((p) => p.status !== 'DRAFT');
        if (args) {
          const q = args.toLowerCase();
          const filtered = active.filter(
            (p) =>
              p.category.toLowerCase().includes(q) ||
              p.name.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q)
          );
          if (filtered.length > 0) active = filtered;
        }
        if (active.length === 0) {
          return { text: `${store.name}: belum ada produk aktif di katalog saat ini.` };
        }
        return {
          text: [
            `*KATALOG ${store.name.toUpperCase()}*`,
            store.openHours ? `Buka: ${store.openHours}` : '',
            ...active.slice(0, 20).map(
              (p, i) =>
                `${i + 1}. *${p.name}* (${p.sku})\n   Harga: ${formatRupiah(p.price)}${
                  p.wholesalePrice > 0 ? ` · Grosir ≥${p.wholesaleMinQty}: ${formatRupiah(p.wholesalePrice)}` : ''
                } · Stok: ${p.stock} ${p.unit} (${p.status})`
            ),
            '',
            `Ketik \`${params.prefix}produk [SKU]\` untuk detail atau \`${params.prefix}keranjang tambah [SKU] x1\`.`,
          ]
            .filter(Boolean)
            .join('\n'),
        };
      }

      const prod = this.engine.findProductByQuery(args, store.id);
      if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
        return { text: `Produk "${args}" tidak ditemukan di katalog ${store.name}.` };
      }

      const variantsLine =
        prod.variants.length > 0
          ? `Varian: ${prod.variants
              .map((v) => `${v.name} (${formatRupiah(prod.price + (v.priceDelta ?? 0))})`)
              .join(', ')}`
          : '';
      const wholesaleLine =
        prod.wholesalePrice > 0
          ? `Harga Grosir (min ${prod.wholesaleMinQty} ${prod.unit}): ${formatRupiah(prod.wholesalePrice)}`
          : '';
      const text = [
        `*${prod.name}*`,
        `SKU: ${prod.sku} · Kategori: ${prod.category}`,
        `Harga: ${formatRupiah(prod.price)} / ${prod.unit}`,
        wholesaleLine,
        `Stok: ${prod.stock} ${prod.unit} · Status: ${prod.status}`,
        variantsLine,
        prod.description ? `\n${prod.description}` : '',
        `\nTambah ke keranjang: \`${params.prefix}keranjang tambah ${prod.sku} x1\``,
        `Pesan cepat: \`${params.prefix}pesanan buat ${prod.sku} x1\``,
      ]
        .filter(Boolean)
        .join('\n');

      const media = prod.imageFileName ? this.engine.getMediaFile(prod.imageFileName) : null;
      return media
        ? { text, imageAbsPath: media.absPath, imageMimeType: media.mimeType }
        : { text };
    }

    if (name === 'harga') {
      if (!args) return { text: `Gunakan: ${params.prefix}harga <nama atau SKU produk>` };
      const prod = this.engine.findProductByQuery(args, store.id);
      if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
        return { text: `Produk "${args}" tidak ditemukan.` };
      }
      const variantLines = prod.variants.map(
        (v) => `  - ${v.name}: ${formatRupiah(prod.price + (v.priceDelta ?? 0))}`
      );
      return {
        text: [
          `Harga *${prod.name}* (${prod.sku}): ${formatRupiah(prod.price)} / ${prod.unit}`,
          prod.wholesalePrice > 0
            ? `Harga Grosir (min ${prod.wholesaleMinQty}): ${formatRupiah(prod.wholesalePrice)}`
            : '',
          ...(variantLines.length > 0 ? ['Daftar Varian:', ...variantLines] : []),
          `Stok tersedia: ${prod.stock} ${prod.unit}`,
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (name === 'keranjang' || name === 'cart') {
      if (!store.settings.whatsappNotifications.enableInteractiveCartBot) {
        return { text: `Keranjang interaktif sedang dinonaktifkan di ${store.name}. Gunakan \`${params.prefix}pesanan buat\`.` };
      }
      const cart = this.getOrCreateCart(store.id, senderDigits);
      const tokens = args.split(/\s+/).filter(Boolean);
      const sub = (tokens[0] || '').toLowerCase();

      if (sub === 'kosongkan' || sub === 'clear' || sub === 'hapussemua') {
        this.clearCart(store.id, senderDigits);
        return { text: `🗑️ Keranjang belanja Anda di ${store.name} telah dikosongkan.` };
      }

      if (sub === 'promo' || sub === 'kode') {
        const code = (tokens[1] || '').toUpperCase();
        if (!code) return { text: `Format: ${params.prefix}keranjang promo <KODE_PROMO>` };
        cart.promoCode = code;
        cart.updatedAtMs = Date.now();
        if (cart.items.length === 0) {
          return { text: `🎟️ Kode promo *${code}* dipasang. Tambahkan produk dengan \`${params.prefix}keranjang tambah <SKU> x1\`.` };
        }
      }

      if (sub === 'hapus' || sub === 'remove' || sub === 'del') {
        const q = tokens.slice(1).join(' ').toLowerCase();
        if (!q) return { text: `Format: ${params.prefix}keranjang hapus <SKU>` };
        cart.items = cart.items.filter((it) => it.sku.toLowerCase() !== q && !it.name.toLowerCase().includes(q));
        cart.updatedAtMs = Date.now();
        return { text: `✅ Item "${q}" dihapus dari keranjang.` };
      }

      if (sub === 'tambah' || sub === 'add') {
        const skuOrName = tokens[1];
        if (!skuOrName) return { text: `Format: ${params.prefix}keranjang tambah <SKU> x<qty> [varian]` };
        const qtyToken = tokens[2] || 'x1';
        const qtyRaw = qtyToken.toLowerCase().startsWith('x') ? Number(qtyToken.slice(1)) : Number(qtyToken);
        const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.floor(qtyRaw) : 1;
        const variantName = tokens.slice(3).join(' ').trim() || undefined;
        const prod = this.engine.findProductByQuery(skuOrName, store.id);
        if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
          return { text: `Produk "${skuOrName}" tidak ditemukan.` };
        }
        const existing = cart.items.find(
          (it) => it.productId === prod.id && (it.variantName || '') === (variantName || '')
        );
        if (existing) {
          existing.qty += qty;
        } else {
          cart.items.push({ productId: prod.id, sku: prod.sku, name: prod.name, variantName, qty });
        }
        cart.updatedAtMs = Date.now();
      }

      if (cart.items.length === 0) {
        return {
          text: [
            `🛒 Keranjang Anda di *${store.name}* masih kosong.`,
            `Tambah produk: \`${params.prefix}keranjang tambah <SKU> x1\``,
            `Lihat katalog: \`${params.prefix}katalog\``,
          ].join('\n'),
        };
      }

      try {
        const calc = this.engine.calculateCart({
          storeId: store.id,
          items: cart.items.map((it) => ({
            productIdOrSku: it.productId,
            variantName: it.variantName,
            qty: it.qty,
          })),
          promoCode: cart.promoCode,
        });
        return {
          text: [
            `🛒 *KERANJANG ${store.name.toUpperCase()}*`,
            ...calc.items.map(
              (l, i) =>
                `${i + 1}. *${l.name}* (${l.sku})${l.variantName ? ` [${l.variantName}]` : ''}\n   ${l.qty} x ${formatRupiah(l.effectiveUnitPrice)} = ${formatRupiah(l.lineTotal)}`
            ),
            `------------------------------`,
            `Subtotal: ${formatRupiah(calc.subtotal)}`,
            calc.discountAmount > 0 ? `Diskon${calc.appliedPromoCode ? ` (${calc.appliedPromoCode})` : ''}: -${formatRupiah(calc.discountAmount)}` : '',
            calc.taxAmount > 0 ? `Pajak: ${formatRupiah(calc.taxAmount)}` : '',
            calc.shippingCost > 0 ? `Ongkir: ${formatRupiah(calc.shippingCost)}` : '',
            `Total: *${formatRupiah(calc.totalAmount)}*`,
            calc.stockIssues.length > 0
              ? `\n⚠️ Perhatian stok: ${calc.stockIssues.map((s) => `${s.name} sisa ${s.available}`).join(', ')}`
              : '',
            `\nKetik \`${params.prefix}checkout\` untuk konfirmasi pesanan, atau \`${params.prefix}keranjang kosongkan\`.`,
          ]
            .filter(Boolean)
            .join('\n'),
        };
      } catch (err) {
        return { text: `⚠️ ${err instanceof Error ? err.message : 'Gagal menghitung keranjang.'}` };
      }
    }

    if (name === 'checkout') {
      const cart = this.getOrCreateCart(store.id, senderDigits);
      if (cart.items.length === 0) {
        return {
          text: `Keranjang Anda kosong. Gunakan \`${params.prefix}keranjang tambah <SKU> x1\` atau \`${params.prefix}pesanan buat <SKU> x1\`.`,
        };
      }
      const phone = senderDigits || store.phoneNumber || '628000000000';
      try {
        const created = this.engine.createOrder(
          {
            storeId: store.id,
            channel: 'WHATSAPP',
            customerName: params.senderName || 'Pelanggan WA',
            customerPhone: phone,
            botId: params.botId,
            items: cart.items.map((it) => ({
              productIdOrSku: it.productId,
              variantName: it.variantName,
              qty: it.qty,
            })),
            promoCode: cart.promoCode,
            note: args || undefined,
          },
          params.senderName || phone,
          isAdmin ? 'ADMIN' : 'CASHIER'
        );
        this.clearCart(store.id, senderDigits);
        const ord = created.order;
        return {
          text: [
            `✅ *CHECKOUT BERHASIL — ${store.name}*`,
            `Kode Order: *${ord.orderCode}*`,
            ...ord.items.map((it) => `• ${it.name} x${it.qty} = ${formatRupiah(it.lineTotal)}`),
            ord.discountAmount > 0 ? `Diskon: -${formatRupiah(ord.discountAmount)}` : '',
            `Total Tagihan: *${formatRupiah(ord.totalAmount)}*`,
            `Status: ${ord.orderStatus} · Bayar: ${ord.paymentStatus}`,
            `\nLakukan pembayaran via \`${params.prefix}qris ${ord.totalAmount} ${ord.orderCode}\`.`,
          ]
            .filter(Boolean)
            .join('\n'),
        };
      } catch (err) {
        return { text: `❌ Checkout gagal: ${err instanceof Error ? err.message : 'Error'}` };
      }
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
        const updated = this.engine.adjustProductStock(query, qty, store.id, `wa:${senderDigits}`);
        return {
          text: `Stok *${updated.name}* (${updated.sku}) berhasil diubah menjadi *${updated.stock} ${updated.unit}* (${updated.status}).`,
        };
      }

      if (!args) {
        const active = snap.products.filter((p) => p.status !== 'DRAFT');
        if (active.length === 0) return { text: 'Belum ada produk terdaftar.' };
        return {
          text: [
            `*RINGKASAN STOK ${store.name.toUpperCase()}*`,
            ...active.slice(0, 25).map((p) => `• ${p.sku} · ${p.name}: *${p.stock} ${p.unit}* (${p.status})`),
          ].join('\n'),
        };
      }

      const prod = this.engine.findProductByQuery(args, store.id);
      if (!prod) return { text: `Produk "${args}" tidak ditemukan.` };
      return {
        text: `Stok *${prod.name}* (${prod.sku}): *${prod.stock} ${prod.unit}* (Status: ${prod.status}).`,
      };
    }

    if (name === 'pesanan') {
      const tokens = args.split(/\s+/).filter(Boolean);
      const sub = (tokens[0] || '').toLowerCase();

      if (sub === 'buat' || sub === 'order') {
        const skuOrName = tokens[1];
        if (!skuOrName) return { text: `Format: ${params.prefix}pesanan buat <SKU|nama> x<jumlah>` };
        const maybeQty = tokens[2]?.toLowerCase().startsWith('x')
          ? Number(tokens[2].slice(1))
          : Number(tokens[2] || 1);
        const qty = Number.isFinite(maybeQty) && maybeQty > 0 ? Math.floor(maybeQty) : 1;
        const prod = this.engine.findProductByQuery(skuOrName, store.id);
        if (!prod || (prod.status === 'DRAFT' && !isAdmin)) {
          return { text: `Produk "${skuOrName}" tidak ditemukan.` };
        }
        const phone = senderDigits || store.phoneNumber || '628000000000';
        const { order } = this.engine.createOrder(
          {
            storeId: store.id,
            channel: 'WHATSAPP',
            customerName: params.senderName || 'Pelanggan WA',
            customerPhone: phone,
            botId: params.botId,
            items: [{ productIdOrSku: prod.id, qty }],
          },
          params.senderName || phone,
          isAdmin ? 'ADMIN' : 'CASHIER'
        );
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
        const nextStatus = tokens[2].toUpperCase() as StoreOrderStatus | BusinessOrderWorkflowStatus;
        const updated = this.engine.updateOrderStatus(code, { storeId: store.id, orderStatus: nextStatus }, `wa:${senderDigits}`, 'ADMIN');
        return { text: `Status pesanan *${updated.orderCode}* diperbarui menjadi *${updated.orderStatus}*.` };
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
        const updated = this.engine.updateOrderStatus(code, { storeId: store.id, paymentStatus: payStatus }, `wa:${senderDigits}`, 'ADMIN');
        return { text: `Pembayaran pesanan *${updated.orderCode}* diperbarui menjadi *${updated.paymentStatus}*.` };
      }

      if (tokens.length === 1) {
        const code = tokens[0].toUpperCase();
        const found = snap.orders.find((o) => o.orderCode.toUpperCase() === code || o.id.toUpperCase() === code);
        if (!found) return { text: `Pesanan "${tokens[0]}" tidak ditemukan.` };
        if (!isAdmin && found.customerPhone !== senderDigits) {
          return { text: 'Akses ditolak: Anda hanya dapat melihat detail pesanan milik nomor Anda sendiri.' };
        }
        return {
          text: [
            `📦 *DETAIL PESANAN ${found.orderCode}*`,
            `Pelanggan: ${found.customerName}`,
            `Total: ${formatRupiah(found.totalAmount)}`,
            `Status Pesanan: ${found.orderStatus}`,
            `Pembayaran: ${found.paymentStatus} (${formatRupiah(found.paidAmount)})`,
            'Item:',
            ...found.items.map((it) => `• ${it.name} (${it.sku}) x${it.qty} = ${formatRupiah(it.lineTotal)}`),
          ].join('\n'),
        };
      }

      const visibleOrders = isAdmin
        ? snap.orders
        : snap.orders.filter((o) => o.customerPhone === senderDigits);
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

    // --- Owner / Admin Business Commands ---
    if (name === 'bisnis' || name === 'omzet' || name === 'laporanstok' || name === 'orderstatus') {
      if (!isAdmin) {
        return { text: '⛔ Akses ditolak: perintah laporan dan manajemen bisnis hanya untuk Owner/Admin toko.' };
      }

      if (name === 'orderstatus') {
        const tokens = args.split(/\s+/).filter(Boolean);
        if (tokens.length < 2) {
          return { text: `Format: ${params.prefix}orderstatus <KODE_ORDER> <CONFIRMED|PROCESSING|READY|SHIPPED|COMPLETED|CANCELLED>` };
        }
        try {
          const updated = this.engine.updateOrderStatus(
            tokens[0],
            { storeId: store.id, orderStatus: tokens[1].toUpperCase() as BusinessOrderWorkflowStatus },
            `wa:${senderDigits}`,
            'OWNER'
          );
          return { text: `✅ Order *${updated.orderCode}* diperbarui ke *${updated.orderStatus}*.` };
        } catch (err) {
          return { text: `❌ ${err instanceof Error ? err.message : 'Gagal memperbarui status order.'}` };
        }
      }

      if (name === 'laporanstok') {
        const val = this.engine.getInventoryValuation(store.id);
        return {
          text: [
            `📦 *LAPORAN STOK — ${store.name}*`,
            `Total SKU: ${val.skuCount} · Total Unit: ${val.totalUnits}`,
            `Valuasi Modal (HPP): ${formatRupiah(val.valuationAtCost)}`,
            `Potensi Nilai Jual: ${formatRupiah(val.valuationAtRetail)}`,
            val.lowStockProducts.length > 0
              ? `\n⚠️ *Stok Menipis (${val.lowStockProducts.length}):*\n` +
                val.lowStockProducts
                  .slice(0, 12)
                  .map((p) => `• ${p.sku} ${p.name}: *${p.stock} ${p.unit}* (min ${p.lowStockThreshold})`)
                  .join('\n')
              : '\n✅ Semua stok produk aman di atas batas minimum.',
          ].join('\n'),
        };
      }

      const periodArg = args.toLowerCase();
      const period =
        periodArg === 'harian' || periodArg === 'daily'
          ? 'DAILY'
          : periodArg === 'mingguan' || periodArg === 'weekly'
          ? 'WEEKLY'
          : 'MONTHLY';
      const report = this.engine.generateFinancialReport({ storeId: store.id, period }, 'OWNER');
      return {
        text: [
          `📊 *RINGKASAN BISNIS — ${store.name} (${period})*`,
          `Jumlah Order: *${report.orderCount}* (Selesai: ${report.completedOrderCount}, Batal: ${report.cancelledOrderCount})`,
          `Pendapatan Bersih: *${formatRupiah(report.netRevenue)}*`,
          `HPP (COGS): ${formatRupiah(report.cogsTotal)}`,
          `Laba Kotor: *${formatRupiah(report.grossProfit)}* (${report.grossMarginPercent}%)`,
          `Biaya Operasional: ${formatRupiah(report.operationalExpensesTotal)}`,
          `Laba Bersih: ${report.netProfit !== null ? `*${formatRupiah(report.netProfit)}*` : '_Data HPP belum lengkap di semua item_'}`,
          `Stok Menipis: ${report.lowStockCount} produk`,
          report.topProducts.length > 0
            ? `\n*Produk Terlaris:*\n` +
              report.topProducts
                .slice(0, 5)
                .map((p, idx) => `${idx + 1}. ${p.name} (${p.qty}x · ${formatRupiah(p.revenue)})`)
                .join('\n')
            : '',
        ]
          .filter(Boolean)
          .join('\n'),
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
    if (msg.key.id && this.isDuplicateEvent(msg.key.id)) {
      return false;
    }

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
        const imageBuf = fs.readFileSync(result.imageAbsPath);
        const sent = await withScopedBaileysTempWorkspace(
          { feature: 'store-media-upload', botId },
          async () =>
            await sock.sendMessage(
              remoteJid,
              {
                image: imageBuf,
                mimetype: result.imageMimeType || 'image/jpeg',
                caption: result.text,
              },
              { quoted: msg }
            )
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
