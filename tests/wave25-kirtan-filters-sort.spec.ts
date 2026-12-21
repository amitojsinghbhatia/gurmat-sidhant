import { test, expect, type Page } from '@playwright/test';

const CATEGORY_URL = '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji';

async function getVisibleTrackMeta(page: Page) {
  return page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('[data-testid="track-row"]')) as HTMLElement[];
    return rows
      .filter((r) => !r.hidden && getComputedStyle(r).display !== 'none')
      .map((r) => ({
        id: r.dataset.trackId ?? '',
        durationSec: Number(r.dataset.trackDuration ?? '0'),
        origIndex: Number(r.dataset.origIndex ?? '-1'),
        hasVideo: r.dataset.hasVideo ?? '',
        titleRoman: r.dataset.titleRoman ?? '',
        titleText: r.querySelector('.track-row__title')?.textContent?.trim() ?? '',
      }));
  });
}

test.describe('Wave 25: Kirtan List Filters & Sorting', () => {
  test('Starred filter toggles, updates live on unstar, and restores all tracks', async ({ page }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    const rows = page.getByTestId('track-row');
    await expect(rows).toHaveCount(38);

    await rows.nth(0).locator('.track-row__summary').getByTestId('bookmark-btn').click();
    await rows.nth(2).locator('.track-row__summary').getByTestId('bookmark-btn').click();

    const starredBtn = page.getByTestId('filter-starred');
    await starredBtn.click();
    await expect(starredBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('kirtan-filter-count')).toContainText(/2\s+of\s+38/i);

    let visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(2);

    // Unstar one live while filter is active -> immediately updates to 1 visible
    await rows.nth(0).locator('.track-row__summary').getByTestId('bookmark-btn').click();
    await expect(page.getByTestId('kirtan-filter-count')).toContainText(/1\s+of\s+38/i);
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(1);

    // Toggle off -> all 38 visible
    await starredBtn.click();
    await expect(starredBtn).toHaveAttribute('aria-pressed', 'false');
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(38);
  });

  test('Video filter segments filter exact has-video rows and restore all', async ({ page }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await page.getByTestId('filter-video-yes').click();
    let visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(29);
    expect(visible.every((r) => r.hasVideo === '1')).toBe(true);

    await page.getByTestId('filter-video-no').click();
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(9);
    expect(visible.every((r) => r.hasVideo === '0')).toBe(true);

    await page.getByTestId('filter-video-all').click();
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(38);
  });

  test('Duration presets, custom dual-thumb slider, combined AND filters, and reset/empty-clear work', async ({
    page,
  }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    // Presets
    await page.getByTestId('filter-dur-short').click();
    const shortRows = await getVisibleTrackMeta(page);
    expect(shortRows.length).toBeGreaterThan(0);
    expect(shortRows.every((r) => r.durationSec > 0 && r.durationSec < 2700)).toBe(true);

    await page.getByTestId('filter-dur-hour').click();
    const hourRows = await getVisibleTrackMeta(page);
    expect(hourRows.length).toBeGreaterThan(0);
    expect(hourRows.every((r) => r.durationSec >= 2700 && r.durationSec <= 4200)).toBe(true);

    await page.getByTestId('filter-dur-full').click();
    const fullRows = await getVisibleTrackMeta(page);
    expect(fullRows.length).toBeGreaterThan(0);
    expect(fullRows.every((r) => r.durationSec > 4200)).toBe(true);

    expect(shortRows.length + hourRows.length + fullRows.length).toBe(38);

    // Custom dual-thumb slider
    await page.getByTestId('filter-dur-custom').click();
    const customPanel = page.getByTestId('filter-dur-custom-panel');
    await expect(customPanel).toBeVisible();

    const minSlider = page.getByTestId('filter-dur-min');
    const maxSlider = page.getByTestId('filter-dur-max');

    await minSlider.evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '20';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await maxSlider.evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '50';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    await expect(customPanel).toContainText(/20m\s*[–-]\s*50m/);
    const customRows = await getVisibleTrackMeta(page);
    expect(customRows.length).toBeGreaterThan(0);
    expect(customRows.every((r) => r.durationSec >= 1200 && r.durationSec <= 3000)).toBe(true);

    // Clamping: setting min above max (60 > 50) clamps min to <= max
    await minSlider.evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '60';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const clampedMin = Number(await minSlider.inputValue());
    const currentMax = Number(await maxSlider.inputValue());
    expect(clampedMin).toBeLessThanOrEqual(currentMax);

    // Reset via kirtan-filters-reset
    await page.getByTestId('kirtan-filters-reset').click();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
    await expect(customPanel).toBeHidden();

    // Combined AND filtering (text + video + duration) -> empty state -> empty-clear resets all
    await page.getByTestId('filter-video-no').click();
    await page.getByTestId('filter-dur-short').click();
    await page.getByTestId('kirtan-filter').fill('zzzzzznonexistenttrack');
    expect(await getVisibleTrackMeta(page)).toHaveLength(0);

    const emptyClear = page.getByTestId('kirtan-filter-empty-clear');
    await expect(emptyClear).toBeVisible();
    await emptyClear.click();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
  });

  test('Sorting by Title, Duration, Last Listened, Default + Strict UI sync works without Firebase', async ({
    page,
  }) => {
    const firebaseRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('firestore.googleapis.com') || req.url().includes('identitytoolkit')) {
        firebaseRequests.push(req.url());
      }
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    // Read two real track IDs for Last Listened seeding later
    const initialMeta = await getVisibleTrackMeta(page);
    expect(initialMeta).toHaveLength(38);
    expect(initialMeta.map((r) => r.origIndex)).toEqual(Array.from({ length: 38 }, (_, i) => i));

    const sortSelect = page.getByTestId('kirtan-sort-select');
    const sortDir = page.getByTestId('kirtan-sort-dir');
    await expect(sortDir).toBeHidden();

    // Title asc & desc
    await sortSelect.selectOption('title');
    await expect(sortDir).toBeVisible();
    const titleAsc = await getVisibleTrackMeta(page);
    const sortedAsc = [...titleAsc.map((r) => r.titleRoman)].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    );
    expect(titleAsc.map((r) => r.titleRoman)).toEqual(sortedAsc);

    await sortDir.click();
    const titleDesc = await getVisibleTrackMeta(page);
    expect(titleDesc.map((r) => r.id)).toEqual([...titleAsc.map((r) => r.id)].reverse());

    // Switch to Strict Punjabi UI -> <select> option text updates to Punjabi and sorts cleanly
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-strict').click();
    const strictOptionText = await sortSelect.locator('option[value="title"]').textContent();
    expect(strictOptionText).toMatch(/[\u0A00-\u0A7F]/);

    // Switch back to Simple UI
    await page.getByTestId('ui-mode-simple').click();
    await page.getByTestId('settings-popover-btn').click();

    // Duration asc & desc
    await sortSelect.selectOption('duration');
    await expect(sortDir).toHaveAttribute('data-dir', 'asc');
    const durAsc = await getVisibleTrackMeta(page);
    for (let i = 1; i < durAsc.length; i++) {
      expect(durAsc[i].durationSec).toBeGreaterThanOrEqual(durAsc[i - 1].durationSec);
    }

    await sortDir.click();
    await expect(sortDir).toHaveAttribute('data-dir', 'desc');
    const durDesc = await getVisibleTrackMeta(page);
    for (let i = 1; i < durDesc.length; i++) {
      expect(durDesc[i].durationSec).toBeLessThanOrEqual(durDesc[i - 1].durationSec);
    }

    // Last Listened (seed gs_history_v1 for 2 tracks while staying anonymous)
    const olderId = initialMeta[5].id;
    const newerId = initialMeta[12].id;
    await page.evaluate(
      ({ older, newer }) => {
        const now = Date.now();
        localStorage.setItem(
          'gs_history_v1',
          JSON.stringify([
            {
              id: `recording:${older}`,
              itemType: 'recording',
              title: 'Older',
              url: '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji',
              listened: true,
              positionSec: 120,
              durationSec: 600,
              lastListenedAt: now - 60_000,
            },
            {
              id: `recording:${newer}`,
              itemType: 'recording',
              title: 'Newer',
              url: '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji',
              listened: false,
              positionSec: 60,
              durationSec: 600,
              lastListenedAt: now,
            },
          ]),
        );
      },
      { older: olderId, newer: newerId },
    );

    await sortSelect.selectOption('last-listened');
    await expect(sortDir).toHaveAttribute('data-dir', 'desc');
    const listenedDesc = await getVisibleTrackMeta(page);
    expect(listenedDesc[0].id).toBe(newerId);
    expect(listenedDesc[1].id).toBe(olderId);
    // Remaining never-listened tracks keep default origIndex order
    const restDesc = listenedDesc.slice(2).map((r) => r.origIndex);
    expect(restDesc).toEqual([...restDesc].sort((a, b) => a - b));

    await sortDir.click();
    await expect(sortDir).toHaveAttribute('data-dir', 'asc');
    const listenedAsc = await getVisibleTrackMeta(page);
    expect(listenedAsc[0].id).toBe(olderId);
    expect(listenedAsc[1].id).toBe(newerId);
    const restAsc = listenedAsc.slice(2).map((r) => r.origIndex);
    expect(restAsc).toEqual([...restAsc].sort((a, b) => a - b));

    // Default restores original order and hides direction button
    await sortSelect.selectOption('default');
    await expect(sortDir).toBeHidden();
    const backDefault = await getVisibleTrackMeta(page);
    expect(backDefault.map((r) => r.origIndex)).toEqual(Array.from({ length: 38 }, (_, i) => i));

    expect(firebaseRequests).toEqual([]);
  });

  test('Mobile 390x844 with Custom duration slider open has zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await page.getByTestId('filter-dur-custom').click();
    await expect(page.getByTestId('filter-dur-custom-panel')).toBeVisible();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
  });
});
