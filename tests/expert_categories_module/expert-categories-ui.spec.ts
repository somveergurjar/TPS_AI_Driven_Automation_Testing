/**
 * Expert Categories — UI: view, add / add-sub / rename / delete, validation messages, responsive, role visibility.
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-ui.spec.ts --project=chromium --workers=1 --reporter=line
 * Creates its own "QAEC <run>" records and removes them by exact id through the API afterwards.
 * Result lines: RESULT | EC-Uxx | PASS/FAIL/OBSERVE | note   and a final VERDICT line.
 */
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { Api, watchToken } from '../support/api';
import { rec, shot } from '../support/scratch';
import { BASE, nm, Tracker, list, flatten, verdict, Cat } from './helpers';

test.describe.configure({ mode: 'serial' });

let page: Page;
let api: Api;
const T = new Tracker();
let fails = 0;
const check = (id: string, ok: boolean, note: string) => { if (!ok) fails++; rec(id, ok ? 'PASS' : 'FAIL', note); };
const observe = (id: string, note: string) => rec(id, 'OBSERVE', note);
const consoleErrors: string[] = [];
const failedCalls: string[] = [];

const modal = () => page.locator('div.fixed').last();
const modalInput = () => page.locator('div.fixed input');
const save = () => page.getByRole('button', { name: /^Save/ });
const rowOf = (name: string) => page.locator('tbody tr', { has: page.getByText(name, { exact: true }) }).first();
const btn = (name: string, title: string) => rowOf(name).locator(`button[title^="${title}"]`);
const toast = () => page.locator('div').filter({ hasText: /^(Category|Sub-?category).*(added|renamed|updated|deleted|removed)/i }).last();

async function openList() {
  await page.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' });
  if (page.url().includes('/login')) { await loginAs(page, 'superAdmin'); await page.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' }); }
  await page.getByRole('heading', { name: 'Expert Categories' }).waitFor({ timeout: 30000 });
  await page.locator('tbody tr').first().waitFor({ timeout: 30000 });
}
async function openAdd() { await page.getByRole('button', { name: /Add Category/ }).click(); await modalInput().first().waitFor({ timeout: 8000 }); }
async function createViaUi(name: string) {
  await openAdd(); await modalInput().first().fill(name); await save().click();
  await modalInput().first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(800);
  const c = flatten(await list(api)).find(x => x.name === name);
  T.add(c?.id);
  return c;
}

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  const token = watchToken(page);
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });
  page.on('response', r => { if (r.url().startsWith(ENV.apiUrl) && r.status() >= 500) failedCalls.push(`${r.status()} ${r.url()}`); });
  await loginAs(page, 'superAdmin');
  for (let i = 0; i < 10 && !token(); i++) await page.waitForTimeout(1000);
  api = new Api(ctx.request, token());
});
test.afterAll(async () => { await T.cleanup(api); await page.context().close(); verdict('Expert Categories UI', fails); });

test('EC-U01..U05: page, data, expand, row actions', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(180000);
  const t0 = Date.now();
  await openList();
  const loadMs = Date.now() - t0;
  observe('EC-U01', `page load to first row: ${loadMs} ms`);
  check('EC-U01b', loadMs < 8000, `list visible within 8 s (${loadMs} ms)`);
  const body = await page.locator('body').innerText();
  check('EC-U02', /Categories and Sub-Categories experts choose from in the app/.test(body), 'subtitle present');
  const heads = (await page.locator('thead th').allInnerTexts()).map(s => s.trim().toUpperCase());
  check('EC-U03', ['NAME', 'SUB-CATEGORIES', 'USED BY', 'ACTIONS'].every(h => heads.includes(h)), `columns: ${heads.join(' | ')}`);
  check('EC-U04', await page.getByRole('button', { name: /Add Category/ }).isVisible(), 'Add Category button visible');

  const cats = await list(api);
  const uiTop = (await page.locator('tbody tr').allInnerTexts()).length;
  check('EC-U05', uiTop >= cats.length, `UI shows ${uiTop} rows for ${cats.length} top-level categories (subs collapsed or expanded)`);
  // counts: sub count column and usage text vs API
  let mism = 0;
  for (const c of cats) {
    const r = rowOf(c.name);
    if (!(await r.count())) { mism++; continue; }
    const cells = (await r.locator('td').allInnerTexts()).map(s => s.trim());
    const expSub = c.subCategories.length ? String(c.subCategories.length) : '-';
    const expUse = `${c.usageCount} ${c.usageCount === 1 ? 'expert' : 'experts'}`;
    if (cells[1] !== expSub || cells[2] !== expUse) { mism++; observe('EC-U06x', `${c.name}: UI [${cells[1]} | ${cells[2]}] vs API [${expSub} | ${expUse}]`); }
  }
  check('EC-U06', mism === 0, `sub-category count and "N expert(s)" text match the API for all ${cats.length} categories (singular/plural included); mismatches=${mism}`);

  // expand / collapse
  const parent = cats.find(c => c.subCategories.length >= 2 && c.usageCount > 0)!;
  const subsBefore = await page.getByText(parent.subCategories[0].name, { exact: true }).count();
  await rowOf(parent.name).locator('td').first().locator('button').click();
  await page.waitForTimeout(400);
  const subsAfter = await page.getByText(parent.subCategories[0].name, { exact: true }).count();
  check('EC-U07', subsBefore === 0 && subsAfter >= 1, `expanding "${parent.name}" reveals its sub-categories (${subsBefore} -> ${subsAfter})`);
  const subRow = rowOf(parent.subCategories[0].name);
  const addOnSub = await subRow.locator('button[title="Add Sub-Category"]').count();
  check('EC-U08', addOnSub === 0, `sub-category rows have no "Add Sub-Category" action (2-level limit enforced in UI): ${addOnSub}`);
  await shot(page, 'ec-ui-expanded');
  await rowOf(parent.name).locator('td').first().locator('button').click();
  await page.waitForTimeout(400);
  check('EC-U09', (await page.getByText(parent.subCategories[0].name, { exact: true }).count()) === 0, 'collapse hides the sub-categories again');

  // delete disabled for used rows + tooltip
  const used = cats.find(c => c.usageCount > 0)!;
  const del = btn(used.name, 'Used by').first();
  check('EC-U10', (await del.count()) === 1 && (await del.isDisabled()), `Delete is disabled for "${used.name}" (used by ${used.usageCount})`);
  observe('EC-U10b', `tooltip: "${await del.getAttribute('title')}"`);
  const unusedSubs = flatten(cats).filter(c => c.usageCount === 0 && !cats.includes(c));
  observe('EC-U11', `seed sub-categories with 0 usage (deletable): ${unusedSubs.length}`);
});

test('EC-U20..U33: Add Category modal + validation', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  await openList();
  await openAdd();
  check('EC-U20', /Add Category/.test(await modal().innerText()) && /NAME\s*\*/.test(await modal().innerText()), 'modal titled "Add Category" with required NAME * label');
  check('EC-U21', (await modalInput().first().getAttribute('placeholder')) === 'e.g. Spray Drying', 'placeholder "e.g. Spray Drying"');
  check('EC-U22', (await modalInput().first().getAttribute('maxlength')) === '100', 'input maxlength = 100');
  check('EC-U23', await modalInput().first().evaluate(e => e === document.activeElement), 'input is auto-focused on open');
  // Cancel
  await page.getByRole('button', { name: 'Cancel' }).click();
  await modalInput().first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  check('EC-U24', (await modalInput().count()) === 0, 'Cancel closes the modal');
  // X
  await openAdd();
  await modal().locator('button').first().click();
  await page.waitForTimeout(400);
  check('EC-U25', (await modalInput().count()) === 0, 'X closes the modal');
  // Esc
  await openAdd(); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  observe('EC-U26', `Escape closes the modal: ${(await modalInput().count()) === 0}`);
  if (await modalInput().count()) await page.getByRole('button', { name: 'Cancel' }).click();
  // backdrop
  await openAdd(); await page.mouse.click(10, 10); await page.waitForTimeout(500);
  observe('EC-U27', `click outside closes the modal: ${(await modalInput().count()) === 0}`);
  if (await modalInput().count()) await page.getByRole('button', { name: 'Cancel' }).click();

  // blank
  let posts = 0; const onReq = (r: any) => { if (r.method() === 'POST' && r.url().includes(BASE)) posts++; };
  page.on('request', onReq);
  await openAdd(); await save().click(); await page.waitForTimeout(800);
  check('EC-U28', /Name is required\./.test(await modal().innerText()), 'blank save shows "Name is required."');
  check('EC-U29', posts === 0 && (await modalInput().count()) === 1, `blank save sends no request and keeps the modal open (posts=${posts})`);
  // whitespace
  await modalInput().first().fill('     '); await save().click(); await page.waitForTimeout(800);
  check('EC-U30', /Name is required\./.test(await modal().innerText()) && posts === 0, 'whitespace-only shows the same message, no request');
  // error clears on typing?
  await modalInput().first().fill('x'); await page.waitForTimeout(300);
  observe('EC-U31', `error banner cleared when the user starts typing: ${!/Name is required\./.test(await modal().innerText())}`);
  // max length typed
  await modalInput().first().fill('');
  await modalInput().first().pressSequentially('Z'.repeat(120), { delay: 0 });
  check('EC-U32', (await modalInput().first().inputValue()).length === 100, `typing 120 chars is capped at ${(await modalInput().first().inputValue()).length}`);
  // duplicate
  await modalInput().first().fill('mechanical'); await save().click(); await page.waitForTimeout(1500);
  check('EC-U33', /already exists/i.test(await modal().innerText()) && (await modalInput().count()) === 1, `duplicate 'mechanical' shows a server message in the modal: "${(await modal().innerText()).replace(/\s+/g, ' ').slice(0, 120)}"`);
  await shot(page, 'ec-ui-duplicate');
  page.off('request', onReq);
  await page.getByRole('button', { name: 'Cancel' }).click();
});

test('EC-U40..U52: create, sub, rename, delete, double submit', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(300000);
  await openList();
  const A = nm('UI A');
  // create (click Save)
  const c = await createViaUi(A);
  check('EC-U40', !!c, `category created through the UI (id ${c?.id})`);
  check('EC-U41', (await rowOf(A).count()) === 1, 'new row visible without a manual reload');
  check('EC-U42', /0 experts/.test(await rowOf(A).innerText()), 'new row shows "0 experts"');
  observe('EC-U43', `new row position: ${(await page.locator('tbody tr').allInnerTexts()).findIndex(t => t.includes(A)) + 1} of ${await page.locator('tbody tr').count()} (alphabetical or appended)`);

  // Enter key submits
  await openAdd();
  const B = nm('UI B enter');
  await modalInput().first().fill(B); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
  const cb = flatten(await list(api)).find(x => x.name === B); T.add(cb?.id);
  observe('EC-U44', `Enter key submits the form: ${!!cb}`);
  if (await modalInput().count()) await page.getByRole('button', { name: 'Cancel' }).click();

  // double-click Save creates one record
  const D = nm('UI D dbl');
  await openAdd(); await modalInput().first().fill(D);
  await save().dblclick().catch(() => {}); await page.waitForTimeout(2000);
  const dcount = flatten(await list(api)).filter(x => x.name === D);
  dcount.forEach(x => T.add(x.id));
  check('EC-U45', dcount.length === 1, `double-click on Save creates exactly one record (${dcount.length})`);
  if (await modalInput().count()) await page.getByRole('button', { name: 'Cancel' }).click();

  // add sub
  await openList();
  await btn(A, 'Add Sub-Category').click(); await modalInput().first().waitFor();
  observe('EC-U46', `Add Sub-Category modal text: "${(await modal().innerText()).replace(/\s+/g, ' ').slice(0, 120)}"`);
  const S = nm('UI A sub');
  await modalInput().first().fill(S); await save().click(); await page.waitForTimeout(1500);
  const sc = flatten(await list(api)).find(x => x.name === S); T.add(sc?.id);
  check('EC-U47', !!sc, 'sub-category created from the row "+" action');
  check('EC-U48', /^1$/.test((await rowOf(A).locator('td').nth(1).innerText()).trim()), `parent row sub-category count updates to 1 (${(await rowOf(A).locator('td').nth(1).innerText()).trim()})`);
  check('EC-U49', (await rowOf(A).locator('td').first().locator('svg').count()) >= 1, 'parent gets an expand chevron once it has a sub');
  // duplicate sub in same parent
  await btn(A, 'Add Sub-Category').click(); await modalInput().first().waitFor();
  await modalInput().first().fill(S); await save().click(); await page.waitForTimeout(1200);
  check('EC-U50', /already has a sub-category/i.test(await modal().innerText()), `duplicate sub shows "${(await modal().innerText()).replace(/\s+/g, ' ').slice(40, 130)}"`);
  await page.getByRole('button', { name: 'Cancel' }).click();

  // rename
  await btn(A, 'Rename').click(); await modalInput().first().waitFor();
  check('EC-U51', (await modalInput().first().inputValue()) === A, 'Rename modal is pre-filled with the current name');
  await modalInput().first().fill(nm('UI A cancelled')); await page.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(400);
  check('EC-U52', (await rowOf(A).count()) === 1, 'Cancel in Rename leaves the name unchanged');
  await btn(A, 'Rename').click(); await modalInput().first().waitFor();
  await modalInput().first().fill('mechanical'); await save().click(); await page.waitForTimeout(1200);
  check('EC-U53', /already exists/i.test(await modal().innerText()), 'rename to an existing name shows the duplicate message');
  await modalInput().first().fill(''); await save().click(); await page.waitForTimeout(600);
  check('EC-U54', /Name is required\./.test(await modal().innerText()), 'rename to empty shows "Name is required."');
  const A2 = nm('UI A renamed');
  await modalInput().first().fill(A2); await save().click(); await page.waitForTimeout(1500);
  check('EC-U55', (await rowOf(A2).count()) === 1 && (await rowOf(A).count()) === 0, 'rename applied in the list');
  await shot(page, 'ec-ui-after-rename');

  // delete a sub then a parent through the confirmation
  const delSubBtn = async () => {
    await page.waitForTimeout(1000);
    for (let i = 0; i < 3 && !(await rowOf(S).count()); i++) {
      await rowOf(A2).locator('td').first().locator('button').click(); await page.waitForTimeout(600);
    }
    await btn(S, 'Delete').click(); await page.waitForTimeout(600);
  };
  await delSubBtn();
  const dtext = (await modal().innerText().catch(() => '')).replace(/\s+/g, ' ');
  observe('EC-U56', `delete confirmation: "${dtext.slice(0, 160)}"`);
  const hasConfirm = /delete|remove|sure|confirm/i.test(dtext);
  check('EC-U57', hasConfirm, 'a confirmation step precedes the delete (no silent one-click delete)');
  if (hasConfirm) {
    await modal().getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(500);
    check('EC-U58', flatten(await list(api)).some(x => x.id === sc?.id), 'cancelling the confirmation keeps the sub-category');
    for (let i = 0; i < 3 && !(await rowOf(S).count()); i++) {
      await rowOf(A2).locator('td').first().locator('button').click(); await page.waitForTimeout(600);
    }
    await btn(S, 'Delete').click(); await page.waitForTimeout(500);
    await modal().getByRole('button', { name: 'Delete', exact: true }).click(); await page.waitForTimeout(1500);
    check('EC-U59', !flatten(await list(api)).some(x => x.id === sc?.id), 'confirming deletes the sub-category');
  }
  // parent with no subs now
  await btn(A2, 'Delete').click(); await page.waitForTimeout(600);
  if (await modal().count() && /delete|remove|sure|confirm/i.test(await modal().innerText().catch(() => ''))) {
    await modal().getByRole('button', { name: 'Delete', exact: true }).click(); await page.waitForTimeout(1500);
  }
  check('EC-U60', (await rowOf(A2).count()) === 0, 'deleted category removed from the list');
  await openList();
  const apiHasB = flatten(await list(api)).some(x => x.name === B);
  check('EC-U61', (await rowOf(A2).count()) === 0 && (await rowOf(B).count()) === 1, `state persists after reload (deleted gone, created still there); API still has B=${apiHasB}`);
});

test('EC-U70..U78: content rendering, layout, responsive', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  await openList();
  // XSS rendered as text
  let dialogs = 0; page.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
  const X = `<img src=x onerror=alert(1)> ${nm('X')}`.slice(0, 100);
  const cx = await createViaUi(X);
  await openList(); await page.waitForTimeout(800);
  check('EC-U70', !!cx && dialogs === 0, `markup name is stored and shown as plain text, no script/alert executed (dialogs=${dialogs})`);
  check('EC-U71', (await page.locator('tbody img').count()) === 0, 'no <img> element injected into the table');

  // 100 char name layout
  const L = nm('L').padEnd(100, 'W').slice(0, 100);
  const cl = await createViaUi(L);
  await openList();
  const overflowDesk = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check('EC-U72', !!cl && !overflowDesk, '100-character name does not cause horizontal page scroll on desktop');
  const cell = rowOf(L).locator('td').first();
  const box = await cell.boundingBox(); const act = await rowOf(L).locator('td').last().boundingBox();
  check('EC-U73', !!box && !!act && act.x >= box.x + box.width - 2, 'long name does not push the Actions column out of place');
  await shot(page, 'ec-ui-longname');

  // 1280/1024/768/375 widths
  for (const w of [1024, 768, 375]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(500);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const addVisible = await page.getByRole('button', { name: /Add Category/ }).isVisible();
    const actionsVisible = await page.locator('tbody tr').first().locator('button[title="Rename"]').isVisible();
    observe(`EC-U74-${w}`, `${w}px: horizontal overflow ${over}px, Add Category visible=${addVisible}, row actions visible=${actionsVisible}`);
    if (w === 375) await shot(page, 'ec-ui-mobile');
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // empty-state / no search/sort/pagination
  observe('EC-U75', `search box on the page: ${await page.locator('main input[type="text"], main input[type="search"]').count()}; sortable headers: ${await page.locator('thead th button, thead th[role="button"]').count()}; pagination controls: ${await page.getByText(/page \d|next|previous/i).count()}`);
  observe('EC-U76', `console errors seen in the session: ${consoleErrors.length} ${JSON.stringify(consoleErrors.slice(0, 3))}`);
  check('EC-U77', failedCalls.length === 0, `no HTTP 5xx from the API during the UI session (${failedCalls.length})`);
});

test('EC-U80: non-admin visibility', { tag: ['@regression', '@expert_categories'] }, async ({ browser }) => {
  test.setTimeout(240000);
  for (const role of ['engineer', 'clientAdmin'] as const) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    const p = await ctx.newPage();
    try {
      await loginAs(p, role);
      const menu = await p.getByText('Expert Cat', { exact: false }).count();
      await p.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
      const addBtn = await p.getByRole('button', { name: /Add Category/ }).count();
      const rows = await p.locator('tbody tr').count();
      const rowActions = await p.locator('tbody button[title="Rename"], tbody button[title="Delete"]').count();
      observe(`EC-U80-${role}`, `menu item=${menu}, URL after direct visit=${p.url().replace(ENV.baseUrl, '')}, Add button=${addBtn}, rows=${rows}, rename/delete buttons=${rowActions}`);
      check(`EC-U81-${role}`, addBtn === 0 && rowActions === 0, `${role} sees no create/rename/delete controls on the page`);
    } catch (e: any) { observe(`EC-U80-${role}`, `skipped: ${String(e.message).slice(0, 100)}`); }
    finally { await ctx.close(); }
  }
});
