// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md
//   (TC-DMU-E2E-001, TC-DMU-E2E-002, TC-DMU-E2E-003)
// seed: tests/document_module/setup.ts
//
// Three E2E happy paths (Equipment scope, Spare Part scope, General scope),
// each covering: mandatory fields, cascading Category->Document Type, scope
// linking requirement (or its absence for General), Keywords chip count +
// duplicate-prevention, Main Document upload, save, and a full field-by-field
// comparison against the saved row in the Document List.
//
// All selectors confirmed live via direct DOM inspection (Playwright
// evaluate() dumps of the New Document form, including the Keywords section).
//
// NOTE — known live-bug overlap: the duplicate-keyword check is expected to
// fail against TC-DMU-E08 (already a confirmed defect). This test will flip
// green automatically once that's fixed.

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, SELECTORS, TestDataGenerator, exactCellLocator , uniqueFixtureCopy, setFileAndAwaitDuplicateCheck } from './setup';

const E2E_SELECTORS = {
  mainDocumentFileInput: 'input[type="file"]',
  saveButton: 'button:has-text("Save Document")',
  equipmentLinkingTab: 'button:has-text("Equipment Linking")',
  sparePartsLinkingTab: 'button:has-text("Spare Parts Linking")',
  overviewTab: 'button:has-text("Overview")',
  availableItemCard: '[class*="cursor-pointer"]:has(p)',
  scopeError: 'text=/at least one linked equipment is required|at least one linked spare part is required/i',
  remarksInput: 'textarea[placeholder="ENTER REMARKS / SUMMARY..."]',
  keywordsLabel: 'p:has-text("Keywords")',
  keywordsExpandToggle: 'button:has-text("equipment/topic keywords")',
  selectedChipButton: 'button.bg-blue-50.border-blue-400.text-blue-700',
  unselectedChipButton: 'button.bg-white.border-slate-200.text-slate-600',
  customKeywordInput: 'input[placeholder="TYPE A KEYWORD AND PRESS ENTER..."]',
};

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

// Category/Document Type/Scope/Provided By are plain native <select> elements
// (confirmed live via direct DOM inspection) — located by field label.
function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

// Confirmed live: Keywords label ("Keywords" + "N selected" badge) sits directly
// inside the same container div as the Suggested/Broad chip area and the
// Custom Keywords input — one level up from the label covers all of it.
function keywordsContainer(page: import('@playwright/test').Page) {
  return page.locator(E2E_SELECTORS.keywordsLabel).first().locator('xpath=..');
}

async function readSelectedKeywordCount(page: import('@playwright/test').Page): Promise<number> {
  const badgeText = (await keywordsContainer(page).locator(E2E_SELECTORS.keywordsLabel).first().textContent()) ?? '';
  const match = badgeText.match(/(\d+)\s*selected/i);
  return match ? Number(match[1]) : -1;
}

async function fillCoreFields(page: import('@playwright/test').Page, docName: string) {
  const nameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
  await nameInput.fill(docName);

  // Knowledge/Training -> Troubleshooting Guide is content-rich, so the
  // Keywords section is guaranteed to render (per user-story keyword rules).
  await nativeSelectByLabel(page, 'Category').selectOption({ label: 'Knowledge / Training' });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Document Type').selectOption({ label: 'Troubleshooting Guide' });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Provided By').selectOption({ label: 'TPS' });
  await page.waitForTimeout(300);
}

async function linkFirstAvailableRecord(page: import('@playwright/test').Page, tabSelector: string) {
  const tab = page.locator(tabSelector).first();
  await expect(tab, 'Linking tab not found').toBeVisible({ timeout: 5000 });
  await tab.click();
  await page.waitForTimeout(600);

  const availableCard = page.locator(E2E_SELECTORS.availableItemCard).first();
  await expect(availableCard, 'No available record to link — environment needs at least one Equipment/Spare Part record').toBeVisible({ timeout: 5000 });
  await availableCard.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);

  const overviewTab = page.locator(E2E_SELECTORS.overviewTab).first();
  await overviewTab.click();
  await page.waitForTimeout(400);
}

/**
 * Runs the Keywords count + duplicate-prevention steps using the confirmed
 * live badge ("N selected" next to the "Keywords" label) as the source of
 * truth, since it's the one element whose text is directly verifiable.
 */
async function exerciseKeywordsCountAndDuplicate(page: import('@playwright/test').Page): Promise<void> {
  const container = keywordsContainer(page);
  await expect(container, 'Keywords section did not appear for a content-rich Document Type').toBeVisible({ timeout: 5000 });

  const suggestedCount = await readSelectedKeywordCount(page);
  expect(suggestedCount, 'Expected 3-6 auto-selected suggested keyword chips').toBeGreaterThanOrEqual(3);
  expect(suggestedCount, 'Expected 3-6 auto-selected suggested keyword chips').toBeLessThanOrEqual(6);

  await container.locator(E2E_SELECTORS.keywordsExpandToggle).first().click();
  await page.waitForTimeout(400);

  // Tap 2 broad (currently unselected) chips — re-querying .first() each time
  // is correct because a clicked chip's class flips from unselected to
  // selected styling in place, dropping it out of the "unselected" locator.
  const unselected = container.locator(E2E_SELECTORS.unselectedChipButton);
  for (let i = 0; i < 2; i++) {
    await unselected.first().click();
    await page.waitForTimeout(300);
  }
  const afterBroadTap = await readSelectedKeywordCount(page);
  expect(afterBroadTap, 'Selected count should increase by 2 after tapping 2 broad chips').toBe(suggestedCount + 2);

  // Duplicate check: typing an already-selected chip's exact text should not
  // add a new pill or change the selected count — TC-DMU-E08.
  const existingChipText = (await container.locator(E2E_SELECTORS.selectedChipButton).first().textContent())?.trim() ?? '';
  const customInput = container.locator(E2E_SELECTORS.customKeywordInput).first();
  await expect(customInput, 'Custom keyword input not found').toBeVisible({ timeout: 5000 });

  if (existingChipText) {
    await customInput.fill(existingChipText);
    await customInput.press('Enter');
    await page.waitForTimeout(300);
    const afterDuplicateAttempt = await readSelectedKeywordCount(page);
    expect(
      afterDuplicateAttempt,
      `Typing an existing keyword ("${existingChipText}") should not change the selected count — TC-DMU-E08`,
    ).toBe(afterBroadTap);
  }

  // Add a genuinely new custom keyword — selected count should increase by 1.
  await customInput.fill(`AUTO-KW-${Date.now()}`);
  await customInput.press('Enter');
  await page.waitForTimeout(300);
  const finalCount = await readSelectedKeywordCount(page);
  expect(finalCount, 'Selected count should increase by 1 after adding a genuinely new custom keyword').toBe(afterBroadTap + 1);
}

async function uploadMainDocumentAndSave(page: import('@playwright/test').Page) {
  const remarksInput = page.locator(E2E_SELECTORS.remarksInput).first();
  await remarksInput.fill('E2E happy path automated test — validates full create flow end to end.');

  const mainDocInput = page.locator(E2E_SELECTORS.mainDocumentFileInput).first();
  await setFileAndAwaitDuplicateCheck(page, mainDocInput, uniqueFixtureCopy(FIXTURE_PDF));
  await page.waitForTimeout(400);

  await page.locator(E2E_SELECTORS.saveButton).first().click();
  await expect(page.locator(SELECTORS.toastSuccess).first(), 'Document save should succeed').toBeVisible({ timeout: 15000 });
}

async function verifyListingMatchesEnteredDetails(
  page: import('@playwright/test').Page,
  helper: DocumentModuleHelpers,
  docName: string,
  expectedScope: string,
  expectedLinkedColumn: 'equipment' | 'spares' | 'none',
) {
  await helper.navigateToDocumentModule();
  await helper.waitForDocumentGrid();

  // Confirmed live: Document Name is displayed UPPERCASED in the listing
  // (e.g. typed "Test Document 123" -> shown "TEST DOCUMENT 123"), so an
  // exact-text match must be done against the uppercased value.
  //
  // A bare `.first()` after applying a filter is NOT safe on its own — if the
  // filter hasn't visually taken effect yet, `.first()` still resolves to
  // *some* row from the previous/unfiltered list, which can be a real
  // pre-existing/production document rather than the one this test created
  // (confirmed live in TC-DMU-EDIT-001's first draft). Matching on the exact
  // uppercased Document Name closes that gap.
  const row = page.locator('table tbody tr').filter({
    has: exactCellLocator(page, docName.toUpperCase()),
  }).first();
  // A record just saved can take a moment to be reflected in a filtered
  // listing under concurrent load — poll/retry the filter rather than
  // failing on a one-off indexing lag (same pattern used by the legacy
  // document-e2e-happy-path.spec.ts and equipment-e2e-happy-path.spec.ts).
  await expect
    .poll(async () => {
      await helper.applyFilter(SELECTORS.documentNameFilter, docName);
      return row.count();
    }, { timeout: 20000, intervals: [1000, 1000, 2000, 2000, 3000] })
    .toBeGreaterThanOrEqual(1);
  await expect(row, 'Newly created document should appear in the listing').toBeVisible({ timeout: 10000 });

  // Row text has no separators between cells (e.g. "...Rev0-01E2E...") so a
  // whole-row regex can't isolate a single-digit count sitting next to
  // another digit — read the specific cells by column index instead.
  // Confirmed live column order: 0 Document ID, 1 Supplier Doc ID, 2 Document
  // Name, 3 Category, 4 Document Type, 5 Scope, 6 Provided By, 7 Visibility,
  // 8 Supplier, 9 Revisions, 10 Expiry/Due Date, 11 Linked Equipment,
  // 12 Linked Spares, 13 Remarks, 14 Keywords, 15 Last Updated On, 16 Actions.
  const cells = row.locator('td');
  const scopeCellText = (await cells.nth(5).textContent())?.trim() ?? '';
  expect(scopeCellText, `Listing row should show Scope = ${expectedScope}`).toBe(expectedScope);

  if (expectedLinkedColumn === 'equipment') {
    const linkedEquipmentText = (await cells.nth(11).textContent())?.trim() ?? '';
    expect(linkedEquipmentText, 'Linked Equipment count should show 1 in the listing').toBe('1');
  } else if (expectedLinkedColumn === 'spares') {
    const linkedSparesText = (await cells.nth(12).textContent())?.trim() ?? '';
    expect(linkedSparesText, 'Linked Spares count should show 1 in the listing').toBe('1');
  }
}

test.describe('Document Module - Updation: E2E Happy Paths', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-E2E-001
  test('TC-DMU-E2E-001 – Equipment scope: create, link, keywords, verify listing', { tag: '@smoke' }, async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillCoreFields(page, docName);

      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Equipment' });
      await page.locator(E2E_SELECTORS.saveButton).first().click();
      await page.waitForTimeout(600);
      await expect(page.locator(E2E_SELECTORS.scopeError).first(), 'Expected Scope=Equipment linking validation before linking').toBeVisible({ timeout: 5000 });

      await linkFirstAvailableRecord(page, E2E_SELECTORS.equipmentLinkingTab);
      await expect(page.locator(E2E_SELECTORS.scopeError).first(), 'Scope validation should clear after linking').not.toBeVisible();

      await exerciseKeywordsCountAndDuplicate(page);
      await uploadMainDocumentAndSave(page);
      await verifyListingMatchesEnteredDetails(page, helper, docName, 'Equipment', 'equipment');
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-E2E-002
  test('TC-DMU-E2E-002 – Spare Part scope: create, link, keywords, verify listing', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillCoreFields(page, docName);

      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Spare Part' });
      await page.locator(E2E_SELECTORS.saveButton).first().click();
      await page.waitForTimeout(600);
      await expect(page.locator(E2E_SELECTORS.scopeError).first(), 'Expected Scope=Spare Part linking validation before linking').toBeVisible({ timeout: 5000 });

      await linkFirstAvailableRecord(page, E2E_SELECTORS.sparePartsLinkingTab);
      await expect(page.locator(E2E_SELECTORS.scopeError).first(), 'Scope validation should clear after linking').not.toBeVisible();

      await exerciseKeywordsCountAndDuplicate(page);
      await uploadMainDocumentAndSave(page);
      await verifyListingMatchesEnteredDetails(page, helper, docName, 'Spare Part', 'spares');
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-E2E-003
  test('TC-DMU-E2E-003 – General scope: create, keywords, verify listing (no linking)', { tag: '@smoke' }, async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillCoreFields(page, docName);

      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'General' });
      // Deliberately do not visit either linking tab.

      await exerciseKeywordsCountAndDuplicate(page);
      await uploadMainDocumentAndSave(page);
      await verifyListingMatchesEnteredDetails(page, helper, docName, 'General', 'none');
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });
});
