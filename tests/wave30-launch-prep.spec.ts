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

  test('footer note, feedback link, privacy link, and legacy link have >= 12px gaps on desktop and zero overflow on mobile 390x844', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/');
    const noteBox = await page.getByTestId('site-footer-note').boundingBox();
    const feedbackLink = page.getByTestId('footer-feedback-link');
    const feedbackBox = await feedbackLink.boundingBox();
    const privacyBox = await page.getByTestId('footer-privacy-link').boundingBox();
    const legacyBox = await page.getByTestId('footer-legacy-link').boundingBox();
    expect(noteBox).not.toBeNull();
    expect(feedbackBox).not.toBeNull();
    expect(privacyBox).not.toBeNull();
    expect(legacyBox).not.toBeNull();
    expect(feedbackBox!.x - (noteBox!.x + noteBox!.width)).toBeGreaterThanOrEqual(12);
    expect(privacyBox!.x - (feedbackBox!.x + feedbackBox!.width)).toBeGreaterThanOrEqual(12);
    expect(legacyBox!.x - (privacyBox!.x + privacyBox!.width)).toBeGreaterThanOrEqual(12);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
  });

  test('footer Contact / Feedback opens modal with copy + mailto on desktop and acts as direct mailto on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/');

    const feedbackLink = page.getByTestId('footer-feedback-link');
    const modal = page.getByTestId('feedback-modal');
    await expect(feedbackLink).toBeVisible();
    await expect(feedbackLink).toContainText('Contact / Feedback');
    const href = await feedbackLink.getAttribute('href');
    expect(href).toMatch(/^mailto:[^?]+@[^?]+\?subject=/);
    await expect(modal).toBeHidden();

    // Desktop click opens the modal (instead of raw mailto navigation)
    await feedbackLink.click();
    await expect(modal).toBeVisible();
    await expect(page.getByTestId('feedback-email-display')).toContainText('@');
    await expect(page.getByTestId('feedback-mailto-btn')).toHaveAttribute('href', href!);

    // Copy email button copies cleanly and shows "Copied!" state
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async () => undefined },
        configurable: true,
      });
    });
    const copyBtn = page.getByTestId('feedback-copy-btn');
    await copyBtn.click();
    await expect(copyBtn).toHaveClass(/is-copied/);
    await expect(copyBtn).toContainText('Copied!');

    // Close modal with Escape
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Mobile viewport: link stays a direct native mailto: (does not open desktop modal)
    await page.setViewportSize({ width: 390, height: 844 });
    // Prevent real OS mail handler launch in headless Chromium while checking our handler didn't open the modal
    await page.evaluate(() => {
      document.addEventListener(
        'click',
        (ev) => {
          const a = (ev.target as HTMLElement | null)?.closest('a[href^="mailto:"]');
          if (a) {
            (window as unknown as { __gsMailtoDefaultPrevented?: boolean }).__gsMailtoDefaultPrevented =
              ev.defaultPrevented;
            ev.preventDefault();
          }
        },
        false,
      );
    });
    await feedbackLink.click();
    await expect(modal).toBeHidden();
    const wasPreventedByApp = await page.evaluate(
      () => (window as unknown as { __gsMailtoDefaultPrevented?: boolean }).__gsMailtoDefaultPrevented,
    );
    expect(wasPreventedByApp).toBe(false);
  });
});
