// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 19)
// seed: tests/controlled_drawings_module/setup.ts
//
// Safety note: creates ONE brand-new, uniquely-titled drawing under the fixed
// two-equipment test system, uploads real files to it, and approves/reverses
// its own approval. Never edits or deletes any pre-existing record.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Approval reversal preserves history (Point 19)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P19_001 – Reversing a TPS approval keeps the full Approval History, including the reversal itself as a new event', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel } = CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);

    const title = await helpers.createIsolatedTestDrawing('AUTOMATION ITEM19 REVERSAL TEST');
    await helpers.openDrawingByTitle(title);
    await helpers.uploadIssuePdfAndSourceFile();

    await helpers.approveViaApprovalRegister(title);

    // Approval History should show the full pre-reversal chain
    await expect(page.locator('text=/Record created/i')).toBeVisible();
    await expect(page.locator('text=/TPS review started/i')).toBeVisible();
    await expect(page.locator('text=/TPS approved/i').first()).toBeVisible();

    const reverseBtn = page.locator('button:has-text("Reverse Approval")').first();
    await expect(reverseBtn).toBeVisible({ timeout: 15000 });
    await reverseBtn.click();
    await page.waitForTimeout(2000);

    // After reversal, ALL prior events must still be present, plus the reversal itself
    await expect(page.locator('text=/Record created/i')).toBeVisible();
    await expect(page.locator('text=/TPS review started/i')).toBeVisible();
    await expect(page.locator('text=/TPS approved/i').first()).toBeVisible();
    await expect(page.locator('text=/TPS approval reversed/i').first()).toBeVisible();

    // And the drawing must be back in a pending-review state, not silently stuck approved
    await expect(page.locator('text=/Pending TPS review/i').first()).toBeVisible();
  });
});
