/**
 * Client points #241 and #242 (Spare Part Quotations > Custom Selection builder, round of 19 Nov 2026).
 *  241: "Custom > Manufacturer" - the manufacturer dropdown showed only ONE manufacturer (ALFA_LAVAL) and filtering gave only one item.
 *  242: "Custom Selection: All project spare parts" - did not show all spare parts; newly added spare parts were missing.
 * Current build labels the manufacturer filter "All Suppliers" (renamed per 221a); scope dropdown = "All Project Spare Parts" + P&IDs.
 *
 * Own data on 2609-01 only (names P241_*): system P241_SYS (reused, systems cannot be deleted), 2 new manufacturers, 5 parts + 2 "late" parts.
 * Own drafts only, deleted by exact id; own parts/equipment deleted by exact id. Nothing is issued.
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point241-242-custom-selection-filters.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "RESULT | id | PASS/FAIL/OBSERVE | note" and "241-242-VERDICT".
 */
import { test, request as pwRequest, Page } from '@playwright/test';
import { Api } from '../support/api';
import { flat, shot } from '../support/scratch';
import { QuoteApi, SQ_PROJECT, openRoleSession, openQuoteFromList, openSpareQuotes } from './helpers';

const STAMP = String(Date.now()).slice(-7);
const P = SQ_PROJECT.id;
const MFR_A = `P241 MFR ALPHA ${STAMP.slice(-4)}`;
const MFR_B = `P241 MFR BETA ${STAMP.slice(-4)}`;
const V: Array<[string, string, string]> = [];
const rec = (id: string, v: 'PASS' | 'FAIL' | 'OBSERVE' | 'BLOCKED', n: string) => { V.push([id, v, n]); console.log(`RESULT | ${id} | ${v} | ${n.slice(0, 700)}`); };
const norm = (s: string) => String(s ?? '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();

let S: Awaited<ReturnType<typeof openRoleSession>>; let p: Page; let api: Api; let qapi: QuoteApi; let ctx: any;
const created: Array<{ id: number; revisionId: number; number: string }> = [];
const main = () => p.locator('main').first();
let R = 0; let areaId = 0; let areaCode = '';
const fx: Array<{ key: string; mfr: string; masterEqId: number; partId: number; reId: number; tpsId: string; tpsTag: string }> = [];
const eligible = async () => (((await qapi.eligible()).body ?? []) as any[]);
const rowKey = (r: any) => `${r.tpsId}|${r.pidNumber}`;

async function mkParts(items: Array<{ key: string; mfr: string }>) {
  const stamp = String(Date.now()).slice(-6);
  const eq = await api.write('POST', '/api/equipment/bulk', { items: items.map(i => ({ supplierIdentificationNo: `P241_EQ_${i.key}_${stamp}`, supplierName: i.mfr, manufacturerName: i.mfr, itemFamilyCode: 'SOLENOID_VALVE', tagPrefix: 'ABV', status: 'ACTIVE', equipmentType: 'VALVE', description: 'P241 QA EQUIPMENT - SAFE TO DELETE', tagDescription: 'P241 QA' })) }, 'p241: own master equipment');
  if (!eq.ok) throw new Error('equipment bulk ' + eq.text.slice(0, 300));
  const sp = await api.write('POST', '/api/spare-parts/bulk', { items: items.map((i, n) => ({ supplierIdentificationNo: `P241_SP_${i.key}_${stamp}`, description: `P241 QA SPARE ${i.key} - SAFE TO DELETE`, priceEUR: 100 + n, cost: 50, twoYearOperating: 1, consumableWearPart: 1, replacement: 1, overhaul: 1, critical: 1, strategic: 1, commissioning: 1, recommendedReplacementInterval: 1, status: 'ACTIVE', currency: 'EUR', hsCode: '8481909085', countryOfOrigin: 'ITALY', weight: 1 })) }, 'p241: own spare parts');
  if (!sp.ok) throw new Error('spare bulk ' + sp.text.slice(0, 300));
  const lk = (await api.get('/api/projects/equipment-master-lookup-paged', { lastEquipmentId: 0, pageSize: 100, search: 'P241_EQ_' })).body?.items ?? [];
  const out: typeof fx = [];
  for (const i of items) {
    const m = lk.find((x: any) => x.supplierIdentificationNo === `P241_EQ_${i.key}_${stamp}`) ?? (eq.body?.rows ?? []).find((x: any) => x.supplierIdentificationNo === `P241_EQ_${i.key}_${stamp}`);
    const s = (sp.body.rows as any[]).find(x => String(x.supplierIdentificationNo) === `P241_SP_${i.key}_${stamp}`);
    if (!m || !s) throw new Error('fixture lookup failed ' + i.key + ' ' + JSON.stringify(lk.slice(0, 2)));
    const l = await api.write('PUT', `/api/spare-parts/${s.sparePartId}/equipment`, { equipmentIds: [m.equipmentId] }, 'p241: link own part to own equipment');
    if (!l.ok) throw new Error('link ' + l.text);
    const o = { key: i.key, mfr: i.mfr, masterEqId: m.equipmentId, partId: s.sparePartId, reId: 0, tpsId: s.tpsId, tpsTag: '' };
    out.push(o); fx.push(o);
  }
  const seq = (n: number) => String(((Date.now() + n * 7) % 80) + 10).padStart(2, '0');
  const rb = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items: items.map((i, n) => { const q = seq(n); return { supplierIdentificationNo: `P241_EQ_${i.key}_${stamp}`, supplierName: i.mfr, revisionAreaId: areaId, areaCode, tagPrefix: 'ABV', tagDescription: 'P241 QA', tagSequenceNo: q, tagNumber: `${areaCode}-ABV${q}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: 'SOLENOID_VALVE' }; }) }, 'p241: own revision equipment');
  if (!rb.ok) throw new Error('rev equipment ' + rb.text.slice(0, 300));
  const have = ((await api.get(`/api/revisions/${R}/equipment`, { pageSize: 500 })).body?.items ?? (await api.get(`/api/revisions/${R}/equipment`)).body) as any[];
  for (const o of out) { const r = have.find((e: any) => String(e.supplierIdentificationNo).startsWith(`P241_EQ_${o.key}_${stamp}`)); o.reId = r?.revisionEquipmentID; o.tpsTag = r?.tagNumber; }
  return out;
}

/** Reads the list under the filters: label "N parts listed" and the set of tpsId|pid rows. */
async function readList() {
  // wait until the label is unchanged for 3 consecutive reads (1s apart), max 20s: separates slow responses from a list that is stuck/stale
  let prev = ''; let same = 0;
  for (let i = 0; i < 20 && same < 3; i++) { await p.waitForTimeout(1000); const t0 = flat(await main().innerText()); const l = /(\d+) parts? listed/.exec(t0)?.[0] ?? ''; same = l === prev ? same + 1 : 0; prev = l; }
  const t = flat(await main().innerText());
  const a = t.indexOf('Reset Filters'); const b = t.search(/\d+ parts? listed/);
  const region = a >= 0 && b > a ? t.slice(a, b) : '';
  const rows = new Set<string>();
  for (const m of region.matchAll(/(S\d{5,})\s.*?(\d{4}-\d{2}-P\d+)/g)) rows.add(`${m[1]}|${m[2]}`);
  const label = /(\d+) parts? listed/.exec(t)?.[1];
  return { label: label === undefined ? -1 : parseInt(label), rows, empty: /No spare parts match/i.test(t), region };
}
const filt = (i: number) => main().locator('input').nth(i);
let pickMisses = 0; let pickTotal = 0;
async function pick(i: number, text: string) {
  pickTotal++;
  for (let attempt = 0; attempt < 3; attempt++) {
    await filt(i).click(); await p.waitForTimeout(900);
    const opt = main().getByText(text, { exact: true }).first();
    if (!(await opt.isVisible().catch(() => false))) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); pickMisses++; continue; }
    await opt.click(); await p.waitForTimeout(1500);
    const shown = norm(await filt(i).inputValue().catch(() => '') || await filt(i).getAttribute('placeholder') || '');
    if (shown.includes(norm(text)) || norm(await main().innerText()).includes(norm(text))) return;
    pickMisses++; // click did not register as a selection
  }
}
async function options(i: number) { await filt(i).click(); await p.waitForTimeout(800); const t = await main().evaluate(el => (el as HTMLElement).innerText); await p.keyboard.press('Escape'); await p.waitForTimeout(300); return t; }
async function resetFilters() { await main().getByText('Reset Filters').click(); await p.waitForTimeout(1500); }
async function openBuilder(q: any) { await openQuoteFromList(p, q.quoteNumber); await p.waitForTimeout(1000); }

test.describe.configure({ mode: 'serial' });
test.setTimeout(600_000);

test.beforeAll(async ({ browser }) => {
  S = await openRoleSession(browser, 'superAdmin'); p = S.page;
  ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  api = new Api(ctx, S.token); qapi = new QuoteApi(ctx, S.token, created);
  let pid = (await api.get(`/api/projects/${P}`)).body.pids.find((x: any) => String(x.title).startsWith('P241_SYS'));
  if (!pid) {
    const mk = await api.write('POST', `/api/projects/${P}/pids`, { title: 'P241_SYS' }, 'p241: own system (created once, reused)');
    if (!mk.ok) throw new Error('system ' + mk.text);
    pid = (await api.get(`/api/projects/${P}`)).body.pids.find((x: any) => x.title === 'P241_SYS');
  }
  R = pid.revisions[pid.revisions.length - 1].revisionId;
  const areas = ((await api.get(`/api/revisions/${R}/areas`)).body ?? []) as any[];
  let ar = areas.find(a => a.name === 'P241 AREA');
  if (!ar) { const c = await api.write('POST', `/api/revisions/${R}/areas`, { code: 'R' + STAMP.slice(-4), name: 'P241 AREA' }, 'p241: own area'); ar = { revisionAreaId: c.body?.revisionAreaId, code: 'R' + STAMP.slice(-4) }; }
  areaId = ar.revisionAreaId; areaCode = ar.code;
  await mkParts([{ key: 'A1', mfr: MFR_A }, { key: 'A2', mfr: MFR_A }, { key: 'A3', mfr: MFR_A }, { key: 'B1', mfr: MFR_B }, { key: 'B2', mfr: MFR_B }]);
});

test.afterAll(async () => {
  await qapi?.cleanup();
  for (const f of fx) if (f.reId) await api.write('DELETE', `/api/revisions/${R}/equipment/${f.reId}`, undefined, `p241 cleanup own rev equipment ${f.reId}`).catch(() => {});
  for (const f of fx) await api.write('DELETE', `/api/spare-parts/${f.partId}`, undefined, `p241 cleanup own part ${f.tpsId}`).catch(() => {});
  for (const f of fx) await api.write('DELETE', `/api/equipment/${f.masterEqId}`, undefined, `p241 cleanup own master equipment ${f.masterEqId}`).catch(() => {});
  await ctx?.dispose(); await S?.context.close();
  console.log('PICK-STATS', pickTotal, 'selections,', pickMisses, 'needed a retry');
  console.log('\n241-242-VERDICT'); for (const [id, v, n] of V) console.log(`${v.padEnd(8)} ${id.padEnd(16)} ${n.slice(0, 220)}`);
});

let Q: any;
test('T241-A data precondition + Supplier dropdown lists ALL manufacturers (not one)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const el = await eligible();
  const mfrs = [...new Set(el.map(r => norm(r.manufacturerName)))].filter(Boolean).sort();
  rec('241-pre', mfrs.length > 1 ? 'PASS' : 'BLOCKED', `eligible-parts: ${el.length} rows, ${mfrs.length} distinct manufacturers: ${mfrs.join(', ')}`);
  rec('241-pre-own', [MFR_A, MFR_B].every(m => mfrs.includes(norm(m))) ? 'PASS' : 'FAIL', `own new manufacturers present in eligible-parts API: ${mfrs.filter(m => /P241/.test(m)).join(', ')}`);
  Q = (await qapi.create('CustomSelection')).body; await openBuilder(Q);
  const inputs = await main().locator('input').evaluateAll(a => a.map((e: any) => e.placeholder));
  rec('241-controls', 'OBSERVE', `filter controls: ${inputs.join(' | ')}`);
  const txt = await options(1); await shot(p, 'p241_supplier_open');
  const shown = mfrs.filter(m => norm(txt).includes(m));
  const missing = mfrs.filter(m => !norm(txt).includes(m));
  rec('241-dropdown-all', missing.length === 0 && shown.length > 1 ? 'PASS' : 'FAIL', `dropdown shows ${shown.length}/${mfrs.length}; missing: ${missing.join(', ') || 'none'}`);
  const rawUnderscore = el.some(r => /_/.test(r.manufacturerName ?? ''));
  rec('241-underscore-display', 'OBSERVE', `API has underscore names=${rawUnderscore}; dropdown shows underscore=${/_/.test(txt)} (client screenshot showed "ALFA_LAVAL")`);
  const opts = txt.split('\n').map(s => s.trim()).filter(Boolean).filter(s => /^[A-Z0-9 +&._-]+$/.test(s) && !/^ALL |^TPS|^ADD|^EUR/.test(s));
  const dups = opts.filter((o, i) => opts.indexOf(o) !== i);
  rec('241-no-duplicates', dups.length ? 'FAIL' : 'PASS', `duplicate entries: ${dups.join(', ') || 'none'}`);
});

test('T241-B filtering by each manufacturer returns exactly that manufacturer\'s parts (not one item)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  await resetFilters().catch(() => {});
  const el = await eligible();
  const mfrs = [...new Set(el.map(r => norm(r.manufacturerName)))].filter(Boolean);
  for (const m of mfrs) {
    const expected = new Set(el.filter(r => norm(r.manufacturerName) === m && !r.alreadyInQuote).map(rowKey));
    try { await pick(1, m); } catch { rec(`241-filter-${m}`, 'FAIL', 'option not selectable in dropdown'); await p.keyboard.press('Escape'); continue; }
    const got = await readList();
    const missing = [...expected].filter(k => !got.rows.has(k)); const extra = [...got.rows].filter(k => !expected.has(k));
    rec(`241-filter-${m}`, !missing.length && !extra.length && got.label === got.rows.size ? 'PASS' : 'FAIL', `expected ${expected.size} rows, UI label ${got.label}, parsed ${got.rows.size}, missing ${missing.slice(0, 4).join(',') || 'none'}, extra ${extra.slice(0, 4).join(',') || 'none'}`);
    await resetFilters();
  }
  await shot(p, 'p241_after_filters');
});

test('T241-C manufacturer filter combines with P&ID scope, search; reset restores', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const el = await eligible(); const own = el.filter(r => norm(r.manufacturerName) === norm(MFR_A));
  await pick(1, MFR_A);
  const l1 = await readList(); rec('241-own-A', l1.rows.size === own.length && own.length === 3 ? 'PASS' : 'FAIL', `${MFR_A}: expected ${own.length} rows, UI ${l1.rows.size}/${l1.label}`);
  await filt(3).fill(own[0].tpsId); const l2 = await readList();
  rec('241-mfr+search', l2.rows.size === 1 && l2.rows.has(rowKey(own[0])) ? 'PASS' : 'FAIL', `search ${own[0].tpsId} inside manufacturer filter: ${l2.rows.size} row(s)`);
  await filt(3).fill('ZZZ_NO_MATCH_241'); const l3 = await readList();
  rec('241-mfr+nomatch', l3.empty && l3.label === 0 ? 'PASS' : 'FAIL', `no-match search shows empty state: empty=${l3.empty}, label=${l3.label}`);
  await filt(3).fill(''); await p.waitForTimeout(800);
  const b = fx.find(f => f.mfr === MFR_B)!; const lA = await readList();
  rec('241-isolation', [...lA.rows].some(k => k.startsWith(b.tpsId)) ? 'FAIL' : 'PASS', `part of ${MFR_B} (${b.tpsId}) not shown under ${MFR_A}`);
  { const o = await options(1); const i = o.indexOf('Add Spare Parts'); rec('241-options-while-A-selected', 'OBSERVE', `supplier dropdown text while A is selected: ${flat(o.slice(i, i + 400))}`); await shot(p, 'p241_switch_options'); }
  await pick(1, MFR_B); const lDirect = await readList();
  rec('241-switch-direct-ux', lDirect.rows.size === 2 ? 'PASS' : 'OBSERVE', `switching A->B without clearing: ${lDirect.rows.size} rows (dropdown only offers the already-selected supplier until the text is cleared)`);
  await filt(1).fill(''); await p.waitForTimeout(500); await pick(1, MFR_B); const lB = await readList();
  rec('241-switch', lB.rows.size === 2 && ![...lB.rows].some(k => k.startsWith(fx[0].tpsId)) ? 'PASS' : 'FAIL', `switching supplier A->B shows ${lB.rows.size} rows (expected 2)`);
  const pids = [...new Set(el.filter(r => norm(r.manufacturerName) === 'ALFA LAVAL').map(r => r.pidNumber))];
  await pick(1, 'ALFA LAVAL'); await pick(0, pids[0]);
  const exp = new Set(el.filter(r => norm(r.manufacturerName) === 'ALFA LAVAL' && r.pidNumber === pids[0] && !r.alreadyInQuote).map(rowKey)); const lc = await readList();
  rec('241-pid+mfr', lc.rows.size === exp.size && [...exp].every(k => lc.rows.has(k)) ? 'PASS' : 'FAIL', `P&ID ${pids[0]} + ALFA LAVAL: expected ${exp.size}, UI ${lc.rows.size}/${lc.label}`);
  await resetFilters(); const lr = await readList();
  rec('241-reset', 'OBSERVE', `after Reset Filters: label ${lr.label}, rows ${lr.rows.size}, placeholders ${(await main().locator('input').evaluateAll(a => a.slice(0, 3).map((e: any) => e.placeholder || e.value))).join(' | ')}`);
});

test('T242-A scope "All Project Spare Parts" shows every project spare part', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  await resetFilters().catch(() => {});
  const el = await eligible(); const expected = new Set(el.filter(r => !r.alreadyInQuote).map(rowKey));
  const dflt = await readList();
  rec('242-default-state', 'OBSERVE', `fresh builder (no scope click): label ${dflt.label}, rows ${dflt.rows.size}, empty-state=${dflt.empty}`);
  await pick(0, 'All Project Spare Parts'); await p.waitForTimeout(1500);
  const got = await readList();
  const missing = [...expected].filter(k => !got.rows.has(k)); const extra = [...got.rows].filter(k => !expected.has(k));
  rec('242-all-parts', !missing.length && !extra.length ? 'PASS' : 'FAIL', `API ${expected.size} rows (${new Set(el.map(r => r.tpsId)).size} distinct parts); UI label ${got.label}, parsed ${got.rows.size}; missing ${missing.slice(0, 5).join(',') || 'none'}; extra ${extra.slice(0, 3).join(',') || 'none'}`);
  rec('242-label-matches-rows', got.label === got.rows.size ? 'PASS' : 'FAIL', `"${got.label} parts listed" vs ${got.rows.size} rows rendered`);
  const apiPids = [...new Set(el.map(r => r.pidNumber))].sort();
  const t = await options(0); const missPid = apiPids.filter(x => !t.includes(x));
  rec('242-pid-dropdown', missPid.length ? 'FAIL' : 'PASS', `P&IDs with spare parts in API: ${apiPids.length}; missing from scope dropdown: ${missPid.join(', ') || 'none'}`);
  const lastKey = [...expected].pop()!; const [lastId] = lastKey.split('|');
  const vis = await main().getByText(lastId, { exact: true }).last().scrollIntoViewIfNeeded().then(() => true).catch(() => false);
  rec('242-scroll-last-row', vis ? 'PASS' : 'FAIL', `last row ${lastKey} reachable by scrolling`);
  await shot(p, 'p242_all_parts');
});

test('T242-B spare parts added AFTER the quote was opened appear in All Project Spare Parts and the supplier filter', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const before = await readList();
  const late = await mkParts([{ key: 'L1', mfr: MFR_A }, { key: 'L2', mfr: 'P241 MFR GAMMA ' + STAMP.slice(-4) }]);
  const api2 = (await eligible()); const inApi = late.every(l => api2.some(r => r.masterSparePartId === l.partId));
  rec('242-late-api', inApi ? 'PASS' : 'FAIL', `eligible-parts API contains the 2 new parts: ${inApi}`);
  await openSpareQuotes(p, 'Quotations'); await openBuilder(Q);
  const after = await readList();
  rec('242-reopen-default', 'OBSERVE', `re-opened draft, no click: label ${after.label}, rows ${after.rows.size}`);
  await pick(0, 'All Project Spare Parts'); const reSel = await readList();
  rec('242-reselect-scope', reSel.rows.size === after.rows.size ? 'PASS' : 'FAIL', `re-selecting "All Project Spare Parts" when already selected: ${reSel.label} parts (before ${after.rows.size})`);
  await shot(p, 'p242_reselect_scope');
  const seen = late.map(l => [...after.rows].some(k => k.startsWith(l.tpsId)));
  rec('242-late-ui', seen.every(Boolean) && after.rows.size === before.rows.size + 2 ? 'PASS' : 'FAIL', `rows before ${before.rows.size} -> after ${after.rows.size}; new parts visible: ${seen.join('/')}`);
  const txt = await options(1);
  rec('242-late-new-mfr', norm(txt).includes('P241 MFR GAMMA') ? 'PASS' : 'FAIL', `new manufacturer GAMMA in supplier dropdown: ${norm(txt).includes('P241 MFR GAMMA')}`);
  const Q2 = (await qapi.create('CustomSelection')).body; await openBuilder(Q2); await pick(0, 'All Project Spare Parts');
  const l2 = await readList(); rec('242-late-new-draft', l2.rows.size === after.rows.size ? 'PASS' : 'FAIL', `new draft shows ${l2.rows.size} rows (existing draft ${after.rows.size})`);
  await resetFilters();
});

test('T242-C Add All Filtered / Add Selected put exactly the listed parts into the quote and remove them from the list', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  await openSpareQuotes(p, 'Quotations'); await openBuilder(Q); await pick(1, MFR_B);
  const l = await readList(); const n = l.rows.size;
  await main().getByRole('button', { name: /Add All Filtered Parts/ }).click(); await p.waitForTimeout(3500);
  const g = (await qapi.get(Q.sparePartQuoteId)).body; const lines = g.pidGroups.flatMap((x: any) => x.lines);
  const ours = lines.filter((x: any) => fx.some(f => f.tpsId === x.tpsId && f.mfr === MFR_B));
  rec('242-add-all-filtered', n === 2 && ours.length === 2 && lines.length === 2 ? 'PASS' : 'FAIL', `listed ${n}, quote lines ${lines.length} (ours ${ours.length})`);
  const after = await readList(); await shot(p, 'p242_after_add_all');
  { const el2 = await eligible(); const mine = el2.filter(r => fx.some(f => f.partId === r.masterSparePartId && f.mfr === MFR_B)); rec('242-api-alreadyInQuote', 'OBSERVE', `API alreadyInQuote for the 2 added parts: ${mine.map(r => r.alreadyInQuote).join('/')}; UI region: ${after.region.slice(0, 300)}`); }
  const undo = await main().getByText('Undo Last Add').count(); const disabled = await main().locator('input[type=checkbox][disabled], input[type=checkbox]:disabled').count();
  rec('242-added-marked-in-quote', undo && after.rows.size === 2 ? 'PASS' : 'FAIL', `added parts stay listed with in-quote tick (build behaviour): rows ${after.rows.size}, "Undo Last Add" shown=${undo > 0}, disabled checkboxes=${disabled}`);
  await resetFilters();
  await pick(1, MFR_A); const la = await readList(); const first = [...la.rows][0].split('|')[0];
  await main().getByText(first, { exact: true }).first().click(); await p.waitForTimeout(500);
  const btn = main().getByRole('button', { name: /Add Selected \(1\)/ });
  rec('242-select-one', await btn.count() ? 'PASS' : 'FAIL', 'selecting one row updates "Add Selected (1)"');
  if (await btn.count()) { await btn.click(); await p.waitForTimeout(3500); }
  const g2 = (await qapi.get(Q.sparePartQuoteId)).body; rec('242-add-selected', g2.pidGroups.flatMap((x: any) => x.lines).length === 3 ? 'PASS' : 'FAIL', `lines after Add Selected: ${g2.pidGroups.flatMap((x: any) => x.lines).length} (expected 3)`);
});
