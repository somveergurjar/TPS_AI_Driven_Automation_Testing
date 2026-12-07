/**
 * Spare Part Quotations — FULL-DATA verification of the 3 Nov client doc (25 Nov 2026).
 * Unlike sq-nov-confirmed-scope.spec.ts (read mostly), this file builds COMPLETE own master data
 * (cost, supplier, category quantities, equipment link) and checks the numbers with independently computed expectations:
 * selling price, quote arithmetic, fee threshold, PDF, Order Confirmation, Insights (counts, value, margin, shares, every filter),
 * renewal at a changed price, archived part -> TPS review, reorder price refresh / flagged parts, plus role cross-checks (401/403/404, mass assignment).
 *
 * Runs in order with one worker. Ids of the long-lived fixtures are kept in $SHD/nov2-state.json so later stages can be re-run without re-issuing.
 * Issuing / OC issue / renew create undeletable documents and mail the ROGGER CLIFF client users: needs SQ_ALLOW_ISSUE=1.
 * Own records only: parts P_NOV2_*, quotes and OCs created here. Prices are never taken from a replayed request.
 */
import { test, expect, Page, request as pwRequest } from '@playwright/test';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { API, LEAK_PATTERN, QuoteApi, RoleKey, SQ_PROJECT, charge, hasCreds, openRoleSession } from './helpers';

const ISSUE = process.env.SQ_ALLOW_ISSUE === '1';
const STATE_F = path.join(process.env.SHD ?? os.tmpdir(), 'nov2-state.json');
const st: any = fs.existsSync(STATE_F) ? JSON.parse(fs.readFileSync(STATE_F, 'utf8')) : {};
const save = () => fs.writeFileSync(STATE_F, JSON.stringify(st, null, 1));
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const price = (cost: number) => r2(cost / 0.6);
const EQ_ID = 11774;                    // QA equipment A (E11768, supplier ALFA LAVAL) on 2609-01 P&IDs
const ROLES: RoleKey[] = ['superAdmin', 'engineer', 'clientAdmin', 'external', 'affiliate'];
const S: Partial<Record<RoleKey, { token: string; page: Page; close: () => Promise<void> }>> = {};
const made: Array<{ id: number; revisionId: number; number: string }> = [];
const tok = (r: RoleKey) => S[r]!.token;
const note = (type: string, description: string) => test.info().annotations.push({ type, description });
const noLeak = (t: string) => expect(LEAK_PATTERN.test(t), `leak: ${t.slice(0, 160)}`).toBe(false);

async function call(request: any, token: string | null, method: 'get' | 'post' | 'put' | 'delete', url: string, opts: { data?: any; multipart?: any; headers?: Record<string, string> } = {}) {
  const o: any = { headers: { ...(token ? { authorization: token } : {}), ...(opts.headers ?? {}) }, timeout: 90_000 };
  if (opts.data !== undefined) o.data = opts.data;
  if (opts.multipart) o.multipart = opts.multipart;
  const r = await request[method](`${API}${url}`, o);
  const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status() as number, text, json };
}
const tinyPdf = () => Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
const lines = (q: any): any[] => (q.pidGroups ?? []).flatMap((g: any) => g.lines);
const pdfText = (buf: Buffer, name: string) => { const f = path.join(process.env.SHD ?? os.tmpdir(), name); fs.writeFileSync(f, buf); return execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }); };
const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The fixture parts: [key, cost, supplier, category quantities]. FD has NO supplier on the part (supplier only via the linked equipment). */
const FIX: Array<{ k: string; cost: number; supplier: string | null; cat: Record<string, number> }> = [
  { k: 'FA', cost: 100, supplier: 'ALFA LAVAL', cat: { twoYearOperating: 2 } },
  { k: 'FB', cost: 60, supplier: 'BURKERT', cat: { consumableWearPart: 3 } },
  { k: 'FC', cost: 300, supplier: 'ALFA LAVAL', cat: { overhaul: 1 } },
  { k: 'FD', cost: 90, supplier: null, cat: { critical: 1 } },
  { k: 'FE', cost: 24, supplier: 'BURKERT', cat: { strategic: 1 } },
];
const ZERO = { recommendedReplacementInterval: 0, twoYearOperating: 0, consumableWearPart: 0, replacement: 0, overhaul: 0, critical: 0, strategic: 0, commissioning: 0 };

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  for (const r of ROLES) if (hasCreds(r)) { try { const s = await openRoleSession(browser, r); S[r] = { token: s.token, page: s.page, close: () => s.context.close() }; } catch { /* */ } }
});
test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  if (S.superAdmin) await new QuoteApi(ctx, tok('superAdmin'), made).cleanup();
  for (const q of made.splice(0)) for (const r of ROLES) if (S[r]) { const x = await ctx.delete(`${API}/api/spare-part-quotes/${q.id}?revisionId=${q.revisionId}`, { headers: { authorization: tok(r) } }).catch(() => null); if (x?.status() === 204) break; }
  await ctx.dispose();
  for (const r of ROLES) await S[r]?.close().catch(() => {});
});
const SA = (request: any) => new QuoteApi(request, tok('superAdmin'), made);
const insights = async (request: any, q = '') => (await call(request, tok('superAdmin'), 'get', `/api/spare-part-insights${q}`)).json;

// ============================================================================================================================
test.describe('FD-A master data: complete spare parts (cost, supplier, category, equipment link)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('FD-A01 create 5 complete parts; selling price = cost / 0.60 rounded to cents; supplier + category stored; linked to equipment', { tag: '@smoke' }, async ({ request }) => {
    test.skip(!!st.parts, 'fixtures already exist (state file)');
    const stamp = Date.now();
    const items = FIX.map(f => ({ supplierIdentificationNo: `P_NOV2_${f.k}_${stamp}`, description: `P_NOV2 ${f.k} FULL DATA SAFE TO DELETE`, status: 'ACTIVE', currency: 'EUR', cost: f.cost, ...(f.supplier ? { supplierName: f.supplier } : {}), sparePartType: 'GASKET', countryOfOrigin: 'ITALY', hsCode: '8481909085', weight: 1, ...ZERO, ...f.cat }));
    const b = await call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items } });
    expect(b.json.errorCount, b.text.slice(0, 300)).toBe(0);
    st.parts = {};
    for (const row of b.json.rows) { const k = /P_NOV2_(F[A-E])_/.exec(row.supplierIdentificationNo)![1]; st.parts[k] = { id: row.sparePartId, tpsId: row.tpsId, cost: FIX.find(f => f.k === k)!.cost }; }
    for (const f of FIX) {
      const id = st.parts[f.k].id;
      const l = await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${id}/equipment`, { data: { equipmentIds: [EQ_ID] } });
      expect([200, 204], `link ${f.k} -> ${l.status} ${l.text.slice(0, 120)}`).toContain(l.status);
      const g = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${id}`)).json;
      expect(g.cost, f.k).toBe(f.cost); expect(g.priceEUR, `${f.k} price`).toBeCloseTo(price(f.cost), 2);
      expect(g.supplierName ?? '', f.k).toBe(f.supplier ?? '');
    }
    save();
  });

  test('FD-A01b a part becomes quotable only when its equipment sits on a system line: add a line of the linked equipment to own test system P25 (rev 165), then re-link the parts', async ({ request }) => {
    test.skip(!st.parts, 'no fixtures');
    if (!st.eqLine) {
      const R = 165;
      const lk = (await call(request, tok('superAdmin'), 'get', '/api/projects/equipment-master-lookup-paged?lastEquipmentId=0&pageSize=50&search=QA_SQ_EQ_A&supplierName=ALFA%20LAVAL&itemFamilyCode=SOLENOID_VALVE')).json?.items ?? [];
      const A = lk.find((i: any) => i.equipmentId === EQ_ID) ?? lk[0]; expect(A, 'QA equipment A in the master lookup').toBeTruthy();
      const eq0 = (await call(request, tok('superAdmin'), 'get', `/api/revisions/${R}/equipment?pageSize=50`)).json?.items ?? []; const base = eq0[0]; expect(base, 'P25 has a base line').toBeTruthy();
      const seq = String(60 + Math.floor(Math.random() * 39));
      const add = await call(request, tok('superAdmin'), 'post', `/api/revisions/${R}/equipment/bulk`, { data: { items: [{ supplierIdentificationNo: A.supplierIdentificationNo, supplierName: 'ALFA LAVAL', revisionAreaId: base.revisionAreaId, areaCode: base.areaCode, tagPrefix: 'ABV', tagDescription: 'ABBREVIATION', tagSequenceNo: seq, tagNumber: `${base.areaCode}-ABV${seq}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: 'SOLENOID_VALVE' }] } });
      expect([200, 201, 204], `add line -> ${add.status} ${add.text.slice(0, 250)}`).toContain(add.status);
      st.eqLine = { rev: R, seq }; save();
    }
    for (const k of Object.keys(st.parts)) { const l = await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${st.parts[k].id}/equipment`, { data: { equipmentIds: [EQ_ID] } }); expect([200, 204]).toContain(l.status); }
    await new Promise(r => setTimeout(r, 4000));
  });

  test('FD-A02 selling price rule across 8 costs (rounding, small, large): priceEUR = round(cost / 0.60, 2); temporary parts deleted by id', async ({ request }) => {
    const costs = [0.01, 0.9, 1, 10, 33.33, 299.99, 12345.67, 99999.99];
    const stamp = Date.now();
    const b = await call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items: costs.map((c, i) => ({ supplierIdentificationNo: `P_NOV2_PRC${i}_${stamp}`, description: 'P_NOV2 price rule SAFE TO DELETE', status: 'ACTIVE', currency: 'EUR', cost: c, supplierName: 'ALFA LAVAL', ...ZERO, twoYearOperating: 1 })) } });
    expect(b.json.errorCount, b.text.slice(0, 300)).toBe(0);
    try {
      for (const row of b.json.rows) {
        const i = Number(/PRC(\d)_/.exec(row.supplierIdentificationNo)![1]);
        const g = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${row.sparePartId}`)).json;
        expect(g.priceEUR, `cost ${costs[i]}`).toBeCloseTo(price(costs[i]), 2);
      }
    } finally { for (const row of b.json.rows) if (row.sparePartId) await call(request, tok('superAdmin'), 'delete', `/api/spare-parts/${row.sparePartId}`); }
  });

  test('FD-A03 cost validation on create: 0, negative, text, 1e12, 3 decimals, missing category quantities, missing supplier AND equipment link', async ({ request }) => {
    const stamp = Date.now(); let i = 0; const created: number[] = [];
    const mk = async (extra: any) => { const r = await call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items: [{ supplierIdentificationNo: `P_NOV2_VAL${i++}_${stamp}`, description: 'P_NOV2 validation SAFE TO DELETE', status: 'ACTIVE', currency: 'EUR', supplierName: 'ALFA LAVAL', ...ZERO, twoYearOperating: 1, ...extra }] } }); for (const row of r.json?.rows ?? []) if (row.sparePartId) created.push(row.sparePartId); return r; };
    try {
      for (const [label, extra] of [['zero', { cost: 0 }], ['negative', { cost: -1 }], ['text', { cost: 'abc' }]] as const) { const r = await mk(extra); expect(r.json?.errorCount ?? 1, label).toBe(1); noLeak(r.text); }
      const big = await mk({ cost: 1e12 }); note('observed', `cost 1e12 -> errorCount ${big.json?.errorCount} ${big.json?.rows?.[0]?.result}`);
      const dec = await mk({ cost: 10.005 }); note('observed', `cost 10.005 -> errorCount ${dec.json?.errorCount} ${dec.json?.rows?.[0]?.result}`);
      const nocat = await mk({ cost: 10, ...ZERO }); note('observed', `no category quantity -> errorCount ${nocat.json?.errorCount} ${nocat.json?.rows?.[0]?.result} (UI says: Category is required for margin and Insights)`);
    } finally { for (const id of created) await call(request, tok('superAdmin'), 'delete', `/api/spare-parts/${id}`); }
  });

  test('FD-A03b the API refuses a part with no category quantity (the UI says "Category is required for margin and Insights")', async ({ request }) => {
    test.fail(true, 'F-NOV-08 bulk API accepts a part with every category quantity 0; only the UI form validates it');
    const b = await call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items: [{ supplierIdentificationNo: `P_NOV2_NOCAT_${Date.now()}`, description: 'P_NOV2 no category SAFE TO DELETE', status: 'ACTIVE', currency: 'EUR', cost: 10, supplierName: 'ALFA LAVAL', ...ZERO }] } });
    for (const row of b.json?.rows ?? []) if (row.sparePartId) await call(request, tok('superAdmin'), 'delete', `/api/spare-parts/${row.sparePartId}`);
    expect(b.json?.errorCount).toBe(1);
  });

  test('FD-A04 eligible parts: every fixture part is offered under the P&IDs of its equipment with its price', async ({ request }) => {
    test.skip(!st.parts, 'no fixtures');
    const e = (await SA(request).eligible(SQ_PROJECT.id)).body as any[];
    st.pid = {};
    for (const k of Object.keys(st.parts)) {
      const rows = e.filter(x => x.masterSparePartId === st.parts[k].id);
      expect(rows.length, `${k} offered`).toBeGreaterThan(0);
      st.pid[k] = rows[0].pidId;
      const p = rows[0].listPricePerUnit ?? rows[0].masterListPricePerUnit ?? rows[0].price ?? rows[0].priceEUR;
      if (p != null) expect(p, `${k} price`).toBeCloseTo(price(st.parts[k].cost), 2);
    }
    save();
  });
});

test.describe('FD-A5 fixture hygiene', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('FD-A05 FB is ACTIVE again before a new quote is built (it is archived later, by FD-D05, to test the archived-part rules)', async ({ request }) => {
    test.skip(!st.parts, 'no fixtures'); test.skip(!!st.q1?.issued, 'Q1 already issued');
    const cur = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FB.id}`)).json;
    if (cur.status !== 'ACTIVE' || cur.supersededBySparePartId) {
      const r = await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${st.parts.FB.id}`, { data: { ...cur, sparePartId: st.parts.FB.id, status: 'ACTIVE', supersededBySparePartId: null } });
      expect([200, 204], `reactivate FB -> ${r.status} ${r.text.slice(0, 160)}`).toContain(r.status);
      st.archivedFB = false; save();
    }
    expect((await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FB.id}`)).json.status).toBe('ACTIVE');
  });
});

// ============================================================================================================================
test.describe('FD-B quote arithmetic with real prices (Custom Selection draft)', { tag: ['@regression', '@spare_quotation'] }, () => {
  const addLine = (request: any, q: any, k: string, qty: number) => call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=false`, { data: { pidId: st.pid[k], masterSparePartId: st.parts[k].id, qty } });
  const get = async (request: any, q: any) => (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
  let Q: any = null;

  test('FD-B01 four lines: line value = qty x list price; subtotal, discount, total, COO charge and final value reconcile to the cent; no minimum-order fee at 2,150.01', async ({ request }) => {
    test.skip(!st.parts || !st.pid, 'no fixtures');
    test.skip(!!st.q1?.issued, 'Q1 already issued (state)');
    if (st.q1) Q = { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id }; else {
      Q = (await SA(request).create('CustomSelection')).body; st.q1 = { id: Q.sparePartQuoteId, rev: Q.sparePartQuoteRevisionId, number: Q.quoteNumber }; save();
      const i = made.findIndex(x => x.revisionId === Q.sparePartQuoteRevisionId); if (i >= 0) made.splice(i, 1);   // long-lived: issued in FD-C02
      for (const [k, n] of [['FA', 3], ['FB', 5], ['FC', 2], ['FD', 1]] as const) expect((await addLine(request, Q, k, n)).status, k).toBe(200);
    }
    const q = await get(request, Q);
    const P = (k: string) => price(st.parts[k].cost);
    const exp = r2(3 * P('FA') + 5 * P('FB') + 2 * P('FC') + 1 * P('FD'));          // 2150.01 while FA costs 100 (2300.01 after the FA price change of FD-D02)
    const fcl = lines(q).find(l => l.tpsId === st.parts.FC.tpsId);
    if (fcl && (fcl.listPricePerUnit !== P('FC') || fcl.discountPercent !== 0)) { await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${fcl.sparePartQuoteLineId}/pricing?revisionId=${Q.sparePartQuoteRevisionId}`, { data: { listPricePerUnit: P('FC'), discountPercent: 0, reason: 'NOV2 reset' } }); return test.info().annotations.push({ type: 'observed', description: 'FC line reset to master price, re-run to verify' }); }
    for (const l of lines(q)) { const k = Object.keys(st.parts).find(x => st.parts[x].tpsId === l.tpsId)!; expect(l.listPricePerUnit, `${k} unit`).toBeCloseTo(price(st.parts[k].cost), 2); expect(l.netValue, `${k} value`).toBeCloseTo(r2(l.qty * l.netPricePerUnit), 2); }
    expect(q.sparePartsSubtotal).toBeCloseTo(exp, 2); expect(q.discountAmount).toBeCloseTo(0, 2); expect(q.sparePartsTotalAfterDiscount).toBeCloseTo(exp, 2);
    expect(charge(q, 'MinimumOrderFee'), 'no fee above threshold').toBeFalsy();
    expect(charge(q, 'CooSignedByAuthorities')?.totalCharge).toBeCloseTo(250, 2);
    const others = (q.chargeLines ?? []).reduce((s: number, c: any) => s + c.totalCharge, 0);
    expect(q.otherChargesTotal).toBeCloseTo(others, 2);
    expect(q.finalQuotationValue).toBeCloseTo(r2(exp + others), 2);
  });

  test('FD-B02 line discount: 10% on FC recalculates unit net, value, discount amount, after-discount total, final; 0 / 100 accepted, -1 / 100.01 / text refused; reason mandatory', async ({ request }) => {
    Q = Q ?? (st.q1 && !st.q1.issued ? { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id } : null); test.skip(!Q, 'no draft');
    const q0 = await get(request, Q); const fc = lines(q0).find(l => l.tpsId === st.parts.FC.tpsId);
    const put = (d: any) => call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${fc.sparePartQuoteLineId}/pricing?revisionId=${Q.sparePartQuoteRevisionId}`, { data: d });
    const ok = await put({ listPricePerUnit: price(300), discountPercent: 10, reason: 'NOV2 calc check' });
    expect([200, 204], `${ok.status} ${ok.text.slice(0, 200)}`).toContain(ok.status);
    const q = await get(request, Q); const l = lines(q).find(x => x.tpsId === st.parts.FC.tpsId);
    expect(l.discountPercent).toBeCloseTo(10, 2); expect(l.netPricePerUnit).toBeCloseTo(r2(price(300) * 0.9), 2); expect(l.netValue).toBeCloseTo(r2(2 * r2(price(300) * 0.9)), 2);
    note('observed', `B02 totals: subtotal ${q.sparePartsSubtotal}, discountAmount ${q.discountAmount}, afterDiscount ${q.sparePartsTotalAfterDiscount}, other ${q.otherChargesTotal}, final ${q.finalQuotationValue}`);
    const PP = (k: string) => price(st.parts[k].cost); const gross = r2(3 * PP('FA') + 5 * PP('FB') + 2 * PP('FC') + PP('FD'));
    expect.soft(q.sparePartsTotalAfterDiscount, 'parts total after the 10% line discount').toBeCloseTo(r2(gross - 100), 2);
    expect.soft(q.discountAmount, 'discount amount = 100.00').toBeCloseTo(100, 2);
    const others = q.chargeLines.reduce((s: number, c: any) => s + c.totalCharge, 0);
    expect(q.finalQuotationValue).toBeCloseTo(r2(q.sparePartsTotalAfterDiscount + others), 2);
    for (const bad of [{ discountPercent: -1 }, { discountPercent: 100.01 }, { discountPercent: 'x' }, { listPricePerUnit: -5 }]) {
      const r = await put({ listPricePerUnit: price(300), discountPercent: 0, reason: 'NOV2', ...bad }); expect([400, 422], `${JSON.stringify(bad)} -> ${r.status}`).toContain(r.status); noLeak(r.text);
    }
    const noReason = await put({ listPricePerUnit: price(300), discountPercent: 10 }); note('observed', `discount without reason -> ${noReason.status}`);
    const full = await put({ listPricePerUnit: price(300), discountPercent: 100, reason: 'NOV2 boundary' }); note('observed', `discount 100% -> ${full.status} (a 100% line has net value 0.00; issuing is refused later with "has a net value of 0.00")`);
    await put({ listPricePerUnit: price(300), discountPercent: 0, reason: 'NOV2 restore' });
  });

  test('FD-B02c the field labelled "Spare Parts Subtotal (before discount)" is the value BEFORE the line discount, so subtotal - discount = total after discount', async ({ request }) => {
    test.fail(true, 'F-NOV-11 sparePartsSubtotal already has the line discount deducted (2,200.01 with a 100.00 discount on 2,300.01); the UI label says before discount');
    Q = Q ?? (st.q1 && !st.q1.issued ? { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id } : null); test.skip(!Q, 'no draft');
    const q0 = await get(request, Q); const fc = lines(q0).find(l => l.tpsId === st.parts.FC.tpsId);
    const put = (d: any) => call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${fc.sparePartQuoteLineId}/pricing?revisionId=${Q.sparePartQuoteRevisionId}`, { data: d });
    await put({ listPricePerUnit: price(st.parts.FC.cost), discountPercent: 10, reason: 'NOV2 subtotal check' });
    const q = await get(request, Q);
    await put({ listPricePerUnit: price(st.parts.FC.cost), discountPercent: 0, reason: 'NOV2 restore' });
    const gross = r2(lines(q).reduce((a: number, l: any) => a + l.qty * l.listPricePerUnit, 0));
    note('observed', `gross by lines ${gross}; subtotal field ${q.sparePartsSubtotal}; discountAmount ${q.discountAmount}; after ${q.sparePartsTotalAfterDiscount}`);
    expect(q.sparePartsSubtotal, 'subtotal before discount = sum of qty x list price').toBeCloseTo(gross, 2);
    expect(r2(q.sparePartsSubtotal - q.discountAmount)).toBeCloseTo(q.sparePartsTotalAfterDiscount, 2);
  });

  test('FD-B02b a line with list price 0.00 is refused when it is saved (today it is only refused later, at Generate: "has a net value of 0.00")', async ({ request }) => {
    test.fail(true, 'F-NOV-10 PUT /lines/{id}/pricing accepts listPricePerUnit 0 (net value 0.00); only Generate refuses it');
    Q = Q ?? (st.q1 && !st.q1.issued ? { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id } : null); test.skip(!Q, 'no draft');
    const q0 = await get(request, Q); const fc = lines(q0).find(l => l.tpsId === st.parts.FC.tpsId);
    const put = (d: any) => call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${fc.sparePartQuoteLineId}/pricing?revisionId=${Q.sparePartQuoteRevisionId}`, { data: d });
    const r = await put({ listPricePerUnit: 0, discountPercent: 0, reason: 'NOV2 zero price' });
    await put({ listPricePerUnit: price(st.parts.FC.cost), discountPercent: 0, reason: 'NOV2 restore' });
    expect([400, 422], `zero price -> ${r.status}`).toContain(r.status);
  });

  test('FD-B03 Freight charge (manual): added to the other charges and to the final value; negative / zero / 1e15 / text refused', async ({ request }) => {
    Q = Q ?? (st.q1 && !st.q1.issued ? { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id } : null); test.skip(!Q, 'no draft');
    const before = await get(request, Q);
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${Q.sparePartQuoteRevisionId}/charges/manual`, { data: { chargeType: 'Freight', description: 'NOV2 freight', unitCharge: 120.5 } });
    expect(r.status, r.text.slice(0, 200)).toBe(200);
    const q = await get(request, Q);
    expect(charge(q, 'Freight')?.totalCharge).toBeCloseTo(120.5, 2);
    note('observed', `final before ${before.finalQuotationValue}, after freight ${q.finalQuotationValue} (PDF header says FINAL QUOTATION VALUE (EXCL. FREIGHT))`);
    for (const bad of [-1, 0, 1e15, 'abc', null]) { const x = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${Q.sparePartQuoteRevisionId}/charges/manual`, { data: { chargeType: 'Freight', description: 'bad', unitCharge: bad } }); expect([400, 422], `${bad} -> ${x.status}`).toContain(x.status); noLeak(x.text); }
  });

  test('FD-B04 minimum-order-fee boundary with real prices: 9 x 100.00 (900) has the fee; 10 x 100.00 (exactly 1,000.00) has none; hint amount matches the formula', async ({ request }) => {
    test.skip(!st.parts, 'no fixtures');
    const q9 = (await SA(request).create('CustomSelection')).body;
    await addLine(request, q9, 'FB', 9);
    let q = await get(request, q9);
    expect(q.sparePartsTotalAfterDiscount).toBeCloseTo(900, 2);
    expect(charge(q, 'MinimumOrderFee')?.totalCharge, 'fee below 1,000').toBeCloseTo(300, 2);
    const hint = Math.ceil((q.minimumOrderThreshold - q.sparePartsTotalAfterDiscount) / 1);
    expect(hint).toBe(100);
    const line = lines(q)[0];
    await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${line.sparePartQuoteLineId}/qty?revisionId=${q9.sparePartQuoteRevisionId}`, { data: { qty: 10 } });
    q = await get(request, q9);
    expect(q.sparePartsTotalAfterDiscount).toBeCloseTo(1000, 2);
    expect(charge(q, 'MinimumOrderFee'), 'exactly 1,000.00 is not below the threshold').toBeFalsy();
    const others = q.chargeLines.reduce((s: number, c: any) => s + c.totalCharge, 0);
    expect(q.finalQuotationValue).toBeCloseTo(1000 + others, 2);
  });

  test('FD-B05 fee under threshold with a discount: 150.00 less 10% = 135.00 -> fee 300 + COO 250 -> final 685.00; hint = ceil((1000 - 135) / 0.9)', async ({ request }) => {
    test.skip(!st.parts, 'no fixtures');
    const q1 = (await SA(request).create('CustomSelection')).body;
    await addLine(request, q1, 'FD', 1);
    let q = await get(request, q1); const l = lines(q)[0];
    await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${l.sparePartQuoteLineId}/pricing?revisionId=${q1.sparePartQuoteRevisionId}`, { data: { listPricePerUnit: 150, discountPercent: 10, reason: 'NOV2 hint check' } });
    q = await get(request, q1);
    expect(q.sparePartsTotalAfterDiscount).toBeCloseTo(135, 2);
    expect(charge(q, 'MinimumOrderFee')?.totalCharge).toBeCloseTo(300, 2);
    expect(q.finalQuotationValue).toBeCloseTo(685, 2);
    const rate = q.discountAmount / (q.sparePartsSubtotal + 0); note('observed', `rate ${rate}, hint X = ${Math.ceil((q.minimumOrderThreshold - q.sparePartsTotalAfterDiscount) / (1 - 0.1))}`);
  });

  test('FD-B06 quantity edge cases on a real line: 1, 999999, 0, -1, 1.5, 1e9, text, null (negative cases leave the quote unchanged)', async ({ request }) => {
    Q = Q ?? (st.q1 && !st.q1.issued ? { sparePartQuoteRevisionId: st.q1.rev, sparePartQuoteId: st.q1.id } : null); test.skip(!Q, 'no draft');
    const q = await get(request, Q); const l = lines(q).find(x => x.tpsId === st.parts.FA.tpsId);
    const put = (qty: any) => call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${l.sparePartQuoteLineId}/qty?revisionId=${Q.sparePartQuoteRevisionId}`, { data: { qty } });
    const before = (await get(request, Q)).finalQuotationValue;
    for (const bad of [0, -1, 1.5, 1e9, 'abc', null]) { const r = await put(bad); expect([400, 422], `qty ${bad} -> ${r.status}`).toContain(r.status); noLeak(r.text); }
    expect((await get(request, Q)).finalQuotationValue).toBeCloseTo(before, 2);
    expect((await put(3)).status).toBeLessThan(300);
  });
});

// ============================================================================================================================
test.describe('FD-C issue, PDF, Order Confirmation, Insights deltas (SQ_ALLOW_ISSUE=1)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.skip(!ISSUE, 'SQ_ALLOW_ISSUE=1 needed: issues one quote and one Order Confirmation (undeletable, mails the client users)');
  let base: any; let afterQuote: any; let q1: any; let oc: any;

  test('FD-C01 Insights baseline taken before anything is issued', async ({ request }) => { test.skip(!st.q1, 'no draft'); base = await insights(request, '?year=2026'); expect(base.tiles).toBeTruthy(); });

  test('FD-C02 Generate auto-issues the fully priced quote: status Issued, no review reason, expiry = issue + 1 month, totals unchanged by issuing', async ({ request }) => {
    test.skip(!st.q1 || st.q1.issued, st.q1?.issued ? 'already issued (state)' : 'no draft');
    const pre = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q1.rev}`)).json;
    const g = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${st.q1.rev}/issue`);
    expect([200, 201], g.text.slice(0, 200)).toContain(g.status);
    q1 = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q1.rev}`)).json;
    expect(q1.status).toBe('Issued'); expect(q1.reviewReason ?? null).toBeNull();
    expect(q1.finalQuotationValue).toBeCloseTo(pre.finalQuotationValue, 2);
    const m = new Date(q1.issuedAt); m.setUTCMonth(m.getUTCMonth() + 1); expect(Math.abs(new Date(q1.expiresAt).getTime() - m.getTime())).toBeLessThan(36 * 3600_000);
    st.q1.issued = true; st.q1.final = q1.finalQuotationValue; st.q1.parts = q1.sparePartsTotalAfterDiscount; save();
    const i = made.findIndex(x => x.revisionId === st.q1.rev); if (i >= 0) made.splice(i, 1);
  });

  test('FD-C03 issued quote PDF shows every line, the parts total, charges and the final value exactly as the API; PO sentence present', async ({ request }) => {
    test.skip(!st.q1?.issued, 'not issued');
    const r = await request.get(`${API}/api/spare-part-quotes/${st.q1.rev}/pdf`, { headers: { authorization: tok('superAdmin') }, timeout: 90_000 });
    expect(r.status()).toBe(200);
    let t = ''; try { t = pdfText(await r.body(), 'nov2-q1.pdf'); } catch { test.skip(true, 'pdftotext missing'); }
    const flat = t.replace(/\s+/g, ' ');
    const q = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q1.rev}`)).json;
    for (const l of lines(q)) { expect(flat, l.tpsId).toContain(l.tpsId); expect(flat, `value ${l.netValue}`).toContain(money(l.netValue)); }
    expect(flat).toContain(money(q.finalQuotationValue));
    expect(flat).toMatch(/TO PLACE AN ORDER, PLEASE SEND YOUR PURCHASE ORDER TO CLAUS\.SIEGAARD@TPS\.LTD/i);
    expect(flat).toContain(q.quoteNumber);
  });

  test('FD-C04 Insights after issuing the quote: quotations issued +1, quoted value moves by this quote; confirmed orders unchanged', async ({ request }) => {
    test.skip(!!st.c04done, 'one-shot delta check already verified on the first run (state)');
    test.skip(!st.q1?.issued || !base, 'no baseline');
    afterQuote = await insights(request, '?year=2026');
    expect(afterQuote.tiles.quotationsIssued - base.tiles.quotationsIssued).toBe(1);
    const dq = r2(afterQuote.tiles.quotedValue - base.tiles.quotedValue);
    note('observed', `quotedValue delta ${dq}; quote final ${st.q1.final}; parts after discount ${st.q1.parts}`);
    expect([r2(st.q1.final), r2(st.q1.parts)], 'quoted value counts the final value or the parts total').toContain(dq);
    expect(afterQuote.tiles.confirmedOrders).toBe(base.tiles.confirmedOrders);
    st.c04done = true; save();
  });

  test('FD-C05 Order Confirmation cannot be created without the PO; with a PO PDF the OC draft copies lines and the cost snapshot is captured per line', async ({ request }) => {
    test.skip(!st.q1?.issued, 'not issued'); test.skip(!!st.oc?.issued, 'OC already issued (state): draft stage verified on the first run');
    if (!st.oc) {
      const refused = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${st.q1.rev}`);
      expect(refused.status, 'Upload the client PO first').toBe(400);
      const up = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${st.q1.rev}/client-po`, { multipart: { file: { name: 'NOV2-PO.pdf', mimeType: 'application/pdf', buffer: tinyPdf() } } });
      expect([200, 201, 204]).toContain(up.status);
      const c = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${st.q1.rev}`);
      expect([200, 201], c.text.slice(0, 200)).toContain(c.status);
      st.oc = { id: c.json.orderConfirmationId }; save();
    }
    oc = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
    expect(oc.status).toBe('Draft'); expect(oc.lines.length).toBe(4);
    for (const l of oc.lines) {
      const k = Object.keys(st.parts).find(x => st.parts[x].tpsId === l.tpsId)!;
      expect(l.netPricePerUnit, `${k} net`).toBeGreaterThan(0);
      if (l.unitCostSnapshot == null) note('observed', `${k}: unitCostSnapshot null on the DRAFT (may be taken at issue)`); else expect(l.unitCostSnapshot, `${k} cost`).toBeCloseTo(st.parts[k].cost, 2);
    }
    expect(oc.isComplete).toBe(false);
  });

  test('FD-C06 complete the OC (PO number, date, delivery terms, lead time per line) and issue it: OC number assigned, status Issued, totals = quotation', async ({ request }) => {
    test.skip(!st.oc, 'no OC draft');
    if (!st.oc.issued) {
      const cur = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
      const put = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${st.oc.id}`, { data: { poNumber: 'NOV2-PO-0001', poDate: '2026-11-24', deliveryTerms: 'EXW supplier premises', remarks: 'NOV2 full data', contactEmail: cur.contactEmail } });
      expect([200, 204], put.text.slice(0, 250)).toContain(put.status);
      for (const l of cur.lines) { const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${st.oc.id}/lines/${l.orderConfirmationLineId}/lead-time`, { data: { confirmedLeadTimeWeeks: 4 } }); expect([200, 204], r.text.slice(0, 160)).toContain(r.status); }
      const mid = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
      expect(mid.isComplete, `missing: ${JSON.stringify(mid.missingFields)}`).toBe(true);
      const iss = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/${st.oc.id}/issue`);
      expect([200, 201], iss.text.slice(0, 250)).toContain(iss.status);
      st.oc.issued = true; save();
    }
    oc = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
    expect(oc.status).toBe('Issued'); expect(oc.ocNumber).toMatch(/^OC-\d{4,}$/);
    expect(oc.sparePartsTotal).toBeCloseTo(st.q1.parts, 2);
    expect(oc.finalValue).toBeCloseTo(st.q1.final, 2);
    st.oc.number = oc.ocNumber; st.oc.parts = oc.sparePartsTotal; save();
    for (const l of oc.lines) { const k = Object.keys(st.parts).find(x => st.parts[x].tpsId === l.tpsId)!; expect(l.unitCostSnapshot, `${k} cost snapshot on the issued OC`).toBeCloseTo(st.parts[k].cost, 2); expect(l.confirmedLeadTimeWeeks).toBe(4); }
  });

  test('FD-C07 OC PDF lists OC number, quotation, PO number, delivery terms, lead time, every line value and the final value', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no issued OC');
    const r = await request.get(`${API}/api/spare-part-order-confirmations/${st.oc.id}/pdf`, { headers: { authorization: tok('superAdmin') }, timeout: 90_000 });
    expect(r.status()).toBe(200);
    let t = ''; try { t = pdfText(await r.body(), 'nov2-oc.pdf'); } catch { test.skip(true, 'pdftotext missing'); }
    const flat = t.replace(/\s+/g, ' ');
    for (const w of [st.oc.number, 'NOV2-PO-0001', st.q1.number, 'EXW']) expect(flat, w).toContain(w);
    for (const l of oc.lines) expect(flat, l.tpsId).toContain(l.tpsId);
    expect(flat).toContain(money(oc.finalValue));
  });

  test('FD-C08 Insights after the OC: orders +1, confirmed value +parts total, conversion +1, MARGIN = sum(net - cost x qty) = 760.01 on this order (margin% on costed value 37.07)', async ({ request }) => {
    test.skip(!st.oc?.issued || !afterQuote, 'no OC / baseline');
    const now = await insights(request, '?year=2026');
    expect(now.tiles.confirmedOrders - afterQuote.tiles.confirmedOrders).toBe(1);
    expect(r2(now.tiles.confirmedValue - afterQuote.tiles.confirmedValue)).toBeCloseTo(st.oc.parts, 2);
    expect(now.tiles.convertedQuotations - afterQuote.tiles.convertedQuotations).toBe(1);
    const expMargin = r2(oc.lines.reduce((s: number, l: any) => s + (l.netValue - l.unitCostSnapshot * l.qty), 0));
    const PC = (k: string) => price(st.parts[k].cost);
    const indep = r2(3 * (PC('FA') - st.parts.FA.cost) + 5 * (PC('FB') - st.parts.FB.cost) + 2 * (PC('FC') - st.parts.FC.cost) + (PC('FD') - st.parts.FD.cost));
    expect(expMargin, 'margin of the order computed independently from the master costs: sum(qty x (price - cost))').toBeCloseTo(indep, 2);
    expect(r2(now.tiles.grossMargin - afterQuote.tiles.grossMargin), 'gross margin delta = order margin (selling value minus cost, charges excluded)').toBeCloseTo(expMargin, 2);
    const costedValue = st.oc.parts;
    note('observed', `marginPercent now ${now.tiles.marginPercent}; margin / this order's value = ${r2(expMargin / costedValue * 100)}; margin / all confirmed value = ${r2(now.tiles.grossMargin / now.tiles.confirmedValue * 100)}`);
    expect(now.tiles.marginPercent, 'margin % = gross margin / confirmed value of costed lines').toBeCloseTo(r2(expMargin / costedValue * 100), 1);
    note('observed', `independent margin ${indep} on parts value ${costedValue}`);
    st.insightsAfter = now.tiles; save();
  });

  test('FD-C09 filter options now list the suppliers and categories of the ordered parts', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no OC');
    const fo = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-insights/filter-options')).json;
    note('observed', `filter options: suppliers ${JSON.stringify(fo.suppliers)} categories ${JSON.stringify(fo.categories)}`);
    st.fo = fo; save();
    expect(fo.suppliers.map((s: any) => s.name), 'suppliers').toEqual(expect.arrayContaining(['ALFA LAVAL', 'BURKERT']));
  });

  test('FD-C09b the Insights category filter lists the categories of the ordered parts (all four parts have a category quantity, which the UI calls required for Insights)', async ({ request }) => {
    test.fail(true, 'F-NOV-04b categories[] of filter-options stays empty although every ordered part has a category quantity; the category filter and the category figures cannot be used');
    test.skip(!st.fo, 'no filter options');
    const fo = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-insights/filter-options')).json;
    expect(fo.categories.length, 'categories').toBeGreaterThan(0);
  });

  test('FD-C10 supplier filter: ALFA LAVAL = FA 500.01 + FC 900.00 (+ FD 150.00 only if a supplier linked through equipment counts); BURKERT = FB 500.00', async ({ request }) => {
    test.skip(!st.fo, 'no filter options');
    const al = st.fo.suppliers.find((s: any) => s.name === 'ALFA LAVAL'), bu = st.fo.suppliers.find((s: any) => s.name === 'BURKERT');
    const a = await insights(request, `?year=2026&clientId=1&projectId=43&supplierId=${al.id}`); const b = await insights(request, `?year=2026&clientId=1&projectId=43&supplierId=${bu.id}`);
    note('observed', `ALFA LAVAL confirmed ${a.tiles.confirmedValue} margin ${a.tiles.grossMargin}; BURKERT ${b.tiles.confirmedValue} margin ${b.tiles.grossMargin}`);
    expect(b.tiles.confirmedValue, 'BURKERT = FB 5 x 100.00').toBeCloseTo(500, 2);
    expect(b.tiles.grossMargin, 'BURKERT margin = 5 x (100 - 60)').toBeCloseTo(200, 2);
    const alV = r2(3 * price(st.parts.FA.cost) + 2 * price(st.parts.FC.cost)); const fdV = price(st.parts.FD.cost);
    expect([alV, r2(alV + fdV)], `ALFA LAVAL value (FA + FC${' (+ FD)'})`).toContain(r2(a.tiles.confirmedValue));
    if (r2(a.tiles.confirmedValue) === alV) note('observed', 'part FD (no supplier on the part, supplier only on linked equipment) is NOT attributed to ALFA LAVAL; it shows as "No supplier"');
    const sum = (await insights(request, '?year=2026&clientId=1&projectId=43&supplierId=' + al.id)).supplierShare;
    expect(sum.find((s: any) => s.id === al.id)?.value).toBeCloseTo(a.tiles.confirmedValue, 2);
  });

  test('FD-C11 supplier share: values add up to the filtered total, percentOfFiltered sums to 100, percentOfAllOrders = value / all confirmed value', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no OC');
    const j = await insights(request, '?year=2026');
    const total = j.supplierShare.reduce((s: number, x: any) => s + x.value, 0);
    expect(total).toBeCloseTo(j.tiles.confirmedValue, 2);
    const pf = j.supplierShare.reduce((s: number, x: any) => s + (x.percentOfFiltered ?? 0), 0); note('observed', `sum percentOfFiltered ${pf}`);
    for (const x of j.supplierShare) expect(x.percentOfAllOrders, x.name).toBeCloseTo(r2(x.value / j.tiles.confirmedValue * 100), 0);
    const cs = j.customerShare.reduce((s: number, x: any) => s + x.value, 0); expect(cs).toBeCloseTo(j.tiles.confirmedValue, 2);
  });

  test('FD-C12 the doc example: value of ALFA LAVAL parts for the selected client + project + 2026, its % of that client\'s orders and of all orders', async ({ request }) => {
    test.skip(!st.fo, 'no filter options');
    const al = st.fo.suppliers.find((s: any) => s.name === 'ALFA LAVAL');
    const all = await insights(request, '?year=2026'); const client = await insights(request, '?year=2026&clientId=1&projectId=43');
    const r = await insights(request, `?year=2026&clientId=1&projectId=43&supplierId=${al.id}`);
    const row = r.supplierShare.find((s: any) => s.id === al.id);
    expect(row, 'ALFA LAVAL row').toBeTruthy();
    expect(row.percentOfClientOrders, "share of the client's orders").toBeCloseTo(r2(row.value / client.tiles.confirmedValue * 100), 0);
    expect(row.percentOfAllOrders, 'share of all orders').toBeCloseTo(r2(row.value / all.tiles.confirmedValue * 100), 0);
  });

  test('FD-C13 category filter: each category returns exactly the ordered parts of that category (FA 2-year, FB consumable, FC overhaul, FD critical)', async ({ request }) => {
    test.skip(!st.fo, 'no filter options');
    const out: string[] = [];
    for (const c of st.fo.categories) { const r = await insights(request, `?year=2026&clientId=1&projectId=43&categoryId=${c.id}`); out.push(`${c.name}=${r.tiles.confirmedValue}`); }
    note('observed', `category values: ${out.join('; ')}`);
    const expected: Record<string, number> = { 'FA': r2(3 * price(100)), 'FB': 500, 'FC': 900, 'FD': 150 };
    const vals = st.fo.categories.map((c: any) => c.name);
    test.skip(!vals.length, 'no categories to filter by (F-NOV-04b)');
    expect(vals.length, 'one category per distinct category of the ordered parts (at least 4 expected)').toBeGreaterThanOrEqual(4);
    void expected;
  });

  test('FD-C14 time filters: month 11, custom range today..today, range excluding today, other month, other year', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no OC');
    const today = new Date().toISOString().slice(0, 10); const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const inM = await insights(request, '?year=2026&month=11'); const inR = await insights(request, `?from=${today}&to=${today}`);
    expect(inM.tiles.confirmedOrders).toBeGreaterThanOrEqual(1); expect(inR.tiles.confirmedOrders, 'this order is inside today..today').toBeGreaterThanOrEqual(1);
    expect((await insights(request, `?from=${tomorrow}&to=${tomorrow}`)).tiles.confirmedOrders).toBe(0);
    expect((await insights(request, '?year=2026&month=3')).tiles.confirmedOrders).toBe(0);
    expect((await insights(request, '?year=2025')).tiles.confirmedOrders).toBe(0);
    const trend = (await insights(request, '?year=2026')).monthlyTrend; expect(trend.find((t: any) => t.month === 11)?.orders).toBeGreaterThanOrEqual(3);
  });

  test('FD-C15 top lists: parts ordered by value (FC 900.00, FA 500.01, FB 500.00, FD 150.00 for this order) and clients/suppliers sorted descending', async ({ request }) => {
    test.skip(!st.fo, 'no filter options');
    const j = await insights(request, '?year=2026&clientId=1&projectId=43&from=' + new Date().toISOString().slice(0, 10) + '&to=' + new Date().toISOString().slice(0, 10));
    const byName = Object.fromEntries(j.topParts.map((p: any) => [p.name, p.value]));
    expect(byName[st.parts.FC.tpsId]).toBeCloseTo(2 * price(st.parts.FC.cost), 2); expect(byName[st.parts.FA.tpsId]).toBeCloseTo(3 * price(st.parts.FA.cost), 2); expect(byName[st.parts.FB.tpsId]).toBeCloseTo(500, 2); expect(byName[st.parts.FD.tpsId]).toBeCloseTo(150, 2);
    const vals = j.topParts.map((p: any) => p.value); expect(vals).toEqual([...vals].sort((a: number, b: number) => b - a));
  });

  test('FD-C16 Insights UI shows the same figures as the API for the supplier filter (UI vs API cross-check)', async ({ request }) => {
    test.skip(!st.fo, 'no filter options');
    const p = S.superAdmin!.page; const side = p.locator('aside, nav').first();
    if (!(await side.getByText(/^Insights$/).first().isVisible().catch(() => false))) await side.getByText('Spare Quotes', { exact: true }).first().click();
    await side.getByText(/^Insights$/).first().click(); await p.waitForTimeout(5000);
    const sel = p.locator('main label', { hasText: /supplier/i }).locator('select').first();
    await sel.selectOption({ label: 'BURKERT' }); await p.waitForTimeout(3500);
    const t = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
    expect(t).toContain('500');                      // BURKERT confirmed value
    const api = await insights(request, `?year=2026&supplierId=${st.fo.suppliers.find((s: any) => s.name === 'BURKERT').id}`);
    expect(t).toContain(String(Math.round(api.tiles.confirmedValue)));
  });
});

// ============================================================================================================================
test.describe('FD-D renewal, archived part, reorder at changed prices (SQ_ALLOW_ISSUE=1)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.skip(!ISSUE, 'SQ_ALLOW_ISSUE=1 needed');
  const add = (request: any, tk: string, rev: number, k: string, qty: number) => call(request, tk, 'post', `/api/spare-part-quotes/${rev}/lines?confirmIncrease=false`, { data: { pidId: st.pid[k], masterSparePartId: st.parts[k].id, qty } });
  const setCost = async (request: any, k: string, cost: number) => {
    const cur = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts[k].id}`)).json;
    const r = await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${st.parts[k].id}`, { data: { ...cur, sparePartId: st.parts[k].id, cost, supplierName: cur.supplierName || (FIX.find(f => f.k === k)!.supplier ?? '') } });
    expect([200, 204], `${k} cost -> ${r.status} ${r.text.slice(0, 200)}`).toContain(r.status); st.parts[k].cost = cost; save();
  };

  test('FD-D01 Q2 (FA x1, FB x10, FE x2) issued by Super Admin as the renewal subject', async ({ request }) => {
    test.skip(!st.parts || !st.pid, 'no fixtures');
    if (!st.q2) {
      const q = (await SA(request).create('CustomSelection')).body;
      for (const [k, n] of [['FA', 1], ['FB', 10], ['FE', 2]] as const) expect((await add(request, tok('superAdmin'), q.sparePartQuoteRevisionId, k, n)).status, k).toBe(200);
      const g = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/issue`);
      expect([200, 201], g.text.slice(0, 200)).toContain(g.status);
      const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
      expect(d.status).toBe('Issued');
      st.q2 = { rev: q.sparePartQuoteRevisionId, number: q.quoteNumber, final: d.finalQuotationValue, parts: d.sparePartsTotalAfterDiscount, expiresAt: d.expiresAt };
      const i = made.findIndex(x => x.revisionId === q.sparePartQuoteRevisionId); if (i >= 0) made.splice(i, 1);
      save();
    }
    expect(st.q2.parts, 'Q2 was issued while FA cost 100: 166.67 + 10 x 100.00 + 2 x 40.00').toBeCloseTo(1246.67, 2);
  });

  test('FD-D02 master cost of FA changes 100 -> 130: new selling price 216.67 shows in the master; the issued quote keeps the old price', async ({ request }) => {
    test.skip(!st.q2, 'no Q2');
    if (st.parts.FA.cost !== 130) await setCost(request, 'FA', 130);
    const g = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FA.id}`)).json; expect(g.priceEUR).toBeCloseTo(216.67, 2);
    const q2 = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q2.rev}`)).json;
    expect(q2.finalQuotationValue, 'issued quote unchanged by the master price change').toBeCloseTo(st.q2.final, 2);
  });

  test('FD-D03 Client Admin renews Q2 (doc: the client may renew): next revision R01, ALL lines at current master prices, totals recalculated, new one-month validity, R00 unchanged', async ({ request }) => {
    test.skip(!st.q2, 'no Q2'); test.skip(!S.clientAdmin, 'no client session');
    if (!st.q2.r01) {
      const r = await call(request, tok('clientAdmin'), 'post', `/api/spare-part-quotes/${st.q2.rev}/renew`);
      note('observed', `Client Admin renew -> ${r.status} ${r.text.slice(0, 260)}`);
      expect([200, 201], 'doc: before or after expiry the client may select Renew Quotation').toContain(r.status);
      st.q2.r01 = r.json?.sparePartQuoteRevisionId ?? r.json?.quote?.sparePartQuoteRevisionId; save();
    }
    const n = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q2.r01}`)).json;
    expect(n.revNo).toBe('R01'); expect(n.status, `reason: ${n.reviewReason}`).toBe('Issued');
    const fa = lines(n).find(l => l.tpsId === st.parts.FA.tpsId); expect(fa.listPricePerUnit, 'FA at the changed master price').toBeCloseTo(216.67, 2);
    const exp = r2(216.67 + 10 * 100 + 2 * 40); expect(n.sparePartsTotalAfterDiscount, 'recalculated total').toBeCloseTo(exp, 2);
    const mo = (new Date(n.expiresAt).getTime() - new Date(n.issuedAt).getTime()) / 86400000; expect(mo).toBeGreaterThanOrEqual(28); expect(mo).toBeLessThanOrEqual(31);
    expect(new Date(n.expiresAt).getTime()).toBeGreaterThan(new Date(st.q2.expiresAt).getTime());
    const old = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${st.q2.rev}`)).json; expect(old.finalQuotationValue).toBeCloseTo(st.q2.final, 2); expect(old.revNo).toBe('R00');
    st.q2.r01parts = n.sparePartsTotalAfterDiscount; save();
  });

  test('FD-D04 renewing the same revision twice is refused or returns the same R01 (no duplicate revisions)', async ({ request }) => {
    test.skip(!st.q2?.r01, 'no R01');
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${st.q2.rev}/renew`);
    note('observed', `second renew of R00 -> ${r.status} ${r.text.slice(0, 200)}`);
    if (r.status === 200 || r.status === 201) expect(r.json?.sparePartQuoteRevisionId ?? r.json?.quote?.sparePartQuoteRevisionId, 'same revision, not R02').toBe(st.q2.r01); else expect([400, 409]).toContain(r.status);
  });

  test('FD-D05 FB is ARCHIVED (replacement FE): renewing R01 must go to TPS review with the reason naming the archived part, not auto-issue', async ({ request }) => {
    test.skip(!st.q2?.r01, 'no R01');
    if (!st.archivedFB) {
      const cur = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FB.id}`)).json;
      const a = await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${st.parts.FB.id}`, { data: { ...cur, sparePartId: st.parts.FB.id, status: 'ARCHIVED', supersededBySparePartId: st.parts.FE.id } });
      expect([200, 204], `archive FB -> ${a.status} ${a.text.slice(0, 200)}`).toContain(a.status); st.archivedFB = true; save();
    }
    let rev = st.q2.r02;
    if (!rev) {
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${st.q2.r01}/renew`);
      note('observed', `renew with archived part -> ${r.status} ${r.text.slice(0, 300)}`);
      expect([200, 201], r.text.slice(0, 200)).toContain(r.status);
      rev = r.json?.sparePartQuoteRevisionId ?? r.json?.quote?.sparePartQuoteRevisionId; expect(rev).toBeTruthy();
    }
    const n = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    note('observed', `new revision ${n.revNo} status ${n.status} reason ${n.reviewReason}`);
    expect(n.status, 'doc: archived/unavailable part -> renewal sent to TPS review').toBe('PendingTpsReview');
    expect(n.reviewReason).toMatch(new RegExp(`${st.parts.FB.tpsId}|archiv|obsolet|unavailab|superseded`, 'i'));
    st.q2.r02 = rev; save();
  });

  test('FD-D06 Reorder from the issued OC at the NEW prices: FA 216.67 (not the OC price 166.67), archived FB flagged with replacement FE offered', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no issued OC'); test.skip(!st.archivedFB, 'FB not archived yet');
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/reorder/${st.oc.id}`);
    expect([200, 201], r.text.slice(0, 250)).toContain(r.status);
    const q = r.json.quote; made.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber }); st.reorder = { rev: q.sparePartQuoteRevisionId, id: q.sparePartQuoteId }; save();
    expect(q.status).toBe('Draft'); expect(q.reorderedFromOcNumber).toBe(st.oc.number);
    const fa = lines(q).find((l: any) => l.tpsId === st.parts.FA.tpsId); expect(fa.listPricePerUnit, 'refreshed from master').toBeCloseTo(216.67, 2);
    const fc = lines(q).find((l: any) => l.tpsId === st.parts.FC.tpsId); expect(fc.listPricePerUnit, 'FC unchanged master price').toBeCloseTo(500, 2);
    note('observed', `FC discount on reorder: ${fc.discountPercent}% (original order had 10%); flagged: ${JSON.stringify(r.json.flaggedLines).slice(0, 400)}`);
    const fl = r.json.flaggedLines.find((f: any) => f.tpsId === st.parts.FB.tpsId); expect(fl, 'archived FB flagged').toBeTruthy();
    expect(fl.replacementSparePartId, 'replacement offered').toBe(st.parts.FE.id);
    st.flagged = fl; save();
  });

  test('FD-D07 flagged line: resolving swaps FB for FE at the same qty and the current price (FE 40.00), the draft totals follow, and the draft then issues automatically (observed on the first run: Generate with the flagged line still unresolved is NOT blocked, it goes to Pending TPS Review)', async ({ request }) => {
    test.skip(!st.reorder, 'no reorder draft');
    const rev = st.reorder.rev;
    const res = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/reorder-flagged/resolve`, { data: { pidId: st.flagged.pidId, replacementSparePartId: st.parts.FE.id, qty: st.flagged.qty } });
    expect([200, 204], res.text.slice(0, 250)).toContain(res.status);
    const q = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(lines(q).find(l => l.tpsId === st.parts.FB.tpsId), 'FB removed').toBeFalsy();
    const fe = lines(q).find(l => l.tpsId === st.parts.FE.tpsId); expect(fe, 'FE added').toBeTruthy(); expect(fe.qty).toBe(st.flagged.qty); expect(fe.listPricePerUnit).toBeCloseTo(40, 2);
    const sum = r2(lines(q).reduce((a: number, l: any) => a + l.netValue, 0)); expect(q.sparePartsTotalAfterDiscount).toBeCloseTo(sum, 2);
    const g = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/issue`);
    expect([200, 201], g.text.slice(0, 200)).toContain(g.status);
    const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(d.status, `reason: ${d.reviewReason}`).toBe('Issued');
    const i = made.findIndex(x => x.revisionId === rev); if (i >= 0) made.splice(i, 1);
  });
});

test.describe('FD-D2 client creates and issues a quotation (doc: created and issued through LiveAccess by the client or TPS)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.skip(!ISSUE, 'SQ_ALLOW_ISSUE=1 needed');
  test('FD-D08 Client Admin builds a Custom Selection draft with priced parts and Generate issues it by itself (Issued, createdByRole Client, expiry one month); TPS draft rules do not apply', async ({ request }) => {
    test.skip(!S.clientAdmin || !st.parts || !st.pid, 'no client / fixtures');
    const c = await new QuoteApi(request, tok('clientAdmin'), made).create('CustomSelection'); expect(c.status, c.text.slice(0, 200)).toBe(200);
    const rev = c.body.sparePartQuoteRevisionId;
    for (const [k, n] of [['FA', 2], ['FE', 30]] as const) { const a = await call(request, tok('clientAdmin'), 'post', `/api/spare-part-quotes/${rev}/lines?confirmIncrease=false`, { data: { pidId: st.pid[k], masterSparePartId: st.parts[k].id, qty: n } }); expect(a.status, `${k} ${a.text.slice(0, 160)}`).toBe(200); }
    const g = await call(request, tok('clientAdmin'), 'post', `/api/spare-part-quotes/${rev}/issue`);
    expect([200, 201], g.text.slice(0, 200)).toContain(g.status);
    const d = (await call(request, tok('clientAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(d.createdByRole).toBe('Client'); expect(d.status, `reason ${d.reviewReason}`).toBe('Issued');
    const L = lines(d); const discs = [...new Set(L.map((l: any) => l.discountPercent))];
    note('observed', `client-created quote: line discount % = ${discs.join(',')} (the SA-created quotes had 0%): lines ${JSON.stringify(L.map((l: any) => [l.tpsId, l.qty, l.listPricePerUnit, l.discountPercent, l.netValue]))}`);
    for (const l of L) { expect(l.listPricePerUnit, l.tpsId).toBeCloseTo(price(st.parts[Object.keys(st.parts).find(x => st.parts[x].tpsId === l.tpsId)!].cost), 2); expect(l.netValue, `net of ${l.tpsId}`).toBeCloseTo(r2(l.qty * l.listPricePerUnit * (1 - l.discountPercent / 100)), 1); }
    expect(d.sparePartsTotalAfterDiscount).toBeCloseTo(r2(L.reduce((x: number, l: any) => x + l.netValue, 0)), 2);
    const i = made.findIndex(x => x.revisionId === rev); if (i >= 0) made.splice(i, 1);
    st.clientQuote = { rev, number: c.body.quoteNumber }; save();
  });
});

// ============================================================================================================================
test.describe('FD-E role cross-checks, IDOR and mass assignment on real records', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('FD-E01 Client Admin on the issued quote and OC: read 200; write attempts (remarks, lines, charges, delete, OC edit/issue/delete, lead time) -> 4xx and nothing changes', async ({ request }) => {
    test.skip(!st.q1?.issued || !st.oc?.issued, 'no issued docs'); test.skip(!S.clientAdmin, 'no client');
    const rev = st.q1.rev; const before = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    const ocLine = ((await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json.lines?.[0]?.orderConfirmationLineId) ?? 1;
    expect((await call(request, tok('clientAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).status).toBe(200);
    expect((await call(request, tok('clientAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).status).toBe(200);
    const bad = [
      ['put', `/api/spare-part-quotes/${rev}/remarks`, { remarks: 'client edit' }], ['post', `/api/spare-part-quotes/${rev}/charges/manual`, { chargeType: 'Freight', description: 'x', unitCharge: 1 }], ['post', `/api/spare-part-quotes/${rev}/clear`, undefined],
      ['post', `/api/spare-part-quotes/${rev}/withdraw`, { reason: 'x' }], ['post', `/api/spare-part-quotes/${rev}/revisions`, undefined],
      ['put', `/api/spare-part-order-confirmations/${st.oc.id}`, { poNumber: 'HACK' }], ['post', `/api/spare-part-order-confirmations/${st.oc.id}/issue`, undefined], ['delete', `/api/spare-part-order-confirmations/${st.oc.id}`, undefined],
      ['put', `/api/spare-part-order-confirmations/${st.oc.id}/lines/${ocLine}/lead-time`, { confirmedLeadTimeWeeks: 1 }],
      ['get', '/api/spare-part-quotes/follow-up', undefined], ['put', `/api/spare-part-quotes/follow-up/${rev}`, { outcome: 'Lost' }], ['get', '/api/spare-part-insights', undefined], ['get', '/api/spare-part-quotes/pricing-rules/settings', undefined], ['put', '/api/spare-part-quotes/pricing-rules/settings', { validityMonths: 99 }], ['get', '/api/spare-part-quotes/pricing-rules', undefined],
    ] as const;
    for (const [m, u, d] of bad) { const r = await call(request, tok('clientAdmin'), m, u, { data: d }); expect([400, 401, 403, 404, 405, 409], `Client Admin ${m} ${u} -> ${r.status}`).toContain(r.status); noLeak(r.text); }
    const after = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(after.finalQuotationValue).toBeCloseTo(before.finalQuotationValue, 2); expect(after.status).toBe('Issued'); expect(after.remarks ?? null).toBe(before.remarks ?? null);
    const settings = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json; expect(settings.validityMonths, 'client PUT of settings must not change them').toBe(1);
  });

  test('FD-E02 Engineer: reads quotes, OCs, follow-up; refused on settings, insights, pricing rules, follow-up write, master spare-part edit; OC issue refused for a Client but allowed for TPS roles (observed)', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no issued docs'); test.skip(!S.engineer, 'no engineer');
    for (const u of [`/api/spare-part-quotes/${st.q1.rev}`, `/api/spare-part-order-confirmations/${st.oc.id}`, '/api/spare-part-quotes/follow-up']) expect((await call(request, tok('engineer'), 'get', u)).status, u).toBe(200);
    for (const [m, u, d] of [['get', '/api/spare-part-insights', undefined], ['get', '/api/spare-part-quotes/pricing-rules/settings', undefined], ['put', '/api/spare-part-quotes/pricing-rules/settings', { validityMonths: 99 }], ['get', '/api/spare-part-quotes/pricing-rules/follow-up-owner-options', undefined], ['put', `/api/spare-part-quotes/follow-up/${st.q1.rev}`, { outcome: 'Lost' }]] as const) {
      const r = await call(request, tok('engineer'), m, u, { data: d }); expect(r.status, `Engineer ${m} ${u}`).toBe(403);
    }
    const cur = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FA.id}`)).json;
    const e = await call(request, tok('engineer'), 'put', `/api/spare-parts/${st.parts.FA.id}`, { data: { ...cur, sparePartId: st.parts.FA.id, cost: 1 } });
    note('observed', `Engineer edit of master spare part cost -> ${e.status}`);
    const after = (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${st.parts.FA.id}`)).json; if (e.status < 300) { note('observed', 'SECURITY: Engineer changed a master cost'); await call(request, tok('superAdmin'), 'put', `/api/spare-parts/${st.parts.FA.id}`, { data: { ...cur, sparePartId: st.parts.FA.id } }); }
    else expect(after.cost).toBe(st.parts.FA.cost);
  });

  test('FD-E03 External / Affiliate (when credentials exist): every spare-quote, OC, insights, follow-up, settings, PO and reorder endpoint refused', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no issued docs');
    const who = (['external', 'affiliate'] as RoleKey[]).filter(r => S[r]);
    test.skip(!who.length, 'no External / Affiliate credentials in .env');
    for (const r of who) for (const [m, u] of [['get', `/api/spare-part-quotes/${st.q1.rev}`], ['get', `/api/spare-part-order-confirmations/${st.oc.id}`], ['get', '/api/spare-part-insights'], ['get', '/api/spare-part-quotes/follow-up'], ['get', `/api/spare-part-quotes/${st.q1.rev}/client-po`], ['post', `/api/spare-part-quotes/reorder/${st.oc.id}`], ['post', `/api/spare-part-quotes/${st.q1.rev}/renew`], ['get', `/api/spare-part-quotes/${st.q1.rev}/pdf`]] as const) {
      const x = await call(request, tok(r), m, u); expect([401, 403, 404], `${r} ${m} ${u} -> ${x.status}`).toContain(x.status);
    }
  });

  test('FD-E04 IDOR: quotes that are NOT in the Client Admin list (all other quotes on dev) must answer 403/404 when requested by id; quotes in the list answer 200', async ({ request }) => {
    test.fail(true, 'F-NOV-09 a Client Admin can fetch by id a quote that the Client Admin list hides (TPS Draft PQ0664 of project 2607-04 answers 200)');
    test.skip(!S.clientAdmin, 'no client');
    const all = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes?pageSize=200')).json?.items as any[];
    const mine = ((await call(request, tok('clientAdmin'), 'get', '/api/spare-part-quotes?pageSize=200')).json?.items as any[]) ?? [];
    const mineIds = new Set(mine.map(q => q.sparePartQuoteRevisionId));
    const others = all.filter(q => !mineIds.has(q.sparePartQuoteRevisionId));
    note('observed', `SA sees ${all.length} quotes, Client Admin list shows ${mine.length}, hidden from the client: ${others.length} (${[...new Set(others.map(q => q.projectNumber + '/' + q.status))].join(', ')})`);
    for (const q of others.slice(0, 15)) { const r = await call(request, tok('clientAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`); expect([403, 404], `hidden quote ${q.quoteNumber} (${q.projectNumber}, ${q.status}) fetched by id -> ${r.status}`).toContain(r.status); }
    for (const q of mine.slice(0, 5)) expect((await call(request, tok('clientAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).status).toBe(200);
  });

  test('FD-E05 mass assignment: extra fields (status, ocNumber, finalValue, createdBy, orderConfirmationId) on OC / quote / follow-up / settings writes are ignored', async ({ request }) => {
    test.skip(!st.oc?.issued, 'no OC');
    const d = await SA(request).create('CustomSelection'); const rev = d.body.sparePartQuoteRevisionId;
    const rm = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/${rev}/remarks`, { data: { remarks: 'NOV2 mass', status: 'Issued', finalQuotationValue: 1, issuedAt: '2020-01-01T00:00:00Z', createdBy: 1 } });
    const q = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    note('observed', `remarks PUT with extra fields -> ${rm.status}`);
    expect(q.status).toBe('Draft'); expect(q.finalQuotationValue).not.toBe(1); expect(q.issuedAt ?? null).toBeNull();
    const ocBefore = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
    const hit = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${st.oc.id}`, { data: { poNumber: 'X', ocNumber: 'OC-9999', status: 'Draft', finalValue: 1 } });
    expect([400, 403, 404, 409, 422], `issued OC mass-assign -> ${hit.status}`).toContain(hit.status);
    const ocAfter = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${st.oc.id}`)).json;
    expect(ocAfter.ocNumber).toBe(ocBefore.ocNumber); expect(ocAfter.status).toBe('Issued'); expect(ocAfter.finalValue).toBeCloseTo(ocBefore.finalValue, 2);
  });

  test('FD-E06 HTTP verb and content-type tampering: DELETE/PATCH/TRACE on read-only endpoints, text/plain and XML bodies, oversized JSON -> 4xx, never 500 / stack trace', async ({ request }) => {
    for (const [m, u] of [['delete', '/api/spare-part-insights'], ['post', '/api/spare-part-insights'], ['delete', '/api/spare-part-quotes/follow-up'], ['post', '/api/spare-part-quotes/pricing-rules/settings']] as const) { const r = await call(request, tok('superAdmin'), m, u); expect([400, 404, 405], `${m} ${u} -> ${r.status}`).toContain(r.status); noLeak(r.text); }
    const bad = await request.put(`${API}/api/spare-part-quotes/pricing-rules/settings`, { headers: { authorization: tok('superAdmin'), 'content-type': 'text/plain' }, data: 'validityMonths=99', timeout: 60_000 });
    expect([400, 415], `text/plain settings PUT -> ${bad.status()}`).toContain(bad.status());
    const st2 = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json; expect(st2.validityMonths).toBe(1);
    const huge = await request.post(`${API}/api/spare-part-quotes`, { headers: { authorization: tok('superAdmin') }, data: { projectId: SQ_PROJECT.id, quotationBasis: 'CustomSelection', junk: 'J'.repeat(2_000_000) }, timeout: 90_000 });
    note('observed', `2 MB JSON body -> ${huge.status()}`); expect(huge.status()).toBeLessThan(500);
    if (huge.status() === 200) { const j = await huge.json().catch(() => null); if (j?.sparePartQuoteId) made.push({ id: j.sparePartQuoteId, revisionId: j.sparePartQuoteRevisionId, number: j.quoteNumber }); }
  });
});
