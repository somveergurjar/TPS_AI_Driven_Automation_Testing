// Status workflow (close, reopen, automatic Awaiting Response), assignment, field edits, activity log (API).
// Cases: TKT-STA-*, TKT-ASG-*, TKT-DET-*, TKT-AUD-02/03/11 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-workflow-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { rec } from '../support/scratch';
import { PNUM, base, create, detail, comment, patch, reopen, userId, closeMine, apiSessions, bad, expect, finish, T, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, eng: Sess, cli: Sess;
let engId = 0, cliId = 0;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin']);
  sa = s.superAdmin!; eng = s.engineer!; cli = s.clientAdmin!;
  engId = await userId(eng); cliId = await userId(cli);
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, eng, cli]) await s?.close(); });

test.describe('Status, assignment and edits (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-STA-02/04/07/09/11 close, automatic status cannot be set by hand, unknown status refused, activity rows with actor + time', { tag: '@smoke' }, async () => {
    const code = (await create(sa, base('status flow'))).body.ticketCode;
    expect((await patch(sa, code, { statusId: 5 })).status).toBeLessThan(300);
    expect((await detail(sa, code)).body.statusIsClosed).toBe(true);
    expect(bad((await patch(sa, code, { statusId: 3 })).status), 'automatic Awaiting Response settable by hand').toBe(true);
    expect(bad((await patch(sa, code, { statusId: 999999 })).status)).toBe(true);
    const acts = (await detail(sa, code)).body.activity;
    expect(acts.map((a: any) => a.action).join(' ').toLowerCase()).toContain('clos');
    for (const a of acts) { expect(a.actor?.name).toBeTruthy(); expect(a.createdAt).toBeTruthy(); }
    expect(bad((await patch(cli, code, { statusId: 5 })).status), 'client changed status of an internal ticket').toBe(true);
  });

  test('TKT-STA-03/05/12 reopen needs a reason; works; logged; not allowed on an open ticket; client cannot reopen an internal ticket', async () => {
    const code = (await create(sa, base('reopen flow'))).body.ticketCode;
    await patch(sa, code, { statusId: 5 });
    const noReason = await sa.api.write('POST', `/api/tickets/${code}/reopen`, {}, 'QA TKT reopen without reason');
    expect(noReason.status, 'reopen without a reason must be refused').toBe(400);
    expect(bad((await reopen(cli, code)).status), 'client reopened an internal ticket').toBe(true);
    const r = await reopen(sa, code);
    rec('STA-03', 'OBSERVE', `reopen -> ${r.status} using body key "${r.key}" ${r.text.slice(0, 100)}`);
    expect(r.status, 'reopen with a reason ' + r.text.slice(0, 120)).toBeLessThan(300);
    const d = (await detail(sa, code)).body;
    expect(d.statusIsClosed, 'still closed after reopen').toBe(false);
    expect(d.activity.map((a: any) => a.action).join(' ').toLowerCase(), 'reopen not in activity log').toMatch(/reopen|re-open|reactivat|in progress/);
    expect(d.comments.length, 'reason is posted to the discussion (UI says so)').toBeGreaterThan(0);
    expect(bad((await reopen(sa, code)).status), 'reopen of an open ticket accepted').toBe(true);
    for (let i = 0; i < 3; i++) { await patch(sa, code, { statusId: 5 }); await reopen(sa, code); }
    expect((await detail(sa, code)).body.activity.length, 'close/reopen x3 must add 6+ rows').toBeGreaterThanOrEqual(8);
  });

  test('TKT-STA-06/08 Awaiting Response is automatic when assigned to someone else and clears when they reply; shows in their waiting list', { tag: '@smoke' }, async () => {
    const code = (await create(sa, base('awaiting', { assigneeUserId: engId }))).body.ticketCode;
    let d = (await detail(sa, code)).body;
    expect(d.isAwaitingResponse).toBe(true); expect(d.status).toBe('Awaiting Response');
    expect(((await eng.api.get('/api/tickets/my/waiting')).body as any[]).map(t => t.ticketCode)).toContain(code);
    expect(((await eng.api.get('/api/tickets/my/assigned')).body as any[]).map(t => t.ticketCode)).toContain(code);
    expect((await comment(eng, code, '<p>Reply from the assignee</p>')).status).toBe(200);
    d = (await detail(sa, code)).body;
    expect(d.isAwaitingResponse, 'Awaiting Response should clear when the assignee replies').toBe(false);
    expect(d.status).toBe('In Progress');
    // settings text: set again "while the assignee owes a reply: raised, reassigned, or someone else comments"
    expect((await comment(sa, code, '<p>another question</p>')).status).toBe(200);
    expect((await detail(sa, code)).body.isAwaitingResponse, 'someone else commented: must wait on assignee again').toBe(true);
  });

  test('TKT-ASG-01/02/03/04 reassign: member ok + logged; unknown refused; non-permitted client refused; internal ticket not to a client', async () => {
    const code = (await create(sa, base('assign'))).body.ticketCode;
    expect((await patch(sa, code, { assigneeUserId: engId })).status).toBeLessThan(300);
    expect((await detail(sa, code)).body.assignee.id).toBe(engId);
    expect((await detail(sa, code)).body.activity.map((a: any) => a.action).join()).toMatch(/assigned/i);
    expect(bad((await patch(sa, code, { assigneeUserId: 99999999 })).status)).toBe(true);
    expect(bad((await patch(cli, code, { assigneeUserId: cliId })).status)).toBe(true);
    expect(bad((await patch(sa, code, { assigneeUserId: cliId })).status), 'internal ticket assigned to a client').toBe(true);
    expect((await detail(sa, code)).body.assignee.id).toBe(engId);
    const same = await patch(sa, code, { assigneeUserId: engId });
    rec('ASG-05', 'OBSERVE', `reassign to same user -> ${same.status}`);
  });

  test('TKT-DET-02/03/04/09 field edits: valid saved and logged, invalid refused and unchanged, title editable', async () => {
    const code = (await create(sa, base('patch'))).body.ticketCode;
    for (const f of [{ title: T('patch renamed') }, { priority: 'High' }, { categoryId: 2 }, { dueDate: '2027-01-02' }]) expect((await patch(sa, code, f)).status).toBeLessThan(300);
    let d = (await detail(sa, code)).body;
    expect(d.title, 'title edit returned 204 but nothing changed').toBe(T('patch renamed'));
    expect(d.priority).toBe('High'); expect(d.categoryId).toBe(2); expect(d.dueDate).toContain('2027-01-02');
    expect(bad((await patch(sa, code, { title: '' })).status), 'empty title accepted').toBe(true);
    expect(bad((await patch(sa, code, { categoryId: 999999 })).status)).toBe(true);
    expect(bad((await patch(sa, code, { priority: 'Critical' })).status)).toBe(true);
    await patch(sa, code, { ticketCode: `${PNUM}-T7777` });
    expect((await detail(sa, code)).body.ticketCode).toBe(code);
    expect((await patch(sa, code, { dueDate: null })).status).toBeLessThan(300);
    expect((await detail(sa, code)).body.dueDate, 'due date not cleared').toBeNull();
    expect(bad((await patch(sa, `${PNUM}-T9998`, { title: 'x' })).status)).toBe(true);
    d = (await detail(sa, code)).body;
    expect(d.activity.length, 'each field change needs an activity row').toBeGreaterThanOrEqual(5);
  });

  test('TKT-DET-05/06 description edit: table kept, script stripped', async () => {
    const code = (await create(sa, base('desc'))).body.ticketCode;
    const r = await sa.api.write('PUT', `/api/tickets/${code}/description`, { descriptionHtml: '<table><tr><td>a</td><td>b</td></tr></table><script>1</script><img src=x onerror=alert(1)>' }, 'QA TKT description');
    expect(r.status).toBeLessThan(300);
    const d = (await detail(sa, code)).body.description;
    expect(d).toContain('<table');
    expect(d, '<script> stored').not.toMatch(/<script/i);
    expect(d, 'onerror stored').not.toMatch(/onerror/i);
  });

  test('TKT-DET-08 who can edit: client cannot edit an internal ticket; non-assigned TPS user can (R12)', async () => {
    const code = (await create(sa, base('perm'))).body.ticketCode;
    expect(bad((await patch(cli, code, { priority: 'Low' })).status), 'client edited internal ticket').toBe(true);
    const e = await patch(eng, code, { priority: 'Low' });
    rec('DET-08', 'OBSERVE', `non-assignee TPS engineer PATCH -> ${e.status}`);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
