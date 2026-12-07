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

  test('Option A: individual approve/reject, custom edit/note, persistence, status filter & bulk approve', async ({
    page,
  }) => {
    await page.goto('/verify/pa/ch01');
    await page.evaluate(() => localStorage.removeItem('gs_gurbani_review_v1'));
    await page.reload();

    const cards = page.getByTestId('verify-card');
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThanOrEqual(4);

    const card1 = cards.nth(0); // PA-001
    const card2 = cards.nth(1); // PA-002
    const card3 = cards.nth(2); // PA-003

    // 1. Approve PA-001, Reject PA-002, Custom edit + note on PA-003
    await card1.getByTestId('verify-approve-btn').click();
    await expect(card1).toHaveAttribute('data-decision', 'approved');

    await card2.getByTestId('verify-reject-btn').click();
    await expect(card2).toHaveAttribute('data-decision', 'rejected');

    await card3.locator('details.verify-edit-details summary').click();
    const customTextarea = card3.getByTestId('verify-custom-textarea');
    await customTextarea.fill('ਕਸਟਮ ਪਾਠ ਸੋਧ');
    await customTextarea.dispatchEvent('change');
    const noteInput = card3.getByTestId('verify-note-input');
    await noteInput.fill('Checked against SGGS');
    await noteInput.dispatchEvent('change');
    await expect(card3).toHaveAttribute('data-decision', 'approved');

    // Reload and verify persistence in localStorage and DOM
    await page.reload();
    await expect(cards.nth(0)).toHaveAttribute('data-decision', 'approved');
    await expect(cards.nth(1)).toHaveAttribute('data-decision', 'rejected');
    await expect(cards.nth(2)).toHaveAttribute('data-decision', 'approved');

    const progressText = (await page.getByTestId('verify-progress').textContent()) ?? '';
    expect(progressText).toContain('3');

    const storedRaw = await page.evaluate(() => localStorage.getItem('gs_gurbani_review_v1'));
    expect(storedRaw).not.toBeNull();
    const stored = JSON.parse(storedRaw!);
    expect(stored.schemaVersion).toBe(1);
    expect(Object.keys(stored.decisions).length).toBe(3);

    // 2. Status filter: Rejected -> 1 visible card
    const statusFilter = page.getByTestId('verify-filter-status');
    await statusFilter.locator('button').filter({ hasText: /Rejected/i }).first().click();
    await expect
      .poll(async () =>
        cards.evaluateAll((els) =>
          els.filter(
            (el) => window.getComputedStyle(el).display !== 'none' && !el.hasAttribute('hidden'),
          ).length,
        ),
      )
      .toBe(1);

    // Reset status filter to All, then Approve All Shown
    await statusFilter.locator('button').filter({ hasText: /^All$/i }).first().click();
    await page.getByTestId('verify-approve-all').click();
    for (let i = 0; i < cardCount; i++) {
      await expect(cards.nth(i)).toHaveAttribute('data-decision', 'approved');
    }
  });

  test('Option A: Complete Review JSON export and Reset Progress confirmation dialog', async ({
    page,
  }) => {
    await page.goto('/verify/pa/ch01');
    await page.evaluate(() => localStorage.removeItem('gs_gurbani_review_v1'));
    await page.reload();

    await page.getByTestId('verify-approve-all').click();

    const reviewerInput = page.getByTestId('verify-reviewer-name');
    await reviewerInput.fill('Bhai Test Singh');
    await reviewerInput.dispatchEvent('change');

    // Complete Review -> Download JSON
    await page.getByTestId('verify-complete-btn').click();
    const completeDialog = page.getByTestId('verify-complete-dialog');
    await expect(completeDialog).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('verify-export-json').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.json$/);
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) {
      chunks.push(Buffer.from(chunk));
    }
    const exported = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    expect(exported.schemaVersion).toBe(1);
    expect(exported.reviewer).toBe('Bhai Test Singh');
    expect(exported.summary).toBeDefined();
    expect(exported.decisions['PA-001']).toBeDefined();
    expect(exported.decisions['PA-004']).toBeDefined();

    // Close complete dialog
    await completeDialog.locator('button').filter({ hasText: /Close/i }).first().click();
    await expect(completeDialog).toBeHidden();

    // Reset Progress -> Cancel keeps progress, Confirm clears to 0
    await page.getByTestId('verify-reset-btn').click();
    const resetDialog = page.getByTestId('verify-reset-dialog');
    await expect(resetDialog).toBeVisible();
    await page.getByTestId('verify-reset-cancel').click();
    await expect(resetDialog).toBeHidden();
    await expect(page.getByTestId('verify-card').first()).toHaveAttribute('data-decision', 'approved');

    await page.getByTestId('verify-reset-btn').click();
    await expect(resetDialog).toBeVisible();
    await page.getByTestId('verify-reset-confirm').click();
    await expect(resetDialog).toBeHidden();
    await expect(page.getByTestId('verify-card').first()).not.toHaveAttribute('data-decision', 'approved');
    const resetProgress = (await page.getByTestId('verify-progress').textContent()) ?? '';
    expect(resetProgress).toMatch(/\b0\b/);
  });
});
