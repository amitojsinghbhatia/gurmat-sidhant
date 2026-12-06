import { resolveMediaUrl } from './media';

export interface TrackItem {
  id: string;
  title: string;
  titlePa?: string;
  titleHi?: string;
  artist: string;
  category: string;
  durationSec?: number;
  audioUrl: string;
  visibility?: 'public' | 'private';
}

export interface BookItem {
  id: string;
  title: string;
  titlePa?: string;
  titleHi?: string;
  author: string;
  language?: string;
  pdfUrl?: string;
  coverUrl?: string;
  description?: string;
  visibility?: 'public' | 'private';
}

export interface LegacyRedirectMap {
  chapters: Record<string, string>;
  languages: Record<string, 'pa' | 'hi' | 'en'>;
  routes: Record<string, string>;
}

// Dynamically import JSON files owned by @migration (src/data/*.json) when present.
const dataModules = import.meta.glob('../data/*.json', { eager: true }) as Record<
  string,
  { default?: unknown } & Record<string, unknown>
>;

function getDataJson(filename: string): unknown {
  const suffix = `/${filename}`;
  for (const [key, mod] of Object.entries(dataModules)) {
    if (key.endsWith(suffix)) {
      return mod.default ?? mod;
    }
  }
  return null;
}

const SAMPLE_RECORDINGS: TrackItem[] = [
  {
    id: 'sample-simran-01',
    title: 'Waheguru Simran — Raag Bilawal (Sample)',
    titlePa: 'ਵਾਹਿਗੁਰੂ ਸਿਮਰਨ — ਰਾਗ ਬਿਲਾਵਲ (ਨਮੂਨਾ)',
    titleHi: 'वाहेगुरु सिमरन — राग बिलावल (नमूना)',
    artist: 'Gurmat Sidhant Sangat',
    category: 'Simran & Naam Abhyas',
    durationSec: 20,
    audioUrl: '/sample-audio/track-01-simran.wav',
    visibility: 'public',
  },
  {
    id: 'sample-asa-di-vaar-02',
    title: 'Asa Di Vaar — Shabad Vichar (Sample)',
    titlePa: 'ਆਸਾ ਦੀ ਵਾਰ — ਸ਼ਬਦ ਵਿਚਾਰ (ਨਮੂਨਾ)',
    titleHi: 'आसा दी वार — शबद विचार (नमूना)',
    artist: 'Gurmat Sidhant Sangat',
    category: 'Asa Di Vaar',
    durationSec: 20,
    audioUrl: '/sample-audio/track-02-asa-di-vaar.wav',
    visibility: 'public',
  },
  {
    id: 'sample-rehras-03',
    title: 'Rehras Sahib — Evening Kirtan (Sample)',
    titlePa: 'ਰਹਰਾਸਿ ਸਾਹਿਬ — ਸੰਧਿਆ ਕੀਰਤਨ (ਨਮੂਨਾ)',
    titleHi: 'रहरास साहिब — संध्या कीर्तन (नमूना)',
    artist: 'Gurmat Sidhant Sangat',
    category: 'Evening Kirtan',
    durationSec: 20,
    audioUrl: '/sample-audio/track-03-rehras-sahib.wav',
    visibility: 'public',
  },
];

const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'gdms-punjabi',
    title: 'Fundamentals of Sikhism (Gurmat Darshan)',
    titlePa: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ (ਮੂਲ ਸਿਧਾਂਤ)',
    titleHi: 'गुरमत दर्शन (मूल सिद्धांत)',
    author: 'Gurmat Sidhant',
    language: 'pa',
    description:
      'Eighteen foundational chapters on the purpose of human life, Naam, Haumai, and Gurmat Simran.',
    visibility: 'public',
  },
  {
    id: 'naam-abhyas',
    title: 'Naam Abhyas Kamai Di Gurmat Vidhi',
    titlePa: 'ਨਾਮ ਅਭਿਆਸ ਕਮਾਈ ਦੀ ਗੁਰਮਤਿ ਵਿਧੀ',
    titleHi: 'नाम अभ्यास कमाई की गुरमत विधि',
    author: 'Gurmat Sidhant',
    language: 'pa',
    description: 'Practical devotional guidance on Gurmat meditation and shabad vichar.',
    visibility: 'public',
  },
];

function extractArray(raw: unknown, ...keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object');
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(obj[k])) {
        return (obj[k] as unknown[]).filter(
          (item): item is Record<string, unknown> => !!item && typeof item === 'object',
        );
      }
    }
  }
  return [];
}

/**
 * Returns playable Kirtan recordings. Always includes the local sample tracks first when
 * PUBLIC_MEDIA_BASE_URL is unset so Milestone 1 playback works reliably offline & in E2E tests.
 */
export function getRecordings(): TrackItem[] {
  const rawRecordings = getDataJson('recordings.json');
  const rawAuthors = getDataJson('authors.json');
  const rawCategories = getDataJson('categories.json');

  const authorMap = new Map<string, string>();
  for (const a of extractArray(rawAuthors, 'authors', 'items')) {
    const id = String(a.id ?? '');
    const name = String(a.name ?? a.title ?? '');
    if (id && name) authorMap.set(id, name);
  }

  const categoryMap = new Map<string, string>();
  for (const c of extractArray(rawCategories, 'categories', 'items')) {
    const id = String(c.id ?? '');
    const name = String(c.name ?? c.title ?? '');
    if (id && name) categoryMap.set(id, name);
  }

  const parsed: TrackItem[] = [];
  const hasRemoteBase = Boolean((import.meta.env.PUBLIC_MEDIA_BASE_URL || '').trim());

  for (const r of extractArray(rawRecordings, 'recordings', 'items', 'kirtan')) {
    if (r.visibility && r.visibility !== 'public') continue;
    const id = String(r.id ?? r.key ?? `rec-${parsed.length + 1}`);
    const title = String(r.title ?? r.name ?? 'Kirtan Recording');
    const authorId = String(r.authorId ?? r.author_id ?? '');
    const catId = String(r.categoryId ?? r.category_id ?? '');
    const artist = String(r.artist ?? r.author ?? authorMap.get(authorId) ?? 'Gurmat Sidhant');
    const category = String(r.category ?? categoryMap.get(catId) ?? 'Kirtan');
    const rawPath = String(r.mediaPath ?? r.audioPath ?? r.path ?? r.audioUrl ?? r.key ?? '');

    // If PUBLIC_MEDIA_BASE_URL is not configured yet, fall back to playable local sample audio
    // so E2E tests and local preview always have valid audio streams.
    const fallbackSample = SAMPLE_RECORDINGS[parsed.length % SAMPLE_RECORDINGS.length].audioUrl;
    const audioUrl =
      rawPath && (hasRemoteBase || rawPath.startsWith('http') || rawPath.startsWith('/sample-audio'))
        ? resolveMediaUrl(rawPath)
        : fallbackSample;

    const durationRaw = r.durationSeconds ?? r.durationSec;
    parsed.push({
      id,
      title,
      titlePa: r.gurmukhiTitle ? String(r.gurmukhiTitle) : r.titlePa ? String(r.titlePa) : undefined,
      titleHi: r.titleHi ? String(r.titleHi) : undefined,
      artist,
      category,
      durationSec: typeof durationRaw === 'number' ? durationRaw : undefined,
      audioUrl,
      visibility: 'public',
    });
  }

  // Always keep our verified playable sample tracks at the top in Milestone 1 when no remote media base URL is set
  if (!hasRemoteBase) {
    return [...SAMPLE_RECORDINGS, ...parsed.slice(0, 12)];
  }
  return parsed.length > 0 ? parsed : SAMPLE_RECORDINGS;
}

export function getBooks(): BookItem[] {
  const rawBooks = getDataJson('books.json');
  const rawAuthors = getDataJson('authors.json');

  const authorMap = new Map<string, string>();
  for (const a of extractArray(rawAuthors, 'authors', 'items')) {
    const id = String(a.id ?? '');
    const name = String(a.name ?? a.title ?? '');
    if (id && name) authorMap.set(id, name);
  }

  const parsed: BookItem[] = [];
  for (const b of extractArray(rawBooks, 'books', 'items')) {
    if (b.visibility && b.visibility !== 'public') continue;
    const id = String(b.id ?? b.key ?? `book-${parsed.length + 1}`);
    const title = String(b.title ?? b.name ?? 'Gurmat Book');
    const authorId = String(b.authorId ?? b.author_id ?? '');
    const author = String(b.author ?? authorMap.get(authorId) ?? 'Gurmat Sidhant');
    const rawPdf = String(b.pdfPath ?? b.mediaPath ?? b.pdfUrl ?? '');
    const rawCover = String(b.coverImagePath ?? b.coverPath ?? b.imagePath ?? b.coverUrl ?? '');

    parsed.push({
      id,
      title,
      titlePa: b.titlePa ? String(b.titlePa) : undefined,
      titleHi: b.titleHi ? String(b.titleHi) : undefined,
      author,
      language: b.language ? String(b.language) : undefined,
      pdfUrl: rawPdf ? resolveMediaUrl(rawPdf) : undefined,
      coverUrl: rawCover ? resolveMediaUrl(rawCover) : undefined,
      description: b.description ? String(b.description) : undefined,
      visibility: 'public',
    });
  }

  return parsed.length > 0 ? parsed : SAMPLE_BOOKS;
}

export const FALLBACK_LEGACY_REDIRECTS: LegacyRedirectMap = {
  languages: {
    pb: 'pa',
    pa: 'pa',
    hn: 'hi',
    hi: 'hi',
    en: 'en',
  },
  routes: {
    '/home': '/books/intro',
    '/kirtan': '/kirtan',
    '/books': '/books',
  },
  chapters: {
    'intro/intro': 'books/intro',
    intro: 'books/intro',
    'gdms/ch01': 'books/gdms/ch01',
    'gdms/ch02': 'books/gdms/ch02',
    'gdms/ch03': 'books/gdms/ch03',
    'gdms/ch04': 'books/gdms/ch04',
    'gdms/ch05': 'books/gdms/ch05',
    'gdms/ch06': 'books/gdms/ch06',
    'gdms/ch07': 'books/gdms/ch07',
    'gdms/ch08': 'books/gdms/ch08',
    'gdms/ch09': 'books/gdms/ch09',
    'gdms/ch10': 'books/gdms/ch10',
    'gdms/ch11': 'books/gdms/ch11',
    'gdms/ch12': 'books/gdms/ch12',
    'gdms/ch13': 'books/gdms/ch13',
    'gdms/ch14': 'books/gdms/ch14',
    'gdms/ch15': 'books/gdms/ch15',
    'gdms/ch16': 'books/gdms/ch16',
    'gdms/ch17': 'books/gdms/ch17',
    'gdms/ch18': 'books/gdms/ch18',
  },
};

export function getLegacyRedirects(): LegacyRedirectMap {
  const raw = getDataJson('legacy-redirects.json');
  const merged: LegacyRedirectMap = {
    languages: { ...FALLBACK_LEGACY_REDIRECTS.languages },
    routes: { ...FALLBACK_LEGACY_REDIRECTS.routes },
    chapters: { ...FALLBACK_LEGACY_REDIRECTS.chapters },
  };

  if (!raw || typeof raw !== 'object') {
    return merged;
  }

  const obj = raw as Record<string, unknown>;
  const langMapSource = (obj.langMap ?? obj.languages) as Record<string, unknown> | undefined;
  if (langMapSource && typeof langMapSource === 'object') {
    for (const [k, v] of Object.entries(langMapSource)) {
      if (v === 'pa' || v === 'hi' || v === 'en') {
        merged.languages[k.toLowerCase()] = v;
      }
    }
  }

  const chapterMapSource = (obj.homePathMap ?? obj.chapters) as Record<string, unknown> | undefined;
  if (chapterMapSource && typeof chapterMapSource === 'object') {
    for (const [k, v] of Object.entries(chapterMapSource)) {
      if (typeof v === 'string') {
        merged.chapters[k] = v.replace(/^\/+/, '');
      }
    }
  }

  const routeMapSource = (obj.routeMap ?? obj.routes) as Record<string, unknown> | undefined;
  if (routeMapSource && typeof routeMapSource === 'object') {
    for (const [k, v] of Object.entries(routeMapSource)) {
      if (typeof v === 'string') {
        merged.routes[k] = v;
      }
    }
  }

  const list = extractArray(raw, 'redirects', 'mappings', 'rules');
  for (const item of list) {
    const legacyPath = String(item.legacyParam ?? item.p ?? item.sourceParam ?? '').trim();
    const target = String(item.targetPath ?? item.to ?? item.v2Path ?? '').trim();
    if (legacyPath && target) {
      const stripped = target.replace(/^\/(pa|hi|en)\//, '').replace(/^\/+/, '');
      if (stripped) {
        merged.chapters[legacyPath] = stripped;
      }
    }
  }

  return merged;
}
