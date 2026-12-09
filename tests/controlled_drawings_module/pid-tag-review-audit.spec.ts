import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { loginAs } from '../support/loginFlow';
import { rec as logRec, shot, saveJson, flat, sleep } from '../support/scratch';
import { ControlledDrawingsHelpers } from './setup';

// AI P&ID Tag Review: are its actions audited? Does Mark OK / Undo / AI Run again / Save on original leave a trace in
// the master Audit Log (/api/auditlog + Audit Log page) or in the drawing's own Revision History / Approval Details?
// Uses the System made by pid-tag-review-ai.spec.ts ($SHD/pidrev_state.json, or PIDREV_SYSTEM=2609-01-P81).
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/pid-tag-review-audit.spec.ts --project=chromium --workers=1 --retries=0 --headed --reporter=line
const rec = (id: string, verdict: string, note: string) => { logRec(id, verdict, note); expect.soft(['FAIL'], `${id} | ${verdict} | ${note}`).not.toContain(verdict); };
const SHD = process.env.SHD || '.';
const st: any = fs.existsSync(path.join(SHD, 'pidrev_state.json')) ? JSON.parse(fs.readFileSync(path.join(SHD, 'pidrev_state.json'), 'utf8')) : {};
const SYSTEM = process.env.PIDREV_SYSTEM || st.system || '2609-01-P81';
const body = async (p: any) => flat(await p.locator('body').innerText().catch(() => ''));

test.use({ launchOptions: { slowMo: 250 }, viewport: { width: 1600, height: 900 } });

test('AI P&ID Tag Review actions are audited', { tag: ['@regression', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(1200000);
  const today = new Date().toISOString().slice(0, 10);
  const startIso = new Date().toISOString();
  const sa = await apiAs(browser, 'superAdmin');
  const allAudit = async () => {
    const out: any[] = []; let lastId = 0;
    for (let i = 0; i < 30; i++) {
      const r = await sa.api.get('/api/auditlog', { fromDate: today, toDate: today, lastId, pageSize: 200 });
      const items = (r.body?.items ?? r.body ?? []) as any[]; out.push(...items);
      if (items.length < 200) break; lastId = items[items.length - 1]?.id ?? 0; if (!lastId) break;
    }
    return out;
  };
  const before = await allAudit();
  saveJson('pidaud_before', before.slice(0, 50));
  rec('audit API reachable', before ? 'OBSERVE' : 'FAIL', `${before.length} entries today`);

  // ---------- actions in the panel ----------
  const hits: string[] = [];
  page.on('response', r => { if (/pid-tag-review/.test(r.url()) && r.request().method() !== 'GET') hits.push(`${r.request().method()} ${r.url().split('/api/')[1]} ${r.status()}`); });
  const h = new ControlledDrawingsHelpers(page);
  await loginAs(page, 'superAdmin');
  await h.openProjectBySearchTerm(ENV.testProject.number); await sleep(2000);
  await page.locator(`text=${SYSTEM}`).first().click(); await sleep(1500);
  await page.getByText(new RegExp(`^${SYSTEM}-R[0-9]+$`)).first().click(); await sleep(3500);
  await page.getByRole('button', { name: 'Open P&ID Drawing' }).first().click(); await sleep(3500);
  const drawingUrl = page.url();
  await page.locator('main').getByText(/tag errors?|No tag problems|tags? to review|tag problems?/i).first().click();
  await page.getByText(/tags found/i).first().waitFor({ state: 'visible', timeout: 300000 });
  await sleep(1500);
  const row = page.locator('table tbody tr').filter({ hasText: 'I-02' }).first();
  await row.locator('button').filter({ hasText: /Mark OK/ }).click(); await sleep(3000);
  await shot(page, 'pidaud_01_marked_ok', false);
  await row.locator('button').filter({ hasText: /undo/i }).first().click().catch(() => {}); await sleep(3000);
  const aiRun = page.locator('button:visible').filter({ hasText: /^Run again$/ }).first();
  if (await aiRun.isVisible().catch(() => false)) { await aiRun.click(); await sleep(2000); const c = page.locator('button:visible').filter({ hasText: /^(Run|Run check|Continue|Yes|Confirm)$/ }).last(); if (await c.isVisible().catch(() => false)) await c.click(); }
  for (let i = 0; i < 40; i++) { await sleep(4000); if (!/Checking|Running/.test(await body(page))) break; }
  await shot(page, 'pidaud_ev_tiles_findings', false);
  await page.locator('button:visible').filter({ hasText: /^Running numbers/ }).first().click(); await sleep(1500);
  await page.locator('button:visible').filter({ hasText: /^With skipped numbers/ }).first().click(); await sleep(1500);
  await shot(page, 'pidaud_ev_running_skipped', false);
  await page.locator('button:visible').filter({ hasText: /^Findings/ }).first().click(); await sleep(1000);
  rec('actions done', hits.length ? 'OBSERVE' : 'FAIL', hits.join(' | '));
  await page.locator('button[title="Close"]').first().click().catch(() => {}); await sleep(1500);

  // ---------- master Audit Log (API) ----------
  await sleep(5000);
  const after = await allAudit();
  const newer = after.filter(a => !before.some(b => b.id === a.id));
  saveJson('pidaud_new_entries', newer);
  const rel = after.filter(a => /pid.?tag|tag review|PHE70|ASV|ABV21|accepted|marked.?up|clean copy|P81|QA PIDREV/i.test(JSON.stringify(a)));
  saveJson('pidaud_related', rel);
  rec('audit: entries added during the actions', 'OBSERVE', `${newer.length}: ${newer.map(a => JSON.stringify(a).slice(0, 160)).join(' || ').slice(0, 800)}`);
  const relTr = rel.filter(a => /tag review|pid.?tag|accept|mark(ed)? ok|finding/i.test(JSON.stringify(a)));
  rec('audit: Tag Review action (Mark OK / Undo / AI check) logged in /api/auditlog', relTr.length ? 'PASS' : 'FAIL', relTr.length ? JSON.stringify(relTr[0]).slice(0, 300) : `none; P81-related today: ${rel.length} (${rel.map(a => `${a.action ?? a.actionType ?? ''} ${a.entityType ?? a.module ?? ''} ${a.item ?? a.entityName ?? ''}`).join(', ').slice(0, 400)})`);
  const saveTr = rel.filter(a => /clean copy|save.?on.?original|marked.?up|tag review/i.test(JSON.stringify(a)));
  rec('audit: earlier "Save on original" (Issue PDF replaced) logged', saveTr.length ? 'PASS' : 'FAIL', saveTr.length ? JSON.stringify(saveTr[0]).slice(0, 300) : 'no entry mentioning the save / clean copy');

  // ---------- drawing's own history ----------
  for (const t of ['Revision History', 'Approval Details']) {
    const tab = page.getByText(t, { exact: true }).first();
    if (await tab.isVisible().catch(() => false)) {
      await tab.click(); await sleep(3000);
      const txt = flat(await page.locator('main').innerText().catch(() => ''));
      const k = t.replace(/\W+/g, '_').toLowerCase();
      await shot(page, `pidaud_02_${k}`, true); saveJson(`pidaud_${k}`, txt);
      const hit = /tag review|mark(ed)? ok|accepted|clean copy|AI check|finding/i.test(txt);
      rec(`drawing ${t}: Tag Review actions shown`, hit ? 'PASS' : 'FAIL', hit ? txt.match(/.{0,80}(tag review|mark(ed)? ok|accepted|clean copy|AI check|finding).{0,120}/i)?.[0] ?? '' : txt.slice(0, 300));
    } else rec(`drawing ${t}`, 'FAIL', 'tab not found');
  }

  // ---------- Audit Log page (UI) ----------
  await page.locator('text=Audit Log').first().click(); await sleep(6000);
  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) { await search.fill(SYSTEM); await sleep(5000); }
  await shot(page, 'pidaud_03_auditlog_page', false);
  const ui = await body(page);
  rec('Audit Log page: search for the System', 'OBSERVE', ui.match(/.{0,60}(No audit logs found|P81|PIDREV|Tag Review).{0,200}/i)?.[0] ?? ui.slice(0, 200));
  saveJson('pidaud_auditlog_page', ui.slice(0, 6000));
  console.log(`PIDAUD-VERDICT | since ${startIso} | new audit entries ${newer.length} | tag-review related ${relTr.length}`);
  await sa.close();
});
