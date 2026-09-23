require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

async function openDrawingApprovedActive(page, drawingNo) {
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('input[placeholder="Search Projects..."]', '2609-01');
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1500);
  await page.locator('text=Approvals').first().click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Approved / Active")').first().click();
  await page.waitForTimeout(1200);
  const row = page.locator('tr', { hasText: drawingNo }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.locator('button').last().click();
  await page.waitForTimeout(2500);
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2000);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page, EMAIL, PASSWORD);
  await openDrawingApprovedActive(page, '2609-01-UT02');
  const t = await page.locator('body').innerText();
  console.log('########## UT02 fresh Super Admin view after override ##########');
  console.log(t);
  const grantBtn = page.locator('button:has-text("Grant Authorized Access")').first();
  console.log('\nGrant Authorized Access button count:', await grantBtn.count());
  await page.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_SA_fresh_after_override.png'), fullPage: true });

  if (await grantBtn.count() > 0) {
    console.log('\n--- Clicking Grant Authorized Access ---');
    await grantBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT_DIR, 'pt86_grant_dialog.png'), fullPage: true });
    const t2 = await page.locator('body').innerText();
    console.log(t2.substring(t2.length - 2000));
    const confirmGrant = page.locator('button:has-text("Confirm"), button:has-text("Grant")').last();
    await confirmGrant.click();
    await page.waitForTimeout(2000);
    const t3 = await page.locator('body').innerText();
    console.log('\n--- After granting ---');
    console.log(t3);
    await page.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_after_grant.png'), fullPage: true });
  }

  await browser.close();
})();
