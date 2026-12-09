// Pure TypeScript academic utilities (zero eval/new Function, non-ICU regex safe for Javet 6.0.4)

export type AngleMode = 'DEG' | 'RAD';

export interface CalcEvaluationResult {
  ok: boolean;
  expression: string;
  angleMode: AngleMode;
  value?: number;
  formatted?: string;
  error?: string;
}

type CalcToken =
  | { type: 'NUM'; value: number }
  | { type: 'ID'; value: string }
  | { type: 'OP'; value: string }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' };

const CALC_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'cbrt',
  'abs',
  'ln',
  'log',
  'log10',
  'log2',
  'exp',
  'floor',
  'ceil',
  'round',
  'fact',
]);

const CALC_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

function factorialSafe(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n) {
    throw new Error('Faktorial hanya berlaku untuk bilangan bulat non-negatif.');
  }
  if (n > 170) {
    throw new Error('Nilai faktorial terlalu besar (maksimal 170!).');
  }
  let acc = 1;
  for (let i = 2; i <= n; i += 1) {
    acc *= i;
  }
  return acc;
}

function tokenizeMathExpression(raw: string): CalcToken[] {
  const expr = raw
    .replace(/\u00d7/g, '*')
    .replace(/\u00f7/g, '/')
    .replace(/\u2212/g, '-')
    .replace(/\u03c0/g, 'pi')
    .replace(/\u221a/g, 'sqrt')
    .trim();

  if (!expr) {
    throw new Error('Ekspresi matematika kosong.');
  }
  if (expr.length > 300) {
    throw new Error('Ekspresi terlalu panjang (maksimal 300 karakter).');
  }

  const tokens: CalcToken[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }

    // Number literal (supports decimals & scientific notation like 1.5e-3)
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < expr.length && expr[i + 1] >= '0' && expr[i + 1] <= '9')) {
      let j = i;
      let hasDot = false;
      while (j < expr.length) {
        const c = expr[j];
        if (c >= '0' && c <= '9') {
          j += 1;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          j += 1;
        } else {
          break;
        }
      }
      if (j < expr.length && (expr[j] === 'e' || expr[j] === 'E')) {
        const expPos = j;
        let k = j + 1;
        if (k < expr.length && (expr[k] === '+' || expr[k] === '-')) {
          k += 1;
        }
        const digitStart = k;
        while (k < expr.length && expr[k] >= '0' && expr[k] <= '9') {
          k += 1;
        }
        if (k > digitStart) {
          j = k;
        } else {
          j = expPos;
        }
      }
      const numStr = expr.slice(i, j);
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        throw new Error(`Angka tidak valid: "${numStr}".`);
      }
      tokens.push({ type: 'NUM', value: val });
      i = j;
      continue;
    }

    // Identifier (function or constant)
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      let j = i + 1;
      while (
        j < expr.length &&
        ((expr[j] >= 'a' && expr[j] <= 'z') ||
          (expr[j] >= 'A' && expr[j] <= 'Z') ||
          (expr[j] >= '0' && expr[j] <= '9') ||
          expr[j] === '_')
      ) {
        j += 1;
      }
      const id = expr.slice(i, j).toLowerCase();
      tokens.push({ type: 'ID', value: id });
      i = j;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^' || ch === '!') {
      tokens.push({ type: 'OP', value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Karakter tidak dikenali dalam ekspresi: "${ch}".`);
  }

  // Insert implicit multiplication (e.g. 2pi, 2(3+4), (1+2)(3+4), pi sin(30))
  const expanded: CalcToken[] = [];
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const cur = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'NUM' ||
        prev.type === 'RPAREN' ||
        (prev.type === 'OP' && prev.value === '!') ||
        (prev.type === 'ID' && prev.value in CALC_CONSTANTS);
      const curStartsValue =
        cur.type === 'NUM' || cur.type === 'LPAREN' || cur.type === 'ID';
      if (prevEndsValue && curStartsValue) {
        expanded.push({ type: 'OP', value: '*' });
      }
    }
    expanded.push(cur);
  }

  if (expanded.length > 256) {
    throw new Error('Ekspresi terlalu kompleks.');
  }
  return expanded;
}

function opPrecedence(op: string): number {
  switch (op) {
    case '+':
    case '-':
      return 1;
    case '*':
    case '/':
    case '%':
      return 2;
    case 'u-':
    case 'u+':
      return 3;
    case '^':
      return 4;
    case '!':
      return 5;
    default:
      return 0;
  }
}

function isRightAssociative(op: string): boolean {
  return op === '^' || op === 'u-' || op === 'u+';
}

export function evaluateScientificExpression(
  expression: string,
  angleMode: AngleMode = 'DEG'
): CalcEvaluationResult {
  const cleanExpr = String(expression ?? '').trim();
  try {
    const tokens = tokenizeMathExpression(cleanExpr);
    type RpnToken =
      | { kind: 'NUM'; value: number }
      | { kind: 'OP'; value: string }
      | { kind: 'FN'; value: string };

    const output: RpnToken[] = [];
    const stack: Array<{ kind: 'OP' | 'FN' | 'LPAREN'; value: string }> = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      const prev = i > 0 ? tokens[i - 1] : null;

      if (tok.type === 'NUM') {
        output.push({ kind: 'NUM', value: tok.value });
        continue;
      }

      if (tok.type === 'ID') {
        if (tok.value in CALC_CONSTANTS) {
          output.push({ kind: 'NUM', value: CALC_CONSTANTS[tok.value] });
        } else if (CALC_FUNCTIONS.has(tok.value)) {
          stack.push({ kind: 'FN', value: tok.value });
        } else {
          throw new Error(`Fungsi atau konstanta tidak dikenal: "${tok.value}".`);
        }
        continue;
      }

      if (tok.type === 'LPAREN') {
        stack.push({ kind: 'LPAREN', value: '(' });
        continue;
      }

      if (tok.type === 'RPAREN') {
        let found = false;
        while (stack.length > 0) {
          const top = stack.pop()!;
          if (top.kind === 'LPAREN') {
            found = true;
            break;
          }
          output.push({ kind: top.kind === 'FN' ? 'FN' : 'OP', value: top.value });
        }
        if (!found) {
          throw new Error('Tanda kurung tutup tidak memiliki pasangan.');
        }
        if (stack.length > 0 && stack[stack.length - 1].kind === 'FN') {
          output.push({ kind: 'FN', value: stack.pop()!.value });
        }
        continue;
      }

      if (tok.type === 'OP') {
        let op = tok.value;
        const isUnaryPosition =
          !prev ||
          prev.type === 'LPAREN' ||
          (prev.type === 'OP' && prev.value !== '!');
        if ((op === '-' || op === '+') && isUnaryPosition) {
          op = op === '-' ? 'u-' : 'u+';
        } else if (op !== '!' && isUnaryPosition) {
          throw new Error(`Operator "${op}" tidak valid di posisi awal.`);
        }

        if (op === '!') {
          output.push({ kind: 'OP', value: '!' });
          continue;
        }

        while (stack.length > 0) {
          const top = stack[stack.length - 1];
          if (top.kind === 'LPAREN') break;
          if (top.kind === 'FN') {
            output.push({ kind: 'FN', value: stack.pop()!.value });
            continue;
          }
          const topPrec = opPrecedence(top.value);
          const curPrec = opPrecedence(op);
          if (
            (!isRightAssociative(op) && topPrec >= curPrec) ||
            (isRightAssociative(op) && topPrec > curPrec)
          ) {
            output.push({ kind: 'OP', value: stack.pop()!.value });
          } else {
            break;
          }
        }
        stack.push({ kind: 'OP', value: op });
      }
    }

    while (stack.length > 0) {
      const top = stack.pop()!;
      if (top.kind === 'LPAREN') {
        throw new Error('Tanda kurung buka belum ditutup.');
      }
      output.push({ kind: top.kind === 'FN' ? 'FN' : 'OP', value: top.value });
    }

    const evalStack: number[] = [];
    const toRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
    const fromRad = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

    for (const item of output) {
      if (item.kind === 'NUM') {
        evalStack.push(item.value);
        continue;
      }
      if (item.kind === 'OP') {
        if (item.value === 'u-') {
          if (evalStack.length < 1) throw new Error('Operan negatif kurang.');
          evalStack.push(-evalStack.pop()!);
          continue;
        }
        if (item.value === 'u+') {
          if (evalStack.length < 1) throw new Error('Operan positif kurang.');
          continue;
        }
        if (item.value === '!') {
          if (evalStack.length < 1) throw new Error('Operan faktorial kurang.');
          evalStack.push(factorialSafe(evalStack.pop()!));
          continue;
        }
        if (evalStack.length < 2) {
          throw new Error(`Operan kurang untuk operator "${item.value}".`);
        }
        const b = evalStack.pop()!;
        const a = evalStack.pop()!;
        switch (item.value) {
          case '+':
            evalStack.push(a + b);
            break;
          case '-':
            evalStack.push(a - b);
            break;
          case '*':
            evalStack.push(a * b);
            break;
          case '/':
            if (b === 0) throw new Error('Pembagian dengan nol tidak diizinkan.');
            evalStack.push(a / b);
            break;
          case '%':
            if (b === 0) throw new Error('Modulo dengan nol tidak diizinkan.');
            evalStack.push(a % b);
            break;
          case '^':
            evalStack.push(Math.pow(a, b));
            break;
          default:
            throw new Error(`Operator tidak didukung: ${item.value}`);
        }
        continue;
      }

      if (item.kind === 'FN') {
        if (evalStack.length < 1) {
          throw new Error(`Argumen hilang untuk fungsi "${item.value}".`);
        }
        const x = evalStack.pop()!;
        let res: number;
        switch (item.value) {
          case 'sin': {
            const r = Math.sin(toRad(x));
            res = Math.abs(r) < 1e-15 ? 0 : r;
            break;
          }
          case 'cos': {
            const r = Math.cos(toRad(x));
            res = Math.abs(r) < 1e-15 ? 0 : r;
            break;
          }
          case 'tan': {
            const c = Math.cos(toRad(x));
            if (Math.abs(c) < 1e-14) {
              throw new Error('Nilai tan() tidak terdefinisi pada sudut ini.');
            }
            const r = Math.tan(toRad(x));
            res = Math.abs(r) < 1e-15 ? 0 : r;
            break;
          }
          case 'asin':
            if (x < -1 || x > 1) throw new Error('Domain asin() harus antara -1 dan 1.');
            res = fromRad(Math.asin(x));
            break;
          case 'acos':
            if (x < -1 || x > 1) throw new Error('Domain acos() harus antara -1 dan 1.');
            res = fromRad(Math.acos(x));
            break;
          case 'atan':
            res = fromRad(Math.atan(x));
            break;
          case 'sqrt':
            if (x < 0) throw new Error('Akar kuadrat bilangan negatif tidak terdefinisi.');
            res = Math.sqrt(x);
            break;
          case 'cbrt':
            res = Math.cbrt(x);
            break;
          case 'abs':
            res = Math.abs(x);
            break;
          case 'ln':
            if (x <= 0) throw new Error('Logaritma natural (ln) membutuhkan angka > 0.');
            res = Math.log(x);
            break;
          case 'log':
          case 'log10':
            if (x <= 0) throw new Error('Logaritma basis 10 (log) membutuhkan angka > 0.');
            res = Math.log10(x);
            break;
          case 'log2':
            if (x <= 0) throw new Error('Logaritma basis 2 (log2) membutuhkan angka > 0.');
            res = Math.log2(x);
            break;
          case 'exp':
            res = Math.exp(x);
            break;
          case 'floor':
            res = Math.floor(x);
            break;
          case 'ceil':
            res = Math.ceil(x);
            break;
          case 'round':
            res = Math.round(x);
            break;
          case 'fact':
            res = factorialSafe(x);
            break;
          default:
            throw new Error(`Fungsi tidak didukung: ${item.value}`);
        }
        evalStack.push(res);
      }
    }

    if (evalStack.length !== 1) {
      throw new Error('Sintaks ekspresi matematika tidak valid.');
    }
    const finalValue = evalStack[0];
    if (!Number.isFinite(finalValue)) {
      throw new Error('Hasil perhitungan melebihi batas angka (Infinity/NaN).');
    }
    const normalized = Math.abs(finalValue) < 1e-15 ? 0 : Number(finalValue.toPrecision(12));
    return {
      ok: true,
      expression: cleanExpr,
      angleMode,
      value: normalized,
      formatted: String(normalized),
    };
  } catch (err) {
    return {
      ok: false,
      expression: cleanExpr,
      angleMode,
      error: err instanceof Error ? err.message : 'Ekspresi tidak valid.',
    };
  }
}

// ── SM-2 Spaced Repetition ────────────────────────────────────────────────────

export interface Sm2CardState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

export interface Sm2ReviewOutcome extends Sm2CardState {
  dueAtMs: number;
  lastReviewedAtMs: number;
}

/**
 * SuperMemo-2 (SM-2) interval scheduling:
 * quality: 0 (Blackout) .. 5 (Perfect recall); <3 resets repetitions to 0.
 */
export function computeNextFlashcardReview(
  prev: Sm2CardState,
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  nowMs = Date.now()
): Sm2ReviewOutcome {
  const q = Math.max(0, Math.min(5, Math.round(quality))) as 0 | 1 | 2 | 3 | 4 | 5;
  const prevEf = Number.isFinite(prev.easeFactor) ? Math.max(1.3, prev.easeFactor) : 2.5;
  const prevReps = Math.max(0, Math.floor(prev.repetitions || 0));
  const prevInterval = Math.max(0, Math.floor(prev.intervalDays || 0));
  const prevLapses = Math.max(0, Math.floor(prev.lapses || 0));

  let repetitions = prevReps;
  let intervalDays = prevInterval;
  let lapses = prevLapses;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
    lapses += 1;
  } else {
    if (prevReps === 0) {
      intervalDays = 1;
    } else if (prevReps === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * prevEf));
    }
    repetitions = prevReps + 1;
  }

  const nextEfRaw = prevEf + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  const easeFactor = Math.max(1.3, Math.round(nextEfRaw * 100) / 100);

  return {
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    dueAtMs: nowMs + intervalDays * 86_400_000,
    lastReviewedAtMs: nowMs,
  };
}

// ── GPA / IPK Calculator ──────────────────────────────────────────────────────

export interface GpaGradeScaleEntry {
  letter: string;
  points: number;
}

export const DEFAULT_GPA_SCALE: GpaGradeScaleEntry[] = [
  { letter: 'A', points: 4.0 },
  { letter: 'A-', points: 3.7 },
  { letter: 'B+', points: 3.3 },
  { letter: 'B', points: 3.0 },
  { letter: 'B-', points: 2.7 },
  { letter: 'C+', points: 2.3 },
  { letter: 'C', points: 2.0 },
  { letter: 'D', points: 1.0 },
  { letter: 'E', points: 0.0 },
];

export interface GpaCourseEntry {
  id: string;
  name: string;
  credits: number;
  gradeLetter: string;
  semester?: string;
}

export interface GpaCalculationSummary {
  gpa: number;
  totalCredits: number;
  totalQualityPoints: number;
  courseCount: number;
  explanation: string;
  bySemester: Array<{ semester: string; gpa: number; credits: number; courses: number }>;
}

export function calculateGpaSummary(
  courses: GpaCourseEntry[],
  scale: GpaGradeScaleEntry[] = DEFAULT_GPA_SCALE
): GpaCalculationSummary {
  const scaleMap = new Map<string, number>();
  for (const s of scale) {
    const key = String(s.letter || '').trim().toUpperCase();
    if (key && Number.isFinite(s.points) && s.points >= 0) {
      scaleMap.set(key, s.points);
    }
  }

  let totalCredits = 0;
  let totalQualityPoints = 0;
  let counted = 0;
  const semMap = new Map<string, { credits: number; qp: number; courses: number }>();

  for (const c of courses) {
    const credits = Number(c.credits);
    const pts = scaleMap.get(String(c.gradeLetter || '').trim().toUpperCase());
    if (!Number.isFinite(credits) || credits <= 0 || pts === undefined) continue;
    const qp = credits * pts;
    totalCredits += credits;
    totalQualityPoints += qp;
    counted += 1;

    const sem = String(c.semester || 'Umum').trim() || 'Umum';
    const cur = semMap.get(sem) ?? { credits: 0, qp: 0, courses: 0 };
    cur.credits += credits;
    cur.qp += qp;
    cur.courses += 1;
    semMap.set(sem, cur);
  }

  const gpa = totalCredits > 0 ? Math.round((totalQualityPoints / totalCredits) * 100) / 100 : 0;
  const roundedQp = Math.round(totalQualityPoints * 100) / 100;
  const explanation =
    totalCredits > 0
      ? `IPK = Total Mutu (${roundedQp}) / Total SKS (${totalCredits}) = ${gpa.toFixed(2)}`
      : 'Tambahkan mata kuliah dengan SKS > 0 dan nilai valid untuk menghitung IPK.';

  const bySemester = Array.from(semMap.entries()).map(([semester, s]) => ({
    semester,
    gpa: s.credits > 0 ? Math.round((s.qp / s.credits) * 100) / 100 : 0,
    credits: s.credits,
    courses: s.courses,
  }));

  return {
    gpa,
    totalCredits,
    totalQualityPoints: roundedQp,
    courseCount: counted,
    explanation,
    bySemester,
  };
}

// ── Citation & Bibliography Generator ─────────────────────────────────────────

export type CitationStyle = 'APA' | 'IEEE' | 'MLA';
export type CitationSourceType = 'BOOK' | 'JOURNAL' | 'WEBSITE' | 'CONFERENCE' | 'THESIS' | 'OTHER';

export interface CitationInput {
  style: CitationStyle;
  sourceType: CitationSourceType;
  authors: string[];
  title: string;
  year?: string;
  publisherOrJournal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  url?: string;
  doi?: string;
  accessedDate?: string;
}

function splitAuthorName(raw: string): { first: string; middle: string[]; last: string } {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean) return { first: '', middle: [], last: '' };
  if (clean.includes(',')) {
    const [lastPart, restPart] = clean.split(',').map((s) => s.trim());
    const restParts = (restPart || '').split(' ').filter(Boolean);
    return {
      first: restParts[0] || '',
      middle: restParts.slice(1),
      last: lastPart || '',
    };
  }
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 1) {
    return { first: '', middle: [], last: parts[0] };
  }
  return {
    first: parts[0],
    middle: parts.slice(1, -1),
    last: parts[parts.length - 1],
  };
}

function formatApaAuthor(raw: string): string {
  const { first, middle, last } = splitAuthorName(raw);
  if (!first && middle.length === 0) return last;
  const initials = [first, ...middle]
    .filter(Boolean)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join(' ');
  return `${last}, ${initials}`;
}

function formatIeeeAuthor(raw: string): string {
  const { first, middle, last } = splitAuthorName(raw);
  if (!first && middle.length === 0) return last;
  const initials = [first, ...middle]
    .filter(Boolean)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join(' ');
  return `${initials} ${last}`;
}

function formatMlaFirstAuthor(raw: string): string {
  const { first, middle, last } = splitAuthorName(raw);
  if (!first && middle.length === 0) return last;
  const given = [first, ...middle].filter(Boolean).join(' ');
  return `${last}, ${given}`;
}

export function formatAcademicCitation(input: CitationInput): string {
  const title = String(input.title ?? '').trim();
  if (!title) {
    throw new Error('Judul sumber sitasi wajib diisi.');
  }
  const authors = (input.authors ?? []).map((a) => a.trim()).filter(Boolean);
  const year = String(input.year ?? '').trim() || 'n.d.';
  const venue = String(input.publisherOrJournal ?? '').trim();
  const vol = String(input.volume ?? '').trim();
  const issue = String(input.issue ?? '').trim();
  const pages = String(input.pages ?? '').trim();
  const doi = String(input.doi ?? '').trim();
  const url = String(input.url ?? '').trim();
  const accessed = String(input.accessedDate ?? '').trim();

  if (input.style === 'APA') {
    const authList = authors.map(formatApaAuthor);
    const authorStr =
      authList.length === 0
        ? ''
        : authList.length === 1
          ? authList[0]
          : authList.length === 2
            ? `${authList[0]}, & ${authList[1]}`
            : `${authList.slice(0, -1).join(', ')}, & ${authList[authList.length - 1]}`;
    const lead = authorStr ? `${authorStr} (${year}). ` : `${title} (${year}). `;
    const titlePart = authorStr ? `${title}. ` : '';
    let venuePart = '';
    if (input.sourceType === 'JOURNAL' && venue) {
      const volIssue = vol ? (issue ? `, ${vol}(${issue})` : `, ${vol}`) : '';
      const pagePart = pages ? `, ${pages}` : '';
      venuePart = `${venue}${volIssue}${pagePart}. `;
    } else if (input.sourceType === 'THESIS') {
      venuePart = venue ? `[Skripsi/Tesis, ${venue}]. ` : '[Skripsi/Tesis]. ';
    } else if (venue) {
      venuePart = `${venue}. `;
    }
    const linkPart = doi
      ? `https://doi.org/${doi.replace(/^https?:\/\/doi\.org\//i, '')}`
      : url
        ? accessed
          ? `Diakses ${accessed}, dari ${url}`
          : url
        : '';
    return `${lead}${titlePart}${venuePart}${linkPart}`.trim();
  }

  if (input.style === 'IEEE') {
    const authList = authors.map(formatIeeeAuthor);
    const authorStr =
      authList.length === 0
        ? ''
        : authList.length <= 2
          ? authList.join(' and ')
          : `${authList.slice(0, -1).join(', ')}, and ${authList[authList.length - 1]}`;
    const quotedTypes = input.sourceType === 'JOURNAL' || input.sourceType === 'CONFERENCE' || input.sourceType === 'WEBSITE';
    const titlePart = quotedTypes ? `"${title},"` : `${title},`;
    const parts: string[] = [];
    if (authorStr) parts.push(`${authorStr},`);
    parts.push(titlePart);
    if (venue) parts.push(`${venue},`);
    if (vol) parts.push(`vol. ${vol},`);
    if (issue) parts.push(`no. ${issue},`);
    if (pages) parts.push(`pp. ${pages},`);
    if (year !== 'n.d.') parts.push(`${year}.`);
    if (doi) parts.push(`doi: ${doi}.`);
    else if (url) parts.push(`[Online]. Available: ${url}${accessed ? ` (accessed ${accessed})` : ''}.`);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  // MLA
  const mlaAuthors =
    authors.length === 0
      ? ''
      : authors.length === 1
        ? `${formatMlaFirstAuthor(authors[0])}.`
        : authors.length === 2
          ? `${formatMlaFirstAuthor(authors[0])}, and ${authors[1]}.`
          : `${formatMlaFirstAuthor(authors[0])}, et al.`;
  const mlaTitle =
    input.sourceType === 'BOOK' || input.sourceType === 'THESIS'
      ? `${title}.`
      : `"${title}."`;
  const parts: string[] = [];
  if (mlaAuthors) parts.push(mlaAuthors);
  parts.push(mlaTitle);
  if (venue) parts.push(`${venue},`);
  if (vol) parts.push(`vol. ${vol},`);
  if (issue) parts.push(`no. ${issue},`);
  if (year !== 'n.d.') parts.push(`${year},`);
  if (pages) parts.push(`pp. ${pages}.`);
  if (doi) parts.push(`https://doi.org/${doi.replace(/^https?:\/\/doi\.org\//i, '')}.`);
  else if (url) parts.push(`${url}.`);
  if (accessed) parts.push(`Accessed ${accessed}.`);
  return parts.join(' ').replace(/,\s*\./g, '.').replace(/\s+/g, ' ').trim();
}

// ── Text & Document Toolkit ───────────────────────────────────────────────────

export interface TextMetricsSummary {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  paragraphs: number;
  sentences: number;
  readingTimeLabel: string;
}

export function analyzeTextMetrics(rawText: string): TextMetricsSummary {
  const text = String(rawText ?? '');
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      lines: 0,
      paragraphs: 0,
      sentences: 0,
      readingTimeLabel: '0 dtk',
    };
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const lines = text.split(/\r?\n/).length;
  const paragraphs = trimmed.split(/\r?\n\s*\r?\n/).filter((p) => p.trim().length > 0).length;
  const sentences = trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  const totalSec = Math.max(1, Math.round((words / 200) * 60));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const readingTimeLabel = min > 0 ? `${min} mnt ${sec} dtk` : `${sec} dtk`;

  return {
    words,
    characters,
    charactersNoSpaces,
    lines,
    paragraphs,
    sentences,
    readingTimeLabel,
  };
}

export type TextTransformAction =
  | 'UPPER'
  | 'LOWER'
  | 'TITLE'
  | 'SENTENCE'
  | 'NORMALIZE_SPACE'
  | 'REMOVE_EMPTY_LINES'
  | 'DEDUP_LINES'
  | 'SORT_ASC'
  | 'SORT_DESC'
  | 'BULLETS'
  | 'NUMBERED';

export function transformTextUtility(text: string, action: TextTransformAction): string {
  const src = String(text ?? '');
  switch (action) {
    case 'UPPER':
      return src.toUpperCase();
    case 'LOWER':
      return src.toLowerCase();
    case 'TITLE':
      return src.replace(/\b([a-zA-Z])([a-zA-Z]*)/g, (_, first: string, rest: string) => {
        return `${first.toUpperCase()}${rest.toLowerCase()}`;
      });
    case 'SENTENCE':
      return src
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+)([a-z])/g, (m, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);
    case 'NORMALIZE_SPACE':
      return src
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    case 'REMOVE_EMPTY_LINES':
      return src
        .split(/\r?\n/)
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0)
        .join('\n');
    case 'DEDUP_LINES': {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const line of src.split(/\r?\n/)) {
        const key = line.trim();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(line);
        }
      }
      return out.join('\n');
    }
    case 'SORT_ASC':
      return src.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n');
    case 'SORT_DESC':
      return src.split(/\r?\n/).sort((a, b) => b.localeCompare(a)).join('\n');
    case 'BULLETS':
      return src
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => (l.startsWith('- ') || l.startsWith('• ') ? l : `• ${l}`))
        .join('\n');
    case 'NUMBERED':
      return src
        .split(/\r?\n/)
        .map((l) => l.trim().replace(/^\d+[.)]\s*/, ''))
        .filter(Boolean)
        .map((l, idx) => `${idx + 1}. ${l}`)
        .join('\n');
    default:
      return src;
  }
}

export function findAndReplaceText(
  text: string,
  find: string,
  replaceWith: string,
  options?: { caseSensitive?: boolean }
): { output: string; replacements: number } {
  const needle = String(find ?? '');
  if (!needle) {
    return { output: text, replacements: 0 };
  }
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = options?.caseSensitive ? 'g' : 'gi';
  const rx = new RegExp(escaped, flags);
  let count = 0;
  const output = String(text ?? '').replace(rx, () => {
    count += 1;
    return replaceWith;
  });
  return { output, replacements: count };
}
