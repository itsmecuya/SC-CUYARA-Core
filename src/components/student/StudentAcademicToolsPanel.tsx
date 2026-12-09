import React, { useMemo, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import {
  analyzeTextMetrics,
  calculateGpaSummary,
  evaluateScientificExpression,
  findAndReplaceText,
  formatAcademicCitation,
  transformTextUtility,
  type AngleMode,
  type CitationInput,
  type CitationSourceType,
  type CitationStyle,
  type GpaCourseEntry,
  type GpaGradeScaleEntry,
  type TextTransformAction,
} from '../../core/studentTools';
import type { StudentWorkspaceClientSnapshot } from '../../core/studentTypes';
import {
  Calculator,
  Copy,
  FileText,
  GraduationCap,
  Plus,
  Quote,
  Trash2,
} from 'lucide-react';

interface Props {
  mode: 'calculator' | 'gpa' | 'citations' | 'text-tools';
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onEvaluateCalc: (expr: string, angleMode: AngleMode) => Promise<void>;
  onClearCalc: () => Promise<void>;
  onUpdateGpa: (input: {
    scale?: GpaGradeScaleEntry[];
    courses?: GpaCourseEntry[];
    targetGpa?: number | null;
  }) => Promise<void>;
  onAddCitation: (input: CitationInput) => Promise<void>;
  onDeleteCitation: (id: string) => Promise<void>;
  onUpsertTemplate: (input: { name: string; category?: string; content: string }) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSaveTextToNote: (title: string, content: string) => Promise<void>;
  onOpenPdfConverter?: () => void;
}

const CALC_BUTTONS = [
  'sin(', 'cos(', 'tan(', '(', ')',
  'asin(', 'acos(', 'atan(', 'sqrt(', '^',
  'ln(', 'log(', 'pi', 'e', '!',
  '7', '8', '9', '/', 'abs(',
  '4', '5', '6', '*', '%',
  '1', '2', '3', '-', 'cbrt(',
  '0', '.', 'floor(', '+', 'round(',
];

export const StudentAcademicToolsPanel: React.FC<Props> = ({
  mode,
  language,
  snapshot,
  busy,
  onEvaluateCalc,
  onClearCalc,
  onUpdateGpa,
  onAddCitation,
  onDeleteCitation,
  onUpsertTemplate,
  onDeleteTemplate,
  onSaveTextToNote,
  onOpenPdfConverter,
}) => {
  const isId = language === 'id';

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('sin(30) + sqrt(16)');
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const liveCalcPreview = useMemo(
    () => evaluateScientificExpression(calcExpr, angleMode),
    [calcExpr, angleMode]
  );

  // GPA state
  const [gpaCourses, setGpaCourses] = useState<GpaCourseEntry[]>(snapshot.gpa.courses);
  const [gpaScale, setGpaScale] = useState<GpaGradeScaleEntry[]>(snapshot.gpa.scale);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCredits, setNewCourseCredits] = useState(3);
  const [newCourseGrade, setNewCourseGrade] = useState(snapshot.gpa.scale[0]?.letter || 'A');
  const [newCourseSem, setNewCourseSem] = useState('Semester 1');
  const [showScaleEditor, setShowScaleEditor] = useState(false);

  const liveGpa = useMemo(
    () => calculateGpaSummary(gpaCourses, gpaScale),
    [gpaCourses, gpaScale]
  );

  // Citation state
  const [citStyle, setCitStyle] = useState<CitationStyle>('APA');
  const [citType, setCitType] = useState<CitationSourceType>('JOURNAL');
  const [citAuthors, setCitAuthors] = useState('');
  const [citTitle, setCitTitle] = useState('');
  const [citYear, setCitYear] = useState('2025');
  const [citVenue, setCitVenue] = useState('');
  const [citVol, setCitVol] = useState('');
  const [citIssue, setCitIssue] = useState('');
  const [citPages, setCitPages] = useState('');
  const [citUrl, setCitUrl] = useState('');
  const [citDoi, setCitDoi] = useState('');
  const [citAccessed, setCitAccessed] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const citInput: CitationInput = {
    style: citStyle,
    sourceType: citType,
    authors: citAuthors
      .split(';')
      .map((a) => a.trim())
      .filter(Boolean),
    title: citTitle,
    year: citYear,
    publisherOrJournal: citVenue,
    volume: citVol,
    issue: citIssue,
    pages: citPages,
    url: citUrl,
    doi: citDoi,
    accessedDate: citAccessed,
  };

  let citLivePreview = '';
  let citError = '';
  try {
    if (citTitle.trim()) {
      citLivePreview = formatAcademicCitation(citInput);
    }
  } catch (err) {
    citError = err instanceof Error ? err.message : 'Format sitasi tidak valid';
  }

  // Text & Document Toolkit state
  const [workText, setWorkText] = useState('');
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSens, setCaseSens] = useState(false);
  const [replaceNotice, setReplaceNotice] = useState('');
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState('Akademik');

  const metrics = useMemo(() => analyzeTextMetrics(workText), [workText]);

  const copyTextSafe = async (txt: string, marker: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedId(marker);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure in headless preview
    }
  };

  if (mode === 'calculator') {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
              <Calculator className="h-4 w-4 text-[#10B981]" />
              <span>{isId ? 'Kalkulator Ilmiah Aman (Tanpa eval)' : 'Safe Scientific Calculator'}</span>
            </h3>
            <div className="flex gap-1 rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5 text-xs">
              {(['DEG', 'RAD'] as AngleMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAngleMode(m)}
                  className={`rounded px-2.5 py-1 font-mono font-bold ${
                    angleMode === m ? 'bg-[#10B981] text-[#052E16]' : 'text-[#94A3B8]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#070B12] p-4 space-y-2">
            <input
              type="text"
              value={calcExpr}
              onChange={(e) => setCalcExpr(e.target.value)}
              placeholder="Contoh: (2 + 3)^2 * sin(30) + 5!"
              className="w-full bg-transparent font-mono text-base text-[#F1F5F9] focus:outline-none"
            />
            <div className="flex items-center justify-between border-t border-[#1E293B] pt-2">
              <span className="font-mono text-xs text-[#94A3B8]">
                {liveCalcPreview.ok ? '= ' : '⚠️ '}
              </span>
              <span
                className={`font-mono text-xl font-extrabold ${
                  liveCalcPreview.ok ? 'text-[#3DD68C]' : 'text-[#FB7185] text-xs'
                }`}
              >
                {liveCalcPreview.ok ? liveCalcPreview.formatted : liveCalcPreview.error}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-xs">
            {CALC_BUTTONS.map((btn) => (
              <button
                key={btn}
                type="button"
                onClick={() => setCalcExpr((prev) => `${prev}${btn}`)}
                className="rounded-lg border border-[#1E293B] bg-[#131D2E] py-2 font-mono font-semibold text-[#F1F5F9] hover:border-[#10B981]/60"
              >
                {btn}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCalcExpr('')}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-4 py-2 text-xs font-semibold text-[#94A3B8]"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCalcExpr((prev) => prev.slice(0, -1))}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-4 py-2 text-xs font-semibold text-[#94A3B8]"
            >
              ⌫
            </button>
            <button
              type="button"
              disabled={busy || !liveCalcPreview.ok}
              onClick={() => void onEvaluateCalc(calcExpr, angleMode)}
              className="flex-1 rounded-lg bg-[#10B981] py-2 text-xs font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
            >
              {isId ? 'Hitung & Simpan ke Riwayat' : 'Evaluate & Save'}
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
              {isId ? `Riwayat (${snapshot.calcHistory.history.length})` : `History (${snapshot.calcHistory.history.length})`}
            </h4>
            <button
              type="button"
              disabled={busy || snapshot.calcHistory.history.length === 0}
              onClick={() => void onClearCalc()}
              className="text-xs text-[#FB7185] hover:underline disabled:opacity-40"
            >
              {isId ? 'Bersihkan' : 'Clear'}
            </button>
          </div>
          <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
            {snapshot.calcHistory.history.map((h) => (
              <div
                key={h.id}
                onClick={() => {
                  setCalcExpr(h.expression);
                  setAngleMode(h.angleMode);
                }}
                className="cursor-pointer rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs hover:border-[#10B981]/50"
              >
                <p className="font-mono text-[#94A3B8]">
                  [{h.angleMode}] {h.expression}
                </p>
                <p className="font-mono text-sm font-bold text-[#3DD68C]">= {h.formatted}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'gpa') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <p className="text-xs text-[#94A3B8]">{isId ? 'IPK Kumulatif' : 'Cumulative GPA'}</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#3DD68C]">
              {liveGpa.gpa.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <p className="text-xs text-[#94A3B8]">{isId ? 'Total SKS / Kredit' : 'Total Credits'}</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#F1F5F9]">
              {liveGpa.totalCredits}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
            <p className="text-xs text-[#94A3B8]">{isId ? 'Rumus & Mutu' : 'Formula & Quality Pts'}</p>
            <p className="mt-1 text-xs font-mono text-[#10B981]">{liveGpa.explanation}</p>
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
              <GraduationCap className="h-4 w-4 text-[#10B981]" />
              <span>{isId ? 'Daftar Mata Kuliah & Nilai' : 'Courses & Grades'}</span>
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowScaleEditor((v) => !v)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs text-[#94A3B8]"
              >
                {isId ? 'Edit Skala Nilai' : 'Edit Grade Scale'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateGpa({ courses: gpaCourses, scale: gpaScale })}
                className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#052E16] hover:bg-[#34D399]"
              >
                {isId ? 'Simpan Permanen' : 'Save GPA Data'}
              </button>
            </div>
          </div>

          {showScaleEditor && (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 sm:grid-cols-5 text-xs">
              {gpaScale.map((sc, idx) => (
                <label key={sc.letter} className="flex items-center gap-1.5">
                  <span className="w-8 font-mono font-bold text-[#10B981]">{sc.letter}</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="4.5"
                    value={sc.points}
                    onChange={(e) => {
                      const next = [...gpaScale];
                      next[idx] = { ...sc, points: Number(e.target.value) };
                      setGpaScale(next);
                    }}
                    className="w-full rounded border border-[#1E293B] bg-[#0E1523] px-2 py-1 text-[#F1F5F9]"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-5 text-xs">
            <input
              type="text"
              value={newCourseName}
              onChange={(e) => setNewCourseName(e.target.value)}
              placeholder={isId ? 'Nama mata kuliah' : 'Course name'}
              className="sm:col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={newCourseCredits}
              onChange={(e) => setNewCourseCredits(Number(e.target.value))}
              placeholder="SKS"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <div className="flex gap-2">
              <select
                value={newCourseGrade}
                onChange={(e) => setNewCourseGrade(e.target.value)}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
              >
                {gpaScale.map((s) => (
                  <option key={s.letter} value={s.letter}>
                    {s.letter} ({s.points})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newCourseSem}
                onChange={(e) => setNewCourseSem(e.target.value)}
                placeholder="Sem"
                className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2 py-2 text-[#F1F5F9]"
              />
            </div>
            <button
              type="button"
              disabled={!newCourseName.trim()}
              onClick={async () => {
                const updated = [
                  ...gpaCourses,
                  {
                    id: `gpa_${Date.now()}`,
                    name: newCourseName.trim(),
                    credits: newCourseCredits,
                    gradeLetter: newCourseGrade,
                    semester: newCourseSem.trim() || 'Semester 1',
                  },
                ];
                setGpaCourses(updated);
                setNewCourseName('');
                await onUpdateGpa({ courses: updated, scale: gpaScale });
              }}
              className="rounded-lg bg-[#3DD68C] px-3 py-2 font-bold text-[#070B12] disabled:opacity-50"
            >
              + Tambah
            </button>
          </div>

          <div className="space-y-1.5">
            {gpaCourses.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#F1F5F9]">{c.name}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {c.semester} · {c.credits} SKS · Nilai: <strong className="text-[#10B981]">{c.gradeLetter}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = gpaCourses.filter((x) => x.id !== c.id);
                    setGpaCourses(updated);
                    await onUpdateGpa({ courses: updated, scale: gpaScale });
                  }}
                  className="p-1 text-[#94A3B8] hover:text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {liveGpa.bySemester.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 text-xs">
              {liveGpa.bySemester.map((sem) => (
                <div
                  key={sem.semester}
                  className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5"
                >
                  <span className="text-[#94A3B8]">{sem.semester}: </span>
                  <strong className="text-[#3DD68C]">IP {sem.gpa.toFixed(2)}</strong> ({sem.credits} SKS)
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'citations') {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 text-xs lg:col-span-6">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
            <Quote className="h-4 w-4 text-[#10B981]" />
            <span>{isId ? 'Generator Sitasi & Daftar Pustaka' : 'Citation & Bibliography Generator'}</span>
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={citStyle}
              onChange={(e) => setCitStyle(e.target.value as CitationStyle)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              <option value="APA">APA 7th</option>
              <option value="IEEE">IEEE</option>
              <option value="MLA">MLA 9th</option>
            </select>
            <select
              value={citType}
              onChange={(e) => setCitType(e.target.value as CitationSourceType)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            >
              <option value="JOURNAL">Journal</option>
              <option value="BOOK">Book</option>
              <option value="WEBSITE">Website</option>
              <option value="CONFERENCE">Conference</option>
              <option value="THESIS">Thesis / Skripsi</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <input
            type="text"
            value={citAuthors}
            onChange={(e) => setCitAuthors(e.target.value)}
            placeholder={isId ? 'Penulis (pisah ; mis: Budi Santoso; Ani Wijaya)' : 'Authors (; separated)'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
          <input
            type="text"
            value={citTitle}
            onChange={(e) => setCitTitle(e.target.value)}
            placeholder={isId ? 'Judul artikel / buku / halaman (wajib)' : 'Source title (required)'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={citYear}
              onChange={(e) => setCitYear(e.target.value)}
              placeholder="Tahun"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={citVenue}
              onChange={(e) => setCitVenue(e.target.value)}
              placeholder="Jurnal / Penerbit"
              className="col-span-2 rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={citVol}
              onChange={(e) => setCitVol(e.target.value)}
              placeholder="Vol"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={citIssue}
              onChange={(e) => setCitIssue(e.target.value)}
              placeholder="Issue/No"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={citPages}
              onChange={(e) => setCitPages(e.target.value)}
              placeholder="Halaman (12-20)"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={citDoi}
              onChange={(e) => setCitDoi(e.target.value)}
              placeholder="DOI (opsional)"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
            <input
              type="text"
              value={citUrl}
              onChange={(e) => setCitUrl(e.target.value)}
              placeholder="URL (opsional)"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-[#F1F5F9]"
            />
          </div>
          <input
            type="text"
            value={citAccessed}
            onChange={(e) => setCitAccessed(e.target.value)}
            placeholder="Tanggal akses (opsional, mis: 6 Des 2026)"
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-[#F1F5F9]"
          />

          {citLivePreview && (
            <div className="rounded-lg border border-[#10B981]/40 bg-[#070B12] p-3 text-xs text-[#F1F5F9]">
              <p className="text-[10px] font-mono text-[#10B981] mb-1">LIVE PREVIEW ({citStyle})</p>
              <p>{citLivePreview}</p>
            </div>
          )}
          {citError && <p className="text-[#FB7185]">{citError}</p>}

          <button
            type="button"
            disabled={busy || !citTitle.trim()}
            onClick={async () => {
              await onAddCitation(citInput);
              setCitTitle('');
            }}
            className="w-full rounded-lg bg-[#10B981] py-2.5 font-bold text-[#052E16] hover:bg-[#34D399] disabled:opacity-50"
          >
            {isId ? 'Simpan ke Daftar Pustaka' : 'Save to Bibliography'}
          </button>
        </div>

        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
              {isId ? `Daftar Pustaka Tersimpan (${snapshot.citations.citations.length})` : `Saved Citations (${snapshot.citations.citations.length})`}
            </h4>
            {snapshot.citations.citations.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  void copyTextSafe(
                    snapshot.citations.citations.map((c) => c.formattedText).join('\n\n'),
                    'all-cit'
                  )
                }
                className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-xs text-[#F1F5F9]"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedId === 'all-cit' ? 'Copied!' : 'Copy All'}</span>
              </button>
            )}
          </div>
          <div className="max-h-[450px] space-y-2 overflow-y-auto pr-1">
            {snapshot.citations.citations.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#10B981]">
                    {c.style} · {c.sourceType}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void copyTextSafe(c.formattedText, c.id)}
                      className="text-[#3DD68C] hover:underline"
                    >
                      {copiedId === c.id ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteCitation(c.id)}
                      className="text-[#94A3B8] hover:text-[#FB7185]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[#F1F5F9] leading-relaxed">{c.formattedText}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // TEXT & DOCUMENT TOOLKIT MODE
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#F1F5F9]">
            <FileText className="h-4 w-4 text-[#10B981]" />
            <span>{isId ? 'Text & Document Toolkit (Offline)' : 'Text & Document Toolkit'}</span>
          </h3>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-[#94A3B8]">
            <span className="rounded bg-[#070B12] px-2 py-1">{metrics.words} kata</span>
            <span className="rounded bg-[#070B12] px-2 py-1">{metrics.characters} kar</span>
            <span className="rounded bg-[#070B12] px-2 py-1">{metrics.paragraphs} par</span>
            <span className="rounded bg-[#070B12] px-2 py-1 text-[#3DD68C]">~{metrics.readingTimeLabel}</span>
          </div>
        </div>

        <textarea
          rows={10}
          value={workText}
          onChange={(e) => setWorkText(e.target.value)}
          placeholder={isId ? 'Tempel atau tulis teks makalah, catatan, atau ringkasan di sini...' : 'Paste or write text here...'}
          className="w-full rounded-xl border border-[#1E293B] bg-[#070B12] p-3 text-xs leading-relaxed text-[#F1F5F9]"
        />

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {(
            [
              ['UPPER', 'UPPERCASE'],
              ['LOWER', 'lowercase'],
              ['TITLE', 'Title Case'],
              ['SENTENCE', 'Sentence case'],
              ['NORMALIZE_SPACE', 'Rapikan Spasi'],
              ['REMOVE_EMPTY_LINES', 'Hapus Baris Kosong'],
              ['DEDUP_LINES', 'Hapus Duplikat'],
              ['SORT_ASC', 'Urut A-Z'],
              ['BULLETS', '• Bullets'],
              ['NUMBERED', '1. Numbered'],
            ] as Array<[TextTransformAction, string]>
          ).map(([act, label]) => (
            <button
              key={act}
              type="button"
              onClick={() => setWorkText((t) => transformTextUtility(t, act))}
              className="rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1.5 font-semibold text-[#F1F5F9] hover:border-[#10B981]/60"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Safe Find & Replace */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#1E293B] bg-[#070B12] p-3 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder={isId ? 'Cari teks...' : 'Find...'}
            className="flex-1 min-w-[120px] rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1.5 text-[#F1F5F9]"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder={isId ? 'Ganti dengan...' : 'Replace with...'}
            className="flex-1 min-w-[120px] rounded border border-[#1E293B] bg-[#0E1523] px-2.5 py-1.5 text-[#F1F5F9]"
          />
          <label className="flex items-center gap-1 text-[11px] text-[#94A3B8]">
            <input
              type="checkbox"
              checked={caseSens}
              onChange={(e) => setCaseSens(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span>Aa</span>
          </label>
          <button
            type="button"
            disabled={!findQuery}
            onClick={() => {
              const res = findAndReplaceText(workText, findQuery, replaceText, {
                caseSensitive: caseSens,
              });
              setWorkText(res.output);
              setReplaceNotice(`${res.replacements} diganti`);
            }}
            className="rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
          >
            Replace All
          </button>
          {replaceNotice && <span className="text-[11px] text-[#3DD68C]">{replaceNotice}</span>}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            disabled={!workText.trim()}
            onClick={() => void copyTextSafe(workText, 'worktext')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-2 font-semibold text-[#F1F5F9] disabled:opacity-45"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copiedId === 'worktext' ? 'Tersalin!' : 'Salin Teks'}</span>
          </button>
          <button
            type="button"
            disabled={busy || !workText.trim()}
            onClick={() => void onSaveTextToNote('Catatan dari Text Toolkit', workText)}
            className="rounded-lg border border-[#3DD68C]/45 bg-[#3DD68C]/15 px-3 py-2 font-semibold text-[#3DD68C] disabled:opacity-45"
          >
            {isId ? 'Simpan ke Smart Notes' : 'Save to Smart Notes'}
          </button>
          {onOpenPdfConverter && (
            <button
              type="button"
              onClick={onOpenPdfConverter}
              className="rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 px-3 py-2 font-semibold text-[#F1F5F9]"
            >
              {isId ? 'Buka Konverter PDF/DOCX →' : 'Open PDF/DOCX Converter →'}
            </button>
          )}
        </div>
      </div>

      {/* Saved Templates */}
      <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-5 text-xs lg:col-span-4">
        <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
          {isId ? `Template Teks (${snapshot.templates.templates.length})` : `Templates (${snapshot.templates.templates.length})`}
        </h4>
        <div className="space-y-2">
          <input
            type="text"
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder={isId ? 'Nama template baru' : 'New template name'}
            className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-[#F1F5F9]"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={tplCat}
              onChange={(e) => setTplCat(e.target.value)}
              placeholder="Kategori"
              className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-[#F1F5F9]"
            />
            <button
              type="button"
              disabled={busy || !tplName.trim() || !workText.trim()}
              onClick={async () => {
                await onUpsertTemplate({ name: tplName, category: tplCat, content: workText });
                setTplName('');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Simpan</span>
            </button>
          </div>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {snapshot.templates.templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[#F1F5F9] truncate">{tpl.name}</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWorkText((t) => (t ? `${t}\n\n${tpl.content}` : tpl.content))}
                    className="text-[#3DD68C] hover:underline"
                  >
                    Sisipkan
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteTemplate(tpl.id)}
                    className="text-[#94A3B8] hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="line-clamp-2 text-[11px] text-[#94A3B8]">{tpl.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
