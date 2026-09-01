import { Page } from '@playwright/test';
import path from 'path';
import { ENV } from '../../config/env';

// TEST_CONFIG is derived from the central config so credentials and URLs
// are never hardcoded here. Set TEST_EMAIL / TEST_PASSWORD in .env to override.
export const TEST_CONFIG = {
  baseUrl:     ENV.baseUrl,
  loginUrl:    ENV.loginUrl,
  credentials: ENV.credentials,
  tpsEngineer: ENV.tpsEngineer,
  clientAdmin: ENV.clientAdmin,
  timeouts:    ENV.timeouts,
};

// Fixed, pre-existing test bed used by the Controlled Drawings feedback
// verification pass (see user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md).
// Tests in this module ONLY read from these records or add brand-new,
// uniquely-named drawings underneath them — they never edit or delete
// anything that already exists here.
export const CONTROLLED_DRAWINGS_TEST_BED = {
  projectSearchTerm: 'CONTROL DRAWING',
  projectNumber:     '2607-01',
  // System with 2 equipment tags — used for equipment-link / multi-select cases,
  // and as the general isolated-test-drawing fixture.
  //
  // NOTE: originally pointed at 2607-01-P03. That system accumulated 50+ test
  // drawings across repeated runs and its own Drawings tab began silently
  // failing to surface newly-created rows (client-side-only filtering, no
  // pagination — the same limitation confirmed at the project level; see the
  // "50-row cap" finding in the tracker doc). Moved to P05, which also has 2
  // equipment tags (S-1-TAG 111 / S-2-TAG 111) and far less accumulated
  // clutter. If P05 also becomes heavily polluted over time, rotate again
  // rather than fighting the underlying grid limitation with locator tricks.
  systemWithTwoEquipment: {
    systemNumber:  '2607-01-P05',
    revisionLabel: '2607-01-P05-R00',
  },
  // Primary P&ID system, fully Approved/Active, R00 has no other links —
  // used for the "blank Linked To" and "no Supporting Files tab" checks.
  approvedPrimarySystem: {
    systemNumber:  '2607-01-P01',
    revisionLabel: '2607-01-P01-R00',
    drawingNumber: '2607-01-P01',
  },
  // System still Awaiting File (unapproved current revision) — used to
  // confirm "Create New Revision" stays gated/disabled.
  awaitingFileSystem: {
    systemNumber: '2607-01-P04',
  },
  // Existing drawing that is TPS-approved but Client-rejected — used for
  // the header-label consistency check (Point 21) and, via the Approval
  // Register, the click-through navigation check (Point 20).
  tpsApprovedClientRejectedDrawing: {
    drawingNumber: '2607-01-UT02',
    title:         'TEST2',
  },
  // Existing Electrical drawing, still Awaiting File — used to inspect the
  // "Manage accepted formats" control (Point 9). Never submit the Add form
  // in that modal — it edits shared, global config, not a new record.
  electricalDrawing: {
    drawingNumber: '2607-01-EL01',
  },
};

export const SELECTORS = {
  emailInput:  'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton: 'button:has-text("Continue to Verification")',
  projectSearchInput: 'input[placeholder="Search Projects..."]',
  addDrawingButton: 'button:has-text("Add Drawing")',
  drawingTitleInput: 'input[placeholder="Enter drawing title" i]',
  createDrawingButton: 'button:has-text("Create Drawing")',
  supportingFilesUploadButton: 'button:has-text("Upload Files")',
  supportingFilesCommitButton: 'button:has-text("Upload 1 File")',
  duplicateSkippedMessage: 'text=/Already added, skipped:/i',
};

export class ControlledDrawingsHelpers {
  constructor(private page: Page) {}

  async login(email = TEST_CONFIG.credentials.email, password = TEST_CONFIG.credentials.password) {
    await this.page.context().clearCookies();
    await this.page.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await this.page.fill(SELECTORS.emailInput, email);
    await this.page.fill(SELECTORS.passwordInput, password);
    await this.page.click(SELECTORS.loginButton);
    await this.page.waitForURL(url => !url.href.includes('/login'), {
      timeout: TEST_CONFIG.timeouts.navigation,
    }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
  }

  /** Navigates Projects → search → open the fixed Controlled Drawings test project. */
  async openTestProject() {
    await this.openProjectBySearchTerm(CONTROLLED_DRAWINGS_TEST_BED.projectSearchTerm);
  }

  /** Navigates Projects → search → open any project by a unique-enough search term. */
  async openProjectBySearchTerm(searchTerm: string) {
    await this.page.click('text=Projects');
    await this.page.locator(SELECTORS.projectSearchInput).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.fill(SELECTORS.projectSearchInput, searchTerm);
    await this.page.locator(`text=${searchTerm}`).first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.locator(`text=${searchTerm}`).first().click();
    await this.page.locator('text=PROJECT OVERALL').waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /** Opens the project-level "All Project Drawings" tab (read-only browsing across every system). */
  async openProjectDrawingsTab() {
    await this.page.locator('text=PROJECT OVERALL').first().click();
    await this.page.locator('[role="tab"]:has-text("Drawings"), a:has-text("Drawings"), button:has-text("Drawings")').first().click();
    await this.page.locator('text=All Project Drawings').waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /** Opens the project-level Approval Register tab (read-only). */
  async openApprovalRegisterTab() {
    await this.page.locator('text=PROJECT OVERALL').first().click();
    await this.page.locator('[role="tab"]:has-text("Approvals"), a:has-text("Approvals"), button:has-text("Approvals")').first().click();
    await this.page.locator('text=Approval Register').waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /** Expands a system by number and opens the given revision's Drawings tab. */
  async openSystemDrawingsTab(systemNumber: string, revisionLabel: string) {
    await this.page.locator(`text=${systemNumber}`).first().click();
    await this.page.locator(`text=${revisionLabel}`).first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.locator(`text=${revisionLabel}`).first().click();
    await this.page.locator('text=Drawings').first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.locator('text=Drawings').first().click();
  }

  /** Expands a system by number without opening a revision (used to inspect the "Create New Revision" link state). */
  async expandSystem(systemNumber: string) {
    await this.page.locator(`text=${systemNumber}`).first().click();
  }

  /** Opens an existing drawing directly by its drawing number, from wherever a matching cell/link is currently visible. */
  async openDrawingByDrawingNumber(drawingNumber: string) {
    await this.page.getByText(drawingNumber, { exact: true }).first().click();
    await this.page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /**
   * Creates a brand-new, uniquely-titled Component GA/3D drawing under the fixed
   * two-equipment test system, with no equipment linked (kept minimal — this
   * helper exists only to reach an editable Awaiting-File drawing for upload
   * tests, not to exercise the equipment-link flow).
   * Returns the generated title so the caller can locate the drawing afterward.
   */
  async createIsolatedTestDrawing(titlePrefix = 'AUTOMATION TEST'): Promise<string> {
    const title = `${titlePrefix} ${Date.now()}`;
    await this.page.locator(SELECTORS.addDrawingButton).first().click();
    await this.page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.fill(SELECTORS.drawingTitleInput, title);
    await this.page.locator(SELECTORS.createDrawingButton).click();
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
    return title;
  }

  /**
   * Opens the just-created drawing by its unique title from the Drawings list.
   * Filters via the Title column first — the underlying grids have no
   * pagination and can silently cap around 50 rows (confirmed finding), so
   * a plain `text=${title}` scan can miss a newly-created row once a system
   * or project has accumulated enough drawings, even though the row exists
   * and is fully functional. Filtering narrows the rendered set first.
   */
  async openDrawingByTitle(title: string) {
    const titleFilter = this.page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    if (await titleFilter.count()) {
      await titleFilter.fill(title);
      await this.page.waitForTimeout(1000);
    }
    const row = this.page.locator(`tr:has-text("${title}")`).first();
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    // The Drawing No. cell (e.g. "2607-01-GA07") is the clickable element in the
    // row — it's styled like a link but isn't a real <a>, so target it by its
    // drawing-number text pattern rather than an anchor tag.
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await this.page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /** The Supporting Files section has a `multiple` file input — always the last file input on the page. */
  async supportingFilesInput() {
    const inputs = this.page.locator('input[type="file"]');
    const count = await inputs.count();
    return inputs.nth(count - 1);
  }

  /** Issue PDF / Source File inputs, identified by their fixed `accept` attribute rather than DOM position (position shifts once a slot enters its pending-confirm state). */
  async issuePdfInput() {
    return this.page.locator('input[type="file"][accept=".pdf"]').first();
  }
  async sourceFileInput() {
    return this.page.locator('input[type="file"][accept=".stp,.step"]').first();
  }

  /**
   * Selecting a file for Issue PDF / Source File only stages it — the app
   * shows a "Confirm Upload" button that must be clicked to actually commit
   * it. Only one slot is ever mid-confirmation at a time in a straight-line
   * upload flow, so targeting the first visible "Confirm Upload" button is
   * unambiguous.
   */
  async confirmPendingFileUpload() {
    const confirmBtn = this.page.locator('button:has-text("Confirm Upload")').first();
    await confirmBtn.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await confirmBtn.click();
  }

  /** Uploads Issue PDF + Source File (Component GA/3D fixture) to whichever drawing's Overview tab is currently open, moving it to Pending TPS review. */
  async uploadIssuePdfAndSourceFile() {
    await (await this.issuePdfInput()).setInputFiles(FIXTURES.issuePdf);
    await this.page.waitForTimeout(800);
    await this.confirmPendingFileUpload();
    await this.page.waitForTimeout(1500);
    await (await this.sourceFileInput()).setInputFiles(FIXTURES.componentSourceFile);
    await this.page.waitForTimeout(800);
    await this.confirmPendingFileUpload();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Creates a brand-new Project-scope P&ID drawing linked to 2 systems
   * (P01 "FIRST_P&ID" + P02 "REPLACE_FILE_TESTING") via the project-level
   * Add Drawing modal's "Link to System" multi-select panel. Must be called
   * from the project's "All Project Drawings" tab. Returns the title.
   *
   * The system checkboxes are targeted by role+name keyed on the system's
   * NAME text (e.g. "FIRST_P&ID"), not the system NUMBER — a page-wide
   * locator on the number alone can match a same-numbered link in the
   * background drawings table, since the modal is portal-mounted and can
   * sort after those rows in DOM order (same root cause fixed earlier for
   * equipment-link flakiness).
   */
  async createIsolatedMultiSystemDrawing(titlePrefix = 'AUTOMATION MULTISYS TEST'): Promise<string> {
    const title = `${titlePrefix} ${Date.now()}`;
    await this.page.locator(SELECTORS.addDrawingButton).first().click();
    await this.page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await this.page.fill(SELECTORS.drawingTitleInput, title);

    const typeSelect = this.page.locator('select').first();
    await typeSelect.selectOption({ label: 'P&ID' });
    await this.page.waitForTimeout(500);
    const catSelect = this.page.locator('select').nth(1);
    await catSelect.selectOption({ index: 1 });
    await this.page.waitForTimeout(500);

    await this.page.getByRole('button', { name: /FIRST_P&ID/ }).click();
    await this.page.waitForTimeout(400);
    await this.page.getByRole('button', { name: /REPLACE_FILE_TESTING/ }).click();
    await this.page.waitForTimeout(400);

    await this.page.locator(SELECTORS.createDrawingButton).click();
    await this.page.locator('text=/Drawing created successfully/i').waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element }).catch(() => {});
    await this.page.waitForTimeout(1500);
    return title;
  }

  /**
   * Finds a drawing by a (partial, unique-enough) title fragment via System
   * P01's own Drawings tab rather than the project-level "All Project
   * Drawings" grid — that grid caps at 50 rows with no pagination (a
   * confirmed finding), so a drawing created after the cap becomes
   * unreachable there. P01's own tab is scoped smaller and reliably shows
   * anything linked to it.
   */
  async openDrawingViaSystemP01ByTitleFragment(titleFragment: string) {
    // Browser back-navigation is unreliable in this SPA (can land on a blank
    // page) — force a guaranteed-clean state by going to the dashboard first,
    // since clicking the sidebar "Projects" link is a no-op when that route
    // is already active (e.g. right after creating a drawing there).
    await this.page.goto(`${TEST_CONFIG.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForTimeout(1000);
    await this.openTestProject();
    await this.page.locator('text=2607-01-P01').first().click();
    await this.page.waitForTimeout(1200);
    await this.page.locator('text=2607-01-P01-R00').first().click();
    await this.page.waitForTimeout(2000);
    await this.page.locator('text=Drawings').first().click();
    await this.page.waitForTimeout(1500);
    await this.page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(titleFragment);
    await this.page.waitForTimeout(1000);
    const row = this.page.locator(`tr:has-text("${titleFragment}")`).first();
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await this.page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  /**
   * Approves a drawing via the Approval Register (the only reachable path for
   * the "Approve — TPS" control — see TC_CTRLDWG_P1718_002, a confirmed
   * finding that direct Approval Details navigation never shows this
   * control). Filters the Register by the drawing's title to isolate the row.
   */
  async approveViaApprovalRegister(title: string) {
    await this.openTestProject();
    await this.openApprovalRegisterTab();
    await this.page.locator('th:has-text("Title") input[placeholder="Filter..."]').fill(title);
    await this.page.waitForTimeout(1000);
    const row = this.page.locator(`tr:has-text("${title}")`).first();
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await row.locator('text=/REVIEW/i').first().click();
    await this.page.waitForTimeout(1500);
    const approveBtn = this.page.locator('button:has-text("Approve")').first();
    await approveBtn.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await approveBtn.click();
    await this.page.waitForTimeout(2000);
  }
}

export const FIXTURES = {
  duplicateFilenameVariantA: path.resolve(__dirname, '../../test-data/duplicate-filename-check/variant-a/DRAWING-SUPPORT.pdf'),
  duplicateFilenameVariantB: path.resolve(__dirname, '../../test-data/duplicate-filename-check/variant-b/DRAWING-SUPPORT.pdf'),
  issuePdf: path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf'),
  componentSourceFile: path.resolve(__dirname, '../../test-data/component-source-file/DRAWING-SOURCE.stp'),
};
