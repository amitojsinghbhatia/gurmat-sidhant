import authorsData from '../data/authors.json';
import booksData from '../data/books.json';
import categoriesData from '../data/categories.json';
import legacyRedirectsData from '../data/legacy-redirects.json';
import mediaManifestData from '../data/media-manifest.json';
import recordingsData from '../data/recordings.json';
import type { ContentLang } from './i18n';
import { getMediaBaseUrl, isSampleAudioEnabled, normalizeMediaPath, resolveMediaUrl } from './media';

export interface AuthorItem {
  id: string;
  slug: string;
  namePa: string;
  nameHi: string;
  nameRoman: string;
  brief?: string;
  order: number;
  imageUrl: string | null;
}

export interface CategoryItem {
  id: string;
  slug: string;
  authorId: string | null;
  namePa: string;
  nameHi: string;
  nameRoman: string;
  order: number;
  recordingCount: number;
}

export interface TrackItem {
  id: string;
  code?: string;
  lectureNumber?: string;
  sortKey: string;
  titlePa: string;
  titleHi: string;
  titleRoman: string;
  description?: string;
  authorId: string | null;
  artistPa: string;
  artistHi: string;
  artistRoman: string;
  categoryId: string | null;
  categorySlug: string;
  categoryPa: string;
  categoryHi: string;
  categoryRoman: string;
  durationSec?: number;
  audioPath: string;
  audioUrl: string | null;
  artworkUrl: string | null;
  youtubeId?: string;
  playable: boolean;
  isLiveMedia: boolean;
  isSampleAudio: boolean;
}

export interface BookItem {
  id: string;
  slug: string;
  title: string;
  authorId: string;
  authorSlug: string;
  author: string;
  language?: string;
  languageLabel?: string;
  pdfSizeBytes?: number;
  pdfUrl: string | null;
  coverUrl: string | null;
  hasWebEdition?: boolean;
  webEditionPath?: string;
}

export interface LegacyRedirectMap {
  chapters: Record<string, string>;
  languages: Record<string, ContentLang>;
  routes: Record<string, string>;
}

const CI_SAMPLE_WAVS = [
  '/sample-audio/track-01-simran.wav',
  '/sample-audio/track-02-asa-di-vaar.wav',
  '/sample-audio/track-03-rehras-sahib.wav',
];

/**
 * Bundled authentic author portraits copied from v1 into `public/images/`
 * so author memorials and Kirtan headers always render locally and on staging
 * without requiring remote media hosting.
 */
const LOCAL_AUTHOR_PORTRAITS: Record<string, string> = {
  'dr-kartar-singh-ji': '/images/Dr-Kartar-Singh-Ji.jpg',
  's-baljeet-singh-ji': '/images/Baljeet-Singh-Ji.jpg',
};

function getSyncedMediaSet(): Set<string> | null {
  const raw = mediaManifestData as { synced?: boolean; paths?: string[] } | null;
  if (!raw || typeof raw !== 'object') return null;
  const set = new Set<string>();
  if (Array.isArray(raw.paths)) {
    for (const p of raw.paths) {
      if (typeof p === 'string' && p.trim()) set.add(normalizeMediaPath(p));
    }
  }
  if (raw.synced === false || Array.isArray(raw.paths)) {
    return set;
  }
  return set.size > 0 ? set : null;
}

function stripAuthorSuffix(name: string): string {
  return name
    .replace(/\s*[-–—]\s*(?:Dr\.\s*Kartar\s*Singh\s*Ji|S\.\s*Baljeet\s*Singh\s*Ji)\s*$/i, '')
    .trim();
}

function stripTrackCodePrefix(title: string): string {
  return title
    .replace(/^(?:[A-Z]\.\s+|\d+[A-Za-z]*\.\s+|[A-Z]{2,}\d+[-_]\d+\s*[-–—]?\s*)/, '')
    .trim();
}

function resolveManifestAsset(rawPath: string | null | undefined, syncedSet: Set<string> | null): string | null {
  if (!rawPath) return null;
  if (/^https?:\/\//i.test(rawPath)) return rawPath;
  const hasRemoteBase = Boolean(getMediaBaseUrl());
  if (!hasRemoteBase) return null;
  const norm = normalizeMediaPath(rawPath);
  if (syncedSet && !syncedSet.has(norm)) return null;
  return resolveMediaUrl(norm);
}

export function getAuthors(): AuthorItem[] {
  const syncedSet = getSyncedMediaSet();
  const rows = Array.isArray(authorsData) ? authorsData : [];
  return rows
    .filter((a) => !a.visibility || a.visibility === 'public')
    .map((raw) => {
      const a = raw as Record<string, unknown>;
      const slug = String(a.slug ?? a.id);
      const roman = String(a.nameRoman ?? a.name ?? 'Gurmat Sidhant');
      return {
        id: String(a.id),
        slug,
        namePa: String(a.namePa ?? roman),
        nameHi: String(a.nameHi ?? roman),
        nameRoman: roman,
        brief: a.brief ? String(a.brief) : undefined,
        order: Number(a.order ?? 99),
        imageUrl:
          LOCAL_AUTHOR_PORTRAITS[slug] ??
          resolveManifestAsset(a.imagePath ? String(a.imagePath) : null, syncedSet),
      };
    })
    .sort((a, b) => a.order - b.order);
}

export function getCategories(): CategoryItem[] {
  const rows = Array.isArray(categoriesData) ? categoriesData : [];
  const allRecordings = Array.isArray(recordingsData) ? recordingsData : [];
  const countByCatId = new Map<string, number>();

  for (const r of allRecordings) {
    if (r.visibility && r.visibility !== 'public') continue;
    if (r.categoryId) {
      countByCatId.set(r.categoryId, (countByCatId.get(r.categoryId) ?? 0) + 1);
    }
  }

  return rows
    .filter((c) => !c.visibility || c.visibility === 'public')
    .map((raw) => {
      const c = raw as Record<string, unknown>;
      const roman = stripAuthorSuffix(String(c.nameRoman ?? c.name ?? 'Kirtan'));
      const id = String(c.id);
      return {
        id,
        slug: String(c.slug ?? id),
        authorId: c.authorId ? String(c.authorId) : null,
        namePa: String(c.namePa ?? roman),
        nameHi: String(c.nameHi ?? roman),
        nameRoman: roman,
        order: Number(c.order ?? 99),
        recordingCount: countByCatId.get(id) ?? Number(c.recordingCount ?? 0),
      };
    })
    .sort((a, b) => a.order - b.order);
}

export function getCategoryBySlug(slug: string): CategoryItem | undefined {
  return getCategories().find((c) => c.slug === slug);
}

export function getRecordings(): TrackItem[] {
  const syncedSet = getSyncedMediaSet();
  const sampleMode = isSampleAudioEnabled();
  const authorsById = new Map(getAuthors().map((a) => [a.id, a]));
  const categoriesById = new Map(getCategories().map((c) => [c.id, c]));

  const rows = Array.isArray(recordingsData) ? recordingsData : [];
  const parsed: TrackItem[] = [];

  for (const raw of rows) {
    const r = raw as Record<string, unknown>;
    if (r.visibility && r.visibility !== 'public') continue;

    const categoryId = r.categoryId ? String(r.categoryId) : null;
    const cat = categoryId ? categoriesById.get(categoryId) : undefined;
    if (!cat) continue;

    const idx = parsed.length;
    const id = String(r.id ?? `rec-${idx + 1}`);
    const authorId = r.authorId ? String(r.authorId) : null;
    const author = authorId ? authorsById.get(authorId) : undefined;

    const rawTitle = String(r.title ?? r.titleRoman ?? 'Kirtan Recording').trim();
    const lectureMatch = rawTitle.match(/^(\d+[A-Za-z]*)\.\s+/);
    const lectureNumber = lectureMatch ? lectureMatch[1] : undefined;
    const roman = stripTrackCodePrefix(String(r.titleRoman ?? rawTitle));
    const titlePa = String(r.gurmukhiTitle ?? '').trim() || roman;
    const titleHi = String(r.titleHi ?? '').trim() || titlePa;
    const audioPath = String(r.audioPath ?? '');

    const liveUrl = resolveManifestAsset(audioPath, syncedSet);
    const audioUrl = liveUrl ?? (sampleMode ? CI_SAMPLE_WAVS[idx % CI_SAMPLE_WAVS.length] : null);

    const youtubeIdRaw = typeof r.youtubeId === 'string' ? r.youtubeId.trim() : '';
    const youtubeId = youtubeIdRaw || undefined;

    parsed.push({
      id,
      code: r.code ? String(r.code) : undefined,
      lectureNumber,
      sortKey: rawTitle,
      titlePa,
      titleHi,
      titleRoman: roman,
      description: r.description ? String(r.description).trim() || undefined : undefined,
      authorId,
      artistPa: author?.namePa ?? 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ',
      artistHi: author?.nameHi ?? 'गुरमत सिद्धांत',
      artistRoman: author?.nameRoman ?? 'Gurmat Sidhant',
      categoryId,
      categorySlug: cat.slug,
      categoryPa: cat.namePa,
      categoryHi: cat.nameHi,
      categoryRoman: cat.nameRoman,
      durationSec: typeof r.durationSeconds === 'number' ? r.durationSeconds : undefined,
      audioPath,
      audioUrl,
      artworkUrl: author?.imageUrl ?? null,
      youtubeId,
      playable: Boolean(audioUrl),
      isLiveMedia: Boolean(liveUrl),
      isSampleAudio: !liveUrl && Boolean(audioUrl),
    });
  }

  return parsed;
}

const NATURAL_COLLATOR = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const ROMAN_SUBNUM: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
};

interface ParsedLectureNumber {
  chapter: number;
  letter: string;
  roman: number;
  suffix: string;
}

function parseLectureNumber(code?: string): ParsedLectureNumber | null {
  if (!code) return null;
  const m = code.match(/^(\d+)([A-Z])?([ivx]+)?(.*)$/);
  if (!m) return null;
  return {
    chapter: parseInt(m[1], 10),
    letter: m[2] ?? '',
    roman: m[3] ? (ROMAN_SUBNUM[m[3]] ?? 999) : 0,
    suffix: m[4] ?? '',
  };
}

export function compareTracks(a: TrackItem, b: TrackItem): number {
  const pa = parseLectureNumber(a.lectureNumber);
  const pb = parseLectureNumber(b.lectureNumber);
  if (pa && pb) {
    if (pa.chapter !== pb.chapter) return pa.chapter - pb.chapter;
    if (pa.letter !== pb.letter) {
      if (!pa.letter) return -1;
      if (!pb.letter) return 1;
      return pa.letter.localeCompare(pb.letter, 'en');
    }
    if (pa.roman !== pb.roman) return pa.roman - pb.roman;
    if (pa.suffix !== pb.suffix) return NATURAL_COLLATOR.compare(pa.suffix, pb.suffix);
  }
  return NATURAL_COLLATOR.compare(a.sortKey, b.sortKey);
}

export function getRecordingsByCategory(categorySlug: string): TrackItem[] {
  return getRecordings()
    .filter((t) => t.categorySlug === categorySlug)
    .sort(compareTracks);
}

export function getRecordingById(id: string): TrackItem | undefined {
  return getRecordings().find((t) => t.id === id);
}

export function getBooks(): BookItem[] {
  const syncedSet = getSyncedMediaSet();
  const authorsById = new Map(getAuthors().map((a) => [a.id, a]));
  const rows = Array.isArray(booksData) ? booksData : [];

  return rows
    .filter((b) => !b.visibility || b.visibility === 'public')
    .sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99))
    .map((raw) => {
      const b = raw as Record<string, unknown>;
      const authorId = b.authorId ? String(b.authorId) : '';
      const author = authorsById.get(authorId);
      return {
        id: String(b.id ?? b.key),
        slug: String(b.slug ?? b.key ?? b.id),
        title: String(b.title ?? 'Gurmat Book'),
        authorId,
        authorSlug: author?.slug ?? '',
        author: author?.nameRoman ?? 'Gurmat Sidhant',
        language: b.language ? String(b.language) : undefined,
        languageLabel: b.languageLabel ? String(b.languageLabel) : undefined,
        pdfSizeBytes: typeof b.pdfSizeBytes === 'number' ? b.pdfSizeBytes : undefined,
        pdfUrl: resolveManifestAsset(b.pdfPath ? String(b.pdfPath) : null, syncedSet),
        coverUrl: resolveManifestAsset(b.coverImagePath ? String(b.coverImagePath) : null, syncedSet),
        hasWebEdition: Boolean(b.hasWebEdition),
        webEditionPath: b.webEditionPath ? String(b.webEditionPath) : undefined,
      };
    });
}

export function getTrackLocalizedTitle(track: TrackItem, lang: ContentLang): string {
  return lang === 'hi' ? track.titleHi : track.titlePa;
}

export function formatTrackDisplayTitle(title: string, lectureNumber?: string): string {
  return lectureNumber ? `${lectureNumber}. ${title}` : title;
}

export function getTrackDisplayTitle(track: TrackItem, lang: ContentLang): string {
  return formatTrackDisplayTitle(getTrackLocalizedTitle(track, lang), track.lectureNumber);
}

/**
 * Builds a clean, cross-platform `<Title>.mp3` download filename from the track's
 * human-readable title instead of exposing raw S3 archive/tape codes.
 */
export function getTrackDownloadFilename(track: TrackItem): string {
  const baseTitle = formatTrackDisplayTitle(
    track.titleRoman || track.titlePa || track.id,
    track.lectureNumber,
  );
  const sanitized = baseTitle
    .replace(/[/\\]+/g, ' - ')
    .replace(/[<>:"|?*\u0000-\u001f]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*-\s*/g, ' - ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 140)
    .replace(/[.\s-]+$/g, '');

  const fallback = track.id.replace(/[^a-zA-Z0-9_-]+/g, '') || 'kirtan';
  return `${sanitized || fallback}.mp3`;
}

export function getTrackLocalizedArtist(track: TrackItem, lang: ContentLang): string {
  return lang === 'hi' ? track.artistHi : track.artistPa;
}

export function getLegacyRedirects(): LegacyRedirectMap {
  const raw = legacyRedirectsData as Record<string, unknown>;
  const languages: Record<string, ContentLang> = {
    pb: 'pa',
    pa: 'pa',
    hn: 'hi',
    hi: 'hi',
    // Decision 8: /en/ is retired; legacy ?l=en maps to /pa/ (which defaults to Simplified English menus)
    en: 'pa',
  };

  const chapters: Record<string, string> = {};
  const homePathMap = (raw?.homePathMap ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(homePathMap)) {
    if (typeof v === 'string') {
      chapters[k] = v.replace(/^\/+/, '');
    }
  }

  const routes: Record<string, string> = {
    '/home': '/books/intro',
    '/kirtan': '/kirtan',
    '/books': '/books',
  };

  return { languages, chapters, routes };
}
