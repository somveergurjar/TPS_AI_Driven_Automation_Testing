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
    await page.waitForTimeout(1800);
    console.log('URL right after project click:', page.url());
    await page.screenshot({ path: 'bug97_debug4_afterProjectClick.png' });

    const drawTab = page.locator('text=Drawings').first();
    const box = await drawTab.boundingBox();
    console.log('Drawings tab box:', JSON.stringify(box));

    await drawTab.click();
    await page.waitForTimeout(2000);
    console.log('URL after drawings click:', page.url());
    await page.screenshot({ path: 'bug97_debug4_afterDrawingsClick.png' });
  } finally {
    await browser.close();
  }
})();
