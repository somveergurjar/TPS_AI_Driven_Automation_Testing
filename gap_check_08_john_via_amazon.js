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

  await page.goto(`${BASE_URL}/plant-owners`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('table tbody tr', { hasText: 'AMAZON' }).first().locator('td').first().click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.locator('text=Users').nth(1).click().catch(() => {});
  await page.waitForTimeout(1500);

  // Click "john cena" row within this org's Users tab
  await page.locator('text=john cena').first().click().catch(() => {});
  await page.waitForTimeout(2000);
  console.log('URL after clicking john cena from AMAZON:', page.url());
  await page.screenshot({ path: 'route_b2_john_cena_from_amazon.png', fullPage: true });
  const t = await page.locator('body').innerText();
  console.log('PAGE TEXT:\n', t.slice(0, 2000));

  await browser.close();
})();
