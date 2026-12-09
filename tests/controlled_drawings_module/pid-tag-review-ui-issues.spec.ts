import { test, expect, Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { rec as logRec, shot, saveJson, flat, sleep } from '../support/scratch';
import { ControlledDrawingsHelpers } from './setup';
import { uniqueFixtureCopy } from '../document_module/setup';

// AI P&ID Tag Review: UI issues raised by the user on 8 Dec 2026 (2611-01 P01/P06), re-checked on our own System.
//  U1 Run again: is the panel locked / button disabled while the AI check runs?   U2 Equipment List tile "-" vs 0
//  U3 duplicate-file "Open existing record" link     U5 duplicate message shown several times
//  U4 chip "N to review" vs panel counts (read-only on the user's 2611-01-P06)
//  U6 label casing                U7 Mark all OK confirmation style    U8 "All marked OK" / marked-OK state
// Writes only on our own System (P81, from $SHD/pidrev_state.json or PIDREV_SYSTEM); Mark all OK is undone, Replace is cancelled.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/pid-tag-review-ui-issues.spec.ts --project=chromium --workers=1 --retries=0 --headed --reporter=line
const rec = (id: string, verdict: string, note: string) => { logRec(id, verdict, note); expect.soft(['FAIL'], `${id} | ${verdict} | ${note}`).not.toContain(verdict); };
const SHD = process.env.SHD || '.';
const st: any = fs.existsSync(path.join(SHD, 'pidrev_state.json')) ? JSON.parse(fs.readFileSync(path.join(SHD, 'pidrev_state.json'), 'utf8')) : {};
const SYSTEM = process.env.PIDREV_SYSTEM || st.system || '2609-01-P81';
const PDF = process.env.PIDREV_PDF || 'C:/Users/MT0028/Downloads/TPS-P2501-01-01-New Mixing System PID Rev F 28-01-2026.pdf';
const USER_PROJECT = process.env.PIDREV_USER_PROJECT || '2611-01';
const USER_SYSTEM = process.env.PIDREV_USER_SYSTEM || '2611-01-P06';
const body = async (p: Page) => flat(await p.locator('body').innerText().catch(() => ''));

test.use({ launchOptions: { slowMo: 200 }, viewport: { width: 1600, height: 900 } });

async function openDrawing(page: Page, h: ControlledDrawingsHelpers, project: string, system: string) {
  await h.openProjectBySearchTerm(project); await sleep(2000);
  await page.locator(`text=${system}`).first().click(); await sleep(1500);
  await page.getByText(new RegExp(`^${system}-R[0-9]+$`)).first().click(); await sleep(3500);
  await page.getByRole('button', { name: 'Open P&ID Drawing' }).first().click(); await sleep(3500);
}
async function openPanel(page: Page) {
  await page.locator('main').getByText(/tag errors?|No tag problems|to review|tag problems?/i).first().click();
  await page.getByText(/tags found/i).first().waitFor({ state: 'visible', timeout: 300000 }); await sleep(1500);
}
/** DOM text vs what the user sees (text-transform) for elements matching a text */
async function casing(page: Page, re: RegExp, sel = 'button, span, div, p, th, label') {
  return page.locator(sel).filter({ hasText: re }).evaluateAll((els, src) => {
    const r = new RegExp(src, 'i'); const out: any[] = [];
    for (const e of els as HTMLElement[]) {
      const own = Array.from(e.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent?.trim()).join(' ').trim();
      if (own && r.test(own)) out.push({ dom: own, tt: getComputedStyle(e).textTransform, shown: e.innerText.trim().slice(0, 60) });
    }
    return out.slice(0, 40);
  }, re.source);
}

test('AI P&ID Tag Review - user-reported UI issues', { tag: ['@regression', '@controlled_drawings'] }, async ({ page, context }) => {
  test.setTimeout(1500000);
  const posts: { t: number; u: string; s: number }[] = [];
  page.on('response', r => { if (/pid-tag-review/.test(r.url()) && r.request().method() !== 'GET') posts.push({ t: Date.now(), u: `${r.request().method()} ${r.url().split('/api/')[1]}`, s: r.status() }); });
  const sums: any[] = [];
  page.on('response', async r => { if (/drawing-summary\/\d+/.test(r.url())) sums.push({ u: r.url(), b: await r.json().catch(() => null) }); });
  const h = new ControlledDrawingsHelpers(page);
  await loginAs(page, 'superAdmin');

  // ======================= U4 (read-only): user's 2611-01-P06 chip vs counts =======================
  if (process.env.PIDREV_SKIP_USER !== '1') await openDrawing(page, h, USER_PROJECT, USER_SYSTEM).catch(e => rec('U4 open user drawing', 'FAIL', String(e).slice(0, 200)));
  await sleep(3000);
  const chipEl = page.locator('main').getByText(/to review|tag errors?|No tag problems/i).first();
  const chipTxt = flat(await chipEl.innerText().catch(() => 'not found'));
  await chipEl.hover().catch(() => {}); await sleep(1200);
  await shot(page, 'ui_U4_chip_user_P06', false);
  const s4 = sums.filter(x => x.b).pop()?.b;
  saveJson('ui_U4_summary', s4 ?? {});
  rec('U4 chip vs summary (2611-01-P06, read-only)', 'OBSERVE', `chip="${chipTxt}" | summary error=${s4?.errorCount} review=${s4?.reviewCount} info=${s4?.infoCount} accepted=${s4?.acceptedCount} tags=${s4?.tagCount}`);

  // ======================= own System P81 =======================
  await openDrawing(page, h, ENV.testProject.number, SYSTEM);
  if (process.env.PIDREV_ONLY_DUP !== '1') {
  await openPanel(page);
  await shot(page, 'ui_00_panel', false);

  // U2: Equipment List tile
  const tiles = flat(await page.locator('body').innerText()).match(/\d+\s*TAGS FOUND.{0,160}EQUIPMENT LIST/i)?.[0] ?? '';
  const eqTile = tiles.match(/(\S+)\s*EQUIPMENT LIST/i)?.[1];
  rec('U2 Equipment List tile shows "-" while others show numbers', eqTile === '-' ? 'FAIL' : 'PASS', `tiles: ${tiles} | Equipment List tab says: ${(await body(page)).match(/Equipment List \(\d+\)/)?.[0]}`);

  // U6: casing of labels
  const cas = {
    tiles: await casing(page, /^(tags found|reused tags|missing tags|skipped numbers|equipment list)$/),
    tabs: await casing(page, /^(Findings|Equipment List|Running numbers|All tags|Marked-up PDF)/, 'button'),
    chips: await casing(page, /^(All|Error|Review|Info|Missing tag|Hide marked OK)/, 'button, label, span'),
    ai: await casing(page, /^(AI check|Nothing found|All marked OK|\d+ to check|Run again|View)/),
    headers: await casing(page, /^(ID|Severity|Check|Tag|What was found|OK)$/, 'th'),
  };
  saveJson('ui_U6_casing', cas);
  const styles = new Set<string>();
  for (const t of ['Equipment List', 'Running numbers', 'All tags', 'Marked-up PDF']) styles.add(/^[A-Z][a-z-]+ [A-Z]/.test(t) ? 'Title' : 'Sentence');
  rec('U6 tab labels mix Title Case and Sentence case', styles.size > 1 ? 'FAIL' : 'PASS', `tabs DOM: ${cas.tabs.map((x: any) => `"${x.dom}"`).join(', ')} | tiles DOM ${cas.tiles.map((x: any) => `"${x.dom}"(${x.tt})`).join(', ')} | headers ${cas.headers.map((x: any) => `"${x.dom}"(${x.tt})`).join(', ')}`);

  // placeholder truncation (search boxes)
  for (const t of ['Running numbers', 'Findings', 'All tags']) {
    await page.locator('button:visible').filter({ hasText: new RegExp(`^${t}`) }).first().click(); await sleep(1500);
    const ph = await page.locator('input[placeholder*="Search" i]:visible').first().evaluate((i: HTMLInputElement) => {
      const c = document.createElement('canvas').getContext('2d')!; const cs = getComputedStyle(i); c.font = `${cs.fontSize} ${cs.fontFamily}`;
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      return { ph: i.placeholder, need: Math.round(c.measureText(i.placeholder).width), have: Math.round(i.clientWidth - pad) };
    }).catch(() => null);
    if (ph) { rec(`U6b search placeholder fits (${t})`, ph.need > ph.have ? 'FAIL' : 'PASS', `"${ph.ph}" needs ${ph.need}px, box has ${ph.have}px`); if (ph.need > ph.have) await shot(page, `ui_U6b_placeholder_${t.replace(/\W+/g, '_')}`, false); }
  }
  await page.locator('button:visible').filter({ hasText: /^Findings/ }).first().click(); await sleep(1000);

  // U1: Run again opens an inline confirm strip; are other actions still usable while it is open?
  const run = page.locator('button:visible').filter({ hasText: /^Run again$/ }).first();
  await run.click(); await sleep(800);
  const strip = (await body(page)).match(/A picture of this P&ID is sent.{0,80}/)?.[0] ?? '';
  const during = {
    dialogs: await page.locator('[role=dialog], [role=alertdialog]').count(),
    markOkEnabled: await page.locator('table tbody tr button').filter({ hasText: /Mark OK/ }).first().isEnabled().catch(() => null),
    markAllEnabled: await page.getByRole('button', { name: /Mark all OK/ }).first().isEnabled().catch(() => null),
    tabsEnabled: await page.locator('button:visible').filter({ hasText: /^Running numbers/ }).first().isEnabled().catch(() => null),
  };
  await shot(page, 'ui_U1_run_confirm', false);
  // prove it: open another tab while the strip is open
  await page.locator('button:visible').filter({ hasText: /^Running numbers/ }).first().click(); await sleep(1200);
  const stillOpen = /A picture of this P&ID is sent/.test(await body(page));
  await shot(page, 'ui_U1_tab_while_confirm', false);
  rec('U1 Run again confirmation blocks other actions', during.markOkEnabled || during.markAllEnabled ? 'FAIL' : 'PASS', `inline strip "${strip}" (dialogs=${during.dialogs}); while open: Mark OK enabled=${during.markOkEnabled}, Mark all OK enabled=${during.markAllEnabled}, tabs clickable=${during.tabsEnabled}; switched tab, strip still open=${stillOpen}`);
  await page.locator('button:visible').filter({ hasText: /^Cancel$/ }).first().click().catch(() => {}); await sleep(800);
  await page.locator('button:visible').filter({ hasText: /^Findings/ }).first().click(); await sleep(1000);

  // U7: Mark all OK confirmation style
  const mao = page.getByRole('button', { name: /Mark all OK/ }).first();
  await mao.click(); await sleep(1200);
  const dlg = await page.locator('[role=dialog], [role=alertdialog]').count();
  const bannerTxt = (await body(page)).match(/[^.]{0,40}findings OK\?.{0,160}/)?.[0] ?? '';
  await shot(page, 'ui_U7_mark_all_confirm', false);
  rec('U7 Mark all OK asks in a simple popup (Yes/No dialog)', dlg ? 'PASS' : 'FAIL', `role=dialog count=${dlg}; inline strip: "${bannerTxt}"`);

  // U8: confirm, look at the marked-OK state, then Undo all
  await page.getByRole('button', { name: /^Mark OK$/ }).last().click(); await sleep(3500);
  await shot(page, 'ui_U8_all_marked', false);
  const after = await body(page);
  rec('U8 state after Mark all OK', 'OBSERVE', `${after.match(/\d+ marked OK, not counted\./)?.[0] ?? ''} | tiles ${after.match(/\d+\s*TAGS FOUND.{0,160}EQUIPMENT LIST/i)?.[0] ?? ''} | AI line "${after.match(/AI check.{0,120}/)?.[0] ?? ''}"`);
  saveJson('ui_U8_casing', await casing(page, /(marked OK|All marked OK|Undo all|Hide marked OK)/));
  const undoAll = page.getByRole('button', { name: /Undo all/ }).first();
  if (await undoAll.isVisible().catch(() => false)) {
    await undoAll.click(); await sleep(1200);
    const c = page.locator('button:visible').filter({ hasText: /^(Undo|Undo all|Confirm|Yes)$/ }).last();
    if (await c.isVisible().catch(() => false)) await c.click();
    await sleep(3000);
    rec('U8b Undo all restores findings', /Mark all OK/.test(await body(page)) ? 'PASS' : 'FAIL', (await body(page)).match(/Findings \(\d+\).{0,80}/)?.[0] ?? '');
  }
  await page.locator('button[title="Close"]').first().click().catch(() => {}); await sleep(1500);
  }

  // U3 + U5: duplicate file in Replace File Package (cancelled, nothing replaced)
  if (process.env.PIDREV_ONLY_DUP === '1') { await page.locator('button[title="Close"]').first().click().catch(() => {}); await sleep(1000); }
  // exact copy: download another System's stored Issue PDF (default P82), then offer the same bytes as this drawing's Issue PDF
  const FROM = process.env.PIDREV_DUP_FROM || '2609-01-P82';
  await openDrawing(page, h, ENV.testProject.number, FROM);
  const dlP = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await page.locator('button[title*="Download" i]').first().click().catch(() => {});
  const dl = await dlP; const dupPdf = path.join(SHD, 'ui_dup_issue.pdf');
  if (dl) await dl.saveAs(dupPdf);
  rec('U3 setup: downloaded ' + FROM + ' Issue PDF', dl && fs.existsSync(dupPdf) ? 'OBSERVE' : 'FAIL', dl ? `${dl.suggestedFilename()} ${fs.existsSync(dupPdf) ? fs.statSync(dupPdf).size : 0} bytes` : 'no download');
  await openDrawing(page, h, ENV.testProject.number, SYSTEM);
  const dwg = dupPdf;
  const tryLink = async (id: string, loc: any) => {
    const href = await loc.evaluate((a: any) => (a.closest('a') ?? a).getAttribute('href')).catch(() => null);
    const urlBefore = page.url();
    const popup = context.waitForEvent('page', { timeout: 8000 }).catch(() => null);
    await loc.click().catch(() => {});
    const np = await popup; await sleep(4000);
    let where = np ? `new tab ${np.url()}` : page.url() !== urlBefore ? `same tab -> ${page.url()}` : 'nothing happened';
    if (np) {
      await np.waitForLoadState('domcontentloaded').catch(() => {}); await sleep(6000);
      const t = flat(await np.locator('body').innerText().catch(() => ''));
      where += ` | final ${np.url()} | shows: ${t.slice(0, 160)}`;
      await np.screenshot({ path: path.join(SHD, `ui_${id}_target.png`) }).catch(() => {});
      await np.close();
    }
    const ok = (np && !/\/login|not found|404|Page not found/i.test(where)) || (!np && page.url() !== urlBefore);
    rec(`${id} link opens the record`, ok ? 'PASS' : 'FAIL', `href=${href} | ${where}`);
    if (!np && page.url() !== urlBefore) { await page.goBack().catch(() => {}); await sleep(3000); }
  };
  await page.locator('button:visible').filter({ hasText: /Replace File Package/ }).first().click(); await sleep(1500);
  if (fs.existsSync(dwg)) { await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(dwg); await sleep(8000); }
  const dup = await body(page);
  const nDup = (dup.match(/already exists in this project/g) || []).length;
  await shot(page, 'ui_U5_duplicate', false);
  rec('U5 exact-copy duplicate message shown once', nDup > 1 ? 'FAIL' : nDup ? 'PASS' : 'OBSERVE', `"already exists" shown ${nDup}x | ${dup.match(/(Duplicate file:|A file named).{0,260}/)?.[0] ?? 'no duplicate banner'}`);
  const link = page.getByText(/Open existing record/i).first();
  if (await link.isVisible().catch(() => false)) await tryLink('U3', link); else rec('U3 "Open existing record" link', 'FAIL', 'link not shown');
  // name-match warning links (amber), offer the original PDF in the Issue PDF slot
  if (/Replace File Package|Confirm Replace/.test(await body(page)) && !(await page.locator('input[type="file"][accept=".pdf"]').count())) {
    await page.locator('button:visible').filter({ hasText: /^Cancel$/ }).last().click().catch(() => {}); await sleep(1000);
    await page.locator('button:visible').filter({ hasText: /Replace File Package/ }).first().click(); await sleep(1500);
  }
  await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(PDF).catch(() => {}); await sleep(6000);
  await shot(page, 'ui_U3b_name_warning', false);
  const amber = page.locator('a, button').filter({ hasText: /^2609-01-P8\d \(R\d+\)$/ }).first();
  if (await amber.isVisible().catch(() => false)) await tryLink('U3b name-warning', amber); else rec('U3b name-warning link', 'OBSERVE', 'not shown');
  const cancel = page.locator('button:visible').filter({ hasText: /^Cancel$/ }).last();
  if (await cancel.isVisible().catch(() => false)) await cancel.click();
  await sleep(1500);
  rec('replace cancelled, files unchanged', /ISSUE PDF\s*\S*P81-R00-PDF\.pdf/i.test(flat(await page.locator('main').innerText().catch(() => ''))) ? 'PASS' : 'OBSERVE', (await body(page)).match(/ISSUE PDF.{0,120}/)?.[0] ?? '');
  console.log(`PIDUI-VERDICT | system ${SYSTEM} | posts ${posts.length}`);
});
