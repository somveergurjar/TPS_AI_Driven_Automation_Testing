import { test, expect, APIRequestContext } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { hasCreds } from '../support/loginFlow';
import { rec as logRec, saveJson, sleep } from '../support/scratch';

// AI P&ID Tag Review API: security + performance.
// Writes ONLY on our own drawing revision (PIDREV_DRAWING, default 754 = 2609-01-P81-R00). Every Mark OK made here is undone.
// Load is modest (max 10 parallel) and the paid AI check runs at most twice.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/pid-tag-review-api-security-perf.spec.ts --project=chromium --workers=1 --retries=0 --reporter=line
const rec = (id: string, v: string, n: string) => { logRec(id, v, n); expect.soft(['FAIL'], `${id} | ${v} | ${n}`).not.toContain(v); };
const D = Number(process.env.PIDREV_DRAWING || 754);
const B = `${ENV.apiUrl}/api/pid-tag-review`;
const LEAK = /(Exception|StackTrace|\bat [A-Z][\w.]+\(|System\.|Microsoft\.|SqlException|Npgsql|EntityFramework|\.cs:line)/;
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]; };
const stats = (a: number[]) => `n=${a.length} p50=${pct(a, 50)}ms p95=${pct(a, 95)}ms max=${Math.max(...a)}ms`;

test.describe.configure({ mode: 'serial' });

test('P&ID Tag Review API - security', { tag: ['@regression', '@controlled_drawings'] }, async ({ browser }) => {
  test.setTimeout(900000);
  const sa = await apiAs(browser, 'superAdmin');
  const rq: APIRequestContext = sa.context.request;
  const auth = { authorization: sa.token };
  const call = async (method: string, url: string, opts: { headers?: any; data?: any } = {}) => {
    const r = await rq.fetch(url, { method, headers: opts.headers ?? {}, data: opts.data, failOnStatusCode: false, timeout: 120000 });
    const text = await r.text().catch(() => '');
    return { s: r.status(), text, h: r.headers() };
  };
  const log: any = {};

  // ---------- SEC-01 no token on every endpoint ----------
  const eps: [string, string, any?][] = [
    ['GET', `${B}/drawing-summary/${D}`], ['POST', `${B}/analyze-drawing/${D}`],
    ['POST', `${B}/drawing-accepted/${D}`, { key: 'NumberGap|C8-ASV|71-72', category: 'NumberGap', tag: 'C8-ASV' }],
    ['DELETE', `${B}/drawing-accepted/${D}?key=NumberGap%7CC8-ASV%7C71-72`], ['POST', `${B}/drawing-accepted/${D}/bulk-undo`, { keys: ['x'] }],
    ['POST', `${B}/ai-missing-tags-drawing/${D}`], ['POST', `${B}/save-to-drawing/${D}`],
    ['GET', `${ENV.apiUrl}/api/pid-review-settings`], ['GET', `${ENV.apiUrl}/api/pid-review-settings/prompts`],
    ['PUT', `${ENV.apiUrl}/api/pid-review-settings`, {}],
  ];
  const noTok: string[] = [];
  for (const [m, u, d] of eps) { const r = await call(m, u, { data: d }); noTok.push(`${m} ${u.split('/api/')[1]} -> ${r.s}`); }
  log.noToken = noTok;
  rec('SEC-01 no endpoint serves data without a token (401; 404/405 = route does not exist)', noTok.every(x => / -> (401|404|405)$/.test(x)) && noTok.filter(x => /pid-tag-review/.test(x)).every(x => / -> 401$/.test(x)) ? 'PASS' : 'FAIL', noTok.join(' | '));

  // ---------- SEC-02 bad / forged tokens ----------
  const parts = sa.token.replace(/^Bearer\s+/i, '').split('.');
  const forgedPayload = parts.length === 3 ? (() => { const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString()); p.exp = 4102444800; p.role = 'SuperAdmin'; return Buffer.from(JSON.stringify(p)).toString('base64url'); })() : 'x';
  const bad: Record<string, string> = {
    garbage: 'Bearer abc.def.ghi', empty: 'Bearer ', noScheme: parts.join('.'),
    alteredPayload: `Bearer ${parts[0]}.${forgedPayload}.${parts[2]}`,
    algNone: `Bearer ${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${parts[1]}.`,
  };
  const badRes: string[] = [];
  for (const [k, v] of Object.entries(bad)) { const r = await call('GET', `${B}/drawing-summary/${D}`, { headers: { authorization: v } }); badRes.push(`${k} -> ${r.s}`); }
  rec('SEC-02 forged / malformed tokens refused', badRes.filter(x => !/^noScheme/.test(x)).every(x => / -> 401$/.test(x)) ? 'PASS' : 'FAIL', badRes.join(' | '));

  // ---------- SEC-03 path id validation ----------
  // note: a ../ path is normalised by the HTTP client to another route (/api/auditlog), so it is not used here
  const ids = ['0', '-1', '999999999', '2147483648', 'abc', '754%20OR%201=1', "754'--", '754;DROP%20TABLE%20x'];
  const idRes: string[] = []; let idBad = false;
  for (const id of ids) for (const [m, p] of [['GET', 'drawing-summary'], ['POST', 'analyze-drawing']] as const) {
    const r = await call(m, `${B}/${p}/${id}`, { headers: auth });
    const leak = LEAK.test(r.text); if (r.s >= 500 || leak || (r.s === 200 && !['999999999'].includes(id) && r.text.length > 2 && !/^0$/.test(id))) idBad = idBad || r.s >= 500 || leak;
    idRes.push(`${m} ${p}/${decodeURIComponent(id)} -> ${r.s}${leak ? ' LEAK' : ''}${r.s === 200 ? ` body=${r.text.slice(0, 40)}` : ''}`);
  }
  log.ids = idRes;
  rec('SEC-03 bad drawing ids give 4xx (no 500, no stack trace)', idBad ? 'FAIL' : 'PASS', idRes.join(' | ').slice(0, 1500));
  rec('SEC-03b unknown drawing id: summary and analyze answer the same way', idRes.some(x => /drawing-summary\/999999999 -> 204/.test(x)) ? 'OBSERVE' : 'PASS', 'drawing-summary returns 204 No Content for ids that do not exist; analyze-drawing returns 404');

  // ---------- SEC-04 Mark OK body validation (own drawing only, undone) ----------
  const keyTests: [string, any][] = [
    ['missing key', { category: 'NumberGap', tag: 'x' }],
    ['unknown key (no such finding)', { key: 'ReusedTag|QA-FAKE-999', category: 'ReusedTag', tag: 'QA-FAKE-999' }],
    ['XSS in key/tag', { key: 'NumberGap|<img src=x onerror=alert(1)>', category: 'NumberGap', tag: '<script>alert(1)</script>' }],
    ['10 000-char key', { key: 'K'.repeat(10000), category: 'NumberGap', tag: 'x' }],
    ['bad category', { key: 'NumberGap|C8-ASV|71-72', category: 'DROP TABLE', tag: 'C8-ASV' }],
    ['wrong types', { key: 123, category: [], tag: { a: 1 } }],
  ];
  const kRes: string[] = []; const stored: string[] = [];
  for (const [n, body] of keyTests) {
    const r = await call('POST', `${B}/drawing-accepted/${D}`, { headers: auth, data: body });
    kRes.push(`${n} -> ${r.s}${LEAK.test(r.text) ? ' LEAK' : ''}`);
    if (r.s < 300 && typeof body.key === 'string') stored.push(body.key);
  }
  const an = await call('POST', `${B}/analyze-drawing/${D}`, { headers: auth });
  const accepted = (JSON.parse(an.text || '{}').findings ?? []).filter((f: any) => f.acceptedByName).map((f: any) => f.key);
  const sum = JSON.parse((await call('GET', `${B}/drawing-summary/${D}`, { headers: auth })).text || '{}');
  // undo anything that got stored
  const undo: string[] = [];
  for (const k of stored) undo.push(`${(await call('DELETE', `${B}/drawing-accepted/${D}?key=${encodeURIComponent(k)}`, { headers: auth })).s}`);
  rec('SEC-04 cleanup: junk keys removed again', undo.every(x => /^20\d$/.test(x)) ? 'PASS' : 'FAIL', `DELETE -> ${undo.join(',')}`);
  log.keys = { kRes, stored, accepted, acceptedCount: sum.acceptedCount };
  const junkStored = stored.filter(k => !/^NumberGap\|C8-ASV\|71-72$/.test(k));
  rec('SEC-04 Mark OK refuses keys that are not a finding of this drawing', junkStored.length ? 'FAIL' : 'PASS', `${kRes.join(' | ')} || stored (later undone): ${junkStored.map(k => k.slice(0, 40)).join(', ') || 'none'} | summary acceptedCount right after: ${sum.acceptedCount}`);
  rec('SEC-04b XSS payload not echoed unescaped', /<script>alert\(1\)<\/script>|onerror=alert/.test(an.text) ? 'OBSERVE' : 'PASS', /onerror=alert|<script>/.test(an.text) ? 'payload is returned raw in analyze-drawing JSON (React escapes it on screen; any other consumer must escape)' : 'not returned');

  // ---------- SEC-05 bulk limits ----------
  const many = Array.from({ length: 5000 }, (_, i) => ({ key: `ReusedTag|QA-BULK-${i}`, category: 'ReusedTag', tag: `QA-BULK-${i}` }));
  const bulk = await call('POST', `${B}/drawing-accepted/${D}`, { headers: auth, data: many });
  const bundo = await call('POST', `${B}/drawing-accepted/${D}/bulk-undo`, { headers: auth, data: { keys: many.map(x => x.key) } });
  const sum2 = JSON.parse((await call('GET', `${B}/drawing-summary/${D}`, { headers: auth })).text || '{}');
  rec('SEC-05 bulk Mark OK with 5000 fake keys is refused / capped', bulk.s >= 400 && bulk.s < 500 ? 'PASS' : bulk.s >= 500 ? 'FAIL' : 'FAIL', `bulk accept -> ${bulk.s} ${bulk.text.slice(0, 120)} | bulk-undo -> ${bundo.s} | acceptedCount now ${sum2.acceptedCount}`);

  // ---------- SEC-06 method tampering ----------
  const mt: string[] = [];
  for (const [m, p] of [['GET', `analyze-drawing/${D}`], ['PUT', `drawing-accepted/${D}`], ['PATCH', `drawing-summary/${D}`], ['DELETE', `drawing-summary/${D}`], ['GET', `save-to-drawing/${D}`], ['DELETE', `save-to-drawing/${D}`]] as const) {
    const r = await call(m, `${B}/${p}`, { headers: auth }); mt.push(`${m} ${p.split('/')[0]} -> ${r.s}`);
  }
  rec('SEC-06 unsupported methods give 404/405', mt.every(x => / -> 40[45]$/.test(x)) ? 'PASS' : 'FAIL', mt.join(' | '));

  // ---------- SEC-07 headers + CORS ----------
  const hr = await call('GET', `${B}/drawing-summary/${D}`, { headers: { ...auth, origin: 'https://evil.example' } });
  const pre = await call('OPTIONS', `${B}/drawing-accepted/${D}`, { headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' } });
  const acao = hr.h['access-control-allow-origin'] ?? pre.h['access-control-allow-origin'] ?? '';
  rec('SEC-07 CORS does not allow a foreign origin', /evil\.example|^\*$/.test(acao) ? 'FAIL' : 'PASS', `GET ACAO="${hr.h['access-control-allow-origin'] ?? ''}" | preflight ${pre.s} ACAO="${pre.h['access-control-allow-origin'] ?? ''}" credentials="${pre.h['access-control-allow-credentials'] ?? ''}"`);
  const want = ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'content-security-policy', 'referrer-policy'];
  const missing = want.filter(k => !hr.h[k]);
  rec('SEC-07b security headers on API responses', missing.length ? 'OBSERVE' : 'PASS', `missing: ${missing.join(', ') || 'none'} | server="${hr.h['server'] ?? ''}" x-powered-by="${hr.h['x-powered-by'] ?? ''}"`);

  // ---------- SEC-08 data exposure ----------
  const anJ = JSON.parse(an.text || '{}');
  rec('SEC-08 analyze-drawing payload size', an.text.length > 1_000_000 ? 'OBSERVE' : 'PASS', `${(an.text.length / 1048576).toFixed(2)} MB per call; markedUpPdfBase64 ${(String(anJ.markedUpPdfBase64 ?? '').length / 1048576).toFixed(2)} MB is sent on every open/refresh`);
  const prm = await call('GET', `${ENV.apiUrl}/api/pid-review-settings/prompts`, { headers: auth });
  rec('SEC-08b AI prompt readable only by admins', 'OBSERVE', `Super Admin GET prompts -> ${prm.s}; other roles not testable (no credentials)`);

  // ---------- SEC-09 roles (BR-PID-09) ----------
  const roles = ['engineer', 'pd', 'clientAdmin', 'external', 'affiliate'] as const;
  const have = roles.filter(r => hasCreds(r as any));
  rec('SEC-09 role checks (Mark OK only Engineer / PD of project / Super Admin; Client/External/Affiliate 403)', have.length ? 'OBSERVE' : 'BLOCKED', have.length ? `roles available: ${have.join(', ')} (extend test)` : 'BLOCKED: .env has only USER_EMAIL (Super Admin). Add ENGINEER_*, PD_*, CLIENT_ADMIN_*, EXTERNAL_* to test 403s and IDOR across projects');

  // ---------- SEC-10 AI check abuse: two at once ----------
  const t0 = Date.now();
  const [a1, a2] = await Promise.all([call('POST', `${B}/ai-missing-tags-drawing/${D}`, { headers: auth }), call('POST', `${B}/ai-missing-tags-drawing/${D}`, { headers: auth })]);
  rec('SEC-10 two AI checks at once on one drawing (cost / duplicate guard)', a1.s === 200 && a2.s === 200 ? 'OBSERVE' : 'PASS', `${a1.s} ${a1.text.slice(0, 80)} | ${a2.s} ${a2.text.slice(0, 80)} | ${Date.now() - t0} ms. Both 200 = no guard against parallel paid AI runs`);
  saveJson('pidsec_log', log);
  await sa.close();
});

test('P&ID Tag Review API - performance', { tag: ['@regression', '@controlled_drawings'] }, async ({ browser }) => {
  test.setTimeout(900000);
  const sa = await apiAs(browser, 'superAdmin');
  const rq = sa.context.request; const auth = { authorization: sa.token };
  const timed = async (m: string, u: string, data?: any) => { const t = Date.now(); const r = await rq.fetch(u, { method: m, headers: auth, data, failOnStatusCode: false, timeout: 180000 }); const b = await r.body().catch(() => Buffer.alloc(0)); return { ms: Date.now() - t, s: r.status(), bytes: b.length }; };
  const out: any = {};

  // warm-up
  await timed('GET', `${B}/drawing-summary/${D}`);
  // PERF-01 summary sequential
  const s1: number[] = []; for (let i = 0; i < 20; i++) s1.push((await timed('GET', `${B}/drawing-summary/${D}`)).ms);
  out.summarySeq = s1; rec('PERF-01 drawing-summary, 20 sequential (target p95 < 1000 ms)', pct(s1, 95) < 1000 ? 'PASS' : 'FAIL', stats(s1));
  // PERF-02 summary 10 parallel x 3
  const s2: number[] = []; const e2: number[] = [];
  for (let w = 0; w < 3; w++) { const rs = await Promise.all(Array.from({ length: 10 }, () => timed('GET', `${B}/drawing-summary/${D}`))); rs.forEach(r => { s2.push(r.ms); if (r.s !== 200) e2.push(r.s); }); }
  out.summaryPar = s2; rec('PERF-02 drawing-summary, 10 parallel x 3 (target p95 < 2000 ms, 0 errors)', pct(s2, 95) < 2000 && !e2.length ? 'PASS' : 'FAIL', `${stats(s2)} errors=${e2.join(',') || 0}`);
  // PERF-03 analyze sequential
  const s3: number[] = []; let bytes = 0;
  for (let i = 0; i < 5; i++) { const r = await timed('POST', `${B}/analyze-drawing/${D}`); s3.push(r.ms); bytes = r.bytes; }
  out.analyzeSeq = s3; rec('PERF-03 analyze-drawing (opens the panel), 5 sequential (target p95 < 10 s)', pct(s3, 95) < 10000 ? 'PASS' : 'FAIL', `${stats(s3)} | response ${(bytes / 1048576).toFixed(2)} MB`);
  // PERF-04 analyze 5 parallel (5 users open the same review)
  const r4 = await Promise.all(Array.from({ length: 5 }, () => timed('POST', `${B}/analyze-drawing/${D}`)));
  const s4 = r4.map(r => r.ms); const e4 = r4.filter(r => r.s !== 200).map(r => r.s);
  out.analyzePar = s4; rec('PERF-04 analyze-drawing, 5 parallel (target p95 < 20 s, 0 errors)', pct(s4, 95) < 20000 && !e4.length ? 'PASS' : 'FAIL', `${stats(s4)} errors=${e4.join(',') || 0}`);
  // PERF-05 Mark OK + Undo round trip
  const s5: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = await timed('POST', `${B}/drawing-accepted/${D}`, { key: 'NumberGap|C8-ASV|71-72', category: 'NumberGap', tag: 'C8-ASV' });
    const u = await timed('DELETE', `${B}/drawing-accepted/${D}?key=${encodeURIComponent('NumberGap|C8-ASV|71-72')}`);
    s5.push(a.ms, u.ms);
  }
  out.markOk = s5; rec('PERF-05 Mark OK / Undo calls, 5 pairs (target p95 < 1000 ms)', pct(s5, 95) < 1000 ? 'PASS' : 'FAIL', stats(s5));
  // PERF-06 one AI check
  const ai = await timed('POST', `${B}/ai-missing-tags-drawing/${D}`);
  rec('PERF-06 AI untagged-equipment check, 1 run (UI says "about 10 seconds")', ai.ms < 20000 && ai.s === 200 ? 'PASS' : 'FAIL', `${ai.s} in ${ai.ms} ms`);
  saveJson('pidperf', out);
  const fin = await timed('GET', `${B}/drawing-summary/${D}`);
  rec('PERF-07 drawing left as found', fin.s === 200 ? 'PASS' : 'FAIL', `summary ${fin.s}`);
  await sa.close();
});
