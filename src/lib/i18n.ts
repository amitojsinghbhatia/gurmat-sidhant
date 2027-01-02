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
    clearFilter: DualLabel;
    showingOf: DualLabel;
    noMatches: DualLabel;
    play: DualLabel;
    playNow: DualLabel;
    audioComingSoon: DualLabel;
    downloadAudio: DualLabel;
    downloadShort: DualLabel;
    downloading: DualLabel;
    downloaded: DualLabel;
    openTrackPage: DualLabel;
    openTrackPageShort: DualLabel;
    readAlong: DualLabel;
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
    colDuration: DualLabel;
    expandTrack: DualLabel;
    collapseTrack: DualLabel;
    markListened: DualLabel;
    listenedToday: DualLabel;
    markListenedConfirmTitle: DualLabel;
    markListenedConfirmBody: DualLabel;
    listenedTodayConfirmTitle: DualLabel;
    listenedTodayConfirmBody: DualLabel;
    markedListened: DualLabel;
    notListenedYet: DualLabel;
    unmarkListened: DualLabel;
    unmarkConfirmTitle: DualLabel;
    unmarkConfirmBody: DualLabel;
    editDate: DualLabel;
    editDateHeading: DualLabel;
    currentDatePrefix: DualLabel;
    customDateLabel: DualLabel;
    saveDate: DualLabel;
    autoUpdateHint: DualLabel;
    addAnnotation: DualLabel;
    editAnnotation: DualLabel;
    personalNoteLabel: DualLabel;
    notePrivacyTooltip: DualLabel;
    deleteNote: DualLabel;
    deleteNoteConfirmTitle: DualLabel;
    deleteNoteConfirmBody: DualLabel;
    deleteNoteConfirmCta: DualLabel;
    saveNote: DualLabel;
    cancel: DualLabel;
    annotationPlaceholder: DualLabel;
    today: DualLabel;
    oneDayAgo: DualLabel;
    daysAgo: DualLabel;
    gurmukhiKeyboard: DualLabel;
    kbTip: DualLabel;
    kbSpace: DualLabel;
    kbBackspace: DualLabel;
    kbClear: DualLabel;
    kbClose: DualLabel;
    filterRegionLabel: DualLabel;
    filtersBtn: DualLabel;
    closeFilters: DualLabel;
    filterStarred: DualLabel;
    filterStarredHeading: DualLabel;
    filterStarredOnly: DualLabel;
    filterVideoLabel: DualLabel;
    filterVideoAll: DualLabel;
    filterVideoYes: DualLabel;
    filterVideoNo: DualLabel;
    filterDurationLabel: DualLabel;
    filterDurationAll: DualLabel;
    filterDurationShort: DualLabel;
    filterDurationHour: DualLabel;
    filterDurationFull: DualLabel;
    filterDurationCustom: DualLabel;
    customDurationRange: DualLabel;
    minDuration: DualLabel;
    maxDuration: DualLabel;
    resetFilters: DualLabel;
    clearAllFilters: DualLabel;
    sortLabel: DualLabel;
    sortDefault: DualLabel;
    sortTitle: DualLabel;
    sortLastListened: DualLabel;
    sortDuration: DualLabel;
    sortTitleAsc: DualLabel;
    sortTitleDesc: DualLabel;
    sortRecentDesc: DualLabel;
    sortRecentAsc: DualLabel;
    sortDurationAsc: DualLabel;
    sortDurationDesc: DualLabel;
    sortResetHint: DualLabel;
  };
  bookmark: {
    save: DualLabel;
    saved: DualLabel;
  };
  account: {
    title: DualLabel;
    subtitle: DualLabel;
    optionalNote: DualLabel;
    signInHeading: DualLabel;
    signInPitch: DualLabel;
    benefitSync: DualLabel;
    benefitNotes: DualLabel;
    benefitResume: DualLabel;
    syncedBadge: DualLabel;
    emailLabel: DualLabel;
    emailPlaceholder: DualLabel;
    sendEmailLink: DualLabel;
    orDivider: DualLabel;
    signInWithGoogle: DualLabel;
    signOut: DualLabel;
    signedInAs: DualLabel;
    localModeNotice: DualLabel;
    continueHeading: DualLabel;
    continueEmpty: DualLabel;
    continueDismissLabel: DualLabel;
    browseKirtan: DualLabel;
    bookmarksHeading: DualLabel;
    bookmarksEmpty: DualLabel;
    fullHistoryHeading: DualLabel;
    fullHistoryEmpty: DualLabel;
    expandHistory: DualLabel;
    collapseHistory: DualLabel;
    listenAgainBtn: DualLabel;
    resumeBtn: DualLabel;
    markListenedBtn: DualLabel;
    playBtn: DualLabel;
    statusListened: DualLabel;
    statusInProgress: DualLabel;
    typeKirtan: DualLabel;
    typeBook: DualLabel;
    typeChapter: DualLabel;
    accountSectionHeading: DualLabel;
    clearDataBtn: DualLabel;
    clearBrowserDataDesc: DualLabel;
    clearBrowserDataConfirmTitle: DualLabel;
    clearBrowserDataConfirmBody: DualLabel;
    clearBrowserDataConfirmCta: DualLabel;
    clearAccountDataDesc: DualLabel;
    clearAccountDataConfirmTitle: DualLabel;
    clearAccountDataConfirmBody: DualLabel;
    clearAccountDataConfirmCta: DualLabel;
    markListenedConfirmTitle: DualLabel;
    markListenedConfirmBody: DualLabel;
    markListenedConfirmCta: DualLabel;
    dismissContinueConfirmTitle: DualLabel;
    dismissContinueConfirmBody: DualLabel;
    dismissContinueConfirmCta: DualLabel;
    deleteAccountBtn: DualLabel;
    deleteAccountDesc: DualLabel;
    deleteAccountSignedOutHint: DualLabel;
    deleteAccountConfirmTitle: DualLabel;
    deleteAccountConfirmBody: DualLabel;
    deleteAccountConfirmCta: DualLabel;
    cancelBtn: DualLabel;
    recordingsUnit: DualLabel;
    today: DualLabel;
    oneDayAgo: DualLabel;
    daysAgo: DualLabel;
    removeItem: DualLabel;
  };
  player: {
    regionLabel: DualLabel;
    play: DualLabel;
    pause: DualLabel;
    skipBack: DualLabel;
    skipForward: DualLabel;
    mute: DualLabel;
    unmute: DualLabel;
    volume: DualLabel;
    seek: DualLabel;
    close: DualLabel;
    markedListenedToast: DualLabel;
    markListenedBtn: DualLabel;
    notNowBtn: DualLabel;
  };
  footer: {
    note: DualLabel;
    privacyLink: DualLabel;
    feedbackLink: DualLabel;
    feedbackTitle: DualLabel;
    feedbackBody: DualLabel;
    feedbackOpenMail: DualLabel;
    feedbackCopyEmail: DualLabel;
    feedbackCopied: DualLabel;
    feedbackClose: DualLabel;
    legacyLink: DualLabel;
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
      account: { en: 'My Activity', native: 'ਮੇਰੀ ਗਤੀਵਿਧੀ' },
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
      title: { en: 'Kirtan', native: 'ਕੀਰਤਨ' },
      subtitle: {
        en: 'Collection of recorded Kirtan sessions',
        native: 'ਰਿਕਾਰਡ ਕੀਤੇ ਕੀਰਤਨ ਸਮਾਗਮਾਂ ਦਾ ਸੰਗ੍ਰਹਿ',
      },
      introHeading: { en: 'About the Recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ ਬਾਰੇ ਜਾਣ-ਪਛਾਣ' },
      audioNoteHeading: { en: 'A Note About the Audio', native: 'ਆਡੀਓ ਬਾਰੇ ਜ਼ਰੂਰੀ ਨੋਟ' },
      recordingsCount: { en: 'recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ' },
      filterPlaceholder: {
        en: 'Filter by title, Gurmukhi, or lecture #…',
        native: 'ਸ਼ਬਦ, ਗੁਰਮੁਖੀ ਜਾਂ ਨੰਬਰ ਖੋਜੋ…',
      },
      clearFilter: { en: 'Clear filter', native: 'ਖੋਜ ਸਾਫ਼ ਕਰੋ' },
      showingOf: {
        en: 'Showing {visible} of {total}',
        native: '{total} ਵਿੱਚੋਂ {visible} ਦਿਖਾਈਆਂ ਗਈਆਂ',
      },
      noMatches: { en: 'No matching recordings found.', native: 'ਕੋਈ ਮਿਲਦਾ ਸ਼ਬਦ ਨਹੀਂ ਮਿਲਿਆ।' },
      play: { en: 'Play', native: 'ਚਲਾਓ' },
      playNow: { en: 'Play', native: 'ਚਲਾਓ' },
      audioComingSoon: { en: 'Audio coming soon', native: 'ਆਡੀਓ ਜਲਦੀ ਉਪਲਬਧ' },
      downloadAudio: { en: 'Download MP3', native: 'ਡਾਊਨਲੋਡ' },
      downloadShort: { en: 'Download', native: 'ਡਾਊਨਲੋਡ' },
      downloading: { en: 'Downloading…', native: 'ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…' },
      downloaded: { en: 'Downloaded', native: 'ਡਾਊਨਲੋਡ ਹੋ ਗਿਆ' },
      openTrackPage: { en: 'Track details & share link', native: 'ਸ਼ਬਦ ਪੰਨਾ ਖੋਲ੍ਹੋ' },
      openTrackPageShort: { en: 'Track page', native: 'ਵੇਰਵਾ ਪੰਨਾ' },
      readAlong: { en: 'Read Along', native: 'ਨਾਲ ਪੜ੍ਹੋ' },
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
      colDuration: { en: 'Duration', native: 'ਸਮਾਂ' },
      expandTrack: { en: 'Expand track details', native: 'ਸ਼ਬਦ ਵੇਰਵਾ ਖੋਲ੍ਹੋ' },
      collapseTrack: { en: 'Collapse track details', native: 'ਸ਼ਬਦ ਵੇਰਵਾ ਬੰਦ ਕਰੋ' },
      markListened: { en: 'Mark Listened', native: 'ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕਰੋ' },
      listenedToday: { en: 'Listened Today', native: 'ਅੱਜ ਸੁਣਿਆ' },
      markListenedConfirmTitle: {
        en: 'Mark as listened?',
        native: 'ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕਰੀਏ?',
      },
      markListenedConfirmBody: {
        en: 'Mark “{title}” as listened today?',
        native: 'ਕੀ “{title}” ਨੂੰ ਅੱਜ ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕਰਨਾ ਹੈ?',
      },
      listenedTodayConfirmTitle: {
        en: 'Update listened date to today?',
        native: 'ਸੁਣਨ ਦੀ ਤਾਰੀਖ਼ ਅੱਜ ਦੀ ਕਰੀਏ?',
      },
      listenedTodayConfirmBody: {
        en: 'Update the last listened date for “{title}” from {date} to today?',
        native: 'ਕੀ “{title}” ਦੀ ਸੁਣਨ ਦੀ ਤਾਰੀਖ਼ {date} ਤੋਂ ਅੱਜ ਦੀ ਕਰਨੀ ਹੈ?',
      },
      markedListened: { en: 'Listened', native: 'ਸੁਣਿਆ ਗਿਆ' },
      notListenedYet: { en: 'Not listened yet', native: 'ਅਜੇ ਨਹੀਂ ਸੁਣਿਆ' },
      unmarkListened: { en: 'Unmark', native: 'ਹਟਾਓ' },
      unmarkConfirmTitle: {
        en: 'Remove listened status?',
        native: 'ਸੁਣਿਆ ਨਿਸ਼ਾਨ ਹਟਾਈਏ?',
      },
      unmarkConfirmBody: {
        en: 'Remove the listened status and date for “{title}”?',
        native: 'ਕੀ “{title}” ਦਾ ਸੁਣਿਆ ਨਿਸ਼ਾਨ ਅਤੇ ਤਾਰੀਖ਼ ਹਟਾਉਣੀ ਹੈ?',
      },
      editDate: { en: 'Edit date', native: 'ਤਾਰੀਖ਼ ਸੋਧੋ' },
      editDateHeading: { en: 'Edit listened date', native: 'ਸੁਣਨ ਦੀ ਤਾਰੀਖ਼ ਸੋਧੋ' },
      currentDatePrefix: { en: 'Current: {date}', native: 'ਮੌਜੂਦਾ: {date}' },
      customDateLabel: {
        en: 'Choose a custom listened date',
        native: 'ਸੁਣਨ ਦੀ ਹੋਰ ਤਾਰੀਖ਼ ਚੁਣੋ',
      },
      saveDate: { en: 'Save', native: 'ਸੰਭਾਲੋ' },
      autoUpdateHint: {
        en: 'Playing a track again also updates this automatically.',
        native: 'ਟ੍ਰੈਕ ਦੁਬਾਰਾ ਸੁਣਨ ਨਾਲ ਇਹ ਆਪਣੇ ਆਪ ਅੱਪਡੇਟ ਹੋ ਜਾਂਦਾ ਹੈ।',
      },
      addAnnotation: { en: 'Add Note', native: 'ਨੋਟ ਜੋੜੋ' },
      editAnnotation: { en: 'Edit Note', native: 'ਨੋਟ ਸੋਧੋ' },
      personalNoteLabel: { en: 'Personal Note', native: 'ਨਿੱਜੀ ਨੋਟ' },
      notePrivacyTooltip: {
        en: 'Only visible to you. You can edit or delete this note.',
        native: 'ਸਿਰਫ਼ ਤੁਹਾਨੂੰ ਦਿਖਾਈ ਦਿੰਦਾ ਹੈ। ਤੁਸੀਂ ਇਸ ਨੋਟ ਨੂੰ ਸੋਧ ਜਾਂ ਮਿਟਾ ਸਕਦੇ ਹੋ।',
      },
      deleteNote: { en: 'Delete Note', native: 'ਨੋਟ ਮਿਟਾਓ' },
      deleteNoteConfirmTitle: { en: 'Delete personal note?', native: 'ਨਿੱਜੀ ਨੋਟ ਮਿਟਾਉਣਾ ਹੈ?' },
      deleteNoteConfirmBody: {
        en: 'This will permanently delete your personal note for “{title}”.',
        native: 'ਇਹ “{title}” ਲਈ ਤੁਹਾਡਾ ਨਿੱਜੀ ਨੋਟ ਪੱਕੇ ਤੌਰ ਤੇ ਮਿਟਾ ਦੇਵੇਗਾ।',
      },
      deleteNoteConfirmCta: { en: 'Delete Note', native: 'ਨੋਟ ਮਿਟਾਓ' },
      saveNote: { en: 'Save Note', native: 'ਨੋਟ ਸੇਵ ਕਰੋ' },
      cancel: { en: 'Cancel', native: 'ਰੱਦ ਕਰੋ' },
      annotationPlaceholder: {
        en: 'Write a personal reflection or note…',
        native: 'ਆਪਣਾ ਨਿੱਜੀ ਵਿਚਾਰ ਜਾਂ ਨੋਟ ਲਿਖੋ…',
      },
      today: { en: 'Today', native: 'ਅੱਜ' },
      oneDayAgo: { en: '1 day ago', native: '1 ਦਿਨ ਪਹਿਲਾਂ' },
      daysAgo: { en: '{n} days ago', native: '{n} ਦਿਨ ਪਹਿਲਾਂ' },
      gurmukhiKeyboard: { en: 'Gurmukhi Keyboard', native: 'ਗੁਰਮੁਖੀ ਕੀਬੋਰਡ' },
      kbTip: {
        en: 'First letters (ਅਮਲਬ) or consonants (ਅਤਰਮਲ) — no matras needed',
        native: 'ਪਹਿਲੇ ਅੱਖਰ (ਅਮਲਬ) ਜਾਂ ਬਿਨਾਂ ਲਗਾਂ (ਅਤਰਮਲ) ਲਿਖੋ',
      },
      kbSpace: { en: 'Space', native: 'ਸਪੇਸ' },
      kbBackspace: { en: 'Backspace', native: 'ਮਿਟਾਓ' },
      kbClear: { en: 'Clear', native: 'ਸਾਫ਼ ਕਰੋ' },
      kbClose: { en: 'Close keyboard', native: 'ਕੀਬੋਰਡ ਬੰਦ ਕਰੋ' },
      filterRegionLabel: { en: 'Filter recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ ਫ਼ਿਲਟਰ ਕਰੋ' },
      filtersBtn: { en: 'Filters', native: 'ਫ਼ਿਲਟਰ' },
      closeFilters: { en: 'Close filters', native: 'ਫ਼ਿਲਟਰ ਬੰਦ ਕਰੋ' },
      filterStarred: { en: 'Starred', native: 'ਸੰਭਾਲੇ' },
      filterStarredHeading: { en: 'Starred', native: 'ਸੰਭਾਲੇ' },
      filterStarredOnly: { en: 'Starred only', native: 'ਸਿਰਫ਼ ਸੰਭਾਲੇ' },
      filterVideoLabel: { en: 'Video', native: 'ਵੀਡੀਓ' },
      filterVideoAll: { en: 'All', native: 'ਸਾਰੇ' },
      filterVideoYes: { en: 'With video', native: 'ਵੀਡੀਓ ਸਮੇਤ' },
      filterVideoNo: { en: 'Audio only', native: 'ਸਿਰਫ਼ ਆਡੀਓ' },
      filterDurationLabel: { en: 'Duration', native: 'ਸਮਾਂ' },
      filterDurationAll: { en: 'All', native: 'ਸਾਰੇ' },
      filterDurationShort: { en: 'Short', native: 'ਛੋਟਾ' },
      filterDurationHour: { en: '~1 hr', native: '~1 ਘੰਟਾ' },
      filterDurationFull: { en: 'Full length', native: 'ਪੂਰਾ ਸਮਾਂ' },
      filterDurationCustom: { en: 'Custom', native: 'ਕਸਟਮ' },
      customDurationRange: { en: 'Duration range', native: 'ਸਮਾਂ ਸੀਮਾ' },
      minDuration: { en: 'Minimum duration (minutes)', native: 'ਘੱਟੋ-ਘੱਟ ਸਮਾਂ (ਮਿੰਟ)' },
      maxDuration: { en: 'Maximum duration (minutes)', native: 'ਵੱਧ ਤੋਂ ਵੱਧ ਸਮਾਂ (ਮਿੰਟ)' },
      resetFilters: { en: 'Reset filters', native: 'ਫ਼ਿਲਟਰ ਰੀਸੈਟ ਕਰੋ' },
      clearAllFilters: { en: 'Clear all filters', native: 'ਸਾਰੇ ਫ਼ਿਲਟਰ ਸਾਫ਼ ਕਰੋ' },
      sortLabel: { en: 'Sort', native: 'ਕ੍ਰਮ' },
      sortDefault: { en: 'Default', native: 'ਮੂਲ ਕ੍ਰਮ' },
      sortTitle: { en: 'Title', native: 'ਸ਼ਬਦ / ਨਾਮ' },
      sortLastListened: { en: 'Last Listened', native: 'ਆਖ਼ਰੀ ਵਾਰ ਸੁਣਿਆ' },
      sortDuration: { en: 'Duration', native: 'ਸਮਾਂ' },
      sortTitleAsc: { en: 'A → Z', native: 'ੳ → ੜ (A → Z)' },
      sortTitleDesc: { en: 'Z → A', native: 'ੜ → ੳ (Z → A)' },
      sortRecentDesc: { en: 'Most recent first', native: 'ਸਭ ਤੋਂ ਨਵਾਂ ਪਹਿਲਾਂ' },
      sortRecentAsc: { en: 'Oldest first', native: 'ਸਭ ਤੋਂ ਪੁਰਾਣਾ ਪਹਿਲਾਂ' },
      sortDurationAsc: { en: 'Shortest first', native: 'ਸਭ ਤੋਂ ਛੋਟਾ ਪਹਿਲਾਂ' },
      sortDurationDesc: { en: 'Longest first', native: 'ਸਭ ਤੋਂ ਲੰਬਾ ਪਹਿਲਾਂ' },
      sortResetHint: {
        en: 'Click again to return to Title A→Z',
        native: 'ਸ਼ਬਦ ੳ→ੜ ਕ੍ਰਮ ਲਈ ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰੋ',
      },
    },
    bookmark: {
      save: { en: 'Bookmark', native: 'ਬੁੱਕਮਾਰਕ' },
      saved: { en: 'Bookmarked', native: 'ਸੰਭਾਲਿਆ ਗਿਆ' },
    },
    account: {
      title: { en: 'My Activity', native: 'ਮੇਰੀ ਗਤੀਵਿਧੀ' },
      subtitle: {
        en: 'Your Kirtan listening progress, saved bookmarks, and account.',
        native: 'ਤੁਹਾਡੀ ਕੀਰਤਨ ਸਰਵਣ ਪ੍ਰਗਤੀ, ਸੰਭਾਲੇ ਬੁੱਕਮਾਰਕ ਅਤੇ ਖਾਤਾ।',
      },
      optionalNote: {
        en: 'Signing in is optional — bookmarks, listening history, and annotations stay privately in this browser or sync when signed in.',
        native: 'ਸਾਈਨ-ਇਨ ਵਿਕਲਪਿਕ ਹੈ — ਤੁਹਾਡੇ ਬੁੱਕਮਾਰਕ, ਸਰਵਣ ਇਤਿਹਾਸ ਅਤੇ ਨੋਟ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦੇ ਹਨ ਜਾਂ ਸਾਈਨ-ਇਨ ਤੇ ਸਿੰਕ ਹੁੰਦੇ ਹਨ।',
      },
      signInHeading: { en: 'Sync across devices', native: 'ਡਿਵਾਈਸਾਂ ਵਿੱਚ ਸਿੰਕ ਕਰੋ' },
      signInPitch: {
        en: 'Your listening progress and bookmarks are already saved in this browser. Sign in to back them up, sync across devices, and add personal notes.',
        native: 'ਤੁਹਾਡੀ ਸਰਵਣ ਪ੍ਰਗਤੀ ਅਤੇ ਬੁੱਕਮਾਰਕ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਪਹਿਲਾਂ ਹੀ ਸੁਰੱਖਿਅਤ ਹਨ। ਇਹਨਾਂ ਦਾ ਬੈਕਅੱਪ ਲੈਣ, ਡਿਵਾਈਸਾਂ ਵਿੱਚ ਸਿੰਕ ਕਰਨ ਅਤੇ ਨਿੱਜੀ ਨੋਟਸ ਜੋੜਨ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ।',
      },
      benefitSync: {
        en: 'Sync listening progress and listened badges across devices',
        native: 'ਸਾਰੇ ਡਿਵਾਈਸਾਂ ਤੇ ਸਰਵਣ ਪ੍ਰਗਤੀ ਅਤੇ ਸੁਣੇ ਸ਼ਬਦ ਸਿੰਕ ਕਰੋ',
      },
      benefitNotes: {
        en: 'Keep personal notes and saved bookmarks privately backed up',
        native: 'ਨਿੱਜੀ ਨੋਟ ਅਤੇ ਬੁੱਕਮਾਰਕ ਸੁਰੱਖਿਅਤ ਰੱਖੋ',
      },
      benefitResume: {
        en: 'Resume long-form Kirtan recordings right where you left off',
        native: 'ਲੰਬੀਆਂ ਕੀਰਤਨ ਰਿਕਾਰਡਿੰਗਾਂ ਉੱਥੋਂ ਹੀ ਜਾਰੀ ਰੱਖੋ ਜਿੱਥੇ ਛੱਡੀਆਂ ਸਨ',
      },
      syncedBadge: { en: 'Synced', native: 'ਸਿੰਕ' },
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
      continueHeading: { en: 'Continue Listening', native: 'ਸਰਵਣ ਜਾਰੀ ਰੱਖੋ' },
      continueEmpty: {
        en: 'No Kirtan in progress right now. Start listening to any recording and it will appear here.',
        native: 'ਇਸ ਸਮੇਂ ਕੋਈ ਕੀਰਤਨ ਜਾਰੀ ਨਹੀਂ ਹੈ। ਕੋਈ ਵੀ ਰਿਕਾਰਡਿੰਗ ਸੁਣਨਾ ਸ਼ੁਰੂ ਕਰੋ ਅਤੇ ਉਹ ਇੱਥੇ ਦਿਖਾਈ ਦੇਵੇਗੀ।',
      },
      continueDismissLabel: {
        en: 'Remove from Continue Listening',
        native: 'ਜਾਰੀ ਰੱਖੋ ਸੂਚੀ ਤੋਂ ਹਟਾਓ',
      },
      browseKirtan: { en: 'Browse Kirtan', native: 'ਕੀਰਤਨ ਵੇਖੋ' },
      bookmarksHeading: { en: 'Bookmarks', native: 'ਬੁੱਕਮਾਰਕ' },
      bookmarksEmpty: {
        en: 'No bookmarks yet. Bookmark any chapter or Kirtan recording.',
        native: 'ਅਜੇ ਕੋਈ ਬੁੱਕਮਾਰਕ ਨਹੀਂ ਹੈ।',
      },
      fullHistoryHeading: { en: 'Full Listening History', native: 'ਪੂਰਾ ਸਰਵਣ ਇਤਿਹਾਸ' },
      fullHistoryEmpty: {
        en: 'No Kirtan listening history yet.',
        native: 'ਅਜੇ ਕੋਈ ਕੀਰਤਨ ਸਰਵਣ ਇਤਿਹਾਸ ਨਹੀਂ ਹੈ।',
      },
      expandHistory: { en: 'Show listening history', native: 'ਸਰਵਣ ਇਤਿਹਾਸ ਵੇਖੋ' },
      collapseHistory: { en: 'Hide listening history', native: 'ਸਰਵਣ ਇਤਿਹਾਸ ਲੁਕਾਓ' },
      listenAgainBtn: { en: 'Listen Again', native: 'ਦੁਬਾਰਾ ਸੁਣੋ' },
      resumeBtn: { en: 'Resume', native: 'ਜਾਰੀ ਰੱਖੋ' },
      markListenedBtn: { en: 'Mark Listened', native: 'ਸੁਣਿਆ ਨਿਸ਼ਾਨਬੱਧ ਕਰੋ' },
      playBtn: { en: 'Play', native: 'ਚਲਾਓ' },
      statusListened: { en: 'Listened', native: 'ਸੁਣਿਆ ਗਿਆ' },
      statusInProgress: { en: 'In progress', native: 'ਜਾਰੀ ਹੈ' },
      typeKirtan: { en: 'Kirtan', native: 'ਕੀਰਤਨ' },
      typeBook: { en: 'Book', native: 'ਪੁਸਤਕ' },
      typeChapter: { en: 'Chapter', native: 'ਅਧਿਆਇ' },
      accountSectionHeading: { en: 'Account', native: 'ਖਾਤਾ' },
      clearDataBtn: { en: 'Clear History', native: 'ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੋ' },
      clearBrowserDataDesc: {
        en: 'Permanently removes listening history and bookmarks saved in this browser.',
        native: 'ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੁਰੱਖਿਅਤ ਸਰਵਣ ਇਤਿਹਾਸ ਅਤੇ ਬੁੱਕਮਾਰਕ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟਾਉਂਦਾ ਹੈ।',
      },
      clearBrowserDataConfirmTitle: {
        en: 'Clear history from this browser?',
        native: 'ਕੀ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਤੋਂ ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੀਏ?',
      },
      clearBrowserDataConfirmBody: {
        en: 'This will permanently erase all listening history and bookmarks saved in this browser. This cannot be undone.',
        native: 'ਇਸ ਨਾਲ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੁਰੱਖਿਅਤ ਸਾਰਾ ਸਰਵਣ ਇਤਿਹਾਸ ਅਤੇ ਬੁੱਕਮਾਰਕ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟ ਜਾਣਗੇ। ਇਹ ਵਾਪਸ ਨਹੀਂ ਹੋ ਸਕਦਾ।',
      },
      clearBrowserDataConfirmCta: {
        en: 'Yes, Clear Browser History',
        native: 'ਹਾਂ, ਬ੍ਰਾਊਜ਼ਰ ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੋ',
      },
      clearAccountDataDesc: {
        en: 'Permanently removes all listening history, personal notes, and bookmarks from your synced account and this browser. You will stay signed in.',
        native: 'ਤੁਹਾਡੇ ਸਿੰਕ ਕੀਤੇ ਖਾਤੇ ਅਤੇ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਤੋਂ ਸਾਰਾ ਸਰਵਣ ਇਤਿਹਾਸ, ਨਿੱਜੀ ਨੋਟ ਅਤੇ ਬੁੱਕਮਾਰਕ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟਾਉਂਦਾ ਹੈ। ਤੁਸੀਂ ਸਾਈਨ-ਇਨ ਰਹੋਗੇ।',
      },
      clearAccountDataConfirmTitle: {
        en: 'Clear history from your account & this browser?',
        native: 'ਕੀ ਆਪਣੇ ਖਾਤੇ ਅਤੇ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਤੋਂ ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੀਏ?',
      },
      clearAccountDataConfirmBody: {
        en: 'This will permanently erase all listening history, listened status, personal notes, and saved bookmarks from your synced account and this browser. You will stay signed in. This cannot be undone.',
        native: 'ਇਸ ਨਾਲ ਤੁਹਾਡੇ ਸਿੰਕ ਕੀਤੇ ਖਾਤੇ ਅਤੇ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਤੋਂ ਸਾਰਾ ਸਰਵਣ ਇਤਿਹਾਸ, ਸੁਣੇ ਸ਼ਬਦ, ਨਿੱਜੀ ਨੋਟ ਅਤੇ ਬੁੱਕਮਾਰਕ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟ ਜਾਣਗੇ। ਤੁਸੀਂ ਸਾਈਨ-ਇਨ ਰਹੋਗੇ। ਇਹ ਵਾਪਸ ਨਹੀਂ ਹੋ ਸਕਦਾ।',
      },
      clearAccountDataConfirmCta: {
        en: 'Yes, Clear Account & Browser History',
        native: 'ਹਾਂ, ਖਾਤਾ ਅਤੇ ਬ੍ਰਾਊਜ਼ਰ ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੋ',
      },
      markListenedConfirmTitle: {
        en: 'Mark as listened?',
        native: 'ਸੁਣਿਆ ਨਿਸ਼ਾਨਬੱਧ ਕਰਨਾ ਹੈ?',
      },
      markListenedConfirmBody: {
        en: 'This will remove it from Continue Listening and mark it as listened in your Full Listening History.',
        native: 'ਇਹ ਇਸਨੂੰ ਜਾਰੀ ਰੱਖੋ ਸੂਚੀ ਤੋਂ ਹਟਾ ਦੇਵੇਗਾ ਅਤੇ ਤੁਹਾਡੇ ਪੂਰੇ ਸਰਵਣ ਇਤਿਹਾਸ ਵਿੱਚ ਸੁਣਿਆ ਨਿਸ਼ਾਨਬੱਧ ਕਰ ਦੇਵੇਗਾ।',
      },
      markListenedConfirmCta: {
        en: 'Mark Listened',
        native: 'ਸੁਣਿਆ ਨਿਸ਼ਾਨਬੱਧ ਕਰੋ',
      },
      dismissContinueConfirmTitle: {
        en: 'Remove from Continue Listening?',
        native: 'ਜਾਰੀ ਰੱਖੋ ਸੂਚੀ ਤੋਂ ਹਟਾਉਣਾ ਹੈ?',
      },
      dismissContinueConfirmBody: {
        en: 'Its saved resume position will reset to 0:00, and it will stay un-listened in your Full Listening History.',
        native: 'ਇਸਦੀ ਸੁਰੱਖਿਅਤ ਸਥਿਤੀ 0:00 ਤੇ ਰੀਸੈਟ ਹੋ ਜਾਵੇਗੀ, ਅਤੇ ਇਹ ਤੁਹਾਡੇ ਪੂਰੇ ਸਰਵਣ ਇਤਿਹਾਸ ਵਿੱਚ ਅਣਸੁਣਿਆ ਰਹੇਗਾ।',
      },
      dismissContinueConfirmCta: {
        en: 'Remove',
        native: 'ਹਟਾਓ',
      },
      deleteAccountBtn: { en: 'Delete Account', native: 'ਖਾਤਾ ਮਿਟਾਓ' },
      deleteAccountDesc: {
        en: 'Permanently delete your account and all synced cloud data.',
        native: 'ਆਪਣਾ ਖਾਤਾ ਅਤੇ ਸਾਰਾ ਸਿੰਕ ਕੀਤਾ ਕਲਾਊਡ ਡਾਟਾ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟਾਓ।',
      },
      deleteAccountSignedOutHint: {
        en: 'Sign in first to delete your cloud account. Use Clear History above to clear local browser data.',
        native: 'ਕਲਾਊਡ ਖਾਤਾ ਮਿਟਾਉਣ ਲਈ ਪਹਿਲਾਂ ਸਾਈਨ-ਇਨ ਕਰੋ। ਲੋਕਲ ਬ੍ਰਾਊਜ਼ਰ ਡਾਟਾ ਸਾਫ਼ ਕਰਨ ਲਈ ਉੱਪਰ ਇਤਿਹਾਸ ਸਾਫ਼ ਕਰੋ ਵਰਤੋ।',
      },
      deleteAccountConfirmTitle: {
        en: 'Permanently delete your account?',
        native: 'ਕੀ ਆਪਣਾ ਖਾਤਾ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟਾਉਣਾ ਹੈ?',
      },
      deleteAccountConfirmBody: {
        en: 'This will permanently delete your account and all synced listening history, personal notes, and bookmarks. This cannot be undone.',
        native: 'ਇਸ ਨਾਲ ਤੁਹਾਡਾ ਖਾਤਾ ਅਤੇ ਸਾਰਾ ਸਿੰਕ ਕੀਤਾ ਸਰਵਣ ਇਤਿਹਾਸ, ਨਿੱਜੀ ਨੋਟ ਅਤੇ ਬੁੱਕਮਾਰਕ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟ ਜਾਣਗੇ। ਇਹ ਵਾਪਸ ਨਹੀਂ ਹੋ ਸਕਦਾ।',
      },
      deleteAccountConfirmCta: { en: 'Yes, Delete Account', native: 'ਹਾਂ, ਖਾਤਾ ਮਿਟਾਓ' },
      cancelBtn: { en: 'Cancel', native: 'ਰੱਦ ਕਰੋ' },
      recordingsUnit: { en: 'recordings', native: 'ਰਿਕਾਰਡਿੰਗਾਂ' },
      today: { en: 'Today', native: 'ਅੱਜ' },
      oneDayAgo: { en: '1 day ago', native: '1 ਦਿਨ ਪਹਿਲਾਂ' },
      daysAgo: { en: '{n} days ago', native: '{n} ਦਿਨ ਪਹਿਲਾਂ' },
      removeItem: { en: 'Remove', native: 'ਹਟਾਓ' },
    },
    player: {
      regionLabel: { en: 'Persistent Kirtan Player', native: 'ਨਿਰੰਤਰ ਕੀਰਤਨ ਪਲੇਅਰ' },
      play: { en: 'Play', native: 'ਚਲਾਓ' },
      pause: { en: 'Pause', native: 'ਰੋਕੋ' },
      skipBack: { en: 'Rewind 15 seconds', native: '15 ਸਕਿੰਟ ਪਿੱਛੇ' },
      skipForward: { en: 'Forward 15 seconds', native: '15 ਸਕਿੰਟ ਅੱਗੇ' },
      mute: { en: 'Mute', native: 'ਆਵਾਜ਼ ਬੰਦ ਕਰੋ' },
      unmute: { en: 'Unmute', native: 'ਆਵਾਜ਼ ਚਾਲੂ ਕਰੋ' },
      volume: { en: 'Volume', native: 'ਆਵਾਜ਼' },
      seek: { en: 'Seek playback position', native: 'ਸਮਾਂ ਬਦਲੋ' },
      close: { en: 'Close player', native: 'ਪਲੇਅਰ ਬੰਦ ਕਰੋ' },
      markedListenedToast: { en: 'Marked as listened', native: 'ਸੁਣਿਆ ਵਜੋਂ ਦਰਜ ਕੀਤਾ ਗਿਆ' },
      markListenedBtn: { en: 'Mark Listened', native: 'ਸੁਣਿਆ ਦਰਜ ਕਰੋ' },
      notNowBtn: { en: 'Not now', native: 'ਹੁਣੇ ਨਹੀਂ' },
    },
    footer: {
      note: {
        en: 'Gurmat Sidhant. All rights reserved.',
        native: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ। ਸਾਰੇ ਹੱਕ ਰਾਖਵੇਂ ਹਨ।',
      },
      privacyLink: {
        en: 'Privacy Policy',
        native: 'ਗੋਪਨੀਯਤਾ ਨੀਤੀ',
      },
      feedbackLink: {
        en: 'Contact / Feedback',
        native: 'ਸੰਪਰਕ / ਸੁਝਾਅ',
      },
      feedbackTitle: {
        en: 'Contact & Feedback',
        native: 'ਸੰਪਰਕ ਅਤੇ ਸੁਝਾਅ',
      },
      feedbackBody: {
        en: 'Have a suggestion, correction, or question? Send us an email:',
        native: 'ਕੋਈ ਸੁਝਾਅ, ਸੋਧ ਜਾਂ ਸਵਾਲ ਹੈ? ਸਾਨੂੰ ਈਮੇਲ ਭੇਜੋ:',
      },
      feedbackOpenMail: {
        en: 'Open Email App',
        native: 'ਈਮੇਲ ਐਪ ਖੋਲ੍ਹੋ',
      },
      feedbackCopyEmail: {
        en: 'Copy Email',
        native: 'ਈਮੇਲ ਕਾਪੀ ਕਰੋ',
      },
      feedbackCopied: {
        en: 'Copied!',
        native: 'ਕਾਪੀ ਹੋ ਗਿਆ!',
      },
      feedbackClose: {
        en: 'Close',
        native: 'ਬੰਦ ਕਰੋ',
      },
      legacyLink: {
        en: 'Legacy website (older version)',
        native: 'ਪੁਰਾਣੀ ਵੈੱਬਸਾਈਟ (ਪੁਰਾਣਾ ਰੂਪ)',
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
      account: { en: 'My Activity', native: 'मेरी गतिविधि' },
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
      title: { en: 'Kirtan', native: 'कीर्तन' },
      subtitle: {
        en: 'Collection of recorded Kirtan sessions',
        native: 'रिकॉर्ड किए गए कीर्तन समागमों का संग्रह',
      },
      introHeading: { en: 'About the Recordings', native: 'रिकॉर्डिंग के बारे में' },
      audioNoteHeading: { en: 'A Note About the Audio', native: 'ऑडियो के बारे में एक नोट' },
      recordingsCount: { en: 'recordings', native: 'रिकॉर्डिंग' },
      filterPlaceholder: {
        en: 'Filter by title, Hindi, or lecture #…',
        native: 'शीर्षक, हिन्दी या व्याख्यान # से खोजें…',
      },
      clearFilter: { en: 'Clear filter', native: 'खोज साफ़ करें' },
      showingOf: {
        en: 'Showing {visible} of {total}',
        native: '{total} में से {visible} दिखाए गए',
      },
      noMatches: { en: 'No matching recordings found.', native: 'कोई मिलता शबद नहीं मिला।' },
      play: { en: 'Play', native: 'चलाएँ' },
      playNow: { en: 'Play', native: 'चलाएँ' },
      audioComingSoon: { en: 'Audio coming soon', native: 'ऑडियो शीघ्र उपलब्ध' },
      downloadAudio: { en: 'Download MP3', native: 'डाउनलोड' },
      downloadShort: { en: 'Download', native: 'डाउनलोड' },
      downloading: { en: 'Downloading…', native: 'डाउनलोड हो रहा है…' },
      downloaded: { en: 'Downloaded', native: 'डाउनलोड हो गया' },
      openTrackPage: { en: 'Track details & share link', native: 'शबद पृष्ठ खोलें' },
      openTrackPageShort: { en: 'Track page', native: 'विवरण पृष्ठ' },
      readAlong: { en: 'Read Along', native: 'साथ पढ़ें' },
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
      colDuration: { en: 'Duration', native: 'अवधि' },
      expandTrack: { en: 'Expand track details', native: 'शबद विवरण खोलें' },
      collapseTrack: { en: 'Collapse track details', native: 'शबद विवरण बंद करें' },
      markListened: { en: 'Mark Listened', native: 'सुना हुआ चिह्नित करें' },
      listenedToday: { en: 'Listened Today', native: 'आज सुना' },
      markListenedConfirmTitle: {
        en: 'Mark as listened?',
        native: 'सुना हुआ चिह्नित करें?',
      },
      markListenedConfirmBody: {
        en: 'Mark “{title}” as listened today?',
        native: 'क्या “{title}” को आज सुना हुआ चिह्नित करना है?',
      },
      listenedTodayConfirmTitle: {
        en: 'Update listened date to today?',
        native: 'सुनने की तारीख आज की करें?',
      },
      listenedTodayConfirmBody: {
        en: 'Update the last listened date for “{title}” from {date} to today?',
        native: 'क्या “{title}” की सुनने की तारीख {date} से आज की करनी है?',
      },
      markedListened: { en: 'Listened', native: 'सुना गया' },
      notListenedYet: { en: 'Not listened yet', native: 'अभी नहीं सुना' },
      unmarkListened: { en: 'Unmark', native: 'हटाएँ' },
      unmarkConfirmTitle: {
        en: 'Remove listened status?',
        native: 'सुना हुआ चिह्न हटाएँ?',
      },
      unmarkConfirmBody: {
        en: 'Remove the listened status and date for “{title}”?',
        native: 'क्या “{title}” का सुना हुआ चिह्न और तारीख हटानी है?',
      },
      editDate: { en: 'Edit date', native: 'तारीख बदलें' },
      editDateHeading: { en: 'Edit listened date', native: 'सुनने की तारीख बदलें' },
      currentDatePrefix: { en: 'Current: {date}', native: 'वर्तमान: {date}' },
      customDateLabel: {
        en: 'Choose a custom listened date',
        native: 'सुनने की अन्य तारीख चुनें',
      },
      saveDate: { en: 'Save', native: 'सहेजें' },
      autoUpdateHint: {
        en: 'Playing a track again also updates this automatically.',
        native: 'ट्रैक दोबारा सुनने पर यह अपने आप अपडेट हो जाता है।',
      },
      addAnnotation: { en: 'Add Note', native: 'नोट जोड़ें' },
      editAnnotation: { en: 'Edit Note', native: 'नोट संपादित करें' },
      personalNoteLabel: { en: 'Personal Note', native: 'निजी नोट' },
      notePrivacyTooltip: {
        en: 'Only visible to you. You can edit or delete this note.',
        native: 'केवल आपको दिखाई देता है। आप इस नोट को संपादित या हटा सकते हैं।',
      },
      deleteNote: { en: 'Delete Note', native: 'नोट हटाएं' },
      deleteNoteConfirmTitle: { en: 'Delete personal note?', native: 'निजी नोट हटाएं?' },
      deleteNoteConfirmBody: {
        en: 'This will permanently delete your personal note for “{title}”.',
        native: 'यह “{title}” के लिए आपका निजी नोट स्थायी रूप से हटा देगा।',
      },
      deleteNoteConfirmCta: { en: 'Delete Note', native: 'नोट हटाएं' },
      saveNote: { en: 'Save Note', native: 'नोट सहेजें' },
      cancel: { en: 'Cancel', native: 'रद्द करें' },
      annotationPlaceholder: {
        en: 'Write a personal reflection or note…',
        native: 'अपना व्यक्तिगत विचार या नोट लिखें…',
      },
      today: { en: 'Today', native: 'आज' },
      oneDayAgo: { en: '1 day ago', native: '1 दिन पहले' },
      daysAgo: { en: '{n} days ago', native: '{n} दिन पहले' },
      gurmukhiKeyboard: { en: 'Hindi Keyboard', native: 'हिन्दी कीबोर्ड' },
      kbTip: {
        en: 'First letters (अमलब) or consonants (अतरमल) — no matras needed',
        native: 'पहले अक्षर (अमलब) या बिना मात्रा (अतरमल)',
      },
      kbSpace: { en: 'Space', native: 'स्पेस' },
      kbBackspace: { en: 'Backspace', native: 'मिटाएँ' },
      kbClear: { en: 'Clear', native: 'साफ़ करें' },
      kbClose: { en: 'Close keyboard', native: 'कीबोर्ड बंद करें' },
      filterRegionLabel: { en: 'Filter recordings', native: 'रिकॉर्डिंग फ़िल्टर करें' },
      filtersBtn: { en: 'Filters', native: 'फ़िल्टर' },
      closeFilters: { en: 'Close filters', native: 'फ़िल्टर बंद करें' },
      filterStarred: { en: 'Starred', native: 'सहेजे गए' },
      filterStarredHeading: { en: 'Starred', native: 'सहेजे गए' },
      filterStarredOnly: { en: 'Starred only', native: 'केवल सहेजे गए' },
      filterVideoLabel: { en: 'Video', native: 'वीडियो' },
      filterVideoAll: { en: 'All', native: 'सभी' },
      filterVideoYes: { en: 'With video', native: 'वीडियो सहित' },
      filterVideoNo: { en: 'Audio only', native: 'केवल ऑडियो' },
      filterDurationLabel: { en: 'Duration', native: 'अवधि' },
      filterDurationAll: { en: 'All', native: 'सभी' },
      filterDurationShort: { en: 'Short', native: 'छोटा' },
      filterDurationHour: { en: '~1 hr', native: '~1 घंटा' },
      filterDurationFull: { en: 'Full length', native: 'पूर्ण अवधि' },
      filterDurationCustom: { en: 'Custom', native: 'कस्टम' },
      customDurationRange: { en: 'Duration range', native: 'अवधि सीमा' },
      minDuration: { en: 'Minimum duration (minutes)', native: 'न्यूनतम अवधि (मिनट)' },
      maxDuration: { en: 'Maximum duration (minutes)', native: 'अधिकतम अवधि (मिनट)' },
      resetFilters: { en: 'Reset filters', native: 'फ़िल्टर रीसेट करें' },
      clearAllFilters: { en: 'Clear all filters', native: 'सभी फ़िल्टर साफ़ करें' },
      sortLabel: { en: 'Sort', native: 'क्रम' },
      sortDefault: { en: 'Default', native: 'मूल क्रम' },
      sortTitle: { en: 'Title', native: 'शीर्षक' },
      sortLastListened: { en: 'Last Listened', native: 'अंतिम बार सुना' },
      sortDuration: { en: 'Duration', native: 'अवधि' },
      sortTitleAsc: { en: 'A → Z', native: 'अ → ह (A → Z)' },
      sortTitleDesc: { en: 'Z → A', native: 'ह → अ (Z → A)' },
      sortRecentDesc: { en: 'Most recent first', native: 'सबसे हालिया पहले' },
      sortRecentAsc: { en: 'Oldest first', native: 'सबसे पुराना पहले' },
      sortDurationAsc: { en: 'Shortest first', native: 'सबसे छोटा पहले' },
      sortDurationDesc: { en: 'Longest first', native: 'सबसे लंबा पहले' },
      sortResetHint: {
        en: 'Click again to return to Title A→Z',
        native: 'शीर्षक अ→ह क्रम के लिए फिर से क्लिक करें',
      },
    },
    bookmark: {
      save: { en: 'Bookmark', native: 'बुकमार्क' },
      saved: { en: 'Bookmarked', native: 'सहेजा गया' },
    },
    account: {
      title: { en: 'My Activity', native: 'मेरी गतिविधि' },
      subtitle: {
        en: 'Your Kirtan listening progress, saved bookmarks, and account.',
        native: 'आपकी कीर्तन श्रवण प्रगति, सहेजे गए बुकमार्क और खाता।',
      },
      optionalNote: {
        en: 'Signing in is optional — bookmarks, listening history, and annotations stay privately in this browser or sync when signed in.',
        native: 'साइन-इन वैकल्पिक है — आपके बुकमार्क, श्रवण इतिहास और नोट्स इस ब्राउज़र में सुरक्षित रहते हैं या साइन-इन पर सिंक होते हैं।',
      },
      signInHeading: { en: 'Sync across devices', native: 'डिवाइसों में सिंक करें' },
      signInPitch: {
        en: 'Your listening progress and bookmarks are already saved in this browser. Sign in to back them up, sync across devices, and add personal notes.',
        native: 'आपकी श्रवण प्रगति और बुकमार्क इस ब्राउज़र में पहले से ही सहेजे गए हैं। इनका बैकअप लेने, डिवाइसों में सिंक करने और निजी नोट्स जोड़ने के लिए साइन-इन करें।',
      },
      benefitSync: {
        en: 'Sync listening progress and listened badges across devices',
        native: 'सभी डिवाइसों पर श्रवण प्रगति और सुने शबद सिंक करें',
      },
      benefitNotes: {
        en: 'Keep personal notes and saved bookmarks privately backed up',
        native: 'निजी नोट्स और बुकमार्क सुरक्षित रखें',
      },
      benefitResume: {
        en: 'Resume long-form Kirtan recordings right where you left off',
        native: 'लंबी कीर्तन रिकॉर्डिंग वहीं से जारी रखें जहाँ आपने छोड़ी थी',
      },
      syncedBadge: { en: 'Synced', native: 'सिंक' },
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
      continueHeading: { en: 'Continue Listening', native: 'श्रवण जारी रखें' },
      continueEmpty: {
        en: 'No Kirtan in progress right now. Start listening to any recording and it will appear here.',
        native: 'इस समय कोई कीर्तन जारी नहीं है। कोई भी रिकॉर्डिंग सुनना शुरू करें और वह यहाँ दिखाई देगी।',
      },
      continueDismissLabel: {
        en: 'Remove from Continue Listening',
        native: 'जारी रखें सूची से हटाएं',
      },
      browseKirtan: { en: 'Browse Kirtan', native: 'कीर्तन देखें' },
      bookmarksHeading: { en: 'Bookmarks', native: 'बुकमार्क' },
      bookmarksEmpty: {
        en: 'No bookmarks yet. Bookmark any chapter or Kirtan recording.',
        native: 'अभी कोई बुकमार्क नहीं है।',
      },
      fullHistoryHeading: { en: 'Full Listening History', native: 'संपूर्ण श्रवण इतिहास' },
      fullHistoryEmpty: {
        en: 'No Kirtan listening history yet.',
        native: 'अभी कोई कीर्तन श्रवण इतिहास नहीं है।',
      },
      expandHistory: { en: 'Show listening history', native: 'श्रवण इतिहास दिखाएं' },
      collapseHistory: { en: 'Hide listening history', native: 'श्रवण इतिहास छिपाएं' },
      listenAgainBtn: { en: 'Listen Again', native: 'फिर से सुनें' },
      resumeBtn: { en: 'Resume', native: 'जारी रखें' },
      markListenedBtn: { en: 'Mark Listened', native: 'सुना हुआ चिह्नित करें' },
      playBtn: { en: 'Play', native: 'चलाएं' },
      statusListened: { en: 'Listened', native: 'सुना गया' },
      statusInProgress: { en: 'In progress', native: 'जारी है' },
      typeKirtan: { en: 'Kirtan', native: 'कीर्तन' },
      typeBook: { en: 'Book', native: 'पुस्तक' },
      typeChapter: { en: 'Chapter', native: 'अध्याय' },
      accountSectionHeading: { en: 'Account', native: 'खाता' },
      clearDataBtn: { en: 'Clear History', native: 'इतिहास साफ़ करें' },
      clearBrowserDataDesc: {
        en: 'Permanently removes listening history and bookmarks saved in this browser.',
        native: 'इस ब्राउज़र में सहेजे गए श्रवण इतिहास और बुकमार्क स्थायी रूप से हटाता है।',
      },
      clearBrowserDataConfirmTitle: {
        en: 'Clear history from this browser?',
        native: 'क्या इस ब्राउज़र से इतिहास साफ़ करें?',
      },
      clearBrowserDataConfirmBody: {
        en: 'This will permanently erase all listening history and bookmarks saved in this browser. This cannot be undone.',
        native: 'इससे इस ब्राउज़र में सहेजा गया सारा श्रवण इतिहास और बुकमार्क स्थायी रूप से मिट जाएंगे। इसे पूर्ववत नहीं किया जा सकता।',
      },
      clearBrowserDataConfirmCta: {
        en: 'Yes, Clear Browser History',
        native: 'हाँ, ब्राउज़र इतिहास साफ़ करें',
      },
      clearAccountDataDesc: {
        en: 'Permanently removes all listening history, personal notes, and bookmarks from your synced account and this browser. You will stay signed in.',
        native: 'आपके सिंक किए खाते और इस ब्राउज़र से सारा श्रवण इतिहास, निजी नोट्स और बुकमार्क स्थायी रूप से हटाता है। आप साइन-इन बने रहेंगे।',
      },
      clearAccountDataConfirmTitle: {
        en: 'Clear history from your account & this browser?',
        native: 'क्या अपने खाते और इस ब्राउज़र से इतिहास साफ़ करें?',
      },
      clearAccountDataConfirmBody: {
        en: 'This will permanently erase all listening history, listened status, personal notes, and saved bookmarks from your synced account and this browser. You will stay signed in. This cannot be undone.',
        native: 'इससे आपके सिंक किए खाते और इस ब्राउज़र से सारा श्रवण इतिहास, सुने शबद, निजी नोट्स और बुकमार्क स्थायी रूप से मिट जाएंगे। आप साइन-इन बने रहेंगे। इसे पूर्ववत नहीं किया जा सकता।',
      },
      clearAccountDataConfirmCta: {
        en: 'Yes, Clear Account & Browser History',
        native: 'हाँ, खाता और ब्राउज़र इतिहास साफ़ करें',
      },
      markListenedConfirmTitle: {
        en: 'Mark as listened?',
        native: 'सुना हुआ चिह्नित करें?',
      },
      markListenedConfirmBody: {
        en: 'This will remove it from Continue Listening and mark it as listened in your Full Listening History.',
        native: 'यह इसे जारी रखें सूची से हटा देगा और आपके संपूर्ण श्रवण इतिहास में सुना हुआ चिह्नित कर देगा।',
      },
      markListenedConfirmCta: {
        en: 'Mark Listened',
        native: 'सुना हुआ चिह्नित करें',
      },
      dismissContinueConfirmTitle: {
        en: 'Remove from Continue Listening?',
        native: 'जारी रखें सूची से हटाएं?',
      },
      dismissContinueConfirmBody: {
        en: 'Its saved resume position will reset to 0:00, and it will stay un-listened in your Full Listening History.',
        native: 'इसकी सहेजी गई स्थिति 0:00 पर रीसेट हो जाएगी, और यह आपके संपूर्ण श्रवण इतिहास में अनसुना रहेगा।',
      },
      dismissContinueConfirmCta: {
        en: 'Remove',
        native: 'हटाएं',
      },
      deleteAccountBtn: { en: 'Delete Account', native: 'खाता हटाएं' },
      deleteAccountDesc: {
        en: 'Permanently delete your account and all synced cloud data.',
        native: 'अपना खाता और सारा सिंक किया क्लाउड डेटा स्थायी रूप से हटाएं।',
      },
      deleteAccountSignedOutHint: {
        en: 'Sign in first to delete your cloud account. Use Clear History above to clear local browser data.',
        native: 'क्लाउड खाता हटाने के लिए पहले साइन-इन करें। लोकल ब्राउज़र डेटा साफ़ करने के लिए ऊपर इतिहास साफ़ करें का उपयोग करें।',
      },
      deleteAccountConfirmTitle: {
        en: 'Permanently delete your account?',
        native: 'क्या अपना खाता स्थायी रूप से हटाना है?',
      },
      deleteAccountConfirmBody: {
        en: 'This will permanently delete your account and all synced listening history, personal notes, and bookmarks. This cannot be undone.',
        native: 'इससे आपका खाता और सारा सिंक किया श्रवण इतिहास, निजी नोट्स और बुकमार्क स्थायी रूप से मिट जाएंगे। इसे पूर्ववत नहीं किया जा सकता।',
      },
      deleteAccountConfirmCta: { en: 'Yes, Delete Account', native: 'हाँ, खाता हटाएं' },
      cancelBtn: { en: 'Cancel', native: 'रद्द करें' },
      recordingsUnit: { en: 'recordings', native: 'रिकॉर्डिंग' },
      today: { en: 'Today', native: 'आज' },
      oneDayAgo: { en: '1 day ago', native: '1 दिन पहले' },
      daysAgo: { en: '{n} days ago', native: '{n} दिन पहले' },
      removeItem: { en: 'Remove', native: 'हटाएँ' },
    },
    player: {
      regionLabel: { en: 'Persistent Kirtan Player', native: 'निरंतर कीर्तन प्लेयर' },
      play: { en: 'Play', native: 'चलाएँ' },
      pause: { en: 'Pause', native: 'रोकें' },
      skipBack: { en: 'Rewind 15 seconds', native: '15 सेकंड पीछे' },
      skipForward: { en: 'Forward 15 seconds', native: '15 सेकंड आगे' },
      mute: { en: 'Mute', native: 'आवाज़ बंद करें' },
      unmute: { en: 'Unmute', native: 'आवाज़ चालू करें' },
      volume: { en: 'Volume', native: 'आवाज़' },
      seek: { en: 'Seek playback position', native: 'समय बदलें' },
      close: { en: 'Close player', native: 'प्लेयर बंद करें' },
      markedListenedToast: { en: 'Marked as listened', native: 'सुना हुआ चिह्नित किया गया' },
      markListenedBtn: { en: 'Mark Listened', native: 'सुना चिह्नित करें' },
      notNowBtn: { en: 'Not now', native: 'अभी नहीं' },
    },
    footer: {
      note: {
        en: 'Gurmat Sidhant. All rights reserved.',
        native: 'गुरमत सिद्धांत। सर्वाधिकार सुरक्षित।',
      },
      privacyLink: {
        en: 'Privacy Policy',
        native: 'गोपनीयता नीति',
      },
      feedbackLink: {
        en: 'Contact / Feedback',
        native: 'संपर्क / सुझाव',
      },
      feedbackTitle: {
        en: 'Contact & Feedback',
        native: 'संपर्क एवं सुझाव',
      },
      feedbackBody: {
        en: 'Have a suggestion, correction, or question? Send us an email:',
        native: 'कोई सुझाव, सुधार या प्रश्न है? हमें ईमेल भेजें:',
      },
      feedbackOpenMail: {
        en: 'Open Email App',
        native: 'ईमेल ऐप खोलें',
      },
      feedbackCopyEmail: {
        en: 'Copy Email',
        native: 'ईमेल कॉपी करें',
      },
      feedbackCopied: {
        en: 'Copied!',
        native: 'कॉपी हो गया!',
      },
      feedbackClose: {
        en: 'Close',
        native: 'बंद करें',
      },
      legacyLink: {
        en: 'Legacy website (older version)',
        native: 'पुरानी वेबसाइट (पुराना संस्करण)',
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

export function getContactEmail(): string | null {
  const raw = (import.meta.env.PUBLIC_CONTACT_EMAIL || '').trim();
  if (!raw || !raw.includes('@')) return null;
  return raw;
}

export function getLegacySiteUrl(currentPath: string, lang: ContentLang): string | null {
  const rawBase = (import.meta.env.PUBLIC_LEGACY_SITE_URL || '').trim();
  if (!rawBase) return null;
  const base = rawBase.replace(/\/+$/, '');
  if (!base) return null;

  const l = lang === 'hi' ? 'hn' : 'pb';
  const stripped = currentPath.replace(/^\/(pa|hi)(?=\/|$)/i, '').replace(/\/+$/, '');

  if (!stripped || stripped === '/') {
    return `${base}/home?l=${l}`;
  }
  const lower = stripped.toLowerCase();
  if (lower === '/books/intro') {
    return `${base}/home?p=intro/intro&l=${l}`;
  }
  const chMatch = stripped.match(/^\/books\/(gdms\/ch\d{2})$/i);
  if (chMatch) {
    return `${base}/home?p=${chMatch[1].toLowerCase()}&l=${l}`;
  }
  if (lower === '/books' || lower.startsWith('/books/')) {
    return `${base}/books?l=${l}`;
  }
  if (lower === '/kirtan' || lower.startsWith('/kirtan/')) {
    return `${base}/kirtan?l=${l}`;
  }
  return `${base}/home?l=${l}`;
}
