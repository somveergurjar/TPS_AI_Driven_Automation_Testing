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

  await page.locator('text=Revision History').first().click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Create New Revision")').first().click();
  await page.waitForTimeout(1500);

  // fill file inputs
  const fileInputs = page.locator('input[type="file"]');
  const fc = await fileInputs.count();
  console.log('file inputs in modal:', fc);
  for (let i = 0; i < fc; i++) {
    console.log(i, await fileInputs.nth(i).getAttribute('accept'));
  }
  await fileInputs.nth(0).setInputFiles(ISSUE_PDF);
  await page.waitForTimeout(500);
  await fileInputs.nth(1).setInputFiles(SOURCE_STP);
  await page.waitForTimeout(500);

  // revision reason select
  const reasonSelect = page.locator('select').first();
  await reasonSelect.selectOption({ label: 'Design update' });
  await page.waitForTimeout(500);

  console.log('--- before submit ---');
  console.log((await page.locator('body').innerText()).slice(-2000));

  await page.locator('button:has-text("Create R01")').click();
  await page.waitForTimeout(2500);
  console.log('--- after submit ---');
  console.log((await page.locator('body').innerText()).slice(-2500));

  await browser.close();
})();
