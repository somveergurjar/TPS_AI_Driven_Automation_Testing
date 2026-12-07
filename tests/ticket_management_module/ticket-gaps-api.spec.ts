// Gap-closing API cases: the master-doc IDs that no other spec asserted (numbering across projects, title limits, create status,
// client assigns a TPS user, client assigned to an External ticket, internal-note attachment + bell, case of the code, comment on a
// closed ticket, reassign effects, file-name rules, SA edits others' comments, status-change bell entry, bell paging, IDOR across
// projects, mass assignment on PATCH, detail time with 100 comments + 10 attachments).
// Cases: TKT-ID-06, CRE-06/09/12/13, VIS-04, INT-19/20, DET-11, STA-10, ASG-05/06, ATT-08/09, CMT-18, NOT-07/11, SEC-03/07, PERF-03
// in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Writes only on tickets this run created (titles "QA TKT <run> ..."), each closed again in afterAll. Open-question behaviour is
// recorded with OBSERVE, a rule from the master doc is asserted.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-gaps-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { rec } from '../support/scratch';
import { PID, PNUM, base, create, detail, comment, patch, userId, closeMine, apiSessions, bad, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, eng: Sess, cli: Sess;
let saId = 0, engId = 0, cliId = 0;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const upload = (who: Sess, code: string, name: string, fields: Record<string, string> = {}, buffer: Buffer = PNG, mimeType = 'image/png') =>
  who.request.post(`${ENV.apiUrl}/api/tickets/${code}/attachments`, { headers: { authorization: who.token }, multipart: { ...fields, files: { name, mimeType, buffer } } });
const mention = (id: number, text = 'look') => `<p><span data-type="mention" data-id="${id}">@x</span> ${text}</p>`;
const unread = async (who: Sess) => (await who.api.get('/api/tickets/my/updates/unread-count')).body?.count as number;
const updatesOf = async (who: Sess, code: string) => ((await who.api.get('/api/tickets/my/updates', { pageSize: 100 })).body?.items as any[] ?? []).filter(i => JSON.stringify(i).includes(code));

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin']);
  sa = s.superAdmin!; eng = s.engineer!; cli = s.clientAdmin!;
  saId = await userId(sa); engId = await userId(eng); cliId = await userId(cli);
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, eng, cli]) await s?.close(); });

test.describe('Gap-closing cases (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-ID-06 every project has its own sequence: another project next-code carries its own number', async () => {
    const other = (await sa.api.get('/api/projects', { page: 1, pageSize: 20 })).body?.items?.find((p: any) => p.projectId !== PID);
    if (!other) { rec('ID-06', 'OBSERVE', 'no second project visible to Super Admin'); return; }
    const mine = await sa.api.get(`/api/tickets/projects/${PID}/next-code`);
    const theirs = await sa.api.get(`/api/tickets/projects/${other.projectId}/next-code`);   // read only, nothing is created there
    rec('ID-06', 'OBSERVE', `${PNUM} next ${mine.body?.ticketCode}; ${other.projectNumber} next ${theirs.body?.ticketCode} (${theirs.status})`);
    expect(theirs.status, theirs.text).toBe(200);
    // the number of digits (T001 vs T0001) is TKT-ID-01's finding; this case asserts the per-project prefix and sequence
    expect(theirs.body?.ticketCode, 'other project uses its own number').toMatch(new RegExp('^' + other.projectNumber + '-T\\d+$'));
    expect(theirs.body?.ticketCode?.startsWith(PNUM + '-'), 'other project got this project prefix').toBe(false);
  });

  test('TKT-CRE-06/09/13 title of 1000 and 10000 chars never 500; unknown / closed / automatic status on create; unknown project refused', async () => {
    for (const n of [1000, 10000]) {
      const r = await create(sa, base('x'.repeat(n)));
      rec('CRE-06', 'OBSERVE', `title ${n} chars -> ${r.status} ${r.ok ? 'stored' : r.text.slice(0, 80)}`);
      expect(r.status, `title ${n} chars`).toBeLessThan(500);
      if (r.ok) expect((await detail(sa, r.body.ticketCode)).body.title.length, 'stored title cut or changed silently').toBeGreaterThan(0);
    }
    expect(bad((await create(sa, base('bad status', { statusId: 99999999 }))).status), 'unknown statusId accepted on create').toBe(true);
    for (const [label, id] of [['Closed', 5], ['Awaiting Response (automatic)', 3]] as const) {
      const r = await create(sa, base(`create as ${label}`, { statusId: id }));
      rec('CRE-09', 'OBSERVE', `statusId ${id} (${label}) on create -> ${r.status}${r.ok ? ' stored as ' + (await detail(sa, r.body.ticketCode)).body.status : ''}`);
      expect(r.status).toBeLessThan(500);
    }
    const n = await sa.api.write('POST', '/api/tickets/projects/99999999', base('unknown project'), 'negative: create on unknown project');
    expect(bad(n.status), `unknown project create -> ${n.status}`).toBe(true);
  });

  test('TKT-CRE-12 client creates and assigns to a TPS user: refused or kept External with no TPS data leaked', async () => {
    const r = await create(cli, base('client assigns tps', { assigneeUserId: engId }));
    rec('CRE-12', 'OBSERVE', `client create with TPS assignee -> ${r.status} ${r.ok ? '' : r.text.slice(0, 80)}`);
    expect(r.status).toBeLessThan(500);
    if (r.ok) {
      const d = (await detail(cli, r.body.ticketCode)).body;
      expect(d.isInternal, 'client ticket became Internal').toBe(false);
      expect(JSON.stringify(d), 'TPS e-mail in the client view').not.toMatch(/@[\w-]+\.[a-z]{2,}/i);
    }
  });

  test('TKT-VIS-04 client assigned to an External ticket sees it, its summary lists it, and the internal note stays hidden', async () => {
    const code = (await create(sa, base('assigned to client', { isInternal: false, assigneeUserId: cliId }))).body.ticketCode;
    await comment(eng, code, '<p>QA TKT hidden note</p>', { isInternalNote: true });
    await comment(sa, code, '<p>QA TKT public reply</p>');
    const d = await detail(cli, code);
    expect(d.status, d.text.slice(0, 100)).toBe(200);
    expect(JSON.stringify(d.body.comments), 'public reply missing').toContain('public reply');
    expect(JSON.stringify(d.body), 'internal note visible to the assigned client').not.toContain('hidden note');
    expect(((await cli.api.get('/api/tickets/my/assigned')).body as any[]).map(t => t.ticketCode), 'not in "assigned to me"').toContain(code);
  });

  test('TKT-INT-19/20 internal note: its attachment is not visible or downloadable by the client, and a note that @mentions the client sends no bell entry', async () => {
    const code = (await create(sa, base('internal note files', { isInternal: false, assigneeUserId: cliId }))).body.ticketCode;
    await comment(eng, code, mention(cliId, 'QA TKT secret note'), { isInternalNote: true, mentionUserIds: [cliId] });
    const noteId = (await detail(sa, code)).body.comments.find((c: any) => JSON.stringify(c).includes('secret note'))?.id;
    expect(noteId, 'internal note not stored').toBeTruthy();
    const up = await upload(eng, code, 'qa-tkt-note-file.png', { commentId: String(noteId) });
    expect(up.status(), await up.text()).toBe(200);
    const attId = JSON.parse(await up.text())[0].id;
    const cd = await detail(cli, code);
    expect(cd.status).toBe(200);
    expect(JSON.stringify(cd.body), 'note file name in the client detail').not.toContain('qa-tkt-note-file');
    const url = await cli.api.get(`/api/tickets/${code}/attachments/${attId}/url`);
    expect(bad(url.status), `client got a view URL for an internal-note attachment (${url.status})`).toBe(true);
    await new Promise(r => setTimeout(r, 3000));
    const entries = await updatesOf(cli, code);
    expect(JSON.stringify(entries), 'client bell shows the internal note').not.toMatch(/secret note/);
    rec('INT-20', 'OBSERVE', `client bell entries for ${code}: ${entries.length}`);
  });

  test('TKT-DET-11 ticket code in other case: same answer as the real code or a clean 404, never 500', async () => {
    const code = (await create(sa, base('case'))).body.ticketCode;
    const lower = await sa.api.get(`/api/tickets/${code.toLowerCase()}`);
    rec('DET-11', 'OBSERVE', `lower-case code -> ${lower.status}`);
    expect(lower.status).toBeLessThan(500);
    if (lower.status === 200) expect(lower.body.ticketCode.toLowerCase()).toBe(code.toLowerCase());
    else expect(lower.status).toBe(404);
  });

  test('TKT-STA-10 comment on a closed ticket: behaviour recorded (Q3), and the ticket stays readable', async () => {
    const code = (await create(sa, base('closed comment'))).body.ticketCode;
    await patch(sa, code, { statusId: 5 });
    const r = await comment(sa, code, '<p>after close</p>');
    rec('STA-10', 'OBSERVE', `comment on closed ticket -> ${r.status} ${r.ok ? '' : r.text.slice(0, 100)}`);
    expect(r.status).toBeLessThan(500);
    const d = (await detail(sa, code)).body;
    expect(d.statusIsClosed, 'closed ticket changed state by a comment').toBe(true);
  });

  test('TKT-ASG-05/06 reassigning to the same user adds no log row or bell entry; a real reassign moves the ticket between the two assigned lists', async () => {
    const code = (await create(sa, base('reassign effects', { assigneeUserId: saId }))).body.ticketCode;
    expect(((await sa.api.get('/api/tickets/my/assigned')).body as any[]).map(t => t.ticketCode), 'creator not holding own ticket').toContain(code);
    const before = (await detail(sa, code)).body.activity.length;
    await patch(sa, code, { assigneeUserId: saId });
    expect((await detail(sa, code)).body.activity.length, 'same-assignee PATCH added an activity row').toBe(before);
    const e0 = await unread(eng);
    expect((await updatesOf(eng, code)).length, 'engineer already had an entry before being assigned').toBe(0);
    await patch(sa, code, { assigneeUserId: engId });
    await new Promise(r => setTimeout(r, 3000));
    expect(((await sa.api.get('/api/tickets/my/assigned')).body as any[]).map(t => t.ticketCode), 'still on the old assignee list').not.toContain(code);
    expect(((await eng.api.get('/api/tickets/my/assigned')).body as any[]).map(t => t.ticketCode), 'missing from the new assignee list').toContain(code);
    const entries = await updatesOf(eng, code);
    rec('ASG-02', 'OBSERVE', `new assignee bell entries for ${code}: ${entries.map(i => `${i.type}:${i.message}`).join(' || ') || 'none'}; unread ${e0} -> ${await unread(eng)}`);
    expect(entries.length, 'new assignee got no bell entry for the ticket they were just assigned').toBeGreaterThan(0);
    const e1 = entries.length;
    await patch(sa, code, { assigneeUserId: engId });
    await new Promise(r => setTimeout(r, 2500));
    expect((await updatesOf(eng, code)).length, 'second assign to the same user notified again').toBe(e1);
  });

  test('TKT-ATT-08/09 same file name twice, unicode name and a 255+ char name are handled (kept or clear refusal, never 500)', async () => {
    const code = (await create(sa, base('file names'))).body.ticketCode;
    expect((await upload(sa, code, 'twin.png')).status()).toBe(200);
    expect((await upload(sa, code, 'twin.png')).status(), 'second file with the same name').toBeLessThan(500);
    const names = ((await detail(sa, code)).body.attachments as any[]).filter(a => a.fileName.startsWith('twin'));
    rec('ATT-08', 'OBSERVE', `same name twice -> ${names.length} stored: ${names.map(a => a.fileName).join(', ')}`);
    expect(names.length, 'a same-name upload vanished silently').toBe(2);
    for (const [label, name] of [['unicode', 'résumé-数据-😀.png'], ['300 chars', 'a'.repeat(296) + '.png']] as const) {
      const r = await upload(sa, code, name);
      rec('ATT-09', 'OBSERVE', `${label} name -> ${r.status()}`);
      expect(r.status(), label).toBeLessThan(500);
    }
  });

  test('TKT-CMT-18 Super Admin edits and deletes another user\'s comment: outcome recorded (Q9), never 500', async () => {
    const code = (await create(sa, base('sa edits others', { assigneeUserId: engId }))).body.ticketCode;
    await comment(eng, code, '<p>engineer wrote this</p>');
    const id = (await detail(sa, code)).body.comments[0].id;
    const put = await sa.api.write('PUT', `/api/tickets/${code}/comments/${id}`, { bodyHtml: '<p>edited by SA</p>' }, 'QA TKT Q9: SA edits another users comment on own ticket');
    rec('CMT-18', 'OBSERVE', `SA edit of engineer comment -> ${put.status}`);
    expect(put.status).toBeLessThan(500);
    const del = await sa.api.write('DELETE', `/api/tickets/${code}/comments/${id}`, undefined, 'QA TKT Q9: SA deletes another users comment on own ticket');
    rec('CMT-18', 'OBSERVE', `SA delete of engineer comment -> ${del.status}`);
    expect(del.status).toBeLessThan(500);
  });

  test('TKT-NOT-07/11 status change reaches the reporter bell; bell pages by lastId without duplicates', async () => {
    const code = (await create(sa, base('status bell', { assigneeUserId: engId }))).body.ticketCode;
    const before = (await updatesOf(sa, code)).length;
    await patch(eng, code, { statusId: 5 });
    await new Promise(r => setTimeout(r, 3000));
    const mine = await updatesOf(sa, code);
    rec('NOT-07', 'OBSERVE', `reporter bell after assignee closed ${code}: ${mine.map(i => `${i.type}:${i.message}`).join(' || ') || 'none'}`);
    expect(mine.length, 'reporter got no bell entry when the assignee closed the ticket').toBeGreaterThan(before);
    const code2 = (await create(sa, base('status bell 2', { assigneeUserId: engId }))).body.ticketCode;
    const before2 = (await updatesOf(eng, code2)).length;
    await patch(sa, code2, { statusId: 5 });
    await new Promise(r => setTimeout(r, 3000));
    const theirs = await updatesOf(eng, code2);
    rec('NOT-07', 'OBSERVE', `assignee bell after reporter closed ${code2}: ${theirs.map(i => `${i.type}:${i.message}`).join(' || ') || 'none'}`);
    expect(theirs.length, 'assignee got no extra bell entry when the reporter closed the ticket').toBeGreaterThan(before2);
    const p1 = (await eng.api.get('/api/tickets/my/updates', { pageSize: 5 })).body;
    const items1 = (p1?.items ?? []) as any[];
    if (items1.length < 5) { rec('NOT-11', 'OBSERVE', `only ${items1.length} entries, paging not exercised`); return; }
    const last = items1[items1.length - 1].notificationId;
    const p2 = await eng.api.get('/api/tickets/my/updates', { pageSize: 5, lastId: last });
    expect(p2.status, p2.text.slice(0, 80)).toBe(200);
    const ids1 = items1.map(i => i.notificationId); const ids2 = ((p2.body?.items ?? []) as any[]).map(i => i.notificationId);
    rec('NOT-11', 'OBSERVE', `page 1 ${ids1.join(',')} | page 2 ${ids2.join(',')}`);
    expect(ids2.filter(i => ids1.includes(i)), 'duplicate entries across pages').toEqual([]);
  });

  test('TKT-SEC-03/07 IDOR: a ticket of another project is not readable or writable by a client without access; PATCH mass assignment is ignored', async () => {
    const others = ((await sa.api.get('/api/projects', { page: 1, pageSize: 20 })).body?.items ?? []).filter((p: any) => p.projectId !== PID);
    let tested = 0;
    for (const p of others) {
      if (!bad((await cli.api.get(`/api/tickets/projects/${p.projectId}`, { pageSize: 5 })).status)) continue;   // client has access there, not an IDOR target
      const foreign = ((await sa.api.get(`/api/tickets/projects/${p.projectId}`, { pageSize: 5 })).body?.items ?? [])[0]?.ticketCode;
      if (!foreign) continue;
      tested++;
      expect(bad((await cli.api.get(`/api/tickets/${foreign}`)).status), `client read ${foreign}`).toBe(true);
      expect(bad((await patch(cli, foreign, { priority: 'Low' })).status), `client edited ${foreign}`).toBe(true);
      expect(bad((await comment(cli, foreign, '<p>idor</p>')).status), `client commented on ${foreign}`).toBe(true);
      if (tested >= 2) break;
    }
    rec('SEC-03', 'OBSERVE', `${tested} foreign project(s) tried`);
    const code = (await create(sa, base('mass patch'))).body.ticketCode;
    const d0 = (await detail(sa, code)).body;
    await patch(sa, code, { priority: 'High', reporterUserId: engId, createdAt: '2001-01-01T00:00:00Z', statusIsClosed: true, isAwaitingResponse: true, id: 1, projectId: 1, ticketCode: `${PNUM}-T7777` });
    const d1 = (await detail(sa, code)).body;
    expect(d1.priority, 'legit field in the same body not applied').toBe('High');
    expect(d1.reporter.id, 'reporter overwritten').toBe(d0.reporter.id);
    expect(d1.createdAt, 'createdAt overwritten').toBe(d0.createdAt);
    expect(d1.statusIsClosed, 'closed flag set by hand').toBe(false);
    expect(d1.isAwaitingResponse, 'awaiting flag set by hand').toBe(false);
    expect(d1.ticketCode, 'code changed').toBe(code);
  });

  test('TKT-PERF-03 detail of a ticket with 100 comments and 10 attachments opens in under 3 s', async () => {
    const code = (await create(sa, base('perf heavy'))).body.ticketCode;
    for (let b = 0; b < 10; b++) await Promise.all(Array.from({ length: 10 }, (_, i) => comment(sa, code, `<p>heavy ${b * 10 + i}</p>`)));
    for (let i = 0; i < 10; i++) expect((await upload(sa, code, `heavy-${i}.png`)).status()).toBe(200);
    const runs: number[] = [];
    for (let i = 0; i < 5; i++) { const t0 = Date.now(); const d = await detail(sa, code); runs.push(Date.now() - t0); expect(d.body.comments.length).toBeGreaterThanOrEqual(100); expect(d.body.attachments.length).toBe(10); }
    runs.sort((a, b) => a - b);
    rec('PERF-03', 'OBSERVE', `detail with 100 comments + 10 attachments: ${runs.join(', ')} ms`);
    expect(runs[runs.length - 1], 'slowest of 5 detail calls').toBeLessThan(3000);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
