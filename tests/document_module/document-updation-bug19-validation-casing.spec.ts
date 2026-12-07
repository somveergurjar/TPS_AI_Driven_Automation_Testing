// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md (TC-DMU-BUG19)
// seed: tests/document_module/setup.ts
//
// Regression case for BUG-19 (confirmed live, minor): checking "No main
// document" (capital N) and clicking Save with zero Supporting Files shows
// the inline validation message with a lowercase "no main document" inside
// quotes, not matching the checkbox's own capitalization.
//
// This test is EXPECTED TO FAIL until BUG-19 is fixed — it asserts the exact,
// correctly-capitalized message text so the suite flips green automatically
// once fixed, same pattern as BUG-11/17/18. Does not create/save any
// document — only checks a checkbox and reads a validation message on the
// still-unsaved New Document form, so there is nothing to clean up.

import { test, expect } from '@playwright/test';
import { DocumentModuleHelpers } from './setup';

test.describe('Document Module - Updation: BUG-19 Regression (Validation Message Casing)', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-BUG19
  test('TC-DMU-BUG19 – "No main document" validation message must match the checkbox\'s capitalization', async ({ page }) => {
    const checkbox = page.locator('text=/^no main document$/i').first();
    await expect(checkbox, 'Could not find "No main document" checkbox').toBeVisible({ timeout: 5000 });
    await checkbox.click();
    await page.waitForTimeout(300);

    await page.locator('button:has-text("Save Document")').first().click();
    await page.waitForTimeout(800);

    // Confirmed live: the checkbox label itself is exactly "No main document"
    // (capital N) — the validation message should reference the field the
    // same way, not with a lowercase "n".
    await expect(
      page.locator('text=/^A "No main document" record must include at least one Supporting File\\.$/').first(),
      'Validation message should capitalize "No main document" to match the checkbox label — currently shows a lowercase "n" (BUG-19)',
    ).toBeVisible({ timeout: 5000 });
  });
});
