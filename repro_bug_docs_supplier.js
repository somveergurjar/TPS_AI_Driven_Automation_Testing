require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL;
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.goto(BASE_URL + '/equipment', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  await page.locator('table tbody tr').first().locator('a, td').first().click();
  await page.waitForTimeout(2500);
  await page.click('button:has-text("Documents Linking")');
  await page.waitForTimeout(2000);

  const text = await page.locator('body').innerText();
  const lines = text.split('\n');
  const supplierLines = lines.filter(l => l.includes('·') && (l.includes('Public') || l.includes('Internal Only')));
  const nonAlfa = supplierLines.filter(l => !l.includes('ALFA LAVAL'));
  console.log('Total supplier-tag lines found:', supplierLines.length);
  console.log('Non-ALFA-LAVAL supplier lines:', nonAlfa.length);
  console.log(JSON.stringify(nonAlfa.slice(0, 20), null, 2));

  await browser.close();
})();
