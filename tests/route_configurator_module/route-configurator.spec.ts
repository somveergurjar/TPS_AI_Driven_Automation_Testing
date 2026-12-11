// Route Configurator (side menu → Route Configurator, Super Admin only): Rules, Route Templates, Locations, Route Durations.
// Each tab: list + counts, casing, "+ New" dialog fields, negative/edge validation, create, edit, active toggle, delete, plus role guard.
// Cases: ROUTE_CONFIGURATOR_TEST_CASES.md (same folder).
//
// Run:  SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Prints RESULT | RC-xx | PASS/FAIL/OBSERVE/BLOCKED | note  and  PG2-VERDICT-RC.
// Data: this is GLOBAL master data. Everything created is named "QA RC <stamp> …" / code QA_RC_<stamp>, is saved INACTIVE (so it cannot change
// any live route), and is deleted by exact name at the end (and at the start, for leftovers of an aborted run). Defaults are never ticked.
import { test, Page, Locator } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { hasCreds } from '../support/loginFlow';
import { shot, flat } from '../support/scratch';
import { chk, verdict, step, stepPage, dialog, optionsOf, isUpper, isTitle, toastText, watchErrors, STAMP } from '../purchase_guidance_module/setup';

const RC = '/api/route-configurator';
const QA = `QA RC ${STAMP}`;
const CODE = `QA_RC_${STAMP}`;
type Kind = 'rules' | 'templates' | 'locations' | 'durations';
const NAME_OF: Record<Kind, (x: any) => string> = {
  rules: x => x.name, templates: x => `${x.code} ${x.name}`, locations: x => x.name, durations: x => `${x.notes ?? ''}`,
};
const idOf = (x: any) => x.routeRuleId ?? x.ruleId ?? x.routeTemplateId ?? x.routeLocationId ?? x.routeDurationId ?? x.durationId ?? x.id;

async function config(api: Api) { return (await api.get(RC)).body ?? {}; }
/** Delete every record this spec owns (name / code / notes starts with "QA RC" or QA_RC_). */
async function cleanup(api: Api) {
  const c = await config(api);
  for (const k of ['rules', 'durations', 'templates', 'locations'] as Kind[]) {
    for (const x of c[k] ?? []) {
      if (!/^(QA RC |QA_RC_)/.test(NAME_OF[k](x)) || x.isSystem) continue;
      const r = await api.write('DELETE', `${RC}/${k}/${idOf(x)}`, null, `route configurator: delete own test ${k} "${NAME_OF[k](x)}"`);
      chk(`RC-cleanup-${k}`, r.ok ? true : 'OBSERVE', `delete "${NAME_OF[k](x)}": ${r.status} ${r.text.slice(0, 100)}`);
    }
  }
}
const tabBtn = (page: Page, name: string) => page.locator('main button').filter({ hasText: new RegExp(`^${name}\\s*\\d*$`) }).first();
async function openTab(page: Page, name: 'Rules' | 'Route Templates' | 'Locations' | 'Route Durations') { await tabBtn(page, name).click(); await page.waitForTimeout(1500); }
async function count(page: Page, name: string) { return parseInt((await tabBtn(page, name).innerText()).match(/(\d+)\s*$/)?.[1] ?? '-1'); }
const rowWith = (page: Page, text: string) => page.locator('main tbody tr', { hasText: text }).first();
async function saveIn(d: Locator) { await d.getByRole('button', { name: 'Save', exact: true }).click(); }
/** Delete a row: accepts a native confirm() if one appears, otherwise clicks the in-app confirm button. */
async function deleteRow(page: Page, text: string) {
  const onDlg = (d: any) => d.accept().catch(() => {}); page.on('dialog', onDlg);
  await rowWith(page, text).getByRole('button', { name: 'Delete' }).click(); await page.waitForTimeout(800);
  const c = dialog(page).getByRole('button', { name: /^(Delete|Confirm|Yes)/ }).last();
  if (await c.isVisible().catch(() => false)) await c.click();
  await page.waitForTimeout(1800); page.off('dialog', onDlg);
}
/** Close any modal left open by a crashed step. */
async function closeAny(page: Page) {
  for (let i = 0; i < 3 && await dialog(page).isVisible().catch(() => false); i++) {
    const c = dialog(page).getByRole('button', { name: /^(Cancel|Close)$/ }).first();
    if (await c.isVisible().catch(() => false)) await c.click(); else await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
}
/** The From / To / Mode selects of leg n (1-based) in the template dialog; From/To hold a "Supplier" option, Mode holds "Sea". */
function leg(page: Page, d: Locator, n: number) {
  // Leg n's own block is the parent of its "Leg n" label. Only leg 1 has a From select; later legs start where the previous leg ends.
  const box = d.getByText(`Leg ${n}`, { exact: true }).locator('xpath=..');
  const ends = box.locator('select').filter({ has: page.locator('option[value="ProjectSite"]') });
  return { from: n === 1 ? ends.nth(0) : box.locator('select[data-none]'), to: n === 1 ? ends.nth(1) : ends.nth(0), mode: box.locator('select').filter({ has: page.locator('option[value="Sea"]') }).first(), box };
}
/** Field inside a dialog by its (upper-case) label text. */
const field = (d: Locator, label: string) => d.locator('label', { hasText: new RegExp(`^${label}`, 'i') }).locator('xpath=following::*[self::input or self::select or self::textarea][1]').first();

test.describe.configure({ mode: 'serial' });

test('Route Configurator: rules, templates, locations, durations (Super Admin)', { tag: ['@smoke', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page); stepPage(page);
  await cleanup(api);
  const c0 = await config(api);

  await page.goto(`${ENV.baseUrl}/route-configurator`);
  await page.locator('text=Route Configurator').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);

  // ---------------------------------------------------------------- page, tabs, counts, precedence text, casing
  await step('RC-01', async () => {
    await closeAny(page);
    const t = flat(await page.locator('main').innerText());
    chk('RC-01', /Route Configurator/.test(t) && /Route rules, templates, locations and the Route-Duration Table/.test(t), `page heading + subtitle`);
    const tabs = ['Rules', 'Route Templates', 'Locations', 'Route Durations'];
    const counts = await Promise.all(tabs.map(x => count(page, x)));
    chk('RC-02', counts.every(n => n >= 0) && counts[1] === (c0.templates ?? []).length && counts[2] === (c0.locations ?? []).length && counts[0] === (c0.rules ?? []).length && counts[3] === (c0.durations ?? []).length,
      `tab counts match API: ${tabs.map((x, i) => `${x}=${counts[i]}`).join(', ')} (api rules=${c0.rules?.length} templates=${c0.templates?.length} locations=${c0.locations?.length} durations=${c0.durations?.length})`);
    chk('RC-03', tabs.every(isTitle), `CASE: tab labels Title Case: ${tabs.join(' / ')}`);
    const order = ['Equipment manual override', 'Exception rules', 'Skid/Module override', 'Route Configurator rules', 'Project default'];
    const pos = order.map(o => t.indexOf(o));
    chk('RC-04', pos.every(p => p >= 0) && pos.every((p, i) => i === 0 || p > pos[i - 1]), `"How a route is chosen" lists the fixed precedence in order: ${order.join(' > ')}`);
    chk('RC-05', /New rules are created inactive/.test(t) && /first active rule whose conditions all match wins/i.test(t), `explains rules start inactive and first active match wins`);
    const hs = (await page.locator('main thead th').allInnerTexts()).map(flat).filter(Boolean);
    chk('RC-06', hs.join('|') === '#|NAME|CONDITIONS|OUTCOME|EXCEPTION|ACTIVE|ACTIONS' && hs.every(isUpper), `Rules columns: ${hs.join(' / ')}`);
  });

  // ================================================================= LOCATIONS
  const LOC = `${QA} LOCATION`;
  await step('RC-10', async () => {
    await closeAny(page);
    await openTab(page, 'Locations');
    const hs = (await page.locator('main thead th').allInnerTexts()).map(flat);
    chk('RC-10', hs.join('|') === 'NAME|TYPE|COUNTRY|ADDRESS|DEFAULT|ACTIVE|ACTIONS', `Locations columns: ${hs.join(' / ')}`);
    const before = await count(page, 'Locations');
    await page.getByRole('button', { name: /New Location/ }).click(); const d = dialog(page); await d.waitFor();
    const t = flat(await d.innerText());
    chk('RC-11', ['NAME', 'TYPE', 'COUNTRY', 'ADDRESS', 'DEFAULT WORKSHOP', 'ACTIVE'].every(x => t.toUpperCase().includes(x)), `New Location fields: Name, Type, Country, Address, Default, Active`);
    const types = await optionsOf(d.locator('select').first());
    chk('RC-12', types.join('|') === 'Workshop|Consolidation|Other', `TYPE options: ${types.join(' / ')}`);
    chk('RC-13', (await d.locator('textarea').first().getAttribute('maxlength')) === '500', `EDGE: address maxlength 500`);
    await saveIn(d); await page.waitForTimeout(1000);
    chk('RC-14', (await d.isVisible()) && (await count(page, 'Locations')) === before, `NEG: Save with empty NAME is refused (dialog stays, count ${before}); message: "${flat(await d.innerText()).match(/[^.]*required[^.]*/i)?.[0] ?? ''}"`);
    await d.locator('input[placeholder^="e.g. TPS Workshop"]').fill('   ');
    await saveIn(d); await page.waitForTimeout(800);
    chk('RC-15', (await count(page, 'Locations')) === before, `EDGE: whitespace-only name is refused`);
    await d.locator('input[placeholder^="e.g. TPS Workshop"]').fill(LOC);
    await d.locator('select').first().selectOption({ label: 'Other' });
    const ctry = d.locator('select').filter({ has: page.locator('option', { hasText: 'SINGAPORE' }) }).first();   // country became a fixed list (10 Dec)
    const ctryOpts = await optionsOf(ctry);
    chk('RC-12b', ctryOpts.length > 1, `COUNTRY is a fixed list now (${ctryOpts.length - 1} countries: ${ctryOpts.slice(1).join(' / ')}); Norway offered=${ctryOpts.some(o => /norway/i.test(o))}`);
    await ctry.selectOption({ label: 'SINGAPORE' });
    await d.locator('textarea').first().fill('1 QA Street, Singapore 000001');
    const active = d.locator('label', { hasText: /^Active$/ }).locator('input');
    if (await active.isChecked().catch(() => false)) await active.uncheck();
    const def = d.locator('label', { hasText: /^Default/ }).locator('input[type=checkbox]').first();
    const defOn = await def.isChecked().catch(() => false);
    chk('RC-16', !defOn, `"Default …" checkbox is unticked by default for a new location (checked=${defOn})`);
    if (defOn) await def.uncheck();   // never change the global default location
    await saveIn(d); await page.waitForTimeout(2000);
    const row = rowWith(page, LOC); const rt = flat(await row.innerText().catch(() => ''));
    chk('RC-17', rt.toUpperCase().includes(LOC.toUpperCase()) && /Other/i.test(rt) && /Singapore/i.test(rt), `created location row: ${rt.slice(0, 160)}; toast: ${await toastText(page)}`);
    chk('RC-18', (await count(page, 'Locations')) === before + 1, `Locations count +1`);
    const api1 = (await config(api)).locations?.find((x: any) => x.name === LOC);
    chk('RC-19', api1 && api1.isActive === false, `saved inactive (isActive=${api1?.isActive})`);
  });
  await step('RC-20', async () => {
    await closeAny(page);
    await rowWith(page, LOC).getByRole('button', { name: 'Edit' }).click(); const d = dialog(page); await d.waitFor();
    chk('RC-20', (await d.locator('input[placeholder^="e.g. TPS Workshop"]').inputValue()) === LOC, `Edit opens prefilled`);
    await d.locator('textarea').first().fill('2 QA Avenue, Singapore 000002'); await saveIn(d); await page.waitForTimeout(1800);
    const at21 = flat(await rowWith(page, LOC).innerText());
    chk('RC-21', at21.toUpperCase().includes('2 QA AVENUE'), `edit saved (address updated): ${at21.slice(0, 160)}`);
    await page.getByRole('button', { name: /New Location/ }).click(); const d2 = dialog(page); await d2.waitFor();
    await d2.locator('input[placeholder^="e.g. TPS Workshop"]').fill(LOC.toLowerCase());
    const a2 = d2.locator('label', { hasText: /^Active$/ }).locator('input'); if (await a2.isChecked().catch(() => false)) await a2.uncheck();
    await saveIn(d2); await page.waitForTimeout(1800);
    const dupes = ((await config(api)).locations ?? []).filter((x: any) => String(x.name).toUpperCase() === LOC.toUpperCase());
    chk('RC-22', dupes.length === 1, `NEG/CASE: duplicate name differing only in case is refused (records: ${dupes.map((x: any) => x.name).join(' | ')}); message: "${flat(await d2.innerText().catch(() => '')).match(/[^.]*(exists|duplicate|already)[^.]*/i)?.[0] ?? ''}"`);
    if (await d2.isVisible().catch(() => false)) await d2.getByRole('button', { name: 'Cancel' }).click();
  });
  await step('RC-23', async () => {
    await closeAny(page);
    const tg = rowWith(page, LOC).locator('button[title*="click to"]').first();
    const t0 = await tg.getAttribute('title');
    await tg.click(); await page.waitForTimeout(1800);
    const t1 = await rowWith(page, LOC).locator('button[title*="click to"]').first().getAttribute('title');
    chk('RC-23', t0 !== t1 && /Active/.test(t1 ?? ''), `active toggle flips state: "${t0}" → "${t1}"`);
    await rowWith(page, LOC).locator('button[title*="click to"]').first().click(); await page.waitForTimeout(1500); // back to inactive
    await deleteRow(page, LOC);
    chk('RC-24', (await page.locator('main tbody tr', { hasText: LOC }).count()) === 0, `delete removes the location`);
  });

  // ================================================================= ROUTE DURATIONS
  const NOTE = `${QA} DURATION`;
  await step('RC-30', async () => {
    await closeAny(page);
    await openTab(page, 'Route Durations');
    const hs = (await page.locator('main thead th').allInnerTexts()).map(flat);
    chk('RC-30', hs.join('|') === 'ORIGIN COUNTRY|DESTINATION COUNTRY|MODE|DURATION (WK)|BREAKDOWN|ACTIVE|NOTES|ACTIONS', `Durations columns: ${hs.join(' / ')}`);
    chk('RC-31', /one combined duration/i.test(flat(await page.locator('main').innerText())) && /Only active rows are used/i.test(flat(await page.locator('main').innerText())), `explains one combined duration; only active rows used`);
    const before = await count(page, 'Route Durations');
    await page.getByRole('button', { name: /New Duration/ }).click(); const d = dialog(page); await d.waitFor();
    const modeSel = d.locator('select').filter({ has: page.locator('option', { hasText: 'Multimodal' }) }).first();
    const modes = await optionsOf(modeSel);
    chk('RC-32', modes.join('|') === 'Sea|Air|Road|Rail|Courier|Multimodal', `TRANSPORT MODE options: ${modes.join(' / ')}`);
    const ctrySel = d.locator('select').filter({ has: page.locator('option', { hasText: 'GERMANY' }) });   // origin / destination are fixed lists now (10 Dec)
    const weeks = d.locator('input[type=number]').first();
    await saveIn(d); await page.waitForTimeout(900);
    chk('RC-33', (await d.isVisible()) && (await count(page, 'Route Durations')) === before, `NEG: empty form is refused`);
    await ctrySel.nth(0).selectOption({ label: 'GERMANY' }); await ctrySel.nth(1).selectOption({ label: 'SINGAPORE' });
    for (const [v, id, why] of [['0', 'RC-34', 'zero weeks'], ['-2', 'RC-35', 'negative weeks'], ['abc', 'RC-36', 'letters']] as const) {
      await weeks.fill('').catch(() => {}); await weeks.type(v).catch(() => {});
      await saveIn(d); await page.waitForTimeout(900);
      const made = ((await config(api)).durations ?? []).some((x: any) => x.notes === NOTE || (/germany/i.test(x.originCountry) && /singapore/i.test(x.destinationCountry) && Number(x.durationWeeks ?? x.weeks) <= 0));
      chk(id, !made && (await d.isVisible()), `NEG: ${why} ("${v}") is refused`);
    }
    await weeks.fill('8.5');
    await d.locator('textarea').first().fill(NOTE);
    const act = d.locator('label', { hasText: /^Active$/ }).locator('input'); if (await act.isChecked().catch(() => false)) await act.uncheck();
    await d.getByRole('button', { name: /Optional breakdown/ }).click(); await page.waitForTimeout(500);
    const bt = flat(await d.innerText());
    chk('RC-37', /Transit/i.test(bt) && /Customs/i.test(bt) && /Inland/i.test(bt) && /Contingency/i.test(bt), `optional breakdown shows Transit / Customs / Inland / Consolidation / Contingency`);
    await saveIn(d); await page.waitForTimeout(2000);
    const rt = flat(await rowWith(page, NOTE).innerText().catch(() => ''));
    chk('RC-38', /Germany/i.test(rt) && /Singapore/i.test(rt) && /8\.5/.test(rt), `created duration row: ${rt.slice(0, 160)}`);
    const saved = ((await config(api)).durations ?? []).find((x: any) => x.notes === NOTE);
    chk('RC-39', saved && saved.isActive === false, `saved inactive (isActive=${saved?.isActive})`);
    await page.getByRole('button', { name: /New Duration/ }).click(); const d2 = dialog(page); await d2.waitFor();
    const c2 = d2.locator('select').filter({ has: page.locator('option', { hasText: 'GERMANY' }) });
    await c2.nth(0).selectOption({ label: 'GERMANY' }); await c2.nth(1).selectOption({ label: 'SINGAPORE' }); await d2.locator('select').filter({ has: page.locator('option', { hasText: 'Multimodal' }) }).first().selectOption({ label: 'Sea' });
    await d2.locator('input[type=number]').first().fill('9'); await d2.locator('textarea').first().fill(`${NOTE} DUP`);
    const a2 = d2.locator('label', { hasText: /^Active$/ }).locator('input'); if (await a2.isChecked().catch(() => false)) await a2.uncheck();
    await saveIn(d2); await page.waitForTimeout(1800);
    const dup = ((await config(api)).durations ?? []).filter((x: any) => String(x.notes ?? '').startsWith(NOTE));
    chk('RC-40', dup.length === 1, `NEG: same lane + mode (GERMANY → SINGAPORE, Sea) is refused as a duplicate (rows: ${dup.length}; letter-case variant is covered by RCQ-D07 via the API); message: "${flat(await d2.innerText().catch(() => '')).match(/[^.]*(exists|duplicate|already)[^.]*/i)?.[0] ?? ''}"`);
    if (await d2.isVisible().catch(() => false)) await d2.getByRole('button', { name: 'Cancel' }).click();
  });
  await step('RC-41', async () => {
    await closeAny(page);
    await rowWith(page, NOTE).getByRole('button', { name: 'Edit' }).click(); const d = dialog(page); await d.waitFor();
    await d.locator('input[type=number]').first().fill('7'); await saveIn(d); await page.waitForTimeout(1800);
    chk('RC-41', /\b7\b/.test(flat(await rowWith(page, NOTE).innerText())), `edit duration to 7 weeks saved`);
    await deleteRow(page, NOTE);
    chk('RC-42', (await page.locator('main tbody tr', { hasText: NOTE }).count()) === 0, `delete removes the duration`);
  });

  // ================================================================= ROUTE TEMPLATES
  const TPL = `${QA} TEMPLATE`;
  await step('RC-50', async () => {
    await closeAny(page);
    await openTab(page, 'Route Templates');
    const hs = (await page.locator('main thead th').allInnerTexts()).map(flat);
    chk('RC-50', hs.join('|') === 'NAME|CODE|LEGS|TYPE|ACTIVE|ACTIONS', `Templates columns: ${hs.join(' / ')}`);
    const sys = ['DIRECT_TO_SITE', 'VIA_WORKSHOP', 'VIA_DENMARK_WORKSHOP', 'VIA_DENMARK_DIRECT'];
    const t = flat(await page.locator('main').innerText());
    chk('RC-51', sys.every(s => t.includes(s)), `4 System templates listed: ${sys.join(', ')}`);
    const sysRow = rowWith(page, 'DIRECT_TO_SITE');
    chk('RC-52', (await sysRow.getByRole('button', { name: 'Delete' }).count()) === 0 && /System/i.test(flat(await sysRow.innerText())), `NEG: System template has no Delete action and shows "System"`);
    chk('RC-53', sys.every(s => /^[A-Z_]+$/.test(s)), `CASE: template codes are UPPER_SNAKE`);
    await page.getByRole('button', { name: /New Template/ }).click(); const d = dialog(page); await d.waitFor();
    const ft = flat(await d.innerText());
    chk('RC-54', ['CODE', 'NAME', 'SORT ORDER', 'DESCRIPTION', 'Active', 'LEGS'].every(x => ft.includes(x)) && /Up to 6 legs/i.test(ft), `New Template fields + "Up to 6 legs" rule`);
    const ends = await optionsOf(leg(page, d, 1).from);
    chk('RC-55', ends.join('|') === 'Supplier|Consolidation|Workshop|Project Site|Other', `leg From/To options: ${ends.join(' / ')}`);
    await saveIn(d); await page.waitForTimeout(900);
    chk('RC-56', await d.isVisible(), `NEG: empty CODE / NAME refused`);
    await d.locator('input[placeholder^="e.g. VIA_CONSOLIDATION"]').fill(CODE.toLowerCase());
    await field(d, 'NAME').fill(TPL);
    for (let i = 0; i < 6; i++) { const add = d.getByRole('button', { name: 'Add leg' }); if (await add.isDisabled().catch(() => true)) break; await add.click(); await page.waitForTimeout(150); }
    const legs = await d.locator('text=/^Leg \\d+$/').count();
    const addDisabled = await d.getByRole('button', { name: 'Add leg' }).isDisabled().catch(() => true);
    chk('RC-57', legs <= 6 && addDisabled, `EDGE: legs capped at 6 (legs=${legs}, Add leg disabled=${addDisabled})`);
    while ((await d.getByRole('button', { name: 'Remove leg' }).count()) > 1) { await d.getByRole('button', { name: 'Remove leg' }).last().click(); await page.waitForTimeout(150); }
    // leg 1: From Consolidation → invalid (first leg must start at Supplier)
    await leg(page, d, 1).from.selectOption({ label: 'Consolidation' }); await page.waitForTimeout(300);
    await saveIn(d); await page.waitForTimeout(900);
    const bad = ((await config(api)).templates ?? []).some((x: any) => String(x.code).toUpperCase() === CODE);
    chk('RC-58', !bad, `NEG: first leg not starting at Supplier is refused; message: "${flat(await d.innerText()).match(/[^.]*(must|first leg)[^.]*/i)?.[0] ?? ''}"`);
    await leg(page, d, 1).from.selectOption({ label: 'Supplier' }); await page.waitForTimeout(300);
    await leg(page, d, 1).to.selectOption({ label: 'Workshop' }); await page.waitForTimeout(300);
    await leg(page, d, 1).mode.selectOption({ label: 'Air' }).catch(() => {});
    await d.getByRole('button', { name: 'Add leg' }).click(); await page.waitForTimeout(400);
    chk('RC-58b', /previous leg ends/i.test((await leg(page, d, 2).box.innerHTML()) ?? ''), `leg 2 "From" is fixed to where leg 1 ends (no free choice)`);
    await leg(page, d, 2).to.selectOption({ label: 'Project Site' }); await page.waitForTimeout(300);
    await leg(page, d, 2).mode.selectOption({ label: 'Sea' }).catch(() => {});
    const prev = flat(await d.innerText()).match(/Route: [^.]*?(?= The first leg|$)/)?.[0] ?? '';
    chk('RC-59', /^Route: Supplier → [^→]*Workshop[^→]* → [^→]*Project Site/.test(prev), `route preview follows the legs: "${prev}"`);
    const act = d.locator('label', { hasText: /^Active$/ }).locator('input'); if (await act.isChecked().catch(() => false)) await act.uncheck();
    await saveIn(d); await page.waitForTimeout(2000);
    const saved = ((await config(api)).templates ?? []).find((x: any) => x.name === TPL);
    chk('RC-60', !!saved, `template created: ${saved ? `${saved.code} legs=${saved.legs?.length} active=${saved.isActive}` : 'missing'}; toast: ${await toastText(page)}`);
    chk('RC-61', saved?.code === CODE, `CASE: code typed lower-case is stored UPPER (${saved?.code})`);
    chk('RC-62', saved?.isActive === false && saved?.isSystem === false && saved?.legs?.length === 2, `saved inactive, not System, 2 legs`);
  });
  await step('RC-63', async () => {
    await closeAny(page);
    await rowWith(page, TPL).getByRole('button', { name: 'Edit' }).click(); const d = dialog(page); await d.waitFor();
    await field(d, 'DESCRIPTION').fill('QA RC edited description'); await saveIn(d); await page.waitForTimeout(1800);
    const saved = ((await config(api)).templates ?? []).find((x: any) => x.name === TPL);
    chk('RC-63', saved?.description === 'QA RC edited description', `edit template description saved`);
    await rowWith(page, 'DIRECT_TO_SITE').getByRole('button', { name: 'Edit' }).click(); const ds = dialog(page); await ds.waitFor();
    const codeIn = ds.locator('input[placeholder^="e.g. VIA_CONSOLIDATION"]');
    chk('RC-64', await codeIn.isDisabled().catch(() => false) || (await codeIn.getAttribute('readonly')) !== null, `NEG: System template code is fixed (input disabled/read-only)`);
    await ds.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(500);
  });

  // ================================================================= RULES
  const R1 = `${QA} RULE ONE`, R2 = `${QA} RULE TWO`;
  await step('RC-70', async () => {
    await closeAny(page);
    await openTab(page, 'Rules');
    await page.getByRole('button', { name: /New Rule/ }).click(); const d = dialog(page); await d.waitFor();
    const t = flat(await d.innerText());
    chk('RC-70', /CONDITIONS \(ALL MUST MATCH\)/.test(t) && /OUTCOMES \(AT LEAST ONE\)/.test(t) && /case-insensitive/i.test(t), `New Rule: conditions (all must match), outcomes (at least one), matching is case-insensitive`);
    const act = d.locator('label', { hasText: /^Active$/ }).locator('input');
    chk('RC-71', !(await act.isChecked().catch(() => true)), `new rule is inactive by default`);
    const tplOpts = await optionsOf(d.locator('select').filter({ has: page.locator('option', { hasText: 'Direct to Site' }) }).first());
    chk('RC-72', ['Direct to Site', 'Via Workshop', 'Via Denmark and Workshop', 'Via Denmark, bypass Workshop'].every(o => tplOpts.includes(o)) && !tplOpts.includes(TPL), `outcome Route template lists active templates only (own inactive template not offered): ${tplOpts.join(' / ')}`);
    const fab = await optionsOf(d.locator('select').filter({ has: page.locator('option', { hasText: 'Client Site' }) }).first());
    chk('RC-73', fab.join('|') === '— None —|TPS Workshop|Client Site', `Fabrication location options: ${fab.join(' / ')}`);
    await d.locator('input[placeholder^="e.g. Control Tops"]').fill(R1);
    await saveIn(d); await page.waitForTimeout(900);
    chk('RC-74', !((await config(api)).rules ?? []).some((x: any) => x.name === R1), `NEG: rule with no outcome is refused; message: "${flat(await d.innerText()).match(/[^.]*(outcome|at least)[^.]*/i)?.[0] ?? ''}"`);
    const lead = d.locator('input[type=number]').first();
    await lead.fill('-3'); await d.locator('select').filter({ has: page.locator('option', { hasText: 'Direct to Site' }) }).first().selectOption({ label: 'Via Workshop' });
    await saveIn(d); await page.waitForTimeout(900);
    chk('RC-75', !((await config(api)).rules ?? []).some((x: any) => x.name === R1 && Number(x.typicalLeadTimeWeeks ?? x.leadTimeWeeks) < 0), `NEG: negative typical lead time refused`);
    await lead.fill('');
    await d.getByRole('button', { name: 'Add condition' }).click(); await page.waitForTimeout(600);
    const ct = flat(await d.innerText());
    chk('RC-76', /Country of origin|Item family|Equipment type|Project site country|Supplier|Manufacturer/i.test(ct), `condition fields offered: "${ct.match(/CONDITIONS[^]*?OUTCOMES/)?.[0]?.slice(0, 200)}"`);
    const val = d.locator('input[type=text], input:not([type])').filter({ hasNot: page.locator('[placeholder^="e.g. Control Tops"]') });
    await val.nth(1).fill('QA-NO-MATCH-ZZZ').catch(() => {}); await val.nth(1).press('Enter').catch(() => {});
    await saveIn(d); await page.waitForTimeout(2000);
    const r = ((await config(api)).rules ?? []).find((x: any) => x.name === R1);
    chk('RC-77', !!r && r.isActive === false, `rule created inactive: ${r ? JSON.stringify({ active: r.isActive, cond: r.conditions?.length }) : 'missing'}; toast: ${await toastText(page)}`);
    const row = flat(await rowWith(page, R1).innerText().catch(() => ''));
    chk('RC-78', /Via Workshop/i.test(row), `rules table row shows outcome "Route: Via Workshop": ${row.slice(0, 200)}`);
  });
  await step('RC-80', async () => {
    await closeAny(page);
    await page.getByRole('button', { name: /New Rule/ }).click(); const d = dialog(page); await d.waitFor();
    await d.locator('input[placeholder^="e.g. Control Tops"]').fill(R2);
    await d.locator('select').filter({ has: page.locator('option', { hasText: 'Client Site' }) }).first().selectOption({ label: 'Client Site' });
    await d.getByRole('button', { name: 'Add condition' }).click(); await page.waitForTimeout(500);
    const val = d.locator('input[type=text], input:not([type])').filter({ hasNot: page.locator('[placeholder^="e.g. Control Tops"]') });
    await val.nth(1).fill('QA-NO-MATCH-YYY').catch(() => {}); await val.nth(1).press('Enter').catch(() => {});
    await d.locator('label', { hasText: /^Exception/ }).locator('input').check();
    await saveIn(d); await page.waitForTimeout(2000);
    const rules = (await config(api)).rules ?? [];
    const r2 = rules.find((x: any) => x.name === R2);
    chk('RC-80', !!r2 && r2.isException === true, `exception rule created (isException=${r2?.isException})`);
    chk('RC-81', /Exception/i.test(flat(await rowWith(page, R2).innerText().catch(() => ''))), `EXCEPTION badge shown in the row`);
    // reorder: move R2 up / R1 down
    const i1 = rules.findIndex((x: any) => x.name === R1), i2 = rules.findIndex((x: any) => x.name === R2);
    const up = rowWith(page, R2).locator('button[title*="up" i], button[aria-label*="up" i]').first();
    if (await up.count()) {
      await up.click(); await page.waitForTimeout(1800);
      const after = (await config(api)).rules ?? [];
      chk('RC-82', after.findIndex((x: any) => x.name === R2) < i2 || after.findIndex((x: any) => x.name === R1) > i1, `move-up reorders the rules (before R1=${i1}, R2=${i2})`);
    } else chk('RC-82', 'OBSERVE', `no move-up button found on own rule row`);
    const topUp = page.locator('main tbody tr').first().locator('button[title*="up" i], button[aria-label*="up" i]').first();
    chk('RC-83', (await topUp.count()) === 0 || await topUp.isDisabled(), `EDGE: first rule's move-up is disabled`);
  });
  await step('RC-84', async () => {
    await closeAny(page);
    const tg = rowWith(page, R1).locator('button[title*="click to"], [role=switch]').first();
    await tg.click(); await page.waitForTimeout(1500);
    const on = ((await config(api)).rules ?? []).find((x: any) => x.name === R1)?.isActive;
    await rowWith(page, R1).locator('button[title*="click to"], [role=switch]').first().click(); await page.waitForTimeout(1500);
    const off = ((await config(api)).rules ?? []).find((x: any) => x.name === R1)?.isActive;
    chk('RC-84', on === true && off === false, `active toggle on own no-match rule: on=${on} then off=${off} (left inactive)`);
    for (const nm of [R1, R2]) await deleteRow(page, nm);
    chk('RC-85', !((await config(api)).rules ?? []).some((x: any) => x.name === R1 || x.name === R2), `delete removes both own rules`);
    await shot(page, 'rc_rules_after');
  });
  await step('RC-86', async () => {
    await closeAny(page);
    await openTab(page, 'Route Templates');
    await deleteRow(page, TPL);
    chk('RC-86', !((await config(api)).templates ?? []).some((x: any) => x.name === TPL), `own (non-System) template can be deleted`);
  });

  chk('RC-99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await cleanup(api);
  await sa.close();
  verdict('RC');
});

test('Route Configurator: Super Admin only (UI guard + API)', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(300_000);
  for (const role of ['engineer', 'clientAdmin', 'workshop', 'plantOwner'] as const) {
    if (!hasCreds(role)) { chk(`RC-ROLE-${role}`, 'BLOCKED', 'no credentials'); continue; }
    const r = await apiAs(browser, role);
    const g = await r.api.get(RC);
    const w = await r.api.write('POST', `${RC}/locations`, { name: `${QA} ROLE PROBE`, type: 'Other', isActive: false }, `route configurator: role ${role} must be refused`).catch(e => ({ status: -1, ok: false, text: String(e) }));
    await r.page.goto(`${ENV.baseUrl}/route-configurator`); await r.page.waitForTimeout(3000);
    const url = r.page.url(); const navLink = await r.page.locator('button:has-text("Route Configurator"), a:has-text("Route Configurator")').count();
    chk(`RC-ROLE-${role}`, g.status === 403 && !w.ok && !url.includes('/route-configurator') && navLink === 0, `${role}: GET ${g.status}, POST ${w.status}, direct URL lands on ${url.replace(ENV.baseUrl, '')}, side-menu link count ${navLink}`);
    await r.close();
  }
  const sa = await apiAs(browser, 'superAdmin'); await cleanup(sa.api); await sa.close();
  verdict('RC-ROLES');
});
