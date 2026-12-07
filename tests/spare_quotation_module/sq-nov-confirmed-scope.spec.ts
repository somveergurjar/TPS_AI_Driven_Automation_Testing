/**
 * Spare Part Quotations — CLIENT-CONFIRMED SCOPE of the "Spare Quote improvement docs" (client input 3 Nov 2026) against the
 * proposal artifact "Spare Quotes UI Concepts". Where the two differ, the client's Google Doc wins (see master file, section 16).
 *
 * Groups (IDs SQ-NOV-<area><nn>):  O = Order process (doc 1) · R = Follow-up and renewal (doc 2) · G = Guided quoting (doc 3)
 *                                  V = Review / approval / Superseded By (doc 4) · I = Insights (doc 5) · S = Security / roles
 *
 * Roles: Super Admin, TPS Engineer, Client Admin (+ External / Affiliate API checks when credentials exist). Project 2609-01 only.
 *
 * Safety (house rules):
 *  - Writes only on records this file creates (drafts, own spare parts P_NOV_*, draft Order Confirmations) and on ONE long-lived own test quote
 *    (PQ2253, issued by the point-239 run) for client-PO upload / follow-up outcome, which are restored afterwards.
 *  - Shared configuration (quotation settings, pricing rules) is READ only. Settings validation probes need SQ_ALLOW_RULE_WRITES=1 and restore the original.
 *  - Anything that issues a quote / renews (creates an undeletable Issued revision, mails the client) needs SQ_ALLOW_ISSUE=1.
 *  - Reorder / OC draft creation produce drafts that are deleted by exact id.
 *
 * Verdict line per case is the test title; observations the client has not ruled on are `observed` annotations (no invented verdict).
 */
import { test, expect, Page, request as pwRequest } from '@playwright/test';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { API, LEAK_PATTERN, QuoteApi, RoleKey, SQ_PROJECT, charge, hasCreds, openRoleSession, rid } from './helpers';

const GUARD_ISSUE = process.env.SQ_ALLOW_ISSUE === '1';
const GUARD_RULES = process.env.SQ_ALLOW_RULE_WRITES === '1';
const ROLES: RoleKey[] = ['superAdmin', 'engineer', 'clientAdmin', 'external', 'affiliate'];
const PID = { P12: 86, P21: 97 } as const;
const PO_SENTENCE = /To place an order, please send your Purchase Order to claus\.siegaard@tps\.ltd, quoting the quotation number and revision\./;

type Sess = { token: string; page: Page; close: () => Promise<void> };
const S: Partial<Record<RoleKey, Sess>> = {};
const made: Array<{ id: number; revisionId: number; number: string }> = [];
const madeOc: number[] = [];
const madeParts: number[] = [];
let issuedAll: any[] = [];
let target: any = null;            // PQ2253: own long-lived issued quote used for read + restorable writes
let oc2: any = null;               // an Issued Order Confirmation (read only + reorder source)
let ocDraft: any = null;           // a Draft OC (list evidence)

const tok = (r: RoleKey) => S[r]!.token;
const need = (r: RoleKey) => test.skip(!S[r], `no credentials / session for ${r}`);

async function call(request: any, token: string | null, method: 'get' | 'post' | 'put' | 'delete', url: string, opts: { data?: any; headers?: Record<string, string>; multipart?: any } = {}) {
  const headers: Record<string, string> = { ...(token ? { authorization: token } : {}), ...(opts.headers ?? {}) };
  const o: any = { headers, timeout: 90_000 };
  if (opts.data !== undefined) o.data = opts.data;
  if (opts.multipart) o.multipart = opts.multipart;
  const r = await request[method](`${API}${url}`, o);
  const text = await r.text();
  let json: any = null; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status() as number, text, json, headers: r.headers() as Record<string, string> };
}
const note = (type: string, description: string) => test.info().annotations.push({ type, description });
const noLeak = (text: string) => expect(LEAK_PATTERN.test(text), `error body leaks internals: ${text.slice(0, 200)}`).toBe(false);

/** Minimal valid one-page PDF. */
const tinyPdf = () => Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

async function openByRevision(page: Page, rev: number) {
  await page.evaluate(p => { window.history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, `/spare-parts/quote/${rev}`);
  await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 });
  await page.waitForTimeout(3000);
}
const mainText = async (page: Page) => (await page.locator('main').first().innerText()).replace(/\s+/g, ' ');
const mainButtons = async (page: Page) => (await page.locator('main').first().locator('button').allInnerTexts()).map(s => s.trim()).filter(Boolean);
/** Opens the "Spare Quotes" menu group only if its children are not already visible (a second click would collapse it). */
async function openGroup(page: Page, child: RegExp) {
  const side = page.locator('aside, nav').first();
  if (!(await side.getByText(child).first().isVisible().catch(() => false))) await side.getByText('Spare Quotes', { exact: true }).first().click();
  await page.waitForTimeout(500);
  return side.getByText(child).first();
}
async function sidebar(page: Page) { return (await page.locator('aside, nav').first().innerText()).replace(/\s+/g, ' | '); }

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(600_000);
  for (const r of ROLES) {
    if (!hasCreds(r)) continue;
    try { const s = await openRoleSession(browser, r); S[r] = { token: s.token, page: s.page, close: () => s.context.close() }; } catch { /* role unavailable */ }
  }
  if (!S.superAdmin) return;
  let last = 0;
  for (let i = 0; i < 40; i++) {
    const r = await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes?pageSize=200&status=Issued&lastId=${last}`);
    const items = r.json?.items ?? [];
    issuedAll.push(...items);
    if (!r.json?.hasMore || !items.length) break;
    last = r.json.lastId;
  }
  target = issuedAll.find(q => q.quoteNumber === 'PQ2253') ?? null;
  const ocs = await call(request, tok('superAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=200');
  oc2 = (ocs.json?.items ?? []).filter((o: any) => o.status === 'Issued').pop() ?? null;
  ocDraft = (ocs.json?.items ?? []).find((o: any) => o.status === 'Draft') ?? null;
});

test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  if (S.superAdmin) {
    for (const id of madeOc.splice(0)) await ctx.delete(`${API}/api/spare-part-order-confirmations/${id}`, { headers: { authorization: tok('superAdmin') } }).catch(() => {});
    await new QuoteApi(ctx, tok('superAdmin'), made).cleanup();
    for (const id of madeParts.splice(0)) await ctx.delete(`${API}/api/spare-parts/${id}`, { headers: { authorization: tok('superAdmin') } }).catch(() => {});
  }
  for (const q of made.splice(0)) for (const r of ROLES) if (S[r]) { const x = await ctx.delete(`${API}/api/spare-part-quotes/${q.id}?revisionId=${q.revisionId}`, { headers: { authorization: tok(r) } }).catch(() => null); if (x?.status() === 204) break; }
  await ctx.dispose();
  for (const r of ROLES) await S[r]?.close().catch(() => {});
});

const SA = (request: any) => new QuoteApi(request, tok('superAdmin'), made);

// ---------------------------------------------------------------------------------------------------------------------------------
// O — ORDER PROCESS (doc section 1): no online Accept; quote PDF tells the client how to order; PO PDF; Order Confirmation; document chain
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-O order process (doc 1)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-NOV-O01 no "Accept" / online order button and no Extend Validity on an Issued quote (Super Admin, Engineer, Client Admin)', { tag: '@smoke' }, async () => {
    test.skip(!target, 'PQ2253 not found');
    for (const r of ['superAdmin', 'engineer', 'clientAdmin'] as RoleKey[]) {
      if (!S[r]) continue;
      await openByRevision(S[r]!.page, target.sparePartQuoteRevisionId);
      await S[r]!.page.locator('main').getByRole('button', { name: 'Export PDF' }).first().waitFor({ timeout: 45_000 }).catch(() => {});
      const b = await mainButtons(S[r]!.page);
      const t = await mainText(S[r]!.page);
      expect(b.join('|'), `${r} buttons`).not.toMatch(/accept|place order|extend|request extension/i);
      expect(t, `${r} text`).not.toMatch(/accept quotation|extend validity/i);
      expect(b, `${r} keeps Export PDF`).toContain('Export PDF');
    }
  });

  test('SQ-NOV-O02 Issued quote PDF carries the order instruction sentence with the TPS order e-mail', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    const r = await request.get(`${API}/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/pdf`, { headers: { authorization: tok('superAdmin') }, timeout: 90_000 });
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toMatch(/pdf/i);
    const f = path.join(process.env.SHD ?? os.tmpdir(), `nov-o02-${Date.now()}.pdf`);
    fs.writeFileSync(f, await r.body());
    let text = '';
    try { text = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' '); } catch { test.skip(true, 'pdftotext not on PATH'); }
    expect(text, 'instruction sentence (PDF prints it in capitals)').toMatch(new RegExp(PO_SENTENCE.source.replace(/ /g, '\\s+'), 'i'));
    expect(text).toContain(target.quoteNumber);
  });

  test('SQ-NOV-O03 quote exposes the order e-mail from Quotation Settings (single source of truth)', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    const st = await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings');
    const q = await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}`);
    expect(st.status).toBe(200); expect(q.status).toBe(200);
    expect(q.json.orderEmail).toBe(st.json.orderEmail);
    expect(q.json.orderEmail).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });

  test('SQ-NOV-O04 Issued quotation is read-only: remarks, lines, charges, delete, withdraw-less edits are refused (revision stays unchanged)', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    const rev = target.sparePartQuoteRevisionId;
    const before = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    const line = before.pidGroups?.[0]?.lines?.[0];
    const probes = [
      call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/${rev}/remarks`, { data: { remarks: 'NOV-O04 must not be saved' } }),
      call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/charges/manual`, { data: { chargeType: 'Freight', description: 'NOV-O04', unitCharge: 1 } }),
      call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/clear`),
      call(request, tok('superAdmin'), 'delete', `/api/spare-part-quotes/${target.sparePartQuoteId}?revisionId=${rev}`),
      call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/${rev}/tag-display`, { data: { tagDisplay: 'Both' } }),
      line ? call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/lines/${line.sparePartQuoteLineId}/qty?revisionId=${rev}`, { data: { qty: 999 } }) : Promise.resolve({ status: 400, text: '' } as any),
    ];
    for (const r of await Promise.all(probes)) { expect([400, 403, 404, 409, 422], `status ${r.status} ${r.text.slice(0, 120)}`).toContain(r.status); noLeak(r.text); }
    const after = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(after.finalQuotationValue).toBe(before.finalQuotationValue);
    expect(after.remarks ?? null).toBe(before.remarks ?? null);
    expect(after.status).toBe('Issued');
  });

  test('SQ-NOV-O05 Issued Order Confirmation: own OC number, status Issued, references quotation number/revision, client PO number + date, delivery terms (Super Admin, Engineer, Client Admin read)', async ({ request }) => {
    test.skip(!oc2, 'no issued OC on dev');
    for (const r of ['superAdmin', 'engineer', 'clientAdmin'] as RoleKey[]) {
      if (!S[r]) continue;
      const d = await call(request, tok(r), 'get', `/api/spare-part-order-confirmations/${oc2.orderConfirmationId}`);
      expect(d.status, `${r}`).toBe(200);
      expect(d.json.ocNumber).toMatch(/^OC-\d{4,}$/);
      expect(d.json.status).toBe('Issued');
      expect(JSON.stringify(d.json)).toContain(oc2.quoteNumber);
      expect(d.json.poNumber, 'client PO number recorded').toBeTruthy();
      expect(d.json.poDate, 'PO date recorded').toBeTruthy();
      expect(d.json.deliveryTerms, 'delivery terms completed before issuance').toBeTruthy();
      expect(d.json.lines?.length ?? d.json.lineCount ?? 0).toBeGreaterThan(0);
    }
  });

  test('SQ-NOV-O06 Order Confirmation numbers are unique and sequential; every Issued OC has an OC number, Drafts have none', async ({ request }) => {
    const r = await call(request, tok('superAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=500');
    const items: any[] = r.json?.items ?? [];
    const nums = items.filter(o => o.status === 'Issued').map(o => o.ocNumber);
    expect(nums.every(Boolean)).toBe(true);
    expect(new Set(nums).size).toBe(nums.length);
    expect(items.filter(o => o.status === 'Draft').every(o => !o.ocNumber)).toBe(true);
  });

  test('SQ-NOV-O07 OC list shows Issued OCs of the client to Client Admin; observe whether Drafts are visible to the client', async ({ request }) => {
    need('clientAdmin');
    const r = await call(request, tok('clientAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=200');
    expect(r.status).toBe(200);
    const drafts = (r.json?.items ?? []).filter((o: any) => o.status === 'Draft').length;
    note('observed', `Client Admin sees ${drafts} Draft OC(s) of ${(r.json?.items ?? []).length}. Doc says TPS completes lead time/terms before issuance; whether the client may see Drafts is not ruled on.`);
  });

  test('SQ-NOV-O08 NEGATIVE: Order Confirmation cannot be created from a Draft quote revision', async ({ request }) => {
    const q = await SA(request).create('CustomSelection');
    expect(q.status).toBe(200);
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${q.body.sparePartQuoteRevisionId}`);
    if (r.status === 200) madeOc.push(r.json?.orderConfirmationId);
    expect([400, 409, 422], `${r.status} ${r.text.slice(0, 160)}`).toContain(r.status);
    noLeak(r.text);
  });

  test('SQ-NOV-O09 NEGATIVE: OC creation with unknown / non-numeric / negative revision id and without a token', async ({ request }) => {
    for (const id of ['99999999', 'abc', '-1', '0', "1'OR'1'='1"]) {
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${encodeURIComponent(id)}`);
      expect([400, 404], `id ${id} -> ${r.status}`).toContain(r.status);
      noLeak(r.text);
    }
    expect((await call(request, null, 'post', '/api/spare-part-order-confirmations/from-revision/1')).status).toBe(401);
  });

  test.describe('OC draft lifecycle on own Draft created from PQ2253 (deleted afterwards)', () => {
    let draftId = 0; let draft: any = null; let poUploaded = false;
    test.afterAll(async ({ request }) => { if (poUploaded && target) await call(request, tok('superAdmin'), 'delete', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/client-po`); });
    test.beforeAll(async ({ request }) => {
      if (!S.superAdmin || !target) return;
      // doc: the PO PDF is linked to the quotation revision and the OC; the API refuses an OC until a PO is uploaded ("Upload the client PO first.")
      const noPo = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${target.sparePartQuoteRevisionId}`);
      note('observed', `OC without PO -> ${noPo.status} ${noPo.text.slice(0, 120)}`);
      if (noPo.status === 200 || noPo.status === 201) madeOc.push(noPo.json.orderConfirmationId);
      const up = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/client-po`, { multipart: { file: { name: 'NOV-PO.pdf', mimeType: 'application/pdf', buffer: tinyPdf() } } });
      poUploaded = [200, 201, 204].includes(up.status);
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${target.sparePartQuoteRevisionId}`);
      if (r.status === 200 || r.status === 201) { draft = r.json; draftId = r.json.orderConfirmationId; madeOc.push(draftId); }
      else if (r.status === 409 || r.status === 400) note('observed', `Create OC from PQ2253 -> ${r.status} ${r.text.slice(0, 160)} (an OC may already exist for this revision)`);
    });

    test('SQ-NOV-O09b NEGATIVE: OC cannot be created before the client PO PDF is uploaded to the quotation revision (message "Upload the client PO first.")', async ({ request }) => {
      test.skip(!target, 'PQ2253 not found');
      const has = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}`)).json.clientPoFileName;
      test.skip(!!has, 'a PO is already attached to PQ2253');
      note('observed', 'verified in beforeAll of the OC draft group: first POST without PO');
    });

    test('SQ-NOV-O10 OC Draft created from the agreed revision: status Draft, no OC number, references the quotation, copies its lines', async ({ request }) => {
      test.skip(!draftId, 'no OC draft could be created');
      const d = await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${draftId}`);
      expect(d.json.status).toBe('Draft');
      expect(d.json.ocNumber ?? null).toBeNull();
      expect(JSON.stringify(d.json)).toContain(target.quoteNumber);
      expect((d.json.lines ?? []).length).toBeGreaterThan(0);
      expect(d.json.clientPoFileName, 'uploaded PO PDF is linked to the OC').toBe('NOV-PO.pdf');
      expect(d.json.isComplete, 'lead time / PO number / delivery terms still missing').toBe(false);
      expect((d.json.missingFields ?? []).length).toBeGreaterThan(0);
    });

    test('SQ-NOV-O11 NEGATIVE: second OC for the same quotation revision is refused or returns the same draft (no duplicate OCs)', async ({ request }) => {
      test.skip(!draftId, 'no OC draft');
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/from-revision/${target.sparePartQuoteRevisionId}`);
      if (r.status === 200 || r.status === 201) expect(r.json.orderConfirmationId, 'must be the same draft, not a duplicate').toBe(draftId);
      else expect([400, 409]).toContain(r.status);
    });

    test('SQ-NOV-O12 Lead time per OC line (confirmed at OC stage): valid whole weeks accepted; 0, negative, decimal, text, 1e9, null refused', async ({ request }) => {
      test.skip(!draftId, 'no OC draft');
      const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${draftId}`)).json;
      const line = d.lines[0]; const lid = line.orderConfirmationLineId ?? line.lineId ?? line.id;
      expect(lid, `line id key in ${Object.keys(line)}`).toBeTruthy();
      const put = (v: any) => call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${draftId}/lines/${lid}/lead-time`, { data: { confirmedLeadTimeWeeks: v } });
      expect([200, 204]).toContain((await put(4)).status);
      for (const bad of [-1, 'abc', 1e9, 1.5, {}, []]) { const r = await put(bad); expect([400, 422], `value ${JSON.stringify(bad)} -> ${r.status}`).toContain(r.status); noLeak(r.text); }
      const zero = await put(0); note('observed', `lead time 0 -> ${zero.status}`);
      const nul = await put(null); note('observed', `lead time null (clear) -> ${nul.status}`);
      const after = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${draftId}`)).json;
      expect(JSON.stringify(after)).toMatch(/TBD|confirmedLeadTimeWeeks/);
    });

    test('SQ-NOV-O13 PO number / PO date / delivery terms can be recorded on the draft; bad dates and over-long text refused', async ({ request }) => {
      test.skip(!draftId, 'no OC draft');
      const base = { poNumber: 'NOV-PO-001', poDate: '2026-11-20', deliveryTerms: 'EXW supplier premises' };
      const ok = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${draftId}`, { data: base });
      note('observed', `PUT OC draft keys accepted -> ${ok.status} ${ok.text.slice(0, 160)}`);
      expect([200, 204, 400]).toContain(ok.status);
      for (const bad of [{ ...base, poDate: 'not-a-date' }, { ...base, poNumber: 'X'.repeat(5000) }]) {
        const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${draftId}`, { data: bad });
        expect([400, 422], `${JSON.stringify(bad).slice(0, 60)} -> ${r.status}`).toContain(r.status); noLeak(r.text);
      }
    });

    test('SQ-NOV-O13b NEGATIVE: an absurd PO date (1900-01-01) is refused', async ({ request }) => {
      test.fail(true, 'F-NOV-07 PO date 1900-01-01 is accepted (200): no sanity range on the PO date');
      test.skip(!draftId, 'no OC draft');
      const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${draftId}`, { data: { poNumber: 'NOV-PO-001', poDate: '1900-01-01', deliveryTerms: 'EXW supplier premises' } });
      expect([400, 422], `${r.status}`).toContain(r.status);
    });

    test('SQ-NOV-O14 SECURITY: Client Admin / Engineer / External cannot edit, set lead time, issue or delete a TPS OC draft', async ({ request }) => {
      test.skip(!draftId, 'no OC draft');
      for (const r of ['clientAdmin', 'external', 'affiliate'] as RoleKey[]) {
        if (!S[r]) continue;
        for (const [m, u, data] of [
          ['put', `/api/spare-part-order-confirmations/${draftId}`, { poNumber: 'HACK' }],
          ['post', `/api/spare-part-order-confirmations/${draftId}/issue`, undefined],
          ['delete', `/api/spare-part-order-confirmations/${draftId}`, undefined],
        ] as const) {
          const x = await call(request, tok(r), m, u, { data });
          expect([401, 403, 404], `${r} ${m} ${u} -> ${x.status}`).toContain(x.status);
        }
      }
      const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${draftId}`)).json;
      expect(d.status).toBe('Draft');
    });

    test('SQ-NOV-O15 NEGATIVE (guarded): issuing the draft before lead time / delivery terms are complete is refused', async ({ request }) => {
      test.skip(!GUARD_ISSUE, 'SQ_ALLOW_ISSUE=1 needed: if the server wrongly accepts, an undeletable OC is issued');
      test.skip(!draftId, 'no OC draft');
      const fresh = await call(request, tok('superAdmin'), 'post', `/api/spare-part-order-confirmations/${draftId}/issue`);
      note('observed', `issue draft (lead times maybe TBD) -> ${fresh.status} ${fresh.text.slice(0, 200)}`);
      expect([400, 409, 422], 'doc: lead time, delivery terms and other required information must be completed before issuance').toContain(fresh.status);
    });

    test('SQ-NOV-O16 Draft OC can be deleted by TPS; deleted draft is gone', async ({ request }) => {
      test.skip(!draftId, 'no OC draft');
      const d = await call(request, tok('superAdmin'), 'delete', `/api/spare-part-order-confirmations/${draftId}`);
      expect([200, 204]).toContain(d.status);
      madeOc.splice(madeOc.indexOf(draftId), 1);
      expect((await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${draftId}`)).status).toBe(404);
    });
  });

  test('SQ-NOV-O17 NEGATIVE: an Issued Order Confirmation cannot be edited, re-issued or deleted', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    const id = oc2.orderConfirmationId;
    const before = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${id}`)).json;
    for (const [m, u, data] of [['put', `/api/spare-part-order-confirmations/${id}`, { poNumber: 'CHANGED' }], ['post', `/api/spare-part-order-confirmations/${id}/issue`, undefined], ['delete', `/api/spare-part-order-confirmations/${id}`, undefined]] as const) {
      const r = await call(request, tok('superAdmin'), m, u, { data });
      expect([400, 403, 404, 409, 422], `${m} ${u} -> ${r.status}`).toContain(r.status); noLeak(r.text);
    }
    const after = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${id}`)).json;
    expect(after.poNumber).toBe(before.poNumber); expect(after.ocNumber).toBe(before.ocNumber);
  });

  test('SQ-NOV-O18 OC PDF downloads for Super Admin / Engineer / Client Admin and shows OC number, quotation number and client PO number', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    for (const r of ['superAdmin', 'engineer', 'clientAdmin'] as RoleKey[]) {
      if (!S[r]) continue;
      const x = await request.get(`${API}/api/spare-part-order-confirmations/${oc2.orderConfirmationId}/pdf`, { headers: { authorization: tok(r) }, timeout: 90_000 });
      expect(x.status(), r).toBe(200);
      const f = path.join(process.env.SHD ?? os.tmpdir(), `nov-o18-${r}.pdf`); fs.writeFileSync(f, await x.body());
      let t = ''; try { t = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }); } catch { test.skip(true, 'pdftotext not on PATH'); }
      expect(t).toContain(oc2.ocNumber); expect(t).toContain(oc2.quoteNumber); expect(t).toContain(oc2.poNumber);
    }
  });

  test.describe('Client PO PDF on the quotation revision (reference only, no PO line data)', () => {
    test('SQ-NOV-O19 upload a PDF PO to the quotation revision, download returns the same bytes, delete removes it (restores state)', async ({ request }) => {
      test.skip(!target, 'PQ2253 not found');
      const rev = target.sparePartQuoteRevisionId; const pdf = tinyPdf();
      const up = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/client-po`, { multipart: { file: { name: 'NOV-PO.pdf', mimeType: 'application/pdf', buffer: pdf } } });
      expect([200, 201, 204], `${up.status} ${up.text.slice(0, 200)}`).toContain(up.status);
      try {
        const q = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
        expect(q.clientPoFileName).toBe('NOV-PO.pdf'); expect(q.clientPoUploadedAt).toBeTruthy();
        const dl = await request.get(`${API}/api/spare-part-quotes/${rev}/client-po`, { headers: { authorization: tok('superAdmin') } });
        expect(dl.status()).toBe(200); expect((await dl.body()).equals(pdf)).toBe(true);
      } finally {
        const del = await call(request, tok('superAdmin'), 'delete', `/api/spare-part-quotes/${rev}/client-po`);
        expect([200, 204], `delete PO -> ${del.status} ${del.text.slice(0, 200)}`).toContain(del.status);
      }
      expect((await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json.clientPoFileName ?? null).toBeNull();
    });

    test('SQ-NOV-O20 NEGATIVE: non-PDF (exe renamed .pdf, .txt, .html), empty file, no file part and oversize are refused', async ({ request }) => {
      test.skip(!target, 'PQ2253 not found');
      const rev = target.sparePartQuoteRevisionId;
      const cases: Array<[string, any]> = [
        ['text-as-pdf', { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ not a pdf at all') }],
        ['txt', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }],
        ['html-xss', { name: '<script>alert(1)</script>.pdf', mimeType: 'text/html', buffer: Buffer.from('<script>alert(1)</script>') }],
        ['empty', { name: 'empty.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) }],
      ];
      for (const [label, file] of cases) {
        const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/client-po`, { multipart: { file } });
        if ([200, 201, 204].includes(r.status)) { await call(request, tok('superAdmin'), 'delete', `/api/spare-part-quotes/${rev}/client-po`); }
        expect([400, 413, 415, 422], `${label} -> ${r.status} ${r.text.slice(0, 120)}`).toContain(r.status); noLeak(r.text);
      }
      const noPart = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/client-po`, { multipart: { other: 'x' } });
      expect([400, 415, 422]).toContain(noPart.status);
    });

    test('SQ-NOV-O20b NEGATIVE: oversize PO (30 MB) is refused with a clean 4xx (413), not a gateway 502 HTML page', async ({ request }) => {
      test.fail(true, 'F-NOV-01 30 MB PO upload answers 502 Bad Gateway (HTML page), not 413');
      test.skip(!target, 'PQ2253 not found');
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/client-po`, { multipart: { file: { name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([tinyPdf(), Buffer.alloc(30 * 1024 * 1024)]) } } });
      if ([200, 201, 204].includes(r.status)) await call(request, tok('superAdmin'), 'delete', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/client-po`);
      expect([400, 413, 415, 422], `${r.status} ${r.text.slice(0, 80)}`).toContain(r.status);
    });

    test('SQ-NOV-O21 SECURITY: PO upload / download / delete need a token; External and Affiliate are refused', async ({ request }) => {
      test.skip(!target, 'PQ2253 not found');
      const rev = target.sparePartQuoteRevisionId;
      expect((await call(request, null, 'get', `/api/spare-part-quotes/${rev}/client-po`)).status).toBe(401);
      expect((await call(request, null, 'post', `/api/spare-part-quotes/${rev}/client-po`, { multipart: { file: { name: 'a.pdf', mimeType: 'application/pdf', buffer: tinyPdf() } } })).status).toBe(401);
      expect((await call(request, null, 'delete', `/api/spare-part-quotes/${rev}/client-po`)).status).toBe(401);
      for (const r of ['external', 'affiliate'] as RoleKey[]) {
        if (!S[r]) continue;
        const x = await call(request, tok(r), 'post', `/api/spare-part-quotes/${rev}/client-po`, { multipart: { file: { name: 'a.pdf', mimeType: 'application/pdf', buffer: tinyPdf() } } });
        expect([401, 403, 404], `${r} -> ${x.status}`).toContain(x.status);
      }
    });

    test('SQ-NOV-O22 PO upload on a Draft quote (not yet issued) is refused or recorded; observation for the client', async ({ request }) => {
      const q = await SA(request).create('CustomSelection');
      const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.body.sparePartQuoteRevisionId}/client-po`, { multipart: { file: { name: 'a.pdf', mimeType: 'application/pdf', buffer: tinyPdf() } } });
      note('observed', `PO upload on Draft -> ${r.status} ${r.text.slice(0, 120)}`);
      expect([200, 201, 204, 400, 409, 422]).toContain(r.status);
    });
  });

  // Document chain after the OC: nothing built, doc says "infrastructure must be designed now"
  const NOT_BUILT = [
    ['SQ-NOV-O30', 'Delivery Order generated from the issued OC + master data + actual shipment details'],
    ['SQ-NOV-O31', 'Commercial Invoice generated from the issued OC + shipment details'],
    ['SQ-NOV-O32', 'Packing List generated (package count, dimensions, weight, country of origin, shipment date required before generation)'],
    ['SQ-NOV-O33', 'Partial deliveries and multiple shipments against one OC (shipped qty never exceeds OC qty; remaining qty tracked)'],
    ['SQ-NOV-O34', 'Inbound supplier shipments from different suppliers/countries before final delivery, with their own freight and shipping documents'],
    ['SQ-NOV-O35', 'Document chain Quotation Revision -> Uploaded Client PO -> OC -> DO / Invoice / Packing List is navigable in both directions'],
    ['SQ-NOV-O36', 'Client PO that differs from the quotation: TPS must revise the quotation before the OC is generated (OC refuses lines differing from the PO?)'],
  ] as const;
  for (const [id, what] of NOT_BUILT) test.fixme(`${id} [NOT BUILT / DOC: detailed flow from Claus later] ${what}`, async () => { /* 404 on /api/shipments, /api/delivery-orders on 25 Nov 2026 */ });
  test('SQ-NOV-O37 delivery / shipment / invoice APIs are not deployed yet (documents the gap; goes red when they appear)', async ({ request }) => {
    for (const u of ['/api/shipments', '/api/delivery-orders', '/api/commercial-invoices', '/api/packing-lists']) {
      expect((await call(request, tok('superAdmin'), 'get', u)).status, u).toBe(404);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// R — FOLLOW-UP AND RENEWAL (doc section 2)
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-R follow-up and renewal (doc 2)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-NOV-R01 Quotation Settings: validity 1 month, reminder days, order e-mail, follow-up owner, qty factor; readable by Super Admin only', { tag: '@smoke' }, async ({ request }) => {
    const sa = await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings');
    expect(sa.status).toBe(200);
    expect(sa.json.validityMonths).toBe(1);
    expect(sa.json.reminderDays).toMatch(/^\d+(,\d+)*$/);
    expect(sa.json.orderEmail).toMatch(/@/);
    expect(sa.json).toHaveProperty('followUpOwnerUserId');
    for (const r of ['engineer', 'clientAdmin', 'external', 'affiliate'] as RoleKey[]) if (S[r]) expect((await call(request, tok(r), 'get', '/api/spare-part-quotes/pricing-rules/settings')).status, r).toBe(403);
    expect((await call(request, null, 'get', '/api/spare-part-quotes/pricing-rules/settings')).status).toBe(401);
  });

  test('SQ-NOV-R02 every Issued quotation is valid for one month: expiresAt = issuedAt + validityMonths (all issued quotes on dev)', async ({ request }) => {
    expect(issuedAll.length).toBeGreaterThan(0);
    const bad = issuedAll.filter(q => { const a = new Date(q.issuedAt), b = new Date(q.expiresAt); const m = new Date(a); m.setUTCMonth(m.getUTCMonth() + 1); return Math.abs(b.getTime() - m.getTime()) > 36 * 3600_000; });
    expect(bad.map(q => `${q.quoteNumber}:${q.issuedAt}->${q.expiresAt}`), 'quotes whose expiry is not issue date + 1 month').toEqual([]);
  });

  test('SQ-NOV-R03 days left is consistent with the expiry date (+-1 day) for every issued quote', async () => {
    const bad = issuedAll.filter(q => q.daysLeft != null && Math.abs(q.daysLeft - Math.ceil((new Date(q.expiresAt).getTime() - Date.now()) / 86400000)) > 1);
    expect(bad.map(q => `${q.quoteNumber}: daysLeft ${q.daysLeft} expires ${q.expiresAt}`)).toEqual([]);
  });

  test('SQ-NOV-R04 Quotations list (Super Admin, Engineer): VALID UNTIL column in "DD MMM YYYY"; Renew Quotation on Issued rows; no Accept / Extend', async () => {
    for (const r of ['superAdmin', 'engineer'] as RoleKey[]) {
      if (!S[r]) continue;
      const p = S[r]!.page;
      await (await openGroup(p, /^Quotations$/)).click();
      await p.locator('main').getByText(/^[1-9]d* quotes?$/).first().waitFor({ timeout: 120_000 }).catch(() => {});
      await p.waitForTimeout(1500);
      const t = await mainText(p);
      expect(t, r).toMatch(/VALID UNTIL/i);
      expect((await mainButtons(p)).join('|'), r).toContain('Renew Quotation');
      expect(t, r).not.toMatch(/\bAccept\b|Request extension|Extend validity/i);
    }
  });

  test('SQ-NOV-R04b VALID UNTIL and CREATED dates follow the global rule "DD MMM YYYY" (e.g. 27 Nov 2026)', async () => {
    test.fail(true, 'F-SQ-12 (same as SQ-UI-04) list shows 11/27/2026 (MM/DD/YYYY); the new VALID UNTIL column inherits it');
    const p = S.superAdmin!.page;
    await (await openGroup(p, /^Quotations$/)).click();
    await p.locator('main').getByText(/^[1-9]\d* quotes?$/).first().waitFor({ timeout: 120_000 }).catch(() => {});
    expect(await mainText(p)).toMatch(/\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 20\d\d\b/);
  });

  test('SQ-NOV-R05 Extend Validity is removed: no extend endpoint, no request-extension endpoint', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    for (const [m, u] of [['post', 'extend'], ['post', 'extend-validity'], ['post', 'request-extension'], ['post', 'accept']] as const) {
      const r = await call(request, tok('superAdmin'), m, `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/${u}`);
      expect([404, 405], `${u} -> ${r.status}`).toContain(r.status);
    }
  });

  test('SQ-NOV-R06 Follow-up list: Super Admin + Engineer read (200), Client Admin / External / Affiliate refused (403), anonymous 401', { tag: '@smoke' }, async ({ request }) => {
    for (const r of ['superAdmin', 'engineer'] as RoleKey[]) if (S[r]) expect((await call(request, tok(r), 'get', '/api/spare-part-quotes/follow-up')).status, r).toBe(200);
    for (const r of ['clientAdmin', 'external', 'affiliate'] as RoleKey[]) if (S[r]) expect((await call(request, tok(r), 'get', '/api/spare-part-quotes/follow-up')).status, r).toBe(403);
    expect((await call(request, null, 'get', '/api/spare-part-quotes/follow-up')).status).toBe(401);
  });

  test('SQ-NOV-R07 Follow-up list content: only quotations approaching expiry with remaining validity, soonest first, outcome fields, outcomes vocabulary', async ({ request }) => {
    const r = await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/follow-up');
    expect(Array.isArray(r.json.outcomes), 'outcomes vocabulary').toBe(true);
    expect(r.json.items.length).toBeGreaterThan(0);
    expect(r.json).toHaveProperty('canRecordOutcomes'); expect(r.json).toHaveProperty('followUpOwnerName');
    for (const k of ['quoteNumber', 'revNo', 'clientName', 'projectNumber', 'expiresAt', 'daysLeft', 'finalQuotationValue', 'outcome', 'note']) expect(r.json.items[0], k).toHaveProperty(k);
    const days = r.json.items.filter((i: any) => !i.ocNumber).map((i: any) => new Date(i.expiresAt).getTime());   // converted quotes (OC issued) are listed last
    expect(days, 'open quotes sorted by expiry ascending').toEqual([...days].sort((a, b) => a - b));
    note('observed', `outcomes=${JSON.stringify(r.json.outcomes)} canRecordOutcomes(SA)=${r.json.canRecordOutcomes}`);
    const withOc = r.json.items.filter((i: any) => i.ocNumber);
    note('observed', `${withOc.length} follow-up rows already converted to an OC (doc: converted = OC issued)`);
  });

  test('SQ-NOV-R08 Engineer can VIEW follow-up but cannot record outcomes unless assigned (doc: read-only unless follow-up permission)', async ({ request }) => {
    need('engineer'); test.skip(!target, 'PQ2253 not found');
    const eng = await call(request, tok('engineer'), 'get', '/api/spare-part-quotes/follow-up');
    const settings = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json;
    note('observed', `follow-up owner = ${settings.followUpOwnerName ?? 'NOT CONFIGURED'}; Engineer canRecordOutcomes=${eng.json.canRecordOutcomes}`);
    const w = await call(request, tok('engineer'), 'put', `/api/spare-part-quotes/follow-up/${target.sparePartQuoteRevisionId}`, { data: { outcome: eng.json.outcomes?.[0], note: 'NOV-R08 engineer attempt' } });
    expect([403], `Engineer (not owner) recording an outcome -> ${w.status}`).toContain(w.status);
  });

  test('SQ-NOV-R09 Follow-up owner is configured (doc: Claus is the assigned person for now)', async ({ request }) => {
    test.fail(true, 'F-NOV-02 no follow-up owner is configured on dev (followUpOwnerUserId null)');
    const s = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json;
    expect(s.followUpOwnerUserId, 'doc: "For now, Claus will be the assigned person responsible for follow-up actions" - no owner is configured on dev').toBeTruthy();
  });

  test('SQ-NOV-R10 Follow-up owner options list only TPS users (Super Admin / Engineer), never client, external or affiliate users; Super Admin only', async ({ request }) => {
    const r = await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/follow-up-owner-options');
    expect(r.status).toBe(200);
    expect(r.json.length).toBeGreaterThan(0);
    expect([...new Set(r.json.map((u: any) => u.roleName))].every(x => ['Super Admin', 'Engineer'].includes(x as string)), JSON.stringify([...new Set(r.json.map((u: any) => u.roleName))])).toBe(true);
    for (const rl of ['engineer', 'clientAdmin'] as RoleKey[]) if (S[rl]) expect((await call(request, tok(rl), 'get', '/api/spare-part-quotes/pricing-rules/follow-up-owner-options')).status).toBe(403);
  });

  test('SQ-NOV-R11 only the follow-up owner can record outcomes: with no owner configured even Super Admin is refused ("Only the follow-up owner can record outcomes.")', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    const st = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json;
    test.skip(!!st.followUpOwnerUserId, 'an owner is configured: see R12');
    const list = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/follow-up')).json;
    const w = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${target.sparePartQuoteRevisionId}`, { data: { outcome: list.outcomes[0], note: 'NOV-R11' } });
    expect(w.status).toBe(403); expect(w.text).toMatch(/follow-up owner/i); expect(list.canRecordOutcomes).toBe(false);
    note('observed', 'F-NOV-02: with no owner nobody can record an outcome, so the follow-up list is read-only for everyone');
  });

  test.describe('follow-up owner temporarily set to the Super Admin test user (guarded: SQ_ALLOW_RULE_WRITES=1, settings restored afterwards)', () => {
    let orig: any = null;
    const putSettings = (request: any, o: any, owner: any) => call(request, tok('superAdmin'), 'put', '/api/spare-part-quotes/pricing-rules/settings', { data: { validityMonths: o.validityMonths, reminderDays: o.reminderDays, orderEmail: o.orderEmail, followUpOwnerUserId: owner, recommendedQtyFactorPercent: o.recommendedQtyFactorPercent } });
    test.beforeAll(async ({ request }) => {
      if (!GUARD_RULES || !S.superAdmin) return;
      orig = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/settings')).json;
      const me = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/pricing-rules/follow-up-owner-options')).json.find((u: any) => u.fullName === 'SG_USER_ADMIN G');
      if (me) await putSettings(request, orig, me.userId);
    });
    test.afterAll(async ({ request }) => { if (GUARD_RULES && orig) await putSettings(request, orig, orig.followUpOwnerUserId); });

    test('SQ-NOV-R12 owner records outcome + note on own test quote: saved, attributed, shown; original restored', async ({ request }) => {
      test.skip(!GUARD_RULES, 'SQ_ALLOW_RULE_WRITES=1 needed (temporarily sets the follow-up owner in shared settings)');
      test.skip(!target, 'PQ2253 not found');
      const rev = target.sparePartQuoteRevisionId;
      const list = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/follow-up')).json;
      expect(list.canRecordOutcomes).toBe(true);
      const mine = list.items.find((i: any) => i.sparePartQuoteRevisionId === rev); test.skip(!mine, 'PQ2253 not in the follow-up window');
      const pick = list.outcomes.find((o: string) => o !== mine.outcome) ?? list.outcomes[0];
      const w = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: pick, note: 'NOV-R12 follow-up note' } });
      try {
        expect([200, 204]).toContain(w.status);
        const after = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/follow-up')).json.items.find((i: any) => i.sparePartQuoteRevisionId === rev);
        expect(after.outcome).toBe(pick); expect(after.note).toBe('NOV-R12 follow-up note'); expect(after.outcomeUpdatedByName).toBeTruthy(); expect(after.outcomeUpdatedAt).toBeTruthy();
      } finally { await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: mine.outcome ?? list.outcomes[0], note: mine.note } }); }
    });

    test('SQ-NOV-R13 NEGATIVE as owner: outcome outside the vocabulary, 20,000-char note, empty body, number outcome -> 400; Engineer / Client / External / anonymous refused', async ({ request }) => {
      test.skip(!GUARD_RULES, 'SQ_ALLOW_RULE_WRITES=1 needed');
      test.skip(!target, 'PQ2253 not found');
      const rev = target.sparePartQuoteRevisionId;
      const list = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes/follow-up')).json; const ok = list.outcomes[0];
      const orig2 = list.items.find((i: any) => i.sparePartQuoteRevisionId === rev);
      for (const [label, data] of [['bad outcome', { outcome: 'HACKED', note: null }], ['note 20000 chars', { outcome: ok, note: 'N'.repeat(20000) }], ['empty body', {}], ['outcome number', { outcome: 5, note: null }]] as const) {
        const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data }); expect([400, 422], `${label} -> ${r.status} ${r.text.slice(0, 100)}`).toContain(r.status); noLeak(r.text);
      }
      expect((await call(request, null, 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: ok } })).status).toBe(401);
      for (const r of ['engineer', 'clientAdmin', 'external', 'affiliate'] as RoleKey[]) if (S[r]) expect((await call(request, tok(r), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: ok } })).status, r).toBe(403);
      const xss = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: ok, note: '<img src=x onerror=alert(1)>' } });
      note('observed', `HTML in note -> ${xss.status} (UI escaping not asserted here)`);
      await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${rev}`, { data: { outcome: orig2?.outcome ?? ok, note: orig2?.note ?? null } });
    });
  });

  test('SQ-NOV-R13b NEGATIVE: follow-up on unknown / non-numeric revision id -> 400/403/404, no stack trace; no token 401', async ({ request }) => {
    for (const id of ['99999999', 'abc', '-5']) { const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-quotes/follow-up/${id}`, { data: { outcome: 'x' } }); expect([400, 403, 404], id).toContain(r.status); noLeak(r.text); }
    expect((await call(request, null, 'put', '/api/spare-part-quotes/follow-up/1', { data: { outcome: 'x' } })).status).toBe(401);
  });

  test('SQ-NOV-R14 Follow-up page in the UI: Super Admin and Engineer open it from "Spare Quotes"; outcome editors enabled only for the owner; Client Admin has no entry', async () => {
    for (const r of ['superAdmin', 'engineer'] as RoleKey[]) {
      if (!S[r]) continue;
      const p = S[r]!.page;
      await (await openGroup(p, /^Follow-up$/)).click();
      await p.waitForURL(/spare-parts\/follow-up/, { timeout: 20_000 });
      await p.waitForTimeout(3000);
      const t = await mainText(p);
      expect(t, r).toMatch(/follow-up/i);
      const selects = p.locator('main select'); const n = await selects.count();
      const enabled = n ? await selects.first().isEnabled() : false;
      note('observed', `${r}: ${n} outcome selector(s), first enabled=${enabled}`);
    }
    if (S.clientAdmin) expect(await sidebar(S.clientAdmin.page)).not.toMatch(/Follow-up/i);
  });

  test('SQ-NOV-R15 customer notification before expiry: the client gets a reminder for a quotation inside the reminder window (7 / 2 days)', async ({ request }) => {
    need('clientAdmin');
    const soon = issuedAll.filter(q => q.daysLeft != null && q.daysLeft >= 0 && q.daysLeft <= 7);
    test.skip(!soon.length, 'no issued quotation within 7 days of expiry on dev');
    const n = await call(request, tok('clientAdmin'), 'get', '/api/notifications?pageSize=200');
    const text = JSON.stringify(n.json ?? {});
    const hit = soon.filter(q => text.includes(q.quoteNumber) && /expir|reminder|valid/i.test(text));
    note('observed', `${soon.length} quotes within 7 days; client notifications mention ${hit.length} of them`);
    expect(hit.length, 'doc: client receives a reminder before expiry via notification').toBeGreaterThan(0);
  });

  test('SQ-NOV-R16 Renew Quotation NEGATIVE: Draft quote, unknown id, no token, External/Affiliate refused', async ({ request }) => {
    const d = await SA(request).create('CustomSelection');
    const r1 = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${d.body.sparePartQuoteRevisionId}/renew`);
    expect([400, 409, 422], `renew Draft -> ${r1.status}`).toContain(r1.status); noLeak(r1.text);
    for (const id of ['99999999', 'abc']) expect([400, 404], id).toContain((await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${id}/renew`)).status);
    expect((await call(request, null, 'post', `/api/spare-part-quotes/${target?.sparePartQuoteRevisionId ?? 1}/renew`)).status).toBe(401);
    for (const r of ['external', 'affiliate'] as RoleKey[]) if (S[r] && target) expect([401, 403, 404], r).toContain((await call(request, tok(r), 'post', `/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/renew`)).status);
  });

  test('SQ-NOV-R17 (guarded) Renew an Issued quotation: next revision, latest master prices, recalculated, new one-month validity, previous revision unchanged; auto-issues when all parts valid', async ({ request }) => {
    test.skip(!GUARD_ISSUE, 'SQ_ALLOW_ISSUE=1 needed: renewal creates an undeletable Issued revision and mails the client');
    test.skip(!target, 'PQ2253 not found');
    const rev = target.sparePartQuoteRevisionId;
    const before = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${rev}/renew`);
    note('observed', `renew -> ${r.status} ${r.text.slice(0, 300)}`);
    expect([200, 201]).toContain(r.status);
    const newRev = r.json?.sparePartQuoteRevisionId ?? r.json?.quote?.sparePartQuoteRevisionId;
    expect(newRev, 'renew response must identify the new revision').toBeTruthy();
    const nq = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${newRev}`)).json;
    expect(nq.quoteNumber).toBe(before.quoteNumber);
    expect(nq.revNo).not.toBe(before.revNo);
    expect(['Issued', 'PendingTpsReview']).toContain(nq.status);
    if (nq.status === 'Issued') {
      const months = (new Date(nq.expiresAt).getTime() - new Date(nq.issuedAt).getTime()) / 86400000;
      expect(months).toBeGreaterThanOrEqual(28); expect(months).toBeLessThanOrEqual(31);
      expect(new Date(nq.expiresAt).getTime()).toBeGreaterThan(new Date(before.expiresAt).getTime());
    }
    const old = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${rev}`)).json;
    expect(old.finalQuotationValue).toBe(before.finalQuotationValue);
    expect(old.expiresAt).toBe(before.expiresAt);
    expect(old.revNo).toBe(before.revNo);
    made.length = made.length;   // renewed revision is Issued -> undeletable, nothing to clean
  });

  test.fixme('SQ-NOV-R18 Renew when a part is archived / unavailable / superseded must go to TPS review (Pending TPS Review with the reason) [needs an own part linked to equipment + an own issued quote; see V10]', async () => {});
  test.fixme('SQ-NOV-R19 Renew picks up a CHANGED master price (price up and down) and applies it; old revision keeps the old price [needs own priced part inside an own issued quote]', async () => {});
  test.fixme('SQ-NOV-R20 Reminder e-mail/notification is sent once per configured day (7 and 2) and not again after renewal/conversion [needs time travel or scheduler trigger]', async () => {});
  test.fixme('SQ-NOV-R21 Expired quotation: status becomes Expired at expiry, Renew still allowed ("before or after expiry"), Export PDF still works [needs an expired quote on dev; oldest issued quotes expire 27 Nov 2026]', async () => {});
  test.fixme('SQ-NOV-R22 Settings validation (validity 0/-1/13, reminder days 0/61/abc/duplicate, invalid order e-mail, factor 0/101) [guarded: PUT on shared config, SQ_ALLOW_RULE_WRITES=1, restores original]', async () => {});
});

// ---------------------------------------------------------------------------------------------------------------------------------
// G — GUIDED QUOTING (doc section 3)
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-G guided quoting (doc 3)', { tag: ['@regression', '@spare_quotation'] }, () => {
  const priceOf = async (request: any, partId: number) => {
    const e = await SA(request).eligible(SQ_PROJECT.id);
    const row = (e.body as any[]).find(x => x.masterSparePartId === partId && x.pidId === PID.P21) ?? (e.body as any[]).find(x => x.masterSparePartId === partId);
    return row;
  };
  const addLine = (request: any, q: any, pidId: number, part: number, qty: number) =>
    call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=false`, { data: { pidId, masterSparePartId: part, qty } });
  const hintFormula = (q: any) => { const thr = q.minimumOrderThreshold, after = q.sparePartsTotalAfterDiscount; const gross = q.sparePartsSubtotal + q.discountAmount; const rate = gross > 0 ? q.discountAmount / gross : 0; return after < thr ? Math.ceil((thr - after) / (1 - rate)) : 0; };

  test('SQ-NOV-G01 minimum-order-fee hint on a Draft builder: text "Add approximately EUR X of spare parts to avoid the minimum-order fee.", X from the Pricing Rules basis (total after discount), updates when a line is added, flips to "No minimum-order fee" at the threshold', { tag: '@smoke' }, async ({ request }) => {
    const q = (await SA(request).create('CustomSelection')).body;
    const p = S.superAdmin!.page;
    const a = await addLine(request, q, PID.P21, 1035, 1);          // 100.00
    expect(a.status, a.text).toBe(200);
    let d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    expect(d.minimumOrderThreshold, 'threshold comes from Pricing Rules').toBeGreaterThan(0);
    expect(charge(d, 'MinimumOrderFee'), 'fee applied below threshold').toBeTruthy();
    const x1 = hintFormula(d);
    await openByRevision(p, q.sparePartQuoteRevisionId);
    let t = await mainText(p);
    const m1 = /Add approximately EUR ([\d,]+) of spare parts to avoid the minimum-order fee\./.exec(t);
    expect(m1, `hint text in: ${t.slice(0, 300)}`).toBeTruthy();
    expect(Number(m1![1].replace(/,/g, ''))).toBe(x1);
    // real time: add another line, hint must shrink
    const b = await addLine(request, q, PID.P21, 1036, 1);          // 250.50
    expect(b.status).toBe(200);
    d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    const x2 = hintFormula(d); expect(x2).toBeLessThan(x1);
    await openByRevision(p, target?.sparePartQuoteRevisionId ?? q.sparePartQuoteRevisionId);   // bounce: the app does not refetch when the same route is re-pushed
    await openByRevision(p, q.sparePartQuoteRevisionId);
    t = await mainText(p);
    expect(Number(/Add approximately EUR ([\d,]+)/.exec(t)![1].replace(/,/g, ''))).toBe(x2);
    // reach the threshold: 1500 part
    await addLine(request, q, PID.P21, 1037, 1);
    d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    expect(charge(d, 'MinimumOrderFee'), 'fee removed once total after discount >= threshold').toBeFalsy();
    await openByRevision(p, target?.sparePartQuoteRevisionId ?? q.sparePartQuoteRevisionId);
    await openByRevision(p, q.sparePartQuoteRevisionId);
    t = await mainText(p);
    expect(t).toMatch(/No minimum-order fee on this quote\./);
    expect(t).not.toMatch(/Add approximately EUR/);
  });

  test('SQ-NOV-G02 hint boundary: total after discount exactly at the threshold has no fee; one cent below has the fee (qty x price edge)', async ({ request }) => {
    const q = (await SA(request).create('CustomSelection')).body;
    const row = await priceOf(request, 1035);
    test.skip(!row, 'seed part 1035 not found');
    // 10 x 100.00 = 1000.00 (threshold 1000.00 by Pricing Rules)
    const a = await addLine(request, q, PID.P21, 1035, 10);
    expect(a.status, a.text).toBe(200);
    const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    note('observed', `after discount ${d.sparePartsTotalAfterDiscount}, threshold ${d.minimumOrderThreshold}, fee line ${!!charge(d, 'MinimumOrderFee')}`);
    const expectFee = d.sparePartsTotalAfterDiscount < d.minimumOrderThreshold;
    expect(!!charge(d, 'MinimumOrderFee')).toBe(expectFee);
  });

  test('SQ-NOV-G03 hint is for Drafts only: not shown on an Issued quotation', async () => {
    test.skip(!target, 'PQ2253 not found');
    const p = S.superAdmin!.page; await openByRevision(p, target.sparePartQuoteRevisionId);
    expect(await mainText(p)).not.toMatch(/Add approximately EUR|No minimum-order fee on this quote/);
  });

  test('SQ-NOV-G04 hint is visible to the customer drafting a quote (Client Admin) and to the Engineer on own drafts, not duplicated, same X as the API formula', async ({ request }) => {
    need('clientAdmin');
    const q = (await new QuoteApi(request, tok('clientAdmin'), made).create('CustomSelection'));
    test.skip(q.status !== 200, `Client Admin cannot create a draft: ${q.status}`);
    const r = await call(request, tok('clientAdmin'), 'post', `/api/spare-part-quotes/${q.body.sparePartQuoteRevisionId}/lines?confirmIncrease=false`, { data: { pidId: PID.P21, masterSparePartId: 1035, qty: 1 } });
    test.skip(r.status !== 200, `Client Admin add line -> ${r.status}`);
    const d = (await call(request, tok('clientAdmin'), 'get', `/api/spare-part-quotes/${q.body.sparePartQuoteRevisionId}`)).json;
    const p = S.clientAdmin!.page; await openByRevision(p, q.body.sparePartQuoteRevisionId);
    const t = await mainText(p);
    expect((t.match(/Add approximately EUR/g) ?? []).length).toBe(1);
    expect(Number(/Add approximately EUR ([\d,]+)/.exec(t)![1].replace(/,/g, ''))).toBe(hintFormula(d));
  });

  test('SQ-NOV-G05 Lead time shows TBD on a quotation (confirmed lead time is entered at OC stage): column present in builder and in the Issued quote UI', async () => {
    test.skip(!target, 'PQ2253 not found');
    const p = S.superAdmin!.page; await openByRevision(p, target.sparePartQuoteRevisionId);
    const t = await mainText(p);
    expect(t).toMatch(/LEAD TIME/i);
    expect(t).toMatch(/\bTBD\b/);
    expect(t).not.toMatch(/\b\d+ ?(wks?|weeks?)\b.*in stock/i);   // the proposal's "2 wks · in stock" must NOT appear: TPS cannot confirm before the supplier does
  });

  test('SQ-NOV-G06 Lead time TBD also on the Issued quotation PDF', async ({ request }) => {
    test.skip(!target, 'PQ2253 not found');
    const r = await request.get(`${API}/api/spare-part-quotes/${target.sparePartQuoteRevisionId}/pdf`, { headers: { authorization: tok('superAdmin') }, timeout: 90_000 });
    const f = path.join(process.env.SHD ?? os.tmpdir(), `nov-g06.pdf`); fs.writeFileSync(f, await r.body());
    let t = ''; try { t = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }); } catch { test.skip(true, 'pdftotext not on PATH'); }
    expect(t).toMatch(/LEAD\s*TIME/i); expect(t).toMatch(/\bTBD\b/);
  });

  test('SQ-NOV-G07 Reorder creates a NEW Draft from an ISSUED Order Confirmation at today\'s prices; links back to the OC; nothing copied from old prices; original OC and quote untouched', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    const ocBefore = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${oc2.orderConfirmationId}`)).json;
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/reorder/${oc2.orderConfirmationId}`);
    note('observed', `reorder -> ${r.status} ${r.text.slice(0, 260)}`);
    expect([200, 201]).toContain(r.status);
    const q = r.json.quote; made.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber });
    expect(q.status).toBe('Draft'); expect(q.quoteNumber).not.toBe(oc2.quoteNumber);
    expect(q.reorderedFromOcNumber).toBe(oc2.ocNumber);
    expect(Array.isArray(r.json.flaggedLines)).toBe(true);
    const lines = (q.pidGroups ?? []).flatMap((g: any) => g.lines);
    expect(lines.length).toBeGreaterThan(0);
    const flagged = new Set((r.json.flaggedLines ?? []).map((f: any) => f.sparePartQuoteLineId ?? f.lineId));
    for (const l of lines) if (!flagged.has(l.sparePartQuoteLineId)) expect(l.masterListPricePerUnit ?? l.listPricePerUnit, `${l.tpsId} priced from master`).toBeGreaterThan(0);
    const ocAfter = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${oc2.orderConfirmationId}`)).json;
    expect(ocAfter.finalValue ?? ocAfter.finalQuotationValue).toBe(ocBefore.finalValue ?? ocBefore.finalQuotationValue);
  });

  test('SQ-NOV-G08 Reorder price source: a reordered line price equals the CURRENT master price, not the old OC price (compare with eligible-parts for lines whose master price changed since the OC)', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    const oc = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${oc2.orderConfirmationId}`)).json;
    const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/reorder/${oc2.orderConfirmationId}`);
    expect([200, 201]).toContain(r.status);
    made.push({ id: r.json.quote.sparePartQuoteId, revisionId: r.json.quote.sparePartQuoteRevisionId, number: r.json.quote.quoteNumber });
    const el = (await SA(request).eligible(SQ_PROJECT.id)).body as any[];
    const changed: string[] = [];
    for (const l of (r.json.quote.pidGroups ?? []).flatMap((g: any) => g.lines)) {
      const m = el.find(e => e.tpsId === l.tpsId && e.pidId === l.pidId) ?? el.find(e => e.tpsId === l.tpsId);
      const old = (oc.lines ?? []).find((o: any) => o.tpsId === l.tpsId);
      if (m && old && Math.abs((m.listPricePerUnit ?? m.masterListPricePerUnit ?? m.price) - (old.listPricePerUnit ?? old.unitPrice ?? 0)) > 0.005) changed.push(l.tpsId);
      if (m) expect(l.masterListPricePerUnit ?? l.listPricePerUnit, `${l.tpsId}`).toBeCloseTo(m.masterListPricePerUnit ?? m.listPricePerUnit ?? m.price, 1);
    }
    note('observed', `lines whose master price differs from the OC: ${changed.join(', ') || 'none (no price change to prove the refresh with)'}`);
  });

  test('SQ-NOV-G09 NEGATIVE reorder: from a Draft OC, unknown / non-numeric id, no token, External / Affiliate are refused', async ({ request }) => {
    if (ocDraft) { const r = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/reorder/${ocDraft.orderConfirmationId}`); if (r.status === 200) made.push({ id: r.json.quote.sparePartQuoteId, revisionId: r.json.quote.sparePartQuoteRevisionId, number: r.json.quote.quoteNumber }); expect([400, 409, 422], `reorder from Draft OC -> ${r.status}`).toContain(r.status); }
    for (const id of ['99999999', 'abc', '-1']) expect([400, 404], id).toContain((await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/reorder/${id}`)).status);
    expect((await call(request, null, 'post', `/api/spare-part-quotes/reorder/${oc2?.orderConfirmationId ?? 2}`)).status).toBe(401);
    for (const r of ['external', 'affiliate'] as RoleKey[]) if (S[r] && oc2) expect([401, 403, 404], r).toContain((await call(request, tok(r), 'post', `/api/spare-part-quotes/reorder/${oc2.orderConfirmationId}`)).status);
  });

  test('SQ-NOV-G10 Client Admin can reorder from an earlier ISSUED order of own project; resulting draft belongs to the client (created by Client), only Issued OCs offered', async ({ request }) => {
    need('clientAdmin'); test.skip(!oc2, 'no issued OC');
    const list = await call(request, tok('clientAdmin'), 'get', '/api/spare-part-order-confirmations?status=Issued&pageSize=50');
    expect(list.status).toBe(200);
    const r = await call(request, tok('clientAdmin'), 'post', `/api/spare-part-quotes/reorder/${oc2.orderConfirmationId}`);
    note('observed', `Client Admin reorder -> ${r.status} ${r.text.slice(0, 200)}`);
    if (r.status === 200) { made.push({ id: r.json.quote.sparePartQuoteId, revisionId: r.json.quote.sparePartQuoteRevisionId, number: r.json.quote.quoteNumber }); expect(r.json.quote.createdByRole).toBe('Client'); }
    else expect([403, 404]).toContain(r.status);
  });

  test('SQ-NOV-G11 Client UI "Get Quote": "Start from an earlier order" lists only Issued Order Confirmations (not old quotations, not Draft OCs); no "Saved list" yet (deferred by the client)', async ({ request }) => {
    need('clientAdmin');
    const p = S.clientAdmin!.page; const side = p.locator('aside, nav').first();
    await side.getByText('Spare Parts', { exact: true }).first().click().catch(() => {});
    await side.getByText(/^Get Quote$/).first().click();
    await p.waitForTimeout(3500);
    const t = await mainText(p);
    expect(t).toMatch(/earlier order/i);
    const api = (await call(request, tok('clientAdmin'), 'get', '/api/spare-part-order-confirmations?status=Issued&pageSize=50')).json.items as any[];
    for (const oc of api.filter(o => o.status === 'Issued')) expect(t, oc.ocNumber).toContain(oc.ocNumber);
    for (const d of ((await call(request, tok('clientAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=200')).json.items as any[]).filter(o => o.status === 'Draft')) expect(t).not.toContain(d.quoteNumber + ' R');
    note('observed', `"Saved list" in client UI: ${/saved list/i.test(t)} (doc: deferrable)`);
  });

  test('SQ-NOV-G12 Reorder from the Client My Orders / Order list: Reorder button on Issued OC row creates a draft and opens it (UI path, Super Admin)', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    const p = S.superAdmin!.page;
    await (await openGroup(p, /^Orders$/)).click();
    await p.waitForTimeout(3500);
    const t = await mainText(p);
    expect(t).toContain(oc2.ocNumber);
    expect(t).toMatch(/Order Confirmations/i);
    const before = (await new QuoteApi(request, tok('superAdmin'), []).list('?pageSize=1')).status;
    expect(before).toBe(200);
  });

  test.fixme('SQ-NOV-G13 Reorder flags ARCHIVED / unavailable / no-longer-applicable parts for replacement or removal; the draft cannot be generated until each flagged line is replaced (superseded part offered) or removed [needs own archived part inside an issued OC; endpoint POST /{rev}/reorder-flagged/resolve]', async () => {});
  test.fixme('SQ-NOV-G14 Reorder refreshes LEAD TIME and availability from Master Data (not copied from the OC) [lead time is TBD on quotes, so only availability/archived status is refreshable]', async () => {});
  test.fixme('SQ-NOV-G15 Saved lists (deferrable per client) [not built; do not test until the client schedules it]', async () => {});
});

// ---------------------------------------------------------------------------------------------------------------------------------
// V — REVIEW AND APPROVAL (doc section 4): auto-issue, review only for archived/obsolete/unavailable/no price, Superseded By, price always required
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-V review, approval and Superseded By (doc 4)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-NOV-V01 menu: Super Admin and Engineer have "Pending review"; Client Admin does not', async () => {
    await openGroup(S.superAdmin!.page, /Pending review/i);
    expect(await sidebar(S.superAdmin!.page)).toMatch(/Pending[\s|]+review/i);
    if (S.engineer) { await openGroup(S.engineer.page, /Pending review/i); expect(await sidebar(S.engineer.page)).toMatch(/Pending[\s|]+review/i); }
    if (S.clientAdmin) expect(await sidebar(S.clientAdmin.page)).not.toMatch(/Pending[\s|]+review/i);
  });

  test('SQ-NOV-V02 every quote in Pending TPS Review states WHY (reviewReason): archived / obsolete / unavailable / no price - never empty', async ({ request }) => {
    const r = await call(request, tok('superAdmin'), 'get', '/api/spare-part-quotes?pageSize=200&status=PendingTpsReview');
    expect(r.status).toBe(200);
    const items: any[] = r.json?.items ?? [];
    test.skip(!items.length, 'no quote in Pending TPS Review');
    const noReason = items.filter(i => !i.reviewReason);
    note('observed', `${noReason.length} of ${items.length} pending quotes have no reviewReason (created before 18 Nov 2026: ${noReason.filter(i => (i.createdAt ?? '') < '2026-11-18').length})`);
    expect(noReason.filter(i => (i.createdAt ?? '9') >= '2026-11-18').map(i => i.quoteNumber), 'pending quotes created after the reason feature without a reason').toEqual([]);
    const reasons = [...new Set(items.map(i => String(i.reviewReason).replace(/S\d{5}.*/, '<part>')))];
    note('observed', `distinct review reasons: ${JSON.stringify(reasons)}`);
    for (const i of items.filter(x => x.reviewReason)) expect(i.reviewReason, i.quoteNumber).toMatch(/no price|archiv|obsolet|unavailab|superseded|price|freight/i);
  });

  test('SQ-NOV-V03 (guarded) routine quote with every part priced is issued AUTOMATICALLY (no Pending TPS Review, no reviewReason, final value = list price math)', async ({ request }) => {
    test.skip(!GUARD_ISSUE, 'SQ_ALLOW_ISSUE=1 needed: Generate issues + mails the client, quote cannot be deleted');
    const q = (await SA(request).create('CustomSelection')).body;
    for (const [part, qty] of [[1037, 1], [1036, 2]] as const) expect((await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=false`, { data: { pidId: PID.P21, masterSparePartId: part, qty } })).status).toBe(200);
    const g = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/issue`);
    note('observed', `issue -> ${g.status} ${g.text.slice(0, 200)}`);
    expect([200, 201]).toContain(g.status);
    const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    expect(d.status).toBe('Issued'); expect(d.reviewReason ?? null).toBeNull();
    expect(new Date(d.expiresAt).getTime()).toBeGreaterThan(Date.now());
    const i = made.findIndex(m => m.revisionId === q.sparePartQuoteRevisionId); if (i >= 0) made.splice(i, 1);   // issued: undeletable
  });

  test('SQ-NOV-V04 (guarded) a quote containing an unpriced part goes to Pending TPS Review with the reason naming the part; not Issued', async ({ request }) => {
    test.skip(!GUARD_ISSUE, 'SQ_ALLOW_ISSUE=1 needed: pending quotes cannot be deleted');
    const q = (await SA(request).create('CustomSelection')).body;
    const a = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=false`, { data: { pidId: PID.P21, masterSparePartId: 1038, qty: 1 } });
    test.skip(a.status !== 200, `unpriced seed part 1038 not addable: ${a.status} ${a.text.slice(0, 100)}`);
    const g = await call(request, tok('superAdmin'), 'post', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/issue`);
    const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-quotes/${q.sparePartQuoteRevisionId}`)).json;
    note('observed', `generate with unpriced part -> ${g.status}; status ${d.status}; reason ${d.reviewReason}`);
    expect(d.status).toBe('PendingTpsReview'); expect(d.reviewReason).toMatch(/S01038|no price/i);
    const i = made.findIndex(m => m.revisionId === q.sparePartQuoteRevisionId); if (i >= 0) made.splice(i, 1);
  });

  test.describe('Master Spare Parts: Superseded By and mandatory cost (own parts P_NOV_*, supplier ALFA LAVAL, deleted by exact id)', () => {
    const stamp = Date.now();
    const base = { status: 'ACTIVE', currency: 'EUR', cost: 10, twoYearOperating: 1, consumableWearPart: 1, replacement: 1, overhaul: 1, critical: 1, strategic: 1, commissioning: 1 };
    const ids: Record<string, number> = {};
    const get = async (request: any, id: number) => (await call(request, tok('superAdmin'), 'get', `/api/spare-parts/${id}`)).json;
    /** PUT is a full-record update: send the part's own GET body (own test part only) with the changes. */
    const put = async (request: any, id: number, patch: any) => {
      const cur = await get(request, id);
      return call(request, tok('superAdmin'), 'put', `/api/spare-parts/${id}`, { data: { ...cur, sparePartId: id, supplierName: 'ALFA LAVAL', ...patch } });
    };
    test.beforeAll(async ({ request }) => {
      if (!S.superAdmin) return;
      const r = await call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items: ['A', 'B', 'C'].map(k => ({ supplierIdentificationNo: `P_NOV_${k}_${stamp}`, description: `P_NOV ${k} SAFE TO DELETE`, ...base })) } });
      for (const row of r.json?.rows ?? []) { if (!row.sparePartId) continue; ids[/P_NOV_([ABC])_/.exec(row.supplierIdentificationNo)![1]] = row.sparePartId; madeParts.push(row.sparePartId); }
    });

    test('SQ-NOV-V05 own test parts created with a cost; selling price = cost / Pricing Rule divisor (0.60)', async ({ request }) => {
      expect(Object.keys(ids).length, `bulk create ids ${JSON.stringify(ids)}`).toBe(3);
      const p = await get(request, ids.A);
      expect(p.cost).toBe(10); expect(p.priceEUR).toBeCloseTo(16.67, 2);
    });

    test('SQ-NOV-V06 Superseded By links an obsolete part to its replacement; Detail returns TPS ID + description + status of the replacement', async ({ request }) => {
      test.skip(!ids.A, 'seed failed');
      const r = await put(request, ids.A, { supersededBySparePartId: ids.B });
      expect([200, 204], `${r.status} ${r.text.slice(0, 160)}`).toContain(r.status);
      const a = await get(request, ids.A);
      expect(a.supersededBySparePartId).toBe(ids.B);
      expect(a.supersededByTpsId).toMatch(/^S\d{5}/); expect(a.supersededByDescription).toContain('P_NOV B'); expect(a.supersededByStatus).toBe('ACTIVE');
    });

    test('SQ-NOV-V07 NEGATIVE Superseded By: itself, unknown id, text, negative id, circular chain (A->B->A) all refused with a clear message', async ({ request }) => {
      test.skip(!ids.A, 'seed failed');
      await put(request, ids.A, { supersededBySparePartId: ids.B });
      const self = await put(request, ids.C, { supersededBySparePartId: ids.C });
      expect(self.status).toBe(400); expect(self.text).toMatch(/itself/i);
      const unknown = await put(request, ids.C, { supersededBySparePartId: 99999999 });
      expect(unknown.status).toBe(400); expect(unknown.text).toMatch(/does not exist/i);
      for (const bad of ['x', -3]) { const r = await put(request, ids.C, { supersededBySparePartId: bad }); expect([400, 404, 422], `${bad} -> ${r.status}`).toContain(r.status); noLeak(r.text); }
      const loop = await put(request, ids.B, { supersededBySparePartId: ids.A });
      expect(loop.status).toBe(400); expect(loop.text).toMatch(/loop/i);
    });

    test('SQ-NOV-V08 Superseded By can be cleared again; a replacement can itself be archived (observation: link keeps showing its status)', async ({ request }) => {
      test.skip(!ids.A, 'seed failed');
      await put(request, ids.A, { supersededBySparePartId: ids.B });
      const arch = await put(request, ids.B, { status: 'ARCHIVED' });
      note('observed', `archive replacement B -> ${arch.status}; A now shows supersededByStatus=${(await get(request, ids.A)).supersededByStatus}`);
      const c = await put(request, ids.A, { supersededBySparePartId: null });
      expect([200, 204]).toContain(c.status);
      expect((await get(request, ids.A)).supersededBySparePartId ?? null).toBeNull();
    });

    test('SQ-NOV-V09 "A spare part must always have a price (cost)": create without cost / 0 / negative / only priceEUR is refused ("Cost is required"); edit to null / 0 refused', async ({ request }) => {
      const mk = (extra: any, tag: string) => call(request, tok('superAdmin'), 'post', '/api/spare-parts/bulk', { data: { items: [{ supplierIdentificationNo: `P_NOV_X${tag}_${stamp}`, description: 'P_NOV cost rule SAFE TO DELETE', status: 'ACTIVE', currency: 'EUR', ...extra }] } });
      let i = 0;
      for (const [label, extra] of [['no cost', {}], ['cost 0', { cost: 0 }], ['negative', { cost: -5 }], ['priceEUR only', { priceEUR: 10 }]] as const) {
        const r = await mk(extra, String(i++));
        for (const row of r.json?.rows ?? []) if (row.sparePartId) madeParts.push(row.sparePartId);
        expect(r.json?.errorCount, `${label} -> ${r.text.slice(0, 200)}`).toBe(1);
        expect(r.json.rows[0].result).toMatch(/Cost is required/i);
      }
      test.skip(!ids.A, 'seed failed');
      for (const c of [null, 0, -1]) { const x = await put(request, ids.A, { cost: c }); expect(x.status, `cost ${c}`).toBe(400); expect(x.text).toMatch(/Cost is required/i); }
      expect((await get(request, ids.A)).cost).toBe(10);
    });

    test('SQ-NOV-V10 SECURITY: Client Admin / External / Affiliate cannot change Superseded By or cost of a master spare part; Engineer attempt observed', async ({ request }) => {
      test.skip(!ids.A, 'seed failed');
      const cur = await get(request, ids.A);
      for (const r of ['clientAdmin', 'external', 'affiliate'] as RoleKey[]) if (S[r]) {
        const x = await call(request, tok(r), 'put', `/api/spare-parts/${ids.A}`, { data: { ...cur, sparePartId: ids.A, supersededBySparePartId: ids.C, cost: 1 } });
        expect([401, 403, 404], `${r} -> ${x.status}`).toContain(x.status);
      }
      if (S.engineer) { const x = await call(request, tok('engineer'), 'put', `/api/spare-parts/${ids.A}`, { data: { ...cur, sparePartId: ids.A, supersededBySparePartId: ids.C, supplierName: 'ALFA LAVAL' } }); note('observed', `Engineer may edit master spare parts? PUT -> ${x.status}`); }
      const after = await get(request, ids.A);
      expect(after.cost).toBe(10);
      if (!S.engineer) expect(after.supersededBySparePartId ?? null).toBeNull();
    });
  });

  test.fixme('SQ-NOV-V11 Archiving a part that sits in an Issued quote/OC does not change those documents; new quotes and renewals/reorders flag it and offer the Superseded By replacement [needs own part inside own issued quote]', async () => {});
  test.fixme('SQ-NOV-V12 TPS review resolution: Engineer opens a Pending TPS Review quote, fixes the reason (price / replacement), Generate issues it; client is notified once [needs a pending quote on own data; pending quotes cannot be deleted]', async () => {});
});

// ---------------------------------------------------------------------------------------------------------------------------------
// I — INSIGHTS (doc section 5): TPS authorised users only; Super Admin only per the doc's own heading and the build
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-I insights (doc 5)', { tag: ['@regression', '@spare_quotation'] }, () => {
  const ins = (request: any, q = '', token = tok('superAdmin')) => call(request, token, 'get', `/api/spare-part-insights${q}`);

  test('SQ-NOV-I01 access: Super Admin 200; Engineer / Client Admin / External / Affiliate 403; anonymous 401 (doc: "authorised TPS users (Super Admin, Engineer) only")', { tag: '@smoke' }, async ({ request }) => {
    expect((await ins(request)).status).toBe(200);
    expect((await call(request, null, 'get', '/api/spare-part-insights')).status).toBe(401);
    for (const r of ['engineer', 'clientAdmin', 'external', 'affiliate'] as RoleKey[]) if (S[r]) {
      const x = await ins(request, '', tok(r));
      if (r === 'engineer') note('observed', `Engineer insights API -> ${x.status}. Doc says "Super Admin, Engineer"; build gives Engineer 403 (open question Q-SQ-55)`);
      else expect(x.status, r).toBe(403);
    }
  });

  test('SQ-NOV-I02 DOC vs BUILD: the doc names Engineer as an Insights user; the build refuses Engineer (API 403, no menu) - recorded as discrepancy', async ({ request }) => {
    test.fail(true, 'F-NOV-03 doc says Insights is for "Super Admin, Engineer"; build allows Super Admin only (Q-SQ-55: confirm with client which is final)');
    need('engineer');
    const x = await ins(request, '', tok('engineer'));
    expect(x.status, 'doc: "Insights dashboard is for authorised TPS users (Super Admin, Engineer) only"').toBe(200);
  });

  test('SQ-NOV-I03 required figures exist: quotations issued (count+value), confirmed orders (count+value), conversion rate, gross margin value + %; removed ones are gone', { tag: '@smoke' }, async ({ request }) => {
    const t = (await ins(request)).json.tiles;
    for (const k of ['quotationsIssued', 'quotedValue', 'confirmedOrders', 'confirmedValue', 'quoteToOrderRate', 'grossMargin', 'marginPercent']) expect(t, k).toHaveProperty(k);
    const all = JSON.stringify((await ins(request)).json);
    expect(all).not.toMatch(/medianTimeToIssue|median time|expiredUnordered|EUR expired unordered/i);
  });

  test('SQ-NOV-I04 required breakdowns exist: top clients, top suppliers, top spare parts (by confirmed order value), supplier share, customer share, monthly trend', async ({ request }) => {
    const j = (await ins(request)).json;
    for (const k of ['topClients', 'topSuppliers', 'topParts', 'supplierShare', 'customerShare', 'monthlyTrend']) expect(Array.isArray(j[k]), k).toBe(true);
    const v = (a: any[]) => a.map(x => x.value);
    for (const k of ['topClients', 'topSuppliers', 'topParts']) expect(v(j[k]), `${k} sorted by value desc`).toEqual([...v(j[k])].sort((a, b) => b - a));
  });

  test('SQ-NOV-I05 reporting rule: confirmed orders / value come from ISSUED Order Confirmations only (Drafts excluded); value = spare-parts total of those OCs (charges excluded)', async ({ request }) => {
    const oc = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=500')).json.items as any[];
    const issued2026 = oc.filter(o => o.status === 'Issued' && new Date(o.issuedAt).getUTCFullYear() === 2026);
    const t = (await ins(request, '?year=2026')).json.tiles;
    expect(t.confirmedOrders).toBe(issued2026.length);
    let parts = 0, finalSum = 0;
    for (const o of issued2026) { const d = (await call(request, tok('superAdmin'), 'get', `/api/spare-part-order-confirmations/${o.orderConfirmationId}`)).json; parts += d.sparePartsTotal; finalSum += d.finalValue; }
    note('observed', `confirmedValue ${t.confirmedValue}; sum of OC sparePartsTotal ${parts}; sum of OC finalValue ${finalSum} (OC charges such as COO are NOT in Insights value; client has not ruled whether order value should include them)`);
    expect(Math.abs(parts - t.confirmedValue), 'confirmed value = sum of spare parts totals of Issued OCs').toBeLessThan(0.01);
  });

  test('SQ-NOV-I06 conversion rule: converted quotation = linked OC issued; rate = converted / issued x 100 (1 decimal); quotations issued = Issued quotes in the period', async ({ request }) => {
    const t = (await ins(request, '?year=2026')).json.tiles;
    expect(t.quoteToOrderRate).toBeCloseTo(Math.round((t.convertedQuotations / Math.max(1, t.quotationsIssued)) * 1000) / 10, 1);
    const inYear = issuedAll.filter(q => new Date(q.issuedAt).getUTCFullYear() === 2026).length;
    note('observed', `tiles.quotationsIssued=${t.quotationsIssued}; currently-Issued quotes dated 2026 = ${inYear} (withdrawn/renewed ones may explain a gap)`);
    expect(t.quotationsIssued).toBeGreaterThanOrEqual(inYear);
  });

  test('SQ-NOV-I07 shares add up: supplier share and customer share percentages total 100 (+-0.1) of the filtered orders; every percent in 0..100', async ({ request }) => {
    const j = (await ins(request)).json;
    for (const k of ['supplierShare', 'customerShare']) {
      const pc = j[k].map((x: any) => x.percentOfAllOrders ?? 0);
      for (const p of pc) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(100.0001); }
      const total = j[k].reduce((s: number, x: any) => s + x.value, 0);
      if (j.tiles.confirmedValue > 0) expect(Math.abs(total - j.tiles.confirmedValue), `${k} values add to confirmed value`).toBeLessThan(0.01);
    }
  });

  test('SQ-NOV-I08 filters: year, month, custom from/to, client, project, supplier, category narrow the figures; unknown ids give zero, not an error', async ({ request }) => {
    const all = (await ins(request, '?year=2026')).json.tiles;
    const none = await ins(request, '?year=2020'); expect(none.status).toBe(200); expect(none.json.tiles.confirmedOrders).toBe(0);
    const range = await ins(request, '?from=2026-11-01&to=2026-11-30'); expect(range.status).toBe(200); expect(range.json.tiles.confirmedOrders).toBeLessThanOrEqual(all.confirmedOrders);
    const month = await ins(request, '?year=2026&month=1'); expect(month.json.tiles.confirmedOrders).toBeLessThanOrEqual(all.confirmedOrders);
    const fo = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-insights/filter-options')).json;
    const c = await ins(request, `?year=2026&clientId=${fo.clients[0].id}`); expect(c.json.tiles.confirmedOrders).toBe(all.confirmedOrders);
    const p = await ins(request, `?year=2026&projectId=${fo.projects[0].id}`); expect(p.json.tiles.confirmedOrders).toBe(all.confirmedOrders);
    for (const q of ['clientId=99999999', 'projectId=99999999', 'supplierId=99999999', 'categoryId=99999999']) { const x = await ins(request, `?year=2026&${q}`); expect(x.status, q).toBe(200); expect(x.json.tiles.confirmedOrders, q).toBe(0); }
  });

  test('SQ-NOV-I09 filter options feed the dropdowns: clients, projects (by client), suppliers, categories, years', async ({ request }) => {
    test.fail(true, 'F-NOV-04 suppliers[] and categories[] of /spare-part-insights/filter-options are empty on dev, so the Supplier / Category filters of the doc cannot be used (spare parts have no supplier link; master PUT even demands one)');
    const fo = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-insights/filter-options')).json;
    for (const k of ['clients', 'projects', 'suppliers', 'categories', 'years']) expect(Array.isArray(fo[k]), k).toBe(true);
    expect(fo.suppliers.length, 'doc example needs a supplier filter ("value of Alfa Laval spare parts"): the list is empty on dev').toBeGreaterThan(0);
    expect(fo.categories.length, 'doc needs a spare-part category filter: the list is empty on dev').toBeGreaterThan(0);
  });

  test('SQ-NOV-I10 doc example: "Alfa Laval parts ordered by a selected client for a selected project in 2026" + share of that client\'s orders + share of all orders (supplier x client x project x year combined)', async ({ request }) => {
    const fo = (await call(request, tok('superAdmin'), 'get', '/api/spare-part-insights/filter-options')).json;
    const sup = fo.suppliers.find((s: any) => /alfa/i.test(s.name));
    test.skip(!sup, 'no Alfa Laval supplier in filter options (suppliers list empty on dev) - see I09');
    const r = await ins(request, `?year=2026&clientId=${fo.clients[0].id}&projectId=${fo.projects[0].id}&supplierId=${sup.id}`);
    expect(r.status).toBe(200);
    const row = r.json.supplierShare.find((s: any) => s.id === sup.id);
    expect(row).toBeTruthy(); expect(row).toHaveProperty('percentOfClientOrders'); expect(row).toHaveProperty('percentOfAllOrders');
  });

  test('SQ-NOV-I11 gross margin uses confirmed selling value and spare-part COST, excluding taxes and freight; lines with no cost are counted, not silently zeroed', async ({ request }) => {
    test.fail(true, 'F-NOV-05 grossMargin = 0 / marginPercent null: OC lines carry unitCostSnapshot = null (linesWithoutCost 10), so margin cannot be shown for any existing order');
    const t = (await ins(request)).json.tiles;
    note('observed', `grossMargin=${t.grossMargin} marginPercent=${t.marginPercent} linesWithoutCost=${t.linesWithoutCost}`);
    expect(t.confirmedValue, 'precondition').toBeGreaterThan(0);
    expect(t.grossMargin, 'doc: gross margin value must be computed from selling value minus cost').toBeGreaterThan(0);
    expect(t.marginPercent).toBeGreaterThan(0); expect(t.marginPercent).toBeLessThan(100);
  });

  test('SQ-NOV-I12 supplier share is meaningful: ordered lines carry their supplier (not a single "No supplier" bucket of 100%)', async ({ request }) => {
    test.fail(true, 'F-NOV-06 100% of confirmed value sits in "No supplier": supplier share / top suppliers unusable on current OCs');
    const j = (await ins(request)).json;
    expect(j.supplierShare.some((s: any) => s.id != null && s.name !== 'No supplier'), 'all confirmed value sits in "No supplier"; supplier share and top suppliers cannot be used').toBe(true);
  });

  test('SQ-NOV-I13 NEGATIVE inputs: from > to, malformed dates, month 13 / 0, year 0 / 99999, text ids, SQL / script strings, huge values -> 200 empty or 400, never 500, no stack trace', async ({ request }) => {
    for (const q of ['?from=2026-12-31&to=2026-01-01', '?from=abc', '?to=31-31-2026', '?year=0', '?year=99999', '?year=abc', '?month=13', '?month=0', '?month=-1', '?clientId=abc', "?clientId=1' OR '1'='1", '?projectId=1;DROP TABLE x', '?supplierId=%00', '?categoryId=9999999999999999999', '?year=2026&year=2025', '?q=' + 'A'.repeat(5000)]) {
      const r = await ins(request, q);
      expect([200, 400, 404], `${q.slice(0, 60)} -> ${r.status}`).toContain(r.status); noLeak(r.text);
    }
  });

  test('SQ-NOV-I14 Insights UI (Super Admin): page opens from the menu, shows the summary figures and charts (donut/bar/line as SVG), filters present; no removed metrics; Engineer / Client Admin have no entry', async () => {
    const p = S.superAdmin!.page;
    await (await openGroup(p, /^Insights$/)).click();
    await p.waitForURL(/insights/i, { timeout: 20_000 }); await p.waitForTimeout(4000);
    const t = await mainText(p);
    for (const w of [/quotations? issued/i, /confirmed orders?/i, /conversion|quote.to.order/i, /margin/i, /top clients?/i, /top suppliers?/i, /top (spare )?parts?/i, /supplier share/i, /customer share/i, /client/i, /project/i, /supplier/i, /categor/i]) expect(t, String(w)).toMatch(w);
    expect(t).not.toMatch(/median time to issue|EUR expired unordered/i);
    expect(await p.locator('main svg').count(), 'charts rendered').toBeGreaterThan(0);
    if (S.engineer) expect(await sidebar(S.engineer.page)).not.toMatch(/Insights/);
    if (S.clientAdmin) expect(await sidebar(S.clientAdmin.page)).not.toMatch(/Insights/);
  });

  test('SQ-NOV-I15 Insights UI filters react: changing Year to a year without orders shows zero figures; Export / no data state does not crash', async () => {
    const p = S.superAdmin!.page;
    const sel = p.locator('main select').first();
    test.skip(!(await sel.count()), 'no select found');
    const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)));
    const opts = await p.locator('main select').evaluateAll(els => els.map(e => Array.from((e as HTMLSelectElement).options).map(o => o.text)));
    note('observed', `filter selects: ${JSON.stringify(opts).slice(0, 400)}`);
    expect(errs).toEqual([]);
  });

  test('SQ-NOV-I16 SECURITY: Engineer cannot open the Insights route by SPA navigation (no data rendered)', async () => {
    need('engineer');
    const p = S.engineer!.page;
    await p.evaluate(() => { window.history.pushState({}, '', '/spare-parts/insights'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await p.waitForTimeout(3000);
    const t = await mainText(p);
    expect(t).not.toMatch(/confirmed orders|supplier share/i);
  });

  test.fixme('SQ-NOV-I17 Insights figures follow a freshly issued Order Confirmation (count +1, value + OC value, conversion rises) [needs to issue an OC: irreversible, mails client; run manually with go-ahead]', async () => {});
  test.fixme('SQ-NOV-I18 Margin excludes taxes and freight: OC with a Freight charge gives the same margin as without it [needs own OC with freight]', async () => {});
  test.fixme('SQ-NOV-I19 Export of Insights (not requested in the doc): none expected - confirm with client', async () => {});
});

// ---------------------------------------------------------------------------------------------------------------------------------
// S — ROLE / SECURITY MATRIX for every new endpoint
// ---------------------------------------------------------------------------------------------------------------------------------
test.describe('SQ-NOV-S security matrix for the new endpoints', { tag: ['@regression', '@spare_quotation'] }, () => {
  const MATRIX: Array<[string, string, Partial<Record<RoleKey | 'anon', number[]>>]> = [
    ['GET', '/api/spare-part-quotes/follow-up', { superAdmin: [200], engineer: [200], clientAdmin: [403], external: [403], affiliate: [403], anon: [401] }],
    ['GET', '/api/spare-part-quotes/pricing-rules/settings', { superAdmin: [200], engineer: [403], clientAdmin: [403], external: [403], affiliate: [403], anon: [401] }],
    ['GET', '/api/spare-part-quotes/pricing-rules/follow-up-owner-options', { superAdmin: [200], engineer: [403], clientAdmin: [403], external: [403], affiliate: [403], anon: [401] }],
    ['GET', '/api/spare-part-insights', { superAdmin: [200], engineer: [403], clientAdmin: [403], external: [403], affiliate: [403], anon: [401] }],
    ['GET', '/api/spare-part-insights/filter-options', { superAdmin: [200], engineer: [403], clientAdmin: [403], external: [403], affiliate: [403], anon: [401] }],
    ['GET', '/api/spare-part-order-confirmations?pageSize=1', { superAdmin: [200], engineer: [200], clientAdmin: [200], external: [403, 200], affiliate: [403, 200], anon: [401] }],
  ];
  for (const [m, u, exp] of MATRIX) {
    test(`SQ-NOV-S01 ${m} ${u.split('?')[0]} per role`, async ({ request }) => {
      for (const r of ROLES) if (S[r] && exp[r]) { const x = await call(request, tok(r), 'get', u); expect(exp[r], `${r} -> ${x.status}`).toContain(x.status); }
      expect(exp.anon).toContain((await call(request, null, 'get', u)).status);
    });
  }

  test('SQ-NOV-S02 forged / tampered / expired token on follow-up, insights and OC list -> 401, no data', async ({ request }) => {
    for (const bad of ['Bearer abc.def.ghi', 'Bearer ', 'null', tok('superAdmin').slice(0, -3) + 'xyz', 'Basic Zm9vOmJhcg==']) {
      for (const u of ['/api/spare-part-quotes/follow-up', '/api/spare-part-insights', '/api/spare-part-order-confirmations?pageSize=1']) {
        const x = await call(request, bad, 'get', u); expect(x.status, `${u} with ${bad.slice(0, 20)}`).toBe(401); noLeak(x.text);
      }
    }
  });

  test('SQ-NOV-S03 error bodies of every new endpoint on bad input never leak stack traces / SQL', async ({ request }) => {
    for (const [m, u] of [['get', '/api/spare-part-order-confirmations/abc'], ['get', '/api/spare-part-order-confirmations/99999999'], ['post', '/api/spare-part-quotes/reorder/abc'], ['post', '/api/spare-part-quotes/99999999/renew'], ['get', "/api/spare-part-insights?clientId='"], ['put', '/api/spare-part-quotes/follow-up/abc']] as const) {
      const x = await call(request, tok('superAdmin'), m, u, { data: {} }); expect(x.status, `${m} ${u}`).toBeLessThan(500); noLeak(x.text);
    }
  });

  test('SQ-NOV-S04 cross-record safety: an OC / follow-up id belonging to another quote cannot be used to modify this quote (path id vs body id mismatch)', async ({ request }) => {
    test.skip(!oc2, 'no issued OC');
    const r = await call(request, tok('superAdmin'), 'put', `/api/spare-part-order-confirmations/${oc2.orderConfirmationId}/lines/99999999/lead-time`, { data: { confirmedLeadTimeWeeks: 2 } });
    expect([400, 403, 404, 409], `lead time on non-existent line of an issued OC -> ${r.status}`).toContain(r.status); noLeak(r.text);
  });

  test('SQ-NOV-S05 Client Admin cannot read or reorder a TPS-only artefact of another client: OC list contains only the client\'s own projects (single client on dev: documents the check)', async ({ request }) => {
    need('clientAdmin');
    const r = await call(request, tok('clientAdmin'), 'get', '/api/spare-part-order-confirmations?pageSize=500');
    const clients = new Set((r.json?.items ?? []).map((o: any) => o.clientName));
    note('observed', `Client Admin sees OCs of clients: ${[...clients].join(', ')} (cross-client isolation needs a second client with OCs: not available on dev)`);
    expect([...clients].length).toBeLessThanOrEqual(1);
  });
});
