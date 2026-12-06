import { test, expect } from '@playwright/test';

const CORE_ROUTES = [
  '/pa/',
  '/hi/',
  '/en/',
  '/pa/books/gdms/ch01',
  '/pa/kirtan',
  '/pa/search',
  '/pa/proofread',
];

const isStagingOrRemote =
  Boolean(process.env.BASE_URL && !process.env.BASE_URL.includes('localhost') && !process.env.BASE_URL.includes('127.0.0.1')) ||
  process.env.CHECK_X_ROBOTS_TAG === '1';

test.describe('SEO noindex & Basic Accessibility', () => {
  for (const route of CORE_ROUTES) {
    test(`noindex, landmarks, headings, focus, and zero console errors on ${route}`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(String(err));
      });

      const response = await page.goto(route);
      expect(response, `Expected HTTP response for ${route}`).not.toBeNull();
      expect(response!.status(), `Unexpected status for ${route}`).toBeLessThan(400);

      // Verify X-Robots-Tag: noindex on staging / remote deployments
      if (isStagingOrRemote) {
        const headers = response!.headers();
        const xRobots = headers['x-robots-tag'] || '';
        expect(xRobots.toLowerCase()).toContain('noindex');
      }

      // Verify <meta name="robots" content="noindex...">
      const robotsMeta = page.locator('meta[name="robots"]');
      await expect(robotsMeta).toHaveCount(1);
      const robotsContent = (await robotsMeta.getAttribute('content')) || '';
      expect(robotsContent.toLowerCase()).toContain('noindex');

      // Landmarks: header, nav, main
      await expect(page.locator('header').first()).toBeVisible();
      await expect(page.locator('nav').first()).toBeVisible();
      await expect(page.locator('main').first()).toBeVisible();

      // Heading hierarchy: at least one visible non-empty <h1>
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible();
      const h1Text = (await h1.textContent())?.trim() ?? '';
      expect(h1Text.length).toBeGreaterThan(0);

      // Keyboard focusability check
      await page.keyboard.press('Tab');
      const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
      expect(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']).toContain(focusedTag);

      // Zero console errors and zero uncaught page errors
      expect(consoleErrors, `Console errors on ${route}: ${consoleErrors.join('; ')}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}: ${pageErrors.join('; ')}`).toEqual([]);
    });
  }
});
