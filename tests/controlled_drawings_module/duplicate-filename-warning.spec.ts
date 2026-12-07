// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 11)
// seed: tests/controlled_drawings_module/setup.ts
//
// Safety note: this spec creates ONE brand-new, uniquely-titled drawing under
// the fixed test system on every run (see CONTROLLED_DRAWINGS_TEST_BED in
// setup.ts) and only uploads Supporting Files to that new drawing. It never
// edits or deletes any pre-existing record — there is intentionally no
// cleanup/delete step, since drawings are controlled records and this repo's
// convention is to not delete controlled-drawing data from automation.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED, SELECTORS, FIXTURES } from './setup';

test.describe('Controlled Drawings — Duplicate Filename Upload Warning (Point 11)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test.beforeEach(async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel } = CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
  });

  test('TC_CTRLDWG_DUPFILE_001 – Selecting two files with the same original filename in one batch is deduplicated with a warning', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    const title = await helpers.createIsolatedTestDrawing();
    await helpers.openDrawingByTitle(title);

    const supportingInput = await helpers.supportingFilesInput();
    await supportingInput.setInputFiles(FIXTURES.duplicateFilenameVariantA);
    await page.waitForTimeout(1000);

    // Second file, different bytes, identical original filename
    const supportingInputAgain = await helpers.supportingFilesInput();
    await supportingInputAgain.setInputFiles(FIXTURES.duplicateFilenameVariantB);

    await expect(page.locator(SELECTORS.duplicateSkippedMessage)).toBeVisible({ timeout: 10000 });
    // Only one instance should remain queued for upload
    // "text=" does substring matching, which also matches the filename inside
    // the "Already added, skipped: ..." warning sentence itself — use an
    // exact match so only the standalone filename label (the actual file
    // entry/row) is counted, not the warning text that references it.
    await expect(page.getByText('DRAWING-SUPPORT.pdf', { exact: true })).toHaveCount(1);
  });

  test('TC_CTRLDWG_DUPFILE_002 – Uploading a filename that already exists on the drawing (post-commit) is blocked with a warning', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    const title = await helpers.createIsolatedTestDrawing();
    await helpers.openDrawingByTitle(title);

    // Commit the first file for real
    const supportingInput = await helpers.supportingFilesInput();
    await supportingInput.setInputFiles(FIXTURES.duplicateFilenameVariantA);
    await page.locator(SELECTORS.supportingFilesCommitButton).click();
    await page.waitForTimeout(1500);

    // Committed file should now render as a permanent Supporting Files entry
    await expect(page.locator('text=DRAWING-SUPPORT.pdf')).toBeVisible({ timeout: 10000 });

    // As a separate, later action, try uploading a file with the same original name again
    const supportingInputAgain = await helpers.supportingFilesInput();
    await supportingInputAgain.setInputFiles(FIXTURES.duplicateFilenameVariantB);

    await expect(page.locator(SELECTORS.duplicateSkippedMessage)).toBeVisible({ timeout: 10000 });
    // Still exactly one DRAWING-SUPPORT.pdf on the drawing — no duplicate got through
    // "text=" does substring matching, which also matches the filename inside
    // the "Already added, skipped: ..." warning sentence itself — use an
    // exact match so only the standalone filename label (the actual file
    // entry/row) is counted, not the warning text that references it.
    await expect(page.getByText('DRAWING-SUPPORT.pdf', { exact: true })).toHaveCount(1);
  });
});
