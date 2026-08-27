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

  const title = `POINT6 NOCLIENTAPPROVAL TEST ${Date.now()}`;
  await page.locator('input[placeholder="Enter drawing title" i]').fill(title);
  await page.waitForTimeout(300);
  const typeSelect = page.locator('select').first();
  await typeSelect.selectOption({ label: 'Component GA/3D' });
  await page.waitForTimeout(600);

  // toggle off Client Approval Required
  const toggle = page.locator('text=Client Approval Required').locator('xpath=following-sibling::*').first();
  console.log('--- modal state before toggling ---');
  console.log((await page.locator('body').innerText()).slice(-1800));

  // find the actual toggle button/switch element
  const switchBtn = page.locator('button[role="switch"], input[type="checkbox"]').first();
  const swCount = await switchBtn.count();
  console.log('switch elements found:', swCount);
  if (swCount) {
    await switchBtn.click();
    await page.waitForTimeout(500);
  }
  console.log('--- modal state after toggling ---');
  console.log((await page.locator('body').innerText()).slice(-1800));

  await browser.close();
})();
