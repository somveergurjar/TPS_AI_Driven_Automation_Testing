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
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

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

  const row = page.locator('tr:has-text("2609-01-LA08")').first();
  const reviewBtn = row.locator('button:has-text("Review")').first();
  console.log('review button count:', await reviewBtn.count());
  await reviewBtn.scrollIntoViewIfNeeded();
  await reviewBtn.click();
  console.log('clicked, waiting...');
  await page.waitForTimeout(4000);
  console.log('URL after click:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '06_after_review_click.png'), fullPage: true });
  console.log('--- body text ---');
  console.log((await page.locator('body').innerText()).slice(0, 4000));

  await browser.close();
})();
