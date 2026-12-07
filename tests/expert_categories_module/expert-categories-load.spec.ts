/**
 * Expert Categories — load + performance (API latency, concurrency ramp, write races, growth, UI render time).
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-load.spec.ts --project=chromium --workers=1 --reporter=line
 * Deliberately modest for a shared dev server (about 250 reads, about 100 writes). Every record created is "QAEC <run> ..." and removed by exact id.
 * Tune with EC_LOAD_SUBS (default 40) and EC_LOAD_CONC (default 50).
 */
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { rec } from '../support/scratch';
import { BASE, nm, Tracker, list, flatten, pct, verdict } from './helpers';

test.describe.configure({ mode: 'serial' });

let sa: Awaited<ReturnType<typeof apiAs>>;
let api: Api;
const T = new Tracker();
let fails = 0;
const check = (id: string, ok: boolean, note: string) => { if (!ok) fails++; rec(id, ok ? 'PASS' : 'FAIL', note); };
const observe = (id: string, note: string) => rec(id, 'OBSERVE', note);
const SUBS = parseInt(process.env.EC_LOAD_SUBS ?? '40');
const CONC = parseInt(process.env.EC_LOAD_CONC ?? '50');

const timed = async <T,>(fn: () => Promise<T>) => { const t = Date.now(); const r = await fn(); return { r, ms: Date.now() - t }; };
const stats = (a: number[]) => `min ${Math.min(...a)} / p50 ${pct(a, 50)} / p95 ${pct(a, 95)} / max ${Math.max(...a)} ms`;

test.beforeAll(async ({ browser }) => { sa = await apiAs(browser, 'superAdmin'); api = sa.api; });
test.afterAll(async () => { await T.cleanup(api); await sa.close(); verdict('Expert Categories load/perf', fails); });

test('EC-L1: read latency and concurrency ramp', { tag: ['@expert_categories', '@load'] }, async () => {
  test.setTimeout(300000);
  const seq: number[] = [];
  for (let i = 0; i < 30; i++) seq.push((await timed(() => api.get(BASE))).ms);
  observe('EC-L01', `30 sequential GETs: ${stats(seq)}`);
  check('EC-L02', pct(seq, 95) < 1500, `sequential p95 ${pct(seq, 95)} ms (target < 1500 ms)`);

  const one = await api.get(BASE);
  const bytes = Buffer.byteLength(one.text);
  observe('EC-L03', `payload ${bytes} bytes for ${flatten(one.body).length} categories (whole tree on every call, no paging)`);

  for (const n of [10, 25, CONC]) {
    const res = await Promise.all(Array.from({ length: n }, () => timed(() => api.get(BASE))));
    const bad = res.filter(x => !x.r.ok).length;
    const ms = res.map(x => x.ms);
    check(`EC-L04-${n}`, bad === 0, `${n} parallel GETs: ${n - bad}/${n} OK, ${stats(ms)}`);
    check(`EC-L05-${n}`, pct(ms, 95) < 5000, `p95 ${pct(ms, 95)} ms under ${n} parallel requests (target < 5000 ms)`);
  }
  const base = pct(seq, 50);
  observe('EC-L06', `baseline p50 ${base} ms`);
});

test('EC-L2: write races', { tag: ['@expert_categories', '@load'] }, async () => {
  test.setTimeout(300000);
  // identical name, 10 at once -> exactly one winner
  const D = nm('RaceDup');
  const dup = await Promise.all(Array.from({ length: 10 }, () => api.write('POST', BASE, { name: D, parentCategoryId: null }, 'race: 10 identical creates of an own QAEC name')));
  dup.forEach(r => r.ok && T.add(r.body?.id));
  const wins = dup.filter(r => r.ok).length;
  const codes = [...new Set(dup.map(r => r.status))].join(',');
  const stored = flatten(await list(api)).filter(c => c.name === D).length;
  check('EC-L10', wins === 1 && stored === 1, `10 simultaneous identical creates -> ${wins} accepted, ${stored} stored, statuses {${codes}} (must be exactly 1; more means the duplicate rule can be raced)`);
  check('EC-L11', dup.every(r => r.status < 500), 'no 5xx during the duplicate race');

  // 20 unique at once
  const uniq = await Promise.all(Array.from({ length: 20 }, (_, i) => api.write('POST', BASE, { name: nm(`Par${i}`), parentCategoryId: null }, 'race: 20 unique creates')));
  uniq.forEach(r => r.ok && T.add(r.body?.id));
  const ids = uniq.filter(r => r.ok).map(r => r.body.id);
  check('EC-L12', ids.length === 20 && new Set(ids).size === 20, `20 parallel unique creates -> ${ids.length} accepted, ${new Set(ids).size} distinct ids`);

  // concurrent renames of one record
  const target = await T.create(api, nm('RaceRename'));
  const names = Array.from({ length: 8 }, (_, i) => nm(`RR${i}`));
  const rr = await Promise.all(names.map(n => api.write('PUT', `${BASE}/${target.id}`, { name: n }, 'race: parallel renames of an own QAEC record')));
  const final = flatten(await list(api)).find(c => c.id === target.id)?.name;
  check('EC-L13', rr.every(r => r.status < 500) && names.includes(final!), `8 parallel renames of one record -> statuses {${[...new Set(rr.map(r => r.status))]}}, final "${final}" is one of the submitted names`);

  // two records renamed to the same name at once
  const a = await T.create(api, nm('SwapA')); const b = await T.create(api, nm('SwapB'));
  const same = nm('SwapTarget');
  const sw = await Promise.all([a.id, b.id].map(id => api.write('PUT', `${BASE}/${id}`, { name: same }, 'race: two own records renamed to the same name')));
  const count = flatten(await list(api)).filter(c => c.name === same).length;
  check('EC-L14', count <= 1, `two records renamed to the same name simultaneously -> ${count} record(s) now carry it, statuses {${sw.map(r => r.status)}} (2 = duplicate slipped through)`);

  // concurrent delete of the same id
  const del = await T.create(api, nm('RaceDelete'));
  const dr = await Promise.all(Array.from({ length: 5 }, () => api.write('DELETE', `${BASE}/${del.id}`, undefined, 'race: 5 deletes of one own record')));
  check('EC-L15', dr.filter(r => r.ok).length >= 1 && dr.every(r => r.status < 500), `5 simultaneous deletes of one id -> statuses {${dr.map(r => r.status)}}, no 5xx`);

  // reads during writes
  const mix = await Promise.all([
    ...Array.from({ length: 20 }, () => timed(() => api.get(BASE))),
    ...Array.from({ length: 10 }, (_, i) => timed(() => api.write('POST', BASE, { name: nm(`Mix${i}`), parentCategoryId: null }, 'mixed read/write load'))),
  ]);
  mix.forEach(x => { if ((x.r as any).ok && (x.r as any).body?.id) T.add((x.r as any).body.id); });
  const mbad = mix.filter(x => !(x.r as any).ok).length;
  check('EC-L16', mbad === 0, `20 reads + 10 writes at once: ${mix.length - mbad}/${mix.length} OK, ${stats(mix.map(x => x.ms))}`);
});

test('EC-L3: growth + UI render', { tag: ['@expert_categories', '@load'] }, async ({ browser }) => {
  test.setTimeout(480000);
  const par = await T.create(api, nm('Bulk'));
  const before = await timed(() => api.get(BASE));
  const made = await Promise.all(Array.from({ length: SUBS }, (_, i) => T.create(api, nm(`BulkSub${String(i).padStart(2, '0')}`), par.id, `growth: ${SUBS} sub-categories under one own parent`)));
  check('EC-L20', made.every(m => m.ok), `${SUBS} sub-categories created under one parent: ${made.filter(m => m.ok).length}/${SUBS} OK`);
  const after = await timed(() => api.get(BASE));
  observe('EC-L21', `list latency before ${before.ms} ms, after +${SUBS} subs ${after.ms} ms; payload ${Buffer.byteLength(after.r.text)} bytes`);
  const bulk = flatten(after.r.body).find(c => c.id === par.id);
  check('EC-L22', bulk?.subCategories.length === SUBS, `parent reports ${bulk?.subCategories.length} sub-categories`);

  // UI render with the larger tree: 5 cold loads
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const { loginAs } = await import('../support/loginFlow');
  await loginAs(p, 'superAdmin');
  const loads: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t = Date.now();
    await p.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' });
    if (p.url().includes('/login')) { await loginAs(p, 'superAdmin'); await p.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' }); }
    await p.getByText(nm('Bulk'), { exact: true }).waitFor({ timeout: 30000 });
    loads.push(Date.now() - t);
  }
  observe('EC-L23', `UI cold load to table with the bulk parent, 5 runs: ${stats(loads)}`);
  check('EC-L24', pct(loads, 95) < 8000, `UI p95 ${pct(loads, 95)} ms (target < 8000 ms)`);
  // expand the 40-sub parent
  const row = p.locator('tbody tr', { has: p.getByText(nm('Bulk'), { exact: true }) }).first();
  const t = Date.now();
  await row.locator('td').first().locator('button').click();
  await p.getByText(nm('BulkSub39'), { exact: true }).or(p.getByText(nm(`BulkSub${String(SUBS - 1).padStart(2, '0')}`), { exact: true })).waitFor({ timeout: 15000 });
  const exp = Date.now() - t;
  check('EC-L25', exp < 2000, `expanding a parent with ${SUBS} sub-categories took ${exp} ms (target < 2000 ms)`);
  const rows = await p.locator('tbody tr').count();
  observe('EC-L26', `rows rendered after expand: ${rows}, no paging or virtualisation (every category is in the DOM)`);
  await ctx.close();
});
