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

  console.log('=== STEP 1: Login as Super Admin ===');
  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(() => {});
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  console.log('Post-login URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '01_post_login.png') });

  console.log('=== STEP 2: Find project 2609-01 to identify its Plant Owner org ===');
  await page.goto(BASE_URL + '/projects', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUT_DIR, '02_projects_list.png') });

  const projectRow = page.locator('table tbody tr', { hasText: '2609-01' }).first();
  const rowCount = await projectRow.count();
  console.log('2609-01 row found:', rowCount > 0);
  let plantOwnerName = null;

  if (rowCount > 0) {
    const rowText = await projectRow.innerText();
    console.log('Project row text:', rowText.slice(0, 300));
    await projectRow.locator('a, td, button').first().click().catch(() => {});
    await page.waitForTimeout(2000);
    console.log('Project detail URL:', page.url());
    await page.screenshot({ path: path.join(OUT_DIR, '03_project_detail.png') });
    const bodyText = await page.locator('body').innerText();
    console.log('--- Project detail page text (first 1500 chars) ---');
    console.log(bodyText.slice(0, 1500));
  }

  console.log('=== STEP 3: Go to Plant Owners registry, look for orgs linked to 2609-01 ===');
  await page.goto(BASE_URL + '/plant-owners', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUT_DIR, '04_plant_owners_list.png') });
  const poBodyText = await page.locator('body').innerText();
  console.log('--- Plant Owners list text (first 2000 chars) ---');
  console.log(poBodyText.slice(0, 2000));

  await browser.close();
  console.log('=== DONE (phase 1 exploration) ===');
})();
