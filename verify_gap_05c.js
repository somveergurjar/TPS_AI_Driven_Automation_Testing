require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/88a292fd-5ac8-46b1-b564-3021f79963df/scratchpad/am_verify';

const BASE_URL = process.env.BASE_URL;
const ENG_EMAIL = process.env.ENGINEER_EMAIL;
const ENG_PASSWORD = process.env.ENGINEER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', ENG_EMAIL);
  await page.fill('input[type="password"]', ENG_PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});

  await page.goto(BASE_URL + '/projects', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('2607-04');
    await page.waitForTimeout(1200);
  }
  const row = page.locator('tr', { hasText: '2607-04' }).first();
  console.log('row found (tr):', await row.count());
  if (await row.count() === 0) {
    // grid may not be a <table>; try generic row-like container
    const genericRow = page.locator('div', { hasText: '2607-04' }).last();
    console.log('generic div row count:', await genericRow.count());
  }
  await page.screenshot({ path: path.join(OUT_DIR, 'gap05_eng_projects_list_row.png'), fullPage: true });

  const allButtonsNearRow = row.locator('button, a');
  console.log('buttons in row:', await allButtonsNearRow.count());
  const btnTitles = [];
  for (let i = 0; i < await allButtonsNearRow.count(); i++) {
    btnTitles.push(await allButtonsNearRow.nth(i).getAttribute('title'));
  }
  console.log('button titles:', JSON.stringify(btnTitles));

  // Try clicking a button with title containing Edit/View
  const editBtn = row.locator('button[title*="Edit" i], a[title*="Edit" i]').first();
  const viewBtn = row.locator('button[title*="View" i], a[title*="View" i]').first();
  console.log('editBtn count:', await editBtn.count(), 'viewBtn count:', await viewBtn.count());

  if (await editBtn.count() > 0) {
    await editBtn.click();
  } else if (await viewBtn.count() > 0) {
    await viewBtn.click();
  } else if ((await allButtonsNearRow.count()) > 0) {
    await allButtonsNearRow.last().click();
  }
  await page.waitForTimeout(2000);
  console.log('URL after action click:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'gap05_eng_project_edit_open.png'), fullPage: true });
  const tabsText = await page.locator('button, [role="tab"]').allTextContents();
  console.log('Tabs on this page:', JSON.stringify(tabsText.slice(0, 30)));
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  await browser.close();
})();
