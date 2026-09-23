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
  const ctxSA = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageSA = await ctxSA.newPage();
  await login(pageSA, EMAIL, PASSWORD);
  await openDrawingApprovedActive(pageSA, '2609-01-UT02');

  console.log('########## Super Admin: clicking Override - Release Now on UT02 ##########');
  const overrideBtn = pageSA.locator('button:has-text("Override")').first();
  console.log('disabled for Super Admin?', await overrideBtn.isDisabled().catch(()=>'n/a'));
  await overrideBtn.click();
  await pageSA.waitForTimeout(1000);
  const reasonTa = pageSA.locator('textarea').first();
  if (await reasonTa.count() > 0) {
    await reasonTa.fill('QA test - overriding six-hour reversal window early to verify Grant Authorized Access visibility rules (point 86).');
  }
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_override_confirm_dialog.png'), fullPage: true });
  const confirmBtn = pageSA.locator('button:has-text("Confirm Override")').first();
  await confirmBtn.click();
  await pageSA.waitForTimeout(2000);
  let t = await pageSA.locator('body').innerText();
  console.log('--- After override ---');
  console.log(t);
  await pageSA.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_after_override.png'), fullPage: true });

  console.log('\nGrant Authorized Access button count (Super Admin):', await pageSA.locator('button:has-text("Grant Authorized Access")').count());

  console.log('\n########## Engineer view after override (checking Grant Authorized Access visibility) ##########');
  const ctxEng = await browser.newContext({ ignoreHTTPSErrors: true });
  const pageEng = await ctxEng.newPage();
  await login(pageEng, ENGINEER_EMAIL, ENGINEER_PASSWORD);
  await openDrawingApprovedActive(pageEng, '2609-01-UT02');
  const tEng = await pageEng.locator('body').innerText();
  console.log(tEng);
  console.log('\nGrant Authorized Access button count (Engineer):', await pageEng.locator('button:has-text("Grant Authorized Access")').count());
  await pageEng.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_engineer_after_override.png'), fullPage: true });

  await browser.close();
})();
