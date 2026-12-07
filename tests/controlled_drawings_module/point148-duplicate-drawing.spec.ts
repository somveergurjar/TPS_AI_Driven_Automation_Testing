// GC point 148 – duplicate controlled drawing rules. Project 2609-01 ONLY, brand-new records.
//  - Duplicate title: allowed, but warn before saving (names the existing drawing)
//  - Duplicate Drawing Number: not allowed
//  - Duplicate revision for the same Drawing Number: not allowed
//  - Same title + type + category + scope + linked object: STRONGER warning
// Runs once per role (TPS Engineer, Super Admin). Results are printed as "P148 | <role> | <case> | PASS/FAIL | detail".
import { test, expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers, SELECTORS, TEST_CONFIG } from './setup';

test.setTimeout(420000);

const ROLES = [
  { name: 'TPS Engineer', creds: TEST_CONFIG.tpsEngineer },
  { name: 'Super Admin', creds: TEST_CONFIG.credentials },
];

// Logs the verdict line AND asserts it (soft: every case is checked, one failure does not hide the rest).
const res = (role: string, c: string, ok: boolean | null, d: string) => {
  console.log(`P148 | ${role} | ${c} | ${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} | ${d}`);
  if (ok !== null) expect.soft(ok, `P148 | ${role} | ${c} | ${d}`).toBe(true);
};

async function bodyText(page: Page) { return (await page.locator('body').innerText()).replace(/\n+/g, ' | '); }

/** Text of the area between the Title field and the Drawing Type label (where the warning renders). */
async function warningText(page: Page): Promise<string> {
  const t = await bodyText(page);
  const a = t.indexOf('TITLE *');
  const b = t.indexOf('DRAWING TYPE *');
  return a >= 0 && b > a ? t.slice(a + 7, b).trim() : '';
}

async function openModal(page: Page) {
  await page.locator(SELECTORS.addDrawingButton).first().click();
  await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
}

async function fill(page: Page, o: { title: string; type?: string; category?: string; system?: string }) {
  await page.fill(SELECTORS.drawingTitleInput, o.title);
  await page.waitForTimeout(1200);
  if (o.type) { await page.locator('select').first().selectOption({ label: o.type }); await page.waitForTimeout(600); }
  if (o.category) { await page.locator('select').nth(1).selectOption({ label: o.category }).catch(() => {}); await page.waitForTimeout(600); }
  if (o.system) { await page.getByText(o.system, { exact: false }).first().click(); await page.waitForTimeout(800); }
  await page.waitForTimeout(800);
}

const cancel = (page: Page) => page.locator('button:has-text("Cancel")').first().click().catch(() => {});

async function listRows(page: Page, titleFragment: string) {
  const f = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  await f.fill(titleFragment);
  await page.waitForTimeout(1500);
  const rows = page.locator('tbody tr').filter({ hasText: titleFragment });
  const out: string[] = [];
  for (let i = 0; i < await rows.count(); i++) out.push((await rows.nth(i).locator('td').first().innerText()).trim());
  return out;
}

for (const role of ROLES) {
  test(`P148 duplicate drawing rules – ${role.name}`, { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => {
    const R = role.name;
    const helpers = new ControlledDrawingsHelpers(page);
    await helpers.login(role.creds.email, role.creds.password);
    await helpers.openProjectBySearchTerm(ENV.testProject.number);
    await helpers.openProjectDrawingsTab();
    const seed = Date.now().toString().slice(-6);
    const T1 = `P148 ${R === 'Super Admin' ? 'SA' : 'ENG'} BASE ${seed}`;
    const T2 = `P148 ${R === 'Super Admin' ? 'SA' : 'ENG'} LINKED ${seed}`;
    const WARN = /already exists in this project/i;

    // ---- POSITIVE 1: unique title, no warning, drawing created ----
    await openModal(page);
    await fill(page, { title: T1, type: 'Layout', category: 'General' });
    const w0 = await warningText(page);
    res(R, 'P1 unique title shows NO warning', !WARN.test(w0), JSON.stringify(w0));
    const numField = await page.locator('text=DRAWING NO. (AUTO-ASSIGNED)').locator('xpath=following::*[1]').innerText().catch(() => '');
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForTimeout(3500);
    const base = await listRows(page, T1);
    res(R, 'P1 unique drawing created', base.length === 1, `rows=${JSON.stringify(base)} (number shown in modal: ${numField.trim()})`);

    // ---- POSITIVE 2: duplicate title only (different type/category) -> warning, can still create ----
    await openModal(page);
    await page.fill(SELECTORS.drawingTitleInput, T1);
    await page.waitForTimeout(1500);
    const wTitleOnly = await warningText(page);
    res(R, 'P2 duplicate title warns while typing', WARN.test(wTitleOnly), JSON.stringify(wTitleOnly));
    res(R, 'P2 warning names the existing drawing', new RegExp(base[0] ?? 'ZZZ').test(wTitleOnly), `expected ${base[0]}`);
    res(R, 'P2 warning says user may continue', /may continue/i.test(wTitleOnly), '');
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_title_only_warning.png` });
    await fill(page, { title: T1, type: 'P&ID' });
    const catOpts = await page.locator('select').nth(1).locator('option').allInnerTexts();
    const otherCat = catOpts.map(s => s.trim()).find(s => s && !/general|select/i.test(s));
    if (otherCat) await page.locator('select').nth(1).selectOption({ label: otherCat }).catch(() => {});
    await page.waitForTimeout(1000);
    const wDiffType = await warningText(page);
    res(R, 'P2 duplicate title + different type/category still warns (standard)', WARN.test(wDiffType), JSON.stringify(wDiffType));
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_diff_type_warning.png` });
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForTimeout(3500);
    const afterDup = await listRows(page, T1);
    res(R, 'P2 duplicate title is ALLOWED (2nd drawing saved, new number)', afterDup.length === 2 && new Set(afterDup).size === 2, JSON.stringify(afterDup));

    // ---- POSITIVE 3: identical title + type + category + scope + (no link) -> STRONGER warning ----
    // Fresh title with exactly ONE existing match, so the only difference between the two warnings is the field match.
    const T3 = `P148 ${R === 'Super Admin' ? 'SA' : 'ENG'} STRONG ${seed}`;
    await openModal(page);
    await fill(page, { title: T3, type: 'Layout', category: 'General' });
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForTimeout(3500);
    await openModal(page);
    await fill(page, { title: T3, type: 'P&ID', category: otherCat });
    const wPartial = await warningText(page);
    await fill(page, { title: T3, type: 'Layout', category: 'General' });
    const wSame = await warningText(page);
    res(R, 'P3 same title+type+category+scope shows a warning', WARN.test(wSame), JSON.stringify(wSame));
    res(R, 'P3 warning is STRONGER than the title-only warning (wording/severity differs)', wSame !== wPartial, `title-only="${wPartial.slice(0, 220)}" | identical-fields="${wSame.slice(0, 220)}"`);
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_identical_fields_warning.png` });
    // NEGATIVE: cancelling the modal must not create anything
    await cancel(page);
    await page.waitForTimeout(1000);
    const afterCancel = await listRows(page, T1);
    res(R, 'N1 cancel after warning creates nothing', afterCancel.length === 2, JSON.stringify(afterCancel));

    // ---- title variants: case + trailing spaces ----
    await openModal(page);
    await page.fill(SELECTORS.drawingTitleInput, `  ${T1.toLowerCase()}  `);
    await page.waitForTimeout(1500);
    const wCase = await warningText(page);
    res(R, 'P4 title differing only by case/extra spaces still warns', WARN.test(wCase), JSON.stringify(wCase));
    await cancel(page);

    // ---- NEGATIVE: Drawing Number cannot be set/duplicated ----
    await openModal(page);
    await page.fill(SELECTORS.drawingTitleInput, `P148 NUMBER CHECK ${seed}`);
    await page.locator('select').first().selectOption({ label: 'Layout' });
    await page.waitForTimeout(800);
    const numBox = page.locator('text=DRAWING NO. (AUTO-ASSIGNED)').locator('xpath=following-sibling::*[1]');
    const numInputs = await numBox.locator('input, textarea, select').count();
    const numEditable = numInputs ? await numBox.locator('input, textarea, select').first().isEditable().catch(() => false) : false;
    const revBox = page.locator('text=REVISION').first().locator('xpath=following::input[1]');
    const revEditable = await revBox.isEditable().catch(() => false);
    res(R, 'N2 Drawing Number is auto-assigned and not editable', !numEditable, `editableInputs=${numInputs} editable=${numEditable} text="${(await numBox.innerText().catch(() => '')).trim()}"`);
    res(R, 'N2 Revision is locked at R00 on creation (cannot duplicate a revision)', !revEditable, `editable=${revEditable}`);
    await cancel(page);

    // ---- NEGATIVE: no duplicate (Drawing No, Revision) pairs in the project list ----
    const tf = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    await tf.fill('');
    await page.waitForTimeout(1500);
    const rows = page.locator('tbody tr');
    const n = await rows.count();
    const pairs: string[] = [];
    for (let i = 0; i < n; i++) {
      const c = await rows.nth(i).locator('td').allInnerTexts();
      if (/^\d{4}-\d{2}-/.test(c[0]?.trim() ?? '')) pairs.push(`${c[0].trim()}|${c[1].trim()}`);
    }
    const dupPairs = pairs.filter((p, i) => pairs.indexOf(p) !== i);
    res(R, 'N3 no duplicate Drawing No + Revision pair in project list', dupPairs.length === 0, `rows=${pairs.length} duplicates=${JSON.stringify(dupPairs)}`);
    const nums = pairs.map(p => p.split('|')[0]);
    const newNums = [...afterDup].filter(x => x);
    res(R, 'N3 new drawings got distinct Drawing Numbers', new Set(newNums).size === newNums.length, JSON.stringify(newNums));

    // ---- linked-object variant: same title+type+category+scope+SAME system vs DIFFERENT system ----
    await openModal(page);
    await fill(page, { title: T2, type: 'P&ID', category: otherCat, system: '2609-01-P01' });
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForTimeout(3500);
    const linkedBase = await listRows(page, T2);
    res(R, 'P5 base drawing linked to system P01 created', linkedBase.length >= 1, JSON.stringify(linkedBase));
    await openModal(page);
    await fill(page, { title: T2, type: 'P&ID', category: otherCat, system: '2609-01-P01' });
    const wSameLink = await warningText(page);
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_same_link_warning.png` });
    await page.getByText('2609-01-P01', { exact: false }).first().click().catch(() => {});
    await page.getByText('2609-01-P02', { exact: false }).first().click().catch(() => {});
    await page.waitForTimeout(1000);
    const wDiffLink = await warningText(page);
    res(R, 'P5 same title+type+category+scope+SAME linked object warns', WARN.test(wSameLink), JSON.stringify(wSameLink));
    res(R, 'P5 different linked object gives the weaker (standard) warning than same link', wSameLink !== wDiffLink, `same-link="${wSameLink.slice(0, 160)}" | diff-link="${wDiffLink.slice(0, 160)}"`);
    await cancel(page);
  });
}
