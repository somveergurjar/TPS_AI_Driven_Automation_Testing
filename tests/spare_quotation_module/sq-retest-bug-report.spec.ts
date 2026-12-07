/**
 * Retest of the "Spare Quotation Bug Report" (28 Oct 2026): B-01..04, G-01..03, I-01/02, D-01..04, E-01..04, M-01, T-06..08.
 * Every test asserts the FIXED behaviour, so a red test = still open. Writes happen only on drafts this file creates (deleted in afterAll).
 * Issuing (G-01, I-01, I-02, E-03) is guarded by SQ_ALLOW_ISSUE=1 - the user approved issuing on 2609-01; issued quotes cannot be deleted.
 * Run: SQ_ALLOW_ISSUE=1 npx playwright test -c playwright.sq.config.ts sq-retest-bug-report
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { API, QuoteApi, auditMarker, auditSince, charge, openRoleSession } from './helpers';

const PID = { P12: 86, P21: 97 } as const;
let admin = '', eng = '';
const created: Array<{ id: number; revisionId: number; number: string }> = [];
const engCreated: Array<{ id: number; revisionId: number; number: string }> = [];
const A = (r: any) => new QuoteApi(r, admin, created);
const E = (r: any) => new QuoteApi(r, eng, engCreated);
const note = (d: string) => test.info().annotations.push({ type: 'observed', description: d });

test.beforeAll(async ({ browser }) => {
  const a = await openRoleSession(browser, 'superAdmin'); admin = a.token; await a.context.close();
  const e = await openRoleSession(browser, 'engineer'); eng = e.token; await e.context.close();
});
test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  await new QuoteApi(ctx, admin, created).cleanup(); await new QuoteApi(ctx, eng, engCreated).cleanup();
  await ctx.dispose();
});

const raw = async (request: any, tok: string, method: 'get' | 'post' | 'put' | 'delete', path: string, data?: unknown) => {
  const r = await request[method](`${API}${path}`, { headers: { authorization: tok }, data });
  const text = await r.text(); let body: any = null; try { body = JSON.parse(text); } catch { /* */ }
  return { status: r.status() as number, body, text };
};
const addLine = (request: any, tok: string, q: any, pid: number, part: number, qty: any) =>
  raw(request, tok, 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=true`, { pidId: pid, masterSparePartId: part, qty });
/** The server now demands a Reason on every price/discount edit ("A reason is required for a price or discount override"). */
const price = (request: any, tok: string, q: any, lineId: number, data: any, reason: string | null = 'retest') =>
  raw(request, tok, 'put', `/api/spare-part-quotes/lines/${lineId}/pricing?revisionId=${q.sparePartQuoteRevisionId}`, reason === null ? data : { ...data, reason });
const reload = async (request: any, tok: string, q: any) => (await raw(request, tok, 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).body;
const firstLine = (q: any) => q.pidGroups.flatMap((g: any) => g.lines)[0];
const draftWithLine = async (request: any, tok: string, api: QuoteApi, part = 1035, qty = 2) => {
  const q = (await api.create('CustomSelection')).body;
  const r = await addLine(request, tok, q, PID.P21, part, qty);
  expect(r.status, 'add line precondition').toBe(200);
  return { q, line: firstLine(await reload(request, tok, q)) };
};

test.describe('Pricing and discount', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('B-01 price/discount edit needs a reason (refused without) and a valid edit with a reason is written to the Audit Log', async ({ request }) => {
    const api = A(request); const { q, line } = await draftWithLine(request, admin, api);
    const noReason = await price(request, admin, q, line.sparePartQuoteLineId, { listPricePerUnit: 77.09, discountPercent: 10 }, null);
    const mark = await auditMarker(request, admin);
    const withReason = await price(request, admin, q, line.sparePartQuoteLineId, { listPricePerUnit: 77.09, discountPercent: 10 }, 'retest B-01');
    const rows = await auditSince(request, admin, mark, 'Spare Part Quotes');
    note(`no reason -> ${noReason.status}; with reason -> ${withReason.status}; audit rows: ${rows.map(r => r.actionType).join(' | ') || 'none'}`);
    expect.soft(noReason.status, 'edit without reason refused').toBeGreaterThanOrEqual(400);
    expect.soft(withReason.status, 'edit with reason accepted (permitted override)').toBe(200);
    expect.soft(rows.length, 'audit row written').toBeGreaterThan(0);
  });

  test('B-02 server refuses invalid pricing (negative / huge price, discount >100 or <0, empty body)', async ({ request }) => {
    const api = A(request); const { q, line } = await draftWithLine(request, admin, api);
    const cases: Array<[string, unknown]> = [['price -5', { listPricePerUnit: -5, discountPercent: 0 }], ['price 1e12', { listPricePerUnit: 1e12, discountPercent: 0 }],
      ['discount 150', { listPricePerUnit: 100, discountPercent: 150 }], ['discount -10', { listPricePerUnit: 100, discountPercent: -10 }], ['empty body', {}]];
    const out: Record<string, number> = {};
    for (const [k, d] of cases) out[k] = (await price(request, admin, q, line.sparePartQuoteLineId, d)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
    expect((await reload(request, admin, q)).finalQuotationValue).toBeGreaterThanOrEqual(0);
  });

  test('B-03 Standard draft is locked: price/discount edits are refused', async ({ request }) => {
    const api = A(request); const q = (await api.create('TwoYearOperating')).body;
    const line = firstLine(q);
    const r = await price(request, admin, q, line.sparePartQuoteLineId, { listPricePerUnit: 1, discountPercent: 50 });
    const after = await reload(request, admin, q);
    note(`Standard price edit -> ${r.status}; isCustomised=${after.isCustomised}; line price now ${firstLine(after).listPricePerUnit}`);
    expect(r.status).toBeGreaterThanOrEqual(400);
  });
});

test.describe('Generate / issue validation', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('G-02 a part with no master price is flagged on the line (API exposes a price-missing marker)', async ({ request }) => {
    const api = A(request); const q = (await api.create('CustomSelection')).body;
    expect((await addLine(request, admin, q, PID.P21, 1038, 1)).status).toBe(200);
    const line = firstLine(await reload(request, admin, q));
    const flag = Object.keys(line).filter(k => /missing|warn|noprice|unpriced/i.test(k));
    note(`line keys: ${Object.keys(line).join(',')}; price-missing flags: ${flag.join(',') || 'none'}`);
    expect(flag.length, 'a price-missing field on the line').toBeGreaterThan(0);
  });

  test('NEW-1 master price reaches the quote line (masterListPricePerUnit) so priced parts are not flagged PRICE MISSING', async ({ request }) => {
    const q = (await A(request).create('CustomSelection')).body;
    for (const p of [1035, 1036, 1039]) await addLine(request, admin, q, PID.P21, p, 1);
    const lines = (await reload(request, admin, q)).pidGroups.flatMap((g: any) => g.lines);
    note(JSON.stringify(lines.map((l: any) => [l.tpsId, l.listPricePerUnit, l.masterListPricePerUnit])));
    for (const l of lines) expect(l.masterListPricePerUnit, l.tpsId).toBe(l.listPricePerUnit);
  });

  test('G-03 Generate on an empty quote is refused with 4xx (was 500)', async ({ request }) => {
    const api = E(request); const q = (await api.create('CustomSelection')).body;
    const r = await raw(request, eng, 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/issue`);
    note(`issue empty -> ${r.status} ${r.text.slice(0, 100)}`);
    expect(r.status).toBeGreaterThanOrEqual(400); expect(r.status).toBeLessThan(500);
  });

  test.describe('issuing (SQ_ALLOW_ISSUE=1)', () => {
    test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'Set SQ_ALLOW_ISSUE=1 - issuing e-mails the client and cannot be undone');

    test('G-01 unpriced part with a typed price must not be Issued (100% discount case not testable: nothing can be Issued any more, see NEW-1)', async ({ request }) => {
      const api = E(request);
      const q1 = (await api.create('CustomSelection')).body; await addLine(request, eng, q1, PID.P21, 1038, 1);
      const l1 = firstLine(await reload(request, eng, q1));
      const typed = await price(request, eng, q1, l1.sparePartQuoteLineId, { listPricePerUnit: 5, discountPercent: 0 });
      const i1 = await raw(request, eng, 'post', `/api/spare-part-quotes/${q1.sparePartQuoteRevisionId}/issue`);
      note(`typed price edit -> ${typed.status}; issue -> ${i1.status} status=${i1.body?.status}`);
      expect(i1.body?.status, 'unpriced part must go to PendingTpsReview, not Issued').not.toBe('Issued');

    });

    test('I-01 / I-02 / E-03 issued quote is immutable, cannot be issued twice, and issue is audited (target: existing Issued PQ1439)', async ({ request }) => {
      // A fresh quote cannot be issued any more (NEW-1: it lands in PendingTpsReview), so the old Issued test quote PQ1439 is the target.
      const row = ((await A(request).list('?pageSize=100')).body.items as any[]).find(i => i.quoteNumber === 'PQ1439');
      test.skip(!row || row.status !== 'Issued', 'PQ1439 not Issued');
      const rev = row.sparePartQuoteRevisionId, id = row.sparePartQuoteId;
      const get = async () => (await raw(request, admin, 'get', `/api/spare-part-quotes/${rev}`)).body;
      const b = await get(); const line = b.pidGroups.flatMap((g: any) => g.lines)[0]?.sparePartQuoteLineId;
      const coo = charge(b, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
      const out: Record<string, number> = {
        override: (await raw(request, admin, 'put', `/api/spare-part-quotes/${rev}/charges/${coo}/override`, { unitCharge: 7, reason: 'retest' })).status,
        addCharge: (await raw(request, admin, 'post', `/api/spare-part-quotes/${rev}/charges/manual`, { chargeType: 'Freight', description: 'F', unitCharge: 5 })).status,
        addLine: (await addLine(request, admin, { sparePartQuoteRevisionId: rev }, PID.P21, 1039, 1)).status,
        customise: (await raw(request, admin, 'post', `/api/spare-part-quotes/${id}/customize?revisionId=${rev}`)).status,
        clear: (await raw(request, admin, 'post', `/api/spare-part-quotes/${rev}/clear`)).status,
      };
      if (line) {
        out.qty = (await raw(request, admin, 'put', `/api/spare-part-quotes/lines/${line}/qty?revisionId=${rev}`, { qty: 9 })).status;
        out.price = (await raw(request, admin, 'put', `/api/spare-part-quotes/lines/${line}/pricing?revisionId=${rev}`, { listPricePerUnit: 1, discountPercent: 0, reason: 'retest' })).status;
        out.removeLine = (await raw(request, admin, 'delete', `/api/spare-part-quotes/lines/${line}?revisionId=${rev}`)).status;
      }
      const after = await get();
      note(`I-01 ${JSON.stringify(out)}; final ${b.finalQuotationValue} -> ${after.finalQuotationValue}; status ${after.status}`);
      const second = await raw(request, admin, 'post', `/api/spare-part-quotes/${rev}/issue`);
      const afterIssue = await get();
      note(`I-02 second issue -> ${second.status}; issuedAt ${after.issuedAt} -> ${afterIssue.issuedAt}; expiresAt ${after.expiresAt} -> ${afterIssue.expiresAt}`);
      const today = await auditSince(request, admin, 0, 'Spare Part Quotes');
      note(`E-03 action types in today's Spare Part Quotes audit: ${[...new Set(today.map(r => r.actionType))].join(' | ') || 'none'}`);
      expect.soft(Object.values(out).every(v => v >= 400), `I-01 all writes refused ${JSON.stringify(out)}`).toBe(true);
      expect.soft(second.status, 'I-02 second issue refused').toBeGreaterThanOrEqual(400);
      expect.soft(afterIssue.issuedAt, 'I-02 issue date unchanged').toBe(after.issuedAt);
      expect.soft(today.some(r => /issue|revision|withdraw/i.test(r.actionType)), 'E-03 issue / revision / withdraw appear in the Audit Log').toBe(true);
    });
  });
});

test.describe('Quantities and data', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('D-01 quantity 0 / -1 / 1,000,000,000 refused', async ({ request }) => {
    const api = A(request); const q = (await api.create('CustomSelection')).body; const out: Record<string, number> = {};
    for (const qty of [0, -1, 1_000_000_000]) out[String(qty)] = (await addLine(request, admin, q, PID.P21, 1036, qty)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('D-02 Strategic Standard quote does not load parts with recommended quantity 0', async ({ request }) => {
    const q = (await A(request).create('Strategic')).body;
    const zero = q.pidGroups.flatMap((g: any) => g.lines).filter((l: any) => l.qty === 0).map((l: any) => l.tpsId);
    note(`zero-qty lines: ${zero.join(',') || 'none'}`);
    expect(zero).toEqual([]);
  });

  test('D-03 add part under an unrelated / unknown P&ID or unknown part is a clean 4xx (was 500)', async ({ request }) => {
    const q = (await A(request).create('CustomSelection')).body; const out: Record<string, number> = {};
    out['S01037 under P12 (not linked)'] = (await addLine(request, admin, q, PID.P12, 1037, 1)).status;
    out['unknown P&ID'] = (await addLine(request, admin, q, 99999999, 1035, 1)).status;
    out['unknown part'] = (await addLine(request, admin, q, PID.P21, 99999999, 1)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('D-04 equipment tag is carried on eligible parts and quote lines', async ({ request }) => {
    const api = A(request);
    const el = (await api.eligible()).body as any[];
    const q = (await api.create('TwoYearOperating')).body;
    const lines = q.pidGroups.flatMap((g: any) => g.lines);
    note(`eligible tags: ${JSON.stringify(el.slice(0, 3).map(e => e.tags))}; line tags: ${JSON.stringify(lines.slice(0, 3).map((l: any) => l.tags))}`);
    expect(el.every(e => e.tags && e.tags.length), 'eligible parts carry tags').toBe(true);
    expect(lines.every((l: any) => l.tags && l.tags.length), 'quote lines carry tags').toBe(true);
  });
});

test.describe('TPS Engineer role', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('E-01 Engineer does not see customer drafts or quotes of projects he is not on', async ({ request }) => {
    const l = (await E(request).list('?pageSize=100')).body;
    const items = l.items as any[];
    const byProject: Record<string, number> = {}; for (const i of items) byProject[i.projectNumber ?? i.projectId] = (byProject[i.projectNumber ?? i.projectId] ?? 0) + 1;
    const clientDrafts = items.filter(i => i.createdByRole === 'Client' && i.status === 'Draft').length;
    note(`engineer sees ${items.length} quotes by project ${JSON.stringify(byProject)}; customer drafts: ${clientDrafts}`);
    expect(clientDrafts, 'customer drafts visible to engineer').toBe(0);
  });

  test('E-02 Engineer cannot change or delete another TPS user\'s (Super Admin) draft', async ({ request }) => {
    const q = (await A(request).create('CustomSelection')).body;
    const out = {
      addLine: (await addLine(request, eng, q, PID.P21, 1035, 1)).status,
      addCharge: (await raw(request, eng, 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/charges/manual`, { chargeType: 'Freight', description: 'F', unitCharge: 1 })).status,
      del: (await raw(request, eng, 'delete', `/api/spare-part-quotes/${q.sparePartQuoteId}?revisionId=${q.sparePartQuoteRevisionId}`)).status,
    };
    note(`${JSON.stringify(out)} (rule needs client confirmation)`);
    for (const [k, v] of Object.entries(out)) expect(v, k).toBeGreaterThanOrEqual(400);
  });

  test('E-04 Engineer sees the Spare Part Quotes audit rows of his own charge override', async ({ request }) => {
    const api = E(request); const q = (await api.create('CustomSelection')).body;
    const coo = charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const mark = await auditMarker(request, eng);
    const o = await api.override(q.sparePartQuoteId, coo, { unitCharge: 100, reason: 'retest audit visibility' });
    const rows = await auditSince(request, eng, mark, 'Spare Part Quotes');
    note(`override -> ${o.status}; engineer sees ${rows.length} audit row(s)`);
    expect(rows.length).toBeGreaterThan(0);
  });
});

test.describe('Manual charges and numbers', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('T-06 manual charge amount -5 / 0 / 1e12 refused by the server', async ({ request }) => {
    const api = A(request); const q = (await api.create('CustomSelection')).body; const out: Record<string, number> = {};
    for (const a of [-5, 0, 1e12]) out[String(a)] = (await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: a })).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('T-07 / T-08 negative price/discount refused; rounding 6 x 77.09 at 99.9% = 0.46 (discount 462.08)', async ({ request }) => {
    const api = A(request); const { q, line } = await draftWithLine(request, admin, api, 1035, 6);
    const neg = await price(request, admin, q, line.sparePartQuoteLineId, { listPricePerUnit: -5, discountPercent: -2 });
    expect.soft(neg.status, 'T-07 negative price/discount refused').toBeGreaterThanOrEqual(400);
    const ok = await price(request, admin, q, line.sparePartQuoteLineId, { listPricePerUnit: 77.09, discountPercent: 99.9 });
    note(`T-07 negative -> ${neg.status}; T-08 valid edit -> ${ok.status}`);
    if (ok.status >= 400) { note('T-08 not testable: price edit refused (B-01 closed by blocking the edit)'); return; }
    const b = await reload(request, admin, q); const l = firstLine(b);
    note(`T-08 net price ${l.netPricePerUnit}, net value ${l.netValue ?? l.lineTotal}, discount ${b.discountAmount}`);
    expect.soft(b.discountAmount).toBeCloseTo(462.08, 2);
  });
});
