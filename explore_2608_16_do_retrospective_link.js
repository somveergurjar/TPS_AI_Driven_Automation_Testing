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
  await page.locator('text=2608-16-P01-R00').first().click();
  await page.waitForTimeout(2000);
  await page.locator('text=Drawings').first().click();
  await page.waitForTimeout(1500);

  await page.locator('button:has-text("Link Existing Drawing (Retrospective)")').click();
  await page.waitForTimeout(1000);

  await page.locator('text=2608-16-GA01').first().click();
  await page.waitForTimeout(500);
  console.log('--- before confirm ---');
  console.log((await page.locator('body').innerText()).slice(-1500));

  await page.locator('button:has-text("Link to R00")').click();
  await page.waitForTimeout(2000);
  console.log('--- after linking to R00 ---');
  console.log((await page.locator('body').innerText()).slice(-2500));

  // now check GA01's own Linked Systems tab to see the resulting Effective From/Until
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.click('text=Projects');
  await page.waitForSelector('input[placeholder="Search Projects..."]', { timeout: 15000 });
  await page.fill('input[placeholder="Search Projects..."]', '2608-16');
  await page.waitForTimeout(1500);
  await page.locator('text=2608-16').first().click();
  await page.waitForTimeout(2000);
  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1000);
  await page.locator('[role="tab"]:has-text("Drawings"), a:has-text("Drawings"), button:has-text("Drawings")').first().click();
  await page.waitForTimeout(1500);
  const row = page.locator('tr:has-text("2608-16-GA01")').first();
  await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
  await page.waitForTimeout(2000);
  await page.locator('text=Linked Objects').first().click();
  await page.waitForTimeout(1500);
  console.log('--- GA01 Linked Systems after retrospective link ---');
  console.log((await page.locator('body').innerText()).slice(-2500));

  await browser.close();
})();
