/**
 * Retest of the four points the client/dev flagged with screenshots (19 Nov 2026, after the dev fix):
 *   209  Spare Part > New Spare Part > Categories: the validation error ("... Enter at least one category quantity.") was cut off behind the sidebar; menu words cut off.
 *   213  Users > person > Profile tab: an "EXPERT PROFILE" row was shown although it is not needed (non-experts must not get expert rows; experts show category etc.).
 *   217  Add Equipment to Revision: Tag Sequence No "1" gave "must be at least 2 digits" and Tag No "A23-1"; expected auto-correct to 2 digits (01).
 *   218  System revision > Spare Parts tab: divider (vertical slash) before Reset Filters, and filter boxes / columns fitting the data width.
 * READ-ONLY: nothing is saved (Save is only pressed on an invalid form, dialogs are cancelled).
 * Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point209-213-217-218-retest.spec.ts --project=chromium --workers=1
 */
import { test, Page } from '@playwright/test';
import { apiAs } from '../support/api';
import { ENV } from '../../config/env';
import { shot, flat } from '../support/scratch';
const rec = (id: string, v: string, n: string) => console.log(`RESULT | ${id} | ${v} | ${n.replace(/\s+/g, ' ').slice(0, 600)}`);

test.describe.configure({ mode: 'serial' });
test.setTimeout(900_000);
let sa: Awaited<ReturnType<typeof apiAs>>; let p: Page;
test.beforeAll(async ({ browser }) => { sa = await apiAs(browser, 'superAdmin'); p = sa.page; });
test.afterAll(async () => { await sa.close(); });

const side = () => p.locator('aside, nav').first();

test('209 error message fully visible, sidebar labels', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  await side().getByText('Spare Part', { exact: true }).first().click(); await p.waitForTimeout(3000);
  await p.getByRole('button', { name: /New Spare Part/ }).click(); await p.waitForTimeout(2500);
  await p.getByPlaceholder('SP-1001-A').fill('QA-P209-' + Date.now().toString().slice(-6));
  // Cost is now required, so fill it to reach the category-quantity validation
  await p.getByText('Commercial & Logistics', { exact: true }).first().click(); await p.waitForTimeout(800);
  await p.locator('input[type=number], input[inputmode=decimal]').first().fill('10').catch(() => {}); await p.waitForTimeout(300);
  await p.getByText('Categories', { exact: true }).first().click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /Save Spare Part/ }).click(); await p.waitForTimeout(1200);
  await shot(p, 'r5_209_after_save');
  let err = p.locator('text=/category quantity/i').first();
  if (!(await err.count())) {
    // wording may have changed after the fix: fall back to any red validation text
    rec('209-error-wording-changed', 'OBSERVE', 'red texts: ' + (await p.locator('.text-red-500, .text-red-600, [role=alert]').allInnerTexts()).map(flat).join(' / '));
    err = p.locator('.text-red-500, .text-red-600, [role=alert]').first();
  }
  const txt = await err.innerText({ timeout: 5000 }).catch(() => '');
  const box = await err.boundingBox({ timeout: 5000 }).catch(() => null);
  const sb = await p.locator('aside').first().boundingBox();
  const vp = p.viewportSize()!;
  const fully = !!box && box.x >= (sb?.width ?? 0) && box.x + box.width <= vp.width + 1;
  rec('209-error-text', /Enter at least one category quantity\.$/.test(txt) ? 'PASS' : 'FAIL', `message: "${txt}"`);
  rec('209-error-visible', fully ? 'PASS' : 'FAIL', `message box x=${box?.x} w=${box?.width}; sidebar width ${sb?.width}; viewport ${vp.width}: ${fully ? 'fully inside the content area, not behind the sidebar' : 'cut off or behind the sidebar'}`);
  rec('209-error-wording', /margin and Insights/.test(txt) ? 'OBSERVE' : 'PASS', 'wording check: "Category is required for margin and Insights" - ask the client whether this wording is understood (dev said "I am not aware with that")');
  await shot(p, 'r3_209_error');
  await p.getByRole('button', { name: /^Cancel$/ }).click().catch(() => {}); await p.waitForTimeout(800);
  // sidebar menu words (the other half of point 209)
  const clipped = await p.locator('aside').first().evaluate(root => Array.from(root.querySelectorAll('*')).filter((e: any) => e.children.length === 0 && (e.textContent || '').trim().length > 2 && e.scrollWidth > e.clientWidth + 1).map((e: any) => e.textContent.trim()));
  rec('209-sidebar-labels', clipped.length ? 'FAIL' : 'PASS', `menu labels still cut off with an ellipsis: ${clipped.join(' | ') || 'none'}`);
});

test('213 Profile tab: expert rows only for experts, no EXPERT PROFILE row', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  const open = async (name: string) => {
    await p.goto('/'); await p.waitForTimeout(1500);
    await side().getByText('Users', { exact: true }).first().click(); await p.waitForTimeout(2500);
    await p.locator('main').getByText('Externals', { exact: true }).first().click(); await p.waitForTimeout(2500);
    await p.locator('main').locator('input').first().fill(name); await p.waitForTimeout(2500);
    await p.locator('main tbody tr').first().locator('button').first().click(); await p.waitForTimeout(3500);
    await p.locator('main').getByText('Profile', { exact: true }).first().click(); await p.waitForTimeout(2000);
    return p.locator('main').innerText();
  };
  const ex = await open('EXPERT USER-SG');
  await shot(p, 'r3_213_expert', true);
  rec('213-expert-rows', /CATEGORY/i.test(ex) && /SUB-CATEGORY/i.test(ex) && /YEARS OF EXPERIENCE/i.test(ex) && /LINKEDIN/i.test(ex) && /\bBIO\b/i.test(ex) ? 'PASS' : 'FAIL', 'expert user shows Category, Sub-category, Years of experience, LinkedIn, Bio');
  rec('213-expert-profile-row', /EXPERT PROFILE/i.test(ex) ? 'FAIL' : 'PASS', `the "EXPERT PROFILE" row the client circled is ${/EXPERT PROFILE/i.test(ex) ? 'still shown' : 'gone'}`);
  const non = await open('SAM CURRAN');
  await shot(p, 'r3_213_nonexpert', true);
  rec('213-nonexpert-rows', /CATEGORY|EXPERT PROFILE|YEARS OF EXPERIENCE|LINKEDIN|\bBIO\b/i.test(non) ? 'FAIL' : 'PASS', 'non-expert user shows no expert rows');
});

async function openRevision(sys: string) {
  await p.goto('/'); await p.waitForTimeout(1500);
  await side().getByText('Projects', { exact: true }).first().click(); await p.waitForTimeout(2500);
  await p.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await p.waitForTimeout(2000);
  await p.getByText(ENV.testProject.number).first().click(); await p.waitForTimeout(3000);
  await p.locator(`text=${sys}`).first().click(); await p.waitForTimeout(1200);
  await p.locator(`text=${sys}-R00`).first().click(); await p.waitForTimeout(2500);
}
const tab = (name: string) => p.locator('div:has(> button:has-text("Drawings"))').locator(`button:has-text("${name}")`).first();

test('217 Tag Sequence No auto-corrects to 2 digits (Add Equipment)', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  await openRevision('2609-01-P21');
  await tab('Equipment').click(); await p.waitForTimeout(3000);
  await p.getByRole('button', { name: /Add Equipment/ }).first().click(); await p.waitForTimeout(2500);
  const dlg = p.locator('.fixed, [role=dialog]').last();
  const inp = (i: number) => dlg.locator('input').nth(i);
  const pick = async (i: number, filter = '') => { await inp(i).click(); if (filter) await inp(i).fill(filter); await p.waitForTimeout(900); await dlg.locator('div.absolute.z-50 div.cursor-pointer').first().click(); await p.waitForTimeout(1200); return inp(i).inputValue(); };
  const chosen = [await pick(0, 'ALFA'), await pick(1), await pick(2), await pick(3), await (async () => { await inp(4).click(); await inp(4).fill('ABV'); await inp(4).press('Enter'); await p.waitForTimeout(800); return inp(4).inputValue(); })()];
  rec('217-setup', 'OBSERVE', `supplier "${chosen[0]}", family "${chosen[1]}", SIN "${chosen[2]}", area "${chosen[3]}", prefix "${chosen[4]}"`);
  const seq = inp(5);
  const results: string[] = [];
  const check = async (typed: string, want: string) => {
    await seq.fill(''); await seq.pressSequentially(typed); await seq.blur(); await p.waitForTimeout(700);
    const boxVal = await seq.inputValue();
    const tagNo = flat(await dlg.getByText(/Tag No:/).first().locator('xpath=..').innerText().catch(() => ''));
    const err = /at least 2 digits/i.test(await dlg.innerText());
    const ok = boxVal === want && !err;
    rec(`217-tag-seq-${JSON.stringify(typed)}`, ok ? 'PASS' : 'FAIL', `typed ${JSON.stringify(typed)} -> box ${JSON.stringify(boxVal)} (wanted ${JSON.stringify(want)}), "at least 2 digits" error shown: ${err}, ${tagNo}`);
    results.push(ok ? 'P' : 'F');
  };
  await check('1', '01'); await check('01', '01'); await check('7', '07'); await check('10', '10'); await check('0', '00'); await check('123', '123'); await check('a', '');
  // the client's exact case: prefix empty (so nothing can be saved), sequence 1, press Add Equipment
  await inp(4).fill(''); await inp(4).blur(); await seq.fill(''); await seq.pressSequentially('1'); await seq.blur(); await p.waitForTimeout(500);
  await dlg.getByRole('button', { name: /^Add Equipment$/ }).click(); await p.waitForTimeout(1500);
  const dt = await dlg.innerText();
  rec('217-client-case', /at least 2 digits/i.test(dt) ? 'FAIL' : 'PASS', `prefix empty + sequence "1" + Add Equipment: "at least 2 digits" error ${/at least 2 digits/i.test(dt) ? 'STILL shown' : 'not shown'}; sequence box ${JSON.stringify(await seq.inputValue())}; Tag No ${flat((await dlg.getByText(/Tag No:/).first().locator('xpath=..').innerText().catch(() => '')))}`);
  await shot(p, 'r3_217_client_case');
  await shot(p, 'r3_217_modal');
  // Skid Seq in the same dialog
  const skid = inp(7);
  
  rec('217-skid-fields', 'OBSERVE', `Skid/Module "${await inp(6).inputValue()}", Skid Seq "${await skid.inputValue()}"`);
  await dlg.getByRole('button', { name: /^Cancel$/ }).click().catch(() => {}); await p.waitForTimeout(600);
});

test('218 system Spare Parts tab: divider before Reset Filters, filter boxes fit their columns', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  await openRevision('2609-01-P21');
  await tab('Spare Parts').click(); await p.waitForTimeout(3000);
  const reset = p.getByRole('button', { name: /Reset Filters/ });
  const divider = await reset.evaluate(el => { let n: HTMLElement | null = el as HTMLElement; for (let i = 0; i < 4 && n; i++) { const cs = getComputedStyle(n); if (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none') return true; const prev = n.previousElementSibling as HTMLElement | null; if (prev && prev.offsetWidth <= 2 && prev.offsetHeight > 8) return true; n = n.parentElement; } return false; });
  rec('218-divider', divider ? 'PASS' : 'FAIL', 'vertical divider before Reset Filters');
  const cols = await p.locator('main thead th').evaluateAll(ths => ths.map((th: any) => { const inp = th.querySelector('input'); const tw = th.getBoundingClientRect().width; const iw = inp ? (inp.closest('div') as HTMLElement | null)?.getBoundingClientRect().width ?? inp.getBoundingClientRect().width : 0; return { head: (th.innerText || '').trim().slice(0, 28), th: Math.round(tw), box: Math.round(iw) }; }));
  rec('218-columns', 'OBSERVE', cols.map(c => `${c.head}: column ${c.th}px, filter box ${c.box}px`).join(' ; '));
  const uneven = cols.filter(c => c.box && c.box < c.th * 0.8);
  rec('218-filter-fit', uneven.length ? 'FAIL' : 'PASS', `filter boxes narrower than 80% of their column: ${uneven.map(c => `${c.head} (${c.box} of ${c.th})`).join(', ') || 'none'}`);
  const cut = await p.locator('main tbody td').evaluateAll(tds => tds.filter((td: any) => { const e = (td.querySelector('span,div,a') as HTMLElement) ?? td; return e.scrollWidth > e.clientWidth + 1; }).length);
  rec('218-cut-text', cut ? 'FAIL' : 'PASS', `cells with cut-off text: ${cut}`);
  await shot(p, 'r3_218_sp_tab');
});

test('218 Category filter works (system Spare Parts tab)', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  await openRevision('2609-01-P21');
  await tab('Spare Parts').click(); await p.waitForTimeout(3000);
  const rows = () => p.locator('main tbody tr').count();
  const bodyText = () => p.locator('main tbody').innerText();
  const all = await rows();
  const cat = p.locator('main thead th').nth(1).locator('input');
  const li = () => p.locator('ul.shadow-xl li');
  const options = () => li().allInnerTexts();
  const reset = async () => { await p.getByRole('button', { name: /Reset Filters/ }).click(); await p.waitForTimeout(1500); };

  await cat.click(); await p.waitForTimeout(900);
  const o1 = await options();
  rec('218-cat-options', o1.length >= 8 ? 'PASS' : 'FAIL', `opening the Category filter lists ${o1.length}: ${o1.join(' | ')}`);
  // typing narrows the list
  await cat.fill('crit'); await p.waitForTimeout(900);
  const o2 = await options();
  rec('218-cat-type-narrows', o2.length === 1 && /CRITICAL/i.test(o2[0]) ? 'PASS' : 'FAIL', `typed "crit" (lower case): options ${o2.join(' | ') || 'none'}`);
  await cat.fill('REC'); await p.waitForTimeout(900);
  const o3 = await options();
  rec('218-cat-type-REC', o3.length === 1 && /REC\./i.test(o3[0]) ? 'PASS' : 'FAIL', `typed "REC": options ${o3.join(' | ') || 'none'}`);
  await shot(p, 'r4_218_cat_typed');
  // typed text only (no pick): do the rows filter?
  const typedRows = await rows(); const typedHasD = /QA_SQ_D/.test(await bodyText());
  rec('218-cat-typed-only', 'OBSERVE', `text typed, nothing picked: rows ${all} -> ${typedRows}; QA_SQ_D (has no "REC. REPLACEMENT INTERVAL") listed: ${typedHasD}`);
  // pick the option
  await li().first().click(); await p.waitForTimeout(1800);
  const pickedRows = await rows(); const pickedHasD = /QA_SQ_D/.test(await bodyText());
  rec('218-cat-pick-REC', pickedRows === all - 1 && !pickedHasD ? 'PASS' : 'FAIL', `picked "REC. REPLACEMENT INTERVAL": rows ${all} -> ${pickedRows}; QA_SQ_D listed: ${pickedHasD}; box "${await cat.inputValue()}"`);
  await shot(p, 'r4_218_cat_picked');
  await reset();
  // type the full name and press Enter (no mouse)
  await cat.click(); await cat.fill('REC. REPLACEMENT INTERVAL'); await cat.press('Enter'); await p.waitForTimeout(1800);
  const enterRows = await rows();
  rec('218-cat-enter', enterRows === all - 1 ? 'PASS' : 'FAIL', `full name typed + Enter: rows ${all} -> ${enterRows}`);
  await reset();
  // each category: pick it, rows must not be more than all and the box must show it
  for (const name of o1) {
    await cat.click(); await p.waitForTimeout(500);
    await li().filter({ hasText: name }).first().click(); await p.waitForTimeout(1500);
    const n = await rows(); const has = /QA_SQ_D/.test(await bodyText());
    const expectD = !/REC\./.test(name);
    rec(`218-cat-${name.replace(/\W+/g, '_')}`, n > 0 && has === expectD ? 'PASS' : 'FAIL', `"${name}": rows ${n}; QA_SQ_D listed ${has} (expected ${expectD})`);
    await reset();
  }
  // no match
  await cat.click(); await cat.fill('ZZZ-NOPE'); await p.waitForTimeout(900);
  const o4 = await options();
  rec('218-cat-nomatch', 'OBSERVE', `"ZZZ-NOPE": options ${o4.join(' | ') || 'none (no "no match" message?)'}; rows ${await rows()}`);
  await reset();
  rec('218-cat-reset', (await rows()) === all && (await cat.inputValue()) === '' ? 'PASS' : 'FAIL', `after Reset Filters rows ${await rows()} (start ${all}), box "${await cat.inputValue()}"`);
});

test('218 Category filter on every system that has spare parts', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  const sysList = ['P12', 'P24', 'P25', 'P26', 'P27', 'P29', 'P41', 'P42'];
  for (const sp of sysList) {
    const sys = `2609-01-${sp}`;
    await openRevision(sys);
    await tab('Spare Parts').click(); await p.waitForTimeout(2500);
    const rows = await p.locator('main tbody tr').count();
    const chips = flat(await p.locator('main tbody').innerText()).slice(0, 140);
    const cat = p.locator('main thead th').nth(1).locator('input');
    if (!(await cat.count())) { rec(`218-${sp}`, 'OBSERVE', `no Category filter box; rows ${rows}`); continue; }
    await cat.click(); await p.waitForTimeout(800);
    const opts = await p.locator('ul.shadow-xl li').allInnerTexts();
    let after = '-';
    if (opts.length) { await p.locator('ul.shadow-xl li').first().click(); await p.waitForTimeout(1500); after = String(await p.locator('main tbody tr').count()); }
    const catCells = await p.locator('main tbody tr td:nth-child(2)').allInnerTexts();
    rec(`218-${sp}`, opts.length || !catCells.some(c => c.trim() && c.trim() !== '–') ? 'OBSERVE' : 'FAIL', `${sys}: ${rows} rows, category cells: ${catCells.map(c => flat(c).slice(0, 25) || 'empty').slice(0, 3).join(' / ')}; filter options: ${opts.length} (${opts.slice(0, 3).join(', ')}); first option picked -> rows ${after}`);
    await shot(p, `r4_218_${sp}`);
  }
});

test('218 dump category chips per row (REPLACEMENT check)', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async () => {
  await openRevision('2609-01-P21');
  await tab('Spare Parts').click(); await p.waitForTimeout(3000);
  const dump = async () => (await p.locator('main tbody tr').evaluateAll(trs => trs.map((t: any) => t.children[0].innerText.trim() + ' => ' + Array.from(t.children[1].querySelectorAll('span')).map((s: any) => s.innerText.trim()).join(' | ')))).join('  ##  ');
  rec('218-chips-before', 'OBSERVE', await dump());
  const cat = p.locator('main thead th').nth(1).locator('input');
  await cat.click(); await p.waitForTimeout(800);
  await p.locator('ul.shadow-xl li', { hasText: /^REPLACEMENT$/ }).first().click(); await p.waitForTimeout(1500);
  rec('218-chips-after-REPLACEMENT', 'OBSERVE', await dump());
});
