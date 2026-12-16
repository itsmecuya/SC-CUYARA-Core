import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { O as Users, Rt as formatPhoneWithSensor, T as X, z as Send, zt as normalizePhoneNumberInput } from "./index-BvwiD-yy.js";
import { t as createLucideIcon } from "./createLucideIcon-DrA2RNog.js";
import { n as Image, t as Video } from "./video-DI4Kdbiw.js";
import { t as Mic } from "./mic-CKXwsP4d.js";
import { t as Upload } from "./upload-Dk3Wk0aN.js";
import { t as Check } from "./check-4eS_VDyD.js";
import { t as TriangleAlert } from "./triangle-alert-BQA6tjyN.js";
import { t as CircleCheck } from "./circle-check-DehCIkCy.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Type = createLucideIcon("type", [
	["path", {
		d: "M12 4v16",
		key: "1654pz"
	}],
	["path", {
		d: "M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2",
		key: "e0r10z"
	}],
	["path", {
		d: "M9 20h6",
		key: "s66wpe"
	}]
]);
// src/components/PostStoryView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var STORY_BG_PRESETS = [
	"#070B12",
	"#131D2E",
	"#9C1464",
	"#10B981",
	"#1E3A8A",
	"#065F46",
	"#7C2D12"
];
var PostStoryView = ({ info, config, contacts, busy, onPostStory }) => {
	const lang = config.language;
	const [storyType, setStoryType] = (0, import_react.useState)("TEXT");
	const [storyText, setStoryText] = (0, import_react.useState)("");
	const [bgColor, setBgColor] = (0, import_react.useState)(STORY_BG_PRESETS[2]);
	const [mediaFileName, setMediaFileName] = (0, import_react.useState)("");
	const [mediaMimeType, setMediaMimeType] = (0, import_react.useState)("");
	const [mediaPreviewUrl, setMediaPreviewUrl] = (0, import_react.useState)("");
	const [mediaBase64, setMediaBase64] = (0, import_react.useState)("");
	const [targetMode, setTargetMode] = (0, import_react.useState)("ALL");
	const [selectedNumbers, setSelectedNumbers] = (0, import_react.useState)([]);
	const [manualNumberInput, setManualNumberInput] = (0, import_react.useState)("");
	const [submitError, setSubmitError] = (0, import_react.useState)(null);
	const [submitResult, setSubmitResult] = (0, import_react.useState)(null);
	const acceptAttr = storyType === "IMAGE" ? "image/*" : storyType === "VIDEO" ? "video/*" : storyType === "AUDIO" ? "audio/*" : void 0;
	const commandPreview = (0, import_react.useMemo)(() => {
		const cleanText = storyText.trim();
		const targets = targetMode === "SELECTED" ? selectedNumbers : [];
		const suffix = targets.length > 0 ? ` | ${targets.join(", ")}` : "";
		if (storyType === "TEXT") return `#poststory ${cleanText || "<teks story>"}${suffix}`;
		return `#poststory${cleanText ? ` ${cleanText}` : ""}${suffix} [${storyType}${mediaFileName ? `: ${mediaFileName}` : ""}]`;
	}, [
		storyType,
		storyText,
		targetMode,
		selectedNumbers,
		mediaFileName
	]);
	const handleFileChange = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (mediaPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(mediaPreviewUrl);
		setMediaFileName(file.name);
		setMediaMimeType(file.type || `${storyType.toLowerCase()}/*`);
		setMediaPreviewUrl(URL.createObjectURL(file));
		setSubmitError(null);
		const reader = new FileReader();
		reader.onload = () => {
			const result = typeof reader.result === "string" ? reader.result : "";
			const commaIdx = result.indexOf(",");
			setMediaBase64(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
		};
		reader.readAsDataURL(file);
	};
	const handleToggleContact = (phoneNumber) => {
		setSelectedNumbers((prev) => prev.includes(phoneNumber) ? prev.filter((p) => p !== phoneNumber) : [...prev, phoneNumber]);
	};
	const handleAddManualTarget = () => {
		const norm = normalizePhoneNumberInput(manualNumberInput);
		if (norm.length < 7) return;
		if (!selectedNumbers.includes(norm)) setSelectedNumbers((prev) => [...prev, norm]);
		setManualNumberInput("");
	};
	const handleSubmit = async (e) => {
		e.preventDefault();
		setSubmitError(null);
		setSubmitResult(null);
		if (targetMode === "SELECTED" && selectedNumbers.length === 0) {
			setSubmitError(lang === "id" ? "Pilih minimal 1 kontak tujuan atau ubah target ke Semua Kontak." : "Select at least 1 target contact or switch target to All Contacts.");
			return;
		}
		try {
			const res = await onPostStory({
				type: storyType,
				text: storyText,
				backgroundColor: storyType === "TEXT" ? bgColor : void 0,
				mediaFileName: storyType !== "TEXT" ? mediaFileName : void 0,
				mediaMimeType: storyType !== "TEXT" ? mediaMimeType : void 0,
				mediaPreviewUrl: storyType !== "TEXT" ? mediaPreviewUrl : void 0,
				mediaBase64: storyType !== "TEXT" ? mediaBase64 || void 0 : void 0,
				targetNumbers: targetMode === "SELECTED" ? selectedNumbers : []
			});
			setSubmitResult(res);
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : "Failed to post story.");
		}
	};
	const typeTabs = [
		{
			type: "TEXT",
			labelId: "Teks",
			labelEn: "Text",
			icon: Type
		},
		{
			type: "IMAGE",
			labelId: "Foto",
			labelEn: "Photo",
			icon: Image
		},
		{
			type: "VIDEO",
			labelId: "Video",
			labelEn: "Video",
			icon: Video
		},
		{
			type: "AUDIO",
			labelId: "Audio",
			labelEn: "Audio",
			icon: Mic
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "space-y-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid grid-cols-1 gap-6 xl:grid-cols-12",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-7 space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-lg font-semibold text-[#F1F5F9]",
							children: lang === "id" ? "Post Story WhatsApp (#poststory)" : "Post WhatsApp Story (#poststory)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-[#94A3B8]",
							children: lang === "id" ? "Buat status teks, foto, video, atau audio ke semua kontak tersinkron atau nomor target (pemisah |)." : "Publish text, photo, video, or audio status to all synced contacts or specific targets (| separator)."
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 font-mono text-[11px] text-[#22D3EE]",
							children: [
								info.stats.storiesPosted,
								" ",
								lang === "id" ? "terkirim" : "posted"
							]
						})]
					}),
					info.isMock && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-2 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
							className: "mt-0.5 h-4 w-4 shrink-0",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Mode Mock Preview: payload #poststory divalidasi dan disiapkan di UI. Pengiriman nyata ke WhatsApp dilakukan oleh Baileys di Android runtime." : "Mock Preview Mode: #poststory payload is validated in UI. Real WhatsApp upload runs via Baileys on Android runtime." })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSubmit,
						className: "space-y-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-medium text-[#94A3B8]",
									children: lang === "id" ? "Jenis Media Story" : "Story Media Type"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-2 gap-2 sm:grid-cols-4",
									children: typeTabs.map((tab) => {
										const Icon = tab.icon;
										const active = storyType === tab.type;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setStoryType(tab.type);
												setMediaFileName("");
												setMediaMimeType("");
												setSubmitError(null);
											},
											className: `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${active ? "border-[#10B981] bg-[#10B981] text-[#052E16]" : "border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
												className: "h-3.5 w-3.5",
												"aria-hidden": "true"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? tab.labelId : tab.labelEn })]
										}, tab.type);
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									htmlFor: "story-text-input",
									className: "block text-xs font-medium text-[#94A3B8]",
									children: storyType === "TEXT" ? lang === "id" ? "Teks Status" : "Status Text" : lang === "id" ? "Caption (Opsional untuk Foto/Video)" : "Caption (Optional for Photo/Video)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
									id: "story-text-input",
									rows: 3,
									value: storyText,
									onChange: (e) => setStoryText(e.target.value),
									placeholder: storyType === "TEXT" ? lang === "id" ? "Tulis isi story teks di sini…" : "Write your text status here…" : lang === "id" ? "Caption opsional untuk media story…" : "Optional caption for media story…",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								})]
							}),
							storyType === "TEXT" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-medium text-[#94A3B8]",
										children: lang === "id" ? "Warna Latar Status Teks" : "Text Status Background Color"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [STORY_BG_PRESETS.map((hex) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setBgColor(hex),
											"aria-label": `Select background ${hex}`,
											className: `h-8 w-8 rounded-lg border-2 ${bgColor === hex ? "border-[#F1F5F9] scale-105" : "border-[#1E293B]"}`,
											style: { backgroundColor: hex }
										}, hex)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "ml-2 font-mono text-xs text-[#94A3B8]",
											children: bgColor
										})]
									}),
									storyText.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-2 flex min-h-[96px] items-center justify-center rounded-xl border border-[#1E293B] p-4 text-center text-sm font-semibold text-[#F1F5F9]",
										style: { backgroundColor: bgColor },
										children: storyText
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-medium text-[#94A3B8]",
										children: lang === "id" ? `Lampiran File ${storyType}` : `${storyType} File Attachment`
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#1E293B] bg-[#070B12] p-5 text-center hover:border-[#10B981]/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, {
												className: "h-5 w-5 text-[#10B981]",
												"aria-hidden": "true"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-medium text-[#F1F5F9]",
												children: mediaFileName ? mediaFileName : lang === "id" ? `Pilih file ${storyType.toLowerCase()} dari perangkat` : `Choose ${storyType.toLowerCase()} file from device`
											}),
											mediaMimeType && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px] text-[#94A3B8]",
												children: mediaMimeType
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "file",
												accept: acceptAttr,
												onChange: handleFileChange,
												className: "sr-only"
											})
										]
									}),
									mediaPreviewUrl && storyType === "IMAGE" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: mediaPreviewUrl,
										alt: "Story attachment preview",
										className: "max-h-48 w-full rounded-lg border border-[#1E293B] object-contain bg-[#070B12]"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-medium text-[#94A3B8]",
									children: lang === "id" ? "Pratinjau Perintah CUYARA Core" : "CUYARA Core Command Preview"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "break-all font-mono text-xs text-[#22D3EE]",
									children: commandPreview
								})]
							}),
							submitError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "text-xs font-medium text-[#FB7185]",
								children: submitError
							}),
							submitResult && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-2 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 p-3 text-xs text-[#34D399]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, {
									className: "mt-0.5 h-4 w-4 shrink-0",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: submitResult.message })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: busy,
								className: "cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Kirim Story ke Bridge" : "Dispatch Story via Bridge" })]
							})
						]
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, {
							className: "h-4 w-4 text-[#10B981]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-display text-base font-semibold text-[#F1F5F9]",
							children: lang === "id" ? "Target Penerima Status" : "Status Audience Target"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-[#94A3B8]",
							children: lang === "id" ? "Kirim ke seluruh kontak tersinkron atau tentukan daftar JID/nomor." : "Send to all synced contacts or specify target numbers."
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setTargetMode("ALL"),
							className: `min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${targetMode === "ALL" ? "border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]" : "border-[#1E293B] bg-[#070B12] text-[#94A3B8]"}`,
							children: lang === "id" ? `Semua Kontak (${contacts.length})` : `All Contacts (${contacts.length})`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setTargetMode("SELECTED"),
							className: `min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${targetMode === "SELECTED" ? "border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]" : "border-[#1E293B] bg-[#070B12] text-[#94A3B8]"}`,
							children: lang === "id" ? `Kontak Tertentu (${selectedNumbers.length})` : `Selected (${selectedNumbers.length})`
						})]
					}),
					targetMode === "SELECTED" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: manualNumberInput,
									onChange: (e) => setManualNumberInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add target phone number",
									className: "flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleAddManualTarget,
									className: "rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]",
									children: ["+ ", lang === "id" ? "Target" : "Add"]
								})]
							}),
							selectedNumbers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: selectedNumbers.map((num) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#070B12] px-2 py-1 font-mono text-[11px] text-[#F1F5F9]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatPhoneWithSensor(num, config.sensorNomor) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleToggleContact(num),
										"aria-label": `Remove target ${num}`,
										className: "text-[#94A3B8] hover:text-[#FB7185]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										})
									})]
								}, num))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: contacts.map((c) => {
									const selected = selectedNumbers.includes(c.phoneNumber);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => handleToggleContact(c.phoneNumber),
										className: "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-[#131D2E]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-[#F1F5F9]",
												children: c.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-[#94A3B8]",
												children: formatPhoneWithSensor(c.phoneNumber, config.sensorNomor)
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `flex h-5 w-5 items-center justify-center rounded border ${selected ? "border-[#10B981] bg-[#10B981] text-[#052E16]" : "border-[#1E293B] bg-[#0E1523]"}`,
											children: selected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {
												className: "h-3 w-3",
												"aria-hidden": "true"
											})
										})]
									}, c.jid);
								})
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-4 text-xs leading-relaxed text-[#94A3B8]",
						children: lang === "id" ? `Story akan dikirim ke statusJidList berisi ${contacts.length} kontak yang tersinkron di runtime Android (setara menjalankan #poststory tanpa pemisah | nomor).` : `Story will target statusJidList with all ${contacts.length} synced contacts on the Android runtime (equivalent to #poststory without | targets).`
					})
				]
			})]
		})
	});
};
export { PostStoryView };
