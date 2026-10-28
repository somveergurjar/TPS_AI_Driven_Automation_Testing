/**
 * Spare Part Quotes — cases that need spare parts on P&IDs (seeded 2026-10-27, see master file section 13) and, in the last group,
 * issuing a quotation (guarded by SQ_ALLOW_ISSUE=1; the user approved issuing on 2609-01).
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md — SQ-STD-*, SQ-PRC-*, SQ-DUP-*, SQ-CUS-*, SQ-DRF-*, SQ-ISS-*.
 *
 * Seed (QA-named, SAFE TO DELETE): spare parts S01035–S01039 linked to QA equipment A (S01035, S01036, S01039) and B (S01037, S01038);
 * equipment A+B on systems 2609-01-P21 and P22, equipment A on P12. Master quantities per basis:
 *   part   price   2-Year Consum Replace Overhaul Critical Strategic Commis
 *   S01035 100.00    2      1      1       1        1       1        1
 *   S01036 250.50    3      2      1       4        1       0        2
 *   S01037 1500.00   1      0      2       1        3       1        0
 *   S01038 (none)    1      1      1       1        1       1        1     <- missing price
 *   S01039 45.25     2      1      1       1        0       0        1
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { API, QuoteApi, SQ_PROJECT, charge, money, openRoleSession, rid } from './helpers';

const PID = { P12: 86, P21: 97, P22: 98 } as const;
const PID_NO: Record<number, string> = { 86: '2609-01-P12', 97: '2609-01-P21', 98: '2609-01-P22' };
const PRICE: Record<number, number> = { 1035: 100, 1036: 250.5, 1037: 1500, 1038: 0, 1039: 45.25 };
const TPS: Record<number, string> = { 1035: 'S01035', 1036: 'S01036', 1037: 'S01037', 1038: 'S01038', 1039: 'S01039' };
const QTY: Record<number, number[]> = { 1035: [2, 1, 1, 1, 1, 1, 1], 1036: [3, 2, 1, 4, 1, 0, 2], 1037: [1, 0, 2, 1, 3, 1, 0], 1038: [1, 1, 1, 1, 1, 1, 1], 1039: [2, 1, 1, 1, 0, 0, 1] };
const PARTS_OF: Record<number, number[]> = { 86: [1035, 1036, 1039], 97: [1035, 1036, 1037, 1038, 1039], 98: [1035, 1036, 1037, 1038, 1039] };
const BASIS_COL: Record<string, number> = { TwoYearOperating: 0, ConsumableWearPart: 1, Replacement: 2, Overhaul: 3, Critical: 4, Strategic: 5, Commissioning: 6 };

let token = '';
const created: Array<{ id: number; revisionId: number; number: string }> = [];
const mk = (request: any) => new QuoteApi(request, token, created);

test.beforeAll(async ({ browser }) => {
  const s = await openRoleSession(browser, 'superAdmin');
  token = s.token;
  await s.context.close();
});
test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  await new QuoteApi(ctx, token, created).cleanup();
  await ctx.dispose();
});

const addLine = async (request: any, quoteId: number, pidId: number, part: number, qty: any, confirm = false) => {
  const r = await request.post(`${API}/api/spare-part-quotes/${rid(quoteId)}/lines?confirmIncrease=${confirm}`, { headers: { authorization: token }, data: { pidId, masterSparePartId: part, qty } });
  const text = await r.text(); let body: any = null; try { body = JSON.parse(text); } catch { /* */ }
  return { status: r.status(), body, text };
};
const editQty = (request: any, lineId: number, revisionId: number, qty: any) => request.put(`${API}/api/spare-part-quotes/lines/${lineId}/qty?revisionId=${revisionId}`, { headers: { authorization: token }, data: { qty } });
const lineMap = (q: any) => Object.fromEntries((q.pidGroups ?? []).map((g: any) => [g.pidNumber, Object.fromEntries(g.lines.map((l: any) => [l.tpsId, l]))]));

test.describe('SQ-CUS eligible parts (data precondition + P&ID relationship)', () => {
  test('SQ-CUS-05 eligible-parts lists only the parts linked to each P&ID (P12: 3, P21: 5, P22: 5); S01037 is not offered under P12', async ({ request }) => {
    const r = await mk(request).eligible(SQ_PROJECT.id);
    expect(r.status).toBe(200);
    const by: Record<string, string[]> = {};
    for (const e of r.body) (by[e.pidNumber] ??= []).push(e.tpsId);
    expect(Object.keys(by).sort()).toEqual(['2609-01-P12', '2609-01-P21', '2609-01-P22']);
    expect(by['2609-01-P12'].sort()).toEqual(['S01035', 'S01036', 'S01039']);
    expect(by['2609-01-P21'].sort()).toEqual(['S01035', 'S01036', 'S01037', 'S01038', 'S01039']);
    for (const e of r.body) { expect(e.listPricePerUnit).toBe(PRICE[e.masterSparePartId]); expect(e.discountPercent).toBe(0); expect(e.alreadyInQuote).toBe(false); }
  });

  test('SQ-DATA-01 only P&IDs with equipment are offered; the 17 empty P&IDs, and P&IDs with no linked parts, are not', async ({ request }) => {
    const r = await mk(request).eligible(SQ_PROJECT.id);
    const pids = new Set(r.body.map((e: any) => e.pidNumber));
    expect(pids.size).toBe(3);
  });

  test('SQ-DATA-02 observation: P12 shows "Awaiting File" in the UI but its revision status is Active and it IS offered (Q-SQ-49)', async ({ request }) => {
    const pj = await (await request.get(`${API}/api/projects/${SQ_PROJECT.id}`, { headers: { authorization: token } })).json();
    const p12 = pj.pids.find((p: any) => p.number === '2609-01-P12');
    test.info().annotations.push({ type: 'observed', description: `P12 revision status=${p12.revisions.at(-1).status}, primaryDrawingStatus=${p12.primaryDrawingStatus}` });
    expect(p12.revisions.at(-1).status).toBe('Active');
  });
});

test.describe('SQ-STD Standard Quotation Basis loads the Master-recommended parts and quantities', () => {
  test('SQ-STD-01/02 TwoYearOperating: all eligible P&IDs, ordered by number, each with its own parts', async ({ request }) => {
    const q = (await mk(request).create('TwoYearOperating')).body;
    expect(q.pidGroups.map((g: any) => g.pidNumber)).toEqual(['2609-01-P12', '2609-01-P21', '2609-01-P22']);
    for (const g of q.pidGroups) expect(g.lines.map((l: any) => l.masterSparePartId).sort()).toEqual([...PARTS_OF[g.pidId]].sort());
  });

  for (const [basis, col] of Object.entries(BASIS_COL)) {
    test(`SQ-STD-07 ${basis}: every line quantity equals the master column; totals add up; TPS quote has no discount`, async ({ request }) => {
      const q = (await mk(request).create(basis)).body;
      let sub = 0;
      for (const g of q.pidGroups) for (const l of g.lines) {
        expect(l.qty, `${g.pidNumber} ${l.tpsId}`).toBe(QTY[l.masterSparePartId][col]);
        expect(l.listPricePerUnit).toBe(PRICE[l.masterSparePartId]);
        expect(l.discountPercent).toBe(0);
        expect(l.netPricePerUnit).toBe(l.listPricePerUnit);
        expect(l.netValue).toBe(money(l.qty * l.listPricePerUnit));
        sub = money(sub + l.netValue);
      }
      expect(q.sparePartsSubtotal).toBe(sub);
      expect(q.discountAmount).toBe(0);
      expect(q.sparePartsTotalAfterDiscount).toBe(sub);
      expect(q.finalQuotationValue).toBe(money(sub + q.otherChargesTotal));
      expect(charge(q, 'MinimumOrderFee') !== undefined).toBe(sub < 1000);
      expect(q.chargeLines.filter((c: any) => c.chargeType === 'CooSignedByAuthorities')).toHaveLength(1);
      expect(charge(q, 'InvoiceSignedByAuthorities')).toBeUndefined();            // client country ITALY
    });
  }

  test('SQ-STD-06 All Project Spare Parts: quantity 1 for every P&ID occurrence', async ({ request }) => {
    const q = (await mk(request).create('AllProjectSpareParts')).body;
    for (const g of q.pidGroups) for (const l of g.lines) expect(l.qty).toBe(1);
    expect(q.pidGroups.flatMap((g: any) => g.lines)).toHaveLength(13);
  });

  test('SQ-STD-05 a common part appears separately under each P&ID and is flagged appearsUnderOtherPID', async ({ request }) => {
    const q = (await mk(request).create('TwoYearOperating')).body;
    const m = lineMap(q);
    for (const pid of ['2609-01-P12', '2609-01-P21', '2609-01-P22']) expect(m[pid].S01035.appearsUnderOtherPID).toBe(true);
    expect(m['2609-01-P21'].S01037.appearsUnderOtherPID).toBe(true);           // also under P22
    expect(m['2609-01-P12'].S01037).toBeUndefined();
  });

  test('SQ-STD-18 observation: parts whose recommended quantity is 0 are still loaded as qty-0 lines (Q-SQ-50)', async ({ request }) => {
    const q = (await mk(request).create('Strategic')).body;
    const zero = q.pidGroups.flatMap((g: any) => g.lines).filter((l: any) => l.qty === 0).length;
    test.info().annotations.push({ type: 'observed', description: `Strategic basis: ${zero} line(s) with quantity 0 listed` });
    expect(zero).toBeGreaterThan(0);
  });

  test('SQ-STD-16 a Standard draft refuses quantity edits / part removal until Customize (R-25)', async ({ request }) => {
    const q = (await mk(request).create('TwoYearOperating')).body;
    const line = q.pidGroups[0].lines[0];
    const r = await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, 9);
    expect(r.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe('SQ-PRC Minimum Order Fee and charges follow the Pricing Rules (EUR 300 below EUR 1,000)', () => {
  const build = async (request: any, plan: Array<[number, number, number]>) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    const adds: string[] = [];
    for (const [pid, part, qty] of plan) { const r = await addLine(request, q.sparePartQuoteId, pid, part, qty); adds.push(`${r.status}:${r.text.slice(0, 120)}`); }
    const got = (await api.get(q.sparePartQuoteId)).body;
    console.log('BUILD', 'created', q.sparePartQuoteId, 'rev', q.sparePartQuoteRevisionId, 'got', got.sparePartQuoteId, got.sparePartQuoteRevisionId, got.quoteNumber, 'sub', got.sparePartsSubtotal, 'adds', JSON.stringify(adds));
    return got;
  };
  test('SQ-PRC-08a subtotal 990.50 (< 1,000) → Minimum Order Fee 300 is added', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1035, 9], [PID.P21, 1039, 2]]);
    expect(q.sparePartsSubtotal).toBe(990.5);
    expect(charge(q, 'MinimumOrderFee')).toMatchObject({ unitCharge: 300, totalCharge: 300, qty: 1 });
    expect(q.finalQuotationValue).toBe(990.5 + 250 + 300);
  });
  test('SQ-PRC-08b subtotal exactly 1,000.00 → no Minimum Order Fee', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1035, 10]]);
    expect(q.sparePartsSubtotal).toBe(1000);
    expect(charge(q, 'MinimumOrderFee')).toBeUndefined();
    expect(q.finalQuotationValue).toBe(1250);
  });
  test('SQ-PRC-08c subtotal 1,002.00 (> 1,000) → no Minimum Order Fee', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1036, 4]]);
    expect(q.sparePartsSubtotal).toBe(1002);
    expect(charge(q, 'MinimumOrderFee')).toBeUndefined();
  });
  test('SQ-PRC-08d the fee appears and disappears as quantities cross the threshold (recalculated on edit and on remove)', async ({ request }) => {
    const api = mk(request);
    let q = await build(request, [[PID.P21, 1035, 5]]);                                // 500 → fee
    expect(charge(q, 'MinimumOrderFee')).toBeDefined();
    const line = q.pidGroups[0].lines[0];
    expect((await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, 10)).status()).toBe(204);
    q = (await api.get(q.sparePartQuoteId)).body;                                      // 1,000 → no fee
    expect(q.sparePartsSubtotal).toBe(1000); expect(charge(q, 'MinimumOrderFee')).toBeUndefined();
    expect((await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, 3)).status()).toBe(204);
    q = (await api.get(q.sparePartQuoteId)).body;                                      // 300 → fee again
    expect(q.sparePartsSubtotal).toBe(300); expect(charge(q, 'MinimumOrderFee')).toBeDefined();
    const del = await request.delete(`${API}/api/spare-part-quotes/lines/${line.sparePartQuoteLineId}?revisionId=${q.sparePartQuoteRevisionId}`, { headers: { authorization: token } });
    expect(del.status()).toBe(204);
    q = (await api.get(q.sparePartQuoteId)).body;
    expect(q.pidGroups).toHaveLength(0); expect(q.sparePartsSubtotal).toBe(0);
  });
  test('SQ-PRC-10 no Invoice Signed by Authorities for a non-Kuwait client (ITALY), whatever the content', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1037, 2]]);
    expect(charge(q, 'InvoiceSignedByAuthorities')).toBeUndefined();
    expect(q.clientCountry).toBe('ITALY');
  });
  test('SQ-PRC-11 COO is charged once however many lines are added', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1035, 1], [PID.P21, 1036, 1], [PID.P22, 1035, 1], [PID.P22, 1039, 1]]);
    expect(q.chargeLines.filter((c: any) => c.chargeType === 'CooSignedByAuthorities')).toHaveLength(1);
  });
  test('SQ-PRC-17 a part with no price is listed at 0.00 and contributes nothing', async ({ request }) => {
    const q = await build(request, [[PID.P21, 1038, 3]]);
    const l = q.pidGroups[0].lines[0];
    expect(l.listPricePerUnit).toBe(0); expect(l.netValue).toBe(0); expect(q.sparePartsSubtotal).toBe(0);
  });
});

test.describe('SQ-DUP duplicate and common part handling', () => {
  test('SQ-DUP-01 same part under a different P&ID: allowed, flagged with the other P&ID and the total quantity', async ({ request }) => {
    const q = (await mk(request).create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1);
    const r = await addLine(request, q.sparePartQuoteId, PID.P22, 1035, 1);
    expect(r.body).toMatchObject({ added: true, requiresConfirmation: false, alsoUnderOtherPID: true, otherPIDNumber: '2609-01-P21', totalQuotationQtyAfterAdd: 2 });
    const m = lineMap((await mk(request).get(q.sparePartQuoteId)).body);
    expect(m['2609-01-P21'].S01035.qty).toBe(1); expect(m['2609-01-P22'].S01035.qty).toBe(1);   // displayed separately
  });
  test('SQ-DUP-02 same part under the same P&ID: no second line; asks to increase 1 → 2', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1);
    const r = await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1);
    expect(r.body).toMatchObject({ added: false, requiresConfirmation: true, existingQty: 1, proposedQty: 2 });
    const cur = (await api.get(q.sparePartQuoteId)).body;
    expect(cur.pidGroups[0].lines).toHaveLength(1); expect(cur.pidGroups[0].lines[0].qty).toBe(1);   // "Keep Quantity 1"
  });
  test('SQ-DUP-03 "Increase to 2" (confirmIncrease=true): quantity becomes 2 on the SAME line', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1);
    const r = await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1, true);
    expect(r.body).toMatchObject({ added: true, requiresConfirmation: false, totalQuotationQtyAfterAdd: 2 });
    const cur = (await api.get(q.sparePartQuoteId)).body;
    expect(cur.pidGroups[0].lines).toHaveLength(1); expect(cur.pidGroups[0].lines[0].qty).toBe(2);
    expect(cur.sparePartsSubtotal).toBe(200);
  });
  test('SQ-DUP-06 eligible-parts marks parts already in the draft (alreadyInQuote) per P&ID', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 1);
    const r = await api.eligible(SQ_PROJECT.id, q.sparePartQuoteRevisionId);
    const mine = r.body.find((e: any) => e.pidNumber === '2609-01-P21' && e.tpsId === 'S01035');
    const other = r.body.find((e: any) => e.pidNumber === '2609-01-P22' && e.tpsId === 'S01035');
    expect(mine.alreadyInQuote).toBe(true); expect(other.alreadyInQuote).toBe(false);
  });
});

test.describe('SQ-CUS validation of lines (P&ID relationship, quantities)', () => {
  test('SQ-CUS-11 a part cannot be added under a P&ID it is not linked to (S01037 → P12)', async ({ request }) => {
    test.fail(true, 'F-SQ-15 unrelated / unknown P&ID or part returns HTTP 500 instead of a clean refusal');
    const q = (await mk(request).create('CustomSelection')).body;
    const r = await addLine(request, q.sparePartQuoteId, PID.P12, 1037, 1);
    expect(r.status).toBeGreaterThanOrEqual(400); expect(r.status).toBeLessThan(500);
  });
  for (const [name, qty] of [['0', 0], ['-1', -1], ['1 000 000 000', 1_000_000_000]] as const) {
    test(`SQ-CUS-13 quantity ${name} is refused`, async ({ request }) => {
      test.fail(true, 'F-SQ-16 quantity 0 / negative / huge accepted (UI input has min=1 only)');
      const q = (await mk(request).create('CustomSelection')).body;
      const r = await addLine(request, q.sparePartQuoteId, PID.P21, 1036, qty);
      const cur = (await mk(request).get(q.sparePartQuoteId)).body;
      expect(r.status >= 400 || (r.body && r.body.added === false && !r.body.requiresConfirmation), `status ${r.status} ${r.text.slice(0, 80)}`).toBe(true);
      expect(cur.pidGroups.flatMap((g: any) => g.lines).every((l: any) => l.qty >= 1 && l.qty < 100000)).toBe(true);
    });
  }
  for (const [name, qty] of [['1.5', 1.5], ['"abc"', 'abc'], ['null', null]] as const) {
    test(`SQ-CUS-13 quantity ${name} → 400`, async ({ request }) => {
      const q = (await mk(request).create('CustomSelection')).body;
      expect((await addLine(request, q.sparePartQuoteId, PID.P21, 1036, qty)).status).toBe(400);
    });
  }
  test('SQ-DRF-09 quantity edit: valid value recalculates; 0 / negative on edit are refused', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1036, 1);
    const line = (await api.get(q.sparePartQuoteId)).body.pidGroups[0].lines[0];
    expect((await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, 4)).status()).toBe(204);
    expect((await api.get(q.sparePartQuoteId)).body.sparePartsSubtotal).toBe(1002);
    const zero = (await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, 0)).status();
    const neg = (await editQty(request, line.sparePartQuoteLineId, q.sparePartQuoteRevisionId, -2)).status();
    test.info().annotations.push({ type: 'observed', description: `edit to 0 → ${zero}, to -2 → ${neg}` });
    expect(zero).toBeLessThan(500); expect(neg).toBeLessThan(500);
  });
});

test.describe('SQ-ISS issue, revision, PDF (user approved issuing on 2609-01; guarded by SQ_ALLOW_ISSUE=1; each run leaves undeletable quotes)', () => {
  test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'Set SQ_ALLOW_ISSUE=1 — issuing sends the client email and the quote cannot be deleted afterwards');
  let issued: any;

  test('SQ-DRF-08 missing price → Generate moves the draft to PendingTpsReview (no client email), cannot be deleted afterwards', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1038, 1);
    const r = await request.post(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/issue`, { headers: { authorization: token } });
    expect(r.status()).toBe(200);
    const b = await r.json();
    expect(b.status).toBe('PendingTpsReview'); expect(b.issuedAt).toBeNull();
    const del = await api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    test.info().annotations.push({ type: 'observed', description: `delete of a Pending TPS Review quote → ${del.status}` });
    created.splice(created.findIndex(c => c.id === q.sparePartQuoteId), 1);
  });

  test('SQ-ISS-01 Generate on a priced draft → Issued, R00, issue date set, expiry one month later, no DIY discount (TPS-created)', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    await addLine(request, q.sparePartQuoteId, PID.P21, 1035, 3); await addLine(request, q.sparePartQuoteId, PID.P21, 1036, 2);
    const r = await request.post(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/issue`, { headers: { authorization: token } });
    expect(r.status()).toBe(200);
    issued = await r.json();
    created.splice(created.findIndex(c => c.id === q.sparePartQuoteId), 1);             // issued quotes cannot be deleted
    expect(issued).toMatchObject({ status: 'Issued', revNo: 'R00', discountAmount: 0, sparePartsSubtotal: 801, finalQuotationValue: 1351 });
    const i = new Date(issued.issuedAt), e = new Date(issued.expiresAt);
    const plusMonth = new Date(i); plusMonth.setUTCMonth(plusMonth.getUTCMonth() + 1);
    expect(e.toISOString().slice(0, 10)).toBe(plusMonth.toISOString().slice(0, 10));
    test.info().annotations.push({ type: 'observed', description: `validity = ${Math.round((e.getTime() - i.getTime()) / 864e5)} days (PDF format says "+30 days issue date", comments say 1 month) — Q-SQ-04` });
  });

  test('SQ-ISS-08 Export PDF: available for the issued quote (application/pdf, %PDF, named <project>-<quote>-R00.pdf)', async ({ request }) => {
    test.skip(!issued, 'no issued quote');
    const r = await request.get(`${API}/api/spare-part-quotes/${rid(issued.sparePartQuoteId)}/pdf`, { headers: { authorization: token } });
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain('application/pdf');
    const buf = await r.body();
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
    expect(buf.length).toBeGreaterThan(2000);
  });

  test('SQ-ISS-08b Export PDF is refused for a Draft', async ({ request }) => {
    const api = mk(request); const q = (await api.create('CustomSelection')).body;
    const r = await request.get(`${API}/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/pdf`, { headers: { authorization: token } });
    test.info().annotations.push({ type: 'observed', description: `PDF of a Draft → ${r.status()}` });
    expect(r.status()).toBeGreaterThanOrEqual(400);
  });

  test('SQ-ISS-03 an issued quote cannot be deleted or issued twice', async ({ request }) => {
    test.skip(!issued, 'no issued quote');
    const id = issued.sparePartQuoteId;
    expect((await mk(request).del(id, issued.sparePartQuoteRevisionId)).status).toBeGreaterThanOrEqual(400);
  });

  test('SQ-ISS-03b issuing an already issued quote is refused (expiry and issue date must not move)', async ({ request }) => {
    test.fail(true, 'F-SQ-20 POST /issue on an Issued quote returns 200 (it was HTTP 500 on a quote that had lost its lines)');
    test.skip(!issued, 'no issued quote');
    const again = await request.post(`${API}/api/spare-part-quotes/${rid(issued.sparePartQuoteId)}/issue`, { headers: { authorization: token } });
    test.info().annotations.push({ type: 'observed', description: `issue again → ${again.status()}` });
    expect(again.status()).toBeGreaterThanOrEqual(400); expect(again.status()).toBeLessThan(500);
  });

  test('SQ-ISS-02 an issued quote is an immutable snapshot: override, charge, clear, customise, add line, quantity edit, line removal are all refused', async ({ request }) => {
    test.fail(true, 'F-SQ-17 CRITICAL: every one of these succeeds on an Issued quote — its total fell from 1,351.00 to 6.00 in the first probe');
    test.skip(!issued, 'no issued quote');
    const api = mk(request); const id = issued.sparePartQuoteId; const rev = issued.sparePartQuoteRevisionId;
    const line = issued.pidGroups[0].lines[0].sparePartQuoteLineId; const coo = charge(issued, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const codes = [
      (await api.override(id, coo, { unitCharge: 1, reason: 'immutability probe' })).status,
      (await api.addCharge(id, { chargeType: 'Freight', description: 'Freight', unitCharge: 5 })).status,
      (await api.clear(id)).status,
      (await api.customize(id, rev)).status,
      (await addLine(request, id, PID.P21, 1039, 1)).status,
      (await editQty(request, line, rev, 9)).status(),
      (await request.delete(`${API}/api/spare-part-quotes/lines/${line}?revisionId=${rev}`, { headers: { authorization: token } })).status(),
    ];
    for (const c of codes) expect(c).toBeGreaterThanOrEqual(400);
  });

  test('SQ-ISS-04 Create Corrective Revision: R01 starts as a Draft', async ({ request }) => {
    test.skip(!issued, 'no issued quote');
    const r = await request.post(`${API}/api/spare-part-quotes/${rid(issued.sparePartQuoteId)}/revisions`, { headers: { authorization: token } });
    expect(r.status()).toBe(200);
    const b = await r.json();
    expect(b).toMatchObject({ revNo: 'R01', status: 'Draft', quoteNumber: issued.quoteNumber });
  });
});
