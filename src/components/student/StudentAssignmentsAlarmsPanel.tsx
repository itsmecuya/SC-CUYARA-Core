import React, { useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import type { StudentAlarmCapabilities } from '../../core/reliabilityBridge';
import type {
  AssignmentItem,
  StudentWorkspaceClientSnapshot,
  TaskPriority,
  TaskStatus,
} from '../../core/studentTypes';
import { Bell, CheckCircle2, Clock, Plus, Settings, Trash2 } from 'lucide-react';

interface Props {
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  alarmCaps: StudentAlarmCapabilities;
  onUpsertAssignment: (input: Partial<AssignmentItem> & { title: string }) => Promise<void>;
  onDeleteAssignment: (id: string) => Promise<void>;
  onOpenExactAlarmSettings: () => void;
  onTestAlarmSync: () => Promise<void>;
}

export const StudentAssignmentsAlarmsPanel: React.FC<Props> = ({
  language,
  snapshot,
  busy,
  alarmCaps,
  onUpsertAssignment,
  onDeleteAssignment,
  onOpenExactAlarmSettings,
  onTestAlarmSync,
}) => {
  const isId = language === 'id';
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('23:59');
  const [priority, setPriority] = useState<TaskPriority>('HIGH');
  const [reminderMin, setReminderMin] = useState(60);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [description, setDescription] = useState('');
  const [attachRef, setAttachRef] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'OVERDUE' | 'DONE'>('ALL');

  const now = Date.now();
  const filtered = snapshot.assignments.assignments.filter((a) => {
    if (filter === 'ACTIVE') return a.status !== 'DONE';
    if (filter === 'DONE') return a.status === 'DONE';
    if (filter === 'OVERDUE') return a.status !== 'DONE' && a.dueAtMs !== null && a.dueAtMs < now;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Native Android Exact Alarm Capabilities Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302833] bg-[#141217] p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Bell className="h-4 w-4 text-[#E92E9A] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#F6F2F6]">
              {alarmCaps.isNativeAndroid
                ? isId
                  ? 'Sinkronisasi Alarm Native Android (Boot-Safe)'
                  : 'Native Android Alarm Scheduler (Boot-Safe)'
                : isId
                  ? 'Pengingat Jadwal & Deadline (Web Preview / Browser Fallback)'
                  : 'Schedule & Deadline Reminders (Web Preview Fallback)'}
            </p>
            <p className="text-[#AAA1AC]">
              {isId ? 'Alarm aktif terjadwal:' : 'Active scheduled alarms:'}{' '}
              <strong className="text-[#3DD68C]">{snapshot.activeAlarms.length}</strong>
              {alarmCaps.isNativeAndroid && (
                <>
                  {' '}
                  · Exact Alarm:{' '}
                  <strong className={alarmCaps.canScheduleExactAlarms ? 'text-[#3DD68C]' : 'text-[#F0B44D]'}>
                    {alarmCaps.canScheduleExactAlarms ? 'ALLOWED' : 'INEXACT FALLBACK'}
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onTestAlarmSync()}
            className="rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 font-semibold text-[#F6F2F6] hover:border-[#E92E9A]/60"
          >
            {isId ? 'Sinkronkan Alarm Sekarang' : 'Sync Alarms Now'}
          </button>
          {alarmCaps.isNativeAndroid && !alarmCaps.canScheduleExactAlarms && (
            <button
              type="button"
              onClick={onOpenExactAlarmSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0B44D]/50 bg-[#F0B44D]/15 px-3 py-1.5 font-semibold text-[#F0B44D]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{isId ? 'Izinkan Exact Alarm' : 'Grant Exact Alarm'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="space-y-3 rounded-xl border border-[#302833] bg-[#141217] p-5 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
            <Plus className="h-4 w-4 text-[#E92E9A]" />
            <span>{isId ? 'Tambah Tugas & Deadline' : 'Add Assignment & Deadline'}</span>
          </h3>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isId ? 'Judul tugas / proyek' : 'Assignment title'}
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <input
            type="text"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            placeholder={isId ? 'Mata kuliah' : 'Course'}
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
            />
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
            <select
              value={reminderMin}
              onChange={(e) => setReminderMin(Number(e.target.value))}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-[#F6F2F6]"
            >
              <option value={15}>Alarm -15 mnt</option>
              <option value={30}>Alarm -30 mnt</option>
              <option value={60}>Alarm -1 jam</option>
              <option value={180}>Alarm -3 jam</option>
              <option value={1440}>Alarm -1 hari</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-[#AAA1AC] cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="accent-[#E92E9A]"
            />
            <span>{isId ? 'Aktifkan Alarm / Notifikasi Pengingat' : 'Enable Reminder Alarm'}</span>
          </label>
          <input
            type="text"
            value={attachRef}
            onChange={(e) => setAttachRef(e.target.value)}
            placeholder={isId ? 'Referensi / Link lampiran (opsional)' : 'Attachment ref / link (optional)'}
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isId ? 'Detail / instruksi tugas...' : 'Assignment notes...'}
            className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
          />
          <button
            type="button"
            disabled={busy || !title.trim()}
            onClick={async () => {
              await onUpsertAssignment({
                title,
                course,
                description,
                dueDateYmd: dueDate,
                dueTimeHhMm: dueTime,
                priority,
                reminderEnabled,
                reminderMinutesBefore: reminderMin,
                attachmentRefs: attachRef.trim() ? [attachRef.trim()] : [],
              });
              setTitle('');
              setCourse('');
              setDescription('');
              setAttachRef('');
            }}
            className="w-full rounded-lg bg-[#E92E9A] py-2.5 font-bold text-white disabled:opacity-50"
          >
            {isId ? 'Simpan Tugas & Jadwalkan Alarm' : 'Save Assignment & Schedule Alarm'}
          </button>
        </div>

        {/* Assignment List */}
        <div className="space-y-4 rounded-xl border border-[#302833] bg-[#141217] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F6F2F6]">
              <Clock className="h-4 w-4 text-[#F0B44D]" />
              <span>{isId ? `Daftar Tugas (${filtered.length})` : `Assignments (${filtered.length})`}</span>
            </h3>
            <div className="flex gap-1 text-[11px]">
              {(['ALL', 'ACTIVE', 'OVERDUE', 'DONE'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded px-2 py-1 font-semibold ${
                    filter === f ? 'bg-[#E92E9A] text-white' : 'bg-[#09090B] text-[#AAA1AC]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#302833] p-6 text-center text-xs text-[#AAA1AC]">
              {isId ? 'Tidak ada tugas dalam filter ini.' : 'No assignments match this filter.'}
            </p>
          ) : (
            <div className="max-h-[450px] space-y-2.5 overflow-y-auto pr-1">
              {filtered.map((a) => {
                const isOverdue = a.status !== 'DONE' && a.dueAtMs !== null && a.dueAtMs < now;
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-3.5 text-xs ${
                      isOverdue
                        ? 'border-[#F06476]/45 bg-[#F06476]/5'
                        : 'border-[#302833] bg-[#09090B]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              a.status === 'DONE' ? 'line-through text-[#AAA1AC]' : 'text-[#F6F2F6]'
                            }`}
                          >
                            {a.title}
                          </span>
                          <span className="rounded border border-[#302833] bg-[#1C1720] px-1.5 py-0.5 font-mono text-[10px] text-[#E92E9A]">
                            {a.priority}
                          </span>
                          {isOverdue && (
                            <span className="rounded bg-[#F06476]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F06476]">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="text-[#AAA1AC]">
                          {a.course || '-'} ·{' '}
                          {a.dueDateYmd ? `${a.dueDateYmd} ${a.dueTimeHhMm}` : 'Tanpa deadline'}
                          {a.reminderEnabled && a.dueDateYmd
                            ? ` · 🔔 -${a.reminderMinutesBefore}m`
                            : ''}
                        </p>
                        {a.description && <p className="text-[#AAA1AC]/85">{a.description}</p>}
                        {a.attachmentRefs.length > 0 && (
                          <p className="font-mono text-[11px] text-[#3DD68C]">
                            Ref: {a.attachmentRefs.join(', ')}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <select
                          aria-label="Assignment status"
                          value={a.status}
                          onChange={(e) =>
                            void onUpsertAssignment({
                              id: a.id,
                              title: a.title,
                              status: e.target.value as TaskStatus,
                            })
                          }
                          className="rounded border border-[#302833] bg-[#141217] px-2 py-1 text-[11px] text-[#F6F2F6]"
                        >
                          <option value="TODO">TODO</option>
                          <option value="IN_PROGRESS">PROGRESS</option>
                          <option value="DONE">DONE</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void onDeleteAssignment(a.id)}
                          className="p-1.5 text-[#AAA1AC] hover:text-[#F06476]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
