require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\266d2896-f22e-4e71-a89d-c5d11aa3525f\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async () => {
    await page.click('button[type="submit"]').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');

  await page.locator('text=2609-01').first().click().catch(() => {});
  await page.waitForTimeout(2000);

  console.log('--- Clicking "PROJECT OVERALL" then Approvals ---');
  await page.locator('text=PROJECT OVERALL').first().click().catch(e => console.log('overall click fail', e.message));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT_DIR, '03_project_overall.png'), fullPage: true });
  console.log((await page.locator('body').innerText()).slice(0, 2500));

  const approvalsTab = page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first();
  if (await approvalsTab.count()) {
    await approvalsTab.click();
    await page.waitForTimeout(1500);
    console.log('--- Approvals tab body ---');
    console.log((await page.locator('body').innerText()).slice(0, 3000));
    await page.screenshot({ path: path.join(OUT_DIR, '04_approvals_tab.png'), fullPage: true });

    // Try clicking the REVIEW button on the LA08 row specifically
    const row = page.locator('tr:has-text("2609-01-LA08")').first();
    const reviewBtn = row.getByText(/REVIEW/i).first();
    if (await reviewBtn.count()) {
      let target = page;
      try {
        const [popup] = await Promise.all([
          page.context().waitForEvent('page', { timeout: 5000 }),
          reviewBtn.click({ force: true }),
        ]);
        target = popup;
        await target.waitForLoadState('domcontentloaded').catch(() => {});
      } catch (e) {
        console.log('No new tab opened, staying on same page:', e.message);
      }
      await target.waitForTimeout(3000);
      console.log('--- After clicking REVIEW, URL:', target.url());
      console.log((await target.locator('body').innerText()).slice(0, 5000));
      await target.screenshot({ path: path.join(OUT_DIR, '05_approval_details_client.png'), fullPage: true });

      console.log('--- Buttons visible on this screen ---');
      const btns = target.locator('button');
      const c = await btns.count();
      for (let i = 0; i < c; i++) {
        console.log(i, await btns.nth(i).innerText().catch(()=>''));
      }
    } else {
      console.log('No REVIEW button found on LA08 row');
    }
  } else {
    console.log('No Approvals tab found');
  }

  await browser.close();
})();
