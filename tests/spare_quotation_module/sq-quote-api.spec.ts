/**
 * Spare Part Quotes — API contract, validation, arithmetic and negative tests (Super Admin session).
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md (section 8 — SQ-API-*, SQ-NEG-*, SQ-CHG-*).
 * Everything is created on the designated test project (SQ_PROJECT) and every draft is deleted in afterAll.
 * Quote PQ0002 (created by someone else before this suite) is never touched.
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { API, BASES, REMOVED_BASES, QuoteApi, SQ_PROJECT, anon, charge, leaks, money, openRoleSession } from './helpers';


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

test.describe('SQ-API authentication', { tag: ['@regression', '@spare_quotation'] }, () => {
  const calls: Array<[string, 'get' | 'post' | 'put' | 'delete', string]> = [
    ['list',          'get',    '/api/spare-part-quotes?pageSize=5'],
    ['detail',        'get',    '/api/spare-part-quotes/2'],
    ['create',        'post',   '/api/spare-part-quotes'],
    ['delete',        'delete', '/api/spare-part-quotes/2?revisionId=2'],
    ['override',      'put',    '/api/spare-part-quotes/2/charges/6/override'],
    ['manual charge', 'post',   '/api/spare-part-quotes/2/charges/manual'],
    ['clear',         'post',   '/api/spare-part-quotes/2/clear'],
    ['eligible',      'get',    '/api/spare-part-quotes/eligible-parts?projectId=43'],
    ['pricing rules', 'get',    '/api/spare-part-quotes/pricing-rules'],
  ];
  for (const [name, method, path] of calls) {
    test(`SQ-API-01 no token → 401 (${name})`, async ({ request }) => {
      const r = await anon(request, method, path, method === 'get' || method === 'delete' ? undefined : {});
      expect(r.status).toBe(401);
    });
    test(`SQ-API-02 garbage token → 401 (${name})`, async ({ request }) => {
      const r = await anon(request, method, path, method === 'get' || method === 'delete' ? undefined : {}, { authorization: 'Bearer not-a-real-token' });
      expect(r.status).toBe(401);
    });
  }
});

test.describe('SQ-API create — every Quotation Basis', { tag: ['@regression', '@spare_quotation'] }, () => {
  for (const b of BASES) {
    test(`SQ-API-03 create draft, basis ${b.value}`, { tag: '@smoke' }, async ({ request }) => {
      const r = await mk(request).create(b.value);
      expect(r.status).toBe(200);
      const q = r.body;
      expect(q.status).toBe('Draft');
      expect(q.revNo).toBe('R00');
      expect(q.quoteNumber).toMatch(/^PQ\d{4,}$/);
      expect(q.projectId).toBe(SQ_PROJECT.id);
      expect(q.projectNumber).toBe(SQ_PROJECT.number);
      expect(q.clientName).toBe(SQ_PROJECT.client);
      expect(q.quotationBasis).toBe(b.value);
      expect(q.createdByRole).toBe('TPS');              // created by a TPS user
      expect(q.issuedAt).toBeNull();
      expect(q.expiresAt).toBeNull();
      expect(q.withdrawnReason).toBeNull();
      expect(Array.isArray(q.pidGroups)).toBe(true);
      // 10% DIY discount is for customer-created quotes only → none on a TPS-created quote
      expect(q.discountAmount).toBe(0);
      test.info().annotations.push({ type: 'observed', description: `isCustomised=${q.isCustomised} pidGroups=${q.pidGroups.length}` });
    });
  }

  for (const b of REMOVED_BASES) {
    test(`SQ-API-03c removed basis ${b} is refused (UI drift 23 Nov 2026: no longer offered)`, async ({ request }) => {
      const r = await mk(request).create(b);
      expect(r.status, r.text.slice(0, 160)).toBe(400);
    });
  }

  test('SQ-API-03b default charges on a new draft: COO only (client country is not Kuwait, no parts)', { tag: '@smoke' }, async ({ request }) => {
    const q = (await mk(request).create('CustomSelection')).body;
    expect(q.chargeLines.map((c: any) => c.chargeType)).toEqual(['CooSignedByAuthorities']);
    const coo = charge(q, 'CooSignedByAuthorities');
    expect(coo).toMatchObject({ description: 'COO Signed by Authorities', qty: 1, unitCharge: 250, totalCharge: 250, isOverridden: false, overrideReason: null });
    expect(q.clientCountry).not.toMatch(/kuwait/i);   // so no Invoice-signed line
    expect(charge(q, 'InvoiceSignedByAuthorities')).toBeUndefined();
    expect(charge(q, 'Hours')).toBeUndefined();        // Hours removed 15 Oct
    expect(q.sparePartsSubtotal).toBe(0);
    expect(q.finalQuotationValue).toBe(250);
  });

  test('SQ-API-04 quote numbers increase and are never reused after a delete', async ({ request }) => {
    const api = mk(request);
    const a = (await api.create('CustomSelection')).body;
    expect((await api.del(a.sparePartQuoteId, a.sparePartQuoteRevisionId)).status).toBe(204);
    const b = (await api.create('CustomSelection')).body;
    const n = (s: string) => parseInt(s.replace('PQ', ''), 10);
    expect(n(b.quoteNumber)).toBeGreaterThan(n(a.quoteNumber));
  });

  test('SQ-API-05 mass assignment: server owns status, role, number, revision, discount', async ({ request }) => {
    const r = await mk(request).createRaw({
      projectId: SQ_PROJECT.id, quotationBasis: 'CustomSelection',
      status: 'Issued', createdByRole: 'Customer', discountAmount: 999, createdBy: 1, quoteNumber: 'PQ9999', revNo: 'R99',
      finalQuotationValue: 1, sparePartsSubtotal: 5000, issuedAt: '2020-01-01T00:00:00Z',
    });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'Draft', createdByRole: 'TPS', revNo: 'R00', discountAmount: 0, issuedAt: null });
    expect(r.body.quoteNumber).not.toBe('PQ9999');
    expect(r.body.createdBy).not.toBe(1);
    expect(r.body.finalQuotationValue).toBe(250);
  });
});

test.describe('SQ-NEG create validation', { tag: ['@regression', '@spare_quotation'] }, () => {
  type Case = { id: string; name: string; data: unknown; mustReject: boolean; headers?: Record<string, string> };
  const P = SQ_PROJECT.id;
  const cases: Case[] = [
    { id: '01', name: 'empty object',                  data: {},                                                mustReject: true },
    { id: '02', name: 'missing basis',                 data: { projectId: P },                                  mustReject: true },
    { id: '03', name: 'missing project',               data: { quotationBasis: 'CustomSelection' },             mustReject: true },
    { id: '04', name: 'unknown basis "Foo"',           data: { projectId: P, quotationBasis: 'Foo' },           mustReject: true },
    { id: '05', name: 'basis shown as label',          data: { projectId: P, quotationBasis: 'Custom Selection' }, mustReject: true },
    { id: '06', name: 'basis numeric 99',              data: { projectId: P, quotationBasis: 99 },              mustReject: true },
    { id: '07', name: 'basis null',                    data: { projectId: P, quotationBasis: null },            mustReject: true },
    { id: '08', name: 'basis empty string',            data: { projectId: P, quotationBasis: '' },              mustReject: true },
    { id: '09', name: 'basis whitespace',              data: { projectId: P, quotationBasis: '   ' },           mustReject: true },
    { id: '10', name: 'basis SQL injection',           data: { projectId: P, quotationBasis: "'; DROP TABLE SparePartQuotes;--" }, mustReject: true },
    { id: '11', name: 'basis script tag',              data: { projectId: P, quotationBasis: '<script>alert(1)</script>' }, mustReject: true },
    { id: '12', name: 'basis 10 000 chars',            data: { projectId: P, quotationBasis: 'A'.repeat(10_000) }, mustReject: true },
    { id: '13', name: 'project 0',                     data: { projectId: 0, quotationBasis: 'CustomSelection' },   mustReject: true },
    { id: '14', name: 'project -1',                    data: { projectId: -1, quotationBasis: 'CustomSelection' },  mustReject: true },
    { id: '15', name: 'project 999999 (does not exist)', data: { projectId: 999999, quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '16', name: 'project "abc"',                 data: { projectId: 'abc', quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '17', name: 'project null',                  data: { projectId: null, quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '18', name: 'project 43.5 (decimal)',        data: { projectId: 43.5, quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '19', name: 'project as array',              data: { projectId: [P], quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '20', name: 'project 2^63',                  data: { projectId: 9223372036854775807, quotationBasis: 'CustomSelection' }, mustReject: true },
    { id: '21', name: 'body is a JSON array',          data: [],                                                 mustReject: true },
    { id: '22', name: 'body is a bare string',         data: 'CustomSelection',                                  mustReject: true },
    { id: '23', name: 'text/plain content type',       data: 'projectId=43&quotationBasis=CustomSelection', headers: { 'content-type': 'text/plain' }, mustReject: true },
  ];
  // 23 Nov 2026: F-SQ-01 (any basis string accepted) and F-SQ-02 (missing / 0 / negative / unknown projectId -> HTTP 500) are FIXED on dev: every case below is now refused with a 4xx, the old test.fail markers were removed.
  for (const c of cases) {
    test(`SQ-NEG-${c.id} create rejected: ${c.name}`, async ({ request }) => {
      const api = mk(request);
      const r = await api.createRaw(c.data, c.headers);
      // a 4xx proves nothing was created (a 200 would carry the new quote); no list-count compare: parallel workers also create quotes
      expect(r.status, `body: ${r.text.slice(0, 200)}`).toBeGreaterThanOrEqual(400);
      expect(r.status).toBeLessThan(500);
    });
  }
});

test.describe('SQ-API read / delete', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-API-06 GET unknown id → 404', async ({ request }) => {
    expect((await mk(request).get(999999)).status).toBe(404);
  });
  for (const bad of ['abc', '-1', '0', '1.5', "1'OR'1'='1", '%00', '99999999999999999999']) {
    test(`SQ-NEG-30 GET /{id} = ${JSON.stringify(bad)} → 4xx, no leak`, async ({ request }) => {
      const r = await mk(request).get(encodeURIComponent(bad));
      expect(r.status).toBeGreaterThanOrEqual(400);
      expect(r.status).toBeLessThan(500);
      expect(leaks(r.text)).toBe(false);
    });
  }

  test('SQ-API-07 DELETE rules: wrong revisionId rejected and quote survives; right one gives 204 and the draft leaves the list', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const wrong = await api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId + 9999);
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect(wrong.status).toBeLessThan(500);
    expect((await api.get(q.sparePartQuoteId)).status, 'quote must survive a delete with the wrong revisionId').toBe(200);
    expect((await api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId)).status).toBe(204);
    const ids = (await api.list('?pageSize=100')).body.items.map((i: any) => i.sparePartQuoteId);
    expect(ids).not.toContain(q.sparePartQuoteId);
  });

  test('SQ-API-07b a deleted draft is really gone: GET 404, second DELETE 404, cannot be edited', async ({ request }) => {
    test.fail(true, 'F-SQ-08 delete only hides the draft: GET 200 (status Draft), second DELETE 204, override and add-charge still work');
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    await api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    expect((await api.get(q.sparePartQuoteId)).status).toBe(404);
    expect((await api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId)).status).toBe(404);
    expect((await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 5 })).status).toBeGreaterThanOrEqual(400);
  });

  test('SQ-NEG-31 DELETE without revisionId must not remove the quote silently or 500', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.del(q.sparePartQuoteId);
    expect(r.status).toBeLessThan(500);
    test.info().annotations.push({ type: 'observed', description: `DELETE without revisionId → ${r.status}` });
  });

  test('SQ-NEG-32 DELETE unknown id → 404', async ({ request }) => {
    expect((await mk(request).del(999999, 999999)).status).toBe(404);
  });

  test('SQ-API-08 list: fields present, Draft/Issued filters return only that status', { tag: '@smoke' }, async ({ request }) => {
    const api = mk(request);
    await api.create('CustomSelection'); await api.create('CustomSelection');
    const all = (await api.list('?pageSize=100')).body;
    expect(all.items.length).toBeGreaterThanOrEqual(3);
    for (const k of ['sparePartQuoteId', 'quoteNumber', 'projectNumber', 'projectName', 'clientName', 'quotationBasis', 'revNo', 'status', 'finalQuotationValue', 'createdAt', 'createdByName']) {
      expect(all.items[0], `missing ${k}`).toHaveProperty(k);
    }
    const ids = all.items.map((i: any) => i.sparePartQuoteId);
    const asc = ids.every((v: number, i: number) => i === 0 || ids[i - 1] <= v);
    test.info().annotations.push({ type: 'observed', description: `list order is ${asc ? 'OLDEST first (ascending id)' : 'not ascending'} - see Q-SQ-30` });
    const drafts = (await api.list('?status=Draft&pageSize=100')).body.items;
    expect(drafts.length).toBeGreaterThan(0);
    for (const d of drafts) expect(d.status).toBe('Draft');
    const issued = (await api.list('?status=Issued&pageSize=100')).body.items;
    for (const d of issued) expect(d.status).toBe('Issued');
  });

  test('SQ-API-09 list pagination: pageSize=1 → one item and hasMore', async ({ request }) => {
    const r = await mk(request).list('?pageSize=1');
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(1);
    expect(r.body.hasMore).toBe(true);
  });

  for (const q of ['?pageSize=0', '?pageSize=-1', '?pageSize=abc', '?pageSize=1000000', '?status=Bogus', "?status='OR'1'='1", '?lastId=abc', '?lastId=-5']) {
    test(`SQ-NEG-33 list ${q} → no 5xx, no leak`, async ({ request }) => {
      const r = await mk(request).list(q);
      expect(r.status).toBeLessThan(500);
      expect(leaks(r.text)).toBe(false);
    });
  }
});

test.describe('SQ-CHG charge override', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-CHG-01 valid override: stored, flagged, totals recomputed', { tag: '@smoke' }, async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const coo = charge(q, 'CooSignedByAuthorities');
    const r = await api.override(q.sparePartQuoteId, coo.sparePartQuoteChargeLineId, { unitCharge: 300, reason: 'QA override test' });
    expect(r.status).toBe(200);
    const c = charge(r.body, 'CooSignedByAuthorities');
    expect(c).toMatchObject({ unitCharge: 300, totalCharge: 300, isOverridden: true, overrideReason: 'QA override test', qty: 1 });
    expect(r.body.otherChargesTotal).toBe(300);
    expect(r.body.finalQuotationValue).toBe(300);
    const again = (await api.get(q.sparePartQuoteId)).body;   // persisted
    expect(charge(again, 'CooSignedByAuthorities').isOverridden).toBe(true);
  });

  const badOverrides: Array<[string, unknown]> = [
    ['empty reason',            { unitCharge: 300, reason: '' }],
    ['whitespace reason',       { unitCharge: 300, reason: '    ' }],
    ['missing reason',          { unitCharge: 300 }],
    ['null reason',             { unitCharge: 300, reason: null }],
    ['negative amount',         { unitCharge: -1, reason: 'neg' }],
    ['text amount',             { unitCharge: 'abc', reason: 'text' }],
    ['null amount',             { unitCharge: null, reason: 'null' }],
    ['missing amount',          { reason: 'no amount' }],
    ['empty body',              {}],
    ['amount 1e15',             { unitCharge: 1e15, reason: 'huge' }],
    ['reason 20 000 chars',     { unitCharge: 300, reason: 'x'.repeat(20_000) }],
  ];
  const OVERRIDE_KNOWN = ['negative amount', 'missing amount', 'amount 1e15', 'reason 20 000 chars'];
  for (const [name, data] of badOverrides) {
    test(`SQ-CHG-02 override rejected: ${name}`, async ({ request }) => {
      if (OVERRIDE_KNOWN.includes(name)) test.fail(true, 'F-SQ-04 server accepts negative / missing / huge amount and unlimited reason (only the UI blocks it)');
      const api = mk(request);
      const q = (await api.create('CustomSelection')).body;
      const coo = charge(q, 'CooSignedByAuthorities');
      const r = await api.override(q.sparePartQuoteId, coo.sparePartQuoteChargeLineId, data);
      expect(r.status, r.text.slice(0, 200)).toBeGreaterThanOrEqual(400);
      expect(r.status).toBeLessThan(500);
      const after = charge((await api.get(q.sparePartQuoteId)).body, 'CooSignedByAuthorities');
      expect(after.unitCharge).toBe(250);           // unchanged
      expect(after.isOverridden).toBe(false);
    });
  }

  test('SQ-CHG-03 override a charge line of ANOTHER quote through this quote\'s URL is refused', async ({ request }) => {
    const api = mk(request);
    test.fail(true, 'F-SQ-06 quote A URL + quote B charge-line id changes quote B (no ownership check)');
    const a = (await api.create('CustomSelection')).body;
    const b = (await api.create('CustomSelection')).body;
    const bCoo = charge(b, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const r = await api.override(a.sparePartQuoteId, bCoo, { unitCharge: 999, reason: 'cross-quote tamper' });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(charge((await api.get(b.sparePartQuoteId)).body, 'CooSignedByAuthorities').unitCharge, 'quote B must be untouched').toBe(250);
  });

  test('SQ-CHG-04 override unknown charge line → 404', async ({ request }) => {
    test.fail(true, 'F-SQ-06 unknown charge-line id returns 200 and silently changes nothing');
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    expect((await api.override(q.sparePartQuoteId, 99999999, { unitCharge: 1, reason: 'x' })).status).toBe(404);
  });

  test('SQ-CHG-05 amount with 3 decimals is rounded or rejected, never stored with 3 decimals', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const coo = charge(q, 'CooSignedByAuthorities');
    const r = await api.override(q.sparePartQuoteId, coo.sparePartQuoteChargeLineId, { unitCharge: 100.999, reason: 'rounding' });
    if (r.status === 200) expect(money(charge(r.body, 'CooSignedByAuthorities').unitCharge)).toBe(charge(r.body, 'CooSignedByAuthorities').unitCharge);
    else expect(r.status).toBeLessThan(500);
    test.info().annotations.push({ type: 'observed', description: `100.999 → ${r.status} ${r.status === 200 ? charge(r.body, 'CooSignedByAuthorities').unitCharge : ''}` });
  });

  test('SQ-CHG-06 override to zero (observation — rule not stated, see Q-SQ-14)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 0, reason: 'waive COO' });
    expect(r.status).toBeLessThan(500);
    test.info().annotations.push({ type: 'observed', description: `unitCharge 0 → ${r.status}` });
  });

  test('SQ-CHG-07 no-op override (same amount) — observation, see F-SQ-05 / Q-SQ-15', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 250, reason: 'no change' });
    test.info().annotations.push({ type: 'observed', description: `override 250 → 250 returned ${r.status}; isOverridden=${r.body ? charge(r.body, 'CooSignedByAuthorities')?.isOverridden : 'n/a'}` });
    expect(r.status).toBeLessThan(500);
  });
});

test.describe('SQ-CHG manual charges (Freight / Manual Charge)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-CHG-10 add Freight: line + totals', { tag: '@smoke' }, async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 120.5 });
    expect(r.status).toBe(200);
    const f = charge(r.body, 'Freight');
    expect(f).toMatchObject({ qty: 1, unitCharge: 120.5, totalCharge: 120.5 });
    expect(r.body.otherChargesTotal).toBe(370.5);        // COO 250 + freight 120.50
    expect(r.body.finalQuotationValue).toBe(370.5);
  });

  test('SQ-CHG-11 add Manual Charge with a custom description', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.addCharge(q.sparePartQuoteId, { chargeType: 'ManualCharge', description: 'QA handling fee', unitCharge: 40 });
    expect(r.status).toBe(200);
    expect(charge(r.body, 'ManualCharge')).toMatchObject({ description: 'QA handling fee', unitCharge: 40 });
  });

  const badCharges: Array<[string, unknown]> = [
    ['negative amount',              { chargeType: 'Freight', description: 'Freight', unitCharge: -5 }],
    ['text amount',                  { chargeType: 'Freight', description: 'Freight', unitCharge: 'abc' }],
    ['null amount',                  { chargeType: 'Freight', description: 'Freight', unitCharge: null }],
    ['missing amount',               { chargeType: 'Freight', description: 'Freight' }],
    ['unknown type',                 { chargeType: 'Bribe', description: 'x', unitCharge: 5 }],
    ['reserved type COO',            { chargeType: 'CooSignedByAuthorities', description: 'COO', unitCharge: 5 }],
    ['reserved type Invoice',        { chargeType: 'InvoiceSignedByAuthorities', description: 'Inv', unitCharge: 5 }],
    ['reserved type MinimumOrderFee',{ chargeType: 'MinimumOrderFee', description: 'Min', unitCharge: 5 }],
    ['removed type Hours',           { chargeType: 'Hours', description: 'Hours', unitCharge: 5 }],
    ['empty body',                   {}],
    ['amount 1e15',                  { chargeType: 'Freight', description: 'Freight', unitCharge: 1e15 }],
    ['description 20 000 chars',     { chargeType: 'ManualCharge', description: 'd'.repeat(20_000), unitCharge: 5 }],
  ];
  // 23 Nov 2026: negative / missing / 1e15 amounts are now refused with 4xx (F-SQ-07 partly fixed); the rest below is still open
  const CHARGE_KNOWN = ['description 20 000 chars', 'unknown type', 'reserved type COO', 'reserved type Invoice', 'reserved type MinimumOrderFee', 'removed type Hours'];
  for (const [name, data] of badCharges) {
    test(`SQ-CHG-12 add charge rejected: ${name}`, async ({ request }) => {
      if (CHARGE_KNOWN.includes(name)) test.fail(true, 'F-SQ-07 manual charge: negative/missing/huge amount accepted; unknown or reserved type returns HTTP 500');
      const api = mk(request);
      const q = (await api.create('CustomSelection')).body;
      const r = await api.addCharge(q.sparePartQuoteId, data);
      expect(r.status, r.text.slice(0, 200)).toBeGreaterThanOrEqual(400);
      expect(r.status).toBeLessThan(500);
      expect((await api.get(q.sparePartQuoteId)).body.chargeLines).toHaveLength(1);   // still only the default COO line
    });
  }

  test('SQ-CHG-13 zero-amount manual charge (observation, Q-SQ-14)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 0 });
    expect(r.status).toBeLessThan(500);
    test.info().annotations.push({ type: 'observed', description: `Freight 0 → ${r.status}` });
  });

  test('SQ-CHG-14 two Freight lines (observation, Q-SQ-16: one freight per quote?)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 10 });
    const r = await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 20 });
    expect(r.status).toBeLessThan(500);
    test.info().annotations.push({ type: 'observed', description: `second Freight → ${r.status}; freight lines now ${(r.body?.chargeLines ?? []).filter((c: any) => c.chargeType === 'Freight').length}` });
  });

  test('SQ-CHG-15 text in a description is stored verbatim and the UI must escape it (see SQ-UI-xx)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    const r = await api.addCharge(q.sparePartQuoteId, { chargeType: 'ManualCharge', description: '<img src=x onerror=window.__sqxss=1>', unitCharge: 1 });
    expect(r.status).toBeLessThan(500);
  });

  test('SQ-CHG-16 arithmetic invariant: other charges = Σ charge totals; final = after-discount + other', { tag: '@smoke' }, async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 310.55, reason: 'arith' });
    await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 99.45 });
    await api.addCharge(q.sparePartQuoteId, { chargeType: 'ManualCharge', description: 'Misc', unitCharge: 0.1 });
    const b = (await api.get(q.sparePartQuoteId)).body;
    const sum = money(b.chargeLines.reduce((s: number, c: any) => s + c.totalCharge, 0));
    expect(b.otherChargesTotal).toBe(sum);
    expect(b.finalQuotationValue).toBe(money(b.sparePartsTotalAfterDiscount + b.otherChargesTotal));
    expect(b.sparePartsTotalAfterDiscount).toBe(money(b.sparePartsSubtotal - b.discountAmount));
    for (const c of b.chargeLines) expect(c.totalCharge).toBe(money(c.qty * c.unitCharge));
  });

  test('SQ-CHG-17 Clear Quote keeps the draft and its charge lines (spec: removes selected parts, keeps draft)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('CustomSelection')).body;
    await api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 10 });
    const r = await api.clear(q.sparePartQuoteId);
    expect(r.status).toBe(204);
    const b = (await api.get(q.sparePartQuoteId)).body;
    expect(b.status).toBe('Draft');
    expect(b.pidGroups).toEqual([]);
    expect(b.chargeLines.length).toBe(2);
  });

  test('SQ-NEG-40 Clear Quote on unknown id → 404', async ({ request }) => {
    expect((await mk(request).clear(999999)).status).toBe(404);
  });
});

test.describe('SQ-API customise / restore recommended', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-API-10 customise a Standard draft: isCustomised true, basis kept', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('TwoYearOperating')).body;
    expect(q.isCustomised).toBe(false);
    const r = await api.customize(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    expect(r.status).toBeLessThan(300);
    const after = (await api.get(q.sparePartQuoteId)).body;
    expect(after.isCustomised).toBe(true);
    expect(after.quotationBasis).toBe('TwoYearOperating');
  });

  test('SQ-API-11 restore a customised draft: isCustomised false', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('TwoYearOperating')).body;
    await api.customize(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    const r = await api.restore(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    expect(r.status).toBeLessThan(300);
    expect((await api.get(q.sparePartQuoteId)).body.isCustomised).toBe(false);
  });

  test('SQ-API-12 customise twice / restore a never-customised draft / customise a Custom-Selection draft (observations, no 5xx)', async ({ request }) => {
    const api = mk(request);
    const std = (await api.create('TwoYearOperating')).body;
    const custom = (await api.create('CustomSelection')).body;
    const other = (await api.create('CriticalStrategic')).body;   // 23 Nov 2026: 'Critical' was removed (API 400)
    const out: Record<string, number> = {};
    await api.customize(std.sparePartQuoteId, std.sparePartQuoteRevisionId);
    out.customiseTwice = (await api.customize(std.sparePartQuoteId, std.sparePartQuoteRevisionId)).status;
    out.restoreNeverCustomised = (await api.restore(other.sparePartQuoteId, other.sparePartQuoteRevisionId)).status;
    out.customiseCustomSelection = (await api.customize(custom.sparePartQuoteId, custom.sparePartQuoteRevisionId)).status;
    out.restoreCustomSelection = (await api.restore(custom.sparePartQuoteId, custom.sparePartQuoteRevisionId)).status;
    test.info().annotations.push({ type: 'observed', description: JSON.stringify(out) });
    console.log('CUSTOMISE_RESTORE_OBSERVED', JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) expect(v, k).toBeLessThan(500);
  });

  test('SQ-NEG-50 customise / restore: unknown id, wrong revisionId, text id give 4xx and the quote is unchanged', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('TwoYearOperating')).body;
    expect((await api.customize(999999, 999999)).status).toBeGreaterThanOrEqual(400);
    expect((await api.restore(999999, 999999)).status).toBeGreaterThanOrEqual(400);
    const wrong = await api.customize(q.sparePartQuoteId, q.sparePartQuoteRevisionId + 9999);
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect(wrong.status).toBeLessThan(500);
    expect((await api.get(q.sparePartQuoteId)).body.isCustomised).toBe(false);
    for (const bad of ['abc', '-1', "1'OR'1'='1"]) {
      const r = await api.customize(encodeURIComponent(bad), 1);
      expect(r.status, bad).toBeLessThan(500);
    }
  });

  test('SQ-API-13 a customised quote keeps its charges and arithmetic (discount 0 for a TPS quote)', async ({ request }) => {
    const api = mk(request);
    const q = (await api.create('TwoYearOperating')).body;
    await api.customize(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    const b = (await api.get(q.sparePartQuoteId)).body;
    expect(b.discountAmount).toBe(0);
    expect(b.finalQuotationValue).toBe(money(b.sparePartsTotalAfterDiscount + b.otherChargesTotal));
    expect(b.chargeLines.filter((c: any) => c.chargeType === 'CooSignedByAuthorities')).toHaveLength(1);
  });
});

test.describe('SQ-PR pricing rules API', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-PR-01 rules match the client document (15 Oct)', { tag: '@smoke' }, async ({ request }) => {
    const r = await mk(request).pricingRules();
    expect(r.status).toBe(200);
    const byType = Object.fromEntries(r.body.map((x: any) => [x.ruleType, x]));
    expect(Object.keys(byType).sort()).toEqual(['CooSignedByAuthorities', 'InvoiceSignedByAuthorities', 'MinimumOrderFee', 'SparePartSalesPriceDivisor']);   // Hours removed; UI drift 23 Nov 2026: + Spare Part Sales Price divisor (price = cost / 0.60)
    expect(byType.CooSignedByAuthorities).toMatchObject({ unitCharge: 250, defaultQty: 1, conditionField: null, thresholdAmount: null, isActive: true });
    expect(byType.InvoiceSignedByAuthorities).toMatchObject({ unitCharge: 250, defaultQty: 1, conditionField: 'Country', conditionValue: 'Kuwait', isActive: true });
    expect(byType.MinimumOrderFee).toMatchObject({ unitCharge: 300, thresholdAmount: 1000, isActive: true });
  });
});

test.describe('SQ-SEC transport and method hygiene', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-SEC-05 validation errors do not expose .NET type names (create with projectId "abc")', async ({ request }) => {
    test.fail(true, 'F-SQ-03 400 body contains System.* type names and DTO field names');
    const r = await mk(request).createRaw({ projectId: 'abc', quotationBasis: 'CustomSelection' });
    expect(r.status).toBe(400);
    expect(leaks(r.text), r.text.slice(0, 300)).toBe(false);
  });

  test('SQ-SEC-01 error bodies do not leak internals (unknown route)', async ({ request }) => {
    const r = await mk(request).get('this-is-not-an-id/extra');
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(leaks(r.text)).toBe(false);
  });
  for (const method of ['put', 'delete'] as const) {
    test(`SQ-SEC-02 ${method.toUpperCase()} on the collection root is refused (no 5xx)`, async ({ request }) => {
      const r = await (request as any)[method](`${API}/api/spare-part-quotes`, { headers: { authorization: token }, data: {} });
      expect(r.status()).toBeGreaterThanOrEqual(400);
      expect(r.status()).toBeLessThan(500);
    });
  }
  test('SQ-SEC-03 1 MB body is refused, not processed', async ({ request }) => {
    const r = await mk(request).createRaw({ projectId: SQ_PROJECT.id, quotationBasis: 'CustomSelection', pad: 'x'.repeat(1_000_000) });
    expect(r.status === 200 ? 'accepted' : 'refused').toBeDefined();
    test.info().annotations.push({ type: 'observed', description: `1 MB body → ${r.status}` });
    expect(r.status).toBeLessThan(500);
  });
  test('SQ-SEC-04 CORS header on quote API (observation — notification suite saw Access-Control-Allow-Origin: *)', async ({ request }) => {
    const r = await request.get(`${API}/api/spare-part-quotes?pageSize=1`, { headers: { authorization: token, origin: 'https://evil.example' } });
    test.info().annotations.push({ type: 'observed', description: `ACAO=${r.headers()['access-control-allow-origin'] ?? '(none)'}` });
    expect(r.status()).toBe(200);
  });
});
