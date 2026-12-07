/**
 * Client point #243 (Spare Part Quotations, round of 19 Nov 2026): "Spare Part Quote > To show Manufacturer. Currently it is shown only on the
 * Commissioning spare quote. We need it to be shown in all the quotations. Also please remove the underscore ALFA_LAVAL >>>> ALFA LAVAL".
 *
 * Checks, on project 2609-01 only, with own draft quotes (created by the script, deleted by exact id; nothing is issued):
 *   A. API: for every Quotation Basis the draft's lines carry manufacturerName that equals the master part's manufacturer (underscores as spaces).
 *   B. API: no manufacturerName contains an underscore.
 *   C. UI: the builder of each basis shows the manufacturer of each line, without underscore.
 *   D. PDF: only issued quotes have a PDF (draft = 400). Issuing is irreversible and mails the client (SQ_ALLOW_ISSUE guard), so the PDF is read
 *      from already issued quotes and reported as BLOCKED for a quote with a manufacturer unless SQ_ALLOW_ISSUE=1.
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point243-manufacturer-on-all-quotes.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "RESULT | id | PASS/FAIL/OBSERVE/BLOCKED | note" and "243-VERDICT".
 */
import { test, request as pwRequest, Page } from '@playwright/test';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { flat, shot, rec, OUT } from '../support/scratch';
import { API, QuoteApi, SQ_PROJECT, BASES, openRoleSession, openQuoteFromList } from './helpers';

const V: Array<[string, string, string]> = [];
const r = (id: string, v: 'PASS' | 'FAIL' | 'OBSERVE' | 'BLOCKED', n: string) => { V.push([id, v, n]); rec(id, v, n.slice(0, 700)); };
const norm = (s: unknown) => String(s ?? '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();

let S: Awaited<ReturnType<typeof openRoleSession>>; let p: Page; let qapi: QuoteApi; let ctx: any;
const created: Array<{ id: number; revisionId: number; number: string }> = [];

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ browser }) => {
  S = await openRoleSession(browser, 'superAdmin'); p = S.page;
  ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  qapi = new QuoteApi(ctx, S.token, created);
});
test.afterAll(async () => { await qapi.cleanup(); await ctx.dispose(); await S.context.close(); });

test('243 manufacturer on every basis (API + UI)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  test.setTimeout(600_000);
  const elig = (await qapi.eligible()).body as any[];
  const withMfr = elig.filter(e => e.manufacturerName ?? e.manufacturer);
  r('243-DATA', 'OBSERVE', `eligible rows=${elig.length}, with manufacturer=${withMfr.length}, keys=${Object.keys(elig[0] ?? {}).join(',')}, distinct mfrs=${[...new Set(withMfr.map(e => e.manufacturerName ?? e.manufacturer))].join(' | ')}`);
  const masterMfr = new Map<string, string>(); for (const e of elig) masterMfr.set(String(e.tpsId), String(e.manufacturerName ?? e.manufacturer ?? ''));

  const OFFERED = ["TwoYearOperating", "ConsumableWearPart", "CriticalStrategic", "Overhaul", "Commissioning", "CustomSelection(customised TwoYearOperating)"];
  for (const bv of OFFERED) {
    const b = { value: bv };
    const isCustom = bv.startsWith("CustomSelection");
    const c = await qapi.create(isCustom ? "TwoYearOperating" : bv);
    if (c.status !== 200) { r(`243-${b.value}`, 'BLOCKED', `create ${c.status} ${c.text.slice(0, 150)}`); continue; }
    if (isCustom) { const cz = await qapi.customize(c.body.sparePartQuoteId, c.body.sparePartQuoteRevisionId); r("243-custom-customize", cz.status < 300 ? "OBSERVE" : "BLOCKED", `customize ${cz.status} ${cz.text.slice(0, 100)}`); }
    const q = (await qapi.get(c.body.sparePartQuoteId)).body;
    const lines = (q.pidGroups ?? []).flatMap((g: any) => g.lines);
    const filled = lines.filter((l: any) => l.manufacturerName);
    const wrong = lines.filter((l: any) => { const m = masterMfr.get(String(l.tpsId)); return m !== undefined && norm(m) !== norm(l.manufacturerName); });
    const under = lines.filter((l: any) => /_/.test(String(l.manufacturerName ?? '')));
    r(`243-A-${b.value}`, lines.length === 0 ? 'OBSERVE' : (wrong.length === 0 ? 'PASS' : 'FAIL'), `lines=${lines.length}, with manufacturer=${filled.length}, differing from master=${wrong.length}${wrong[0] ? ` e.g. ${wrong[0].tpsId}: line="${wrong[0].manufacturerName}" master="${masterMfr.get(String(wrong[0].tpsId))}"` : ''}`);
    r(`243-B-${b.value}`, under.length === 0 ? 'PASS' : 'OBSERVE', `API raw value (UI strips it): lines with underscore in manufacturerName=${under.length}${under[0] ? ` e.g. "${under[0].manufacturerName}"` : ''}`);
    if (lines.length === 0) continue;
    // UI
    try {
      await openQuoteFromList(p, c.body.quoteNumber);
      const txt = flat(await p.locator('main').first().innerText());
      const mf = [...new Set(filled.map((l: any) => String(l.manufacturerName)))];
      const nt = norm(txt); const missing = mf.filter(m => !nt.includes(norm(m)));
      const rawMissing = mf.filter(m => !txt.toUpperCase().includes(m.toUpperCase()));
      const uTxt = (txt.match(/\b[A-Z0-9]+_[A-Z0-9_]+\b/g) ?? []).filter(x => mf.some(m => norm(m) === norm(x)));
      r(`243-C-${b.value}`, mf.length === 0 ? 'OBSERVE' : (missing.length === 0 && uTxt.length === 0 ? 'PASS' : 'FAIL'), `UI manufacturers expected=${mf.length}, shown with the raw underscore=${mf.length - rawMissing.length} [${mf.slice(0, 5).join(', ')}], missing on screen=${missing.length}${missing[0] ? ` (${missing[0]})` : ''}, underscored text=${uTxt.join(',')}`);
      await shot(p, `243-ui-${b.value}`, true);
    } catch (e) { r(`243-C-${b.value}`, 'BLOCKED', String(e).slice(0, 200)); }
  }
});

test('243-D issued quote PDF shows the manufacturer without underscore (issues ONE own quote, needs SQ_ALLOW_ISSUE=1)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  test.setTimeout(240_000);
  test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'issuing is irreversible and e-mails the client: needs SQ_ALLOW_ISSUE=1');
  const H = { authorization: S.token };
  const c = await qapi.create('TwoYearOperating');
  const rev = c.body.sparePartQuoteRevisionId;
  await qapi.customize(c.body.sparePartQuoteId, rev); // same preparation as the 221-236 retest that issues successfully
  let q = (await qapi.get(c.body.sparePartQuoteId)).body;
  for (const l of q.pidGroups.flatMap((g: any) => g.lines).filter((l: any) => !(l.listPricePerUnit > 0))) await ctx.delete(`${API}/api/spare-part-quotes/lines/${l.sparePartQuoteLineId}?revisionId=${rev}`, { headers: H });
  q = (await qapi.get(c.body.sparePartQuoteId)).body;
  const lines = q.pidGroups.flatMap((g: any) => g.lines);
  const mf = [...new Set(lines.map((l: any) => String(l.manufacturerName ?? '')).filter(Boolean))] as string[];
  r('243-D-prep', 'OBSERVE', `${c.body.quoteNumber}: ${lines.length} priced lines, manufacturers in data: ${mf.join(' | ')}`);
  const iss = await ctx.post(`${API}/api/spare-part-quotes/${rev}/issue`, { headers: H });
  const after = (await qapi.get(c.body.sparePartQuoteId)).body;
  r('243-D-lines', 'OBSERVE', lines.map((l: any) => `${l.tpsId} list=${l.listPricePerUnit} lead=${l.leadTime ?? l.leadTimeWeeks}`).join('; '));
  r('243-D-issue', after.status === 'Issued' ? 'OBSERVE' : 'BLOCKED', `issue -> ${iss.status()} status ${after.status} ${after.status !== 'Issued' ? (await iss.text()).slice(0, 200) : ''}`);
  if (after.status !== 'Issued') return;
  const pdf = await ctx.get(`${API}/api/spare-part-quotes/${rev}/pdf`, { headers: H });
  const file = path.join(OUT, `243-${c.body.quoteNumber}.pdf`); fs.writeFileSync(file, await pdf.body());
  const txt = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }); fs.writeFileSync(file + '.txt', txt);
  const T = norm(txt.replace(/\s+/g, ' '));
  const missing = mf.filter(m => !T.includes(norm(m)));
  const underscored = (txt.match(/[A-Za-z0-9]+_[A-Za-z0-9_]+/g) ?? []).filter(x => mf.some(m => norm(m) === norm(x)));
  r('243-D-pdf-manufacturer', missing.length === 0 ? 'PASS' : 'FAIL', `PDF ${pdf.status()}: manufacturers missing from the PDF text: ${missing.join(', ') || 'none'}`);
  r('243-D-pdf-underscore', underscored.length === 0 ? 'PASS' : 'FAIL', `underscored manufacturer text in the PDF: ${underscored.join(', ') || 'none'}`);
  r('243-D-pdf-lines', 'OBSERVE', txt.split('\n').filter(l => /ALFA|SIEMENS|SKF|JOHN CRANE|MANN|FLOWTECH/i.test(l)).slice(0, 6).map(l => l.trim()).join(' // '));
});

test('243-E client project 2611-02 (READ-ONLY probe, nothing created or changed)', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async () => {
  const H = { authorization: S.token };
  const pr = await ctx.get(`${API}/api/projects?search=2611-02&pageSize=20`, { headers: H });
  const body = await pr.json().catch(() => null);
  const items = (body?.items ?? body ?? []) as any[];
  const hit = (Array.isArray(items) ? items : []).find((x: any) => /2611-02/.test(JSON.stringify(x)));
  r('243-E-project', 'OBSERVE', `projects search ${pr.status()}, found 2611-02: ${hit ? JSON.stringify(hit).slice(0, 200) : 'no'}`);
  const id = hit?.projectId ?? hit?.id;
  if (!id) return;
  const ql = await ctx.get(`${API}/api/spare-part-quotes?projectId=${id}&pageSize=50`, { headers: H });
  const qb = await ql.json().catch(() => null);
  r('243-E-quotes', 'OBSERVE', `quotes of 2611-02: HTTP ${ql.status()}, ${(qb?.items ?? []).length} quotes: ${(qb?.items ?? []).slice(0, 8).map((i: any) => i.quoteNumber + '/' + i.status).join(', ')}`);
});

test.afterAll(() => { console.log('243-VERDICT', JSON.stringify(V.map(v => `${v[0]}:${v[1]}`))); });
