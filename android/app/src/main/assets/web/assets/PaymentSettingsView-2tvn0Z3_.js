import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { t as buildAuthenticatedMediaUrl } from "./apiBase-DVLtIg-R.js";
import { F as ShieldCheck, Mt as controlApiClient, mt as CreditCard, n as formatIndonesianDateTime, w as ConfirmActionModal } from "./index-BvwiD-yy.js";
import { t as TriangleAlert } from "./triangle-alert-BQA6tjyN.js";
import { t as createLucideIcon } from "./createLucideIcon-DrA2RNog.js";
import { t as CircleCheck } from "./circle-check-DehCIkCy.js";
import { t as Plus } from "./plus-BiFWh9lB.js";
import { t as QrCode } from "./qr-code-DyXz01dA.js";
import { t as Trash2 } from "./trash-2-BnNXq6vV.js";
import { t as Upload } from "./upload-Dk3Wk0aN.js";
import { t as Wallet } from "./wallet-Csj7PNFV.js";
import { t as CircleX } from "./circle-x-BHUmLzlW.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Building2 = createLucideIcon("building-2", [
	["path", {
		d: "M10 12h4",
		key: "a56b0p"
	}],
	["path", {
		d: "M10 8h4",
		key: "1sr2af"
	}],
	["path", {
		d: "M14 21v-3a2 2 0 0 0-4 0v3",
		key: "1rgiei"
	}],
	["path", {
		d: "M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2",
		key: "secmi2"
	}],
	["path", {
		d: "M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16",
		key: "16ra0t"
	}]
]);
// src/components/PaymentSettingsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function readFileAsBase64DataUrl(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result || ""));
		reader.onerror = () => reject(/* @__PURE__ */ new Error("Gagal membaca gambar Static QRIS."));
		reader.readAsDataURL(file);
	});
}
var PaymentSettingsView = ({ language, isMock, botsSnapshot }) => {
	const [settings, setSettings] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const [noticeMsg, setNoticeMsg] = (0, import_react.useState)(null);
	const [pendingConfirm, setPendingConfirm] = (0, import_react.useState)(null);
	const [botScope, setBotScope] = (0, import_react.useState)("GLOBAL");
	const [assignedBotId, setAssignedBotId] = (0, import_react.useState)("default");
	const [paymentNote, setPaymentNote] = (0, import_react.useState)("");
	const [staticQrisEnabled, setStaticQrisEnabled] = (0, import_react.useState)(false);
	const [banks, setBanks] = (0, import_react.useState)([]);
	const [ewallets, setEwallets] = (0, import_react.useState)([]);
	const [dynamicEnabled, setDynamicEnabled] = (0, import_react.useState)(false);
	const [dynamicProvider, setDynamicProvider] = (0, import_react.useState)("NONE");
	const [merchantId, setMerchantId] = (0, import_react.useState)("");
	const [merchantName, setMerchantName] = (0, import_react.useState)("");
	const [emvcoPayload, setEmvcoPayload] = (0, import_react.useState)("");
	const [sandboxMode, setSandboxMode] = (0, import_react.useState)(true);
	const [customEndpointUrl, setCustomEndpointUrl] = (0, import_react.useState)("");
	const [expiryMinutes, setExpiryMinutes] = (0, import_react.useState)(15);
	const [serverKeyInput, setServerKeyInput] = (0, import_react.useState)("");
	const [webhookSecretInput, setWebhookSecretInput] = (0, import_react.useState)("");
	const [testAmount, setTestAmount] = (0, import_react.useState)("15000");
	const [testOrderCode, setTestOrderCode] = (0, import_react.useState)("");
	const [testCustomerName, setTestCustomerName] = (0, import_react.useState)("");
	const [generatedTx, setGeneratedTx] = (0, import_react.useState)(null);
	const hydrate = (0, import_react.useCallback)((p) => {
		setSettings(p);
		setBotScope(p.botScope);
		setAssignedBotId(p.assignedBotId || "default");
		setPaymentNote(p.paymentNote);
		setStaticQrisEnabled(p.staticQrisEnabled);
		setBanks(p.bankAccounts ?? []);
		setEwallets(p.ewallets ?? []);
		setDynamicEnabled(p.dynamicQrisEnabled);
		setDynamicProvider(p.dynamicProvider);
		setMerchantId(p.dynamicMerchantId);
		setMerchantName(p.dynamicMerchantName);
		setEmvcoPayload(p.staticQrisPayload || "");
		setSandboxMode(p.dynamicSandboxMode);
		setCustomEndpointUrl(p.dynamicCustomEndpointUrl);
		setExpiryMinutes(p.dynamicExpiryMinutes);
	}, []);
	const loadPayments = (0, import_react.useCallback)(async () => {
		if (isMock) return;
		setErrorMsg(null);
		try {
			const data = await controlApiClient.getPaymentSettings();
			hydrate(data);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat pengaturan pembayaran.");
		}
	}, [isMock, hydrate]);
	(0, import_react.useEffect)(() => {
		loadPayments();
	}, [loadPayments]);
	const handleSaveGeneral = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const updated = await controlApiClient.updatePaymentGeneral({
				botScope,
				assignedBotId,
				paymentNote,
				staticQrisEnabled,
				bankAccounts: banks.filter((b) => b.bankName.trim() && b.accountNumber.trim()),
				ewallets: ewallets.filter((w) => w.provider.trim() && w.number.trim())
			});
			hydrate(updated);
			setNoticeMsg("Rekening Bank, E-Wallet & Static QRIS toggle tersimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan pembayaran.");
		} finally {
			setBusy(false);
		}
	};
	const handleUploadStaticQris = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const b64 = await readFileAsBase64DataUrl(file);
			let detectedEmvcoPayload;
			if (typeof window !== "undefined" && "BarcodeDetector" in window && typeof createImageBitmap === "function") try {
				const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
				const bitmap = await createImageBitmap(file);
				try {
					const raw = (await detector.detect(bitmap)).find((b) => typeof b.rawValue === "string" && b.rawValue.startsWith("000201"))?.rawValue;
					if (raw) detectedEmvcoPayload = raw.trim();
				} finally {
					bitmap.close();
				}
			} catch {}
			const updated = await controlApiClient.uploadStaticQris(b64, detectedEmvcoPayload);
			hydrate(updated);
			if (detectedEmvcoPayload && updated.staticQrisPayloadConfigured) setNoticeMsg(`Gambar Static QRIS tersimpan & payload EMVCo QRIS terdeteksi otomatis (${updated.staticQrisMerchantName || "Merchant QRIS"}).`);
			else setNoticeMsg("Gambar Static QRIS berhasil diunggah untuk #qris. Untuk mengaktifkan #qris <nominal> tanpa payment gateway, tempel payload EMVCo QRIS di panel Dynamic QRIS.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah Static QRIS.");
		} finally {
			setBusy(false);
		}
	};
	const handleRemoveStaticQris = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const updated = await controlApiClient.removeStaticQris();
			hydrate(updated);
			setNoticeMsg("Gambar Static QRIS dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus Static QRIS.");
		} finally {
			setBusy(false);
		}
	};
	const handleSaveDynamic = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const updated = await controlApiClient.updateDynamicQrisConfig({
				dynamicQrisEnabled: dynamicEnabled,
				dynamicProvider,
				dynamicMerchantId: merchantId,
				dynamicMerchantName: merchantName,
				dynamicSandboxMode: sandboxMode,
				dynamicCustomEndpointUrl: customEndpointUrl,
				dynamicExpiryMinutes: expiryMinutes,
				emvcoPayload: dynamicProvider === "LOCAL_EMVCO" || emvcoPayload.trim() ? emvcoPayload.trim() : void 0,
				serverKey: serverKeyInput.trim() || void 0,
				webhookSecret: webhookSecretInput.trim() || void 0
			});
			setServerKeyInput("");
			setWebhookSecretInput("");
			hydrate(updated);
			setNoticeMsg(dynamicProvider === "LOCAL_EMVCO" ? "Konfigurasi Dynamic QRIS Lokal (EMVCo tanpa gateway) tersimpan. Pembayaran pembeli wajib dikonfirmasi manual lewat mutasi." : "Konfigurasi Dynamic QRIS & kredensial terenkripsi AES-256-GCM tersimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi Dynamic QRIS.");
		} finally {
			setBusy(false);
		}
	};
	const handleClearSecrets = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const updated = await controlApiClient.updateDynamicQrisConfig({
				dynamicQrisEnabled: false,
				clearSecrets: true
			});
			hydrate(updated);
			setNoticeMsg("Kredensial server key & webhook secret Dynamic QRIS dihapus.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membersihkan secret gateway.");
		} finally {
			setBusy(false);
		}
	};
	const handleCreateDynamicQris = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.createDynamicQris({
				amount: Number(testAmount) || 0,
				orderCode: testOrderCode.trim() || void 0,
				customerName: testCustomerName.trim() || void 0
			});
			setGeneratedTx(res);
			await loadPayments();
			setNoticeMsg(`Dynamic QRIS dibuat (${res.transaction.referenceId}).`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal membuat Dynamic QRIS.");
		} finally {
			setBusy(false);
		}
	};
	const handleConfirmTransaction = async (txId, status) => {
		setBusy(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.confirmPaymentTransaction(txId, status);
			await loadPayments();
			if (generatedTx && generatedTx.transaction.id === res.transaction.id) setGeneratedTx({
				...generatedTx,
				transaction: res.transaction
			});
			setNoticeMsg(status === "PAID" ? `Transaksi ${res.transaction.referenceId} dikonfirmasi LUNAS secara manual${res.orderUpdated ? " & pesanan diperbarui" : ""}.` : `Transaksi ${res.transaction.referenceId} ditandai ${status}.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui status transaksi.");
		} finally {
			setBusy(false);
		}
	};
	if (isMock) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "font-display text-lg font-bold text-[#F1F5F9]",
			children: "Payment Settings & QRIS (Backend Diperlukan)"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-sm text-[#94A3B8]",
			children: "Pengelolaan Rekening Bank, E-Wallet, Static QRIS, Dynamic QRIS, dan enkripsi secret payment gateway berjalan di backend Node.js."
		})]
	});
	const bots = botsSnapshot?.bots ?? [];
	const txs = settings?.transactions ?? [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "h-5 w-5 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-xl font-extrabold text-[#F1F5F9]",
								children: language === "id" ? "Pengaturan Pembayaran & QRIS" : "Payments & QRIS Settings"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-xs text-[#94A3B8]",
							children: "Rekening Bank, E-Wallet, Static QRIS Upload, Dynamic QRIS Lokal (EMVCo tanpa gateway), dan Gateway API (Midtrans / Xendit / Custom) terenkripsi AES-256-GCM."
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "inline-flex items-center gap-1.5 rounded-lg border border-[#34D399]/45 bg-[#34D399]/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#34D399]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: dynamicProvider === "LOCAL_EMVCO" ? "Konfirmasi Manual Pemilik" : "Webhook Fail-Closed Verification" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-2.5 rounded-lg border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "mt-0.5 h-4 w-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Pemisahan Perintah WA:" }),
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
								className: "font-mono font-bold",
								children: "#qris"
							}),
							" / ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
								className: "font-mono font-bold",
								children: "#bayar"
							}),
							" mengirim informasi pembayaran & QRIS di halaman ini, sedangkan",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
								className: "font-mono font-bold",
								children: "#qr"
							}),
							" / ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
								className: "font-mono font-bold",
								children: "#qrmedia"
							}),
							" tetap khusus untuk fitur utilitas QR Maker (bukan pembayaran)."
						] })]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]" : "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"}`,
						children: [errorMsg ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: errorMsg || noticeMsg })]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 border-b border-[#1E293B] pb-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: "Transfer Bank, E-Wallet & Catatan Pembayaran"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => void handleSaveGeneral(e),
						className: "space-y-4 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid gap-3 sm:grid-cols-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[#94A3B8]",
									children: "Cakupan Bot Pembayaran"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: botScope,
									onChange: (e) => setBotScope(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "GLOBAL",
										children: "GLOBAL (Semua Bot)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "SPECIFIC",
										children: "SPECIFIC (Satu Bot)"
									})]
								})] }), botScope === "SPECIFIC" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[#94A3B8]",
									children: "Bot Pembayaran"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									value: assignedBotId,
									onChange: (e) => setAssignedBotId(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]",
									children: bots.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "default",
										children: "default"
									}) : bots.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
										value: b.id,
										children: [
											b.label,
											" (",
											b.id,
											")"
										]
									}, b.id))
								})] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-semibold text-[#F1F5F9]",
										children: [
											"Rekening Bank (",
											banks.length,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setBanks((prev) => [...prev, {
											id: `bank_${Date.now()}`,
											bankName: "",
											accountNumber: "",
											accountHolder: "",
											enabled: true
										}]),
										className: "inline-flex items-center gap-1 text-[11px] font-semibold text-[#22D3EE]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Tambah Bank" })]
									})]
								}), banks.map((b, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-12 gap-1.5 items-center",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: b.bankName,
											onChange: (e) => setBanks((prev) => prev.map((item, i) => i === idx ? {
												...item,
												bankName: e.target.value
											} : item)),
											placeholder: "BCA / BRI",
											className: "col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: b.accountNumber,
											onChange: (e) => setBanks((prev) => prev.map((item, i) => i === idx ? {
												...item,
												accountNumber: e.target.value
											} : item)),
											placeholder: "No. Rekening",
											className: "col-span-4 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: b.accountHolder,
											onChange: (e) => setBanks((prev) => prev.map((item, i) => i === idx ? {
												...item,
												accountHolder: e.target.value
											} : item)),
											placeholder: "Atas Nama",
											className: "col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: b.enabled,
											onChange: (e) => setBanks((prev) => prev.map((item, i) => i === idx ? {
												...item,
												enabled: e.target.checked
											} : item)),
											className: "col-span-1 mx-auto accent-[#10B981]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setBanks((prev) => prev.filter((_, i) => i !== idx)),
											className: "col-span-1 flex justify-center text-[#FB7185]",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" })
										})
									]
								}, b.id))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1.5 font-semibold text-[#F1F5F9]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-3.5 w-3.5 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"E-Wallet (",
											ewallets.length,
											")"
										] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setEwallets((prev) => [...prev, {
											id: `ew_${Date.now()}`,
											provider: "DANA",
											number: "",
											holder: "",
											enabled: true
										}]),
										className: "inline-flex items-center gap-1 text-[11px] font-semibold text-[#22D3EE]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Tambah E-Wallet" })]
									})]
								}), ewallets.map((w, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-12 gap-1.5 items-center",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: w.provider,
											onChange: (e) => setEwallets((prev) => prev.map((item, i) => i === idx ? {
												...item,
												provider: e.target.value
											} : item)),
											placeholder: "DANA/OVO/GoPay",
											className: "col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: w.number,
											onChange: (e) => setEwallets((prev) => prev.map((item, i) => i === idx ? {
												...item,
												number: e.target.value
											} : item)),
											placeholder: "08xxx",
											className: "col-span-4 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: w.holder,
											onChange: (e) => setEwallets((prev) => prev.map((item, i) => i === idx ? {
												...item,
												holder: e.target.value
											} : item)),
											placeholder: "Atas Nama",
											className: "col-span-3 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: w.enabled,
											onChange: (e) => setEwallets((prev) => prev.map((item, i) => i === idx ? {
												...item,
												enabled: e.target.checked
											} : item)),
											className: "col-span-1 mx-auto accent-[#10B981]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setEwallets((prev) => prev.filter((_, i) => i !== idx)),
											className: "col-span-1 flex justify-center text-[#FB7185]",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" })
										})
									]
								}, w.id))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[#94A3B8]",
								children: "Catatan Instruksi Pembayaran (`#bayar` / `#qris`)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								rows: 2,
								value: paymentNote,
								onChange: (e) => setPaymentNote(e.target.value),
								className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-[#F1F5F9]"
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: busy,
								className: "rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
								children: "Simpan Rekening & Pengaturan Umum"
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-[#1E293B] pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-display text-base font-bold text-[#F1F5F9]",
									children: "Static QRIS Image"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "flex items-center gap-1.5 text-xs text-[#F1F5F9]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: staticQrisEnabled,
									onChange: (e) => setStaticQrisEnabled(e.target.checked),
									className: "accent-[#10B981]"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Aktif" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#94A3B8]",
							children: [
								"Unggah gambar Static QRIS merchant Anda (PNG/JPEG/WebP, maks 4 MB). Akan dikirim ketika pengguna mengirim ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
									className: "font-mono text-[#22D3EE]",
									children: "#qris"
								}),
								" tanpa nominal."
							]
						}),
						settings?.staticQrisUploaded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-lg border border-[#1E293B] bg-[#070B12] p-4 space-y-3 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: buildAuthenticatedMediaUrl(`/api/bot/payments/static-qris/file?v=${settings.staticQrisUpdatedAtMs ?? 0}`),
								alt: "Static QRIS Merchant",
								className: "mx-auto max-h-56 rounded bg-white p-2 object-contain"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "inline-flex cursor-pointer items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-3 py-1.5 text-xs text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-3.5 w-3.5 text-[#10B981]" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Ganti Gambar" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "file",
											accept: "image/png,image/jpeg,image/webp",
											onChange: (e) => void handleUploadStaticQris(e),
											className: "hidden"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: busy,
									onClick: () => setPendingConfirm({ type: "remove_qris" }),
									className: "inline-flex items-center gap-1 rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-3 py-1.5 text-xs text-[#FB7185]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Hapus" })]
								})]
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#1E293B] bg-[#070B12] p-8 text-xs text-[#94A3B8] hover:border-[#10B981]",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-6 w-6 text-[#10B981]" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Pilih Gambar Static QRIS (PNG/JPG/WebP)" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "file",
									accept: "image/png,image/jpeg,image/webp",
									onChange: (e) => void handleUploadStaticQris(e),
									className: "hidden"
								})
							]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between border-b border-[#1E293B] pb-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: dynamicProvider === "LOCAL_EMVCO" ? "Dynamic QRIS Lokal (EMVCo Tanpa Gateway)" : "Dynamic QRIS (Lokal EMVCo / Gateway Terenkripsi)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-[10px] text-[#34D399]",
							children: dynamicProvider === "LOCAL_EMVCO" ? "EMVCo CRC-16" : "AES-256-GCM"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => void handleSaveDynamic(e),
						className: "space-y-3 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: dynamicProvider === "LOCAL_EMVCO" ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Aktifkan Dynamic QRIS (#qris <nominal>)" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: dynamicEnabled,
										onChange: (e) => setDynamicEnabled(e.target.checked),
										className: "accent-[#10B981]"
									})]
								}), dynamicProvider !== "LOCAL_EMVCO" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mode Sandbox" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: sandboxMode,
										onChange: (e) => setSandboxMode(e.target.checked),
										className: "accent-[#10B981]"
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[#94A3B8]",
									children: "Mode / Provider QRIS"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: dynamicProvider,
									onChange: (e) => setDynamicProvider(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "NONE",
											children: "NONE (Nonaktif)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "LOCAL_EMVCO",
											children: "LOCAL_EMVCO (Lokal Tanpa Gateway — Konfirmasi Manual)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "MIDTRANS",
											children: "MIDTRANS Core API"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "XENDIT",
											children: "XENDIT QR Codes API"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "CUSTOM",
											children: "CUSTOM HTTPS Gateway"
										})
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[#94A3B8]",
									children: "Kedaluwarsa (Menit)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 1,
									max: 1440,
									value: expiryMinutes,
									onChange: (e) => setExpiryMinutes(Number(e.target.value) || 15),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
								})] })]
							}),
							dynamicProvider === "LOCAL_EMVCO" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "font-semibold text-[#F1F5F9]",
											children: "Payload EMVCo Static QRIS Merchant"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[10px] text-[#34D399]",
											children: settings?.staticQrisMerchantName ? `Merchant: ${settings.staticQrisMerchantName}` : settings?.staticQrisPayloadConfigured ? "EMVCo Valid" : "Belum diisi"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 3,
										value: emvcoPayload,
										onChange: (e) => setEmvcoPayload(e.target.value),
										placeholder: "Tempel string EMVCo QRIS merchant (diawali 000201... dan diakhiri checksum 6304XXXX)",
										className: "w-full rounded border border-[#1E293B] bg-[#0E1523] p-2.5 font-mono text-[11px] text-[#F1F5F9]"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: merchantName,
										onChange: (e) => setMerchantName(e.target.value),
										placeholder: "Nama Merchant tampilan (opsional, otomatis membaca tag 59 jika kosong)",
										className: "w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-[#F1F5F9]"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-2 rounded border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3 py-2 text-[11px] text-[#FBBF24]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "mt-0.5 h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
											"Mode Lokal mengubah tag EMVCo ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
												className: "font-mono",
												children: "010211→010212"
											}),
											", menyisipkan tag nominal (",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
												className: "font-mono",
												children: "54"
											}),
											"), dan menghitung ulang CRC-16 tanpa gateway. Sebagian bank/acquirer membatasi QR dinamis lokal hanya lewat API resmi, dan mutasi tetap harus Anda cek & konfirmasi manual (tidak pernah lunas otomatis dari chat/gambar)."
										] })]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: merchantId,
										onChange: (e) => setMerchantId(e.target.value),
										placeholder: "Merchant ID (opsional)",
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: merchantName,
										onChange: (e) => setMerchantName(e.target.value),
										placeholder: "Nama Merchant",
										className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
									})]
								}),
								dynamicProvider === "CUSTOM" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "url",
									value: customEndpointUrl,
									onChange: (e) => setCustomEndpointUrl(e.target.value),
									placeholder: "https://gateway-anda.example/v1/qris (anti-SSRF enforced)",
									className: "w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-[11px]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[#94A3B8]",
												children: [
													"Server Key:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono text-[#34D399]",
														children: settings?.dynamicServerKeyConfigured ? settings.dynamicServerKeyMasked : "Belum diisi"
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[#94A3B8]",
												children: [
													"Webhook Secret:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono text-[#34D399]",
														children: settings?.dynamicWebhookSecretConfigured ? settings.dynamicWebhookSecretMasked : "Belum diisi"
													})
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "password",
											value: serverKeyInput,
											onChange: (e) => setServerKeyInput(e.target.value),
											placeholder: "Masukkan Server Key baru (kosongkan jika tidak diubah)",
											className: "w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "password",
											value: webhookSecretInput,
											onChange: (e) => setWebhookSecretInput(e.target.value),
											placeholder: "Masukkan Webhook Secret / Callback Token (wajib untuk verifikasi webhook)",
											className: "w-full rounded border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-[#F1F5F9]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-[#94A3B8]",
											children: "Webhook Endpoint: POST /api/bot/payments/webhook"
										})
									]
								})
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: busy,
									className: "flex-1 rounded-lg bg-[#10B981] px-4 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
									children: "Simpan Dynamic QRIS"
								}), dynamicProvider !== "LOCAL_EMVCO" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: busy,
									onClick: () => setPendingConfirm({ type: "clear_secrets" }),
									className: "rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3 py-2 font-semibold text-[#FB7185]",
									children: "Hapus Key/Secret"
								})]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "font-display text-base font-bold text-[#F1F5F9]",
							children: [
								"Uji Generate Dynamic QRIS & Riwayat (",
								txs.length,
								")"
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => void handleCreateDynamicQris(e),
							className: "grid grid-cols-12 gap-2 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 1e3,
									required: true,
									value: testAmount,
									onChange: (e) => setTestAmount(e.target.value),
									placeholder: "Nominal",
									className: "col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: testOrderCode,
									onChange: (e) => setTestOrderCode(e.target.value),
									placeholder: "Kode Order (opsional)",
									className: "col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-[#F1F5F9]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: testCustomerName,
									onChange: (e) => setTestCustomerName(e.target.value),
									placeholder: "Pelanggan",
									className: "col-span-4 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: busy,
									className: "col-span-12 rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 font-semibold text-[#F1F5F9] hover:bg-[#10B981]/25",
									children: dynamicProvider === "LOCAL_EMVCO" ? "Generate Dynamic QRIS Lokal (EMVCo)" : "Generate Dynamic QRIS Real Gateway"
								})
							]
						}),
						generatedTx && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-4 rounded-lg border border-[#34D399]/45 bg-[#070B12] p-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: generatedTx.qrDataUrl,
								alt: "Dynamic QRIS",
								className: "h-32 w-32 rounded bg-white p-1.5 object-contain"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-mono font-bold text-[#34D399]",
										children: [
											generatedTx.transaction.referenceId,
											" (",
											generatedTx.transaction.provider,
											")"
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-mono text-[#F1F5F9]",
										children: [
											"Rp ",
											generatedTx.transaction.amount.toLocaleString("id-ID"),
											" · ",
											generatedTx.transaction.status
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] text-[#94A3B8]",
										children: ["Kedaluwarsa: ", formatIndonesianDateTime(generatedTx.transaction.expiresAtMs)]
									}),
									generatedTx.transaction.provider === "LOCAL_EMVCO" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-[#FBBF24]",
										children: "Status tetap PENDING sampai Anda mengonfirmasi mutasi masuk secara manual."
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "max-h-64 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12] text-xs",
							children: txs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "p-4 text-[#94A3B8]",
								children: "Belum ada transaksi Dynamic QRIS."
							}) : txs.slice(0, 20).map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 p-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[#22D3EE]",
										children: t.referenceId
									}),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[#94A3B8]",
										children: [
											"(",
											t.provider,
											")"
										]
									}),
									t.orderCode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "ml-2 font-mono text-[10px] text-[#F1F5F9]",
										children: ["Order: ", t.orderCode]
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 text-right font-mono tabular-nums",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[#F1F5F9]",
											children: ["Rp ", t.amount.toLocaleString("id-ID")]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded px-1.5 py-0.5 text-[10px] ${t.status === "PAID" ? "bg-[#34D399]/15 text-[#34D399]" : t.status === "FAILED" ? "bg-[#FB7185]/15 text-[#FB7185]" : "bg-[#FBBF24]/15 text-[#FBBF24]"}`,
											children: t.status
										}),
										t.status === "PENDING" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: busy,
											onClick: () => setPendingConfirm({
												type: "confirm_tx",
												txId: t.id,
												status: "PAID",
												label: `${t.referenceId} · Rp ${t.amount.toLocaleString("id-ID")}`
											}),
											className: "rounded border border-[#34D399]/45 bg-[#34D399]/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#34D399] hover:bg-[#34D399]/20",
											children: "Konfirmasi Lunas"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: busy,
											onClick: () => setPendingConfirm({
												type: "confirm_tx",
												txId: t.id,
												status: "FAILED",
												label: `${t.referenceId} · Rp ${t.amount.toLocaleString("id-ID")}`
											}),
											className: "rounded border border-[#FB7185]/45 bg-[#FB7185]/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#FB7185] hover:bg-[#FB7185]/20",
											children: "Gagal"
										})] })
									]
								})]
							}, t.id))
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.type === "remove_qris" ? "Hapus Gambar Static QRIS?" : pendingConfirm?.type === "clear_secrets" ? "Hapus Key & Webhook Secret Gateway?" : pendingConfirm?.status === "PAID" ? "Konfirmasi Pembayaran Lunas?" : "Tandai Transaksi Gagal?",
				description: pendingConfirm?.type === "remove_qris" ? "Gambar Static QRIS merchant akan dihapus dan perintah #qris tidak lagi mengirimkan gambar tersebut." : pendingConfirm?.type === "clear_secrets" ? "Server Key dan Webhook Secret terenkripsi akan dihapus serta Dynamic QRIS dinonaktifkan." : pendingConfirm?.status === "PAID" ? `Pastikan dana untuk ${pendingConfirm?.label} benar-benar sudah masuk di mutasi rekening/merchant Anda sebelum mengonfirmasi lunas.` : `Transaksi ${pendingConfirm?.label ?? ""} akan ditandai sebagai GAGAL.`,
				confirmLabel: pendingConfirm?.type === "confirm_tx" ? pendingConfirm.status === "PAID" ? "Ya, Sudah Masuk & Lunas" : "Ya, Tandai Gagal" : "Ya, Hapus",
				busy,
				onCancel: () => setPendingConfirm(null),
				onConfirm: () => {
					const action = pendingConfirm;
					(async () => {
						if (action?.type === "remove_qris") await handleRemoveStaticQris();
						else if (action?.type === "clear_secrets") await handleClearSecrets();
						else if (action?.type === "confirm_tx") await handleConfirmTransaction(action.txId, action.status);
						setPendingConfirm(null);
					})();
				}
			})
		]
	});
};
export { PaymentSettingsView };
