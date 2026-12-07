// Points 245 + 247 (+246): System revision > Equipment > Bulk Upload. Client Tag must not overwrite TPS Tag No; Update Existing preview.
// KEY MECHANIC: the Preview's Tag Prefix list comes from GET /tag/for-project/<id>, which is SLOW on dev (over 1 min). Until it returns, the
// preview says "No tags available" / "Tag prefix not found" and every row is an Error. The spec waits for that response before judging rows.
// System: 2609-01-P71-R00 (EQL TASK TESTING), area AR1, SIN 961540045794, prefix ABV (all exist, confirmed by the user). Own rows use random
// sequence numbers; the spec only ever writes rows it uploaded itself.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point245-247-eql-bulk-upload.spec.ts --project=chromium --workers=1 --reporter=line
import { test } from '@playwright/test';
import * as XLSX from 'xlsx';
import * as path from 'path';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers } from './setup';
import { apiAs } from '../support/api';
import { rec, shot, flat, OUT } from '../support/scratch';

const SIN = '961540045794', AREA = process.env.P245_AREA ?? 'AR1', PREFIX = 'ABV';
const SYS = process.env.P245_SYS ?? '2609-01-P71';
const S1 = 100 + Math.floor(Math.random() * 300), S2 = S1 + 1, S3 = S1 + 2;

test('points 245/247 EQL bulk upload: client tag, update existing preview', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser, page }) => {
  test.setTimeout(2_400_000);
  await page.setViewportSize({ width: 1920, height: 1000 });
  const sa = await apiAs(browser, 'superAdmin');
  const pj = (await sa.api.get(`/api/projects/${ENV.testProject.id}`)).body;
  const rev = pj.pids.find((p: any) => p.number === SYS).revisions[0].revisionId;
  const tagOf = (s: number) => `${AREA}-${PREFIX}${s}`;
  const rows = async () => ((await sa.api.get(`/api/revisions/${rev}/equipment`, { pageSize: 500 })).body?.items ?? []) as any[];
  const find = async (s: number) => (await rows()).filter(e => e.areaCode === AREA && e.tagPrefix === PREFIX && String(e.tagSequenceNo) === String(s));
  const ctOf = (e: any) => e?.tagManual ?? null;
  const verdicts: string[] = [];
  const check = (id: string, ok: boolean, detail: string) => { rec(id, ok ? 'PASS' : 'FAIL', detail); verdicts.push(`${id}:${ok ? 'PASS' : 'FAIL'}`); };
  rec('setup', 'OBSERVE', `${SYS} rev ${rev}, area ${AREA}, own sequences ${S1}-${S3}`);

  const h = new ControlledDrawingsHelpers(page);
  await h.login();
  const gotoSystemEquipment = async () => {
    await h.openProjectBySearchTerm(ENV.testProject.number); await page.waitForTimeout(1500);
    await page.locator(`text=${SYS}`).first().click({ timeout: 60_000 }); await page.waitForTimeout(1000);
    await page.locator(`text=${SYS}-R00`).first().click({ timeout: 60_000 }); await page.waitForTimeout(2000);
    await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Equipment")').first().click({ timeout: 60_000 }); await page.waitForTimeout(2500);
  };
  await gotoSystemEquipment();

  const dlg = () => page.locator('div.fixed').last();
  const chips = async () => flat(await dlg().innerText()).match(/All \d+ .*?Errors?/)?.[0] ?? 'no chips';
  let tpl = '';
  type R = { seq: number; tagNo?: string; clientTag?: string; poDate?: number };
  let tplPoDate = 0;
  // build an xlsx from the app's own template with the given rows, upload, open Preview, wait for the slow tag list
  const upload = async (name: string, data: R[]) => {
    const tagsLoaded = page.waitForResponse(r => r.url().includes('/tag/for-project/'), { timeout: tpl ? 25_000 : 600_000 }).then(r => r.status()).catch(() => 0);
    await page.locator('button:has-text("Bulk Upload")').first().click(); await page.waitForTimeout(1200);
    if (!tpl) { const [dl] = await Promise.all([page.waitForEvent('download'), dlg().getByText('Download', { exact: true }).click()]); tpl = path.join(OUT, 'p245_template.xlsx'); await dl.saveAs(tpl); }
    const wb = XLSX.readFile(tpl); const a = XLSX.utils.sheet_to_json<any[]>(wb.Sheets['Revision Equipment'], { header: 1 });
    const out = data.map(d => { const r = new Array((a[0] as any[]).length).fill(null); r[0] = SIN; r[1] = AREA; r[2] = PREFIX; r[3] = d.seq; r[7] = d.tagNo ?? null; r[8] = d.clientTag ?? null; r[9] = SYS; if (d.poDate) r[15] = d.poDate; return r; });
    wb.Sheets['Revision Equipment'] = XLSX.utils.aoa_to_sheet([a[0], ...out]);
    const f = path.join(OUT, `p245_${name}.xlsx`); XLSX.writeFile(wb, f);
    await page.locator('input[type="file"]').setInputFiles(f);
    await dlg().locator('button:has-text("Preview")').first().waitFor({ state: 'visible', timeout: 240_000 }); await page.waitForTimeout(1000);
    rec(`${name}-summary-before-tags`, 'OBSERVE', flat(await dlg().innerText()).match(/VALIDATION SUMMARY.*?Cancel/i)?.[0] ?? '');
    await dlg().locator('button:has-text("Preview")').first().click(); await page.waitForTimeout(2500);
    const t0 = Date.now(); const st = await tagsLoaded; await page.waitForTimeout(3000);
    rec(`${name}-tag-list`, st === 200 ? 'OBSERVE' : 'FAIL', `GET /tag/for-project ${st}, extra wait ${Math.round((Date.now() - t0) / 1000)}s`);
    rec(`${name}-chips-after-list`, 'OBSERVE', await chips());
    // re-pick ABV by hand on EVERY row (values pre-filled from the file stay red until picked from the loaded list)
    const n = /\b0 Errors?/.test(await chips()) ? 0 : await dlg().locator('tbody tr').count(); // list already cached: rows are fine, nothing to re-pick
    for (let i = 0; i < n; i++) {
      const cell = dlg().locator('tbody tr').nth(i).locator('td').nth(3);
      await cell.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(1200);
      const opt = dlg().getByText(PREFIX, { exact: true }).last();
      if (await opt.count()) { await opt.click(); rec(`${name}-pick-prefix-${i + 1}`, 'PASS', `${PREFIX} picked`); }
      else throw new Error(`${name}: tag prefix list still empty for row ${i + 1}, not continuing`);
      await page.waitForTimeout(800);
    }
    // wait until no row is in Error; if it never clears, stop here (do not go on to the next steps)
    const tw = Date.now(); let cc = await chips();
    while (!/ 0 Errors?/.test(cc) && Date.now() - tw < 90_000) { await page.waitForTimeout(3000); cc = await chips(); }
    rec(`${name}-chips`, 'OBSERVE', cc);
    if (!/ 0 Errors?/.test(cc)) { await shot(page, `p245_${name}_stuck`); throw new Error(`${name}: rows still in Error after picking ${PREFIX}: ${cc}`); }
    await shot(page, `p245_${name}_preview`);
  };
  const rowBadges = async () => (await dlg().locator('tbody tr').evaluateAll((trs: any[]) => trs.map(t => (t.querySelector('td:last-child')?.innerText || '').replace(/\s+/g, ' ').trim())));
  const doImport = async (name: string) => {
    await dlg().locator('button:has-text("Import Data")').first().click(); await page.waitForTimeout(3000);
    rec(`${name}-after-click`, 'OBSERVE', flat(await page.locator('body').innerText()).match(/(Confirm[^.]{0,120}|Importing|Please fix[^.]*\.|imported[^.]{0,80}|Apply[^.]{0,80})/i)?.[0] ?? 'no message');
    await shot(page, `p245_${name}_import`);
  };
  const waitRows = async (s: number, ms = 150_000) => { const t = Date.now(); while (Date.now() - t < ms) { const f = await find(s); if (f.length) return f; await page.waitForTimeout(5000); } return []; };

  // ---------- U1: two NEW rows (S1 without client tag, S2 with client tag)
  await upload('u1', [{ seq: S1 }, { seq: S2, clientTag: `C-ORIG-${S2}` }]);
  const c1 = await chips();
  check('U1-chips', /2 New/.test(c1) && /0 Errors?/.test(c1), c1);
  await doImport('u1');
  const a1 = await waitRows(S1), a2 = await waitRows(S2);
  check('U1-created', a1.length === 1 && a2.length === 1, `S1 rows ${a1.length}, S2 rows ${a2.length}`);
  check('U1-tagno', a1[0]?.tagNumber === tagOf(S1), `TPS Tag No ${a1[0]?.tagNumber} expected ${tagOf(S1)}`);
  check('U1-clienttag', ctOf(a1[0]) === null && ctOf(a2[0]) === `C-ORIG-${S2}`, `client tags: S1=${ctOf(a1[0])} S2=${ctOf(a2[0])}`);
  // (page is already on the system's Equipment tab after the import; re-navigating from the Projects list is what failed before)

  // ---------- U3 (retest 27 Nov): ACCEPT an update, confirm, then check the Audit Log for the update and for the new row (issues 1 and 3)
  const S4 = S1 + 3;
  await upload('u3', [{ seq: S2, clientTag: `C-UPD-${S2}` }, { seq: S4, clientTag: `C-NEW-${S4}` }]);
  const c3 = await chips();
  check('U3-classes', /1 New/.test(c3) && /1 Updates?/.test(c3) && /0 Errors?/.test(c3), c3);
  rec('u3-selection-line', 'OBSERVE', flat(await dlg().innerText()).match(/\d+ of \d+ updates selected/)?.[0] ?? 'none');
  await dlg().locator('button:has-text("Import Data")').first().click(); await page.waitForTimeout(2500);
  const confirmBtn = page.getByRole('button', { name: /confirm and import/i }).first();
  if (await confirmBtn.count()) { rec('u3-confirm-dialog', 'OBSERVE', flat(await page.locator('body').innerText()).match(/Apply updates to existing equipment\?.{0,200}/i)?.[0] ?? ''); await confirmBtn.click(); }
  else rec('u3-confirm-dialog', 'FAIL', 'no confirm dialog');
  const n4 = await waitRows(S4); await page.waitForTimeout(5000);
  check('U3-update-applied', ctOf((await find(S2))[0]) === `C-UPD-${S2}`, `S2 client tag ${ctOf((await find(S2))[0])}`);
  check('U3-new-created', n4.length === 1, `S4 rows ${n4.length}`);
  const today = new Date().toISOString().slice(0, 10);
  const auditFor = async (tag: string) => { const r = await sa.api.get('/api/auditlog', { fromDate: today, toDate: today, lastId: 0, pageSize: 500 }); const items = (r.body?.items ?? r.body ?? []) as any[]; return items.filter(a => JSON.stringify(a).includes(tag)); };
  const au2 = await auditFor(tagOf(S2)), au4 = await auditFor(tagOf(S4));
  check('U3-audit-update', au2.length > 0, `audit entries for ${tagOf(S2)}: ${au2.length} ${JSON.stringify(au2[0] ?? {}).slice(0, 300)}`);
  check('U3-audit-new-row', au4.length > 0, `audit entries for ${tagOf(S4)} (created by bulk upload): ${au4.length}`);
  // ---------- U4: PO Date format in the Update Existing popup (file value 40920 = 12 Jan 2012). Popup only, nothing imported.
  const popupDates = async () => flat(await page.locator('body').innerText()).match(/ROW 1.{0,40}UPDATE EXISTING.{0,500}/i)?.[0] ?? 'no popup text';
  tplPoDate = 40920;
  await upload('u4', [{ seq: S2, clientTag: `C-UPD-${S2}`, poDate: 40920 }]);
  const upd4 = dlg().locator('tbody tr button').filter({ hasText: /UPDATE/i }).first();
  if (await upd4.count()) { await upd4.click().catch(() => {}); await page.waitForTimeout(1500); }
  const pd = await popupDates(); rec('u4-po-date-popup', 'OBSERVE', pd); await shot(page, 'p247_u4_po_date');
  // app style is 'dd Mon yy' (e.g. 26 Nov 26), unambiguous; the old defect showed 01/12/2012
  const m = pd.match(/(\d{1,2} [A-Za-z]{3} \d{2,4})/);
  check('U4-po-date-format', !!m && /^12 Jan/.test(m[1]), `PO Date new value in popup: ${m?.[1] ?? pd} (file value 40920 = 12 Jan 2012)`);
  rec('verdict', 'OBSERVE', verdicts.join(' '));
  await sa.close();
  return;

  // ---------- U2: classification (Update / No Change / New), deselect the update, import
  await upload('u2', [{ seq: S1, clientTag: `C-NEW-${S1}` }, { seq: S2, clientTag: `C-ORIG-${S2}` }, { seq: S3 }]);
  const c2 = await chips();
  check('U2-classes', /1 New/.test(c2) && /1 Updates?/.test(c2) && /1 No Change/.test(c2) && /0 Errors?/.test(c2), c2);
  const b2 = await rowBadges(); rec('u2-row-badges', 'OBSERVE', JSON.stringify(b2));
  check('U2-badges', b2.some(b => /UPDATE/i.test(b)) && b2.some(b => /NEW/i.test(b)) && b2.some(b => /NO CHANGE/i.test(b)), JSON.stringify(b2));
  rec('u2-selection-line', 'OBSERVE', flat(await dlg().innerText()).match(/\d+ of \d+ updates selected/)?.[0] ?? 'none');
  const updBadge = dlg().locator('tbody tr button').filter({ hasText: /UPDATE/i }).first();
  if (await updBadge.count()) { await updBadge.click().catch(() => {}); await page.waitForTimeout(1200); rec('u2-update-detail', 'OBSERVE', flat(await page.locator('body').innerText()).match(/Current.{0,300}/i)?.[0] ?? 'no Current/New text after click'); await shot(page, 'p245_u2_update_detail'); }
  rec('u2-highlight', 'OBSERVE', JSON.stringify(await dlg().locator('tbody tr').nth(0).locator('input').evaluateAll((els: any[]) => els.filter(e => /blue|amber|yellow|highlight|changed/i.test(e.className)).map(e => e.value))));
  await dlg().getByText('Deselect all', { exact: true }).click().catch(() => {}); await page.waitForTimeout(800);
  rec('u2-after-deselect', 'OBSERVE', flat(await dlg().innerText()).match(/\d+ of \d+ updates selected/)?.[0] ?? 'none');
  await doImport('u2');
  const n3 = await waitRows(S3); const s1b = (await find(S1))[0];
  check('U2-deselected-not-applied', ctOf(s1b) === null, `S1 client tag after import with update deselected: ${ctOf(s1b)}`);
  check('U2-new-created', n3.length === 1, `S3 rows ${n3.length}`);
  check('U2-nochange-untouched', ctOf((await find(S2))[0]) === `C-ORIG-${S2}`, `S2 client tag ${ctOf((await find(S2))[0])}`);
  rec('verdict-so-far', 'OBSERVE', verdicts.join(' '));
  await sa.close();
});
