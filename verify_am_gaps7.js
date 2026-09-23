require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/88a292fd-5ac8-46b1-b564-3021f79963df/scratchpad/am_verify';

const BASE_URL = process.env.BASE_URL;
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});

  await page.goto(BASE_URL + '/users', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const row = page.locator('tr', { hasText: 'ROGGER_CLIENT' }).first();
  await row.locator('button, a').last().click();
  await page.waitForTimeout(1500);

  console.log('=== Profile tab (default) ===');
  await page.screenshot({ path: path.join(OUT_DIR, '16_rogger_profile_tab.png'), fullPage: true });
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  console.log('=== Access Renewals page check ===');
  await page.goto(BASE_URL + '/access-renewals', { waitUntil: 'domcontentloaded' }).catch(async () => {
    await page.click('text=Access Renewals').catch(() => {});
  });
  await page.waitForTimeout(2000);
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '17_access_renewals_page.png'), fullPage: true });
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  await browser.close();
})();
