import { test, expect } from '@playwright/test';

const CATEGORY_URL = '/pa/kirtan/gurmat-vichar-dr-kartar-singh-ji';

test.describe('Wave 26: Inline Personal Notes, Privacy Tooltip & Confirmed Delete Note', () => {
  test('Anonymous visitor sees no annotation column, hidden note lines/user panels, and zero Firebase requests', async ({
    page,
  }) => {
    const firebaseReqs: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/firebase|identitytoolkit|securetoken|firestore|auth\.[a-z0-9_-]+\.js/i.test(url)) {
        firebaseReqs.push(url);
      }
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('.track-list-header__annotation')).toHaveCount(0);
    await expect(page.locator('.track-row__annotation')).toHaveCount(0);
    await expect(page.getByTestId('track-note-line').first()).toBeHidden();
    await expect(page.getByTestId('track-user-panel').first()).toBeHidden();
    expect(firebaseReqs).toEqual([]);
  });

  test('Signed-in inline Personal Note, Privacy Tooltip, Edit Note & Confirmed Delete Note', async ({
    page,
  }) => {
    test.skip(Boolean(process.env.BASE_URL), 'Signed-in local simulation runs in non-Firebase CI mode');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem('gs_auth_hint', '1');
    });

    await page.goto(CATEGORY_URL);
    await page.waitForLoadState('networkidle');

    // 3-column header without My Annotations column
    const listHeader = page.locator('.track-list-header').first();
    await expect(listHeader).toBeVisible();
    await expect(page.locator('.track-list-header__annotation')).toHaveCount(0);
    await expect(page.locator('.track-row__annotation')).toHaveCount(0);

    const rows = page.getByTestId('track-row');
    const row0 = rows.nth(0);
    const row1 = rows.nth(1);

    // Rows without notes have track-note-line hidden
    await expect(row0.getByTestId('track-note-line')).toBeHidden();
    await expect(row1.getByTestId('track-note-line')).toBeHidden();

    // Expand row 0 (01): Add Note (not Add Annotation), Delete Note hidden
    await row0.locator('.track-row__summary').first().click();
    await expect(row0).toHaveClass(/is-expanded/);

    const addEditBtn = row0.getByTestId('track-add-annotation-btn');
    const deleteNoteBtn = row0.getByTestId('track-delete-note-btn');
    await expect(addEditBtn).toContainText(/Add Note/i);
    expect(await addEditBtn.textContent()).not.toMatch(/Add Annotation/i);
    await expect(deleteNoteBtn).toBeHidden();

    // Add a note -> Save
    await addEditBtn.click();
    const editorTextarea = row0.locator('.track-annotation-editor textarea').first();
    await expect(editorTextarea).toBeVisible();
    await editorTextarea.fill('Key vichar on Ik Oankar and Naam.');
    await row0.getByTestId('track-annotation-save').click();

    // Inline track-note-line visible inside .track-row__main with Personal Note + text + privacy btn
    const noteLine = row0.locator('.track-row__main').getByTestId('track-note-line');
    await expect(noteLine).toBeVisible();
    await expect(noteLine).toContainText(/Personal Note/i);
    await expect(noteLine.getByTestId('track-note-text')).toContainText('Key vichar on Ik Oankar and Naam.');

    const privacyBtn = noteLine.getByTestId('track-note-privacy-btn');
    const privacyTooltip = noteLine.getByTestId('track-note-privacy-tooltip');
    await expect(privacyBtn).toBeVisible();

    // Hover privacy btn -> tooltip visible, and clicking it keeps row expanded
    await privacyBtn.hover();
    await expect
      .poll(async () =>
        privacyTooltip.evaluate((el) => {
          const s = getComputedStyle(el);
          return { opacity: parseFloat(s.opacity), visibility: s.visibility };
        }),
      )
      .toMatchObject({ visibility: 'visible' });
    const tipOpacity = await privacyTooltip.evaluate((el) => parseFloat(getComputedStyle(el).opacity));
    expect(tipOpacity).toBeGreaterThan(0.9);
    await expect(privacyTooltip).toContainText(/Only visible to you/i);
    await expect(privacyTooltip).toContainText(/edit or delete/i);

    await privacyBtn.click();
    await expect(row0).toHaveClass(/is-expanded/);

    // Expanded button says Edit Note, Delete Note is visible, track-annotation-full shows note
    await expect(addEditBtn).toContainText(/Edit Note/i);
    await expect(deleteNoteBtn).toBeVisible();
    await expect(row0.getByTestId('track-annotation-full')).toBeVisible();
    await expect(row0.getByTestId('track-annotation-full-body')).toContainText(
      'Key vichar on Ik Oankar and Naam.',
    );

    // Edit the note -> Save -> both inline & expanded update
    await addEditBtn.click();
    await editorTextarea.fill('Updated vichar reflection on Mool Mantar.');
    await row0.getByTestId('track-annotation-save').click();

    await expect(noteLine.getByTestId('track-note-text')).toContainText('Updated vichar reflection on Mool Mantar.');
    await expect(row0.getByTestId('track-annotation-full-body')).toContainText(
      'Updated vichar reflection on Mool Mantar.',
    );

    // Delete Note -> Cancel preserves note
    const modal = page.getByTestId('track-confirm-modal');
    await deleteNoteBtn.click();
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/Delete personal note\?/i);

    await page.getByTestId('track-confirm-modal-cancel').click();
    await expect(modal).toBeHidden();
    await expect(noteLine).toBeVisible();
    await expect(row0.getByTestId('track-annotation-full')).toBeVisible();

    // Delete Note -> Confirm removes note & reverts button to Add Note
    await deleteNoteBtn.click();
    await expect(modal).toBeVisible();
    await page.getByTestId('track-confirm-modal-confirm').click();
    await expect(modal).toBeHidden();

    await expect(noteLine).toBeHidden();
    await expect(row0.getByTestId('track-annotation-full')).toBeHidden();
    await expect(deleteNoteBtn).toBeHidden();
    await expect(addEditBtn).toContainText(/Add Note/i);

    // Reload confirms persistence
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(rows.nth(0).getByTestId('track-note-line')).toBeHidden();
  });
});
