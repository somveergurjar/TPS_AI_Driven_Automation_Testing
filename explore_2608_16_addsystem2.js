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

  const addSystemBtn = page.locator('button:has-text("Add System")').first();
  await addSystemBtn.waitFor({ state: 'visible', timeout: 15000 });
  await addSystemBtn.click();
  await page.waitForTimeout(1000);

  // Inspect input fields
  const inputs = page.locator('input');
  const count = await inputs.count();
  console.log('input count in modal context:', count);
  for (let i = 0; i < count; i++) {
    const el = inputs.nth(i);
    console.log(i, 'placeholder=', await el.getAttribute('placeholder'), 'name=', await el.getAttribute('name'), 'type=', await el.getAttribute('type'), 'value=', await el.inputValue().catch(()=>'?'));
  }

  await page.locator('input').last().fill('POINT6 TEST SYSTEM');
  await page.waitForTimeout(500);
  await page.locator('button:has-text("Create & Open")').click();
  await page.waitForTimeout(2500);
  console.log('--- after create system ---', page.url());
  console.log((await page.locator('body').innerText()).slice(-3000));

  await browser.close();
})();
