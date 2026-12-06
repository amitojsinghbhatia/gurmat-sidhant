import { test, expect } from '@playwright/test';

test.describe('Wave 2: Consent, Privacy, Accounts & Admin Gate', () => {
  test('consent banner gates GA4 until accepted and persists decision in localStorage', async ({
    page,
  }) => {
    const gtagRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('googletagmanager.com/gtag/js')) {
        gtagRequests.push(req.url());
      }
    });

    await page.goto('/pa/');

    const banner = page.getByTestId('consent-banner');
    if (process.env.HAS_GA4 === 'false') {
      await expect(banner).toBeHidden();
      expect(gtagRequests).toEqual([]);
      return;
    }

    await expect(banner).toBeVisible();
    expect(gtagRequests).toEqual([]);

    // Decline: hides banner, keeps GA4 unloaded
    await page.getByTestId('consent-decline-btn').click();
    await expect(banner).toBeHidden();
    expect(gtagRequests).toEqual([]);

    // Clear storage and reload to test Accept flow
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await expect(banner).toBeVisible();
    await page.getByTestId('consent-accept-btn').click();
    await expect(banner).toBeHidden();

    // Verify "granted" is persisted in localStorage
    const storedConsent = await page.evaluate(() => {
      return Object.entries(localStorage).some(([, val]) => val.includes('granted'));
    });
    expect(storedConsent).toBe(true);
  });

  for (const route of ['/pa/privacy', '/hi/privacy']) {
    test(`privacy policy renders cleanly on ${route}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(String(err)));
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('ERR_INTERNET_DISCONNECTED')) {
          errors.push(msg.text());
        }
      });

      const resp = await page.goto(route);
      expect(resp?.status()).toBeLessThan(400);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('account page renders Email-link + Google sign-in and anonymous localStorage state works without Firebase errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    await page.goto('/pa/account');

    // Sign-in options visible
    await expect(page.getByTestId('account-email-input')).toBeVisible();
    await expect(page.getByTestId('account-email-submit')).toBeVisible();
    await expect(page.getByTestId('account-google-btn')).toBeVisible();

    // Bookmark a chapter anonymously and verify it persists in localStorage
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
