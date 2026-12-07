// Expert Categories SMOKE (fast, read-only): the module opens for Super Admin and is not offered to other roles.
// Re-run: npm run suite -- smoke ec     (or)  npx playwright test tests/expert_categories_module/expert-categories-smoke.spec.ts --project=chromium --workers=1
import { test, expect, Page } from '@playwright/test';
import { loginAs, hasCreds } from '../support/loginFlow';
import { rec } from '../support/scratch';

const TAGS = ['@smoke', '@regression', '@expert_categories'];
const side = (page: Page) => page.locator('nav, aside').getByText('Expert Categories', { exact: true }).first();

test.describe('Expert Categories smoke', () => {
  test('EC-SMOKE-1 Super Admin opens Expert Categories and sees the category list', { tag: TAGS }, async ({ page }) => {
    test.setTimeout(240000);
    await loginAs(page, 'superAdmin');
    await side(page).click({ timeout: 30000 });
    await page.getByRole('heading', { name: 'Expert Categories' }).waitFor({ timeout: 30000 });
    await page.locator('tbody tr').first().waitFor({ timeout: 30000 });
    const rows = await page.locator('tbody tr').count();
    rec('EC-SMOKE-1', rows > 0 ? 'PASS' : 'FAIL', `rows=${rows}`);
    expect(rows).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /Add Category/ })).toBeVisible();
  });

  test('EC-SMOKE-2 TPS Engineer is not offered Expert Categories (Super Admin only)', { tag: TAGS }, async ({ page }) => {
    test.setTimeout(240000);
    test.skip(!hasCreds('engineer'), 'no ENGINEER credentials in .env');
    await loginAs(page, 'engineer');
    await page.waitForTimeout(3000);
    const shown = await side(page).count();
    rec('EC-SMOKE-2', shown === 0 ? 'PASS' : 'FAIL', `Expert Categories sidebar entries for Engineer=${shown}`);
    expect(shown, 'Expert Categories must be Super Admin only').toBe(0);
  });
});
