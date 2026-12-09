/**
 * Persistent UI preferences for CUYARA Core Control Center.
 * Stored strictly in localStorage as non-sensitive presentation & safety flags.
 * Never stores WhatsApp sessions, pairing keys, passphrases, or API tokens.
 */

export type ExperienceMode = 'BEGINNER' | 'ADVANCED';
export type TechnicalDrawerTab = 'runtime' | 'whatsapp' | 'plugins' | 'bridge' | 'reliability';

export interface CoreUiPreferences {
  experienceMode: ExperienceMode;
  compactDensity: boolean;
  confirmRiskyActions: boolean;
  dashboardAutoRefresh: boolean;
  logAutoScroll: boolean;
  logRetentionLimit: 100 | 250 | 500;
  notifyDisconnect: boolean;
  notifyPluginError: boolean;
  technicalDrawerDefaultTab: TechnicalDrawerTab;
}

export const CORE_PREFERENCES_STORAGE_KEY = 'cuyara_core_ui_preferences_v1';

export const DEFAULT_CORE_PREFERENCES: CoreUiPreferences = {
  experienceMode: 'BEGINNER',
  compactDensity: false,
  confirmRiskyActions: true,
  dashboardAutoRefresh: true,
  logAutoScroll: true,
  logRetentionLimit: 250,
  notifyDisconnect: true,
  notifyPluginError: true,
  technicalDrawerDefaultTab: 'runtime',
};

export function sanitizeCorePreferences(raw: unknown): CoreUiPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CORE_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const retention = obj.logRetentionLimit;
  const normalizedRetention: 100 | 250 | 500 =
    retention === 100 || retention === 250 || retention === 500
      ? retention
      : DEFAULT_CORE_PREFERENCES.logRetentionLimit;

  const drawerTab = obj.technicalDrawerDefaultTab;
  const normalizedTab: TechnicalDrawerTab =
    drawerTab === 'runtime' ||
    drawerTab === 'whatsapp' ||
    drawerTab === 'plugins' ||
    drawerTab === 'bridge' ||
    drawerTab === 'reliability'
      ? drawerTab
      : DEFAULT_CORE_PREFERENCES.technicalDrawerDefaultTab;

  return {
    experienceMode: obj.experienceMode === 'ADVANCED' ? 'ADVANCED' : 'BEGINNER',
    compactDensity:
      typeof obj.compactDensity === 'boolean'
        ? obj.compactDensity
        : DEFAULT_CORE_PREFERENCES.compactDensity,
    confirmRiskyActions:
      typeof obj.confirmRiskyActions === 'boolean'
        ? obj.confirmRiskyActions
        : DEFAULT_CORE_PREFERENCES.confirmRiskyActions,
    dashboardAutoRefresh:
      typeof obj.dashboardAutoRefresh === 'boolean'
        ? obj.dashboardAutoRefresh
        : DEFAULT_CORE_PREFERENCES.dashboardAutoRefresh,
    logAutoScroll:
      typeof obj.logAutoScroll === 'boolean'
        ? obj.logAutoScroll
        : DEFAULT_CORE_PREFERENCES.logAutoScroll,
    logRetentionLimit: normalizedRetention,
    notifyDisconnect:
      typeof obj.notifyDisconnect === 'boolean'
        ? obj.notifyDisconnect
        : DEFAULT_CORE_PREFERENCES.notifyDisconnect,
    notifyPluginError:
      typeof obj.notifyPluginError === 'boolean'
        ? obj.notifyPluginError
        : DEFAULT_CORE_PREFERENCES.notifyPluginError,
    technicalDrawerDefaultTab: normalizedTab,
  };
}

export function loadCorePreferences(storage?: Pick<Storage, 'getItem'>): CoreUiPreferences {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return { ...DEFAULT_CORE_PREFERENCES };
    const raw = store.getItem(CORE_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CORE_PREFERENCES };
    return sanitizeCorePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CORE_PREFERENCES };
  }
}

export function saveCorePreferences(
  prefs: Partial<CoreUiPreferences>,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): CoreUiPreferences {
  const current = loadCorePreferences(storage);
  const next = sanitizeCorePreferences({ ...current, ...prefs });
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function resetCorePreferences(
  storage?: Pick<Storage, 'setItem'>
): CoreUiPreferences {
  const next = { ...DEFAULT_CORE_PREFERENCES };
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}
