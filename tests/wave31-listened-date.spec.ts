import { test, expect } from '@playwright/test';

const CATEGORY_URL = '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji';

function formatLocalDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

test.describe('Wave 31: Listened Today, Confirmed Mark/Unmark & Custom Edit Date', () => {
  test('Signed-in Mark Listened, Edit Date, Listened Today, and Unmark confirmation flows', async ({
    page,
  }) => {
    test.skip(Boolean(process.env.BASE_URL), 'Signed-in local simulation runs in non-Firebase CI mode');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem('gs_auth_hint', '1');
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    const firstRow = page.getByTestId('track-row').first();
    await firstRow.locator('.track-row__summary').click();
    await expect(firstRow.getByTestId('track-user-panel')).toBeVisible();

    const statusEl = firstRow.locator('[data-track-listened-status]');
    const markBtn = firstRow.getByTestId('track-mark-listened-btn');
    const editDateBtn = firstRow.getByTestId('track-edit-date-btn');
    const dateEditor = firstRow.getByTestId('track-date-editor');
    const dateInput = firstRow.getByTestId('track-date-input');
    const dateSaveBtn = firstRow.getByTestId('track-date-save-btn');
    const unmarkBtn = firstRow.getByTestId('track-unmark-listened-btn');

    const modal = page.getByTestId('track-confirm-modal');
    const modalTitle = modal.locator('[data-modal-title]');
    const modalCancel = page.getByTestId('track-confirm-modal-cancel');
    const modalConfirm = page.getByTestId('track-confirm-modal-confirm');

    // 1. Unlistened baseline
    await expect(statusEl).toContainText('Not listened yet');
    await expect(markBtn).toBeVisible();
    await expect(markBtn).toContainText('Mark Listened');
    await expect(editDateBtn).toBeHidden();
    await expect(dateEditor).toBeHidden();

    // 2. Mark Listened opens confirmation modal; Cancel keeps unlistened
    await markBtn.click();
    await expect(modal).toBeVisible();
    await expect(modalTitle).toContainText('Mark as listened?');
    await expect(modalConfirm).toContainText('Mark Listened');
    await modalCancel.click();
    await expect(modal).toBeHidden();
    await expect(statusEl).toContainText('Not listened yet');

    // 3. Confirming Mark Listened marks Today, hides redundant Today pill, shows Edit date
    await markBtn.click();
    await expect(modal).toBeVisible();
    await modalConfirm.click();
    await expect(modal).toBeHidden();
    await expect(statusEl).toContainText('Listened · Today');
    await expect(markBtn).toBeHidden();
    await expect(editDateBtn).toBeVisible();
    await expect(editDateBtn).toHaveAttribute('aria-expanded', 'false');

    const trackId = (await firstRow.getAttribute('data-track-card-id')) || '';
    const readStoredTrack = async () =>
      page.evaluate((tid) => {
        const raw = localStorage.getItem('gs_history_v1');
        const list = raw ? JSON.parse(raw) : [];
        return list.find((item: { id?: string }) => item.id === `recording:${tid}` || item.id === tid) ?? null;
      }, trackId);

    const afterMark = await readStoredTrack();
    expect(afterMark?.listenCount).toBe(1);
    expect(afterMark?.listenedDates?.length).toBe(1);
    expect(afterMark?.lastListenedAt).toBe(afterMark?.listenedDates?.[0]);

    // 4. Open Edit date, verify Save disabled when unchanged, set 10 days ago and save
    await editDateBtn.click();
    await expect(dateEditor).toBeVisible();
    await expect(editDateBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(dateSaveBtn).toBeDisabled();
    await expect(unmarkBtn).toBeVisible();

    const tenDaysAgoStr = formatLocalDateOffset(10);
    await dateInput.fill(tenDaysAgoStr);
    await expect(dateSaveBtn).toBeEnabled();
    await dateSaveBtn.click();

    await expect(dateEditor).toBeHidden();
    await expect(statusEl).toContainText('10 days ago');
    await expect(firstRow.getByTestId('track-last-listened')).toContainText('10 days ago');
    await expect(markBtn).toBeVisible();
    await expect(markBtn).toContainText('Listened Today');

    // Edit date replaces the latest date rather than double-counting
    const afterEdit = await readStoredTrack();
    expect(afterEdit?.listenCount).toBe(1);
    expect(afterEdit?.listenedDates?.length).toBe(1);
    const editedTs = afterEdit?.lastListenedAt;
    expect(editedTs).toBe(afterEdit?.listenedDates?.[0]);

    // 5. Persistence across reload
    await page.reload();
    await page.waitForLoadState('networkidle');
    const firstRowAfter = page.getByTestId('track-row').first();
    await firstRowAfter.locator('.track-row__summary').click();
    await expect(firstRowAfter.locator('[data-track-listened-status]')).toContainText('10 days ago');
    await expect(firstRowAfter.getByTestId('track-mark-listened-btn')).toContainText('Listened Today');

    // 6. Listened Today opens confirmation modal; Cancel keeps 10 days ago; Confirm updates to Today
    const markBtnAfter = firstRowAfter.getByTestId('track-mark-listened-btn');
    await markBtnAfter.click();
    await expect(modal).toBeVisible();
    await expect(modalTitle).toContainText('Update listened date to today?');
    await expect(modalConfirm).toContainText('Listened Today');
    await modalCancel.click();
    await expect(modal).toBeHidden();
    await expect(firstRowAfter.locator('[data-track-listened-status]')).toContainText('10 days ago');

    await markBtnAfter.click();
    await expect(modal).toBeVisible();
    await modalConfirm.click();
    await expect(modal).toBeHidden();
    await expect(firstRowAfter.locator('[data-track-listened-status]')).toContainText('Listened · Today');
    await expect(markBtnAfter).toBeHidden();

    // Listened Today preserves previous date AND appends today's timestamp, incrementing count to 2
    const afterToday = await readStoredTrack();
    expect(afterToday?.listenCount).toBe(2);
    expect(afterToday?.listenedDates?.length).toBe(2);
    expect(afterToday?.listenedDates?.[0]).toBe(editedTs);
    expect(afterToday?.listenedDates?.[1]).toBe(afterToday?.lastListenedAt);
    expect(afterToday?.listenedDates?.[1]).toBeGreaterThan(editedTs);

    // 7. Unmark inside Edit date opens danger confirmation modal; Cancel keeps listened; Confirm unmarks
    const editDateBtnAfter = firstRowAfter.getByTestId('track-edit-date-btn');
    await editDateBtnAfter.click();
    const unmarkBtnAfter = firstRowAfter.getByTestId('track-unmark-listened-btn');
    await expect(unmarkBtnAfter).toBeVisible();

    await unmarkBtnAfter.click();
    await expect(modal).toBeVisible();
    await expect(modalTitle).toContainText('Remove listened status?');
    await expect(modalConfirm).toContainText('Unmark');
    await modalCancel.click();
    await expect(modal).toBeHidden();
    await expect(firstRowAfter.locator('[data-track-listened-status]')).toContainText('Listened · Today');

    await unmarkBtnAfter.click();
    await expect(modal).toBeVisible();
    await modalConfirm.click();
    await expect(modal).toBeHidden();
    await expect(firstRowAfter.locator('[data-track-listened-status]')).toContainText('Not listened yet');
    await expect(editDateBtnAfter).toBeHidden();
    await expect(markBtnAfter).toBeVisible();
    await expect(markBtnAfter).toContainText('Mark Listened');

    const afterUnmark = await readStoredTrack();
    expect(afterUnmark?.listened).toBe(false);
    expect(afterUnmark?.lastListenedAt).toBeUndefined();
    expect(afterUnmark?.listenedDates).toEqual([]);
    expect(afterUnmark?.listenCount).toBe(0);
  });

  test('listenedDates bootstraps legacy records and drops oldest entries past 500 while listenCount grows', async ({
    page,
  }) => {
    test.skip(Boolean(process.env.BASE_URL), 'Signed-in local simulation runs in non-Firebase CI mode');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem('gs_auth_hint', '1');
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    const rows = page.getByTestId('track-row');
    const legacyTrackId = (await rows.nth(0).getAttribute('data-track-card-id')) || '';
    const windowTrackId = (await rows.nth(1).getAttribute('data-track-card-id')) || '';

    const fiveDaysAgo = Date.now() - 5 * 86_400_000;
    const seedStart = Date.now() - 600 * 86_400_000;
    const fiveHundredDates = Array.from({ length: 500 }, (_, i) => seedStart + i * 86_400_000);

    await page.evaluate(
      ({ legId, winId, legacyTs, dates500 }) => {
        const items = [
          {
            id: `recording:${legId}`,
            itemType: 'recording',
            title: 'Legacy Track',
            listened: true,
            lastListenedAt: legacyTs,
            listenCount: 1,
            updatedAt: legacyTs,
          },
          {
            id: `recording:${winId}`,
            itemType: 'recording',
            title: '500 Listens Track',
            listened: true,
            lastListenedAt: dates500[dates500.length - 1],
            listenedDates: dates500,
            listenCount: 500,
            updatedAt: dates500[dates500.length - 1],
          },
        ];
        localStorage.setItem('gs_history_v1', JSON.stringify(items));
      },
      {
        legId: legacyTrackId,
        winId: windowTrackId,
        legacyTs: fiveDaysAgo,
        dates500: fiveHundredDates,
      },
    );

    await page.reload();
    await page.waitForLoadState('networkidle');

    // 1. Legacy record without listenedDates preserves previous date when Listened Today is clicked
    const row0 = page.getByTestId('track-row').nth(0);
    await row0.locator('.track-row__summary').click();
    await row0.getByTestId('track-mark-listened-btn').click();
    await page.getByTestId('track-confirm-modal-confirm').click();
    await expect(row0.locator('[data-track-listened-status]')).toContainText('Listened · Today');

    // 2. 500-timestamp record drops the oldest timestamp and increments listenCount to 501
    const row1 = page.getByTestId('track-row').nth(1);
    await row1.locator('.track-row__summary').click();
    await row1.getByTestId('track-mark-listened-btn').click();
    await page.getByTestId('track-confirm-modal-confirm').click();
    await expect(row1.locator('[data-track-listened-status]')).toContainText('Listened · Today');

    const stored = await page.evaluate(
      ({ legId, winId }) => {
        const list = JSON.parse(localStorage.getItem('gs_history_v1') || '[]');
        return {
          legacy: list.find((h: { id?: string }) => h.id === `recording:${legId}`) ?? null,
          windowed: list.find((h: { id?: string }) => h.id === `recording:${winId}`) ?? null,
        };
      },
      { legId: legacyTrackId, winId: windowTrackId },
    );

    expect(stored.legacy?.listenCount).toBe(2);
    expect(stored.legacy?.listenedDates?.length).toBe(2);
    expect(stored.legacy?.listenedDates?.[0]).toBe(Math.floor(fiveDaysAgo));
    expect(stored.legacy?.listenedDates?.[1]).toBe(stored.legacy?.lastListenedAt);

    expect(stored.windowed?.listenCount).toBe(501);
    expect(stored.windowed?.listenedDates?.length).toBe(500);
    expect(stored.windowed?.listenedDates?.[0]).toBe(Math.floor(fiveHundredDates[1]));
    expect(stored.windowed?.listenedDates?.[499]).toBe(stored.windowed?.lastListenedAt);
  });

  test('Mobile 390px layout has zero horizontal overflow with Edit date panel open', async ({
    page,
  }) => {
    test.skip(Boolean(process.env.BASE_URL), 'Signed-in local simulation runs in non-Firebase CI mode');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem('gs_auth_hint', '1');
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    const firstRow = page.getByTestId('track-row').first();
    await firstRow.locator('.track-row__summary').click();
    await firstRow.getByTestId('track-mark-listened-btn').click();
    await page.getByTestId('track-confirm-modal-confirm').click();

    await firstRow.getByTestId('track-edit-date-btn').click();
    await expect(firstRow.getByTestId('track-date-editor')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
