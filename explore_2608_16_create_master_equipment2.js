require('dotenv').config();
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;
const SUP_ID = `POINT6TEST-${Date.now()}`;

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
  await page.locator('button:has-text("New Equipment")').first().click();
  await page.waitForTimeout(1500);

  // ITEM CLASS CODE select
  const selects = page.locator('select');
  console.log('select count:', await selects.count());
  await selects.nth(1).selectOption({ label: 'COMPONENT' });
  await page.waitForTimeout(400);

  // ITEM FAMILY CODE - find its input/combobox
  const itemFamilyLabel = page.locator('text=Item Family Code').first();
  const itemFamilyField = itemFamilyLabel.locator('xpath=following-sibling::*[1]');
  console.log('item family field tag:', await itemFamilyField.evaluate(el => el.tagName));
  await itemFamilyField.click();
  await page.waitForTimeout(600);
  console.log('--- after clicking item family field ---');
  console.log((await page.locator('body').innerText()).slice(-1200));

  await browser.close();
})();
