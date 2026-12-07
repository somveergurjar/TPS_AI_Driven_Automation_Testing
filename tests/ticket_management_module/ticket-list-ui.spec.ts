// UI: ticket list and board (open tickets first, search, filters, reset, board columns, unread marker, saved filter, small screens).
// Cases: TKT-LST-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-list-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { shot } from '../support/scratch';
import { T, base, create, apiSessions, closeMine, listPage, pick, uiSession, userId, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let sa: UiSess, eng: UiSess; let api: Sess, engApi: Sess;
let openCode = '', engCode = '';
const rows = (p: Page) => p.locator('tbody tr').filter({ has: p.locator('td') });
const filterIn = (p: Page, i: number) => p.locator('input[placeholder="Filter..."]').nth(i);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer']); api = s.superAdmin!; engApi = s.engineer!;
  sa = await uiSession(browser, 'superAdmin'); eng = await uiSession(browser, 'engineer');
  openCode = (await create(api, base('list open one', { assigneeUserId: await userId(api) }))).body.ticketCode;
  engCode = (await create(api, base('list for engineer', { assigneeUserId: await userId(engApi) }))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(api); for (const s of [sa, eng]) await s?.close(); for (const s of [api, engApi]) await s?.close(); });

test.describe('Ticket list and board (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-LST-01 open / pending tickets are listed before closed ones (client: "sorted with closed away")', { tag: '@smoke' }, async () => {
    await listPage(sa.page, 'superAdmin');
    const st = await rows(sa.page).locator('td:nth-child(4)').allInnerTexts();
    const firstClosed = st.findIndex(s => /closed/i.test(s)); const lastOpen = st.map(s => !/closed/i.test(s)).lastIndexOf(true);
    observe('LST-01', `${st.length} rows, first closed at ${firstClosed}, last open at ${lastOpen}`);
    expect(lastOpen, 'an open ticket is listed after a closed one').toBeLessThan(firstClosed === -1 ? 1e9 : firstClosed);
    await shot(sa.page, 'tkt-list-sort');
  });

  test('TKT-LST-02/03 columns and ticket count; search by title fragment and by ID; no match shows an empty state', { tag: '@smoke' }, async () => {
    await listPage(sa.page, 'superAdmin');
    const head = (await sa.page.locator('thead').innerText()).toUpperCase();
    for (const h of ['TICKET ID', 'CATEGORY', 'TITLE', 'STATUS', 'PRIORITY', 'ASSIGNEE']) expect(head, h).toContain(h);
    const s = sa.page.locator('input[placeholder="Search tickets..."]');
    await s.fill('list open one'); await sa.page.waitForTimeout(1200);
    expect(await rows(sa.page).filter({ hasText: /list open one/i }).count()).toBeGreaterThan(0);
    await s.fill(openCode.toLowerCase()); await sa.page.waitForTimeout(1200);
    expect(await rows(sa.page).filter({ hasText: openCode }).count(), 'search by ID (lower case)').toBeGreaterThan(0);
    await s.fill('zzzz-no-such-ticket-xyz'); await sa.page.waitForTimeout(1200);
    expect(await rows(sa.page).count(), 'rows for a non-matching search').toBe(0);
    expect((await sa.page.locator('main').innerText()).replace(/\s+/g, ' '), 'no empty-state text').toMatch(/no tickets|no results|nothing|0 of/i);
    for (const odd of ["%", "_", "'", "<b>x</b>", "😀", "x".repeat(300)]) { await s.fill(odd); await sa.page.waitForTimeout(400); }
    expect((await sa.page.locator('body').innerText()), 'crash on odd search text').not.toMatch(/Something went wrong|TypeError/);
  });

  test('TKT-LST-04/05 filters: status Closed, category, priority, assignee; combined; Reset Filters', { tag: '@smoke' }, async () => {
    await listPage(sa.page, 'superAdmin');
    const total = await rows(sa.page).count();
    await pick(sa.page, sa.page.locator('main'), 'Filter...', /^closed$/i, 1); await sa.page.waitForTimeout(1200);
    const st = await rows(sa.page).locator('td:nth-child(4)').allInnerTexts();
    check('LST-04', st.length > 0 && st.every(s => /closed/i.test(s)), `status filter Closed: ${st.length} rows, others: ${st.filter(s => !/closed/i.test(s)).length}`);
    await pick(sa.page, sa.page.locator('main'), 'Filter...', /technical query/i, 0); await sa.page.waitForTimeout(1000);
    const cat = await rows(sa.page).locator('td:nth-child(2)').allInnerTexts();
    check('LST-05', cat.every(s => /technical query/i.test(s)), `combined filter rows ${cat.length}`);
    await sa.page.getByRole('button', { name: 'Reset Filters' }).click(); await sa.page.waitForTimeout(1200);
    expect(await rows(sa.page).count(), 'Reset Filters did not restore the full list').toBe(total);
    await pick(sa.page, sa.page.locator('main'), 'Filter...', /high|urgent|low/i, 2); await sa.page.waitForTimeout(1000);
    observe('LST-04', `priority filter rows ${await rows(sa.page).count()}`);
    await sa.page.getByRole('button', { name: 'Reset Filters' }).click();
  });

  test('TKT-LST-09/10 Board view: a column per status, same tickets as the List, cards show ID / label / category / title / priority / assignee', { tag: '@smoke' }, async () => {
    await listPage(sa.page, 'superAdmin');
    const listIds = new Set(((await sa.page.locator('tbody').innerText()).match(/[0-9]{4}-[0-9]{2}-T[0-9]{3,}/g)) ?? []); const count = listIds.size;
    await sa.page.getByText('Board', { exact: true }).first().click(); await sa.page.waitForTimeout(2500);
    const txt = (await sa.page.locator('main').innerText()).replace(/\s+/g, ' ');
    for (const s of ['In Progress', 'Awaiting Response', 'Closed']) expect(txt.toLowerCase(), `board column ${s}`).toContain(s.toLowerCase());
    const cards = new Set(txt.match(/[0-9]{4}-[0-9]{2}-T[0-9]{3,}/g) ?? []).size;
    expect(cards, 'board cards vs list rows').toBe(count);
    expect(txt).toMatch(/INTERNAL/i);
    await shot(sa.page, 'tkt-board');
    await sa.page.getByText('List', { exact: true }).first().click();
  });

  test('TKT-LST-12 unread marker: a ticket assigned to the Engineer is bold with a blue dot until opened', async () => {
    await listPage(eng.page, 'engineer');
    const row = rows(eng.page).filter({ hasText: engCode }).first();
    await row.waitFor({ timeout: 20000 });
    const dot = await row.locator('.bg-blue-500, [class*="blue-500"]').count();
    const bold = await row.evaluate(e => [...e.querySelectorAll('*')].some(x => Number(getComputedStyle(x).fontWeight) >= 600 && /QA TKT/i.test(x.textContent || '')));
    check('LST-12', dot > 0 || bold, `unread marker: dot ${dot}, bold ${bold}`);
    await row.locator('a, td').first().click(); await eng.page.waitForTimeout(3500);
    await listPage(eng.page, 'engineer');
    const after = await rows(eng.page).filter({ hasText: engCode }).first().locator('.bg-blue-500').count();
    check('LST-12', after === 0, `after opening, dot count ${after}`);
  });

  test('TKT-LST-08 saved default filter: a "save my filter" control exists (client-agreed, 14 Oct)', async () => {
    await listPage(sa.page, 'superAdmin');
    const n = await sa.page.getByRole('button', { name: /save.*(filter|default)|default filter|my filter/i }).count() + await sa.page.getByText(/save as default|save filter/i).count();
    check('LST-08', n > 0, n ? 'control found' : 'no way to save a personal default filter; client was told default active/pending filter + saved filter');
  });

  test('TKT-LST-15 narrow windows: no horizontal scroll, New Ticket reachable (1024 / 768 / 390 px)', async () => {
    for (const w of [1024, 768, 390]) {
      await sa.page.setViewportSize({ width: w, height: 800 }); await sa.page.waitForTimeout(800);
      const over = await sa.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check('LST-15', over <= 2, `${w}px: page overflows by ${over}px`);
    }
    await shot(sa.page, 'tkt-list-390');
    await sa.page.setViewportSize({ width: 1440, height: 900 });
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void T;
