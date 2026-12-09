import React, { useId, useState } from 'react';
import type { MediaAttachment, MediaKind } from '../core/types';
import { Image as ImageIcon, Video, Upload, Link2, Trash2 } from 'lucide-react';

interface MediaAttachmentPickerProps {
  value: MediaAttachment | null;
  onChange: (next: MediaAttachment | null) => void;
  label?: string;
}

const MAX_INLINE_IMAGE_BYTES = 512 * 1024; // 512 KB persisted cleanly in localStorage

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MediaAttachmentPicker: React.FC<MediaAttachmentPickerProps> = ({
  value,
  onChange,
  label = 'Lampiran Foto / Gambar / Video (Opsional)',
}) => {
  const fileInputId = useId();
  const urlInputId = useId();
  const [mode, setMode] = useState<'FILE' | 'URL'>('FILE');
  const [urlDraft, setUrlDraft] = useState('');
  const [urlKind, setUrlKind] = useState<MediaKind>('IMAGE');
  const [mediaError, setMediaError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setMediaError('Format file harus berupa foto/gambar (JPG, PNG, WebP) atau video (MP4, WebM).');
      return;
    }

    const kind: MediaKind = isVideo ? 'VIDEO' : 'IMAGE';
    if (isImage && file.size <= MAX_INLINE_IMAGE_BYTES) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onChange({
            kind,
            fileName: file.name,
            mimeType: file.type || 'image/png',
            sizeBytes: file.size,
            sourceUrl: reader.result,
          });
        }
      };
      reader.onerror = () => {
        setMediaError('Gagal membaca file gambar.');
      };
      reader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    onChange({
      kind,
      fileName: file.name,
      mimeType: file.type || (kind === 'VIDEO' ? 'video/mp4' : 'image/jpeg'),
      sizeBytes: file.size,
      sourceUrl: objectUrl,
    });
  };

  const handleAttachUrl = () => {
    setMediaError(null);
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setMediaError('Masukkan URL gambar atau video yang valid (https://...).');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setMediaError('URL harus dimulai dengan https://, http://, atau path lokal /...');
      return;
    }
    const guessedName = trimmed.split('/').pop()?.split('?')[0] || (urlKind === 'VIDEO' ? 'video.mp4' : 'image.jpg');
    onChange({
      kind: urlKind,
      fileName: guessedName,
      mimeType: urlKind === 'VIDEO' ? 'video/mp4' : 'image/jpeg',
      sizeBytes: 0,
      sourceUrl: trimmed,
    });
    setUrlDraft('');
  };

  return (
    <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#94A3B8]">{label}</span>
        <div className="inline-flex rounded-md border border-[#1E293B] bg-[#0E1523] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode('FILE')}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium ${
              mode === 'FILE'
                ? 'bg-[#10B981] text-[#052E16]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>File</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('URL')}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium ${
              mode === 'URL'
                ? 'bg-[#10B981] text-[#052E16]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Link2 className="h-3 w-3" aria-hidden="true" />
            <span>URL</span>
          </button>
        </div>
      </div>

      {!value && mode === 'FILE' && (
        <div>
          <label
            htmlFor={fileInputId}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#1E293B] bg-[#0E1523] px-3 py-2.5 text-xs text-[#94A3B8] hover:border-[#10B981]/60 hover:text-[#F1F5F9]"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            <Video className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            <span>Pilih Foto / Gambar / Video dari perangkat</span>
          </label>
          <input
            id={fileInputId}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>
      )}

      {!value && mode === 'URL' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label="Jenis media URL"
            value={urlKind}
            onChange={(e) => setUrlKind(e.target.value as MediaKind)}
            className="rounded-lg border border-[#1E293B] bg-[#0E1523] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
          >
            <option value="IMAGE">Foto / Gambar</option>
            <option value="VIDEO">Video</option>
          </select>
          <input
            id={urlInputId}
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/promo.jpg atau .mp4"
            className="flex-1 rounded-lg border border-[#1E293B] bg-[#0E1523] px-3 py-1.5 font-mono text-xs text-[#F1F5F9] placeholder-[#94A3B8]/40 focus:border-[#10B981] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAttachUrl}
            className="rounded-lg border border-[#10B981]/60 bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:bg-[#10B981]/20 whitespace-nowrap"
          >
            Pasang URL
          </button>
        </div>
      )}

      {value && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#1E293B] bg-[#0E1523] p-2.5 sm:flex-row sm:items-center">
          <div className="h-20 w-28 shrink-0 overflow-hidden rounded border border-[#1E293B] bg-[#070B12] flex items-center justify-center">
            {value.kind === 'VIDEO' ? (
              <video
                src={value.sourceUrl}
                controls
                muted
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={value.sourceUrl}
                alt={value.fileName}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              {value.kind === 'VIDEO' ? (
                <Video className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              )}
              <span className="font-semibold text-[#F1F5F9]">
                {value.kind === 'VIDEO' ? 'Video' : 'Foto / Gambar'}
              </span>
              {value.sizeBytes > 0 && (
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  ({formatBytes(value.sizeBytes)})
                </span>
              )}
            </div>
            <p className="truncate font-mono text-[11px] text-[#94A3B8]">{value.fileName}</p>
            {value.sourceUrl.startsWith('blob:') && (
              <p className="text-[11px] text-[#FBBF24]">
                Pratinjau sesi aktif (file besar/video tidak disimpan permanen di cache browser).
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Hapus lampiran media"
            className="inline-flex min-h-[32px] items-center gap-1 self-start rounded-md border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-xs text-[#FB7185] hover:border-[#FB7185]/60 sm:self-center"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus</span>
          </button>
        </div>
      )}

      {mediaError && (
        <p role="alert" className="text-xs font-medium text-[#FB7185]">
          {mediaError}
        </p>
      )}
    </div>
  );
};
