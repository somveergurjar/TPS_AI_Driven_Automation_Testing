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

  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1000);
  await page.locator('[role="tab"]:has-text("Drawings"), a:has-text("Drawings"), button:has-text("Drawings")').first().click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Add Drawing")').first().click();
  await page.waitForTimeout(1000);

  await page.locator('input[placeholder="Enter drawing title" i]').fill('TOGGLE PROBE');
  const typeSelect = page.locator('select').first();
  await typeSelect.selectOption({ label: 'Component GA/3D' });
  await page.waitForTimeout(600);

  // Find the label element and dump the DOM around it
  const label = page.locator('text=Client Approval Required').first();
  const html = await label.evaluate(el => {
    let parent = el.closest('div');
    for (let i = 0; i < 3 && parent.parentElement; i++) parent = parent.parentElement;
    return parent.outerHTML;
  });
  console.log('--- surrounding HTML (2000-5000) ---');
  console.log(html.slice(2000, 5000));

  // Click the actual toggle <button> element directly (the switch, not the modal's close X)
  const toggleBtn = page.locator('button.inline-flex.rounded-full').first();
  console.log('toggle button count:', await toggleBtn.count());
  const btnState = await toggleBtn.evaluate(el => ({ disabled: el.disabled, cls: el.className }));
  console.log('button state before click:', btnState);
  await toggleBtn.click({ force: true });
  await page.waitForTimeout(800);
  const btnState2 = await toggleBtn.evaluate(el => ({ disabled: el.disabled, cls: el.className }));
  console.log('button state after click:', btnState2);
  const label2 = page.locator('text=Client Approval Required').first();
  const html2 = await label2.evaluate(el => {
    let parent = el.closest('div');
    for (let i = 0; i < 2 && parent.parentElement; i++) parent = parent.parentElement;
    return parent.outerText;
  });
  console.log('--- section text after click ---');
  console.log(html2);

  await browser.close();
})();
