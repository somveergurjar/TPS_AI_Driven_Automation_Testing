// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-BUG18)
// seed: tests/document_module/setup.ts
//
// Regression case for BUG-18 (confirmed live, critical): a "no main document"
// record with exactly 2 Supporting Files correctly saves (per TC-DMU-45d). But
// editing that record down to exactly 1 Supporting File (by deleting one) does
// NOT trigger the same promotion-to-Main-Document behavior that correctly
// happens when a document is created directly with 1 file (TC-DMU-45b):
// "No main document" stays checked, the remaining file stays a Supporting
// File, and Revision History shows its no-main-document empty state instead
// of a Rev0 entry.
//
// This test is EXPECTED TO FAIL until BUG-18 is fixed — it documents the
// intended behavior (promotion + Rev0 entry) so the suite flips green
// automatically once fixed, same pattern as BUG-11/BUG-17.
//
// Only ever touches the document this test creates itself (exact-match row
// targeting throughout — never a pre-existing/production record).

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator, exactCellLocator } from './setup';

const FIXTURE_PDF_1 = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');
const FIXTURE_PDF_2 = path.resolve(__dirname, '../../test-data/td2801-datasheet.pdf');

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function openDocumentByExactName(page: import('@playwright/test').Page, helper: DocumentModuleHelpers, docName: string) {
  await helper.navigateToDocumentModule();
  await helper.waitForDocumentGrid();
  await helper.applyFilter(SELECTORS.documentNameFilter, docName);

  const row = page.locator('table tbody tr').filter({
    has: exactCellLocator(page, docName.toUpperCase()),
  }).first();
  await expect
    .poll(() => row.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
    .toBeGreaterThanOrEqual(1);
  await row.click();
  await page.waitForTimeout(1200);
}

test.describe('Document Module - Updation: BUG-18 Regression (Promotion On Edit Down To 1 File)', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
  });

  // TC-DMU-BUG18
  test('TC-DMU-BUG18 – Deleting 1 of 2 Supporting Files must promote the remaining file to Main Document', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();

    try {
      // Step 1: create a "no main document" record with 2 Supporting Files.
      await helper.navigateToNewDocument();
      await page.waitForTimeout(600);

      const nameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
      await nameInput.fill(docName);
      await nativeSelectByLabel(page, 'Category').selectOption({ label: 'Technical / Process' });
      await page.waitForTimeout(300);
      await nativeSelectByLabel(page, 'Document Type').selectOption({ index: 1 });
      await page.waitForTimeout(300);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'General' });
      await page.waitForTimeout(300);
      await nativeSelectByLabel(page, 'Provided By').selectOption({ label: 'TPS' });
      await page.waitForTimeout(300);
      const remarks = page.locator('textarea[placeholder="ENTER REMARKS / SUMMARY..."]').first();
      if ((await remarks.count()) > 0) await remarks.fill('BUG-18 regression coverage.');

      await page.locator('text=/^no main document$/i').first().click();
      await page.waitForTimeout(300);

      const suppInput = page.locator('input[type="file"]').last();
      await suppInput.setInputFiles([FIXTURE_PDF_1, FIXTURE_PDF_2]);
      await page.waitForTimeout(600);

      await page.locator('button:has-text("Save Document")').first().click();
      await page.waitForTimeout(1000);
      const continueBtn = page.locator('button:has-text("Continue")').first();
      if ((await continueBtn.count()) > 0 && (await continueBtn.isVisible().catch(() => false))) {
        await continueBtn.click();
        await page.waitForTimeout(1000);
      }
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Initial create with 2 Supporting Files (no main doc) should succeed').toBeVisible({ timeout: 15000 });

      // Step 2: reopen for edit.
      await openDocumentByExactName(page, helper, docName);

      const categorySelect = nativeSelectByLabel(page, 'Category');
      await expect
        .poll(() => categorySelect.inputValue(), { timeout: 15000, intervals: [500, 500, 1000, 1000, 2000, 3000] })
        .toBe('Technical / Process');

      // Step 3: delete exactly ONE of the two Supporting Files.
      const deleteButtons = page.locator('li button[title="Delete"]');
      const fileCountBefore = await deleteButtons.count();
      expect(fileCountBefore, 'Expected exactly 2 Supporting Files listed on the reopened record').toBe(2);
      await deleteButtons.first().click();
      await page.waitForTimeout(500);

      // Step 4: save.
      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Save after dropping to 1 Supporting File should succeed').toBeVisible({ timeout: 15000 });

      // Step 5: reopen again and verify promotion actually happened.
      await openDocumentByExactName(page, helper, docName);

      const noMainDocCheckbox = page.locator('text=/^no main document$/i').locator('xpath=preceding-sibling::input[@type="checkbox"]').first();
      await expect(
        noMainDocCheckbox,
        '"No main document" should be unchecked after the remaining single file is promoted to Main Document (BUG-18)',
      ).not.toBeChecked({ timeout: 5000 });

      const revisionHistoryTab = page.locator('button:has-text("Revision History")').first();
      await revisionHistoryTab.click();
      await page.waitForTimeout(600);

      await expect(
        page.locator('text=/rev0/i').first(),
        'Revision History should show a Rev0 entry for the promoted file, not the no-main-document empty state (BUG-18)',
      ).toBeVisible({ timeout: 5000 });
    } finally {
      // Cleanup — only ever targets the document this test created.
      await helper.deleteDocumentByName(docName);
    }
  });
});
