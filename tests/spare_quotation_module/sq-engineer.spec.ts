/**
 * Spare Part Quotes — TPS ENGINEER role (ENGINEER_EMAIL / ENGINEER_PASSWORD from .env), project 2609-01 only.
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md section 15 (SQ-ENG-*).
 *
 * What the Engineer can do (observed 2026-10-27): Spare Quotes ▸ Quotations / History; New Quote on any project in the picker;
 * build his own TPS drafts (add parts, override, Freight/Manual charge, Clear, Delete, Customize/Restore, Generate);
 * customer drafts are read-only; issued quotes show Export PDF / Create Corrective Revision / Withdraw; no Pricing Rules.
 *
 * Safety: every draft is created by this file and deleted by its creator's own token in afterAll. PQ0002 and every other existing
 * quote is only read. No write on the shared pricing rules (the PUT probe uses a NON-EXISTENT rule id). Issuing (last group) only with SQ_ALLOW_ISSUE=1.
 * Known defects are marked test.fail(true, 'F-SQ-xx …') — the same server code answers for every role, so an unexpected PASS means the dev fixed it.
 */
import { test, expect, Page, request as pwRequest } from '@playwright/test';
import { API, BASES, LEAK_PATTERN, QuoteApi, SQ_PROJECT, auditMarker, auditSince, charge, loginAndCaptureToken, openQuoteFromList, openRoleSession, openSpareQuotes, REV, rid } from './helpers';

const PID = { P12: 86, P21: 97 } as const;
type Made = Array<{ id: number; revisionId: number; number: string }>;
const engMade: Made = [], saMade: Made = [], cliMade: Made = [];
let page: Page;
let engTok = '', saTok = '', cliTok = '';
let closeEng: () => Promise<void>;
let engSide = '';
let engName = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(400_000);
  const e = await openRoleSession(browser, 'engineer');
  page = e.page; engTok = e.token; closeEng = () => e.context.close();
  engSide = await page.locator('aside, nav').first().innerText();
  const sa = await openRoleSession(browser, 'superAdmin'); saTok = sa.token; await sa.context.close();
  const cl = await openRoleSession(browser, 'clientAdmin'); cliTok = cl.token; await cl.context.close();
});

test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  await new QuoteApi(ctx, engTok, engMade).cleanup();
  await new QuoteApi(ctx, saTok, saMade).cleanup();
  await new QuoteApi(ctx, cliTok, cliMade).cleanup();
  const left = [...engMade, ...saMade, ...cliMade].map(q => q.number);
  if (left.length) console.log('LEFTOVER_DRAFTS', JSON.stringify(left));
  await ctx.dispose();
  await closeEng();
});

const E = (r: any) => new QuoteApi(r, engTok, engMade);
const S = (r: any) => new QuoteApi(r, saTok, saMade);
const C = (r: any) => new QuoteApi(r, cliTok, cliMade);
const dialog = () => page.locator('.fixed').last();
const main = () => page.locator('main').first();
const body = async () => (await main().innerText()).replace(/\n+/g, ' | ');
const buttons = async () => (await main().locator('button').allInnerTexts()).map(s => s.trim()).filter(Boolean);
const raw = async (request: any, tok: string | null, method: 'get' | 'post' | 'put' | 'delete' | 'patch', path: string, opts: { data?: any; headers?: Record<string, string>; text?: string } = {}) => {
  const headers: Record<string, string> = { ...(tok ? { authorization: tok } : {}), ...(opts.headers ?? {}) };
  const r = await request[method](`${API}${path}`, { headers, ...(opts.text !== undefined ? { data: opts.text } : opts.data !== undefined ? { data: opts.data } : {}) });
  const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: r.status() as number, text, json };
};
const addLine = (request: any, tok: string, quoteId: number, pidId: number, part: number, qty: any, confirm = false) =>
  raw(request, tok, 'post', `/api/spare-part-quotes/${rid(quoteId)}/lines?confirmIncrease=${confirm}`, { data: { pidId, masterSparePartId: part, qty } });
const editQty = (request: any, tok: string, lineId: number, revisionId: number, qty: any) => raw(request, tok, 'put', `/api/spare-part-quotes/lines/${lineId}/qty?revisionId=${revisionId}`, { data: { qty } });
const removeLine = (request: any, tok: string, lineId: number, revisionId: number) => raw(request, tok, 'delete', `/api/spare-part-quotes/lines/${lineId}?revisionId=${revisionId}`);
const note = (d: string) => test.info().annotations.push({ type: 'observed', description: d });

// ────────────────────────────────────────────── menus, list, dialog
test.describe('SQ-ENG access, menus, list (Engineer UI)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ENG-01 sidebar: Spare Quotes ▸ Quotations / Pending review / Follow-up / Orders / Insights; no Pricing Rules, no customer "Spare Parts" group', async () => {
    expect(engSide).toContain('Spare Quotes');
    expect(engSide).not.toContain('Pricing Rules');
    expect(engSide).not.toMatch(/Get Quote|My Quotes|My Orders/);
    note(`Engineer also sees: ${['Audit Log', 'Plant Owners', 'Externals', 'Projects'].filter(x => engSide.includes(x)).join(', ')}`);
    await openSpareQuotes(page, 'Quotations');
    const side = await page.locator('aside, nav').first().innerText();
    // UI drift 23 Nov 2026: sidebar is Quotations / Pending review / Follow-up / Orders / Insights (History is gone, renamed Orders)
    // The Engineer sees four of them: Insights is NOT in his menu (Super Admin has it)
    for (const m of ['Quotations', 'Pending review', 'Follow-up', 'Orders']) expect(side, m).toContain(m);
    expect(side).not.toContain('Insights');
    expect(side).not.toContain('History');
  });

  test('SQ-ENG-02 Quotations page: title, count equals the API count, columns, New Quote button, nothing else', async ({ request }) => {
    await openSpareQuotes(page, 'Quotations');
    await expect(main().getByText('Loading…')).toHaveCount(0, { timeout: 30_000 });   // the list is slow: "0 quotes | Loading…" first
    const t = await body();
    expect(t).toContain('Spare Part Quotations');
    const api = (await E(request).list('?pageSize=100')).body;
    expect(t).toContain(`${api.items.length} quotes`);
    for (const h of ['QUOTE NUMBER', 'PROJECT', 'QUOTATION BASIS', 'STATUS', 'VALID UNTIL', 'VALUE', 'CREATED']) expect(t).toContain(h);   // VALID UNTIL added (UI drift 23 Nov 2026)
    // "Renew Quotation" buttons on issued rows are new; the page-level action is still only New Quote, and no editing buttons
    const b = await buttons();
    expect(b).toContain('New Quote');
    expect(b.filter(x => x !== 'New Quote' && x !== 'Renew Quotation' && !/^CONVERTED/.test(x))).toEqual([]);   // CONVERTED · OC-nnnn = link to the order confirmation of an ordered quote (new)
    const projects = [...new Set(api.items.map((i: any) => i.projectNumber))];
    note(`Engineer's list holds ${api.items.length} quotes on projects ${projects.join(', ')} (incl. customer drafts) — scope question Q-SQ-51`);
  });

  test('SQ-ENG-03 Orders page (was History): "Order Confirmations", count equals the rows, read-only for the Engineer (no buttons)', async () => {
    // UI drift 23 Nov 2026: History ("Orders / History", Issued quotes only) is now "Order Confirmations" (draft + issued order confirmations)
    await openSpareQuotes(page, 'History');
    await expect(main().getByText('Loading…')).toHaveCount(0, { timeout: 30_000 });
    const t = await body();
    expect(t).toMatch(/^Order Confirmations/);
    const shown = parseInt(/(\d+) order confirmations?/.exec(t)![1], 10);
    expect(await main().locator('tbody tr').count()).toBe(shown);
    expect(await buttons()).toEqual([]);
    const rows = await main().locator('tbody tr').allInnerTexts();
    for (const r of rows) expect(r).toMatch(/DRAFT|ISSUED/);
  });

  test('SQ-ENG-04 New Quote dialog: title, labels, nine bases in order, Start disabled until a project is picked, Cancel creates nothing', async ({ request }) => {
    const before = (await E(request).list('?pageSize=100')).body.items.length;
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    const d = dialog();
    await expect(d.getByText('New Spare Part Quote')).toBeVisible();
    await expect(d.getByRole('button', { name: 'Start Quote' })).toBeDisabled();
    // UI drift 23 Nov 2026: six bases (BASES in helpers.ts); the dialog has a second select "Tag numbers" and a Quotation scope radio
    const labels = await d.locator('select').first().locator('option').allInnerTexts();
    expect(labels).toEqual(BASES.map(b => b.label));
    expect(await d.locator('select').nth(1).locator('option').allInnerTexts()).toEqual(['TPS Tags', 'Client Tags', 'Both (Client + TPS)']);
    await d.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('h2', { hasText: 'New Spare Part Quote' })).toHaveCount(0);
    expect((await E(request).list('?pageSize=100')).body.items.length).toBe(before);
  });

  test('SQ-ENG-05 project picker: observation — which projects does an Engineer get offered? (scope rule Q-SQ-51)', async () => {
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    const input = page.locator('input[placeholder="Search projects..."]');
    // 23 Nov 2026: the suggestion list shows only the first ~25 matches (2603-01 ... 2607-05 for "26"), project 2609-01 is beyond the cut, so search by its number
    const offered = async () => (((await page.locator('body').innerText()).match(/\d{4}-\d{2,3} — .+?(?=\d{4}-\d{2,3} — |$)/gs) ?? []).map(o => o.trim()));
    await input.fill('26');
    await expect.poll(async () => (await offered()).length, { timeout: 20_000, message: 'project suggestions for "26" (the dev search is slow)' }).toBeGreaterThan(0);
    note(`picker offers ${(await offered()).length} projects for "26" (capped list), first: ${(await offered()).slice(0, 3).join(' / ')}`);
    await input.fill(SQ_PROJECT.number);
    await expect.poll(async () => (await offered()).some(o => o.startsWith(SQ_PROJECT.number)), { timeout: 20_000 }).toBe(true);
    await input.fill('');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('SQ-ENG-06 start a Custom Selection quote from the UI: lands in the builder, createdByRole TPS, status Draft, one COO line', { tag: '@smoke' }, async ({ request }) => {
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    await page.locator('input[placeholder="Search projects..."]').fill(SQ_PROJECT.number);
    await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`, { exact: false }).last().click();
    await dialog().locator('select').first().selectOption({ label: 'Custom Selection' });
    await dialog().getByRole('button', { name: 'Start Quote' }).click();
    await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 });
    await page.waitForTimeout(1500);
    const id = parseInt(/quote\/(\d+)/.exec(page.url())![1], 10);
    const q = (await E(request).get(id)).body;
    engMade.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber });
    REV.set(q.sparePartQuoteId, q.sparePartQuoteRevisionId);        // F-SQ-21: a draft adopted from the UI needs the id map
    engName = q.createdByName;
    expect(q).toMatchObject({ createdByRole: 'TPS', status: 'Draft', quotationBasis: 'CustomSelection', projectId: SQ_PROJECT.id, revNo: 'R00' });
    expect(q.chargeLines.map((c: any) => c.chargeType)).toEqual(['CooSignedByAuthorities']);
    expect(await body()).toContain(`${SQ_PROJECT.number}-${q.quoteNumber}`);
  });
});

// ────────────────────────────────────────────── builder, own TPS draft
test.describe('SQ-ENG builder on the Engineer\'s own draft (UI)', { tag: ['@regression', '@spare_quotation'] }, () => {
  let q: any;
  test.beforeAll(async () => {
    const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
    q = (await new QuoteApi(ctx, engTok, engMade).create('CustomSelection')).body;
    await ctx.dispose();
  });

  test('SQ-ENG-10 controls an Engineer has on his own draft (and does not have)', async () => {
    await openQuoteFromList(page, q.quoteNumber);
    for (const n of ['Clear Quote', 'Delete Draft', 'Add Selected (0)', 'Add All Filtered Parts', 'Reset Filters', 'Save Draft', 'Generate Quotation', 'Override', 'Add Charge (Freight / Manual)'])
      await expect(page.getByRole('button', { name: n }).first(), n).toBeVisible();
    for (const n of [/Export PDF/i, /Customi[sz]e This Selection/, /Restore Recommended/, /Withdraw/i, /Corrective Revision/])
      await expect(page.getByRole('button', { name: n })).toHaveCount(0);
    expect(await body()).not.toContain('Customer Draft — Read-Only');
  });

  test('SQ-ENG-11 add a part through the UI (P&ID filter → tick → Add Selected): line appears, discount 0 % for a TPS quote, totals match the API', { tag: '@smoke' }, async ({ request }) => {
    await openQuoteFromList(page, q.quoteNumber);
    const pid = page.getByPlaceholder('All Project Spare Parts');         // UI drift 23 Nov 2026: was 'All P&IDs'
    await pid.click(); await pid.fill(''); await pid.fill('P21'); await page.waitForTimeout(600);
    await page.locator('.absolute').getByText('2609-01-P21', { exact: false }).first().click(); await page.waitForTimeout(1500);
    await main().locator('input[type="checkbox"]').nth(0).check();
    await expect(page.getByRole('button', { name: 'Add Selected (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Add Selected (1)' }).click(); await page.waitForTimeout(2000);
    const cur = (await E(request).get(q.sparePartQuoteId)).body;
    const lines = cur.pidGroups.flatMap((g: any) => g.lines);
    expect(lines).toHaveLength(1);
    expect(lines[0].discountPercent).toBe(0);                           // DIY 10 % is for customer-built quotes only
    expect(lines[0].qty).toBeGreaterThanOrEqual(1);
    const t = await body();
    expect(t).toContain('P&ID 2609-01-P21');
    expect(t).toContain(lines[0].tpsId);
    expect(cur.sparePartsTotalAfterDiscount).toBe(cur.sparePartsSubtotal);
    expect(cur.finalQuotationValue).toBeCloseTo(cur.sparePartsTotalAfterDiscount + cur.otherChargesTotal, 2);
    // below EUR 1,000 → Minimum Order Fee EUR 300 appears
    if (cur.sparePartsTotalAfterDiscount < 1000) expect(charge(cur, 'MinimumOrderFee')?.unitCharge).toBe(300);
  });

  test('SQ-ENG-12 Override through the UI: reason mandatory, OVERRIDDEN badge, totals follow; audit row is attributed to the Engineer with old → new value', async ({ request }) => {
    const fresh = (await E(request).create('CustomSelection')).body;
    const mark = await auditMarker(request, engTok);
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByRole('button', { name: 'Override', exact: true }).first().click();
    const d = dialog();
    const submit = d.getByRole('button', { name: 'Override Charge' });
    await expect(submit).toBeDisabled();
    await d.locator('textarea').fill('   ');
    await expect(submit).toBeDisabled();                                // whitespace-only reason is not a reason
    await d.locator('textarea').fill('Engineer audit check');
    await d.locator('input[type=number]').fill('260');
    await submit.click(); await page.waitForTimeout(2000);
    expect(await body()).toMatch(/COO Signed by Authorities\s*OVERRIDDEN/i);
    expect(await body()).toMatch(/Final Quotation Value \| EUR 260\.00/);
    const rows = (await auditSince(request, engTok, mark, 'Spare Part Quotes')).filter(r => r.contextData?.includes(fresh.quoteNumber));
    note(`audit rows: ${JSON.stringify(rows.map(r => `${r.actionType} | ${r.userName} | ${r.auditData}`))}`);
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0].actionType).toBe('Override Charge Line');
    expect(rows[0].userName).toBe(engName || fresh.createdByName);
    expect(rows[0].auditData ?? '').toMatch(/250\.00\s*->\s*260\.00/);        // old → new value
    expect(rows[0].auditData ?? '').toContain('Engineer audit check');
  });

  test('SQ-ENG-13 Add Charge through the UI: Freight appears, final value follows; Manual Charge option exists', async ({ request }) => {
    const fresh = (await E(request).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Add Charge (Freight / Manual)').click();
    expect(await main().locator('select').last().locator('option').allInnerTexts()).toEqual(['Freight', 'Manual Charge']);
    await page.getByPlaceholder('Amount (EUR)').fill('120.50');
    await page.getByRole('button', { name: 'Add', exact: true }).click(); await page.waitForTimeout(2000);
    expect(await body()).toContain('Freight | EUR 120.50');
    expect(await body()).toContain('Final Quotation Value | EUR 370.50');
  });

  test('SQ-ENG-14 Clear Quote and Delete Draft dialogs: texts, Cancel keeps, confirm acts (own draft)', async ({ request }) => {
    const fresh = (await E(request).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Clear Quote', { exact: true }).click();
    expect(await dialog().innerText()).toContain('This removes all spare part lines but keeps the draft itself.');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByText('Delete Draft').first().click();
    expect(await dialog().innerText()).toContain('This cancels the draft entirely. This cannot be undone from here.');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    expect(page.url()).toContain(`/spare-parts/quote/${fresh.sparePartQuoteRevisionId}`);
    await page.getByText('Delete Draft').first().click();
    await dialog().getByRole('button', { name: 'Delete Draft' }).click();
    await page.waitForURL(/spare-parts\/quotations$/, { timeout: 15_000 });
    await expect(page.locator('main tbody tr', { hasText: fresh.quoteNumber })).toHaveCount(0);
  });

  test('SQ-ENG-15 Standard basis: locked until Customize (confirmation text), then Custom; Restore returns to Standard', async ({ request }) => {
    const api = E(request);
    const fresh = (await api.create('TwoYearOperating')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    expect(await body()).toContain('Recommended parts and quantities are locked. Click "Customize This Selection" above to edit.');
    for (const n of ['Restore Recommended Selection', 'Clear Quote', 'Add Selected (0)']) await expect(page.getByRole('button', { name: n })).toHaveCount(0);
    await page.getByRole('button', { name: /Customize This Selection/ }).click();
    expect((await dialog().innerText()).replace(/\n+/g, ' ')).toContain('Customising the recommended parts or quantities will change this quotation to "Custom Spare Parts Selection — Based on Two-Year Operating Spares." Continue?');
    await dialog().getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(2000);
    expect((await api.get(fresh.sparePartQuoteId)).body.isCustomised).toBe(true);
    await expect(page.getByRole('button', { name: 'Restore Recommended Selection' })).toBeVisible();
    await page.getByRole('button', { name: 'Restore Recommended Selection' }).click(); await page.waitForTimeout(2500);
    await expect.poll(async () => (await api.get(fresh.sparePartQuoteId)).body.isCustomised, { timeout: 60_000, message: "Restore is slow on the dev API" }).toBe(false);
  });

  test('SQ-ENG-16 script text in a charge description is rendered as text, never executed', async ({ request }) => {
    const api = E(request);
    const fresh = (await api.create('CustomSelection')).body;
    await api.addCharge(fresh.sparePartQuoteId, { chargeType: 'ManualCharge', description: '<img src=x onerror=window.__sqxss=1>', unitCharge: 1 });
    await openQuoteFromList(page, fresh.quoteNumber); await page.waitForTimeout(800);
    expect(await page.evaluate(() => (window as any).__sqxss)).toBeUndefined();
    expect(await body()).toContain('<img src=x onerror=window.__sqxss=1>');
  });

  test('SQ-ENG-17 Standard "Two-Year Operating" (project-wide consolidated): loads the recommended parts, each once, 0 % discount for a TPS quote', async ({ request }) => {
    // UI drift 23 Nov 2026: "All Project Spare Parts" no longer exists (API 400); the first standard basis is Two-Year Operating, consolidated project-wide
    const r = await E(request).create('TwoYearOperating');
    expect(r.status).toBe(200);
    const lines = r.body.pidGroups.flatMap((g: any) => g.lines);
    expect(lines.length).toBeGreaterThanOrEqual(5);
    expect(new Set(lines.map((l: any) => l.tpsId)).size).toBe(lines.length);
    expect(lines.every((l: any) => l.discountPercent === 0)).toBe(true);
    expect(r.body.discountAmount).toBe(0);
    expect((await E(request).create('AllProjectSpareParts')).status).toBe(400);
  });
});

// ────────────────────────────────────────────── customer drafts: read-only
test.describe('SQ-ENG customer draft is read-only for the Engineer', { tag: ['@regression', '@spare_quotation'] }, () => {
  let cd: any, lineId = 0;
  test.beforeAll(async () => {
    const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
    const c = new QuoteApi(ctx, cliTok, cliMade);
    cd = (await c.create('CustomSelection')).body;
    await addLine(ctx, cliTok, cd.sparePartQuoteId, PID.P21, 1035, 2);
    lineId = (await c.get(cd.sparePartQuoteId)).body.pidGroups[0].lines[0].sparePartQuoteLineId;
    await ctx.dispose();
  });

  test('SQ-ENG-20 UI: banner "Customer Draft — Read-Only", no action buttons, no inputs, lines visible', async () => {
    await openSpareQuotes(page, 'History'); await openQuoteFromList(page, cd.quoteNumber);
    const t = await body();
    expect(t).toContain('Customer Draft — Read-Only');
    // 23 Nov 2026: one control remains on a read-only customer draft: the Remarks box + "Save Remarks" (PUT /{id}/remarks answers 200 for the Engineer and stores the text,
    // although the banner says Read-Only and every other write is 403). Recorded as observation F-SQ-28 / Q-SQ-53, not asserted as correct.
    const b = await buttons();
    expect(b.filter(x => x !== 'Save Remarks')).toEqual([]);
    note(`controls on the read-only customer draft: buttons=${JSON.stringify(b)} textareas=${await main().locator('textarea').count()}`);
    expect(await main().locator('input, select').count()).toBe(0);
    expect(t).toContain('S01035');
  });

  test('SQ-ENG-21 API: GET is allowed, every write on a customer draft is 403 (override, charge, clear, customise, restore, add line, qty, remove line, delete)', async ({ request }) => {
    const e = E(request);
    expect((await e.get(cd.sparePartQuoteId)).status).toBe(200);
    const before = (await C(request).get(cd.sparePartQuoteId)).body;           // 23 Nov 2026: adding a line makes the server add the Minimum Order Fee, so compare with the state before the writes
    const coo = charge(cd, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const res = {
      override: (await e.override(cd.sparePartQuoteId, coo, { unitCharge: 1, reason: 'eng' })).status,
      charge: (await e.addCharge(cd.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 1 })).status,
      clear: (await e.clear(cd.sparePartQuoteId)).status,
      customize: (await e.customize(cd.sparePartQuoteId, cd.sparePartQuoteRevisionId)).status,
      restore: (await e.restore(cd.sparePartQuoteId, cd.sparePartQuoteRevisionId)).status,
      addLine: (await addLine(request, engTok, cd.sparePartQuoteId, PID.P21, 1036, 1)).status,
      qty: (await editQty(request, engTok, lineId, cd.sparePartQuoteRevisionId, 9)).status,
      removeLine: (await removeLine(request, engTok, lineId, cd.sparePartQuoteRevisionId)).status,
      del: (await e.del(cd.sparePartQuoteId, cd.sparePartQuoteRevisionId)).status,
    };
    note(JSON.stringify(res));
    for (const [k, v] of Object.entries(res)) expect(v, `${k} → ${v}`).toBe(403);
    const after = (await C(request).get(cd.sparePartQuoteId)).body;           // nothing changed
    expect(after.chargeLines).toEqual(before.chargeLines); expect(charge(after, 'CooSignedByAuthorities').unitCharge).toBe(250);
    expect(after.pidGroups[0].lines[0].qty).toBe(2); expect(after.pidGroups[0].lines).toHaveLength(1);
  });

  test('SQ-ENG-22 an Engineer-visible customer draft is not editable through the ID-confusion route either (quote id vs revision id)', async ({ request }) => {
    const e = E(request);
    // the path id of GET/charges is the REVISION id; try the quote id too — both must stay 403 for writes
    const coo = charge(cd, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    for (const id of new Set([cd.sparePartQuoteId, cd.sparePartQuoteRevisionId])) {
      if (id !== cd.sparePartQuoteRevisionId) {
        // the QUOTE id of this draft is, as a path id, the REVISION id of some other quote (F-SQ-21). Writing through that URL with this draft's charge-line id is the
        // cross-quote case F-SQ-06 (no ownership check), asserted in sq-quote-api; which quote it hits depends on the data, so it is not asserted here.
        const owner = await raw(request, engTok, 'get', `/api/spare-part-quotes/${id}`);
        if (owner.json?.sparePartQuoteId !== cd.sparePartQuoteId) { note(`path id ${id} belongs to another quote (${owner.json?.quoteNumber ?? owner.status}) - cross-quote case, see F-SQ-06`); continue; }
      }
      const r = await raw(request, engTok, 'put', `/api/spare-part-quotes/${id}/charges/${coo}/override`, { data: { unitCharge: 1, reason: 'id mix' } });
      note(`override via path id ${id} -> ${r.status}`);
      expect(r.status, `id ${id}`).toBe(403);
    }
    void e;
  });
});

// ────────────────────────────────────────────── API positive
test.describe('SQ-ENG API positive (Engineer token)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ENG-30 list/get/eligible-parts answer 200 with the documented shape; create returns 200 Draft R00 TPS', async ({ request }) => {
    const e = E(request);
    const l = await e.list('?pageSize=100');
    expect(l.status).toBe(200);
    expect(Object.keys(l.body.items[0])).toEqual(expect.arrayContaining(['sparePartQuoteId', 'quoteNumber', 'projectId', 'status', 'createdByRole', 'finalQuotationValue']));
    const q = (await e.create('CustomSelection')).body;
    expect(q).toMatchObject({ status: 'Draft', revNo: 'R00', createdByRole: 'TPS', isCustomised: false, discountAmount: 0 });
    expect(q.createdByEmail?.toLowerCase()).toBe((process.env.ENGINEER_EMAIL ?? '').toLowerCase());
    expect((await e.get(q.sparePartQuoteId)).status).toBe(200);
    const el = await e.eligible();
    expect(el.status).toBe(200); expect(el.body.length).toBeGreaterThanOrEqual(13);   // 23 Nov 2026: 70 rows (more seed data on 2609-01); was exactly 13
  });

  test('SQ-ENG-31 totals arithmetic for an Engineer quote: 3×100 + 2×250.50 + 1×1,500 = 2,301.00; no discount, no minimum fee; + COO 250 = 2,551.00', async ({ request }) => {
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    for (const [p, part, qty] of [[PID.P21, 1035, 3], [PID.P21, 1036, 2], [PID.P21, 1037, 1]] as const) expect((await addLine(request, engTok, q.sparePartQuoteId, p, part, qty)).status).toBe(200);
    const g = (await e.get(q.sparePartQuoteId)).body;
    expect(g).toMatchObject({ sparePartsSubtotal: 2301, discountAmount: 0, sparePartsTotalAfterDiscount: 2301, otherChargesTotal: 250, finalQuotationValue: 2551 });
    expect(charge(g, 'MinimumOrderFee')).toBeUndefined();
  });

  test('SQ-ENG-32 Engineer-created quote has no DIY discount even after Customize; a Freight charge is added at the end', async ({ request }) => {
    const e = E(request); const q = (await e.create('TwoYearOperating')).body;
    expect((await e.customize(q.sparePartQuoteId, q.sparePartQuoteRevisionId)).status).toBe(204);
    const f = await e.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'Freight', unitCharge: 75 });
    expect(f.status).toBe(200);
    expect(f.body.discountAmount).toBe(0);
    const types = f.body.chargeLines.map((c: any) => c.chargeType);
    expect(types[types.length - 1]).toBe('Freight');
  });

  test('SQ-ENG-33 override → value and OVERRIDDEN flag; a second override replaces, never stacks', async ({ request }) => {
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    const coo = charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const a = await e.override(q.sparePartQuoteId, coo, { unitCharge: 100, reason: 'first' });
    expect(a.status).toBe(200); expect(charge(a.body, 'CooSignedByAuthorities')).toMatchObject({ unitCharge: 100, isOverridden: true });
    const b = await e.override(q.sparePartQuoteId, coo, { unitCharge: 0, reason: 'waive' });
    expect(b.status).toBe(200); expect(b.body.finalQuotationValue).toBe(0);
  });

  test('SQ-ENG-34 the Engineer can see the Audit Log API and the Spare Part Quotes entries (pricing-rule changes are visible to him)', async ({ request }) => {
    const today = new Date().toISOString().slice(0, 10);
    const r = await raw(request, engTok, 'get', `/api/auditlog?fromDate=${today}&toDate=${today}&lastId=0&pageSize=50`);
    expect(r.status).toBe(200);
    note('Engineer has Audit Log access (menu + API) — confirm this is intended (Q-SQ-52)');
  });

  test('SQ-ENG-35 cost price: observation — a TPS user should "view cost price" (client doc), the Engineer response carries no cost/margin field', async ({ request }) => {
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 1035, 1);
    const g = (await e.get(q.sparePartQuoteId)).body;
    const keys = Object.keys(g.pidGroups[0].lines[0]).join(',');
    note(`line fields: ${keys}`);
    expect(keys).not.toMatch(/cost|margin|supplierPrice/i);        // nothing sensitive leaks; whether TPS should see cost is Q-SQ-52
  });
});

// ────────────────────────────────────────────── API negative
test.describe('SQ-ENG API negative (Engineer token, own drafts)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ENG-40 invalid quotationBasis values are refused with 4xx', async ({ request }) => {
    // F-SQ-01 FIXED (seen 23 Nov 2026): an unknown quotationBasis is now refused with 400
    const codes: Record<string, number> = {};
    for (const b of ['Foo', 'Custom Selection', '', ' ', "'; DROP TABLE SparePartQuotes;--", '<script>alert(1)</script>', 'AllProjectSpareParts', 'Critical']) codes[JSON.stringify(b)] = (await E(request).create(b)).status;
    note(JSON.stringify(codes));
    for (const [k, v] of Object.entries(codes)) expect(v, k).toBeGreaterThanOrEqual(400);
    // observation (same as P239-08b): the enum is parsed case-insensitively, a lower-case "customselection" is accepted (200) and creates a normal draft
    note(`"customselection" (lower case) -> ${(await E(request).create('customselection')).status}`);
  });

  test('SQ-ENG-41 invalid projectId (missing, 0, -1, non-existent, string, null) answers 4xx — never 500', async ({ request }) => {
    // F-SQ-02 FIXED (seen 23 Nov 2026): missing / 0 / negative / unknown projectId now answers 4xx
    const e = E(request); const out: Record<string, number> = {};
    for (const [k, data] of Object.entries({ missing: { quotationBasis: 'CustomSelection' }, zero: { projectId: 0, quotationBasis: 'CustomSelection' }, neg: { projectId: -1, quotationBasis: 'CustomSelection' }, huge: { projectId: 999999999, quotationBasis: 'CustomSelection' }, str: { projectId: 'abc', quotationBasis: 'CustomSelection' }, nul: { projectId: null, quotationBasis: 'CustomSelection' } }))
      out[k] = (await e.createRaw(data)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('SQ-ENG-42 override validation: negative / missing / non-numeric amount, empty reason, 20 000-char reason are refused', async ({ request }) => {
    test.fail(true, 'F-SQ-04 negative, missing and huge amounts and a 20 000-char reason are accepted by the server');
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    const coo = charge(q, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const out: Record<string, number> = {};
    for (const [k, d] of Object.entries<any>({ neg: { unitCharge: -5, reason: 'x' }, missing: { reason: 'x' }, str: { unitCharge: 'abc', reason: 'x' }, noReason: { unitCharge: 5 }, emptyReason: { unitCharge: 5, reason: '' }, longReason: { unitCharge: 5, reason: 'x'.repeat(20000) }, huge: { unitCharge: 1e15, reason: 'x' } }))
      out[k] = (await e.override(q.sparePartQuoteId, coo, d)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('SQ-ENG-43 manual charge validation: negative / missing amount, unknown type, reserved type (COO/Invoice/Minimum), Hours are refused', async ({ request }) => {
    test.fail(true, 'F-SQ-07 negative / missing / huge amounts accepted; unknown or reserved type → HTTP 500');
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    const out: Record<string, number> = {};
    for (const [k, d] of Object.entries<any>({ neg: { chargeType: 'Freight', description: 'F', unitCharge: -1 }, missing: { chargeType: 'Freight', description: 'F' }, unknown: { chargeType: 'Nope', description: 'F', unitCharge: 1 }, coo: { chargeType: 'CooSignedByAuthorities', description: 'F', unitCharge: 1 }, hours: { chargeType: 'Hours', description: 'F', unitCharge: 1 }, huge: { chargeType: 'Freight', description: 'F', unitCharge: 1e15 } }))
      out[k] = (await e.addCharge(q.sparePartQuoteId, d)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('SQ-ENG-44 add line: a part not linked to the P&ID (S01037 → P12) and unknown ids are refused cleanly (4xx)', async ({ request }) => {
    // F-SQ-15 FIXED (seen 23 Nov 2026): unrelated / unknown P&ID or part now answers 4xx
    const q = (await E(request).create('CustomSelection')).body;
    const out = {
      unrelated: (await addLine(request, engTok, q.sparePartQuoteId, PID.P12, 1037, 1)).status,
      unknownPid: (await addLine(request, engTok, q.sparePartQuoteId, 999999, 1035, 1)).status,
      unknownPart: (await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 999999, 1)).status,
    };
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect(v, k).toBeGreaterThanOrEqual(400); expect(v, k).toBeLessThan(500); }
  });

  test('SQ-ENG-45 add line quantity 1.5 / "abc" / null → 400', async ({ request }) => {
    const q = (await E(request).create('CustomSelection')).body;
    for (const qty of [1.5, 'abc', null]) expect((await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 1035, qty)).status, String(qty)).toBe(400);
  });

  test('SQ-ENG-46 add line quantity 0 / -1 / 1 000 000 000 is refused', async ({ request }) => {
    // F-SQ-16 FIXED (seen 23 Nov 2026): quantity 0 / negative / huge are now refused
    const q = (await E(request).create('CustomSelection')).body; const out: Record<string, number> = {};
    for (const qty of [0, -1, 1_000_000_000]) out[String(qty)] = (await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 1036, qty)).status;
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) expect(v, k).toBeGreaterThanOrEqual(400);
  });

  test('SQ-ENG-47 unknown quote ids: GET / override / charge / clear / lines → 404 (or 403), never 200 or 500', async ({ request }) => {
    const e = E(request); const bad = 987654321;
    const out = {
      get: (await e.get(bad)).status,
      override: (await raw(request, engTok, 'put', `/api/spare-part-quotes/${bad}/charges/1/override`, { data: { unitCharge: 1, reason: 'x' } })).status,
      charge: (await raw(request, engTok, 'post', `/api/spare-part-quotes/${bad}/charges/manual`, { data: { chargeType: 'Freight', description: 'F', unitCharge: 1 } })).status,
      clear: (await raw(request, engTok, 'post', `/api/spare-part-quotes/${bad}/clear`)).status,
      line: (await raw(request, engTok, 'post', `/api/spare-part-quotes/${bad}/lines`, { data: { pidId: PID.P21, masterSparePartId: 1035, qty: 1 } })).status,
      del: (await e.del(bad, bad)).status,
    };
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect([403, 404], `${k} → ${v}`).toContain(v); }
  });

  test('SQ-ENG-48 malformed JSON, wrong content type and an empty body are refused with 4xx and no stack trace / type names', async ({ request }) => {
    const a = await raw(request, engTok, 'post', '/api/spare-part-quotes', { text: '{"projectId":43,', headers: { 'content-type': 'application/json' } });
    const b = await raw(request, engTok, 'post', '/api/spare-part-quotes', { text: 'projectId=43', headers: { 'content-type': 'text/plain' } });
    const c = await raw(request, engTok, 'post', '/api/spare-part-quotes', { text: '', headers: { 'content-type': 'application/json' } });
    note(`malformed ${a.status}, text/plain ${b.status}, empty ${c.status}`);
    for (const r of [a, b, c]) { expect(r.status).toBeGreaterThanOrEqual(400); expect(r.status).toBeLessThan(500); expect(r.text).not.toMatch(LEAK_PATTERN); }
  });

  test('SQ-ENG-49 a deleted draft is gone: GET answers 404 and it can no longer be changed', async ({ request }) => {
    test.fail(true, 'F-SQ-08 Delete Draft only hides the draft: GET still 200, still editable');
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    expect((await e.del(q.sparePartQuoteId, q.sparePartQuoteRevisionId)).status).toBe(204);
    expect((await e.get(q.sparePartQuoteId)).status).toBe(404);
    expect((await e.addCharge(q.sparePartQuoteId, { chargeType: 'Freight', description: 'F', unitCharge: 1 })).status).toBeGreaterThanOrEqual(400);
  });
});

// ────────────────────────────────────────────── security
test.describe('SQ-ENG API security (Engineer token)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ENG-50 no token, empty token, garbage token and a tampered signature → 401 on every quote endpoint', async ({ request }) => {
    const real = engTok.replace(/^Bearer\s+/i, '');
    // 23 Nov 2026: the dev bearer token is an opaque string, no longer a 3-part JWT, so "tampered" = last 3 characters replaced; "alg none" = a JWT-shaped unsigned token
    const parts = real.split('.');
    const tampered = parts.length === 3 ? `Bearer ${parts[0]}.${parts[1]}.${parts[2].slice(0, -3)}AAA` : `Bearer ${real.slice(0, -3)}AAA`;
    const none = `Bearer ${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: '1', role: 'SuperAdmin' })).toString('base64url')}.`;
    const out: Record<string, number[]> = {};
    for (const [name, tok] of Object.entries({ none: null, empty: '', garbage: 'Bearer abc.def.ghi', tampered, algNone: none }) as Array<[string, string | null]>) {
      out[name] = [
        (await raw(request, tok, 'get', '/api/spare-part-quotes?pageSize=1')).status,
        (await raw(request, tok, 'get', '/api/spare-part-quotes/eligible-parts?projectId=43')).status,
        (await raw(request, tok, 'post', '/api/spare-part-quotes', { data: { projectId: 43, quotationBasis: 'CustomSelection' } })).status,
        (await raw(request, tok, 'get', '/api/spare-part-quotes/pricing-rules')).status,
      ];
    }
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) for (const s of v) expect(s, k).toBe(401);
  });

  test('SQ-ENG-51 pricing rules: Engineer gets 403 for GET and for PUT (PUT aimed at a NON-EXISTENT rule id — the live rules are never written)', async ({ request }) => {
    expect((await E(request).pricingRules()).status).toBe(403);
    const put = await raw(request, engTok, 'put', '/api/spare-part-quotes/pricing-rules/999999', { data: { unitCharge: 250, isActive: true } });
    expect(put.status).toBe(403);
    const sa = await raw(request, saTok, 'put', '/api/spare-part-quotes/pricing-rules/999999', { data: { unitCharge: 250, isActive: true } });
    note(`same PUT as Super Admin → ${sa.status} (so the Engineer's 403 comes from the role check, not from the missing id)`);
    expect(sa.status).not.toBe(403);
  });

  test('SQ-ENG-52 role spoofing: extra headers / query flags / body fields do not raise the Engineer\'s rights', async ({ request }) => {
    const h = { 'x-role': 'SuperAdmin', 'x-user-role': 'SuperAdmin', 'x-forwarded-user': 'admin', role: 'SuperAdmin' };
    expect((await raw(request, engTok, 'get', '/api/spare-part-quotes/pricing-rules', { headers: h })).status).toBe(403);
    expect((await raw(request, engTok, 'get', '/api/spare-part-quotes/pricing-rules?role=SuperAdmin&isAdmin=true')).status).toBe(403);
    expect((await raw(request, engTok, 'put', '/api/spare-part-quotes/pricing-rules/999999', { data: { unitCharge: 1, role: 'SuperAdmin' }, headers: h })).status).toBe(403);
  });

  test('SQ-ENG-53 mass assignment: createdByRole / status / discount / final value / issue date in the create body are ignored', async ({ request }) => {
    const r = await E(request).createRaw({ projectId: SQ_PROJECT.id, quotationBasis: 'CustomSelection', createdByRole: 'Client', createdByName: 'Somebody Else', status: 'Issued', discountPercent: 50, discountAmount: 99, finalQuotationValue: 1, issuedAt: '2020-01-01T00:00:00Z', revNo: 'R09' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ createdByRole: 'TPS', status: 'Draft', finalQuotationValue: 250, discountAmount: 0, issuedAt: null, revNo: 'R00' });
    expect(r.body.createdByName).not.toBe('Somebody Else');
  });

  test('SQ-ENG-54 injection strings in text fields and list filters are inert (no 500, no leak, no data change)', async ({ request }) => {
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    for (const s of ["' OR 1=1--", '"; DROP TABLE x;--', '<script>alert(1)</script>', '${7*7}', '{{7*7}}', '../../etc/passwd']) {
      const r = await e.addCharge(q.sparePartQuoteId, { chargeType: 'ManualCharge', description: s, unitCharge: 1 });
      expect(r.status, s).toBe(200);
      expect(r.text).not.toMatch(LEAK_PATTERN);
      expect(r.body.chargeLines.some((c: any) => c.description === s)).toBe(true);        // stored literally ("49" would mean template evaluation)
    }
    for (const f of ["?status=' OR 1=1--", '?status=Issued;DROP', '?pageSize=-1', '?pageSize=abc', '?pageSize=100000', '?lastId=abc', '?status=<script>']) {
      const r = await e.list(f);
      expect(r.status, f).toBeLessThan(500);
      expect(r.text).not.toMatch(LEAK_PATTERN);
    }
  });

  test('SQ-ENG-55 HTTP method tampering on quote endpoints answers 404/405 — never 500 and never a state change', async ({ request }) => {
    const q = (await E(request).create('CustomSelection')).body;
    const out = {
      patchRoot: (await raw(request, engTok, 'patch', `/api/spare-part-quotes/${rid(q.sparePartQuoteId)}`, { data: { status: 'Issued' } })).status,
      putRoot: (await raw(request, engTok, 'put', `/api/spare-part-quotes/${rid(q.sparePartQuoteId)}`, { data: { status: 'Issued', finalQuotationValue: 1 } })).status,
      postGet: (await raw(request, engTok, 'post', `/api/spare-part-quotes/${rid(q.sparePartQuoteId)}`, { data: {} })).status,
    };
    note(JSON.stringify(out));
    for (const [k, v] of Object.entries(out)) { expect([400, 404, 405], `${k} → ${v}`).toContain(v); }
    const cur = (await E(request).get(q.sparePartQuoteId)).body;
    expect(cur).toMatchObject({ status: 'Draft', finalQuotationValue: 250 });
  });

  test('SQ-ENG-56 observation: the Engineer can change and delete a draft created by the Super Admin (another TPS user) — is co-editing intended? (Q-SQ-20)', async ({ request }) => {
    const sd = (await S(request).create('CustomSelection')).body;
    const coo = charge(sd, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const out = {
      get: (await E(request).get(sd.sparePartQuoteId)).status,
      override: (await E(request).override(sd.sparePartQuoteId, coo, { unitCharge: 251, reason: 'cross-user probe' })).status,
      charge: (await E(request).addCharge(sd.sparePartQuoteId, { chargeType: 'Freight', description: 'F', unitCharge: 1 })).status,
      del: (await E(request).del(sd.sparePartQuoteId, sd.sparePartQuoteRevisionId)).status,
    };
    note(JSON.stringify(out));
    expect(out.get).toBe(200);
  });

  test('SQ-ENG-57 observation: the Engineer is offered every project and reads quotes of other customers/projects — scope = assignment? (Q-SQ-51)', async ({ request }) => {
    const items = (await E(request).list('?pageSize=100')).body.items;
    const other = items.filter((i: any) => i.projectId !== SQ_PROJECT.id);
    const proj = await raw(request, engTok, 'get', '/api/projects?pageSize=100');
    note(`projects visible: ${(proj.json?.items ?? []).length}; quotes on other projects visible: ${other.length} (${[...new Set(other.map((i: any) => i.projectNumber))].join(', ')})`);
    if (other.length) {
      const g = await E(request).get(other[0].sparePartQuoteId);
      note(`GET of ${other[0].quoteNumber} (${other[0].projectNumber}) → ${g.status}`);
    }
    expect(items.length).toBeGreaterThan(0);
  });

  test('SQ-ENG-58 error bodies never leak internals (stack traces, SQL, .NET type names) on any refused request', async ({ request }) => {
    test.fail(true, 'F-SQ-03 model-binding errors expose .NET type names / DTO field names');
    const bodies: string[] = [];
    bodies.push((await raw(request, engTok, 'post', '/api/spare-part-quotes', { data: { projectId: 'x', quotationBasis: 5 } })).text);
    bodies.push((await raw(request, engTok, 'post', '/api/spare-part-quotes', { data: [] })).text);
    bodies.push((await raw(request, engTok, 'get', '/api/spare-part-quotes/abc')).text);
    bodies.push((await raw(request, engTok, 'get', '/api/spare-part-quotes/pricing-rules')).text);
    for (const b of bodies) expect(b).not.toMatch(LEAK_PATTERN);
  });
});

// ────────────────────────────────────────────── pending / issued (read-only observations, no issue)
test.describe('SQ-ENG existing Pending / Issued quotes (read-only)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-ENG-60 an existing Issued quote opened by the Engineer shows Export PDF, Create Corrective Revision, Withdraw and no edit controls; PDF downloads', async ({ request }) => {
    const iss = (await E(request).list('?pageSize=100&status=Issued')).body.items;
    test.skip(!iss.length, 'no issued quote exists yet');
    await openSpareQuotes(page, 'History'); await openQuoteFromList(page, iss[0].quoteNumber);
    expect(await buttons()).toEqual(['Export PDF', 'Create Order Confirmation', 'Renew Quotation', 'Create Corrective Revision', 'Withdraw']);   // UI drift 23 Nov 2026: + Create Order Confirmation, Renew Quotation
    for (const n of ['Override', 'Add Charge (Freight / Manual)', 'Save Draft', 'Generate Quotation', 'Delete Draft', 'Clear Quote'])
      await expect(page.getByRole('button', { name: n })).toHaveCount(0);
    const pdf = await request.get(`${API}/api/spare-part-quotes/${rid(iss[0].sparePartQuoteId)}/pdf`, { headers: { authorization: engTok } });
    expect(pdf.status()).toBe(200);
    expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
  });

  test('SQ-ENG-61 observation: what can an Engineer do on a quote in "Pending TPS Review" (UI buttons)?', async ({ request }) => {
    const p = (await E(request).list('?pageSize=100')).body.items.filter((i: any) => i.status === 'PendingTpsReview');
    test.skip(!p.length, 'no pending quote exists');
    await openSpareQuotes(page, 'History'); await openQuoteFromList(page, p[0].quoteNumber);
    note(`${p[0].quoteNumber}: buttons = ${JSON.stringify(await buttons())}; text = ${(await body()).slice(0, 160)}`);
    expect(await body()).toContain('Pending');
  });
});

// ────────────────────────────────────────────── issue (guarded)
test.describe('SQ-ENG issue, PDF, revision, withdraw as Engineer (guarded: SQ_ALLOW_ISSUE=1; leaves undeletable quotes on 2609-01)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'Set SQ_ALLOW_ISSUE=1 — issuing sends the client email and the quote cannot be deleted afterwards');
  let issued: any;

  test('SQ-ENG-70 Engineer generates a priced quote → Issued, R00, no discount, expiry = issue date + 1 month', async ({ request }) => {
    const e = E(request); const q = (await e.create('CustomSelection')).body;
    await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 1035, 3); await addLine(request, engTok, q.sparePartQuoteId, PID.P21, 1036, 2);
    const r = await raw(request, engTok, 'post', `/api/spare-part-quotes/${rid(q.sparePartQuoteId)}/issue`);
    engMade.splice(engMade.findIndex(m => m.id === q.sparePartQuoteId), 1);          // issued quotes cannot be deleted
    expect(r.status).toBe(200);
    issued = r.json;
    expect(issued).toMatchObject({ status: 'Issued', revNo: 'R00', discountAmount: 0, sparePartsSubtotal: 801, finalQuotationValue: 1351, createdByRole: 'TPS' });
    const i = new Date(issued.issuedAt), x = new Date(issued.expiresAt); i.setUTCMonth(i.getUTCMonth() + 1);
    expect(x.toISOString().slice(0, 10)).toBe(i.toISOString().slice(0, 10));
  });

  test('SQ-ENG-71 Engineer opens it from History: Export PDF + Create Corrective Revision + Withdraw; PDF is a real PDF named after the quote', async ({ request }) => {
    test.skip(!issued, 'nothing issued');
    await openSpareQuotes(page, 'History'); await openQuoteFromList(page, issued.quoteNumber);
    expect(await buttons()).toEqual(['Export PDF', 'Create Order Confirmation', 'Renew Quotation', 'Create Corrective Revision', 'Withdraw']);
    const r = await request.get(`${API}/api/spare-part-quotes/${rid(issued.sparePartQuoteId)}/pdf`, { headers: { authorization: engTok } });
    expect(r.status()).toBe(200); expect(r.headers()['content-type']).toContain('application/pdf');
    expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF');
  });

  test('SQ-ENG-72 an Issued quote is immutable for the Engineer too (override, charge, clear, customise, add line, qty, remove line refused)', async ({ request }) => {
    test.fail(true, 'F-SQ-17 CRITICAL: every one of these succeeds on an Issued quote');
    test.skip(!issued, 'nothing issued');
    const e = E(request); const id = issued.sparePartQuoteId, rev = issued.sparePartQuoteRevisionId;
    const line = issued.pidGroups[0].lines[0].sparePartQuoteLineId, coo = charge(issued, 'CooSignedByAuthorities').sparePartQuoteChargeLineId;
    const codes = [
      (await e.override(id, coo, { unitCharge: 1, reason: 'immutability probe' })).status,
      (await e.addCharge(id, { chargeType: 'Freight', description: 'F', unitCharge: 5 })).status,
      (await e.clear(id)).status,
      (await e.customize(id, rev)).status,
      (await addLine(request, engTok, id, PID.P21, 1039, 1)).status,
      (await editQty(request, engTok, line, rev, 9)).status,
      (await removeLine(request, engTok, line, rev)).status,
    ];
    note(JSON.stringify(codes));
    for (const c of codes) expect(c).toBeGreaterThanOrEqual(400);
  });

  test('SQ-ENG-73 Create Corrective Revision as Engineer → R01 Draft of the same quote number', async ({ request }) => {
    test.skip(!issued, 'nothing issued');
    const r = await raw(request, engTok, 'post', `/api/spare-part-quotes/${rid(issued.sparePartQuoteId)}/revisions`);
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ revNo: 'R01', status: 'Draft', quoteNumber: issued.quoteNumber });
  });

  test('SQ-ENG-74 an Engineer cannot issue a CUSTOMER draft (403) and the draft stays Draft', async ({ request }) => {
    const cd = (await C(request).create('CustomSelection')).body;
    await addLine(request, cliTok, cd.sparePartQuoteId, PID.P21, 1035, 1);
    const r = await raw(request, engTok, 'post', `/api/spare-part-quotes/${rid(cd.sparePartQuoteId)}/issue`);
    note(`engineer issue on a customer draft → ${r.status}`);
    const after = (await C(request).get(cd.sparePartQuoteId)).body;
    if (after.status !== 'Draft') cliMade.splice(cliMade.findIndex(m => m.id === cd.sparePartQuoteId), 1);     // got issued → undeletable
    expect(r.status).toBe(403); expect(after.status).toBe('Draft');
  });

  test('SQ-ENG-75 Withdraw (UI) as Engineer: dialog asks for a reason; afterwards status Withdrawn and the reason is stored', async ({ request }) => {
    test.skip(!issued, 'nothing issued');
    const reqs: string[] = [];
    const h = (r: any) => { if (r.url().includes('/api/spare-part-quotes') && !['GET', 'OPTIONS'].includes(r.method())) reqs.push(`${r.method()} ${r.url().replace(/^https:\/\/[^/]+/, '')} ${(r.postData() ?? '').slice(0, 120)}`); };
    page.on('request', h);
    try {
      await openSpareQuotes(page, 'History'); await openQuoteFromList(page, issued.quoteNumber);
      await page.getByRole('button', { name: 'Withdraw' }).click(); await page.waitForTimeout(800);
      const d = dialog();
      note(`withdraw dialog: ${(await d.innerText()).replace(/\n+/g, ' | ').slice(0, 300)}`);
      const confirm = d.getByRole('button').last();
      const reason = d.locator('textarea, input[type=text]').first();
      if (await reason.count()) { if (await confirm.isEnabled()) note('confirm is enabled without a reason'); await reason.fill('QA engineer withdrawal'); }
      await confirm.click(); await page.waitForTimeout(2500);
    } finally { page.off('request', h); }
    note(`requests: ${JSON.stringify(reqs)}`);
    const cur = (await E(request).get(issued.sparePartQuoteId)).body;
    expect(cur.status).toBe('Withdrawn');
    expect(cur.withdrawnReason ?? '').toContain('QA engineer withdrawal');
  });
});
