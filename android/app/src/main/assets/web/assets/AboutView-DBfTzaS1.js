import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { t as createLucideIcon } from "./createLucideIcon-DrA2RNog.js";
import { a as detectOemDiagnosticProfile, i as createSystemReliabilityBridge, n as User, r as createDefaultPreviewStatus, t as AppMark } from "./AppMark-DgjbEDVp.js";
import { t as CodeXml } from "./code-xml-BXbh-oHx.js";
import { Ct as BatteryCharging, F as ShieldCheck, L as ShieldAlert, W as Power, c as formatInstalledVersionLabel, d as isPreReleaseVersion, ft as ExternalLink, ht as Cpu, l as getInstalledAppVersionInfo, u as getReleaseChannelLabel, xt as Bell } from "./index-BvwiD-yy.js";
import { t as CircleCheck } from "./circle-check-DehCIkCy.js";
import { t as SlidersHorizontal } from "./sliders-horizontal-hsYEdD6K.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var MapPin = createLucideIcon("map-pin", [["path", {
	d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
	key: "1r0f0z"
}], ["circle", {
	cx: "12",
	cy: "10",
	r: "3",
	key: "ilqhr7"
}]]);
// src/components/AboutView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CUYARA_YOUTUBE_URL = "https://www.youtube.com/@ITSME-CUYA";
var CUYARA_INSTAGRAM_URL = "https://www.instagram.com/itsme.cuya/";
var CUYARA_GITHUB_PROFILE_URL = "https://github.com/itsmecuya";
var CUYARA_WHATSAPP_URL = "https://api.whatsapp.com/send?phone=628172300004&text=halo%20cuya%2C%20aku%20penguna%20aplikasi%20bot%20wa%20mu%20nih.%20CUYARAAA!!!";
var CUYARA_SAWERIA_URL = "https://saweria.co/halocuya";
var CUYARA_TRAKTEER_URL = "https://trakteer.id/itsme.cuya";
var AboutView = ({ language = "id", reliabilityStatus, reliabilityAdapter, onOpenBackgroundSetup }) => {
	const isId = language === "id";
	const fallbackAdapter = (0, import_react.useMemo)(() => createSystemReliabilityBridge(), []);
	const activeAdapter = reliabilityAdapter ?? fallbackAdapter;
	const activeStatus = reliabilityStatus ?? createDefaultPreviewStatus();
	const installedInfo = (0, import_react.useMemo)(() => getInstalledAppVersionInfo(), []);
	const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
	const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
	const oemProfile = (0, import_react.useMemo)(() => detectOemDiagnosticProfile(activeStatus.manufacturer, activeStatus.brand), [activeStatus.manufacturer, activeStatus.brand]);
	const guideSteps = isId ? oemProfile.guideStepsId : oemProfile.guideStepsEn;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid grid-cols-1 gap-6 lg:grid-cols-12",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-6 space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, {
							className: "h-4 w-4 text-[#10B981]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-lg font-semibold uppercase tracking-wide text-[#F1F5F9]",
							children: "DEVELOPER PROFILE"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-display text-xl font-bold text-[#F1F5F9]",
								children: "SURYA ALFARIZKY"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-medium text-[#10B981]",
								children: "@ITSME.CUYA"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "inline-flex items-center gap-1.5 text-sm text-[#94A3B8]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
									className: "h-4 w-4 text-[#94A3B8]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Bandar Lampung, Indonesia" })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3 border-t border-[#1E293B] pt-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium text-[#94A3B8]",
							children: "Developer Social Media & Platforms"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_YOUTUBE_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "YouTube",
									title: "YouTube (@ITSME-CUYA)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#FF0000]/75 active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											fill: "#FF0000",
											d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											fill: "#FFFFFF",
											d: "M9.545 15.568V8.432L15.818 12l-6.273 3.568z"
										})]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_INSTAGRAM_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Instagram",
									title: "Instagram (@ITSME.CUYA)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#10B981] active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
												x: "2",
												y: "2",
												width: "20",
												height: "20",
												rx: "5",
												stroke: "#34D399",
												strokeWidth: "2"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
												cx: "12",
												cy: "12",
												r: "4",
												stroke: "#F1F5F9",
												strokeWidth: "2"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
												cx: "17.5",
												cy: "6.5",
												r: "1.2",
												fill: "#22D3EE"
											})
										]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_WHATSAPP_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "WhatsApp",
									title: "WhatsApp",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#25D366] active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											fill: "#25D366",
											d: "M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .09 5.37.09 11.97c0 2.11.55 4.17 1.6 5.98L0 24l6.21-1.63a11.93 11.93 0 0 0 5.85 1.49h.01c6.6 0 11.97-5.37 11.97-11.97 0-3.2-1.25-6.21-3.52-8.41z"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											fill: "#FFFFFF",
											d: "M17.45 14.37c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"
										})]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_GITHUB_PROFILE_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "GitHub",
									title: "GitHub (itsmecuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#10B981] active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5 fill-[#F1F5F9]",
										"aria-hidden": "true",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" })
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_SAWERIA_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Saweria",
									title: "Saweria (halocuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#FAAF18] active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
											x: "2.5",
											y: "2.5",
											width: "19",
											height: "19",
											rx: "5",
											fill: "#FAAF18"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											d: "M15.6 8.3c-.7-.8-1.9-1.2-3.4-1.2-2.2 0-3.6 1-3.6 2.6 0 1.7 1.4 2.3 3.4 2.7 1.5.3 2.1.6 2.1 1.3 0 .8-.8 1.3-2 1.3-1.2 0-2.2-.4-3-1.1l-1.3 1.6c1 1 2.4 1.5 4.2 1.5 2.5 0 4.2-1.1 4.2-3 0-1.7-1.2-2.4-3.4-2.8-1.5-.3-2.1-.6-2.1-1.2 0-.6.6-1 1.6-1 1 0 1.8.3 2.4.8l.9-1.5z",
											fill: "#070B12"
										})]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: CUYARA_TRAKTEER_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									"aria-label": "Trakteer",
									title: "Trakteer (itsme.cuya)",
									className: "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] transition-all duration-150 hover:border-[#BE1E2D] active:scale-[0.96]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 24 24",
										className: "h-5 w-5",
										fill: "none",
										"aria-hidden": "true",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
												x: "2.5",
												y: "2.5",
												width: "19",
												height: "19",
												rx: "5",
												fill: "#BE1E2D"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
												d: "M8.5 11.2c0-2.1 1.5-3.7 3.5-3.7s3.5 1.6 3.5 3.7c0 .8-.5 1.4-1.2 1.6l-2.3 5.7-2.3-5.7c-.7-.2-1.2-.8-1.2-1.6z",
												fill: "#FFFFFF"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
												cx: "12",
												cy: "10.2",
												r: "1.2",
												fill: "#BE1E2D"
											})
										]
									})
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-6 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 border-b border-[#1E293B] pb-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CodeXml, {
							className: "h-4 w-4 text-[#22D3EE]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-lg font-semibold text-[#F1F5F9]",
							children: "Developer & Application Identity"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppMark, {
						size: 44,
						glow: true
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
					className: "space-y-3 text-sm",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4 border-b border-[#1E293B]/60 pb-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: "Application Name"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-semibold text-[#F1F5F9]",
								children: "CUYARA Core"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4 border-b border-[#1E293B]/60 pb-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: isId ? "Versi Terpasang" : "Installed Version"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
								className: "flex items-center gap-2 font-mono text-xs text-[#F1F5F9]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatInstalledVersionLabel(installedInfo) }), isPrerelease && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "rounded border border-[#F59E0B]/45 bg-[#F59E0B]/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#FBBF24]",
									children: releaseChannel
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4 border-b border-[#1E293B]/60 pb-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: "Application ID"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-mono text-xs text-[#F1F5F9]",
								children: installedInfo.packageName
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4 border-b border-[#1E293B]/60 pb-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: "Kotlin Namespace"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-mono text-xs text-[#F1F5F9]",
								children: "com.cuyara.core"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4 border-b border-[#1E293B]/60 pb-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: "Public Distribution"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-mono text-xs text-[#F1F5F9]",
								children: "itsmecuya/CUYARA-Core · Source: itsmecuya/SC-CUYARA-Core"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-[#94A3B8]",
								children: "Target Architecture"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-mono text-xs text-[#F1F5F9]",
								children: "Kotlin · Compose M3 · Javet · arm64-v8a"
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-12 space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-4 border-b border-[#1E293B] pb-4 sm:flex-row sm:items-center sm:justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cpu, {
									className: "h-4 w-4 text-[#10B981]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-lg font-semibold text-[#F1F5F9]",
									children: isId ? "Diagnostik OEM Auto-Start & Background Service" : "OEM Auto-Start & Background Task Diagnostic"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs leading-relaxed text-[#94A3B8]",
								children: isId ? "Deteksi pengaturan spesifik pabrikan (seperti Xiaomi/Redmi MIUI, ColorOS, FuntouchOS) dan buka halaman setelan Android langsung lewat Intent agar BotForegroundService tetap aktif." : "Detects manufacturer-specific Auto-Start and background restrictions (e.g., Xiaomi/Redmi MIUI, ColorOS, FuntouchOS) and launches Android Intent settings so BotForegroundService stays alive."
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-center gap-2.5 shrink-0",
							children: onOpenBackgroundSetup && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onOpenBackgroundSetup,
								className: "inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isId ? "Buka Wizard Setup Wajib" : "Open Setup Wizard" })]
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 gap-4 rounded-xl border border-[#1E293B] bg-[#070B12] p-4 sm:grid-cols-2 lg:grid-cols-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]",
									children: isId ? "Pabrikan & Model Terdeteksi" : "Detected Manufacturer & Model"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-mono text-xs font-semibold text-[#F1F5F9] break-words",
									children: [
										activeStatus.manufacturer,
										activeStatus.model && activeStatus.model !== activeStatus.manufacturer ? ` · ${activeStatus.model}` : "",
										" ",
										"(API ",
										activeStatus.androidSdk,
										")"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]",
									children: isId ? "Profil Task-Killer OEM" : "OEM Background Profile"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-semibold text-[#22D3EE]",
									children: oemProfile.displayLabel
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 sm:col-span-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]",
									children: isId ? "Target Android Intent Auto-Start" : "Resolved Auto-Start Intent Target"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[11px] text-[#34D399] break-all",
									children: activeStatus.recommendedAutoStartIntent || oemProfile.autoStartIntent
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 gap-4 md:grid-cols-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, {
												className: "h-4 w-4 text-[#10B981]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-semibold text-[#F1F5F9]",
												children: isId ? "OEM Auto-Start / Mulai Otomatis" : "OEM Auto-Start / Background Launch"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${activeStatus.autostartConfirmedByUser ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F59E0B]/15 text-[#FBBF24]"}`,
											children: activeStatus.autostartConfirmedByUser ? isId ? "DIKONFIRMASI" : "CONFIRMED" : isId ? "PERLU DICEK" : "ACTION NEEDED"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs leading-relaxed text-[#94A3B8]",
										children: isId ? "Menggunakan Intent khusus pabrikan (mis. com.miui.securitycenter pada Xiaomi/Redmi) dengan fallback ke Detail Aplikasi." : "Launches manufacturer-specific Intent (e.g., com.miui.securitycenter on Xiaomi/Redmi) with App Info fallback."
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => activeAdapter.openAutostartSettings(),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#10B981]/50 bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#34D399]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isId ? "Buka Setelan Auto-Start" : "Open Auto-Start Settings" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, {
											className: "h-3.5 w-3.5 text-[#34D399]",
											"aria-hidden": "true"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => activeAdapter.confirmAutostartEnabled(!activeStatus.autostartConfirmedByUser),
										className: `inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${activeStatus.autostartConfirmedByUser ? "border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]" : "border-[#1E293B] bg-[#0E1523] text-[#94A3B8] hover:text-[#F1F5F9]"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeStatus.autostartConfirmedByUser ? isId ? "Sudah Diaktifkan" : "Marked Active" : isId ? "Konfirmasi Aktif" : "Confirm Active" })]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BatteryCharging, {
												className: "h-4 w-4 text-[#22D3EE]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-semibold text-[#F1F5F9]",
												children: isId ? "Pembatasan Baterai & PowerKeeper" : "Battery Optimization & OEM Saver"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${activeStatus.batteryOptimizationIgnored ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F43F5E]/15 text-[#FB7185]"}`,
											children: activeStatus.batteryOptimizationIgnored ? isId ? "TANPA BATASAN" : "UNRESTRICTED" : isId ? "DIBATASI" : "RESTRICTED"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-mono text-[11px] text-[#64748B] break-all",
										children: ["Intent: ", activeStatus.recommendedBatteryIntent || oemProfile.batteryIntent]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => activeAdapter.requestDisableBatteryOptimization(),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isId ? "Matikan Optimasi Baterai" : "Disable Battery Optimization" })
									}), oemProfile.requiresAggressiveOemAction && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => activeAdapter.openOemBatterySettings(),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#10B981]/50 bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#34D399]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isId ? "Buka Setelan Baterai OEM" : "Open OEM Battery Settings" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, {
											className: "h-3.5 w-3.5 text-[#34D399]",
											"aria-hidden": "true"
										})]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, {
												className: "h-4 w-4 text-[#22D3EE]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-semibold text-[#F1F5F9]",
												children: isId ? "Notifikasi Foreground Service" : "Foreground Service Notification"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${activeStatus.notificationsEnabled ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F43F5E]/15 text-[#FB7185]"}`,
											children: activeStatus.notificationsEnabled ? isId ? "AKTIF" : "ENABLED" : isId ? "NONAKTIF" : "BLOCKED"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs leading-relaxed text-[#94A3B8]",
										children: isId ? "Memeriksa izin POST_NOTIFICATIONS (Android 13+) serta status channel cuyara_core_runtime." : "Checks POST_NOTIFICATIONS (Android 13+) and cuyara_core_runtime notification channel status."
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => activeAdapter.requestNotifications(),
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeStatus.notificationsEnabled ? isId ? "Periksa Setelan Notifikasi" : "Check Notification Settings" : isId ? "Aktifkan Notifikasi" : "Enable Notifications" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, {
										className: "h-3.5 w-3.5 text-[#94A3B8]",
										"aria-hidden": "true"
									})]
								}) })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#070B12]/70 p-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [activeStatus.autoRevokeWhitelisted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, {
												className: "h-4 w-4 text-[#34D399]",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, {
												className: "h-4 w-4 text-[#FBBF24]",
												"aria-hidden": "true"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-semibold text-[#F1F5F9]",
												children: isId ? "Izin Aplikasi & Anti Auto-Revoke" : "App Permissions & Auto-Revoke"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${activeStatus.autoRevokeWhitelisted ? "bg-[#10B981]/15 text-[#34D399]" : "bg-[#F59E0B]/15 text-[#FBBF24]"}`,
											children: activeStatus.autoRevokeWhitelisted ? isId ? "TERLINDUNGI" : "EXEMPT" : isId ? "PERLU DICEK" : "CHECK"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs leading-relaxed text-[#94A3B8]",
										children: isId ? "Membuka Intent ACTION_AUTO_REVOKE_PERMISSIONS / Info Aplikasi agar izin tidak dicabut otomatis saat jarang dibuka." : "Launches ACTION_AUTO_REVOKE_PERMISSIONS / App Info so Android does not pause unused app permissions."
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => activeAdapter.openAppPermissionsSettings(),
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isId ? "Buka Izin Aplikasi" : "Open App Permissions" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, {
										className: "h-3.5 w-3.5 text-[#94A3B8]",
										"aria-hidden": "true"
									})]
								}) })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-semibold text-[#F1F5F9]",
							children: isId ? `Panduan Khusus Perangkat: ${oemProfile.displayLabel}` : `Device-Specific Guide: ${oemProfile.displayLabel}`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
							className: "list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#94A3B8]",
							children: guideSteps.map((step) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: step }, step))
						})]
					})
				]
			})
		]
	});
};
export { AboutView, CUYARA_GITHUB_PROFILE_URL, CUYARA_INSTAGRAM_URL, CUYARA_SAWERIA_URL, CUYARA_TRAKTEER_URL, CUYARA_WHATSAPP_URL, CUYARA_YOUTUBE_URL };
