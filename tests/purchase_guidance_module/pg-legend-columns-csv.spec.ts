// Purchase Guidance View on 2609-01: data integrity of the progress bar, legend counts, legend filters, every column (filter + sort),
// and Export CSV (unfiltered + per legend + per column filter) matched cell by cell against the listing, plus upper/lower case consistency.
// + a quick retest block for the open cards BC-PG-015, 034..038 (prints RETEST | card | FIXED / NOT FIXED).
// Read-only: no writes. Edit Purchase Data is covered by purchase-guidance-view.spec.ts.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-legend-columns-csv.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
import { test, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { apiAs } from '../support/api';
import { flat, OUT, shot, rec } from '../support/scratch';
import { P, PG_COLUMNS, chk, verdict, step, stepPage, openProject, openPgView, heads, loadAllRows, isUpper, colFilter, cellOf } from './setup';

type Grid = { hs: string[]; rows: { shown: string[]; raw: string[]; badge: string[] }[] };
const EMPTY = new Set(['', '-', '–', '—', '+ Add route', '+ ADD ROUTE']);
const norm = (s: string) => (EMPTY.has(flat(s ?? '')) ? '' : flat(s ?? ''));
const PRI_LABEL: Record<string, string> = { Purchased: 'Purchased', Overdue: 'Overdue', BuyNow: 'Buy Now', BuyNext: 'Buy Next', Later: 'Later', MissingInformation: 'Missing Information' };
const LEGEND = ['Purchased', 'Overdue', 'Buy Now', 'Buy Next', 'Later', 'Missing Information', 'Not yet assessed', 'Unallocated purchased'];

/** RFC-4180 CSV parser (quotes, doubled quotes, CRLF). */
function parseCsv(txt: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', q = false;
  if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(x => x !== ''));
}

/** Every loaded row: shown text (innerText, CSS text-transform applied) and raw text (textContent). PRIORITY = dot aria-label. */
/** Badges (Override / Master / System / Long lead / Review) are the text-[10px] chips: kept apart from the cell value. */
async function readGrid(page: Page, expect = 0): Promise<Grid> {
  for (let i = 0; i < 3; i++) { const n = await loadAllRows(page, 120); if (!expect || n >= expect) break; await page.waitForTimeout(2000); }
  const hs = await heads(page);
  const rows = await page.locator('tbody tr').evaluateAll(trs => trs.map((tr: any) => {
    const tds = Array.from(tr.querySelectorAll('td')) as any[];
    const shown: string[] = [], raw: string[] = [], badge: string[] = [];
    const sp = (s: string) => s.replace(/\s+/g, ' ').trim();
    tds.forEach((td, i) => {
      const dot = i === 0 ? td.querySelector('button[aria-label]') : null;
      const pri = dot ? String(dot.getAttribute('aria-label')).split(':')[0] : null;
      const chips = Array.from(td.querySelectorAll('[class*="text-[10px]"]')) as any[];
      badge.push(chips.map(c => sp(c.innerText || c.textContent || '')).join(' '));
      // shown value without chips: hide chips, read innerText (keeps CSS text-transform), restore
      chips.forEach(c => { c.dataset.pgdDisp = c.style.display; c.style.display = 'none'; });
      shown.push(pri ?? sp(td.innerText));
      chips.forEach(c => { c.style.display = c.dataset.pgdDisp ?? ''; });
      const clone = td.cloneNode(true); clone.querySelectorAll('[class*="text-[10px]"]').forEach((c: any) => c.remove());
      raw.push(pri ?? sp(clone.textContent ?? ''));
    });
    return { shown, raw, badge };
  }));
  return { hs, rows: rows.filter(r => r.shown.length > 3) };
}

async function exportCsv(page: Page, name: string): Promise<{ file: string; fname: string; rows: string[][] }> {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByRole('button', { name: 'Export CSV' }).click()]);
  const file = path.join(OUT, `pgd_${name.replace(/\W+/g, '_')}.csv`); await dl.saveAs(file);
  return { file, fname: dl.suggestedFilename(), rows: parseCsv(fs.readFileSync(file, 'utf8')) };
}

/** Row key: P&ID + TAG NO + TPS ID (multiset). */
const keyOf = (hs: string[], r: string[]) => ['P&ID', 'TAG NO', 'TPS ID'].map(h => norm(r[hs.indexOf(h)] ?? '').toUpperCase()).join('|');

/** Cell-by-cell compare of CSV vs listing. Returns a summary and records checks under id prefix. */
function compare(id: string, label: string, g: Grid, csv: string[][]) {
  const ch = csv[0] ?? [], body = csv.slice(1);
  chk(`${id}-count`, body.length === g.rows.length, `${label}: CSV rows ${body.length} vs listing rows ${g.rows.length}`);
  const gk = g.rows.map(r => keyOf(g.hs, r.shown)), ck = body.map(r => keyOf(ch, r));
  const gm = new Map<string, number[]>(); gk.forEach((k, i) => gm.set(k, [...(gm.get(k) ?? []), i]));
  const missingInCsv = gk.filter(k => !ck.includes(k)), extraInCsv = ck.filter(k => !gk.includes(k));
  chk(`${id}-rows`, !missingInCsv.length && !extraInCsv.length, `${label}: same row set (P&ID|TAG|TPS ID). missing in CSV ${missingInCsv.length} [${missingInCsv.slice(0, 3).join('; ')}], extra in CSV ${extraInCsv.length} [${extraInCsv.slice(0, 3).join('; ')}]`);
  const sameOrder = gk.length === ck.length && gk.every((k, i) => k === ck[i]);
  chk(`${id}-order`, sameOrder ? true : 'OBSERVE', `${label}: CSV row order ${sameOrder ? 'matches' : 'differs from'} the listing order`);
  const perCol: Record<string, { exact: number; caseOnly: number; diff: number; samples: string[]; caseSamples: string[] }> = {};
  const used = new Map<string, number>();
  body.forEach((cr, ci) => {
    const k = ck[ci]; const idxs = gm.get(k); if (!idxs) return;
    const n = used.get(k) ?? 0; used.set(k, n + 1); const gr = g.rows[idxs[Math.min(n, idxs.length - 1)]];
    for (const h of g.hs.filter(Boolean)) {
      const c = norm(cr[ch.indexOf(h)] ?? ''), u = norm(gr.shown[g.hs.indexOf(h)] ?? ''), raw = norm(gr.raw[g.hs.indexOf(h)] ?? '');
      const b = gr.badge[g.hs.indexOf(h)] ?? '';
      const pc = (perCol[h] ??= { exact: 0, caseOnly: 0, diff: 0, samples: [], caseSamples: [] });
      // PRIORITY is a dot (no visible text): compare its label case-insensitively; "12 WK (MASTER)" = "12 wk" + Master chip
      if (c === u || (h === 'PRIORITY' && c.toUpperCase() === u.toUpperCase()) || (b && u && c.toUpperCase() === `${u} (${b})`.toUpperCase())) pc.exact++;
      else if (c.toUpperCase() === u.toUpperCase() || c === raw) { pc.caseOnly++; if (pc.caseSamples.length < 2) pc.caseSamples.push(`UI "${u}" / CSV "${c}"`); }
      else { pc.diff++; if (pc.samples.length < 3) pc.samples.push(`${k}: UI "${u}" / CSV "${c}"`); }
    }
  });
  for (const [h, s] of Object.entries(perCol)) {
    chk(`${id}-val-${h}`, s.diff === 0, `${label} column ${h}: ${s.exact} exact, ${s.caseOnly} case-only, ${s.diff} different${s.samples.length ? ' e.g. ' + s.samples.join(' | ') : ''}`);
    if (s.caseOnly) chk(`${id}-case-${h}`, false, `${label} CASE MISMATCH column ${h}: listing shows upper case, CSV has another case in ${s.caseOnly} cells e.g. ${s.caseSamples.join(' | ')}`);
  }
  return { missingInCsv, extraInCsv };
}

async function clickLegend(page: Page, label: string) {
  const b = page.locator('[aria-label="Purchase progress"] button').filter({ hasText: new RegExp(`^\\W*${label}\\s*\\d+`, 'i') }).first();
  await b.click(); await page.waitForTimeout(2500); return b;
}
async function resetFilters(page: Page) { await page.getByRole('button', { name: 'Reset Filters' }).click(); await page.waitForTimeout(2000); }
async function filterInput(page: Page, col: string) { const hs = await heads(page); return page.locator('thead th').nth(hs.indexOf(col)).locator('input[placeholder="Filter..."]').first(); }

// tests run in parallel (each logs in on its own); all are read-only.

test('Purchase Guidance View: legend counts, column filters/sort, CSV vs listing, case consistency (2609-01)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(3_000_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const g = (await api.get(`/api/projects/${P}/purchase-guidance`)).body; const items: any[] = g?.items ?? []; const S = g?.summary ?? {};
  const unalloc: any[] = (await api.get(`/api/projects/${P}/equipment/unallocated-purchased`)).body ?? [];
  await openProject(page); await openPgView(page);
  const t0 = flat(await page.locator('main').innerText());
  await shot(page, 'pgd_00_view');

  // ---------------------------------------------------------------- 1. legend + progress values
  const ui: Record<string, number> = {};
  for (const l of LEGEND) { const m = t0.match(new RegExp(`${l} (\\d+)`, 'i')); ui[l] = m ? +m[1] : NaN; }
  await step('PGD-01', async () => {
    chk('PGD-01', LEGEND.every(l => !isNaN(ui[l])), `legend values: ${LEGEND.map(l => `${l}=${ui[l]}`).join(' | ')}`);
    const api_: Record<string, number> = { Purchased: S.purchased, Overdue: S.overdue, 'Buy Now': S.buyNow, 'Buy Next': S.buyNext, Later: S.later, 'Missing Information': S.missingInformation, 'Not yet assessed': S.notAssessed, 'Unallocated purchased': unalloc.length };
    for (const l of LEGEND) chk(`PGD-02-${l}`, ui[l] === api_[l], `legend ${l}: UI ${ui[l]} vs API ${api_[l]}`);
    const cnt = (f: (x: any) => boolean) => items.filter(f).length;
    const recount: Record<string, number> = Object.fromEntries(Object.entries(PRI_LABEL).map(([k, v]) => [v, cnt(x => x.priority === k)]));
    recount['Not yet assessed'] = cnt(x => (x.purchaseStatus ?? 'Not Assessed') === 'Not Assessed');
    for (const l of Object.keys(recount)) chk(`PGD-03-${l}`, ui[l] === recount[l], `legend ${l}: UI ${ui[l]} vs recount of ${items.length} API rows ${recount[l]}`);
    const six = ['Purchased', 'Overdue', 'Buy Now', 'Buy Next', 'Later', 'Missing Information'].reduce((a, l) => a + ui[l], 0);
    const m = t0.match(/Purchase progress (\d+(?:\.\d+)?)% purchased \((\d+) of (\d+)\)/i);
    chk('PGD-04', !!m && six === +m![3], `six priority buckets sum ${six} = progress total ${m?.[3]} (records header "${t0.match(/(\d+) records/)?.[1]}")`);
    if (m) {
      const exp = Math.round((+m[2] / +m[3]) * 1000) / 10;
      chk('PGD-05', +m[1] === exp && +m[2] === ui.Purchased, `progress ${m[1]}% (${m[2]} of ${m[3]}); expected ${exp}% and purchased = legend Purchased ${ui.Purchased}`);
    }
    chk('PGD-06', ui['Unallocated purchased'] <= ui.Purchased || ui['Unallocated purchased'] === 0 ? true : 'OBSERVE',
      `Unallocated purchased ${ui['Unallocated purchased']} vs Purchased ${ui.Purchased}: API list = ${unalloc.map(u => `${u.purchasedItemNo}/${u.tagNumber}/${u.disposition}`).join(', ')}`);
    // bar segment widths
    const segs = await page.locator('[aria-label="Purchase progress by priority"] button').evaluateAll(b => b.map((x: any) => ({ t: x.getAttribute('title'), w: parseFloat(x.style.width) })));
    const total = m ? +m[3] : 1;
    const bad = segs.filter(s => { const n = +(String(s.t).match(/: (\d+)/)?.[1] ?? 0); return Math.abs(s.w - (n * 100) / total) > 0.5; });
    const sum = segs.reduce((a, s) => a + s.w, 0);
    chk('PGD-07', !bad.length && Math.abs(sum - 100) < 0.2, `bar segments ${segs.map(s => `${s.t?.split(' —')[0]} ${s.w}%`).join(' | ')}; sum ${sum.toFixed(2)}%; off-ratio: ${bad.map(s => s.t?.split(' —')[0]).join(',') || 'none'}`);
    const zero = LEGEND.slice(0, 6).filter(l => ui[l] === 0 && segs.some(s => String(s.t).startsWith(l)));
    chk('PGD-08', !zero.length, `no bar segment drawn for zero buckets (${zero.join(',') || 'ok'})`);
  });

  // ---------------------------------------------------------------- 2. full listing vs API vs unfiltered CSV, headers + case
  let full: Grid = { hs: [], rows: [] };
  await step('PGD-10', async () => {
    full = await readGrid(page, items.length);
    const chips = new Set<string>(); full.rows.forEach(r => r.badge.forEach(b => b && b.split(' ').length <= 2 && chips.add(b)));
    chk('PGD-19', [...chips].every(isUpper) ? true : 'OBSERVE', `CASE: cell badges inside the upper-case table are mixed case: ${[...chips].join(', ')}`);
    chk('PGD-10', full.rows.length === items.length, `all rows loaded: listing ${full.rows.length} vs API ${items.length}`);
    const hs = full.hs.filter(Boolean);
    chk('PGD-11', JSON.stringify(hs) === JSON.stringify(PG_COLUMNS), `listing columns (${hs.length}) = spec list; missing ${PG_COLUMNS.filter(c => !hs.includes(c)).join(',') || 'none'}`);
    chk('PGD-12', hs.every(isUpper), `CASE: listing headers upper case`);
    const csv = await exportCsv(page, 'full');
    const ch = csv.rows[0];
    chk('PGD-13', /^purchase-guidance-.*\.csv$/i.test(csv.fname), `file name "${csv.fname}"`);
    chk('PGD-14', ch.every(isUpper), `CASE: CSV headers upper case; non-upper: ${ch.filter(h => !isUpper(h)).join(',') || 'none'}`);
    chk('PGD-15', hs.every((h, i) => ch[i] === h), `CSV headers in the same order as the listing; extra in CSV: ${ch.filter(h => !hs.includes(h)).join(',') || 'none'}; missing: ${hs.filter(h => !ch.includes(h)).join(',') || 'none'}`);
    compare('PGD-16', 'unfiltered', full, csv.rows);
    // empty cell markers: listing mixes "-" and "–"
    const marks = new Set<string>(); full.rows.forEach(r => r.shown.forEach(c => { if (['-', '–', '—'].includes(c)) marks.add(c); }));
    chk('PGD-17', marks.size <= 1, `listing uses one empty-cell marker; found ${[...marks].map(m => `"${m}" (U+${m.charCodeAt(0).toString(16).toUpperCase()})`).join(', ')}`);
    // raw (pre CSS) case of listing cells: values that are only upper because of CSS
    const cssOnly = full.hs.filter(Boolean).filter(h => full.rows.some(r => { const i = full.hs.indexOf(h); return norm(r.shown[i]) !== norm(r.raw[i]); }));
    chk('PGD-18', 'OBSERVE', `columns upper-cased only by CSS (DB/CSV keep mixed case): ${cssOnly.join(', ') || 'none'}`);
  });

  // ---------------------------------------------------------------- 3. legend filters: grid count, row correctness, filtered CSV
  for (const l of LEGEND) {
    await step(`PGD-20-${l}`, async () => {
      // (a) what a user sees: fresh view (only the first page loaded), click the legend, scroll
      await resetFilters(page); await clickLegend(page, l);
      const fresh = (await readGrid(page)).rows.length;
      const ft = flat(await page.locator('main').innerText());
      if (l !== 'Unallocated purchased') chk(`PGD-20a-${l}`, fresh === ui[l], `USER VIEW legend "${l}" on a fresh list: ${fresh} rows vs count ${ui[l]}; header "${ft.match(/(\d+ matching[^.]*?records|\d+ records)/i)?.[0]}"`);
      if (fresh !== ui[l]) await shot(page, `pgd_legend_fresh_${l.replace(/\W+/g, '_')}`);
      // (b) data check: load every row first, then click the legend
      await resetFilters(page); await readGrid(page, items.length); const b = await clickLegend(page, l);
      const pressed = await b.getAttribute('aria-pressed');
      const t = flat(await page.locator('main').innerText());
      await shot(page, `pgd_legend_${l.replace(/\W+/g, '_')}`);
      const gr = await readGrid(page);
      const emptyMsg = /no (matching )?(items|records|equipment|rows)|nothing/i.test(t);
      chk(`PGD-20-${l}`, gr.rows.length === ui[l], `legend "${l}" click: rows shown ${gr.rows.length} vs legend count ${ui[l]} (aria-pressed=${pressed}${ui[l] === 0 ? `, empty message ${emptyMsg}` : ''}); header: "${t.match(/(\d+ matching[^.]*?records|\d+ records)/i)?.[0]}"`);
      const pi = gr.hs.indexOf('PRIORITY'), si = gr.hs.indexOf('PURCHASE STATUS');
      const wrong = gr.rows.filter(r => {
        if (l === 'Not yet assessed') return !/^not assessed$/i.test(r.shown[si]);
        if (l === 'Unallocated purchased') return false;
        if (l === 'Purchased') return !/^purchased$/i.test(r.shown[si]) || r.shown[pi] !== 'Purchased';
        return r.shown[pi] !== l;
      });
      if (l !== 'Unallocated purchased') chk(`PGD-21-${l}`, !wrong.length, `every row under "${l}" belongs to it; wrong ${wrong.length} e.g. ${wrong.slice(0, 2).map(r => `${r.shown[gr.hs.indexOf('TAG NO')]}:${r.shown[pi]}/${r.shown[si]}`).join(', ')}`);
      else {
        const tags = gr.rows.map(r => r.shown[gr.hs.indexOf('TAG NO')]);
        chk('PGD-21-Unallocated purchased', gr.rows.length === unalloc.length, `unallocated view rows ${gr.rows.length} (${[...new Set(tags)].join(',')}) vs API list ${unalloc.length} (${[...new Set(unalloc.map(u => u.tagNumber))].join(',')}); page text: "${t.slice(t.search(/UNALLOCATED/i), t.search(/UNALLOCATED/i) + 300)}"`);
      }
      if (gr.rows.length || ui[l] === 0) {
        const csv = await exportCsv(page, `legend_${l}`);
        compare(`PGD-22-${l}`, `legend ${l}`, gr, csv.rows);
      }
      await resetFilters(page);
    });
  }


  // ---------------------------------------------------------------- 5. combined: legend + column filter + export
  await step('PGD-40', async () => {
    await resetFilters(page); full = await readGrid(page, items.length); await clickLegend(page, 'Missing Information');
    const inp = await filterInput(page, 'P&ID'); await inp.fill('P2'); await page.waitForTimeout(1800);
    const gr = await readGrid(page);
    const exp = full.rows.filter(r => r.shown[full.hs.indexOf('PRIORITY')] === 'Missing Information' && /P2/i.test(r.shown[full.hs.indexOf('P&ID')])).length;
    chk('PGD-40', gr.rows.length === exp, `legend Missing Information + P&ID filter "P2" (AND): rows ${gr.rows.length}, expected ${exp}`);
    const csv = await exportCsv(page, 'combined'); compare('PGD-41', 'legend + column filter', gr, csv.rows);
    await resetFilters(page);
    const after = flat(await page.locator('main').innerText());
    chk('PGD-42', /506 records|• \d+ records/i.test(after) && !(await inp.inputValue()), `Reset Filters clears legend + column filters`);
  });

  verdict('legend-columns-csv');
  await sa.close();
});

// ---------------------------------------------------------------- 4. every column: filter + sort, split over 4 parallel workers.
// Each worker loads the 506 rows once; filters are cleared (not Reset Filters) so the loaded rows stay.
const PARTS = 4;
for (let k = 0; k < PARTS; k++) {
  test(`Purchase Guidance View: column filters + sort, part ${k + 1}/${PARTS} (2609-01)`, { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
    test.setTimeout(1_800_000);
    const sa = await apiAs(browser, 'superAdmin'); const page = sa.page; stepPage(page);
    const items: any[] = (await sa.api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? [];
    await openProject(page); await openPgView(page);
    const full = await readGrid(page, items.length);
    chk(`PGD-29-part${k + 1}`, full.rows.length === items.length, `rows loaded ${full.rows.length} / ${items.length}`);
    const cols = full.hs.filter(Boolean); const mine = cols.filter((_, i) => i % PARTS === k);
    for (const col of mine) {
      await step(`PGD-30-${col}`, async () => {
        const ci = full.hs.indexOf(col);
        const inp = await filterInput(page, col);
        if (!(await inp.count())) { chk(`PGD-30-${col}`, col === 'PRIORITY' ? 'OBSERVE' : false, `column ${col}: no filter input`); return; }
        // value: most frequent non-empty displayed value, minority if one value covers all rows
        const freq = new Map<string, number>(); full.rows.forEach(r => { const v = norm(r.shown[ci]); if (v) freq.set(v, (freq.get(v) ?? 0) + 1); });
        const sorted = [...freq.entries()].sort((a, b) => a[1] - b[1]);
        const pick = sorted.find(([, n]) => n < full.rows.length) ?? sorted[0];
        if (!pick) { chk(`PGD-30-${col}`, 'OBSERVE', `column ${col}: every cell empty, filter not testable with data`); return; }
        const v = pick[0];
        const exp = full.rows.filter(r => norm(r.shown[ci]).toUpperCase().includes(v.toUpperCase())).length;
        await inp.fill(v.toLowerCase()); await page.waitForTimeout(1800);
        const gr = await readGrid(page);
        const ok = gr.rows.every(r => norm(r.shown[ci]).toUpperCase().includes(v.toUpperCase()));
        chk(`PGD-30-${col}`, ok && gr.rows.length === exp, `filter ${col} = "${v.toLowerCase()}" (typed lower case): rows ${gr.rows.length}, expected ${exp}; all rows match ${ok}`);
        if (col === 'TAG NO' || col === 'PURCHASE STATUS' || col === 'P&ID') {
          const csv = await exportCsv(page, `col_${col}`); compare(`PGD-31-${col}`, `column filter ${col}="${v}"`, gr, csv.rows);
        }
        await inp.fill('zzqx-no-such-value'); await page.waitForTimeout(1500);
        const none = await readGrid(page);
        chk(`PGD-32-${col}`, none.rows.length === 0, `filter ${col} with a non-existent value shows ${none.rows.length} rows; text: "${flat(await page.locator('tbody').innerText()).slice(0, 80)}"`);
        await inp.fill(''); await page.waitForTimeout(1200);
        // sort: click header twice, second order must be the reverse of the first
        const hb = page.locator('thead th').nth(ci).locator('button').first();
        const colVals = async () => (await readGrid(page, items.length)).rows.map(r => norm(r.shown[ci]));
        await hb.click(); await page.waitForTimeout(1500); const a1 = await colVals();
        await hb.click(); await page.waitForTimeout(1500); const a2 = await colVals();
        const rev = JSON.stringify([...a1].reverse()) === JSON.stringify(a2);
        const distinct = new Set(a1).size;
        chk(`PGD-33-${col}`, distinct <= 1 ? 'OBSERVE' : rev, `sort ${col}: 2nd click reverses 1st (${rev}); ${distinct} distinct values; first values ${a1.slice(0, 3).join(' / ')} → ${a2.slice(0, 3).join(' / ')}`);
      });
    }
    verdict(`columns-part${k + 1}`);
    await sa.close();
  });
}

// ---------------------------------------------------------------- retest of the open cards (artifact "Purchase Guidance issues")
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-legend-columns-csv.spec.ts -g "Retest" --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
// Each card prints "RESULT | RETEST-BC-PG-0xx | FIXED|NOT FIXED|CANNOT CHECK | evidence". Read-only (edit mode is opened, nothing is typed or saved).
function retest(card: string, fixed: boolean | null, note: string) {
  rec(`RETEST-${card}`, fixed === null ? 'CANNOT CHECK' : fixed ? 'FIXED' : 'NOT FIXED', flat(note).slice(0, 400));
  chk(card, fixed === null ? 'OBSERVE' : fixed, note);
}
test('Retest open cards BC-PG-015, 034..038 (2609-01)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const items: any[] = (await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? [];
  const purchased = items.filter(x => x.priority === 'Purchased').length;
  await openProject(page); await openPgView(page);

  // BC-PG-015: legend click on a fresh list (only the first page loaded) must show every matching row
  await step('BC-PG-015', async () => {
    const t0 = Date.now(); await clickLegend(page, 'Purchased');
    const first = await page.locator('tbody tr:has(td:nth-child(4))').count();
    const firstHead = flat(await page.locator('main').innerText()).match(/(\d+ matching[^.]*?records)/i)?.[0];
    let n = first; while (n !== purchased && Date.now() - t0 < 20000) { await page.waitForTimeout(1000); n = await page.locator('tbody tr:has(td:nth-child(4))').count(); }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    retest('BC-PG-015', first === purchased, `fresh list, click PURCHASED ${purchased}, no scrolling: ${first} rows at 2.5 s ("${firstHead}"); ${n === purchased ? `all ${n} shown after ${secs} s` : `still ${n} after 20 s`}`);
    if (n !== purchased) await shot(page, 'retest_015');
    await resetFilters(page);
  });

  // full grid once (used by 034 / 036)
  const full = await readGrid(page, items.length);
  const hs = full.hs; const tagI = hs.indexOf('TAG NO');

  // BC-PG-034: SHIP FROM in Export CSV = SHIP FROM on screen (incl. Master values)
  await step('BC-PG-034', async () => {
    const csv = await exportCsv(page, 'retest_full'); const ch = csv.rows[0]; const body = csv.rows.slice(1);
    const si = hs.indexOf('SHIP FROM'), ci = ch.indexOf('SHIP FROM'), cti = ch.indexOf('TAG NO');
    const shown = full.rows.filter(r => norm(r.shown[si])).map(r => ({ tag: r.shown[tagI], v: norm(r.shown[si]), b: r.badge[si] }));
    if (!shown.length) { retest('BC-PG-034', null, 'no row has a SHIP FROM on screen'); return; }
    const bad = shown.filter(x => !body.some(r => r[cti] === x.tag && norm(r[ci]).toUpperCase() === x.v.toUpperCase()));
    retest('BC-PG-034', bad.length === 0, `${shown.length} rows show a SHIP FROM (${shown.filter(x => /master/i.test(x.b)).length} from Master); missing/different in CSV: ${bad.length} ${bad.slice(0, 3).map(x => `${x.tag} "${x.v}"`).join(', ')}`);
  });

  // BC-PG-036: one empty-cell mark; badges upper case like the table
  await step('BC-PG-036', async () => {
    const marks = new Set<string>(); full.rows.forEach(r => r.raw.forEach(c => { if (['-', '–', '—'].includes(c)) marks.add(c); }));
    const chips = new Set<string>(); full.rows.forEach(r => r.badge.forEach(b => b && b.split(' ').forEach(w => w && chips.add(w))));
    const mixed = [...chips].filter(w => /[a-z]/.test(w));
    retest('BC-PG-036', marks.size <= 1 && mixed.length === 0, `empty marks: ${[...marks].map(m => `"${m}"`).join(' ') || 'none'}; mixed-case badge words: ${mixed.join(', ') || 'none'}`);
  });

  // BC-PG-038: filter with spaces around the tag finds it
  await step('BC-PG-038', async () => {
    const tag = full.rows.map(r => r.shown[tagI]).find(t => /^QPG2-ABV00/.test(t)) ?? full.rows[0].shown[tagI];
    await colFilter(page, 'TAG NO', `  ${tag}  `);
    const n = await page.locator('tbody tr', { hasText: tag }).count();
    retest('BC-PG-038', n >= 1, `TAG NO filter "  ${tag}  " (spaces around) → ${n} rows`);
    await colFilter(page, 'TAG NO', '');
  });

  // BC-PG-035: Export CSV while "Unallocated purchased" is on = the unallocated items
  await step('BC-PG-035', async () => {
    await resetFilters(page); await clickLegend(page, 'Unallocated purchased');
    const shownRows = await page.locator('tbody tr:has(td:nth-child(4))').count();
    const btn = page.getByRole('button', { name: 'Export CSV' });
    if (await btn.isDisabled().catch(() => false)) { retest('BC-PG-035', true, `Export CSV disabled in the Unallocated view (${shownRows} rows shown)`); return; }
    const csv = await exportCsv(page, 'retest_unallocated'); const n = csv.rows.length - 1;
    const pi = flat(csv.rows.map(r => r.join(',')).join(' ')).match(/PI-\d+/g)?.length ?? 0;
    retest('BC-PG-035', n === shownRows || pi >= shownRows, `view shows ${shownRows} unallocated items; CSV "${csv.fname}" has ${n} data rows, ${pi} PI- numbers`);
    await resetFilters(page);
  });

  // BC-PG-037: edit text box maxlength = API limit (Ship From / Ship To / Remarks)
  await step('BC-PG-037', async () => {
    const opts = (await api.get(`/api/projects/${P}/equipment/purchase/options`)).body;
    const limit = (k: string) => opts?.fields?.find((f: any) => f.key === k)?.maxLength;
    await page.getByRole('button', { name: 'Edit Purchase Data' }).click(); await page.getByText('Editing purchase data').waitFor({ timeout: 15000 });
    await loadAllRows(page, 120); await colFilter(page, 'TAG NO', 'QPG2-ABV007');
    const res: string[] = []; let ok = true;
    for (const [col, key] of [['SHIP FROM', 'shipFrom'], ['SHIP TO', 'shipTo'], ['REMARKS', 'remarks']] as const) {
      const c = await cellOf(page, 'QPG2-ABV007', col); await c.click(); const ml = await c.locator('input, textarea').first().getAttribute('maxlength').catch(() => null);
      res.push(`${col} box ${ml} / API ${limit(key)}`); if (String(ml) !== String(limit(key))) ok = false;
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    }
    retest('BC-PG-037', ok, res.join('; '));
  });

  verdict('retest-open-cards');
  await sa.close();
});
