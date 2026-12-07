/**
 * Extras for points 222a / 226 / 230: (1) header-vs-footer capitalisation in quote + OC PDFs, (2) what a CLIENT user sees (register commas, no-wrap, own quote PDF),
 * (3) Value cell at narrow widths (1280 / 1024 / 768 / 390). READ-ONLY.
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point222a-226-230-extras.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "X |" lines and "EXTRAS-VERDICT".
 */
import { test, request as pwRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { API, openRoleSession, openSpareQuotes, hasCreds } from './helpers';
import { flat } from '../support/scratch';

const OUT = process.env.SHD ?? '.';
test.setTimeout(500_000);
const out = (id: string, v: string, n: string) => console.log(`X | ${id} | ${v} | ${n.slice(0, 700)}`);
const txtOf = (f: string) => execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8', maxBuffer: 50_000_000 });
const isUpper = (s: string) => s === s.toUpperCase();

/** Case style of the TPS address lines in the header (first block) vs the footer line. */
function caseReport(txt: string) {
  const lines = txt.split('\n');
  const hdr = lines.filter(l => /ROBINSON ROAD|CITY HOUSE|^\s*SINGAPORE/i.test(l) && !/Registered Office/i.test(l)).slice(0, 4).map(l => l.trim().replace(/\s{2,}.*/, ''));
  const ftr = lines.filter(l => /Registered Office|Company Registration|Generated through/i.test(l)).slice(0, 3).map(l => l.trim());
  const hdrCase = hdr.length ? (hdr.every(isUpper) ? 'ALL CAPS' : 'mixed') : 'n/a';
  const ftrAddr = ftr.find(l => /Registered Office/i.test(l)) ?? '';
  const addrPart = ftrAddr.replace(/^.*Registered Office:\s*/i, '');
  const ftrCase = isUpper(addrPart) ? 'ALL CAPS' : 'mixed (mixes caps address with Title-case words)';
  return { hdr, ftr, hdrCase, ftrCase, consistent: hdrCase === 'ALL CAPS' && ftrCase === 'ALL CAPS' };
}

test('X1 header vs footer capitalisation (quote + OC PDFs)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  const S = await openRoleSession(browser, 'superAdmin'); const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const H = { authorization: S.token };
  const items: any[] = (await (await ctx.get(`${API}/api/spare-part-quotes?pageSize=200`, { headers: H })).json()).items ?? [];
  const q = items.filter(x => x.status === 'Issued').sort((a, b) => b.sparePartQuoteRevisionId - a.sparePartQuoteRevisionId)[0];
  const docs: Array<[string, string]> = [];
  if (q) { const r = await ctx.get(`${API}/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/pdf`, { headers: H }); const f = path.join(OUT, `X1_${q.quoteNumber}.pdf`); fs.writeFileSync(f, await r.body()); docs.push([q.quoteNumber, f]); }
  const ob: any = await (await ctx.get(`${API}/api/spare-part-order-confirmations`, { headers: H })).json(); const rows: any[] = Array.isArray(ob) ? ob : (ob.items ?? []);
  const oc = rows.find(r => /issued/i.test(r.status ?? ''));
  if (oc) { const r = await ctx.get(`${API}/api/spare-part-order-confirmations/${oc.orderConfirmationId}/pdf`, { headers: H }); const f = path.join(OUT, `X1_${oc.ocNumber}.pdf`); fs.writeFileSync(f, await r.body()); docs.push([oc.ocNumber, f]); }
  for (const [name, f] of docs) {
    const c = caseReport(txtOf(f));
    out(`226-caps-${name}`, c.consistent ? 'PASS' : 'FAIL', `header address: ${c.hdrCase} [${c.hdr.join(' / ')}] | footer: ${c.ftrCase} [${c.ftr[0] ?? ''}]`);
  }
  await ctx.dispose(); await S.context.close();
});

test('X2 client login view', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.skip(!hasCreds('clientAdmin'), 'no client credentials');
  const C = await openRoleSession(browser, 'clientAdmin'); const p = C.page; const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const H = { authorization: C.token };
  const l = await ctx.get(`${API}/api/spare-part-quotes?pageSize=200`, { headers: H }); const items: any[] = (await l.json()).items ?? [];
  out('client-list', 'OBSERVE', `status ${l.status()}, ${items.length} quotes; statuses ${[...new Set(items.map(x => x.status))].join(',')}; projects ${[...new Set(items.map(x => x.projectNumber))].join(',')}`);
  const side = flat(await p.locator('aside, nav').first().innerText()); out('client-menu', 'OBSERVE', side.slice(0, 300));
  const side2 = p.locator('aside, nav').first();
  await side2.getByText(/Spare Parts|Get Quote|Spare Quotes/).first().click().catch(() => {}); await p.waitForTimeout(800);
  await side2.getByText(/My Quotes|Quotations/).first().click().catch(() => {}); await p.waitForTimeout(3500);
  await p.screenshot({ path: path.join(OUT, 'X2_client_register.png') });
  const t = flat(await p.locator('main').first().innerText());
  const vals = [...t.matchAll(/EUR\s([\d,]+\.\d{2})/g)].map(m => m[1]); const big = vals.filter(v => parseFloat(v.replace(/,/g, '')) >= 1000);
  out('222a-client-comma', big.length ? (big.every(v => /^\d{1,3}(,\d{3})+\.\d{2}$/.test(v)) ? 'PASS' : 'FAIL') : 'OBSERVE', `client sees ${vals.length} EUR values, ${big.length} >= 1000: ${[...new Set(big)].slice(0, 4).join(', ') || 'none to judge'}`);
  const wrapped = await p.evaluate(() => { const o: string[] = []; document.querySelectorAll('main *').forEach(el => { if (el.children.length === 0 && /^EUR\s[\d,]+\.\d{2}\s*$/.test(el.textContent ?? '')) { const rg = document.createRange(); rg.selectNodeContents(el); if (new Set([...rg.getClientRects()].map(r => Math.round(r.top / 4))).size > 1) o.push(el.textContent!.trim()); } }); return o; });
  out('222a-client-no-wrap', vals.length ? (wrapped.length ? 'FAIL' : 'PASS') : 'OBSERVE', `wrapped: ${wrapped.length}`);
  const issued = items.filter(x => x.status === 'Issued')[0];
  if (issued) {
    const r = await ctx.get(`${API}/api/spare-part-quotes/${issued.sparePartQuoteRevisionId}/pdf`, { headers: H }); out('client-pdf-status', 'OBSERVE', `${issued.quoteNumber} pdf -> ${r.status()}`);
    if (r.status() === 200) {
      const f = path.join(OUT, `X2_client_${issued.quoteNumber}.pdf`); fs.writeFileSync(f, await r.body()); const N = txtOf(f);
      out('226-client-postcode', /068877/.test(N) && !/\b06877\b/.test(N) ? 'PASS' : 'FAIL', `postal in client-generated/visible PDF: ${[...new Set(N.match(/SINGAPORE,? 0\d{4,5}/gi) ?? [])].join(' | ')}`);
      const c = caseReport(N); out('226-client-caps', c.consistent ? 'PASS' : 'FAIL', `header ${c.hdrCase} / footer ${c.ftrCase}`);
      out('226-client-generated-by', /Generated through LiveAccess by: .+/i.test(N) ? 'PASS' : 'FAIL', (/Generated through LiveAccess by:[^\n]*/i.exec(N) ?? ['none'])[0]);
    }
  } else out('client-pdf', 'OBSERVE', 'client account has no issued quote to open (only sees its own project)');
  await ctx.dispose(); await C.context.close();
});

test('X3 Value cell at narrow widths', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  const S = await openRoleSession(browser, 'superAdmin'); const p = S.page;
  await openSpareQuotes(p, 'Quotations');
  await p.waitForFunction(() => !/Loading\.\.\./.test(document.querySelector('main')?.textContent ?? '') && /EUR/.test(document.querySelector('main')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => {});
  for (const w of [1280, 1024, 768, 390]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(900);
    const r = await p.evaluate(() => { let n = 0, wr = 0, clipped = 0; document.querySelectorAll('main *').forEach(el => { if (el.children.length === 0 && /^EUR\s[\d,]+\.\d{2}\s*$/.test(el.textContent ?? '')) { n++; const rg = document.createRange(); rg.selectNodeContents(el); if (new Set([...rg.getClientRects()].map(x => Math.round(x.top / 4))).size > 1) wr++; const b = el.getBoundingClientRect(); if (b.right > window.innerWidth + 1 && !el.closest('[class*=overflow]')) clipped++; } }); return { n, wr, clipped, hscroll: document.documentElement.scrollWidth > window.innerWidth + 1 }; });
    await p.screenshot({ path: path.join(OUT, `X3_register_${w}.png`) });
    out(`222a-width-${w}`, r.n === 0 ? 'OBSERVE' : (r.wr === 0 ? 'PASS' : 'FAIL'), `${r.n} Value cells, wrapped ${r.wr}, past viewport ${r.clipped}, page horizontal scroll ${r.hscroll}`);
  }
  await S.context.close();
  console.log('EXTRAS-VERDICT | see X | lines');
});
