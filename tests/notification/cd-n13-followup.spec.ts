// Controlled Drawings × in-app: N13 "Record Decision Received Outside LiveAccess" — delivery latency, Rejected path, invalid-form negative.
// Project 2609-01 ONLY. In-app only. Client access is granted first (Route A needs an approver) and ALWAYS revoked at the end.
import { test, expect, Page, Browser } from '@playwright/test';
import fs from 'fs';
import { ControlledDrawingsHelpers, SELECTORS, FIXTURES } from '../controlled_drawings_module/setup';
import { uniqueFixtureCopy } from '../document_module/setup';
import { RoleKey, TEST_PROJECT, openRoleSession, getNotifications } from './helpers';

const OUT = process.env.SHD || '.';
const SEED = Date.now().toString().slice(-6);
const log = (k: string, v: unknown) => console.log(`NTF4 | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const ls = async (p: Page) => (await p.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);
type Item = { notificationId: number; type: string; message: string; createdAt: string };
const results: Array<Record<string, unknown>> = [];
const record = (id: string, what: string, verdict: string, note: string) => { results.push({ id, what, verdict, note }); log(`${verdict} ${id}`, { what, note }); };

test('CD N13 follow-up', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(2_400_000);
  const roles: RoleKey[] = ['superAdmin', 'engineer', 'pd'];
  const s: Partial<Record<RoleKey, { page: Page; token: string; close: () => Promise<void> }>> = {};
  for (const r of roles) { const x = await openRoleSession(browser as Browser, r); s[r] = { page: x.page, token: x.token, close: () => x.context.close() }; }
  const sa = s.superAdmin!.page, eng = s.engineer!.page;
  const hSa = new ControlledDrawingsHelpers(sa), hEng = new ControlledDrawingsHelpers(eng);
  sa.setDefaultTimeout(40000); eng.setDefaultTimeout(40000);
  const items = async (r: RoleKey) => ((await getNotifications(request, s[r]!.token, '?pageSize=100')).body!.items as unknown as Item[]);
  /** Poll a bell until a new item appears (or timeout). Returns seconds waited and the new items. */
  const waitForNew = async (r: RoleKey, before: Set<number>, maxSec: number, fromMs: number) => {
    for (let t = 0; t <= maxSec; t += 2) {
      const now = (await items(r)).filter(i => !before.has(i.notificationId));
      if (now.length) return { sec: Math.round((Date.now() - fromMs) / 1000), now };
      await new Promise(res => setTimeout(res, 2000));
    }
    return { sec: -1, now: [] as Item[] };
  };
  const openProj = async (h: ControlledDrawingsHelpers, p: Page) => {
    await p.keyboard.press('Escape').catch(() => {});
    for (const name of ['Cancel', 'Close']) { const b = p.getByRole('button', { name, exact: true }).first(); if (await b.isVisible().catch(() => false)) await b.click({ timeout: 2000 }).catch(() => {}); }
    await p.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {}); await p.waitForTimeout(2500);
    await h.openProjectBySearchTerm(TEST_PROJECT.number);
  };
  const openReview = async (h: ControlledDrawingsHelpers, p: Page, title: string) => {
    await openProj(h, p); await h.openApprovalRegisterTab();
    await p.getByRole('button', { name: 'All', exact: true }).first().click().catch(() => {}); await p.waitForTimeout(1500);
    await p.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title);
    await p.locator('text=/^Loading\\.\\.\\.$/').first().waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {}); await p.waitForTimeout(2500);
    const row = p.locator(`tr:has-text("${title}")`).filter({ hasNotText: /AWAITING FILE/ }).first();
    await row.waitFor({ state: 'visible', timeout: 40000 }); await row.locator('a, button, [role="button"]').last().click();
    await p.locator('text=TPS Status').first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {}); await p.waitForTimeout(2500);
  };
  const makeReleased = async (title: string) => {
    await openProj(hEng, eng); await hEng.openProjectDrawingsTab();
    await eng.locator(SELECTORS.addDrawingButton).first().click();
    await eng.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 40000 }); await eng.fill(SELECTORS.drawingTitleInput, title);
    const ts = eng.locator('select').first(); const label = (await ts.locator('option').allInnerTexts()).find(o => /component/i.test(o))!;
    await ts.selectOption({ label }); await eng.waitForTimeout(600);
    await eng.locator('select').nth(1).selectOption({ label: 'General' }).catch(() => eng.locator('select').nth(1).selectOption({ index: 1 }).catch(() => {})); await eng.waitForTimeout(600);
    await eng.locator('text=Client Approval Required').last().locator('xpath=following::button[1]').click(); await eng.waitForTimeout(600);
    await eng.locator(SELECTORS.createDrawingButton).click(); await eng.waitForTimeout(4500);
    if (!(await eng.locator('text=Overview').first().isVisible().catch(() => false))) {
      await openProj(hEng, eng); await hEng.openApprovalRegisterTab();
      await eng.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title); await eng.waitForTimeout(2500);
      await eng.locator(`tr:has-text("${title}")`).first().locator('a, button, [role="button"]').last().click(); await eng.waitForTimeout(3000);
      await eng.locator('text=Overview').first().click().catch(() => {}); await eng.waitForTimeout(2000);
    }
    await (await hEng.issuePdfInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf)); await eng.waitForTimeout(800); await hEng.confirmPendingFileUpload(); await eng.waitForTimeout(2000);
    await (await hEng.sourceFileInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.componentSourceFile)); await eng.waitForTimeout(800); await hEng.confirmPendingFileUpload(); await eng.waitForTimeout(3000);
    await openReview(hEng, eng, title);
    await eng.locator('button:has-text("TPS Release for Client Review")').first().click(); await eng.waitForTimeout(5000);
    await openReview(hSa, sa, title);
    await sa.locator('button:has-text("Override - Release Now"), button:has-text("Override – Release Now")').first().click(); await sa.waitForTimeout(800);
    const rf = sa.locator('textarea, input[type="text"]').last(); if (await rf.isVisible().catch(() => false)) await rf.fill('NTF N13 follow-up release');
    await sa.locator('button:has-text("Confirm Override")').first().click(); await sa.waitForTimeout(4500);
  };
  const dateField = async () => {
    const d = sa.locator('input[type="date"]:visible').first();
    if (await d.count()) await d.fill('2026-10-22'); else { await sa.mouse.click(780, 260); await sa.waitForTimeout(400); await sa.keyboard.type('22102026'); }
  };
  const openDialog = async (title: string) => { await openReview(hSa, sa, title); await sa.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click(); await sa.waitForTimeout(2000); };
  const clientRow = async () => {
    await sa.getByRole('button', { name: 'Edit Project', exact: true }).click(); await sa.locator('text=User Access').first().click();
    await sa.locator('text=3. USER ACCESS').first().waitFor({ state: 'visible', timeout: 40000 });
    await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(2500);
    const r = sa.locator('tr:has-text("megaminds+11@")').first(); await r.waitFor({ state: 'visible', timeout: 90000 }); return r;
  };

  let granted = false;
  try {
    await openProj(hSa, sa);
    const row = await clientRow();
    if (/REVOKED/i.test(await row.innerText())) {
      await row.locator('button').first().click(); await sa.locator('text=/EDIT PROJECT ACCESS|SET ACCESS/i').first().waitFor({ state: 'visible', timeout: 40000 });
      const el = sa.locator('input[type="checkbox"]').first(); if (!(await el.isChecked().catch(() => true))) await el.check({ force: true }).catch(() => {});
      await sa.locator('button:has-text("Save Changes"), button:has-text("Save")').last().click(); await sa.waitForTimeout(3500);
      const sp = sa.locator('button:has-text("Save Project")').first(); if (await sp.isVisible().catch(() => false)) { await sp.click(); await sa.waitForTimeout(2500); }
    }
    await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(2500);
    granted = !/REVOKED/i.test(await sa.locator('tr:has-text("megaminds+11@")').first().innerText());

    // ── A: invalid form (click submit with no representative and no file), then valid Approved with latency measurement ──
    const A = `NTF N13 approved ${SEED}`;
    await makeReleased(A);
    let peBefore = new Set((await items('engineer')).map(i => i.notificationId)), pdBefore = new Set((await items('pd')).map(i => i.notificationId));
    await openDialog(A);
    await dateField();
    const sel = sa.locator('select', { hasText: 'Select response channel' }); await sel.selectOption({ label: 'Email' });
    await sa.screenshot({ path: `${OUT}/f_invalid_before_click.png`, fullPage: true });
    await sa.getByRole('button', { name: 'Record Decision', exact: true }).click().catch(() => {}); await sa.waitForTimeout(3500);
    const text = (await ls(sa)).filter(l => /required|invalid|must|cannot|missing|please/i.test(l)).slice(0, 6);
    const dialogStillOpen = await sa.getByPlaceholder('Client representative').isVisible().catch(() => false);
    await sa.screenshot({ path: `${OUT}/f_invalid_after_click.png`, fullPage: true });
    const w = await waitForNew('engineer', peBefore, 12, Date.now());
    record('N13-NEG-02', 'Submit "Record Decision" with NO representative and NO file (Email channel)', dialogStillOpen && w.now.length === 0 ? 'PASS' : 'FAIL', `dialogStillOpen=${dialogStillOpen}; messages=${JSON.stringify(text)}; newItemsForPE=${w.now.length}`);

    await sa.getByPlaceholder('Client representative').fill('NTF Representative');
    await sa.getByPlaceholder('Summarize what was discussed').fill('NTF follow-up approved recorded outside').catch(() => {});
    await sa.locator('input[type=file]').first().setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf)); await sa.waitForTimeout(1500);
    const t0 = Date.now();
    await sa.getByRole('button', { name: 'Record Decision', exact: true }).click();
    const pe = await waitForNew('engineer', peBefore, 120, t0), pd = await waitForNew('pd', pdBefore, 120, t0);
    record('N13-01', 'Record Approved outside LiveAccess → PE and PD in-app; seconds until visible', pe.now.length === 1 && pd.now.length === 1 ? 'PASS' : 'FAIL', `PE: ${pe.sec}s ${pe.now.map(i => i.message)}; PD: ${pd.sec}s ${pd.now.map(i => i.message)}`);
    await sa.waitForTimeout(2500);
    log('A after record', (await ls(sa)).filter(l => /ACTIVE|APPROVED|decision/i.test(l)).slice(0, 5));

    // ── B: Rejected (Meeting channel, no file, reason ticked) ──
    const B = `NTF N13 rejected ${SEED}`;
    await makeReleased(B);
    peBefore = new Set((await items('engineer')).map(i => i.notificationId)); pdBefore = new Set((await items('pd')).map(i => i.notificationId));
    await openDialog(B);
    await sa.getByText('Rejected', { exact: true }).last().click().catch(() => {});
    await sa.getByPlaceholder('Client representative').fill('NTF Representative'); await dateField();
    await sa.locator('select', { hasText: 'Select response channel' }).selectOption({ label: 'Meeting' });
    await sa.getByPlaceholder('Summarize what was discussed').fill('NTF follow-up rejected recorded outside').catch(() => {});
    const reasons = sa.locator('input[type="checkbox"]:visible'); log('visible checkboxes', await reasons.count());
    await reasons.first().check({ force: true }).catch(() => {});
    for (const t of await sa.locator('textarea:visible').all()) if (!(await t.inputValue().catch(() => ''))) await t.fill('NTF follow-up reason').catch(() => {});
    await sa.screenshot({ path: `${OUT}/f_rejected_filled.png`, fullPage: true });
    const t1 = Date.now();
    await sa.getByRole('button', { name: 'Record Decision', exact: true }).click(); await sa.waitForTimeout(2500);
    log('B after click', (await ls(sa)).filter(l => /REJECTED|required|error|invalid|decision/i.test(l)).slice(0, 6));
    const pe2 = await waitForNew('engineer', peBefore, 120, t1), pd2 = await waitForNew('pd', pdBefore, 120, t1);
    record('N13-02', 'Record Rejected outside LiveAccess → PE and PD in-app; seconds until visible', pe2.now.length === 1 && pd2.now.length === 1 ? 'PASS' : 'FAIL', `PE: ${pe2.sec}s ${pe2.now.map(i => `${i.type}: ${i.message}`)}; PD: ${pd2.sec}s ${pd2.now.map(i => i.message)}`);
    await sa.screenshot({ path: `${OUT}/f_rejected_after.png`, fullPage: true });
  } finally {
    if (granted) try {
      await openProj(hSa, sa); const r = await clientRow();
      await r.locator('button').last().click(); await sa.waitForTimeout(2500);
      await sa.locator('textarea').last().fill('NTF N13 follow-up complete - restoring resting state');
      await sa.locator('button:has-text("Confirm Revocation")').click(); await sa.waitForTimeout(5000);
      await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(3000);
      const st = (await sa.locator('tr:has-text("megaminds+11@")').first().innerText()).replace(/\s+/g, ' ');
      record('CLEANUP', 'Client access restored to REVOKED', /REVOKED/i.test(st) ? 'PASS' : 'FAIL', st);
    } catch (e) { record('CLEANUP', 'revoke client — DO IT MANUALLY', 'FAIL', String(e).slice(0, 200)); }
    fs.writeFileSync(`${OUT}/cd_n13_result.json`, JSON.stringify(results, null, 2));
    for (const r of roles) await s[r]?.close().catch(() => {});
  }
  // Real assertions: matrix N13 (PE + PD in-app, D18) and the invalid-form negative; client access must be revoked again.
  expect.soft(granted, 'client access was granted for the run').toBe(true);
  for (const id of ['N13-NEG-02', 'N13-01', 'N13-02', 'CLEANUP']) {
    const r = results.find(x => x.id === id);
    expect.soft(r?.verdict, `${id} ${r?.what ?? 'did not run'} :: ${String(r?.note ?? '').slice(0, 500)}`).toBe('PASS');
  }
});
