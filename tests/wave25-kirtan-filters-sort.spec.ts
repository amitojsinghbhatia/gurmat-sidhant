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

test.describe('Wave 25 & 28: Collapsible Filter Toolbox & Clickable Sort Headers', () => {
  test('Collapsible Filter Toolbox starts hidden, shows active badge, and Starred filter updates live', async ({
    page,
  }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    const toolbox = page.getByTestId('kirtan-filter-toolbox');
    const toggle = page.getByTestId('kirtan-filter-toggle');
    const badge = page.getByTestId('kirtan-filter-badge');

    await expect(toolbox).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(badge).toBeHidden();
    await expect(page.getByTestId('kirtan-sort-select')).toHaveCount(0);
    await expect(page.getByTestId('kirtan-sort-dir')).toHaveCount(0);

    const rows = page.getByTestId('track-row');
    await expect(rows).toHaveCount(38);

    await rows.nth(0).locator('.track-row__summary').getByTestId('bookmark-btn').click();
    await rows.nth(2).locator('.track-row__summary').getByTestId('bookmark-btn').click();

    await toggle.click();
    await expect(toolbox).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const starredBtn = page.getByTestId('filter-starred');
    await starredBtn.click();
    await expect(starredBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('kirtan-filter-count')).toContainText(/2\s+of\s+38/i);
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('1');

    // Close via close button -> badge remains visible
    await page.getByTestId('kirtan-filter-toolbox-close').click();
    await expect(toolbox).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('1');

    // Reopen, unstar one live while filter is active -> immediately updates to 1 visible
    await toggle.click();
    await expect(toolbox).toBeVisible();
    await rows.nth(0).locator('.track-row__summary').getByTestId('bookmark-btn').click();
    await expect(page.getByTestId('kirtan-filter-count')).toContainText(/1\s+of\s+38/i);
    expect(await getVisibleTrackMeta(page)).toHaveLength(1);

    // Close via Escape (with focus inside toolbox) -> toolbox hides, badge stays visible
    await starredBtn.focus();
    await page.keyboard.press('Escape');
    await expect(toolbox).toBeHidden();
    await expect(badge).toBeVisible();

    // Reopen & toggle Starred off -> all 38 visible, badge hidden
    await toggle.click();
    await starredBtn.click();
    await expect(starredBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(badge).toBeHidden();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
  });

  test('Video filter segments filter exact has-video rows and restore all', async ({ page }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await page.getByTestId('kirtan-filter-toggle').click();
    await expect(page.getByTestId('kirtan-filter-toolbox')).toBeVisible();

    await page.getByTestId('filter-video-yes').click();
    let visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(29);
    expect(visible.every((r) => r.hasVideo === '1')).toBe(true);
    await expect(page.getByTestId('kirtan-filter-badge')).toHaveText('1');

    await page.getByTestId('filter-video-no').click();
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(9);
    expect(visible.every((r) => r.hasVideo === '0')).toBe(true);

    await page.getByTestId('filter-video-all').click();
    visible = await getVisibleTrackMeta(page);
    expect(visible).toHaveLength(38);
    await expect(page.getByTestId('kirtan-filter-badge')).toBeHidden();
  });

  test('Duration presets, custom dual-thumb slider, combined AND filters, and all 3 reset buttons work', async ({
    page,
  }) => {
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await page.getByTestId('kirtan-filter-toggle').click();
    await expect(page.getByTestId('kirtan-filter-toolbox')).toBeVisible();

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

    // Reset via kirtan-toolbox-reset
    await page.getByTestId('kirtan-toolbox-reset').click();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
    await expect(customPanel).toBeHidden();
    await expect(page.getByTestId('kirtan-filter-badge')).toBeHidden();

    // Combined AND (video + duration) -> badge = 2 -> reset via kirtan-filters-reset
    await page.getByTestId('filter-video-yes').click();
    await page.getByTestId('filter-dur-hour').click();
    await expect(page.getByTestId('kirtan-filter-badge')).toHaveText('2');
    await page.getByTestId('kirtan-filters-reset').click();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
    await expect(page.getByTestId('kirtan-filter-badge')).toBeHidden();

    // Combined AND (text + video + duration) -> empty state -> empty-clear resets all
    await page.getByTestId('filter-video-no').click();
    await page.getByTestId('filter-dur-short').click();
    await page.getByTestId('kirtan-filter').fill('zzzzzznonexistenttrack');
    expect(await getVisibleTrackMeta(page)).toHaveLength(0);

    const emptyClear = page.getByTestId('kirtan-filter-empty-clear');
    await expect(emptyClear).toBeVisible();
    await emptyClear.click();
    expect(await getVisibleTrackMeta(page)).toHaveLength(38);
    await expect(page.getByTestId('kirtan-filter-badge')).toBeHidden();
  });

  test('Always-visible 3-state clickable sort headers (Title, Duration, Last Listened) + Strict UI sync without Firebase', async ({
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

    const header = page.getByTestId('track-list-header');
    const sortTitle = page.getByTestId('sort-col-title');
    const sortLastListened = page.getByTestId('sort-col-last-listened');
    const sortDuration = page.getByTestId('sort-col-duration');

    await expect(header).toBeVisible();
    await expect(sortTitle).toBeVisible();
    await expect(sortLastListened).toBeVisible();
    await expect(sortDuration).toBeVisible();

    const initialMeta = await getVisibleTrackMeta(page);
    expect(initialMeta).toHaveLength(38);
    expect(initialMeta.map((r) => r.origIndex)).toEqual(Array.from({ length: 38 }, (_, i) => i));

    // Title 3-state cycle: none -> asc -> desc -> none
    await sortTitle.click();
    await expect(sortTitle).toHaveAttribute('data-sort-state', 'asc');
    await expect(sortTitle.locator('..')).toHaveAttribute('aria-sort', 'ascending');
    const titleAsc = await getVisibleTrackMeta(page);
    const sortedAsc = [...titleAsc.map((r) => r.titleRoman)].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    );
    expect(titleAsc.map((r) => r.titleRoman)).toEqual(sortedAsc);

    // Switch to Strict Punjabi UI while sorted by Title -> header label updates to Gurmukhi & re-sorts
    await page.getByTestId('settings-popover-btn').click();
    await page.getByTestId('ui-mode-strict').click();
    await expect(sortTitle).toContainText(/[\u0A00-\u0A7F]/);

    await page.getByTestId('ui-mode-simple').click();
    await page.getByTestId('settings-popover-btn').click();

    await sortTitle.click();
    await expect(sortTitle).toHaveAttribute('data-sort-state', 'desc');
    await expect(sortTitle.locator('..')).toHaveAttribute('aria-sort', 'descending');
    const titleDesc = await getVisibleTrackMeta(page);
    expect(titleDesc.map((r) => r.id)).toEqual([...titleAsc.map((r) => r.id)].reverse());

    await sortTitle.click();
    await expect(sortTitle).toHaveAttribute('data-sort-state', 'none');
    await expect(sortTitle.locator('..')).toHaveAttribute('aria-sort', 'none');
    const backDefault1 = await getVisibleTrackMeta(page);
    expect(backDefault1.map((r) => r.origIndex)).toEqual(Array.from({ length: 38 }, (_, i) => i));

    // Switching directly from Title to Duration resets Title to none
    await sortTitle.click();
    await expect(sortTitle).toHaveAttribute('data-sort-state', 'asc');

    await sortDuration.click();
    await expect(sortTitle).toHaveAttribute('data-sort-state', 'none');
    await expect(sortTitle.locator('..')).toHaveAttribute('aria-sort', 'none');
    await expect(sortDuration).toHaveAttribute('data-sort-state', 'asc');
    await expect(sortDuration.locator('..')).toHaveAttribute('aria-sort', 'ascending');
    const durAsc = await getVisibleTrackMeta(page);
    for (let i = 1; i < durAsc.length; i++) {
      expect(durAsc[i].durationSec).toBeGreaterThanOrEqual(durAsc[i - 1].durationSec);
    }

    await sortDuration.click();
    await expect(sortDuration).toHaveAttribute('data-sort-state', 'desc');
    await expect(sortDuration.locator('..')).toHaveAttribute('aria-sort', 'descending');
    const durDesc = await getVisibleTrackMeta(page);
    for (let i = 1; i < durDesc.length; i++) {
      expect(durDesc[i].durationSec).toBeLessThanOrEqual(durDesc[i - 1].durationSec);
    }

    await sortDuration.click();
    await expect(sortDuration).toHaveAttribute('data-sort-state', 'none');
    await expect(sortDuration.locator('..')).toHaveAttribute('aria-sort', 'none');

    // Last Listened 3-state cycle (seeded localStorage history, 0 Firebase requests): none -> desc -> asc -> none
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

    await sortLastListened.click();
    await expect(sortLastListened).toHaveAttribute('data-sort-state', 'desc');
    await expect(sortLastListened.locator('..')).toHaveAttribute('aria-sort', 'descending');
    const listenedDesc = await getVisibleTrackMeta(page);
    expect(listenedDesc[0].id).toBe(newerId);
    expect(listenedDesc[1].id).toBe(olderId);
    const restDesc = listenedDesc.slice(2).map((r) => r.origIndex);
    expect(restDesc).toEqual([...restDesc].sort((a, b) => a - b));

    await sortLastListened.click();
    await expect(sortLastListened).toHaveAttribute('data-sort-state', 'asc');
    await expect(sortLastListened.locator('..')).toHaveAttribute('aria-sort', 'ascending');
    const listenedAsc = await getVisibleTrackMeta(page);
    expect(listenedAsc[0].id).toBe(olderId);
    expect(listenedAsc[1].id).toBe(newerId);
    const restAsc = listenedAsc.slice(2).map((r) => r.origIndex);
    expect(restAsc).toEqual([...restAsc].sort((a, b) => a - b));

    await sortLastListened.click();
    await expect(sortLastListened).toHaveAttribute('data-sort-state', 'none');
    await expect(sortLastListened.locator('..')).toHaveAttribute('aria-sort', 'none');
    const backDefault2 = await getVisibleTrackMeta(page);
    expect(backDefault2.map((r) => r.origIndex)).toEqual(Array.from({ length: 38 }, (_, i) => i));

    expect(firebaseRequests).toEqual([]);
  });

  test('Mobile 390x844 keeps sort header visible with zero overflow (toolbox closed and open with Custom slider)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('track-list-header')).toBeVisible();
    let overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);

    await page.getByTestId('kirtan-filter-toggle').click();
    await expect(page.getByTestId('kirtan-filter-toolbox')).toBeVisible();
    await page.getByTestId('filter-dur-custom').click();
    await expect(page.getByTestId('filter-dur-custom-panel')).toBeVisible();

    overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
  });
});
