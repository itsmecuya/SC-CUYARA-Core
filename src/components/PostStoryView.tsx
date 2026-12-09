import React, { useMemo, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotRuntimeInfo,
  PostStoryMediaType,
  PostStoryPayload,
  PostStoryResult,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor, normalizePhoneNumberInput } from '../core/botBridge';
import {
  Type,
  Image as ImageIcon,
  Video,
  Mic,
  Send,
  Upload,
  Users,
  Check,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface PostStoryViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  contacts: SyncedContact[];
  busy: boolean;
  onPostStory: (payload: PostStoryPayload) => Promise<PostStoryResult>;
}

const STORY_BG_PRESETS = [
  '#070B12',
  '#131D2E',
  '#9C1464',
  '#10B981',
  '#1E3A8A',
  '#065F46',
  '#7C2D12',
];

export const PostStoryView: React.FC<PostStoryViewProps> = ({
  info,
  config,
  contacts,
  busy,
  onPostStory,
}) => {
  const lang = config.language;
  const [storyType, setStoryType] = useState<PostStoryMediaType>('TEXT');
  const [storyText, setStoryText] = useState('');
  const [bgColor, setBgColor] = useState(STORY_BG_PRESETS[2]);
  const [mediaFileName, setMediaFileName] = useState('');
  const [mediaMimeType, setMediaMimeType] = useState('');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');
  const [mediaBase64, setMediaBase64] = useState('');

  const [targetMode, setTargetMode] = useState<'ALL' | 'SELECTED'>('ALL');
  const [selectedNumbers, setSelectedNumbers] = useState<string[]>([]);
  const [manualNumberInput, setManualNumberInput] = useState('');

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<PostStoryResult | null>(null);

  const acceptAttr =
    storyType === 'IMAGE'
      ? 'image/*'
      : storyType === 'VIDEO'
      ? 'video/*'
      : storyType === 'AUDIO'
      ? 'audio/*'
      : undefined;

  const commandPreview = useMemo(() => {
    const cleanText = storyText.trim();
    const targets = targetMode === 'SELECTED' ? selectedNumbers : [];
    const suffix = targets.length > 0 ? ` | ${targets.join(', ')}` : '';
    if (storyType === 'TEXT') {
      return `#poststory ${cleanText || '<teks story>'}${suffix}`;
    }
    return `#poststory${cleanText ? ` ${cleanText}` : ''}${suffix} [${storyType}${
      mediaFileName ? `: ${mediaFileName}` : ''
    }]`;
  }, [storyType, storyText, targetMode, selectedNumbers, mediaFileName]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFileName(file.name);
    setMediaMimeType(file.type || `${storyType.toLowerCase()}/*`);
    setMediaPreviewUrl(URL.createObjectURL(file));
    setSubmitError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      setMediaBase64(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(file);
  };

  const handleToggleContact = (phoneNumber: string) => {
    setSelectedNumbers((prev) =>
      prev.includes(phoneNumber) ? prev.filter((p) => p !== phoneNumber) : [...prev, phoneNumber]
    );
  };

  const handleAddManualTarget = () => {
    const norm = normalizePhoneNumberInput(manualNumberInput);
    if (norm.length < 7) return;
    if (!selectedNumbers.includes(norm)) {
      setSelectedNumbers((prev) => [...prev, norm]);
    }
    setManualNumberInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitResult(null);

    if (targetMode === 'SELECTED' && selectedNumbers.length === 0) {
      setSubmitError(
        lang === 'id'
          ? 'Pilih minimal 1 kontak tujuan atau ubah target ke Semua Kontak.'
          : 'Select at least 1 target contact or switch target to All Contacts.'
      );
      return;
    }

    try {
      const res = await onPostStory({
        type: storyType,
        text: storyText,
        backgroundColor: storyType === 'TEXT' ? bgColor : undefined,
        mediaFileName: storyType !== 'TEXT' ? mediaFileName : undefined,
        mediaMimeType: storyType !== 'TEXT' ? mediaMimeType : undefined,
        mediaPreviewUrl: storyType !== 'TEXT' ? mediaPreviewUrl : undefined,
        mediaBase64: storyType !== 'TEXT' ? mediaBase64 || undefined : undefined,
        targetNumbers: targetMode === 'SELECTED' ? selectedNumbers : [],
      });
      setSubmitResult(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to post story.');
    }
  };

  const typeTabs: Array<{
    type: PostStoryMediaType;
    labelId: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { type: 'TEXT', labelId: 'Teks', labelEn: 'Text', icon: Type },
    { type: 'IMAGE', labelId: 'Foto', labelEn: 'Photo', icon: ImageIcon },
    { type: 'VIDEO', labelId: 'Video', labelEn: 'Video', icon: Video },
    { type: 'AUDIO', labelId: 'Audio', labelEn: 'Audio', icon: Mic },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Story Composer */}
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                {lang === 'id'
                  ? 'Post Story WhatsApp (#poststory)'
                  : 'Post WhatsApp Story (#poststory)'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'id'
                  ? 'Buat status teks, foto, video, atau audio ke semua kontak tersinkron atau nomor target (pemisah |).'
                  : 'Publish text, photo, video, or audio status to all synced contacts or specific targets (| separator).'}
              </p>
            </div>
            <span className="rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 font-mono text-[11px] text-[#22D3EE]">
              {info.stats.storiesPosted} {lang === 'id' ? 'terkirim' : 'posted'}
            </span>
          </div>

          {info.isMock && (
            <div className="flex items-start gap-2 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'id'
                  ? 'Mode Mock Preview: payload #poststory divalidasi dan disiapkan di UI. Pengiriman nyata ke WhatsApp dilakukan oleh Baileys di Android runtime.'
                  : 'Mock Preview Mode: #poststory payload is validated in UI. Real WhatsApp upload runs via Baileys on Android runtime.'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Type Switcher */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#94A3B8]">
                {lang === 'id' ? 'Jenis Media Story' : 'Story Media Type'}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {typeTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = storyType === tab.type;
                  return (
                    <button
                      key={tab.type}
                      type="button"
                      onClick={() => {
                        setStoryType(tab.type);
                        setMediaFileName('');
                        setMediaMimeType('');
                        setSubmitError(null);
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        active
                          ? 'border-[#10B981] bg-[#10B981] text-[#052E16]'
                          : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'id' ? tab.labelId : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text / Caption Input */}
            <div className="space-y-1.5">
              <label htmlFor="story-text-input" className="block text-xs font-medium text-[#94A3B8]">
                {storyType === 'TEXT'
                  ? lang === 'id'
                    ? 'Teks Status'
                    : 'Status Text'
                  : lang === 'id'
                  ? 'Caption (Opsional untuk Foto/Video)'
                  : 'Caption (Optional for Photo/Video)'}
              </label>
              <textarea
                id="story-text-input"
                rows={3}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder={
                  storyType === 'TEXT'
                    ? lang === 'id'
                      ? 'Tulis isi story teks di sini…'
                      : 'Write your text status here…'
                    : lang === 'id'
                    ? 'Caption opsional untuk media story…'
                    : 'Optional caption for media story…'
                }
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {/* Background Color (TEXT) or File Upload (IMAGE/VIDEO/AUDIO) */}
            {storyType === 'TEXT' ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#94A3B8]">
                  {lang === 'id' ? 'Warna Latar Status Teks' : 'Text Status Background Color'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {STORY_BG_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      aria-label={`Select background ${hex}`}
                      className={`h-8 w-8 rounded-lg border-2 ${
                        bgColor === hex ? 'border-[#F1F5F9] scale-105' : 'border-[#1E293B]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="ml-2 font-mono text-xs text-[#94A3B8]">{bgColor}</span>
                </div>

                {storyText.trim() && (
                  <div
                    className="mt-2 flex min-h-[96px] items-center justify-center rounded-xl border border-[#1E293B] p-4 text-center text-sm font-semibold text-[#F1F5F9]"
                    style={{ backgroundColor: bgColor }}
                  >
                    {storyText}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#94A3B8]">
                  {lang === 'id'
                    ? `Lampiran File ${storyType}`
                    : `${storyType} File Attachment`}
                </p>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#1E293B] bg-[#070B12] p-5 text-center hover:border-[#10B981]/60">
                  <Upload className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#F1F5F9]">
                    {mediaFileName
                      ? mediaFileName
                      : lang === 'id'
                      ? `Pilih file ${storyType.toLowerCase()} dari perangkat`
                      : `Choose ${storyType.toLowerCase()} file from device`}
                  </span>
                  {mediaMimeType && (
                    <span className="font-mono text-[11px] text-[#94A3B8]">{mediaMimeType}</span>
                  )}
                  <input
                    type="file"
                    accept={acceptAttr}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {mediaPreviewUrl && storyType === 'IMAGE' && (
                  <img
                    src={mediaPreviewUrl}
                    alt="Story attachment preview"
                    className="max-h-48 w-full rounded-lg border border-[#1E293B] object-contain bg-[#070B12]"
                  />
                )}
              </div>
            )}

            {/* Command Preview */}
            <div className="space-y-1.5 rounded-lg border border-[#1E293B] bg-[#070B12] p-3.5">
              <p className="text-[11px] font-medium text-[#94A3B8]">
                {lang === 'id'
                  ? 'Pratinjau Perintah CUYARA Core'
                  : 'CUYARA Core Command Preview'}
              </p>
              <p className="break-all font-mono text-xs text-[#22D3EE]">{commandPreview}</p>
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-[#FB7185]">
                {submitError}
              </p>
            )}

            {submitResult && (
              <div className="flex items-start gap-2 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 p-3 text-xs text-[#34D399]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitResult.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'id' ? 'Kirim Story ke Bridge' : 'Dispatch Story via Bridge'}
              </span>
            </button>
          </form>
        </section>

        {/* Audience Targeting Panel */}
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#1E293B] pb-4">
            <Users className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#F1F5F9]">
                {lang === 'id' ? 'Target Penerima Status' : 'Status Audience Target'}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'id'
                  ? 'Kirim ke seluruh kontak tersinkron atau tentukan daftar JID/nomor.'
                  : 'Send to all synced contacts or specify target numbers.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTargetMode('ALL')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                targetMode === 'ALL'
                  ? 'border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]'
                  : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8]'
              }`}
            >
              {lang === 'id'
                ? `Semua Kontak (${contacts.length})`
                : `All Contacts (${contacts.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('SELECTED')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                targetMode === 'SELECTED'
                  ? 'border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]'
                  : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8]'
              }`}
            >
              {lang === 'id'
                ? `Kontak Tertentu (${selectedNumbers.length})`
                : `Selected (${selectedNumbers.length})`}
            </button>
          </div>

          {targetMode === 'SELECTED' ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualNumberInput}
                  onChange={(e) => setManualNumberInput(e.target.value)}
                  placeholder="6281234567890"
                  aria-label="Add target phone number"
                  className="flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddManualTarget}
                  className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:border-[#10B981]"
                >
                  + {lang === 'id' ? 'Target' : 'Add'}
                </button>
              </div>

              {selectedNumbers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedNumbers.map((num) => (
                    <span
                      key={num}
                      className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#070B12] px-2 py-1 font-mono text-[11px] text-[#F1F5F9]"
                    >
                      <span>{formatPhoneWithSensor(num, config.sensorNomor)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleContact(num)}
                        aria-label={`Remove target ${num}`}
                        className="text-[#94A3B8] hover:text-[#FB7185]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="divide-y divide-[#1E293B] rounded-lg border border-[#1E293B] bg-[#070B12]">
                {contacts.map((c) => {
                  const selected = selectedNumbers.includes(c.phoneNumber);
                  return (
                    <button
                      key={c.jid}
                      type="button"
                      onClick={() => handleToggleContact(c.phoneNumber)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-[#131D2E]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#F1F5F9]">{c.name}</p>
                        <p className="font-mono text-[#94A3B8]">
                          {formatPhoneWithSensor(c.phoneNumber, config.sensorNomor)}
                        </p>
                      </div>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          selected
                            ? 'border-[#10B981] bg-[#10B981] text-[#052E16]'
                            : 'border-[#1E293B] bg-[#0E1523]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-4 text-xs leading-relaxed text-[#94A3B8]">
              {lang === 'id'
                ? `Story akan dikirim ke statusJidList berisi ${contacts.length} kontak yang tersinkron di runtime Android (setara menjalankan #poststory tanpa pemisah | nomor).`
                : `Story will target statusJidList with all ${contacts.length} synced contacts on the Android runtime (equivalent to #poststory without | targets).`}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
