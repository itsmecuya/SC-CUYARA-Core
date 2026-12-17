import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';

export const CUYARA_ASSISTANT_FOOTER = '✨ CUYARA CORE — @ITSME.CUYA';
export const CUYARA_BUILD_VERSION = '1.0.0';
export const PERMANENT_DEVELOPER_WHATSAPP = '628172300004';

export type NotificationTone = 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFORMATION';

const TONE_BADGE: Record<NotificationTone, string> = {
  SUCCESS: '🟢 SUCCESS',
  WARNING: '🟡 WARNING',
  ERROR: '🔴 ERROR',
  INFORMATION: '🔵 INFORMATION',
};

export interface BrandedNoticeInput {
  tone: NotificationTone;
  title: string;
  subtitle?: string;
  fields?: Array<{ label: string; value: string }>;
  bodyLines?: string[];
  footer?: string;
}

export function formatBrandedWhatsAppNotice(input: BrandedNoticeInput): string {
  const badge = TONE_BADGE[input.tone] ?? TONE_BADGE.INFORMATION;
  const cleanTitle = input.title.trim() || 'CUYARA CORE';
  const lines: string[] = [
    `╭━━━〔 🤖 ${cleanTitle} 〕━━━╮`,
    `┃ Status     : *${badge}*`,
  ];

  if (input.subtitle && input.subtitle.trim()) {
    lines.push(`┃ Info       : ${input.subtitle.trim()}`);
  }

  if (Array.isArray(input.fields) && input.fields.length > 0) {
    lines.push('┃');
    for (const item of input.fields) {
      const lbl = item.label.trim();
      const val = item.value.trim();
      if (!lbl || !val) continue;
      lines.push(`┃ • ${lbl}: ${val}`);
    }
  }

  if (Array.isArray(input.bodyLines) && input.bodyLines.length > 0) {
    lines.push('┃');
    for (const line of input.bodyLines) {
      lines.push(`┃ ${line}`);
    }
  }

  lines.push('┃');
  lines.push(`┃ ${input.footer?.trim() || CUYARA_ASSISTANT_FOOTER}`);
  lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
  return lines.join('\n');
}

export interface ActivationNotificationTemplateParams {
  installationId: string;
  botNumberLabel: string;
  version?: string;
  timestampMs: number;
  eventLabel?: string;
  offlineDurationLabel?: string | null;
  isReconnect?: boolean;
  locationPermissionGranted: boolean;
  locationOptInEnabled: boolean;
  locationLabel?: string | null;
  locationCoordinates?: string | null;
}

export function formatConnectionActivationTemplate(
  params: ActivationNotificationTemplateParams
): string {
  const versionLabel = params.version?.trim() || CUYARA_BUILD_VERSION;
  const timeWib = `${formatIndonesianDateTimeWithZone(params.timestampMs)} WIB`
    .replace(/\s*WIB\s*WIB$/i, ' WIB');
  const statusBot = params.isReconnect ? 'PULIH / RECONNECT' : 'AKTIF';

  const lines: string[] = [
    '╭━━━〔 🤖 CUYARA CORE ASSISTANT 〕━━━╮',
    `┃ Status Bot     : *${statusBot}*`,
    `┃ Installation ID: \`${params.installationId}\``,
    `┃ Nomor Bot      : ${params.botNumberLabel}`,
    `┃ Versi Build    : v${versionLabel}`,
    `┃ Waktu Aktif    : ${timeWib}`,
  ];

  if (params.eventLabel && params.eventLabel.trim()) {
    lines.push(`┃ Jenis Event    : ${params.eventLabel.trim()}`);
  }
  if (params.isReconnect && params.offlineDurationLabel && params.offlineDurationLabel !== 'Tidak tercatat') {
    lines.push(`┃ Offline Selama : ${params.offlineDurationLabel}`);
  }

  lines.push('┃');
  lines.push('┃ *Lokasi Perangkat*');
  if (params.locationOptInEnabled && params.locationPermissionGranted) {
    const cleanLabel = params.locationLabel?.trim();
    const cleanCoords = params.locationCoordinates?.trim();
    lines.push(`┃ • Kota/Provinsi: ${cleanLabel || 'Terdeteksi saat aktivasi'}`);
    if (cleanCoords) {
      lines.push(`┃ • Koordinat    : \`${cleanCoords}\``);
    } else {
      lines.push('┃ • Koordinat    : Tidak tersedia saat event ini');
    }
  } else {
    lines.push('┃ • Status Izin  : Lokasi tidak diizinkan (opt-in nonaktif)');
  }

  lines.push('┃');
  lines.push(`┃ ${CUYARA_ASSISTANT_FOOTER}`);
  lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
  return lines.join('\n');
}
