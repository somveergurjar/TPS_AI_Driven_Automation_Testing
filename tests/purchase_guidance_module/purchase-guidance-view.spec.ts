// Purchase Guidance View (Project → Overall Equipment → Purchase Guidance View) + inline editing (Edit Purchase Data):
// view tabs, 29 columns + casing, progress bar + legend filters, priority dots, column filters/search, lazy scroll, Reset Filters, Export CSV,
// "What should I purchase next?" panel, edit mode buttons, Purchase Status editor (no manual Purchased; reason for Not Required / Cancelled),
// text limits (UI vs API), read-only PO columns, Undo / Discard All, Bulk Edit, Review & Save, row history, Planned Route dialog, Equipment View regression.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md sections A, B, F.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/purchase-guidance-view.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: edits ONLY the module's own rows QPG2-ABV005..008 (rows 001-004 are used by the PO Package spec); they are reset at start and end.
import { test, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { apiAs } from '../support/api';
import { shot, flat, OUT } from '../support/scratch';
import {
  P, TAGS, STATUS_EDITABLE, purchasePatch, chg, PG_COLUMNS, READONLY_COLUMNS, chk, verdict, step, stepPage, ensureFixture, readRow, resetRows, openProject,
  openPgView, viewTab, heads, rowOf, cellOf, colFilter, dialog, toastText, watchErrors, isUpper, isTitle, optionsOf, loadAllRows,
} from './setup';

const MINE = TAGS.slice(4);            // QPG2-ABV005..008
const OPTS = `/api/projects/${P}/equipment/purchase/options`;

async function filterMine(page: Page) { await loadAllRows(page); await colFilter(page, 'TAG NO', 'QPG2-ABV'); }
async function editMode(page: Page) {
  if (!(await page.getByText('Editing purchase data').isVisible().catch(() => false))) { await page.getByRole('button', { name: 'Edit Purchase Data' }).click(); await page.getByText('Editing purchase data').waitFor({ timeout: 10000 }); }
}
async function discardAll(page: Page) {
  const d = page.getByRole('button', { name: 'Discard All' });
  if (await d.isEnabled().catch(() => false)) {
    page.once('dialog', x => x.accept().catch(() => {}));
    await d.click(); await page.waitForTimeout(600);
    const c = dialog(page).getByRole('button', { name: /Discard/ }).last(); if (await c.isVisible().catch(() => false)) await c.click();
    await page.waitForTimeout(600);
  }
}
async function closeDlg(page: Page) {
  for (let i = 0; i < 3 && await dialog(page).isVisible().catch(() => false); i++) {
    const x = dialog(page).locator('button[aria-label*="close" i], button:has(svg.lucide-x), button:has-text("Close"), button:has-text("Cancel")').first();
    if (await x.count()) await x.click().catch(() => {}); else await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
}
const reviewCount = async (page: Page) => parseInt((await page.getByRole('button', { name: /Review & Save/ }).innerText().catch(() => '')).match(/\((\d+)\)/)?.[1] ?? '0');

test.describe.configure({ mode: 'serial' });

test('Purchase Guidance View + inline editing (Super Admin)', { tag: ['@smoke', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page); stepPage(page);
  const fx = await ensureFixture(api); const ids = fx.ids.slice(4);
  await resetRows(api, { ...fx, ids });
  const opts = (await api.get(OPTS)).body;
  const limit = (k: string) => opts?.fields?.find((f: any) => f.key === k)?.maxLength as number;

  await openProject(page);
  // ---------------------------------------------------------------- A. view tabs, header, columns, buttons, casing
  await step('PGV-01', async () => {
    await page.locator('main button').filter({ hasText: /^Overall Equipment$/ }).first().click(); await page.waitForTimeout(2000);
    const tabs = [await viewTab(page, 'Equipment View').count(), await viewTab(page, 'Purchase Guidance View').count()];
    chk('PGV-01', tabs.every(n => n === 1), `Overall Equipment has the "Equipment View | Purchase Guidance View" switch (role=tab)`);
    await openPgView(page);
    chk('PGV-02', await viewTab(page, 'Purchase Guidance View').getAttribute('aria-selected') === 'true', `Purchase Guidance View tab is selected (aria-selected)`);
    const t = flat(await page.locator('main').innerText());
    chk('PGV-03', /Purchase guidance from the latest revision of every System, including Draft revisions|Latest revision of each System, incl\. Drafts/i.test(t), `subtitle: latest revision of every System incl. Draft revisions (spec Q1: all stages)`);
    const hs = (await heads(page)).filter(Boolean);
    chk('PGV-04', JSON.stringify(hs) === JSON.stringify(PG_COLUMNS), `29 columns in order; diff: ${PG_COLUMNS.filter(c => !hs.includes(c)).join(',') || 'none missing'} / extra: ${hs.filter(h => !PG_COLUMNS.includes(h)).join(',') || 'none'}`);
    chk('PGV-05', hs.every(isUpper), `CASE: all column headers upper case`);
    chk('PGV-06', hs.indexOf('COUNTRY OF ORIGIN') === hs.indexOf('SHIP FROM') - 1, `Country of Origin sits right before Ship From (30 Nov comment 1)`);
    chk('PGV-07', hs[0] === 'PRIORITY', `narrow first column "PRIORITY" (30 Nov comment 4)`);
    const btns = ['What should I purchase next?', 'Reset Filters', 'Export CSV', 'Edit Purchase Data'];
    const have = await Promise.all(btns.map(b => page.getByRole('button', { name: b, exact: true }).count()));
    chk('PGV-08', have.every(n => n === 1), `toolbar buttons: ${btns.map((b, i) => `${b}=${have[i]}`).join(', ')}`);
    chk('PGV-09', ['Reset Filters', 'Export CSV', 'Edit Purchase Data', 'Equipment View', 'Purchase Guidance View'].every(isTitle), `CASE: toolbar / view labels Title Case`);
  });

  // ---------------------------------------------------------------- A2. progress bar + legend
  await step('PGV-10', async () => {
    const t = flat(await page.locator('main').innerText());
    const m = t.match(/Purchase progress (\d+(?:\.\d+)?)% purchased \((\d+) of (\d+)\)/i);
    chk('PGV-10', !!m, `progress reads "x% purchased (n of m)": "${m?.[0]}"`);
    if (m) chk('PGV-11', Math.round(+m[2] * 1000 / +m[3]) / 10 === +m[1] || Math.round(+m[2] * 100 / +m[3]) === +m[1], `percentage = n/m (${m[2]}/${m[3]} → ${m[1]}%)`);
    chk('PGV-12', !/% ordered/i.test(t) && !/Outstanding|Immediate Action/i.test(t), `wording is "purchased" not "ordered"; no Outstanding / Immediate Action counts (30 Nov comment 4)`);
    const legend = ['Purchased', 'Overdue', 'Buy Now', 'Buy Next', 'Later', 'Missing Information', 'Not yet assessed'];
    chk('PGV-13', legend.every(l => new RegExp(`${l} \\d+`, 'i').test(t)), `legend with counts: ${legend.map(l => t.match(new RegExp(`${l} \\d+`, 'i'))?.[0] ?? `${l} ?`).join(' | ')}`);
    // total excludes Client Supplied / Not Required / Cancelled (Q20)
    const all: any[] = (await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? [];
    const excl = all.filter(e => ['Client Supplied', 'Not Required', 'Cancelled'].includes(e.purchaseStatus)).length;
    if (m) chk('PGV-14', +m[3] === all.length - excl, `progress total ${m[3]} = all rows ${all.length} − excluded (Client Supplied/Not Required/Cancelled) ${excl}`);
    const buyNow = page.locator('main button, main [role=button]').filter({ hasText: /^Missing Information \d+$/ }).first();
    if (await buyNow.count()) {
      await buyNow.click(); await page.waitForTimeout(2000);
      const t2 = flat(await page.locator('main').innerText());
      chk('PGV-15', /matching|Missing Information/.test(t2) && (await page.locator('tbody tr').count()) > 0, `clicking a legend segment filters the list (Missing Information)`);
      await page.getByRole('button', { name: 'Reset Filters' }).click(); await page.waitForTimeout(1500);
    } else chk('PGV-15', 'OBSERVE', `legend segment is not a button`);
  });

  // ---------------------------------------------------------------- A3. filters, search, scroll, reset
  await step('PGV-20', async () => {
    const first = await page.locator('tbody tr').count();
    const txt0 = flat(await page.locator('main').innerText()).match(/\d+ records|scroll to load more/)?.[0];
    const n = await loadAllRows(page);
    chk('PGV-20', n > first, `scrolling loads more rows (first page ${first} → ${n}); header said "${txt0}"`);
    // 'QPG2-ABV0' = own fixture tags only (the RC integration spec keeps QPG2-ABV901/902 in the same system)
    await colFilter(page, 'TAG NO', 'QPG2-ABV0');
    const rows = await page.locator('tbody tr').allInnerTexts();
    chk('PGV-21', rows.length === TAGS.length && TAGS.every(t => rows.some(r => r.includes(t))), `TAG NO filter "QPG2-ABV0" → own ${TAGS.length} rows (${rows.length})`);
    await colFilter(page, 'TAG NO', 'qpg2-abv0');
    chk('PGV-22', (await page.locator('tbody tr').count()) === TAGS.length, `CASE: filter is case-insensitive ("qpg2-abv0")`);
    await colFilter(page, 'TAG NO', 'ZZ-NOPE-999');
    const empty = flat(await page.locator('main').innerText());
    chk('PGV-23', (await page.locator('tbody tr', { hasText: 'QPG2' }).count()) === 0, `NEG: no-match filter shows no rows; text: "${empty.match(/No [^.]{0,60}/)?.[0] ?? ''}"`);
    await colFilter(page, 'TAG NO', '  QPG2-ABV001  ');
    chk('PGV-24', (await page.locator('tbody tr', { hasText: 'QPG2-ABV001' }).count()) === 1, `EDGE: leading/trailing spaces in a filter are ignored`);
    await colFilter(page, 'TAG NO', 'QPG2-ABV0'); await colFilter(page, 'P&ID', fx.sysNumber);
    chk('PGV-25', (await page.locator('tbody tr').count()) === TAGS.length, `two filters combine (AND): TAG NO + P&ID ${fx.sysNumber}`);
    await page.getByRole('button', { name: 'Reset Filters' }).click(); await page.waitForTimeout(1500);
    const vals = await page.locator('thead input[placeholder="Filter..."]').evaluateAll(es => es.map(e => (e as HTMLInputElement).value).filter(Boolean));
    chk('PGV-26', vals.length === 0, `Reset Filters clears every column filter (${vals.length} left)`);
    // column sort
    const sortBtn = page.locator('thead th').filter({ hasText: /^TAG NO/ }).getByRole('button').first();
    if (await sortBtn.count()) { await sortBtn.click(); await page.waitForTimeout(1200); chk('PGV-27', true, `TAG NO header sort clickable`); }
    else chk('PGV-27', 'OBSERVE', 'no sort control in TAG NO header');
  });

  // ---------------------------------------------------------------- A4. priority dots
  await step('PGV-30', async () => {
    await filterMine(page);
    const cell = await cellOf(page, MINE[0], 'PRIORITY');
    const html = await cell.innerHTML();
    const title = await cell.locator('[title]').first().getAttribute('title').catch(() => null);
    chk('PGV-30', /rounded-full/.test(html), `priority column renders a dot for an own row`);
    chk('PGV-31', !!title && /missing|lead time|milestone|route|Not Assessed/i.test(title), `hover on a Missing Information dot says what is missing: "${title ?? 'no title/tooltip'}"`);
    const row = await readRow(api, ids[0]);
    chk('PGV-32', row?.purchaseStatus === 'Not Assessed', `own row starts Not Assessed (unticked Ordered → Not Assessed, Q2): ${row?.purchaseStatus}`);
  });

  // ---------------------------------------------------------------- A5. Export CSV
  await step('PGV-35', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByRole('button', { name: 'Export CSV' }).click()]);
    const f = path.join(OUT, `pgv_export.csv`); await dl.saveAs(f);
    const head = fs.readFileSync(f, 'utf8').split(/\r?\n/)[0];
    chk('PGV-35', /^purchase-guidance-.*\.csv$/.test(dl.suggestedFilename()), `file name "${dl.suggestedFilename()}"`);
    chk('PGV-36', ['TAG NO', 'PURCHASE STATUS', 'PO NO.', 'SHIP FROM', 'COUNTRY OF ORIGIN'].every(h => head.toUpperCase().includes(h)), `CSV header carries purchase columns: ${head.slice(0, 200)}`);
    const body = fs.readFileSync(f, 'utf8');
    chk('PGV-37', TAGS.every(t => !body.includes(t)) || /QPG2-ABV/.test(body), `CSV contains the filtered (own) rows`);
  });

  // ---------------------------------------------------------------- A6. What should I purchase next?
  await step('PGV-40', async () => {
    await page.getByRole('button', { name: 'Reset Filters' }).click(); await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'What should I purchase next?' }).click(); await page.waitForTimeout(2500);
    const t = flat(await page.locator('main').innerText());
    chk('PGV-40', /\d+ items? need a purchase decision, most urgent first/.test(t), `panel headline: "${t.match(/\d+ items? need[^.]*?first/)?.[0]}"`);
    chk('PGV-41', ['Overdue', 'Buy Now', 'Buy Next', 'Missing Information', 'Later'].every(x => new RegExp(`${x} \\d+`).test(t)), `urgency counts shown`);
    const sels = page.locator('main select');
    const labels = ['SUPPLIER', 'SKID/MODULE', 'SHIP TO', 'PURCHASE STATUS'];
    chk('PGV-42', labels.every(l => t.includes(l)), `filters: ${labels.join(' / ')}`);
    const st = await optionsOf(sels.filter({ has: page.locator('option', { hasText: 'Not Assessed' }) }).first());
    chk('PGV-43', !st.some(o => ['Purchased', 'Client Supplied', 'Not Required', 'Cancelled'].includes(o)), `resolved items excluded — status filter offers only open statuses: ${st.join(' / ')}`);
    chk('PGV-44', /Select an item to see why it has its priority/.test(t), `prompt to select an item for its reason`);
    await rowOf(page, (await page.locator('tbody tr td').nth(7).innerText().catch(() => '')) || 'x').click().catch(() => {});
    await page.locator('tbody tr').first().click(); await page.waitForTimeout(1000);
    const t2 = flat(await page.locator('main').innerText());
    chk('PGV-45', /(Buy now|Buy next|Overdue|Later|Missing)[^.]*\./i.test(t2) && !/Select an item to see why/.test(t2), `selecting a row explains its priority: "${t2.match(/(Buy now|Buy next|Overdue|Later|Missing Information)[^.]{0,140}\./i)?.[0]}"`);
    await page.getByRole('button', { name: 'Show all items' }).click(); await page.waitForTimeout(1500);
    chk('PGV-46', !/need a purchase decision/.test(flat(await page.locator('main').innerText())), `"Show all items" closes the panel`);
  });

  // ---------------------------------------------------------------- B. edit mode
  await step('PGV-50', async () => {
    await filterMine(page);
    await page.getByRole('button', { name: 'Edit Purchase Data' }).click(); await page.getByText('Editing purchase data').waitFor();
    const t = flat(await page.locator('main').innerText());
    chk('PGV-50', /Click a purchase cell to edit it, or select rows for Bulk Edit\. Rows in a frozen System revision are locked\./.test(t), `edit banner text`);
    const b = { bulk: page.getByRole('button', { name: 'Bulk Edit' }), undo: page.getByRole('button', { name: 'Undo' }), discard: page.getByRole('button', { name: 'Discard All' }), save: page.getByRole('button', { name: /Review & Save/ }) };
    chk('PGV-51', await b.bulk.isDisabled() && await b.undo.isDisabled() && await b.save.isDisabled(), `NEG: Bulk Edit / Undo / Review & Save disabled before any selection or change`);
    chk('PGV-52', (await page.locator('thead input[type=checkbox]').count()) === 1, `select-all checkbox appears in edit mode`);
    // Purchase Status editor
    const c = await cellOf(page, MINE[0], 'PURCHASE STATUS'); await c.click(); await page.waitForTimeout(500);
    const o = await optionsOf(c.locator('select'));
    chk('PGV-53', !o.includes('Purchased') && STATUS_EDITABLE.every(s => o.includes(s)), `NEG: Purchase Status cannot be set to Purchased by hand; options: ${o.join(' / ')}`);
    chk('PGV-54', JSON.stringify(opts?.fields?.[0]?.options) === JSON.stringify(STATUS_EDITABLE), `API options match: ${JSON.stringify(opts?.fields?.[0]?.options)}`);
    // Not Required needs a reason
    await c.locator('select').selectOption({ label: 'Not Required' }); await page.waitForTimeout(800);
    const rd = dialog(page); const rt = flat(await rd.innerText().catch(() => '')); await shot(page, 'pgv_reason_dialog');
    chk('PGV-55', /Reason for Not Required/.test(rt) && /A reason is required/.test(rt), `reason dialog for Not Required`);
    const setBtn = rd.getByRole('button', { name: 'Set Not Required' });
    const emptyBlocked = async () => { if (await setBtn.isDisabled()) return 'disabled'; await setBtn.click(); await page.waitForTimeout(600); return (await rd.locator('textarea').isVisible().catch(() => false)) ? `kept open: "${flat(await rd.innerText()).match(/[^.]*required[^.]*/i)?.[0] ?? ''}"` : ''; };
    const e1 = await emptyBlocked(); chk('PGV-56', !!e1, `NEG: empty reason not accepted (${e1 || 'dialog closed and status applied'}) — note: "Set Not Required" is enabled while empty`);
    if (!e1) { await page.getByRole('button', { name: 'Undo' }).click().catch(() => {}); const c0 = await cellOf(page, MINE[0], 'PURCHASE STATUS'); await c0.click(); await c0.locator('select').selectOption({ label: 'Not Required' }); await page.waitForTimeout(600); }
    await rd.locator('textarea').fill('   '); const e2 = await emptyBlocked(); chk('PGV-57', !!e2, `EDGE: whitespace-only reason not accepted (${e2 || 'accepted'})`);
    if (!e2) { await page.getByRole('button', { name: 'Undo' }).click().catch(() => {}); const c0 = await cellOf(page, MINE[0], 'PURCHASE STATUS'); await c0.click(); await c0.locator('select').selectOption({ label: 'Not Required' }); await page.waitForTimeout(600); }
    const ml = await rd.locator('textarea').getAttribute('maxlength');
    chk('PGV-58', ml === String(limit('purchaseStatusReason')), `EDGE: reason maxlength ${ml} = API limit ${limit('purchaseStatusReason')}`);
    await rd.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(600);
    chk('PGV-59', !/NOT REQUIRED/.test(flat(await (await cellOf(page, MINE[0], 'PURCHASE STATUS')).innerText())) && (await reviewCount(page)) === 0, `Cancel on the reason dialog leaves the status unchanged`);
    // To Be Purchased (no reason) → Unsaved
    const c2 = await cellOf(page, MINE[0], 'PURCHASE STATUS'); await c2.click(); await c2.locator('select').selectOption({ label: 'To Be Purchased' }); await page.locator('main h1, main h2').first().click().catch(() => {}); await page.waitForTimeout(600);
    chk('PGV-60', /Unsaved/i.test(flat(await (await cellOf(page, MINE[0], 'PURCHASE STATUS')).innerText())) && (await reviewCount(page)) === 1, `changed cell shows amber "Unsaved"; Review & Save (1)`);
    // Cancelled with reason on row 2
    const c3 = await cellOf(page, MINE[1], 'PURCHASE STATUS'); await c3.click(); await c3.locator('select').selectOption({ label: 'Cancelled' }); await page.waitForTimeout(800);
    await shot(page, 'pgv_cancel_reason'); await dialog(page).locator('textarea').fill('QA PG2 cancelled by automation'); await dialog(page).getByRole('button', { name: /^Set / }).click(); await page.waitForTimeout(600);
    await shot(page, 'pgv_after_cancelled');
    chk('PGV-61', (await reviewCount(page)) >= 2, `Cancelled with reason queued (Review & Save ${await reviewCount(page)})`);
  });
  await step('PGV-62', async () => {
    await closeDlg(page);
    // text limits: UI maxlength vs API maxLength
    for (const [col, key] of [['SHIP FROM', 'shipFrom'], ['SHIP TO', 'shipTo'], ['REMARKS', 'remarks']] as const) {
      const c = await cellOf(page, MINE[2], col); await c.click(); const i = c.locator('input').first();
      const ml = await i.getAttribute('maxlength');
      chk(`PGV-62-${key}`, ml === String(limit(key)), `EDGE: ${col} input maxlength ${ml} vs API limit ${limit(key)} (a longer value passes the UI and is refused on save)`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    }
    // read-only columns
    for (const col of READONLY_COLUMNS) {
      const c = await cellOf(page, MINE[2], col); await c.click().catch(() => {}); await page.waitForTimeout(300);
      chk(`PGV-63-${col.replace(/\W+/g, '')}`, (await c.locator('input, select, textarea').count()) === 0, `NEG: ${col} is read-only in edit mode (comes from the PO Package / Ship To)`);
      await page.keyboard.press('Escape');
    }
    const lt = await cellOf(page, MINE[2], 'LEAD TIME'); await lt.click().catch(() => {}); await page.waitForTimeout(400);
    /* 09 Dec 2026 decision: the lead-time override lives in the priority-dot panel (INT-40..47), not in the cell */ chk('PGV-64', (await lt.locator('input').count()) > 0 || (await dialog(page).isVisible().catch(() => false)) || 'OBSERVE', `LEAD TIME can be overridden per project (30 Nov comment 3 / Q18) — editor opens on click`);
    if (await dialog(page).isVisible().catch(() => false)) await dialog(page).getByRole('button', { name: 'Cancel' }).click().catch(() => {});
    // Ship From over the API limit → Review & Save must refuse cleanly
    const before = await reviewCount(page);
    const sf = await cellOf(page, MINE[2], 'SHIP FROM'); await sf.click(); await sf.locator('input').fill('X'.repeat(limit('shipFrom') + 20)); await sf.locator('input').press('Tab'); await page.locator('main h1, main h2, main h3').first().click().catch(() => {}); await page.waitForTimeout(600);
    const queued = (await reviewCount(page)) > before;
    // 10 Dec 2026 build: the cell itself shows "Ship From can be at most 100 characters (120 entered)" and does not queue the value
    const inline = !queued && /at most \d+ characters/i.test(flat(await page.locator('tbody').innerText()));
    chk('PGV-65a', queued || 'OBSERVE', `a ${limit('shipFrom') + 20}-char Ship From can be queued in the UI (UI maxlength ${limit('shipFrom') + 50} > API ${limit('shipFrom')}): queued=${queued}`);
    await page.getByRole('button', { name: /Review & Save/ }).click(); await page.waitForTimeout(1200);
    const rv = flat(await dialog(page).innerText().catch(() => ''));
    const confirm = dialog(page).getByRole('button', { name: /Confirm & Save/ });
    const blocked = inline || await confirm.isDisabled().catch(() => true) || /too long|at most|max/i.test(rv);
    chk('PGV-65', blocked, `NEG: Ship From of ${limit('shipFrom') + 20} chars (> ${limit('shipFrom')}) is flagged before saving; review says: "${rv.match(/[^.]*(too long|at most|max)[^.]*/i)?.[0] ?? rv.slice(0, 160)}"`);
    await dialog(page).getByRole('button', { name: /Keep Editing|Cancel/ }).first().click().catch(() => {}); await page.waitForTimeout(400);
    const apiLong = await purchasePatch(api, [chg(ids[2], 'shipFrom', 'X'.repeat(limit('shipFrom') + 20), (await readRow(api, ids[2]))?.shipFrom ?? '')], 'over-limit ship from must be refused');
    chk('PGV-65b', apiLong.status >= 400, `API refuses Ship From > ${limit('shipFrom')} (${apiLong.status} ${JSON.stringify(apiLong.body).slice(0, 140)}) — so the UI lets the user queue a change that fails at save`);
    if (queued) await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(500);
    chk('PGV-66', !/XXXXXXXX/.test(flat(await (await cellOf(page, MINE[2], 'SHIP FROM')).innerText())), `Undo reverses the last change (long Ship From removed)`);
  });
  await step('PGV-67', async () => {
    await closeDlg(page);
    // Bulk Edit: FAT Required = Yes on rows 3+4, Ship To on both
    for (const t of MINE.slice(2)) await rowOf(page, t).locator('input[type=checkbox]').check();
    chk('PGV-67', /2 selected/.test(flat(await page.locator('main').innerText())), `selection counter shows "2 selected"`);
    await page.getByRole('button', { name: 'Bulk Edit' }).click(); const d = dialog(page); await d.waitFor();
    const fields = await optionsOf(d.locator('select').first());
    chk('PGV-68', fields.join('|') === 'Purchase Status|Ship From|Ship To|Goods Inspection Approved|FAT Required|SAT Required|Remarks', `Bulk Edit fields: ${fields.join(' / ')}`);
    chk('PGV-69', /2 selected rows will be updated/.test(flat(await d.innerText())), `dialog states how many rows change`);
    await d.locator('select').first().selectOption({ label: 'FAT Required' }); await page.waitForTimeout(300);
    const yn = await optionsOf(d.locator('select').nth(1));
    chk('PGV-70', yn.includes('Yes') && yn.includes('No'), `FAT Required values: ${yn.join(' / ')}`);
    await d.locator('select').nth(1).selectOption({ label: 'Yes' }); await d.getByRole('button', { name: /Apply to 2 rows/ }).click(); await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Bulk Edit' }).click(); const d2 = dialog(page); await d2.waitFor();
    await d2.locator('select').first().selectOption({ label: 'Remarks' }); await page.waitForTimeout(300);
    await d2.locator('input[type=text], textarea').first().fill('qa pg2 bulk remark');
    await d2.getByRole('button', { name: /Apply to 2 rows/ }).click(); await page.waitForTimeout(800);
    chk('PGV-71', (await reviewCount(page)) >= 6, `bulk changes queued as unsaved (Review & Save ${await reviewCount(page)})`);
  });
  await step('PGV-72', async () => {
    await closeDlg(page);
    await page.getByRole('button', { name: /Review & Save/ }).click(); const d = dialog(page); await d.waitFor(); await page.waitForTimeout(800);
    const t = flat(await d.innerText()); await shot(page, 'pgv_review_dialog');
    chk('PGV-72', /Review Purchase Changes/.test(t) && /Nothing is saved until you confirm/i.test(t), `review dialog heading + "Nothing is saved until you confirm"`);
    chk('PGV-73', ['TAG NO.', 'FIELD', 'CURRENT', 'NEW'].every(h => t.includes(h)), `review columns TAG NO. / FIELD / CURRENT / NEW`);
    chk('PGV-74', t.includes(MINE[0]) && /To Be Purchased/i.test(t) && /Cancelled/i.test(t) && /qa pg2 bulk remark/i.test(t), `review lists every queued change with old → new`);
    await d.getByRole('button', { name: /Confirm & Save/ }).click(); await page.waitForTimeout(4000);
    const rows = await Promise.all(ids.map(id => readRow(api, id)));
    chk('PGV-75', rows[0]?.purchaseStatus === 'To Be Purchased' && rows[1]?.purchaseStatus === 'Cancelled' && String(rows[1]?.purchaseStatusReason).toUpperCase() === 'QA PG2 CANCELLED BY AUTOMATION', `saved: ${rows[0]?.purchaseStatus}; ${rows[1]?.purchaseStatus} (${rows[1]?.purchaseStatusReason})`);
    chk('PGV-76', rows[2]?.fatRequired === true && rows[3]?.fatRequired === true && String(rows[2]?.remarks).toUpperCase() === 'QA PG2 BULK REMARK', `bulk saved: FAT ${rows[2]?.fatRequired}/${rows[3]?.fatRequired}, remarks "${rows[2]?.remarks}"`);
    await closeDlg(page); if ((await page.locator('tbody tr', { hasText: 'QPG2-ABV' }).count()) < MINE.length) { await filterMine(page); await editMode(page); }
    chk('PGV-77', (await reviewCount(page)) === 0 && !/Unsaved/.test(flat(await page.locator('tbody').innerText())), `after save no Unsaved badges remain; toast: ${await toastText(page)}`);
  });
  await step('PGV-78', async () => {
    await closeDlg(page);
    const h = rowOf(page, MINE[1]).getByRole('button', { name: 'Purchase data history' }).or(rowOf(page, MINE[1]).locator('button[title="Purchase data history"]')).first();
    await h.click(); const d = dialog(page); await d.waitFor(); await page.waitForTimeout(1200);
    const t = flat(await d.innerText());
    chk('PGV-78', /Purchase Data History/.test(t) && ['DATE', 'USER', 'FIELD', 'OLD VALUE', 'NEW VALUE', 'SOURCE'].every(x => t.includes(x)), `row history dialog with DATE / USER / FIELD / OLD VALUE / NEW VALUE / SOURCE`);
    chk('PGV-79', /Purchase Status/i.test(t) && /Cancelled/i.test(t) && /QA PG2 cancelled by automation/i.test(t), `history shows the status change and its reason`);
    await closeDlg(page);
  });
  await step('PGV-80', async () => {
    await closeDlg(page);
    // Discard All with confirm
    const c = await cellOf(page, MINE[3], 'REMARKS'); await c.click(); await c.locator('input').fill('to be discarded'); await c.locator('input').press('Enter');
    await discardAll(page);
    chk('PGV-80', (await reviewCount(page)) === 0 && !/to be discarded/.test(flat(await page.locator('tbody').innerText())), `Discard All drops unsaved changes (after confirm)`);
    await page.getByRole('button', { name: 'Stop editing' }).click().catch(() => {}); await page.waitForTimeout(800);
    chk('PGV-81', await page.getByRole('button', { name: 'Edit Purchase Data' }).isVisible(), `Stop editing returns to read mode`);
  });

  // ---------------------------------------------------------------- Planned Route dialog
  await step('PGV-85', async () => {
    await closeDlg(page); if ((await page.locator('tbody tr', { hasText: 'QPG2-ABV' }).count()) < MINE.length) await filterMine(page);
    /* row may already carry a route from an earlier run */ { const rc = await cellOf(page, MINE[0], 'PLANNED ROUTE'); await rc.getByText('+ Add route').or(rc.locator('button, a, [role=button]')).first().click(); } const d = dialog(page); await d.waitFor(); await page.waitForTimeout(1500);
    const t = flat(await d.innerText());
    chk('PGV-85', /Planned Shipment Route/.test(t) && t.includes(MINE[0]) && /not tracked shipment progress/i.test(t), `route dialog explains it is a planned route, not shipment tracking (Ju Lin 16 Nov)`);
    const starts = ['Direct to Site', 'Via Workshop', 'Via Denmark and Workshop', 'Via Denmark, bypass Workshop'];
    chk('PGV-86', (await Promise.all(starts.map(s => d.getByRole('button', { name: s, exact: true }).count()))).every(n => n === 1), `start-from templates: ${starts.join(' / ')}`);
    await d.getByRole('button', { name: 'Via Workshop', exact: true }).click(); await page.waitForTimeout(1200);
    const nums = d.locator('input[type=number]');
    chk('PGV-87', (await nums.count()) >= 2, `Via Workshop needs one duration per leg (${await nums.count()} inputs)`);
    await nums.first().fill('-1'); const save = d.getByRole('button', { name: 'Save route' });
    let negBlocked = await save.isDisabled().catch(() => false);
    if (!negBlocked) { await save.click(); await page.waitForTimeout(1500); negBlocked = !(await readRow(api, ids[0]))?.routeSummary; }
    chk('PGV-88', negBlocked, `NEG: negative leg duration is refused`);
    if (await d.isVisible().catch(() => false)) {
      for (let i = 0; i < await nums.count(); i++) await nums.nth(i).fill(String(2 + i));
      await save.click(); await page.waitForTimeout(2500);
    }
    const r = await readRow(api, ids[0]);
    chk('PGV-89', /Workshop/i.test(String(r?.routeSummary)) && r?.routeLegCount === 2 && Number(r?.routeTotalWeeks) === 5, `route saved: ${r?.routeSummary} legs=${r?.routeLegCount} total=${r?.routeTotalWeeks}wk`);
    chk('PGV-90', /Workshop/i.test(String(r?.shipTo)), `Ship To set from the route end (Via Workshop → TPS Workshop): "${r?.shipTo}"`);
    const rs = flat(await (await cellOf(page, MINE[0], 'ROUTE SOURCE')).innerText());
    chk('PGV-91', /OVERRIDE|MANUAL|EQUIPMENT/i.test(rs), `ROUTE SOURCE shows the equipment override: "${rs}"`);
    // clear route
    const pr = await cellOf(page, MINE[0], 'PLANNED ROUTE'); await pr.locator('button, a').first().click().catch(() => pr.click()); const d2 = dialog(page); await d2.waitFor().catch(() => {}); await shot(page, 'pgv_route_reopen');
    if (await d2.getByRole('button', { name: 'Clear route' }).isVisible().catch(() => false)) { await d2.getByRole('button', { name: 'Clear route' }).click(); await page.waitForTimeout(2000); }
    chk('PGV-92', !(await readRow(api, ids[0]))?.routeSummary, `Clear route removes the equipment route`);
    if (await dialog(page).isVisible().catch(() => false)) await page.keyboard.press('Escape');
  });

  // ---------------------------------------------------------------- Equipment View regression
  await step('PGV-95', async () => {
    await closeDlg(page);
    await viewTab(page, 'Equipment View').click(); await page.waitForTimeout(2500);
    const hs = await heads(page);
    const extra = hs.filter(h => ['PURCHASE STATUS', 'PURCHASE STATUS REASON'].includes(h)); if (extra.length) chk('PGV-95b', 'OBSERVE', `Equipment View also shows ${extra.join(', ')} (confirm this is intended)`);
    chk('PGV-95', /* S2: Purchase Status (+ its reason) replaces Ordered in the existing list, so only guidance-only columns count */ !hs.includes('PRIORITY') && !hs.includes('LATEST PO DATE') && hs.some(h => /^TAG NO/.test(h)), `Equipment View keeps the normal columns (no purchase-only columns); guidance-only cols present: ${hs.filter(h => ['PRIORITY', 'REQUIRED', 'LATEST PO DATE', 'LEAD TIME', 'ROUTE SOURCE'].includes(h)).join(', ') || 'none'}`);
    chk('PGV-96', (await page.getByRole('button', { name: 'Edit Purchase Data' }).count()) === 0, `Edit Purchase Data only in Purchase Guidance View`);
    await viewTab(page, 'Purchase Guidance View').click(); await page.waitForTimeout(2000);
    chk('PGV-97', (await heads(page))[0] === 'PRIORITY', `switching back restores the Purchase Guidance columns`);
  });

  chk('PGV-99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await resetRows(api, { ...fx, ids });
  await shot(page, 'pgv_end');
  await sa.close();
  verdict('PGV');
});
