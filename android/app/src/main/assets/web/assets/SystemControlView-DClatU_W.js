import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-mJTYOpsk.js";
import { E as onMediaTicketChange, M as setOwnerReauthToken, N as setOwnerToken, a as ensureMediaTicket, n as buildAuthenticatedMediaUrl, o as getApiUrl, r as clearOwnerSecurityTokens, s as getAuthHeaders, v as isRemoteBrowserClient, z as backendReliability } from "./apiBase-BYb2wMRv.js";
import { $ as Globe, A as SlidersVertical, B as Power, Bt as readAppPermissionsStatus, Ct as DEFAULT_CORE_PREFERENCES, E as Terminal, Ht as requestNativeLocationPermission, I as RotateCw, K as Lock, L as RotateCcw, Mt as DEFAULT_AUTOREADSTORY_CONFIG, N as ShieldAlert, Ot as controlApiClient, P as Settings, R as RefreshCw, Rt as createSystemReliabilityBridge, S as Wifi, St as Activity, T as Thermometer, Ut as subscribeAppPermissions, V as PlugZap, Vt as requestNativeBluetoothPermission, X as KeyRound, Z as Info, _ as CoreStatTile, _t as Bell, ct as ExternalLink, dt as Cpu, f as CoreActionButton, ft as Copy, g as CoreSectionHeader, h as CoreErrorBanner, i as formatIndonesianTimeOnly, j as ShieldCheck, k as Smartphone, lt as Download, m as CoreEmptyState, n as formatIndonesianDateTime, ot as Eye, p as CoreCard, q as LifeBuoy, rt as FolderLock, st as EyeOff, v as CoreStatusTag, y as ConfirmActionModal, yt as BatteryCharging } from "./index-DlUPVzky.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as Search } from "./search-BBe3CeKO.js";
import { t as Shield } from "./shield-B-Hv5zUu.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as Share2 } from "./share-2-MZtnKLQF.js";
import { t as Upload } from "./upload-vm91JJlE.js";
import { t as QrCode } from "./qr-code-C7CT17JT.js";
import { t as Trash2 } from "./trash-2-C48vnnli.js";
import { t as WifiOff } from "./wifi-off-DKqUA086.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
import { t as ChartColumn } from "./chart-column-jgL3yQdJ.js";
import { t as Clock } from "./clock-D67shP_E.js";
import { t as Image } from "./image-ozqALbc_.js";
import { t as X } from "./x-D50sVOrZ.js";
import { t as Save } from "./save-DHvXHLz_.js";
import { t as Bluetooth } from "./bluetooth-BHAeL3O_.js";
import { t as MapPin } from "./map-pin-B53JI5V4.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ChevronDown = createLucideIcon("chevron-down", [["path", {
	d: "m6 9 6 6 6-6",
	key: "qrunsl"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ChevronUp = createLucideIcon("chevron-up", [["path", {
	d: "m18 15-6-6-6 6",
	key: "153udz"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileCheck2 = createLucideIcon("file-check-2", [
	["path", {
		d: "M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4",
		key: "1pf5j1"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "m3 15 2 2 4-4",
		key: "1lhrkk"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var GitCommitHorizontal = createLucideIcon("git-commit-horizontal", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "3",
		key: "1v7zrd"
	}],
	["line", {
		x1: "3",
		x2: "9",
		y1: "12",
		y2: "12",
		key: "1dyftd"
	}],
	["line", {
		x1: "15",
		x2: "21",
		y1: "12",
		y2: "12",
		key: "oup4p8"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Webhook = createLucideIcon("webhook", [
	["path", {
		d: "M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2",
		key: "q3hayz"
	}],
	["path", {
		d: "m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06",
		key: "1go1hn"
	}],
	["path", {
		d: "m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8",
		key: "qlwsc0"
	}]
]);
// src/components/ActivityRecoveryPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ActivityMonitorSection = ({ language = "id", logs, analytics, systemMonitor, onRefreshAnalytics }) => {
	const isId = language === "id";
	const [query, setQuery] = import_react.useState("");
	const [levelFilter, setLevelFilter] = import_react.useState("ALL");
	const [categoryFilter, setCategoryFilter] = import_react.useState("ALL");
	const [selectedEvent, setSelectedEvent] = import_react.useState(null);
	const [refreshing, setRefreshing] = import_react.useState(false);
	const categories = import_react.useMemo(() => {
		const set = /* @__PURE__ */ new Set();
		for (const entry of logs) set.add(entry.category);
		return Array.from(set).sort();
	}, [logs]);
	const filteredEvents = import_react.useMemo(() => {
		const needle = query.trim().toLowerCase();
		return [...logs].reverse().filter((entry) => {
			if (levelFilter !== "ALL" && entry.severity !== levelFilter) return false;
			if (categoryFilter !== "ALL" && entry.category !== categoryFilter) return false;
			if (!needle) return true;
			return entry.message.toLowerCase().includes(needle) || entry.category.toLowerCase().includes(needle);
		}).slice(0, 120);
	}, [
		logs,
		query,
		levelFilter,
		categoryFilter
	]);
	const handleRefresh = async () => {
		if (!onRefreshAnalytics) return;
		setRefreshing(true);
		try {
			await onRefreshAnalytics();
		} finally {
			setRefreshing(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
				title: isId ? "Ringkasan Aktivitas Nyata Runtime" : "Observed Runtime Activity Summary",
				subtitle: isId ? "Statistik aktivitas teramati langsung oleh engine WhatsApp dan modul otomasi — tidak menggunakan angka simulasi." : "Real observed activity metrics recorded by WhatsApp and automation engines.",
				action: onRefreshAnalytics ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
					size: "sm",
					variant: "telemetry",
					loading: refreshing,
					icon: /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3.5 w-3.5" }),
					onClick: () => void handleRefresh(),
					children: isId ? "Segarkan" : "Refresh"
				}) : void 0
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Pesan Masuk" : "Incoming",
						value: analytics?.messagesIn ?? 0,
						tone: "cyan"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Story Terbaca" : "Stories Read",
						value: analytics?.storiesRead ?? 0,
						tone: "emerald"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Auto Reply" : "Auto Replies",
						value: analytics?.autoRepliesSent ?? 0
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Workflow / Tugas" : "Workflows",
						value: analytics?.workflowsExecuted ?? 0
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Pesan Dihapus" : "Deleted Captured",
						value: analytics?.antiDeleteTriggered ?? 0,
						tone: "warning"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
						label: isId ? "Error Runtime" : "Runtime Errors",
						value: analytics?.errorsCount ?? 0
					})
				]
			}),
			systemMonitor ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
				className: "mt-3 text-xs text-[#94A3B8]",
				children: [
					isId ? "Status Worker:" : "Worker Status:",
					" ",
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "font-mono text-[#22D3EE]",
						children: systemMonitor.powerThermal?.thermalState ?? "NORMAL"
					}),
					" ",
					"·",
					" ",
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "font-mono",
						children: [
							"RSS ",
							systemMonitor.memoryRssMb,
							" MB · Queue",
							" ",
							(systemMonitor.performance?.queues.story.pending ?? 0) + (systemMonitor.performance?.queues.media.pending ?? 0) + (systemMonitor.performance?.queues.background.pending ?? 0)
						]
					})
				]
			}) : null
		] }), /* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
				title: isId ? "Aliran Aktivitas & Event Inspector" : "Activity Stream & Event Inspector",
				subtitle: isId ? "Cari berdasarkan kata kunci, kategori modul, atau tingkat keparahan." : "Filter by keyword, module category, or severity."
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-4 flex flex-wrap items-center gap-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "relative flex-1 min-w-[200px]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
							className: "pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "search",
							value: query,
							onChange: (e) => setQuery(e.target.value),
							placeholder: isId ? "Cari aktivitas atau kategori..." : "Search activity or category...",
							className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] py-2 pl-9 pr-3 text-xs text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						value: categoryFilter,
						onChange: (e) => setCategoryFilter(e.target.value),
						"aria-label": isId ? "Filter kategori aktivitas" : "Filter activity category",
						className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "ALL",
							children: isId ? "Semua Kategori" : "All Categories"
						}), categories.map((cat) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: cat,
							children: cat
						}, cat))]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5 text-xs",
						children: [
							"ALL",
							"INFO",
							"SUCCESS",
							"WARN",
							"ERROR"
						].map((lvl) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setLevelFilter(lvl),
							className: `rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap ${levelFilter === lvl ? "bg-[#06B6D4] text-[#042F2E]" : "text-[#94A3B8] hover:text-[#F1F5F9]"}`,
							children: lvl
						}, lvl))
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "mt-4",
				children: filteredEvents.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreEmptyState, {
					title: isId ? "Belum Ada Aktivitas Cocok" : "No Matching Events",
					description: isId ? "Belum ada event pada kategori atau filter yang dipilih." : "No events matched the selected filters."
				}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 gap-4 lg:grid-cols-12",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "lg:col-span-7 max-h-96 overflow-y-auto rounded-xl border border-[#1E293B] bg-[#070B12] divide-y divide-[#1E293B]",
						children: filteredEvents.map((ev) => {
							const active = selectedEvent?.id === ev.id;
							const levelCls = ev.severity === "ERROR" ? "text-[#FB7185]" : ev.severity === "WARN" ? "text-[#FBBF24]" : ev.severity === "SUCCESS" ? "text-[#34D399]" : "text-[#22D3EE]";
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setSelectedEvent(ev),
								className: `w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 ${active ? "bg-[#131D2E]" : "hover:bg-[#0E1523]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2 text-[11px] font-mono",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `font-semibold ${levelCls}`,
												children: ev.severity
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[#64748B]",
												children: "·"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[#94A3B8]",
												children: ev.category
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[#F1F5F9] line-clamp-2 break-words",
										children: ev.message
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[10px] text-[#64748B] shrink-0 tabular-nums",
									children: formatIndonesianTimeOnly(ev.timestampMs)
								})]
							}, ev.id);
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#070B12] p-4",
						children: selectedEvent ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-3 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 border-b border-[#1E293B] pb-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-[#F1F5F9]",
										children: isId ? "Detail Event" : "Event Detail"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[#22D3EE]",
										children: selectedEvent.category
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs leading-relaxed text-[#CBD5E1] break-words",
									children: selectedEvent.message
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
									className: "space-y-1 font-mono text-[11px] text-[#94A3B8]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", { children: "Level:" }), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[#F1F5F9]",
												children: selectedEvent.severity
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", { children: "Timestamp:" }), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[#F1F5F9]",
												children: formatIndonesianDateTime(selectedEvent.timestampMs)
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", { children: "Event ID:" }), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[#64748B] truncate max-w-[180px]",
												children: selectedEvent.id
											})]
										})
									]
								})
							]
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex h-full min-h-[140px] items-center justify-center text-center text-xs text-[#64748B]",
							children: isId ? "Ketuk salah satu baris aktivitas untuk melihat detail lengkap." : "Select an activity row to inspect full details."
						})
					})]
				})
			})
		] })]
	});
};
var ErrorRecoveryCenterSection = ({ language = "id", botInfo, localRuntimeStatus, reliabilitySnap, pluginSnapshot, onProbeBackend, onReconnectWhatsApp, onRestartLocalRuntime, onOpenMigration }) => {
	const isId = language === "id";
	const [busyAction, setBusyAction] = import_react.useState(null);
	const [actionResult, setActionResult] = import_react.useState(null);
	const [actionError, setActionError] = import_react.useState(null);
	const failedPlugins = import_react.useMemo(() => (pluginSnapshot?.plugins ?? []).filter((p) => Boolean(p.lastError)), [pluginSnapshot]);
	const latestErrorMessage = localRuntimeStatus?.lastError || reliabilitySnap.lastError?.message || botInfo.lastError || failedPlugins[0]?.lastError || null;
	const affectedComponent = localRuntimeStatus?.lastError ? "Android Embedded Node.js Runtime" : reliabilitySnap.lastError?.endpoint ? `API Bridge (${reliabilitySnap.lastError.endpoint})` : botInfo.lastError ? "WhatsApp Transport (Baileys)" : failedPlugins[0] ? `OpenPluginHost (${failedPlugins[0].name})` : isId ? "Semua Komponen Normal" : "All Components Nominal";
	const handleProbe = async () => {
		setBusyAction("probe");
		setActionResult(null);
		setActionError(null);
		try {
			await onProbeBackend();
			setActionResult(isId ? "Probe & sinkronisasi runtime selesai." : "Runtime probe & sync completed.");
		} catch (err) {
			setActionError(err instanceof Error ? err.message : isId ? "Probe backend gagal dijalankan." : "Backend probe failed.");
		} finally {
			setBusyAction(null);
		}
	};
	const handleReconnect = async () => {
		setBusyAction("reconnect");
		setActionResult(null);
		setActionError(null);
		try {
			await onReconnectWhatsApp();
			setActionResult(isId ? "Permintaan reconnect WhatsApp dikirim ke runtime." : "WhatsApp reconnect dispatched.");
		} catch (err) {
			setActionError(err instanceof Error ? err.message : isId ? "Permintaan reconnect WhatsApp gagal dikirim." : "Failed to dispatch WhatsApp reconnect.");
		} finally {
			setBusyAction(null);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
					title: isId ? "Pusat Error & Pemulihan Sistem" : "Error & System Recovery Center",
					subtitle: isId ? "Pantau insiden terbaru, komponen terdampak, riwayat reconnect, dan jalankan pemulihan terpandu tanpa kehilangan sesi atau konfigurasi." : "Monitor active errors, affected subsystems, reconnect attempts, and run safe recovery actions.",
					action: /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
						tone: latestErrorMessage ? "warning" : "emerald",
						label: latestErrorMessage ? isId ? "Perlu Perhatian" : "Attention Needed" : "Nominal"
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
							label: isId ? "Komponen Terdampak" : "Affected Subsystem",
							value: affectedComponent,
							tone: latestErrorMessage ? "warning" : "emerald",
							mono: false
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
							label: isId ? "Status Reconnect WA" : "WA Reconnect Status",
							value: `${botInfo.reconnectRecoveryStatus ?? "IDLE"} (#${botInfo.reconnectAttempts ?? 0}${botInfo.networkState ? ` · ${botInfo.networkState}` : ""})`,
							tone: "cyan"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
							label: isId ? "Insiden API Tercatat" : "Recorded API Failures",
							value: reliabilitySnap.diagnostics.filter((d) => d.lifecycleState !== "READY").length,
							tone: reliabilitySnap.diagnostics.length > 0 ? "warning" : "neutral"
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]",
							children: [latestErrorMessage ? /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 text-[#FBBF24]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[#34D399]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Diagnosa Insiden Terakhir" : "Latest Incident Diagnosis" })]
						}), reliabilitySnap.lastError?.correlationId ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "font-mono text-[11px] text-[#64748B]",
							children: ["id:", reliabilitySnap.lastError.correlationId]
						}) : null]
					}), latestErrorMessage ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1.5 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[#FB7185] font-mono break-words",
							children: latestErrorMessage
						}), reliabilitySnap.lastError?.recoveryAction ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-[#94A3B8]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[#F1F5F9]",
									children: "Rekomendasi:"
								}),
								" ",
								reliabilitySnap.lastError.recoveryAction
							]
						}) : null]
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[#94A3B8]",
						children: isId ? "Tidak ada error aktif terdeteksi pada runtime lokal, bridge API, maupun socket WhatsApp." : "No active errors detected across local runtime, API bridge, or WhatsApp socket."
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 flex flex-wrap items-center gap-2.5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "primary",
							loading: busyAction === "probe",
							icon: /* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "h-4 w-4" }),
							onClick: () => void handleProbe(),
							children: isId ? "Probe & Pulihkan Bridge" : "Probe & Recover Bridge"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "telemetry",
							loading: busyAction === "reconnect",
							icon: /* @__PURE__ */ import_jsx_runtime.jsx(Wifi, { className: "h-4 w-4" }),
							onClick: () => void handleReconnect(),
							children: isId ? "Reconnect WhatsApp" : "Reconnect WhatsApp"
						}),
						onRestartLocalRuntime ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "secondary",
							icon: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-4 w-4" }),
							onClick: onRestartLocalRuntime,
							children: isId ? "Restart Runtime Lokal" : "Restart Local Runtime"
						}) : null,
						onOpenMigration ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "ghost",
							onClick: onOpenMigration,
							children: isId ? "Buka Migrasi & Cadangan →" : "Open Migration & Backups →"
						}) : null
					]
				}),
				actionResult ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-3 text-xs text-[#34D399] font-medium",
					children: actionResult
				}) : null,
				actionError ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-3 text-xs text-[#FB7185] font-medium",
					children: actionError
				}) : null
			] }),
			failedPlugins.length > 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
				title: isId ? "Plugin Dengan Error" : "Errored Plugins",
				subtitle: isId ? "OpenPluginHost mengisolasi error plugin agar runtime utama tetap berjalan." : "OpenPluginHost isolates plugin errors from the core WhatsApp runtime."
			}), /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
				className: "mt-3 divide-y divide-[#1E293B]",
				children: failedPlugins.map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
					className: "py-2.5 flex items-start gap-2.5 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(PlugZap, { className: "h-4 w-4 text-[#FB7185] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "font-semibold text-[#F1F5F9]",
							children: [
								p.name,
								" (",
								p.id,
								")"
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-mono text-[11px] text-[#FB7185] break-words",
							children: p.lastError
						})]
					})]
				}, p.id))
			})] }) : null,
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, { title: isId ? "Riwayat Trace Kegagalan & Auto-Retry API" : "API Failure & Recovery Trace" }), reliabilitySnap.diagnostics.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "mt-4",
				children: /* @__PURE__ */ import_jsx_runtime.jsx(CoreEmptyState, {
					title: isId ? "Belum Ada Insiden Tercatat" : "No Recorded Incidents",
					description: isId ? "Semua permintaan ke backend lokal merespons dengan sehat pada sesi ini." : "All backend requests succeeded during this session."
				})
			}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "mt-4 rounded-xl border border-[#1E293B] bg-[#070B12] divide-y divide-[#1E293B]",
				children: reliabilitySnap.diagnostics.slice(0, 15).map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "p-3 text-xs space-y-1",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "inline-flex items-center gap-1.5 font-mono text-[11px]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: `h-3.5 w-3.5 shrink-0 ${item.lifecycleState === "READY" ? "text-[#34D399]" : "text-[#FB7185]"}` }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[#F1F5F9]",
									children: [
										item.domain,
										" ",
										item.endpoint
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[10px] text-[#64748B]",
								children: item.localTime
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[#94A3B8]",
							children: item.message
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "font-mono text-[10px] text-[#64748B]",
							children: [
								item.category,
								" · id:",
								item.correlationId,
								item.recoveryAction ? ` · ${item.recoveryAction}` : ""
							]
						})
					]
				}, item.id))
			})] })
		]
	});
};
// src/components/CoreSettingsPanel.tsx
var CoreSettingsPanel = ({ language = "id", preferences, onUpdatePreferences, onResetPreferences, config, onUpdateConfig, onOpenTechnicalDrawer, onOpenMigrationTab, onOpenDiagnostics, onOpenAbout }) => {
	const isId = language === "id";
	const [savingConfig, setSavingConfig] = import_react.useState(false);
	const [ownerNotifyNumberDraft, setOwnerNotifyNumberDraft] = import_react.useState(config.reconnectNotifyOwnerNumber ?? "");
	const [developerNotifyNumberDraft, setDeveloperNotifyNumberDraft] = import_react.useState(config.reconnectNotifyDeveloperNumber ?? "");
	const [notifySavedMsg, setNotifySavedMsg] = import_react.useState(null);
	const applyBackendPatch = async (patch) => {
		setSavingConfig(true);
		try {
			await onUpdateConfig(patch);
		} finally {
			setSavingConfig(false);
		}
	};
	const handleSaveReconnectTargets = async (e) => {
		e.preventDefault();
		setNotifySavedMsg(null);
		await applyBackendPatch({
			reconnectNotifyOwnerNumber: ownerNotifyNumberDraft.replace(/\D/g, ""),
			reconnectNotifyDeveloperNumber: developerNotifyNumberDraft.replace(/\D/g, "")
		});
		setNotifySavedMsg(isId ? "Target notifikasi reconnect berhasil disimpan." : "Reconnect notification targets saved.");
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
					title: isId ? "Pengalaman Control Center (Pemula vs Lanjutan)" : "Control Center Experience (Beginner vs Advanced)",
					subtitle: isId ? "Preferensi tampilan tersimpan lokal di browser/WebView tanpa menyentuh sesi WhatsApp atau kredensial." : "Interface preferences are saved locally without storing WhatsApp sessions or credentials.",
					action: /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
						size: "sm",
						variant: "ghost",
						icon: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" }),
						onClick: onResetPreferences,
						children: isId ? "Reset Preferensi UI" : "Reset UI Prefs"
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2",
					children: [{
						mode: "BEGINNER",
						title: isId ? "Beginner Guided Mode (Rekomendasi)" : "Beginner Guided Mode",
						desc: isId ? "Bahasa sederhana, langkah berikutnya yang jelas, dan menyembunyikan metrik teknis mendalam dari layar utama." : "Clear next steps and approachable wording, keeping deep diagnostics inside the Technical Drawer."
					}, {
						mode: "ADVANCED",
						title: isId ? "Advanced Control Mode" : "Advanced Control Mode",
						desc: isId ? "Menampilkan telemetri proses, status antrean, reconnect backoff, dan akses cepat inspector langsung di dashboard." : "Displays process telemetry, queue stats, and reconnect backoff directly on the dashboard."
					}].map((opt) => {
						const active = preferences.experienceMode === opt.mode;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => onUpdatePreferences({ experienceMode: opt.mode }),
							className: `text-left rounded-xl border p-4 transition-colors ${active ? "border-[#10B981]/60 bg-[#10B981]/10" : "border-[#1E293B] bg-[#070B12]/70 hover:border-[#334155]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-sm font-semibold text-[#F1F5F9]",
									children: opt.title
								}), active ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
									tone: "emerald",
									label: "Aktif"
								}) : null]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1.5 text-xs leading-relaxed text-[#94A3B8]",
								children: opt.desc
							})]
						}, opt.mode);
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
					children: [
						{
							key: "confirmRiskyActions",
							label: isId ? "Konfirmasi Aksi Berisiko" : "Confirm Risky Actions",
							desc: isId ? "Tampilkan dialog konfirmasi sebelum reset sesi atau menimpa konfigurasi." : "Require confirmation dialog before resets or overwrites.",
							icon: Shield
						},
						{
							key: "compactDensity",
							label: isId ? "Kepadatan Kartu Ringkas" : "Compact Card Density",
							desc: isId ? "Kurangi padding kartu agar lebih banyak kontrol muat dalam satu layar." : "Tighter spacing to fit more controls per viewport.",
							icon: SlidersVertical
						},
						{
							key: "dashboardAutoRefresh",
							label: isId ? "Sinkronisasi Otomatis Dasbor" : "Dashboard Auto-Sync",
							desc: isId ? "Perbarui telemetri dashboard dan runtime lokal secara berkala." : "Automatically refresh dashboard and local runtime telemetry.",
							icon: Cpu
						},
						{
							key: "logAutoScroll",
							label: isId ? "Auto-Scroll Terminal Log" : "Log Auto-Scroll",
							desc: isId ? "Gulir otomatis ke entri log terbaru di layar Running Bot." : "Follow latest log entries automatically.",
							icon: Terminal
						},
						{
							key: "notifyDisconnect",
							label: isId ? "Tandai Peringatan Putus Koneksi" : "Highlight Disconnect Alerts",
							desc: isId ? "Tampilkan banner pemulihan cepat ketika socket WhatsApp terputus." : "Surface quick recovery banner when WhatsApp disconnects.",
							icon: Bell
						},
						{
							key: "notifyPluginError",
							label: isId ? "Tandai Error Plugin" : "Highlight Plugin Errors",
							desc: isId ? "Munculkan indikasi cepat di Control Center saat ada plugin bermasalah." : "Surface quick notice when an OpenPluginHost module errors.",
							icon: Bell
						}
					].map((item) => {
						const Icon = item.icon;
						const checked = Boolean(preferences[item.key]);
						return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "flex items-start gap-3 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-3.5 cursor-pointer hover:border-[#334155]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked,
								onChange: (e) => onUpdatePreferences({ [item.key]: e.target.checked }),
								className: "mt-1 accent-[#10B981]"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0 space-y-0.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F9]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-3.5 w-3.5 text-[#06B6D4] shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] leading-snug text-[#94A3B8]",
									children: item.desc
								})]
							})]
						}, item.key);
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						htmlFor: "cuyara-pref-log-retention",
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Batas Tampilan Log di UI" : "UI Log Retention Limit"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						id: "cuyara-pref-log-retention",
						value: preferences.logRetentionLimit,
						onChange: (e) => onUpdatePreferences({ logRetentionLimit: Number(e.target.value) }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: 100,
								children: "100 entri terbaru (Ringan)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: 250,
								children: "250 entri terbaru (Standar)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: 500,
								children: "500 entri terbaru (Audit)"
							})
						]
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						htmlFor: "cuyara-pref-drawer-tab",
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Tab Bawaan Technical Drawer" : "Default Technical Drawer Tab"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						id: "cuyara-pref-drawer-tab",
						value: preferences.technicalDrawerDefaultTab,
						onChange: (e) => onUpdatePreferences({ technicalDrawerDefaultTab: e.target.value }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "runtime",
								children: "Node Runtime"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "whatsapp",
								children: "WhatsApp Transport"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "plugins",
								children: "Plugin Host"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "bridge",
								children: "Android Bridge"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "reliability",
								children: "Diagnostik Request"
							})
						]
					})] })]
				})
			] }),
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
				title: isId ? "Operasional Bot & Bahasa Antarmuka" : "Bot Operations & Language",
				subtitle: isId ? "Perubahan langsung disimpan ke konfigurasi CUYARA Core melalui API lokal." : "Changes sync directly to CUYARA Core configuration.",
				action: savingConfig ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
					tone: "cyan",
					label: "Menyimpan..."
				}) : void 0
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Bahasa" : "Language"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						value: config.language,
						onChange: (e) => void applyBackendPatch({ language: e.target.value }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "id",
							children: "Bahasa Indonesia"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "en",
							children: "English"
						})]
					})] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Mode Baterai & Thermal" : "Battery & Thermal Mode"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						value: config.batteryMode,
						onChange: (e) => void applyBackendPatch({ batteryMode: e.target.value }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "BATTERY_SAVER",
								children: "Battery Saver (Hemat)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "BALANCED",
								children: "Balanced (Rekomendasi)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("option", {
								value: "PERFORMANCE",
								children: "Performance (Respons Cepat)"
							})
						]
					})] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Mode Akses Perintah" : "Command Access Mode"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						value: config.accessMode,
						onChange: (e) => void applyBackendPatch({ accessMode: e.target.value }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "SELF",
							children: "SELF (Owner Saja)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "PUBLIC",
							children: "PUBLIC (Semua Chat)"
						})]
					})] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						className: "mb-1 block text-xs font-medium text-[#94A3B8]",
						children: isId ? "Pemicu Command" : "Command Trigger"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
						value: config.commandTriggerMode ?? "PREFIX_OPTIONAL",
						onChange: (e) => void applyBackendPatch({ commandTriggerMode: e.target.value }),
						className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "PREFIX_OPTIONAL",
							children: isId ? "Prefix Opsional (#menu / menu)" : "Prefix Optional (#menu / menu)"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
							value: "PREFIX_REQUIRED",
							children: isId ? "Wajib Prefix (#menu)" : "Prefix Required (#menu)"
						})]
					})] })
				]
			})] }),
			/* @__PURE__ */ import_jsx_runtime.jsx(CoreCard, { children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				"data-testid": "reconnect-notifications-settings",
				className: "space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
					title: isId ? "Notifikasi WhatsApp Bot Online (Pemulihan Otomatis)" : "WhatsApp Bot Online Reconnect Notifications",
					subtitle: isId ? "Kirim laporan status CONNECTED otomatis ke Owner setelah pemulihan dari offline, App Restart, atau Device Reboot (opsional untuk kontak sekunder)." : "Automatically notify Owner on WhatsApp when the bot recovers from offline, App Restart, or Device Reboot (optional secondary recipient).",
					action: notifySavedMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
						tone: "emerald",
						label: notifySavedMsg
					}) : void 0
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSaveReconnectTargets(e),
					className: "space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-4 sm:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2.5 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between gap-2 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-xs font-semibold text-[#F1F5F9]",
									children: isId ? "Aktifkan Notifikasi Owner" : "Notify Owner"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: config.reconnectNotifyOwnerEnabled !== false,
									onChange: (e) => void applyBackendPatch({ reconnectNotifyOwnerEnabled: e.target.checked }),
									className: "accent-[#10B981]"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "cuyara-reconnect-owner-number",
								className: "mb-1 block text-[11px] font-medium text-[#94A3B8]",
								children: isId ? "Nomor WhatsApp Owner (kosong = nomor bot / tujuan penerusan)" : "Owner WhatsApp Number (blank = bot self-chat / forward target)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								id: "cuyara-reconnect-owner-number",
								type: "text",
								inputMode: "numeric",
								value: ownerNotifyNumberDraft,
								onChange: (e) => setOwnerNotifyNumberDraft(e.target.value),
								placeholder: "628xxxxxxxxxx",
								className: "w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2.5 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center justify-between gap-2 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-xs font-semibold text-[#F1F5F9]",
									children: isId ? "Aktifkan Notifikasi Kontak Sekunder (Opsional)" : "Notify Secondary Contact (Optional)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: config.reconnectNotifyDeveloperEnabled === true,
									onChange: (e) => void applyBackendPatch({ reconnectNotifyDeveloperEnabled: e.target.checked }),
									className: "accent-[#10B981]"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "cuyara-reconnect-dev-number",
								className: "mb-1 block text-[11px] font-medium text-[#94A3B8]",
								children: isId ? "Nomor WhatsApp Sekunder / Admin Tambahan (kosong = nonaktif)" : "Secondary / Admin WhatsApp Number (blank = disabled)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								id: "cuyara-reconnect-dev-number",
								type: "text",
								inputMode: "numeric",
								value: developerNotifyNumberDraft,
								onChange: (e) => setDeveloperNotifyNumberDraft(e.target.value),
								placeholder: "628xxxxxxxxxx",
								className: "w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#10B981] focus:outline-none"
							})] })]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							type: "submit",
							variant: "primary",
							disabled: savingConfig,
							children: savingConfig ? isId ? "Menyimpan..." : "Saving..." : isId ? "Simpan Target Notifikasi Reconnect" : "Save Reconnect Notification Targets"
						}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							type: "button",
							variant: "ghost",
							disabled: savingConfig,
							onClick: () => {
								setDeveloperNotifyNumberDraft("");
								applyBackendPatch({
									reconnectNotifyDeveloperEnabled: false,
									reconnectNotifyDeveloperNumber: ""
								});
							},
							children: isId ? "Nonaktifkan Kontak Sekunder" : "Disable Secondary Contact"
						})]
					})]
				})]
			}) }),
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-start justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1.5 min-w-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(FolderLock, { className: "h-4 w-4 text-[#10B981] shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Isolasi Penyimpanan & Identitas CUYARA Core" : "CUYARA Core Storage Isolation & Identity" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-xs leading-relaxed text-[#94A3B8]",
						children: [
							"Package ",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[#F1F5F9]",
								children: "com.cuyara.core"
							}),
							" menyimpan seluruh konfigurasi, database, cache, dan sesi WhatsApp di direktori terisolasi (",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono text-[#22D3EE]",
								children: "core_bot/ · core_data/ · core_downloads/"
							}),
							") sehingga aman berdampingan dengan CUYARA Lite tanpa konflik."
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
					tone: "emerald",
					label: "Isolated Storage"
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#1E293B] pt-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
						variant: "primary",
						onClick: onOpenMigrationTab,
						children: isId ? "Buka Migrasi Enkripsi" : "Open Encrypted Migration"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
						variant: "telemetry",
						onClick: () => onOpenTechnicalDrawer(preferences.technicalDrawerDefaultTab),
						children: isId ? "Buka Technical Drawer" : "Open Technical Drawer"
					}),
					onOpenDiagnostics ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
						variant: "secondary",
						onClick: onOpenDiagnostics,
						children: isId ? "Diagnostik Izin Android" : "Android Permissions Diagnostic"
					}) : null,
					onOpenAbout ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
						variant: "ghost",
						icon: /* @__PURE__ */ import_jsx_runtime.jsx(Info, { className: "h-3.5 w-3.5" }),
						onClick: onOpenAbout,
						children: isId ? "Tentang CUYARA Core" : "About CUYARA Core"
					}) : null
				]
			})] })
		]
	});
};
// src/core/autoReadStoryTypes.ts
var ALL_MIGRATION_SECTIONS = [
	"config",
	"priorityEntries",
	"keywordAlerts",
	"contactMonitors",
	"groupSettings",
	"templates",
	"profiles",
	"forwarding",
	"workflows",
	"smartResponder",
	"geminiAutoReply",
	"opsToolkit",
	"privateForwarder",
	"personalReminderTodo",
	"pluginConfigs"
];
// src/core/migrationHelpers.ts
var MIGRATION_SECTION_CATALOG = [
	{
		id: "config",
		labelId: "Pengaturan Inti Bot",
		labelEn: "Core Bot Settings",
		descriptionId: "Prefix, mode akses, baterai, bahasa, serta perilaku auto-read & reaction.",
		descriptionEn: "Prefix, access mode, battery profile, language, and story behaviors.",
		essential: true
	},
	{
		id: "priorityEntries",
		labelId: "Kontak Prioritas",
		labelEn: "Priority Contacts",
		descriptionId: "Daftar kontak VIP beserta aturan penundaan & reaksi khusus.",
		descriptionEn: "VIP contact rules with custom read delays and reactions.",
		essential: true
	},
	{
		id: "keywordAlerts",
		labelId: "Keyword Alert",
		labelEn: "Keyword Alerts",
		descriptionId: "Aturan pemicu kata kunci pada story dan pesan masuk.",
		descriptionEn: "Keyword trigger rules for stories and incoming messages.",
		essential: true
	},
	{
		id: "contactMonitors",
		labelId: "Monitor Kontak",
		labelEn: "Contact Monitors",
		descriptionId: "Daftar nomor yang dipantau aktivitasnya oleh bot.",
		descriptionEn: "Monitored contacts and observation preferences.",
		essential: false
	},
	{
		id: "groupSettings",
		labelId: "Pengaturan Grup",
		labelEn: "Group Protection Settings",
		descriptionId: "Anti-link, anti-spam, batas peringatan, dan proteksi grup dasar.",
		descriptionEn: "Anti-link, anti-spam, warning limits, and core group protections.",
		essential: true
	},
	{
		id: "templates",
		labelId: "Template Pesan",
		labelEn: "Message Templates",
		descriptionId: "Kumpulan template balasan cepat & pesan siap kirim.",
		descriptionEn: "Reusable quick-reply and broadcast message templates.",
		essential: true
	},
	{
		id: "profiles",
		labelId: "Profil Konfigurasi",
		labelEn: "Config Profiles",
		descriptionId: "Preset profil konfigurasi yang tersimpan untuk perpindahan cepat.",
		descriptionEn: "Saved configuration presets for quick profile switching.",
		essential: false
	},
	{
		id: "forwarding",
		labelId: "Forwarding Rules",
		labelEn: "Forwarding Rules",
		descriptionId: "Aturan penerusan pesan otomatis ke target JID atau grup.",
		descriptionEn: "Automated message forwarding rules and targets.",
		essential: true
	},
	{
		id: "workflows",
		labelId: "Automation Workflows",
		labelEn: "Automation Workflows",
		descriptionId: "Alur otomasi pemicu-kondisi-aksi beserta parameter pemicunya.",
		descriptionEn: "Visual and rule-based trigger-condition-action workflows.",
		essential: true
	},
	{
		id: "smartResponder",
		labelId: "Smart Auto-Responder",
		labelEn: "Smart Auto-Responder",
		descriptionId: "Aturan kata kunci, jadwal respons, dan mode AFK.",
		descriptionEn: "Keyword auto-reply rules, business hours, and AFK responder.",
		essential: true
	},
	{
		id: "geminiAutoReply",
		labelId: "Persona AI Auto-Reply",
		labelEn: "AI Auto-Reply Persona",
		descriptionId: "Nada balasan, instruksi persona, dan batas konteks (tanpa API key).",
		descriptionEn: "Persona instructions, reply tone, and scope (no API keys included).",
		essential: false
	},
	{
		id: "opsToolkit",
		labelId: "Ops Toolkit & Reminder",
		labelEn: "Ops Toolkit & Reminders",
		descriptionId: "Pengaturan device health, pengingat operasional, dan catatan kas.",
		descriptionEn: "Device health settings, operational reminders, and ledger config.",
		essential: false
	},
	{
		id: "privateForwarder",
		labelId: "Private Chat Forwarder",
		labelEn: "Private Chat Forwarder",
		descriptionId: "Tujuan penerusan chat pribadi, filter media, dan pengecualian nomor.",
		descriptionEn: "Private chat forwarder destinations, media filters, and exclusions.",
		essential: false
	},
	{
		id: "personalReminderTodo",
		labelId: "Personal Reminder & To-Do",
		labelEn: "Personal Reminder & To-Do",
		descriptionId: "Jadwal pengingat pribadi, daftar tugas, dan preferensi zona waktu.",
		descriptionEn: "Personal reminder schedule, to-do list, and timezone preferences.",
		essential: false
	},
	{
		id: "pluginConfigs",
		labelId: "Konfigurasi Plugin",
		labelEn: "Plugin Configs",
		descriptionId: "Status aktif dan parameter konfigurasi plugin (tanpa kode rahasia).",
		descriptionEn: "Enabled state and non-secret configuration for installed plugins.",
		essential: true
	}
];
var MIGRATION_CONFLICT_STRATEGIES = [
	{
		id: "SKIP_EXISTING",
		labelId: "Lewati Yang Sudah Ada (Aman)",
		labelEn: "Skip Existing (Safe Default)",
		summaryId: "Hanya menambahkan item baru. Pengaturan/rule Core yang sudah ada saat ini tidak akan ditimpa.",
		summaryEn: "Adds new items only. Existing Core settings and rules stay untouched."
	},
	{
		id: "OVERWRITE",
		labelId: "Timpa Item Yang Bentrok",
		labelEn: "Overwrite Conflicts",
		summaryId: "Item dengan kunci/ID yang sama akan diperbarui mengikuti isi berkas migrasi.",
		summaryEn: "Conflicting items are updated to match the imported migration bundle.",
		caution: true
	},
	{
		id: "RENAME_DUPLICATES",
		labelId: "Gandakan & Ganti Nama Duplikat",
		labelEn: "Rename Duplicates",
		summaryId: "Item duplikat tetap diimpor sebagai entri terpisah dengan akhiran nama \"(Migrated)\".",
		summaryEn: "Duplicate entries are imported alongside existing ones with a \"(Migrated)\" suffix."
	},
	{
		id: "REPLACE_ALL",
		labelId: "Ganti Penuh Bagian Terpilih",
		labelEn: "Replace Selected Sections",
		summaryId: "Mengganti total daftar pada bagian yang dipilih sesuai isi berkas impor (sesi WhatsApp tetap aman).",
		summaryEn: "Replaces selected sections completely with the imported bundle (WhatsApp session stays safe).",
		caution: true
	}
];
function validateMigrationPassphrase(passphrase, confirmPassphrase, requireConfirm = false) {
	const trimmed = passphrase.trim();
	if (trimmed.length < 8) return "Passphrase minimal 8 karakter agar enkripsi AES-256-GCM + scrypt aman.";
	if (trimmed.length > 128) return "Passphrase maksimal 128 karakter.";
	if (requireConfirm && passphrase !== (confirmPassphrase ?? "")) return "Konfirmasi passphrase tidak sama. Pastikan kedua kolom identik.";
	return null;
}
function extractMigrationEnvelopeFromText(rawText) {
	const trimmed = rawText.trim();
	if (!trimmed) return {
		parsed: null,
		error: "Tempel JSON atau pilih berkas migrasi terlebih dahulu."
	};
	try {
		const parsed = JSON.parse(trimmed);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {
			parsed: null,
			error: "Struktur berkas tidak valid: isi berkas harus berupa objek JSON."
		};
		return {
			parsed,
			error: null
		};
	} catch {
		return {
			parsed: null,
			error: "Berkas bukan JSON valid. Pastikan Anda memilih file .cuyara.mig.enc atau .cuyara.enc yang utuh."
		};
	}
}
function requiresPassphraseForEnvelope(parsed) {
	if (!parsed || typeof parsed !== "object") return false;
	const obj = parsed;
	return obj.format === "CUYARA_CORE_CONFIG_MIGRATION_V1" || obj.format === "CUYARA_ENC_BACKUP_V1" || typeof obj.ciphertextB64 === "string";
}
function summarizePreviewSelection(report, selectedSections) {
	const activeSet = new Set(selectedSections);
	let incomingItemsTotal = 0;
	for (const sec of report.availableSections) if (activeSet.has(sec.section)) incomingItemsTotal += sec.incomingCount;
	const matchingConflictsCount = report.conflicts.filter((c) => activeSet.has(c.section)).length;
	return {
		selectedCount: selectedSections.length,
		incomingItemsTotal,
		matchingConflictsCount
	};
}
function getEssentialMigrationSections() {
	return MIGRATION_SECTION_CATALOG.filter((item) => item.essential).map((item) => item.id);
}
function getAllMigrationSections() {
	return [...ALL_MIGRATION_SECTIONS];
}
// src/components/EncryptedConfigMigrationPanel.tsx
var EncryptedConfigMigrationPanel = ({ language = "id", onSyncConfigState }) => {
	const isId = language === "id";
	const [subMode, setSubMode] = import_react.useState("export");
	const [exportSections, setExportSections] = import_react.useState(getAllMigrationSections());
	const [exportPassphrase, setExportPassphrase] = import_react.useState("");
	const [exportConfirmPassphrase, setExportConfirmPassphrase] = import_react.useState("");
	const [showExportPass, setShowExportPass] = import_react.useState(false);
	const [exporting, setExporting] = import_react.useState(false);
	const [exportError, setExportError] = import_react.useState(null);
	const [exportResult, setExportResult] = import_react.useState(null);
	const [copiedBundle, setCopiedBundle] = import_react.useState(false);
	const [rawImportText, setRawImportText] = import_react.useState("");
	const [uploadedFileName, setUploadedFileName] = import_react.useState(null);
	const [importPassphrase, setImportPassphrase] = import_react.useState("");
	const [showImportPass, setShowImportPass] = import_react.useState(false);
	const [previewing, setPreviewing] = import_react.useState(false);
	const [applying, setApplying] = import_react.useState(false);
	const [importError, setImportError] = import_react.useState(null);
	const [previewReport, setPreviewReport] = import_react.useState(null);
	const [selectedImportSections, setSelectedImportSections] = import_react.useState([]);
	const [conflictStrategy, setConflictStrategy] = import_react.useState("SKIP_EXISTING");
	const [confirmApplyOpen, setConfirmApplyOpen] = import_react.useState(false);
	const [applySummary, setApplySummary] = import_react.useState(null);
	const toggleExportSection = (id) => {
		setExportSections((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
	};
	const toggleImportSection = (id) => {
		setSelectedImportSections((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
	};
	const handleDownloadJson = (result) => {
		const json = JSON.stringify(result.envelope, null, 2);
		const blob = new Blob([json], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = result.fileName;
		a.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 1e3);
	};
	const handleExportSubmit = async (e) => {
		e.preventDefault();
		setExportError(null);
		if (exportSections.length === 0) {
			setExportError(isId ? "Pilih minimal 1 bagian konfigurasi untuk diekspor." : "Select at least 1 section.");
			return;
		}
		const passErr = validateMigrationPassphrase(exportPassphrase, exportConfirmPassphrase, true);
		if (passErr) {
			setExportError(passErr);
			return;
		}
		setExporting(true);
		try {
			const res = await controlApiClient.exportConfigMigration(exportPassphrase, exportSections);
			setExportResult(res);
			handleDownloadJson(res);
			setExportPassphrase("");
			setExportConfirmPassphrase("");
		} catch (err) {
			setExportError(err instanceof Error ? err.message : isId ? "Gagal mengekspor bundel migrasi terenkripsi." : "Failed to export encrypted migration bundle.");
		} finally {
			setExporting(false);
		}
	};
	const handleCopyExportedEnvelope = async () => {
		if (!exportResult) return;
		try {
			await navigator.clipboard.writeText(JSON.stringify(exportResult.envelope, null, 2));
			setCopiedBundle(true);
			window.setTimeout(() => setCopiedBundle(false), 2200);
		} catch {
			setExportError("Clipboard tidak tersedia. Gunakan tombol Unduh Ulang.");
		}
	};
	const canShareBundle = typeof navigator !== "undefined" && typeof navigator.share === "function";
	const handleShareExportedBundle = async () => {
		if (!exportResult || !canShareBundle) return;
		const json = JSON.stringify(exportResult.envelope, null, 2);
		try {
			const file = new File([json], exportResult.fileName, { type: "application/json" });
			if (navigator.canShare?.({ files: [file] })) await navigator.share({
				title: exportResult.fileName,
				files: [file]
			});
			else await navigator.share({
				title: exportResult.fileName,
				text: json
			});
		} catch (err) {
			if (err instanceof Error && err.name === "AbortError") return;
			setExportError(isId ? "Berbagi berkas tidak didukung pada browser/WebView ini. Gunakan Unduh atau Salin JSON." : "Native share is unavailable here. Use Download or Copy JSON.");
		}
	};
	const handleImportFileSelected = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setUploadedFileName(file.name);
		setImportError(null);
		setPreviewReport(null);
		setApplySummary(null);
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") setRawImportText(reader.result);
		};
		reader.onerror = () => {
			setImportError(isId ? "Gagal membaca berkas yang dipilih." : "Failed to read selected file.");
		};
		reader.readAsText(file);
	};
	const handlePreviewSubmit = async (e) => {
		e.preventDefault();
		setImportError(null);
		setApplySummary(null);
		const { parsed, error } = extractMigrationEnvelopeFromText(rawImportText);
		if (error || !parsed) {
			setImportError(error);
			return;
		}
		if (requiresPassphraseForEnvelope(parsed) && importPassphrase.trim().length < 8) {
			setImportError(isId ? "Berkas migrasi terenkripsi memerlukan passphrase dekripsi (minimal 8 karakter)." : "Encrypted bundle requires decryption passphrase (minimum 8 characters).");
			return;
		}
		setPreviewing(true);
		try {
			const report = await controlApiClient.previewConfigMigration(parsed, importPassphrase.trim() ? importPassphrase : void 0);
			setPreviewReport(report);
			setSelectedImportSections(report.availableSections.map((s) => s.section));
		} catch (err) {
			setPreviewReport(null);
			setImportError(err instanceof Error ? err.message : isId ? "Gagal memvalidasi atau mendekripsi berkas migrasi." : "Failed to validate or decrypt migration bundle.");
		} finally {
			setPreviewing(false);
		}
	};
	const handleConfirmApply = async () => {
		if (!previewReport) return;
		const { parsed, error } = extractMigrationEnvelopeFromText(rawImportText);
		if (error || !parsed) {
			setImportError(error);
			setConfirmApplyOpen(false);
			return;
		}
		setApplying(true);
		setImportError(null);
		try {
			const summary = await controlApiClient.importConfigMigration({
				envelopeOrPayload: parsed,
				passphrase: importPassphrase.trim() ? importPassphrase : void 0,
				conflictStrategy,
				selectedSections: selectedImportSections
			});
			setApplySummary(summary);
			setConfirmApplyOpen(false);
			setImportPassphrase("");
			if (onSyncConfigState) await onSyncConfigState();
		} catch (err) {
			setConfirmApplyOpen(false);
			setImportError(err instanceof Error ? err.message : isId ? "Gagal menerapkan migrasi konfigurasi." : "Failed to apply configuration migration.");
		} finally {
			setApplying(false);
		}
	};
	const previewSummary = import_react.useMemo(() => {
		if (!previewReport) return null;
		return summarizePreviewSelection(previewReport, selectedImportSections);
	}, [previewReport, selectedImportSections]);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs(CoreCard, { children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(CoreSectionHeader, {
					title: isId ? "Migrasi Konfigurasi Terenkripsi (CUYARA Core)" : "Encrypted Configuration Migration",
					subtitle: isId ? "Pindahkan pengaturan bot, template, forwarding, grup, dan workflow secara aman dengan enkripsi AES-256-GCM + scrypt. Mendukung berkas Core dan impor satu arah dari backup konfigurasi Lite." : "Safely migrate bot settings, templates, forwarding, group rules, and workflows using AES-256-GCM + scrypt encryption.",
					action: /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
						tone: "emerald",
						icon: /* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "h-3.5 w-3.5 shrink-0" }),
						label: "AES-256-GCM · No Session"
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/8 p-3.5 text-xs text-[#CBD5E1] flex items-start gap-2.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
						className: "h-4 w-4 text-[#22D3EE] shrink-0 mt-0.5",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold text-[#22D3EE]",
							children: isId ? "Jaminan Isolasi Sesi & Kredensial Sensitif" : "Session & Secret Isolation Guarantee"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "leading-relaxed text-[#94A3B8]",
							children: isId ? "Sesi WhatsApp (auth_info_baileys / creds.json), token lokal, hash PIN Owner, webhook secret, dan API key TIDAK PERNAH diekspor maupun diimpor. Setelah impor, akun Core Anda tetap memakai sesi pairing mandiri." : "WhatsApp sessions (auth_info_baileys), local tokens, Owner PIN hashes, webhook secrets, and API keys are NEVER exported or imported."
						})]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-1 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => setSubMode("export"),
						className: `inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${subMode === "export" ? "bg-[#10B981] text-[#052E16]" : "text-[#94A3B8] hover:text-[#F1F5F9]"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
							className: "h-3.5 w-3.5 shrink-0",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Ekspor Konfigurasi" : "Export Configuration" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => setSubMode("import"),
						className: `inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold whitespace-nowrap transition-colors ${subMode === "import" ? "bg-[#06B6D4] text-[#042F2E]" : "text-[#94A3B8] hover:text-[#F1F5F9]"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, {
							className: "h-3.5 w-3.5 shrink-0",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Impor & Preview Konflik" : "Import & Preview Conflicts" })]
					})]
				})
			] }),
			subMode === "export" && /* @__PURE__ */ import_jsx_runtime.jsx(CoreCard, { children: /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
				onSubmit: (e) => void handleExportSubmit(e),
				className: "space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "text-sm font-semibold text-[#F1F5F9]",
							children: isId ? "1. Pilih Bagian Konfigurasi Yang Akan Diekspor" : "1. Select Sections to Export"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[#94A3B8]",
							children: [
								exportSections.length,
								" / ",
								MIGRATION_SECTION_CATALOG.length,
								" ",
								isId ? "bagian dipilih" : "sections selected"
							]
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
									size: "sm",
									variant: "ghost",
									onClick: () => setExportSections(getEssentialMigrationSections()),
									children: isId ? "Konfigurasi Inti" : "Essentials"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
									size: "sm",
									variant: "ghost",
									onClick: () => setExportSections(getAllMigrationSections()),
									children: isId ? "Pilih Semua" : "Select All"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
									size: "sm",
									variant: "ghost",
									onClick: () => setExportSections([]),
									children: isId ? "Kosongkan" : "Clear"
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3",
						children: MIGRATION_SECTION_CATALOG.map((item) => {
							const checked = exportSections.includes(item.id);
							return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: `flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${checked ? "border-[#10B981]/50 bg-[#10B981]/8" : "border-[#1E293B] bg-[#070B12]/70 hover:border-[#334155]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked,
									onChange: () => toggleExportSection(item.id),
									className: "mt-0.5 accent-[#10B981]"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "min-w-0 space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "block text-xs font-semibold text-[#F1F5F9]",
										children: isId ? item.labelId : item.labelEn
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "block text-[11px] leading-snug text-[#94A3B8]",
										children: isId ? item.descriptionId : item.descriptionEn
									})]
								})]
							}, item.id);
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border-t border-[#1E293B] pt-4 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "text-sm font-semibold text-[#F1F5F9]",
									children: isId ? "2. Tetapkan Passphrase Enkripsi (Minimal 8 Karakter)" : "2. Set Encryption Passphrase (Min 8 Characters)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setShowExportPass((v) => !v),
									className: "inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F1F5F9]",
									children: [showExportPass ? /* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: showExportPass ? "Sembunyikan" : "Tampilkan" })]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-3 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "cuyara-mig-export-pass",
									className: "mb-1 block text-xs font-medium text-[#94A3B8]",
									children: "Passphrase Enkripsi"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "cuyara-mig-export-pass",
									type: showExportPass ? "text" : "password",
									required: true,
									minLength: 8,
									maxLength: 128,
									value: exportPassphrase,
									onChange: (e) => setExportPassphrase(e.target.value),
									placeholder: "Minimal 8 karakter unik",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "cuyara-mig-export-confirm",
									className: "mb-1 block text-xs font-medium text-[#94A3B8]",
									children: "Ulangi Passphrase"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "cuyara-mig-export-confirm",
									type: showExportPass ? "text" : "password",
									required: true,
									minLength: 8,
									maxLength: 128,
									value: exportConfirmPassphrase,
									onChange: (e) => setExportConfirmPassphrase(e.target.value),
									placeholder: "Ketik ulang passphrase",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								})] })]
							}),
							exportError ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreErrorBanner, {
								title: isId ? "Ekspor Gagal Divalidasi" : "Export Validation Error",
								message: exportError
							}) : null,
							exportResult ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-4 space-y-3 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-2 font-semibold text-[#34D399]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
											isId ? "Bundel Terenkripsi Berhasil Dibuat:" : "Encrypted Bundle Created:",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono",
												children: exportResult.fileName
											})
										] })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[11px] text-[#94A3B8]",
										children: exportResult.envelope.format
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
											size: "sm",
											variant: "primary",
											icon: /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }),
											onClick: () => handleDownloadJson(exportResult),
											children: isId ? "Unduh Ulang Berkas" : "Download Again"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
											size: "sm",
											variant: "secondary",
											icon: /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3.5 w-3.5" }),
											onClick: () => void handleCopyExportedEnvelope(),
											children: copiedBundle ? "Tersalin!" : isId ? "Salin JSON Amplop" : "Copy Envelope JSON"
										}),
										canShareBundle ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
											size: "sm",
											variant: "telemetry",
											icon: /* @__PURE__ */ import_jsx_runtime.jsx(Share2, { className: "h-3.5 w-3.5" }),
											onClick: () => void handleShareExportedBundle(),
											children: isId ? "Bagikan Berkas" : "Share File"
										}) : null
									]
								})]
							}) : null,
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex justify-end",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
									type: "submit",
									variant: "primary",
									loading: exporting,
									icon: /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-4 w-4" }),
									children: isId ? "Ekspor & Unduh Bundel (.cuyara.mig.enc)" : "Export & Download Bundle (.cuyara.mig.enc)"
								})
							})
						]
					})
				]
			}) }),
			subMode === "import" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(CoreCard, { children: /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: (e) => void handlePreviewSubmit(e),
						className: "space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "text-sm font-semibold text-[#F1F5F9]",
									children: isId ? "1. Muat Berkas Migrasi (.cuyara.mig.enc / .cuyara.enc)" : "1. Load Migration Bundle (.cuyara.mig.enc / .cuyara.enc)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[#94A3B8]",
									children: isId ? "Unggah berkas dari penyimpanan HP atau tempel JSON secara langsung untuk diperiksa sebelum diterapkan." : "Upload file or paste JSON directly to inspect contents and conflicts before importing."
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/15 px-3.5 py-2 text-xs font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/25 whitespace-nowrap",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(Upload, {
											className: "h-3.5 w-3.5 shrink-0",
											"aria-hidden": "true"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Pilih Berkas..." : "Choose File..." }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											accept: ".enc,.json,.mig.enc,application/json",
											onChange: handleImportFileSelected,
											className: "sr-only"
										})
									]
								})]
							}),
							uploadedFileName ? /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-xs text-[#22D3EE]",
								children: ["File terpilih: ", uploadedFileName]
							}) : null,
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "cuyara-mig-import-json",
								className: "mb-1 block text-xs font-medium text-[#94A3B8]",
								children: "Konten Amplop Migrasi (JSON)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
								id: "cuyara-mig-import-json",
								rows: 5,
								value: rawImportText,
								onChange: (e) => {
									setRawImportText(e.target.value);
									setPreviewReport(null);
								},
								placeholder: "{\"format\":\"CUYARA_CORE_CONFIG_MIGRATION_V1\",...}",
								className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-3 font-mono text-xs text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-end gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex-1 min-w-[220px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "mb-1 flex items-center justify-between",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "cuyara-mig-import-pass",
											className: "text-xs font-medium text-[#94A3B8]",
											children: "Passphrase Dekripsi"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => setShowImportPass((v) => !v),
											className: "inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]",
											children: [showImportPass ? /* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, { className: "h-3 w-3" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: showImportPass ? "Tutup" : "Lihat" })]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "cuyara-mig-import-pass",
										type: showImportPass ? "text" : "password",
										value: importPassphrase,
										onChange: (e) => setImportPassphrase(e.target.value),
										placeholder: "Masukkan passphrase berkas terenkripsi",
										className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
									type: "submit",
									variant: "telemetry",
									loading: previewing,
									icon: /* @__PURE__ */ import_jsx_runtime.jsx(FileCheck2, { className: "h-4 w-4" }),
									children: isId ? "Validasi & Preview Konflik" : "Validate & Preview Conflicts"
								})]
							}),
							importError ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreErrorBanner, {
								title: isId ? "Validasi / Impor Bermasalah" : "Validation / Import Error",
								message: importError
							}) : null
						]
					}) }),
					previewReport && previewSummary ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreCard, {
						elevated: true,
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-start justify-between gap-3 border-b border-[#1E293B] pb-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "text-sm font-semibold text-[#F1F5F9]",
										children: isId ? "2. Hasil Validasi & Pratinjau Konflik" : "2. Validation Report & Conflict Preview"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-1 text-xs text-[#94A3B8]",
										children: [
											"Sumber: ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
												className: "text-[#F1F5F9]",
												children: previewReport.sourceProduct
											}),
											" ",
											"· Format: ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[#22D3EE]",
												children: previewReport.sourceFormat
											}),
											" ",
											previewReport.exportedAtMs ? `· ${new Date(previewReport.exportedAtMs).toLocaleString()}` : ""
										]
									})] }), /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
										tone: previewReport.valid ? "emerald" : "error",
										label: previewReport.valid ? "Payload Terverifikasi" : "Tidak Valid"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-3 sm:grid-cols-4",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
											label: isId ? "Bagian Tersedia" : "Available Sections",
											value: previewReport.availableSections.length,
											tone: "cyan"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
											label: isId ? "Bagian Dipilih" : "Selected Sections",
											value: previewSummary.selectedCount,
											tone: "emerald"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
											label: isId ? "Total Entri Masuk" : "Incoming Entries",
											value: previewSummary.incomingItemsTotal
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
											label: isId ? "Konflik Terdeteksi" : "Conflicts Detected",
											value: previewSummary.matchingConflictsCount,
											tone: previewSummary.matchingConflictsCount > 0 ? "warning" : "emerald"
										})
									]
								}),
								previewReport.warnings.length > 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[#FBBF24] flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Peringatan Pratinjau" : "Preview Warnings" })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
										className: "list-disc pl-5 text-[#CBD5E1] space-y-0.5",
										children: previewReport.warnings.map((w, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("li", { children: w }, idx))
									})]
								}) : null,
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs font-semibold text-[#F1F5F9]",
											children: isId ? "Pilih Bagian Untuk Diimpor:" : "Select Sections to Import:"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
												size: "sm",
												variant: "ghost",
												onClick: () => setSelectedImportSections(previewReport.availableSections.map((s) => s.section)),
												children: "Pilih Semua"
											}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
												size: "sm",
												variant: "ghost",
												onClick: () => setSelectedImportSections([]),
												children: "Kosongkan"
											})]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "grid grid-cols-1 gap-2 sm:grid-cols-2",
										children: previewReport.availableSections.map((sec) => {
											const active = selectedImportSections.includes(sec.section);
											return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: `flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${active ? "border-[#06B6D4]/50 bg-[#06B6D4]/10" : "border-[#1E293B] bg-[#070B12]/70"}`,
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "flex items-center gap-2.5 min-w-0",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "checkbox",
														checked: active,
														onChange: () => toggleImportSection(sec.section),
														className: "accent-[#06B6D4]"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-xs font-medium text-[#F1F5F9] truncate",
														children: sec.label
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono text-[11px] text-[#94A3B8] shrink-0 tabular-nums",
													children: [
														"+",
														sec.incomingCount,
														" (saat ini ",
														sec.currentCount,
														sec.conflictCount > 0 ? ` · ${sec.conflictCount} bentrok` : "",
														")"
													]
												})]
											}, sec.section);
										})
									})]
								}),
								previewReport.conflicts.length > 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-semibold text-[#FBBF24]",
										children: isId ? `Daftar Konflik (${previewReport.conflicts.length})` : `Conflict Details (${previewReport.conflicts.length})`
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "max-h-56 overflow-y-auto rounded-lg border border-[#1E293B] bg-[#070B12] divide-y divide-[#1E293B]",
										children: previewReport.conflicts.map((c, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "p-3 text-xs space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center justify-between gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-semibold text-[#F1F5F9]",
													children: [
														c.sectionLabel,
														" · ",
														c.label
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono text-[10px] text-[#64748B]",
													children: c.key
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-1 gap-1 sm:grid-cols-2 text-[11px]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[#94A3B8]",
													children: ["Saat ini: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[#CBD5E1]",
														children: c.currentSummary
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[#22D3EE]",
													children: ["Masuk: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[#F1F5F9]",
														children: c.incomingSummary
													})]
												})]
											})]
										}, `${c.section}-${c.key}-${idx}`))
									})]
								}) : null,
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-2.5 border-t border-[#1E293B] pt-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-semibold text-[#F1F5F9]",
										children: isId ? "3. Strategi Penanganan Konflik" : "3. Conflict Resolution Strategy"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "grid grid-cols-1 gap-2.5 sm:grid-cols-2",
										children: MIGRATION_CONFLICT_STRATEGIES.map((strategy) => {
											const selected = conflictStrategy === strategy.id;
											return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: `flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer ${selected ? strategy.caution ? "border-[#F59E0B]/60 bg-[#F59E0B]/10" : "border-[#10B981]/60 bg-[#10B981]/10" : "border-[#1E293B] bg-[#070B12]/70"}`,
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "radio",
													name: "cuyara-conflict-strategy",
													checked: selected,
													onChange: () => setConflictStrategy(strategy.id),
													className: "mt-0.5 accent-[#10B981]"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "space-y-0.5",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "block text-xs font-semibold text-[#F1F5F9]",
														children: isId ? strategy.labelId : strategy.labelEn
													}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "block text-[11px] leading-snug text-[#94A3B8]",
														children: isId ? strategy.summaryId : strategy.summaryEn
													})]
												})]
											}, strategy.id);
										})
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-end gap-3 border-t border-[#1E293B] pt-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
										variant: "secondary",
										onClick: () => {
											setPreviewReport(null);
											setApplySummary(null);
										},
										children: isId ? "Bersihkan Pratinjau" : "Reset Preview"
									}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
										variant: "primary",
										disabled: selectedImportSections.length === 0 || applying,
										onClick: () => setConfirmApplyOpen(true),
										children: isId ? "Terapkan Migrasi Sekarang" : "Apply Migration Now"
									})]
								})
							]
						})
					}) : null,
					applySummary ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreCard, {
						className: "border-[#10B981]/45 bg-[#10B981]/10",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "inline-flex items-center gap-2 text-sm font-semibold text-[#34D399]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Migrasi Konfigurasi Berhasil Diterapkan" : "Configuration Migration Applied" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-mono text-xs text-[#94A3B8]",
									children: ["Strategi: ", applySummary.strategy]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-3 sm:grid-cols-5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Ditambahkan",
										value: applySummary.addedCount,
										tone: "emerald"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Ditimpa",
										value: applySummary.overwrittenCount,
										tone: "cyan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Dilewati",
										value: applySummary.skippedCount
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Diganti Nama",
										value: applySummary.renamedCount
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Konflik Selesai",
										value: applySummary.conflictsResolved,
										tone: "emerald"
									})
								]
							})]
						})
					}) : null
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: confirmApplyOpen,
				confirmTone: "primary",
				busy: applying,
				title: isId ? "Konfirmasi Terapkan Migrasi" : "Confirm Apply Migration",
				description: previewSummary ? `Anda akan menerapkan ${previewSummary.selectedCount} bagian (${previewSummary.incomingItemsTotal} entri, ${previewSummary.matchingConflictsCount} konflik) menggunakan strategi ${conflictStrategy}. Sesi WhatsApp Core saat ini TIDAK diubah.` : "Terapkan migrasi konfigurasi terpilih?",
				confirmLabel: isId ? "Ya, Terapkan Migrasi" : "Yes, Apply Migration",
				cancelLabel: isId ? "Batal" : "Cancel",
				onCancel: () => setConfirmApplyOpen(false),
				onConfirm: handleConfirmApply
			})
		]
	});
};
// src/components/LocalSecurityLanPanel.tsx
function getTunnelTroubleshootingHint(lastError) {
	if (!lastError) return null;
	const lower = lastError.toLowerCase();
	if (lower.includes("/api/relay/provision") || lower.includes("valid hostid required") || lower.includes("relay_provision_endpoint_unavailable") || lower.includes("worker masih versi lama")) return "Akar Masalah Terdeteksi: Worker Relay di Cloudflare belum menjalankan endpoint provisioning v2 (/api/relay/provision). Deploy ulang script terbaru dari docs/remote-relay/cloudflare-worker-relay.mjs ke Cloudflare Worker, lalu tekan \"Reconnect Tunnel\".";
	if (lower.includes("keystore") || lower.includes("secretcrypto") || lower.includes("mendekripsi")) return "Pemulihan: Android Keystore gagal membuka kredensial terenkripsi host. Periksa kunci layar/biometrik perangkat atau status keamanan Android Keystore terlebih dahulu.";
	if (lower.includes("already_claimed") || lower.includes("terikat")) return "Pemulihan: Host ID sudah terikat ke instalasi lain. Ubah Host ID atau klik Rotasi Kredensial Host untuk pemulihan.";
	if (lower.includes("401") || lower.includes("403") || lower.includes("secret_mismatch")) return "Pemulihan: Token sesi/autentikasi host ditolak. Klik \"Rotasi Kredensial Host\" lalu \"Reconnect Tunnel\" untuk menerbitkan token sesi baru.";
	if (lower.includes("host_id") || lower.includes("host id") || lower.includes("4003")) return "Pemulihan: Pastikan Host ID (4–48 karakter huruf kecil/angka/-, tanpa /remote/ atau :hostId) valid dan tidak bentrok dengan perangkat lain.";
	if (lower.includes("offline") || lower.includes("dijeda")) return "Info: Koneksi internet HP host sedang terputus. Tunnel akan otomatis menyambung kembali begitu Wi-Fi atau data seluler aktif.";
	if (lower.includes("register_ack") || lower.includes("handshake")) return "Pemulihan: Handshake ke Relay Worker lambat/terhenti. Tekan \"Reconnect Tunnel\" atau periksa koneksi internet HP Host.";
	if (lower.includes("enotfound") || lower.includes("econnrefused") || lower.includes("etimedout") || lower.includes("timeout") || lower.includes("1006")) return "Pemulihan: Gagal menghubungi endpoint Relay. Pastikan jaringan HP host memiliki akses internet keluar lalu tekan \"Reconnect Tunnel\".";
	return null;
}
function formatRemotePairingStatusLabel(status) {
	switch (status) {
		case "PENDING": return "Menunggu pindai / klaim";
		case "CLAIMED": return "Berhasil diklaim";
		case "REVOKED": return "Dicabut";
		case "EXPIRED": return "Kedaluwarsa";
		default: return status;
	}
}
var LocalSecurityLanPanel = ({ onOwnerStatusChanged, onLocked }) => {
	const [ownerStatus, setOwnerStatus] = import_react.useState(null);
	const [lanStatus, setLanStatus] = import_react.useState(null);
	const [remoteStatus, setRemoteStatus] = import_react.useState(null);
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [setupName, setSetupName] = import_react.useState("Owner CUYARA");
	const [setupPin, setSetupPin] = import_react.useState("");
	const [setupConfirmPin, setSetupConfirmPin] = import_react.useState("");
	const [currentPin, setCurrentPin] = import_react.useState("");
	const [newPin, setNewPin] = import_react.useState("");
	const [confirmNewPin, setConfirmNewPin] = import_react.useState("");
	const [regenPin, setRegenPin] = import_react.useState("");
	const [newRecoveryCodes, setNewRecoveryCodes] = import_react.useState(null);
	const [tokenLabel, setTokenLabel] = import_react.useState("Perangkat Wi-Fi");
	const [ttlMinutes, setTtlMinutes] = import_react.useState(120);
	const [tokenScope, setTokenScope] = import_react.useState("OPERATOR");
	const [pairingLabel, setPairingLabel] = import_react.useState("Laptop / Tablet LAN");
	const [pairingScope, setPairingScope] = import_react.useState("OPERATOR");
	const [issuedUrl, setIssuedUrl] = import_react.useState(null);
	const [issuedExpiresAt, setIssuedExpiresAt] = import_react.useState(null);
	const [remoteMode, setRemoteMode] = import_react.useState("RELAY_TUNNEL");
	const [remoteEnabled, setRemoteEnabled] = import_react.useState(false);
	const [relayUrl, setRelayUrl] = import_react.useState("");
	const [publicOriginUrl, setPublicOriginUrl] = import_react.useState("");
	const [hostIdInput, setHostIdInput] = import_react.useState("");
	const [hostLabelInput, setHostLabelInput] = import_react.useState("CUYARA Core Host");
	const [autoReconnectRelay, setAutoReconnectRelay] = import_react.useState(true);
	const [allowLocalRelay, setAllowLocalRelay] = import_react.useState(false);
	const [showAdvancedRemote, setShowAdvancedRemote] = import_react.useState(false);
	const [remotePairingLabel, setRemotePairingLabel] = import_react.useState("HP Remote / Laptop");
	const [remotePairingScope, setRemotePairingScope] = import_react.useState("OPERATOR");
	const [remotePairingTtlMinutes, setRemotePairingTtlMinutes] = import_react.useState(10);
	const [rotatedTokenPreview, setRotatedTokenPreview] = import_react.useState(null);
	const [showRelayGuide, setShowRelayGuide] = import_react.useState(false);
	const syncRemoteFormFromStatus = import_react.useCallback((remote) => {
		if (!remote) return;
		setRemoteMode(remote.config.mode === "DISABLED" ? "RELAY_TUNNEL" : remote.config.mode);
		setRemoteEnabled(remote.config.enabled);
		setRelayUrl(remote.config.relayUrl || "");
		setPublicOriginUrl(remote.config.publicOriginUrl || "https://itsmecuya.vercel.app");
		setHostIdInput(remote.config.hostId || "");
		setHostLabelInput(remote.config.hostLabel || "CUYARA Core Host");
		setAutoReconnectRelay(remote.config.autoReconnect);
		setAllowLocalRelay(Boolean(remote.config.allowLocalRelay));
	}, []);
	const loadPanels = import_react.useCallback(async () => {
		setErrorMsg(null);
		try {
			const [owner, lan, remote] = await Promise.all([
				controlApiClient.getOwnerSecurityStatus(),
				controlApiClient.getLanDashboardStatus().catch(() => null),
				controlApiClient.getRemoteControlStatus().catch(() => null)
			]);
			setOwnerStatus(owner);
			setLanStatus(lan);
			setRemoteStatus(remote);
			syncRemoteFormFromStatus(remote);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat status keamanan lokal.");
		}
	}, [syncRemoteFormFromStatus]);
	import_react.useEffect(() => {
		loadPanels();
	}, [loadPanels]);
	const tunnelStateNow = remoteStatus?.tunnel?.state;
	import_react.useEffect(() => {
		if (tunnelStateNow !== "CONNECTING" && tunnelStateNow !== "RECONNECTING") return;
		const timer = window.setInterval(() => {
			controlApiClient.getRemoteControlStatus().then((next) => setRemoteStatus(next)).catch(() => {});
		}, 4e3);
		return () => window.clearInterval(timer);
	}, [tunnelStateNow]);
	const copyText = async (value, label) => {
		try {
			await navigator.clipboard.writeText(value);
			setNoticeMsg(`${label} disalin ke clipboard.`);
		} catch {
			setErrorMsg(`Gagal menyalin ${label}. Salin secara manual.`);
		}
	};
	const handleSetupPin = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (setupPin.trim().length < 6) {
			setErrorMsg("PIN / kata sandi Owner minimal 6 karakter.");
			return;
		}
		if (setupPin !== setupConfirmPin) {
			setErrorMsg("Konfirmasi PIN tidak cocok.");
			return;
		}
		setBusy(true);
		try {
			const res = await controlApiClient.setupLocalOwner({
				displayName: setupName.trim() || "Owner CUYARA",
				pin: setupPin
			});
			setOwnerToken(res.ownerToken);
			setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setNewRecoveryCodes(res.recoveryCodes);
			setSetupPin("");
			setSetupConfirmPin("");
			setNoticeMsg("PIN Owner lokal aktif. Simpan 6 kode pemulihan di bawah ini!");
			await loadPanels();
			await onOwnerStatusChanged?.();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat PIN Owner.");
		} finally {
			setBusy(false);
		}
	};
	const handleChangePin = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (newPin.trim().length < 6) {
			setErrorMsg("PIN baru minimal 6 karakter.");
			return;
		}
		if (newPin !== confirmNewPin) {
			setErrorMsg("Konfirmasi PIN baru tidak cocok.");
			return;
		}
		setBusy(true);
		try {
			const res = await controlApiClient.changeLocalOwnerPin({
				currentPin,
				newPin
			});
			setOwnerToken(res.ownerToken);
			setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setCurrentPin("");
			setNewPin("");
			setConfirmNewPin("");
			setNoticeMsg("PIN Owner berhasil diperbarui. Sesi lama telah dicabut.");
			await loadPanels();
			await onOwnerStatusChanged?.();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengganti PIN Owner.");
		} finally {
			setBusy(false);
		}
	};
	const handleRegenerateCodes = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		setBusy(true);
		try {
			const res = await controlApiClient.regenerateRecoveryCodes(regenPin);
			setNewRecoveryCodes(res.recoveryCodes);
			setRegenPin("");
			setNoticeMsg("6 kode pemulihan baru dibuat. Kode lama tidak lagi berlaku.");
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat ulang kode pemulihan.");
		} finally {
			setBusy(false);
		}
	};
	const handleLockApp = async () => {
		setBusy(true);
		try {
			await controlApiClient.lockLocalOwner();
		} catch {} finally {
			clearOwnerSecurityTokens();
			setBusy(false);
			onLocked?.();
		}
	};
	const handleToggleLan = async (start) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = start ? await controlApiClient.startLanDashboard() : await controlApiClient.stopLanDashboard();
			setLanStatus(next);
			setNoticeMsg(start ? `Local Web Dashboard aktif di port ${next.port} (khusus jaringan Wi-Fi/LAN privat).` : "Local Web Dashboard LAN dihentikan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status dashboard LAN.");
		} finally {
			setBusy(false);
		}
	};
	const handleIssueLanToken = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.issueLanDashboardToken({
				label: tokenLabel.trim() || "Perangkat Wi-Fi",
				ttlMinutes,
				scope: tokenScope,
				autoStart: true
			});
			setIssuedUrl(res.url);
			setIssuedExpiresAt(res.expiresAtMs);
			setNoticeMsg(`Token dashboard LAN (${tokenScope}) diterbitkan. Tautan hanya ditampilkan sekali.`);
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menerbitkan token dashboard LAN.");
		} finally {
			setBusy(false);
		}
	};
	const handleCreatePairing = async () => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.createLanPairing({
				deviceLabel: pairingLabel.trim() || "Perangkat LAN Baru",
				scope: pairingScope,
				ttlMinutes: 10,
				autoStart: true
			});
			setLanStatus(res.status);
			setNoticeMsg(`Kode pairing 6 karakter (${res.pairing.pairingCode}) siap diklaim dari jaringan Wi-Fi selama 10 menit.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat pairing challenge LAN.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokePairing = async (pairingId) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			await controlApiClient.revokeLanPairing(pairingId);
			setNoticeMsg("Pairing LAN dicabut beserta token turunannya.");
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut pairing LAN.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokeToken = async (id) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			await controlApiClient.revokeLanDashboardToken(id);
			setNoticeMsg("Token dashboard dicabut.");
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut token.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokeAll = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.revokeAllLanDashboardTokens();
			setIssuedUrl(null);
			setNoticeMsg(`${res.revokedCount} token dashboard LAN dicabut.`);
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut semua token.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveRemoteRelay = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const effectiveMode = remoteEnabled ? remoteMode === "DISABLED" ? "RELAY_TUNNEL" : remoteMode : "DISABLED";
			const trimmedHostId = hostIdInput.trim();
			if (!trimmedHostId) {
				setErrorMsg("Host ID unik tidak boleh kosong.");
				setBusy(false);
				return;
			}
			if (/[/\\:?#@&{}()\[\]\s]/.test(trimmedHostId) || trimmedHostId.includes("..") || !/^[a-z0-9](?:[a-z0-9-]{2,46}[a-z0-9])?$/i.test(trimmedHostId)) {
				setErrorMsg("Host ID tidak valid: gunakan 4–48 karakter huruf/angka/tanda hubung \"-\" (tanpa path /remote/ atau :hostId).");
				setBusy(false);
				return;
			}
			const res = await controlApiClient.updateRemoteRelayConfig({
				mode: effectiveMode,
				enabled: remoteEnabled,
				relayUrl: allowLocalRelay && relayUrl.trim() ? relayUrl.trim() : void 0,
				publicOriginUrl: allowLocalRelay && publicOriginUrl.trim() ? publicOriginUrl.trim() : void 0,
				hostId: trimmedHostId,
				hostLabel: hostLabelInput.trim() || "CUYARA Core Host",
				autoReconnect: autoReconnectRelay,
				allowLocalRelay
			});
			setRemoteStatus(res.status);
			syncRemoteFormFromStatus(res.status);
			setNoticeMsg(res.status.config.enabled ? "Remote Control diaktifkan dengan autentikasi per-instalasi & endpoint kanonis terkunci." : "Remote Control dinonaktifkan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi Remote Control.");
		} finally {
			setBusy(false);
		}
	};
	const handleRotateHostCredentials = async () => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.rotateRemoteHostCredentials();
			setRemoteStatus(res.status);
			syncRemoteFormFromStatus(res.status);
			setNoticeMsg(res.message);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal merotasi kredensial autentikasi host.");
		} finally {
			setBusy(false);
		}
	};
	const handleReconnectRemoteTunnel = async () => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.reconnectRemoteTunnel();
			setRemoteStatus((prev) => prev ? {
				...prev,
				tunnel: res.tunnel
			} : prev);
			setNoticeMsg(res.tunnel.connected ? "Tunnel relay remote terhubung ulang." : `Status tunnel saat ini: ${res.tunnel.state}${res.tunnel.lastError ? ` (${res.tunnel.lastError})` : ""}`);
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memicu reconnect tunnel remote.");
		} finally {
			setBusy(false);
		}
	};
	const handleCreateRemotePairing = async () => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.createRemotePairing({
				deviceLabel: remotePairingLabel.trim() || "Perangkat Remote",
				scope: remotePairingScope,
				ttlMinutes: remotePairingTtlMinutes
			});
			setRemoteStatus(res.status);
			setNoticeMsg(`Kode pairing remote ${res.pairing.pairingCode} (${res.pairing.scope}) aktif selama ${remotePairingTtlMinutes} menit.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat pairing QR remote.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokeRemotePairing = async (pairingId) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			await controlApiClient.revokeRemotePairing(pairingId);
			setNoticeMsg("Pairing challenge remote dibatalkan.");
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membatalkan pairing remote.");
		} finally {
			setBusy(false);
		}
	};
	const handleRotateRemoteDeviceToken = async (deviceId) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.rotateRemoteToken(deviceId);
			setRotatedTokenPreview(res.token);
			setNoticeMsg(`Token untuk "${res.device.deviceName}" diputar (v${res.device.tokenVersion}). Sesi WS lama langsung diputus.`);
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memutar token perangkat remote.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokeRemoteDevice = async (deviceId) => {
		setBusy(true);
		setErrorMsg(null);
		try {
			await controlApiClient.revokeRemoteDevice(deviceId);
			setNoticeMsg("Akses perangkat remote dicabut & sesi WebSocket diputus.");
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut perangkat remote.");
		} finally {
			setBusy(false);
		}
	};
	const handleRevokeAllRemoteDevices = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.revokeAllRemoteDevices();
			setRotatedTokenPreview(null);
			setNoticeMsg(`${res.revokedCount} perangkat remote dicabut permanen.`);
			await loadPanels();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut semua perangkat remote.");
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]" : "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"}`,
			children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "grid gap-6 lg:grid-cols-12",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-5 w-5 text-[#10B981]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base font-bold text-[#F1F5F9]",
									children: "Keamanan Owner Lokal"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[#94A3B8]",
									children: ownerStatus?.storageMode === "KEYSTORE_FAILED" || ownerStatus?.keystoreAvailable === false ? "Android Keystore gagal — penyimpanan rahasia diblokir secara aman" : ownerStatus?.keystoreBacked ? "Terenkripsi Android Keystore (AES-256-GCM)" : ownerStatus?.storageMode === "LOCAL_KEY_FILE" ? "Peringatan: Menggunakan master key file lokal (tanpa hardware Keystore)" : "Terenkripsi AES-256-GCM lokal · Validasi di runtime"
								})] })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [ownerStatus?.configured && !ownerStatus?.isLanClient && !ownerStatus?.isRemoteClient && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: busy,
									onClick: () => void handleLockApp(),
									className: "inline-flex items-center gap-1.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FBBF24] hover:bg-[#FBBF24]/20",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Kunci Aplikasi" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => void loadPanels(),
									"aria-label": "Segarkan keamanan lokal",
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3.5 w-3.5" })
								})]
							})]
						}),
						ownerStatus && (ownerStatus.storageMode === "KEYSTORE_FAILED" || ownerStatus.keystoreAvailable === false) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-[#F43F5E]/50 bg-[#F43F5E]/10 p-3 text-xs space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-semibold text-[#FB7185] flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Kegagalan Android Keystore", ownerStatus.keystoreErrorCode && ownerStatus.keystoreErrorCode !== "NONE" ? ` (${ownerStatus.keystoreErrorCode})` : ""] })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[#94A3B8] leading-relaxed",
								children: ownerStatus.keystoreWarning || "Android Keystore gagal membuka master key. Sistem menolak fallback ke file plaintext dan memblokir perubahan rahasia."
							})]
						}),
						ownerStatus && ownerStatus.storageMode === "LOCAL_KEY_FILE" && ownerStatus.keystoreWarning && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-semibold text-[#FBBF24] flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mode Master Key File Lokal" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[#94A3B8] leading-relaxed",
								children: ownerStatus.keystoreWarning
							})]
						}),
						ownerStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-3 gap-2 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] uppercase text-[#94A3B8]",
										children: "Status PIN"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: `mt-0.5 font-semibold ${ownerStatus.configured ? "text-[#34D399]" : "text-[#FBBF24]"}`,
										children: ownerStatus.configured ? "AKTIF" : "BELUM DIATUR"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] uppercase text-[#94A3B8]",
										children: "Kode Pemulihan"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 font-mono font-semibold text-[#F1F5F9]",
										children: [ownerStatus.remainingRecoveryCodes, " tersisa"]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] uppercase text-[#94A3B8]",
										children: "Izin Sensitif"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: `mt-0.5 font-semibold ${ownerStatus.reauthValid ? "text-[#34D399]" : "text-[#94A3B8]"}`,
										children: ownerStatus.reauthValid ? "TERVERIFIKASI" : "PERLU PIN"
									})]
								})
							]
						}),
						newRecoveryCodes && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-[#34D399]/45 bg-[#34D399]/10 p-3.5 space-y-2.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-[#34D399]",
										children: "Simpan 6 Kode Pemulihan (Sekali Tampil)"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => void copyText(newRecoveryCodes.map((c, i) => `${i + 1}. ${c}`).join("\n"), "Kode pemulihan"),
										className: "inline-flex items-center gap-1 rounded border border-[#34D399]/40 bg-[#070B12] px-2 py-1 text-[11px] text-[#34D399]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Salin" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[#F1F5F9]",
									children: newRecoveryCodes.map((code) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-center",
										children: code
									}, code))
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setNewRecoveryCodes(null),
									className: "text-[11px] text-[#94A3B8] underline hover:text-[#F1F5F9]",
									children: "Tutup (saya sudah menyimpannya)"
								})
							]
						}),
						!ownerStatus?.configured ? ownerStatus?.isLanClient || ownerStatus?.isRemoteClient ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]",
							children: "Setup awal PIN Owner hanya dapat dilakukan langsung di HP host (127.0.0.1)."
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSetupPin(e),
							className: "space-y-2.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[#94A3B8]",
									children: "Atur PIN atau kata sandi Owner lokal agar pengaturan sensitif dan akses dashboard terlindungi."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: setupName,
									onChange: (e) => setSetupName(e.target.value),
									placeholder: "Nama Owner",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid gap-2 sm:grid-cols-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "password",
										required: true,
										minLength: 6,
										value: setupPin,
										onChange: (e) => setSetupPin(e.target.value),
										placeholder: "PIN / Sandi (min. 6)",
										className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "password",
										required: true,
										minLength: 6,
										value: setupConfirmPin,
										onChange: (e) => setSetupConfirmPin(e.target.value),
										placeholder: "Ulangi PIN / Sandi",
										className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy,
									className: "w-full rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
									children: "Aktifkan PIN Owner Lokal"
								})
							]
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleChangePin(e),
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-semibold text-[#F1F5F9] flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-3.5 w-3.5 text-[#10B981]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Ganti PIN / Kata Sandi Owner" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "password",
										required: true,
										value: currentPin,
										onChange: (e) => setCurrentPin(e.target.value),
										placeholder: "PIN / Sandi saat ini",
										className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2 sm:grid-cols-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 6,
											value: newPin,
											onChange: (e) => setNewPin(e.target.value),
											placeholder: "PIN baru (min. 6)",
											className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 6,
											value: confirmNewPin,
											onChange: (e) => setConfirmNewPin(e.target.value),
											placeholder: "Ulangi PIN baru",
											className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "submit",
										disabled: busy,
										className: "rounded-lg bg-[#10B981] px-3.5 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
										children: "Simpan PIN Baru"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleRegenerateCodes(e),
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#F1F5F9]",
										children: "Buat Ulang 6 Kode Pemulihan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[#94A3B8]",
										children: [
											"Jika lupa PIN, Anda juga bisa mengirim ",
											/* @__PURE__ */ import_jsx_runtime.jsx("code", {
												className: "font-mono text-[#22D3EE]",
												children: "#pinreset"
											}),
											" dari WhatsApp Owner (OTP 5 menit, hanya berlaku di HP host)."
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											value: regenPin,
											onChange: (e) => setRegenPin(e.target.value),
											placeholder: "Konfirmasi PIN Owner",
											className: "flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											disabled: busy,
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-semibold text-[#22D3EE] hover:border-[#10B981]",
											children: "Regenerate"
										})]
									})
								]
							})]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [lanStatus?.running ? /* @__PURE__ */ import_jsx_runtime.jsx(Wifi, { className: "h-5 w-5 text-[#34D399]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(WifiOff, { className: "h-5 w-5 text-[#94A3B8]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-bold text-[#F1F5F9]",
								children: [
									"Local Web Dashboard (",
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "font-mono text-[#22D3EE]",
										children: "#DASBOR"
									}),
									")"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[#94A3B8]",
								children: "Khusus Wi-Fi / LAN privat · Internet publik diblokir otomatis"
							})] })]
						}), lanStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: busy,
							onClick: () => void handleToggleLan(!lanStatus.running),
							className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${lanStatus.running ? "border border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]" : "bg-[#34D399] text-[#070B12]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Power, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lanStatus.running ? "Matikan LAN" : "Nyalakan LAN" })]
						})]
					}), !lanStatus ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[#94A3B8]",
						children: "Status Local Web Dashboard tidak tersedia pada mode ini."
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] uppercase text-[#94A3B8]",
										children: "Status Listener"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: `mt-0.5 font-mono font-semibold ${lanStatus.running ? "text-[#34D399]" : "text-[#94A3B8]"}`,
										children: lanStatus.running ? `ONLINE :${lanStatus.port}` : "NONAKTIF"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] uppercase text-[#94A3B8]",
										children: "IP LAN Terdeteksi"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 font-mono text-[#F1F5F9] truncate",
										children: lanStatus.lanIps.length > 0 ? lanStatus.lanIps.join(", ") : "127.0.0.1"
									})]
								})]
							}),
							issuedUrl && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#10B981]/45 bg-[#10B981]/10 p-3 space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[#F1F5F9]",
											children: "URL Akses LAN (Sekali Tampil)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => void copyText(issuedUrl, "URL dashboard LAN"),
											className: "inline-flex items-center gap-1 rounded border border-[#10B981]/50 bg-[#070B12] px-2 py-1 text-[11px] text-[#22D3EE]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Salin URL" })]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "break-all rounded bg-[#070B12] p-2 font-mono text-[11px] text-[#34D399]",
										children: issuedUrl
									}),
									issuedExpiresAt && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[10px] text-[#94A3B8]",
										children: ["Berlaku hingga: ", formatIndonesianDateTime(issuedExpiresAt)]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleIssueLanToken(e),
								className: "space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										"Terbitkan Token Akses LAN Baru (atau ketik",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono text-[#22D3EE]",
											children: "#DASBOR"
										}),
										" di WA)"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid gap-2 sm:grid-cols-12",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: tokenLabel,
											onChange: (e) => setTokenLabel(e.target.value),
											placeholder: "Label (mis. Laptop Rumah)",
											className: "sm:col-span-5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: tokenScope,
											onChange: (e) => setTokenScope(e.target.value),
											className: "sm:col-span-3 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 font-mono text-[11px] text-[#22D3EE]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "READ_ONLY",
													children: "READ_ONLY"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "OPERATOR",
													children: "OPERATOR"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "ADMIN_LAN",
													children: "ADMIN_LAN"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: ttlMinutes,
											onChange: (e) => setTtlMinutes(Number(e.target.value)),
											className: "sm:col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 text-[#F1F5F9]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: 15,
													children: "15m"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: 60,
													children: "1j"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: 120,
													children: "2j"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: 480,
													children: "8j"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: 1440,
													children: "24j"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											disabled: busy,
											className: "sm:col-span-2 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
											children: "Buat URL"
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-semibold text-[#F1F5F9]",
										children: [
											"Token Aktif (",
											lanStatus.activeTokenCount,
											")"
										]
									}), lanStatus.activeTokenCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleRevokeAll(),
										className: "text-[11px] font-semibold text-[#FB7185] hover:underline",
										children: "Cabut Semua"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-44 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
									children: lanStatus.tokens.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "p-3 text-[#94A3B8]",
										children: "Belum ada token dashboard LAN."
									}) : lanStatus.tokens.map((t) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 p-2.5 text-[11px]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "font-semibold text-[#F1F5F9] truncate",
														children: t.label
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "rounded bg-[#131D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]",
														children: t.scope ?? "OPERATOR"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "font-mono text-[#94A3B8]",
														children: [
															"(",
															t.tokenPreview,
															")"
														]
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-[10px] text-[#94A3B8]",
												children: [t.active ? `Aktif s/d ${formatIndonesianTimeOnly(t.expiresAtMs)}` : t.revoked ? "Dicabut" : "Kedaluwarsa", t.lastIp ? ` · IP terakhir: ${t.lastIp}` : ""]
											})]
										}), t.active && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleRevokeToken(t.id),
											title: "Cabut token ini",
											className: "inline-flex items-center gap-1 rounded border border-[#FB7185]/40 px-2 py-1 text-[10px] text-[#FB7185] hover:bg-[#FB7185]/10",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Cabut" })]
										})]
									}, t.id))
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#F1F5F9]",
										children: "Device Pairing Challenge (Kode 6 Karakter · TTL 10 Menit)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid gap-2 sm:grid-cols-12",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: pairingLabel,
												onChange: (e) => setPairingLabel(e.target.value),
												placeholder: "Nama perangkat LAN",
												className: "sm:col-span-5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-[#F1F5F9]"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
												value: pairingScope,
												onChange: (e) => setPairingScope(e.target.value),
												className: "sm:col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-1.5 font-mono text-[11px] text-[#22D3EE]",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "READ_ONLY",
														children: "READ_ONLY"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "OPERATOR",
														children: "OPERATOR"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("option", {
														value: "ADMIN_LAN",
														children: "ADMIN_LAN"
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy,
												onClick: () => void handleCreatePairing(),
												className: "sm:col-span-3 rounded-lg border border-[#06B6D4]/50 bg-[#06B6D4]/15 px-3 py-1.5 font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/25",
												children: "Buat Kode Pair"
											})
										]
									}),
									(lanStatus.pairings?.length ?? 0) > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "max-h-36 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
										children: (lanStatus.pairings ?? []).slice(0, 8).map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2 p-2 text-[11px]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center gap-2",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-bold tracking-wider text-[#34D399]",
															children: p.pairingCode
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "truncate text-[#F1F5F9]",
															children: p.deviceLabel
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "rounded bg-[#131D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]",
															children: p.scope
														})
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: [
														"Status: ",
														p.status,
														p.clientIp ? ` · IP: ${p.clientIp}` : ""
													]
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-1",
												children: [p.status === "PENDING" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => void copyText(p.pairingCode, "Kode pairing LAN"),
													className: "rounded border border-[#1E293B] px-2 py-0.5 text-[10px] text-[#22D3EE]",
													children: "Salin"
												}), p.status !== "REVOKED" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleRevokePairing(p.pairingId),
													className: "rounded border border-[#FB7185]/40 px-2 py-0.5 text-[10px] text-[#FB7185]",
													children: "Cabut"
												})]
											})]
										}, p.pairingId))
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										"Audit Log Perintah Remote LAN (",
										lanStatus.auditLogs?.length ?? 0,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-36 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
									children: !lanStatus.auditLogs || lanStatus.auditLogs.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "p-2.5 text-[11px] text-[#94A3B8]",
										children: "Belum ada aktivitas remote LAN tercatat pada sesi ini."
									}) : lanStatus.auditLogs.slice(0, 20).map((a) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 p-2 text-[10px]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[#F1F5F9] truncate",
												children: [
													"[",
													a.method,
													"] ",
													a.path
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-[#94A3B8] truncate",
												children: [
													a.tokenLabel,
													" (",
													a.scope,
													") · ",
													a.clientIp,
													" · ",
													a.detail
												]
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ${a.allowed ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F43F5E]/15 text-[#FB7185]"}`,
											children: a.statusCode
										})]
									}, a.id))
								})]
							})
						]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-12 space-y-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex h-9 w-9 items-center justify-center rounded-lg border border-[#06B6D4]/40 bg-[#06B6D4]/12 text-[#22D3EE]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-5 w-5" })
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-bold text-[#F1F5F9]",
								children: "Remote Control Internet (Lintas Jaringan · Rp0 Tunnel)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[#94A3B8]",
								children: "Kendalikan HP host dari jaringan seluler/PC eksternal tanpa port-forwarding atau IP statis"
							})] })]
						}), remoteStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${remoteStatus.tunnel.connected && remoteStatus.tunnel.state === "CONNECTED" ? "border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]" : remoteStatus.tunnel.state === "ERROR" || remoteStatus.config.authStatus === "ERROR" ? "border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#FB7185]" : remoteStatus.config.enabled ? "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]" : "border-[#1E293B] bg-[#070B12] text-[#94A3B8]"}`,
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
									remoteStatus.config.mode,
									" · ",
									remoteStatus.tunnel.state
								] })
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: busy || !remoteStatus.config.enabled || remoteStatus.config.mode !== "RELAY_TUNNEL",
								onClick: () => void handleReconnectRemoteTunnel(),
								className: "inline-flex items-center gap-1.5 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-2.5 py-1 text-[11px] font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/20 disabled:opacity-45",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Reconnect Tunnel" })]
							})]
						})]
					}), !remoteStatus ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-4 text-xs text-[#94A3B8]",
						children: [
							"Panel manajemen Remote Control hanya dapat diakses dari sesi admin / host yang memiliki izin ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-[#22D3EE]",
								children: "REMOTE_ADMIN"
							}),
							"."
						]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-6 lg:grid-cols-12 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "lg:col-span-6 space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] font-semibold text-[#34D399]",
												children: "LOKAL HOST"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8]",
												children: "Kontrol penuh HP utama (API Key & PIN)"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] font-semibold text-[#22D3EE]",
												children: "LAN #DASBOR"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8]",
												children: lanStatus?.running ? `Aktif · Port ${lanStatus.port}` : "Nonaktif (Wi-Fi lokal)"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] font-semibold text-[#FBBF24]",
												children: "REMOTE INTERNET"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8] truncate",
												children: remoteStatus.config.enabled ? `${remoteStatus.config.hostId} (${remoteStatus.config.mode})` : "Nonaktif"
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 sm:grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] uppercase text-[#94A3B8]",
													children: "Relay URL"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 font-mono text-[11px] font-semibold text-[#34D399]",
													children: remoteStatus.config.relayUrlMode === "LOCAL_STAGING_OVERRIDE" ? "staging-lokal" : "otomatis / terkunci"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 text-[10px] text-[#64748B] truncate",
													children: isRemoteBrowserClient() ? "Dikelola Host Android" : remoteStatus.config.relayUrlMode === "LOCAL_STAGING_OVERRIDE" ? remoteStatus.config.relayUrl : "Worker Outbound Kanonis"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] uppercase text-[#94A3B8]",
													children: "Browser Proxy"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 font-mono text-[11px] font-semibold text-[#34D399]",
													children: "otomatis / terkunci"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 font-mono text-[10px] text-[#64748B] truncate",
													children: remoteStatus.config.publicOriginUrl || "https://itsmecuya.vercel.app"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] uppercase text-[#94A3B8]",
													children: "Authentication"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: `mt-0.5 font-mono text-[11px] font-semibold ${remoteStatus.config.authStatus === "SECURE" ? "text-[#34D399]" : remoteStatus.config.authStatus === "ERROR" ? "text-[#FB7185]" : "text-[#FBBF24]"}`,
													children: remoteStatus.config.authStatus === "SECURE" ? "secure" : remoteStatus.config.authStatus === "ERROR" ? "error" : "provisioning required"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 font-mono text-[10px] text-[#64748B] truncate",
													children: remoteStatus.config.credentialFingerprint ? `v${remoteStatus.config.credentialVersion ?? 1} · ${remoteStatus.config.credentialFingerprint.slice(0, 12)}` : "ECDSA Per-Instalasi"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] uppercase text-[#94A3B8]",
													children: "Host Tunnel"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: `mt-0.5 font-mono font-semibold ${remoteStatus.tunnel.connected ? "text-[#34D399]" : remoteStatus.tunnel.state === "ERROR" ? "text-[#FB7185]" : "text-[#FBBF24]"}`,
													children: remoteStatus.tunnel.connected ? "connected" : "disconnected"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 font-mono text-[10px] text-[#64748B]",
													children: remoteStatus.tunnel.state
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] uppercase text-[#94A3B8]",
												children: "Last Connection"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 font-mono text-[11px] font-semibold text-[#F1F5F9] truncate",
												children: remoteStatus.tunnel.lastConnectedAtMs ? formatIndonesianDateTime(remoteStatus.tunnel.lastConnectedAtMs) : "Belum terhubung"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] uppercase text-[#94A3B8]",
												children: "Latensi & Perangkat"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-0.5 font-mono font-semibold text-[#22D3EE]",
												children: [
													remoteStatus.tunnel.latencyMs !== null ? `${remoteStatus.tunnel.latencyMs} ms` : "—",
													" ·",
													" ",
													remoteStatus.onlineDeviceCount,
													"/",
													remoteStatus.activeDeviceCount
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2.5 text-[11px] text-[#94A3B8] space-y-1.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
												"Diagnostik Koneksi:",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[#F1F5F9]",
													children: remoteStatus.config.hostLabel
												}),
												" ",
												"(",
												/* @__PURE__ */ import_jsx_runtime.jsx("code", {
													className: "font-mono text-[#22D3EE]",
													children: remoteStatus.config.hostId
												}),
												")"
											] }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[10px] text-[#64748B]",
												children: "Tanpa Secret Manual · Keystore ECDSA"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
													"Reconnect:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
														className: "text-[#F1F5F9]",
														children: [remoteStatus.tunnel.reconnectCount, "x"]
													})
												] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
													"Ping terakhir:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[#F1F5F9]",
														children: remoteStatus.tunnel.lastPingMs ? formatIndonesianTimeOnly(remoteStatus.tunnel.lastPingMs) : "—"
													})
												] }),
												remoteStatus.config.tokenExpiresAtMs && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
													"Token sesi berlaku s/d:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[#34D399]",
														children: formatIndonesianTimeOnly(remoteStatus.config.tokenExpiresAtMs)
													})
												] }),
												remoteStatus.tunnel.lastDisconnectedAtMs && !remoteStatus.tunnel.connected && /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
													"Terputus:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[#FCA5A5]",
														children: formatIndonesianTimeOnly(remoteStatus.tunnel.lastDisconnectedAtMs)
													})
												] })
											]
										}),
										remoteStatus.config.authStatusReason && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: `text-[10px] ${remoteStatus.config.authStatus === "ERROR" ? "text-[#FCA5A5]" : "text-[#FBBF24]"}`,
											children: remoteStatus.config.authStatusReason
										}),
										remoteStatus.tunnel.state === "RECONNECTING" && remoteStatus.tunnel.nextRetryDelayMs !== null && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[10px] text-[#FBBF24] font-medium",
											children: [
												"Menjadwalkan reconnect otomatis dalam ~",
												Math.max(1, Math.round(remoteStatus.tunnel.nextRetryDelayMs / 1e3)),
												" detik…"
											]
										})
									]
								}),
								remoteStatus.tunnel.remoteDashboardUrl && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[#34D399]",
											children: "URL Dashboard Remote (Browser via Proxy Vercel)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => void copyText(remoteStatus.tunnel.remoteDashboardUrl || "", "URL Dashboard Remote"),
											className: "inline-flex items-center gap-1 rounded border border-[#10B981]/45 bg-[#070B12] px-2 py-1 text-[11px] text-[#22D3EE]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Salin URL" })]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "break-all font-mono text-[11px] text-[#F1F5F9]",
										children: remoteStatus.tunnel.remoteDashboardUrl
									})]
								}),
								remoteStatus.tunnel.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-2.5 text-[11px] text-[#FB7185] space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: ["Diagnostik gangguan terakhir: ", remoteStatus.tunnel.lastError] }), getTunnelTroubleshootingHint(remoteStatus.tunnel.lastError) && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] text-[#FCA5A5]",
										children: getTunnelTroubleshootingHint(remoteStatus.tunnel.lastError)
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleSaveRemoteRelay(e),
									className: "space-y-3 rounded-xl border border-[#1E293B] bg-[#070B12] p-4",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-semibold text-[#F1F5F9]",
												children: "Aktivasi Remote Control Otomatis"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "inline-flex items-center gap-2 cursor-pointer text-[#F1F5F9]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: remoteEnabled,
													onChange: (e) => setRemoteEnabled(e.target.checked),
													className: "accent-[#10B981]"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan Remote Control" })]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] text-[#94A3B8] leading-relaxed",
											children: "Cukup aktifkan sakelar di atas lalu simpan. Relay Cloudflare & Browser Proxy Vercel sudah terkonfigurasi otomatis dengan identitas kriptografis per instalasi (tanpa input Relay Secret manual)."
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid gap-2.5 sm:grid-cols-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[11px] text-[#94A3B8] mb-1",
												children: "Nama Perangkat Host"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: hostLabelInput,
												onChange: (e) => setHostLabelInput(e.target.value),
												placeholder: "HP Server CUYARA",
												className: "w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-2.5 py-2 text-[#F1F5F9]"
											})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[11px] text-[#94A3B8] mb-1",
												children: "Host ID Unik"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												value: hostIdInput,
												onChange: (e) => setHostIdInput(e.target.value),
												placeholder: "cuyara-...",
												className: "w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-2.5 py-2 font-mono text-[#F1F5F9]"
											})] })]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "inline-flex items-center gap-1.5 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: autoReconnectRelay,
													onChange: (e) => setAutoReconnectRelay(e.target.checked),
													className: "accent-[#10B981]"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Auto-Reconnect Backoff" })]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setShowAdvancedRemote((v) => !v),
												className: "text-[11px] text-[#22D3EE] hover:underline",
												children: showAdvancedRemote ? "Tutup Opsi Developer" : "Opsi Developer / Staging Lokal"
											})]
										}),
										showAdvancedRemote && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-2.5 rounded-lg border border-[#1E293B] bg-[#0E1523] p-3 text-[11px]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid gap-2.5 sm:grid-cols-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-[#94A3B8] mb-1",
														children: "Mode Transport"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														value: remoteMode,
														onChange: (e) => setRemoteMode(e.target.value),
														className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[#22D3EE]",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "RELAY_TUNNEL",
															children: "RELAY_TUNNEL (Kanonis Worker)"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "DIRECT_ORIGIN",
															children: "DIRECT_ORIGIN (Domain Sendiri)"
														})]
													})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														className: "flex items-end pb-1",
														children: /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
															className: "inline-flex items-center gap-1.5 cursor-pointer text-[#94A3B8]",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "checkbox",
																checked: allowLocalRelay,
																onChange: (e) => setAllowLocalRelay(e.target.checked),
																className: "accent-[#06B6D4]"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mode Relay Lokal / Staging" })]
														})
													})]
												}),
												allowLocalRelay && !isRemoteBrowserClient() && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-[#94A3B8] mb-1",
													children: "Override URL Relay Staging (Lokal)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "url",
													value: relayUrl,
													onChange: (e) => setRelayUrl(e.target.value),
													placeholder: "http://127.0.0.1:8787",
													className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[#F1F5F9]"
												})] }),
												remoteMode === "DIRECT_ORIGIN" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-[#94A3B8] mb-1",
													children: "Domain HTTPS Sendiri (DIRECT_ORIGIN)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "url",
													value: publicOriginUrl,
													onChange: (e) => setPublicOriginUrl(e.target.value),
													placeholder: "https://bot.domainanda.com",
													className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[#F1F5F9]"
												})] })
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap gap-2 pt-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "submit",
												disabled: busy,
												className: "rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
												children: "Simpan & Terapkan"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: busy,
												onClick: () => void handleRotateHostCredentials(),
												className: "rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-semibold text-[#22D3EE] hover:border-[#06B6D4]/50 disabled:opacity-45",
												children: "Rotasi Kredensial Host"
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#1E293B] bg-[#070B12] overflow-hidden",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setShowRelayGuide((v) => !v),
										className: "flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[#F1F5F9] hover:bg-[#131D2E]/50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Alur Otomatis Remote Control (4 Langkah Mudah)" }), showRelayGuide ? /* @__PURE__ */ import_jsx_runtime.jsx(ChevronUp, { className: "h-4 w-4 text-[#94A3B8]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(ChevronDown, { className: "h-4 w-4 text-[#94A3B8]" })]
									}), showRelayGuide && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "border-t border-[#1E293B] p-4 space-y-2 text-[11px] text-[#94A3B8] leading-relaxed",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"1. Buka tab ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[#F1F5F9]",
													children: "Remote Control"
												}),
												" dan centang ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[#F1F5F9]",
													children: "Aktifkan Remote Control"
												}),
												", lalu tekan ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[#F1F5F9]",
													children: "Simpan & Terapkan"
												}),
												"."
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: "2. Perangkat HP Host otomatis memprovisikan kredensial ECDSA per-instalasi & token sesi berumur pendek ke Relay Worker tanpa input secret manual." }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"3. Buat kode/QR di panel ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[#F1F5F9]",
													children: "Pairing Perangkat Remote"
												}),
												" di kanan."
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"4. Buka URL Dashboard via Proxy Vercel ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("code", {
													className: "font-mono text-[#10B981]",
													children: ["https://itsmecuya.vercel.app", "/remote/{hostId}/"]
												}),
												" di perangkat lain dan klaim kode pairing."
											] })
										]
									})]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "lg:col-span-6 space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-3",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "flex items-center justify-between gap-2",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-semibold text-[#F1F5F9] flex items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Pairing Perangkat Remote (QR + Kode 8 Karakter)" })]
											})
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid gap-2 sm:grid-cols-12",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													value: remotePairingLabel,
													onChange: (e) => setRemotePairingLabel(e.target.value),
													placeholder: "Label perangkat (HP B / PC)",
													className: "sm:col-span-5 rounded-lg border border-[#1E293B] bg-[#0E1523] px-2.5 py-2 text-[#F1F5F9]"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
													value: remotePairingScope,
													onChange: (e) => setRemotePairingScope(e.target.value),
													className: "sm:col-span-3 rounded-lg border border-[#1E293B] bg-[#0E1523] px-2 py-2 font-mono text-[11px] text-[#22D3EE]",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "VIEW_ONLY",
															children: "VIEW_ONLY"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "OPERATOR",
															children: "OPERATOR"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "REMOTE_ADMIN",
															children: "REMOTE_ADMIN"
														})
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
													value: remotePairingTtlMinutes,
													onChange: (e) => setRemotePairingTtlMinutes(Number(e.target.value)),
													className: "sm:col-span-2 rounded-lg border border-[#1E293B] bg-[#0E1523] px-2 py-2 text-[#F1F5F9]",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: 5,
															children: "5m"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: 10,
															children: "10m"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: 15,
															children: "15m"
														})
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleCreateRemotePairing(),
													className: "sm:col-span-2 rounded-lg bg-[#10B981] px-2.5 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
													children: "Buat QR"
												})
											]
										}),
										remoteStatus.pairings.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "max-h-60 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#0E1523]",
											children: remoteStatus.pairings.slice(0, 6).map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center justify-between gap-3 p-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center gap-3 min-w-0",
													children: [p.qrDataUrl && p.status === "PENDING" && /* @__PURE__ */ import_jsx_runtime.jsx("img", {
														src: p.qrDataUrl,
														alt: `QR pairing ${p.pairingCode}`,
														className: "h-16 w-16 rounded border border-[#1E293B] bg-white p-0.5 shrink-0"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "min-w-0 space-y-0.5",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
															className: "flex flex-wrap items-center gap-1.5",
															children: [
																/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "font-mono font-bold text-[#34D399] tracking-wider",
																	children: p.pairingCode
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "truncate font-semibold text-[#F1F5F9]",
																	children: p.deviceLabel
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "rounded bg-[#131D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]",
																	children: p.scope
																})
															]
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
															className: "text-[10px] text-[#94A3B8]",
															children: [
																"Status: ",
																formatRemotePairingStatusLabel(p.status),
																" · Berakhir ",
																formatIndonesianTimeOnly(p.expiresAtMs)
															]
														})]
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center gap-1.5",
													children: [p.status === "PENDING" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => void copyText(p.claimUrl || p.pairingCode, p.claimUrl ? "Tautan pairing remote" : "Kode pairing remote"),
														className: "rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[10px] text-[#22D3EE]",
														children: "Salin Link"
													}), p.status !== "REVOKED" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														disabled: busy,
														onClick: () => void handleRevokeRemotePairing(p.pairingId),
														className: "rounded border border-[#FB7185]/40 px-2 py-1 text-[10px] text-[#FB7185]",
														children: "Cabut"
													})]
												})]
											}, p.pairingId))
										})
									]
								}),
								rotatedTokenPreview && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#10B981]/45 bg-[#10B981]/10 p-3 space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[#34D399]",
											children: "Token Baru Hasil Rotasi (Sekali Tampil)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => void copyText(rotatedTokenPreview, "Token remote baru"),
											className: "inline-flex items-center gap-1 rounded border border-[#10B981]/50 bg-[#070B12] px-2 py-1 text-[11px] text-[#22D3EE]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Salin Token" })]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "break-all font-mono text-[11px] text-[#F1F5F9]",
										children: rotatedTokenPreview
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-semibold text-[#F1F5F9] flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "h-4 w-4 text-[#22D3EE]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
												"Perangkat Remote Terpercaya (",
												remoteStatus.activeDeviceCount,
												" aktif)"
											] })]
										}), remoteStatus.activeDeviceCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleRevokeAllRemoteDevices(),
											className: "text-[11px] font-semibold text-[#FB7185] hover:underline",
											children: "Cabut Semua"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "max-h-52 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#0E1523]",
										children: remoteStatus.devices.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "p-3 text-[#94A3B8]",
											children: "Belum ada perangkat remote terhubung."
										}) : remoteStatus.devices.map((d) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2 p-2.5 text-[11px]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0 space-y-0.5",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "flex flex-wrap items-center gap-1.5",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																className: "font-semibold text-[#F1F5F9] truncate",
																children: d.deviceName
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																className: `rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${d.online ? "bg-[#10B981]/15 text-[#34D399]" : d.active ? "bg-[#06B6D4]/15 text-[#22D3EE]" : "bg-[#F43F5E]/15 text-[#FB7185]"}`,
																children: d.online ? `ONLINE (${d.activeWsCount} WS)` : d.active ? "TERDAFTAR" : d.revoked ? "DICABUT" : "KEDALUWARSA"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																className: "rounded bg-[#131D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]",
																children: d.scope
															})
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "text-[10px] text-[#94A3B8] truncate",
														children: [
															d.platform,
															" · ",
															d.browserHint,
															" · ",
															d.tokenPreview,
															" v",
															d.tokenVersion,
															d.lastIpHint ? ` · ${d.lastIpHint}` : ""
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "text-[10px] text-[#64748B] truncate",
														children: [
															"Terlihat: ",
															d.lastSeenAtMs ? formatIndonesianDateTime(d.lastSeenAtMs) : "—",
															" · Kedaluwarsa:",
															" ",
															formatIndonesianDateTime(d.expiresAtMs)
														]
													})
												]
											}), d.active && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleRotateRemoteDeviceToken(d.deviceId),
													className: "rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[10px] text-[#22D3EE] hover:border-[#06B6D4]/50",
													children: "Putar Token"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleRevokeRemoteDevice(d.deviceId),
													className: "rounded border border-[#FB7185]/40 px-2 py-1 text-[10px] text-[#FB7185] hover:bg-[#FB7185]/10",
													children: "Cabut"
												})]
											})]
										}, d.deviceId))
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-semibold text-[#F1F5F9]",
										children: [
											"Audit Log Akses Remote (",
											remoteStatus.auditLogs.length,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "max-h-36 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#0E1523]",
										children: remoteStatus.auditLogs.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "p-2.5 text-[11px] text-[#94A3B8]",
											children: "Belum ada aktivitas remote internet tercatat."
										}) : remoteStatus.auditLogs.slice(0, 20).map((a) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2 p-2 text-[10px]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "font-mono text-[#F1F5F9] truncate",
													children: [
														"[",
														a.method,
														"] ",
														a.path
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[#94A3B8] truncate",
													children: [
														a.deviceName,
														" (",
														a.scope,
														" · ",
														a.transport,
														") · ",
														a.detail
													]
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ${a.allowed ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F43F5E]/15 text-[#FB7185]"}`,
												children: a.statusCode
											})]
										}, a.id))
									})]
								})
							]
						})]
					})]
				})
			]
		})]
	});
};
// src/components/AssetImageSettingsPanel.tsx
function isSafeHttpsPreviewUrl(raw) {
	try {
		return new URL(raw).protocol === "https:";
	} catch {
		return false;
	}
}
function AssetImageSettingsPanel({ isId }) {
	const [snapshot, setSnapshot] = import_react.useState(null);
	const [draftUrls, setDraftUrls] = import_react.useState({});
	const [loading, setLoading] = import_react.useState(true);
	const [busyKey, setBusyKey] = import_react.useState(null);
	const [feedback, setFeedback] = import_react.useState(null);
	const [brokenPreviewKeys, setBrokenPreviewKeys] = import_react.useState({});
	const [, setMediaTicketVersion] = import_react.useState(0);
	const fileInputRefs = import_react.useRef({});
	import_react.useEffect(() => {
		return onMediaTicketChange(() => {
			setMediaTicketVersion((v) => v + 1);
			setBrokenPreviewKeys({});
		});
	}, []);
	const loadSnapshot = import_react.useCallback(async () => {
		setLoading(true);
		try {
			await ensureMediaTicket(void 0, { allowCookieSession: true }).catch(() => "");
			const resp = await fetch(getApiUrl("/api/bot/assets"), {
				credentials: "include",
				headers: getAuthHeaders()
			});
			if (!resp.ok) {
				const body = await resp.json().catch(() => null);
				throw new Error(body?.error || `HTTP ${resp.status}`);
			}
			const data = await resp.json();
			setSnapshot(data);
			const nextDrafts = {};
			for (const item of data.items) nextDrafts[item.key] = item.url;
			setDraftUrls(nextDrafts);
			setBrokenPreviewKeys({});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal memuat konfigurasi aset gambar." : "Failed to load image assets."
			});
		} finally {
			setLoading(false);
		}
	}, [isId]);
	import_react.useEffect(() => {
		loadSnapshot();
	}, [loadSnapshot]);
	const handleSave = async (key) => {
		setBusyKey(key);
		setFeedback(null);
		try {
			const url = (draftUrls[key] ?? "").trim();
			const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}`), {
				method: "PUT",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					...getAuthHeaders()
				},
				body: JSON.stringify({ url })
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			setSnapshot(body);
			setBrokenPreviewKeys((prev) => ({
				...prev,
				[key]: false
			}));
			setFeedback({
				tone: "ok",
				text: isId ? `URL ${key} berhasil disimpan.` : `${key} URL saved.`
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal menyimpan URL." : "Failed to save URL."
			});
		} finally {
			setBusyKey(null);
		}
	};
	const handleTest = async (key) => {
		setBusyKey(key);
		setFeedback(null);
		try {
			const url = (draftUrls[key] ?? "").trim();
			const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/test`), {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					...getAuthHeaders()
				},
				body: JSON.stringify(url ? { url } : {})
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			if (body.snapshot) setSnapshot(body.snapshot);
			if (body.result?.reachable) setFeedback({
				tone: "ok",
				text: isId ? `${key} dapat diakses (${body.result.httpStatus ?? "OK"} · ${body.result.contentType ?? "image"}).` : `${key} is reachable (${body.result.httpStatus ?? "OK"}).`
			});
			else setFeedback({
				tone: "err",
				text: isId ? `${key} gagal diakses: ${body.result?.error ?? "tidak dapat dijangkau"}.` : `${key} unreachable: ${body.result?.error ?? "error"}.`
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal menguji URL." : "Failed to test URL."
			});
		} finally {
			setBusyKey(null);
		}
	};
	const handleReset = async (key) => {
		setBusyKey(key);
		setFeedback(null);
		try {
			const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}`), {
				method: "DELETE",
				credentials: "include",
				headers: getAuthHeaders()
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			setSnapshot(body);
			setDraftUrls((prev) => ({
				...prev,
				[key]: ""
			}));
			setBrokenPreviewKeys((prev) => ({
				...prev,
				[key]: false
			}));
			setFeedback({
				tone: "ok",
				text: isId ? `${key} dikembalikan ke default.` : `${key} reset to default.`
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal mereset URL." : "Failed to reset URL."
			});
		} finally {
			setBusyKey(null);
		}
	};
	const handleFileUpload = async (key, file) => {
		if (!file.type.startsWith("image/")) {
			setFeedback({
				tone: "err",
				text: isId ? "File harus berupa gambar (JPG/PNG/WebP)." : "File must be an image."
			});
			return;
		}
		if (file.size > 5242880) {
			setFeedback({
				tone: "err",
				text: isId ? "Ukuran gambar maksimal 5 MB." : "Maximum image size is 5 MB."
			});
			return;
		}
		setBusyKey(key);
		setFeedback(null);
		try {
			const dataUrl = await new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result ?? ""));
				reader.onerror = () => reject(/* @__PURE__ */ new Error(isId ? "Gagal membaca file gambar." : "Failed to read file."));
				reader.readAsDataURL(file);
			});
			const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/upload`), {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					...getAuthHeaders()
				},
				body: JSON.stringify({
					imageBase64: dataUrl,
					fileName: file.name,
					mimeType: file.type
				})
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			if (body.snapshot) setSnapshot(body.snapshot);
			if (body.upload?.hostedUrl) setDraftUrls((prev) => ({
				...prev,
				[key]: body.upload.hostedUrl
			}));
			setBrokenPreviewKeys((prev) => ({
				...prev,
				[key]: false
			}));
			setFeedback({
				tone: "ok",
				text: isId ? `${key} berhasil diunggah ke ${body.upload?.providerLabel ?? "cdn.zass.in"} dan disimpan.` : `${key} uploaded and saved.`
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal mengunggah gambar." : "Upload failed."
			});
		} finally {
			setBusyKey(null);
		}
	};
	const handleRestoreAllMenuDefaults = async () => {
		setBusyKey("__restore_all__");
		setFeedback(null);
		try {
			const resp = await fetch(getApiUrl("/api/bot/assets/restore-defaults"), {
				method: "POST",
				credentials: "include",
				headers: getAuthHeaders()
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			setSnapshot(body);
			const nextDrafts = {};
			for (const item of body.items) nextDrafts[item.key] = item.url;
			setDraftUrls(nextDrafts);
			setBrokenPreviewKeys({});
			setFeedback({
				tone: "ok",
				text: isId ? "Seluruh 8 aset menu non-QRIS berhasil dipulihkan ke default lokal. Konfigurasi QRIS tetap aman." : "All 8 non-QRIS menu assets restored to local defaults. QRIS configuration preserved."
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Gagal memulihkan default aset." : "Failed to restore defaults."
			});
		} finally {
			setBusyKey(null);
		}
	};
	const handleUploadDefaultToCdn = async (key) => {
		setBusyKey(key);
		setFeedback(null);
		try {
			const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/upload-default`), {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					...getAuthHeaders()
				},
				body: JSON.stringify({ force: false })
			});
			const body = await resp.json().catch(() => null);
			if (!resp.ok) throw new Error(body?.error || `HTTP ${resp.status}`);
			if (body.snapshot) setSnapshot(body.snapshot);
			if (body.upload?.hostedUrl) setDraftUrls((prev) => ({
				...prev,
				[key]: body.upload.hostedUrl
			}));
			setFeedback({
				tone: "ok",
				text: body.skipped ? body.reason || (isId ? "URL CDN sudah valid." : "CDN URL already valid.") : isId ? `${key} diunggah ke ${body.upload?.providerLabel ?? "cdn.zass.in"} dan disimpan.` : `${key} uploaded to CDN and saved.`
			});
		} catch (err) {
			setFeedback({
				tone: "err",
				text: err instanceof Error ? err.message : isId ? "Upload CDN gagal; aset lokal tetap aktif otomatis." : "CDN upload failed; local fallback remains active."
			});
		} finally {
			setBusyKey(null);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "flex items-center gap-2 font-display text-base font-bold text-[#F1F5F9]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Image, { className: "h-4 w-4 text-[#10B981]" }), isId ? "Aset Gambar, Thumbnail & QRIS" : "Image Assets, Thumbnails & QRIS"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[#94A3B8]",
						children: isId ? "Kelola URL HTTPS terpusat untuk banner #menu, thumbnail kategori, dan QRIS donasi asli (@ITSME.CUYA) melalui hosting cdn.zass.in." : "Manage centralized HTTPS URLs for menu banners, category thumbnails, and authentic donation QRIS."
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => void handleRestoreAllMenuDefaults(),
						disabled: loading || busyKey === "__restore_all__",
						className: "inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-1.5 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-50",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" }), isId ? "Pulihkan Semua Default Aset" : "Restore All Menu Defaults"]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => void loadSnapshot(),
						disabled: loading,
						className: "inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/50 disabled:opacity-50",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), isId ? "Muat Ulang" : "Reload"]
					})]
				})]
			}),
			feedback && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${feedback.tone === "ok" ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]" : "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FDA4AF]"}`,
				children: [feedback.tone === "ok" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: feedback.text })]
			}),
			loading && !snapshot ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 text-xs text-[#94A3B8]",
				children: isId ? "Memuat daftar aset gambar..." : "Loading asset list..."
			}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "grid gap-4 md:grid-cols-2",
				children: (snapshot?.items ?? []).map((item) => {
					const draft = draftUrls[item.key] ?? "";
					const busy = busyKey === item.key;
					const previewSrc = isSafeHttpsPreviewUrl(item.url) ? item.url : item.hasLocalFallback ? buildAuthenticatedMediaUrl(`/api/bot/assets/${encodeURIComponent(item.key)}/local`) : "";
					const showPreview = Boolean(previewSrc) && !brokenPreviewKeys[item.key];
					const statusTone = item.lastCheckStatus === "REACHABLE" ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]" : item.lastCheckStatus === "UNREACHABLE" ? "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FDA4AF]" : item.hasLocalFallback ? "border-[#06B6D4]/40 bg-[#06B6D4]/10 text-[#22D3EE]" : "border-[#334155] bg-[#131D2E] text-[#94A3B8]";
					return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
						className: "flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: showPreview ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
									src: previewSrc,
									alt: item.label,
									className: "h-full w-full object-cover",
									onError: () => setBrokenPreviewKeys((prev) => ({
										...prev,
										[item.key]: true
									}))
								}) : /* @__PURE__ */ import_jsx_runtime.jsx(Image, { className: "h-5 w-5 text-[#475569]" })
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 flex-1 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
											className: "truncate text-sm font-semibold text-[#F1F5F9]",
											children: item.label
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${item.source === "CUSTOM" || item.source === "ENV" ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]" : item.source === "LOCAL_FALLBACK" ? "border-[#06B6D4]/40 bg-[#06B6D4]/10 text-[#22D3EE]" : "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FDA4AF]"}`,
												children: item.source === "CUSTOM" || item.source === "ENV" ? "CDN" : item.source === "LOCAL_FALLBACK" ? "DEFAULT LOCAL" : "NOT CONFIGURED"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${statusTone}`,
												children: item.lastCheckStatus
											})]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-mono text-[10px] text-[#22D3EE]",
										children: item.key
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[#94A3B8]",
										children: item.description
									}),
									item.hasLocalFallback && !item.url && item.defaultUrl && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[10px] text-[#64748B]",
										children: [
											isId ? "Default lokal aktif:" : "Active local default:",
											" ",
											item.defaultUrl
										]
									})
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "url",
									value: draft,
									onChange: (e) => setDraftUrls((prev) => ({
										...prev,
										[item.key]: e.target.value
									})),
									placeholder: item.hasLocalFallback && item.defaultUrl ? `Default lokal (${item.defaultUrl}) · atau https://cdn.zass.in/...` : "https://cdn.zass.in/...",
									className: "w-full rounded-lg border border-[#334155] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder:text-[#475569] focus:border-[#10B981] focus:outline-none"
								}),
								item.lastCheckError && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "flex items-center gap-1 text-[11px] text-[#FDA4AF]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5 shrink-0" }), item.lastCheckError]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleSave(item.key),
											className: "inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-[11px] font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3 w-3" }), isId ? "Simpan" : "Save"]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleTest(item.key),
											className: "inline-flex items-center gap-1 rounded-lg border border-[#334155] bg-[#131D2E] px-2.5 py-1.5 text-[11px] font-medium text-[#F1F5F9] hover:border-[#22D3EE]/50 disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-3 w-3" }), isId ? "Test URL" : "Test URL"]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => fileInputRefs.current[item.key]?.click(),
											className: "inline-flex items-center gap-1 rounded-lg border border-[#334155] bg-[#131D2E] px-2.5 py-1.5 text-[11px] font-medium text-[#F1F5F9] hover:border-[#10B981]/50 disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3 w-3" }), isId ? "Upload" : "Upload"]
										}),
										item.hasLocalFallback && item.category === "MENU" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleUploadDefaultToCdn(item.key),
											className: "inline-flex items-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#06B6D4]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#22D3EE] hover:bg-[#06B6D4]/20 disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3 w-3" }), isId ? "Upload ke CDN" : "Upload Default"]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											ref: (el) => {
												fileInputRefs.current[item.key] = el;
											},
											type: "file",
											accept: "image/jpeg,image/png,image/webp",
											className: "hidden",
											onChange: (e) => {
												const f = e.target.files?.[0];
												e.target.value = "";
												if (f) handleFileUpload(item.key, f);
											}
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleReset(item.key),
											className: "inline-flex items-center gap-1 rounded-lg border border-[#334155] bg-[#131D2E] px-2.5 py-1.5 text-[11px] font-medium text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3 w-3" }), isId ? "Reset" : "Reset"]
										})
									]
								})
							]
						})]
					}, item.key);
				})
			})
		]
	});
}
// src/components/AppPermissionsPanel.tsx
function getStatusBadge(item, isId) {
	if (item.granted || item.state === "GRANTED") return {
		label: isId ? "DIIZINKAN" : "GRANTED",
		className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
	};
	if (item.state === "PERMANENTLY_DENIED") return {
		label: isId ? "DITOLAK PERMANEN" : "BLOCKED",
		className: "border-rose-500/40 bg-rose-500/10 text-rose-300"
	};
	if (item.state === "DENIED") return {
		label: isId ? "DITOLAK" : "DENIED",
		className: "border-amber-500/40 bg-amber-500/10 text-amber-300"
	};
	if (item.state === "UNAVAILABLE") return {
		label: isId ? "MODE WEB" : "WEB PREVIEW",
		className: "border-slate-600/50 bg-slate-800/60 text-slate-300"
	};
	return {
		label: isId ? "BELUM DIMINTA" : "NOT REQUESTED",
		className: "border-sky-500/40 bg-sky-500/10 text-sky-300"
	};
}
var AppPermissionsPanel = ({ isId }) => {
	const bridge = import_react.useMemo(() => createSystemReliabilityBridge(), []);
	const [snapshot, setSnapshot] = import_react.useState(() => readAppPermissionsStatus());
	const refresh = import_react.useCallback(() => {
		setSnapshot(readAppPermissionsStatus());
	}, []);
	import_react.useEffect(() => {
		refresh();
		const unsubPerms = subscribeAppPermissions((next) => {
			setSnapshot(next);
		});
		const unsubRel = bridge.subscribe(() => {
			refresh();
		});
		const onFocus = () => refresh();
		window.addEventListener("focus", onFocus);
		document.addEventListener("visibilitychange", onFocus);
		return () => {
			unsubPerms();
			unsubRel();
			window.removeEventListener("focus", onFocus);
			document.removeEventListener("visibilitychange", onFocus);
		};
	}, [bridge, refresh]);
	const items = [
		{
			key: "notifications",
			title: isId ? "Notifikasi Foreground Service" : "Foreground Service Notifications",
			status: snapshot.notifications,
			icon: Bell,
			purpose: isId ? "Wajib agar Android menampilkan status runtime aktif dan mencegah bot dihentikan di latar belakang." : "Required so Android keeps the active runtime notification visible in the background.",
			actionLabel: isId ? "Minta Izin Notifikasi" : "Request Notifications",
			onRequest: () => {
				bridge.requestNotifications();
				setTimeout(refresh, 300);
			}
		},
		{
			key: "batteryOptimization",
			title: isId ? "Pengecualian Optimasi Baterai" : "Battery Optimization Exemption",
			status: snapshot.batteryOptimization,
			icon: BatteryCharging,
			purpose: isId ? "Wajib agar koneksi WhatsApp WebSocket tidak diputus oleh Doze Mode saat layar mati." : "Required so Android Doze Mode does not suspend the WhatsApp WebSocket connection.",
			actionLabel: isId ? "Atur Baterai" : "Configure Battery",
			onRequest: () => {
				bridge.requestDisableBatteryOptimization();
				setTimeout(refresh, 300);
			}
		},
		{
			key: "location",
			title: isId ? "Lokasi / GPS Perangkat (Opsional)" : "Device Location / GPS (Optional)",
			status: snapshot.location,
			icon: MapPin,
			purpose: isId ? "Opsional & hanya diminta saat Anda menekan tombol. Dipakai untuk status lokasi perangkat (opt-in) tanpa mencuri lokasi di latar belakang." : "Optional and only requested when you tap the button. Used solely for opt-in device location status without background tracking.",
			actionLabel: isId ? "Minta Izin Lokasi / GPS" : "Request Location / GPS",
			onRequest: () => {
				requestNativeLocationPermission();
				setTimeout(refresh, 300);
			}
		},
		{
			key: "bluetooth",
			title: isId ? "Bluetooth & Printer (Opsional)" : "Bluetooth & Printer (Optional)",
			status: snapshot.bluetooth,
			icon: Bluetooth,
			purpose: isId ? "Opsional untuk memindai dan menghubungkan printer struk Bluetooth pada fitur kasir/toko." : "Optional for scanning and connecting Bluetooth thermal receipt printers.",
			actionLabel: isId ? "Minta Izin Bluetooth" : "Request Bluetooth",
			onRequest: () => {
				requestNativeBluetoothPermission();
				setTimeout(refresh, 300);
			}
		}
	];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-5",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-col gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:flex-row sm:items-center sm:justify-between",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-1",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-5 w-5 text-emerald-400" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-bold text-[#F1F5F9]",
						children: isId ? "Pusat Izin Aplikasi Android" : "Android App Permissions Center"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-[#94A3B8]",
					children: snapshot.isNativeAndroid ? isId ? `Terhubung langsung ke native Android SDK ${snapshot.androidSdk}. Status otomatis disinkronkan saat kembali ke aplikasi.` : `Connected to native Android SDK ${snapshot.androidSdk}. Status syncs automatically when returning to the app.` : isId ? "Mode pratinjau browser: izin native Android hanya aktif di dalam APK CUYARA Core." : "Browser preview mode: native Android permissions are active inside the CUYARA Core APK."
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center gap-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: refresh,
					className: "inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#162033] px-3 py-2 text-xs font-semibold text-[#E2E8F0] transition hover:border-emerald-500/40",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3.5 w-3.5" }), isId ? "Segarkan" : "Refresh"]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => bridge.openAppPermissionsSettings(),
					className: "inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "h-3.5 w-3.5" }), isId ? "Buka Pengaturan Android" : "Open Android Settings"]
				})]
			})]
		}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "grid gap-4 md:grid-cols-2",
			children: items.map((item) => {
				const Icon = item.icon;
				const badge = getStatusBadge(item.status, isId);
				const isGranted = item.status.granted || item.status.state === "GRANTED";
				const isBlocked = item.status.state === "PERMANENTLY_DENIED";
				return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col justify-between gap-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start justify-between gap-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0B111E] text-emerald-400",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-4 w-4" })
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
									className: "text-sm font-semibold text-[#F1F5F9]",
									children: item.title
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-medium text-[#64748B]",
									children: item.status.required ? isId ? "Wajib untuk stabilitas 24/7" : "Required for 24/7 stability" : isId ? "Opsional · Tidak diminta otomatis" : "Optional · Never auto-requested"
								})] })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide ${badge.className}`,
								children: badge.label
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs leading-relaxed text-[#94A3B8]",
							children: item.purpose
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex flex-wrap items-center gap-2 pt-1",
						children: isGranted ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4" }), item.key === "location" && snapshot.isNativeAndroid ? isId ? `Aktif (${item.status.fineGranted ? "GPS Presisi" : "Lokasi Perkiraan"})` : `Active (${item.status.fineGranted ? "Precise GPS" : "Approximate"})` : isId ? "Aktif & siap digunakan" : "Active and ready"]
						}) : isBlocked ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => bridge.openAppPermissionsSettings(),
							className: "inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5" }), isId ? "Izinkan di Pengaturan Android" : "Allow in Android Settings"]
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							disabled: !snapshot.isNativeAndroid,
							onClick: item.onRequest,
							className: "inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45",
							children: item.actionLabel
						}), snapshot.isNativeAndroid && item.status.state === "DENIED" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => bridge.openAppPermissionsSettings(),
							className: "inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#162033] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-emerald-500/40",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "h-3.5 w-3.5" }), isId ? "Pengaturan" : "Settings"]
						})] })
					})]
				}, item.key);
			})
		})]
	});
};
// src/components/SystemControlView.tsx
function formatBytes(bytes) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / 1048576).toFixed(2)} MB`;
}
var SystemControlView = ({ language, isMock, info, logs = [], activeTab, onTabChange, systemMonitorProp = null, analyticsProp = null, pluginSnapshot = null, localRuntimeStatus = null, reliabilitySnap, preferences, onUpdatePreferences, onResetPreferences, config, onUpdateConfig, onOpenTechnicalDrawer, onProbeBackend, onReconnectWhatsApp, onRestartLocalRuntime, onOpenDiagnostics, onOpenAbout, batteryMode = "BALANCED", onChangeBatteryMode, onSyncConfigState, onOwnerStatusChanged, onOwnerLocked, onOpenAiSettings }) => {
	const isId = language === "id";
	const [internalTab, setInternalTab] = import_react.useState(activeTab ?? "monitor");
	const currentTab = activeTab ?? internalTab;
	const setCurrentTab = import_react.useCallback((next) => {
		setInternalTab(next);
		onTabChange?.(next);
	}, [onTabChange]);
	const [monitor, setMonitor] = import_react.useState(systemMonitorProp);
	const [analytics, setAnalytics] = import_react.useState(analyticsProp);
	const [securityLogs, setSecurityLogs] = import_react.useState([]);
	const [backups, setBackups] = import_react.useState([]);
	const [webhooks, setWebhooks] = import_react.useState({
		endpoints: [],
		logs: []
	});
	const [intelligence, setIntelligence] = import_react.useState(null);
	const [telemetrySnap, setTelemetrySnap] = import_react.useState(null);
	const [telemetrySourceFilter, setTelemetrySourceFilter] = import_react.useState("ALL");
	const [telemetrySeverityFilter, setTelemetrySeverityFilter] = import_react.useState("ALL");
	const [incidentOverview, setIncidentOverview] = import_react.useState(null);
	const [traceSnapshot, setTraceSnapshot] = import_react.useState(null);
	const [traceStatusFilter, setTraceStatusFilter] = import_react.useState("ALL");
	const [traceErrorCategoryFilter, setTraceErrorCategoryFilter] = import_react.useState("ALL");
	const [selectedTraceDetail, setSelectedTraceDetail] = import_react.useState(null);
	const [traceDetailLoading, setTraceDetailLoading] = import_react.useState(false);
	const [traceErrorMsg, setTraceErrorMsg] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(false);
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [noticeMsg, setNoticeMsg] = import_react.useState(null);
	const [restoreJson, setRestoreJson] = import_react.useState("");
	const [confirmRestoreOpen, setConfirmRestoreOpen] = import_react.useState(false);
	const [whName, setWhName] = import_react.useState("");
	const [whUrl, setWhUrl] = import_react.useState("");
	const [whSecret, setWhSecret] = import_react.useState("");
	const [pendingDeleteWebhook, setPendingDeleteWebhook] = import_react.useState(null);
	const effectiveMonitor = monitor ?? systemMonitorProp;
	const effectiveAnalytics = analytics ?? analyticsProp;
	const effectivePrefs = preferences ?? DEFAULT_CORE_PREFERENCES;
	const effectiveReliability = reliabilitySnap ?? backendReliability.getSnapshot();
	const pollInFlightRef = import_react.useRef(false);
	const loadAll = import_react.useCallback(async () => {
		if (isMock || pollInFlightRef.current) return;
		pollInFlightRef.current = true;
		setLoading(true);
		setErrorMsg(null);
		setTraceErrorMsg(null);
		try {
			const [mon, ana, sec, baks, wh, intelRes, telRes, incRes, tracesRes] = await Promise.all([
				controlApiClient.getSystemMonitor(),
				controlApiClient.getAnalytics(),
				controlApiClient.getSecurityLogs(),
				controlApiClient.listBackups(),
				controlApiClient.getWebhooksSnapshot(),
				controlApiClient.getRuntimeIntelligence().catch(() => null),
				controlApiClient.getSystemTelemetry({
					source: telemetrySourceFilter,
					severity: telemetrySeverityFilter,
					limit: 60
				}).catch(() => null),
				controlApiClient.getIncidentOverview({ limit: 15 }).catch(() => null),
				controlApiClient.getJobTraces({
					status: traceStatusFilter,
					errorCategory: traceErrorCategoryFilter,
					limit: 30
				}).catch((err) => {
					setTraceErrorMsg(err instanceof Error ? err.message : "Gagal memuat riwayat job trace.");
					return null;
				})
			]);
			setMonitor(mon);
			setAnalytics(ana);
			setSecurityLogs(sec);
			setBackups(baks);
			setWebhooks(wh);
			if (intelRes) setIntelligence(intelRes);
			if (telRes) setTelemetrySnap(telRes);
			if (incRes) setIncidentOverview(incRes);
			if (tracesRes) setTraceSnapshot(tracesRes);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat monitor sistem.");
		} finally {
			pollInFlightRef.current = false;
			setLoading(false);
		}
	}, [
		isMock,
		telemetrySourceFilter,
		telemetrySeverityFilter,
		traceStatusFilter,
		traceErrorCategoryFilter
	]);
	const handleOpenTraceDetail = import_react.useCallback(async (seed) => {
		setSelectedTraceDetail(seed);
		setTraceDetailLoading(true);
		try {
			const detail = await controlApiClient.getJobTraceDetail(seed.traceId);
			if (detail?.trace) setSelectedTraceDetail(detail.trace);
		} catch {} finally {
			setTraceDetailLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		loadAll();
	}, [loadAll]);
	import_react.useEffect(() => {
		if (isMock || currentTab !== "monitor") return;
		const timer = window.setInterval(() => {
			if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
			loadAll();
		}, 15e3);
		return () => window.clearInterval(timer);
	}, [
		isMock,
		currentTab,
		loadAll
	]);
	const handleIntelligenceRecover = async (action, botId, forceOverride = false) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.recoverRuntimeIntelligence({
				action,
				botId,
				forceOverride,
				reason: botId ? `Isolated recovery for ${botId}` : "Control Center manual recovery"
			});
			setIntelligence(res.snapshot);
			if (res.ok) setNoticeMsg(res.detail);
			else setErrorMsg(res.detail);
			await loadAll();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan pemulihan runtime.");
		} finally {
			setBusy(false);
		}
	};
	const handleOverrideCrashLoop = async (botId) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.overrideRuntimeCrashLoop(botId ? `Override manual untuk akun ${botId}` : "Override manual dari System Control", botId);
			setIntelligence(res.snapshot);
			setNoticeMsg(botId ? `Kunci crash-loop akun "${botId}" berhasil dibuka.` : "Kunci crash-loop runtime berhasil dibuka.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuka kunci crash-loop.");
		} finally {
			setBusy(false);
		}
	};
	const handleDownloadDiagnostics = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const report = await controlApiClient.getRuntimeDiagnosticReport();
			const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `cuyara-core-diagnostics-${Date.now()}.json`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			URL.revokeObjectURL(url);
			setNoticeMsg("Laporan diagnostik tersanitasi berhasil diunduh.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengunduh laporan diagnostik.");
		} finally {
			setBusy(false);
		}
	};
	const handleCreateBackup = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const rec = await controlApiClient.createBackup();
			setBackups((prev) => [rec, ...prev]);
			setNoticeMsg(`Backup ${rec.fileName} dibuat (tanpa kredensial sesi WA).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat backup.");
		} finally {
			setBusy(false);
		}
	};
	const executeRestoreBackup = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const parsed = JSON.parse(restoreJson);
			const res = await controlApiClient.restoreBackup(parsed);
			await onSyncConfigState();
			setRestoreJson("");
			setConfirmRestoreOpen(false);
			setNoticeMsg(`Restore selesai (${res.restoredSections.join(", ")}).`);
		} catch (err) {
			setConfirmRestoreOpen(false);
			setErrorMsg(err instanceof Error ? err.message : "JSON backup tidak valid.");
		} finally {
			setBusy(false);
		}
	};
	const handleRestoreBackup = () => {
		if (effectivePrefs.confirmRiskyActions) setConfirmRestoreOpen(true);
		else executeRestoreBackup();
	};
	const handleSaveWebhook = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		try {
			const next = await controlApiClient.upsertWebhook({
				name: whName,
				url: whUrl,
				secretHeader: whSecret || void 0,
				events: ["*"],
				enabled: true
			});
			setWebhooks(next);
			setWhName("");
			setWhUrl("");
			setWhSecret("");
			setNoticeMsg("Webhook tersimpan dengan validasi proteksi SSRF.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Webhook ditolak.");
		} finally {
			setBusy(false);
		}
	};
	const handleSelectBatteryMode = async (mode) => {
		if (!onChangeBatteryMode) return;
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			await onChangeBatteryMode(mode);
			await loadAll();
			setNoticeMsg(isId ? `Mode performa & baterai diubah ke ${mode}.` : `Battery & performance mode set to ${mode}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah mode baterai.");
		} finally {
			setBusy(false);
		}
	};
	const handleConfirmDeleteWebhook = async () => {
		if (!pendingDeleteWebhook) return;
		setBusy(true);
		setErrorMsg(null);
		try {
			const next = await controlApiClient.deleteWebhook(pendingDeleteWebhook.id);
			setWebhooks(next);
			setNoticeMsg(`Webhook "${pendingDeleteWebhook.name}" dihapus.`);
			setPendingDeleteWebhook(null);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus webhook.");
		} finally {
			setBusy(false);
		}
	};
	const tabDefinitions = [
		{
			id: "monitor",
			label: isId ? "Runtime" : "Monitor",
			icon: Cpu
		},
		{
			id: "activity",
			label: isId ? "Aktivitas" : "Activity",
			icon: Activity
		},
		{
			id: "recovery",
			label: isId ? "Pemulihan" : "Recovery",
			icon: LifeBuoy
		},
		{
			id: "migration",
			label: isId ? "Migrasi" : "Migration",
			icon: FolderLock
		},
		{
			id: "settings",
			label: isId ? "Setelan" : "Settings",
			icon: Settings
		},
		{
			id: "permissions",
			label: isId ? "Izin Aplikasi" : "Permissions",
			icon: ShieldCheck
		},
		{
			id: "assets",
			label: isId ? "Aset Gambar" : "Assets",
			icon: Image
		},
		{
			id: "analytics",
			label: isId ? "Analitik" : "Analytics",
			icon: ChartColumn
		},
		{
			id: "security",
			label: isId ? "Keamanan" : "Security",
			icon: ShieldCheck
		},
		{
			id: "webhooks",
			label: "Webhooks",
			icon: Webhook
		}
	];
	const fallbackBotInfo = info ?? {
		isMock,
		runtimeLabel: isMock ? "Mock Preview" : "Node.js Runtime",
		runtimeEnvironment: isMock ? "MOCK_PREVIEW" : "NODE_BACKEND",
		sourceRepository: "",
		connectionState: "DISCONNECTED",
		connectedPhone: null,
		connectedName: null,
		connectedJid: null,
		sessionExists: false,
		sessionDirectory: "core_bot/auth_info_baileys",
		lastQrData: null,
		lastPairingCode: null,
		lastUpdatedAtMs: Date.now(),
		lastError: null,
		stats: {
			storiesRead: 0,
			storiesLiked: 0,
			mediaDownloaded: 0,
			viewOnceCaptured: 0,
			callsRejected: 0,
			groupKicks: 0,
			storiesPosted: 0,
			messagesIn: 0,
			messagesOut: 0
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-xl font-extrabold text-[#F1F5F9]",
								children: isId ? "Pusat Sistem & Kontrol CUYARA Core" : "CUYARA Core System Control"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-[#94A3B8]",
								children: isId ? "Monitor runtime Node.js, aktivitas nyata, pemulihan insiden, migrasi terenkripsi AES-256-GCM, preferensi aplikasi, keamanan LAN, dan webhook." : "Node.js runtime monitor, observed activity, incident recovery, AES-256-GCM encrypted migration, app preferences, LAN security, and webhooks."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [onOpenTechnicalDrawer && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => onOpenTechnicalDrawer("runtime"),
								className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-3 py-1.5 text-xs font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersVertical, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Inspector Teknis" : "Technical Drawer" })]
							}), !isMock && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: loading,
								onClick: () => void loadAll(),
								"aria-label": "Refresh monitor",
								className: "rounded-lg border border-[#1E293B] bg-[#131D2E] p-2 text-[#94A3B8] hover:border-[#10B981]/50 hover:text-[#F1F5F9] disabled:opacity-50",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-4 w-4 ${loading ? "animate-spin text-[#10B981]" : ""}` })
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-4 flex flex-wrap gap-1.5 rounded-xl border border-[#1E293B] bg-[#070B12] p-1.5",
						children: tabDefinitions.map((item) => {
							const Icon = item.icon;
							const active = currentTab === item.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setCurrentTab(item.id),
								className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${active ? "bg-[#10B981] text-[#052E16]" : "text-[#94A3B8] hover:bg-[#131D2E] hover:text-[#F1F5F9]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label })]
							}, item.id);
						})
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]" : "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]"}`,
						children: [errorMsg ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: errorMsg || noticeMsg })]
					})
				]
			}),
			currentTab === "activity" && /* @__PURE__ */ import_jsx_runtime.jsx(ActivityMonitorSection, {
				language,
				logs,
				analytics: effectiveAnalytics,
				systemMonitor: effectiveMonitor,
				onRefreshAnalytics: isMock ? void 0 : loadAll
			}),
			currentTab === "recovery" && /* @__PURE__ */ import_jsx_runtime.jsx(ErrorRecoveryCenterSection, {
				language,
				botInfo: fallbackBotInfo,
				localRuntimeStatus,
				reliabilitySnap: effectiveReliability,
				pluginSnapshot,
				onProbeBackend: onProbeBackend ?? loadAll,
				onReconnectWhatsApp: onReconnectWhatsApp ?? (async () => {}),
				onRestartLocalRuntime,
				onOpenMigration: () => setCurrentTab("migration")
			}),
			currentTab === "settings" && /* @__PURE__ */ import_jsx_runtime.jsx(CoreSettingsPanel, {
				language,
				preferences: effectivePrefs,
				onUpdatePreferences: onUpdatePreferences ?? (() => {}),
				onResetPreferences: onResetPreferences ?? (() => {}),
				config: config ?? DEFAULT_AUTOREADSTORY_CONFIG,
				onUpdateConfig: onUpdateConfig ?? (async () => {}),
				onOpenTechnicalDrawer: onOpenTechnicalDrawer ?? (() => {}),
				onOpenMigrationTab: () => setCurrentTab("migration"),
				onOpenDiagnostics,
				onOpenAbout
			}),
			currentTab === "migration" && (isMock ? /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "font-display text-base font-bold text-[#F1F5F9]",
					children: isId ? "Migrasi Konfigurasi Terenkripsi" : "Encrypted Configuration Migration"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs leading-relaxed text-[#94A3B8]",
					children: isId ? "Ekspor dan impor konfigurasi terenkripsi AES-256-GCM memerlukan backend Node.js aktif agar validasi skema, dekripsi, dan penulisan terisolasi berjalan aman." : "AES-256-GCM encrypted export/import requires the active Node.js backend."
				})]
			}) : /* @__PURE__ */ import_jsx_runtime.jsx(EncryptedConfigMigrationPanel, {
				language,
				onSyncConfigState: async () => {
					await onSyncConfigState();
					await loadAll();
				}
			})),
			isMock && (currentTab === "monitor" || currentTab === "analytics" || currentTab === "security" || currentTab === "webhooks") && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "font-display text-lg font-bold text-[#F1F5F9]",
					children: "System Monitor, Analytics, Security & Webhooks"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-sm text-[#94A3B8]",
					children: isId ? "Telemetri memori Node.js, audit keamanan, backup JSON, dan webhook SSRF-safe memerlukan backend Node.js aktif. Gunakan tab Aktivitas, Pemulihan, atau Setelan di atas untuk simulasi preview." : "Node.js memory telemetry, security audit, backups, and SSRF-safe webhooks require an active backend."
				})]
			}),
			!isMock && currentTab === "monitor" && !effectiveMonitor && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-sm font-bold text-[#F1F5F9]",
						children: loading ? isId ? "Memuat Telemetri Runtime Node.js..." : "Loading Node.js Runtime Telemetry..." : isId ? "Telemetri Runtime Belum Tersedia" : "Runtime Telemetry Unavailable"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[#94A3B8]",
						children: loading ? isId ? "Mengambil snapshot memori, thermal, antrean worker, dan koneksi loopback." : "Fetching live memory, thermal, worker queue, and loopback snapshot." : isId ? "Pastikan backend CUYARA Core berjalan lalu muat ulang snapshot monitor." : "Ensure the CUYARA Core backend is reachable and retry loading the monitor snapshot."
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					disabled: loading,
					onClick: () => void loadAll(),
					className: "inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: loading ? isId ? "Memuat..." : "Loading..." : isId ? "Muat Ulang" : "Retry" })]
				})]
			}),
			!isMock && currentTab === "monitor" && effectiveMonitor && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "grid grid-cols-2 gap-4 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[#94A3B8]",
									children: "Node RSS / Heap"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums",
									children: [
										effectiveMonitor.memoryRssMb,
										" / ",
										effectiveMonitor.heapUsedMb,
										" MB"
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[#94A3B8]",
									children: "OS Free / Total RAM"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums",
									children: [
										effectiveMonitor.systemFreeMb,
										" / ",
										effectiveMonitor.systemTotalMb,
										" MB"
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[#94A3B8]",
									children: "Storage data/"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-mono text-lg font-bold text-[#34D399] tabular-nums",
									children: formatBytes(effectiveMonitor.storageUsedBytes)
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[#94A3B8]",
									children: "Connected Uptime"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 font-mono text-lg font-bold text-[#22D3EE] tabular-nums",
									children: [Math.floor(effectiveMonitor.uptimeMs / 1e3), "s"]
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "grid gap-6 lg:grid-cols-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 pb-2 border-b border-[#1E293B]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[#F1F5F9]",
									children: "Runtime Environment & Active Queues"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2 font-mono",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "CUYARA Core:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[#F1F5F9]",
										children: ["v", effectiveMonitor.cuyaraCoreVersion]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "Baileys Locked:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#F1F5F9]",
										children: effectiveMonitor.baileysVersion
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "Node.js:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[#F1F5F9]",
										children: [
											effectiveMonitor.nodeVersion,
											" (",
											effectiveMonitor.platform,
											"/",
											effectiveMonitor.arch,
											")"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "Active Scheduler:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#F1F5F9] tabular-nums",
										children: effectiveMonitor.activeQueues.scheduler
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "Active Workflows:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#F1F5F9] tabular-nums",
										children: effectiveMonitor.activeQueues.workflows
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#94A3B8]",
										children: "Active Webhooks:"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[#F1F5F9] tabular-nums",
										children: effectiveMonitor.activeQueues.webhooks
									})
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[#F1F5F9] border-b border-[#1E293B] pb-2",
									children: "Deteksi Dependensi & Kapabilitas"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [Object.entries(effectiveMonitor.dependencies).map(([k, ok]) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: `rounded border px-2.5 py-1 font-mono text-[11px] ${ok ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]" : "border-[#1E293B] bg-[#070B12] text-[#94A3B8]"}`,
										children: [
											k,
											": ",
											ok ? "READY" : "UNSET"
										]
									}, k)), onOpenAiSettings && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: onOpenAiSettings,
										className: "rounded border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22",
										children: "Atur Gemini Global →"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[#94A3B8]",
									children: effectiveMonitor.runtimeCapabilities.docxConversionNote
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[#94A3B8]",
									children: effectiveMonitor.runtimeCapabilities.qrMediaUrlNote
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[#94A3B8]",
									children: effectiveMonitor.runtimeCapabilities.stickerAudioEngineNote
								})
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(BatteryCharging, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-sm font-bold text-[#F1F5F9]",
										children: "Power & Thermal Governor (Android Performance Mode)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-[#94A3B8]",
										children: "Atur konkurensi worker & interval scheduler agar hemat baterai dan mencegah overheat saat bot berjalan 24/7."
									})] })]
								}), effectiveMonitor.powerThermal && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: `inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[11px] font-semibold ${effectiveMonitor.powerThermal.thermalState === "CRITICAL" ? "border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FB7185]" : effectiveMonitor.powerThermal.thermalState === "HIGH" ? "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]" : effectiveMonitor.powerThermal.thermalState === "MODERATE" ? "border-[#06B6D4]/45 bg-[#06B6D4]/10 text-[#22D3EE]" : "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Thermometer, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Thermal: ", effectiveMonitor.powerThermal.thermalState] })]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 font-mono text-[11px] text-[#94A3B8]",
										children: ["Android OS: ", effectiveMonitor.powerThermal.androidThermalStatus]
									})]
								})]
							}),
							onChangeBatteryMode && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-1 gap-2.5 sm:grid-cols-3",
								children: [
									{
										mode: "BATTERY_SAVER",
										title: "Hemat Baterai",
										desc: "Interval scheduler 45s, konkurensi minimal (1 worker), prioritas efisiensi daya."
									},
									{
										mode: "BALANCED",
										title: "Seimbang (Default)",
										desc: "Scheduler adaptif 15s, konkurensi optimal untuk stabilitas & daya tahan 24 jam."
									},
									{
										mode: "PERFORMANCE",
										title: "Performa Penuh",
										desc: "Scheduler cepat 10s, antrean paralel maksimal (tetap dibatasi otomatis jika panas)."
									}
								].map((item) => {
									const activeMode = (effectiveMonitor.powerThermal?.batteryMode ?? batteryMode) === item.mode;
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleSelectBatteryMode(item.mode),
										className: `rounded-xl border p-3 text-left transition-colors ${activeMode ? "border-[#10B981] bg-[#10B981]/12" : "border-[#1E293B] bg-[#070B12] hover:border-[#334155]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-display text-xs font-bold text-[#F1F5F9]",
												children: item.title
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${activeMode ? "bg-[#10B981] text-[#052E16]" : "bg-[#0E1523] text-[#94A3B8]"}`,
												children: item.mode
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1.5 text-[11px] text-[#94A3B8] leading-relaxed",
											children: item.desc
										})]
									}, item.mode);
								})
							}),
							effectiveMonitor.powerThermal && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Scheduler Interval"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [(effectiveMonitor.powerThermal.schedulerIntervalMs / 1e3).toFixed(0), "s"]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] text-[#94A3B8]",
												children: "Thermal Throttling"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: `mt-1 text-sm font-bold ${effectiveMonitor.powerThermal.thermalThrottled ? "text-[#FBBF24]" : "text-[#34D399]"}`,
												children: effectiveMonitor.powerThermal.thermalThrottled ? "ACTIVE" : "NORMAL"
											}),
											effectiveMonitor.powerThermal.reason && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8] truncate",
												title: effectiveMonitor.powerThermal.reason,
												children: effectiveMonitor.powerThermal.reason
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Suhu & Baterai"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [
												effectiveMonitor.powerThermal.lastTemperatureC !== null ? `${effectiveMonitor.powerThermal.lastTemperatureC}°C` : "--",
												" ",
												"·",
												" ",
												effectiveMonitor.powerThermal.lastBatteryPercent !== null ? `${effectiveMonitor.powerThermal.lastBatteryPercent}%` : "--"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] text-[#94A3B8]",
												children: "Non-Essential Deferral"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
												children: effectiveMonitor.powerThermal.nonEssentialPaused ? "DEFERRED" : "RUNNING"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8] tabular-nums",
												children: [
													"bg ",
													effectiveMonitor.powerThermal.deferredBackgroundTasks,
													" · media",
													" ",
													effectiveMonitor.powerThermal.deferredStoryDownloads
												]
											})
										]
									})
								]
							})
						]
					}),
					effectiveMonitor.performance && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[#F1F5F9]",
									children: "Performa & Latency Runtime"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-mono text-[11px] text-[#94A3B8] tabular-nums",
									children: ["Rate-limited publik: ", effectiveMonitor.performance.rateLimitedCommands]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-2 gap-2.5 sm:grid-cols-4",
								children: [
									["story", "Story Queue"],
									["media", "Media Worker"],
									["background", "Background Worker"],
									["aiReply", "AI Reply Queue"]
								].map(([qKey, label]) => {
									const q = effectiveMonitor.performance.queues[qKey];
									return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: `rounded-lg border p-3 font-mono ${q.backlogged ? "border-[#F59E0B]/55 bg-[#F59E0B]/8" : "border-[#1E293B] bg-[#070B12]"}`,
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center justify-between gap-1",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[#94A3B8]",
													children: label
												}), q.backlogged && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-1 py-0.5 text-[9px] font-bold text-[#FBBF24]",
													children: "BACKLOG"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
												children: [
													q.active,
													"/",
													q.concurrency,
													" aktif · ",
													q.pending,
													" antre"
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8] tabular-nums",
												children: [
													"ok ",
													q.completed,
													" · fail ",
													q.failed,
													" · to ",
													q.timedOut ?? 0,
													" · rty ",
													q.retried ?? 0
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-0.5 text-[10px] text-[#22D3EE] tabular-nums",
												children: [
													"avg ",
													q.avgExecMs ?? 0,
													"ms · p95 ",
													q.p95ExecMs ?? 0,
													"ms",
													(q.oldestPendingAgeMs ?? 0) > 0 ? ` · wait ${((q.oldestPendingAgeMs ?? 0) / 1e3).toFixed(1)}s` : ""
												]
											})
										]
									}, qKey);
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "overflow-x-auto rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
									className: "w-full text-left font-mono text-[11px] tabular-nums",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", {
										className: "border-b border-[#1E293B] text-[#94A3B8]",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2",
												children: "Kategori"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2 text-right",
												children: "Hit"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2 text-right",
												children: "Avg (ms)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2 text-right",
												children: "P95 (ms)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2 text-right",
												children: "Max (ms)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "px-3 py-2 text-right",
												children: "Last (ms)"
											})
										] })
									}), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
										className: "divide-y divide-[#1E293B]/60 text-[#F1F5F9]",
										children: [
											"MESSAGE_INCOMING",
											"COMMAND_LIGHT",
											"COMMAND_MEDIA",
											"COMMAND_AI",
											"AI_AUTO_REPLY",
											"STORY_WATCHER",
											"BACKGROUND_MEDIA"
										].map((cat) => {
											const row = effectiveMonitor.performance.categories[cat];
											if (!row) return null;
											return /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-[#22D3EE]",
													children: cat
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-right",
													children: row.count
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-right",
													children: row.avgMs
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-right",
													children: row.p95Ms
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-right",
													children: row.maxMs
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("td", {
													className: "px-3 py-1.5 text-right",
													children: row.lastMs
												})
											] }, cat);
										})
									})]
								})
							}),
							info && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono pt-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Recovery Status"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: `mt-1 text-sm font-bold ${info.reconnectRecoveryStatus === "EXHAUSTED" ? "text-[#FB7185]" : info.reconnectRecoveryStatus === "WAITING_NETWORK" ? "text-[#22D3EE]" : info.reconnectRecoveryStatus === "RECONNECTING" ? "text-[#FBBF24]" : info.reconnectRecoveryStatus === "RECOVERED" ? "text-[#34D399]" : "text-[#F1F5F9]"}`,
											children: info.reconnectRecoveryStatus ?? "IDLE"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Reconnect Attempts"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [
												"#",
												info.reconnectAttempts ?? 0,
												info.networkState ? ` · ${info.networkState}` : ""
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Slow Handler (≥1.5s)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm font-bold text-[#FBBF24] tabular-nums",
											children: info.latencySummary?.slowHandlersCount ?? 0
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Last Disconnect / Reason"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-[11px] font-semibold text-[#F1F5F9] truncate",
											title: info.lastReconnectReason ?? void 0,
											children: info.lastReconnectReason || (info.lastRecoveredAtMs ? `Recovered ${formatIndonesianTimeOnly(info.lastRecoveredAtMs)}` : "-")
										})]
									})
								]
							})
						]
					}),
					intelligence && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "font-display text-sm font-bold text-[#F1F5F9]",
											children: "Runtime Intelligence & Self-Healing"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: `rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${intelligence.healthGrade === "OPTIMAL" ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]" : intelligence.healthGrade === "DEGRADED" ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]"}`,
											children: [
												"Score ",
												intelligence.healthScore,
												"/100 (",
												intelligence.healthGrade,
												")"
											]
										}),
										intelligence.diagnosis && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: `rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${intelligence.diagnosis.status === "HEALTHY" ? "border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]" : intelligence.diagnosis.status === "RECOVERING" || intelligence.diagnosis.status === "HIGH_LOAD" ? "border-[#22D3EE]/45 bg-[#06B6D4]/12 text-[#22D3EE]" : intelligence.diagnosis.status === "DEGRADED" ? "border-[#F59E0B]/50 bg-[#F59E0B]/12 text-[#FBBF24]" : "border-[#F43F5E]/50 bg-[#F43F5E]/15 text-[#FB7185]"}`,
											children: ["Diagnosis: ", intelligence.diagnosis.status]
										}),
										intelligence.crashLoopProtection.locked && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "rounded border border-[#F43F5E]/50 bg-[#F43F5E]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FB7185]",
											children: "CRASH-LOOP LOCKED"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 text-[11px] text-[#94A3B8]",
									children: "Monitor event-loop lag, tekanan memori, backoff eksponensial, isolasi crash per akun, diagnosis runtime kontekstual, dan laporan diagnostik tersanitasi."
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleIntelligenceRecover("AUTO"),
											className: "rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
											children: "Auto-Heal Runtime"
										}),
										intelligence.crashLoopProtection.locked && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleOverrideCrashLoop(),
											className: "rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3 py-1.5 font-semibold text-[#FBBF24] hover:bg-[#F59E0B]/25 disabled:opacity-50",
											children: "Buka Kunci Crash-Loop"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: busy,
											onClick: () => void handleDownloadDiagnostics(),
											className: "inline-flex items-center gap-1 rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-3 py-1.5 font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22 disabled:opacity-50",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Unduh Diagnostik JSON" })]
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2.5 sm:grid-cols-5 font-mono",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Event Loop Lag"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#22D3EE] tabular-nums",
											children: [intelligence.resources.eventLoopLagMs, " ms"]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Heap & RSS RAM"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [
												intelligence.resources.heapUsedMb,
												" / ",
												intelligence.resources.memoryRssMb,
												" MB"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "CPU & Load (1m)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [
												intelligence.resources.cpuPercent,
												"% · ",
												intelligence.resources.loadAvg1m.toFixed(2)
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "WhatsApp Accounts"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#34D399] tabular-nums",
											children: [
												intelligence.subsystems.waConnectedAccounts,
												"/",
												intelligence.subsystems.waTotalAccounts,
												" online",
												(intelligence.subsystems.waOfflineAccounts ?? 0) > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "ml-1.5 text-xs font-normal text-[#FBBF24]",
													children: [
														"(",
														intelligence.subsystems.waOfflineAccounts,
														" net-wait)"
													]
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] text-[#94A3B8]",
												children: "Backpressure"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: `mt-1 text-sm font-bold tabular-nums ${intelligence.backpressure?.level === "CRITICAL" ? "text-[#FB7185]" : intelligence.backpressure?.level === "HIGH" || intelligence.backpressure?.level === "ELEVATED" ? "text-[#FBBF24]" : "text-[#34D399]"}`,
												children: intelligence.backpressure?.level ?? "NORMAL"
											}),
											intelligence.backpressure && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-0.5 text-[10px] text-[#94A3B8] truncate",
												title: intelligence.backpressure.reason,
												children: [
													"caps s:",
													intelligence.backpressure.concurrencyCaps.story,
													" m:",
													intelligence.backpressure.concurrencyCaps.media,
													" b:",
													intelligence.backpressure.concurrencyCaps.background,
													" ai:",
													intelligence.backpressure.concurrencyCaps.aiReply
												]
											})
										]
									})
								]
							}),
							intelligence.diagnosis && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3.5 space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-display text-xs font-bold text-[#F1F5F9]",
											children: "Operational Diagnosis:"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-xs text-[#22D3EE]",
											children: intelligence.diagnosis.summary
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-[10px] text-[#94A3B8] tabular-nums",
										children: [
											"API avg ",
											intelligence.apiLatency.avgMs,
											"ms · p95 ",
											intelligence.apiLatency.p95Ms,
											"ms",
											intelligence.diagnosis.previousStatus ? ` · Prev: ${intelligence.diagnosis.previousStatus}` : "",
											intelligence.diagnosis.changedAtMs ? ` (${formatIndonesianTimeOnly(intelligence.diagnosis.changedAtMs)})` : ""
										]
									})]
								}), intelligence.diagnosis.reasons.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex flex-wrap gap-1.5",
									children: intelligence.diagnosis.reasons.map((reason, rIdx) => /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "rounded border border-[#1E293B] bg-[#0E1523] px-2 py-0.5 text-[11px] text-[#CBD5E1]",
										children: reason
									}, rIdx))
								})]
							}),
							intelligence.queueSummary && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-3 rounded-lg border border-[#1E293B] bg-[#070B12] p-4 font-mono",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-display text-xs font-bold text-[#F1F5F9]",
											children: "Queue & Worker Intelligence (Backend Live)"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-[10px] text-[#94A3B8] tabular-nums",
											children: [
												"Sockets ",
												intelligence.queueSummary.activeSockets,
												" · Listeners",
												" ",
												intelligence.queueSummary.attachedListeners,
												" · Success",
												" ",
												intelligence.queueSummary.successRatePercent,
												"% · Non-TO Fail",
												" ",
												intelligence.queueSummary.failureExcludingTimeoutRatePercent ?? intelligence.queueSummary.failureRatePercent,
												"% · Timeout",
												" ",
												intelligence.queueSummary.timeoutRatePercent,
												"%"
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 gap-2 sm:grid-cols-6",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Queued / Active"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#22D3EE] tabular-nums",
													children: [
														intelligence.queueSummary.queuedTotal,
														" / ",
														intelligence.queueSummary.activeTotal
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Completed / Failed"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#34D399] tabular-nums",
													children: [
														intelligence.queueSummary.completedTotal,
														" /",
														" ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "text-[#FB7185]",
															children: intelligence.queueSummary.failedTotal
														})
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Timeout / Retry"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#FBBF24] tabular-nums",
													children: [
														intelligence.queueSummary.timedOutTotal,
														" / ",
														intelligence.queueSummary.retriedTotal
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Dedup / Cancel"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums",
													children: [
														intelligence.queueSummary.deduplicatedTotal,
														" /",
														" ",
														intelligence.queueSummary.cancelledTotal
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Wait / Oldest Age"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums",
													children: [
														intelligence.queueSummary.avgWaitMs,
														"ms /",
														" ",
														(intelligence.queueSummary.oldestPendingAgeMs / 1e3).toFixed(1),
														"s"
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded border border-[#1E293B] bg-[#0E1523] p-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[10px] text-[#94A3B8]",
													children: "Exec Avg / P95"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-0.5 text-xs font-bold text-[#F1F5F9] tabular-nums",
													children: [
														intelligence.queueSummary.avgExecMs,
														" / ",
														intelligence.queueSummary.p95ExecMs,
														" ms"
													]
												})]
											})
										]
									}),
									intelligence.queueSummary.bottlenecks.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1.5 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/8 p-2.5 text-[11px]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[#FBBF24]",
											children: "Indikator Bottleneck & Rekomendasi Antrean"
										}), intelligence.queueSummary.bottlenecks.map((b) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "text-[#F1F5F9]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: `mr-1.5 font-bold ${b.severity === "CRITICAL" ? "text-[#FB7185]" : "text-[#FBBF24]"}`,
													children: [
														"[",
														b.severity,
														"]"
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: b.indicator }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-[#94A3B8]",
													children: [" — ", b.recommendationId]
												})
											]
										}, b.id))]
									}),
									intelligence.queueSummary.perAccount.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "overflow-x-auto rounded border border-[#1E293B] bg-[#0E1523]",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
											className: "w-full text-left text-[11px] tabular-nums",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", {
												className: "border-b border-[#1E293B] text-[#94A3B8]",
												children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5",
														children: "Akun Bot"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Queue"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Active"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Done/Fail"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Timeout/Retry"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Avg/P95 ms"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("th", {
														className: "px-2.5 py-1.5 text-right",
														children: "Sock/List"
													})
												] })
											}), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
												className: "divide-y divide-[#1E293B]/60 text-[#F1F5F9]",
												children: intelligence.queueSummary.perAccount.map((acc) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "px-2.5 py-1.5",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "text-[#22D3EE]",
															children: acc.botLabel || acc.botId
														}), acc.backlogged && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "ml-1.5 rounded border border-[#F59E0B]/45 px-1 text-[9px] text-[#FBBF24]",
															children: "BACKLOG"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "px-2.5 py-1.5 text-right",
														children: acc.queued
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "px-2.5 py-1.5 text-right",
														children: acc.active
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "px-2.5 py-1.5 text-right",
														children: [
															acc.completed,
															"/",
															acc.failed
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "px-2.5 py-1.5 text-right",
														children: [
															acc.timedOut,
															"/",
															acc.retried
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "px-2.5 py-1.5 text-right",
														children: [
															acc.avgExecMs,
															"/",
															acc.p95ExecMs
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "px-2.5 py-1.5 text-right",
														children: [
															acc.activeSockets,
															"/",
															acc.attachedListeners
														]
													})
												] }, acc.botId))
											})]
										})
									})
								]
							}),
							intelligence.accountIsolation && Object.keys(intelligence.accountIsolation).length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: "Isolasi Pemulihan Per-Akun"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3",
									children: Object.values(intelligence.accountIsolation).map((acc) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-2",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-bold text-[#F1F5F9]",
													children: acc.botId
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `rounded border px-1.5 py-0.5 font-mono text-[10px] ${acc.locked ? "border-[#F43F5E]/50 text-[#FB7185]" : acc.attemptsInWindow > 0 ? "border-[#F59E0B]/50 text-[#FBBF24]" : "border-[#10B981]/45 text-[#34D399]"}`,
													children: acc.locked ? "ISOLATED LOCK" : `${acc.attemptsInWindow} fail · recovery ${acc.totalRecoveries}`
												})]
											}),
											acc.lastError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[#94A3B8] truncate",
												title: acc.lastError,
												children: acc.lastError
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleIntelligenceRecover("RECONNECT_WA", acc.botId),
													className: "rounded border border-[#10B981]/45 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399] hover:bg-[#10B981]/20",
													children: "Reconnect Akun"
												}), acc.locked && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: busy,
													onClick: () => void handleOverrideCrashLoop(acc.botId),
													className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-1 text-[11px] text-[#FBBF24]",
													children: "Unlock Akun"
												})]
											})
										]
									}, acc.botId))
								})]
							}),
							(intelligence.deductions.length > 0 || intelligence.recommendations.length > 0) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid gap-3 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#F1F5F9]",
										children: "Faktor Penalti Kesehatan"
									}), intelligence.deductions.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[#34D399]",
										children: "Tidak ada penalti kesehatan saat ini."
									}) : intelligence.deductions.map((d, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[#FBBF24]",
										children: [
											"-",
											d.points,
											" pts · ",
											d.reasonId
										]
									}, idx))]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#F1F5F9]",
										children: "Rekomendasi Otomatis"
									}), intelligence.recommendations.slice(0, 4).map((rec, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[#94A3B8]",
										children: [
											"• ",
											rec.titleId,
											": ",
											rec.detailId
										]
									}, rec.id || idx))]
								})]
							}),
							intelligence.incidents.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: "Riwayat Insiden & Pemulihan Terbaru"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-40 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
									children: intelligence.incidents.slice(0, 10).map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2 px-3 py-2 text-[11px]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: `font-mono font-semibold ${item.outcome === "SUCCESS" ? "text-[#34D399]" : "text-[#FB7185]"}`,
													children: [
														"[",
														item.actionTaken ?? item.subsystem,
														"]"
													]
												}),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#F1F5F9]",
													children: item.message
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[10px] text-[#94A3B8] shrink-0 tabular-nums",
											children: formatIndonesianTimeOnly(item.timestampMs)
										})]
									}, item.id))
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(GitCommitHorizontal, { className: "h-4 w-4 text-[#22D3EE]" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "font-display text-sm font-bold text-[#F1F5F9]",
											children: "Incident Overview & End-to-End Job Traces"
										}),
										incidentOverview && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: `rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${incidentOverview.recentFailedCount > 0 ? "border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#FB7185]" : "border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]"}`,
											children: [
												incidentOverview.recentFailedCount,
												" failed / ",
												incidentOverview.totalTrackedTraces,
												" tracked"
											]
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 text-[11px] text-[#94A3B8]",
									children: "Pelacakan traceId, jobId, retry history, klasifikasi error berbasis bukti, dan timeline eksekusi terisolasi per akun."
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										"aria-label": "Filter status job trace",
										value: traceStatusFilter,
										onChange: (e) => setTraceStatusFilter(e.target.value),
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ALL",
												children: "ALL STATUS"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "FAILED",
												children: "FAILED"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "RETRYING",
												children: "RETRYING"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ACTIVE",
												children: "ACTIVE"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "COMPLETED",
												children: "COMPLETED"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "CANCELLED",
												children: "CANCELLED"
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										"aria-label": "Filter kategori error",
										value: traceErrorCategoryFilter,
										onChange: (e) => setTraceErrorCategoryFilter(e.target.value),
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ALL",
												children: "ALL ERROR CLASSES"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "NETWORK_ERROR",
												children: "NETWORK_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "WHATSAPP_DISCONNECTED",
												children: "WHATSAPP_DISCONNECTED"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "BAILEYS_ERROR",
												children: "BAILEYS_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "TEMP_STORAGE_ERROR",
												children: "TEMP_STORAGE_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "MEDIA_PROCESSING_ERROR",
												children: "MEDIA_PROCESSING_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "TIMEOUT",
												children: "TIMEOUT"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ABORTED",
												children: "ABORTED"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "RESOURCE_LIMIT",
												children: "RESOURCE_LIMIT"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "AUTHORIZATION_ERROR",
												children: "AUTHORIZATION_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "PLUGIN_ERROR",
												children: "PLUGIN_ERROR"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "UNKNOWN_ERROR",
												children: "UNKNOWN_ERROR"
											})
										]
									})]
								})]
							}),
							incidentOverview && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-2.5 sm:grid-cols-5 font-mono",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Tracked / Active"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums",
											children: [
												incidentOverview.totalTrackedTraces,
												" / ",
												incidentOverview.activeCount
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Total Failures"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm font-bold text-[#FB7185] tabular-nums",
											children: incidentOverview.recentFailedCount
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Transient Retryable"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm font-bold text-[#FBBF24] tabular-nums",
											children: incidentOverview.retryableFailedCount
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Permanent Error"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm font-bold text-[#F43F5E] tabular-nums",
											children: incidentOverview.permanentFailedCount
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[10px] text-[#94A3B8]",
											children: "Owner Action Req"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm font-bold text-[#22D3EE] tabular-nums",
											children: incidentOverview.ownerActionRequiredCount
										})]
									})
								]
							}),
							incidentOverview && Object.keys(incidentOverview.countsByCategory).length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap items-center gap-1.5",
								children: Object.entries(incidentOverview.countsByCategory).map(([cat, count]) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setTraceErrorCategoryFilter(traceErrorCategoryFilter === cat ? "ALL" : cat),
									className: `rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${traceErrorCategoryFilter === cat ? "border-[#22D3EE] bg-[#06B6D4]/20 text-[#22D3EE]" : "border-[#F43F5E]/35 bg-[#F43F5E]/10 text-[#FB7185] hover:border-[#F43F5E]"}`,
									children: [
										cat,
										": ",
										count
									]
								}, cat))
							}),
							traceErrorMsg && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-[11px] text-[#FB7185]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: traceErrorMsg })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-72 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: loading && !traceSnapshot ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 font-mono text-[11px] text-[#94A3B8]",
									children: "Memuat job trace dan klasifikasi insiden..."
								}) : !traceSnapshot || traceSnapshot.traces.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-[11px] text-[#94A3B8]",
									children: "Belum ada job trace yang cocok dengan filter aktif."
								}) : traceSnapshot.traces.map((tr) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => void handleOpenTraceDetail(tr),
									className: "w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[#131D2E]/80",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1.5 font-mono text-[11px]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `rounded border px-1.5 py-0.5 text-[10px] font-bold ${tr.finalStatus === "COMPLETED" ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]" : tr.finalStatus === "FAILED" ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]" : tr.finalStatus === "CANCELLED" ? "border-[#64748B]/45 bg-[#64748B]/10 text-[#CBD5E1]" : "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]"}`,
													children: tr.finalStatus
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-semibold text-[#F1F5F9]",
													children: tr.jobType
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#22D3EE]",
													children: tr.botId
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#94A3B8]",
													children: tr.traceId
												}),
												tr.retryCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "rounded border border-[#F59E0B]/45 px-1 text-[10px] text-[#FBBF24]",
													children: ["retry x", tr.retryCount]
												}),
												tr.errorClassification && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-1.5 py-0.5 text-[10px] text-[#FB7185]",
													children: [
														tr.errorClassification.category,
														" · ",
														tr.errorClassification.disposition
													]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono text-[10px] text-[#94A3B8] tabular-nums",
											children: [tr.durationMs !== null ? `${tr.durationMs}ms · ` : "", formatIndonesianTimeOnly(tr.startedAtMs)]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-1 truncate text-[11px] text-[#94A3B8]",
										children: [
											"Stage: ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-[#CBD5E1]",
												children: tr.stage
											}),
											tr.errorClassification?.sanitizedMessage ? ` — ${tr.errorClassification.sanitizedMessage}` : tr.timeline[tr.timeline.length - 1]?.message ? ` — ${tr.timeline[tr.timeline.length - 1].message}` : ""
										]
									})]
								}, tr.traceId))
							})
						]
					}),
					telemetrySnap && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-sm font-bold text-[#F1F5F9]",
								children: [
									"Unified Telemetry Event Bus (",
									telemetrySnap.totalRecorded,
									" recorded)"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[#94A3B8]",
								children: "Aliran telemetri terpusat dari WhatsApp, Runtime, Workflow, Plugin, LAN Remote, AI Assistant, dan Keamanan."
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: telemetrySourceFilter,
									onChange: (e) => setTelemetrySourceFilter(e.target.value),
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ALL",
											children: "ALL SOURCES"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "RUNTIME",
											children: "RUNTIME"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "RECOVERY",
											children: "RECOVERY"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WATCHDOG",
											children: "WATCHDOG"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WHATSAPP",
											children: "WHATSAPP"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WORKFLOW",
											children: "WORKFLOW"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "PLUGIN",
											children: "PLUGIN"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "REMOTE_LAN",
											children: "REMOTE_LAN"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "AI_ASSISTANT",
											children: "AI_ASSISTANT"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "SECURITY",
											children: "SECURITY"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "BUSINESS",
											children: "BUSINESS"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "SYSTEM",
											children: "SYSTEM"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: telemetrySeverityFilter,
									onChange: (e) => setTelemetrySeverityFilter(e.target.value),
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ALL",
											children: "ALL LEVELS"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "INFO",
											children: "INFO"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "WARN",
											children: "WARN"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "ERROR",
											children: "ERROR"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "CRITICAL",
											children: "CRITICAL"
										})
									]
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-64 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
							children: telemetrySnap.events.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-[#94A3B8]",
								children: "Belum ada telemetry event pada filter ini."
							}) : telemetrySnap.events.map((ev) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start justify-between gap-3 px-3 py-2 text-[11px]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-1.5 font-mono",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: `rounded border px-1.5 py-0.5 text-[10px] font-bold ${ev.severity === "CRITICAL" || ev.severity === "ERROR" ? "border-[#F43F5E]/45 text-[#FB7185]" : ev.severity === "WARN" ? "border-[#F59E0B]/45 text-[#FBBF24]" : "border-[#06B6D4]/45 text-[#22D3EE]"}`,
												children: [
													ev.source,
													":",
													ev.severity
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[#34D399]",
												children: ev.eventType
											}),
											ev.botId && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "text-[#94A3B8]",
												children: ["bot=", ev.botId]
											})
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[#F1F5F9] break-words",
										children: ev.message
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[10px] text-[#94A3B8] shrink-0 tabular-nums",
									children: formatIndonesianTimeOnly(ev.timestampMs)
								})]
							}, ev.id))
						})]
					})
				]
			}),
			!isMock && currentTab === "analytics" && !effectiveAnalytics && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-sm font-bold text-[#F1F5F9]",
						children: loading ? isId ? "Memuat Analitik Aktivitas Aktual..." : "Loading Observed Analytics..." : isId ? "Snapshot Analitik Belum Tersedia" : "Analytics Snapshot Unavailable"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[#94A3B8]",
						children: loading ? isId ? "Mengambil metrik pesan, story, moderasi, QR/PDF, dan webhook langsung dari runtime." : "Fetching live message, story, moderation, QR/PDF, and webhook counters." : isId ? "Klik Muat Ulang untuk menyinkronkan statistik terbaru dari server CUYARA Core." : "Click Retry to sync latest counters from the CUYARA Core server."
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					disabled: loading,
					onClick: () => void loadAll(),
					className: "inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: loading ? isId ? "Memuat..." : "Loading..." : isId ? "Muat Ulang" : "Retry" })]
				})]
			}),
			!isMock && currentTab === "analytics" && effectiveAnalytics && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "font-display text-base font-bold text-[#F1F5F9]",
					children: "Analitik Aktivitas Bot (Data Aktual Server)"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6",
					children: [
						["Pesan Masuk", effectiveAnalytics.messagesIn],
						["Pesan Keluar", effectiveAnalytics.messagesOut],
						["Story Dibaca", effectiveAnalytics.storiesRead],
						["Story Disukai", effectiveAnalytics.storiesLiked],
						["Media Diunduh", effectiveAnalytics.mediaDownloaded],
						["View-Once", effectiveAnalytics.viewOnceCaptured],
						["Anti-Delete", effectiveAnalytics.antiDeleteTriggered],
						["Anti-Edit", effectiveAnalytics.antiEditTriggered],
						["Prioritas Forward", effectiveAnalytics.priorityForwarded],
						["Stiker Dibuat", effectiveAnalytics.stickersCreated],
						["Auto-Reply", effectiveAnalytics.autoRepliesSent],
						["Terjadwal Terkirim", effectiveAnalytics.scheduledSent],
						["Workflow Run", effectiveAnalytics.workflowsExecuted],
						["QR Dibuat", effectiveAnalytics.qrGenerated],
						["PDF Dibuat", effectiveAnalytics.pdfGenerated],
						["Webhook Terkirim", effectiveAnalytics.webhooksDispatched],
						["Keyword Alerts", effectiveAnalytics.keywordAlertsTriggered],
						["Log Error", effectiveAnalytics.errorsCount]
					].map(([label, val]) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[#94A3B8]",
							children: label
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums",
							children: val
						})]
					}, String(label)))
				})]
			}),
			!isMock && currentTab === "security" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-6",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(LocalSecurityLanPanel, {
					onOwnerStatusChanged,
					onLocked: onOwnerLocked
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid gap-6 lg:grid-cols-12",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base font-bold text-[#F1F5F9]",
									children: "Backup & Restore Konfigurasi JSON"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setCurrentTab("migration"),
										className: "rounded-lg border border-[#06B6D4]/45 bg-[#06B6D4]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#22D3EE] hover:bg-[#06B6D4]/22",
										children: "Migrasi Terenkripsi →"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleCreateBackup(),
										className: "rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]",
										children: "+ Buat Backup JSON"
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-[#94A3B8]",
								children: [
									"Backup mengekspor konfigurasi, prioritas, routing, workflow, alert, dan template —",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
										className: "text-[#F1F5F9]",
										children: "tanpa menyertakan"
									}),
									" folder kredensial",
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "font-mono text-[#22D3EE]",
										children: "auth_info_baileys"
									}),
									" atau secret API."
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-44 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: backups.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "p-4 text-xs text-[#94A3B8]",
									children: "Belum ada file backup."
								}) : backups.map((b) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 p-2.5 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono text-[#F1F5F9] truncate",
											children: b.fileName
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-[#94A3B8]",
											children: [
												b.sizeLabel,
												" · ",
												formatIndonesianDateTime(b.createdAtMs)
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
										href: buildAuthenticatedMediaUrl(`/api/bot/backups/${encodeURIComponent(b.id)}/download`, { download: true }),
										className: "inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-[11px] font-medium text-[#22D3EE] hover:border-[#06B6D4]/60",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "JSON" })]
									})]
								}, b.id))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2 border-t border-[#1E293B] pt-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-xs font-semibold text-[#F1F5F9]",
											children: "Restore dari Backup JSON"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#22D3EE] hover:text-[#10B981]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx(Upload, { className: "h-3.5 w-3.5" }),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Pilih File .json" }),
												/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "file",
													accept: "application/json,.json",
													onChange: async (e) => {
														const f = e.target.files?.[0];
														if (!f) return;
														setRestoreJson(await f.text());
													},
													className: "hidden"
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
										rows: 4,
										value: restoreJson,
										onChange: (e) => setRestoreJson(e.target.value),
										placeholder: "Tempel JSON hasil backup atau unggah file .json...",
										className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 font-mono text-[11px] text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy || !restoreJson.trim(),
										onClick: handleRestoreBackup,
										className: "w-full rounded-lg border border-[#10B981]/45 bg-[#10B981]/12 px-4 py-2 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-45",
										children: "Jalankan Restore Konfigurasi"
									})
								]
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: [
								"Security Audit Log (",
								securityLogs.length,
								")"
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-96 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
							children: securityLogs.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-xs text-[#94A3B8]",
								children: "Belum ada event keamanan tercatat."
							}) : securityLogs.map((s) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: `font-mono text-[11px] font-semibold ${s.allowed ? "text-[#34D399]" : "text-[#FB7185]"}`,
										children: [
											s.allowed ? "ALLOWED" : "BLOCKED",
											" · ",
											s.action
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono text-[10px] text-[#94A3B8] tabular-nums",
										children: formatIndonesianTimeOnly(s.timestampMs)
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[#94A3B8]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[#F1F5F9]",
											children: s.actor
										}),
										" — ",
										s.detail
									]
								})]
							}, s.id))
						})]
					})]
				})]
			}),
			currentTab === "permissions" && /* @__PURE__ */ import_jsx_runtime.jsx(AppPermissionsPanel, { isId }),
			!isMock && currentTab === "assets" && /* @__PURE__ */ import_jsx_runtime.jsx(AssetImageSettingsPanel, { isId }),
			!isMock && currentTab === "webhooks" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5 space-y-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: "Tambah Webhook Keluar (SSRF-Protected)"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[#94A3B8]",
							children: "URL loopback (`127.0.0.1`, `localhost`), IP privat (`10.x`, `192.168.x`), dan metadata cloud (`169.254.x`) otomatis diblokir."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => void handleSaveWebhook(e),
							className: "space-y-3 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: whName,
									onChange: (e) => setWhName(e.target.value),
									placeholder: "Nama Endpoint",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "url",
									required: true,
									value: whUrl,
									onChange: (e) => setWhUrl(e.target.value),
									placeholder: "https://example.com/webhook",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									value: whSecret,
									onChange: (e) => setWhSecret(e.target.value),
									placeholder: "X-Cuyara-Secret (opsional)",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy,
									className: "w-full rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399]",
									children: "Simpan Webhook"
								})
							]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: [
								"Endpoints (",
								webhooks.endpoints.length,
								")"
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
							children: webhooks.endpoints.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-4 text-xs text-[#94A3B8]",
								children: "Belum ada webhook aktif."
							}) : webhooks.endpoints.map((ep) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 p-3 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#F1F5F9]",
										children: ep.name
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-mono text-[11px] text-[#94A3B8] truncate",
										children: ep.url
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void controlApiClient.testWebhook(ep.id).then((logsRes) => setWebhooks((prev) => ({
											...prev,
											logs: logsRes
										}))),
										className: "rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1 text-[11px] text-[#F1F5F9] hover:border-[#06B6D4]/60",
										children: "Test Ping"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setPendingDeleteWebhook({
											id: ep.id,
											name: ep.name
										}),
										"aria-label": `Hapus webhook ${ep.name}`,
										className: "text-[#FB7185] hover:text-[#F43F5E]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "h-3.5 w-3.5" })
									})]
								})]
							}, ep.id))
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
							className: "font-display text-sm font-bold text-[#F1F5F9]",
							children: "Delivery Logs"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-44 overflow-y-auto divide-y divide-[#1E293B]/70 text-xs",
							children: webhooks.logs.map((l) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 py-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "truncate text-[#94A3B8]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: l.ok ? "text-[#34D399]" : "text-[#FB7185]",
											children: [
												"[",
												l.statusCode ?? "ERR",
												"]"
											]
										}),
										" ",
										l.webhookName,
										" · ",
										l.event,
										" · ",
										l.detail
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[10px] text-[#94A3B8] tabular-nums",
									children: formatIndonesianTimeOnly(l.timestampMs)
								})]
							}, l.id))
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingDeleteWebhook),
				title: "Hapus Webhook Endpoint?",
				description: pendingDeleteWebhook ? `Webhook "${pendingDeleteWebhook.name}" akan dihapus permanen dan tidak lagi menerima event runtime.` : "",
				confirmLabel: "Ya, Hapus",
				busy,
				onCancel: () => setPendingDeleteWebhook(null),
				onConfirm: () => void handleConfirmDeleteWebhook()
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: confirmRestoreOpen,
				confirmTone: "primary",
				title: "Terapkan Restore Konfigurasi JSON?",
				description: "Konfigurasi aktif saat ini akan diperbarui berdasarkan berkas backup JSON. Sesi WhatsApp dan secret key tidak berubah.",
				confirmLabel: "Ya, Restore Sekarang",
				busy,
				onCancel: () => setConfirmRestoreOpen(false),
				onConfirm: () => void executeRestoreBackup()
			}),
			selectedTraceDetail && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4",
				role: "dialog",
				"aria-modal": "true",
				"aria-label": "Job Trace Detail",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4 text-xs shadow-2xl",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start justify-between gap-3 border-b border-[#1E293B] pb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1 min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${selectedTraceDetail.finalStatus === "COMPLETED" ? "border-[#10B981]/45 bg-[#10B981]/12 text-[#34D399]" : selectedTraceDetail.finalStatus === "FAILED" ? "border-[#F43F5E]/45 bg-[#F43F5E]/12 text-[#FB7185]" : selectedTraceDetail.finalStatus === "CANCELLED" ? "border-[#64748B]/45 bg-[#64748B]/12 text-[#CBD5E1]" : "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]"}`,
											children: selectedTraceDetail.finalStatus
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
											className: "font-display text-base font-bold text-[#F1F5F9]",
											children: selectedTraceDetail.jobType
										}),
										traceDetailLoading && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono text-[10px] text-[#22D3EE]",
											children: "Syncing..."
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-[11px] text-[#94A3B8] break-all",
									children: [
										"traceId: ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[#F1F5F9]",
											children: selectedTraceDetail.traceId
										}),
										" · jobId: ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[#F1F5F9]",
											children: selectedTraceDetail.jobId
										}),
										" · bot:",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[#22D3EE]",
											children: selectedTraceDetail.botId
										}),
										selectedTraceDetail.jobKey ? ` · key: ${selectedTraceDetail.jobKey}` : ""
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								"aria-label": "Tutup detail trace",
								onClick: () => setSelectedTraceDetail(null),
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-4 w-4" })
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] text-[#94A3B8]",
										children: "Mulai"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 text-[11px] text-[#F1F5F9] tabular-nums",
										children: formatIndonesianDateTime(selectedTraceDetail.startedAtMs, { includeSeconds: true })
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] text-[#94A3B8]",
										children: "Durasi Total"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 text-[11px] text-[#22D3EE] tabular-nums",
										children: selectedTraceDetail.durationMs !== null ? `${selectedTraceDetail.durationMs} ms` : "Running"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] text-[#94A3B8]",
										children: "Retry / Stage"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-0.5 text-[11px] text-[#F1F5F9] truncate",
										children: [
											"x",
											selectedTraceDetail.retryCount,
											" · ",
											selectedTraceDetail.stage
										]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[10px] text-[#94A3B8]",
										children: "Failure Source"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 text-[11px] text-[#F1F5F9] truncate",
										children: selectedTraceDetail.failureSource || "-"
									})]
								})
							]
						}),
						selectedTraceDetail.errorClassification && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/8 p-3.5 space-y-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-xs font-bold text-[#FB7185]",
										children: [
											selectedTraceDetail.errorClassification.category,
											" (",
											selectedTraceDetail.errorClassification.disposition,
											")"
										]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono text-[10px] text-[#94A3B8]",
										children: [selectedTraceDetail.errorClassification.originalErrorName, selectedTraceDetail.errorClassification.errorCode ? ` · code=${selectedTraceDetail.errorClassification.errorCode}` : ""]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[#F1F5F9] break-words",
									children: selectedTraceDetail.errorClassification.sanitizedMessage
								}),
								selectedTraceDetail.errorClassification.evidence.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex flex-wrap gap-1.5 pt-1",
									children: selectedTraceDetail.errorClassification.evidence.map((ev, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "rounded border border-[#1E293B] bg-[#070B12] px-1.5 py-0.5 font-mono text-[10px] text-[#CBD5E1]",
										children: ev
									}, idx))
								})
							]
						}),
						(Object.keys(selectedTraceDetail.stageDurationsMs).length > 0 || selectedTraceDetail.tempWorkspaces.length > 0) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap gap-2",
							children: [Object.entries(selectedTraceDetail.stageDurationsMs).map(([st, ms]) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 font-mono text-[10px] text-[#94A3B8] tabular-nums",
								children: [
									st,
									": ",
									/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
										className: "text-[#F1F5F9]",
										children: [ms, "ms"]
									})
								]
							}, st)), selectedTraceDetail.tempWorkspaces.map((ws) => /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "rounded border border-[#06B6D4]/40 bg-[#06B6D4]/10 px-2 py-1 font-mono text-[10px] text-[#22D3EE]",
								children: ["tmp: ", ws]
							}, ws))]
						}),
						selectedTraceDetail.retryHistory.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-[#F1F5F9]",
								children: "Retry Attempts"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: selectedTraceDetail.retryHistory.map((r) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "px-3 py-2 font-mono text-[11px] space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-[#FBBF24]",
											children: [
												r.attemptId,
												" · ",
												r.errorCategory,
												" · backoff ",
												r.delayMs,
												"ms"
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[10px] text-[#94A3B8]",
											children: formatIndonesianTimeOnly(r.failedAtMs)
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[#94A3B8] break-words",
										children: r.sanitizedMessage
									})]
								}, r.attemptId))
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, { className: "h-3.5 w-3.5 text-[#22D3EE]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										"Incident & Execution Timeline (",
										selectedTraceDetail.timeline.length,
										")"
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "max-h-60 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: selectedTraceDetail.timeline.map((ev, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start justify-between gap-3 px-3 py-2 text-[11px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-1.5 font-mono",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-bold text-[#34D399]",
													children: ev.eventType
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#22D3EE]",
													children: ev.stage
												}),
												ev.attemptId && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#94A3B8]",
													children: ev.attemptId
												}),
												typeof ev.durationMs === "number" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-[#FBBF24] tabular-nums",
													children: [ev.durationMs, "ms"]
												}),
												ev.errorCategory && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[#FB7185]",
													children: ev.errorCategory
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[#CBD5E1] break-words",
											children: ev.message
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "shrink-0 font-mono text-[10px] text-[#94A3B8] tabular-nums",
										children: formatIndonesianTimeOnly(ev.timestampMs)
									})]
								}, `${ev.eventType}-${ev.timestampMs}-${idx}`))
							})]
						})
					]
				})
			})
		]
	});
};
export { SystemControlView };
