// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 2)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: only inspects the fixed, pre-existing 2607-01-P01 record.
// No data is created, edited, or deleted.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Blank Linked To when no other links (Point 2)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P02_001 – A system-scope drawing with no other links shows a blank "Linked To" field, not a placeholder value', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();
    const { systemNumber, revisionLabel, drawingNumber } = CONTROLLED_DRAWINGS_TEST_BED.approvedPrimarySystem;
    await helpers.openSystemDrawingsTab(systemNumber, revisionLabel);

    // "Linked To" column in the Drawings grid should render as an em-dash, not a value
    const row = page.locator(`tr:has-text("${drawingNumber}")`).first();
    await expect(row).toBeVisible();
    const linkedToCell = row.locator('td').nth(6); // Drawing No, Rev, Type, Category, Title, Scope, Linked To
    await expect(linkedToCell).toHaveText('—');

    // Same on the drawing's own Overview tab
    await helpers.openDrawingByDrawingNumber(drawingNumber);
    const linkedToRow = page.locator('text=Linked To').locator('..');
    await expect(linkedToRow).toContainText('—');
  });
});
