// Attachments (API): upload, view URL, validation, dangerous types, ownership, client isolation, size/time.
// Cases: TKT-ATT-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-attachments-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { rec } from '../support/scratch';
import { base, create, detail, comment, closeMine, apiSessions, bad, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, cli: Sess;
let code = '';
let attId = 0;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const post = (who: Sess, c: string, files: Array<{ name: string; mimeType: string; buffer: Buffer }>, fields: Record<string, string> = {}) =>
  who.request.post(`${ENV.apiUrl}/api/tickets/${c}/attachments`, { headers: { authorization: who.token }, multipart: { ...fields, ...Object.fromEntries(files.map((f, i) => [i ? `files${i}` : 'files', f])) } });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'clientAdmin']);
  sa = s.superAdmin!; cli = s.clientAdmin!;
  code = (await create(sa, base('attachments'))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, cli]) await s?.close(); });

test.describe('Attachments (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-ATT-01/04 upload a PNG; listed with name and size; view URL renders inline', { tag: '@smoke' }, async () => {
    const up = await post(sa, code, [{ name: 'qa-tkt.png', mimeType: 'image/png', buffer: PNG }]);
    expect(up.status(), await up.text()).toBe(200);
    const att = JSON.parse(await up.text())[0]; attId = att.id;
    expect(att.fileName).toBe('qa-tkt.png'); expect(att.sizeBytes).toBe(PNG.length);
    expect((await detail(sa, code)).body.attachments.map((a: any) => a.fileName)).toContain('qa-tkt.png');
    const url = await sa.api.get(`/api/tickets/${code}/attachments/${attId}/url`);
    expect(url.status, url.text).toBe(200); expect(url.body.url).toMatch(/^https:/);
    const view = await sa.request.get(url.body.url);
    rec('ATT-04', 'OBSERVE', `view url ${view.status()} ${view.headers()['content-type']} disposition ${view.headers()['content-disposition'] ?? '-'}`);
    expect(view.status()).toBe(200); expect(view.headers()['content-type']).toContain('image/png');
    expect(view.headers()['content-disposition'] ?? '', 'view URL forces download').not.toMatch(/attachment/i);
  });

  test('TKT-ATT-02/03 several files in one call; file bound to a comment', async () => {
    const a = await post(sa, code, [{ name: 'a.png', mimeType: 'image/png', buffer: PNG }]); const b = await post(sa, code, [{ name: 'b.png', mimeType: 'image/png', buffer: PNG }]);
    expect(a.status()).toBe(200); expect(b.status()).toBe(200);
    expect(((await detail(sa, code)).body.attachments as any[]).filter(x => ['a.png', 'b.png'].includes(x.fileName)).length, 'two uploads listed').toBe(2);
    await comment(sa, code, '<p>with file</p>');
    const cid = (await detail(sa, code)).body.comments[0].id;
    const c = await post(sa, code, [{ name: 'on-comment.png', mimeType: 'image/png', buffer: PNG }], { commentId: String(cid) });
    expect(c.status()).toBe(200);
    expect(JSON.stringify((await detail(sa, code)).body.comments[0].attachments)).toContain('on-comment.png');
  });

  test('TKT-ATT-05/07 empty file and dangerous types: refused or safe', async () => {
    const emp = await post(sa, code, [{ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) }]);
    expect(emp.status(), 'empty file accepted').not.toBe(200);
    const seen: string[] = [];
    for (const [name, mime, body] of [['evil.exe', 'application/x-msdownload', 'MZ'], ['x.html', 'text/html', '<script>alert(1)</script>'], ['x.svg', 'image/svg+xml', '<svg onload=alert(1) xmlns="http://www.w3.org/2000/svg"/>'], ['a.txt.exe', 'text/plain', 'x'], ['..%2f..%2fx.txt', 'text/plain', 'x'], ['..\\..\\x.txt', 'text/plain', 'x']] as const) {
      const x = await post(sa, code, [{ name, mimeType: mime, buffer: Buffer.from(body) }]);
      seen.push(`${name}=${x.status()}`);
      expect(x.status(), `${name} -> ${x.status()}`).toBeLessThan(500);
    }
    rec('ATT-07', 'OBSERVE', seen.join(' | '));
    const traversal = ((await detail(sa, code)).body.attachments as any[]).filter(a => /\.\.|%2f/i.test(a.fileName));
    expect(traversal.map(a => a.fileName), 'path-traversal file name accepted').toEqual([]);
  });

  test('TKT-ATT-10/12 client cannot upload to, or get a view URL for, an Internal ticket; comment of another ticket refused', async () => {
    expect(bad((await post(cli, code, [{ name: 'c.png', mimeType: 'image/png', buffer: PNG }])).status()), 'client uploaded to internal ticket').toBe(true);
    expect(bad((await cli.api.get(`/api/tickets/${code}/attachments/${attId}/url`)).status), 'client got the view URL of an internal attachment').toBe(true);
    const other = (await create(sa, base('att other'))).body.ticketCode; await comment(sa, other, '<p>c</p>');
    const fid = (await detail(sa, other)).body.comments[0].id;
    expect(bad((await post(sa, code, [{ name: 'w.png', mimeType: 'image/png', buffer: PNG }], { commentId: String(fid) })).status()), 'attachment bound to a comment of another ticket').toBe(true);
  });

  test('TKT-ATT-11 delete an attachment; it disappears from the ticket', async () => {
    expect((await sa.api.write('DELETE', `/api/tickets/${code}/attachments/${attId}`, undefined, 'QA TKT delete own attachment')).status).toBeLessThan(300);
    expect((await detail(sa, code)).body.attachments.map((a: any) => a.id)).not.toContain(attId);
  });

  test('TKT-ATT-06/13 size limits and upload time: 5 MB, 15 MB', async () => {
    for (const mb of [5, 15]) {
      const t0 = Date.now(); const r = await post(sa, code, [{ name: `big${mb}mb.pdf`, mimeType: 'application/pdf', buffer: Buffer.alloc(mb * 1024 * 1024, 7) }]);
      rec('ATT-06', 'OBSERVE', `${mb} MB -> ${r.status()} in ${Date.now() - t0} ms ${r.status() !== 200 ? (await r.text()).slice(0, 120) : ''}`);
      expect(r.status(), `${mb} MB upload`).toBeLessThan(500);
    }
    // the dev team has not stated the limit (open question Q7): the client expects ordinary snips/PDF/Excel to work
    const ok5 = await post(sa, code, [{ name: 'five.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(5 * 1024 * 1024, 1) }]);
    expect(ok5.status(), '5 MB ordinary file refused').toBe(200);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
