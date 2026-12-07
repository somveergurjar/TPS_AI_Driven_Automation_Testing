/**
 * Expert Categories — security pass (API + audit-log integrity).
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-security.spec.ts --project=chromium --workers=1 --reporter=line
 * Writes only to its own "QAEC <run>" records. Audit-log tamper probes use a non-existent id so no real row can be touched.
 * Prints  RESULT | SEC-xx | PASS/FAIL/OBSERVE | note  and a VERDICT line.
 */
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { hasCreds, loginAs, RoleName } from '../support/loginFlow';
import { rec } from '../support/scratch';
import { BASE, nm, Tracker, list, flatten, verdict } from './helpers';

test.describe.configure({ mode: 'serial' });
let fails = 0;
const check = (id: string, ok: boolean, note: string) => { if (!ok) fails++; rec(id, ok ? 'PASS' : 'FAIL', note); };
const observe = (id: string, note: string) => rec(id, 'OBSERVE', note);
const T = new Tracker();
let sa: Awaited<ReturnType<typeof apiAs>>;
let api: Api;

test.beforeAll(async ({ browser }) => { sa = await apiAs(browser, 'superAdmin'); api = sa.api; });
test.afterAll(async () => { await T.cleanup(api); await sa.close(); verdict('Expert Categories security', fails); });

test('SEC-A: non-admin roles cannot update or delete', { tag: ['@regression', '@expert_categories'] }, async ({ browser }) => {
  test.setTimeout(420000);
  const victim = await T.create(api, nm('SecVictim'));
  const roles: RoleName[] = ['engineer', 'pd', 'clientAdmin', 'external', 'affiliate'];
  for (const role of roles) {
    if (!hasCreds(role)) { observe(`SEC-A-${role}`, 'no credentials, skipped'); continue; }
    let ra: Awaited<ReturnType<typeof apiAs>> | undefined;
    try {
      ra = await apiAs(browser, role);
      const put = await ra.api.write('PUT', `${BASE}/${victim.id}`, { name: nm(`HackedBy-${role}`) }, `role probe: ${role} tries to rename an own QAEC record`);
      const del = await ra.api.write('DELETE', `${BASE}/${victim.id}`, undefined, `role probe: ${role} tries to delete an own QAEC record`);
      const still = flatten(await list(api)).find(c => c.id === victim.id);
      check(`SEC-A-${role}`, [401, 403].includes(put.status) && [401, 403].includes(del.status) && still?.name === nm('SecVictim'),
        `${role}: PUT -> ${put.status}, DELETE -> ${del.status}, record unchanged=${still?.name === nm('SecVictim')}`);
      const aud = await ra.api.get('/api/auditlog', { fromDate: '2026-11-16', toDate: '2026-11-16', lastId: 0, pageSize: 5 });
      observe(`SEC-A-${role}-audit`, `reads /api/auditlog -> ${aud.status}`);
    } catch (e: any) { observe(`SEC-A-${role}`, `login/probe failed: ${String(e.message).slice(0, 90)}`); }
    finally { await ra?.close(); }
  }
});

test('SEC-B: input handling, mass assignment, re-parenting', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  // mass assignment
  const seedBefore = flatten(await list(api)).find(c => c.id === 1)!;
  const m = await api.write('POST', BASE, { name: nm('SecMass'), parentCategoryId: null, id: 1, usageCount: 99, subCategories: [{ id: 7, name: 'x' }], isDeleted: true, createdBy: 1 }, 'mass-assignment probe on a new own record');
  T.add(m.body?.id);
  const after = flatten(await list(api));
  const created = after.find(c => c.id === m.body?.id);
  const seedAfter = after.find(c => c.id === 1)!;
  check('SEC-B01', m.ok && m.body?.id !== 1 && created?.usageCount === 0 && created.subCategories.length === 0 && seedAfter.name === seedBefore.name,
    `extra fields (id, usageCount, subCategories, isDeleted) ignored: new id ${m.body?.id}, usageCount ${created?.usageCount}, seed id 1 unchanged=${seedAfter.name === seedBefore.name}`);

  // re-parenting through PUT
  const p1 = await T.create(api, nm('SecP1')); const p2 = await T.create(api, nm('SecP2'));
  const kid = await T.create(api, nm('SecKid'), p1.id);
  const r1 = await api.write('PUT', `${BASE}/${p2.id}`, { name: nm('SecP2'), parentCategoryId: kid.id }, 'probe: PUT tries to make a top-level a child of its sibling sub-category (3 levels)');
  const r2 = await api.write('PUT', `${BASE}/${p1.id}`, { name: nm('SecP1'), parentCategoryId: kid.id }, 'probe: PUT tries to make a parent a child of its own child (cycle)');
  const r3 = await api.write('PUT', `${BASE}/${p1.id}`, { name: nm('SecP1'), parentCategoryId: p1.id }, 'probe: PUT tries to make a category its own parent');
  const tree = await list(api);
  const depthOk = tree.every(c => c.subCategories.every(s => s.subCategories.length === 0));
  const stillThere = flatten(tree).filter(c => [p1.id, p2.id, kid.id].includes(c.id as number)).length === 3;
  check('SEC-B02', depthOk && stillThere, `re-parent via PUT: to-sibling-sub -> ${r1.status}, parent-under-own-child -> ${r2.status}, self-parent -> ${r3.status}; tree still 2 levels and nothing lost (${depthOk && stillThere})`);

  // content types + oversize + malformed json
  const hdr = { authorization: sa.token };
  const raw = async (ct: string, data: any) => (await sa.context.request.fetch(`${ENV.apiUrl}${BASE}`, { method: 'POST', headers: { ...hdr, 'content-type': ct }, data })).status();
  const s1 = await raw('text/plain', '{"name":"QAEC text plain"}');
  const s2 = await raw('application/x-www-form-urlencoded', 'name=QAEC+form');
  const s3 = await raw('application/xml', '<c><name>QAEC xml</name></c>');
  const s4 = await raw('application/json', '{"name": "unterminated');
  check('SEC-B03', [s1, s2, s3, s4].every(s => s >= 400 && s < 500), `wrong content types / broken JSON all refused with 4xx: text/plain ${s1}, form ${s2}, xml ${s3}, bad json ${s4}`);
  const big = await api.write('POST', BASE, { name: 'A'.repeat(2_000_000) }, 'oversize body probe (2 MB name, expected refusal)');
  check('SEC-B04', big.status >= 400 && big.status < 500, `2 MB name -> ${big.status} (must be 4xx, never 500, never stored)`);
  if (big.ok) T.add(big.body?.id);
});

test('SEC-C: headers, CORS, token, error leakage, rate limit', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  const url = `${ENV.apiUrl}${BASE}`;
  const g = await sa.context.request.get(url, { headers: { authorization: sa.token } });
  const h = g.headers();
  const want = ['strict-transport-security', 'x-content-type-options', 'cache-control', 'content-security-policy', 'x-frame-options', 'referrer-policy'];
  observe('SEC-C01', `security headers on the API: ${want.map(k => `${k}=${h[k] ?? 'MISSING'}`).join(' | ')}`);
  observe('SEC-C02', `server disclosure: server=${h['server'] ?? '-'} x-powered-by=${h['x-powered-by'] ?? '-'} x-aspnet-version=${h['x-aspnet-version'] ?? '-'}`);
  check('SEC-C03', !!h['strict-transport-security'] && h['x-content-type-options'] === 'nosniff', `HSTS present=${!!h['strict-transport-security']}, nosniff=${h['x-content-type-options'] === 'nosniff'}`);
  check('SEC-C04', !/public/i.test(h['cache-control'] ?? '') , `list response is not publicly cacheable (cache-control: ${h['cache-control'] ?? 'none'})`);

  const evil = 'https://evil.example';
  const pre = await sa.context.request.fetch(url, { method: 'OPTIONS', headers: { origin: evil, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' } });
  const aco = pre.headers()['access-control-allow-origin'];
  check('SEC-C05', aco !== evil && aco !== '*', `CORS preflight from ${evil}: allow-origin=${aco ?? 'none'} (must not reflect an unknown origin)`);

  // tampered token
  const t = sa.token;
  const flip = t.slice(0, -2) + (t.slice(-2) === 'xx' ? 'yy' : 'xx');
  const tamp = await new Api(sa.context.request, flip).get(BASE);
  check('SEC-C06', tamp.status === 401, `token with changed signature -> ${tamp.status}`);
  const noScheme = await new Api(sa.context.request, t.replace(/^Bearer\s+/i, '')).get(BASE);
  observe('SEC-C07', `token sent without the "Bearer" scheme -> ${noScheme.status}`);

  // error leakage
  const bad1 = await api.write('POST', BASE, { name: 12345 }, 'error-leak probe: wrong type');
  const bad2 = await api.write('POST', BASE, '{"name": "x', 'error-leak probe: broken json');
  const txt = bad1.text + bad2.text;
  const leaks = [/System\.[A-Za-z`0-9.]+/.exec(txt)?.[0], /LineNumber/.exec(txt)?.[0], /BytePositionInLine/.exec(txt)?.[0], /\bat [A-Z][\w.]+\(/.exec(txt)?.[0]].filter(Boolean);
  observe('SEC-C08b', `400 body keeps a traceId for support: ${/traceId/.test(txt)} (fine, it is a correlation id, not an internal)`);
  check('SEC-C08', leaks.length === 0, `400 bodies expose framework internals: ${leaks.join(', ') || 'none'} (e.g. "System.Nullable\`1[System.Int64]", "LineNumber/BytePositionInLine")`);

  // rate limit: 120 parallel reads
  const burst: any[] = await Promise.all(Array.from({ length: 120 }, () => sa.api.get(BASE).catch(() => ({ status: 0, ok: false }))));
  const r429 = burst.filter(r => r.status === 429).length;
  observe('SEC-C09', `120 parallel authenticated GETs: ${burst.filter(r => r.ok).length} OK, ${burst.filter(r => r.status === 0).length} timed out at 10 s, ${r429} throttled (429). 0 throttled means no rate limiting is visible`);
  const loginBurst = await Promise.all(Array.from({ length: 12 }, () => sa.context.request.post(`${ENV.apiUrl}/api/auth/login`, { data: { email: 'qa.no.such.user@example.invalid', password: 'wrong-password-qa' } })));
  const lc = [...new Set(loginBurst.map(r => r.status()))].join(',');
  observe('SEC-C10', `12 rapid wrong-password logins for a non-existent user -> statuses {${lc}} (no 429/lockout = brute force is not throttled)`);
});

test('SEC-D: audit-log integrity', { tag: ['@regression', '@expert_categories'] }, async ({ browser }) => {
  test.setTimeout(240000);
  const ghost = '/api/auditlog/999999999';
  const put = await api.write('PUT', ghost, { module: 'x' }, 'tamper probe on a NON-EXISTENT audit id (expect 404/405)');
  const del = await api.write('DELETE', ghost, undefined, 'tamper probe on a NON-EXISTENT audit id (expect 404/405)');
  const post = await api.write('POST', '/api/auditlog', { module: 'Expert Categories', entity: 'forged', actionType: 'Delete' }, 'forge probe: POST a fake audit row (expect 404/405)');
  const forged = (await api.get('/api/auditlog', { fromDate: new Date().toISOString().slice(0, 10), toDate: new Date().toISOString().slice(0, 10), lastId: 0, pageSize: 200 })).body?.items?.some((x: any) => x.entity === 'forged');
  check('SEC-D01', [404, 405, 403].includes(put.status) && [404, 405, 403].includes(del.status) && [404, 405, 403].includes(post.status) && !forged,
    `audit rows cannot be edited, deleted or forged through the API: PUT ${put.status}, DELETE ${del.status}, POST ${post.status}, forged row present=${!!forged}`);

  // actor cannot be spoofed: the logged user must be the token owner
  const r = await T.create(api, nm('SecActor'));
  await new Promise(x => setTimeout(x, 2500));
  const day = new Date().toISOString().slice(0, 10);
  const rows = (await api.get('/api/auditlog', { fromDate: day, toDate: day, lastId: 0, pageSize: 200 })).body?.items ?? [];
  const row = rows.find((x: any) => x.entity === nm('SecActor'));
  check('SEC-D02', !!row && row.userId === 10783 && /SG_USER_ADMIN/.test(row.userName), `audit row for my create carries the real actor (userId ${row?.userId}, ${row?.userName}) and a server timestamp ${row?.createdAt}`);

  // stored-XSS in the audit page: a markup name is rendered as text
  const X = `<img src=x onerror=alert(1)> ${nm('SecXss')}`.slice(0, 100);
  const x = await T.create(api, X);
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  let dialogs = 0; p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
  await loginAs(p, 'superAdmin');
  await p.goto(`${ENV.baseUrl}/audit-log`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(6000);
  const injected = await p.locator('img[src="x"]').count();
  const shown = (await p.locator('body').innerText()).includes('SecXss');
  check('SEC-D03', dialogs === 0 && injected === 0, `markup in a category name is shown as text on the Audit Log page: alerts=${dialogs}, injected <img>=${injected}, row visible=${shown}`);
  await ctx.close();
  void x; void r;
});
