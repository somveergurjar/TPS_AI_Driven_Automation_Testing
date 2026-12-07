import { expect, Locator, Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { ENV } from '../../config/env';
import { performLogin } from '../support/loginFlow';

// TEST_CONFIG is derived from the central config so credentials and URLs
// are never hardcoded here. Set USER_EMAIL / USER_PASSWORD in .env to override.
export const TEST_CONFIG = {
  baseUrl:           ENV.baseUrl,
  loginUrl:          ENV.loginUrl,
  documentModuleUrl: ENV.urls.document,
  credentials:       ENV.credentials,
  timeouts:          ENV.timeouts,
};

export const SELECTORS = {
  emailInput: 'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton: 'button:has-text("Continue to Verification")',
  pageHeader: 'h1:has-text("Document List")',
  totalRecordsCount: 'text=/\\d+ records?/i',
  newDocumentButton: 'button:has-text("New Document")',
  resetFiltersButton: 'button:has-text("Reset Filters")',
  applyFiltersButton: 'button:has-text("Apply")',
  documentTable: 'table',
  documentTableRows: 'table tbody tr',
  // Confirmed live: this column is labeled "Document ID" (BUG-14 in
  // Document_Module_Updation_Test_Plan.md — appears already fixed live,
  // contrary to that doc's "Confirmed" bug status; worth re-verifying there).
  documentTableHeaderTPSID: 'th:has-text("Document ID")',
  documentTableHeaderSupplierDocID: 'th:has-text("SUPPLIER DOC ID")',
  documentTableHeaderDocumentName: 'th:has-text("DOCUMENT NAME")',
  documentTableHeaderDocumentType: 'th:has-text("DOCUMENT TYPE")',
  documentTableHeaderSupplier: 'th:has-text("SUPPLIER"):not(:has-text("DOC"))',
  documentTableHeaderRevisions: 'th:has-text("REVISIONS")',
  documentTableHeaderLinkedEquipment: 'th:has-text("LINKED EQUIPMENT")',
  documentTableHeaderLinkedSpares: 'th:has-text("LINKED SPARES")',
  documentTableHeaderRemarks: 'th:has-text("REMARKS")',
  documentTableHeaderActions: 'th:has-text("ACTIONS")',
  // Filter selectors
  tpsIdFilter: 'th:has-text("Document ID") input[placeholder="Filter..."]',
  supplierDocIdFilter: 'th:has-text("SUPPLIER DOC ID") input[placeholder="Filter..."]',
  documentNameFilter: 'th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]',
  documentTypeFilter: 'th:has-text("DOCUMENT TYPE") select',
  supplierFilter: 'th:has-text("SUPPLIER"):not(:has-text("DOC")) select',
  revisionsFilter: 'th:has-text("REVISIONS") input[placeholder="Filter..."]',
  remarksFilter: 'th:has-text("REMARKS") input[placeholder="Filter..."]',
  // Action buttons
  downloadActionIcon: 'button:has(svg.lucide-download)',
  deleteActionIcon: 'button:has(svg.lucide-trash2)',
  // Modals and dialogs
  deleteModal: 'text=/Delete Document/i',
  deleteModalConfirm: 'button:has-text("Delete")',
  deleteModalCancel: 'button:has-text("Cancel")',
  // Messages
  noResultsMessage: 'div:has(span:has-text("No documents found matching your filters"))',
  emptyStateMessage: 'div:has(span:has-text("No documents available"))',
  toastSuccess: 'text=/successfully/i',
  toastError: 'text=/error/i',
  // Pagination
  paginationNext: 'button:has-text("Next")',
  paginationPrevious: 'button:has-text("Previous")',
  paginationPage: 'button[data-page]'
};

/**
 * Selects the first real (non-placeholder) option of a native <select>, such as
 * the Identification tab's Category / Document Type fields. Their <option>
 * elements have no `value` attribute, so matching is done on option text. Real
 * options can also populate asynchronously after the <select> itself is
 * attached, so this polls for more than just the placeholder before reading.
 */
/**
 * Escapes double quotes so test data (e.g. a document name containing `"`)
 * can never break out of a `"..."`-quoted Playwright selector argument.
 */
/**
 * Exact-match locator for a table cell, safe against the app's actual markup
 * (`<td><div>text</div></td>`). `td:text-is("...")` silently matches nothing
 * here because Playwright's `:text-is()` binds to the *smallest* element
 * containing the exact text — that's the inner `<div>`, not the `<td>` — so
 * a `td:text-is()` selector can never match. An anchored-regex `hasText`
 * filter checks the `<td>`'s own full text content directly instead.
 */
export function exactCellLocator(page: Page, text: string): Locator {
  const escapedForRegex = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('td').filter({ hasText: new RegExp(`^${escapedForRegex}$`) });
}

export async function selectFirstNativeOption(select: Locator): Promise<boolean> {
  await expect
    .poll(() => select.locator('option').count(), { timeout: 5000 })
    .toBeGreaterThan(1)
    .catch(() => {});

  const options = await select.locator('option').all();
  for (const opt of options) {
    const text = (await opt.textContent()) ?? '';
    if (text.trim() !== '' && !text.toLowerCase().includes('select')) {
      await select.selectOption({ label: text.trim() });
      return true;
    }
  }
  return false;
}

export class DocumentModuleHelpers {
  constructor(private page: Page) {}

  async login() {
    await performLogin(this.page, {
      loginUrl: TEST_CONFIG.loginUrl,
      email: TEST_CONFIG.credentials.email,
      password: TEST_CONFIG.credentials.password,
      gotoTimeout: TEST_CONFIG.timeouts.navigation,
      selectorTimeout: TEST_CONFIG.timeouts.navigation,
      selectors: SELECTORS,
    });

    // Wait for the login redirect to complete — URL leaves /login
    await this.page.waitForURL(url => !url.href.includes('/login'), {
      timeout: TEST_CONFIG.timeouts.navigation,
      waitUntil: 'domcontentloaded',
    }).catch(() => {});

    // Ensure the landing page DOM is fully loaded
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
  }

  async navigateToDocumentModule() {
    // Check current URL first
    const currentUrl = this.page.url();
    console.log('Current URL after login:', currentUrl);

    if (!currentUrl.includes('/document')) {
      console.log('Not on document page, navigating directly...');
      // Navigate directly to the document module URL
      await this.page.goto(TEST_CONFIG.documentModuleUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
      
      // Wait for page to fully load
      await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
      await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {
        console.log('Network idle timeout, continuing anyway');
      });
    }
  }

  async waitForDocumentGrid() {
    await this.page.waitForSelector(SELECTORS.documentTable, { timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.action });
  }

  async applyFilter(selector: string, value: string) {
    // Wait a moment for the page to settle
    await this.page.waitForTimeout(300);

    let field = this.page.locator(selector);

    // If it's a generic filter selector, try to use the first available
    if (selector.includes('input[placeholder=')) {
      field = field.first();
    }

    // Wait for the field to be visible
    try {
      await field.waitFor({ timeout: 5000, state: 'visible' });
    } catch (e) {
      // If field not found, try alternative approach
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

    // Wait for filter to apply
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.action });
    await this.page.waitForTimeout(500);
  }

  async applySelectFilter(selector: string, value: string) {
    const select = this.page.locator(selector);
    await select.waitFor({ timeout: TEST_CONFIG.timeouts.element, state: 'visible' });
    await select.selectOption({ label: value });
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.action });
    await this.page.waitForTimeout(500);
  }

  async resetFilters() {
    // Clear all filter inputs
    const filterInputs = [
      SELECTORS.tpsIdFilter,
      SELECTORS.supplierDocIdFilter,
      SELECTORS.documentNameFilter,
      SELECTORS.revisionsFilter,
      SELECTORS.remarksFilter
    ];

    for (const selector of filterInputs) {
      try {
        const input = this.page.locator(selector).first();
        if (await input.count() > 0) {
          await input.fill('');
        }
      } catch (e) {
        // Continue if filter not found
      }
    }

    // Reset select filters
    const selectFilters = [SELECTORS.documentTypeFilter, SELECTORS.supplierFilter];
    for (const selector of selectFilters) {
      try {
        const select = this.page.locator(selector).first();
        if (await select.count() > 0) {
          await select.selectOption({ index: 0 }); // Select first option (usually empty)
        }
      } catch (e) {
        // Continue if filter not found
      }
    }

    // Click Reset Filters button as backup
    const resetButton = this.page.locator(SELECTORS.resetFiltersButton);
    if (await resetButton.count() > 0) {
      await resetButton.click();
    }

    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.action });
  }

  async getRecordCount(): Promise<number> {
    try {
      const countLabel = await this.page.locator(SELECTORS.totalRecordsCount).first().innerText().catch(() => '0 records');
      const value = countLabel.match(/(\d+)/);
      if (value) {
        return Number(value[1]);
      }
    } catch (e) {
      // Fallback to counting table rows
    }
    return await this.page.locator(SELECTORS.documentTableRows).count();
  }

  async getVisibleRowCount(): Promise<number> {
    return await this.page.locator(SELECTORS.documentTableRows).count();
  }

  async findRowByTPSId(tpsId: string) {
    // Apply filter to ensure the document is visible
    await this.applyFilter(SELECTORS.tpsIdFilter, tpsId);
    // Exact cell match rather than substring so a QA TPS ID that happens to be
    // a substring of an unrelated/production ID can never match the wrong row.
    const row = this.page.locator('table tbody tr').filter({
      has: exactCellLocator(this.page, tpsId),
    }).first();
    return row;
  }

  async clickDownloadForRow(row: Locator) {
    const downloadButton = row.locator(SELECTORS.downloadActionIcon).first();
    await downloadButton.click();
    // Wait for download to start (this is tricky to test fully in Playwright)
    await this.page.waitForTimeout(1000);
  }

  async clickDeleteForRow(row: Locator) {
    const deleteButton = row.locator(SELECTORS.deleteActionIcon).first();
    await deleteButton.click();

    // Wait for delete confirmation modal
    await this.page.waitForSelector(SELECTORS.deleteModal, { timeout: TEST_CONFIG.timeouts.element });

    // Click the Delete button in the modal
    const confirmDeleteButton = this.page.locator(SELECTORS.deleteModalConfirm);
    await confirmDeleteButton.click();

    // Wait for success toast or modal to disappear
    await this.page.waitForSelector(SELECTORS.toastSuccess, { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
    await this.page.waitForTimeout(500);
  }

  async navigateToNewDocument() {
    const newDocumentButton = this.page.locator(SELECTORS.newDocumentButton);
    await newDocumentButton.click();

    // Wait for navigation to new document page
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation });
  }

  async scrollToBottom() {
    await this.page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    await this.page.waitForTimeout(1000);
  }

  async scrollToTop() {
    await this.page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await this.page.waitForTimeout(500);
  }

  /**
   * Creates a minimal but complete document (name + category + document type +
   * provided by + one Main Document file) and navigates back to the document
   * list when done. Intended for tests that need their own test data to avoid
   * touching shared records.
   *
   * Rewritten to match the current live "Document Module Updation" form
   * (confirmed via direct DOM inspection): Category/Document Type/Provided By
   * are native <select> elements (no Supplier field shown by default — it's
   * conditional on Provided By = Supplier), and there is no pre-save
   * "Revisions" tab anymore — the Main Document is uploaded directly on the
   * Overview tab, and Revision History only appears read-only after save.
   */
  async createDocumentForTest(docName: string): Promise<void> {
    await this.navigateToNewDocument();

    const nameInput = this.page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first();
    await nameInput.fill(docName);

    const categorySelect = this.page.locator('label:has-text("Category")').first().locator('xpath=following-sibling::select[1]');
    await categorySelect.selectOption({ index: 1 });
    await this.page.waitForTimeout(300);

    const docTypeSelect = this.page.locator('label:has-text("Document Type")').first().locator('xpath=following-sibling::select[1]');
    await docTypeSelect.selectOption({ index: 1 });
    await this.page.waitForTimeout(300);

    // Scope = General avoids the Equipment/Spare-Part linking requirement,
    // keeping this helper's document creation self-contained.
    const scopeSelect = this.page.locator('label:has-text("Scope")').first().locator('xpath=following-sibling::select[1]');
    await scopeSelect.selectOption({ label: 'General' });
    await this.page.waitForTimeout(300);

    const providedBySelect = this.page.locator('label:has-text("Provided By")').first().locator('xpath=following-sibling::select[1]');
    await providedBySelect.selectOption({ label: 'TPS' });
    await this.page.waitForTimeout(300);

    // Main Document renders before Supporting Files — its file input is the first on the page.
    const fixturePdf = uniqueFixtureCopy(path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'));
    const fileInput = this.page.locator('input[type="file"]').first();
    await setFileAndAwaitDuplicateCheck(this.page, fileInput, fixturePdf);

    // Save
    const saveBtn = this.page.locator('button:has-text("Save Document")').first();
    await saveBtn.click();
    await this.page.locator(SELECTORS.toastSuccess).waitFor({ state: 'visible', timeout: 15000 });

    // Return to document list
    await this.navigateToDocumentModule();
    await this.waitForDocumentGrid();
  }

  /**
   * Filters by document name and deletes the matching record.
   * Silently no-ops if the document is not found — safe to call in finally/afterEach.
   */
  async deleteDocumentByName(docName: string): Promise<void> {
    try {
      await this.navigateToDocumentModule();
      await this.waitForDocumentGrid();
      await this.applyFilter(SELECTORS.documentNameFilter, docName);

      // Exact cell match rather than substring so cleanup can never delete an
      // unrelated/production row whose name happens to contain this QA
      // document's name as a substring.
      const row = this.page.locator('table tbody tr').filter({
        has: exactCellLocator(this.page, docName),
      }).first();
      await row.waitFor({ state: 'visible', timeout: 5000 });

      const deleteBtn = row.locator(SELECTORS.deleteActionIcon).first();
      await deleteBtn.click();
      await this.page.waitForSelector(SELECTORS.deleteModal, { timeout: TEST_CONFIG.timeouts.element });
      await this.page.locator(SELECTORS.deleteModalConfirm).click();
      await this.page.locator(SELECTORS.toastSuccess).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.action });
    } catch {
      // Document not found or already deleted — best-effort cleanup, do not throw
    }
  }
}

export class TestDataGenerator {
  static generateRandomTPSId(): string {
    return `TPS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }

  static generateRandomSupplierDocId(): string {
    return `SUP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }

  static generateRandomDocumentName(): string {
    return `Test Document ${Date.now()}`;
  }

  static generateLongString(length: number = 1000): string {
    return 'A'.repeat(length);
  }

  static generateRandomKeyword(): string {
    const keywords = ['test', 'sample', 'demo', 'example', 'draft'];
    return keywords[Math.floor(Math.random() * keywords.length)];
  }
}
/**
 * Returns a copy of a fixture file with a few unique trailing bytes, keeping the
 * original filename. The app now refuses uploads whose bytes already exist
 * (Master Documents, same project, same drawing set), so reusing the raw fixture
 * makes every run after the first fail. Filename is unchanged because several
 * tests assert on it.
 */
export function uniqueFixtureCopy(src: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tps-fixture-'));
  const dest = path.join(dir, path.basename(src));
  fs.writeFileSync(dest, Buffer.concat([fs.readFileSync(src), Buffer.from(`\n%uniq ${Date.now()}-${Math.random()}\n`)]));
  return dest;
}

/**
 * Selects a file and waits for the duplicate-content check to answer before the
 * caller clicks Save. Save clicked while that check is still in flight is
 * silently ignored by the app.
 */
export async function setFileAndAwaitDuplicateCheck(page: Page, input: Locator, file: string): Promise<void> {
  const answered = page
    .waitForResponse(r => r.url().includes('/file-duplicates/check'), { timeout: 15000 })
    .catch(() => null);
  await input.setInputFiles(file);
  await answered;
  await page.waitForTimeout(300);
}
