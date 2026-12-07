// UI as a CLIENT (Client Admin): External only, no "Internal only", no internal tickets/notes, external labels, own ticket flow.
// Cases: TKT-INT-04/07/08/14, TKT-VIS-* (UI side) in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-client-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { shot } from '../support/scratch';
import { userId, TICKET_URL, base, comment, create, apiSessions, closeMine, createViaUi, dialog, go, listPage, openCreate, uiSession, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let cli: UiSess; let sa: Sess, eng: Sess, cApi: Sess;
let intCode = '', extCode = '', cliId = 0;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin']); sa = s.superAdmin!; eng = s.engineer!; cApi = s.clientAdmin!;
  cli = await uiSession(browser, 'clientAdmin'); cliId = await userId(cApi);
  intCode = (await create(sa, base('client ui internal secret', { isInternal: true }))).body.ticketCode;
  extCode = (await create(sa, base('client ui external', { isInternal: false, assigneeUserId: cliId }))).body.ticketCode;
  await comment(eng, extCode, '<p>NOTE-FOR-TPS-ONLY-qq</p>', { isInternalNote: true });
  await comment(eng, extCode, '<p>REPLY-FOR-CLIENT-qq</p>');
});
test.afterAll(async () => { await closeMine(sa); await cli?.close(); for (const s of [sa, eng, cApi]) await s?.close(); });

test.describe('Client view (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-INT-07 the client list shows no INTERNAL label and not the internal ticket', { tag: '@smoke' }, async () => {
    await listPage(cli.page, 'clientAdmin');
    const txt = (await cli.page.locator('main').innerText()).replace(/\s+/g, ' ');
    expect(await cli.page.locator("main [title^=\"Internal:\"]").count(), "INTERNAL label visible to client").toBe(0);
    expect(txt, 'internal ticket title visible to client').not.toContain('client ui internal secret');
    expect(txt).not.toContain(intCode);
    await shot(cli.page, 'tkt-client-list');
  });

  test('TKT-INT-04 Create pop-up for a client has no "Internal only" option', { tag: '@smoke' }, async () => {
    await openCreate(cli.page);
    const txt = (await dialog(cli.page).innerText()).replace(/\s+/g, ' ');
    expect(txt, 'Internal only offered to a client').not.toMatch(/internal only/i);
    await shot(cli.page, 'tkt-client-create');
    await dialog(cli.page).getByRole('button', { name: 'Cancel' }).click();
  });

  test('TKT-INT-05 a ticket created by the client in the UI is EXTERNAL', { tag: '@smoke' }, async () => {
    const r = await createViaUi(cli.page, `QA TKT client ui ${Date.now() % 100000}`, { internal: undefined });
    expect(r.status).toBe(200);
    const d = (await cApi.api.get(`/api/tickets/${r.code}`)).body;
    expect(d.isInternal, 'client ticket is Internal').toBe(false);
    await cli.page.waitForTimeout(1500);
    expect((await cli.page.locator('main').innerText()), 'External label missing').toMatch(/EXTERNAL/i);
  });

  test('TKT-INT-08 opening an Internal ticket by URL shows not found and none of its text', async () => {
    await go(cli.page, 'clientAdmin', TICKET_URL(intCode)); await cli.page.waitForTimeout(4000);
    const txt = (await cli.page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(txt, 'internal ticket title leaked').not.toContain('client ui internal secret');
    expect(txt, 'no not-found state').toMatch(/not found|doesn.t exist|no ticket|could not be found|unavailable/i);
  });

  test('TKT-INT-14 External ticket: client sees the reply, never the internal note, and no internal-note control', async () => {
    await go(cli.page, 'clientAdmin', TICKET_URL(extCode)); await cli.page.waitForTimeout(4000);
    const txt = (await cli.page.locator('main').innerText()).replace(/\s+/g, ' ');
    expect(txt.toLowerCase()).toContain('reply-for-client-qq');
    expect(txt.toLowerCase(), 'internal note visible to client').not.toContain('note-for-tps-only-qq');
    expect(txt).toMatch(/EXTERNAL/i);
    observe('INT-14', `composer text: ${txt.slice(-160)}`);
    expect(await cli.page.getByRole('checkbox', { name: /internal/i }).count(), 'client sees an internal-note control').toBe(0);
    await shot(cli.page, 'tkt-client-external');
  });

  test('TKT-NAV-04 client Dashboard shows My Tickets; no Ticket Settings entry', async () => {
    await go(cli.page, 'clientAdmin', 'https://dev.liveaccess.ai/dashboard'); await cli.page.waitForTimeout(3500);
    check('NAV-04', /my tickets/i.test(await cli.page.locator('body').innerText()), 'My Tickets panel');
    expect(await cli.page.getByRole('button', { name: 'Ticket Settings', exact: true }).count()).toBe(0);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
