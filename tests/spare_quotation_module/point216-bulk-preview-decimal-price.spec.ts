// Point 216 - Bulk Upload "Preview Upload Data": Price (and Cost) cell must accept a typed decimal (e.g. 615.75).
// Builds its own 1-row xlsx (P216_<n>), uploads in preview only, types decimals, never confirms the import, so nothing is created.
// Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point216-bulk-preview-decimal-price.spec.ts --project=chromium --workers=1
import { test } from '@playwright/test';
import * as fs from 'fs'; import * as path from 'path';
import { apiAs } from '../support/api';
import { rec, shot, flat } from '../support/scratch';
const X = require('xlsx');

test('point 216 decimal typing in bulk upload preview', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(200_000);
  const sa = await apiAs(browser, 'superAdmin'); const page = sa.page;
  const sin = `P216_${String(Date.now()).slice(-7)}`;
  const dir = process.env.SHD || require('os').tmpdir();
  const file = path.join(dir, `${sin}.xlsx`);
  const hdr = ['Supplier Identification Number','Description','Details','Recommended Replacement Interval [YEARS]','2-YEAR Operating','Consumable / Wear Part','Replacement','Overhaul','Critical','Strategic','Commissioning','Currency','Cost','Weight (KG)','HS Code','Country of Origin','Equipments','Documents'];
  const row = [sin,'P216 TEST ROW',null,1,2,1,1,1,1,1,1,'EUR',615,0.423,84139100,'Denmark'];
  const ws = X.utils.aoa_to_sheet([hdr, row]); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Sheet1'); X.writeFile(wb, file);
  const writes: string[] = [];
  page.on('response', r => { const q = r.request(); if (!['GET','OPTIONS'].includes(q.method()) && /\/api\//.test(r.url())) writes.push(`${q.method()} ${r.url().replace(/^https:\/\/[^/]+/,'')} -> ${r.status()}`); });
  try {
    await page.goto('/'); await page.waitForTimeout(2500);
    await page.locator('aside, nav').first().getByText('Spare Part', { exact: true }).first().click();
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'Bulk Upload' }).click(); await page.waitForTimeout(1500);
    let fi = page.locator('input[type=file]');
    if (!(await fi.count())) { rec('216-upload', 'OBSERVE', 'no file input after click: ' + flat((await page.locator('body').innerText()).slice(-400))); }
    await fi.first().setInputFiles(file); await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'Preview', exact: true }).click(); await page.waitForTimeout(4000);
    await shot(page, 'p216_preview');
    const body = flat(await page.locator('body').innerText());
    rec('216-preview', /Preview Upload Data/i.test(body) ? 'PASS' : 'FAIL', body.slice(0, 300));
    await page.evaluate(() => document.querySelectorAll('*').forEach((e: any) => { if (e.scrollWidth > e.clientWidth + 50) e.scrollLeft = 99999; })); await page.waitForTimeout(500); await shot(page, 'p216_scrolled'); rec('216-headers', 'OBSERVE', flat(await page.locator('th, [role=columnheader]').allInnerTexts().then(a => a.join('|'))));
    // find the Cost cell (Price column no longer exists in preview) holding 615
    const priceInputs = page.locator('input').filter({ hasNot: page.locator('x') });
    const n = await priceInputs.count(); let target: any = null; const vals: string[] = [];
    for (let i = 0; i < n; i++) { const v = await priceInputs.nth(i).inputValue().catch(() => ''); vals.push(v); if (v === '615' && !target) target = priceInputs.nth(i); }
    rec('216-inputs', 'OBSERVE', `count=${n} values=${vals.join(',')}`);
    if (!target) { rec('216-VERDICT', 'BLOCKED', 'Cost cell with 615 not found as input'); return; }
    const type = async (txt: string) => { await target.click(); await target.press('Control+A'); await target.pressSequentially(txt, { delay: 80 }); await page.waitForTimeout(500); return await target.inputValue(); };
    const results: Record<string, string> = {};
    for (const t of ['615.75', '232.36', '0.5']) results[t] = await type(t);
    await shot(page, 'p216_after_typing');
    const attr = await target.evaluate((e: HTMLInputElement) => `type=${e.type} step=${e.step} inputmode=${e.inputMode}`);
    const ok = Object.entries(results).every(([k, v]) => v === k);
    rec('216-VERDICT', ok ? 'FIXED' : 'NOT FIXED', `typed->shown ${JSON.stringify(results)} ${attr} writes=${writes.join(' || ') || 'none'}`);
  } finally { try { fs.unlinkSync(file); } catch {} await sa.close(); }
});
