// GC point 150 (related to 146): after Client Review changes No -> Yes, every status on screen must be consistent
// through TPS release and Super Admin early release. Project 2609-01 ONLY, brand-new drawings.
// Output lines: "P150 | <flow> | <stage> | <check> | PASS/FAIL/INFO | detail"
import { test, expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import fs from 'fs';
import path from 'path';
import { ControlledDrawingsHelpers, SELECTORS, TEST_CONFIG, FIXTURES } from './setup';
import { uniqueFixtureCopy } from '../document_module/setup';

const DWG = path.resolve(__dirname, '../../test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');
const STATE = `${process.env.SHD || '.'}/p150_state.json`;
test.setTimeout(900000);

// Logs the verdict line AND asserts it (soft: every check runs, one failure does not hide the rest).
const out = (flow: string, stage: string, check: string, ok: boolean | null, d = '') => {
  console.log(`P150 | ${flow} | ${stage} | ${check} | ${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} | ${d}`);
  if (ok !== null) expect.soft(ok, `P150 | ${flow} | ${stage} | ${check} | ${d}`).toBe(true);
};

const lines = async (page: Page) => (await page.locator('body').innerText()).split('\n').map(s => s.trim()).filter(Boolean);
function between(ls: string[], start: string, end: RegExp, max = 12) {
  const i = ls.indexOf(start);
  if (i < 0) return [] as string[];
  const rest = ls.slice(i + 1);
  const j = rest.findIndex(l => end.test(l));
  return (j < 0 ? rest : rest.slice(0, j)).slice(0, max);
}

async function loginAs(h: ControlledDrawingsHelpers, page: Page, email: string, pw: string) {
  try { await h.login(email, pw); } catch {
    await page.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.context().clearCookies();
    await h.login(email, pw);
  }
}

async function openReview(h: ControlledDrawingsHelpers, page: Page, title: string) {
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await h.openApprovalRegisterTab();
  await page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(title);
  await page.waitForTimeout(1500);
  const row = page.locator(`tr:has-text("${title}")`).first();
  await row.waitFor({ state: 'visible', timeout: 20000 });
  await row.locator('a:has-text("REVIEW"), button:has-text("REVIEW"), [role="button"]:has-text("REVIEW")').last().click();
  await page.waitForTimeout(2000);
}

interface Snap { header: string; clientReview: string; tps: string[]; client: string[]; history: string[]; changeRouteEnabled: boolean | null; raw: string[] }
async function snap(page: Page): Promise<Snap> {
  const ls = await lines(page);
  const cr = ls.find(l => /^Client Review Required:/i.test(l)) ?? '';
  const btn = page.locator('button:has-text("Change Route")').first();
  return {
    header: ls.find(l => /DRAFT|ACTIVE|RELEASE|PENDING|AWAITING|SCHEDULED/i.test(l) && l.length < 80) ?? '',
    clientReview: cr.replace(/^Client Review Required:\s*/i, ''),
    tps: between(ls, 'TPS Status', /^Client Status$/, 8),
    client: between(ls, 'Client Status', /^Approval History$|^Back to/, 8),
    history: between(ls, 'Approval History', /^$/, 40),
    changeRouteEnabled: (await btn.count()) ? await btn.isEnabled().catch(() => null) : null,
    raw: ls,
  };
}

async function changeRoute(page: Page, to: 'Yes' | 'No', reason: string) {
  await page.locator('button:has-text("Change Route")').first().click();
  await page.waitForTimeout(1500);
  const modal = page.locator('[role="dialog"], .fixed.inset-0').last();
  await modal.locator('select').selectOption({ label: reason });
  await modal.locator('input[type="checkbox"]').check();
  await modal.locator('button:has-text("Confirm Change")').click();
  await page.waitForTimeout(3000);
}

async function createDrawing(h: ControlledDrawingsHelpers, page: Page, title: string) {
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await h.openProjectDrawingsTab();
  await page.locator(SELECTORS.addDrawingButton).first().click();
  await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
  await page.fill(SELECTORS.drawingTitleInput, title);
  await page.locator('select').first().selectOption({ label: 'Layout' });
  await page.waitForTimeout(500);
  await page.locator('select').nth(1).selectOption({ label: 'General' }).catch(() => {});
  await page.waitForTimeout(500);
  await page.locator(SELECTORS.createDrawingButton).click();
  await page.waitForTimeout(3500);
  if (!(await page.locator('text=Overview').first().isVisible().catch(() => false))) await h.openDrawingByTitle(title);
  // unique bytes per run: the duplicate-content guard refuses a file already stored in the project
  await (await h.issuePdfInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf));
  await page.waitForTimeout(800); await h.confirmPendingFileUpload(); await page.waitForTimeout(1500);
  await page.locator('input[type="file"][accept*=".dwg"]').first().setInputFiles(uniqueFixtureCopy(DWG));
  await page.waitForTimeout(800); await h.confirmPendingFileUpload(); await page.waitForTimeout(2500);
}

/** Reads the same drawing's client status from the Drawings list and the Approval Register. */
async function listAndRegister(h: ControlledDrawingsHelpers, page: Page, title: string) {
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await h.openProjectDrawingsTab();
  const tf = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  await tf.fill(title);
  await page.waitForTimeout(1500);
  const heads = (await page.locator('thead th').allInnerTexts()).map(x => x.trim());
  const cells = (await page.locator('tr', { hasText: title }).first().locator('td').allInnerTexts()).map(c => c.trim().replace(/\s+/g, ' '));
  const list = cells[heads.findIndex(x => /CLIENT STATUS/i.test(x))] ?? '?';
  const tpsList = cells[heads.findIndex(x => /TPS STATUS/i.test(x))] ?? '?';
  const dStatus = cells[heads.findIndex(x => /DRAWING STATUS/i.test(x))] ?? '?';
  await h.openApprovalRegisterTab();
  await page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(title);
  await page.waitForTimeout(1500);
  const reg = (await page.locator(`tr:has-text("${title}")`).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  return { list, tpsList, dStatus, reg };
}

async function overviewAndDetailsTab(h: ControlledDrawingsHelpers, page: Page, title: string, shot?: string) {
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await h.openProjectDrawingsTab();
  await page.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title);
  await page.waitForTimeout(1500);
  await page.locator('tr', { hasText: title }).first().getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
  await page.waitForTimeout(2500);
  const ov = await lines(page);
  const i = ov.indexOf('CLIENT APPROVAL REQUIRED');
  const overviewField = i >= 0 ? ov[i + 1] : '?';
  await page.locator('main button:text-is("Approval Details")').first().click();
  await page.waitForTimeout(2000);
  if (shot) await page.screenshot({ path: shot });
  const ad = await lines(page);
  return { overviewField, adClient: between(ad, 'Client Status', /^Approval History$/, 6), adTps: between(ad, 'TPS Status', /^Client Status$/, 6), adHistory: between(ad, 'Approval History', /^$/, 40) };
}

async function setStage(h: ControlledDrawingsHelpers, page: Page, stage: 'Quotation' | 'In Execution') {
  await h.openProjectBySearchTerm(ENV.testProject.number);
  await page.getByRole('button', { name: 'Edit Project', exact: true }).click();
  await page.waitForTimeout(2000);
  await page.locator('text=1. PROJECT DETAILS').locator('xpath=following::button[1]').click();
  await page.waitForTimeout(1000);
  const sel = page.locator('select').nth(1);
  await sel.selectOption({ label: stage });
  await page.waitForTimeout(500);
  console.log('P150 EDIT BUTTONS', JSON.stringify((await page.locator('button').allInnerTexts()).map(x => x.trim()).filter(Boolean).slice(-8)));
  await page.locator('button:has-text("Save Changes"), button:has-text("Save Project"), button:has-text("Save")').first().click();
  await page.waitForTimeout(3500);
  try { await h.openProjectBySearchTerm(ENV.testProject.number); } catch { /* already on the project page */ }
  const bl = (await page.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);
  const si = bl.indexOf('STAGE');
  console.log('P150 STAGE now', si >= 0 ? bl[si + 1] : 'not found');
}

async function runFlow(page: Page, flow: 'A-EngineerChangesRoute' | 'B-SuperAdminChangesRoute' | 'C-CreatedInQuotationStage') {
  const h = new ControlledDrawingsHelpers(page);
  const F = flow;
  const tag = flow.startsWith('A') ? 'ENG' : flow.startsWith('B') ? 'SA' : 'QUOT';
  const title = `AUTOMATION TEST p150 ${tag} ${Date.now().toString().slice(-6)}`;
  const shots = (n: string) => `user-stories/evidence/GC_PT150_${tag}_${n}.png`;
  const calls: any[] = [];
  page.on('request', r => { if (['POST', 'PUT', 'PATCH'].includes(r.method()) && /controlled-drawings/i.test(r.url()) && !/upload/i.test(r.url())) calls.push({ url: r.url(), body: r.postData(), auth: r.headers().authorization }); });

  // ---------- S0: create with route NO ----------
  if (F.startsWith('C') && !process.env.P150_STAGE_ALREADY_QUOTATION) {
    await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
    await setStage(h, page, 'Quotation');
  }
  await loginAs(h, page, TEST_CONFIG.tpsEngineer.email, TEST_CONFIG.tpsEngineer.password);
  try { await createDrawing(h, page, title); } finally {
    if (F.startsWith('C')) {
      await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
      await setStage(h, page, 'In Execution');
      await loginAs(h, page, TEST_CONFIG.tpsEngineer.email, TEST_CONFIG.tpsEngineer.password);
    }
  }
  console.log(`P150 TITLE ${F} = ${title}`);
  await openReview(h, page, title);
  let s = await snap(page);
  out(F, 'S0 pending TPS review, route No', 'header says Client Review Required: No', /^No$/i.test(s.clientReview), s.clientReview);
  out(F, 'S0', 'Client Status NOT REQUIRED', s.client.some(l => /NOT REQUIRED/i.test(l)), JSON.stringify(s.client));
  await page.screenshot({ path: shots('S0_route_no') });

  // ---------- S1: change route No -> Yes ----------
  if (F.startsWith('B')) {
    await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
    await openReview(h, page, title);
    // NEGATIVE: confirm stays disabled / cannot submit without reason + checkbox
    await page.locator('button:has-text("Change Route")').first().click();
    await page.waitForTimeout(1500);
    const modal = page.locator('[role="dialog"], .fixed.inset-0').last();
    const confirmBtn = modal.locator('button:has-text("Confirm Change")');
    const disabledEmpty = await confirmBtn.isDisabled().catch(() => false);
    await modal.locator('select').selectOption({ label: 'Client approval now required' });
    const disabledNoTick = await confirmBtn.isDisabled().catch(() => false);
    await modal.locator('input[type="checkbox"]').check();
    const enabledFull = await confirmBtn.isEnabled().catch(() => false);
    out(F, 'N1 modal validation', 'Confirm disabled with no reason', disabledEmpty, '');
    out(F, 'N1 modal validation', 'Confirm disabled until checkbox ticked', disabledNoTick, '');
    out(F, 'N1 modal validation', 'Confirm enabled when reason + checkbox set', enabledFull, '');
    // NEGATIVE: cancel changes nothing
    await modal.locator('button:has-text("Cancel")').click();
    await page.waitForTimeout(1500);
    s = await snap(page);
    out(F, 'N2 cancel', 'Cancel leaves route as No', /^No$/i.test(s.clientReview), s.clientReview);

    // EDGE: toggle No -> Yes -> No -> Yes
    await changeRoute(page, 'Yes', 'Client approval now required');
    s = await snap(page);
    out(F, 'E1 toggle 1 (No->Yes)', 'Client Review Required: Yes', /^Yes$/i.test(s.clientReview), s.clientReview);
    out(F, 'E1 toggle 1', 'Client Status no longer NOT REQUIRED', !s.client.some(l => /NOT REQUIRED/i.test(l)), JSON.stringify(s.client));
    await changeRoute(page, 'No', 'Client approval no longer required');
    s = await snap(page);
    out(F, 'E1 toggle 2 (Yes->No)', 'Client Review Required: No', /^No$/i.test(s.clientReview), s.clientReview);
    out(F, 'E1 toggle 2', 'Client Status back to NOT REQUIRED', s.client.some(l => /NOT REQUIRED/i.test(l)), JSON.stringify(s.client));
    await changeRoute(page, 'Yes', 'Client approval now required');
  } else {
    await changeRoute(page, 'Yes', 'Client approval now required');
  }
  s = await snap(page);
  out(F, 'S1 after change No->Yes (pending TPS review)', 'header Client Review Required: Yes', /^Yes$/i.test(s.clientReview), s.clientReview);
  out(F, 'S1', 'Client Status PENDING TPS RELEASE (not NOT REQUIRED)', s.client.some(l => /PENDING TPS RELEASE/i.test(l)) && !s.client.some(l => /^NOT REQUIRED$/i.test(l)), JSON.stringify(s.client));
  out(F, 'S1', 'Client panel text does not say "not required"', !s.client.join(' ').match(/client approval is not required|not required for this drawing|quotation stage/i), s.client.join(' / '));
  const routeEvents = s.history.filter(l => /Approval route changed/i.test(l)).length;
  out(F, 'S1', 'history logs "Approval route changed"', routeEvents >= 1, `events=${routeEvents} (flow B expects 3 incl. toggles)`);
  if (F.startsWith('B')) out(F, 'E1', 'each toggle logged as its own history event (3 total)', routeEvents === 3, `events=${routeEvents}`);
  await page.screenshot({ path: shots('S1_after_route_yes') });

  // ---------- S2: TPS Engineer releases for client review ----------
  await loginAs(h, page, TEST_CONFIG.tpsEngineer.email, TEST_CONFIG.tpsEngineer.password);
  await openReview(h, page, title);
  const release = page.locator('button:has-text("TPS Release for Client Review")').first();
  out(F, 'S2 before release', 'TPS Release for Client Review button available (Yes route)', await release.isVisible().catch(() => false), '');
  await release.click();
  await page.waitForTimeout(3000);
  s = await snap(page);
  out(F, 'S2 after TPS release (6h hold window)', 'Client Review Required: Yes', /^Yes$/i.test(s.clientReview), s.clientReview);
  out(F, 'S2', 'Client Status is not NOT REQUIRED', !s.client.some(l => /^NOT REQUIRED$/i.test(l)), JSON.stringify(s.client));
  out(F, 'S2', 'Client panel text does not say "not required"', !s.client.join(' ').match(/client approval is not required|not required for this drawing|quotation stage/i), s.client.join(' / '));
  out(F, 'N3 route locked after TPS approval', 'Change Route disabled/hidden', s.changeRouteEnabled !== true, `enabled=${s.changeRouteEnabled}`);
  out(F, 'S2', 'TPS Status shows release scheduled/approved', s.tps.join(' ').match(/RELEASE|APPROVED|SCHEDULED/i) !== null, JSON.stringify(s.tps));
  out(F, 'S2 point146 wording', 'history has NO "TPS approval ..." / "Internal engineering approval" wording', !/tps[ ]*approv|internal engineering approval/i.test(s.history.join(' | ')), s.history.join(' | ').slice(0, 500));
  await page.screenshot({ path: shots('S2_after_tps_release') });

  // ---------- S3: Super Admin override -> RELEASED FOR CLIENT REVIEW ----------
  await loginAs(h, page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
  await openReview(h, page, title);
  const ov = page.locator('button:has-text("Override - Release Now"), button:has-text("Override – Release Now")').first();
  out(F, 'S3 before override', 'Super Admin sees Override - Release Now', await ov.isVisible().catch(() => false), '');
  await ov.click();
  await page.waitForTimeout(800);
  const rf = page.locator('textarea, input[type="text"]').last();
  if (await rf.isVisible().catch(() => false)) await rf.fill('Point 150 consistency check');
  await page.locator('button:has-text("Confirm Override")').first().click();
  await page.waitForTimeout(3000);
  s = await snap(page);
  const tpsTxt = s.tps.join(' ');
  const cliTxt = s.client.join(' ');
  out(F, 'S3 released for client review (the client screenshot state)', 'TPS Status = RELEASED FOR CLIENT REVIEW', /RELEASED FOR CLIENT REVIEW/i.test(tpsTxt), JSON.stringify(s.tps));
  out(F, 'S3', 'header Client Review Required: Yes', /^Yes$/i.test(s.clientReview), s.clientReview);
  out(F, 'S3', 'Client Status is NOT "NOT REQUIRED"', !s.client.some(l => /^NOT REQUIRED$/i.test(l)), JSON.stringify(s.client));
  out(F, 'S3', 'Client Status shows client review is pending/awaiting', /PENDING|AWAITING|FOR CLIENT|IN REVIEW/i.test(cliTxt), JSON.stringify(s.client));
  out(F, 'S3', 'Client explanation does not say "not required / Quotation stage"', !/client approval is not required|not required for this drawing|quotation stage/i.test(cliTxt), cliTxt);
  const histTxt = s.history.join(' | ');
  out(F, 'S3', 'history has NO "Client approval not required" event', !/Client approval not required/i.test(histTxt), histTxt.slice(0, 500));
  out(F, 'S3', 'history route-change line says No -> Yes', /No\s*(→|->)\s*Yes/i.test(histTxt), '');
  // Point 146 (2 Nov client answer): once client review is required, no "TPS approval" wording anywhere in the history
  out(F, 'S3 point146 wording', 'history has NO "TPS approval ..." / "Internal engineering approval" wording', !/tps[ ]*approv|internal engineering approval/i.test(histTxt), histTxt.slice(0, 700));
  out(F, 'S3 point146 wording', 'history says "TPS review completed"', /TPS review completed/i.test(histTxt), '');
  out(F, 'S3 point146 wording', 'no "TPS Approval Became Effective" event', !/TPS approval became effective/i.test(histTxt), '');
  out(F, 'N3 route locked after release', 'Change Route disabled/hidden', s.changeRouteEnabled !== true, `enabled=${s.changeRouteEnabled}`);
  await page.screenshot({ path: shots('S3_review_released') });

  // ---------- consistency across screens ----------
  const tab = await overviewAndDetailsTab(h, page, title, shots('S3_approval_details_tab'));
  const lr = await listAndRegister(h, page, title);
  out(F, 'S3 consistency', 'Overview "Client Approval Required" = YES', /^YES$/i.test(tab.overviewField), tab.overviewField);
  out(F, 'S3 consistency', 'Approval Details tab Client Status not NOT REQUIRED', !tab.adClient.some(l => /^NOT REQUIRED$/i.test(l)), JSON.stringify(tab.adClient));
  out(F, 'S3 consistency', 'Drawings list Client Status not NOT REQUIRED', !/^NOT REQUIRED$/i.test(lr.list), `list="${lr.list}" tps="${lr.tpsList}" drawing="${lr.dStatus}"`);
  out(F, 'S3 consistency', 'Approval Register row Client Status not NOT REQUIRED', !/NOT REQUIRED/i.test(lr.reg), lr.reg);
  const sameValue = [s.client[0], tab.adClient[0]].every(v => v && v === lr.list);
  out(F, 'S3 consistency', 'Client Status identical on review page, details tab and list', sameValue, `review="${s.client[0]}" tab="${tab.adClient[0]}" list="${lr.list}"`);
  await page.screenshot({ path: shots('S3_register') });

  // ---------- NEGATIVE: server-side guard on route change after release ----------
  const rc = calls.find(c => /route/i.test(c.url));
  console.log('P150 CALLS', JSON.stringify(calls.map(c => `${c.url.split('/api/')[1]} ${c.body}`)));
  if (rc) {
    const resp = await page.request.post(rc.url, { headers: { authorization: rc.auth ?? '', 'content-type': 'application/json' }, data: rc.body ?? '{}' });
    out(F, 'N4 server guard', 'change-route replayed after release is rejected (4xx)', resp.status() >= 400 && resp.status() < 500, `HTTP ${resp.status()} ${(await resp.text()).slice(0, 200)}`);
  } else out(F, 'N4 server guard', 'change-route call captured', false, 'no route call seen');

  fs.writeFileSync(STATE.replace('.json', `_${tag}.json`), JSON.stringify({ title }));
}

test('P150 flow A – TPS Engineer changes route, Super Admin releases', { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => { await runFlow(page, 'A-EngineerChangesRoute'); });
test('P150 flow C – drawing created during Quotation stage, route changed later', { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => { await runFlow(page, 'C-CreatedInQuotationStage'); });
test('P150 flow B – Super Admin changes route (with toggles), Super Admin releases', { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => { await runFlow(page, 'B-SuperAdminChangesRoute'); });
