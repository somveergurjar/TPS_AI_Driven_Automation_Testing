require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;
const SCRATCH = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/b1872f42-f3f4-4b1d-beb7-dcf796c3f9b0/scratchpad';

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
    const searchBox = page.locator('input[placeholder="Search Projects..."]');
    await searchBox.waitFor({ timeout: 30000 });
    await searchBox.fill('2609-01');
    await page.waitForTimeout(1200);
    await page.locator('text=2609-01').first().click();
    await page.waitForTimeout(1500);
    await page.locator('text=PROJECT OVERALL').first().click();
    await page.waitForTimeout(1800);

    await page.locator('text=Drawings').first().click();
    await page.waitForTimeout(1800);
    await page.locator('text=2609-01-LA22').first().click();
    await page.waitForTimeout(2000);

    const fileInputs = page.locator('input[type="file"]');
    console.log('file inputs count:', await fileInputs.count());

    // Issue PDF
    await fileInputs.nth(0).setInputFiles(SCRATCH + '/dummy.pdf');
    await page.waitForTimeout(800);
    await page.locator('button:has-text("Confirm Upload")').first().click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'bug97_la22_after_pdf.png', fullPage: true });

    // Source File - re-query file inputs since DOM likely changed
    const fileInputs2 = page.locator('input[type="file"]');
    console.log('file inputs count after pdf:', await fileInputs2.count());
    await fileInputs2.nth(0).setInputFiles(SCRATCH + '/dummy.dwg');
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'bug97_la22_dwg_selected.png', fullPage: true });
    const confirmBtns = page.locator('button:has-text("Confirm Upload")');
    console.log('confirm buttons after dwg select:', await confirmBtns.count());
    if (await confirmBtns.count()) {
      await confirmBtns.first().click();
      await page.waitForTimeout(1500);
    }
    await page.screenshot({ path: 'bug97_la22_after_upload.png', fullPage: true });
    const text = await page.locator('body').innerText();
    console.log(text.slice(0, 2500));
  } finally {
    await browser.close();
  }
})();
