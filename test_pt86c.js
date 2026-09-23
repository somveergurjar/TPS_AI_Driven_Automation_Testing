require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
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
  await page.locator('button:has-text("Approved / Active")').first().click();
  await page.waitForTimeout(1200);
  const t0 = await page.locator('body').innerText();
  console.log('--- Approved/Active register text (Engineer) ---');
  console.log(t0.split('\n').filter(l => l.includes('2609-01-')).join('\n'));
  const row = page.locator('tr', { hasText: drawingNo }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.locator('button').last().click();
  await page.waitForTimeout(2500);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page, ENGINEER_EMAIL, ENGINEER_PASSWORD);
  await openDrawing(page, '2609-01-UT02');
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2000);
  const t = await page.locator('body').innerText();
  console.log('########## UT02 Approval Details - ENGINEER view during 6hr window ##########');
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt86_UT02_engineer_during_window.png'), fullPage: true });

  const reverseBtn = page.locator('button:has-text("Reverse Approval")').first();
  const overrideBtn = page.locator('button:has-text("Override")').first();
  console.log('\nReverse Approval button count:', await reverseBtn.count(), 'disabled?', await reverseBtn.isDisabled().catch(()=>'n/a'));
  console.log('Override - Release Now button count:', await overrideBtn.count(), 'disabled?', await overrideBtn.isDisabled().catch(()=>'n/a'));

  console.log('\n--- Attempting to click Override - Release Now AS ENGINEER (should be blocked if role-gated) ---');
  await overrideBtn.click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt86_engineer_override_click_result.png'), fullPage: true });
  const afterText = await page.locator('body').innerText();
  console.log(afterText.substring(0, 2500));

  await browser.close();
})();
