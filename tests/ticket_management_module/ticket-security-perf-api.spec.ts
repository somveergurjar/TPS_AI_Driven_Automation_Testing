// Security (auth, injection, verb tampering, error bodies, content type, pagination) and performance (API).
// Cases: TKT-SEC-*, TKT-PERF-*, TKT-LST-13/14 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-security-perf-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { rec } from '../support/scratch';
import { PID, PNUM, base, create, detail, nextCode, closeMine, apiSessions, bad, made, expect, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, cli: Sess;
const timings: Record<string, number> = {};

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'clientAdmin']);
  sa = s.superAdmin!; cli = s.clientAdmin!;
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, cli]) await s?.close(); });

test.describe('Security and performance (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-SEC-01/02 every endpoint refuses no token and a garbage token (401)', { tag: '@smoke' }, async ({ request }) => {
    const paths: Array<[string, string]> = [
      ['GET', `/api/tickets/projects/${PID}`], ['GET', `/api/tickets/projects/${PID}/next-code`], ['GET', `/api/tickets/projects/${PID}/members`],
      ['GET', '/api/tickets/my/summary'], ['GET', '/api/tickets/my/assigned'], ['GET', '/api/tickets/my/waiting'], ['GET', '/api/tickets/my/updates'],
      ['GET', '/api/tickets/my/updates/unread-count'], ['GET', '/api/ticket-settings/statuses'], ['GET', '/api/ticket-settings/categories'],
      ['GET', `/api/tickets/${PNUM}-T0001`], 
      ['POST', `/api/tickets/projects/${PID}`], ['POST', '/api/tickets/project-badges'], ['POST', `/api/tickets/${PNUM}-T0001/comments`], ['POST', `/api/tickets/${PNUM}-T0001/reopen`],
      ['PUT', '/api/ticket-settings/categories'], ['PATCH', `/api/tickets/${PNUM}-T0001`], ['PUT', `/api/tickets/${PNUM}-T0001/description`], ['DELETE', `/api/tickets/${PNUM}-T0001/comments/1`],
    ];
    for (const tok of [undefined, 'Bearer garbage.token.value']) {
      for (const [m, p] of paths) {
        const r = await request.fetch(ENV.apiUrl + p, { method: m, data: m === 'GET' ? undefined : {}, headers: tok ? { authorization: tok } : {} });
        expect(r.status(), `${m} ${p} token=${!!tok}`).toBe(401);
      }
    }
  });

  test('TKT-SEC-04/09 injection in path and query, traversal: never 500, no stack trace or SQL text in errors', async () => {
    const q = encodeURIComponent(`${PNUM}-T0001' OR 1=1--`);
    for (const p of [`/api/tickets/${q}`, `/api/tickets/${PNUM}-T0001%00`, `/api/tickets/..%2f..%2fadmin`, `/api/tickets/projects/1%20OR%201=1`, `/api/tickets/projects/0`, `/api/tickets/projects/-1`, `/api/tickets/projects/99999999999999`]) {
      const r = await sa.api.get(p);
      expect(r.status, `${p} -> ${r.status} ${r.text.slice(0, 80)}`).toBeLessThan(500);
      expect(r.text, p).not.toMatch(/StackTrace|System\.|SqlException|at [A-Z][\w.]+\(/);
    }
  });

  test('TKT-SEC-06 verb tampering: DELETE / PUT on a ticket is not allowed and changes nothing', async () => {
    const code = (await create(sa, base('verbs'))).body.ticketCode;
    for (const m of ['DELETE', 'PUT'] as const) {
      const r = await sa.api.write(m, `/api/tickets/${code}`, m === 'PUT' ? {} : undefined, `negative: ${m} on a ticket`);
      rec('SEC-06', 'OBSERVE', `${m} -> ${r.status}`);
      expect(r.status, `${m} answered ${r.status}`).toBeGreaterThanOrEqual(400);
    }
    expect((await detail(sa, code)).status).toBe(200);
  });

  test('TKT-SEC-09/11 responses carry no e-mail, token or secret; wrong content type is not a 500', async () => {
    const code = made[0] ?? (await create(sa, base('secrets'))).body.ticketCode;
    const body = (await detail(sa, code)).text;
    expect(body, 'e-mail address in ticket payload').not.toMatch(/@[\w-]+\.[a-z]{2,}/i);
    expect(body.toLowerCase()).not.toMatch(/password|token|secret/);
    const ct = await sa.request.post(`${ENV.apiUrl}/api/tickets/projects/${PID}`, { headers: { authorization: sa.token, 'content-type': 'text/plain' }, data: 'x' });
    expect(ct.status()).toBeLessThan(500);
  });

  test('TKT-LST-14 pagination edge values never 500', async () => {
    for (const ps of ['0', '-1', '10000', 'abc']) expect((await sa.api.get(`/api/tickets/projects/${PID}`, { pageSize: ps })).status, `pageSize=${ps}`).toBeLessThan(500);
    for (const lt of ['-5', 'abc', '99999999']) expect((await sa.api.get(`/api/tickets/projects/${PID}`, { lastTicketId: lt, pageSize: 5 })).status, `lastTicketId=${lt}`).toBeLessThan(500);
  });

  test('TKT-ID-07/SEC next-code is not a window onto Internal tickets for clients', async () => {
    const a = await nextCode(sa); const c = await nextCode(cli);
    rec('ID-07', 'OBSERVE', `SA next ${a} client next ${c}`);
    expect(c, 'client can read next-code (reveals the number of internal tickets)').toBeUndefined();
  });

  test('TKT-SEC-12 flood: 30 comments in a burst: no 500, still readable', async () => {
    const code = (await create(sa, base('flood'))).body.ticketCode;
    const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => sa.api.write('POST', `/api/tickets/${code}/comments`, { bodyHtml: `<p>flood ${i}</p>` }, 'QA TKT flood')));
    rec('SEC-12', 'OBSERVE', `statuses ${[...new Set(rs.map(r => r.status))].join(',')}`);
    expect(rs.filter(r => r.status >= 500).length, '5xx during flood').toBe(0);
    expect((await detail(sa, code)).status).toBe(200);
  });

  test('TKT-PERF response times: list p95, detail, summary, badges, create', async () => {
    const runs: number[] = [];
    for (let i = 0; i < 20; i++) { const t0 = Date.now(); await sa.api.get(`/api/tickets/projects/${PID}`, { pageSize: 500 }); runs.push(Date.now() - t0); }
    runs.sort((a, b) => a - b); timings['list-p50'] = runs[10]; timings['list-p95'] = runs[18];
    let t = Date.now(); await sa.api.get('/api/tickets/my/summary'); timings.summary = Date.now() - t;
    t = Date.now(); await sa.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges'); timings.badges = Date.now() - t;
    t = Date.now(); await detail(sa, made[0]); timings.detail = Date.now() - t;
    t = Date.now(); await create(sa, base('perf')); timings.create = Date.now() - t;
    rec('PERF', 'OBSERVE', JSON.stringify(timings));
    for (const [k, v] of Object.entries(timings)) expect(v, `${k} ms`).toBeLessThan(3000);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void bad;
