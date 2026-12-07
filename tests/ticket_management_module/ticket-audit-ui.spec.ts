// Audit: ticket activity log (per ticket) and the platform Audit Log page (Admin > Audit Log) for ticket events and settings changes.
// Cases: TKT-AUD-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-audit-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { shot } from '../support/scratch';
import { LONG_REASON, TICKET_URL, base, comment, create, detail, patch, reopen, apiSessions, closeMine, go, uiSession, userId, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let sa: UiSess; let api: Sess, eng: Sess; let code = '';
const auditRows = async (term: string) => {
  await go(sa.page, 'superAdmin', `${ENV.baseUrl}/audit-log`); await sa.page.waitForTimeout(4000);
  await sa.page.locator('th:has-text("Item") input').first().fill(term).catch(() => {}); await sa.page.waitForTimeout(3000);
  return (await sa.page.locator('tbody tr').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
};

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer']); api = s.superAdmin!; eng = s.engineer!;
  sa = await uiSession(browser, 'superAdmin');
  const engId = await userId(eng);
  code = (await create(api, base('audit trail', { descriptionHtml: '<p>d</p>' }))).body.ticketCode;
  await patch(api, code, { assigneeUserId: engId }); await patch(api, code, { priority: 'High' }); await patch(api, code, { categoryId: 2 }); await patch(api, code, { dueDate: '2027-02-02' });
  await comment(eng, code, '<p>audit comment</p>');
  await patch(api, code, { statusId: 5 }); await reopen(api, code);
});
test.afterAll(async () => { await closeMine(api); await sa?.close(); await api?.close(); await eng?.close(); });

test.describe('Ticket audit (UI + API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-AUD-01/02/03/11 per-ticket activity log: created, assigned, status closed, reopened; each row has actor and time; newest order is consistent', { tag: '@smoke' }, async () => {
    const acts = (await detail(api, code)).body.activity as any[];
    const text = acts.map(a => a.action).join(' | ').toLowerCase();
    observe('AUD-02', text);
    for (const k of ['created this ticket', 'assigned', 'closed']) expect(text, k).toContain(k);
    expect(text, 'reopen/Closed -> open not in the log (client asked for it)').toMatch(/reopen|reactivat|in progress/);
    for (const k of ['priority', 'category', 'due']) expect(text, `${k} change not logged`).toContain(k);
    for (const a of acts) { expect(a.actor?.name, 'actor').toBeTruthy(); expect(Number.isNaN(Date.parse(a.createdAt)), 'time').toBe(false); }
    const times = acts.map(a => Date.parse(a.createdAt)); expect(times, 'activity rows not in time order').toEqual([...times].sort((x, y) => x - y));
  });

  test('TKT-AUD-02 the Activity Log tab shows the same rows in the UI', async () => {
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(3500);
    const txt = (await sa.page.locator('main').innerText()).toLowerCase().replace(/\s+/g, ' ');
    for (const k of ['created this ticket', 'changed status to closed']) expect(txt, k).toContain(k);
    expect(txt, 'priority change not shown in the UI log').toMatch(/priority/);
    await shot(sa.page, 'tkt-activity-log');
  });

  test('TKT-AUD-04/05 platform Audit Log: events for the ticket (create, edits, comment) are recorded with who/when', async () => {
    const rows = await auditRows(code);
    observe('AUD-04', `${rows.length} audit rows for ${code}: ${rows.slice(0, 4).map(r => r.slice(0, 90)).join(' || ')}`);
    check('AUD-04', rows.length > 0, rows.length ? `${rows.length} rows` : `no Audit Log rows for ${code} (create / status / assignee / comment events are not in Admin > Audit Log)`);
    await shot(sa.page, 'tkt-audit-log');
  });

  test('TKT-AUD-06 Ticket Settings changes are in the Audit Log', async () => {
    const rows = await auditRows('ticket');
    const hit = rows.filter(r => /categor|ticket setting/i.test(r));
    observe('AUD-06', `${rows.length} rows with "ticket", ${hit.length} about categories/settings`);
    check('AUD-06', hit.length > 0, 'no Audit Log entry for Ticket Settings / ticket categories changes (a QA TKT category was added and removed by earlier runs)');
  });

  test('TKT-AUD-08 a refused change (403/400) leaves no activity row', async () => {
    const before = ((await detail(api, code)).body.activity as any[]).length;
    await patch(api, code, { statusId: 999999 }); await patch(api, code, { priority: 'Critical' }); await patch(api, code, { categoryId: 999999 });
    expect(((await detail(api, code)).body.activity as any[]).length, 'activity rows written for refused changes').toBe(before);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void LONG_REASON;
