require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  try {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="email"]', { timeout: 30000 });
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]').catch(async()=>{ await page.click('button:has-text("Continue")').catch(()=>{}); });
    await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);

    await page.goto(`${BASE_URL}/projects`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'bug97_01_projects.png' });

    const searchBox = page.locator('input[placeholder="Search Projects..."]');
    await searchBox.waitFor({ timeout: 30000 });
    await searchBox.fill('2609-01');
    await page.waitForTimeout(1000);
    await page.locator('text=2609-01').first().click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'bug97_02_project.png' });

    // Try to find Drawings tab
    const drawingsTab = page.locator('text=Drawings').first();
    if (await drawingsTab.count()) {
      await drawingsTab.click();
      await page.waitForTimeout(1500);
    }
    await page.screenshot({ path: 'bug97_03_drawings_tab.png' });

    // Search for GA 06
    const bodyText1 = await page.locator('body').innerText();
    console.log('--- Drawings tab text (first 2000 chars) ---');
    console.log(bodyText1.slice(0, 2000));

    const ga06Locator = page.locator('text=/GA\\s*0?6/i').first();
    if (await ga06Locator.count()) {
      await ga06Locator.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'bug97_04_ga06_detail.png' });
      const detailText = await page.locator('body').innerText();
      console.log('--- GA06 detail page text ---');
      console.log(detailText.slice(0, 3000));
    } else {
      console.log('GA06 not found by locator text=/GA 0?6/i on drawings tab');
    }

    // Approvals register
    const overallTab = page.locator('text=PROJECT OVERALL').first();
    if (await overallTab.count()) {
      await overallTab.click();
      await page.waitForTimeout(1200);
    }
    const approvalsTab = page.locator('text=Approvals').first();
    if (await approvalsTab.count()) {
      await approvalsTab.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'bug97_05_approvals_register.png' });
      const approvalsText = await page.locator('body').innerText();
      const lines = approvalsText.split('\n').filter(l => /GA\s*0?6/i.test(l) || /2609-01-/i.test(l));
      console.log('--- Approvals register lines mentioning GA06 or drawing codes ---');
      console.log(lines.join('\n'));
    }
  } catch (e) {
    console.error('ERROR:', e.message);
    await page.screenshot({ path: 'bug97_error.png' }).catch(()=>{});
  } finally {
    await browser.close();
  }
})();
