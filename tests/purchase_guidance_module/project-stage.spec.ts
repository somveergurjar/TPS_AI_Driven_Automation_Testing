// Execution-stage review on the second assigned project 2611-01 (id 44). Spec "Execution-Stage Review", "Site location", Q10; guide 7.3.
//   * A project already In Execution without milestones/site must prompt the review when opened (Q10).
//   * Moving to In Execution must open a mandatory milestone review and is blocked until milestones are complete + confirmed
//     and the site location is confirmed.
//   * Leaving In Execution (→ Won) and coming back.
//   * Own site "QA PG2 SITE STAGE …" picked as Delivery Site, confirmed; milestones entered and confirmed ("Confirm milestones" is
//     one-way; allowed here because 2611-01 must end In Execution with confirmed milestones anyway).
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section K.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/project-stage.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: writes only on project 2611-01 (user-approved, 09 Dec 2026) and on its own site. End state: 2611-01 In Execution, site + milestones confirmed.
import { test, Page } from '@playwright/test';
import { apiAs, Api } from '../support/api';
import { flat, shot } from '../support/scratch';
import { loginAs } from '../support/loginFlow';
import { P2, QA, STAMP, chk, verdict, step, stepPage, openProject, openTab } from './setup';

const SITE = `${QA} SITE STAGE ${STAMP}`;
const MS = `/api/projects/${P2.id}/milestones`;

/** Back to the Projects list (the app keeps the session in memory, so no page.goto). */
/** Reload (refreshes cached lists such as sites); log in again if the reload dropped the session. */
async function fresh(page: Page) {
  await page.reload(); await page.waitForTimeout(3000);
  if (await page.getByRole('button', { name: /Continue to Verification/ }).isVisible().catch(() => false)) { await loginAs(page, 'superAdmin'); await page.waitForTimeout(2000); }
}
async function toList(page: Page) {
  await fresh(page);
  await page.locator('text=Projects').first().click(); await page.locator('input[placeholder="Search Projects..."]').waitFor({ timeout: 20000 });
}
async function openP2(page: Page) { await fresh(page); await openProject(page, P2.number); }
async function openEdit(page: Page) {
  await toList(page);
  const s = page.locator('input[placeholder="Search Projects..."]');
  if (await s.isVisible().catch(() => false)) { await s.fill(P2.number); await page.waitForTimeout(2000); }
  await page.getByRole('button', { name: 'Edit Project' }).first().click();
  await page.getByText('PROJECT SITE LOCATION').first().waitFor({ timeout: 30000 });
  const head = flat(await page.locator('main').innerText()).slice(0, 120);
  if (!head.includes(P2.number)) throw new Error(`Edit Project opened the wrong project (${head.slice(0, 60)}) — stop before writing`);
}
async function editMode(page: Page) {
  await page.mouse.wheel(0, -5000);
  if (!(await page.getByRole('button', { name: 'Save Changes' }).isVisible().catch(() => false)))
    await page.locator('main button:has(svg.lucide-pencil), main button:has(svg.lucide-pen), main button:has(svg.lucide-square-pen)').first().click();
  await page.getByRole('button', { name: 'Save Changes' }).waitFor({ timeout: 10000 });
}
const stageSel = (page: Page) => page.locator('select').filter({ has: page.locator('option', { hasText: 'In Execution' }) }).first();
const proj = async (api: Api) => (await api.get(`/api/projects/${P2.id}`)).body;
const ms = async (api: Api) => (await api.get(MS)).body;
/** Save, then describe whatever appears (dialog / toast / inline error). */
async function saveAndRead(page: Page, tag: string) {
  await page.getByRole('button', { name: 'Save Changes' }).click(); await page.waitForTimeout(2500);
  await shot(page, `stage_${tag}`);
  const dlg = page.locator('div.fixed.inset-0').last();
  const dlgText = (await dlg.isVisible().catch(() => false)) ? flat(await dlg.innerText()) : '';
  const toast = flat(await page.locator('[data-sonner-toast], [role=status], [role=alert]').allInnerTexts().then(a => a.join(' | ')).catch(() => ''));
  const inline = flat(await page.locator('main .text-red-500, main .text-red-600, main [class*=text-red]').allInnerTexts().then(a => a.join(' | ')).catch(() => ''));
  return { dlg, dlgText, toast, inline };
}

test('Project stage + execution-stage review (2611-01)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page; stepPage(page);
  const p0 = await proj(api); const m0 = await ms(api);
  chk('ST-00', p0?.projectNumber === P2.number, `project ${P2.id} = ${p0?.projectNumber}, stage ${p0?.stage}, client ${p0?.clientName}, siteLocation ${JSON.stringify(p0?.siteLocation)?.slice(0, 80)}, milestones exists=${m0?.exists} confirmed=${m0?.isConfirmed}`);
  if (p0?.projectNumber !== P2.number) { verdict('ST'); return; }
  const clientId = p0.clientId;

  // ---------------------------------------------------------------- existing In Execution project without milestones / site (Q10)
  await step('ST-01', async () => {
    chk('ST-01', p0.stage !== 'In Execution' || (!!m0?.isConfirmed && !!p0.siteLocation), `an In Execution project has confirmed milestones and a confirmed site (${p0.stage}; milestones exists=${m0?.exists}, confirmed=${m0?.isConfirmed}; site ${p0.siteLocation ? 'set' : 'none'})`);
    await openP2(page); await page.waitForTimeout(3000);
    const modal = page.locator('div.fixed.inset-0'); const mt = (await modal.count()) ? flat(await modal.last().innerText()) : '';
    await shot(page, 'stage_open_in_execution');
    if (p0.stage === 'In Execution') chk('ST-02', /milestone/i.test(mt), `Q10: opening an In Execution project with no milestones prompts the mandatory review (modal: "${mt.slice(0, 120) || 'none'}")`);
    await openTab(page, 'Milestones'); await page.waitForTimeout(1500);
    const t = flat(await page.locator('main').innerText());
    chk('ST-03', /required|must be completed|mandatory|not confirmed/i.test(t), `Milestones tab tells the user milestones are required/not confirmed ("${(t.match(/(Not confirmed|required[^.]{0,60}|mandatory[^.]{0,60})/i)?.[0] ?? '').slice(0, 80)}")`);
    await openEdit(page);
    const et = flat(await page.locator('main').innerText());
    if (p0.stage === 'In Execution') chk('ST-04', !/Preliminary/.test(et), `CONSISTENCY: site badge on an In Execution project (badge "${et.match(/Preliminary|Confirmed/)?.[0]}", text "It must be confirmed before the project can move to In Execution")`);
    await editMode(page);
    const cb = page.getByText('I confirm this is the actual project delivery location').locator('..').locator('input[type=checkbox]').first();
    chk('ST-05', await cb.isDisabled().catch(() => false), `NEG: "I confirm…" checkbox disabled while no Delivery Site is chosen`);
    await page.getByRole('button', { name: 'Cancel' }).first().click(); await page.waitForTimeout(800);
  });

  // ---------------------------------------------------------------- leave In Execution, then try to come back without data
  await step('ST-10', async () => {
    if (p0.stage !== 'In Execution') chk('ST-10', 'OBSERVE', `start stage is ${p0.stage} (left by an earlier run) — In Execution → Won step skipped`);
    const r = p0.stage === 'In Execution' ? await (async () => { await openEdit(page); await editMode(page); await stageSel(page).selectOption('Won'); return saveAndRead(page, 'to_won'); })() : { dlg: page.locator('none'), dlgText: '', toast: '', inline: '' };
    if (r.dlgText) { const ok = r.dlg.getByRole('button', { name: /Confirm|Continue|Save|Yes/ }).last(); if (await ok.isVisible().catch(() => false)) { await ok.click(); await page.waitForTimeout(2000); } }
    const p1 = await proj(api);
    if (p0.stage === 'In Execution') chk('ST-10', p1?.stage === 'Won', `stage In Execution → Won saved (${p1?.stage}; dialog "${r.dlgText.slice(0, 100)}"; toast "${r.toast.slice(0, 80)}")`);
    if (p0.stage === 'In Execution') chk('ST-11', 'OBSERVE', `leaving In Execution asks for nothing / says: "${(r.dlgText || r.toast || r.inline).slice(0, 160)}"`);

    if (p1?.stage !== 'Won') return;
    await openEdit(page); await editMode(page);
    await stageSel(page).selectOption('In Execution');
    const r2 = await saveAndRead(page, 'to_exec_without_data');
    const p2 = await proj(api);
    chk('ST-12', p2?.stage === 'Won', `NEG: cannot enter In Execution without confirmed milestones and site → stage stays ${p2?.stage}`);
    chk('ST-13', /milestone/i.test(r2.dlgText + r2.inline + r2.toast) || 'OBSERVE', `with no site, only the site error is shown; the milestone review opens once the site is confirmed (ST-40) (dialog "${r2.dlgText.slice(0, 120)}"; inline "${r2.inline.replace(/[*| ]+\|/g, '').slice(0, 160)}")`);
    chk('ST-14', /site|location/i.test(r2.dlgText + r2.toast + r2.inline), `the user is told the site location must be confirmed`);
    if (r2.dlgText) {
      const go = r2.dlg.getByRole('button', { name: /Confirm|Continue|Save|Move/ }).last();
      if (await go.isVisible().catch(() => false)) { chk('ST-15', await go.isDisabled(), `NEG: review dialog's continue button disabled while DAP / ship-out are empty (${await go.innerText()})`); }
      await r2.dlg.getByRole('button', { name: /Cancel|Close/ }).first().click().catch(() => page.keyboard.press('Escape'));
    }
    const p3 = await proj(api);
    if (p3?.stage === 'In Execution') chk('ST-16', false, `DEFECT: project went back to In Execution with milestones exists=${(await ms(api))?.exists} and site ${JSON.stringify(p3.siteLocation)?.slice(0, 60)}`);
  });

  // ---------------------------------------------------------------- site: create own, pick, confirm
  let siteId: number | undefined;
  await step('ST-20', async () => {
    for (const old of ((await api.get(`/api/clients/${clientId}/sites`, { includeInactive: true })).body ?? []) as any[])
      if (old.isActive && String(old.siteName).startsWith(`${QA} SITE STAGE`) && !old.projectCount) await api.write('DELETE', `/api/clients/${clientId}/sites/${old.clientSiteId}`, undefined, `deactivate own unused site ${old.siteName}`);
    const c = await api.write('POST', `/api/clients/${clientId}/sites`, {
      siteName: SITE, deliveryAddress: 'QA street 9\nAarhus', country: 'Denmark', postalCode: '8000', nearestPortOrAirport: 'Port of Aarhus / AAR',
      timeZone: 'Europe/Copenhagen', dapNamedDestination: 'DAP QA stage gate', deliveryInstructions: `${QA} stage test`, isActive: true,
    }, 'purchase guidance v2: own site for 2611-01 stage test');
    siteId = c.body?.clientSiteId;
    chk('ST-20', !!siteId, `own site created (${c.status} ${c.text.slice(0, 100)})`);
    if (!siteId) return;
    await openEdit(page); await editMode(page);
    const opt = page.locator('select option', { hasText: SITE }).first();
    await opt.waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
    const ds = page.locator('select').filter({ has: page.locator('option', { hasText: SITE }) }).first();
    const allOpts = await page.locator('select').filter({ has: page.locator('option', { hasText: /Select delivery site/ }) }).first().locator('option').allInnerTexts().catch(() => [] as string[]);
    chk('ST-21', (await ds.count()) === 1, `Delivery Site dropdown lists the new active site (options: ${allOpts.map(flat).join(' / ').slice(0, 200)})`);
    chk('ST-21b', !allOpts.some(o => /QA PG2 SITE \d+ NARNIA|QA PG2 SITE \d+$/.test(flat(o))), `inactive (deactivated) sites are not offered`);
    if (!(await ds.count())) { await page.getByRole('button', { name: 'Cancel' }).first().click(); return; }
    await ds.selectOption(await opt.getAttribute('value') ?? { label: SITE }); await page.waitForTimeout(800);
    const vals = await page.locator('main input').evaluateAll(x => x.map((e: any) => `${e.value}${e.readOnly || e.disabled ? '(ro)' : ''}`));
    chk('ST-22', vals.some(v => v.startsWith(SITE) && v.endsWith('(ro)')) && vals.some(v => /Denmark/.test(v)), `site name / country auto-filled read-only (${vals.filter(Boolean).join(', ').slice(0, 200)})`);
    const cb = page.getByText('I confirm this is the actual project delivery location').locator('..').locator('input[type=checkbox]').first();
    chk('ST-23', !(await cb.isDisabled()), `"I confirm…" enabled once a site with Time Zone + DAP is chosen`);
    await cb.check();
    const r = await saveAndRead(page, 'site_confirmed');
    let p = await proj(api); for (let i = 0; i < 10 && !p?.siteLocation; i++) { await page.waitForTimeout(1500); p = await proj(api); }
    chk('ST-24', JSON.stringify(p?.siteLocation ?? '').includes(SITE) || p?.siteLocation?.clientSiteId === siteId, `site saved on 2611-01 (${JSON.stringify(p?.siteLocation)?.slice(0, 160)}; ${r.toast.slice(0, 60)})`);
    chk('ST-25', /confirm/i.test(JSON.stringify(p?.siteLocation ?? '')), `site location stored as confirmed (${JSON.stringify(p?.siteLocation)?.slice(0, 200)})`);
    await openEdit(page); await page.getByText(/Confirmed by/).first().waitFor({ timeout: 15000 }).catch(() => {});
    chk('ST-26', /Confirmed by/.test(flat(await page.locator('main').innerText())), `badge now "Confirmed by <user> on <date>"`);
  });

  // ---------------------------------------------------------------- milestones: enter, try stage before confirming, confirm
  await step('ST-30', async () => {
    const mPre = await ms(api); if (mPre?.isConfirmed) { chk('ST-30', 'OBSERVE', `milestones already confirmed (${mPre.confirmedAt}) — entry step skipped`); }
    const put = mPre?.isConfirmed ? { status: 200 } as any : await api.write('PUT', MS, { clientDapDate: '2027-09-30', workshopToSiteWeeks: 6, fatAllowanceWeeks: 3, fabricationWeeks: 10, fatNotApplicable: false, fabricationNotApplicable: false, overrides: [], reason: null }, 'purchase guidance v2: milestones on 2611-01 (Won stage)');
    const m = await ms(api);
    if (!mPre?.isConfirmed) chk('ST-30', put.status < 300 && m?.exists && !m?.isConfirmed, `milestones entered (no overrides, so no reason needed) on stage ${(await proj(api))?.stage} (${put.status}; exists=${m?.exists}, confirmed=${m?.isConfirmed})`);
    const p = await proj(api);
    if (p?.stage === 'Won') {
      await openEdit(page); await editMode(page); await stageSel(page).selectOption('In Execution');
      const r = await saveAndRead(page, 'to_exec_unconfirmed');
      chk('ST-31', 'OBSERVE', `stage change with milestones entered but NOT confirmed: dialog "${r.dlgText.slice(0, 220)}" toast "${r.toast.slice(0, 80)}"`);
      if (r.dlgText) {
        const go = r.dlg.getByRole('button', { name: /Confirm milestones|Confirm|Continue/ }).last();
        chk('ST-32', /DAP|Ship-Out/i.test(r.dlgText) && /assum|calculated|weeks/i.test(r.dlgText), `review shows DAP, Ship-Out and the calculated assumptions`);
        if (await go.isEnabled().catch(() => false)) { await go.click(); await page.waitForTimeout(3000); await shot(page, 'stage_review_confirmed'); }
        else await r.dlg.getByRole('button', { name: /Cancel|Close/ }).first().click().catch(() => {});
      }
    }
    const m2 = await ms(api); const p2 = await proj(api);
    if (p2?.stage !== 'In Execution' && !m2?.isConfirmed) {
      await openP2(page); await openTab(page, 'Milestones'); await page.waitForTimeout(1500);
      const b = page.getByRole('button', { name: 'Confirm milestones' });
      chk('ST-33', await b.isEnabled().catch(() => false), `"Confirm milestones" enabled once DAP / durations are complete`);
      page.once('dialog', d => d.accept().catch(() => {}));
      await b.click(); await page.waitForTimeout(1500);
      const c = page.locator('div.fixed.inset-0').last(); if (await c.isVisible().catch(() => false)) { await shot(page, 'stage_confirm_dialog'); await c.getByRole('button', { name: /Confirm/ }).last().click().catch(() => {}); await page.waitForTimeout(2500); }
    }
    const m3 = await ms(api);
    chk('ST-34', !!m3?.isConfirmed, `milestones confirmed (confirmed=${m3?.isConfirmed}, by ${m3?.confirmedByName ?? m3?.confirmedBy ?? '?'} at ${m3?.confirmedAt ?? '?'})`);
    await openP2(page); await openTab(page, 'Milestones'); await page.waitForTimeout(1500);
    chk('ST-35', /Confirmed/.test(flat(await page.locator('main').innerText())), `Milestones tab shows "Confirmed"`);
  });

  // ---------------------------------------------------------------- back to In Execution with everything confirmed
  await step('ST-40', async () => {
    let p = await proj(api);
    if (p?.stage !== 'In Execution') {
      await openEdit(page); await editMode(page);
      const cb40 = page.getByText('I confirm this is the actual project delivery location').locator('..').locator('input[type=checkbox]').first();
      const was = await cb40.isChecked().catch(() => false);
      chk('ST-39', was, `CONSISTENCY: an already-confirmed site keeps "I confirm…" ticked when the form is edited (checked=${was})`);
      await stageSel(page).selectOption('In Execution');
      let r = await saveAndRead(page, 'to_exec_ok');
      if ((await proj(api))?.stage !== 'In Execution' && !was && await cb40.isEnabled().catch(() => false)) {
        await cb40.check(); r = await saveAndRead(page, 'to_exec_ok_reticked');
        chk('ST-39b', 'OBSERVE', `after re-ticking "I confirm…" the save goes on (dialog: "${r.dlgText.slice(0, 60)}")`);
      }
      if (/Milestone Review/.test(r.dlgText)) {
        const d = r.dlg;
        chk('ST-40a', ['Client DAP Date', 'Workshop Ship-Out Date', 'FAT Start Date', 'Material Required at Workshop', 'Site-required Date', 'System Calculated', 'Override', 'History'].every(x => r.dlgText.includes(x)),
          `review shows DAP, durations, every calculated date with source, Override and History`);
        const confirmBtn = d.getByRole('button', { name: 'Confirm milestones' });
        const dap = d.locator('input[type=date]').first(); const dapVal = await dap.inputValue();
        await dap.fill(''); await page.waitForTimeout(600);
        chk('ST-40b', await confirmBtn.isDisabled().catch(() => false), `NEG: "Confirm milestones" disabled with an empty Client DAP Date`);
        await dap.fill(dapVal); await page.waitForTimeout(600);
        page.once('dialog', x => x.accept().catch(() => {}));
        await confirmBtn.click(); await page.waitForTimeout(3500); await shot(page, 'stage_review_confirmed');
        const c2 = page.locator('div.fixed.inset-0').last();
        if (await c2.isVisible().catch(() => false)) { const t2 = flat(await c2.innerText()); chk('ST-40c', 'OBSERVE', `after Confirm milestones: "${t2.slice(0, 200)}"`); const ok = c2.getByRole('button', { name: /Confirm|Save|Continue|Yes/ }).last(); if (await ok.isEnabled().catch(() => false)) { await ok.click(); await page.waitForTimeout(3000); } }
        r = { ...r, dlgText: 'Milestone Review confirmed' };
      }
      p = await proj(api); for (let i = 0; i < 8 && p?.stage !== 'In Execution'; i++) { await page.waitForTimeout(1500); p = await proj(api); }
      chk('ST-40', p?.stage === 'In Execution', `with milestones + site confirmed the project enters In Execution (${p?.stage}; review "${r.dlgText.slice(0, 120)}")`);
    } else chk('ST-40', 'OBSERVE', 'project already In Execution');
    const m = await ms(api);
    chk('ST-41', !!m?.isConfirmed && !!p?.siteLocation, `end state: ${p?.stage}, milestones confirmed=${m?.isConfirmed}, site ${p?.siteLocation ? 'set' : 'none'}`);
    if (p?.stage === 'In Execution') { const clr = await api.write('PUT', MS, { clientDapDate: null, workshopToSiteWeeks: null, fatAllowanceWeeks: 3, fabricationWeeks: null, fatNotApplicable: false, fabricationNotApplicable: false, overrides: [], reason: `${QA} must fail` }, 'purchase guidance v2: NEG clear milestones while In Execution');
    chk('ST-42', clr.status >= 400, `NEG: In Execution milestones cannot be cleared (${clr.status} ${clr.text.slice(0, 100)})`); }
    const hist = (await api.get(`/api/projects/${P2.id}/milestones/history`)).body;
    chk('ST-43', JSON.stringify(hist ?? '').length > 2, `milestone history records the entry / confirmation (${Array.isArray(hist) ? hist.length : '?'} rows)`);
    if (siteId && (await proj(api))?.stage === 'In Execution' && (await proj(api))?.siteLocation) {
      const del = await api.write('DELETE', `/api/clients/${clientId}/sites/${siteId}`, undefined, 'NEG: deactivate a site used by a project');
      chk('ST-44', 'OBSERVE', `deactivating a site in use by 2611-01 → ${del.status} ${del.text.slice(0, 120)}`);
      if (del.status < 300) { const pp = await proj(api); chk('ST-45', !!pp?.siteLocation, `project keeps its delivery address after the site is deactivated (${JSON.stringify(pp?.siteLocation)?.slice(0, 80)})`); }
    }
  });

  await sa.close();
  verdict('ST');
});
