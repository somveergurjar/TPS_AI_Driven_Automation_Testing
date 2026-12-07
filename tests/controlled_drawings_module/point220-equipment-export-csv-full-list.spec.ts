// Point 220 - Equipment tab "Export CSV" must download the WHOLE list (client had 563 items, CSV was missing rows).
// The list API pages at 100 rows, so the system needs more than 100 equipment. The spec creates (or reuses) its own system
// "QA P220 <n>" on the designated project with P220_COUNT (default 130) equipment, then compares THREE sources:
//   API (all pages)  vs  rows shown in the UI list (scrolled to the end)  vs  rows in the downloaded CSV.
// Second part (read-only): the other SG_INSURE automation project (2611-01, id 44) is opened and its existing systems are exported and compared too.
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point220-equipment-export-csv-full-list.spec.ts --project=chromium --workers=1 --reporter=line
// Prints 220-VERDICT. Writes only into the system it created (reused on re-runs, found by its exact "QA P220 " title).
import { test, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers } from './setup';
import { apiAs, Api } from '../support/api';
import { rec, shot, OUT, saveJson } from '../support/scratch';

const COUNT = parseInt(process.env.P220_COUNT ?? '130');
const SECOND_PROJECT = { id: 44, number: '2611-01' };

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x !== ''));
}

async function allApiRows(api: Api, rev: number): Promise<{ total: number; items: any[] }> {
  const items: any[] = []; let total = 0; let last: any = undefined;
  for (let i = 0; i < 50; i++) {
    const q: Record<string, string | number> = { pageSize: 100 };
    if (last !== undefined && last !== null) q.lastId = last;
    const res = await api.get(`/api/revisions/${rev}/equipment`, q);
    if (!res.ok || !res.body) throw new Error(`equipment list read failed (${res.status}); refusing to continue so nothing is seeded twice`);
    const b = res.body;
    if (i === 0) total = b?.totalCount ?? 0; // later pages report a different totalCount, so only the first page counts
    items.push(...(b?.items ?? []));
    if (!b?.hasMore) break; last = b.lastRevisionEquipmentId;
  }
  return { total, items };
}
const keyOf = (tag: string, sin: string) => `${(tag ?? '').trim()}|${(sin ?? '').trim()}`;
const apiKey = (e: any) => keyOf(e.tagNo ?? e.tagNumber ?? e.tag ?? '', e.supplierIdentificationNo ?? e.supplierIdentificationNumber ?? '');

async function openEquipmentTab(page: Page, h: ControlledDrawingsHelpers, projectNo: string, system: string) {
  await h.openProjectBySearchTerm(projectNo);
  await page.waitForTimeout(1500);
  await page.locator(`text=${system}`).first().click();
  await page.waitForTimeout(1000);
  await page.locator(`text=${system}-R00`).first().click();
  await page.waitForTimeout(2000);
  await page.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Equipment")').first().click();
  await page.waitForTimeout(3000);
}

// scroll the list to the end and collect every (tag, supplier id) row that was ever rendered
async function collectUiRows(page: Page): Promise<{ keys: Set<string>; counter: string }> {
  const counter = await page.locator('text=/\\d+\\s+items?/i').first().innerText().catch(() => '');
  const keys = new Set<string>(); let stable = 0;
  for (let i = 0; i < 150 && stable < 8; i++) {
    const rows: string[][] = await page.evaluate(() => Array.from(document.querySelectorAll('tbody tr')).map(tr => Array.from(tr.querySelectorAll('td')).slice(0, 2).map(td => (td.textContent || '').trim())));
    const before = keys.size;
    for (const r of rows) if (r[0]) keys.add(keyOf(r[0], r[1] ?? ''));
    stable = keys.size === before ? stable + 1 : 0;
    await page.mouse.move(600, 500); await page.mouse.wheel(0, 1200);   // the list loads the next 100 rows on wheel scroll (cursor param lastId)
    await page.waitForTimeout(900);
  }
  return { keys, counter };
}

async function exportCsv(page: Page, name: string): Promise<string[][]> {
  const btn = page.locator('button:has-text("Export CSV")').first();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), btn.click()]);
  const f = path.join(OUT, `p220_${name}_${dl.suggestedFilename()}`);
  await dl.saveAs(f);
  return parseCsv(fs.readFileSync(f, 'utf8'));
}

function compare(id: string, label: string, apiItems: any[], uiKeys: Set<string>, csv: string[][], apiTotal: number, counter: string): boolean {
  const apiCount = apiItems.reduce((m, e) => m.set(apiKey(e), (m.get(apiKey(e)) ?? 0) + 1), new Map<string, number>());
  const apiKeys = new Set<string>(apiCount.keys());
  const header = csv[0] ?? []; const body = csv.slice(1);
  const iTag = header.findIndex(h => /^TAG NO/i.test(h)); const iSin = header.findIndex(h => /SUPPLIER IDENTIFICATION/i.test(h));
  const csvKeys = new Set(body.map(r => keyOf(r[iTag], r[iSin])));
  // duplicates matter (same tag can repeat with the same supplier id): compare as multisets, not sets
  const tally = (ks: string[]) => ks.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>());
  const csvCount = tally(body.map(r => keyOf(r[iTag], r[iSin])));
  const missingInCsv = [...apiCount].flatMap(([k, n]) => n > (csvCount.get(k) ?? 0) ? [`${k} x${n - (csvCount.get(k) ?? 0)}`] : []);
  const missingInUi = [...apiKeys].filter(k => !uiKeys.has(k));
  const extraInCsv = [...csvKeys].filter(k => !apiKeys.has(k));
  rec(`${id}-counts`, 'OBSERVE', `${label}: API totalCount=${apiTotal} (distinct tag+supplierId ${apiKeys.size}); UI counter="${counter}", UI rows seen=${uiKeys.size}; CSV data rows=${body.length} (distinct ${csvKeys.size})`);
  rec(`${id}-csv-vs-list`, body.length === apiTotal && !missingInCsv.length ? 'PASS' : 'FAIL', `rows in CSV ${body.length} vs ${apiTotal} in list; missing from CSV ${missingInCsv.length}${missingInCsv.length ? ' e.g. ' + missingInCsv.slice(0, 5).join(' ; ') : ''}; extra in CSV ${extraInCsv.length}`);
  rec(`${id}-ui-vs-api`, !missingInUi.length ? 'PASS' : 'FAIL', `UI list scrolled to end shows ${uiKeys.size} of ${apiKeys.size}; missing in UI ${missingInUi.length}`);
  return body.length === apiTotal && !missingInCsv.length;
}

test('point 220 equipment Export CSV downloads the whole list', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ page, browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin');
  const api = sa.api; const P = ENV.testProject.id;

  // ---------- own system with > 100 equipment ----------
  let pj = (await api.get(`/api/projects/${P}`)).body;
  let pid = [...pj.pids].reverse().find((p: any) => String(p.title).startsWith('QA P220 '));
  if (!pid) {
    const title = `QA P220 ${String(Date.now()).slice(-6)}`;
    const mk = await api.write('POST', `/api/projects/${P}/pids`, { title }, 'p220: own system for the large-equipment Export CSV test');
    rec('220-setup-system', mk.ok ? 'OBSERVE' : 'FAIL', `${mk.status} ${mk.text.slice(0, 120)}`);
    pj = (await api.get(`/api/projects/${P}`)).body; pid = pj.pids.find((p: any) => p.title === title);
  } else rec('220-setup-system', 'OBSERVE', `reusing ${pid.number} "${pid.title}"`);
  const R = pid.revisions[pid.revisions.length - 1].revisionId; const system = pid.number;
  let have = await allApiRows(api, R);
  if (have.total < COUNT) {
    // fixture supplier ids / families come from the QA equipment already in R165 (system P25)
    const src = (await api.get('/api/revisions/165/equipment', { pageSize: 100 })).body?.items ?? [];
    rec('220-item-keys', 'OBSERVE', Object.keys(src[0] ?? {}).join(','));
    const sources = Object.values(Object.fromEntries(src.map((e: any) => [e.supplierIdentificationNo, e]))) as any[];
    const areas = (await api.get(`/api/revisions/${R}/areas`)).body ?? [];
    let areaId = areas.find?.((a: any) => a.code === 'P220')?.revisionAreaId;
    if (!areaId) areaId = (await api.write('POST', `/api/revisions/${R}/areas`, { code: 'P220', name: 'QA P220 AREA' }, 'p220: area for seeded equipment')).body?.revisionAreaId;
    const items: any[] = [];
    for (let n = have.total; n < COUNT; n++) {
      const s = sources[n % sources.length]; const seq = String(n + 1).padStart(3, '0');
      items.push({ supplierIdentificationNo: s.supplierIdentificationNo, supplierName: s.supplierName, revisionAreaId: areaId, areaCode: 'P220', tagPrefix: 'ABV', tagDescription: s.tagDescription ?? 'ABBREVIATION', tagSequenceNo: seq, tagNumber: `P220-ABV${seq}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: s.itemFamilyCode });
    }
    for (let i = 0; i < items.length; i += 40) {
      try { const r = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items: items.slice(i, i + 40) }, 'p220: seed equipment into own system'); rec('220-seed-chunk', r.ok ? 'OBSERVE' : 'FAIL', `${i}: ${r.status} ${r.text.slice(0, 160)}`); }
      catch (e: any) { rec('220-seed-chunk', 'OBSERVE', `client timeout, polling: ${String(e.message).split('\n')[0]}`); await page.waitForTimeout(8000); }
    }
    have = await allApiRows(api, R);
  }
  rec('220-setup-equipment', have.total >= 101 ? 'PASS' : 'BLOCKED', `${system} rev ${R} holds ${have.total} equipment (list page size is 100)`);
  await sa.close();
  if (have.total < 101) { rec('220-VERDICT', 'BLOCKED', 'could not seed more than 100 equipment, the over-one-page case cannot be tested'); return; }

  // ---------- UI list vs Export CSV, over-one-page system on the designated project ----------
  const h = new ControlledDrawingsHelpers(page);
  await h.login();
  await openEquipmentTab(page, h, ENV.testProject.number, system);
  // export BEFORE scrolling: only the first 100 rows are loaded in the list (the client's situation, list > 100 rows)
  const counterBefore = await page.locator('text=/\\d+\\s+items?/i').first().innerText().catch(() => '');
  const csv = await exportCsv(page, system);
  rec('220-big-export-before-scroll', 'OBSERVE', `list counter "${counterBefore}", CSV data rows ${csv.length - 1}`);
  const ui = await collectUiRows(page);
  await shot(page, 'p220_big_list_end');
  const okBig = compare("220-big", `${ENV.testProject.number} ${system}`, have.items, ui.keys, csv, have.total, ui.counter);

  // ---------- second SG_INSURE automation project, read-only ----------
  const sa2 = await apiAs(browser, 'superAdmin');
  const pj2 = (await sa2.api.get(`/api/projects/${SECOND_PROJECT.id}`)).body;
  let best: any = null;
  for (const p of pj2?.pids ?? []) {
    const rv = p.revisions?.[0]?.revisionId; if (!rv) continue;
    const r = await allApiRows(sa2.api, rv);
    if (!best || r.total > best.total) best = { system: p.number, rev: rv, ...r };
  }
  rec('220-second-project', 'OBSERVE', `${SECOND_PROJECT.number}: ${pj2?.name}; ${pj2?.pids?.length} systems; most equipment: ${best ? best.system + ' = ' + best.total : 'none'}`);
  await sa2.close();
  let okSecond: boolean | null = null;
  if (best && best.total > 0) {
    await openEquipmentTab(page, h, SECOND_PROJECT.number, best.system);
    const ui2 = await collectUiRows(page);
    const csv2 = await exportCsv(page, best.system);
    okSecond = compare('220-second', `${SECOND_PROJECT.number} ${best.system}`, best.items, ui2.keys, csv2, best.total, ui2.counter);
  } else rec('220-second', 'BLOCKED', `no equipment on any ${SECOND_PROJECT.number} system, nothing to export`);

  saveJson('p220_result', { system, total: have.total, okBig, okSecond });
  rec('220-VERDICT', okBig ? 'FIXED' : 'NOT FIXED', `${system} (${have.total} equipment): CSV complete = ${okBig}; second project ${SECOND_PROJECT.number}: ${okSecond === null ? 'no equipment to compare' : okSecond}`);
});
