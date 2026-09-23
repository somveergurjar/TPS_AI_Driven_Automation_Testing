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

    await page.locator('text=Drawings').first().click();
    await page.waitForTimeout(1800);
    await page.locator('button:has-text("Add Drawing")').click();
    await page.waitForTimeout(1500);

    await page.getByPlaceholder('ENTER DRAWING TITLE').fill('BUG97 REPRO REJECT FALLBACK TEST');
    await page.waitForTimeout(300);

    // Drawing type dropdown (native select)
    await page.locator('select').first().selectOption({ label: 'Layout' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'bug97_modal_after_type.png', fullPage: true });

    await page.locator('select').nth(1).selectOption({ label: 'General' });
    await page.waitForTimeout(500);

    // Toggle Client Approval Required to YES
    await page.locator('text=NO').last().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'bug97_modal_after_toggle.png', fullPage: true });

    await page.locator('button:has-text("Create Drawing")').click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'bug97_after_create.png', fullPage: true });
    const bodyText = await page.locator('body').innerText();
    console.log(bodyText.slice(0, 3000));
  } finally {
    await browser.close();
  }
})();
