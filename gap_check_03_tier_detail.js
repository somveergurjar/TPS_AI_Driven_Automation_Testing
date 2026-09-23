require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

async function login(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async()=>{ await page.click('button[type="submit"]').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1400 } });
  await login(page);

  await page.goto(`${BASE_URL}/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.waitForSelector('table', { timeout: 15000 }).catch(() => {});
  const row = page.locator('table tbody tr', { hasText: 'JOHN CENA' }).first();
  await row.locator('td').first().click().catch(async () => { await row.click().catch(()=>{}); });
  await page.waitForTimeout(2000);

  // Find element containing "Plan" label, screenshot the whole form for visual confirmation
  const planLabel = page.locator('text=Plan').last();
  await planLabel.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: 'gap02_plan_tier_field.png', fullPage: true });

  // Inspect classes on TIER-1 / TIER-2 elements to spot "selected/active" styling
  const tierEls = await page.locator('text=TIER-1, text=TIER-2').evaluateAll(els =>
    els.map(e => ({ text: e.textContent.trim(), tag: e.tagName, class: e.className, ariaChecked: e.getAttribute('aria-checked'), dataState: e.getAttribute('data-state') }))
  );
  console.log('TIER ELEMENTS:', JSON.stringify(tierEls, null, 2));

  await browser.close();
})();
