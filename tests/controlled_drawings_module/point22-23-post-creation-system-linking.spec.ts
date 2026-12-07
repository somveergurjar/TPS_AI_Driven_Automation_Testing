// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Points 22 & 23)
// seed: tests/controlled_drawings_module/setup.ts
//
// Safety note: creates ONE brand-new, uniquely-titled Project-scope drawing
// linked to 2 pre-existing systems (P01, P02). Never edits or deletes any
// pre-existing record.
//
// Navigation note: verification routes through System P01's own Drawings tab
// rather than the project-level "All Project Drawings" grid — that grid caps
// at 50 rows with no pagination or lazy-load (confirmed separately; see the
// tracker doc), so a drawing created after the cap can become unreachable
// there even though it exists and is fully functional.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Post-creation system linking, revision-specific (Points 22 & 23)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P22_23_001 – A Project-scope drawing can be linked to multiple systems, each with its own tracked Effective From/Until, and remains editable pre-approval', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    await helpers.openProjectDrawingsTab();

    const title = await helpers.createIsolatedMultiSystemDrawing('AUTOMATION P2223 TEST');

    await helpers.openDrawingViaSystemP01ByTitleFragment(title.split(' ').slice(0, 3).join(' '));
    await page.locator('text=Linked Systems').first().click();
    await page.waitForTimeout(1000);

    // Point 22: editable pre-approval, with an Edit control
    await expect(page.locator('text=/Linked Systems can be changed until this revision is TPS-approved/i')).toBeVisible();
    await expect(page.locator('button:has-text("Edit")').first()).toBeVisible();

    // Point 23: BOTH linked systems present, each carrying its own
    // Effective From / Effective Until — not a single shared value across
    // the whole drawing, which is what makes per-revision history possible.
    const table = page.locator('table').first();
    await expect(table).toContainText('2607-01-P01');
    await expect(table).toContainText('FIRST_P&ID');
    await expect(table).toContainText('2607-01-P02');
    await expect(table).toContainText('REPLACE_FILE_TESTING');

    const p01Row = page.locator('tr:has-text("2607-01-P01")').first();
    await expect(p01Row).toContainText('R00');
    await expect(p01Row).toContainText('Ongoing');
    const p02Row = page.locator('tr:has-text("2607-01-P02")').first();
    await expect(p02Row).toContainText('R00');
    await expect(p02Row).toContainText('Ongoing');
  });
});
