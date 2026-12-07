import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { rec, flat, shot } from '../support/scratch';

// Point 219: System > Spare Parts tab must list EVERY equipment a spare part is linked to (one spare part, two equipment => two rows).
// Runs on ENV.testProject, system revision R below (a system created by earlier QA scripts, P25). Uses only QA_SQ_* seed records:
//   master A = QA_SQ_EQ_A_1793098213635, master B = QA_SQ_EQ_B_1793098213635, spare part 1037 (QA seed, normally linked to B only).
// Setup: add one B equipment to R, link spare 1037 to [A, B]. Verdict: tab rows for 1037 == 2 (A and B).
// Cleanup: relink 1037 to [B] only and delete the B equipment line it added.
const R = 165, SP = 1037, STAMP = '1793098213635';
test('p219 spare parts tab shows both equipment of a shared spare part', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser }) => {
  test.setTimeout(300000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  const lk = (await api.get('/api/projects/equipment-master-lookup-paged', { lastEquipmentId: 0, pageSize: 50, search: 'QA_SQ_EQ_', supplierName: 'ALFA LAVAL', itemFamilyCode: 'SOLENOID_VALVE' })).body?.items ?? [];
  const A = lk.find((i: any) => i.supplierIdentificationNo === `QA_SQ_EQ_A_${STAMP}`), B = lk.find((i: any) => i.supplierIdentificationNo === `QA_SQ_EQ_B_${STAMP}`);
  let addedId: number | undefined;
  try {
    const eq0: any[] = ((await api.get(`/api/revisions/${R}/equipment`, { pageSize: 50 })).body as any)?.items ?? [];
    const base = eq0[0];
    const add = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items: [{ supplierIdentificationNo: B.supplierIdentificationNo, supplierName: 'ALFA LAVAL', revisionAreaId: base.revisionAreaId, areaCode: base.areaCode, tagPrefix: 'ABV', tagDescription: 'ABBREVIATION', tagSequenceNo: '91', tagNumber: `${base.areaCode}-ABV91`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: 'SOLENOID_VALVE' }] }, 'p219: add B equipment line to own test system', 90000);
    rec('219-setup-add-B', add.ok ? 'OBSERVE' : 'FAIL', `${add.status} ${add.text.slice(0, 150)}`);
    const after: any[] = ((await api.get(`/api/revisions/${R}/equipment`, { pageSize: 50 })).body as any)?.items ?? [];
    addedId = after.find(e => e.supplierIdentificationNo === B.supplierIdentificationNo)?.revisionEquipmentID;
    const lnk = await api.write('PUT', `/api/spare-parts/${SP}/equipment`, { equipmentIds: [A.equipmentId, B.equipmentId] }, 'p219: link own QA spare part to two QA equipment');
    rec('219-setup-link', lnk.ok ? 'OBSERVE' : 'FAIL', `${lnk.status}`);
    await new Promise(r => setTimeout(r, 2500));

    // API: what the Spare Parts tab is fed with
    const tab: any[] = ((await api.get(`/api/revisions/${R}/spare-parts`)).body as any[]) ?? [];
    const rows = tab.filter(x => x.sparePartId === SP);
    // the endpoint returns ONE row per spare part with the equipment SINs comma-joined in one string
    const sins = rows.flatMap(x => String(x.equipmentSupplierIdentificationNo ?? '').split(',').map(s => s.trim()).filter(Boolean));
    const apiOk = sins.includes(A.supplierIdentificationNo) && sins.includes(B.supplierIdentificationNo);
    rec('219-API', apiOk ? 'PASS' : 'FAIL', `rows for spare ${SP}=${rows.length} equipmentSINs=${JSON.stringify(sins)} linkedEquipmentCount=${rows[0]?.linkedEquipmentCount}`);

    // UI: open the system > Spare Parts tab
    const page = sa.page;
    await page.goto(ENV.urls.projects); await page.waitForTimeout(3000);
    const sys = (await api.get(`/api/projects/${ENV.testProject.id}`)).body?.pids?.find((p: any) => (p.revisions ?? []).some((r: any) => (r.revisionId ?? r.id) === R));
    const spSin = rows[0]?.supplierIdentificationNo ?? '';
    let uiA = false, uiB = false, uiNote = '';
    try {
      const search = page.locator('input[placeholder*="earch" i]').first();
      if (await search.count()) { await search.fill(ENV.testProject.number); await page.waitForTimeout(2500); }
      await page.getByText(ENV.testProject.number, { exact: false }).first().click(); await page.waitForTimeout(3000);
      await page.getByText(sys.number, { exact: true }).first().click(); await page.waitForTimeout(1500);
      await page.getByText(`${sys.number}-R00`, { exact: true }).first().click(); await page.waitForTimeout(3000);
      await page.locator('main').getByText('Spare Parts', { exact: true }).first().click(); await page.waitForTimeout(3500);
      await shot(page, 'p219_system_spare_parts_tab');
      const rowText = flat(await page.locator('main').locator(`tr:has-text("${spSin}"), div:has-text("${spSin}")`).last().innerText().catch(() => ''));
      uiA = rowText.includes(A.supplierIdentificationNo); uiB = rowText.includes(B.supplierIdentificationNo);
      uiNote = `row="${rowText.slice(0, 200)}"`;
    } catch (e: any) { uiNote = `UI step error: ${String(e.message).split('\n')[0]}`; }
    rec('219-UI', uiA && uiB ? 'PASS' : 'FAIL', `spare ${spSin}: equipment A visible=${uiA}, B visible=${uiB}; ${uiNote}`);
    rec('219-VERDICT', apiOk && uiA && uiB ? 'FIXED' : 'NOT FIXED', `api=${apiOk} uiA=${uiA} uiB=${uiB}`);
  } finally {
    const rl = await api.write('PUT', `/api/spare-parts/${SP}/equipment`, { equipmentIds: [B.equipmentId] }, 'p219 cleanup: restore QA spare part link to B only');
    rec('219-cleanup-relink', rl.ok ? 'OBSERVE' : 'FAIL', `${rl.status}`);
    if (addedId) { const d = await api.write('DELETE', `/api/revisions/${R}/equipment/${addedId}`, undefined, 'p219 cleanup: remove the B equipment line this script added'); rec('219-cleanup-delete-eq', d.ok ? 'OBSERVE' : 'FAIL', `${d.status} ${d.text.slice(0, 120)}`); }
    await sa.close();
  }
});
