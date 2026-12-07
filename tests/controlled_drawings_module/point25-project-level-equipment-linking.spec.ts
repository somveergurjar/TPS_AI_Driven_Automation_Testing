// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 25)
// seed: tests/controlled_drawings_module/setup.ts
//
// Point 25 asked for equipment-link capability on Project-level "Add
// Controlled Drawing" (Component GA/3D), which the PDF originally showed as
// missing entirely. Live testing found the picker now exists there, but a
// multi-system creation (2 systems linked at once, one equipment tag each)
// failed to persist ANY equipment — see 2607-04-GA22 in the tracker. This
// spec pins down the single-system case as a working baseline, isolating the
// bug to the multi-system path rather than equipment-linking in general.
//
// Safety note: creates ONE brand-new, uniquely-titled drawing under project
// 2607-05 (GLOBALSEARCH_VISIBILITY), which has exactly one System
// (2607-05-P01 "TEST1") with exactly one equipment tag (A1-TAG 111). Never
// edits or deletes any pre-existing record. No cleanup step — see README.md.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, SELECTORS } from './setup';

test.describe('Controlled Drawings — Project-level Equipment Linking (Point 25)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P25_001 – Equipment selected at creation on a single-system Project-level drawing persists to Linked Objects', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openProjectBySearchTerm('GLOBALSEARCH_VISIBILITY');
    await helpers.openProjectDrawingsTab();

    const title = `AUTOMATION TEST single-system-equipment-baseline ${Date.now()}`;

    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
    await page.fill(SELECTORS.drawingTitleInput, title);

    await page.locator('select').first().selectOption({ label: 'Component GA/3D' });
    await page.waitForTimeout(600);

    await page.getByRole('button', { name: /TEST1/ }).click();
    await page.waitForTimeout(700);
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

    await page.locator('text=Linked Objects').first().click();
    await page.waitForTimeout(1000);

    // The equipment tag selected during creation must show as linked, not absent.
    await expect(page.locator('text=/No equipment linked/i')).toHaveCount(0);
    await expect(page.locator('text=A1-TAG 111').first()).toBeVisible();
    await expect(page.locator('text=/2607-05-P01/').first()).toBeVisible();
  });
});
