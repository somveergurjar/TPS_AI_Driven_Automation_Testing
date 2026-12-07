import { test, expect, Page } from '@playwright/test';
import * as path from 'path';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { rec as logRec, shot, saveJson } from '../support/scratch';
import { ControlledDrawingsHelpers } from './setup';
import { DocumentModuleHelpers, uniqueFixtureCopy, setFileAndAwaitDuplicateCheck } from '../document_module/setup';

// Point 121 (client LA Staging comments, JLL183 / JLL184): a document linked to a Master Equipment AFTER the fact.
//   121-A  OPEN System revision (Draft): the document must show up (System > Documents, Project Overall > Documents, API).
//   121-B  FROZEN System revision (primary P&ID released for client review): links must stay unchanged, so it must NOT appear.
//   121-D  System > Documents quick filters must match Project Overall > Documents (All / Project / System / Equipment / Spare Parts).
// Project 2609-01 only. Frozen fixture: 2609-01-P03-R01 (revision id 135, /api/revisions/135/lock isFrozen=true) holding master
// equipment E11767 (SIN QA-PT108-EQ-001). The open system is created by this script (own area + equipment) and left in place.
// The only document created is named "QA121 LINK <ts>" and is deleted by that exact name at the end.
//
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point121-system-document-links.spec.ts --project=chromium --workers=1 --reporter=line
// Logs the RESULT line AND asserts it (soft: every verdict is checked, one failure does not hide the rest).
// PASS and OBSERVE (setup/info lines) pass; FAIL and INCONCLUSIVE fail the test.
const rec = (id: string, verdict: string, note: string) => {
  logRec(id, verdict, note);
  expect.soft(['FAIL', 'INCONCLUSIVE'], `${id} | ${verdict} | ${note}`).not.toContain(verdict);
};

const TS = Date.now();
const DOC = `QA121 LINK ${String(TS).slice(-6)}`;
const SYS = `QA P121 OPEN ${String(TS).slice(-6)}`;
const FROZEN_REV = 135, FROZEN_SYSTEM = '2609-01-P03', FROZEN_LABEL = '2609-01-P03-R01';
const MASTER_TPS_ID = 'E11767';
const PID = ENV.testProject.id;

// Quick-filter chips live in the page content, below the header tabs. Reading <main> only keeps the sidebar "Equipment" link and the
// tab bar (Equipment / Spare Parts tabs) out of the result: a chip is a button that sits NEXT TO the other chips (>=2 of the 5 labels in one row).
async function quickFilterChips(page: Page): Promise<string[]> {
  return page.locator('main').evaluate(main => {
    const want = ['all', 'project', 'system', 'equipment', 'spare parts'];
    const btns = [...main.querySelectorAll('button')].filter(b => want.includes((b.textContent || '').trim().toLowerCase()));
    // group by parent; the chip row is the parent holding the most of them, a lone tab button is ignored
    const byParent = new Map<Element, string[]>();
    for (const b of btns) { const p = b.parentElement!; byParent.set(p, [...(byParent.get(p) ?? []), (b.textContent || '').trim()]); }
    for (const p of [...byParent.keys()]) if (/Drawings/.test(p.textContent || '')) byParent.delete(p); // that row is the tab bar, not chips
    const best = [...byParent.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    return best.length >= 2 ? best : [];
  });
}

async function openSystemDocs(page: Page, h: ControlledDrawingsHelpers, system: string, revLabel: string) {
  await page.goto(`${ENV.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) { await h.login(); await page.waitForTimeout(2000); }
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await page.waitForTimeout(2000);
  await page.locator(`text=${system}`).first().click(); await page.waitForTimeout(1000);
  await page.locator(`text=${revLabel}`).first().click(); await page.waitForTimeout(2000);
  await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Documents")').first().click();
  await page.waitForTimeout(3500);
  const text = (await page.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const chips = await quickFilterChips(page);
  return { text, chips };
}

test('point 121 - document linked to master equipment: open vs frozen System revision', { tag: ['@regression', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(1200000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  const h = new ControlledDrawingsHelpers(page);
  const dm = new DocumentModuleHelpers(page);
  let created = false;
  try {
    // ---------- setup: own OPEN system containing the same master equipment as the frozen fixture ----------
    const lock = (await api.get(`/api/revisions/${FROZEN_REV}/lock`)).body;
    rec('precondition frozen fixture', lock?.isFrozen ? 'OBSERVE' : 'FAIL', JSON.stringify(lock));
    const src = ((await api.get(`/api/revisions/${FROZEN_REV}/equipment?pageSize=100`)).body?.items ?? []).find((e: any) => e.tpsId === MASTER_TPS_ID);
    if (!src) throw new Error(`fixture equipment ${MASTER_TPS_ID} not found in revision ${FROZEN_REV}`);
    // reuse a system this script created earlier (title starts "QA P121 OPEN") that is still open; otherwise create one
    let pj = (await api.get(`/api/projects/${PID}`)).body;
    let pid = [...pj.pids].reverse().find((p: any) => String(p.title).startsWith('QA P121 OPEN'));
    if (!pid) {
      const mk = await api.write('POST', `/api/projects/${PID}/pids`, { title: SYS }, 'p121: create own open system');
      rec('setup system', mk.ok ? 'OBSERVE' : 'FAIL', `${mk.status} ${mk.text.slice(0, 160)}`);
      pj = (await api.get(`/api/projects/${PID}`)).body;
      pid = pj.pids.find((p: any) => p.title === SYS);
    } else rec('setup system', 'OBSERVE', `reusing ${pid.number} "${pid.title}"`);
    const rev = pid.revisions[pid.revisions.length - 1];
    const R = rev.revisionId; const system = pid.number; const revLabel = rev.revisionNumber ?? `${system}-R00`;
    const eqIn = async () => ((await api.get(`/api/revisions/${R}/equipment?pageSize=100`)).body?.items ?? []).filter((e: any) => e.tpsId === MASTER_TPS_ID);
    if (!(await eqIn()).length) {
      let areaId = ((await api.get(`/api/revisions/${R}/areas`)).body ?? []).find?.((a: any) => a.code === 'P121')?.revisionAreaId;
      if (!areaId) areaId = (await api.write('POST', `/api/revisions/${R}/areas`, { code: 'P121', name: 'QA P121 AREA' }, 'p121: area')).body?.revisionAreaId;
      const item = {
        supplierIdentificationNo: src.supplierIdentificationNo, supplierName: src.supplierName, revisionAreaId: areaId, areaCode: 'P121',
        tagPrefix: 'ABV', tagDescription: 'ABBREVIATION', tagSequenceNo: '01', tagNumber: 'P121-ABV01',
        goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: src.itemFamilyCode,
      };
      try {
        const eq = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items: [item] }, 'p121: equipment into own open system');
        rec('setup equipment', eq.ok ? 'OBSERVE' : 'FAIL', `${eq.status} ${eq.text.slice(0, 200)}`);
      } catch (e: any) { rec('setup equipment', 'OBSERVE', `client timeout, polling server: ${String(e.message).split('\n')[0]}`); }
      for (let i = 0; i < 10 && !(await eqIn()).length; i++) await page.waitForTimeout(3000);
    }
    rec('setup equipment present', (await eqIn()).length ? 'OBSERVE' : 'FAIL', `${MASTER_TPS_ID} in ${system}: ${(await eqIn()).length}`);
    const openLock = (await api.get(`/api/revisions/${R}/lock`)).body;
    rec('own system lock', openLock?.isFrozen === false ? 'OBSERVE' : 'FAIL', `${system} rev ${R} ${JSON.stringify(openLock)}`);

    // ---------- baseline ----------
    const linkedBefore = async (rv: number) => JSON.stringify((await api.get(`/api/pid-revision-documents/linked/${rv}`)).body ?? []);
    rec('baseline linked open/frozen', 'OBSERVE', `open=${(await linkedBefore(R)).length} frozen=${(await linkedBefore(FROZEN_REV)).length}`);

    // ---------- create the document in the Document module, linked to E11767 (scope Equipment) ----------
    await h.login();
    for (let a = 0; a < 3; a++) { // dev session can drop on a reload: go to the list, re-login if the login page shows
      await page.goto(ENV.urls.document, { waitUntil: 'domcontentloaded' });
      if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) await h.login();
      if (await page.locator('table').first().waitFor({ state: 'visible', timeout: 45000 }).then(() => true).catch(() => false)) break;
    }
    await dm.waitForDocumentGrid(); await dm.navigateToNewDocument();
    await page.getByPlaceholder('ENTER DOCUMENT NAME').fill(DOC);
    const sel = (l: string) => page.locator(`label:has-text("${l}")`).first().locator('xpath=following-sibling::select[1]');
    await sel('Category').selectOption({ index: 1 }); await page.waitForTimeout(300);
    await sel('Document Type').selectOption({ index: 1 }); await page.waitForTimeout(300);
    await sel('Scope').selectOption({ label: 'Equipment' }); await page.waitForTimeout(300);
    await sel('Provided By').selectOption({ label: 'TPS' }); await page.waitForTimeout(300);
    await setFileAndAwaitDuplicateCheck(page, page.locator('input[type="file"]').first(), uniqueFixtureCopy(path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf')));
    await page.locator('button:has-text("Equipment Linking")').first().click(); await page.waitForTimeout(1200);
    const search = page.locator('input[placeholder*="search" i], input[placeholder*="filter" i]').first();
    if (await search.count()) { await search.fill(MASTER_TPS_ID); await page.waitForTimeout(1500); }
    await page.getByText('Loading...').first().waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
    const card = page.locator('[class*="cursor-pointer"]:has(p)').filter({ hasText: MASTER_TPS_ID }).first();
    await card.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
    await shot(page, 'p121_link_tab');
    rec('equipment card for ' + MASTER_TPS_ID, (await card.count()) ? 'OBSERVE' : 'FAIL', `count=${await card.count()}`);
    if (!(await card.count())) throw new Error('SCRIPT PROBLEM: equipment card not found, document not linked, aborting before save');
    await card.click(); await page.waitForTimeout(800);
    const linkedCount = (await page.locator('text=LINKED EQUIPMENT').first().locator('xpath=following::*[1]').innerText().catch(() => '?')).trim();
    rec('linked equipment counter before save', linkedCount === '1' ? 'OBSERVE' : 'FAIL', linkedCount);
    await page.locator('button:has-text("Overview")').first().click(); await page.waitForTimeout(400);
    await page.locator('button:has-text("Save Document")').first().click();
    await page.locator('.Toastify__toast--success, [role="status"]:has-text("success")').first().waitFor({ timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3500);
    await shot(page, 'p121_after_save');
    rec('after Save page', 'OBSERVE', `url=${page.url()} | ${(await page.locator('body').innerText()).replace(/\s+/g, ' ').match(/(please[^.]{0,120}|required[^.]{0,80}|success[^.]{0,80}|error[^.]{0,80}|duplicate[^.]{0,80})/i)?.[0] ?? 'no message found'}`);
    created = true;
    // prove the document exists and carries the equipment link (Document module list, Linked Equipment column)
    await page.goto(ENV.urls.document, { waitUntil: 'domcontentloaded' }); await dm.waitForDocumentGrid();
    await dm.applyFilter('th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]', DOC); await page.waitForTimeout(2500);
    const row = page.locator('table tbody tr').filter({ hasText: DOC.toUpperCase() }).first();
    const rowTxt = (await row.innerText().catch(() => 'NOT FOUND')).replace(/\s+/g, ' ');
    const linkedCol = (await row.locator('td').nth(11).textContent().catch(() => '?'))?.trim();
    rec('document saved', (await row.count()) && rowTxt.includes(MASTER_TPS_ID) ? 'OBSERVE' : 'FAIL', `${DOC} | links ${MASTER_TPS_ID}=${rowTxt.includes(MASTER_TPS_ID)} | row: ${rowTxt.slice(0, 160)}`);
    const reqEq = ((await api.get(`/api/revisions/${R}/equipment?pageSize=100`)).body?.items ?? []).find((e: any) => e.tpsId === MASTER_TPS_ID);
    if (reqEq) { const ls = await api.get(`/api/revisions/${R}/equipment/linked-summary`, { ids: reqEq.revisionEquipmentID }); rec('open system equipment linked-summary', 'OBSERVE', `${ls.status} ${ls.text.slice(0, 300)}`); }

    // ---------- API verdicts ----------
    const has = (s: string) => s.toUpperCase().includes(DOC.toUpperCase());
    let openApi = false, frozenApi = false, openProj = false, frozenProj = false;
    for (let i = 0; i < 5 && !openApi; i++) { openApi = has(await linkedBefore(R)); if (!openApi) await page.waitForTimeout(3000); }
    frozenApi = has(await linkedBefore(FROZEN_REV));
    const proj = async (pidId: number) => JSON.stringify((await api.get(`/api/project-documents/${PID}`, { pidId })).body ?? []);
    const pidIdOf = (n: string) => { const m = pj.pids.find((p: any) => p.number === n); return m?.pidId ?? m?.id ?? m?.pidID; };
    rec('pid ids', 'OBSERVE', `${system}=${pidIdOf(system)} ${FROZEN_SYSTEM}=${pidIdOf(FROZEN_SYSTEM)}`);
    openProj = has(await proj(pidIdOf(system))); frozenProj = has(await proj(pidIdOf(FROZEN_SYSTEM)));
    rec('121-A API open system linked/{rev}', openApi ? 'PASS' : 'FAIL', `has document=${openApi}`);
    rec('API /project-documents (project-scope docs only, not the equipment-link source)', 'OBSERVE', `open system has document=${openProj}`);
    rec('121-B API frozen system linked/{rev}', frozenApi ? 'FAIL' : 'PASS', `has document=${frozenApi} (must be false)`);
    rec('API /project-documents frozen system', 'OBSERVE', `has document=${frozenProj}`);

    // ---------- UI verdicts ----------
    const ui = { open: await openSystemDocs(page, h, system, revLabel) };
    await shot(page, 'p121_open_system_docs');
    rec('open System > Documents text', 'OBSERVE', ui.open.text.slice(0, 420));
    const frozenUi = await openSystemDocs(page, h, FROZEN_SYSTEM, FROZEN_LABEL);
    await shot(page, 'p121_frozen_system_docs');
    rec('121-A UI open System > Documents', has(ui.open.text) ? 'PASS' : 'FAIL', `has document=${has(ui.open.text)}`);
    rec('121-B UI frozen System > Documents', has(frozenUi.text) ? 'FAIL' : 'PASS', `has document=${has(frozenUi.text)} (must be false)`);
    rec('121-D UI System > Documents quick filters', ['All', 'Project', 'System', 'Equipment', 'Spare Parts'].every(c => ui.open.chips.some(x => x.toLowerCase() === c.toLowerCase())) ? 'PASS' : 'FAIL', `chips=${JSON.stringify(ui.open.chips)} (Project Overall shows All/Project/System/Equipment/Spare Parts)`);
    // Project Overall > Documents (client's second screenshot): the open-system link must show here too
    await page.goto(`${ENV.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
    if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) { await h.login(); await page.waitForTimeout(2000); }
    await h.openProjectBySearchTerm(ENV.testProject.number); await page.waitForTimeout(2500);
    await page.getByText('PROJECT OVERALL').first().click(); await page.waitForTimeout(3000);
    await page.getByText('Documents', { exact: true }).first().click(); await page.waitForTimeout(4000);
    await page.getByText('Loading...').first().waitFor({ state: 'detached', timeout: 90000 }).catch(() => {});
    const pf = page.locator('th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]').first();
    await pf.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
    await shot(page, 'p121_project_overall_unfiltered');
    const projChips = await quickFilterChips(page); // read before any filter is typed
    if (await pf.count()) { await pf.fill(DOC); await page.waitForTimeout(3500); }
    const projUi = (await page.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await shot(page, 'p121_project_overall_docs');
    const apiAllR = await api.get(`/api/project-documents/${PID}`); const apiAll = apiAllR.body;
    rec('project-documents API shape', 'OBSERVE', `${apiAllR.status} items=${Array.isArray(apiAll) ? apiAll.length : typeof apiAll} head=${apiAllR.text.slice(0, 200)}`);
    rec('121-A UI Project Overall > Documents', has(projUi) ? 'PASS' : 'FAIL', `has document=${has(projUi)}`);
    rec('121-D UI Project Overall > Documents quick filters (reference)', projChips.length >= 5 ? 'PASS' : 'FAIL', `chips=${JSON.stringify(projChips)} (client screenshot showed All/Project/System/Equipment/Spare Parts here)`);
    rec('API /project-documents (whole project)', 'OBSERVE', `has document=${has(JSON.stringify(apiAll ?? []))} (project-scope docs only)`);
    saveJson('p121_state', { DOC, system, revLabel, R, openApi, frozenApi, openProj, frozenProj });
  } finally {
    if (created || process.env.P121_CLEAN === '1') {
      // delete by exact name every document this script ever created (names match "QA121 LINK nnnnnn"), this run's first
      const FILTER = 'th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]';
      const toList = async () => {
        await page.goto(ENV.urls.document, { waitUntil: 'domcontentloaded' }).catch(() => {});
        if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) await h.login();
        await page.goto(ENV.urls.document, { waitUntil: 'domcontentloaded' }).catch(() => {});
        await dm.waitForDocumentGrid().catch(() => {});
      };
      await toList();
      await dm.applyFilter(FILTER, 'QA121 LINK').catch(() => {}); await page.waitForTimeout(2500);
      const activeRows = page.locator('table tbody tr').filter({ hasText: 'QA121 LINK' }).filter({ has: page.locator('button[title="Archive"]') });
      const names = [...new Set(((await activeRows.allInnerTexts()).join(' ').match(/QA121 LINK \d{6}/g)) ?? [])]; // active (not yet archived) only
      for (const n of names) {
        if (!/^QA121 LINK \d{6}$/.test(n)) continue; // never touch anything but this script's own documents
        await toList(); await dm.applyFilter(FILTER, n).catch(() => {}); await page.waitForTimeout(2500);
        const rows = page.locator('table tbody tr').filter({ hasText: n });
        if ((await rows.count()) !== 1) { rec('cleanup ' + n, 'FAIL', `${await rows.count()} rows match, skipped`); continue; }
        // the Document list has no Delete action any more, only Archive (title="Archive"); archived rows stay listed with an Unarchive button
        if (!(await rows.first().locator('button[title="Archive"]').count())) continue; // already archived
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        await rows.first().locator('button[title="Archive"]').first().click({ force: true }); await page.waitForTimeout(1500);
        const dlg = page.locator('[role="dialog"], .fixed.inset-0').last();
        console.log('P121 archive dialog:', (await dlg.innerText().catch(() => '?')).replace(/\s+/g, ' ').slice(0, 240));
        await dlg.locator('textarea, input[type="text"]').first().fill('QA point 121 test data cleanup (document created by automation)'); await page.waitForTimeout(500);
        await dlg.locator('button').filter({ hasText: /^(Archive|Confirm|Yes|Delete)/i }).last().click(); await page.waitForTimeout(3500);
      }
      await toList(); await dm.applyFilter(FILTER, 'QA121 LINK').catch(() => {}); await page.waitForTimeout(2500);
      const live = await page.locator('table tbody tr').filter({ hasText: 'QA121 LINK' }).filter({ has: page.locator('button[title="Archive"]') }).allInnerTexts();
      rec('cleanup', live.length === 0 ? 'OBSERVE' : 'FAIL', live.length === 0 ? `archived by exact name (no Delete action exists): ${names.join(', ') || 'none'}; none still active (open system left in place for re-runs)` : `${live.length} still active, archive by hand`);
    }
    await sa.close();
  }
});
