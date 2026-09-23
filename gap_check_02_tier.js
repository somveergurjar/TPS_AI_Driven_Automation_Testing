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
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page);

  await page.goto(`${BASE_URL}/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.waitForSelector('table', { timeout: 15000 }).catch(() => {});

  // Click the row text directly inside the table to avoid matching sidebar text
  const row = page.locator('table tbody tr', { hasText: 'JOHN CENA' }).first();
  await row.locator('td').first().click().catch(async () => { await row.click().catch(()=>{}); });
  await page.waitForTimeout(2000);
  console.log('URL after click:', page.url());

  const fullText = await page.locator('body').innerText();
  console.log('FULL PAGE TEXT:\n' + fullText);

  await browser.close();
})();
