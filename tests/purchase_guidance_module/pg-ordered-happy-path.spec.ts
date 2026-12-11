// Ordered happy path, ONE existing item end to end, in the order the screens depend on each other:
//   1 Master Equipment values → 2 Project Delivery Site (country for the route) → 3 Route Configurator rule + Route Duration
//   → 4 Project Milestones → 5 Purchase Guidance dates/priority → 6 PO Package (supplier + Ship To) → link
//   → 7 Purchase Order upload → Purchased → 8 delivery documents (is "delivered" tracked?) → 9 what client roles see.
// Item: own existing tag QPG2-ABV902 (master QA_RC_INT_BV, BALL_VALVE, ALFA LAVAL, lead 8 wk, Ship From QA SUPPLIER STOCKHOLM / SWEDEN).
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-ordered-happy-path.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
// Prints RESULT | HP-xx | PASS/FAIL/OBSERVE/BLOCKED | note  and  PG2-VERDICT-HP.
// Data: own site "QA PG2 SITE HP <stamp>" set as the 2609-01 Delivery Site only if the project has none (kept: the happy path needs it);
//   own rule "QA HP …" (deleted at the end); own duration row SWEDEN→DENMARK Sea notes "QA HP" (kept so the dates stay visible);
//   own package "QA PG2 HP <stamp>" (left ACTIVE + Purchased for review; earlier HP packages archived at start). Milestones are NOT confirmed
//   (confirming would block purchase-guidance-e2e.spec.ts).
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { flat, shot } from '../support/scratch';
import { loginAs } from '../support/loginFlow';
import { P, PN, QA, STAMP, chk, verdict, step, stepPage, readRow, purchasePatch, chg, pkgUrl, openProject, openTab, openPgView, loadAllRows, colFilter, cellOf, apiUploadDoc, waitRow, guideItem, dialog } from './setup';

const TAG = 'QPG2-ABV902';
const MASTER_SID = 'QA_RC_INT_BV';
const RC = '/api/route-configurator';
const RULE = `QA HP ${STAMP} BALL VALVE ALFA LAVAL - DIRECT TO SITE`;
const DUR_NOTE = 'QA HP';
const SITE = `${QA} SITE HP ${STAMP}`;
const PKG_DESC = `${QA} HP ${STAMP}`;
const PO_NO = `QA-HP-${STAMP}`;
const iso = (d: any) => (d ? String(d).slice(0, 10) : null);
const minusWeeks = (d: string, w: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - Math.round(w * 7)); return x.toISOString().slice(0, 10); };
const R = (i: any) => i?.route ?? {};
const show = (i: any) => `source=${R(i).source} rule=${R(i).ruleName ?? '-'} template=${R(i).templateName} shipTo=${i?.effectiveShipTo} legs=${(R(i).legs ?? []).map((l: any) => `${l.fromLabel}(${l.fromCountry ?? '?'})>${l.toLabel}(${l.toCountry ?? '?'}):${l.transportMode}:${l.durationWeeks ?? '?'}wk`).join(' ')} lead=${i?.leadTimeWeeks}(${i?.leadTimeSource}) shipFrom=${i?.effectiveShipFrom}(${i?.shipFromSource}) required=${i?.requiredAt}:${iso(i?.requiredDate)} dispatch=${iso(i?.latestDispatchDate)} latestPO=${iso(i?.latestPoDate)} priority=${i?.priority} status=${i?.purchaseStatus} missing=${(i?.missing ?? []).join('; ') || '-'} address=${flat(i?.deliveryAddress ?? '-')}`;

/** page.goto drops the in-memory session: log in again when the login screen shows. */
async function go(page: Page, url = `${ENV.baseUrl}/projects`) {
  await page.goto(url); await page.waitForTimeout(3500);
  if (await page.getByRole('button', { name: /Continue to Verification/ }).isVisible().catch(() => false) || /login|sign-in/i.test(page.url())) { await loginAs(page, 'superAdmin'); await page.waitForTimeout(2500); if (!page.url().startsWith(url)) { await page.goto(url); await page.waitForTimeout(3500); } }
}
async function openP(page: Page) { await go(page); await openProject(page); }
async function openEditProject(page: Page) {
  await go(page);
  const s = page.locator('input[placeholder="Search Projects..."]'); await s.waitFor({ timeout: 30000 });
  await s.fill(PN); await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Edit Project' }).first().click();
  await page.getByText('PROJECT SITE LOCATION').first().waitFor({ timeout: 30000 });
  const head = flat(await page.locator('main').innerText()).slice(0, 160);
  if (!head.includes(PN)) throw new Error(`Edit Project opened the wrong project (${head.slice(0, 60)}) — stop before writing`);
  await page.mouse.wheel(0, -5000);
  if (!(await page.getByRole('button', { name: 'Save Changes' }).isVisible().catch(() => false)))
    await page.locator('main button:has(svg.lucide-pencil), main button:has(svg.lucide-pen), main button:has(svg.lucide-square-pen)').first().click();
  await page.getByRole('button', { name: 'Save Changes' }).waitFor({ timeout: 10000 });
}

test('PG ordered happy path: master → site → route configurator → milestones → guidance → PO package → PO → client view', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api: Api = sa.api; const page = sa.page; stepPage(page);
  const items = ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
  const it0 = items.find(i => i.tagNumber === TAG);
  if (!it0) { chk('HP-00', 'BLOCKED', `${TAG} not on ${PN} — run route-configurator-integration.spec.ts once to create it`); verdict('HP'); return; }
  const id = it0.revisionEquipmentId; let ruleId = 0; let pkgId = 0; let pkgNo = '';
  for (const p of ((await api.get(pkgUrl)).body ?? []) as any[]) if (String(p.description ?? '').startsWith(`${QA} HP `) && !/archived/i.test(p.status)) await api.write('POST', `${pkgUrl}/${p.poPackageId}/archive`, { reason: `${QA} HP re-run cleanup` }, `happy path: archive earlier own HP package ${p.packageNo}`, 120000);
  chk('HP-00', true, `start ${TAG}: ${show(it0)}`);
  try {
    // ------------------------------------------------ 1. Master Equipment: the values the project item inherits
    await step('HP-01', async () => {
      const m = (await api.get(`/api/equipment/${it0.masterEquipmentId}`)).body; const pl = (await api.get(`/api/equipment/${it0.masterEquipmentId}/planning`)).body;
      chk('HP-01', m?.supplierIdentificationNo === MASTER_SID && !!pl?.typicalLeadTimeWeeks && !!pl?.shipFromCountry, `master ${m?.tpsid} ${m?.supplierIdentificationNo}: family=${m?.itemFamilyCode} manufacturer=${m?.manufacturerName} supplier=${m?.supplierName} | Planning: lead=${pl?.typicalLeadTimeWeeks} wk, shipFrom=${pl?.shipFrom}, country=${pl?.shipFromCountry}`);
      chk('HP-02', it0.leadTimeWeeks === pl?.typicalLeadTimeWeeks && /master/i.test(it0.leadTimeSource) && String(it0.effectiveShipFrom).toUpperCase() === String(pl?.shipFrom).toUpperCase(), `project item inherits lead time ${it0.leadTimeWeeks} (${it0.leadTimeSource}) and Ship From ${it0.effectiveShipFrom} (${it0.shipFromSource})`);
    });

    // ------------------------------------------------ 2. Project Delivery Site (gives "Project Site" a country for the duration lookup)
    await step('HP-03', async () => {
      let pj = (await api.get(`/api/projects/${P}`)).body;
      if (pj?.siteLocation?.country) { chk('HP-03', true, `${PN} already has Delivery Site ${pj.siteLocation.siteName} (${pj.siteLocation.country})`); return; }
      chk('HP-03a', 'OBSERVE', `${PN} is "${pj?.stage}" but has NO Delivery Site → Project Site country unknown → every item "Missing Information" (route duration). Doc: In Execution needs a confirmed site`);
      const c = await api.write('POST', `/api/clients/${pj.clientId}/sites`, { siteName: SITE, deliveryAddress: 'QA HP street 1\nAarhus', country: 'Denmark', postalCode: '8000', nearestPortOrAirport: 'Port of Aarhus / AAR', timeZone: 'Europe/Copenhagen', dapNamedDestination: 'DAP Aarhus', deliveryInstructions: `${QA} happy path`, isActive: true }, 'happy path: own delivery site for 2609-01');
      chk('HP-03b', c.ok, `own site created (${c.status})`);
      await openEditProject(page);
      const opt = page.locator('select option', { hasText: SITE }).first(); await opt.waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
      const ds = page.locator('select').filter({ has: page.locator('option', { hasText: SITE }) }).first();
      await ds.selectOption((await opt.getAttribute('value')) ?? { label: SITE }); await page.waitForTimeout(800);
      const cb = page.getByText('I confirm this is the actual project delivery location').locator('..').locator('input[type=checkbox]').first();
      if (await cb.isVisible().catch(() => false)) await cb.check();
      await shot(page, 'hp_03_site');
      await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(3000);
      const dlgT = (await dialog(page).isVisible().catch(() => false)) ? flat(await dialog(page).innerText()) : '';
      if (dlgT) { await shot(page, 'hp_03_site_dialog'); chk('HP-03c', 'OBSERVE', `dialog after Save: ${dlgT.slice(0, 300)}`); }
      for (let i = 0; i < 10 && !pj?.siteLocation; i++) { await page.waitForTimeout(1500); pj = (await api.get(`/api/projects/${P}`)).body; }
      chk('HP-03', pj?.siteLocation?.country === 'Denmark', `Delivery Site on ${PN}: ${pj?.siteLocation?.siteName} (${pj?.siteLocation?.country}) confirmed=${pj?.siteLocation?.isConfirmed}`);
    });

    // ------------------------------------------------ 3. Route Configurator (Super Admin): rule picks the template, duration times the leg
    await step('HP-04', async () => {
      const cfg = (await api.get(RC)).body ?? {};
      for (const r of cfg.rules ?? []) if (/^QA HP /.test(r.name)) await api.write('DELETE', `${RC}/rules/${r.routeRuleId}`, null, `happy path: delete leftover own rule ${r.name}`);
      const tpl = (cfg.templates ?? []).find((t: any) => t.code === 'DIRECT_TO_SITE');
      const r = await api.write('POST', `${RC}/rules`, { name: RULE, isActive: true, isException: false, conditions: [{ field: 'itemFamilyCode', operator: 'equals', values: ['BALL_VALVE'] }, { field: 'manufacturer', operator: 'equals', values: ['ALFA LAVAL'] }], routeTemplateId: tpl?.routeTemplateId, fabricationLocation: null, shipFrom: null, typicalLeadTimeWeeks: null, notes: `${QA} happy path` }, 'happy path: own active rule');
      ruleId = r.body?.routeRuleId ?? ((await api.get(RC)).body.rules ?? []).find((x: any) => x.name === RULE)?.routeRuleId;
      chk('HP-04', r.ok && !!ruleId, `rule "${RULE}" → ${tpl?.name} (${r.status} ${r.ok ? '' : r.text.slice(0, 160)})`);
      const dest = (await api.get(`/api/projects/${P}`)).body?.siteLocation?.country ?? 'Denmark';
      const have = (cfg.durations ?? []).find((d: any) => d.isActive && /sweden/i.test(d.originCountry) && new RegExp(dest, 'i').test(d.destinationCountry) && d.transportMode === 'Sea');
      if (have) chk('HP-05', true, `duration SWEDEN → ${dest} Sea already ${have.durationWeeks} wk (${have.notes ?? 'no note'})`);
      else {
        const d = await api.write('POST', `${RC}/durations`, { originCountry: 'SWEDEN', destinationCountry: dest.toUpperCase(), transportMode: 'Sea', durationWeeks: 4, transitWeeks: null, customsHandlingWeeks: null, inlandWeeks: null, consolidationWaitWeeks: null, contingencyWeeks: null, notes: DUR_NOTE, isActive: true }, 'happy path: own duration row');
        chk('HP-05', d.ok, `duration SWEDEN → ${dest.toUpperCase()} Sea 4 wk added (${d.status} ${d.ok ? '' : d.text.slice(0, 160)})`);
      }
      await go(page, `${ENV.baseUrl}/route-configurator`); await page.waitForTimeout(2000); await shot(page, 'hp_04_route_configurator');
    });

    // ------------------------------------------------ 4. Milestones (project): the dates the backward calculation starts from
    let ms: any;
    await step('HP-06', async () => {
      ms = (await api.get(`/api/projects/${P}/milestones`)).body;
      chk('HP-06', !!ms?.clientDapDate, `milestones: DAP ${iso(ms?.clientDapDate)}, Material Required ${iso(ms?.materialRequiredAtWorkshopDate)}, confirmed=${ms?.isConfirmed}, stage=${ms?.stage}`);
      chk('HP-06b', ms?.isConfirmed ? true : 'OBSERVE', `project is "${ms?.stage}" with milestones confirmed=${ms?.isConfirmed} (doc: must be confirmed before In Execution). Not confirmed here: it would block purchase-guidance-e2e.spec.ts`);
      await openP(page); await openTab(page, 'Milestones'); await page.waitForTimeout(2500); await shot(page, 'hp_06_milestones');
    });

    // ------------------------------------------------ 5. Purchase Guidance: route, Ship To, dates, priority
    let g: any;
    await step('HP-07', async () => {
      for (let i = 0; i < 8; i++) { g = await guideItem(api, id); if (R(g).ruleName === RULE && !(g?.missing ?? []).length) break; await page.waitForTimeout(2500); }
      const wk = (R(g).legs ?? []).reduce((s: number, l: any) => s + (Number(l.durationWeeks) || 0), 0);
      chk('HP-07', R(g).ruleName === RULE && R(g).templateName === 'Direct to Site' && !R(g).viaWorkshop && /Project Site|SITE/i.test(String(R(g).shipTo)), `route from the Route Configurator: ${show(g)}`);
      const dap = iso(ms?.clientDapDate)!; const expDispatch = minusWeeks(dap, wk); const expPo = minusWeeks(expDispatch, g?.leadTimeWeeks);
      chk('HP-08', iso(g?.latestDispatchDate) === expDispatch, `Latest Dispatch = DAP ${dap} − route ${wk} wk = ${expDispatch} (app ${iso(g?.latestDispatchDate)})`);
      chk('HP-09', iso(g?.latestPoDate) === expPo, `Latest PO = Dispatch ${expDispatch} − lead ${g?.leadTimeWeeks} wk = ${expPo} (app ${iso(g?.latestPoDate)}); priority ${g?.priority}; days to latest PO ${g?.daysToLatestPo}`);
      chk('HP-10', !(g?.missing ?? []).length && g?.priority !== 'MissingInformation', `no Missing Information (${(g?.missing ?? []).join('; ') || 'none'})`);
      const row = await readRow(api, id);
      if (row?.purchaseStatus !== 'To Be Purchased') { const p = await purchasePatch(api, [chg(id, 'purchaseStatus', 'To Be Purchased', row?.purchaseStatus ?? '')], 'happy path: To Be Purchased'); chk('HP-11', p.ok, `${TAG} ${row?.purchaseStatus} → To Be Purchased (${p.status} ${p.ok ? '' : p.text.slice(0, 160)})`); }
      else chk('HP-11', true, `${TAG} already To Be Purchased`);
      await openP(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', TAG); await page.waitForTimeout(1500); await shot(page, 'hp_07_pg_view_before');
    });

    // ------------------------------------------------ 6. PO Package: supplier + Ship To must match the item, then link
    await step('HP-12', async () => {
      const opts = (await api.get(`${pkgUrl}/options`)).body; const sup = (opts?.suppliers ?? []).find((s: any) => s.supplierName === g?.supplierName);
      const shipTo = R(g).viaWorkshop ? 'Workshop' : 'ProjectSite';
      const c = await api.write('POST', pkgUrl, { supplierId: sup?.supplierId, shipTo, description: PKG_DESC }, 'happy path: create own package');
      const pk = ((await api.get(pkgUrl)).body ?? []).find((p: any) => String(p.description).toUpperCase() === PKG_DESC.toUpperCase());
      pkgId = pk?.poPackageId; pkgNo = pk?.packageNo;
      chk('HP-12', c.ok && !!pkgId, `package ${pkgNo}: supplier ${sup?.supplierName} (item supplier ${g?.supplierName}), Ship To ${shipTo} (item route Ship To ${R(g).shipTo}, address name ${g?.effectiveShipTo}) (${c.status})`);
      const l = await api.write('POST', `${pkgUrl}/${pkgId}/links`, { revisionEquipmentIds: [id], exceptionLinkType: null, reason: null }, 'happy path: link own row', 60000);
      const row = await readRow(api, id);
      chk('HP-13', l.ok, `${TAG} linked to ${pkgNo} (${l.status} ${l.ok ? '' : l.text.slice(0, 160)}); status still ${row?.purchaseStatus}, PO package on row "${row?.poPackageNo ?? row?.poPackage ?? '-'}"`);
    });

    // ------------------------------------------------ 7. Purchase Order upload → Purchased + PO No./Date on the item
    let rowP: any;
    await step('HP-14', async () => {
      const u = await apiUploadDoc(page, sa.token, pkgId, 'Purchase Order', { poNumber: PO_NO, poDate: '2026-12-11' });
      rowP = await waitRow(api, id, r => r.purchaseStatus === 'Purchased', 20);
      chk('HP-14', u.status < 300 && rowP?.purchaseStatus === 'Purchased', `PO upload (${u.status}) → ${TAG} ${rowP?.purchaseStatus}`);
      chk('HP-15', rowP?.poNumber === PO_NO && iso(rowP?.poDate) === '2026-12-11', `PO No./Date on the item: ${rowP?.poNumber} ${iso(rowP?.poDate)}; price ${rowP?.poPrice ?? '-'}; delivery address "${flat(rowP?.deliveryAddress ?? '-')}"`);
      const g2 = await guideItem(api, id); chk('HP-16', /purchased/i.test(String(g2?.priority)) || /purchased/i.test(String(g2?.purchaseStatus)), `guidance after PO: ${show(g2)}`);
      await openP(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', TAG); await page.waitForTimeout(1500);
      const st = flat(await (await cellOf(page, TAG, 'PURCHASE STATUS')).innerText().catch(() => '')); const po = flat(await (await cellOf(page, TAG, 'PO NO.')).innerText().catch(() => ''));
      chk('HP-17', /PURCHASED/i.test(st) && po.includes(PO_NO), `PG view row: status "${st}", PO NO. "${po}" (empty = tag filter finds nothing: only the first 300 of the rows are loaded, BC-PG-015)`);
      await shot(page, 'hp_14_pg_view_purchased');
    });

    // ------------------------------------------------ 8. After Purchased: does anything track shipping / arrival?
    await step('HP-18', async () => {
      const before = JSON.stringify(rowP ?? {});
      for (const sub of ['Packing List', 'Delivery Note']) { const u = await apiUploadDoc(page, sa.token, pkgId, sub); chk(`HP-18-${sub.replace(/ /g, '')}`, u.status < 300, `upload ${sub} to ${pkgNo} (${u.status})`); }
      await page.waitForTimeout(3000);
      const after = await readRow(api, id); const g3 = await guideItem(api, id);
      const changed = Object.keys(after ?? {}).filter(k => JSON.stringify((rowP ?? {})[k]) !== JSON.stringify(after[k]));
      chk('HP-19', 'OBSERVE', `after Packing List + Delivery Note: status ${after?.purchaseStatus}, row fields changed: ${changed.join(', ') || 'none'}; delivery/arrival fields on row: ${Object.keys(after ?? {}).filter(k => /deliver|arriv|receiv|ship(ped)?Date|eta|transit/i.test(k)).map(k => `${k}=${after[k]}`).join(', ') || 'none'}; guidance priority ${g3?.priority}`);
      void before;
      const pk = (await api.get(`${pkgUrl}/${pkgId}`)).body;
      chk('HP-20', 'OBSERVE', `package ${pkgNo}: status ${pk?.status}, docs ${(pk?.documents ?? []).map((d: any) => d.subcategory).join(', ')}; package fields: ${Object.keys(pk ?? {}).join(', ').slice(0, 300)}`);
      await openP(page); await openTab(page, 'PO Packages'); await page.waitForTimeout(3000);
      const row = page.locator('tbody tr', { hasText: pkgNo }).first();
      if (await row.isVisible().catch(() => false)) { await row.locator('td').first().click(); await page.waitForTimeout(2500); await shot(page, 'hp_18_package_dialog'); }
    });

    // ------------------------------------------------ 9. Client side: what the client roles see for this item
    for (const role of ['plantOwner', 'clientAdmin'] as const) {
      await step(`HP-21-${role}`, async () => {
        const c = await apiAs(browser, role);
        const pre = await c.api.get(`/api/projects/${P}`); chk(`HP-21-${role}-project`, 'OBSERVE', `${role}: GET project ${pre.status} (${pre.body?.clientName ?? '-'})`);
        try {
          const pg = await c.api.get(`/api/projects/${P}/purchase-guidance`);
          const eq = await c.api.get(`/api/projects/${P}/equipment`, { lastId: id - 1, pageSize: 1 });
          const r0 = eq.body?.items?.[0];
          const docs = await c.api.get(`${pkgUrl}/${pkgId}`);
          chk(`HP-21-${role}`, 'OBSERVE', `${role}: purchase-guidance ${pg.status}; equipment row ${eq.status} ${r0?.revisionEquipmentId === id ? `(sees ${TAG}: status=${r0?.purchaseStatus ?? '-'} PO=${r0?.poNumber ?? '-'} package=${r0?.poPackageNo ?? '-'})` : '(item not returned)'}; package ${docs.status}`);
          await c.page.goto(`${ENV.baseUrl}/projects`); await c.page.waitForTimeout(4000); await shot(c.page, `hp_21_${role}_projects`);
        } finally { await c.close(); }
      });
    }
  } finally {
    if (ruleId) { const d = await api.write('DELETE', `${RC}/rules/${ruleId}`, null, 'happy path: delete own rule'); chk('HP-98', d.ok, `own rule deleted (${d.status}); package ${pkgNo}, duration row "${DUR_NOTE}" and site kept for review`); }
    await sa.close();
    verdict('HP');
  }
});
