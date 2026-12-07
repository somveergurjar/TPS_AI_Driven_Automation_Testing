// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 17 & 18)
// seed: tests/controlled_drawings_module/setup.ts
//
// Safety note: creates and TPS-approves ONE brand-new, uniquely-titled
// drawing under the fixed two-equipment test system. Never edits or deletes
// any pre-existing record. No cleanup/delete step — see README.md.
//
// This tests the release-lag rule without waiting 6 real hours: the bug was
// that the UI jumped straight to "Awaiting client response" the moment TPS
// approved, before the drawing was actually released to the client. That is
// checkable immediately after approval — no need to wait out the lag window.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED, FIXTURES } from './setup';

async function createAndSubmitDrawing(helpers: ControlledDrawingsHelpers, page: import('@playwright/test').Page, titlePrefix: string) {
  const { systemNumber, revisionLabel } = CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment;
  await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
  const title = await helpers.createIsolatedTestDrawing(titlePrefix);
  await helpers.openDrawingByTitle(title);

  // Upload both required files to move the drawing out of "Awaiting File".
  // Each slot stages the file, then needs an explicit "Confirm Upload" click.
  await (await helpers.issuePdfInput()).setInputFiles(FIXTURES.issuePdf);
  await page.waitForTimeout(800);
  await helpers.confirmPendingFileUpload();
  await page.waitForTimeout(1500);

  await (await helpers.sourceFileInput()).setInputFiles(FIXTURES.componentSourceFile);
  await page.waitForTimeout(800);
  await helpers.confirmPendingFileUpload();
  await page.waitForTimeout(2000);

  return title;
}

test.describe('Controlled Drawings — TPS-approval release lag (Points 17 & 18)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P1718_001 – Immediately after TPS approval, status does not jump to "Awaiting client response" / "Submitted to client"', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const title = await createAndSubmitDrawing(helpers, page, 'AUTOMATION RELEASE LAG TEST');

    // The "Approve — TPS" control only renders when the Approval Details tab
    // is reached via the Approval Register's REVIEW link, not via direct
    // in-page tab navigation — see TC_CTRLDWG_P1718_002 below, a real finding
    // from building this test, not an assumption baked in ahead of time.
    await helpers.openTestProject();
    await helpers.openApprovalRegisterTab();
    const row = page.locator('tr').filter({ hasText: title }).first();
    await row.locator('text=/REVIEW/i').first().click();

    const approveBtn = page.locator('button:has-text("Approve")').first();
    await expect(approveBtn).toBeVisible({ timeout: 15000 });
    await approveBtn.click();
    await page.waitForTimeout(2000);

    // Right after approval, Client Approval must NOT already read "Awaiting client response"
    await expect(page.locator('text=/Awaiting client response/i')).toHaveCount(0);
    // ...and Approval History must NOT yet contain a "Submitted to client" event
    await expect(page.locator('text=/Submitted to client/i')).toHaveCount(0);
    // TPS side should read approved
    await expect(page.locator('text=/TPS approved/i').first()).toBeVisible();
  });

  test('TC_CTRLDWG_P1718_002 – [Finding] "Approve — TPS" control is only reachable via the Approval Register, not by navigating directly to a drawing\'s own Approval Details tab', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const title = await createAndSubmitDrawing(helpers, page, 'AUTOMATION APPROVE REACHABILITY TEST');

    await page.locator('text=Approval Details').first().click();
    await page.waitForTimeout(1000);
    await expect(page.locator('text=/Pending TPS review/i')).toBeVisible();
    // Documents the current (surprising) behavior: no Approve control here.
    await expect(page.locator('button:has-text("Approve")')).toHaveCount(0);

    // Same drawing, reached via Approval Register → REVIEW instead: the
    // control IS present. If this test starts failing because the direct-tab
    // case now also shows Approve, that's the inconsistency being fixed —
    // update this spec accordingly rather than treating it as a regression.
    await helpers.openTestProject();
    await helpers.openApprovalRegisterTab();
    const row = page.locator('tr').filter({ hasText: title }).first();
    await row.locator('text=/REVIEW/i').first().click();
    await expect(page.locator('button:has-text("Approve")').first()).toBeVisible({ timeout: 15000 });
  });
});
