import { test, expect, Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { rec as logRec, shot, saveJson } from '../support/scratch';
import { ControlledDrawingsHelpers, FIXTURES, TEST_CONFIG } from './setup';
import { DocumentModuleHelpers, uniqueFixtureCopy, setFileAndAwaitDuplicateCheck } from '../document_module/setup';

// Point 48b (client LA Staging comments, added 5 Nov 2026): a CLOSED (frozen) Execution System must keep the exact Master Document
// link AND revision captured at the freeze; an OPEN System follows the latest.
//   48b-2  a NEW REVISION of a doc that was already linked at the freeze must not change what the frozen System shows
//   48b-4  the open System follows the latest revision
// Project 2609-01 only. Own data: system "QA48B FREEZE nnnnnn" (frozen by taking its primary P&ID through TPS release + Super Admin
// override), document "QA48B DOC nnnnnn" (archived by exact name when P48B_CLEAN=1; the frozen system cannot be removed).
// Phases (P48B_PHASE=setup|freeze|revise|ui, default all) keep state in $SHD/p48b_state.json so a long run can be resumed.
//
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point48b-frozen-system-document-snapshot.spec.ts --project=chromium --workers=1 --reporter=line
// Logs the RESULT line AND asserts it (soft: every verdict is checked, one failure does not hide the rest).
// PASS and OBSERVE (setup/info lines) pass; FAIL and INCONCLUSIVE fail the test.
const rec = (id: string, verdict: string, note: string) => {
  logRec(id, verdict, note);
  expect.soft(['FAIL', 'INCONCLUSIVE'], `${id} | ${verdict} | ${note}`).not.toContain(verdict);
};

const SHD = process.env.SHD || '.';
const STATE = path.join(SHD, 'p48b_state.json');
const PHASE = process.env.P48B_PHASE || 'all';
const on = (p: string) => PHASE === 'all' || PHASE === p;
const T6 = String(Date.now()).slice(-6);
const PID = ENV.testProject.id;
const MASTER_TPS_ID = 'E11767';
const OPEN_REV = 171; // 2609-01-P27-R00, own open system created by the point 121 script, holds E11767
const DWG = path.resolve(__dirname, '../../test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');
const DOCFILTER = 'th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]';

async function loginAs(h: ControlledDrawingsHelpers, page: Page, email: string, pw: string) {
  try { await h.login(email, pw); } catch {
    await page.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.context().clearCookies();
    await h.login(email, pw);
  }
}
const body = async (page: Page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const btns = async (page: Page) => JSON.stringify((await page.locator('main button:visible').allInnerTexts()).map(x => x.trim()).filter(Boolean));

test('point 48b - frozen System keeps Master Document link + revision', { tag: ['@regression', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(2400000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  const h = new ControlledDrawingsHelpers(page); const dm = new DocumentModuleHelpers(page);
  const st: any = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
  const save = () => saveJson('p48b_state', st);
  const linked = async (rv: number) => ((await api.get(`/api/pid-revision-documents/linked/${rv}`)).body ?? []) as any[];
  const mine = (arr: any[]) => arr.filter(d => String(d.documentName).toUpperCase() === String(st.DOC).toUpperCase());
  try {
    // ====================================== SETUP: own system + equipment + document ======================================
    if (on('setup') && !st.R) {
      st.SYS = `QA48B FREEZE ${T6}`; st.DOC = `QA48B DOC ${T6}`;
      const mk = await api.write('POST', `/api/projects/${PID}/pids`, { title: st.SYS }, 'p48b: create own system to freeze');
      rec('setup system', mk.ok ? 'OBSERVE' : 'FAIL', `${mk.status} ${mk.text.slice(0, 160)}`);
      st.R = mk.body?.revisionId; st.system = mk.body?.pidNumber; st.label = mk.body?.revisionNumber; save();
      const src = ((await api.get(`/api/revisions/135/equipment?pageSize=100`)).body?.items ?? []).find((e: any) => e.tpsId === MASTER_TPS_ID);
      const areaId = (await api.write('POST', `/api/revisions/${st.R}/areas`, { code: 'P48', name: 'QA P48B AREA' }, 'p48b: area')).body?.revisionAreaId;
      const item = { supplierIdentificationNo: src.supplierIdentificationNo, supplierName: src.supplierName, revisionAreaId: areaId, areaCode: 'P48',
        tagPrefix: 'ABV', tagDescription: 'ABBREVIATION', tagSequenceNo: '01', tagNumber: 'P48B-ABV01', goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: src.itemFamilyCode };
      try { const eq = await api.write('POST', `/api/revisions/${st.R}/equipment/bulk`, { items: [item] }, 'p48b: equipment into own system'); rec('setup equipment', eq.ok ? 'OBSERVE' : 'FAIL', `${eq.status} ${eq.text.slice(0, 160)}`); }
      catch (e: any) { rec('setup equipment', 'OBSERVE', `client timeout, polling: ${String(e.message).split('\n')[0]}`); }
      const eqIn = async () => ((await api.get(`/api/revisions/${st.R}/equipment?pageSize=100`)).body?.items ?? []).filter((e: any) => e.tpsId === MASTER_TPS_ID);
      for (let i = 0; i < 10 && !(await eqIn()).length; i++) await page.waitForTimeout(3000);
      rec('setup equipment present', (await eqIn()).length ? 'OBSERVE' : 'FAIL', `${MASTER_TPS_ID} in ${st.system}`);
      // document linked to E11767 (Rev0)
      await h.login(); await dm.navigateToDocumentModule(); await dm.waitForDocumentGrid(); await dm.navigateToNewDocument();
      await page.getByPlaceholder('ENTER DOCUMENT NAME').fill(st.DOC);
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
      if (!(await card.count())) throw new Error('SCRIPT PROBLEM: equipment card not found, document not linked');
      await card.click(); await page.waitForTimeout(800);
      await page.locator('button:has-text("Overview")').first().click(); await page.waitForTimeout(400);
      await page.locator('button:has-text("Save Document")').first().click();
      await page.locator('.Toastify__toast--success, [role="status"]:has-text("success")').first().waitFor({ timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(3500);
      let l: any[] = []; for (let i = 0; i < 6 && !(l = mine(await linked(st.R))).length; i++) await page.waitForTimeout(3000);
      rec('setup doc linked into own (still open) system', l.length ? 'PASS' : 'FAIL', JSON.stringify(l[0] ?? {}).slice(0, 300));
      st.docId = l[0]?.documentId; st.docMasterId = l[0]?.documentMasterId; save();
    }

    // ====================================== FREEZE: primary P&ID -> TPS release -> SA override ======================================
    if (on('freeze') && st.R) {
      const lock0 = (await api.get(`/api/revisions/${st.R}/lock`)).body;
      if (!lock0?.isFrozen) {
        await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password); await page.waitForTimeout(2500);
        await h.openProjectBySearchTerm(ENV.testProject.number); await page.waitForTimeout(2000);
        await page.locator(`text=${st.system}`).first().click(); await page.waitForTimeout(1000);
        await page.getByText(new RegExp(`^${st.system}-R[0-9]+$`)).first().click(); await page.waitForTimeout(3500);
        await page.getByRole('button', { name: 'Open P&ID Drawing' }).first().click(); await page.waitForTimeout(3500);
        await page.locator('text=Overview').first().click().catch(() => {}); await page.waitForTimeout(1500);
        await (await h.issuePdfInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf)); await page.waitForTimeout(800); await h.confirmPendingFileUpload(); await page.waitForTimeout(2500);
        await page.locator('input[type="file"][accept*=".dwg"]').first().setInputFiles(uniqueFixtureCopy(DWG)); await page.waitForTimeout(800); await h.confirmPendingFileUpload(); await page.waitForTimeout(3000);
        rec('primary P&ID package uploaded', 'OBSERVE', (await body(page)).slice(0, 260));
        // TPS: release for client review
        await loginAs(h, page, TEST_CONFIG.tpsEngineer.email, TEST_CONFIG.tpsEngineer.password);
        await h.openProjectBySearchTerm(ENV.testProject.number); await h.openApprovalRegisterTab();
        await page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(st.SYS); await page.waitForTimeout(1500);
        const row = page.locator(`tr:has-text("${st.SYS}")`).first(); await row.waitFor({ state: 'visible', timeout: 20000 });
        await row.locator('a:has-text("REVIEW"), button:has-text("REVIEW"), [role="button"]:has-text("REVIEW")').last().click(); await page.waitForTimeout(2000);
        rec('TPS review buttons', 'OBSERVE', await btns(page));
        const rel = page.locator('button:has-text("TPS Release for Client Review"), button:has-text("Complete TPS Review")').first();
        await rel.waitFor({ state: 'visible', timeout: 15000 }); await rel.click(); await page.waitForTimeout(3000);
        await shot(page, 'p48b_after_tps_release');
        rec('lock after TPS release (hold window)', 'OBSERVE', JSON.stringify((await api.get(`/api/revisions/${st.R}/lock`)).body));
        // Super Admin: override the hold window
        await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
        await h.openProjectBySearchTerm(ENV.testProject.number); await h.openApprovalRegisterTab();
        await page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(st.SYS); await page.waitForTimeout(1500);
        const row2 = page.locator(`tr:has-text("${st.SYS}")`).first(); await row2.waitFor({ state: 'visible', timeout: 20000 });
        await row2.locator('a:has-text("REVIEW"), button:has-text("REVIEW"), [role="button"]:has-text("REVIEW")').last().click(); await page.waitForTimeout(2000);
        const ov = page.locator('button:has-text("Override - Release Now"), button:has-text("Override – Release Now")').first();
        if (await ov.count()) {
          await ov.click(); await page.waitForTimeout(800);
          const rf = page.locator('textarea, input[type="text"]').last(); if (await rf.isVisible().catch(() => false)) await rf.fill('Point 48b automated verification (own system)');
          await page.locator('button:has-text("Confirm Override")').first().click(); await page.waitForTimeout(3500);
        } else rec('override button', 'OBSERVE', 'absent: ' + await btns(page));
        await shot(page, 'p48b_after_override');
      }
      const lock = (await api.get(`/api/revisions/${st.R}/lock`)).body;
      rec('FROZEN precondition', lock?.isFrozen ? 'PASS' : 'FAIL', JSON.stringify(lock));
      st.frozen = !!lock?.isFrozen;
      if (st.frozen) { st.snapFrozen = JSON.stringify(await linked(st.R)); st.snapUploaded = JSON.stringify((await api.get(`/api/pid-revision-documents/uploaded/${st.R}`)).body ?? []); }
      rec('snapshot at freeze (own doc)', 'OBSERVE', JSON.stringify(mine(await linked(st.R))).slice(0, 400));
      save();
    }

    // ====================================== REVISE: new doc revision after the freeze ======================================
    if (on('revise') && st.R && st.frozen) {
      const before = mine(await linked(st.R)); const openBefore = mine(await linked(OPEN_REV));
      rec('before revise: frozen rev', 'OBSERVE', JSON.stringify(before.map(d => ({ rev: d.rev, latestRevision: d.latestRevision }))));
      await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
      await dm.navigateToDocumentModule(); await dm.waitForDocumentGrid();
      await dm.applyFilter(DOCFILTER, st.DOC); await page.waitForTimeout(2500);
      const row = page.locator('table tbody tr').filter({ hasText: st.DOC.toUpperCase() }).first();
      await row.locator('td').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(3000);
      if (!/Create New Revision/i.test(await body(page))) { await row.click({ force: true }).catch(() => {}); await page.waitForTimeout(3000); }
      rec('edit page', 'OBSERVE', (await body(page)).slice(0, 500));
      await shot(page, 'p48b_doc_edit');
      await page.locator('button:has-text("Create New Revision"), a:has-text("Create New Revision")').first().click(); await page.waitForTimeout(2500);
      rec('after Create New Revision click', 'OBSERVE', (await body(page)).slice(0, 700));
      await shot(page, 'p48b_new_revision');
      await page.locator('input[type="file"]').first().setInputFiles(uniqueFixtureCopy(path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'))); await page.waitForTimeout(2500);
      await page.locator('button:has-text("Save Document"), button:has-text("Create Revision"), button:has-text("Confirm")').first().click(); await page.waitForTimeout(4500);
      rec('after save', 'OBSERVE', (await body(page)).slice(0, 400));
      // verdicts
      let openAfter: any[] = [];
      for (let i = 0; i < 6; i++) { openAfter = mine(await linked(OPEN_REV)); if (openAfter[0]?.latestRevision && openAfter[0].latestRevision !== openBefore[0]?.latestRevision) break; await page.waitForTimeout(3000); }
      const frozenAfter = mine(await linked(st.R));
      rec('48b-4 open System follows latest revision', openAfter[0]?.rev === openAfter[0]?.latestRevision && openAfter[0]?.latestRevision === 'Rev1' ? 'PASS' : 'FAIL', JSON.stringify(openAfter.map(d => ({ rev: d.rev, latestRevision: d.latestRevision }))) + ' (open rev 171 may not hold this doc, it is linked by equipment E11767)');
      rec('48b-2 API frozen System keeps Rev0 (linked/{rev})', frozenAfter[0]?.rev === 'Rev0' ? 'PASS' : 'FAIL', JSON.stringify(frozenAfter.map(d => ({ rev: d.rev, latestRevision: d.latestRevision, blobPath: d.blobPath }))) + ` | link still present=${frozenAfter.length === 1}`);
      const sameLinked = JSON.stringify(await linked(st.R)) === st.snapFrozen;
      const sameUp = JSON.stringify((await api.get(`/api/pid-revision-documents/uploaded/${st.R}`)).body ?? []) === st.snapUploaded;
      rec('48b-2 whole frozen snapshot unchanged (linked + uploaded)', sameLinked && sameUp ? 'PASS' : 'FAIL', `linked unchanged=${sameLinked} uploaded unchanged=${sameUp}`);
      st.revised = true; save();
    }

    // ====================================== SUPPORT: supporting file added to the doc after the freeze ======================================
    if (on('support') && st.R && st.frozen) {
      await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
      for (let a = 0; a < 3; a++) { // dev session sometimes drops on the navigation, log in again and retry
        await dm.navigateToDocumentModule().catch(() => {}); await page.waitForTimeout(2500);
        if (await page.locator('text=Continue to Verification').first().isVisible().catch(() => false)) { await h.login(); await page.waitForTimeout(2000); continue; }
        if (await page.locator('table').first().isVisible().catch(() => false)) break;
      }
      await dm.waitForDocumentGrid();
      await dm.applyFilter(DOCFILTER, st.DOC); await page.waitForTimeout(2500);
      const row = page.locator('table tbody tr').filter({ hasText: st.DOC.toUpperCase() }).first();
      await row.locator('td').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(3000);
      rec('support: edit page buttons', 'OBSERVE', await btns(page));
      const n0 = await page.locator('input[type="file"]').count();
      await page.locator('input[type="file"]').last().setInputFiles(uniqueFixtureCopy(path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'))); await page.waitForTimeout(2500);
      rec('support: file inputs / page after pick', 'OBSERVE', `inputs=${n0} | ${(await body(page)).slice(0, 500)}`);
      await page.locator('button:has-text("Save Document")').first().click(); await page.waitForTimeout(4500);
      rec('support: after save', 'OBSERVE', (await body(page)).slice(0, 250));
      const sameLinked = JSON.stringify(await linked(st.R)) === st.snapFrozen;
      const sameUp = JSON.stringify((await api.get(`/api/pid-revision-documents/uploaded/${st.R}`)).body ?? []) === st.snapUploaded;
      rec('48b-3 frozen snapshot unchanged after supporting file added (linked + uploaded)', sameLinked && sameUp ? 'PASS' : 'FAIL', `linked unchanged=${sameLinked} uploaded unchanged=${sameUp}`);
    }

    // ====================================== UI: what each System's Documents tab shows for the doc ======================================
    if (on('ui') && st.R) {
      await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password); await page.waitForTimeout(2000);
      const uiRow = async (system: string, label: string, tag: string) => {
        // a reload logs the dev user out (app-wide), so go through the Dashboard link and log in again only if the login page shows
        if (page.url().includes('/login')) { await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password); await page.waitForTimeout(2500); }
        await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {}); await page.waitForTimeout(2000);
        await h.openProjectBySearchTerm(ENV.testProject.number); await page.waitForTimeout(2500);
        await page.locator(`text=${system}`).first().click(); await page.waitForTimeout(1000);
        await page.locator(`text=${label}`).first().click(); await page.waitForTimeout(2500);
        await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Documents")').first().click(); await page.waitForTimeout(3500);
        await shot(page, tag);
        const rows = await page.locator('table tbody tr').filter({ hasText: st.DOC.toUpperCase() }).allInnerTexts();
        return rows.map(r => r.replace(/\s+/g, ' ').trim());
      };
      const fr = await uiRow(st.system, st.label, 'p48b_ui_frozen');
      rec('UI frozen System row for doc', 'OBSERVE', JSON.stringify(fr));
      const op = await uiRow('2609-01-P27', '2609-01-P27-R00', 'p48b_ui_open');
      rec('UI open System row for doc', 'OBSERVE', JSON.stringify(op));
      const revOf = (r?: string) => (r?.match(/\bREV\s?([0-9]+)\b/i) ?? [])[1];
      rec('48b-2 UI frozen System shows doc at Rev0', fr.length === 1 && revOf(fr[0]) === '0' ? 'PASS' : (fr.length ? 'FAIL' : 'INCONCLUSIVE'), 'frozen row: ' + (fr[0] ?? 'none'));
      rec('48b-4 UI open System shows doc at latest Rev1', op.length === 1 && revOf(op[0]) === '1' ? 'PASS' : (op.length ? 'FAIL' : 'INCONCLUSIVE'), 'open row: ' + (op[0] ?? 'none'));
    }
  } finally {
    if (process.env.P48B_CLEAN === '1' && st.DOC) {
      await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password).catch(() => {});
      await dm.navigateToDocumentModule().catch(() => {}); await dm.waitForDocumentGrid().catch(() => {});
      await dm.applyFilter(DOCFILTER, st.DOC).catch(() => {}); await page.waitForTimeout(2500);
      const rows = page.locator('table tbody tr').filter({ hasText: st.DOC.toUpperCase() });
      if ((await rows.count()) === 1 && (await rows.first().locator('button[title="Archive"]').count())) {
        await rows.first().locator('button[title="Archive"]').first().click({ force: true }); await page.waitForTimeout(1500);
        const dlg = page.locator('[role="dialog"], .fixed.inset-0').last();
        await dlg.locator('textarea, input[type="text"]').first().fill('QA point 48b test data cleanup (document created by automation)'); await page.waitForTimeout(500);
        await dlg.locator('button').filter({ hasText: /^(Archive|Confirm|Yes|Delete)/i }).last().click(); await page.waitForTimeout(3000);
        rec('cleanup', 'OBSERVE', `archived ${st.DOC}`);
      } else rec('cleanup', 'FAIL', `${await rows.count()} rows for ${st.DOC}, left in place`);
    }
    await sa.close().catch(() => {});
  }
});
