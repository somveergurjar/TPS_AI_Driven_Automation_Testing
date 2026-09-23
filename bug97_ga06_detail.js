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
    await page.waitForTimeout(1000);
    await page.locator('text=2609-01').first().click();
    await page.waitForTimeout(1500);
    await page.locator('text=PROJECT OVERALL').first().click();
    await page.waitForTimeout(1800);

    const drawTab = page.locator('text=Drawings').first();
    await drawTab.click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'bug97_09_drawings_tab_landed.png' });

    // find search input on drawings tab if any
    const anyInput = page.locator('input[placeholder*="Search" i]');
    if (await anyInput.count()) {
      await anyInput.first().fill('GA06').catch(()=>{});
      await page.waitForTimeout(1500);
    }
    await page.screenshot({ path: 'bug97_10_drawings_search.png' });

    const rowLocator = page.locator('text=2609-01-GA06').first();
    await rowLocator.waitFor({ timeout: 15000 });
    await rowLocator.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'bug97_11_ga06_detail_full.png', fullPage: true });
    const detailText = await page.locator('body').innerText();
    console.log('=== GA06 DETAIL PAGE TEXT ===');
    console.log(detailText);
  } catch (e) {
    console.error('ERROR:', e.message);
    await page.screenshot({ path: 'bug97_error2.png' }).catch(()=>{});
  } finally {
    await browser.close();
  }
})();
