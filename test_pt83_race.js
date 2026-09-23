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

  // Page A: stale session, opens LA08 while it's still Released for Client Review
  const ctxA = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageA = await ctxA.newPage();
  await login(pageA, EMAIL, PASSWORD);
  await openDrawing(pageA, '2609-01-LA08');
  console.log('Page A loaded LA08 Approval Details (stale copy).');
  const recallBtnA = pageA.locator('button:has-text("Recall From Client Review")').first();
  console.log('Page A Recall button visible:', await recallBtnA.count());
  await pageA.screenshot({ path: path.join(OUT_DIR, 'pt83race_A_before.png'), fullPage: true });

  // Page B: separate session, approves LA08 via Record Decision Received Outside LiveAccess
  const ctxB = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageB = await ctxB.newPage();
  await login(pageB, EMAIL, PASSWORD);
  await openDrawing(pageB, '2609-01-LA08');
  console.log('Page B loaded LA08 Approval Details.');
  await pageB.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click();
  await pageB.waitForTimeout(1000);
  await pageB.locator('button:has-text("APPROVED")').first().click();
  await pageB.fill('input[placeholder=""], input:below(:text("CLIENT REPRESENTATIVE"))', '').catch(()=>{});
  // Fill client representative - find first text input in the modal after the APPROVED/REJECTED toggle
  const modalInputs = pageB.locator('div[role="dialog"] input, .modal input, form input');
  const repInput = pageB.locator('input').filter({ hasNotText: '' });
  // Fallback generic approach: fill by locating label text then nearby input
  await pageB.locator('text=CLIENT REPRESENTATIVE *').locator('xpath=following::input[1]').fill('Rogger Cliff (QA race test)').catch(async ()=>{
    console.log('Could not fill Client Representative via label-following approach, trying alternate.');
  });
  await pageB.locator('text=DECISION DATE *').locator('xpath=following::input[1]').fill('2026-09-21').catch(()=>{});
  await pageB.locator('select, text=Select response channel...').first().click().catch(()=>{});
  await pageB.locator('text=Email').last().click().catch(()=>{});
  await pageB.locator('text=DECISION SUMMARY / CONVERSATION RECORD *').locator('xpath=following::textarea[1]').fill('QA race-condition test: approving LA08 from Page B while Page A holds a stale pre-approval view, to check the Recall error message shown on Page A.').catch(()=>{});
  // Upload decision record file (required)
  const fileInput = pageB.locator('input[type="file"]').first();
  if (await fileInput.count() > 0) {
    await fileInput.setInputFiles(DUMMY_FILE).catch(()=>{});
  }
  await pageB.waitForTimeout(500);
  await pageB.screenshot({ path: path.join(OUT_DIR, 'pt83race_B_modal_filled.png'), fullPage: true });
  const recordBtn = pageB.locator('button:has-text("Record Decision")').last();
  console.log('Record Decision button enabled?', !(await recordBtn.isDisabled().catch(()=>true)));
  await recordBtn.click();
  await pageB.waitForTimeout(2000);
  const bText = await pageB.locator('body').innerText();
  console.log('--- Page B result after recording decision ---');
  console.log(bText.substring(0, 1500));
  await pageB.screenshot({ path: path.join(OUT_DIR, 'pt83race_B_after_approve.png'), fullPage: true });

  // Back to Page A: attempt Recall on the now-stale (but still displaying pre-approval state) page
  console.log('\n--- Now attempting Recall on Page A (stale) ---');
  await recallBtnA.click();
  await pageA.waitForTimeout(1000);
  const reasonBox = pageA.locator('textarea').first();
  if (await reasonBox.count() > 0) {
    await reasonBox.fill('QA race-condition test - attempting recall on a drawing that has just been approved via a different session.');
  }
  await pageA.screenshot({ path: path.join(OUT_DIR, 'pt83race_A_recall_dialog.png'), fullPage: true });
  const confirmBtn = pageA.locator('button:has-text("Confirm Recall")').first();
  console.log('Confirm Recall button count on Page A:', await confirmBtn.count());
  if (await confirmBtn.count() > 0) {
    await confirmBtn.click();
    await pageA.waitForTimeout(2000);
    const aText = await pageA.locator('body').innerText();
    console.log('--- Page A result after Confirm Recall on stale/already-approved drawing ---');
    console.log(aText.substring(0, 2000));
    await pageA.screenshot({ path: path.join(OUT_DIR, 'pt83race_A_recall_result.png'), fullPage: true });
  }

  await browser.close();
})();
