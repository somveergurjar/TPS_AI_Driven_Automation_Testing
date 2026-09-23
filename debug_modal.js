require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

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
  const row = page.locator('tr', { hasText: '2609-01-LA09' }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.locator('button').last().click();
  await page.waitForTimeout(2500);
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(2000);

  await page.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click();
  await page.waitForTimeout(1000);

  const html = await page.evaluate(() => {
    const headers = Array.from(document.querySelectorAll('h1,h2,h3,[class*="modal"],[role="dialog"]'));
    for (const h of headers) {
      if (h.textContent.includes('Record Decision Received Outside LiveAccess')) {
        let el = h;
        for (let i=0;i<4 && el.parentElement;i++) el = el.parentElement;
        return el.outerHTML;
      }
    }
    return 'not found via header search';
  });
  require('fs').writeFileSync(path.join(OUT_DIR, 'modal_dump.html'), html);
  console.log('length:', html.length);
  await page.screenshot({ path: path.join(OUT_DIR, 'debug_modal_screenshot.png'), fullPage: true });

  await browser.close();
})();
