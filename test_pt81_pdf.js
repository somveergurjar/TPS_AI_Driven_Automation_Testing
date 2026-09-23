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

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, acceptDownloads: true });
  await login(page, EMAIL, PASSWORD);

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
  const row = page.locator('tr', { hasText: '2609-01-LA07' }).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.locator('button').last().click();
  await page.waitForTimeout(2500);
  await page.locator('text=Overview').first().click();
  await page.waitForTimeout(2500);

  const html = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'));
    for (const el of els) {
      if (el.children.length === 0 && el.textContent.trim() === '2609-01-LA07-R00-PDF.pdf') {
        let container = el;
        for (let i=0;i<4 && container.parentElement;i++) container = container.parentElement;
        return container.outerHTML;
      }
    }
    return 'not found';
  });
  console.log(html.substring(0, 500));

  const dlBtn = page.locator('button[title="Download Issue PDF"]').first();
  console.log('Download button count:', await dlBtn.count());
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    dlBtn.click(),
  ]);
  const savePath = path.join(OUT_DIR, 'LA07_R00_recalled_issued.pdf');
  await download.saveAs(savePath);
  console.log('Saved PDF to', savePath);

  await browser.close();
})();
