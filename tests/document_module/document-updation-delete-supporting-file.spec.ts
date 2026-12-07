// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-EDIT-002)
// seed: tests/document_module/setup.ts
//
// Covers: deleting an existing Supporting File while editing a self-created
// document, and verifying the deletion actually persisted server-side (by
// reopening the document again), not just removed from local unsaved state.
// Confirmed live via direct DOM inspection: in edit mode, each existing
// Supporting File renders as an <li> with a title="Delete" trash-icon button.
// Clicking it does NOT remove the row immediately — it's a soft-delete: the
// <li> gets red/line-through styling and the button becomes "Undo remove".
// The file is only actually removed once Save Document is clicked. Only ever
// touches the document this test creates itself — never a pre-existing/
// production record (exact-match row targeting throughout).

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator, exactCellLocator , uniqueFixtureCopy, setFileAndAwaitDuplicateCheck } from './setup';

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

// The Supporting Files list item for a given file name, and its Delete button.
function supportingFileListItem(page: import('@playwright/test').Page, fileName: string) {
  return page.locator('li').filter({ hasText: fileName });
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

test.describe('Document Module - Updation: Delete Supporting File in Edit Mode', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
  });

  // TC-DMU-EDIT-002
  test('TC-DMU-EDIT-002 – Deleting a Supporting File in edit mode persists after reopening', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    const supportingFileName = 'calibration-certificate-rev1.pdf';

    try {
      // Step 1: create a document with Main Document + one Supporting File.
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

      const fileInputs = page.locator('input[type="file"]');
      await setFileAndAwaitDuplicateCheck(page, fileInputs.first(), uniqueFixtureCopy(FIXTURE_PDF)); // Main Document
      await page.waitForTimeout(400);
      await setFileAndAwaitDuplicateCheck(page, fileInputs.last(), uniqueFixtureCopy(FIXTURE_PDF)); // Supporting Files
      await page.waitForTimeout(600);

      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Initial create should succeed').toBeVisible({ timeout: 15000 });

      // Step 2: reopen it from the listing.
      await openDocumentByExactName(page, helper, docName);

      // Category/Document Type populate asynchronously after the form opens
      // for edit — confirmed intermittent elsewhere in this suite (sometimes
      // ~1s, sometimes still blank after 1.5s). Poll rather than a fixed wait,
      // so Save isn't clicked before the form has finished hydrating.
      const categorySelect = nativeSelectByLabel(page, 'Category');
      await expect
        .poll(() => categorySelect.inputValue(), { timeout: 15000, intervals: [500, 500, 1000, 1000, 2000, 3000] })
        .toBe('Technical / Process');

      const listItem = supportingFileListItem(page, supportingFileName);
      await expect(listItem, 'Supporting File should be listed after reopening for edit').toBeVisible({ timeout: 10000 });

      // Step 3: delete the Supporting File. This is a soft-delete — the row
      // stays visible but flips to a red/line-through "pending removal" state
      // with an "Undo remove" button, rather than disappearing immediately.
      const deleteBtn = listItem.locator('button[title="Delete"]').first();
      await expect(deleteBtn, 'Delete button not found on Supporting File row').toBeVisible();
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await expect(
        listItem.locator('span.line-through'),
        'Supporting File row should show line-through/pending-removal styling after clicking Delete',
      ).toBeVisible({ timeout: 5000 });
      await expect(
        listItem.locator('button[title="Undo remove"]'),
        'Delete button should flip to "Undo remove" after clicking Delete',
      ).toBeVisible();

      // Step 4: save.
      await page.locator('button:has-text("Save Document")').first().click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Save after deleting the Supporting File should succeed').toBeVisible({ timeout: 15000 });

      // Step 5: reopen again and confirm the deletion actually persisted.
      await openDocumentByExactName(page, helper, docName);
      const listItemAfterReopen = supportingFileListItem(page, supportingFileName);
      await expect(
        listItemAfterReopen,
        'Supporting File should still be gone after reopening — proves the delete persisted server-side, not just local unsaved state',
      ).toHaveCount(0);
    } finally {
      // Cleanup — only ever targets the document this test created.
      await helper.deleteDocumentByName(docName);
    }
  });
});
