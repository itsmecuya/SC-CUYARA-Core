import crypto from 'node:crypto';
import {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  type BinaryNode,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';

export class InteractiveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InteractiveValidationError';
  }
}

export interface NativeFlowSelectRow {
  id: string;
  title: string;
  description?: string;
  header?: string;
}

export interface NativeFlowSelectSection {
  title: string;
  rows: NativeFlowSelectRow[];
}

export type NativeFlowButtonInput =
  | {
      type: 'quick_reply';
      displayText: string;
      id: string;
    }
  | {
      type: 'single_select';
      title: string;
      sections: NativeFlowSelectSection[];
    }
  | {
      type: 'cta_url';
      displayText: string;
      url: string;
      merchantUrl?: string;
    }
  | {
      type: 'cta_copy';
      displayText: string;
      copyCode: string;
      id?: string;
    }
  | {
      type: 'cta_call';
      displayText: string;
      phoneNumber: string;
    };

export interface NativeFlowButtonProto {
  name: string;
  buttonParamsJson: string;
}

export interface NativeFlowMessageInput {
  title?: string;
  subtitle?: string;
  bodyText: string;
  footer?: string;
  buttons: NativeFlowButtonInput[];
  headerMedia?: {
    imageMessage?: proto.Message.IImageMessage;
    videoMessage?: proto.Message.IVideoMessage;
    documentMessage?: proto.Message.IDocumentMessage;
  };
  mentions?: string[];
  messageParamsJson?: string;
}

export interface SendNativeInteractiveOptions {
  quoted?: WAMessage;
  mediaBuf?: { buffer: Buffer; mimeType: string } | null;
  botId?: string;
  includeBotNode?: boolean;
  relayTimeoutMs?: number;
  mediaUploadTimeoutMs?: number;
}

const DEFAULT_MEDIA_UPLOAD_TIMEOUT_MS = 4500;
const DEFAULT_RELAY_TIMEOUT_MS = 6000;

async function withTimeoutGuard<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  const safeMs =
    typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.max(50, Math.floor(timeoutMs))
      : DEFAULT_RELAY_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} melewati batas waktu ${safeMs}ms.`);
          err.name = 'TimeoutError';
          reject(err);
        }, safeMs);
        if (typeof (timer as { unref?: () => void }).unref === 'function') {
          (timer as { unref: () => void }).unref();
        }
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function isGroupOrBroadcastJid(jid: string): boolean {
  const clean = String(jid ?? '').trim().toLowerCase();
  return clean.endsWith('@g.us') || clean.endsWith('@broadcast') || clean.endsWith('@newsletter');
}

/**
 * Membangun additionalNodes WhatsApp Web/Baileys 7.0.2 untuk interactive native_flow.
 * - Private 1:1 (@s.whatsapp.net / @lid): biz + interactive(native_flow,v=1) + opsional bot(biz_bot=1)
 * - Group (@g.us) / Broadcast: biz + interactive(native_flow,v=1) TANPA node bot agar tetap kompatibel.
 */
export function buildInteractiveNodes(
  remoteJid: string,
  options?: { includeBotNode?: boolean }
): BinaryNode[] {
  const nodes: BinaryNode[] = [
    {
      tag: 'biz',
      attrs: {},
      content: [
        {
          tag: 'interactive',
          attrs: { type: 'native_flow', v: '1' },
          content: [
            {
              tag: 'native_flow',
              attrs: { name: 'mixed', v: '9' },
              content: [],
            },
          ],
        },
      ],
    },
  ];

  if (!isGroupOrBroadcastJid(remoteJid) && options?.includeBotNode !== false) {
    nodes.push({
      tag: 'bot',
      attrs: { biz_bot: '1' },
    });
  }

  return nodes;
}

export function convertNativeFlowButton(button: NativeFlowButtonInput): NativeFlowButtonProto {
  if (!button || typeof button !== 'object') {
    throw new InteractiveValidationError('Definisi tombol interaktif tidak valid.');
  }

  switch (button.type) {
    case 'quick_reply': {
      const displayText = String(button.displayText ?? '').trim();
      const id = String(button.id ?? '').trim();
      if (!displayText || !id) {
        throw new InteractiveValidationError('Tombol quick_reply membutuhkan displayText dan id.');
      }
      return {
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          id,
        }),
      };
    }

    case 'single_select': {
      const title = String(button.title ?? '').trim() || 'Pilih Menu';
      if (!Array.isArray(button.sections) || button.sections.length === 0) {
        throw new InteractiveValidationError('Tombol single_select membutuhkan minimal 1 section.');
      }
      const sections = button.sections.map((section) => {
        if (!section || !Array.isArray(section.rows) || section.rows.length === 0) {
          throw new InteractiveValidationError('Setiap section single_select wajib memiliki minimal 1 row.');
        }
        return {
          title: String(section.title ?? '').trim() || 'Menu',
          rows: section.rows.map((row) => {
            const rowId = String(row.id ?? '').trim();
            const rowTitle = String(row.title ?? '').trim();
            if (!rowId || !rowTitle) {
              throw new InteractiveValidationError('Setiap row single_select membutuhkan id dan title.');
            }
            return {
              id: rowId,
              title: rowTitle,
              description: String(row.description ?? ''),
              ...(row.header ? { header: String(row.header) } : {}),
            };
          }),
        };
      });
      return {
        name: 'single_select',
        buttonParamsJson: JSON.stringify({
          title,
          sections,
        }),
      };
    }

    case 'cta_url': {
      const displayText = String(button.displayText ?? '').trim();
      const rawUrl = String(button.url ?? '').trim();
      if (!displayText || !rawUrl) {
        throw new InteractiveValidationError('Tombol cta_url membutuhkan displayText dan url.');
      }
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        throw new InteractiveValidationError(`URL cta_url tidak valid: ${rawUrl}`);
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new InteractiveValidationError('URL cta_url wajib menggunakan skema http/https.');
      }
      return {
        name: 'cta_url',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          url: parsed.toString(),
          merchant_url: button.merchantUrl ? String(button.merchantUrl).trim() : parsed.toString(),
        }),
      };
    }

    case 'cta_copy': {
      const displayText = String(button.displayText ?? '').trim();
      const copyCode = String(button.copyCode ?? '').trim();
      if (!displayText || !copyCode) {
        throw new InteractiveValidationError('Tombol cta_copy membutuhkan displayText dan copyCode.');
      }
      return {
        name: 'cta_copy',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          id: button.id ? String(button.id).trim() : copyCode,
          copy_code: copyCode,
        }),
      };
    }

    case 'cta_call': {
      const displayText = String(button.displayText ?? '').trim();
      const phoneDigits = String(button.phoneNumber ?? '').replace(/[^\d+]/g, '');
      if (!displayText || phoneDigits.length < 6) {
        throw new InteractiveValidationError('Tombol cta_call membutuhkan displayText dan nomor telepon valid.');
      }
      return {
        name: 'cta_call',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          phone_number: phoneDigits,
        }),
      };
    }
  }
}

export function buildNativeInteractiveMessageContent(
  input: NativeFlowMessageInput
): proto.IMessage {
  const bodyText = String(input.bodyText ?? '').trim();
  if (!bodyText) {
    throw new InteractiveValidationError('bodyText pesan interaktif tidak boleh kosong.');
  }
  if (!Array.isArray(input.buttons) || input.buttons.length === 0) {
    throw new InteractiveValidationError('Pesan interaktif membutuhkan minimal 1 tombol.');
  }
  if (input.buttons.length > 10) {
    throw new InteractiveValidationError('Jumlah tombol native_flow maksimal 10 tombol per kartu.');
  }

  const seenActionIds = new Set<string>();
  for (const btn of input.buttons) {
    if (btn.type === 'quick_reply') {
      const id = String(btn.id ?? '').trim();
      if (seenActionIds.has(id)) {
        throw new InteractiveValidationError(`ID tombol duplikat pada kartu interaktif: ${id}`);
      }
      seenActionIds.add(id);
    } else if (btn.type === 'single_select') {
      for (const sec of btn.sections ?? []) {
        for (const row of sec.rows ?? []) {
          const rowId = String(row.id ?? '').trim();
          if (seenActionIds.has(rowId)) {
            throw new InteractiveValidationError(`ID row duplikat pada kartu interaktif: ${rowId}`);
          }
          seenActionIds.add(rowId);
        }
      }
    }
  }

  const nativeButtons = input.buttons.map((b) => convertNativeFlowButton(b));
  const hasMediaAttachment = Boolean(
    input.headerMedia?.imageMessage ||
      input.headerMedia?.videoMessage ||
      input.headerMedia?.documentMessage
  );

  const interactiveMessage: proto.Message.IInteractiveMessage = {
    header: {
      title: String(input.title ?? '').trim(),
      subtitle: String(input.subtitle ?? '').trim(),
      hasMediaAttachment,
      ...(input.headerMedia?.imageMessage
        ? { imageMessage: input.headerMedia.imageMessage }
        : {}),
      ...(input.headerMedia?.videoMessage
        ? { videoMessage: input.headerMedia.videoMessage }
        : {}),
      ...(input.headerMedia?.documentMessage
        ? { documentMessage: input.headerMedia.documentMessage }
        : {}),
    },
    body: {
      text: bodyText,
    },
    footer: {
      text: String(input.footer ?? '').trim(),
    },
    nativeFlowMessage: {
      buttons: nativeButtons,
      messageParamsJson: input.messageParamsJson ?? '',
    },
    ...(Array.isArray(input.mentions) && input.mentions.length > 0
      ? { contextInfo: { mentionedJid: input.mentions } }
      : {}),
  };

  return {
    viewOnceMessage: {
      message: {
        messageContextInfo: {
          deviceListMetadata: {},
          deviceListMetadataVersion: 2,
        },
        interactiveMessage,
      },
    },
  };
}

export async function sendNativeInteractiveMessage(
  sock: WASocket,
  remoteJid: string,
  input: NativeFlowMessageInput,
  options?: SendNativeInteractiveOptions
): Promise<{ messageId: string; additionalNodes: BinaryNode[]; buttonNames: string[] }> {
  const cleanJid = String(remoteJid ?? '').trim();
  if (!cleanJid) {
    throw new InteractiveValidationError('Target remoteJid tidak boleh kosong.');
  }
  if (typeof sock?.relayMessage !== 'function') {
    throw new Error('Socket Baileys tidak mendukung relayMessage untuk native interactive UI.');
  }

  let headerMedia = input.headerMedia;
  if (!headerMedia && options?.mediaBuf && typeof sock.waUploadToServer === 'function') {
    try {
      const mediaTimeoutMs = options.mediaUploadTimeoutMs ?? DEFAULT_MEDIA_UPLOAD_TIMEOUT_MS;
      const prepared = await withTimeoutGuard(
        withScopedBaileysTempWorkspace(
          { feature: 'interactive-header-media', botId: options.botId },
          async () =>
            await prepareWAMessageMedia(
              {
                image: options.mediaBuf!.buffer,
                mimetype: options.mediaBuf!.mimeType || 'image/jpeg',
              },
              {
                upload: sock.waUploadToServer,
                mediaUploadTimeoutMs: mediaTimeoutMs,
              }
            )
        ),
        mediaTimeoutMs,
        'Unggah header media interaktif'
      );
      if (prepared.imageMessage) {
        headerMedia = { imageMessage: prepared.imageMessage };
      }
    } catch {
      headerMedia = undefined;
    }
  }

  const msgContent = buildNativeInteractiveMessageContent({
    ...input,
    headerMedia,
  });
  const buttonNames =
    msgContent.viewOnceMessage?.message?.interactiveMessage?.nativeFlowMessage?.buttons
      ?.map((b) => String(b.name ?? '').trim())
      .filter(Boolean) ?? [];

  const userJid = sock.user?.id || `${crypto.randomUUID()}@s.whatsapp.net`;
  const waMsg = generateWAMessageFromContent(cleanJid, msgContent, {
    userJid,
    ...(options?.quoted ? { quoted: options.quoted } : {}),
  });
  const messageId = waMsg.key?.id ?? crypto.randomUUID();
  const additionalNodes = buildInteractiveNodes(cleanJid, {
    includeBotNode: options?.includeBotNode,
  });

  await withTimeoutGuard(
    sock.relayMessage(cleanJid, waMsg.message!, {
      messageId,
      additionalNodes,
    }),
    options?.relayTimeoutMs ?? DEFAULT_RELAY_TIMEOUT_MS,
    'Relay pesan interaktif WhatsApp'
  );

  return {
    messageId,
    additionalNodes,
    buttonNames,
  };
}
