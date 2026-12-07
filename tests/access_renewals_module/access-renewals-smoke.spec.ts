// Access Renewals SMOKE (fast, read-only, submits nothing). Source: Access_Renewals_Module_TestCases.md TC_AR_001, TC_AR_005/006.
// Re-run: npm run suite -- smoke ar     (or)  npx playwright test tests/access_renewals_module/access-renewals-smoke.spec.ts --project=chromium --workers=1
import { test, expect, Page } from '@playwright/test';
import { loginAs, hasCreds, RoleName } from '../support/loginFlow';
import { rec } from '../support/scratch';

const TAGS = ['@smoke', '@regression', '@access_renewals'];
const entry = (page: Page) => page.locator('nav, aside').getByText('Access Renewals', { exact: true }).first();

test.describe('Access Renewals smoke', () => {
  test('AR-SMOKE-1 Super Admin sees the Access Renewals entry and the module opens (TC_AR_001)', { tag: TAGS }, async ({ page }) => {
    test.setTimeout(240000);
    await loginAs(page, 'superAdmin');
    await entry(page).click({ timeout: 30000 });
    await page.waitForTimeout(4000);
    const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    const hasDashboard = /pending|submitted|history|expiring|expired/i.test(body);
    rec('AR-SMOKE-1', hasDashboard ? 'PASS' : 'FAIL', `url=${page.url()} dashboardText=${hasDashboard}`);
    expect(hasDashboard, 'renewals dashboard text (counters / tabs) should be visible').toBe(true);
  });

  // Non-reviewer roles must not be offered the module (TC_AR_006). External is the requester role, not a reviewer.
  for (const role of ['external', 'affiliate'] as RoleName[]) {
    test(`AR-SMOKE-2 ${role} is not offered the Access Renewals review module (TC_AR_006)`, { tag: TAGS }, async ({ page }) => {
      test.setTimeout(240000);
      test.skip(!hasCreds(role), `no ${role} credentials in .env`);
      await loginAs(page, role);
      await page.waitForTimeout(3000);
      const shown = await entry(page).count();
      rec(`AR-SMOKE-2-${role}`, shown === 0 ? 'PASS' : 'FAIL', `Access Renewals sidebar entries=${shown}`);
      expect(shown, 'review module must not be shown to a non-reviewer').toBe(0);
    });
  }
});
