require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('input[placeholder="Search Projects..."]', '2609-01');
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1200);

  const text = await page.locator('body').innerText();
  console.log('=== Project list expanded ===');
  console.log(text.substring(0, 4000));
  await page.screenshot({ path: path.join(OUT_DIR, 'explore_01_project_expanded.png'), fullPage: true });

  // Now go to Project overall > Approvals to see all drawing statuses at a glance
  await page.waitForTimeout(1500);
  const projLink = page.locator('text=PROJECT OVERALL').first();
  if (await projLink.count() > 0) {
    await projLink.click();
    await page.waitForTimeout(2000);
    const t2 = await page.locator('body').innerText();
    console.log('=== Project overall page ===');
    console.log(t2.substring(0, 500));
    // Try Approvals tab
    const approvalsTab = page.locator('text=Approvals').first();
    if (await approvalsTab.count() > 0) {
      await approvalsTab.click();
      await page.waitForTimeout(1500);
      const t3 = await page.locator('body').innerText();
      console.log('=== Approvals Register (All) ===');
      console.log(t3);
      await page.screenshot({ path: path.join(OUT_DIR, 'explore_02_approvals_register.png'), fullPage: true });

      const approvedTab = page.locator('button:has-text("Approved / Active")').first();
      if (await approvedTab.count() > 0) {
        await approvedTab.click();
        await page.waitForTimeout(1200);
        const t4 = await page.locator('body').innerText();
        console.log('=== Approval Register (Approved/Active) ===');
        console.log(t4);
      }
    }
  }

  await browser.close();
})();
