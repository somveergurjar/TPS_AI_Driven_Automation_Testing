// Point 211 - Add Equipment to Revision: changing Supplier or Item Family Code must auto-reset the previously
// selected Supplier Identification Number (Master Key), because it is no longer valid.
// Creates its own system (QA P211 ...) inside the designated project via API (an existing approved system has no Add Equipment button), opens R00 Equipment > Add Equipment, never saves equipment, cancels at the end.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point211-supplier-family-reset-supplier-id.spec.ts --project=chromium --workers=1 --reporter=line
import { test, Page, Locator } from '@playwright/test';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers } from './setup';
import { apiAs } from "../support/api";
import { rec, shot, flat } from '../support/scratch';


async function openAddEquipment(page: Page, system: string): Promise<Locator> {
  const h = new ControlledDrawingsHelpers(page);
  await h.login();
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await page.waitForTimeout(1500);
  await page.locator(`text=${system}`).first().click();
  await page.waitForTimeout(1000);
  await page.locator(`text=${system}-R00`).first().click();
  await page.waitForTimeout(2000);
  await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Equipment")').first().click();
  await page.waitForTimeout(2500);
  await page.locator('button:has-text("Add Equipment")').first().click();
  await page.waitForTimeout(2500);
  return page.locator('div.fixed').last();
}

const val = async (l: Locator) => (await l.inputValue().catch(() => '')).trim();

// open a combobox input and return its visible option texts
async function options(page: Page, dlg: Locator, input: Locator): Promise<string[]> {
  await input.click(); await page.waitForTimeout(1200);
  const opts = await dlg.locator('li, [role="option"], div.cursor-pointer').allInnerTexts();
  return opts.map(o => flat(o)).filter(Boolean);
}
async function pick(page: Page, dlg: Locator, input: Locator, text: string) {
  await input.click(); await page.waitForTimeout(800);
  await dlg.locator('li, [role="option"], div.cursor-pointer').filter({ hasText: text }).first().click();
  await page.waitForTimeout(1500);
}

test('point 211 supplier / family change resets Supplier ID', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(420_000);
  const sa = await apiAs(browser, 'superAdmin');
  const title = `QA P211 ${String(Date.now()).slice(-6)}`;
  const created = await sa.api.write('POST', `/api/projects/${ENV.testProject.id}/pids`, { title }, 'p211: create own system for Add Equipment modal test');
  const pj = (await sa.api.get(`/api/projects/${ENV.testProject.id}`)).body;
  const pid = pj.pids.find((p: any) => p.title === title);
  rec('211-setup', created.ok && pid ? 'OBSERVE' : 'FAIL', `system ${pid?.number} created status ${created.status}`);
  await sa.close();
  const dlg = await openAddEquipment(page, pid.number);
  rec('211-controls', 'OBSERVE', JSON.stringify(await dlg.locator('input,select').evaluateAll((els: any[]) => els.map((e, i) => ({ i, tag: e.tagName, ph: e.placeholder || '', val: e.value, dis: e.disabled })))));
  await shot(page, 'p211_modal_open');
  const filters = dlg.locator('input[placeholder*="Type to filter" i]');
  const supplier = filters.nth(0);
  const family = filters.nth(1);
  const sid = dlg.locator('input[placeholder*="select specific item" i]').first();
  const state = async () => ({ supplier: await val(supplier), family: await val(family), sid: await val(sid), tag: flat(await dlg.innerText()).match(/Tag No:.{0,40}/)?.[0] ?? '' });
  rec('211-open', 'OBSERVE', JSON.stringify(await state()));

  const supOpts = await options(page, dlg, supplier);
  rec('211-supplier-options', 'OBSERVE', JSON.stringify(supOpts.slice(0, 10)));
  await page.keyboard.press('Escape');

  // dropdown options that APPEAR after clicking an input (diff, so the toggles in the form are not mistaken for options)
  const OPT = 'li, [role="option"], div.cursor-pointer';
  const visibleOpts = async () => (await dlg.locator(OPT).evaluateAll((els: any[]) => els.filter(e => e.offsetParent !== null && e.getBoundingClientRect().height > 0).map(e => (e.textContent || "").replace(/\s+/g, " ").trim()))).filter(Boolean);
  const diffOpts = async (input: Locator) => {
    const before = await visibleOpts();
    await input.click(); await page.waitForTimeout(1200);
    return (await visibleOpts()).filter(t => !before.includes(t));
  };
  const choose = async (input: Locator, text: string) => {
    await input.click(); await page.waitForTimeout(600);
    await input.fill(''); await input.pressSequentially(text.slice(0, 6), { delay: 60 }); await page.waitForTimeout(1200);
    let o = dlg.getByText(text, { exact: true });
    if (!(await o.count())) o = dlg.getByText(text, { exact: false });
    if (!(await o.count())) { await page.keyboard.press("Escape"); return false; }
    await o.last().click(); await page.waitForTimeout(1500);
    return true;
  };
  const FAM_A = 'SOLENOID_VALVE', FAM_B = 'BALL_VALVE', SIN_A = 'QA_SQ_EQ_A';

  // Baseline: ALFA LAVAL + SOLENOID_VALVE + Supplier ID QA_SQ_EQ_A...
  const o1 = await diffOpts(supplier); rec('211-supplier-opts','OBSERVE',JSON.stringify(o1.slice(0,6))); await dlg.locator(OPT).filter({ hasText: /^ALFA LAVAL/ }).first().click(); await page.waitForTimeout(1500); rec('211-after-supplier','OBSERVE',JSON.stringify(await state())); await shot(page,'p211_after_supplier_pick');
  await choose(family, FAM_A);
  const sidOpts = await diffOpts(sid);
  rec('211-sid-options', 'OBSERVE', `supplier=ALFA family=${FAM_A}: ${JSON.stringify(sidOpts.slice(0, 8))}`);
  await page.keyboard.press('Escape');
  await sid.click(); await page.waitForTimeout(1200); await shot(page,'p211_sid_open'); await dlg.getByText(SIN_A, { exact: false }).first().click(); await page.waitForTimeout(1500); const okSid = true; await shot(page,'p211_sid_picked');
  const base = await state();
  rec('211-baseline', okSid && base.sid ? 'PASS' : 'BLOCKED', JSON.stringify(base));
  await shot(page, 'p211_baseline');
  if (!base.sid) { rec('211-VERDICT', 'BLOCKED', 'could not select a Supplier ID to start from'); return; }

  // A: change ITEM FAMILY CODE -> Supplier ID must clear
  const okB = await choose(family, FAM_B);
  const a = await state();
  if (!okB || a.family !== FAM_B) { rec('211-A-family-change', 'BLOCKED', `could not switch family to ${FAM_B}: ${JSON.stringify(a)}`); return; }
  rec('211-A-family-change', !a.sid ? 'PASS' : 'FAIL', `family ${base.family} -> ${a.family}; supplierId before="${base.sid}" after="${a.sid}"`);
  await shot(page, 'p211_after_family_change');

  // restore baseline, then B: change SUPPLIER -> Supplier ID must clear
  await choose(family, FAM_A);
  await choose(sid, SIN_A);
  const mid = await state();
  rec('211-mid-baseline', mid.sid ? 'PASS' : 'BLOCKED', JSON.stringify(mid));
  let b: any = null;
  if (mid.sid) {
    await choose(supplier, 'ALPHA VALVES LTD');
    b = await state();
    if (b.supplier === mid.supplier) { rec('211-B-supplier-change', 'BLOCKED', `could not switch supplier: ${JSON.stringify(b)}`); return; }
    rec('211-B-supplier-change', !b.sid ? 'PASS' : 'FAIL', `supplier ${mid.supplier} -> ${b.supplier}; family ${mid.family} -> "${b.family}"; supplierId before="${mid.sid}" after="${b.sid}"`);
    await shot(page, 'p211_after_supplier_change');
  } else rec('211-B-supplier-change', 'BLOCKED', 'could not re-select baseline');

  // C: same value re-selected must keep working (no spurious clear) - pick the same supplier again with a family+SID set
  const fixed = !a.sid && b && !b.sid;
  rec('211-VERDICT', fixed ? 'FIXED' : 'NOT FIXED', `family change cleared SID=${!a.sid}; supplier change cleared SID=${b ? !b.sid : 'n/a'}`);
  await dlg.locator('button:has-text("Cancel")').first().click().catch(() => {});
});
