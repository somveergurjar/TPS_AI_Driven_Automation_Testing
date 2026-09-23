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

  console.log('=== Go to Projects, search 2609-01 ===');
  await page.goto(BASE_URL + '/projects', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('2609-01');
    await page.waitForTimeout(1500);
  } else {
    console.log('No search input found on Projects page');
  }
  await page.screenshot({ path: path.join(OUT_DIR, '05_projects_search.png') });
  const bodyText = await page.locator('body').innerText();
  console.log('--- Projects search results text ---');
  console.log(bodyText.slice(0, 2500));

  const projectRow = page.locator('table tbody tr', { hasText: '2609-01' }).first();
  const rowCount = await projectRow.count();
  console.log('2609-01 row found after search:', rowCount);

  if (rowCount > 0) {
    const rowText = await projectRow.innerText();
    console.log('Row text:', rowText);
    await projectRow.locator('a, button, td').first().click().catch(() => {});
    await page.waitForTimeout(2000);
    console.log('Detail URL:', page.url());
    await page.screenshot({ path: path.join(OUT_DIR, '06_project_2609_01_detail.png') });
    const detailText = await page.locator('body').innerText();
    console.log('--- Project 2609-01 detail text ---');
    console.log(detailText.slice(0, 2500));
  }

  await browser.close();
})();
