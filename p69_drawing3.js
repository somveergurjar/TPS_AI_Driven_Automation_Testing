require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\a327d6dc-57d3-4c07-9c82-0a3025653b22\\scratchpad';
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
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01-P01').first().click({ force: true });
  await page.waitForTimeout(1200);
  await page.click('text=2609-01-P01-R00');
  await page.waitForTimeout(1500);
  await page.click('text=Areas');
  await page.waitForTimeout(1000);

  await page.click('button:has-text("Add Area")');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT_DIR, 'p69_11_add_area_modal.png'), fullPage: true });
  const t = await page.locator('body').innerText();
  console.log(t.substring(0, 1500));

  await browser.close();
})();
