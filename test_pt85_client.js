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
  console.log('Logged in as client. URL:', page.url());
  let t = await page.locator('body').innerText();
  console.log('--- Landing page as client ---');
  console.log(t.substring(0, 1500));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_landing.png'), fullPage: true });

  // Try to find project 2609-01 and drawing P01 from the client's own nav
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' }).catch(()=>{});
  await page.waitForTimeout(1500);
  t = await page.locator('body').innerText();
  console.log('--- /projects as client ---');
  console.log(t.substring(0, 1500));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_projects.png'), fullPage: true });

  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
  t = await page.locator('body').innerText();
  console.log('--- inside project 2609-01 as client ---');
  console.log(t.substring(0, 2000));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_inside_project.png'), fullPage: true });

  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1500);
  t = await page.locator('body').innerText();
  console.log('--- Project Overall as client ---');
  console.log(t.substring(0, 2000));
  await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_overall.png'), fullPage: true });

  const approvalsTab = page.locator('text=Approvals').first();
  if (await approvalsTab.count() > 0) {
    await approvalsTab.click();
    await page.waitForTimeout(1500);
    t = await page.locator('body').innerText();
    console.log('--- Client Approvals tab ---');
    console.log(t.substring(0, 3000));
    await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_approvals_tab.png'), fullPage: true });

    const p01Row = page.locator('tr', { hasText: '2609-01-P01' }).first();
    if (await p01Row.count() > 0) {
      await p01Row.locator('button').last().click();
      await page.waitForTimeout(2000);
      t = await page.locator('body').innerText();
      console.log('--- Client view of P01 drawing ---');
      console.log(t);
      await page.screenshot({ path: path.join(OUT_DIR, 'pt85_client_P01_detail.png'), fullPage: true });
    }
  }

  await browser.close();
})();
