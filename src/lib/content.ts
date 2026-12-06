import { getCollection, type CollectionEntry } from 'astro:content';
import type { ContentLang } from './i18n';

export interface ChapterMeta {
  entry: CollectionEntry<'pa'> | CollectionEntry<'hi'>;
  slug: string; // "intro", "gdms/ch01".."gdms/ch18"
  lang: ContentLang;
  title: string;
  bookTitle: string;
  author?: string;
  order: number; // 0 for intro, 1..18 for chapters
  chapterNumber: number | null; // null for intro, 1..18 for chapters
  readingMinutes: number;
  summary?: string;
}

function normalizeEntrySlug(entry: CollectionEntry<'pa'> | CollectionEntry<'hi'>): string {
  if (entry.data.slug) {
    return entry.data.slug.replace(/^\/+|\/+$/g, '');
  }
  const cleaned = entry.id.replace(/\.md$/i, '').replace(/\/index$/i, '');
  return cleaned === 'intro/intro' ? 'intro' : cleaned;
}

function estimateReadingMinutes(markdownBody?: string): number {
  if (!markdownBody) return 3;
  const words = markdownBody
    .replace(/[#>*_`[\]()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 160));
}

function cleanChapterTitle(rawTitle: string, lang: ContentLang): string {
  // Remove mixed-script parenthetical "(Introduction)" from Punjabi/Hindi titles for crisp native display
  if (lang === 'pa' && rawTitle.trim() === 'ਭੂਮਿਕਾ (Introduction)') {
    return 'ਭੂਮਿਕਾ';
  }
  if (lang === 'hi' && rawTitle.trim() === 'भूमिका (Introduction)') {
    return 'भूमिका';
  }
  return rawTitle.trim();
}

export async function getChapters(lang: ContentLang): Promise<ChapterMeta[]> {
  const entries = await getCollection(lang, (entry) => entry.data.visibility !== 'private');

  const chapters: ChapterMeta[] = entries.map((entry) => {
    const slug = normalizeEntrySlug(entry);
    const order = typeof entry.data.order === 'number' ? entry.data.order : 99;
    const chMatch = slug.match(/^gdms\/ch(\d+)$/i);
    const chapterNumber = chMatch ? parseInt(chMatch[1], 10) : null;

    return {
      entry,
      slug,
      lang,
      title: cleanChapterTitle(entry.data.title, lang),
      bookTitle:
        entry.data.bookTitle ||
        (lang === 'hi' ? 'गुरमत के मौलिक सिद्धांत' : 'ਗੁਰਮਤਿ ਦੇ ਮੂਲਿਕ ਸਿਧਾਂਤ'),
      author: entry.data.author,
      order,
      chapterNumber,
      readingMinutes: estimateReadingMinutes(entry.body),
      summary: entry.data.summary,
    };
  });

  return chapters.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}
