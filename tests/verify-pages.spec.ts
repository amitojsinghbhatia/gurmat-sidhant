import { test, expect } from '@playwright/test';

test.describe('Temporary /verify Gurbani Side-by-Side Review Pages', () => {
  test('/verify loads with noindex, zero errors, and renders all 251 side-by-side cards', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('ERR_INTERNET_DISCONNECTED')) {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    const resp = await page.goto('/verify');
    expect(resp?.status()).toBe(200);

    // Must be noindex, nofollow and not in main site header nav
    const robotsMeta = page.locator('meta[name="robots"]');
    await expect(robotsMeta).toHaveCount(1);
    expect(((await robotsMeta.getAttribute('content')) || '').toLowerCase()).toContain('noindex');
    await expect(page.getByTestId('site-header').locator('a[href*="/verify"]')).toHaveCount(0);

    await expect(page.getByTestId('verify-page')).toBeVisible();

    const cards = page.getByTestId('verify-card');
    expect(await cards.count()).toBe(251);

    // Verify stable IDs and both side-by-side panes
    const listText = (await page.getByTestId('verify-list').textContent()) ?? '';
    expect(listText).toContain('PA-001');
    expect(listText).toContain('HI-001');

    await expect(cards.first().getByTestId('verify-original')).toBeVisible();
    await expect(cards.first().getByTestId('verify-proposed')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('/verify client-side filters (language, bucket, search) update verify-count and visible cards', async ({
    page,
  }) => {
    await page.goto('/verify');

    const countEl = page.getByTestId('verify-count');
    await expect(countEl).toBeVisible();
    const initialCountText = (await countEl.textContent()) ?? '';
    expect(initialCountText).toContain('251');

    // Filter by Hindi (hi)
    const langFilter = page.getByTestId('verify-filter-lang');
    const hiBtn = langFilter.locator('button, [data-lang="hi"]').filter({ hasText: /Hindi|hi/i }).first();
    if ((await hiBtn.count()) > 0) {
      await hiBtn.click();
    } else if ((await langFilter.evaluate((el) => el.tagName)) === 'SELECT') {
      await langFilter.selectOption('hi');
    }

    const afterHiText = (await countEl.textContent()) ?? '';
    expect(afterHiText).not.toBe(initialCountText);

    // Search for HI-001
    const searchInput = page.getByTestId('verify-search');
    await searchInput.fill('HI-001');
    await expect
      .poll(async () => {
        return page.getByTestId('verify-card').evaluateAll((els) =>
          els.filter(
            (el) => window.getComputedStyle(el).display !== 'none' && !el.hasAttribute('hidden'),
          ).length,
        );
      })
      .toBe(1);

    // Clear search and test bucket filter
    await searchInput.fill('');
    const bucketFilter = page.getByTestId('verify-filter-bucket');
    const bucketBtn = bucketFilter.locator('button').nth(1);
    if ((await bucketBtn.count()) > 0) {
      await bucketBtn.click();
      const visibleAfterBucket = await page.getByTestId('verify-card').evaluateAll((els) =>
        els.filter(
          (el) => window.getComputedStyle(el).display !== 'none' && !el.hasAttribute('hidden'),
        ).length,
      );
      expect(visibleAfterBucket).toBeGreaterThan(0);
      expect(visibleAfterBucket).toBeLessThan(251);
    }
  });

  test('/verify/pa/ch01 and /verify/hi/ch01 render with noindex, diffs, and working View in Chapter link', async ({
    page,
  }) => {
    for (const route of ['/verify/pa/ch01', '/verify/hi/ch01']) {
      const resp = await page.goto(route);
      expect(resp?.status()).toBe(200);

      const robotsMeta = page.locator('meta[name="robots"]');
      await expect(robotsMeta).toHaveCount(1);
      expect(((await robotsMeta.getAttribute('content')) || '').toLowerCase()).toContain('noindex');

      const cards = page.getByTestId('verify-card');
      expect(await cards.count()).toBeGreaterThan(0);

      // Highlighted word-level diffs
      const diffsCount = await page.locator('.diff-del, .diff-ins').count();
      expect(diffsCount).toBeGreaterThan(0);

      // Working "View in Chapter" link
      const lang = route.includes('/hi/') ? 'hi' : 'pa';
      const chapterLink = page.locator(`a[href*="/${lang}/books/gdms/ch01"]`).first();
      await expect(chapterLink).toBeVisible();
    }
  });
});
