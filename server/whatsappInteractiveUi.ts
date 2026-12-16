import crypto from 'node:crypto';
import {
  extractMessageContent,
  generateWAMessageFromContent,
  getContentType,
  prepareWAMessageMedia,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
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
  deliveryMode: 'NATIVE_INTERACTIVE' | 'CAPTURED_IMAGE_FALLBACK' | 'TEXT_FALLBACK';
  numberedOptionsCount: number;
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
  const unwrapped = extractMessageContent(rawMessage) ?? rawMessage;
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
          displayText?: unknown;
        };
        const selectedId = String(
          parsed.id ?? parsed.selectedId ?? parsed.selectedRowId ?? ''
        ).trim();
        const displayText = String(parsed.displayText ?? bodyText ?? selectedId).trim();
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
  private readonly fallbackMenuSessions = new Map<
    string,
    { expiresAtMs: number; optionsByIndex: Map<string, string> }
  >();

  constructor(options?: {
    assetConfigManager?: AssetConfigManager;
    rememberSentId?: (id: string | undefined | null) => void;
  }) {
    this.assetConfigManager = options?.assetConfigManager;
    this.rememberSentId = options?.rememberSentId;
  }

  private buildSessionKey(botId: string, remoteJid: string): string {
    return `${botId || 'default'}::${remoteJid}`;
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
      if (btn.id.trim()) {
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
    if (!session) return null;
    if (session.expiresAtMs < Date.now()) {
      this.fallbackMenuSessions.delete(key);
      return null;
    }
    return session.optionsByIndex.get(clean) ?? null;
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
      lines.push('┃');
      lines.push('┃ *Aksi Cepat:*');
      for (const btn of payload.buttons) {
        lines.push(`┃   ${counter}. *${btn.displayText.trim()}* → \`${btn.id.trim()}\``);
        counter += 1;
      }
    }

    lines.push('┃');
    lines.push(`┃ ${payload.footer?.trim() || CUYARA_ASSISTANT_FOOTER}`);
    lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
    return lines.join('\n');
  }

  private async trySendNativeInteractive(
    sock: WASocket,
    remoteJid: string,
    payload: InteractiveCardPayload,
    mediaBuf?: { buffer: Buffer; mimeType: string } | null
  ): Promise<string | null> {
    if (typeof sock.relayMessage !== 'function') {
      return null;
    }
    const buttons: Array<{ name: string; buttonParamsJson: string }> = [];
    if (Array.isArray(payload.sections) && payload.sections.length > 0) {
      buttons.push({
        name: 'single_select',
        buttonParamsJson: JSON.stringify({
          title: payload.buttonLabel || 'Pilih Menu',
          sections: payload.sections.map((s) => ({
            title: s.title,
            rows: s.rows.map((r) => ({
              id: r.id,
              title: r.title,
              description: r.description || '',
            })),
          })),
        }),
      });
    }
    for (const btn of (payload.buttons ?? []).slice(0, 3)) {
      buttons.push({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
          display_text: btn.displayText,
          id: btn.id,
        }),
      });
    }
    if (buttons.length === 0) return null;

    let preparedHeaderMedia: Record<string, unknown> | undefined;
    if (mediaBuf && typeof sock.waUploadToServer === 'function') {
      try {
        const prepared = await prepareWAMessageMedia(
          { image: mediaBuf.buffer, mimetype: mediaBuf.mimeType },
          { upload: sock.waUploadToServer }
        );
        if (prepared.imageMessage) {
          preparedHeaderMedia = {
            imageMessage: prepared.imageMessage,
            hasMediaAttachment: true,
          };
        }
      } catch {
        preparedHeaderMedia = undefined;
      }
    }

    const msgContent: proto.IMessage = {
      viewOnceMessage: {
        message: {
          messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
          },
          interactiveMessage: {
            header: {
              title: payload.title,
              subtitle: payload.subtitle || '',
              ...(preparedHeaderMedia ?? { hasMediaAttachment: false }),
            },
            body: {
              text: payload.bodyText,
            },
            footer: {
              text: payload.footer || CUYARA_ASSISTANT_FOOTER,
            },
            nativeFlowMessage: {
              buttons,
            },
          },
        },
      },
    };

    const userJid = sock.user?.id || `${crypto.randomUUID()}@s.whatsapp.net`;
    const waMsg = generateWAMessageFromContent(remoteJid, msgContent, {
      userJid,
    });
    const messageId = waMsg.key?.id ?? crypto.randomUUID();
    await sock.relayMessage(remoteJid, waMsg.message!, {
      messageId,
    });
    this.rememberSentId?.(messageId);
    return messageId;
  }

  async sendInteractiveOrFallback(
    sock: WASocket,
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    options?: { quoted?: WAMessage }
  ): Promise<InteractiveSendOutcome> {
    const numberedOptionsCount = this.recordNumberedMenuSession(botId, remoteJid, payload);
    const media = payload.assetKey
      ? await this.assetConfigManager?.resolveMediaBuffer(payload.assetKey).catch(() => null)
      : null;

    if (payload.preferNativeInteractive) {
      try {
        const nativeId = await this.trySendNativeInteractive(sock, remoteJid, payload, media);
        if (nativeId) {
          return {
            sentMessageId: nativeId,
            deliveryMode: 'NATIVE_INTERACTIVE',
            numberedOptionsCount,
          };
        }
      } catch {
        // Auto-fallback to clean captioned image / numbered text menu below
      }
    }

    const fallbackText = this.formatFallbackCardText(payload);

    if (media?.buffer && media.buffer.length > 0) {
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
        this.rememberSentId?.(sentId);
        return {
          sentMessageId: sentId,
          deliveryMode: 'CAPTURED_IMAGE_FALLBACK',
          numberedOptionsCount,
        };
      } catch {
        // Fallback smoothly to plain text card below
      }
    }

    const sent = await sock.sendMessage(
      remoteJid,
      { text: fallbackText },
      options?.quoted ? { quoted: options.quoted } : undefined
    );
    const sentId = sent?.key?.id ?? null;
    this.rememberSentId?.(sentId);
    return {
      sentMessageId: sentId,
      deliveryMode: 'TEXT_FALLBACK',
      numberedOptionsCount,
    };
  }
}
