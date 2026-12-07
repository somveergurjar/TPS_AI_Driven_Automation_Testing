// spec: user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md (Point 13)
// seed: tests/controlled_drawings_module/setup.ts
//
// Read-only: just logs in as each role and inspects the sidebar. No data is
// created, edited, or deleted. Requires ENGINEER_EMAIL/PASSWORD and
// CLIENT_ADMIN_EMAIL/PASSWORD in .env — tests skip (not fail) if unset.

import { test, expect } from '@playwright/test';
import { ControlledDrawingsHelpers, TEST_CONFIG } from './setup';

test.describe('Controlled Drawings — Audit Log restricted to TPS SuperAdmin/Engineer (Point 13)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('TC_CTRLDWG_P13_001 – Super Admin sees Audit Log in the sidebar', { tag: '@smoke' }, async ({ page }) => {
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login();
    await expect(page.locator('text=Audit Log').first()).toBeVisible();
  });

  test('TC_CTRLDWG_P13_002 – TPS Engineer sees Audit Log in the sidebar', { tag: '@smoke' }, async ({ page }) => {
    test.skip(!TEST_CONFIG.tpsEngineer.email, 'ENGINEER_EMAIL/ENGINEER_PASSWORD not set in .env');
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login(TEST_CONFIG.tpsEngineer.email, TEST_CONFIG.tpsEngineer.password);
    await expect(page.locator('text=Audit Log').first()).toBeVisible();
  });

  test('TC_CTRLDWG_P13_003 – Client Admin does NOT see Audit Log in the sidebar', { tag: '@smoke' }, async ({ page }) => {
    test.skip(!TEST_CONFIG.clientAdmin.email, 'CLIENT_ADMIN_EMAIL/CLIENT_ADMIN_PASSWORD not set in .env');
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login(TEST_CONFIG.clientAdmin.email, TEST_CONFIG.clientAdmin.password);
    await expect(page.locator('text=Audit Log')).toHaveCount(0);
  });
});
