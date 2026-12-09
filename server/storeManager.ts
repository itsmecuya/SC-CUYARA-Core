import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import {
  BusinessStoreEngine,
  detectImageExtensionFromBuffer,
  formatRupiah,
} from './businessStoreEngine.ts';
import { BusinessPrinterEngine } from './businessPrinterEngine.ts';
import { BusinessWhatsappHandler } from './businessWhatsappHandler.ts';
import { BusinessAiAssistant } from './businessAiAssistant.ts';
import type { StructuredBotLogger } from './logger.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  StoreOrder,
  StoreOrderStatus,
  StorePaymentStatus,
  StoreProduct,
  StoreProductStatus,
  StoreProductVariant,
  StoreProfile,
  StoreSnapshot,
} from './types.ts';

export { detectImageExtensionFromBuffer, formatRupiah };

/**
 * Backward-compatible StoreManager facade backed by the unified BusinessStoreEngine,
 * BusinessPrinterEngine, BusinessWhatsappHandler, and BusinessAiAssistant.
 * Preserves all existing /api/bot/store* endpoints, tests, and WhatsApp commands
 * while enabling full All-in-One Business Center persistence and telemetry.
 */
export class StoreManager {
  private readonly engine: BusinessStoreEngine;
  private readonly printerEngine: BusinessPrinterEngine;
  private readonly whatsappHandler: BusinessWhatsappHandler;
  private readonly aiAssistant: BusinessAiAssistant;

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    options?: { telemetryBus?: CoreTelemetryBus }
  ) {
    this.engine = new BusinessStoreEngine(storageRootDir, logger, options);
    this.printerEngine = new BusinessPrinterEngine(this.engine, logger, options?.telemetryBus);
    this.whatsappHandler = new BusinessWhatsappHandler(this.engine, logger);
    this.aiAssistant = new BusinessAiAssistant(this.engine);
  }

  getEngine(): BusinessStoreEngine {
    return this.engine;
  }

  getPrinterEngine(): BusinessPrinterEngine {
    return this.printerEngine;
  }

  getWhatsappHandler(): BusinessWhatsappHandler {
    return this.whatsappHandler;
  }

  getAiAssistant(): BusinessAiAssistant {
    return this.aiAssistant;
  }

  getSnapshot(): StoreSnapshot {
    return this.engine.getLegacyStoreSnapshot();
  }

  isBotAllowed(botId: string): boolean {
    return this.engine.isBotAllowed(botId);
  }

  isStoreAdmin(isOwner: boolean, senderDigits: string): boolean {
    return this.engine.isStoreAdmin(isOwner, senderDigits);
  }

  updateProfile(patch: Partial<StoreProfile>): StoreSnapshot {
    const active = this.engine.getActiveStore();
    this.engine.updateStore(active.id, {
      name: patch.storeName,
      tagline: patch.tagline,
      description: patch.description,
      phoneNumber: patch.phoneNumber,
      address: patch.address,
      openHours: patch.openHours,
      assignedBotMode: patch.assignedBotMode,
      assignedBotId: patch.assignedBotId,
      adminPhones: patch.adminPhones,
      enabled: patch.enabled,
    });
    return this.getSnapshot();
  }

  getMediaFile(fileName: string): { absPath: string; mimeType: string; fileName: string } | null {
    return this.engine.getMediaFile(fileName);
  }

  uploadProfileLogo(imageBase64: string): StoreSnapshot {
    this.engine.uploadProfileLogo(imageBase64);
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
    this.engine.upsertProduct({
      id: input.id,
      sku: input.sku,
      name: input.name,
      category: input.category,
      price: input.price,
      stock: input.stock,
      status: input.status,
      description: input.description,
      variants: input.variants,
      imageBase64: input.imageBase64,
      removeImage: input.removeImage,
    });
    return this.getSnapshot();
  }

  deleteProduct(id: string): StoreSnapshot {
    this.engine.deleteProduct(id);
    return this.getSnapshot();
  }

  findProductByQuery(query: string): StoreProduct | null {
    const p = this.engine.findProductByQuery(query);
    if (!p) return null;
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      status: p.status,
      description: p.description,
      variants: p.variants.map((v) => ({ name: v.name, priceDelta: v.priceDelta, stock: v.stock })),
      imageFileName: p.imageFileName,
      updatedAtMs: p.updatedAtMs,
    };
  }

  adjustProductStock(queryOrId: string, newStock: number): StoreProduct {
    const p = this.engine.adjustProductStock(queryOrId, newStock);
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      status: p.status,
      description: p.description,
      variants: p.variants.map((v) => ({ name: v.name, priceDelta: v.priceDelta, stock: v.stock })),
      imageFileName: p.imageFileName,
      updatedAtMs: p.updatedAtMs,
    };
  }

  createOrder(input: {
    customerName: string;
    customerPhone: string;
    botId?: string;
    items: Array<{ productIdOrSku: string; variantName?: string; qty: number }>;
    note?: string;
  }): { order: StoreOrder; snapshot: StoreSnapshot } {
    const res = this.engine.createOrder({
      channel: 'ONLINE',
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      botId: input.botId,
      items: input.items,
      note: input.note,
    });
    const snap = this.getSnapshot();
    const mappedOrder =
      snap.orders.find((o) => o.id === res.order.id) ?? {
        id: res.order.id,
        orderCode: res.order.orderCode,
        customerName: res.order.customerName,
        customerPhone: res.order.customerPhone,
        botId: res.order.botId,
        items: res.order.items.map((i) => ({
          productId: i.productId,
          sku: i.sku,
          name: i.name,
          variantName: i.variantName,
          qty: i.qty,
          unitPrice: i.unitPrice,
        })),
        totalAmount: res.order.totalAmount,
        orderStatus: res.order.legacyOrderStatus,
        paymentStatus: res.order.legacyPaymentStatus,
        paymentRef: res.order.paymentRef,
        note: res.order.note,
        history: res.order.history.map((h) => ({
          atMs: h.atMs,
          note: h.note,
          orderStatus: h.legacyOrderStatus ?? 'NEW',
          paymentStatus: res.order.legacyPaymentStatus,
        })),
        createdAtMs: res.order.createdAtMs,
        updatedAtMs: res.order.updatedAtMs,
      };
    return { order: mappedOrder, snapshot: snap };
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
    this.engine.updateOrderStatus(idOrCode, {
      orderStatus: patch.orderStatus,
      paymentStatus: patch.paymentStatus,
      paymentRef: patch.paymentRef,
      note: patch.note,
      forceTransition: true,
    });
    return this.getSnapshot();
  }

  markOrderPaidByRef(orderCodeOrId: string, paymentRef: string): boolean {
    return this.engine.markOrderPaidByRef(orderCodeOrId, paymentRef);
  }

  deleteOrder(id: string): StoreSnapshot {
    this.engine.deleteOrder(id);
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
    return this.whatsappHandler.executeTextCommand(params);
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
    return this.whatsappHandler.handleWhatsAppStoreCommand(
      sock,
      msg,
      commandName,
      argsText,
      prefix,
      botId,
      senderDigits,
      isOwner,
      rememberSentId,
      onSent
    );
  }
}
