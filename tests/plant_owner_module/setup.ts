import { expect, Page, Locator } from '@playwright/test';
import { ENV } from '../../config/env';

// ---------------------------------------------------------------------------
// Live verification notes (2026-08-26, Super Admin, dev.liveaccess.ai):
//   - Route IS /plant-owners (config/env.ts guess was correct).
//   - Registry grid columns actually rendered: Company Name, Country,
//     Product Types Manufactured, Industry / Sector, Last Login (GMT+8),
//     Status, Active Projects, Users, Actions.
//     KNOWN GAP vs test-case doc TC_PO_002: an org-level "Last Login" column
//     IS present live (contradicts the doc's expectation that it is absent).
//   - Company Name / Active Projects / Users cells ARE rendered in blue
//     (text-blue-600), confirming the "clickable blue link" look — but the
//     actual click handler that opens the org record lives on the row-level
//     "View" action button (title="View"), not on the blue text itself.
//   - New Plant Owner form tabs are literally "Basic Information" and
//     "Address & Location" (doc says "Address" — functionally the same tab).
//   - Org detail page tabs confirmed: Overview | Users | Projects | Audit.
//   - Org's own Users tab columns confirmed: Person | Project Access |
//     Account Status | Last Sign-In | Action — matches doc exactly.
//   - Add User via the org's own Users tab locks:
//       ORGANISATION GROUP * -> "PLANT OWNER • LOCKED"
//       ORGANISATION *       -> "<COMPANY> • LOCKED"
//     matching TC_PO_013 exactly. New account defaults to "INVITATION
//     PENDING" + "T2 Master Data • No project access" (TC_PO_014).
//   - Row-level action in the org's own Users tab is a single link/button
//     labelled "Manage Access" (not "Manage Account", not "Disable Account").
//     KNOWN GAP vs TC_PO_017/021: there is no separate "Manage Account" edit
//     screen and no "Disable Account" row action found live.
//   - "Manage Access" (/manage-access) page tabs confirmed: Profile |
//     Project Access | Requests | Audit (4 tabs — a "Requests" tab now
//     exists live, unlike the 3-tab finding recorded 2026-08-20 in
//     User_Management_Module_TestCases.md; treated as ground truth for today).
//   - Profile tab on /manage-access is READ-ONLY display only: Name, Email,
//     Contact Number, Organisation, Organisation Group, Account Status, and
//     a single "Suspend Account" button. KNOWN GAP: no edit/pencil control
//     was found anywhere on this tab, so First Name/Last Name/Contact Number
//     cannot be edited live the way TC_PO_017-020 describe ("Manage Account"
//     screen with "Save Changes"). Tests for those cases assert the
//     documented/expected behavior and flag the gap rather than silently
//     testing the wrong thing.
//   - "Suspend Account" requires an explicit confirmation dialog ("Cancel" /
//     "Yes, Suspend") — this is the closest live equivalent of the
//     documented "Disable Account" control.
//   - Grant Project Access form fields confirmed: Project* (dropdown scoped
//     to the org's own linked projects), Plant Owner Profile* (Commercial &
//     Technical / Technical Only), Start Date*. No "Calculated Expiry" field
//     was observed prior to selecting a project+profile+date (matches the
//     open item noted in User_Management_Module_TestCases.md finding #4).
//   - Org's own Projects tab "Create Project" button opens the same 3-step
//     wizard (Project Details -> Externals -> User Access). The "Plant
//     Owner *" field on Step 1 shows an OPEN, unlocked dropdown
//     ("Select Plant Owner...") even when launched from inside a specific
//     Plant Owner's own Projects tab. KNOWN GAP vs TC_PO_049: contextual
//     pre-fill/lock does NOT happen live (matches the same confirmed
//     deviation already logged in User_Management_Module_TestCases.md,
//     finding #3).
//   - "Automation Testing Project" did not exist yet as of this run — must
//     be created once (see ensureAutomationTestingProject()).
// ---------------------------------------------------------------------------

export const TEST_CONFIG = {
  baseUrl:          ENV.baseUrl,
  loginUrl:         ENV.loginUrl,
  plantOwnersUrl:   ENV.urls.plantOwners,
  usersModuleUrl:   ENV.urls.users,
  projectsUrl:      `${ENV.baseUrl}/projects`,
  credentials:      ENV.credentials,
  timeouts:         ENV.timeouts,
};

export const AUTOMATION_TESTING_PROJECT = 'Automation Testing Project';

export const SELECTORS = {
  // Auth
  emailInput:    'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton:   'button:has-text("Continue to Verification")',

  // Registry page
  pageHeader:            'h1:has-text("Plant Owners"), h2:has-text("Plant Owners")',
  newPlantOwnerButton:   'button:has-text("New Plant Owner")',
  resetFiltersButton:    'button:has-text("Reset Filters")',
  registryTable:         'table',
  registryRows:          'table tbody tr',
  viewActionButton:      'button[title="View"]',
  companyNameCell:       'div.text-blue-600, div.font-semibold.text-blue-600',

  // New Plant Owner form
  basicInfoTab:      'button:has-text("Basic Information"), [role="tab"]:has-text("Basic Information")',
  addressTab:        'button:has-text("Address & Location"), [role="tab"]:has-text("Address")',
  companyNameInput:  'input[name="companyName"], input[placeholder*="Company" i]',
  statusSelect:      'select',
  savePlantOwnerBtn: 'button:has-text("Save Plant Owner")',
  saveAndAddUserBtn: 'button:has-text("Save & Add User")',
  cancelButton:      'button:has-text("Cancel")',

  // Org detail page
  orgOverviewTab:  'button:has-text("Overview")',
  orgUsersTab:     'button:has-text("Users")',
  orgProjectsTab:  'button:has-text("Projects")',
  orgAuditTab:     'button:has-text("Audit")',
  orgEditButton:   'button:has-text("Edit")',

  // Org's own Users tab
  addUserButton:      'button:has-text("Add User")',
  manageAccessButton: 'button:has-text("Manage Access")',
  resendInviteButton: 'button:has-text("Resend Invitation")',

  // Add Plant Owner User form
  firstNameInput:      'input[name="firstName"], input[placeholder*="First Name" i]',
  lastNameInput:       'input[name="lastName"], input[placeholder*="Last Name" i]',
  emailInput2:         'input[type="email"]',
  contactNumberInput:  'input[type="tel"], input[placeholder*="Contact" i]',
  tempPasswordInput:   'input[placeholder*="Temporary" i], input[name="tempPassword"]',
  createUserButton:    'button:has-text("Create User")',
  orgGroupLockedText:  'text=/PLANT OWNER\\s*•\\s*LOCKED/i',
  orgLockedText:       'text=/•\\s*LOCKED/i',
  invitationPendingText: 'text=/INVITATION PENDING/i',
  t2MasterDataText:      'text=/T2 Master Data/i',

  // Manage Access page
  manageAccessProfileTab: 'button:has-text("Profile")',
  manageAccessProjectTab: 'button:has-text("Project Access")',
  manageAccessRequestsTab:'button:has-text("Requests")',
  manageAccessAuditTab:   'button:has-text("Audit")',
  suspendAccountButton:   'button:has-text("Suspend Account")',
  confirmSuspendButton:   'button:has-text("Yes, Suspend")',
  cancelSuspendButton:    'button:has-text("Cancel")',

  // Grant Project Access
  grantProjectAccessButton: 'button:has-text("Grant Project Access")',
  projectSelect:            'select',
  startDateInput:           'input[type="date"]',
  noExpiryText:             'text=/no expiry/i',

  // Create Project wizard
  createProjectButton: 'button:has-text("Create Project")',
  projectNameInput:    'input[placeholder*="Project Name" i], input[name="projectName"]',
  plantOwnerSelect:    'select',
  continueButton:      'button:has-text("Continue")',

  // Toasts / validation
  toastSuccess:        'text=/successfully|created|saved/i',
  toastError:          'text=/error/i',
  validationRequired:  'text=/required/i',
  duplicateEmailError: 'text=/already (exists|in use)|duplicate/i',
  openAccountButton:   'button:has-text("Open Account")',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export class PlantOwnerModuleHelpers {
  constructor(private page: Page) {}

  async login() {
    await this.page.context().clearCookies();
    await this.page.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await this.page.waitForSelector(SELECTORS.emailInput, { timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.fill(SELECTORS.emailInput, TEST_CONFIG.credentials.email);
    await this.page.fill(SELECTORS.passwordInput, TEST_CONFIG.credentials.password);
    await this.page.click(SELECTORS.loginButton);
    await this.page.waitForURL(url => !url.href.includes('/login'), {
      timeout: TEST_CONFIG.timeouts.navigation,
      waitUntil: 'domcontentloaded',
    }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
  }

  async navigateToPlantOwners() {
    await this.page.goto(TEST_CONFIG.plantOwnersUrl, {
      waitUntil: 'domcontentloaded',
      timeout: TEST_CONFIG.timeouts.navigation,
    });
    await this.page.waitForSelector(SELECTORS.registryTable, { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {});
  }

  async waitForRegistryGrid() {
    await this.page.waitForSelector(SELECTORS.registryTable, { timeout: TEST_CONFIG.timeouts.navigation });
  }

  async openNewPlantOwnerForm() {
    await this.page.locator(SELECTORS.newPlantOwnerButton).click();
    await this.page.waitForTimeout(600);
  }

  /** Locates a registry row whose text contains the given company name. */
  rowByCompanyName(companyName: string): Locator {
    return this.page.locator('table tbody tr', { hasText: companyName }).first();
  }

  /** Opens an existing org's detail page via the row-level View action. */
  async openOrgByCompanyName(companyName: string) {
    await this.navigateToPlantOwners();
    await this.waitForRegistryGrid();
    const row = this.rowByCompanyName(companyName);
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await row.locator(SELECTORS.viewActionButton).first().click();
    await this.page.waitForTimeout(1000);
  }

  async openOrgUsersTab() {
    await this.page.locator(SELECTORS.orgUsersTab).last().click();
    await this.page.waitForTimeout(800);
  }

  async openOrgProjectsTab() {
    await this.page.locator(SELECTORS.orgProjectsTab).last().click();
    await this.page.waitForTimeout(800);
  }

  async openOrgOverviewTab() {
    await this.page.locator(SELECTORS.orgOverviewTab).last().click();
    await this.page.waitForTimeout(800);
  }

  async openOrgAuditTab() {
    await this.page.locator(SELECTORS.orgAuditTab).last().click();
    await this.page.waitForTimeout(800);
  }

  /**
   * Fills the Basic Information tab of the New Plant Owner form.
   *
   * Live DOM confirmed (2026-08-26): Company Name is a plain
   * `input[type="text"]`; Industry/Sector is a `<textarea placeholder="Type
   * to search or add new...">` that shows a suggestion popup
   * (`div.absolute.z-50`) after typing; Product Types Manufactured is a
   * `<div class="cursor-pointer">-- Select --</div>` that opens a
   * checkbox-style multi-select popup listing plain-text options
   * (COOKIES, DAIRY PRODCUTS, DRINK, FOOD, HARD DRINK, SOFT DRINKS, WATER)
   * as clickable `<button>` rows when clicked.
   */
  async fillBasicInformation(companyName: string, industryQuery = 'FOOD', productType = 'COOKIES') {
    const companyNameInput = this.page.locator('input[type="text"]:not([disabled]):not([readonly])').first();
    await companyNameInput.fill(companyName);

    // Status select — choose ACTIVE if not already defaulted
    const statusSelect = this.page.locator('select').first();
    if ((await statusSelect.count()) > 0) {
      await statusSelect.selectOption({ label: 'ACTIVE' }).catch(() => {});
    }

    await this.selectIndustrySector(industryQuery);
    await this.selectProductType(productType);
  }

  /** Types into the Industry/Sector textarea and picks the first matching suggestion. */
  async selectIndustrySector(query: string): Promise<boolean> {
    const textarea = this.page.locator('textarea[placeholder*="Type to search" i]').first();
    if ((await textarea.count()) === 0) return false;
    await textarea.click();
    await textarea.fill(query);
    await this.page.waitForTimeout(600);
    const suggestion = this.page.locator(`div.absolute.z-50 >> text=/${query}/i`).first();
    if ((await suggestion.count()) > 0) {
      await suggestion.click();
      await this.page.waitForTimeout(300);
      return true;
    }
    // No matching suggestion — leave the typed value in place (list-maintenance
    // "add new" affordance case, see TC_PO_032).
    return false;
  }

  /** Opens the Product Types Manufactured multi-select popup and clicks the given option(s). */
  async selectProductType(...productTypes: string[]): Promise<boolean> {
    // The trigger div sits immediately after the "Product Types Manufactured"
    // label, whether it currently reads "-- Select --" (new form) or already
    // shows selected values (edit mode) — locate it structurally rather than
    // by its placeholder text so both cases work.
    const label = this.page.locator('label', { hasText: 'Product Types Manufactured' }).first();
    let opener = label.locator('xpath=following-sibling::div[contains(@class,"cursor-pointer")][1]');
    if ((await opener.count()) === 0) {
      opener = this.page.locator('div.cursor-pointer', { hasText: '-- Select --' }).first();
    }
    if ((await opener.count()) === 0) return false;
    await opener.click({ force: true });
    await this.page.waitForTimeout(500);

    let pickedAny = false;
    for (const pt of productTypes) {
      const option = this.page.locator(`button:has-text("${pt}")`).first();
      if ((await option.count()) > 0) {
        await option.click({ force: true });
        await this.page.waitForTimeout(200);
        pickedAny = true;
      }
    }
    await this.page.keyboard.press('Escape').catch(() => {});
    await this.page.waitForTimeout(200);
    return pickedAny;
  }

  /**
   * @deprecated kept for backward compatibility with earlier drafts of this
   * helper — prefer selectIndustrySector()/selectProductType() directly.
   * Clicks the nth editable combobox-style input and selects its first suggestion.
   */
  async pickFirstComboboxOption(nth: number): Promise<boolean> {
    if (nth === 1) return this.selectIndustrySector('FOOD');
    if (nth === 2) return this.selectProductType('COOKIES');
    const inputs = this.page.locator('input[type="text"]:not([disabled]):not([readonly]), [role="combobox"]');
    if ((await inputs.count()) <= nth) return false;
    const el = inputs.nth(nth);
    await el.click();
    await this.page.waitForTimeout(400);
    for (const sel of ['[role="option"]', '[cmdk-item]', 'li[role="option"]', '[role="listbox"] > div', 'div.absolute.z-50 > div']) {
      const opt = this.page.locator(sel).first();
      if ((await opt.count()) > 0 && (await opt.isVisible().catch(() => false))) {
        await opt.click();
        await this.page.waitForTimeout(300);
        return true;
      }
    }
    return false;
  }

  async switchToAddressTab() {
    await this.page.locator(SELECTORS.addressTab).click();
    await this.page.waitForTimeout(400);
  }

  async fillAddressFields(addr: { line1?: string; line2?: string; city?: string; state?: string; postal?: string }) {
    const textInputs = this.page.locator('input[type="text"]:not([disabled]):not([readonly])');
    const count = await textInputs.count();
    if (count > 0 && addr.line1) await textInputs.nth(0).fill(addr.line1);
    if (count > 1 && addr.line2) await textInputs.nth(1).fill(addr.line2);
    if (count > 2 && addr.city) await textInputs.nth(2).fill(addr.city);
    if (count > 3 && addr.state) await textInputs.nth(3).fill(addr.state);
    if (count > 4 && addr.postal) await textInputs.nth(4).fill(addr.postal);
  }

  async saveNewPlantOwner() {
    await this.page.locator(SELECTORS.savePlantOwnerBtn).click();
    await this.page.waitForTimeout(1000);
  }

  async saveAndAddUser() {
    await this.page.locator(SELECTORS.saveAndAddUserBtn).click();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Creates a Plant Owner organisation with the given name (best-effort
   * idempotent — call ensureOrgExists first if you want to skip re-creation).
   */
  async createPlantOwnerOrg(companyName: string, chainToAddUser = false): Promise<void> {
    await this.navigateToPlantOwners();
    await this.waitForRegistryGrid();
    await this.openNewPlantOwnerForm();
    await this.fillBasicInformation(companyName);
    await this.switchToAddressTab();
    await this.fillAddressFields({ line1: '1 Automation Way', city: 'Testville', state: 'TS', postal: '00000' });
    if (chainToAddUser) {
      await this.saveAndAddUser();
    } else {
      await this.saveNewPlantOwner();
    }
  }

  /** Returns true if an org with this exact company name already exists in the registry. */
  async orgExists(companyName: string): Promise<boolean> {
    await this.navigateToPlantOwners();
    await this.waitForRegistryGrid();
    return (await this.rowByCompanyName(companyName).count()) > 0;
  }

  /** Creates the org only if it doesn't already exist (safe to call repeatedly). */
  async ensureOrgExists(companyName: string): Promise<void> {
    if (await this.orgExists(companyName)) return;
    await this.createPlantOwnerOrg(companyName);
  }

  async clickAddUserFromOrgUsersTab() {
    await this.page.locator(SELECTORS.addUserButton).first().click();
    await this.page.waitForTimeout(800);
  }

  async fillAddUserForm(user: { firstName: string; lastName: string; email: string; contactNumber?: string; tempPassword: string }) {
    await this.page.locator(SELECTORS.firstNameInput).first().fill(user.firstName);
    await this.page.locator(SELECTORS.lastNameInput).first().fill(user.lastName);
    await this.page.locator(SELECTORS.emailInput2).first().fill(user.email);
    if (user.contactNumber) {
      const contact = this.page.locator(SELECTORS.contactNumberInput).first();
      if ((await contact.count()) > 0) await contact.fill(user.contactNumber);
    }
    await this.page.locator(SELECTORS.tempPasswordInput).first().fill(user.tempPassword);
  }

  async submitCreateUser() {
    await this.page.locator(SELECTORS.createUserButton).click();
    await this.page.waitForTimeout(1200);
  }

  /**
   * Full flow: from the org's own Users tab, add a Plant Owner user and
   * return to the org's Users tab afterwards.
   */
  async addUserToOrg(companyName: string, user: { firstName: string; lastName: string; email: string; contactNumber?: string; tempPassword: string }) {
    await this.openOrgByCompanyName(companyName);
    await this.openOrgUsersTab();
    await this.clickAddUserFromOrgUsersTab();
    await this.fillAddUserForm(user);
    await this.submitCreateUser();
  }

  rowByPersonText(text: string): Locator {
    return this.page.locator('table tbody tr', { hasText: text }).first();
  }

  async openManageAccessForUser(personText: string) {
    const row = this.rowByPersonText(personText);
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await row.locator(SELECTORS.manageAccessButton).first().click();
    await this.page.waitForTimeout(1000);
  }

  async openManageAccessProfileTab() {
    await this.page.locator(SELECTORS.manageAccessProfileTab).first().click();
    await this.page.waitForTimeout(600);
  }

  async openManageAccessProjectTab() {
    await this.page.locator(SELECTORS.manageAccessProjectTab).first().click();
    await this.page.waitForTimeout(600);
  }

  /**
   * Best-effort "disable"/suspend of a test account. Never call on a
   * pre-existing record you did not create this session.
   * KNOWN GAP: the live control is named "Suspend Account", not
   * "Disable Account" as the test-case doc describes.
   */
  async suspendUserAccount(personText: string): Promise<boolean> {
    try {
      await this.openManageAccessForUser(personText);
      await this.openManageAccessProfileTab();
      const suspendBtn = this.page.locator(SELECTORS.suspendAccountButton).first();
      if ((await suspendBtn.count()) === 0) return false;
      await suspendBtn.click();
      await this.page.waitForTimeout(500);
      const confirm = this.page.locator(SELECTORS.confirmSuspendButton).first();
      if ((await confirm.count()) > 0) {
        await confirm.click();
        await this.page.waitForTimeout(1000);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async openGrantProjectAccessForm() {
    await this.openManageAccessProjectTab();
    await this.page.locator(SELECTORS.grantProjectAccessButton).click();
    await this.page.waitForTimeout(800);
  }

  async fillGrantProjectAccessForm(projectNameContains: string, profileLabel: 'Commercial & Technical' | 'Technical Only', startDate?: string) {
    const projectSelect = this.page.locator('select').first();
    if ((await projectSelect.count()) > 0) {
      const options = await projectSelect.locator('option').allTextContents();
      const match = options.find(o => o.toLowerCase().includes(projectNameContains.toLowerCase()));
      if (match) {
        await projectSelect.selectOption({ label: match });
      }
    }
    // Plant Owner Profile radio/select
    const profileRadio = this.page.locator(`text="${profileLabel}"`).first();
    if ((await profileRadio.count()) > 0) await profileRadio.click().catch(() => {});

    const dateInput = this.page.locator(SELECTORS.startDateInput).first();
    if ((await dateInput.count()) > 0) {
      const d = startDate ?? new Date().toISOString().slice(0, 10);
      await dateInput.fill(d);
    }
  }

  async submitGrantProjectAccess() {
    await this.page.locator(SELECTORS.grantProjectAccessButton).last().click();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Ensures the single shared "Automation Testing Project" exists, creating
   * it under the given Plant Owner org if not. Best-effort / non-throwing —
   * grant-related tests that depend on this project check its own
   * existence and log a KNOWN GAP + skip rather than fail hard if creation
   * could not be completed live (the 3-step wizard's Externals/User Access
   * steps were not fully mapped during exploration).
   */
  async ensureAutomationTestingProject(plantOwnerOrgName: string): Promise<boolean> {
    try {
      await this.page.goto(TEST_CONFIG.projectsUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
      await this.page.waitForTimeout(1000);
      const exists = (await this.page.locator('table tbody tr', { hasText: AUTOMATION_TESTING_PROJECT }).count()) > 0;
      if (exists) return true;

      await this.page.locator(SELECTORS.createProjectButton).first().click();
      await this.page.waitForTimeout(1000);

      // Project Name field has no confirmed placeholder — address by position
      // among editable text inputs on Step 1 (Project Number is auto-generated/
      // read-only, so the first editable text input is Project Name).
      const textInputs = this.page.locator('input[type="text"]:not([disabled]):not([readonly])');
      if ((await textInputs.count()) === 0) return false;
      await textInputs.first().fill(AUTOMATION_TESTING_PROJECT);

      const plantOwnerSelect = this.page.locator('select').first();
      if ((await plantOwnerSelect.count()) > 0) {
        await plantOwnerSelect.selectOption({ label: plantOwnerOrgName }).catch(() => {});
      }
      const stageSelect = this.page.locator('select').nth(1);
      if ((await stageSelect.count()) > 0) {
        await stageSelect.selectOption({ index: 1 }).catch(() => {});
      }

      // Step through the wizard: Project Details -> Externals -> User Access -> finish.
      for (let i = 0; i < 3; i++) {
        const continueBtn = this.page.locator(SELECTORS.continueButton).first();
        const finishBtn = this.page.locator('button:has-text("Create Project"), button:has-text("Submit"), button:has-text("Finish")').first();
        if ((await finishBtn.count()) > 0 && (await finishBtn.isVisible().catch(() => false))) {
          await finishBtn.click();
          await this.page.waitForTimeout(1000);
          break;
        }
        if ((await continueBtn.count()) > 0 && (await continueBtn.isVisible().catch(() => false))) {
          await continueBtn.click();
          await this.page.waitForTimeout(800);
        } else {
          break;
        }
      }

      await this.page.goto(TEST_CONFIG.projectsUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
      await this.page.waitForTimeout(1000);
      return (await this.page.locator('table tbody tr', { hasText: AUTOMATION_TESTING_PROJECT }).count()) > 0;
    } catch {
      return false;
    }
  }
}

// ---------------------------------------------------------------------------
// Test data generator
// ---------------------------------------------------------------------------
export class TestDataGenerator {
  static generateOrgName(functionName: string): string {
    return `Automation Testing ${functionName} ${Date.now()}`;
  }

  static generateUserEmail(prefix = 'po.user'): string {
    return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 9999)}@automationtesting.test`;
  }

  static generateTempPassword(): string {
    return `AutoTest@${Math.floor(Math.random() * 999999)}`;
  }

  static generateLongString(length = 150): string {
    return 'A'.repeat(length);
  }

  static generateSpecialCharsCompanyName(): string {
    return `O'Brien & Sons — Ltd. ${Date.now()}`;
  }

  static generateSpecialCharsFirstName(): string {
    return `Renée-José`;
  }
}
