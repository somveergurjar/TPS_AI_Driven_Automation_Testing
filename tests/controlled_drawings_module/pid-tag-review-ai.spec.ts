import { test, expect, Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { loginAs } from '../support/loginFlow';
import { rec as logRec, shot, saveJson, flat, sleep } from '../support/scratch';
import { ControlledDrawingsHelpers } from './setup';
import { uniqueFixtureCopy } from '../document_module/setup';

// AI P&ID Tag Review (client ask: review P&ID before release — reused tags, components missing a tag, obvious tagging/numbering
// errors, skipped running numbers, highlight + comment on the PDF and save back on the original).
// Dev feature: drawing page > Issue PDF slot > review chip > "P&ID Tag Review" panel; API /api/pid-tag-review/*.
// Own data only: a NEW System "QA PIDREV nnnnnn" in project 2609-01 with the Rev F Mixing System P&ID as Issue PDF.
// Run (headed so you can watch):
//   SHD=<tmp> npx playwright test tests/controlled_drawings_module/pid-tag-review-ai.spec.ts --project=chromium --workers=1 --retries=0 --headed --reporter=line
// Env: PIDREV_PDF=<path to P&ID PDF> (default: Downloads Rev F), PIDREV_REUSE=1 reuses the system in $SHD/pidrev_state.json.
const rec = (id: string, verdict: string, note: string) => {
  logRec(id, verdict, note);
  expect.soft(['FAIL'], `${id} | ${verdict} | ${note}`).not.toContain(verdict);
};
const SHD = process.env.SHD || '.';
const STATE = path.join(SHD, 'pidrev_state.json');
const PDF = process.env.PIDREV_PDF || 'C:/Users/MT0028/Downloads/TPS-P2501-01-01-New Mixing System PID Rev F 28-01-2026.pdf';
const PID = ENV.testProject.id;
const T6 = String(Date.now()).slice(-6);
const body = async (p: Page) => flat(await p.locator('body').innerText().catch(() => ''));

test.use({ launchOptions: { slowMo: 250 }, viewport: { width: 1600, height: 900 } });

test('AI P&ID Tag Review on a new System + new P&ID', { tag: ['@regression', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(1800000);
  expect(fs.existsSync(PDF), `P&ID PDF not found: ${PDF}`).toBe(true);
  const st: any = process.env.PIDREV_REUSE && fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;

  // ---------- settings (what the AI is told to look for) ----------
  const set = await api.get('/api/pid-review-settings');
  saveJson('pidrev_settings', set.body);
  rec('settings GET /api/pid-review-settings', set.ok ? 'OBSERVE' : 'FAIL', `${set.status} ${set.text.slice(0, 300)}`);
  const prm = await api.get('/api/pid-review-settings/prompts');
  saveJson('pidrev_prompts', prm.body);

  // ---------- 1. new System ----------
  if (!st.R) {
    st.SYS = `QA PIDREV ${T6}`;
    const mk = await api.write('POST', `/api/projects/${PID}/pids`, { title: st.SYS }, 'pid-tag-review: own new system');
    rec('1 create new System', mk.ok ? 'PASS' : 'FAIL', `${mk.status} ${mk.text.slice(0, 200)}`);
    st.R = mk.body?.revisionId; st.system = mk.body?.pidNumber; st.label = mk.body?.revisionNumber;
    saveJson('pidrev_state', st);
  }
  rec('system', 'OBSERVE', `${st.SYS} = ${st.system} rev ${st.R}`);
  // areas drawn on the P&ID (PIDREV_AREAS=none to test a System without areas)
  const AREAS = (process.env.PIDREV_AREAS ?? 'A1,B1,B2,B3,C0,C1,C2,C3,C8,C9').split(',').filter(a => a && a !== 'none');
  if (AREAS.length && !st.areas) {
    for (const code of AREAS) {
      const a = await api.write('POST', `/api/revisions/${st.R}/areas`, { code, name: `QA PIDREV AREA ${code}` }, 'pid-tag-review: area on own system');
      rec(`1b area ${code}`, a.ok ? 'OBSERVE' : 'FAIL', `${a.status} ${a.text.slice(0, 120)}`);
    }
    st.areas = AREAS; saveJson('pidrev_state', st);
  }
  await sa.close();

  // ---------- 2. upload new P&ID on its primary drawing (headed UI) ----------
  const hits: { url: string; status: number; body: string }[] = [];
  page.on('response', async r => {
    if (/pid-tag-review/.test(r.url())) hits.push({ url: `${r.request().method()} ${r.url()}`, status: r.status(), body: (await r.text().catch(() => '')).slice(0, 200000) });
  });
  const h = new ControlledDrawingsHelpers(page);
  await loginAs(page, 'superAdmin');
  await h.openProjectBySearchTerm(ENV.testProject.number); await sleep(2000);
  await page.locator(`text=${st.system}`).first().click(); await sleep(1500);
  await page.getByText(new RegExp(`^${st.system}-R[0-9]+$`)).first().click(); await sleep(3500);
  await page.getByRole('button', { name: 'Open P&ID Drawing' }).first().click(); await sleep(3500);
  await page.locator('text=Overview').first().click().catch(() => {}); await sleep(1500);
  await shot(page, 'pidrev_01_drawing_before', true);
  if (!/\.pdf/i.test(await body(page)) || !st.uploaded) {
    await (await h.issuePdfInput()).setInputFiles(uniqueFixtureCopy(PDF)); await sleep(1000);
    await h.confirmPendingFileUpload(); await sleep(4000);
    st.uploaded = true; saveJson('pidrev_state', st);
  }
  if (!st.dwg) {
    const DWG = path.resolve(__dirname, '../../test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');
    await page.locator('input[type="file"][accept*=".dwg"]').first().setInputFiles(uniqueFixtureCopy(DWG)); await sleep(1000);
    await h.confirmPendingFileUpload().catch(() => {}); await sleep(4000);
    st.dwg = true; saveJson('pidrev_state', st);
  }
  for (let i = 0; i < 60 && /Uploading…|Uploading\.\.\./.test(await body(page)); i++) await sleep(3000);
  await sleep(3000);
  await shot(page, 'pidrev_02_after_upload', true);
  const main = page.locator('main');
  const afterUp = flat(await main.innerText().catch(() => ''));
  const slot = afterUp.match(/ISSUE PDF.{0,200}/)?.[0] ?? '';
  rec('2 P&ID uploaded as Issue PDF', /\.pdf/i.test(slot) && !/Uploading/.test(slot) ? 'PASS' : 'FAIL', slot);

  // ---------- 3. review chip under the Issue PDF slot ----------
  let chipTxt = '';
  for (let i = 0; i < 40; i++) {
    const t = (flat(await main.innerText().catch(() => '')).match(/ISSUE PDF.{0,400}/)?.[0]) ?? '';
    const m = t.match(/.{0,80}(tags?|reused|missing|skipped|Not checked|Checking|review).{0,120}/i);
    if (m) { chipTxt = m[0]; if (!/checking|analy[sz]ing/i.test(m[0])) break; }
    await sleep(5000);
  }
  rec('3 review chip on Issue PDF slot', chipTxt ? 'PASS' : 'FAIL', chipTxt || 'no chip text found');
  await shot(page, 'pidrev_03_chip', true);

  // open the panel: chip is a button inside the Issue PDF slot card
  const chip = main.getByText(/tag errors?|No tag problems|tags? to review|tag problems?|skipped numbers?/i).first();
  rec('3a chip text', 'OBSERVE', flat(await chip.innerText().catch(() => 'not found')));
  await chip.click().catch(() => {});
  const panel = page.locator('h2:has-text("P&ID Tag Review")').first();
  await panel.waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
  rec('3b panel "P&ID Tag Review" opens', await panel.isVisible() ? 'PASS' : 'FAIL', '');
  // wait for the analysis to finish
  const t0 = Date.now();
  await page.getByText(/tags found/i).first().waitFor({ state: 'visible', timeout: 300000 }).catch(() => {});
  rec('3c analysis time on open', 'OBSERVE', `${Math.round((Date.now() - t0) / 1000)} s`);
  await sleep(3000);
  await shot(page, 'pidrev_04_panel', true);
  const panelTxt = await body(page);
  saveJson('pidrev_panel_text', { text: panelTxt, buttons: (await page.locator('button:visible').allInnerTexts()).map(flat).filter(Boolean) });

  // ---------- 4. tiles (number is printed above the label) ----------
  for (const tile of ['Tags found', 'Reused tags', 'Missing tags', 'Skipped numbers', 'Wrong tag format', 'Tag from another area', 'Equipment list']) {
    const m = panelTxt.match(new RegExp(`(\d+|-)\s*${tile}`, 'i'));
    rec(`4 tile ${tile}`, 'OBSERVE', m ? `count=${m[1]}` : 'tile not shown');
  }
  const findingsRows = (await page.locator('table tbody tr').allInnerTexts()).map(flat);
  saveJson('pidrev_findings_rows', findingsRows);
  rec('4b findings table', findingsRows.length ? 'OBSERVE' : 'FAIL', findingsRows.join(' || ').slice(0, 600));

  // tabs
  for (const t of ['Equipment List', 'Running numbers', 'All tags', 'Marked-up PDF', 'Findings']) {
    const tab = page.locator('button:visible').filter({ hasText: new RegExp(`^${t}`) }).first();
    if (await tab.isVisible().catch(() => false)) {
      await tab.click(); await sleep(2500);
      const k = t.replace(/\W+/g, '_').toLowerCase();
      await shot(page, `pidrev_05_tab_${k}`, false);
      saveJson(`pidrev_tab_${k}`, { text: (await body(page)).slice(0, 8000), buttons: (await page.locator('button:visible').allInnerTexts()).map(flat).filter(Boolean) });
      rec(`4c tab ${t}`, 'PASS', 'opened');
    } else rec(`4c tab ${t}`, 'FAIL', 'tab not found');
  }

  // ---------- 5a. Mark OK on one finding, then undo ----------
  const row = page.locator('table tbody tr').filter({ hasText: 'I-02' }).first();
  if (await row.isVisible().catch(() => false)) {
    await row.locator('button').filter({ hasText: /Mark OK/ }).click(); await sleep(1500);
    const c1 = page.locator('button:visible').filter({ hasText: /^(Mark OK|Confirm|Yes|Save)$/ }).last();
    if (await page.locator('[role=dialog], textarea').count()) { await page.locator('textarea').first().fill('QA: ASV71/72 exist inside C8 VC1').catch(() => {}); }
    if (await c1.isVisible().catch(() => false)) await c1.click().catch(() => {});
    await sleep(3000);
    const rt = flat(await row.innerText());
    await shot(page, 'pidrev_06_mark_ok', false);
    const acc = hits.filter(x => /drawing-accepted/.test(x.url));
    rec('5a Mark OK (I-02)', acc.some(x => x.status < 300) ? 'PASS' : 'FAIL', `row="${rt}" api=${acc.map(x => `${x.url.split('/api/')[1]} ${x.status}`).join(',')}`);
    const undo = row.locator('button').filter({ hasText: /undo|OK|✓/i }).first();
    if (await undo.isVisible().catch(() => false)) {
      await undo.click(); await sleep(1500);
      const c2 = page.locator('button:visible').filter({ hasText: /^(Undo|Confirm|Yes|Remove)$/ }).last();
      if (await c2.isVisible().catch(() => false)) await c2.click().catch(() => {});
      await sleep(3000);
      rec('5b undo OK (I-02)', /Mark OK/.test(flat(await row.innerText())) ? 'PASS' : 'OBSERVE', flat(await row.innerText()));
    }
  }

  // ---------- 5c. AI check "Run again" ----------
  const aiRun = page.locator('button:visible').filter({ hasText: /^Run again$|^Run AI check$|^Run check$/ }).first();
  if (await aiRun.isVisible().catch(() => false)) {
    const before = hits.length;
    await aiRun.click(); await sleep(2000);
    const c3 = page.locator('button:visible').filter({ hasText: /^(Run|Run check|Continue|Yes|Confirm)$/ }).last();
    if (await c3.isVisible().catch(() => false)) await c3.click().catch(() => {});
    for (let i = 0; i < 60; i++) { await sleep(5000); if (!/Checking|running|Running/.test(await body(page))) break; }
    await shot(page, 'pidrev_07_ai_rerun', false);
    const ai = hits.slice(before).filter(x => /ai-missing-tags/.test(x.url));
    const line = (await body(page)).match(/AI check.{0,200}/)?.[0] ?? '';
    rec('5c AI check run again', ai.some(x => x.status < 300) ? 'PASS' : 'FAIL', `${ai.map(x => `${x.status} ${x.body.slice(0, 150)}`).join(' | ')} || ${line}`);
  } else rec('5c AI check run again', 'FAIL', 'Run again not found');

  // to the Marked-up PDF tab for saving
  await page.locator('button:visible').filter({ hasText: /^Marked-up PDF/ }).first().click().catch(() => {}); await sleep(2500);
  const pane = page.locator('body');

  // ---------- 6. save highlights/comments back on the original ----------
  const saveBtn = pane.locator('button:visible').filter({ hasText: /save/i }).first();
  if (await saveBtn.isVisible().catch(() => false)) {
    const lbl = flat(await saveBtn.innerText());
    await saveBtn.click(); await sleep(1500);
    const conf = page.locator('[role=dialog] button:visible, .fixed button:visible').filter({ hasText: /^(Save|Confirm|Yes|Continue)/i }).last();
    if (await conf.isVisible().catch(() => false)) await conf.click();
    await sleep(8000);
    await shot(page, 'pidrev_07_after_save', true);
    const sv = hits.filter(x => /save-to-drawing/.test(x.url));
    rec('6 save on original', sv.some(x => x.status < 300) ? 'PASS' : 'FAIL', `button "${lbl}" -> ${sv.map(x => `${x.status} ${x.body.slice(0, 200)}`).join(' | ') || 'no save-to-drawing call'}`);
  } else rec('6 save on original', 'FAIL', 'no Save button in panel');

  // full findings straight from the API (same call the panel makes)
  const drId = Number(hits.map(x => x.url.match(/drawing-summary\/(\d+)/)?.[1]).find(Boolean));
  if (drId) {
    const sa2 = await apiAs(browser, 'superAdmin');
    const full = await sa2.api.write('POST', `/api/pid-tag-review/analyze-drawing/${drId}`, {}, 'pid-tag-review: read findings of own drawing');
    saveJson('pidrev_analyze', full.body);
    const f = (full.body?.findings ?? []) as any[];
    const by = f.reduce((a: any, x: any) => { a[x.type ?? x.kind ?? '?'] = (a[x.type ?? x.kind ?? '?'] ?? 0) + 1; return a; }, {});
    rec('7 analyze-drawing findings', full.ok ? 'OBSERVE' : 'FAIL', `${full.status} tags=${full.body?.tags?.length ?? '?'} findings=${f.length} ${JSON.stringify(by)}`);
    const sum = await sa2.api.get(`/api/pid-tag-review/drawing-summary/${drId}`);
    rec('7b drawing-summary', 'OBSERVE', sum.text.slice(0, 500));
    await sa2.close();
  }
  saveJson('pidrev_api', hits);
  saveJson('pidrev_state', st);
  const errs = hits.filter(x => x.status >= 400);
  rec('API errors on /pid-tag-review', errs.length ? 'FAIL' : 'PASS', errs.map(x => `${x.status} ${x.url}`).join(' | '));
  console.log(`PIDREV-VERDICT | system ${st.system} | calls ${hits.length} | errors ${errs.length}`);
});
