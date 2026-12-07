// Discussion (comments, mentions, quote, reactions, edit/delete) and ticket bell notifications (API).
// Cases: TKT-CMT-*, TKT-NOT-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// The app sends `mentionUserIds` (not mentionedUserIds) with the comment body.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-discussion-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { rec } from '../support/scratch';
import { base, create, detail, comment, patch, userId, closeMine, apiSessions, bad, made, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, eng: Sess, cli: Sess;
let engId = 0;
const mention = (id: number, text = 'look') => `<p><span data-type="mention" data-id="${id}">@x</span> ${text}</p>`;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin']);
  sa = s.superAdmin!; eng = s.engineer!; cli = s.clientAdmin!;
  engId = await userId(eng);
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, eng, cli]) await s?.close(); });

test.describe('Discussion and notifications (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-CMT-01/02 post a comment; empty and whitespace refused', { tag: '@smoke' }, async () => {
    const code = (await create(sa, base('discussion', { assigneeUserId: engId }))).body.ticketCode;
    expect(bad((await comment(sa, code, '')).status)).toBe(true);
    expect(bad((await comment(sa, code, '   ')).status)).toBe(true);
    expect((await comment(sa, code, '<p>first</p>')).status).toBe(200);
    const c = (await detail(sa, code)).body.comments[0];
    expect(c.body).toContain('first'); expect(c.author?.name).toBeTruthy(); expect(c.createdAt).toBeTruthy();
  });

  test('TKT-CMT-04 comment HTML is sanitised (script / onerror)', async () => {
    const code = (await create(sa, base('comment xss'))).body.ticketCode;
    await comment(sa, code, '<p>x</p><script>1</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">l</a>');
    const b = (await detail(sa, code)).body.comments[0].body;
    expect(b, 'script stored').not.toMatch(/<script/i); expect(b, 'onerror stored').not.toMatch(/onerror\s*=/i); expect(b, 'javascript: stored').not.toMatch(/javascript:/i);
  });

  test('TKT-CMT-05/06 mention a member stored; mention of an unknown user refused', async () => {
    const code = (await create(sa, base('mentions', { assigneeUserId: engId }))).body.ticketCode;
    const m = await comment(sa, code, mention(engId), { mentionUserIds: [engId] });
    expect(m.status, m.text).toBe(200);
    expect((await detail(sa, code)).body.comments[0].body).toContain('data-id');
    const bogus = await comment(sa, code, mention(99999999), { mentionUserIds: [99999999] });
    rec('CMT-06', 'OBSERVE', `mention of unknown user -> ${bogus.status}`);
    expect(bad(bogus.status), 'mention of a non-member accepted').toBe(true);
  });

  test('TKT-CMT-08/09/10 quote reply stored; unknown comment refused; quote of a deleted comment shows the deleted note', async () => {
    const code = (await create(sa, base('quote', { assigneeUserId: engId }))).body.ticketCode;
    await comment(sa, code, '<p>original</p>');
    const orig = (await detail(sa, code)).body.comments[0];
    expect((await comment(eng, code, '<p>quoted reply</p>', { quotedCommentId: orig.id })).status).toBe(200);
    expect((await detail(sa, code)).body.comments.find((c: any) => c.body.includes('quoted reply')).quotedCommentId).toBe(orig.id);
    expect(bad((await comment(eng, code, '<p>bad quote</p>', { quotedCommentId: 99999999 })).status), 'quote of unknown comment accepted').toBe(true);
    const other = (await create(sa, base('quote other'))).body.ticketCode; await comment(sa, other, '<p>elsewhere</p>');
    const foreign = (await detail(sa, other)).body.comments[0].id;
    expect(bad((await comment(eng, code, '<p>cross ticket</p>', { quotedCommentId: foreign })).status), 'quote of a comment of another ticket accepted').toBe(true);
    expect((await sa.api.write('DELETE', `/api/tickets/${code}/comments/${orig.id}`, undefined, 'QA TKT delete own')).status).toBeLessThan(300);
    const d = (await detail(sa, code)).body.comments.find((c: any) => c.id === orig.id);
    expect(d.isDeleted).toBe(true);
    expect(d.body ?? '', 'deleted text still returned').not.toContain('original');
  });

  test('TKT-CMT-11/12 reaction toggles on/off, bad emoji refused', async () => {
    const code = (await create(sa, base('react'))).body.ticketCode; await comment(sa, code, '<p>r</p>');
    const id = (await detail(sa, code)).body.comments[0].id;
    const rx = () => sa.api.write('POST', `/api/tickets/${code}/comments/${id}/reactions`, { emoji: '👍' }, 'QA TKT reaction');
    expect((await rx()).status).toBe(200);
    expect(JSON.stringify((await detail(sa, code)).body.comments[0].reactions)).toContain('👍');
    expect((await rx()).status).toBe(200);
    expect((await detail(sa, code)).body.comments[0].reactions?.length ?? 0, 'reaction did not toggle off').toBe(0);
    for (const e of ['', 'x'.repeat(500), '<script>1</script>']) expect(bad((await sa.api.write('POST', `/api/tickets/${code}/comments/${id}/reactions`, { emoji: e }, 'QA TKT bad reaction')).status), `emoji "${e.slice(0, 10)}"`).toBe(true);
  });

  test('TKT-CMT-13/15/16/17 edit own ("(edited)"), others refused, delete own tombstone, edit deleted refused', async () => {
    const code = (await create(sa, base('edit delete', { assigneeUserId: engId }))).body.ticketCode; await comment(sa, code, '<p>mine</p>');
    const id = (await detail(sa, code)).body.comments[0].id;
    expect((await sa.api.write('PUT', `/api/tickets/${code}/comments/${id}`, { bodyHtml: '<p>mine edited</p>' }, 'QA TKT edit own')).status).toBeLessThan(300);
    const c = (await detail(sa, code)).body.comments[0];
    expect(c.edited ?? c.editedAt, 'no edited marker').toBeTruthy();
    expect(bad((await eng.api.write('PUT', `/api/tickets/${code}/comments/${id}`, { bodyHtml: '<p>hijack</p>' }, 'negative: edit another users comment')).status)).toBe(true);
    expect(bad((await eng.api.write('DELETE', `/api/tickets/${code}/comments/${id}`, undefined, 'negative: delete another users comment')).status)).toBe(true);
    expect((await detail(sa, code)).body.comments[0].body).toContain('edited');
    expect((await sa.api.write('DELETE', `/api/tickets/${code}/comments/${id}`, undefined, 'QA TKT delete own')).status).toBeLessThan(300);
    expect((await detail(sa, code)).body.comments[0].isDeleted).toBe(true);
    expect(bad((await sa.api.write('PUT', `/api/tickets/${code}/comments/${id}`, { bodyHtml: '<p>zombie</p>' }, 'negative: edit deleted')).status)).toBe(true);
  });

  test('TKT-CMT-03/22/21 20 000-char comment, 5 parallel comments, detail time with many comments', async () => {
    const code = (await create(sa, base('comment load'))).body.ticketCode;
    const big = await comment(sa, code, '<p>' + 'a'.repeat(20000) + '</p>');
    rec('CMT-03', 'OBSERVE', `20000 chars -> ${big.status}`); expect(big.status).toBeLessThan(500);
    const par = await Promise.all([1, 2, 3, 4, 5].map(i => comment(sa, code, `<p>par ${i}</p>`)));
    expect(par.every(p => p.ok), par.map(p => p.status).join()).toBe(true);
    for (let i = 0; i < 20; i++) await comment(sa, code, `<p>filler ${i}</p>`);
    const t0 = Date.now(); const d = await detail(sa, code); const ms = Date.now() - t0;
    rec('CMT-21', 'OBSERVE', `${d.body.comments.length} comments, detail ${ms} ms`);
    expect(d.body.comments.length).toBeGreaterThanOrEqual(26); expect(ms, 'detail with 26 comments').toBeLessThan(3000);
  });

  test('TKT-NOT-01/02/03/04 assignment and mention reach the target bell (All / Assigned / Mentions), not the author; mark read', { tag: '@smoke' }, async () => {
    const before = (await eng.api.get('/api/tickets/my/updates/unread-count')).body.count;
    const code = (await create(sa, base('bell', { assigneeUserId: engId }))).body.ticketCode;
    await comment(sa, code, mention(engId, 'bell test'), { mentionUserIds: [engId] });
    await comment(eng, code, '<p>engineer answers</p>');
    await new Promise(r => setTimeout(r, 3000));
    const list = (await eng.api.get('/api/tickets/my/updates', { pageSize: 50 })).body.items as any[];
    const mine = list.filter(i => JSON.stringify(i).includes(code));
    rec('NOT-01', 'OBSERVE', mine.map(i => `${i.type}:${i.message}`).join(' || ') || `none; newest: ${list.slice(0, 2).map(i => i.type).join(',')}`);
    expect(mine.length, 'engineer got no ticket notification (assigned / mentioned)').toBeGreaterThan(0);
    expect((await eng.api.get('/api/tickets/my/updates/unread-count')).body.count, 'unread count did not rise').toBeGreaterThan(before);
    expect(mine.some(i => /own|your own|engineer answers/.test(i.message)), 'author notified about own comment').toBe(false);
    if (mine[0]) {
      expect((await eng.api.write('PUT', `/api/notifications/${mine[0].notificationId}/read`, undefined, 'QA TKT mark one read')).status).toBeLessThan(300);
      const after = ((await eng.api.get('/api/tickets/my/updates', { pageSize: 50 })).body.items as any[]).find(i => i.notificationId === mine[0].notificationId);
      expect(after?.isRead, 'not marked read').toBe(true);
    }
  });

  test('TKT-NOT-06 client bell, assigned list and badges never expose Internal tickets', async () => {
    const cl = JSON.stringify((await cli.api.get('/api/tickets/my/updates', { pageSize: 100 })).body.items);
    const ca = JSON.stringify((await cli.api.get('/api/tickets/my/assigned')).body) + JSON.stringify((await cli.api.get('/api/tickets/my/waiting')).body);
    const internal = made.filter(c => c);
    for (const c of internal) { const d = (await detail(sa, c)).body; if (d?.isInternal) { expect(cl, `internal ${c} in client bell`).not.toContain(c); expect(ca, `internal ${c} in client lists`).not.toContain(c); } }
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
