import { test, expect, type Page } from '@playwright/test';

const TRACK_PA = '/pa/kirtan/track/2c55c416-f89e-4f73-9d40-3d862ca76df1';
const TRACK_HI = '/hi/kirtan/track/2c55c416-f89e-4f73-9d40-3d862ca76df1';

async function isAudioPaused(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const audio = document.querySelector('[data-testid="player-audio"]') as HTMLAudioElement | null;
    return audio?.paused ?? true;
  });
}

test.describe('Wave 27: Track Detail Play/Pause Bidirectional Sync & Bookmark Removal', () => {
  test('Bookmark button is removed from Track Detail in both pa and hi', async ({ page }) => {
    await page.goto(TRACK_PA);
    await expect(page.getByTestId('bookmark-btn')).toHaveCount(0);

    await page.goto(TRACK_HI);
    await expect(page.getByTestId('bookmark-btn')).toHaveCount(0);
  });

  test('Full bidirectional Play/Pause sync with Mini-Player, navigation, and YouTube facade without width shift', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(TRACK_PA);
    await page.waitForLoadState('networkidle');

    const trackBtn = page.getByTestId('track-play-btn');
    const playLabel = trackBtn.locator('[data-track-play-label]');
    const pauseLabel = trackBtn.locator('[data-track-pause-label]');
    const miniPlayer = page.getByTestId('mini-player');
    const miniPlayBtn = page.getByTestId('player-play-btn');
    const miniCloseBtn = page.getByTestId('player-close-btn');

    // Initial state: Play visible, Pause hidden, aria-pressed="false"
    await expect(trackBtn).toBeVisible();
    await expect(playLabel).toBeVisible();
    await expect(playLabel).toContainText(/Play/i);
    await expect(pauseLabel).toBeHidden();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(trackBtn).not.toHaveClass(/is-playing/);

    const initialBox = await trackBtn.boundingBox();
    expect(initialBox).not.toBeNull();

    // 1. Click track-play-btn -> plays audio, flips to Pause, 0px width shift
    await trackBtn.click();
    await expect.poll(() => isAudioPaused(page), { timeout: 20_000 }).toBe(false);
    await expect(pauseLabel).toBeVisible();
    await expect(pauseLabel).toContainText(/Pause/i);
    await expect(playLabel).toBeHidden();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(trackBtn).toHaveClass(/is-playing/);

    const playingBox = await trackBtn.boundingBox();
    expect(playingBox).not.toBeNull();
    expect(Math.abs(playingBox!.width - initialBox!.width)).toBeLessThanOrEqual(1);

    // 2. Click track-play-btn again -> pauses audio, flips back to Play
    await trackBtn.click();
    await expect.poll(() => isAudioPaused(page)).toBe(true);
    await expect(playLabel).toBeVisible();
    await expect(pauseLabel).toBeHidden();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(trackBtn).not.toHaveClass(/is-playing/);

    // 3. Mini-Player Play -> resumes audio & flips Track Detail button to Pause
    await miniPlayBtn.click();
    await expect.poll(() => isAudioPaused(page), { timeout: 20_000 }).toBe(false);
    await expect(pauseLabel).toBeVisible();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'true');

    // 4. Mini-Player Pause -> pauses audio & flips Track Detail button to Play
    await miniPlayBtn.click();
    await expect.poll(() => isAudioPaused(page)).toBe(true);
    await expect(playLabel).toBeVisible();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');

    // 5. Resume playback, then close Mini-Player -> hides Mini-Player & flips Track Detail to Play
    await miniPlayBtn.click();
    await expect.poll(() => isAudioPaused(page), { timeout: 20_000 }).toBe(false);
    await miniCloseBtn.click();
    await expect(miniPlayer).toBeHidden();
    await expect(playLabel).toBeVisible();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');

    // 6. Play track again, navigate to Next Track -> other track shows Play; navigate Back -> shows Pause
    await trackBtn.click();
    await expect.poll(() => isAudioPaused(page), { timeout: 20_000 }).toBe(false);
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'true');

    const nextLink = page.locator('.chapter-nav__link--next').first();
    await expect(nextLink).toBeVisible();
    await nextLink.click();
    await expect(page).not.toHaveURL(TRACK_PA);

    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(playLabel).toBeVisible();
    await expect(pauseLabel).toBeHidden();

    const prevLink = page.locator('.chapter-nav__link--prev').first();
    await expect(prevLink).toBeVisible();
    await prevLink.click();
    await expect(page).toHaveURL(new RegExp(`${TRACK_PA}/?$`));

    await expect(trackBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(pauseLabel).toBeVisible();
    await expect(playLabel).toBeHidden();

    // 7. Click YouTube facade -> pauses audio & flips Track Detail button to Play
    const ytFacadeBtn = page.getByTestId('track-youtube-embed').locator('button').first();
    await expect(ytFacadeBtn).toBeVisible();
    await ytFacadeBtn.click();
    await expect.poll(() => isAudioPaused(page)).toBe(true);
    await expect(playLabel).toBeVisible();
    await expect(pauseLabel).toBeHidden();
    await expect(trackBtn).toHaveAttribute('aria-pressed', 'false');
  });
});
