// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-BUG17)
// seed: tests/document_module/setup.ts
//
// Regression case for BUG-17 (confirmed live, critical): creating a "no main
// document" record with exactly 2 Supporting Files correctly saves (no
// promotion, per TC-DMU-45d). But reopening that record for edit, deleting
// BOTH Supporting Files (soft-delete/pending state), and clicking Save
// currently succeeds with ZERO validation errors — persisting a document
// with no Main Document and no Supporting Files at all. The same "at least
// one file required" rule that correctly blocks this at creation time
// (TC-DMU-N16) is not re-enforced when editing an existing record down to
// zero files.
//
// This test is EXPECTED TO FAIL until BUG-17 is fixed — it documents the
// intended behavior (Save should be blocked) so the suite flips green
// automatically once the bug is resolved, same pattern as BUG-11/BUG-02-16.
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

test.describe('Document Module - Updation: BUG-17 Regression (Edit Down To Zero Files)', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
  });

  // TC-DMU-BUG17
  test('TC-DMU-BUG17 – Deleting all Supporting Files from a no-main-document record must still block Save', async ({ page }) => {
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
      if ((await remarks.count()) > 0) await remarks.fill('BUG-17 regression coverage.');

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

      // Category populates asynchronously after opening for edit — confirmed
      // intermittent elsewhere in this suite. Poll rather than a fixed wait.
      const categorySelect = nativeSelectByLabel(page, 'Category');
      await expect
        .poll(() => categorySelect.inputValue(), { timeout: 15000, intervals: [500, 500, 1000, 1000, 2000, 3000] })
        .toBe('Technical / Process');

      // Step 3: delete both Supporting Files (soft-delete/pending state).
      const deleteButtons = page.locator('li button[title="Delete"]');
      const fileCount = await deleteButtons.count();
      expect(fileCount, 'Expected exactly 2 Supporting Files listed on the reopened record').toBe(2);
      for (let i = 0; i < fileCount; i++) {
        await page.locator('li button[title="Delete"]').first().click();
        await page.waitForTimeout(300);
      }

      // Step 4: attempt to save.
      await page.locator('button:has-text("Save Document")').first().click();
      await page.waitForTimeout(1000);

      // Expected (once BUG-17 is fixed): Save is blocked with a required-file
      // validation message, same as TC-DMU-N16 at creation time.
      const requiredFileError = page.locator('text=/at least one file|main document.*required|please choose/i').first();
      await expect(
        requiredFileError,
        'Save should be blocked with a required-file validation message when editing a "no main document" record down to zero files (BUG-17)',
      ).toBeVisible({ timeout: 5000 });
    } finally {
      // Cleanup — only ever targets the document this test created.
      await helper.deleteDocumentByName(docName);
    }
  });
});
