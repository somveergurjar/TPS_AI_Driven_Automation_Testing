require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

async function login(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async()=>{ await page.click('button[type="submit"]').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1000 } });
  await login(page);

  await page.goto(`${BASE_URL}/plant-owners`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('table tbody tr', { hasText: 'AMAZON' }).first().locator('td').first().click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.locator('text=Users').nth(1).click().catch(() => {});
  await page.waitForTimeout(1500);
  const actionIcon = page.locator('text=john cena').locator('xpath=ancestor::*[self::tr or self::div][1]').locator('svg, button').last();
  await actionIcon.click().catch(() => {});
  await page.waitForTimeout(2000);

  // ROUTE A (Plant Owners > Users > Project Access, matches Julin's "options are there" screenshot):
  // Click the row action for the existing 2608-03 grant to open its edit/view form
  const grantRowAction = page.locator('text=2608-03').locator('xpath=ancestor::*[self::tr or self::div][1]').locator('svg, button').last();
  await grantRowAction.click().catch(async () => {
    await page.locator('text=Edit').last().click().catch(() => {});
  });
  await page.waitForTimeout(2000);
  console.log('ROUTE A (via Plant Owners>Users>Project Access) URL:', page.url());
  await page.screenshot({ path: 'ROUTE_A_via_planetowners_users.png', fullPage: true });
  const tA = await page.locator('body').innerText();
  console.log('ROUTE A TEXT:\n', tA.slice(0, 1500));

  await browser.close();
})();
