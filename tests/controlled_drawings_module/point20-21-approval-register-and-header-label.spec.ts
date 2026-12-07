// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 20 & 21)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: only navigates to and inspects the fixed, pre-existing
// 2607-01-UT02 record (TPS-approved, client-rejected). No data is created,
// edited, or deleted — clicking "REVIEW" only navigates, it does not submit
// any approval action.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Approval Register navigation & header label consistency (Points 20 & 21)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P20_001 – Clicking REVIEW in the Approval Register lands directly on the Approval Details tab', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    await helpers.openApprovalRegisterTab();

    const { drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.tpsApprovedClientRejectedDrawing;
    const row = page.locator(`tr:has-text("${drawingNumber}")`).first();
    await expect(row).toBeVisible();
    await row.locator('text=/REVIEW/i').first().click();

    // Should land directly on Approval Details, not the Overview tab.
    // "Client Approval" is used both as the panel heading and inside body
    // copy ("Client approval requested" in the history) — text= matches
    // case-insensitive substrings, so scope to the heading role for an
    // unambiguous match.
    await expect(page.locator('text=TPS Engineering Approval')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Client Approval', exact: true })).toBeVisible();
  });

  test('TC_CTRLDWG_P21_001 – Header status badge for a TPS-approved/client-rejected drawing does not show the stale "Draft / Pending internal approval" combo label', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    await helpers.openProjectDrawingsTab();

    const { drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.tpsApprovedClientRejectedDrawing;
    await helpers.openDrawingByDrawingNumber(drawingNumber);

    // The bug was the header badge reading "DRAFT / PENDING INTERNAL APPROVAL"
    // even though TPS had already approved — it should just show "DRAFT" (or
    // whatever single accurate status applies), never the compound stale label.
    await expect(page.locator('text=/PENDING INTERNAL APPROVAL/i')).toHaveCount(0);

    // And Approval Details should correctly show TPS Approved + Client Rejected
    await page.locator('text=Approval Details').first().click();
    await expect(page.locator('text=/TPS approved/i').first()).toBeVisible();
    await expect(page.locator('text=/Rejected/i').first()).toBeVisible();
  });
});
