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

  const selects = page.locator('select');
  await selects.nth(1).selectOption({ label: 'COMPONENT' });
  await page.waitForTimeout(400);

  const itemFamilyLabel = page.locator('text=Item Family Code').first();
  const itemFamilyField = itemFamilyLabel.locator('xpath=following-sibling::*[1]');
  await itemFamilyField.click();
  await page.waitForTimeout(600);
  await page.locator('text=PUMP', { exact: true }).first().click();
  await page.waitForTimeout(600);

  const mfgLabel = page.locator('text=Manufacturer Code').first();
  const mfgField = mfgLabel.locator('xpath=following-sibling::*[1]');
  await mfgField.click();
  await page.waitForTimeout(500);
  await page.locator('text=GRUNDFOS', { exact: true }).first().click();
  await page.waitForTimeout(600);

  const supLabel = page.locator('text=Supplier / Vendor Code').first();
  const supField = supLabel.locator('xpath=following-sibling::*[1]');
  await supField.click();
  await page.waitForTimeout(500);
  await page.locator('text=ALFA LAVAL', { exact: true }).first().click();
  await page.waitForTimeout(600);

  const supIdLabel = page.locator('text=Supplier Identification Number').first();
  const supIdField = supIdLabel.locator('xpath=following-sibling::input[1]');
  console.log('supId input count:', await supIdField.count());
  await supIdField.fill(SUP_ID);
  await page.waitForTimeout(400);

  console.log('--- state before save ---');
  console.log((await page.locator('body').innerText()).slice(0, 2000));

  await page.locator('button:has-text("Save Equipment")').click();
  await page.waitForTimeout(2500);
  console.log('--- after save ---', SUP_ID);
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  await browser.close();
})();
