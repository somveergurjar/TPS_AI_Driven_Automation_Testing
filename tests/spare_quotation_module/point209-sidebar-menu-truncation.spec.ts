// Point 209 - sidebar menu words cut off ("Expert Catego...", "Spare Quo...", "Access Renew...").
// Creates its own spare part (real-looking data), opens its Detail page, inspects every sidebar label, deletes the part by exact id.
// Run: npx playwright test tests/spare_quotation_module/point209-sidebar-menu-truncation.spec.ts --project=chromium --workers=1
import { test } from '@playwright/test';
import { apiAs } from '../support/api';
import { loginAs } from '../support/loginFlow';
import { rec, shot, saveJson } from '../support/scratch';

test('point 209 sidebar labels not cut off', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(240_000);
  const sa = await apiAs(browser, 'superAdmin');
  const page = sa.page;
  const stamp = Date.now();
  const sin = `P209${String(stamp).slice(-7)}`;
  const items = [{ supplierIdentificationNo: sin, description: 'SERVICE KIT FOR PRODUCT WETTED PARTS EPDM LKC-2 DN/OD25', status: 'ACTIVE', currency: 'EUR', priceEUR: 182.4, cost: 110.5, hsCode: '8481909085', countryOfOrigin: 'ITALY', weight: 1.2, twoYearOperating: 1, consumableWearPart: 1, replacement: 1, overhaul: 1, critical: 0, strategic: 0, commissioning: 1, recommendedReplacementInterval: 2 }];
  const c = await sa.api.write('POST', '/api/spare-parts/bulk', { items }, 'P209 create own spare part');
  const row = c.body?.rows?.[0];
  rec('209-create', row ? 'OBSERVE' : 'FAIL', `status=${c.status} tps=${row?.tpsId} id=${row?.sparePartId} ${row?.result}`);
  try {
    await page.goto('/'); await page.waitForTimeout(2500);
    // open Spare Part list through the menu, search our record, open detail
    await page.locator('aside, nav').getByText('Spare Part', { exact: true }).first().click();
    await page.waitForTimeout(3000);
    const search = page.getByPlaceholder(/search/i).last();
    await search.fill(sin).catch(() => {}); await page.waitForTimeout(2500);
    await page.getByText(sin).first().click().catch(() => rec('209-open', 'FAIL', 'row not found'));
    await page.waitForTimeout(3000);
    rec('209-url', 'OBSERVE', page.url());

    const info = await page.evaluate(() => {
      const root = document.querySelector('aside') || document.querySelector('nav') || document.body;
      const out: any[] = [];
      const all = Array.from(root.querySelectorAll('*')) as HTMLElement[];
      const leaves = all.filter(e => e.children.length === 0 && (e.textContent || '').trim().length > 2);
      for (const e of leaves) {
        const cs = getComputedStyle(e);
        const title = e.title || e.parentElement?.title || e.closest('[title]')?.getAttribute('title') || '';
        out.push({ text: e.textContent!.trim(), clipped: e.scrollWidth > e.clientWidth + 1, ellipsis: cs.textOverflow === 'ellipsis', client: e.clientWidth, scroll: e.scrollWidth, title });
      }
      const sb = root.getBoundingClientRect();
      return { sidebarWidth: Math.round(sb.width), out };
    });
    saveJson('p209_sidebar', info);
    const clipped = info.out.filter(i => i.clipped);
    rec('209-sidebar-width', 'OBSERVE', `${info.sidebarWidth}px`);
    for (const i of info.out) console.log(`LABEL | ${i.text} | clipped=${i.clipped} ellipsis=${i.ellipsis} ${i.scroll}>${i.client} title="${i.title}"`);
    for (const name of ['Expert Categories', 'Spare Quotations', 'Access Renewals']) {
      const hit = info.out.find(i => i.text.toLowerCase().startsWith(name.slice(0, 8).toLowerCase()));
      rec(`209-${name}`, !hit ? 'FAIL' : hit.clipped ? 'FAIL' : 'PASS', hit ? `text="${hit.text}" clipped=${hit.clipped} title="${hit.title}"` : 'label not found');
    }
    await shot(page, 'p209_detail_sidebar');
    // hover tooltip fallback
    const exp = page.getByText(/Expert Categ/i).first();
    await exp.hover().catch(() => {}); await page.waitForTimeout(1200);
    await shot(page, 'p209_hover_expert');
    rec('209-VERDICT', clipped.length === 0 ? 'FIXED' : 'NOT FIXED', `${clipped.length} clipped labels: ${clipped.map(c => c.text).join(' | ')}`);
  } finally {
    if (row?.sparePartId) {
      const d = await sa.api.write('DELETE', `/api/spare-parts/${row.sparePartId}`, undefined, `P209 cleanup own part ${sin}`);
      rec('209-cleanup', d.ok ? 'OBSERVE' : 'FAIL', `delete status=${d.status} ${d.text.slice(0, 120)}`);
    }
    await sa.close();
  }
});
