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

  await page.click('text=Projects');
  await page.waitForSelector('input[placeholder="Search Projects..."]', { timeout: 15000 });
  await page.fill('input[placeholder="Search Projects..."]', '2608-16');
  await page.waitForTimeout(1500);
  await page.locator('text=2608-16').first().click();
  await page.waitForTimeout(2000);

  await page.locator('text=2608-16-P01').first().click();
  await page.waitForTimeout(1500);
  await page.locator('text=2608-16-P01-R01').first().click();
  await page.waitForTimeout(2000);
  const equipTab = page.locator('text=Areas').locator('xpath=following-sibling::*[1]');
  await equipTab.click();
  await page.waitForTimeout(1500);

  await page.locator('button:has-text("Add Equipment")').first().click();
  await page.waitForTimeout(1500);
  console.log('--- Add Equipment modal ---');
  console.log((await page.locator('body').innerText()).slice(-2500));

  const inputs = page.locator('input');
  const ic = await inputs.count();
  console.log('input count:', ic);
  for (let i = 0; i < Math.min(ic, 15); i++) {
    console.log(i, await inputs.nth(i).getAttribute('placeholder'), await inputs.nth(i).getAttribute('name'));
  }

  await browser.close();
})();
