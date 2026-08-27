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
  console.log('--- System R00 (Superseded) Drawings tab, checking GA01 row REV ---');
  console.log((await page.locator('body').innerText()).slice(-2000));

  // Click into GA01 row from this historical view
  const row = page.locator('tr:has-text("2608-16-GA01")').first();
  if (await row.count()) {
    console.log('--- GA01 row from R00 snapshot ---');
    console.log(await row.innerText());
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await page.waitForTimeout(2000);
    console.log('--- drawing opened from R00 snapshot context ---');
    console.log((await page.locator('body').innerText()).slice(-2000));
  }

  await browser.close();
})();
