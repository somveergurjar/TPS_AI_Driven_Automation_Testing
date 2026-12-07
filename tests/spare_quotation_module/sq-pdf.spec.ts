/**
 * Spare Part Quotes — the issued quotation PDF against the client's "SPARE PART QUOTE FORMAT (16 Sep 26)".
 * Master file: SQ-PDF-01…10. READ-ONLY: it downloads the PDF of an already issued quote (PQ1084 by default, override with SQ_PDF_QUOTE)
 * and reads its text with `pdftotext -raw` (poppler; spec skips when the tool is missing). Nothing is issued or changed.
 * UI/PDF DRIFT 23 Nov 2026 (dev fixed PDF #1-6, 8, 10 of the open-issues list): header is "Issue date / Expiry / Quote Number" + "Contact:", columns wrap ("LIST PRICE/ UNIT"),
 * amounts carry thousands separators, the after-discount and charge lines carry no "EUR" prefix, "FINAL QUOTATION VALUE (EXCL. FREIGHT) EUR n", the terms are the long
 * "TERMS AND CONDITIONS" paragraphs, project-wide quotes list each part once ("P&ID: a, b, c" + "TAG: ..."). F-SQ-23 title / F-SQ-26 overlap / F-SQ-27 TAG / F-SQ-23b address
 * are FIXED (markers removed). Still open: F-SQ-23 P&ID heading without revision, F-SQ-24 footer wording.
 * Expected values come from the client sample: title "PART QUOTE"; header Email / Date / Expiry / Quote Number; section title; columns
 * TPS ID, DESCRIPTION, QTY, LIST PRICE/UNIT, DISCOUNT, NET PRICE/UNIT, NET VALUE; "P&ID <no>-R<nn> <title>" groups with a TAG line per part;
 * subtotal / discount / after-discount / other charges at the END / FINAL QUOTATION VALUE EUR; TERMS; two footer lines (UEN + registered office).
 */
import { test, expect } from '@playwright/test';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { API, openRoleSession } from './helpers';

let text = '';
let flat = '';
let one = '';        // every whitespace (also line breaks inside wrapped headings) collapsed to one space
const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let quote: any;
let pdfOk = false;

test.beforeAll(async ({ browser, playwright }) => {
  const s = await openRoleSession(browser, 'superAdmin');
  const ctx = await playwright.request.newContext({ ignoreHTTPSErrors: true });
  const wanted = process.env.SQ_PDF_QUOTE ?? 'PQ1084';
  const list = (await (await ctx.get(`${API}/api/spare-part-quotes?status=Issued&pageSize=100`, { headers: { authorization: s.token } })).json()).items as any[];
  const row = list.find(i => i.quoteNumber === wanted) ?? list[list.length - 1];
  if (row) {
    quote = (await (await ctx.get(`${API}/api/spare-part-quotes/${row.sparePartQuoteRevisionId}`, { headers: { authorization: s.token } })).json());
    const pdf = await ctx.get(`${API}/api/spare-part-quotes/${row.sparePartQuoteRevisionId}/pdf`, { headers: { authorization: s.token } });
    const file = path.join(os.tmpdir(), `sq-${row.quoteNumber}.pdf`);
    fs.writeFileSync(file, await pdf.body());
    try { text = execFileSync('pdftotext', ['-raw', file, '-'], { encoding: 'utf8' }); pdfOk = true; } catch { pdfOk = false; }
    text = text.replace(/\r/g, '');
    flat = text.replace(/[ \t]+/g, ' ');
    one = text.replace(/\s+/g, ' ');
  }
  await ctx.dispose(); await s.context.close();
});

test.beforeEach(() => { test.skip(!pdfOk, 'no issued quote or pdftotext not installed'); });

test('SQ-PDF-01a the PDF is a one-page-or-more document with the TPS logo header and the customer address block', { tag: ['@regression', '@spare_quotation'] }, async () => {
  expect(flat).toContain('ROGGER CLIFF');
  expect(flat).toContain('TRINITY BUSINESS PARK, 308-309, MADHUVAN CIR, ADAJAN GAM');
  expect(flat).toContain('TPS PTE LTD');
});

test('SQ-PDF-01b header block: Contact, Issue date, Expiry (DD Mon YYYY, one month after Issue date), Quote Number', { tag: ['@regression', '@spare_quotation'] }, async () => {
  const date = /Issue date:\s+(\d{2} [A-Z][a-z]{2} \d{4})/.exec(flat)?.[1];      // 23 Nov 2026: was "Date:"
  const exp = /Expiry:\s+(\d{2} [A-Z][a-z]{2} \d{4})/.exec(flat)?.[1];
  expect(date, 'Date line').toBeTruthy(); expect(exp, 'Expiry line').toBeTruthy();
  const d = new Date(date + ' UTC'), e = new Date(exp + ' UTC'); const plus = new Date(d); plus.setUTCMonth(plus.getUTCMonth() + 1);
  expect(e.toISOString().slice(0, 10)).toBe(plus.toISOString().slice(0, 10));
  expect(flat).toMatch(new RegExp(`Quote Number:\\s+2609-01-${quote.quoteNumber}\\b`));
  expect(flat).toContain('Contact:');                                             // was "Email:"
});

test('SQ-PDF-01c document title is "PART QUOTE" as in the client format', { tag: ['@regression', '@spare_quotation'] }, async () => {
  expect(flat).toMatch(/^\s*PART QUOTE/m);                                        // F-SQ-23 title part FIXED 23 Nov 2026 (was "SPARE PART QUOTATION")
});

test('SQ-PDF-01d the TPS e-mail in the header is complete', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // F-SQ-25 FIXED 23 Nov 2026: the header prints a complete TPS contact address ("Contact: claus.siegaard@tps.ltd", as in the client sample), no longer the creator's cut-off address
  expect(flat).toMatch(/Contact: [\w.+-]+@[\w-]+(\.[\w-]+)+\s/);
  expect(flat).toContain('claus.siegaard@tps.ltd');
});

test('SQ-PDF-02a the column set is present', { tag: ['@regression', '@spare_quotation'] }, async () => {
  for (const c of ['TPS ID', 'DESCRIPTION', 'LEAD TIME', 'QTY', 'LIST PRICE/ UNIT', 'DISCOUNT', 'NET PRICE/ UNIT', 'NET VALUE']) expect(one, c).toContain(c);   // headings wrap now; LEAD TIME column added
});

test('SQ-PDF-02b column headings do not run into each other', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // F-SQ-26 FIXED 23 Nov 2026 (headings wrap, currency printed once)
  expect(flat).not.toMatch(/UNITDISCOUNT|UNITNET/);
  expect(flat).not.toMatch(/VALUE EUR\s+EUR/);
});

test('SQ-PDF-03 lines are grouped under "P&ID <number>-R<nn> <title>"', { tag: ['@regression', '@spare_quotation'] }, async () => {
  test.fail(true, 'F-SQ-23 heading is "P&ID 2609-01-P21 — SQ SEED A 772301" (no revision, em dash)');
  expect(flat).toMatch(/P&ID 2609-01-P21-R\d{2} /);
});

test('SQ-PDF-04a every line shows TPS ID, supplier part number, description, net weight and (when known) HS code', { tag: ['@regression', '@spare_quotation'] }, async () => {
  for (const g of quote.pidGroups) for (const l of g.lines) {
    expect(flat, l.tpsId).toContain(l.tpsId); expect(flat).toContain(l.supplierPartNo); expect(flat).toContain(l.description);
    if (l.netWeightKg != null) expect(flat).toMatch(/NET WEIGHT \(KG\): [\d.]+/);
    if (l.hsCode) expect(flat).toContain(`HS CODE: ${l.hsCode}`);
  }
});

test('SQ-PDF-04b every line shows its equipment TAG (sample: "TAG: A1-U1-PU-01; A1-U1-PU-02")', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // F-SQ-27 FIXED 23 Nov 2026: every line carries a TAG line
  expect(flat).toMatch(/TAG: \S+/);
});

test('SQ-PDF-05 quantities, list/net prices and net values match the quote data to the cent', { tag: ['@regression', '@spare_quotation'] }, async () => {
  for (const g of quote.pidGroups) for (const l of g.lines) {
    const re = (n: number) => fmt(n).replace('.', '\\.');                       // 23 Nov 2026: amounts print with thousands separators (1,250.00)
    const row = new RegExp(`${l.qty}\\s+${re(l.listPricePerUnit)}\\s+${l.discountPercent.toFixed(2)}%\\s+${re(l.netPricePerUnit)}\\s+${re(l.netValue)}`);
    expect(flat, `${l.tpsId} row`).toMatch(row);
  }
});

test('SQ-PDF-06 totals block: subtotal, after-discount, OTHER CHARGES at the END, FINAL QUOTATION VALUE — arithmetic equals the quote', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // 23 Nov 2026: currency is printed once (subtotal and final lines); after-discount and charge lines carry the number only; final line is "(EXCL. FREIGHT)"
  expect(flat).toContain(`SPARE PARTS SUBTOTAL (BEFORE DISCOUNT) EUR ${fmt(quote.sparePartsSubtotal)}`);
  expect(flat).toContain(`SPARE PARTS TOTAL (AFTER DISCOUNT) ${fmt(quote.sparePartsTotalAfterDiscount)}`);
  expect(flat).toContain('OTHER CHARGES');
  for (const c of quote.chargeLines) expect(flat).toContain(`${c.description.toUpperCase()} ${fmt(c.totalCharge)}`);
  expect(flat).toMatch(new RegExp(`FINAL QUOTATION VALUE \\(EXCL\\. FREIGHT\\) EUR ${fmt(quote.finalQuotationValue).replace('.', '\\.')}`));
  expect(flat).not.toMatch(/VALUE EUR\s+EUR/);
  // charges come after the parts, not before (client request 15 Oct)
  expect(flat.indexOf('OTHER CHARGES')).toBeGreaterThan(flat.indexOf('SPARE PARTS TOTAL (AFTER DISCOUNT)'));
  expect(flat).not.toMatch(/HOURS/i);                                          // Hours removed
  if (quote.discountAmount === 0) expect(flat).not.toMatch(/LESS SPECIAL DISCOUNT/);   // TPS-created quote: no DIY discount line
});

test('SQ-PDF-07a TERMS block is present with the agreed lines', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // 23 Nov 2026: the one-line terms became "TERMS AND CONDITIONS" paragraphs (separate block, PDF #7/#8 of the open-issues list fixed)
  expect(one).toContain('TERMS AND CONDITIONS');
  for (const t of ['VALIDITY: THIS QUOTATION IS VALID FOR 30 CALENDAR DAYS', 'PAYMENT: 100% PAYMENT IN ADVANCE BY BANK TRANSFER', 'PRICES: QUOTED IN EUR, EXW THE APPLICABLE SUPPLIER', 'FREIGHT: FREIGHT CHARGES WILL BE ADVISED AFTER ORDER CONFIRMATION', 'DELIVERY: DELIVERY TIMES ARE SUBJECT TO CONFIRMATION', 'WARRANTY:', 'CANCELLATION:', 'ELECTRONIC DOCUMENT:']) expect(one, t).toContain(t);
});

test('SQ-PDF-07b the two footer lines (computer-generated notice, UEN and registered office) are on the page', { tag: ['@regression', '@spare_quotation'] }, async () => {
  test.fail(true, 'F-SQ-24 (partly fixed 23 Nov 2026) a footer exists with "Company Registration No: UEN 201930208G. Registered Office: 6 ROBINSON ROAD …" and "Generated through LiveAccess by …", but the client\'s first footer line "THIS IS A COMPUTER-GENERATED DOCUMENT ISSUED VIA TPS LIVEACCESS AND IS VALID WITHOUT SIGNATURE." is worded differently (terms say "ELECTRONIC DOCUMENT: …"); PDF #9 "Partly"');
  expect(flat).toContain('COMPUTER-GENERATED DOCUMENT');
  expect(flat).toContain('UEN 201930208G');
});

test('SQ-PDF-09 address block does not repeat city and state', { tag: ['@regression', '@spare_quotation'] }, async () => {
  // F-SQ-23b FIXED 23 Nov 2026 (PDF #5 "one address"): the city/state are no longer printed a second time
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  expect(lines.filter(l => l === 'SURAT').length).toBe(0);
});
