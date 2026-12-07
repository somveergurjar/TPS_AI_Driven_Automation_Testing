// UI: where tickets appear (sidebar, Dashboard My Tickets, Projects list badge/strip, Tickets page, bad URL) and who sees what.
// Cases: TKT-NAV-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-navigation-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { shot } from '../support/scratch';
import { PNUM, TICKET_URL, uiSession, go, expect, check, observe, finish, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let sa: UiSess, eng: UiSess, cli: UiSess;
const side = (p: Page, name: string) => p.getByRole('button', { name, exact: true });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  sa = await uiSession(browser, 'superAdmin'); eng = await uiSession(browser, 'engineer'); cli = await uiSession(browser, 'clientAdmin');
});
test.afterAll(async () => { for (const s of [sa, eng, cli]) await s?.close(); });

test.describe('Ticket navigation and role visibility (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-NAV-01 Super Admin sees "Ticket Settings" in the ADMIN group and it opens the settings page', { tag: '@smoke' }, async () => {
    await go(sa.page, 'superAdmin', ENV.urls.dashboard);
    await expect(await side(sa.page, 'Ticket Settings').isVisible({ timeout: 20000 }).catch(() => false), 'Ticket Settings missing from sidebar').toBe(true);
    await side(sa.page, 'Ticket Settings').click();
    await sa.page.waitForURL(/ticket-settings/, { timeout: 15000 }).catch(() => {});
    expect(sa.page.url()).toContain('ticket-settings');
    await expect(await sa.page.getByRole('heading', { name: /ticket settings/i }).first().isVisible(), 'settings heading').toBe(true);
  });

  test('TKT-NAV-02/03 Engineer and Client Admin: no "Ticket Settings" in the sidebar; opening the URL shows nothing editable', async () => {
    for (const [role, s] of [['engineer', eng], ['clientAdmin', cli]] as const) {
      await go(s.page, role, ENV.urls.dashboard);
      await s.page.waitForTimeout(2500);
      expect(await side(s.page, 'Ticket Settings').count(), `${role} sees Ticket Settings in the sidebar`).toBe(0);
      await go(s.page, role, `${ENV.baseUrl}/ticket-settings`);
      await s.page.waitForTimeout(3000);
      const editable = await s.page.getByRole('button', { name: /Add Category|Save changes/ }).count();
      expect(editable, `${role} can open Ticket Settings by URL and gets edit buttons`).toBe(0);
      await shot(s.page, `tkt-nav-settings-${role}`);
    }
  });

  test('TKT-NAV-04 Dashboard shows the My Tickets panel with Assigned-to-me and Waiting-for-my-response counters', { tag: '@smoke' }, async () => {
    await go(sa.page, 'superAdmin', ENV.urls.dashboard);
    await sa.page.getByText(/my tickets/i).first().waitFor({ timeout: 30000 });
    const txt = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(txt).toMatch(/Assigned to me/i); expect(txt).toMatch(/Waiting for my response/i);
    await shot(sa.page, 'tkt-nav-dashboard');
  });

  test('TKT-NAV-05 Dashboard counters equal the API summary', async () => {
    const [res] = await Promise.all([
      sa.page.waitForResponse(r => r.url().includes('/api/tickets/my/summary') && r.status() === 200, { timeout: 40000 }),
      go(sa.page, 'superAdmin', ENV.urls.dashboard),
    ]);
    const s = await res.json();
    await sa.page.waitForTimeout(2000);
    const body = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const a = body.match(/([0-9]+) Assigned to me/i)?.[1]; const w = body.match(/([0-9]+) Waiting for my response/i)?.[1];
    observe('NAV-05', `API ${JSON.stringify(s)} panel assigned ${a} waiting ${w}`);
    expect(Number(a), 'assigned count on the panel').toBe(s.assignedToMeCount);
    expect(Number(w), 'waiting count on the panel').toBe(s.waitingForMeCount);
  });

  test('TKT-NAV-07/09 Projects list: the 2609-01 row has a ticket icon/count; clicking it opens the project Tickets page', { tag: '@smoke' }, async () => {
    await go(sa.page, 'superAdmin', ENV.urls.projects);
    await sa.page.locator('input[placeholder="Search Projects..."]').fill(PNUM); await sa.page.waitForTimeout(1500);
    const row = sa.page.locator('main div.grid', { hasText: PNUM }).first();
    await row.waitFor({ timeout: 30000 });
    const btn = row.locator('button[title*="ticket" i]').first();
    expect(await btn.count(), 'no ticket icon/count button on the project row').toBeGreaterThan(0);
    if (await btn.count()) {
      observe('NAV-07', `ticket button title="${await btn.getAttribute('title')}" text="${(await btn.innerText()).replace(/\s+/g, ' ')}"`);
      await btn.click(); await sa.page.waitForTimeout(2500);
      observe('NAV-09', `after click url ${sa.page.url()}`);
      expect(sa.page.url(), 'ticket icon does not lead to the Tickets page').toMatch(/tickets/);
    }
    await shot(sa.page, 'tkt-nav-projects');
  });

  test('TKT-NAV-09 expanded project shows the Tickets strip: Open / waiting / overdue, Open tickets, New Ticket', async () => {
    await go(sa.page, 'superAdmin', ENV.urls.projects);
    await sa.page.locator('input[placeholder="Search Projects..."]').fill(PNUM); await sa.page.waitForTimeout(1500);
    const row = sa.page.locator('main div.grid', { hasText: PNUM }).first();
    await row.waitFor({ timeout: 30000 });
    await row.locator('div').first().click(); await sa.page.waitForTimeout(2500);
    const txt = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const hasStrip = /open tickets/i.test(txt) && /overdue/i.test(txt);
    check('NAV-09', hasStrip, hasStrip ? 'strip present' : 'Tickets strip (open / waiting / overdue / Open tickets / New Ticket) not found in the expanded project');
    await shot(sa.page, 'tkt-nav-project-expanded');
  });

  test('TKT-NAV-11 Project Tickets page: breadcrumb, heading with count, List/Board, filters, New Ticket', { tag: '@smoke' }, async () => {
    await go(sa.page, 'superAdmin', TICKET_URL());
    await sa.page.getByRole('button', { name: /New Ticket/i }).first().waitFor({ timeout: 30000 });
    const txt = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(txt).toMatch(/Project Tickets/i); expect(txt).toMatch(/\d+ of \d+ tickets/i);
    for (const n of ['List', 'Board', 'Reset Filters']) expect(await sa.page.getByText(n, { exact: true }).first().isVisible(), n).toBe(true);
    expect(await sa.page.locator('input[placeholder="Search tickets..."]').isVisible()).toBe(true);
    expect(await sa.page.locator('input[placeholder="Filter..."]').count(), 'four filters (category, status, priority, assignee)').toBe(4);
    const head = (await sa.page.locator('thead').first().innerText().catch(() => '')).toUpperCase();
    for (const h of ['TICKET ID', 'CATEGORY', 'TITLE', 'STATUS', 'PRIORITY', 'ASSIGNEE']) expect(head, `column ${h}`).toContain(h);
  });

  test('TKT-NAV-14 a ticket code that does not exist shows a clear not-found state (no crash)', async () => {
    await go(sa.page, 'superAdmin', TICKET_URL(`${PNUM}-T9998`));
    await sa.page.waitForTimeout(4000);
    const txt = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    observe('NAV-14', txt.slice(0, 200));
    expect(txt, 'crash screen').not.toMatch(/Something went wrong|Unexpected|undefined|TypeError/i);
    expect(txt, 'no not-found message').toMatch(/not found|doesn.t exist|no ticket|could not be found|unavailable/i);
    await shot(sa.page, 'tkt-nav-notfound');
  });

  test('TKT-NAV-15 Client Admin can open the project Tickets page; Engineer too', async () => {
    for (const [role, s] of [['clientAdmin', cli], ['engineer', eng]] as const) {
      await go(s.page, role, TICKET_URL());
      await s.page.waitForTimeout(4000);
      const ok = await s.page.getByRole('button', { name: /New Ticket/i }).first().isVisible().catch(() => false);
      check('NAV-15', ok, `${role} sees the Tickets page with New Ticket: ${ok}`);
    }
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
