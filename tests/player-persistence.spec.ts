import { test, expect, type Page } from '@playwright/test';

interface AudioSnapshot {
  paused: boolean;
  ended: boolean;
  currentTime: number;
  src: string;
  trackTitle: string;
  queueCount: string;
}

async function getAudioSnapshot(page: Page): Promise<AudioSnapshot> {
  return page.evaluate(() => {
    const player = document.querySelector('[data-testid="mini-player"]');
    const audio =
      (document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null) ??
      (player?.querySelector('audio') as HTMLAudioElement | null);

    if (!audio) {
      throw new Error('Persistent <audio> element not found inside [data-testid="mini-player"]');
    }

    const trackTitle =
      document.querySelector('[data-testid="player-track-title"]')?.textContent?.trim() ?? '';
    const queueCount =
      document.querySelector('[data-testid="player-queue-count"]')?.textContent?.trim() ?? '';

    return {
      paused: audio.paused,
      ended: audio.ended,
      currentTime: audio.currentTime,
      src: audio.currentSrc || audio.src,
      trackTitle,
      queueCount,
    };
  });
}

test.describe('Persistent Mini-Player across Astro View Transitions', () => {
  test('audio continues playing monotonically across 10 distinct pages and browser back/forward', async ({
    page,
  }) => {
    await page.goto('/pa/');

    const miniPlayer = page.getByTestId('mini-player');
    await expect(miniPlayer).toBeVisible();

    const playBtn = page.getByTestId('player-play-btn');
    await expect(playBtn).toBeVisible();
    await playBtn.click();

    // If no default track is preloaded on /pa/, start a track from /pa/kirtan
    const hasSrc = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      return Boolean(audio && (audio.currentSrc || audio.src));
    });
    if (!hasSrc) {
      await page.goto('/pa/kirtan');
      const trackPlayBtn = page.getByTestId('track-play-btn').first();
      await expect(trackPlayBtn).toBeVisible();
      await trackPlayBtn.click();
    }

    // Wait for audio to actually start playing and advance past 0
    await expect
      .poll(
        async () => {
          const snap = await getAudioSnapshot(page);
          return !snap.paused && snap.currentTime > 0.05;
        },
        { timeout: 10_000, message: 'Audio did not start playing and advance currentTime' },
      )
      .toBe(true);

    const initial = await getAudioSnapshot(page);
    expect(initial.paused).toBe(false);
    expect(initial.src).not.toBe('');

    // Candidate routes covering Punjabi, Hindi, English, chapters, kirtan, search, books
    const candidateRoutes = [
      '/pa/books/intro',
      '/pa/books/gdms/ch01',
      '/pa/books/gdms/ch02',
      '/pa/books/gdms/ch03',
      '/pa/books',
      '/pa/kirtan',
      '/pa/search',
      '/hi/',
      '/hi/books/gdms/ch01',
      '/hi/books/gdms/ch02',
      '/en/',
      '/en/books',
      '/en/kirtan',
    ];

    // Also discover live internal links from the page in case route paths differ slightly
    const discoveredLinks = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      return anchors
        .map((a) => a.getAttribute('href') || '')
        .filter((href) => href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/home'));
    });

    const normalizePath = (p: string) => p.replace(/\/+$/, '') || '/';
    const routeSet = new Set<string>(
      [...discoveredLinks, ...candidateRoutes].map((r) => normalizePath(r)).filter((r) => r !== '/'),
    );
    const visited: string[] = [normalizePath(new URL(page.url()).pathname)];
    let prevTime = initial.currentTime;

    // Navigate across 10 distinct pages using client-side link clicks when present,
    // or fallback to History/SPA navigation if link is not in DOM.
    for (const route of routeSet) {
      if (visited.length >= 11) break; // initial + 10 distinct pages
      if (visited.includes(route)) continue;

      // Prefer clicking an existing <a> link so Astro ClientRouter handles it
      const link = page.locator(`a[href="${route}"], a[href="${route}/"]`).first();
      if ((await link.count()) > 0 && (await link.isVisible())) {
        await link.click();
        await page.waitForURL((url) => normalizePath(url.pathname) === route);
      } else {
        // Trigger Astro ClientRouter navigation via a temporary anchor click to test SPA transitions
        const resp = await page.request.get(route);
        if (!resp.ok()) continue;

        await page.evaluate((target) => {
          const a = document.createElement('a');
          a.href = target;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
        }, route);
        await page.waitForURL((url) => normalizePath(url.pathname) === route);
      }

      visited.push(route);

      // Let playback tick briefly so monotonic advance is measurable
      await page.waitForTimeout(200);

      await expect(miniPlayer).toBeVisible();
      const snap = await getAudioSnapshot(page);

      expect(snap.paused, `Audio paused after navigating to ${route}`).toBe(false);
      expect(snap.ended, `Audio ended unexpectedly on ${route}`).toBe(false);
      expect(
        snap.currentTime,
        `Audio currentTime reset or went backwards on ${route} (prev=${prevTime}, curr=${snap.currentTime})`,
      ).toBeGreaterThanOrEqual(prevTime);
      expect(snap.trackTitle).toBe(initial.trackTitle);
      if (initial.queueCount) {
        expect(snap.queueCount).toBe(initial.queueCount);
      }

      prevTime = snap.currentTime;
    }

    expect(
      visited.length,
      `Expected at least 11 pages visited (initial + 10 distinct), got ${visited.length}: ${visited.join(', ')}`,
    ).toBeGreaterThanOrEqual(11);

    // Test browser Back and Forward navigation
    await page.goBack();
    await page.waitForTimeout(200);
    const backSnap = await getAudioSnapshot(page);
    expect(backSnap.paused).toBe(false);
    expect(backSnap.currentTime).toBeGreaterThanOrEqual(prevTime);
    expect(backSnap.trackTitle).toBe(initial.trackTitle);
    prevTime = backSnap.currentTime;

    await page.goForward();
    await page.waitForTimeout(200);
    const forwardSnap = await getAudioSnapshot(page);
    expect(forwardSnap.paused).toBe(false);
    expect(forwardSnap.currentTime).toBeGreaterThan(initial.currentTime);
    expect(forwardSnap.currentTime).toBeGreaterThanOrEqual(prevTime);
    expect(forwardSnap.trackTitle).toBe(initial.trackTitle);
  });
});
