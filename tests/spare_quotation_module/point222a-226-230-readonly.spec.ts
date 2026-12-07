/**
 * Points 222a (thousands comma in the quotation register), 226 (PDF header/logo checklist), 230 (no orphan P&ID heading at page bottom).
 * READ-ONLY: creates nothing, issues nothing. Uses the already-issued quotes and issued OCs on 2609-01 (newest first, max PQ_MAX, default 4).
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point222a-226-230-readonly.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "RES |" lines and "222a-226-230-VERDICT". Needs pdftotext. Screenshots/PDFs go to SHD.
 */
import { test, request as pwRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { API, openRoleSession, openSpareQuotes } from './helpers';
import { flat } from '../support/scratch';

const OUT = process.env.SHD ?? '.';
test.setTimeout(400_000);
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toUpperCase();
const txtOf = (f: string) => execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8', maxBuffer: 50_000_000 });
const res = (id: string, v: string, n: string) => console.log(`RES | ${id} | ${v} | ${n.slice(0, 600)}`);

function orphans(txt: string) {
  const pages = txt.split('\f').filter(s => s.trim());
  const bad = pages.slice(0, -1).filter(pg => {
    const body = pg.split('\n').map(s => s.trim()).filter(Boolean).filter(s => !/Company Registration|Generated through|SINGAPORE, 06877|Page \d+ of|Registered Office/i.test(s));
    return /^P&ID /.test(body[body.length - 1] ?? '');
  });
  return { pages: pages.length, bad: bad.length };
}

test('222a / 226 / 230 read-only', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  const S = await openRoleSession(browser, 'superAdmin'); const p = S.page;
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const H = { authorization: S.token };
  let fails = 0; const F = (c: boolean) => { if (!c) fails++; return c ? 'PASS' : 'FAIL'; };

  // ---- 222a UI + API: thousands comma on money in the register
  await openSpareQuotes(p, 'Quotations');
  await p.waitForFunction(() => !/Loading.../.test(document.querySelector('main')?.textContent ?? '') && /EUR/.test(document.querySelector('main')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => {});
  const t = flat(await p.locator('main').first().innerText());
  const vals = [...t.matchAll(/EUR\s([\d,]+\.\d{2})/g)].map(m => m[1]);
  const big = vals.filter(v => parseFloat(v.replace(/,/g, '')) >= 1000);
  const rawBig = vals.filter(v => parseFloat(v.replace(/,/g, '')) >= 1000 && !/^\d{1,3}(,\d{3})+\.\d{2}$/.test(v));
  res('222a-register-ui', F(big.length > 0 && rawBig.length === 0), `values>=1000 shown: ${big.length}; without comma: ${rawBig.join(',') || 'none'}; sample ${[...new Set(big)].slice(0, 5).join(', ')}`);
  await p.screenshot({ path: path.join(OUT, '222a_register.png') });
  // 222a (added 18 Nov): the Value cell "EUR x,xxx.xx" must stay on one line
  const wrapped = await p.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll('main *').forEach(el => {
      if (el.children.length === 0 && /^EUR\s[\d,]+\.\d{2}\s*$/.test(el.textContent ?? '')) {
        const rg = document.createRange(); rg.selectNodeContents(el);
        const tops = new Set([...rg.getClientRects()].map(r => Math.round(r.top / 4)));
        if (tops.size > 1) out.push((el.textContent ?? '').trim());
      }
    });
    return out;
  });
  res('222a-value-no-wrap', F(wrapped.length === 0), `wrapped Value cells: ${wrapped.length} ${wrapped.slice(0, 5).join(', ')}`);
  await openSpareQuotes(p, 'History');
  const o = flat(await p.locator('main').first().innerText());
  const ov = [...o.matchAll(/EUR\s([\d,]+\.\d{2})/g)].map(m => m[1]).filter(v => parseFloat(v.replace(/,/g, '')) >= 1000);
  res('222a-orders-ui', ov.length ? F(ov.every(v => /^\d{1,3}(,\d{3})+\.\d{2}$/.test(v))) : 'OBSERVE', `Orders list values>=1000: ${[...new Set(ov)].join(', ') || 'none'}`);

  // ---- 226 + 230 on issued quote PDFs
  const l = await ctx.get(`${API}/api/spare-part-quotes?pageSize=200`, { headers: H });
  const items: any[] = (await l.json()).items ?? [];
  const issued = items.filter(x => x.status === 'Issued').sort((a, b) => (b.sparePartQuoteRevisionId ?? b.id ?? 0) - (a.sparePartQuoteRevisionId ?? a.id ?? 0)).slice(0, parseInt(process.env.PQ_MAX ?? '4'));
  res('issued-quotes', 'OBSERVE', `list ${l.status()}, ${items.length} quotes, ${issued.length} issued picked: ${issued.map(x => x.quoteNumber).join(',')}; keys ${Object.keys(items[0] ?? {}).join(',')}`);
  for (const q of issued) {
    const rev = q.sparePartQuoteRevisionId ?? q.revisionId ?? q.id;
    const r = await ctx.get(`${API}/api/spare-part-quotes/${rev}/pdf`, { headers: H });
    if (r.status() !== 200) { res(`226-${q.quoteNumber}`, 'FAIL', `pdf status ${r.status()}`); fails++; continue; }
    const f = path.join(OUT, `${q.quoteNumber}.pdf`); fs.writeFileSync(f, await r.body());
    const txt = txtOf(f); const N = norm(txt);
    const chk: Array<[string, boolean]> = [
      ['TPS legal name', /TPS PTE LTD/.test(N)], ['TPS address', /6 ROBINSON ROAD/.test(N)], ['footer registration', /COMPANY REGISTRATION NO: UEN \d+\w*\. REGISTERED OFFICE/.test(N)],
      ['contact', /CLAUS\.SIEGAARD@TPS\.LTD/.test(N)], ['quote no + rev', new RegExp(`${q.quoteNumber} R\\d\\d`).test(N)], ['issue date', /ISSUE DATE:/.test(N)], ['expiry', /EXPIRY:/.test(N)],
      ['Page X of Y', /PAGE 1 OF \d+/.test(N)], ['Generated through LiveAccess by', /GENERATED THROUGH LIVEACCESS BY: .+, TPS ON/.test(N)], ['bill to', /BILL TO/.test(N)],
      ['project', /PROJECT: 2609-01/.test(N)], ['currency', /EUR/.test(N)], ['final value', /FINAL QUOTATION VALUE/.test(N)], ['freight excluded wording', /EXCLUDING FREIGHT, TAXES AND DUTIES|EXCL. FREIGHT/.test(N)],
    ];
    const miss = chk.filter(([, ok]) => !ok).map(([n]) => n);
    res(`226-postcode-${q.quoteNumber}`, F(/068877/.test(N) && !/\b06877\b/.test(N)), `client 19 Nov: postal code must be 068877; PDF has: ${[...new Set(N.match(/SINGAPORE,? 0\d{4,5}/g) ?? [])].join(' | ')}`);
    res(`226-freight-line-${q.quoteNumber}`, F(/\nFREIGHT\s+(TBA|EXCLUDED|[\d,.]+)/.test(txt)), `Totals need a Freight line with a value (TBA); got: ${(/\nFREIGHT[^\n]*/.exec(txt) ?? ['none'])[0].replace(/\s+/g, ' ')}`);
    const pageCount = txt.split('\f').filter((x: string) => x.trim()).length;
    res(`226-footer-every-page-${q.quoteNumber}`, F((txt.match(new RegExp(`${q.quoteNumber} R\\d+[^\\n]*Page \\d+ of`, 'g')) ?? []).length === pageCount), `quote number + revision in each of ${pageCount} page footers`);
    res(`226-header-${q.quoteNumber}`, F(miss.length === 0), miss.length ? `missing: ${miss.join(' | ')}` : `${chk.length} items present`);
    const od = orphans(txt);
    res(`230-orphan-${q.quoteNumber}`, F(od.bad === 0), `${od.pages} pages, stranded P&ID headings: ${od.bad}`);
    // logo: render page 1 and look at the pixel box of the top-right area is not text; save PNG for review
    const c = await browser.newContext({ viewport: { width: 1000, height: 1400 } }); const pg = await c.newPage();
    await pg.setContent('<body style="margin:0"></body>');
    await pg.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js' });
    await pg.evaluate(async (b64: string) => {
      const lib = (window as any).pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await (await fetch('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js')).text()], { type: 'text/javascript' }));
      const doc = await lib.getDocument({ data: atob(b64) }).promise; const page = await doc.getPage(1); const vp = page.getViewport({ scale: 1.5 });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.id = 'c'; document.body.appendChild(cv);
      await page.render({ canvasContext: cv.getContext('2d')!, viewport: vp }).promise;
    }, fs.readFileSync(f).toString('base64'));
    await pg.locator('#c').screenshot({ path: path.join(OUT, `${q.quoteNumber}_p1.png`) });
    // objective logo check: coloured (non-grey) pixels exist in the top-right 35% x 12% area (TPS orange dot)
    const logo = await pg.evaluate(() => { const cv = document.getElementById('c') as HTMLCanvasElement; const x0 = Math.floor(cv.width * .6), w = cv.width - x0, h = Math.floor(cv.height * .12);
      const d = cv.getContext('2d')!.getImageData(x0, 0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) n++; return n; });
    res(`226-logo-${q.quoteNumber}`, F(logo > 200), `coloured logo pixels in header top-right: ${logo}`);
    await c.close();
  }

  // ---- 226 on issued OC PDFs (+230)
  const oc = await ctx.get(`${API}/api/spare-part-order-confirmations`, { headers: H });
  const ocBody: any = await oc.json().catch(() => ({}));
  const ocRows: any[] = Array.isArray(ocBody) ? ocBody : (ocBody.items ?? ocBody.content ?? ocBody.data ?? []);
  const ocs = ocRows.filter(r => /issued/i.test(r.status ?? ''));
  res('oc-list', 'OBSERVE', `status ${oc.status()}, ${ocRows.length} OCs, ${ocs.length} issued`);
  for (const r of ocs.slice(0, 2)) {
    const rr = await ctx.get(`${API}/api/spare-part-order-confirmations/${r.orderConfirmationId}/pdf`, { headers: H });
    if (rr.status() !== 200) { res(`226-${r.ocNumber}`, 'FAIL', `pdf ${rr.status()}`); fails++; continue; }
    const f = path.join(OUT, `${r.ocNumber}.pdf`); fs.writeFileSync(f, await rr.body()); const txt = txtOf(f); const N = norm(txt);
    const need: Array<[string, boolean]> = [['OC number', new RegExp(r.ocNumber).test(N)], ['quotation ref', /QUOTATION:/.test(N)], ['client PO', /CLIENT PO:/.test(N)], ['PO date', /PO DATE:/.test(N)], ['issue date', /ISSUE DATE:/.test(N)], ['footer reg', /COMPANY REGISTRATION NO/.test(N)], ['Generated through', /GENERATED THROUGH LIVEACCESS BY/.test(N)], ['Page X of Y', /PAGE 1 OF \d+/.test(N)]];
    const miss = need.filter(([, ok]) => !ok).map(([n]) => n);
    res(`226-oc-${r.ocNumber}`, F(miss.length === 0), miss.length ? `missing: ${miss.join(' | ')}` : 'OC header items present');
    const od = orphans(txt); res(`230-oc-${r.ocNumber}`, F(od.bad === 0), `${od.pages} pages, stranded P&ID headings: ${od.bad}`);
  }
  console.log(`222a-226-230-VERDICT | failed checks: ${fails} | files in ${OUT}`);
  await ctx.dispose(); await S.context.close();
});
