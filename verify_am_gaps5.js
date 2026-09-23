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

  console.log('=== Go to Users, find ROGGER_CLIENT ===');
  await page.goto(BASE_URL + '/users', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const row = page.locator('tr', { hasText: 'ROGGER_CLIENT' }).first();
  console.log('ROGGER_CLIENT row count:', await row.count());
  await row.screenshot({ path: path.join(OUT_DIR, '11_rogger_row.png') }).catch(() => {});

  // Find and click the row action (Manage Access / eye icon / row link)
  const actionBtn = row.locator('button, a').last();
  console.log('Action buttons in row:', await row.locator('button, a').count());
  const allBtns = await row.locator('button, a').allTextContents();
  console.log('Row button texts:', JSON.stringify(allBtns));

  await actionBtn.click({ timeout: 10000 }).catch(async (e) => {
    console.log('last-button click failed:', e.message, '- trying row click');
    await row.click({ timeout: 10000 }).catch(() => {});
  });
  await page.waitForTimeout(2000);
  console.log('URL after click:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '12_rogger_manage_access.png'), fullPage: true });
  console.log((await page.locator('body').innerText()).slice(0, 2000));

  // Try Project Access tab
  const projTab = page.locator('button:has-text("Project Access")').first();
  if (await projTab.count() > 0) {
    await projTab.click();
    await page.waitForTimeout(1500);
    console.log('=== Project Access tab ===');
    await page.screenshot({ path: path.join(OUT_DIR, '13_project_access_tab.png'), fullPage: true });
    console.log((await page.locator('body').innerText()).slice(0, 3000));
  } else {
    console.log('No "Project Access" tab button found');
  }

  await browser.close();
})();
