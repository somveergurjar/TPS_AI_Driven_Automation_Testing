require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\266d2896-f22e-4e71-a89d-c5d11aa3525f\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

(async () => {
  if (!EMAIL || !PASSWORD) {
    console.log('MISSING CLIENT_ADMIN_EMAIL/PASSWORD in .env');
    process.exit(1);
  }
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('--- Logging in as CLIENT_ADMIN:', EMAIL, '---');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async () => {
    await page.click('button[type="submit"]').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
  console.log('Landed at:', page.url());

  await page.screenshot({ path: path.join(OUT_DIR, '01_after_login.png') });

  console.log('--- Navigating to Projects -> 2609-01 ---');
  await page.click('text=Projects').catch(() => {});
  await page.waitForSelector('input[placeholder="Search Projects..."]', { timeout: 15000 }).catch(() => {});
  await page.fill('input[placeholder="Search Projects..."]', '2609-01').catch(() => {});
  await page.waitForTimeout(1500);
  await page.locator('text=2609-01').first().click().catch(async (e) => {
    console.log('Could not click project 2609-01:', e.message);
  });
  await page.waitForTimeout(2000);
  console.log('After project click, URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '02_project_page.png') });

  console.log('--- Body text snapshot (project landing) ---');
  console.log((await page.locator('body').innerText()).slice(0, 2000));

  await browser.close();
})();
