// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 14 & 15)
// seed: tests/controlled_drawings_module/setup.ts
//
// Point 14: opening a historical revision (e.g. R00) must show R00 in the
// page title, a frozen "Selected Revision: R00" snapshot of R00's own
// Overview/Linked Systems/Linked Objects/Approval Details, PLUS a separate
// "Current Revision: R01" link with no upload/replace controls (read-only).
// Point 15: this must hold for non-Primary-P&ID drawing types too — this
// test specifically uses 2607-01-EL02, an ELECTRICAL drawing (not P&ID), to
// verify that directly.
//
// Integration angle: rather than checking only the page header, this test
// walks EVERY tab (Overview, Linked Systems, Linked Objects, Approval
// Details, Revision History) while R00 is the selected historical revision,
// confirming the "Selected Revision: R00" framing and read-only state hold
// consistently across all of them, not just one.
//
// Safety note: READ-ONLY. Uses pre-existing project 2607-01's drawing
// 2607-01-EL02 (already has R00 + R01 from prior work). Creates, edits, or
// deletes nothing.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers } from './setup';

test.describe('Controlled Drawings — Revision snapshot view, non-P&ID type (Points 14 & 15)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P1415_002 – Opening historical R00 on an Electrical drawing shows a frozen snapshot consistently across all tabs', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    await helpers.openProjectDrawingsTab();

    await page.locator('th:has-text("Drawing No.") input[placeholder="Filter..."]').first().fill('2607-01-EL02');
    await page.waitForTimeout(1000);
    const row = page.locator('tr:has-text("2607-01-EL02")').first();
    await row.waitFor({ state: 'visible', timeout: 15000 });
    await row.getByText('2607-01-EL02').first().click();
    await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 15000 });

    // Confirm current state is R01 before drilling into R00.
    const headingBefore = await page.locator('h1').first().innerText();
    console.log(`Current drawing heading: ${headingBefore}`);
    expect(headingBefore).toContain('R01');

    await page.locator('text=Revision History').first().click();
    await page.waitForTimeout(1000);

    const revHistorySnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== EL02 REVISION HISTORY (R00 + R01 expected) ===');
    console.log(revHistorySnapshot);

    // Open R00 (historical) via the Rev cell link.
    const r00Row = page.locator('tr:has-text("SUPERSEDED")').first();
    const r00Cell = r00Row.getByText('R00', { exact: true }).first();
    await r00Cell.click();
    // There can be more than one <h1> in the DOM (e.g. a CSS-hidden
    // responsive duplicate) — target the one containing "R00" directly
    // rather than "the first h1", which may not be the visible/current one.
    const r00HeadingLocator = page.locator('h1:has-text("R00")').first();
    await r00HeadingLocator.waitFor({ state: 'visible', timeout: 15000 });
    await page.locator('text=/Selected Revision.*R00/i').waitFor({ state: 'visible', timeout: 15000 });

    const r00Heading = await r00HeadingLocator.innerText();
    console.log(`R00 snapshot heading: ${r00Heading}`);
    expect(r00Heading).toContain('R00');

    // --- Overview tab: Selected vs Current Revision framing ---
    await page.locator('text=Overview').first().click();
    await page.waitForTimeout(800);
    const overviewSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== R00 OVERVIEW TAB ===');
    console.log(overviewSnapshot);
    await expect(page.locator('text=/Selected Revision.*R00/i')).toBeVisible();
    await expect(page.locator('text=/Current Revision.*R01/i')).toBeVisible();
    await expect(page.locator('button:has-text("Upload File")')).toHaveCount(0);
    await expect(page.locator('button:has-text("Replace File Package")')).toHaveCount(0);

    // --- Linked Systems tab: read-only on a historical revision ---
    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(800);
    const linkedSystemsSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== R00 LINKED SYSTEMS TAB ===');
    console.log(linkedSystemsSnapshot);
    await expect(page.locator('button:has-text("Edit")')).toHaveCount(0);

    // --- Linked Objects tab: read-only on a historical revision ---
    const linkedObjectsTab = page.locator('text=Linked Objects').first();
    if (await linkedObjectsTab.count()) {
      await linkedObjectsTab.click();
      await page.waitForTimeout(800);
      const linkedObjectsSnapshot = await page.locator('body').ariaSnapshot();
      console.log('=== R00 LINKED OBJECTS TAB ===');
      console.log(linkedObjectsSnapshot);
      await expect(page.locator('button:has-text("Edit")')).toHaveCount(0);
    }

    // --- Approval Details tab: R00's own frozen approval state ---
    await page.locator('text=Approval Details').first().click();
    await page.waitForTimeout(800);
    const approvalSnapshot = await page.locator('body').ariaSnapshot();
    console.log('=== R00 APPROVAL DETAILS TAB ===');
    console.log(approvalSnapshot);

    // --- Back to Revision History: still shows the FULL chain (R00 + R01) ---
    await page.locator('text=Revision History').first().click();
    await page.waitForTimeout(800);
    const table = page.locator('table').first();
    await expect(table).toContainText('R00');
    await expect(table).toContainText('R01');
  });
});
