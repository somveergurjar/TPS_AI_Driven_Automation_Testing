require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  try {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="email"]', { timeout: 30000 });
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
    await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);

    await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const searchBox = page.locator('input[placeholder="Search Projects..."]');
    await searchBox.waitFor({ timeout: 30000 });
    await searchBox.fill('2609-01');
    await page.waitForTimeout(1200);
    await page.locator('text=2609-01').first().click();
    await page.waitForTimeout(1500);
    await page.locator('text=PROJECT OVERALL').first().click();
    await page.waitForTimeout(1800);

    await page.locator('text=Approvals').first().click();
    await page.waitForTimeout(1800);
    await page.locator('text=Rejected').first().click();
    await page.waitForTimeout(1800);
    await page.locator('text=2609-01-LA20').first().click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'bug97_la20_detail.png', fullPage: true });
    const text = await page.locator('body').innerText();
    console.log('=== LA20 DETAIL ===');
    console.log(text);

    // also check Revision History tab
    const revHist = page.locator('text=Revision History').first();
    if (await revHist.count()) {
      await revHist.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'bug97_la20_revhistory.png', fullPage: true });
      const revText = await page.locator('body').innerText();
      console.log('=== LA20 REVISION HISTORY ===');
      console.log(revText);
    }
  } finally {
    await browser.close();
  }
})();
