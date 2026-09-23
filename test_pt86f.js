require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = process.env.OUT_DIR || 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\377530cf-be37-445f-9132-b34550cfbfca\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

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
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1500);

  console.log('########## Client - Drawings tab (checking UT02 visibility/download) ##########');
  await page.locator('text=Drawings').first().click();
  await page.waitForTimeout(1500);
  let t = await page.locator('body').innerText();
  console.log(t.substring(0, 3000));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt86_client_drawings_tab.png'), fullPage: true });
  console.log('\nUT02 appears in client Drawings tab?', t.includes('UT02'));

  console.log('\n########## Client - Approvals tab (checking UT02 absence) ##########');
  await page.locator('text=Approvals').first().click();
  await page.waitForTimeout(1500);
  t = await page.locator('body').innerText();
  console.log(t);
  await page.screenshot({ path: path.join(OUT_DIR, 'pt86_client_approvals_tab.png'), fullPage: true });
  console.log('\nUT02 appears in client Approvals tab?', t.includes('UT02'));

  await browser.close();
})();
