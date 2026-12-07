// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 14 — client-view gap)
// seed: tests/controlled_drawings_module/setup.ts
//
// The original PDF for Point 14 calls out a bug SEPARATE from the TPS/Super
// Admin snapshot behavior already verified in
// point14-15-revision-snapshot-view.spec.ts:
//   "for client view, I also went to R02, I get a blank when I click on the
//    drawing" — screenshot shows "This drawing isn't available yet. It
//    hasn't been released for your review. Check back once TPS has
//    released it."
// That earlier test only logged in as Super Admin — this checks the CLIENT
// role's experience specifically.
//
// Navigation note: for the Client role, the "Drawing No." cell in "All
// Project Drawings" is plain text, not a link — a drawing must be reached
// via the Approvals tab's "Review" button instead (the same
// register-only-navigation pattern already confirmed for TPS Engineers'
// "Approve" control).
//
// Safety note: READ-ONLY. Uses pre-existing 2607-04-LA02 (TPS-approved, R00
// Active / R01 Draft pending revise-resubmit — not created by this test).
// Requires CLIENT_ADMIN_EMAIL/PASSWORD in .env (scoped to client
// "Rogger Cliff", who owns 2607-04) — skips if unset.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, TEST_CONFIG } from './setup';

test.describe('Controlled Drawings — Client-view historical revision snapshot (Point 14)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test.skip(!TEST_CONFIG.clientAdmin.email, 'CLIENT_ADMIN_EMAIL/PASSWORD not set in .env — skipping client-role test');

  test('TC_CTRLDWG_P14_CLIENT_001 – Client role viewing a different revision must NOT see a blank/unavailable page', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login(TEST_CONFIG.clientAdmin.email, TEST_CONFIG.clientAdmin.password);

    await helpers.openProjectBySearchTerm('2607-04');
    await helpers.openProjectDrawingsTab();

    await page.locator('button:has-text("Approvals")').first().click();
    await page.waitForTimeout(1200);

    const la02Row = page.locator('tr:has-text("2607-04-LA02")').first();
    await la02Row.locator('button:has-text("Review")').click();
    await page.waitForTimeout(1500);

    // Confirm we're viewing R01 (current, Draft) before drilling into R00.
    await expect(page.locator('h1:has-text("R01")').first()).toBeVisible();

    await page.locator('text=Revision History').first().click();
    await page.waitForTimeout(1000);

    // R00 here is "Active" (not Superseded) — R01 is the newer Draft
    // revision pending revise/resubmit. Clicking R00 while R01 is displayed
    // exercises the same underlying mechanism the PDF's bug report covers.
    const r00Row = page.locator('tr:has-text("Active"), tr:has-text("ACTIVE")').first();
    await r00Row.getByText('R00', { exact: true }).first().click();
    await page.waitForTimeout(2000);

    const blankMessage = page.locator('text=/isn\'t available yet|hasn\'t been released/i');
    await expect(blankMessage, 'Client should see the revision snapshot, not a blank/unavailable page').toHaveCount(0);
    await expect(page.locator('h1:has-text("R00")').first()).toBeVisible();
    await expect(page.locator('text=/Selected Revision.*R00/i')).toBeVisible();
    await expect(page.locator('text=/Current Revision.*R01/i')).toBeVisible();
  });
});
