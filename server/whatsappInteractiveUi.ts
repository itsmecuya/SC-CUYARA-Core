import {
  extractMessageContent,
  getContentType,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import {
  InteractiveValidationError,
  sendNativeInteractiveMessage,
  validateNativeFlowButtonCombination,
  type NativeFlowButtonInput,
} from './buttonHelper.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import { CUYARA_ASSISTANT_FOOTER } from './messageFormatter.ts';
import type { AssetConfigKey, AssetConfigManager } from './assetConfigManager.ts';

export interface InteractiveMenuRow {
  id: string;
  title: string;
  description?: string;
}

export interface InteractiveMenuSection {
  title: string;
  rows: InteractiveMenuRow[];
}

export interface InteractiveButtonOption {
  id: string;
  displayText: string;
  type?: 'quick_reply' | 'cta_url' | 'cta_copy' | 'cta_call';
  url?: string;
  merchantUrl?: string;
  copyCode?: string;
  phoneNumber?: string;
}

export interface InteractiveCardPayload {
  title: string;
  subtitle?: string;
  bodyText: string;
  footer?: string;
  assetKey?: AssetConfigKey;
  sections?: InteractiveMenuSection[];
  buttons?: InteractiveButtonOption[];
  buttonLabel?: string;
  preferNativeInteractive?: boolean;
  preferTextOnly?: boolean;
}

export type InteractiveDeliveryStatus =
  | 'TEXT_FALLBACK_SENT'
  | 'IMAGE_FALLBACK_SENT'
  | 'NATIVE_RELAYED_UNVERIFIED_DELIVERY'
  | 'NATIVE_SERVER_ACKED_RENDER_UNVERIFIED'
  | 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
  | 'FAILED';

export interface InteractiveDeliveryAckResult {
  ackReceived: boolean;
  errorCode?: string;
  reason?: string;
}

export interface InteractiveSendOutcome {
  sentMessageId: string | null;
  confirmedSent: boolean;
  deliveryMode: 'NATIVE_INTERACTIVE' | 'CAPTURED_IMAGE_FALLBACK' | 'TEXT_FALLBACK';
  numberedOptionsCount: number;
  nativePayloadBuilt?: boolean;
  nativeRelayed?: boolean;
  realClientRenderVerified?: boolean;
  payload_built: boolean;
  relay_attempted: boolean;
  relay_completed: boolean;
  server_ack_received: boolean;
  delivery_status: InteractiveDeliveryStatus;
  real_client_render_verified: boolean;
  fallbackReason?: string;
}

export interface ExtractedInteractiveCallback {
  selectedId: string;
  displayText: string;
  sourceType:
    | 'buttonsResponseMessage'
    | 'listResponseMessage'
    | 'templateButtonReplyMessage'
    | 'interactiveResponseMessage';
}

const ACTIVE_FALLBACK_SESSION_TTL_MS = 5 * 60 * 1000;

export function extractInteractiveSelection(
  rawMessage: proto.IMessage | null | undefined
): ExtractedInteractiveCallback | null {
  if (!rawMessage) return null;
  let candidate: proto.IMessage | null | undefined = rawMessage;
  if (candidate.deviceSentMessage?.message) {
    candidate = candidate.deviceSentMessage.message;
  }
  const unwrapped = extractMessageContent(candidate) ?? candidate;
  const contentType = getContentType(unwrapped);

  if (contentType === 'buttonsResponseMessage' && unwrapped.buttonsResponseMessage) {
    const selectedId = (unwrapped.buttonsResponseMessage.selectedButtonId ?? '').trim();
    const displayText = (unwrapped.buttonsResponseMessage.selectedDisplayText ?? '').trim();
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        sourceType: 'buttonsResponseMessage',
      };
    }
  }

  if (contentType === 'listResponseMessage' && unwrapped.listResponseMessage) {
    const selectedId = (
      unwrapped.listResponseMessage.singleSelectReply?.selectedRowId ?? ''
    ).trim();
    const displayText = (unwrapped.listResponseMessage.title ?? '').trim();
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        sourceType: 'listResponseMessage',
      };
    }
  }

  if (contentType === 'templateButtonReplyMessage' && unwrapped.templateButtonReplyMessage) {
    const selectedId = (unwrapped.templateButtonReplyMessage.selectedId ?? '').trim();
    const displayText = (unwrapped.templateButtonReplyMessage.selectedDisplayText ?? '').trim();
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        sourceType: 'templateButtonReplyMessage',
      };
    }
  }

  const interactiveResp = unwrapped.interactiveResponseMessage;
  if (contentType === 'interactiveResponseMessage' && interactiveResp) {
    const bodyText = (interactiveResp.body?.text ?? '').trim();
    const paramsRaw = interactiveResp.nativeFlowResponseMessage?.paramsJson ?? '';
    if (paramsRaw) {
      try {
        const parsed = JSON.parse(paramsRaw) as {
          id?: unknown;
          selectedId?: unknown;
          selectedRowId?: unknown;
          selected_id?: unknown;
          selected_row_id?: unknown;
          selected_button_id?: unknown;
          displayText?: unknown;
          display_text?: unknown;
          title?: unknown;
        };
        const selectedId = String(
          parsed.id ??
            parsed.selectedId ??
            parsed.selectedRowId ??
            parsed.selected_id ??
            parsed.selected_row_id ??
            parsed.selected_button_id ??
            ''
        ).trim();
        const displayText = String(
          parsed.displayText ?? parsed.display_text ?? parsed.title ?? bodyText ?? selectedId
        ).trim();
        if (selectedId || displayText) {
          return {
            selectedId: selectedId || displayText,
            displayText: displayText || selectedId,
            sourceType: 'interactiveResponseMessage',
          };
        }
      } catch {
        // Fallback to raw body text below
      }
    }
    if (bodyText) {
      return {
        selectedId: bodyText,
        displayText: bodyText,
        sourceType: 'interactiveResponseMessage',
      };
    }
  }

  return null;
}

export class WhatsAppInteractiveUiManager {
  private readonly assetConfigManager?: AssetConfigManager;
  private readonly rememberSentId?: (id: string | undefined | null) => void;
  private readonly logger?: StructuredBotLogger;
  private readonly fallbackMenuSessions = new Map<
    string,
    { expiresAtMs: number; optionsByIndex: Map<string, string> }
  >();

  constructor(options?: {
    assetConfigManager?: AssetConfigManager;
    rememberSentId?: (id: string | undefined | null) => void;
    logger?: StructuredBotLogger;
  }) {
    this.assetConfigManager = options?.assetConfigManager;
    this.rememberSentId = options?.rememberSentId;
    this.logger = options?.logger;
  }

  private buildSessionKey(botId: string, remoteJid: string): string {
    return `${botId || 'default'}::${remoteJid}`;
  }

  clearNumberedMenuSession(botId: string, remoteJid: string): void {
    this.fallbackMenuSessions.delete(this.buildSessionKey(botId, remoteJid));
  }

  recordNumberedMenuSession(
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload
  ): number {
    const optionsByIndex = new Map<string, string>();
    let idx = 1;
    for (const sec of payload.sections ?? []) {
      for (const row of sec.rows) {
        if (row.id.trim()) {
          optionsByIndex.set(String(idx), row.id.trim());
          idx += 1;
        }
      }
    }
    for (const btn of payload.buttons ?? []) {
      const btnType = btn.type ?? 'quick_reply';
      if (btnType === 'quick_reply' && btn.id.trim()) {
        optionsByIndex.set(String(idx), btn.id.trim());
        idx += 1;
      }
    }
    if (optionsByIndex.size > 0) {
      const key = this.buildSessionKey(botId, remoteJid);
      this.fallbackMenuSessions.set(key, {
        expiresAtMs: Date.now() + ACTIVE_FALLBACK_SESSION_TTL_MS,
        optionsByIndex,
      });
      if (this.fallbackMenuSessions.size > 400) {
        const oldest = this.fallbackMenuSessions.keys().next().value;
        if (oldest) this.fallbackMenuSessions.delete(oldest);
      }
    }
    return optionsByIndex.size;
  }

  resolveNumberedReply(botId: string, remoteJid: string, rawText: string): string | null {
    const clean = rawText.trim();
    if (!/^\d{1,2}$/.test(clean)) return null;
    const key = this.buildSessionKey(botId, remoteJid);
    const session = this.fallbackMenuSessions.get(key);
    if (!session || session.optionsByIndex.size === 0) return null;
    if (session.expiresAtMs < Date.now()) {
      this.fallbackMenuSessions.delete(key);
      return null;
    }
    const matched = session.optionsByIndex.get(clean) ?? null;
    if (matched) {
      session.expiresAtMs = Date.now() + ACTIVE_FALLBACK_SESSION_TTL_MS;
    }
    return matched;
  }

  formatFallbackCardText(payload: InteractiveCardPayload): string {
    const lines: string[] = [
      `╭━━━〔 🤖 ${payload.title.trim()} 〕━━━╮`,
    ];
    if (payload.subtitle?.trim()) {
      lines.push(`┃ _${payload.subtitle.trim()}_`);
    }
    lines.push('┃');
    for (const line of payload.bodyText.split('\n')) {
      lines.push(line ? `┃ ${line}` : '┃');
    }

    let counter = 1;
    if (Array.isArray(payload.sections) && payload.sections.length > 0) {
      lines.push('┃');
      lines.push('┃ *Pilih Kategori / Aksi (balas angka atau ketik perintah):*');
      for (const sec of payload.sections) {
        if (sec.title.trim()) {
          lines.push(`┃ ▸ *${sec.title.trim()}*`);
        }
        for (const row of sec.rows) {
          const desc = row.description?.trim() ? ` — _${row.description.trim()}_` : '';
          lines.push(`┃   ${counter}. *${row.title.trim()}* (\`${row.id.trim()}\`)${desc}`);
          counter += 1;
        }
      }
    }

    if (Array.isArray(payload.buttons) && payload.buttons.length > 0) {
      const quickButtons = payload.buttons.filter((b) => (b.type ?? 'quick_reply') === 'quick_reply');
      const linkOrActionButtons = payload.buttons.filter(
        (b) => (b.type ?? 'quick_reply') !== 'quick_reply'
      );
      if (quickButtons.length > 0) {
        lines.push('┃');
        lines.push('┃ *Aksi Cepat:*');
        for (const btn of quickButtons) {
          lines.push(`┃   ${counter}. *${btn.displayText.trim()}* → \`${btn.id.trim()}\``);
          counter += 1;
        }
      }
      if (linkOrActionButtons.length > 0) {
        lines.push('┃');
        lines.push('┃ *Tautan / Referensi:*');
        for (const btn of linkOrActionButtons) {
          if (btn.type === 'cta_url' && btn.url) {
            lines.push(`┃   • *${btn.displayText.trim()}*: ${btn.url.trim()}`);
          } else if (btn.type === 'cta_copy' && btn.copyCode) {
            lines.push(`┃   • *${btn.displayText.trim()}*: \`${btn.copyCode.trim()}\``);
          } else if (btn.type === 'cta_call' && btn.phoneNumber) {
            lines.push(`┃   • *${btn.displayText.trim()}*: ${btn.phoneNumber.trim()}`);
          }
        }
      }
    }

    lines.push('┃');
    lines.push(`┃ ${payload.footer?.trim() || CUYARA_ASSISTANT_FOOTER}`);
    lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
    return lines.join('\n');
  }

  private convertCardButtons(payload: InteractiveCardPayload): NativeFlowButtonInput[] {
    const buttons: NativeFlowButtonInput[] = [];
    if (Array.isArray(payload.sections) && payload.sections.length > 0) {
      buttons.push({
        type: 'single_select',
        title: payload.buttonLabel || 'Pilih Menu',
        sections: payload.sections.map((s) => ({
          title: s.title,
          rows: s.rows.map((r) => ({
            id: r.id,
            title: r.title,
            description: r.description || '',
          })),
        })),
      });
    }
    for (const btn of (payload.buttons ?? []).slice(0, 3)) {
      const btnType = btn.type ?? 'quick_reply';
      if (btnType === 'cta_url' && btn.url) {
        buttons.push({
          type: 'cta_url',
          displayText: btn.displayText,
          url: btn.url,
          ...(btn.merchantUrl ? { merchantUrl: btn.merchantUrl } : {}),
        });
      } else if (btnType === 'cta_copy' && btn.copyCode) {
        buttons.push({
          type: 'cta_copy',
          displayText: btn.displayText,
          copyCode: btn.copyCode,
          id: btn.id,
        });
      } else if (btnType === 'cta_call' && btn.phoneNumber) {
        buttons.push({
          type: 'cta_call',
          displayText: btn.displayText,
          phoneNumber: btn.phoneNumber,
        });
      } else {
        buttons.push({
          type: 'quick_reply',
          displayText: btn.displayText,
          id: btn.id,
        });
      }
    }
    return buttons;
  }

  private async trySendNativeInteractive(
    sock: WASocket,
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    mediaBuf?: { buffer: Buffer; mimeType: string } | null,
    options?: {
      quoted?: WAMessage;
      relayTimeoutMs?: number;
      mediaUploadTimeoutMs?: number;
      strictNativeCompatibility?: boolean;
      includeBotNode?: boolean;
      wrapViewOnce?: boolean;
    }
  ): Promise<{
    messageId: string | null;
    payloadBuilt: boolean;
    relayAttempted: boolean;
    relayCompleted: boolean;
  }> {
    if (typeof sock.relayMessage !== 'function') {
      return { messageId: null, payloadBuilt: false, relayAttempted: false, relayCompleted: false };
    }
    const buttons = this.convertCardButtons(payload);
    if (buttons.length === 0) {
      return { messageId: null, payloadBuilt: false, relayAttempted: false, relayCompleted: false };
    }

    // Pre-validate button combination before attempting media upload / relayMessage
    validateNativeFlowButtonCombination(buttons, {
      strictCompatibility: options?.strictNativeCompatibility,
      hasMediaHeader: Boolean(mediaBuf),
    });

    const { messageId } = await sendNativeInteractiveMessage(
      sock,
      remoteJid,
      {
        title: payload.title,
        subtitle: payload.subtitle || '',
        bodyText: payload.bodyText,
        footer: payload.footer || CUYARA_ASSISTANT_FOOTER,
        buttons,
      },
      {
        quoted: options?.quoted,
        mediaBuf,
        botId,
        includeBotNode: options?.includeBotNode,
        wrapViewOnce: options?.wrapViewOnce,
        strictCompatibility: options?.strictNativeCompatibility,
        relayTimeoutMs: options?.relayTimeoutMs,
        mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
      }
    );
    this.rememberSentId?.(messageId);
    return {
      messageId,
      payloadBuilt: true,
      relayAttempted: true,
      relayCompleted: true,
    };
  }

  async sendInteractiveOrFallback(
    sock: WASocket,
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    options?: {
      quoted?: WAMessage;
      mediaTimeoutMs?: number;
      relayTimeoutMs?: number;
      mediaUploadTimeoutMs?: number;
      strictNativeCompatibility?: boolean;
      includeBotNode?: boolean;
      wrapViewOnce?: boolean;
      requireDeliveryProof?: boolean;
      deliveryAckTimeoutMs?: number;
      preferTextFallback?: boolean;
      verifyDeliveryAck?: (
        messageId: string,
        remoteJid: string,
        timeoutMs: number
      ) => Promise<InteractiveDeliveryAckResult>;
    }
  ): Promise<InteractiveSendOutcome> {
    const preferTextOnly = Boolean(payload.preferTextOnly || options?.preferTextFallback);
    const media =
      !preferTextOnly && payload.assetKey
        ? await this.assetConfigManager
            ?.resolveMediaBuffer(payload.assetKey, {
              timeoutMs: options?.mediaTimeoutMs ?? 1200,
            })
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'Asset load error'
              );
              this.logger?.push(
                'WARN',
                'COMMAND',
                `Gagal memuat aset menu (${payload.assetKey}): ${reason}`
              );
              return null;
            })
        : null;
    const hasValidMedia = Boolean(
      media?.buffer &&
        media.buffer.length > 0 &&
        (!media.mimeType || media.mimeType.startsWith('image/'))
    );

    let payloadBuilt = false;
    let relayAttempted = false;
    let relayCompleted = false;
    let serverAckReceived = false;
    let fallbackReason: string | undefined;

    if (payload.preferNativeInteractive === true) {
      if (typeof sock.relayMessage !== 'function') {
        fallbackReason = 'relayMessage_unavailable';
      } else {
        try {
          const nativeAttempt = await this.trySendNativeInteractive(
            sock,
            botId,
            remoteJid,
            payload,
            hasValidMedia ? media : null,
            {
              quoted: options?.quoted,
              relayTimeoutMs: options?.relayTimeoutMs,
              mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
              strictNativeCompatibility: options?.strictNativeCompatibility,
              includeBotNode: options?.includeBotNode,
              wrapViewOnce: options?.wrapViewOnce,
            }
          );
          payloadBuilt = nativeAttempt.payloadBuilt;
          relayAttempted = nativeAttempt.relayAttempted;
          relayCompleted = nativeAttempt.relayCompleted;

          if (nativeAttempt.messageId) {
            if (typeof options?.verifyDeliveryAck === 'function') {
              const ackRes: InteractiveDeliveryAckResult = await options
                .verifyDeliveryAck(
                  nativeAttempt.messageId,
                  remoteJid,
                  options.deliveryAckTimeoutMs ?? 1500
                )
                .catch(
                  (ackErr): InteractiveDeliveryAckResult => ({
                    ackReceived: false,
                    reason: ackErr instanceof Error ? ackErr.message : 'ack_probe_failed',
                  })
                );
              serverAckReceived = Boolean(ackRes.ackReceived);
              if (!serverAckReceived) {
                fallbackReason =
                  ackRes.reason ||
                  (ackRes.errorCode
                    ? `server_nack_${ackRes.errorCode}`
                    : 'relay_completed_without_server_ack');
              }
            }

            if (serverAckReceived) {
              const numberedOptionsCount = this.recordNumberedMenuSession(
                botId,
                remoteJid,
                payload
              );
              return {
                sentMessageId: nativeAttempt.messageId,
                confirmedSent: true,
                deliveryMode: 'NATIVE_INTERACTIVE',
                numberedOptionsCount,
                nativePayloadBuilt: true,
                nativeRelayed: true,
                realClientRenderVerified: false,
                payload_built: true,
                relay_attempted: true,
                relay_completed: true,
                server_ack_received: true,
                delivery_status: 'NATIVE_SERVER_ACKED_RENDER_UNVERIFIED',
                real_client_render_verified: false,
              };
            }

            if (!options?.requireDeliveryProof) {
              const numberedOptionsCount = this.recordNumberedMenuSession(
                botId,
                remoteJid,
                payload
              );
              // CRITICAL: relayMessage() resolving is NOT proof of server ACK, delivery, or client render.
              return {
                sentMessageId: nativeAttempt.messageId,
                confirmedSent: false,
                deliveryMode: 'NATIVE_INTERACTIVE',
                numberedOptionsCount,
                nativePayloadBuilt: true,
                nativeRelayed: true,
                realClientRenderVerified: false,
                payload_built: true,
                relay_attempted: true,
                relay_completed: true,
                server_ack_received: false,
                delivery_status: 'NATIVE_RELAYED_UNVERIFIED_DELIVERY',
                real_client_render_verified: false,
                ...(fallbackReason ? { fallbackReason } : {}),
              };
            }

            fallbackReason = fallbackReason || 'relay_completed_without_delivery_proof';
            this.logger?.push(
              'WARN',
              'COMMAND',
              `Native interactive relay selesai tanpa bukti ACK/delivery (${fallbackReason}); mengirim fallback teks 1x agar chat tidak kosong.`
            );
          } else {
            fallbackReason = 'native_buttons_empty';
          }
        } catch (nativeErr) {
          const isValidationErr = nativeErr instanceof InteractiveValidationError;
          payloadBuilt = !isValidationErr;
          relayAttempted = !isValidationErr;
          relayCompleted = false;
          const reason = sanitizeLogText(
            nativeErr instanceof Error ? nativeErr.message : 'Native interactive gagal'
          );
          fallbackReason = reason || 'native_relay_error';
          this.logger?.push(
            'WARN',
            'COMMAND',
            `Native interactive UI dilewati/gagal (${reason}); beralih ke fallback yang terlihat.`
          );
        }
      }
    }

    const fallbackText = this.formatFallbackCardText(payload);
    let fallbackExecuted = false;

    // If native relay already completed without delivery proof, immediately send guaranteed plain text fallback once.
    const shouldSkipImageFallback = preferTextOnly || (relayCompleted && !serverAckReceived);

    if (!fallbackExecuted && !shouldSkipImageFallback && hasValidMedia && media) {
      try {
        const sent = await sock.sendMessage(
          remoteJid,
          {
            image: media.buffer,
            caption: fallbackText,
            mimetype: media.mimeType || 'image/jpeg',
          },
          options?.quoted ? { quoted: options.quoted } : undefined
        );
        const sentId = sent?.key?.id ?? null;
        const confirmedSent = Boolean(sentId || (sent && typeof sent === 'object'));
        if (confirmedSent) {
          fallbackExecuted = true;
          this.rememberSentId?.(sentId);
          const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
          return {
            sentMessageId: sentId,
            confirmedSent: true,
            deliveryMode: 'CAPTURED_IMAGE_FALLBACK',
            numberedOptionsCount,
            nativePayloadBuilt: payloadBuilt,
            nativeRelayed: relayCompleted,
            realClientRenderVerified: false,
            payload_built: payloadBuilt,
            relay_attempted: relayAttempted,
            relay_completed: relayCompleted,
            server_ack_received: serverAckReceived,
            delivery_status:
              relayCompleted && !serverAckReceived
                ? 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
                : 'IMAGE_FALLBACK_SENT',
            real_client_render_verified: false,
            ...(relayAttempted || fallbackReason ? { fallbackReason } : {}),
          };
        }
        this.logger?.push(
          'WARN',
          'COMMAND',
          'Pengiriman banner menu mengembalikan respons kosong; mencoba fallback teks.'
        );
      } catch (imgErr) {
        const reason = sanitizeLogText(imgErr instanceof Error ? imgErr.message : 'Image send failed');
        this.logger?.push(
          'WARN',
          'COMMAND',
          `Pengiriman gambar menu (${payload.assetKey ?? 'banner'}) gagal (${reason}); beralih ke fallback teks.`
        );
      }
    }

    if (fallbackExecuted) {
      throw new Error('Duplicate fallback send prevented.');
    }

    let sent: Awaited<ReturnType<WASocket['sendMessage']>>;
    try {
      sent = await sock.sendMessage(
        remoteJid,
        { text: fallbackText },
        options?.quoted ? { quoted: options.quoted } : undefined
      );
    } catch (textErr) {
      this.clearNumberedMenuSession(botId, remoteJid);
      throw textErr;
    }
    const sentId = sent?.key?.id ?? null;
    const confirmedSent = Boolean(sentId || (sent && typeof sent === 'object'));
    if (!confirmedSent) {
      this.clearNumberedMenuSession(botId, remoteJid);
      throw new Error('WhatsApp socket tidak mengembalikan konfirmasi pengiriman pesan menu.');
    }
    fallbackExecuted = true;
    this.rememberSentId?.(sentId);
    const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
    return {
      sentMessageId: sentId,
      confirmedSent: true,
      deliveryMode: 'TEXT_FALLBACK',
      numberedOptionsCount,
      nativePayloadBuilt: payloadBuilt,
      nativeRelayed: relayCompleted,
      realClientRenderVerified: false,
      payload_built: payloadBuilt,
      relay_attempted: relayAttempted,
      relay_completed: relayCompleted,
      server_ack_received: serverAckReceived,
      delivery_status:
        relayCompleted && !serverAckReceived
          ? 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
          : 'TEXT_FALLBACK_SENT',
      real_client_render_verified: false,
      ...(relayAttempted || fallbackReason ? { fallbackReason } : {}),
    };
  }
}
