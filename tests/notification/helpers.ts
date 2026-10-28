import { Page, APIRequestContext, Browser } from '@playwright/test';
import { TEST_CONFIG, SELECTORS } from '../controlled_drawings_module/setup';

/** Backend base URL (dev). Override with NOTIF_API_URL. */
export const API =
  process.env.NOTIF_API_URL ??
  'https://tps-api-development-bmcjbhcma3e7ecaq.southeastasia-01.azurewebsites.net';

export type RoleKey = 'superAdmin' | 'engineer' | 'clientAdmin' | 'external' | 'affiliate' | 'epc' | 'installation' | 'pd';

/** Credentials come from .env only — nothing is hardcoded. */
export const ROLE_USERS: Record<RoleKey, { email: string; password: string }> = {
  superAdmin:  { email: process.env.USER_EMAIL ?? '',         password: process.env.USER_PASSWORD ?? '' },
  engineer:    { email: process.env.ENGINEER_EMAIL ?? '',     password: process.env.ENGINEER_PASSWORD ?? '' },
  clientAdmin: { email: process.env.CLIENT_ADMIN_EMAIL ?? '', password: process.env.CLIENT_ADMIN_PASSWORD ?? '' },
  external:    { email: process.env.EXTERNAL_EMAIL ?? '',     password: process.env.EXTERNAL_PASSWORD ?? '' },
  affiliate:   { email: process.env.AFFILIATE_EMAIL ?? '',    password: process.env.AFFILIATE_PASSWORD ?? '' },
  epc:          { email: process.env.EPC_EMAIL ?? '',          password: process.env.EPC_PASSWORD ?? '' },
  installation:{ email: process.env.INSTALLATION_EMAIL ?? '',  password: process.env.INSTALLATION_PASSWORD ?? '' },
  pd:          { email: process.env.PD_EMAIL ?? '',            password: process.env.PD_PASSWORD ?? '' },
};

export const hasCreds = (r: RoleKey) => !!ROLE_USERS[r].email && !!ROLE_USERS[r].password;

/** Notification page shapes observed on dev (2026-10-22). */
export interface NotificationPage {
  items: Array<Record<string, unknown>>;
  hasMore: boolean;
  lastId: number;
  pageSize: number;
}

/**
 * UI login (the dev login is flaky when scripted — see memory "cd-client-release-and-revoke-mechanics"):
 * clearCookies → goto login → wait for email input → fill → click → waitForURL → settle 3s.
 * Returns the bearer token captured from the first authenticated API request.
 */
export async function loginAndCaptureToken(page: Page, email: string, password: string): Promise<string> {
  let token = '';
  page.on('request', r => {
    if (r.url().startsWith(API)) {
      const a = r.headers()['authorization'];
      if (a && !token) token = a;
    }
  });
  await page.context().clearCookies();
  await page.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(SELECTORS.emailInput, { timeout: 60_000 });
  await page.fill(SELECTORS.emailInput, email);
  await page.fill(SELECTORS.passwordInput, password);
  await page.click(SELECTORS.loginButton);
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 45_000 });
  await page.waitForTimeout(3_000);
  return token;
}

/** One login per role per spec file is far more reliable than many in sequence. */
export async function openRoleSession(browser: Browser, role: RoleKey, onPage?: (page: Page) => void) {
  const { email, password } = ROLE_USERS[role];
  let lastErr: unknown;
  // The scripted dev login occasionally stalls on /login — one retry in a brand-new context fixes it.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await context.newPage();
    onPage?.(page); // attach listeners BEFORE login so the first dashboard calls are captured
    try {
      const token = await loginAndCaptureToken(page, email, password);
      if (!token) throw new Error('login succeeded but no bearer token was captured');
      return { context, page, token };
    } catch (e) {
      lastErr = e;
      await context.close().catch(() => {});
    }
  }
  throw lastErr;
}

export const authHeaders = (token: string) => ({ authorization: token });

export async function getNotifications(
  request: APIRequestContext,
  token: string,
  query = '',
): Promise<{ status: number; body: NotificationPage | null; raw: string }> {
  const r = await request.get(`${API}/api/notifications${query}`, { headers: authHeaders(token) });
  const raw = await r.text();
  let body: NotificationPage | null = null;
  try { body = JSON.parse(raw); } catch { /* non-JSON error body */ }
  return { status: r.status(), body, raw };
}

export async function getUnreadCount(request: APIRequestContext, token: string) {
  const r = await request.get(`${API}/api/notifications/unread-count`, { headers: authHeaders(token) });
  const raw = await r.text();
  let count: number | null = null;
  try { count = JSON.parse(raw).count; } catch { /* ignore */ }
  return { status: r.status(), count, raw };
}

/** Bell button in the top bar (next to the date). Union of the selectors seen on dev. */
export const BELL = 'button[aria-label*="notif" i], button:has(svg.lucide-bell), button:has(svg[class*="bell" i])';

/** Server errors must never leak internals. */
export const LEAK_PATTERN = /stack ?trace|at [\w.$]+ \(|System\.|Microsoft\.|SqlException|ORA-\d+|exception|inner ?exception|\.cs:line/i;

/** Panel title is stored as "Notifications" and uppercased by CSS — match case-insensitively. */
export const PANEL_TITLE = /^notifications$/i;

/** The only project event-generating tests may touch (user decision 2026-10-22). Override with NOTIF_PROJECT_* if it moves. */
export const TEST_PROJECT = {
  number: process.env.NOTIF_PROJECT_NUMBER ?? '2609-01',
  name:   process.env.NOTIF_PROJECT_NAME   ?? "SG_INSURE'S_AUTOMATION",
};
