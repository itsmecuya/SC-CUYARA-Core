import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAllRequiredReady,
  createDefaultPreviewStatus,
  createSystemReliabilityBridge,
  detectOemDiagnosticProfile,
  normalizeReliabilityStatus,
  shouldShowMandatorySetupGate,
} from './reliabilityBridge';

test('computeAllRequiredReady requires notifications, battery exemption, and autostart confirmation', () => {
  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: true,
    }),
    true
  );

  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: false,
      autostartConfirmedByUser: true,
    }),
    false
  );

  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: false,
    }),
    false
  );
});

test('shouldShowMandatorySetupGate enforces native Android requirements even if setupCompleted flag was stale', () => {
  const incompleteNative = normalizeReliabilityStatus(
    {
      isNativeAndroid: true,
      notificationsEnabled: true,
      batteryOptimizationIgnored: false,
      autostartConfirmedByUser: true,
      setupCompleted: true,
    },
    true
  );

  assert.equal(incompleteNative.allRequiredReady, false);
  assert.equal(incompleteNative.setupCompleted, false);
  assert.equal(shouldShowMandatorySetupGate(incompleteNative), true);

  const readyNative = normalizeReliabilityStatus(
    {
      isNativeAndroid: true,
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: true,
      setupCompleted: true,
    },
    true
  );

  assert.equal(readyNative.allRequiredReady, true);
  assert.equal(shouldShowMandatorySetupGate(readyNative), false);
});

test('detectOemDiagnosticProfile identifies Xiaomi/Redmi, OPPO, Samsung, and Generic Android intents', () => {
  const redmi = detectOemDiagnosticProfile('Xiaomi', 'Redmi');
  assert.equal(redmi.key, 'xiaomi');
  assert.equal(redmi.requiresAggressiveOemAction, true);
  assert.match(redmi.autoStartIntent, /AutoStartManagementActivity/);
  assert.match(redmi.batteryIntent, /HiddenAppsConfigActivity/);

  const oppo = detectOemDiagnosticProfile('OPPO');
  assert.equal(oppo.key, 'oppo');
  assert.match(oppo.autoStartIntent, /StartupAppListActivity/);

  const samsung = detectOemDiagnosticProfile('samsung');
  assert.equal(samsung.key, 'samsung');

  const generic = detectOemDiagnosticProfile('Google', 'Pixel');
  assert.equal(generic.key, 'generic');
  assert.equal(generic.requiresAggressiveOemAction, false);
});

test('preview reliability adapter transitions through all required permissions and switches OEM preview profile', () => {
  const adapter = createSystemReliabilityBridge();
  assert.equal(adapter.isNativeAndroid, false);

  const initial = createDefaultPreviewStatus();
  assert.equal(initial.allRequiredReady, false);

  const redmiPreview = adapter.setPreviewManufacturer?.('Xiaomi Redmi');
  assert.equal(redmiPreview?.oemProfileKey, 'xiaomi');
  assert.match(redmiPreview?.recommendedAutoStartIntent ?? '', /com\.miui\.securitycenter/);

  adapter.requestNotifications();
  adapter.requestDisableBatteryOptimization();
  adapter.openAppPermissionsSettings();
  const notCompletedYet = adapter.completeSetup();
  assert.equal(notCompletedYet.setupCompleted, false);

  adapter.confirmAutostartEnabled(true);
  const completed = adapter.completeSetup();
  assert.equal(completed.allRequiredReady, true);
  assert.equal(completed.autoRevokeWhitelisted, true);
  assert.equal(completed.setupCompleted, true);
});

test('student alarm adapter handles web fallback and delegates cleanly to native Android bridge when present', () => {
  const previewAdapter = createSystemReliabilityBridge();
  const previewCaps = previewAdapter.getStudentAlarmCapabilities();
  assert.equal(previewCaps.isNativeAndroid, false);
  assert.equal(previewCaps.canScheduleExactAlarms, false);

  const fallbackRes = previewAdapter.scheduleStudentAlarm({
    alarmId: 'asg-1',
    title: 'Tugas Algoritma',
    body: 'Kumpul besok',
    triggerAtMs: Date.now() + 60_000,
    category: 'ASSIGNMENT',
    accountId: 'default',
  });
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.exact, false);
  assert.equal(previewAdapter.getStudentAlarmCapabilities().scheduledCount, 0);

  previewAdapter.cancelStudentAlarm('asg-1');
  assert.equal(previewAdapter.getStudentAlarmCapabilities().scheduledCount, 0);

  // Simulate native Android WebView bridge object
  const prevWindow = (globalThis as { window?: unknown }).window;
  const calls: string[] = [];
  (globalThis as { window?: unknown }).window = {
    __CuyaraCoreSystemBridge: {
      getReliabilityStatusJson: () =>
        JSON.stringify({
          isNativeAndroid: true,
          notificationsEnabled: true,
          batteryOptimizationIgnored: true,
          autostartConfirmedByUser: true,
          setupCompleted: true,
        }),
      requestNotifications: () => {},
      requestDisableBatteryOptimization: () => {},
      openAutostartSettings: () => {},
      openOemBatterySettings: () => {},
      openAppPermissionsSettings: () => {},
      confirmAutostartEnabled: () => '{}',
      completeSetup: () => '{}',
      scheduleStudentAlarm: (id: string, _t: string, _b: string, _ts: number, _cat: string, acc: string) => {
        calls.push(`schedule:${id}:${acc}`);
        return JSON.stringify({ ok: true, exact: true });
      },
      cancelStudentAlarm: (id: string) => {
        calls.push(`cancel:${id}`);
        return JSON.stringify({ ok: true });
      },
      syncStudentAlarmsJson: (json: string, acc: string) => {
        const list = JSON.parse(json) as Array<{ alarmId: string }>;
        calls.push(`sync:${list.length}:${acc}`);
        return JSON.stringify({ synced: list.length });
      },
      getStudentAlarmCapabilitiesJson: () =>
        JSON.stringify({ isNativeAndroid: true, canScheduleExactAlarms: true, scheduledCount: 2 }),
      openExactAlarmSettings: () => {
        calls.push('openExactAlarmSettings');
      },
    },
  };

  try {
    const nativeAdapter = createSystemReliabilityBridge();
    assert.equal(nativeAdapter.isNativeAndroid, true);
    const nativeRes = nativeAdapter.scheduleStudentAlarm({
      alarmId: 'asg-99',
      title: 'Kuis Basdat',
      body: 'Siapkan SQL',
      triggerAtMs: Date.now() + 120_000,
      category: 'ASSIGNMENT',
      accountId: 'bot-campus',
    });
    assert.equal(nativeRes.ok, true);
    assert.equal(nativeRes.exact, true);

    nativeAdapter.syncStudentAlarms(
      [
        {
          alarmId: 'asg-1',
          title: 'T1',
          body: 'B1',
          triggerAtMs: Date.now() + 1000,
          category: 'ASSIGNMENT',
          accountId: 'bot-campus',
        },
        {
          alarmId: 'asg-2',
          title: 'T2',
          body: 'B2',
          triggerAtMs: Date.now() + 2000,
          category: 'ASSIGNMENT',
          accountId: 'bot-campus',
        },
      ],
      'bot-campus'
    );
    nativeAdapter.cancelStudentAlarm('asg-99');
    nativeAdapter.openExactAlarmSettings();

    const nativeCaps = nativeAdapter.getStudentAlarmCapabilities();
    assert.equal(nativeCaps.isNativeAndroid, true);
    assert.equal(nativeCaps.canScheduleExactAlarms, true);
    assert.equal(nativeCaps.scheduledCount, 2);

    assert.deepEqual(calls, [
      'schedule:asg-99:bot-campus',
      'sync:2:bot-campus',
      'cancel:asg-99',
      'openExactAlarmSettings',
    ]);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

