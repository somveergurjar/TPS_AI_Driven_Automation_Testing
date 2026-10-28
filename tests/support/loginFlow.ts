import { Page } from '@playwright/test';

/**
 * Shared prefix of every module's login() — navigate to the login page,
 * clear stale session state, and submit credentials. Each module keeps
 * its own post-login wait/verify step, since those differ intentionally
 * (some throw on failure, some don't) and aren't safe to merge.
 */
export async function performLogin(
  page: Page,
  opts: {
    loginUrl: string;
    email: string;
    password: string;
    gotoTimeout: number;
    selectorTimeout: number;
    selectors: { emailInput: string; passwordInput: string; loginButton: string };
  }
): Promise<void> {
  await page.context().clearCookies();
  await page.goto(opts.loginUrl, { waitUntil: 'domcontentloaded', timeout: opts.gotoTimeout });

  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  await page.waitForSelector(opts.selectors.emailInput, { timeout: opts.selectorTimeout });
  await page.fill(opts.selectors.emailInput, opts.email);
  await page.fill(opts.selectors.passwordInput, opts.password);
  await page.click(opts.selectors.loginButton);
}

/**
 * Logs in with retries. The dev login is intermittently flaky (page bounces back to
 * /login or the form never renders), so a single attempt can fail for reasons that
 * have nothing to do with the test. After it returns, navigate via the sidebar:
 * a full-page page.goto() to an inner route has been seen to drop the session.
 */
export async function loginWithRetry(page: Page, email: string, password: string, attempts = 4): Promise<void> {
  const loginUrl = process.env.LOGIN_URL ?? `${process.env.BASE_URL ?? 'https://dev.liveaccess.ai'}/login`;
  for (let a = 0; a < attempts; a++) {
    try {
      await page.context().clearCookies();
      await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
      await page.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 60000 });
      await page.fill('input[type="email"]', email);
      await page.fill('input[type="password"]', password);
      await page.click('button:has-text("Continue to Verification")');
      await page.waitForURL(u => !u.href.includes('/login'), { timeout: 60000 });
      await page.waitForTimeout(3000);
      return;
    } catch {
      await page.waitForTimeout(8000);
    }
  }
  throw new Error(`login failed for ${email} after ${attempts} attempts`);
}
