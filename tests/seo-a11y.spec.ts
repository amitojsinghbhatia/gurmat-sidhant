import { test, expect } from '@playwright/test';

const CORE_ROUTES = [
  '/pa/',
  '/hi/',
  '/pa/books/gdms/ch01',
  '/pa/kirtan',
  '/pa/account',
];

const isProd = process.env.IS_PROD === 'true';
const isStagingOrRemote =
  Boolean(process.env.BASE_URL && !process.env.BASE_URL.includes('localhost') && !process.env.BASE_URL.includes('127.0.0.1')) ||
  process.env.CHECK_X_ROBOTS_TAG === '1';

test.describe('SEO noindex & Basic Accessibility', () => {
  for (const route of CORE_ROUTES) {
    test(`robots, landmarks, headings, focus, and zero console errors on ${route}`, async ({
      page,
    }) => {
      const isPrivateRoute = route.endsWith('/account') || route.startsWith('/admin');
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const failedRequests: string[] = [];
      const googleFontsRequests: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (!text.includes('ERR_INTERNET_DISCONNECTED')) {
            consoleErrors.push(text);
          }
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(String(err));
      });
      page.on('request', (req) => {
        const reqUrl = req.url();
        if (reqUrl.includes('fonts.googleapis.com') || reqUrl.includes('fonts.gstatic.com')) {
          googleFontsRequests.push(reqUrl);
        }
      });
      page.on('requestfailed', (req) => {
        const reqUrl = req.url();
        const isOfflineGa4 =
          reqUrl.includes('googletagmanager.com/gtag/js') &&
          req.failure()?.errorText === 'net::ERR_INTERNET_DISCONNECTED';
        if (!isOfflineGa4) {
          failedRequests.push(`${req.method()} ${reqUrl}: ${req.failure()?.errorText}`);
        }
      });

      const response = await page.goto(route);
      expect(response, `Expected HTTP response for ${route}`).not.toBeNull();
      expect(response!.status(), `Unexpected status for ${route}`).toBeLessThan(400);

      // Verify X-Robots-Tag header (absent on prod, noindex on staging)
      if (isStagingOrRemote) {
        const headers = response!.headers();
        const xRobots = (headers['x-robots-tag'] || '').toLowerCase();
        if (isProd) {
          expect(xRobots).not.toContain('noindex');
        } else {
          expect(xRobots).toContain('noindex');
        }
      }

      // Verify <meta name="robots"> (prod public routes indexable; private & staging routes noindex)
      const robotsMeta = page.locator('meta[name="robots"]');
      if (isProd && !isPrivateRoute) {
        await expect(robotsMeta).toHaveCount(0);
      } else {
        await expect(robotsMeta).toHaveCount(1);
        const robotsContent = (await robotsMeta.getAttribute('content')) || '';
        expect(robotsContent.toLowerCase()).toContain('noindex');
      }

      // Prevent automatic browser/Google Translate popups (especially on Gurmukhi/Gurbani text)
      await expect(page.locator('html')).toHaveAttribute('translate', 'no');
      await expect(page.locator('meta[name="google"]')).toHaveAttribute('content', 'notranslate');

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

      // Zero Google Fonts CDN requests (self-hosted @fontsource only)
      expect(googleFontsRequests, `Unexpected Google Fonts requests: ${googleFontsRequests.join('; ')}`).toEqual([]);

      // Verify Ik Onkar favicon links on /pa/
      if (route === '/pa/') {
        const iconHref = await page.locator('link[rel="icon"]').first().getAttribute('href');
        expect(iconHref).toMatch(/favicon\.(svg|png)/);
        const svgResp = await page.request.get('/favicon.svg');
        expect(svgResp.status()).toBe(200);
        const pngResp = await page.request.get('/favicon.png');
        expect(pngResp.status()).toBe(200);
      }
      // Zero console errors, zero uncaught page errors, and zero failed requests
      expect(consoleErrors, `Console errors on ${route}: ${consoleErrors.join('; ')}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}: ${pageErrors.join('; ')}`).toEqual([]);
      expect(
        failedRequests,
        `Failed requests on ${route}: ${failedRequests.join('; ')}`,
      ).toEqual([]);
    });
  }
});
