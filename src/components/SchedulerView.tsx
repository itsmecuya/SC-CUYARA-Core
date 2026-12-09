import React, { useState } from 'react';
import { resolveSchedulerTemplate } from '../core/scheduler';
import {
  buildBroadcastQueuePlan,
  createBroadcastTemplate,
  normalizeRecipientJidList,
  type BroadcastPlanResult,
} from '../core/broadcast';
import { createProcessedMediaItem } from '../core/mediaGallery';
import type {
  AntiBanThrottleConfig,
  BroadcastTemplate,
  MediaAttachment,
  ProcessedMediaItem,
  ScheduledTask,
  WhatsAppAccount,
} from '../core/types';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  CalendarClock,
  Moon,
  Play,
  Trash2,
  Send,
  ShieldAlert,
  BookmarkPlus,
  Image as ImageIcon,
  Video,
  Sparkles,
} from 'lucide-react';
import { PulseStatusDot } from './StatusPrimitives';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';

interface SchedulerViewProps {
  accounts: WhatsAppAccount[];
  tasks: ScheduledTask[];
  templates: BroadcastTemplate[];
  throttleConfig: AntiBanThrottleConfig;
  onCreateTask: (input: {
    title: string;
    accountId: string;
    targetJid: string;
    messagePayload: string;
    media?: MediaAttachment | null;
    intervalMinutes: number;
    quietHoursEnabled: boolean;
    quietStart: string;
    quietEnd: string;
  }) => void;
  onToggleTask: (taskId: string) => void;
  onEvaluateNow: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onSaveTemplate: (template: BroadcastTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onUpdateThrottleConfig: (next: AntiBanThrottleConfig) => void;
  onRecordProcessedMedia?: (item: ProcessedMediaItem) => void;
  onRecordLog: (accountId: string | null, severity: 'INFO' | 'WARN' | 'ERROR', message: string) => void;
}

const TEMPLATE_TOKENS = ['{tanggal}', '{hari}', '{jam}', '{akun}'] as const;

export const SchedulerView: React.FC<SchedulerViewProps> = ({
  accounts,
  tasks,
  templates,
  throttleConfig,
  onCreateTask,
  onToggleTask,
  onEvaluateNow,
  onDeleteTask,
  onSaveTemplate,
  onDeleteTemplate,
  onUpdateThrottleConfig,
  onRecordProcessedMedia,
  onRecordLog,
}) => {
  const [activeTab, setActiveTab] = useState<'SCHEDULED' | 'BROADCAST'>('SCHEDULED');

  // Scheduled task form state
  const [title, setTitle] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [targetJid, setTargetJid] = useState('');
  const [messagePayload, setMessagePayload] = useState('');
  const [taskMedia, setTaskMedia] = useState<MediaAttachment | null>(null);
  const [intervalMinutes, setIntervalMinutes] = useState('60');
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('06:00');
  const [error, setError] = useState<string | null>(null);

  // Broadcast & Anti-Ban form state
  const [bcAccountId, setBcAccountId] = useState(accounts[0]?.id ?? '');
  const [bcTemplateName, setBcTemplateName] = useState('');
  const [bcRecipientsRaw, setBcRecipientsRaw] = useState(
    '6281200001111@s.whatsapp.net\n6281200002222@s.whatsapp.net\n120363000000000001@g.us'
  );
  const [bcMessage, setBcMessage] = useState(
    templates[0]?.messageText ?? 'Halo! Info terbaru dari {akun} pada {hari}, {tanggal} ({jam}).'
  );
  const [bcMedia, setBcMedia] = useState<MediaAttachment | null>(templates[0]?.media ?? null);
  const [bcError, setBcError] = useState<string | null>(null);
  const [bcSavedNote, setBcSavedNote] = useState<string | null>(null);
  const [bcPlan, setBcPlan] = useState<BroadcastPlanResult | null>(null);

  const effectiveAccountId = accounts.some((a) => a.id === accountId)
    ? accountId
    : accounts[0]?.id ?? '';
  const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);

  const effectiveBcAccountId = accounts.some((a) => a.id === bcAccountId)
    ? bcAccountId
    : accounts[0]?.id ?? '';

  const previewPayload = resolveSchedulerTemplate(
    messagePayload.trim() || 'Ringkasan {akun} pada {hari}, {tanggal} ({jam}).',
    { accountLabel: selectedAccount?.label ?? 'Primary Account' }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAccountId) {
      setError('Add a WhatsApp account before creating a scheduled task.');
      return;
    }
    if (!title.trim() || !targetJid.trim()) {
      setError('Task title and target chat JID are required.');
      return;
    }
    const mins = Number(intervalMinutes);
    if (!Number.isFinite(mins) || mins < 1) {
      setError('Interval must be at least 1 minute.');
      return;
    }
    setError(null);
    onCreateTask({
      title: title.trim(),
      accountId: effectiveAccountId,
      targetJid: targetJid.trim(),
      messagePayload: messagePayload.trim() || 'Scheduled status message ({jam})',
      media: taskMedia,
      intervalMinutes: mins,
      quietHoursEnabled,
      quietStart: quietStart || '22:00',
      quietEnd: quietEnd || '06:00',
    });
    setTitle('');
    setTargetJid('');
    setMessagePayload('');
    setTaskMedia(null);
  };

  const handleSaveBroadcastTemplate = () => {
    setBcError(null);
    setBcSavedNote(null);
    try {
      const tpl = createBroadcastTemplate({
        name: bcTemplateName,
        messageText: bcMessage,
        media: bcMedia,
      });
      onSaveTemplate(tpl);
      setBcTemplateName('');
      setBcSavedNote(`Template "${tpl.name}" berhasil disimpan.`);
      onRecordLog(null, 'INFO', `Saved broadcast template "${tpl.name}".`);
    } catch (err) {
      setBcError(err instanceof Error ? err.message : 'Gagal menyimpan template.');
    }
  };

  const handleApplyTemplate = (tpl: BroadcastTemplate) => {
    setBcMessage(tpl.messageText);
    setBcMedia(tpl.media ?? null);
    setBcSavedNote(`Template "${tpl.name}" dimuat ke editor broadcast.`);
  };

  const handleRunBroadcastSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    setBcError(null);
    setBcSavedNote(null);

    const recipients = normalizeRecipientJidList(bcRecipientsRaw);
    if (recipients.length === 0) {
      setBcError('Masukkan minimal 1 nomor WA atau JID tujuan yang valid.');
      return;
    }
    if (!bcMessage.trim() && !bcMedia) {
      setBcError('Teks pesan atau lampiran foto/video wajib diisi.');
      return;
    }

    const result = buildBroadcastQueuePlan({
      recipients,
      messageTemplate: bcMessage,
      media: bcMedia,
      accounts,
      primaryAccountId: effectiveBcAccountId,
      throttle: throttleConfig,
      quietHours: { enabled: throttleConfig.pauseOnQuietHours, start: '22:00', end: '06:00' },
    });
    setBcPlan(result);
    if (bcMedia) {
      onRecordProcessedMedia?.(
        createProcessedMediaItem({
          media: bcMedia,
          source: 'BROADCAST',
          sourceLabel: bcTemplateName.trim() || `Broadcast (${result.items.length} recipients)`,
          accountId: effectiveBcAccountId || 'ALL',
          targetJid: recipients[0] ?? '',
          caption: result.items[0]?.resolvedMessage ?? bcMessage,
        })
      );
    }
    onRecordLog(
      effectiveBcAccountId || null,
      result.warnings.length > 0 ? 'WARN' : 'INFO',
      `Broadcast queue planned: ${result.items.length} penerima, estimasi ${result.estimatedTotalSec}s (jitter ${throttleConfig.minDelaySec}-${throttleConfig.maxDelaySec}s, cap ${throttleConfig.maxMessagesPerMinute}/min${bcMedia ? `, media=${bcMedia.kind}` : ''}).`
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Scheduler & Broadcast Mode"
        className="inline-flex rounded-xl border border-[#302833] bg-[#141217] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'SCHEDULED'}
          onClick={() => setActiveTab('SCHEDULED')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'SCHEDULED'
              ? 'bg-[#E92E9A] text-[#F6F2F6]'
              : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Jadwal Berkala ({tasks.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'BROADCAST'}
          onClick={() => setActiveTab('BROADCAST')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'BROADCAST'
              ? 'bg-[#E92E9A] text-[#F6F2F6]'
              : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
          }`}
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Broadcast &amp; Anti-Ban ({templates.length} Template)</span>
        </button>
      </div>

      {activeTab === 'SCHEDULED' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Create Scheduled Task
            </h2>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              Every task executes strictly through its bound account runtime. Story posting is excluded.
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="sched-account" className="block text-xs font-medium text-[#AAA1AC]">
                  Executing WhatsApp Account
                </label>
                <select
                  id="sched-account"
                  value={effectiveAccountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-sm text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.label} ({acc.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sched-title" className="block text-xs font-medium text-[#AAA1AC]">
                  Task Title
                </label>
                <input
                  id="sched-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Evening Summary Broadcast"
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-sm text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sched-jid" className="block text-xs font-medium text-[#AAA1AC]">
                  Target Chat / Group JID
                </label>
                <input
                  id="sched-jid"
                  type="text"
                  value={targetJid}
                  onChange={(e) => setTargetJid(e.target.value)}
                  placeholder="120363000000000001@g.us"
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="sched-msg" className="block text-xs font-medium text-[#AAA1AC]">
                    Message Payload &amp; Template Variables
                  </label>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TEMPLATE_TOKENS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() =>
                        setMessagePayload((prev) =>
                          prev ? `${prev.trimEnd()} ${token}` : token
                        )
                      }
                      className="rounded border border-[#302833] bg-[#1C1720] px-2 py-0.5 font-mono text-[11px] text-[#F44BAA] hover:border-[#E92E9A]"
                    >
                      + {token}
                    </button>
                  ))}
                </div>
                <textarea
                  id="sched-msg"
                  rows={2}
                  value={messagePayload}
                  onChange={(e) => setMessagePayload(e.target.value)}
                  placeholder="Ringkasan {akun} pada {hari}, {tanggal} ({jam})."
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-sm text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
                <p className="mt-1.5 rounded-md border border-[#302833]/80 bg-[#09090B] px-2.5 py-1.5 text-[11px] text-[#AAA1AC]">
                  Preview: <span className="text-[#F6F2F6]">{previewPayload}</span>
                </p>
              </div>

              <MediaAttachmentPicker
                value={taskMedia}
                onChange={setTaskMedia}
                label="Lampiran Foto / Gambar / Video Jadwal (Opsional)"
              />

              <div>
                <label htmlFor="sched-interval" className="block text-xs font-medium text-[#AAA1AC]">
                  Interval (minutes)
                </label>
                <input
                  id="sched-interval"
                  type="number"
                  min={1}
                  value={intervalMinutes}
                  onChange={(e) => setIntervalMinutes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-sm text-[#F6F2F6] tabular-nums focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-3 space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#F6F2F6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quietHoursEnabled}
                    onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#E92E9A]"
                  />
                  <Moon className="h-3.5 w-3.5 text-[#F0B44D]" aria-hidden="true" />
                  <span>Enable Quiet Hours (Jam Tenang)</span>
                </label>

                {quietHoursEnabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="quiet-start" className="block text-[11px] text-[#AAA1AC]">
                        Start Time
                      </label>
                      <input
                        id="quiet-start"
                        type="time"
                        value={quietStart}
                        onChange={(e) => setQuietStart(e.target.value)}
                        className="mt-1 w-full rounded border border-[#302833] bg-[#141217] px-2.5 py-1.5 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="quiet-end" className="block text-[11px] text-[#AAA1AC]">
                        End Time
                      </label>
                      <input
                        id="quiet-end"
                        type="time"
                        value={quietEnd}
                        onChange={(e) => setQuietEnd(e.target.value)}
                        className="mt-1 w-full rounded border border-[#302833] bg-[#141217] px-2.5 py-1.5 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="text-xs text-[#F06476]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-sm font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                <span>Schedule Task</span>
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-7">
            <div className="border-b border-[#302833] pb-4">
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                Scheduled Tasks ({tasks.length})
              </h2>
              <p className="text-xs text-[#AAA1AC]">
                Dry-run evaluation expands template variables, checks Quiet Hours, and logs execution history.
              </p>
            </div>

            {tasks.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#AAA1AC]">No scheduled tasks created.</p>
            ) : (
              <div className="divide-y divide-[#302833]">
                {tasks.map((task) => {
                  const boundAccount = accounts.find((a) => a.id === task.accountId);
                  return (
                    <div key={task.id} className="space-y-3 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#F6F2F6]">{task.title}</h3>
                            {task.media && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#E92E9A]/40 bg-[#E92E9A]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#F44BAA]">
                                {task.media.kind === 'VIDEO' ? (
                                  <Video className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <ImageIcon className="h-3 w-3" aria-hidden="true" />
                                )}
                                <span>{task.media.kind}</span>
                              </span>
                            )}
                            {task.quietHoursEnabled && (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#F0B44D]">
                                <Moon className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  Quiet {task.quietStart}–{task.quietEnd}
                                </span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#AAA1AC]">
                            Account:{' '}
                            <span className="text-[#F6F2F6]">{boundAccount?.label ?? task.accountId}</span>{' '}
                            · Every <span className="tabular-nums">{task.intervalMinutes}m</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleTask(task.id)}
                            className={`inline-flex min-h-[34px] items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium ${
                              task.enabled
                                ? 'border-[#35C98A]/40 bg-[#35C98A]/10 text-[#35C98A]'
                                : 'border-[#302833] bg-[#1C1720] text-[#AAA1AC]'
                            }`}
                          >
                            <PulseStatusDot
                              active={task.enabled}
                              tone={task.enabled ? 'success' : 'muted'}
                            />
                            <span>{task.enabled ? 'Active' : 'Paused'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEvaluateNow(task.id)}
                            aria-label={`Evaluate ${task.title}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#302833] bg-[#1C1720] px-2.5 py-1 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
                          >
                            <Play className="h-3 w-3" aria-hidden="true" />
                            <span>Run Check</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete task ${task.title}`}
                            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-[#302833] bg-[#1C1720] text-[#AAA1AC] hover:text-[#F06476]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="font-mono text-xs text-[#AAA1AC]">
                        Target: {task.targetJid} · Payload: &ldquo;{task.messagePayload}&rdquo;
                      </p>
                      {task.media && (
                        <div className="flex items-center gap-3 rounded-lg border border-[#302833] bg-[#09090B] p-2">
                          <div className="h-12 w-16 shrink-0 overflow-hidden rounded border border-[#302833]">
                            {task.media.kind === 'VIDEO' ? (
                              <video src={task.media.sourceUrl} muted className="h-full w-full object-cover" />
                            ) : (
                              <img src={task.media.sourceUrl} alt={task.media.fileName} className="h-full w-full object-cover" />
                            )}
                          </div>
                          <span className="truncate font-mono text-[11px] text-[#AAA1AC]">
                            Lampiran: {task.media.fileName}
                          </span>
                        </div>
                      )}
                      {task.lastResultNote && (
                        <p className="text-xs text-[#F0B44D]">{task.lastResultNote}</p>
                      )}

                      {task.history && task.history.length > 0 && (
                        <div className="rounded-lg border border-[#302833]/80 bg-[#09090B]/70 p-3 space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#AAA1AC]">
                            Recent Execution History ({task.history.length})
                          </p>
                          <div className="space-y-1">
                            {task.history.slice(0, 4).map((item) => {
                              const statusColor =
                                item.status === 'EXECUTED'
                                  ? 'text-[#35C98A]'
                                  : item.status === 'FAILED'
                                  ? 'text-[#F06476]'
                                  : 'text-[#F0B44D]';
                              return (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
                                >
                                  <span className="font-mono text-[#AAA1AC]">
                                    <span className={`font-semibold ${statusColor}`}>
                                      {item.status}
                                    </span>{' '}
                                    ·{' '}
                                    {formatIndonesianTimeOnly(item.timestampMs)}
                                  </span>
                                  <span className="text-[#F6F2F6] flex-1 min-w-[180px]">
                                    {item.note}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Broadcast & Anti-Ban Throttling Workspace */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                Template Broadcast &amp; Anti-Ban Throttling
              </h2>
              <p className="mt-1 text-xs text-[#AAA1AC]">
                Antrean broadcast dengan jeda acak (jitter), batas pesan/menit, rotasi multi-akun, dan lampiran foto/gambar/video.
              </p>
            </div>

            {/* Saved Template Library */}
            <div className="rounded-xl border border-[#302833] bg-[#09090B]/80 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F6F2F6]">
                  Template Tersimpan ({templates.length})
                </span>
                <span className="text-[11px] text-[#AAA1AC]">Klik untuk memuat ke editor</span>
              </div>
              {templates.length === 0 ? (
                <p className="text-xs text-[#AAA1AC]">Belum ada template tersimpan.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#302833] bg-[#141217] pl-2.5 pr-1 py-1 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleApplyTemplate(tpl)}
                        className="inline-flex items-center gap-1.5 text-[#F6F2F6] hover:text-[#E92E9A]"
                      >
                        <Sparkles className="h-3 w-3 text-[#E92E9A]" aria-hidden="true" />
                        <span>{tpl.name}</span>
                        {tpl.media && (
                          <span className="font-mono text-[10px] text-[#35C98A]">
                            [{tpl.media.kind}]
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label={`Hapus template ${tpl.name}`}
                        className="ml-1 rounded p-1 text-[#AAA1AC] hover:text-[#F06476]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleRunBroadcastSimulation} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="bc-account" className="block text-xs font-medium text-[#AAA1AC]">
                    Akun Utama Pengirim
                  </label>
                  <select
                    id="bc-account"
                    value={effectiveBcAccountId}
                    onChange={(e) => setBcAccountId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label} ({acc.state})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bc-max-pm" className="block text-xs font-medium text-[#AAA1AC]">
                    Batas Maksimal Pesan / Menit
                  </label>
                  <input
                    id="bc-max-pm"
                    type="number"
                    min={1}
                    max={60}
                    value={throttleConfig.maxMessagesPerMinute}
                    onChange={(e) =>
                      onUpdateThrottleConfig({
                        ...throttleConfig,
                        maxMessagesPerMinute: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bc-min-delay" className="block text-xs font-medium text-[#AAA1AC]">
                    Jeda Min Acak (detik)
                  </label>
                  <input
                    id="bc-min-delay"
                    type="number"
                    min={1}
                    max={120}
                    value={throttleConfig.minDelaySec}
                    onChange={(e) =>
                      onUpdateThrottleConfig({
                        ...throttleConfig,
                        minDelaySec: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="bc-max-delay" className="block text-xs font-medium text-[#AAA1AC]">
                    Jeda Max Acak (detik)
                  </label>
                  <input
                    id="bc-max-delay"
                    type="number"
                    min={1}
                    max={180}
                    value={throttleConfig.maxDelaySec}
                    onChange={(e) =>
                      onUpdateThrottleConfig({
                        ...throttleConfig,
                        maxDelaySec: Math.max(
                          throttleConfig.minDelaySec,
                          Number(e.target.value) || throttleConfig.minDelaySec
                        ),
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-[#F6F2F6]">
                  <input
                    type="checkbox"
                    checked={throttleConfig.rotateAccounts}
                    onChange={(e) =>
                      onUpdateThrottleConfig({
                        ...throttleConfig,
                        rotateAccounts: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#E92E9A]"
                  />
                  <span>Rotasi Multi-Akun Otomatis</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[#F6F2F6]">
                  <input
                    type="checkbox"
                    checked={throttleConfig.pauseOnQuietHours}
                    onChange={(e) =>
                      onUpdateThrottleConfig({
                        ...throttleConfig,
                        pauseOnQuietHours: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#E92E9A]"
                  />
                  <span>Jeda saat Quiet Hours (22:00–06:00)</span>
                </label>
              </div>

              <div>
                <label htmlFor="bc-recipients" className="block text-xs font-medium text-[#AAA1AC]">
                  Daftar Penerima (Nomor WA atau JID, pisahkan baris baru / koma)
                </label>
                <textarea
                  id="bc-recipients"
                  rows={3}
                  value={bcRecipientsRaw}
                  onChange={(e) => setBcRecipientsRaw(e.target.value)}
                  placeholder="6281200001111@s.whatsapp.net"
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bc-message" className="block text-xs font-medium text-[#AAA1AC]">
                  Pesan Broadcast (mendukung &#123;akun&#125;, &#123;hari&#125;, &#123;tanggal&#125;, &#123;jam&#125;)
                </label>
                <textarea
                  id="bc-message"
                  rows={3}
                  value={bcMessage}
                  onChange={(e) => setBcMessage(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <MediaAttachmentPicker
                value={bcMedia}
                onChange={setBcMedia}
                label="Lampiran Foto / Gambar / Video Broadcast (Opsional)"
              />

              {/* Save as reusable template row */}
              <div className="flex flex-col gap-2 rounded-lg border border-[#302833] bg-[#09090B] p-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={bcTemplateName}
                  onChange={(e) => setBcTemplateName(e.target.value)}
                  placeholder="Nama template baru (mis. Promo Weekend)"
                  className="flex-1 rounded-lg border border-[#302833] bg-[#141217] px-3 py-1.5 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/50 focus:border-[#E92E9A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveBroadcastTemplate}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  <span>Simpan Template</span>
                </button>
              </div>

              {bcError && (
                <p role="alert" className="text-xs font-medium text-[#F06476]">
                  {bcError}
                </p>
              )}
              {bcSavedNote && (
                <p className="text-xs font-medium text-[#35C98A]">{bcSavedNote}</p>
              )}

              <button
                type="submit"
                className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Susun &amp; Simulasikan Antrean Broadcast</span>
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[#302833] pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#F6F2F6]">
                  Antrean Anti-Ban &amp; Jadwal Pengiriman
                </h3>
                <p className="text-xs text-[#AAA1AC]">
                  Menampilkan urutan penerima, rotasi akun, jeda jitter acak, dan estimasi total durasi.
                </p>
              </div>
              {bcPlan && (
                <span className="font-mono text-xs font-semibold text-[#35C98A] tabular-nums">
                  ETA ~{bcPlan.estimatedTotalSec}s
                </span>
              )}
            </div>

            {!bcPlan ? (
              <div className="py-12 text-center text-xs text-[#AAA1AC]">
                Isi daftar penerima &amp; pesan di sebelah kiri lalu klik{' '}
                <strong className="text-[#F6F2F6]">Susun &amp; Simulasikan Antrean Broadcast</strong>.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {bcPlan.warnings.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-[#F0B44D]/40 bg-[#F0B44D]/10 p-3 text-xs text-[#F0B44D]">
                    {bcPlan.warnings.map((w) => (
                      <p key={w} className="flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{w}</span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
                  {bcPlan.items.map((item) => (
                    <div key={`${item.index}_${item.recipientJid}`} className="p-3.5 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#F6F2F6]">
                          #{item.index} · {item.recipientJid}
                        </span>
                        <span className="font-mono text-[11px] text-[#35C98A] tabular-nums">
                          +{item.delayBeforeSendSec}s (ETA {item.cumulativeEtaSec}s)
                        </span>
                      </div>
                      <p className="text-[11px] text-[#AAA1AC]">
                        Pengirim: <span className="text-[#F6F2F6]">{item.assignedAccountLabel}</span> ·{' '}
                        <span
                          className={
                            item.status === 'SKIPPED'
                              ? 'text-[#F06476]'
                              : item.status === 'DRY_RUN'
                              ? 'text-[#F0B44D]'
                              : 'text-[#35C98A]'
                          }
                        >
                          {item.note}
                        </span>
                      </p>
                      <p className="rounded border border-[#302833]/70 bg-[#141217] px-2.5 py-1.5 text-[11px] text-[#F6F2F6]">
                        {item.resolvedMessage}
                      </p>
                      {item.media && (
                        <div className="flex items-center gap-2 text-[11px] text-[#F44BAA]">
                          {item.media.kind === 'VIDEO' ? (
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            Lampiran {item.media.kind}: {item.media.fileName}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
