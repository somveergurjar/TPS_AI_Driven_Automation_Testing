require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');

const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\e0d423d5-6f91-4d2f-92d1-24e0cde71f51\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

const FUTURE_DATE_SLASH = '25/09/2026'; // today is 2026-09-22, this is 3 days in the future
const FUTURE_DATE_DASH = '2026-09-25';

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: true });
  console.log('screenshot ->', name);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('########## Login as TPS Admin ##########');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]').catch(async () => {
    await page.click('button:has-text("Continue")').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

  console.log('########## Navigate to project 2609-01 -> Drawings -> 2609-01-LA17-R00 ##########');
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await shot(page, 'p06_00_projects_page.png');
  console.log('current URL:', page.url());
  const bodyPreview = await page.locator('body').innerText();
  console.log('page text preview:', bodyPreview.substring(0, 1500));
  console.log('contains 2609-01?', bodyPreview.includes('2609-01'));

  const searchBox = page.locator('input[placeholder*="Search" i]').first();
  if (await searchBox.count() > 0) {
    await searchBox.fill('2609-01');
    await page.waitForTimeout(1000);
    await shot(page, 'p06_00b_projects_search.png');
  }

  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1500);
  await shot(page, 'p06_00c_project_opened.png');
  await page.locator('text=PROJECT OVERALL').first().click();
  await page.waitForTimeout(1500);
  await shot(page, 'p06_00d_project_overall.png');
  await page.locator('text="Drawings"').click();
  await page.waitForTimeout(1500);
  await shot(page, 'p06_00e_drawings_tab.png');
  const drawingsBodyText = await page.locator('body').innerText();
  require('fs').writeFileSync(path.join(OUT_DIR, 'p06_drawings_full_text.txt'), drawingsBodyText);
  console.log('contains LA17?', drawingsBodyText.includes('LA17'));
  console.log('contains REJECTED?', drawingsBodyText.includes('REJECTED'));
  console.log('full text length:', drawingsBodyText.length);
  await page.locator('text=2609-01-LA17-R00').first().click();
  await page.waitForTimeout(1500);
  await shot(page, 'p06_01_drawing_opened.png');

  console.log('########## Open Approval Details tab ##########');
  await page.locator('text=Approval Details').first().click();
  await page.waitForTimeout(1200);
  await shot(page, 'p06_02_approval_details.png');

  console.log('########## Click Record Decision Received Outside LiveAccess ##########');
  await page.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click();
  await page.waitForTimeout(1000);
  await shot(page, 'p06_03_modal_open.png');

  console.log('########## Fill required fields to reach date validation ##########');
  await page.locator('text=APPROVED').first().click().catch(() => {});
  await page.locator('input[placeholder*="Representative" i], input[placeholder*="representative" i]').first().fill('Automation QA').catch(() => {});

  console.log('########## Attempt 1: type future date directly into date field ##########');
  const dateInput = page.locator('input[type="date"], input[placeholder*="dd" i], input[placeholder*="date" i]').first();
  const dateInputCount = await page.locator('input[type="date"]').count();
  console.log('date input[type=date] count:', dateInputCount);

  if (dateInputCount > 0) {
    const dInput = page.locator('input[type="date"]').first();
    await dInput.fill(FUTURE_DATE_DASH).catch(async (e) => {
      console.log('fill() failed:', e.message);
    });
    await page.waitForTimeout(500);
    const val1 = await dInput.inputValue().catch(() => 'N/A');
    console.log('Value after fill attempt (type=date):', val1);
  } else {
    // fallback: click the visible text field then type
    const textDateField = page.locator('text=DECISION DATE').locator('xpath=following::input[1]').first();
    await textDateField.click().catch(() => {});
    await page.keyboard.type(FUTURE_DATE_SLASH, { delay: 50 }).catch(() => {});
    await page.waitForTimeout(500);
    const val2 = await textDateField.inputValue().catch(() => 'N/A');
    console.log('Value after typing (fallback field):', val2);
  }
  await shot(page, 'p06_04_after_typed_future_date.png');

  console.log('########## Attempt 2: copy-paste future date via clipboard ##########');
  await page.evaluate((text) => navigator.clipboard.writeText(text).catch(() => {}), FUTURE_DATE_SLASH).catch(() => {});
  const dateFieldForPaste = page.locator('input[type="date"]').first();
  const pasteTargetCount = await page.locator('input[type="date"]').count();
  if (pasteTargetCount > 0) {
    await dateFieldForPaste.click().catch(() => {});
    await page.keyboard.press('Control+A').catch(() => {});
    await page.keyboard.press('Control+V').catch(() => {});
    await page.waitForTimeout(500);
    const val3 = await dateFieldForPaste.inputValue().catch(() => 'N/A');
    console.log('Value after paste attempt:', val3);
  }
  await shot(page, 'p06_05_after_paste_attempt.png');

  console.log('########## Attempt 3: try clicking Save/Submit with future date present ##########');
  const saveBtn = page.locator('button:has-text("Save"), button:has-text("Submit"), button:has-text("Record Decision"), button:has-text("Confirm")').first();
  const saveBtnCount = await saveBtn.count();
  console.log('Save/Submit-like button count:', saveBtnCount);
  if (saveBtnCount > 0) {
    const isDisabled = await saveBtn.isDisabled().catch(() => null);
    console.log('Save button disabled state:', isDisabled);
  }
  await shot(page, 'p06_06_before_save_click.png');

  const bodyText = await page.locator('body').innerText();
  console.log('\n----- Visible error/validation text near date -----');
  const lines = bodyText.split('\n').filter(l => /future|invalid|later than|today|error/i.test(l));
  console.log(lines.length ? lines.join('\n') : '(no obvious validation text found in page text)');

  await browser.close();
  console.log('\nDONE. Screenshots saved in', OUT_DIR);
})();
