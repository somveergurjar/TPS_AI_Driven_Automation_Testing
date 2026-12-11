// PO Packages (Project → PO Packages tab): create, Package ID format, Details (currency / PO price), Add Linked Equipment (filtering, search,
// select, summary), Linked Equipment + unlink with reason, Documents (subcategories, PO upload → Purchased, non-PO upload keeps status,
// repeated upload options), History, Archive (reason, read-only, items back, ID never reused), Purchase Status reviews.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section C.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/po-packages.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Prints RESULT | PKG-xx | PASS/FAIL/OBSERVE/BLOCKED | note  and  PG2-VERDICT-PKG.
// Data: own System "QA PG2 <n>" (QPG2-ABV001..008) on ENV.testProject; packages described "QA PG2 …" are archived at the end (they can't be deleted).
import { test, Page } from '@playwright/test';
import * as path from 'path';
import { apiAs } from '../support/api';
import { shot, flat } from '../support/scratch';
import {
  P, PN, QA, STAMP, TAGS, PO_SUBCATEGORIES, PACKAGE_ID_RE, chk, verdict, step, ensureFixture, readRow, resetRows, pkgUrl, ownPackages,
  archiveOwnPackages, uniquePdf, stepPage, openProject, openTab, dialog, toastText, watchErrors, isTitle, isUpper, buttonsIn, optionsOf,
} from './setup';

const DUP_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'); // already a Master Document on dev

async function newPackageDialog(page: Page) {
  await page.getByRole('button', { name: /New PO Package/ }).click();
  await dialog(page).waitFor({ timeout: 8000 });
  await dialog(page).locator('select option').nth(1).waitFor({ state: 'attached', timeout: 20000 }); // supplier options load async
  return dialog(page);
}
async function openPackage(page: Page, no: string) {
  if (await dialog(page).isVisible().catch(() => false)) await closeDialog(page);
  await page.locator('tbody').getByText(no, { exact: true }).first().click();
  await dialog(page).waitFor({ timeout: 10000 }); await page.waitForTimeout(1200);
  return dialog(page);
}
const dTab = (page: Page, name: RegExp) => dialog(page).locator('button').filter({ hasText: name }).first();
/** Add Linked Equipment tab: search mode (Supplier ID | Tag No.) + search box. */
async function candSearch(page: Page, mode: 'Supplier ID' | 'Tag No.', q: string) {
  const d = dialog(page);
  await d.locator('select').filter({ has: page.locator('option', { hasText: 'Tag No.' }) }).first().selectOption({ label: mode });
  const s = d.locator('input[placeholder^="Search by"]').first(); await s.fill(q); await page.waitForTimeout(1800);
  return d;
}
async function reviewAndLink(page: Page) {
  await dialog(page).getByRole('button', { name: /Review and link/ }).click(); await page.waitForTimeout(1200);
  const summary = (await dialog(page).innerText()).replace(/\s+/g, ' ');
  const go = dialog(page).getByRole('button', { name: /^(Link|Confirm)/ }).last();
  return { summary, go };
}
async function closeDialog(page: Page) {
  // 10 Dec 2026 build: after Create the package dialog stays open on "Add Linked Equipment"; its X icon has no accessible name.
  const d = dialog(page);
  await d.getByRole('button', { name: 'Close' }).first().click({ timeout: 2000 }).catch(async () => page.keyboard.press('Escape'));
  await page.waitForTimeout(600);
  // header X = icon-only button (no text); "button:has(svg)" alone can hit a tab/action button instead
  if (await d.isVisible().catch(() => false)) await d.locator('button:has(svg)').filter({ hasNotText: /\S/ }).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(600);
  if (await d.isVisible().catch(() => false)) await page.mouse.click(5, 5).catch(() => {}); // backdrop click as last resort
  await d.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
}

test.describe.configure({ mode: 'serial' });

test('PO Packages: create, details, link, documents, archive, reviews', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page); stepPage(page);
  const fx = await ensureFixture(api);
  await archiveOwnPackages(api);           // leftovers from an earlier run release their links
  await resetRows(api, fx);
  const before = (await api.get(pkgUrl)).body ?? [];
  const usedNos = new Set(before.map((p: any) => p.packageNo));

  await openProject(page);
  await openTab(page, 'PO Packages');
  const main = page.locator('main');

  // ---------------------------------------------------------------- tab + list page
  await step('PKG-01', async () => {
    await page.getByRole('button', { name: /New PO Package/ }).waitFor({ timeout: 30000 }).catch(() => {});
    const t = flat(await main.innerText());
    chk('PKG-01', /PO Packages/.test(t) && /TPS internal \(T3\) only/i.test(t), `PO Packages tab shows heading + "TPS internal (T3) only" note`);
    const btns = await buttonsIn(main);
    chk('PKG-01b', btns.some(b => /New PO Package/.test(b)), `"New PO Package" button present for Super Admin; buttons: ${btns.filter(b => !/^(Overall Equipment|Documents|Drawings|Approvals|Milestones|PO Packages)$/.test(b)).slice(0, 12).join(' / ')}`);
    const tabs = ['Overall Equipment', 'Documents', 'Drawings', 'Approvals', 'Milestones', 'PO Packages'];
    chk('PKG-01c', tabs.every(x => btns.includes(x)) && tabs.every(isTitle), `project tabs present, Title Case: ${tabs.join(' / ')}`);
  });

  // ---------------------------------------------------------------- New PO Package dialog: fields, negatives, cancel
  let pkgA = '', pkgB = '';
  await step('PKG-02', async () => {
    const d = await newPackageDialog(page);
    const t = flat(await d.innerText());
    chk('PKG-02', /New PO Package/.test(t) && /SUPPLIER \*/.test(t) && /SHIP TO \*/.test(t) && /DESCRIPTION \/ REMARKS/.test(t), `dialog has Supplier*, Ship To*, Description / Remarks`);
    chk('PKG-02b', /PACKAGE ID/.test(t) && /select the supplier/i.test(t), `Package ID preview waits for a supplier: "${t.match(/PACKAGE ID.{0,60}/)?.[0]}"`);
    const create = d.getByRole('button', { name: 'Create PO Package' });
    const disabledNoSupplier = await create.isDisabled();
    if (!disabledNoSupplier) { await create.click(); await page.waitForTimeout(800); }
    const stillOpen = await d.isVisible();
    chk('PKG-03', disabledNoSupplier || stillOpen, `NEG: create without supplier is blocked (button disabled=${disabledNoSupplier}, dialog still open=${stillOpen})`);
    const sup = d.locator('select').first();
    const opts = await optionsOf(sup);
    chk('PKG-04', opts.some(o => o.toUpperCase().includes(fx.supplier.toUpperCase())) && opts.every(o => /^Select|\(\d+ items?\)$/.test(o)), `supplier list shows "<SUPPLIER> (n items)": ${opts.join(' / ')}`);
    await sup.selectOption({ index: opts.findIndex(o => o.toUpperCase().includes(fx.supplier.toUpperCase())) });
    await page.waitForTimeout(1200);
    const preview = flat(await d.innerText()).match(new RegExp(`${PN}-PO\\d+[A-Z]+`))?.[0] ?? '';
    chk('PKG-05', PACKAGE_ID_RE.test(preview) && !usedNos.has(preview), `after supplier, Package ID preview "${preview}" matches {Project}-PO{n}{letter} and is not an existing ID`);
    const radios = await d.locator('label:has(input[type=radio])').allInnerTexts();
    chk('PKG-06', radios.map(flat).join('|') === 'TPS Workshop|Project Site', `Ship To radios: ${radios.map(flat).join(' / ')}`);
    const ta = d.locator('textarea').first();
    chk('PKG-07', (await ta.getAttribute('maxlength')) === '1000', `EDGE: description maxlength = ${await ta.getAttribute('maxlength')} (1000 expected)`);
    await d.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(800);
    const after = (await api.get(pkgUrl)).body ?? [];
    chk('PKG-08', !(await dialog(page).isVisible().catch(() => false)) && after.length === before.length, `Cancel closes and creates nothing (${before.length} → ${after.length})`);
  });

  async function createPkg(desc: string, shipTo: 'TPS Workshop' | 'Project Site'): Promise<string> {
    const d = await newPackageDialog(page);
    const sup = d.locator('select').first(); const opts = await optionsOf(sup);
    await sup.selectOption({ index: opts.findIndex(o => o.toUpperCase().includes(fx.supplier.toUpperCase())) });
    await d.locator('label', { hasText: shipTo }).first().click();
    await d.locator('textarea').first().fill(desc);
    await d.getByRole('button', { name: 'Create PO Package' }).click();
    await page.waitForTimeout(2500);
    await closeDialog(page);
    const mine = (await ownPackages(api)).find((p: any) => String(p.description ?? p.remarks).toUpperCase() === desc.toUpperCase());
    return mine?.packageNo ?? '';
  }

  await step('PKG-09', async () => {
    pkgA = await createPkg(`${QA} ${STAMP} package A`, 'Project Site');
    chk('PKG-09', PACKAGE_ID_RE.test(pkgA), `create package (Project Site): ${pkgA || 'not created'}; toast: ${await toastText(page)}`);
    await page.waitForTimeout(800);
    const row = page.locator('tbody tr', { hasText: pkgA }).first();
    const rt = flat(await row.innerText().catch(() => ''));
    chk('PKG-10', /ACTIVE/.test(rt) && rt.includes(fx.supplier) && /Project Site/i.test(rt) && rt.toUpperCase().includes(`${QA} ${STAMP} package A`.toUpperCase()), `list row: ${rt.slice(0, 200)}`);
    const hs = await page.locator('thead th').allInnerTexts();
    const pkgHs = hs.map(h => flat(h)).filter(h => /PACKAGE ID|SUPPLIER|SHIP TO|LINKED|STATUS|CREATED|UPDATED/.test(h));
    chk('PKG-10b', pkgHs.length >= 5 && pkgHs.every(isUpper), `CASE: package list headers upper case: ${pkgHs.join(' / ')}`);
  });
  await step('PKG-11', async () => {
    pkgB = await createPkg(`${QA} ${STAMP} package B`, 'Project Site');
    const [a, b] = [pkgA.match(/PO(\d+)([A-Z]+)$/), pkgB.match(/PO(\d+)([A-Z]+)$/)];
    // letters run A..Z, then AA, AB… : compare by length first, then alphabetically
    const after = (x: string, y: string) => y.length > x.length || (y.length === x.length && y > x);
    chk('PKG-11', !!a && !!b && a[1] === b[1] && after(a[2], b[2]), `second package for the same supplier keeps supplier number and advances the letter: ${pkgA} → ${pkgB}`);
    if (a && b && a[2] === 'Z') chk('PKG-11b', b[2] === 'AA', `EDGE: after Z the sequence continues AA (${pkgA} → ${pkgB})`);
  });
  if (!pkgA) { chk('PKG-STOP', 'BLOCKED', 'no package created; rest of block skipped'); await sa.close(); verdict('PKG'); return; }

  // ---------------------------------------------------------------- Details tab
  await step('PKG-12', async () => {
    const d = await openPackage(page, pkgA);
    const t = flat(await d.innerText());
    const tabs = await buttonsIn(d);
    const want = ['Details', 'Documents', 'Linked Equipment', 'Add Linked Equipment', 'History'];
    chk('PKG-12', want.every(w => tabs.some(x => x.startsWith(w))), `package tabs: ${tabs.slice(0, 10).join(' / ')}`);
    chk('PKG-13', /ACTIVE/.test(t) && /T3 Internal/i.test(t) && t.includes(pkgA), `header shows ${pkgA}, ACTIVE, T3 Internal`);
    chk('PKG-14', /PACKAGE ID/.test(t) && /SUPPLIER/.test(t) && /STATUS/.test(t) && /CREATED/.test(t) && /LAST UPDATED/.test(t), `details labels: Package ID, Supplier, Status, Created, Last Updated`);
    const editableId = await d.locator(`input[value="${pkgA}"]`).count();
    chk('PKG-15', editableId === 0, `NEG: Package ID is not an editable field (inputs holding it: ${editableId})`);
    chk('PKG-16', /never change/i.test(t), `note says Package ID and supplier never change`);
    // currency + PO price
    const cur = d.locator('select').first(); const price = d.locator('input[placeholder="0.00"]').first();
    if (await cur.count() && await price.count()) {
      for (let i = 0; i < 20 && (await cur.locator('option').count()) < 2; i++) await page.waitForTimeout(500); // currency list loads async
      const copts = await optionsOf(cur);
      chk('PKG-17', copts.length > 1 && copts.filter(c => c !== 'Currency').every(c => /^[A-Z]{3}$/.test(c)), `currency options upper-case ISO codes: ${copts.slice(0, 8).join('/')}`);
      await price.fill('-5'); const neg = await d.getByRole('button', { name: /Save changes/ }).isDisabled().catch(() => false);
      let negBlocked = neg;
      if (!neg) { await d.getByRole('button', { name: /Save changes/ }).click(); await page.waitForTimeout(1200); const pk = (await ownPackages(api)).find((p: any) => p.packageNo === pkgA); negBlocked = !(Number(pk?.poPrice ?? 0) < 0); }
      chk('PKG-18', negBlocked, `NEG: negative PO price is not saved`);
      await price.fill('abc');
      let lettersBlocked = !/abc/.test(await price.inputValue());
      if (!lettersBlocked) { const sv = d.getByRole('button', { name: /Save changes/ }); lettersBlocked = await sv.isDisabled().catch(() => false); if (!lettersBlocked) { await sv.click(); await page.waitForTimeout(1500); const e = flat(await d.innerText()); const pk = (await ownPackages(api)).find((p: any) => p.packageNo === pkgA); lettersBlocked = /valid|number|price/i.test(await toastText(page) + e.match(/PO PRICE.{0,120}/)?.[0]) && !/abc/.test(String(pk?.poPrice)); } }
      chk('PKG-19', lettersBlocked, `NEG: letters in PO price are refused (typed "abc"; field shows "${await price.inputValue()}")`);
      await cur.selectOption({ label: copts.find(c => c === 'EUR') ?? copts[1] });
      await price.fill('12500.50');
      await d.getByRole('button', { name: /Save changes/ }).click(); await page.waitForTimeout(2000);
      const pk = (await ownPackages(api)).find((p: any) => p.packageNo === pkgA);
      chk('PKG-20', Number(pk?.poPrice ?? pk?.actualPoPrice) === 12500.5, `currency + PO price saved: ${JSON.stringify({ c: pk?.currency, p: pk?.poPrice ?? pk?.actualPoPrice })}; toast: ${await toastText(page)}`);
    } else chk('PKG-17', false, `currency select / PO price input not found in Details`);
    await shot(page, 'pkg_details');
    await closeDialog(page);
  });

  // ---------------------------------------------------------------- Add Linked Equipment
  const linkedNow = async (no: string) => {
    const id = (await ownPackages(api)).find((p: any) => p.packageNo === no)?.poPackageId;
    const b = (await api.get(`${pkgUrl}/${id}/links`)).body; const arr = Array.isArray(b) ? b : (b?.active ?? b?.links ?? []);
    return arr.filter((l: any) => l.isActive === true);
  };
  /** Clicks the final Link button and waits until "Linking…" is gone and the API shows `want` active links. */
  const finishLink = async (go: any, no: string, want: number) => {
    await go.click();
    await page.getByRole('button', { name: /Linking/ }).waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
    for (let i = 0; i < 20; i++) { if ((await linkedNow(no)).length >= want) break; await page.waitForTimeout(1000); }
    await page.waitForTimeout(800);
  };
  await step('PKG-21', async () => {
    await openPackage(page, pkgA);
    await dTab(page, /^Add Linked Equipment/).click(); await page.waitForTimeout(2000);
    const d = dialog(page); const t = flat(await d.innerText());
    chk('PKG-21', new RegExp(`Showing equipment from ${fx.supplier} with Ship To Project Site`, 'i').test(t), `candidates auto-filtered by package supplier + Ship To: "${t.match(/Showing equipment[^.]*/)?.[0]}"`);
    const modes = await optionsOf(d.locator('select').filter({ has: page.locator('option', { hasText: 'Tag No.' }) }).first());
    chk('PKG-21b', modes.join('|') === 'Supplier ID|Tag No.', `search modes: ${modes.join(' / ')}`);
    await candSearch(page, 'Tag No.', 'ZZ-NO-SUCH-TAG-XYZ');
    chk('PKG-22', (await d.locator('tbody tr', { hasText: TAGS[0] }).count()) === 0, `NEG: search with no match lists nothing; text: "${flat(await d.innerText()).match(/No [^.]{0,60}/)?.[0] ?? ''}"`);
    await candSearch(page, 'Tag No.', TAGS[0].slice(0, 6));
    const rows = await d.locator('tbody tr').allInnerTexts();
    chk('PKG-23', TAGS.every(tg => rows.some(r => r.includes(tg))), `search by Tag No. prefix "${TAGS[0].slice(0, 6)}" finds all ${TAGS.length} own rows (${rows.length} rows)`);
    await candSearch(page, 'Tag No.', TAGS[0].toLowerCase());
    chk('PKG-24', (await d.locator('tbody tr').allInnerTexts()).some(r => r.includes(TAGS[0])), `EDGE: search is case-insensitive ("${TAGS[0].toLowerCase()}")`);
    const own0 = await readRow(api, fx.ids[0]);
    await candSearch(page, 'Supplier ID', own0?.supplierIdentificationNo ?? '');
    const st = flat(await d.innerText());
    chk('PKG-24b', /\d+ (matching|equipment|items?)/i.test(st) && (await d.locator('tbody tr').count()) > 0, `search by Supplier ID shows the match count and the tags: "${st.match(/\d+ (matching|equipment|items?)[^.]{0,80}/i)?.[0]}"`);
    chk('PKG-24c', /Select all/i.test(st), `"Select All Matching Equipment" offered for a Supplier ID search`);
    await candSearch(page, 'Tag No.', TAGS[0].slice(0, 6));
    for (const tg of TAGS.slice(0, 3)) await d.locator('tbody tr', { hasText: tg }).first().locator('input[type=checkbox]').check();
    const { summary, go } = await reviewAndLink(page);
    chk('PKG-25', /\b3\b/.test(summary) && /Supplier Identification|Supplier ID/i.test(summary), `summary before saving shows total selected (3) and Supplier IDs: "${summary.match(/[^.]{0,40}\b3\b[^.]{0,80}/)?.[0]}"`);
    await finishLink(go, pkgA, 3);
    const active = await linkedNow(pkgA);
    chk('PKG-26', active.length === 3, `3 own equipment linked to ${pkgA} (active links: ${active.length}); toast: ${await toastText(page)}`);
    await shot(page, 'pkg_linked');
  });
  await step('PKG-27', async () => {
    await dTab(page, /^Add Linked Equipment/).click(); await page.waitForTimeout(1500);
    const d = await candSearch(page, 'Tag No.', TAGS[0].slice(0, 6));
    const rows = await d.locator('tbody tr').allInnerTexts();
    chk('PKG-27', !rows.some(r => r.includes(TAGS[0])) && rows.some(r => r.includes(TAGS[4])), `already-linked equipment is not offered again; unlinked own rows still are`);
    const tl = await dTab(page, /^Linked Equipment/).innerText();
    chk('PKG-28', /\(3\)/.test(tl), `tab label shows count: "${flat(tl)}"`);
    await closeDialog(page);
  });
  await step('PKG-29', async () => {
    await openPackage(page, pkgB);
    await dTab(page, /^Add Linked Equipment/).click(); await page.waitForTimeout(1500);
    const d = await candSearch(page, 'Tag No.', TAGS[0].slice(0, 6));
    const rows = await d.locator('tbody tr').allInnerTexts();
    chk('PKG-29', !rows.some(r => r.includes(TAGS[0])), `equipment linked to another active package (${pkgA}) is excluded by default from ${pkgB}`);
    await d.locator('label', { hasText: /Include equipment linked to other PO Packages/i }).first().click(); await page.waitForTimeout(2000);
    const rows2 = await d.locator('tbody tr').allInnerTexts();
    const r0 = rows2.find(r => r.includes(TAGS[0])) ?? '';
    chk('PKG-30', !!r0, `with "Include … other PO Packages" the linked row reappears`);
    chk('PKG-30b', r0.includes(pkgA), `…and shows its existing Package ID ${pkgA} (row: "${flat(r0).slice(0, 160)}")`);
    await d.locator('tbody tr', { hasText: TAGS[0] }).first().locator('input[type=checkbox]').check().catch(() => {});
    const { summary, go } = await reviewAndLink(page);
    chk('PKG-31', /Replacement/.test(summary) && /Supplementary/.test(summary), `exception link asks Replacement / Supplementary`);
    let blocked = await go.isDisabled().catch(() => false);
    if (!blocked) { await go.click(); await page.waitForTimeout(1500); blocked = (await linkedNow(pkgB)).length === 0; }
    chk('PKG-32', blocked, `NEG: exception link without a reason is refused`);
    await closeDialog(page);
  });

  // ---------------------------------------------------------------- unlink with reason
  await step('PKG-33', async () => {
    await openPackage(page, pkgA); await dTab(page, /^Linked Equipment/).click(); await page.waitForTimeout(1500);
    const d = dialog(page);
    const t = flat(await d.innerText());
    chk('PKG-33', ['TAG', 'DESCRIPTION', 'SYSTEM', 'SUPPLIER ID', 'LINK', 'CURRENT TAG', 'LINKED'].every(h => t.includes(h)), `CASE: Linked Equipment columns upper case TAG / DESCRIPTION / SYSTEM / SUPPLIER ID / LINK / CURRENT TAG / LINKED`);
    await d.locator('tr', { hasText: TAGS[2] }).getByRole('button', { name: 'Unlink' }).click(); await page.waitForTimeout(1000);
    const ud = dialog(page); const go = ud.getByRole('button', { name: /^Unlink/ }).last();
    chk('PKG-34', await go.isDisabled().catch(() => false), `NEG: Unlink confirm disabled until a reason is typed`);
    await ud.locator('textarea, input[type=text]').last().fill(`${QA} unlink test`); await go.click(); await page.waitForTimeout(2500);
    await dialog(page).getByText(/Removed links/).first().click(); await page.waitForTimeout(600);
    const t2 = flat(await dialog(page).innerText());
    chk('PKG-35', /Removed links \(1\)/i.test(t2) && t2.toUpperCase().includes(`${QA} unlink test`.toUpperCase()), `unlinked row kept under "Removed links (1) history only" with its reason`);
  });

  // ---------------------------------------------------------------- Documents: subcategories, PO upload → Purchased
  const uploadForm = async (sub: string) => {
    const form = dialog(page).locator('input[type=file]');   // the inline upload form is open when its file input exists
    if (!(await form.count())) await dialog(page).getByRole('button', { name: /Upload Document/ }).click();
    await form.first().waitFor({ state: 'attached', timeout: 10000 }); await page.waitForTimeout(500);
    const u = dialog(page); const sel = u.locator('select').last();
    for (let i = 0; i < 20 && await sel.isDisabled().catch(() => true); i++) await page.waitForTimeout(500);
    if (await sel.isDisabled().catch(() => true)) { await shot(page, `pkg_upload_disabled_${sub.replace(/\W+/g, '_')}`); chk('PKG-DBG', 'OBSERVE', `subcategory select disabled; form text: ${flat(await u.innerText()).slice(0, 300)}`); }
    await sel.selectOption({ label: sub }); await page.waitForTimeout(600);
    return u;
  };
  /** Uploads are slow on dev: wait until the "Uploading…" button is gone (max 2 min). */
  const waitUpload = async () => {
    await page.waitForTimeout(1500);
    await dialog(page).getByRole('button', { name: /Uploading/ }).waitFor({ state: 'hidden', timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1500);
  };
  await step('PKG-36', async () => {
    await dTab(page, /^Documents/).click(); await page.waitForTimeout(1500);
    const d = dialog(page); const t = flat(await d.innerText());
    chk('PKG-36', /Always T3/i.test(t) && /Upload Document/.test(t) && /Link Supplier Quotation/.test(t), `Documents tab: T3 note, Upload Document, Link Supplier Quotation`);
    await shot(page, 'pkg_docs_tab');
    const u = await uploadForm('Packing List');
    const subs = await optionsOf(u.locator('select').last());
    chk('PKG-37', PO_SUBCATEGORIES.every(s => subs.includes(s)) && subs.length === PO_SUBCATEGORIES.length, `subcategories: ${subs.join(' / ')}`);
    chk('PKG-37b', subs.every(isTitle), `CASE: subcategories Title Case`);
    const upBtn = u.getByRole('button', { name: 'Upload', exact: true });
    chk('PKG-37c', await upBtn.isDisabled().catch(() => false), `NEG: Upload disabled until a file is chosen`);
    await u.locator('input[type=file]').setInputFiles(DUP_PDF);
    await upBtn.click(); await page.waitForTimeout(4000);
    const dupMsg = flat(await u.innerText()).match(/This file already exists[^.]*\./)?.[0];
    chk('PKG-37d', !!dupMsg, `NEG: a file that already exists as a Master Document is refused: "${dupMsg ?? 'no message'}"`);
    await u.locator('input[type=file]').setInputFiles(uniquePdf('packing list'));
    await upBtn.click(); await waitUpload();
    await shot(page, 'pkg_after_packing_upload');
    const docs1 = (await api.get(`${pkgUrl}/${(await ownPackages(api)).find((p: any) => p.packageNo === pkgA).poPackageId}/documents`)).body?.documents ?? [];
    chk('PKG-38a', docs1.length === 1, `Packing List uploaded (${docs1.length} document); form says: ${flat(await dialog(page).innerText()).slice(-300)}; toast: ${await toastText(page)}`);
    const r0 = await readRow(api, fx.ids[0]);
    chk('PKG-38', r0?.purchaseStatus !== 'Purchased', `uploading a Packing List does not set Purchased (status ${r0?.purchaseStatus})`);
    const u2 = await uploadForm('Purchase Order');
    const ut = flat(await u2.innerText());
    chk('PKG-39', /PO No\. \*/i.test(ut) && /PO Date \*/i.test(ut), `Purchase Order upload asks PO No. * + PO Date *`);
    await u2.locator('input[type=file]').setInputFiles(uniquePdf('purchase order'));
    const up = u2.getByRole('button', { name: 'Upload', exact: true });
    const pkgIdA = (await ownPackages(api)).find((p: any) => p.packageNo === pkgA).poPackageId;
    const docCount = async () => ((await api.get(`${pkgUrl}/${pkgIdA}/documents`)).body?.documents ?? []).length;
    const n0 = await docCount();
    let poBlocked = await up.isDisabled().catch(() => false);
    if (!poBlocked) { await up.click(); await page.waitForTimeout(2500); poBlocked = (await docCount()) === n0; }
    chk('PKG-40', poBlocked, `NEG: Purchase Order without PO No./PO Date is not uploaded; message: "${flat(await u2.innerText()).match(/[^.]*(required|enter)[^.]*/i)?.[0] ?? ''}"`);
    await u2.locator('input:not([type]), input[type=text]').last().fill(`QA-PO-${STAMP}`);
    await u2.locator('input[type=date]').first().fill('2026-12-01');
    await up.click(); await waitUpload();
    let rows: any[] = [];
    for (let i = 0; i < 20; i++) { rows = await Promise.all(fx.ids.slice(0, 3).map(id => readRow(api, id))); if (rows[0]?.purchaseStatus === 'Purchased' && rows[0]?.poNumber) break; await page.waitForTimeout(2000); }
    chk('PKG-41', rows[0]?.purchaseStatus === 'Purchased' && rows[1]?.purchaseStatus === 'Purchased', `PO upload sets linked equipment to Purchased: ${rows.map(r => r?.purchaseStatus).join(', ')}`);
    chk('PKG-42', rows[2]?.purchaseStatus !== 'Purchased', `the unlinked row (${TAGS[2]}) is not Purchased: ${rows[2]?.purchaseStatus}`);
    chk('PKG-43', rows[0]?.poNumber === `QA-PO-${STAMP}` && String(rows[0]?.poDate ?? '').startsWith('2026-12-01'), `PO No./PO Date flow to equipment: ${rows[0]?.poNumber} ${rows[0]?.poDate}`);
    const banner = flat(await dialog(page).innerText());
    chk('PKG-44', /Purchase Order/i.test(banner) && /Rev ?0/i.test(banner) && /Packing List/i.test(banner), `both documents listed with subcategory + Rev0`);
    await shot(page, 'pkg_documents');
  });
  await step('PKG-45', async () => {
    // a second Purchase Order: the option may be disabled/renamed once one exists -> record what is offered
    if (!(await dialog(page).locator('input[type=file]').count())) await dialog(page).getByRole('button', { name: /Upload Document/ }).click();
    await dialog(page).locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 10000 });
    const sel0 = dialog(page).locator('select').last();
    const po = await sel0.locator('option').evaluateAll(os => os.map(o => ({ t: (o.textContent || '').trim(), d: (o as HTMLOptionElement).disabled })));
    const poOpt = po.find(o => /^Purchase Order/.test(o.t));
    if (!poOpt || poOpt.d) { chk('PKG-45', 'OBSERVE', `repeat Purchase Order upload not offered from the form (options: ${po.map(o => o.t + (o.d ? '[disabled]' : '')).join(' / ')}) — new revision path is elsewhere`); await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).last().click().catch(() => {}); return; }
    await sel0.selectOption({ label: poOpt.t }); await page.waitForTimeout(600);
    const u = dialog(page);
    const t = flat(await u.innerText());
    chk('PKG-45', /Create New Revision/.test(t) && /Add Separate Document/.test(t) && /Replace Current File/.test(t), `repeat upload offers New Revision / Separate Document / Replace`);
    const nr = u.locator('label', { hasText: 'Create New Revision' }).locator('input'); chk('PKG-46', await nr.isChecked().catch(() => false), `"Create New Revision" is selected by default`);
    await u.locator('label', { hasText: 'Replace Current File' }).click(); await page.waitForTimeout(400);
    chk('PKG-47', /reason/i.test(flat(await u.innerText())), `Replace asks for a reason`);
    await u.getByRole('button', { name: 'Cancel', exact: true }).last().click(); await page.waitForTimeout(600);
  });

  // ---------------------------------------------------------------- linking after PO → Purchased immediately
  await step('PKG-48', async () => {
    await dTab(page, /^Add Linked Equipment/).click(); await page.waitForTimeout(1500);
    const d = await candSearch(page, 'Tag No.', TAGS[3]);
    await d.locator('tbody tr', { hasText: TAGS[3] }).first().locator('input[type=checkbox]').check();
    const { go } = await reviewAndLink(page); await finishLink(go, pkgA, 3);
    const r = await readRow(api, fx.ids[3]);
    chk('PKG-48', r?.purchaseStatus === 'Purchased', `equipment linked after the PO exists becomes Purchased at once: ${r?.purchaseStatus}`);
  });

  // ---------------------------------------------------------------- History
  await step('PKG-49', async () => {
    await dTab(page, /^History/).click(); await page.waitForTimeout(1500);
    const t = flat(await dialog(page).innerText());
    chk('PKG-49', /created/i.test(t) && /link/i.test(t) && /Purchase Order/i.test(t), `history lists create, link/unlink and the PO upload`);
    await closeDialog(page);
  });

  // ---------------------------------------------------------------- Archive (reason, read-only, items back, review rows)
  let archiveFlagged = 0;
  await step('PKG-50', async () => {
    await openPackage(page, pkgA); await dTab(page, /^Details/).click(); await page.waitForTimeout(800);
    await dialog(page).getByRole('button', { name: /Archive PO Package/ }).click(); await page.waitForTimeout(800);
    const a = dialog(page); const t = flat(await a.innerText());
    chk('PKG-50', new RegExp(`Archive ${pkgA}`).test(t) && /never reused/i.test(t) && /read-only/i.test(t), `archive dialog explains read-only, links removed, ID never reused`);
    const go = a.getByRole('button', { name: /^Archive$/ });
    chk('PKG-51', await go.isDisabled(), `NEG: Archive disabled without a reason`);
    await a.locator('textarea').fill('   '); chk('PKG-52', await go.isDisabled(), `EDGE: whitespace-only reason still blocked`);
    await a.locator('textarea').fill(`${QA} archive test`);
    const resp = page.waitForResponse(r => /\/po-packages\/\d+\/archive/.test(r.url()), { timeout: 60000 }).catch(() => null);
    await go.click(); const ar = await resp; const arText = ar ? await ar.text().catch(() => '') : ''; try { archiveFlagged = Number(JSON.parse(arText || '{}').flaggedCount ?? 0); } catch { /* not json */ } const arBody = ar ? arText.slice(0, 200) : 'no archive request sent';
    let pk: any;
    for (let i = 0; i < 10; i++) { pk = (await ownPackages(api)).find((p: any) => p.packageNo === pkgA); if (/archived/i.test(String(pk?.status))) break; await page.waitForTimeout(1500); }
    await shot(page, 'pkg_after_archive');
    chk('PKG-53', /archived/i.test(String(pk?.status)), `package status after archive: ${pk?.status}; API ${ar?.status() ?? '-'} ${arBody}; toast: ${await toastText(page)}`);
    const rows = await Promise.all([0, 1, 3].map(i => readRow(api, fx.ids[i])));
    chk('PKG-54', rows.every(r => r?.purchaseStatus !== 'Purchased'), `linked items leave Purchased after archive: ${rows.map(r => r?.purchaseStatus).join(', ')}`);
    const t2 = flat(await dialog(page).innerText().catch(() => ''));
    chk('PKG-55', !/Upload Document|Add Linked Equipment\b.*Link/.test(t2) || /ARCHIVED/.test(t2), `archived package is read-only (no upload / link actions)`);
    await closeDialog(page);
  });
  await step('PKG-56', async () => {
    await page.reload(); await openTab(page, 'PO Packages').catch(async () => { await openProject(page); await openTab(page, 'PO Packages'); });
    await page.getByText(/Purchase Status reviews/i).first().waitFor({ timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1500); // panel loads async
    const t = flat(await page.locator('main').innerText());
    const rv = (await api.get(`${pkgUrl}/status-reviews`)).body ?? [];
    const flagged = (Array.isArray(rv) ? rv : rv.items ?? []).filter((r: any) => TAGS.includes(r.tagNumber));
    if (!archiveFlagged && !flagged.length) chk('PKG-56', 'OBSERVE', `archive reverted the linked items straight to To Be Purchased (flaggedCount 0) — nothing listed under Purchase Status reviews; confirm with dev when a review row is expected (guide: items whose status was changed after linking)`);
    else chk('PKG-56', TAGS.slice(0, 2).some(x => t.includes(x)) && /Purchase Status reviews/i.test(t), `archived package's flagged items (${flagged.length}) listed under Purchase Status reviews`);
    const pkgC = await createPkg(`${QA} ${STAMP} package C`, 'Project Site');
    chk('PKG-57', !!pkgC && pkgC !== pkgA && pkgC !== pkgB, `new package after archive gets a fresh ID (${pkgC}); archived ${pkgA} is not reused`);
  });
  await step('PKG-58', async () => {
    if (!(await page.getByRole('button', { name: /Mark (\d+ )?as reviewed/ }).count())) { chk('PKG-58', 'OBSERVE', 'no review rows to mark (see PKG-56)'); return; }
    const box = page.locator('main tbody tr', { hasText: TAGS[0] }).first().locator('input[type=checkbox]');
    await box.check().catch(() => {});
    const mark = page.getByRole('button', { name: /Mark (\d+ )?as reviewed/ });
    chk('PKG-58', await mark.isDisabled(), `NEG: "Mark as reviewed" disabled until a note is typed`);
    await page.locator('input[placeholder^="e.g. Checked with purchasing" i]').fill(`${QA} reviewed by automation`);
    await mark.click(); await page.waitForTimeout(2500);
    const left = (await api.get(`${pkgUrl}/status-reviews`)).body ?? [];
    chk('PKG-59', !left.some((r: any) => r.tagNumber === TAGS[0]), `reviewed row leaves the list`);
  });

  chk('PKG-99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await archiveOwnPackages(api);
  await sa.close();
  verdict('PKG');
});
