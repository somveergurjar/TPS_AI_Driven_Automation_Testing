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
  const projTab = page.locator('button:has-text("Project Access")').first();
  await projTab.click();
  await page.waitForTimeout(1500);

  console.log('=== Zoomed screenshot of Project Access table ===');
  const table = page.locator('table').first();
  await table.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: path.join(OUT_DIR, '14_project_access_table_full.png'), fullPage: true });

  const rows = page.locator('table tbody tr');
  const count = await rows.count();
  console.log('Grant rows:', count);
  for (let i = 0; i < count; i++) {
    const r = rows.nth(i);
    const text = await r.innerText();
    const btnCount = await r.locator('button, a').count();
    const btnTexts = await r.locator('button, a').allTextContents();
    console.log(`Row ${i}: text="${text.replace(/\n/g, ' | ')}" | action-elements=${btnCount} | action-texts=${JSON.stringify(btnTexts)}`);
    await r.screenshot({ path: path.join(OUT_DIR, `15_grant_row_${i}.png`) }).catch(() => {});
  }

  console.log('=== Check for any "Renew" text anywhere on page ===');
  const renewCount = await page.locator('text=/renew/i').count();
  console.log('Elements matching /renew/i:', renewCount);

  await browser.close();
})();
