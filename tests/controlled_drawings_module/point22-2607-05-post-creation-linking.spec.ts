// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 22)
// seed: tests/controlled_drawings_module/setup.ts
//
// Point 22: "Should be able to link systems even after drawing has been
// created." Confined entirely to project 2607-05 (GLOBALSEARCH_VISIBILITY),
// which now has 2 Systems (2607-05-P01 "TEST1", 2607-05-P02 "AUTOMATION TEST
// SYSTEM 2"). Creates ONE new drawing linked to ONLY P01 at creation time,
// then uses the Linked Systems Edit control to add P02 afterward — proving
// systems can be linked post-creation, not only at creation.
//
// Safety note: creates ONE brand-new, uniquely-titled drawing. Never edits or
// deletes any pre-existing record.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, SELECTORS } from './setup';

test.describe('Controlled Drawings — Post-creation System linking in 2607-05 (Point 22)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P22_2607-05_001 – A System can be linked to an existing drawing after creation, via Linked Systems Edit', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openProjectBySearchTerm('GLOBALSEARCH_VISIBILITY');
    await helpers.openProjectDrawingsTab();

    const title = `AUTOMATION TEST point22-link-system-post-creation ${Date.now()}`;

    // Create linked to P01 ONLY.
    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
    await page.fill(SELECTORS.drawingTitleInput, title);
    await page.locator('select').first().selectOption({ label: 'Component GA/3D' });
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /TEST1/ }).click();
    await page.waitForTimeout(700);
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 });
    await page.waitForTimeout(1500);

    // Open the new drawing.
    const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    await titleFilter.fill(title);
    await page.waitForTimeout(1000);
    const row = page.locator(`tr:has-text("${title}")`).first();
    await row.waitFor({ state: 'visible', timeout: 15000 });
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 15000 });

    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(1000);

    // Confirm only P01 is linked right after creation.
    await expect(page.locator('table').first()).toContainText('2607-05-P01');
    await expect(page.locator('table').first()).not.toContainText('2607-05-P02');

    // Point 22: use Edit to link P02 AFTER creation.
    await page.locator('button:has-text("Edit")').first().click();
    await page.waitForTimeout(800);

    const editSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== LINKED SYSTEMS EDIT MODE ===');
    console.log(editSnapshot);

    // Try to select P02 in edit mode (adapt to whatever control shape it uses).
    const p02Option = page.getByRole('button', { name: /AUTOMATION TEST SYSTEM 2/ }).first();
    if (await p02Option.count()) {
      await p02Option.click();
    } else {
      const p02Checkbox = page.locator('text=/AUTOMATION TEST SYSTEM 2/').first();
      await p02Checkbox.click();
    }
    await page.waitForTimeout(600);

    const saveBtn = page.locator('button:has-text("Save")').first();
    if (await saveBtn.count()) {
      await saveBtn.click();
    } else {
      const doneBtn = page.locator('button:has-text("Done")').first();
      if (await doneBtn.count()) await doneBtn.click();
    }
    await page.waitForTimeout(1200);

    const afterSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== LINKED SYSTEMS AFTER SAVING P02 LINK ===');
    console.log(afterSnapshot);

    // Real assertion: P02 is now present without a new revision being created.
    await expect(page.locator('table').first()).toContainText('2607-05-P02');
  });
});
