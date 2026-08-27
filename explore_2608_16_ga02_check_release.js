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
  await page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first().click();
  await page.waitForTimeout(1500);
  console.log('--- approval register (default filter) ---');
  console.log((await page.locator('body').innerText()).slice(-1500));

  await page.locator('button:has-text("Approved / Active")').first().click();
  await page.waitForTimeout(1000);
  console.log('--- approval register (Approved/Active filter) ---');
  console.log((await page.locator('body').innerText()).slice(-1500));

  const approvalRow = page.locator('tr:has-text("2608-16-GA02")').first();
  console.log('--- GA02 row ---', await approvalRow.innerText());
  await approvalRow.locator('a, button').first().click();
  await page.waitForTimeout(2000);
  console.log('--- GA02 Approval Details full ---');
  console.log((await page.locator('body').innerText()).slice(-2500));

  const releaseBtn = page.locator('button:has-text("Override - Release Now"), button:has-text("Release")');
  console.log('release button count:', await releaseBtn.count());
  if (await releaseBtn.count()) {
    await releaseBtn.first().click();
    await page.waitForTimeout(1500);
    console.log('--- after clicking release ---');
    console.log((await page.locator('body').innerText()).slice(-2000));
  }

  await browser.close();
})();
