// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-EDIT-001)
// seed: tests/document_module/setup.ts
//
// Covers: opening a self-created document from the list (clicking the row
// opens the same Overview form pre-filled, in edit mode — confirmed live,
// no separate "Edit" button), changing fields, saving, and verifying the
// change is reflected in the listing. Only ever touches the document this
// test creates itself — never a pre-existing/production record.

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator, exactCellLocator } from './setup';

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

test.describe('Document Module - Updation: Edit Self-Created Document', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
  });

  // TC-DMU-EDIT-001
  test('TC-DMU-EDIT-001 – Edit a self-created document and verify the change in the listing', { tag: '@smoke' }, async ({ page }) => {
    const originalName = TestDataGenerator.generateRandomDocumentName();
    // Not a second generateRandomDocumentName() call — that generator is
    // Date.now()-only with no extra randomness, so two calls in immediate
    // succession can land in the same millisecond and produce an identical
    // string, silently turning the "rename" step into a no-op. Also must NOT
    // be a substring/superstring of originalName, since the listing filter
    // does substring matching (a "-UPDATED" suffix would still match the
    // original filter query).
    const updatedName = `EDITED-DOC-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // Step 1: create the document
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);

    const nameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
    await nameInput.fill(originalName);
    await nativeSelectByLabel(page, 'Category').selectOption({ label: 'Technical / Process' });
    await page.waitForTimeout(300);
    await nativeSelectByLabel(page, 'Document Type').selectOption({ label: 'Datasheet' });
    await page.waitForTimeout(300);
    await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'General' });
    await page.waitForTimeout(300);
    await nativeSelectByLabel(page, 'Provided By').selectOption({ label: 'TPS' });
    await page.waitForTimeout(300);

    await page.locator('input[type="file"]').first().setInputFiles(FIXTURE_PDF);
    await page.waitForTimeout(400);

    await page.locator('button:has-text("Save Document")').first().click();
    await expect(page.locator(SELECTORS.toastSuccess).first(), 'Initial create should succeed').toBeVisible({ timeout: 15000 });

    try {
      // Step 2: reopen it from the listing
      // Document Name is displayed UPPERCASED by the app (confirmed live) — the
      // row must be found by exact match on that uppercased text, not just
      // "the first row after applying a filter". A bare `.first()` here is
      // unsafe: if the filter hasn't visually taken effect yet, `.first()`
      // still resolves to *some* row from the previous/unfiltered list — which
      // can be a real pre-existing document, not the one this test created.
      await helper.navigateToDocumentModule();
      await helper.waitForDocumentGrid();
      await helper.applyFilter(SELECTORS.documentNameFilter, originalName);

      const row = page.locator('table tbody tr').filter({
        has: exactCellLocator(page, originalName.toUpperCase()),
      }).first();
      await expect
        .poll(() => row.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
        .toBeGreaterThanOrEqual(1);
      await row.click();
      await page.waitForTimeout(1200);

      const saveBtn = page.locator('button:has-text("Save Document")').first();
      await expect(saveBtn, 'Reopened document should show Save Document — confirms edit mode, not a read-only view').toBeVisible({ timeout: 10000 });

      // Step 3: Category / Document Type should reflect what was set at creation.
      // Confirmed live: these fields populate asynchronously after the form opens
      // for edit — sometimes visible within ~1s, sometimes still blank after 1.5s.
      // Poll with a generous timeout rather than a fixed wait, so this test tells
      // apart "just slow to load" from "genuinely never populates" (the latter
      // would be a real bug worth reporting; intermittent-but-eventual is not).
      const categorySelect = nativeSelectByLabel(page, 'Category');
      await expect
        .poll(() => categorySelect.inputValue(), { timeout: 15000, intervals: [500, 500, 1000, 1000, 2000, 3000] })
        .toBe('Technical / Process');

      const docTypeSelect = nativeSelectByLabel(page, 'Document Type');
      await expect
        .poll(() => docTypeSelect.inputValue(), { timeout: 15000, intervals: [500, 500, 1000, 1000, 2000, 3000] })
        .toBe('Datasheet');

      // Step 4: change Document Name and Remarks
      const reopenedNameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
      await reopenedNameInput.fill(updatedName);
      const remarksInput = page.locator('textarea[placeholder="ENTER REMARKS / SUMMARY..."]').first();
      await remarksInput.fill('Edited by TC-DMU-EDIT-001 automated test.');

      // Step 5: save
      await saveBtn.click();
      await expect(page.locator(SELECTORS.toastSuccess).first(), 'Edit save should succeed').toBeVisible({ timeout: 15000 });

      // Step 6: verify the listing reflects the new name, and the old name is gone
      await helper.navigateToDocumentModule();
      await helper.waitForDocumentGrid();
      await helper.applyFilter(SELECTORS.documentNameFilter, updatedName);

      const updatedRow = page.locator('table tbody tr').filter({
        has: exactCellLocator(page, updatedName.toUpperCase()),
      }).first();
      await expect
        .poll(() => updatedRow.count(), { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
        .toBeGreaterThanOrEqual(1);
      await expect(updatedRow, 'Listing should show the updated Document Name').toBeVisible();

      await helper.applyFilter(SELECTORS.documentNameFilter, originalName);
      const oldNameRow = page.locator('table tbody tr').filter({
        has: exactCellLocator(page, originalName.toUpperCase()),
      });
      await expect(oldNameRow, 'Old Document Name should no longer match any row after the rename').toHaveCount(0);
    } finally {
      // Cleanup — only ever targets the document this test created (by its final name).
      await helper.deleteDocumentByName(updatedName);
      await helper.deleteDocumentByName(originalName);
    }
  });
});
