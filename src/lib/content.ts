import { marked } from 'marked';

export interface ChapterEntry {
  slug: string; // e.g. "intro", "gdms/ch01", "gdms/ch02", "gdms/ch03"
  lang: 'pa' | 'hi';
  title: string;
  bookTitle?: string;
  order: number;
  panna?: string;
  markdown: string;
  html: string;
  excerpt: string;
}

export interface ProofreadBlock {
  id: string;
  encoding: string;
  legacyText: string;
  legacyHtml?: string;
  unicodeText: string;
  blockType?: string;
  warnings?: string[];
}

export interface ProofreadChapter {
  slug: string;
  title: string;
  sourceFile?: string;
  blocks: ProofreadBlock[];
}

// Dynamically load Markdown content and proofread JSON owned by @gurmukhi (src/content/)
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

const proofreadModules = import.meta.glob('../content/proofread/*.json', {
  eager: true,
}) as Record<string, { default?: unknown } & Record<string, unknown>>;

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
  const html = marked.parse(md, { async: false }) as string;
  // Enhance blockquotes with devotional .gurbani-quote class so typography rules apply cleanly
  return html.replace(/<blockquote>/g, '<blockquote class="gurbani-quote">');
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

ਗੁਰਮਤਿ ਸਿਧਾਂਤ ਦਾ ਮੁੱਖ ਮਨੋਰਥ ਗੁਰਬਾਣੀ ਦੇ ਸ਼ੁੱਧ ਅਧਿਆਤਮਿਕ ਸਿਧਾਂਤਾਂ, ਨਾਮ ਅਭਿਆਸ ਅਤੇ ਸ਼ਬਦ ਕੀਰਤਨ ਨੂੰ ਸ਼ਾਂਤ ਅਤੇ ਸਰਲ ਰੂਪ ਵਿੱਚ ਸੰਗਤ ਤੱਕ ਪਹੁੰਚਾਉਣਾ ਹੈ।

> ਮਨ ਤੇ ਧੋਖਾ ਤਾ ਲਹੈ ਜਾ ਸਿਫਤਿ ਕਰੀ ਅਰਦਾਸਿ ॥

ਇਸ ਸੰਗ੍ਰਹਿ ਵਿੱਚ ਗੁਰਮਤਿ ਦਰਸ਼ਨ ਦੇ ਅਧਿਆਇ ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ ਅਤੇ ਦੇਵਨਾਗਰੀ ਵਿੱਚ ਪੜ੍ਹੇ ਜਾ ਸਕਦੇ ਹਨ, ਅਤੇ ਕੀਰਤਨ ਨਿਰੰਤਰ ਸੁਣਿਆ ਜਾ ਸਕਦਾ ਹੈ।`,
  },
  {
    slug: 'gdms/ch01',
    title: 'ਜੀਵਨ ਮਨੋਰਥ',
    bookTitle: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ (Fundamentals of Sikhism)',
    order: 1,
    panna: 'ਪੰਨਾ 12',
    markdown: `> ਭਈ ਪਰਾਪਤਿ ਮਾਨੁਖ ਦੇਹੁਰੀਆ ॥ ਗੋਬਿੰਦ ਮਿਲਣ ਕੀ ਇਹ ਤੇਰੀ ਬਰੀਆ ॥

ਮਨੁੱਖਾ ਜਨਮ ਦਾ ਅਸਲ ਮਨੋਰਥ ਪਰਮਾਤਮਾ ਦੀ ਪ੍ਰਾਪਤੀ ਅਤੇ ਨਾਮ ਸਿਮਰਨ ਦੁਆਰਾ ਆਤਮਿਕ ਅਨੰਦ ਨੂੰ ਅਨੁਭਵ ਕਰਨਾ ਹੈ। ਸੰਸਾਰਕ ਪਦਾਰਥ ਕੇਵਲ ਸਫ਼ਰ ਦੇ ਸਾਧਨ ਹਨ, ਮੰਜ਼ਿਲ ਨਹੀਂ।

ਗੁਰਮਤਿ ਅਨੁਸਾਰ, ਜਦੋਂ ਮਨੁੱਖ ਗੁਰੂ ਦੇ ਸ਼ਬਦ ਨਾਲ ਜੁੜ ਕੇ ਨਾਮ ਜਪਦਾ ਹੈ, ਤਾਂ ਹਿਰਦੇ ਵਿੱਚ ਸ਼ਾਂਤੀ, ਪ੍ਰੇਮ ਅਤੇ ਸੇਵਾ ਦਾ ਪ੍ਰਕਾਸ਼ ਹੁੰਦਾ ਹੈ।`,
  },
  {
    slug: 'gdms/ch02',
    title: 'ਨਾਮ ਕੀ ਹੈ ?',
    bookTitle: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ (Fundamentals of Sikhism)',
    order: 2,
    panna: 'ਪੰਨਾ 18',
    markdown: `> ਨਾਮ ਕੇ ਧਾਰੇ ਸਗਲੇ ਜੰਤ ॥ ਨਾਮ ਕੇ ਧਾਰੇ ਖੰਡ ਬ੍ਰਹਮੰਡ ॥

ਨਾਮ ਕੇਵਲ ਇੱਕ ਸ਼ਬਦ ਜਾਂ ਅੱਖਰ ਨਹੀਂ, ਸਗੋਂ ਉਸ ਅਕਾਲ ਪੁਰਖ ਦੀ ਸਰਬ-ਵਿਆਪਕ ਚੇਤਨ ਸ਼ਕਤੀ ਦਾ ਅਨੁਭਵ ਹੈ ਜੋ ਸਾਰੀ ਸ੍ਰਿਸ਼ਟੀ ਨੂੰ ਆਸਰਾ ਦੇ ਰਹੀ ਹੈ।

ਗੁਰਬਾਣੀ ਵਿੱਚ ਨਾਮ ਸਿਮਰਨ ਨੂੰ ਸਭ ਤੋਂ ਉੱਚਾ ਧਰਮ ਦੱਸਿਆ ਗਿਆ ਹੈ। ਪ੍ਰੇਮ ਅਤੇ ਸ਼ਰਧਾ ਸਹਿਤ ਕੀਤੇ ਸਿਮਰਨ ਨਾਲ ਮਨ ਨਿਰਮਲ ਹੁੰਦਾ ਹੈ।`,
  },
  {
    slug: 'gdms/ch03',
    title: 'ਹਉਮੈ ਕੀ ਹੈ ?',
    bookTitle: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ (Fundamentals of Sikhism)',
    order: 3,
    panna: 'ਪੰਨਾ 25',
    markdown: `> ਹਉਮੈ ਦੀਰਘ ਰੋਗੁ ਹੈ ਦਾਰੂ ਭੀ ਇਸੁ ਮਾਹਿ ॥

ਹਉਮੈ ਦਾ ਅਰਥ ਹੈ ਪਰਮਾਤਮਾ ਤੋਂ ਵੱਖਰੀ ‘ਮੈਂ-ਮੇਰੀ’ ਦੀ ਭਾਵਨਾ। ਜਦੋਂ ਮਨੁੱਖ ਆਪਣੇ ਆਪ ਨੂੰ ਕਰਤਾ ਮੰਨ ਲੈਂਦਾ ਹੈ, ਤਦੋਂ ਚਿੰਤਾ, ਕ੍ਰੋਧ ਅਤੇ ਦੁੱਖ ਉਪਜਦੇ ਹਨ।

ਗੁਰੂ ਦੀ ਕਿਰਪਾ ਨਾਲ ਜਦੋਂ ਹੁਕਮ ਦੀ ਸਮਝ ਆਉਂਦੀ ਹੈ ਅਤੇ ਨਾਮ ਦਾ ਰਸ ਮਿਲਦਾ ਹੈ, ਤਦੋਂ ਹਉਮੈ ਦਾ ਰੋਗ ਦੂਰ ਹੋ ਜਾਂਦਾ ਹੈ।`,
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

गुरमत सिद्धांत का उद्देश्य गुरबाणी के शुद्ध आध्यात्मिक सिद्धांतों, नाम अभ्यास तथा शबद कीर्तन को शांत और सरल रूप में संगत तक पहुँचाना है।

> मन ते धोखा ता लहै जा सिफति करी अरदासि ॥

इस संग्रह में गुरमत दर्शन के अध्याय शुद्ध यूनिकोड देवनागरी एवं गुरमुखी में पढ़े जा सकते हैं।`,
  },
  {
    slug: 'gdms/ch01',
    title: 'जीवन उद्देश्य',
    bookTitle: 'गुरमत दर्शन (Fundamentals of Sikhism)',
    order: 1,
    panna: 'पन्ना 12',
    markdown: `> भई परापति मानुख देहुरीआ ॥ गोबिंद मिलण की इह तेरी बरीआ ॥

मनुष्य जन्म का वास्तविक उद्देश्य परमात्मा की प्राप्ति तथा नाम सिमरन के द्वारा आत्मिक आनंद का अनुभव करना है। सांसारिक पदार्थ केवल यात्रा के साधन हैं, लक्ष्य नहीं।

गुरमत के अनुसार जब मनुष्य गुरु के शबद से जुड़कर नाम जपता है, तब हृदय में शांति, प्रेम और सेवा का प्रकाश होता है।`,
  },
  {
    slug: 'gdms/ch02',
    title: 'नाम क्या है ?',
    bookTitle: 'गुरमत दर्शन (Fundamentals of Sikhism)',
    order: 2,
    panna: 'पन्ना 18',
    markdown: `> नाम के धारे सगले जंत ॥ नाम के धारे खंड ब्रहमंड ॥

नाम केवल एक शब्द नहीं, अपितु उस अकाल पुरख की सर्वव्यापक चेतन शक्ति का अनुभव है जो समस्त सृष्टि को आधार प्रदान कर रही है।

गुरबाणी में नाम सिमरन को सर्वोच्च धर्म बताया गया है। प्रेम और श्रद्धा से किया गया सिमरन मन को निर्मल बनाता है।`,
  },
  {
    slug: 'gdms/ch03',
    title: 'अहं (हउमै) क्या है ?',
    bookTitle: 'गुरमत दर्शन (Fundamentals of Sikhism)',
    order: 3,
    panna: 'पन्ना 25',
    markdown: `> हउमै दीरघ रोगु है दारू भी इसु माहि ॥

हउमै का अर्थ है परमात्मा से पृथक ‘मैं-मेरा’ का भाव। जब मनुष्य स्वयं को कर्ता मान बैठता है, तब चिंता और दुख उत्पन्न होते हैं।

गुरु की कृपा से जब हुक्म की समझ आती है और नाम का रस प्राप्त होता है, तब हउमै का रोग दूर हो जाता है।`,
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

  return Array.from(chaptersBySlug.values()).sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

export function getChapter(lang: 'pa' | 'hi', slug: string): ChapterEntry | undefined {
  return getChapters(lang).find((c) => c.slug === slug);
}

const FALLBACK_PROOFREAD: ProofreadChapter[] = [
  {
    slug: 'intro',
    title: 'Introduction (intro)',
    sourceFile: 'pb/intro/intro.html',
    blocks: [
      {
        id: 'intro-1',
        encoding: 'AnmolLipiThick',
        legacyText: 'mn qy DoKw qw lhY jw isPiq krI Ardwis ]',
        unicodeText: 'ਮਨ ਤੇ ਧੋਖਾ ਤਾ ਲਹੈ ਜਾ ਸਿਫਤਿ ਕਰੀ ਅਰਦਾਸਿ ॥',
        blockType: 'gurbani-quote',
      },
      {
        id: 'intro-2',
        encoding: 'GURM058',
        legacyText: 'gurmiq isDWq — jIvn mnOrQ Aqy nwm AiBAws',
        unicodeText: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ — ਜੀਵਨ ਮਨੋਰਥ ਅਤੇ ਨਾਮ ਅਭਿਆਸ',
        blockType: 'paragraph',
      },
    ],
  },
  {
    slug: 'gdms-ch01',
    title: 'Chapter 01 — ਜੀਵਨ ਮਨੋਰਥ (gdms/ch01)',
    sourceFile: 'pb/gdms/ch01.html',
    blocks: [
      {
        id: 'ch01-1',
        encoding: 'AnmolLipiThick',
        legacyText: 'jIvn mnOrQ',
        unicodeText: 'ਜੀਵਨ ਮਨੋਰਥ',
        blockType: 'title',
      },
      {
        id: 'ch01-2',
        encoding: 'GurbaniAkharThick',
        legacyText: 'BeI prwpiq mwnuK dyhurIAw ] goibMd imlx kI ieh qyrI brIAw ]',
        unicodeText: 'ਭਈ ਪਰਾਪਤਿ ਮਾਨੁਖ ਦੇਹੁਰੀਆ ॥ ਗੋਬਿੰਦ ਮਿਲਣ ਕੀ ਇਹ ਤੇਰੀ ਬਰੀਆ ॥',
        blockType: 'gurbani-quote',
      },
    ],
  },
  {
    slug: 'gdms-ch02',
    title: 'Chapter 02 — ਨਾਮ ਕੀ ਹੈ ? (gdms/ch02)',
    sourceFile: 'pb/gdms/ch02.html',
    blocks: [
      {
        id: 'ch02-1',
        encoding: 'AnmolLipiThick',
        legacyText: 'nwm kI hY ?',
        unicodeText: 'ਨਾਮ ਕੀ ਹੈ ?',
        blockType: 'title',
      },
      {
        id: 'ch02-2',
        encoding: 'GurbaniAkharThick',
        legacyText: 'nwm ky Dwry sgly jMq ] nwm ky Dwry KMf bRhmMf ]',
        unicodeText: 'ਨਾਮ ਕੇ ਧਾਰੇ ਸਗਲੇ ਜੰਤ ॥ ਨਾਮ ਕੇ ਧਾਰੇ ਖੰਡ ਬ੍ਰਹਮੰਡ ॥',
        blockType: 'gurbani-quote',
      },
    ],
  },
  {
    slug: 'gdms-ch03',
    title: 'Chapter 03 — ਹਉਮੈ ਕੀ ਹੈ ? (gdms/ch03)',
    sourceFile: 'pb/gdms/ch03.html',
    blocks: [
      {
        id: 'ch03-1',
        encoding: 'AnmolLipiThick',
        legacyText: 'haumY kI hY ?',
        unicodeText: 'ਹਉਮੈ ਕੀ ਹੈ ?',
        blockType: 'title',
      },
      {
        id: 'ch03-2',
        encoding: 'GurbaniAkharThick',
        legacyText: 'haumY dIrG rogu hY dwrU BI iesu mwih ]',
        unicodeText: 'ਹਉਮੈ ਦੀਰਘ ਰੋਗੁ ਹੈ ਦਾਰੂ ਭੀ ਇਸੁ ਮਾਹਿ ॥',
        blockType: 'gurbani-quote',
      },
    ],
  },
];

export function getProofreadChapters(): ProofreadChapter[] {
  const entries: ProofreadChapter[] = [];

  for (const [filePath, mod] of Object.entries(proofreadModules)) {
    const raw = (mod.default ?? mod) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') continue;
    const filename = filePath.split('/').pop()?.replace(/\.json$/i, '') ?? 'chapter';
    const rawBlocks = Array.isArray(raw.blocks)
      ? raw.blocks
      : Array.isArray(raw.items)
        ? raw.items
        : Array.isArray(raw)
          ? raw
          : [];

    const blocks: ProofreadBlock[] = rawBlocks
      .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
      .map((b, idx) => ({
        id: String(b.id ?? `${filename}-${idx + 1}`),
        encoding: String(b.encoding ?? b.font ?? b.fontClass ?? 'legacy'),
        legacyText: String(b.legacyText ?? b.legacy ?? b.source ?? b.original ?? ''),
        legacyHtml: b.legacyHtml ? String(b.legacyHtml) : undefined,
        unicodeText: String(b.unicodeText ?? b.unicode ?? b.converted ?? b.output ?? ''),
        blockType: b.blockType ? String(b.blockType) : b.type ? String(b.type) : undefined,
        warnings: Array.isArray(b.warnings) ? b.warnings.map(String) : undefined,
      }));

    if (blocks.length > 0) {
      entries.push({
        slug: String(raw.slug ?? filename),
        title: String(raw.title ?? filename),
        sourceFile: raw.sourceFile ? String(raw.sourceFile) : undefined,
        blocks,
      });
    }
  }

  return entries.length > 0
    ? entries.sort((a, b) => a.slug.localeCompare(b.slug))
    : FALLBACK_PROOFREAD;
}
