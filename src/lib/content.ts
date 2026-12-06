import { marked } from 'marked';

export interface ChapterEntry {
  slug: string; // e.g. "intro", "gdms/ch01".."gdms/ch18"
  lang: 'pa' | 'hi';
  title: string;
  bookTitle?: string;
  order: number;
  panna?: string;
  markdown: string;
  html: string;
  excerpt: string;
}

// Dynamically load Markdown content owned by @gurmukhi (src/content/)
const paMarkdownFiles = import.meta.glob('../content/pa/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const hiMarkdownFiles = import.meta.glob('../content/hi/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function parseFrontmatter(raw: string): { data: Record<string, string>; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { data: {}, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { data: {}, body: normalized };
  }
  const fmBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const data: Record<string, string> = {};
  for (const line of fmBlock.split('\n')) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    let val = line.slice(colon + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) data[key] = val;
  }
  return { data, body };
}

function renderMarkdown(md: string): string {
  const rawHtml = marked.parse(md, { async: false }) as string;
  // Enhance blockquotes with devotional .gurbani-quote class and lift trailing panna citations
  // (`— <em>ਪੰਨਾ N</em>` / `— <em>पन्ना N</em>`) into semantic <cite class="panna-ref"> elements.
  return rawHtml
    .replace(/<blockquote>/g, '<blockquote class="gurbani-quote">')
    .replace(
      /(<blockquote class="gurbani-quote">[\s\S]*?)(?:<br\s*\/?>\s*|\s+)—\s*<em>([^<]+)<\/em>\s*<\/p>\s*<\/blockquote>/g,
      '$1</p><cite class="panna-ref">— $2</cite></blockquote>',
    );
}

function extractExcerpt(md: string): string {
  const plain = md
    .replace(/^#+\s+/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[*_`[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 160 ? `${plain.slice(0, 157)}…` : plain;
}

function normalizeSlug(rawPath: string, lang: 'pa' | 'hi'): string {
  const marker = `/content/${lang}/`;
  const idx = rawPath.indexOf(marker);
  let rel = idx >= 0 ? rawPath.slice(idx + marker.length) : rawPath;
  rel = rel.replace(/\.md$/i, '').replace(/\/index$/i, '');
  if (rel === 'intro/intro') rel = 'intro';
  return rel;
}

const DEFAULT_ORDER: Record<string, number> = {
  intro: 0,
  'gdms/ch01': 1,
  'gdms/ch02': 2,
  'gdms/ch03': 3,
};

const FALLBACK_CHAPTERS_PA: Array<{
  slug: string;
  title: string;
  bookTitle: string;
  order: number;
  panna: string;
  markdown: string;
}> = [
  {
    slug: 'intro',
    title: 'ਭੂਮਿਕਾ (Introduction)',
    bookTitle: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ',
    order: 0,
    panna: 'ਪੰਨਾ 1',
    markdown: `> ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥

ਗੁਰਮਤਿ ਸਿਧਾਂਤ ਦਾ ਮੁੱਖ ਮਨੋਰਥ ਗੁਰਬਾਣੀ ਦੇ ਸ਼ੁੱਧ ਅਧਿਆਤਮਿਕ ਸਿਧਾਂਤਾਂ, ਨਾਮ ਅਭਿਆਸ ਅਤੇ ਸ਼ਬਦ ਕੀਰਤਨ ਨੂੰ ਸ਼ਾਂਤ ਅਤੇ ਸਰਲ ਰੂਪ ਵਿੱਚ ਸੰਗਤ ਤੱਕ ਪਹੁੰਚਾਉਣਾ ਹੈ।`,
  },
  {
    slug: 'gdms/ch01',
    title: 'ਜੀਵਨ ਮਨੋਰਥ',
    bookTitle: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ (Fundamentals of Sikhism)',
    order: 1,
    panna: 'ਪੰਨਾ 12',
    markdown: `> ਭਈ ਪਰਾਪਤਿ ਮਾਨੁਖ ਦੇਹੁਰੀਆ ॥ ਗੋਬਿੰਦ ਮਿਲਣ ਕੀ ਇਹ ਤੇਰੀ ਬਰੀਆ ॥

ਮਨੁੱਖਾ ਜਨਮ ਦਾ ਅਸਲ ਮਨੋਰਥ ਪਰਮਾਤਮਾ ਦੀ ਪ੍ਰਾਪਤੀ ਅਤੇ ਨਾਮ ਸਿਮਰਨ ਦੁਆਰਾ ਆਤਮਿਕ ਅਨੰਦ ਨੂੰ ਅਨੁਭਵ ਕਰਨਾ ਹੈ।`,
  },
];

const FALLBACK_CHAPTERS_HI: Array<{
  slug: string;
  title: string;
  bookTitle: string;
  order: number;
  panna: string;
  markdown: string;
}> = [
  {
    slug: 'intro',
    title: 'भूमिका (Introduction)',
    bookTitle: 'गुरमत सिद्धांत',
    order: 0,
    panna: 'पन्ना 1',
    markdown: `> ੴ सति नामु करता पुरखु निरभउ निरवैरु अकाल मूरति अजूनी सैभं गुर प्रसादि ॥

गुरमत सिद्धांत का उद्देश्य गुरबाणी के शुद्ध आध्यात्मिक सिद्धांतों, नाम अभ्यास तथा शबद कीर्तन को शांत और सरल रूप में संगत तक पहुँचाना है।`,
  },
  {
    slug: 'gdms/ch01',
    title: 'जीवन उद्देश्य',
    bookTitle: 'गुरमत दर्शन (Fundamentals of Sikhism)',
    order: 1,
    panna: 'पन्ना 12',
    markdown: `> भई परापति मानुख देहुरीआ ॥ गोबिंद मिलण की इह तेरी बरीआ ॥

मनुष्य जन्म का वास्तविक उद्देश्य परमात्मा की प्राप्ति तथा नाम सिमरन के द्वारा आत्मिक आनंद का अनुभव करना है।`,
  },
];

export function getChapters(lang: 'pa' | 'hi'): ChapterEntry[] {
  const globMap = lang === 'pa' ? paMarkdownFiles : hiMarkdownFiles;
  const chaptersBySlug = new Map<string, ChapterEntry>();

  const fallbacks = lang === 'pa' ? FALLBACK_CHAPTERS_PA : FALLBACK_CHAPTERS_HI;
  for (const fb of fallbacks) {
    chaptersBySlug.set(fb.slug, {
      slug: fb.slug,
      lang,
      title: fb.title,
      bookTitle: fb.bookTitle,
      order: fb.order,
      panna: fb.panna,
      markdown: fb.markdown,
      html: renderMarkdown(fb.markdown),
      excerpt: extractExcerpt(fb.markdown),
    });
  }

  for (const [filePath, rawContent] of Object.entries(globMap)) {
    const slug = normalizeSlug(filePath, lang);
    const { data, body } = parseFrontmatter(rawContent);
    const fallback = chaptersBySlug.get(slug);
    const firstHeading = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
    const title = data.title || firstHeading || fallback?.title || slug;
    const orderNum = data.order ? Number(data.order) : (DEFAULT_ORDER[slug] ?? 99);
    const bodyWithoutDuplicateH1 = body.replace(/^#\s+.+\n+/, '');

    chaptersBySlug.set(slug, {
      slug,
      lang,
      title,
      bookTitle: data.book || data.bookTitle || fallback?.bookTitle || 'Gurmat Darshan',
      order: Number.isFinite(orderNum) ? orderNum : 99,
      panna: data.panna || fallback?.panna,
      markdown: bodyWithoutDuplicateH1 || body,
      html: renderMarkdown(bodyWithoutDuplicateH1 || body),
      excerpt: extractExcerpt(bodyWithoutDuplicateH1 || body),
    });
  }

  return Array.from(chaptersBySlug.values()).sort(
    (a, b) => a.order - b.order || a.slug.localeCompare(b.slug),
  );
}

export function getChapter(lang: 'pa' | 'hi', slug: string): ChapterEntry | undefined {
  return getChapters(lang).find((c) => c.slug === slug);
}
