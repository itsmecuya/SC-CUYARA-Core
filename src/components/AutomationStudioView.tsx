import React, { useCallback, useEffect, useState } from 'react';
import type {
  AutomationAction,
  AutomationCondition,
  AutomationSnapshot,
  AutomationTriggerType,
  AutomationWorkflow,
  BotLanguage,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { SmartResponderPanel } from './SmartResponderPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CheckCircle2,
  Copy,
  FlaskConical,
  Plus,
  ShieldAlert,
  Trash2,
  Workflow,
  XCircle,
} from 'lucide-react';

interface AutomationStudioViewProps {
  language: BotLanguage;
  isMock: boolean;
}

const TRIGGER_TYPES: AutomationTriggerType[] = [
  'INCOMING_MESSAGE',
  'PRIORITY_CONTACT',
  'STORY_DETECTED',
  'MEDIA_RECEIVED',
  'KEYWORD_MATCH',
  'MESSAGE_DELETED',
  'MESSAGE_EDITED',
  'GROUP_EVENT',
  'SCHEDULE_TICK',
  'OUTGOING_MESSAGE',
  'PLUGIN_EVENT',
];

const CONDITION_FIELDS: AutomationCondition['field'][] = [
  'keyword',
  'sender',
  'messageType',
  'isPriority',
  'groupJid',
  'timeWindow',
  'pluginActive',
];

const CONDITION_OPERATORS: AutomationCondition['operator'][] = [
  'contains',
  'equals',
  'matches',
  'inRange',
  'isTrue',
];

const ACTION_TYPES: AutomationAction['type'][] = [
  'SEND_MESSAGE',
  'FORWARD_MESSAGE',
  'CREATE_NOTIFICATION',
  'CALL_WEBHOOK',
  'DELAY',
  'DOWNLOAD_MEDIA',
  'SAVE_MEDIA',
  'RUN_PLUGIN',
  'RUN_AUTO_RESPONDER',
  'CREATE_FILE',
];

export const AutomationStudioView: React.FC<AutomationStudioViewProps> = ({ language, isMock }) => {
  const [snapshot, setSnapshot] = useState<AutomationSnapshot | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [trigger, setTrigger] = useState<AutomationTriggerType>('INCOMING_MESSAGE');
  const [conditions, setConditions] = useState<AutomationCondition[]>([
    { field: 'keyword', operator: 'contains', value: 'urgent' },
  ]);
  const [actions, setActions] = useState<AutomationAction[]>([
    {
      type: 'CREATE_NOTIFICATION',
      template: 'Workflow dipicu oleh {pengirim}: {pesan}',
    },
  ]);

  const [sampleSender, setSampleSender] = useState('6281234567890');
  const [sampleName, setSampleName] = useState('Kontak Uji');
  const [sampleText, setSampleText] = useState('Halo, ini pesan urgent untuk cek workflow');
  const [samplePriority, setSamplePriority] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<{
    workflowName: string;
    matched: boolean;
    actionPreviews: string[];
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingDeleteWf, setPendingDeleteWf] = useState<{ id: string; name: string } | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (isMock) return;
    try {
      setSnapshot(await controlApiClient.getWorkflowsSnapshot());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat Automation Studio.');
    }
  }, [isMock]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setDescription('');
    setEnabled(true);
    setTrigger('INCOMING_MESSAGE');
    setConditions([{ field: 'keyword', operator: 'contains', value: 'urgent' }]);
    setActions([{ type: 'CREATE_NOTIFICATION', template: 'Pesan dari {pengirim}: {pesan}' }]);
  };

  const applyPreset = (preset: 'priority-forward' | 'keyword-reply' | 'story-alert') => {
    setEditingId(undefined);
    if (preset === 'priority-forward') {
      setName('Prioritas -> Teruskan Otomatis');
      setDescription('Teruskan pesan prioritas berisi kata penting ke owner.');
      setTrigger('PRIORITY_CONTACT');
      setConditions([{ field: 'isPriority', operator: 'isTrue', value: 'true' }]);
      setActions([{ type: 'FORWARD_MESSAGE', template: 'Prioritas {pengirim} ({jam}): {pesan}' }]);
    } else if (preset === 'keyword-reply') {
      setName('Balas Otomatis Kata Kunci Harga');
      setDescription('Balas chat masuk yang mengandung kata harga.');
      setTrigger('INCOMING_MESSAGE');
      setConditions([{ field: 'keyword', operator: 'contains', value: 'harga' }]);
      setActions([
        { type: 'SEND_MESSAGE', template: 'Halo {pengirim}, daftar layanan tersedia jam {jam}.' },
      ]);
    } else {
      setName('Story Terdeteksi -> Notifikasi');
      setDescription('Catat notifikasi saat kontak mengunggah status baru.');
      setTrigger('STORY_DETECTED');
      setConditions([]);
      setActions([{ type: 'CREATE_NOTIFICATION', template: 'Story baru dari {pengirim}: {pesan}' }]);
    }
  };

  const loadIntoEditor = (wf: AutomationWorkflow) => {
    setEditingId(wf.id);
    setName(wf.name);
    setDescription(wf.description);
    setEnabled(wf.enabled);
    setTrigger(wf.trigger);
    setConditions(wf.conditions.map((c) => ({ ...c })));
    setActions(wf.actions.map((a) => ({ ...a })));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.saveWorkflow({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        enabled,
        trigger,
        conditions,
        actions,
      });
      setSnapshot(next);
      setNoticeMsg(`Workflow "${name.trim()}" tersimpan.`);
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (wf: AutomationWorkflow) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.saveWorkflow({
        id: wf.id,
        name: wf.name,
        description: wf.description,
        enabled: !wf.enabled,
        trigger: wf.trigger,
        conditions: wf.conditions,
        actions: wf.actions,
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusy(true);
    try {
      setSnapshot(await controlApiClient.duplicateWorkflow(id));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      setSnapshot(await controlApiClient.deleteWorkflow(id));
      if (editingId === id) resetForm();
    } finally {
      setBusy(false);
    }
  };

  const handleDryRun = async (wf: AutomationWorkflow) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.testWorkflowDryRun(wf.id, {
        senderDigits: sampleSender,
        senderName: sampleName,
        messageText: sampleText,
        isPriority: samplePriority,
      });
      setDryRunResult({ workflowName: wf.name, ...res });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal dry-run workflow.');
    } finally {
      setBusy(false);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6">
        <h2 className="font-display text-lg font-bold text-[#F1F5F9]">Automation Studio</h2>
        <p className="mt-2 text-sm text-[#94A3B8]">
          {language === 'id'
            ? 'Automation Studio memerlukan backend Node.js aktif untuk mengeksekusi trigger dan menyimpan workflows.json.'
            : 'Automation Studio requires the active Node.js backend to run triggers and persist workflows.json.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Smart Auto-Reply, AFK & Jam Operasional */}
      <SmartResponderPanel isMock={isMock} />

      {/* Header + Presets */}
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Workflow className="h-5 w-5 text-[#10B981]" />
              <h2 className="font-display text-xl font-extrabold text-[#F1F5F9]">
                CUYARA Automation Studio
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {language === 'id'
                ? 'Susun otomasi visual IF (Trigger + Conditions) -> THEN (Actions) dengan proteksi anti-loop MAX_DEPTH = 3.'
                : 'Build visual IF (Trigger + Conditions) -> THEN (Actions) rules with MAX_DEPTH = 3 loop protection.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1.5 font-mono text-[11px] text-[#34D399]">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Anti-Loop Guard: Max Depth 3</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#94A3B8]">
            {language === 'id' ? 'Template Cepat:' : 'Quick Templates:'}
          </span>
          <button
            type="button"
            onClick={() => applyPreset('priority-forward')}
            className="rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-xs text-[#F1F5F9] hover:border-[#10B981]/60"
          >
            + Priority Forward
          </button>
          <button
            type="button"
            onClick={() => applyPreset('keyword-reply')}
            className="rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-xs text-[#F1F5F9] hover:border-[#10B981]/60"
          >
            + Keyword Reply
          </button>
          <button
            type="button"
            onClick={() => applyPreset('story-alert')}
            className="rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-xs text-[#F1F5F9] hover:border-[#10B981]/60"
          >
            + Story Notification
          </button>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]'
                : 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Rule Builder Form */}
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-[#F1F5F9]">
            {editingId ? 'Edit Workflow' : language === 'id' ? 'Buat Workflow Baru' : 'New Workflow'}
          </h3>
          <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8]">Nama Workflow</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Forward Pesan Penting"
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8]">Deskripsi</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Catatan singkat fungsi workflow"
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8]">Trigger Event</label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value as AutomationTriggerType)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 font-mono text-xs text-[#F1F5F9]"
                >
                  {TRIGGER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex w-full items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9]">
                  <span>Aktifkan</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#10B981]"
                  />
                </label>
              </div>
            </div>

            {/* Conditions */}
            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F1F5F9]">
                  Conditions ({conditions.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setConditions((prev) => [
                      ...prev,
                      { field: 'keyword', operator: 'contains', value: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[#34D399]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Kondisi</span>
                </button>
              </div>
              {conditions.map((cond, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={cond.field}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, field: e.target.value as AutomationCondition['field'] } : c
                        )
                      )
                    }
                    className="col-span-4 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                  >
                    {CONDITION_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select
                    value={cond.operator}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) =>
                          i === idx
                            ? { ...c, operator: e.target.value as AutomationCondition['operator'] }
                            : c
                        )
                      )
                    }
                    className="col-span-3 rounded border border-[#1E293B] bg-[#070B12] px-1.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                  >
                    {CONDITION_OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={cond.value}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c))
                      )
                    }
                    placeholder="value"
                    className="col-span-4 rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                  />
                  <button
                    type="button"
                    onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-[#FB7185]"
                    aria-label="Remove condition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F1F5F9]">Actions ({actions.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setActions((prev) => [
                      ...prev,
                      { type: 'SEND_MESSAGE', template: 'Halo {pengirim}' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[#34D399]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Aksi</span>
                </button>
              </div>
              {actions.map((act, idx) => (
                <div key={idx} className="space-y-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={act.type}
                      onChange={(e) =>
                        setActions((prev) =>
                          prev.map((a, i) =>
                            i === idx ? { ...a, type: e.target.value as AutomationAction['type'] } : a
                          )
                        )
                      }
                      className="flex-1 rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
                    >
                      {ACTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#FB7185]"
                      aria-label="Remove action"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {act.type === 'DELAY' ? (
                    <input
                      type="number"
                      min={100}
                      max={10000}
                      value={act.delayMs ?? 1000}
                      onChange={(e) =>
                        setActions((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, delayMs: Number(e.target.value) } : a))
                        )
                      }
                      placeholder="delayMs (100-10000)"
                      className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[11px] text-[#F1F5F9]"
                    />
                  ) : (
                    <>
                      <input
                        type="text"
                        value={act.target ?? ''}
                        onChange={(e) =>
                          setActions((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, target: e.target.value } : a))
                          )
                        }
                        placeholder="Target (kosongkan = pengirim / owner)"
                        className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 font-mono text-[11px] text-[#F1F5F9]"
                      />
                      <input
                        type="text"
                        value={act.template ?? ''}
                        onChange={(e) =>
                          setActions((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, template: e.target.value } : a))
                          )
                        }
                        placeholder="Template pesan ({pengirim}, {pesan}, {jam})"
                        className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                      />
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs text-[#94A3B8]"
                >
                  Batal Edit
                </button>
              )}
              <button
                type="submit"
                disabled={busy || actions.length === 0}
                className="flex-1 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Workflow'}
              </button>
            </div>
          </form>
        </section>

        {/* Workflow List + Dry-Run Simulator + Logs */}
        <div className="space-y-6 lg:col-span-7">
          {/* Dry-Run Input Bar */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#1E293B]">
              <FlaskConical className="h-4 w-4 text-[#22D3EE]" />
              <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                Dry-Run Context Simulator
              </h3>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={sampleSender}
                onChange={(e) => setSampleSender(e.target.value)}
                placeholder="6281234567890"
                className="rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
              />
              <input
                type="text"
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="Nama Pengirim"
                className="rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-[#F1F5F9]"
              />
              <label className="flex items-center justify-between rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-[#F1F5F9]">
                <span>isPriority</span>
                <input
                  type="checkbox"
                  checked={samplePriority}
                  onChange={(e) => setSamplePriority(e.target.checked)}
                  className="accent-[#10B981]"
                />
              </label>
            </div>
            <input
              type="text"
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Contoh isi pesan untuk diuji..."
              className="mt-2 w-full rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-[#F1F5F9]"
            />

            {dryRunResult && (
              <div
                className={`mt-3 rounded-lg border p-3 text-xs ${
                  dryRunResult.matched
                    ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                    : 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#FBBF24]'
                }`}
              >
                <p className="font-semibold">
                  Dry-Run "{dryRunResult.workflowName}":{' '}
                  {dryRunResult.matched ? 'MATCHED' : 'DID NOT MATCH CONDITIONS'}
                </p>
                {dryRunResult.actionPreviews.length > 0 && (
                  <ul className="mt-1 list-disc pl-4 font-mono text-[11px]">
                    {dryRunResult.actionPreviews.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Workflows List */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Workflows ({snapshot?.workflows.length ?? 0})
            </h3>
            <div className="mt-3 divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
              {(snapshot?.workflows ?? []).length === 0 ? (
                <p className="p-4 text-xs text-[#94A3B8]">Belum ada workflow tersimpan.</p>
              ) : (
                snapshot?.workflows.map((wf) => (
                  <div key={wf.id} className="p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#F1F5F9]">
                          {wf.name}
                        </span>
                        <span className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-0.5 font-mono text-[10px] text-[#22D3EE]">
                          {wf.trigger}
                        </span>
                        <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                          {wf.executionCount}x run
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDryRun(wf)}
                          className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                        >
                          Test Dry-Run
                        </button>
                        <button
                          type="button"
                          onClick={() => loadIntoEditor(wf)}
                          className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(wf.id)}
                          aria-label="Duplicate workflow"
                          className="rounded border border-[#1E293B] bg-[#0E1523] p-1 text-[#94A3B8]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleEnabled(wf)}
                          className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                            wf.enabled
                              ? 'border-[#10B981]/45 bg-[#10B981]/10 text-[#34D399]'
                              : 'border-[#1E293B] bg-[#131D2E] text-[#94A3B8]'
                          }`}
                        >
                          {wf.enabled ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteWf({ id: wf.id, name: wf.name })}
                          aria-label="Delete workflow"
                          className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1 text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {wf.description && <p className="text-xs text-[#94A3B8]">{wf.description}</p>}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Execution Logs */}
          <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Execution Logs ({snapshot?.logs.length ?? 0})
            </h3>
            <div className="mt-3 max-h-52 overflow-y-auto divide-y divide-[#1E293B]/70 text-xs">
              {(snapshot?.logs ?? []).slice(0, 20).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                        log.status === 'SUCCESS'
                          ? 'border-[#10B981]/40 text-[#34D399]'
                          : log.status === 'FAILED'
                          ? 'border-[#F43F5E]/40 text-[#FB7185]'
                          : 'border-[#F59E0B]/40 text-[#FBBF24]'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-medium text-[#F1F5F9]">{log.workflowName}</span>
                    <span className="text-[#94A3B8] truncate">{log.detail}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    {formatIndonesianTimeOnly(log.timestampMs)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingDeleteWf)}
        title="Hapus Workflow Otomasi?"
        description={
          pendingDeleteWf
            ? `Workflow "${pendingDeleteWf.name}" akan dihapus permanen dan berhenti mengeksekusi trigger.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteWf(null)}
        onConfirm={() => {
          if (!pendingDeleteWf) return;
          const targetId = pendingDeleteWf.id;
          void handleDelete(targetId).finally(() => setPendingDeleteWf(null));
        }}
      />
    </div>
  );
};
