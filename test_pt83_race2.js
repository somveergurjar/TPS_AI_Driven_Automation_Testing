require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;
const DUMMY_FILE = path.join(OUT_DIR, '_qa_pt83_evidence.txt');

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
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2000);
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  const ctxA = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageA = await ctxA.newPage();
  await login(pageA, EMAIL, PASSWORD);
  await openDrawing(pageA, '2609-01-LA09');
  console.log('Page A loaded LA09 Approval Details (will remain stale, no refresh).');
  const recallBtnA = pageA.locator('button:has-text("Recall From Client Review")').first();
  console.log('Page A Recall button visible:', await recallBtnA.count());

  const ctxB = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageB = await ctxB.newPage();
  await login(pageB, EMAIL, PASSWORD);
  await openDrawing(pageB, '2609-01-LA09');
  console.log('Page B loaded LA09, now recording an Approved decision...');
  await pageB.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click();
  await pageB.waitForTimeout(800);
  await pageB.locator('input[placeholder="Client representative\'s name"]').fill('Rogger Cliff (QA race test)');
  await pageB.locator('input[type="date"]').fill('2026-09-21');
  await pageB.locator('select').selectOption({ label: 'Email' });
  await pageB.locator('textarea').first().fill('QA race-condition test: approving LA09 from Page B while Page A holds a stale pre-approval view, to check the Recall error message shown on Page A.');
  const fileInputs = pageB.locator('input[type="file"]');
  await fileInputs.first().setInputFiles(DUMMY_FILE);
  await pageB.waitForTimeout(500);
  await pageB.screenshot({ path: path.join(OUT_DIR, 'pt83race2_B_filled.png'), fullPage: true });
  const recordBtn = pageB.locator('button:has-text("Record Decision")').last();
  console.log('Record Decision button disabled?', await recordBtn.isDisabled().catch(()=>'n/a'));
  await recordBtn.click();
  await pageB.waitForTimeout(2500);
  const bText = await pageB.locator('body').innerText();
  console.log('--- Page B state after submit ---');
  console.log(bText.substring(0, 900));
  await pageB.screenshot({ path: path.join(OUT_DIR, 'pt83race2_B_after.png'), fullPage: true });

  console.log('\n--- Now attempting Recall on Page A (stale, should be blocked since LA09 is now Approved) ---');
  await recallBtnA.click();
  await pageA.waitForTimeout(1000);
  const reasonBox = pageA.locator('textarea').first();
  if (await reasonBox.count() > 0) {
    await reasonBox.fill('QA race-condition test - attempting recall right after another session approved this same drawing.');
  }
  await pageA.screenshot({ path: path.join(OUT_DIR, 'pt83race2_A_dialog.png'), fullPage: true });
  const confirmBtn = pageA.locator('button:has-text("Confirm Recall")').first();
  console.log('Confirm Recall button count on Page A:', await confirmBtn.count());
  if (await confirmBtn.count() > 0) {
    await confirmBtn.click();
    await pageA.waitForTimeout(2000);
    const aText = await pageA.locator('body').innerText();
    console.log('--- Page A result after Confirm Recall on now-approved drawing (STALE STATE TEST) ---');
    console.log(aText.substring(0, 2500));
    await pageA.screenshot({ path: path.join(OUT_DIR, 'pt83race2_A_result.png'), fullPage: true });
  }

  await browser.close();
})();
