import { test, expect, type Page } from '@playwright/test';

interface AudioSnapshot {
  paused: boolean;
  ended: boolean;
  currentTime: number;
  src: string;
  trackTitle: string;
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

    return {
      paused: audio.paused,
      ended: audio.ended,
      currentTime: audio.currentTime,
      src: audio.currentSrc || audio.src,
      trackTitle,
    };
  });
}

test.describe('Persistent Mini-Player across Astro View Transitions', () => {
  test('player stays hidden before first play and continues playing monotonically across 10+ pages and back/forward', async ({
    page,
  }) => {
    await page.goto('/pa/');

    const miniPlayer = page.getByTestId('mini-player');
    await expect(miniPlayer).toBeHidden();

    const prePlaySrc = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      return audio?.getAttribute('src') || audio?.currentSrc || '';
    });
    expect(prePlaySrc).toBe('');

    // Go to kirtan and open a category to find a playable track
    await page.goto('/pa/kirtan');
    const firstCategory = page.getByTestId('kirtan-category').first();
    if ((await firstCategory.count()) > 0) {
      await firstCategory.click();
    }

    const playableBtn = page.locator('[data-testid="track-play-btn"]:not([disabled])').first();
    await expect(playableBtn).toBeVisible({ timeout: 10_000 });
    await playableBtn.click();

    await expect(miniPlayer).toBeVisible();
    await expect(page.getByTestId('player-skip-back-btn')).toBeVisible();
    await expect(page.getByTestId('player-skip-fwd-btn')).toBeVisible();
    await expect(page.getByTestId('player-queue-toggle')).toHaveCount(0);
    await expect(page.getByTestId('player-queue-count')).toHaveCount(0);
    await expect(page.getByTestId('player-speed-btn')).toHaveCount(0);

    // Wait for audio to actually start playing and advance past 0 (comfortable timeout for HTTPS CloudFront MP3s)
    await expect
      .poll(
        async () => {
          const snap = await getAudioSnapshot(page);
          return !snap.paused && snap.currentTime > 0.05;
        },
        { timeout: 20_000, message: 'Audio did not start playing and advance currentTime' },
      )
      .toBe(true);

    const initial = await getAudioSnapshot(page);
    expect(initial.paused).toBe(false);
    expect(initial.src).not.toBe('');

    // Wave 13: strict 1x playbackRate + ratechange guard
    const rateAfterAttempt = await page.evaluate(async () => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      if (!audio) throw new Error('player-audio missing');
      if (audio.playbackRate !== 1) throw new Error(`Expected initial playbackRate 1, got ${audio.playbackRate}`);
      audio.playbackRate = 1.5;
      await new Promise((r) => setTimeout(r, 50));
      return audio.playbackRate;
    });
    expect(rateAfterAttempt).toBe(1);

    // Candidate routes covering Punjabi and Hindi pages (no /en/, /privacy, or /search routes)
    const candidateRoutes = [
      '/pa/',
      '/pa/books',
      '/pa/books/intro',
      '/pa/books/gdms/ch01',
      '/pa/books/gdms/ch02',
      '/pa/books/gdms/ch03',
      '/pa/books/gdms/ch04',
      '/pa/books/gdms/ch05',
      '/pa/books/gdms/ch06',
      '/pa/account',
      '/hi/',
      '/hi/books',
      '/hi/books/gdms/ch01',
      '/hi/books/gdms/ch02',
      '/hi/kirtan',
    ];

    const discoveredLinks = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      return anchors
        .map((a) => a.getAttribute('href') || '')
        .filter(
          (href) =>
            (href.startsWith('/pa') || href.startsWith('/hi')) &&
            !href.startsWith('//'),
        );
    });

    const normalizePath = (p: string) => p.replace(/\/+$/, '') || '/';
    const routeSet = new Set<string>(
      [...discoveredLinks, ...candidateRoutes]
        .map((r) => normalizePath(r.split('?')[0].split('#')[0]))
        .filter((r) => r !== '/' && !r.startsWith('/en')),
    );
    const visited: string[] = [normalizePath(new URL(page.url()).pathname)];
    let prevTime = initial.currentTime;

    for (const route of routeSet) {
      if (visited.length >= 11) break; // initial + 10 distinct pages
      if (visited.includes(route)) continue;

      const link = page.locator(`a[href="${route}"], a[href="${route}/"]`).first();
      if ((await link.count()) > 0 && (await link.isVisible())) {
        await link.click();
        await page.waitForURL((url) => normalizePath(url.pathname) === route);
      } else {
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
      await page.waitForTimeout(200);

      await expect(miniPlayer).toBeVisible();
    await expect(page.getByTestId('player-skip-back-btn')).toBeVisible();
    await expect(page.getByTestId('player-skip-fwd-btn')).toBeVisible();
    await expect(page.getByTestId('player-queue-toggle')).toHaveCount(0);
    await expect(page.getByTestId('player-queue-count')).toHaveCount(0);
    await expect(page.getByTestId('player-speed-btn')).toHaveCount(0);
      const snap = await getAudioSnapshot(page);

      expect(snap.paused, `Audio paused after navigating to ${route}`).toBe(false);
      expect(snap.ended, `Audio ended unexpectedly on ${route}`).toBe(false);
      expect(
        snap.currentTime,
        `Audio currentTime reset or went backwards on ${route} (prev=${prevTime}, curr=${snap.currentTime})`,
      ).toBeGreaterThanOrEqual(prevTime);
      expect(snap.src).toBe(initial.src);
      expect(snap.trackTitle.length).toBeGreaterThan(0);
      if (route.startsWith('/pa')) {
        expect(snap.trackTitle).toBe(initial.trackTitle);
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
    expect(backSnap.src).toBe(initial.src);
    prevTime = backSnap.currentTime;

    await page.goForward();
    await page.waitForTimeout(200);
    const forwardSnap = await getAudioSnapshot(page);
    expect(forwardSnap.paused).toBe(false);
    expect(forwardSnap.currentTime).toBeGreaterThan(initial.currentTime);
    expect(forwardSnap.currentTime).toBeGreaterThanOrEqual(prevTime);
    expect(forwardSnap.src).toBe(initial.src);
  });

  test('Wave 16 & 22: YouTube links auto-pause audio, auto-open embed, enforce two-way pause & captions off, and close button dismisses Mini-Player', async ({
    page,
  }) => {
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    await page.waitForLoadState('networkidle');

    const ytRow = page
      .getByTestId('track-row')
      .filter({ has: page.getByTestId('track-youtube-link') })
      .first();
    await expect(ytRow).toBeVisible();

    await ytRow.getByTestId('track-play-btn').click();
    const miniPlayer = page.getByTestId('mini-player');
    await expect(miniPlayer).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).paused, { timeout: 20_000 })
      .toBe(false);

    // 1. Clicking compact track-youtube-link auto-pauses audio, navigates to ?video=1#video, and auto-mounts YouTube iframe
    await ytRow.getByTestId('track-youtube-link').click();
    await expect(page).toHaveURL(/\/pa\/kirtan\/track\/.+\?video=1#video$/);
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(true);

    const compactIframe = page.getByTestId('track-youtube-embed').locator('iframe');
    await expect(compactIframe).toBeVisible();
    const compactSrc = (await compactIframe.getAttribute('src')) ?? '';
    expect(compactSrc).toContain('cc_load_policy=0');
    expect(compactSrc).toContain('enablejsapi=1');

    // 2. Go back, expand the same row, resume audio, click track-expanded-youtube-link -> auto-pauses & opens embed
    await page.goBack();
    await expect(page).toHaveURL(/\/pa\/kirtan\/gurmat-vichar-dr-kartar-singh-ji/);
    const ytRowBack = page
      .getByTestId('track-row')
      .filter({ has: page.getByTestId('track-youtube-link') })
      .first();
    await ytRowBack.locator('.track-row__summary').first().click();
    await expect(ytRowBack.getByTestId('track-row-details')).toBeVisible();

    const playBtn = page.getByTestId('player-play-btn');
    await playBtn.click();
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(false);

    await ytRowBack.getByTestId('track-expanded-youtube-link').click();
    await expect(page).toHaveURL(/\/pa\/kirtan\/track\/.+\?video=1#video$/);
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(true);

    const detailIframe = page.getByTestId('track-youtube-embed').locator('iframe');
    await expect(detailIframe).toBeVisible();

    // 3. Wave 22 Two-Way Mutual Pause: Audio -> YouTube pauseVideo
    await playBtn.click();
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(false);
    await expect
      .poll(async () =>
        page.evaluate(
          () => (document.querySelector('.yt-facade__iframe') as HTMLElement | null)?.dataset.ytLastCommand ?? '',
        ),
      )
      .toBe('pauseVideo');

    // 4. Wave 22 Two-Way Mutual Pause: YouTube PLAYING -> Audio pauses & captions disabled
    await page.evaluate(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://www.youtube-nocookie.com',
          data: JSON.stringify({ event: 'onStateChange', info: 1 }),
        }),
      );
    });
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(true);
    const ytCaptionsDisabled = await page.evaluate(
      () => (document.querySelector('.yt-facade__iframe') as HTMLElement | null)?.dataset.ytCaptionsDisabled ?? '',
    );
    expect(ytCaptionsDisabled).toBe('1');

    // 5. Resume audio, click player-close-btn -> stops, clears src & storage, hides bar across reload
    await playBtn.click();
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(false);

    await page.getByTestId('player-close-btn').click();
    await expect(miniPlayer).toBeHidden();

    const afterDismiss = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      return {
        paused: audio?.paused ?? true,
        srcAttr: audio?.getAttribute('src') ?? null,
        storedV3: localStorage.getItem('gs_player_state_v3'),
      };
    });
    expect(afterDismiss.paused).toBe(true);
    expect(afterDismiss.srcAttr === null || afterDismiss.srcAttr === '').toBe(true);
    expect(afterDismiss.storedV3).toBeNull();

    await page.reload();
    await expect(miniPlayer).toBeHidden();
  });

  test('Wave 18: YouTube-style Speaker/Mute, hover-expanding volume slider without button shift, and ↺15/↻15 icons', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');

    const playRow0 = page.locator('[data-testid="track-play-btn"]:not([disabled])').first();
    await expect(playRow0).toBeVisible({ timeout: 10_000 });
    await playRow0.click();

    const miniPlayer = page.getByTestId('mini-player');
    await expect(miniPlayer).toBeVisible();

    await expect(page.locator('[data-testid="player-skip-back-btn"] svg')).toBeVisible();
    await expect(page.locator('[data-testid="player-skip-fwd-btn"] svg')).toBeVisible();
    const muteBtn = page.getByTestId('player-mute-btn');
    await expect(muteBtn).toBeVisible();

    const highIcon = page.locator('[data-volume-icon="high"]');
    const lowIcon = page.locator('[data-volume-icon="low"]');
    const mutedIcon = page.locator('[data-volume-icon="muted"]');
    await expect(highIcon).toBeVisible();
    await expect(mutedIcon).toBeHidden();

    const playBtn = page.getByTestId('player-play-btn');
    const volumeWrap = page.getByTestId('player-volume-wrap');
    const volumeGroup = page.getByTestId('player-volume-group');

    const playBoxBefore = await playBtn.boundingBox();
    const muteBoxBefore = await muteBtn.boundingBox();
    const wrapBoxBefore = await volumeWrap.boundingBox();
    expect(playBoxBefore).not.toBeNull();
    expect(muteBoxBefore).not.toBeNull();
    expect(wrapBoxBefore).not.toBeNull();
    expect(wrapBoxBefore!.width).toBeLessThan(2);

    await volumeGroup.hover();
    await page.waitForTimeout(260);

    const wrapBoxAfter = await volumeWrap.boundingBox();
    const playBoxAfter = await playBtn.boundingBox();
    const muteBoxAfter = await muteBtn.boundingBox();
    expect(wrapBoxAfter!.width).toBeGreaterThanOrEqual(60);
    expect(Math.abs(muteBoxAfter!.x - muteBoxBefore!.x)).toBeLessThan(1);
    expect(Math.abs(playBoxAfter!.x - playBoxBefore!.x)).toBeLessThan(1);

    const volumeSlider = page.getByTestId('player-volume-slider');
    await volumeSlider.evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '0.3';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const afterLowVol = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      const raw = localStorage.getItem('gs_player_state_v3');
      const parsed = raw ? (JSON.parse(raw) as { volume?: number; muted?: boolean }) : null;
      return {
        volume: audio?.volume ?? -1,
        storedVolume: parsed?.volume ?? -1,
      };
    });
    expect(afterLowVol.volume).toBeCloseTo(0.3, 2);
    expect(afterLowVol.storedVolume).toBeCloseTo(0.3, 2);
    await expect(lowIcon).toBeVisible();
    await expect(highIcon).toBeHidden();
    await expect(mutedIcon).toBeHidden();

    await muteBtn.click();
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(mutedIcon).toBeVisible();
    const mutedState = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      const slider = document.querySelector('[data-testid="player-volume-slider"]') as HTMLInputElement | null;
      return { muted: audio?.muted ?? false, sliderValue: slider?.value ?? '' };
    });
    expect(mutedState.muted).toBe(true);
    expect(Number(mutedState.sliderValue)).toBe(0);

    await muteBtn.click();
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(lowIcon).toBeVisible();
    const unmutedState = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      return { muted: audio?.muted ?? true, volume: audio?.volume ?? -1 };
    });
    expect(unmutedState.muted).toBe(false);
    expect(unmutedState.volume).toBeCloseTo(0.3, 2);

    await page.keyboard.press('m');
    expect(
      await page.evaluate(() => (document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement).muted),
    ).toBe(true);

    await page.keyboard.press('m');
    expect(
      await page.evaluate(() => (document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement).muted),
    ).toBe(false);
  });

  test('Mobile 390x844: Kirtan title is "Kirtan" and audio seeker is visible, draggable, and seeks accurately', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/pa/kirtan');

    // Page title is "Kirtan" (not "Kirtan Archive")
    await expect(page.locator('h1').first()).toBeVisible();
    expect((await page.locator('h1').first().innerText()).trim()).toBe('Kirtan');

    await page.goto('/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji');
    const playRow0 = page.locator('[data-testid="track-play-btn"]:not([disabled])').first();
    await expect(playRow0).toBeVisible({ timeout: 10_000 });
    await playRow0.click();

    const miniPlayer = page.getByTestId('mini-player');
    await expect(miniPlayer).toBeVisible();

    const seek = page.getByTestId('player-seek');
    const currentTimeEl = page.getByTestId('player-current-time');
    const durationEl = page.getByTestId('player-duration');
    await expect(seek).toBeVisible();
    await expect(currentTimeEl).toBeVisible();
    await expect(durationEl).toBeVisible();

    // Wait until audio metadata loads duration > 0
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
            return Number.isFinite(audio?.duration) ? audio!.duration : 0;
          }),
        { timeout: 15_000 },
      )
      .toBeGreaterThan(0);

    const seekBox = await seek.boundingBox();
    const playerBox = await miniPlayer.boundingBox();
    expect(seekBox).not.toBeNull();
    expect(playerBox).not.toBeNull();
    expect(seekBox!.width).toBeGreaterThanOrEqual(200);
    expect(seekBox!.height).toBeGreaterThanOrEqual(32);
    expect(playerBox!.height).toBeLessThanOrEqual(115);

    // Drag across the seek track from 20% to 60% and verify audio seeks near 60%
    const startX = seekBox!.x + seekBox!.width * 0.2;
    const endX = seekBox!.x + seekBox!.width * 0.6;
    const centerY = seekBox!.y + seekBox!.height / 2;

    await page.mouse.move(startX, centerY);
    await page.mouse.down();
    await expect(page.locator('.mini-player__progress-wrap')).toHaveClass(/is-seeking/);
    await page.mouse.move(endX, centerY, { steps: 6 });
    await page.mouse.up();

    const afterSeek = await page.evaluate(() => {
      const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
      const input = document.querySelector('[data-testid="player-seek"]') as HTMLInputElement | null;
      const dur = audio?.duration || 0;
      const cur = audio?.currentTime || 0;
      return {
        ratio: dur > 0 ? cur / dur : 0,
        progressVar: input?.style.getPropertyValue('--progress') || '',
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });

    expect(afterSeek.ratio).toBeGreaterThan(0.45);
    expect(afterSeek.ratio).toBeLessThan(0.75);
    expect(afterSeek.progressVar).toMatch(/%$/);
    expect(afterSeek.scrollWidth).toBeLessThanOrEqual(afterSeek.innerWidth + 1);
  });
});
