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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Bell className="h-4 w-4 text-[#10B981] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#F1F5F9]">
              {alarmCaps.isNativeAndroid
                ? isId
                  ? 'Sinkronisasi Alarm Native Android (Boot-Safe)'
                  : 'Native Android Alarm Scheduler (Boot-Safe)'
                : isId
                  ? 'Pengingat Jadwal & Deadline (Web Preview / Browser Fallback)'
                  : 'Schedule & Deadline Reminders (Web Preview Fallback)'}
            </p>
            <p className="text-[#94A3B8]">
              {isId ? 'Alarm aktif terjadwal:' : 'Active scheduled alarms:'}{' '}
              <strong className="text-[#3DD68C]">{snapshot.activeAlarms.length}</strong>
              {alarmCaps.isNativeAndroid && (
                <>
                  {' '}
                  · Exact Alarm:{' '}
                  <strong className={alarmCaps.canScheduleExactAlarms ? 'text-[#3DD68C]' : 'text-[#FBBF24]'}>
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
            className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 font-semibold text-[#F1F5F9] hover:border-[#10B981]/60"
          >
            {isId ? 'Sinkronkan Alarm Sekarang' : 'Sync Alarms Now'}
          </button>
          {alarmCaps.isNativeAndroid && !alarmCaps.canScheduleExactAlarms && (
            <button
              type="button"
              onClick={onOpenExactAlarmSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FBBF24]/50 bg-[#FBBF24]/15 px-3 py-1.5 font-semibold text-[#FBBF24]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{isId ? 'Izinkan Exact Alarm' : 'Grant Exact Alarm'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
            <Plus className="h-4 w-4 text-[#10B981]" />
            <span>{isId ? 'Tambah Tugas & Deadline' : 'Add Assignment & Deadline'}</span>
          </h3>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isId ? 'Judul tugas / proyek' : 'Assignment title'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
          <input
            type="text"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            placeholder={isId ? 'Mata kuliah' : 'Course'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
            <select
              value={reminderMin}
              onChange={(e) => setReminderMin(Number(e.target.value))}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              <option value={15}>Alarm -15 mnt</option>
              <option value={30}>Alarm -30 mnt</option>
              <option value={60}>Alarm -1 jam</option>
              <option value={180}>Alarm -3 jam</option>
              <option value={1440}>Alarm -1 hari</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-[#94A3B8] cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span>{isId ? 'Aktifkan Alarm / Notifikasi Pengingat' : 'Enable Reminder Alarm'}</span>
          </label>
          <input
            type="text"
            value={attachRef}
            onChange={(e) => setAttachRef(e.target.value)}
            placeholder={isId ? 'Referensi / Link lampiran (opsional)' : 'Attachment ref / link (optional)'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isId ? 'Detail / instruksi tugas...' : 'Assignment notes...'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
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
            className="w-full rounded-lg bg-[#10B981] py-2.5 font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
          >
            {isId ? 'Simpan Tugas & Jadwalkan Alarm' : 'Save Assignment & Schedule Alarm'}
          </button>
        </div>

        {/* Assignment List */}
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
              <Clock className="h-4 w-4 text-[#FBBF24]" />
              <span>{isId ? `Daftar Tugas (${filtered.length})` : `Assignments (${filtered.length})`}</span>
            </h3>
            <div className="flex gap-1 text-[11px]">
              {(['ALL', 'ACTIVE', 'OVERDUE', 'DONE'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded px-2 py-1 font-semibold ${
                    filter === f ? 'bg-[#10B981] text-[#052E16]' : 'bg-[#070B12] text-[#94A3B8]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-[#94A3B8]">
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
                        ? 'border-[#FB7185]/45 bg-[#FB7185]/5'
                        : 'border-[#1E293B] bg-[#070B12]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              a.status === 'DONE' ? 'line-through text-[#94A3B8]' : 'text-[#F1F5F9]'
                            }`}
                          >
                            {a.title}
                          </span>
                          <span className="rounded border border-[#1E293B] bg-[#131D2E] px-1.5 py-0.5 font-mono text-[10px] text-[#10B981]">
                            {a.priority}
                          </span>
                          {isOverdue && (
                            <span className="rounded bg-[#FB7185]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FB7185]">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="text-[#94A3B8]">
                          {a.course || '-'} ·{' '}
                          {a.dueDateYmd ? `${a.dueDateYmd} ${a.dueTimeHhMm}` : 'Tanpa deadline'}
                          {a.reminderEnabled && a.dueDateYmd
                            ? ` · 🔔 -${a.reminderMinutesBefore}m`
                            : ''}
                        </p>
                        {a.description && <p className="text-[#94A3B8]/85">{a.description}</p>}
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
                          className="rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[11px] text-[#F1F5F9]"
                        >
                          <option value="TODO">TODO</option>
                          <option value="IN_PROGRESS">PROGRESS</option>
                          <option value="DONE">DONE</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void onDeleteAssignment(a.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-[#FB7185]"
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
