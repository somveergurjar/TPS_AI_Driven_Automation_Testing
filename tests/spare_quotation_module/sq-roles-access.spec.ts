/**
 * Spare Part Quotes — who can see which menu / page / API, per role.
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md (section 8 — SQ-ROLE-*, SQ-SEC-*).
 * One login per role (the dev login is flaky when scripted). Write attempts by non-TPS roles are made
 * on a throwaway draft created by Super Admin; anything a forbidden role manages to create is deleted afterwards.
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { QuoteApi, RoleKey, SQ_PROJECT, anon, charge, hasCreds, openRoleSession, API } from './helpers';

type Session = { token: string; side: string; close: () => Promise<void>; page: any };
const sessions: Partial<Record<RoleKey, Session>> = {};
const created: Array<{ id: number; revisionId: number; number: string }> = [];
let saToken = '';
let draft: any;                       // Super Admin's throwaway draft used as the target of forbidden writes

const ROLES: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'clientAdmin', 'external', 'affiliate'];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(400_000);
  for (const role of ROLES) {
    if (!hasCreds(role)) continue;
    const s = await openRoleSession(browser, role);
    const side = await s.page.locator('aside, nav').first().innerText();
    sessions[role] = { token: s.token, side, page: s.page, close: () => s.context.close() };
    if (role === 'superAdmin') saToken = s.token;
  }
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  draft = (await new QuoteApi(ctx, saToken, created).create('CustomSelection')).body;
  await ctx.dispose();
});

test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  // Super Admin cannot delete drafts created by a customer (403 — TPS is read-only on customer drafts), so retry every
  // leftover with each role's own session. Whatever still cannot be removed is reported, never silently left.
  const left: typeof created = [];
  for (const q of created.splice(0)) {
    let gone = false;
    for (const role of ROLES) {
      const s = sessions[role];
      if (!s) continue;
      const r = await ctx.delete(`${API}/api/spare-part-quotes/${q.id}?revisionId=${q.revisionId}`, { headers: { authorization: s.token } });
      if (r.status() === 204) { gone = true; break; }
    }
    if (!gone) left.push(q);
  }
  if (left.length) console.log('LEFTOVER_DRAFTS', JSON.stringify(left.map(q => q.number)));
  await ctx.dispose();
  for (const s of Object.values(sessions)) await s?.close().catch(() => {});
});

const api = (request: any, role: RoleKey) => new QuoteApi(request, sessions[role]!.token, created);
const need = (role: RoleKey) => test.skip(!sessions[role], `no credentials/session for ${role}`);

test.describe('SQ-ROLE sidebar menus', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ROLE-01 Super Admin: Pricing Rules + Spare Quotes group', { tag: '@smoke' }, async () => {
    need('superAdmin');
    const s = sessions.superAdmin!.side;
    expect(s).toContain('Pricing Rules');
    expect(s).toContain('Spare Quotes');
  });
  for (const role of ['engineer', 'pd'] as RoleKey[]) {
    test(`SQ-ROLE-02 ${role} (TPS Engineer): Spare Quotes yes, Pricing Rules no`, { tag: '@smoke' }, async () => {
      need(role);
      const s = sessions[role]!.side;
      expect(s).toContain('Spare Quotes');
      expect(s).not.toContain('Pricing Rules');
    });
  }
  test('SQ-ROLE-03 Client Admin sees the customer "Spare Parts" menu and no TPS entries', { tag: '@smoke' }, async () => {
    need('clientAdmin');
    const s = sessions.clientAdmin!.side;
    expect(s).toContain('Spare Parts');
    expect(s).not.toContain('Pricing Rules');
    expect(s).not.toContain('Spare Quotes');
    expect(s).not.toContain('Audit Log');
  });
  for (const role of ['external', 'affiliate'] as RoleKey[]) {
    test(`SQ-ROLE-04 ${role}: no Spare Parts / Spare Quotes / Pricing Rules entry`, async () => {
      need(role);
      const s = sessions[role]!.side;
      expect(s).not.toContain('Spare Part');
      expect(s).not.toContain('Spare Quotes');
      expect(s).not.toContain('Pricing Rules');
    });
  }
});

test.describe('SQ-ROLE direct route access without the menu (SPA navigation, no page.goto)', { tag: ['@regression', '@spare_quotation'] }, () => {
  for (const role of ['external', 'affiliate', 'clientAdmin', 'engineer'] as RoleKey[]) {
    for (const route of ['/pricing-rules', '/spare-parts/quotations']) {
      test(`SQ-ROLE-05 ${role} → ${route}`, async () => {
        need(role);
        const page = sessions[role]!.page;
        await page.evaluate((r: string) => { window.history.pushState({}, '', r); window.dispatchEvent(new PopStateEvent('popstate')); }, route);
        await page.waitForTimeout(3000);
        const url = page.url();
        const body = (await page.locator('main').first().innerText().catch(() => '')).slice(0, 400);
        test.info().annotations.push({ type: 'observed', description: `${role} ${route} → ${url} | ${body.replace(/\n/g, ' | ').slice(0, 160)}` });
        if (route === '/pricing-rules') expect(body).not.toMatch(/Charge Configuration/i);       // only Super Admin
        if (['external', 'affiliate'].includes(role)) expect(body).not.toMatch(/Spare Part Quotations/i);
      });
    }
  }
});

test.describe('SQ-SEC API access matrix', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-SEC-10 External and Affiliate: list endpoint must not return quote data', async ({ request }) => {
    test.fail(true, 'F-SQ-09 list endpoint returns quote rows to External/Affiliate (detail endpoint answers 403)');
    for (const role of ['external', 'affiliate'] as RoleKey[]) {
      if (!sessions[role]) continue;
      const r = await api(request, role).list('?pageSize=100');
      const rows = r.status === 200 ? (r.body?.items ?? []).length : 0;
      test.info().annotations.push({ type: 'observed', description: `${role}: list → ${r.status}, ${rows} row(s)` });
      expect(r.status === 403 || rows === 0, `${role} received ${rows} quote row(s) (detail endpoint answers 403)`).toBe(true);
    }
  });

  for (const role of ['external', 'affiliate'] as RoleKey[]) {
    test(`SQ-SEC-11 ${role}: detail / eligible-parts / pricing-rules → 403`, async ({ request }) => {
      need(role);
      const a = api(request, role);
      expect((await a.get(draft.sparePartQuoteId)).status).toBe(403);
      expect((await a.eligible()).status).toBe(403);
      expect((await a.pricingRules()).status).toBe(403);
    });
    test(`SQ-SEC-12 ${role}: cannot create, override, add charge, clear, customise, restore or delete`, { tag: '@smoke' }, async ({ request }) => {
      need(role);
      const a = api(request, role);
      const coo = charge(draft, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
      const attempts = {
        create:   (await a.create('CustomSelection')).status,
        override: (await a.override(draft.sparePartQuoteId, coo, { unitCharge: 1, reason: 'sec' })).status,
        charge:   (await a.addCharge(draft.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 1 })).status,
        clear:    (await a.clear(draft.sparePartQuoteId)).status,
        customize:(await a.customize(draft.sparePartQuoteId, draft.sparePartQuoteRevisionId)).status,
        restore:  (await a.restore(draft.sparePartQuoteId, draft.sparePartQuoteRevisionId)).status,
        del:      (await a.del(draft.sparePartQuoteId, draft.sparePartQuoteRevisionId)).status,
      };
      for (const [k, v] of Object.entries(attempts)) expect(v, `${role} ${k} → ${v}`).toBe(403);
      const after = (await new QuoteApi(request, saToken, created).get(draft.sparePartQuoteId)).body;
      expect(charge(after, 'CooSignedByAuthorities').unitCharge).toBe(250);       // untouched
    });
  }

  test('SQ-SEC-13 Client Admin without a grant on the test project: no read, no write', async ({ request }) => {
    test.fail(true, 'F-SQ-09 Client Admin without a grant on the project can list/read its quotes and eligible parts');
    need('clientAdmin');
    const a = api(request, 'clientAdmin');
    const projects = (await request.get(`${API}/api/projects?pageSize=100`, { headers: { authorization: sessions.clientAdmin!.token } })).json();
    const mine: any[] = (await projects).items ?? [];
    test.skip(mine.some(p => p.projectId === SQ_PROJECT.id), 'Client Admin currently HAS access to the test project, so this case does not apply');
    const rows = (await a.list('?pageSize=100')).body?.items ?? [];
    const attempts = {
      list_has_foreign_rows: rows.filter((r: any) => r.projectId === SQ_PROJECT.id).length,
      detail:   (await a.get(draft.sparePartQuoteId)).status,
      eligible: (await a.eligible()).status,
      create:   (await a.create('CustomSelection')).status,
    };
    test.info().annotations.push({ type: 'observed', description: JSON.stringify(attempts) });
    console.log('CLIENT_ADMIN_ATTEMPTS', JSON.stringify(attempts));
    expect(attempts.list_has_foreign_rows).toBe(0);
    expect(attempts.detail).toBe(403);
    expect(attempts.eligible).toBe(403);
    expect(attempts.create).toBe(403);
  });

  test('SQ-SEC-14 Client Admin cannot read the pricing rules or write anything on a TPS draft', async ({ request }) => {
    need('clientAdmin');
    const a = api(request, 'clientAdmin');
    const coo = charge(draft, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    expect((await a.pricingRules()).status).toBe(403);
    expect((await a.override(draft.sparePartQuoteId, coo, { unitCharge: 1, reason: 'sec' })).status).toBe(403);
    expect((await a.addCharge(draft.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 1 })).status).toBe(403);
    expect((await a.del(draft.sparePartQuoteId, draft.sparePartQuoteRevisionId)).status).toBe(403);
  });

  for (const role of ['engineer', 'pd'] as RoleKey[]) {
    test(`SQ-SEC-15 ${role} (TPS Engineer assigned to the project): read yes, pricing-rules 403`, async ({ request }) => {
      need(role);
      const a = api(request, role);
      expect((await a.list('?pageSize=5')).status).toBe(200);
      expect((await a.get(draft.sparePartQuoteId)).status).toBe(200);
      expect((await a.pricingRules()).status).toBe(403);
    });
    test(`SQ-SEC-16 ${role}: may create a draft? (observation — rule not stated, Q-SQ-20)`, async ({ request }) => {
      need(role);
      const r = await api(request, role).create('CustomSelection');
      test.info().annotations.push({ type: 'observed', description: `${role} create → ${r.status}; createdByRole=${r.body?.createdByRole}` });
      expect(r.status).toBeLessThan(500);
    });
  }

  test('SQ-SEC-17 a customer must not be able to read cost/price data of a TPS draft', async ({ request }) => {
    need('clientAdmin');
    const r = await api(request, 'clientAdmin').get(draft.sparePartQuoteId);
    const keys = JSON.stringify(Object.keys(r.body ?? {})).toLowerCase();
    expect(keys).not.toMatch(/cost|margin|supplierprice|listprice/);   // cost price is TPS-only (client doc: "TPS: view cost price")
  });
});
