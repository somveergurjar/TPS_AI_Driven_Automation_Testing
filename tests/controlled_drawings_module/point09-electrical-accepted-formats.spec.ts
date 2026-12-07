// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 9)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: opens the fixed, pre-existing 2607-01-EL01 record and the
// "Manage accepted formats" modal, but NEVER clicks its Add control — that
// modal edits a shared, global config list, not a new record, so it is out
// of bounds for this no-modify test suite.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Electrical accepted file formats (Point 9)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P09_001 – Electrical Source File upload shows accepted formats and a "Manage accepted formats" control', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    await helpers.openProjectDrawingsTab();
    await helpers.openDrawingByDrawingNumber(CONTROLLED_DRAWINGS_TEST_BED.electricalDrawing.drawingNumber);

    await expect(page.locator('text=/DWG.*DXF.*ZIP.*ZW1/i')).toBeVisible();

    const manageLink = page.locator('text=Manage accepted formats').first();
    await expect(manageLink).toBeVisible();
    await manageLink.click();

    await expect(page.locator('text=Accepted Electrical Source File Formats')).toBeVisible();
    for (const format of ['DWG', 'DXF', 'ZIP', 'ZW1']) {
      await expect(page.locator(`text=${format}`).first()).toBeVisible();
    }

    // Close without adding/removing a format — this list is shared global config.
    const closeBtn = page.locator('button:has-text("Close")').first();
    if (await closeBtn.count()) {
      await closeBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }
  });
});
