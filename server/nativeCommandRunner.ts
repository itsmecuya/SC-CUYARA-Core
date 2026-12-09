import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface AndroidHostMediaCapabilities {
  ffmpeg: boolean;
  ffprobe: boolean;
  androidBitmap: boolean;
  imagemagick?: boolean;
  libreoffice?: boolean;
  platform?: string;
  abi?: string;
  runtime?: string;
}

export interface AndroidNativeHostBridge {
  getEnvironmentInfoJson?: () => string;
  startFfmpegJob?: (argsJson: string) => string;
  startFfprobeJob?: (argsJson: string) => string;
  pollJobResult?: (jobId: string) => string;
  renderStickerTextPngJson?: (paramsJson: string) => string;
  renderAudioCardPngJson?: (paramsJson: string) => string;
  convertImageFormatJson?: (paramsJson: string) => string;
  compositeQrLogoJson?: (paramsJson: string) => string;
  notifyServerListening?: (port: number) => void;
  notifyServerError?: (message: string) => void;
}

interface HostJobStatus {
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  stdout?: string;
  stderr?: string;
  error?: string;
  returnCode?: number;
}

interface HostOpResult {
  ok: boolean;
  error?: string;
  outputPath?: string;
}

let cachedCaps: AndroidHostMediaCapabilities | null = null;

export function getAndroidHostBridge(): AndroidNativeHostBridge | null {
  const g = globalThis as unknown as { __cuyaraAndroidHost?: AndroidNativeHostBridge };
  if (g && g.__cuyaraAndroidHost && typeof g.__cuyaraAndroidHost === 'object') {
    return g.__cuyaraAndroidHost;
  }
  return null;
}

export function isAndroidEmbeddedRuntime(): boolean {
  return process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1' || Boolean(getAndroidHostBridge());
}

export function resetHostCapabilitiesCache(): void {
  cachedCaps = null;
}

export function getHostCapabilities(): AndroidHostMediaCapabilities | null {
  const host = getAndroidHostBridge();
  if (!host) return null;
  if (cachedCaps) return cachedCaps;
  if (typeof host.getEnvironmentInfoJson === 'function') {
    try {
      const raw = host.getEnvironmentInfoJson();
      const parsed = JSON.parse(raw || '{}') as Partial<AndroidHostMediaCapabilities>;
      cachedCaps = {
        ffmpeg: Boolean(parsed.ffmpeg),
        ffprobe: Boolean(parsed.ffprobe),
        androidBitmap: Boolean(parsed.androidBitmap),
        imagemagick: Boolean(parsed.imagemagick),
        libreoffice: Boolean(parsed.libreoffice),
        platform: typeof parsed.platform === 'string' ? parsed.platform : 'android',
        abi: typeof parsed.abi === 'string' ? parsed.abi : undefined,
        runtime: typeof parsed.runtime === 'string' ? parsed.runtime : 'javet-node-android',
      };
      return cachedCaps;
    } catch {
      // Fallback to method presence check below
    }
  }
  cachedCaps = {
    ffmpeg: typeof host.startFfmpegJob === 'function',
    ffprobe: typeof host.startFfprobeJob === 'function',
    androidBitmap: typeof host.renderStickerTextPngJson === 'function',
    imagemagick: false,
    libreoffice: false,
    platform: 'android',
    runtime: 'javet-node-android',
  };
  return cachedCaps;
}

export function isMediaBinaryAvailable(cmd: string): boolean {
  if (isAndroidEmbeddedRuntime()) {
    const caps = getHostCapabilities();
    if (!caps) return false;
    if (cmd === 'ffmpeg') return caps.ffmpeg;
    if (cmd === 'ffprobe') return caps.ffprobe;
    if (cmd === 'convert') return Boolean(caps.imagemagick);
    if (cmd === 'soffice') return Boolean(caps.libreoffice);
    return false;
  }
  try {
    execFileSync(cmd, ['-version'], { stdio: 'ignore', timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

export function hasAndroidBitmapBridge(): boolean {
  const host = getAndroidHostBridge();
  if (!host) return false;
  const caps = getHostCapabilities();
  return Boolean(caps?.androidBitmap && typeof host.renderStickerTextPngJson === 'function');
}

function parseHostOpResult(raw: string, actionLabel: string): HostOpResult {
  try {
    const parsed = JSON.parse(raw || '{}') as HostOpResult;
    if (!parsed.ok) {
      throw new Error(parsed.error || `${actionLabel} gagal di native Android Bitmap bridge.`);
    }
    return parsed;
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error(`${actionLabel} menghasilkan respons native tidak valid.`);
  }
}

export async function renderBratPngViaHost(
  text: string,
  outPngPath: string,
  variant: 'white' | 'green' = 'white'
): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.renderStickerTextPngJson !== 'function') {
    return false;
  }
  const raw = host.renderStickerTextPngJson(
    JSON.stringify({
      text,
      outPath: outPngPath,
      variant,
      size: 512,
    })
  );
  parseHostOpResult(raw, 'Render stiker Brat');
  return true;
}

export async function renderAudioCardPngViaHost(params: {
  title: string;
  badgeLabel: string;
  outPngPath: string;
  canvasSize?: number;
  transparent?: boolean;
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.renderAudioCardPngJson !== 'function') {
    return false;
  }
  const raw = host.renderAudioCardPngJson(
    JSON.stringify({
      title: params.title,
      badgeLabel: params.badgeLabel,
      outPath: params.outPngPath,
      size: params.canvasSize ?? 512,
      transparent: Boolean(params.transparent),
    })
  );
  parseHostOpResult(raw, 'Render audio card');
  return true;
}

export async function convertImageViaHost(params: {
  inputPath: string;
  outputPath: string;
  format?: 'png' | 'jpeg' | 'webp';
  quality?: number;
  squareSize?: number;
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.convertImageFormatJson !== 'function') {
    return false;
  }
  const raw = host.convertImageFormatJson(
    JSON.stringify({
      inputPath: params.inputPath,
      outputPath: params.outputPath,
      format: params.format ?? 'png',
      quality: params.quality ?? 92,
      ...(typeof params.squareSize === 'number' && params.squareSize > 0
        ? { squareSize: params.squareSize }
        : {}),
    })
  );
  parseHostOpResult(raw, 'Konversi gambar Android Bitmap');
  return true;
}

export async function compositeQrLogoViaHost(params: {
  qrPath: string;
  logoPath: string;
  outPath: string;
  logoSize: number;
  format?: 'png' | 'jpeg';
}): Promise<boolean> {
  const host = getAndroidHostBridge();
  if (!host || typeof host.compositeQrLogoJson !== 'function') {
    return false;
  }
  const raw = host.compositeQrLogoJson(
    JSON.stringify({
      qrPath: params.qrPath,
      logoPath: params.logoPath,
      outPath: params.outPath,
      logoSize: params.logoSize,
      format: params.format ?? 'png',
    })
  );
  parseHostOpResult(raw, 'Komposit logo QR Android Bitmap');
  return true;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runMediaCommand(
  cmd: 'ffmpeg' | 'ffprobe' | 'convert' | 'soffice',
  args: string[],
  options?: { timeoutMs?: number; maxBuffer?: number }
): Promise<{ stdout: string; stderr: string }> {
  const timeoutMs = options?.timeoutMs ?? 45_000;
  const maxBuffer = options?.maxBuffer ?? 8 * 1024 * 1024;
  const host = getAndroidHostBridge();

  if (host && (cmd === 'ffmpeg' || cmd === 'ffprobe')) {
    const startFn = cmd === 'ffmpeg' ? host.startFfmpegJob : host.startFfprobeJob;
    if (typeof startFn !== 'function' || typeof host.pollJobResult !== 'function') {
      throw new Error(`Native Android ${cmd} bridge belum tersedia pada runtime ini.`);
    }
    const startRespRaw = startFn(JSON.stringify(args));
    let jobId = '';
    try {
      const parsedStart = JSON.parse(startRespRaw || '{}') as { jobId?: string; error?: string };
      if (parsedStart.error) {
        throw new Error(parsedStart.error);
      }
      jobId = String(parsedStart.jobId || '').trim();
    } catch (err) {
      if (err instanceof Error) throw err;
      throw new Error(`Gagal memulai job native ${cmd}.`);
    }
    if (!jobId) {
      throw new Error(`Native host tidak mengembalikan jobId untuk ${cmd}.`);
    }

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const pollRaw = host.pollJobResult(jobId);
      const status = JSON.parse(pollRaw || '{}') as HostJobStatus;
      if (status.status === 'COMPLETED') {
        return {
          stdout: String(status.stdout ?? ''),
          stderr: String(status.stderr ?? ''),
        };
      }
      if (status.status === 'FAILED') {
        throw new Error(status.error || status.stderr || `${cmd} gagal dieksekusi oleh FFmpegKit.`);
      }
      await delayMs(35);
    }
    throw new Error(`Eksekusi native ${cmd} timeout setelah ${Math.round(timeoutMs / 1000)} detik.`);
  }

  if (isAndroidEmbeddedRuntime()) {
    throw new Error(`Command eksternal "${cmd}" tidak tersedia di lingkungan Android terisolasi.`);
  }

  const res = await execFileAsync(cmd, args, {
    timeout: timeoutMs,
    maxBuffer,
  });
  return {
    stdout: String(res.stdout ?? ''),
    stderr: String(res.stderr ?? ''),
  };
}
