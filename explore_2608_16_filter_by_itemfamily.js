require('dotenv').config();
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")');
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 15000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

  await page.goto(`${BASE_URL}/equipment`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const itemFamilyFilter = page.locator('th:has-text("Item Family Code") input[placeholder="Filter..."]').first();
  console.log('item family filter count:', await itemFamilyFilter.count());
  await itemFamilyFilter.fill('SOLENOID_VALVE');
  await page.waitForTimeout(1500);
  console.log('--- filtered by Item Family = SOLENOID_VALVE ---');
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  await browser.close();
})();
