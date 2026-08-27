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

  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1000);
  await page.locator('[role="tab"]:has-text("Drawings"), a:has-text("Drawings"), button:has-text("Drawings")').first().click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Add Drawing")').first().click();
  await page.waitForTimeout(1000);

  const title = `POINT6 NOCLIENT ${Date.now()}`;
  await page.locator('input[placeholder="Enter drawing title" i]').fill(title);
  const typeSelect = page.locator('select').first();
  await typeSelect.selectOption({ label: 'Component GA/3D' });
  await page.waitForTimeout(800);

  await page.getByRole('button', { name: /POINT6 TEST SYSTEM/ }).click();
  await page.waitForTimeout(800);
  console.log('--- after selecting type + system, before toggle ---');
  console.log((await page.locator('body').innerText()).slice(-1800));

  const toggleBtn = page.locator('button.inline-flex.rounded-full').first();
  await toggleBtn.click({ force: true });
  await page.waitForTimeout(800);
  console.log('--- after toggle ---');
  console.log((await page.locator('body').innerText()).slice(-1800));

  await page.locator('button:has-text("Create Drawing")').click();
  await page.waitForTimeout(2500);
  console.log('--- created ---', title);
  console.log((await page.locator('body').innerText()).slice(-1500));

  await browser.close();
})();
