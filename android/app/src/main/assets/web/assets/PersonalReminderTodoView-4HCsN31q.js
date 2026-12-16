import { a as __toESM } from "./rolldown-runtime-8HltpAfk.js";
import { a as require_react, i as require_jsx_runtime } from "./vendor-motion-DQ3TymTv.js";
import { B as RotateCw, Mt as controlApiClient, N as Smartphone, T as X, Tt as AlarmClock, V as RotateCcw, r as formatIndonesianDateTimeWithZone, w as ConfirmActionModal, xt as Bell } from "./index-BvwiD-yy.js";
import { t as CircleCheck } from "./circle-check-DehCIkCy.js";
import { t as createLucideIcon } from "./createLucideIcon-DrA2RNog.js";
import { t as Clock } from "./clock-BXB6yWLD.js";
import { t as LoaderCircle } from "./loader-circle-B0bIcIkw.js";
import { t as Pencil } from "./pencil-D-8qJrQW.js";
import { t as Plus } from "./plus-BiFWh9lB.js";
import { t as Save } from "./save-BY9ju9r2.js";
import { t as Square } from "./square-B_8YkbVX.js";
import { t as Trash2 } from "./trash-2-BnNXq6vV.js";
import { t as CircleX } from "./circle-x-BHUmLzlW.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ListTodo = createLucideIcon("list-todo", [
	["path", {
		d: "M13 5h8",
		key: "a7qcls"
	}],
	["path", {
		d: "M13 12h8",
		key: "h98zly"
	}],
	["path", {
		d: "M13 19h8",
		key: "c3s6r1"
	}],
	["path", {
		d: "m3 17 2 2 4-4",
		key: "1jhpwq"
	}],
	["rect", {
		x: "3",
		y: "4",
		width: "6",
		height: "6",
		rx: "1",
		key: "cif1o7"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SquareCheckBig = createLucideIcon("square-check-big", [["path", {
	d: "M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344",
	key: "2acyp4"
}], ["path", {
	d: "m9 11 3 3L22 4",
	key: "1pflzl"
}]]);
// src/components/PersonalReminderTodoView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function todayYmdInJakarta() {
	try {
		const parts = new Intl.DateTimeFormat("en-CA", {
			timeZone: "Asia/Jakarta",
			year: "numeric",
			month: "2-digit",
			day: "2-digit"
		}).formatToParts(/* @__PURE__ */ new Date());
		const map = new Map(parts.map((p) => [p.type, p.value]));
		return `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
	} catch {
		return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
	}
}
var PersonalReminderTodoView = ({ language, isMock, botId = "default", contacts = [], reliabilityAdapter }) => {
	const [snapshot, setSnapshot] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(() => !isMock);
	const [mutating, setMutating] = (0, import_react.useState)(false);
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const [noticeMsg, setNoticeMsg] = (0, import_react.useState)(null);
	const [pendingConfirm, setPendingConfirm] = (0, import_react.useState)(null);
	const [ownerJidInput, setOwnerJidInput] = (0, import_react.useState)("");
	const [defaultChannel, setDefaultChannel] = (0, import_react.useState)("BOTH");
	const [timeZoneInput, setTimeZoneInput] = (0, import_react.useState)("Asia/Jakarta");
	const [editingReminderId, setEditingReminderId] = (0, import_react.useState)(null);
	const [remTitle, setRemTitle] = (0, import_react.useState)("");
	const [remMessage, setRemMessage] = (0, import_react.useState)("");
	const [remDateYmd, setRemDateYmd] = (0, import_react.useState)(() => todayYmdInJakarta());
	const [remTimeHhMm, setRemTimeHhMm] = (0, import_react.useState)("09:00");
	const [remRepeat, setRemRepeat] = (0, import_react.useState)("ONCE");
	const [remChannel, setRemChannel] = (0, import_react.useState)("BOTH");
	const [remTargetJid, setRemTargetJid] = (0, import_react.useState)("");
	const [remSnoozeDefault, setRemSnoozeDefault] = (0, import_react.useState)(10);
	const [reminderFilter, setReminderFilter] = (0, import_react.useState)("ALL");
	const [editingTodoId, setEditingTodoId] = (0, import_react.useState)(null);
	const [todoTitle, setTodoTitle] = (0, import_react.useState)("");
	const [todoNotes, setTodoNotes] = (0, import_react.useState)("");
	const [todoPriority, setTodoPriority] = (0, import_react.useState)("NORMAL");
	const [todoDueDate, setTodoDueDate] = (0, import_react.useState)("");
	const [todoDueTime, setTodoDueTime] = (0, import_react.useState)("");
	const [todoFilter, setTodoFilter] = (0, import_react.useState)("ALL");
	const syncNativeAlarms = (0, import_react.useCallback)((snap) => {
		if (!reliabilityAdapter) return;
		if (!reliabilityAdapter.getStatus().isNativeAndroid) return;
		const nowMs = Date.now();
		for (const rem of snap.reminders) {
			const alarmId = `personal_rem_${rem.id}`;
			if (rem.status !== "COMPLETED" && (rem.channel === "ANDROID_LOCAL" || rem.channel === "BOTH") && rem.nextTriggerAtMs > nowMs - 6e4) reliabilityAdapter.scheduleStudentAlarm({
				alarmId,
				title: `CUYARA Reminder: ${rem.title}`,
				body: rem.message || rem.title,
				triggerAtMs: Math.max(nowMs + 1500, rem.nextTriggerAtMs),
				category: "SCHEDULE",
				accountId: botId || "default"
			});
			else reliabilityAdapter.cancelStudentAlarm(alarmId);
		}
	}, [botId, reliabilityAdapter]);
	const applySnapshot = (0, import_react.useCallback)((next) => {
		setSnapshot(next);
		setOwnerJidInput(next.ownerNotificationJid || "");
		setDefaultChannel(next.defaultChannel || "BOTH");
		setTimeZoneInput(next.timeZone || "Asia/Jakarta");
		syncNativeAlarms(next);
	}, [syncNativeAlarms]);
	const loadData = (0, import_react.useCallback)(async () => {
		if (isMock) {
			setLoading(false);
			return;
		}
		setLoading(true);
		setErrorMsg(null);
		try {
			const snap = await controlApiClient.getPersonalReminders();
			applySnapshot(snap);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data Personal Reminder & To-Do.");
		} finally {
			setLoading(false);
		}
	}, [applySnapshot, isMock]);
	(0, import_react.useEffect)(() => {
		loadData();
	}, [loadData, botId]);
	const handleSaveSettings = async (e) => {
		e.preventDefault();
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const next = await controlApiClient.updatePersonalReminderSettings({
				ownerNotificationJid: ownerJidInput.trim(),
				defaultChannel,
				timeZone: timeZoneInput
			});
			applySnapshot(next);
			setNoticeMsg("Pengaturan notifikasi Personal Reminder berhasil disimpan.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
		} finally {
			setMutating(false);
		}
	};
	const resetReminderForm = () => {
		setEditingReminderId(null);
		setRemTitle("");
		setRemMessage("");
		setRemDateYmd(todayYmdInJakarta());
		setRemTimeHhMm("09:00");
		setRemRepeat("ONCE");
		setRemChannel(snapshot?.defaultChannel ?? "BOTH");
		setRemTargetJid("");
		setRemSnoozeDefault(10);
	};
	const startEditReminder = (rem) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setEditingReminderId(rem.id);
		setRemTitle(rem.title);
		setRemMessage(rem.message);
		setRemDateYmd(rem.scheduleDateYmd);
		setRemTimeHhMm(rem.scheduleTimeHhMm);
		setRemRepeat(rem.repeat);
		setRemChannel(rem.channel);
		setRemTargetJid(rem.targetJid);
		setRemSnoozeDefault(rem.snoozeMinutesDefault || 10);
	};
	const handleSaveReminder = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!remTitle.trim()) {
			setErrorMsg("Judul pengingat wajib diisi.");
			return;
		}
		setMutating(true);
		try {
			const res = await controlApiClient.upsertPersonalReminder({
				id: editingReminderId ?? void 0,
				title: remTitle.trim(),
				message: remMessage.trim(),
				scheduleDateYmd: remDateYmd,
				scheduleTimeHhMm: remTimeHhMm,
				repeat: remRepeat,
				timeZone: timeZoneInput || "Asia/Jakarta",
				channel: remChannel,
				targetJid: remTargetJid.trim(),
				snoozeMinutesDefault: remSnoozeDefault
			});
			applySnapshot(res.snapshot);
			setNoticeMsg(editingReminderId ? `Pengingat "${res.item.title}" diperbarui.` : `Pengingat "${res.item.title}" dijadwalkan.`);
			resetReminderForm();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleSnoozeReminder = async (rem, minutes) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.snoozePersonalReminder(rem.id, minutes);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" ditunda ${minutes} menit.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menunda pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleCompleteReminder = async (rem) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.completePersonalReminder(rem.id);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" ditandai selesai.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyelesaikan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const handleReactivateReminder = async (rem) => {
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			const res = await controlApiClient.reactivatePersonalReminder(rem.id);
			applySnapshot(res.snapshot);
			setNoticeMsg(`Pengingat "${rem.title}" diaktifkan kembali.`);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mengaktifkan pengingat.");
		} finally {
			setMutating(false);
		}
	};
	const resetTodoForm = () => {
		setEditingTodoId(null);
		setTodoTitle("");
		setTodoNotes("");
		setTodoPriority("NORMAL");
		setTodoDueDate("");
		setTodoDueTime("");
	};
	const startEditTodo = (todo) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		setEditingTodoId(todo.id);
		setTodoTitle(todo.title);
		setTodoNotes(todo.notes);
		setTodoPriority(todo.priority);
		setTodoDueDate(todo.dueDateYmd);
		setTodoDueTime(todo.dueTimeHhMm);
	};
	const handleSaveTodo = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setNoticeMsg(null);
		if (!todoTitle.trim()) {
			setErrorMsg("Judul tugas to-do wajib diisi.");
			return;
		}
		setMutating(true);
		try {
			const res = await controlApiClient.upsertPersonalTodo({
				id: editingTodoId ?? void 0,
				title: todoTitle.trim(),
				notes: todoNotes.trim(),
				priority: todoPriority,
				dueDateYmd: todoDueDate,
				dueTimeHhMm: todoDueTime
			});
			applySnapshot(res.snapshot);
			setNoticeMsg(editingTodoId ? `To-Do "${res.item.title}" diperbarui.` : `To-Do "${res.item.title}" ditambahkan.`);
			resetTodoForm();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan to-do.");
		} finally {
			setMutating(false);
		}
	};
	const handleToggleTodo = async (todo) => {
		setMutating(true);
		setErrorMsg(null);
		try {
			const res = await controlApiClient.togglePersonalTodo(todo.id);
			applySnapshot(res.snapshot);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui status to-do.");
		} finally {
			setMutating(false);
		}
	};
	const executeConfirmedAction = async () => {
		if (!pendingConfirm) return;
		const act = pendingConfirm;
		setPendingConfirm(null);
		setMutating(true);
		setErrorMsg(null);
		setNoticeMsg(null);
		try {
			if (act.kind === "deleteReminder") {
				const res = await controlApiClient.deletePersonalReminder(act.id);
				reliabilityAdapter?.cancelStudentAlarm(`personal_rem_${act.id}`);
				applySnapshot(res.snapshot);
				setNoticeMsg(`Pengingat "${act.label}" dihapus.`);
			} else if (act.kind === "deleteTodo") {
				const res = await controlApiClient.deletePersonalTodo(act.id);
				applySnapshot(res.snapshot);
				setNoticeMsg(`To-Do "${act.label}" dihapus.`);
			} else if (act.kind === "clearCompletedTodos") {
				const res = await controlApiClient.clearCompletedPersonalTodos();
				applySnapshot(res.snapshot);
				setNoticeMsg(`${res.cleared} to-do selesai dibersihkan.`);
			} else if (act.kind === "clearLogs") {
				const next = await controlApiClient.clearPersonalReminderLogs();
				applySnapshot(next);
				setNoticeMsg("Log pengiriman pengingat dibersihkan.");
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal memproses tindakan.");
		} finally {
			setMutating(false);
		}
	};
	const filteredReminders = (0, import_react.useMemo)(() => {
		const list = snapshot?.reminders ?? [];
		if (reminderFilter === "ACTIVE") return list.filter((r) => r.status !== "COMPLETED");
		if (reminderFilter === "COMPLETED") return list.filter((r) => r.status === "COMPLETED");
		return list;
	}, [snapshot?.reminders, reminderFilter]);
	const filteredTodos = (0, import_react.useMemo)(() => {
		const list = snapshot?.todos ?? [];
		if (todoFilter === "OPEN") return list.filter((t) => !t.completed);
		if (todoFilter === "DONE") return list.filter((t) => t.completed);
		return list;
	}, [snapshot?.todos, todoFilter]);
	const activeRemindersCount = (snapshot?.reminders ?? []).filter((r) => r.status !== "COMPLETED").length;
	const openTodosCount = (snapshot?.todos ?? []).filter((t) => !t.completed).length;
	const doneTodosCount = (snapshot?.todos ?? []).filter((t) => t.completed).length;
	if (isMock) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 space-y-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "font-display text-lg font-bold text-[#F1F5F9]",
			children: "Reminder & To-Do Pribadi"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-sm text-[#94A3B8]",
			children: language === "id" ? "Jalankan runtime Node.js lokal agar pengingat #ingat dan daftar #todo tersimpan persisten dan dapat mengirim notifikasi WhatsApp/Android." : "Start the local Node.js runtime to persist personal reminders (#ingat) and to-dos (#todo) with WhatsApp/Android notifications."
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E293B] pb-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AlarmClock, { className: "h-4 w-4 text-[#10B981]" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-display text-lg font-bold text-[#F1F5F9]",
										children: language === "id" ? "Personal Reminder & To-Do" : "Personal Reminder & To-Do"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "rounded border border-[#34D399]/40 bg-[#34D399]/10 px-2 py-0.5 font-mono text-[10px] text-[#34D399]",
										children: "100% Lokal · Tanpa Gemini Key"
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#94A3B8]",
								children: language === "id" ? "Kelola pengingat pribadi (#ingat) dengan snooze & pengulangan serta daftar tugas (#todo) yang tersimpan persisten dan anti notifikasi ganda." : "Manage personal reminders (#ingat) with snooze & recurrence plus persistent personal tasks (#todo) with duplicate prevention."
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-center gap-2 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: loading || mutating,
								onClick: () => void loadData(),
								className: "inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-50",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: language === "id" ? "Muat Ulang" : "Reload" })]
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#94A3B8]",
									children: "Pengingat Aktif"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 font-display text-xl font-bold text-[#F1F5F9]",
									children: activeRemindersCount
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#94A3B8]",
									children: "To-Do Terbuka"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 font-display text-xl font-bold text-[#22D3EE]",
									children: openTodosCount
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#94A3B8]",
									children: "To-Do Selesai"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 font-display text-xl font-bold text-[#34D399]",
									children: doneTodosCount
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#94A3B8]",
									children: "Zona Waktu Default"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 font-mono text-sm font-semibold text-[#F1F5F9]",
									children: snapshot?.timeZone || "Asia/Jakarta"
								})]
							})
						]
					}),
					(errorMsg || noticeMsg) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${errorMsg ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]" : "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"}`,
						children: [errorMsg ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "h-4 w-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "break-words",
							children: errorMsg || noticeMsg
						})]
					}),
					loading && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3.5 py-2.5 text-xs text-[#94A3B8]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Memuat Reminder & To-Do..." })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => void handleSaveSettings(e),
						className: "grid gap-3 rounded-lg border border-[#1E293B] bg-[#070B12] p-4 md:grid-cols-12",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] text-[#94A3B8]",
										children: "Nomor Owner Notifikasi WhatsApp (Opsional)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: ownerJidInput,
										onChange: (e) => setOwnerJidInput(e.target.value),
										placeholder: "Kosong = gunakan nomor pemilik bot terhubung (atau isi 628xxx)",
										className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-xs text-[#F1F5F9]"
									}),
									contacts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: "",
										onChange: (e) => {
											if (e.target.value) setOwnerJidInput(e.target.value);
										},
										className: "mt-1.5 w-full rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#94A3B8]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "",
											children: "-- Pilih cepat dari kontak tersinkron --"
										}), contacts.slice(0, 50).map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
											value: c.phoneNumber,
											children: [
												c.name,
												" (",
												c.phoneNumber,
												")"
											]
										}, c.phoneNumber))]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] text-[#94A3B8]",
									children: "Kanal Notifikasi Default"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: defaultChannel,
									onChange: (e) => setDefaultChannel(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 text-xs text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "BOTH",
											children: "WhatsApp Owner + Notifikasi Android"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "WHATSAPP_OWNER",
											children: "WhatsApp Owner Saja"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "ANDROID_LOCAL",
											children: "Notifikasi Android Lokal Saja"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] text-[#94A3B8]",
									children: "Zona Waktu"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: timeZoneInput,
									onChange: (e) => setTimeZoneInput(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-2 font-mono text-xs text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "Asia/Jakarta",
											children: "Asia/Jakarta (WIB)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "Asia/Makassar",
											children: "Asia/Makassar (WITA)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "Asia/Jayapura",
											children: "Asia/Jayapura (WIT)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "UTC",
											children: "UTC"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "md:col-span-2 flex items-end",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									disabled: mutating,
									className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]/60 disabled:opacity-50",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "h-3.5 w-3.5 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Simpan" })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#1E293B]/70 pt-2.5 text-[11px] text-[#94A3B8]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Perintah WhatsApp:" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "rounded bg-[#0E1523] px-1.5 py-0.5 font-mono text-[#22D3EE]",
										children: "#ingat 15:00 bayar listrik"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "rounded bg-[#0E1523] px-1.5 py-0.5 font-mono text-[#22D3EE]",
										children: "#ingat daily 07:00 minum air"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "rounded bg-[#0E1523] px-1.5 py-0.5 font-mono text-[#22D3EE]",
										children: "#ingat snooze 1 15"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "rounded bg-[#0E1523] px-1.5 py-0.5 font-mono text-[#22D3EE]",
										children: "#todo tambah beli kebutuhan rumah"
									})
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-5 lg:col-span-7",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-display text-sm font-bold text-[#F1F5F9]",
									children: editingReminderId ? "Edit Pengingat" : "Tambah Pengingat Pribadi"
								})]
							}), editingReminderId && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: resetReminderForm,
								className: "inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Batal Edit" })]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => void handleSaveReminder(e),
							className: "grid gap-3 sm:grid-cols-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs text-[#94A3B8]",
										children: "Judul Pengingat"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										required: true,
										value: remTitle,
										onChange: (e) => setRemTitle(e.target.value),
										placeholder: "Contoh: Bayar listrik bulanan",
										className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs text-[#94A3B8]",
										children: "Isi Pesan Tambahan (Opsional)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: remMessage,
										onChange: (e) => setRemMessage(e.target.value),
										placeholder: "Detail atau nominal pengingat...",
										className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Tanggal"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "date",
									value: remDateYmd,
									onChange: (e) => setRemDateYmd(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Jam (WIB)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "time",
									value: remTimeHhMm,
									onChange: (e) => setRemTimeHhMm(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Pengulangan"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: remRepeat,
									onChange: (e) => setRemRepeat(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "ONCE",
											children: "Sekali (ONCE)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "DAILY",
											children: "Harian (DAILY)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "WEEKLY",
											children: "Mingguan (WEEKLY)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "MONTHLY",
											children: "Bulanan (MONTHLY)"
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Kanal Pengingat"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: remChannel,
									onChange: (e) => setRemChannel(e.target.value),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "BOTH",
											children: "WhatsApp + Android Alarm"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "WHATSAPP_OWNER",
											children: "WhatsApp Owner Saja"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "ANDROID_LOCAL",
											children: "Android Notifikasi Saja"
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Snooze Default (Menit)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 1,
									max: 1440,
									value: remSnoozeDefault,
									onChange: (e) => setRemSnoozeDefault(Math.max(1, Number(e.target.value) || 10)),
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Override Nomor WA (Opsional)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: remTargetJid,
									onChange: (e) => setRemTargetJid(e.target.value),
									placeholder: "Kosong = nomor owner",
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "sm:col-span-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										disabled: mutating,
										className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
										children: [editingReminderId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingReminderId ? "Simpan Perubahan Pengingat" : "Jadwalkan Pengingat" })]
									})
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-display text-sm font-bold text-[#F1F5F9]",
								children: [
									"Daftar Pengingat (",
									filteredReminders.length,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#070B12] p-1 text-[11px]",
								children: [
									"ALL",
									"ACTIVE",
									"COMPLETED"
								].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setReminderFilter(f),
									className: `rounded px-2 py-0.5 font-mono font-semibold ${reminderFilter === f ? "bg-[#10B981] text-[#052E16]" : "text-[#94A3B8] hover:text-[#F1F5F9]"}`,
									children: f === "ALL" ? "Semua" : f === "ACTIVE" ? "Aktif" : "Selesai"
								}, f))
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
							children: filteredReminders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "p-4 text-xs text-[#94A3B8]",
								children: [
									"Belum ada pengingat pada filter ini. Tambahkan di atas atau ketik",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "font-mono text-[#22D3EE]",
										children: "#ingat 15:00 bayar listrik"
									}),
									" di WhatsApp."
								]
							}) : filteredReminders.map((rem) => {
								const isCompleted = rem.status === "COMPLETED";
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `p-3.5 space-y-2 ${editingReminderId === rem.id ? "bg-[#10B981]/10" : ""}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0 space-y-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-1.5",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: `rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${rem.status === "ACTIVE" ? "bg-[#34D399]/15 text-[#34D399]" : rem.status === "SNOOZED" ? "bg-[#FBBF24]/15 text-[#FBBF24]" : "bg-[#1E293B] text-[#94A3B8]"}`,
															children: rem.status
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "rounded border border-[#1E293B] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]",
															children: rem.repeat
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1 rounded border border-[#1E293B] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "h-2.5 w-2.5" }), rem.channel]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
															className: `text-xs font-bold ${isCompleted ? "line-through text-[#94A3B8]" : "text-[#F1F5F9]"}`,
															children: rem.title
														})
													]
												}),
												rem.message && rem.message !== rem.title && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-[#94A3B8] break-words",
													children: rem.message
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#94A3B8]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 text-[#F1F5F9]",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "h-3 w-3 text-[#10B981]" }),
															rem.scheduleDateYmd,
															" ",
															rem.scheduleTimeHhMm,
															" (",
															rem.timeZone,
															")"
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														"· Terpicu ",
														rem.triggerCount,
														"x"
													] })]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1 shrink-0",
											children: [
												!isCompleted && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [[
													5,
													10,
													30
												].map((mins) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleSnoozeReminder(rem, mins),
													title: `Snooze +${mins} menit`,
													className: "rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[10px] text-[#FBBF24] hover:border-[#FBBF24]/60 disabled:opacity-50",
													children: [
														"+",
														mins,
														"m"
													]
												}, mins)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleCompleteReminder(rem),
													className: "rounded border border-[#34D399]/45 bg-[#34D399]/10 px-2 py-1 text-[10px] font-semibold text-[#34D399] hover:bg-[#34D399]/20 disabled:opacity-50",
													children: "Selesai"
												})] }),
												isCompleted && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: mutating,
													onClick: () => void handleReactivateReminder(rem),
													className: "inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[10px] text-[#F1F5F9] hover:border-[#10B981]/60",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Aktifkan" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: mutating,
													onClick: () => startEditReminder(rem),
													"aria-label": `Edit pengingat ${rem.title}`,
													className: "p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "h-3.5 w-3.5" })
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: mutating,
													onClick: () => setPendingConfirm({
														kind: "deleteReminder",
														id: rem.id,
														label: rem.title
													}),
													"aria-label": `Hapus pengingat ${rem.title}`,
													className: "p-1.5 text-[#FB7185] hover:text-[#FB7185]/80",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" })
												})
											]
										})]
									})
								}, rem.id);
							})
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-5 lg:col-span-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ListTodo, { className: "h-4 w-4 text-[#10B981]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-display text-sm font-bold text-[#F1F5F9]",
									children: editingTodoId ? "Edit To-Do Pribadi" : "Tambah To-Do Pribadi"
								})]
							}), editingTodoId && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: resetTodoForm,
								className: "inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Batal" })]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => void handleSaveTodo(e),
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Judul Tugas"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									required: true,
									value: todoTitle,
									onChange: (e) => setTodoTitle(e.target.value),
									placeholder: "Contoh: Beli kebutuhan rumah",
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs text-[#94A3B8]",
									children: "Catatan (Opsional)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
									rows: 2,
									value: todoNotes,
									onChange: (e) => setTodoNotes(e.target.value),
									placeholder: "Detail singkat atau daftar barang...",
									className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] text-[#94A3B8]",
											children: "Prioritas"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: todoPriority,
											onChange: (e) => setTodoPriority(e.target.value),
											className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 text-xs text-[#F1F5F9]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "LOW",
													children: "LOW"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "NORMAL",
													children: "NORMAL"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "HIGH",
													children: "HIGH"
												})
											]
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] text-[#94A3B8]",
											children: "Tenggat (Opsional)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											value: todoDueDate,
											onChange: (e) => setTodoDueDate(e.target.value),
											className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 font-mono text-[11px] text-[#F1F5F9]"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] text-[#94A3B8]",
											children: "Jam (Opsional)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "time",
											value: todoDueTime,
											onChange: (e) => setTodoDueTime(e.target.value),
											className: "mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 font-mono text-[11px] text-[#F1F5F9]"
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									disabled: mutating,
									className: "inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50",
									children: [editingTodoId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "h-3.5 w-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingTodoId ? "Simpan Perubahan To-Do" : "Tambah To-Do" })]
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-display text-sm font-bold text-[#F1F5F9]",
								children: [
									"Daftar To-Do (",
									filteredTodos.length,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [doneTodosCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: mutating,
									onClick: () => setPendingConfirm({ kind: "clearCompletedTodos" }),
									className: "text-[11px] text-[#FB7185] hover:underline",
									children: [
										"Hapus Selesai (",
										doneTodosCount,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#070B12] p-1 text-[11px]",
									children: [
										"ALL",
										"OPEN",
										"DONE"
									].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setTodoFilter(f),
										className: `rounded px-2 py-0.5 font-mono font-semibold ${todoFilter === f ? "bg-[#10B981] text-[#052E16]" : "text-[#94A3B8] hover:text-[#F1F5F9]"}`,
										children: f === "ALL" ? "Semua" : f === "OPEN" ? "Belum" : "Selesai"
									}, f))
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
							children: filteredTodos.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "p-4 text-xs text-[#94A3B8]",
								children: [
									"Belum ada tugas to-do. Tambahkan di atas atau kirim",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
										className: "font-mono text-[#22D3EE]",
										children: "#todo tambah beli kebutuhan rumah"
									}),
									"."
								]
							}) : filteredTodos.map((todo) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `flex items-start gap-2.5 p-3.5 ${editingTodoId === todo.id ? "bg-[#10B981]/10" : ""}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: mutating,
										onClick: () => void handleToggleTodo(todo),
										"aria-label": `Tandai ${todo.title}`,
										className: "mt-0.5 text-[#10B981] hover:text-[#22D3EE]",
										children: todo.completed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SquareCheckBig, { className: "h-4 w-4 text-[#34D399]" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "h-4 w-4" })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0 flex-1 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${todo.priority === "HIGH" ? "bg-[#FB7185]/15 text-[#FB7185]" : todo.priority === "NORMAL" ? "bg-[#FBBF24]/15 text-[#FBBF24]" : "bg-[#1E293B] text-[#94A3B8]"}`,
													children: todo.priority
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `text-xs font-semibold break-words ${todo.completed ? "line-through text-[#94A3B8]" : "text-[#F1F5F9]"}`,
													children: todo.title
												})]
											}),
											todo.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-[#94A3B8] break-words",
												children: todo.notes
											}),
											(todo.dueDateYmd || todo.dueTimeHhMm) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "font-mono text-[10px] text-[#94A3B8]",
												children: [
													"Target: ",
													todo.dueDateYmd || "-",
													" ",
													todo.dueTimeHhMm || ""
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: mutating,
											onClick: () => startEditTodo(todo),
											"aria-label": `Edit to-do ${todo.title}`,
											className: "p-1 text-[#94A3B8] hover:text-[#F1F5F9]",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "h-3.5 w-3.5" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: mutating,
											onClick: () => setPendingConfirm({
												kind: "deleteTodo",
												id: todo.id,
												label: todo.title
											}),
											"aria-label": `Hapus to-do ${todo.title}`,
											className: "p-1 text-[#FB7185] hover:text-[#FB7185]/80",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" })
										})]
									})
								]
							}, todo.id))
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-display text-sm font-bold text-[#F1F5F9]",
						children: [
							"Log Pengiriman Pengingat (",
							snapshot?.logs.length ?? 0,
							")"
						]
					}), (snapshot?.logs.length ?? 0) > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: mutating,
						onClick: () => setPendingConfirm({ kind: "clearLogs" }),
						className: "text-[11px] text-[#FB7185] hover:underline",
						children: "Bersihkan Log"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "max-h-60 overflow-y-auto divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]",
					children: (snapshot?.logs ?? []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "p-4 text-xs text-[#94A3B8]",
						children: "Belum ada riwayat pemicu pengingat."
					}) : snapshot.logs.slice(0, 40).map((log) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 text-xs space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${log.status === "DELIVERED" ? "bg-[#34D399]/15 text-[#34D399]" : log.status === "LOCAL_TRIGGERED" ? "bg-[#FBBF24]/15 text-[#FBBF24]" : "bg-[#FB7185]/15 text-[#FB7185]"}`,
										children: log.status
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[10px] text-[#22D3EE]",
										children: log.channel
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-semibold text-[#F1F5F9]",
										children: log.title
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-[10px] text-[#94A3B8]",
								children: formatIndonesianDateTimeWithZone(log.triggeredAtMs, { timeZone: snapshot?.timeZone || "Asia/Jakarta" })
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-[#94A3B8]",
							children: log.detail
						})]
					}, log.id))
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConfirmActionModal, {
				open: Boolean(pendingConfirm),
				title: pendingConfirm?.kind === "clearLogs" ? "Bersihkan Log Pengingat?" : pendingConfirm?.kind === "clearCompletedTodos" ? "Hapus Semua To-Do Selesai?" : pendingConfirm?.kind === "deleteTodo" ? "Hapus To-Do?" : "Hapus Pengingat?",
				description: pendingConfirm?.kind === "clearLogs" ? "Seluruh riwayat pengiriman pengingat akan dihapus permanen." : pendingConfirm?.kind === "clearCompletedTodos" ? "Seluruh tugas to-do yang sudah selesai akan dihapus permanen." : pendingConfirm && "label" in pendingConfirm ? `Konfirmasi penghapusan "${pendingConfirm.label}". Tindakan ini tidak dapat dibatalkan.` : "",
				confirmLabel: "Ya, Hapus",
				cancelLabel: "Batal",
				busy: mutating,
				onConfirm: () => void executeConfirmedAction(),
				onCancel: () => setPendingConfirm(null)
			})
		]
	});
};
export { PersonalReminderTodoView };
