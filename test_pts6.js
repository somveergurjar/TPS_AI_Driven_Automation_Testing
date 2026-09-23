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
  const page = await browser.newPage({ ignoreHTTPSErrors: true, acceptDownloads: true });
  await login(page, EMAIL, PASSWORD);

  console.log('########## POINT 83: LA01 (Approved/Active) - check Approval Details & try Recall ##########');
  await openDrawingApproved(page, '2609-01-LA01');
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2500);
  let t = await page.locator('body').innerText();
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt83_LA01_approval_details.png'), fullPage: true });

  const recallBtn = page.locator('button:has-text("Recall From Client Review"), button:has-text("Recall from Client Review")').first();
  console.log('\nRecall button count on approved drawing:', await recallBtn.count());
  if (await recallBtn.count() > 0) {
    const disabled = await recallBtn.isDisabled().catch(() => 'n/a');
    console.log('Recall button disabled?', disabled);
    if (!disabled) {
      await recallBtn.click();
      await page.waitForTimeout(1200);
      const reasonBox = page.locator('textarea').first();
      if (await reasonBox.count() > 0) {
        await reasonBox.fill('QA test - attempting recall on already-approved drawing to check error message specificity');
      }
      const confirmBtn = page.locator('button:has-text("Confirm Recall")').first();
      console.log('Confirm Recall button count:', await confirmBtn.count());
      if (await confirmBtn.count() > 0) {
        await confirmBtn.click();
        await page.waitForTimeout(2000);
        const dialogText = await page.locator('body').innerText();
        console.log('--- Result after attempting Confirm Recall on already-approved drawing ---');
        console.log(dialogText.substring(0, 2500));
        await page.screenshot({ path: path.join(OUT_DIR, 'pt83_LA01_recall_attempt_result.png'), fullPage: true });
      }
    }
  } else {
    console.log('No Recall button present on this already-approved drawing (button was removed) — capturing screenshot of available actions.');
  }

  await browser.close();
})();
