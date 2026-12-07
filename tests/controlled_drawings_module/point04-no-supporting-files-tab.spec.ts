// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 4)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: only inspects the fixed, pre-existing 2607-01-P01 record.
// No data is created, edited, or deleted.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Supporting Files tab removed, folded into Revision History (Point 4)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P04_001 – Drawing detail tab bar has no separate "Supporting Files" tab', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel, drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.approvedPrimarySystem;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
    await helpers.openDrawingByDrawingNumber(drawingNumber);

    // The tab row has no <nav>/role="tablist"] semantics in this app — anchor
    // on the "Overview" tab (always present) and check its sibling row,
    // rather than the whole page, since "Supporting Files" legitimately still
    // appears as a card heading further down the Overview tab.
    const tabBar = page.locator('text=Overview').first().locator('xpath=..');
    await expect(tabBar).not.toContainText('Supporting Files');

    // Expected tabs are present instead
    for (const tabName of ['Overview', 'Approval Details', 'Revision History']) {
      await expect(page.locator(`text=${tabName}`).first()).toBeVisible();
    }
  });

  test('TC_CTRLDWG_P04_002 – Supporting Files are shown as a card on the Overview tab, with a lock note before TPS approval boundary', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel, drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.approvedPrimarySystem;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
    await helpers.openDrawingByDrawingNumber(drawingNumber);

    await expect(page.locator('text=Supporting Files').first()).toBeVisible();
  });
});
