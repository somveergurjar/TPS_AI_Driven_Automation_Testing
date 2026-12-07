import { test, expect } from '@playwright/test';
import { TagModuleHelpers, TestDataGenerator, TEST_CONFIG, SELECTORS } from './setup';

test.describe('Tag Module - Demo Test Cases', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
  });

  test('TC_TAG_DEMO_01 – Tag List page loads with expected UI elements', async ({ page }) => {
    // Verify page title is displayed
    const pageHeader = page.locator(SELECTORS.pageHeader);
    await expect(pageHeader).toBeVisible();
    const headerText = await pageHeader.innerText();
    expect(headerText).toBe('Tag List');

    // Verify records count is displayed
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
    const prefixHeader = page.locator(SELECTORS.tagPrefixHeader);
    await expect(prefixHeader).toBeVisible();
    const prefixText = await prefixHeader.innerText();
    expect(prefixText).toContain('TAG PREFIX');

    const descriptionHeader = page.locator(SELECTORS.tagDescriptionHeader);
    await expect(descriptionHeader).toBeVisible();
    const descriptionText = await descriptionHeader.innerText();
    expect(descriptionText).toContain('TAG DESCRIPTION');

    const actionsHeader = page.locator(SELECTORS.tagActionsHeader);
    await expect(actionsHeader).toBeVisible();
    const actionsText = await actionsHeader.innerText();
    expect(actionsText).toContain('ACTIONS');

    // Verify table structure exists
    const table = page.locator(SELECTORS.tagTable);
    await expect(table).toBeVisible();

    // Verify table has valid row count (>= 0)
    const rows = page.locator(SELECTORS.tagTableRows);
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThanOrEqual(0);
  });

  test('TC_TAG_DEMO_02 – Create a new tag and verify it appears in the list', async ({ page }) => {
    // Generate unique test data
    const uniquePrefix = TestDataGenerator.generateUniqueTagPrefix('DEMO');
    const description = 'Demo tag for testing';

    // Get initial record count
    const initialCount = await helpers.getRecordCount();

    // Use helper to create the tag
    await helpers.createTag(uniquePrefix, description);

    // Verify the success toast appeared
    const successToast = page.locator(SELECTORS.toastSaveSuccess);
    await expect(successToast).toBeVisible({ timeout: TEST_CONFIG.timeouts.action });

    // Find and verify the new tag appears in the table
    const newTagRow = await helpers.findRowByPrefix(uniquePrefix);
    await expect(newTagRow).toBeVisible({ timeout: TEST_CONFIG.timeouts.action });

    // Verify the description is visible in the new row
    const descriptionCell = newTagRow.locator(`td:has-text("${description}")`);
    await expect(descriptionCell).toBeVisible();

    // Clear the TAG PREFIX filter input directly and wait for the table to update
    const prefixFilterInput = page.locator('th:has-text("TAG PREFIX") input[placeholder="Filter..."]').first();
    await prefixFilterInput.fill('');
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(500);

    // Verify record count increased exactly by 1
    const newCount = await helpers.getRecordCount();
    expect(newCount).toBe(initialCount + 1);

    // Cleanup: Delete the created tag
    await helpers.deleteTagByPrefix(uniquePrefix);
  });
});
