// Purchase Guidance — requirement gaps left by the 09 Dec suites (client doc "New – Purchase Guidance & Delivery Planning" + 18/30 Nov answers).
//  A  priority bands + boundaries (Q19: Overdue / Buy Now ≤ 1 wk / Buy Next 2nd wk / Later), long lead ≥ 8 wk, Latest PO formula (S7, Q17 no allowance)
//  B  same bands in the UI: priority dot colour, legend count, legend filter, "What should I purchase next?" order + reason text (S8)
//  C  progress maths (Q20 / 30 Nov): Client Supplied / Not Required / Cancelled leave the total, Not Assessed + Missing counted once
//  D  milestones: impact review before save (S3), validation warnings, override reason in execution, override kept on recalculation, audit
//  E  Skid/Module Fabrication Location override (S6): preview, reason, manual equipment route kept, history, global rule untouched, Areas-tab UI
//  F  Q1: a Purchased item removed by a later P&ID revision → Unallocated Purchased Items, PO history kept (own throw-away System "QA PG3 Q1 …")
//  P  performance: API response times (sequential + 5 parallel) and screen load times
// Data: own rows QPG2-ABV006 / 007 only (+ the F System). Milestones of 2609-01, lead-time override, equipment routes and skid values are restored in finally.
// Run: SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-requirements-gaps.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
import { test, Page } from '@playwright/test';
import * as path from 'path';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { loginAs } from '../support/loginFlow';
import { OUT, flat, rec } from '../support/scratch';
import { chk, verdict, step, stepPage, P, QA, STAMP, TAGS, ensureFixture, readRow, purchasePatch, chg, openProject, openTab, openPgView, colFilter, rowOf, heads,
  dialog, guideItem, pkgUrl, apiLink, apiArchive, apiUploadDoc, waitRow, loadAllRows } from './setup';

const MS = `/api/projects/${P}/milestones`;
const PG = `/api/projects/${P}/purchase-guidance`;
const shot = (p: Page, n: string) => p.screenshot({ path: path.join(OUT, `gap_${n}.png`), fullPage: false }).catch(() => {});
const d10 = (s: any) => String(s ?? '').slice(0, 10);
const addDays = (ymd: string, n: number) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
const norm = (s: any) => String(s ?? '').replace(/[\s_-]/g, '').toLowerCase();
const refused = (r: any) => !r.ok && r.status >= 400 && r.status < 500;
const msg = (r: any) => flat(r?.body?.message ?? r?.body?.title ?? JSON.stringify(r?.body?.errors ?? '') ?? r?.text ?? '').slice(0, 160);
const leg = (no: number, f: string, t: string, m: string, w: number | null) => ({ legNo: no, fromType: f, fromName: null, toType: t, toName: null, transportMode: m, durationWeeks: w });
/** Doc band for a number of days to the latest PO date (Q19 + 30 Nov: Overdue = passed, Buy Now = within one week, Buy Next = second week). */
const band = (days: number) => days < 0 ? 'overdue' : days <= 7 ? 'buynow' : days <= 14 ? 'buynext' : 'later';

/** openProject sometimes leaves the Projects list on screen on the first try (10 Dec 2026): retry once from the home page. */
async function openP(page: Page) {
  await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(2500);
  // the browser session can expire during this long test (seen 10 Dec 2026: login page mid-run): sign in again
  if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) { await loginAs(page, 'superAdmin'); await page.waitForTimeout(2500); }
  for (let i = 0; i < 3; i++) {
    if (i === 0) await openProject(page).catch(() => {});
    else {   // same path as the Areas navigation, which works when the shared search helper does not
      await page.locator('aside, nav').first().getByText('Projects', { exact: true }).first().click().catch(() => {}); await page.waitForTimeout(2500);
      await page.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await page.waitForTimeout(2500);
      await page.getByText(ENV.testProject.number, { exact: true }).first().click().catch(() => {}); await page.waitForTimeout(3000);
      await page.locator('text=PROJECT OVERALL').first().click().catch(() => {}); await page.waitForTimeout(2500);
    }
    if (await page.locator('main button').filter({ hasText: /^Overall Equipment$/ }).first().isVisible({ timeout: 8000 }).catch(() => false)) return;
    await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(2500);
  }
}
function msBody(m: any, o: any = {}) {
  return { clientDapDate: d10(m.clientDapDate) || null, workshopToSiteWeeks: m.workshopToSiteWeeks, fatAllowanceWeeks: m.fatAllowanceWeeks, fabricationWeeks: m.fabricationWeeks,
    fatNotApplicable: m.fatNotApplicable, fabricationNotApplicable: m.fabricationNotApplicable,
    overrides: (m.calculated ?? []).filter((c: any) => c.source === 'User').map((c: any) => ({ key: c.key, date: d10(c.date), resetToSystem: false })),
    reason: `${QA} ${STAMP} requirement gaps`, confirm: false, ...o };
}

test.describe.configure({ mode: 'serial' });

test('PG requirement gaps A-E: priority bands, UI, progress, milestones, skid override', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(2_400_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const fx = await ensureFixture(api);
  const X = fx.ids[5], Y = fx.ids[6], TX = TAGS[5], TY = TAGS[6];
  const m0 = (await api.get(MS)).body;
  const rteUrl = (id: number) => `/api/projects/${P}/equipment/purchase/${id}/route`;
  const routeBefore: Record<number, any[]> = {};
  for (const id of [X, Y]) routeBefore[id] = (await api.get(rteUrl(id))).body?.legs ?? [];
  const x0 = await guideItem(api, X); const masterX = x0?.masterEquipmentId;
  const leadBefore = { src: x0?.leadTimeSource, weeks: x0?.leadTimeWeeks };
  const statusBefore: Record<number, string> = { [X]: (await readRow(api, X))?.purchaseStatus, [Y]: (await readRow(api, Y))?.purchaseStatus };
  const skidBefore: Record<number, any> = {};
  let skidOverride: any = null;
  const item = async (id = X) => guideItem(api, id);
  const setStatus = async (id: number, v: string, reason: string | null = null) => {
    const cur = await readRow(api, id); const ch = [chg(id, 'purchaseStatus', v, cur?.purchaseStatus ?? '', `${QA} ${STAMP} STATUS ${v}`.toUpperCase())];
    if (reason !== null) ch.push(chg(id, 'purchaseStatusReason', reason, cur?.purchaseStatusReason ?? ''));
    return purchasePatch(api, ch, `gaps: status ${v}`);
  };
  const SK = `QG3${STAMP.slice(-3)}`;
  const sb = (o: any) => ({ pidId: fx.pidId, skidModule: SK, fabricationLocation: 'Workshop', routeTemplateId: null, reason: null, resetManualShipToIds: [], ...o });
  const putMs = (o: any) => api.write('PUT', MS, msBody(m0, o), 'gaps: milestones', 120000);
  const setLead = (w: any, reason: string | null = `${QA} ${STAMP} LEAD ${w}`) => api.write('PUT', `${PG}/lead-time/${masterX}`, { leadTimeWeeks: w, reason }, `gaps: lead time ${w}`);
  try {
    chk('GAP-00', !!x0 && !!masterX && m0?.exists, `fixture ${fx.sysNumber}; X=${TX} (master ${masterX}, ${x0?.priority}), Y=${TY}; 2609-01 ${m0?.stage}, DAP ${d10(m0?.clientDapDate)}, confirmed=${m0?.isConfirmed}`);

    // ============================================================ A. priority bands, long lead, formula
    await step('GAP-A01', async () => {
      const s = await setStatus(X, 'To Be Purchased');
      const r = await api.write('PUT', rteUrl(X), { legs: [leg(1, 'Supplier', 'ProjectSite', 'Sea', 2)] }, 'gaps: own manual route Direct to Site, 2 wk');
      const it = await item();
      chk('GAP-A01', (s.ok || /To Be Purchased/.test(statusBefore[X])) && r.ok && /Equipment/i.test(it?.route?.source) && !(it?.route?.missingDurations ?? []).length,
        `own row To Be Purchased (${s.status}); manual route Supplier → Project Site, Sea 2 wk (${r.status} ${msg(r)}); source=${it?.route?.source}, missing=${JSON.stringify(it?.route?.missingDurations)}`);
    });
    await step('GAP-A02', async () => {
      let r = await setLead(10, null);
      chk('GAP-A02', refused(r), `NEG: lead-time override without a reason refused (Q18 audited override): ${r.status} ${msg(r)}`);
      r = await setLead(10, '   ');
      chk('GAP-A03', refused(r), `NEG: whitespace-only reason refused: ${r.status} ${msg(r)}`);
      r = await setLead(-1);
      chk('GAP-A04', refused(r), `NEG: negative lead time refused: ${r.status} ${msg(r)}`);
      r = await setLead('abc');
      chk('GAP-A05', refused(r), `NEG: text lead time refused: ${r.status} ${msg(r)}`);
      r = await setLead(0); const z = await item();
      chk('GAP-A06', refused(r) ? true : 'OBSERVE', `EDGE: lead time 0 wk → ${r.status} ${msg(r)} (stored ${z?.leadTimeWeeks}; doc says durations must be positive)`);
      r = await setLead(9999); const big = await item();
      chk('GAP-A07', refused(r) ? true : 'OBSERVE', `EDGE: lead time 9999 wk → ${r.status} ${msg(r)} (stored ${big?.leadTimeWeeks}, latest PO ${d10(big?.latestPoDate)})`);
      r = await setLead(2.5); const dec = await item();
      chk('GAP-A08', 'OBSERVE', `EDGE: decimal lead time 2.5 wk → ${r.status}; stored ${dec?.leadTimeWeeks}`);
    });
    await step('GAP-A10', async () => {
      await setLead(7); const a = await item();
      await setLead(8); const b = await item();
      chk('GAP-A10', a?.leadTimeWeeks === 7 && a?.isLongLead === false, `boundary: lead time 7 wk → long lead = ${a?.isLongLead} (Q19: long lead is 8 wk or more)`);
      chk('GAP-A11', b?.leadTimeWeeks === 8 && b?.isLongLead === true, `boundary: lead time 8 wk → long lead = ${b?.isLongLead}`);
    });
    // formula: Direct to Site → Latest Dispatch = Client DAP − route; Latest PO = Latest Dispatch − lead time (Q17: no procurement allowance)
    const LEAD = 26, ROUTE = 2, SPAN = (LEAD + ROUTE) * 7;
    let today = '';
    await step('GAP-A12', async () => {
      await setLead(LEAD); const it = await item(); today = d10((await api.get(PG)).body?.today);
      const dap = d10(m0.clientDapDate);
      chk('GAP-A12', it?.requiredAt === 'Site' && d10(it?.requiredDate) === dap, `Direct to Site: required at ${it?.requiredAt} on ${d10(it?.requiredDate)} = Client DAP ${dap} (Q6 site-required = DAP)`);
      chk('GAP-A13', d10(it?.latestDispatchDate) === addDays(dap, -ROUTE * 7), `Latest Dispatch = DAP − ${ROUTE} wk route = ${addDays(dap, -ROUTE * 7)}; app ${d10(it?.latestDispatchDate)}`);
      chk('GAP-A14', d10(it?.latestPoDate) === addDays(dap, -SPAN), `Latest PO = Latest Dispatch − ${LEAD} wk lead time = ${addDays(dap, -SPAN)} (no procurement allowance, Q17); app ${d10(it?.latestPoDate)}`);
      chk('GAP-A15', it?.daysToLatestPo === diff(d10(it?.latestPoDate), today), `daysToLatestPo ${it?.daysToLatestPo} = latest PO − today (${today})`);
    });
    // bands at their edges: move Client DAP so latest PO lands exactly N days from today
    const bandsSeen: Record<number, string> = {};
    for (const n of [-30, -1, 0, 1, 7, 8, 14, 15, 60]) {
      await step(`GAP-A2${n}`, async () => {
        const r = await putMs({ clientDapDate: addDays(today, SPAN + n) });
        const it = await item(); bandsSeen[n] = norm(it?.priority);
        chk(`GAP-A-BAND${n >= 0 ? '+' : ''}${n}`, r.ok && it?.daysToLatestPo === n && norm(it?.priority) === band(n),
          `latest PO ${n} day(s) from today (${d10(it?.latestPoDate)}): priority ${it?.priority}, expected ${band(n)} (save ${r.status} ${r.ok ? '' : msg(r)})`);
      });
    }

    // ============================================================ B. the same in the UI
    const settle = async () => { for (let i = 0; i < 40 && /Loading the rest of the list/i.test(flat(await page.locator('main').innerText())); i++) await page.waitForTimeout(1500); };
    const dotOf = async (tag: string, seg: string) => {
      // the column filter only searches loaded rows (see GAP-B02x), so reach the row through its legend segment
      await settle(); await page.locator('main button, main [role=button]').filter({ hasText: new RegExp(`^\\s*${seg}`, 'i') }).first().click(); await page.waitForTimeout(1500); await settle(); await page.waitForTimeout(800);
      const td = page.locator('tbody tr', { hasText: tag }).first().locator('td').first();
      return td.evaluate((el: any) => {
        const dot = el.querySelector('[class*="rounded-full"]') ?? el.firstElementChild ?? el; const cs = getComputedStyle(dot);
        return { cls: String(dot.className?.baseVal ?? dot.className ?? ''), bg: cs.backgroundColor, border: cs.borderColor, title: dot.getAttribute('title') ?? el.getAttribute('title') ?? '', text: el.innerText.trim() };
      });
    };
    const colour = (d: any) => { const c = `${d.cls}`; const m = /(red|orange|amber|yellow|green|emerald|slate|gray|grey)/.exec(c)?.[1] ?? '';
      if (/transparent|rgba\(0, 0, 0, 0\)/.test(d.bg) && /border/.test(c)) return 'outlined'; return ({ amber: 'orange', emerald: 'green', slate: 'grey', gray: 'grey' } as any)[m] ?? m; };
    const want: Record<string, string> = { overdue: 'red', buynow: 'orange', buynext: 'yellow', later: 'grey' };
    await step('GAP-B01', async () => {
      await openP(page); await openPgView(page);
      for (const n of [-1, 3, 10, 30]) {
        await putMs({ clientDapDate: addDays(today, SPAN + n) });
        await openP(page); await openPgView(page);
        const b = band(n); const d = await dotOf(TX, ({ overdue: 'Overdue', buynow: 'Buy Now', buynext: 'Buy Next', later: 'Later' } as any)[b]);
        chk(`GAP-B0${[-1, 3, 10, 30].indexOf(n) + 1}`, colour(d) === want[b], `${b} (${n} d): PRIORITY dot colour ${colour(d) || '?'} (class "${d.cls.slice(0, 80)}", bg ${d.bg}); expected ${want[b]} (30 Nov comment 4)`);
        if (n === -1) await shot(page, 'b_overdue_dot');
      }
    });
    await step('GAP-B10', async () => {
      await putMs({ clientDapDate: addDays(today, SPAN - 1) });     // own row Overdue
      await openP(page); await openPgView(page);
      const s = (await api.get(PG)).body?.summary ?? {};
      const main = flat(await page.locator('main').innerText());
      const lg = main.match(/Overdue\s*(\d+)/i)?.[1];
      chk('GAP-B10', Number(lg) === s.overdue, `legend "Overdue ${lg}" = API summary.overdue ${s.overdue}`);
      await page.locator('main button, main [role=button]').filter({ hasText: /^\s*Overdue/i }).first().click(); await page.waitForTimeout(1500);
      const early = flat(await page.locator('main').innerText()).match(/\d+ matching in the first \d+ of \d+ records/)?.[0];
      if (early && /^0 matching/.test(early)) chk('GAP-B11a', 'OBSERVE', `right after the click the Overdue filter shows "${early}" while the list is still loading (legend says Overdue ${lg}) — the user briefly sees an empty list`);
      await settle(); await page.waitForTimeout(1000);
      const rows = (await page.locator('tbody tr').allInnerTexts()).filter(r => !/No items found/i.test(r));
      chk('GAP-B11', rows.length === s.overdue && rows.some(r => r.includes(TX)), `clicking the Overdue segment shows only overdue rows (${rows.length} rows, own row listed=${rows.some(r => r.includes(TX))}) — S9`);
      await shot(page, 'b_overdue_filter');
      await page.getByRole('button', { name: /Reset Filters/i }).first().click().catch(() => {}); await page.waitForTimeout(1500);
    });
    await step('GAP-B12', async () => {
      await page.getByRole('button', { name: /What should I purchase next\?/i }).first().click(); await page.waitForTimeout(3000); await settle(); await page.waitForTimeout(1500);
      const first = flat(await page.locator('tbody tr').first().innerText().catch(() => ''));
      const s = (await api.get(PG)).body?.summary ?? {};
      chk('GAP-B12', s.overdue === 1 ? first.includes(TX) : 'OBSERVE', `"What should I purchase next?" puts the most urgent first: first row "${first.slice(0, 80)}" (own row is ${s.overdue === 1 ? 'the only' : 'one of ' + s.overdue} Overdue)`);
      const it = await item();
      const rs = String(it?.reason ?? '');
      chk('GAP-B13', /overdue|buy now/i.test(rs) && /site/i.test(rs) && rs.includes(String(LEAD)) && new RegExp(`\\b${ROUTE}\\b`).test(rs),
        `reason explains urgency, destination, lead time ${LEAD} wk and ${ROUTE} wk shipping (S8 example): "${rs.slice(0, 220)}"`);
      await page.locator('tbody tr').first().click().catch(() => {}); await page.waitForTimeout(1500);
      // the reason is shown in an inline card above the list ("<TAG> · … · LATEST PO DATE …"), with "Details" for the full panel
      const pnl = flat(await page.locator('main').innerText()).match(new RegExp(`${TX}[^]{0,400}`))?.[0] ?? '';
      chk('GAP-B14', /overdue|buy now/i.test(pnl) && pnl.includes(String(LEAD)), `selecting the item shows the reason in the panel: "${pnl.slice(0, 220)}"`);
      await shot(page, 'b_reason_panel'); await page.keyboard.press('Escape'); await page.waitForTimeout(800);
    });

    // ============================================================ C. progress maths
    await step('GAP-C01', async () => {
      const s0 = (await api.get(PG)).body?.summary;
      const pctOk = (s: any) => Math.abs(Number(s.percentOrdered) - Math.round(1000 * s.purchased / s.countedForProgress) / 10) <= 0.1;
      chk('GAP-C01', s0.countedForProgress === s0.total - s0.resolved && pctOk(s0), `total ${s0.total} − resolved ${s0.resolved} = counted ${s0.countedForProgress}; ${s0.percentOrdered}% = ${s0.purchased}/${s0.countedForProgress}`);
      const sumBands = s0.purchased + s0.overdue + s0.buyNow + s0.buyNext + s0.later + s0.missingInformation;
      chk('GAP-C02', sumBands === s0.countedForProgress, `each counted item is in exactly one group (Not Assessed + Missing counted once): purchased+overdue+buyNow+buyNext+later+missing = ${sumBands} vs counted ${s0.countedForProgress}`);
      for (const [st, why] of [['Client Supplied', null], ['Not Required', `${QA} NOT NEEDED`], ['Cancelled', `${QA} WITHDRAWN`]] as [string, string | null][]) {
        const r = await setStatus(Y, st, why); const s1 = (await api.get(PG)).body?.summary; const iy = await item(Y);
        const wasCounted = !/Client Supplied|Not Required|Cancelled/.test(statusBefore[Y] ?? '');
        chk(`GAP-C-${norm(st)}`, r.ok && s1.countedForProgress === s0.countedForProgress - (wasCounted ? 1 : 0) && /resolved|none|^$/i.test(String(iy?.priority ?? '')),
          `${st}: leaves the progress total (${s0.countedForProgress} → ${s1.countedForProgress}), priority "${iy?.priority}" (blank dot) — Q20 / 30 Nov (${r.status} ${r.ok ? '' : msg(r)})`);
      }
      const r = await setStatus(Y, statusBefore[Y] || 'Not Assessed', /Not Required|Cancelled/.test(statusBefore[Y]) ? `${QA} restore` : null);
      const s2 = (await api.get(PG)).body?.summary;
      chk('GAP-C05', s2.countedForProgress === s0.countedForProgress, `back to ${statusBefore[Y] || 'Not Assessed'}: total back to ${s2.countedForProgress} (${r.status})`);
      await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(1500); await openP(page); await openPgView(page);
      const t = flat(await page.locator('main').innerText());
      const m = t.match(/(\d+(?:\.\d+)?)% purchased \((\d+) of (\d+)\)/i);
      chk('GAP-C06', !!m && Number(m[2]) === s2.purchased && Number(m[3]) === s2.countedForProgress, `progress text "${m?.[0]}" = API ${s2.purchased} of ${s2.countedForProgress}`);
    });

    // ============================================================ D. milestones
    await step('GAP-D01', async () => {
      await putMs({ clientDapDate: addDays(today, SPAN + 3) });      // own row Buy Now; +7 days in the UI moves it to Buy Next
      await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(1500); await openP(page);
      await openTab(page, 'Milestones');
      const dapNew = addDays(today, SPAN + 10);
      await page.locator('input[type="date"]').first().fill(dapNew); await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /^Save$/ }).first().click(); await page.waitForTimeout(2500);
      const rv = page.locator('div.fixed.inset-0').filter({ hasText: /Review Milestone Changes/i }).last(); await rv.waitFor({ timeout: 15000 });
      const t = flat(await rv.innerText()); await shot(page, 'd_impact_review');
      const n = Number(t.match(/Equipment affected:\s*(\d+)/i)?.[1] ?? -1); const pc = Number(t.match(/priority changed:\s*(\d+)/i)?.[1] ?? -1);
      chk('GAP-D01', /PREVIOUS/i.test(t) && /RECALCULATED/i.test(t), `impact summary lists previous and recalculated dates (S3)`);
      chk('GAP-D02', n >= 1 && t.includes(TX), `impact summary lists the affected equipment (${n}; own row listed=${t.includes(TX)})`);
      chk('GAP-D03', pc >= 1, `"priority changed" counts the own row moving Buy Now → Buy Next (${pc})`);
      chk('GAP-D04', /existing orders that may now be late:\s*\d+/i.test(t), `impact summary shows "existing orders that may now be late" (${t.match(/existing orders that may now be late:\s*\d+/i)?.[0]})`);
      chk('GAP-D05', /new alerts/i.test(t) ? true : 'OBSERVE', `"New alerts that will be generated" line: ${/new alerts/i.test(t)} — alerts removed from scope (Q21/Q22), so its absence is expected`);
      await rv.getByRole('button', { name: /Cancel/i }).click(); await page.waitForTimeout(1500);
      chk('GAP-D06', d10((await api.get(MS)).body?.clientDapDate) === addDays(today, SPAN + 3), `Cancel in the impact review saves nothing (DAP still ${d10((await api.get(MS)).body?.clientDapDate)}) — "user must confirm the impact before saving"`);
      await page.getByRole('button', { name: /Discard changes/i }).first().click().catch(() => {}); await page.waitForTimeout(800);
    });
    await step('GAP-D10', async () => {
      // preview answers { current, <proposed> }: read the warnings of the proposed schedule wherever they sit
      const pv = async (o: any) => { const b = (await api.write('POST', `${MS}/preview`, msBody(m0, o), 'gaps: milestone preview (no write)')).body ?? {};
        const prop = Object.entries(b).filter(([k]) => k !== 'current').map(([, v]) => v).find((v: any) => v && typeof v === 'object' && 'warnings' in v) as any;
        return { warnings: prop?.warnings ?? b.warnings ?? [], keys: Object.keys(b), calc: (prop?.calculated ?? []).map((c: any) => [c.key, d10(c.date), c.source]) }; };
      const cur = (await api.get(MS)).body; const at = (k: string) => d10(cur.calculated.find((c: any) => c.key === k)?.date);
      const w1 = await pv({ overrides: [{ key: 'fabricationStart', date: addDays(at('fatStart'), 7), resetToSystem: false }] });
      chk('GAP-D10', (w1?.warnings ?? []).some((w: any) => /fabrication/i.test(JSON.stringify(w)) && /FAT/i.test(JSON.stringify(w))), `validation: Fabrication start after FAT start warns "Fabrication must finish before FAT": ${JSON.stringify(w1?.warnings ?? []).slice(0, 200)}; preview keys ${w1.keys}, dates ${JSON.stringify(w1.calc)}`);
      const w2 = await pv({ overrides: [{ key: 'fatStart', date: addDays(at('workshopShipOut'), 7), resetToSystem: false }] });
      chk('GAP-D11', (w2?.warnings ?? []).some((w: any) => /FAT/i.test(JSON.stringify(w)) && /ship-?out/i.test(JSON.stringify(w))), `validation: FAT after Workshop Ship-Out warns: ${JSON.stringify(w2?.warnings ?? []).slice(0, 200)}; preview keys ${w2.keys}, dates ${JSON.stringify(w2.calc)}`);
      const w3 = await pv({ workshopToSiteWeeks: 0 });
      chk('GAP-D12', (w3?.warnings ?? []).length > 0 || w3?.errors ? true : 'OBSERVE', `EDGE: Workshop-to-Site 0 wk (Ship-Out = DAP) → warnings ${JSON.stringify(w3?.warnings ?? w3?.errors ?? []).slice(0, 160)} (doc: durations must be positive)`);
    });
    await step('GAP-D20', async () => {
      const cur = (await api.get(MS)).body; const fat = d10(cur.calculated.find((c: any) => c.key === 'fatStart')?.date); const ovr = addDays(fat, -7);
      let r = await api.write('PUT', MS, msBody(cur, { overrides: [{ key: 'fatStart', date: ovr, resetToSystem: false }], reason: null }), 'gaps: NEG override without reason in execution');
      chk('GAP-D20', refused(r), `NEG: In Execution, an override saved without a reason is refused (S3 User Overrides): ${r.status} ${msg(r)}`);
      r = await api.write('PUT', MS, msBody(cur, { overrides: [{ key: 'fatStart', date: ovr, resetToSystem: false }], reason: `${QA} ${STAMP} OVERRIDE` }), 'gaps: override with reason');
      const a = (await api.get(MS)).body; const fa = a.calculated.find((c: any) => c.key === 'fatStart');
      chk('GAP-D21', r.ok && fa?.source === 'User' && d10(fa?.date) === ovr && d10(fa?.systemDate) === fat, `override stored as User Override ${d10(fa?.date)} with system value ${d10(fa?.systemDate)} kept (${r.status})`);
      r = await api.write('PUT', MS, msBody(a, { clientDapDate: addDays(d10(a.clientDapDate), 7) }), 'gaps: upstream DAP change with an override present');
      const b = (await api.get(MS)).body; const fb = b.calculated.find((c: any) => c.key === 'fatStart'), so = b.calculated.find((c: any) => c.key === 'workshopShipOut');
      chk('GAP-D22', fb?.source === 'User' && d10(fb?.date) === ovr && d10(so?.date) === addDays(d10(a.calculated.find((c: any) => c.key === 'workshopShipOut')?.date), 7),
        `upstream DAP +7 d: Ship-Out recalculated (${d10(so?.date)}), FAT override untouched (${d10(fb?.date)}) — "must not silently overwrite User Overrides"`);
      const h = (await api.get(`${MS}/history`)).body ?? [];
      const hx = h.find((x: any) => x.fieldKey === 'fatStart' && x.newSource === 'User' && String(x.reason ?? '').toUpperCase().includes(`${STAMP} OVERRIDE`));
      chk('GAP-D23', !!hx && !!hx.changedByName && !!hx.changedAtUtc && hx.oldValue === fat && hx.newValue === ovr, `history: user ${hx?.changedByName}, ${hx?.changedAtUtc}, ${hx?.oldValue} → ${hx?.newValue}, source ${hx?.oldSource} → ${hx?.newSource}, reason "${hx?.reason}"`);
      chk('GAP-D24', h.some((x: any) => /affect|equipment/i.test(Object.keys(x).join(','))), `history records the number of affected equipment items (S3 Audit): keys ${Object.keys(h[0] ?? {}).join(',')}`);
      r = await api.write('PUT', MS, msBody(b, { overrides: [{ key: 'fatStart', date: null, resetToSystem: true }] }), 'gaps: reset to system calculation');
      const c = (await api.get(MS)).body; const fc = c.calculated.find((x: any) => x.key === 'fatStart');
      chk('GAP-D25', r.ok && fc?.source === 'System', `Reset to System Calculation → source ${fc?.source}, date ${d10(fc?.date)} (${r.status})`);
    });

    // ============================================================ E. Skid/Module Fabrication Location override (S6)
    await step('GAP-E01', async () => {
      await putMs({});                                                  // milestones back to the start values
      for (const id of [X, Y]) {
        const e = ((await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((x: any) => (x.revisionEquipmentID ?? x.revisionEquipmentId) === id);
        skidBefore[id] = e; const r = await api.write('PUT', `/api/revisions/${fx.R}/equipment/${id}`, { ...e, skidModule: SK }, `gaps: own row on Skid/Module ${SK}`, 60000);
        if (!r.ok) chk('GAP-E01-setup', false, `put ${id} on skid ${SK}: ${r.status} ${msg(r)}`);
      }
      // Y keeps a manual equipment route (to the workshop) — S6: "preserve manual Ship To unless the Engineer resets it"
      const ry = await api.write('PUT', rteUrl(Y), { legs: [{ ...leg(1, 'Supplier', 'Workshop', 'Air', 1), toName: 'TPS Workshop' }, { ...leg(2, 'Workshop', 'ProjectSite', 'Sea', 6), fromName: 'TPS Workshop' }] }, 'gaps: own manual route on Y');
      const iy0 = await item(Y);
      chk('GAP-E01-Y', ry.ok && /Equipment/i.test(iy0?.route?.source), `setup: Y has a manual equipment route via the workshop (${ry.status} ${msg(ry)}; source ${iy0?.route?.source}, ship to ${iy0?.route?.shipTo})`);
      await api.write('PUT', rteUrl(X), { legs: [] }, 'gaps: X back to derived route');
      const sk = ((await api.get(`/api/projects/${P}/skid-routes`)).body?.skids ?? []).find((s: any) => s.pidId === fx.pidId && s.skidModule === SK);
      chk('GAP-E01', sk?.equipmentCount === 2 && !!sk?.ruleFabricationLocation, `Skid/Module ${SK} listed with 2 equipment and the Route Configurator Fabrication Location "${sk?.ruleFabricationLocation}" (source ${sk?.source})`);
    });
    const rulesBefore = JSON.stringify(((await api.get('/api/route-configurator')).body?.rules ?? []).map((r: any) => [r.routeRuleId, r.updatedAt]));
    await step('GAP-E02', async () => {
      const pv = await api.write('POST', `/api/projects/${P}/skid-routes/preview`, sb({ reason: `${QA} PREVIEW` }), 'gaps: skid preview (no write)');
      const items = pv.body?.items ?? []; const px = items.find((i: any) => i.revisionEquipmentId === X), py = items.find((i: any) => i.revisionEquipmentId === Y);
      chk('GAP-E02', pv.ok && items.length === 2, `preview lists all affected equipment of the Skid/Module (${items.length}; Q16 all eligible) — ${pv.status}`);
      chk('GAP-E03', !!pv.body?.ruleFabricationLocation && !!pv.body?.currentFabricationLocation, `preview shows the original rule-derived value: ${JSON.stringify({ ...pv.body, items: undefined }).slice(0, 220)}`);
      chk('GAP-E04', /workshop/i.test(JSON.stringify(px ?? {})), `X recalculated default Ship To → TPS Workshop: ${JSON.stringify(px).slice(0, 220)}`);
      chk('GAP-E05', /manual|override|keep|preserv/i.test(JSON.stringify(py ?? {})), `Y flagged as manual override kept: ${JSON.stringify(py).slice(0, 220)}`);
    });
    await step('GAP-E10', async () => {
      let r = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ reason: '  ' }), 'gaps: NEG skid override blank reason');
      chk('GAP-E10', refused(r), `NEG: whitespace reason refused (${r.status} ${msg(r)})`);
      r = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ reason: `${QA} ${STAMP} CLIENT DECIDED WORKSHOP` }), 'gaps: skid override');
      if (r.ok) skidOverride = true;
      const ix = await item(X), iy = await item(Y);
      chk('GAP-E11', r.ok && /Skid/i.test(ix?.route?.source) && /workshop/i.test(String(ix?.route?.shipTo)) && ix?.requiredAt === 'Workshop', `X follows the skid override: source ${ix?.route?.source}, Ship To ${ix?.route?.shipTo}, required at ${ix?.requiredAt} (${r.status})`);
      chk('GAP-E12', /Equipment/i.test(iy?.route?.source), `Y keeps its manual equipment route (source ${iy?.route?.source}) — Q15 equipment override wins`);
      const rulesAfter = JSON.stringify(((await api.get('/api/route-configurator')).body?.rules ?? []).map((x: any) => [x.routeRuleId, x.updatedAt]));
      chk('GAP-E13', rulesAfter === rulesBefore, `the global Route Configurator rules are unchanged by a project skid override (S6)`);
      const h = (await api.get(`/api/projects/${P}/skid-routes/history`, { pidId: fx.pidId, skidModule: SK })).body ?? [];
      const hj = JSON.stringify(h);
      chk('GAP-E14', hj.toUpperCase().includes(`${STAMP} CLIENT DECIDED WORKSHOP`) && /changedBy|user/i.test(hj), `skid override history has the reason and the user: ${hj.slice(0, 260)}`);
      r = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ reason: `${QA} ${STAMP} RESET Y`, resetManualShipToIds: [Y] }), 'gaps: skid override + reset Y manual route');
      const iy2 = await item(Y);
      chk('GAP-E15', r.ok && /Skid/i.test(iy2?.route?.source), `explicit reset of Y's manual Ship To moves it to the skid default (source ${iy2?.route?.source}, ${r.status})`);
    });
    await step('GAP-E20', async () => {
      const pj = (await api.get(`/api/projects/${P}`)).body; const pid = pj.pids.find((p: any) => p.pidId === fx.pidId); const rv = pid.revisions[pid.revisions.length - 1];
      await page.goto(`${ENV.baseUrl}/`); await page.waitForTimeout(1500);
      await page.locator('aside, nav').first().getByText('Projects', { exact: true }).first().click(); await page.waitForTimeout(2500);
      await page.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await page.waitForTimeout(2000);
      await page.getByText(ENV.testProject.number).first().click(); await page.waitForTimeout(3000);
      await page.locator(`text=${fx.sysNumber}`).first().click(); await page.waitForTimeout(1200);
      await page.locator(`text=${rv.revision ?? rv.revisionNumber}`).first().click().catch(() => {}); await page.waitForTimeout(2500);
      await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Areas")').first().click(); await page.waitForTimeout(3500);
      for (let i = 0; i < 20 && /Skid\/Module Fabrication Locations[^]*?Loading/i.test(flat(await page.locator('main').innerText()).slice(0, 600)); i++) await page.waitForTimeout(1500);
      const t = flat(await page.locator('main').innerText()); await shot(page, 'e_areas_skid');
      chk('GAP-E20', /Skid\/Module Fabrication Locations/i.test(t), `Areas tab shows "Skid/Module Fabrication Locations" (S6 "within the existing Skid/Module UI")`);
      chk('GAP-E21', t.includes(SK) && /TPS Workshop/i.test(t) && t.toUpperCase().includes(`${STAMP} `), `row ${SK}: Fabrication Location TPS Workshop + override reason shown`);
      const hs = /SKID\/MODULE.*EQUIPMENT.*FABRICATION LOCATION.*ROUTE CONFIGURATOR.*OVERRIDE REASON/i.test(t);
      chk('GAP-E22', hs, `columns Skid/Module | Equipment | Fabrication Location | Route Configurator | Override reason`);
    });
  } finally {
    // ------------------------------------------------------------ restore
    if (skidOverride) await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ fabricationLocation: null, reason: `${QA} ${STAMP} RESET` }), 'gaps cleanup: reset skid override');
    for (const id of [X, Y]) if (skidBefore[id]) await api.write('PUT', `/api/revisions/${fx.R}/equipment/${id}`, { ...skidBefore[id] }, 'gaps cleanup: skid back', 60000);
    for (const id of [X, Y]) await api.write('PUT', rteUrl(id), { legs: routeBefore[id] ?? [] }, 'gaps cleanup: route back');
    if (masterX) { if (/project|override/i.test(String(leadBefore.src))) await setLead(leadBefore.weeks, `${QA} restore`); else await api.write('DELETE', `${PG}/lead-time/${masterX}`, undefined, 'gaps cleanup: lead-time override off'); }
    const back = await api.write('PUT', MS, msBody(m0, { reason: `${QA} ${STAMP} restore` }), 'gaps cleanup: milestones back', 120000);
    rec('GAP-cleanup', back.ok ? 'PASS' : 'FAIL', `milestones restored (${back.status}); DAP ${d10((await api.get(MS)).body?.clientDapDate)}`);
    for (const id of [X, Y]) { const cur = await readRow(api, id); if (cur && statusBefore[id] && cur.purchaseStatus !== statusBefore[id] && cur.purchaseStatus !== 'Purchased') await purchasePatch(api, [chg(id, 'purchaseStatus', statusBefore[id], cur.purchaseStatus, `${QA} RESTORE`)], 'gaps cleanup: status back'); }
    verdict('GAPS');
    await sa.close();
  }
});

test('PG requirement gaps F: Purchased item removed by a later revision (Q1)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const fx = await ensureFixture(api);
  let pkgId: number | undefined;
  try {
    await step('GAP-F01', async () => {
      // throw-away System "QA PG3 Q1 <stamp>" (not "QA PG2 …", so the shared fixture never picks it), one tag copied from the fixture row ABV004
      const title = `QA PG3 Q1 ${STAMP}`;
      const mk = await api.write('POST', `/api/projects/${P}/pids`, { title }, 'gaps F: own throw-away system');
      const pj = (await api.get(`/api/projects/${P}`)).body; const pid = pj.pids.find((p: any) => String(p.title).toUpperCase() === title.toUpperCase());
      const R1 = pid?.revisions?.[0]?.revisionId;
      const src = ((await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((e: any) => e.tagNumber === TAGS[3]);
      const area = (await api.write('POST', `/api/revisions/${R1}/areas`, { code: 'QPG3', name: 'QA PG3 AREA' }, 'gaps F: area')).body?.revisionAreaId;
      const tag = 'QPG3-ABV001';
      const b = await api.write('POST', `/api/revisions/${R1}/equipment/bulk`, { items: [{ supplierIdentificationNo: src.supplierIdentificationNo, supplierName: src.supplierName, revisionAreaId: area, areaCode: 'QPG3', tagPrefix: 'ABV', tagDescription: 'ABBREVIATION', tagSequenceNo: '001', tagNumber: tag, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: src.itemFamilyCode }] }, 'gaps F: one own tag', 90000);
      const e1 = ((await api.get(`/api/revisions/${R1}/equipment`, { pageSize: 10 })).body?.items ?? [])[0]; const id1 = e1?.revisionEquipmentID ?? e1?.revisionEquipmentId;
      chk('GAP-F01', mk.ok && !!R1 && b.ok && !!id1, `own System ${pid?.number} "${title}" rev ${R1}, tag ${tag} (${id1})`);
      // Purchase it: package for its supplier + link + Purchase Order
      const opts = (await api.get(`${pkgUrl}/options`)).body; const sup = (opts?.suppliers ?? []).find((s: any) => String(s.supplierName ?? s.name).toUpperCase() === String(src.supplierName).toUpperCase());
      const pk = await api.write('POST', pkgUrl, { supplierId: sup?.supplierId, shipTo: 'ProjectSite', description: `${QA} ${STAMP} Q1` }, 'gaps F: own package');
      pkgId = ((await api.get(pkgUrl)).body ?? []).find((p: any) => String(p.description).toUpperCase() === `${QA} ${STAMP} Q1`.toUpperCase())?.poPackageId;
      const ln = pkgId ? await apiLink(api, pkgId, [id1]) : { ok: false, status: -1 } as any;
      const up = pkgId ? await apiUploadDoc(page, sa.token, pkgId, 'Purchase Order', { poNumber: `QA-Q1-${STAMP}`, poDate: '2026-12-10' }) : { status: -1, text: '' };
      const row = await waitRow(api, id1, r => r.purchaseStatus === 'Purchased');
      chk('GAP-F02', pk.ok && ln.ok && up.status < 300 && row?.purchaseStatus === 'Purchased', `item Purchased through package + PO (${pk.status}/${ln.status}/${up.status} ${up.text.slice(0, 80)}; status ${row?.purchaseStatus})`);
      // later revision without the item
      const nr = await api.write('POST', `/api/projects/${P}/pids/${pid.pidId}/revisions`, {}, 'gaps F: new revision of own system', 90000);
      const pj2 = (await api.get(`/api/projects/${P}`)).body; const pid2 = pj2.pids.find((p: any) => p.pidId === pid.pidId); const R2 = pid2?.revisions?.[pid2.revisions.length - 1]?.revisionId;
      if (!nr.ok || !R2 || R2 === R1) { chk('GAP-F03', 'BLOCKED', `could not create a later revision by API: ${nr.status} ${msg(nr)}`); return; }
      const e2 = ((await api.get(`/api/revisions/${R2}/equipment`, { pageSize: 10 })).body?.items ?? []).find((e: any) => e.tagNumber === tag);
      const del = e2 ? await api.write('DELETE', `/api/revisions/${R2}/equipment/${e2.revisionEquipmentID ?? e2.revisionEquipmentId}`, undefined, 'gaps F: remove the purchased tag in the later revision') : { ok: true, status: 0 } as any;
      const status2 = pid2.revisions[pid2.revisions.length - 1]?.status ?? pid2.revisions[pid2.revisions.length - 1]?.revisionStatus;
      chk('GAP-F03', del.ok, `later revision ${R2} (${status2}) created (${nr.status}); tag ${e2 ? 'removed' : 'not copied'} (${del.status} ${del.ok ? '' : msg(del)})`);
      const un = ((await api.get(`/api/projects/${P}/equipment/unallocated-purchased`)).body ?? []).filter((u: any) => u.tagNumber === tag);
      const u = un[un.length - 1];
      chk('GAP-F04', !!u, `Q1 "for all stages" (${status2} revision): the removed Purchased item is listed under Unallocated Purchased Items (${un.length} entries: ${JSON.stringify(u ?? {}).slice(0, 260)})`);
      chk('GAP-F05', !!u && /disposition required|awaiting decision/i.test(`${u.disposition} ${u.removalKind} ${u.origin}`), `marked Disposition Required / Awaiting Decision: disposition "${u?.disposition}", removalKind "${u?.removalKind}", origin "${u?.origin}"`);
      chk('GAP-F06', !!u && (u.poNumber === `QA-Q1-${STAMP}` || JSON.stringify((await api.get(`/api/projects/${P}/purchased-items/${u.purchasedItemId}/history`)).body ?? '').includes(`QA-Q1-${STAMP}`)), `PO history kept on the purchased item (PO ${u?.poNumber}, item ${u?.purchasedItemNo})`);
      await openP(page); await openPgView(page);
      const t = flat(await page.locator('main').innerText()); await shot(page, 'f_unallocated');
      chk('GAP-F07', /unallocated purchased/i.test(t), `PG view shows the "Unallocated purchased" filter/banner so the item cannot be overlooked (S11): "${t.match(/[^.]{0,40}unallocated purchased[^.]{0,60}/i)?.[0]}"`);
    });
  } finally {
    if (pkgId) await apiArchive(api, pkgId, `${QA} ${STAMP} Q1 cleanup`);
    verdict('GAPS-F');
    await sa.close();
  }
});

test('PG requirement gaps P: performance (API + screens)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const timed = async (fn: () => Promise<any>) => { const s = Date.now(); const r = await fn(); return { ms: Date.now() - s, r }; };
  const stats = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { med: s[Math.floor(s.length / 2)], max: s[s.length - 1] }; };
  const verdictMs = (med: number, lim: number) => med <= lim ? true : med <= lim * 3 ? 'OBSERVE' : false;
  // no SLA in the client doc: API median ≤ 3 s PASS, ≤ 9 s OBSERVE, slower FAIL; screens ≤ 5 s / 15 s
  const eps: [string, string, any?][] = [['PERF-01', PG], ['PERF-02', `/api/projects/${P}/equipment`, { pageSize: 100 }], ['PERF-03', MS], ['PERF-04', pkgUrl],
    ['PERF-05', `/api/projects/${P}/skid-routes`], ['PERF-06', `/api/projects/${P}/equipment/unallocated-purchased`], ['PERF-07', '/api/route-configurator']];
  for (const [id, url, q] of eps) await step(id, async () => {
    const ms: number[] = []; let st = 0; let n = 0;
    for (let i = 0; i < 5; i++) { const t = await timed(() => api.get(url, q)); ms.push(t.ms); st = t.r.status; n = Array.isArray(t.r.body) ? t.r.body.length : t.r.body?.items?.length ?? t.r.body?.skids?.length ?? 0; }
    const s = stats(ms); chk(id, st === 200 ? verdictMs(s.med, 3000) : false, `GET ${url}: ${st}, ${n} records, median ${s.med} ms, max ${s.max} ms (5 calls: ${ms.join('/')})`);
  });
  await step('PERF-10', async () => {
    const s = Date.now(); const rs = await Promise.all(Array.from({ length: 5 }, () => timed(() => api.get(PG))));
    const all = rs.map(r => r.ms); chk('PERF-10', rs.every(r => r.r.status === 200) ? verdictMs(Math.max(...all), 6000) : false, `5 parallel GET purchase-guidance: all 200=${rs.every(r => r.r.status === 200)}, slowest ${Math.max(...all)} ms, wall ${Date.now() - s} ms`);
  });
  await step('PERF-20', async () => {
    await openProject(page); await openTab(page, 'Overall Equipment');
    let t = await timed(async () => { await page.getByRole('tab', { name: 'Purchase Guidance View', exact: true }).click(); await page.locator('tbody tr').first().waitFor({ timeout: 60000 }); });
    chk('PERF-20', verdictMs(t.ms, 5000), `Purchase Guidance View: first rows after ${t.ms} ms`);
    t = await timed(async () => { await loadAllRows(page); });
    chk('PERF-21', verdictMs(t.ms, 15000), `scroll-load all rows (${await page.locator('tbody tr').count()}): ${t.ms} ms`);
    t = await timed(async () => { await page.getByRole('button', { name: /What should I purchase next\?/i }).first().click(); await page.locator('tbody tr').first().waitFor({ timeout: 60000 }); await page.waitForTimeout(300); });
    chk('PERF-22', verdictMs(t.ms, 5000), `"What should I purchase next?": list after ${t.ms} ms`);
    t = await timed(async () => { await page.locator('main button').filter({ hasText: /^Milestones$/ }).first().click(); await page.locator('text=Project Milestones').first().waitFor({ timeout: 60000 }); });
    chk('PERF-23', verdictMs(t.ms, 5000), `Milestones tab: ${t.ms} ms`);
    t = await timed(async () => { await page.locator('main button').filter({ hasText: /^PO Packages$/ }).first().click(); await page.locator('tbody tr').first().waitFor({ timeout: 60000 }); });
    chk('PERF-24', verdictMs(t.ms, 5000), `PO Packages tab: ${t.ms} ms`);
  });
  verdict('GAPS-PERF');
  await sa.close();
});
