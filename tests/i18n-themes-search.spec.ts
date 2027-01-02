import { test, expect } from '@playwright/test';

async function openSettingsPopover(page: import('@playwright/test').Page) {
  const popover = page.getByTestId('settings-popover');
  if (!(await popover.isVisible())) {
    await page.getByTestId('settings-popover-btn').click();
    await expect(popover).toBeVisible();
  }
}

test.describe('i18n, Simplified/Strict UI, Themes, Text Size, Search, Kirtan & Polish', () => {
  test('language switcher in Aa popover navigates between pa and hi', async ({ page }) => {
    await page.goto('/pa/');
    await expect(page.locator('html')).toHaveAttribute('lang', /^pa/);

    await openSettingsPopover(page);
    await page.getByTestId('lang-hi').click();
    await page.waitForURL(/\/hi(\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', /^hi/);

    await openSettingsPopover(page);
    await page.getByTestId('lang-pa').click();
    await page.waitForURL(/\/pa(\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', /^pa/);
  });

  test('Simplified/Strict UI mode defaults to simple, switches to strict, hides .roman-sub, and persists', async ({
    page,
  }) => {
    await page.goto('/pa/');
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'simple');

    // Simplified mode: English nav chrome on /pa/ (Search retired)
    const navTextSimple = (await page.getByTestId('site-header').textContent()) ?? '';
    expect(navTextSimple).toContain('Home');
    expect(navTextSimple).toContain('Books');
    expect(navTextSimple).toContain('Kirtan');
    await expect(page.getByTestId('nav-search')).toHaveCount(0);

    // On kirtan, .roman-sub is visible in Simplified mode
    await page.goto('/pa/kirtan');
    const romanSub = page.locator('.roman-sub').first();
    if ((await romanSub.count()) > 0) {
      await expect(romanSub).toBeVisible();
    }

    // Switch to Strict mode via Aa popover
    await openSettingsPopover(page);
    await page.getByTestId('ui-mode-strict').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'strict');

    if ((await romanSub.count()) > 0) {
      await expect(romanSub).toBeHidden();
    }

    // Native chrome visible in Strict mode
    const navBooksText = (await page.getByTestId('nav-books').innerText()).trim();
    expect(navBooksText).not.toBe('Books');

    // Persists across reload and navigation
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'strict');
    await page.getByTestId('nav-home').click();
    await page.waitForURL(/\/pa\/?$/);
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'strict');
  });

  test('all 8 themes, text-size, and independent body/quote typography controls update <html> and persist', async ({
    page,
  }) => {
    await page.goto('/pa/');

    await openSettingsPopover(page);
    const allThemes = [
      'saffron',
      'night',
      'minimal',
      'obsidian',
      'heritage',
      'gothic',
      'cathedral',
      'parchment',
    ] as const;
    for (const theme of allThemes) {
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    await page.getByTestId('theme-gothic').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'gothic');

    // Text size controls
    const initialSize = (await page.locator('html').getAttribute('data-text-size')) ?? '1';
    await page.getByTestId('text-size-inc').click();
    const incSize = await page.locator('html').getAttribute('data-text-size');
    expect(Number(incSize)).toBeGreaterThan(Number(initialSize));

    await page.getByTestId('text-size-dec').click();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', initialSize);

    await page.getByTestId('text-size-inc').click();
    const targetSize = await page.locator('html').getAttribute('data-text-size');

    // Reload and verify theme and text-size persist
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'gothic');
    await expect(page.locator('html')).toHaveAttribute('data-text-size', targetSize!);

    // Independent Reading Text & Gurbani Quote typography controls on chapter page
    await page.goto('/pa/books/gdms/ch01');
    const defaultProseSize = await page
      .locator('.prose p')
      .first()
      .evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize));
    expect(defaultProseSize).toBeGreaterThanOrEqual(18);

    await openSettingsPopover(page);
    await page.getByTestId('body-font-select').selectOption('tiro');
    await page.getByTestId('body-style-select').selectOption('editorial');
    await page.getByTestId('quote-font-select').selectOption('baloo');
    await page.getByTestId('quote-style-select').selectOption('sanctum');

    await expect(page.locator('html')).toHaveAttribute('data-body-font', 'tiro');
    await expect(page.locator('html')).toHaveAttribute('data-body-style', 'editorial');
    await expect(page.locator('html')).toHaveAttribute('data-quote-font', 'baloo');
    await expect(page.locator('html')).toHaveAttribute('data-quote-style', 'sanctum');

    const [bodyFontFamily, quoteFontFamily] = await page.evaluate(() => {
      const proseP = document.querySelector('.prose p');
      const quote = document.querySelector('.gurbani-quote, main blockquote');
      return [
        proseP ? window.getComputedStyle(proseP).fontFamily : '',
        quote ? window.getComputedStyle(quote).fontFamily : '',
      ];
    });
    expect(bodyFontFamily).not.toBe('');
    expect(quoteFontFamily).not.toBe('');
    expect(bodyFontFamily).not.toBe(quoteFontFamily);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-body-font', 'tiro');
    await expect(page.locator('html')).toHaveAttribute('data-body-style', 'editorial');
    await expect(page.locator('html')).toHaveAttribute('data-quote-font', 'baloo');
    await expect(page.locator('html')).toHaveAttribute('data-quote-style', 'sanctum');

    // Reset Defaults
    await openSettingsPopover(page);
    await page.getByTestId('settings-reset-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'parchment');
    await expect(page.locator('html')).toHaveAttribute('data-body-font', 'noto-serif');
    await expect(page.locator('html')).toHaveAttribute('data-quote-font', 'noto-serif');
  });

  test('retired /search routes return 404 and nav-search is absent', async ({ page }) => {
    await page.goto('/pa/');
    await expect(page.getByTestId('nav-search')).toHaveCount(0);

    for (const retiredPath of ['/pa/search', '/hi/search']) {
      const resp = await page.request.get(retiredPath);
      expect(resp.status(), `Expected 404 for ${retiredPath}`).toBe(404);
    }
  });

  test('Home Mangal/TOC/no-IkOnkar header and Chapter Gurbani quote styling match spec', async ({
    page,
  }) => {
    await page.goto('/pa/');
    await expect(page.getByTestId('nav-proofread')).toHaveCount(0);

    // Header wordmark has no ੴ
    const headerText = (await page.getByTestId('site-header').textContent()) ?? '';
    expect(headerText).not.toContain('ੴ');

    // Mangal is the first line in main and .hero-title is significantly larger than .hero-mangal
    const mainText = ((await page.locator('main').innerText()) ?? '').trim();
    expect(mainText.startsWith('ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ')).toBe(true);

    const [mangalPx, titlePx] = await page.evaluate(() => {
      const m = document.querySelector('.hero-mangal');
      const t = document.querySelector('.hero-title');
      return [
        m ? parseFloat(window.getComputedStyle(m).fontSize) : 0,
        t ? parseFloat(window.getComputedStyle(t).fontSize) : 0,
      ];
    });
    expect(mangalPx).toBeGreaterThan(0);
    expect(titlePx).toBeGreaterThan(mangalPx * 1.8);

    // 19-row chapter TOC without slug badges or ਪੰਨਾ page numbers
    const toc = page.getByTestId('chapter-toc');
    await expect(toc).toBeVisible();
    const tocRows = toc.locator('a, li, [data-testid="chapter-toc-row"]');
    expect(await tocRows.count()).toBeGreaterThanOrEqual(19);
    const tocText = (await toc.textContent()) ?? '';
    expect(tocText).not.toMatch(/gdms\/ch\d{2}/);
    expect(tocText).not.toMatch(/ਪੰਨਾ\s*\d+/);

    // Wave 4 Home: 3-way doorways, Authors Tribute with loaded portraits, Website Introduction
    const doorways = page.getByTestId('home-doorways');
    await expect(doorways).toBeVisible();
    await expect(doorways.locator('a[href*="#chapters"]')).toBeVisible();
    await expect(doorways.locator('a[href*="/pa/kirtan"]')).toBeVisible();
    await expect(doorways.locator('a[href*="/pa/books"]')).toBeVisible();

    const authors = page.getByTestId('home-authors');
    await expect(authors).toBeVisible();
    const authorImgs = authors.locator('img');
    expect(await authorImgs.count()).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < (await authorImgs.count()); i++) {
      const loaded = await authorImgs
        .nth(i)
        .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
      expect(loaded, `Author portrait #${i} failed to load`).toBe(true);
    }

    const homeIntro = page.getByTestId('home-intro');
    await expect(homeIntro).toBeVisible();
    const introTabEn = homeIntro.locator('button, [role="tab"]').filter({ hasText: /English/i }).first();
    if ((await introTabEn.count()) > 0) {
      await introTabEn.click();
      await expect(homeIntro).toContainText(/Waheguru Ji Ka Khalsa/i);
    }

    // Punjabi chapter: reverent unboxed Gurbani quote + ਅੰਗ reference + no top panna pill
    await page.goto('/pa/books/gdms/ch01');
    const topMetaText = (await page.locator('main header, .chapter-header').first().textContent()) ?? '';
    expect(topMetaText).not.toMatch(/ਪੰਨਾ\s*\d+/);

    const quote = page.locator('main blockquote, main .gurbani-quote').first();
    await expect(quote).toBeVisible();
    const qStyles = await quote.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return {
        bg: cs.backgroundColor,
        borderTopWidth: cs.borderTopWidth,
        borderLeftWidth: cs.borderLeftWidth,
        boxShadow: cs.boxShadow,
        textAlign: cs.textAlign,
        fontWeight: parseInt(cs.fontWeight, 10) || 400,
      };
    });
    expect(qStyles.bg === 'rgba(0, 0, 0, 0)' || qStyles.bg === 'transparent').toBe(true);
    expect(qStyles.borderTopWidth).toBe('0px');
    expect(qStyles.borderLeftWidth).toBe('0px');
    expect(qStyles.boxShadow).toBe('none');
    expect(qStyles.textAlign).toBe('center');
    expect(qStyles.fontWeight).toBeGreaterThanOrEqual(600);

    const paRef = page.locator('main blockquote cite, main .gurbani-quote .panna-ref, main .panna-ref').first();
    await expect(paRef).toBeVisible();
    expect((await paRef.textContent()) ?? '').toContain('ਅੰਗ');
    const refBox = await paRef.boundingBox();
    const quoteBox = await quote.boundingBox();
    if (refBox && quoteBox) {
      expect(refBox.width).toBeLessThan(quoteBox.width * 0.9);
    }

    // Hindi chapter uses अंग
    await page.goto('/hi/books/gdms/ch01');
    const hiRef = page.locator('main blockquote cite, main .gurbani-quote .panna-ref, main .panna-ref').first();
    await expect(hiRef).toBeVisible();
    expect((await hiRef.textContent()) ?? '').toContain('अंग');
  });

  test('Kirtan author -> category -> track flow, merged Sifat Te Ardas (138), audio notes & filter work', async ({
    page,
  }) => {
    for (const kirtanPath of ['/pa/kirtan', '/hi/kirtan']) {
      await page.goto(kirtanPath);
      await expect(page.getByTestId('kirtan-intro')).toBeVisible();
      const audioNote = page.getByTestId('kirtan-audio-note');
      await expect(audioNote).toBeVisible();
      await expect(audioNote.locator('a[href*="youtube"]')).toBeVisible();

      // Exactly 7 curated categories, zero Additional Recordings / more-recordings
      await expect(page.getByTestId('kirtan-category')).toHaveCount(7);
      const kirtanText = (await page.locator('main').textContent()) ?? '';
      expect(kirtanText).not.toContain('Additional Recordings');
      expect(kirtanText).not.toContain('ਹੋਰ ਕੀਰਤਨ ਰਿਕਾਰਡਿੰਗਾਂ');
      expect(kirtanText).not.toContain('अन्य कीर्तन रिकॉर्डिंग');
      await expect(page.locator('a[href*="more-recordings"]')).toHaveCount(0);
    }

    const moreResp = await page.request.get('/pa/kirtan/more-recordings');
    expect(moreResp.status()).toBe(404);

    await page.goto('/pa/kirtan');
    await expect(page.getByTestId('kirtan-author').first()).toBeVisible();

    // Merged Sifat Te Ardas (138 tracks, no A to M / N to W split)
    const kirtanMainText = (await page.locator('main').textContent()) ?? '';
    expect(kirtanMainText).not.toContain('A to M');
    expect(kirtanMainText).not.toContain('N to W');
    const mergedSifat = page.locator('a[href*="/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji"]').first();
    await expect(mergedSifat).toBeVisible();
    expect((await mergedSifat.textContent()) ?? '').toContain('138');

    const firstCategory = page.getByTestId('kirtan-category').first();
    await expect(firstCategory).toBeVisible();
    await firstCategory.click();

    await page.waitForURL(/\/pa\/kirtan\/[^/]+/);
    await page.waitForLoadState('networkidle');

    // Navigate directly to merged Sifat Te Ardas (138) to verify upgraded Kirtan filter toolbar
    await page.goto('/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const toolbar = page.getByTestId('kirtan-toolbar');
    await expect(toolbar).toBeVisible();
    const filter = page.getByTestId('kirtan-filter');
    await expect(filter).toBeVisible();
    const clearBtn = page.getByTestId('kirtan-filter-clear');
    const emptyState = page.getByTestId('kirtan-filter-empty');
    await expect(clearBtn).toBeHidden();
    await expect(emptyState).toBeHidden();
    await expect(toolbar).toContainText(/138\s+recordings/i);

    const rows = page.getByTestId('track-row');
    const totalCount = await rows.count();
    expect(totalCount).toBe(138);
    const initialDisplayed = await rows.evaluateAll(
      (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
    );
    expect(initialDisplayed).toBe(138);

    // Multi-word query: "Ab Ki Baar"
    await filter.fill('Ab Ki Baar');
    await expect(clearBtn).toBeVisible();
    await expect
      .poll(async () =>
        rows.evaluateAll(
          (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
        ),
      )
      .toBeLessThan(totalCount);

    const matchingRow = rows.filter({ hasText: /Ab Ki Baar Baksh Bande Ko/i }).first();
    const nonMatchingRow = rows.filter({ hasText: /Aakhan Wala Kya Vechara/i }).first();
    await expect(matchingRow).toBeVisible();
    await expect(nonMatchingRow).toBeHidden();
    expect(
      await nonMatchingRow.evaluate((el) => window.getComputedStyle(el).display),
    ).toBe('none');

    const visibleAfterQuery = await rows.evaluateAll(
      (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
    );
    await expect(toolbar).toContainText(new RegExp(`Showing\\s+${visibleAfterQuery}\\s+of\\s+138`, 'i'));

    // Clear button restores all 138 rows visually
    await clearBtn.click();
    await expect(clearBtn).toBeHidden();
    await expect
      .poll(async () =>
        rows.evaluateAll(
          (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
        ),
      )
      .toBe(138);

    // Unmatched query hides ALL rows visually (computed display === 'none') and shows empty state
    await filter.fill('zzzznomatch9999');
    await expect
      .poll(async () =>
        rows.evaluateAll(
          (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
        ),
      )
      .toBe(0);
    await expect(emptyState).toBeVisible();

    // Empty-state clear button restores all rows visually
    await page.getByTestId('kirtan-filter-empty-clear').click();
    await expect(emptyState).toBeHidden();
    await expect
      .poll(async () =>
        rows.evaluateAll(
          (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
        ),
      )
      .toBe(138);
  });

  test('YouTube links on track rows and click-to-load facade on track detail page work', async ({
    page,
  }) => {
    await page.goto('/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji');

    // Track with youtubeId shows internal track-youtube-link (?video=1#video, same tab)
    const withYtRow = page
      .getByTestId('track-row')
      .filter({ hasText: /Ab Ki Baar Baksh Bande Ko/i })
      .first();
    await expect(withYtRow).toBeVisible();
    const ytLink = withYtRow.getByTestId('track-youtube-link').first();
    await expect(ytLink).toBeVisible();
    expect(await ytLink.getAttribute('href')).toMatch(/^\/pa\/kirtan\/track\/.+\?video=1#video$/);
    expect(await ytLink.getAttribute('target')).toBeNull();

    // Track without youtubeId does not show track-youtube-link
    const withoutYtRow = page
      .getByTestId('track-row')
      .filter({ hasText: /Aakhan Wala Kya Vechara/i })
      .first();
    await expect(withoutYtRow).toBeVisible();
    await expect(withoutYtRow.getByTestId('track-youtube-link')).toHaveCount(0);

    // SA17-1314 Roman typo fixed: "Daya Karo Basaho Man Aaye" present, "Daya Karol" absent
    const sifatText = (await page.locator('main').textContent()) ?? '';
    expect(sifatText).toContain('Daya Karo Basaho Man Aaye');
    expect(sifatText).not.toContain('Daya Karol');

    // Clicking list track-youtube-link navigates to Track Detail and auto-mounts YouTube iframe
    await ytLink.click();
    await expect(page).toHaveURL(/\/pa\/kirtan\/track\/.+\?video=1#video$/);
    const autoIframe = page.getByTestId('track-youtube-embed').locator('iframe');
    await expect(autoIframe).toBeVisible();
    const autoSrc = (await autoIframe.getAttribute('src')) ?? '';
    expect(autoSrc).toContain('youtube-nocookie.com/embed/');
    expect(autoSrc).toContain('autoplay=1');
    expect(autoSrc).toContain('enablejsapi=1');
    expect(autoSrc).toContain('cc_load_policy=0');
    expect(autoSrc).toContain('iv_load_policy=3');

    // Track Detail page still keeps external "Watch on YouTube" link
    const detailYtLink = page.getByTestId('track-youtube-link').first();
    await expect(detailYtLink).toBeVisible();
    expect(await detailYtLink.getAttribute('href')).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);

    // Track detail page loaded WITHOUT ?video=1 shows click-to-load facade and mounts with same params
    await page.goto('/pa/kirtan/track/2c55c416-f89e-4f73-9d40-3d862ca76df1');
    const facade = page.getByTestId('track-youtube-embed');
    await expect(facade).toBeVisible();
    await expect(facade.locator('iframe')).toHaveCount(0);

    await facade.locator('button').first().click();
    const iframe = facade.locator('iframe');
    await expect(iframe).toBeVisible();
    const clickedSrc = (await iframe.getAttribute('src')) ?? '';
    expect(clickedSrc).toContain('youtube-nocookie.com/embed/');
    expect(clickedSrc).toContain('enablejsapi=1');
    expect(clickedSrc).toContain('cc_load_policy=0');
    expect(clickedSrc).toContain('iv_load_policy=3');

    // Wave 23: Track Detail removes redundant .track-description while keeping .track-video__caption
    await page.goto('/pa/kirtan/track/cf76a3d6-8934-47df-ae78-3c2fdecc84f3');
    await expect(page.locator('.track-description')).toHaveCount(0);
    await expect(page.locator('.track-video__caption')).toBeVisible();
  });

  test('Wave 8: Home section order, equal stacked author cards, and author-anchored Books links', async ({
    page,
  }) => {
    for (const langPath of ['/pa/', '/hi/']) {
      const langPrefix = langPath.startsWith('/hi') ? '/hi' : '/pa';
      await page.goto(langPath);
      const mainText = (await page.locator('main').textContent()) ?? '';
      await expect(page.locator('.author-tribute__role')).toHaveCount(0);
      expect(mainText).not.toContain('In Remembrance');
      expect(mainText).not.toContain('ਪ੍ਰੇਰਣਾ ਸਰੋਤ');
      expect(mainText).not.toContain('प्रेरणा स्रोत');
      expect(mainText).not.toContain('Primary Author');
      expect(mainText).not.toContain('Associate & Contributor');
      expect(mainText).not.toContain('ਮੁੱਖ ਲੇਖਕ');
      expect(mainText).not.toContain('ਸਹਿਯੋਗੀ ਅਤੇ ਯੋਗਦਾਨੀ');
      expect(mainText).not.toContain('मुख्य लेखक');
      expect(mainText).not.toContain('सहयोगी एवं योगदानकर्ता');

      const introBox = await page.getByTestId('home-intro').boundingBox();
      const authorsBox = await page.getByTestId('home-authors').boundingBox();
      const tocBox = await page.getByTestId('chapter-toc').boundingBox();

      expect(introBox).not.toBeNull();
      expect(authorsBox).not.toBeNull();
      expect(tocBox).not.toBeNull();
      expect(introBox!.y).toBeLessThan(authorsBox!.y);
      expect(authorsBox!.y).toBeLessThan(tocBox!.y);

      const authorCards = page.getByTestId('author-card');
      await expect(authorCards).toHaveCount(2);
      await expect(authorCards.nth(0)).toHaveAttribute('data-author-slug', 'dr-kartar-singh-ji');
      await expect(authorCards.nth(1)).toHaveAttribute('data-author-slug', 's-baljeet-singh-ji');

      await expect(
        authorCards.nth(0).locator(`a[href="${langPrefix}/books#dr-kartar-singh-ji"]`),
      ).toBeVisible();
      await expect(
        authorCards.nth(1).locator(`a[href="${langPrefix}/books#s-baljeet-singh-ji"]`),
      ).toBeVisible();
    }

    await page.goto('/pa/');
    const card1 = page.getByTestId('author-card').nth(0);
    const card2 = page.getByTestId('author-card').nth(1);
    const card1Box = await card1.boundingBox();
    const card2Box = await card2.boundingBox();
    expect(card1Box).not.toBeNull();
    expect(card2Box).not.toBeNull();
    expect(card1Box!.y + card1Box!.height).toBeLessThanOrEqual(card2Box!.y + 4);

    const img1Box = await card1.locator('img').boundingBox();
    const img2Box = await card2.locator('img').boundingBox();
    expect(img1Box).not.toBeNull();
    expect(img2Box).not.toBeNull();
    expect(Math.abs(img1Box!.width - img2Box!.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(img1Box!.height - img2Box!.height)).toBeLessThanOrEqual(2);
  });

  test('Wave 8: Author-grouped Books page with flagship GDMS showcase and per-author PDFs', async ({
    page,
  }) => {
    for (const lang of ['pa', 'hi'] as const) {
      await page.goto(`/${lang}/books`);

      const authorSections = page.getByTestId('books-author');
      await expect(authorSections).toHaveCount(2);
      await expect(authorSections.nth(0)).toHaveAttribute('data-author-slug', 'dr-kartar-singh-ji');
      await expect(authorSections.nth(1)).toHaveAttribute('data-author-slug', 's-baljeet-singh-ji');

      const dksSection = authorSections.nth(0);
      const featured = dksSection.getByTestId('books-featured-gdms');
      await expect(featured).toBeVisible();

      const readOnlineBtn = featured.getByTestId('gdms-read-online-btn');
      await expect(readOnlineBtn).toBeVisible();
      expect(await readOnlineBtn.getAttribute('href')).toBe(`/${lang}/books/intro`);

      const hasRemoteMedia =
        Boolean(
          process.env.BASE_URL &&
            !process.env.BASE_URL.includes('localhost') &&
            !process.env.BASE_URL.includes('127.0.0.1'),
        ) || Boolean(process.env.PUBLIC_MEDIA_BASE_URL);
      if (hasRemoteMedia) {
        await expect(featured.getByTestId('gdms-pdf-pa')).toBeVisible();
        await expect(featured.getByTestId('gdms-pdf-hi')).toBeVisible();
      } else {
        const paVisible = await featured.getByTestId('gdms-pdf-pa').isVisible().catch(() => false);
        const hiVisible = await featured.getByTestId('gdms-pdf-hi').isVisible().catch(() => false);
        const badgeVisible = await featured
          .locator('.book-featured__pdfs .badge')
          .first()
          .isVisible()
          .catch(() => false);
        expect((paVisible && hiVisible) || badgeVisible).toBe(true);
      }

      const compactToc = featured.getByTestId('chapter-toc');
      await expect(compactToc).toBeVisible();
      expect(await compactToc.locator('a').count()).toBe(19);

      // Remaining 2 PDF book cards by Dr. Kartar Singh Ji
      await expect(dksSection.locator('.book-card')).toHaveCount(2);

      // All 5 S. Baljeet Singh Ji PDF book cards (no GDMS chapters inside)
      const bsjSection = authorSections.nth(1);
      await expect(bsjSection.locator('.book-card')).toHaveCount(5);
      await expect(bsjSection.getByTestId('chapter-toc')).toHaveCount(0);
    }
  });

  test('Wave 7: Numbered Gurmat Vichar lectures sort, filter, and render on detail pages', async ({
    page,
  }) => {
    // Dr. Kartar Singh Ji: 38 numbered lectures in exact book order
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    const nums = await page.getByTestId('track-lecture-num').allTextContents();
    const trimmedNums = nums.map((n) => n.trim());
    expect(trimmedNums.length).toBe(38);

    const expectedSubsequence = [
      '01',
      '02A',
      '02B',
      '02C',
      '05C',
      '05Ci',
      '05Cii',
      '07Ai',
      '07Aii',
      '07Aiii',
      '07Bi',
      '07Bv',
      '09A',
      '09B',
      '10',
      '10A',
      '14A',
      '14B',
      '17',
      '21',
    ];
    let lastIdx = -1;
    for (const code of expectedSubsequence) {
      const idx = trimmedNums.indexOf(code, lastIdx + 1);
      expect(idx, `Expected lecture ${code} in order after index ${lastIdx}`).toBeGreaterThan(
        lastIdx,
      );
      lastIdx = idx;
    }

    // Filter by 07Aiii and open detail page
    const filter = page.getByTestId('kirtan-filter');
    await filter.fill('07Aiii');
    const rows = page.getByTestId('track-row');
    await expect
      .poll(async () =>
        rows.evaluateAll((els) =>
          els.filter(
            (el) => window.getComputedStyle(el).display !== 'none' && !el.hasAttribute('hidden'),
          ).length,
        ),
      )
      .toBe(1);

    const visibleRow = rows.filter({ hasText: '07Aiii' }).first();
    await visibleRow.locator('.track-row__summary').first().click();
    await expect(visibleRow.getByTestId('track-row-details')).toBeVisible();
    await visibleRow.getByTestId('track-open-page-link').click();
    await page.waitForURL(/\/pa\/kirtan\/track\//);
    await expect(page.locator('h1').getByTestId('track-lecture-num')).toContainText('07Aiii');

    // S. Baljeet Singh Ji: 17 numbered lectures 01..17
    await page.goto('/pa/kirtan/gurmat-vichar-s-baljeet-singh-ji');
    const bsjNums = (await page.getByTestId('track-lecture-num').allTextContents()).map((n) =>
      n.trim(),
    );
    expect(bsjNums).toEqual(
      Array.from({ length: 17 }, (_, i) => String(i + 1).padStart(2, '0')),
    );

    // Non-lecture category has 0 lecture-number badges
    await page.goto('/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji');
    await expect(page.getByTestId('track-lecture-num')).toHaveCount(0);
  });

  test('Wave 9: Kirtan row alignment, red YouTube logo, expandable drawer, and zero-Firebase anonymous checks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const withYtRow = page
      .getByTestId('track-row')
      .filter({ hasText: /Ab Ki Baar Baksh Bande Ko/i })
      .first();
    const withoutYtRow = page
      .getByTestId('track-row')
      .filter({ hasText: /Aakhan Wala Kya Vechara/i })
      .first();

    await expect(withYtRow).toBeVisible();
    await expect(withoutYtRow).toBeVisible();

    // Wave 23: collapsed rows have no download button, and bookmark star sits on the LEFT
    await expect(withYtRow.getByTestId('track-download-btn')).toHaveCount(0);
    await expect(withoutYtRow.getByTestId('track-download-btn')).toHaveCount(0);

    const summaryBookmark = withYtRow.locator('.track-row__summary').getByTestId('bookmark-btn');
    await expect(summaryBookmark).toBeVisible();
    const bmBox = await summaryBookmark.boundingBox();
    const mainBox = await withYtRow.locator('.track-row__main').first().boundingBox();
    expect(bmBox).not.toBeNull();
    expect(mainBox).not.toBeNull();
    expect(bmBox!.x).toBeLessThan(mainBox!.x);

    const details = withYtRow.getByTestId('track-row-details');
    await summaryBookmark.click();
    await expect(summaryBookmark).toHaveAttribute('aria-pressed', 'true');
    await expect(summaryBookmark).toHaveClass(/is-bookmarked/);
    await expect(details).toBeHidden();
    await summaryBookmark.click();
    await expect(summaryBookmark).toHaveAttribute('aria-pressed', 'false');
    await expect(summaryBookmark).not.toHaveClass(/is-bookmarked/);

    const ytBtn = withYtRow.getByTestId('track-youtube-link').first();
    const playBtn = withYtRow.getByTestId('track-play-btn').first();
    const durEl = withYtRow.getByTestId('track-duration').first();

    const ytBox = await ytBtn.boundingBox();
    const playBox = await playBtn.boundingBox();
    const durBox = await durEl.boundingBox();

    expect(ytBox).not.toBeNull();
    expect(playBox).not.toBeNull();
    expect(durBox).not.toBeNull();
    expect(ytBox!.x).toBeLessThan(playBox!.x);
    expect(playBox!.x).toBeLessThan(durBox!.x);

    // Red YouTube logo (#FF0000)
    const ytHtml = await ytBtn.innerHTML();
    expect(ytHtml.toUpperCase()).toContain('#FF0000');

    // Cross-row alignment (row with YouTube vs row without YouTube)
    const playBox2 = await withoutYtRow.getByTestId('track-play-btn').first().boundingBox();
    const durBox2 = await withoutYtRow.getByTestId('track-duration').first().boundingBox();
    expect(playBox2).not.toBeNull();
    expect(durBox2).not.toBeNull();

    expect(Math.abs(durBox!.x + durBox!.width - (durBox2!.x + durBox2!.width))).toBeLessThanOrEqual(2);
    expect(Math.abs(playBox!.x - playBox2!.x)).toBeLessThanOrEqual(2);

    // Retired Queue / Playlist / Play All controls must be absent
    await expect(page.getByTestId('kirtan-play-all')).toHaveCount(0);
    await expect(page.getByTestId('track-queue-btn')).toHaveCount(0);
    await expect(page.getByTestId('track-playlist-btn')).toHaveCount(0);
    await expect(page.getByTestId('player-queue-toggle')).toHaveCount(0);

    // Expandable drawer toggle (Wave 23: Play, Read Along, quiet Download + Track page, 0 bookmark-btn in details)
    await expect(details).toBeHidden();
    await withYtRow.locator('.track-row__summary').first().click();
    await expect(details).toBeVisible();
    const expandedPlayBtn = withYtRow.getByTestId('track-expanded-play-btn');
    await expect(expandedPlayBtn).toContainText(/Play/i);
    expect(await expandedPlayBtn.textContent()).not.toMatch(/Play Now/i);
    const expandedYtLink = withYtRow.getByTestId('track-expanded-youtube-link');
    await expect(expandedYtLink).toContainText(/Read Along/i);
    expect(await expandedYtLink.textContent()).not.toMatch(/Watch on YouTube/i);
    await expect(details.getByTestId('bookmark-btn')).toHaveCount(0);
    await expect(withYtRow.getByTestId('track-expanded-download-btn')).toBeVisible();
    await expect(withYtRow.getByTestId('track-open-page-link')).toBeVisible();

    // Collapse drawer
    await withYtRow.locator('.track-row__summary').first().click();
    await expect(details).toBeHidden();

    // Clicking Play starts playback without expanding drawer
    await playBtn.click();
    await expect(details).toBeHidden();
    await expect(page.getByTestId('mini-player')).toBeVisible();

    // Anonymous visitor on Gurmat Vichar: signed-in columns hidden + zero Firebase SDK scripts
    const firebaseReqs: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/firebase|identitytoolkit|securetoken|firestore|auth\.[a-z0-9_-]+\.js/i.test(url)) {
        firebaseReqs.push(url);
      }
    });
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('track-last-listened').first()).toBeHidden();
    await expect(page.getByTestId('track-note-line').first()).toBeHidden();
    await expect(page.locator('.track-list-header__annotation')).toHaveCount(0);
    await expect(page.locator('.track-row__annotation')).toHaveCount(0);
    await expect(page.getByTestId('track-user-panel').first()).toBeHidden();
    expect(firebaseReqs).toEqual([]);
  });

  test('Wave 12b: 5-wide 35-key Painti Akhari keypad docks side-by-side on desktop and runs always-on Both fuzzy search', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/satgur-bachan-kamavane-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const toggle = page.getByTestId('gurmukhi-kb-toggle');
    const panel = page.getByTestId('gurmukhi-kb-panel');
    const grid = page.getByTestId('gurmukhi-kb-grid');
    const browseBody = page.getByTestId('kirtan-browse-body');
    const filter = page.getByTestId('kirtan-filter');
    const rows = page.getByTestId('track-row');
    const totalRows = await rows.count();
    expect(totalRows).toBeGreaterThan(10);

    const visibleRowCount = () =>
      rows.evaluateAll(
        (els) => els.filter((el) => window.getComputedStyle(el).display !== 'none').length,
      );

    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await expect(browseBody).not.toHaveClass(/is-kb-open/);

    // Open 5-wide 35-key Painti Akhari keypad (mode selector removed)
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(browseBody).toHaveClass(/is-kb-open/);
    await expect(grid.locator('button')).toHaveCount(35);
    await expect(page.getByTestId('gurmukhi-mode-group')).toHaveCount(0);
    await expect(page.locator('[data-testid^="gurmukhi-mode-"]')).toHaveCount(0);
    await expect(page.locator('[data-testid^="gurmukhi-key-matra-"]')).toHaveCount(0);
    await expect(page.locator('[data-testid^="gurmukhi-key-vowel-"]')).toHaveCount(0);
    await expect(page.locator('[data-testid^="gurmukhi-key-mod-"]')).toHaveCount(0);
    await expect(page.getByTestId('gurmukhi-key-shasha')).toHaveCount(0);

    const colCount = await grid.evaluate(
      (el) => window.getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(colCount).toBe(5);

    // 1. First-Letter match: ਅਮਲਬ -> ਅੰਤਰਿ ਮੈਲੁ ਲੋਭ ਬਹੁ ਝੂਠੇ (docked beside keypad on desktop)
    await page.getByTestId('gurmukhi-key-aira').click();
    await page.getByTestId('gurmukhi-key-mamma').click();
    await page.getByTestId('gurmukhi-key-lalla').click();
    await page.getByTestId('gurmukhi-key-babba').click();
    await expect(filter).toHaveValue('ਅਮਲਬ');
    await expect(filter).toHaveAttribute('inputmode', 'none');
    await expect(filter).not.toBeFocused();

    const targetRow = rows.filter({ hasText: /ਅੰਤਰਿ ਮੈਲੁ ਲੋਭ ਬਹੁ ਝੂਠੇ/ }).first();
    await expect(targetRow).toBeVisible();
    expect(await visibleRowCount()).toBeLessThan(totalRows);

    const kbBox = await panel.boundingBox();
    const rowBox = await targetRow.boundingBox();
    expect(kbBox).not.toBeNull();
    expect(rowBox).not.toBeNull();
    expect(rowBox!.x).toBeGreaterThanOrEqual(kbBox!.x + kbBox!.width - 2);
    expect(rowBox!.y).toBeLessThan(kbBox!.y + kbBox!.height);

    // 2. Consonant-Only continuous match: ਅਤਰਮਲ -> ਅੰਤਰਿ ਮੈਲੁ ਲੋਭ ਬਹੁ ਝੂਠੇ
    await page.getByTestId('gurmukhi-kb-clear').click();
    await page.getByTestId('gurmukhi-key-aira').click();
    await page.getByTestId('gurmukhi-key-tatta').click();
    await page.getByTestId('gurmukhi-key-rara').click();
    await page.getByTestId('gurmukhi-key-mamma').click();
    await page.getByTestId('gurmukhi-key-lalla').click();
    await expect(filter).toHaveValue('ਅਤਰਮਲ');
    await expect(targetRow).toBeVisible();

    // 3. Consonant-Only spaced match: ਅਤਰ ਮਲ + Backspace + Clear + Close
    await page.getByTestId('gurmukhi-kb-clear').click();
    await page.getByTestId('gurmukhi-key-aira').click();
    await page.getByTestId('gurmukhi-key-tatta').click();
    await page.getByTestId('gurmukhi-key-rara').click();
    await page.getByTestId('gurmukhi-kb-space').click();
    await page.getByTestId('gurmukhi-key-mamma').click();
    await page.getByTestId('gurmukhi-key-lalla').click();
    await expect(filter).toHaveValue('ਅਤਰ ਮਲ');
    await expect(targetRow).toBeVisible();

    await page.getByTestId('gurmukhi-kb-backspace').click();
    await expect(filter).toHaveValue('ਅਤਰ ਮ');
    // Device OS keyboard stays suppressed while on-screen keypad is expanded
    await expect(filter).toHaveAttribute('inputmode', 'none');
    await expect(filter).not.toBeFocused();

    await page.getByTestId('gurmukhi-kb-clear').click();
    await expect(filter).toHaveValue('');
    await expect(filter).not.toBeFocused();
    await expect.poll(visibleRowCount).toBe(totalRows);

    await page.getByTestId('gurmukhi-kb-close').click();
    await expect(panel).toBeHidden();
    await expect(browseBody).not.toHaveClass(/is-kb-open/);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(filter).toHaveAttribute('inputmode', 'search');

    // English first-letter search: AMLB -> Antar Mail Lobh Baho Jhoothe
    await filter.fill('AMLB');
    await expect(targetRow).toBeVisible();
    await expect.poll(visibleRowCount).toBe(1);

    // English first-letter search: NKD -> Nanak Ki Dhar Tu Hai Thakur
    await page.goto('/pa/kirtan/sifat-te-ardas-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    await filter.fill('NKD');
    await expect(rows.filter({ hasText: /Nanak Ki Dhar Tu Hai Thakur/i }).first()).toBeVisible();
    await filter.fill('n k d');
    await expect(rows.filter({ hasText: /Nanak Ki Dhar Tu Hai Thakur/i }).first()).toBeVisible();
    // Focusing input then opening keypad immediately blurs input to minimize device keyboard
    await filter.focus();
    await expect(filter).toBeFocused();
    await page.getByTestId('gurmukhi-kb-toggle').click();
    await expect(filter).not.toBeFocused();
    await expect(filter).toHaveAttribute('inputmode', 'none');

    // Script-switching clears previous script: pressing Gurmukhi key clears "n k d"
    await page.getByTestId('gurmukhi-key-nanna').click();
    await expect(filter).toHaveValue('ਨ');
    await page.getByTestId('gurmukhi-key-kakka').click();
    await expect(filter).toHaveValue('ਨਕ');

    // Typing an English letter clears Gurmukhi and searches cleanly in English
    await page.getByTestId('gurmukhi-kb-close').click();
    await filter.click();
    await page.keyboard.type('nkd');
    await expect(filter).toHaveValue('nkd');
    await expect(rows.filter({ hasText: /Nanak Ki Dhar Tu Hai Thakur/i }).first()).toBeVisible();

    // 4. Pair-Bindi folding on Gurmat Vichar: ਸਬਦ & ਗਸਹਦਨ -> ਗੁਰੂ ਸ਼ਬਦ ਹੈ ਦੇਹ ਨਹੀਂ
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    await page.getByTestId('gurmukhi-kb-toggle').click();
    await page.getByTestId('gurmukhi-key-sassa').click();
    await page.getByTestId('gurmukhi-key-babba').click();
    await page.getByTestId('gurmukhi-key-dadda-dental').click();
    await expect(filter).toHaveValue('ਸਬਦ');
    await expect(rows.filter({ hasText: /ਗੁਰੂ ਸ਼ਬਦ ਹੈ ਦੇਹ ਨਹੀਂ/ }).first()).toBeVisible();

    await page.getByTestId('gurmukhi-kb-clear').click();
    await page.getByTestId('gurmukhi-key-gagga').click();
    await page.getByTestId('gurmukhi-key-sassa').click();
    await page.getByTestId('gurmukhi-key-haha').click();
    await page.getByTestId('gurmukhi-key-dadda-dental').click();
    await page.getByTestId('gurmukhi-key-nanna').click();
    await expect(filter).toHaveValue('ਗਸਹਦਨ');
    await expect(rows.filter({ hasText: /ਗੁਰੂ ਸ਼ਬਦ ਹੈ ਦੇਹ ਨਹੀਂ/ }).first()).toBeVisible();

    // 5. /hi/ Devanagari 38-key keypad + symmetric Hindi fuzzy search
    await page.goto('/hi/kirtan/satgur-bachan-kamavane-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    const hiToggle = page.getByTestId('gurmukhi-kb-toggle');
    await expect(hiToggle).toHaveAttribute('data-kb-script', 'hi');
    await expect(hiToggle).toContainText('क');
    await hiToggle.click();

    const hiPanel = page.getByTestId('gurmukhi-kb-panel');
    const hiGrid = page.getByTestId('gurmukhi-kb-grid');
    await expect(hiPanel).toBeVisible();
    await expect(hiPanel).toHaveAttribute('data-kb-script', 'hi');
    await expect(hiGrid.locator('button')).toHaveCount(38);
    await expect(page.locator('[data-testid^="hindi-key-"]')).toHaveCount(38);
    await expect(page.locator('[data-testid^="gurmukhi-key-"]')).toHaveCount(0);
    const hiCols = await hiGrid.evaluate(
      (el) => window.getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(hiCols).toBe(5);

    const hiTargetRow = rows.filter({ hasText: /अंतरि मैलु लोभ बहु झूठे/ }).first();
    // First-Letter Hindi: अमलब
    await page.getByTestId('hindi-key-a').click();
    await page.getByTestId('hindi-key-ma').click();
    await page.getByTestId('hindi-key-la').click();
    await page.getByTestId('hindi-key-ba').click();
    await expect(filter).toHaveValue('अमलब');
    await expect(hiTargetRow).toBeVisible();
    await expect.poll(visibleRowCount).toBe(1);

    // Consonant-Only continuous Hindi: अतरमल
    await page.getByTestId('gurmukhi-kb-clear').click();
    await page.getByTestId('hindi-key-a').click();
    await page.getByTestId('hindi-key-ta').click();
    await page.getByTestId('hindi-key-ra').click();
    await page.getByTestId('hindi-key-ma').click();
    await page.getByTestId('hindi-key-la').click();
    await expect(filter).toHaveValue('अतरमल');
    await expect(hiTargetRow).toBeVisible();

    // Consonant-Only spaced Hindi: अतर मल
    await page.getByTestId('gurmukhi-kb-clear').click();
    await page.getByTestId('hindi-key-a').click();
    await page.getByTestId('hindi-key-ta').click();
    await page.getByTestId('hindi-key-ra').click();
    await page.getByTestId('gurmukhi-kb-space').click();
    await page.getByTestId('hindi-key-ma').click();
    await page.getByTestId('hindi-key-la').click();
    await expect(filter).toHaveValue('अतर मल');
    await expect(hiTargetRow).toBeVisible();

    // /hi/kirtan/gurmat-vichar-dr-kartar-singh-ji: शबद -> गुरू शबद है देह नहीं
    await page.goto('/hi/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');
    await page.getByTestId('gurmukhi-kb-toggle').click();
    await page.getByTestId('hindi-key-sha').click();
    await page.getByTestId('hindi-key-ba').click();
    await page.getByTestId('hindi-key-da').click();
    await expect(filter).toHaveValue('शबद');
    await expect(rows.filter({ hasText: /गुरू शबद है देह नहीं/ }).first()).toBeVisible();

    // Hindi <-> English script-switching clears previous script
    await page.getByTestId('gurmukhi-kb-close').click();
    await filter.click();
    await page.keyboard.type('naam');
    await expect(filter).toHaveValue('naam');
    await page.getByTestId('gurmukhi-kb-toggle').click();
    await page.getByTestId('hindi-key-sha').click();
    await expect(filter).toHaveValue('श');
  });

  test('Wave 14: Kirtan list title prominence flips cleanly between Simple (English-first) and Strict (native-first)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/satgur-bachan-kamavane-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('html')).toHaveAttribute('data-ui', 'simple');

    const bilingualMain = page.locator('.track-row__main--bilingual').first();
    await expect(bilingualMain).toBeVisible();
    const romanEl = bilingualMain.locator('.track-row__roman');
    const nativeEl = bilingualMain.locator('.track-row__title');

    const romanBox = await romanEl.boundingBox();
    const nativeBox = await nativeEl.boundingBox();
    expect(romanBox).not.toBeNull();
    expect(nativeBox).not.toBeNull();
    expect(romanBox!.y).toBeLessThan(nativeBox!.y);

    const simpleMetrics = await bilingualMain.evaluate((el) => {
      const r = el.querySelector('.track-row__roman')!;
      const n = el.querySelector('.track-row__title')!;
      const rs = window.getComputedStyle(r);
      const ns = window.getComputedStyle(n);
      return {
        romanSize: parseFloat(rs.fontSize),
        nativeSize: parseFloat(ns.fontSize),
        romanWeight: Number(rs.fontWeight),
        nativeWeight: Number(ns.fontWeight),
      };
    });
    expect(simpleMetrics.romanSize).toBeGreaterThan(simpleMetrics.nativeSize);
    expect(simpleMetrics.romanWeight).toBeGreaterThan(simpleMetrics.nativeWeight);

    // Switch to Strict mode
    await openSettingsPopover(page);
    await page.getByTestId('ui-mode-strict').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'strict');

    const strictMetrics = await bilingualMain.evaluate((el) => {
      const r = el.querySelector('.track-row__roman')!;
      const n = el.querySelector('.track-row__title')!;
      const rs = window.getComputedStyle(r);
      const ns = window.getComputedStyle(n);
      return {
        romanDisplay: rs.display,
        nativeSize: parseFloat(ns.fontSize),
        nativeWeight: Number(ns.fontWeight),
      };
    });
    expect(strictMetrics.romanDisplay).toBe('none');
    expect(strictMetrics.nativeWeight).toBeGreaterThanOrEqual(600);
    expect(strictMetrics.nativeSize).toBeGreaterThan(simpleMetrics.nativeSize);

    // Switch back to Simple mode
    await page.getByTestId('ui-mode-simple').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'simple');
  });

  test('Wave 16: minimal copyright footer without redundant links', async ({ page }) => {
    await page.goto('/pa/');
    const footerNote = page.getByTestId('site-footer-note');
    await expect(footerNote).toBeVisible();
    const simpleFooterText = (await footerNote.innerText()).trim();
    expect(simpleFooterText).toContain('©');
    expect(simpleFooterText).toContain('Gurmat Sidhant');
    expect(simpleFooterText).not.toContain('uninterrupted Kirtan');

    await expect(
      page.locator(
        '.site-footer a:not([data-testid="footer-legacy-link"]):not([data-testid="footer-privacy-link"]):not([data-testid="footer-feedback-link"])',
      ),
    ).toHaveCount(0);
    await expect(page.locator('.site-footer__links')).toHaveCount(0);

    await openSettingsPopover(page);
    await page.getByTestId('ui-mode-strict').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'strict');
    const strictFooterText = (await footerNote.innerText()).trim();
    expect(strictFooterText).toContain('ਗੁਰਮਤਿ ਸਿਧਾਂਤ');

    await page.getByTestId('ui-mode-simple').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'simple');
  });

  test('Wave 17: Kirtan rows auto-close as single-open accordion and download buttons show live spinner, toast & completion state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const rows = page.getByTestId('track-row');
    const row0 = rows.nth(0);
    const row1 = rows.nth(1);
    const summary0 = row0.locator('.track-row__summary').first();
    const summary1 = row1.locator('.track-row__summary').first();

    // 1. Single-Open Kirtan Accordion
    await summary0.click();
    await expect(row0).toHaveClass(/is-expanded/);
    await expect(summary0).toHaveAttribute('aria-expanded', 'true');
    await expect(row0.getByTestId('track-row-details')).toBeVisible();
    await expect(page.locator('.track-row.is-expanded')).toHaveCount(1);

    await summary1.click();
    await expect(row1).toHaveClass(/is-expanded/);
    await expect(summary1).toHaveAttribute('aria-expanded', 'true');
    await expect(row1.getByTestId('track-row-details')).toBeVisible();
    await expect(row0).not.toHaveClass(/is-expanded/);
    await expect(summary0).toHaveAttribute('aria-expanded', 'false');
    await expect(row0.getByTestId('track-row-details')).toBeHidden();
    await expect(page.locator('.track-row.is-expanded')).toHaveCount(1);

    await summary1.click();
    await expect(page.locator('.track-row.is-expanded')).toHaveCount(0);

    // 2. Download spinner, toast, and completion state from expanded download button
    await summary0.click();
    await expect(row0.getByTestId('track-row-details')).toBeVisible();

    const expandedDl = row0.getByTestId('track-expanded-download-btn');
    const toast = page.getByTestId('download-toast');

    let releaseDownload!: () => void;
    const heldPromise = new Promise<void>((resolve) => {
      releaseDownload = resolve;
    });

    await page.route(/\.(mp3|wav)(\?|$)/i, async (route) => {
      await heldPromise;
      const isWav = route.request().url().toLowerCase().includes('.wav');
      await route.fulfill({
        status: 200,
        headers: {
          'Content-Type': isWav ? 'audio/wav' : 'audio/mpeg',
          'Content-Length': '2048',
          'Access-Control-Allow-Origin': '*',
        },
        body: Buffer.alloc(2048),
      });
    });

    const downloadPromise = page.waitForEvent('download').catch(() => null);
    await expandedDl.click();

    // Immediately downloading: spinner visible + toast visible
    await expect(expandedDl).toHaveClass(/is-downloading/);
    await expect(expandedDl).toHaveAttribute('aria-busy', 'true');
    await expect(expandedDl.locator('.dl-icon--spinner')).toBeVisible();
    await expect(expandedDl.locator('.dl-icon--idle')).toBeHidden();
    await expect(toast).toBeVisible();
    await expect(toast).toHaveClass(/is-downloading/);

    // Release response -> transitions to is-downloaded and saves as clean `<Title>.mp3`
    releaseDownload();
    const download = await downloadPromise;
    expect(download).not.toBeNull();
    const expectedTitleRoman = (await row0.getAttribute('data-title-roman')) || '';
    const expectedDownloadName = (await expandedDl.getAttribute('data-download-filename')) || '';
    expect(expectedDownloadName).toMatch(/\.mp3$/i);
    expect(expectedDownloadName).toContain(expectedTitleRoman.slice(0, 20));
    expect(expectedDownloadName).not.toMatch(/^(?:SA|KA|BS|LEC|D\d)/);
    expect(download!.suggestedFilename()).toBe(expectedDownloadName);

    await expect(expandedDl).toHaveClass(/is-downloaded/);
    await expect(expandedDl.locator('.dl-icon--done')).toBeVisible();
    expect(await expandedDl.getAttribute('aria-busy')).toBeNull();
    await expect(toast).toHaveClass(/is-downloaded/);
  });

  test('Mobile 390x844 chapter page keeps at least 70% of viewport readable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/pa/books/gdms/ch01');

    const metrics = await page.evaluate(() => {
      const header = document.querySelector('[data-testid="site-header"]');
      const player = document.querySelector('[data-testid="mini-player"]');
      const banner = document.querySelector('[data-testid="consent-banner"]');

      const headerPos = header ? window.getComputedStyle(header).position : 'static';
      const headerH =
        header && (headerPos === 'fixed' || headerPos === 'sticky')
          ? header.getBoundingClientRect().height
          : 0;
      const playerH =
        player && window.getComputedStyle(player).display !== 'none'
          ? player.getBoundingClientRect().height
          : 0;
      const bannerH =
        banner && window.getComputedStyle(banner).display !== 'none'
          ? banner.getBoundingClientRect().height
          : 0;

      const occluded = headerH + playerH + bannerH;
      return {
        viewportHeight: window.innerHeight,
        occluded,
        readableRatio: (window.innerHeight - occluded) / window.innerHeight,
      };
    });

    expect(metrics.readableRatio).toBeGreaterThanOrEqual(0.7);
  });

  test('Wave 19: expanded Kirtan row unified card framing and pill-rounded expansion bar buttons', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const rows = page.getByTestId('track-row');
    const expandedRow = rows.nth(2);
    const siblingRow = rows.nth(1);
    await expandedRow.locator('.track-row__summary').first().click();
    await expect(expandedRow).toHaveClass(/is-expanded/);

    const cardMetrics = await expandedRow.evaluate((el, sib) => {
      const s = getComputedStyle(el);
      const expSummary = el.querySelector('.track-row__summary') as HTMLElement;
      const sibSummary = sib.querySelector('.track-row__summary') as HTMLElement;
      const expTitle = el.querySelector('.track-row__roman') as HTMLElement;
      const sibTitle = sib.querySelector('.track-row__roman') as HTMLElement;

      return {
        borderLeftWidth: parseFloat(s.borderLeftWidth),
        borderTopLeftRadius: parseFloat(s.borderTopLeftRadius),
        boxShadow: s.boxShadow,
        marginTop: parseFloat(s.marginTop),
        expSummaryBg: getComputedStyle(expSummary).backgroundColor,
        sibSummaryBg: getComputedStyle(sibSummary).backgroundColor,
        expTitleColor: getComputedStyle(expTitle).color,
        sibTitleColor: getComputedStyle(sibTitle).color,
      };
    }, await siblingRow.elementHandle() as unknown as HTMLElement);

    expect(cardMetrics.borderLeftWidth).toBeGreaterThanOrEqual(3);
    expect(cardMetrics.borderTopLeftRadius).toBeGreaterThanOrEqual(10);
    expect(cardMetrics.boxShadow).not.toBe('none');
    expect(cardMetrics.marginTop).toBeGreaterThan(0);
    expect(cardMetrics.expSummaryBg).not.toBe(cardMetrics.sibSummaryBg);
    expect(cardMetrics.expTitleColor).not.toBe(cardMetrics.sibTitleColor);

    const checkActionRadii = async () => {
      return expandedRow.locator('.track-row__expanded-actions').evaluate((actions) => {
        const selectors = [
          '[data-testid="track-expanded-play-btn"]',
          '[data-testid="track-expanded-youtube-link"]',
          '[data-testid="track-expanded-download-btn"]',
          '[data-testid="track-open-page-link"]',
        ];
        const results: { selector: string; radius: number }[] = [];
        for (const sel of selectors) {
          const el = actions.querySelector(sel) as HTMLElement | null;
          if (!el) continue;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          results.push({ selector: sel, radius: parseFloat(style.borderTopLeftRadius) });
        }
        return results;
      });
    };

    const defaultRadii = await checkActionRadii();
    expect(defaultRadii.length).toBeGreaterThanOrEqual(3);
    for (const item of defaultRadii) {
      expect(item.radius, `${item.selector} borderTopLeftRadius in default theme`).toBeGreaterThanOrEqual(16);
    }

    // Wave 24: Play and Read Along primary pills share matching width (>= 130px, within 2px)
    const expPlayBox = await expandedRow.getByTestId('track-expanded-play-btn').boundingBox();
    const expReadAlongBox = await expandedRow.getByTestId('track-expanded-youtube-link').boundingBox();
    expect(expPlayBox).not.toBeNull();
    expect(expReadAlongBox).not.toBeNull();
    expect(expPlayBox!.width).toBeGreaterThanOrEqual(130);
    expect(expReadAlongBox!.width).toBeGreaterThanOrEqual(130);
    expect(Math.abs(expPlayBox!.width - expReadAlongBox!.width)).toBeLessThanOrEqual(2);

    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'gothic';
    });

    const gothicCardRadius = await expandedRow.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(gothicCardRadius).toBeGreaterThanOrEqual(10);

    const gothicRadii = await checkActionRadii();
    expect(gothicRadii.length).toBeGreaterThanOrEqual(3);
    for (const item of gothicRadii) {
      expect(item.radius, `${item.selector} borderTopLeftRadius in gothic theme`).toBeGreaterThanOrEqual(16);
    }
  });

  test('Wave 20: expanding, switching, and collapsing Kirtan rows keeps clicked title pinned in place', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const rows = page.getByTestId('track-row');
    const summary2 = rows.nth(2).locator('.track-row__summary').first();

    // Test A (scrollY = 0): expand row 2 and verify summary stays pinned immediately and after 250ms
    const box2Before = await summary2.boundingBox();
    expect(box2Before).not.toBeNull();
    await summary2.click();
    await expect(rows.nth(2)).toHaveClass(/is-expanded/);

    const box2Immediate = await summary2.boundingBox();
    expect(Math.abs(box2Immediate!.y - box2Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box2Immediate!.x - box2Before!.x)).toBeLessThanOrEqual(1.5);

    await page.waitForTimeout(250);
    const box2Settled = await summary2.boundingBox();
    expect(Math.abs(box2Settled!.y - box2Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box2Settled!.x - box2Before!.x)).toBeLessThanOrEqual(1.5);

    // Collapse row 2 before Test B
    await summary2.click();
    await expect(rows.nth(2)).not.toHaveClass(/is-expanded/);

    // Test B (scrolled mid-list): expand Row 4, switch to Row 7, then collapse Row 7
    await page.evaluate(() => window.scrollTo({ top: 380, behavior: 'instant' }));

    const summary4 = rows.nth(4).locator('.track-row__summary').first();
    const box4Before = await summary4.boundingBox();
    await summary4.click();
    await expect(rows.nth(4)).toHaveClass(/is-expanded/);

    const box4Immediate = await summary4.boundingBox();
    expect(Math.abs(box4Immediate!.y - box4Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box4Immediate!.x - box4Before!.x)).toBeLessThanOrEqual(1.5);
    await page.waitForTimeout(250);
    const box4Settled = await summary4.boundingBox();
    expect(Math.abs(box4Settled!.y - box4Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box4Settled!.x - box4Before!.x)).toBeLessThanOrEqual(1.5);

    const summary7 = rows.nth(7).locator('.track-row__summary').first();
    const scrollYBeforeSwitch = await page.evaluate(() => window.scrollY);
    const box7Before = await summary7.boundingBox();
    await summary7.click();
    await expect(rows.nth(7)).toHaveClass(/is-expanded/);
    await expect(rows.nth(4)).not.toHaveClass(/is-expanded/);

    const scrollYAfterSwitch = await page.evaluate(() => window.scrollY);
    expect(Math.abs(scrollYAfterSwitch - scrollYBeforeSwitch)).toBeGreaterThan(20);

    const box7Immediate = await summary7.boundingBox();
    expect(Math.abs(box7Immediate!.y - box7Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box7Immediate!.x - box7Before!.x)).toBeLessThanOrEqual(1.5);
    await page.waitForTimeout(250);
    const box7Settled = await summary7.boundingBox();
    expect(Math.abs(box7Settled!.y - box7Before!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box7Settled!.x - box7Before!.x)).toBeLessThanOrEqual(1.5);

    // Collapse Row 7
    const box7PreCollapse = await summary7.boundingBox();
    await summary7.click();
    await expect(rows.nth(7)).not.toHaveClass(/is-expanded/);
    const box7Collapsed = await summary7.boundingBox();
    expect(Math.abs(box7Collapsed!.y - box7PreCollapse!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(box7Collapsed!.x - box7PreCollapse!.x)).toBeLessThanOrEqual(1.5);
  });
});
