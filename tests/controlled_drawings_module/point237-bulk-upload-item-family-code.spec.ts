// Point 237 - mass (Bulk) uploaded equipment: Edit Equipment must show Item Family Code taken from the Master List.
// Uses an EXISTING system of the designated project that already has equipment (default <test project>-P03, override with P237_SYSTEM),
// reuses that equipment's area / supplier id / tag prefix (so the Bulk Upload preview validates), Bulk Uploads 1 new row (xlsx built from the
// app's own template), opens Edit Equipment for the new row and checks Item Family Code. One equipment row is added and left in place.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point237-bulk-upload-item-family-code.spec.ts --project=chromium --workers=1 --reporter=line
import { test } from '@playwright/test';
import * as XLSX from 'xlsx';
import * as path from 'path';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers } from './setup';
import { apiAs } from '../support/api';
import { rec, shot, flat, OUT } from '../support/scratch';

test('point 237 bulk uploaded equipment keeps Item Family Code in Edit', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser, page }) => {
  test.setTimeout(480_000);
  const sa = await apiAs(browser, 'superAdmin');
  // system: an open (Awaiting File) QA P237 system of the designated project, or P237_SYSTEM
  const pj = (await sa.api.get(`/api/projects/${ENV.testProject.id}`)).body;
  const pid = process.env.P237_SYSTEM ? pj.pids.find((p: any) => p.number === process.env.P237_SYSTEM) : [...pj.pids].reverse().find((p: any) => /QA P237/.test(p.title));
  const sysNo = pid.number, rev = pid.revisions[0].revisionId, revNo = 'R00';
  // seed: one equipment row through the API so the area and tag prefix exist like in a real system (the same call the P68 spec uses)
  const code = 'P237' + String(Date.now()).slice(-3);
  const ar = await sa.api.write('POST', `/api/revisions/${rev}/areas`, { code, name: 'P237 AREA' }, 'p237: area on an own QA system');
  const SIN = 'QA_SQ_EQ_A_1793098213635', FAMILY = 'SOLENOID_VALVE', prefix = process.env.P237_PREFIX ?? 'ABV';
  const seed = await sa.api.write('POST', `/api/revisions/${rev}/equipment/bulk`, { items: [{ supplierIdentificationNo: SIN, supplierName: 'ALFA LAVAL', revisionAreaId: ar.body?.revisionAreaId, areaCode: code, tagPrefix: prefix, tagDescription: 'ABBREVIATION', tagSequenceNo: '10', tagNumber: `${code}-${prefix}10`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: FAMILY }] }, 'p237: seed 1 equipment on own QA system');
  rec('237-setup', ar.ok && seed.ok ? 'OBSERVE' : 'FAIL', `system ${sysNo} rev ${rev}, area ${code} ${ar.status}, seed ${seed.status} ${seed.text.slice(0, 150)}`);
  const seq = 60 + Math.floor(Math.random() * 39);
  const newTag = `${code}-${prefix}${seq}`;

  page.on('response', async r => { if (r.url().includes('/api/') && /tag|bulk|validate|preview/i.test(r.url())) rec('237-net', 'OBSERVE', `${r.request().method()} ${r.status()} ${r.url().split('/api')[1]} ${(await r.text().catch(() => '')).split(/\s+/).join(' ').slice(0, 300)}`); });
  const h = new ControlledDrawingsHelpers(page);
  await h.login();
  if (process.env.P237_VISIT_TAG) { await page.locator('aside, nav').getByText('Tag', { exact: true }).first().click(); await page.waitForTimeout(4000); }
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await page.waitForTimeout(1500);
  await page.locator(`text=${sysNo}`).first().click(); await page.waitForTimeout(1000);
  await page.locator(`text=${sysNo}-${revNo}`).first().click(); await page.waitForTimeout(2000);
  await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Equipment")').first().click();
  await page.waitForTimeout(2500);
  await page.locator('button:has-text("Bulk Upload")').first().click(); await page.waitForTimeout(1500);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.locator('div.fixed').last().getByText('Download', { exact: true }).click()]);
  const tpl = path.join(OUT, 'p237_template.xlsx'); await dl.saveAs(tpl);
  const wb = XLSX.readFile(tpl);
  const aoa = XLSX.utils.sheet_to_json<any[]>(wb.Sheets['Revision Equipment'], { header: 1 });
  const row = [...aoa[1]]; row[0] = SIN; row[1] = code; row[2] = prefix; row[3] = seq; row[4] = null; row[5] = null; row[9] = sysNo;
  wb.Sheets['Revision Equipment'] = XLSX.utils.aoa_to_sheet([aoa[0], row]);
  const up = path.join(OUT, 'p237_upload.xlsx'); XLSX.writeFile(wb, up);
  await page.locator('input[type="file"]').setInputFiles(up); await page.waitForTimeout(4000);
  rec('237-after-file', 'OBSERVE', flat(await page.locator('div.fixed').last().innerText()).slice(0, 400));
  await page.locator('div.fixed').last().locator('button:has-text("Preview")').first().click(); await page.waitForTimeout(3000);
  await shot(page, 'p237_preview');
  if (process.env.P237_REPICK) {
    const inp = page.locator('div.fixed').last().locator('input');
    await inp.nth(0).click(); await inp.nth(0).fill(''); await inp.nth(0).pressSequentially(SIN.slice(0, 8), { delay: 80 }); await page.waitForTimeout(2000);
    await shot(page, 'p237_sin_dropdown');
    await page.mouse.click(120, 200); await page.waitForTimeout(1500);
    await inp.nth(2).click(); await page.waitForTimeout(1500);
    await shot(page, 'p237_prefix_after_sin');
    rec('237-prefix-after-sin', 'OBSERVE', flat(await page.locator('div.fixed').last().innerText()).slice(0, 300));
  }
  const imp = page.locator('div.fixed').last().locator('button:has-text("Import Data")').first();
  await imp.click(); await page.waitForTimeout(6000);
  await shot(page, 'p237_after_import');
  rec('237-after-import', 'OBSERVE', flat(await page.locator('body').innerText()).match(/Please fix[^.]*\.|imported[^.]*|created[^.]*/i)?.[0] ?? 'no message');

  // API view of the uploaded row
  const eq = ((await sa.api.get(`/api/revisions/${rev}/equipment`, { pageSize: 100 })).body?.items ?? []) as any[];
  const mine = eq.find(e => (e.tagNumber ?? e.tagNo) === newTag);
  rec('237-api-row', mine ? 'OBSERVE' : 'FAIL', JSON.stringify(mine ?? { rowsInRevision: eq.length, looked: newTag }));
  if (!mine) { rec('237-VERDICT', 'BLOCKED', `bulk upload did not create ${newTag}`); await sa.close(); return; }
  const apiFamily = mine.itemFamilyCode ?? null;

  // UI: Edit Equipment on the new row
  await page.reload(); await page.waitForTimeout(3000);
  const tab = page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Equipment")').first();
  if (await tab.count()) { await tab.click(); await page.waitForTimeout(2500); }
  const rowEl = page.locator('tbody tr').filter({ hasText: newTag }).first();
  rec('237-row-buttons', 'OBSERVE', JSON.stringify(await rowEl.locator('button').evaluateAll((els: any[]) => els.map(e => e.title || e.textContent?.trim() || e.getAttribute('aria-label') || '?'))));
  let dlg = page.locator('div.fixed').last();
  const btns = rowEl.locator('button');
  for (let i = 0; i < await btns.count(); i++) {
    await btns.nth(i).click().catch(() => {}); await page.waitForTimeout(1500);
    if (/Edit Equipment/i.test(await page.locator('div.fixed').last().innerText().catch(() => ''))) break;
    await page.keyboard.press('Escape');
  }
  dlg = page.locator('div.fixed').last();
  await shot(page, 'p237_edit_modal');
  const inputs = await dlg.locator('input').evaluateAll((els: any[]) => els.map(e => ({ ph: e.placeholder || '', val: e.value })));
  rec('237-edit-inputs', 'OBSERVE', JSON.stringify(inputs));
  const uiFamily = (inputs.filter(i => /type to filter/i.test(i.ph))[1] ?? { val: '' }).val;
  const ok = !!uiFamily && uiFamily === FAMILY;
  rec('237-VERDICT', ok ? 'FIXED' : 'NOT FIXED', `row ${newTag}; master family=${FAMILY}; API itemFamilyCode=${apiFamily}; Edit Equipment UI Item Family Code="${uiFamily}"`);
  await dlg.locator('button:has-text("Cancel")').first().click().catch(() => {});
  await sa.close();
});
