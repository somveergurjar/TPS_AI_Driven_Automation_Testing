// Route Configurator integration (happy path): Master Equipment → project equipment → Route Configurator rules / durations → Purchase Guidance.
// Data is entered through the screens (Master Equipment form + Planning card, Rules edit, Areas tab System type, Purchase Guidance panel
// "Consolidation required", Route Durations). Only adding the two QA masters to the own QA PG2 system uses the revision bulk API (same as
// the Purchase Guidance fixture). The API is otherwise used read-only to verify.
// Doc: "New - Purchase Guidance & Delivery Planning.pdf" S5 examples, Q14 (Ship From from master, Ship To by route, durations by
// origin/destination country + mode), Q15, Q17, Q18, 30 Nov #1. Rules file: ROUTE_CONFIGURATOR_RULES.md.
//
// Run:  SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator-integration.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
// Prints RESULT | RCI-xx | PASS/FAIL/OBSERVE/BLOCKED | note  and  PG2-VERDICT-RCI.
// Data: own masters QA_RC_INT_CT / QA_RC_INT_BV (kept for re-runs), own tags QPG2-ABV901/902 on the own QA PG2 system (kept), one own
// duration row (notes "QA RC INT", deleted at the end), own P&ID System type reset to "Not set", Consolidation reset to off.
import { test, Page, Locator } from '@playwright/test';
import * as path from 'path';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { OUT, flat } from '../support/scratch';
import { chk, verdict, P, ensureFixture, openProject, openPgView, loadAllRows, colFilter, rowOf } from '../purchase_guidance_module/setup';

const RC = '/api/route-configurator';
const M = {
  CT: { sid: 'QA_RC_INT_CT', family: 'CONTROL_TOP', origin: 'SWEDEN', lead: 12, shipFrom: 'ALFA LAVAL KOLDING', shipFromCountry: 'DENMARK', tag: 'QPG2-ABV901', seq: '901' },
  BV: { sid: 'QA_RC_INT_BV', family: 'BALL_VALVE', origin: 'SWEDEN', lead: 8, shipFrom: 'QA SUPPLIER STOCKHOLM', shipFromCountry: 'SWEDEN', tag: 'QPG2-ABV902', seq: '902' },
};
const RULE1 = 'CONTROL TOPS BY ALFA LAVAL - SHIP FROM DENMARK, DIRECT TO SITE';
const DUR_NOTE = 'QA RC INT';
const dlg = (p: Page) => p.locator('div.fixed.inset-0').last();
const shot = (p: Page, n: string) => p.screenshot({ path: path.join(OUT, `rci_${n}.png`), fullPage: true }).catch(() => {});

async function pickCombo(page: Page, input: Locator, value: string) {
  await input.click(); await input.fill(value); await page.waitForTimeout(900);
  const opt = page.locator('[role=option], li, ul button, div[role=listbox] *').filter({ hasText: new RegExp(`^\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).first();
  if (await opt.isVisible().catch(() => false)) await opt.click(); else await input.press('Enter');
  await page.waitForTimeout(400);
}
async function allMasters(api: Api) {
  let last = 0; const all: any[] = [];
  for (let i = 0; i < 200; i++) { const b = (await api.get('/api/equipment', { lastId: last, pageSize: 500 })).body; const it = b?.items ?? b ?? []; if (!it.length) break; all.push(...it); last = it[it.length - 1].equipmentId; if (it.length < 500) break; }
  return all;
}

test('RC integration: master data → rules → durations → Purchase Guidance', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(1_800_000);
  const sa = await apiAs(browser, 'superAdmin'); const page = sa.page; const api = sa.api;
  let durCreated = false; let sysTypeSet = false; let consolSet = false;
  const fx = await ensureFixture(api);
  const pgItem = async (tag: string) => {
    for (let t = 0; t < 4; t++) { try { return ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []).find((i: any) => i.tagNumber === tag); } catch { await page.waitForTimeout(3000); } }
    throw new Error('purchase-guidance GET timed out 4 times');
  };
  const R = (i: any) => i?.route ?? {};
  const show = (i: any) => `source=${R(i).source} rule=${R(i).ruleName ?? '-'} template=${R(i).templateName} fab=${R(i).fabricationLocation ?? '-'} shipTo=${R(i).shipTo} legs=${(R(i).legs ?? []).map((l: any) => `${l.fromLabel}(${l.fromCountry ?? '?'})>${l.toLabel}(${l.toCountry ?? '?'}):${l.transportMode}:${l.durationWeeks ?? '?'}wk`).join(' ')} | lead=${i?.leadTimeWeeks ?? '-'}(${i?.leadTimeSource ?? '-'}) master=${i?.masterLeadTimeWeeks ?? '-'} shipFrom=${i?.effectiveShipFrom ?? '-'}(${i?.shipFromSource ?? '-'}) ruleShipFrom=${R(i).ruleShipFrom ?? '-'} required=${i?.requiredAt}:${String(i?.requiredDate ?? '').slice(0, 10)} dispatch=${String(i?.latestDispatchDate ?? '').slice(0, 10)} po=${String(i?.latestPoDate ?? '').slice(0, 10)} consol=${i?.consolidationRequired} sysType=${i?.systemType ?? '-'}`;
  try {
    // ---------------------------------------------------------------- 1. Master Equipment (UI): create, Commercial → Country of Origin, Planning card
    let masters = (await allMasters(api)).filter(m => Object.values(M).some(x => x.sid === m.supplierIdentificationNo));
    for (const [k, m] of Object.entries(M)) {
      if (!masters.some(x => x.supplierIdentificationNo === m.sid)) {
        await page.goto(`${ENV.baseUrl}/equipment`); await page.waitForTimeout(6000);
        await page.getByRole('button', { name: /(Add|New|Create).*Equipment|^\+ ?(Add|New)/i }).first().click(); await page.waitForTimeout(2000);
        const form = page.locator('body');
        await form.locator('select').filter({ has: page.locator('option', { hasText: 'SMALL_PART' }) }).first().selectOption({ label: 'EQUIPMENT' }).catch(() => {});
        const combos = form.locator('input[placeholder="Type to search or add new..."]');
        await pickCombo(page, combos.nth(0), m.family);
        await pickCombo(page, combos.nth(1), 'ALFA LAVAL');
        await pickCombo(page, combos.nth(2), 'ALFA LAVAL');
        const sidInput = form.locator('label', { hasText: /Supplier Identification Number/i }).locator('xpath=following::input[1]').first();
        await sidInput.fill(m.sid);
        await page.getByRole('button', { name: /^Commercial$/ }).first().click(); await page.waitForTimeout(800);
        await form.locator('select').filter({ has: page.locator('option', { hasText: 'VIETNAM' }) }).first().selectOption({ label: m.origin });
        await shot(page, `master_form_${k}`);
        await page.getByRole('button', { name: /Save Equipment/ }).first().click(); await page.waitForTimeout(4000);
        masters = (await allMasters(api)).filter(x => Object.values(M).some(y => y.sid === x.supplierIdentificationNo));
        const made = masters.find(x => x.supplierIdentificationNo === m.sid);
        chk(`RCI-01-${k}`, !!made && made.itemFamilyCode === m.family && /alfa laval/i.test(made.manufacturerName) && made.countryOfOrigin === m.origin,
          `Master Equipment created in the UI: ${made ? `${made.tpsid} family=${made.itemFamilyCode} manufacturer=${made.manufacturerName} supplier=${made.supplierName} origin=${made.countryOfOrigin}` : 'NOT created: ' + flat(await page.locator('body').innerText()).slice(-200)}`);
      } else chk(`RCI-01-${k}`, true, `Master Equipment ${m.sid} already exists (re-run)`);
    }
    for (const [k, m] of Object.entries(M)) {
      const rec = masters.find(x => x.supplierIdentificationNo === m.sid); if (!rec) { chk(`RCI-02-${k}`, 'BLOCKED', 'master missing'); continue; }
      await page.goto(`${ENV.baseUrl}/equipment`); await page.waitForTimeout(6000);
      const row = page.locator('tbody tr', { hasText: rec.tpsid }).first();
      if (!(await row.isVisible().catch(() => false))) { const f = page.locator('thead input').nth(0); await f.fill(rec.tpsid).catch(() => {}); await page.waitForTimeout(2500); }
      await page.locator('tbody tr', { hasText: rec.tpsid }).first().click(); await page.waitForTimeout(3500);
      await page.getByRole('button', { name: /^Commercial$/ }).first().click(); await page.waitForTimeout(1500);
      const card = page.locator('h3', { hasText: /^Planning$/ }).locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
      await card.scrollIntoViewIfNeeded();
      await card.getByRole('button', { name: /Edit/ }).click(); await page.waitForTimeout(800);
      const ins = card.locator('input, select');
      const n = await ins.count();
      const kinds = await ins.evaluateAll(es => es.map((e: any) => `${e.tagName}:${e.type}`));
      await ins.nth(0).fill(String(m.lead));
      await ins.nth(1).fill(m.shipFrom);
      if (n > 2) { if (kinds[2].startsWith('SELECT')) await ins.nth(2).selectOption({ label: m.shipFromCountry }).catch(async () => ins.nth(2).selectOption(m.shipFromCountry)); else await ins.nth(2).fill(m.shipFromCountry); }
      await shot(page, `master_planning_${k}`);
      await card.getByRole('button', { name: /^Save/ }).click(); await page.waitForTimeout(2500);
      const pl = (await api.get(`/api/equipment/${rec.equipmentId}/planning`)).body;
      chk(`RCI-02-${k}`, pl?.typicalLeadTimeWeeks === m.lead && String(pl?.shipFrom).toUpperCase() === m.shipFrom && String(pl?.shipFromCountry).toUpperCase() === m.shipFromCountry,
        `Master Equipment → Commercial → Planning saved in the UI (controls ${kinds.join(',')}): ${JSON.stringify(pl)}`);
    }

    // ---------------------------------------------------------------- 2. Project equipment on the own QA system (revision bulk API, own tags)
    const have = (await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? [];
    const areaId = ((await api.get(`/api/revisions/${fx.R}/areas`)).body ?? []).find((a: any) => a.code === 'QPG2')?.revisionAreaId;
    const add = Object.values(M).filter(m => !have.some((e: any) => e.tagNumber === m.tag)).map(m => ({ supplierIdentificationNo: m.sid, supplierName: 'ALFA LAVAL', revisionAreaId: areaId, areaCode: 'QPG2', tagPrefix: 'ABV', tagDescription: `QA RC INT ${m.family}`, tagSequenceNo: m.seq, tagNumber: m.tag, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: m.family }));
    if (add.length) { const r = await api.write('POST', `/api/revisions/${fx.R}/equipment/bulk`, { items: add }, 'route configurator integration: add own QA masters to own system', 90000); chk('RCI-03', r.ok, `own tags ${add.map(a => a.tagNumber).join(', ')} added to ${fx.sysNumber}: ${r.status} ${r.text.slice(0, 160)}`); }
    else chk('RCI-03', true, 'own tags QPG2-ABV901/902 already on the own system');

    // ---------------------------------------------------------------- 3. Master values reach Purchase Guidance (Q14 Ship From, Q18 lead time)
    let ct = await pgItem(M.CT.tag); let bv = await pgItem(M.BV.tag);
    chk('RCI-04', bv?.masterLeadTimeWeeks === M.BV.lead && bv?.leadTimeWeeks === M.BV.lead && /master/i.test(String(bv?.leadTimeSource)), `Q18 lead time inherited from Master Equipment: ${M.BV.tag} lead=${bv?.leadTimeWeeks} source=${bv?.leadTimeSource} master=${bv?.masterLeadTimeWeeks}`);
    chk('RCI-05', String(bv?.effectiveShipFrom).toUpperCase() === M.BV.shipFrom && /master/i.test(String(bv?.shipFromSource)), `Q14 / 30 Nov #1 Ship From inherited from Master Equipment: ${M.BV.tag} shipFrom=${bv?.effectiveShipFrom} source=${bv?.shipFromSource}`);
    chk('RCI-06', true, `baseline ${M.BV.tag}: ${show(bv)}`);

    // ---------------------------------------------------------------- 4. Rule 1 corrected in the UI to the doc's example 6 (Item Family = Control Top + Manufacturer = Alfa Laval)
    await page.goto(`${ENV.baseUrl}/route-configurator`); await page.locator('text=Route Configurator').first().waitFor({ timeout: 60000 }); await page.waitForTimeout(3500);
    const r1row = page.locator('main tbody tr', { hasText: RULE1 }).first();
    const r1 = ((await api.get(RC)).body.rules ?? []).find((x: any) => x.name === RULE1);
    const isDoc = (r1?.conditions ?? []).some((c: any) => c.field === 'itemFamilyCode') && (r1?.conditions ?? []).some((c: any) => c.field === 'manufacturer');
    if (r1 && !isDoc) {
      await r1row.locator('button[title*="Edit" i], button[aria-label*="Edit" i]').first().click(); await page.waitForTimeout(1200);
      const d = dlg(page);
      for (let g = 0; g < 5 && await d.getByRole('button', { name: 'Remove condition' }).count(); g++) { await d.getByRole('button', { name: 'Remove condition' }).first().click(); await page.waitForTimeout(300); }
      for (const [k, [field, val]] of [['family', ['itemFamilyCode', 'CONTROL_TOP']], ['mfr', ['manufacturer', 'ALFA LAVAL']]] as const) {
        await d.getByRole('button', { name: /Add condition/ }).click(); await page.waitForTimeout(400);
        const fs = d.locator('select[aria-label="Condition field"]'); const f = fs.nth((await fs.count()) - 1);
        await f.selectOption(field); await page.waitForTimeout(300);
        const row = f.locator('xpath=..'); await row.locator('select[aria-label="Operator"]').selectOption('equals');
        const inp = row.locator('input:not([type=checkbox])').first(); await inp.fill(val); await inp.press('Enter'); void k;
      }
      await shot(page, 'rule1_edit');
      await d.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(2500);
    }
    const r1b = ((await api.get(RC)).body.rules ?? []).find((x: any) => x.name === RULE1);
    chk('RCI-07', (r1b?.conditions ?? []).map((c: any) => `${c.field}=${c.values}`).join(' & ') === 'itemFamilyCode=CONTROL_TOP & manufacturer=ALFA LAVAL', `rule 1 conditions after UI edit (doc S5 example 6): ${JSON.stringify(r1b?.conditions)}; active=${r1b?.isActive}`);

    ct = await pgItem(M.CT.tag);
    chk('RCI-08', /Rule/.test(R(ct).source) && R(ct).ruleName === RULE1 && R(ct).templateName === 'Direct to Site' && R(ct).shipTo === 'Project Site' && !R(ct).viaWorkshop,
      `S5 example 6: Control Top by Alfa Laval → Direct to Site, Ship To Project Site, bypass TPS Workshop: ${show(ct)}`);
    chk('RCI-09', String(ct?.effectiveShipFrom).toUpperCase() === M.CT.shipFrom ? 'OBSERVE' : true, `Ship From when the master says "${M.CT.shipFrom}" (DENMARK) and rule 1 says DENMARK: effective=${ct?.effectiveShipFrom} (${ct?.shipFromSource}), ruleShipFrom=${R(ct).ruleShipFrom}. Q14: Ship From comes from Master Equipment`);
    chk('RCI-10', ct?.leadTimeWeeks === M.CT.lead && /master/i.test(String(ct?.leadTimeSource)), `Control Top lead time from Master Equipment (rule 1 sets none): ${ct?.leadTimeWeeks} (${ct?.leadTimeSource})`);

    // ---------------------------------------------------------------- 5. System type on the own P&ID (Areas tab, UI) → rule 2 Hot Water System → TPS Workshop
    const pj = (await api.get(`/api/projects/${P}`)).body; const pid = pj.pids.find((x: any) => x.pidId === fx.pidId); const rv = pid.revisions[pid.revisions.length - 1];
    const gotoAreas = async () => {
      await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(1500);
      await page.locator('aside, nav').first().getByText('Projects', { exact: true }).first().click(); await page.waitForTimeout(2500);
      await page.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await page.waitForTimeout(2000);
      await page.getByText(ENV.testProject.number).first().click(); await page.waitForTimeout(3000);
      await page.locator(`text=${fx.sysNumber}`).first().click(); await page.waitForTimeout(1200);
      await page.locator(`text=${rv.revision}`).first().click(); await page.waitForTimeout(2500);
      await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Areas")').first().click(); await page.waitForTimeout(3500);
    };
    await gotoAreas();
    await page.locator('select[aria-label="System type"] option', { hasText: /^HOT WATER SYSTEM$/i }).first().waitFor({ state: 'attached', timeout: 30000 });
    await page.locator('select[aria-label="System type"]').first().selectOption({ label: 'HOT WATER SYSTEM' }); await page.waitForTimeout(2500); sysTypeSet = true;
    await shot(page, 'areas_system_type');
    bv = await pgItem(M.BV.tag); const own1 = await pgItem('QPG2-ABV002');
    chk('RCI-11', bv?.systemType === 'HOT WATER SYSTEM' && R(bv).fabricationLocation === 'Workshop' && R(bv).templateName === 'Via Workshop' && R(bv).shipTo === 'TPS Workshop' && bv?.requiredAt === 'Workshop',
      `S5 example 1 + Q14: System type Hot Water System (Areas tab) → Fabrication TPS Workshop → Via Workshop, Ship To TPS Workshop, required at Workshop: ${show(bv)}`);
    chk('RCI-12', R(own1).templateName === 'Via Workshop' || /Equipment/.test(R(own1).source), `same P&ID, another item (QPG2-ABV002) follows the System type rule too: ${R(own1).source} ${R(own1).ruleName ?? ''} ${R(own1).templateName}`);
    ct = await pgItem(M.CT.tag);
    chk('RCI-13', R(ct).ruleName === RULE1 && R(ct).templateName === 'Direct to Site', `item-family exception kept inside a Hot Water System P&ID (S6 "retain item-family exceptions such as Control Tops"; rule 1 is first in the list): ${show(ct)}`);
    const legs = (R(bv).legs ?? []).map((l: any) => `${l.fromType}>${l.toType}:${l.transportMode}`).join(' ');
    chk('RCI-14', legs === 'Supplier>Workshop:Air Workshop>ProjectSite:Sea', `Q14 modes: to Workshop by Air, to client by Sea: ${legs}`);
    chk('RCI-15', (R(bv).legs ?? [])[0]?.fromCountry === M.BV.shipFromCountry, `leg 1 origin country = master Ship From country (${M.BV.shipFromCountry}): ${(R(bv).legs ?? [])[0]?.fromCountry}`);

    // ---------------------------------------------------------------- 6. Route Duration (UI) → leg timed → Latest Dispatch and Latest PO (RCR-62, Q17)
    await page.goto(`${ENV.baseUrl}/route-configurator`); await page.waitForTimeout(3500);
    await page.locator('main button').filter({ hasText: /^Route Durations\s*\d*$/ }).first().click(); await page.waitForTimeout(2000);
    const toCountry = (R(bv).legs ?? [])[0]?.toCountry ?? 'GERMANY';
    if (!((await api.get(RC)).body.durations ?? []).some((x: any) => x.notes === DUR_NOTE)) {
      await page.getByRole('button', { name: /New Duration/ }).click(); await page.waitForTimeout(900);
      const d = dlg(page);
      const cs = d.locator('select').filter({ has: page.locator('option', { hasText: 'GERMANY' }) });
      await cs.nth(0).selectOption({ label: M.BV.shipFromCountry }); await cs.nth(1).selectOption({ label: String(toCountry).toUpperCase() });
      await d.locator('select').filter({ has: page.locator('option', { hasText: 'Multimodal' }) }).first().selectOption({ label: 'Air' });
      await d.locator('input[type=number]').first().fill('2');
      await d.locator('textarea').first().fill(DUR_NOTE).catch(() => {});
      await shot(page, 'duration_form');
      await d.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(2500);
    }
    const dr = ((await api.get(RC)).body.durations ?? []).find((x: any) => x.notes === DUR_NOTE); durCreated = !!dr;
    chk('RCI-16', !!dr && dr.isActive, `Route Duration saved in the UI: ${dr ? `${dr.originCountry} → ${dr.destinationCountry} ${dr.transportMode} ${dr.durationWeeks} wk active=${dr.isActive}` : 'not saved: ' + flat(await dlg(page).innerText().catch(() => '')).slice(-200)}`);
    if (dr && !dr.isActive) { await page.locator('main tbody tr', { hasText: DUR_NOTE }).locator('button[role=switch]').click(); await page.waitForTimeout(2000); }
    bv = await pgItem(M.BV.tag);
    const l1 = (R(bv).legs ?? [])[0];
    chk('RCI-17', l1?.durationWeeks === 2 && R(bv).inboundWeeks === 2, `Q14: leg Supplier (SWEDEN) → TPS Workshop (${toCountry}) by Air timed from the Route-Duration Table: ${l1?.durationWeeks} wk (${l1?.durationSource}); inbound ${R(bv).inboundWeeks} wk`);
    const day = 86400000; const req = Date.parse(bv?.requiredDate); const disp = Date.parse(bv?.latestDispatchDate); const po = Date.parse(bv?.latestPoDate);
    chk('RCI-18', Math.round((req - disp) / day) === 14, `RCR-62 Via Workshop: Latest Dispatch = Required at Workshop − inbound 2 wk: required ${String(bv?.requiredDate).slice(0, 10)} → dispatch ${String(bv?.latestDispatchDate).slice(0, 10)} (${Math.round((req - disp) / day)} days)`);
    chk('RCI-19', Math.round((disp - po) / day) === M.BV.lead * 7, `Q17/Q18: Latest PO = Latest Dispatch − master lead time ${M.BV.lead} wk, no procurement allowance: dispatch ${String(bv?.latestDispatchDate).slice(0, 10)} → PO ${String(bv?.latestPoDate).slice(0, 10)} (${Math.round((disp - po) / day)} days)`);
    chk('RCI-20', true, `${M.BV.tag} priority=${bv?.priority} reason="${bv?.reason}"`);

    // ---------------------------------------------------------------- 7. Consolidation required (Purchase Guidance panel, UI) + Supplier region EUROPE → rule 4 Via Denmark
    await openProject(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', M.BV.tag);
    await rowOf(page, M.BV.tag).locator('td').first().locator('*').first().click(); await page.waitForTimeout(2500);
    const panel = page.locator('div.fixed').filter({ hasText: 'Purchase guidance' }).last();
    const cb = panel.locator('label', { hasText: /^\s*(Yes|No|Consolidation required)?\s*$/i }).locator('input[type=checkbox]').first();
    const cbx = (await cb.count()) ? cb : panel.locator('input[type=checkbox]').first();
    console.log('consolidation checkbox label:', (await cbx.locator('xpath=ancestor::label[1]').innerText().catch(() => '?')).trim(), 'checked:', await cbx.isChecked());
    await cbx.click({ force: true }); consolSet = true;
    for (let t = 0; t < 8; t++) { await page.waitForTimeout(2500); bv = await pgItem(M.BV.tag); if (bv?.consolidationRequired === true) break; }
    await shot(page, 'pg_consolidation');
    chk('RCI-21', bv?.consolidationRequired === true, `Consolidation required ticked in the Purchase Guidance panel: ${bv?.consolidationRequired}`);
    chk('RCI-22', R(bv).ruleName === 'HOT WATER SYSTEM - TPS WORKSHOP' && R(bv).templateName === 'Via Workshop', `Q15 first match wins: Hot Water System (rule 2, higher in the list) and Europe + Consolidation (rule 4) both match → rule 2 decides the whole route, no mixing: ${show(bv)}`);
    // System type back to Not set through the Areas tab → only rule 4 matches
    await gotoAreas(); await page.locator('select[aria-label="System type"]').first().selectOption({ label: 'Not set' }); await page.waitForTimeout(2500); sysTypeSet = false;
    for (let t = 0; t < 6; t++) { bv = await pgItem(M.BV.tag); if (R(bv).ruleName !== 'HOT WATER SYSTEM - TPS WORKSHOP') break; await page.waitForTimeout(2500); }
    const lg = R(bv).legs ?? [];
    chk('RCI-23', R(bv).templateName === 'Via Denmark and Workshop' && /consolidation|denmark/i.test(String(lg[0]?.toLabel ?? lg[0]?.toType ?? '')), `S5 example 3: Supplier region EUROPE (Ship From SWEDEN, master) + Consolidation required → via Denmark Consolidation: ${show(bv)} | leg1 to=${lg[0]?.toLabel}`);
    chk('RCI-24', lg.length === 3 && lg[0]?.transportMode === 'Road', `p.7 multi-leg with consolidation: ${lg.map((l: any) => `${l.fromLabel}>${l.toLabel}:${l.transportMode}:${l.durationWeeks ?? '?'}wk`).join(' ')}`);
    // consolidation off again through the Purchase Guidance panel
    await openProject(page); await openPgView(page); await loadAllRows(page); await colFilter(page, 'TAG NO', M.BV.tag);
    await rowOf(page, M.BV.tag).locator('td').first().locator('*').first().click(); await page.waitForTimeout(2500);
    const p2 = page.locator('div.fixed').filter({ hasText: 'Purchase guidance' }).last();
    const c2a = p2.locator('label', { hasText: /^\s*(Yes|No|Consolidation required)?\s*$/i }).locator('input[type=checkbox]').first();
    const c2 = (await c2a.count()) ? c2a : p2.locator('input[type=checkbox]').first();
    await c2.click({ force: true }); for (let t = 0; t < 8; t++) { await page.waitForTimeout(2500); if ((await pgItem(M.BV.tag))?.consolidationRequired !== true) { consolSet = false; break; } }
  } finally {
    // ---------------------------------------------------------------- cleanup through the screens
    try {
      if (consolSet) { const it = await pgItem(M.BV.tag); if (it?.masterEquipmentId) await api.write('PUT', `/api/projects/${P}/purchase-guidance/consolidation/${it.masterEquipmentId}`, { consolidationRequired: false }, 'integration cleanup: consolidation off (UI step failed)'); }
      if (durCreated) {
        await page.goto(`${ENV.baseUrl}/route-configurator`); await page.waitForTimeout(3500);
        await page.locator('main button').filter({ hasText: /^Route Durations\s*\d*$/ }).first().click(); await page.waitForTimeout(2000);
        page.once('dialog', d => d.accept().catch(() => {}));
        await page.locator('main tbody tr', { hasText: DUR_NOTE }).first().locator('button[title*="Delete" i], button[aria-label*="Delete" i]').click(); await page.waitForTimeout(800);
        const c = dlg(page).getByRole('button', { name: /^(Delete|Confirm|Yes)/ }).last(); if (await c.isVisible().catch(() => false)) await c.click();
        await page.waitForTimeout(2000);
      }
      if (sysTypeSet) {
        const pj = (await api.get(`/api/projects/${P}`)).body; const pid = pj.pids.find((x: any) => x.pidId === fx.pidId); const rv = pid.revisions[pid.revisions.length - 1];
        await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(1500);
        await page.locator('aside, nav').first().getByText('Projects', { exact: true }).first().click(); await page.waitForTimeout(2500);
        await page.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await page.waitForTimeout(2000);
        await page.getByText(ENV.testProject.number).first().click(); await page.waitForTimeout(3000);
        await page.locator(`text=${fx.sysNumber}`).first().click(); await page.waitForTimeout(1200);
        await page.locator(`text=${rv.revision}`).first().click(); await page.waitForTimeout(2500);
        await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Areas")').first().click(); await page.waitForTimeout(3500);
        await page.locator('select[aria-label="System type"]').first().selectOption({ label: 'Not set' }); await page.waitForTimeout(2500);
      }
    } catch (e: any) { chk('RCI-cleanup-ui', 'OBSERVE', `cleanup step failed: ${String(e.message).slice(0, 160)}`); }
    const left = ((await api.get(RC)).body.durations ?? []).filter((x: any) => x.notes === DUR_NOTE).length;
    const st = (await pgItem(M.BV.tag))?.systemType ?? null;
    chk('RCI-cleanup', left === 0 && !st, `own duration rows left ${left}; own P&ID System type ${st ?? 'Not set'}`);
    await sa.close();
    verdict('RCI');
  }
});
