// End-to-end purchase flow driven by the assigned TPS Engineer, then checked from every client-side role.
// Engineer: To Be Purchased → New PO Package → link → upload Purchase Order (PO No./Date) → Purchased → sees it in PG view → archives.
// Client side (Q32: "No Client nor Externals should see any of the Purchase fields, progress bar"; spec: PO document "Internal only" and fixed):
//   clientAdmin / plantOwner / workshop / external / pd / affiliate — no PO document in project documents, no purchase fields on the row,
//   no Purchase Guidance View / progress bar / PO Packages in the UI.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section L.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-engineer-client-e2e.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: 2609-01, own row QPG2-ABV008 and own package only. Package is archived at the end (row goes back to To Be Purchased / Not Assessed).
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { flat, shot } from '../support/scratch';
import {
  P, PN, QA, STAMP, TAGS, chk, verdict, step, stepPage, ensureFixture, readRow, purchasePatch, chg, pkgUrl,
  apiCreatePkg, apiLink, apiArchive, apiUploadDoc, waitRow, openProject, openTab, openPgView, loadAllRows, colFilter, cellOf, uniquePdf,
} from './setup';

/** /all-documents is slow on dev (>10 s): call it with a long timeout. */
async function slowGet(r: { page: any; token: string }, url: string) {
  const x = await r.page.request.get(`${ENV.apiUrl}${url}`, { headers: { authorization: r.token }, timeout: 90000 });
  const text = await x.text(); let body: any = null; try { body = JSON.parse(text); } catch { /* */ }
  return { status: x.status(), body, text };
}
const CLIENT_ROLES = ['clientAdmin', 'plantOwner', 'workshop', 'external', 'pd', 'affiliate'] as const;
const PURCHASE_KEYS = ['purchaseStatus', 'purchaseStatusReason', 'poNumber', 'poDate', 'poPackageNo', 'actualPOPrice', 'shipFrom', 'shipTo', 'routeSummary', 'priority', 'latestPoDate'];

test('Purchase flow: TPS Engineer → client roles', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const fx = await ensureFixture(sa.api);
  const id = fx.ids[7]; const tag = TAGS[7];
  if (!(ENV.roles as any).engineer?.email) { chk('EC-00', 'BLOCKED', 'no engineer credentials'); verdict('EC'); return; }
  const en = await apiAs(browser, 'engineer'); stepPage(en.page);
  const PO = `QA-EC-${STAMP}`;
  let pkg: { id: number; no: string } | undefined; let docId: number | undefined;

  // ---------------------------------------------------------------- engineer
  await step('EC-01', async () => {
    const acc = (await en.api.get(`${pkgUrl}/access`)).body;
    chk('EC-01', acc?.canEdit === true, `assigned engineer can edit purchase data on ${PN} (${JSON.stringify(acc)})`);
    const row = await readRow(sa.api, id);
    if (row?.purchaseStatus === 'Purchased') chk('EC-01b', 'BLOCKED', `${tag} already Purchased by an earlier run`);
    const r = await purchasePatch(en.api, [chg(id, 'purchaseStatus', 'To Be Purchased', row?.purchaseStatus ?? 'Not Assessed')], 'engineer e2e: To Be Purchased');
    chk('EC-02', r.status < 300 && (await readRow(sa.api, id))?.purchaseStatus === 'To Be Purchased', `engineer sets ${tag} To Be Purchased (${r.status} ${r.text.slice(0, 80)})`);
  });

  await step('EC-03', async () => {
    const c = await apiCreatePkg(en.api, `${QA} ${STAMP} engineer e2e`);
    const p = ((await sa.api.get(pkgUrl)).body ?? []).find((x: any) => x.poPackageId === c.id);
    chk('EC-03', !!c.id && /VOLVO/i.test(String(p?.createdByName)), `engineer creates ${c.no} (created by ${p?.createdByName})`);
    if (!c.id) return; pkg = { id: c.id, no: c.no };
    const l = await apiLink(en.api, c.id, [id]);
    chk('EC-04', l.status < 300 && (await readRow(sa.api, id))?.purchaseStatus !== 'Purchased', `engineer links ${tag} (${l.status}); not Purchased before a PO is uploaded`);
    const u = await apiUploadDoc(en.page, en.token, c.id, 'Purchase Order', { poNumber: PO, poDate: '2026-12-03', file: uniquePdf('ec_po') });
    try { docId = JSON.parse(u.text)?.projectDocumentId; } catch { /* not JSON */ }
    const row = await waitRow(sa.api, id, x => x.purchaseStatus === 'Purchased');
    chk('EC-05', u.status < 300 && row?.purchaseStatus === 'Purchased', `engineer uploads Purchase Order ${PO} (${u.status}) → ${tag} ${row?.purchaseStatus}`);
    const docs = (await en.api.get(`${pkgUrl}/${c.id}/documents`)).body; const dj = JSON.stringify(docs ?? '');
    const all = (await slowGet(sa, `/api/projects/${P}/all-documents`)).body; const aj = JSON.stringify(all ?? '');
    let at = docId ? aj.indexOf(`"projectDocumentId":${docId}`) : -1; if (at < 0) at = aj.indexOf(c.no); if (at < 0) at = aj.indexOf(`${docId}`);
    console.log('K ALLDOCS', aj.length, aj.slice(0, 600)); const docRec = at >= 0 ? aj.slice(Math.max(0, aj.lastIndexOf('{', at)), at + 700) : '';
    const vis = (docRec.match(/"(visibility|visibilityLevel|accessLevel|tier|visibilityTier)":"?[^,"]*/gi) ?? []).join(' ');
    chk('EC-06', /internal|T3|tps/i.test(vis) && !/external|client|public|T1|T2/i.test(vis), `PO document visibility is Internal only (${vis || 'no visibility field'}; record: ${docRec.slice(0, 260)})`);
    const g = ((await en.api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []).find((x: any) => x.revisionEquipmentId === id);
    chk('EC-07', g?.priority === 'Purchased', `engineer's guidance shows ${tag} as Purchased (${g?.priority})`);
  });

  await step('EC-08', async () => {
    const pg = en.page;
    await openProject(pg); await openTab(pg, 'Overall Equipment'); await pg.waitForTimeout(1500);
    const t0 = flat(await pg.locator('main').innerText());
    await openPgView(pg); const t = flat(await pg.locator('main').innerText());
    chk('EC-08', /Purchase progress/.test(t) && /Purchase Guidance View/.test(t0) && /What should I purchase next\?/.test(t0), `engineer UI: progress bar (PG view), Purchase Guidance View, "What should I purchase next?"`);
    await loadAllRows(pg); await colFilter(pg, 'TAG NO', tag);
    const st = flat(await (await cellOf(pg, tag, 'PURCHASE STATUS')).innerText()); const po = flat(await (await cellOf(pg, tag, 'PO NO.')).innerText());
    chk('EC-09', /PURCHASED/i.test(st) && po.includes(PO), `engineer PG view: ${tag} status "${st}", PO NO. "${po}"`);
    await shot(pg, 'ec_engineer_pg_view');
    await openTab(pg, 'PO Packages'); await pg.waitForTimeout(1500);
    chk('EC-10', (await pg.getByRole('button', { name: 'New PO Package' }).count()) === 1 && !!pkg && flat(await pg.locator('main').innerText()).includes(pkg.no), `engineer UI: New PO Package button and own package ${pkg?.no} listed`);
  });

  // ---------------------------------------------------------------- client side, while the item is Purchased
  for (const role of CLIENT_ROLES) {
    await step(`EC-${role}`, async () => {
      if (!(ENV.roles as any)[role]?.email) { chk(`EC-${role}`, 'BLOCKED', `no ${role} credentials`); return; }
      const s = await apiAs(browser, role);
      try {
        await slowGet(s, `/api/projects/${P}`).catch(() => null);   // warm-up: the first call after login can exceed 10 s on dev
        const ad = await slowGet(s, `/api/projects/${P}/all-documents`);
        const sees = ad.status === 200 && (JSON.stringify(ad.body ?? '').includes(PO) || (docId && JSON.stringify(ad.body ?? '').includes(`"projectDocumentId":${docId}`)));
        chk(`EC-${role}-01`, !sees, `${role}: project documents (${ad.status}) do not include the Purchase Order ${PO}`);
        const eq = await s.api.get(`/api/projects/${P}/equipment`, { lastId: id - 1, pageSize: 1 });
        const it = eq.body?.items?.[0];
        const leaked = it ? PURCHASE_KEYS.filter(k => it[k] !== undefined && it[k] !== null && it[k] !== '') : [];
        chk(`EC-${role}-02`, eq.status !== 200 || leaked.length === 0, `${role}: equipment row ${eq.status} carries no purchase fields (${leaked.map(k => `${k}=${String(it[k]).slice(0, 20)}`).join(', ') || 'none'})`);
        const un = await s.api.get(`/api/projects/${P}/equipment/unallocated-purchased`);
        chk(`EC-${role}-08`, un.status === 403 || un.status === 404, `${role}: unallocated purchased items API blocked (${un.status}; ${Array.isArray(un.body) ? un.body.length + ' items' : un.text.slice(0, 60)})`);
        const g = await s.api.get(`/api/projects/${P}/purchase-guidance`);
        chk(`EC-${role}-03`, g.status === 403 || g.status === 404, `${role}: purchase guidance blocked (${g.status})`);
        const pd = docId ? await slowGet(s, `/api/projects/${P}/all-documents/${docId}`) : { status: 0 } as any;
        if (docId) chk(`EC-${role}-04`, pd.status >= 400, `${role}: direct request for the PO document ${docId} refused (${pd.status})`);
        // UI: only if the role can open 2609-01 at all
        const pg = s.page; let opened = true;
        await openProject(pg).catch(() => { opened = false; });
        if (opened) {
          await pg.waitForTimeout(2000); const t = flat(await pg.locator('main').innerText());
          const seen = ['Purchase progress', 'Purchase Guidance View', 'What should I purchase next?', 'PO Packages', 'Milestones'].filter(x => t.includes(x));
          chk(`EC-${role}-05`, seen.length === 0, `${role} UI on ${PN}: no purchase entry points (seen: ${seen.join(', ') || 'none'})`);
          await shot(pg, `ec_${role}_project`);
          const pgv = pg.getByText('Purchase Guidance View', { exact: true });
          if (await pgv.count()) {
            await pgv.first().click(); await pg.waitForTimeout(5000); const t2 = flat(await pg.locator('main').innerText());
            const heads = await pg.locator('thead th').allInnerTexts().catch(() => [] as string[]);
            await shot(pg, `ec_${role}_pg_view`);
            const banner = /Unallocated Purchased Items/.test(t2); const stuck = /Loading\.\.\./.test(t2) && heads.length === 0;
            chk(`EC-${role}-06`, !banner && !/PURCHASE STATUS|PO NO\.|Purchase progress|LATEST PO DATE/.test(t2 + heads.join(' ')), `${role} in "Purchase Guidance View": unallocated-purchased banner=${banner} ("${t2.match(/Unallocated Purchased Items[^.]{0,90}/)?.[0] ?? ''}"), columns: ${heads.map(flat).filter(Boolean).slice(0, 8).join(', ') || 'none'}`);
            chk(`EC-${role}-07`, !stuck, `${role}: the view does not hang on "Loading..." (stuck=${stuck})`);
          }
        } else chk(`EC-${role}-05`, 'OBSERVE', `${role} cannot open ${PN} in the UI (not assigned) — API checks only`);
      } finally { await s.close(); }
    });
  }

  // ---------------------------------------------------------------- engineer closes the loop
  await step('EC-20', async () => {
    if (!pkg) return;
    const noReason = await en.api.write('POST', `${pkgUrl}/${pkg.id}/archive`, { reason: '' }, 'engineer e2e: NEG archive without reason');
    chk('EC-20', noReason.status >= 400, `NEG: engineer cannot archive without a reason (${noReason.status})`);
    const a = await apiArchive(en.api, pkg.id, `${QA} engineer e2e done`);
    const row = await waitRow(sa.api, id, x => x.purchaseStatus !== 'Purchased');
    chk('EC-21', a.status < 300 && row?.purchaseStatus !== 'Purchased', `engineer archives ${pkg.no} (${a.status}) → ${tag} back to ${row?.purchaseStatus}`);
    const h = (await sa.api.get(`${pkgUrl}/${pkg.id}/history`)).body;
    chk('EC-22', /VOLVO/i.test(JSON.stringify(h ?? '')), `package history attributes the actions to the engineer`);
    const r = await readRow(sa.api, id);
    if (r?.purchaseStatus && r.purchaseStatus !== 'Not Assessed') await purchasePatch(sa.api, [chg(id, 'purchaseStatus', 'Not Assessed', r.purchaseStatus)], 'engineer e2e: reset own row');
  });

  await en.close(); await sa.close();
  verdict('EC');
});
