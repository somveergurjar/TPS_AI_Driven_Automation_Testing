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

  // Check Equipment list Columns for "Area"
  await page.goto(`${BASE_URL}/equipment`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.click('button:has-text("Columns")');
  await page.waitForTimeout(800);
  const t = await page.locator('body').innerText();
  console.log('Equipment grid has "Area" column?', /\barea\b/i.test(t));
  await page.keyboard.press('Escape').catch(()=>{});

  // Check Plant Owners section for Area/Bulk Area Update
  await page.goto(`${BASE_URL}/plant-owners`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  console.log('Plant Owners URL:', page.url());
  const t2 = await page.locator('body').innerText();
  console.log(t2.substring(0, 800));

  await browser.close();
})();
