// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 8)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: only opens the Add Drawing modal (never submitted) and inspects
// the fixed, pre-existing 2607-01-P01 record. No data is created, edited, or deleted.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED, SELECTORS } from './setup';

test.describe('Controlled Drawings — "Approval Required" renamed to "Client Approval Required" (Point 8)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P08_001 – Add Controlled Drawing modal shows "Client Approval Required", not "Approval Required"', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel } = CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);

    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });

    await expect(page.locator('text=Client Approval Required')).toBeVisible();
    await expect(page.locator('text=Approval Required').filter({ hasNotText: 'Client Approval Required' })).toHaveCount(0);

    // Close without creating anything
    await page.locator('button:has-text("Cancel")').click();
  });

  test('TC_CTRLDWG_P08_002 – Drawing Overview field is labeled "Client Approval Required"', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel, drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.approvedPrimarySystem;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
    await helpers.openDrawingByDrawingNumber(drawingNumber);

    await expect(page.locator('text=Client Approval Required')).toBeVisible();
  });
});
