import { test, expect } from '@playwright/test';

test.describe('Wave 4: Default-On Analytics, Removed Privacy/Consent, Accounts & Admin Gate', () => {
  test('privacy & consent UI are removed and GA4 loads automatically when configured', async ({
    page,
  }) => {
    const gtagRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('googletagmanager.com/gtag/js')) {
        gtagRequests.push(req.url());
      }
    });

    await page.goto('/pa/');

    // No consent banner and no privacy link anywhere
    await expect(page.getByTestId('consent-banner')).toHaveCount(0);
    await expect(page.getByTestId('nav-privacy')).toHaveCount(0);

    // /pa/privacy and /hi/privacy routes are retired (404)
    const paPrivacyResp = await page.request.get('/pa/privacy');
    expect(paPrivacyResp.status()).toBe(404);
    const hiPrivacyResp = await page.request.get('/hi/privacy');
    expect(hiPrivacyResp.status()).toBe(404);

    // When PUBLIC_GA4_MEASUREMENT_ID is set (CI build), GA4 script loads automatically without consent click
    if (process.env.HAS_GA4 !== 'false') {
      await expect
        .poll(
          async () => {
            const hasScript =
              (await page.locator('script[src*="googletagmanager.com/gtag/js"]').count()) > 0;
            return hasScript || gtagRequests.length > 0;
          },
          { timeout: 10_000, message: 'Expected GA4 gtag.js to load automatically by default' },
        )
        .toBe(true);
    }
  });

  test('Wave 21: My Activity rebrand, signed-out hero, Continue Listening, collapsible Full History, and Clear Data modal', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    // 1. Rebrand & Signed-Out Sign-In Hero (Simple + Strict pa/hi)
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/account');

    await expect(page.getByTestId('nav-account')).toContainText('My Activity');
    await expect(page.locator('h1')).toContainText('My Activity');

    // Wave 24: Empty state left-aligned text + right-aligned Browse Kirtan CTA
    const emptyContinueCard = page
      .getByTestId('activity-continue-listening')
      .locator('.activity-empty-card')
      .first();
    await expect(emptyContinueCard).toBeVisible();
    await expect
      .poll(async () => {
        const layout = await emptyContinueCard.evaluate((card) => {
          const p = card.querySelector('p') as HTMLElement | null;
          const btn = card.querySelector('.btn') as HTMLElement | null;
          if (!p || !btn) return null;
          const cardRect = card.getBoundingClientRect();
          const pRect = p.getBoundingClientRect();
          const btnRect = btn.getBoundingClientRect();
          return {
            pTextAlign: getComputedStyle(p).textAlign,
            pLeft: pRect.left,
            btnLeft: btnRect.left,
            btnRightGap: cardRect.right - btnRect.right,
          };
        });
        return layout?.pTextAlign === 'left' && layout.btnLeft > layout.pLeft && layout.btnRightGap <= 40;
      })
      .toBe(true);

    const emptyBookmarksEl = page
      .getByTestId('account-bookmarks')
      .locator('.activity-empty-card p, .account-empty')
      .first();
    await expect(emptyBookmarksEl).toBeVisible();
    await expect
      .poll(async () => emptyBookmarksEl.evaluate((el) => getComputedStyle(el).textAlign))
      .toBe('left');

    await expect(page.getByTestId('activity-signin-card')).toBeVisible();
    await expect(page.getByTestId('activity-signin-card')).toHaveClass(/activity-signin-card--google-only/);
    await expect(page.getByTestId('account-email-input')).toHaveCount(0);
    await expect(page.getByTestId('account-email-submit')).toHaveCount(0);
    await expect(page.getByTestId('account-google-btn')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.getByTestId('activity-user-pill')).toBeHidden();
    await expect(page.getByTestId('account-export-btn')).toHaveCount(0);
    await expect(page.getByTestId('account-playlists')).toHaveCount(0);

    const settingsSection = page.getByTestId('account-settings-section');
    await expect(settingsSection).toBeVisible();
    const clearDataBtn = settingsSection.getByTestId('account-clear-data-btn');
    const deleteAccountBtn = settingsSection.getByTestId('account-delete-btn');
    await expect(clearDataBtn).toBeVisible();
    await expect(clearDataBtn).toBeEnabled();
    await expect(deleteAccountBtn).toBeVisible();
    await expect(deleteAccountBtn).toBeDisabled();

    // Switch to Strict mode via Aa popover and verify pa & hi native headings
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-strict').click();
    await expect(page.getByTestId('nav-account')).toContainText('ਮੇਰੀ ਗਤੀਵਿਧੀ');
    await expect(page.locator('h1')).toContainText('ਮੇਰੀ ਗਤੀਵਿਧੀ');

    await page.goto('/hi/account');
    await expect(page.getByTestId('nav-account')).toContainText('मेरी गतिविधि');
    await expect(page.locator('h1')).toContainText('मेरी गतिविधि');

    // Reset back to Simple mode for main activity flow
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-simple').click();

    // Verify Sign-In card mentions browser-saved state and Clear History copy when signed out
    await expect(page.getByTestId('activity-signin-card')).toContainText(/saved in this browser/i);
    await expect(clearDataBtn).toContainText(/Clear History/i);
    await expect(settingsSection).toContainText(/this browser/i);

    // 2. Seed localStorage (7 incomplete Kirtan, 1 completed Kirtan, 1 chapter, 1 bookmark) before loading /pa/account
    await page.addInitScript(() => {
      const now = Date.now();
      const incomplete = Array.from({ length: 7 }, (_, idx) => {
        const n = idx + 1;
        return {
          id: `recording:test-incomplete-${n}`,
          itemType: 'recording',
          title: `Test Incomplete Kirtan ${n}`,
          url: '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji',
          listened: false,
          positionSec: 185,
          durationSec: 600,
          lastListenedAt: now - n * 1000,
        };
      });
      localStorage.setItem(
        'gs_history_v1',
        JSON.stringify([
          {
            id: 'chapter:gdms/ch01',
            itemType: 'chapter',
            title: 'Chapter 1',
            url: '/pa/books/gdms/ch01',
            lastListenedAt: now - 20_000,
          },
          ...incomplete,
          {
            id: 'recording:test-complete',
            itemType: 'recording',
            title: 'Test Completed Kirtan',
            url: '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji',
            listened: true,
            positionSec: 590,
            durationSec: 600,
            lastListenedAt: now,
          },
        ]),
      );
      localStorage.setItem(
        'gs_bookmarks_v1',
        JSON.stringify([
          {
            id: 'chapter:gdms/ch01',
            itemType: 'chapter',
            title: 'GDMS Chapter 1',
            url: '/pa/books/gdms/ch01',
            createdAt: now,
          },
        ]),
      );
    });

    await page.goto('/pa/account');

    // Continue Listening shows ONLY top 5 incomplete Kirtan items (max 5 cap)
    const continueSection = page.getByTestId('activity-continue-listening');
    await expect(continueSection).toBeVisible();
    const continueItems = continueSection.getByTestId('continue-item');
    await expect(continueItems).toHaveCount(5);
    await expect(continueItems.first()).toContainText('Test Incomplete Kirtan 1');
    await expect(continueItems.first().getByTestId('continue-resume-btn')).toBeVisible();
    await expect(continueItems.first().getByTestId('continue-mark-listened-btn')).toBeVisible();
    await expect(continueItems.first().getByTestId('continue-dismiss-btn')).toBeVisible();
    await expect(continueSection).not.toContainText('Test Incomplete Kirtan 6');
    await expect(continueSection).not.toContainText('Test Completed Kirtan');
    await expect(continueSection).not.toContainText('Chapter 1');

    // Wave 24: Uniform pill widths across My Activity action buttons (>= 130px, within <= 4px)
    const pillWidths = await Promise.all([
      continueItems.first().getByTestId('continue-resume-btn').boundingBox(),
      continueItems.first().getByTestId('continue-mark-listened-btn').boundingBox(),
      clearDataBtn.boundingBox(),
      deleteAccountBtn.boundingBox(),
    ]);
    for (const box of pillWidths) {
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(130);
    }
    const widths = pillWidths.map((b) => b!.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(4);

    // Bookmarks shows the 1 seeded bookmark
    const bookmarksSection = page.getByTestId('account-bookmarks');
    await expect(bookmarksSection).toBeVisible();
    await expect(bookmarksSection.getByTestId('bookmark-item')).toHaveCount(1);

    // Full Listening History is collapsed by default
    const historySection = page.getByTestId('account-history');
    await expect(historySection).toBeVisible();
    const historyToggle = historySection.getByTestId('history-accordion-toggle');
    const historyPanel = historySection.getByTestId('account-history-panel');
    await expect(historyToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(historyPanel).toBeHidden();

    // Open Full Listening History -> 8 Kirtan items, 0 chapter reading items
    await historyToggle.click();
    await expect(historyToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(historyPanel).toBeVisible();

    const historyItems = historyPanel.getByTestId('history-item');
    await expect(historyItems).toHaveCount(8);
    await expect(historyPanel).not.toContainText('Chapter 1');

    const incompleteRow1 = historyItems.filter({ hasText: 'Test Incomplete Kirtan 1' });
    const completeRow = historyItems.filter({ hasText: 'Test Completed Kirtan' });
    await expect(incompleteRow1.getByTestId('history-listen-again-btn')).toBeVisible();
    await expect(incompleteRow1.getByTestId('history-resume-btn')).toBeVisible();
    await expect(completeRow.getByTestId('history-listen-again-btn')).toBeVisible();
    await expect(completeRow.getByTestId('history-resume-btn')).toHaveCount(0);

    // 3. Wave 24: Confirmation dialogs on BOTH Dismiss (x) AND Mark Listened
    const modal = page.getByTestId('confirm-modal');

    // Dismiss (x) -> Cancel keeps item
    await continueItems.first().getByTestId('continue-dismiss-btn').click();
    await expect(modal).toBeVisible();
    await page.getByTestId('confirm-modal-cancel').click();
    await expect(modal).toBeHidden();
    await expect(continueItems).toHaveCount(5);
    await expect(continueItems.first()).toContainText('Test Incomplete Kirtan 1');

    // Dismiss (x) -> Confirm removes from Continue Listening without marking listened, rotates 6th item in
    await continueItems.first().getByTestId('continue-dismiss-btn').click();
    await expect(modal).toBeVisible();
    await page.getByTestId('confirm-modal-confirm').click();
    await expect(modal).toBeHidden();
    await expect(continueItems).toHaveCount(5);
    await expect(continueSection).not.toContainText('Test Incomplete Kirtan 1');
    await expect(continueSection).toContainText('Test Incomplete Kirtan 6');

    const dismissedState = await page.evaluate(() => {
      const raw = localStorage.getItem('gs_history_v1') || '[]';
      const list = JSON.parse(raw) as Array<{ id: string; listened?: boolean }>;
      return list.find((item) => item.id === 'recording:test-incomplete-1');
    });
    expect(dismissedState?.listened).toBe(false);
    await expect(incompleteRow1.getByTestId('history-listen-again-btn')).toBeVisible();
    await expect(incompleteRow1.getByTestId('history-resume-btn')).toHaveCount(0);

    // Mark Listened -> Cancel keeps item
    await continueItems.first().getByTestId('continue-mark-listened-btn').click();
    await expect(modal).toBeVisible();
    await page.getByTestId('confirm-modal-cancel').click();
    await expect(modal).toBeHidden();
    await expect(continueItems.first()).toContainText('Test Incomplete Kirtan 2');

    // Mark Listened -> Confirm removes item, marks listened in Full History, and rotates 7th item in
    await continueItems.first().getByTestId('continue-mark-listened-btn').click();
    await expect(modal).toBeVisible();
    await page.getByTestId('confirm-modal-confirm').click();
    await expect(modal).toBeHidden();
    await expect(continueItems).toHaveCount(5);
    await expect(continueSection).not.toContainText('Test Incomplete Kirtan 2');
    await expect(continueSection).toContainText('Test Incomplete Kirtan 7');

    // 4. Clear Browser Data Warning Modal (Cancel keeps data, Confirm clears all data)
    await clearDataBtn.click();
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/this browser/i);

    await page.getByTestId('confirm-modal-cancel').click();
    await expect(modal).toBeHidden();
    await expect(bookmarksSection.getByTestId('bookmark-item')).toHaveCount(1);
    await expect(historyPanel.getByTestId('history-item')).toHaveCount(8);

    await clearDataBtn.click();
    await expect(modal).toBeVisible();
    await page.getByTestId('confirm-modal-confirm').click();
    await expect(modal).toBeHidden();

    const cleared = await page.evaluate(() => ({
      bookmarks: localStorage.getItem('gs_bookmarks_v1'),
      history: localStorage.getItem('gs_history_v1'),
    }));
    expect(cleared.bookmarks === null || cleared.bookmarks === '[]').toBe(true);
    expect(cleared.history === null || cleared.history === '[]').toBe(true);
    await expect(bookmarksSection.getByTestId('bookmark-item')).toHaveCount(0);
    await expect(historySection.getByTestId('history-item')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('/admin renders noindex and enforces auth gate when signed out', async ({ page }) => {
    await page.goto('/admin');

    const robotsMeta = page.locator('meta[name="robots"]');
    await expect(robotsMeta).toHaveCount(1);
    const robotsContent = (await robotsMeta.getAttribute('content')) || '';
    expect(robotsContent.toLowerCase()).toContain('noindex');

    await expect(page.getByTestId('admin-auth-gate')).toBeVisible();
    await expect(page.getByTestId('admin-dashboard')).toBeHidden();
  });

  test('Wave 24: Resume navigates to Track Detail, plays audio, and updates Continue Listening progress on return', async ({
    page,
  }) => {
    const catalogRes = await page.request.get('/kirtan-catalog.json');
    expect(catalogRes.ok()).toBe(true);
    const catalog = (await catalogRes.json()) as Array<{
      id?: string;
      titleRoman?: string;
      titlePa?: string;
      audioUrl?: string;
    }>;
    const playable = catalog.find((r) => Boolean(r.id && r.audioUrl));
    expect(playable).toBeTruthy();
    const trackId = playable!.id!;

    await page.addInitScript(
      ({ id, title }) => {
        localStorage.setItem(
          'gs_history_v1',
          JSON.stringify([
            {
              id: `recording:${id}`,
              itemType: 'recording',
              title,
              url: `/pa/kirtan/track/${id}`,
              listened: false,
              positionSec: 1,
              durationSec: 600,
              lastListenedAt: Date.now(),
            },
          ]),
        );
      },
      { id: trackId, title: playable!.titleRoman || 'Sample Kirtan' },
    );

    await page.goto('/pa/account');
    const continueItem = page.getByTestId('activity-continue-listening').getByTestId('continue-item').first();
    await expect(continueItem).toBeVisible();

    await continueItem.getByTestId('continue-resume-btn').click();
    await expect(page).toHaveURL(new RegExp(`/pa/kirtan/track/${trackId}/?$`));

    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
            return { paused: audio?.paused ?? true, currentTime: audio?.currentTime ?? 0 };
          }),
        { timeout: 20_000 },
      )
      .toMatchObject({ paused: false });

    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
            return audio?.currentTime ?? 0;
          }),
        { timeout: 20_000 },
      )
      .toBeGreaterThanOrEqual(2.1);

    // Return to My Activity without pausing first
    await page.getByTestId('nav-account').click();
    await expect(page).toHaveURL(/\/pa\/account\/?$/);

    const savedPos = await page.evaluate((id) => {
      const raw = localStorage.getItem('gs_history_v1') || '[]';
      const list = JSON.parse(raw) as Array<{ id: string; positionSec?: number }>;
      return list.find((item) => item.id === `recording:${id}`)?.positionSec ?? 0;
    }, trackId);
    expect(savedPos).toBeGreaterThanOrEqual(2);
  });
});
