// Gap-check for client feedback point 91: Approval Register filter model
// (remove Superseded, add Recalled). Read-only exploration, headed mode,
// against the designated project 2609-01 / SG_INSURE'S_AUTOMATION.
require('dotenv').config();
const { chromium } = require('playwright');

(async () => {
  const baseUrl = process.env.BASE_URL || 'https://dev.liveaccess.ai';
  const browser = await chromium.launch({ headless: false, slowMo: 150 });
  const page = await browser.newPage();

  try {
    await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.fill('input[type="email"]', process.env.USER_EMAIL);
    await page.fill('input[type="password"]', process.env.USER_PASSWORD);
    await page.click('button:has-text("Continue to Verification")');
    await page.waitForURL(u => !u.href.includes('/login'), { timeout: 30000 }).catch(() => {});
    await page.waitForLoadState('domcontentloaded');
    console.log('Logged in as TPS user.');

    await page.click('text=Projects');
    await page.fill('input[placeholder="Search Projects..."]', "SG_INSURE'S_AUTOMATION");
    await page.locator("text=SG_INSURE'S_AUTOMATION").first().waitFor({ state: 'visible', timeout: 15000 });
    await page.locator("text=SG_INSURE'S_AUTOMATION").first().click();
    await page.locator('text=PROJECT OVERALL').waitFor({ state: 'visible', timeout: 15000 });
    console.log('Opened project 2609-01.');

    await page.locator('text=PROJECT OVERALL').first().click();
    await page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first().click();
    await page.locator('text=Approval Register').waitFor({ state: 'visible', timeout: 15000 });
    console.log('Opened Approval Register tab.');
    await page.waitForTimeout(1500);

    // Dump all visible filter-tab-like controls
    const tabTexts = await page.locator('[role="tab"], button').allTextContents();
    const candidateFilters = tabTexts
      .map(t => t.trim())
      .filter(t => t.length > 0 && t.length < 30)
      .filter((v, i, a) => a.indexOf(v) === i);
    console.log('--- Candidate tab/button labels on Approval Register page ---');
    console.log(candidateFilters.join(' | '));

    const hasSuperseded = candidateFilters.some(t => /superseded/i.test(t));
    const hasRecalled = candidateFilters.some(t => /recall/i.test(t));
    console.log(`\nHas a "Superseded" filter tab: ${hasSuperseded}`);
    console.log(`Has a "Recalled" filter tab: ${hasRecalled}`);

    await page.screenshot({ path: 'gap91_approval_register_tabs.png', fullPage: true });
    console.log('Screenshot saved: gap91_approval_register_tabs.png');

    // Scan visible rows for any Status column values mentioning Superseded/Recalled
    const bodyText = await page.locator('body').innerText();
    console.log('\n--- Occurrences of "Superseded" in page body ---', (bodyText.match(/superseded/gi) || []).length);
    console.log('--- Occurrences of "Recalled" in page body ---', (bodyText.match(/recall/gi) || []).length);

    console.log('\nLeaving browser open for 20s for manual inspection...');
    await page.waitForTimeout(20000);
  } catch (err) {
    console.error('ERROR:', err);
    await page.screenshot({ path: 'gap91_error.png', fullPage: true }).catch(() => {});
  } finally {
    await browser.close();
  }
})();
