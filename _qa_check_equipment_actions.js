require('dotenv').config();
const { chromium } = require('playwright');
const SCRATCH = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/a17e6c9d-5eec-46f0-bb17-98408d38a9f0/scratchpad';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(process.env.LOGIN_URL);
    await page.fill('input[type="email"], input[name="email"]', process.env.USER_EMAIL);
    await page.fill('input[type="password"], input[name="password"]', process.env.USER_PASSWORD || process.env.PASSWORD);
    await page.click('button[type="submit"], button:has-text("Log In"), button:has-text("Login")');
    await page.waitForTimeout(3000);
    await page.click('text=Equipment');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${SCRATCH}/equipment_list.png`, fullPage: true });
    const bodyText = await page.locator('body').innerText();
    console.log(bodyText.slice(0,2000));
  } catch (e) {
    console.log('ERR', e.message);
  } finally {
    await browser.close();
  }
})();
