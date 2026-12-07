/**
 * Client points 221-234 (Spare Part Quotation round, "General comments - LA Staging 19 Aug26 (7).pdf"). 235 (inline equipment editing) is out of scope by request; 236 lives in the
 * Controlled Drawings module (see point236 note in TASK_REGISTRY).
 *
 * Order requested by the user: functional UI first, then negative / edge cases, then API.
 * Creates its own drafts on 2609-01 and deletes them by exact id. ONE quotation is issued and ONE order confirmation is issued (needs SQ_ALLOW_ISSUE=1, which the user approved for 2609-01).
 * Issued quotes / OCs cannot be deleted - they stay as test data (PQ numbers are printed).
 *
 * Run: SQ_ALLOW_ISSUE=1 SHD=<tmp> npx playwright test tests/spare_quotation_module/point221-236-spare-quote-retest.spec.ts --project=chromium --workers=1
 * Prints "RESULT | <id> | PASS/FAIL/OBSERVE/BLOCKED | note" lines and a final VERDICT table.
 */
import { test, request as pwRequest, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import * as XLSX from 'xlsx';
import { API, QuoteApi, openRoleSession, openSpareQuotes, openQuoteFromList, hasCreds } from './helpers';
import { shot, flat } from '../support/scratch';

const OUT = process.env.SHD ?? '.';
const V: Array<[string, string, string]> = [];
const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE' | 'BLOCKED', note: string) => { V.push([id, verdict, note]); console.log(`RESULT | ${id} | ${verdict} | ${note.slice(0, 700)}`); };
const pdfText = (file: string) => execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 50_000_000 });
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toUpperCase();
const P21 = 97; // 2609-01-P21 pid id

test.describe.configure({ mode: 'serial' });
test.setTimeout(900_000);

let S: Awaited<ReturnType<typeof openRoleSession>>;
let p: Page;
let api: QuoteApi;
const H = () => ({ authorization: S.token });
const ctxReq = async () => pwRequest.newContext({ ignoreHTTPSErrors: true });
let ctx: Awaited<ReturnType<typeof ctxReq>>;
const created: Array<{ id: number; revisionId: number; number: string }> = [];
const main = () => p.locator('main').first();
let issued: { number: string; rev: number } | undefined;
let ocId: number | undefined;

test.beforeAll(async ({ browser }) => {
  S = await openRoleSession(browser, 'superAdmin'); p = S.page;
  ctx = await ctxReq(); api = new QuoteApi(ctx, S.token, created);
});
test.afterAll(async () => {
  await api.cleanup(); await ctx.dispose(); await S.context.close();
  console.log('\n===== VERDICT TABLE =====');
  for (const [id, v, n] of V) console.log(`${v.padEnd(8)} ${id.padEnd(14)} ${n.slice(0, 200)}`);
});

// ---------------------------------------------------------------------------------------------------------------- 1. FUNCTIONAL (UI)
test('F1 point 221 a/b/c/d - New Quote dialog: bases and scope', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  await openSpareQuotes(p, 'Quotations');
  await p.getByRole('button', { name: /New Quote/i }).click(); await p.waitForTimeout(1500);
  const sel = p.locator('select').first();
  const opts = await sel.locator('option').allInnerTexts();
  rec('221b-ui', opts.includes('Critical and Strategic Spares') && !opts.some(o => /^(Critical|Strategic) Spares$/.test(o)) ? 'PASS' : 'FAIL', `options: ${opts.join(' / ')}`);
  rec('221c-ui', opts.some(o => /Replacement/i.test(o)) ? 'FAIL' : 'PASS', 'Replacement Spares option absent from dropdown');
  rec('221a-ui-basis', opts.some(o => /All Project Spare Parts/i.test(o)) ? 'FAIL' : 'PASS', 'All Project Spare Parts is no longer a separate Quotation Basis');
  const dlgText = async () => flat(await p.locator('body').innerText());
  for (const o of ['Two-Year Operating Spares', 'Consumables and Wear Parts', 'Critical and Strategic Spares']) {
    await sel.selectOption({ label: o }); await p.waitForTimeout(500);
    const t = await dlgText();
    const hasScope = /Project-Wide Consolidated/i.test(t) && /Multiple-Project \/ Factory-Wide Consolidated/i.test(t);
    const defaultProjectWide = await p.getByRole('radio', { name: /Project-Wide Consolidated/i }).isChecked().catch(() => false);
    rec(`221d-scope-${o.split(' ')[0]}`, hasScope && defaultProjectWide ? 'PASS' : 'FAIL', `both scope radios=${hasScope}, Project-Wide is the default=${defaultProjectWide}`);
  }
  for (const o of ['Overhaul Spares', 'Commissioning Spares', 'Custom Selection']) {
    await sel.selectOption({ label: o }); await p.waitForTimeout(500);
    const t = await dlgText();
    rec(`221e-noscope-${o.split(' ')[0]}`, /Project-Wide Consolidated/i.test(t) ? 'FAIL' : 'PASS', `consolidation scope radios not offered for ${o}`);
  }
  // multi-project scope: what does choosing it show?
  await sel.selectOption({ label: 'Two-Year Operating Spares' });
  await p.getByRole('radio', { name: /Multiple-Project/i }).check(); await p.waitForTimeout(800);
  const t = await dlgText();
  rec('221d-multi-ui', /project/i.test(t) ? 'OBSERVE' : 'FAIL', `after choosing Multiple-Project: ${t.slice(t.indexOf('3. QUOTATION SCOPE'), t.indexOf('3. QUOTATION SCOPE') + 400)}`);
  await shot(p, 'p221_multi_scope');
  await p.getByRole('button', { name: /Cancel/ }).click();
});

test('F2 point 221a / 222b - Custom Selection builder filters', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const q = (await api.create('CustomSelection')).body;
  await openQuoteFromList(p, q.quoteNumber);
  const ph = await main().locator('input').evaluateAll(a => a.map((e: any) => e.placeholder));
  rec('221a-filters', 'OBSERVE', `filter controls: ${ph.join(' | ')}`);
  rec('221a-supplier-filter', ph.some(x => /^(select )?(supplier|manufacturer|brand)/i.test(x)) ? 'PASS' : 'FAIL', 'Supplier (data from Manufacturer) selection scope present in Custom Selection');
  await p.getByPlaceholder('Select a P&ID').click(); await p.waitForTimeout(800);
  const pidOpts = flat(await main().innerText());
  rec('221a-all-project', /All Project Spare Parts/i.test(pidOpts) ? 'PASS' : 'FAIL', 'Selection scope offers "All Project Spare Parts" before the P&ID list');
  // pick P21 and inspect rows
  await main().getByText('2609-01-P21', { exact: true }).first().click(); await p.waitForTimeout(2500);
  const h = await main().locator('input').evaluateAll(a => a.slice(0, 3).map((e: any) => Math.round(e.getBoundingClientRect().height)));
  rec('222b5-heights', new Set(h).size === 1 ? 'PASS' : 'FAIL', `filter control heights ${h.join(',')}`);
  const listText = flat(await main().innerText());
  rec('222b2-supplier-id', 'OBSERVE', `rows: ${listText.slice(listText.indexOf('Reset Filters'), listText.indexOf('Reset Filters') + 500)}`);
  const rowY = await main().getByText('Add Selected', { exact: false }).first().boundingBox();
  const firstRow = await main().getByText('S01035').first().boundingBox();
  rec('222b5-button-position', rowY && firstRow && rowY.y > firstRow.y ? 'PASS' : 'FAIL', `Add Selected y=${rowY?.y} vs first part row y=${firstRow?.y}`);
  // equipment tag dropdown: unique entries
  await p.getByPlaceholder('All Equipment Tags').click(); await p.waitForTimeout(800);
  const tagsTxt = await main().innerText();
  const tk = tagsTxt.match(/[A-Z0-9]+(?:-[A-Z0-9]+)*-ABV\d+/g) ?? [];
  rec('222b4-tags-unique', tk.length && new Set(tk).size === tk.length ? 'PASS' : 'FAIL', `tag dropdown (P21 scope): ${tk.length} entries, ${new Set(tk).size} unique: ${tk.slice(0, 8).join(', ')}`);
  await shot(p, 'p222_builder_filters');
  // reset x on each filter
  const xBtns = await main().locator('[aria-label*="clear" i], [aria-label*="reset" i], button:has(svg.lucide-x)').count();
  rec('222b1-x-clear', xBtns >= 2 ? 'PASS' : 'FAIL', `clear (x) controls on the filters: ${xBtns} (Reset Filters button only is not enough: asked for an x on every filter)`);
});

test('F3 point 221d - quantity rules on standard bases (project-wide consolidated)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const el = (await api.eligible()).body as any[];
  const bySpare = new Map<number, any[]>();
  for (const r of el) bySpare.set(r.masterSparePartId, [...(bySpare.get(r.masterSparePartId) ?? []), r]);
  for (const basis of ['TwoYearOperating', 'ConsumableWearPart', 'CriticalStrategic']) {
    const q = (await api.create(basis)).body;
    const groups = q.pidGroups ?? [];
    const lines = groups.flatMap((g: any) => g.lines);
    const ids = lines.map((l: any) => l.masterSparePartId);
    rec(`221d-${basis}-unique`, new Set(ids).size === ids.length ? 'PASS' : 'FAIL', `${lines.length} lines, ${new Set(ids).size} unique components`);
    rec(`221d-${basis}-meta`, q.isConsolidated && q.selectionScope === 'ProjectWide' ? 'PASS' : 'FAIL', `isConsolidated=${q.isConsolidated} scope=${q.selectionScope} qtyFactorPercent=${q.qtyFactorPercent}`);
    const bad = lines.filter((l: any) => !(l.qty >= 1));
    rec(`221d-${basis}-min1`, bad.length ? 'FAIL' : 'PASS', `${bad.length} lines with qty < 1`);
    if (basis === 'CriticalStrategic') {
      const not1 = lines.filter((l: any) => l.qty !== 1);
      rec('221d-critical-qty1', not1.length ? 'FAIL' : 'PASS', `qty 1 per unique component: ${not1.length} deviations ${not1.slice(0, 3).map((l: any) => `${l.tpsId}=${l.qty}`).join(',')}`);
    } else {
      // base quantity per part = sum of eligible rows' defaultQty across P&IDs (the API does not expose the per-basis base quantity, so this is an observation)
      const dev = lines.filter((l: any) => { const base = (bySpare.get(l.masterSparePartId) ?? []).reduce((a, r) => a + (r.defaultQty ?? 0), 0); return base && l.qty !== Math.max(1, Math.ceil(base * 0.3)); });
      rec(`221d-${basis}-formula`, 'OBSERVE', `qty vs max(1,ceil(30% x sum of eligible defaultQty)): ${dev.length}/${lines.length} differ ${dev.slice(0, 4).map((l: any) => `${l.tpsId}=${l.qty}`).join(',')} (eligible-parts defaultQty may not be the per-basis base quantity)`);
    }
    const noTags = lines.filter((l: any) => !l.tags || !l.pidNumbers);
    rec(`221d-${basis}-pids-tags`, noTags.length ? 'FAIL' : 'PASS', `each line shows applicable P&IDs and equipment tags; ${noTags.length} without`);
  }
  // 30% configurable in LiveAccess?
  const pr = (await api.pricingRules()).body as any[];
  rec('221d-30pct-config', pr.some(r => /percent|factor|qty/i.test(r.ruleType) && !/Divisor/.test(r.ruleType)) ? 'PASS' : 'FAIL', `pricing rules: ${pr.map(r => r.ruleType).join(', ')}; quote carries qtyFactorPercent=30 but no editable rule`);
  await openSpareQuotes(p, 'Quotations');
  await p.locator('aside, nav').first().getByText('Pricing Rules', { exact: true }).first().click(); await p.waitForTimeout(2500);
  const prUi = flat(await main().innerText());
  rec('221d-30pct-config-ui', /quantity (factor|percent)|recommended quantity|\b30\s*%/i.test(prUi) ? 'PASS' : 'FAIL', `Pricing Rules page text: ${prUi.slice(0, 900)}`);
});

test('F4 point 221d - customise a standard quote (filters removed, min qty 1, relabel, delete, restore)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const t = (await api.create('TwoYearOperating')).body;
  await openQuoteFromList(p, t.quoteNumber);
  const before = (await api.get(t.sparePartQuoteId)).body.pidGroups.flatMap((x: any) => x.lines).length;
  await p.getByRole('button', { name: /Customize This Selection/ }).click(); await p.waitForTimeout(1200);
  await p.locator('.fixed button').filter({ hasText: /^Continue$/ }).click(); await p.waitForTimeout(3000);
  const txt = flat(await main().innerText());
  rec('221d-cust-no-filters', /Add Spare Parts|Reset Filters|Select a P&ID|Add All Filtered/i.test(txt) ? 'FAIL' : 'PASS', 'filters and "Add Spare Parts" removed on a customised standard quotation');
  const head = txt.slice(0, 220);
  rec('221d-cust-label', /Custom Spare Parts Selection\s*[—-]\s*Based on Two-Year Operating/i.test(head) ? 'PASS' : 'FAIL', `requested "Custom Spare Parts Selection — Based on [Original Basis]"; header shows: ${head}`);
  const qin = main().locator('tbody tr').first().locator('input[type=number]').first();
  const attrs = await qin.evaluate(e => `min=${e.getAttribute('min')} value=${(e as any).value}`);
  rec('221d-cust-min1-attr', /min=1\b/.test(attrs) ? 'PASS' : 'FAIL', attrs);
  await qin.fill('0'); await qin.press('Tab'); await p.waitForTimeout(2500);
  const savedQty = (await api.get(t.sparePartQuoteId)).body.pidGroups.flatMap((x: any) => x.lines)[0].qty;
  const msg = (await p.locator('[role=alert], [role=status], [class*=oast]').allInnerTexts().catch(() => [])).map(flat).join(' / ');
  rec('221d-cust-zero', savedQty >= 1 ? 'PASS' : 'FAIL', `typed 0 in the Qty box -> saved qty ${savedQty}, box shows "${await qin.inputValue()}", message "${msg}"`);
  await p.screenshot({ path: path.join(OUT, 'p221_customised.png') });
  await openQuoteFromList(p, t.quoteNumber);
  await main().locator('tbody tr').first().locator('button').first().click(); await p.waitForTimeout(1200);
  const cd = p.locator('.fixed button').filter({ hasText: /^(Delete|Remove|Continue|Yes)/ }); if (await cd.count()) await cd.last().click();
  await p.waitForTimeout(2500);
  const mid = (await api.get(t.sparePartQuoteId)).body.pidGroups.flatMap((x: any) => x.lines).length;
  rec('221d-cust-delete', mid === before - 1 ? 'PASS' : 'FAIL', `components ${before} -> ${mid} after Delete on the first row`);
  await openQuoteFromList(p, t.quoteNumber);
  await p.getByRole('button', { name: /Restore Recommended/i }).click(); await p.waitForTimeout(1200);
  const rc = p.locator('.fixed button').filter({ hasText: /^(Restore|Continue|Yes|Confirm)/ }); if (await rc.count()) await rc.last().click();
  await p.waitForTimeout(3000);
  const rq = (await api.get(t.sparePartQuoteId)).body;
  const restored = rq.pidGroups.flatMap((x: any) => x.lines);
  rec('221d-cust-restore', restored.length === before && restored[0].qty >= 1 ? 'PASS' : 'FAIL', `after Restore: ${restored.length}/${before} components, isCustomised=${rq.isCustomised}`);
});

test('F5 points 222a / 224 - register thousands comma, Orders rename', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  await openSpareQuotes(p, 'Quotations');
  const t = flat(await main().innerText());
  const vals = [...t.matchAll(/EUR\s([\d,]+\.\d{2})/g)].map(m => m[1]);
  const big = vals.filter(v => parseFloat(v.replace(/,/g, '')) >= 1000);
  rec('222a-comma', big.length && big.every(v => /^\d{1,3}(,\d{3})+\.\d{2}$/.test(v)) ? 'PASS' : 'FAIL', `values >= 1000: ${[...new Set(big)].slice(0, 6).join(', ')}`);
  const side = flat(await p.locator('aside, nav').first().innerText());
  rec('224-sidebar', /\bOrders\b/.test(side) && !/\bHistory\b/.test(side) ? 'PASS' : 'FAIL', 'sidebar item renamed History -> Orders');
  await openSpareQuotes(p, 'History');
  const h = flat(await main().innerText());
  rec('224-heading', /^Order Confirmations/.test(h) ? 'PASS' : 'FAIL', `page heading: ${h.slice(0, 80)}`);
});

// ---------------------------------------------------------------------------------------------------------------- 2. CLIENT VIEW (222c, 223)
test('F6 points 222c / 223 - client view', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.skip(!hasCreds('clientAdmin'), 'no client credentials');
  const C = await openRoleSession(browser, 'clientAdmin'); const cp = C.page; const cctx = await ctxReq();
  try {
    const l = await cctx.get(`${API}/api/spare-part-quotes?pageSize=200`, { headers: { authorization: C.token } });
    const items: any[] = (await l.json()).items ?? [];
    const tpsDrafts = items.filter(x => x.status === 'Draft' && x.createdByRole === 'TPS');
    rec('223-api', tpsDrafts.length ? 'FAIL' : 'PASS', `client list: ${items.length} quotes; TPS-created drafts visible to client: ${tpsDrafts.length} ${tpsDrafts.slice(0, 3).map(x => x.quoteNumber).join(',')}; statuses ${[...new Set(items.map(x => x.status))].join(',')}`);
    const side = cp.locator('aside, nav').first();
    rec('222c-menu', 'OBSERVE', flat(await side.innerText()).slice(0, 400));
    await side.getByText(/Spare Parts|Get Quote/).first().click().catch(() => {}); await cp.waitForTimeout(1000);
    await side.getByText(/My Quotes/).first().click().catch(() => {}); await cp.waitForTimeout(2500);
    const uiTxt = flat(await cp.locator('main').first().innerText());
    rec('223-ui', /DRAFT/.test(uiTxt) && tpsDrafts.length ? 'FAIL' : 'OBSERVE', `My Quotes page: ${uiTxt.slice(0, 500)}`);
    await shot(cp, 'p223_client_my_quotes');
    await side.getByText(/Get Quote/).first().click().catch(() => {}); await cp.waitForTimeout(2500);
    const gq = flat(await cp.locator('main').first().innerText());
    rec('222c-get-quote', 'OBSERVE', gq.slice(0, 500));
    const proj = cp.locator('main').first().locator('select, [role=combobox], input').first();
    const kind = await proj.evaluate(e => `${e.tagName}:${(e as any).type}:${(e as any).placeholder}`).catch(() => 'none');
    await proj.click().catch(() => {}); await cp.waitForTimeout(1000);
    const after = flat(await cp.locator('main').first().innerText());
    rec('222c-project-dropdown', /2607-04|SG_INSURE/.test(after) && kind !== 'none' ? 'PASS' : 'FAIL', `control=${kind}; text after opening: ${after.slice(0, 300)}`);
    await shot(cp, 'p222c_client_project');
  } finally { await cctx.dispose(); await C.context.close(); }
});

// ---------------------------------------------------------------------------------------------------------------- 3. ISSUED QUOTATION PDF + ORDER CONFIRMATION
test('F7 points 226-231, 233 - issued quotation PDF (customised project-wide two-year quote with remarks)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'issuing needs SQ_ALLOW_ISSUE=1');
  const t = (await api.create('TwoYearOperating')).body;
  const rev = t.sparePartQuoteRevisionId;
  const c = await api.customize(t.sparePartQuoteId, rev);
  rec('F7-customize-api', [200, 204].includes(c.status) ? 'OBSERVE' : 'FAIL', `status ${c.status}`);
  let g = (await api.get(t.sparePartQuoteId)).body;
  // drop the unpriced QA part so the quote can issue (own quote, own seed data)
  for (const l of g.pidGroups.flatMap((x: any) => x.lines).filter((l: any) => !(l.listPricePerUnit > 0))) {
    await ctx.delete(`${API}/api/spare-part-quotes/lines/${l.sparePartQuoteLineId}?revisionId=${rev}`, { headers: H() });
  }
  await ctx.put(`${API}/api/spare-part-quotes/${rev}/remarks`, { headers: H(), data: { remarks: 'QA REMARK 233: deliver to gate B only' } });
  g = (await api.get(t.sparePartQuoteId)).body;
  const longLine = g.pidGroups.flatMap((x: any) => x.lines).sort((a: any, b: any) => (b.tags?.length ?? 0) - (a.tags?.length ?? 0))[0];
  const expectedTags: string[] = (longLine.tags as string).split(/[;,]\s*/).map((s: string) => s.replace(/^[^:]+:\s*/, '').trim()).filter(Boolean);
  const iss = await ctx.post(`${API}/api/spare-part-quotes/${rev}/issue`, { headers: H() });
  const after = (await api.get(t.sparePartQuoteId)).body;
  rec('F7-issue', after.status === 'Issued' ? 'OBSERVE' : 'FAIL', `${t.quoteNumber} issue -> ${iss.status()} status ${after.status}`);
  if (after.status !== 'Issued') return;
  issued = { number: t.quoteNumber, rev };
  const pdf = await ctx.get(`${API}/api/spare-part-quotes/${rev}/pdf`, { headers: H() });
  const file = path.join(OUT, `${t.quoteNumber}.pdf`); fs.writeFileSync(file, await pdf.body());
  const txt = pdfText(file); const N = norm(txt);
  fs.writeFileSync(path.join(OUT, `${t.quoteNumber}.txt`), txt);
  // 227 terms
  const terms: Record<string, string> = {
    VALIDITY: 'THIS QUOTATION IS VALID FOR 30 CALENDAR DAYS FROM THE DATE OF ISSUE. THE EXPIRY DATE IS SHOWN ON THE QUOTATION.',
    PAYMENT: "100% PAYMENT IN ADVANCE BY BANK TRANSFER, DUE UPON ISSUANCE OF TPS'S ORDER CONFIRMATION AND INVOICE. FULL CLEARED PAYMENT MUST BE RECEIVED BEFORE TPS PLACES ANY ORDER WITH ITS SUPPLIERS.",
    PRICES: "QUOTED IN EUR, EXW THE APPLICABLE SUPPLIER'S PREMISES",
    FREIGHT: 'FREIGHT CHARGES WILL BE ADVISED AFTER ORDER CONFIRMATION AND ARE PAYABLE BEFORE SHIPMENT.',
    DELIVERY: "DELIVERY TIMES ARE SUBJECT TO CONFIRMATION BY TPS'S SUPPLIERS AND WILL BE STATED IN THE ORDER CONFIRMATION.",
    WARRANTY: 'WARRANTY IS PROVIDED BACK TO BACK WITH THE ORIGINAL SUPPLIER OR MANUFACTURER, SUBJECT TO THE SAME PERIOD, CONDITIONS, EXCLUSIONS AND REMEDIES. ANY SUPPLIER APPROVED EXTENSION WILL BE PASSED ON TO THE CLIENT. NO ADDITIONAL TPS WARRANTY APPLIES.',
    CANCELLATION: 'ONCE TPS ISSUES THE ORDER CONFIRMATION, THE ORDER IS FIRM, NON CANCELLABLE AND NON REFUNDABLE.',
    'ELECTRONIC DOCUMENT': 'THIS QUOTATION IS ELECTRONICALLY GENERATED THROUGH LIVEACCESS AND REQUIRES NO SIGNATURE TO BE VALID.',
  };
  // strip the page footers that interrupt the text
  const clean = N.replace(/COMPANY REGISTRATION NO:[^]*?GENERATED THROUGH LIVEACCESS BY: [^]*?\(UTC\)/g, ' ');
  const missing = Object.entries(terms).filter(([k, v]) => !clean.includes(norm(`${k}: ${v}`))).map(([k]) => k);
  rec('227-terms', missing.length ? 'FAIL' : 'PASS', missing.length ? `terms differing/missing: ${missing.join(', ')}` : 'all 8 term paragraphs match the requested wording');
  rec('227-order-line', /TO PLACE AN ORDER, PLEASE SEND YOUR PURCHASE ORDER TO CLAUS\.SIEGAARD@TPS\.LTD, QUOTING THE QUOTATION NUMBER AND REVISION\./.test(N) ? 'PASS' : 'FAIL', '"TO PLACE AN ORDER..." line after the terms');
  rec('227-liveaccess-discount-hidden', /LIVEACCESS DISCOUNT/.test(N) ? 'FAIL' : 'PASS', 'TPS-generated quote must not show the 10% LiveAccess self-service discount term');
  // 226 header checklist (quotation column)
  const chk: Array<[string, boolean]> = [
    ['TPS legal name', /TPS PTE LTD/.test(N)], ['TPS registered address', /6 ROBINSON ROAD/.test(N)], ['registration + address in footer', /COMPANY REGISTRATION NO: UEN \d+\w*\. REGISTERED OFFICE/.test(N)],
    ['contact details', /CLAUS\.SIEGAARD@TPS\.LTD/.test(N)], ['document title', /PART QUOTE|SPARE PART QUOTATION|QUOTATION/.test(N)], ['doc number + revision', new RegExp(`${t.quoteNumber} R00`).test(N)],
    ['issue date', /ISSUE DATE:/.test(N)], ['expiry date', /EXPIRY:/.test(N)], ['Page X of Y', /PAGE 1 OF \d+/.test(N)], ['Generated through LiveAccess by', /GENERATED THROUGH LIVEACCESS BY: .+, TPS ON/.test(N)],
    ['generation date and time', /\d{1,2} [A-Z]{3} \d{4} \d{2}:\d{2}/.test(N)], ['client legal name', /BILL TO[\s\S]*ROGGER CLIFF/.test(N)], ['client billing address', /TRINITY BUSINESS PARK/.test(N)],
    ['project number and name', /PROJECT: 2609-01/.test(N)], ['quotation basis', /2-YEAR OPERATING SPARE|TWO-YEAR OPERATING|CUSTOM SPARE PARTS SELECTION/.test(N)], ['currency', /EUR/.test(N)],
    ['HS code', /HS CODE:/.test(N)], ['net weight', /TOTAL NET WEIGHT \(KG\)/.test(N)], ['lead time (TBD)', /TBD/.test(N)], ['total document value', /FINAL QUOTATION VALUE/.test(N)],
    ['freight excluded wording at total', /EXCLUDING FREIGHT, TAXES AND DUTIES/.test(N)], ['quotation number + revision in every page footer', (txt.match(new RegExp(`${t.quoteNumber} R00\\s+\\S*\\s*Page \\d+ of \\d+`, 'g')) ?? []).length >= 2 || (N.match(new RegExp(`${t.quoteNumber} R00 . PAGE`, 'g')) ?? []).length >= 2],
  ];
  const failed = chk.filter(([, ok]) => !ok).map(([n]) => n);
  rec('226-header', failed.length ? 'FAIL' : 'PASS', failed.length ? `missing in quotation PDF: ${failed.join(' | ')}` : `${chk.length} checklist items present`);
  rec('226-logo', 'OBSERVE', 'TPS logo cannot be read from PDF text - needs a visual check');
  // 229 weight / COO / 230 orphan heading / 231 tags / 233 remarks
  const w = g.pidGroups.flatMap((x: any) => x.lines).slice(0, 3).map((l: any) => `${l.tpsId}: qty ${l.qty} x unit ${l.netWeightKg} = ${Math.round(l.qty * (l.netWeightKg ?? 0) * 100) / 100}`);
  rec('229-weight', 'OBSERVE', `expected total weight per line: ${w.join(' ; ')}; PDF shows: ${[...txt.matchAll(/TOTAL NET WEIGHT \(KG\): ([\d.]+)/gi)].slice(0, 3).map(m => m[1]).join(', ')}`);
  rec('229-coo', /COUNTRY OF ORIGIN/.test(N) ? 'PASS' : 'BLOCKED', /COUNTRY OF ORIGIN/.test(N) ? 'Country of Origin shown on lines' : 'no Country of Origin line in the PDF; the seeded parts have no origin stored (countryOfOrigin=null), so presence cannot be proven or disproven on this data');
  const pages = txt.split('\f').filter(s => s.trim());
  const orphans = pages.slice(0, -1).filter(pg => { const body = pg.split('\n').map(s => s.trim()).filter(Boolean).filter(s => !/Company Registration|Generated through|SINGAPORE, 06877|Page \d+ of/.test(s)); const last = body[body.length - 1] ?? ''; return /^P&ID /.test(last); });
  rec('230-orphan-heading', orphans.length ? 'FAIL' : 'PASS', `${pages.length} pages; P&ID heading stranded at the bottom of a page: ${orphans.length}`);
  const missingTags = expectedTags.filter(tag => !N.replace(/\s+/g, '').includes(tag.toUpperCase().replace(/\s+/g, '')));
  rec('231-tags-complete', missingTags.length ? 'FAIL' : 'PASS', `${longLine.tpsId}: ${expectedTags.length} tags in the quote, ${missingTags.length} missing in the PDF ${missingTags.slice(0, 5).join(',')}`);
  rec('233-remarks-quote', /QA REMARK 233: DELIVER TO GATE B ONLY/.test(N) ? 'PASS' : 'FAIL', 'Remarks printed on the quotation PDF');
  console.log(`ISSUED QUOTE ${t.quoteNumber} rev ${rev} (PDF ${file})`);
});

test('F8 points 225 / 228 / 233 / 234 - order confirmation (lead time, terms PDF, Remarks, Export to Excel)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  test.skip(!issued, 'no issued quote from F7');
  await openQuoteFromList(p, issued!.number);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Upload Client PO').first().click()]);
  const poFile = path.join(OUT, `${issued!.number}.pdf`);
  await fc.setFiles(poFile); await p.waitForTimeout(3500);
  await p.getByRole('button', { name: /Create Order Confirmation/ }).click(); await p.waitForURL(/order-confirmations\/\d+/, { timeout: 20_000 }); await p.waitForTimeout(2500);
  ocId = parseInt(/order-confirmations\/(\d+)/.exec(p.url())![1]);
  console.log(`OC id ${ocId}`);
  const lt = main().locator('input[type=number]');
  const n = await lt.count();
  const attrs = await lt.first().evaluate(e => `type=${(e as any).type} min=${e.getAttribute('min')} step=${e.getAttribute('step')} placeholder=${(e as any).placeholder}`);
  rec('225-lead-time-input', n > 0 && /type=number min=1 step=1/.test(attrs) ? 'PASS' : 'FAIL', `${n} lead-time boxes; ${attrs}; unit label "working weeks" present=${/working weeks/i.test(await main().innerText())}`);
  // edge values typed in the first lead time box
  const edge: string[] = [];
  for (const v of ['0', '-3', '2.5', '1e2', 'abc']) {
    await lt.first().fill(''); await lt.first().pressSequentially(v); await p.keyboard.press('Tab');
    edge.push(`"${v}"->"${await lt.first().inputValue()}"`);
  }
  rec('225-lead-time-edge', 'OBSERVE', `typed values and what the box keeps: ${edge.join(' ; ')}`);
  // fill all
  for (let i = 0; i < n; i++) { await lt.nth(i).fill(''); await lt.nth(i).fill(String(3 + i)); }
  await p.getByPlaceholder('e.g. PO-2026-5531').fill('QA-PO-221-236');
  await main().locator('input[type=date]').fill('2026-11-18');
  await p.getByPlaceholder('e.g. DAP Rotterdam').fill('EXW supplier premises');
  await main().locator('textarea').first().fill('QA OC REMARK 233: pack on pallets');
  await p.getByRole('button', { name: /Save Draft/ }).click(); await p.waitForTimeout(2500);
  const saved = (await ctx.get(`${API}/api/spare-part-order-confirmations/${ocId}`, { headers: H() }));
  const sj = saved.status() === 200 ? await saved.json() : null;
  rec('233-oc-remarks-saved', sj?.remarks === 'QA OC REMARK 233: pack on pallets' ? 'PASS' : 'FAIL', `GET OC ${saved.status()} remarks="${sj?.remarks}" lead times=${JSON.stringify((sj?.lines ?? []).map((l: any) => l.leadTimeWeeks ?? l.leadTime).slice(0, 4))}`);
  await p.getByRole('button', { name: /Issue Order Confirmation/ }).click(); await p.waitForTimeout(2000);
  const dlg = p.locator('.fixed, [role=dialog]').last();
  const dtxt = flat(await dlg.innerText().catch(() => ''));
  rec('228-issue-dialog', 'OBSERVE', dtxt.slice(0, 300));
  await dlg.getByRole('button').last().click().catch(() => {}); await p.waitForTimeout(5000);
  const state = flat(await main().innerText());
  const oj = await (await ctx.get(`${API}/api/spare-part-order-confirmations/${ocId}`, { headers: H() })).json();
  rec('F8-oc-issue', oj.status === 'Issued' ? 'OBSERVE' : 'FAIL', `OC ${oj.ocNumber} status ${oj.status}; page: ${state.slice(0, 200)}`);
  await shot(p, 'p228_oc_issued');
  const btns = (await main().locator('button, a').allInnerTexts()).map(flat).filter(Boolean);
  rec('234-export-button', btns.some(b => /export.*excel|excel/i.test(b)) ? 'PASS' : 'FAIL', `buttons on issued OC: ${btns.join(' / ')}`);
  // OC PDF
  const pdfUrls: string[] = [];
  const pdfResp = await ctx.get(`${API}/api/spare-part-order-confirmations/${ocId}/pdf`, { headers: H() });
  rec('228-oc-pdf-api', pdfResp.status() === 200 ? 'OBSERVE' : 'FAIL', `GET OC pdf -> ${pdfResp.status()}`);
  if (pdfResp.status() === 200) {
    const f = path.join(OUT, `OC-${ocId}.pdf`); fs.writeFileSync(f, await pdfResp.body());
    const N = norm(pdfText(f));
    const exp: Record<string, string> = {
      PAYMENT: 'UPON ISSUANCE OF THE ORDER CONFIRMATION, TPS WILL ISSUE AN INVOICE FOR 100% OF THE CONFIRMED ORDER VALUE. FULL PAYMENT IN CLEARED FUNDS MUST BE RECEIVED BEFORE TPS PLACES ANY ORDER WITH ITS SUPPLIERS.',
      'PRICE BASIS': "SPARE-PART PRICES ARE STATED IN EUR AND BASED ON EXW THE APPLICABLE TPS SUPPLIER'S PREMISES. TAXES, DUTIES AND FREIGHT ARE EXCLUDED UNLESS EXPRESSLY STATED OTHERWISE.",
      FREIGHT: 'FREIGHT IS EXCLUDED FROM THE CONFIRMED ORDER VALUE AND WILL BE INVOICED SEPARATELY AFTER THE SHIPMENT COST IS CONFIRMED. FULL PAYMENT OF THE FREIGHT INVOICE IN CLEARED FUNDS MUST BE RECEIVED BEFORE DISPATCH.',
      'DELIVERY AND LEAD TIME': 'LEAD TIMES COMMENCE ONLY AFTER TPS RECEIVES FULL CLEARED PAYMENT AND THE RELEVANT SUPPLIER CONFIRMS THE ORDER. ESTIMATED LEAD TIMES ARE STATED IN THE ORDER SCHEDULE.',
      WARRANTY: 'WARRANTY IS PROVIDED BACK-TO-BACK WITH THE ORIGINAL SUPPLIER OR MANUFACTURER, SUBJECT TO THE SAME PERIOD, CONDITIONS, EXCLUSIONS AND REMEDIES. ANY SUPPLIER-APPROVED EXTENSION WILL BE PASSED ON TO THE CLIENT. NO ADDITIONAL TPS WARRANTY APPLIES.',
      'CANCELLATION': 'ONCE TPS ISSUES THIS ORDER CONFIRMATION, THE ORDER IS FIRM, NON-CANCELLABLE AND NON-REFUNDABLE.',
      'ORDER BASIS': "THIS ORDER CONFIRMATION IS GOVERNED BY THE TPS QUOTATION AND APPLICABLE TPS TERMS AND CONDITIONS. ANY ADDITIONAL OR INCONSISTENT TERMS IN THE CLIENT'S PURCHASE ORDER APPLY ONLY IF EXPRESSLY ACCEPTED IN WRITING BY TPS.",
      'ELECTRONIC DOCUMENT': 'THIS ORDER CONFIRMATION IS ELECTRONICALLY GENERATED THROUGH LIVEACCESS AND REQUIRES NO SIGNATURE TO BE VALID.',
    };
    // the left-column labels (PAYMENT, WARRANTY ...) interleave with the paragraphs in the PDF text, so compare with the labels stripped on both sides
    const LBL = /\b(PRICE BASIS|DELIVERY AND LEAD|ORDER BASIS|ELECTRONIC DOCUMENT|PAYMENT|FREIGHT|WARRANTY|CANCELLATION|TIME)\b/g;
    const strip = (x: string) => x.replace(LBL, '').replace(/\s+/g, ' ');
    const flatN = N.replace(/\s+/g, ' ');
    const miss = Object.entries(exp).filter(([, v]) => !strip(flatN.replace(/COMPANY REGISTRATION NO:[^]*?\(UTC\)/g, ' ')).includes(strip(v))).map(([k]) => k);
    rec('228-oc-terms', miss.length ? 'FAIL' : 'PASS', miss.length ? `OC PDF terms missing/different: ${miss.join(', ')}` : 'all 8 OC term paragraphs match');
    rec('233-oc-remarks-pdf', /QA OC REMARK 233: PACK ON PALLETS/.test(flatN) ? 'PASS' : 'FAIL', 'Remarks printed on the OC PDF');
    rec('225-oc-pdf-lead-time', /3 WORKING WEEKS|3 WEEKS|WORKING WEEK/.test(flatN) ? 'PASS' : 'FAIL', `lead time in OC PDF: ${(flatN.match(/\d+ (WORKING )?WEEKS?/g) ?? []).slice(0, 3).join(', ') || 'no weeks text found'}`);
    const oc26 = ['OC NUMBER', 'ORDER CONFIRMATION', 'ISSUE DATE', 'QUOTATION: ', 'QA-PO-221-236', 'COUNTRY OF ORIGIN', 'HS CODE', 'NET WEIGHT', 'TOTAL DOCUMENT VALUE|ORDER VALUE', 'PAGE 1 OF', 'GENERATED THROUGH LIVEACCESS BY']
      .map(k => [k, new RegExp(k).test(flatN)] as [string, boolean]);
    rec('226-oc-header', oc26.some(([, ok]) => !ok) ? 'FAIL' : 'PASS', `OC PDF checklist missing: ${oc26.filter(([, ok]) => !ok).map(([k]) => k).join(' | ') || 'none'} (Expiry must be absent on OC: ${/EXPIRY/.test(flatN) ? 'present = FAIL' : 'absent = ok'})`);
  }
  // Export to Excel
  const exp = main().getByRole('button', { name: /export.*excel|excel/i }).first();
  if (await exp.count()) {
    await exp.click(); await p.waitForTimeout(1500);
    const dlg2 = p.locator('.fixed, [role=dialog]').last();
    const t2 = flat(await dlg2.innerText().catch(() => ''));
    rec('234-field-picker', /Select All/i.test(t2) && /Clear All/i.test(t2) ? 'PASS' : 'FAIL', `field picker: ${t2.slice(0, 500)}`);
    await shot(p, 'p234_export_dialog');
    const groups = ['TPS ID', 'Manufacturer', 'Description', 'P&ID', 'Equipment tag', 'Currency', 'Quantity', 'Unit price', 'Discount', 'Net unit price', 'Net value', 'Lead time', 'HS code', 'Country of origin', 'Unit net weight', 'Total net weight', 'OC status', 'Issue date', 'Generated by', 'Export date'];
    rec('234-fields-offered', 'OBSERVE', `missing from picker: ${groups.filter(g => !new RegExp(g.replace(/[()]/g, '.'), 'i').test(t2)).join(', ') || 'none'}`);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30_000 }).catch(() => null), dlg2.getByRole('button', { name: /export|download/i }).last().click()]);
    if (dl) {
      const xf = path.join(OUT, `OC-${ocId}.xlsx`); await dl.saveAs(xf);
      const wb = XLSX.readFile(xf); const ws = wb.Sheets[wb.SheetNames[0]]; const rows = XLSX.utils.sheet_to_json<any>(ws, { header: 1 });
      const head = (rows[0] ?? []) as string[];
      rec('234-sheet', wb.SheetNames[0] === 'Ordered Spare Parts' ? 'PASS' : 'FAIL', `sheet "${wb.SheetNames[0]}", header: ${head.join(' | ')}`);
      const body = rows.slice(1);
      const numericCols = head.map((h, i) => [h, i] as const).filter(([h]) => /qty|quantity|price|value|weight|discount/i.test(h));
      const textNums = numericCols.filter(([, i]) => body.some((r: any[]) => typeof r[i] === 'string'));
      rec('234-numeric-cells', textNums.length ? 'FAIL' : 'PASS', `numeric columns holding text: ${textNums.map(([h]) => h).join(', ') || 'none'}`);
      rec('234-one-row-per-line', body.length === (sj?.lines?.length ?? 2) ? 'PASS' : 'FAIL', `${body.length} data rows vs ${sj?.lines?.length ?? 2} OC lines`);
      rec('234-currency-column', head.some(h => /currency/i.test(h)) ? 'PASS' : 'FAIL', 'currency in its own column');
      const combined = body.some((r: any[]) => r.some(c => typeof c === 'string' && /,.*,.*,/.test(c) && c.length > 80));
      rec('234-no-combined-cells', combined ? 'OBSERVE' : 'PASS', 'consolidated lines put every tag / P&ID of the component into ONE cell (Equipment tag, P&ID number); each field otherwise has its own column');
    } else rec('234-download', 'FAIL', 'no file downloaded after pressing Export');
  }
});

// ---------------------------------------------------------------------------------------------------------------- 4. NEGATIVE / EDGE (UI + API behaviour on drafts)
test('N1 negative and edge cases on quote creation and lines', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const bad: Array<[string, any]> = [['AllProjectSpareParts', 'removed basis'], ['Replacement', 'removed basis'], ['Critical', 'old basis'], ['Strategic', 'old basis'], ['critical and strategic spares', 'label text'], ['', 'empty'], ['  ', 'spaces'], ['TwoYearOperating ', 'trailing space']];
  for (const [b, why] of bad) {
    const r = await api.createRaw({ projectId: 43, quotationBasis: b });
    rec(`N-basis-${b || 'empty'}`, r.status === 400 ? 'PASS' : 'FAIL', `${why}: POST ${r.status} ${r.text.slice(0, 120)}`);
  }
  const r2 = await api.createRaw({ projectId: 43 }); rec('N-basis-missing', r2.status === 400 ? 'PASS' : 'FAIL', `no basis: ${r2.status} ${r2.text.slice(0, 120)}`);
  const r3 = await api.createRaw({ projectId: 999999, quotationBasis: 'CustomSelection' }); rec('N-bad-project', [400, 404].includes(r3.status) ? 'PASS' : 'FAIL', `projectId 999999: ${r3.status} ${r3.text.slice(0, 120)}`);
  const r4 = await api.createRaw({ projectId: 43, quotationBasis: 'CriticalStrategic', selectionScope: 'Nonsense' }); rec('N-bad-scope', r4.status === 400 ? 'PASS' : 'FAIL', `selectionScope "Nonsense": ${r4.status} ${r4.text.slice(0, 120)}`);
  const r5 = await api.createRaw({ projectId: 43, quotationBasis: 'CustomSelection', selectionScope: 'MultiProject' }); rec('N-scope-on-custom', 'OBSERVE', `scope on Custom Selection: ${r5.status} ${r5.text.slice(0, 120)}`);
  // customised line quantity edge cases
  const t = (await api.create('CriticalStrategic')).body; await api.customize(t.sparePartQuoteId, t.sparePartQuoteRevisionId);
  const line = (await api.get(t.sparePartQuoteId)).body.pidGroups.flatMap((x: any) => x.lines)[0];
  for (const q of [0, -1, 1.5, 1e9, '7', null]) {
    const r = await ctx.put(`${API}/api/spare-part-quotes/lines/${line.sparePartQuoteLineId}/qty?revisionId=${t.sparePartQuoteRevisionId}`, { headers: H(), data: { qty: q } });
    rec(`N-qty-${JSON.stringify(q)}`, q === '7' ? 'OBSERVE' : (r.status() >= 400 && r.status() < 500 ? 'PASS' : 'FAIL'), `qty ${JSON.stringify(q)} -> ${r.status()} ${(await r.text()).slice(0, 100)}`);
  }
  const rem = await ctx.put(`${API}/api/spare-part-quotes/${t.sparePartQuoteRevisionId}/remarks`, { headers: H(), data: { remarks: 'x'.repeat(2001) } });
  rec('N-remarks-2001', rem.status() >= 400 && rem.status() < 500 ? 'PASS' : 'FAIL', `2001 chars -> ${rem.status()} ${(await rem.text()).slice(0, 100)}`);
  const rem2 = await ctx.put(`${API}/api/spare-part-quotes/${t.sparePartQuoteRevisionId}/remarks`, { headers: H(), data: { remarks: 'x'.repeat(2000) } });
  rec('N-remarks-2000', rem2.status() === 200 ? 'PASS' : 'FAIL', `2000 chars -> ${rem2.status()}`);
  const rem3 = await ctx.put(`${API}/api/spare-part-quotes/${t.sparePartQuoteRevisionId}/remarks`, { headers: H(), data: { remarks: '<script>alert(1)</script> Ünïcödé "q" \' ; --' } });
  const back = (await api.get(t.sparePartQuoteId)).body?.remarks;
  rec('N-remarks-special', rem3.status() === 200 ? 'OBSERVE' : 'FAIL', `special chars -> ${rem3.status()}, stored as: ${back}`);
});

test('N2 negative and edge cases on the order confirmation form (lead time, required fields)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  test.skip(!issued, 'needs the issued quote from F7');
  // second OC on the same quote and lead-time API edges on a throw-away OC draft are not possible without a second issued quote; use the OC we created (already issued) for read-only checks
  const r = await ctx.post(`${API}/api/spare-part-order-confirmations/from-revision/${issued!.rev}`, { headers: H() });
  rec('N-oc-duplicate', [400, 409].includes(r.status()) ? 'PASS' : 'FAIL', `second OC from the same quote -> ${r.status()} ${(await r.text()).slice(0, 140)}`);
  const noauth = await ctx.get(`${API}/api/spare-part-order-confirmations/${ocId}`);
  rec('N-oc-noauth', noauth.status() === 401 ? 'PASS' : 'FAIL', `GET OC without token -> ${noauth.status()}`);
  const mod = await ctx.put(`${API}/api/spare-part-order-confirmations/${ocId}`, { headers: H(), data: { clientPoNumber: 'CHANGED', lines: [] } });
  rec('N-oc-issued-immutable', mod.status() >= 400 && mod.status() < 500 ? 'PASS' : 'FAIL', `PUT on an issued OC -> ${mod.status()} ${(await mod.text()).slice(0, 120)}`);
  const del = await ctx.delete(`${API}/api/spare-part-order-confirmations/${ocId}`, { headers: H() });
  rec('N-oc-issued-delete', del.status() >= 400 && del.status() < 500 ? 'PASS' : 'FAIL', `DELETE an issued OC -> ${del.status()}`);
});

// ---------------------------------------------------------------------------------------------------------------- 5. API
test('A1 API contract for the new behaviour', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const q = (await api.create('TwoYearOperating')).body;
  const keys = ['quotationBasis', 'isCustomised', 'qtyFactorPercent', 'selectionScope', 'isConsolidated', 'isMultiProject', 'includedProjects', 'remarks'];
  rec('A-quote-fields', keys.every(k => k in q) ? 'PASS' : 'FAIL', `missing fields: ${keys.filter(k => !(k in q)).join(',') || 'none'}`);
  const list = (await api.list('?pageSize=200')).body.items as any[];
  rec('A-list-fields', ['quotationBasis', 'status', 'finalQuotationValue', 'createdByRole'].every(k => k in list[0]) ? 'PASS' : 'FAIL', Object.keys(list[0]).join(','));
  const legacy = list.filter(x => ['AllProjectSpareParts', 'Replacement', 'Critical', 'Strategic'].includes(x.quotationBasis));
  rec('A-legacy-rows', legacy.length ? 'OBSERVE' : 'PASS', `existing quotes still carrying a removed basis: ${legacy.length} (${[...new Set(legacy.map(x => x.quotationBasis))].join(',')}) - old data, not migrated`);
  const oc = await ctx.get(`${API}/api/spare-part-order-confirmations`, { headers: H() });
  rec('A-oc-list', oc.status() === 200 ? 'PASS' : 'FAIL', `GET order confirmations -> ${oc.status()}`);
  const pr = await ctx.get(`${API}/api/spare-part-quotes/pricing-rules`, { headers: {} });
  rec('A-noauth', pr.status() === 401 ? 'PASS' : 'FAIL', `pricing-rules without token -> ${pr.status()}`);
  if (ocId) {
    const ex = await ctx.get(`${API}/api/spare-part-order-confirmations/${ocId}/export`, { headers: H() });
    rec('A-oc-export-endpoint', 'OBSERVE', `GET .../${ocId}/export -> ${ex.status()} ${ex.headers()['content-type']}`);
  }
});

test('Z1 point 232 / 236 notes', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  rec('232-email', 'BLOCKED', 'email notification for a spare part quote: no mailbox/email API available to the automation, content and delivery cannot be verified');
  rec('236-system-rev-qty', 'BLOCKED', 'the PDF gives only the title ("Creating a new system rev - why is the qty different?") and screenshots; expected behaviour not defined in text');
});
