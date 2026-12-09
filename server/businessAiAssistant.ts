import { generateGeminiContextualText } from './geminiClient.ts';
import { sanitizeLogText } from './logger.ts';
import { BusinessStoreEngine, formatRupiah } from './businessStoreEngine.ts';
import type { BusinessAiQueryResponse, BusinessRole } from './businessTypes.ts';

export class BusinessAiAssistant {
  private readonly engine: BusinessStoreEngine;

  constructor(engine: BusinessStoreEngine) {
    this.engine = engine;
  }

  async queryBusinessAssistant(params: {
    storeId?: string;
    question: string;
    role: BusinessRole;
    useGemini?: boolean;
  }): Promise<BusinessAiQueryResponse> {
    this.engine.requirePermission(params.role, 'ai:query');
    const storeId = params.storeId || this.engine.getActiveStore().id;
    const snap = this.engine.getCenterSnapshot(storeId);
    const store = this.engine.getStoreById(storeId);
    const canReadFinance = this.engine.checkPermission(params.role, 'finance:read');
    const reportMonthly = canReadFinance
      ? this.engine.generateFinancialReport({ storeId, period: 'MONTHLY' }, params.role)
      : null;
    const reportWeekly = canReadFinance
      ? this.engine.generateFinancialReport({ storeId, period: 'WEEKLY' }, params.role)
      : null;
    const valuation = this.engine.getInventoryValuation(storeId);

    const question = sanitizeLogText(String(params.question ?? '').trim());
    if (!question) {
      throw new Error('Pertanyaan AI Business Assistant tidak boleh kosong.');
    }

    const qLower = question.toLowerCase();
    const citations: Array<{ label: string; value: string }> = [];
    const suggestedActions: BusinessAiQueryResponse['suggestedActions'] = [];
    const warnings: string[] = [];

    if (!canReadFinance) {
      warnings.push(
        `Peran ${params.role} tidak memiliki izin finance:read; data laba rugi dan HPP disembunyikan.`
      );
    }

    // Build strictly verified local citations & suggested drafts
    citations.push({ label: 'Toko Aktif', value: `${store.name} (${store.code})` });
    citations.push({ label: 'Total Produk', value: `${snap.products.length} SKU` });
    citations.push({
      label: 'Stok Menipis',
      value: `${valuation.lowStockProducts.length} produk`,
    });

    if (reportMonthly && reportWeekly) {
      citations.push({
        label: 'Omzet 30 Hari',
        value: `${formatRupiah(reportMonthly.netRevenue)} (${reportMonthly.orderCount} order)`,
      });
      citations.push({
        label: 'Laba Kotor 7 Hari',
        value: formatRupiah(reportWeekly.grossProfit),
      });
    }

    for (const p of valuation.lowStockProducts.slice(0, 3)) {
      suggestedActions.push({
        id: `restock_${p.id}`,
        kind: 'RESTOCK_DRAFT',
        title: `Saran Restock: ${p.name} (${p.sku})`,
        description: `Stok tersisa ${p.stock} ${p.unit} (batas ${p.lowStockThreshold}). Disarankan tambah minimal ${Math.max(10, p.lowStockThreshold * 3 - p.stock)} ${p.unit}.`,
        payload: {
          storeId: store.id,
          productIdOrSku: p.sku,
          qty: Math.max(10, p.lowStockThreshold * 3 - p.stock),
          reason: 'Rekomendasi reorder AI Business Assistant',
        },
        requiresApproval: true,
        approved: false,
      });
    }

    // Find low-selling products for promotion suggestion
    const soldCounts = new Map<string, number>();
    for (const o of snap.orders) {
      if (o.orderStatus === 'CANCELLED') continue;
      for (const it of o.items) {
        soldCounts.set(it.productId, (soldCounts.get(it.productId) ?? 0) + it.qty);
      }
    }
    const slowProducts = snap.products
      .filter((p) => p.status === 'ACTIVE' && p.stock > 0 && (soldCounts.get(p.id) ?? 0) === 0)
      .slice(0, 2);
    if (slowProducts.length > 0) {
      const targetProd = slowProducts[0];
      suggestedActions.push({
        id: `promo_${targetProd.id}`,
        kind: 'PROMOTION_DRAFT',
        title: `Draft Promo Produk Slow-Moving: ${targetProd.name}`,
        description: `Produk ${targetProd.sku} memiliki stok ${targetProd.stock} ${targetProd.unit} namun belum terjual di periode aktif. Draft diskon 10% siap direview.`,
        payload: {
          storeId: store.id,
          code: `HEMAT${targetProd.sku.replace(/[^A-Z0-9]/g, '').slice(0, 6)}`,
          name: `Promo ${targetProd.name}`,
          type: 'PERCENT',
          value: 10,
          minPurchase: targetProd.price,
        },
        requiresApproval: true,
        approved: false,
      });
    }

    const optInCount = snap.customers.filter((c) => c.marketingOptIn).length;
    if (optInCount > 0) {
      suggestedActions.push({
        id: `camp_${store.id}`,
        kind: 'CAMPAIGN_DRAFT',
        title: `Draft Campaign WhatsApp (${optInCount} Pelanggan Opt-In)`,
        description: `Campaign penawaran khusus hanya menargetkan pelanggan yang menyetujui pesan promo.`,
        payload: {
          storeId: store.id,
          title: `Penawaran Spesial ${store.name}`,
          messageTemplate: `Halo kak! Ada stok terbaru & penawaran spesial di ${store.name}. Balas #katalog untuk melihat produk.`,
          targetSegment: 'ALL',
        },
        requiresApproval: true,
        approved: false,
      });
    }

    // Build deterministic, truthful local answer from actual store records
    const buildDeterministicAnswer = (): string => {
      if (qLower.includes('laku') || qLower.includes('laris') || qLower.includes('top')) {
        if (!reportMonthly || reportMonthly.topProducts.length === 0) {
          return `Belum ada transaksi penjualan aktif di ${store.name} pada periode 30 hari terakhir.`;
        }
        return [
          `Produk terlaris di ${store.name} (30 hari terakhir):`,
          ...reportMonthly.topProducts
            .slice(0, 5)
            .map((p, i) => `${i + 1}. ${p.name} (${p.sku}) — terjual ${p.qty} unit, omzet ${formatRupiah(p.revenue)}`),
        ].join('\n');
      }

      if (qLower.includes('stok') || qLower.includes('habis') || qLower.includes('reorder')) {
        if (valuation.lowStockProducts.length === 0) {
          return `Seluruh ${valuation.skuCount} SKU di ${store.name} berada di atas batas minimum stok.`;
        }
        return [
          `Terdapat ${valuation.lowStockProducts.length} produk dengan stok menipis di ${store.name}:`,
          ...valuation.lowStockProducts.slice(0, 8).map(
            (p) => `• ${p.name} (${p.sku}): tersisa ${p.stock} ${p.unit} (batas ${p.lowStockThreshold})`
          ),
        ].join('\n');
      }

      if (qLower.includes('laba') || qLower.includes('profit') || qLower.includes('omzet') || qLower.includes('keuangan')) {
        if (!canReadFinance || !reportWeekly || !reportMonthly) {
          return `Akses data keuangan dibatasi untuk peran ${params.role}. Hubungi Owner/Admin toko.`;
        }
        return [
          `Ringkasan Keuangan ${store.name}:`,
          `• 7 hari terakhir: Omzet ${formatRupiah(reportWeekly.netRevenue)}, HPP ${formatRupiah(reportWeekly.cogsTotal)}, Laba Kotor ${formatRupiah(reportWeekly.grossProfit)} (${reportWeekly.grossMarginPercent}%).`,
          `• 30 hari terakhir: Omzet ${formatRupiah(reportMonthly.netRevenue)}, Biaya Operasional ${formatRupiah(reportMonthly.operationalExpensesTotal)}, Laba Bersih ${
            reportMonthly.netProfit !== null
              ? formatRupiah(reportMonthly.netProfit)
              : 'belum dapat dihitung penuh karena sebagian item belum memiliki harga modal (HPP)'
          }.`,
        ].join('\n');
      }

      if (qLower.includes('banding') || qLower.includes('toko') || qLower.includes('cabang')) {
        if (!canReadFinance) {
          return `Perbandingan performa finansial antar toko membutuhkan izin finance:read.`;
        }
        const multi = this.engine.generateFinancialReport({ storeId: 'ALL', period: 'MONTHLY' }, params.role);
        return [
          `Perbandingan performa ${multi.byStore.length} toko (30 hari):`,
          ...multi.byStore.map(
            (s) => `• ${s.storeName}: ${s.orders} order · Omzet ${formatRupiah(s.revenue)} · Laba Kotor ${formatRupiah(s.grossProfit)}`
          ),
        ].join('\n');
      }

      return [
        `Ringkasan Data Aktual ${store.name}:`,
        `• Produk aktif: ${snap.products.filter((p) => p.status === 'ACTIVE').length}/${snap.products.length} SKU (stok menipis: ${valuation.lowStockProducts.length})`,
        `• Pelanggan CRM: ${snap.customers.length} kontak (${optInCount} opt-in promo)`,
        reportMonthly
          ? `• Penjualan 30 hari: ${reportMonthly.orderCount} order · Omzet ${formatRupiah(reportMonthly.netRevenue)} · Laba Kotor ${formatRupiah(reportMonthly.grossProfit)}`
          : '• Data finansial disembunyikan sesuai izin peran Anda.',
      ].join('\n');
    };

    const deterministic = buildDeterministicAnswer();

    if (params.useGemini === false) {
      return {
        answer: deterministic,
        usedGemini: false,
        citations,
        suggestedActions,
        warnings,
      };
    }

    // Attempt Gemini enrichment with strictly redacted business facts (zero credentials/secrets)
    try {
      const contextPayload = {
        store: { name: store.name, code: store.code, openHours: store.openHours },
        inventory: {
          skuCount: valuation.skuCount,
          totalUnits: valuation.totalUnits,
          lowStock: valuation.lowStockProducts.slice(0, 10).map((p) => ({
            sku: p.sku,
            name: p.name,
            stock: p.stock,
            threshold: p.lowStockThreshold,
          })),
        },
        customers: {
          total: snap.customers.length,
          optInPromo: optInCount,
        },
        ...(canReadFinance && reportMonthly && reportWeekly
          ? {
              financeWeekly: {
                orders: reportWeekly.orderCount,
                revenue: reportWeekly.netRevenue,
                cogs: reportWeekly.cogsTotal,
                grossProfit: reportWeekly.grossProfit,
              },
              financeMonthly: {
                orders: reportMonthly.orderCount,
                revenue: reportMonthly.netRevenue,
                cogs: reportMonthly.cogsTotal,
                grossProfit: reportMonthly.grossProfit,
                expenses: reportMonthly.operationalExpensesTotal,
                netProfit: reportMonthly.netProfit,
                topProducts: reportMonthly.topProducts.slice(0, 5),
              },
            }
          : { financeRestricted: true }),
      };

      const text = await generateGeminiContextualText({
        systemInstruction:
          'Anda adalah AI Business Assistant untuk CUYARA Core. Jawab dalam Bahasa Indonesia secara ringkas dan akurat HANYA menggunakan angka pada JSON fakta bisnis yang diberikan. DILARANG mengarang angka atau mengakses data di luar konteks.',
        contents: `Pertanyaan user: ${question}\n\nFakta Bisnis Aktual (JSON):\n${JSON.stringify(contextPayload)}`,
      });

      return {
        answer: text.trim() || deterministic,
        usedGemini: true,
        citations,
        suggestedActions,
        warnings,
      };
    } catch {
      return {
        answer: deterministic,
        usedGemini: false,
        citations,
        suggestedActions,
        warnings,
      };
    }
  }
}
