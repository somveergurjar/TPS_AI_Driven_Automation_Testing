/**
 * Spare Part Quotes — the issued quotation PDF against the client's "SPARE PART QUOTE FORMAT (16 Sep 26)".
 * Master file: SQ-PDF-01…10. READ-ONLY: it downloads the PDF of an already issued quote (PQ1084 by default, override with SQ_PDF_QUOTE)
 * and reads its text with `pdftotext -raw` (poppler; spec skips when the tool is missing). Nothing is issued or changed.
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
  }
  await ctx.dispose(); await s.context.close();
});

test.beforeEach(() => { test.skip(!pdfOk, 'no issued quote or pdftotext not installed'); });

test('SQ-PDF-01a the PDF is a one-page-or-more document with the TPS logo header and the customer address block', async () => {
  expect(flat).toContain('ROGGER CLIFF');
  expect(flat).toContain('TRINITY BUSINESS PARK, 308-309, MADHUVAN CIR, ADAJAN GAM');
  expect(flat).toContain('TPS PTE LTD');
});

test('SQ-PDF-01b header block: Email, Date, Expiry (DD Mon YYYY, one month after Date), Quote Number', async () => {
  const date = /Date:\s+(\d{2} [A-Z][a-z]{2} \d{4})/.exec(flat)?.[1];
  const exp = /Expiry:\s+(\d{2} [A-Z][a-z]{2} \d{4})/.exec(flat)?.[1];
  expect(date, 'Date line').toBeTruthy(); expect(exp, 'Expiry line').toBeTruthy();
  const d = new Date(date + ' UTC'), e = new Date(exp + ' UTC'); const plus = new Date(d); plus.setUTCMonth(plus.getUTCMonth() + 1);
  expect(e.toISOString().slice(0, 10)).toBe(plus.toISOString().slice(0, 10));
  expect(flat).toMatch(new RegExp(`Quote Number:\\s+2609-01-${quote.quoteNumber}\\b`));
  expect(flat).toContain('Email:');
});

test('SQ-PDF-01c document title is "PART QUOTE" as in the client format', async () => {
  test.fail(true, 'F-SQ-23 title is "SPARE PART QUOTATION"; quote number has no P prefix/revision; P&ID heading lacks the revision (client sample: "P&ID 2604-01-P01-R00 NEW MIXING SYSTEM")');
  expect(flat).toMatch(/^\s*PART QUOTE/m);
});

test('SQ-PDF-01d the TPS e-mail in the header is complete', async () => {
  test.fail(true, 'F-SQ-25 the e-mail is cut at the page edge ("somveer@mail.megamindstech"), and it is the creator\'s address, not a TPS sales contact (sample: claus.siegaard@tps.ltd) — Q-SQ-35');
  expect(flat, `PDF should print the whole address ${quote.createdByEmail}`).toContain(quote.createdByEmail);
});

test('SQ-PDF-02a the column set is present', async () => {
  for (const c of ['TPS ID', 'DESCRIPTION', 'QTY', 'LIST PRICE/UNIT', 'DISCOUNT', 'NET PRICE/UNIT', 'NET VALUE']) expect(flat, c).toContain(c);
});

test('SQ-PDF-02b column headings do not run into each other', async () => {
  test.fail(true, 'F-SQ-26 "LIST PRICE/UNITDISCOUNT" and "NET PRICE/UNITNET VALUE" overlap in the header row; the final line reads "FINAL QUOTATION VALUE EUR EUR 1,351.00"');
  expect(flat).not.toMatch(/UNITDISCOUNT|UNITNET/);
  expect(flat).not.toMatch(/VALUE EUR\s+EUR/);
});

test('SQ-PDF-03 lines are grouped under "P&ID <number>-R<nn> <title>"', async () => {
  test.fail(true, 'F-SQ-23 heading is "P&ID 2609-01-P21 — SQ SEED A 772301" (no revision, em dash)');
  expect(flat).toMatch(/P&ID 2609-01-P21-R\d{2} /);
});

test('SQ-PDF-04a every line shows TPS ID, supplier part number, description, net weight and (when known) HS code', async () => {
  for (const g of quote.pidGroups) for (const l of g.lines) {
    expect(flat, l.tpsId).toContain(l.tpsId); expect(flat).toContain(l.supplierPartNo); expect(flat).toContain(l.description);
    if (l.netWeightKg != null) expect(flat).toMatch(/NET WEIGHT \(KG\): [\d.]+/);
    if (l.hsCode) expect(flat).toContain(`HS CODE: ${l.hsCode}`);
  }
});

test('SQ-PDF-04b every line shows its equipment TAG (sample: "TAG: A1-U1-PU-01; A1-U1-PU-02")', async () => {
  test.fail(true, 'F-SQ-27 no TAG line: quote lines carry tags = null although the equipment has tag 010-ABV10 (Project → P&ID → Equipment Tag → Spare Part relationship is not carried into the quote, R-35)');
  expect(flat).toMatch(/TAG: \S+/);
});

test('SQ-PDF-05 quantities, list/net prices and net values match the quote data to the cent', async () => {
  for (const g of quote.pidGroups) for (const l of g.lines) {
    const row = new RegExp(`${l.qty}\\s+${l.listPricePerUnit.toFixed(2)}\\s+${l.discountPercent.toFixed(2)}%\\s+${l.netPricePerUnit.toFixed(2)}\\s+${l.netValue.toFixed(2)}`);
    expect(flat, `${l.tpsId} row`).toMatch(row);
  }
});

test('SQ-PDF-06 totals block: subtotal, after-discount, OTHER CHARGES at the END, FINAL QUOTATION VALUE — arithmetic equals the quote', async () => {
  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  expect(flat).toContain(`SPARE PARTS SUBTOTAL (BEFORE DISCOUNT) EUR ${fmt(quote.sparePartsSubtotal)}`);
  expect(flat).toContain(`SPARE PARTS TOTAL (AFTER DISCOUNT) EUR ${fmt(quote.sparePartsTotalAfterDiscount)}`);
  expect(flat).toContain('OTHER CHARGES');
  for (const c of quote.chargeLines) expect(flat).toContain(`${c.description.toUpperCase()} EUR ${fmt(c.totalCharge)}`);
  expect(flat).toContain(fmt(quote.finalQuotationValue));
  // charges come after the parts, not before (client request 15 Oct)
  expect(flat.indexOf('OTHER CHARGES')).toBeGreaterThan(flat.indexOf('SPARE PARTS TOTAL (AFTER DISCOUNT)'));
  expect(flat).not.toMatch(/HOURS/i);                                          // Hours removed
  if (quote.discountAmount === 0) expect(flat).not.toMatch(/LESS SPECIAL DISCOUNT/);   // TPS-created quote: no DIY discount line
});

test('SQ-PDF-07a TERMS block is present with the agreed lines', async () => {
  expect(flat).toContain('TERMS');
  for (const t of ['100% VIA BANK TRANSFER AT ORDER.', 'EXCLUSIVE OF ANY TAXES.', 'EXW SUPPLIER AND IN EUR.', 'DELIVERY TIMES AS PER MANUFACTURE.', 'FREIGHT COST TO BE ADVISED AND PAID AFTER ORDER AND BEFORE SHIPPING.']) expect(flat, t).toContain(t);
});

test('SQ-PDF-07b the two footer lines (computer-generated notice, UEN and registered office) are on the page', async () => {
  test.fail(true, 'F-SQ-24 the PDF has no footer: "THIS IS A COMPUTER-GENERATED DOCUMENT ISSUED VIA TPS LIVEACCESS AND IS VALID WITHOUT SIGNATURE." / "COMPANY REGISTRATION NO: UEN 201930208G. REGISTERED OFFICE: 36 ROBINSON ROAD …" are missing');
  expect(flat).toContain('COMPUTER-GENERATED DOCUMENT');
  expect(flat).toContain('UEN 201930208G');
});

test('SQ-PDF-09 address block does not repeat city and state', async () => {
  test.fail(true, 'F-SQ-23b address block repeats "SURAT / GUJARAT" below "ADAJAN, SURAT, GUJARAT 395009" and shows a second postal code (09876 vs 395009) — client record data; confirm which fields the block should print');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  expect(lines.filter(l => l === 'SURAT').length).toBe(0);
});
