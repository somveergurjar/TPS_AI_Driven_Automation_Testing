import { Page } from '@playwright/test';
import { ENV } from '../../config/env';

export type RoleName = keyof typeof ENV.roles;
export type LoginSelectors = { emailInput: string; passwordInput: string; loginButton: string };

/** True when both the email and the password for this role are set in .env. */
export const hasCreds = (role: RoleName) => !!ENV.roles[role].email && !!ENV.roles[role].password;

/**
 * Shared prefix of every module's login() — navigate to the login page,
 * clear stale session state, and submit credentials. Every option except
 * email/password defaults to the ENV values, so callers normally pass only those.
 * Each caller keeps its own post-login wait/verify step, since those differ
 * intentionally (some throw on failure, some don't).
 */
export async function performLogin(
  page: Page,
  opts: {
    email: string;
    password: string;
    loginUrl?: string;
    gotoTimeout?: number;
    selectorTimeout?: number;
    selectors?: LoginSelectors;
  }
): Promise<void> {
  const loginUrl = opts.loginUrl ?? ENV.loginUrl;
  const gotoTimeout = opts.gotoTimeout ?? ENV.timeouts.navigation;
  const selectorTimeout = opts.selectorTimeout ?? ENV.timeouts.navigation;
  const sel = opts.selectors ?? ENV.loginSelectors;

  await page.context().clearCookies();
  await page.goto(loginUrl, { waitUntil: 'domcontentloaded', timeout: gotoTimeout });

  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  await page.waitForSelector(sel.emailInput, { timeout: selectorTimeout });
  await page.fill(sel.emailInput, opts.email);
  await page.fill(sel.passwordInput, opts.password);
  await page.click(sel.loginButton);
}

/**
 * The login() every module's page-helper class used to carry its own copy of:
 * performLogin, then wait (without failing) for the app to leave /login and the DOM to load.
 */
export async function loginAndSettle(
  page: Page,
  email: string = ENV.credentials.email,
  password: string = ENV.credentials.password,
): Promise<void> {
  await performLogin(page, { email, password });
  await page
    .waitForURL(url => !url.href.includes('/login'), { timeout: ENV.timeouts.navigation, waitUntil: 'domcontentloaded' })
    .catch(() => {});
  await page.waitForLoadState('domcontentloaded', { timeout: ENV.timeouts.navigation });
}

/**
 * Logs in with retries. The dev login is intermittently flaky (page bounces back to
 * /login or the form never renders), so a single attempt can fail for reasons that
 * have nothing to do with the test. After it returns, navigate via the sidebar:
 * a full-page page.goto() to an inner route has been seen to drop the session.
 */
export async function loginWithRetry(page: Page, email: string, password: string, attempts = 4): Promise<void> {
  const loginUrl = process.env.LOGIN_URL ?? ENV.loginUrl;
  for (let a = 0; a < attempts; a++) {
    try {
      await page.context().clearCookies();
      await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
      await page.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 60000 });
      await page.fill('input[type="email"]', email);
      await page.fill('input[type="password"]', password);
      // dev shows "Continue to Verification"; staging has a plain submit button
      await page.locator('button:has-text("Continue to Verification"), form button[type="submit"]').first().click();
      await page.waitForURL(u => !u.href.includes('/login'), { timeout: 60000 });
      await page.waitForTimeout(3000);
      return;
    } catch {
      await page.waitForTimeout(8000);
    }
  }
  throw new Error(`login failed for ${email} after ${attempts} attempts`);
}

/** Retrying login as a named role from ENV.roles, e.g. await loginAs(page, 'engineer'). */
export async function loginAs(page: Page, role: RoleName, attempts = 4): Promise<void> {
  const { email, password } = ENV.roles[role];
  if (!email || !password) throw new Error(`No credentials in .env for role "${role}"`);
  await loginWithRetry(page, email, password, attempts);
}
