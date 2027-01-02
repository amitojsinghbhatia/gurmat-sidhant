/**
 * Pure, zero-dependency fuzzy Gurmukhi search engine supporting 2 modes:
 * - First-Letter mode (`'first'`): matches first letter of consecutive words (e.g. `ਅਮਲਬ` -> `ਅੰਤਰਿ ਮੈਲੁ ਲੋਭ ਬਹੁ ਝੂਠੇ`)
 * - Consonant-Only mode (`'consonant'`): ignores all Lagaan Matras, Tippi, Bindi, Addak, Nukta, and optionally subjoined pair-vich letters (e.g. `ਅਤਰਮਲ`, `ਅਤਰ ਮਲ`, `ਤਮ ਕਰਹ`, `ਪਭ` / `ਪਰਭ`)
 * - Both (`'both'`, default): matches if either mode succeeds.
 */

export type GurmukhiSearchMode = 'both' | 'first' | 'consonant';

export interface GurmukhiSearchIndex {
  firstLetters: string;
  consonantsSpaced: string;
  consonantsJoined: string;
  baseSpaced: string;
  baseJoined: string;
}

const GURMUKHI_RANGE_RE = /[\u0A00-\u0A7F]/;
const GURMUKHI_RUNS_RE = /[\u0A00-\u0A7F]+/g;
const SUBJOINED_PAIR_VICH_RE = /\u0A4D[\u0A15-\u0A39\u0A59-\u0A5E]/g;

/**
 * The 35 Painti Akhari base letters in traditional order.
 */
const PAINTI_AKHARI_CHARS = 'ੳਅੲਸਹਕਖਗਘਙਚਛਜਝਞਟਠਡਢਣਤਥਦਧਨਪਫਬਭਮਯਰਲਵੜ';
const PAINTI_AKHARI_SET = new Set(Array.from(PAINTI_AKHARI_CHARS));

const VOWEL_BEARER_FOLD: Record<string, string> = {
  '\u0A06': '\u0A05', // ਆ -> ਅ
  '\u0A10': '\u0A05', // ਐ -> ਅ
  '\u0A14': '\u0A05', // ਔ -> ਅ
  '\u0A07': '\u0A72', // ਇ -> ੲ
  '\u0A08': '\u0A72', // ਈ -> ੲ
  '\u0A0F': '\u0A72', // ਏ -> ੲ
  '\u0A09': '\u0A73', // ਉ -> ੳ
  '\u0A0A': '\u0A73', // ਊ -> ੳ
  '\u0A13': '\u0A73', // ਓ -> ੳ
};

/**
 * Returns true if `text` contains any character in the Gurmukhi Unicode block (`U+0A00–U+0A7F`).
 */
export function hasGurmukhi(text: string): boolean {
  return GURMUKHI_RANGE_RE.test(text);
}

/**
 * Folds a Gurmukhi word down to pure Painti Akhari base letters:
 * 1. NFC normalization (canonically decomposes Composition Exclusions `ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼`)
 * 2. Optional stripping of subjoined pair-vich sequences (`੍` + consonant)
 * 3. Independent vowel folding (`ਆ/ਐ/ਔ -> ਅ`, `ਇ/ਈ/ਏ -> ੲ`, `ਉ/ਊ/ਓ -> ੳ`)
 * 4. Keeps ONLY the 35 Painti Akhari letters (stripping all matras, tippi, bindi, addak, nukta, halant, digits, punctuation)
 */
export function foldGurmukhiWord(word: string, dropSubjoined = false): string {
  let normalized = word.normalize('NFC');
  if (dropSubjoined) {
    normalized = normalized.replace(SUBJOINED_PAIR_VICH_RE, '');
  }

  let result = '';
  for (const ch of normalized) {
    const folded = VOWEL_BEARER_FOLD[ch] ?? ch;
    if (PAINTI_AKHARI_SET.has(folded)) {
      result += folded;
    }
  }
  return result;
}

/**
 * Extracts folded Gurmukhi search representations for a title/annotation string.
 */
export function extractGurmukhiIndex(text: string): GurmukhiSearchIndex {
  const runs = text.normalize('NFC').match(GURMUKHI_RUNS_RE) ?? [];
  const fullWords: string[] = [];
  const baseWords: string[] = [];

  for (const run of runs) {
    const full = foldGurmukhiWord(run, false);
    if (full.length > 0) fullWords.push(full);
    const base = foldGurmukhiWord(run, true);
    if (base.length > 0) baseWords.push(base);
  }

  return {
    firstLetters: fullWords.map((w) => w[0]).join(''),
    consonantsSpaced: fullWords.join(' '),
    consonantsJoined: fullWords.join(''),
    baseSpaced: baseWords.join(' '),
    baseJoined: baseWords.join(''),
  };
}

/**
 * Returns true if `query` folds to at least one Painti Akhari base letter.
 */
export function hasFoldableGurmukhi(query: string): boolean {
  const runs = query.normalize('NFC').match(GURMUKHI_RUNS_RE) ?? [];
  for (const run of runs) {
    if (foldGurmukhiWord(run, false).length > 0) return true;
  }
  return false;
}

/**
 * Matches a Gurmukhi query against a precomputed `GurmukhiSearchIndex` in the requested mode.
 */
export function matchesGurmukhiQuery(
  index: GurmukhiSearchIndex,
  query: string,
  mode: GurmukhiSearchMode = 'both',
): boolean {
  const runs = query.normalize('NFC').match(GURMUKHI_RUNS_RE) ?? [];
  const qWords = runs.map((w) => foldGurmukhiWord(w, false)).filter((w) => w.length > 0);
  const qJoined = qWords.join('');
  if (!qJoined) return false;

  const firstOk = index.firstLetters.includes(qJoined);
  const consOk =
    qWords.every(
      (tok) => index.consonantsSpaced.includes(tok) || index.baseSpaced.includes(tok),
    ) ||
    index.consonantsJoined.includes(qJoined) ||
    index.baseJoined.includes(qJoined);

  if (mode === 'first') return firstOk;
  if (mode === 'consonant') return consOk;
  return firstOk || consOk;
}

// ---------------------------------------------------------------------------
// Symmetric 2-Mode Fuzzy Hindi (Devanagari) Search
// ---------------------------------------------------------------------------

const DEVANAGARI_RANGE_RE = /[\u0900-\u097F]/;
const DEVANAGARI_RUNS_RE = /[\u0900-\u097F]+/g;
const DEVANAGARI_NUKTA_RE = /\u093C/g;
const DEVANAGARI_SUBJOINED_RE = /\u094D[\u0915-\u0939]/g;

/**
 * The 38 Devanagari Hindi base letters (5 base vowels + 33 consonants).
 */
const DEVANAGARI_BASE_CHARS = 'अइउएओकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह';
const DEVANAGARI_BASE_SET = new Set(Array.from(DEVANAGARI_BASE_CHARS));

const DEVANAGARI_VOWEL_FOLD: Record<string, string> = {
  '\u0906': '\u0905', // आ -> अ
  '\u0908': '\u0907', // ई -> इ
  '\u090A': '\u0909', // ऊ -> उ
  '\u0910': '\u090F', // ऐ -> ए
  '\u0914': '\u0913', // औ -> ओ
};

/**
 * Returns true if `text` contains any character in the Devanagari Unicode block (`U+0900–U+097F`).
 */
export function hasDevanagari(text: string): boolean {
  return DEVANAGARI_RANGE_RE.test(text);
}

/**
 * Folds a Devanagari (Hindi) word down to pure 38 base letters:
 * 1. NFD decomposition + strip nukta (`U+093C`, so `ड़→ड`, `ढ़→ढ`, `ज़→ज`, `फ़→फ`, `ख़→ख`, `ग़→ग`, `क़→क`)
 * 2. Optional stripping of subjoined conjuncts (`्` + consonant, e.g. `प्रभ→पभ`, `क्रिपा→कप`)
 * 3. Independent vowel folding (`आ→अ`, `ई→इ`, `ऊ→उ`, `ऐ→ए`, `औ→ओ`)
 * 4. Keeps ONLY the 38 Devanagari base letters (stripping all matras, anusvara, chandrabindu, visarga, halant, digits, punctuation)
 */
export function foldDevanagariWord(word: string, dropSubjoined = false): string {
  let normalized = word.normalize('NFD').replace(DEVANAGARI_NUKTA_RE, '');
  if (dropSubjoined) {
    normalized = normalized.replace(DEVANAGARI_SUBJOINED_RE, '');
  }

  let result = '';
  for (const ch of normalized) {
    const folded = DEVANAGARI_VOWEL_FOLD[ch] ?? ch;
    if (DEVANAGARI_BASE_SET.has(folded)) {
      result += folded;
    }
  }
  return result;
}

/**
 * Extracts folded Devanagari search representations for a Hindi title/annotation string.
 */
export function extractDevanagariIndex(text: string): GurmukhiSearchIndex {
  const runs = text.normalize('NFC').match(DEVANAGARI_RUNS_RE) ?? [];
  const fullWords: string[] = [];
  const baseWords: string[] = [];

  for (const run of runs) {
    const full = foldDevanagariWord(run, false);
    if (full.length > 0) fullWords.push(full);
    const base = foldDevanagariWord(run, true);
    if (base.length > 0) baseWords.push(base);
  }

  return {
    firstLetters: fullWords.map((w) => w[0]).join(''),
    consonantsSpaced: fullWords.join(' '),
    consonantsJoined: fullWords.join(''),
    baseSpaced: baseWords.join(' '),
    baseJoined: baseWords.join(''),
  };
}

/**
 * Returns true if `query` folds to at least one Devanagari base letter.
 */
export function hasFoldableDevanagari(query: string): boolean {
  const runs = query.normalize('NFC').match(DEVANAGARI_RUNS_RE) ?? [];
  for (const run of runs) {
    if (foldDevanagariWord(run, false).length > 0) return true;
  }
  return false;
}

/**
 * Matches a Devanagari query against a precomputed index in always-on Both mode
 * (First-Letter OR Consonant-Only spaced/joined/base).
 */
export function matchesDevanagariQuery(index: GurmukhiSearchIndex, query: string): boolean {
  const runs = query.normalize('NFC').match(DEVANAGARI_RUNS_RE) ?? [];
  const qWords = runs.map((w) => foldDevanagariWord(w, false)).filter((w) => w.length > 0);
  const qJoined = qWords.join('');
  if (!qJoined) return false;

  const firstOk = index.firstLetters.includes(qJoined);
  const consOk =
    qWords.every(
      (tok) => index.consonantsSpaced.includes(tok) || index.baseSpaced.includes(tok),
    ) ||
    index.consonantsJoined.includes(qJoined) ||
    index.baseJoined.includes(qJoined);

  return firstOk || consOk;
}

// ---------------------------------------------------------------------------
// English / Roman First-Letter Search (e.g. `NKD` -> `Nanak Ki Dhar Tu Hai Thakur`)
// ---------------------------------------------------------------------------

const ROMAN_WORDS_RE = /[a-z0-9]+/g;

/**
 * Extracts the first character of every alphanumeric Latin word in lowercase
 * (e.g. `Nanak Ki Dhar Tu Hai Thakur` -> `nkdtht`).
 */
export function extractRomanFirstLetters(text: string): string {
  const words = text.normalize('NFC').toLowerCase().match(ROMAN_WORDS_RE) ?? [];
  return words.map((w) => w[0]).join('');
}

/**
 * Matches an English/Roman query (e.g. `NKD` or `n k d`) against precomputed word initials.
 */
export function matchesRomanFirstLetters(firstLetters: string, tokens: string[]): boolean {
  const qJoined = tokens
    .map((tok) => tok.normalize('NFC').toLowerCase().replace(/[^a-z0-9]+/g, ''))
    .join('');
  if (!qJoined) return false;
  return firstLetters.includes(qJoined);
}

// ---------------------------------------------------------------------------
// Single-Script Enforcement (prevents mixing English, Gurmukhi, and Hindi)
// ---------------------------------------------------------------------------

export type SearchScript = 'gurmukhi' | 'devanagari' | 'latin';

const LATIN_RANGE_RE = /[A-Za-z0-9]/;
const NON_GURMUKHI_STRIP_RE = /[^\u0A00-\u0A7F\s]/g;
const NON_DEVANAGARI_STRIP_RE = /[^\u0900-\u097F\s]/g;
const NON_LATIN_STRIP_RE = /[^A-Za-z0-9\s\-_'.]/g;

/**
 * Detects the dominant script present in a search string, or `null` if only whitespace/punctuation.
 */
export function detectSearchScript(text: string): SearchScript | null {
  if (hasGurmukhi(text)) return 'gurmukhi';
  if (hasDevanagari(text)) return 'devanagari';
  if (LATIN_RANGE_RE.test(text)) return 'latin';
  return null;
}

/**
 * If `nextValue` mixes scripts (e.g., user typed an English letter while Gurmukhi
 * was in the box, or vice versa), strips the previous script so only the newly
 * entered script remains.
 */
export function enforceSingleScriptValue(
  nextValue: string,
  prevScript: SearchScript | null,
): { value: string; script: SearchScript | null; switched: boolean } {
  const hasPa = hasGurmukhi(nextValue);
  const hasHi = hasDevanagari(nextValue);
  const hasLat = LATIN_RANGE_RE.test(nextValue);
  const count = (hasPa ? 1 : 0) + (hasHi ? 1 : 0) + (hasLat ? 1 : 0);

  if (count === 0) {
    return { value: nextValue, script: null, switched: false };
  }
  if (count === 1) {
    const script: SearchScript = hasPa ? 'gurmukhi' : hasHi ? 'devanagari' : 'latin';
    return { value: nextValue, script, switched: false };
  }

  // Multiple scripts present: pick the newly introduced script (different from prevScript)
  let target: SearchScript;
  if (prevScript === 'gurmukhi') {
    target = hasLat ? 'latin' : 'devanagari';
  } else if (prevScript === 'devanagari') {
    target = hasLat ? 'latin' : 'gurmukhi';
  } else if (prevScript === 'latin') {
    target = hasPa ? 'gurmukhi' : 'devanagari';
  } else {
    // Previously empty (e.g. pasted mixed string): use script of the last meaningful character
    target = hasPa ? 'gurmukhi' : hasHi ? 'devanagari' : 'latin';
    for (let i = nextValue.length - 1; i >= 0; i -= 1) {
      const ch = nextValue[i];
      if (hasGurmukhi(ch)) {
        target = 'gurmukhi';
        break;
      }
      if (hasDevanagari(ch)) {
        target = 'devanagari';
        break;
      }
      if (LATIN_RANGE_RE.test(ch)) {
        target = 'latin';
        break;
      }
    }
  }

  const stripRe =
    target === 'gurmukhi'
      ? NON_GURMUKHI_STRIP_RE
      : target === 'devanagari'
        ? NON_DEVANAGARI_STRIP_RE
        : NON_LATIN_STRIP_RE;

  const cleaned = nextValue.replace(stripRe, '').replace(/^\s+/, '');
  return { value: cleaned, script: target, switched: true };
}
