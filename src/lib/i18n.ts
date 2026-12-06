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
    account: string;
    privacy: string;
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
    downloadAudio: string;
  };
  bookmark: {
    save: string;
    saved: string;
  };
  search: {
    title: string;
    subtitle: string;
    placeholder: string;
    devFallbackNote: string;
  };
  account: {
    title: string;
    subtitle: string;
    optionalNote: string;
    signInHeading: string;
    emailLabel: string;
    emailPlaceholder: string;
    sendEmailLink: string;
    orDivider: string;
    signInWithGoogle: string;
    signOut: string;
    signedInAs: string;
    localModeNotice: string;
    bookmarksHeading: string;
    bookmarksEmpty: string;
    historyHeading: string;
    historyEmpty: string;
    resumeBtn: string;
    playlistsHeading: string;
    playlistsEmpty: string;
    playlistPlaceholder: string;
    createPlaylist: string;
    privacyToolsHeading: string;
    exportData: string;
    deleteAccount: string;
    removeItem: string;
  };
  privacy: {
    title: string;
    subtitle: string;
    consentHeading: string;
    consentStatusLabel: string;
    manageConsentNote: string;
    acceptBtn: string;
    declineBtn: string;
  };
  consent: {
    message: string;
    accept: string;
    decline: string;
    privacyLink: string;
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
      account: 'ਖਾਤਾ',
      privacy: 'ਪਰਦੇਦਾਰੀ',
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
      downloadAudio: 'ਡਾਊਨਲੋਡ',
    },
    bookmark: {
      save: 'ਬੁੱਕਮਾਰਕ',
      saved: 'ਸੰਭਾਲਿਆ ਗਿਆ',
    },
    search: {
      title: 'ਖੋਜ',
      subtitle: 'ਸਾਰੇ ਪੰਜਾਬੀ (ਗੁਰਮੁਖੀ), ਹਿੰਦੀ ਅਤੇ ਕੀਰਤਨ ਪੰਨਿਆਂ ਵਿੱਚ ਖੋਜ ਕਰੋ।',
      placeholder: 'ਸ਼ਬਦ, ਅਧਿਆਇ ਜਾਂ ਵਿਸ਼ਾ ਖੋਜੋ…',
      devFallbackNote: 'ਖੋਜ ਇੰਡੈਕਸ (Pagefind) `npm run build` ਤੋਂ ਬਾਅਦ ਤਿਆਰ ਹੁੰਦਾ ਹੈ।',
    },
    account: {
      title: 'ਮੇਰਾ ਖਾਤਾ',
      subtitle: 'ਸਾਰੇ ਅਧਿਆਇ, ਕੀਰਤਨ ਅਤੇ ਬੁੱਕਮਾਰਕ ਬਿਨਾਂ ਖਾਤੇ ਦੇ ਵੀ ਉਪਲਬਧ ਹਨ। ਖਾਤਾ ਸਿਰਫ਼ ਡਿਵਾਈਸਾਂ ਵਿੱਚ ਸਿੰਕ ਕਰਨ ਲਈ ਵਿਕਲਪਿਕ ਹੈ।',
      optionalNote: 'ਸਾਈਨ-ਇਨ ਵਿਕਲਪਿਕ ਹੈ — ਤੁਹਾਡੇ ਬੁੱਕਮਾਰਕ ਅਤੇ ਪਲੇਲਿਸਟ ਇਸ ਡਿਵਾਈਸ ਤੇ ਵੀ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦੇ ਹਨ।',
      signInHeading: 'ਸਾਈਨ-ਇਨ ਕਰੋ (ਵਿਕਲਪਿਕ)',
      emailLabel: 'ਈਮੇਲ ਪਤਾ',
      emailPlaceholder: 'you@example.com',
      sendEmailLink: 'ਈਮੇਲ ਲਿੰਕ ਭੇਜੋ',
      orDivider: 'ਜਾਂ',
      signInWithGoogle: 'Google ਨਾਲ ਸਾਈਨ-ਇਨ',
      signOut: 'ਸਾਈਨ-ਆਊਟ',
      signedInAs: 'ਸਾਈਨ-ਇਨ ਖਾਤਾ',
      localModeNotice: 'ਇਸ ਸਮੇਂ ਤੁਸੀਂ ਬਿਨਾਂ ਸਾਈਨ-ਇਨ ਦੇ ਲੋਕਲ ਬ੍ਰਾਊਜ਼ਰ ਸਟੋਰੇਜ ਵਿੱਚ ਸੇਵ ਕਰ ਰਹੇ ਹੋ।',
      bookmarksHeading: 'ਬੁੱਕਮਾਰਕ ਅਤੇ ਮਨਪਸੰਦ',
      bookmarksEmpty: 'ਅਜੇ ਕੋਈ ਬੁੱਕਮਾਰਕ ਨਹੀਂ ਹੈ। ਕਿਸੇ ਅਧਿਆਇ ਜਾਂ ਕੀਰਤਨ ਤੇ ਬੁੱਕਮਾਰਕ ਦਬਾਓ।',
      historyHeading: 'ਸੁਣਨ ਦਾ ਇਤਿਹਾਸ / ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ',
      historyEmpty: 'ਅਜੇ ਕੋਈ ਸੁਣਨ ਦਾ ਇਤਿਹਾਸ ਨਹੀਂ ਹੈ।',
      resumeBtn: 'ਮੁੜ ਚਲਾਓ',
      playlistsHeading: 'ਮੇਰੀਆਂ ਪਲੇਲਿਸਟਾਂ',
      playlistsEmpty: 'ਅਜੇ ਕੋਈ ਪਲੇਲਿਸਟ ਨਹੀਂ ਬਣੀ।',
      playlistPlaceholder: 'ਨਵੀਂ ਪਲੇਲਿਸਟ ਦਾ ਨਾਮ…',
      createPlaylist: 'ਪਲੇਲਿਸਟ ਬਣਾਓ',
      privacyToolsHeading: 'ਮੇਰਾ ਡਾਟਾ ਅਤੇ ਪਰਦੇਦਾਰੀ',
      exportData: 'ਮੇਰਾ ਡਾਟਾ ਡਾਊਨਲੋਡ ਕਰੋ (JSON)',
      deleteAccount: 'ਖਾਤਾ ਮਿਟਾਓ',
      removeItem: 'ਹਟਾਓ',
    },
    privacy: {
      title: 'ਪਰਦੇਦਾਰੀ ਨੀਤੀ (Privacy Policy)',
      subtitle: 'ਤੁਹਾਡੀ ਪਰਦੇਦਾਰੀ ਦਾ ਸਤਿਕਾਰ — ਕੋਈ ਵਿਗਿਆਪਨ ਨਹੀਂ, ਸਹਿਮਤੀ ਤੋਂ ਬਿਨਾਂ ਕੋਈ ਵਿਸ਼ਲੇਸ਼ਣ ਕੁਕੀ ਨਹੀਂ।',
      consentHeading: 'ਵਿਸ਼ਲੇਸ਼ਣ (Analytics) ਸਹਿਮਤੀ',
      consentStatusLabel: 'ਮੌਜੂਦਾ ਸਥਿਤੀ',
      manageConsentNote: 'ਤੁਸੀਂ ਕਿਸੇ ਵੀ ਸਮੇਂ ਆਪਣੀ ਸਹਿਮਤੀ ਬਦਲ ਸਕਦੇ ਹੋ।',
      acceptBtn: 'ਸਵੀਕਾਰ ਕਰੋ',
      declineBtn: 'ਅਸਵੀਕਾਰ ਕਰੋ',
    },
    consent: {
      message: 'ਅਸੀਂ ਬਿਨਾਂ ਵਿਗਿਆਪਨ ਦੇ ਸਾਈਟ ਸੁਧਾਰਨ ਲਈ ਸਿਰਫ਼ ਤੁਹਾਡੀ ਸਹਿਮਤੀ ਨਾਲ Google Analytics ਵਰਤਦੇ ਹਾਂ।',
      accept: 'ਸਵੀਕਾਰ ਕਰੋ',
      decline: 'ਨਹੀਂ, ਧੰਨਵਾਦ',
      privacyLink: 'ਪਰਦੇਦਾਰੀ ਨੀਤੀ',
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
      note: 'ਗੁਰਮਤਿ ਸਿਧਾਂਤ — ਸ਼ੁੱਧ ਯੂਨੀਕੋਡ ਗੁਰਮੁਖੀ, ਦੇਵਨਾਗਰੀ ਅਤੇ ਨਿਰੰਤਰ ਕੀਰਤਨ।',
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
      account: 'खाता',
      privacy: 'गोपनीयता',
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
      downloadAudio: 'डाउनलोड',
    },
    bookmark: {
      save: 'बुकमार्क',
      saved: 'सहेजा गया',
    },
    search: {
      title: 'खोज',
      subtitle: 'सभी हिन्दी, पंजाबी (गुरमुखी) एवं कीर्तन पृष्ठों में खोजें।',
      placeholder: 'शबद, अध्याय या विषय खोजें…',
      devFallbackNote: 'खोज इंडेक्स (Pagefind) `npm run build` के बाद तैयार होता है।',
    },
    account: {
      title: 'मेरा खाता',
      subtitle: 'सभी अध्याय, कीर्तन और बुकमार्क बिना खाते के उपलब्ध हैं। खाता केवल डिवाइसों के बीच सिंक करने के लिए वैकल्पिक है।',
      optionalNote: 'साइन-इन वैकल्पिक है — आपके बुकमार्क और प्लेलिस्ट इस ब्राउज़र में भी सुरक्षित रहते हैं।',
      signInHeading: 'साइन-इन करें (वैकल्पिक)',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'you@example.com',
      sendEmailLink: 'ईमेल लिंक भेजें',
      orDivider: 'या',
      signInWithGoogle: 'Google से साइन-इन',
      signOut: 'साइन-आउट',
      signedInAs: 'साइन-इन खाता',
      localModeNotice: 'आप अभी बिना साइन-इन के लोकल ब्राउज़र स्टोरेज में सहेज रहे हैं।',
      bookmarksHeading: 'बुकमार्क एवं पसंदीदा',
      bookmarksEmpty: 'अभी कोई बुकमार्क नहीं है। किसी अध्याय या कीर्तन पर बुकमार्क दबाएँ।',
      historyHeading: 'सुनने का इतिहास / फिर से शुरू करें',
      historyEmpty: 'अभी कोई सुनने का इतिहास नहीं है।',
      resumeBtn: 'जारी रखें',
      playlistsHeading: 'मेरी प्लेलिस्ट',
      playlistsEmpty: 'अभी कोई प्लेलिस्ट नहीं है।',
      playlistPlaceholder: 'नई प्लेलिस्ट का नाम…',
      createPlaylist: 'प्लेलिस्ट बनाएँ',
      privacyToolsHeading: 'मेरा डेटा एवं गोपनीयता',
      exportData: 'मेरा डेटा निर्यात करें (JSON)',
      deleteAccount: 'खाता हटाएँ',
      removeItem: 'हटाएँ',
    },
    privacy: {
      title: 'गोपनीयता नीति (Privacy Policy)',
      subtitle: 'आपकी गोपनीयता का सम्मान — कोई विज्ञापन नहीं, सहमति के बिना कोई एनालिटिक्स कुकी नहीं।',
      consentHeading: 'एनालिटिक्स सहमति',
      consentStatusLabel: 'वर्तमान स्थिति',
      manageConsentNote: 'आप किसी भी समय अपनी सहमति बदल सकते हैं।',
      acceptBtn: 'स्वीकार करें',
      declineBtn: 'अस्वीकार करें',
    },
    consent: {
      message: 'हम केवल आपकी सहमति से ही साइट सुधार के लिए Google Analytics का उपयोग करते हैं।',
      accept: 'स्वीकार करें',
      decline: 'नहीं, धन्यवाद',
      privacyLink: 'गोपनीयता नीति',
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
      note: 'गुरमत सिद्धांत — शुद्ध यूनिकोड गुरमुखी, देवनागरी एवं निरंतर कीर्तन।',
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
      account: 'Account',
      privacy: 'Privacy',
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
      downloadAudio: 'Download',
    },
    bookmark: {
      save: 'Bookmark',
      saved: 'Bookmarked',
    },
    search: {
      title: 'Search Archive',
      subtitle: 'Full-text static search across Punjabi (Gurmukhi), Hindi (Devanagari), and Kirtan titles.',
      placeholder: 'Search chapters, shabads, or topics…',
      devFallbackNote: 'Pagefind index is generated during `npm run build`.',
    },
    account: {
      title: 'Your Account',
      subtitle:
        'All books, chapters, and Kirtan are freely accessible without signing in. Sign in optionally to sync bookmarks, listening progress, and playlists across devices.',
      optionalNote:
        'Signing in is optional — anonymous bookmarks, playback progress, and playlists are saved privately in your browser.',
      signInHeading: 'Optional Sign-In',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@example.com',
      sendEmailLink: 'Send Sign-In Link',
      orDivider: 'or',
      signInWithGoogle: 'Sign in with Google',
      signOut: 'Sign Out',
      signedInAs: 'Signed in as',
      localModeNotice: 'Browsing without an account — saved locally in this browser.',
      bookmarksHeading: 'Bookmarks & Favorites',
      bookmarksEmpty: 'No bookmarks yet. Use the Bookmark button on any chapter or Kirtan recording.',
      historyHeading: 'Listening History & Resume',
      historyEmpty: 'No listening history yet. Play any Kirtan recording to track progress.',
      resumeBtn: 'Resume',
      playlistsHeading: 'Custom Playlists',
      playlistsEmpty: 'No custom playlists yet.',
      playlistPlaceholder: 'New playlist name…',
      createPlaylist: 'Create Playlist',
      privacyToolsHeading: 'Data Export & Account Deletion',
      exportData: 'Export My Data (JSON)',
      deleteAccount: 'Delete Account',
      removeItem: 'Remove',
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle:
        'Calm, non-commercial, ad-free archive — optional listener accounts and consent-gated analytics under DPDP Act & GDPR.',
      consentHeading: 'Analytics Consent Preferences',
      consentStatusLabel: 'Current preference',
      manageConsentNote: 'You can update or withdraw your analytics consent at any time.',
      acceptBtn: 'Accept Analytics',
      declineBtn: 'Decline Analytics',
    },
    consent: {
      message:
        'We only load Google Analytics with your permission to understand archive usage. No ads or tracking before consent.',
      accept: 'Accept',
      decline: 'Decline',
      privacyLink: 'Privacy Policy',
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
      note: 'Gurmat Sidhant — Unicode Gurmukhi, Devanagari, and uninterrupted Kirtan playback.',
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
 */
export function getLocalizedPath(currentPath: string, targetLang: Lang): string {
  const clean = currentPath.replace(/\/+$/, '') || '/';
  const match = clean.match(/^\/(pa|hi|en)(\/.*)?$/);
  const rest = match?.[2] ?? '';

  if (targetLang === 'en' && rest.startsWith('/books/')) {
    return '/en/books';
  }

  if (!rest || rest === '/') {
    return `/${targetLang}/`;
  }

  return `/${targetLang}${rest}`;
}
