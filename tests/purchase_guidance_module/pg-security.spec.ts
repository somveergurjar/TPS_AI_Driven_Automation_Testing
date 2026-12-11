// Security / API hardening for Purchase Guidance, PO Packages, Milestones, Sites and Route Configurator.
// Authentication (no / bad token), cross-project ID tampering (2609-01 ids via 2611-01 URLs), authorisation (non-assigned engineer),
// stored XSS + SQL-like input, mass assignment / immutable fields, upload validation, optimistic-concurrency check, CSV formula injection,
// writes to an archived package, field limits at the API.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section J.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-security.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: own rows QPG2-ABV006/007 and own packages "QA PG2 …" only; every probe on someone else's project is read-only or a no-op.
import { test, request as pwRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { flat, OUT } from '../support/scratch';
import {
  P, P2, QA, STAMP, TAGS, chk, verdict, step, stepPage, ensureFixture, readRow, resetRows, purchasePatch, chg, pkgUrl, archiveOwnPackages,
  apiCreatePkg, apiLink, apiArchive, apiUploadDoc, openProject, openTab, openPgView, loadAllRows, colFilter, cellOf, uniquePdf,
} from './setup';

const XSS = `<img src=x onerror="window.__pgxss=1">QA PG2 XSS ${STAMP}`;
const SQLI = `QA PG2 ' OR '1'='1'; DROP TABLE x;-- ${STAMP}`;

test('Purchase Guidance security', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const fx = await ensureFixture(api); const [R6, R7] = [fx.ids[5], fx.ids[6]];
  await archiveOwnPackages(api); await resetRows(api, fx);
  const own = await apiCreatePkg(api, `${QA} ${STAMP} sec`);

  // ---------------------------------------------------------------- authentication
  await step('SEC-01', async () => {
    const anon = await pwRequest.newContext({ ignoreHTTPSErrors: true });
    const eps = [`/api/projects/${P}/po-packages`, `/api/projects/${P}/purchase-guidance`, `/api/projects/${P}/milestones`, `/api/projects/${P}/equipment/purchase/options`, `/api/route-configurator`, `/api/clients/1/sites`, `${pkgUrl}/${own.id}/documents`];
    const noTok: string[] = [], badTok: string[] = [];
    for (const e of eps) {
      const a = await anon.get(`${ENV.apiUrl}${e}`); if (a.status() !== 401) noTok.push(`${e} ${a.status()}`);
      const b = await anon.get(`${ENV.apiUrl}${e}`, { headers: { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.invalid' } }); if (b.status() !== 401) badTok.push(`${e} ${b.status()}`);
    }
    chk('SEC-01', noTok.length === 0, `no token → 401 on ${eps.length} endpoints (${noTok.join(', ') || 'all 401'})`);
    chk('SEC-02', badTok.length === 0, `forged token → 401 (${badTok.join(', ') || 'all 401'})`);
    const w = await anon.post(`${ENV.apiUrl}${pkgUrl}`, { data: { supplierId: 1, shipTo: 'ProjectSite', description: `${QA} anon` } });
    chk('SEC-03', w.status() === 401, `anonymous POST package → ${w.status()}`);
    await anon.dispose();
  });

  // ---------------------------------------------------------------- cross-project ID tampering (2609-01 package via 2611-01 URL)
  await step('SEC-10', async () => {
    const base2 = `/api/projects/${P2.id}/po-packages/${own.id}`;
    const g = await api.get(base2); const l = await api.get(`${base2}/links`); const d = await api.get(`${base2}/documents`); const h = await api.get(`${base2}/history`);
    chk('SEC-10', [g, l, d, h].every(r => r.status === 404 || r.status === 403), `2609-01 package ${own.no} read via 2611-01 URL → get/links/documents/history ${[g, l, d, h].map(r => r.status).join('/')} (history body: ${h.text.slice(0, 160)})`);
    const lk = await api.write('POST', `${base2}/links`, { revisionEquipmentIds: [R6], exceptionLinkType: null, reason: null }, 'cross-project link must fail');
    chk('SEC-11', lk.status === 404 || lk.status === 403 || lk.status === 400, `link via the wrong project → ${lk.status}`);
    const ar = await api.write('POST', `${base2}/archive`, { reason: 'cross-project archive must fail' }, 'cross-project archive must fail');
    chk('SEC-12', ar.status === 404 || ar.status === 403 || ar.status === 400, `archive via the wrong project → ${ar.status}; package still ${((await api.get(pkgUrl)).body ?? []).find((p: any) => p.poPackageId === own.id)?.status}`);
    const xr = await apiLink(api, own.id, [((await api.get(`/api/projects/${P2.id}/purchase-guidance`)).body?.items ?? [])[0]?.revisionEquipmentId ?? 999999999]);
    chk('SEC-13', xr.status >= 400, `linking equipment of another project into a 2609-01 package refused (Q30 "PO belongs to one project") → ${xr.status}`);
    const pg2 = (await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? [];
    chk('SEC-14', !pg2.some((x: any) => String(x.pidNumber ?? '').startsWith(P2.number)), `2609-01 guidance contains no 2611-01 rows`);
    const big = await api.get(`/api/projects/999999/po-packages`);
    chk('SEC-15', big.status === 404 || big.status === 403, `unknown project id 999999 → ${big.status} ${big.text.slice(0, 80)}`);
  });

  // ---------------------------------------------------------------- authorisation (engineer)
  await step('SEC-20', async () => {
    const en = await apiAs(browser, 'engineer');
    const pk24 = await en.api.get(`/api/projects/24/po-packages/access`);
    chk('SEC-20', pk24.body?.canEdit === false, `engineer not assigned to 2607-04: canEdit=${pk24.body?.canEdit}`);
    const row24 = ((await api.get(`/api/projects/24/equipment`, { pageSize: 5 })).body?.items ?? [])[0];
    if (row24) {
      const cur = row24.remarks ?? '';
      const pw = await en.api.write('PATCH', `/api/projects/24/equipment/purchase`, { changes: [chg(row24.revisionEquipmentId, 'remarks', cur || null, cur)] }, 'non-assigned engineer no-op purchase patch (value unchanged)');
      chk('SEC-21', pw.status === 403, `NEG: non-assigned engineer may not edit purchase data on 2607-04 (no-op PATCH) → ${pw.status} ${pw.text.slice(0, 100)}`);
    }
    const ms = await en.api.write('POST', `/api/projects/24/milestones/preview`, { clientDapDate: '2027-06-30', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 8, fatNotApplicable: false, fabricationNotApplicable: false, overrides: [] }, 'non-assigned engineer milestone preview (no write)');
    chk('SEC-22', 'OBSERVE', `non-assigned engineer milestone preview on 2607-04 → ${ms.status} (read-only calculation)`);
    const rc = await en.api.write('POST', `/api/route-configurator/locations`, { name: `${QA} must fail`, type: 'Hub', isActive: false }, 'engineer must not write route config');
    chk('SEC-23', rc.status === 403, `engineer POST route-configurator location → ${rc.status}`);
    const st = await en.api.write('POST', `/api/clients/1/sites`, { siteName: `${QA} SITE must fail`, deliveryAddress: 'x', country: 'Denmark' }, 'engineer site create');
    chk('SEC-24', 'OBSERVE', `engineer POST plant-owner site → ${st.status} (spec does not say who maintains sites)`);
    if (st.status < 300 && st.body?.clientSiteId) await api.write('DELETE', `/api/clients/1/sites/${st.body.clientSiteId}`, undefined, 'deactivate site created by engineer probe');
    await en.close();
  });

  // ---------------------------------------------------------------- stored XSS / SQL-like input
  await step('SEC-30', async () => {
    const x = await apiCreatePkg(api, XSS);
    chk('SEC-30', !!x.id, `package with HTML/script in the description accepted as text (${x.status})`);
    const s = await apiCreatePkg(api, SQLI);
    const sq = ((await api.get(pkgUrl)).body ?? []).find((p: any) => p.poPackageId === s.id);
    chk('SEC-31', sq?.description === SQLI, `SQL-like description stored literally, no error (${s.status})`);
    const old = (await readRow(api, R6))?.remarks ?? '';
    const pr = await purchasePatch(api, [chg(R6, 'remarks', XSS.slice(0, 120), old)], 'xss in remarks of own row');
    chk('SEC-32', pr.status < 300, `HTML in Remarks accepted as text (${pr.status})`);
    await openProject(page); await openTab(page, 'PO Packages'); await page.locator('main').getByText(`QA PG2 XSS ${STAMP}`).first().waitFor({ timeout: 45000 }).catch(() => {});
    const fired1 = await page.evaluate(() => (window as any).__pgxss === 1);
    chk('SEC-33', !fired1 && (await page.locator('main').getByText(`QA PG2 XSS ${STAMP}`).count()) > 0, `PO Packages list renders the payload as text, script not executed (fired=${fired1})`);
    await openPgView(page); await page.waitForTimeout(4000); await loadAllRows(page); await colFilter(page, 'TAG NO', TAGS[5]);
    const fired2 = await page.evaluate(() => (window as any).__pgxss === 1);
    const cell = flat(await (await cellOf(page, TAGS[5], 'REMARKS')).innerText());
    chk('SEC-34', !fired2 && /IMG SRC|img src/i.test(cell), `PG view Remarks renders the payload as text (fired=${fired2}; "${cell.slice(0, 60)}")`);
    await apiArchive(api, x.id); await apiArchive(api, s.id);
    const cs = await api.get(`${pkgUrl}/${own.id}/candidates`, { includeOtherPackages: false, search: `' OR 1=1 --` });
    chk('SEC-35', cs.status < 500, `candidate search with SQL-like text → ${cs.status} (no 500)`);
  });

  // ---------------------------------------------------------------- mass assignment / immutable fields / limits
  await step('SEC-40', async () => {
    const r = await api.write('POST', pkgUrl, { supplierId: ((await api.get(`${pkgUrl}/options`)).body?.suppliers ?? [])[0]?.supplierId, shipTo: 'ProjectSite', description: `${QA} ${STAMP} mass`, packageNo: 'HACK-PO9Z', status: 'Archived', createdByName: 'hacker', projectId: P2.id }, 'mass assignment probe');
    const pk = ((await api.get(pkgUrl)).body ?? []).find((p: any) => String(p.description).toUpperCase() === `${QA} ${STAMP} mass`.toUpperCase());
    chk('SEC-40', !!pk && pk.packageNo !== 'HACK-PO9Z' && pk.status === 'Active' && pk.createdByName !== 'hacker' && pk.projectId === P, `client-sent packageNo/status/createdBy/projectId ignored (${r.status}: ${pk?.packageNo}, ${pk?.status}, ${pk?.createdByName}, project ${pk?.projectId})`);
    if (pk) {
      const u = await api.write('PUT', `${pkgUrl}/${pk.poPackageId}`, { description: `${QA} ${STAMP} mass`, packageNo: 'HACK-PO9Y', supplierId: 999 }, 'immutable fields probe');
      const pk2 = ((await api.get(pkgUrl)).body ?? []).find((p: any) => p.poPackageId === pk.poPackageId);
      chk('SEC-41', pk2?.packageNo === pk.packageNo && pk2?.supplierId === pk.supplierId, `Package ID and supplier immutable after create (PUT ${u.status}: ${pk2?.packageNo}, supplier ${pk2?.supplierId})`);
      const neg = await api.write('PUT', `${pkgUrl}/${pk.poPackageId}`, { description: `${QA} ${STAMP} mass`, currency: 'EUR', poPrice: -5 }, 'negative price');
      chk('SEC-42', neg.status >= 400, `API refuses negative PO price (${neg.status})`);
      const cur = await api.write('PUT', `${pkgUrl}/${pk.poPackageId}`, { description: `${QA} ${STAMP} mass`, currency: 'ZZZ', poPrice: 10 }, 'unknown currency');
      chk('SEC-43', cur.status >= 400, `API refuses unknown currency "ZZZ" (${cur.status})`);
      const long = await api.write('PUT', `${pkgUrl}/${pk.poPackageId}`, { description: 'X'.repeat(1001) }, 'description over 1000');
      chk('SEC-44', long.status >= 400, `API refuses description > 1000 chars (${long.status})`);
      await apiArchive(api, pk.poPackageId);
    }
    const ship = await api.write('POST', pkgUrl, { supplierId: 1, shipTo: 'Moon', description: `${QA} ${STAMP} badship` }, 'invalid ship to');
    chk('SEC-45', ship.status >= 400, `invalid Ship To "Moon" refused (${ship.status})`);
  });

  // ---------------------------------------------------------------- upload validation
  await step('SEC-50', async () => {
    const dir = path.join(OUT, 'sec'); fs.mkdirSync(dir, { recursive: true });
    const uniq = `${STAMP} ${Date.now()}`;
    const exe = path.join(dir, "qa_pg2.exe"); fs.writeFileSync(exe, Buffer.from(`MZ QA PG2 not a real program ${uniq}`));
    const html = path.join(dir, "qa_pg2.html"); fs.writeFileSync(html, `<script>alert(1)</script> ${uniq}`);
    const empty = path.join(dir, 'qa_pg2_empty.pdf'); fs.writeFileSync(empty, '');
    const fake = path.join(dir, "qa_pg2_fake.pdf"); fs.writeFileSync(fake, Buffer.from(`MZ exe bytes renamed to pdf ${uniq}`));
    const fresh = async (t: string) => (await apiCreatePkg(api, `${QA} ${STAMP} up ${t}`)).id;
    const r1 = await apiUploadDoc(page, sa.token, await fresh('exe'), 'Other Procurement Document', { file: exe, mime: 'application/x-msdownload' });
    chk('SEC-50', r1.status >= 400, `.exe upload refused (${r1.status} ${r1.text.slice(0, 100)})`);
    const r2 = await apiUploadDoc(page, sa.token, await fresh('html'), 'Other Procurement Document', { file: html, mime: 'text/html' });
    chk('SEC-51', r2.status >= 400, `.html upload refused (${r2.status} ${r2.text.slice(0, 100)})`);
    const r3 = await apiUploadDoc(page, sa.token, await fresh('empty'), 'Packing List', { file: empty });
    chk('SEC-52', r3.status >= 400, `empty (0-byte) file refused (${r3.status} ${r3.text.slice(0, 100)})`);
    const r4 = await apiUploadDoc(page, sa.token, await fresh('fake'), 'Packing List', { file: fake });
    chk('SEC-53', r4.status >= 400 || 'OBSERVE', `exe bytes renamed .pdf → ${r4.status} ${r4.text.slice(0, 100)} (content sniffing)`);
    const tp = await fresh('trav');
    const r5 = await apiUploadDoc(page, sa.token, tp, 'Packing List', { file: uniquePdf('traversal'), fileName: '../../../qa_pg2_traversal.pdf' });
    const dr = await api.get(`${pkgUrl}/${tp}/documents`); const docs = JSON.stringify(dr.body ?? '');
    chk('SEC-54', r5.status >= 400 || !docs.includes('../'), `path-traversal file name neutralised (${r5.status} ${r5.text.slice(0, 80)}; stored: ${(docs.match(/[^"]*traversal[^"]*/g) ?? []).join(', ').slice(0, 160)})`);
    const r6 = await apiUploadDoc(page, sa.token, await fresh('sub'), 'Not A Subcategory');
    chk('SEC-55', r6.status >= 400, `unknown subcategory refused (${r6.status})`);
  });

  // ---------------------------------------------------------------- optimistic concurrency + CSV injection
  await step('SEC-60', async () => {
    const cur = (await readRow(api, R7))?.remarks ?? '';
    const stale = await purchasePatch(api, [chg(R7, 'remarks', 'qa pg2 stale write', cur + 'SOMETHING-ELSE')], 'stale expectedOldValue');
    chk('SEC-60', stale.status === 409 || stale.status === 422 || stale.body?.succeeded === false, `stale expectedOldValue refused (${stale.status} ${stale.text.slice(0, 140)})`);
    chk('SEC-61', (await readRow(api, R7))?.remarks === (cur || null) || (await readRow(api, R7))?.remarks === cur, `row unchanged after the stale write`);
    const unknown = await purchasePatch(api, [chg(R7, 'poNumber', 'HACKED-PO', '')], 'read-only field via patch');
    chk('SEC-62', unknown.status >= 400 || unknown.body?.succeeded === false, `PO No. cannot be written through the purchase PATCH (read-only, from PO Package) → ${unknown.status} ${unknown.text.slice(0, 120)}`);
    const pur = await purchasePatch(api, [chg(R7, 'purchaseStatus', 'Purchased', (await readRow(api, R7))?.purchaseStatus ?? 'Not Assessed')], 'manual Purchased via API');
    chk('SEC-63', pur.status >= 400 || pur.body?.succeeded === false, `API refuses manual "Purchased" (${pur.status} ${pur.text.slice(0, 120)})`);
    const nr = await purchasePatch(api, [chg(R7, 'purchaseStatus', 'Not Required', (await readRow(api, R7))?.purchaseStatus ?? 'Not Assessed')], 'Not Required without reason via API');
    chk('SEC-64', nr.status >= 400 || nr.body?.succeeded === false, `API refuses Not Required without a reason (${nr.status} ${nr.text.slice(0, 120)})`);
    const csv = '=HYPERLINK("http://example.invalid","x")';
    const cw = await purchasePatch(api, [chg(R7, 'remarks', csv, (await readRow(api, R7))?.remarks ?? '')], 'csv injection probe');
    if (!cw.ok) { chk('SEC-65', true, `formula text refused at input (${cw.status} ${cw.text.slice(0, 140)})`); return; }
    await page.keyboard.press("Escape"); await page.reload(); await page.waitForTimeout(4000); await openProject(page); await openPgView(page); await page.waitForTimeout(4000); await loadAllRows(page); await colFilter(page, 'TAG NO', TAGS[6]);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByRole('button', { name: 'Export CSV' }).click()]);
    const f = path.join(OUT, 'sec_export.csv'); await dl.saveAs(f); const body = fs.readFileSync(f, 'utf8');
    const line = body.split(/\r?\n/).find(l => l.includes('HYPERLINK')) ?? '';
    chk('SEC-65', line ? !/(^|,)"?=HYPERLINK/.test(line) : 'BLOCKED', `CSV export neutralises formula cells (${line ? line.slice(line.indexOf('HYPERLINK') - 20, line.indexOf('HYPERLINK') + 40) : 'payload not in export'})`);
  });

  // ---------------------------------------------------------------- archived package is read-only at the API
  await step('SEC-70', async () => {
    const pk = await apiCreatePkg(api, `${QA} ${STAMP} ro`); await apiArchive(api, pk.id);
    const l = await apiLink(api, pk.id, [R6]); const u = await apiUploadDoc(page, sa.token, pk.id, 'Packing List');
    const e = await api.write('PUT', `${pkgUrl}/${pk.id}`, { description: `${QA} edit archived` }, 'edit archived');
    const a2 = await apiArchive(api, pk.id);
    chk('SEC-70', l.status >= 400 && u.status >= 400 && e.status >= 400, `archived package refuses link ${l.status}, upload ${u.status}, edit ${e.status}`);
    chk('SEC-71', a2.status >= 400 || 'OBSERVE', `archiving twice → ${a2.status}`);
    const ar2 = await api.write('POST', `${pkgUrl}/${own.id}/archive`, { reason: '' }, 'archive without reason');
    chk('SEC-72', ar2.status >= 400, `API refuses archive without reason (${ar2.status})`);
  });

  // ---------------------------------------------------------------- transport headers (observe)
  await step('SEC-80', async () => {
    const r = await page.request.get(`${ENV.apiUrl}/api/projects/${P}/po-packages`, { headers: { authorization: sa.token } });
    const h = r.headers();
    chk('SEC-80', 'OBSERVE', `API security headers: x-content-type-options=${h['x-content-type-options'] ?? '-'}, strict-transport-security=${h['strict-transport-security'] ? 'yes' : '-'}, x-frame-options=${h['x-frame-options'] ?? '-'}, cache-control=${h['cache-control'] ?? '-'}`);
  });

  await archiveOwnPackages(api); await resetRows(api, fx);
  await sa.close();
  verdict('SEC');
});
