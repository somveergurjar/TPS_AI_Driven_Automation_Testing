require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\b513360e-6167-4a4d-af60-55bbbf981687\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  if (!EMAIL || !PASSWORD) {
    console.log('MISSING CLIENT_ADMIN_EMAIL/PASSWORD in .env');
    process.exit(1);
  }
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('--- Logging in as CLIENT_ADMIN:', EMAIL, '---');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async () => {
    await page.click('button[type="submit"]').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
  console.log('Landed at:', page.url());

  console.log('--- Navigating directly to global Equipment module ---');
  await page.goto(`${BASE_URL}/equipment`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, '01_equipment_page.png') });

  console.log('--- Locating Manufacturer Code column header + filter ---');
  const mfgHeader = page.locator('th', { hasText: 'MANUFACTURER CODE' }).first();
  await mfgHeader.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: path.join(OUT_DIR, '02_mfg_header.png') });

  // Try common filter widget patterns inside the header cell
  const filterInput = mfgHeader.locator('input');
  const filterSelect = mfgHeader.locator('select');
  const filterCombobox = mfgHeader.locator('[role="combobox"], [role="button"]');

  console.log('input count in header:', await filterInput.count());
  console.log('select count in header:', await filterSelect.count());
  console.log('combobox/button count in header:', await filterCombobox.count());

  // Click whatever filter control exists to open the dropdown list
  if (await filterCombobox.count() > 0) {
    await filterCombobox.first().click().catch(() => {});
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT_DIR, '03_mfg_dropdown_open.png') });
    const options = await page.locator('[role="option"], li, .dropdown-item').allInnerTexts().catch(() => []);
    console.log('Dropdown options found:', options.length);
    console.log(JSON.stringify(options.slice(0, 100), null, 2));
  } else if (await filterInput.count() > 0) {
    console.log('It is a text filter input, not a dropdown. Value attribute / placeholder:');
    console.log(await filterInput.first().getAttribute('placeholder'));
  } else if (await filterSelect.count() > 0) {
    const options = await filterSelect.first().locator('option').allInnerTexts();
    console.log('Select options:', options.length);
    console.log(JSON.stringify(options, null, 2));
  }

  console.log('--- Typing "ALFA" into Manufacturer Code filter to see suggestions ---');
  await filterInput.first().click();
  await filterInput.first().fill('ALFA');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT_DIR, '04_mfg_filter_alfa.png') });

  const suggestionOptions = await page.locator('[role="option"], li, .dropdown-item, [role="listbox"] *').allInnerTexts().catch(() => []);
  console.log('Suggestion-like elements after typing ALFA:', suggestionOptions.length);
  console.log(JSON.stringify([...new Set(suggestionOptions)].slice(0, 50), null, 2));

  async function applyBySelectingSuggestion(value, label) {
    await filterInput.first().click();
    await filterInput.first().fill('');
    await filterInput.first().fill(value);
    await page.waitForTimeout(1000);
    const suggestion = page.locator('[role="option"], li, .dropdown-item').filter({ hasText: value }).first();
    const hasSuggestion = await suggestion.isVisible().catch(() => false);
    console.log(`[${label}] exact suggestion visible for "${value}":`, hasSuggestion);
    if (hasSuggestion) {
      await suggestion.click().catch(() => {});
    } else {
      await page.keyboard.press('Escape').catch(() => {});
      await page.locator('h1, h2').first().click({ force: true }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    const headerText = await page.locator('text=/Global Equipment Data/').first().innerText().catch(() => 'NOT FOUND');
    console.log(`[${label}] header text after apply:`, headerText);
    const rowCount = await page.locator('table tbody tr').count().catch(() => -1);
    console.log(`[${label}] visible table rows:`, rowCount);
    const firstRowMfg = await page.locator('table tbody tr').first().locator('td').allInnerTexts().catch(() => []);
    console.log(`[${label}] first row cells:`, firstRowMfg.slice(0, 6));
    await page.screenshot({ path: path.join(OUT_DIR, `v2_filter_${label}.png`) });
  }

  await applyBySelectingSuggestion('ALFA LAVAL', 'alfa_space');
  await page.locator('button:has-text("Reset Filters")').click().catch(() => {});
  await page.waitForTimeout(1500);
  await applyBySelectingSuggestion('ALFA_LAVAL', 'alfa_underscore');

  await browser.close();
})();
