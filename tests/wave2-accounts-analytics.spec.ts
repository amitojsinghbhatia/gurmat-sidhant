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
    await page.goto('/pa/account');

    await expect(page.getByTestId('nav-account')).toContainText('My Activity');
    await expect(page.locator('h1')).toContainText('My Activity');

    await expect(page.getByTestId('activity-signin-card')).toBeVisible();
    await expect(page.getByTestId('account-email-input')).toBeVisible();
    await expect(page.getByTestId('account-email-submit')).toBeVisible();
    await expect(page.getByTestId('account-google-btn')).toBeVisible();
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

    // 2. Seed localStorage (gs_history_v1 & gs_bookmarks_v1) before loading /pa/account
    await page.addInitScript(() => {
      const now = Date.now();
      localStorage.setItem(
        'gs_history_v1',
        JSON.stringify([
          {
            id: 'chapter:gdms/ch01',
            itemType: 'chapter',
            title: 'Chapter 1',
            url: '/pa/books/gdms/ch01',
            lastListenedAt: now - 1000,
          },
          {
            id: 'recording:test-incomplete',
            itemType: 'recording',
            title: 'Test Incomplete Kirtan',
            url: '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji',
            listened: false,
            positionSec: 185,
            durationSec: 600,
            lastListenedAt: now - 500,
          },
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

    // Continue Listening shows ONLY the 1 incomplete Kirtan
    const continueSection = page.getByTestId('activity-continue-listening');
    await expect(continueSection).toBeVisible();
    const continueItems = continueSection.getByTestId('continue-item');
    await expect(continueItems).toHaveCount(1);
    await expect(continueItems.first()).toContainText('Test Incomplete Kirtan');
    await expect(continueItems.first().getByTestId('continue-resume-btn')).toBeVisible();
    await expect(continueItems.first().getByTestId('continue-mark-listened-btn')).toBeVisible();
    await expect(continueSection).not.toContainText('Test Completed Kirtan');
    await expect(continueSection).not.toContainText('Chapter 1');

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

    // Open Full Listening History -> 2 Kirtan items, 0 chapter reading items
    await historyToggle.click();
    await expect(historyToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(historyPanel).toBeVisible();

    const historyItems = historyPanel.getByTestId('history-item');
    await expect(historyItems).toHaveCount(2);
    await expect(historyPanel).not.toContainText('Chapter 1');

    const incompleteRow = historyItems.filter({ hasText: 'Test Incomplete Kirtan' });
    const completeRow = historyItems.filter({ hasText: 'Test Completed Kirtan' });
    await expect(incompleteRow.getByTestId('history-listen-again-btn')).toBeVisible();
    await expect(incompleteRow.getByTestId('history-resume-btn')).toBeVisible();
    await expect(completeRow.getByTestId('history-listen-again-btn')).toBeVisible();
    await expect(completeRow.getByTestId('history-resume-btn')).toHaveCount(0);

    // 3. Mark Listened removes from Continue Listening & updates Full History
    await continueItems.first().getByTestId('continue-mark-listened-btn').click();
    await expect(continueSection.getByTestId('continue-item')).toHaveCount(0);
    await expect(historyPanel.getByTestId('history-resume-btn')).toHaveCount(0);
    await expect(historyPanel.getByTestId('history-listen-again-btn')).toHaveCount(2);

    // 4. Clear Data Warning Modal (Cancel keeps data, Confirm clears all data)
    const modal = page.getByTestId('confirm-modal');
    await clearDataBtn.click();
    await expect(modal).toBeVisible();

    await page.getByTestId('confirm-modal-cancel').click();
    await expect(modal).toBeHidden();
    await expect(bookmarksSection.getByTestId('bookmark-item')).toHaveCount(1);
    await expect(historyPanel.getByTestId('history-item')).toHaveCount(2);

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
});
