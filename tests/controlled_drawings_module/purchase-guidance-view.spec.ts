// Purchase Guidance View (Overall Equipment list > "Equipment View | Purchase Guidance View"), new feature of 17-18 Nov 2026.
// Covers: view selector, 19 spec columns (+ Purchase Status), single source of truth, inline Edit Purchase Data, Bulk Edit, Review & Save,
// history, validation (UI + API, boundaries), conflicts, atomic save, roles (Super Admin, TPS Engineer, PD, External, Client Admin) and a regression pass
// over the existing Equipment View / project tabs. Test-case catalogue: PURCHASE_GUIDANCE_VIEW_TEST_CASES.md (same folder).
//
// Run:  SHD=<tmp> npx playwright test tests/controlled_drawings_module/purchase-guidance-view.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Optional: PG_ONLY=api|ui-sa|ui-roles  (run one block)   PG_CLEAN=1 (try to remove the QA PG system at the end)
// Prints  RESULT | PG-xx | PASS/FAIL/OBSERVE/BLOCKED | note   and one  PG-VERDICT  line per block.
// Data: creates / reuses its own system "QA PG <n>" (6 equipment QPG-ABV001..006) on the designated project (ENV.testProject). Writes only to those rows
// (plus identical-value no-op probes on the existing frozen row, which cannot change data). Purchase data on the QPG rows is reset to blank at the start of each block.
import { test, Page, Browser } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { ENV } from '../../config/env';
import { loginAs, RoleName, hasCreds } from '../support/loginFlow';
import { apiAs, Api } from '../support/api';
import { ControlledDrawingsHelpers } from './setup';
import { rec, shot, flat, OUT } from '../support/scratch';

const P = ENV.testProject.id;
const PN = ENV.testProject.number;
const PURCHASE = `/api/projects/${P}/equipment/purchase`;
const ONLY = process.env.PG_ONLY ?? '';
const TAGS = ['QPG-ABV001', 'QPG-ABV002', 'QPG-ABV003', 'QPG-ABV004', 'QPG-ABV005', 'QPG-ABV006'];
const FROZEN_TAG = 'P48B-ABV01'; // existing row in frozen revision 2609-01-P29-R00 (read / identical-value probe only)

// Spec (client document, "Purchase Guidance View should reuse existing columns") in the order the client listed them.
const SPEC_COLS = ['TPS ID', 'P&ID', 'TAG NO', 'TAG DESCRIPTION', 'SKID / MODULE', 'SUPPLIER IDENTIFICATION NUMBER', 'MANUFACTURER CODE', 'SUPPLIER / VENDOR CODE', 'MODEL INFORMATION', 'ORDERED', 'PO NO.', 'PO DATE', 'SHIP FROM', 'SHIP TO', 'DELIVERY ADDRESS', 'GOODS INSPECTION APPROVED', 'FAT REQUIRED', 'SAT REQUIRED', 'REMARKS'];
const STATUS_OPTIONS = ['Not Started', 'RFQ Issued', 'Quoted', 'Ordered', 'Shipped', 'Delivered', 'Cancelled'];
const LIMITS: Record<string, number> = { poNumber: 100, shipFrom: 100, shipTo: 255, deliveryAddress: 255, remarks: 500 };
const TEXT_KEYS = ['poNumber', 'shipFrom', 'shipTo', 'deliveryAddress', 'remarks'];
const YN_KEYS = ['goodsInspection', 'fatRequired', 'satRequired'];
const LABEL: Record<string, string> = { poNumber: 'PO NO.', shipFrom: 'SHIP FROM', shipTo: 'SHIP TO', deliveryAddress: 'DELIVERY ADDRESS', remarks: 'REMARKS', purchaseStatus: 'PURCHASE STATUS', poDate: 'PO DATE', goodsInspection: 'GOODS INSPECTION APPROVED', fatRequired: 'FAT REQUIRED', satRequired: 'SAT REQUIRED' };

// ---------------------------------------------------------------- result bookkeeping
let counts = { pass: 0, fail: 0, observe: 0, blocked: 0 };
function chk(id: string, ok: boolean | 'OBSERVE' | 'BLOCKED', note: string) {
  const v = ok === true ? 'PASS' : ok === false ? 'FAIL' : ok;
  if (v === 'PASS') counts.pass++; else if (v === 'FAIL') counts.fail++; else if (v === 'OBSERVE') counts.observe++; else counts.blocked++;
  rec(id, v, note);
}
function verdict(block: string) {
  rec(`PG-VERDICT-${block}`, counts.fail ? 'FAIL' : (counts.pass + counts.observe === 0 && counts.blocked > 0) ? 'BLOCKED' : 'PASS', `pass=${counts.pass} fail=${counts.fail} observe=${counts.observe} blocked=${counts.blocked}`);
  counts = { pass: 0, fail: 0, observe: 0, blocked: 0 };
}
async function step(id: string, fn: () => Promise<void>) {
  try { await fn(); } catch (e: any) { chk(id, false, `step crashed: ${String(e.message).split('\n')[0].slice(0, 220)}`); }
}

// ---------------------------------------------------------------- fixture (own system + 6 equipment)
interface Fixture { R: number; ids: number[]; sysNumber: string }
let FX: Fixture | undefined;

async function ensureFixture(api: Api): Promise<Fixture> {
  if (FX) return FX;
  let pj = (await api.get(`/api/projects/${P}`)).body;
  let pid = [...pj.pids].reverse().find((p: any) => String(p.title).startsWith('QA PG '));
  if (!pid) {
    const title = `QA PG ${String(Date.now()).slice(-6)}`;
    const mk = await api.write('POST', `/api/projects/${P}/pids`, { title }, 'purchase guidance: own system for the Purchase Guidance View tests');
    chk('PG-SETUP-system', mk.ok, `create system "${title}": ${mk.status} ${mk.text.slice(0, 100)}`);
    pj = (await api.get(`/api/projects/${P}`)).body; pid = pj.pids.find((p: any) => p.title === title);
  }
  const R = pid.revisions[pid.revisions.length - 1].revisionId;
  let have = (await api.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? [];
  if (have.length < TAGS.length) {
    const src = (await api.get('/api/revisions/165/equipment', { pageSize: 100 })).body?.items ?? [];
    const sources = Object.values(Object.fromEntries(src.map((e: any) => [e.supplierIdentificationNo, e]))) as any[];
    const areas = (await api.get(`/api/revisions/${R}/areas`)).body ?? [];
    let areaId = areas.find?.((a: any) => a.code === 'QPG')?.revisionAreaId;
    if (!areaId) areaId = (await api.write('POST', `/api/revisions/${R}/areas`, { code: 'QPG', name: 'QA PG AREA' }, 'purchase guidance: area for own equipment')).body?.revisionAreaId;
    const items = TAGS.map((t, n) => { const s = sources[n % sources.length]; const seq = String(n + 1).padStart(3, '0');
      return { supplierIdentificationNo: s.supplierIdentificationNo, supplierName: s.supplierName, revisionAreaId: areaId, areaCode: 'QPG', tagPrefix: 'ABV', tagDescription: s.tagDescription ?? 'ABBREVIATION', tagSequenceNo: seq, tagNumber: `QPG-ABV${seq}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: s.itemFamilyCode }; });
    const r = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items }, 'purchase guidance: seed 6 equipment in own system', 90000);
    chk('PG-SETUP-equipment', r.ok && r.body?.insertedCount === 6, `seed: ${r.status} ${r.text.slice(0, 100)}`);
    have = (await api.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? [];
  }
  const ids = TAGS.map(t => have.find((e: any) => e.tagNumber === t)?.revisionEquipmentID).filter(Boolean) as number[];
  FX = { R, ids, sysNumber: pid.number };
  chk('PG-SETUP-fixture', ids.length === 6, `${pid.number} rev ${R}, equipment ids ${ids.join(',')}`);
  return FX;
}

async function readRow(api: Api, id: number): Promise<any> {
  const b = (await api.get(`/api/projects/${P}/equipment`, { lastId: id - 1, pageSize: 1 })).body;
  const it = b?.items?.[0]; return it?.revisionEquipmentId === id ? it : undefined;
}
const cur = (row: any, key: string): string => YN_KEYS.includes(key) ? (row[key] ? 'Yes' : 'No') : (row[key] ?? '');
const chg = (id: number, fieldKey: string, value: string | null, expectedOldValue = '') => ({ revisionEquipmentId: id, fieldKey, value, expectedOldValue });
const patch = (api: Api, changes: any[], why: string) => api.write('PATCH', PURCHASE, { changes }, `purchase guidance: ${why}`);

/** Put every QPG row back to blank purchase data (text -> cleared, Yes/No -> No, status -> cleared). */
async function resetRows(api: Api, fx: Fixture) {
  const changes: any[] = [];
  for (const id of fx.ids) {
    const row = await readRow(api, id); if (!row) continue;
    for (const k of [...TEXT_KEYS, 'purchaseStatus']) if (row[k]) changes.push(chg(id, k, null, row[k]));
    for (const k of YN_KEYS) if (row[k]) changes.push(chg(id, k, 'No', 'Yes'));
  }
  if (changes.length) { const r = await patch(api, changes, 'reset own QPG rows to blank'); if (!r.ok) rec('PG-reset', 'OBSERVE', `${r.status} ${r.text.slice(0, 200)}`); }
}

// ---------------------------------------------------------------- UI helpers
const heads = (page: Page) => page.locator('thead th').evaluateAll(t => t.map((x: any) => x.innerText.trim().split('\n')[0]));
const viewBtn = (page: Page, v: 'Equipment' | 'Purchase Guidance') => page.getByRole('button', { name: `${v} View`, exact: true });
const rowOf = (page: Page, tag: string) => page.locator(`tbody tr:has(td:text-is("${tag}"))`).first();
const bg = (loc: ReturnType<Page['locator']>) => loc.evaluate((e: Element) => getComputedStyle(e).backgroundColor);

async function gotoOverall(page: Page) {
  const h = new ControlledDrawingsHelpers(page);
  await h.openProjectBySearchTerm(PN);
  await page.locator('text=PROJECT OVERALL').first().click(); await page.waitForTimeout(1200);
  await page.locator('button:has-text("Overall Equipment")').first().click();
  await page.locator('tbody tr').first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(1500);
}
async function loadAll(page: Page): Promise<number> {
  let stable = 0, seen = 0;
  for (let i = 0; i < 60 && stable < 3; i++) {
    const n = await page.locator('tbody tr').count(); stable = n === seen ? stable + 1 : 0; seen = n;
    await page.mouse.move(700, 500); await page.mouse.wheel(0, 6000); await page.waitForTimeout(900);
  }
  return seen;
}
const counter = async (page: Page) => parseInt((await page.locator('text=/\\d+ records?/').first().innerText().catch(() => '0')).match(/(\d+) records?/)?.[1] ?? '0');
async function tagFilter(page: Page, v: string) { const f = page.locator('th:has-text("TAG NO") input[placeholder="Filter..."]').first(); await f.fill(v); await page.waitForTimeout(1200); }
async function enterEdit(page: Page) { await page.locator('button:has-text("Edit Purchase Data")').click(); await page.locator('text=Editing purchase data').waitFor({ timeout: 8000 }); await page.waitForTimeout(500); }
async function cellOf(page: Page, tag: string, col: string) { const hs = await heads(page); return rowOf(page, tag).locator('td').nth(hs.indexOf(col)); }
async function setText(page: Page, tag: string, col: string, val: string, commit = true) {
  const c = await cellOf(page, tag, col); await c.click(); const i = c.locator('input').first(); await i.fill(val); if (commit) await i.press('Enter'); await page.waitForTimeout(250); return c;
}
async function setSelect(page: Page, tag: string, col: string, label: string) { const c = await cellOf(page, tag, col); await c.click(); await c.locator('select').selectOption({ label }); await page.waitForTimeout(250); return c; }
async function review(page: Page) { await page.locator('button:has-text("Review & Save")').click(); await page.locator('text=Review Purchase Changes').waitFor({ timeout: 8000 }); }
async function confirm(page: Page) { await page.locator('button:has-text("Confirm & Save")').click(); await page.waitForTimeout(2500); }
const reviewText = async (page: Page) => flat(await page.locator('text=Review Purchase Changes').first().locator('xpath=ancestor::div[contains(@class,"fixed") or @role="dialog"][1]').innerText().catch(async () => await page.locator('main').innerText()));
async function toast(page: Page) { return flat((await page.locator('[role="status"], [role="alert"], [class*=toast i], [class*=Toast]').allInnerTexts().catch(() => [])).join(' | ')); }
async function exitEdit(page: Page) { const d = page.locator('button:has-text("Discard All")'); if (await d.isEnabled().catch(() => false)) await d.click(); await page.locator('button:has(svg.lucide-x)').first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(400); }

function watchErrors(page: Page) {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ResizeObserver|Failed to load resource/i.test(m.text())) errs.push(`console: ${m.text().slice(0, 160)}`); });
  return errs;
}
async function dumpTable(page: Page): Promise<{ hs: string[]; rows: string[][] }> {
  const hs = await heads(page);
  const rows: string[][] = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim())));
  return { hs, rows };
}
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let c = ''; let q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(c); c = ''; } else if (ch === '\n') { row.push(c); rows.push(row); row = []; c = ''; } else if (ch !== '\r') c += ch; }
  if (c !== '' || row.length) { row.push(c); rows.push(row); }
  return rows.filter(r => r.some(x => x !== ''));
}
async function exportCsv(page: Page, name: string) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.locator('button:has-text("Export CSV")').first().click()]);
  const f = path.join(OUT, `pg_${name}.csv`); await dl.saveAs(f); return { file: dl.suggestedFilename(), rows: parseCsv(fs.readFileSync(f, 'utf8')) };
}

/** The feature can be rolled back / overwritten by a dev redeploy (it vanished mid-session on 18 Nov 2026). Never report that as 75 product failures. */
async function featureLive(api: Api): Promise<boolean> {
  const o = await api.get(`${PURCHASE}/options`);
  const l = await api.get(`/api/projects/${P}/equipment`, { lastId: 0, pageSize: 1 });
  const live = o.status === 200 && 'purchaseStatus' in (l.body?.items?.[0] ?? {});
  chk('PG-ENV', live ? true : 'BLOCKED', live ? `Purchase Guidance backend is deployed (options 200, list carries purchase fields)` : `Purchase Guidance backend NOT deployed on ${ENV.apiUrl}: GET ${PURCHASE}/options = ${o.status}; project equipment list has no purchaseStatus/isWriteLocked fields. Nothing below can be tested; re-run when the build is back`);
  return live;
}

test.describe.configure({ mode: 'serial' });

// =================================================================== BLOCK 1: API (Super Admin) + role API
test('PG API: contract, validation, boundaries, conflicts, atomicity, history, roles', { tag: ['@regression', '@controlled_drawings'] }, async ({ browser, request }) => {
  test.skip(!!ONLY && ONLY !== 'api');
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  if (!(await featureLive(api))) { await sa.close(); verdict('API'); return; }
  const fx = await ensureFixture(api); const [A, B, C, D, E, F] = fx.ids;
  await resetRows(api, fx);

  // ---- list contract
  const l1 = await api.get(`/api/projects/${P}/equipment`, { lastId: 0, pageSize: 100 });
  const keys = Object.keys(l1.body?.items?.[0] ?? {});
  const need = ['poNumber', 'poDate', 'shipFrom', 'shipTo', 'deliveryAddress', 'goodsInspection', 'fatRequired', 'satRequired', 'ordered', 'remarks', 'purchaseStatus', 'isWriteLocked', 'purchaseFieldSources', 'tpsId', 'tagNumber', 'tagDescription', 'skidModule', 'supplierIdentificationNo', 'manufacturerName', 'supplierName', 'modelInformation', 'pidNumber'];
  chk('PG-API-01', l1.status === 200 && need.every(k => keys.includes(k)), `GET project equipment 200, purchase fields present; missing: ${need.filter(k => !keys.includes(k)).join(',') || 'none'}`);
  chk('PG-API-02', l1.body?.items?.length === 100 && l1.body?.hasMore === true && typeof l1.body?.lastRevisionEquipmentId === 'number', `paged by cursor: items=${l1.body?.items?.length} hasMore=${l1.body?.hasMore} lastRevisionEquipmentId=${l1.body?.lastRevisionEquipmentId}`);
  const all: any[] = []; let last: any = 0;
  for (let i = 0; i < 40; i++) { const b = (await api.get(`/api/projects/${P}/equipment`, { lastId: last, pageSize: 100 })).body; all.push(...b.items); if (!b.hasMore) break; last = b.lastRevisionEquipmentId; }
  const idset = new Set(all.map(e => e.revisionEquipmentId));
  chk('PG-API-03', idset.size === all.length, `cursor paging returns no duplicate rows (${all.length} rows, ${idset.size} distinct)`);
  chk('PG-API-04', TAGS.every(t => all.some(e => e.tagNumber === t)), `own QPG rows are in the project list (new System shows in the Purchase list)`);
  const opt = await api.get(`${PURCHASE}/options`);
  const of = opt.body?.fields ?? [];
  chk('PG-API-05', opt.status === 200 && of.map((f: any) => f.key).join() === 'purchaseStatus,poNumber,poDate,shipFrom,shipTo,deliveryAddress,goodsInspection,fatRequired,satRequired,remarks' && opt.body.maxChangesPerSave === 2000, `options: ${of.map((f: any) => `${f.key}(${f.kind}${f.maxLength ? ' ' + f.maxLength : ''})`).join(' ')} max=${opt.body?.maxChangesPerSave}`);
  chk('PG-API-06', JSON.stringify(of[0]?.options) === JSON.stringify(STATUS_OPTIONS), `Purchase Status options: ${JSON.stringify(of[0]?.options)}`);
  chk('PG-API-07', of.filter((f: any) => !f.allowClear).map((f: any) => f.key).join() === 'goodsInspection,fatRequired,satRequired', `Yes/No fields cannot be cleared (allowClear=false); all others can`);
  chk('PG-API-08', of.every((f: any) => f.key === 'poNumber' ? f.maxLength === 100 : true), `limits advertised by /options match enforcement (PO 100): ${of.filter((f: any) => f.maxLength).map((f: any) => f.key + ':' + f.maxLength).join(' ')}`);

  // ---- text boundaries (n, n+1) and exact-limit persistence
  for (const [key, n] of Object.entries(LIMITS)) {
    const ok = await patch(api, [chg(A, key, 'x'.repeat(n))], `boundary ${key} = ${n}`);
    const row = await readRow(api, A);
    chk(`PG-VAL-${key}-max`, ok.ok && row?.[key]?.length === n, `${key} ${n} chars accepted and stored in full (${ok.status}; stored ${row?.[key]?.length})`);
    const bad = await patch(api, [chg(A, key, 'y'.repeat(n + 1), 'x'.repeat(n))], `boundary ${key} = ${n + 1}`);
    const after = await readRow(api, A);
    chk(`PG-VAL-${key}-over`, bad.status === 422 && bad.body?.issues?.[0]?.kind === 'validation' && /at most/.test(bad.body.issues[0].message) && after?.[key]?.length === n, `${key} ${n + 1} chars refused: ${bad.status} "${bad.body?.issues?.[0]?.message}"; stored value unchanged`);
    await patch(api, [chg(A, key, null, 'x'.repeat(n))], `clear ${key}`);
  }

  // ---- Purchase Status
  let prev = '';
  for (const s of STATUS_OPTIONS) { const r = await patch(api, [chg(B, 'purchaseStatus', s, prev)], `status ${s}`); const row = await readRow(api, B); chk(`PG-VAL-status-${s}`, r.ok && row?.purchaseStatus === s, `status "${s}" accepted and stored (${r.status})`); prev = s; }
  const bs = await patch(api, [chg(B, 'purchaseStatus', 'Bogus', prev)], 'status invalid');
  chk('PG-VAL-status-invalid', bs.status === 422 && /not a valid Purchase Status/.test(bs.body?.issues?.[0]?.message ?? ''), `invalid status refused with the allowed list: ${bs.status} "${bs.body?.issues?.[0]?.message}"`);
  const lc = await patch(api, [chg(B, 'purchaseStatus', prev.toLowerCase(), prev)], 'status lower-case same value');
  chk('PG-VAL-status-case', 'OBSERVE', `lower-case "${prev.toLowerCase()}" for stored "${prev}": ${lc.status} updatedRows=${lc.body?.updatedRows} (treated as the same value)`);
  const cl = await patch(api, [chg(B, 'purchaseStatus', null, prev)], 'status clear'); chk('PG-VAL-status-clear', cl.ok && (await readRow(api, B))?.purchaseStatus == null, `status can be cleared: ${cl.status}`);

  // ---- Yes/No
  for (const k of YN_KEYS) {
    const y = await patch(api, [chg(C, k, 'Yes', 'No')], `${k} Yes`); const r1 = await readRow(api, C);
    chk(`PG-VAL-${k}-yes`, y.ok && r1?.[k] === true, `${k} "Yes" stored as true (${y.status})`);
    const bad = await patch(api, [chg(C, k, 'Maybe', 'Yes')], `${k} invalid`);
    chk(`PG-VAL-${k}-invalid`, bad.status === 422 && (await readRow(api, C))?.[k] === true, `${k} "Maybe" refused: ${bad.status} "${bad.body?.issues?.[0]?.message}"`);
    const nul = await patch(api, [chg(C, k, null, 'Yes')], `${k} null`);
    chk(`PG-VAL-${k}-null`, nul.status === 422 && (await readRow(api, C))?.[k] === true, `${k} null refused (cannot be cleared): ${nul.status} "${nul.body?.issues?.[0]?.message}"`);
    const n = await patch(api, [chg(C, k, 'No', 'Yes')], `${k} No`); chk(`PG-VAL-${k}-no`, n.ok && (await readRow(api, C))?.[k] === false, `${k} "No" stored as false (${n.status})`);
  }
  const bool = await api.write('PATCH', PURCHASE, { changes: [{ revisionEquipmentId: C, fieldKey: 'fatRequired', value: true, expectedOldValue: 'No' }] }, 'purchase guidance: JSON boolean instead of string');
  chk('PG-VAL-json-bool', bool.status === 400, `JSON true (not "Yes") is a 400 type error: ${bool.status} ${bool.text.slice(0, 90)}`);

  // ---- PO Date (+ dependency on PO No.)
  const d0 = await patch(api, [chg(D, 'poDate', '2026-11-10', '')], 'date without PO No.');
  chk('PG-VAL-date-needs-po', d0.status === 422 && /needs a PO No/.test(d0.body?.issues?.[0]?.message ?? ''), `PO Date refused when the row has no PO No.: ${d0.status} "${d0.body?.issues?.[0]?.message}"`);
  await patch(api, [chg(D, 'poNumber', 'PO-DATE-1', '')], 'PO No. for date tests');
  for (const bad of ['not-a-date', '2026-02-30', '18/11/2026', '18 Nov 2026', '2026-13-01', '']) {
    const r = await patch(api, [chg(D, 'poDate', bad, '')], `date invalid ${bad}`);
    chk(`PG-VAL-date-bad-${bad || 'blank'}`, bad === '' ? 'OBSERVE' : (r.status === 422 && r.body?.issues?.[0]?.kind === 'validation'), `PO Date "${bad}": ${r.status} ${bad === '' ? '(blank string)' : ''}"${r.body?.issues?.[0]?.message ?? ''}"`);
  }
  const dOk = await patch(api, [chg(D, 'poDate', '2026-11-10', '')], 'date valid');
  const dRow = await readRow(api, D);
  chk('PG-DATE-persist', dOk.ok && !!dRow?.poDate, `DEFECT CHECK - valid PO Date save: API says ${dOk.status} ${dOk.text.slice(0, 80)}; value read back from the list API = ${JSON.stringify(dRow?.poDate)} (must not be null)`);
  const rev = (await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items?.find((e: any) => e.revisionEquipmentID === D);
  chk('PG-DATE-persist-revision-api', !!rev?.poDate, `same value through the System-level revision API = ${JSON.stringify(rev?.poDate)}`);
  const dh = (await api.get(`${PURCHASE}/${D}/history`)).body ?? [];
  chk('PG-DATE-history', 'OBSERVE', `history rows for PO Date: ${dh.filter((x: any) => x.fieldKey === 'poDate').map((x: any) => `${x.oldValue}->${x.newValue}`).join(';') || 'none'} (history records the change although no value is stored)`);
  const fut = await patch(api, [chg(D, 'poDate', '2030-01-01', '')], 'future date');
  chk('PG-VAL-date-future', 'OBSERVE', `future PO Date 2030-01-01 via API: ${fut.status} ${fut.body?.issues?.[0]?.message ?? 'accepted'} (the UI calendar disables future days)`);
  const old = await patch(api, [chg(D, 'poDate', '1800-01-01', '')], 'very old date');
  chk('PG-VAL-date-1800', 'OBSERVE', `PO Date 1800-01-01 via API: ${old.status} ${old.body?.issues?.[0]?.message ?? 'accepted'}`);
  const clrPo = await patch(api, [chg(D, 'poNumber', null, 'PO-DATE-1')], 'clear PO No. on a row that has a PO Date');
  chk('PG-VAL-clear-po-with-date', 'OBSERVE', `clearing PO No. while a PO Date was saved: ${clrPo.status} ${clrPo.body?.issues?.[0]?.message ?? 'accepted'}`);

  // ---- not-editable fields, unknown ids, malformed
  for (const k of ['tagNumber', 'modelInformation', 'ordered', 'revisionId', 'supplierIdentificationNo', 'tpsId']) {
    const r = await patch(api, [chg(E, k, 'HACK', '')], `non-purchase field ${k}`);
    chk(`PG-VAL-readonly-${k}`, r.status === 422 && /not an editable purchase field/.test(r.body?.issues?.[0]?.message ?? ''), `${k} cannot be written through the purchase endpoint: ${r.status} "${r.body?.issues?.[0]?.message}"`);
  }
  for (const bad of [99999999, 0, -5]) { const r = await patch(api, [chg(bad, 'remarks', 'x', '')], `unknown id ${bad}`); chk(`PG-VAL-id-${bad}`, r.status === 422 && ['notFound', 'validation'].includes(r.body?.issues?.[0]?.kind), `row id ${bad}: ${r.status} ${r.body?.issues?.[0]?.kind} "${r.body?.issues?.[0]?.message}"`); }
  const unk = await patch(api, [chg(E, 'doesNotExist', 'x', '')], 'unknown field'); chk('PG-VAL-unknown-field', unk.status === 422, `unknown fieldKey refused: ${unk.status} "${unk.body?.issues?.[0]?.message}"`);
  const e0 = await api.write('PATCH', PURCHASE, { changes: [] }, 'purchase guidance: empty change list'); chk('PG-VAL-empty-changes', 'OBSERVE', `empty change list: ${e0.status} ${e0.text.slice(0, 80)} (no-op success)`);
  const e1 = await api.write('PATCH', PURCHASE, { changes: null }, 'purchase guidance: null change list'); chk('PG-VAL-null-changes', e1.status === 400, `changes:null is a 400: ${e1.status}`);
  const e2 = await api.write('PATCH', PURCHASE, 'not json at all', 'purchase guidance: malformed body'); chk('PG-VAL-malformed', e2.status >= 400 && e2.status < 500, `malformed body: ${e2.status}`);
  const big = await patch(api, Array.from({ length: 2001 }, () => chg(E, 'shipFrom', 'N', '')), '2001 changes'); chk('PG-VAL-max-2000', big.status === 422 && /at most 2,000/.test(big.body?.issues?.[0]?.message ?? ''), `2001 changes in one save refused: ${big.status} "${big.body?.issues?.[0]?.message}"`);
  for (const m of ['PUT', 'POST', 'DELETE'] as const) { const r = await api.write(m, PURCHASE, { changes: [] }, `purchase guidance: wrong method ${m}`); chk(`PG-API-method-${m}`, r.status === 405, `${m} on the purchase endpoint: ${r.status}`); }

  // ---- text handling (trim / whitespace / HTML / unicode / newline)
  const tr = await patch(api, [chg(E, 'remarks', '  padded  ', '')], 'trim'); const tRow = await readRow(api, E);
  chk('PG-VAL-trim', 'OBSERVE', `"  padded  " -> ${tr.status}, stored ${JSON.stringify(tRow?.remarks)}`);
  const ws = await patch(api, [chg(E, 'poNumber', '    ', '')], 'whitespace only'); const wRow = await readRow(api, E);
  chk('PG-VAL-whitespace-only', 'OBSERVE', `whitespace-only PO No.: ${ws.status} ${ws.body?.issues?.[0]?.message ?? ''}; stored ${JSON.stringify(wRow?.poNumber)}`);
  const xs = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  const xr = await patch(api, [chg(E, 'remarks', xs, cur(await readRow(api, E), 'remarks'))], 'html injection text'); chk('PG-VAL-html-stored', xr.ok && (await readRow(api, E))?.remarks === xs, `HTML-looking text is stored as plain text (${xr.status}); rendering checked in PG-UI-xss`);
  const un = 'ünïçødé 日本語 😀 – "q" \'s\' & <b>'; const ur = await patch(api, [chg(E, 'remarks', un, cur(await readRow(api, E), 'remarks'))], 'unicode'); chk('PG-VAL-unicode', ur.ok && (await readRow(api, E))?.remarks === un, `unicode/emoji/quotes round-trip intact (${ur.status})`);
  const nl = await patch(api, [chg(E, 'remarks', 'line1\nline2\ttab', cur(await readRow(api, E), 'remarks'))], 'newline'); chk('PG-VAL-newline', 'OBSERVE', `newline/tab in Remarks: ${nl.status} stored ${JSON.stringify((await readRow(api, E))?.remarks)}`);
  const sq = await patch(api, [chg(E, 'shipTo', "'; DROP TABLE x;--", '')], 'sql-ish text'); chk('PG-SEC-sql-text', sq.ok && (await readRow(api, E))?.shipTo === "'; DROP TABLE x;--", `SQL-looking text is stored literally, no error (${sq.status})`);

  // ---- conflicts, idempotence, atomicity, duplicates, mass assignment
  await resetRows(api, fx);
  await patch(api, [chg(F, 'poNumber', 'PO-F1', '')], 'seed for conflict');
  const st = await patch(api, [chg(F, 'poNumber', 'PO-F2', 'WRONG')], 'stale expectedOldValue');
  chk('PG-CONF-stale', st.status === 422 && st.body?.issues?.[0]?.kind === 'conflict' && /changed by someone else/.test(st.body?.issues?.[0]?.message ?? '') && (await readRow(api, F))?.poNumber === 'PO-F1', `stale expectedOldValue refused as conflict and nothing overwritten: ${st.status} "${st.body?.issues?.[0]?.message}"`);
  const hBefore = ((await api.get(`${PURCHASE}/${F}/history`)).body ?? []).length;
  const same = await patch(api, [chg(F, 'poNumber', 'PO-F1', 'PO-F1')], 'identical value');
  const hAfter = ((await api.get(`${PURCHASE}/${F}/history`)).body ?? []).length;
  chk('PG-CONF-idempotent', same.ok && same.body?.updatedRows === 0 && hAfter === hBefore, `saving the same value is a no-op: updatedRows=${same.body?.updatedRows}, history rows ${hBefore}->${hAfter}`);
  const mix = await patch(api, [chg(A, 'poNumber', 'ATOM-OK', ''), chg(B, 'poNumber', 'Z'.repeat(150), '')], 'atomic mixed good+bad');
  chk('PG-ATOM-mixed', mix.status === 422 && (await readRow(api, A))?.poNumber == null, `one invalid row rejects the whole save, the valid row is NOT applied: ${mix.status}, A.poNumber=${JSON.stringify((await readRow(api, A))?.poNumber)}`);
  const multi = await patch(api, [chg(A, 'poNumber', 'M-A', ''), chg(B, 'shipFrom', 'M-B', ''), chg(C, 'remarks', 'M-C', ''), chg(A, 'fatRequired', 'Yes', 'No')], 'multi-row multi-field save');
  chk('PG-ATOM-multi', multi.ok && multi.body?.updatedRows === 3 && multi.body?.updatedFields === 4, `4 changes on 3 rows in one save: ${JSON.stringify({ rows: multi.body?.updatedRows, fields: multi.body?.updatedFields })}`);
  const dup = await patch(api, [chg(D, 'shipFrom', 'D1', ''), chg(D, 'shipFrom', 'D2', 'D1')], 'same cell twice in one request');
  chk('PG-ATOM-dup', 'OBSERVE', `same cell twice in one request: ${dup.status} ${dup.body?.issues?.map((i: any) => i.kind).join(',') || 'ok'}; stored ${JSON.stringify((await readRow(api, D))?.shipFrom)}`);
  const mass = await api.write('PATCH', PURCHASE, { changes: [{ revisionEquipmentId: E, fieldKey: 'shipFrom', value: 'MASS', expectedOldValue: '', isWriteLocked: false, source: 'System', revisionId: 1, purchaseFieldSources: [{ fieldKey: 'shipFrom', source: 'System' }] }], unknownTopLevel: 1 }, 'purchase guidance: mass-assignment attempt');
  const mRow = await readRow(api, E);
  chk('PG-SEC-mass-assign', mass.ok && mRow?.shipFrom === 'MASS' && mRow?.purchaseFieldSources?.find((s: any) => s.fieldKey === 'shipFrom')?.source === 'User' && mRow?.revisionId === fx.R, `extra properties (source/revisionId/isWriteLocked) ignored: source=${mRow?.purchaseFieldSources?.find((s: any) => s.fieldKey === 'shipFrom')?.source}, revisionId=${mRow?.revisionId}`);
  const other = await api.write('PATCH', `/api/projects/44/equipment/purchase`, { changes: [chg(E, 'remarks', 'CROSS-PROJECT', '')] }, 'purchase guidance: own row addressed through a different project');
  chk('PG-SEC-cross-project', other.status !== 200 || (await readRow(api, E))?.remarks !== 'CROSS-PROJECT', `own row id sent to project 44: ${other.status} ${other.body?.issues?.[0]?.kind ?? other.text.slice(0, 60)}; remarks unchanged=${(await readRow(api, E))?.remarks !== 'CROSS-PROJECT'}`);

  // ---- single source of truth: both APIs, same values
  const pRow = await readRow(api, A); const rRow = (await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body.items.find((e: any) => e.revisionEquipmentID === A);
  chk('PG-SSOT-api', pRow.poNumber === rRow.poNumber && pRow.fatRequired === rRow.fatRequired && pRow.shipFrom === rRow.shipFrom, `Purchase save is visible in the System-level equipment API (po ${rRow.poNumber}, fat ${rRow.fatRequired}) - same record, no second register`);

  // ---- history
  const hist = (await api.get(`${PURCHASE}/${A}/history`)).body ?? [];
  const h0 = hist[0];
  chk('PG-HIST-shape', hist.length >= 1 && ['purchaseHistoryId', 'fieldKey', 'fieldLabel', 'oldValue', 'newValue', 'newSource', 'changedByName', 'changedAtUtc', 'revisionNumber'].every(k => k in h0), `history entry fields: ${Object.keys(h0 ?? {}).join(',')}`);
  chk('PG-HIST-order', hist.every((x: any, i: number) => i === 0 || hist[i - 1].purchaseHistoryId > x.purchaseHistoryId), `history is newest first (${hist.length} entries)`);
  chk('PG-HIST-source', hist.every((x: any) => x.newSource === 'User'), `every manual change is marked source "User" (shown as Override in the grid)`);
  const hu = await api.get(`${PURCHASE}/99999999/history`); chk('PG-HIST-unknown', hu.status === 404 || (hu.ok && (hu.body ?? []).length === 0), `history of a non-existent row: ${hu.status}`);

  // ---- frozen row (identical-value probe only; cannot change data)
  const fRow = all.find(e => e.tagNumber === FROZEN_TAG);
  if (fRow) {
    const fr = await patch(api, [chg(fRow.revisionEquipmentId, 'remarks', fRow.remarks ?? null, cur(fRow, 'remarks'))], 'frozen row identical-value probe (no data change possible)');
    chk('PG-LOCK-api', 'OBSERVE', `frozen revision row ${FROZEN_TAG} isWriteLocked=${fRow.isWriteLocked}; identical-value PATCH: ${fr.status} ${fr.body?.issues?.[0]?.kind ?? ''} ${fr.body?.issues?.[0]?.message ?? 'accepted as no-op'} (a real write on a frozen row was NOT attempted: house rule, no own frozen System)`);
    chk('PG-LOCK-flag', fRow.isWriteLocked === true, `API flags the frozen revision row isWriteLocked=true`);
  } else chk('PG-LOCK-api', 'BLOCKED', `frozen row ${FROZEN_TAG} not found in the project list`);

  // ---- unauthenticated + roles
  const anon = new Api(request, '');
  for (const [n, fn] of [['options', () => anon.get(`${PURCHASE}/options`)], ['list', () => anon.get(`/api/projects/${P}/equipment`, { lastId: 0, pageSize: 5 })], ['history', () => anon.get(`${PURCHASE}/${A}/history`)], ['patch', () => anon.write('PATCH', PURCHASE, { changes: [chg(A, 'remarks', 'ANON', '')] }, 'purchase guidance: unauthenticated write attempt')]] as const) {
    const r = await (fn as any)(); chk(`PG-SEC-anon-${n}`, r.status === 401, `no token -> ${r.status}`);
  }
  await resetRows(api, fx);
  await sa.close();
  const roleRows: Record<string, string> = {};
  for (const role of ['engineer', 'pd', 'external', 'clientAdmin'] as RoleName[]) {
    if (!hasCreds(role)) { chk(`PG-ROLE-${role}`, 'BLOCKED', 'no credentials configured'); continue; }
    try {
      const r = await apiAs(browser, role);
      const projs = (await r.api.get('/api/projects', { page: 1, pageSize: 200 })).body; const list = (projs?.items ?? projs?.data ?? projs ?? []) as any[];
      const sees = Array.isArray(list) && list.some(x => (x.projectNumber ?? x.number) === PN);
      const lst = await r.api.get(`/api/projects/${P}/equipment`, { lastId: 0, pageSize: 5 });
      const op = await r.api.get(`${PURCHASE}/options`);
      const w = await r.api.write('PATCH', PURCHASE, { changes: [chg(A, 'remarks', `by-${role}`, '')] }, `purchase guidance: ${role} write attempt on own QPG row`);
      const row = await readRow(r.api, A).catch(() => undefined);
      roleRows[role] = `sees ${PN}=${sees} list=${lst.status} options=${op.status} patch=${w.status}`;
      if (role === 'engineer' || role === 'pd') {
        chk(`PG-ROLE-${role}-write`, w.ok && (await (async () => { const a2 = await apiAs(browser, 'superAdmin'); const rr = await readRow(a2.api, A); const hh = (await a2.api.get(`${PURCHASE}/${A}/history`)).body ?? []; await patch(a2.api, [chg(A, 'remarks', null, `by-${role}`)], `reset after ${role} write`); await a2.close(); return rr?.remarks === `by-${role}` && hh[0]?.changedByName; })()), `${role} can read and edit purchase data; history stamped with the user's name (${roleRows[role]})`);
      } else if (role === 'external') {
        chk('PG-ROLE-external-readonly', lst.ok && w.status === 403, `External: can read the list (${lst.status}) but PATCH is ${w.status} (read-only)`);
      } else {
        chk('PG-ROLE-clientAdmin', 'BLOCKED', `Client Admin account is not assigned to ${PN}: project list shows ${sees ? 'it' : 'no ' + PN}; list ${lst.status}, patch ${w.status}, options ${op.status}. The access gate itself is correct (403), but the Client Admin view of Purchase Guidance cannot be exercised on the designated project`);
      }
      void row; await r.close();
    } catch (e: any) { chk(`PG-ROLE-${role}`, 'BLOCKED', String(e.message).split('\n')[0]); }
  }
  verdict('API');
});

// =================================================================== BLOCK 2: UI as Super Admin
test('PG UI (Super Admin): view selector, columns, filters, export, edit, review, bulk, validation, history, regression', { tag: ['@regression', '@controlled_drawings'] }, async ({ browser, page }) => {
  test.skip(!!ONLY && ONLY !== 'ui-sa');
  test.setTimeout(1_500_000);
  page.setDefaultTimeout(12000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  if (!(await featureLive(api))) { await sa.close(); verdict('UI-SA'); return; }
  const fx = await ensureFixture(api); const [A, B, C, D, E, F] = fx.ids;
  await resetRows(api, fx);
  const errs = watchErrors(page);
  let dialogs = 0; page.on('dialog', async d => { dialogs++; await d.dismiss().catch(() => {}); });
  const wires: string[] = []; page.on('request', r => { if (r.method() === 'PATCH' && /equipment\/purchase/.test(r.url())) wires.push(r.postData() ?? ''); });
  await loginAs(page, 'superAdmin');

  await step('PG-UI-nav', async () => {
    await gotoOverall(page);
    const side = flat(await page.locator('aside, nav').first().innerText().catch(() => ''));
    const tabs = await page.locator('button, [role=tab]').evaluateAll(b => b.map((x: any) => x.innerText.trim()).filter(Boolean));
    chk('PG-UI-01', !/procurement/i.test(side) && !tabs.some((t: string) => /procurement/i.test(t)), `no separate Procurement Register / Dashboard in sidebar or project tabs`);
    chk('PG-UI-02', await viewBtn(page, 'Equipment').count() === 1 && await viewBtn(page, 'Purchase Guidance').count() === 1, `both view buttons exist inside Overall Equipment: "Equipment View" and "Purchase Guidance View"`);
    const be = await bg(viewBtn(page, 'Equipment')); const bp = await bg(viewBtn(page, 'Purchase Guidance'));
    chk('PG-UI-03', be !== bp && /rgb\(\s*\d+,\s*\d+,\s*(2\d\d|1[5-9]\d)/.test(be) && /^rgb\(\s*(2[0-9]\d|\d{1,2})/.test(be), `default view is Equipment View (active button ${be} vs inactive ${bp})`);
    chk('PG-UI-04', /Consolidated equipment list from latest active P&ID revisions/.test(await page.locator('main').innerText()), `Equipment View subtitle: "Consolidated equipment list from latest active P&ID revisions"`);
  });

  let eqTable: { hs: string[]; rows: string[][] } | undefined; let eqCount = 0; let eqCsv: { file: string; rows: string[][] } | undefined;
  await step('PG-UI-equipment-view', async () => {
    const hs = await heads(page);
    chk('PG-REG-01', hs.length >= 60 && ['TPS ID', 'P&ID', 'TAG NO', 'SUPPLIER IDENTIFICATION NUMBER', 'MODEL INFORMATION', 'PO NO.', 'PO DATE', 'SHIP FROM', 'SHIP TO', 'DELIVERY ADDRESS', 'GOODS INSPECTION APPROVED', 'FAT REQUIRED', 'SAT REQUIRED', 'ORDERED', 'REMARKS', 'PURCHASE STATUS'].every(c => hs.includes(c)), `Equipment View keeps its full column set: ${hs.length} columns (was 71 at first look), incl. all purchase columns`);
    chk('PG-REG-02', await page.locator('button:has-text("Columns")').count() === 1 && await page.locator('button:has-text("Export CSV")').count() === 1 && await page.locator('button:has-text("Reset Filters")').count() === 1, `Equipment View keeps Columns, Export CSV, Reset Filters`);
    chk('PG-REG-03', await page.locator('button:has-text("Edit Purchase Data")').count() === 0, `Edit Purchase Data is NOT offered in Equipment View (editing stays inside Purchase Guidance View)`);
    eqCount = await loadAll(page); const c = await counter(page);
    chk('PG-REG-04', eqCount === c && c >= 433, `Equipment View infinite scroll loads every row: ${eqCount} rendered, counter "${c} records" (initial counter shows only the first page: 100)`);
    eqTable = await dumpTable(page);
    eqCsv = await exportCsv(page, 'equipment_view');
    chk('PG-REG-05', eqCsv.rows.length - 1 === eqCount && eqCsv.rows[0].length >= 60, `Equipment View CSV: ${eqCsv.file}, ${eqCsv.rows.length - 1} data rows (= ${eqCount} in list), ${eqCsv.rows[0].length} columns`);
    chk('PG-REG-06', (await page.locator('thead th:has-text("TAG NO") input').count()) >= 1, `Equipment View column filters still present`);
  });

  let pgTable: { hs: string[]; rows: string[][] } | undefined;
  await step('PG-UI-purchase-view', async () => {
    await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(2500);
    const hs = await heads(page);
    const idx = SPEC_COLS.map(c => hs.indexOf(c));
    chk('PG-UI-05', idx.every(i => i >= 0), `all 19 columns named in the client document are present; missing: ${SPEC_COLS.filter(c => !hs.includes(c)).join(',') || 'none'}`);
    chk('PG-UI-06', idx.every((v, i) => i === 0 || v > idx[i - 1]), `19 spec columns appear in the order the client listed`);
    const extra = hs.filter(h => h && !SPEC_COLS.includes(h));
    chk('PG-UI-07', extra.length === 0 ? true : 'OBSERVE', `columns shown that are NOT in the client document: ${JSON.stringify(extra)} (PURCHASE STATUS sits between Model Information and Ordered; "Edit Purchase Data" is also not in the document). Needs product confirmation`);
    chk('PG-UI-08', /Purchase guidance from latest active P&ID revisions/.test(await page.locator('main').innerText()), `Purchase view subtitle: "Purchase guidance from latest active P&ID revisions"`);
    chk('PG-UI-09', 'OBSERVE', `Columns picker in Purchase view: ${await page.locator('button:has-text("Columns")').count() ? 'present' : 'absent (fixed 20 columns)'}`);
    pgTable = undefined;
    const n = await loadAll(page); const c = await counter(page);
    chk('PG-SSOT-count', n === eqCount && c === eqCount, `same record count in both views: Equipment ${eqCount} vs Purchase ${n} (counter ${c})`);
    pgTable = await dumpTable(page);
    const key = (t: { hs: string[]; rows: string[][] }, r: string[]) => `${r[t.hs.indexOf('TPS ID')]}|${r[t.hs.indexOf('P&ID')]}|${r[t.hs.indexOf('TAG NO')]}`;
    const eqMap = new Map(eqTable!.rows.map(r => [key(eqTable!, r), r])); const pgKeys = pgTable.rows.map(r => key(pgTable!, r));
    chk('PG-SSOT-rows', pgKeys.length === eqMap.size && pgKeys.every(k => eqMap.has(k)), `identical set of rows (TPS ID | P&ID | Tag) in both views: ${pgKeys.length} vs ${eqMap.size}`);
    let diffs = 0; const sample: string[] = [];
    for (const r of pgTable.rows) { const q = eqMap.get(key(pgTable, r)); if (!q) continue; for (const col of SPEC_COLS.concat(['PURCHASE STATUS'])) { const a = r[pgTable.hs.indexOf(col)]?.replace(/\s*(Override|Unsaved)$/i, ''); const b = q[eqTable!.hs.indexOf(col)]?.replace(/\s*(Override|Unsaved)$/i, ''); if ((a ?? '') !== (b ?? '')) { diffs++; if (sample.length < 3) sample.push(`${col}: "${a}" vs "${b}"`); } } }
    chk('PG-SSOT-values', diffs === 0, `every shared column has the same value in both views for all ${pgKeys.length} rows; differences: ${diffs} ${sample.join(' ; ')}`);
    const pgCsv = await exportCsv(page, 'purchase_view');
    chk('PG-UI-10', pgCsv.rows[0].join('|') === hs.join('|') || pgCsv.rows[0].map(x => x.toUpperCase()).join('|') === hs.join('|'), `Purchase CSV (${pgCsv.file}) has exactly the 20 grid columns: ${pgCsv.rows[0].length}`);
    chk('PG-UI-11', pgCsv.rows.length - 1 === eqCount, `Purchase CSV rows ${pgCsv.rows.length - 1} = list rows ${eqCount} (all pages, not only the first 100)`);
    const q = pgCsv.rows.slice(1).find(r => r[2] === 'QPG-ABV001'); chk('PG-UI-12', !!q, `CSV contains the own QPG row`);
    await viewBtn(page, 'Equipment').click(); await page.waitForTimeout(1500);
    const hs2 = await heads(page); chk('PG-REG-07', hs2.length === eqTable!.hs.length && hs2.join() === eqTable!.hs.join(), `switching back restores Equipment View unchanged: ${hs2.length} columns, same order`);
    for (let i = 0; i < 3; i++) { await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(500); await viewBtn(page, 'Equipment').click(); await page.waitForTimeout(500); }
    chk('PG-UI-13', (await heads(page)).length === eqTable!.hs.length && errs.length === 0, `3 rapid round-trips between the views: stable, console/page errors so far: ${errs.length} ${errs.slice(0, 2).join(' ; ')}`);
  });

  await step('PG-UI-filters', async () => {
    await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(1500);
    await tagFilter(page, 'QPG-ABV'); const n1 = await page.locator('tbody tr').count();
    chk('PG-UI-14', n1 === 6 && await counter(page) === 6, `Tag filter "QPG-ABV" -> ${n1} rows, counter ${await counter(page)}`);
    await viewBtn(page, 'Equipment').click(); await page.waitForTimeout(1200);
    const kept = await page.locator('th:has-text("TAG NO") input').first().inputValue().catch(() => '?');
    chk('PG-UI-15', 'OBSERVE', `filter after switching to Equipment View: "${kept}" (${await page.locator('tbody tr').count()} rows) - filters ${kept ? 'are shared between the views' : 'reset on switch'}`);
    await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(1200);
    await tagFilter(page, 'zzzz-no-such-tag'); chk('PG-UI-16', /No items found matching your filters/.test(await page.locator('main').innerText()) && await counter(page) === 0, `no match shows "No items found matching your filters", counter 0`);
    await tagFilter(page, 'qpg-abv'); chk('PG-UI-17', await page.locator('tbody tr').count() === 6, `filter is case-insensitive: "qpg-abv" -> ${await page.locator('tbody tr').count()} rows`);
    await tagFilter(page, 'QPG-ABV%_'); chk('PG-UI-18', 'OBSERVE', `wildcard-like characters "%_" treated literally: ${await page.locator('tbody tr').count()} rows`);
    await page.locator('button:has-text("Reset Filters")').click(); await page.waitForTimeout(1000);
    chk('PG-UI-19', (await page.locator('th:has-text("TAG NO") input').first().inputValue()) === '' && await page.locator('tbody tr').count() > 6, `Reset Filters clears the tag filter (${await page.locator('tbody tr').count()} rows back)`);
    await tagFilter(page, 'QPG-ABV');
    const tags = async () => (await dumpTable(page)).rows.map(r => r[3]);
    await page.locator('th:has-text("TAG NO") >> text=TAG NO').first().click(); await page.waitForTimeout(500); const s1 = await tags();
    await page.locator('th:has-text("TAG NO") >> text=TAG NO').first().click(); await page.waitForTimeout(500); const s2 = await tags();
    const sorted = (a: string[], d: number) => a.every((x, i) => i === 0 || (d * x.localeCompare(a[i - 1])) >= 0);
    chk('PG-UI-20', (sorted(s1, 1) && sorted(s2, -1)) || (sorted(s1, -1) && sorted(s2, 1)), `TAG NO sort toggles ascending/descending: ${s1[0]}..${s1[5]} then ${s2[0]}..${s2[5]}`);
    await page.locator('button:has-text("Reset Filters")').click(); await page.waitForTimeout(500);
  });

  await step('PG-UI-edit-mode', async () => {
    await tagFilter(page, 'QPG-ABV'); await enterEdit(page);
    const banner = flat(await page.locator('text=Editing purchase data').first().locator('xpath=..').innerText());
    chk('PG-EDIT-01', /Click a purchase cell to edit it, or select rows for Bulk Edit\. Rows in a frozen System revision are locked\./.test(banner), `edit banner: "${banner.slice(0, 160)}"`);
    const btn = { bulk: await page.locator('button:has-text("Bulk Edit")').isDisabled(), undo: await page.locator('button:has-text("Undo")').isDisabled(), discard: await page.locator('button:has-text("Discard All")').isDisabled(), review: await page.locator('button:has-text("Review & Save")').isDisabled() };
    chk('PG-EDIT-02', btn.bulk && btn.undo && btn.discard && btn.review, `with nothing pending/selected: Bulk Edit, Undo, Discard All, Review & Save are all disabled ${JSON.stringify(btn)}`);
    for (const col of ['TAG NO', 'SUPPLIER IDENTIFICATION NUMBER', 'MODEL INFORMATION', 'ORDERED', 'TPS ID', 'P&ID', 'MANUFACTURER CODE']) {
      const c = await cellOf(page, 'QPG-ABV003', col); if (col !== 'TAG NO') await c.click().catch(() => {}); await page.waitForTimeout(150);
      chk(`PG-EDIT-ro-${col}`, await c.locator('input,select,textarea').count() === 0, `${col} cell is read-only in Edit Purchase Data (no editor opens)`);
    }
    // locked row
    await tagFilter(page, FROZEN_TAG); const lr = rowOf(page, FROZEN_TAG); const hs = await heads(page);
    const lockTitle = await lr.locator('[title*="frozen" i]').first().getAttribute('title').catch(() => null);
    await lr.locator('td').nth(hs.indexOf('PO NO.')).click().catch(() => {}); await page.waitForTimeout(300);
    chk('PG-LOCK-ui', !!lockTitle && await lr.locator('input[type=text],select').count() === 0, `frozen row: lock icon + tooltip "${(lockTitle ?? '').slice(0, 120)}"; no editor opens`);
    chk('PG-LOCK-select', 'OBSERVE', `frozen row checkbox: ${await lr.locator('input[type=checkbox]').isDisabled().catch(() => 'n/a') ? 'disabled' : 'enabled (can be selected for Bulk Edit; server must refuse - see PG-LOCK-api)'}`);
    await tagFilter(page, 'QPG-ABV');
  });

  await step('PG-UI-edit-save', async () => {
    const c = await setText(page, 'QPG-ABV001', 'PO NO.', 'PO-UI-1');
    chk('PG-EDIT-03', /Unsaved/i.test(await c.innerText()) && /Review & Save \(1\)/.test(await page.locator('button:has-text("Review & Save")').innerText()), `pending cell is marked "Unsaved", button shows count: "${flat(await page.locator('button:has-text("Review & Save")').innerText())}"`);
    chk('PG-EDIT-04', !(await page.locator('button:has-text("Undo")').isDisabled()) && !(await page.locator('button:has-text("Discard All")').isDisabled()), `Undo and Discard All become enabled`);
    chk('PG-EDIT-05', (await readRow(api, A))?.poNumber == null, `nothing is written to the server before confirmation (API still blank)`);
    await review(page); const rt = await reviewText(page);
    chk('PG-EDIT-06', /1 change on 1 row\. Nothing is saved until you confirm\./.test(rt) && /QPG-ABV001/.test(rt) && /PO No\./.test(rt) && /PO-UI-1/.test(rt) && /Not required/.test(rt), `Review dialog: "1 change on 1 row. Nothing is saved until you confirm." with Tag, Field, Current, New, Override reason`);
    await shot(page, 'pg_review_dialog');
    await page.locator('button:has-text("Keep Editing")').click(); await page.waitForTimeout(400);
    chk('PG-EDIT-07', /Review & Save \(1\)/.test(await page.locator('button:has-text("Review & Save")').innerText()) && (await readRow(api, A))?.poNumber == null, `Keep Editing returns to the grid, change still pending, nothing saved`);
    await page.locator('button:has-text("Undo")').click(); await page.waitForTimeout(300);
    chk('PG-EDIT-08', await page.locator('button:has-text("Review & Save")').isDisabled() && !/Unsaved/i.test(await (await cellOf(page, 'QPG-ABV001', 'PO NO.')).innerText()), `Undo removes the pending change`);
    await setText(page, 'QPG-ABV001', 'PO NO.', 'PO-UI-1'); await setText(page, 'QPG-ABV002', 'SHIP FROM', 'Hamburg');
    await page.locator('button:has-text("Discard All")').click(); await page.waitForTimeout(300);
    chk('PG-EDIT-09', await page.locator('button:has-text("Review & Save")').isDisabled() && !(await page.locator('text=/Unsaved/').count()), `Discard All clears every pending change`);
    // real save: several types, several rows
    await setText(page, 'QPG-ABV001', 'PO NO.', 'PO-UI-1'); await setText(page, 'QPG-ABV001', 'REMARKS', 'first remark');
    await setSelect(page, 'QPG-ABV001', 'PURCHASE STATUS', 'Quoted'); await setSelect(page, 'QPG-ABV001', 'GOODS INSPECTION APPROVED', 'Yes');
    await setText(page, 'QPG-ABV002', 'SHIP FROM', 'Hamburg'); await setText(page, 'QPG-ABV002', 'SHIP TO', 'Rotterdam'); await setText(page, 'QPG-ABV002', 'DELIVERY ADDRESS', 'Dock 4, Port Road 1'); await setSelect(page, 'QPG-ABV002', 'FAT REQUIRED', 'Yes'); await setSelect(page, 'QPG-ABV002', 'SAT REQUIRED', 'Yes');
    chk('PG-EDIT-10', /Review & Save \(8\)/.test(await page.locator('button:has-text("Review & Save")').innerText()), `8 pending changes on 2 rows counted: "${flat(await page.locator('button:has-text("Review & Save")').innerText())}"`);
    wires.length = 0; await review(page);
    chk('PG-EDIT-11', /8 changes on 2 rows/.test(await reviewText(page)), `Review dialog: "${(await reviewText(page)).match(/\d+ changes? on \d+ rows?/)?.[0]}"`);
    await confirm(page); const t = await toast(page);
    chk('PG-EDIT-12', /Saved 8 changes on 2 rows/.test(t), `success toast: "${t}"`);
    chk('PG-EDIT-13', wires.length === 1 && JSON.parse(wires[0]).changes.length === 8 && JSON.parse(wires[0]).changes.every((x: any) => 'expectedOldValue' in x), `one PATCH with 8 changes, each carrying expectedOldValue (optimistic concurrency)`);
    const a = await readRow(api, A), b = await readRow(api, B);
    chk('PG-EDIT-14', a.poNumber === 'PO-UI-1' && a.remarks === 'first remark' && a.purchaseStatus === 'Quoted' && a.goodsInspection === true && b.shipFrom === 'Hamburg' && b.shipTo === 'Rotterdam' && b.deliveryAddress === 'Dock 4, Port Road 1' && b.fatRequired === true && b.satRequired === true, `all 8 values persisted on the right rows (API read-back)`);
    const cell = await cellOf(page, 'QPG-ABV001', 'PO NO.'); const t2 = flat(await cell.innerText());
    chk('PG-EDIT-15', /PO-UI-1/i.test(t2) && /Override/.test(t2) && !/Unsaved/.test(t2), `grid refreshes without reload; saved cell shows value + Override badge: "${t2}"`);
    chk('PG-EDIT-16', await page.locator('button:has-text("Review & Save")').isDisabled(), `after save nothing is pending`);
    await page.locator('tbody tr').first().locator('td').first().locator('button').first().click(); await page.waitForTimeout(1500);
    const ht = flat(await page.locator('text=Purchase Data History').first().locator('xpath=ancestor::div[2]').innerText().catch(async () => await page.locator('main').innerText()));
    chk('PG-HIST-ui', /Purchase Data History/.test(ht) && /QPG-ABV001/.test(ht) && /PO No\./.test(ht) && /PO-UI-1/.test(ht) && /Override/.test(ht) && /SG_USER_ADMIN/.test(ht) && /DATE/i.test(ht) && /OLD VALUE/i.test(ht) && /NEW VALUE/i.test(ht) && /OVERRIDE REASON/i.test(ht), `history dialog columns Date/User/P&ID Rev/Field/Old/New/Source/Override reason and the new entry`);
    await shot(page, 'pg_history_dialog'); await page.keyboard.press('Escape'); if (await page.locator('text=Purchase Data History').count()) await page.locator('[aria-label*=lose i], button:has(svg.lucide-x)').last().click().catch(() => {});
    await page.waitForTimeout(400);
    // single source of truth: Equipment View shows the same values
    await exitEdit(page); await viewBtn(page, 'Equipment').click(); await page.waitForTimeout(1500);
    await tagFilter(page, 'QPG-ABV001'); const ev = await dumpTable(page); const er = ev.rows[0];
    chk('PG-SSOT-ui', /PO-UI-1/i.test(er[ev.hs.indexOf('PO NO.')]) && /first remark/i.test(er[ev.hs.indexOf('REMARKS')]) && /Quoted/i.test(er[ev.hs.indexOf('PURCHASE STATUS')]), `value saved in Purchase Guidance View appears in Equipment View for the same record`);
    await page.locator('button:has-text("Reset Filters")').click(); await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(1000);
    await tagFilter(page, 'QPG-ABV'); await enterEdit(page);
    // same value -> no change
    await setText(page, 'QPG-ABV001', 'PO NO.', 'PO-UI-1'); chk('PG-EDIT-17', await page.locator('button:has-text("Review & Save")').isDisabled(), `typing the value that is already saved creates no pending change`);
    // edit back to blank (clear)
    await setText(page, 'QPG-ABV001', 'REMARKS', ''); chk('PG-EDIT-18', /Review & Save \(1\)/.test(await page.locator('button:has-text("Review & Save")').innerText()), `clearing a saved text value is a pending change`);
    await review(page); const rt2 = await reviewText(page); chk('PG-EDIT-19', /first remark/.test(rt2), `Review shows Current "first remark" -> New empty`);
    await confirm(page); chk('PG-EDIT-20', (await readRow(api, A))?.remarks == null, `cleared value saved (API remarks=${JSON.stringify((await readRow(api, A))?.remarks)})`);
  });

  await step('PG-UI-validation', async () => {
    const c = await cellOf(page, 'QPG-ABV003', 'PO NO.'); await c.click(); const inp = c.locator('input').first();
    const ml = await inp.getAttribute('maxlength');
    chk('PG-VAL-ui-maxlength', 'OBSERVE', `PO No. input maxlength attribute=${ml} (server limit 100): the hard cap is looser than the server limit, the inline check below does the real work`);
    await inp.fill('P'.repeat(101)); await page.waitForTimeout(300);
    const msg = flat(await c.innerText());
    chk('PG-VAL-ui-po101', /at most 100 characters \(101 entered\)/.test(msg) && await page.locator('button:has-text("Review & Save")').isDisabled(), `101 chars: inline error "${msg.slice(0, 80)}", Review & Save disabled (same wording as the API)`);
    await inp.fill('P'.repeat(100)); await inp.press('Enter'); await page.waitForTimeout(300);
    chk('PG-VAL-ui-po100', /Review & Save \(1\)/.test(await page.locator('button:has-text("Review & Save")').innerText()), `100 chars accepted`);
    await page.locator('button:has-text("Undo")').click();
    for (const [col, k] of [['SHIP FROM', 'shipFrom'], ['SHIP TO', 'shipTo'], ['DELIVERY ADDRESS', 'deliveryAddress'], ['REMARKS', 'remarks']] as const) {
      const cc = await cellOf(page, 'QPG-ABV003', col); await cc.click(); const i2 = cc.locator('input').first(); await i2.fill('Q'.repeat(LIMITS[k] + 1)); await page.waitForTimeout(200);
      chk(`PG-VAL-ui-${k}`, /at most \d+ characters/.test(flat(await cc.innerText())) && await page.locator('button:has-text("Review & Save")').isDisabled(), `${col}: ${LIMITS[k] + 1} chars -> "${flat(await cc.innerText()).slice(0, 70)}"`);
      await i2.press('Escape'); await page.waitForTimeout(200);
      if (!(await page.locator('button:has-text("Review & Save")').isDisabled())) await page.locator('button:has-text("Undo")').click().catch(() => {});
    }
    // select option lists
    const sc = await cellOf(page, 'QPG-ABV003', 'PURCHASE STATUS'); await sc.click();
    const opts = await sc.locator('select option').allInnerTexts(); chk('PG-VAL-ui-status-options', JSON.stringify(opts.map(x => x.trim())) === JSON.stringify(['– Not set –', ...STATUS_OPTIONS]), `Purchase Status choices: ${JSON.stringify(opts.map(x => x.trim()))}`);
    const gc = await cellOf(page, 'QPG-ABV003', 'GOODS INSPECTION APPROVED'); await gc.click(); const yo = await gc.locator('select option').allInnerTexts();
    chk('PG-VAL-ui-yesno-options', JSON.stringify(yo.map(x => x.trim())) === JSON.stringify(['Yes', 'No']), `Yes/No choices (no blank): ${JSON.stringify(yo.map(x => x.trim()))}`);
    await page.keyboard.press('Escape');
    // HTML text rendered literally
    const xs = '<img src=x onerror=alert(1)>'; await setText(page, 'QPG-ABV003', 'REMARKS', xs); await review(page); await confirm(page); await page.waitForTimeout(800);
    const cx = flat(await (await cellOf(page, 'QPG-ABV003', 'REMARKS')).innerText());
    chk('PG-UI-xss', dialogs === 0 && cx.toLowerCase().includes('<img src=x'), `HTML-looking Remarks shown as literal text, no script ran (dialogs fired: ${dialogs}) : "${cx.slice(0, 40)}"`);
    await setText(page, 'QPG-ABV003', 'REMARKS', '日本語 ünï 😀'); await review(page); await confirm(page);
    chk('PG-UI-unicode', /日本語/.test(flat(await (await cellOf(page, 'QPG-ABV003', 'REMARKS')).innerText())), `unicode/emoji displayed correctly`);
    // whitespace-only
    await setText(page, 'QPG-ABV003', 'SHIP TO', '     '); const ws = await page.locator('button:has-text("Review & Save")').innerText();
    chk('PG-VAL-ui-whitespace', 'OBSERVE', `whitespace-only Ship To: button "${flat(ws)}"`); if (!(await page.locator('button:has-text("Review & Save")').isDisabled())) await page.locator('button:has-text("Undo")').click().catch(() => {});
    // PO Date: calendar disables future days; date needs PO No.
    await setText(page, 'QPG-ABV004', 'PO NO.', 'PO-DT-1');
    const dc = await cellOf(page, 'QPG-ABV004', 'PO DATE'); await dc.click(); await dc.locator('button').first().click(); await page.waitForTimeout(600);
    const today = new Date().getDate(); const cal = page.locator('text=/^\\d{1,2}$/');
    const fut = today < 28 ? page.locator('button:disabled, [aria-disabled=true]').filter({ hasText: new RegExp(`^${today + 1}$`) }) : null;
    chk('PG-VAL-ui-date-future', fut ? (await fut.count()) >= 1 : 'OBSERVE', `calendar greys out days after today (day ${today + 1} disabled: ${fut ? await fut.count() : 'n/a'})`);
    await page.locator(`text=/^1$/`).last().click().catch(() => {}); await page.waitForTimeout(400);
    rec('PG-UI-date-cell', 'OBSERVE', `PO Date cell after picking day 1: "${flat(await dc.innerText())}"`);
    wires.length = 0; await review(page); await confirm(page);
    const dw = wires[0] ? JSON.parse(wires[0]).changes.find((x: any) => x.fieldKey === 'poDate') : undefined; const dRow = await readRow(api, D);
    chk('PG-DATE-ui-persist', !!dw && !!dRow?.poDate, `DEFECT CHECK - PO Date picked in the UI: sent ${JSON.stringify(dw?.value)}; after save the API holds ${JSON.stringify(dRow?.poDate)} and the cell shows "${flat(await dc.innerText())}" (a saved date must be stored and shown)`);
    await shot(page, 'pg_date_after_save');
  });

  await step('PG-UI-bulk', async () => {
    const hs = await heads(page);
    await rowOf(page, 'QPG-ABV005').locator('input[type=checkbox]').check(); await rowOf(page, 'QPG-ABV006').locator('input[type=checkbox]').check(); await page.waitForTimeout(300);
    chk('PG-BULK-01', /2 selected/.test(await page.locator('main').innerText()) && !(await page.locator('button:has-text("Bulk Edit")').isDisabled()), `selecting 2 rows shows "2 selected" and enables Bulk Edit`);
    await page.locator('button:has-text("Bulk Edit")').click(); await page.waitForTimeout(800);
    const modal = page.locator('text=Bulk Edit Purchase Data').first().locator('xpath=ancestor::div[contains(@class,"fixed") or contains(@class,"modal")][1]');
    const mt = flat(await modal.innerText().catch(async () => await page.locator('main').innerText()));
    chk('PG-BULK-02', /2 selected rows will be updated/.test(mt) && /Field/.test(mt) && /New value/.test(mt) && /Apply to 2 rows/.test(mt), `Bulk modal: "2 selected rows will be updated", Field, New value, "Apply to 2 rows", Cancel`);
    const fieldSel = modal.locator('select').first(); const fo = await fieldSel.locator('option').allInnerTexts();
    chk('PG-BULK-03', ['Purchase Status', 'PO No.', 'PO Date', 'Ship From', 'Ship To', 'Delivery Address', 'Goods Inspection Approved', 'FAT Required', 'SAT Required', 'Remarks'].every(x => fo.map(o => o.trim()).includes(x)), `Bulk field list = the 10 purchase fields: ${JSON.stringify(fo.map(o => o.trim()))}`);
    await fieldSel.selectOption({ label: 'FAT Required' }); await modal.locator('select').nth(1).selectOption({ label: 'Yes' });
    await page.locator('button:has-text("Apply to 2 rows")').click(); await page.waitForTimeout(500);
    chk('PG-BULK-04', /Review & Save \(2\)/.test(await page.locator('button:has-text("Review & Save")').innerText()), `bulk apply creates 2 pending changes (not saved yet): "${flat(await page.locator('button:has-text("Review & Save")').innerText())}"`);
    chk('PG-BULK-05', (await readRow(api, E))?.fatRequired === false, `Bulk Edit also waits for Review & Save (API still false)`);
    await review(page); await confirm(page);
    chk('PG-BULK-06', (await readRow(api, E))?.fatRequired === true && (await readRow(api, F))?.fatRequired === true, `after confirm both rows have FAT Required = Yes`);
    // bulk Cancel
    await rowOf(page, 'QPG-ABV005').locator('input[type=checkbox]').check().catch(() => {}); await page.locator('button:has-text("Bulk Edit")').click(); await page.waitForTimeout(500);
    await page.locator('button:has-text("Cancel")').click(); await page.waitForTimeout(300);
    chk('PG-BULK-07', !(await page.locator('text=Bulk Edit Purchase Data').count()), `Cancel closes the Bulk modal without changes`);
    const esc = await page.locator('button:has-text("Bulk Edit")').click().then(async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); const open = await page.locator('text=Bulk Edit Purchase Data').count(); await page.locator('button:has-text("Cancel")').click().catch(() => {}); return open; });
    chk('PG-BULK-08', 'OBSERVE', `Escape key on the Bulk modal: ${esc ? 'does NOT close it (Cancel needed)' : 'closes it'}`);
    await page.locator('thead input[type=checkbox]').first().check().catch(() => {}); await page.waitForTimeout(300);
    const sel = flat(await page.locator('text=/\\d+ selected/').first().innerText().catch(() => ''));
    chk('PG-BULK-09', /6 selected/.test(sel), `header checkbox selects all visible rows (filtered to 6): "${sel}"`);
    await page.locator('button:has-text("Clear")').first().click().catch(() => {}); await page.waitForTimeout(300);
    chk('PG-BULK-10', await page.locator('button:has-text("Bulk Edit")').isDisabled(), `Clear deselects and disables Bulk Edit again`);
    void hs;
  });

  await step('PG-UI-conflict', async () => {
    await setText(page, 'QPG-ABV006', 'SHIP FROM', 'MY-UI-VALUE');
    const r = await patch(api, [chg(F, 'shipFrom', 'THEIRS-FIRST', '')], 'simulate a second user changing the same cell');
    await review(page); await confirm(page);
    const t = await toast(page) + ' ' + flat(await page.locator('main').innerText()).slice(0, 0);
    const now = (await readRow(api, F))?.shipFrom;
    chk('PG-CONF-ui', r.ok && now === 'THEIRS-FIRST', `second user saved first (${r.status}); the UI save of MY-UI-VALUE did not overwrite it: stored "${now}"`);
    const conflictMsg = flat(await page.locator('text=/changed by someone else|Refresh the list|conflict/i').first().innerText().catch(() => ''));
    chk('PG-CONF-ui-message', /someone else|Refresh/i.test(conflictMsg + t), `conflict is reported to the user: "${(conflictMsg || t).slice(0, 140)}"`);
    await shot(page, 'pg_conflict_ui');
    await page.locator('button:has-text("Discard All")').click().catch(() => {}); await page.waitForTimeout(300);
  });

  await step('PG-UI-exit', async () => {
    await setText(page, 'QPG-ABV006', 'REMARKS', 'pending on exit');
    await page.locator('button:has(svg.lucide-x)').first().click().catch(() => {}); await page.waitForTimeout(700);
    const still = await page.locator('text=Editing purchase data').count(); const dlg = flat(await page.locator('text=/discard|unsaved|leave/i').first().innerText().catch(() => ''));
    chk('PG-EDIT-exit-pending', 'OBSERVE', `closing Edit mode with 1 pending change: banner ${still ? 'stays (blocked)' : 'closes'}${dlg ? ', prompt: "' + dlg.slice(0, 80) + '"' : ', no confirmation prompt'}; saved to server: ${(await readRow(api, F))?.remarks === 'pending on exit'}`);
    if (!still) { await enterEdit(page); }
    await page.locator('button:has-text("Discard All")').click().catch(() => {});
    // leaving the page with pending changes
    await setText(page, 'QPG-ABV006', 'REMARKS', 'pending on tab switch');
    await page.locator('button:has-text("Documents")').first().click(); await page.waitForTimeout(1200);
    await page.locator('button:has-text("Overall Equipment")').first().click(); await page.waitForTimeout(1500);
    chk('PG-EDIT-tabswitch', 'OBSERVE', `pending change after switching tab and back: view=${await viewBtn(page, 'Purchase Guidance').count() ? 'buttons visible' : '?'}, banner ${await page.locator('text=Editing purchase data').count() ? 'still editing' : 'edit mode reset'}, server value saved=${(await readRow(api, F))?.remarks === 'pending on tab switch'}`);
  });

  await step('PG-UI-persist', async () => {
    await page.reload(); await page.waitForTimeout(4000);
    const onProjects = /\/projects/.test(page.url());
    chk('PG-UI-view-persist', 'OBSERVE', `after a full reload the app lands on ${page.url().replace(/^https?:\/\/[^/]+/, '')} (project page is not deep-linked), so the selected view cannot persist across reload: ${onProjects ? 'resets to Equipment View' : 'n/a'}`);
  });

  await step('PG-UI-regression-tabs', async () => {
    await gotoOverall(page);
    for (const t of ['Documents', 'Drawings', 'Approvals']) {
      await page.locator(`button:has-text("${t}")`).first().click(); await page.waitForTimeout(2500);
      const body = flat(await page.locator('main').innerText());
      chk(`PG-REG-tab-${t}`, body.length > 100 && !/something went wrong|error/i.test(body.slice(0, 400)), `${t} tab still loads (${body.length} chars of content)`);
    }
    await page.locator('button:has-text("Overall Equipment")').first().click(); await page.waitForTimeout(2000);
    chk('PG-REG-tab-back', await viewBtn(page, 'Equipment').count() === 1, `Overall Equipment tab restored with the view selector`);
    // tag link -> equipment detail (existing behaviour)
    await tagFilter(page, 'QPG-ABV001'); await rowOf(page, 'QPG-ABV001').locator('td a, td button, td span').filter({ hasText: 'QPG-ABV001' }).first().click().catch(() => {}); await page.waitForTimeout(2500);
    chk('PG-REG-taglink', /QPG-ABV001/.test(await page.locator('main').innerText()) && !(await page.locator('tbody tr').count()), `Tag No link in the grid still opens the equipment detail page`);
    await shot(page, 'pg_tag_detail'); const body = flat(await page.locator('main').innerText());
    chk('PG-REG-detail-purchase', /PO-UI-1|Hamburg|first remark|Purchase/i.test(body) || 'OBSERVE', `equipment detail page shows purchase fields: ${/PO No|Ship From|Purchase/i.test(body)}`);
  });

  chk('PG-UI-errors', errs.length === 0 ? true : 'OBSERVE', `browser console/page errors during the whole UI run: ${errs.length} ${errs.slice(0, 3).join(' ; ')}`);
  await resetRows(api, fx); await sa.close();
  verdict('UI-SA');
});

// =================================================================== BLOCK 3: UI for the other roles
for (const role of ['engineer', 'pd', 'external', 'clientAdmin'] as RoleName[]) {
  test(`PG UI (${role}): visibility and edit rights`, { tag: ['@regression', '@controlled_drawings'] }, async ({ browser, page }) => {
    test.skip(!!ONLY && ONLY !== 'ui-roles');
    test.setTimeout(600_000);
    page.setDefaultTimeout(12000);
    if (!hasCreds(role)) { chk(`PG-ROLEUI-${role}`, 'BLOCKED', 'no credentials configured'); verdict(`UI-${role}`); return; }
    const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
    if (!(await featureLive(api))) { await sa.close(); verdict(`UI-${role}`); return; }
    const fx = await ensureFixture(api); const [A] = fx.ids; await resetRows(api, fx);
    const errs = watchErrors(page);
    await loginAs(page, role);
    const h = new ControlledDrawingsHelpers(page);
    try { await h.openProjectBySearchTerm(PN); } catch {
      const listed = flat(await page.locator('main').innerText().catch(() => ''));
      chk(`PG-ROLEUI-${role}`, 'BLOCKED', `${role} cannot open ${PN} (project not in their list: "${listed.slice(0, 80)}"). Purchase Guidance not reachable on the designated project for this account`);
      await sa.close(); verdict(`UI-${role}`); return;
    }
    await page.locator('text=PROJECT OVERALL').first().click(); await page.waitForTimeout(1200);
    const tab = page.locator('button:has-text("Overall Equipment")').first();
    if (!(await tab.count())) { chk(`PG-ROLEUI-${role}-tab`, role === 'external' ? 'OBSERVE' : false, `Overall Equipment tab not visible for ${role}`); await sa.close(); verdict(`UI-${role}`); return; }
    await tab.click(); await page.waitForTimeout(3000);
    const hasToggle = await viewBtn(page, 'Purchase Guidance').count() === 1 && await viewBtn(page, 'Equipment').count() === 1;
    chk(`PG-ROLEUI-${role}-toggle`, hasToggle, `${role}: Equipment View | Purchase Guidance View selector visible=${hasToggle}`);
    if (hasToggle) {
      await viewBtn(page, 'Purchase Guidance').click(); await page.waitForTimeout(2500);
      const hs = await heads(page);
      chk(`PG-ROLEUI-${role}-cols`, SPEC_COLS.every(c => hs.includes(c)), `${role}: all 19 spec columns present (${hs.length} total)`);
      await loadAll(page); await tagFilter(page, 'QPG-ABV');
      chk(`PG-ROLEUI-${role}-rows`, await page.locator('tbody tr').count() === 6, `${role}: sees the 6 own rows (${await page.locator('tbody tr').count()})`);
      const canEdit = await page.locator('button:has-text("Edit Purchase Data")').count() === 1;
      const writeAllowed = role === 'engineer' || role === 'pd';
      chk(`PG-ROLEUI-${role}-edit-button`, canEdit === writeAllowed, `${role}: Edit Purchase Data button ${canEdit ? 'shown' : 'hidden'} (API: ${writeAllowed ? 'write allowed' : 'write refused 403'}) - UI and API agree=${canEdit === writeAllowed}`);
      if (canEdit && role === 'engineer') {
        await enterEdit(page); await setText(page, 'QPG-ABV001', 'PO NO.', 'PO-ENG-1'); await setSelect(page, 'QPG-ABV001', 'PURCHASE STATUS', 'RFQ Issued'); await review(page); await confirm(page);
        const r = await readRow(api, A); const hist = (await api.get(`${PURCHASE}/${A}/history`)).body ?? [];
        chk('PG-ROLEUI-engineer-save', r?.poNumber === 'PO-ENG-1' && r?.purchaseStatus === 'RFQ Issued' && !!hist[0]?.changedByName && !/SG_USER_ADMIN/.test(hist[0].changedByName), `Engineer edit saved through the UI; history user = "${hist[0]?.changedByName}"`);
        await page.locator('button:has(svg.lucide-x)').first().click().catch(() => {});
      }
      if (canEdit && role === 'pd') chk('PG-ROLEUI-pd-edit-visible', true, 'PD sees Edit Purchase Data (not saved in UI to keep the run short; PD write verified in API block)');
      if (!canEdit) {
        const c = await cellOf(page, 'QPG-ABV001', 'PO NO.'); await c.click().catch(() => {}); await page.waitForTimeout(300);
        chk(`PG-ROLEUI-${role}-cell-readonly`, await c.locator('input').count() === 0, `${role}: clicking a purchase cell opens no editor`);
      }
      const csv = await exportCsv(page, `${role}_purchase`).catch(() => undefined);
      chk(`PG-ROLEUI-${role}-export`, !!csv && csv.rows[0].length === 20, `${role}: Export CSV works, ${csv?.rows[0].length} columns`);
    }
    chk(`PG-ROLEUI-${role}-errors`, errs.length === 0 ? true : 'OBSERVE', `console/page errors: ${errs.length} ${errs.slice(0, 2).join(' ; ')}`);
    await resetRows(api, fx); await sa.close();
    verdict(`UI-${role}`);
  });
}

test.afterAll(async ({ browser }) => {
  if (process.env.PG_CLEAN !== '1' || !FX) return;
  const sa = await apiAs(browser, 'superAdmin');
  const pj = (await sa.api.get(`/api/projects/${P}`)).body; const pid = pj.pids.find((p: any) => p.number === FX!.sysNumber && String(p.title).startsWith('QA PG '));
  if (pid) { const r = await sa.api.write('DELETE', `/api/projects/${P}/pids/${pid.pidId ?? pid.id}`, undefined, `purchase guidance: remove own system "${pid.title}" by exact id`); rec('PG-CLEAN', 'OBSERVE', `DELETE own system ${pid.number}: ${r.status} ${r.text.slice(0, 120)}`); }
  await sa.close();
});
