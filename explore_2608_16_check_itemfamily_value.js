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

  await page.goto(`${BASE_URL}/equipment`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.locator('input[placeholder="Filter..."]').first().fill('E00002');
  await page.waitForTimeout(1500);
  const row = page.locator('tr:has-text("E00002")').first();
  await row.locator('text=E00002').first().click();
  await page.waitForTimeout(2000);

  const selects = page.locator('select');
  const sc = await selects.count();
  for (let i = 0; i < sc; i++) {
    const val = await selects.nth(i).inputValue().catch(()=>'?');
    const label = await selects.nth(i).evaluate(el => {
      const opt = el.options[el.selectedIndex];
      return opt ? opt.text : null;
    });
    console.log(i, 'value=', val, 'label=', label);
  }

  await browser.close();
})();
