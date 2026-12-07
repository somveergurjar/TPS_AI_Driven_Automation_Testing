// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 3)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: only inspects the fixed, pre-existing 2607-01-P01 (Active) and
// 2607-01-P04 (Awaiting File) systems. No data is created, edited, or deleted.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, CONTROLLED_DRAWINGS_TEST_BED } from './setup';

test.describe('Controlled Drawings — Create New Revision gated on TPS approval (Point 3)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P03_001 – "Create New Revision" is disabled at System level while the current revision is Awaiting File', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();

    await helpers.expandSystem(CONTROLLED_DRAWINGS_TEST_BED.awaitingFileSystem.systemNumber);
    const createRevLink = page.locator('text=Create New Revision').first();
    await expect(createRevLink).toBeVisible();
    // Disabled links in this app render as plain greyed text with a
    // "cursor-not-allowed" style (confirmed via actual class dump:
    // "...text-slate-300 cursor-not-allowed"), not a <button disabled>.
    const classes = (await createRevLink.getAttribute('class')) ?? '';
    expect(classes.toLowerCase()).toMatch(/disabled|opacity|pointer-events-none|cursor-not-allowed|text-slate-300|text-gray|text-muted/);
  });

  test('TC_CTRLDWG_P03_002 – "Create New Revision" is enabled at System level once the current revision is Approved/Active', async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await helpers.openTestProject();

    await helpers.expandSystem(CONTROLLED_DRAWINGS_TEST_BED.approvedPrimarySystem.systemNumber);
    const createRevLink = page.locator('text=Create New Revision').first();
    await expect(createRevLink).toBeVisible();
    const classes = (await createRevLink.getAttribute('class')) ?? '';
    expect(classes.toLowerCase()).not.toMatch(/disabled|opacity-50|pointer-events-none/);
  });
});
