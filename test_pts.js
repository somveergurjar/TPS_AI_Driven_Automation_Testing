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

async function goToProject(page) {
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('input[placeholder="Search Projects..."]', '2609-01');
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
}

async function openDrawingViaApprovalRegister(page, drawingNo) {
  await goToProject(page);
  const projLink = page.locator('text=PROJECT OVERALL').first();
  await projLink.click();
  await page.waitForTimeout(1500);
  const approvalsTab = page.locator('text=Approvals').first();
  await approvalsTab.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT_DIR, `debug_register_before_${drawingNo}.png`), fullPage: true });
  const row = page.locator('tr', { hasText: drawingNo }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  const actionBtn = row.locator('button');
  await actionBtn.last().click();
  await page.waitForTimeout(1500);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page, EMAIL, PASSWORD);

  console.log('\n\n########## POINT 80/81/82: LA07 (recalled) ##########');
  await openDrawingViaApprovalRegister(page, '2609-01-LA07');
  let t = await page.locator('body').innerText();
  console.log(t.substring(0, 3000));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt80_LA07_overview.png'), fullPage: true });
  // Go to Approval Details tab explicitly
  const apprTab = page.locator('text=Approval Details').first();
  if (await apprTab.count() > 0) { await apprTab.click(); await page.waitForTimeout(1200); }
  t = await page.locator('body').innerText();
  console.log('--- Approval Details tab text ---');
  console.log(t.substring(0, 3000));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt80_LA07_approval_details.png'), fullPage: true });

  await browser.close();
})();
