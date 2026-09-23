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

async function openDrawing(page, drawingNo) {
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
  const row = page.locator('tr', { hasText: drawingNo }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.locator('button').last().click();
  await page.waitForTimeout(2500);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctxSA = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageSA = await ctxSA.newPage();
  await login(pageSA, EMAIL, PASSWORD);
  await openDrawing(pageSA, '2609-01-UT02');
  await pageSA.locator('text=Approval Details').first().click();
  await pageSA.waitForTimeout(2000);
  let t = await pageSA.locator('body').innerText();
  console.log('########## UT02 Approval Details BEFORE approval (Super Admin) ##########');
  console.log(t);
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_before_approval.png'), fullPage: true });

  const completeBtn = pageSA.locator('button:has-text("Complete TPS Review")').first();
  console.log('Complete TPS Review button count:', await completeBtn.count());
  await completeBtn.click();
  await pageSA.waitForTimeout(1500);
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_review_modal.png'), fullPage: true });
  const modalText = await pageSA.locator('body').innerText();
  console.log('--- Complete TPS Review modal ---');
  console.log(modalText.substring(modalText.length - 2000));

  // Try to approve within the modal
  const approveOpt = pageSA.locator('button:has-text("Approve"), input[value="approve"]').first();
  if (await approveOpt.count() > 0) { await approveOpt.click().catch(()=>{}); }
  const submitBtn = pageSA.locator('button:has-text("Submit"), button:has-text("Confirm")').last();
  if (await submitBtn.count() > 0) { await submitBtn.click().catch(()=>{}); }
  await pageSA.waitForTimeout(2000);
  t = await pageSA.locator('body').innerText();
  console.log('\n########## UT02 Approval Details AFTER approval attempt (Super Admin) ##########');
  console.log(t);
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_after_approval.png'), fullPage: true });

  await browser.close();
})();
