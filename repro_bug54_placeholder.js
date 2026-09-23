require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\b513360e-6167-4a4d-af60-55bbbf981687\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.ENGINEER_EMAIL;
const PASSWORD = process.env.ENGINEER_PASSWORD;

(async () => {
  if (!EMAIL || !PASSWORD) {
    console.log('MISSING ENGINEER_EMAIL/PASSWORD in .env');
    process.exit(1);
  }
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('--- Logging in as ENGINEER:', EMAIL, '---');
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

  console.log('--- Navigating to global Equipment module ---');
  await page.goto(`${BASE_URL}/equipment`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'b54_01_equipment_list.png') });

  console.log('--- Opening first equipment row (Saved/Read-only View) ---');
  // Click first row's TPS ID link to open the record
  const firstIdLink = page.locator('table tbody tr').first().locator('a, td').first();
  await firstIdLink.click({ timeout: 15000 }).catch(async (e) => {
    console.log('Could not click first row id link:', e.message);
  });
  await page.waitForTimeout(3000);
  console.log('URL after opening record:', page.url());
  await page.screenshot({ path: path.join(OUT_DIR, 'b54_02_record_view.png') });

  console.log('--- Looking for Model Spec Assignments / Equipment Spec Assignments fields ---');
  const modelSpecVisible = await page.locator('text=Model Spec Assignments').first().isVisible().catch(() => false);
  const equipSpecVisible = await page.locator('text=Equipment Spec Assignments').first().isVisible().catch(() => false);
  console.log('Model Spec Assignments label visible:', modelSpecVisible);
  console.log('Equipment Spec Assignments label visible:', equipSpecVisible);

  if (modelSpecVisible) {
    const container = page.locator('text=Model Spec Assignments').locator('xpath=ancestor::*[self::div][1]');
    console.log('Model Spec Assignments nearby text:', (await container.first().innerText().catch(() => '')).slice(0, 300));
  }
  if (equipSpecVisible) {
    const container2 = page.locator('text=Equipment Spec Assignments').locator('xpath=ancestor::*[self::div][1]');
    console.log('Equipment Spec Assignments nearby text:', (await container2.first().innerText().catch(() => '')).slice(0, 300));
  }

  console.log('--- Placeholder attributes on all inputs in this tab ---');
  const inputs = page.locator('input, textarea');
  const inputCount = await inputs.count();
  for (let i = 0; i < inputCount; i++) {
    const ph = await inputs.nth(i).getAttribute('placeholder').catch(() => null);
    const val = await inputs.nth(i).inputValue().catch(() => null);
    if (ph) console.log(`input[${i}] placeholder="${ph}" value="${val}"`);
  }

  console.log('--- Checking other tabs for Equipment Spec Assignments ---');
  const tabNames = ['Performance', 'Mechanical', 'Automation / Control', 'Electrical Protection', 'Motor Data', 'Commercial', 'Spare Parts Linking'];
  for (const tab of tabNames) {
    const tabLocator = page.locator(`button:has-text("${tab}"), [role="tab"]:has-text("${tab}")`).first();
    const visible = await tabLocator.isVisible().catch(() => false);
    if (!visible) continue;
    await tabLocator.click().catch(() => {});
    await page.waitForTimeout(1200);
    const hasEquipSpec = await page.locator('text=Equipment Spec Assignments').first().isVisible().catch(() => false);
    if (hasEquipSpec) {
      console.log(`Found "Equipment Spec Assignments" under tab: ${tab}`);
      await page.screenshot({ path: path.join(OUT_DIR, `b54_tab_${tab.replace(/[^a-zA-Z]/g, '')}.png`) });
      const inputs2 = page.locator('input, textarea');
      const c2 = await inputs2.count();
      for (let i = 0; i < c2; i++) {
        const ph = await inputs2.nth(i).getAttribute('placeholder').catch(() => null);
        if (ph) console.log(`[${tab}] input[${i}] placeholder="${ph}"`);
      }
      break;
    }
  }

  await browser.close();
})();
