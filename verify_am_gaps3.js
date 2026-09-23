require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/88a292fd-5ac8-46b1-b564-3021f79963df/scratchpad/am_verify';

const BASE_URL = process.env.BASE_URL;
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});

  await page.goto(BASE_URL + '/projects', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('2609-01');
    await page.waitForTimeout(1500);
  }

  console.log('=== Click 2609-01 ===');
  const link = page.locator('text=2609-01').first();
  console.log('link count:', await link.count());
  await link.click({ timeout: 10000 }).catch(async (e) => {
    console.log('direct click failed, trying parent row click:', e.message);
    const row = page.locator('*:has-text("2609-01")').last();
    await row.click({ timeout: 10000 }).catch(() => {});
  });
  await page.waitForTimeout(2500);
  console.log('URL after click:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '06_project_2609_01_detail.png'), fullPage: true });
  const detailText = await page.locator('body').innerText();
  console.log('--- Project detail text ---');
  console.log(detailText.slice(0, 3000));

  await browser.close();
})();
