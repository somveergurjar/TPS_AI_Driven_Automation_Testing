// Controlled Drawings × in-app notifications — worked example "Recall From Client Review" (matrix N12).
// Project 2609-01 ONLY (user decision 2026-10-22). New, uniquely named drawing. In-app (bell) only — no email checks.
//
// Observers keep one session each for the whole run: Super Admin (actor), Engineer = Project Engineer (actor for create/TPS release),
// KYLE CHAPS = Project Director, Affiliate, Client (UAT NAMETEST), External (EPC).
// After every step every observer's bell is read through the API (list + unread-count) and diffed against the previous snapshot.
// The client's 2609-01 access is granted first (Route A needs an eligible approver) and ALWAYS revoked at the end.
//
// Output: console lines "NTF |" + $SHD/cd_n12_result.json + screenshots in $SHD. Expected per client matrix (N12) and decision D18:
//   release/override/TPS-release/create/upload  → no item for anyone (N8 is email only; routine = Audit Log only)
//   recall                                      → PE and PD get one in-app item; Super Admin, Affiliate, Client, External get none.
import { test, expect, Page, Browser } from '@playwright/test';
import fs from 'fs';
import { ControlledDrawingsHelpers, SELECTORS, FIXTURES } from '../controlled_drawings_module/setup';
import { uniqueFixtureCopy } from '../document_module/setup';
import { BELL, PANEL_TITLE, RoleKey, TEST_PROJECT, openRoleSession, getNotifications, getUnreadCount } from './helpers';

const OUT = process.env.SHD || '.';
const SEED = Date.now().toString().slice(-6);
const TITLE = `NTF N12 recall ${SEED}`;
const SKIP = (process.env.N12_SKIP || '').split(',').filter(Boolean); // observers that cannot log in (e.g. a suspended Director)
const OBSERVERS: RoleKey[] = (['superAdmin', 'engineer', 'pd', 'affiliate', 'clientAdmin', 'epc'] as RoleKey[]).filter(r => !SKIP.includes(r));
const NAME: Record<string, string> = { superAdmin: 'Super Admin', engineer: 'Project Engineer (VOLVO USER\'S)', pd: 'Project Director (KYLE CHAPS)', affiliate: 'Affiliate', clientAdmin: 'Client (UAT NAMETEST)', epc: 'External (EPC)' };
const log = (k: string, v: unknown) => console.log(`NTF | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const ls = async (page: Page) => (await page.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);

type Snap = Record<string, { unread: number | null; ids: unknown[]; items: unknown[] }>;
const steps: Array<{ step: string; ok: boolean; note?: string; newItems?: Record<string, number> }> = [];

test('CD notifications — N12 Recall From Client Review (in-app only)', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(2_400_000);
  const sess: Partial<Record<RoleKey, { page: Page; token: string; close: () => Promise<void> }>> = {};
  for (const r of OBSERVERS) {
    const s = await openRoleSession(browser as Browser, r);
    sess[r] = { page: s.page, token: s.token, close: () => s.context.close() };
  }
  log('sessions open', OBSERVERS.join(','));

  let prev: Snap = {};
  const snapshot = async (): Promise<Snap> => {
    const snap: Snap = {};
    for (const r of OBSERVERS) {
      const l = await getNotifications(request, sess[r]!.token, '?pageSize=50');
      const u = await getUnreadCount(request, sess[r]!.token);
      // API field is notificationId (the old i.id was undefined, which hid every new item)
      snap[r] = { unread: u.count, ids: (l.body?.items ?? []).map(i => i.notificationId), items: (l.body?.items ?? []).slice(0, 5) };
    }
    return snap;
  };
  const diff = (a: Snap, b: Snap) => {
    const d: Record<string, number> = {};
    for (const r of OBSERVERS) d[r] = (b[r].ids.filter(id => !(a[r]?.ids ?? []).includes(id))).length;
    return d;
  };
  const checkpoint = async (step: string, ok = true, note = '') => {
    const now = await snapshot();
    const newItems = diff(prev, now);
    steps.push({ step, ok, note, newItems });
    log(`STEP ${step}`, { ok, note, newItems, unread: Object.fromEntries(OBSERVERS.map(r => [r, now[r].unread])) });
    prev = now;
    return now;
  };

  const sa = sess.superAdmin!.page, eng = sess.engineer!.page;
  const hSa = new ControlledDrawingsHelpers(sa), hEng = new ControlledDrawingsHelpers(eng);
  sa.setDefaultTimeout(40000); eng.setDefaultTimeout(40000);

  const openProj = async (h: ControlledDrawingsHelpers, p: Page) => {
    await p.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
    await p.waitForTimeout(2500);
    await h.openProjectBySearchTerm(TEST_PROJECT.number);
  };
  const openReview = async (h: ControlledDrawingsHelpers, p: Page) => {
    await openProj(h, p);
    await h.openApprovalRegisterTab();
    await p.getByRole('button', { name: 'All', exact: true }).first().click().catch(() => {});
    await p.waitForTimeout(1500);
    await p.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(TITLE);
    await p.locator('text=/^Loading\\.\\.\\.$/').first().waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const row = p.locator(`tr:has-text("${TITLE}")`).filter({ hasNotText: /AWAITING FILE/ }).first();
    await row.waitFor({ state: 'visible', timeout: 40000 });
    await row.locator('a, button, [role="button"]').last().click();
    await p.locator('text=TPS Status').first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2500);
  };
  const clientRow = async (p: Page) => {
    await p.getByRole('button', { name: 'Edit Project', exact: true }).click();
    await p.locator('text=User Access').first().click();
    await p.locator('text=3. USER ACCESS').first().waitFor({ state: 'visible', timeout: 40000 });
    await p.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@');
    await p.waitForTimeout(2500);
    const r = p.locator('tr:has-text("megaminds+11@")').first();
    await r.waitFor({ state: 'visible', timeout: 90000 });
    return r;
  };

  let clientGranted = false;
  try {
    await checkpoint('S0 baseline (before any action)');

    // ── S1 Super Admin: grant the client access with Eligible for Drawing Approval (Route A needs an approver) ──
    try {
      await openProj(hSa, sa);
      const row = await clientRow(sa);
      log('client row before', (await row.innerText()).replace(/\s+/g, ' '));
      if (/REVOKED/i.test(await row.innerText())) {
        await row.locator('button').first().click();
        await sa.locator('text=/EDIT PROJECT ACCESS|SET ACCESS/i').first().waitFor({ state: 'visible', timeout: 40000 });
        const eligible = sa.locator('input[type="checkbox"]').first();
        if (!(await eligible.isChecked().catch(() => true))) await eligible.check({ force: true }).catch(() => {});
        await sa.locator('button:has-text("Save Changes"), button:has-text("Save")').last().click();
        await sa.waitForTimeout(3500);
        const sp = sa.locator('button:has-text("Save Project")').first();
        if (await sp.isVisible().catch(() => false)) { await sp.click(); await sa.waitForTimeout(2500); }
      }
      await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(2500);
      const after = (await sa.locator('tr:has-text("megaminds+11@")').first().innerText()).replace(/\s+/g, ' ');
      log('client row after', after);
      clientGranted = !/REVOKED/i.test(after);
      await checkpoint('S1 Super Admin grants client access (N4 = email only; expect no bell item)', clientGranted, after);
    } catch (e) { await checkpoint('S1 grant client access', false, String(e).slice(0, 200)); }

    // ── S2 Engineer (Project Engineer): create the drawing, Client Approval Required = Yes, upload files ──
    let created = false;
    try {
      await openProj(hEng, eng);
      await hEng.openProjectDrawingsTab();
      await eng.locator(SELECTORS.addDrawingButton).first().click();
      await eng.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 40000 });
      await eng.fill(SELECTORS.drawingTitleInput, TITLE);
      const typeSel = eng.locator('select').first();
      const opts = await typeSel.locator('option').allInnerTexts();
      log('type options', opts);
      const label = opts.find(o => /component/i.test(o)) ?? opts[1];
      await typeSel.selectOption({ label });
      await eng.waitForTimeout(600);
      await eng.locator('select').nth(1).selectOption({ label: 'General' }).catch(() => eng.locator('select').nth(1).selectOption({ index: 1 }).catch(() => {}));
      await eng.waitForTimeout(600);
      await eng.locator('text=Client Approval Required').first().locator('xpath=following::button[1]').click();
      await eng.waitForTimeout(600);
      await eng.screenshot({ path: `${OUT}/n12_01_create_form.png` });
      await eng.locator(SELECTORS.createDrawingButton).click();
      await eng.waitForTimeout(4500);
      if (!(await eng.locator('text=Overview').first().isVisible().catch(() => false))) {
        await openProj(hEng, eng); await hEng.openApprovalRegisterTab();
        await eng.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(TITLE); await eng.waitForTimeout(2500);
        await eng.locator(`tr:has-text("${TITLE}")`).first().locator('a, button, [role="button"]').last().click(); await eng.waitForTimeout(3000);
        await eng.locator('text=Overview').first().click().catch(() => {}); await eng.waitForTimeout(2000);
      }
      await (await hEng.issuePdfInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf));
      await eng.waitForTimeout(800); await hEng.confirmPendingFileUpload(); await eng.waitForTimeout(2000);
      await (await hEng.sourceFileInput()).setInputFiles(uniqueFixtureCopy(FIXTURES.componentSourceFile));
      await eng.waitForTimeout(800); await hEng.confirmPendingFileUpload(); await eng.waitForTimeout(3000);
      await eng.screenshot({ path: `${OUT}/n12_02_uploaded.png`, fullPage: true });
      created = true;
      await checkpoint('S2 Engineer creates drawing + uploads files (routine; expect no bell item)', true, `${TITLE} | type=${label}`);
    } catch (e) { await eng.screenshot({ path: `${OUT}/n12_02_fail.png`, fullPage: true }).catch(() => {}); await checkpoint('S2 create + upload', false, String(e).slice(0, 250)); }

    // ── S3 Engineer: TPS Release for Client Review ──
    let tpsReleased = false;
    if (created) try {
      await openReview(hEng, eng);
      log('S3 buttons', await eng.locator('main button:visible').allInnerTexts());
      await eng.locator('button:has-text("TPS Release for Client Review")').first().click();
      await eng.waitForTimeout(5000);
      tpsReleased = true;
      await checkpoint('S3 Engineer clicks TPS Release for Client Review (expect no bell item)', true);
    } catch (e) { await eng.screenshot({ path: `${OUT}/n12_03_fail.png`, fullPage: true }).catch(() => {}); await checkpoint('S3 TPS release', false, String(e).slice(0, 250)); }

    // ── S4 Super Admin: Override - Release Now (the release to the client = matrix N8, email only) ──
    let released = false;
    if (tpsReleased) try {
      await openReview(hSa, sa);
      log('S4 buttons', await sa.locator('main button:visible').allInnerTexts());
      const ov = sa.locator('button:has-text("Override - Release Now"), button:has-text("Override – Release Now")').first();
      await ov.click(); await sa.waitForTimeout(800);
      const rf = sa.locator('textarea, input[type="text"]').last();
      if (await rf.isVisible().catch(() => false)) await rf.fill('NTF N12 test release');
      await sa.locator('button:has-text("Confirm Override")').first().click();
      await sa.waitForTimeout(4500);
      released = true;
      await checkpoint('S4 Super Admin Override - Release Now (N8 = email only; expect no bell item)', true);
    } catch (e) { await sa.screenshot({ path: `${OUT}/n12_04_fail.png`, fullPage: true }).catch(() => {}); await checkpoint('S4 override release', false, String(e).slice(0, 250)); }

    // ── S5 Super Admin: Recall From Client Review (matrix N12) ──
    if (released) try {
      await openReview(hSa, sa);
      log('S5 buttons', await sa.locator('main button:visible').allInnerTexts());
      await sa.locator('button:has-text("Recall From Client Review")').first().click();
      await sa.waitForTimeout(1500);
      const dlg = sa.locator('[role="dialog"], .fixed.inset-0').last();
      log('recall dialog', (await dlg.innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 25));
      const boxes = await dlg.locator('input[type="checkbox"]').evaluateAll(els => els.map((e: any) => ({ checked: e.checked, label: (e.closest('label')?.innerText || e.parentElement?.innerText || '').slice(0, 90) })));
      log('recall dialog checkboxes (default state)', boxes);
      await dlg.locator('textarea').first().fill('NTF N12 test recall');
      // minimum email (master §7.1): N12_UNTICK=1 clears "Notify authorised plant users" so no plant-user email is sent
      if (process.env.N12_UNTICK === '1') await dlg.locator('input[type="checkbox"]').first().uncheck({ force: true }).catch(() => {});
      await sa.screenshot({ path: `${OUT}/n12_05_recall_dialog.png` });
      await dlg.locator('button:has-text("Confirm Recall")').first().click();
      await sa.waitForTimeout(5500);
      log('after recall', (await ls(sa)).filter(l => /recall/i.test(l)).slice(0, 4));
      await sa.screenshot({ path: `${OUT}/n12_06_after_recall.png`, fullPage: true });
      await checkpoint('S5 Super Admin Recall From Client Review (N12: expect 1 item for PE and PD only)', true, JSON.stringify(boxes));
    } catch (e) { await sa.screenshot({ path: `${OUT}/n12_05_fail.png`, fullPage: true }).catch(() => {}); await checkpoint('S5 recall', false, String(e).slice(0, 250)); }

    // ── S6 read the bells in the UI (top-right bell → panel) for PE and PD, and the others ──
    for (const r of OBSERVERS) {
      const p = sess[r]!.page;
      try {
        await p.locator(BELL).first().click();
        await p.waitForTimeout(1800);
        const txt = await p.evaluate(() => {
          const h = Array.from(document.querySelectorAll('*')).find(e => /^notifications$/i.test((e.textContent || '').trim()) && e.children.length === 0);
          let n: Element | null = h || null; for (let i = 0; i < 4 && n && n.parentElement; i++) n = n.parentElement;
          return (n as HTMLElement | null)?.innerText ?? '';
        });
        await p.screenshot({ path: `${OUT}/n12_bell_${r}.png` });
        log(`BELL ${NAME[r]}`, txt.split('\n').filter(Boolean).slice(0, 14));
        if (await p.getByText(PANEL_TITLE).first().isVisible().catch(() => false)) await p.locator(BELL).first().click().catch(() => {});
      } catch (e) { log(`BELL ${NAME[r]} error`, String(e).slice(0, 150)); }
    }
  } finally {
    // ── always restore the client's resting state: REVOKED ──
    if (clientGranted) try {
      await openProj(hSa, sa);
      const r = await clientRow(sa);
      await r.locator('button').last().click(); await sa.waitForTimeout(2500);
      await sa.locator('textarea').last().fill('NTF N12 test complete - restoring resting state');
      await sa.locator('button:has-text("Confirm Revocation")').click(); await sa.waitForTimeout(5000);
      await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(3000);
      const state = (await sa.locator('tr:has-text("megaminds+11@")').first().innerText()).replace(/\s+/g, ' ');
      log('client row after revoke', state);
      steps.push({ step: 'CLEANUP revoke client access', ok: /REVOKED/i.test(state), note: state });
    } catch (e) { log('CLEANUP FAILED — revoke client manually', String(e).slice(0, 200)); steps.push({ step: 'CLEANUP revoke client access', ok: false, note: String(e).slice(0, 200) }); }
    fs.writeFileSync(`${OUT}/cd_n12_result${process.env.N12_TAG || ''}.json`, JSON.stringify({ title: TITLE, steps, finalSnapshot: prev }, null, 2));
    for (const r of OBSERVERS) await sess[r]?.close().catch(() => {});
  }
  // Real assertions. Matrix N12 + D18: the recall gives PE and PD one in-app item each; every routine step and every other role gets none.
  const get = (p: string) => steps.find(x => x.step.startsWith(p));
  for (const x of steps) {
    if (x.step.startsWith('S0')) continue; // baseline diff is against an empty snapshot
    expect.soft(x.ok, `${x.step} executed :: ${x.note ?? ''}`.slice(0, 400)).toBe(true);
    if (!x.newItems) continue;
    const want: Record<string, number> = x.step.startsWith('S5') ? { engineer: 1, pd: 1 } : {};
    for (const r of OBSERVERS) expect.soft(x.newItems[r] ?? 0, `${x.step}: new bell items for ${NAME[r]}`).toBe(want[r] ?? 0);
  }
  expect.soft(get('S5'), 'recall step S5 was reached').toBeTruthy();
  expect.soft(get('CLEANUP')?.ok, 'client access revoked again').toBe(true);
});
