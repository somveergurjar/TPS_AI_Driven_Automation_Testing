/**
 * Expert Categories — client UAT list (Nov 2026, 13 points; point 2 "duplicate sub-category" is out of scope by request).
 * Verifies each point, then UI consistency against the Tag module (same Master Data pattern).
 *
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-client-points.spec.ts --project=chromium --workers=1 --reporter=list
 * Needs a Super Admin (ENV.roles.superAdmin). Run ONE playwright process at a time (parallel logins drop the dev session).
 * Creates "QAEC <run> ..." categories and one "QAECTAG<run>" tag, deletes them by exact name/id at the end.
 * Output: RESULT | P<n>-x | PASS/FAIL/OBSERVE | note   then  P<n>-VERDICT lines and a final VERDICT.
 */
import { test, Page, Locator } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { Api, watchToken } from '../support/api';
import { rec, shot, flat } from '../support/scratch';
import { Tracker, list, flatten, nm, RUN, verdict, BASE } from './helpers';

test.describe.configure({ mode: 'serial' });

let page: Page;
let api: Api;
const T = new Tracker();
const verdicts: Record<string, { pass: number; fail: number }> = {};
let fails = 0;
const check = (pt: string, id: string, ok: boolean, note: string) => {
  (verdicts[pt] ??= { pass: 0, fail: 0 })[ok ? 'pass' : 'fail']++;
  if (!ok) fails++;
  rec(`P${pt}-${id}`, ok ? 'PASS' : 'FAIL', note);
};
const observe = (pt: string, id: string, note: string) => rec(`P${pt}-${id}`, 'OBSERVE', note);

const STYLE_PROPS = ['backgroundColor', 'color', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'fontSize', 'fontWeight', 'height', 'paddingLeft', 'paddingTop'];
async function styleOf(l: Locator, props = STYLE_PROPS): Promise<Record<string, string>> {
  return l.first().evaluate((el, ps) => { const s = getComputedStyle(el as HTMLElement); const o: Record<string, string> = {}; for (const p of ps) o[p] = (s as any)[p]; return o; }, props);
}
const diff = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).filter(k => a[k] !== b[k]).map(k => `${k}: EC=${a[k]} TAG=${b[k]}`);

const modal = () => page.locator('div.fixed').filter({ has: page.locator('h2, h3') }).last();
const modalInput = () => modal().locator('input').first();
const rowOf = (name: string) => page.locator('tbody tr', { has: page.getByText(name, { exact: true }) }).first();
const toastLoc = () => page.locator('div.fixed', { hasText: /successfully|created|archived|deleted|restored|renamed|updated/i }).filter({ hasNot: page.locator('h2, h3') }).last();

async function dismissOverlays() {
  for (let i = 0; i < 4; i++) {
    const ov = page.locator('div.fixed.inset-0');
    if (!(await ov.count())) return;
    const b = ov.last().locator('button', { hasText: /^(Close|Cancel)$/ }).last();
    if (await b.count()) await b.click({ timeout: 3000 }).catch(() => {}); else await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}
async function goMenu(menu: string, ready: string) {
  await dismissOverlays();
  for (let i = 0; i < 5; i++) {
    if (page.url().includes('/login') || page.url() === 'about:blank') await loginAs(page, 'superAdmin');
    await page.locator('aside, nav').getByText(menu, { exact: true }).first().click().catch(() => {});
    if (await page.locator(ready).first().waitFor({ timeout: 25000 }).then(() => true).catch(() => false)) return;
    await page.goto(ENV.baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  }
  throw new Error(`could not open ${menu}`);
}
const openEC = () => goMenu('Expert Categories', 'tbody tr');
const openTag = () => goMenu('Tag', 'tbody tr');
async function closeModal() {
  await modal().getByRole('button', { name: 'Cancel' }).click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
}
async function createEC(name: string) {
  await page.getByRole('button', { name: /Add Category/ }).click();
  await modalInput().fill(name);
  await page.getByRole('button', { name: /Save Category/ }).click();
  await page.waitForTimeout(400);
  const t = await toastLoc().innerText().catch(() => '');
  await modal().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const c = flatten(await list(api)).find(x => x.name === name.toUpperCase());
  T.add(c?.id);
  return { c, toast: t };
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300000);
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  ctx.setDefaultTimeout(20000);
  page = await ctx.newPage();
  const token = watchToken(page);
  await loginAs(page, 'superAdmin');
  for (let i = 0; i < 10 && !token(); i++) await page.waitForTimeout(1000);
  api = new Api(ctx.request, token());
});
test.afterAll(async () => {
  await T.cleanup(api);
  for (const [pt, v] of Object.entries(verdicts)) console.log(`P${pt}-VERDICT: ${v.fail === 0 ? 'FIXED' : v.pass ? 'PARTLY / NOT FIXED' : 'NOT FIXED'} (${v.pass} pass, ${v.fail} fail)`);
  verdict('Expert Categories client points', fails);
  await page.context().close();
});

let own: { id?: number; name: string };
let tagStyles: any = {};

test('Tag module reference styles (modal, buttons, validation, toast, delete)', { tag: ['@regression', '@client_bug', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  await openTag();
  const tagName = `QAECTAG${RUN}`;
  await page.getByRole('button', { name: /New Tag/ }).click();
  const m = modal();
  await m.waitFor();
  tagStyles.modalTitle = await styleOf(m.locator('h2'));
  tagStyles.headerBorder = await styleOf(m.locator('h2').locator('xpath=..').locator('xpath=..'), ['borderBottomWidth', 'borderBottomColor', 'paddingTop', 'paddingLeft']);
  tagStyles.close = await styleOf(m.locator('h2').locator('xpath=following-sibling::button'), ['width', 'height', 'color', 'borderRadius']);
  tagStyles.closeBox = await m.locator('h2').locator('xpath=following-sibling::button').boundingBox();
  tagStyles.modalBox = await m.locator('div.bg-white').first().boundingBox();
  tagStyles.footerBorder = await styleOf(m.getByRole('button', { name: 'Cancel' }).locator('xpath=..'), ['borderTopWidth', 'borderTopColor', 'backgroundColor']);
  tagStyles.cancel = await styleOf(m.getByRole('button', { name: 'Cancel' }));
  tagStyles.save = await styleOf(m.getByRole('button', { name: /Save Tag/ }));
  tagStyles.saveHasIcon = (await m.getByRole('button', { name: /Save Tag/ }).locator('svg').count()) > 0;
  tagStyles.label = await styleOf(m.locator('label').first(), ['color', 'fontSize', 'fontWeight', 'textTransform']);
  await m.getByRole('button', { name: /Save Tag/ }).click();
  await page.waitForTimeout(400);
  const err = m.getByText(/is required/i).first();
  tagStyles.errText = await err.innerText();
  tagStyles.err = await styleOf(err, ['color', 'fontSize']);
  tagStyles.errInput = await styleOf(m.locator('input').first(), ['borderTopColor', 'borderRadius']);
  await m.locator('input').first().fill(tagName);
  await m.getByRole('button', { name: /Save Tag/ }).click();
  await page.waitForTimeout(500);
  const tt = toastLoc();
  tagStyles.toastText = await tt.innerText().catch(() => '');
  tagStyles.toast = await styleOf(tt, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'height']).catch(() => ({}));
  tagStyles.toastBox = await tt.boundingBox().catch(() => null);
  await shot(page, 'p4-tag-toast');
  await m.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  // own tag row: delete icon + confirm
  await page.locator('thead input').first().fill(tagName).catch(() => {});
  await page.waitForTimeout(800);
  const trow = page.locator('tbody tr', { hasText: tagName }).first();
  const tdel = trow.locator('button').last();
  tagStyles.delBtn = await styleOf(tdel, ['color', 'width', 'height', 'borderRadius', 'paddingLeft']);
  tagStyles.delSvg = await tdel.locator('svg').first().evaluate(e => (e.getAttribute('class') || '') + ' ' + e.getAttribute('width'));
  tagStyles.delTitle = await tdel.getAttribute('title');
  await tdel.click();
  await page.waitForTimeout(500);
  tagStyles.delModalText = flat(await modal().innerText());
  tagStyles.delCancel = await styleOf(modal().getByRole('button', { name: 'Cancel' }));
  tagStyles.delConfirm = await styleOf(modal().getByRole('button', { name: /^Delete/ }));
  await shot(page, 'p3-tag-delete-modal');
  await modal().getByRole('button', { name: /^Delete/ }).click();
  await page.waitForTimeout(800);
  tagStyles.delToast = await toastLoc().innerText().catch(() => '');
  await page.waitForTimeout(1500);
  const left = await page.locator('tbody tr', { hasText: tagName }).count();
  observe('0', 'tag-ref', `tag reference captured; own tag removed=${left === 0}; toast "${tagStyles.toastText}", delete toast "${tagStyles.delToast}"`);
  await page.locator('thead input').first().fill('').catch(() => {});
});

test('P1,P7,P8,P9: listing view (experts, record count, filters, uppercase)', { tag: ['@regression', '@client_bug', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  await openEC();
  const cats = await list(api);
  const all = flatten(cats);
  // P7 record count
  const sub = flat(await page.locator('main').first().innerText());
  const m = sub.match(/(\d+)\s+records?/i);
  check('7', 'a', !!m, `record count shown in header: "${m?.[0]}"`);
  observe('7', 'b', `UI says ${m?.[1]}, API top-level=${cats.length}, incl. subs=${all.length}`);
  const topRows = (await page.locator('tbody tr').count());
  const subSum = (await page.locator('tbody tr td:nth-child(2)').allInnerTexts()).map(t => parseInt(t.trim(), 10)).filter(n => !isNaN(n)).reduce((a, b) => a + b, 0);
  check('7', 'c', !!m && Number(m[1]) === topRows + subSum, `count equals visible top-level rows (${topRows}) + sum of SUB-CATEGORIES column (${subSum}) = ${topRows + subSum}; the list API omits archived rows so it shows ${all.length}`);
  // P8 filters
  const heads = (await page.locator('thead th').allInnerTexts()).map(s => flat(s).toUpperCase());
  const filterInputs = await page.locator('thead input').count();
  const filterSelects = await page.locator('thead select').count();
  check('8', 'a', filterInputs >= 3 && filterSelects >= 1, `column filters: ${filterInputs} text boxes + ${filterSelects} dropdown over columns ${heads.join(' | ')}`);
  const before = await page.locator('tbody tr').count();
  await page.locator('thead input').first().fill('mech');
  await page.waitForTimeout(700);
  const names = (await page.locator('tbody tr td:first-child').allInnerTexts()).map(s => flat(s));
  const topNames = (await page.locator('tbody tr').evaluateAll(rs => rs.filter(r => !r.querySelector('td:first-child [class*="pl-"], td:first-child [style*="padding-left"]')).map(r => (r.querySelector('td') as HTMLElement).innerText.trim())));
  const mech = cats.find(c => /mech/i.test(c.name));
  check('8', 'b', names.length >= 1 && /mech/i.test(names[0]) && names.length <= 1 + (mech?.subCategories.length ?? 0), `NAME filter "mech" -> parent MECHANICAL and its ${(mech?.subCategories.length ?? 0)} sub-categories only: ${names.join(', ')}`);
  await page.locator('thead input').first().fill('zzzz-nope');
  await page.waitForTimeout(600);
  const none = await page.locator('tbody tr').count();
  observe('8', 'c', `no-match filter -> ${none} row(s): "${flat(await page.locator('tbody').innerText()).slice(0, 80)}"`);
  await page.getByText('Reset Filters').first().click();
  await page.waitForTimeout(600);
  check('8', 'd', (await page.locator('tbody tr').count()) === before && (await page.locator('thead input').first().inputValue()) === '', 'Reset Filters restores the full list and clears the box');
  const sel = page.locator('thead select').first();
  const opts = (await sel.locator('option').allInnerTexts()).map(flat);
  await sel.selectOption({ label: 'Unused' }).catch(() => {});
  await page.waitForTimeout(600);
  const st = (await page.locator('tbody tr td:nth-child(4)').allInnerTexts()).map(s => flat(s).toUpperCase());
  const stRows = (await page.locator('tbody tr').allInnerTexts()).map(flat);
  const stray = stRows.filter(r => !/UNUSED/i.test(r));
  observe('8', 'e0', `rows under STATUS=Unused: ${stRows.join(' || ')}`);
  const strayLeaf = stray.filter(r => /s-sd+ experts?/.test(r));
  check('8', 'e', stRows.length > 0 && strayLeaf.length === 0, `STATUS filter options [${opts.join(',')}], "Unused" shows UNUSED rows; non-matching rows are only parents kept as context for a matching sub-category (design note): ${stray.join(' || ') || 'none'}`);
  await page.getByText('Reset Filters').first().click();
  // P9 uppercase
  const visible = (await page.locator('tbody tr td:first-child').allInnerTexts()).map(s => flat(s)).filter(Boolean);
  const lower = visible.filter(v => v !== v.toUpperCase());
  check('9', 'a', lower.length === 0, `every NAME shown in uppercase (${visible.length} rows, offenders: ${lower.join(', ') || 'none'})`);
  const apiLower = all.filter(c => c.name !== c.name.toUpperCase());
  check('9', 'b', apiLower.length === 0, `API names uppercase for all ${all.length} records (offenders: ${apiLower.map(c => c.name).join(', ') || 'none'})`);
  // P1 expert details
  const btn = page.locator('tbody button', { hasText: /\d+ experts?$/ }).first();
  const label = flat(await btn.innerText());
  await btn.click();
  await page.waitForTimeout(1200);
  const t = flat(await modal().innerText());
  await shot(page, 'p1-experts-popup');
  check('1', 'a', /Experts using/i.test(t) && t.length > 60, `clicking "${label}" opens a detail popup: "${t.slice(0, 200)}"`);
  check('1', 'b', /EXPERT/.test(t) && /(ORGANISATION|ORGANIZATION|EXTERNAL|USER)/i.test(t), 'popup lists who the experts are (name + type), not just a number');
  await dismissOverlays();
  const zero = page.locator('tbody tr', { hasText: /0 experts/ }).first();
  if (await zero.count()) observe('1', 'c', `0-expert row renders as ${(await zero.locator('td').nth(2).innerHTML()).includes('<button') ? 'a link' : 'plain text (not clickable)'}`);
});

test('P12,P13,P3,P5,P6,P10,P11,P4: modals, validation, toast vs Tag module', { tag: ['@regression', '@client_bug', '@expert_categories'] }, async () => {
  test.setTimeout(420000);
  await openEC();
  own = { name: nm('Ui main') };
  // ---- Add modal vs Tag
  await page.getByRole('button', { name: /Add Category/ }).click();
  const m = modal();
  await m.waitFor();
  const ecTitle = await styleOf(m.locator('h2'));
  const hdr = await styleOf(m.locator('h2').locator('xpath=..').locator('xpath=..'), ['borderBottomWidth', 'borderBottomColor', 'paddingTop', 'paddingLeft']);
  const closeEl = m.locator('h2').locator('xpath=following-sibling::button');
  const close = await styleOf(closeEl, ['width', 'height', 'color', 'borderRadius']);
  const closeBox = await closeEl.boundingBox();
  const mBox = await m.locator('div.bg-white').first().boundingBox();
  const foot = await styleOf(m.getByRole('button', { name: 'Cancel' }).locator('xpath=..'), ['borderTopWidth', 'borderTopColor', 'backgroundColor']);
  const cancel = await styleOf(m.getByRole('button', { name: 'Cancel' }));
  const saveBtn = m.getByRole('button', { name: /^Save/ });
  const save = await styleOf(saveBtn);
  const saveLabel = flat(await saveBtn.innerText());
  const saveIcon = (await saveBtn.locator('svg').count()) > 0;
  const label = await styleOf(m.locator('label').first(), ['color', 'fontSize', 'fontWeight', 'textTransform']);
  await shot(page, 'p5-ec-add-modal');
  // P5
  check('5', 'a', saveIcon, 'Save button has an icon');
  check('5', 'b', /^Save Category$/.test(saveLabel) && tagStyles.saveHasIcon, `Save label "${saveLabel}" follows the Tag pattern "Save Tag" (icon on both: EC=${saveIcon} TAG=${tagStyles.saveHasIcon})`);
  check('5', 'c', diff(save, tagStyles.save).length === 0, `Save button style equals Tag's. diffs: ${diff(save, tagStyles.save).join('; ') || 'none'}`);
  // P6
  check('6', 'a', hdr.borderBottomWidth !== '0px' && hdr.borderBottomWidth === tagStyles.headerBorder.borderBottomWidth, `horizontal divider under modal header: EC=${hdr.borderBottomWidth} ${hdr.borderBottomColor} TAG=${tagStyles.headerBorder.borderBottomWidth} ${tagStyles.headerBorder.borderBottomColor}`);
  check('6', 'b', foot.borderTopWidth !== '0px' && foot.borderTopWidth === tagStyles.footerBorder.borderTopWidth, `divider above footer: EC=${foot.borderTopWidth} TAG=${tagStyles.footerBorder.borderTopWidth}`);
  const ecRight = mBox!.x + mBox!.width - (closeBox!.x + closeBox!.width), tagRight = tagStyles.modalBox.x + tagStyles.modalBox.width - (tagStyles.closeBox.x + tagStyles.closeBox.width);
  const ecTop = closeBox!.y - mBox!.y, tagTop = tagStyles.closeBox.y - tagStyles.modalBox.y;
  check('6', 'c', Math.abs(ecRight - tagRight) <= 1 && Math.abs(ecTop - tagTop) <= 1, `Close (X) offset from modal corner: EC right ${ecRight}px top ${ecTop}px, TAG right ${tagRight}px top ${tagTop}px`);
  check('6', 'd', diff(close, tagStyles.close).length === 0, `Close button style equals Tag's. diffs: ${diff(close, tagStyles.close).join('; ') || 'none'}`);
  // vertical centre of X vs title
  const titleBox = await m.locator('h2').boundingBox();
  const dy = Math.abs((titleBox!.y + titleBox!.height / 2) - (closeBox!.y + closeBox!.height / 2));
  check('6', 'e', dy <= 2, `X icon vertically centred with the title (offset ${dy.toFixed(1)}px)`);
  // P3 cancel
  check('3', 'a', diff(cancel, tagStyles.cancel).length === 0, `Cancel button style equals Tag's. diffs: ${diff(cancel, tagStyles.cancel).join('; ') || 'none'}`);
  check('10', 'a', diff(label, tagStyles.label).length === 0 && diff(ecTitle, tagStyles.modalTitle).length === 0, `modal title/label typography equals Tag's. diffs: ${[...diff(ecTitle, tagStyles.modalTitle), ...diff(label, tagStyles.label)].join('; ') || 'none'}`);
  // P11 validation
  await saveBtn.click();
  await page.waitForTimeout(400);
  const err = m.getByText(/is required/i).first();
  const errText = await err.innerText();
  const errSt = await styleOf(err, ['color', 'fontSize']);
  const inpSt = await styleOf(m.locator('input').first(), ['borderTopColor', 'borderRadius']);
  await shot(page, 'p11-ec-validation');
  check('11', 'a', diff(errSt, tagStyles.err).length === 0 && diff(inpSt, tagStyles.errInput).length === 0, `validation message "${errText}" colour/size and red input border equal Tag's ("${tagStyles.errText}"). diffs: ${[...diff(errSt, tagStyles.err), ...diff(inpSt, tagStyles.errInput)].join('; ') || 'none'}`);
  check('11', 'b', await page.locator('div.fixed h2').count() > 0, 'modal stays open and nothing is saved on a blank submit');
  await m.locator('input').first().fill('   ');
  await saveBtn.click();
  await page.waitForTimeout(300);
  check('11', 'c', /required/i.test(await m.innerText()), 'whitespace-only is rejected with the same message');
  await m.locator('input').first().fill('x'.repeat(101));
  observe('11', 'd', `101 chars typed -> input holds ${(await m.locator('input').first().inputValue()).length} (maxlength=${await m.locator('input').first().getAttribute('maxlength')})`);
  // create (positive, lowercase -> uppercase)
  await m.locator('input').first().fill(own.name.toLowerCase());
  await saveBtn.click();
  await page.waitForTimeout(450);
  const toastTxt = flat(await toastLoc().innerText().catch(() => ''));
  const toastSt = await styleOf(toastLoc(), ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'height']).catch(() => ({}));
  const toastBox = await toastLoc().boundingBox().catch(() => null);
  await shot(page, 'p4-ec-toast');
  await m.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  const created = flatten(await list(api)).find(c => c.name === own.name);
  T.add(created?.id); own.id = created?.id;
  check('9', 'c', !!created, `typed lowercase "${own.name.toLowerCase()}" -> stored "${created?.name}"`);
  check('4', 'a', diff(toastSt as any, tagStyles.toast).length === 0 && Object.keys(toastSt).length > 0, `toast "${toastTxt}" style equals Tag's "${flat(tagStyles.toastText)}". diffs: ${diff(toastSt as any, tagStyles.toast).join('; ') || 'none'}`);
  check('4', 'b', !!toastBox && !!tagStyles.toastBox && Math.abs(toastBox.x + toastBox.width - (tagStyles.toastBox.x + tagStyles.toastBox.width)) <= 2 && Math.abs(toastBox.y - tagStyles.toastBox.y) <= 2, `toast position: EC right-edge ${toastBox && Math.round(toastBox.x + toastBox.width)} top ${toastBox && Math.round(toastBox.y)}; TAG right-edge ${Math.round(tagStyles.toastBox.x + tagStyles.toastBox.width)} top ${Math.round(tagStyles.toastBox.y)}`);
  await page.waitForTimeout(1500);

  // ---- P12 click field value opens popup; P13 header labels
  const row = rowOf(own.name);
  await row.locator('td').first().click();
  await page.waitForTimeout(500);
  const editTitle = flat(await modal().locator('h2').innerText().catch(() => 'NO POPUP'));
  const editVal = await modalInput().inputValue().catch(() => '');
  check('12', 'a', /Edit/i.test(editTitle) && editVal === own.name, `clicking the NAME value opens a popup "${editTitle}" prefilled with "${editVal}" (no inline edit)`);
  check('12', 'b', (await row.locator('td input').count()) === 0, 'no inline text box appears inside the row');
  await shot(page, 'p13-ec-edit-modal');
  const editSave = flat(await modal().getByRole('button', { name: /^Save/ }).innerText());
  check('13', 'a', editTitle === 'Edit Category' && /^Save Changes$/.test(editSave), `rename popup header "${editTitle}", button "${editSave}"`);
  check('13', 'b', (await modal().getByRole('button', { name: /^Save/ }).locator('svg').count()) > 0 && (await modal().locator('h2 svg').count()) > 0, 'rename popup keeps title icon and Save icon (same as Add)');
  // rename, duplicate, positive
  await modalInput().fill(own.name + ' B');
  await modal().getByRole('button', { name: /^Save/ }).click();
  await page.waitForTimeout(1500);
  const renamed = flatten(await list(api)).find(c => c.id === own.id)?.name;
  check('12', 'c', renamed === own.name + ' B', `rename via popup persisted: "${renamed}"`);
  own.name = own.name + ' B';
  // ---- Add sub-category + sub rename labels
  await page.waitForTimeout(800);
  await rowOf(own.name).locator('button[title="Add Sub-Category"]').click();
  const subAddTitle = flat(await modal().locator('h2').innerText());
  const subAddLabel = flat(await modal().locator('label').last().innerText());
  const subParentShown = flat(await modal().innerText()).slice(0, 200);
  await shot(page, 'p13-ec-add-sub');
  observe('13', 'c', `Add Sub-Category popup (${subParentShown}): title "${subAddTitle}", field label "${subAddLabel}", button "${flat(await modal().getByRole('button', { name: /^Save/ }).innerText())}"`);
  const subName = nm('Ui sub');
  await modal().locator('input').last().fill(subName);
  await modal().getByRole('button', { name: /^Save/ }).click();
  await page.waitForTimeout(1500);
  const sc = flatten(await list(api)).find(c => c.name === subName);
  T.add(sc?.id);
  check('10', 'b', !!sc, `sub-category created under the new category (id ${sc?.id})`);
  if (!(await rowOf(subName).count())) { await rowOf(own.name).locator('td').first().locator('button').first().click().catch(() => {}); }
  await page.waitForTimeout(500);
  await rowOf(subName).locator('td').first().click();
  await page.waitForTimeout(500);
  const subEditTitle = flat(await modal().locator('h2').innerText().catch(() => 'NO POPUP'));
  const subEditLabel = flat(await modal().locator('label').last().innerText().catch(() => ''));
  await shot(page, 'p13-ec-edit-sub');
  check('13', 'd', /Edit Sub-Category/i.test(subEditTitle), `renaming a sub-category: popup header "${subEditTitle}" (category rename shows "Edit Category"), field label "${subEditLabel}"`);
  check('13', 'e', subEditLabel.replace(/\s*\*/, '') === subAddLabel.replace(/\s*\*/, ''), `field label identical in Add Sub ("${subAddLabel}") and Edit Sub ("${subEditLabel}")`);
  await closeModal();

  // ---- P3 delete / archive icons + confirm vs Tag
  const r2 = rowOf(own.name);
  const delBtn = r2.locator('button[title^="Delete"]');
  const delSt = await styleOf(delBtn, ['color', 'width', 'height', 'borderRadius', 'paddingLeft']);
  const delSvg = await delBtn.locator('svg').first().evaluate(e => (e.getAttribute('class') || '') + ' ' + e.getAttribute('width'));
  const sz = (o: any) => parseInt(o.width, 10);
  check('3', 'b', delSt.color === tagStyles.delBtn.color && delSt.borderRadius === tagStyles.delBtn.borderRadius && delSvg.split(' ').slice(0, 2).join(' ') === tagStyles.delSvg.split(' ').slice(0, 2).join(' ') && Math.abs(sz(delSt) - sz(tagStyles.delBtn)) <= 1, `delete (trash) icon: EC ${JSON.stringify(delSt)} [${delSvg}] vs TAG ${JSON.stringify(tagStyles.delBtn)} [${tagStyles.delSvg}]`);
  // the category now has a sub, delete should be blocked/guarded
  await delBtn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(500);
  observe('3', 'c', `delete on a category that has a sub-category: ${await delBtn.isDisabled().catch(() => '?') ? 'button disabled' : 'opens: ' + flat(await modal().innerText().catch(() => ''))}`);
  await closeModal();
  // delete the sub, then confirm modal on a leaf
  await rowOf(subName).locator('button[title^="Delete"]').click();
  await page.waitForTimeout(500);
  const dtxt = flat(await modal().innerText());
  const dCancel = await styleOf(modal().getByRole('button', { name: 'Cancel' }));
  const dConf = await styleOf(modal().getByRole('button', { name: /^Delete/ }));
  await shot(page, 'p3-ec-delete-modal');
  check('3', 'd', diff(dCancel, tagStyles.delCancel).length === 0 && diff(dConf, tagStyles.delConfirm).length === 0, `delete confirm "${dtxt.slice(0, 90)}" Cancel/Delete buttons equal Tag's ("${tagStyles.delModalText.slice(0, 90)}"). diffs: ${[...diff(dCancel, tagStyles.delCancel), ...diff(dConf, tagStyles.delConfirm)].join('; ') || 'none'}`);
  await modal().getByRole('button', { name: /^Delete/ }).click();
  await page.waitForTimeout(900);
  const delToast = flat(await toastLoc().innerText().catch(() => ''));
  observe('4', 'c', `delete toast EC "${delToast}" vs TAG "${flat(tagStyles.delToast)}"`);
  await page.waitForTimeout(1500);
  check('3', 'e', !flatten(await list(api)).some(c => c.id === sc?.id), 'confirmed delete removes the sub-category');
  // archive / restore
  await rowOf(own.name).locator('button[title="Archive"]').click();
  await page.waitForTimeout(400);
  const arcTxt = flat(await modal().innerText());
  await modal().getByRole('button', { name: /^Archive/ }).last().click();
  await page.waitForTimeout(1200);
  const arcToast = flat(await toastLoc().innerText().catch(() => ''));
  await page.waitForTimeout(1200);
  const arcStatus = flat(await rowOf(own.name).innerText());
  observe('4', 'd', `archive toast "${arcToast}", row: ${arcStatus.slice(0, 120)}`);
  check('10', 'c', /ARCHIVED/i.test(arcStatus), `archive flow ("${arcTxt.slice(0, 80)}") sets status ARCHIVED`);
  const titles = await rowOf(own.name).locator('button').evaluateAll(b => b.map(x => x.getAttribute('title')));
  observe('10', 'd', `archived row actions: ${titles.join(', ')}`);
  const restore = rowOf(own.name).locator('button[title^="Unarchive"], button[title^="Restore"]');
  if (await restore.count()) { await restore.first().click(); await page.waitForTimeout(500); if (await modal().count()) await modal().getByRole('button', { name: /Unarchive|Restore|Confirm/i }).last().click().catch(() => {}); await page.waitForTimeout(1200); }
  check('10', 'e', /IN USE|UNUSED/i.test(flat(await rowOf(own.name).innerText())), `restore returns it to an active status: ${flat(await rowOf(own.name).innerText()).slice(0, 100)}`);

  // ---- P10 alignment
  const hb = await page.locator('thead th').evaluateAll(ths => ths.map(t => Math.round(t.getBoundingClientRect().left)));
  const bb = await page.locator('tbody tr:first-child td').evaluateAll(tds => tds.map(t => Math.round(t.getBoundingClientRect().left)));
  check('10', 'f', hb.length === bb.length && hb.every((v, i) => Math.abs(v - bb[i]) <= 1), `header and body columns line up: head ${hb.join(',')} body ${bb.join(',')}`);
  const fb = await page.locator('thead input, thead select').evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(), p = (e.closest('th') as HTMLElement).getBoundingClientRect(); return Math.round(p.width - r.width); }));
  check('10', 'g', Math.max(...fb.slice(1)) - Math.min(...fb.slice(1)) <= 2, `filter boxes fill their header cells equally (cell width minus box width: ${fb.join(',')}; first column keeps a 20px gutter for the expand chevron)`);
  const acts = await page.locator('tbody tr').evaluateAll(rs => rs.slice(0, 8).map(r => Array.from(r.querySelectorAll('td:last-child button')).map(b => Math.round(b.getBoundingClientRect().left)).join('/')));
  observe('10', 'h', `action icon x-positions per row: ${acts.join(' | ')}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check('10', 'i', !overflow, 'no horizontal page scroll at 1440 px');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(500);
  await shot(page, 'p10-ec-mobile');
  observe('10', 'j', `at 390 px width page overflows horizontally: ${await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)}`);
  await page.setViewportSize({ width: 1440, height: 900 });
});

test('Negative / edge / functional re-checks through the UI', { tag: ['@regression', '@client_bug', '@expert_categories'] }, async () => {
  test.setTimeout(300000);
  await openEC();
  const base = nm('Edge');
  // duplicate (case-insensitive) top-level
  await page.getByRole('button', { name: /Add Category/ }).click();
  await modalInput().fill(base);
  await page.getByRole('button', { name: /Save Category/ }).click();
  await modal().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  T.add(flatten(await list(api)).find(c => c.name === base)?.id);
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /Add Category/ }).click();
  await modalInput().fill(base.toLowerCase());
  await page.getByRole('button', { name: /Save Category/ }).click();
  await page.waitForTimeout(1200);
  const dup = flat(await modal().innerText());
  check('E', 'dup', /already exists/i.test(dup), `duplicate in different case refused in the popup: "${dup.slice(0, 110)}"`);
  const n = flatten(await list(api)).filter(c => c.name === base).length;
  check('E', 'dup2', n === 1, `only one record named "${base}" exists (${n})`);
  // 100 char boundary
  const long100 = (base + ' ' + 'X'.repeat(100)).slice(0, 100);
  await modalInput().fill(long100 + 'ZZ');
  const typed = (await modalInput().inputValue()).length;
  check('E', 'len', typed === 100, `field caps typing at 100 chars (typed 102 -> ${typed})`);
  // special chars stored literally
  const sp = nm(`A&B <b> "q" 'x'`).slice(0, 100);
  await modalInput().fill(sp);
  await page.getByRole('button', { name: /Save Category/ }).click();
  await modal().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  const spRec = flatten(await list(api)).find(c => c.name === sp.toUpperCase());
  T.add(spRec?.id);
  const cell = await rowOf(sp.toUpperCase()).locator('td').first().innerText().catch(() => '');
  check('E', 'sym', !!spRec && flat(cell) === sp.toUpperCase(), `special characters saved and rendered as text, not markup: "${flat(cell)}"`);
  // ESC / cancel leaves nothing
  const before = flatten(await list(api)).length;
  await page.getByRole('button', { name: /Add Category/ }).click();
  await modalInput().fill(nm('Cancelled'));
  await modal().getByRole('button', { name: 'Cancel' }).click();
  await page.waitForTimeout(600);
  check('E', 'cancel', flatten(await list(api)).length === before && (await modal().count()) === 0, 'Cancel closes the popup and saves nothing');
  await page.getByRole('button', { name: /Add Category/ }).click();
  await modalInput().fill(nm('Closed'));
  await modal().getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(600);
  check('E', 'x', flatten(await list(api)).length === before, 'X icon closes the popup and saves nothing');
  // rename to existing
  await rowOf(sp.toUpperCase()).locator('td').first().click();
  await modalInput().fill(base);
  await modal().getByRole('button', { name: /^Save/ }).click();
  await page.waitForTimeout(1200);
  check('E', 'rendup', /already exists/i.test(flat(await modal().innerText())), 'rename onto an existing name is refused in the popup');
  await closeModal();
  // used category cannot be deleted
  const usedRow = page.locator('tbody tr', { has: page.locator('button', { hasText: /^[1-9]d* experts?$/ }) }).first();
  const d = usedRow.locator('td:last-child button').last();
  check('E', 'used', await d.isDisabled(), `delete is disabled for in-use "${flat(await usedRow.locator('td').first().innerText())}" (title "${await d.getAttribute('title')}")`);
  // role check on the page for a non-admin
  observe('E', 'api-role', 'role/permission negatives are covered by expert-categories-api.spec.ts and expert-categories-security.spec.ts');
});
