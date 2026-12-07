/**
 * Spare Part Quotes — cases that cannot run yet. Each one is registered here as a named `test.fixme`
 * so it shows up in every run as "skipped" with its ID; the full steps and expected results are in
 * SPARE_QUOTATION_MASTER_TEST_CASES.md (same ID). Two reasons a case is blocked:
 *
 *   DATA   project 2609-01 has 0 equipment, so no spare part is linked to any P&ID (eligible-parts = []).
 *          Needs ≥ 2 Active P&IDs with equipment linked to spare parts that carry category quantities (Q-SQ-07).
 *   ISSUE  the case issues a quotation: that sends an email with PDF to the client, notifies Super Admins and cannot be
 *          undone (only Withdrawn). Needs the user's go-ahead and SQ_ALLOW_ISSUE=1 (Q-SQ-45).
 *   OTHER  needs something else, named in the third column (client rule, dev clock, second account, future feature).
 *
 * SQ-DATA-00 is the switch: it turns red the day test data exists — then convert the DATA cases to real tests.
 */
import { test, expect, request as pwRequest } from '@playwright/test';
import { QuoteApi, SQ_PROJECT, openRoleSession } from './helpers';

test('SQ-DATA-00 the test project has eligible spare parts (seeded 2026-10-27: P12, P21, P22 — see master file section 13)', { tag: ['@smoke', '@regression', '@spare_quotation'] }, async ({ browser }) => {
  const s = await openRoleSession(browser, 'superAdmin');
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  try {
    const r = await new QuoteApi(ctx, s.token).eligible(SQ_PROJECT.id);
    expect(r.status).toBe(200);
    expect((r.body ?? []).length).toBeGreaterThan(0);
  } finally { await ctx.dispose(); await s.context.close(); }
});

type Blocked = [id: string, title: string, why: 'DATA' | 'ISSUE' | 'DATA+ISSUE' | string];
const BLOCKED: Blocked[] = [
  // Standard Quotation Basis
  ['SQ-STD-03', 'Only the latest customer-visible Active/Approved revision per P&ID; Draft/Rejected/Recalled/Superseded excluded', 'DATA'],
  ['SQ-STD-08', 'P&ID and Supplier filters change the view only; totals and other P&IDs unchanged', 'DATA'],
  ['SQ-STD-11', 'Quantity change / delete part / remove P&ID / add part on Standard → confirmation names the ACTUAL basis', 'DATA'],
  ['SQ-STD-14', 'Restore Recommended Selection (Standard-origin only) restores full list and returns to Standard when equal', 'DATA'],
  ['SQ-STD-15', 'Changing Quotation Basis asks before removing lines; customised draft → clear or retain as Custom', 'DATA + Q-SQ-37 (no basis selector in the builder)'],
  ['SQ-STD-17', 'Standard basis on a project with no eligible parts shows a clear empty-state message', 'DATA'],
  // Custom selection and adding parts
  ['SQ-CUS-02', 'Cascading filter order Basis → P&ID → Supplier → Equipment Tag → Spare Part', 'DATA'],
  ['SQ-CUS-04', 'Supplier and Equipment Tag lists show only values of the selected P&ID; both optional', 'DATA'],
  ['SQ-CUS-06', 'Search by TPS ID, supplier part number and description (partial, case-insensitive, special characters)', 'DATA'],
  ['SQ-CUS-07', 'Multi-select; counter "Add Selected (n)"', 'DATA'],
  ['SQ-CUS-08', 'Add Selected groups lines under the P&ID; Project, P&ID and Equipment Tag relations kept', 'DATA'],
  ['SQ-CUS-09', 'Add All Filtered Parts respects the active filters', 'DATA'],
  ['SQ-CUS-10', 'Change P&ID and add more — earlier lines stay', 'DATA'],
  ['SQ-CUS-12', 'Reset Filters clears filters only, lines untouched', 'DATA'],
  // Duplicates
  ['SQ-DUP-03', 'Add Selected → individual warning per duplicate', 'DATA'],
  ['SQ-DUP-04', 'Add All Filtered Parts → one summary of existing lines; quantities unchanged unless confirmed', 'DATA'],
  ['SQ-DUP-05', 'Headings "Same Part, Different P&ID" / "Same Part, Same P&ID" present in the UI text', 'DATA'],
  ['SQ-DUP-07', 'Result message "N parts added, M quantities updated and K part skipped." — counts correct, singular/plural', 'DATA'],
  ['SQ-DUP-08', 'Filters stay in place after adding', 'DATA'],
  // Draft handling
  ['SQ-DRF-01', 'Every change autosaves (parts, quantities, charges)', 'DATA'],
  ['SQ-DRF-03', 'Undo Last Add removes exactly the last add action', 'DATA'],
  ['SQ-DRF-04', 'Remove an individual line (Custom/customised only)', 'DATA'],
  ['SQ-DRF-05', 'Remove All Lines Under One P&ID asks confirmation', 'DATA'],
  ['SQ-DRF-06', 'Clear Quote with parts present asks confirmation and removes all parts', 'DATA'],
  ['SQ-DRF-07', 'Delete Draft with parts present', 'DATA'],
  ['SQ-DRF-10', 'Two sessions edit the same draft (concurrency, last-write)', 'DATA + Q-SQ-42'],
  // Pricing calculations
  ['SQ-PRC-05', 'Customer-created quote gets the 10% DIY discount', 'DATA + customer with grant on 2609-01 (Q-SQ-21)'],
  ['SQ-PRC-06', 'Customised customer quote keeps the 10% discount', 'DATA + customer with grant'],
  ['SQ-PRC-09', 'Minimum Order Fee base: before or after discount', 'DATA + Q-SQ-08'],
  ['SQ-PRC-10', 'Invoice Signed by Authorities only for customers with country = Kuwait', 'Kuwait client project (Q-SQ-09)'],
  ['SQ-PRC-12', 'Inactive pricing rule is not applied to new drafts', 'SQ_ALLOW_RULE_WRITES + user OK (edits shared rule)'],
  ['SQ-PRC-13', 'Changing a pricing rule affects new drafts but not issued quotes', 'SQ_ALLOW_RULE_WRITES + ISSUE'],
  ['SQ-PRC-14', 'Prototype rule Cost / 0.6 vs master Price (which field is the list price?)', 'Q-SQ-01'],
  ['SQ-PRC-15', 'Rounding of half-cent values (0.005) on qty × price', 'DATA'],
  ['SQ-PRC-16', 'Customer cannot see cost price (UI and API); TPS can', 'DATA + Q-SQ-01'],
  // Issuing, revisions, expiry, withdrawal
  ['SQ-ISS-05', 'Customer cannot create a revision', 'ISSUE'],
  ['SQ-ISS-06', 'TPS withdraws an issued quotation (reason required)', 'ISSUE'],
  ['SQ-ISS-07', 'Expired after validity (30 days / 1 month — Q-SQ-04)', 'ISSUE + dev clock'],
  ['SQ-ISS-09', 'Illegal status changes refused (Draft → Expired, Withdrawn → Issued)', 'ISSUE'],
  ['SQ-ISS-10', 'Revision numbering R00 → R01 → R02; quote number unchanged', 'ISSUE'],
  ['SQ-ISS-11', 'Orders / History lists Issued quotes (and Expired/Withdrawn? Q-SQ-24)', 'ISSUE'],
  ['SQ-ISS-12', 'Issue an empty quote (no parts): allowed or refused?', 'ISSUE + Q-SQ-46'],
  // PDF
  ['SQ-PDF-01', 'PDF mirrors "SPARE PART QUOTE FORMAT (16 Sep 26)": title, header, address block, quote number, date, expiry', 'ISSUE'],
  ['SQ-PDF-02', 'Columns TPS ID / DESCRIPTION / QTY / LIST PRICE per UNIT / DISCOUNT / NET PRICE per UNIT / NET VALUE', 'ISSUE'],
  ['SQ-PDF-03', 'Lines grouped under "P&ID <number>-R<nn> <title>" headings', 'ISSUE'],
  ['SQ-PDF-04', 'Line text: supplier + part no, TAG list, description, consists-of, NET WEIGHT (KG), HS CODE', 'ISSUE'],
  ['SQ-PDF-05', 'Extra charges at the END of the quote (not the beginning), no Hours line', 'ISSUE'],
  ['SQ-PDF-06', 'Totals block: subtotal, discount (10%), after discount, other charges, FINAL QUOTATION VALUE EUR — arithmetic', 'ISSUE'],
  ['SQ-PDF-07', 'TERMS text and the two footer lines (UEN, registered office) verbatim', 'ISSUE'],
  ['SQ-PDF-08', 'Page break keeps table headers and groups readable (multi-page)', 'ISSUE'],
  ['SQ-PDF-09', 'Long descriptions / special characters / non-ASCII render without clipping', 'ISSUE'],
  ['SQ-PDF-10', 'PDF of a TPS-created quote shows no discount line', 'ISSUE'],
  // Notifications
  ['SQ-NTF-01', 'Draft: no notification to anybody (including TPS for customer drafts)', 'DATA'],
  ['SQ-NTF-02', 'Pending TPS Review → bell notification to Super Admins', 'DATA + Q-SQ-31'],
  ['SQ-NTF-03', 'Issued → email to client with PDF + bell notification to Super Admins (email checked manually)', 'ISSUE'],
  ['SQ-NTF-04', 'Expired → bell notification to client', 'ISSUE + dev clock'],
  ['SQ-NTF-05', 'Withdrawn → bell notification to client', 'ISSUE'],
  // TPS workflow
  ['SQ-TPS-01', 'TPS selects any authorised customer/project; list shows only authorised ones', 'Q-SQ-20'],
  ['SQ-TPS-03', 'Cost price visible to TPS only', 'DATA + Q-SQ-01'],
  ['SQ-TPS-06', 'TPS can open a customer draft read-only, marked "Customer Draft"', 'customer-created draft (Q-SQ-21)'],
  ['SQ-TPS-07', 'TPS cannot edit/price/issue/submit a customer draft', 'customer-created draft'],
  ['SQ-TPS-08', 'Only TPS users assigned to that customer/project can view a customer draft', 'customer-created draft + Q-SQ-20'],
  ['SQ-TPS-09', 'Merely viewing a customer draft does not remove the DIY discount', 'customer-created draft + DATA'],
  ['SQ-TPS-12', 'TPS creates revisions / withdraws; override of price/discount only with permission', 'ISSUE + Q-SQ-12'],
  // Integration and end-to-end
  ['SQ-INT-01', 'Master spare-part price change after a part is in a draft: live or snapshot?', 'DATA + Q-SQ-41'],
  ['SQ-INT-02', 'Spare part set Inactive after being added', 'DATA + Q-SQ-40'],
  ['SQ-INT-03', 'Equipment–spare link removed after being added', 'DATA + Q-SQ-41'],
  ['SQ-INT-04', 'P&ID revision superseded/recalled after a draft was built', 'DATA'],
  ['SQ-INT-05', 'Client country changed to/from Kuwait → Invoice charge appears/disappears', 'Kuwait client (Q-SQ-09)'],
  ['SQ-INT-06', 'Project stage Draft/Quotation/In Execution/Closed — may a quote be started?', 'Q-SQ-38'],
  ['SQ-INT-07', 'Customer access revoked mid-draft → draft no longer readable/editable', 'customer with grant (Q-SQ-21)'],
  ['SQ-INT-08', 'Dashboard "Active Quotes" card vs spare quotes', 'Q-SQ-39'],
  ['SQ-E2E-01', 'Customer DIY: Get Quote → Standard Two-Year → review → Generate → email+PDF → My Orders', 'DATA + ISSUE + customer with grant'],
  ['SQ-E2E-02', 'Customer customises a Standard quote → "Based on …" label → Generate', 'DATA + ISSUE + customer with grant'],
  ['SQ-E2E-03', 'Customer builds a Custom quote across 2 P&IDs with duplicates → Generate', 'DATA + ISSUE + customer with grant'],
  ['SQ-E2E-04', 'TPS on behalf: parts + freight + COO override → Generate → no discount', 'DATA + ISSUE'],
  ['SQ-E2E-05', 'Missing information → Pending TPS Review → Super Admin completes → Issue', 'DATA + ISSUE + Q-SQ-31'],
  ['SQ-E2E-06', 'Revision R01 of an issued quote, then withdraw', 'DATA + ISSUE'],
  ['SQ-E2E-07', 'Expiry of an issued quote (dev clock)', 'DATA + ISSUE + dev clock'],
];

for (const [id, title, why] of BLOCKED) {
  test.fixme(`${id} ${title}  [blocked: ${why}]`, async () => { /* steps + expected results: master file, same ID */ });
}

test.describe('guarded: needs the user\'s explicit go-ahead', () => {
  test('SQ-ISS-00 issuing is allowed only with SQ_ALLOW_ISSUE=1', async () => {
    test.skip(process.env.SQ_ALLOW_ISSUE !== '1', 'Generate Quotation sends an email with PDF and cannot be undone — not run without SQ_ALLOW_ISSUE=1 (see Q-SQ-45)');
    // intentionally empty: the ISSUE cases above are written once the data exists and the user agrees
  });
});
