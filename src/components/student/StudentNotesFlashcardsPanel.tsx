import React, { useMemo, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import { computeNextFlashcardReview } from '../../core/studentTools';
import type {
  FlashcardItem,
  SmartNote,
  StudentWorkspaceClientSnapshot,
} from '../../core/studentTypes';
import {
  BookOpen,
  Layers,
  Pin,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';

interface Props {
  mode: 'flashcards' | 'notes';
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onUpsertDeck: (d: { id?: string; title: string; subject?: string; description?: string }) => Promise<void>;
  onDeleteDeck: (id: string) => Promise<void>;
  onUpsertCard: (c: { id?: string; deckId: string; front: string; back: string; hint?: string }) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onReviewCard: (id: string, quality: 0 | 1 | 2 | 3 | 4 | 5) => Promise<void>;
  onUpsertNote: (n: Partial<SmartNote> & { title: string; content: string }) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onRunNoteAiAssist: (
    content: string,
    action: 'SUMMARIZE' | 'CLEANUP' | 'FLASHCARDS'
  ) => Promise<{ configured: boolean; output: string; provider?: string; note: string }>;
}

export const StudentNotesFlashcardsPanel: React.FC<Props> = ({
  mode,
  language,
  snapshot,
  busy,
  onUpsertDeck,
  onDeleteDeck,
  onUpsertCard,
  onDeleteCard,
  onReviewCard,
  onUpsertNote,
  onDeleteNote,
  onRunNoteAiAssist,
}) => {
  const isId = language === 'id';

  // Flashcard state
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    () => snapshot.flashcards.decks[0]?.id ?? ''
  );
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubject, setDeckSubject] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardHint, setCardHint] = useState('');
  const [cardSearch, setCardSearch] = useState('');
  const [studyMode, setStudyMode] = useState(false);
  const [showBack, setShowBack] = useState(false);

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('Umum');
  const [noteTags, setNoteTags] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [noteFav, setNoteFav] = useState(false);
  const [noteSearch, setNoteSearch] = useState('');
  const [noteSubjectFilter, setNoteSubjectFilter] = useState('ALL');
  const [aiPreview, setAiPreview] = useState<{
    output: string;
    note: string;
    configured: boolean;
  } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const activeDeckId =
    snapshot.flashcards.decks.some((d) => d.id === selectedDeckId)
      ? selectedDeckId
      : snapshot.flashcards.decks[0]?.id ?? '';

  const deckCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return snapshot.flashcards.cards.filter((c) => {
      if (activeDeckId && c.deckId !== activeDeckId) return false;
      if (!q) return true;
      return c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q);
    });
  }, [snapshot.flashcards.cards, activeDeckId, cardSearch]);

  const dueCards: FlashcardItem[] = useMemo(() => {
    const now = Date.now();
    return deckCards.filter((c) => c.dueAtMs <= now);
  }, [deckCards]);

  if (mode === 'flashcards') {
    const currentStudyCard = dueCards[0] ?? deckCards[0] ?? null;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#10B981]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                {isId ? 'Flashcard & Spaced Repetition (SM-2)' : 'Flashcards & SM-2 Spaced Repetition'}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {snapshot.flashcards.dueCount} {isId ? 'kartu jatuh tempo hari ini' : 'cards due for review'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!currentStudyCard}
            onClick={() => {
              setStudyMode((v) => !v);
              setShowBack(false);
            }}
            className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-40"
          >
            {studyMode
              ? isId
                ? 'Keluar Mode Belajar'
                : 'Exit Study Mode'
              : isId
                ? `Mulai Belajar (${dueCards.length} Due)`
                : `Start Study (${dueCards.length} Due)`}
          </button>
        </div>

        {studyMode && currentStudyCard ? (
          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-[#10B981]/45 bg-[#0E1523] p-6">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                {isId ? 'Repetisi:' : 'Reps:'} {currentStudyCard.repetitions} · EF:{' '}
                {currentStudyCard.easeFactor} · Interval: {currentStudyCard.intervalDays}h
              </span>
              <span>
                {dueCards.length} {isId ? 'due tersisa' : 'due left'}
              </span>
            </div>

            <div className="min-h-[180px] flex flex-col items-center justify-center rounded-xl border border-[#1E293B] bg-[#070B12] p-6 text-center">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#10B981] mb-2">
                {showBack ? (isId ? 'JAWABAN' : 'ANSWER') : isId ? 'PERTANYAAN' : 'QUESTION'}
              </p>
              <p className="whitespace-pre-wrap text-base font-semibold text-[#F1F5F9]">
                {showBack ? currentStudyCard.back : currentStudyCard.front}
              </p>
              {!showBack && currentStudyCard.hint && (
                <p className="mt-3 text-xs text-[#94A3B8]">Hint: {currentStudyCard.hint}</p>
              )}
            </div>

            {!showBack ? (
              <button
                type="button"
                onClick={() => setShowBack(true)}
                className="w-full rounded-lg border border-[#10B981]/60 bg-[#10B981]/20 py-2.5 text-xs font-bold text-[#F1F5F9]"
              >
                {isId ? 'Balik Kartu (Lihat Jawaban)' : 'Flip Card (Show Answer)'}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { q: 1 as const, label: isId ? 'Lupa' : 'Again', color: 'border-[#FB7185]/50 text-[#FB7185]' },
                    { q: 3 as const, label: isId ? 'Sulit' : 'Hard', color: 'border-[#FBBF24]/50 text-[#FBBF24]' },
                    { q: 4 as const, label: isId ? 'Baik' : 'Good', color: 'border-[#3DD68C]/50 text-[#3DD68C]' },
                    { q: 5 as const, label: isId ? 'Mudah' : 'Easy', color: 'border-[#10B981]/50 text-[#10B981]' },
                  ] as const
                ).map((btn) => {
                  const preview = computeNextFlashcardReview(currentStudyCard, btn.q);
                  return (
                    <button
                      key={btn.q}
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await onReviewCard(currentStudyCard.id, btn.q);
                        setShowBack(false);
                      }}
                      className={`rounded-lg border bg-[#070B12] px-3 py-2 text-xs font-semibold ${btn.color}`}
                    >
                      <div>{btn.label}</div>
                      <div className="text-[10px] opacity-80">+{preview.intervalDays}d</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Decks Column */}
            <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
              <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                {isId ? 'Deck Flashcard' : 'Flashcard Decks'}
              </h4>
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder={isId ? 'Nama deck (mis: Basis Data)' : 'Deck title'}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={deckSubject}
                    onChange={(e) => setDeckSubject(e.target.value)}
                    placeholder={isId ? 'Mata kuliah' : 'Subject'}
                    className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  />
                  <button
                    type="button"
                    disabled={busy || !deckTitle.trim()}
                    onClick={async () => {
                      await onUpsertDeck({ title: deckTitle, subject: deckSubject });
                      setDeckTitle('');
                      setDeckSubject('');
                    }}
                    className="shrink-0 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
                  >
                    + Deck
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {snapshot.flashcards.decks.map((d) => {
                  const selected = d.id === activeDeckId;
                  const count = snapshot.flashcards.cards.filter((c) => c.deckId === d.id).length;
                  return (
                    <div
                      key={d.id}
                      onClick={() => setSelectedDeckId(d.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs ${
                        selected
                          ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#F1F5F9]'
                          : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#F1F5F9]">{d.title}</p>
                        <p className="text-[11px]">
                          {d.subject || '-'} · {count} kartu
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteDeck(d.id);
                        }}
                        className="p-1 text-[#94A3B8] hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cards Column */}
            <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                  {isId ? `Kartu dalam Deck (${deckCards.length})` : `Cards (${deckCards.length})`}
                </h4>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder={isId ? 'Cari kartu...' : 'Search cards...'}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] pl-8 pr-3 py-1.5 text-xs text-[#F1F5F9]"
                  />
                </div>
              </div>

              {activeDeckId ? (
                <div className="grid gap-2 text-xs">
                  <input
                    type="text"
                    value={cardFront}
                    onChange={(e) => setCardFront(e.target.value)}
                    placeholder={isId ? 'Pertanyaan / Istilah (Front)' : 'Front (Question)'}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  />
                  <textarea
                    rows={2}
                    value={cardBack}
                    onChange={(e) => setCardBack(e.target.value)}
                    placeholder={isId ? 'Jawaban / Penjelasan (Back)' : 'Back (Answer)'}
                    className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cardHint}
                      onChange={(e) => setCardHint(e.target.value)}
                      placeholder={isId ? 'Petunjuk / Hint (opsional)' : 'Hint (optional)'}
                      className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      disabled={busy || !cardFront.trim() || !cardBack.trim()}
                      onClick={async () => {
                        await onUpsertCard({
                          deckId: activeDeckId,
                          front: cardFront,
                          back: cardBack,
                          hint: cardHint,
                        });
                        setCardFront('');
                        setCardBack('');
                        setCardHint('');
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#10B981] px-3 py-2 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isId ? 'Tambah Kartu' : 'Add Card'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#FBBF24]">
                  {isId ? 'Buat deck terlebih dahulu di panel kiri.' : 'Create a deck first on the left.'}
                </p>
              )}

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {deckCards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-[#F1F5F9]">{c.front}</p>
                      <p className="text-[#94A3B8]">{c.back}</p>
                      <p className="font-mono text-[10px] text-[#10B981]">
                        EF {c.easeFactor} · Interval {c.intervalDays}d · {c.dueAtMs <= Date.now() ? 'DUE NOW' : 'Scheduled'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteCard(c.id)}
                      className="p-1 text-[#94A3B8] hover:text-[#FB7185]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SMART NOTES MODE
  const subjects = Array.from(new Set(snapshot.notes.notes.map((n) => n.subject).filter(Boolean)));
  const filteredNotes = snapshot.notes.notes.filter((n) => {
    if (noteSubjectFilter !== 'ALL' && n.subject !== noteSubjectFilter) return false;
    const q = noteSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const resetNoteForm = () => {
    setEditingNoteId(undefined);
    setNoteTitle('');
    setNoteSubject('Umum');
    setNoteTags('');
    setNoteContent('');
    setNotePinned(false);
    setNoteFav(false);
    setAiPreview(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Notes List */}
      <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
            <BookOpen className="h-4 w-4 text-[#10B981]" />
            <span>{isId ? `Smart Notes (${filteredNotes.length})` : `Smart Notes (${filteredNotes.length})`}</span>
          </h3>
          <button
            type="button"
            onClick={resetNoteForm}
            className="rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 px-2.5 py-1 text-xs font-semibold text-[#F1F5F9]"
          >
            + {isId ? 'Catatan Baru' : 'New Note'}
          </button>
        </div>

        <div className="flex gap-2 text-xs">
          <input
            type="text"
            value={noteSearch}
            onChange={(e) => setNoteSearch(e.target.value)}
            placeholder={isId ? 'Cari judul, isi, atau tag...' : 'Search notes...'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-[#F1F5F9]"
          />
          <select
            value={noteSubjectFilter}
            onChange={(e) => setNoteSubjectFilter(e.target.value)}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-[#F1F5F9]"
          >
            <option value="ALL">All</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filteredNotes.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                setEditingNoteId(n.id);
                setNoteTitle(n.title);
                setNoteSubject(n.subject);
                setNoteTags(n.tags.join(', '));
                setNoteContent(n.content);
                setNotePinned(n.pinned);
                setNoteFav(n.favorite);
                setAiPreview(null);
              }}
              className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                editingNoteId === n.id
                  ? 'border-[#10B981]/60 bg-[#10B981]/15'
                  : 'border-[#1E293B] bg-[#070B12] hover:border-[#1E293B]/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#F1F5F9]">
                    {n.pinned ? '📌 ' : ''}
                    {n.favorite ? '⭐ ' : ''}
                    {n.title}
                  </p>
                  <p className="text-[11px] text-[#10B981]">
                    {n.subject} · {n.source}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteNote(n.id);
                    if (editingNoteId === n.id) resetNoteForm();
                  }}
                  className="p-1 text-[#94A3B8] hover:text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[#94A3B8]">{n.content}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Note Editor + Non-Destructive Optional Gemini Assist */}
      <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7">
        <div className="grid gap-2 sm:grid-cols-3 text-xs">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder={isId ? 'Judul catatan kuliah' : 'Note title'}
            className="sm:col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-semibold text-[#F1F5F9]"
          />
          <input
            type="text"
            value={noteSubject}
            onChange={(e) => setNoteSubject(e.target.value)}
            placeholder={isId ? 'Mata kuliah' : 'Subject'}
            className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={noteTags}
            onChange={(e) => setNoteTags(e.target.value)}
            placeholder={isId ? 'Tag (pisah koma, mis: uts, bab1)' : 'Tags (comma-separated)'}
            className="flex-1 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-[#F1F5F9]"
          />
          <button
            type="button"
            onClick={() => setNotePinned((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
              notePinned ? 'border-[#10B981] bg-[#10B981]/20 text-[#F1F5F9]' : 'border-[#1E293B] text-[#94A3B8]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" /> Pin
          </button>
          <button
            type="button"
            onClick={() => setNoteFav((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
              noteFav ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#FBBF24]' : 'border-[#1E293B] text-[#94A3B8]'
            }`}
          >
            <Star className="h-3.5 w-3.5" /> Fav
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}• `)}
            className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            + Bullet
          </button>
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}## Subjudul\n`)}
            className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            + Heading
          </button>
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}[ ] `)}
            className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            + Checklist
          </button>
        </div>

        <textarea
          rows={10}
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder={isId ? 'Tulis catatan belajar offline di sini...' : 'Write offline study notes here...'}
          className="w-full rounded-xl border border-[#1E293B] bg-[#070B12] p-3 text-xs leading-relaxed text-[#F1F5F9]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !noteContent.trim()}
              onClick={async () => {
                await onUpsertNote({
                  id: editingNoteId,
                  title: noteTitle || noteContent.slice(0, 48) || 'Catatan Kuliah',
                  subject: noteSubject,
                  tags: noteTags
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                  content: noteContent,
                  pinned: notePinned,
                  favorite: noteFav,
                });
              }}
              className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              {editingNoteId
                ? isId
                  ? 'Perbarui Catatan'
                  : 'Update Note'
                : isId
                  ? 'Simpan Catatan Offline'
                  : 'Save Note Offline'}
            </button>
          </div>

          {/* Optional Non-Destructive Gemini Assist */}
          <div className="flex flex-wrap gap-1.5">
            {(['SUMMARIZE', 'CLEANUP', 'FLASHCARDS'] as const).map((act) => (
              <button
                key={act}
                type="button"
                disabled={aiBusy || !noteContent.trim()}
                onClick={async () => {
                  setAiBusy(true);
                  try {
                    const res = await onRunNoteAiAssist(noteContent, act);
                    setAiPreview({
                      output: res.output,
                      note: res.note,
                      configured: res.configured,
                    });
                  } finally {
                    setAiBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 text-[11px] font-semibold text-[#F1F5F9] hover:border-[#10B981]/60 disabled:opacity-45"
              >
                {aiBusy ? <RotateCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 text-[#10B981]" />}
                <span>
                  {act === 'SUMMARIZE'
                    ? isId
                      ? 'Ringkas AI'
                      : 'AI Summary'
                    : act === 'CLEANUP'
                      ? isId
                        ? 'Rapikan AI'
                        : 'AI Cleanup'
                      : 'AI Q/A'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {aiPreview && (
          <div className="space-y-2 rounded-xl border border-[#10B981]/40 bg-[#070B12] p-4 text-xs">
            <p className="font-semibold text-[#10B981]">
              ✨ Preview Bantuan AI (Non-Destruktif — catatan asli aman)
            </p>
            <p className="text-[11px] text-[#94A3B8]">{aiPreview.note}</p>
            {aiPreview.output && (
              <>
                <pre className="whitespace-pre-wrap rounded-lg border border-[#1E293B] bg-[#0E1523] p-3 text-xs text-[#F1F5F9]">
                  {aiPreview.output}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setNoteContent((c) => `${c}\n\n--- Ringkasan AI ---\n${aiPreview.output}`)
                    }
                    className="rounded-md border border-[#3DD68C]/50 bg-[#3DD68C]/15 px-2.5 py-1 font-semibold text-[#3DD68C]"
                  >
                    {isId ? 'Sisipkan ke Catatan' : 'Append to Note'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpsertNote({
                        title: `[AI] ${noteTitle || 'Catatan Ringkasan'}`,
                        subject: noteSubject,
                        content: aiPreview.output,
                        tags: ['ai-assist'],
                      })
                    }
                    className="rounded-md border border-[#10B981]/50 bg-[#10B981]/15 px-2.5 py-1 font-semibold text-[#F1F5F9]"
                  >
                    {isId ? 'Simpan sebagai Catatan Baru' : 'Save as New Note'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
