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
