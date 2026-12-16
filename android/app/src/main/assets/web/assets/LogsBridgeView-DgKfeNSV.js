import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { A as Terminal, D as Wifi, Et as Activity, H as RefreshCw, K as Play, X as Lock, i as formatIndonesianTimeOnly, n as formatIndonesianDateTime, pt as Download, q as PhoneOff, ut as Eye, vt as Bot, z as Send } from "./index-BvwiD-yy.js";
import { t as Trash2 } from "./trash-2-BnNXq6vV.js";
import { t as FlaskConical } from "./flask-conical-ta1_Ip3x.js";
import { t as UserX } from "./user-x-CbINufKK.js";
import { n as CircleAlert, t as ScanEye } from "./scan-eye-CECPCYpw.js";
import { t as Pause } from "./pause-BbHQu6sv.js";
import { t as ArrowDown } from "./arrow-down-B0zRSiFp.js";
import { t as Search } from "./search-DbebLH1y.js";
import { t as CircleCheck } from "./circle-check-DehCIkCy.js";
// src/components/LogsBridgeView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ALL_BOT_LOG_CATEGORIES = [
	"CONNECTION",
	"STORY",
	"CALL",
	"GROUP",
	"VIEW_ONCE",
	"ANTI_DELETE",
	"ANTI_EDIT",
	"PRIORITY",
	"STICKER",
	"PLUGIN",
	"COMMAND",
	"POST_STORY",
	"CONTACTS",
	"AUTOMATION",
	"SCHEDULER",
	"QR_PDF",
	"WEBHOOK",
	"SECURITY",
	"BACKUP",
	"AI",
	"STORE",
	"PAYMENT",
	"NEWSLETTER",
	"SYSTEM"
];
var LOG_CATEGORY_FILTERS = ["ALL", ...ALL_BOT_LOG_CATEGORIES];
var SEVERITY_FILTERS = [
	"ALL",
	"INFO",
	"SUCCESS",
	"WARN",
	"ERROR"
];
function formatTerminalTime(timestampMs) {
	return formatIndonesianTimeOnly(timestampMs);
}
function getSeverityTextColor(severity) {
	switch (severity) {
		case "SUCCESS": return "text-[#34D399]";
		case "WARN": return "text-[#FBBF24]";
		case "ERROR": return "text-[#FB7185]";
		default: return "text-[#22D3EE]";
	}
}
function getSeverityFilterClass(sev, active) {
	if (!active) return "text-[#94A3B8] hover:text-[#F1F5F9]";
	switch (sev) {
		case "INFO": return "bg-[#06B6D4]/20 text-[#22D3EE] border border-[#06B6D4]/50";
		case "SUCCESS": return "bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/50";
		case "WARN": return "bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/50";
		case "ERROR": return "bg-[#F43F5E]/20 text-[#FB7185] border border-[#F43F5E]/50";
		default: return "bg-[#10B981] text-[#052E16]";
	}
}
var LogsBridgeView = ({ info, config, logs, wsConnected = false, reliabilitySnap = null, onRetryBackend, onExecuteCommand, mockController, defaultAutoScroll = true, retentionLimit = 250, onClearLogs, onRefreshState }) => {
	const lang = config.language;
	const [severityFilter, setSeverityFilter] = (0, import_react.useState)("ALL");
	const [categoryFilter, setCategoryFilter] = (0, import_react.useState)("ALL");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [autoScroll, setAutoScroll] = (0, import_react.useState)(defaultAutoScroll);
	const [userScrolledUp, setUserScrolledUp] = (0, import_react.useState)(false);
	const [probingBackend, setProbingBackend] = (0, import_react.useState)(false);
	const [commandInput, setCommandInput] = (0, import_react.useState)("");
	const [commandBusy, setCommandBusy] = (0, import_react.useState)(false);
	const [commandResult, setCommandResult] = (0, import_react.useState)(null);
	const [commandError, setCommandError] = (0, import_react.useState)(null);
	const terminalRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setAutoScroll(defaultAutoScroll);
	}, [defaultAutoScroll]);
	const activeBotName = info.botLabel?.trim() || info.botId?.trim() || "Bot Utama";
	const activeBotId = info.botId?.trim() || "default";
	const filteredLogs = (0, import_react.useMemo)(() => {
		const query = searchQuery.trim().toLowerCase();
		return logs.filter((entry) => {
			if (severityFilter !== "ALL" && entry.severity !== severityFilter) return false;
			if (categoryFilter !== "ALL" && entry.category !== categoryFilter) return false;
			if (query) {
				if (!`${entry.category} ${entry.severity} ${entry.message}`.toLowerCase().includes(query)) return false;
			}
			return true;
		});
	}, [
		logs,
		severityFilter,
		categoryFilter,
		searchQuery
	]);
	const chronologicalLogs = (0, import_react.useMemo)(() => {
		if (filteredLogs.length <= 1) return filteredLogs;
		return [...filteredLogs].sort((a, b) => a.timestampMs - b.timestampMs);
	}, [filteredLogs]);
	const scrollToBottom = () => {
		const el = terminalRef.current;
		if (!el) return;
		el.scrollTop = el.scrollHeight;
	};
	(0, import_react.useEffect)(() => {
		if (autoScroll && !userScrolledUp) scrollToBottom();
	}, [
		chronologicalLogs,
		autoScroll,
		userScrolledUp
	]);
	const handleTerminalScroll = () => {
		const el = terminalRef.current;
		if (!el) return;
		const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 36;
		if (nearBottom && userScrolledUp) setUserScrolledUp(false);
		else if (!nearBottom && !userScrolledUp) setUserScrolledUp(true);
	};
	const handleToggleAutoScroll = () => {
		setAutoScroll((prev) => {
			const next = !prev;
			if (next) {
				setUserScrolledUp(false);
				requestAnimationFrame(() => scrollToBottom());
			}
			return next;
		});
	};
	const handleJumpToLatest = () => {
		setUserScrolledUp(false);
		setAutoScroll(true);
		scrollToBottom();
	};
	const handleExportLogs = () => {
		const content = chronologicalLogs.map((l) => `[${formatIndonesianDateTime(l.timestampMs)}] [${l.category}] [${l.severity}] ${l.message}`).join("\n");
		const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		const safeBotSlug = activeBotId.replace(/[^a-z0-9_-]/gi, "_");
		a.href = url;
		a.download = `cuyara-${safeBotSlug}-running-bot-${Date.now()}.txt`;
		a.click();
		URL.revokeObjectURL(url);
	};
	const isLiveStreaming = !info.isMock && wsConnected;
	const isSocketReconnecting = !info.isMock && !wsConnected && (info.connectionState === "RECONNECTING" || info.connectionState === "CONNECTING" || info.connectionState === "NETWORK_OFFLINE");
	const connectionTone = info.connectionState === "CONNECTED" ? "text-[#34D399] border-[#10B981]/40 bg-[#10B981]/10" : info.connectionState === "ERROR" || info.connectionState === "LOGGED_OUT" ? "text-[#FB7185] border-[#F43F5E]/40 bg-[#F43F5E]/10" : info.connectionState === "NETWORK_OFFLINE" ? "text-[#22D3EE] border-[#06B6D4]/40 bg-[#06B6D4]/10" : info.connectionState === "RECONNECTING" || info.connectionState === "CONNECTING" || info.connectionState === "QR_REQUIRED" || info.connectionState === "PAIRING_CODE_REQUIRED" ? "text-[#FBBF24] border-[#F59E0B]/40 bg-[#F59E0B]/10" : "text-[#94A3B8] border-[#1E293B] bg-[#070B12]";
	const handleProbeAndRecover = async () => {
		if (!onRetryBackend || probingBackend) return;
		setProbingBackend(true);
		try {
			await onRetryBackend();
		} finally {
			setProbingBackend(false);
		}
	};
	const runTerminalCommand = async (rawCmd) => {
		const trimmed = rawCmd.trim();
		if (!onExecuteCommand || !trimmed || commandBusy) return;
		setCommandBusy(true);
		setCommandError(null);
		try {
			const res = await onExecuteCommand(trimmed);
			setCommandResult(res);
		} catch (err) {
			setCommandError(err instanceof Error ? err.message : lang === "id" ? "Gagal menjalankan perintah di runtime bot." : "Failed to execute bot command.");
		} finally {
			setCommandBusy(false);
		}
	};
	const reliabilityBadgeTone = reliabilitySnap?.lifecycleState === "READY" ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]" : reliabilitySnap?.lifecycleState === "STARTING" || reliabilitySnap?.lifecycleState === "RESTARTING" ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			!info.isMock && reliabilitySnap && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, {
									className: "h-4 w-4 text-[#06B6D4]",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-sm font-semibold text-[#F1F5F9]",
									children: lang === "id" ? "Diagnostik Koneksi Backend" : "Backend Connection Diagnostics"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${reliabilityBadgeTone}`,
									children: reliabilitySnap.lifecycleState
								})
							]
						}), onRetryBackend && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: probingBackend,
							onClick: () => void handleProbeAndRecover(),
							className: "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1 font-mono text-[11px] font-semibold text-[#F1F5F9] hover:border-[#10B981]/60 disabled:opacity-50",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
								className: `h-3 w-3 text-[#10B981] ${probingBackend ? "animate-spin" : ""}`,
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: probingBackend ? lang === "id" ? "Memeriksa..." : "Checking..." : lang === "id" ? "Uji & Pulihkan Koneksi" : "Probe & Recover" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Readiness"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										reliabilitySnap.ready ? "READY" : "WAITING",
										" ·",
										" ",
										wsConnected ? "WS LIVE" : "WS IDLE"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Startup Duration"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: typeof reliabilitySnap.startupDurationMs === "number" ? `${reliabilitySnap.startupDurationMs} ms` : "-"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Health Latency"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: typeof reliabilitySnap.lastHealthLatencyMs === "number" ? `${reliabilitySnap.lastHealthLatencyMs} ms` : "-"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Restarts / Recovery"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										reliabilitySnap.restartCount,
										"x",
										reliabilitySnap.lastRecoveredAtMs ? ` · ${formatTerminalTime(reliabilitySnap.lastRecoveredAtMs)}` : ""
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[11px]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "WA Reconnect Recovery"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										info.reconnectRecoveryStatus ?? "IDLE",
										" · #",
										info.reconnectAttempts ?? 0,
										info.networkState ? ` (${info.networkState})` : ""
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Handler Latency"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: [
										"avg ",
										info.latencySummary?.avgLatencyMs ?? 0,
										"ms · slow",
										" ",
										info.latencySummary?.slowHandlersCount ?? 0
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-[#94A3B8]",
									children: "Last Reconnect Reason"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-semibold text-[#F1F5F9] truncate",
									title: info.lastReconnectReason ?? void 0,
									children: info.lastReconnectReason || "-"
								})]
							})
						]
					}),
					reliabilitySnap.lastError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-lg border border-[#F43F5E]/35 bg-[#070B12] px-3 py-2 font-mono text-[11px] space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2 text-[#FB7185]",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-semibold",
									children: [
										"[",
										reliabilitySnap.lastError.domain,
										"]"
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: reliabilitySnap.lastError.category }),
								reliabilitySnap.lastError.httpStatus !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["HTTP ", reliabilitySnap.lastError.httpStatus] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[#94A3B8]",
									children: reliabilitySnap.lastError.localTime
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-[#94A3B8]",
									children: ["id:", reliabilitySnap.lastError.correlationId]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[#F1F5F9] break-words",
							children: [
								reliabilitySnap.lastError.endpoint,
								": ",
								reliabilitySnap.lastError.message
							]
						})]
					})
				]
			}),
			info.isMock && mockController && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#F59E0B]/40 bg-[#0E1523] p-4 sm:p-5 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap items-start justify-between gap-3 border-b border-[#1E293B] pb-3",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FlaskConical, {
							className: "mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-sm sm:text-base font-semibold text-[#F1F5F9]",
							children: lang === "id" ? "Simulator Event Mock Adapter (Khusus Preview UI)" : "Mock Adapter Event Simulator (UI Preview Only)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-[#94A3B8]",
							children: lang === "id" ? "Uji alur UI tanpa koneksi WhatsApp nyata. Setiap event tetap ditandai [MOCK] dan mematuhi toggle fitur Anda." : "Test UI workflows without a live WhatsApp socket. All triggered events stay clearly labeled [MOCK] and obey your active feature flags."
						})] })]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockHandshake();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#34D399] hover:border-[#10B981]/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simulasi Handshake" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockIncomingStory();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#22D3EE] hover:border-[#06B6D4]/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simulasi Story Masuk" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockIncomingCall();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#FBBF24] hover:border-[#F59E0B]/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneOff, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simulasi Panggilan" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockGroupStoryTag();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#FB7185] hover:border-[#F43F5E]/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserX, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simulasi Tag Story Grup" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								mockController.simulateMockViewOnce();
								onRefreshState();
							},
							className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanEye, {
								className: "h-3.5 w-3.5 text-[#10B981]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simulasi View Once" })]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "overflow-hidden rounded-xl border border-[#1E293B] bg-[#05080F] shadow-2xl",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-3 border-b border-[#1E293B] bg-[#0E1523] px-4 py-3 lg:flex-row lg:items-center lg:justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2.5 min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Terminal, {
										className: "h-4 w-4 text-[#10B981]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "font-mono text-sm font-semibold text-[#F1F5F9] tracking-tight",
										children: [
											"cuyara@",
											activeBotId,
											":~# tail -f runtime.log"
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#1E293B] bg-[#070B12] px-2 py-0.5 font-mono text-[11px] text-[#F1F5F9]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bot, {
										className: "h-3 w-3 text-[#22D3EE]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "truncate max-w-[180px] sm:max-w-[260px]",
										children: activeBotName
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${connectionTone}`,
									children: info.connectionState
								}),
								isLiveStreaming ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#10B981]/45 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#34D399]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "h-2 w-2 rounded-full bg-[#10B981] animate-pulse" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "LIVE" })]
								}) : info.isMock ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FBBF24]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "h-2 w-2 rounded-full bg-[#F59E0B]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "MOCK PREVIEW" })]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 rounded border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#FB7185]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "h-2 w-2 rounded-full bg-[#F43F5E]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSocketReconnecting ? "STREAM RECONNECTING" : "STREAM OFFLINE" })]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: handleToggleAutoScroll,
									className: `inline-flex min-h-[32px] items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${autoScroll && !userScrolledUp ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]" : "border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FBBF24]"}`,
									title: lang === "id" ? "Jeda atau lanjutkan auto-scroll tail -f" : "Pause or resume tail -f auto-scroll",
									children: autoScroll && !userScrolledUp ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Auto-Scroll: ON" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Auto-Scroll: PAUSED" })] })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleExportLogs,
									disabled: chronologicalLogs.length === 0,
									className: "inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F1F5F9] hover:border-[#06B6D4]/60 disabled:opacity-45",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, {
										className: "h-3 w-3 text-[#22D3EE]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Export .txt" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: onClearLogs,
									disabled: logs.length === 0,
									className: "inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1 font-mono text-[11px] font-medium text-[#FB7185] hover:border-[#F43F5E]/60 disabled:opacity-45",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Clear" : "Clear" })]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-2.5 border-b border-[#1E293B] bg-[#070B12] px-4 py-2.5 md:flex-row md:items-center md:justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "inline-flex flex-wrap rounded border border-[#1E293B] bg-[#030509] p-0.5 font-mono text-[11px]",
								children: SEVERITY_FILTERS.map((sev) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSeverityFilter(sev),
									className: `rounded px-2 py-1 font-semibold transition-colors ${getSeverityFilterClass(sev, severityFilter === sev)}`,
									children: sev
								}, sev))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								"aria-label": "Filter by log category",
								value: categoryFilter,
								onChange: (e) => setCategoryFilter(e.target.value),
								className: "min-h-[30px] rounded border border-[#1E293B] bg-[#030509] px-2.5 py-1 font-mono text-[11px] text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none",
								children: LOG_CATEGORY_FILTERS.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: cat,
									children: cat === "ALL" ? lang === "id" ? `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})` : `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})` : cat
								}, cat))
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 md:w-56",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, {
									className: "pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#64748B]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: searchQuery,
									onChange: (e) => setSearchQuery(e.target.value),
									placeholder: lang === "id" ? "grep log runtime..." : "grep runtime logs...",
									"aria-label": lang === "id" ? "Cari log" : "Search logs",
									className: "w-full rounded border border-[#1E293B] bg-[#030509] py-1 pl-7 pr-2.5 font-mono text-[11px] text-[#F1F5F9] placeholder-[#64748B] focus:border-[#06B6D4] focus:outline-none"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "shrink-0 font-mono text-[11px] text-[#94A3B8] tabular-nums",
								children: [
									chronologicalLogs.length,
									"/",
									logs.length,
									" (cap ",
									retentionLimit,
									")"
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative bg-[#030509]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							ref: terminalRef,
							onScroll: handleTerminalScroll,
							className: "h-[58vh] min-h-[340px] max-h-[680px] overflow-y-auto px-3 py-3 sm:px-4 font-mono text-[12px] leading-[1.6] text-[#CBD5E1] selection:bg-[#06B6D4]/30",
							children: chronologicalLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-10 text-center font-mono text-xs text-[#64748B]",
								children: logs.length === 0 ? lang === "id" ? "[--:--:--] [SYSTEM] [INFO] Menunggu output runtime bot..." : "[--:--:--] [SYSTEM] [INFO] Waiting for bot runtime output..." : lang === "id" ? "[FILTER] Tidak ada baris log yang cocok dengan filter aktif." : "[FILTER] No log lines match the active filter."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-0.5",
								children: [chronologicalLogs.map((entry) => {
									const sevColor = getSeverityTextColor(entry.severity);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-x-1.5 rounded px-1 py-0.5 hover:bg-[#0E1523] break-words",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "shrink-0 text-[#64748B] tabular-nums",
												children: [
													"[",
													formatTerminalTime(entry.timestampMs),
													"]"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "shrink-0 text-[#94A3B8]",
												children: [
													"[",
													entry.category,
													"]"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: `shrink-0 font-semibold ${sevColor}`,
												children: [
													"[",
													entry.severity,
													"]"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "min-w-0 flex-1 text-[#F1F5F9] whitespace-pre-wrap break-words",
												children: entry.message
											})
										]
									}, entry.id);
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-1 font-mono text-[11px] text-[#64748B] select-none",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[#10B981]",
											children: "$"
										}),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: isLiveStreaming ? "animate-pulse text-[#94A3B8]" : "",
											children: isLiveStreaming ? "█" : "_"
										})
									]
								})]
							})
						}), (!autoScroll || userScrolledUp) && chronologicalLogs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleJumpToLatest,
							className: "absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-md border border-[#06B6D4]/60 bg-[#070B12]/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#22D3EE] shadow-lg backdrop-blur hover:bg-[#131D2E]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDown, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Ke Baris Terbaru" : "Jump to Latest" })]
						})]
					}),
					onExecuteCommand && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "border-t border-[#1E293B] bg-[#070B12] px-4 py-3 space-y-2.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									runTerminalCommand(commandInput);
								},
								className: "flex flex-col gap-2 sm:flex-row sm:items-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-1 items-center gap-2 rounded-lg border border-[#1E293B] bg-[#030509] px-3 py-1.5 font-mono text-xs focus-within:border-[#10B981]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "shrink-0 font-semibold text-[#10B981]",
										children: [
											"cuyara@",
											activeBotId,
											":~#"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: commandInput,
										onChange: (e) => setCommandInput(e.target.value),
										placeholder: lang === "id" ? "Ketik perintah (mis. #menu, #status, #ping)..." : "Enter bot command (e.g. #menu, #status, #ping)...",
										"aria-label": lang === "id" ? "Konsol eksekusi perintah bot" : "Bot command console",
										className: "w-full bg-transparent text-[#F1F5F9] placeholder-[#64748B] focus:outline-none"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-1.5",
									children: [[
										"#menu",
										"#status",
										"#ping",
										"#fitur"
									].map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: commandBusy,
										onClick: () => {
											setCommandInput(preset);
											runTerminalCommand(preset);
										},
										className: "rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#22D3EE] hover:border-[#06B6D4]/60 disabled:opacity-45",
										children: preset
									}, preset)), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										disabled: commandBusy || !commandInput.trim(),
										className: "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: commandBusy ? lang === "id" ? "Jalan..." : "Running..." : "Run" })]
									})]
								})]
							}),
							commandError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 font-mono text-[11px] text-[#FB7185]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "mt-0.5 h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: commandError })]
							}),
							commandResult && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#030509] p-3 font-mono text-[11px] space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2 text-[#94A3B8]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `inline-flex items-center gap-1.5 font-semibold ${commandResult.ok ? "text-[#34D399]" : "text-[#FB7185]"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: commandResult.command || commandInput })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: commandResult.ok ? "OK" : "REJECTED" })]
								}), commandResult.output && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
									className: "max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-[#CBD5E1]",
									children: commandResult.output
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] bg-[#070B12] px-4 py-2 font-mono text-[11px] text-[#94A3B8]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, {
								className: "h-3 w-3 text-[#10B981]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Output disanitasi otomatis (auth credentials, key, token, dan digit sensitif disensor)." : "Output auto-sanitized (auth credentials, keys, tokens, and sensitive digits redacted)." })]
						}), info.lastError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[#FB7185] truncate max-w-full sm:max-w-md",
							children: ["lastError: ", info.lastError]
						})]
					})
				]
			})
		]
	});
};
export { ALL_BOT_LOG_CATEGORIES, LogsBridgeView };
