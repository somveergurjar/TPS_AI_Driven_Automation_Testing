require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/b513360e-6167-4a4d-af60-55bbbf981687/scratchpad';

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

  console.log('--- Navigating to Document module ---');
  await page.goto(BASE_URL + '/document', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'doc_01_list.png') });

  // Find a document row and open it - looking for one with multiple revisions is ideal,
  // but we'll open the first one and check
  const firstRow = page.locator('table tbody tr').first();
  const rowText = await firstRow.innerText().catch(() => '');
  console.log('First row text:', rowText.slice(0, 200));

  await firstRow.locator('a, td').first().click().catch(async (e) => {
    console.log('click failed:', e.message);
  });
  await page.waitForTimeout(3000);
  console.log('URL after opening document:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'doc_02_detail.png') });

  console.log('--- Clicking Revision History tab ---');
  await page.click('text=Revision History').catch(() => {});
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(OUT_DIR, 'doc_03b_rev_tab.png') });
  console.log((await page.locator('body').innerText()).slice(0, 2000));

  const hasRevHistory = await page.locator('text=/REV/i').first().isVisible().catch(() => false);
  console.log('Revision History table visible:', hasRevHistory);

  if (hasRevHistory) {
    await page.locator('text=Revision History').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.screenshot({ path: path.join(OUT_DIR, 'doc_03_rev_history.png') });

    // Find Rev links (blue, like R00, R01)
    const revLinks = page.locator('a, button, td').filter({ hasText: /^R\d+$/ });
    const count = await revLinks.count();
    console.log('Rev links found:', count);
    for (let i = 0; i < count; i++) {
      console.log(`Rev link ${i}:`, await revLinks.nth(i).innerText());
    }

    if (count > 1) {
      console.log('--- Clicking oldest revision (last in list) ---');
      await revLinks.last().click().catch((e) => console.log('click fail:', e.message));
      await page.waitForTimeout(2500);
      console.log('URL after clicking old rev:', page.url());
      await page.screenshot({ path: path.join(OUT_DIR, 'doc_04_old_rev_opened.png') });

      const bannerVisible = await page.locator('text=/Read-Only|Selected Revision|Current Revision/i').first().isVisible().catch(() => false);
      console.log('Read-only banner visible:', bannerVisible);
      if (bannerVisible) {
        console.log('Banner text:', await page.locator('text=/Read-Only|Selected Revision|Current Revision/i').first().innerText());
      }
    }
  } else {
    console.log('--- Body text snapshot for debugging ---');
    console.log((await page.locator('body').innerText()).slice(0, 3000));
  }

  await browser.close();
})();
