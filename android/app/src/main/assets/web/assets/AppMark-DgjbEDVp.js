import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { n as PulseStatusDot } from "./StatusPrimitives-wHOcRttO.js";
import { t as createLucideIcon } from "./createLucideIcon-DrA2RNog.js";
// src/core/reliabilityBridge.ts
var PREVIEW_RELIABILITY_STORAGE_KEY = "cuyara_core_preview_reliability_setup_v1";
function detectOemDiagnosticProfile(manufacturer, brand = "") {
	const vendor = `${manufacturer} ${brand}`.toLowerCase();
	if (vendor.includes("xiaomi") || vendor.includes("redmi") || vendor.includes("poco")) return {
		key: "xiaomi",
		displayLabel: "Xiaomi / Redmi / POCO (MIUI · HyperOS)",
		autoStartIntent: "com.miui.securitycenter/.permcenter.autostart.AutoStartManagementActivity",
		batteryIntent: "com.miui.powerkeeper/.ui.HiddenAppsConfigActivity",
		requiresAggressiveOemAction: true,
		guideStepsId: [
			"Buka Setelan Mulai Otomatis lalu aktifkan sakelar untuk CUYARA Core.",
			"Buka Setelan Baterai OEM (MIUI/HyperOS) dan pilih \"Tidak ada pembatasan\" (No restrictions).",
			"Kunci kartu CUYARA Core dengan ikon gembok di layar Recent Apps agar MIUI tidak menutup Foreground Service."
		],
		guideStepsEn: [
			"Open Auto-Start settings and enable the toggle for CUYARA Core.",
			"Open OEM Battery Saver (MIUI/HyperOS) and choose \"No restrictions\".",
			"Lock the CUYARA Core card in Recent Apps so MIUI does not kill the Foreground Service."
		]
	};
	if (vendor.includes("oppo") || vendor.includes("realme") || vendor.includes("oneplus")) return {
		key: "oppo",
		displayLabel: "OPPO / Realme / OnePlus (ColorOS · OxygenOS)",
		autoStartIntent: "com.coloros.safecenter/.permission.startup.StartupAppListActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Aktifkan \"Izinkan peluncuran otomatis\" (Auto-launch) pada Pengelola Aplikasi ColorOS.", "Pada Info Aplikasi → Penggunaan Baterai, aktifkan \"Izinkan aktivitas latar belakang\"."],
		guideStepsEn: ["Enable \"Allow auto-launch\" inside ColorOS App Management.", "Under App Info → Battery Usage, enable \"Allow background activity\"."]
	};
	if (vendor.includes("vivo") || vendor.includes("iqoo")) return {
		key: "vivo",
		displayLabel: "Vivo / iQOO (FuntouchOS · OriginOS)",
		autoStartIntent: "com.iqoo.secure/.ui.phoneoptimize.BgStartUpManager",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka iManager → Manajemen Aplikasi → Mulai Otomatis dan aktifkan CUYARA Core.", "Setel konsumsi daya latar belakang ke \"Konsumsi daya latar belakang tinggi\"."],
		guideStepsEn: ["Open iManager → App Management → Autostart and enable CUYARA Core.", "Set background power consumption to \"High background power usage\"."]
	};
	if (vendor.includes("huawei") || vendor.includes("honor")) return {
		key: "huawei",
		displayLabel: "Huawei / Honor (EMUI · HarmonyOS)",
		autoStartIntent: "com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Peluncuran Aplikasi (App Launch), ubah dari Otomatis menjadi \"Kelola secara manual\".", "Aktifkan ketiga sakelar: Peluncuran otomatis, Peluncuran sekunder, dan Jalankan di latar belakang."],
		guideStepsEn: ["Open App Launch, switch from Automatic to \"Manage manually\".", "Enable all three toggles: Auto-launch, Secondary launch, and Run in background."]
	};
	if (vendor.includes("asus")) return {
		key: "asus",
		displayLabel: "Asus (Mobile Manager)",
		autoStartIntent: "com.asus.mobilemanager/.autostart.AutoStartActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Mobile Manager → Auto-start Manager lalu izinkan CUYARA Core."],
		guideStepsEn: ["Open Mobile Manager → Auto-start Manager and allow CUYARA Core."]
	};
	if (vendor.includes("samsung")) return {
		key: "samsung",
		displayLabel: "Samsung (One UI · Device Care)",
		autoStartIntent: "com.samsung.android.lool / android.settings.APPLICATION_DETAILS_SETTINGS",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Info Aplikasi → Baterai lalu pilih \"Tidak dibatasi\" (Unrestricted).", "Pastikan CUYARA Core tidak masuk daftar \"Sleeping apps\" di Device Care."],
		guideStepsEn: ["Open App Info → Battery and select \"Unrestricted\".", "Verify CUYARA Core is not listed under \"Sleeping apps\" in Device Care."]
	};
	return {
		key: "generic",
		displayLabel: "Standard Android (AOSP)",
		autoStartIntent: "android.settings.APPLICATION_DETAILS_SETTINGS",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: false,
		guideStepsId: ["Matikan optimasi baterai Android (pilih Unrestricted) dan pastikan notifikasi Foreground Service aktif."],
		guideStepsEn: ["Disable Android battery optimization (Unrestricted) and keep Foreground Service notifications active."]
	};
}
function computeAllRequiredReady(status) {
	return Boolean(status.notificationsEnabled && status.batteryOptimizationIgnored && status.autostartConfirmedByUser);
}
function shouldShowMandatorySetupGate(status) {
	if (status.isNativeAndroid) return !status.setupCompleted || !status.allRequiredReady;
	return !status.setupCompleted;
}
function createDefaultPreviewStatus() {
	const profile = detectOemDiagnosticProfile("Browser Preview");
	return {
		isNativeAndroid: false,
		manufacturer: "Browser Preview",
		brand: "Web Simulator",
		model: "Web Simulator",
		androidSdk: 33,
		oemProfileKey: profile.key,
		oemDisplayLabel: profile.displayLabel,
		recommendedAutoStartIntent: profile.autoStartIntent,
		recommendedBatteryIntent: profile.batteryIntent,
		notificationsEnabled: false,
		batteryOptimizationIgnored: false,
		autoRevokeWhitelisted: false,
		hasOemAutostartScreen: true,
		autostartConfirmedByUser: false,
		locationPermissionGranted: false,
		deviceLocationLabel: "Lokasi tidak tersedia",
		allRequiredReady: false,
		setupCompleted: false
	};
}
function normalizeReliabilityStatus(raw, fallbackIsNative) {
	const base = createDefaultPreviewStatus();
	const manufacturer = typeof raw?.manufacturer === "string" && raw.manufacturer.trim() ? raw.manufacturer : base.manufacturer;
	const brand = typeof raw?.brand === "string" ? raw.brand : "";
	const detectedProfile = detectOemDiagnosticProfile(manufacturer, brand);
	const notificationsEnabled = Boolean(raw?.notificationsEnabled);
	const batteryOptimizationIgnored = Boolean(raw?.batteryOptimizationIgnored);
	const autostartConfirmedByUser = Boolean(raw?.autostartConfirmedByUser);
	const allRequiredReady = computeAllRequiredReady({
		notificationsEnabled,
		batteryOptimizationIgnored,
		autostartConfirmedByUser
	});
	return {
		isNativeAndroid: typeof raw?.isNativeAndroid === "boolean" ? raw.isNativeAndroid : fallbackIsNative,
		manufacturer,
		brand: brand || base.brand,
		model: typeof raw?.model === "string" ? raw.model : base.model,
		androidSdk: typeof raw?.androidSdk === "number" && Number.isFinite(raw.androidSdk) ? raw.androidSdk : base.androidSdk,
		oemProfileKey: raw?.oemProfileKey ?? detectedProfile.key,
		oemDisplayLabel: typeof raw?.oemDisplayLabel === "string" && raw.oemDisplayLabel.trim() ? raw.oemDisplayLabel : detectedProfile.displayLabel,
		recommendedAutoStartIntent: typeof raw?.recommendedAutoStartIntent === "string" && raw.recommendedAutoStartIntent.trim() ? raw.recommendedAutoStartIntent : detectedProfile.autoStartIntent,
		recommendedBatteryIntent: typeof raw?.recommendedBatteryIntent === "string" && raw.recommendedBatteryIntent.trim() ? raw.recommendedBatteryIntent : detectedProfile.batteryIntent,
		notificationsEnabled,
		batteryOptimizationIgnored,
		autoRevokeWhitelisted: Boolean(raw?.autoRevokeWhitelisted),
		hasOemAutostartScreen: typeof raw?.hasOemAutostartScreen === "boolean" ? raw.hasOemAutostartScreen : detectedProfile.requiresAggressiveOemAction || true,
		autostartConfirmedByUser,
		locationPermissionGranted: Boolean(raw?.locationPermissionGranted),
		deviceLocationLabel: typeof raw?.deviceLocationLabel === "string" && raw.deviceLocationLabel.trim() ? raw.deviceLocationLabel.trim() : "Lokasi tidak tersedia",
		allRequiredReady,
		setupCompleted: Boolean(raw?.setupCompleted) && allRequiredReady
	};
}
function readPreviewStatusFromStorage() {
	const fallback = createDefaultPreviewStatus();
	if (typeof window === "undefined" || !window.localStorage) return fallback;
	try {
		const raw = window.localStorage.getItem(PREVIEW_RELIABILITY_STORAGE_KEY);
		if (!raw) return fallback;
		return normalizeReliabilityStatus({
			...JSON.parse(raw),
			isNativeAndroid: false
		}, false);
	} catch {
		return fallback;
	}
}
function writePreviewStatusToStorage(status) {
	if (typeof window === "undefined" || !window.localStorage) return;
	try {
		window.localStorage.setItem(PREVIEW_RELIABILITY_STORAGE_KEY, JSON.stringify(status));
	} catch {}
}
function createSystemReliabilityBridge() {
	const nativeBridge = typeof window !== "undefined" ? window.__CuyaraCoreSystemBridge : void 0;
	const listeners = /* @__PURE__ */ new Set();
	const emit = (next) => {
		listeners.forEach((listener) => listener(next));
	};
	if (nativeBridge) {
		const parseNativeJson = (json) => {
			try {
				return normalizeReliabilityStatus(JSON.parse(json), true);
			} catch {
				return normalizeReliabilityStatus({ isNativeAndroid: true }, true);
			}
		};
		const getStatus = () => parseNativeJson(nativeBridge.getReliabilityStatusJson());
		if (typeof window !== "undefined") window.__cuyaraOnReliabilityChanged = (rawStatus) => {
			emit(normalizeReliabilityStatus(rawStatus, true));
		};
		return {
			isNativeAndroid: true,
			getStatus,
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
			confirmAutostartEnabled(confirmed) {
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
					const res = JSON.parse(nativeBridge.scheduleStudentAlarm(descriptor.alarmId, descriptor.title, descriptor.body, descriptor.triggerAtMs, descriptor.category, descriptor.accountId || "default"));
					return {
						ok: Boolean(res.ok),
						exact: res.exact
					};
				} catch {
					return { ok: false };
				}
			},
			cancelStudentAlarm(alarmId) {
				nativeBridge.cancelStudentAlarm?.(alarmId);
			},
			syncStudentAlarms(descriptors, accountId = "default") {
				nativeBridge.syncStudentAlarmsJson?.(JSON.stringify(descriptors), accountId);
			},
			getStudentAlarmCapabilities() {
				try {
					const raw = nativeBridge.getStudentAlarmCapabilitiesJson?.();
					if (raw) {
						const parsed = JSON.parse(raw);
						return {
							isNativeAndroid: true,
							canScheduleExactAlarms: Boolean(parsed.canScheduleExactAlarms),
							scheduledCount: Number(parsed.scheduledCount) || 0
						};
					}
				} catch {}
				return {
					isNativeAndroid: true,
					canScheduleExactAlarms: false,
					scheduledCount: 0
				};
			},
			openExactAlarmSettings() {
				nativeBridge.openExactAlarmSettings?.();
			},
			subscribe(listener) {
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			}
		};
	}
	let previewState = readPreviewStatusFromStorage();
	const commitPreview = (patch) => {
		previewState = normalizeReliabilityStatus({
			...previewState,
			...patch
		}, false);
		writePreviewStatusToStorage(previewState);
		emit(previewState);
		return previewState;
	};
	return {
		isNativeAndroid: false,
		getStatus: () => previewState,
		requestNotifications() {
			return commitPreview({ notificationsEnabled: true });
		},
		requestDisableBatteryOptimization() {
			return commitPreview({ batteryOptimizationIgnored: true });
		},
		openAutostartSettings() {
			return previewState;
		},
		openOemBatterySettings() {
			return commitPreview({ batteryOptimizationIgnored: true });
		},
		openAppPermissionsSettings() {
			return commitPreview({ autoRevokeWhitelisted: true });
		},
		confirmAutostartEnabled(confirmed) {
			return commitPreview({
				autostartConfirmedByUser: confirmed,
				setupCompleted: confirmed ? previewState.setupCompleted : false
			});
		},
		completeSetup() {
			if (!previewState.allRequiredReady) return previewState;
			return commitPreview({ setupCompleted: true });
		},
		setPreviewManufacturer(manufacturer) {
			const detected = detectOemDiagnosticProfile(manufacturer);
			return commitPreview({
				manufacturer,
				brand: manufacturer,
				oemProfileKey: detected.key,
				oemDisplayLabel: detected.displayLabel,
				recommendedAutoStartIntent: detected.autoStartIntent,
				recommendedBatteryIntent: detected.batteryIntent,
				hasOemAutostartScreen: detected.requiresAggressiveOemAction
			});
		},
		scheduleStudentAlarm() {
			return {
				ok: true,
				exact: false
			};
		},
		cancelStudentAlarm() {},
		syncStudentAlarms() {},
		getStudentAlarmCapabilities() {
			return {
				isNativeAndroid: false,
				canScheduleExactAlarms: false,
				scheduledCount: 0
			};
		},
		openExactAlarmSettings() {},
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		}
	};
}
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var User = createLucideIcon("user", [["path", {
	d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2",
	key: "975kel"
}], ["circle", {
	cx: "12",
	cy: "7",
	r: "4",
	key: "17ys0d"
}]]);
// src/components/AppMark.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var AppMark = ({ size = 32, glow = false, pulseActive = false, pulseTone = "warning", className = "" }) => {
	const gradId = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: `relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#10B981]/50 bg-[#070B12] ${glow ? "shadow-[0_0_28px_rgba(16,185,129,0.28)]" : ""} ${className}`,
		style: {
			width: size,
			height: size
		},
		"aria-hidden": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
			viewBox: "0 0 40 40",
			width: Math.round(size * .78),
			height: Math.round(size * .78),
			fill: "none",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("linearGradient", {
					id: gradId,
					x1: "6",
					y1: "6",
					x2: "34",
					y2: "34",
					gradientUnits: "userSpaceOnUse",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
							offset: "0%",
							stopColor: "#34D399"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
							offset: "55%",
							stopColor: "#10B981"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
							offset: "100%",
							stopColor: "#06B6D4"
						})
					]
				}) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "20",
					cy: "20",
					r: "12",
					stroke: `url(#${gradId})`,
					strokeWidth: "3.2",
					strokeDasharray: "16 6",
					strokeLinecap: "round"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M11.5 20C13.8 15.8 16.7 14 20 14C23.3 14 26.2 15.8 28.5 20C26.2 24.2 23.3 26 20 26C16.7 26 13.8 24.2 11.5 20Z",
					stroke: "#F1F5F9",
					strokeWidth: "1.9",
					strokeLinejoin: "round"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "20",
					cy: "20",
					r: "2.7",
					fill: pulseActive ? "#22D3EE" : "#10B981",
					className: pulseActive ? "cuyara-mark-pulse" : void 0
				})
			]
		}), pulseActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PulseStatusDot, {
			active: true,
			tone: pulseTone,
			size: "sm",
			className: "absolute right-0.5 top-0.5 ring-2 ring-[#070B12] rounded-full"
		})]
	});
};
export { detectOemDiagnosticProfile as a, createSystemReliabilityBridge as i, User as n, shouldShowMandatorySetupGate as o, createDefaultPreviewStatus as r, AppMark as t };
