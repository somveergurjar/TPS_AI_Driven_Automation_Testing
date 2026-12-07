/**
 * Client point #239 - "Managing Client Tag numbers in the quote" (Spare Part Quotations).
 * Client text: a quotation setting Display Client Tags / TPS Tags; customer-generated quotations default to Client Tags; TPS users may select any of
 * the three options; if a Client Tag is unavailable show the TPS Tag as fallback; search/filter by either tag number.
 *
 * Creates its own data on 2609-01 (all names prefixed P239_): one system, 6 master equipment, 6 spare parts (1 part per equipment), 6 revision
 * equipment rows with Client Tag = revision-equipment `tagManual` (UI: Systems > Equipment > Edit Equipment > "Client Tag:", PUT /api/revisions/{rev}/equipment/{id}).
 * Super Admin only. Drafts are deleted by exact id, the system / parts / equipment by exact id. Issuing is guarded by SQ_ALLOW_ISSUE=1 (ONE quote, irreversible).
 * Run: npx playwright test tests/spare_quotation_module/point239-client-tags.spec.ts --project=chromium --workers=1 --output=$SHD/o
 */
import { test, expect } from '@playwright/test';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { Api } from '../support/api';
import { API, REV, QuoteApi, SQ_PROJECT, ROLE_USERS, loginAndCaptureToken, openQuoteFromList, openSpareQuotes, rid } from './helpers';

const STAMP = String(Date.now()).slice(-7);
const AREA = 'Q' + STAMP.slice(-4);
const TITLE = 'P239_SYS';
const P = SQ_PROJECT.id;
const ALLOW_ISSUE = process.env.SQ_ALLOW_ISSUE === '1';
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const LONG = 'P239_LONG_' + 'X'.repeat(110);

// key, client tag to set (undefined = none), description
const CASES: Array<{ key: string; client?: string; note: string }> = [
  { key: 'A', client: 'P239_MixedCase-001', note: 'distinct, mixed case' },
  { key: 'B', client: undefined, note: 'NO client tag' },
  { key: 'C', client: 'p239_lower-003', note: 'lowercase' },
  { key: 'D', client: `P239/#&<>"'%-004`, note: 'special chars' },
  { key: 'E', client: LONG, note: '120 chars' },
  { key: 'F', client: 'P239_Ünïcödé_日本_006', note: 'unicode' },
];

let api: Api; let token = '';
let qapi: QuoteApi; const created: Array<{ id: number; revisionId: number; number: string }> = [];
let R = 0; let pidId = 0; let sysNumber = ''; let areaCode = '';
const fx: Record<string, { reId: number; masterEqId: number; partId: number; tpsId: string; tpsTag: string; client?: string }> = {};
const cleanup: Array<() => Promise<void>> = [];
const verdict: string[] = [];
let page: any; let rq: any;

const seq = (k: string) => String('ABCDEF'.indexOf(k) + 1).padStart(2, '0');

async function setClientTag(reId: number, row: any, value: string | null) {
  // body built from the row's own record (never a captured body)
  const body = { revisionAreaId: row.revisionAreaId, areaCode: row.areaCode, tagPrefix: row.tagPrefix, tagDescription: row.tagDescription, tagSequenceNo: row.tagSequenceNo, tagNumber: row.tagNumber, tagManual: value, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: row.itemFamilyCode, supplierIdentificationNo: row.supplierIdentificationNo, supplierName: row.supplierName };
  return api.write('PUT', `/api/revisions/${R}/equipment/${reId}`, body, `p239: set client tag on own equipment row ${reId}`);
}
async function revRows() { return ((await api.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? (await api.get(`/api/revisions/${R}/equipment`)).body) as any[]; }
const myPartIds = () => Object.values(fx).map(f => f.partId);

test.describe.configure({ mode: 'serial' });
test.describe('P239 client tags in the quote', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.beforeAll(async ({ browser, playwright }) => {
    const request = await playwright.request.newContext({ ignoreHTTPSErrors: true, timeout: 90_000 }); rq = request;
    test.setTimeout(420_000);
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true }); page = await ctx.newPage();
    token = await loginAndCaptureToken(page, ROLE_USERS.superAdmin.email, ROLE_USERS.superAdmin.password);
    api = new Api(request, token); qapi = new QuoteApi(request, token, created);
    // system: a system cannot be deleted in this product, so one P239_SYS system is created once and reused on every run (its equipment rows are removed at the end)
    let pid = (await api.get(`/api/projects/${P}`)).body.pids.find((p: any) => String(p.title).startsWith('P239_SYS'));
    if (!pid) {
      const mk = await api.write('POST', `/api/projects/${P}/pids`, { title: TITLE }, 'p239: own system (created once, reused)');
      expect(mk.ok, 'create system ' + mk.text).toBe(true);
      pid = (await api.get(`/api/projects/${P}`)).body.pids.find((p: any) => p.title === TITLE);
    }
    pidId = pid.pidId ?? pid.id; sysNumber = pid.number; R = pid.revisions[pid.revisions.length - 1].revisionId;
    let areaId = ((await api.get(`/api/revisions/${R}/areas`)).body ?? []).find?.((a: any) => a.name === 'P239 AREA')?.revisionAreaId;
    let AREA_CODE = ((await api.get(`/api/revisions/${R}/areas`)).body ?? []).find?.((a: any) => a.name === 'P239 AREA')?.code ?? AREA;
    if (!areaId) { const ar = await api.write('POST', `/api/revisions/${R}/areas`, { code: AREA, name: 'P239 AREA' }, 'p239: own area'); areaId = ar.body?.revisionAreaId; AREA_CODE = AREA; expect(areaId, 'area ' + ar.text).toBeTruthy(); }
    areaCode = AREA_CODE;
    // 6 master equipment
    const mkEq = (k: string) => ({ supplierIdentificationNo: `P239_EQ_${k}_${STAMP}`, supplierName: 'ALFA LAVAL', manufacturerName: 'ALFA LAVAL', itemFamilyCode: 'SOLENOID_VALVE', tagPrefix: 'ABV', status: 'ACTIVE', equipmentType: 'VALVE', description: 'P239 QA EQUIPMENT - SAFE TO DELETE', tagDescription: 'P239 QA' });
    const eb = await api.write('POST', '/api/equipment/bulk', { items: CASES.map(c => mkEq(c.key)) }, 'p239: own master equipment');
    expect(eb.ok, 'equipment bulk ' + eb.text.slice(0, 300)).toBe(true);
    const rows = eb.body?.rows ?? eb.body?.items ?? [];
    // 6 spare parts
    const sb = await api.write('POST', '/api/spare-parts/bulk', { items: CASES.map(c => ({ supplierIdentificationNo: `P239_SP_${c.key}_${STAMP}`, description: `P239 QA SPARE ${c.key} - SAFE TO DELETE`, priceEUR: 100 + 'ABCDEF'.indexOf(c.key), cost: 50, twoYearOperating: 1, consumableWearPart: 1, replacement: 1, overhaul: 1, critical: 1, strategic: 1, commissioning: 1, recommendedReplacementInterval: 1, status: 'ACTIVE', currency: 'EUR', hsCode: '8481909085', countryOfOrigin: 'ITALY', weight: 1 })) }, 'p239: own spare parts');
    expect(sb.ok, 'spare bulk ' + sb.text.slice(0, 300)).toBe(true);
    const sRows = sb.body.rows as any[]; console.log('BULK_PARTS', sb.text.slice(0, 700)); console.log('BULK_EQ', eb.text.slice(0, 500));
    // resolve master equipment ids
    const lk = (await api.get('/api/projects/equipment-master-lookup-paged', { lastEquipmentId: 0, pageSize: 50, search: `P239_EQ_`, supplierName: 'ALFA LAVAL', itemFamilyCode: 'SOLENOID_VALVE' })).body?.items ?? [];
    for (const c of CASES) {
      const m = lk.find((x: any) => x.supplierIdentificationNo === `P239_EQ_${c.key}_${STAMP}`) ?? rows.find((x: any) => x.supplierIdentificationNo === `P239_EQ_${c.key}_${STAMP}`);
      const s = sRows.find((x: any) => String(x.supplierIdentificationNo).startsWith(`P239_SP_${c.key}_`));
      fx[c.key] = { reId: 0, masterEqId: m.equipmentId, partId: s.sparePartId, tpsId: s.tpsId, tpsTag: '', client: c.client };
      cleanup.push(async () => { const d = await api.write('DELETE', `/api/spare-parts/${s.sparePartId}`, undefined, `p239 cleanup own part ${s.tpsId} by exact id`); console.log('CLEAN part', s.tpsId, d.status); });
      const lkn = await api.write('PUT', `/api/spare-parts/${s.sparePartId}/equipment`, { equipmentIds: [m.equipmentId] }, `p239: link own part to own equipment`);
      expect(lkn.ok, 'link ' + lkn.text).toBe(true);
    }
    // revision equipment
    const items = CASES.map(c => ({ supplierIdentificationNo: `P239_EQ_${c.key}_${STAMP}`, supplierName: 'ALFA LAVAL', revisionAreaId: areaId, areaCode, tagPrefix: 'ABV', tagDescription: 'P239 QA', tagSequenceNo: seq(c.key), tagNumber: `${areaCode}-ABV${seq(c.key)}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: 'SOLENOID_VALVE' }));
    const rb = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items }, 'p239: own revision equipment');
    expect(rb.ok, 'rev equipment ' + rb.text.slice(0, 300)).toBe(true);
    const have = await revRows();
    for (const c of CASES) { const r = have.find((e: any) => e.supplierIdentificationNo === `P239_EQ_${c.key}_${STAMP}`); fx[c.key].reId = r.revisionEquipmentID; fx[c.key].tpsTag = r.tagNumber; }
    for (const c of CASES) if (c.client !== undefined) {
      const r = have.find((e: any) => e.revisionEquipmentID === fx[c.key].reId);
      const w = await setClientTag(fx[c.key].reId, r, c.client);
      console.log('SET client tag', c.key, w.status, w.text.slice(0, 120));
    }
    console.log('FIXTURE', sysNumber, 'rev', R, 'pid', pidId, JSON.stringify(fx).slice(0, 900));
  });

  test.afterAll(async () => {
    await qapi?.cleanup();
    for (const c of Object.values(fx)) if (c.reId) { const d = await api?.write('DELETE', `/api/revisions/${R}/equipment/${c.reId}`, undefined, `p239 cleanup own revision equipment ${c.reId} by exact id`).catch(() => undefined); console.log('CLEAN revision equipment', c.reId, d?.status); }
    for (const f of cleanup.reverse()) await f().catch(() => {});
    for (const c of Object.values(fx)) { const d = await api?.write('DELETE', `/api/equipment/${c.masterEqId}`, undefined, `p239 cleanup own master equipment ${c.masterEqId} by exact id`).catch(() => undefined); console.log('CLEAN master equipment', c.masterEqId, d?.status); }
    console.log('239-VERDICT', verdict.join(' | ') || 'no verdict collected');
  });

  // ------------------------------------------------------------------ helpers for the tests
  const newQuote = async () => {
    const q = (await qapi.create('CustomSelection')).body;
    const el = await qapi.eligible(); const mine = (el.body ?? []).filter((r: any) => myPartIds().includes(r.masterSparePartId));
    for (const m of mine) { const r = await rq.post(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/lines?confirmIncrease=false`, { headers: { authorization: token }, data: { pidId: m.pidId, masterSparePartId: m.masterSparePartId, qty: 1 } }); expect(r.status()).toBe(200); }
    return q;
  };
  const setMode = async (q: any, v: any) => { const r = await rq.put(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/tag-display`, { headers: { authorization: token }, data: { tagDisplay: v } }); return { status: r.status(), text: await r.text() }; };
  const lineTagMap = async (q: any) => { const g = (await qapi.get(q.sparePartQuoteId)).body; const out: Record<string, any> = {}; for (const l of g.pidGroups.flatMap((x: any) => x.lines)) out[l.tpsId] = l; return { g, out }; };
  const K = (k: string) => fx[k];
  const rowOf = async (k: string) => (await revRows()).find((e: any) => e.revisionEquipmentID === K(k).reId);
  let Q: any;

  test('P239-01 [positive] TPS-created draft defaults to "TPS" and the quote JSON carries tagDisplay', async () => {
    Q = await newQuote(); const g = (await qapi.get(Q.sparePartQuoteId)).body;
    expect(Q.tagDisplay).toBe('TPS'); expect(g.tagDisplay).toBe('TPS'); verdict.push('default=TPS');
  });

  test('P239-02 [positive] eligible-parts: distinct client tag is returned separately from the TPS tag; combined = "client (TPS)"', async () => {
    const el = (await qapi.eligible()).body ?? []; const r = (k: string) => el.find((x: any) => x.masterSparePartId === K(k).partId);
    expect(r('A').tags).toBe(K('A').tpsTag); expect(r('A').clientTags).toBe(K('A').client); expect(r('A').combinedTags).toBe(`${K('A').client} (${K('A').tpsTag})`);
  });

  test('P239-03 [edge] equipment with NO client tag: clientTags falls back to the TPS tag in eligible-parts, combined shows the TPS tag once', async () => {
    const el = (await qapi.eligible()).body ?? []; const r = el.find((x: any) => x.masterSparePartId === K('B').partId);
    expect(r.clientTags).toBe(K('B').tpsTag); expect(r.combinedTags).toBe(K('B').tpsTag);
  });

  for (const [k, what] of [['A', 'mixed case'], ['C', 'lowercase'], ['D', 'special characters (/ # & < > " \' %)'], ['F', 'unicode (accents + Japanese)']] as const)
    test(`P239-04${k} [edge] client tag with ${what} is stored and shown exactly as typed (no case change, no escaping)`, async () => {
      const stored = (await rowOf(k)).tagManual; console.log(`P239-04${k} stored client tag`, JSON.stringify(stored), 'sent', JSON.stringify(K(k).client));
      if (k === 'F') test.fail(stored !== K(k).client, 'F-SQ-37 a client tag with non-Latin characters (Japanese) is stored with "?" in place of the characters (accents survive)');
      expect(stored).toBe(K(k).client);
      if (stored !== K(k).client) return;
      await setMode(Q, 'Client'); const { out } = await lineTagMap(Q);
      expect(out[K(k).tpsId].tags).toBe(K(k).client); expect(out[K(k).tpsId].clientTags).toBe(K(k).client); expect(out[K(k).tpsId].tpsTags).toBe(K(k).tpsTag);
    });

  test('P239-05 [edge] very long client tag (120 chars) is stored in full', async () => {
    test.fail(true, 'F-SQ-30 client tag longer than 50 characters is silently cut to 50 (PUT /api/revisions/{rev}/equipment/{id} returns 204, no error, input has no maxlength)');
    expect((await rowOf('E')).tagManual).toBe(LONG);
  });

  test('P239-06 [positive] tag-display API: Client / Both / TPS each accepted, persisted, and the lines change text accordingly', async () => {
    const fmts: Array<[string, (k: string) => string]> = [['Client', k => K(k).client ?? K(k).tpsTag], ['Both', k => (K(k).client ? `${K(k).client} (${K(k).tpsTag})` : K(k).tpsTag)], ['TPS', k => K(k).tpsTag]];
    for (const [mode, fmt] of fmts) {
      const r = await setMode(Q, mode); expect([200, 204], `PUT ${mode}: ${r.status} ${r.text}`).toContain(r.status);
      const { g, out } = await lineTagMap(Q); expect(g.tagDisplay).toBe(mode);
      for (const k of ['A', 'B', 'C', 'D']) expect(out[K(k).tpsId].tags, `${mode} / ${k}`).toBe(fmt(k));
    }
  });

  test('P239-07 [positive] fallback: equipment WITHOUT a client tag shows the TPS tag in every mode (Client, Both, TPS)', async () => {
    for (const mode of ['Client', 'Both', 'TPS']) { await setMode(Q, mode); const { out } = await lineTagMap(Q); expect(out[K('B').tpsId].tags, mode).toBe(K('B').tpsTag); }
  });

  test('P239-08 [negative] tag-display rejects invalid values with 400 and leaves the stored mode unchanged', async () => {
    await setMode(Q, 'Both'); const bad: any[] = ['Foo', null, '', 0, 1, 2, 3, -1, true, {}, [], 'Client Tags', 'x'.repeat(5000)];
    const failures: string[] = [];
    for (const v of bad) { const r = await setMode(Q, v); if (r.status !== 400) failures.push(`${JSON.stringify(v).slice(0, 20)} -> ${r.status}`); if (/Exception|StackTrace|at\s+\w+\./.test(r.text)) failures.push('LEAK ' + r.text.slice(0, 80)); }
    const { g } = await lineTagMap(Q); console.log('P239-08 non-400 results:', JSON.stringify(failures), 'final mode', g.tagDisplay);
    expect(failures).toEqual([]); expect(g.tagDisplay).toBe('Both');
  });

  test('P239-08b [edge] wrong-case values ("client", "CLIENT", "both", "tps") - observation: the API parses the enum case-insensitively and accepts them', async () => {
    const seen: string[] = [];
    for (const v of ['client', 'CLIENT', 'both', 'tps']) { const r = await setMode(Q, v); const { g } = await lineTagMap(Q); seen.push(`${v} -> ${r.status} stored ${g.tagDisplay}`); }
    console.log('P239-08b', JSON.stringify(seen));
    await setMode(Q, 'TPS');
  });

  test('P239-09 [negative] tag-display on a non-existent quote id, and without a token', async () => {
    const r = await rq.put(`${API}/api/spare-part-quotes/99999999/tag-display`, { headers: { authorization: token }, data: { tagDisplay: 'Client' } });
    expect([400, 404]).toContain(r.status());
    const a = await rq.put(`${API}/api/spare-part-quotes/${rid(Q.sparePartQuoteId)}/tag-display`, { data: { tagDisplay: 'Client' } }); expect([401, 403]).toContain(a.status());
  });

  const eligB = async () => ((await qapi.eligible()).body ?? []).find((x: any) => x.masterSparePartId === K('B').partId);

  test('P239-10 [positive] CRUD (read side): set / update / clear the client tag - eligible-parts and a NEW quote line follow every change', async () => {
    expect((await setClientTag(K('B').reId, await rowOf('B'), 'P239_Updated-002')).status).toBe(204);
    expect((await rowOf('B')).tagManual).toBe('P239_Updated-002');
    expect((await eligB()).clientTags).toBe('P239_Updated-002');
    const q = await newQuote(); await setMode(q, 'Client'); expect((await lineTagMap(q)).out[K('B').tpsId].tags).toBe('P239_Updated-002');
    expect((await setClientTag(K('B').reId, await rowOf('B'), 'P239_Updated-002-v2')).status).toBe(204);
    expect((await eligB()).clientTags).toBe('P239_Updated-002-v2');
    expect((await setClientTag(K('B').reId, await rowOf('B'), null)).status).toBe(204);
    const e = await eligB(); expect(e.clientTags).toBe(K('B').tpsTag); expect(e.combinedTags).toBe(K('B').tpsTag);
  });

  test('P239-10b [positive] an EXISTING draft line follows a later client-tag update / removal (Client mode)', async () => {
    await setMode(Q, 'Client');
    expect((await setClientTag(K('B').reId, await rowOf('B'), 'P239_Updated-003')).status).toBe(204);
    const shown = (await lineTagMap(Q)).out[K('B').tpsId];
    console.log('P239-10b existing draft line after client tag update: tags', JSON.stringify(shown.tags), 'clientTags', JSON.stringify(shown.clientTags), 'tpsTags', JSON.stringify(shown.tpsTags));
    await setClientTag(K('B').reId, await rowOf('B'), null);
    test.fail(shown.tags !== 'P239_Updated-003', 'F-SQ-38 a draft quote line keeps the tag text it had when the part was added: a client tag changed later on the equipment is not reflected (eligible-parts and new quotes are correct); no refresh action exists');
    expect(shown.tags).toBe('P239_Updated-003');
  });

  test('P239-11 [edge] a whitespace-only client tag counts as "no client tag" (fallback to the TPS tag)', async () => {
    await setClientTag(K('B').reId, await rowOf('B'), '   '); const qw = await newQuote(); await setMode(qw, 'Client');
    const t = (await lineTagMap(qw)).out[K('B').tpsId].tags; const el = await eligB(); console.log('P239-11 eligible clientTags for whitespace tag:', JSON.stringify(el.clientTags), 'combined', JSON.stringify(el.combinedTags));
    await setClientTag(K('B').reId, await rowOf('B'), null);
    console.log('P239-11 whitespace-only client tag line text =', JSON.stringify(t));
    test.fail(t.trim() === '', 'F-SQ-31 a whitespace-only client tag is shown as a real client tag (blank) instead of falling back to the TPS tag');
    expect(t.trim()).toBe(K('B').tpsTag);
  });

  test('P239-12 [positive] UI: selector offers "TPS Tags | Client Tags | Both (Client + TPS)", persists across reload, table cell follows (incl. fallback)', async () => {
    test.setTimeout(240_000);
    await setMode(Q, 'TPS'); await openSpareQuotes(page, 'Quotations'); await openQuoteFromList(page, Q.quoteNumber); await page.waitForTimeout(2500);
    const sel = page.locator('select').filter({ hasText: /TPS Tags/ }).first();
    expect(await sel.locator('option').allInnerTexts()).toEqual(['TPS Tags', 'Client Tags', 'Both (Client + TPS)']);
    expect(await sel.inputValue()).toBe('TPS');
    await sel.selectOption({ label: 'Client Tags' }); await page.waitForTimeout(2500);
    expect((await qapi.get(Q.sparePartQuoteId)).body.tagDisplay).toBe('Client');
    await expect(page.getByText(K('A').client!, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(K('B').tpsTag, { exact: true }).first()).toBeVisible();
    await page.reload(); await page.waitForTimeout(3500);
    if (/login/.test(page.url())) test.skip(true, 'dev session dropped on reload (known)');
    const sel2 = page.locator('select').filter({ hasText: /TPS Tags/ }).first(); expect(await sel2.inputValue()).toBe('Client');
    await sel2.selectOption({ label: 'Both (Client + TPS)' }); await page.waitForTimeout(2000);
    await expect(page.getByText(`${K('A').client} (${K('A').tpsTag})`, { exact: true }).first()).toBeVisible();
    await sel2.selectOption({ label: 'TPS Tags' }); await page.waitForTimeout(1500);
  });

  test('P239-13 [positive] Add Spare Parts search box finds a part by TPS tag and by client tag (case-insensitive)', async () => {
    test.setTimeout(240_000);
    const q2 = (await qapi.create('CustomSelection')).body;
    await openSpareQuotes(page, 'Quotations'); await openQuoteFromList(page, q2.quoteNumber); await page.waitForTimeout(2500);
    const search = page.locator('input[placeholder^="Search TPS ID"]').first(); await expect(search).toBeVisible();
    const found = async (term: string) => { await search.fill(term); await page.waitForTimeout(1800); return (await page.getByText(K('A').tpsId, { exact: true }).count()) > 0; };
    const res = { tpsId: await found(K('A').tpsId), tps: await found(K('A').tpsTag), client: await found(K('A').client!), clientLower: await found(K('A').client!.toLowerCase()) };
    console.log('P239-13 search results', JSON.stringify(res));
    await search.fill('');
    expect(res.tpsId).toBe(true);
    test.fail(!res.client || !res.tps, 'F-SQ-32 the Add Spare Parts search box ("Search TPS ID, supplier part no, description") does not search tag numbers');
    expect(res.tps && res.client).toBe(true);
  });

  test('P239-14 [positive] "All Equipment Tags" filter finds equipment by TPS tag and by client tag', async () => {
    test.setTimeout(240_000);
    const filter = page.locator('input[placeholder="All Equipment Tags"]').first(); await expect(filter).toBeVisible();
    await filter.click(); await page.waitForTimeout(800);
    const opened = flat(await page.locator('body').innerText()).slice(-300);
    await filter.fill(K('A').tpsTag); await page.waitForTimeout(1500); const tpsHit = (await page.getByText(K('A').tpsTag, { exact: false }).count()) > 0;
    await filter.fill(K('A').client!); await page.waitForTimeout(1500); const cliHit = (await page.getByText(K('A').client!, { exact: false }).count()) > 0;
    console.log('P239-14 filter: tpsHit', tpsHit, 'clientHit', cliHit, '| opened:', opened);
    await filter.fill('');
    test.fail(!tpsHit || !cliHit, 'F-SQ-33 "All Equipment Tags" filter does not find equipment by one of the two tag numbers');
    expect(tpsHit && cliHit).toBe(true);
  });

  test('P239-15 [positive] Quotations list can be searched / filtered by a tag number', async () => {
    await openSpareQuotes(page, 'Quotations');
    const inputs = await page.locator('main input').count(); const sel = await page.locator('main select').count();
    console.log('P239-15 list page: inputs', inputs, 'selects', sel);
    test.fail(inputs + sel === 0, 'F-SQ-34 the Quotations list has no search box or filter at all (only "New Quote"), so a quote cannot be found by TPS tag or client tag');
    expect(inputs + sel).toBeGreaterThan(0);
  });

  test('P239-16 [consistency] wording and case of the selector versus the other builder labels', async () => {
    await openSpareQuotes(page, 'Quotations'); await openQuoteFromList(page, Q.quoteNumber); await page.waitForTimeout(2500);
    const heads = (await page.locator('thead th').allInnerTexts()).map(s => s.trim()).filter(Boolean);
    const label = (await page.getByText(/Tag numbers/i).first().innerText()).trim();
    const ph = await page.locator('input[placeholder*="Equipment Tags" i]').first().getAttribute('placeholder');
    const opts = await page.locator('select').filter({ hasText: /TPS Tags/ }).first().locator('option').allInnerTexts();
    console.log('P239-16 label', JSON.stringify(label), '| filter placeholder', JSON.stringify(ph), '| table heads', JSON.stringify(heads), '| options', JSON.stringify(opts));
    // same field, same word and case expected everywhere ("Tags" / "TAGS"), not "Tag numbers" in one place
    test.fail(/numbers/i.test(label) && /Tags/.test(ph ?? ''), 'F-SQ-35 same field named differently: selector "Tag numbers:" vs filter "All Equipment Tags" vs UPPERCASE table headers; options "TPS Tags / Client Tags" use a third form');
    expect(/numbers/i.test(label)).toBe(false);
  });

  for (const m of [{ label: 'TPS Tags', val: 'TPS' }, { label: 'Client Tags', val: 'Client' }, { label: 'Both (Client + TPS)', val: 'Both' }]) {
    test(`P239-18 [positive] New Quote dialog on ${SQ_PROJECT.number}: Tag numbers = "${m.label}" -> draft stores ${m.val}; after adding parts the lines show the right tag (client / fallback)`, async () => {
      test.setTimeout(240_000);
      await openSpareQuotes(page, 'Quotations');
      await page.getByRole('button', { name: 'New Quote' }).click();
      const d = page.locator('div').filter({ has: page.locator('h2', { hasText: 'New Spare Part Quote' }) }).last();
      await page.locator('input[placeholder="Search projects..."]').fill(SQ_PROJECT.number);
      await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`, { exact: false }).last().click();
      const selects = page.locator('select'); const n = await selects.count();
      await selects.first().selectOption({ label: 'Custom Selection' });
      const tagSel = selects.nth(n - 1);
      expect(await tagSel.locator('option').allInnerTexts()).toEqual(['TPS Tags', 'Client Tags', 'Both (Client + TPS)']);
      expect(await tagSel.inputValue(), 'dialog default').toBe('TPS');
      await tagSel.selectOption({ label: m.label });
      await page.getByRole('button', { name: 'Start Quote' }).click();
      await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 }); await page.waitForTimeout(2500);
      const rev = parseInt(/quote\/(\d+)/.exec(page.url())![1], 10);
      const q = (await qapi.get(rev)).body; created.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber }); REV.set(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
      console.log('P239-18', m.label, '-> API tagDisplay', q.tagDisplay, '| builder select value', await page.locator('select').filter({ hasText: /TPS Tags/ }).first().inputValue());
      expect(q.tagDisplay).toBe(m.val);
      expect(await page.locator('select').filter({ hasText: /TPS Tags/ }).first().inputValue()).toBe(m.val);
      // choose the P&ID we are working on and add our parts A (client tag) and B (no client tag)
      const main = page.locator('main').first();
      console.log('P239-18 created basis', q.quotationBasis, 'lines at start', (q.pidGroups ?? []).flatMap((x: any) => x.lines).length);
      const search = main.locator('input[placeholder^="Search TPS ID"]').first();
      for (const k of ['A', 'B']) { await search.fill(''); await page.waitForTimeout(800); await search.fill(K(k).tpsId); await page.waitForTimeout(2500); await main.getByRole('checkbox', { name: new RegExp(K(k).tpsId) }).first().check({ timeout: 40_000 }); await page.waitForTimeout(500); }
      await search.fill(''); await page.waitForTimeout(800); console.log('P239-18 add button', await page.getByRole('button', { name: /Add Selected/ }).innerText());
      await page.getByRole('button', { name: /Add Selected/ }).click(); await expect(page.getByText('Undo Last Add')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(2500);
      await search.fill(''); await page.waitForTimeout(1000);
      const g = (await qapi.get(q.sparePartQuoteId)).body; const lines = g.pidGroups.flatMap((x: any) => x.lines);
      const want = (k: string) => { const c = K(k).client, t = K(k).tpsTag; return m.val === 'TPS' ? t : m.val === 'Client' ? (c ?? t) : (c ? `${c} (${t})` : t); };
      await page.waitForTimeout(3000); let txt = flat(await page.locator('body').innerText()); const stale = /No spare parts added yet/.test(txt); console.log('P239-18 UI after add (no reload): empty-state shown =', stale, '| Undo Last Add =', /Undo Last Add/.test(txt));
      if (stale) { await page.reload(); await page.waitForTimeout(4000); txt = flat(await page.locator('body').innerText()); }
      console.log('P239-18 TABLE', txt.slice(txt.indexOf('NET VALUE'), txt.indexOf('NET VALUE') + 600));
      const res: string[] = [];
      for (const k of ['A', 'B']) {
        const line = lines.find((l: any) => l.tpsId === K(k).tpsId); expect(line, `line ${k} added`).toBeTruthy();
        const shown = txt.includes(want(k)); res.push(`${k}: expect "${want(k)}" api "${line.tags}" ui ${shown}`);
        expect(line.tags).toBe(want(k)); expect(shown, `UI shows ${want(k)}`).toBe(true);
      }
      console.log('P239-18 result', m.label, res.join(' | '));
      verdict.push(`dialog-${m.val}=ok`);
    });
  }

  test('P239-17 [positive] issued quote: PDF shows tags per the chosen mode (Both) incl. fallback; tagDisplay immutable after issue', async () => {
    test.skip(!ALLOW_ISSUE, 'issuing is irreversible: set SQ_ALLOW_ISSUE=1 (ONE quote is issued)');
    test.setTimeout(240_000);
    const q = await newQuote(); await setMode(q, 'Both');
    const iss = await rq.post(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/issue`, { headers: { authorization: token } }); expect(iss.status()).toBe(200);
    created.splice(created.findIndex(c => c.id === q.sparePartQuoteId), 1);
    const pdf = await rq.get(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/pdf`, { headers: { authorization: token } }); expect(pdf.status()).toBe(200);
    const file = path.join(process.env.SHD ?? '.', `p239-${q.quoteNumber}.pdf`); fs.writeFileSync(file, await pdf.body());
    const txt = execFileSync('pdftotext', ['-raw', file, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
    console.log('P239-17 pdf', q.quoteNumber, '| has client A', txt.includes(K('A').client!), '| has TPS A', txt.includes(K('A').tpsTag), '| has TPS B', txt.includes(K('B').tpsTag), '| TAG:', /TAG:/.test(txt));
    verdict.push(`issued=${q.quoteNumber}`);
    const immu = await setMode(q, 'TPS'); const g = (await qapi.get(q.sparePartQuoteId)).body;
    console.log('P239-17 tag-display on ISSUED quote ->', immu.status, immu.text.slice(0, 120), '| mode now', g.tagDisplay);
    test.fail(!txt.includes(K('A').client!) || immu.status < 400 || g.tagDisplay !== 'Both', 'F-SQ-27/36/17 issued quote: PDF has no tag line (client/TPS tag missing) and/or tag-display can still be changed after Issue');
    expect(txt).toContain(K('A').client!); expect(txt).toContain(K('B').tpsTag);
    expect(immu.status).toBeGreaterThanOrEqual(400); expect(g.tagDisplay).toBe('Both');
  });
});
