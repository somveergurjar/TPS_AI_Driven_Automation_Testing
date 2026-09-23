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

  console.log('=== Open project 2607-04 (has ROGGER_CLIENT Technical Only grant) as Engineer ===');
  await page.goto(BASE_URL + '/projects', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('2607-04');
    await page.waitForTimeout(1200);
  }
  const link = page.locator('text=2607-04').first();
  console.log('link count:', await link.count());
  await link.click({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2000);
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'gap05_eng_project_open.png'), fullPage: true });
  console.log((await page.locator('body').innerText()).slice(0, 1500));

  // Look for a "User Access" / "Externals" tab within project detail
  const tabsText = await page.locator('button, [role="tab"]').allTextContents();
  console.log('Tabs/buttons on project page:', JSON.stringify(tabsText.slice(0, 40)));

  const userAccessTab = page.locator('button:has-text("User Access"), button:has-text("Users & Access"), [role="tab"]:has-text("User")').first();
  if (await userAccessTab.count() > 0) {
    await userAccessTab.click();
    await page.waitForTimeout(1500);
    console.log('=== User Access tab (Engineer) ===');
    await page.screenshot({ path: path.join(OUT_DIR, 'gap05_eng_user_access_tab.png'), fullPage: true });
    console.log((await page.locator('body').innerText()).slice(0, 2000));

    const editBtn = page.locator('table tbody tr').first().locator('button, a').first();
    if (await editBtn.count() > 0) {
      await editBtn.click().catch(() => {});
      await page.waitForTimeout(1200);
      console.log('=== Edit grant form (Engineer) ===');
      await page.screenshot({ path: path.join(OUT_DIR, 'gap05_eng_edit_grant_form.png'), fullPage: true });
      console.log((await page.locator('body').innerText()).slice(0, 2000));
      const approvalEls = page.locator('text=/approv/i');
      console.log('Approval-related elements:', await approvalEls.count(), JSON.stringify(await approvalEls.allTextContents()));
      // check if any checkbox/toggle near approval text is enabled/disabled
      const checkboxes = page.locator('input[type="checkbox"]');
      console.log('Checkbox count:', await checkboxes.count());
      for (let i = 0; i < await checkboxes.count(); i++) {
        const cb = checkboxes.nth(i);
        console.log(`Checkbox ${i}: disabled=${await cb.isDisabled()} checked=${await cb.isChecked().catch(() => 'n/a')}`);
      }
    }
  } else {
    console.log('No User Access tab found on project page for Engineer');
  }

  await browser.close();
})();
