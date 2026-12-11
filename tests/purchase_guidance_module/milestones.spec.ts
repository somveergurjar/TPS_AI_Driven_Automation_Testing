// Project → Milestones tab (Purchase Guidance & Delivery Planning, section "Project milestones").
// Inputs (Client DAP *, Workshop-to-Site wk, FAT allowance wk default 3, Fabrication wk, two "Not Applicable" boxes), back-calculated dates,
// negatives / edges (empty DAP, 0 / negative / decimal / letters), Not Applicable chain, Override + cancel, Save, History, missing-for-execution list, casing.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section C.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/milestones.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: project 2609-01 only. The original inputs are read first and written back at the end. "Confirm milestones" is NOT clicked (it is
//       a one-way project action); the test only checks that it is offered / blocked.
import { test, Page } from '@playwright/test';
import { apiAs } from '../support/api';
import { shot, flat } from '../support/scratch';
import { P, chk, verdict, step, stepPage, openProject, openTab, toastText, watchErrors, isTitle, isUpper } from './setup';

const MS = `/api/projects/${P}/milestones`;
const iso = (d: any) => String(d ?? '').slice(0, 10);
const inputs = (page: Page) => ({
  dap: page.locator('main input[type=date]').first(),
  w2s: page.locator('main input[type=number]').nth(0),
  fat: page.locator('main input[type=number]').nth(1),
  fab: page.locator('main input[type=number]').nth(2),
  fatNa: page.locator('main label', { hasText: 'FAT Not Applicable' }).locator('input[type=checkbox]').or(page.locator('main input[type=checkbox]').nth(0)).first(),
  fabNa: page.locator('main label', { hasText: 'Fabrication Not Applicable' }).locator('input[type=checkbox]').or(page.locator('main input[type=checkbox]').nth(1)).first(),
});
async function dismissReview(page: Page) {
  const d = page.locator('div.fixed.inset-0').filter({ hasText: 'Review Milestone Changes' }).last();
  if (await d.isVisible().catch(() => false)) { await d.getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await page.waitForTimeout(600); }
}
const msRow = (page: Page, label: string | RegExp) => page.locator('main tbody tr').filter({ hasText: label }).first();
const dateCell = async (page: Page, label: string | RegExp) => flat(await msRow(page, label).locator('td').nth(1).innerText().catch(() => ''));
/** dd MMM yyyy / yyyy-mm-dd / dd/mm/yyyy -> yyyy-mm-dd */
function norm(s: string): string {
  const d = new Date(s.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')); return isNaN(+d) ? s : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('Project Milestones (Super Admin)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page); stepPage(page);
  const orig = (await api.get(MS)).body;
  chk('MS-00', !!orig && orig.projectId === P, `GET milestones 200 (exists=${orig?.exists}, confirmed=${orig?.isConfirmed}, DAP=${orig?.clientDapDate})`);
  if (orig?.isConfirmed) { chk('MS-00b', 'BLOCKED', 'milestones already confirmed on 2609-01 — edit tests skipped to avoid changing confirmed dates'); verdict('MS'); return; }

  // ---------------------------------------------------------------- preview API: pure calculation, no write
  await step('MS-01', async () => {
    const pv = async (b: any) => (await api.write('POST', `${MS}/preview`, { clientDapDate: '2027-06-30', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 8, fatNotApplicable: false, fabricationNotApplicable: false, ...b }, 'purchase guidance v2: milestone preview (no write)').then(r => ({ ...r, body: r.body?.proposed ?? r.body })));
    const r = await pv({}); const c = Object.fromEntries((r.body?.calculated ?? []).map((x: any) => [x.key, iso(x.date)]));
    chk('MS-01', r.status === 200, `POST /milestones/preview ${r.status}`);
    chk('MS-02', c.workshopShipOut === '2027-05-19', `Ship-Out = DAP 2027-06-30 − 6 wk = 2027-05-19 (got ${c.workshopShipOut})`);
    chk('MS-03', c.fatStart === '2027-04-28', `FAT Start = Ship-Out − 3 wk = 2027-04-28 (got ${c.fatStart})`);
    chk('MS-04', c.fabricationStart === '2027-03-03', `Fabrication Start = FAT Start − 8 wk = 2027-03-03 (got ${c.fabricationStart})`);
    chk('MS-05', iso(r.body?.materialRequiredAtWorkshopDate) === '2027-03-03' && iso(r.body?.siteRequiredDate) === '2027-06-30', `Material Required = Fabrication Start; Site-required = DAP (${iso(r.body?.materialRequiredAtWorkshopDate)} / ${iso(r.body?.siteRequiredDate)})`);
    const na = await pv({ fatNotApplicable: true }); const cn = Object.fromEntries((na.body?.calculated ?? []).map((x: any) => [x.key, x]));
    chk('MS-06', cn.fatStart?.isNotApplicable === true && iso(cn.fabricationStart?.date) === '2027-03-24', `FAT N/A → Fabrication counts back from Ship-Out (2027-05-19 − 8 wk = 2027-03-24): ${iso(cn.fabricationStart?.date)}`);
    const both = await pv({ fatNotApplicable: true, fabricationNotApplicable: true });
    chk('MS-07', iso(both.body?.materialRequiredAtWorkshopDate) === '2027-05-19', `FAT + Fabrication N/A → Material Required = Ship-Out (${iso(both.body?.materialRequiredAtWorkshopDate)})`);
    const neg = await pv({ workshopToSiteWeeks: -2 });
    chk('MS-08', neg.status >= 400 || (neg.body?.warnings ?? []).length > 0, `NEG: negative Workshop-to-Site weeks refused/flagged (${neg.status} ${JSON.stringify(neg.body?.errors ?? neg.body?.warnings ?? neg.body?.message ?? '').slice(0, 160)})`);
    const zero = await pv({ fatAllowanceWeeks: 0 }); const cz = Object.fromEntries((zero.body?.calculated ?? []).map((x: any) => [x.key, iso(x.date)]));
    chk('MS-09', zero.status >= 400 || cz.fatStart === cz.workshopShipOut, `EDGE: FAT allowance 0 → FAT Start = Ship-Out or refused (${zero.status}; ${cz.fatStart} / ${cz.workshopShipOut})`);
    const noDap = await pv({ clientDapDate: null });
    chk('MS-10', (noDap.body?.missingForExecution ?? []).some((m: string) => /Client DAP/.test(m)) || noDap.status >= 400, `NEG: no DAP → "Client DAP Date" listed as missing (${noDap.status})`);
    const leap = await pv({ clientDapDate: '2028-03-07', workshopToSiteWeeks: 1 }); const cl = Object.fromEntries((leap.body?.calculated ?? []).map((x: any) => [x.key, iso(x.date)]));
    chk('MS-11', cl.workshopShipOut === '2028-02-29', `EDGE: leap year 2028-03-07 − 1 wk = 2028-02-29 (got ${cl.workshopShipOut})`);
  });

  // ---------------------------------------------------------------- UI
  await openProject(page); await openTab(page, 'Milestones');
  const i = inputs(page);
  await step('MS-20', async () => {
    const t = flat(await page.locator('main').innerText());
    chk('MS-20', /Project Milestones/.test(t) && /Durations are in calendar weeks\. Calculated dates follow the inputs unless overridden\./.test(t), `heading + help text`);
    chk('MS-21', /Not confirmed|Confirmed/.test(t), `confirmation badge shown: "${t.match(/Not confirmed|Confirmed[^.]{0,40}/)?.[0]}"`);
    const labels = ['Client DAP Date *', 'Workshop-to-Site duration (wk)', 'FAT allowance (wk)', 'FAT Not Applicable', 'Fabrication duration (wk)', 'Fabrication Not Applicable'];
    chk('MS-22', labels.every(l => t.toUpperCase().includes(l.toUpperCase())), `input labels: ${labels.filter(l => !t.toUpperCase().includes(l.toUpperCase())).join(', ') || 'all present'}`);
    chk('MS-23', /Site-required date is the same date\./.test(t) && /One combined route duration\./.test(t), `field hints under DAP and Workshop-to-Site`);
    const ths = (await page.locator('main thead th').allInnerTexts()).map(s => s.trim()).filter(Boolean);
    chk('MS-24', JSON.stringify(ths.filter(h => h !== 'ACTION')) === JSON.stringify(['MILESTONE', 'DATE', 'SOURCE', 'HOW IT IS CALCULATED']) && ths.every(isUpper), `table headers upper case: ${ths.join(' | ')}`);
    const rows = ['Workshop Ship-Out Date', 'FAT Start Date', 'Fabrication Start / Material Required at Workshop', 'Material Required at Workshop', 'Site-required Date'];
    chk('MS-25', rows.every(r => t.toUpperCase().includes(r.toUpperCase())), `milestone rows: ${rows.filter(r => !t.toUpperCase().includes(r.toUpperCase())).join(', ') || 'all present'}`);
    chk('MS-26', (await page.getByRole('button', { name: 'Override' }).count()) === 3, `Override offered on the 3 calculated rows only (${await page.getByRole('button', { name: 'Override' }).count()})`);
    chk('MS-27', ['History', 'Save', 'Confirm milestones'].every(b => t.includes(b)) && ['Project Milestones', 'Workshop Ship-Out Date', 'FAT Start Date'].every(isTitle), `buttons History / Save / Confirm milestones; CASE: titles`);
    chk('MS-28', await i.fat.inputValue() === String(orig?.fatAllowanceWeeks ?? 3), `FAT allowance default ${await i.fat.inputValue()} wk (spec: 3)`);
    if ((orig?.missingForExecution ?? []).length) chk('MS-29', /Needed before the project can enter In Execution/.test(t), `missing-for-execution list shown while incomplete`);
    else chk('MS-29', !/Needed before the project can enter In Execution/.test(t), `no missing-for-execution list when milestones are complete`);
  });
  await step('MS-30', async () => {
    // NEG field-level
    await i.w2s.fill('-2'); await page.waitForTimeout(400);
    const v = await i.w2s.inputValue(); const min = await i.w2s.getAttribute('min');
    const so = await dateCell(page, 'Workshop Ship-Out Date');
    chk('MS-30', v !== '-2' || /invalid|must|greater/i.test(flat(await page.locator('main').innerText())) || !/\d/.test(so), `NEG: Workshop-to-Site -2 not used (input min=${min}, value "${v}", Ship-Out shows "${so}")`);
    await i.w2s.fill(''); await i.w2s.pressSequentially('abc'); chk('MS-31', (await i.w2s.inputValue()) === '', `NEG: letters not accepted in week fields`);
    await i.w2s.fill('2.5'); await page.waitForTimeout(300);
    chk('MS-32', 'OBSERVE', `EDGE: decimal weeks "2.5" → value "${await i.w2s.inputValue()}" step=${await i.w2s.getAttribute('step')}`);
    await i.dap.fill(''); await i.w2s.fill('6'); await page.waitForTimeout(500);
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const sDis = await save.isDisabled();
    let reviewOpened = false;
    if (!sDis) { await save.click(); await page.waitForTimeout(1500); reviewOpened = await page.getByText('Review Milestone Changes').waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
      if (reviewOpened) { await shot(page, 'ms_review_without_dap'); await page.locator('div.fixed.inset-0').last().getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(600); } }
    if (reviewOpened) chk('MS-33b', 'OBSERVE', `Save without Client DAP Date opens "Review Milestone Changes" instead of being blocked at once (cancelled; not saved by the test)`);
    const after = (await api.get(MS)).body;
    chk('MS-33', sDis || iso(after?.clientDapDate) === iso(orig?.clientDapDate), `NEG: Save without Client DAP Date blocked (disabled=${sDis}; toast: ${await toastText(page)})`);
  });
  await step('MS-40', async () => {
    await dismissReview(page);
    await i.dap.fill('2027-06-30'); await i.w2s.fill('6'); await i.fat.fill('3'); await i.fab.fill('8'); await page.waitForTimeout(1200);
    const so = norm(await dateCell(page, 'Workshop Ship-Out Date')), fs = norm(await dateCell(page, 'FAT Start Date')), fb = norm(await dateCell(page, /^Fabrication Start/));
    chk('MS-40', so === '2027-05-19' && fs === '2027-04-28' && fb === '2027-03-03', `UI recalculates live: Ship-Out ${so}, FAT ${fs}, Fabrication ${fb}`);
    const how = flat(await msRow(page, 'Workshop Ship-Out Date').locator('td').nth(3).innerText());
    chk('MS-41', /Client DAP − 6 wk/i.test(how) && !/[âˆ]/.test(how), `HOW IT IS CALCULATED shows the entered weeks with a clean minus sign: "${how}"`);
    await i.fatNa.check(); await page.waitForTimeout(800);
    chk('MS-42', /Not Applicable|N\/A/i.test(flat(await msRow(page, 'FAT Start Date').innerText())) && await i.fat.isDisabled().catch(() => false), `FAT Not Applicable → FAT row N/A and FAT allowance disabled`);
    chk('MS-43', norm(await dateCell(page, /^Fabrication Start/)) === '2027-03-24', `Fabrication counts back from Ship-Out when FAT is N/A (${norm(await dateCell(page, /^Fabrication Start/))})`);
    await i.fatNa.uncheck(); await page.waitForTimeout(800);
    chk('MS-44', norm(await dateCell(page, 'FAT Start Date')) === '2027-04-28', `un-ticking N/A restores the FAT date`);
  });
  await step('MS-50', async () => {
    await dismissReview(page);
    // Override + Cancel, then Override + Apply
    await msRow(page, 'FAT Start Date').getByRole('button', { name: 'Override' }).click(); await page.waitForTimeout(500);
    const od = msRow(page, 'FAT Start Date').locator('input[type=date]');
    chk('MS-50', await od.isVisible(), `Override opens an inline date with Apply / Cancel`);
    const reason = msRow(page, 'FAT Start Date').locator('input[type=text], textarea');
    chk('MS-51', 'OBSERVE', `override reason field present: ${await reason.count() > 0} (spec does not require one; history records who/when)`);
    await od.fill('2027-04-01'); await msRow(page, 'FAT Start Date').getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(400);
    chk('MS-52', norm(await dateCell(page, 'FAT Start Date')) === '2027-04-28', `Cancel keeps the calculated date`);
    await msRow(page, 'FAT Start Date').getByRole('button', { name: 'Override' }).click(); await page.waitForTimeout(300);
    await msRow(page, 'FAT Start Date').locator('input[type=date]').fill('2027-04-01'); await msRow(page, 'FAT Start Date').getByRole('button', { name: 'Apply' }).click(); await page.waitForTimeout(800);
    const src = flat(await msRow(page, 'FAT Start Date').locator('td').nth(2).innerText());
    chk('MS-53', norm(await dateCell(page, 'FAT Start Date')) === '2027-04-01' && /Override|Manual/i.test(src), `override applied: ${norm(await dateCell(page, 'FAT Start Date'))}; SOURCE "${src}"`);
    chk('MS-54', norm(await dateCell(page, /^Fabrication Start/)) === '2027-02-04', `downstream Fabrication follows the overridden FAT (2027-04-01 − 8 wk = 2027-02-04): ${norm(await dateCell(page, /^Fabrication Start/))}`);
    const ov = await msRow(page, 'Workshop Ship-Out Date').getByRole('button', { name: 'Override' }); await ov.click();
    await msRow(page, 'Workshop Ship-Out Date').locator('input[type=date]').fill('2027-07-15'); await msRow(page, 'Workshop Ship-Out Date').getByRole('button', { name: 'Apply' }).click(); await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const rv = page.locator('div.fixed.inset-0').filter({ hasText: 'Review Milestone Changes' }).last(); await rv.waitFor({ timeout: 10000 });
    const rt = flat(await rv.innerText()); await shot(page, 'ms_review_invalid');
    chk('MS-55', /Workshop Ship-Out must be before the Client DAP Date/.test(rt) && await rv.getByRole('button', { name: 'Save changes' }).isDisabled(), `NEG: Ship-Out after DAP → "Workshop Ship-Out must be before the Client DAP Date", Save changes disabled`);
    chk('MS-56', /Reason for the override \*/i.test(rt) && /In Execution, so an overridden milestone needs a reason/i.test(String(await rv.locator('textarea').getAttribute('placeholder'))), `In Execution: override needs a reason`);
    // 11 Dec 2026: every 2609-01 row is Direct to Site (required = DAP, MSR-A34), so a FAT / Ship-Out override affects 0 rows and no table is shown
    chk('MS-57', /Equipment affected: \d+/.test(rt) && (/Equipment affected: 0\b/.test(rt) || (/REQUIRED DATE/.test(rt) && /PRIORITY/.test(rt))), `review lists affected equipment with required date / latest PO / priority change: "${rt.match(/Equipment affected[^)]*\)/)?.[0]}"`);
    await rv.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(500);
    await msRow(page, 'Workshop Ship-Out Date').getByRole('button', { name: /Reset to System Calculation/ }).click(); await page.waitForTimeout(800);
    chk('MS-58', norm(await dateCell(page, 'Workshop Ship-Out Date')) === '2027-05-19', `"Reset to System Calculation" restores the calculated Ship-Out (${norm(await dateCell(page, 'Workshop Ship-Out Date'))})`);
    await shot(page, 'ms_overrides');
  });
  await step('MS-60', async () => {
    await dismissReview(page);
    const resp = page.waitForResponse(r => r.url().includes(`/projects/${P}/milestones`) && r.request().method() === 'PUT', { timeout: 30000 }).catch(() => null);
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(1200);
    const rv = page.locator('div.fixed.inset-0').last(); const rt = flat(await rv.innerText().catch(() => ''));
    chk('MS-59', /Review Milestone Changes/.test(rt) && /MILESTONE/.test(rt) && /PREVIOUS/.test(rt) && /RECALCULATED \/ NEW/.test(rt) && /Equipment affected: \d+/.test(rt), `Save shows "Review Milestone Changes" (previous → new + equipment affected): "${rt.match(/Equipment affected[^)]*\)/)?.[0] ?? ''}"`);
    const reason = rv.locator('textarea'); const sc = rv.getByRole('button', { name: 'Save changes' });
    if (await reason.count()) { chk('MS-59b', await sc.isDisabled(), `NEG: Save changes disabled until the override reason is given`); await reason.fill('   '); chk('MS-59c', await sc.isDisabled(), `EDGE: whitespace reason still disabled`); await reason.fill('QA PG2 override test'); }
    await shot(page, 'ms_review'); await sc.click();
    const r = await resp; await page.waitForTimeout(1500);
    const m = (await api.get(MS)).body; const c = Object.fromEntries((m?.calculated ?? []).map((x: any) => [x.key, x]));
    chk('MS-60', r?.status() === 200 && iso(m?.clientDapDate) === '2027-06-30' && m?.workshopToSiteWeeks === 6 && m?.fabricationWeeks === 8, `Save → PUT ${r?.status()}; stored DAP ${iso(m?.clientDapDate)} W2S ${m?.workshopToSiteWeeks} Fab ${m?.fabricationWeeks}; toast: ${await toastText(page)}`);
    chk('MS-61', iso(c.fatStart?.date) === '2027-04-01' && /override|user/i.test(String(c.fatStart?.source)) && iso(c.fatStart?.systemDate) === '2027-04-28', `override stored with the system date kept: ${iso(c.fatStart?.date)} (${c.fatStart?.source}; system ${iso(c.fatStart?.systemDate)})`);
    await page.reload(); await openTab(page, 'Milestones').catch(async () => { await openProject(page); await openTab(page, 'Milestones'); });
    chk('MS-62', (await inputs(page).dap.inputValue()) === '2027-06-30', `values persist after reload`);
    const t = flat(await page.locator('main').innerText());
    chk('MS-63', !/Client DAP Date\s*\n?\s*Workshop Ship-Out/.test(t) && !(m?.missingForExecution ?? []).length, `missing-for-execution list clears when complete (${JSON.stringify(m?.missingForExecution)})`);
    chk('MS-64', await page.getByRole('button', { name: 'Confirm milestones' }).isEnabled(), `"Confirm milestones" enabled once complete (not clicked — one-way action)`);
  });
  await step('MS-70', async () => {
    await dismissReview(page);
    await page.getByRole('button', { name: 'History' }).click(); await page.waitForTimeout(1500);
    const t = flat(await page.locator('div.fixed.inset-0').last().innerText().catch(() => ''));
    const h = (await api.get(`${MS}/history`)).body;
    chk('MS-70', /Client DAP|FAT Start/i.test(t) && !/No milestone changes recorded yet/i.test(t), `History lists the save + override (API ${Array.isArray(h) ? h.length : JSON.stringify(h).slice(0, 80)} entries)`);
    await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Close' }).first().click().catch(() => {});
  });

  // ---------------------------------------------------------------- restore
  const back = await api.write('PUT', MS, {
    clientDapDate: orig?.clientDapDate ?? null, workshopToSiteWeeks: orig?.workshopToSiteWeeks ?? null, fatAllowanceWeeks: orig?.fatAllowanceWeeks ?? 3,
    fabricationWeeks: orig?.fabricationWeeks ?? null, fatNotApplicable: !!orig?.fatNotApplicable, fabricationNotApplicable: !!orig?.fabricationNotApplicable,
    overrides: ['workshopShipOut', 'fatStart', 'fabricationStart'].map(key => ({ key, date: null, resetToSystem: true })), reason: 'QA PG2 restore pre-test milestones',
  }, 'purchase guidance v2: restore milestones of 2609-01 to their pre-test values');
  const now = (await api.get(MS)).body;
  chk('MS-98', iso(now?.clientDapDate) === iso(orig?.clientDapDate) && !(now?.calculated ?? []).some((x: any) => /override/i.test(String(x.source))), `restored to original inputs (PUT ${back.status}; DAP ${iso(now?.clientDapDate) || 'empty'}; overrides ${(now?.calculated ?? []).filter((x: any) => /override/i.test(String(x.source))).length})`);
  chk('MS-99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await sa.close();
  verdict('MS');
});
