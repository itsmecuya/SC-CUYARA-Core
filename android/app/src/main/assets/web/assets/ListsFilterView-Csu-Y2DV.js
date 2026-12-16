import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { F as ShieldCheck, I as ShieldBan, O as Users, Rt as formatPhoneWithSensor, tt as Info, zt as normalizePhoneNumberInput } from "./index-BvwiD-yy.js";
import { t as Star } from "./star-rYjXH53z.js";
import { t as Plus } from "./plus-BiFWh9lB.js";
import { t as Trash2 } from "./trash-2-BnNXq6vV.js";
// src/components/ListsFilterView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ListsFilterView = ({ config, contacts, onUpdateConfig }) => {
	const lang = config.language;
	const [blackInput, setBlackInput] = (0, import_react.useState)("");
	const [whiteInput, setWhiteInput] = (0, import_react.useState)("");
	const [priorityInput, setPriorityInput] = (0, import_react.useState)("");
	const [blackError, setBlackError] = (0, import_react.useState)(null);
	const [whiteError, setWhiteError] = (0, import_react.useState)(null);
	const [priorityError, setPriorityError] = (0, import_react.useState)(null);
	const priorityNumbers = config.priorityNumbers ?? [];
	const filterModeLabel = config.whiteList.length > 0 ? lang === "id" ? "Mode Whitelist Aktif — Hanya nomor di Whitelist yang statusnya dibaca" : "Whitelist Mode Active — Only numbers in Whitelist are processed" : config.blackList.length > 0 ? lang === "id" ? "Mode Blacklist Aktif — Semua kontak dibaca kecuali yang ada di Blacklist" : "Blacklist Mode Active — All contacts processed except those in Blacklist" : lang === "id" ? "Mode Semua Kontak — Blacklist & Whitelist kosong, semua kontak dibaca" : "All Contacts Mode — Both lists empty, all contacts processed";
	const handleAddNumber = (target, rawValue) => {
		const normalized = normalizePhoneNumberInput(rawValue);
		const setErr = target === "blackList" ? setBlackError : target === "whiteList" ? setWhiteError : setPriorityError;
		if (normalized.length < 7) {
			setErr(lang === "id" ? "Masukkan nomor WhatsApp minimal 7 digit (mis. 6281234567890)." : "Enter a valid phone number (min. 7 digits).");
			return;
		}
		setErr(null);
		const current = config[target] ?? [];
		if (current.includes(normalized)) {
			setErr(lang === "id" ? "Nomor sudah terdaftar di daftar ini." : "Number already in list.");
			return;
		}
		onUpdateConfig({ [target]: [...current, normalized] });
		if (target === "blackList") setBlackInput("");
		else if (target === "whiteList") setWhiteInput("");
		else setPriorityInput("");
	};
	const handleRemoveNumber = (target, num) => {
		const current = config[target] ?? [];
		onUpdateConfig({ [target]: current.filter((item) => item !== num) });
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 flex items-start gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Info, {
					className: "mt-0.5 h-4 w-4 shrink-0 text-[#10B981]",
					"aria-hidden": "true"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1 text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-semibold text-[#F1F5F9]",
						children: filterModeLabel
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[#94A3B8]",
						children: lang === "id" ? "Sesuai perilaku CUYARA Core: jika whiteList tidak kosong, hanya nomor whiteList yang dibaca. Nomor Prioritas (#prioritas) meneruskan otomatis chat personal, story, anti-delete, dan anti-edit ke tujuan aktif (#tujuan)." : "Matches CUYARA Core behavior: if whiteList is non-empty, only whiteList numbers are read. Priority numbers (#prioritas) automatically forward personal chats, stories, anti-delete, and anti-edit reports to the active target (#tujuan)."
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 gap-6 lg:grid-cols-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 border-b border-[#1E293B] pb-3.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldBan, {
										className: "h-4 w-4 text-[#FB7185]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "font-display text-lg font-semibold text-[#F1F5F9]",
										children: [
											"Blacklist (",
											config.blackList.length,
											")"
										]
									})]
								}), config.blackList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ blackList: [] }),
									className: "text-xs text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("blackList", blackInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: blackInput,
									onChange: (e) => setBlackInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to blacklist",
									className: "min-w-0 flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							blackError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "text-xs font-medium text-[#FB7185]",
								children: blackError
							}),
							config.blackList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] py-6 text-center text-xs text-[#94A3B8]",
								children: lang === "id" ? "Belum ada nomor di Blacklist." : "No numbers in Blacklist."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: config.blackList.map((num) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[#F1F5F9]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleRemoveNumber("blackList", num),
										"aria-label": `Remove ${num} from blacklist`,
										className: "rounded p-1 text-[#94A3B8] hover:text-[#FB7185]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 border-b border-[#1E293B] pb-3.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, {
										className: "h-4 w-4 text-[#34D399]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "font-display text-lg font-semibold text-[#F1F5F9]",
										children: [
											"Whitelist (",
											config.whiteList.length,
											")"
										]
									})]
								}), config.whiteList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ whiteList: [] }),
									className: "text-xs text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("whiteList", whiteInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: whiteInput,
									onChange: (e) => setWhiteInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to whitelist",
									className: "min-w-0 flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							whiteError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "text-xs font-medium text-[#FB7185]",
								children: whiteError
							}),
							config.whiteList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] py-6 text-center text-xs text-[#94A3B8]",
								children: lang === "id" ? "Belum ada nomor di Whitelist." : "No numbers in Whitelist."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: config.whiteList.map((num) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[#F1F5F9]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleRemoveNumber("whiteList", num),
										"aria-label": `Remove ${num} from whitelist`,
										className: "rounded p-1 text-[#94A3B8] hover:text-[#FB7185]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 border-b border-[#1E293B] pb-3.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, {
										className: "h-4 w-4 text-[#FBBF24]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-display text-lg font-semibold text-[#F1F5F9]",
										children: lang === "id" ? `Prioritas (${priorityNumbers.length})` : `Priority (${priorityNumbers.length})`
									})]
								}), priorityNumbers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void onUpdateConfig({ priorityNumbers: [] }),
									className: "text-xs text-[#FB7185] hover:underline",
									children: lang === "id" ? "Kosongkan" : "Clear"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleAddNumber("priorityNumbers", priorityInput);
								},
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: priorityInput,
									onChange: (e) => setPriorityInput(e.target.value),
									placeholder: "6281234567890",
									"aria-label": "Add number to priority list",
									className: "min-w-0 flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "id" ? "Tambah" : "Add" })]
								})]
							}),
							priorityError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "text-xs font-medium text-[#FB7185]",
								children: priorityError
							}),
							priorityNumbers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] py-6 text-center text-xs text-[#94A3B8]",
								children: lang === "id" ? "Belum ada nomor Prioritas (#prioritas add nomor)." : "No Priority numbers (#prioritas add number)."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
								children: priorityNumbers.map((num) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[#FBBF24]",
										children: formatPhoneWithSensor(num, config.sensorNomor)
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleRemoveNumber("priorityNumbers", num),
										"aria-label": `Remove ${num} from priority list`,
										className: "rounded p-1 text-[#94A3B8] hover:text-[#FB7185]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										})
									})]
								}, num))
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 border-b border-[#1E293B] pb-3.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, {
						className: "h-4 w-4 text-[#10B981]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-display text-base font-semibold text-[#F1F5F9]",
						children: lang === "id" ? "Pilih Cepat dari Kontak Tersinkron" : "Quick Pick from Synced Contacts"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-[#94A3B8]",
						children: lang === "id" ? "Tambahkan kontak langsung ke Blacklist, Whitelist, atau Nomor Prioritas." : "Add contacts directly to Blacklist, Whitelist, or Priority list."
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "divide-y divide-[#1E293B]",
					children: contacts.map((contact) => {
						const inBlack = config.blackList.includes(contact.phoneNumber);
						const inWhite = config.whiteList.includes(contact.phoneNumber);
						const inPriority = priorityNumbers.includes(contact.phoneNumber);
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3 py-3 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-semibold text-[#F1F5F9]",
									children: contact.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[#94A3B8]",
									children: formatPhoneWithSensor(contact.phoneNumber, config.sensorNomor)
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: inBlack,
										onClick: () => handleAddNumber("blackList", contact.phoneNumber),
										className: "rounded-md border border-[#1E293B] bg-[#131D2E] px-2.5 py-1 text-xs font-medium text-[#FB7185] hover:border-[#FB7185]/60 disabled:opacity-40",
										children: inBlack ? "In Blacklist" : "+ Blacklist"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: inWhite,
										onClick: () => handleAddNumber("whiteList", contact.phoneNumber),
										className: "rounded-md border border-[#1E293B] bg-[#131D2E] px-2.5 py-1 text-xs font-medium text-[#34D399] hover:border-[#34D399]/60 disabled:opacity-40",
										children: inWhite ? "In Whitelist" : "+ Whitelist"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: inPriority,
										onClick: () => handleAddNumber("priorityNumbers", contact.phoneNumber),
										className: "rounded-md border border-[#1E293B] bg-[#131D2E] px-2.5 py-1 text-xs font-medium text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-40",
										children: inPriority ? "In Prioritas" : "+ Prioritas"
									})
								]
							})]
						}, contact.jid);
					})
				})]
			})
		]
	});
};
export { ListsFilterView };
