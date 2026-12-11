// Shared helpers for the Purchase Guidance module (PO Packages, Purchase Guidance View, inline editing, Milestones,
// Plant Owner Sites / Project Site Location, P&ID purchase changes). Route Configurator lives in tests/route_configurator_module.
//
// Data rules (house rules, CLAUDE.md):
//  - every write goes to the designated project ENV.testProject (2609-01), which the test Engineer is assigned to;
//  - equipment writes go ONLY to the module's own System "QA PG2 <n>" and its tags QPG2-ABV001..008;
//  - PO Packages created here carry the description prefix "QA PG2" and are archived (they cannot be deleted) at the end;
//  - Plant Owner sites created here start with "QA PG2 SITE" and are deactivated by exact name at the end.
import { Page, Locator } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { ENV } from '../../config/env';
import { Api } from '../support/api';
import { rec, flat, OUT } from '../support/scratch';
import { ControlledDrawingsHelpers } from '../controlled_drawings_module/setup';

export const P = ENV.testProject.id;
export const PN = ENV.testProject.number;
export const QA = 'QA PG2';
export const TAG_PREFIX = 'QPG2-ABV';
export const TAGS = Array.from({ length: 8 }, (_, i) => `${TAG_PREFIX}${String(i + 1).padStart(3, '0')}`);
export const STAMP = String(Date.now()).slice(-6);

// ---------------------------------------------------------------- requirement constants (client docs 18 Nov + 30 Nov 26, user guide)
export const STATUS_EDITABLE = ['Not Assessed', 'To Be Purchased', 'Client Supplied', 'Not Required', 'Cancelled'];
export const STATUS_ALL = ['Not Assessed', 'To Be Purchased', 'Purchased', 'Client Supplied', 'Not Required', 'Cancelled'];
export const REASON_STATUSES = ['Not Required', 'Cancelled'];
export const PRIORITY_LEGEND = ['Purchased', 'Overdue', 'Buy Now', 'Buy Next', 'Later', 'Missing Information'];
export const PO_SUBCATEGORIES = ['Purchase Order', 'Order Confirmation', 'TT/Payment Record', 'Packing List', 'Commercial Invoice', 'Delivery Note', 'Other Procurement Document'];
export const PG_COLUMNS = ['PRIORITY', 'REQUIRED', 'LATEST PO DATE', 'LEAD TIME', 'ROUTE SOURCE', 'TPS ID', 'P&ID', 'TAG NO', 'TAG DESCRIPTION', 'SKID / MODULE',
  'SUPPLIER IDENTIFICATION NUMBER', 'MANUFACTURER CODE', 'SUPPLIER / VENDOR CODE', 'MODEL INFORMATION', 'PURCHASE STATUS', 'PURCHASE STATUS REASON', 'PO NO.', 'PO DATE',
  'PO PACKAGE', 'PO PRICE', 'COUNTRY OF ORIGIN', 'SHIP FROM', 'SHIP TO', 'PLANNED ROUTE', 'DELIVERY ADDRESS', 'GOODS INSPECTION APPROVED', 'FAT REQUIRED', 'SAT REQUIRED', 'REMARKS'];
export const READONLY_COLUMNS = ['PO NO.', 'PO DATE', 'PO PRICE', 'PO PACKAGE', 'DELIVERY ADDRESS'];
/** Package ID: {Project Number}-PO{supplier seq}{package letters}, e.g. 2609-01-PO1A, …-PO1AA. */
export const PACKAGE_ID_RE = new RegExp(`^${PN.replace(/[-]/g, '\\-')}-PO\\d+[A-Z]+$`);

// ---------------------------------------------------------------- result bookkeeping (RESULT | id | verdict | note)
let counts = { pass: 0, fail: 0, observe: 0, blocked: 0 };
export function chk(id: string, ok: boolean | 'OBSERVE' | 'BLOCKED', note: string) {
  const v = ok === true ? 'PASS' : ok === false ? 'FAIL' : ok;
  if (v === 'PASS') counts.pass++; else if (v === 'FAIL') counts.fail++; else if (v === 'OBSERVE') counts.observe++; else counts.blocked++;
  rec(id, v, flat(note).slice(0, 400));
}
export function verdict(block: string) {
  const v = counts.fail ? 'FAIL' : (counts.pass + counts.observe === 0 && counts.blocked > 0) ? 'BLOCKED' : 'PASS';
  rec(`PG2-VERDICT-${block}`, v, `pass=${counts.pass} fail=${counts.fail} observe=${counts.observe} blocked=${counts.blocked}`);
  const failed = counts.fail; counts = { pass: 0, fail: 0, observe: 0, blocked: 0 }; return failed;
}
let STEP_PAGE: Page | undefined;
/** Register the page whose screenshot is saved (OUT/crash_<id>.png) when a step crashes. */
export const stepPage = (p: Page) => { STEP_PAGE = p; };
export async function step(id: string, fn: () => Promise<void>) {
  try { await fn(); } catch (e: any) {
    const lines = String(e.message).split('\n');
    const where = lines.find((l: string) => l.includes('waiting for')) ?? '';
    chk(id, false, `step crashed: ${lines[0].slice(0, 160)} ${where.trim().slice(0, 200)}`);
    if (STEP_PAGE) await STEP_PAGE.screenshot({ path: path.join(OUT, `crash_${id}.png`) }).catch(() => {});
  }
}

/** Label case check: every word of a heading/column must be upper case (table headers) or Title Case (buttons, tabs). */
export const isUpper = (s: string) => s === s.toUpperCase();
export const isTitle = (s: string) => s.split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).every(w => /^[A-Z0-9&]/.test(w) || ['a', 'an', 'and', 'or', 'of', 'to', 'for', 'the', 'by', 'in', 'on', 'per', 'via', 'vs', 'with', 'from', 'should', 'i', 'next?', 'purchase', 'all'].includes(w));

// ---------------------------------------------------------------- fixture: own System + 8 equipment on the designated project
export interface Fixture { R: number; pidId: number; sysNumber: string; ids: number[]; supplier: string }
let FX: Fixture | undefined;

export async function ensureFixture(api: Api): Promise<Fixture> {
  if (FX) return FX;
  let pj = (await api.get(`/api/projects/${P}`)).body;
  let pid = [...pj.pids].reverse().find((p: any) => String(p.title).startsWith(`${QA} `));
  if (!pid) {
    const title = `${QA} ${STAMP}`;
    const mk = await api.write('POST', `/api/projects/${P}/pids`, { title }, 'purchase guidance v2: own system for automation');
    chk('PG2-SETUP-system', mk.ok, `create system "${title}": ${mk.status} ${mk.text.slice(0, 100)}`);
    pj = (await api.get(`/api/projects/${P}`)).body; pid = pj.pids.find((p: any) => p.title === title);
  }
  const R = pid.revisions[pid.revisions.length - 1].revisionId;
  let have = (await api.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? [];
  if (have.length < TAGS.length) {
    // source equipment: any active project row with a supplier id; take its revision row for the full master fields
    const lst = (await api.get(`/api/projects/${P}`, {})).body;
    const anyRev = lst.pids.flatMap((p: any) => p.revisions).map((r: any) => r.revisionId).filter((x: number) => x !== R);
    let src: any[] = [];
    for (const rv of anyRev.reverse()) { src = (await api.get(`/api/revisions/${rv}/equipment`, { pageSize: 100 })).body?.items ?? []; if (src.filter((e: any) => e.supplierIdentificationNo).length >= 2) break; }
    const sources = Object.values(Object.fromEntries(src.filter((e: any) => e.supplierIdentificationNo).map((e: any) => [e.supplierIdentificationNo, e]))) as any[];
    const areas = (await api.get(`/api/revisions/${R}/areas`)).body ?? [];
    let areaId = areas.find?.((a: any) => a.code === 'QPG2')?.revisionAreaId;
    if (!areaId) areaId = (await api.write('POST', `/api/revisions/${R}/areas`, { code: 'QPG2', name: 'QA PG2 AREA' }, 'purchase guidance v2: area for own equipment')).body?.revisionAreaId;
    const missing = TAGS.filter(t => !have.some((e: any) => e.tagNumber === t));
    const items = missing.map(t => { const n = TAGS.indexOf(t); const s = sources[n % sources.length]; const seq = String(n + 1).padStart(3, '0');
      return { supplierIdentificationNo: s.supplierIdentificationNo, supplierName: s.supplierName, revisionAreaId: areaId, areaCode: 'QPG2', tagPrefix: 'ABV', tagDescription: s.tagDescription ?? 'ABBREVIATION', tagSequenceNo: seq, tagNumber: t, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: s.itemFamilyCode }; });
    const r = await api.write('POST', `/api/revisions/${R}/equipment/bulk`, { items }, 'purchase guidance v2: seed own equipment', 90000);
    chk('PG2-SETUP-equipment', r.ok, `seed ${items.length}: ${r.status} ${r.text.slice(0, 120)}`);
    have = (await api.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? [];
  }
  const ids = TAGS.map(t => have.find((e: any) => e.tagNumber === t)?.revisionEquipmentID ?? have.find((e: any) => e.tagNumber === t)?.revisionEquipmentId).filter(Boolean) as number[];
  const supplier = have.find((e: any) => e.tagNumber === TAGS[0])?.supplierName ?? 'ALFA LAVAL';
  FX = { R, pidId: pid.pidId, sysNumber: pid.number, ids, supplier };
  chk('PG2-SETUP-fixture', ids.length === TAGS.length, `${pid.number} rev ${R}, ${ids.length} own equipment, supplier ${supplier}`);
  return FX;
}

/** One project-equipment row (purchase fields) by revisionEquipmentId. */
export async function readRow(api: Api, id: number): Promise<any> {
  const b = (await api.get(`/api/projects/${P}/equipment`, { lastId: id - 1, pageSize: 1 })).body;
  const it = b?.items?.[0]; return it?.revisionEquipmentId === id ? it : undefined;
}
export const purchasePatch = (api: Api, changes: any[], why: string) => api.write('PATCH', `/api/projects/${P}/equipment/purchase`, { changes }, `purchase guidance v2: ${why}`);
/** overrideReason: 10 Dec 2026 build requires it when the field is System Calculated (S12 "override reasons where a rule-calculated value is changed"). */
export const chg = (id: number, fieldKey: string, value: string | null, expectedOldValue: string | null = '', overrideReason?: string) => ({ revisionEquipmentId: id, fieldKey, value, expectedOldValue, ...(overrideReason ? { overrideReason } : {}) });
const RESET_WHY = `${QA} AUTOMATION RESET`;

/** Reset own rows: status Not Assessed, text fields cleared, Yes/No -> No. Rows linked to an active package are left alone. */
export async function resetRows(api: Api, fx: Fixture) {
  const changes: any[] = [];
  for (const id of fx.ids) {
    const row = await readRow(api, id); if (!row || row.purchaseStatus === 'Purchased') continue;
    if (row.purchaseStatus && row.purchaseStatus !== 'Not Assessed') changes.push(chg(id, 'purchaseStatus', 'Not Assessed', row.purchaseStatus, RESET_WHY));
    for (const k of ['shipFrom', 'shipTo', 'remarks', 'purchaseStatusReason']) if (row[k]) changes.push(chg(id, k, null, row[k], RESET_WHY));
    for (const k of ['goodsInspection', 'fatRequired', 'satRequired']) if (row[k]) changes.push(chg(id, k, 'No', 'Yes', RESET_WHY));
  }
  // manual equipment routes left by earlier runs change Ship To (and so PO Package candidates): clear them
  const items = ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
  for (const id of fx.ids) if (/^Equipment/i.test(String(items.find(x => x.revisionEquipmentId === id)?.route?.source)))
    await api.write('PUT', `/api/projects/${P}/equipment/purchase/${id}/route`, { legs: [] }, 'reset own QPG2 row: clear manual route');
  // 10 Dec 2026 build refuses clearing a System Calculated Ship To (422), which failed the whole batch: send Ship To on its own.
  const ship = changes.filter(c => c.fieldKey === 'shipTo'), rest = changes.filter(c => c.fieldKey !== 'shipTo');
  if (rest.length) { const r = await purchasePatch(api, rest, 'reset own QPG2 rows'); if (!r.ok) rec('PG2-reset', 'OBSERVE', `${r.status} ${r.text.slice(0, 300)}`); }
  if (ship.length) { const r = await purchasePatch(api, ship, 'reset own QPG2 rows: ship to'); if (!r.ok) rec('PG2-reset-shipTo', 'OBSERVE', `${r.status} ${flat(r.body?.issues?.[0]?.message ?? r.text).slice(0, 300)}`); }
}

// ---------------------------------------------------------------- PO package API helpers (cleanup only; tests drive the UI)
export const pkgUrl = `/api/projects/${P}/po-packages`;
export async function ownPackages(api: Api): Promise<any[]> {
  const all = (await api.get(pkgUrl)).body ?? [];
  return all.filter((p: any) => String(p.description ?? p.remarks ?? '').startsWith(QA));
}
export async function archiveOwnPackages(api: Api) {
  for (const p of await ownPackages(api)) {
    const id = p.poPackageId ?? p.id; if (String(p.status).toLowerCase() === 'archived') continue;
    const r = await api.write('POST', `${pkgUrl}/${id}/archive`, { reason: `${QA} automation cleanup` }, `archive own package ${p.packageNo}`);
    rec('PG2-cleanup-package', r.ok ? 'PASS' : 'OBSERVE', `archive ${p.packageNo}: ${r.status}`);
  }
}

// ---------------------------------------------------------------- UI navigation
export async function openProject(page: Page, pn: string = PN) {
  const h = new ControlledDrawingsHelpers(page);
  await h.openProjectBySearchTerm(pn);
  await page.locator('text=PROJECT OVERALL').first().click().catch(() => {});
  await page.waitForTimeout(1200);
}
export const projectTab = (page: Page, name: string) => page.locator('main button').filter({ hasText: new RegExp(`^${name}$`) }).first();
export async function openTab(page: Page, name: 'Overall Equipment' | 'Documents' | 'Drawings' | 'Approvals' | 'Milestones' | 'PO Packages') {
  await projectTab(page, name).click(); await page.waitForTimeout(2000);
  const ready: Record<string, string> = { 'PO Packages': 'button:has-text("New PO Package"), text=View only', Milestones: 'text=Project Milestones' };
  if (ready[name]) await page.locator(ready[name]).first().waitFor({ timeout: 30000 }).catch(() => {});
}
export const viewTab = (page: Page, v: 'Equipment View' | 'Purchase Guidance View') => page.getByRole('tab', { name: v, exact: true });
export async function openPgView(page: Page) {
  await openTab(page, 'Overall Equipment');
  await viewTab(page, 'Purchase Guidance View').click();
  await page.locator('tbody tr').first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(1500);
}
export const heads = (page: Page) => page.locator('thead th').evaluateAll(t => t.map((x: any) => x.innerText.trim().split('\n')[0]));
export const rowOf = (page: Page, tag: string) => page.locator(`tbody tr:has(td:text-is("${tag}"))`).first();
export async function cellOf(page: Page, tag: string, col: string): Promise<Locator> { const hs = await heads(page); return rowOf(page, tag).locator('td').nth(hs.indexOf(col)); }
export async function colFilter(page: Page, col: string, v: string) {
  const hs = await heads(page); const f = page.locator('thead th').nth(hs.indexOf(col)).locator('input[placeholder="Filter..."]').first();
  await f.fill(v); await page.waitForTimeout(1500);
}
/** App modals are fixed full-screen overlays (no role=dialog); the top-most one is the last in the DOM. */
export const dialog = (page: Page) => page.locator('div.fixed.inset-0').last();
export async function toastText(page: Page) { return flat((await page.locator('[role="status"], [role="alert"], [data-sonner-toast], [class*=toast i]').allInnerTexts().catch(() => [])).join(' | ')); }
export function watchErrors(page: Page) {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ResizeObserver|Failed to load resource/i.test(m.text())) errs.push(`console: ${m.text().slice(0, 160)}`); });
  return errs;
}
/** Visible button labels in a container, nav removed. */
export async function buttonsIn(loc: Locator): Promise<string[]> {
  return (await loc.locator('button').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
/** Option labels of a <select> (innerText is empty for <option>, so use textContent). */
export async function optionsOf(sel: Locator): Promise<string[]> {
  return (await sel.locator('option').allTextContents()).map(t => t.replace(/\s+/g, ' ').trim());
}

/** A small valid PDF with unique content (the app refuses a file whose bytes already exist in Master Documents). */
export function uniquePdf(name: string): string {
  const text = `${QA} ${name} ${Date.now()} ${Math.random()}`.replace(/[^A-Za-z0-9 .]/g, '');
  const stream = `BT /F1 12 Tf 50 750 Td (${text}) Tj ET`;
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n'; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
    + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const f = path.join(OUT, `qa_pg2_${name.replace(/\W+/g, '_')}_${Date.now()}.pdf`); fs.writeFileSync(f, out); return f;
}

/** The equipment list pages in 100 rows at a time and column filters only see loaded rows: scroll until every record is loaded. */
export async function loadAllRows(page: Page, max = 80): Promise<number> {
  const info = async () => flat(await page.locator('main').innerText().catch(() => '')).match(/(\d+) matching in the first (\d+) of (\d+) records|• (\d+) records/);
  let last = -1, stable = 0;
  for (let i = 0; i < max && stable < 4; i++) {
    const n = await page.locator('tbody tr').count();
    const m = await info(); if (m && m[4]) { const total = +m[4]; if (n >= total) break; }
    stable = n === last ? stable + 1 : 0; last = n;
    await page.locator('tbody tr').last().scrollIntoViewIfNeeded().catch(() => {});
    await page.mouse.move(700, 500); await page.mouse.wheel(0, 8000); await page.waitForTimeout(900);
  }
  return page.locator('tbody tr').count();
}

// ---------------------------------------------------------------- API helpers for packages (integration / security / e2e specs)
/** Second project assigned to the test Engineer (user OK'd its use for stage / cross-project tests, 09 Dec 2026). */
export const P2 = { id: 44, number: '2611-01' };
export async function apiCreatePkg(api: Api, description: string, shipTo: 'ProjectSite' | 'Workshop' = 'ProjectSite', project = P): Promise<{ id: number; no: string; status: number }> {
  const url = `/api/projects/${project}/po-packages`;
  const opts = (await api.get(`${url}/options`)).body;
  const r = await api.write('POST', url, { supplierId: opts?.suppliers?.[0]?.supplierId, shipTo, description }, `purchase guidance v2: create own package "${description}"`, 60000);
  const pk = ((await api.get(url)).body ?? []).find((p: any) => String(p.description).toUpperCase() === String(description).toUpperCase());
  return { id: pk?.poPackageId, no: pk?.packageNo, status: r.status };
}
export const apiLink = (api: Api, pkgId: number, ids: number[], exception: { type: 'Replacement' | 'Supplementary'; reason: string } | null = null) =>
  api.write('POST', `${pkgUrl}/${pkgId}/links`, { revisionEquipmentIds: ids, exceptionLinkType: exception?.type ?? null, reason: exception?.reason ?? null }, 'purchase guidance v2: link own rows', 60000);
export const apiArchive = (api: Api, pkgId: number, reason = `${QA} cleanup`) => api.write('POST', `${pkgUrl}/${pkgId}/archive`, { reason }, 'purchase guidance v2: archive own package', 120000);
/** Multipart upload into a package (Api.write has no multipart). Returns HTTP status + body text. */
export async function apiUploadDoc(page: Page, token: string, pkgId: number, subcategory: string, o: { mode?: 'New' | 'Revision' | 'Separate' | 'Replace'; poNumber?: string; poDate?: string; reason?: string; targetDocumentId?: number; file?: string; fileName?: string; mime?: string } = {}) {
  const f = o.file ?? uniquePdf(`${subcategory} ${Date.now()}`);
  const mp: Record<string, any> = { subcategory, mode: o.mode ?? 'New', documentName: `${QA} ${subcategory}`, file: { name: o.fileName ?? path.basename(f), mimeType: o.mime ?? 'application/pdf', buffer: fs.readFileSync(f) } };
  if (o.poNumber) mp.poNumber = o.poNumber; if (o.poDate) mp.poDate = o.poDate; if (o.reason) mp.reason = o.reason; if (o.targetDocumentId) mp.targetDocumentId = String(o.targetDocumentId);
  console.log(`API WRITE | POST ${pkgUrl}/${pkgId}/documents | purchase guidance v2: upload ${subcategory} to own package`);
  const r = await page.request.post(`${ENV.apiUrl}${pkgUrl}/${pkgId}/documents`, { headers: { authorization: token }, multipart: mp, timeout: 180000 });
  return { status: r.status(), text: (await r.text().catch(() => '')).slice(0, 400) };
}
/** Polls one equipment row until pred holds (dev is slow to apply status events). */
export async function waitRow(api: Api, id: number, pred: (r: any) => boolean, tries = 15): Promise<any> {
  let r: any; for (let i = 0; i < tries; i++) { r = await readRow(api, id); if (r && pred(r)) return r; await new Promise(res => setTimeout(res, 2000)); } return r;
}
export const guideItem = async (api: Api, id: number, project = P) => ((await api.get(`/api/projects/${project}/purchase-guidance`)).body?.items ?? []).find((x: any) => x.revisionEquipmentId === id);
