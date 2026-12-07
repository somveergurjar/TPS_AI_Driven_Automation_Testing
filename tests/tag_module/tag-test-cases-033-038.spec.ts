import { test, expect } from '@playwright/test';
import { SELECTORS, TagModuleHelpers, TestDataGenerator } from './setup';

test.describe('Tag List view and create (TC_TAG_033, TC_TAG_038)', { tag: ['@regression', '@tag'] }, () => {
  let helpers: TagModuleHelpers;
  // Tracks the prefix created by the running test so afterEach can clean it up
  // even if an assertion fails before the in-test cleanup.
  let currentPrefix: string | undefined;

  test.beforeEach(async ({ page }) => {
    helpers = new TagModuleHelpers(page);
    await helpers.login();
    await helpers.navigateToTagModule();
    currentPrefix = undefined;
  });

  test.afterEach(async () => {
    if (currentPrefix) {
      await helpers.deleteTagIfExistsByPrefix(currentPrefix);
      currentPrefix = undefined;
    }
  });

  test('TC_TAG_033 - View the Tag List page with title, count, buttons, columns and filters', async ({ page }) => {
    // Page title
    await expect(page.locator(SELECTORS.pageHeader)).toBeVisible();

    // Total records count
    await expect(page.locator(SELECTORS.totalRecordsCount).first()).toBeVisible();

    // Buttons
    await expect(page.locator(SELECTORS.newTagButton)).toBeVisible();
    await expect(page.locator(SELECTORS.resetFiltersButton)).toBeVisible();

    // Table columns: Tag Prefix, Tag Description, Actions
    await expect(page.locator(SELECTORS.tagTable)).toBeVisible();
    await expect(page.locator(SELECTORS.tagPrefixHeader)).toBeVisible();
    await expect(page.locator(SELECTORS.tagDescriptionHeader)).toBeVisible();
    await expect(page.locator(SELECTORS.tagActionsHeader)).toBeVisible();

    // Filter fields for Tag Prefix and Tag Description
    await expect(page.locator(SELECTORS.tagPrefixFilter).first()).toBeVisible();
    await expect(page.locator(SELECTORS.tagDescriptionFilter).first()).toBeVisible();
  });

  test('TC_TAG_038 - Create a new tag with Tag Prefix and Tag Description', async ({ page }) => {
    const prefix = TestDataGenerator.generateUniqueTagPrefix('TC038');
    currentPrefix = prefix;
    const description = TestDataGenerator.generateUniqueTagDescription('TC038 Create');

    // Record the total count before creating (unfiltered view)
    await helpers.resetFilters();
    const countBefore = await helpers.getRecordCount();

    // Open the New Tag modal and confirm it appears
    await page.locator(SELECTORS.newTagButton).click();
    await expect(page.locator(SELECTORS.newTagModal)).toBeVisible();

    // Fill the form and save
    await page.fill(SELECTORS.tagPrefixInput, prefix);
    await page.fill(SELECTORS.tagDescriptionInput, description);
    await page.locator(SELECTORS.saveTagButton).click();

    // Modal closes after saving
    await expect(page.locator(SELECTORS.newTagModal)).toBeHidden();

    // New tag appears in the list with the entered prefix and description
    await helpers.applyFilter(SELECTORS.tagPrefixFilter, prefix);
    const row = await helpers.findRowByPrefix(prefix);
    await expect(row).toBeVisible();
    await expect(row).toContainText(prefix);
    await expect(row).toContainText(description);

    // Total record count increases by one
    await helpers.resetFilters();
    await expect
      .poll(() => helpers.getRecordCount(), {
        timeout: 10000,
        intervals: [500, 500, 1000, 1000, 2000],
      })
      .toBe(countBefore + 1);

    // Clean up is handled by afterEach via currentPrefix
  });
});
