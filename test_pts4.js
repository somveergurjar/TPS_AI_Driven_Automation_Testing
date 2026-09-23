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
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, acceptDownloads: true });
  await login(page, EMAIL, PASSWORD);

  console.log('########## LA03 (Rejected) Approval Details - check for Decision Records section ##########');
  await openDrawing(page, '2609-01-LA03');
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2500);
  let t = await page.locator('body').innerText();
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt77_LA03_rejected_approval_details.png'), fullPage: true });

  console.log('\n########## LA07 - click View Details on Approval History row (point 77 check) ##########');
  await openDrawing(page, '2609-01-LA07');
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2500);
  const viewDetailsBtn = page.locator('button:has-text("View Details"), a:has-text("View Details")').first();
  console.log('View Details count:', await viewDetailsBtn.count());
  if (await viewDetailsBtn.count() > 0) {
    await viewDetailsBtn.click();
    await page.waitForTimeout(1500);
    const modalText = await page.locator('body').innerText();
    console.log('--- Modal content after View Details click ---');
    console.log(modalText.substring(modalText.indexOf('Approval History') > -1 ? 0 : 0, 6000));
    await page.screenshot({ path: path.join(OUT_DIR, 'pt77_LA07_view_details_modal.png'), fullPage: true });
  }

  await browser.close();
})();
