// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-01a)
// seed: tests/document_module/setup.ts
//
// Covers: after a document is created and saved with a Main Document file,
// the Revision History tab shows a "Create New Revision" button and a table
// row with Revision (Rev0 + LATEST badge), File Name, Uploaded By, Uploaded
// On, and a working download Action — confirmed live via screenshot.

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator , uniqueFixtureCopy, setFileAndAwaitDuplicateCheck } from './setup';

const RH_SELECTORS = {
  mainDocumentFileInput: 'input[type="file"]',
  saveButton: 'button:has-text("Save Document")',
  revisionHistoryTab: 'button:has-text("Revision History")',
  createNewRevisionButton: 'button:has-text("Create New Revision")',
  revisionTableRows: 'table tbody tr',
  latestBadge: 'text=/^latest$/i',
};

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

// Category/Document Type/Provided By are plain native <select> elements
// (confirmed live via direct DOM inspection) — located by field label.
function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function createDocumentWithMainFile(page: import('@playwright/test').Page, docName: string) {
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

  // Main Document renders before Supporting Files — its file input is the first on the page.
  const mainDocInput = page.locator(RH_SELECTORS.mainDocumentFileInput).first();
  await setFileAndAwaitDuplicateCheck(page, mainDocInput, uniqueFixtureCopy(FIXTURE_PDF));
  await page.waitForTimeout(400);

  await page.locator(RH_SELECTORS.saveButton).first().click();
  await expect(page.locator(SELECTORS.toastSuccess).first(), 'Document save should succeed').toBeVisible({ timeout: 15000 });
}

test.describe('Document Module - Updation: Revision History After Creation', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-01a
  test('TC-DMU-01a – Revision History shows Rev0/LATEST with file name, uploader, date and a download action', { tag: '@smoke' }, async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await createDocumentWithMainFile(page, docName);

      const revisionHistoryTab = page.locator(RH_SELECTORS.revisionHistoryTab).first();
      await expect(revisionHistoryTab, 'Revision History tab not found after save').toBeVisible({ timeout: 10000 });
      await revisionHistoryTab.click();
      await page.waitForTimeout(600);

      await expect(
        page.locator(RH_SELECTORS.createNewRevisionButton).first(),
        '"Create New Revision" button should be visible on Revision History tab',
      ).toBeVisible();

      const row = page.locator(RH_SELECTORS.revisionTableRows).first();
      await expect(row, 'Revision History table should have at least one row').toBeVisible({ timeout: 5000 });

      await expect(row.locator('text=/rev0/i').first(), 'Row should show "Rev0"').toBeVisible();
      await expect(row.locator(RH_SELECTORS.latestBadge).first(), 'Row should show a "LATEST" badge').toBeVisible();

      const cells = row.locator('td');
      const cellCount = await cells.count();
      expect(cellCount, 'Revision row should have Revision/File Name/Uploaded By/Uploaded On/Action columns').toBeGreaterThanOrEqual(5);

      const fileNameText = (await cells.nth(1).textContent())?.trim() ?? '';
      expect(fileNameText, 'File Name cell should not be blank').not.toBe('');

      const uploadedByText = (await cells.nth(2).textContent())?.trim() ?? '';
      expect(uploadedByText, 'Uploaded By cell should not be blank').not.toBe('');

      const uploadedOnText = (await cells.nth(3).textContent())?.trim() ?? '';
      expect(uploadedOnText, 'Uploaded On cell should not be blank').not.toBe('');

      const downloadAction = row.locator(SELECTORS.downloadActionIcon).first();
      await expect(downloadAction, 'Action column should have a download control').toBeVisible();
    } finally {
      // Cleanup — only ever targets the document this test created.
      await helper.deleteDocumentByName(docName);
    }
  });
});
