import React, { useMemo, useState } from 'react';
import {
  createProcessedMediaItem,
  filterMediaGalleryItems,
  prepareMediaResend,
} from '../core/mediaGallery';
import type {
  MediaAttachment,
  MediaKind,
  MediaSourceCategory,
  ProcessedMediaItem,
  WhatsAppAccount,
} from '../core/types';
import { formatIndonesianDateTime } from '../core/timeFormat';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';
import {
  Download,
  Send,
  Search,
  Image as ImageIcon,
  Video,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Maximize2,
} from 'lucide-react';

interface MediaGalleryPanelProps {
  items: ProcessedMediaItem[];
  accounts: WhatsAppAccount[];
  onAddManualMedia: (item: ProcessedMediaItem) => void;
  onResendMedia: (item: ProcessedMediaItem, accountId: string, targetJid: string, caption: string) => void;
  onDeleteMediaHistoryItem?: (id: string) => void;
}

const SOURCE_LABELS: Record<MediaSourceCategory, string> = {
  AUTO_RESPONDER: 'Auto-Responder',
  BROADCAST: 'Broadcast',
  SCHEDULER: 'Scheduler',
  RESEND: 'Resent',
  MANUAL: 'Manual',
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MediaGalleryPanel: React.FC<MediaGalleryPanelProps> = ({
  items,
  accounts,
  onAddManualMedia,
  onResendMedia,
  onDeleteMediaHistoryItem,
}) => {
  const [kindFilter, setKindFilter] = useState<'ALL' | MediaKind>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | MediaSourceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Add Media Drawer State
  const [showAddBox, setShowAddBox] = useState(false);
  const [draftMedia, setDraftMedia] = useState<MediaAttachment | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [draftAccountId, setDraftAccountId] = useState(accounts[0]?.id ?? 'ALL');

  // Resend Modal State
  const [resendTarget, setResendTarget] = useState<ProcessedMediaItem | null>(null);
  const [resendAccountId, setResendAccountId] = useState(accounts[0]?.id ?? '');
  const [resendJid, setResendJid] = useState('');
  const [resendCaption, setResendCaption] = useState('');
  const [resendError, setResendError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Lightbox Preview State
  const [lightboxItem, setLightboxItem] = useState<ProcessedMediaItem | null>(null);

  const filteredItems = useMemo(
    () =>
      filterMediaGalleryItems(items, {
        kind: kindFilter,
        source: sourceFilter,
        query: searchQuery,
      }),
    [items, kindFilter, sourceFilter, searchQuery]
  );

  const imageCount = items.filter((i) => i.media.kind === 'IMAGE').length;
  const videoCount = items.filter((i) => i.media.kind === 'VIDEO').length;

  const handleDownload = async (item: ProcessedMediaItem) => {
    const { sourceUrl, fileName } = item.media;
    try {
      if (sourceUrl.startsWith('data:') || sourceUrl.startsWith('blob:')) {
        const a = document.createElement('a');
        a.href = sourceUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setStatusBanner(`Downloaded "${fileName}".`);
        return;
      }

      const response = await fetch(sourceUrl);
      if (!response.ok) throw new Error('Fetch failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
      setStatusBanner(`Downloaded "${fileName}".`);
    } catch {
      // Graceful fallback for cross-origin media URLs
      const a = document.createElement('a');
      a.href = sourceUrl;
      a.download = fileName;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setStatusBanner(`Opened download link for "${fileName}".`);
    }
  };

  const openResendModal = (item: ProcessedMediaItem) => {
    setResendTarget(item);
    const matchingAcc =
      accounts.find((a) => a.id === item.accountId) ?? accounts[0] ?? null;
    setResendAccountId(matchingAcc?.id ?? '');
    setResendJid(item.targetJid || '6281200001111@s.whatsapp.net');
    setResendCaption(item.caption);
    setResendError(null);
  };

  const handleSubmitResend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendTarget) return;
    setResendError(null);
    const selectedAccount = accounts.find((a) => a.id === resendAccountId) ?? null;

    try {
      const prepared = prepareMediaResend({
        item: resendTarget,
        account: selectedAccount,
        targetJid: resendJid,
        caption: resendCaption,
      });
      onResendMedia(resendTarget, prepared.newEntry.accountId, prepared.newEntry.targetJid, prepared.newEntry.caption);
      setStatusBanner(
        prepared.dryRun
          ? `Media resend queued as test-double dry-run to ${prepared.newEntry.targetJid}.`
          : `Media "${resendTarget.media.fileName}" resent to ${prepared.newEntry.targetJid}.`
      );
      setResendTarget(null);
    } catch (err) {
      setResendError(err instanceof Error ? err.message : 'Unable to resend media.');
    }
  };

  const handleSaveManualMedia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftMedia) return;
    const item = createProcessedMediaItem({
      media: draftMedia,
      source: 'MANUAL',
      sourceLabel: 'Gallery Upload',
      accountId: draftAccountId,
      caption: draftCaption,
    });
    onAddManualMedia(item);
    setDraftMedia(null);
    setDraftCaption('');
    setShowAddBox(false);
    setStatusBanner(`Added "${item.media.fileName}" to Media Gallery.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Media Gallery ({items.length})
            </h2>
            <p className="text-xs text-[#AAA1AC]">
              All images ({imageCount}) and videos ({videoCount}) processed or attached across Auto-Responder, Broadcast, Scheduler, and Resend actions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBox((v) => !v)}
            className="cuyara-btn-interactive inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-3.5 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] shrink-0 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showAddBox ? 'Close Uploader' : 'Add Media'}</span>
          </button>
        </div>

        {showAddBox && (
          <form
            onSubmit={handleSaveManualMedia}
            className="rounded-xl border border-[#E92E9A]/40 bg-[#09090B]/90 p-4 space-y-3"
          >
            <MediaAttachmentPicker
              value={draftMedia}
              onChange={setDraftMedia}
              label="Upload Foto / Gambar / Video atau Masukkan URL Media"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="mg-add-account" className="block text-xs font-medium text-[#AAA1AC]">
                  Bound Account
                </label>
                <select
                  id="mg-add-account"
                  value={draftAccountId}
                  onChange={(e) => setDraftAccountId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                >
                  <option value="ALL">All Accounts</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mg-add-caption" className="block text-xs font-medium text-[#AAA1AC]">
                  Caption (optional)
                </label>
                <input
                  id="mg-add-caption"
                  type="text"
                  value={draftCaption}
                  onChange={(e) => setDraftCaption(e.target.value)}
                  placeholder="Optional caption when resending..."
                  className="mt-1 w-full rounded-lg border border-[#302833] bg-[#141217] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!draftMedia}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg bg-[#35C98A] px-4 py-1.5 text-xs font-semibold text-[#09090B] disabled:opacity-45"
              >
                <span>Save to Media Gallery</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAA1AC]"
              aria-hidden="true"
            />
            <label htmlFor="media-gallery-search" className="sr-only">
              Search media gallery
            </label>
            <input
              id="media-gallery-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search filename, caption, source, or JID..."
              className="w-full rounded-lg border border-[#302833] bg-[#09090B] pl-9 pr-3 py-2 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/50 focus:border-[#E92E9A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#302833] bg-[#09090B] p-0.5 text-xs">
              {(
                [
                  { id: 'ALL', label: `All (${items.length})` },
                  { id: 'IMAGE', label: `Images (${imageCount})` },
                  { id: 'VIDEO', label: `Videos (${videoCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    kindFilter === tab.id
                      ? 'bg-[#E92E9A] text-[#F6F2F6]'
                      : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <label htmlFor="media-source-filter" className="sr-only">
              Filter by source
            </label>
            <select
              id="media-source-filter"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'ALL' | MediaSourceCategory)}
              className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
            >
              <option value="ALL">All Sources</option>
              <option value="AUTO_RESPONDER">Auto-Responder</option>
              <option value="BROADCAST">Broadcast</option>
              <option value="SCHEDULER">Scheduler</option>
              <option value="RESEND">Resent</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>
        </div>

        {statusBanner && (
          <p className="flex items-center gap-2 rounded-lg border border-[#35C98A]/40 bg-[#35C98A]/10 px-3 py-2 text-xs font-medium text-[#35C98A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusBanner}</span>
          </p>
        )}
      </section>

      {/* Media Grid */}
      {filteredItems.length === 0 ? (
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#302833] bg-[#09090B] text-[#E92E9A]">
            <ImageIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
            No media attachments found
          </h3>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#AAA1AC]">
            Attach photos or videos in Auto-Responder rules, Broadcast templates, Scheduled tasks, or click <strong className="text-[#F6F2F6]">Add Media</strong> above to inspect, download, or resend them here.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const isVideo = item.media.kind === 'VIDEO';
            const boundAcc = accounts.find((a) => a.id === item.accountId);
            const isDeletable = !item.id.startsWith('cfg_') && Boolean(onDeleteMediaHistoryItem);

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#302833] bg-[#141217]"
              >
                {/* Visual Media Preview */}
                <div className="relative aspect-video w-full bg-[#09090B] border-b border-[#302833] overflow-hidden">
                  {isVideo ? (
                    <video
                      src={item.media.sourceUrl}
                      controls
                      preload="metadata"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <>
                      <img
                        src={item.media.sourceUrl}
                        alt={item.media.fileName}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        aria-label={`Preview ${item.media.fileName}`}
                        className="absolute bottom-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#302833] bg-[#09090B]/85 text-[#F6F2F6] hover:border-[#E92E9A]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}

                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded border border-[#302833] bg-[#09090B]/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F6F2F6]">
                      {isVideo ? (
                        <Video className="h-3 w-3 text-[#35C98A]" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-3 w-3 text-[#E92E9A]" aria-hidden="true" />
                      )}
                      <span>{item.media.kind}</span>
                    </span>
                    <span className="rounded border border-[#E92E9A]/40 bg-[#09090B]/90 px-2 py-0.5 text-[10px] font-medium text-[#F44BAA]">
                      {SOURCE_LABELS[item.source]}
                    </span>
                  </div>
                </div>

                {/* Metadata */}
                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate font-mono text-xs font-semibold text-[#F6F2F6]">
                        {item.media.fileName}
                      </h3>
                      {item.media.sizeBytes > 0 && (
                        <span className="shrink-0 font-mono text-[10px] text-[#AAA1AC] tabular-nums">
                          {formatBytes(item.media.sizeBytes)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#AAA1AC]">
                      Source: <span className="text-[#F6F2F6]">{item.sourceLabel}</span>
                    </p>
                    <p className="truncate font-mono text-[11px] text-[#AAA1AC]">
                      Account: {boundAcc?.label ?? item.accountId}
                      {item.targetJid ? ` · ${item.targetJid}` : ''}
                    </p>
                    {item.caption && (
                      <p className="line-clamp-2 rounded border border-[#302833]/80 bg-[#09090B] px-2.5 py-1.5 text-[11px] text-[#F6F2F6]">
                        {item.caption}
                      </p>
                    )}
                    {item.processedAtMs > 0 && (
                      <p className="font-mono text-[10px] text-[#AAA1AC]">
                        Processed: {formatIndonesianDateTime(item.processedAtMs)}
                      </p>
                    )}
                  </div>

                  {/* Card Actions: Download & Resend */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      aria-label={`Download ${item.media.fileName}`}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#35C98A]/60"
                    >
                      <Download className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openResendModal(item)}
                      aria-label={`Resend ${item.media.fileName}`}
                      className="cuyara-btn-interactive inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#E92E9A] px-3 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resend</span>
                    </button>
                    {isDeletable && (
                      <button
                        type="button"
                        onClick={() => onDeleteMediaHistoryItem?.(item.id)}
                        aria-label={`Delete ${item.media.fileName} from history`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F06476]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Resend Media Dialog */}
      {resendTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resend-media-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <form
            onSubmit={handleSubmitResend}
            className="w-full max-w-md rounded-xl border border-[#302833] bg-[#141217] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="resend-media-title" className="font-display text-base font-semibold text-[#F6F2F6]">
                Resend Media Attachment
              </h3>
              <button
                type="button"
                onClick={() => setResendTarget(null)}
                aria-label="Close resend modal"
                className="text-[#AAA1AC] hover:text-[#F6F2F6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-[#302833] bg-[#09090B] p-2.5">
              <div className="h-12 w-16 shrink-0 overflow-hidden rounded border border-[#302833]">
                {resendTarget.media.kind === 'VIDEO' ? (
                  <video src={resendTarget.media.sourceUrl} muted className="h-full w-full object-cover" />
                ) : (
                  <img
                    src={resendTarget.media.sourceUrl}
                    alt={resendTarget.media.fileName}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 text-xs">
                <p className="truncate font-mono font-semibold text-[#F6F2F6]">
                  {resendTarget.media.fileName}
                </p>
                <p className="text-[11px] text-[#AAA1AC]">{resendTarget.media.kind}</p>
              </div>
            </div>

            <div>
              <label htmlFor="resend-account" className="block text-xs font-medium text-[#AAA1AC]">
                Sending Account
              </label>
              <select
                id="resend-account"
                value={resendAccountId}
                onChange={(e) => setResendAccountId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.label} ({acc.state})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="resend-jid" className="block text-xs font-medium text-[#AAA1AC]">
                Target Chat / Group JID or Phone Number
              </label>
              <input
                id="resend-jid"
                type="text"
                value={resendJid}
                onChange={(e) => setResendJid(e.target.value)}
                placeholder="6281200001111@s.whatsapp.net"
                className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="resend-caption" className="block text-xs font-medium text-[#AAA1AC]">
                Caption (optional)
              </label>
              <textarea
                id="resend-caption"
                rows={2}
                value={resendCaption}
                onChange={(e) => setResendCaption(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
              />
            </div>

            {resendError && (
              <p role="alert" className="text-xs font-medium text-[#F06476]">
                {resendError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResendTarget(null)}
                className="min-h-[38px] rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-1.5 text-xs font-medium text-[#F6F2F6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E92E9A] px-4 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resend Now</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.media.fileName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-xl border border-[#302833] bg-[#141217] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-4 px-1">
              <span className="truncate font-mono text-xs text-[#F6F2F6]">
                {lightboxItem.media.fileName}
              </span>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close image preview"
                className="rounded p-1 text-[#AAA1AC] hover:text-[#F6F2F6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <img
              src={lightboxItem.media.sourceUrl}
              alt={lightboxItem.media.fileName}
              className="max-h-[75vh] w-auto rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
