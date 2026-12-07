/**
 * Point 244: Order Confirmation PDF layout - the right side of the header is too crowded, move some info to the left.
 * Read-only: downloads the PDF of every ISSUED order confirmation (newest first, max P244_MAX, default 3), renders page 1 (pdf.js)
 * and measures header geometry with pdftotext -bbox-layout: how many header fields sit in the right column vs the left column.
 * Optional: P244_PDF=<abs path to the client's e-mail PDF> compares that file as well (no login needed for it).
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point244-oc-pdf-header-layout.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "244-VERDICT". Needs pdftotext on PATH.
 */
import { test, request as pwRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { API, openRoleSession } from './helpers';

const OUT = process.env.SHD ?? '.';
test.setTimeout(300_000);

const FIELDS = ['Contact', 'OC Number', 'Issue date', 'Quotation', 'Client PO', 'PO Date', 'Project', 'Basis', 'Delivery', 'Lead time'];

async function render(file: string, name: string, browser: any) {
  const b64 = fs.readFileSync(file).toString('base64');
  const c = await browser.newContext({ viewport: { width: 1000, height: 1400 } }); const p = await c.newPage();
  await p.setContent('<body style="margin:0;background:#888"><div id="pages"></div></body>');
  await p.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js' });
  await p.evaluate(async (data: string) => {
    const lib = (window as any).pdfjsLib;
    const wsrc = await (await fetch('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js')).text();
    lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([wsrc], { type: 'text/javascript' }));
    const doc = await lib.getDocument({ data: atob(data) }).promise;
    const page = await doc.getPage(1); const vp = page.getViewport({ scale: 1.6 });
    const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.id = 'pg1';
    document.getElementById('pages')!.appendChild(cv);
    await page.render({ canvasContext: cv.getContext('2d')!, viewport: vp }).promise;
  }, b64);
  await p.locator('#pg1').screenshot({ path: path.join(OUT, `${name}_p1.png`) });
  await c.close();
}

function analyse(name: string, file: string) {
  // pdftotext -layout keeps columns apart; a field whose label starts after column 50 is in the right-hand column
  const txt = execFileSync('pdftotext', ['-f', '1', '-l', '1', '-layout', file, '-'], { encoding: 'utf8', maxBuffer: 50_000_000 });
  const head = txt.split('\n').slice(0, txt.split('\n').findIndex(l => /TPS ID/.test(l)) || 40);
  const right: string[] = []; const left: string[] = [];
  for (const f of FIELDS) for (const l of head) {
    const re = new RegExp(f + ':', 'i'); const m = re.exec(l); if (!m) continue;
    (m.index > 50 ? right : left).push(f);
  }
  const rightLines = head.filter(l => l.length > 50 && l.slice(50).trim()).length;
  console.log(`244-${name} header fields RIGHT (${right.length}): ${right.join(', ') || '-'} | LEFT (${left.length}): ${left.join(', ') || '-'} | non-empty right-hand header lines: ${rightLines} | DELIVER TO block: ${/DELIVER TO/i.test(head.join('\n'))}`);
  return { right: right.length, left: left.length };
}

test('244 Order Confirmation PDF header layout', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  const results: Array<[string, { right: number; left: number }]> = [];
  if (process.env.P244_PDF) {
    const f = process.env.P244_PDF; await render(f, 'client-email', browser); results.push(['client-email', analyse('client-email', f)]);
  }
  const S = await openRoleSession(browser, 'superAdmin');
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  const H = { authorization: S.token };
  const list = await ctx.get(`${API}/api/spare-part-order-confirmations`, { headers: H });
  console.log(`244 list status ${list.status()}`);
  const body: any = await list.json().catch(() => ({}));
  const rows: any[] = Array.isArray(body) ? body : (body.items ?? body.content ?? body.data ?? []);
  console.log(`244 order confirmations: ${rows.length}; sample keys ${Object.keys(rows[0] ?? {}).join(',')}`);
  const issued = rows.filter(r => /issued/i.test(r.status ?? '')).sort((a, b) => (b.orderConfirmationId ?? 0) - (a.orderConfirmationId ?? 0)).slice(0, parseInt(process.env.P244_MAX ?? '3'));
  for (const r of issued) {
    const resp = await ctx.get(`${API}/api/spare-part-order-confirmations/${r.orderConfirmationId}/pdf`, { headers: H });
    console.log(`244 OC id ${r.orderConfirmationId} ${r.ocNumber} pdf status ${resp.status()}`);
    if (resp.status() !== 200) continue;
    const f = path.join(OUT, `OC-${r.orderConfirmationId}.pdf`); fs.writeFileSync(f, await resp.body());
    await render(f, `OC-${r.orderConfirmationId}`, browser); results.push([`OC-${r.orderConfirmationId}`, analyse(`OC-${r.orderConfirmationId}`, f)]);
  }
  await ctx.dispose(); await S.context.close();
  const worst = results.length ? Math.max(...results.map(r => r[1].right)) : -1;
  console.log(`244-VERDICT | PDFs checked ${results.length} | max header fields in right column ${worst} (client screenshot: 10) | files in ${OUT}`);
});
