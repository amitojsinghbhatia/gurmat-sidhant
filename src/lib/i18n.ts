export type ContentLang = 'pa' | 'hi';

export const SUPPORTED_LANGS: readonly ContentLang[] = ['pa', 'hi'] as const;

export interface DualLabel {
  en: string;
  native: string;
}

export const LANG_META: Record<
  ContentLang,
  { code: ContentLang; nativeName: string; englishName: string; dir: 'ltr'; htmlLang: string; ogLocale: string }
> = {
  pa: {
    code: 'pa',
    nativeName: 'ਪੰਜਾਬੀ',
    englishName: 'Punjabi',
    dir: 'ltr',
    htmlLang: 'pa',
    ogLocale: 'pa_IN',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    dir: 'ltr',
    htmlLang: 'hi',
    ogLocale: 'hi_IN',
  },
};

export interface UiChrome {
  siteTitleNative: string;
  siteTitleEn: string;
  siteTagline: DualLabel;
  skipToContent: DualLabel;
  mangal: string;
  nav: {
    home: DualLabel;
    books: DualLabel;
    kirtan: DualLabel;
    search: DualLabel;
    account: DualLabel;
    menu: DualLabel;
    close: DualLabel;
  };
  settings: {
    triggerLabel: DualLabel;
    contentLang: DualLabel;
    menuLang: DualLabel;
    simplified: DualLabel;
    strict: DualLabel;
    theme: DualLabel;
    parchment: DualLabel;
    saffron: DualLabel;
    night: DualLabel;
    minimal: DualLabel;
    obsidian: DualLabel;
    heritage: DualLabel;
    gothic: DualLabel;
    cathedral: DualLabel;
    textSize: DualLabel;
    decreaseText: DualLabel;
    increaseText: DualLabel;
    readingText: DualLabel;
    gurbaniQuotes: DualLabel;
    fontLabel: DualLabel;
    styleLabel: DualLabel;
    resetDefaults: DualLabel;
    bodyFonts: {
      notoSerif: DualLabel;
      tiro: DualLabel;
      mukta: DualLabel;
      notoSans: DualLabel;
      anek: DualLabel;
    };
    bodyStyles: {
      comfortable: DualLabel;
      editorial: DualLabel;
      compact: DualLabel;
      classic: DualLabel;
    };
    quoteFonts: {
      notoSerif: DualLabel;
      tiro: DualLabel;
      baloo: DualLabel;
      mukta: DualLabel;
      notoSans: DualLabel;
    };
    quoteStyles: {
      unboxed: DualLabel;
      ruled: DualLabel;
      sanctum: DualLabel;
      grand: DualLabel;
    };
  };
  home: {
    readCta: DualLabel;
    kirtanCta: DualLabel;
    doorwaysLabel: DualLabel;
    doorwayRead: {
      kicker: DualLabel;
      title: DualLabel;
      meta: DualLabel;
    };
    doorwayKirtan: {
      kicker: DualLabel;
      title: DualLabel;
      meta: DualLabel;
    };
    doorwayBooks: {
      kicker: DualLabel;
      title: DualLabel;
      meta: DualLabel;
    };
    authorsAria: DualLabel;
    authorKirtanLink: DualLabel;
    authorBooksLink: DualLabel;
    introHeading: DualLabel;
    tocHeading: DualLabel;
    continueHeading: DualLabel;
    continueReading: DualLabel;
    continueListening: DualLabel;
    kirtanHeading: DualLabel;
    browseKirtan: DualLabel;
    allBooks: DualLabel;
  };
  books: {
    title: DualLabel;
    subtitle: DualLabel;
    chaptersHeading: DualLabel;
    pdfHeading: DualLabel;
    openPdf: DualLabel;
    downloadPdf: DualLabel;
    readOnlineCta: DualLabel;
    punjabiPdf: DualLabel;
    hindiPdf: DualLabel;
    onlineChaptersSubheading: DualLabel;
    gdmsBookBlurb: DualLabel;
    moreBooksByAuthor: DualLabel;
    chapterLabel: DualLabel;
    introLabel: DualLabel;
    minRead: DualLabel;
    contents: DualLabel;
    prevChapter: DualLabel;
    nextChapter: DualLabel;
    backToBooks: DualLabel;
    pdfComingSoon: DualLabel;
  };
  kirtan: {
    title: DualLabel;
    subtitle: DualLabel;
    introHeading: DualLabel;
    audioNoteHeading: DualLabel;
    recordingsCount: DualLabel;
    filterPlaceholder: DualLabel;
    noMatches: DualLabel;
    playAll: DualLabel;
    play: DualLabel;
    playNow: DualLabel;
    audioComingSoon: DualLabel;
    moreActions: DualLabel;
    addToQueue: DualLabel;
    inQueue: DualLabel;
    addToPlaylist: DualLabel;
    addedToPlaylist: DualLabel;
    createPlaylistFirst: DualLabel;
    downloadAudio: DualLabel;
    downloadShort: DualLabel;
    downloading: DualLabel;
    openTrackPage: DualLabel;
    openTrackPageShort: DualLabel;
    watchOnYoutube: DualLabel;
    videoWithTranscription: DualLabel;
    playVideo: DualLabel;
    videoCaption: DualLabel;
    backToKirtan: DualLabel;
    backToCategory: DualLabel;
    colTitle: DualLabel;
    colLastListened: DualLabel;
    colAnnotations: DualLabel;
    colRuntime: DualLabel;
    expandTrack: DualLabel;
    collapseTrack: DualLabel;
    markListened: DualLabel;
    markedListened: DualLabel;
    notListenedYet: DualLabel;
    unmarkListened: DualLabel;
    addAnnotation: DualLabel;
    editAnnotation: DualLabel;
    saveNote: DualLabel;
    cancel: DualLabel;
    annotationPlaceholder: DualLabel;
    today: DualLabel;
    oneDayAgo: DualLabel;
    daysAgo: DualLabel;
  };
  bookmark: {
    save: DualLabel;
    saved: DualLabel;
  };
  search: {
    title: DualLabel;
    subtitle: DualLabel;
    placeholder: DualLabel;
    allFilter: DualLabel;
    chaptersFilter: DualLabel;
    kirtanFilter: DualLabel;
    bothLangsHint: DualLabel;
    devFallbackNote: DualLabel;
  };
  account: {
    title: DualLabel;
    subtitle: DualLabel;
    optionalNote: DualLabel;
    signInHeading: DualLabel;
    emailLabel: DualLabel;
    emailPlaceholder: DualLabel;
    sendEmailLink: DualLabel;
    orDivider: DualLabel;
    signInWithGoogle: DualLabel;
    signOut: DualLabel;
    signedInAs: DualLabel;
    localModeNotice: DualLabel;
    bookmarksHeading: DualLabel;
    bookmarksEmpty: DualLabel;
    historyHeading: DualLabel;
    historyEmpty: DualLabel;
    resumeBtn: DualLabel;
    playlistsHeading: DualLabel;
    playlistsEmpty: DualLabel;
    playlistPlaceholder: DualLabel;
    createPlaylist: DualLabel;
    playPlaylist: DualLabel;
    dataToolsHeading: DualLabel;
    exportData: DualLabel;
    deleteAccount: DualLabel;
    removeItem: DualLabel;
  };
  player: {
    regionLabel: DualLabel;
    play: DualLabel;
    pause: DualLabel;
    previous: DualLabel;
    next: DualLabel;
    seek: DualLabel;
    queue: DualLabel;
    speed: DualLabel;
    closeQueue: DualLabel;
    queueEmpty: DualLabel;
    removeFromQueue: DualLabel;
    markedListenedToast: DualLabel;
    markListenedBtn: DualLabel;
    notNowBtn: DualLabel;
  };
  footer: {
    note: DualLabel;
  };
}

export const UI_CHROME: Record<ContentLang, UiChrome> = {
  pa: {
    siteTitleNative: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ',
    siteTitleEn: 'Gurmat Sidhant',
    siteTagline: {
      en: 'Kirtan recordings, Gurmat literature & Naam Simran',
      native: 'ਕੀਰਤਨ, ਗੁਰਮਤਿ ਸਾਹਿਤ ਅਤੇ ਨਾਮ ਅਭਿਆਸ',
    },
    skipToContent: { en: 'Skip to main content', native: 'ਮੁੱਖ ਸਮੱਗਰੀ ਤੇ ਜਾਓ' },
    mangal: 'ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ',
    nav: {
      home: { en: 'Home', native: 'ਮੁੱਖ ਪੰਨਾ' },
      books: { en: 'Books', native: 'ਪੁਸਤਕਾਂ' },
      kirtan: { en: 'Kirtan', native: 'ਕੀਰਤਨ' },
      search: { en: 'Search', native: 'ਖੋਜ' },
      account: { en: 'Account', native: 'ਖਾਤਾ' },
      menu: { en: 'Menu', native: 'ਮੀਨੂ' },
      close: { en: 'Close', native: 'ਬੰਦ ਕਰੋ' },
    },
    settings: {
      triggerLabel: { en: 'Reading & display settings', native: 'ਪੜ੍ਹਨ ਅਤੇ ਭਾਸ਼ਾ ਸੈਟਿੰਗਾਂ' },
      contentLang: { en: 'Content language', native: 'ਪਾਠ ਭਾਸ਼ਾ' },
      menuLang: { en: 'Menu language', native: 'ਮੀਨੂ ਭਾਸ਼ਾ' },
      simplified: { en: 'English menus', native: 'ਅੰਗਰੇਜ਼ੀ ਮੀਨੂ' },
      strict: { en: 'ਪੰਜਾਬੀ menus', native: 'ਪੰਜਾਬੀ ਮੀਨੂ' },
      theme: { en: 'Theme', native: 'ਥੀਮ' },
      parchment: { en: 'Parchment', native: 'ਪਾਰਚਮੈਂਟ' },
      saffron: { en: 'Saffron', native: 'ਕੇਸਰੀ' },
      night: { en: 'Night', native: 'ਰਾਤ' },
      minimal: { en: 'Modern Light', native: 'ਆਧੁਨਿਕ ਚਿੱਟਾ' },
      obsidian: { en: 'Modern Dark', native: 'ਆਧੁਨਿਕ ਕਾਲਾ' },
      heritage: { en: 'Heritage', native: 'ਵਿਰਾਸਤੀ' },
      gothic: { en: 'Gothic Dark', native: 'ਗੋਥਿਕ ਰਾਤ' },
      cathedral: { en: 'Rubricated', native: 'ਕਲਾਸਿਕ ਸਿਆਹੀ' },
      textSize: { en: 'Text size', native: 'ਅੱਖਰ ਆਕਾਰ' },
      decreaseText: { en: 'Decrease text size', native: 'ਅੱਖਰ ਛੋਟੇ ਕਰੋ' },
      increaseText: { en: 'Increase text size', native: 'ਅੱਖਰ ਵੱਡੇ ਕਰੋ' },
      readingText: { en: 'Reading Text', native: 'ਪਾਠ ਲਿਖਾਈ' },
      gurbaniQuotes: { en: 'Gurbani Quotes', native: 'ਗੁਰਬਾਣੀ ਪੰਕਤੀਆਂ' },
      fontLabel: { en: 'Font', native: 'ਫ਼ੌਂਟ' },
      styleLabel: { en: 'Style', native: 'ਸ਼ੈਲੀ' },
      resetDefaults: { en: 'Reset Defaults', native: 'ਮੂਲ ਸੈਟਿੰਗਾਂ ਬਹਾਲ ਕਰੋ' },
      bodyFonts: {
        notoSerif: { en: 'Noto Serif (Default)', native: 'ਨੋਟੋ ਸੈਰਿਫ਼ (ਮੂਲ)' },
        tiro: { en: 'Tiro Classical Serif', native: 'ਤੀਰੋ ਕਲਾਸਿਕ' },
        mukta: { en: 'Mukta Clean Sans', native: 'ਮੁਕਤਾ ਸਪਸ਼ਟ' },
        notoSans: { en: 'Noto Sans', native: 'ਨੋਟੋ ਸੈਂਸ' },
        anek: { en: 'Anek Contemporary', native: 'ਅਨੇਕ ਆਧੁਨਿਕ' },
      },
      bodyStyles: {
        comfortable: { en: 'Comfortable', native: 'ਆਰਾਮਦਾਇਕ' },
        editorial: { en: 'Airy Editorial', native: 'ਖੁੱਲ੍ਹਾ ਪਾਠ' },
        compact: { en: 'Compact', native: 'ਸੰਖੇਪ' },
        classic: { en: 'Classic Book', native: 'ਪੁਸਤਕ ਸ਼ੈਲੀ' },
      },
      quoteFonts: {
        notoSerif: { en: 'Noto Serif (Default)', native: 'ਨੋਟੋ ਸੈਰਿਫ਼ (ਮੂਲ)' },
        tiro: { en: 'Tiro Classical Serif', native: 'ਤੀਰੋ ਕਲਾਸਿਕ' },
        baloo: { en: 'Baloo Display', native: 'ਬਾਲੂ ਸਜਾਵਟੀ' },
        mukta: { en: 'Mukta Clean', native: 'ਮੁਕਤਾ ਸਪਸ਼ਟ' },
        notoSans: { en: 'Noto Sans', native: 'ਨੋਟੋ ਸੈਂਸ' },
      },
      quoteStyles: {
        unboxed: { en: 'Unboxed Open', native: 'ਖੁੱਲ੍ਹਾ (ਮੂਲ)' },
        ruled: { en: 'Gold Double-Ruled', native: 'ਸੁਨਹਿਰੀ ਰੇਖਾਵਾਂ' },
        sanctum: { en: 'Tinted Sanctum', native: 'ਹਲਕੀ ਪੱਟੀ' },
        grand: { en: 'Grand Display', native: 'ਵੱਡਾ ਸਜਾਵਟੀ' },
      },
    },
    home: {
      readCta: { en: 'Start Reading', native: 'ਪਾਠ ਸ਼ੁਰੂ ਕਰੋ' },
      kirtanCta: { en: 'Listen to Kirtan', native: 'ਕੀਰਤਨ ਸੁਣੋ' },
      doorwaysLabel: { en: 'Explore the archive', native: 'ਸੰਗ੍ਰਹਿ ਵੇਖੋ' },
      doorwayRead: {
        kicker: { en: 'Read Online', native: 'ਆਨਲਾਈਨ ਪੜ੍ਹੋ' },
        title: { en: 'Gurmat De Moolik Sidhant', native: 'ਗੁਰਮਤਿ ਦੇ ਮੂਲਿਕ ਸਿਧਾਂਤ' },
        meta: { en: 'chapters', native: 'ਅਧਿਆਇ' },
      },
      doorwayKirtan: {
        kicker: { en: 'Listen', native: 'ਸੁਣੋ' },
        title: { en: 'Kirtan & Vichar', native: 'ਕੀਰਤਨ ਅਤੇ ਵਿਚਾਰ' },
        meta: { en: 'recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ' },
      },
      doorwayBooks: {
        kicker: { en: 'Library', native: 'ਪੁਸਤਕਾਲਾ' },
        title: { en: 'Published Books', native: 'ਪ੍ਰਕਾਸ਼ਿਤ ਪੁਸਤਕਾਂ' },
        meta: { en: 'PDFs & web edition', native: 'PDF ਅਤੇ ਵੈੱਬ ਐਡੀਸ਼ਨ' },
      },
      authorsAria: { en: 'Authors', native: 'ਲੇਖਕ' },
      authorKirtanLink: { en: 'Kirtan & Vichar', native: 'ਕੀਰਤਨ ਅਤੇ ਵਿਚਾਰ' },
      authorBooksLink: { en: 'Published Books', native: 'ਪੁਸਤਕਾਂ' },
      introHeading: { en: 'Introduction', native: 'ਜਾਣ-ਪਛਾਣ' },
      tocHeading: { en: 'Gurmat De Moolik Sidhant', native: 'ਗੁਰਮਤਿ ਦੇ ਮੂਲਿਕ ਸਿਧਾਂਤ' },
      continueHeading: { en: 'Continue', native: 'ਅੱਗੇ ਜਾਰੀ ਰੱਖੋ' },
      continueReading: { en: 'Continue reading', native: 'ਪੜ੍ਹਨਾ ਜਾਰੀ ਰੱਖੋ' },
      continueListening: { en: 'Continue listening', native: 'ਸੁਣਨਾ ਜਾਰੀ ਰੱਖੋ' },
      kirtanHeading: { en: 'Kirtan Archive', native: 'ਕੀਰਤਨ ਸੰਗ੍ਰਹਿ' },
      browseKirtan: { en: 'Browse all Kirtan', native: 'ਸਾਰਾ ਕੀਰਤਨ ਵੇਖੋ' },
      allBooks: { en: 'Published Books (PDF)', native: 'ਪ੍ਰਕਾਸ਼ਿਤ ਪੁਸਤਕਾਂ (PDF)' },
    },
    books: {
      title: { en: 'Books & Chapters', native: 'ਪੁਸਤਕਾਂ ਅਤੇ ਅਧਿਆਇ' },
      subtitle: {
        en: 'Gurmat De Moolik Sidhant in Unicode Gurmukhi, plus downloadable books.',
        native: 'ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ ਵਿੱਚ ਗੁਰਮਤਿ ਦੇ ਮੂਲਿਕ ਸਿਧਾਂਤ ਅਤੇ ਪ੍ਰਕਾਸ਼ਿਤ ਪੁਸਤਕਾਂ।',
      },
      chaptersHeading: { en: 'Chapters', native: 'ਅਧਿਆਇ ਸੂਚੀ' },
      pdfHeading: { en: 'Published Books (PDF)', native: 'ਪ੍ਰਕਾਸ਼ਿਤ ਪੁਸਤਕਾਂ (PDF)' },
      openPdf: { en: 'Open PDF', native: 'PDF ਖੋਲ੍ਹੋ' },
      downloadPdf: { en: 'Download PDF', native: 'PDF ਡਾਊਨਲੋਡ' },
      readOnlineCta: { en: 'Read Online — 19 Chapters', native: 'ਆਨਲਾਈਨ ਪੜ੍ਹੋ — 19 ਅਧਿਆਇ' },
      punjabiPdf: { en: 'Punjabi PDF', native: 'ਪੰਜਾਬੀ PDF' },
      hindiPdf: { en: 'Hindi PDF', native: 'ਹਿੰਦੀ PDF' },
      onlineChaptersSubheading: { en: 'Read Chapters Online', native: 'ਅਧਿਆਇ ਆਨਲਾਈਨ ਪੜ੍ਹੋ' },
      gdmsBookBlurb: {
        en: 'Read all 19 chapters directly online in Unicode Punjabi or Hindi, or download the complete published PDF editions.',
        native: 'ਸਾਰੇ 19 ਅਧਿਆਇ ਯੂਨੀਕੋਡ ਪੰਜਾਬੀ ਜਾਂ ਹਿੰਦੀ ਵਿੱਚ ਸਿੱਧੇ ਆਨਲਾਈਨ ਪੜ੍ਹੋ, ਜਾਂ ਪੂਰੀ ਪ੍ਰਕਾਸ਼ਿਤ PDF ਡਾਊਨਲੋਡ ਕਰੋ।',
      },
      moreBooksByAuthor: { en: 'More Books by Dr. Kartar Singh Ji', native: 'ਡਾ. ਕਰਤਾਰ ਸਿੰਘ ਜੀ ਦੀਆਂ ਹੋਰ ਪੁਸਤਕਾਂ' },
      chapterLabel: { en: 'Chapter', native: 'ਅਧਿਆਇ' },
      introLabel: { en: 'Introduction', native: 'ਭੂਮਿਕਾ' },
      minRead: { en: 'min read', native: 'ਮਿੰਟ ਪਾਠ' },
      contents: { en: 'Contents', native: 'ਸੂਚੀ' },
      prevChapter: { en: 'Previous', native: 'ਪਿਛਲਾ' },
      nextChapter: { en: 'Next', native: 'ਅਗਲਾ' },
      backToBooks: { en: 'All Books', native: 'ਸਾਰੀਆਂ ਪੁਸਤਕਾਂ' },
      pdfComingSoon: { en: 'PDF coming soon', native: 'PDF ਜਲਦੀ ਉਪਲਬਧ' },
    },
    kirtan: {
      title: { en: 'Kirtan Archive', native: 'ਕੀਰਤਨ ਸੰਗ੍ਰਹਿ' },
      subtitle: {
        en: 'Browse by Ragi / Lecturer and collection. Playback continues as you read.',
        native: 'ਕੀਰਤਨੀਏ ਅਤੇ ਸੰਗ੍ਰਹਿ ਅਨੁਸਾਰ ਚੁਣੋ। ਪੜ੍ਹਦਿਆਂ ਹੋਇਆਂ ਵੀ ਕੀਰਤਨ ਨਿਰੰਤਰ ਚੱਲਦਾ ਰਹੇਗਾ।',
      },
      introHeading: { en: 'About the Recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ ਬਾਰੇ ਜਾਣ-ਪਛਾਣ' },
      audioNoteHeading: { en: 'A Note About the Audio', native: 'ਆਡੀਓ ਬਾਰੇ ਜ਼ਰੂਰੀ ਨੋਟ' },
      recordingsCount: { en: 'recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ' },
      filterPlaceholder: { en: 'Filter by title…', native: 'ਸ਼ਬਦ ਖੋਜੋ…' },
      noMatches: { en: 'No matching recordings found.', native: 'ਕੋਈ ਮਿਲਦਾ ਸ਼ਬਦ ਨਹੀਂ ਮਿਲਿਆ।' },
      playAll: { en: 'Play all', native: 'ਸਾਰੇ ਚਲਾਓ' },
      play: { en: 'Play', native: 'ਚਲਾਓ' },
      playNow: { en: 'Play Now', native: 'ਹੁਣੇ ਚਲਾਓ' },
      audioComingSoon: { en: 'Audio coming soon', native: 'ਆਡੀਓ ਜਲਦੀ ਉਪਲਬਧ' },
      moreActions: { en: 'More actions', native: 'ਹੋਰ ਵਿਕਲਪ' },
      addToQueue: { en: 'Add to queue', native: 'ਕਤਾਰ ਵਿੱਚ ਜੋੜੋ' },
      inQueue: { en: 'Added to queue', native: 'ਕਤਾਰ ਵਿੱਚ ਸ਼ਾਮਲ' },
      addToPlaylist: { en: 'Add to playlist', native: 'ਪਲੇਲਿਸਟ ਵਿੱਚ ਜੋੜੋ' },
      addedToPlaylist: { en: 'Added to playlist', native: 'ਪਲੇਲਿਸਟ ਵਿੱਚ ਸ਼ਾਮਲ' },
      createPlaylistFirst: {
        en: 'Create a playlist on your Account page first.',
        native: 'ਪਹਿਲਾਂ ਖਾਤਾ ਪੰਨੇ ਤੇ ਪਲੇਲਿਸਟ ਬਣਾਓ।',
      },
      downloadAudio: { en: 'Download MP3', native: 'ਡਾਊਨਲੋਡ' },
      downloadShort: { en: 'Download', native: 'ਡਾਊਨਲੋਡ' },
      downloading: { en: 'Downloading…', native: 'ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…' },
      openTrackPage: { en: 'Track details & share link', native: 'ਸ਼ਬਦ ਪੰਨਾ ਖੋਲ੍ਹੋ' },
      openTrackPageShort: { en: 'Open Track Page', native: 'ਸ਼ਬਦ ਪੰਨਾ ਖੋਲ੍ਹੋ' },
      watchOnYoutube: { en: 'Watch on YouTube', native: 'YouTube ਤੇ ਵੇਖੋ' },
      videoWithTranscription: { en: 'Video with Transcription', native: 'ਵੀਡੀਓ (ਗੁਰਬਾਣੀ ਲਿਪੀ ਸਮੇਤ)' },
      playVideo: { en: 'Play transcription video', native: 'ਵੀਡੀਓ ਚਲਾਓ' },
      videoCaption: {
        en: 'Recorded video with Gurbani transcription from the Gurmat Sidhant YouTube archive. Loads only when played.',
        native: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ YouTube ਸੰਗ੍ਰਹਿ ਤੋਂ ਗੁਰਬਾਣੀ ਲਿਪੀ ਸਮੇਤ ਵੀਡੀਓ। ਸਿਰਫ਼ ਚਲਾਉਣ ਤੇ ਲੋਡ ਹੁੰਦੀ ਹੈ।',
      },
      backToKirtan: { en: 'All Kirtan', native: 'ਸਾਰਾ ਕੀਰਤਨ' },
      backToCategory: { en: 'Back to collection', native: 'ਸੰਗ੍ਰਹਿ ਤੇ ਵਾਪਸ' },
      colTitle: { en: 'Title', native: 'ਸ਼ਬਦ / ਵਿਸ਼ਾ' },
      colLastListened: { en: 'Last listened', native: 'ਆਖ਼ਰੀ ਵਾਰ ਸੁਣਿਆ' },
      colAnnotations: { en: 'My annotations', native: 'ਮੇਰੇ ਨੋਟ' },
      colRuntime: { en: 'Runtime', native: 'ਸਮਾਂ' },
      expandTrack: { en: 'Expand track details', native: 'ਸ਼ਬਦ ਵੇਰਵਾ ਖੋਲ੍ਹੋ' },
      collapseTrack: { en: 'Collapse track details', native: 'ਸ਼ਬਦ ਵੇਰਵਾ ਬੰਦ ਕਰੋ' },
      markListened: { en: 'Mark Listened', native: 'ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕਰੋ' },
      markedListened: { en: 'Listened', native: 'ਸੁਣਿਆ ਗਿਆ' },
      notListenedYet: { en: 'Not listened yet', native: 'ਅਜੇ ਨਹੀਂ ਸੁਣਿਆ' },
      unmarkListened: { en: 'Unmark', native: 'ਹਟਾਓ' },
      addAnnotation: { en: 'Add Annotation', native: 'ਨੋਟ ਜੋੜੋ' },
      editAnnotation: { en: 'Edit Annotation', native: 'ਨੋਟ ਸੋਧੋ' },
      saveNote: { en: 'Save Note', native: 'ਨੋਟ ਸੇਵ ਕਰੋ' },
      cancel: { en: 'Cancel', native: 'ਰੱਦ ਕਰੋ' },
      annotationPlaceholder: {
        en: 'Write a personal reflection or note…',
        native: 'ਆਪਣਾ ਨਿੱਜੀ ਵਿਚਾਰ ਜਾਂ ਨੋਟ ਲਿਖੋ…',
      },
      today: { en: 'Today', native: 'ਅੱਜ' },
      oneDayAgo: { en: '1 day ago', native: '1 ਦਿਨ ਪਹਿਲਾਂ' },
      daysAgo: { en: '{n} days ago', native: '{n} ਦਿਨ ਪਹਿਲਾਂ' },
    },
    bookmark: {
      save: { en: 'Bookmark', native: 'ਬੁੱਕਮਾਰਕ' },
      saved: { en: 'Bookmarked', native: 'ਸੰਭਾਲਿਆ ਗਿਆ' },
    },
    search: {
      title: { en: 'Search', native: 'ਖੋਜ' },
      subtitle: {
        en: 'Search across Punjabi & Hindi chapters and Kirtan recordings.',
        native: 'ਪੰਜਾਬੀ, ਹਿੰਦੀ ਅਧਿਆਇਆਂ ਅਤੇ ਕੀਰਤਨ ਰਿਕਾਰਡਿੰਗਾਂ ਵਿੱਚ ਖੋਜ ਕਰੋ।',
      },
      placeholder: { en: 'Search shabads, chapters, or topics…', native: 'ਸ਼ਬਦ, ਅਧਿਆਇ ਜਾਂ ਵਿਸ਼ਾ ਖੋਜੋ…' },
      allFilter: { en: 'All', native: 'ਸਭ' },
      chaptersFilter: { en: 'Chapters', native: 'ਅਧਿਆਇ' },
      kirtanFilter: { en: 'Kirtan', native: 'ਕੀਰਤਨ' },
      bothLangsHint: { en: 'Searches both Punjabi and Hindi', native: 'ਪੰਜਾਬੀ ਅਤੇ ਹਿੰਦੀ ਦੋਵਾਂ ਵਿੱਚ ਖੋਜ' },
      devFallbackNote: {
        en: 'Search index is generated during `npm run build`.',
        native: 'ਖੋਜ ਇੰਡੈਕਸ `npm run build` ਤੋਂ ਬਾਅਦ ਤਿਆਰ ਹੁੰਦਾ ਹੈ।',
      },
    },
    account: {
      title: { en: 'Account', native: 'ਮੇਰਾ ਖਾਤਾ' },
      subtitle: {
        en: 'All chapters and Kirtan are freely accessible without signing in. Sign in optionally to sync across devices.',
        native: 'ਸਾਰੇ ਅਧਿਆਇ ਅਤੇ ਕੀਰਤਨ ਬਿਨਾਂ ਖਾਤੇ ਦੇ ਉਪਲਬਧ ਹਨ। ਖਾਤਾ ਸਿਰਫ਼ ਡਿਵਾਈਸਾਂ ਵਿੱਚ ਸਿੰਕ ਕਰਨ ਲਈ ਵਿਕਲਪਿਕ ਹੈ।',
      },
      optionalNote: {
        en: 'Signing in is optional — bookmarks, progress, and playlists are saved privately in this browser.',
        native: 'ਸਾਈਨ-ਇਨ ਵਿਕਲਪਿਕ ਹੈ — ਤੁਹਾਡੇ ਬੁੱਕਮਾਰਕ ਅਤੇ ਪਲੇਲਿਸਟ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦੇ ਹਨ।',
      },
      signInHeading: { en: 'Optional Sign-In', native: 'ਸਾਈਨ-ਇਨ ਕਰੋ (ਵਿਕਲਪਿਕ)' },
      emailLabel: { en: 'Email address', native: 'ਈਮੇਲ ਪਤਾ' },
      emailPlaceholder: { en: 'you@example.com', native: 'you@example.com' },
      sendEmailLink: { en: 'Send Sign-In Link', native: 'ਈਮੇਲ ਲਿੰਕ ਭੇਜੋ' },
      orDivider: { en: 'or', native: 'ਜਾਂ' },
      signInWithGoogle: { en: 'Sign in with Google', native: 'Google ਨਾਲ ਸਾਈਨ-ਇਨ' },
      signOut: { en: 'Sign Out', native: 'ਸਾਈਨ-ਆਊਟ' },
      signedInAs: { en: 'Signed in as', native: 'ਸਾਈਨ-ਇਨ ਖਾਤਾ' },
      localModeNotice: {
        en: 'Browsing without an account — saved locally in this browser.',
        native: 'ਇਸ ਸਮੇਂ ਤੁਸੀਂ ਬਿਨਾਂ ਸਾਈਨ-ਇਨ ਦੇ ਲੋਕਲ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੇਵ ਕਰ ਰਹੇ ਹੋ।',
      },
      bookmarksHeading: { en: 'Bookmarks', native: 'ਬੁੱਕਮਾਰਕ' },
      bookmarksEmpty: {
        en: 'No bookmarks yet. Bookmark any chapter or Kirtan recording.',
        native: 'ਅਜੇ ਕੋਈ ਬੁੱਕਮਾਰਕ ਨਹੀਂ ਹੈ।',
      },
      historyHeading: { en: 'Recent History & Resume', native: 'ਹਾਲੀਆ ਇਤਿਹਾਸ / ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ' },
      historyEmpty: { en: 'No recent reading or listening history yet.', native: 'ਅਜੇ ਕੋਈ ਇਤਿਹਾਸ ਨਹੀਂ ਹੈ।' },
      resumeBtn: { en: 'Resume', native: 'ਮੁੜ ਸ਼ੁਰੂ' },
      playlistsHeading: { en: 'Custom Playlists', native: 'ਮੇਰੀਆਂ ਪਲੇਲਿਸਟਾਂ' },
      playlistsEmpty: { en: 'No custom playlists yet.', native: 'ਅਜੇ ਕੋਈ ਪਲੇਲਿਸਟ ਨਹੀਂ ਬਣੀ।' },
      playlistPlaceholder: { en: 'New playlist name…', native: 'ਨਵੀਂ ਪਲੇਲਿਸਟ ਦਾ ਨਾਮ…' },
      createPlaylist: { en: 'Create Playlist', native: 'ਪਲੇਲਿਸਟ ਬਣਾਓ' },
      playPlaylist: { en: 'Play', native: 'ਚਲਾਓ' },
      dataToolsHeading: { en: 'Data Export & Deletion', native: 'ਮੇਰਾ ਡਾਟਾ ਅਤੇ ਨਿਰਯਾਤ' },
      exportData: { en: 'Export My Data (JSON)', native: 'ਮੇਰਾ ਡਾਟਾ ਡਾਊਨਲੋਡ ਕਰੋ (JSON)' },
      deleteAccount: { en: 'Delete Account / Clear Data', native: 'ਖਾਤਾ / ਡਾਟਾ ਮਿਟਾਓ' },
      removeItem: { en: 'Remove', native: 'ਹਟਾਓ' },
    },
    player: {
      regionLabel: { en: 'Persistent Kirtan Player', native: 'ਨਿਰੰਤਰ ਕੀਰਤਨ ਪਲੇਅਰ' },
      play: { en: 'Play', native: 'ਚਲਾਓ' },
      pause: { en: 'Pause', native: 'ਰੋਕੋ' },
      previous: { en: 'Previous track', native: 'ਪਿਛਲਾ ਸ਼ਬਦ' },
      next: { en: 'Next track', native: 'ਅਗਲਾ ਸ਼ਬਦ' },
      seek: { en: 'Seek playback position', native: 'ਸਮਾਂ ਬਦਲੋ' },
      queue: { en: 'Queue', native: 'ਕਤਾਰ' },
      speed: { en: 'Playback speed', native: 'ਗਤੀ' },
      closeQueue: { en: 'Close queue', native: 'ਕਤਾਰ ਬੰਦ ਕਰੋ' },
      queueEmpty: { en: 'Queue is empty', native: 'ਕਤਾਰ ਖਾਲੀ ਹੈ' },
      removeFromQueue: { en: 'Remove from queue', native: 'ਕਤਾਰ ਵਿੱਚੋਂ ਹਟਾਓ' },
      markedListenedToast: { en: 'Marked as listened', native: 'ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕੀਤਾ ਗਿਆ' },
      markListenedBtn: { en: 'Mark Listened', native: 'ਸੁਣਿਆ ਦਰਜ ਕਰੋ' },
      notNowBtn: { en: 'Not now', native: 'ਹੁਣੇ ਨਹੀਂ' },
    },
    footer: {
      note: {
        en: 'Gurmat Sidhant — Unicode Gurmukhi, Devanagari, and uninterrupted Kirtan.',
        native: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ — ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ, ਦੇਵਨਾਗਰੀ ਅਤੇ ਨਿਰੰਤਰ ਕੀਰਤਨ।',
      },
    },
  },
  hi: {
    siteTitleNative: 'गुरमत सिद्धांत',
    siteTitleEn: 'Gurmat Sidhant',
    siteTagline: {
      en: 'Kirtan recordings, Gurmat literature & Naam Simran',
      native: 'कीर्तन, गुरमत साहित्य एवं नाम अभ्यास',
    },
    skipToContent: { en: 'Skip to main content', native: 'मुख्य सामग्री पर जाएँ' },
    mangal: 'ੴ सतिगुर प्रसादि',
    nav: {
      home: { en: 'Home', native: 'मुख्य पृष्ठ' },
      books: { en: 'Books', native: 'पुस्तकें' },
      kirtan: { en: 'Kirtan', native: 'कीर्तन' },
      search: { en: 'Search', native: 'खोज' },
      account: { en: 'Account', native: 'खाता' },
      menu: { en: 'Menu', native: 'मेनू' },
      close: { en: 'Close', native: 'बंद करें' },
    },
    settings: {
      triggerLabel: { en: 'Reading & display settings', native: 'पठन एवं भाषा सेटिंग्स' },
      contentLang: { en: 'Content language', native: 'पाठ भाषा' },
      menuLang: { en: 'Menu language', native: 'मेनू भाषा' },
      simplified: { en: 'English menus', native: 'अंग्रेज़ी मेनू' },
      strict: { en: 'हिन्दी menus', native: 'हिन्दी मेनू' },
      theme: { en: 'Theme', native: 'थीम' },
      parchment: { en: 'Parchment', native: 'पार्चमेंट' },
      saffron: { en: 'Saffron', native: 'केसरी' },
      night: { en: 'Night', native: 'रात्रि' },
      minimal: { en: 'Modern Light', native: 'आधुनिक श्वेत' },
      obsidian: { en: 'Modern Dark', native: 'आधुनिक गहरा' },
      heritage: { en: 'Heritage', native: 'विरासत' },
      gothic: { en: 'Gothic Dark', native: 'गॉथिक रात्रि' },
      cathedral: { en: 'Rubricated', native: 'क्लासिक स्याही' },
      textSize: { en: 'Text size', native: 'अक्षर आकार' },
      decreaseText: { en: 'Decrease text size', native: 'अक्षर छोटे करें' },
      increaseText: { en: 'Increase text size', native: 'अक्षर बड़े करें' },
      readingText: { en: 'Reading Text', native: 'पाठ लिखावट' },
      gurbaniQuotes: { en: 'Gurbani Quotes', native: 'गुरबाणी पंक्तियाँ' },
      fontLabel: { en: 'Font', native: 'फ़ॉन्ट' },
      styleLabel: { en: 'Style', native: 'शैली' },
      resetDefaults: { en: 'Reset Defaults', native: 'मूल सेटिंग्स बहाल करें' },
      bodyFonts: {
        notoSerif: { en: 'Noto Serif (Default)', native: 'नोटो सेरिफ़ (मूल)' },
        tiro: { en: 'Tiro Classical Serif', native: 'तिरो क्लासिक' },
        mukta: { en: 'Mukta Clean Sans', native: 'मुक्ता स्पष्ट' },
        notoSans: { en: 'Noto Sans', native: 'नोटो सैन्स' },
        anek: { en: 'Anek Contemporary', native: 'अनेक आधुनिक' },
      },
      bodyStyles: {
        comfortable: { en: 'Comfortable', native: 'आरामदायक' },
        editorial: { en: 'Airy Editorial', native: 'खुला पाठ' },
        compact: { en: 'Compact', native: 'संक्षिप्त' },
        classic: { en: 'Classic Book', native: 'पुस्तक शैली' },
      },
      quoteFonts: {
        notoSerif: { en: 'Noto Serif (Default)', native: 'नोटो सेरिफ़ (मूल)' },
        tiro: { en: 'Tiro Classical Serif', native: 'तिरो क्लासिक' },
        baloo: { en: 'Yatra / Baloo Display', native: 'यात्रा / बालू सजावटी' },
        mukta: { en: 'Mukta Clean', native: 'मुक्ता स्पष्ट' },
        notoSans: { en: 'Noto Sans', native: 'नोटो सैन्स' },
      },
      quoteStyles: {
        unboxed: { en: 'Unboxed Open', native: 'खुला (मूल)' },
        ruled: { en: 'Gold Double-Ruled', native: 'सुनहरी रेखाएँ' },
        sanctum: { en: 'Tinted Sanctum', native: 'हल्की पट्टी' },
        grand: { en: 'Grand Display', native: 'भव्य सजावटी' },
      },
    },
    home: {
      readCta: { en: 'Start Reading', native: 'पाठ प्रारंभ करें' },
      kirtanCta: { en: 'Listen to Kirtan', native: 'कीर्तन सुनें' },
      doorwaysLabel: { en: 'Explore the archive', native: 'संग्रह देखें' },
      doorwayRead: {
        kicker: { en: 'Read Online', native: 'ऑनलाइन पढ़ें' },
        title: { en: 'Gurmat Ke Maulik Sidhant', native: 'गुरमत के मौलिक सिद्धांत' },
        meta: { en: 'chapters', native: 'अध्याय' },
      },
      doorwayKirtan: {
        kicker: { en: 'Listen', native: 'सुनें' },
        title: { en: 'Kirtan & Vichar', native: 'कीर्तन एवं विचार' },
        meta: { en: 'recordings', native: 'रिकॉर्डिंग' },
      },
      doorwayBooks: {
        kicker: { en: 'Library', native: 'पुस्तकालय' },
        title: { en: 'Published Books', native: 'प्रकाशित पुस्तकें' },
        meta: { en: 'PDFs & web edition', native: 'PDF एवं वेब संस्करण' },
      },
      authorsAria: { en: 'Authors', native: 'लेखक' },
      authorKirtanLink: { en: 'Kirtan & Vichar', native: 'कीर्तन एवं विचार' },
      authorBooksLink: { en: 'Published Books', native: 'पुस्तकें' },
      introHeading: { en: 'Introduction', native: 'परिचय' },
      tocHeading: { en: 'Gurmat Ke Maulik Sidhant', native: 'गुरमत के मौलिक सिद्धांत' },
      continueHeading: { en: 'Continue', native: 'आगे जारी रखें' },
      continueReading: { en: 'Continue reading', native: 'पढ़ना जारी रखें' },
      continueListening: { en: 'Continue listening', native: 'सुनना जारी रखें' },
      kirtanHeading: { en: 'Kirtan Archive', native: 'कीर्तन संग्रह' },
      browseKirtan: { en: 'Browse all Kirtan', native: 'संपूर्ण कीर्तन देखें' },
      allBooks: { en: 'Published Books (PDF)', native: 'प्रकाशित पुस्तकें (PDF)' },
    },
    books: {
      title: { en: 'Books & Chapters', native: 'पुस्तकें एवं अध्याय' },
      subtitle: {
        en: 'Gurmat De Moolik Sidhant in Unicode Devanagari, plus downloadable books.',
        native: 'शुद्ध यूनिकोड देवनागरी में गुरमत के मौलिक सिद्धांत तथा प्रकाशित पुस्तकें।',
      },
      chaptersHeading: { en: 'Chapters', native: 'अध्याय सूची' },
      pdfHeading: { en: 'Published Books (PDF)', native: 'प्रकाशित पुस्तकें (PDF)' },
      openPdf: { en: 'Open PDF', native: 'PDF खोलें' },
      downloadPdf: { en: 'Download PDF', native: 'PDF डाउनलोड' },
      readOnlineCta: { en: 'Read Online — 19 Chapters', native: 'ऑनलाइन पढ़ें — 19 अध्याय' },
      punjabiPdf: { en: 'Punjabi PDF', native: 'पंजाबी PDF' },
      hindiPdf: { en: 'Hindi PDF', native: 'हिन्दी PDF' },
      onlineChaptersSubheading: { en: 'Read Chapters Online', native: 'अध्याय ऑनलाइन पढ़ें' },
      gdmsBookBlurb: {
        en: 'Read all 19 chapters directly online in Unicode Punjabi or Hindi, or download the complete published PDF editions.',
        native: 'सभी 19 अध्याय यूनिकोड पंजाबी या हिन्दी में सीधे ऑनलाइन पढ़ें, अथवा संपूर्ण प्रकाशित PDF डाउनलोड करें।',
      },
      moreBooksByAuthor: { en: 'More Books by Dr. Kartar Singh Ji', native: 'डॉ. करतार सिंह जी की अन्य पुस्तकें' },
      chapterLabel: { en: 'Chapter', native: 'अध्याय' },
      introLabel: { en: 'Introduction', native: 'भूमिका' },
      minRead: { en: 'min read', native: 'मिनट पाठ' },
      contents: { en: 'Contents', native: 'सूची' },
      prevChapter: { en: 'Previous', native: 'पिछला' },
      nextChapter: { en: 'Next', native: 'अगला' },
      backToBooks: { en: 'All Books', native: 'सभी पुस्तकें' },
      pdfComingSoon: { en: 'PDF coming soon', native: 'PDF शीघ्र उपलब्ध' },
    },
    kirtan: {
      title: { en: 'Kirtan Archive', native: 'कीर्तन संग्रह' },
      subtitle: {
        en: 'Browse by Ragi / Lecturer and collection. Playback continues as you read.',
        native: 'कीर्तनकार और संग्रह के अनुसार चुनें। पढ़ते समय भी कीर्तन निरंतर चलता रहेगा।',
      },
      introHeading: { en: 'About the Recordings', native: 'रिकॉर्डिंग के बारे में' },
      audioNoteHeading: { en: 'A Note About the Audio', native: 'ऑडियो के बारे में एक नोट' },
      recordingsCount: { en: 'recordings', native: 'रिकॉर्डिंग' },
      filterPlaceholder: { en: 'Filter by title…', native: 'शबद खोजें…' },
      noMatches: { en: 'No matching recordings found.', native: 'कोई मिलता शबद नहीं मिला।' },
      playAll: { en: 'Play all', native: 'सभी चलाएँ' },
      play: { en: 'Play', native: 'चलाएँ' },
      playNow: { en: 'Play Now', native: 'अभी चलाएँ' },
      audioComingSoon: { en: 'Audio coming soon', native: 'ऑडियो शीघ्र उपलब्ध' },
      moreActions: { en: 'More actions', native: 'अन्य विकल्प' },
      addToQueue: { en: 'Add to queue', native: 'क़तार में जोड़ें' },
      inQueue: { en: 'Added to queue', native: 'क़तार में शामिल' },
      addToPlaylist: { en: 'Add to playlist', native: 'प्लेलिस्ट में जोड़ें' },
      addedToPlaylist: { en: 'Added to playlist', native: 'प्लेलिस्ट में शामिल' },
      createPlaylistFirst: {
        en: 'Create a playlist on your Account page first.',
        native: 'पहले खाता पृष्ठ पर एक प्लेलिस्ट बनाएँ।',
      },
      downloadAudio: { en: 'Download MP3', native: 'डाउनलोड' },
      downloadShort: { en: 'Download', native: 'डाउनलोड' },
      downloading: { en: 'Downloading…', native: 'डाउनलोड हो रहा है…' },
      openTrackPage: { en: 'Track details & share link', native: 'शबद पृष्ठ खोलें' },
      openTrackPageShort: { en: 'Open Track Page', native: 'शबद पृष्ठ खोलें' },
      watchOnYoutube: { en: 'Watch on YouTube', native: 'YouTube पर देखें' },
      videoWithTranscription: { en: 'Video with Transcription', native: 'वीडियो (गुरबाणी लिपि सहित)' },
      playVideo: { en: 'Play transcription video', native: 'वीडियो चलाएँ' },
      videoCaption: {
        en: 'Recorded video with Gurbani transcription from the Gurmat Sidhant YouTube archive. Loads only when played.',
        native: 'गुरमत सिद्धांत YouTube संग्रह से गुरबाणी लिपि सहित वीडियो। केवल चलाने पर लोड होता है।',
      },
      backToKirtan: { en: 'All Kirtan', native: 'संपूर्ण कीर्तन' },
      backToCategory: { en: 'Back to collection', native: 'संग्रह पर वापस' },
      colTitle: { en: 'Title', native: 'शबद / विषय' },
      colLastListened: { en: 'Last listened', native: 'अंतिम बार सुना' },
      colAnnotations: { en: 'My annotations', native: 'मेरे नोट्स' },
      colRuntime: { en: 'Runtime', native: 'अवधि' },
      expandTrack: { en: 'Expand track details', native: 'शबद विवरण खोलें' },
      collapseTrack: { en: 'Collapse track details', native: 'शबद विवरण बंद करें' },
      markListened: { en: 'Mark Listened', native: 'सुना हुआ चिह्नित करें' },
      markedListened: { en: 'Listened', native: 'सुना गया' },
      notListenedYet: { en: 'Not listened yet', native: 'अभी नहीं सुना' },
      unmarkListened: { en: 'Unmark', native: 'हटाएँ' },
      addAnnotation: { en: 'Add Annotation', native: 'नोट जोड़ें' },
      editAnnotation: { en: 'Edit Annotation', native: 'नोट संपादित करें' },
      saveNote: { en: 'Save Note', native: 'नोट सहेजें' },
      cancel: { en: 'Cancel', native: 'रद्द करें' },
      annotationPlaceholder: {
        en: 'Write a personal reflection or note…',
        native: 'अपना व्यक्तिगत विचार या नोट लिखें…',
      },
      today: { en: 'Today', native: 'आज' },
      oneDayAgo: { en: '1 day ago', native: '1 दिन पहले' },
      daysAgo: { en: '{n} days ago', native: '{n} दिन पहले' },
    },
    bookmark: {
      save: { en: 'Bookmark', native: 'बुकमार्क' },
      saved: { en: 'Bookmarked', native: 'सहेजा गया' },
    },
    search: {
      title: { en: 'Search', native: 'खोज' },
      subtitle: {
        en: 'Search across Hindi & Punjabi chapters and Kirtan recordings.',
        native: 'हिन्दी, पंजाबी अध्यायों और कीर्तन रिकॉर्डिंग में खोजें।',
      },
      placeholder: { en: 'Search shabads, chapters, or topics…', native: 'शबद, अध्याय या विषय खोजें…' },
      allFilter: { en: 'All', native: 'सभी' },
      chaptersFilter: { en: 'Chapters', native: 'अध्याय' },
      kirtanFilter: { en: 'Kirtan', native: 'कीर्तन' },
      bothLangsHint: { en: 'Searches both Hindi and Punjabi', native: 'हिन्दी और पंजाबी दोनों में खोज' },
      devFallbackNote: {
        en: 'Search index is generated during `npm run build`.',
        native: 'खोज इंडेक्स `npm run build` के बाद तैयार होता है।',
      },
    },
    account: {
      title: { en: 'Account', native: 'मेरा खाता' },
      subtitle: {
        en: 'All chapters and Kirtan are freely accessible without signing in. Sign in optionally to sync across devices.',
        native: 'सभी अध्याय और कीर्तन बिना खाते के उपलब्ध हैं। खाता केवल डिवाइसों के बीच सिंक के लिए वैकल्पिक है।',
      },
      optionalNote: {
        en: 'Signing in is optional — bookmarks, progress, and playlists are saved privately in this browser.',
        native: 'साइन-इन वैकल्पिक है — आपके बुकमार्क और प्लेलिस्ट इस ब्राउज़र में सुरक्षित रहते हैं।',
      },
      signInHeading: { en: 'Optional Sign-In', native: 'साइन-इन करें (वैकल्पिक)' },
      emailLabel: { en: 'Email address', native: 'ईमेल पता' },
      emailPlaceholder: { en: 'you@example.com', native: 'you@example.com' },
      sendEmailLink: { en: 'Send Sign-In Link', native: 'ईमेल लिंक भेजें' },
      orDivider: { en: 'or', native: 'या' },
      signInWithGoogle: { en: 'Sign in with Google', native: 'Google से साइन-इन' },
      signOut: { en: 'Sign Out', native: 'साइन-आउट' },
      signedInAs: { en: 'Signed in as', native: 'साइन-इन खाता' },
      localModeNotice: {
        en: 'Browsing without an account — saved locally in this browser.',
        native: 'आप अभी बिना साइन-इन के लोकल ब्राउज़र में सहेज रहे हैं।',
      },
      bookmarksHeading: { en: 'Bookmarks', native: 'बुकमार्क' },
      bookmarksEmpty: {
        en: 'No bookmarks yet. Bookmark any chapter or Kirtan recording.',
        native: 'अभी कोई बुकमार्क नहीं है।',
      },
      historyHeading: { en: 'Recent History & Resume', native: 'हालिया इतिहास / फिर शुरू करें' },
      historyEmpty: { en: 'No recent reading or listening history yet.', native: 'अभी कोई इतिहास नहीं है।' },
      resumeBtn: { en: 'Resume', native: 'जारी रखें' },
      playlistsHeading: { en: 'Custom Playlists', native: 'मेरी प्लेलिस्ट' },
      playlistsEmpty: { en: 'No custom playlists yet.', native: 'अभी कोई प्लेलिस्ट नहीं है।' },
      playlistPlaceholder: { en: 'New playlist name…', native: 'नई प्लेलिस्ट का नाम…' },
      createPlaylist: { en: 'Create Playlist', native: 'प्लेलिस्ट बनाएँ' },
      playPlaylist: { en: 'Play', native: 'चलाएँ' },
      dataToolsHeading: { en: 'Data Export & Deletion', native: 'मेरा डेटा एवं निर्यात' },
      exportData: { en: 'Export My Data (JSON)', native: 'मेरा डेटा निर्यात करें (JSON)' },
      deleteAccount: { en: 'Delete Account / Clear Data', native: 'खाता / डेटा हटाएँ' },
      removeItem: { en: 'Remove', native: 'हटाएँ' },
    },
    player: {
      regionLabel: { en: 'Persistent Kirtan Player', native: 'निरंतर कीर्तन प्लेयर' },
      play: { en: 'Play', native: 'चलाएँ' },
      pause: { en: 'Pause', native: 'रोकें' },
      previous: { en: 'Previous track', native: 'पिछला शबद' },
      next: { en: 'Next track', native: 'अगला शबद' },
      seek: { en: 'Seek playback position', native: 'समय बदलें' },
      queue: { en: 'Queue', native: 'क़तार' },
      speed: { en: 'Playback speed', native: 'गति' },
      closeQueue: { en: 'Close queue', native: 'क़तार बंद करें' },
      queueEmpty: { en: 'Queue is empty', native: 'क़तार खाली है' },
      removeFromQueue: { en: 'Remove from queue', native: 'क़तार से हटाएँ' },
      markedListenedToast: { en: 'Marked as listened', native: 'सुना हुआ चिह्नित किया गया' },
      markListenedBtn: { en: 'Mark Listened', native: 'सुना चिह्नित करें' },
      notNowBtn: { en: 'Not now', native: 'अभी नहीं' },
    },
    footer: {
      note: {
        en: 'Gurmat Sidhant — Unicode Gurmukhi, Devanagari, and uninterrupted Kirtan.',
        native: 'गुरमत सिद्धांत — शुद्ध यूनिकोड गुरमुखी, देवनागरी एवं निरंतर कीर्तन।',
      },
    },
  },
};

const GURMUKHI_DIGITS = ['੦', '੧', '੨', '੩', '੪', '੫', '੬', '੭', '੮', '੯'];
const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toIndicNumerals(num: number, lang: ContentLang): string {
  const digits = lang === 'hi' ? DEVANAGARI_DIGITS : GURMUKHI_DIGITS;
  return String(num)
    .split('')
    .map((ch) => {
      const idx = ch.charCodeAt(0) - 48;
      return idx >= 0 && idx <= 9 ? digits[idx] : ch;
    })
    .join('');
}

export function formatDuration(seconds?: number | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function isNoIndex(): boolean {
  const flag = import.meta.env.PUBLIC_NOINDEX;
  if (flag === undefined || flag === '') {
    return true;
  }
  return flag.toLowerCase() !== 'false' && flag !== '0';
}

export function getLocalizedPath(currentPath: string, targetLang: ContentLang): string {
  const clean = currentPath.replace(/\/+$/, '') || '/';
  const match = clean.match(/^\/(pa|hi)(\/.*)?$/);
  const rest = match?.[2] ?? '';
  if (!rest || rest === '/') {
    return `/${targetLang}/`;
  }
  return `/${targetLang}${rest}`;
}

export function getSiteUrl(): string {
  return (import.meta.env.PUBLIC_SITE_URL || 'https://gurmat-sidhant-dev.web.app').replace(/\/+$/, '');
}
