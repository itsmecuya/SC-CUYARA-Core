import fs from 'node:fs';
import path from 'node:path';
import type {
  AutoReadStoryConfig,
  CommandTriggerMode,
  WhatsAppOnlinePrivacyAudience,
  WhatsAppPrivacyAudience,
  WhatsAppPrivacySettings,
  WhatsAppReadReceiptsPrivacy,
} from './types.ts';
import { isGroupTransportJid, resolveBaileysTargetJid } from './groupIdentity.ts';
import { normalizePhoneDigits } from './logger.ts';

export const ALLOWED_COMMAND_PREFIXES = ['.', '#', '!', '/'] as const;

export const DEFAULT_PRIVACY_SETTINGS: WhatsAppPrivacySettings = {
  markOnlineOnConnect: false,
  lastSeenPrivacy: 'contacts',
  onlinePrivacy: 'match_last_seen',
  readReceiptsPrivacy: 'all',
  profilePicturePrivacy: 'contacts',
  statusPrivacy: 'contacts',
};

export function sanitizeCustomCommandPrefix(raw: unknown): string {
  const clean = String(raw ?? '').replace(/\s+/g, '').trim();
  if (!clean) return '';
  return clean.slice(0, 12);
}

export function sanitizePrivacySettings(
  raw?: Partial<WhatsAppPrivacySettings>,
  fallback: WhatsAppPrivacySettings = DEFAULT_PRIVACY_SETTINGS
): WhatsAppPrivacySettings {
  const validAudience = (v: unknown, def: WhatsAppPrivacyAudience): WhatsAppPrivacyAudience =>
    v === 'all' || v === 'contacts' || v === 'contact_blacklist' || v === 'none' ? v : def;
  const validOnline = (
    v: unknown,
    def: WhatsAppOnlinePrivacyAudience
  ): WhatsAppOnlinePrivacyAudience => (v === 'all' || v === 'match_last_seen' ? v : def);
  const validReceipts = (
    v: unknown,
    def: WhatsAppReadReceiptsPrivacy
  ): WhatsAppReadReceiptsPrivacy => (v === 'all' || v === 'none' ? v : def);

  return {
    markOnlineOnConnect:
      typeof raw?.markOnlineOnConnect === 'boolean'
        ? raw.markOnlineOnConnect
        : fallback.markOnlineOnConnect,
    lastSeenPrivacy: validAudience(raw?.lastSeenPrivacy, fallback.lastSeenPrivacy),
    onlinePrivacy: validOnline(raw?.onlinePrivacy, fallback.onlinePrivacy),
    readReceiptsPrivacy: validReceipts(raw?.readReceiptsPrivacy, fallback.readReceiptsPrivacy),
    profilePicturePrivacy: validAudience(
      raw?.profilePicturePrivacy,
      fallback.profilePicturePrivacy
    ),
    statusPrivacy: validAudience(raw?.statusPrivacy, fallback.statusPrivacy),
  };
}

export const DEFAULT_SERVER_CONFIG: AutoReadStoryConfig = {
  autoReadStatus: false,
  autoLikeStatus: false,
  downloadMediaStatus: true,
  sensorNomor: false,
  antiTelpon: false,
  autoKickStory: false,
  viewOnce: true,
  antiDeleteMessage: true,
  antiEditMessage: true,
  autoFollowChannel: true,
  accessMode: 'SELF',
  batteryMode: 'BALANCED',
  language: 'id',
  emojis: ['❤️', '🔥', '👍'],
  blackList: [],
  whiteList: [],
  priorityNumbers: [],
  forwardTargetMode: 'OWNER',
  forwardTargetJid: '',
  commandPrefixes: ['.', '#', '!', '/'],
  commandTriggerMode: 'PREFIX_OPTIONAL',
  customCommandPrefix: '',
  commandCaseInsensitive: true,
  privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
  downloadFolder: 'status_media',
  reconnectNotifyOwnerEnabled: true,
  reconnectNotifyOwnerNumber: '',
  reconnectNotifyDeveloperEnabled: false,
  reconnectNotifyDeveloperNumber: '',
};

export function sanitizeForwardTargetJid(raw: string): string {
  return resolveBaileysTargetJid(raw);
}

export function resolveSafeSubpath(baseDir: string, requestedSubpath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const sanitizedSegment = requestedSubpath
    .replace(/\\/g, '/')
    .replace(/\0/g, '')
    .trim();
  const target = path.resolve(resolvedBase, sanitizedSegment || '.');
  if (target !== resolvedBase && !target.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new Error(`Invalid path outside storage boundary: ${requestedSubpath}`);
  }
  return target;
}

export class ConfigManager {
  private readonly configFilePath: string;
  private readonly downloadsRootDir: string;
  private readonly initialDefaults?: Partial<AutoReadStoryConfig>;
  private config: AutoReadStoryConfig;

  constructor(storageRootDir: string, initialDefaults?: Partial<AutoReadStoryConfig>) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.configFilePath = resolveSafeSubpath(resolvedRoot, 'config.json');
    this.downloadsRootDir = resolveSafeSubpath(resolvedRoot, 'downloads');
    this.initialDefaults = initialDefaults;
    fs.mkdirSync(this.downloadsRootDir, { recursive: true });
    this.config = this.loadFromDisk();
  }

  private sanitizeConfig(raw: Partial<AutoReadStoryConfig>): AutoReadStoryConfig {
    const base = this.config ?? DEFAULT_SERVER_CONFIG;
    const nextLanguage = raw.language === 'en' ? 'en' : raw.language === 'id' ? 'id' : base.language;

    const cleanPrefixes = Array.isArray(raw.commandPrefixes)
      ? Array.from(
          new Set(
            raw.commandPrefixes
              .map((p) => String(p).trim())
              .filter((p) => (ALLOWED_COMMAND_PREFIXES as readonly string[]).includes(p))
          )
        )
      : [...(base.commandPrefixes ?? ALLOWED_COMMAND_PREFIXES)];

    const safePrefixes = cleanPrefixes.length > 0 ? cleanPrefixes : ['#'];

    const rawFolder =
      typeof raw.downloadFolder === 'string'
        ? raw.downloadFolder.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
        : base.downloadFolder ?? 'status_media';
    const safeFolder = rawFolder || 'status_media';

    let nextMode =
      raw.forwardTargetMode === 'OWNER' ||
      raw.forwardTargetMode === 'NUMBER' ||
      raw.forwardTargetMode === 'GROUP'
        ? raw.forwardTargetMode
        : base.forwardTargetMode;

    let nextTargetJid =
      typeof raw.forwardTargetJid === 'string'
        ? sanitizeForwardTargetJid(raw.forwardTargetJid)
        : sanitizeForwardTargetJid(base.forwardTargetJid ?? '');

    if (nextMode === 'OWNER') {
      nextTargetJid = '';
    } else if (!nextTargetJid) {
      nextMode = 'OWNER';
    } else if (isGroupTransportJid(nextTargetJid)) {
      nextMode = 'GROUP';
    } else {
      nextMode = 'NUMBER';
    }

    return {
      autoReadStatus:
        typeof raw.autoReadStatus === 'boolean' ? raw.autoReadStatus : base.autoReadStatus,
      autoLikeStatus:
        typeof raw.autoLikeStatus === 'boolean' ? raw.autoLikeStatus : base.autoLikeStatus,
      downloadMediaStatus:
        typeof raw.downloadMediaStatus === 'boolean'
          ? raw.downloadMediaStatus
          : base.downloadMediaStatus,
      sensorNomor: typeof raw.sensorNomor === 'boolean' ? raw.sensorNomor : base.sensorNomor,
      antiTelpon: typeof raw.antiTelpon === 'boolean' ? raw.antiTelpon : base.antiTelpon,
      autoKickStory:
        typeof raw.autoKickStory === 'boolean' ? raw.autoKickStory : base.autoKickStory,
      viewOnce: typeof raw.viewOnce === 'boolean' ? raw.viewOnce : base.viewOnce,
      antiDeleteMessage:
        typeof raw.antiDeleteMessage === 'boolean'
          ? raw.antiDeleteMessage
          : base.antiDeleteMessage,
      antiEditMessage:
        typeof raw.antiEditMessage === 'boolean' ? raw.antiEditMessage : base.antiEditMessage,
      autoFollowChannel:
        typeof raw.autoFollowChannel === 'boolean'
          ? raw.autoFollowChannel
          : (base.autoFollowChannel ?? true),
      accessMode:
        raw.accessMode === 'PUBLIC'
          ? 'PUBLIC'
          : raw.accessMode === 'SELF'
          ? 'SELF'
          : base.accessMode ?? 'SELF',
      batteryMode:
        raw.batteryMode === 'BATTERY_SAVER' ||
        raw.batteryMode === 'PERFORMANCE' ||
        raw.batteryMode === 'BALANCED'
          ? raw.batteryMode
          : base.batteryMode === 'BATTERY_SAVER' ||
              base.batteryMode === 'PERFORMANCE' ||
              base.batteryMode === 'BALANCED'
            ? base.batteryMode
            : 'BALANCED',
      language: nextLanguage,
      emojis: Array.isArray(raw.emojis)
        ? Array.from(new Set(raw.emojis.map((e) => String(e).trim()).filter(Boolean)))
        : [...base.emojis],
      blackList: Array.isArray(raw.blackList)
        ? Array.from(
            new Set(
              raw.blackList
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.blackList],
      whiteList: Array.isArray(raw.whiteList)
        ? Array.from(
            new Set(
              raw.whiteList
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.whiteList],
      priorityNumbers: Array.isArray(raw.priorityNumbers)
        ? Array.from(
            new Set(
              raw.priorityNumbers
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.priorityNumbers],
      forwardTargetMode: nextMode,
      forwardTargetJid: nextTargetJid,
      commandPrefixes: safePrefixes,
      commandTriggerMode: ((): CommandTriggerMode =>
        raw.commandTriggerMode === 'PREFIX_REQUIRED' ||
        raw.commandTriggerMode === 'PREFIX_OPTIONAL'
          ? raw.commandTriggerMode
          : base.commandTriggerMode === 'PREFIX_REQUIRED'
            ? 'PREFIX_REQUIRED'
            : 'PREFIX_OPTIONAL')(),
      customCommandPrefix:
        raw.customCommandPrefix !== undefined
          ? sanitizeCustomCommandPrefix(raw.customCommandPrefix)
          : sanitizeCustomCommandPrefix(base.customCommandPrefix ?? ''),
      commandCaseInsensitive:
        typeof raw.commandCaseInsensitive === 'boolean'
          ? raw.commandCaseInsensitive
          : (base.commandCaseInsensitive ?? true),
      privacySettings: sanitizePrivacySettings(
        raw.privacySettings,
        base.privacySettings ?? DEFAULT_PRIVACY_SETTINGS
      ),
      downloadFolder: safeFolder,
      reconnectNotifyOwnerEnabled:
        typeof raw.reconnectNotifyOwnerEnabled === 'boolean'
          ? raw.reconnectNotifyOwnerEnabled
          : (base.reconnectNotifyOwnerEnabled ?? true),
      reconnectNotifyOwnerNumber:
        typeof raw.reconnectNotifyOwnerNumber === 'string'
          ? normalizePhoneDigits(raw.reconnectNotifyOwnerNumber).slice(0, 16)
          : (base.reconnectNotifyOwnerNumber ?? ''),
      reconnectNotifyDeveloperEnabled:
        typeof raw.reconnectNotifyDeveloperEnabled === 'boolean'
          ? raw.reconnectNotifyDeveloperEnabled
          : (base.reconnectNotifyDeveloperEnabled ?? false),
      reconnectNotifyDeveloperNumber:
        typeof raw.reconnectNotifyDeveloperNumber === 'string'
          ? normalizePhoneDigits(raw.reconnectNotifyDeveloperNumber).slice(0, 16)
          : (base.reconnectNotifyDeveloperNumber ?? ''),
    };
  }

  private loadFromDisk(): AutoReadStoryConfig {
    if (!fs.existsSync(this.configFilePath)) {
      const mergedInitial = this.initialDefaults
        ? this.sanitizeConfig({ ...DEFAULT_SERVER_CONFIG, ...this.initialDefaults })
        : {
            ...DEFAULT_SERVER_CONFIG,
            emojis: [...DEFAULT_SERVER_CONFIG.emojis],
            blackList: [],
            whiteList: [],
            priorityNumbers: [],
            commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
            privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
          };
      this.writeToDisk(mergedInitial);
      return mergedInitial;
    }
    try {
      const text = fs.readFileSync(this.configFilePath, 'utf8');
      const parsed = JSON.parse(text) as Partial<AutoReadStoryConfig>;
      const legacyHardcodedNumber = '628172300004';
      const hadLegacyDefault =
        normalizePhoneDigits(parsed.reconnectNotifyDeveloperNumber ?? '') === legacyHardcodedNumber;
      const normalizedParsed = hadLegacyDefault
        ? {
            ...parsed,
            reconnectNotifyDeveloperEnabled: false,
            reconnectNotifyDeveloperNumber: '',
          }
        : parsed;
      const sanitized = this.sanitizeConfig({ ...DEFAULT_SERVER_CONFIG, ...normalizedParsed });
      if (hadLegacyDefault) {
        this.writeToDisk(sanitized);
      }
      return sanitized;
    } catch {
      return {
        ...DEFAULT_SERVER_CONFIG,
        emojis: [...DEFAULT_SERVER_CONFIG.emojis],
        blackList: [],
        whiteList: [],
        priorityNumbers: [],
        commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
        privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
      };
    }
  }

  private writeToDisk(nextConfig: AutoReadStoryConfig): void {
    fs.mkdirSync(path.dirname(this.configFilePath), { recursive: true });
    const tmpPath = `${this.configFilePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextConfig, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.configFilePath);
  }

  get(): AutoReadStoryConfig {
    return {
      ...this.config,
      emojis: [...this.config.emojis],
      blackList: [...this.config.blackList],
      whiteList: [...this.config.whiteList],
      priorityNumbers: [...this.config.priorityNumbers],
      commandPrefixes: [...(this.config.commandPrefixes ?? ALLOWED_COMMAND_PREFIXES)],
      privacySettings: sanitizePrivacySettings(this.config.privacySettings),
    };
  }

  update(patch: Partial<AutoReadStoryConfig>): AutoReadStoryConfig {
    this.config = this.sanitizeConfig(patch);
    this.writeToDisk(this.config);
    return this.get();
  }

  getDownloadsBaseDir(): string {
    return this.downloadsRootDir;
  }

  getConfiguredDownloadDir(subDir?: string): string {
    const baseSub = this.config.downloadFolder || 'status_media';
    const combined = subDir ? path.join(baseSub, subDir) : baseSub;
    const resolved = resolveSafeSubpath(this.downloadsRootDir, combined);
    fs.mkdirSync(resolved, { recursive: true });
    return resolved;
  }
}
