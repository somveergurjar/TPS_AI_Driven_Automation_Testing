// Access Management SMOKE (fast, read-only): Super Admin reaches the three registries that make up access management.
// Per-registry depth lives in plant_owner_module, external_module, users_module; this is the cross-module sanity check.
// Re-run: npm run suite -- smoke am     (or)  npx playwright test tests/access_management_module/access-management-smoke.spec.ts --project=chromium --workers=1
import { test, expect } from '@playwright/test';
import { loginAs } from '../support/loginFlow';
import { rec } from '../support/scratch';

const TAGS = ['@smoke', '@regression', '@access_management'];
const REGISTRIES = [
  { id: 'AM-SMOKE-1', menu: 'Plant Owners', url: '/plant-owners' },
  { id: 'AM-SMOKE-2', menu: 'Externals', url: '/externals' },
  { id: 'AM-SMOKE-3', menu: 'Users', url: '/users' },
];

test.describe('Access Management smoke', () => {
  for (const r of REGISTRIES) {
    test(`${r.id} Super Admin opens ${r.menu} and sees rows`, { tag: TAGS }, async ({ page }) => {
      test.setTimeout(240000);
      await loginAs(page, 'superAdmin');
      await page.locator('nav, aside').getByText(r.menu, { exact: true }).first().click({ timeout: 30000 });
      await page.locator('table tbody tr').first().waitFor({ timeout: 45000 });
      // a real data row, not a "Loading..." / "No records" placeholder
      const isData = (t: string) => t.trim().length > 3 && !/loading|no (data|records|results|users|externals|plant)/i.test(t);
      await expect.poll(async () => isData(await page.locator('table tbody tr').first().innerText()), { timeout: 45000, message: 'first row is still a placeholder' }).toBe(true);
      const rows = await page.locator('table tbody tr').count();
      const first = (await page.locator('table tbody tr').first().innerText()).replace(/\s+/g, ' ').slice(0, 60);
      const onUrl = page.url().includes(r.url);
      rec(r.id, rows > 0 && onUrl ? 'PASS' : 'FAIL', `${r.menu}: url=${page.url()} rows=${rows} firstRow="${first}"`);
      expect(onUrl, `should be on ${r.url}`).toBe(true);
      expect(rows).toBeGreaterThan(0);
    });
  }
});
