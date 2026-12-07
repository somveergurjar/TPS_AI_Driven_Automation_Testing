// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md
//   (TC-DMU-14, TC-DMU-22, TC-DMU-35)
// seed: tests/document_module/setup.ts
//
// Covers the exact option sets for three Master Upload fields: Scope,
// Provided By, Visibility. Selectors confirmed live via direct DOM inspection:
// all three are plain native <select> elements (Scope/Provided By have a
// "SELECT SCOPE..."/"SELECT SOURCE..." placeholder <option>; Visibility has
// no placeholder and always shows a real selected value).

import { test, expect } from '@playwright/test';
import { DocumentModuleHelpers } from './setup';

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function readSelectOptionTexts(page: import('@playwright/test').Page, labelText: string): Promise<string[]> {
  const select = nativeSelectByLabel(page, labelText);
  const allTexts = await select.locator('option').allTextContents();
  return allTexts.map(t => t.trim()).filter(t => t && !/^select /i.test(t));
}

const EXPECTED_SCOPE_OPTIONS = ['Equipment', 'Spare Part', 'General'];
const EXPECTED_PROVIDED_BY_OPTIONS = ['Customer', 'TPS', 'Supplier', 'Consultant', 'Contractor', 'Fabricator', 'Other'];
const EXPECTED_VISIBILITY_OPTIONS = ['Internal Only', 'Client Access', 'Public'];

test.describe('Document Module - Updation: Scope / Provided By / Visibility Options', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-14
  test('TC-DMU-14 – Scope offers exactly Equipment, Spare Part, General on Master Upload', async ({ page }) => {
    const actual = await readSelectOptionTexts(page, 'Scope');
    expect(
      [...actual].sort(),
      'Scope options did not match the expected Master-Upload set exactly',
    ).toEqual([...EXPECTED_SCOPE_OPTIONS].sort());
  });

  // TC-DMU-22
  test('TC-DMU-22 – Provided By is required and offers exactly the 7 documented sources', async ({ page }) => {
    const providedBySelect = nativeSelectByLabel(page, 'Provided By');
    await expect(providedBySelect, 'Provided By select not found').toBeVisible();

    const actual = await readSelectOptionTexts(page, 'Provided By');
    expect(
      [...actual].sort(),
      'Provided By options did not match the expected 7-value set exactly',
    ).toEqual([...EXPECTED_PROVIDED_BY_OPTIONS].sort());

    // Required: attempting to save with Provided By blank should surface a validation error.
    const saveBtn = page.locator('button:has-text("Save Document")').first();
    await saveBtn.click();
    await page.waitForTimeout(500);
    const requiredError = page.locator('text=/provided by.*required/i').first();
    await expect(requiredError, 'Provided By should show a required-field validation message when blank').toBeVisible({ timeout: 5000 });
  });

  // TC-DMU-35
  test('TC-DMU-35 – Visibility offers exactly Internal Only, Client Access, Public on Master Upload', async ({ page }) => {
    const actual = await readSelectOptionTexts(page, 'Visibility');
    expect(
      [...actual].sort(),
      'Visibility options did not match the expected Master-Upload set exactly',
    ).toEqual([...EXPECTED_VISIBILITY_OPTIONS].sort());
  });
});
