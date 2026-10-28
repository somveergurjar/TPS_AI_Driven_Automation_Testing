// Helpers for the Profile → Notification Preferences suites (deployed UI, 2026-10-26).
//   API   GET/PUT /api/notifications/preferences   body { emailNotificationsEnabled, webAlertsEnabled }   PUT → 204
//   UI    two role="switch" buttons: aria-labelledby="pref-email" ("Email Notifications") and "pref-in-app" ("Web Portal Alerts / Notifications")
import { Page, APIRequestContext } from '@playwright/test';
import { API, BELL, authHeaders } from './helpers';

export const PREFS_URL = `${API}/api/notifications/preferences`;
export const EMAIL_SW = '[aria-labelledby="pref-email"]';
export const WEB_SW = '[aria-labelledby="pref-in-app"]';

export interface Prefs { emailNotificationsEnabled: boolean; webAlertsEnabled: boolean }

export async function getPrefs(request: APIRequestContext, token: string) {
  const r = await request.get(PREFS_URL, { headers: authHeaders(token) });
  const raw = await r.text();
  let body: Prefs | null = null;
  try { body = JSON.parse(raw); } catch { /* not JSON */ }
  return { status: r.status(), body, raw };
}

export async function putPrefs(request: APIRequestContext, token: string, data: unknown, headers: Record<string, string> = {}) {
  const r = await request.put(PREFS_URL, { headers: { ...authHeaders(token), ...headers }, data: data as never });
  return { status: r.status(), raw: await r.text(), headers: r.headers() };
}

/** Put the account back to a known state (used in finally / afterAll). */
export async function restorePrefs(request: APIRequestContext, token: string, to: Prefs) {
  const r = await putPrefs(request, token, to);
  const g = await getPrefs(request, token);
  return r.status === 204 && g.body?.emailNotificationsEnabled === to.emailNotificationsEnabled && g.body?.webAlertsEnabled === to.webAlertsEnabled;
}

export async function profileFirstName(request: APIRequestContext, token: string): Promise<string> {
  const r = await request.get(`${API}/api/users/profile`, { headers: authHeaders(token) });
  const j = await r.json().catch(() => ({} as Record<string, string>));
  return (j.firstName || j.fullName || '').toString();
}

/**
 * Open /profile through the UI (page.goto/reload after login bounces the dev session to /login).
 * If already on /profile, leave via the sidebar first so each visit is a fresh server read.
 */
export async function openProfilePage(page: Page, firstName: string) {
  if (/\/profile/.test(page.url())) {
    await page.getByText('Dashboard', { exact: true }).first().click();
    await page.waitForTimeout(800);
  }
  await page.locator(`text=${firstName}`).first().click();
  await page.getByText('Profile', { exact: true }).first().click();
  await page.waitForURL(/\/profile/);
  await page.locator(EMAIL_SW).waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

export const swState = async (page: Page, sel: string) => (await page.locator(sel).getAttribute('aria-checked')) === 'true';

/** Bell badge text(s) and the panel lines (opens the panel, then leaves it as found). */
export async function bellSnapshot(page: Page, openPanel = true) {
  const badge = (await page.locator(BELL).first().locator('span').allInnerTexts()).map(s => s.trim()).filter(Boolean);
  let lines: string[] = [];
  if (openPanel) {
    await page.locator(BELL).first().click();
    await page.waitForTimeout(1800);
    const txt = await page.evaluate(() => {
      const h = Array.from(document.querySelectorAll('*')).find(e => /^notifications$/i.test((e.textContent || '').trim()) && e.children.length === 0);
      let n: Element | null = h || null;
      for (let i = 0; i < 4 && n && n.parentElement; i++) n = n.parentElement;
      return (n as HTMLElement | null)?.innerText ?? '';
    });
    lines = txt.split('\n').map(s => s.trim()).filter(Boolean);
    await page.locator(BELL).first().click().catch(() => {}); // the bell is the only thing that closes the panel today (F-1…F-3)
  }
  return { badge, lines };
}

/** Leave and come back to the Dashboard so the badge is re-read from the server (no goto/reload). */
export async function refreshViaSidebar(page: Page) {
  const target = /\/dashboard/.test(page.url()) ? 'Global Search' : 'Dashboard';
  await page.getByText(target, { exact: true }).first().click();
  await page.waitForTimeout(1200);
  await page.getByText('Dashboard', { exact: true }).first().click();
  await page.waitForTimeout(1800);
}

// ── project personnel (event generator for the in-app N3 alert; 2609-01 is project id 43, Super Admin only) ──
export const PROJECT_ID = 43;

export async function getPersonnel(request: APIRequestContext, token: string) {
  const r = await request.get(`${API}/api/projects/${PROJECT_ID}/personnel`, { headers: authHeaders(token) });
  return { status: r.status(), body: (await r.json().catch(() => null)) as null | {
    projectEngineers: Array<{ userId: number; fullName: string }>; projectDirector: null | { userId: number; fullName: string } } };
}

export async function setPersonnel(
  request: APIRequestContext, token: string,
  peIds: number[], pdId: number | null, reason: string,
) {
  const r = await request.put(`${API}/api/projects/${PROJECT_ID}/personnel`, {
    headers: authHeaders(token),
    data: { projectEngineerIds: peIds, projectDirectorId: pdId, reason },
  });
  return { status: r.status(), raw: await r.text() };
}
