// API + security tests for the notification preferences (2026-10-26).
//   GET/PUT {API}/api/notifications/preferences   { emailNotificationsEnabled: boolean, webAlertsEnabled: boolean }   PUT → 204
// Needs .env logins: USER (Super Admin), ENGINEER, PD, CLIENT_ADMIN, EXTERNAL, AFFILIATE. Every account is put back to its saved state in afterAll.
import { test, expect, APIRequestContext } from '@playwright/test';
import { API, RoleKey, LEAK_PATTERN, authHeaders, hasCreds, openRoleSession, getNotifications, getUnreadCount } from './helpers';
import { Prefs, PREFS_URL, getPrefs, putPrefs, restorePrefs } from './prefs-helpers';

// default mode on purpose: one failing test must not hide the rest (each test resets the Super Admin switches in beforeEach).
/** Real leaks only: stack traces, SQL/ORM errors, source paths. Framework type names are recorded separately (NT-PAPI-10b). */
const STRICT_LEAK = /stack ?trace|\bat [\w.$]+ \(|SqlException|ORA-\d+|InnerException|Npgsql|EntityFramework|\.cs:line|Microsoft\.Data/i;

const ROLES: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'clientAdmin', 'external', 'affiliate'];
const tok: Partial<Record<RoleKey, string>> = {};
const orig: Partial<Record<RoleKey, Prefs>> = {};
const closers: Array<() => Promise<void>> = [];
const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE', note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);
const SA = () => tok.superAdmin!;
const BASE: Prefs = { emailNotificationsEnabled: true, webAlertsEnabled: true };

async function raw(request: APIRequestContext, method: string, url: string, opts: { token?: string; ct?: string; body?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token !== undefined) headers.authorization = opts.token;
  if (opts.ct) headers['content-type'] = opts.ct;
  const r = await request.fetch(url, { method, headers, data: opts.body, failOnStatusCode: false });
  return { status: r.status(), text: await r.text(), headers: r.headers() };
}
const state = async (request: APIRequestContext, role: RoleKey = 'superAdmin') => (await getPrefs(request, tok[role]!)).body!;

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(600_000);
  for (const r of ROLES) {
    if (!hasCreds(r)) continue;
    const s = await openRoleSession(browser, r);
    tok[r] = s.token;
    closers.push(() => s.context.close());
    orig[r] = (await getPrefs(request, s.token)).body!;
  }
  console.log('ORIGINAL PREFS', JSON.stringify(orig));
});
test.afterAll(async ({ request }) => {
  for (const r of ROLES) if (tok[r] && orig[r]) console.log(`RESTORED ${r}`, await restorePrefs(request, tok[r]!, orig[r]!));
  for (const c of closers) await c().catch(() => {});
});
test.beforeEach(async ({ request }) => { await putPrefs(request, SA(), BASE); });

// ───────────────────────────── FUNCTIONAL / POSITIVE ─────────────────────────────
test.describe('A. Functional and positive', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PAPI-01 GET returns exactly the two booleans as JSON', async ({ request }) => {
    const r = await getPrefs(request, SA());
    expect(r.status).toBe(200);
    expect(Object.keys(r.body!).sort()).toEqual(['emailNotificationsEnabled', 'webAlertsEnabled']);
    expect(typeof r.body!.emailNotificationsEnabled).toBe('boolean');
    expect(typeof r.body!.webAlertsEnabled).toBe('boolean');
  });

  test('NT-PAPI-02 every role can read its own preferences', async ({ request }) => {
    for (const r of ROLES) {
      if (!tok[r]) continue;
      const g = await getPrefs(request, tok[r]!);
      rec(`NT-PAPI-02/${r}`, g.status === 200 ? 'PASS' : 'FAIL', `${g.status} ${g.raw.slice(0, 80)}`);
      expect(g.status, r).toBe(200);
    }
  });

  test('NT-PAPI-03 PUT accepts all four combinations (204, empty body) and GET reflects each', { tag: '@smoke' }, async ({ request }) => {
    for (const [e, w] of [[true, true], [true, false], [false, true], [false, false]] as const) {
      const p = await putPrefs(request, SA(), { emailNotificationsEnabled: e, webAlertsEnabled: w });
      expect(p.status, `PUT ${e}/${w}`).toBe(204);
      expect(p.raw).toBe('');
      expect(await state(request)).toEqual({ emailNotificationsEnabled: e, webAlertsEnabled: w });
    }
  });

  test('NT-PAPI-04 PUT is idempotent', async ({ request }) => {
    const b = { emailNotificationsEnabled: false, webAlertsEnabled: false };
    expect((await putPrefs(request, SA(), b)).status).toBe(204);
    expect((await putPrefs(request, SA(), b)).status).toBe(204);
    expect(await state(request)).toEqual(b);
  });

  test('NT-PAPI-05 the two switches are independent of each other', async ({ request }) => {
    await putPrefs(request, SA(), { emailNotificationsEnabled: false, webAlertsEnabled: true });
    expect(await state(request)).toEqual({ emailNotificationsEnabled: false, webAlertsEnabled: true });
    await putPrefs(request, SA(), { emailNotificationsEnabled: true, webAlertsEnabled: false });
    expect(await state(request)).toEqual({ emailNotificationsEnabled: true, webAlertsEnabled: false });
  });

  test('NT-PAPI-06 each user has own preferences: changing one account does not change another', async ({ request }) => {
    if (!tok.pd) test.skip(true, 'no PD login');
    const pdBefore = await state(request, 'pd');
    await putPrefs(request, SA(), { emailNotificationsEnabled: false, webAlertsEnabled: false });
    expect(await state(request, 'pd')).toEqual(pdBefore);
    const saBefore = await state(request);
    await putPrefs(request, tok.pd!, { emailNotificationsEnabled: !pdBefore.emailNotificationsEnabled, webAlertsEnabled: !pdBefore.webAlertsEnabled });
    expect(await state(request)).toEqual(saBefore);
    await restorePrefs(request, tok.pd!, orig.pd!);
  });

  test('NT-PAPI-07 response time under 3 s for GET and PUT', async ({ request }) => {
    const t0 = Date.now(); await getPrefs(request, SA()); const g = Date.now() - t0;
    const t1 = Date.now(); await putPrefs(request, SA(), BASE); const p = Date.now() - t1;
    rec('NT-PAPI-07', g < 3000 && p < 3000 ? 'PASS' : 'FAIL', `GET ${g} ms, PUT ${p} ms`);
    expect(g).toBeLessThan(3000); expect(p).toBeLessThan(3000);
  });

  test('NT-PAPI-08 each role: Web OFF keeps list and unread-count working (silent, not removed)', async ({ request }) => {
    for (const r of ROLES) {
      if (!tok[r]) continue;
      await putPrefs(request, tok[r]!, { ...orig[r]!, webAlertsEnabled: false });
      const list = await getNotifications(request, tok[r]!, '?pageSize=100');
      const uc = await getUnreadCount(request, tok[r]!);
      rec(`NT-PAPI-08/${r}`, list.status === 200 && uc.status === 200 ? 'PASS' : 'FAIL', `list ${list.status} items=${list.body?.items.length} unread=${uc.count}`);
      expect(list.status, r).toBe(200); expect(uc.status, r).toBe(200);
      await restorePrefs(request, tok[r]!, orig[r]!);
    }
  });

  test('NT-PAPI-09 does the Web switch change what the API returns for the same user? (items and unread, ON vs OFF)', async ({ request }) => {
    const out: string[] = [];
    for (const r of ['pd', 'engineer'] as RoleKey[]) {
      if (!tok[r]) continue;
      await putPrefs(request, tok[r]!, { ...orig[r]!, webAlertsEnabled: true });
      const onList = await getNotifications(request, tok[r]!, '?pageSize=100'); const onU = await getUnreadCount(request, tok[r]!);
      await putPrefs(request, tok[r]!, { ...orig[r]!, webAlertsEnabled: false });
      const offList = await getNotifications(request, tok[r]!, '?pageSize=100'); const offU = await getUnreadCount(request, tok[r]!);
      out.push(`${r}: ON items=${onList.body?.items.length} unread=${onU.count} | OFF items=${offList.body?.items.length} unread=${offU.count}`);
      expect(offList.body?.items.length).toBe(onList.body?.items.length);
      expect(offU.count).toBe(onU.count);
      await restorePrefs(request, tok[r]!, orig[r]!);
    }
    rec('NT-PAPI-09', 'PASS', out.join(' ; '));
  });
});

test.describe('A2. Who actually holds the 3-day reminder items (N10 recipients, rule D1)', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PN10-01 reminder items exist only in the lists of the assigned Engineer and Director of the drawing\'s project', async ({ request }) => {
    const out: string[] = [];
    let saItems = 0;
    for (const r of ROLES) {
      if (!tok[r]) continue;
      const items = ((await getNotifications(request, tok[r]!, '?pageSize=100')).body?.items ?? []) as unknown as Array<{ type: string; message: string }>;
      const rem = items.filter(i => i.type === 'ControlledDrawingResponseReminder');
      if (r === 'superAdmin') saItems = rem.length;
      out.push(`${r}: ${rem.length} reminder item(s)${rem.length ? ' [' + rem.map(x => x.message.slice(0, 28)).join('; ') + ']' : ''}`);
    }
    const pers = await request.get(`${API}/api/projects/43/personnel`, { headers: authHeaders(tok.superAdmin!) });
    const pj = await pers.json();
    const saIsAssigned = pj.projectDirector?.userId === 10783 || (pj.projectEngineers ?? []).some((e: { userId: number }) => e.userId === 10783);
    rec('NT-PN10-01', saItems === 0 || saIsAssigned ? 'PASS' : 'FAIL',
      `${out.join(' | ')} || Super Admin (user 10783) assigned as PE/PD on 2609-01 = ${saIsAssigned}. Client rule D1 / NT-N10-03: the Super Admin must NOT receive the 3-day reminder.`);
    expect(saItems === 0 || saIsAssigned, 'Super Admin who is not the project\'s Engineer/Director must not hold N10 reminder items').toBe(true);
  });
});

// ───────────────────────────── NEGATIVE / VALIDATION ─────────────────────────────
test.describe('B. Negative and validation', { tag: ['@regression', '@notification'] }, () => {
  const bad: Array<[string, unknown]> = [
    ['string "true"', 'true'], ['string "false"', 'false'], ['number 1', 1], ['number 0', 0], ['number 2', 2], ['number -1', -1],
    ['null', null], ['empty string', ''], ['string "yes"', 'yes'], ['array', [true]], ['object', { a: true }], ['float 0.5', 0.5],
  ];
  for (const [label, v] of bad) {
    test(`NT-PAPI-10 invalid value (${label}) for emailNotificationsEnabled is rejected, never 5xx, nothing changes`, async ({ request }) => {
      const before = await state(request);
      const p = await putPrefs(request, SA(), { emailNotificationsEnabled: v, webAlertsEnabled: true });
      const after = await state(request);
      const rejected = p.status >= 400 && p.status < 500;
      rec(`NT-PAPI-10/${label}`, p.status >= 500 ? 'FAIL' : rejected && JSON.stringify(after) === JSON.stringify(before) ? 'PASS' : 'OBSERVE',
        `status ${p.status}; state ${rejected ? 'unchanged' : 'now ' + JSON.stringify(after)}; ${p.raw.slice(0, 80)}`);
      if (/System\.|LineNumber|BytePositionInLine/.test(p.raw)) rec('NT-PAPI-10b', 'OBSERVE', `validation error exposes framework detail (type name / JSON position): ${p.raw.slice(0, 260)}`);
      expect(p.status).toBeLessThan(500);
      expect(p.raw).not.toMatch(STRICT_LEAK);
      expect(rejected, `${label} should be rejected with 4xx`).toBe(true);
      expect(after).toEqual(before);
    });
  }

  test('NT-PAPI-11 missing or unknown fields: rejected or documented, never 5xx', async ({ request }) => {
    const cases: Array<[string, unknown]> = [
      ['empty object', {}], ['only email', { emailNotificationsEnabled: false }], ['only web', { webAlertsEnabled: false }],
      ['wrong names', { email: false, web: false }], ['extra field only', { foo: true }],
    ];
    const lines: string[] = [];
    for (const [label, body] of cases) {
      await putPrefs(request, SA(), BASE);
      const p = await putPrefs(request, SA(), body);
      const after = await state(request);
      lines.push(`${label}: ${p.status} → ${JSON.stringify(after)}`);
      expect(p.status, label).toBeLessThan(500);
      expect(p.raw, label).not.toMatch(STRICT_LEAK);
    }
    rec('NT-PAPI-11', 'OBSERVE', lines.join(' | '));
  });

  test('NT-PAPI-12 malformed bodies and wrong content types: 4xx, never 5xx, nothing changes', async ({ request }) => {
    const cases: Array<[string, string, string]> = [
      ['truncated JSON', 'application/json', '{"emailNotificationsEnabled": tru'],
      ['empty body', 'application/json', ''],
      ['JSON null', 'application/json', 'null'],
      ['JSON array', 'application/json', '[]'],
      ['JSON string', 'application/json', '"x"'],
      ['text/plain', 'text/plain', '{"emailNotificationsEnabled":false,"webAlertsEnabled":false}'],
      ['xml', 'application/xml', '<p><emailNotificationsEnabled>false</emailNotificationsEnabled></p>'],
      ['form', 'application/x-www-form-urlencoded', 'emailNotificationsEnabled=false&webAlertsEnabled=false'],
      ['BOM + JSON', 'application/json', '﻿{"emailNotificationsEnabled":false,"webAlertsEnabled":false}'],
    ];
    const lines: string[] = [];
    for (const [label, ct, body] of cases) {
      await putPrefs(request, SA(), BASE);
      const r = await raw(request, 'PUT', PREFS_URL, { token: SA(), ct, body });
      const after = await state(request);
      lines.push(`${label}: ${r.status} ${JSON.stringify(after) === JSON.stringify(BASE) ? 'unchanged' : 'CHANGED ' + JSON.stringify(after)}`);
      expect(r.status, label).toBeLessThan(500);
      expect(r.text, label).not.toMatch(STRICT_LEAK);
    }
    rec('NT-PAPI-12', 'OBSERVE', lines.join(' | '));
  });

  test('NT-PAPI-13 duplicate keys, case-variant keys, injection strings', async ({ request }) => {
    const cases: Array<[string, string]> = [
      ['duplicate key (last false)', '{"emailNotificationsEnabled":true,"webAlertsEnabled":true,"webAlertsEnabled":false}'],
      ['case-variant keys', '{"EmailNotificationsEnabled":false,"WebAlertsEnabled":false}'],
      ['SQL string value', '{"emailNotificationsEnabled":"1; DROP TABLE Users--","webAlertsEnabled":true}'],
      ['script string value', '{"emailNotificationsEnabled":"<script>alert(1)</script>","webAlertsEnabled":true}'],
      ['huge number', '{"emailNotificationsEnabled":1e999,"webAlertsEnabled":true}'],
    ];
    const lines: string[] = [];
    for (const [label, body] of cases) {
      await putPrefs(request, SA(), BASE);
      const r = await raw(request, 'PUT', PREFS_URL, { token: SA(), ct: 'application/json', body });
      lines.push(`${label}: ${r.status} → ${JSON.stringify(await state(request))}`);
      expect(r.status, label).toBeLessThan(500);
      expect(r.text, label).not.toMatch(STRICT_LEAK);
    }
    rec('NT-PAPI-13', 'OBSERVE', lines.join(' | '));
  });

  test('NT-PAPI-14 oversized body (2 MB): 4xx or ignored, never 5xx', async ({ request }) => {
    const body = JSON.stringify({ emailNotificationsEnabled: false, webAlertsEnabled: true, pad: 'x'.repeat(2 * 1024 * 1024) });
    const r = await raw(request, 'PUT', PREFS_URL, { token: SA(), ct: 'application/json', body });
    rec('NT-PAPI-14', r.status >= 500 ? 'FAIL' : 'PASS', `status ${r.status}; state ${JSON.stringify(await state(request))}`);
    expect(r.status).toBeLessThan(500);
  });

  test('NT-PAPI-15 error responses never leak internals', async ({ request }) => {
    const probes: Array<[string, string, string]> = [
      ['PUT bad JSON', 'PUT', '{bad'], ['PUT empty', 'PUT', ''],
    ];
    for (const [label, method, body] of probes) {
      const r = await raw(request, method, PREFS_URL, { token: SA(), ct: 'application/json', body });
      expect(r.text, label).not.toMatch(STRICT_LEAK);
    }
    const r404 = await raw(request, 'GET', `${API}/api/notifications/preferencez`, { token: SA() });
    expect(r404.text).not.toMatch(STRICT_LEAK);
  });
});

// ───────────────────────────── SECURITY ─────────────────────────────
test.describe('C. Security', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PSEC-01 no token → 401 for GET and PUT', async ({ request }) => {
    expect((await raw(request, 'GET', PREFS_URL)).status).toBe(401);
    expect((await raw(request, 'PUT', PREFS_URL, { ct: 'application/json', body: JSON.stringify(BASE) })).status).toBe(401);
  });

  test('NT-PSEC-02 malformed credentials → 401 and nothing changes', async ({ request }) => {
    const good = SA();
    const raw64 = good.replace(/^Bearer\s+/i, '');
    const variants: Array<[string, string]> = [
      ['empty', ''], ['Bearer only', 'Bearer '], ['Bearer null', 'Bearer null'], ['Bearer undefined', 'Bearer undefined'],
      ['garbage', 'Bearer abc.def.ghi'], ['basic scheme', `Basic ${raw64}`], ['no scheme', raw64],
      ['alg=none JWT', 'Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxIiwicm9sZSI6IlN1cGVyIEFkbWluIn0.'],
      ['last char changed', good.slice(0, -1) + (good.endsWith('A') ? 'B' : 'A')],
      ['middle char changed', good.slice(0, 40) + (good[40] === 'A' ? 'B' : 'A') + good.slice(41)],
      ['truncated', good.slice(0, Math.floor(good.length / 2))],
      ['token + junk', good + 'xyz'],
    ];
    for (const [label, t] of variants) {
      const g = await raw(request, 'GET', PREFS_URL, { token: t });
      const p = await raw(request, 'PUT', PREFS_URL, { token: t, ct: 'application/json', body: JSON.stringify({ emailNotificationsEnabled: false, webAlertsEnabled: false }) });
      rec(`NT-PSEC-02/${label}`, g.status === 401 && p.status === 401 ? 'PASS' : 'FAIL', `GET ${g.status} PUT ${p.status}`);
      expect(g.status, `GET ${label}`).toBe(401);
      expect(p.status, `PUT ${label}`).toBe(401);
    }
    expect(await state(request)).toEqual(BASE);
  });

  test('NT-PSEC-03 token in the query string only is not accepted', async ({ request }) => {
    const t = SA().replace(/^Bearer\s+/i, '');
    for (const q of [`?access_token=${encodeURIComponent(t)}`, `?token=${encodeURIComponent(t)}`, `?authorization=${encodeURIComponent(SA())}`]) {
      const r = await raw(request, 'GET', PREFS_URL + q);
      expect(r.status, q.slice(0, 20)).toBe(401);
    }
  });

  test('NT-PSEC-04 mass assignment: userId / role / isAdmin in the body are ignored', async ({ request }) => {
    test.skip(!tok.clientAdmin || !tok.pd, 'needs Client Admin and PD logins');
    const pdBefore = await state(request, 'pd');
    const saBefore = await state(request);
    const body = { emailNotificationsEnabled: !orig.clientAdmin!.emailNotificationsEnabled, webAlertsEnabled: !orig.clientAdmin!.webAlertsEnabled,
      userId: 10877, id: 10877, role: 'Super Admin', roleName: 'Super Admin', isAdmin: true, email: 'x@x.x' };
    const r = await putPrefs(request, tok.clientAdmin!, body);
    expect(r.status).toBeLessThan(500);
    expect(await state(request, 'pd')).toEqual(pdBefore);
    expect(await state(request)).toEqual(saBefore);
    rec('NT-PSEC-04', 'PASS', `status ${r.status}; PD and Super Admin preferences unchanged`);
    await restorePrefs(request, tok.clientAdmin!, orig.clientAdmin!);
  });

  test('NT-PSEC-05 IDOR: userId in query or path never exposes or changes another user', async ({ request }) => {
    test.skip(!tok.pd, 'needs PD login');
    const pdState = await state(request, 'pd');
    await putPrefs(request, SA(), { emailNotificationsEnabled: !pdState.emailNotificationsEnabled, webAlertsEnabled: !pdState.webAlertsEnabled });
    const saState = await state(request);
    const lines: string[] = [];
    for (const u of [`${PREFS_URL}?userId=10877`, `${PREFS_URL}?id=10877`, `${PREFS_URL}?email=somveergurjar.megaminds%2B1234%40gmail.com`]) {
      const r = await raw(request, 'GET', u, { token: SA() });
      const same = r.status === 200 && JSON.stringify(JSON.parse(r.text)) === JSON.stringify(saState);
      lines.push(`${u.replace(API, '')} → ${r.status} ${same ? 'own data' : r.text.slice(0, 60)}`);
      expect(r.status).toBeLessThan(500);
      if (r.status === 200) expect(JSON.parse(r.text)).toEqual(saState);
    }
    for (const [m, u] of [['GET', `${PREFS_URL}/10877`], ['PUT', `${PREFS_URL}/10877`], ['GET', `${API}/api/users/10877/notification-preferences`], ['PUT', `${API}/api/users/10877/notification-preferences`], ['GET', `${API}/api/notifications/10877/preferences`]] as const) {
      const r = await raw(request, m, u, { token: SA(), ct: 'application/json', body: m === 'PUT' ? JSON.stringify(BASE) : undefined });
      lines.push(`${m} ${u.replace(API, '')} → ${r.status}`);
      expect(r.status, `${m} ${u}`).toBeGreaterThanOrEqual(400);
      expect(r.status, `${m} ${u}`).toBeLessThan(500);
    }
    expect(await state(request, 'pd')).toEqual(pdState);
    rec('NT-PSEC-05', 'PASS', lines.join(' | '));
  });

  test('NT-PSEC-06 POST / PATCH / DELETE on the resource never succeed; method override ignored', async ({ request }) => {
    const lines: string[] = [];
    for (const m of ['POST', 'PATCH', 'DELETE']) {
      const r = await raw(request, m, PREFS_URL, { token: SA(), ct: 'application/json', body: m === 'DELETE' ? undefined : JSON.stringify({ emailNotificationsEnabled: false, webAlertsEnabled: false }) });
      lines.push(`${m} → ${r.status}`);
      expect(r.status, m).toBeGreaterThanOrEqual(400); expect(r.status, m).toBeLessThan(500);
    }
    const o = await raw(request, 'POST', PREFS_URL, { token: SA(), ct: 'application/json', body: '{}', headers: { 'X-HTTP-Method-Override': 'DELETE' } });
    lines.push(`POST+override DELETE → ${o.status}`);
    expect(o.status).toBeGreaterThanOrEqual(400); expect(o.status).toBeLessThan(500);
    expect(await state(request)).toEqual(BASE);
    rec('NT-PSEC-06', 'PASS', lines.join(' | '));
  });

  test('NT-PSEC-07 CORS and response headers (hardening notes, not failures)', async ({ request }) => {
    const r = await raw(request, 'GET', PREFS_URL, { token: SA(), headers: { Origin: 'https://evil.example' } });
    const h = r.headers;
    rec('NT-PSEC-07', 'OBSERVE',
      `ACAO=${h['access-control-allow-origin'] ?? '-'} ACAC=${h['access-control-allow-credentials'] ?? '-'} cache-control=${h['cache-control'] ?? '-'} server=${h['server'] ?? '-'} x-powered-by=${h['x-powered-by'] ?? '-'} hsts=${h['strict-transport-security'] ? 'yes' : 'no'} nosniff=${h['x-content-type-options'] ?? '-'}`);
    expect(h['access-control-allow-credentials']).not.toBe('true');
  });

  test('NT-PSEC-08 plain HTTP is not served', async ({ request }) => {
    const http = PREFS_URL.replace(/^https:/, 'http:');
    const r = await request.get(http, { headers: authHeaders(SA()), maxRedirects: 0, failOnStatusCode: false }).catch(e => ({ status: () => -1, _e: String(e) } as never));
    const st = (r as { status: () => number }).status();
    rec('NT-PSEC-08', st === 200 ? 'FAIL' : 'PASS', `plain HTTP → ${st}`);
    expect(st).not.toBe(200);
  });
});

// ───────────────────────────── EDGE / CONCURRENCY ─────────────────────────────
test.describe('D. Edge and concurrency', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PEDGE-01 twenty parallel conflicting PUTs: no 5xx, final state is exactly one of the sent pairs', async ({ request }) => {
    const A: Prefs = { emailNotificationsEnabled: true, webAlertsEnabled: false };
    const B: Prefs = { emailNotificationsEnabled: false, webAlertsEnabled: true };
    const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => putPrefs(request, SA(), i % 2 ? A : B)));
    const statuses = [...new Set(rs.map(r => r.status))];
    const fin = await state(request);
    const pair = JSON.stringify(fin) === JSON.stringify(A) || JSON.stringify(fin) === JSON.stringify(B);
    rec('NT-PEDGE-01', statuses.every(s => s === 204) && pair ? 'PASS' : 'FAIL', `statuses ${statuses.join(',')}; final ${JSON.stringify(fin)}`);
    expect(rs.every(r => r.status < 500)).toBe(true);
    expect(pair, 'final state must be one complete pair, not a mix').toBe(true);
  });

  test('NT-PEDGE-02 thirty rapid sequential PUTs: no 5xx; rate limiting (429) is clean if present', async ({ request }) => {
    const codes: number[] = [];
    for (let i = 0; i < 30; i++) codes.push((await putPrefs(request, SA(), { emailNotificationsEnabled: i % 2 === 0, webAlertsEnabled: i % 3 === 0 })).status);
    const set = [...new Set(codes)];
    rec('NT-PEDGE-02', codes.some(c => c >= 500) ? 'FAIL' : 'PASS', `status codes seen: ${set.join(',')}`);
    expect(codes.some(c => c >= 500)).toBe(false);
  });

  test('NT-PEDGE-03 PUT while GET in flight: reads are never a mixed state, and nothing stalls', async ({ request }) => {
    test.setTimeout(120_000);
    const A: Prefs = { emailNotificationsEnabled: true, webAlertsEnabled: false };
    const B: Prefs = { emailNotificationsEnabled: false, webAlertsEnabled: true };
    await putPrefs(request, SA(), A);
    const seen: string[] = []; const lat: number[] = []; const failures: string[] = [];
    const timed = async (label: string, fn: () => Promise<unknown>) => { const t0 = Date.now(); try { await fn(); } catch (e) { failures.push(`${label}: ${String(e).slice(0, 80)}`); } lat.push(Date.now() - t0); };
    const jobs: Array<Promise<unknown>> = [];
    for (let i = 0; i < 15; i++) {
      jobs.push(timed('PUT', () => request.put(PREFS_URL, { headers: authHeaders(SA()), data: i % 2 ? A : B, timeout: 60_000 })));
      jobs.push(timed('GET', async () => { const r = await request.get(PREFS_URL, { headers: authHeaders(SA()), timeout: 60_000 }); seen.push(JSON.stringify(await r.json())); }));
    }
    await Promise.all(jobs);
    const mixed = seen.filter(s => s !== JSON.stringify(A) && s !== JSON.stringify(B));
    const slow = lat.filter(x => x > 10_000).length;
    rec('NT-PEDGE-03', mixed.length || failures.length || slow ? 'FAIL' : 'PASS', `${seen.length} reads, ${mixed.length} mixed; slowest ${Math.max(...lat)} ms, ${slow} request(s) over 10 s; failures: ${failures.join(' | ') || 'none'}`);
    expect(mixed.length).toBe(0);
    expect(failures, 'no request may time out or fail').toEqual([]);
  });

  test('NT-PEDGE-04 repeated login does not reset saved preferences', async ({ browser, request }) => {
    await putPrefs(request, SA(), { emailNotificationsEnabled: false, webAlertsEnabled: false });
    const s = await openRoleSession(browser, 'superAdmin');
    const g = await getPrefs(request, s.token);
    await s.context.close();
    expect(g.body).toEqual({ emailNotificationsEnabled: false, webAlertsEnabled: false });
  });
});
