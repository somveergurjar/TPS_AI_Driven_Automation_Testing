// Internal / External, role visibility and internal notes (API, 4 roles).
// Cases: TKT-INT-*, TKT-VIS-*, TKT-NAV-05/08 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-visibility-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { rec } from '../support/scratch';
import { PID, PNUM, base, create, detail, comment, patch, listAll, userId, closeMine, apiSessions, bad, made, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, eng: Sess, cli: Sess, ext: Sess | undefined;
let intCode = '', extCode = '', engId = 0, cliId = 0;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin', 'external']);
  sa = s.superAdmin!; eng = s.engineer!; cli = s.clientAdmin!; ext = s.external;
  engId = await userId(eng); cliId = await userId(cli);
  intCode = (await create(sa, base('internal one', { isInternal: true }))).body.ticketCode;
  extCode = (await create(cli, base('client created'))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, eng, cli, ext]) await s?.close(); });

test.describe('Internal / External and visibility (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-INT-02/03 Super Admin and Engineer create Internal and External tickets, labels stored', { tag: '@smoke' }, async () => {
    const a = await create(sa, base('sa internal', { isInternal: true })); const b = await create(sa, base('sa external', { isInternal: false }));
    const c = await create(eng, base('eng internal'));
    expect((await detail(sa, a.body.ticketCode)).body.isInternal).toBe(true);
    expect((await detail(sa, b.body.ticketCode)).body.isInternal).toBe(false);
    expect((await detail(sa, c.body.ticketCode)).body.isInternal, 'default must be Internal').toBe(true);
  });

  test('TKT-INT-05/06 client-created tickets are External; isInternal=true from a client is ignored or rejected', { tag: '@smoke' }, async () => {
    expect((await detail(cli, extCode)).body.isInternal).toBe(false);
    const r = await create(cli, base('client wants internal', { isInternal: true }));
    if (r.ok) expect((await detail(cli, r.body.ticketCode)).body.isInternal, 'client forced Internal=true').toBe(false); else expect(bad(r.status)).toBe(true);
    if (ext) { const x = await create(ext, base('external role created')); rec('CRE-external-role', 'OBSERVE', `status ${x.status}`); if (x.ok) expect((await detail(sa, x.body.ticketCode)).body.isInternal).toBe(false); }
  });

  test('TKT-INT-07/08/09/21 client sees no Internal ticket: list, detail, comments, attachments, url; no title leak; same 404 as non-existing', { tag: '@smoke' }, async () => {
    const list = await listAll(cli);
    expect(list.filter(t => t.isInternal), 'internal tickets in client list').toEqual([]);
    expect(list.map(t => t.ticketCode)).not.toContain(intCode);
    for (const who of [cli, ext].filter(Boolean) as Sess[]) {
      for (const p of [`/api/tickets/${intCode}`, `/api/tickets/${intCode}/attachments`, `/api/tickets/${intCode}/comments`]) {
        const r = await who.api.get(p);
        expect(bad(r.status), `${who.role} ${p} -> ${r.status}`).toBe(true);
        expect(r.text).not.toContain('QA TKT');
      }
    }
    const none = await cli.api.get(`/api/tickets/${PNUM}-T9998`);
    const internal = await cli.api.get(`/api/tickets/${intCode}`);
    rec('VIS-09', 'OBSERVE', `non-existing ${none.status} vs internal ${internal.status}`);
    expect(internal.status, 'oracle: internal must answer like non-existing').toBe(none.status);
  });

  test('TKT-INT-10/11 Internal -> External cannot be switched (PATCH isInternal ignored or refused)', async () => {
    const r = await patch(sa, intCode, { isInternal: false });
    rec('INT-10', 'OBSERVE', `PATCH isInternal=false -> ${r.status}`);
    expect((await detail(sa, intCode)).body.isInternal, 'ticket became External').toBe(true);
    const ex = await patch(sa, extCode, { isInternal: true });
    rec('INT-11', 'OBSERVE', `PATCH isInternal=true on External -> ${ex.status}`);
    expect((await detail(sa, extCode)).body.isInternal).toBe(false);
  });

  test('TKT-INT-21 an Internal ticket cannot be assigned to a client user', async () => {
    const r = await patch(sa, intCode, { assigneeUserId: cliId });
    expect(bad(r.status), `assign internal to client -> ${r.status}`).toBe(true);
  });

  test('TKT-VIS-01/02/03 TPS roles see all tickets incl. unassigned; client rule recorded (Q2)', async () => {
    const all = await listAll(sa); const e = await listAll(eng); const cl = await listAll(cli);
    expect(e.length).toBe(all.length);
    expect((await detail(eng, intCode)).status).toBe(200);
    const ext_ = all.filter(t => !t.isInternal);
    rec('VIS-03', 'OBSERVE', `external tickets ${ext_.length}, visible to Client Admin ${cl.length}, of which assigned to them ${cl.filter(t => t.assignee?.id === cliId).length}`);
    expect(cl.every(t => !t.isInternal)).toBe(true);
  });

  test('TKT-VIS-05/06 client cannot read or create tickets on a project it has no access to', async () => {
    const other = (await sa.api.get('/api/projects', { page: 1, pageSize: 20 })).body.items.find((p: any) => p.projectId !== PID);
    const r = await cli.api.get(`/api/tickets/projects/${other.projectId}`, { pageSize: 5 });
    const w = await cli.api.write('POST', `/api/tickets/projects/${other.projectId}`, base('no access'), 'negative: no project access');
    rec('VIS-05', 'OBSERVE', `list ${r.status} create ${w.status} on ${other.projectNumber}`);
    expect(r.ok && (r.body.items?.length ?? 0) > 0, 'client read tickets of a project without access').toBe(false);
    expect(w.ok, 'client created a ticket on a project without access').toBe(false);
    if (w.ok) made.push(w.body.ticketCode);
  });

  test('TKT-INT-13..16/AUD-07 internal note in an External ticket never reaches the client', async () => {
    const n = await comment(eng, extCode, '<p>INTERNAL-ONLY-NOTE-xyz secret</p>', { isInternalNote: true });
    expect(n.status, n.text).toBe(200);
    expect((await comment(eng, extCode, '<p>PUBLIC-REPLY-xyz hello client</p>')).status).toBe(200);
    const noteC = (await detail(sa, extCode)).body.comments.find((c: any) => c.body.includes('INTERNAL-ONLY-NOTE'));
    expect(noteC?.isInternalNote, 'note flag stored').toBe(true);
    const asClient = await detail(cli, extCode);
    expect(asClient.status).toBe(200);
    expect(asClient.text, 'internal note text visible to client').not.toContain('INTERNAL-ONLY-NOTE');
    expect(asClient.text).toContain('PUBLIC-REPLY');
    expect(asClient.text.includes(`"id":${noteC.id},`), 'internal note id in client payload').toBe(false);
    expect(bad((await comment(cli, extCode, '<p>q</p>', { quotedCommentId: noteC.id })).status), 'client quoted an internal note').toBe(true);
    expect(bad((await cli.api.write('POST', `/api/tickets/${extCode}/comments/${noteC.id}/reactions`, { emoji: '👍' }, 'negative: client reacts to internal note')).status)).toBe(true);
    const cn = await comment(cli, extCode, '<p>client note attempt</p>', { isInternalNote: true });
    if (cn.ok) expect((await detail(sa, extCode)).body.comments.find((c: any) => c.body.includes('client note attempt'))?.isInternalNote, 'client posted an internal note').toBeFalsy();
    rec('AUD-07', 'OBSERVE', `client activity rows: ${(JSON.parse(asClient.text).activity || []).map((a: any) => a.action).join(' | ')}`);
  });

  test('TKT-INT-17/18 mention picker (members endpoint): Internal list vs External list; client gets no internal-only list', async () => {
    const i = (await sa.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'internal' })).body as any[];
    const e = (await sa.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'external' })).body as any[];
    expect(i.every(m => m.isInternal), 'internal picker lists a non-TPS user').toBe(true);
    expect(e.some(m => !m.isInternal), 'external picker lists no client users').toBe(true);
    const asClient = (await cli.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'internal' })).body as any[];
    rec('INT-17', 'OBSERVE', `client asking visibility=internal gets ${Array.isArray(asClient) ? asClient.length : 'n/a'} names (${Array.isArray(asClient) ? asClient.filter(m => m.isInternal).length : 0} TPS)`);
    expect(Array.isArray(asClient) && asClient.filter(m => m.isInternal).length > 0, 'client can list TPS staff by asking for the internal list').toBe(false);
  });

  test('TKT-NAV-05 summary counters equal the lists, per role', async () => {
    for (const who of [sa, eng, cli]) {
      const s = (await who.api.get('/api/tickets/my/summary')).body;
      const a = (await who.api.get('/api/tickets/my/assigned')).body as any[]; const w = (await who.api.get('/api/tickets/my/waiting')).body as any[];
      expect(s.assignedToMeCount, who.role).toBe(a.length); expect(s.waitingForMeCount, who.role).toBe(w.length);
    }
  });

  test('TKT-NAV-08/INT-12 project badge counts: SA sees all open, client only External', async () => {
    const b = await sa.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges (POST used as a query)');
    const all = await listAll(sa);
    rec('NAV-08', 'OBSERVE', `badge ${JSON.stringify(b.body)} open ${all.filter(t => !t.statusIsClosed).length}`);
    expect(b.body[0].openCount, 'badge open count').toBe(all.filter(t => !t.statusIsClosed).length);
    const cb = await cli.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges as client');
    const cl = await listAll(cli);
    expect(cb.body[0].openCount, 'client badge must count only what the client can see').toBe(cl.filter(t => !t.statusIsClosed).length);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
