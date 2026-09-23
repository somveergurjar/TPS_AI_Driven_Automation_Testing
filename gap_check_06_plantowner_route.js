require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

async function login(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async()=>{ await page.click('button[type="submit"]').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1000 } });
  await login(page);

  // Go to Plant Owners list
  await page.goto(`${BASE_URL}/plant-owners`, { waitUntil: 'domcontentloaded' }).catch(async () => {
    await page.locator('text=Plant Owners').first().click().catch(() => {});
  });
  await page.waitForTimeout(2000);
  console.log('Plant Owners URL:', page.url());
  await page.waitForSelector('table', { timeout: 15000 }).catch(() => {});
  const orgRows = await page.locator('table tbody tr').allInnerTexts();
  console.log('PLANT OWNER ORGS (' + orgRows.length + '):');
  orgRows.slice(0, 15).forEach((r, i) => console.log(`[${i}] ${r.replace(/\n/g, ' | ')}`));

  await browser.close();
})();
