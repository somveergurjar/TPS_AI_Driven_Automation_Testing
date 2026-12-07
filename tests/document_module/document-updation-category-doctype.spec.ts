// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md
//   (TC-DMU-20, TC-DMU-21, TC-DMU-21a through TC-DMU-21h)
// seed: tests/document_module/setup.ts
//
// Covers the Category -> Document Type cascading dropdown: Document Type stays
// disabled until a Category is picked, and each Category unlocks an exact,
// fixed set of Document Type options (per the reference Excel mapping).
//
// Selectors below are confirmed live via direct DOM inspection (Playwright
// evaluate() dump of the New Document form): Category and Document Type are
// plain native <select> elements with a "SELECT CATEGORY..." / "SELECT
// DOCUMENT TYPE..." placeholder <option value="">, not custom comboboxes.

import { test, expect } from '@playwright/test';
import { DocumentModuleHelpers, TestDataGenerator } from './setup';


// Category -> exact expected Document Type set (order does not matter — content does,
// per the test plan's own note on TC-DMU-21a-21h).
const CATEGORY_DOCTYPE_MAP: Record<string, string[]> = {
  'Commercial / Shipping': ['Packing List', 'Commercial Invoice', 'Certificate of Origin'],
  'Compliance & Certificates': [
    'EU Declaration of Conformity',
    'Manufacturer Declaration of Conformity',
    'Food Contact Compliance',
    'Hygiene Certificate',
    'Material Certificate',
    'Calibration Certificate',
    'Pressure / Leak Test Certificate',
    'ATEX / IECEx Certificate',
    'PED Documentation',
    'RoHS / REACH Declaration',
    'Shelf Life Certificate',
    'Batch / Lot Certificate',
  ],
  'Knowledge / Training': ['SOP / Work Instruction', 'Training Material', 'Troubleshooting Guide', 'Best Practice / Lessons Learned'],
  'Other': ['Review Required'],
  'Photo / Video': ['Photo / Video'],
  'Quality / Inspection': [
    'Inspection Report',
    'FAT Protocol',
    'FAT Report',
    'SAT Report',
    'Commissioning Report',
    'Punch List',
    'NCR / Deviation Report',
    'Welding Documentation',
    'Surface Finish Report',
    'As-Built Fabrication Dossier',
  ],
  'Reference Drawings': [
    'P&ID / Process',
    'Flowsheet',
    'Utility / CIP / Pneumatic',
    'Layout / GA',
    'Piping / Isometric',
    'Equipment / Component',
    'Electrical',
    'Civil / Foundation / Openings',
    '3D Model',
    'Markup / As-Built',
  ],
  'Technical / Process': [
    'IOM Manual',
    'Process Data',
    'Datasheet',
    'Design Basis',
    'Technical Specification',
    'Functional Description',
    'Service Report',
  ],
};

// TC id per category, matching the existing 21a-21h numbering in the test plan.
const TC_ID_BY_CATEGORY: Record<string, string> = {
  'Commercial / Shipping': 'TC-DMU-21a',
  'Compliance & Certificates': 'TC-DMU-21b',
  'Knowledge / Training': 'TC-DMU-21c',
  'Other': 'TC-DMU-21d',
  'Photo / Video': 'TC-DMU-21e',
  'Quality / Inspection': 'TC-DMU-21f',
  'Reference Drawings': 'TC-DMU-21g',
  'Technical / Process': 'TC-DMU-21h',
};

// Finds a native <select> by its field label rather than by placeholder option
// text, since Document Type's placeholder option text itself changes ("SELECT
// A CATEGORY FIRST" -> "SELECT DOCUMENT TYPE...") once Category is chosen —
// the label stays constant regardless of that state.
function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function selectNativeOption(page: import('@playwright/test').Page, labelText: string, optionLabel: string) {
  const select = nativeSelectByLabel(page, labelText);
  await select.selectOption({ label: optionLabel });
  await page.waitForTimeout(300);
}

async function readSelectOptionTexts(page: import('@playwright/test').Page, labelText: string): Promise<string[]> {
  const select = nativeSelectByLabel(page, labelText);
  const allTexts = await select.locator('option').allTextContents();
  // Exclude the placeholder option itself (e.g. "SELECT DOCUMENT TYPE...") and
  // the disabled "SELECT A CATEGORY FIRST" placeholder shown before Category is chosen.
  return allTexts.map(t => t.trim()).filter(t => t && !/^select /i.test(t));
}

test.describe('Document Module - Updation: Category to Document Type Cascade', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-20
  test('TC-DMU-20 – Document Type is disabled until a Category is selected', async ({ page }) => {
    const documentTypeSelect = nativeSelectByLabel(page, 'Document Type');
    await expect(documentTypeSelect, 'Document Type select not found').toBeVisible();
    await expect(documentTypeSelect, 'Document Type should be disabled before a Category is chosen').toBeDisabled();

    const categorySelect = nativeSelectByLabel(page, 'Category');
    await expect(categorySelect, 'Category select should not itself be disabled').toBeEnabled();
  });

  // TC-DMU-21
  test('TC-DMU-21 – Selecting a Category unlocks a non-empty Document Type list that changes per Category', async ({ page }) => {
    await selectNativeOption(page, 'Category', 'Commercial / Shipping');
    const typesForShipping = await readSelectOptionTexts(page, 'Document Type');
    expect(typesForShipping.length, 'Document Type list should be non-empty after selecting a Category').toBeGreaterThan(0);

    // Re-selecting a different Category on the same open form re-triggers the
    // cascade — avoids navigating away from an unsaved form (which can trigger
    // a "discard changes?" prompt) just to prove the option set changes.
    await selectNativeOption(page, 'Category', 'Technical / Process');
    const typesForTechnical = await readSelectOptionTexts(page, 'Document Type');

    expect(
      [...typesForShipping].sort().join('|') !== [...typesForTechnical].sort().join('|'),
      'Document Type option set should differ between two different Categories',
    ).toBe(true);
  });

  for (const [category, expectedTypes] of Object.entries(CATEGORY_DOCTYPE_MAP)) {
    const tcId = TC_ID_BY_CATEGORY[category];

    test(`${tcId} – Category "${category}" shows the exact expected Document Type list`, async ({ page }) => {
      await selectNativeOption(page, 'Category', category);
      const actualTypes = await readSelectOptionTexts(page, 'Document Type');

      // Content must match exactly (extra/missing/misspelled options are a defect
      // per the test plan's own note); option order is not asserted, matching the
      // plan's explicit "order does not matter" guidance.
      expect(
        [...actualTypes].sort(),
        `${tcId}: Document Type options for "${category}" did not match the expected set exactly`,
      ).toEqual([...expectedTypes].sort());
    });
  }
});
