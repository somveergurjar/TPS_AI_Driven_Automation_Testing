require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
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
  await page.waitForTimeout(1500);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, acceptDownloads: true });
  await login(page, EMAIL, PASSWORD);

  console.log('########## LA07 Overview tab (for PDF stamp / point 81) ##########');
  await openDrawing(page, '2609-01-LA07');
  const overviewTab = page.locator('text=Overview').first();
  await overviewTab.click();
  await page.waitForTimeout(3000);
  let t = await page.locator('body').innerText();
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt81_LA07_overview.png'), fullPage: true });

  // Try to download Issue PDF
  const pdfLink = page.locator('a, button').filter({ hasText: /PDF/i }).first();
  console.log('PDF link count:', await pdfLink.count());
  if (await pdfLink.count() > 0) {
    try {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        pdfLink.click(),
      ]);
      const savePath = path.join(OUT_DIR, 'LA07_R00_issued.pdf');
      await download.saveAs(savePath);
      console.log('Downloaded PDF to', savePath);
    } catch (e) {
      console.log('PDF download failed:', e.message);
    }
  }

  console.log('\n########## LA07 Approval Details full text (point 77 - look for Decision Records) ##########');
  const apprTab = page.locator('text=Approval Details').first();
  await apprTab.click();
  await page.waitForTimeout(2500);
  t = await page.locator('body').innerText();
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt77_LA07_approval_details_full.png'), fullPage: true });

  await browser.close();
})();
