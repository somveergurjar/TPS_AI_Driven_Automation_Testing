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

  // ROUTE A: Users > John Cena > Project Access tab (read only, no save)
  await page.goto(`${BASE_URL}/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.waitForSelector('table', { timeout: 15000 }).catch(() => {});
  const row = page.locator('table tbody tr', { hasText: 'JOHN CENA' }).first();
  await row.locator('td').first().click().catch(async () => { await row.click().catch(()=>{}); });
  await page.waitForTimeout(2000);
  console.log('Landed on:', page.url());
  await page.screenshot({ path: 'route_a1_manage_account.png', fullPage: true });

  // Try clicking a "Project Access" tab if this user detail view has tabs
  const paTab = page.locator('text=Project Access').first();
  if (await paTab.count() > 0) {
    await paTab.click().catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'route_a2_project_access_tab.png', fullPage: true });
    const bodyTxt = await page.locator('body').innerText();
    console.log('ROUTE A Project Access tab text:\n', bodyTxt.slice(0, 2000));
  } else {
    console.log('No Project Access tab found on this user detail screen.');
  }

  await browser.close();
})();
