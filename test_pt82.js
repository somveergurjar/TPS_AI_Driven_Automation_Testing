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
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page, EMAIL, PASSWORD);
  await openDrawing(page, '2609-01-P01');

  const recallBtn = page.locator('button:has-text("Recall From Client Review")').first();
  console.log('Recall button count:', await recallBtn.count());
  await recallBtn.click();
  await page.waitForTimeout(1000);
  await page.locator('textarea').first().fill('QA test recall with notify unchecked - verifying the resulting note explicitly states plant users were not notified (point 82).');
  const notifyCheckbox = page.locator('input[type="checkbox"]').first();
  console.log('Notify checkbox checked before uncheck:', await notifyCheckbox.isChecked());
  await notifyCheckbox.uncheck();
  console.log('Notify checkbox checked after uncheck:', await notifyCheckbox.isChecked());
  await page.screenshot({ path: path.join(OUT_DIR, 'pt82_recall_dialog_unchecked.png'), fullPage: true });
  const confirmBtn = page.locator('button:has-text("Confirm Recall")').first();
  await confirmBtn.click();
  await page.waitForTimeout(2000);
  const t = await page.locator('body').innerText();
  console.log('--- Result after recall with notify unchecked ---');
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt82_recall_result.png'), fullPage: true });

  await browser.close();
})();
