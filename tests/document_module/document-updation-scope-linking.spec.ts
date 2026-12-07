// spec: test-cases/document-module/Document_Module_Updation_Test_Plan.md
//   (TC-DMU-19, TC-DMU-19a, TC-DMU-19b)
// seed: tests/document_module/setup.ts
//
// Covers: Scope = Equipment/Spare Part blocks Save with an inline validation
// message until at least one matching record is linked via the Equipment
// Linking / Spare Parts Linking tab; linking one record clears the validation
// and allows Save. Scope = General requires no linking at all.
//
// Tab selectors reuse the confirmed "Overview | Equipment Linking | Spare
// Parts Linking | Revision History" tab bar. Category/Document Type/Scope/
// Provided By are plain native <select> elements (confirmed live via direct
// DOM inspection) — located by field label. The available-item-card selector
// is confirmed live: a div with classes including "cursor-pointer" containing
// a <p> with the item's name, with no <main> wrapper.

import { test, expect } from '@playwright/test';
import path from 'path';
import { DocumentModuleHelpers, TestDataGenerator } from './setup';

const FIXTURE_PDF = path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf');

const SCOPE_SELECTORS = {
  saveButton: 'button:has-text("Save Document")',
  equipmentLinkingTab: 'button:has-text("Equipment Linking")',
  sparePartsLinkingTab: 'button:has-text("Spare Parts Linking")',
  overviewTab: 'button:has-text("Overview")',
  availableItemCard: '[class*="cursor-pointer"]:has(p)',
  scopeError: 'text=/at least one linked equipment is required|at least one linked spare part is required/i',
};

function nativeSelectByLabel(page: import('@playwright/test').Page, labelText: string) {
  return page.locator(`label:has-text("${labelText}")`).first().locator('xpath=following-sibling::select[1]');
}

async function fillMandatoryFieldsExceptScope(page: import('@playwright/test').Page, docName: string) {
  const nameInput = page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
  await nameInput.fill(docName);

  await nativeSelectByLabel(page, 'Category').selectOption({ label: 'Technical / Process' });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Document Type').selectOption({ index: 1 });
  await page.waitForTimeout(300);
  await nativeSelectByLabel(page, 'Provided By').selectOption({ label: 'TPS' });
  await page.waitForTimeout(300);

  // Main Document is mandatory (blocks Save with "Please choose a Main
  // Document file." otherwise) — upload one so Save only ever fails on the
  // Scope-linking rule under test, not on this unrelated field.
  const mainDocInput = page.locator('input[type="file"]').first();
  await mainDocInput.setInputFiles(FIXTURE_PDF);
  await page.waitForTimeout(400);
}

async function linkFirstAvailableRecord(page: import('@playwright/test').Page, tabSelector: string) {
  const tab = page.locator(tabSelector).first();
  await expect(tab, 'Linking tab not found').toBeVisible({ timeout: 5000 });
  await tab.click();
  await page.waitForTimeout(600);

  const availableCard = page.locator(SCOPE_SELECTORS.availableItemCard).first();
  await expect(availableCard, 'No available record to link — environment needs at least one Equipment/Spare Part record').toBeVisible({ timeout: 5000 });
  await availableCard.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);

  const overviewTab = page.locator(SCOPE_SELECTORS.overviewTab).first();
  await overviewTab.click();
  await page.waitForTimeout(400);
}

test.describe('Document Module - Updation: Scope Linking Requirement', { tag: ['@regression', '@documents'] }, () => {
  let helper: DocumentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new DocumentModuleHelpers(page);
    await helper.login();
    await helper.navigateToDocumentModule();
    await helper.waitForDocumentGrid();
    await helper.navigateToNewDocument();
    await page.waitForTimeout(600);
  });

  // TC-DMU-19 (Equipment)
  test('TC-DMU-19 – Scope = Equipment with nothing linked blocks Save with inline validation', async ({ page }) => {
    // Save is expected to stay blocked, so no real record should persist —
    // generate + clean up defensively anyway in case validation itself breaks.
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFieldsExceptScope(page, docName);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Equipment' });

      await page.locator(SCOPE_SELECTORS.saveButton).first().click();
      await page.waitForTimeout(600);

      await expect(
        page.locator(SCOPE_SELECTORS.scopeError).first(),
        'Expected inline validation "At least one linked Equipment is required for Scope = Equipment."',
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-19 (Spare Part)
  test('TC-DMU-19 – Scope = Spare Part with nothing linked blocks Save with inline validation', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFieldsExceptScope(page, docName);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Spare Part' });

      await page.locator(SCOPE_SELECTORS.saveButton).first().click();
      await page.waitForTimeout(600);

      await expect(
        page.locator(SCOPE_SELECTORS.scopeError).first(),
        'Expected inline validation "At least one linked Spare Part is required for Scope = Spare Part."',
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-19a (Equipment)
  test('TC-DMU-19a – Linking one Equipment record clears the Scope validation and Save succeeds', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFieldsExceptScope(page, docName);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Equipment' });

      await linkFirstAvailableRecord(page, SCOPE_SELECTORS.equipmentLinkingTab);

      await expect(
        page.locator(SCOPE_SELECTORS.scopeError).first(),
        'Scope validation should be cleared after linking an Equipment record',
      ).not.toBeVisible();

      await page.locator(SCOPE_SELECTORS.saveButton).first().click();
      await expect(page.locator('text=/successfully/i').first(), 'Save should succeed once an Equipment record is linked').toBeVisible({ timeout: 15000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-19a (Spare Part)
  test('TC-DMU-19a – Linking one Spare Part record clears the Scope validation and Save succeeds', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFieldsExceptScope(page, docName);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'Spare Part' });

      await linkFirstAvailableRecord(page, SCOPE_SELECTORS.sparePartsLinkingTab);

      await expect(
        page.locator(SCOPE_SELECTORS.scopeError).first(),
        'Scope validation should be cleared after linking a Spare Part record',
      ).not.toBeVisible();

      await page.locator(SCOPE_SELECTORS.saveButton).first().click();
      await expect(page.locator('text=/successfully/i').first(), 'Save should succeed once a Spare Part record is linked').toBeVisible({ timeout: 15000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });

  // TC-DMU-19b
  test('TC-DMU-19b – Scope = General requires no linking and Save succeeds', async ({ page }) => {
    const docName = TestDataGenerator.generateRandomDocumentName();
    try {
      await fillMandatoryFieldsExceptScope(page, docName);
      await nativeSelectByLabel(page, 'Scope').selectOption({ label: 'General' });

      // Deliberately do not visit either linking tab.
      await page.locator(SCOPE_SELECTORS.saveButton).first().click();
      await page.waitForTimeout(600);

      await expect(
        page.locator(SCOPE_SELECTORS.scopeError).first(),
        'Scope = General should never show the Equipment/Spare-Part linking validation',
      ).not.toBeVisible();
      await expect(page.locator('text=/successfully/i').first(), 'Save should succeed for Scope = General without any linking').toBeVisible({ timeout: 15000 });
    } finally {
      await helper.deleteDocumentByName(docName);
    }
  });
});
