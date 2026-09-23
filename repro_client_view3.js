require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\266d2896-f22e-4e71-a89d-c5d11aa3525f\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async () => {
    await page.click('button[type="submit"]').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

  await page.locator('text=2609-01').first().click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.locator('text=PROJECT OVERALL').first().click().catch(() => {});
  await page.waitForTimeout(1000);
  await page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first().click();
  await page.waitForTimeout(1500);

  // Inspect the actual DOM anchor/href for the LA08 review link
  const row = page.locator('tr:has-text("2609-01-LA08")').first();
  const links = row.locator('a');
  const linkCount = await links.count();
  console.log('anchor count in row:', linkCount);
  for (let i = 0; i < linkCount; i++) {
    console.log(i, 'href=', await links.nth(i).getAttribute('href'), 'text=', await links.nth(i).innerText().catch(()=>''));
  }

  // Also dump full row outerHTML
  console.log('--- row HTML ---');
  console.log(await row.evaluate(el => el.outerHTML));

  await browser.close();
})();
