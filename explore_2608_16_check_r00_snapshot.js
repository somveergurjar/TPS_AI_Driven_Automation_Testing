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
  console.log('--- system accordion, both revisions visible? ---');
  console.log((await page.locator('body').innerText()).slice(-2000));

  // click the R00 (Superseded) revision row specifically
  await page.locator('text=2608-16-P01-R00').first().click();
  await page.waitForTimeout(2000);
  console.log('--- after clicking R00 revision row ---', page.url());
  console.log((await page.locator('body').innerText()).slice(-2500));

  // try clicking Drawings tab within this historical view
  const drawingsTab = page.locator('text=Drawings').first();
  if (await drawingsTab.count()) {
    await drawingsTab.click();
    await page.waitForTimeout(1500);
    console.log('--- R00 Drawings tab content ---');
    console.log((await page.locator('body').innerText()).slice(-2500));
  }

  await browser.close();
})();
