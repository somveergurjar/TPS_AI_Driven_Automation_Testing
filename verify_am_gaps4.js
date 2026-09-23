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

  console.log('=== Find ROGGER CLIFF plant owner org ===');
  await page.goto(BASE_URL + '/plant-owners', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('ROGGER');
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: path.join(OUT_DIR, '07_po_search_rogger.png') });
  const listText = await page.locator('body').innerText();
  console.log(listText.slice(0, 1500));

  const viewBtn = page.locator('button[title="View"]').first();
  console.log('View button count:', await viewBtn.count());
  if (await viewBtn.count() > 0) {
    await viewBtn.click();
    await page.waitForTimeout(1500);
    console.log('Org detail URL:', page.url());
    await page.screenshot({ path: path.join(OUT_DIR, '08_org_overview.png') });

    // Open Projects tab of org
    const projectsTab = page.locator('button:has-text("Projects")').first();
    if (await projectsTab.count() > 0) {
      await projectsTab.click();
      await page.waitForTimeout(1500);
      console.log('=== Org Projects tab ===');
      await page.screenshot({ path: path.join(OUT_DIR, '09_org_projects_tab.png') });
      const projText = await page.locator('body').innerText();
      console.log(projText.slice(0, 2000));
    }

    // Open Users tab of org
    const usersTab = page.locator('button:has-text("Users")').first();
    if (await usersTab.count() > 0) {
      await usersTab.click();
      await page.waitForTimeout(1500);
      console.log('=== Org Users tab ===');
      await page.screenshot({ path: path.join(OUT_DIR, '10_org_users_tab.png') });
      const usersText = await page.locator('body').innerText();
      console.log(usersText.slice(0, 2500));
    }
  }

  await browser.close();
})();
