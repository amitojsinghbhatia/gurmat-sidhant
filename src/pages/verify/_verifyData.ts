export type VerifyLang = 'pa' | 'hi';

export type VerifyBucket = 'sggs-spelling' | 'dasam-spelling' | 'ang-citation' | 'structural';

export interface WordDiff {
  op: 'equal' | 'replace' | 'delete' | 'insert';
  current?: string;
  canonical?: string;
}

export interface VerifyItem {
  id: string;
  lang: VerifyLang;
  chapter: string;
  chapterTitle: string;
  chapterUrl: string;
  file: string;
  lineNo: number;
  endLineNo?: number | null;
  quoteIdx?: number | null;
  bucket: VerifyBucket;
  proposalType: string;
  category?: string;
  subtags?: string[];
  sourceName?: string;
  citedAngs: number[];
  verifiedAngs: number[];
  originalText: string;
  proposedText: string;
  wordDiffs: WordDiff[];
  note: string;
  dbQuirkNotes?: string | string[] | null;
}

export interface VerifyChapterSummary {
  lang: VerifyLang;
  chapter: string;
  chapterTitle: string;
  chapterUrl: string;
  proposalCount: number;
  sggsSpellingCount: number;
  dasamSpellingCount: number;
  angCitationCount: number;
  structuralCount: number;
  verifyUrl: string;
}

export interface VerifySummary {
  totalProposals: number;
  byLang: Record<string, number>;
  byBucket: Record<string, number>;
  totalPangtisAudited: number;
  exactMatches: number;
}

export interface VerifyDataset {
  generatedAt: string;
  summary: VerifySummary;
  chapters: VerifyChapterSummary[];
  items: VerifyItem[];
}

export interface DiffSegment {
  text: string;
  highlight: boolean;
}

export interface RenderedDiff {
  originalParts: DiffSegment[];
  proposedParts: DiffSegment[];
  changesSummary: string[];
}

const verifyJsonModules = import.meta.glob<{ default?: VerifyDataset } | VerifyDataset>(
  '/src/data/gurbani-verify.json',
  { eager: true },
);

const verifyCssModules = import.meta.glob<string>('/src/styles/verify.css', {
  query: '?inline',
  import: 'default',
  eager: true,
});

const EMPTY_DATASET: VerifyDataset = {
  generatedAt: '',
  summary: {
    totalProposals: 0,
    byLang: { pa: 0, hi: 0 },
    byBucket: {
      'sggs-spelling': 0,
      'dasam-spelling': 0,
      'ang-citation': 0,
      structural: 0,
    },
    totalPangtisAudited: 0,
    exactMatches: 0,
  },
  chapters: [],
  items: [],
};

export function getVerifyCss(): string {
  return Object.values(verifyCssModules)[0] ?? '';
}

function asNumArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  return val.map((n) => Number(n)).filter((n) => Number.isFinite(n));
}

function normalizeBucket(raw: unknown): VerifyBucket {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'sggs-spelling' || s === 'dasam-spelling' || s === 'ang-citation' || s === 'structural') {
    return s;
  }
  if (s.includes('dasam')) return 'dasam-spelling';
  if (s.includes('ang') || s.includes('citation')) return 'ang-citation';
  if (s.includes('struct') || s.includes('non_gurbani')) return 'structural';
  return 'sggs-spelling';
}

export function getVerifyDataset(): VerifyDataset {
  const mod = Object.values(verifyJsonModules)[0];
  if (!mod) return EMPTY_DATASET;
  const raw = ('default' in mod && mod.default ? mod.default : mod) as Partial<VerifyDataset>;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];

  const items: VerifyItem[] = rawItems.map((r) => {
    const obj = r as unknown as Record<string, unknown>;
    const lang: VerifyLang = obj.lang === 'hi' ? 'hi' : 'pa';
    const chapter = String(obj.chapter ?? 'ch01');
    return {
      id: String(obj.id ?? ''),
      lang,
      chapter,
      chapterTitle: String(obj.chapterTitle ?? obj.chapter_title ?? chapter),
      chapterUrl: String(
        obj.chapterUrl ?? obj.chapter_url ?? `/${lang}/books/gdms/${chapter}`,
      ),
      file: String(obj.file ?? ''),
      lineNo: Number(obj.lineNo ?? obj.line_no ?? 0),
      endLineNo:
        obj.endLineNo != null
          ? Number(obj.endLineNo)
          : obj.end_line_no != null
            ? Number(obj.end_line_no)
            : null,
      quoteIdx:
        obj.quoteIdx != null
          ? Number(obj.quoteIdx)
          : obj.quote_idx != null
            ? Number(obj.quote_idx)
            : null,
      bucket: normalizeBucket(obj.bucket),
      proposalType: String(obj.proposalType ?? obj.proposal_type ?? ''),
      category: obj.category ? String(obj.category) : undefined,
      subtags: Array.isArray(obj.subtags) ? obj.subtags.map(String) : [],
      sourceName: obj.sourceName
        ? String(obj.sourceName)
        : obj.source_name
          ? String(obj.source_name)
          : undefined,
      citedAngs: asNumArray(obj.citedAngs ?? obj.cited_angs),
      verifiedAngs: asNumArray(obj.verifiedAngs ?? obj.verified_angs),
      originalText: String(obj.originalText ?? obj.original_text ?? ''),
      proposedText: String(obj.proposedText ?? obj.proposed_text ?? ''),
      wordDiffs: Array.isArray(obj.wordDiffs ?? obj.word_diffs)
        ? ((obj.wordDiffs ?? obj.word_diffs) as WordDiff[])
        : [],
      note: String(obj.note ?? ''),
      dbQuirkNotes: (obj.dbQuirkNotes ?? obj.db_quirk_notes ?? null) as
        | string
        | string[]
        | null,
    };
  });

  const chapters: VerifyChapterSummary[] = Array.isArray(raw.chapters)
    ? raw.chapters.map((c) => {
        const obj = c as unknown as Record<string, unknown>;
        const lang: VerifyLang = obj.lang === 'hi' ? 'hi' : 'pa';
        const chapter = String(obj.chapter ?? 'ch01');
        return {
          lang,
          chapter,
          chapterTitle: String(obj.chapterTitle ?? obj.chapter_title ?? chapter),
          chapterUrl: String(
            obj.chapterUrl ?? obj.chapter_url ?? `/${lang}/books/gdms/${chapter}`,
          ),
          proposalCount: Number(obj.proposalCount ?? obj.proposal_count ?? 0),
          sggsSpellingCount: Number(obj.sggsSpellingCount ?? obj.sggs_spelling_count ?? 0),
          dasamSpellingCount: Number(obj.dasamSpellingCount ?? obj.dasam_spelling_count ?? 0),
          angCitationCount: Number(obj.angCitationCount ?? obj.ang_citation_count ?? 0),
          structuralCount: Number(obj.structuralCount ?? obj.structural_count ?? 0),
          verifyUrl: String(obj.verifyUrl ?? obj.verify_url ?? `/verify/${lang}/${chapter}`),
        };
      })
    : [];

  const summary: VerifySummary = {
    totalProposals: raw.summary?.totalProposals ?? items.length,
    byLang: raw.summary?.byLang ?? {
      pa: items.filter((i) => i.lang === 'pa').length,
      hi: items.filter((i) => i.lang === 'hi').length,
    },
    byBucket: raw.summary?.byBucket ?? {
      'sggs-spelling': items.filter((i) => i.bucket === 'sggs-spelling').length,
      'dasam-spelling': items.filter((i) => i.bucket === 'dasam-spelling').length,
      'ang-citation': items.filter((i) => i.bucket === 'ang-citation').length,
      structural: items.filter((i) => i.bucket === 'structural').length,
    },
    totalPangtisAudited: raw.summary?.totalPangtisAudited ?? 0,
    exactMatches: raw.summary?.exactMatches ?? 0,
  };

  return {
    generatedAt: String(raw.generatedAt ?? ''),
    summary,
    chapters,
    items,
  };
}

export const BUCKET_META: Record<
  VerifyBucket,
  { label: string; shortLabel: string; cssMod: string }
> = {
  'sggs-spelling': {
    label: 'SGGS Spelling',
    shortLabel: 'SGGS',
    cssMod: 'sggs',
  },
  'dasam-spelling': {
    label: 'Dasam Granth',
    shortLabel: 'Dasam',
    cssMod: 'dasam',
  },
  'ang-citation': {
    label: 'Ang / Citation',
    shortLabel: 'Ang',
    cssMod: 'ang',
  },
  structural: {
    label: 'Structural',
    shortLabel: 'Structural',
    cssMod: 'structural',
  },
};

export const BUCKET_ORDER: readonly VerifyBucket[] = [
  'sggs-spelling',
  'dasam-spelling',
  'ang-citation',
  'structural',
] as const;

export function formatAngBadge(item: VerifyItem): string {
  const angWord = item.lang === 'hi' ? 'अंग' : 'ਅੰਗ';
  const shortSource = item.sourceName?.toLowerCase().includes('dasam')
    ? 'Dasam Granth'
    : item.sourceName?.toLowerCase().includes('granth')
      ? 'SGGS'
      : item.sourceName || '';

  const cited = item.citedAngs;
  const verified = item.verifiedAngs;

  if (item.bucket === 'ang-citation') {
    if (cited.length > 0 && verified.length > 0 && cited.join(',') !== verified.join(',')) {
      return `Ang ${cited.join(', ')} → ${verified.join(', ')}`;
    }
    if (cited.length > 0 && verified.length === 0 && shortSource) {
      return `Cited Ang ${cited.join(', ')} → ${shortSource}`;
    }
    if (cited.length === 0 && verified.length > 0) {
      return `Add ${angWord} ${verified.join(', ')}`;
    }
  }

  if (verified.length > 0) {
    return shortSource
      ? `${shortSource} ${angWord} ${verified.join(', ')}`
      : `${angWord} ${verified.join(', ')}`;
  }

  if (cited.length > 0) {
    return `${angWord} ${cited.join(', ')}`;
  }

  return shortSource || '';
}

export function formatQuirkNotes(val: string | string[] | null | undefined): string {
  if (!val) return '';
  if (Array.isArray(val)) return val.map((s) => s.trim()).filter(Boolean).join(' · ');
  return val.trim();
}

function mergeAdjacentSegments(parts: DiffSegment[]): DiffSegment[] {
  const merged: DiffSegment[] = [];
  for (const part of parts) {
    if (!part.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.highlight === part.highlight) {
      prev.text += part.text;
    } else {
      merged.push({ ...part });
    }
  }
  return merged;
}

function pushTokenWithSpace(parts: DiffSegment[], text: string, highlight: boolean): void {
  if (!text) return;
  if (parts.length > 0) {
    const prevText = parts[parts.length - 1].text;
    const needsSpace =
      !/[\s(\[“‘]$/.test(prevText) && !/^[\s,.;:!?)}\]”’।॥]/.test(text);
    if (needsSpace) {
      parts.push({ text: ' ', highlight: false });
    }
  }
  parts.push({ text, highlight });
}

/**
 * Computes a clean token-level LCS diff preserving exact whitespace and newlines
 * for items that don't ship precomputed `wordDiffs` (e.g. Ang citation & structural fixes).
 */
function computeFallbackTokenDiff(original: string, proposed: string): RenderedDiff {
  if (!original && !proposed) {
    return { originalParts: [], proposedParts: [], changesSummary: [] };
  }
  if (original === proposed) {
    return {
      originalParts: [{ text: original, highlight: false }],
      proposedParts: [{ text: proposed, highlight: false }],
      changesSummary: [],
    };
  }

  const a = original.split(/(\s+)/).filter((t) => t.length > 0);
  const b = proposed.split(/(\s+)/).filter((t) => t.length > 0);

  // Guard quadratic DP size for unusually huge blocks
  if (a.length * b.length > 90_000) {
    return {
      originalParts: [{ text: original, highlight: true }],
      proposedParts: [{ text: proposed, highlight: true }],
      changesSummary: [],
    };
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const origParts: DiffSegment[] = [];
  const propParts: DiffSegment[] = [];
  const changes: string[] = [];

  let i = 0;
  let j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === b[j]) {
      origParts.push({ text: a[i], highlight: false });
      propParts.push({ text: b[j], highlight: false });
      i += 1;
      j += 1;
    } else {
      const delRun: string[] = [];
      const insRun: string[] = [];
      while (i < m && (j >= n || dp[i + 1][j] >= dp[i][j + 1]) && !(j < n && a[i] === b[j])) {
        delRun.push(a[i]);
        i += 1;
      }
      while (j < n && (i >= m || dp[i][j + 1] > dp[i + 1][j]) && !(i < m && a[i] === b[j])) {
        insRun.push(b[j]);
        j += 1;
      }
      const delStr = delRun.join('');
      const insStr = insRun.join('');
      if (delStr) {
        const isSpaceOnly = /^\s+$/.test(delStr);
        origParts.push({ text: delStr, highlight: !isSpaceOnly });
      }
      if (insStr) {
        const isSpaceOnly = /^\s+$/.test(insStr);
        propParts.push({ text: insStr, highlight: !isSpaceOnly });
      }
      const delTrim = delStr.trim();
      const insTrim = insStr.trim();
      if (delTrim && insTrim && delTrim !== insTrim && delTrim.length <= 40 && insTrim.length <= 40) {
        changes.push(`${delTrim} → ${insTrim}`);
      }
    }
  }

  return {
    originalParts: mergeAdjacentSegments(origParts),
    proposedParts: mergeAdjacentSegments(propParts),
    changesSummary: changes.slice(0, 6),
  };
}

function pushHighlightedToken(parts: DiffSegment[], raw: string, highlight: boolean): void {
  if (!raw) return;
  if (!highlight) {
    pushTokenWithSpace(parts, raw, false);
    return;
  }
  const match = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) {
    pushTokenWithSpace(parts, raw, true);
    return;
  }
  const [, leadWs, core, trailWs] = match;
  if (leadWs) parts.push({ text: leadWs, highlight: false });
  if (core) pushTokenWithSpace(parts, core, true);
  if (trailWs) parts.push({ text: trailWs, highlight: false });
}

export function renderDiffSegments(item: VerifyItem): RenderedDiff {
  const diffs = item.wordDiffs;
  const hasRealChanges =
    Array.isArray(diffs) &&
    diffs.length > 0 &&
    diffs.some((d) => d.op !== 'equal');

  if (!hasRealChanges) {
    return computeFallbackTokenDiff(item.originalText, item.proposedText);
  }

  const origParts: DiffSegment[] = [];
  const propParts: DiffSegment[] = [];
  const changes: string[] = [];

  for (const d of diffs) {
    if (d.op === 'equal') {
      const text = d.current ?? d.canonical ?? '';
      pushHighlightedToken(origParts, text, false);
      pushHighlightedToken(propParts, text, false);
    } else if (d.op === 'replace') {
      const curRaw = d.current ?? '';
      const canRaw = d.canonical ?? '';
      if (curRaw) pushHighlightedToken(origParts, curRaw, true);
      if (canRaw) pushHighlightedToken(propParts, canRaw, true);
      const curTrim = curRaw.trim();
      const canTrim = canRaw.trim();
      if (curTrim && canTrim && curTrim !== canTrim) {
        changes.push(`${curTrim} → ${canTrim}`);
      }
    } else if (d.op === 'delete') {
      const curRaw = d.current ?? '';
      if (curRaw) {
        pushHighlightedToken(origParts, curRaw, true);
        const curTrim = curRaw.trim();
        if (curTrim) changes.push(`− ${curTrim}`);
      }
    } else if (d.op === 'insert') {
      const canRaw = d.canonical ?? '';
      if (canRaw) {
        pushHighlightedToken(propParts, canRaw, true);
        const canTrim = canRaw.trim();
        if (canTrim) changes.push(`+ ${canTrim}`);
      }
    }
  }

  return {
    originalParts: mergeAdjacentSegments(origParts),
    proposedParts: mergeAdjacentSegments(propParts),
    changesSummary: changes.slice(0, 6),
  };
}

export function buildCardSearchText(item: VerifyItem): string {
  const parts = [
    item.id,
    item.lang === 'hi' ? 'hindi hi हिन्दी' : 'punjabi pa ਪੰਜਾਬੀ',
    item.chapter,
    item.chapterTitle,
    item.bucket,
    BUCKET_META[item.bucket].label,
    item.sourceName || '',
    ...item.citedAngs.map(String),
    ...item.verifiedAngs.map(String),
    item.originalText,
    item.proposedText,
    item.note,
  ];
  return parts.join(' ').toLowerCase();
}
