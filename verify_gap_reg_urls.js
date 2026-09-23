require('dotenv').config();
const { chromium } = require('playwright');
const BASE_URL = process.env.BASE_URL;

const candidates = ['/register', '/signup', '/sign-up', '/create-account', '/auth/register', '/auth/signup', '/onboarding', '/join', '/get-started'];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  for (const path of candidates) {
    await page.goto(BASE_URL + path, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(e => console.log(path, 'nav error', e.message));
    await page.waitForTimeout(800);
    console.log(path, '->', page.url());
  }
  await browser.close();
})();
