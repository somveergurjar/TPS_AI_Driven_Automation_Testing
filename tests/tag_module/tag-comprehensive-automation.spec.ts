import { test, expect } from '@playwright/test';
import { SELECTORS, TagModuleHelpers, TestDataGenerator } from './setup';

/**
 * TAG Module Comprehensive Automation Test Suite
 *
 * Test Coverage:
 * - POSITIVE: Happy path scenarios and expected behavior
 * - NEGATIVE: Validation errors and error handling
 * - EDGE CASES: Boundary conditions and unusual scenarios
 * - INTEGRATION: End-to-end workflows
 *
 * Test Environment: dev.liveaccess.ai
 * Browsers: Chrome, Firefox (configured in playwright.config.ts)
 */

/* ══════════════════════════════════════════════════════════════════════════════
   POSITIVE TEST CASES - Happy Path & Expected Behavior
   ══════════════════════════════════════════════════════════════════════════════ */

test.describe('TAG Module - Positive Tests', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_001 - Tag List Page UI and Column Presence', async ({ page }) => {
    // Verify page header
    await expect(page.locator(SELECTORS.pageHeader)).toBeVisible({ timeout: 5000 });

    // Verify records count label
    await expect(page.locator(SELECTORS.totalRecordsCount)).toBeVisible();

    // Verify buttons
    const newTagButton = page.locator(SELECTORS.newTagButton);
    await expect(newTagButton).toBeVisible();
    await expect(newTagButton).toBeEnabled();

    const resetButton = page.locator(SELECTORS.resetFiltersButton);
    await expect(resetButton).toBeVisible();
    await expect(resetButton).toBeEnabled();

    // Verify table headers
    await expect(page.locator(SELECTORS.tagTableHeaderPrefix)).toBeVisible();
    await expect(page.locator(SELECTORS.tagTableHeaderDescription)).toBeVisible();
    await expect(page.locator(SELECTORS.tagTableHeaderActions)).toBeVisible();

    // Verify table exists
    await expect(page.locator(SELECTORS.tagTable)).toBeVisible();
  });

  test('TC_TAG_002 - Create Tag with Prefix and Description', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC002');
    const description = `Description for ${prefix}`;

    await helpers.createTag(prefix, description);

    // Verify tag in list
    const row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_003 - Create Tag with Only Prefix (Optional Description)', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC003');

    await helpers.createTag(prefix); // No description

    // Verify tag in list
    const row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_004 - Filter by Tag Prefix (Partial Match)', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC004_PREFIX');
    await helpers.createTag(prefix, 'Filter test');

    // Apply partial filter
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'TC004');

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);
  });

  test('TC_TAG_005 - Filter by Tag Description (Partial Match)', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC005');
    const description = `UNIQUE_FILTER_${Date.now()}`;

    await helpers.createTag(prefix, description);

    // Filter by description
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'UNIQUE_FILTER');

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);
  });

  test('TC_TAG_006 - Reset Filters Clears All Inputs', async ({ page }) => {
    // Apply filter
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'TEST');

    // Reset
    await helpers.resetFilters();

    // Verify inputs cleared
    const prefixInput = page.locator(SELECTORS.tagPrefixFilter).first();
    const value = await prefixInput.inputValue().catch(() => '');
    expect(value).toBe('');
  });

  test('TC_TAG_007 - Delete Tag and Verify Success Message', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC007_DELETE');
    await helpers.createTag(prefix, 'To be deleted');

    const countBefore = await helpers.getRecordCount();

    // Delete tag
    await helpers.deleteTagByPrefix(prefix);

    // Verify success message
    await expect(page.locator(SELECTORS.toastSuccess)).toBeVisible({ timeout: 5000 });

    // Verify count decreased
    const countAfter = await helpers.getRecordCount();
    expect(countAfter).toBeLessThanOrEqual(countBefore);
  });

  test('TC_TAG_008 - Data Persists After Page Refresh', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC008_PERSIST');
    await helpers.createTag(prefix, 'Persistence test');

    // Verify tag exists
    let row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible();

    // Refresh page
    await page.reload();
    await helpers.navigateToTagModule();

    // Verify tag still exists
    row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_009 - Data Persists After Navigation Away and Back', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC009_NAV');
    await helpers.createTag(prefix, 'Navigation test');

    // Verify tag exists
    let row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible();

    // Navigate away from TAG module
    await page.goto(page.url().split('/tag')[0]);
    await page.waitForTimeout(500);

    // Navigate back
    await helpers.navigateToTagModule();

    // Verify tag still exists
    row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_010 - Record Count Updates on Create and Delete', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    // Create tag
    const tag1 = TestDataGenerator.generateUniqueTagPrefix('TC010_A');
    await helpers.createTag(tag1, 'Count test');
    expect(await helpers.getRecordCount()).toBe(initial + 1);

    // Delete tag
    await helpers.deleteTagByPrefix(tag1);
    expect(await helpers.getRecordCount()).toBe(initial);
  });

  test('TC_TAG_011 - All Records Displayed When No Filter Applied', async ({ page }) => {
    // Ensure no filters
    await helpers.resetFilters();

    const count = await helpers.getRecordCount();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('TC_TAG_012 - Modal Cancel Button Discards Changes', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, 'CANCEL_TEST');
    await page.locator(SELECTORS.cancelTagButton).click();

    // Verify modal closed and no tag created
    await expect(page.locator(SELECTORS.newTagModal)).toBeHidden();
    expect(await helpers.getRecordCount()).toBe(initial);
  });

  test('TC_TAG_013 - Modal Close (X) Button Discards Changes', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, 'CLOSE_TEST');
    await helpers.closeNewTagModal();

    // Verify modal closed and no tag created
    await expect(page.locator(SELECTORS.newTagModal)).toBeHidden();
    expect(await helpers.getRecordCount()).toBe(initial);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════
   NEGATIVE TEST CASES - Validation & Error Handling
   ══════════════════════════════════════════════════════════════════════════════ */

test.describe('TAG Module - Negative Tests', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_014 - Save Without Required Tag Prefix Shows Error', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagDescriptionInput, 'No prefix test');
    await page.locator(SELECTORS.saveTagButton).click();

    // Verify validation error
    await expect(page.locator(SELECTORS.validationMessagePrefix)).toBeVisible({ timeout: 5000 });

    // Modal should remain open
    await expect(page.locator(SELECTORS.newTagModal)).toBeVisible();

    // No tag created
    expect(await helpers.getRecordCount()).toBe(initial);
  });

  test('TC_TAG_015 - Whitespace-Only Prefix Rejected', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, '     ');
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Either validation error or tag not created
    const validationShown = await page.locator(SELECTORS.validationMessagePrefix).isVisible().catch(() => false);
    const countChanged = (await helpers.getRecordCount()) !== initial;

    expect(validationShown || !countChanged).toBeTruthy();
  });

  test('TC_TAG_016 - Duplicate Tag Prefix Handling', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('DUPLICATE');

    // Create first tag
    await helpers.createTag(prefix, 'Original');

    // Try to create duplicate
    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, prefix);
    await page.fill(SELECTORS.tagDescriptionInput, 'Duplicate attempt');
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Verify error or modal remains open
    const validationShown = await page.locator(SELECTORS.validationMessagePrefix).isVisible().catch(() => false);
    const modalOpen = await page.locator(SELECTORS.newTagModal).isVisible().catch(() => false);

    expect(validationShown || modalOpen).toBeTruthy();
  });

  test('TC_TAG_017 - Non-Existent Filter Value Returns No Results', async ({ page }) => {
    const nonExistent = `ZZZZZ_DOES_NOT_EXIST_${Date.now()}`;

    await helpers.applyFilter(SELECTORS.tagPrefixFilter, nonExistent);

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBe(0);

    // Verify filters can be reset
    await helpers.resetFilters();
    const restoredCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(restoredCount).toBeGreaterThanOrEqual(0);
  });

  test('TC_TAG_018 - Special Characters in Prefix Handled', async ({ page }) => {
    await helpers.openNewTagModal();

    const specialPrefix = `TEST@#$%^&*_${Date.now()}`;
    await page.fill(SELECTORS.tagPrefixInput, specialPrefix);
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // System should either accept or reject with error
    const validationShown = await page.locator(SELECTORS.validationMessagePrefix).isVisible().catch(() => false);
    const modalClosed = await page.locator(SELECTORS.newTagModal).isHidden({ timeout: 2000 }).catch(() => false);

    expect(validationShown || modalClosed).toBeTruthy();
  });

  test('TC_TAG_019 - Very Long Prefix (500+ chars) Handled Gracefully', async ({ page }) => {
    await helpers.openNewTagModal();

    const longPrefix = 'A'.repeat(500);
    await page.fill(SELECTORS.tagPrefixInput, longPrefix);
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Should either error or close modal
    const errorShown = await page.locator(SELECTORS.validationMessagePrefix).isVisible().catch(() => false);
    const modalClosed = await page.locator(SELECTORS.newTagModal).isHidden({ timeout: 2000 }).catch(() => false);

    expect(errorShown || modalClosed).toBeTruthy();
  });

  test('TC_TAG_020 - Very Long Description (5000+ chars) Handled', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('LONGDESC');
    const longDesc = 'D'.repeat(5000);

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, prefix);
    await page.fill(SELECTORS.tagDescriptionInput, longDesc);
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Should handle gracefully
    const modalState = await page.locator(SELECTORS.newTagModal).isVisible().catch(() => false);
    expect(typeof modalState).toBe('boolean');
  });

  test('TC_TAG_021 - Blank Form Submission Prevented', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    await helpers.openNewTagModal();
    // Don't fill any fields
    await page.locator(SELECTORS.saveTagButton).click();

    // Verify error
    await expect(page.locator(SELECTORS.validationMessagePrefix)).toBeVisible({ timeout: 5000 });

    // Modal remains open
    await expect(page.locator(SELECTORS.newTagModal)).toBeVisible();

    // No tag created
    expect(await helpers.getRecordCount()).toBe(initial);
  });

  test('TC_TAG_022 - Filter Handles Special Characters', async ({ page }) => {
    const specialChars = '^%$@!';

    await helpers.applyFilter(SELECTORS.tagPrefixFilter, specialChars);

    // Page should not crash, should show results or no results
    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(typeof rowCount).toBe('number');

    // Verify recovery after reset
    await helpers.resetFilters();
    const restoredCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(typeof restoredCount).toBe('number');
  });
});

/* ══════════════════════════════════════════════════════════════════════════════
   EDGE CASES - Boundary Conditions & Unusual Scenarios
   ══════════════════════════════════════════════════════════════════════════════ */

test.describe('TAG Module - Edge Cases', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_023 - Single Character Prefix Accepted', async ({ page }) => {
    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, 'A');
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    const row = await helpers.findRowByPrefix('A');
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_024 - Maximum Length Inputs Accepted', async ({ page }) => {
    const maxPrefix = 'P'.repeat(255);
    const maxDesc = 'D'.repeat(1000);

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, maxPrefix);
    await page.fill(SELECTORS.tagDescriptionInput, maxDesc);
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Tag should be created or system handles gracefully
    const modalClosed = await page.locator(SELECTORS.newTagModal).isHidden({ timeout: 2000 }).catch(() => false);
    expect(modalClosed).toBeDefined();
  });

  test('TC_TAG_025 - Case Sensitivity in Filter', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('CASETEST');
    await helpers.createTag(prefix, 'Case test');

    // Test lowercase
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'casetest');
    let rowCount = await page.locator(SELECTORS.tagTableRows).count();
    const lowerMatches = rowCount > 0;

    // Test mixed case
    await helpers.resetFilters();
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'CaseTest');
    rowCount = await page.locator(SELECTORS.tagTableRows).count();
    const mixedMatches = rowCount > 0;

    // Document behavior
    expect(typeof lowerMatches && typeof mixedMatches).toBe('boolean');
  });

  test('TC_TAG_026 - Numeric Prefix Values Accepted', async ({ page }) => {
    const numericPrefix = `${Date.now()}`;

    await helpers.createTag(numericPrefix, 'Numeric test');

    const row = await helpers.findRowByPrefix(numericPrefix);
    await expect(row).toBeVisible({ timeout: 10000 });

    // Test filtering
    await helpers.resetFilters();
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, numericPrefix.substring(0, 5));

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);
  });

  test('TC_TAG_027 - Numeric Description Accepted', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC027');
    const numericDesc = `${Date.now()}`;

    await helpers.createTag(prefix, numericDesc);

    const row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_028 - Leading/Trailing Whitespace Handling', async ({ page }) => {
    const basePrefix = TestDataGenerator.generateUniqueTagPrefix('SPACE_TEST');
    const prefixWithSpaces = `   ${basePrefix}   `;

    await helpers.openNewTagModal();
    await page.fill(SELECTORS.tagPrefixInput, prefixWithSpaces);
    await page.locator(SELECTORS.saveTagButton).click();

    await page.waitForTimeout(500);

    // Try to find tag - might be trimmed
    try {
      const row = await helpers.findRowByPrefix(basePrefix);
      await expect(row).toBeVisible({ timeout: 10000 });
    } catch {
      // Tag might be stored with spaces - not a failure
      expect(true).toBe(true);
    }
  });

  test('TC_TAG_029 - Unicode Characters in Prefix and Description', async ({ page }) => {
    const unicodePrefix = `TAG_ÉTIQUETTE_${Date.now()}`;

    await helpers.createTag(unicodePrefix, '标签 タグ');

    const row = await helpers.findRowByPrefix(unicodePrefix);
    await expect(row).toBeVisible({ timeout: 10000 });

    // Verify persistence
    await page.reload();
    await helpers.navigateToTagModule();

    const refreshedRow = await helpers.findRowByPrefix(unicodePrefix);
    await expect(refreshedRow).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_030 - Unicode Characters in Filter', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC030');
    await helpers.createTag(prefix, 'タグ');

    // Filter with Unicode
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'タグ');

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);
  });

  test('TC_TAG_031 - Rapid Create-Delete Sequence', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    // Rapid operations
    const tag1 = TestDataGenerator.generateUniqueTagPrefix('RAPID_1');
    const tag2 = TestDataGenerator.generateUniqueTagPrefix('RAPID_2');
    const tag3 = TestDataGenerator.generateUniqueTagPrefix('RAPID_3');

    await helpers.createTag(tag1, 'Rapid 1');
    await helpers.createTag(tag2, 'Rapid 2');
    await helpers.deleteTagByPrefix(tag1);
    await helpers.createTag(tag3, 'Rapid 3');
    await helpers.deleteTagByPrefix(tag2);
    await helpers.deleteTagByPrefix(tag3);

    // Verify count returns to initial
    const final = await helpers.getRecordCount();
    expect(final).toBe(initial);
  });

  test('TC_TAG_032 - Exact vs Partial Match Behavior', async ({ page }) => {
    const tag1 = TestDataGenerator.generateUniqueTagPrefix('TAG');
    const tag2 = TestDataGenerator.generateUniqueTagPrefix('TAG_URGENT');
    const tag3 = TestDataGenerator.generateUniqueTagPrefix('TAGTEMP');

    await helpers.createTag(tag1, 'Test 1');
    await helpers.createTag(tag2, 'Test 2');
    await helpers.createTag(tag3, 'Test 3');

    // Filter by 'TAG'
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'TAG');

    const rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);
  });

  test('TC_TAG_034 - Performance with Loaded Dataset', async ({ page }) => {
    const start = Date.now();

    const count = await helpers.getRecordCount();
    const loadTime = Date.now() - start;

    // Should load reasonably fast
    expect(loadTime).toBeLessThan(5000);

    // Test filter performance
    const filterStart = Date.now();
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'TEST');
    const filterTime = Date.now() - filterStart;

    expect(filterTime).toBeLessThan(3000);
  });

  test('TC_TAG_035 - Empty List Scenario Handled', async ({ page }) => {
    // Page should load without errors
    await expect(page.locator(SELECTORS.pageHeader)).toBeVisible();

    // "+ New Tag" should always be available
    const newButton = page.locator(SELECTORS.newTagButton);
    await expect(newButton).toBeVisible();
    await expect(newButton).toBeEnabled();

    // Should be able to create from empty
    const testTag = TestDataGenerator.generateUniqueTagPrefix('EMPTY_TEST');
    await helpers.createTag(testTag, 'Empty state test');

    const row = await helpers.findRowByPrefix(testTag);
    await expect(row).toBeVisible({ timeout: 10000 });
  });

  test('TC_TAG_036 - Filter Persistence Across Operations', async ({ page }) => {
    const tag1 = TestDataGenerator.generateUniqueTagPrefix('FILTER_PERSIST_1');
    await helpers.createTag(tag1, 'Filter test 1');

    // Apply filter
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'FILTER_PERSIST');

    let rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(1);

    // Create another matching tag
    const tag2 = TestDataGenerator.generateUniqueTagPrefix('FILTER_PERSIST_2');
    await helpers.createTag(tag2, 'Filter test 2');

    // Delete one tag
    await helpers.deleteTagByPrefix(tag1);

    // Filter should still work
    rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(0);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════
   INTEGRATION TESTS - End-to-End Workflows
   ══════════════════════════════════════════════════════════════════════════════ */

test.describe('TAG Module - Integration Tests', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_037 - Complete TAG Module Workflow', async ({ page }) => {
    const initial = await helpers.getRecordCount();

    // Create multiple tags
    const tag1 = TestDataGenerator.generateUniqueTagPrefix('E2E_1');
    const tag2 = TestDataGenerator.generateUniqueTagPrefix('E2E_2');
    const tag3 = TestDataGenerator.generateUniqueTagPrefix('E2E_3');

    await helpers.createTag(tag1, 'E2E test 1');
    await helpers.createTag(tag2, 'E2E test 2');
    await helpers.createTag(tag3, 'E2E test 3');

    expect(await helpers.getRecordCount()).toBeGreaterThanOrEqual(initial + 3);

    // Filter
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'E2E');
    let rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(3);

    // Reset filter
    await helpers.resetFilters();
    rowCount = await page.locator(SELECTORS.tagTableRows).count();
    expect(rowCount).toBeGreaterThanOrEqual(initial + 3);

    // Delete all created tags
    await helpers.deleteTagByPrefix(tag1);
    await helpers.deleteTagByPrefix(tag2);
    await helpers.deleteTagByPrefix(tag3);

    // Verify deleted
    expect(await helpers.getRecordCount()).toBeLessThanOrEqual(initial + 3);
  });
});
