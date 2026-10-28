// spec: tests/access_management_module/Access_Management_Suite_Universal_TestCases.md §6.6 (AM12 / AM12.3)
// Web self-registration and the post-registration "download the app" prompt.
// Each run registers one new General User on dev (no cleanup; users are not deleted by automation).
// Registration email = <REG_EMAIL_BASE>+reg<n>@gmail.com. Set REG_EMAIL_BASE in .env (a mailbox you control).

import { test, expect } from '@playwright/test';

const base = process.env.REG_EMAIL_BASE;
const email = `${base}+reg${Date.now() % 1000000}@gmail.com`;
const password = 'RegTest@2026';
const APP_PROMPT = /download (the|our) (mobile )?app|get the app|google play|app store|apple store/i;

test.describe.serial('Login module: web registration (AM12.3)', () => {
  test.skip(!base, 'REG_EMAIL_BASE not set in .env');

  test('TC_REG_001 – Login page offers Sign Up and opens the registration form', async ({ page }) => {
    await page.goto(process.env.LOGIN_URL ?? 'https://dev.liveaccess.ai/login', { waitUntil: 'domcontentloaded' });
    await page.getByText('Sign Up', { exact: true }).click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByText('Create Account').first()).toBeVisible();
    for (const label of ['FIRST NAME', 'LAST NAME', 'EMAIL', 'MOBILE NO', 'PASSWORD']) {
      await expect(page.getByText(new RegExp(`^${label} \\*`)).first()).toBeVisible();
    }
    await expect(page.getByText('Back to Log In')).toBeVisible();
  });

  test('TC_REG_002 – A new web registration succeeds and the first login lands as a General User', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto((process.env.BASE_URL ?? 'https://dev.liveaccess.ai') + '/signup', { waitUntil: 'domcontentloaded' });
    await page.fill('input[placeholder="John"]', 'AUTOMATION');
    await page.fill('input[placeholder="Doe"]', 'WEBREG');
    await page.fill('input[placeholder="you@company.com"]', email);
    await page.fill('input[placeholder="Mobile number"]', '81234567');
    await page.fill('input[placeholder^="Min. 8"]', password);
    const signup = page.waitForResponse(r => r.url().includes('/auth/signup') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Create Account' }).click();
    const res = await signup;
    expect(res.status()).toBe(200);                                                    // API
    expect((await res.json()).message).toBe('Your account has been created. Please sign in.');
    await expect(page).toHaveURL(/\/login/);                                           // UI
    await expect(page.getByText('Your account has been created. Please sign in.')).toBeVisible();

    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    const login = page.waitForResponse(r => r.url().includes('/auth/login') && r.request().method() === 'POST');
    await page.click('button:has-text("Continue to Verification")');
    const lr = await login;
    expect((await lr.json()).roleName).toBe('General User');
    await expect(page).toHaveURL(/global-search/, { timeout: 30000 });
  });

  // AM12.3 second half. NOT BUILT as of 2026-10-23 (no download prompt after registration or on first login).
  // test.fail() keeps the suite green while the prompt is missing and turns red the day it ships:
  // remove test.fail() then, and fill in the exact wording and store links in the CD/AM docs.
  test('TC_REG_003 – After registering, the user is encouraged to download the mobile app', async ({ page }) => {
    test.fail(true, 'AM12.3: app-download prompt not implemented as of 2026-10-23');
    test.setTimeout(240000);
    // The first login of the user registered in TC_REG_002 has already happened in that test's page; log in again.
    await page.goto(process.env.LOGIN_URL ?? 'https://dev.liveaccess.ai/login', { waitUntil: 'domcontentloaded' });
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button:has-text("Continue to Verification")');
    await page.waitForURL(u => !u.href.includes('/login'), { timeout: 60000 });
    await page.waitForTimeout(3000);
    await expect(page.getByText(APP_PROMPT).first()).toBeVisible({ timeout: 5000 });
  });
});
