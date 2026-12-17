export type OemProfileKey =
  | 'xiaomi'
  | 'oppo'
  | 'vivo'
  | 'huawei'
  | 'asus'
  | 'samsung'
  | 'generic';

export interface OemDiagnosticProfile {
  key: OemProfileKey;
  displayLabel: string;
  autoStartIntent: string;
  batteryIntent: string;
  requiresAggressiveOemAction: boolean;
  guideStepsId: string[];
  guideStepsEn: string[];
}

export type ReliabilityCheckVerification = 'ACTIVE' | 'INACTIVE' | 'UNVERIFIABLE';

export interface BackgroundReliabilityCheckStates {
  autostart: ReliabilityCheckVerification;
  notifications: ReliabilityCheckVerification;
  batteryOptimization: ReliabilityCheckVerification;
  autoRevoke: ReliabilityCheckVerification;
}

export interface BackgroundReliabilityStatus {
  isNativeAndroid: boolean;
  manufacturer: string;
  brand: string;
  model: string;
  androidSdk: number;
  oemProfileKey: OemProfileKey;
  oemDisplayLabel: string;
  recommendedAutoStartIntent: string;
  recommendedBatteryIntent: string;
  notificationsEnabled: boolean;
  batteryOptimizationIgnored: boolean;
  autoRevokeWhitelisted: boolean;
  autostartCanBeReadBySystem: boolean;
  autoRevokeSupportedByApi: boolean;
  checkStates: BackgroundReliabilityCheckStates;
  hasOemAutostartScreen: boolean;
  autostartConfirmedByUser: boolean;
  locationPermissionGranted?: boolean;
  deviceLocationLabel?: string;
  allRequiredReady: boolean;
  setupCompleted: boolean;
}

export interface StudentAlarmDescriptor {
  alarmId: string;
  title: string;
  body: string;
  triggerAtMs: number;
  category: 'ASSIGNMENT' | 'POMODORO' | 'SCHEDULE';
  accountId?: string;
}

export interface StudentAlarmCapabilities {
  isNativeAndroid: boolean;
  canScheduleExactAlarms: boolean;
  scheduledCount: number;
}

export interface NativeSystemReliabilityBridge {
  getReliabilityStatusJson(): string;
  requestNotifications(): void;
  requestDisableBatteryOptimization(): void;
  openAutostartSettings(): void;
  openOemBatterySettings(): void;
  openAppPermissionsSettings(): void;
  confirmAutostartEnabled(confirmed: boolean): string;
  completeSetup(): string;
  getBackendUrl?(): string;
  setBackendUrl?(url: string): string;
  getLocalRuntimeUrl?(): string;
  getLocalAuthToken?(): string;
  getLocalRuntimeStatusJson?(): string;
  restartLocalRuntime?(): void;
  scheduleStudentAlarm?(
    alarmId: string,
    title: string,
    body: string,
    triggerAtMs: number,
    category: string,
    accountId: string
  ): string;
  cancelStudentAlarm?(alarmId: string): string;
  syncStudentAlarmsJson?(alarmsJson: string, accountId: string): string;
  getStudentAlarmCapabilitiesJson?(): string;
  openExactAlarmSettings?(): void;
  getAppVersionInfoJson?(): string;
  startAppUpdateDownload?(
    downloadUrl: string,
    expectedVersionCode: number,
    expectedSha256: string,
    fileName: string
  ): string;
  cancelAppUpdateDownload?(): string;
  installDownloadedApk?(): string;
  openUnknownSourcesSettings?(): boolean;
  getPermissionsStatusJson?(): string;
  requestLocationPermission?(): void;
  requestBluetoothPermission?(): void;
}

export type AppPermissionState =
  | 'GRANTED'
  | 'DENIED'
  | 'PERMANENTLY_DENIED'
  | 'NOT_REQUESTED'
  | 'UNAVAILABLE';

export interface AppPermissionItemStatus {
  state: AppPermissionState;
  granted: boolean;
  required: boolean;
  supported?: boolean;
  fineGranted?: boolean;
  coarseGranted?: boolean;
}

export interface AppPermissionsSnapshot {
  isNativeAndroid: boolean;
  androidSdk: number;
  notifications: AppPermissionItemStatus;
  location: AppPermissionItemStatus;
  bluetooth: AppPermissionItemStatus;
  batteryOptimization: AppPermissionItemStatus;
}

export type AppUpdateNativeState =
  | 'IDLE'
  | 'DOWNLOADING'
  | 'VERIFYING'
  | 'READY_TO_INSTALL'
  | 'NEEDS_INSTALL_PERMISSION'
  | 'INSTALLER_LAUNCHED'
  | 'CANCELLED'
  | 'ERROR';

export interface AppUpdateProgressPayload {
  state: AppUpdateNativeState;
  progressPercent: number;
  bytesDownloaded: number;
  totalBytes: number;
  fileName: string | null;
  apkVersionName: string | null;
  apkVersionCode: number;
  sha256: string | null;
  canRequestPackageInstalls: boolean;
  errorMessage: string | null;
}

export interface SystemReliabilityAdapter {
  isNativeAndroid: boolean;
  getStatus(): BackgroundReliabilityStatus;
  refreshStatus?(): BackgroundReliabilityStatus;
  requestNotifications(): BackgroundReliabilityStatus;
  requestDisableBatteryOptimization(): BackgroundReliabilityStatus;
  openAutostartSettings(): BackgroundReliabilityStatus;
  openOemBatterySettings(): BackgroundReliabilityStatus;
  openAppPermissionsSettings(): BackgroundReliabilityStatus;
  confirmAutostartEnabled(confirmed: boolean): BackgroundReliabilityStatus;
  completeSetup(): BackgroundReliabilityStatus;
  setPreviewManufacturer?(manufacturer: string): BackgroundReliabilityStatus;
  simulatePreviewCheck?(
    patch: Partial<
      Pick<
        BackgroundReliabilityStatus,
        'notificationsEnabled' | 'batteryOptimizationIgnored' | 'autoRevokeWhitelisted'
      >
    >
  ): BackgroundReliabilityStatus;
  resetPreviewSimulation?(): BackgroundReliabilityStatus;
  scheduleStudentAlarm(descriptor: StudentAlarmDescriptor): { ok: boolean; exact?: boolean };
  cancelStudentAlarm(alarmId: string): void;
  syncStudentAlarms(descriptors: StudentAlarmDescriptor[], accountId?: string): void;
  getStudentAlarmCapabilities(): StudentAlarmCapabilities;
  openExactAlarmSettings(): void;
  subscribe(listener: (status: BackgroundReliabilityStatus) => void): () => void;
}

declare global {
  interface Window {
    __CuyaraCoreSystemBridge?: NativeSystemReliabilityBridge;
    __cuyaraOnReliabilityChanged?: (status: BackgroundReliabilityStatus) => void;
    __cuyaraOnLocalRuntimeChanged?: (status: Record<string, unknown>) => void;
    __cuyaraOnAppUpdateProgress?: (progress: AppUpdateProgressPayload) => void;
    __cuyaraOnPermissionsChanged?: (permissions: AppPermissionsSnapshot) => void;
  }
}

const PREVIEW_RELIABILITY_STORAGE_KEY = 'cuyara_core_preview_reliability_setup_v1';

export function detectOemDiagnosticProfile(
  manufacturer: string,
  brand = ''
): OemDiagnosticProfile {
  const vendor = `${manufacturer} ${brand}`.toLowerCase();

  if (
    vendor.includes('xiaomi') ||
    vendor.includes('redmi') ||
    vendor.includes('poco')
  ) {
    return {
      key: 'xiaomi',
      displayLabel: 'Xiaomi / Redmi / POCO (MIUI · HyperOS)',
      autoStartIntent:
        'com.miui.securitycenter/.permcenter.autostart.AutoStartManagementActivity',
      batteryIntent: 'com.miui.powerkeeper/.ui.HiddenAppsConfigActivity',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Buka Setelan Mulai Otomatis lalu aktifkan sakelar untuk CUYARA Core.',
        'Buka Setelan Baterai OEM (MIUI/HyperOS) dan pilih "Tidak ada pembatasan" (No restrictions).',
        'Kunci kartu CUYARA Core dengan ikon gembok di layar Recent Apps agar MIUI tidak menutup Foreground Service.',
      ],
      guideStepsEn: [
        'Open Auto-Start settings and enable the toggle for CUYARA Core.',
        'Open OEM Battery Saver (MIUI/HyperOS) and choose "No restrictions".',
        'Lock the CUYARA Core card in Recent Apps so MIUI does not kill the Foreground Service.',
      ],
    };
  }

  if (
    vendor.includes('oppo') ||
    vendor.includes('realme') ||
    vendor.includes('oneplus')
  ) {
    return {
      key: 'oppo',
      displayLabel: 'OPPO / Realme / OnePlus (ColorOS · OxygenOS)',
      autoStartIntent:
        'com.coloros.safecenter/.permission.startup.StartupAppListActivity',
      batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Aktifkan "Izinkan peluncuran otomatis" (Auto-launch) pada Pengelola Aplikasi ColorOS.',
        'Pada Info Aplikasi → Penggunaan Baterai, aktifkan "Izinkan aktivitas latar belakang".',
      ],
      guideStepsEn: [
        'Enable "Allow auto-launch" inside ColorOS App Management.',
        'Under App Info → Battery Usage, enable "Allow background activity".',
      ],
    };
  }

  if (vendor.includes('vivo') || vendor.includes('iqoo')) {
    return {
      key: 'vivo',
      displayLabel: 'Vivo / iQOO (FuntouchOS · OriginOS)',
      autoStartIntent: 'com.iqoo.secure/.ui.phoneoptimize.BgStartUpManager',
      batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Buka iManager → Manajemen Aplikasi → Mulai Otomatis dan aktifkan CUYARA Core.',
        'Setel konsumsi daya latar belakang ke "Konsumsi daya latar belakang tinggi".',
      ],
      guideStepsEn: [
        'Open iManager → App Management → Autostart and enable CUYARA Core.',
        'Set background power consumption to "High background power usage".',
      ],
    };
  }

  if (vendor.includes('huawei') || vendor.includes('honor')) {
    return {
      key: 'huawei',
      displayLabel: 'Huawei / Honor (EMUI · HarmonyOS)',
      autoStartIntent:
        'com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity',
      batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Buka Peluncuran Aplikasi (App Launch), ubah dari Otomatis menjadi "Kelola secara manual".',
        'Aktifkan ketiga sakelar: Peluncuran otomatis, Peluncuran sekunder, dan Jalankan di latar belakang.',
      ],
      guideStepsEn: [
        'Open App Launch, switch from Automatic to "Manage manually".',
        'Enable all three toggles: Auto-launch, Secondary launch, and Run in background.',
      ],
    };
  }

  if (vendor.includes('asus')) {
    return {
      key: 'asus',
      displayLabel: 'Asus (Mobile Manager)',
      autoStartIntent: 'com.asus.mobilemanager/.autostart.AutoStartActivity',
      batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Buka Mobile Manager → Auto-start Manager lalu izinkan CUYARA Core.',
      ],
      guideStepsEn: [
        'Open Mobile Manager → Auto-start Manager and allow CUYARA Core.',
      ],
    };
  }

  if (vendor.includes('samsung')) {
    return {
      key: 'samsung',
      displayLabel: 'Samsung (One UI · Device Care)',
      autoStartIntent:
        'com.samsung.android.lool / android.settings.APPLICATION_DETAILS_SETTINGS',
      batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      requiresAggressiveOemAction: true,
      guideStepsId: [
        'Buka Info Aplikasi → Baterai lalu pilih "Tidak dibatasi" (Unrestricted).',
        'Pastikan CUYARA Core tidak masuk daftar "Sleeping apps" di Device Care.',
      ],
      guideStepsEn: [
        'Open App Info → Battery and select "Unrestricted".',
        'Verify CUYARA Core is not listed under "Sleeping apps" in Device Care.',
      ],
    };
  }

  return {
    key: 'generic',
    displayLabel: 'Standard Android (AOSP)',
    autoStartIntent: 'android.settings.APPLICATION_DETAILS_SETTINGS',
    batteryIntent: 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    requiresAggressiveOemAction: false,
    guideStepsId: [
      'Matikan optimasi baterai Android (pilih Unrestricted) dan pastikan notifikasi Foreground Service aktif.',
    ],
    guideStepsEn: [
      'Disable Android battery optimization (Unrestricted) and keep Foreground Service notifications active.',
    ],
  };
}

export function computeAllRequiredReady(
  status: Pick<
    BackgroundReliabilityStatus,
    'notificationsEnabled' | 'batteryOptimizationIgnored' | 'autostartConfirmedByUser'
  >
): boolean {
  return Boolean(
    status.notificationsEnabled &&
      status.batteryOptimizationIgnored &&
      status.autostartConfirmedByUser
  );
}

export function shouldShowMandatorySetupGate(
  status: BackgroundReliabilityStatus
): boolean {
  if (status.isNativeAndroid) {
    return !status.setupCompleted || !status.allRequiredReady;
  }
  return !status.setupCompleted;
}

export function createDefaultPreviewStatus(): BackgroundReliabilityStatus {
  const profile = detectOemDiagnosticProfile('Browser Preview');
  return {
    isNativeAndroid: false,
    manufacturer: 'Browser Preview',
    brand: 'Web Simulator',
    model: 'Web Simulator',
    androidSdk: 33,
    oemProfileKey: profile.key,
    oemDisplayLabel: profile.displayLabel,
    recommendedAutoStartIntent: profile.autoStartIntent,
    recommendedBatteryIntent: profile.batteryIntent,
    notificationsEnabled: false,
    batteryOptimizationIgnored: false,
    autoRevokeWhitelisted: false,
    autostartCanBeReadBySystem: false,
    autoRevokeSupportedByApi: false,
    checkStates: {
      autostart: 'INACTIVE',
      notifications: 'UNVERIFIABLE',
      batteryOptimization: 'UNVERIFIABLE',
      autoRevoke: 'UNVERIFIABLE',
    },
    hasOemAutostartScreen: true,
    autostartConfirmedByUser: false,
    locationPermissionGranted: false,
    deviceLocationLabel: 'Lokasi tidak tersedia',
    allRequiredReady: false,
    setupCompleted: false,
  };
}

function normalizeCheckState(
  rawState: unknown,
  fallback: ReliabilityCheckVerification
): ReliabilityCheckVerification {
  if (rawState === 'ACTIVE' || rawState === 'INACTIVE' || rawState === 'UNVERIFIABLE') {
    return rawState;
  }
  return fallback;
}

export function normalizeReliabilityStatus(
  raw: Partial<BackgroundReliabilityStatus> | null | undefined,
  fallbackIsNative: boolean
): BackgroundReliabilityStatus {
  const base = createDefaultPreviewStatus();
  const isNativeAndroid =
    typeof raw?.isNativeAndroid === 'boolean' ? raw.isNativeAndroid : fallbackIsNative;
  const manufacturer =
    typeof raw?.manufacturer === 'string' && raw.manufacturer.trim()
      ? raw.manufacturer
      : base.manufacturer;
  const brand = typeof raw?.brand === 'string' ? raw.brand : '';
  const detectedProfile = detectOemDiagnosticProfile(manufacturer, brand);
  const androidSdk =
    typeof raw?.androidSdk === 'number' && Number.isFinite(raw.androidSdk)
      ? raw.androidSdk
      : base.androidSdk;

  const autoRevokeSupportedByApi = isNativeAndroid
    ? typeof raw?.autoRevokeSupportedByApi === 'boolean'
      ? raw.autoRevokeSupportedByApi
      : androidSdk >= 30
    : false;

  const autostartConfirmedByUser = Boolean(raw?.autostartConfirmedByUser);

  const rawCheckStates = raw?.checkStates;
  const autostartState: ReliabilityCheckVerification = autostartConfirmedByUser ? 'ACTIVE' : 'INACTIVE';

  const notificationsState: ReliabilityCheckVerification = isNativeAndroid
    ? normalizeCheckState(
        rawCheckStates?.notifications,
        typeof raw?.notificationsEnabled === 'boolean'
          ? raw.notificationsEnabled
            ? 'ACTIVE'
            : 'INACTIVE'
          : 'UNVERIFIABLE'
      )
    : raw?.notificationsEnabled
    ? 'ACTIVE'
    : normalizeCheckState(rawCheckStates?.notifications, 'UNVERIFIABLE');

  const batteryState: ReliabilityCheckVerification = isNativeAndroid
    ? normalizeCheckState(
        rawCheckStates?.batteryOptimization,
        typeof raw?.batteryOptimizationIgnored === 'boolean'
          ? raw.batteryOptimizationIgnored
            ? 'ACTIVE'
            : 'INACTIVE'
          : 'UNVERIFIABLE'
      )
    : raw?.batteryOptimizationIgnored
    ? 'ACTIVE'
    : normalizeCheckState(rawCheckStates?.batteryOptimization, 'UNVERIFIABLE');

  const autoRevokeState: ReliabilityCheckVerification = isNativeAndroid
    ? !autoRevokeSupportedByApi
      ? 'UNVERIFIABLE'
      : normalizeCheckState(
          rawCheckStates?.autoRevoke,
          typeof raw?.autoRevokeWhitelisted === 'boolean'
            ? raw.autoRevokeWhitelisted
              ? 'ACTIVE'
              : 'INACTIVE'
            : 'UNVERIFIABLE'
        )
    : raw?.autoRevokeWhitelisted
    ? 'ACTIVE'
    : normalizeCheckState(rawCheckStates?.autoRevoke, 'UNVERIFIABLE');

  const notificationsEnabled =
    notificationsState === 'ACTIVE' && Boolean(raw?.notificationsEnabled ?? true);
  const batteryOptimizationIgnored =
    batteryState === 'ACTIVE' && Boolean(raw?.batteryOptimizationIgnored ?? true);
  const autoRevokeWhitelisted =
    autoRevokeState === 'ACTIVE' && Boolean(raw?.autoRevokeWhitelisted ?? true);

  const allRequiredReady = computeAllRequiredReady({
    notificationsEnabled,
    batteryOptimizationIgnored,
    autostartConfirmedByUser,
  });

  return {
    isNativeAndroid,
    manufacturer,
    brand: brand || base.brand,
    model: typeof raw?.model === 'string' ? raw.model : base.model,
    androidSdk,
    oemProfileKey: raw?.oemProfileKey ?? detectedProfile.key,
    oemDisplayLabel:
      typeof raw?.oemDisplayLabel === 'string' && raw.oemDisplayLabel.trim()
        ? raw.oemDisplayLabel
        : detectedProfile.displayLabel,
    recommendedAutoStartIntent:
      typeof raw?.recommendedAutoStartIntent === 'string' &&
      raw.recommendedAutoStartIntent.trim()
        ? raw.recommendedAutoStartIntent
        : detectedProfile.autoStartIntent,
    recommendedBatteryIntent:
      typeof raw?.recommendedBatteryIntent === 'string' &&
      raw.recommendedBatteryIntent.trim()
        ? raw.recommendedBatteryIntent
        : detectedProfile.batteryIntent,
    notificationsEnabled,
    batteryOptimizationIgnored,
    autoRevokeWhitelisted,
    autostartCanBeReadBySystem: false,
    autoRevokeSupportedByApi,
    checkStates: {
      autostart: autostartState,
      notifications: notificationsState,
      batteryOptimization: batteryState,
      autoRevoke: autoRevokeState,
    },
    hasOemAutostartScreen:
      typeof raw?.hasOemAutostartScreen === 'boolean'
        ? raw.hasOemAutostartScreen
        : isNativeAndroid
        ? detectedProfile.requiresAggressiveOemAction
        : true,
    autostartConfirmedByUser,
    locationPermissionGranted: Boolean(raw?.locationPermissionGranted),
    deviceLocationLabel:
      typeof raw?.deviceLocationLabel === 'string' && raw.deviceLocationLabel.trim()
        ? raw.deviceLocationLabel.trim()
        : 'Lokasi tidak tersedia',
    allRequiredReady,
    setupCompleted: Boolean(raw?.setupCompleted) && allRequiredReady,
  };
}

function readPreviewStatusFromStorage(): BackgroundReliabilityStatus {
  const fallback = createDefaultPreviewStatus();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(PREVIEW_RELIABILITY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BackgroundReliabilityStatus>;
    return normalizeReliabilityStatus({ ...parsed, isNativeAndroid: false }, false);
  } catch {
    return fallback;
  }
}

function writePreviewStatusToStorage(status: BackgroundReliabilityStatus): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PREVIEW_RELIABILITY_STORAGE_KEY, JSON.stringify(status));
  } catch {
    // Ignore storage quota errors in preview mode.
  }
}

const nativeReliabilitySubscribers = new Set<
  (rawStatus: Partial<BackgroundReliabilityStatus>) => void
>();
const appPermissionsSubscribers = new Set<(snapshot: AppPermissionsSnapshot) => void>();

function ensureGlobalReliabilityDispatcher(): void {
  if (typeof window === 'undefined') return;
  window.__cuyaraOnReliabilityChanged = (rawStatus) => {
    nativeReliabilitySubscribers.forEach((cb) => cb(rawStatus));
  };
}

function ensureGlobalPermissionsDispatcher(): void {
  if (typeof window === 'undefined') return;
  window.__cuyaraOnPermissionsChanged = (snap) => {
    appPermissionsSubscribers.forEach((cb) => cb(snap));
  };
}

export function createSystemReliabilityBridge(): SystemReliabilityAdapter {
  const nativeBridge =
    typeof window !== 'undefined' ? window.__CuyaraCoreSystemBridge : undefined;
  const listeners = new Set<(status: BackgroundReliabilityStatus) => void>();

  const emit = (next: BackgroundReliabilityStatus) => {
    listeners.forEach((listener) => listener(next));
  };

  if (nativeBridge) {
    const parseNativeJson = (json: string): BackgroundReliabilityStatus => {
      try {
        const parsed = JSON.parse(json) as Partial<BackgroundReliabilityStatus>;
        return normalizeReliabilityStatus(parsed, true);
      } catch {
        return normalizeReliabilityStatus({ isNativeAndroid: true }, true);
      }
    };

    const getStatus = () => parseNativeJson(nativeBridge.getReliabilityStatusJson());

    const handleNativeReliabilityUpdate = (rawStatus: Partial<BackgroundReliabilityStatus>) => {
      emit(normalizeReliabilityStatus(rawStatus, true));
    };

    ensureGlobalReliabilityDispatcher();
    nativeReliabilitySubscribers.add(handleNativeReliabilityUpdate);

    return {
      isNativeAndroid: true,
      getStatus,
      refreshStatus() {
        const next = getStatus();
        emit(next);
        return next;
      },
      requestNotifications() {
        nativeBridge.requestNotifications();
        return getStatus();
      },
      requestDisableBatteryOptimization() {
        nativeBridge.requestDisableBatteryOptimization();
        return getStatus();
      },
      openAutostartSettings() {
        nativeBridge.openAutostartSettings();
        return getStatus();
      },
      openOemBatterySettings() {
        nativeBridge.openOemBatterySettings();
        return getStatus();
      },
      openAppPermissionsSettings() {
        nativeBridge.openAppPermissionsSettings();
        return getStatus();
      },
      confirmAutostartEnabled(confirmed: boolean) {
        const next = parseNativeJson(nativeBridge.confirmAutostartEnabled(confirmed));
        emit(next);
        return next;
      },
      completeSetup() {
        const next = parseNativeJson(nativeBridge.completeSetup());
        emit(next);
        return next;
      },
      scheduleStudentAlarm(descriptor) {
        if (!nativeBridge.scheduleStudentAlarm) return { ok: false };
        try {
          const res = JSON.parse(
            nativeBridge.scheduleStudentAlarm(
              descriptor.alarmId,
              descriptor.title,
              descriptor.body,
              descriptor.triggerAtMs,
              descriptor.category,
              descriptor.accountId || 'default'
            )
          ) as { ok?: boolean; exact?: boolean };
          return { ok: Boolean(res.ok), exact: res.exact };
        } catch {
          return { ok: false };
        }
      },
      cancelStudentAlarm(alarmId) {
        nativeBridge.cancelStudentAlarm?.(alarmId);
      },
      syncStudentAlarms(descriptors, accountId = 'default') {
        nativeBridge.syncStudentAlarmsJson?.(JSON.stringify(descriptors), accountId);
      },
      getStudentAlarmCapabilities() {
        try {
          const raw = nativeBridge.getStudentAlarmCapabilitiesJson?.();
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<StudentAlarmCapabilities>;
            return {
              isNativeAndroid: true,
              canScheduleExactAlarms: Boolean(parsed.canScheduleExactAlarms),
              scheduledCount: Number(parsed.scheduledCount) || 0,
            };
          }
        } catch {
          // Ignore parse failure
        }
        return { isNativeAndroid: true, canScheduleExactAlarms: false, scheduledCount: 0 };
      },
      openExactAlarmSettings() {
        nativeBridge.openExactAlarmSettings?.();
      },
      subscribe(listener) {
        ensureGlobalReliabilityDispatcher();
        nativeReliabilitySubscribers.add(handleNativeReliabilityUpdate);
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
          if (listeners.size === 0) {
            nativeReliabilitySubscribers.delete(handleNativeReliabilityUpdate);
          }
        };
      },
    };
  }

  let previewState = readPreviewStatusFromStorage();

  const commitPreview = (
    patch: Partial<BackgroundReliabilityStatus>
  ): BackgroundReliabilityStatus => {
    const mergedCheckStates = {
      ...previewState.checkStates,
      ...(patch.checkStates ?? {}),
    };
    previewState = normalizeReliabilityStatus(
      { ...previewState, ...patch, checkStates: mergedCheckStates },
      false
    );
    writePreviewStatusToStorage(previewState);
    emit(previewState);
    return previewState;
  };

  return {
    isNativeAndroid: false,
    getStatus: () => previewState,
    refreshStatus() {
      previewState = readPreviewStatusFromStorage();
      emit(previewState);
      return previewState;
    },
    // Web Preview NEVER fabricates native Android permissions on Settings-button click.
    requestNotifications() {
      return previewState;
    },
    requestDisableBatteryOptimization() {
      return previewState;
    },
    openAutostartSettings() {
      return previewState;
    },
    openOemBatterySettings() {
      return previewState;
    },
    openAppPermissionsSettings() {
      return previewState;
    },
    confirmAutostartEnabled(confirmed: boolean) {
      return commitPreview({
        autostartConfirmedByUser: confirmed,
        setupCompleted: confirmed ? previewState.setupCompleted : false,
        checkStates: {
          ...previewState.checkStates,
          autostart: confirmed ? 'ACTIVE' : 'INACTIVE',
        },
      });
    },
    completeSetup() {
      if (!previewState.allRequiredReady) {
        return previewState;
      }
      return commitPreview({ setupCompleted: true });
    },
    setPreviewManufacturer(manufacturer: string) {
      const detected = detectOemDiagnosticProfile(manufacturer);
      return commitPreview({
        manufacturer,
        brand: manufacturer === 'Browser Preview' ? 'Web Simulator' : manufacturer,
        model: manufacturer === 'Browser Preview' ? 'Web Simulator' : detected.displayLabel,
        oemProfileKey: detected.key,
        oemDisplayLabel: detected.displayLabel,
        recommendedAutoStartIntent: detected.autoStartIntent,
        recommendedBatteryIntent: detected.batteryIntent,
        hasOemAutostartScreen: detected.requiresAggressiveOemAction || manufacturer === 'Browser Preview',
      });
    },
    simulatePreviewCheck(patch) {
      const nextNotifications =
        patch.notificationsEnabled !== undefined
          ? patch.notificationsEnabled
          : previewState.notificationsEnabled;
      const nextBattery =
        patch.batteryOptimizationIgnored !== undefined
          ? patch.batteryOptimizationIgnored
          : previewState.batteryOptimizationIgnored;
      const nextAutoRevoke =
        patch.autoRevokeWhitelisted !== undefined
          ? patch.autoRevokeWhitelisted
          : previewState.autoRevokeWhitelisted;

      return commitPreview({
        notificationsEnabled: nextNotifications,
        batteryOptimizationIgnored: nextBattery,
        autoRevokeWhitelisted: nextAutoRevoke,
        setupCompleted:
          nextNotifications && nextBattery && previewState.autostartConfirmedByUser
            ? previewState.setupCompleted
            : false,
        checkStates: {
          autostart: previewState.autostartConfirmedByUser ? 'ACTIVE' : 'INACTIVE',
          notifications: nextNotifications ? 'ACTIVE' : 'UNVERIFIABLE',
          batteryOptimization: nextBattery ? 'ACTIVE' : 'UNVERIFIABLE',
          autoRevoke: nextAutoRevoke ? 'ACTIVE' : 'UNVERIFIABLE',
        },
      });
    },
    resetPreviewSimulation() {
      const fresh = createDefaultPreviewStatus();
      previewState = fresh;
      writePreviewStatusToStorage(fresh);
      emit(fresh);
      return fresh;
    },
    scheduleStudentAlarm() {
      return { ok: true, exact: false };
    },
    cancelStudentAlarm() {
      // No-op in web preview
    },
    syncStudentAlarms() {
      // No-op in web preview
    },
    getStudentAlarmCapabilities() {
      return {
        isNativeAndroid: false,
        canScheduleExactAlarms: false,
        scheduledCount: 0,
      };
    },
    openExactAlarmSettings() {
      // No-op in web preview
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function getDefaultPermissionsSnapshot(
  isNativeAndroid = false
): AppPermissionsSnapshot {
  return {
    isNativeAndroid,
    androidSdk: isNativeAndroid ? 33 : 0,
    notifications: {
      state: isNativeAndroid ? 'NOT_REQUESTED' : 'UNAVAILABLE',
      granted: false,
      required: true,
    },
    location: {
      state: isNativeAndroid ? 'NOT_REQUESTED' : 'UNAVAILABLE',
      granted: false,
      required: false,
      fineGranted: false,
      coarseGranted: false,
    },
    bluetooth: {
      state: isNativeAndroid ? 'NOT_REQUESTED' : 'UNAVAILABLE',
      granted: false,
      required: false,
      supported: isNativeAndroid,
    },
    batteryOptimization: {
      state: isNativeAndroid ? 'NOT_REQUESTED' : 'UNAVAILABLE',
      granted: false,
      required: true,
    },
  };
}

export function readAppPermissionsStatus(): AppPermissionsSnapshot {
  const nativeBridge =
    typeof window !== 'undefined' ? window.__CuyaraCoreSystemBridge : undefined;
  if (!nativeBridge?.getPermissionsStatusJson) {
    return getDefaultPermissionsSnapshot(Boolean(nativeBridge));
  }
  try {
    const raw = JSON.parse(nativeBridge.getPermissionsStatusJson()) as Partial<AppPermissionsSnapshot>;
    const base = getDefaultPermissionsSnapshot(true);
    return {
      isNativeAndroid: true,
      androidSdk: typeof raw.androidSdk === 'number' ? raw.androidSdk : base.androidSdk,
      notifications: { ...base.notifications, ...raw.notifications },
      location: { ...base.location, ...raw.location },
      bluetooth: { ...base.bluetooth, ...raw.bluetooth },
      batteryOptimization: { ...base.batteryOptimization, ...raw.batteryOptimization },
    };
  } catch {
    return getDefaultPermissionsSnapshot(true);
  }
}

export function requestNativeLocationPermission(): void {
  if (typeof window !== 'undefined') {
    window.__CuyaraCoreSystemBridge?.requestLocationPermission?.();
  }
}

export function requestNativeBluetoothPermission(): void {
  if (typeof window !== 'undefined') {
    window.__CuyaraCoreSystemBridge?.requestBluetoothPermission?.();
  }
}

export function subscribeAppPermissions(
  listener: (snapshot: AppPermissionsSnapshot) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  ensureGlobalPermissionsDispatcher();
  appPermissionsSubscribers.add(listener);
  return () => {
    appPermissionsSubscribers.delete(listener);
  };
}
