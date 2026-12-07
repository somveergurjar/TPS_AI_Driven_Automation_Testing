/**
 * Spare Part Quotes — Pricing Rules screen (Super Admin) and the customer-side pages (Client Admin).
 * Master file: SPARE_QUOTATION_MASTER_TEST_CASES.md (sections SQ-PR-*, SQ-CUST-*). Read-only: nothing is created or changed here.
 * The customer "Start Quote" button is never pressed (the Client Admin account is not granted on the test project).
 */
import { test, expect } from '@playwright/test';
import { BASES, SQ_PROJECT, hasCreds, openRoleSession } from './helpers';

const flat = (s: string) => s.replace(/\n+/g, ' | ').replace(/\t/g, ' ');

test.describe('SQ-PR Pricing Rules screen', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-PR-02..06 title, columns, the four rules (3 charges + sales-price divisor), no Hours', async ({ browser }) => {
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'superAdmin');
    try {
      const { page } = s;
      await page.locator('aside, nav').first().getByText('Pricing Rules', { exact: true }).click();
      await page.waitForURL(/pricing-rules/);
      await page.waitForTimeout(2500);
      const main = page.locator('main').first();
      const text = flat(await main.innerText());
      expect(text).toMatch(/^Pricing Rules/);
      expect(text).toContain('Charge Configuration • 4 rules');   // UI drift 23 Nov 2026: was 3 rules, now + Spare Part Sales Price (cost ÷ divisor)
      const heads = (await main.locator('th').allInnerTexts()).map(h => h.trim().toUpperCase());
      expect(heads).toEqual(['CHARGE TYPE', 'UNIT CHARGE (EUR)', 'THRESHOLD AMOUNT (EUR)', 'CONDITION', 'ACTIVE']);
      const rows = (await main.locator('tbody tr').allInnerTexts()).map(r => r.split('\t').map(c => c.trim()));
      expect(rows).toEqual([
        ['COO Signed by Authorities',     '250.00', '—',        '—',               'Active'],
        ['Invoice Signed by Authorities', '250.00', '—',        'Country = Kuwait', 'Active'],
        ['Minimum Order Fee',             '300.00', '1,000.00', '—',               'Active'],
        ['Spare Part Sales Price',        '÷ 0.60', '—',        'Spare part selling price = cost ÷ divisor', 'Active'],
      ]);
      expect(text).not.toMatch(/Hours/i);                                   // removed 15 Oct
      // read-only as built: no edit / add / toggle controls (the API has a PUT — see F-SQ-10)
      // UI drift 23 Nov 2026: the page gained a "QUOTATION SETTINGS" block (validity / reminders / order e-mail) with its own controls, so read-only is asserted on the charge table
      const table = main.locator('table').first();
      expect(await table.getByRole('button').count()).toBe(0);
      expect(await table.locator('input, select, [role="switch"]').count()).toBe(0);
      test.info().annotations.push({ type: 'observed', description: `controls outside the table (QUOTATION SETTINGS): buttons=${JSON.stringify((await main.getByRole('button').allInnerTexts()).map(b => b.trim()))} inputs=${await main.locator('input, select, textarea').count()}` });
    } finally { await s.context.close(); }
  });

  test('SQ-PR-07 amounts on this screen use thousands separators (1,000.00) — the builder does not (F-SQ-14)', async ({ browser }) => {
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'superAdmin');
    try {
      await s.page.locator('aside, nav').first().getByText('Pricing Rules', { exact: true }).click();
      await s.page.waitForTimeout(2500);
      expect(flat(await s.page.locator('main').first().innerText())).toContain('1,000.00');
    } finally { await s.context.close(); }
  });
});

test.describe('SQ-CUST customer-side pages (Client Admin)', { tag: ['@regression', '@spare_quotation'] }, () => {
  test('SQ-CUST-01 menu "Spare Parts" expands to Get Quote / My Quotes / My Orders (doc says Request a Quote / My Quotations / Orders-History: Q-SQ-23)', async ({ browser }) => {
    test.skip(!hasCreds('clientAdmin'), 'no Client Admin credentials');
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'clientAdmin');
    try {
      const side = s.page.locator('aside, nav').first();
      await side.getByText('Spare Parts', { exact: true }).first().click();
      await s.page.waitForTimeout(1200);
      const t = flat(await side.innerText());
      for (const item of ['Get Quote', 'My Quotes', 'My Orders']) expect(t, item).toContain(item);
      // the document names:
      test.info().annotations.push({ type: 'observed', description: `doc names present? Request a Quote=${t.includes('Request a Quote')} My Quotations=${t.includes('My Quotations')} Orders / History=${t.includes('Orders / History')}` });
    } finally { await s.context.close(); }
  });

  test('SQ-CUST-02 Request a Quote page: labels (incl. quotation scope) and the same six bases; no cost/TPS-only fields', async ({ browser }) => {
    test.skip(!hasCreds('clientAdmin'), 'no Client Admin credentials');
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'clientAdmin');
    try {
      const side = s.page.locator('aside, nav').first();
      await side.getByText('Spare Parts', { exact: true }).first().click();
      await side.getByText('Get Quote', { exact: true }).click();
      await s.page.waitForURL(/request-quote/);
      await s.page.waitForTimeout(1500);
      const main = s.page.locator('main').first();
      const t = flat(await main.innerText());
      expect(t).toMatch(/^Request a Quote/);
      expect((await main.locator('label').allInnerTexts()).map(l => l.trim().toUpperCase())).toEqual(['1. SELECT PROJECT', '2. SELECT QUOTATION BASIS', '3. QUOTATION SCOPE', 'PROJECT-WIDE CONSOLIDATED', 'MULTIPLE-PROJECT / FACTORY-WIDE CONSOLIDATED']);   // UI drift 23 Nov 2026: + quotation scope radios (no Tag numbers select for the customer: it is fixed to Client tags)
      expect(await main.locator('select option').allInnerTexts()).toEqual(BASES.map(b => b.label));
      await expect(main.getByRole('button', { name: 'Start Quote' })).toBeDisabled();
      // project suggestions: only projects this customer can access — the test project must not be offered without a grant
      await main.locator('input[type=text]').first().fill(SQ_PROJECT.number);        // UI drift 23 Nov 2026: placeholder is "Select a project" on the customer page (was "Search projects...")
      await s.page.waitForTimeout(1200);
      const offered = await s.page.getByText(`${SQ_PROJECT.number} — ${SQ_PROJECT.name}`).count();
      test.info().annotations.push({ type: 'observed', description: `test project offered to a customer with no grant: ${offered > 0}` });
    } finally { await s.context.close(); }
  });

  test('SQ-CUST-03 My Quotes shows only quotes of projects the customer can access (F-SQ-09: it lists a TPS draft on a project without a grant)', async ({ browser }) => {
    test.skip(!hasCreds('clientAdmin'), 'no Client Admin credentials');
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'clientAdmin');
    try {
      const side = s.page.locator('aside, nav').first();
      await side.getByText('Spare Parts', { exact: true }).first().click();
      await side.getByText('My Quotes', { exact: true }).click();
      await s.page.waitForURL(/my-quotations/);
      await s.page.waitForTimeout(2500);
      const t = flat(await s.page.locator('main').first().innerText());
      expect(t).toMatch(/^My Quotations/);
      test.info().annotations.push({ type: 'observed', description: 'My Quotes rows mentioning ' + SQ_PROJECT.number + ': ' + (t.split(SQ_PROJECT.number).length - 1) + ' (list-endpoint leak is asserted by SQ-SEC-13)' });
    } finally { await s.context.close(); }
  });

  test('SQ-CUST-04 My Orders = "Order Confirmations" page (read-only, issued orders only; was "Orders / History")', async ({ browser }) => {
    test.skip(!hasCreds('clientAdmin'), 'no Client Admin credentials');
    test.setTimeout(160_000);
    const s = await openRoleSession(browser, 'clientAdmin');
    try {
      const side = s.page.locator('aside, nav').first();
      await side.getByText('Spare Parts', { exact: true }).first().click();
      await side.getByText('My Orders', { exact: true }).click();
      // UI drift 23 Nov 2026: route /spare-parts/orders (was /orders-history), title "Order Confirmations", "N order confirmations · issued orders, read-only"
      await s.page.waitForURL(/spare-parts\/orders$/);
      await expect(s.page.locator('main').getByText('Loading…')).toHaveCount(0, { timeout: 60_000 });
      await s.page.waitForTimeout(1000);
      const t = flat(await s.page.locator('main').first().innerText());
      expect(t).toMatch(/^Order Confirmations/);
      expect(t).toContain('issued orders, read-only');
      const heads = (await s.page.locator('main th').allInnerTexts()).map(h => h.trim().toUpperCase()).filter(Boolean);
      expect(heads).toEqual(['ORDER CONFIRMATION', 'QUOTATION', 'PROJECT', 'CLIENT PO', 'PO DATE', 'STATUS', 'ISSUED', 'LINES', 'VALUE']);
      const rows = await s.page.locator('main tbody tr').allInnerTexts();
      for (const r of rows) expect(r.toUpperCase()).toContain('ISSUED');
    } finally { await s.context.close(); }
  });
});
