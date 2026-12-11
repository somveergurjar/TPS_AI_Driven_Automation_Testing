// End to end: milestones → required date / priority → To Be Purchased → PO Package → link → Purchase Order upload → Purchased + PO No./Date
// in the Purchase Guidance View → archive → back to To Be Purchased → milestones restored.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section H.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/purchase-guidance-e2e.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: own fixture row QPG2-ABV003 only; package "QA PG2 <stamp> e2e" (archived at the end); 2609-01 milestones restored to their pre-test values.
// Do not run in parallel with po-packages.spec.ts (same fixture rows).
import { test } from '@playwright/test';
import * as fs from 'fs';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { flat, shot } from '../support/scratch';
import {
  P, QA, STAMP, TAGS, chk, verdict, step, stepPage, ensureFixture, readRow, resetRows, purchasePatch, chg, pkgUrl, ownPackages, archiveOwnPackages,
  openProject, openPgView, colFilter, loadAllRows, cellOf, uniquePdf,
} from './setup';

const MS = `/api/projects/${P}/milestones`;
const iso = (d: any) => String(d ?? '').slice(0, 10);

test('Purchase Guidance end to end', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const fx = await ensureFixture(api); const id = fx.ids[2]; const tag = TAGS[2];
  await archiveOwnPackages(api); await resetRows(api, fx);
  const orig = (await api.get(MS)).body;
  if (orig?.isConfirmed) { chk('E2E-00', 'BLOCKED', 'milestones confirmed on 2609-01 — not changing them'); verdict('E2E'); return; }
  const guide = async () => ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []).find((x: any) => x.revisionEquipmentId === id);
  const g0 = await guide();
  chk('E2E-00', !!g0, `own row ${tag} present in /purchase-guidance: ${JSON.stringify(g0 ?? {}).slice(0, 260)}`);
  let pkgId = 0; let pkgNo = '';

  await step('E2E-01', async () => {
    const r = await api.write('PUT', MS, { clientDapDate: '2027-06-30', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 8, fatNotApplicable: false, fabricationNotApplicable: false, overrides: [], reason: `${QA} e2e milestones` }, 'purchase guidance v2: e2e milestones');
    chk('E2E-01', r.status === 200, `milestones saved (PUT ${r.status} ${r.status >= 300 ? r.text.slice(0, 160) : ''})`);
    const g = await guide();
    chk('E2E-02', !!g?.requiredDate, `guidance for ${tag} changes once milestones exist (required date / priority recalculated): ${JSON.stringify(g ?? {}).match(/"(required[A-Za-z]*|priority[A-Za-z]*|latestPo[A-Za-z]*)":[^,]*/g)?.join(' ') ?? ''}`);
  });
  await step('E2E-03', async () => {
    const cur = (await readRow(api, id))?.purchaseStatus;
    const r = cur === 'To Be Purchased' ? { status: 200 } : await purchasePatch(api, [chg(id, 'purchaseStatus', 'To Be Purchased', cur ?? '')], 'e2e: mark to be purchased');
    chk('E2E-03', r.status < 300 && (await readRow(api, id))?.purchaseStatus === 'To Be Purchased', `${tag} → To Be Purchased (${r.status})`);
  });
  await step('E2E-04', async () => {
    const opts = (await api.get(`${pkgUrl}/options`)).body;
    const sup = (opts?.suppliers ?? []).find((s: any) => s.supplierName === fx.supplier) ?? opts?.suppliers?.[0];
    const r = await api.write('POST', pkgUrl, { supplierId: sup?.supplierId, shipTo: 'ProjectSite', description: `${QA} ${STAMP} e2e` }, 'e2e: create package');
    const pk = (await ownPackages(api)).find((p: any) => String(p.description).toUpperCase() === `${QA} ${STAMP} e2e`.toUpperCase());
    pkgId = pk?.poPackageId; pkgNo = pk?.packageNo;
    chk('E2E-04', r.status < 300 && !!pkgId, `package created ${pkgNo} (${r.status})`);
    const l = await api.write('POST', `${pkgUrl}/${pkgId}/links`, { revisionEquipmentIds: [id], exceptionLinkType: null, reason: null }, 'e2e: link own row');
    const row = await readRow(api, id);
    chk('E2E-05', l.status < 300 && row?.purchaseStatus !== 'Purchased', `linked ${tag} (${l.status}); still ${row?.purchaseStatus} until a PO is uploaded`);
  });
  await step('E2E-06', async () => {
    const f = uniquePdf('e2e purchase order');
    const r = await page.request.post(`${ENV.apiUrl}${pkgUrl}/${pkgId}/documents`, {
      headers: { authorization: sa.token }, timeout: 180000,
      multipart: { subcategory: 'Purchase Order', mode: 'New', documentName: `${pkgNo} Purchase Order QA`, poNumber: `QA-E2E-${STAMP}`, poDate: '2026-12-02', file: { name: f.split(/[\\/]/).pop()!, mimeType: 'application/pdf', buffer: fs.readFileSync(f) } },
    });
    console.log(`API WRITE | POST ${pkgUrl}/${pkgId}/documents | e2e: upload own PO`);
    let row: any; for (let i = 0; i < 20; i++) { row = await readRow(api, id); if (row?.purchaseStatus === 'Purchased') break; await page.waitForTimeout(2000); }
    chk('E2E-06', r.status() < 300 && row?.purchaseStatus === 'Purchased', `PO upload (${r.status()}) → ${tag} Purchased (${row?.purchaseStatus})`);
    chk('E2E-07', row?.poNumber === `QA-E2E-${STAMP}` && iso(row?.poDate) === '2026-12-02', `PO No./Date on the equipment row: ${row?.poNumber} ${iso(row?.poDate)}`);
    const g = await guide();
    chk('E2E-08', /purchased/i.test(JSON.stringify(g ?? {})), `guidance shows the item as Purchased`);
  });
  await step('E2E-09', async () => {
    await openProject(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', tag);
    const st = flat(await (await cellOf(page, tag, 'PURCHASE STATUS')).innerText());
    const pk = flat(await (await cellOf(page, tag, 'PO PACKAGE')).innerText());
    const po = flat(await (await cellOf(page, tag, 'PO NO.')).innerText());
    chk('E2E-09', /PURCHASED/i.test(st) && pk.includes(pkgNo), `PG view: status "${st}", package "${pk}"`);
    chk('E2E-10', po.includes(`QA-E2E-${STAMP}`), `PG view PO NO. column: "${po}"`);
    await shot(page, 'e2e_pg_view');
  });
  await step('E2E-11', async () => {
    const a = await api.write('POST', `${pkgUrl}/${pkgId}/archive`, { reason: `${QA} e2e archive` }, 'e2e: archive own package', 120000);
    const row = await readRow(api, id);
    chk('E2E-11', a.status < 300 && row?.purchaseStatus !== 'Purchased', `archive (${a.status} ${a.text.slice(0, 120)}) → ${tag} ${row?.purchaseStatus}`);
    chk('E2E-12', !row?.poNumber, `PO No. cleared from the row after archive (${row?.poNumber})`);
  });

  // restore
  const back = await api.write('PUT', MS, {
    clientDapDate: orig?.clientDapDate ?? null, workshopToSiteWeeks: orig?.workshopToSiteWeeks ?? null, fatAllowanceWeeks: orig?.fatAllowanceWeeks ?? 3,
    fabricationWeeks: orig?.fabricationWeeks ?? null, fatNotApplicable: !!orig?.fatNotApplicable, fabricationNotApplicable: !!orig?.fabricationNotApplicable,
    overrides: ['workshopShipOut', 'fatStart', 'fabricationStart'].map(key => ({ key, date: null, resetToSystem: true })), reason: `${QA} restore`,
  }, 'purchase guidance v2: restore milestones');
  chk('E2E-98', back.status === 200 && iso((await api.get(MS)).body?.clientDapDate) === iso(orig?.clientDapDate), `milestones restored (${back.status})`);
  await archiveOwnPackages(api); await resetRows(api, fx);
  await sa.close();
  verdict('E2E');
});
