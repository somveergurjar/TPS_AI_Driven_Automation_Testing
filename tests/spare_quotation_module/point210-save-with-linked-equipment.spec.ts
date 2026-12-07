// Point 210 - Spare Part form: equipment already linked (Equipment Linking tab) but Save refused
// with "...Link the spare part to its equipment or set a supplier."
// Creates its own spare part through the UI (unique id), links ONE equipment, saves, captures API + UI, deletes the part by exact id.
// Run: npx playwright test tests/spare_quotation_module/point210-save-with-linked-equipment.spec.ts --project=chromium --workers=1
import { test } from '@playwright/test';
import { apiAs } from '../support/api';
import { rec, shot, flat } from '../support/scratch';

test('point 210 save spare part with linked equipment', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(280_000);
  const sa = await apiAs(browser, 'superAdmin');
  const page = sa.page;
  const sin = `P210_${String(Date.now()).slice(-7)}`;
  const writes: string[] = [];
  page.on('response', async r => {
    const q = r.request();
    if (['GET', 'OPTIONS'].includes(q.method()) || !/\/api\//.test(r.url())) return;
    writes.push(`${q.method()} ${r.url().replace(/^https:\/\/[^/]+/, '')} -> ${r.status()} ${(await r.text().catch(() => '')).slice(0, 300)}`);
  });
  let createdId: number | undefined;
  try {
    await page.goto('/'); await page.waitForTimeout(2500);
    await page.locator('aside, nav').first().getByText('Spare Part', { exact: true }).first().click();
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'New Spare Part' }).click();
    await page.waitForTimeout(1500);
    const ctl = page.locator('main');
    await ctl.locator('input[placeholder="SP-1001-A"]').fill(sin);
    await ctl.locator('select').first().selectOption({ label: 'ACTIVE' });
    await ctl.locator('textarea').first().fill('P210 TEST PART - SAFE TO DELETE');
    await page.getByText('Categories', { exact: true }).first().click();
    const nums = ctl.locator('input[type=number]');
    for (let i = 0; i < 8; i++) await nums.nth(i).fill(i < 2 ? '2' : '1');
    await page.getByText('Commercial & Logistics', { exact: true }).first().click();
    await ctl.locator('input[placeholder="Type to search or add new..."]').fill('EUR');
    await page.waitForTimeout(500);
    await ctl.locator('input[type=number]').nth(0).fill('100');
    await ctl.locator('input[type=number]').nth(1).fill('1.5');
    await page.getByText('Equipment Linking', { exact: true }).first().click();
    await page.waitForTimeout(2000);
    // pick the first available equipment card
    const card = ctl.getByText(/^E\d{5}/).first();
    const eq = flat(await card.innerText());
    await card.click(); await page.waitForTimeout(1000);
    const panel = flat(await ctl.innerText());
    const linkedCount = /LINKED EQUIPMENT\s*(\d+)/i.exec(panel)?.[1];
    rec('210-link', linkedCount === '1' ? 'PASS' : 'FAIL', `picked "${eq}", Linked Equipment counter=${linkedCount}`);
    await shot(page, 'p210_before_save');
    await page.getByRole('button', { name: 'Save Spare Part' }).click();
    await page.waitForTimeout(4500);
    const body = flat(await page.locator('body').innerText());
    const err = /Link the spare part to its equipment or set a supplier/i.test(body);
    const url = page.url();
    await shot(page, 'p210_after_save');
    rec('210-api', 'OBSERVE', writes.join(' || ') || 'no write call fired');
    rec('210-ui', 'OBSERVE', `url=${url} validationErrorShown=${err} tail="${body.slice(-260)}"`);
    const found = await sa.api.get('/api/spare-parts', { search: sin, pageSize: 20 });
    const hit = (found.body?.items ?? found.body?.data ?? found.body ?? []).find?.((p: any) => JSON.stringify(p).includes(sin));
    createdId = hit?.sparePartId ?? hit?.id;
    const saved = writes.some(w => /^(POST|PUT)\s.*spare-parts.*-> 2\d\d/.test(w));
    rec('210-VERDICT', saved && !err ? 'FIXED' : 'NOT FIXED', `saved=${saved} errorShown=${err} recordFound=${!!hit} id=${createdId}`);
  } finally {
    if (createdId) {
      const d = await sa.api.write('DELETE', `/api/spare-parts/${createdId}`, undefined, `P210 cleanup own part ${sin}`);
      rec('210-cleanup', d.ok ? 'OBSERVE' : 'FAIL', `delete status=${d.status}`);
    }
    await sa.close();
  }
});

// Edit-existing flow: create part with 1 linked equipment, reopen it (Spare Part Detail), check the Equipment Linking tab
// still shows the link, edit description, save. Also records whether the error text is clipped by the sidebar.
test('point 210 edit existing spare part keeps linked equipment', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(280_000);
  const sa = await apiAs(browser, 'superAdmin');
  const page = sa.page;
  const sin = `P210E_${String(Date.now()).slice(-7)}`;
  const writes: string[] = [];
  page.on('response', async r => {
    const q = r.request();
    if (['GET', 'OPTIONS'].includes(q.method()) || !/\/api\//.test(r.url())) return;
    writes.push(`${q.method()} ${r.url().replace(/^https:\/\/[^/]+/, '')} -> ${r.status()} ${(await r.text().catch(() => '')).slice(0, 300)}`);
  });
  let createdId: number | undefined;
  try {
    await page.goto('/'); await page.waitForTimeout(2500);
    await page.locator('aside, nav').first().getByText('Spare Part', { exact: true }).first().click();
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'New Spare Part' }).click();
    await page.waitForTimeout(1500);
    const ctl = page.locator('main');
    await ctl.locator('input[placeholder="SP-1001-A"]').fill(sin);
    await ctl.locator('select').first().selectOption({ label: 'ACTIVE' });
    await ctl.locator('textarea').first().fill('P210E TEST PART - SAFE TO DELETE');
    await page.getByText('Categories', { exact: true }).first().click();
    const nums = ctl.locator('input[type=number]');
    for (let i = 0; i < 8; i++) await nums.nth(i).fill(i < 2 ? '2' : '1');
    await page.getByText('Commercial & Logistics', { exact: true }).first().click();
    await ctl.locator('input[placeholder="Type to search or add new..."]').fill('EUR');
    await ctl.locator('input[type=number]').nth(0).fill('100');
    await ctl.locator('input[type=number]').nth(1).fill('1.5');
    await page.getByText('Equipment Linking', { exact: true }).first().click();
    await page.waitForTimeout(2000);
    await ctl.getByText(/^E\d{5}/).first().click(); await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'Save Spare Part' }).click();
    await page.waitForTimeout(4500);
    const found = await sa.api.get('/api/spare-parts', { search: sin, pageSize: 20 });
    const hit = (found.body?.items ?? found.body?.data ?? found.body ?? []).find?.((p: any) => JSON.stringify(p).includes(sin));
    createdId = hit?.sparePartId ?? hit?.id;
    rec('210E-create', createdId ? 'PASS' : 'FAIL', `id=${createdId}`);
    if (!createdId) return;
    // reopen in the UI
    await page.reload(); await page.waitForTimeout(3000);
    const search = page.locator('input[placeholder*="earch"]').first();
    if (await search.count()) { await search.fill(sin); await page.waitForTimeout(2000); }
    await page.getByText(sin, { exact: false }).first().click(); await page.waitForTimeout(3000);
    await page.getByText('Equipment Linking', { exact: true }).first().click(); await page.waitForTimeout(2500);
    const panel = flat(await page.locator('main').innerText());
    const linked = /LINKED EQUIPMENT\s*(\d+)/i.exec(panel)?.[1];
    await shot(page, 'p210E_detail_equipment_tab');
    rec('210E-detail-link', linked === '1' ? 'PASS' : 'FAIL', `Detail > Equipment Linking counter=${linked} (expected 1)`);
    writes.length = 0;
    await page.getByText('Identification', { exact: true }).first().click();
    await page.locator('main').locator('textarea').first().fill('P210E TEST PART EDITED - SAFE TO DELETE');
    await page.getByRole('button', { name: /Save Spare Part/ }).click();
    await page.waitForTimeout(4500);
    const body = flat(await page.locator('body').innerText());
    const err = /Link the spare part to its equipment or set a supplier/i.test(body);
    await shot(page, 'p210E_after_edit_save');
    const saved = writes.some(w => /^(POST|PUT|PATCH)\s\S*spare-parts\/?\d*\s->\s2\d\d/.test(w));
    rec('210E-api', 'OBSERVE', writes.join(' || ') || 'no write call fired');
    rec('210E-VERDICT', saved && !err ? 'FIXED' : 'NOT FIXED', `edit saved=${saved} errorShown=${err} linkedOnDetail=${linked}`);
  } finally {
    if (createdId) {
      const d = await sa.api.write('DELETE', `/api/spare-parts/${createdId}`, undefined, `P210E cleanup own part ${sin}`);
      rec('210E-cleanup', d.ok ? 'OBSERVE' : 'FAIL', `delete status=${d.status}`);
    }
    await sa.close();
  }
});
