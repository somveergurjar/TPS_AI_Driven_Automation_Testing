require('dotenv').config();
const { chromium } = require('playwright');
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

  const html = await page.evaluate((drawingNo) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.textContent.trim() === drawingNo) {
        const tr = node.parentElement.closest('tr');
        return tr ? tr.outerHTML : 'no tr ancestor';
      }
    }
    return 'not found';
  }, '2609-01-LA07');
  console.log(html);

  console.log('--- trying playwright locator click ---');
  const row = page.locator('tr', { hasText: '2609-01-LA07' });
  console.log('row count:', await row.count());
  const reviewCell = row.locator('text=REVIEW');
  console.log('review cell count:', await reviewCell.count());
  if (await reviewCell.count() > 0) {
    await reviewCell.first().click();
    await page.waitForTimeout(1500);
    console.log('URL after click:', page.url());
    console.log((await page.locator('body').innerText()).substring(0, 800));
  }

  await browser.close();
})();
