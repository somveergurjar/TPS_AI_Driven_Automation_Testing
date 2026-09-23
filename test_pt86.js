require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;
const ENGINEER_EMAIL = process.env.ENGINEER_EMAIL;
const ENGINEER_PASSWORD = process.env.ENGINEER_PASSWORD;

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

async function openDrawingApproved(page, drawingNo) {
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
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  console.log('########## POINT 86: UT01 (Client Approval NOT REQUIRED, TPS Approved/Active) — Super Admin view ##########');
  const ctxSA = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageSA = await ctxSA.newPage();
  await login(pageSA, EMAIL, PASSWORD);
  await openDrawingApproved(pageSA, '2609-01-UT01');
  let t = await pageSA.locator('body').innerText();
  console.log('--- Overview (Super Admin) ---');
  console.log(t.substring(0, 2500));
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT01_SA_overview.png'), fullPage: true });

  await pageSA.locator('text=Approval Details').first().click();
  await pageSA.waitForTimeout(2000);
  t = await pageSA.locator('body').innerText();
  console.log('--- Approval Details (Super Admin) ---');
  console.log(t);
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT01_SA_approval_details.png'), fullPage: true });

  console.log('\n########## Engineer view of same drawing ##########');
  const ctxEng = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageEng = await ctxEng.newPage();
  await login(pageEng, ENGINEER_EMAIL, ENGINEER_PASSWORD);
  await openDrawingApproved(pageEng, '2609-01-UT01');
  await pageEng.locator('text=Approval Details').first().click();
  await pageEng.waitForTimeout(2000);
  const tEng = await pageEng.locator('body').innerText();
  console.log(tEng);
  await pageEng.screenshot({ path: path.join(OUT_DIR, 'pt86_UT01_Engineer_approval_details.png'), fullPage: true });

  await browser.close();
})();
