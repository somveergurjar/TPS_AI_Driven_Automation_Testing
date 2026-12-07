// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-45e, TC-DMU-N17)
// seed: tests/document_module/setup.ts
//
// Covers the rule: when "No main document" is checked (confirmed live label —
// see 2026 screenshot walkthrough) and exactly ONE file is uploaded under
// Supporting Files (no Main Document), that file is promoted to Main Document
// (TC-DMU-45b) — and Remarks/Summary becomes mandatory for that save, regardless
// of Document Type.
//
// NOTE: BUG-11 ("Supporting document marked as Main Document doesn't work")
// was closed as NOT a bug (2026-07-30, screenshot-confirmed) — clicking Save
// with exactly one Supporting File correctly shows a confirmation modal
// ("Only One File Added — This file will be saved as your Main Document, not
// a Supporting File. Continue?"); clicking Continue completes the save
// normally. The original report never clicked Continue. These tests handle
// that modal explicitly via clickSaveAndConfirmSingleFilePromotion() below.

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, TestDataGenerator } from './setup';

const PROMO_SELECTORS = {
  // Confirmed live label: "No main document" (checkbox sits above Main Document section)
  noMainDocumentCheckbox: 'text=/^no main document$/i',
  // Confirmed live layout: Main Document section (with "Upload File", ONE FILE
  // REQUIRED) renders first, Supporting Files section ("Upload Files", optional)
  // renders second — so the 2nd file input on the page is Supporting Files'.
  fileInputs: 'input[type="file"]',
  saveButton: 'button:has-text("Save Document")',
  remarksInput: 'textarea[placeholder*="REMARKS" i], textarea[placeholder*="SUMMARY" i], textarea',
  remarksError: 'text=/remarks.*required|summary.*required/i',
  confirmSingleFileContinueButton: 'button:has-text("Continue")',
};

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

// Category/Document Type/Provided By are plain native <select> elements
// (confirmed live via direct DOM inspection) — located by field label since
// Document Type's placeholder option text changes once Category is chosen.
function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function fillDocumentNameCategoryType(page: import('@playwright/test').Page, docName: string) {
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
}

async function checkNoMainDocumentAndUploadOneSupportingFile(page: import('@playwright/test').Page) {
  const checkbox = page.locator(PROMO_SELECTORS.noMainDocumentCheckbox).first();
  await expect(checkbox, 'Could not find "No main document" checkbox').toBeVisible({ timeout: 5000 });
  await checkbox.click();
  await page.waitForTimeout(300);

  // Confirmed live layout: Main Document renders first, Supporting Files second —
  // take the last file input when both are present, otherwise the only one shown
  // (checking "No main document" may hide/remove the Main Document upload control).
  const fileInputs = page.locator(PROMO_SELECTORS.fileInputs);
  const inputCount = await fileInputs.count();
  const supportingInput = inputCount > 1 ? fileInputs.last() : fileInputs.first();
  await supportingInput.setInputFiles(FIXTURE_PDF);
  await page.waitForTimeout(400);
}

// Clicks Save and, if the "Only One File Added ... Continue?" confirmation
// modal appears (it does whenever exactly one Supporting File is staged with
// no Main Document), accepts it so the save flow actually proceeds.
async function clickSaveAndConfirmSingleFilePromotion(page: import('@playwright/test').Page) {
  await page.locator(PROMO_SELECTORS.saveButton).first().click();
  await page.waitForTimeout(600);
  const continueBtn = page.locator(PROMO_SELECTORS.confirmSingleFileContinueButton).first();
  if ((await continueBtn.count()) > 0 && (await continueBtn.isVisible().catch(() => false))) {
    await continueBtn.click();
    await page.waitForTimeout(600);
  }
}

test.describe('Document Module - Updation: Single-File Promotion Requires Remarks', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-N17
  test('TC-DMU-N17 – Save is blocked when a promoted single file has blank Remarks/Summary', async ({ page }) => {
    // Save is expected to stay blocked (Remarks required), so no real record
    // should ever persist here — but generate + clean up defensively anyway
    // in case the blocking validation itself is broken on a future build.
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillDocumentNameCategoryType(page, docName);
      await checkNoMainDocumentAndUploadOneSupportingFile(page);

      const remarksInput = page.locator(PROMO_SELECTORS.remarksInput).first();
      if ((await remarksInput.count()) > 0) {
        await remarksInput.fill('');
      }

      await clickSaveAndConfirmSingleFilePromotion(page);

      await expect(
        page.locator(PROMO_SELECTORS.remarksError).first(),
        'Remarks/Summary should show a required-field validation message when a single Supporting File is promoted to Main Document',
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-45e
  test('TC-DMU-45e – Save succeeds once Remarks/Summary is filled for a promoted single file', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillDocumentNameCategoryType(page, docName);
      await checkNoMainDocumentAndUploadOneSupportingFile(page);

      const remarksInput = page.locator(PROMO_SELECTORS.remarksInput).first();
      await expect(remarksInput, 'Remarks/Summary field not found').toBeVisible({ timeout: 5000 });
      await remarksInput.fill('Automated regression coverage for single-file promotion.');

      await clickSaveAndConfirmSingleFilePromotion(page);
      await expect(
        page.locator('text=/successfully/i').first(),
        'Save should succeed once Remarks/Summary is filled for the promoted single file',
      ).toBeVisible({ timeout: 15000 });
    } finally {
      // Cleanup — only ever targets the document this test created.
      await helper.deleteDocumentByName(docName);
    }
  });
});
