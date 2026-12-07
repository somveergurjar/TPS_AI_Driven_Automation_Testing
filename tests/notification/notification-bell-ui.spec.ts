// Bell icon / notification panel — UI checks for what is deployed today (header "Notifications" shown uppercase,
// empty state "No notifications yet.", list API pageSize=10, unread-count API).
// Items, tabs, mark-read and mute are not built yet; those cases are in the master file and in the
// fixme block at the bottom. Read-only.
//
// NOTE: no page.reload()/goto() after login — the dev login bounces back to /login when scripted that way
// (see memory cd-client-release-and-revoke-mechanics). Navigation is done with sidebar clicks, and API traffic
// is captured from before login.
import { test, expect, Page } from '@playwright/test';
import { API, BELL, PANEL_TITLE, RoleKey, hasCreds, openRoleSession, getUnreadCount } from './helpers';

test.describe.configure({ mode: 'serial' });

interface ApiCall { method: string; url: string; auth?: string; status?: number; body?: string }
const calls: ApiCall[] = [];

let page: Page;
let token: string;
let close: () => Promise<void>;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000); // dev login can be slow; retried once inside openRoleSession
  const s = await openRoleSession(browser, 'superAdmin', p => {
    p.on('request', r => { if (r.url().startsWith(`${API}/api/notifications`)) calls.push({ method: r.method(), url: r.url(), auth: r.headers()['authorization'] }); });
    p.on('response', async r => {
      if (!r.url().startsWith(`${API}/api/notifications`)) return;
      const c = calls.find(x => x.url === r.url() && x.status === undefined);
      if (c) { c.status = r.status(); c.body = await r.text().catch(() => ''); }
    });
  });
  page = s.page; token = s.token; close = () => s.context.close();
});
test.afterAll(async () => { await close?.(); });

const bell = () => page.locator(BELL).first();
const panelHeader = () => page.getByText(PANEL_TITLE).first();
const isOpen = () => panelHeader().isVisible().catch(() => false);

async function openPanel() {
  if (!(await isOpen())) await bell().click();
  await expect(panelHeader()).toBeVisible();
}
/** The panel only closes via the bell itself (see known gaps NT-BELL-05/06/13). */
async function closePanel() {
  if (await isOpen()) await bell().click();
  await expect(panelHeader()).toBeHidden();
}
const sidebar = (name: string) => page.getByText(name, { exact: true }).first();

test.describe('NT-BELL bell and panel (deployed behaviour)', { tag: ['@regression', '@notification'] }, () => {
  test('NT-BELL-01 bell icon is visible in the top bar on the dashboard', { tag: '@smoke' }, async () => {
    await expect(bell()).toBeVisible();
  });

  test('NT-BELL-02 clicking the bell opens the panel with the "Notifications" header', { tag: '@smoke' }, async () => {
    await bell().click();
    await expect(panelHeader()).toBeVisible();
  });

  test('NT-BELL-03 empty list shows "No notifications yet." (when unread-count = 0 and list is empty)', async ({ request }) => {
    const { count } = await getUnreadCount(request, token);
    const listed = ((await (await request.get(`${API}/api/notifications?pageSize=10`, { headers: { authorization: token } })).json()) as { items: unknown[] }).items.length;
    test.skip(count !== 0 || listed > 0, `account already has notifications (unread ${count}, listed ${listed}) — empty-state check not applicable`);
    await openPanel();
    await expect(page.getByText('No notifications yet.')).toBeVisible();
  });

  test('NT-BELL-04 the list is requested with pageSize=10 and the user bearer token (GET only)', async () => {
    await openPanel();
    await page.waitForTimeout(1000);
    const list = calls.filter(c => !c.url.includes('unread-count'));
    expect(list.length, 'no list request captured').toBeGreaterThan(0);
    expect(list.every(c => c.method === 'GET')).toBe(true);
    expect(list.some(c => c.url.includes('pageSize=10'))).toBe(true);
    expect(list.every(c => !!c.auth)).toBe(true);
    expect(list.some(c => c.status === 200)).toBe(true);
  });

  test('NT-BELL-05 panel closes on Escape', async () => {
    // KNOWN GAP (2026-10-22): Escape does not close the panel (a11y expectation for popovers).
    // test.fail keeps the suite green today and turns red when the dev fixes it — then delete the test.fail line.
    test.fail(true, 'Panel does not close on Escape');
    await openPanel();
    await page.keyboard.press('Escape');
    await expect(panelHeader()).toBeHidden({ timeout: 3000 });
  });

  test('NT-BELL-06 panel closes on outside click', async () => {
    // F-2 (outside click) was FIXED by the dev between 2026-10-22 and 2026-10-26 — test.fail marker removed.
    await openPanel();
    await page.mouse.click(400, 500);
    await expect(panelHeader()).toBeHidden({ timeout: 3000 });
  });

  test('NT-BELL-07 bell toggles: click opens, click again closes', async () => {
    await closePanel();
    await bell().click();
    await expect(panelHeader()).toBeVisible();
    await bell().click();
    await expect(panelHeader()).toBeHidden({ timeout: 3000 });
  });

  test('NT-BELL-08 unread-count: called on load, 200, integer ≥ 0, equals the API value, and the badge matches it', { tag: '@smoke' }, async ({ request }) => {
    const first = calls.find(c => c.url.includes('unread-count'));
    expect(first, 'unread-count was never called on load').toBeTruthy();
    expect(first!.status).toBe(200);
    const shown = JSON.parse(first!.body!).count;
    expect(Number.isInteger(shown)).toBe(true);
    expect(shown).toBeGreaterThanOrEqual(0);
    const now = await getUnreadCount(request, token);
    expect(now.count).toBe(shown); // nothing has produced events for this account during the run
    const badge = bell().locator('span').filter({ hasText: /^\d+\+?$/ });
    if (shown === 0) expect(await badge.count(), 'badge must be hidden at 0').toBe(0);
    else await expect(badge.first()).toHaveText(shown > 99 ? '99+' : String(shown));
  });

  test('NT-BELL-09 bell is present on other pages (Profile and Global Search), not only the dashboard', async () => {
    await closePanel();
    await page.locator('text=SG_USER_ADMIN').first().click();
    await page.getByText('Profile', { exact: true }).first().click();
    await page.waitForURL(/\/profile/);
    await expect(bell()).toBeVisible();
    await sidebar('Global Search').click();
    await page.waitForURL(/global-search/);
    await expect(bell()).toBeVisible();
  });

  test('NT-BELL-10 panel stays inside the viewport at 1024px and 768px width', async () => {
    for (const w of [1024, 768]) {
      await page.setViewportSize({ width: w, height: 800 });
      await closePanel();
      await openPanel();
      const box = await panelHeader().boundingBox();
      expect(box!.x, `header left edge @${w}`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `header right edge @${w}`).toBeLessThanOrEqual(w);
    }
    await closePanel();
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('NT-BELL-13 panel closes when the user navigates to another page', async () => {
    // F-3 (panel stays open after navigation) was FIXED by the dev between 2026-10-22 and 2026-10-26 — test.fail marker removed.
    await sidebar('Dashboard').click();
    await openPanel();
    await sidebar('Global Search').click();
    await page.waitForURL(/global-search/);
    await expect(panelHeader()).toBeHidden({ timeout: 3000 });
  });
});

test.describe('NT-BELL per-role: every role gets a bell and its own panel', { tag: ['@regression', '@notification'] }, () => {
  for (const role of ['engineer', 'affiliate', 'clientAdmin', 'external'] as RoleKey[]) {
    test(`NT-BELL-11 ${role}: bell visible, panel opens, panel shows header`, { tag: role === "engineer" ? "@smoke" : [] }, async ({ browser }) => {
      test.skip(!hasCreds(role), `${role} credentials not set in .env`);
      const s = await openRoleSession(browser, role);
      try {
        const b = s.page.locator(BELL).first();
        await expect(b).toBeVisible();
        await b.click();
        await expect(s.page.getByText(PANEL_TITLE).first()).toBeVisible();
      } finally { await s.context.close(); }
    });
  }
});

test.describe('NT-BELL access control', { tag: ['@regression', '@notification'] }, () => {
  test('NT-BELL-12 logged-out visit to /dashboard goes to login — no notification calls are made', async ({ browser }) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    const p = await ctx.newPage();
    const seen: string[] = [];
    p.on('request', r => { if (r.url().includes('/api/notifications')) seen.push(r.url()); });
    await p.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3000);
    expect(p.url()).toContain('/login');
    expect(seen).toEqual([]);
    await ctx.close();
  });
});

test.describe('NT-BELL not built yet (enable when delivered — see master file sections A/B/C)', () => {
  test.fixme('NT-BELL-20 tabs All / Mentions / Assigned to me', async () => {});
  test.fixme('NT-BELL-21 unread item shows blue dot; Mark all as read clears dots and badge', async () => {});
  test.fixme('NT-BELL-22 clicking an item opens its ticket/drawing/project and marks it read', async () => {});
  test.fixme('NT-BELL-23 mute control in the bell panel (separate from the Profile switch; gear icon is the candidate, on hold)', async () => {});
  test.fixme('NT-BELL-32 panel header: Notifications title, Mark all as read link, gear icon', async () => {});
  test.fixme('NT-BELL-33 panel footer: View all notifications link', async () => {});
});
