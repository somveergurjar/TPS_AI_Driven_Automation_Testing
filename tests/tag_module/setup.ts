import { expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { performLogin } from '../support/loginFlow';

/**
 * Escapes double quotes so test data can never break out of a `"..."`-quoted
 * Playwright selector argument.
 */
function escapeForTextMatch(value: string): string {
  return value.replace(/"/g, '\\"');
}

// TEST_CONFIG is derived from the central config so credentials and URLs
// are never hardcoded here. Set USER_EMAIL / USER_PASSWORD in .env to override.
export const TEST_CONFIG = {
  baseUrl:      ENV.baseUrl,
  loginUrl:     ENV.loginUrl,
  tagModuleUrl: ENV.urls.tag,
  credentials:  ENV.credentials,
  timeouts:     ENV.timeouts,
};

/**
 * Selectors for login and Tag module UI elements.
 * Login selectors are required by performLogin() in loginFlow.ts.
 * Tag module selectors are used throughout TagModuleHelpers.
 */
export const SELECTORS = {
  // Login selectors (required by performLogin)
  emailInput:    'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton:   'button:has-text("Continue to Verification")',

  // Tag module - Page
  pageHeader:         'h1:has-text("Tag List")',
  totalRecordsCount:  'text=/\\d+ records?/i',

  // Tag module - Toolbar
  newTagButton:       'button:has-text("New Tag")',
  resetFiltersButton: 'button:has-text("Reset Filters")',

  // Tag module - Table
  tagTable:           'table',
  tagTableRows:       'table tbody tr',

  // Tag module - Column headers
  tagPrefixHeader:       'th:has-text("TAG PREFIX")',
  tagDescriptionHeader:  'th:has-text("TAG DESCRIPTION")',
  tagActionsHeader:      'th:has-text("ACTIONS")',

  // Tag module - Column filters
  tagPrefixFilter:       'th:has-text("TAG PREFIX") input[placeholder="Filter..."]',
  tagDescriptionFilter:  'th:has-text("TAG DESCRIPTION") input[placeholder="Filter..."]',

  // Tag module - New Tag modal
  newTagModal:         'h2:has-text("New Tag")',
  tagPrefixInput:      'input[placeholder="e.g. FIC"]',
  tagDescriptionInput: 'input[placeholder*="description"]',
  saveTagButton:       'button:has-text("Save Tag")',
  cancelTagButton:     'button:has-text("Cancel")',
  closeModalButton:    '.flex.items-center.justify-between.px-6 > .p-1\\.5',

  // Tag module - Row actions
  deleteActionIcon:    'button:has(svg.lucide-trash2)',

  // Tag module - Delete confirmation modal
  deleteModal:         'text=/Delete Tag/i',
  deleteModalPrefix:   'p:has-text("Are you sure")',
  deleteConfirmButton: 'button:has-text("Delete")',

  // Tag module - Toasts
  toastSuccess:        'text=/deleted successfully/i',
  toastSaveSuccess:    'text=/saved successfully/i',
};

export class TagModuleHelpers {
  constructor(private page: Page) {}

  async login() {
    await performLogin(this.page, {
      loginUrl: TEST_CONFIG.loginUrl,
      email: TEST_CONFIG.credentials.email,
      password: TEST_CONFIG.credentials.password,
      gotoTimeout: TEST_CONFIG.timeouts.navigation * 3,
      selectorTimeout: TEST_CONFIG.timeouts.navigation,
      selectors: SELECTORS,
    });

    // Wait for navigation to complete - either to tag module or a verification page
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation });

    if (this.page.url().includes('/login')) {
      throw new Error('Login failed - still on login page after credentials submission');
    }
  }

  async navigateToTagModule() {
    if (!this.page.url().includes('/tag')) {
      const tagButton = this.page.locator('button:has-text("Tag")').first();
      await tagButton.click({ timeout: TEST_CONFIG.timeouts.element });
      await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
      // networkidle may never fire on a data-heavy SPA — treat timeout as non-fatal
      await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {});
    }
    const newTagButton = this.page.locator(SELECTORS.newTagButton);
    await newTagButton.waitFor({ timeout: TEST_CONFIG.timeouts.navigation, state: 'visible' });
  }

  async openNewTagModal() {
    const newTagButton = this.page.locator(SELECTORS.newTagButton);
    await newTagButton.click({ timeout: TEST_CONFIG.timeouts.element });
    
    // Wait for the modal to be visible - wait for the input field to be ready
    const prefixInput = this.page.locator(SELECTORS.tagPrefixInput);
    await prefixInput.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'visible' });
    
    // Ensure the modal is actually visible and interactive
    await this.page.waitForTimeout(300);
  }

  async createTag(prefix: string, description?: string) {
    await this.openNewTagModal();
    await this.page.fill(SELECTORS.tagPrefixInput, prefix);
    if (description !== undefined) {
      await this.page.fill(SELECTORS.tagDescriptionInput, description);
    }
    
    // Wait for save button to be ready
    const saveButton = this.page.locator(SELECTORS.saveTagButton);
    await saveButton.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'visible' });
    
    // Click save
    await saveButton.click({ timeout: TEST_CONFIG.timeouts.element });
    
    // Wait for the save toast to appear (if any)
    await this.page.waitForSelector(SELECTORS.toastSaveSuccess, { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
    
    // Wait for the modal to close
    const modal = this.page.locator(SELECTORS.newTagModal);
    await modal.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'hidden' }).catch(() => {});
    
    // Wait for table to load
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
    
    // Give it a moment
    await this.page.waitForTimeout(500);
  }

  async closeNewTagModal() {
    // Try to find and click the close button - there might be multiple close mechanisms
    const closeButton = this.page.locator(SELECTORS.closeModalButton).first();
    
    try {
      // Try clicking close button first
      if (await closeButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeButton.click({ timeout: TEST_CONFIG.timeouts.element });
      } else {
        // If close button not visible, click cancel instead
        const cancelButton = this.page.locator(SELECTORS.cancelTagButton);
        if (await cancelButton.isVisible({ timeout: 2000 }).catch(() => false)) {
          await cancelButton.click({ timeout: TEST_CONFIG.timeouts.element });
        }
      }
    } catch (e) {
      // If click fails, try cancel button
      const cancelButton = this.page.locator(SELECTORS.cancelTagButton);
      await cancelButton.click({ timeout: TEST_CONFIG.timeouts.element });
    }
    
    // Wait for modal to disappear
    const modal = this.page.locator(SELECTORS.newTagModal);
    await modal.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'hidden' }).catch(() => {});
  }

  async applyFilter(selector: string, value: string) {
    // Wait a moment for the page to settle after any previous action
    await this.page.waitForTimeout(300);
    
    // Try to find the field using the provided selector
    let field = this.page.locator(selector);
    
    // If it's the generic filter selector, try to use the first available
    if (selector.includes('input[placeholder=')) {
      field = field.first();
    }
    
    // Wait for the field to be visible
    try {
      await field.waitFor({ timeout: 5000, state: 'visible' });
    } catch (e) {
      // If field not found, try alternative approach - find by table context
      const table = this.page.locator('table');
      if (await table.count() > 0) {
        field = table.locator('input[placeholder="Filter..."]').first();
        await field.waitFor({ timeout: 5000, state: 'visible' });
      }
    }
    
    // Clear any existing value
    await field.fill('');
    
    // Fill the filter value
    await field.fill(value);
    
    // Wait a moment for filter to apply
    await this.page.waitForTimeout(500);
    
    // Wait for the table to update based on filter
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
    
    // Give the filter a moment to apply
    await this.page.waitForTimeout(300);
  }

  async resetFilters() {
    // Clear the filter inputs directly
    const prefixInput = this.page.locator(SELECTORS.tagPrefixFilter).first();
    if (await prefixInput.count() > 0) {
      await prefixInput.fill('');
    }
    const descriptionInput = this.page.locator(SELECTORS.tagDescriptionFilter).first();
    if (await descriptionInput.count() > 0) {
      await descriptionInput.fill('');
    }
    // Also click the Reset Filters button as backup
    const resetButton = this.page.locator(SELECTORS.resetFiltersButton);
    if (await resetButton.count() > 0) {
      await resetButton.click();
    }
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action });
  }

  async getRecordCount(): Promise<number> {
    const countLabel = await this.page.locator(SELECTORS.totalRecordsCount).first().innerText().catch(() => '0 records');
    const value = countLabel.match(/(\d+)/);
    if (value) {
      return Number(value[1]);
    }
    return await this.page.locator(SELECTORS.tagTableRows).count();
  }

  async findRowByPrefix(prefix: string) {
    // Apply filter to ensure the tag is visible
    await this.applyFilter(SELECTORS.tagPrefixFilter, prefix);

    // Use tr > td selector. The filter uses has-text() instead of text-is() to match
    // text in nested elements (since the text may be in a child div).
    const row = this.page.locator('table tbody tr').filter({
      has: this.page.locator(`td:has-text("${escapeForTextMatch(prefix)}")`),
    }).first();
    return row;
  }

  async deleteTagByPrefix(prefix: string) {
    // Apply filter to ensure the tag is visible
    await this.applyFilter(SELECTORS.tagPrefixFilter, prefix);

    // Wait for the row to appear (max 5 seconds)
    // Use has-text() instead of text-is() to match text in nested elements
    let row = this.page.locator('table tbody tr').filter({
      has: this.page.locator(`td:has-text("${escapeForTextMatch(prefix)}")`),
    }).first();
    
    try {
      await row.waitFor({ timeout: 5000, state: 'visible' });
    } catch (e) {
      // Row not found, check if it exists at all
      const rowCount = await row.count();
      if (rowCount === 0) {
        // Tag doesn't exist, silently return
        return;
      }
    }
    
    // Scroll row into view
    await row.scrollIntoViewIfNeeded();
    
    // Find and click the delete button in the row
    const deleteButton = row.locator(SELECTORS.deleteActionIcon).first();
    
    try {
      await deleteButton.click({ timeout: TEST_CONFIG.timeouts.element });
    } catch (e) {
      // If click fails, try to force click
      await deleteButton.click({ force: true });
    }
    
    // Wait for delete confirmation modal
    await this.page.waitForSelector(SELECTORS.deleteModal, { timeout: TEST_CONFIG.timeouts.element });
    
    // Verify the modal displays the correct tag prefix
    const modalPrefixText = await this.page.locator(SELECTORS.deleteModalPrefix).innerText();
    expect(modalPrefixText).toContain(prefix);
    
    // Click the Delete button in the modal
    const confirmDeleteButton = this.page.locator(SELECTORS.deleteConfirmButton);
    await confirmDeleteButton.click();
    
    // Wait for success toast
    await this.page.waitForSelector(SELECTORS.toastSuccess, { timeout: TEST_CONFIG.timeouts.action });
    expect(await this.page.locator(SELECTORS.toastSuccess).innerText()).toContain('Tag deleted successfully');
    
    // Wait a bit for the row to disappear
    await this.page.waitForTimeout(300);
  }

  async deleteTagIfExistsByPrefix(prefix: string) {
    // Try to find and delete the tag if it exists
    try {
      // Use has-text() instead of text-is() to match text in nested elements
      const row = this.page.locator('table tbody tr').filter({
        has: this.page.locator(`td:has-text("${escapeForTextMatch(prefix)}")`),
      }).first();
      const rowCount = await row.count();

      if (rowCount === 0) {
        return;
      }

      // The app confirms delete via an in-page modal, not a native browser
      // dialog — this must match deleteTagByPrefix's actual confirm flow.
      const deleteButton = row.locator(SELECTORS.deleteActionIcon).first();
      await deleteButton.click({ force: true });

      const deleteModal = this.page.locator(SELECTORS.deleteModal);
      const modalAppeared = await deleteModal.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'visible' })
        .then(() => true)
        .catch(() => false);
      if (modalAppeared) {
        await this.page.locator(SELECTORS.deleteConfirmButton).click();
      }

      // Wait for toast or give it time to delete
      await this.page.waitForSelector(SELECTORS.toastSuccess, { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
      await this.page.waitForTimeout(200);
    } catch (e) {
      // Silently ignore errors - tag might not exist
    }
  }
}

export class TestDataGenerator {
  static generateUniqueTagPrefix(prefix = 'AUTOTAG'): string {
    return `${prefix}-${Date.now()}`;
  }

  static generateUniqueTagDescription(prefix = 'Description'): string {
    return `${prefix} ${new Date().toISOString()}`;
  }
}
