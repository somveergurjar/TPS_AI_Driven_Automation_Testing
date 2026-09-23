require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:/Users/dell/AppData/Local/Temp/claude/c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing/88a292fd-5ac8-46b1-b564-3021f79963df/scratchpad/am_verify';

const BASE_URL = process.env.BASE_URL;
const SUPER_EMAIL = process.env.USER_EMAIL;
const SUPER_PASSWORD = process.env.USER_PASSWORD;

const testEmail = `gap02.verify.${Date.now()}@qa-test.example.com`;
const testPassword = 'GapVerify@123';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  console.log('=== STEP 1: Open login page, find registration link ===');
  await page.goto(BASE_URL + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT_DIR, 'gap_login_page.png') });
  const loginText = await page.locator('body').innerText();
  console.log(loginText.slice(0, 1200));

  const signupLink = page.locator('a:has-text("Sign up"), a:has-text("Register"), a:has-text("Create account")').first();
  console.log('Signup link count:', await signupLink.count());
  let regUrl = null;
  if (await signupLink.count() > 0) {
    regUrl = await signupLink.getAttribute('href');
    console.log('Signup href:', regUrl);
  }

  console.log('=== STEP 2: Go to registration page ===');
  await page.goto(BASE_URL + '/register', { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(1500);
  console.log('URL after /register:', page.url());
  if (page.url().includes('404') || (await page.locator('body').innerText()).match(/not found/i)) {
    console.log('/register did not resolve, trying /signup');
    await page.goto(BASE_URL + '/signup', { waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForTimeout(1500);
    console.log('URL after /signup:', page.url());
  }
  await page.screenshot({ path: path.join(OUT_DIR, 'gap02_04_registration_form.png'), fullPage: true });
  const regBodyText = await page.locator('body').innerText();
  console.log('=== Registration page text ===');
  console.log(regBodyText.slice(0, 2000));

  console.log('=== STEP 3: Inspect all form field labels/placeholders (GAP-04 check) ===');
  const inputs = page.locator('input');
  const inputCount = await inputs.count();
  console.log('Total input fields:', inputCount);
  for (let i = 0; i < inputCount; i++) {
    const inp = inputs.nth(i);
    const type = await inp.getAttribute('type');
    const name = await inp.getAttribute('name');
    const placeholder = await inp.getAttribute('placeholder');
    console.log(`Input ${i}: type=${type} name=${name} placeholder=${placeholder}`);
  }
  const selects = page.locator('select');
  const selectCount = await selects.count();
  console.log('Total select fields:', selectCount);
  for (let i = 0; i < selectCount; i++) {
    const opts = await selects.nth(i).locator('option').allTextContents();
    console.log(`Select ${i} options:`, JSON.stringify(opts));
  }
  const radios = page.locator('input[type="radio"]');
  console.log('Radio buttons:', await radios.count());
  const radioLabels = await page.locator('label').allTextContents();
  console.log('All labels on page:', JSON.stringify(radioLabels));

  await browser.close();
  console.log('EMAIL_USED_FOR_NEXT_STEP=' + testEmail);
})();
