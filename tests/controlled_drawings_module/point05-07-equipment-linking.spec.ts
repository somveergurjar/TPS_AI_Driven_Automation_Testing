// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 5 & 7)
// seed: tests/controlled_drawings_module/setup.ts
//
// Safety note: creates ONE brand-new, uniquely-titled drawing under the fixed
// two-equipment test system on every run. Never edits or deletes any
// pre-existing record. No cleanup/delete step — see README.md.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED, SELECTORS } from './setup';

// The fixed two-equipment test system (2607-01-P05) has exactly these two tags.
const EQUIPMENT_TAG_A = 'S-1-TAG 111';
const EQUIPMENT_TAG_B = 'S-2-TAG 111';

test.describe('Controlled Drawings — Equipment Linking (Points 5 & 7)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test.beforeEach(async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel } = CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);
  });

  test('TC_CTRLDWG_P07_001 – More than one equipment tag can be linked to a single system drawing at creation time', { tag: '@smoke' }, async ({ page }) => {
    const title = `AUTOMATION MULTI EQUIP TEST ${Date.now()}`;

    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
    await page.fill(SELECTORS.drawingTitleInput, title);

    // Equipment Link panel supports multi-select ("Select one or more"). Each
    // item renders as a <button> whose accessible name is the full combined
    // text ("001-TAG 111 THIS IS USED FOR TAG 1 ONLY !"), confirmed via the
    // accessibility snapshot on a prior failed run — targeting by role+name
    // is far more robust here than climbing parent divs from a text match,
    // which proved flaky once several prior test runs' drawings piled up
    // in the background table underneath the modal.
    await expect(page.locator('text=Select one or more')).toBeVisible();

    await page.getByRole('button', { name: new RegExp(`^${EQUIPMENT_TAG_A}\\b`) }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: new RegExp(`^${EQUIPMENT_TAG_B}\\b`) }).click();
    await page.waitForTimeout(400);

    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 });

    // Verify the created drawing's "Linked To" column lists BOTH tags (comma-separated), proving the link persisted
    const row = page.locator(`tr:has-text("${title}")`).first();
    await expect(row).toBeVisible({ timeout: 15000 });
    const linkedToText = await row.locator('td').nth(6).innerText();
    expect(linkedToText).toContain(EQUIPMENT_TAG_A);
    expect(linkedToText).toContain(EQUIPMENT_TAG_B);
  });

  test('TC_CTRLDWG_P05_001 – Equipment links can be managed after the drawing has been created, via a "Linked Objects" tab with an Edit control', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    const title = await helpers.createIsolatedTestDrawing('AUTOMATION POST-CREATE EQUIP LINK TEST');
    await helpers.openDrawingByTitle(title);

    const linkedObjectsTab = page.locator('text=Linked Objects').first();
    await expect(linkedObjectsTab).toBeVisible();
    await linkedObjectsTab.click();

    await expect(page.locator('text=/Linked equipment can be changed until this revision is TPS-approved/i')).toBeVisible();
    await expect(page.locator('button:has-text("Edit")').first()).toBeVisible();
  });
});
