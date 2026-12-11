// Project Milestones — requirement pass against client doc section 3 "Project Milestones" + Q3–Q11 answers (Ju Lin, Nov 2026).
// Covers what milestones.spec.ts (MS-*), project-stage.spec.ts (ST-*) and pg-requirements-gaps.spec.ts (GAP-D*) do not:
//   A  doc rules on 2609-01: removed inputs (Q5), System Calculated / User Override wording, overrides kept on upstream recalculation,
//      reason rule, history fields, Audit Log, knock-on to Purchase Guidance dates, validation (sequence, Ship-Out = DAP).
//   B  API negative / edge / security: auth, roles, IDOR, payload validation, mass assignment, XSS / SQL-like text, concurrency.
//   C  performance: API medians, parallel load, Milestones tab render.
//   D  role-wise UI: Super Admin, assigned Engineer, non-assigned Engineer (view only), client roles (no tab).
//   E  new project lifecycle (user allowed ONE new project, 11 Dec 2026): Draft defaults, no reason / no review outside In Execution,
//      Draft → Quotation → Won, API bypass to In Execution, mandatory review dialog, confirm, reason rule in execution, history "created".
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section Q.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/milestones-requirements.spec.ts --project=chromium --workers=1 --trace=off --reporter=line [-g "MSR A"]
// Data: 2609-01 milestones read first and written back in every block. Block E creates the project "SG_INSURE'S_MILESTONE_AUTOMATION"
//       (ROGGER CLIFF, Draft) only if it does not exist yet — never a second one — plus its own site "QA PG2 SITE MS …".
import { test, Page, Browser } from '@playwright/test';
import { apiAs, Api } from '../support/api';
import { shot, flat } from '../support/scratch';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { P, PN, QA, STAMP, chk, verdict, step, stepPage, openProject, openTab, watchErrors } from './setup';

const MS = (id: number | string = P) => `/api/projects/${id}/milestones`;
const iso = (d: any) => String(d ?? '').slice(0, 10);
const NEW_NAME = "SG_INSURE'S_MILESTONE_AUTOMATION";
const OTHER_PROJECT = 24; // 2607-04: engineer NOT assigned (INT-80)
const calc = (m: any) => Object.fromEntries((m?.calculated ?? []).map((x: any) => [x.key, x]));
const base = (o: any = {}) => ({ clientDapDate: '2027-06-30', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 8, fatNotApplicable: false, fabricationNotApplicable: false, overrides: [] as any[], reason: null as any, ...o });
const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayDiff = (a: string, b: string) => Math.round((+new Date(b) - +new Date(a)) / 86400000);

/** Put milestones back exactly as read (inputs + overrides). */
async function restore(api: Api, orig: any, project = P) {
  const c = calc(orig);
  const overrides = ['workshopShipOut', 'fatStart', 'fabricationStart'].map(key => /user|override/i.test(String(c[key]?.source)) ? { key, date: iso(c[key].date), resetToSystem: false } : { key, date: null, resetToSystem: true });
  const r = await api.write('PUT', MS(project), {
    clientDapDate: orig?.clientDapDate ? iso(orig.clientDapDate) : null, workshopToSiteWeeks: orig?.workshopToSiteWeeks ?? null, fatAllowanceWeeks: orig?.fatAllowanceWeeks ?? 3,
    fabricationWeeks: orig?.fabricationWeeks ?? null, fatNotApplicable: !!orig?.fatNotApplicable, fabricationNotApplicable: !!orig?.fabricationNotApplicable, overrides, reason: `${QA} restore pre-test milestones`,
  }, 'milestone requirements: restore pre-test milestones');
  const now = (await api.get(MS(project))).body;
  chk(`MSR-restore-${project}`, iso(now?.clientDapDate) === iso(orig?.clientDapDate) && now?.workshopToSiteWeeks === orig?.workshopToSiteWeeks && now?.fabricationWeeks === orig?.fabricationWeeks,
    `milestones of project ${project} restored (PUT ${r.status}; DAP ${iso(now?.clientDapDate)}, ${now?.workshopToSiteWeeks}/${now?.fatAllowanceWeeks}/${now?.fabricationWeeks} wk)`);
}
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
async function timed<T>(fn: () => Promise<T>): Promise<[number, T]> { const t = Date.now(); const r = await fn(); return [Date.now() - t, r]; }
const raw = async (page: Page, method: string, url: string, headers: Record<string, string> = {}, data?: any) => {
  const r = await page.request.fetch(`${ENV.apiUrl}${url}`, { method, headers: { 'content-type': 'application/json', ...headers }, data: data === undefined ? undefined : JSON.stringify(data), failOnStatusCode: false });
  return { status: r.status(), text: (await r.text().catch(() => '')).slice(0, 200) };
};
/** Reload, log in again if the reload dropped the session, then open the project from the list. */
async function reopen(page: Page, pn: string = PN) {
  await page.reload(); await page.waitForTimeout(3000);
  if (await page.getByRole('button', { name: /Continue to Verification/ }).isVisible().catch(() => false)) { await loginAs(page, 'superAdmin'); await page.waitForTimeout(2000); }
  await openProject(page, pn);
}
const msRow = (page: Page, label: string | RegExp) => page.locator('main tbody tr').filter({ hasText: label }).first();

// =====================================================================================================================  A
test('MSR A doc rules (2609-01)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const orig = (await api.get(MS())).body; const proj = (await api.get(`/api/projects/${P}`)).body;
  chk('MSR-A00', orig?.projectId === P, `2609-01 stage ${proj?.stage}; milestones DAP ${iso(orig?.clientDapDate)} ${orig?.workshopToSiteWeeks}/${orig?.fatAllowanceWeeks}/${orig?.fabricationWeeks} wk, confirmed=${orig?.isConfirmed}`);
  if (orig?.isConfirmed) { chk('MSR-A00b', 'BLOCKED', 'milestones confirmed on 2609-01 — block A skipped'); verdict('MSR-A'); await sa.close(); return; }
  try {
    await step('MSR-A01', async () => {
      const keys = Object.keys(orig ?? {}).join(',');
      await reopen(page); await openTab(page, 'Milestones');
      const t = flat(await page.locator('main').innerText());
      chk('MSR-A01', !/transport|customs|contingency|procurement allowance/i.test(t) && !/transport|customs|contingency|procurement/i.test(keys),
        `Q5/Q17: no Transport and customs / Contingency / Procurement allowance input (UI + API keys: ${keys.slice(0, 200)})`);
      chk('MSR-A02', (calc(orig).workshopShipOut?.source === 'System' || /user/i.test(calc(orig).workshopShipOut?.source)) && (await msRow(page, 'Workshop Ship-Out Date').getByRole('button', { name: 'Override' }).count()) === 1,
        `Q3: Workshop Ship-Out is calculated (Client DAP − Workshop-to-Site) and can be overridden (source ${calc(orig).workshopShipOut?.source})`);
      chk('MSR-A03', /SYSTEM CALCULATED/i.test(t) && /Client DAP − \d+ wk/i.test(t), `doc "clearly marked as Assumed or System Calculated" + "display the formula": ${t.match(/SYSTEM CALCULATED/i)?.[0]} / ${t.match(/Client DAP − \d+ wk[^A-Z]{0,40}/i)?.[0]}`);
      const pg = flat(await page.locator('main').innerText());
      chk('MSR-A04', /Durations are in calendar weeks/i.test(pg), `Q4: durations in calendar weeks (doc's "working-day calendar" replaced) — help text present`);
      const fabInputs = await page.locator('main input[type=number]').count();
      chk('MSR-A05', fabInputs === 3, `Q8: one Fabrication duration per project (3 week inputs on the tab: W2S / FAT / Fabrication → ${fabInputs})`);
    });

    // ---------------- overrides: reason rule, marking, upstream recalculation keeps the override, reset
    await step('MSR-A10', async () => {
      const noReason = await api.write('PUT', MS(), base({ overrides: [{ key: 'fatStart', date: '2027-04-01', resetToSystem: false }], reason: null }), 'NEG: override without reason while In Execution');
      chk('MSR-A10', noReason.status >= 400, `In Execution: override without reason refused (${noReason.status} ${noReason.text.slice(0, 120)})`);
      const blank = await api.write('PUT', MS(), base({ overrides: [{ key: 'fatStart', date: '2027-04-01', resetToSystem: false }], reason: '    ' }), 'NEG: override with blank reason');
      chk('MSR-A11', blank.status >= 400, `In Execution: whitespace-only reason refused (${blank.status} ${blank.text.slice(0, 120)})`);
      const ok = await api.write('PUT', MS(), base({ overrides: [{ key: 'fatStart', date: '2027-04-01', resetToSystem: false }], reason: `${QA} MSR override ${STAMP}` }), 'override FAT start with reason');
      const m1 = (await api.get(MS())).body; const c1 = calc(m1);
      chk('MSR-A12', ok.status === 200 && iso(c1.fatStart?.date) === '2027-04-01' && /user/i.test(c1.fatStart?.source) && iso(c1.fatStart?.systemDate) === '2027-04-28',
        `override stored as User with the system value kept (${ok.status}; ${iso(c1.fatStart?.date)} ${c1.fatStart?.source}, system ${iso(c1.fatStart?.systemDate)})`);
      // upstream change: DAP +7 days, override not re-sent
      const up = await api.write('PUT', MS(), base({ clientDapDate: '2027-07-07', reason: `${QA} MSR upstream ${STAMP}` }), 'upstream change: DAP +7 d, override not re-sent');
      const m2 = (await api.get(MS())).body; const c2 = calc(m2);
      chk('MSR-A13', up.status === 200 && iso(c2.fatStart?.date) === '2027-04-01' && /user/i.test(c2.fatStart?.source),
        `doc: override "remain unchanged during later automatic recalculations" — DAP +7 d keeps FAT 2027-04-01 (${up.status}; got ${iso(c2.fatStart?.date)} ${c2.fatStart?.source})`);
      chk('MSR-A14', iso(c2.workshopShipOut?.date) === '2027-05-26' && iso(c2.fatStart?.systemDate) === '2027-05-05' && iso(c2.fabricationStart?.date) === '2027-02-04',
        `doc: "recalculate only fields that remain system-calculated" — Ship-Out ${iso(c2.workshopShipOut?.date)} (exp 2027-05-26), FAT system ${iso(c2.fatStart?.systemDate)} (exp 2027-05-05), Fabrication follows the override ${iso(c2.fabricationStart?.date)} (exp 2027-02-04)`);
      chk('MSR-A15', iso(m2?.siteRequiredDate) === '2027-07-07', `Q6: Site-required date = Client DAP (${iso(m2?.siteRequiredDate)})`);
      // UI marking of the override + reset action
      await reopen(page); await openTab(page, 'Milestones');
      const src = flat(await msRow(page, 'FAT Start Date').locator('td').nth(2).innerText().catch(() => ''));
      const rowT = flat(await msRow(page, 'FAT Start Date').innerText().catch(() => ''));
      chk('MSR-A16', /User Override/i.test(src), `doc: overridden value "marked as User Override" — SOURCE shows "${src}"`);
      chk('MSR-A17', /Reset to System Calculation/i.test(rowT) || (await msRow(page, 'FAT Start Date').getByRole('button', { name: /Reset/ }).count()) > 0, `doc: "Reset to System Calculation" action offered on the overridden row ("${rowT.slice(0, 160)}")`);
      await shot(page, 'msr_user_override');
      // history fields for the override
      const h = ((await api.get(`${MS()}/history`)).body ?? []) as any[];
      const e = h.find(x => x.fieldKey === 'fatStart' && x.newValue === '2027-04-01' && /MSR override/i.test(String(x.reason)));
      chk('MSR-A18', !!e && !!e.changedByName && !!e.changedAtUtc && e.oldValue === '2027-04-28' && /system/i.test(e.oldSource) && /user/i.test(e.newSource),
        `audit history: user, date, previous/new value, calculated→overridden, reason (${JSON.stringify(e ?? h[0]).slice(0, 260)})`);
      chk('MSR-A19', !!e && ('affectedCount' in e || 'affectedEquipmentCount' in e), `doc audit "Number of affected equipment items" in history entry (keys: ${Object.keys(e ?? {}).join(',')}) — BC-PG-017`);
    });

    // ---------------- Audit Log module
    await step('MSR-A20', async () => {
      let al = await api.get('/api/auditlog', { page: 1, pageSize: 50 }).catch(() => ({ status: 0, body: null } as any));
      if (al.status !== 200) { await page.waitForTimeout(3000); al = await api.get('/api/auditlog', { page: 1, pageSize: 50 }).catch(() => ({ status: 0, body: null } as any)); }
      const t = JSON.stringify(al.body ?? '');
      const hit = /milestone/i.test(t);
      chk('MSR-A20', al.status === 200 && hit, `Audit Log (GET /api/auditlog ${al.status}) has a milestone entry after the override: ${hit ? (t.match(/.{0,80}milestone.{0,120}/i)?.[0] ?? '') : 'none in the latest 50'}`);
      const fo = await api.get('/api/auditlog/filter-options');
      chk('MSR-A21', 'OBSERVE', `Audit Log filter options (${fo.status}): ${JSON.stringify(fo.body).slice(0, 300)}`);
    });

    // ---------------- knock-on to Purchase Guidance: recalculation of required / latest PO dates
    await step('MSR-A30', async () => {
      await restore(api, { ...orig, calculated: [] }); // clean, no overrides
      const g0 = ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
      const sample = g0.find(x => x.latestPoDate && x.purchaseStatus !== 'Purchased') ?? g0[0];
      const dateKeys = Object.keys(sample ?? {}).filter(k => /required|latestPo|latestDispatch/i.test(k) && /^\d{4}-\d{2}-\d{2}/.test(String(sample[k])));
      const up = await api.write('PUT', MS(), base({ clientDapDate: addDays(iso(orig.clientDapDate) || '2027-06-30', 7), workshopToSiteWeeks: orig.workshopToSiteWeeks ?? 6, fatAllowanceWeeks: orig.fatAllowanceWeeks ?? 3, fabricationWeeks: orig.fabricationWeeks ?? 8, reason: `${QA} MSR knock-on ${STAMP}` }), 'knock-on: DAP +7 d');
      let g1: any[] = []; for (let i = 0; i < 6; i++) { g1 = ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[]; if (g1.some(x => x.revisionEquipmentId === sample?.revisionEquipmentId && x.latestPoDate !== sample.latestPoDate)) break; await page.waitForTimeout(2000); }
      const shifts: Record<string, Record<string, number>> = {};
      for (const k of dateKeys) { shifts[k] = {}; for (const a of g0) { const b = g1.find(x => x.revisionEquipmentId === a.revisionEquipmentId); if (!a?.[k] || !b?.[k] || a.purchaseStatus === 'Purchased') continue; const d = dayDiff(iso(a[k]), iso(b[k])); shifts[k][d] = (shifts[k][d] ?? 0) + 1; } }
      chk('MSR-A30', up.status === 200, `DAP +7 d saved (${up.status})`);
      const ok = dateKeys.length > 0 && dateKeys.every(k => Object.keys(shifts[k]).length > 0 && Object.keys(shifts[k]).every(d => d === '7' || d === '0'));
      chk('MSR-A31', ok && dateKeys.some(k => (shifts[k]['7'] ?? 0) > 0), `doc "changing a milestone recalculates Required-at-Workshop / Required-at-Site / latest purchase dates": day shift per field ${JSON.stringify(shifts)}`);
      // the impact summary shown before saving must match what the save really changes
      const pvi = await api.write('POST', `${MS()}/preview`, base({ clientDapDate: addDays(iso(orig.clientDapDate) || '2027-06-30', 14), workshopToSiteWeeks: orig.workshopToSiteWeeks ?? 6, fatAllowanceWeeks: orig.fatAllowanceWeeks ?? 3, fabricationWeeks: orig.fabricationWeeks ?? 8 }), 'impact preview DAP +7 d more (no write)');
      const n7 = Object.values(shifts).reduce((m, s) => Math.max(m, s['7'] ?? 0), 0);
      const affected = Number(pvi.body?.equipmentImpact?.affectedCount ?? 0);
      const routes = (g1 as any[]).reduce((m: any, x: any) => { const k = `${String(x.route?.source ?? x.routeSource ?? '?')}|req=${iso(x.requiredDate) === addDays(iso(orig.clientDapDate) || '2027-06-30', 7) ? 'DAP' : iso(x.requiredDate)}`; m[k] = (m[k] ?? 0) + 1; return m; }, {});
      chk('MSR-A34', 'OBSERVE', `required date vs DAP per route source on 2609-01: ${JSON.stringify(routes).slice(0, 300)}`);
      chk('MSR-A33', affected >= n7 && n7 > 0, `doc "impact summary: Equipment affected / previous and recalculated dates": preview says ${affected} affected; a 7-day DAP shift moved the required date of ${n7} items (reasonRequired ${pvi.body?.reasonRequired}, priority changed ${pvi.body?.equipmentImpact?.priorityChangedCount}, late ${pvi.body?.equipmentImpact?.ordersMayBeLateCount})`);
      const pri = (a: any[]) => a.reduce((m: any, x: any) => (m[x.priority] = (m[x.priority] ?? 0) + 1, m), {});
      chk('MSR-A32', 'OBSERVE', `priority groups before ${JSON.stringify(pri(g0))} → after ${JSON.stringify(pri(g1))}`);
    });

    // ---------------- validation (sequence, positive durations, equality edges)
    await step('MSR-A40', async () => {
      const pv = async (b: any) => { const r = await api.write('POST', `${MS()}/preview`, base(b), 'milestone preview (no write)'); return { ...r, p: r.body?.proposed ?? r.body }; };
      const w = (r: any) => JSON.stringify(r.p?.warnings ?? r.body?.errors ?? r.body?.message ?? '');
      const fabAfterFat = await pv({ overrides: [{ key: 'fabricationStart', date: '2027-05-01', resetToSystem: false }] });
      chk('MSR-A40', /fabrication/i.test(w(fabAfterFat)), `doc: "Fabrication must finish before FAT" — Fabrication override after FAT start warns (${fabAfterFat.status} ${w(fabAfterFat).slice(0, 160)})`);
      const fatAfterShip = await pv({ overrides: [{ key: 'fatStart', date: '2027-06-01', resetToSystem: false }] });
      chk('MSR-A41', /FAT/i.test(w(fatAfterShip)), `doc: "FAT must finish before Workshop Ship-Out" (${fatAfterShip.status} ${w(fatAfterShip).slice(0, 160)})`);
      const shipAfterDap = await pv({ overrides: [{ key: 'workshopShipOut', date: '2027-07-15', resetToSystem: false }] });
      chk('MSR-A42', /Ship-Out/i.test(w(shipAfterDap)), `doc: "Workshop Ship-Out must occur before Client DAP" (${shipAfterDap.status} ${w(shipAfterDap).slice(0, 160)})`);
      const shipEqDap = await pv({ workshopToSiteWeeks: 0 });
      chk('MSR-A43', /Ship-Out/i.test(w(shipEqDap)) || shipEqDap.status >= 400, `EDGE: Workshop-to-Site 0 wk → Ship-Out = DAP, not "before" DAP — warned/refused? (${shipEqDap.status} ${w(shipEqDap).slice(0, 160)})`);
      const fatEqShip = await pv({ overrides: [{ key: 'fatStart', date: '2027-05-19', resetToSystem: false }] });
      chk('MSR-A44', 'OBSERVE', `EDGE: FAT start overridden to the Ship-Out day (no FAT time) → ${fatEqShip.status} ${w(fatEqShip).slice(0, 160)}`);
      for (const [id, k] of [['MSR-A45', 'fatAllowanceWeeks'], ['MSR-A46', 'fabricationWeeks']] as const) {
        const r = await pv({ [k]: -1 });
        chk(id, r.status >= 400 || /positive|negative|greater/i.test(w(r)), `doc "Durations must be positive": ${k} = -1 → ${r.status} ${w(r).slice(0, 140)}`);
      }
      const big = await pv({ fabricationWeeks: 9999 });
      chk('MSR-A47', big.status >= 400 || /maximum|range|too/i.test(w(big)), `EDGE: Fabrication 9999 wk (≈190 years) refused or warned → ${big.status} ${w(big).slice(0, 140)}`);
      const past = await pv({ clientDapDate: '2020-01-01' });
      chk('MSR-A48', /past/i.test(w(past)) || past.status >= 400 ? true : 'OBSERVE', `EDGE: Client DAP in the past (2020-01-01) → ${past.status} ${w(past).slice(0, 140)}`);
      const both = await pv({ fatNotApplicable: true, fabricationNotApplicable: true, workshopToSiteWeeks: 1 });
      chk('MSR-A49', iso(both.p?.materialRequiredAtWorkshopDate) === iso(calc(both.p).workshopShipOut?.date), `doc "Optional milestones … Not Applicable": both N/A → Material Required = Ship-Out (${iso(both.p?.materialRequiredAtWorkshopDate)})`);
    });
  } finally {
    await restore(api, orig);
    await sa.close();
  }
  verdict('MSR-A');
});

// =====================================================================================================================  B
test('MSR B API negative + security', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const orig = (await api.get(MS())).body;
  if (orig?.isConfirmed) { chk('MSR-B00', 'BLOCKED', 'milestones confirmed on 2609-01'); verdict('MSR-B'); await sa.close(); return; }
  const same = () => base({ clientDapDate: iso(orig.clientDapDate), workshopToSiteWeeks: orig.workshopToSiteWeeks, fatAllowanceWeeks: orig.fatAllowanceWeeks, fabricationWeeks: orig.fabricationWeeks, reason: `${QA} MSR B ${STAMP}` });
  const unchanged = async () => { const m = (await api.get(MS())).body; return iso(m?.clientDapDate) === iso(orig.clientDapDate) && m?.workshopToSiteWeeks === orig.workshopToSiteWeeks && m?.fatAllowanceWeeks === orig.fatAllowanceWeeks && m?.fabricationWeeks === orig.fabricationWeeks && !m?.isConfirmed; };
  try {
    await step('MSR-B01', async () => {
      const eps: [string, string, any?][] = [['GET', MS()], ['GET', `${MS()}/history`], ['POST', `${MS()}/preview`, same()], ['PUT', MS(), same()]];
      const none = await Promise.all(eps.map(([m, u, d]) => raw(page, m, u, {}, d)));
      chk('MSR-B01', none.every(r => r.status === 401), `no token → 401 on GET / history / preview / PUT (${none.map(r => r.status).join(',')})`);
      const forged = await Promise.all(eps.map(([m, u, d]) => raw(page, m, u, { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwicm9sZSI6IlN1cGVyQWRtaW4ifQ.x' }, d)));
      chk('MSR-B02', forged.every(r => r.status === 401), `forged token → 401 (${forged.map(r => r.status).join(',')})`);
      const del = await api.write('DELETE', MS(), undefined, 'NEG: DELETE milestones (no such action)');
      chk('MSR-B03', del.status === 404 || del.status === 405, `DELETE /milestones not offered (${del.status})`);
      chk('MSR-B03b', await unchanged(), `milestones unchanged after B01–B03`);
    });
    await step('MSR-B10', async () => {
      for (const role of ['clientAdmin', 'workshop', 'plantOwner'] as const) {
        let ra; try { ra = await apiAs(browser, role); } catch (e: any) { chk(`MSR-B10-${role}`, 'BLOCKED', `login failed: ${String(e.message).slice(0, 80)}`); continue; }
        const g = await ra.api.get(MS()); const h = await ra.api.get(`${MS()}/history`);
        const pv = await ra.api.write('POST', `${MS()}/preview`, same(), `NEG ${role}: milestone preview`);
        const put = await ra.api.write('PUT', MS(), same(), `NEG ${role}: milestone save (same values)`);
        chk(`MSR-B10-${role}`, [g, h, pv, put].every(r => r.status === 403 || r.status === 404), `${role}: GET ${g.status}, history ${h.status}, preview ${pv.status}, PUT ${put.status} → all blocked`);
        await ra.close();
      }
      chk('MSR-B10b', await unchanged(), `milestones unchanged after client-role attempts`);
    });
    await step('MSR-B20', async () => {
      const en = await apiAs(browser, 'engineer');
      const g = await en.api.get(MS()); const pv = await en.api.write('POST', `${MS()}/preview`, same(), 'engineer preview on assigned project');
      chk('MSR-B20', g.status === 200 && pv.status === 200, `assigned engineer reads + previews 2609-01 (${g.status}/${pv.status})`);
      const put = await en.api.write('PUT', MS(), same(), 'engineer save on assigned project (same values)');
      chk('MSR-B21', put.status === 200, `doc "remain editable by an authorised user": assigned engineer can save (${put.status} ${put.text.slice(0, 100)})`);
      const og = await en.api.get(MS(OTHER_PROJECT));
      const oput = await en.api.write('PUT', MS(OTHER_PROJECT), base({ workshopToSiteWeeks: -1, reason: 'NEG' }), 'NEG IDOR: engineer save on NOT-assigned 2607-04 (invalid body so nothing can be stored)');
      chk('MSR-B22', oput.status === 403 || 'OBSERVE', `IDOR order: engineer PUT on 2607-04 (not assigned) with an invalid body → ${oput.status} ${oput.text.slice(0, 100)} (validation runs before the access check); GET ${og.status}`);
      const om = og.body;
      if (om?.exists) {
        const same24 = { clientDapDate: iso(om.clientDapDate), workshopToSiteWeeks: om.workshopToSiteWeeks, fatAllowanceWeeks: om.fatAllowanceWeeks, fabricationWeeks: om.fabricationWeeks, fatNotApplicable: !!om.fatNotApplicable, fabricationNotApplicable: !!om.fabricationNotApplicable, overrides: [], reason: 'NEG IDOR no-change' };
        const nc = await en.api.write('PUT', MS(OTHER_PROJECT), same24, 'NEG IDOR: non-assigned engineer saves 2607-04 with its CURRENT values (no data change)');
        chk('MSR-B22b', nc.status === 403, `IDOR: non-assigned engineer saving 2607-04 milestones (no-change body) → ${nc.status} ${nc.text.slice(0, 100)} (403 expected; 200 = can edit a project they are not assigned to)`);
      } else {
        const r = await en.api.write('PUT', MS(OTHER_PROJECT), { ...base({ reason: 'NEG IDOR' }), clientDapDate: null, workshopToSiteWeeks: null, fabricationWeeks: null }, 'NEG IDOR: non-assigned engineer saves EMPTY milestones on 2607-04 (stores nothing new)');
        const after = (await en.api.get(MS(OTHER_PROJECT))).body;
        chk('MSR-B22b', r.status === 403, `IDOR: non-assigned engineer PUT (empty milestones) on 2607-04 → ${r.status} ${r.text.slice(0, 100)}; exists after = ${after?.exists}`);
      }
      const opv = await en.api.write('POST', `${MS(OTHER_PROJECT)}/preview`, same(), 'non-assigned preview (no write)');
      chk('MSR-B23', 'OBSERVE', `non-assigned engineer preview on 2607-04 → ${opv.status} (SEC-22)`);
      await en.close();
    });
    await step('MSR-B30', async () => {
      const cases: [string, any, string][] = [
        ['MSR-B30', base({ workshopToSiteWeeks: -1 }), 'negative weeks'],
        ['MSR-B31', base({ workshopToSiteWeeks: 'abc' }), 'weeks as text'],
        ['MSR-B32', base({ clientDapDate: 'not-a-date' }), 'invalid DAP'],
        ['MSR-B33', base({ clientDapDate: '2027-02-30' }), 'impossible date 30 Feb'],
        ['MSR-B34', base({ overrides: [{ key: 'notAField', date: '2027-01-01', resetToSystem: false }], reason: 'x' }), 'unknown override key'],
        ['MSR-B35', base({ overrides: [{ key: 'fatStart', date: 'yesterday', resetToSystem: false }], reason: 'x' }), 'override date as text'],
        ['MSR-B36', base({ fatNotApplicable: true, overrides: [{ key: 'fatStart', date: '2027-04-01', resetToSystem: false }], reason: 'x' }), 'override on a Not Applicable milestone'],
        ['MSR-B37', base({ overrides: [{ key: 'fatStart', date: '2027-04-01', resetToSystem: false }], reason: 'R'.repeat(5000) }), '5000-char reason'],
        ['MSR-B38', base({ clientDapDate: null, workshopToSiteWeeks: null, fabricationWeeks: null, reason: 'x' }), 'clear milestones while In Execution'],
      ];
      for (const [id, body, what] of cases) {
        const r = await api.write('PUT', MS(), body, `NEG PUT: ${what}`);
        const ok = r.status >= 400 && r.status < 500;
        chk(id, id === 'MSR-B37' ? (ok || 'OBSERVE') : ok, `NEG ${what} → ${r.status} ${r.text.slice(0, 140)}`);
        if (!(await unchanged())) { chk(`${id}-stored`, false, `${what} was STORED — restoring`); await restore(api, orig); }
      }
      const empty = await raw(page, 'PUT', MS(), { authorization: sa.token }, undefined);
      chk('MSR-B39', empty.status >= 400 && empty.status < 500, `PUT with no body → ${empty.status} (no 500)`);
      const unk = await api.get(MS(999999)); const bad = await api.get('/api/projects/abc/milestones');
      chk('MSR-B40', unk.status === 404 && bad.status >= 400 && bad.status < 500, `unknown project 999999 → ${unk.status}; id "abc" → ${bad.status}`);
    });
    await step('MSR-B50', async () => {
      const p44 = (await api.get(MS(44))).body;
      const r = await api.write('PUT', MS(), { ...same(), isConfirmed: true, confirmedBy: 1, confirmedAt: '2020-01-01', projectId: 44, stage: 'Closed' }, 'NEG mass assignment: isConfirmed / confirmedBy / projectId / stage in body');
      const m = (await api.get(MS())).body; const p = (await api.get(`/api/projects/${P}`)).body; const m44 = (await api.get(MS(44))).body;
      chk('MSR-B50', !m?.isConfirmed && !m?.confirmedBy && p?.stage === 'In Execution' && m44?.updatedAt === p44?.updatedAt, `mass assignment ignored (${r.status}): confirmed=${m?.isConfirmed}, stage ${p?.stage}, 2611-01 untouched`);
      const xss = `<img src=x onerror=alert(1)> '; DROP TABLE Milestones;-- ${STAMP}`;
      const w = await api.write('PUT', MS(), base({ clientDapDate: iso(orig.clientDapDate), workshopToSiteWeeks: orig.workshopToSiteWeeks, fatAllowanceWeeks: orig.fatAllowanceWeeks, fabricationWeeks: orig.fabricationWeeks, overrides: [{ key: 'fatStart', date: '2027-04-02', resetToSystem: false }], reason: xss }), 'XSS / SQL-like override reason');
      const h = ((await api.get(`${MS()}/history`)).body ?? []) as any[];
      chk('MSR-B51', w.status === 200 && h.some(x => String(x.reason).includes('DROP TABLE') && String(x.reason).toUpperCase().includes('<IMG')), `reason stored literally (${w.status}; ${JSON.stringify(h[0]?.reason).slice(0, 100)})`);
      let alerted = false; page.on('dialog', d => { alerted = true; d.dismiss().catch(() => {}); });
      await reopen(page); await openTab(page, 'Milestones');
      await page.getByRole('button', { name: 'History' }).click(); await page.waitForTimeout(2000);
      const ht = flat(await page.locator('div.fixed.inset-0').last().innerText().catch(() => ''));
      chk('MSR-B52', !alerted && /onerror/i.test(ht) && (await page.locator('div.fixed.inset-0 img[src="x"]').count()) === 0, `History renders the reason as text (no script, no <img>): ${ht.match(/.{0,30}onerror.{0,30}/i)?.[0]}`);
      await shot(page, 'msr_history_xss'); await page.keyboard.press('Escape');
      await restore(api, orig);
    });
    await step('MSR-B60', async () => {
      const a = base({ clientDapDate: '2027-08-01', workshopToSiteWeeks: orig.workshopToSiteWeeks, fatAllowanceWeeks: orig.fatAllowanceWeeks, fabricationWeeks: orig.fabricationWeeks, reason: `${QA} race A` });
      const b = { ...a, clientDapDate: '2027-09-01', reason: `${QA} race B` };
      const [ra, rb] = await Promise.all([api.write('PUT', MS(), a, 'race A'), api.write('PUT', MS(), b, 'race B')]);
      const m = (await api.get(MS())).body; const c = calc(m);
      const dap = iso(m?.clientDapDate); const exp = addDays(dap, -7 * (m?.workshopToSiteWeeks ?? 0));
      chk('MSR-B60', [ra.status, rb.status].every(s => s < 500) && (dap === '2027-08-01' || dap === '2027-09-01') && iso(c.workshopShipOut?.date) === exp,
        `two parallel saves → ${ra.status}/${rb.status}; final DAP ${dap} with consistent Ship-Out ${iso(c.workshopShipOut?.date)} (exp ${exp})`);
      chk('MSR-B61', 'OBSERVE', `no optimistic-concurrency check on milestones (both saves accepted: ${ra.status}/${rb.status}) — last write wins`);
      await restore(api, orig);
      const t0 = Date.now(); const lat: number[] = [];
      const burst = await Promise.all(Array.from({ length: 20 }, async () => { const s0 = Date.now(); const r = await api.write('POST', `${MS()}/preview`, same(), 'burst preview', 90000); lat.push(Date.now() - s0); return r; }));
      chk('MSR-B62', burst.every(r => r.status === 200), `20 parallel previews: statuses ${[...new Set(burst.map(r => r.status))].join(',')} (no 5xx)`);
      chk('MSR-B63', Math.max(...lat) <= 10000, `20 parallel previews: slowest ${Math.max(...lat)} ms, median ${median(lat)} ms, all done in ${Date.now() - t0} ms (≤ 10 s each expected)`);
    });
  } finally {
    await restore(api, orig);
    await sa.close();
  }
  verdict('MSR-B');
});

// =====================================================================================================================  C
test('MSR C performance', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const orig = (await api.get(MS())).body;
  try {
    await step('MSR-C01', async () => {
      const g: number[] = [], h: number[] = [], pv: number[] = [];
      for (let i = 0; i < 5; i++) {
        g.push((await timed(() => api.get(MS())))[0]); h.push((await timed(() => api.get(`${MS()}/history`)))[0]);
        pv.push((await timed(() => api.write('POST', `${MS()}/preview`, base({ clientDapDate: iso(orig.clientDapDate), workshopToSiteWeeks: orig.workshopToSiteWeeks, fabricationWeeks: orig.fabricationWeeks }), 'perf preview')))[0]);
      }
      chk('MSR-C01', median(g) <= 3000, `GET milestones median ${median(g)} ms (${g.join(',')})`);
      chk('MSR-C02', median(h) <= 3000, `GET history median ${median(h)} ms (${h.join(',')})`);
      chk('MSR-C03', median(pv) <= 3000, `POST preview (impact on all equipment) median ${median(pv)} ms (${pv.join(',')})`);
      if (!orig?.isConfirmed) {
        const put: number[] = [];
        for (let i = 0; i < 3; i++) put.push((await timed(() => api.write('PUT', MS(), base({ clientDapDate: iso(orig.clientDapDate), workshopToSiteWeeks: orig.workshopToSiteWeeks, fatAllowanceWeeks: orig.fatAllowanceWeeks, fabricationWeeks: orig.fabricationWeeks, reason: `${QA} perf` }), 'perf save same values')))[0]);
        chk('MSR-C04', median(put) <= 5000, `PUT save (recalculates purchase dates) median ${median(put)} ms (${put.join(',')})`);
      }
      const [par, rs] = await timed(() => Promise.all(Array.from({ length: 10 }, (_, i) => i % 2 ? api.get(MS()) : api.write('POST', `${MS()}/preview`, base({ clientDapDate: iso(orig.clientDapDate) }), 'perf parallel preview'))));
      chk('MSR-C05', rs.every(r => r.status === 200) && par <= 10000, `10 parallel GET/preview in ${par} ms, statuses ${[...new Set(rs.map(r => r.status))].join(',')}`);
    });
    await step('MSR-C10', async () => {
      await openProject(page);
      const t0 = Date.now(); await page.locator('main button').filter({ hasText: /^Milestones$/ }).first().click();
      await page.locator('main tbody tr').filter({ hasText: 'Workshop Ship-Out Date' }).first().waitFor({ timeout: 30000 });
      const ms = Date.now() - t0;
      chk('MSR-C10', ms <= 5000, `Milestones tab shows the calculated table in ${ms} ms`);
      const t1 = Date.now(); await page.locator('main input[type=number]').first().fill(String((orig.workshopToSiteWeeks ?? 6) + 1));
      await page.waitForFunction(() => true); await page.waitForTimeout(100);
      const n = (orig.workshopToSiteWeeks ?? 6) + 1;
      const d = new Date(iso(orig.clientDapDate) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * n);
      const wantDate = `${String(d.getUTCDate()).padStart(2, '0')} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }).toUpperCase()} ${String(d.getUTCFullYear()).slice(2)}`;
      let recalc = 0, t = '';
      for (let i = 0; i < 40; i++) { t = flat(await msRow(page, 'Workshop Ship-Out Date').innerText({ timeout: 1000 }).catch(() => '')).toUpperCase(); if (t.includes(wantDate)) { recalc = Date.now() - t1; break; } await page.waitForTimeout(150); }
      chk('MSR-C11', recalc > 0 && recalc <= 2000, `live recalculation: Ship-Out shows ${wantDate} ${recalc || '> 6000'} ms after Workshop-to-Site ${n} wk is typed`);
      await page.waitForTimeout(1500); t = flat(await msRow(page, 'Workshop Ship-Out Date').innerText().catch(() => ''));
      chk('MSR-C12', new RegExp(`Client DAP − ${n} wk`, 'i').test(t), `HOW IT IS CALCULATED follows the typed weeks before Save: "${t.slice(0, 160)}" (expected "CLIENT DAP − ${n} WK")`);
      await shot(page, 'msr_formula_stale');
      await page.reload();
    });
  } finally { if (!orig?.isConfirmed) await restore(api, orig); await sa.close(); }
  verdict('MSR-C');
});

// =====================================================================================================================  D
async function tabState(browser: Browser, role: 'engineer' | 'clientAdmin' | 'workshop' | 'plantOwner', pn: string) {
  const ra = await apiAs(browser, role); const page = ra.page;
  let found = true; await openProject(page, pn).catch(() => { found = false; });
  const head = flat(await page.locator('main').innerText().catch(() => '')).slice(0, 200);
  found = found && head.includes(pn);
  const hasTab = found && (await page.locator('main button').filter({ hasText: /^Milestones$/ }).count()) > 0;
  let editable = false, saveBtn = false, text = '';
  if (hasTab) {
    await openTab(page, 'Milestones'); text = flat(await page.locator('main').innerText());
    editable = await page.locator('main input[type=number]').first().isEditable().catch(() => false);
    saveBtn = await page.getByRole('button', { name: 'Save', exact: true }).isVisible().catch(() => false);
    await shot(page, `msr_role_${role}_${pn}`);
  }
  await ra.close(); return { found, hasTab, editable, saveBtn, text, head };
}
test('MSR D role-wise UI', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  await step('MSR-D01', async () => {
    const s = await tabState(browser, 'engineer', PN);
    chk('MSR-D01', s.hasTab && s.editable && s.saveBtn, `assigned Engineer on ${PN}: Milestones tab ${s.hasTab}, inputs editable ${s.editable}, Save ${s.saveBtn}`);
  });
  await step('MSR-D02', async () => {
    const sa = await apiAs(browser, 'superAdmin'); const pn = (await sa.api.get(`/api/projects/${OTHER_PROJECT}`)).body?.projectNumber ?? '2607-04'; await sa.close();
    const s = await tabState(browser, 'engineer', pn);
    chk('MSR-D02', !s.hasTab || (!s.editable && !s.saveBtn), `non-assigned Engineer on ${pn}: tab ${s.hasTab}, editable ${s.editable}, Save ${s.saveBtn} (view only expected)`);
  });
  for (const role of ['clientAdmin', 'workshop', 'plantOwner'] as const) {
    await step(`MSR-D-${role}`, async () => {
      const s = await tabState(browser, role, PN);
      chk(`MSR-D-${role}`, !s.hasTab, `${role}: project ${s.found ? 'opened' : 'not listed'}; Milestones tab ${s.hasTab ? 'SHOWN' : 'hidden'}${s.hasTab ? `, editable ${s.editable}` : ''}`);
    });
  }
  chk('MSR-D-other', 'BLOCKED', 'pd / external / affiliate: no credentials in env');
  verdict('MSR-D');
});

// =====================================================================================================================  E
test('MSR E new project lifecycle', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const errs = watchErrors(page);
  const list = async () => { const b = (await api.get('/api/projects', { pageSize: 500 })).body; return (b?.items ?? b ?? []) as any[]; };
  let np = (await list()).find(p => String(p.name).toUpperCase() === NEW_NAME.toUpperCase());
  const p43 = (await api.get(`/api/projects/${P}`)).body; const clientId = p43.clientId;
  const SITE = `${QA} SITE MS ${STAMP}`;

  // ---------------- E00 create (once)
  if (!np) {
    await step('MSR-E00', async () => {
      const pers = (await api.get(`/api/projects/${P}/personnel`)).body;
      const pe = pers?.projectEngineers?.[0]?.fullName as string | undefined;
      const c = await api.write('POST', `/api/clients/${clientId}/sites`, { siteName: SITE, deliveryAddress: 'QA street 11\nAarhus', country: 'Denmark', postalCode: '8000', nearestPortOrAirport: 'Port of Aarhus / AAR', timeZone: 'Europe/Copenhagen', dapNamedDestination: 'DAP QA MS gate', deliveryInstructions: `${QA} milestone lifecycle`, isActive: true }, 'milestone lifecycle: own delivery site');
      chk('MSR-E00a', c.ok, `own site "${SITE}" (${c.status})`);
      await page.click('text=Projects'); await page.waitForTimeout(2500);
      await page.locator('button:has-text("Create Project")').first().click(); await page.waitForTimeout(2500);
      const stages = (await page.locator('select').nth(1).locator('option').allTextContents()).map(s => s.trim());
      chk('MSR-E01', !stages.includes('In Execution') && /In Execution is set later, after the Project Milestones review/.test(flat(await page.locator('main').innerText())), `Create Project: stage list ${stages.join('/')} (no In Execution) + hint`);
      const number = await page.locator('input:visible').nth(1).inputValue();
      await page.locator('input[placeholder*="Upgrade Line" i]').first().fill(NEW_NAME);
      await page.locator('select').nth(0).selectOption({ label: 'ROGGER CLIFF' }); await page.waitForTimeout(1500);
      await page.locator('select').nth(1).selectOption({ label: 'Draft' });
      const ds = page.locator('select').filter({ has: page.locator('option', { hasText: SITE }) }).first();
      await page.locator('select option', { hasText: SITE }).first().waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
      if (await ds.count()) { await ds.selectOption({ label: (await page.locator('select option', { hasText: SITE }).first().textContent())!.trim() }); await page.waitForTimeout(800);
        const cb = page.getByText('I confirm this is the actual project delivery location').locator('..').locator('input[type=checkbox]').first(); if (await cb.isEnabled().catch(() => false)) await cb.check(); }
      const peSel = page.locator('select').filter({ has: page.locator('option', { hasText: 'Select Project Engineer...' }) }).first();
      const peOpt = (await peSel.locator('option').allTextContents()).map(s => s.trim()).find(o => pe && o.toUpperCase().startsWith(pe.toUpperCase()));
      await peSel.selectOption({ label: peOpt ?? (await peSel.locator('option').nth(1).textContent())!.trim() });
      await shot(page, 'msr_create_step1', true);
      await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(1800);
      await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(1800);
      await page.getByRole('button', { name: 'Save Project' }).click(); await page.waitForTimeout(5000);
      for (let i = 0; i < 10 && !np; i++) { np = (await list()).find(p => String(p.name).toUpperCase() === NEW_NAME.toUpperCase()); if (!np) await page.waitForTimeout(2000); }
      chk('MSR-E00', !!np, `new project created: ${np?.projectId} ${np?.projectNumber} "${np?.name}" stage ${np?.stage} (wizard number ${number}, PE ${peOpt})`);
    });
  } else chk('MSR-E00', 'OBSERVE', `project already exists (${np.projectId} ${np.projectNumber} ${np.stage}) — not created again`);
  if (!np) { verdict('MSR-E'); await sa.close(); return; }
  const id = np.projectId as number; const pn = np.projectNumber as string;
  const proj = async () => (await api.get(`/api/projects/${id}`)).body;
  const ms = async () => (await api.get(MS(id))).body;
  const stage = (s: string, why: string) => api.write('PATCH', `/api/projects/${id}/stage`, { stage: s }, `milestone lifecycle: ${why}`);
  const pre = await proj();

  if (pre?.stage !== 'In Execution') {
    // ---------------- E10 empty defaults (only meaningful before any save)
    await step('MSR-E10', async () => {
      const m = await ms();
      if (!m?.exists) {
        chk('MSR-E10', m?.fatAllowanceWeeks === 3 && !m?.clientDapDate, `Q4: new project defaults — FAT allowance ${m?.fatAllowanceWeeks} wk (3), DAP empty`);
        chk('MSR-E11', (m?.missingForExecution ?? []).some((x: string) => /Client DAP/i.test(x)), `missing-for-execution lists Client DAP Date (${JSON.stringify(m?.missingForExecution)})`);
      } else chk('MSR-E10', 'OBSERVE', `milestones already saved earlier (DAP ${iso(m.clientDapDate)}), default check skipped`);
      await reopen(page, pn); await page.waitForTimeout(2000);
      const modal = page.locator('div.fixed.inset-0').filter({ hasText: /Milestone/ });
      chk('MSR-E12', (await modal.count()) === 0, `Q10: Draft project opens with no mandatory milestone review`);
      await openTab(page, 'Milestones');
      const t = flat(await page.locator('main').innerText());
      chk('MSR-E13', /Not confirmed/i.test(t) && (!m?.exists ? await page.getByRole('button', { name: 'Confirm milestones' }).isDisabled().catch(() => true) : true), `empty Milestones tab: Not confirmed; Confirm disabled without DAP`);
      await shot(page, 'msr_new_project_empty');
    });
    // ---------------- E20 Draft: override with no reason accepted; history "created"
    await step('MSR-E20', async () => {
      const r = await api.write('PUT', MS(id), base({ clientDapDate: '2027-10-29', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 8, overrides: [{ key: 'fatStart', date: '2027-08-26', resetToSystem: false }], reason: null }), 'Draft: milestones + override without reason');
      const m = await ms(); const c = calc(m);
      chk('MSR-E20', r.status === 200 && /user/i.test(c.fatStart?.source), `Draft: override saved WITHOUT a reason (reason only required In Execution) → ${r.status} ${c.fatStart?.source} ${iso(c.fatStart?.date)}`);
      const h = ((await api.get(`${MS(id)}/history`)).body ?? []) as any[];
      chk('MSR-E21', h.some(x => x.fieldKey === 'clientDapDate' && (x.oldValue === null || x.oldValue === '') && x.newValue === '2027-10-29'), `doc audit "Milestone created": first save recorded with empty previous value (${JSON.stringify(h.find(x => x.fieldKey === 'clientDapDate')).slice(0, 200)})`);
      await reopen(page, pn); await openTab(page, 'Milestones');
      await page.getByRole('button', { name: 'Save', exact: true }).click().catch(() => {}); await page.waitForTimeout(1500);
      const dlg = page.locator('div.fixed.inset-0').last(); const dt = flat(await dlg.innerText().catch(() => ''));
      chk('MSR-E22', !/Reason for the override \*/i.test(dt), `Draft: review dialog does not demand an override reason ("${dt.slice(0, 120)}")`);
      await dlg.getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await page.keyboard.press('Escape').catch(() => {});
    });
    const toList = async () => { await page.reload(); await page.waitForTimeout(3000); if (await page.getByRole('button', { name: /Continue to Verification/ }).isVisible().catch(() => false)) await loginAs(page, 'superAdmin');
      await page.locator('text=Projects').first().click(); await page.locator('input[placeholder="Search Projects..."]').fill(pn); await page.waitForTimeout(2000); };
    const openEdit = async () => { await toList(); await page.getByRole('button', { name: 'Edit Project' }).first().click(); await page.getByText('PROJECT SITE LOCATION').first().waitFor({ timeout: 30000 });
      if (!flat(await page.locator('main').innerText()).slice(0, 160).includes(pn)) throw new Error('wrong project in Edit');
      if (!(await page.getByRole('button', { name: 'Save Changes' }).isVisible().catch(() => false))) await page.locator('main button:has(svg.lucide-pencil), main button:has(svg.lucide-pen), main button:has(svg.lucide-square-pen)').first().click();
      await page.getByRole('button', { name: 'Save Changes' }).waitFor({ timeout: 10000 }); };
    const stageSel = () => page.locator('select').filter({ has: page.locator('option', { hasText: 'In Execution' }) }).first();
    const uiStage = async (to: string) => { await openEdit(); await stageSel().selectOption(to); await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(3000);
      let p = await proj(); for (let i = 0; i < 6 && p?.stage !== to; i++) { await page.waitForTimeout(1500); p = await proj(); } return p?.stage; };
    // ---------------- E30 stages Draft → Quotation → Won (Edit Project), then API bypass to In Execution
    await step('MSR-E30', async () => {
      const seq: string[] = [];
      for (const s of ['Quotation', 'Won']) { if ((await proj())?.stage === s) continue; seq.push(`${s}:${await uiStage(s)}`); }
      const modal = flat(await page.locator('div.fixed.inset-0').last().innerText().catch(() => ''));
      chk('MSR-E30', (await proj())?.stage === 'Won' && !/Milestone Review/.test(modal), `Q10: Draft → Quotation → Won saved without any milestone review (${seq.join(', ')})`);
      const patch = await api.write('PATCH', `/api/projects/${id}/stage`, { stage: 'In Execution' }, 'NEG: stage endpoint used by the web bundle');
      chk('MSR-E31a', 'OBSERVE', `PATCH /api/projects/${id}/stage (in the web bundle) → ${patch.status} — endpoint not served; the Edit Project PUT carries the stage`);
      const g = await proj();
      const body = { projectNumber: g.projectNumber, name: g.name, clientId: g.clientId, projectType: g.projectType ?? '', stage: 'In Execution', description: g.description, clientReference: g.clientReference, internalNotes: g.internalNotes };
      const by = await api.write('PUT', `/api/projects/${id}`, body, 'NEG: API bypass — PUT project stage In Execution with milestones NOT confirmed');
      const p = await proj();
      chk('MSR-E31', p?.stage === 'Won', `NEG: API PUT project with stage In Execution while milestones are NOT confirmed → ${by.status} ${by.text.slice(0, 200)}; stage now ${p?.stage}`);
      const cf = await api.write('PUT', MS(id), base({ clientDapDate: null, workshopToSiteWeeks: 6, fabricationWeeks: 8, confirm: true, reason: 'x' }), 'NEG: confirm with no Client DAP');
      chk('MSR-E32', cf.status >= 400 && !(await ms())?.isConfirmed, `NEG: confirm without Client DAP refused (${cf.status} ${cf.text.slice(0, 120)})`);
    });
    // ---------------- E40 UI: Won → In Execution opens the mandatory review
    await step('MSR-E40', async () => {
      await openEdit();
      const site = (await proj())?.siteLocation;
      chk('MSR-E40a', !!site, `site location on the new project: ${JSON.stringify(site)?.slice(0, 120)}`);
      await stageSel().selectOption('In Execution'); await page.waitForTimeout(500);
      chk('MSR-E40', /Saving opens the mandatory Project Milestones review/.test(flat(await page.locator('main').innerText())), `hint "Saving opens the mandatory Project Milestones review."`);
      await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(3000);
      const dlg = page.locator('div.fixed.inset-0').filter({ hasText: 'Milestone Review — moving to In Execution' }).last();
      const shown = await dlg.isVisible().catch(() => false); const dt = shown ? flat(await dlg.innerText()) : flat(await page.locator('div.fixed.inset-0').last().innerText().catch(() => ''));
      await shot(page, 'msr_new_review_dialog');
      chk('MSR-E41', shown && /Complete the Client DAP Date and Workshop Ship-Out, review the calculated dates, then confirm the schedule/.test(dt), `doc Execution-Stage Review steps 1–6: dialog "${dt.slice(0, 200)}"`);
      if (!shown) return;
      chk('MSR-E42', ['Client DAP Date', 'Workshop Ship-Out Date', 'FAT Start Date', 'Material Required at Workshop', 'Site-required Date'].every(x => dt.toUpperCase().includes(x.toUpperCase())) && /SYSTEM CALCULATED|USER OVERRIDE|OVERRIDE/i.test(dt), `review shows every milestone with its source`);
      await dlg.getByRole('button', { name: /Cancel/ }).first().click().catch(async () => { await dlg.locator('button').first().click(); }); await page.waitForTimeout(2000);
      chk('MSR-E43', (await proj())?.stage === 'Won', `cancel the review → project stays Won (${(await proj())?.stage})`);
      await openEdit();
      await stageSel().selectOption('In Execution'); await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(3000);
      const err = /Confirm the Project Site Location before moving the project to In Execution/.test(flat(await page.locator('main').innerText()));
      const badge = /Confirmed by/.test(flat(await page.locator('main').innerText()));
      chk('MSR-E43c', !(err && badge), `BC-PG-011: after a cancelled review, Edit Project shows badge "Confirmed by …" (${badge}) but saving In Execution is refused with "Confirm the Project Site Location before moving the project to In Execution." (${err})`);
      if (err) {
        await shot(page, 'msr_site_confirm_lost');
        const cbx = page.getByRole('checkbox', { name: /I confirm this is the actual project delivery location/ }).or(page.locator('label', { hasText: 'I confirm this is the actual project delivery location' }).locator('input[type=checkbox]')).first();
        await cbx.scrollIntoViewIfNeeded().catch(() => {}); await cbx.check({ force: true }).catch(() => {});
        await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(3000);
      }
      const d2 = page.locator('div.fixed.inset-0').filter({ hasText: 'Milestone Review — moving to In Execution' }).last();
      await d2.waitFor({ timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1500);
      await shot(page, 'msr_new_review_dialog2');
      chk('MSR-E43b', 'OBSERVE', `second review: visible=${await d2.isVisible().catch(() => false)}, date inputs ${await d2.locator('input[type=date]').count()}, text "${flat(await page.locator('div.fixed.inset-0').last().innerText().catch(() => '')).slice(0, 300)}"`);
      const dap = d2.locator('input[type=date]').first(); const cbtn = d2.getByRole('button', { name: 'Confirm milestones' });
      await dap.fill(''); await page.waitForTimeout(600);
      chk('MSR-E44', await cbtn.isDisabled().catch(() => false), `NEG: Confirm disabled with empty Client DAP in the review`);
      await dap.fill('2027-10-29'); await page.waitForTimeout(800);
      page.once('dialog', x => x.accept().catch(() => {}));
      await cbtn.click(); await page.waitForTimeout(3000);
      const c2 = page.locator('div.fixed.inset-0').last();
      if (await c2.isVisible().catch(() => false)) { const t2 = flat(await c2.innerText()); await shot(page, 'msr_new_confirm_dialog'); chk('MSR-E45', /Confirm Project Milestones/.test(t2), `confirmation summary "Confirm Project Milestones": "${t2.slice(0, 200)}"`);
        const rs = c2.locator('textarea'); if (await rs.count()) await rs.fill(`${QA} MSR confirm ${STAMP}`);
        const ok = c2.getByRole('button', { name: /Confirm|Save/ }).last(); if (await ok.isEnabled().catch(() => false)) { await ok.click(); await page.waitForTimeout(3500); } }
      let p = await proj(); for (let i = 0; i < 8 && p?.stage !== 'In Execution'; i++) { await page.waitForTimeout(1500); p = await proj(); }
      const m = await ms();
      chk('MSR-E46', p?.stage === 'In Execution' && m?.isConfirmed && !!m?.confirmedByName && !!m?.confirmedAt, `doc: "must not enter In Execution until milestones completed and confirmed" → now ${p?.stage}, confirmed by ${m?.confirmedByName} at ${m?.confirmedAt}`);
    });
  } else chk('MSR-E10', 'OBSERVE', `new project already In Execution — E10–E46 ran on an earlier run`);

  // ---------------- E50 In Execution rules on the new project
  await step('MSR-E50', async () => {
    const m0 = await ms(); if ((await proj())?.stage !== 'In Execution') { chk('MSR-E50', 'BLOCKED', 'not In Execution'); return; }
    const body = (o: any) => base({ clientDapDate: iso(m0.clientDapDate), workshopToSiteWeeks: m0.workshopToSiteWeeks, fatAllowanceWeeks: m0.fatAllowanceWeeks, fabricationWeeks: m0.fabricationWeeks, ...o });
    const nr = await api.write('PUT', MS(id), body({ overrides: [{ key: 'workshopShipOut', date: addDays(iso(m0.clientDapDate), -56), resetToSystem: false }], reason: null }), 'NEG In Execution: override without reason');
    chk('MSR-E50', nr.status >= 400, `In Execution: override without reason refused (${nr.status} ${nr.text.slice(0, 120)})`);
    const wr = await api.write('PUT', MS(id), body({ overrides: [{ key: 'workshopShipOut', date: addDays(iso(m0.clientDapDate), -56), resetToSystem: false }], reason: `${QA} MSR Q9 holiday +2 wk ${STAMP}` }), 'Q9: holiday adds 2 weeks to Ship-Out');
    const m1 = await ms();
    chk('MSR-E51', wr.status === 200 && /user/i.test(calc(m1).workshopShipOut?.source), `Q3/Q9: Ship-Out overridden with a reason (Chinese New Year +2 wk) → ${wr.status}, source ${calc(m1).workshopShipOut?.source}`);
    chk('MSR-E52', m1?.isConfirmed === true ? 'OBSERVE' : true, `after a change in execution, confirmation state = ${m1?.isConfirmed} (does a change need re-confirmation? not stated in doc)`);
    const clr = await api.write('PUT', MS(id), body({ clientDapDate: null, reason: 'x' }), 'NEG In Execution: clear DAP');
    chk('MSR-E53', clr.status >= 400, `NEG: In Execution milestones cannot be cleared (${clr.status})`);
    const back = await api.write('PUT', MS(id), body({ overrides: [{ key: 'workshopShipOut', date: null, resetToSystem: true }], reason: `${QA} MSR reset ${STAMP}` }), 'reset Ship-Out to System');
    chk('MSR-E54', back.status === 200 && calc(await ms()).workshopShipOut?.source === 'System', `Reset to System Calculation in execution (${back.status})`);
    const h = ((await api.get(`${MS(id)}/history`)).body ?? []) as any[];
    chk('MSR-E55', h.some(x => /Q9 holiday/.test(String(x.reason))) && h.some(x => /confirm/i.test(JSON.stringify(x))), `history: override reason kept; confirmation recorded? (${h.length} rows; confirm entry ${h.some(x => /confirm/i.test(JSON.stringify(x)))})`);
    const bell = (await api.get('/api/notifications', { page: 1, pageSize: 50 })).body;
    chk('MSR-E56', 'OBSERVE', `doc "notify Project Engineer and Project Director where a milestone change makes an item overdue/high priority": new project has no equipment, alerts dropped by Q21/Q22 — bell milestone hits: ${/milestone/i.test(JSON.stringify(bell ?? ''))}`);
  });
  chk('MSR-E99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await sa.close();
  verdict('MSR-E');
});

// =====================================================================================================================  F
// Every control on the Milestones tab, clicked on the own project 2612-01 (In Execution, confirmed). Saves are reverted at the end.
test('MSR F every control (2612-01)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const errs = watchErrors(page);
  const b = (await api.get('/api/projects', { pageSize: 500 })).body; const np = ((b?.items ?? b ?? []) as any[]).find(p => String(p.name).toUpperCase() === NEW_NAME.toUpperCase());
  if (!np) { chk('MSR-F00', 'BLOCKED', 'run block E first (new project missing)'); verdict('MSR-F'); await sa.close(); return; }
  const id = np.projectId as number, pn = np.projectNumber as string;
  const orig = (await api.get(MS(id))).body;
  chk('MSR-F00', !!orig?.exists, `${pn}: stage ${np.stage}, confirmed ${orig?.isConfirmed}, DAP ${iso(orig?.clientDapDate)} ${orig?.workshopToSiteWeeks}/${orig?.fatAllowanceWeeks}/${orig?.fabricationWeeks}`);
  const inp = () => ({ dap: page.locator('main input[type=date]').first(), w2s: page.locator('main input[type=number]').nth(0), fat: page.locator('main input[type=number]').nth(1), fab: page.locator('main input[type=number]').nth(2),
    fatNa: page.locator('main label', { hasText: /FAT Not Applicable/i }).locator('input[type=checkbox]').first(), fabNa: page.locator('main label', { hasText: /Fabrication Not Applicable/i }).locator('input[type=checkbox]').first() });
  const save = () => page.getByRole('button', { name: 'Save', exact: true });
  /** exact row by its first cell, so "Material Required at Workshop" does not match the "Fabrication Start / Material Required at Workshop" row */
  const exact = (row: string | RegExp) => typeof row === 'string' ? page.locator('main tbody tr').filter({ has: page.locator('td:first-child, th:first-child').filter({ hasText: new RegExp(`^\\s*${row.replace(/[/-]/g, '.')}\\s*$`, 'i') }) }).first() : msRow(page, row);
  const cell = async (row: string | RegExp, n: number) => flat(await exact(row).locator('td').nth(n).innerText({ timeout: 3000 }).catch(() => ''));
  const fresh = async () => { await reopen(page, pn); await openTab(page, 'Milestones'); await page.waitForTimeout(1500); };
  try {
    await fresh();
    await step('MSR-F01', async () => {
      const t = flat(await page.locator('main').innerText());
      const when = orig?.confirmedAt ? new Date(orig.confirmedAt) : null;
      chk('MSR-F01', orig?.isConfirmed ? new RegExp(`Confirmed by ${orig.confirmedByName}`, 'i').test(t) : /Not confirmed/.test(t), `badge: "${t.match(/(Confirmed by [^)]{0,60}?\d{2}:\d{2}|Not confirmed)/)?.[0]}" (API ${orig?.confirmedByName} ${orig?.confirmedAt})`);
      chk('MSR-F02', !orig?.isConfirmed || (await page.getByRole('button', { name: 'Confirm milestones' }).count()) === 0, `after confirmation the "Confirm milestones" button is gone (count ${await page.getByRole('button', { name: 'Confirm milestones' }).count()})`);
      chk('MSR-F03', await save().isDisabled(), `Save disabled while nothing has changed`);
      await inp().w2s.fill(String((orig.workshopToSiteWeeks ?? 6) + 1)); await page.waitForTimeout(800);
      chk('MSR-F04', await save().isEnabled(), `Save enabled after an input change`);
      await inp().w2s.fill(String(orig.workshopToSiteWeeks ?? 6)); await page.waitForTimeout(800);
      chk('MSR-F05', await save().isDisabled() ? true : 'OBSERVE', `typing the original value back → Save ${await save().isDisabled() ? 'disabled again' : 'still enabled (no real change)'}`);
    });
    await step('MSR-F10', async () => {
      await fresh(); const i = inp();
      const fat0 = await cell('FAT Start Date', 1);
      await i.fabNa.check(); await page.waitForTimeout(1000);
      const fabRow = flat(await msRow(page, /^Fabrication Start/).innerText().catch(() => ''));
      chk('MSR-F10', await i.fab.isDisabled() && /Not Applicable|N\/A/i.test(fabRow), `FABRICATION NOT APPLICABLE ticked → Fabrication input disabled ${await i.fab.isDisabled()}, row "${fabRow.slice(0, 120)}"`);
      chk('MSR-F11', (await cell('Material Required at Workshop', 1)) === fat0, `Material Required at Workshop = FAT start (${await cell('Material Required at Workshop', 1)} vs ${fat0})`);
      chk('MSR-F12', (await msRow(page, /^Fabrication Start/).getByRole('button', { name: 'Override' }).count()) === 0, `no pencil on a Not Applicable row`);
      await i.fabNa.uncheck(); await page.waitForTimeout(1000);
      chk('MSR-F13', await i.fab.isEnabled() && /\d{2} [A-Z]{3} \d{2}/i.test(await cell(/^Fabrication Start/, 1)), `un-tick → input enabled, date back (${await cell(/^Fabrication Start/, 1)})`);
      await i.fatNa.check(); await page.waitForTimeout(1000);
      chk('MSR-F14', await i.fat.isDisabled() && /Not Applicable|N\/A/i.test(flat(await msRow(page, 'FAT Start Date').innerText())), `FAT NOT APPLICABLE ticked → FAT input disabled, row N/A (the FAT user override is dropped)`);
      await i.fatNa.check(); await i.fabNa.check(); await page.waitForTimeout(1000);
      chk('MSR-F15', (await cell('Material Required at Workshop', 1)) === (await cell('Workshop Ship-Out Date', 1)), `both ticked → Material Required = Ship-Out (${await cell('Material Required at Workshop', 1)})`);
      await shot(page, 'msr_f_both_na');
    });
    await step('MSR-F20', async () => {
      await fresh();
      for (const [row, label] of [['Workshop Ship-Out Date', 'ship'], [/^Fabrication Start/, 'fab']] as [string | RegExp, string][]) {
        const before = await cell(row, 1);
        await msRow(page, row).getByRole('button', { name: 'Override' }).click(); await page.waitForTimeout(500);
        const d = msRow(page, row).locator('input[type=date]');
        chk(`MSR-F20-${label}`, await d.isVisible() && await msRow(page, row).getByRole('button', { name: 'Apply' }).isVisible() && await msRow(page, row).getByRole('button', { name: 'Cancel' }).isVisible(), `pencil on ${label} opens a date with Apply / Cancel`);
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        chk(`MSR-F21-${label}`, 'OBSERVE', `Escape while editing ${label}: editor ${await d.isVisible().catch(() => false) ? 'stays open' : 'closes'}`);
        if (await d.isVisible().catch(() => false)) await msRow(page, row).getByRole('button', { name: 'Cancel' }).click();
        chk(`MSR-F22-${label}`, (await cell(row, 1)) === before, `Cancel keeps ${before}`);
      }
      const fb = msRow(page, /^Fabrication Start/);
      await fb.getByRole('button', { name: 'Override' }).click(); await fb.locator('input[type=date]').fill('2027-06-01'); await fb.getByRole('button', { name: 'Apply' }).click(); await page.waitForTimeout(800);
      chk('MSR-F23', /USER OVERRIDE/i.test(await cell(/^Fabrication Start/, 2)) && /01 JUN 27/i.test(await cell(/^Fabrication Start/, 1)), `Fabrication override applied: "${await cell(/^Fabrication Start/, 1)}" / "${await cell(/^Fabrication Start/, 2)}"`);
      chk('MSR-F24', /01 JUN 27/i.test(await cell('Material Required at Workshop', 1)), `Material Required follows the Fabrication override (${await cell('Material Required at Workshop', 1)})`);
      const rs = fb.getByRole('button', { name: /Reset/ });
      const aria = await rs.getAttribute('aria-label').catch(() => null), title = await rs.getAttribute('title').catch(() => null);
      chk('MSR-F25', (await rs.count()) === 1 && !!(aria || title), `reset icon appears on the overridden row with a name (aria-label "${aria}", title "${title}")`);
      const pen = fb.getByRole('button', { name: 'Override' });
      chk('MSR-F26', (await pen.count()) === 1, `pencil still offered on an overridden row (change the override)`);
      await rs.click(); await page.waitForTimeout(800);
      chk('MSR-F27', /SYSTEM CALCULATED/i.test(await cell(/^Fabrication Start/, 2)), `reset icon → back to SYSTEM CALCULATED (${await cell(/^Fabrication Start/, 1)})`);
      const fr = msRow(page, 'FAT Start Date');
      if (await fr.getByRole('button', { name: /Reset/ }).count()) {
        await fr.getByRole('button', { name: /Reset/ }).click(); await page.waitForTimeout(800);
        chk('MSR-F28', /SYSTEM CALCULATED/i.test(await cell('FAT Start Date', 2)) && !/SYSTEM:/i.test(await cell('FAT Start Date', 2)), `reset on the existing FAT user override → ${await cell('FAT Start Date', 1)} SYSTEM CALCULATED`);
      } else chk('MSR-F28', 'OBSERVE', 'FAT row has no user override on this run');
    });
    await step('MSR-F30', async () => {
      // unsaved change + leaving the tab
      await fresh(); await inp().fat.fill('4'); await page.waitForTimeout(600);
      let asked = false; page.once('dialog', d => { asked = true; d.dismiss().catch(() => {}); });
      await page.locator('main button').filter({ hasText: /^PO Packages$/ }).first().click(); await page.waitForTimeout(1500);
      const left = !(await page.getByText('Project Milestones').first().isVisible().catch(() => false));
      await openTab(page, 'Milestones');
      chk('MSR-F30', 'OBSERVE', `unsaved change then another tab: warning ${asked}; left the tab ${left}; back on Milestones FAT shows "${await inp().fat.inputValue()}" (unsaved edit ${await inp().fat.inputValue() === '4' ? 'kept' : 'lost silently'})`);
      // back arrow
      await page.locator('main a, main button').filter({ has: page.locator('svg.lucide-arrow-left') }).first().click().catch(() => {}); await page.waitForTimeout(2000);
      chk('MSR-F31', /Create Project/i.test(flat(await page.locator('main').innerText()).slice(0, 300)), `back arrow leaves the project (${flat(await page.locator('main').innerText()).slice(0, 60)})`);
    });
    await step('MSR-F40', async () => {
      await fresh();
      await page.getByRole('button', { name: 'History' }).click(); await page.waitForTimeout(1500);
      const dl = page.locator('div.fixed.inset-0').last(); const ht = flat(await dl.innerText().catch(() => ''));
      const h = ((await api.get(`${MS(id)}/history`)).body ?? []) as any[];
      const ths = (await dl.locator('th').allInnerTexts()).map(s => s.trim()).filter(Boolean);
      chk('MSR-F40', ['WHEN', 'USER', 'MILESTONE', 'PREVIOUS', 'NEW', 'REASON'].every(c => ths.map(x => x.toUpperCase()).includes(c)), `History columns: ${ths.join(' | ')}`);
      const rows = await dl.locator('tbody tr').count();
      chk('MSR-F41', rows === h.length, `History rows ${rows} = API entries ${h.length}`);
      const ctl = { inputs: await dl.locator('input, select').count(), buttons: (await dl.locator('button').allInnerTexts()).map(flat).filter(Boolean) };
      chk('MSR-F42', 'OBSERVE', `History dialog controls: ${ctl.inputs} filter/search inputs, buttons [${ctl.buttons.join(', ')}] (no filter in the doc)`);
      await shot(page, 'msr_f_history');
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      const escClosed = !(await page.getByText('Milestone History').first().isVisible().catch(() => false));
      if (!escClosed) await dl.locator('button').first().click().catch(() => {});
      await page.waitForTimeout(500);
      chk('MSR-F43', escClosed || !(await page.getByText('Milestone History').first().isVisible().catch(() => false)), `History closes (Escape ${escClosed ? 'works' : 'does not; X button used'})`);
    });
    await step('MSR-F50', async () => {
      // real Save through the review dialog, then back
      await fresh(); await inp().w2s.fill(String((orig.workshopToSiteWeeks ?? 6) + 1)); await page.waitForTimeout(800);
      await save().click(); const rv = page.locator('div.fixed.inset-0').filter({ hasText: 'Review Milestone Changes' }).last(); await rv.waitFor({ timeout: 10000 });
      const rt = flat(await rv.innerText()); await shot(page, 'msr_f_review');
      chk('MSR-F50', /PREVIOUS/.test(rt) && /RECALCULATED \/ NEW/.test(rt) && /Equipment affected: \d+/.test(rt), `review dialog: previous → new + equipment affected ("${rt.match(/Equipment affected[^)]*\)/)?.[0]}")`);
      await rv.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(600);
      chk('MSR-F51', (await api.get(MS(id))).body?.workshopToSiteWeeks === orig.workshopToSiteWeeks, `review Cancel saves nothing`);
      await save().click(); await rv.waitFor({ timeout: 10000 });
      const ta = rv.locator('textarea'); if (await ta.count()) await ta.fill(`${QA} MSR F save ${STAMP}`);
      await rv.getByRole('button', { name: 'Save changes' }).click(); await page.waitForTimeout(2500);
      const m = (await api.get(MS(id))).body;
      chk('MSR-F52', m?.workshopToSiteWeeks === (orig.workshopToSiteWeeks ?? 6) + 1, `Save changes stored W2S ${m?.workshopToSiteWeeks}; toast "${flat(await page.locator('[data-sonner-toast], [role=status]').allInnerTexts().then(a => a.join(' | ')).catch(() => ''))}"`);
      chk('MSR-F53', await save().isDisabled(), `Save disabled again after saving`);
    });
  } finally {
    await restore(api, orig, id);
    chk('MSR-F99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
    await sa.close();
  }
  verdict('MSR-F');
});
