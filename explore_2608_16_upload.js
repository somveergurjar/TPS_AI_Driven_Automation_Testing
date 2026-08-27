require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;

const ISSUE_PDF = path.resolve(__dirname, 'test-data/calibration-certificate-rev1.pdf');
const SOURCE_DWG = path.resolve(__dirname, 'test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');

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
  await page.waitForTimeout(2000);

  const row = page.locator('tr:has-text("2608-16-P01")').first();
  await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
  await page.waitForTimeout(2000);

  // Upload Issue PDF
  const pdfInput = page.locator('input[type="file"][accept=".pdf"]').first();
  await pdfInput.setInputFiles(ISSUE_PDF);
  await page.waitForTimeout(1000);
  console.log('--- after pdf select ---');
  console.log((await page.locator('body').innerText()).slice(-1500));
  const confirmBtn1 = page.locator('button:has-text("Confirm Upload")').first();
  if (await confirmBtn1.count()) {
    await confirmBtn1.click();
    await page.waitForTimeout(2000);
  }

  // Upload Source File (dwg)
  const dwgInput = page.locator('input[type="file"][accept=".dwg"]').first();
  await dwgInput.setInputFiles(SOURCE_DWG);
  await page.waitForTimeout(1000);
  console.log('--- after dwg select ---');
  console.log((await page.locator('body').innerText()).slice(-1500));
  const confirmBtn2 = page.locator('button:has-text("Confirm Upload")').first();
  if (await confirmBtn2.count()) {
    await confirmBtn2.click();
    await page.waitForTimeout(2000);
  }

  console.log('--- final state ---');
  console.log((await page.locator('body').innerText()).slice(-2000));

  await browser.close();
})();
