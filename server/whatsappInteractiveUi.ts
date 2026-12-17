import {
  extractMessageContent,
  getContentType,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import {
  sendNativeInteractiveMessage,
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
}

export interface InteractiveSendOutcome {
  sentMessageId: string | null;
  confirmedSent: boolean;
  deliveryMode: 'NATIVE_INTERACTIVE' | 'CAPTURED_IMAGE_FALLBACK' | 'TEXT_FALLBACK';
  numberedOptionsCount: number;
  nativePayloadBuilt?: boolean;
  nativeRelayed?: boolean;
  realClientRenderVerified?: boolean;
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
    options?: { quoted?: WAMessage; relayTimeoutMs?: number; mediaUploadTimeoutMs?: number }
  ): Promise<string | null> {
    if (typeof sock.relayMessage !== 'function') {
      return null;
    }
    const buttons = this.convertCardButtons(payload);
    if (buttons.length === 0) return null;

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
        relayTimeoutMs: options?.relayTimeoutMs,
        mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
      }
    );
    this.rememberSentId?.(messageId);
    return messageId;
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
    }
  ): Promise<InteractiveSendOutcome> {
    const media = payload.assetKey
      ? await this.assetConfigManager
          ?.resolveMediaBuffer(payload.assetKey, {
            timeoutMs: options?.mediaTimeoutMs ?? 1200,
          })
          .catch((err) => {
            const reason = sanitizeLogText(err instanceof Error ? err.message : 'Asset load error');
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

    let nativeAttempted = false;
    let fallbackReason: string | undefined;

    if (payload.preferNativeInteractive === true) {
      if (typeof sock.relayMessage !== 'function') {
        fallbackReason = 'relayMessage_unavailable';
      } else {
        nativeAttempted = true;
        try {
          const nativeId = await this.trySendNativeInteractive(
            sock,
            botId,
            remoteJid,
            payload,
            hasValidMedia ? media : null,
            {
              quoted: options?.quoted,
              relayTimeoutMs: options?.relayTimeoutMs,
              mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
            }
          );
          if (nativeId) {
            const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
            return {
              sentMessageId: nativeId,
              confirmedSent: true,
              deliveryMode: 'NATIVE_INTERACTIVE',
              numberedOptionsCount,
              nativePayloadBuilt: true,
              nativeRelayed: true,
              realClientRenderVerified: false,
            };
          }
          fallbackReason = 'native_buttons_empty';
        } catch (nativeErr) {
          const reason = sanitizeLogText(
            nativeErr instanceof Error ? nativeErr.message : 'Native interactive gagal'
          );
          fallbackReason = reason || 'native_relay_error';
          this.logger?.push(
            'WARN',
            'COMMAND',
            `Native interactive UI gagal (${reason}); beralih ke fallback gambar bernomor.`
          );
        }
      }
    }

    const fallbackText = this.formatFallbackCardText(payload);

    if (hasValidMedia && media) {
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
          this.rememberSentId?.(sentId);
          const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
          return {
            sentMessageId: sentId,
            confirmedSent: true,
            deliveryMode: 'CAPTURED_IMAGE_FALLBACK',
            numberedOptionsCount,
            nativePayloadBuilt: false,
            nativeRelayed: false,
            realClientRenderVerified: false,
            ...(nativeAttempted || fallbackReason ? { fallbackReason } : {}),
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
    this.rememberSentId?.(sentId);
    const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
    return {
      sentMessageId: sentId,
      confirmedSent: true,
      deliveryMode: 'TEXT_FALLBACK',
      numberedOptionsCount,
      nativePayloadBuilt: false,
      nativeRelayed: false,
      realClientRenderVerified: false,
      ...(nativeAttempted || fallbackReason ? { fallbackReason } : {}),
    };
  }
}
