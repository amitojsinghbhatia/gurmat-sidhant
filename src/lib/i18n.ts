export type Lang = 'pa' | 'hi' | 'en';

export const SUPPORTED_LANGS: readonly Lang[] = ['pa', 'hi', 'en'] as const;

export const LANG_META: Record<
  Lang,
  { code: Lang; nativeName: string; englishName: string; dir: 'ltr'; htmlLang: string }
> = {
  pa: {
    code: 'pa',
    nativeName: 'ਪੰਜਾਬੀ',
    englishName: 'Punjabi',
    dir: 'ltr',
    htmlLang: 'pa',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    dir: 'ltr',
    htmlLang: 'hi',
  },
  en: {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    dir: 'ltr',
    htmlLang: 'en',
  },
};

export interface UiStrings {
  siteTitle: string;
  siteTagline: string;
  skipToContent: string;
  nav: {
    home: string;
    books: string;
    kirtan: string;
    search: string;
    proofread: string;
  };
  themes: {
    label: string;
    parchment: string;
    saffron: string;
    night: string;
  };
  langLabel: string;
  home: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    readCta: string;
    kirtanCta: string;
    featuredChapters: string;
    featuredKirtan: string;
    englishNoticeTitle: string;
    englishNoticeBody: string;
    switchToPunjabi: string;
    switchToHindi: string;
  };
  books: {
    title: string;
    subtitle: string;
    chaptersHeading: string;
    pdfHeading: string;
    readChapter: string;
    openPdf: string;
    prevChapter: string;
    nextChapter: string;
    backToBooks: string;
    pannaLabel: string;
  };
  kirtan: {
    title: string;
    subtitle: string;
    playNow: string;
    addToQueue: string;
    inQueue: string;
    playing: string;
  };
  search: {
    title: string;
    subtitle: string;
    placeholder: string;
    devFallbackNote: string;
  };
  proofread: {
    title: string;
    subtitle: string;
    legacyColumn: string;
    unicodeColumn: string;
    encodingColumn: string;
    blockColumn: string;
    allChapters: string;
  };
  player: {
    regionLabel: string;
    play: string;
    pause: string;
    previous: string;
    next: string;
    seek: string;
    queue: string;
    queueEmpty: string;
    nowPlaying: string;
    removeFromQueue: string;
  };
  footer: {
    note: string;
  };
}

export const UI_STRINGS: Record<Lang, UiStrings> = {
  pa: {
    siteTitle: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ',
    siteTagline: 'ਕੀਰਤਨ, ਗੁਰਮਤਿ ਸਾਹਿਤ ਅਤੇ ਨਾਮ ਅਭਿਆਸ',
    skipToContent: 'ਮੁੱਖ ਸਮੱਗਰੀ ਤੇ ਜਾਓ',
    nav: {
      home: 'ਮੁੱਖ ਪੰਨਾ',
      books: 'ਪੁਸਤਕਾਂ',
      kirtan: 'ਕੀਰਤਨ',
      search: 'ਖੋਜ',
      proofread: 'ਪਰੂਫ਼ਰੀਡ',
    },
    themes: {
      label: 'ਥੀਮ',
      parchment: 'ਪਾਰਚਮੈਂਟ',
      saffron: 'ਕੇਸਰੀ',
      night: 'ਰਾਤ',
    },
    langLabel: 'ਭਾਸ਼ਾ',
    home: {
      eyebrow: 'ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ',
      heading: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ',
      subtitle:
        'ਸ਼ਬਦ ਕੀਰਤਨ, ਗੁਰਮਤਿ ਦਰਸ਼ਨ ਅਤੇ ਨਾਮ ਸਿਮਰਨ ਦੇ ਮੂਲ ਸਿਧਾਂਤਾਂ ਦਾ ਸ਼ਾਂਤ ਅਤੇ ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਸੰਗ੍ਰਹਿ।',
      readCta: 'ਪਾਠ ਸ਼ੁਰੂ ਕਰੋ',
      kirtanCta: 'ਕੀਰਤਨ ਸੁਣੋ',
      featuredChapters: 'ਮੁੱਖ ਅਧਿਆਇ (ਗੁਰਮਤਿ ਦਰਸ਼ਨ)',
      featuredKirtan: 'ਕੀਰਤਨ ਸੰਗ੍ਰਹਿ',
      englishNoticeTitle: '',
      englishNoticeBody: '',
      switchToPunjabi: 'ਪੰਜਾਬੀ ਵਿੱਚ ਪੜ੍ਹੋ',
      switchToHindi: 'हिन्दी में पढ़ें',
    },
    books: {
      title: 'ਗੁਰਮਤਿ ਪੁਸਤਕਾਂ ਅਤੇ ਅਧਿਆਇ',
      subtitle: 'ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ ਵਿੱਚ ਗੁਰਮਤਿ ਦਰਸ਼ਨ ਦੇ ਅਧਿਆਇ ਅਤੇ ਪੀ.ਡੀ.ਐਫ਼. ਪੁਸਤਕਾਂ।',
      chaptersHeading: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ — ਅਧਿਆਇ',
      pdfHeading: 'ਪ੍ਰਕਾਸ਼ਿਤ ਪੁਸਤਕਾਂ (PDF)',
      readChapter: 'ਅਧਿਆਇ ਪੜ੍ਹੋ',
      openPdf: 'PDF ਖੋਲ੍ਹੋ',
      prevChapter: 'ਪਿਛਲਾ ਅਧਿਆਇ',
      nextChapter: 'ਅਗਲਾ ਅਧਿਆਇ',
      backToBooks: 'ਸਾਰੀਆਂ ਪੁਸਤਕਾਂ',
      pannaLabel: 'ਪੰਨਾ',
    },
    kirtan: {
      title: 'ਕੀਰਤਨ ਆਡੀਓ ਸੰਗ੍ਰਹਿ',
      subtitle: 'ਕਿਸੇ ਵੀ ਸ਼ਬਦ ਨੂੰ ਚਲਾਓ — ਪੰਨੇ ਬਦਲਣ ਤੇ ਵੀ ਕੀਰਤਨ ਨਿਰੰਤਰ ਚੱਲਦਾ ਰਹੇਗਾ।',
      playNow: 'ਚਲਾਓ',
      addToQueue: 'ਕਤਾਰ ਵਿੱਚ ਜੋੜੋ',
      inQueue: 'ਕਤਾਰ ਵਿੱਚ ਸ਼ਾਮਲ',
      playing: 'ਚੱਲ ਰਿਹਾ ਹੈ',
    },
    search: {
      title: 'ਖੋਜ',
      subtitle: 'ਸਾਰੇ ਪੰਜਾਬੀ (ਗੁਰਮੁਖੀ), ਹਿੰਦੀ ਅਤੇ ਕੀਰਤਨ ਪੰਨਿਆਂ ਵਿੱਚ ਖੋਜ ਕਰੋ।',
      placeholder: 'ਸ਼ਬਦ, ਅਧਿਆਇ ਜਾਂ ਵਿਸ਼ਾ ਖੋਜੋ…',
      devFallbackNote: 'ਖੋਜ ਇੰਡੈਕਸ (Pagefind) `npm run build` ਤੋਂ ਬਾਅਦ ਤਿਆਰ ਹੁੰਦਾ ਹੈ।',
    },
    proofread: {
      title: 'ਗੁਰਮੁਖੀ ਪਰੂਫ਼ਰੀਡਿੰਗ ਤੁਲਨਾ',
      subtitle: 'ਪੁਰਾਣੇ ਲੀਗੇਸੀ ਫ਼ੌਂਟ (AnmolLipi / GURM058 / GurbaniAkhar) ਅਤੇ ਨਵੇਂ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ ਦੀ ਨਾਲ-ਨਾਲ ਜਾਂਚ।',
      legacyColumn: 'ਲੀਗੇਸੀ ਸਰੋਤ (Legacy ASCII)',
      unicodeColumn: 'ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ (Unicode)',
      encodingColumn: 'ਐਨਕੋਡਿੰਗ',
      blockColumn: 'ਬਲਾਕ',
      allChapters: 'ਸਾਰੇ ਅਧਿਆਇ',
    },
    player: {
      regionLabel: 'ਨਿਰੰਤਰ ਕੀਰਤਨ ਪਲੇਅਰ',
      play: 'ਚਲਾਓ',
      pause: 'ਰੋਕੋ',
      previous: 'ਪਿਛਲਾ ਸ਼ਬਦ',
      next: 'ਅਗਲਾ ਸ਼ਬਦ',
      seek: 'ਸਮਾਂ ਬਦਲੋ',
      queue: 'ਕਤਾਰ',
      queueEmpty: 'ਕਤਾਰ ਖਾਲੀ ਹੈ',
      nowPlaying: 'ਹੁਣ ਚੱਲ ਰਿਹਾ ਹੈ',
      removeFromQueue: 'ਕਤਾਰ ਵਿੱਚੋਂ ਹਟਾਓ',
    },
    footer: {
      note: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ v2 — ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ, ਦੇਵਨਾਗਰੀ ਅਤੇ ਨਿਰੰਤਰ ਕੀਰਤਨ।',
    },
  },
  hi: {
    siteTitle: 'गुरमत सिद्धांत',
    siteTagline: 'कीर्तन, गुरमत साहित्य एवं नाम अभ्यास',
    skipToContent: 'मुख्य सामग्री पर जाएँ',
    nav: {
      home: 'मुख्य पृष्ठ',
      books: 'पुस्तकें',
      kirtan: 'कीर्तन',
      search: 'खोज',
      proofread: 'प्रूफ़रीड',
    },
    themes: {
      label: 'थीम',
      parchment: 'पार्चमेंट',
      saffron: 'केसरी',
      night: 'रात्रि',
    },
    langLabel: 'भाषा',
    home: {
      eyebrow: 'ੴ सतिगुर प्रसादि',
      heading: 'गुरमत सिद्धांत',
      subtitle:
        'शबद कीर्तन, गुरमत दर्शन तथा नाम सिमरन के मूल सिद्धांतों का शांत एवं शुद्ध यूनिकोड संग्रह।',
      readCta: 'पाठ प्रारंभ करें',
      kirtanCta: 'कीर्तन सुनें',
      featuredChapters: 'मुख्य अध्याय (गुरमत दर्शन)',
      featuredKirtan: 'कीर्तन संग्रह',
      englishNoticeTitle: '',
      englishNoticeBody: '',
      switchToPunjabi: 'ਪੰਜਾਬੀ ਵਿੱਚ ਪੜ੍ਹੋ',
      switchToHindi: 'हिन्दी में पढ़ें',
    },
    books: {
      title: 'गुरमत पुस्तकें एवं अध्याय',
      subtitle: 'शुद्ध यूनिकोड देवनागरी में गुरमत दर्शन के अध्याय तथा प्रकाशित पुस्तकें।',
      chaptersHeading: 'गुरमत दर्शन — अध्याय',
      pdfHeading: 'प्रकाशित पुस्तकें (PDF)',
      readChapter: 'अध्याय पढ़ें',
      openPdf: 'PDF खोलें',
      prevChapter: 'पिछला अध्याय',
      nextChapter: 'अगला अध्याय',
      backToBooks: 'सभी पुस्तकें',
      pannaLabel: 'पन्ना',
    },
    kirtan: {
      title: 'कीर्तन ऑडियो संग्रह',
      subtitle: 'कोई भी शबद चलाएँ — पृष्ठ बदलने पर भी कीर्तन निरंतर चलता रहेगा।',
      playNow: 'चलाएँ',
      addToQueue: 'क़तार में जोड़ें',
      inQueue: 'क़तार में शामिल',
      playing: 'चल रहा है',
    },
    search: {
      title: 'खोज',
      subtitle: 'सभी हिन्दी, पंजाबी (गुरमुखी) एवं कीर्तन पृष्ठों में खोजें।',
      placeholder: 'शबद, अध्याय या विषय खोजें…',
      devFallbackNote: 'खोज इंडेक्स (Pagefind) `npm run build` के बाद तैयार होता है।',
    },
    proofread: {
      title: 'गुरमुखी प्रूफ़रीडिंग तुलना',
      subtitle: 'पुराने लीगेसी फ़ॉन्ट और नए यूनिकोड गुरमुखी की समानांतर जाँच।',
      legacyColumn: 'लीगेसी स्रोत',
      unicodeColumn: 'यूनिकोड गुरमुखी',
      encodingColumn: 'एनकोडिंग',
      blockColumn: 'ब्लॉक',
      allChapters: 'सभी अध्याय',
    },
    player: {
      regionLabel: 'निरंतर कीर्तन प्लेयर',
      play: 'चलाएँ',
      pause: 'रोकें',
      previous: 'पिछला शबद',
      next: 'अगला शबद',
      seek: 'समय बदलें',
      queue: 'क़तार',
      queueEmpty: 'क़तार खाली है',
      nowPlaying: 'अभी चल रहा है',
      removeFromQueue: 'क़तार से हटाएँ',
    },
    footer: {
      note: 'गुरमत सिद्धांत v2 — शुद्ध यूनिकोड गुरमुखी, देवनागरी एवं निरंतर कीर्तन।',
    },
  },
  en: {
    siteTitle: 'Gurmat Sidhant',
    siteTagline: 'Kirtan recordings, Gurmat literature & Naam Simran',
    skipToContent: 'Skip to main content',
    nav: {
      home: 'Home',
      books: 'Books',
      kirtan: 'Kirtan',
      search: 'Search',
      proofread: 'Proofread',
    },
    themes: {
      label: 'Theme',
      parchment: 'Parchment',
      saffron: 'Saffron',
      night: 'Night',
    },
    langLabel: 'Language',
    home: {
      eyebrow: 'Ik Onkar Satgur Prasad',
      heading: 'Gurmat Sidhant',
      subtitle:
        'A calm reading and listening archive for Shabad Kirtan and the foundational teachings of Gurmat.',
      readCta: 'Browse Books',
      kirtanCta: 'Listen to Kirtan',
      featuredChapters: 'Foundational Chapters (Available in Punjabi & Hindi)',
      featuredKirtan: 'Featured Kirtan Recordings',
      englishNoticeTitle: 'English Interface — Devotional Texts in Punjabi & Hindi',
      englishNoticeBody:
        'The English interface helps you navigate the archive, listen to Kirtan, and search titles. Full book chapters and spiritual discourses are authored in Punjabi (Unicode Gurmukhi) and Hindi (Unicode Devanagari).',
      switchToPunjabi: 'Read in Punjabi (ਪੰਜਾਬੀ)',
      switchToHindi: 'Read in Hindi (हिन्दी)',
    },
    books: {
      title: 'Books & Chapters',
      subtitle:
        'Browse Fundamentals of Sikhism (Gurmat Darshan) chapters in Punjabi (Gurmukhi) or Hindi (Devanagari), plus downloadable books.',
      chaptersHeading: 'Fundamentals of Sikhism — Chapters',
      pdfHeading: 'Published Books (PDF)',
      readChapter: 'Read Chapter',
      openPdf: 'Open PDF',
      prevChapter: 'Previous Chapter',
      nextChapter: 'Next Chapter',
      backToBooks: 'All Books',
      pannaLabel: 'Ang / Panna',
    },
    kirtan: {
      title: 'Kirtan Audio Archive',
      subtitle:
        'Start any recording — audio continues uninterrupted in the persistent mini-player as you browse.',
      playNow: 'Play',
      addToQueue: 'Add to Queue',
      inQueue: 'Added to Queue',
      playing: 'Playing',
    },
    search: {
      title: 'Search Archive',
      subtitle: 'Full-text static search across Punjabi (Gurmukhi), Hindi (Devanagari), and Kirtan titles.',
      placeholder: 'Search chapters, shabads, or topics…',
      devFallbackNote: 'Pagefind index is generated during `npm run build`.',
    },
    proofread: {
      title: 'Gurmukhi Conversion Proofreading',
      subtitle:
        'Side-by-side verification comparing legacy ASCII font blocks against converted Unicode Gurmukhi.',
      legacyColumn: 'Legacy Source (ASCII)',
      unicodeColumn: 'Converted Unicode Gurmukhi',
      encodingColumn: 'Encoding',
      blockColumn: 'Block',
      allChapters: 'All Chapters',
    },
    player: {
      regionLabel: 'Persistent Kirtan Mini-Player',
      play: 'Play',
      pause: 'Pause',
      previous: 'Previous track',
      next: 'Next track',
      seek: 'Seek playback position',
      queue: 'Queue',
      queueEmpty: 'Queue is empty',
      nowPlaying: 'Now Playing',
      removeFromQueue: 'Remove from queue',
    },
    footer: {
      note: 'Gurmat Sidhant v2 — Unicode Gurmukhi, Devanagari, and uninterrupted Kirtan playback.',
    },
  },
};

/**
 * Default to noindex=true unless explicitly disabled via PUBLIC_NOINDEX="false" on production.
 */
export function isNoIndex(): boolean {
  const flag = import.meta.env.PUBLIC_NOINDEX;
  if (flag === undefined || flag === '') {
    return true;
  }
  return flag.toLowerCase() !== 'false' && flag !== '0';
}

/**
 * Map a current pathname (e.g. /pa/books/gdms/ch01) to the equivalent path in targetLang.
 * Special cases:
 * - /pa/proofread stays at /pa/proofread when switching to pa, or routes to /{targetLang}/books when leaving proofread for hi/en if needed (actually proofread is linked cleanly).
 * - /en/ does not duplicate full chapter prose; switching to en from a chapter goes to /en/books so user sees the bilingual availability notice.
 */
export function getLocalizedPath(currentPath: string, targetLang: Lang): string {
  const clean = currentPath.replace(/\/+$/, '') || '/';
  const match = clean.match(/^\/(pa|hi|en)(\/.*)?$/);
  const rest = match?.[2] ?? '';

  if (rest.startsWith('/proofread')) {
    return targetLang === 'pa' ? '/pa/proofread' : `/${targetLang}/`;
  }

  if (targetLang === 'en' && rest.startsWith('/books/')) {
    return '/en/books';
  }

  if (!rest || rest === '/') {
    return `/${targetLang}/`;
  }

  return `/${targetLang}${rest}`;
}
