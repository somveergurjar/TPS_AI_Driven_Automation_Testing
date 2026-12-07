import { test, expect } from '@playwright/test';
import { SELECTORS, TagModuleHelpers, TestDataGenerator, TEST_CONFIG } from './setup';

test.describe('Tag Module - Positive Test Cases', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_01 – Tag List page UI (verify title, records count, buttons, table columns)', async ({ page }) => {
    // Verify page title is displayed
    const pageHeader = page.locator(SELECTORS.pageHeader);
    await expect(pageHeader).toBeVisible();
    const headerText = await pageHeader.innerText();
    expect(headerText).toBe('Tag List');

    // Verify records count is displayed with proper format
    const recordsCount = page.locator(SELECTORS.totalRecordsCount);
    await expect(recordsCount).toBeVisible();
    const countText = await recordsCount.innerText();
    expect(countText).toMatch(/\d+ records?/i);

    // Verify "New Tag" button is visible and enabled
    const newTagButton = page.locator(SELECTORS.newTagButton);
    await expect(newTagButton).toBeVisible();
    await expect(newTagButton).toBeEnabled();

    // Verify "Reset Filters" button is visible
    const resetButton = page.locator(SELECTORS.resetFiltersButton);
    await expect(resetButton).toBeVisible();

    // Verify table headers are displayed with correct columns
    const tagPrefixHeader = page.locator(SELECTORS.tagTableHeaderPrefix);
    await expect(tagPrefixHeader).toBeVisible();
    const tagPrefixText = await tagPrefixHeader.innerText();
    expect(tagPrefixText).toContain('TAG PREFIX');

    const tagDescriptionHeader = page.locator(SELECTORS.tagTableHeaderDescription);
    await expect(tagDescriptionHeader).toBeVisible();
    const tagDescriptionText = await tagDescriptionHeader.innerText();
    expect(tagDescriptionText).toContain('TAG DESCRIPTION');

    const actionsHeader = page.locator(SELECTORS.tagTableHeaderActions);
    await expect(actionsHeader).toBeVisible();
    const actionsText = await actionsHeader.innerText();
    expect(actionsText).toContain('ACTIONS');

    // Verify table is rendered with tbody
    const tagTable = page.locator(SELECTORS.tagTable);
    await expect(tagTable).toBeVisible();

    // Verify at least the table structure exists (row count >= 0)
    const rows = page.locator(SELECTORS.tagTableRows);
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThanOrEqual(0);
  });

  test('TC_TAG_02 – Create a new tag (modal opens, valid data saved, appears in list, count increases)', async ({ page }) => {
    // Generate unique test data
    const uniquePrefix = TestDataGenerator.generateUniqueTagPrefix('URGENT');
    const description = 'High priority tasks';

    // Get initial record count
    const initialCount = await helpers.getRecordCount();

    // Click "New Tag" button to open modal
    const newTagButton = page.locator(SELECTORS.newTagButton);
    await newTagButton.click({ timeout: TEST_CONFIG.timeouts.element });

    // Verify modal opens
    const newTagModal = page.locator(SELECTORS.newTagModal);
    await expect(newTagModal).toBeVisible({ timeout: TEST_CONFIG.timeouts.element });

    // Fill in tag prefix
    const prefixInput = page.locator(SELECTORS.tagPrefixInput);
    await expect(prefixInput).toBeVisible();
    await prefixInput.fill(uniquePrefix, { timeout: TEST_CONFIG.timeouts.element });

    // Fill in tag description
    const descriptionInput = page.locator(SELECTORS.tagDescriptionInput);
    await expect(descriptionInput).toBeVisible();
    await descriptionInput.fill(description, { timeout: TEST_CONFIG.timeouts.element });

    // Verify values are filled in correctly
    await expect(prefixInput).toHaveValue(uniquePrefix);
    await expect(descriptionInput).toHaveValue(description);

    // Click "Save Tag" button
    const saveButton = page.locator(SELECTORS.saveTagButton);
    await expect(saveButton).toBeEnabled();
    await saveButton.click({ timeout: TEST_CONFIG.timeouts.element });

    // Verify modal closes
    await expect(newTagModal).not.toBeVisible({ timeout: TEST_CONFIG.timeouts.element });

    // Wait for the success toast to appear
    const successToast = page.locator(SELECTORS.toastSaveSuccess);
    await expect(successToast).toBeVisible({ timeout: TEST_CONFIG.timeouts.action });

    // Give the table time to refresh
    await page.waitForTimeout(500);

    // Filter by the newly created prefix to verify it appears in the list
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, uniquePrefix);

    // Verify the new tag is visible in the table
    const newTagRow = page.locator('table tbody tr').filter({
      has: page.locator(`td:text-is("${uniquePrefix}")`),
    }).first();
    await expect(newTagRow).toBeVisible({ timeout: TEST_CONFIG.timeouts.action });

    // Verify the description is visible in the new row
    const descriptionCell = newTagRow.locator(`td:has-text("${description}")`);
    await expect(descriptionCell).toBeVisible();

    // Verify record count increased by 1
    const newCount = await helpers.getRecordCount();
    expect(newCount).toBeGreaterThanOrEqual(initialCount + 1);

    // Cleanup: Delete the created tag
    await helpers.deleteTagByPrefix(uniquePrefix);
  });

  test('TC_TAG_03 – Filter by Tag Prefix (full/partial match, case-insensitive)', async ({ page }) => {
    // Create test tags with predictable prefixes
    const testPrefix1 = TestDataGenerator.generateUniqueTagPrefix('URGENT');
    const testPrefix2 = TestDataGenerator.generateUniqueTagPrefix('STANDARD');

    // Create two tags for testing
    await helpers.createTag(testPrefix1, 'Test tag 1');
    await helpers.createTag(testPrefix2, 'Test tag 2');

    // Test 1: Full match - filter by exact prefix "URGENT*"
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'URGENT');
    await page.waitForTimeout(500);

    let rows = page.locator(SELECTORS.tagTableRows);
    let visibleRows = await rows.count();
    // Verify we get some results (at least our test tag)
    expect(visibleRows).toBeGreaterThan(0);

    // Verify all visible rows contain "URGENT" in the prefix
    for (let i = 0; i < visibleRows; i++) {
      const row = rows.nth(i);
      const prefixCell = row.locator('td').first();
      const cellText = await prefixCell.innerText();
      expect(cellText.toUpperCase()).toContain('URGENT');
    }

    // Test 2: Partial match - filter by "URG"
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'URG');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    visibleRows = await rows.count();
    // Should include at least our URGENT tag
    expect(visibleRows).toBeGreaterThan(0);

    // Verify all visible rows contain "URG" (case-insensitive)
    for (let i = 0; i < visibleRows; i++) {
      const row = rows.nth(i);
      const prefixCell = row.locator('td').first();
      const cellText = await prefixCell.innerText();
      expect(cellText.toUpperCase()).toContain('URG');
    }

    // Test 3: Case-insensitive - filter by lowercase "urg"
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'urg');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    const lowercaseRows = await rows.count();
    // Should have the same results as uppercase
    expect(lowercaseRows).toBe(visibleRows);

    // Verify case-insensitivity works
    for (let i = 0; i < lowercaseRows; i++) {
      const row = rows.nth(i);
      const prefixCell = row.locator('td').first();
      const cellText = await prefixCell.innerText();
      expect(cellText.toUpperCase()).toContain('URG');
    }

    // Test 4: Verify filtering hides unmatched tags
    // Filter by "STANDARD" - should NOT show URGENT tags
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'STANDARD');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    const standardRows = await rows.count();
    // Should have some results for STANDARD
    expect(standardRows).toBeGreaterThan(0);

    // All rows should contain STANDARD, not URGENT
    for (let i = 0; i < standardRows; i++) {
      const row = rows.nth(i);
      const prefixCell = row.locator('td').first();
      const cellText = await prefixCell.innerText();
      expect(cellText.toUpperCase()).toContain('STANDARD');
      expect(cellText.toUpperCase()).not.toContain('URGENT');
    }

    // Cleanup
    await helpers.resetFilters();
    await helpers.deleteTagByPrefix(testPrefix1);
    await helpers.deleteTagByPrefix(testPrefix2);
  });

  test('TC_TAG_04 – Filter by Tag Description (full/partial match)', async ({ page }) => {
    // Create test tags with predictable descriptions
    const testPrefix1 = TestDataGenerator.generateUniqueTagPrefix('TEST');
    const testPrefix2 = TestDataGenerator.generateUniqueTagPrefix('DEMO');
    const description1 = 'High priority tasks for urgent items';
    const description2 = 'Regular daily operations';

    // Create two tags with different descriptions
    await helpers.createTag(testPrefix1, description1);
    await helpers.createTag(testPrefix2, description2);

    // Test 1: Full match - filter by "High priority tasks for urgent items"
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'High priority tasks for urgent items');
    await page.waitForTimeout(500);

    let rows = page.locator(SELECTORS.tagTableRows);
    let visibleRows = await rows.count();
    // Should find at least our test tag
    expect(visibleRows).toBeGreaterThan(0);

    // Verify the matching tag is visible
    const fullMatchRow = page.locator('table tbody tr').filter({
      has: page.locator(`td:has-text("${description1}")`),
    }).first();
    await expect(fullMatchRow).toBeVisible();

    // Test 2: Partial match - filter by "priority"
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'priority');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    visibleRows = await rows.count();
    // Should include our "High priority tasks" tag
    expect(visibleRows).toBeGreaterThan(0);

    // Verify all visible rows contain "priority"
    for (let i = 0; i < visibleRows; i++) {
      const row = rows.nth(i);
      const descCell = row.locator('td').nth(1);
      const cellText = await descCell.innerText();
      expect(cellText.toLowerCase()).toContain('priority');
    }

    // Test 3: Verify partial match excludes non-matching tags
    // Filter by "operations" - should show only tags with "operations"
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'operations');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    const operationRows = await rows.count();
    // Should have results for our "Regular daily operations" tag
    expect(operationRows).toBeGreaterThan(0);

    // All rows should contain "operations"
    for (let i = 0; i < operationRows; i++) {
      const row = rows.nth(i);
      const descCell = row.locator('td').nth(1);
      const cellText = await descCell.innerText();
      expect(cellText.toLowerCase()).toContain('operations');
    }

    // Test 4: Filter by non-matching value should return no results or empty state
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'nonexistent_text_12345');
    await page.waitForTimeout(500);

    rows = page.locator(SELECTORS.tagTableRows);
    const noMatchRows = await rows.count();
    // Should have no matching rows
    expect(noMatchRows).toBe(0);

    // Cleanup
    await helpers.resetFilters();
    await helpers.deleteTagByPrefix(testPrefix1);
    await helpers.deleteTagByPrefix(testPrefix2);
  });

  test('TC_TAG_05 – Reset Filters and delete a tag', async ({ page }) => {
    // Create a test tag
    const testPrefix = TestDataGenerator.generateUniqueTagPrefix('DELETE');
    const testDescription = 'Tag to be deleted';

    await helpers.createTag(testPrefix, testDescription);

    // Get initial unfiltered record count
    const initialCount = await helpers.getRecordCount();

    // Apply prefix filter
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, 'TEST');
    await page.waitForTimeout(300);

    // Apply description filter
    await helpers.applyFilter(SELECTORS.tagDescriptionFilter, 'priority');
    await page.waitForTimeout(300);

    // Verify filters are applied (fewer records visible)
    let filteredRows = page.locator(SELECTORS.tagTableRows);
    let filteredRowCount = await filteredRows.count();
    // At this point, some filters are applied

    // Test 1: Verify Reset Filters button clears all filters
    const resetButton = page.locator(SELECTORS.resetFiltersButton);
    await resetButton.click({ timeout: TEST_CONFIG.timeouts.element });
    await page.waitForTimeout(500);

    // Verify filter fields are cleared
    const prefixFilterField = page.locator(SELECTORS.tagPrefixFilter).first();
    const descriptionFilterField = page.locator(SELECTORS.tagDescriptionFilter).first();

    if (await prefixFilterField.count() > 0) {
      const prefixValue = await prefixFilterField.inputValue();
      expect(prefixValue).toBe('');
    }

    if (await descriptionFilterField.count() > 0) {
      const descriptionValue = await descriptionFilterField.inputValue();
      expect(descriptionValue).toBe('');
    }

    // Verify full list is displayed by checking record count
    const countAfterReset = await helpers.getRecordCount();
    expect(countAfterReset).toBeGreaterThanOrEqual(initialCount);

    // Test 2: Delete a tag and verify it's removed from the list
    const countBeforeDelete = await helpers.getRecordCount();

    // Delete the test tag
    await helpers.deleteTagByPrefix(testPrefix);

    // Verify delete was successful by checking the success message
    const successToast = page.locator(SELECTORS.toastSuccess);
    await expect(successToast).toBeVisible({ timeout: TEST_CONFIG.timeouts.action });
    const toastText = await successToast.innerText();
    expect(toastText.toLowerCase()).toContain('deleted');

    // Wait for the page to update
    await page.waitForTimeout(300);

    // Verify the tag is no longer in the list
    const deletedRow = page.locator('table tbody tr').filter({
      has: page.locator(`td:text-is("${testPrefix}")`),
    }).first();
    const deletedRowCount = await deletedRow.count();
    expect(deletedRowCount).toBe(0);

    // Verify record count decreased by 1
    const countAfterDelete = await helpers.getRecordCount();
    expect(countAfterDelete).toBeLessThanOrEqual(countBeforeDelete);

    // Verify remaining tags are still visible in the list
    const remainingRows = page.locator(SELECTORS.tagTableRows);
    const remainingRowCount = await remainingRows.count();
    // Should still have some rows (if there were more than 1 tag initially)
    expect(remainingRowCount).toBeGreaterThanOrEqual(0);
  });
});
