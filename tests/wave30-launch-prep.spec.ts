import { test, expect } from '@playwright/test';

const ROUTE_MAPPINGS: Array<[string, string]> = [
  ['/pa/', '/home?l=pb'],
  ['/pa/books/intro', '/home?p=intro/intro&l=pb'],
  ['/pa/books/gdms/ch03', '/home?p=gdms/ch03&l=pb'],
  ['/pa/books', '/books?l=pb'],
  ['/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji', '/kirtan?l=pb'],
  ['/hi/kirtan', '/kirtan?l=hn'],
  ['/hi/books/gdms/ch03', '/home?p=gdms/ch03&l=hn'],
  ['/pa/account', '/home?l=pb'],
];

test.describe('Wave 30: Launch Prep (Legacy Footer Link, Google-Only Sign-In & robots.txt)', () => {
  test('footer-legacy-link maps all routes, renders bilingual labels, and opens in same tab', async ({
    page,
  }) => {
    await page.goto('/pa/');
    const legacyLink = page.getByTestId('footer-legacy-link');
    await expect(legacyLink).toBeVisible();
    expect(await legacyLink.getAttribute('target')).toBeNull();
    await expect(legacyLink).toContainText('Legacy website (older version)');

    // Strict Punjabi label
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-strict').click();
    await expect(legacyLink).toContainText('ਪੁਰਾਣੀ ਵੈੱਬਸਾਈਟ (ਪੁਰਾਣਾ ਰੂਪ)');

    // Strict Hindi label
    await page.goto('/hi/');
    await expect(legacyLink).toContainText('पुरानी वेबसाइट (पुराना संस्करण)');

    // Reset back to Simple UI
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-simple').click();

    // Verify all mapped route URLs
    for (const [route, expectedPathAndSearch] of ROUTE_MAPPINGS) {
      await page.goto(route);
      await expect(legacyLink).toBeVisible();
      const href = await legacyLink.getAttribute('href');
      expect(href).toBeTruthy();
      const parsed = new URL(href!);
      expect(parsed.pathname + parsed.search).toBe(expectedPathAndSearch);
    }
  });

  test('/robots.txt returns HTTP 200 with environment-appropriate directives', async ({ page }) => {
    const res = await page.request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('User-agent: *');
    if (process.env.IS_PROD === 'true') {
      expect(body).toContain('Allow: /');
      expect(body).toContain('Sitemap: https://www.gurmatsidhant.com/sitemap-index.xml');
    } else {
      expect(body).toContain('Disallow: /');
    }
  });

  test('/privacy is linked from footer with bilingual labels and renders the Privacy Policy', async ({
    page,
  }) => {
    await page.goto('/pa/');
    const privacyLink = page.getByTestId('footer-privacy-link');
    await expect(privacyLink).toBeVisible();
    await expect(privacyLink).toHaveAttribute('href', '/privacy');
    await expect(privacyLink).toContainText('Privacy Policy');

    // Strict Punjabi label
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-strict').click();
    await expect(privacyLink).toContainText('ਗੋਪਨੀਯਤਾ ਨੀਤੀ');

    // Strict Hindi label
    await page.goto('/hi/');
    await expect(privacyLink).toContainText('गोपनीयता नीति');

    // Reset back to Simple UI and click through to /privacy
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-simple').click();
    await privacyLink.click();
    await expect(page).toHaveURL(/\/privacy\/?$/);

    const policy = page.getByTestId('privacy-policy-page');
    await expect(policy).toBeVisible();
    await expect(policy).toContainText('Gurmat Sidhant');
    await expect(policy).toContainText('Google Sign-In');
    await expect(policy).toContainText('Delete Account');
    await expect(page.getByTestId('consent-banner')).toHaveCount(0);
    await expect(page.getByTestId('nav-privacy')).toHaveCount(0);
  });

  test('footer note, privacy link, and legacy link have >= 12px gaps on desktop and zero overflow on mobile 390x844', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/');
    const noteBox = await page.getByTestId('site-footer-note').boundingBox();
    const privacyBox = await page.getByTestId('footer-privacy-link').boundingBox();
    const legacyBox = await page.getByTestId('footer-legacy-link').boundingBox();
    expect(noteBox).not.toBeNull();
    expect(privacyBox).not.toBeNull();
    expect(legacyBox).not.toBeNull();
    expect(privacyBox!.x - (noteBox!.x + noteBox!.width)).toBeGreaterThanOrEqual(12);
    expect(legacyBox!.x - (privacyBox!.x + privacyBox!.width)).toBeGreaterThanOrEqual(12);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
  });
});
