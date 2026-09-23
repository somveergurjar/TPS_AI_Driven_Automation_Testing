require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\48d0e2f8-9f91-4fde-8613-5ee3ba2a1fc3\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const TITLE = 'AUTOMATION BUG88 PROJ 1790159208366';

let SS = 0;
async function shot(page, label) {
  SS++;
  const fname = `bug88fix_${String(SS).padStart(2, '0')}_${label}.png`;
  await page.screenshot({ path: path.join(OUT_DIR, fname), fullPage: true }).catch(() => {});
  console.log('  [screenshot]', fname);
}

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button:has-text("Continue to Verification")').catch(async () => { await page.click('button[type="submit"]').catch(() => {}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

async function runForRole(browser, email, password, label) {
  console.log(`\n=== ${label}: Approval Register tabs ===`);
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  await login(page, email, password);
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
  const approvalsTab = page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first();
  await approvalsTab.click();
  await page.waitForTimeout(1500);
  await page.locator('text=Approval Register').first().waitFor({ state: 'visible', timeout: 15000 });
  const bodyAfterOpen = await page.locator('body').innerText();
  console.log('Tab bar area snippet:', bodyAfterOpen.slice(bodyAfterOpen.indexOf('Approval Register'), bodyAfterOpen.indexOf('Approval Register') + 300));
  await shot(page, `${label}_approvals_landing`);

  const tabLabels = ['All', 'Outstanding', 'Approved / Active', 'Rejected', 'Recalled'];
  console.log('Using known tab labels:', tabLabels);

  const result = {};
  for (const tabLabel of tabLabels) {
    const tabBtn = page.locator(`button`, { hasText: new RegExp(`^${tabLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first();
    if (await tabBtn.count() === 0) { result[tabLabel] = 'TAB BUTTON NOT FOUND'; continue; }
    await tabBtn.click();
    await page.waitForTimeout(1200);
    const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    if (await titleFilter.count()) { await titleFilter.fill(TITLE); await page.waitForTimeout(1000); }
    const rowCount = await page.locator(`tr:has-text("${TITLE}")`).count();
    result[tabLabel] = rowCount > 0 ? 'PRESENT' : 'absent';
    if (rowCount > 0) {
      result[tabLabel + '_text'] = (await page.locator(`tr:has-text("${TITLE}")`).first().innerText()).replace(/\n/g, ' | ');
    }
    await shot(page, `${label}_tab_${tabLabel.replace(/[^a-zA-Z0-9]/g, '')}`);
    console.log(`Tab "${tabLabel}":`, result[tabLabel], result[tabLabel + '_text'] || '');
  }
  await page.context().close();
  return { tabLabels, result };
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = {};
  report.SA = await runForRole(browser, process.env.USER_EMAIL, process.env.USER_PASSWORD, 'SA');
  report.ENG = await runForRole(browser, process.env.ENGINEER_EMAIL, process.env.ENGINEER_PASSWORD, 'ENG');
  console.log('\n\n=== REPORT ===');
  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'bug88_tabs_report.json'), JSON.stringify(report, null, 2));
  await browser.close();
})();
