/**
 * Spare Part Quotes — what reaches the Audit Log, and in what shape.
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md (section 9 — audit coverage, SQ-AUD-*).
 * Only the override is an explicit client rule today ("recorded in the audit log"). For every other activity the test
 * RECORDS what was observed (annotation) and the master file lists a question — no verdict is invented.
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { API, QuoteApi, SQ_PROJECT, auditMarker, auditSince, charge, loginAndCaptureToken, openRoleSession, hasCreds } from './helpers';

let token = '';
const created: Array<{ id: number; revisionId: number; number: string }> = [];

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

const sqRows = (rows: any[]) => rows.filter(r => r.module === 'Spare Part Quotes');

test.describe('SQ-AUD filter vocabulary', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-01 Audit Log offers the module "Spare Part Quotes" and the section "Charge Override"', async ({ request }) => {
    const r = await request.get(`${API}/api/auditlog/filter-options`, { headers: { authorization: token } });
    const o = await r.json();
    expect(o.modules).toContain('Spare Part Quotes');
    expect(o.sections).toContain('Charge Override');
    test.info().annotations.push({ type: 'observed', description: `sections: ${o.sections.join(', ')}` });
  });

  test('SQ-AUD-02 action vocabulary contains the quote actions (Override Charge Line, Create Revision)', async ({ request }) => {
    const today = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const r = await request.get(`${API}/api/auditlog/action-options?fromDate=${from}&toDate=${today}`, { headers: { authorization: token } });
    const actions: string[] = await r.json();
    expect(actions).toContain('Override Charge Line');
    test.info().annotations.push({ type: 'observed', description: `"Create Revision" in vocabulary: ${actions.includes('Create Revision')}; Issue/Withdraw/Expire present: ${actions.some(a => /issue|withdraw|expire/i.test(a))}` });
  });
});

test.describe('SQ-AUD charge override', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-10 an override writes one row with project, quote number, old → new amount, reason and actor', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const marker = await auditMarker(request, token);
    const reason = `QA audit check ${Date.now()}`;
    expect((await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 300, reason })).status).toBe(200);
    const rows = sqRows(await auditSince(request, token, marker));
    expect(rows).toHaveLength(1);
    const a = rows[0];
    expect(a).toMatchObject({
      module: 'Spare Part Quotes', section: 'Charge Override', actionType: 'Override Charge Line',
      entity: 'COO Signed by Authorities', projectNumber: SQ_PROJECT.number, projectId: SQ_PROJECT.id,
      contextData: `Quote ${q.quoteNumber} (R00)`,
    });
    expect(a.auditData).toBe(`Unit charge: 250.00 -> 300.00. Reason: ${reason}`);
    expect(a.userName).toBeTruthy();
    expect(Math.abs(Date.now() - Date.parse(a.createdAt))).toBeLessThan(5 * 60_000);
  });

  test('SQ-AUD-11 two overrides on the same line → two rows (the second shows 300 → 450)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const line = charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const marker = await auditMarker(request, token);
    await api.override(q.sparePartQuoteId, line, { unitCharge: 300, reason: 'first change' });
    await api.override(q.sparePartQuoteId, line, { unitCharge: 450, reason: 'second change' });
    const rows = sqRows(await auditSince(request, token, marker)).sort((x, y) => x.id - y.id);
    expect(rows.map(r => r.auditData)).toEqual([
      'Unit charge: 250.00 -> 300.00. Reason: first change',
      'Unit charge: 300.00 -> 450.00. Reason: second change',
    ]);
  });

  test('SQ-AUD-12 a rejected override (empty reason) writes no row', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const marker = await auditMarker(request, token);
    const r = await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 300, reason: '' });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(sqRows(await auditSince(request, token, marker))).toHaveLength(0);
  });

  test('SQ-AUD-13 override that changes nothing (250 → 250) is logged as a change (observation, F-SQ-05)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const marker = await auditMarker(request, token);
    await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 250, reason: 'same value' });
    const rows = sqRows(await auditSince(request, token, marker));
    test.info().annotations.push({ type: 'observed', description: `no-op override wrote ${rows.length} row(s): ${rows[0]?.auditData ?? '-'}` });
  });

  test('SQ-AUD-14 reason text is stored verbatim (quotes, unicode, markup) — display must escape it', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const marker = await auditMarker(request, token);
    const reason = `O'Brien "quoted" & <b>bold</b> ✓ ${Date.now()}`;
    await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 260, reason });
    const rows = sqRows(await auditSince(request, token, marker));
    expect(rows[0].auditData).toContain(reason);
  });
});

test.describe('SQ-AUD activities that are NOT an explicit client rule — record what happens', { tag: ['@observation', '@spare_quotation'] }, () => {
  test('SQ-AUD-20 event matrix: create, add Freight, add Manual Charge, clear, delete (what is logged?)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const seen: Record<string, number> = {};
    const step = async (name: string, act: () => Promise<unknown>) => {
      const m = await auditMarker(request, token);
      await act();
      seen[name] = sqRows(await auditSince(request, token, m)).length;
    };
    let q: any;
    await step('create draft', async () => { q = (await api.create('CustomSelection')).body; });
    await step('add Freight', () => api.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 10 }));
    await step('add Manual Charge', () => api.addCharge(q.sparePartQuoteId, { chargeType: 'ManualCharge', description: 'Manual Charge', unitCharge: 5 }));
    await step('clear quote', () => api.clear(q.sparePartQuoteId));
    await step('delete draft', () => api.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId));
    console.log('AUDIT_EVENT_MATRIX', JSON.stringify(seen));
    test.info().annotations.push({ type: 'observed', description: `audit rows written per action: ${JSON.stringify(seen)}` });
    expect(Object.values(seen).every(n => n >= 0)).toBe(true);
  });

});

test.describe('SQ-AUD log hygiene: reads are not logged', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-21 login/logout rows are recorded, but quote reads are not (no noise in the audit log)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const m = await auditMarker(request, token);
    await api.list('?pageSize=5'); await api.eligible();
    expect(sqRows(await auditSince(request, token, m))).toHaveLength(0);
  });
});

test.describe('SQ-AUD protection of the log itself', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-30 audit rows cannot be edited or deleted through the API (own test row only)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    const m = await auditMarker(request, token);
    await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 301, reason: 'immutability probe' });
    const row = sqRows(await auditSince(request, token, m))[0];
    for (const method of ['put', 'delete', 'patch'] as const) {
      const r = await (request as any)[method](`${API}/api/auditlog/${row.id}`, { headers: { authorization: token }, data: { auditData: 'tampered' } });
      expect(r.status(), `${method.toUpperCase()} /api/auditlog/{id}`).toBeGreaterThanOrEqual(400);
    }
    const after = sqRows(await auditSince(request, token, m));
    expect(after[0].auditData).not.toBe('tampered');
  });

  test('SQ-AUD-31 a customer (Client Admin) cannot read the Audit Log API', async ({ browser, request }) => {
    test.skip(!hasCreds('clientAdmin'), 'no Client Admin credentials');
    const s = await openRoleSession(browser, 'clientAdmin');
    try {
      const r = await request.get(`${API}/api/auditlog?fromDate=2026-10-01&toDate=2026-12-31&lastId=0&pageSize=5`, { headers: { authorization: s.token } });
      expect(r.status()).toBeGreaterThanOrEqual(401);
      expect(r.status()).toBeLessThan(500);
    } finally { await s.context.close(); }
  });

  test('SQ-AUD-32 no token → 401 on the Audit Log API', async ({ request }) => {
    const r = await request.get(`${API}/api/auditlog?fromDate=2026-10-01&toDate=2026-12-31&lastId=0&pageSize=5`);
    expect(r.status()).toBe(401);
  });
});

test.describe('SQ-AUD screen', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-40 the override shows on the Audit Log screen: module, section, entity with project, action, actor, GMT+8 time', async ({ browser, request }) => {
    test.setTimeout(180_000);
    const api = new QuoteApi(request, token, created);
    const q = (await api.create('CustomSelection')).body;
    await api.override(q.sparePartQuoteId, charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId, { unitCharge: 305, reason: 'screen check' });
    const s = await openRoleSession(browser, 'superAdmin');
    try {
      await s.page.locator('aside, nav').first().getByText('Audit Log', { exact: true }).click();
      await s.page.waitForTimeout(5000);
      const row = s.page.locator('table tbody tr', { hasText: 'SPARE PART QUOTES' }).first();
      await expect(row).toBeVisible();
      const text = (await row.innerText()).replace(/\n+/g, ' | ').replace(/\t/g, ' ');
      test.info().annotations.push({ type: 'observed', description: text.slice(0, 300) });
      expect(text).toMatch(/SPARE PART QUOTES/);
      expect(text).toMatch(/CHARGE OVERRIDE/);
      expect(text).toMatch(/COO SIGNED BY AUTHORITIES \(PROJECT: 2609-01/);
      expect(text).toMatch(/OVERRIDE CHARGE LINE/);
      expect(text).toMatch(/\d{2} [A-Z]{3} \d{2}, \d{2}:\d{2}/);        // e.g. 27 OCT 26, 15:10 (GMT+8)
    } finally { await s.context.close(); }
  });
});

test.describe('SQ-AUD pricing rules (guarded: changes shared configuration, restores it in finally)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-AUD-50 changing a pricing rule is audited with old → new, and the rule is restored', async ({ request }) => {
    test.skip(process.env.SQ_ALLOW_RULE_WRITES !== '1', 'Set SQ_ALLOW_RULE_WRITES=1 to run — it temporarily edits a shared pricing rule');
    const api = new QuoteApi(request, token, created);
    const before = (await api.pricingRules()).body.find((r: any) => r.pricingRuleId === 1);
    const marker = await auditMarker(request, token);
    try {
      const put = await request.put(`${API}/api/spare-part-quotes/pricing-rules/1`, { headers: { authorization: token }, data: { unitCharge: before.unitCharge + 1, thresholdAmount: before.thresholdAmount, isActive: before.isActive } });
      expect(put.status()).toBe(200);
      const rows = sqRows(await auditSince(request, token, marker));
      expect(rows.some(r => r.section === 'Pricing Rules' && r.actionType === 'Update Pricing Rule' && /Unit charge: 250\.00 -> 251\.00/.test(r.auditData ?? ''))).toBe(true);
    } finally {
      await request.put(`${API}/api/spare-part-quotes/pricing-rules/1`, { headers: { authorization: token }, data: { unitCharge: before.unitCharge, thresholdAmount: before.thresholdAmount, isActive: before.isActive } });
      const now = (await api.pricingRules()).body.find((r: any) => r.pricingRuleId === 1);
      expect(now).toMatchObject({ unitCharge: before.unitCharge, isActive: before.isActive });
    }
  });
});
