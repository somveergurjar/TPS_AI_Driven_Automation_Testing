// Integration: PO Package documents ↔ equipment status, specification change (Reset / Amended) ↔ Unallocated Purchased Items, lead-time
// override ↔ priority, Ship From master value, Delivery Address from Ship To, Supplier Quotation lock, Audit Log, View-only access.
// Requirements: User Guide 1.1–1.3, 2.2–2.7, 3.1–3.2, 8.x; Delivery Planning §11, §13, "Automatic Purchase Status", "PO Package", Q18, Q24, Q28–Q30, Q33.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section I.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-integration.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: own rows QPG2-ABV001/002/005 + own packages "QA PG2 …" (archived at the end). Supplier ID changes on own rows are put back at the end.
//       Purchased Items created by the Reset case cannot be deleted (by design); they keep disposition "Retain as Project Spare" with a QA note.
// Do not run in parallel with other purchase_guidance specs (shared fixture rows).
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { flat, shot, rec } from '../support/scratch';
import {
  P, QA, STAMP, TAGS, chk, verdict, step, stepPage, ensureFixture, readRow, resetRows, purchasePatch, chg, pkgUrl, archiveOwnPackages,
  apiCreatePkg, apiLink, apiArchive, apiUploadDoc, waitRow, guideItem, openProject, openTab, openPgView, loadAllRows, colFilter, rowOf, cellOf, heads, dialog, viewTab,
} from './setup';

const NON_STATUS = ['Packing List', 'Commercial Invoice', 'TT/Payment Record', 'Delivery Note', 'Other Procurement Document'];
async function closePanel(page: Page) { for (let i = 0; i < 3; i++) { const c = page.getByRole('button', { name: 'Close' }).last(); if (await c.isVisible().catch(() => false)) await c.click().catch(() => {}); else await page.keyboard.press('Escape'); await page.waitForTimeout(300); } }

test('Purchase Guidance integration (Super Admin + Engineer)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const fx = await ensureFixture(api); const [A, B] = [fx.ids[0], fx.ids[1]]; const C = fx.ids[4];
  await archiveOwnPackages(api); await resetRows(api, fx);
  // the lead-time override is per master equipment for the whole project (other people's rows share it) → always clear it before and after
  const masterC = (await guideItem(api, C))?.masterEquipmentId;
  const clearLeadTime = async () => { if (masterC && /project|override/i.test(String((await guideItem(api, C))?.leadTimeSource))) await api.write('DELETE', `/api/projects/${P}/purchase-guidance/lead-time/${masterC}`, undefined, 'purchase guidance v2: clear own lead-time override'); };
  await clearLeadTime();
  // revision-equipment rows (for the spec-change PUT) + a second Supplier ID to switch to
  const revRows = async () => ((await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? []) as any[];
  const own = async (tag: string) => (await revRows()).find(e => e.tagNumber === tag);
  const origSid: Record<string, string> = {}; for (const t of TAGS.slice(0, 2)) origSid[t] = (await own(t))?.supplierIdentificationNo;
  let otherSid = ''; let sids: string[] = []; {
    const m = (await api.get(`/api/equipment`, { pageSize: 100 })).body; const list = (Array.isArray(m) ? m : m?.items ?? m?.data ?? []) as any[];
    sids = [...new Set(list.map(e => e.supplierIdentificationNo ?? e.supplierIdentificationNumber).filter(Boolean))] as string[];
    otherSid = sids.find(x => x !== origSid[TAGS[0]]) ?? '';
  }
  if (!otherSid) { chk('INT-00', 'BLOCKED', 'no second Supplier ID in Master Equipment — spec-change cases skipped'); }
  chk('INT-00', !!otherSid && !!origSid[TAGS[0]], `fixture: ${TAGS[0]} supplier ID ${origSid[TAGS[0]]}; switch target ${otherSid}`);
  const putEq = async (tag: string, data: Record<string, any>, why: string) => {
    const e = await own(tag); const eqId = e?.equipmentId ?? e?.revisionEquipmentID ?? e?.revisionEquipmentId;
    return api.write('PUT', `/api/revisions/${fx.R}/equipment/${eqId}`, { ...e, ...data }, `purchase guidance v2: ${why}`, 60000);
  };

  // ---------------------------------------------------------------- A. documents ↔ status
  let pk1 = { id: 0, no: '', status: 0 };
  await step('INT-01', async () => {
    pk1 = await apiCreatePkg(api, `${QA} ${STAMP} int OC`);
    const l = await apiLink(api, pk1.id, [A]);
    chk('INT-01', !!pk1.id && l.status < 300, `package ${pk1.no} created + ${TAGS[0]} linked (${pk1.status}/${l.status})`);
    for (const [i, sub] of NON_STATUS.entries()) {
      const u = await apiUploadDoc(page, sa.token, pk1.id, sub);
      const r = await readRow(api, A);
      chk(`INT-02-${i}`, u.status < 300 && r?.purchaseStatus !== 'Purchased', `upload ${sub} (${u.status}) does NOT set Purchased (${r?.purchaseStatus})`);
    }
    const oc = await apiUploadDoc(page, sa.token, pk1.id, 'Order Confirmation');
    const r = await waitRow(api, A, x => x.purchaseStatus === 'Purchased');
    chk('INT-03', oc.status < 300 && r?.purchaseStatus === 'Purchased', `Order Confirmation (${oc.status} ${oc.status >= 300 ? oc.text : ''}) sets linked item Purchased (${r?.purchaseStatus}) — guide 2.2 / "PO or OC"`);
    const h = (await api.get(`${pkgUrl}/${pk1.id}/history`)).body; const hs = JSON.stringify(h ?? '');
    chk('INT-04', /Order Confirmation/i.test(hs) && /Purchased/i.test(hs) && /SG_USER_ADMIN|superadmin/i.test(hs), `automatic status change recorded with document type, user, time (history ${Array.isArray(h) ? h.length : '?'} rows): ${hs.match(/[^{}]*Purchased[^{}]*/)?.[0]?.slice(0, 200)}`);
    const ev0 = (hs.match(/Purchased/g) ?? []).length;
    const docs = (await api.get(`${pkgUrl}/${pk1.id}/documents`)).body?.documents ?? [];
    const ocDoc = docs.find((d: any) => d.poSubcategory === 'Order Confirmation');
    const rev = await apiUploadDoc(page, sa.token, pk1.id, 'Order Confirmation', { mode: 'Revision', targetDocumentId: ocDoc?.projectDocumentId });
    const hs2 = JSON.stringify((await api.get(`${pkgUrl}/${pk1.id}/history`)).body ?? '');
    chk('INT-05', rev.status < 300 && (hs2.match(/Purchased/g) ?? []).length === ev0, `new OC revision (${rev.status}) does not add a duplicate status event (Purchased mentions ${ev0} → ${(hs2.match(/Purchased/g) ?? []).length})`);
    const docs2 = (await api.get(`${pkgUrl}/${pk1.id}/documents`)).body?.documents ?? [];
    const ocd = docs2.find((d: any) => d.poSubcategory === 'Order Confirmation') ?? {};
    chk('INT-06', docs2.filter((d: any) => d.poSubcategory === 'Order Confirmation').length === 1 && /1/.test(String(ocd.currentRevision ?? ocd.revisionNumber ?? ocd.revision ?? ocd.revisionLabel ?? JSON.stringify(ocd).match(/"rev[a-zA-Z]*":"?(R(?:ev)?\d+|\d+)/i)?.[1] ?? '')), `revision stays one document with Rev1 (${JSON.stringify(docs2.find((d: any) => d.poSubcategory === 'Order Confirmation') ?? {}).slice(0, 200)})`);
    const rep = await apiUploadDoc(page, sa.token, pk1.id, 'Packing List', { mode: 'Replace', targetDocumentId: docs2.find((d: any) => d.poSubcategory === 'Packing List')?.projectDocumentId });
    chk('INT-07', rep.status >= 400, `NEG: Replace without a reason refused (${rep.status} ${rep.text.slice(0, 120)})`);
    const rep2 = await apiUploadDoc(page, sa.token, pk1.id, 'Packing List', { mode: 'Replace', reason: `${QA} wrong file`, targetDocumentId: docs2.find((d: any) => d.poSubcategory === 'Packing List')?.projectDocumentId });
    const hs3 = JSON.stringify((await api.get(`${pkgUrl}/${pk1.id}/history`)).body ?? '');
    chk('INT-08', rep2.status < 300 && /wrong file|Replace/i.test(hs3), `Replace with reason (${rep2.status}) is kept in the audit history`);
  });
  await step('INT-09', async () => {
    await openProject(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', TAGS[0]);
    const st = await cellOf(page, TAGS[0], 'PURCHASE STATUS'); const stTxt = flat(await st.innerText());
    chk('INT-09', /PURCHASED/i.test(stTxt) && /PO Package/i.test(stTxt), `Purchased row shows the "PO Package" badge (guide 1.3): "${stTxt}"`);
    const pkCell = await cellOf(page, TAGS[0], 'PO PACKAGE');
    chk('INT-10', (await pkCell.innerText()).includes(pk1.no), `PO PACKAGE column shows ${pk1.no}`);
    await pkCell.locator('button, a').first().click(); await page.waitForTimeout(2500);
    const d = flat(await dialog(page).innerText().catch(() => ''));
    chk('INT-11', d.includes(pk1.no) && /Documents/.test(d), `clicking the Package ID opens the package with its documents (§13 "clickable reference")`);
    await closePanel(page);
    const po = await cellOf(page, TAGS[0], 'PO NO.'); const poHtml = await po.innerHTML();
    chk('INT-12', /button|<a /.test(poHtml) || 'OBSERVE', `PO NO. is a clickable reference opening a read-only PO panel (§13): cell "${flat(await po.innerText())}" ${/button|<a /.test(poHtml) ? 'clickable' : 'plain text (OC has no PO No.)'}`);
    await page.getByRole('button', { name: 'Edit Purchase Data' }).click(); await page.getByText('Editing purchase data').waitFor();
    const st2 = await cellOf(page, TAGS[0], 'PURCHASE STATUS'); await st2.click(); await page.waitForTimeout(400);
    chk('INT-13', (await st2.locator('select').count()) === 0, `NEG: Purchased status is read-only in edit mode`);
    await page.getByRole('button', { name: 'Stop editing' }).click().catch(() => {});
    // dot click → details panel
    await rowOf(page, TAGS[0]).locator('td').first().locator('*').first().click(); await page.waitForTimeout(1500);
    const pnl = flat(await page.locator('div.fixed').filter({ hasText: 'Purchase guidance' }).last().innerText().catch(() => ''));
    chk('INT-14', /Purchase guidance/.test(pnl) && pnl.includes(TAGS[0]) && /Purchased/.test(pnl), `clicking the priority dot opens the details panel (guide 1.1): "${pnl.slice(0, 160)}"`);
    await closePanel(page);
  });

  // ---------------------------------------------------------------- B. specification change → Reset → Unallocated Purchased Item
  let purchasedItemId = 0;
  await step('INT-20', async () => {
    const before = (await api.get(`/api/projects/${P}/equipment/unallocated-purchased`)).body ?? [];
    if (!otherSid) return;
    const noReason = await putEq(TAGS[0], { supplierIdentificationNo: otherSid, procurementAction: 'Reset' }, 'spec change Reset without reason');
    chk('INT-20', noReason.status < 300 || /reason/i.test(noReason.text), `Reset path: reason optional for Reset? (${noReason.status} ${noReason.text.slice(0, 160)})`);
    const r = await waitRow(api, A, x => x.purchaseStatus === 'To Be Purchased', 10);
    chk('INT-21', r?.purchaseStatus === 'To Be Purchased', `Reset: item goes back to To Be Purchased (${r?.purchaseStatus}) — guide 3.2 / §11`);
    const links = (await api.get(`${pkgUrl}/${pk1.id}/links`)).body ?? [];
    const old = (Array.isArray(links) ? links : links.items ?? []).find((l: any) => l.isEarlierSpecification);
    chk('INT-22', !!old && old.isActive === false, `old link kept in package history with "Earlier specification" (${JSON.stringify(old ?? {}).slice(0, 220)})`);
    const after = (await api.get(`/api/projects/${P}/equipment/unallocated-purchased`)).body ?? [];
    const item = after.find((x: any) => !before.some((b: any) => b.purchasedItemId === x.purchasedItemId));
    purchasedItemId = item?.purchasedItemId ?? 0;
    chk('INT-23', !!item && /\w/.test(String(item.purchasedItemNo ?? '')), `old order kept as an Unallocated Purchased Item with a permanent ID (${item?.purchasedItemNo}); disposition "${item?.disposition}"`);
    chk('INT-24', item?.disposition === 'Awaiting Decision', `new Purchased Item starts "Awaiting Decision" (${item?.disposition})`);
    chk('INT-25', (await guideItem(api, A))?.priority !== 'Purchased', `item returns to the purchase list with a recalculated priority (${(await guideItem(api, A))?.priority})`);
  });
  await step('INT-26', async () => {
    if (!purchasedItemId) { chk('INT-26', 'BLOCKED', 'no Purchased Item from the Reset case'); return; }
    const bad = await api.write('PUT', `/api/projects/${P}/purchased-items/${purchasedItemId}`, { disposition: 'Purchased', dispositionNotes: null }, 'invalid disposition');
    chk('INT-26', bad.status >= 400, `NEG: disposition "Purchased" refused — dispositions are separate from Purchase Status (${bad.status})`);
    const ok = await api.write('PUT', `/api/projects/${P}/purchased-items/${purchasedItemId}`, { disposition: 'Retain as Project Spare', dispositionNotes: `${QA} kept as spare by automation` }, 'set disposition on own purchased item');
    const it = ((await api.get(`/api/projects/${P}/equipment/unallocated-purchased`)).body ?? []).find((x: any) => x.purchasedItemId === purchasedItemId);
    chk('INT-27', ok.status < 300 && it?.disposition === 'Retain as Project Spare', `disposition saved (${ok.status}; ${it?.disposition})`);
    const h = (await api.get(`/api/projects/${P}/purchased-items/${purchasedItemId}/history`)).body;
    chk('INT-28', JSON.stringify(h ?? '').includes('Retain as Project Spare'), `purchased-item history records the disposition change`);
    const cand = (await api.get(`/api/projects/${P}/purchased-items/${purchasedItemId}/reassign-candidates`)).body;
    chk('INT-29', Array.isArray(cand) || Array.isArray(cand?.items), `reassign candidates listed (${JSON.stringify(cand).slice(0, 160)})`);
    const sp = (await api.get(`/api/spare-parts`, { search: TAGS[0] })).body;
    chk('INT-30', !JSON.stringify(sp ?? '').includes(String(it?.purchasedItemNo)), `"Retain as Project Spare" does not create a Spare Parts record (Q25)`);
    // UI: quick filter appears and lists the item
    await page.reload(); await openPgView(page).catch(async () => { await openProject(page); await openPgView(page); });
    const qf = page.locator('main').getByRole('button', { name: /Unallocated purchased/i }).first();
    chk('INT-31', await qf.count() > 0, `"Unallocated purchased" quick filter next to the progress bar (guide 1.2) — present: ${await qf.count() > 0}`);
    if (await qf.count()) { await qf.click(); await page.waitForTimeout(2000); chk('INT-32', flat(await page.locator('main').innerText()).includes(String(it?.purchasedItemNo)), `filter shows ${it?.purchasedItemNo} with its disposition`); await shot(page, 'int_unallocated'); }
  });
  await step('INT-35', async () => {
    // Q24: non-critical fields must not reset a purchased item. Make B purchased via its own package + OC.
    if (!otherSid) return;
    const pk2 = await apiCreatePkg(api, `${QA} ${STAMP} int amend`); await apiLink(api, pk2.id, [B]); await apiUploadDoc(page, sa.token, pk2.id, 'Order Confirmation');
    const r0 = await waitRow(api, B, x => x.purchaseStatus === 'Purchased');
    const nc = await putEq(TAGS[1], { tagDescription: 'QA PG2 CHANGED DESCRIPTION', remarks: 'qa pg2' }, 'non-critical change on purchased item');
    const r1 = await readRow(api, B);
    chk('INT-35', r0?.purchaseStatus === 'Purchased' && r1?.purchaseStatus === 'Purchased' && nc.status < 300 && !/procurementAction/.test(nc.text), `tag description / remarks change keeps Purchased, no Reset/Amended asked (Q24): ${nc.status} → ${r1?.purchaseStatus}`);
    const curB = (await own(TAGS[1]))?.supplierIdentificationNo; const sidB = sids.find(x => x !== curB) ?? otherSid;
    const noAct = await putEq(TAGS[1], { supplierIdentificationNo: sidB }, 'critical change without action');
    chk('INT-36', noAct.status >= 400 || /procurementAction|Reset|Amended/i.test(noAct.text), `NEG: Supplier ID change ${curB} → ${sidB} on a Purchased item needs a Reset/Amended choice (${noAct.status} ${noAct.text.slice(0, 160)})`);
    const amNo = await putEq(TAGS[1], { supplierIdentificationNo: sidB, procurementAction: 'Amended' }, 'amended without reason');
    chk('INT-37', amNo.status >= 400, `NEG: Amended without reason / PO is refused (${amNo.status} ${amNo.text.slice(0, 120)})`);
    const am = await putEq(TAGS[1], { supplierIdentificationNo: sidB, procurementAction: 'Amended', procurementReason: `${QA} supplier amended PO`, poNumber: `QA-AM-${STAMP}`, poDate: '2026-12-05' }, 'amended with reason');
    const r2 = await readRow(api, B);
    chk('INT-38', am.status < 300 && r2?.purchaseStatus === 'Purchased', `Amended keeps the item Purchased (${am.status}; ${r2?.purchaseStatus}; PO ${r2?.poNumber})`);
    await apiArchive(api, pk2.id);
  });

  // ---------------------------------------------------------------- C. lead time override (panel) ↔ priority
  await step('INT-40', async () => {
    // a route with a known duration, so the latest PO date can be calculated (resetRows clears manual routes)
    await api.write('PUT', `/api/projects/${P}/equipment/purchase/${C}/route`, { legs: [{ legNo: 1, fromType: 'Supplier', fromName: null, toType: 'ProjectSite', toName: null, transportMode: 'Sea', durationWeeks: 4 }] }, 'purchase guidance v2: own manual route with duration for INT-44');
    const g0 = await guideItem(api, C);
    await closePanel(page); await page.reload(); await openPgView(page).catch(async () => { await openProject(page); await openPgView(page); }); await loadAllRows(page, 200); await colFilter(page, 'TAG NO', TAGS[4]);
    await rowOf(page, TAGS[4]).locator('td').first().locator('*').first().click(); await page.waitForTimeout(1500);
    const pnl = page.locator('div.fixed').filter({ hasText: 'Purchase guidance' }).last();
    const ptxt = flat(await pnl.innerText());
    chk('INT-40', /REQUIRED AT (WORKSHOP|SITE)/.test(ptxt) && /LATEST PO DATE/.test(ptxt) && /LEAD TIME/.test(ptxt) && /Route/.test(ptxt), `panel explains required date, latest PO date, lead time and route (§8 example)`);
    await pnl.getByRole('button', { name: 'Override lead time' }).click(); await page.waitForTimeout(500);
    const save = pnl.getByRole('button', { name: 'Save override' });
    await pnl.locator('input[type=number]').fill('14');
    let noReasonBlocked = await save.isDisabled();
    if (!noReasonBlocked) { await save.click(); await page.waitForTimeout(1500); noReasonBlocked = Number((await guideItem(api, C))?.leadTimeWeeks) !== 14; }
    chk('INT-41', noReasonBlocked, `NEG: lead-time override without a reason is not saved (button disabled=${await save.isDisabled().catch(() => '-')})`);
    if (!(await save.isVisible().catch(() => false))) await pnl.getByRole('button', { name: 'Override lead time' }).click().catch(() => {});
    await pnl.locator('input[type=number]').fill('-3'); await pnl.locator('textarea').fill(`${QA} negative`);
    if (await save.isEnabled()) { await save.click(); await page.waitForTimeout(1500); }
    chk('INT-42', Number((await guideItem(api, C))?.leadTimeWeeks) !== -3, `NEG: negative lead time not stored (${(await guideItem(api, C))?.leadTimeWeeks})`);
    if (!(await save.isVisible().catch(() => false))) await pnl.getByRole('button', { name: 'Override lead time' }).click().catch(() => {});
    await pnl.locator('input[type=number]').fill('14'); await pnl.locator('textarea').fill(`${QA} supplier quoted 14 weeks`); await save.click(); await page.waitForTimeout(2500);
    const g1 = await guideItem(api, C);
    chk('INT-43', Number(g1?.leadTimeWeeks) === 14 && /override|project/i.test(String(g1?.leadTimeSource)) && String(g1?.leadTimeOverrideReason).toUpperCase().includes('14 WEEKS'), `override stored: ${g1?.leadTimeWeeks} wk (${g1?.leadTimeSource}; "${g1?.leadTimeOverrideReason}")`);
    chk('INT-44', g1?.latestPoDate !== g0?.latestPoDate && g1?.isLongLead === true, `latest PO date recalculated (${String(g0?.latestPoDate).slice(0, 10)} → ${String(g1?.latestPoDate).slice(0, 10)}), long lead ≥ 8 wk = ${g1?.isLongLead}`);
    chk('INT-45', g1?.masterLeadTimeWeeks === g0?.masterLeadTimeWeeks, `Master Equipment lead time unchanged (${g0?.masterLeadTimeWeeks} → ${g1?.masterLeadTimeWeeks}) — Q18`);
    const lh = (await api.get(`/api/projects/${P}/purchase-guidance/lead-time/${g1?.masterEquipmentId}/history`)).body;
    chk('INT-46', JSON.stringify(lh ?? '').includes('14'), `lead-time override audited (${Array.isArray(lh) ? lh.length : '?'} history rows)`);
    // Reset to master
    const btns47 = (await pnl.getByRole('button').allInnerTexts()).map(t => flat(t)).filter(Boolean);
    const rb = pnl.getByRole('button', { name: /Reset|Remove|Clear|Use master|Revert/i }).first();
    const hasReset = await rb.isVisible().catch(() => false);
    if (hasReset) {
      const rbText = flat(await rb.innerText()); let nativeMsg = ''; page.once('dialog', d => { nativeMsg = `${d.type()}: ${d.message()}`; d.accept().catch(() => {}); });
      await rb.click(); await page.waitForTimeout(2500);
      await shot(page, 'int47_after_reset_click'); rec('INT-47-dbg', 'OBSERVE', `clicked "${rbText}"; native dialog: ${nativeMsg || 'none'}; panel buttons: ${btns47.join(' | ')}; dialog: ${flat(await page.locator('div.fixed').last().innerText().catch(() => '')).slice(0, 300)}`);
      const rs = page.locator('div.fixed').last().locator('textarea, input[type="text"]').last();
      if (await rs.isVisible().catch(() => false)) { await rs.fill(`${QA} reset to rule`); await page.locator('div.fixed').last().getByRole('button', { name: /Save|Confirm|Reset|Remove/i }).last().click().catch(() => {}); }
      await page.waitForTimeout(2000);
    }
    const g2 = await guideItem(api, C);
    if (!hasReset) chk('INT-47b', false, `no Reset / Remove override button in the panel after an override (buttons: ${btns47.join(' | ')})`);
    chk('INT-47', !/project|override/i.test(String(g2?.leadTimeSource)), `lead-time override can be reset to the master/rule value (${g2?.leadTimeSource} ${g2?.leadTimeWeeks} wk)`);
    await closePanel(page);
  });

  // ---------------------------------------------------------------- D. Ship From master value, Delivery Address from Ship To
  await step('INT-50', async () => {
    const items = (await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? [];
    const master = items.find((x: any) => /master/i.test(String(x.shipFromSource)) && x.effectiveShipFrom);
    const ws = items.find((x: any) => /workshop/i.test(String(x.effectiveShipTo)));
    const site = items.find((x: any) => /site/i.test(String(x.effectiveShipTo)));
    chk('INT-50', !!master || 'OBSERVE', `a row inheriting Ship From from Master exists (${master?.tagNumber ?? 'none on 2609-01'}: ${master?.effectiveShipFrom})`);
    if (master) {
      await page.getByRole('button', { name: 'Reset Filters' }).click(); await loadAllRows(page); await colFilter(page, 'TAG NO', master.tagNumber);
      const sf = flat(await (await cellOf(page, master.tagNumber, 'SHIP FROM')).innerText());
      chk('INT-51', /Master/i.test(sf), `Ship From shows the master value with a "Master" badge (guide 1.3): "${sf}"`);
    }
    const wsLoc = (((await api.get('/api/route-configurator')).body?.locations ?? []) as any[]).find(l => /workshop/i.test(`${l.type} ${l.name}`) && l.isActive);
    if (ws && !wsLoc?.address) chk('INT-52', 'OBSERVE', `Ship To = TPS Workshop but the TPS Workshop location has no address in Route Configurator → Delivery Address empty (${ws.tagNumber}); config gap, not tested`);
    else chk('INT-52', !ws || /workshop|TPS/i.test(String(ws.deliveryAddressSource)) || !!ws.deliveryAddress, `Ship To = TPS Workshop → Delivery Address from the workshop (${ws?.tagNumber}: "${ws?.deliveryAddress}" / ${ws?.deliveryAddressSource})`);
    chk('INT-53', !site || /site|project/i.test(String(site.deliveryAddressSource)) || site.deliveryAddress == null, `Ship To = Project Site → Delivery Address from the project site (${site?.tagNumber}: "${site?.deliveryAddress}" / ${site?.deliveryAddressSource})`);
  });

  await step('INT-55', async () => {
    const sk = await api.get(`/api/projects/${P}/skid-routes`);
    chk('INT-55', sk.status === 200, `Skid/Module route overrides endpoint (Q7 "manual input by skid") ${sk.status}: ${JSON.stringify(sk.body).slice(0, 200)}`);
    const loc = ((await api.get('/api/route-configurator')).body?.locations ?? []) as any[];
    const ws = loc.find(l => /workshop/i.test(`${l.type} ${l.name}`) && l.isActive);
    chk('INT-56', 'OBSERVE', `active TPS Workshop location (source of the workshop Delivery Address): ${ws ? `${ws.name} — ${ws.address ?? 'no address'}` : 'none configured'}`);
  });

  // ---------------------------------------------------------------- E. Supplier Quotation (T3 lock) + link to package
  await step('INT-60', async () => {
    await closePanel(page);
    await openTab(page, 'Documents'); await page.getByRole('button', { name: 'Upload Document' }).click(); await page.waitForTimeout(2000);
    await page.locator('select').first().selectOption({ label: 'PROCUREMENT / PURCHASING' }); await page.waitForTimeout(800);
    const types = (await page.locator('select').nth(1).locator('option').allTextContents()).map(s => s.trim());
    await page.locator('select').nth(1).selectOption({ label: 'SUPPLIER QUOTATION' }); await page.waitForTimeout(800);
    const vis = page.locator('select').filter({ has: page.locator('option', { hasText: 'T3 - TPS Internal' }) }).first();
    const visVal = await vis.evaluate((s: any) => s.options[s.selectedIndex]?.textContent?.trim());
    chk('INT-60', types.includes('SUPPLIER QUOTATION'), `PROCUREMENT / PURCHASING offers Supplier Quotation (types: ${types.join(' / ')})`);
    chk('INT-61', await vis.isDisabled() && visVal === 'T3 - TPS Internal', `Supplier Quotation visibility locked to T3 (Q29): disabled=${await vis.isDisabled()} value=${visVal}`);
    await page.getByRole('button', { name: 'Cancel' }).click().catch(() => {});
    const q = await api.get(`${pkgUrl}/${pk1.id}/quotation-options`);
    chk('INT-62', q.status === 200, `package quotation options (link existing Supplier Quotation) ${q.status}: ${JSON.stringify(q.body).slice(0, 160)}`);
  });

  // ---------------------------------------------------------------- F. Audit Log (Q33 "capture everything")
  await step('INT-70', async () => {
    await purchasePatch(api, [chg(fx.ids[6], 'remarks', `qa pg2 audit ${STAMP}`, (await readRow(api, fx.ids[6]))?.remarks ?? '')], 'audit probe edit');
    await page.goto(`${ENV.baseUrl}/audit-log`); await page.waitForTimeout(3500);
    const t = flat(await page.locator('main').innerText());
    chk('INT-70', t.includes(pk1.no) && /PO PACKAGES/.test(t), `Audit Log lists PO Package actions (${pk1.no})`);
    const purchaseRow = /PURCHASE|EQUIPMENT/.test(t) && t.includes('UPDATE');
    chk('INT-71', /PURCHASE DATA|PURCHASE GUIDANCE/i.test(t) || purchaseRow, `Audit Log lists the inline purchase edit (Q33) — ${/PURCHASE DATA|PURCHASE GUIDANCE/i.test(t) ? 'found' : 'not found in the latest page'}`);
    chk('INT-72', /MILESTONE/i.test(t) || 'OBSERVE', `Audit Log lists milestone changes — ${/MILESTONE/i.test(t) ? 'found' : 'not on the latest page (run milestones spec first)'}`);
    await shot(page, 'int_audit');
  });

  // ---------------------------------------------------------------- G. View only for a non-assigned engineer (guide 2.7)
  await step('INT-80', async () => {
    const en = await apiAs(browser, 'engineer');
    const acc = (await en.api.get(`/api/projects/24/po-packages/access`)).body;
    chk('INT-80', acc?.canEdit === false && /Only Super Admin/.test(String(acc?.message)), `engineer NOT assigned to 2607-04 → canEdit false ("${acc?.message}")`);
    const w = await en.api.write('POST', `/api/projects/24/po-packages`, { supplierId: 1, shipTo: 'ProjectSite', description: `${QA} must fail` }, 'non-assigned engineer must not create');
    chk('INT-81', w.status === 403, `NEG: non-assigned engineer POST package → ${w.status}`);
    // no-op change (value = current value) on a 2607-04 row: proves authorisation without changing anyone's data
    const row24 = ((await api.get(`/api/projects/24/equipment`, { pageSize: 5 })).body?.items ?? [])[0];
    if (row24) {
      const cur = row24.remarks ?? '';
      const pw = await en.api.write('PATCH', `/api/projects/24/equipment/purchase`, { changes: [chg(row24.revisionEquipmentId, 'remarks', cur || null, cur)] }, 'non-assigned engineer no-op purchase patch (value unchanged)');
      chk('INT-82', pw.status === 403, `NEG: non-assigned engineer PATCH purchase data on 2607-04 (no-op) → ${pw.status} ${pw.text.slice(0, 140)}`);
    } else chk('INT-82', 'BLOCKED', '2607-04 has no equipment rows to try');
    await openProject(en.page, '2607-04'); await openTab(en.page, 'PO Packages');
    await en.page.locator('main').getByText(/View only|New PO Package/).first().waitFor({ timeout: 30000 }).catch(() => {});
    const vt = flat(await en.page.locator('main').innerText());
    const np = await en.page.getByRole('button', { name: 'New PO Package' }).count();
    chk('INT-83', /View only/i.test(vt) && np === 0, `UI: "View only" shown=${/View only/i.test(vt)}, New PO Package buttons=${np} (url ${en.page.url()})`);
    await en.close();
  });

  // ---------------------------------------------------------------- cleanup
  await closePanel(page); await clearLeadTime(); await api.write('PUT', `/api/projects/${P}/equipment/purchase/${C}/route`, { legs: [] }, 'purchase guidance v2: clear own manual route');
  await archiveOwnPackages(api);
  for (const t of TAGS.slice(0, 2)) { const cur = (await own(t))?.supplierIdentificationNo; if (cur && origSid[t] && cur !== origSid[t]) await putEq(t, { supplierIdentificationNo: origSid[t], tagDescription: 'ABBREVIATION', procurementAction: undefined }, 'restore own supplier ID'); }
  await resetRows(api, fx);
  await sa.close();
  verdict('INT');
});
