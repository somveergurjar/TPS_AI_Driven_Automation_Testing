// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 5 & 22)
// seed: tests/controlled_drawings_module/setup.ts
//
// Confirms: once TPS Engineering Approval is granted, BOTH Linked Systems and
// Linked Objects (equipment) must lock — no Edit control on either tab.
// Confined to project 2607-05 (GLOBALSEARCH_VISIBILITY).
//
// Safety note: creates ONE brand-new, uniquely-titled drawing, uploads its
// own file package, and approves it via the Approval Register (the only
// reachable path for the Approve control — see the tracker's standing
// finding). Never touches any pre-existing record.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, SELECTORS } from './setup';

test.describe('Controlled Drawings — Lock after TPS approval (Points 5 & 22)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_LOCK_001 – Linked Systems and Linked Objects both lose their Edit control once TPS-approved', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openProjectBySearchTerm('GLOBALSEARCH_VISIBILITY');
    await helpers.openProjectDrawingsTab();

    const title = `AUTOMATION TEST lock-after-tps-approval ${Date.now()}`;

    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
    await page.fill(SELECTORS.drawingTitleInput, title);
    await page.locator('select').first().selectOption({ label: 'Component GA/3D' });
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /TEST1/ }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /A1-TAG 111/ }).click();
    await page.waitForTimeout(500);
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 });
    await page.waitForTimeout(1500);

    const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    await titleFilter.fill(title);
    await page.waitForTimeout(1000);
    const row = page.locator(`tr:has-text("${title}")`).first();
    await row.waitFor({ state: 'visible', timeout: 15000 });
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 15000 });

    // Sanity check: BEFORE approval, both tabs should show Edit.
    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(800);
    await expect(page.locator('button:has-text("Edit")').first()).toBeVisible();

    await page.locator('text=Linked Objects').first().click();
    await page.waitForTimeout(800);
    await expect(page.locator('button:has-text("Edit")').first()).toBeVisible();

    // Upload the file package to move it toward Pending TPS review.
    await page.locator('text=Overview').first().click();
    await page.waitForTimeout(800);
    await helpers.uploadIssuePdfAndSourceFile();

    // Approve via the Approval Register (the only reachable Approve control) —
    // inlined rather than using helpers.approveViaApprovalRegister(), which
    // hardcodes navigation to the OTHER fixed test project (CONTROL DRAWING).
    await helpers.openProjectBySearchTerm('GLOBALSEARCH_VISIBILITY');
    await helpers.openApprovalRegisterTab();
    await page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(title);
    await page.waitForTimeout(1000);
    const registerRow = page.locator(`tr:has-text("${title}")`).first();
    await registerRow.waitFor({ state: 'visible', timeout: 15000 });
    await registerRow.locator('text=/REVIEW/i').first().click();
    await page.waitForTimeout(1500);
    const approveBtn = page.locator('button:has-text("Approve")').first();
    await approveBtn.waitFor({ state: 'visible', timeout: 15000 });
    await approveBtn.click();
    await page.waitForTimeout(2000);

    // Re-open the drawing directly and re-check both tabs.
    await helpers.openProjectBySearchTerm('GLOBALSEARCH_VISIBILITY');
    await helpers.openProjectDrawingsTab();
    await titleFilter.fill(title).catch(async () => {
      await page.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title);
    });
    await page.waitForTimeout(1000);
    const rowAfter = page.locator(`tr:has-text("${title}")`).first();
    await rowAfter.waitFor({ state: 'visible', timeout: 15000 });
    await rowAfter.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 15000 });

    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(800);
    const linkedSystemsSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== LINKED SYSTEMS TAB AFTER TPS APPROVAL ===');
    console.log(linkedSystemsSnapshot);

    await page.locator('text=Linked Objects').first().click();
    await page.waitForTimeout(800);
    const linkedObjectsSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== LINKED OBJECTS TAB AFTER TPS APPROVAL ===');
    console.log(linkedObjectsSnapshot);

    // Real assertions.
    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(500);
    await expect(page.locator('button:has-text("Edit")')).toHaveCount(0);

    await page.locator('text=Linked Objects').first().click();
    await page.waitForTimeout(500);
    await expect(page.locator('button:has-text("Edit")')).toHaveCount(0);
  });
});
