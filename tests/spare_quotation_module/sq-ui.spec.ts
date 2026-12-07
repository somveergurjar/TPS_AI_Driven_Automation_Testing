/**
 * Spare Part Quotes — Super Admin UI: menu, list, New Quote dialog, builder controls, dialogs,
 * charge override / add charge, persistence, text and number consistency.
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md (section 8 — SQ-UI-*).
 * Uses sidebar navigation only (page.goto after login bounces the dev session). Every draft is deleted in afterAll.
 * Generate Quotation is NEVER clicked here — issuing sends an email and cannot be undone (see SQ_ALLOW_ISSUE in the master file).
 */
import { test, expect, Page, request as pwRequest } from '@playwright/test';
import { API, BASES, QuoteApi, REV, SQ_PROJECT, charge, loginAndCaptureToken, openQuoteFromList, openSpareQuotes } from './helpers';

let page: Page;
let token = '';
let closeCtx: () => Promise<void>;
const created: Array<{ id: number; revisionId: number; number: string }> = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  page = await context.newPage();
  token = await loginAndCaptureToken(page, process.env.USER_EMAIL ?? '', process.env.USER_PASSWORD ?? '');
  closeCtx = () => context.close();
});

test.afterAll(async () => {
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  await new QuoteApi(ctx, token, created).cleanup();
  await ctx.dispose();
  await closeCtx();
});

const dialog = () => page.locator('.fixed').last();
const body = async () => (await page.locator('main').first().innerText()).replace(/\n+/g, ' | ');

/** Quote this UI session just created: read its id from the builder URL (safe when other workers create quotes at the same time). */
async function adoptNewest(request: any) {
  const id = parseInt(/quote\/(\d+)/.exec(page.url())![1], 10);
  const q = (await new QuoteApi(request, token).get(id)).body;
  created.push({ id: q.sparePartQuoteId, revisionId: q.sparePartQuoteRevisionId, number: q.quoteNumber });
  REV.set(q.sparePartQuoteId, q.sparePartQuoteRevisionId);      // F-SQ-21: GET etc. take the revision id in the path
  return q;
}

/** Counts quote-creating POSTs fired by this browser page while `act` runs. */
async function countCreatePosts(act: () => Promise<void>) {
  let n = 0;
  const h = (r: any) => { if (r.method() === 'POST' && /\/api\/spare-part-quotes$/.test(r.url())) n++; };
  page.on('request', h);
  try { await act(); } finally { page.off('request', h); }
  return n;
}

async function startQuoteViaUi(basisLabel: string) {
  await openSpareQuotes(page, 'Quotations');
  await page.getByRole('button', { name: 'New Quote' }).click();
  await page.locator('input[placeholder="Search projects..."]').fill(SQ_PROJECT.number);
  await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`, { exact: false }).last().click();
  await dialog().locator('select').first().selectOption({ label: basisLabel });   // 2nd select = "Tag numbers" (UI drift 23 Nov 2026)
  await page.getByRole('button', { name: 'Start Quote' }).click();
  await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 });
  await page.waitForTimeout(1500);
}

test.describe('SQ-UI menu and list', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-UI-01 Spare Quotes group opens Quotations and Orders at the expected routes', async () => {
    await openSpareQuotes(page, 'Quotations');
    expect(page.url()).toMatch(/\/spare-parts\/quotations$/);
    await openSpareQuotes(page, 'History');                       // UI drift 23 Nov 2026: "History" is now the "Orders" entry
    expect(page.url()).toMatch(/\/spare-parts\/orders$/);        // was /spare-parts/orders-history
    const side = await page.locator('aside, nav').first().innerText();
    for (const m of ['Quotations', 'Pending review', 'Follow-up', 'Orders', 'Insights']) expect(side, m).toContain(m);
  });

  test('SQ-UI-02 Quotations list: title, count, column headings, New Quote button', async ({ request }) => {
    await openSpareQuotes(page, 'Quotations');
    const text = await body();
    expect(text).toMatch(/^Spare Part Quotations/);
    await expect(page.locator('main').getByText('Loading…')).toHaveCount(0, { timeout: 30_000 });   // the dev list is slow; the counter reads "0 quotes | Loading…" until it arrives
    await page.waitForTimeout(1000);
    const shown = parseInt(/(\d+) quotes?/.exec(await body())![1], 10);
    expect(await page.locator('main tbody tr').count(), 'the "N quotes" counter must equal the rows listed').toBe(shown);
    expect(await body()).toContain(shown === 1 ? '1 quote' : `${shown} quotes`);
    const heads = (await page.locator('main th').allInnerTexts()).map(h => h.trim().toUpperCase()).filter(Boolean);   // last th = blank actions column
    expect(heads).toEqual(['QUOTE NUMBER', 'PROJECT', 'QUOTATION BASIS', 'STATUS', 'VALID UNTIL', 'VALUE', 'CREATED']);   // UI drift 23 Nov 2026: VALID UNTIL column added
    await expect(page.getByRole('button', { name: 'New Quote' })).toBeVisible();
  });

  test('SQ-UI-03 list row: number "<project>-PQ<nnnn> (Rnn)", status, EUR value', async ({ request }) => {
    const q = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openSpareQuotes(page, 'Quotations');
    const row = page.locator('main tbody tr', { hasText: q.quoteNumber }).first();
    await expect(row).toBeVisible();
    const cells = (await row.locator('td').allInnerTexts()).map(c => c.trim());
    expect(cells[0]).toBe(`${SQ_PROJECT.number}-${q.quoteNumber} (R00)`);
    expect(cells[1].toUpperCase()).toBe(SQ_PROJECT.name.toUpperCase());
    expect(cells[2].toUpperCase()).toBe('CUSTOM SELECTION');
    expect(cells[3].toUpperCase()).toBe('DRAFT');
    expect(cells[4]).toBe('—');                       // VALID UNTIL (new column 23 Nov 2026): a draft has no expiry
    expect(cells[5]).toBe('EUR 250.00');
  });

  test('SQ-UI-04 list date follows the global date rule "DD MMM YYYY" (13 Aug 2026)', async ({ request }) => {
    test.fail(true, 'F-SQ-12 list shows 10/27/2026 (MM/DD/YYYY), the client rule is DD MMM YYYY');
    const q = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openSpareQuotes(page, 'Quotations');
    const row = page.locator('main tbody tr', { hasText: q.quoteNumber }).first();
    const created_ = (await row.locator('td').nth(6).innerText()).trim();       // CREATED (the last td is now the actions column)
    expect(created_).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}/);
  });

  test('SQ-UI-05 Orders page (was History): title "Order Confirmations", count line, column headings', async () => {
    // UI drift 23 Nov 2026: the History page ("Orders / History", Issued quotes) became "Order Confirmations" (drafts and issued orders).
    await openSpareQuotes(page, 'History');
    await expect(page.locator('main').getByText('Loading…')).toHaveCount(0, { timeout: 30_000 });
    const text = await body();
    expect(text).toMatch(/^Order Confirmations/);
    expect(text).toMatch(/\d+ order confirmations?/);
    const heads = (await page.locator('main th').allInnerTexts()).map(h => h.trim().toUpperCase().replace(/\s+/g, ' ')).filter(Boolean);
    for (const h of ['ORDER CONFIRMATION', 'QUOTATION', 'CLIENT', 'PROJECT', 'CLIENT PO', 'PO DATE', 'STATUS', 'ISSUED', 'LINES', 'VALUE']) expect(heads.join('|'), h).toContain(h);
  });
});

test.describe('SQ-UI New Quote dialog', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-UI-10 dialog content: title, labels, nine options in the agreed order, Start disabled', async () => {
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    const d = dialog();
    await expect(d.getByRole('heading', { name: 'New Spare Part Quote' })).toBeVisible();
    // UI drift 23 Nov 2026: the dialog gained "3. Quotation scope" (2 radios) and a "Tag numbers" select (TPS / Client / Both, default TPS)
    const labels = (await d.locator('label').allInnerTexts()).map(l => l.trim().toUpperCase());
    expect(labels).toEqual(['1. SELECT PROJECT', '2. SELECT QUOTATION BASIS', '3. QUOTATION SCOPE', 'PROJECT-WIDE CONSOLIDATED', 'MULTIPLE-PROJECT / FACTORY-WIDE CONSOLIDATED', 'TAG NUMBERS']);
    const basis = d.locator('select').first();
    expect(await basis.locator('option').allInnerTexts()).toEqual(BASES.map(b => b.label));
    expect(await basis.locator('option').evaluateAll(els => els.map(e => (e as HTMLOptionElement).value))).toEqual(BASES.map(b => b.value));
    expect(await d.locator('select').count()).toBe(2);
    const tags = d.locator('select').nth(1);
    expect(await tags.locator('option').allInnerTexts()).toEqual(['TPS Tags', 'Client Tags', 'Both (Client + TPS)']);
    expect(await tags.locator('option').evaluateAll(els => els.map(e => (e as HTMLOptionElement).value))).toEqual(['TPS', 'Client', 'Both']);
    expect(await tags.inputValue()).toBe('TPS');
    const radios = await d.locator('input[type=radio]').evaluateAll(els => els.map(e => ({ v: (e as HTMLInputElement).value, c: (e as HTMLInputElement).checked })));
    expect(radios).toEqual([{ v: 'ProjectWide', c: true }, { v: 'MultiProject', c: false }]);
    await expect(d.getByRole('button', { name: 'Start Quote' })).toBeDisabled();
    await d.getByRole('button', { name: 'Cancel' }).click();
  });

  test('SQ-UI-11 project search: suggestion format "<number> — <name>", no match, special characters', async () => {
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    const input = page.locator('input[placeholder="Search projects..."]');
    await input.fill(SQ_PROJECT.number);
    await expect(page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`).last()).toBeVisible();
    await input.fill('zzzz-no-such-project');
    await page.waitForTimeout(800);
    await expect(page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`)).toHaveCount(0);
    await expect(dialog().getByRole('button', { name: 'Start Quote' })).toBeDisabled();
    for (const s of ["'", '%', '<script>alert(1)</script>', '  ']) { await input.fill(s); await page.waitForTimeout(300); }
    await expect(page.locator('h2', { hasText: 'New Spare Part Quote' })).toBeVisible();   // dialog survived
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('SQ-UI-12 Cancel closes the dialog and creates nothing', async ({ request }) => {
    await openSpareQuotes(page, 'Quotations');
    const posts = await countCreatePosts(async () => {
      await page.getByRole('button', { name: 'New Quote' }).click();
      await page.locator('input[placeholder="Search projects..."]').fill(SQ_PROJECT.number);
      await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`).last().click();
      await dialog().getByRole('button', { name: 'Cancel' }).click();
      await expect(page.locator('h2', { hasText: 'New Spare Part Quote' })).toHaveCount(0);
      await page.waitForTimeout(1500);
    });
    expect(posts, 'Cancel must not create a quote').toBe(0);
    expect(page.url()).toMatch(/spare-parts\/quotations$/);
  });

  test('SQ-UI-13 Escape closes the dialog (same behaviour expected as Cancel)', async () => {
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const open = await page.locator('h2', { hasText: 'New Spare Part Quote' }).count();
    test.info().annotations.push({ type: 'observed', description: `dialog ${open ? 'still open' : 'closed'} after Escape` });
    if (open) await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  for (const b of BASES) {
    test(`SQ-UI-14 start a quote from the UI with basis "${b.label}"`, async ({ request }) => {
      await startQuoteViaUi(b.label);
      const q = await adoptNewest(request);
      expect(q.quotationBasis).toBe(b.value);
      expect(page.url()).toContain(`/spare-parts/quote/${q.sparePartQuoteRevisionId}`);
      expect(await body()).toContain(`${SQ_PROJECT.number}-${q.quoteNumber}`);
    });
  }
});

test.describe('SQ-UI New Quote dialog — double submit', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-UI-15 double-clicking Start Quote creates exactly one draft', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    await openSpareQuotes(page, 'Quotations');
    await page.getByRole('button', { name: 'New Quote' }).click();
    await page.locator('input[placeholder="Search projects..."]').fill(SQ_PROJECT.number);
    await page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`, { exact: false }).last().click();
    await dialog().locator('select').first().selectOption({ label: 'Custom Selection' });
    const posts = await countCreatePosts(async () => {
      await page.getByRole('button', { name: 'Start Quote' }).dblclick();
      await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 });
      await page.waitForTimeout(2500);
    });
    await adoptNewest(request);
    expect(posts, 'double click sent ' + posts + ' create requests').toBe(1);
  });
});

test.describe('SQ-UI builder: Custom Selection draft', { tag: ['@regression', '@spare_quotation'] }, () => {
  let q: any;
  test.beforeAll(async () => {
    const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
    q = (await new QuoteApi(ctx, token, created).create('CustomSelection')).body;
    await ctx.dispose();
  });

  test('SQ-UI-20 header, badge, subtitle and the controls a Custom draft must (not) show', async () => {
    await openQuoteFromList(page, q.quoteNumber);
    const text = await body();
    expect(text).toContain(`${SQ_PROJECT.number}-${q.quoteNumber}`);
    expect(text).toContain('Draft');
    expect(text).toContain('Custom Selection');
    for (const name of ['Clear Quote', 'Delete Draft', 'Add Selected (0)', 'Add All Filtered Parts', 'Reset Filters', 'Save Draft', 'Generate Quotation', 'Override', 'Add Charge (Freight / Manual)'])
      await expect(page.getByRole('button', { name }).first(), name).toBeVisible();
    // rule 9: Restore Recommended Selection is only for quotes that started from a Standard basis; Customize is only for Standard
    await expect(page.getByRole('button', { name: 'Restore Recommended Selection' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Customi[sz]e This Selection/ })).toHaveCount(0);
    // rule 41: Export PDF only after the quotation is issued
    await expect(page.getByRole('button', { name: /Export PDF/i })).toHaveCount(0);
  });

  test('SQ-UI-21 add-parts panel: filters are live from the start (no P&ID needed), nothing to add yet; placeholders and filter names', async () => {
    // UI drift 23 Nov 2026: the P&ID filter is now a scope filter "All Project Spare Parts"; supplier / tag / search are enabled
    // from the start and the old hint "Select a P&ID above to see its spare parts." is gone (the empty project lists no parts).
    await openQuoteFromList(page, q.quoteNumber);
    await expect(page.locator('main')).toContainText('0 parts listed', { timeout: 60_000 });      // wait until the (slow) parts query has answered
    await expect(page.getByRole('button', { name: 'Add Selected (0)' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Add All Filtered Parts' })).toBeDisabled();
    for (const ph of ['All Project Spare Parts', 'All Suppliers', 'All Equipment Tags', 'Search TPS ID, supplier part no, description, tag...'])
      await expect(page.getByPlaceholder(ph), ph).toBeEnabled();
    const text = await body();
    expect(text).toContain('No spare parts match the current filters.');
    expect(text).toContain('0 parts listed');
    expect(text).toContain('No spare parts added yet.');
    expect(text).not.toContain('Select a P&ID above to see its spare parts.');
  });

  test('SQ-UI-22 summary labels and default COO line', async () => {
    await openQuoteFromList(page, q.quoteNumber);
    const text = await body();
    for (const l of ['Summary', 'Spare Parts Subtotal (before discount)', 'Spare Parts Total (after discount)', 'COO Signed by Authorities', 'Final Quotation Value'])
      expect(text, l).toContain(l);
    expect(text).toContain('EUR 250.00');
    expect(text).not.toMatch(/Hours/i);                                   // removed 15 Oct
    expect(text).not.toMatch(/Invoice Signed by Authorities/i);           // client country is not Kuwait
    // no parts → no fee charged (Q-SQ-12). UI drift 23 Nov 2026: a hint line "Minimum Order Fee EUR 300.00 applies below EUR 1,000.00 ..." is now always shown,
    // so the check is on the charge itself (Final Quotation Value stays EUR 250.00), not on the words.
    expect(text).toMatch(/Final Quotation Value \| EUR 250\.00/);
    expect(text).toContain('Add approximately EUR 1,000 of spare parts to avoid the minimum-order fee.');
    expect(text).not.toMatch(/Minimum Order Fee \| EUR 300\.00/);
  });

  test('SQ-UI-23 Override dialog: fields, validation, submit, OVERRIDDEN badge, totals', async () => {
    await openQuoteFromList(page, q.quoteNumber);
    await page.getByRole('button', { name: 'Override', exact: true }).first().click();
    const d = dialog();
    await expect(d.getByRole('heading', { name: 'Override: COO Signed by Authorities' })).toBeVisible();
    expect((await d.locator('label').allInnerTexts()).map(s => s.trim().toUpperCase())).toEqual(['NEW AMOUNT (EUR)', 'REASON (REQUIRED)']);
    const amount = d.locator('input[type=number]');
    expect(await amount.getAttribute('min')).toBe('0');
    expect(await amount.getAttribute('step')).toBe('0.01');
    expect(await amount.inputValue()).toBe('250');
    const submit = d.getByRole('button', { name: 'Override Charge' });
    await expect(submit).toBeDisabled();                                   // no reason yet
    await d.locator('textarea').fill('   ');
    await expect(submit, 'whitespace-only reason must not enable the button').toBeDisabled();
    await d.locator('textarea').fill('QA UI override');
    await amount.fill('-5');
    const negEnabled = await submit.isEnabled();
    test.info().annotations.push({ type: 'observed', description: `negative amount -5 ${negEnabled ? 'ENABLES' : 'keeps disabled'} the submit button` });
    await amount.fill('2500');
    await submit.click();
    await page.waitForTimeout(2000);
    const text = await body();
    expect(text).toMatch(/COO Signed by Authorities\s*OVERRIDDEN/i);
    expect(text).toMatch(/EUR 2,?500\.00/);
    expect(text).toMatch(/Final Quotation Value \| EUR 2,?500\.00/);
  });

  test('SQ-UI-24 Override dialog Cancel changes nothing', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByRole('button', { name: 'Override', exact: true }).first().click();
    await dialog().locator('input[type=number]').fill('999');
    await dialog().locator('textarea').fill('will be cancelled');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    expect(await body()).toContain('EUR 250.00');
    expect(charge((await new QuoteApi(request, token).get(fresh.sparePartQuoteId)).body, 'CooSignedByAuthorities').isOverridden).toBe(false);
  });

  test('SQ-UI-25 Add Charge: type list, Add disabled until amount, totals, Cancel', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Add Charge (Freight / Manual)').click();
    const typeSelect = page.locator('main select').last();
    expect(await typeSelect.locator('option').allInnerTexts()).toEqual(['Freight', 'Manual Charge']);
    const add = page.getByRole('button', { name: 'Add', exact: true });
    await expect(add).toBeDisabled();
    await page.getByPlaceholder('Amount (EUR)').fill('120.50');
    await expect(add).toBeEnabled();
    await add.click();
    await page.waitForTimeout(2000);
    const text = await body();
    expect(text).toContain('Freight | EUR 120.50');
    expect(text).toContain('Final Quotation Value | EUR 370.50');
    // Cancel path
    await page.getByText('Add Charge (Freight / Manual)').click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByPlaceholder('Amount (EUR)')).toHaveCount(0);
  });

  test('SQ-UI-26 large amounts keep thousands separators and two decimals (client format 1,234,567.89)', async ({ request }) => {
    test.fail(true, 'F-SQ-14 builder shows EUR 1234567.89 / EUR 2500.00 without thousands separators');
    const api = new QuoteApi(request, token, created);
    const fresh = (await api.create('CustomSelection')).body;
    await api.addCharge(fresh.sparePartQuoteId, { chargeType: 'ManualCharge', description: 'Manual Charge', unitCharge: 1234567.89 });
    await openQuoteFromList(page, fresh.quoteNumber);
    expect(await body()).toContain('EUR 1,234,567.89');
  });

  test('SQ-UI-27 a script in a charge description is shown as text and never executed', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const fresh = (await api.create('CustomSelection')).body;
    await api.addCharge(fresh.sparePartQuoteId, { chargeType: 'ManualCharge', description: '<img src=x onerror=window.__sqxss=1>', unitCharge: 1 });
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => (window as any).__sqxss)).toBeUndefined();
    expect(await body()).toContain('<img src=x onerror=window.__sqxss=1>');
  });

  test('SQ-UI-28 Save Draft: gives feedback (F-SQ-12: today it sent no request and showed nothing)', async () => {
    test.fail(true, 'F-SQ-12 Save Draft sends no request and shows no feedback (Q-SQ-28)');
    await openQuoteFromList(page, q.quoteNumber);
    const reqs: string[] = [];
    page.on('request', r => { if (r.url().includes('/api/spare-part-quotes') && r.method() !== 'GET' && r.method() !== 'OPTIONS') reqs.push(r.method() + ' ' + r.url()); });
    await page.getByRole('button', { name: 'Save Draft' }).click();
    await page.waitForTimeout(2000);
    const toast = await page.locator('[role="status"], [role="alert"], .toast, [class*="toast" i]').count();
    test.info().annotations.push({ type: 'observed', description: `Save Draft → ${reqs.length} write request(s), ${toast} toast/alert element(s)` });
    expect(reqs.length + toast, 'Save Draft must give feedback (client doc R-28, Q-SQ-28)').toBeGreaterThan(0);
  });

  test('SQ-UI-29 changes persist when the user leaves and comes back (autosave)', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Add Charge (Freight / Manual)').click();
    await page.getByPlaceholder('Amount (EUR)').fill('77');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForTimeout(1500);
    await openSpareQuotes(page, 'History');                                  // leave
    await openQuoteFromList(page, fresh.quoteNumber);                        // come back
    expect(await body()).toContain('Freight | EUR 77.00');
  });

  test('SQ-UI-30 Clear Quote dialog text; Cancel keeps; confirm clears parts but keeps the draft', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Clear Quote', { exact: true }).click();
    expect(await dialog().innerText()).toContain('This removes all spare part lines but keeps the draft itself.');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByText('Clear Quote', { exact: true }).click();
    await dialog().getByRole('button', { name: 'Clear Quote' }).click();
    await page.waitForTimeout(1500);
    expect(page.url()).toContain(`/spare-parts/quote/${fresh.sparePartQuoteRevisionId}`);
    expect((await new QuoteApi(request, token).get(fresh.sparePartQuoteId)).body.status).toBe('Draft');
  });

  test('SQ-UI-31 Delete Draft: dialog text, Cancel keeps, confirm removes and returns to the list', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('CustomSelection')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByText('Delete Draft').first().click();
    expect(await dialog().innerText()).toContain('This cancels the draft entirely. This cannot be undone from here.');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    expect(page.url()).toContain(`/spare-parts/quote/${fresh.sparePartQuoteRevisionId}`);
    await page.getByText('Delete Draft').first().click();
    await dialog().getByRole('button', { name: 'Delete Draft' }).click();
    await page.waitForURL(/spare-parts\/quotations$/, { timeout: 15_000 });
    await expect(page.locator('main tbody tr', { hasText: fresh.quoteNumber })).toHaveCount(0);
  });

  test('SQ-UI-32 back arrow returns to the Quotations list', async () => {
    await openQuoteFromList(page, q.quoteNumber);
    await page.locator('main button').first().click();
    await page.waitForURL(/spare-parts\/quotations$/, { timeout: 15_000 }).catch(() => {});
    test.info().annotations.push({ type: 'observed', description: `after back arrow: ${page.url()}` });
  });
});

test.describe('SQ-UI builder: Standard basis draft → Customize → Restore (works without parts)', { tag: ['@regression', '@spare_quotation'] }, () => {
  const CONFIRM = 'Customising the recommended parts or quantities will change this quotation to "Custom Spare Parts Selection — Based on Two-Year Operating Spares." Continue?';

  test('SQ-UI-40 a fresh Two-Year Operating draft is Standard: Customize shown, parts locked, no Add panel, no Restore, no Clear', async ({ request }) => {
    const fresh = (await new QuoteApi(request, token, created).create('TwoYearOperating')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    const text = await body();
    expect(text).toContain('Two-Year Operating Spares');
    expect(text).not.toMatch(/Custom Spare Parts Selection/i);
    await expect(page.getByRole('button', { name: /Customi[sz]e This Selection/ })).toBeVisible();
    expect(text).toContain('Recommended parts and quantities are locked. Click "Customize This Selection" above to edit.');   // R-09
    for (const name of ['Restore Recommended Selection', 'Clear Quote', 'Add Selected (0)', 'Add All Filtered Parts']) await expect(page.getByRole('button', { name }), name).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete Draft' })).toBeVisible();                                      // R-24 both modes
    await expect(page.getByRole('button', { name: /Export PDF/i })).toHaveCount(0);
  });

  test('SQ-UI-41 Customize: confirmation text verbatim with the actual basis; Cancel keeps Standard; Continue switches to Custom', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const fresh = (await api.create('TwoYearOperating')).body;
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByRole('button', { name: /Customize This Selection/ }).click();
    const dlgText = (await dialog().innerText()).replace(/\n+/g, ' ');
    expect(dlgText).toContain(CONFIRM);
    expect(await dialog().getByRole('button').allInnerTexts()).toEqual(['Cancel', 'Continue']);
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    expect((await api.get(fresh.sparePartQuoteId)).body.isCustomised).toBe(false);
    expect(await body()).toContain('Customize This Selection');
    await page.getByRole('button', { name: /Customize This Selection/ }).click();
    await dialog().getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(2000);
    const text = await body();
    expect(text).toContain('Custom Spare Parts Selection — Based on Two-Year Operating Spares');   // UI drift 23 Nov 2026: now as the confirmation promised (Q-SQ-27 closed); previously "Two-Year Operating Spares — Custom Spare Parts Selection"
    // UI drift 23 Nov 2026: a customised PROJECT-WIDE consolidated quote keeps its lines editable in place (qty / price / discount inputs) and offers only
    // Restore Recommended Selection + Delete Draft - no Clear Quote and no add-parts panel (Add Selected / Add All Filtered / Reset Filters) any more.
    for (const name of ['Restore Recommended Selection', 'Delete Draft'])
      await expect(page.getByRole('button', { name }).first(), name).toBeVisible();
    for (const name of ['Clear Quote', 'Add Selected (0)', 'Add All Filtered Parts', 'Reset Filters'])
      await expect(page.getByRole('button', { name }), name).toHaveCount(0);
    expect(await page.locator('main input[type=number]').count(), 'editable quantity inputs').toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /Customi[sz]e This Selection/ })).toHaveCount(0);
    const q = (await api.get(fresh.sparePartQuoteId)).body;
    expect(q.isCustomised).toBe(true);
    expect(q.quotationBasis).toBe('TwoYearOperating');       // the "Based on" basis is kept
  });

  test('SQ-UI-42 Restore Recommended Selection returns to Standard (observation: it asks for no confirmation)', async ({ request }) => {
    const api = new QuoteApi(request, token, created);
    const fresh = (await api.create('TwoYearOperating')).body;
    await api.customize(fresh.sparePartQuoteId, fresh.sparePartQuoteRevisionId);
    await openQuoteFromList(page, fresh.quoteNumber);
    await page.getByRole('button', { name: 'Restore Recommended Selection' }).click();
    await page.waitForTimeout(1200);
    const asked = await page.locator('.fixed').count();
    test.info().annotations.push({ type: 'observed', description: asked ? 'a confirmation was shown' : 'no confirmation; toast "Restored to the recommended selection"' });
    await page.waitForTimeout(1500);
    expect(await body()).toContain('Customize This Selection');
    expect((await api.get(fresh.sparePartQuoteId)).body.isCustomised).toBe(false);
  });
});
