// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md
//   (Section E — Client-Reported Defects: TC-DMU-BUG02 through BUG16)
// seed: tests/document_module/setup.ts
//
// Consolidated regression file for the client-reported bugs that don't
// already have their own dedicated spec file (BUG-11/17/18/19 each have one,
// since they're tied closely to specific create/edit flows already covered
// elsewhere — kept separate rather than duplicated here). Deliberately kept
// apart from the functional-flow spec files: this file exists purely to
// track UI/cosmetic defect statuses independent of any one user flow.
//
// Some tests are EXPECTED TO FAIL on purpose (documenting still-open bugs);
// some are expected to PASS (confirming bugs already fixed since they were
// first logged — re-verified 2026-07-30). Each test's comment states which.
// A few bugs (BUG-06, 10, 12, 13) are marked test.skip() with a reason —
// they were "not reproduced" in manual re-testing and have no known repro
// steps to automate reliably; re-enable once a concrete repro is available.
//
// Only ever touches documents this file creates itself — never a
// pre-existing/production record (exact-match row targeting throughout).

import { test, expect } from '@playwright/test';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator, exactCellLocator } from './setup';

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function fillMandatoryFields(page: import('@playwright/test').Page, docName: string, category: string, docTypeIndex = 1) {
  const nameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
  await nameInput.fill(docName);
  await nativeSelectByLabel(page, 'Category').selectOption({ label: category });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Document Type').selectOption({ index: docTypeIndex });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'General' });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Provided By').selectOption({ label: 'TPS' });
  await page.waitForTimeout(300);
}

test.describe('Document Module - Updation: Client-Reported Bug Regressions (BUG-02 to BUG-16)', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-BUG02 — expected to FAIL (still open)
  test('TC-DMU-BUG02 – Expiry/Due Date must reject a past date', async ({ page }) => {
    await fillMandatoryFields(page, TestDataGenerator.generateRandomDocumentName(), 'Compliance & Certificates');

    const expiryInput = page.locator('input[type="date"]').first();
    await expect(expiryInput, 'Expiry / Due Date field not found for a Certificate-type Document Type').toBeVisible({ timeout: 5000 });
    await expiryInput.fill('2020-01-01');
    await page.waitForTimeout(300);

    await page.locator('button:has-text("Save Document")').first().click();
    await page.waitForTimeout(800);

    // Scoped to the established validation-message class (p.text-xs.text-red-500)
    // and requiring "date"/"expiry" AND "past"/"invalid" together in the SAME
    // element's own text — a broader whole-page regex previously produced a
    // false positive by matching the "EXPIRY / DUE DATE" label and an
    // unrelated "Remarks is required" message as one combined container.
    const pastDateError = page.locator('p.text-xs.text-red-500').filter({ hasText: /past|invalid/i }).filter({ hasText: /date|expiry/i }).first();
    await expect(
      pastDateError,
      'A past Expiry/Due Date should be rejected with a validation message — currently accepted silently (BUG-02)',
    ).toBeVisible({ timeout: 5000 });
  });

  // TC-DMU-BUG03 — expected to PASS (fixed, confirmed 2026-07-30)
  test('TC-DMU-BUG03 – Dropdown placeholder text must be uppercase (fixed)', async ({ page }) => {
    const categoryPlaceholder = await nativeSelectByLabel(page, 'Category').locator('option').first().textContent();
    expect(categoryPlaceholder?.trim(), 'Category placeholder should be uppercase').toBe('SELECT CATEGORY...');

    const providedByPlaceholder = await nativeSelectByLabel(page, 'Provided By').locator('option').first().textContent();
    expect(providedByPlaceholder?.trim(), 'Provided By placeholder should be uppercase').toBe('SELECT SOURCE...');

    const scopePlaceholder = await nativeSelectByLabel(page, 'Scope').locator('option').first().textContent();
    expect(scopePlaceholder?.trim(), 'Scope placeholder should be uppercase').toBe('SELECT SCOPE...');
  });

  // TC-DMU-BUG04 — expected to PASS (fixed, confirmed 2026-07-30)
  test('TC-DMU-BUG04 – No stray icon on the Visibility label (fixed)', async ({ page }) => {
    const visibilityContainer = page.locator('label:has-text("Visibility")').first().locator('xpath=..');
    const iconCount = await visibilityContainer.locator('svg').count();
    expect(iconCount, 'No icon should render inside the Visibility field container').toBe(0);
  });

  // TC-DMU-BUG05 — expected to FAIL (still open).
  // IMPORTANT: there are TWO separate "N selected" badges in this section —
  // the main one next to the "Keywords" label (which IS accurate), and a
  // SECOND, separate one next to "+ Add equipment/topic keywords" (screenshot-
  // confirmed: shows "1 selected" with zero broad chips ever touched). An
  // earlier version of this test only checked the first badge and produced a
  // false "fixed" result — this checks the second (real) one specifically.
  test('TC-DMU-BUG05 – "+ Add equipment/topic keywords" badge must show 0 with zero manual interaction', async ({ page }) => {
    await fillMandatoryFields(page, TestDataGenerator.generateRandomDocumentName(), 'Photo / Video', 1);

    const keywordsLabel = page.locator('p:has-text("Keywords")').first();
    await expect(keywordsLabel, 'Keywords section did not appear for Photo/Video').toBeVisible({ timeout: 5000 });

    const keywordsContainer = keywordsLabel.locator('xpath=..');
    const containerText = (await keywordsContainer.textContent()) ?? '';
    const allBadgeMatches = [...containerText.matchAll(/(\d+)\s*selected/gi)];

    expect(
      allBadgeMatches.length,
      `Expected 2 separate "N selected" badges (main Keywords badge + the one next to "+ Add equipment/topic keywords"). Found: ${JSON.stringify(allBadgeMatches.map(m => m[0]))}`,
    ).toBeGreaterThanOrEqual(2);

    // The second occurrence is the "+ Add equipment/topic keywords" sub-badge.
    const subBadgeCount = Number(allBadgeMatches[1][1]);
    expect(
      subBadgeCount,
      `"+ Add equipment/topic keywords" badge shows "${allBadgeMatches[1][0]}" but nothing in that sub-section has been touched — should be 0 (BUG-05)`,
    ).toBe(0);
  });

  // TC-DMU-BUG06 — not reproduced with normal navigation; needs an exact cold-load repro to automate reliably.
  test.skip('TC-DMU-BUG06 – Provided By/Scope options must populate on first load, no refresh needed', async () => {
    // Skipped: manual re-testing found both dropdowns fully populated on first
    // navigation in every attempt so far. Needs the client's exact repro (hard
    // refresh via F5, or a specific network condition) before this can be
    // automated meaningfully — see Document_Module_Updation_Test_Plan.md BUG-06.
  });

  // TC-DMU-BUG07 — expected to FAIL (still open)
  test('TC-DMU-BUG07 – Supplier column must show "-" when empty, not blank', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFields(page, docName, 'Technical / Process');
      const remarks = page.locator('textarea[placeholder="ENTER REMARKS / SUMMARY..."]').first();
      if ((await remarks.count()) > 0) await remarks.fill('BUG-07 regression coverage.');

      const mainDocInput = page.locator('input[type="file"]').first();
      await mainDocInput.setInputFiles(require('path').resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'));
      await page.waitForTimeout(400);

      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Create should succeed').toBeVisible({ timeout: 15000 });

      await helper.navigateToDocumentModule();
      await helper.waitForDocumentGrid();
      await helper.applyFilter(SELECTORS.documentNameFilter, docName);

      const row = page.locator('table tbody tr').filter({ has: exactCellLocator(page, docName.toUpperCase()) }).first();
      await expect
        .poll(() => row.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
        .toBeGreaterThanOrEqual(1);

      // Confirmed live column order: ... 8 Supplier ...
      const supplierCellText = (await row.locator('td').nth(8).textContent())?.trim() ?? '';
      expect(
        supplierCellText,
        `Supplier cell should show "-" when Provided By != Supplier, not a blank string (BUG-07). Actual: "${supplierCellText}"`,
      ).toBe('-');
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-BUG08 — needs re-scoping; the originally-reported column no longer
  // exists. Checking the closest current proxy (REVISIONS column) instead.
  test('TC-DMU-BUG08 – Main Document presence must be reflected in the listing (via REVISIONS column, re-scoped)', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFields(page, docName, 'Technical / Process');
      const remarks = page.locator('textarea[placeholder="ENTER REMARKS / SUMMARY..."]').first();
      if ((await remarks.count()) > 0) await remarks.fill('BUG-08 regression coverage.');

      const mainDocInput = page.locator('input[type="file"]').first();
      await mainDocInput.setInputFiles(require('path').resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'));
      await page.waitForTimeout(400);

      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Create should succeed').toBeVisible({ timeout: 15000 });

      await helper.navigateToDocumentModule();
      await helper.waitForDocumentGrid();
      await helper.applyFilter(SELECTORS.documentNameFilter, docName);

      const row = page.locator('table tbody tr').filter({ has: exactCellLocator(page, docName.toUpperCase()) }).first();
      await expect
        .poll(() => row.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
        .toBeGreaterThanOrEqual(1);

      // Confirmed live column order: ... 9 Revisions ...
      const revisionsCellText = (await row.locator('td').nth(9).textContent())?.trim() ?? '';
      expect(
        revisionsCellText,
        `Revisions cell should show "Rev0" for a record with a real Main Document uploaded. Actual: "${revisionsCellText}"`,
      ).toBe('Rev0');
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-BUG09 — expected to FAIL (still open)
  test('TC-DMU-BUG09 – Custom Keywords must be reflected in the listing and on reopening', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    const customKeyword = `CUSTOMKW${Date.now()}`;
    try {
      await fillMandatoryFields(page, docName, 'Knowledge / Training');
      const remarks = page.locator('textarea[placeholder="ENTER REMARKS / SUMMARY..."]').first();
      if ((await remarks.count()) > 0) await remarks.fill('BUG-09 regression coverage.');

      const customInput = page.locator('input[placeholder="TYPE A KEYWORD AND PRESS ENTER..."]').first();
      await expect(customInput, 'Custom keyword input not found').toBeVisible({ timeout: 5000 });
      await customInput.fill(customKeyword);
      await customInput.press('Enter');
      await page.waitForTimeout(400);

      const mainDocInput = page.locator('input[type="file"]').first();
      await mainDocInput.setInputFiles(require('path').resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'));
      await page.waitForTimeout(400);

      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Create should succeed').toBeVisible({ timeout: 15000 });

      // Check the listing.
      await helper.navigateToDocumentModule();
      await helper.waitForDocumentGrid();
      await helper.applyFilter(SELECTORS.documentNameFilter, docName);
      const row = page.locator('table tbody tr').filter({ has: exactCellLocator(page, docName.toUpperCase()) }).first();
      await expect
        .poll(() => row.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
        .toBeGreaterThanOrEqual(1);

      const rowText = (await row.textContent()) ?? '';
      expect(rowText, `Custom keyword "${customKeyword}" should appear in the listing row (BUG-09)`).toContain(customKeyword);

      // Check reopening for edit.
      await row.click();
      await page.waitForTimeout(1200);
      await expect(
        page.locator(`text=${customKeyword}`).first(),
        `Custom keyword "${customKeyword}" should appear when reopening the document for edit (BUG-09)`,
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-BUG10 — blocked on BUG-09 (the "before" state can't be isolated until custom keywords display correctly).
  test.skip('TC-DMU-BUG10 – Updated selection must persist correctly on reopen (blocked by BUG-09)', async () => {
    // Skipped: this case is inconclusive until BUG-09 is fixed — the "before"
    // keyword state currently never displays at all, so a before/after
    // comparison can't be isolated. Re-enable once BUG-09's regression case
    // (above) passes.
  });

  // TC-DMU-BUG12 — not reproduced; correctly blocked in every attempt so far.
  test.skip('TC-DMU-BUG12 – Save must be blocked without a mandatory Main File', async () => {
    // Skipped: manual re-testing found Save correctly blocked with no Main
    // Document and the "No main document" checkbox unchecked, in every
    // attempt. Needs the client's exact category/type/flow to reproduce —
    // see Document_Module_Updation_Test_Plan.md BUG-12.
  });

  // TC-DMU-BUG13 — not reproduced on the category/type combo tried so far.
  test.skip('TC-DMU-BUG13 – Remarks/Summary must stay optional on Edit for non-required categories', async () => {
    // Skipped: manual re-testing on Technical/Process -> Service Report showed
    // Remarks/Summary correctly optional on Edit. Needs the client to specify
    // which category/type combo showed it incorrectly required — see
    // Document_Module_Updation_Test_Plan.md BUG-13.
  });

  // TC-DMU-BUG15 — expected to FAIL (still open, wording changed since original report)
  test('TC-DMU-BUG15 – Main Document and Supporting Files upload buttons must use the same label', async ({ page }) => {
    const uploadButtonTexts = (await page.locator('button:has-text("Upload")').allTextContents()).map(t => t.trim());
    expect(uploadButtonTexts.length, 'Expected exactly 2 upload buttons (Main Document + Supporting Files)').toBe(2);

    const [mainDocButtonText, supportingFilesButtonText] = uploadButtonTexts;
    expect(
      mainDocButtonText,
      `Main Document and Supporting Files upload buttons should use the same label. Actual: "${mainDocButtonText}" vs "${supportingFilesButtonText}" (BUG-15)`,
    ).toBe(supportingFilesButtonText);
  });

  // TC-DMU-BUG16 — visual/whitespace defect; not reliably automatable via DOM
  // assertions without a brittle pixel-height check. Documented, not scripted.
  test.skip('TC-DMU-BUG16 – No unexplained empty space below Supporting Files', async () => {
    // Skipped: this is a purely visual layout defect (an empty gap below the
    // Supporting Files helper text). A DOM-based height/bounding-box check
    // would be too brittle (depends on exact fixed pixel heights that could
    // legitimately change with unrelated styling updates) to be a reliable
    // regression signal. Best verified by manual visual review or a
    // screenshot-diff tool — see Document_Module_Updation_Test_Plan.md BUG-16.
  });
});
