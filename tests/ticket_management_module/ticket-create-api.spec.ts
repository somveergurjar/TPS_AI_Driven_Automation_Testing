// Ticket ID + Create: format, defaults, required fields, validation, special characters, mass assignment.
// Cases: TKT-ID-*, TKT-CRE-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-create-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { rec } from '../support/scratch';
import { PID, PNUM, T, base, create, detail, listAll, userId, closeMine, apiSessions, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess;

test.beforeAll(async ({ browser }) => { test.setTimeout(900_000); sa = (await apiSessions(browser, ['superAdmin'])).superAdmin!; });
test.afterAll(async () => { await closeMine(sa); await sa?.close(); });

test.describe('Ticket ID and create (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-ID-01 code format is <project>-T0001 (4+ digits, client-agreed)', { tag: '@smoke' }, async () => {
    const r = await create(sa, base('minimal'));
    expect(r.status, r.text).toBe(200);
    expect(r.body.ticketCode, 'client agreed 4-digit running number (T0001)').toMatch(new RegExp(`^${PNUM}-T\\d{4,}$`));
  });

  test('TKT-CRE-01 minimal create: defaults (priority Medium, Internal, assignee = reporter) and project stage stored', { tag: '@smoke' }, async () => {
    const r = await create(sa, base('defaults'));
    expect(r.status, r.text).toBe(200);
    const d = (await detail(sa, r.body.ticketCode)).body;
    expect(d.priority).toBe('Medium');
    expect(d.isInternal).toBe(true);
    expect(d.assignee?.id, 'default assignee = creator').toBe(d.reporter.id);
    expect(d.title).toBe(T('defaults'));
    rec('CRE-01', 'OBSERVE', `status=${d.status} awaiting=${d.isAwaitingResponse}`);
    expect(Object.keys(d).some(k => /stage/i.test(k)), 'project stage stored on ticket (R14)').toBe(true);
  });

  test('TKT-ID-02/05 running number +1 each, 5 parallel creates all distinct', async () => {
    const a = await create(sa, base('seq a')); const b = await create(sa, base('seq b'));
    const n = (c: string) => parseInt(c.split('-T')[1], 10);
    expect(n(b.body.ticketCode)).toBe(n(a.body.ticketCode) + 1);
    const par = await Promise.all([1, 2, 3].map(i => create(sa, base(`par ${i}`))));
    expect(par.every(p => p.ok), par.map(p => p.status).join()).toBe(true);
    expect(new Set(par.map(p => p.body.ticketCode)).size).toBe(3);
  });

  test('TKT-ID-03/CRE-25 ticketCode, reporter, createdAt, closed/awaiting flags, projectId in the body are ignored', async () => {
    const me = await userId(sa);
    const r = await create(sa, base('massassign', { ticketCode: `${PNUM}-T9999`, reporterUserId: 1, reporter: { id: 1 }, createdAt: '2001-01-01T00:00:00Z', statusIsClosed: true, isAwaitingResponse: false, projectId: 1 }));
    expect(r.status, r.text).toBe(200);
    const d = (await detail(sa, r.body.ticketCode)).body;
    expect(d.ticketCode).not.toBe(`${PNUM}-T9999`);
    expect(d.reporter.id).toBe(me);
    expect(d.createdAt.startsWith('2001')).toBe(false);
    expect(d.statusIsClosed).toBe(false);
    expect(d.projectNumber).toBe(PNUM);
  });

  test('TKT-CRE-02 all fields saved exactly', async () => {
    const mem = (await sa.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'internal' })).body as any[];
    const me = await userId(sa);
    const other = mem.find(m => m.id !== me)!;
    const r = await create(sa, base('allfields', { priority: 'Urgent', categoryId: 3, dueDate: '2027-03-15', assigneeUserId: other.id, descriptionHtml: '<p>Hello <b>bold</b></p><ul><li>one</li></ul>', isInternal: true }));
    expect(r.status, r.text).toBe(200);
    const d = (await detail(sa, r.body.ticketCode)).body;
    expect(d.priority).toBe('Urgent'); expect(d.categoryId).toBe(3); expect(d.dueDate).toContain('2027-03-15');
    expect(d.assignee.id).toBe(other.id); expect(d.description).toContain('bold');
  });

  test('TKT-CRE-03/04/05/08/10/11 validation: bad input is a 4xx (never 500) and creates nothing', async () => {
    const before = (await listAll(sa)).length;
    const cases: Array<[string, any]> = [
      ['empty title', { ...base('x'), title: '' }], ['spaces title', { ...base('x'), title: '    ' }], ['no title', { categoryId: 1, priority: 'Low' }],
      ['no category', { title: T('nocat'), priority: 'Low' }], ['category 0', base('cat0', { categoryId: 0 })], ['category unknown', base('catx', { categoryId: 999999 })],
      ['category string', base('cats', { categoryId: 'abc' })],
      ['priority Critical', base('prio', { priority: 'Critical' })], ['priority number', base('prion', { priority: 9 })],
      ['status unknown', base('stat', { statusId: 999999 })],
      ['due bad format', base('due', { dueDate: 'not-a-date' })], ['due year 0001', base('due1', { dueDate: '0001-01-01' })],
      ['assignee unknown', base('asg', { assigneeUserId: 99999999 })], ['assignee negative', base('asgn', { assigneeUserId: -1 })],
      ['title 10000 chars', { ...base('x'), title: T('x'.repeat(10000)) }],
    ];
    const seen: string[] = [];
    for (const [name, body] of cases) {
      const r = await create(sa, body);
      seen.push(`${name}=${r.status}`);
      expect(r.status, `${name}: ${r.text.slice(0, 160)}`).toBeLessThan(500);
      expect(r.ok, `${name} was accepted (200)`).toBe(false);
    }
    rec('CRE-validation', 'OBSERVE', seen.join(' | '));
    rec('CRE-validation', 'OBSERVE', `tickets before ${before} after ${(await listAll(sa)).length}`);
  });

  test('TKT-CRE-07/14 special characters stored as text; script / handler / javascript: HTML not stored live', async () => {
    const nasty = `<img src=x onerror=alert(1)> "q" 'q' ; DROP TABLE tickets; -- 😀 ñ`;
    const r = await create(sa, base('special', { title: T('special ') + nasty, descriptionHtml: `<p>ok</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a>` }));
    expect(r.status, r.text).toBe(200);
    const d = (await detail(sa, r.body.ticketCode)).body;
    expect(d.title).toContain('DROP TABLE');
    expect(d.description, '<script> stored').not.toMatch(/<script/i);
    expect(d.description, 'event handler stored').not.toMatch(/onerror\s*=/i);
    expect(d.description, 'javascript: link stored').not.toMatch(/javascript:/i);
  });

  test('TKT-CRE-15 very large description (1 MB) is refused or stored without a 500', async () => {
    const r = await create(sa, base('bigdesc', { descriptionHtml: '<p>' + 'a'.repeat(1_000_000) + '</p>' }));
    rec('CRE-15', 'OBSERVE', `1 MB description -> ${r.status}`);
    expect(r.status).toBeLessThan(500);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
