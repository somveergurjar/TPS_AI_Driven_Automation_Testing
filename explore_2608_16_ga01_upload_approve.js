require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;

const ISSUE_PDF = path.resolve(__dirname, 'test-data/calibration-certificate-rev1.pdf');
const SOURCE_STP = path.resolve(__dirname, 'test-data/component-source-file/DRAWING-SOURCE.stp');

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
  const row = page.locator('tr:has-text("2608-16-GA01")').first();
  await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
  await page.waitForTimeout(2000);

  const pdfInput = page.locator('input[type="file"][accept=".pdf"]').first();
  await pdfInput.setInputFiles(ISSUE_PDF);
  await page.waitForTimeout(1000);
  const confirmBtn1 = page.locator('button:has-text("Confirm Upload")').first();
  if (await confirmBtn1.count()) { await confirmBtn1.click(); await page.waitForTimeout(2000); }

  const stpInput = page.locator('input[type="file"][accept=".stp,.step"]').first();
  await stpInput.setInputFiles(SOURCE_STP);
  await page.waitForTimeout(1000);
  const confirmBtn2 = page.locator('button:has-text("Confirm Upload")').first();
  if (await confirmBtn2.count()) { await confirmBtn2.click(); await page.waitForTimeout(2000); }

  console.log('--- after upload ---');
  console.log((await page.locator('body').innerText()).slice(-1500));

  // TPS approve via Approval Register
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
  await page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first().click();
  await page.waitForTimeout(1500);
  const approvalRow = page.locator('tr:has-text("2608-16-GA01")').first();
  await approvalRow.locator('text=/REVIEW/i').first().click();
  await page.waitForTimeout(2000);
  const approveBtn = page.locator('button:has-text("Approve")').first();
  await approveBtn.waitFor({ state: 'visible', timeout: 15000 });
  await approveBtn.click();
  await page.waitForTimeout(2000);
  console.log('--- after TPS approve ---');
  console.log((await page.locator('body').innerText()).slice(-1500));

  // Release now (Super Admin override) to push to client
  const releaseBtn = page.locator('button:has-text("Override - Release Now")').first();
  if (await releaseBtn.count()) {
    await releaseBtn.click();
    await page.waitForTimeout(1500);
    const confirmRelease = page.locator('button:has-text("Confirm"), button:has-text("Release")').last();
    if (await confirmRelease.count()) { await confirmRelease.click(); await page.waitForTimeout(2000); }
  }
  console.log('--- final GA01 approval state ---');
  console.log((await page.locator('body').innerText()).slice(-2000));

  await browser.close();
})();
