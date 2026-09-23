require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Continue to Verification")').catch(async()=>{ await page.click('button[type="submit"]').catch(()=>{}); });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);

  console.log('POST-LOGIN URL:', page.url());

  // GAP-01: Document Visibility field options — navigate to Document module
  await page.goto(`${BASE_URL}/document`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const uploadBtn = page.locator('button:has-text("New Document")').first();
  const hasUpload = await uploadBtn.count();
  console.log('DOCUMENT PAGE URL:', page.url(), '| New Document button found:', hasUpload);
  if (hasUpload) {
    await uploadBtn.click().catch(() => {});
    await page.waitForTimeout(1500);
    const selects = await page.locator('select').all();
    for (const s of selects) {
      const opts = await s.locator('option').allInnerTexts();
      console.log('SELECT OPTIONS:', opts.join(' | '));
    }
    const bodyText = await page.locator('body').innerText();
    const visLines = bodyText.split('\n').filter(l => /visibility|internal only|client access|public|T1|T2|T3/i.test(l));
    console.log('VISIBILITY-RELATED TEXT LINES:', visLines.slice(0, 20).join(' || '));
    await page.screenshot({ path: 'gap01_document_visibility_field.png', fullPage: true }).catch(() => {});
  }

  // GAP-07: End Date adjustability at initial grant creation.
  // Go to Externals > Frabication hub (has 1 project, 1 user) > find its project > User Access
  await page.goto(`${BASE_URL}/externals`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('text=Frabication hub').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  console.log('AFTER CLICK Frabication hub URL:', page.url());

  await page.locator('text=Projects').nth(1).click().catch(async () => { await page.locator('button:has-text("Projects"), a:has-text("Projects")').last().click().catch(() => {}); });
  await page.waitForTimeout(1500);
  // Try Users module -> find a Frabication hub user -> Project Access tab
  await page.goto(`${BASE_URL}/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.waitForSelector('table', { timeout: 15000 }).catch(() => {});
  // Click into JOHN CENA (AMAZON, 1 project, ACTIVE) to find Project Access / grant screen
  await page.locator('text=JOHN CENA').first().click().catch(() => {});
  await page.waitForTimeout(2000);
  console.log('AFTER USER CLICK URL:', page.url());
  const tabsText = await page.locator('body').innerText();
  console.log('USER DETAIL PAGE TEXT:', tabsText.slice(0, 1200));

  // Try clicking a "Project Access" tab if present
  await page.locator('text=Project Access').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const paText = await page.locator('body').innerText();
  console.log('PROJECT ACCESS TAB TEXT:', paText.slice(0, 2000));
  await page.screenshot({ path: 'gap07_user_project_access.png', fullPage: true }).catch(() => {});

  await browser.close();
})();
