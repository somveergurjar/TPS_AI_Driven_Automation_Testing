/**
 * Client point #239 - customer side (Client Admin, org ROGGER CLIFF) of "Managing Client Tag numbers in the quote".
 * Companion of point239-client-tags.spec.ts (Super Admin side). Replaces the unregistered zz-p239-client-admin*.spec.ts probes.
 *
 * Phase 1 (Super Admin, one short login, then closed): seeds P239C_ equipment + spare parts with client tags on 2609-01 (system P239_SYS, area "P239C AREA").
 * Phase 2 (Client Admin, one login): everything customer-side. The two users are never logged in at the same time.
 * Cleanup: customer drafts with the customer's token by exact id; seeded equipment / parts by exact id with the Super Admin token captured in phase 1.
 * Needs the Client Admin to hold access on 2609-01 (User Access row "CLIENT ROLE_SG", Active).
 * Run: npx playwright test tests/spare_quotation_module/point239-client-admin.spec.ts --project=chromium --workers=1 --output=$SHD/o --trace=off
 * Prints one line: 239-CLIENT-VERDICT
 */
import { test, expect } from '@playwright/test';
import { Api } from '../support/api';
import { API, REV, QuoteApi, SQ_PROJECT, ROLE_USERS, loginAndCaptureToken, openRoleSession, rid } from './helpers';

const STAMP = String(Date.now()).slice(-7);
const P = SQ_PROJECT.id;
const flat = (s: string) => String(s ?? '').replace(/\s+/g, ' ').trim();
const LONG = 'P239C_LONG_' + 'X'.repeat(30); // 41 chars: within the 50 limit (F-SQ-30 is covered by the Super Admin spec)
const CASES: Array<{ key: string; client?: string }> = [
  { key: 'A', client: 'P239C_MixedCase-001' },
  { key: 'B', client: undefined },
  { key: 'C', client: 'p239c_lower-003' },
  { key: 'D', client: `P239C/#&<>"'%-004` },
  { key: 'E', client: LONG },
  { key: 'F', client: 'P239C_Ünïcödé_006' },
];
const fx: Record<string, { reId: number; masterEqId: number; partId: number; tpsId: string; tpsTag: string; client?: string }> = {};
let R = 0; let saToken = ''; let sa: Api; let saQ: QuoteApi; const saCreated: any[] = [];
let ca: Awaited<ReturnType<typeof openRoleSession>>; let cq: QuoteApi; const caCreated: any[] = []; let page: any; let rq: any;
const verdict: string[] = [];
const K = (k: string) => fx[k];
const myPartIds = () => Object.values(fx).map(f => f.partId);
const want = (mode: string, k: string) => { const c = K(k).client, t = K(k).tpsTag; return mode === 'TPS' ? t : mode === 'Client' ? (c ?? t) : (c ? `${c} (${t})` : t); };

test.describe.configure({ mode: 'serial' });
test.describe('P239 customer side (Client Admin)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test.beforeAll(async ({ browser, playwright }) => {
    test.setTimeout(600_000);
    rq = await playwright.request.newContext({ ignoreHTTPSErrors: true, timeout: 90_000 });
    // ---- phase 1: Super Admin seeding, then the SA browser session is closed
    const sctx = await browser.newContext({ ignoreHTTPSErrors: true }); const spage = await sctx.newPage();
    saToken = await loginAndCaptureToken(spage, ROLE_USERS.superAdmin.email, ROLE_USERS.superAdmin.password); await sctx.close();
    sa = new Api(rq, saToken); saQ = new QuoteApi(rq, saToken, saCreated);
    const pid = (await sa.get(`/api/projects/${P}`)).body.pids.find((p: any) => String(p.title).startsWith('P239_SYS'));
    expect(pid, 'system P239_SYS must exist (created by point239-client-tags.spec.ts)').toBeTruthy();
    R = pid.revisions[pid.revisions.length - 1].revisionId;
    const areas = ((await sa.get(`/api/revisions/${R}/areas`)).body ?? []) as any[];
    let area = areas.find(a => a.name === 'P239C AREA'); const code = area?.code ?? 'C' + STAMP.slice(-4);
    if (!area) { const ar = await sa.write('POST', `/api/revisions/${R}/areas`, { code, name: 'P239C AREA' }, 'p239c: own area'); expect(ar.ok, ar.text).toBe(true); area = ar.body; }
    const areaId = area.revisionAreaId;
    const eb = await sa.write('POST', '/api/equipment/bulk', { items: CASES.map(c => ({ supplierIdentificationNo: `P239C_EQ_${c.key}_${STAMP}`, supplierName: 'ALFA LAVAL', manufacturerName: 'ALFA LAVAL', itemFamilyCode: 'SOLENOID_VALVE', tagPrefix: 'ABV', status: 'ACTIVE', equipmentType: 'VALVE', description: 'P239C QA EQUIPMENT - SAFE TO DELETE', tagDescription: 'P239C QA' })) }, 'p239c: own master equipment');
    expect(eb.ok, eb.text.slice(0, 300)).toBe(true);
    const sb = await sa.write('POST', '/api/spare-parts/bulk', { items: CASES.map((c, i) => ({ supplierIdentificationNo: `P239C_SP_${c.key}_${STAMP}`, description: `P239C QA SPARE ${c.key} - SAFE TO DELETE`, priceEUR: 100 + i, cost: 50, twoYearOperating: 1, consumableWearPart: 1, replacement: 1, overhaul: 1, critical: 1, strategic: 1, commissioning: 1, recommendedReplacementInterval: 1, status: 'ACTIVE', currency: 'EUR', hsCode: '8481909085', countryOfOrigin: 'ITALY', weight: 1 })) }, 'p239c: own spare parts');
    expect(sb.ok, sb.text.slice(0, 300)).toBe(true);
    const lk = (await sa.get('/api/projects/equipment-master-lookup-paged', { lastEquipmentId: 0, pageSize: 50, search: 'P239C_EQ_', supplierName: 'ALFA LAVAL', itemFamilyCode: 'SOLENOID_VALVE' })).body?.items ?? [];
    for (const c of CASES) {
      const m = lk.find((x: any) => x.supplierIdentificationNo === `P239C_EQ_${c.key}_${STAMP}`) ?? (eb.body?.rows ?? []).find((x: any) => x.supplierIdentificationNo === `P239C_EQ_${c.key}_${STAMP}`);
      const s = (sb.body.rows as any[]).find(x => String(x.supplierIdentificationNo).startsWith(`P239C_SP_${c.key}_`));
      fx[c.key] = { reId: 0, masterEqId: m.equipmentId, partId: s.sparePartId, tpsId: s.tpsId, tpsTag: '', client: c.client };
      const l = await sa.write('PUT', `/api/spare-parts/${s.sparePartId}/equipment`, { equipmentIds: [m.equipmentId] }, 'p239c: link own part to own equipment'); expect(l.ok, l.text).toBe(true);
    }
    const items = CASES.map((c, i) => ({ supplierIdentificationNo: `P239C_EQ_${c.key}_${STAMP}`, supplierName: 'ALFA LAVAL', revisionAreaId: areaId, areaCode: code, tagPrefix: 'ABV', tagDescription: 'P239C QA', tagSequenceNo: String(11 + i), tagNumber: `${code}-ABV${11 + i}`, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: 'SOLENOID_VALVE' }));
    const rb = await sa.write('POST', `/api/revisions/${R}/equipment/bulk`, { items }, 'p239c: own revision equipment'); expect(rb.ok, rb.text.slice(0, 300)).toBe(true);
    const have = ((await sa.get(`/api/revisions/${R}/equipment`, { pageSize: 100 })).body?.items ?? (await sa.get(`/api/revisions/${R}/equipment`)).body) as any[];
    for (const c of CASES) {
      const r = have.find((e: any) => e.supplierIdentificationNo === `P239C_EQ_${c.key}_${STAMP}`); fx[c.key].reId = r.revisionEquipmentID; fx[c.key].tpsTag = r.tagNumber;
      if (c.client !== undefined) {
        const body = { revisionAreaId: r.revisionAreaId, areaCode: r.areaCode, tagPrefix: r.tagPrefix, tagDescription: r.tagDescription, tagSequenceNo: r.tagSequenceNo, tagNumber: r.tagNumber, tagManual: c.client, goodsInspection: false, fatRequired: false, satRequired: false, ordered: false, itemFamilyCode: r.itemFamilyCode, supplierIdentificationNo: r.supplierIdentificationNo, supplierName: r.supplierName };
        const w = await sa.write('PUT', `/api/revisions/${R}/equipment/${r.revisionEquipmentID}`, body, `p239c: set client tag on own equipment row ${r.revisionEquipmentID}`);
        console.log('SET client tag', c.key, w.status);
      }
    }
    // one TPS-created draft on 2609-01 (own, deleted in afterAll) for the "customer cannot touch a TPS user's quote" checks
    const t = await saQ.create('CustomSelection'); expect(t.status).toBe(200);
    // ---- phase 2: Client Admin session (SA browser closed)
    ca = await openRoleSession(browser, 'clientAdmin'); page = ca.page; cq = new QuoteApi(rq, ca.token, caCreated);
    console.log('FIXTURE', JSON.stringify(Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, [v.tpsId, v.tpsTag, v.client]]))));
  });

  test.afterAll(async () => {
    await cq?.cleanup(); await ca?.context.close().catch(() => {});
    await saQ?.cleanup();
    for (const c of Object.values(fx)) {
      if (c.reId) await sa?.write('DELETE', `/api/revisions/${R}/equipment/${c.reId}`, undefined, `p239c cleanup revision equipment ${c.reId} by exact id`).catch(() => {});
      await sa?.write('DELETE', `/api/spare-parts/${c.partId}`, undefined, `p239c cleanup own part ${c.tpsId} by exact id`).catch(() => {});
      await sa?.write('DELETE', `/api/equipment/${c.masterEqId}`, undefined, `p239c cleanup own master equipment ${c.masterEqId} by exact id`).catch(() => {});
    }
    console.log('239-CLIENT-VERDICT', verdict.join(' | ') || 'no verdict collected');
  });

  const side = () => page.locator('aside, nav').first();
  const goGetQuote = async () => { if (!(await side().getByText('Get Quote', { exact: true }).count())) await side().getByText('Spare Parts', { exact: true }).first().click(); await side().getByText('Get Quote', { exact: true }).click(); await page.waitForURL(/request-quote/); await page.waitForTimeout(1500); };
  const openMyQuote = async (num: string) => {
    if (!(await side().getByText('My Quotes', { exact: true }).count())) await side().getByText('Spare Parts', { exact: true }).first().click();
    await side().getByText('My Orders', { exact: true }).click(); await page.waitForTimeout(1200);
    await side().getByText('My Quotes', { exact: true }).click(); await page.waitForTimeout(2500);
    await page.locator('main tbody tr', { hasText: num }).first().click();
    await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 }); await page.waitForTimeout(2500);
  };
  const lines = async (q: any) => { const g = (await cq.get(q.sparePartQuoteId)).body; const out: Record<string, any> = {}; for (const l of g.pidGroups.flatMap((x: any) => x.lines)) out[l.tpsId] = l; return { g, out }; };
  const tagSelector = () => page.locator('select').filter({ hasText: /Tags/ }).first();
  let Q: any; // the draft created through the Get Quote screen

  test('C-01 [positive] customer sees 2609-01 and eligible-parts returns the seeded rows with tags / clientTags / combinedTags', async () => {
    const pr = await rq.get(`${API}/api/projects?pageSize=100`, { headers: { authorization: ca.token } });
    const ids = ((await pr.json()).items ?? []).map((p: any) => p.projectId); expect(ids).toContain(P);
    const el = await cq.eligible(); expect(el.status).toBe(200);
    const mine = (el.body ?? []).filter((r: any) => myPartIds().includes(r.masterSparePartId)); console.log('C-01 eligible total', (el.body ?? []).length, 'mine', mine.length);
    expect(mine.length).toBe(6);
    const r = (k: string) => mine.find((x: any) => x.masterSparePartId === K(k).partId);
    expect(r('A').tags).toBe(K('A').tpsTag); expect(r('A').clientTags).toBe(K('A').client); expect(r('A').combinedTags).toBe(`${K('A').client} (${K('A').tpsTag})`);
    expect(r('B').clientTags).toBe(K('B').tpsTag); expect(r('B').combinedTags).toBe(K('B').tpsTag);
    verdict.push('access+eligible=ok');
  });

  test('C-02 [positive] Get Quote screen: no Tag numbers control; quote started by the customer stores tagDisplay = Client', async () => {
    test.setTimeout(240_000);
    await goGetQuote();
    const main = page.locator('main').first(); const t = flat(await main.innerText());
    const labels = (await main.locator('label').allInnerTexts()).map(l => l.trim());
    console.log('C-02 labels', JSON.stringify(labels), '| selects', await main.locator('select').count(), '| mentions tag', /\btags?\b/i.test(t), '| text', t.slice(0, 700));
    expect(await main.locator('select').count(), 'only the Quotation Basis select').toBe(1); expect(/tag numbers|client tags|tps tags|display tags/i.test(t), 'no tag-mode control / wording on the customer Get Quote screen').toBe(false);
    const pj = main.locator('input[placeholder="Search projects..."], input[placeholder="Select a project"]').first(); // placeholder changed 23 Nov 2026
    await pj.click(); await pj.fill(SQ_PROJECT.number); await page.waitForTimeout(1500);
    await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`, { exact: false }).last().click();
    await main.locator('select').selectOption({ label: 'Custom Selection' });
    await main.getByRole('button', { name: 'Start Quote' }).click();
    await expect(page.getByText('Delete Draft')).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(2500); // URL stays on request-quote in the customer flow (observed 23 Nov 2026)
    const num = /PQ\d+/.exec(await page.locator('main').first().innerText())![0];
    const li = ((await cq.list('?pageSize=200')).body?.items ?? []).find((x: any) => String(x.quoteNumber).endsWith(num));
    expect(li, 'new draft in the customer list').toBeTruthy();
    const q = (await cq.get(li.sparePartQuoteRevisionId ?? li.sparePartQuoteId)).body; Q = q; caCreated.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber }); REV.set(q.sparePartQuoteId, q.sparePartQuoteRevisionId);
    console.log('C-02 created', q.quoteNumber, 'tagDisplay', q.tagDisplay, 'createdByRole', q.createdByRole ?? '(n/a)');
    expect(q.tagDisplay).toBe('Client'); verdict.push('default=Client');
  });

  test('C-03 [positive] customer builder: Tag numbers control visibility, wording and case; mode shown matches the stored mode', async () => {
    // the customer builder shows the mode as read-only text ("Tag numbers: Client Tags"), not a select (observed 23 Nov 2026)
    const isSelect = (await tagSelector().count()) > 0;
    const head = flat(await page.locator('main').first().innerText()).slice(0, 250); const m = /Tag numbers:?\s*(.*?)\s*(Add Spare Parts|Clear Quote|Delete Draft)/i.exec(head);
    console.log('C-03 header', JSON.stringify(head), '| selector is a <select>:', isSelect, '| shown mode text:', JSON.stringify(m?.[1]));
    verdict.push(`customer-tag-mode=${isSelect ? 'editable-select' : 'read-only text "' + m?.[1] + '"'}`);
    expect(isSelect, 'customer must not get an editable tag-mode control').toBe(false); expect(m?.[1]).toBe('Client Tags');
  });

  test('C-04 [positive] add P239C parts in the customer builder: client tag shown, TPS tag shown as fallback for B', async () => {
    test.setTimeout(300_000);
    const main = page.locator('main').first(); const search = main.locator('input[placeholder^="Search TPS ID"]').first(); await expect(search).toBeVisible();
    for (const k of ['A', 'B', 'C', 'D', 'F']) { await search.fill(''); await page.waitForTimeout(600); await search.fill(K(k).tpsId); await page.waitForTimeout(2500); await main.getByRole('checkbox', { name: new RegExp(K(k).tpsId) }).first().check({ timeout: 40_000 }); await page.waitForTimeout(400); }
    await search.fill(''); await page.waitForTimeout(800);
    await page.getByRole('button', { name: /Add Selected/ }).click(); await expect(page.getByText('Undo Last Add')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(3000);
    let txt = flat(await page.locator('body').innerText());
    if (/No spare parts added yet/.test(txt)) { await page.reload(); await page.waitForTimeout(4000); txt = flat(await page.locator('body').innerText()); }
    const { out } = await lines(Q); const res: string[] = [];
    for (const k of ['A', 'B', 'C', 'D', 'F']) {
      const l = out[K(k).tpsId]; expect(l, `line ${k}`).toBeTruthy();
      const shown = txt.includes(want('Client', k)); res.push(`${k}: expect "${want('Client', k)}" api "${l.tags}" ui ${shown}`);
      expect(l.tags).toBe(want('Client', k)); expect(shown, `UI shows ${want('Client', k)}`).toBe(true);
    }
    console.log('C-04', res.join(' | ')); verdict.push('lines=client-tag+fallback ok');
  });

  test('C-05 [positive] search box and "All Equipment Tags" filter in the add-parts panel: by TPS tag and by client tag', async () => {
    test.setTimeout(240_000);
    const main = page.locator('main').first(); const search = main.locator('input[placeholder^="Search TPS ID"]').first();
    // after adding, the added part is greyed/hidden; use a part that is still addable: E (not added in C-04)
    const found = async (term: string) => { await search.fill(term); await page.waitForTimeout(2200); const rows = await main.locator('input[type="checkbox"]').count(); const hasE = (await main.getByText(K('E').tpsId, { exact: true }).count()) > 0; console.log('C-05 term', JSON.stringify(term), 'rows listed', rows, 'E listed', hasE); return hasE && rows <= 3; /* an unfiltered list also contains E: only a narrowed list counts as "found" */ };
    const res = { tpsId: await found(K('E').tpsId), tps: await found(K('E').tpsTag), client: await found(K('E').client!), clientLower: await found(K('E').client!.toLowerCase()) };
    await search.fill(''); await page.waitForTimeout(800);
    console.log('C-05 search', JSON.stringify(res));
    const f = page.locator('input[placeholder="All Equipment Tags"]').first(); const hasFilter = (await f.count()) > 0; const hit: any = { present: hasFilter };
    if (hasFilter) {
      // the filter is a type-ahead dropdown: type the term, look at the options offered, pick the one that contains the term, count the rows left
      for (const [name, term] of [['tps', K('E').tpsTag], ['client', K('E').client!]] as const) {
        await f.click(); await page.waitForTimeout(1000); const opened = await page.locator('div.absolute, [role="listbox"], [class*="dropdown"], [class*="menu"]').allInnerTexts().catch(() => [] as string[]);
        await f.fill(term); await page.waitForTimeout(1500);
        const opts = [...opened.map(s => flat(s).slice(0, 160)), ...(await page.locator('div.absolute, [role="listbox"], [class*="dropdown"], [class*="menu"]').allInnerTexts().catch(() => [] as string[])).map(s => flat(s).slice(0, 160))].filter(Boolean);
        const opt = page.locator('div.absolute *, [role="listbox"] *, [class*="dropdown"] *, [class*="menu"] *').filter({ hasText: term }).last(); const offered = (await opt.count()) > 0;
        console.log('C-05 filter term', name, JSON.stringify(term), '| options offered', JSON.stringify(opts.slice(0, 6)), '| matching option', offered);
        hit[name + 'Offered'] = offered;
        if (offered) { await opt.click(); await page.waitForTimeout(2000); }
        const rows = await main.locator('input[type="checkbox"]').count(); hit[name] = offered && rows <= 3 && (await main.getByText(K('E').tpsId, { exact: true }).count()) > 0; hit[name + 'Rows'] = rows;
        await page.getByRole('button', { name: 'Reset Filters' }).click().catch(() => {}); await page.waitForTimeout(1500);
      }
    }
    console.log('C-05 filter', JSON.stringify(hit)); verdict.push(`search tpsTag=${res.tps} clientTag=${res.client}; filter ${JSON.stringify(hit)}`);
    expect(res.tpsId).toBe(true);
    test.fail(!res.tps || !res.client, 'F-SQ-32 (customer side too) the Add Spare Parts search box does not search tag numbers');
    expect(res.tps && res.client).toBe(true);
  });

  test('C-06 [negative] customer cannot change the tag mode: PUT /tag-display => 403, stored mode unchanged', async () => {
    const tries: any[] = ['TPS', 'Both', 'Client', 'Foo', null];
    const seen: string[] = [];
    for (const v of tries) { const r = await rq.put(`${API}/api/spare-part-quotes/${rid(Q.sparePartQuoteId)}/tag-display`, { headers: { authorization: ca.token }, data: { tagDisplay: v } }); seen.push(`${JSON.stringify(v)} -> ${r.status()} ${(await r.text()).slice(0, 80)}`); }
    const g = (await cq.get(Q.sparePartQuoteId)).body; console.log('C-06', JSON.stringify(seen), 'mode now', g.tagDisplay);
    expect(g.tagDisplay).toBe('Client');
    for (const s of seen.slice(0, 3)) expect(s, 'must be 403').toMatch(/-> 403/);
    verdict.push('PUT tag-display customer=403');
  });

  test('C-07 [security] customer vs other quotes: cannot modify a TPS user draft; cannot read quotes of a project outside its access', async () => {
    const tpsQ = saCreated[0]; expect(tpsQ).toBeTruthy(); const h = { authorization: ca.token };
    const own = await rq.get(`${API}/api/spare-part-quotes/${tpsQ.revisionId}`, { headers: h });
    const put = await rq.put(`${API}/api/spare-part-quotes/${tpsQ.revisionId}/tag-display`, { headers: h, data: { tagDisplay: 'Both' } });
    const del = await rq.delete(`${API}/api/spare-part-quotes/${tpsQ.id}?revisionId=${tpsQ.revisionId}`, { headers: h });
    const after = (await saQ.get(tpsQ.id)).body;
    console.log('C-07 TPS draft on my project: GET', own.status(), '| PUT tag-display', put.status(), '| DELETE', del.status(), '| mode after', after?.tagDisplay, 'still exists', !!after);
    expect([200, 403, 404]).toContain(own.status()); expect(put.status()).toBeGreaterThanOrEqual(400); expect(del.status()).toBeGreaterThanOrEqual(400); expect(after?.tagDisplay).toBe('TPS');
    // read-only probes on quote ids of other projects (ids taken from the Super Admin list, nothing is written)
    const all = (await saQ.list('?pageSize=200')).body?.items ?? [];
    const foreign = all.filter((x: any) => x.projectId && ![24, P].includes(x.projectId)).slice(0, 3);
    const reads: string[] = [];
    for (const f of foreign) { const r = await rq.get(`${API}/api/spare-part-quotes/${f.sparePartQuoteRevisionId ?? f.sparePartQuoteId}`, { headers: h }); reads.push(`${f.quoteNumber ?? f.sparePartQuoteId}: ${r.status()}`); expect(r.status(), 'foreign quote must not be readable').toBeGreaterThanOrEqual(400); }
    const mine = (await cq.list('?pageSize=200')).body?.items ?? []; const leak = mine.filter((x: any) => x.projectId && x.projectId !== P && x.projectId !== 24);
    console.log('C-07 foreign reads', JSON.stringify(reads), '| foreign rows in customer list', leak.length);
    expect(leak.length).toBe(0); verdict.push(`foreign=${reads.join(',') || 'none-found'} tps-draft PUT=${put.status()} DEL=${del.status()}`);
  });

  test('C-08 [consistency] customer UI wording / case versus neighbouring fields', async () => {
    const heads = (await page.locator('thead th').allInnerTexts()).map((s: string) => s.trim()).filter(Boolean);
    const ph = (await page.locator('input[placeholder*="Tags" i]').first().getAttribute('placeholder').catch(() => null));
    const selOpts = (await tagSelector().count()) ? await tagSelector().locator('option').allInnerTexts() : [];
    const label = (await page.getByText(/Tag numbers/i).count()) ? (await page.getByText(/Tag numbers/i).first().innerText()).trim() : '(none)';
    console.log('C-08 table heads', JSON.stringify(heads), '| filter placeholder', JSON.stringify(ph), '| selector label', JSON.stringify(label), '| options', JSON.stringify(selOpts));
    verdict.push(`wording label="${label}" filter="${ph}"`);
    test.fail(/numbers/i.test(label) && /Tags/.test(ph ?? ''), 'F-SQ-35 same field named differently: "Tag numbers" vs "All Equipment Tags" vs UPPERCASE heads');
    expect(/numbers/i.test(label)).toBe(false);
  });
});
