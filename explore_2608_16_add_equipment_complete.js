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

  await page.locator('text=2608-16-P01').first().click();
  await page.waitForTimeout(1500);
  await page.locator('text=2608-16-P01-R01').first().click();
  await page.waitForTimeout(2000);
  const equipTab = page.locator('text=Areas').locator('xpath=following-sibling::*[1]');
  await equipTab.click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Add Equipment")').first().click();
  await page.waitForTimeout(1500);

  const supplierLabel = page.locator('text=Supplier *').first();
  const supplierField = supplierLabel.locator('xpath=following-sibling::*[1]');
  await supplierField.click();
  await page.waitForTimeout(800);
  await page.locator('text=FLOWTECH SYSTEMS', { exact: true }).first().click();
  await page.waitForTimeout(1000);

  const itemFamilyLabel = page.locator('text=Item Family Code *').first();
  const itemFamilyField = itemFamilyLabel.locator('xpath=following-sibling::*[1]');
  await itemFamilyField.click();
  await page.waitForTimeout(800);
  await page.locator('text=PUMP', { exact: true }).first().click();
  await page.waitForTimeout(1000);

  const supIdLabel = page.locator('text=Supplier Identification Number (Master Key) *').first();
  const supIdField = supIdLabel.locator('xpath=following-sibling::*[1]');
  await supIdField.click();
  await page.waitForTimeout(800);
  await page.locator('text=V-1002-A').first().click();
  await page.waitForTimeout(1000);

  console.log('--- after selecting master equipment record ---');
  console.log((await page.locator('body').innerText()).slice(-2200));

  // TAG CONFIGURATION
  const areaCodeLabel = page.locator('text=Area Code *').first();
  const areaCodeField = areaCodeLabel.locator('xpath=following-sibling::*[1]');
  console.log('area code field tag:', await areaCodeField.evaluate(el => el.tagName));
  await areaCodeField.click();
  await page.waitForTimeout(600);
  console.log('--- area code options ---');
  console.log((await page.locator('body').innerText()).slice(-1200));

  await browser.close();
})();
