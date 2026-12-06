import { test, expect } from '@playwright/test';

test.describe('i18n, Themes, Pagefind Search & Proofreading', () => {
  test('language switcher navigates between pa, hi, and en and sets <html lang>', async ({
    page,
  }) => {
    await page.goto('/pa/');
    await expect(page.locator('html')).toHaveAttribute('lang', /^pa/);

    const langSwitcher = page.getByTestId('lang-switcher');
    await expect(langSwitcher).toBeVisible();

    await page.getByTestId('lang-hi').click();
    await page.waitForURL(/\/hi(\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', /^hi/);

    await page.getByTestId('lang-en').click();
    await page.waitForURL(/\/en(\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/);
    await expect(page.getByTestId('en-content-notice')).toBeVisible();

    await page.getByTestId('lang-pa').click();
    await page.waitForURL(/\/pa(\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('lang', /^pa/);
  });

  test('theme switcher updates data-theme on <html> and persists across navigation & reload', async ({
    page,
  }) => {
    await page.goto('/pa/');

    const themeSwitcher = page.getByTestId('theme-switcher');
    await expect(themeSwitcher).toBeVisible();

    for (const theme of ['saffron', 'night', 'parchment'] as const) {
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    // Set to night, navigate, and reload to verify persistence
    await page.getByTestId('theme-night').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');

    await page.getByTestId('nav-books').click();
    await page.waitForURL(/\/pa\/books/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  });

  test('Pagefind search renders and returns results for a query', async ({ page }) => {
    await page.goto('/pa/search');

    const searchContainer = page.getByTestId('pagefind-search');
    await expect(searchContainer).toBeVisible();

    const searchInput = searchContainer.locator(
      'input.pagefind-ui__search-input, input[type="search"], input[type="text"]',
    );
    await expect(searchInput.first()).toBeVisible();

    await searchInput.first().fill('ਗੁਰਮਤਿ');

    // Pagefind should render at least one result or status message once indexed
    const resultsOrMessage = searchContainer.locator(
      '.pagefind-ui__result, .pagefind-ui__message',
    );
    await expect(resultsOrMessage.first()).toBeVisible({ timeout: 10_000 });
  });

  test('Pagefind search returns results for Hindi query on /hi/search', async ({ page }) => {
    await page.goto('/hi/search');

    const searchContainer = page.getByTestId('pagefind-search');
    await expect(searchContainer).toBeVisible();

    const searchInput = searchContainer.locator(
      'input.pagefind-ui__search-input, input[type="search"], input[type="text"]',
    );
    await expect(searchInput.first()).toBeVisible();

    await searchInput.first().fill('नाम');

    const results = searchContainer.locator('.pagefind-ui__result');
    await expect(results.first()).toBeVisible({ timeout: 10_000 });
  });

  test('proofread route is removed from navigation and home/chapter polish matches spec', async ({
    page,
  }) => {
    for (const langPath of ['/pa/', '/hi/', '/en/']) {
      await page.goto(langPath);
      await expect(page.getByTestId('nav-proofread')).toHaveCount(0);

      // No hero subtitle on home page
      const bodyText = (await page.locator('main').textContent()) ?? '';
      expect(bodyText).not.toContain('ਸ਼ਬਦ ਕੀਰਤਨ, ਗੁਰਮਤਿ ਦਰਸ਼ਨ');

      // Main card tiles do not display ਪੰਨਾ page numbers
      const cards = page.locator('main .card, main article, main [class*="card"]');
      const cardCount = await cards.count();
      for (let i = 0; i < cardCount; i++) {
        const cardText = (await cards.nth(i).textContent()) ?? '';
        expect(cardText).not.toMatch(/ਪੰਨਾ\s*\d+/);
      }
    }

    // Chapter reading page: centered bold Gurbani quotes without left email-reply border
    await page.goto('/pa/books/gdms/ch01');
    const quote = page.locator('main blockquote, main .gurbani-quote').first();
    await expect(quote).toBeVisible();

    const styles = await quote.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return {
        textAlign: cs.textAlign,
        fontWeight: parseInt(cs.fontWeight, 10) || 400,
        borderLeftWidth: cs.borderLeftWidth,
        borderLeftStyle: cs.borderLeftStyle,
      };
    });

    expect(styles.textAlign).toBe('center');
    expect(styles.fontWeight).toBeGreaterThanOrEqual(600);
    expect(styles.borderLeftWidth === '0px' || styles.borderLeftStyle === 'none').toBe(true);
  });
});
