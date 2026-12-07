/**
 * Re-run of ONLY the cases that failed in point221-236-spare-quote-retest.spec.ts (retest after the dev fix, 19 Nov 2026):
 * 221a (selection scope / supplier filter), 222b1 (x on filters), 221d 30% configurable, 221d relabel wording, 229/226 Country of Origin on the quote line, plus the API scope check.
 * No quote is issued (no email). Own drafts only, deleted at the end.
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point221-236-failed-retest.spec.ts --project=chromium --workers=1
 */
import { test, request as pwRequest } from '@playwright/test';
import { API, QuoteApi, openRoleSession, openQuoteFromList, openSpareQuotes } from './helpers';
import { shot, flat } from '../support/scratch';
const rec = (id: string, v: string, n: string) => console.log(`RESULT | ${id} | ${v} | ${n.slice(0, 600)}`);

test('retest failed 221-234 cases', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(500_000);
  const S = await openRoleSession(browser, 'superAdmin'); const p = S.page; const main = () => p.locator('main').first();
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const api = new QuoteApi(ctx, S.token);
  try {
    // 221a + 222b1: Custom Selection builder
    const c = (await api.create('CustomSelection')).body;
    await openQuoteFromList(p, c.quoteNumber);
    const ph = await main().locator('input').evaluateAll(a => a.map((e: any) => e.placeholder));
    rec('221a-controls', 'OBSERVE', ph.join(' | '));
    rec('221a-supplier-filter', ph.some(x => /^(select |all )?(supplier|manufacturer|brand)/i.test(x)) || /all suppliers/i.test(flat(await main().innerText())) ? 'PASS' : 'FAIL', 'Supplier (from Manufacturer) filter present');
    // UI drift 23 Nov 2026: the scope/P&ID filter placeholder is now "All Project Spare Parts" (was "All P&IDs")
    await p.getByPlaceholder(/All Project Spare Parts|Select a P&ID|All P&IDs/i).first().click(); await p.waitForTimeout(800);
    const t1 = flat(await main().innerText());
    rec('221a-all-project', /All Project Spare Parts/i.test(t1) ? 'PASS' : 'FAIL', `scope list: ${t1.slice(t1.indexOf('Add Spare Parts'), t1.indexOf('Add Spare Parts') + 260)}`);
    await shot(p, 'r_221a_pid_dropdown');
    // pick the first P&ID entry
    await main().getByText(/^2609-01-P\d+$/).first().click().catch(() => {}); await p.waitForTimeout(2500);
    const x = await main().locator('[aria-label*="clear" i], [aria-label*="reset" i], button:has(svg.lucide-x), button:has(svg[class*="x" i])').count();
    rec('222b1-x-clear', x >= 2 ? 'PASS' : 'FAIL', `clear (x) controls inside the filters: ${x}`);
    const listRow = flat(await main().innerText());
    rec('222b2-supplier-id', 'OBSERVE', listRow.slice(listRow.indexOf('Reset Filters'), listRow.indexOf('Reset Filters') + 300));
    await shot(p, 'r_222b_filters');
    // 221d 30%
    const pr = (await api.pricingRules()).body as any[];
    rec('221d-30pct-api', pr.some(r => /percent|factor|quantity/i.test(r.ruleType) && !/Divisor/.test(r.ruleType)) ? 'PASS' : 'FAIL', `rules: ${pr.map(r => r.ruleType).join(', ')} (23 Nov 2026: the 30 % is a fixed per-quote field qtyFactorPercent=30 on consolidated quotes, still not a configurable Pricing Rule; SparePartSalesPriceDivisor is the cost/0.60 rule)`);
    await p.locator('aside, nav').first().getByText('Pricing Rules', { exact: true }).first().click(); await p.waitForTimeout(2500);
    const prUi = flat(await main().innerText());
    rec('221d-30pct-ui', /quantity (factor|percent)|recommended quantity|\b30\s*%/i.test(prUi) ? 'PASS' : 'FAIL', prUi.slice(0, 700));
    await shot(p, 'r_221d_pricing_rules');
    // 221d label
    const t = (await api.create('TwoYearOperating')).body;
    await openQuoteFromList(p, t.quoteNumber);
    await p.getByRole('button', { name: /Customize This Selection/ }).click(); await p.waitForTimeout(1200);
    await p.locator('.fixed button').filter({ hasText: /^Continue$/ }).click(); await p.waitForTimeout(3000);
    const head = flat(await main().innerText()).slice(0, 260);
    rec('221d-label', /Custom Spare Parts Selection\s*[—-]\s*Based on Two-Year Operating/i.test(head) ? 'PASS' : 'FAIL', head);
    await shot(p, 'r_221d_label');
    const gq = (await api.get(t.sparePartQuoteId)).body;
    rec('221d-label-api', 'OBSERVE', `quotationBasis=${gq.quotationBasis} isCustomised=${gq.isCustomised} basisLabel=${gq.quotationBasisLabel ?? gq.customLabel ?? ''}`);
    // 229 / 226 Country of Origin on the line (S01039 master = ITALY)
    const master = (await ctx.get(`${API}/api/spare-parts/1039`, { headers: { authorization: S.token } })).status() === 200 ? (await (await ctx.get(`${API}/api/spare-parts/1039`, { headers: { authorization: S.token } })).json()).countryOfOrigin : '?';
    const el = ((await api.eligible()).body as any[]).filter(r => r.tpsId === 'S01039')[0];
    const lines = (gq.pidGroups ?? []).flatMap((g: any) => g.lines);
    const l39 = lines.find((l: any) => l.tpsId === 'S01039');
    rec('229-coo-api', el?.countryOfOrigin && l39?.countryOfOrigin ? 'PASS' : 'FAIL', `master S01039=${master}; eligible-parts=${el?.countryOfOrigin}; quote line=${l39?.countryOfOrigin}`);
    const pageTxt = flat(await main().innerText());
    rec('229-coo-ui', /Country of Origin/i.test(pageTxt) ? 'PASS' : 'FAIL', `quote page shows "Country of Origin": ${/Country of Origin/i.test(pageTxt)}`);
    // API scope validation
    const bad = await api.createRaw({ projectId: 43, quotationBasis: 'CriticalStrategic', selectionScope: 'Nonsense' });
    rec('N-bad-scope', bad.status === 400 ? 'PASS' : 'FAIL', `selectionScope "Nonsense" -> ${bad.status} ${bad.text.slice(0, 120)}`);
  } finally { await api.cleanup(); await ctx.dispose(); await S.context.close(); }
});
