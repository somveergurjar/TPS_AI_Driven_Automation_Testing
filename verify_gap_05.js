require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/88a292fd-5ac8-46b1-b564-3021f79963df/scratchpad/am_verify';

const BASE_URL = process.env.BASE_URL;
const ENG_EMAIL = process.env.ENGINEER_EMAIL;
const ENG_PASSWORD = process.env.ENGINEER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('=== Login as Engineer ===');
  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', ENG_EMAIL);
  await page.fill('input[type="password"]', ENG_PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  console.log('Post-login URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'gap05_engineer_dashboard.png') });

  console.log('=== Go to Users, find ROGGER_CLIENT (has grant on 2609-01), open Manage Access ===');
  await page.goto(BASE_URL + '/users', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const row = page.locator('tr', { hasText: 'ROGGER_CLIENT' }).first();
  console.log('Row found:', await row.count());
  if (await row.count() === 0) {
    console.log('Engineer cannot see this user row or Users page differs — dumping body');
    console.log((await page.locator('body').innerText()).slice(0, 1500));
  } else {
    await row.locator('button, a').last().click();
    await page.waitForTimeout(1500);
    console.log('Manage Access URL:', page.url());
    const projTab = page.locator('button:has-text("Project Access")').first();
    if (await projTab.count() > 0) {
      await projTab.click();
      await page.waitForTimeout(1500);
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'gap05_engineer_project_access_view.png'), fullPage: true });
    console.log((await page.locator('body').innerText()).slice(0, 2000));

    // Try clicking Edit (pencil) icon on a grant row to see Drawing Approval Authority field
    const editIcon = page.locator('table tbody tr').first().locator('button, a').first();
    console.log('Edit icon count:', await editIcon.count());
    if (await editIcon.count() > 0) {
      await editIcon.click().catch(() => {});
      await page.waitForTimeout(1200);
      console.log('=== Edit Project Access form (as Engineer) ===');
      await page.screenshot({ path: path.join(OUT_DIR, 'gap05_engineer_edit_grant_form.png'), fullPage: true });
      console.log((await page.locator('body').innerText()).slice(0, 2000));
      const approvalToggle = page.locator('text=/approv/i');
      console.log('Elements matching /approv/i:', await approvalToggle.count());
      const toggleTexts = await approvalToggle.allTextContents();
      console.log('Approval-related text:', JSON.stringify(toggleTexts));
    }
  }

  await browser.close();
})();
