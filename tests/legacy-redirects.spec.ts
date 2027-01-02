import { test, expect } from '@playwright/test';

const isStagingOrRemote =
  Boolean(
    process.env.BASE_URL &&
      !process.env.BASE_URL.includes('localhost') &&
      !process.env.BASE_URL.includes('127.0.0.1'),
  );

const REDIRECT_CASES: Array<{ from: string; expectedPath: RegExp }> = [
  { from: '/home?p=gdms/ch01&l=pb', expectedPath: /\/pa\/books\/gdms\/ch01\/?$/ },
  { from: '/home?p=gdms/ch03&l=hn', expectedPath: /\/hi\/books\/gdms\/ch03\/?$/ },
  { from: '/home?p=intro/intro&l=pb', expectedPath: /\/pa\/books\/intro\/?$/ },
  { from: '/home', expectedPath: /\/pa\/?$/ },
  { from: '/home?l=pb', expectedPath: /\/pa\/?$/ },
  { from: '/home?l=hn', expectedPath: /\/hi\/?$/ },
  { from: '/kirtan?l=pb', expectedPath: /\/pa\/kirtan\/?$/ },
  { from: '/kirtan?l=hn', expectedPath: /\/hi\/kirtan\/?$/ },
  { from: '/kirtan', expectedPath: /\/pa\/kirtan\/?$/ },
  { from: '/books?l=pb', expectedPath: /\/pa\/books\/?$/ },
  { from: '/books?l=hn', expectedPath: /\/hi\/books\/?$/ },
  { from: '/books', expectedPath: /\/pa\/books\/?$/ },
  { from: '/', expectedPath: /\/pa\/?$/ },
];

test.describe('Legacy v1 URL Redirect Shims & /en/ Retirement', () => {
  for (const { from, expectedPath } of REDIRECT_CASES) {
    test(`redirects ${from} -> ${expectedPath}`, async ({ page }) => {
      await page.goto(from);
      await page.waitForURL(expectedPath, { timeout: 10_000 });
      expect(new URL(page.url()).pathname).toMatch(expectedPath);
    });
  }

  test('legacy shim includes <noscript> fallback and redirects when JS is disabled', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    const resp = await page.request.get('/home?p=gdms/ch01&l=pb');
    const html = await resp.text();
    expect(html).toContain('<noscript>');
    expect(html).toContain('/pa/');

    await page.goto('/home?p=gdms/ch01&l=pb');
    await page.waitForURL(/\/pa\/?$/, { timeout: 10_000 });

    await context.close();
  });

  test('/en/ routes are retired (301 to /pa/ on staging, 404 locally)', async ({ page }) => {
    if (isStagingOrRemote) {
      await page.goto('/en/');
      await page.waitForURL(/\/pa\/?$/, { timeout: 10_000 });
      await page.goto('/en/books');
      await page.waitForURL(/\/pa\/books\/?$/, { timeout: 10_000 });
    } else {
      const resp = await page.request.get('/en/');
      expect(resp.status()).toBe(404);
    }
  });
});
