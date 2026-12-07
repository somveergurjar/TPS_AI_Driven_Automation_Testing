// Controlled Drawings × in-app notifications — functional + negative suite. Project 2609-01 ONLY. Bell (in-app) only; no email checks.
//
// Sessions stay open for the whole run: Super Admin, Engineer (= Project Engineer), KYLE CHAPS (= Project Director), Affiliate,
// Client (UAT NAMETEST) and External (EPC). After every step every bell is read through the API and diffed against the previous snapshot,
// and each step has an EXPECTED recipient set that is checked automatically (PASS / FAIL / OBSERVE).
// The client's 2609-01 access is granted first and ALWAYS revoked at the end. Output: console "NTF3 |", $SHD/cd_suite_result.json, screenshots.
import { test, expect, Page, Browser } from '@playwright/test';
import fs from 'fs';
import { ControlledDrawingsHelpers, SELECTORS, FIXTURES } from '../controlled_drawings_module/setup';
import { uniqueFixtureCopy } from '../document_module/setup';
import { API, BELL, PANEL_TITLE, RoleKey, TEST_PROJECT, openRoleSession, getNotifications, getUnreadCount } from './helpers';

const OUT = process.env.SHD || '.';
const SEED = Date.now().toString().slice(-6);
const OBS: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'affiliate', 'clientAdmin', 'epc'];
const SHORT: Record<string, string> = { superAdmin: 'SA', engineer: 'PE', pd: 'PD', affiliate: 'AFF', clientAdmin: 'CLI', epc: 'EXT' };
const log = (k: string, v: unknown) => console.log(`NTF3 | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const ls = async (p: Page) => (await p.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);

type Item = { notificationId: number; type: string; message: string; entityId: number; isRead: boolean };
type Snap = Record<string, { unread: number | null; items: Item[] }>;
type Expect = Partial<Record<'SA' | 'PE' | 'PD' | 'AFF' | 'CLI' | 'EXT', number>> | 'OBSERVE';
const results: Array<Record<string, unknown>> = [];
const T = (n: string) => `NTF ${n} ${SEED}`;

test('CD notifications — functional + negative suite (in-app)', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(3_600_000);
  const sess: Partial<Record<RoleKey, { page: Page; token: string; close: () => Promise<void> }>> = {};
  for (const r of OBS) { const s = await openRoleSession(browser as Browser, r); sess[r] = { page: s.page, token: s.token, close: () => s.context.close() }; }
  const sa = sess.superAdmin!.page, eng = sess.engineer!.page, cli = sess.clientAdmin!.page;
  const hSa = new ControlledDrawingsHelpers(sa), hEng = new ControlledDrawingsHelpers(eng), hCli = new ControlledDrawingsHelpers(cli);
  for (const p of [sa, eng, cli]) p.setDefaultTimeout(40000);

  const snapshot = async (): Promise<Snap> => {
    const s: Snap = {};
    for (const r of OBS) {
      const l = await getNotifications(request, sess[r]!.token, '?pageSize=100');
      s[r] = { unread: (await getUnreadCount(request, sess[r]!.token)).count, items: (l.body?.items ?? []) as unknown as Item[] };
    }
    return s;
  };
  let prev: Snap = {};
  const checkpoint = async (id: string, what: string, expect: Expect, note = '') => {
    const now = await snapshot();
    const got: Record<string, number> = {}; const fresh: Record<string, string[]> = {};
    for (const r of OBS) {
      const old = new Set((prev[r]?.items ?? []).map(i => i.notificationId));
      const added = now[r].items.filter(i => !old.has(i.notificationId));
      got[SHORT[r]] = added.length; if (added.length) fresh[SHORT[r]] = added.map(i => `${i.type}: ${i.message}`);
    }
    let verdict = 'OBSERVE';
    if (expect !== 'OBSERVE') {
      const want = { SA: 0, PE: 0, PD: 0, AFF: 0, CLI: 0, EXT: 0, ...expect } as Record<string, number>;
      verdict = Object.keys(want).every(k => got[k] === want[k]) ? 'PASS' : 'FAIL';
    }
    results.push({ id, what, verdict, expect, got, fresh, note });
    log(`${verdict} ${id}`, { what, expect, got, fresh, note });
    prev = now;
    return { got, fresh, now };
  };
  const record = (id: string, what: string, verdict: string, note: string) => { results.push({ id, what, verdict, note }); log(`${verdict} ${id}`, { what, note }); };

  const openProj = async (h: ControlledDrawingsHelpers, p: Page) => {
    // recover from a dialog left open by a failed step
    await p.keyboard.press('Escape').catch(() => {});
    for (const name of ['Cancel', 'Close']) { const b = p.getByRole('button', { name, exact: true }).first(); if (await b.isVisible().catch(() => false)) await b.click({ timeout: 2000 }).catch(() => {}); }
    await p.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
    await p.waitForTimeout(2500);
    await h.openProjectBySearchTerm(TEST_PROJECT.number);
  };
  const openReview = async (h: ControlledDrawingsHelpers, p: Page, title: string) => {
    await openProj(h, p); await h.openApprovalRegisterTab();
    await p.getByRole('button', { name: 'All', exact: true }).first().click().catch(() => {}); await p.waitForTimeout(1500);
    await p.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title);
    await p.locator('text=/^Loading\\.\\.\\.$/').first().waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const row = p.locator(`tr:has-text("${title}")`).filter({ hasNotText: /AWAITING FILE/ }).first();
    await row.waitFor({ state: 'visible', timeout: 40000 });
    await row.locator('a, button, [role="button"]').last().click();
    await p.locator('text=TPS Status').first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2500);
  };
  const buttons = async (p: Page) => (await p.locator('main button:visible').allInnerTexts()).map(x => x.trim()).filter(Boolean);
  const clientRow = async (p: Page) => {
    await p.getByRole('button', { name: 'Edit Project', exact: true }).click();
    await p.locator('text=User Access').first().click();
    await p.locator('text=3. USER ACCESS').first().waitFor({ state: 'visible', timeout: 40000 });
    await p.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await p.waitForTimeout(2500);
    const r = p.locator('tr:has-text("megaminds+11@")').first(); await r.waitFor({ state: 'visible', timeout: 90000 }); return r;
  };

  /** Engineer creates a Route A Component GA/3D drawing, uploads files, clicks TPS Release; optionally Super Admin overrides the hold. */
  const makeDrawing = async (title: string, override: boolean) => {
    await openProj(hEng, eng); await hEng.openProjectDrawingsTab();
    await eng.locator(SELECTORS.addDrawingButton).first().click();
    await eng.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 40000 });
    await eng.fill(SELECTORS.drawingTitleInput, title);
    const typeSel = eng.locator('select').first();
    const label = (await typeSel.locator('option').allInnerTexts()).find(o => /component/i.test(o))!;
    await typeSel.selectOption({ label }); await eng.waitForTimeout(600);
    await eng.locator('select').nth(1).selectOption({ label: 'General' }).catch(() => eng.locator('select').nth(1).selectOption({ index: 1 }).catch(() => {})); await eng.waitForTimeout(600);
    try { await eng.locator('text=Client Approval Required').last().locator('xpath=following::button[1]').click({ timeout: 15000 }); }
    catch (e) { await eng.screenshot({ path: `${OUT}/s_make_fail_${SEED}.png`, fullPage: true }).catch(() => {}); log('create form text', (await eng.locator('[role="dialog"], .fixed.inset-0').last().innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 30)); throw e; }
    await eng.waitForTimeout(600);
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
    if (override) {
      await openReview(hSa, sa, title);
      await sa.locator('button:has-text("Override - Release Now"), button:has-text("Override – Release Now")').first().click(); await sa.waitForTimeout(800);
      const rf = sa.locator('textarea, input[type="text"]').last();
      if (await rf.isVisible().catch(() => false)) await rf.fill('NTF suite release');
      await sa.locator('button:has-text("Confirm Override")').first().click(); await sa.waitForTimeout(4500);
    }
  };

  /** Client opens the drawing's approval review and approves / rejects. */
  const clientDecide = async (title: string, action: 'approve' | 'reject') => {
    await openProj(hCli, cli);
    await cli.locator('text=PROJECT OVERALL').first().click(); await cli.waitForTimeout(4000);
    await cli.getByText('Drawings', { exact: true }).first().click(); await cli.waitForTimeout(2500);
    await cli.locator('th:has-text("Title") input[placeholder="Filter..."]').first().fill(title);
    await cli.locator('text=/^Loading\\.\\.\\.$/').first().waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
    await cli.waitForTimeout(3000);
    await cli.locator('tbody tr').filter({ hasText: title }).first().getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click(); await cli.waitForTimeout(3500);
    await cli.locator('text=Approval Details').first().click(); await cli.waitForTimeout(2000);
    await cli.locator('button:has-text("Open Approval Review")').first().click(); await cli.waitForTimeout(5000);
    log(`client review buttons (${action})`, await buttons(cli));
    await cli.locator('label, div[role=radio], button, div').filter({ hasText: action === 'approve' ? /^\s*approved\s*$/i : /^\s*rejected\s*$/i }).last().click();
    await cli.waitForTimeout(1500);
    const ta = cli.locator('textarea:visible').first(); if (await ta.isVisible().catch(() => false)) await ta.fill(`NTF suite ${action}`);
    if (action === 'reject') await cli.getByText('Technical correction required').first().click().catch(() => {});
    await cli.getByText('I acknowledge this decision cannot be edited after submission.').click().catch(() => {});
    await cli.screenshot({ path: `${OUT}/s_client_${action}_form.png`, fullPage: true });
    await cli.getByText('Record Response', { exact: true }).first().click(); await cli.waitForTimeout(6000);
    log(`client after ${action}`, (await ls(cli)).filter(l => /approved|rejected|response|error|required/i.test(l)).slice(0, 6));
  };

  /** Super Admin: Record Decision Received Outside LiveAccess. submit=false stops after filling (for validation negatives). */
  const recordOutside = async (title: string, decision: 'Approved' | 'Rejected', channel: RegExp, opts: { submit: boolean; rep?: string; file?: boolean }) => {
    await openReview(hSa, sa, title);
    await sa.locator('button:has-text("Record Decision Received Outside LiveAccess")').first().click(); await sa.waitForTimeout(2000);
    if (decision === 'Rejected') await sa.getByText('Rejected', { exact: true }).last().click().catch(() => {});
    if (opts.rep !== '') await sa.getByPlaceholder('Client representative').fill(opts.rep ?? 'NTF Representative');
    const d = sa.locator('input[type="date"]:visible').first();
    if (await d.count()) await d.fill('2026-10-22'); else { await sa.mouse.click(780, 260); await sa.waitForTimeout(400); await sa.keyboard.type('22102026'); }
    const sel = sa.locator('select', { hasText: 'Select response channel' });
    const chOpts = await sel.locator('option').allInnerTexts(); log('channel options', chOpts);
    const chLabel = chOpts.find(o => channel.test(o)); if (chLabel) await sel.selectOption({ label: chLabel });
    await sa.getByPlaceholder('Summarize what was discussed').fill(`NTF suite ${decision} recorded outside`).catch(() => {});
    if (decision === 'Rejected') for (const t of await sa.locator('textarea:visible').all()) if (!(await t.inputValue().catch(() => ''))) await t.fill('NTF suite reason').catch(() => {});
    if (opts.file) { await sa.locator('input[type=file]').first().setInputFiles(uniqueFixtureCopy(FIXTURES.issuePdf)); await sa.waitForTimeout(1500); }
    await sa.screenshot({ path: `${OUT}/s_outside_${decision}_${opts.submit ? 'submit' : 'invalid'}.png`, fullPage: true });
    const btn = sa.getByRole('button', { name: 'Record Decision', exact: true });
    const enabled = await btn.isEnabled().catch(() => false);
    log(`record decision button enabled (${decision}, submit=${opts.submit})`, enabled);
    if (opts.submit) { await btn.click().catch(() => {}); await sa.waitForTimeout(6000); log('after record', (await ls(sa)).filter(l => /decision|approved|rejected|error|required|invalid/i.test(l)).slice(0, 8)); }
    return enabled;
  };

  const skipApprove = !!process.env.CD_SKIP_APPROVE, skipReject = !!process.env.CD_SKIP_REJECT;
  /** Real assertions over the recorded verdicts. OBSERVE = rule not decided by the client (N12-02 notify cleared, N13-NEG-01/03, ROL-07): annotated only. */
  const assertResults = (required: string[]) => {
    for (const r of results) {
      const v = String(r.verdict);
      if (v.startsWith('OBSERVE')) test.info().annotations.push({ type: 'observe (client rule open)', description: `${r.id}: ${r.what}` });
      expect.soft(v, `${r.id} ${r.what} :: ${JSON.stringify(r.got ?? r.note ?? '').slice(0, 500)}`).toMatch(/^(PASS|OBSERVE|SKIP)/);
    }
    for (const id of required) expect.soft(results.some(r => r.id === id), `${id} must have been recorded`).toBe(true);
  };
  let clientGranted = false;
  try {
    prev = await snapshot();
    log('baseline', Object.fromEntries(OBS.map(r => [SHORT[r], { unread: prev[r].unread, items: prev[r].items.length }])));

    // ── grant client access (Route A needs an eligible approver) ──
    await openProj(hSa, sa);
    const row = await clientRow(sa);
    if (/REVOKED/i.test(await row.innerText())) {
      await row.locator('button').first().click();
      await sa.locator('text=/EDIT PROJECT ACCESS|SET ACCESS/i').first().waitFor({ state: 'visible', timeout: 40000 });
      const eligible = sa.locator('input[type="checkbox"]').first(); if (!(await eligible.isChecked().catch(() => true))) await eligible.check({ force: true }).catch(() => {});
      await sa.locator('button:has-text("Save Changes"), button:has-text("Save")').last().click(); await sa.waitForTimeout(3500);
      const sp = sa.locator('button:has-text("Save Project")').first(); if (await sp.isVisible().catch(() => false)) { await sp.click(); await sa.waitForTimeout(2500); }
    }
    await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(2500);
    clientGranted = !/REVOKED/i.test(await sa.locator('tr:has-text("megaminds+11@")').first().innerText());
    await checkpoint('G0', 'Grant client access (N4 = email only)', {}, `granted=${clientGranted}`);

    // ── D1/D2: client approves / rejects (N9) ──
    const D1 = T('N9 approve'), D2 = T('N9 reject'), D3 = T('N13 approved'), D4 = T('N13 rejected'), D5 = T('N12 notify cleared'), D6 = T('hold negatives');
    const SKIP_APPROVE = !!process.env.CD_SKIP_APPROVE, SKIP_REJECT = !!process.env.CD_SKIP_REJECT;
    for (const [t, ov] of ((SKIP_APPROVE ? (SKIP_REJECT ? [] : [[D2, true]]) : [[D1, true], [D2, true]])) as Array<[string, boolean]>) {
      try { await makeDrawing(t, ov); await checkpoint(`S-${t.split(' ')[2]}`, `Create + upload + TPS release + override (${t}) — routine/N8 is email only`, {}); }
      catch (e) { await sa.screenshot({ path: `${OUT}/s_fail_make.png`, fullPage: true }).catch(() => {}); record('MAKE', t, 'ERROR', String(e).slice(0, 200)); }
    }
    if (!SKIP_APPROVE) try { await clientDecide(D1, 'approve'); await checkpoint('N9-01', 'Client APPROVES a released drawing → PE and PD in-app', { PE: 1, PD: 1 }); } catch (e) { record('N9-01', 'client approve', 'ERROR', String(e).slice(0, 200)); }
    if (!SKIP_REJECT) try { await clientDecide(D2, 'reject'); await checkpoint('N9-02', 'Client REJECTS with a reason → PE and PD in-app', { PE: 1, PD: 1 }); } catch (e) { record('N9-02', 'client reject', 'ERROR', String(e).slice(0, 200)); }

    // CD_ONLY_N9=1: stop after the two client decisions (Point 144f check). The finally block still revokes the client.
    if (process.env.CD_ONLY_N9) { assertResults(['G0', ...(skipApprove ? [] : ['N9-01']), ...(skipReject ? [] : ['N9-02'])]); return; }

    // ── negatives after a decision: no Recall / no second decision offered; nothing sent ──
    if (!SKIP_APPROVE) try {
      await openReview(hSa, sa, D1); const b = await buttons(sa);
      record('N12-NEG-01', 'Recall offered on an already APPROVED drawing', b.some(x => /Recall From Client Review/i.test(x)) ? 'FAIL' : 'PASS', JSON.stringify(b));
      record('N13-NEG-01', 'Record Decision Outside offered after the client already decided', b.some(x => /Record Decision Received Outside/i.test(x)) ? 'OBSERVE' : 'PASS', JSON.stringify(b));
      await checkpoint('N12-NEG-01b', 'Viewing the review page of a decided drawing (routine) → nothing', {});
    } catch (e) { record('N12-NEG-01', 'recall on approved', 'ERROR', String(e).slice(0, 200)); }

    // ── D3 / D4: N13 Record Decision Received Outside LiveAccess ──
    try { await makeDrawing(D3, true); await checkpoint('S-D3', `Create + release (${D3}) — silent`, {}); } catch (e) { record('MAKE', D3, 'ERROR', String(e).slice(0, 200)); }
    try {
      const en = await recordOutside(D3, 'Approved', /email/i, { submit: false, rep: '', file: false });
      record('N13-NEG-02', 'Record decision with NO client representative / no file (Email channel) can be submitted', en ? 'FAIL' : 'PASS', `button enabled=${en}`);
      await sa.keyboard.press('Escape').catch(() => {});
      await checkpoint('N13-NEG-02b', 'Invalid decision form left unsubmitted → nothing', {});
    } catch (e) { record('N13-NEG-02', 'invalid record decision', 'ERROR', String(e).slice(0, 200)); }
    try { await recordOutside(D3, 'Approved', /email/i, { submit: true, file: true }); await checkpoint('N13-01', 'Record decision OUTSIDE = Approved → PE and PD in-app', { PE: 1, PD: 1 }); } catch (e) { record('N13-01', 'record approved', 'ERROR', String(e).slice(0, 200)); }
    try { await makeDrawing(D4, true); await checkpoint('S-D4', `Create + release (${D4}) — silent`, {}); await recordOutside(D4, 'Rejected', /meeting|phone|person/i, { submit: true, file: false }); await checkpoint('N13-02', 'Record decision OUTSIDE = Rejected (Meeting, no file) → PE and PD in-app', { PE: 1, PD: 1 }); } catch (e) { record('N13-02', 'record rejected', 'ERROR', String(e).slice(0, 200)); }

    // ── D5: recall with the "notify" tickbox CLEARED ──
    try {
      await makeDrawing(D5, true); await checkpoint('S-D5', `Create + release (${D5}) — silent`, {});
      await openReview(hSa, sa, D5);
      await sa.locator('button:has-text("Recall From Client Review")').first().click(); await sa.waitForTimeout(1500);
      const dlg = sa.locator('[role="dialog"], .fixed.inset-0').last();
      const cb = dlg.locator('input[type="checkbox"]').first(); if (await cb.isChecked().catch(() => false)) await cb.uncheck({ force: true });
      log('notify checkbox now', await cb.isChecked().catch(() => 'n/a'));
      await dlg.locator('textarea').first().fill('NTF suite recall, notify cleared');
      await dlg.locator('button:has-text("Confirm Recall")').first().click(); await sa.waitForTimeout(5500);
      await checkpoint('N12-02', 'Recall with "notify authorised plant users" CLEARED → does PE/PD still get the in-app item? (client rule open)', 'OBSERVE');
    } catch (e) { record('N12-02', 'recall notify cleared', 'ERROR', String(e).slice(0, 200)); }

    // ── D6: negatives during the 6-hour hold ──
    try {
      await makeDrawing(D6, false); await checkpoint('S-D6', `Create + TPS release only, hold running (${D6}) — silent`, {});
      await openReview(hSa, sa, D6); const b = await buttons(sa);
      record('N12-NEG-02', 'Recall offered during the 6-hour hold', b.some(x => /Recall From Client Review/i.test(x)) ? 'FAIL' : 'PASS', JSON.stringify(b));
      record('N13-NEG-03', 'Record Decision Outside offered during the hold (before release)', b.some(x => /Record Decision Received Outside/i.test(x)) ? 'OBSERVE' : 'PASS', JSON.stringify(b));
      await sa.locator('button:has-text("Reverse Approval")').first().click(); await sa.waitForTimeout(1200);
      const rf = sa.locator('textarea, input[type="text"]').last(); if (await rf.isVisible().catch(() => false)) await rf.fill('NTF suite reverse');
      await sa.locator('button:has-text("Confirm"), button:has-text("Reverse")').last().click().catch(() => {}); await sa.waitForTimeout(4500);
      await checkpoint('RTN-01', 'Reverse Approval inside the hold (routine) → nothing', {});
    } catch (e) { record('N12-NEG-02', 'hold negatives', 'ERROR', String(e).slice(0, 200)); }

    // ── bell functional checks (UI) for PE and PD ──
    const fin = await snapshot();
    for (const r of ['engineer', 'pd'] as RoleKey[]) {
      const p = sess[r]!.page, items = fin[r].items;
      try {
        await p.keyboard.press('Escape').catch(() => {}); await p.locator(BELL).first().click(); await p.waitForTimeout(2000);
        const txt = await p.evaluate(() => {
          const h = Array.from(document.querySelectorAll('*')).find(e => /^notifications$/i.test((e.textContent || '').trim()) && e.children.length === 0);
          let n: Element | null = h || null; for (let i = 0; i < 4 && n && n.parentElement; i++) n = n.parentElement; return (n as HTMLElement | null)?.innerText ?? '';
        });
        await p.screenshot({ path: `${OUT}/s_bell_${SHORT[r]}.png` });
        const lines = txt.split('\n').filter(Boolean);
        const shown = lines.filter(l => /was |has |recalled|approved|rejected|decision/i.test(l) && !/GMT/.test(l));
        const order = items.map(i => i.notificationId); const sorted = [...order].sort((a, b) => b - a);
        record(`BELL-${SHORT[r]}-01`, 'API items are newest-first', JSON.stringify(order) === JSON.stringify(sorted) ? 'PASS' : 'FAIL', JSON.stringify(order));
        record(`BELL-${SHORT[r]}-02`, 'Panel shows every item (up to 10 per page)', shown.length === Math.min(items.length, 10) ? 'PASS' : 'FAIL', `panel=${shown.length} api=${items.length}`);
        record(`BELL-${SHORT[r]}-03`, 'Unread count equals the number of unread API items', fin[r].unread === items.filter(i => !i.isRead).length ? 'PASS' : 'FAIL', `unread=${fin[r].unread} items unread=${items.filter(i => !i.isRead).length}`);
        record(`BELL-${SHORT[r]}-04`, 'Every item references a drawing number and has a timestamp', items.every(i => /2609-01-[A-Z]+\d+-R\d+/.test(i.message)) && lines.filter(l => /GMT\+8/.test(l)).length >= Math.min(items.length, 10) ? 'PASS' : 'FAIL', items.slice(0, 3).map(i => i.message).join(' | '));
        // click the newest unread item
        const first = items.find(i => !i.isRead);
        if (first) {
          const urlBefore = p.url();
          await p.getByText(first.message, { exact: false }).first().click(); await p.waitForTimeout(4000);
          const after = await getNotifications(request, sess[r]!.token, '?pageSize=100');
          const it = (after.body!.items as unknown as Item[]).find(i => i.notificationId === first.notificationId)!;
          record(`BELL-${SHORT[r]}-05`, 'Click an unread item → opens that drawing and marks it read', /drawing\?id=\d+/.test(p.url()) && p.url().includes(String(first.entityId)) && it.isRead ? 'PASS' : 'FAIL', `${urlBefore} → ${p.url()}, isRead=${it.isRead}`);
          record(`BELL-${SHORT[r]}-06`, 'Badge goes down by exactly one', (await getUnreadCount(request, sess[r]!.token)).count === (fin[r].unread! - 1) ? 'PASS' : 'FAIL', `${fin[r].unread} → ${(await getUnreadCount(request, sess[r]!.token)).count}`);
        } else record(`BELL-${SHORT[r]}-05`, 'Click an unread item', 'SKIP', 'no unread item');
      } catch (e) { record(`BELL-${SHORT[r]}`, 'bell UI checks', 'ERROR', String(e).slice(0, 200)); }
    }
    for (const r of ['superAdmin', 'affiliate', 'clientAdmin', 'epc'] as RoleKey[])
      record(`BELL-${SHORT[r]}-00`, 'Not a recipient: bell stays empty for the whole run', fin[r].items.length === (prev[r]?.items.length ?? 0) && fin[r].items.length === 0 ? 'PASS' : 'FAIL', `items=${fin[r].items.length} unread=${fin[r].unread}`);
  } finally {
    // ── always restore the client's resting state: REVOKED ──
    if (clientGranted) try {
      await openProj(hSa, sa); const r = await clientRow(sa);
      await r.locator('button').last().click(); await sa.waitForTimeout(2500);
      await sa.locator('textarea').last().fill('NTF suite complete - restoring resting state');
      await sa.locator('button:has-text("Confirm Revocation")').click(); await sa.waitForTimeout(5000);
      await sa.locator('input[placeholder="Filter..."]').first().fill('megaminds+11@'); await sa.waitForTimeout(3000);
      const st = (await sa.locator('tr:has-text("megaminds+11@")').first().innerText()).replace(/\s+/g, ' ');
      record('CLEANUP', 'Client access restored to REVOKED', /REVOKED/i.test(st) ? 'PASS' : 'FAIL', st);
    } catch (e) { record('CLEANUP', 'revoke client — DO IT MANUALLY', 'FAIL', String(e).slice(0, 200)); }

    // ── access control on the deep link of a notification (after revoke): client (revoked) and external must not see the drawing ──
    try {
      const pe = (await getNotifications(request, sess.engineer!.token, '?pageSize=100')).body!.items as unknown as Item[];
      const target = pe.find(i => /recalled/.test(i.message)) ?? pe[0];
      if (target) for (const r of ['clientAdmin', 'epc'] as RoleKey[]) {
        const p = sess[r]!.page;
        await p.goto(`/liveaccess/drawing?id=${target.entityId}&context=approval`, { waitUntil: 'domcontentloaded' }).catch(() => {});
        await p.waitForTimeout(6000);
        const body = (await ls(p)).join(' | ');
        await p.screenshot({ path: `${OUT}/s_deeplink_${SHORT[r]}.png` });
        const leaked = /NTF .*(recall|approve|reject|notify|hold)/i.test(body) || /RECALLED - NOT FOR USE/i.test(body);
        const bounced = /Continue to Verification/i.test(body);
        record(`SEC-LINK-${SHORT[r]}`, `${SHORT[r]} opens a notification link (drawing id ${target.entityId}) they should not see`, bounced ? 'INCONCLUSIVE (bounced to login)' : leaked ? (r === 'epc' ? 'OBSERVE (ROL-07: external has project access and sees TPS-internal approval details)' : 'FAIL') : 'PASS', body.slice(0, 220));
      }
    } catch (e) { record('SEC-LINK', 'deep link', 'ERROR', String(e).slice(0, 200)); }
    fs.writeFileSync(`${OUT}/cd_suite_result.json`, JSON.stringify(results, null, 2));
    for (const r of OBS) await sess[r]?.close().catch(() => {});
  }
  assertResults(['G0', ...(skipApprove ? [] : ['N9-01', 'N12-NEG-01']), ...(skipReject ? [] : ['N9-02']), 'N13-01', 'N13-02', 'N12-NEG-02', 'RTN-01', 'BELL-PE-03', 'BELL-PD-03', 'CLEANUP']);
  expect.soft(clientGranted, 'client access was granted for the run').toBe(true);
});
