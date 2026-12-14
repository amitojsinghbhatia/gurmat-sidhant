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

  test('account page renders Email-link + Google sign-in and anonymous localStorage state works without Firebase errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    await page.goto('/pa/account');

    await expect(page.getByTestId('account-email-input')).toBeVisible();
    await expect(page.getByTestId('account-email-submit')).toBeVisible();
    await expect(page.getByTestId('account-google-btn')).toBeVisible();
    await expect(page.getByTestId('account-bookmarks')).toBeVisible();
    await expect(page.getByTestId('account-history')).toBeVisible();
    await expect(page.getByTestId('account-playlists')).toHaveCount(0);

    await page.goto('/pa/books/gdms/ch01');
    const bookmarkBtn = page.getByTestId('bookmark-btn');
    if ((await bookmarkBtn.count()) > 0) {
      await bookmarkBtn.click();
      const hasBookmark = await page.evaluate(() =>
        Object.values(localStorage).some((v) => v.includes('gdms/ch01')),
      );
      expect(hasBookmark).toBe(true);
    }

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
