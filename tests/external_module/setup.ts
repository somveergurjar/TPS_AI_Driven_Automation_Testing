import { expect, Locator, Page } from '@playwright/test';
import { ENV } from '../../config/env';

export const TEST_CONFIG = {
  baseUrl:          ENV.baseUrl,
  loginUrl:         ENV.loginUrl,
  externalsUrl:     ENV.urls.externals,
  usersUrl:         ENV.urls.users,
  projectsUrl:      `${ENV.baseUrl}/projects`,
  credentials:      ENV.credentials,
  timeouts:         ENV.timeouts,
};

// Password assigned to users created by the suite; derived from the .env login password, never hard-coded.
export const TEMP_PASSWORD = `${ENV.credentials.password}!`;

// Fixed naming conventions per External_Module_TestCases.md "Test Data & Environment Rules".
export const NAMES = {
  project:        'Automation Testing Project',
  crudOrg:        'Automation Testing External CRUD',
  negativeOrg:    'Automation Testing External Negative',
  disableFlowOrg: 'Automation Testing External Disable Flow',
};

// ─────────────────────────────────────────────────────────────────────────────
// Selectors — confirmed against the live dev.liveaccess.ai build.
// ─────────────────────────────────────────────────────────────────────────────
export const SELECTORS = {
  // Auth
  emailInput:    'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton:   'button:has-text("Continue to Verification")',

  // Externals registry page
  // Two <h1>s share the text "Externals" — a hidden top-bar title and the
  // visible in-panel heading (with the handshake icon). Scope to :visible.
  pageHeader:         'h1:has-text("Externals"):visible',
  recordCountText:    'text=/\\d+ records?/i',
  addExternalButton:  'button:has-text("Add External")',
  resetFiltersButton: 'button:has-text("Reset Filters")',

  externalsTable:     'table',
  externalsTableRows: 'table tbody tr',

  colOrganisation: 'th:text-is("Organisation")',
  colOrgRole:      'th:text-is("Organisation Role")',
  colProjects:     'th:text-is("Projects")',
  colUsers:        'th:text-is("Users")',
  colStatus:       'th:text-is("Status")',
  colActions:      'th:text-is("Actions")',

  // The filter row is a second <tr> whose <th> cells have no text of their own —
  // filter <input>s only exist for Organisation, Organisation Role, and Status,
  // in that left-to-right order, so address them positionally.
  organisationFilter: 'table thead tr.normal-case input >> nth=0',
  orgRoleFilter:       'table thead tr.normal-case input >> nth=1',
  statusFilter:        'table thead tr.normal-case input >> nth=2',

  rowViewAction: 'button[title="View"]',
  rowEditAction: 'button[title="Edit"]',
  rowDeleteAction: 'button[title="Delete"], button:has(svg.lucide-trash2)', // expected to NOT exist for Externals (BR: never hard-deleted)

  // Add/Edit External modal
  addExternalModalHeading: 'h2:has-text("Add External")',
  editExternalModalHeading: 'h2:has-text("Edit External")',
  companyNameInput:  'form input[type="text"]',
  organisationRoleSelect: 'form select >> nth=0',
  statusSelect:           'form select >> nth=1',
  saveExternalButton: 'button:has-text("Save External")',
  modalCancelButton:  'form button:has-text("Cancel")',
  modalCloseX:        'div:has(h2:has-text("Add External")) button:has(svg.lucide-x), div:has(h2:has-text("Edit External")) button:has(svg.lucide-x)',

  validationError: 'text=/required/i',

  // Organisation detail page (Overview / Users / Projects / Audit)
  orgDetailHeading: 'h1',
  orgTabOverview: 'button:text-is("Overview")',
  orgTabUsers:    'button:text-is("Users")',
  orgTabProjects: 'button:text-is("Projects")',
  orgTabAudit:    'button:text-is("Audit")',

  overviewCompanyNameValue: 'text=/Company Name/i',

  // Org-scoped Users tab
  orgUsersHeading: 'h3:has-text("Users"), h1:has-text("Users")',
  orgAddUserButton: 'button:has-text("Add User")',
  orgUsersTableRows: 'table tbody tr',
  manageAccessLink: 'text=/Manage Access/i',

  // Add External User form
  addUserHeading: 'h1:has-text("Add External User")',
  identityCard: 'div:has(h3:has-text("Identity"))',
  firstNameInput: 'input[type="text"]',      // scoped via .nth(0) within identity card
  lastNameInput:  'input[type="text"]',      // .nth(1)
  emailInputForm: 'input[type="email"]',
  contactNumberInput: 'input[type="tel"]',
  tempPasswordInput:  'input[type="password"]',
  createUserButton:   'button:has-text("Create User")',
  cancelButton:       'button:has-text("Cancel")',

  orgGroupLockedText:  'text=/External\\s*•\\s*locked/i',
  orgRoleInheritedLabel: 'label:has-text("Organisation Role")',
  globalSearchSummary: 'text=/T1 Master Data\\s*•\\s*No project access/i',

  // Manage Access page (/manage-access)
  manageAccessTabProfile:        'button:text-is("Profile")',
  manageAccessTabProjectAccess:  'button:text-is("Project Access")',
  manageAccessTabRequests:       'button:text-is("Requests")',
  manageAccessTabAudit:          'button:text-is("Audit")',

  profileAccountStatusValue: 'text=/Account Status/i',
  suspendAccountButton: 'button:has-text("Suspend Account")',
  disableAccountButton: 'button:has-text("Disable Account")', // KNOWN GAP candidate — verified live per user below
  reactivateAccountButton: 'button:has-text("Reactivate"), button:has-text("Activate")',

  grantProjectAccessButton: 'button:has-text("Grant Project Access")',
  grantProjectSelect: 'h3:has-text("Grant Project Access") ~ div select, form select, select',
  grantStartDateInput: 'input[placeholder="mm-dd-yyyy"]',
  grantSubmitButton: 'button:has-text("Grant Project Access")', // same label reused for submit inside the form
  grantCancelButton: 'button:has-text("Cancel")',
  calculatedExpiryText: 'text=/Calculated Expiry/i',

  projectAccessTableRows: 'table tbody tr',

  // Toasts
  toastSuccess: 'text=/successfully|created|saved|updated/i',
  toastError:   'text=/error|failed/i',

  // Global Users module
  usersTabPlantOwners: 'button:text-is("Plant Owners"), [role="tab"]:text-is("Plant Owners")',
  usersTabExternals:   'button:text-is("Externals"), [role="tab"]:text-is("Externals")',
  usersTabTPS:         'button:text-is("TPS"), [role="tab"]:text-is("TPS")',

  // Create Project wizard
  createProjectButton: 'button:has-text("Create Project")',
  projectNameInput: 'input[placeholder*="Upgrade Line" i], input[placeholder*="e.g." i]',
  plantOwnerSelect: 'select:has(option:has-text("Select Plant Owner"))',
  stageSelect: 'select:has(option:has-text("Draft"))',
  continueButton: 'button:has-text("Continue")',
  wizardStepExternals: 'text=/Externals/i',
  eligibleOrgRoleSelect: 'select',
  linkedExternalsSection: 'text=/Linked Externals/i',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export class ExternalModuleHelpers {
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

  async navigateToExternalsModule() {
    await this.page.goto(TEST_CONFIG.externalsUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForSelector(SELECTORS.addExternalButton, { timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {});
  }

  async navigateToGlobalUsersModule() {
    await this.page.goto(TEST_CONFIG.usersUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {});
  }

  async goToGlobalUsersExternalsTab() {
    await this.navigateToGlobalUsersModule();
    await this.page.locator(SELECTORS.usersTabExternals).first().click();
    await this.page.waitForTimeout(500);
  }

  // ── Add External (organisation) ─────────────────────────────────────────
  async openAddExternalModal() {
    await this.page.locator(SELECTORS.addExternalButton).click();
    await this.page.locator(SELECTORS.addExternalModalHeading).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
  }

  async fillAddExternalForm(companyName: string, role?: string, status?: 'Active' | 'Inactive') {
    await this.page.locator(SELECTORS.companyNameInput).first().fill(companyName);
    if (role) {
      await this.page.locator(SELECTORS.organisationRoleSelect).selectOption({ label: role }).catch(() => {});
    }
    if (status) {
      await this.page.locator(SELECTORS.statusSelect).selectOption({ label: status }).catch(() => {});
    }
  }

  async saveExternal() {
    await this.page.locator(SELECTORS.saveExternalButton).click();
    await this.page.waitForTimeout(800);
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
  }

  /** Creates a dedicated test External organisation (or reuses it if it already exists) and returns its name. */
  async ensureExternalOrg(name: string, role = 'Automation'): Promise<string> {
    await this.navigateToExternalsModule();
    const existing = this.page.locator(`table tbody tr:has-text("${name}")`).first();
    if ((await existing.count()) > 0) {
      return name;
    }
    await this.openAddExternalModal();
    await this.fillAddExternalForm(name, role, 'Active');
    await this.saveExternal();
    return name;
  }

  async openOrgByName(name: string) {
    await this.navigateToExternalsModule();
    await this.page.locator(`table tbody tr:has-text("${name}")`).first().locator('td').first().click();
    await this.page.waitForTimeout(700);
  }

  async goToOrgTab(tab: 'Overview' | 'Users' | 'Projects' | 'Audit') {
    await this.page.locator(`button:text-is("${tab}")`).first().click();
    await this.page.waitForTimeout(500);
  }

  // ── Add External User ────────────────────────────────────────────────────
  async openAddUserFromOrgUsersTab() {
    await this.page.locator(SELECTORS.orgAddUserButton).first().click();
    await this.page.locator(SELECTORS.createUserButton).waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.navigation });
  }

  async fillAddUserForm(opts: { firstName: string; lastName: string; email: string; contactNumber?: string; tempPassword: string }) {
    const textInputs = this.page.locator('input[type="text"]:not([disabled])');
    await textInputs.nth(0).fill(opts.firstName);
    await textInputs.nth(1).fill(opts.lastName);
    await this.page.locator(SELECTORS.emailInputForm).fill(opts.email);
    if (opts.contactNumber) {
      await this.page.locator(SELECTORS.contactNumberInput).fill(opts.contactNumber).catch(() => {});
    }
    await this.page.locator(SELECTORS.tempPasswordInput).fill(opts.tempPassword);
  }

  async submitCreateUser() {
    await this.page.locator(SELECTORS.createUserButton).click();
    await this.page.waitForTimeout(1000);
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
  }

  /**
   * Full flow: navigate to org, open its Users tab, Add User, fill + submit.
   * Returns the created user's identity so callers can log in as them / clean up.
   */
  async createExternalUser(orgName: string, seed: string, tempPassword = TEMP_PASSWORD): Promise<{ firstName: string; lastName: string; email: string }> {
    const stamp = Date.now();
    const firstName = `AutoTest${seed}`;
    const lastName = `User${stamp}`;
    const email = `autotest.external.${seed.toLowerCase()}.${stamp}@qa-test.example.com`;

    await this.openOrgByName(orgName);
    await this.goToOrgTab('Users');
    await this.openAddUserFromOrgUsersTab();
    await this.fillAddUserForm({ firstName, lastName, email, contactNumber: '81234567', tempPassword });
    await this.submitCreateUser();

    return { firstName, lastName, email };
  }

  async openManageAccessForUserByText(identifyingText: string) {
    const row = this.page.locator(`table tbody tr:has-text("${identifyingText}")`).first();
    await row.waitFor({ state: 'visible', timeout: TEST_CONFIG.timeouts.element });
    await row.getByText('Manage Access', { exact: true }).click().catch(async () => {
      await row.locator('button, a').last().click();
    });
    await this.page.waitForTimeout(900);
  }

  async goToManageAccessTab(tab: 'Profile' | 'Project Access' | 'Requests' | 'Audit') {
    await this.page.locator(`button:text-is("${tab}")`).first().click();
    await this.page.waitForTimeout(500);
  }

  // ── Grant Project Access ─────────────────────────────────────────────────
  async openGrantProjectAccessForm() {
    await this.goToManageAccessTab('Project Access');
    await this.page.locator(SELECTORS.grantProjectAccessButton).first().click();
    await this.page.waitForTimeout(700);
  }

  async fillGrantProjectAccessForm(projectName?: string, startDateMMDDYYYY?: string) {
    const select = this.page.locator('select').first();
    if (projectName && (await select.count()) > 0) {
      await select.selectOption({ label: projectName }).catch(() => {});
    }
    if (startDateMMDDYYYY) {
      const dateInput = this.page.locator(SELECTORS.grantStartDateInput).first();
      if ((await dateInput.count()) > 0) {
        await dateInput.fill(startDateMMDDYYYY);
      }
    }
  }

  async submitGrantProjectAccess() {
    // The form's submit button carries the same visible text as the trigger button;
    // scope to the one inside the form area (last one on the page after opening).
    const buttons = this.page.locator('button:has-text("Grant Project Access")');
    await buttons.last().click();
    await this.page.waitForTimeout(900);
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.action }).catch(() => {});
  }

  // ── Project (Automation Testing Project) ────────────────────────────────
  async ensureAutomationTestingProject(): Promise<string> {
    await this.page.goto(TEST_CONFIG.projectsUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForLoadState('networkidle', { timeout: TEST_CONFIG.timeouts.navigation }).catch(() => {});
    const bodyText = await this.page.evaluate(() => document.body.innerText);
    if (bodyText.includes(NAMES.project)) return NAMES.project;

    const createBtn = this.page.locator(SELECTORS.createProjectButton).first();
    if ((await createBtn.count()) === 0) return NAMES.project; // can't create — caller should handle gracefully

    await createBtn.click();
    await this.page.waitForTimeout(800);

    const nameInput = this.page.locator(SELECTORS.projectNameInput).first();
    await nameInput.fill(NAMES.project).catch(() => {});

    const ownerSelect = this.page.locator('select').first();
    if ((await ownerSelect.count()) > 0) {
      const options = await ownerSelect.locator('option').all();
      for (const opt of options) {
        const val = await opt.getAttribute('value');
        if (val && val.trim() !== '') {
          await ownerSelect.selectOption(val).catch(() => {});
          break;
        }
      }
    }

    await this.page.locator(SELECTORS.continueButton).first().click().catch(() => {});
    await this.page.waitForTimeout(800);
    // Step 2 (Externals) — skip
    await this.page.locator(SELECTORS.continueButton).first().click().catch(() => {});
    await this.page.waitForTimeout(800);
    // Step 3 (User Access) — finish
    const finishBtn = this.page.locator('button:has-text("Create Project")').first();
    if ((await finishBtn.count()) > 0) {
      await finishBtn.click().catch(() => {});
      await this.page.waitForTimeout(1200);
    }
    return NAMES.project;
  }

  // ── Cleanup — disable, never delete ─────────────────────────────────────
  /** Sets an External organisation's Status to Inactive via its row-level Edit action. Never deletes. */
  async disableExternalOrg(name: string): Promise<void> {
    try {
      await this.navigateToExternalsModule();
      const row = this.page.locator(`table tbody tr:has-text("${name}")`).first();
      if ((await row.count()) === 0) return;
      await row.locator(SELECTORS.rowEditAction).first().click();
      await this.page.waitForTimeout(600);
      const statusSelect = this.page.locator(SELECTORS.statusSelect).first();
      if ((await statusSelect.count()) > 0) {
        await statusSelect.selectOption({ label: 'Inactive' }).catch(() => {});
        await this.page.locator(SELECTORS.saveExternalButton).click().catch(() => {});
        await this.page.waitForTimeout(600);
      }
    } catch {
      // Best-effort cleanup — do not fail the test suite on cleanup issues.
    }
  }

  /** Disables (Suspend/Disable) a user account from its Manage Access → Profile tab. Never deletes. */
  async disableUserByRowText(identifyingText: string): Promise<void> {
    try {
      await this.goToGlobalUsersExternalsTab();
      await this.openManageAccessForUserByText(identifyingText);
      await this.goToManageAccessTab('Profile');
      const suspendBtn = this.page.locator(SELECTORS.suspendAccountButton).first();
      const disableBtn = this.page.locator(SELECTORS.disableAccountButton).first();
      if ((await disableBtn.count()) > 0) {
        await disableBtn.click();
      } else if ((await suspendBtn.count()) > 0) {
        await suspendBtn.click();
      } else {
        return;
      }
      await this.page.waitForTimeout(500);
      // Confirm any confirmation dialog that appears
      const confirmBtn = this.page.locator('button:has-text("Confirm"), button:has-text("Yes")').first();
      if ((await confirmBtn.count()) > 0 && (await confirmBtn.isVisible().catch(() => false))) {
        await confirmBtn.click();
        await this.page.waitForTimeout(500);
      }
    } catch {
      // Best-effort cleanup only.
    }
  }
}

// ---------------------------------------------------------------------------
// Test data generator
// ---------------------------------------------------------------------------
export class TestDataGenerator {
  static generateOrgName(seed = 'AUTO'): string {
    return `Automation Testing External ${seed} ${Date.now()}`;
  }

  static generateEmail(seed = 'auto'): string {
    return `autotest.external.${seed.toLowerCase()}.${Date.now()}@qa-test.example.com`;
  }

  static generateName(seed = 'AUTO'): string {
    return `AutoTest${seed}${Date.now()}`;
  }

  static generateLongString(length = 160, char = 'A'): string {
    return char.repeat(length);
  }

  static specialCharsName(): string {
    return `Fabrication Hub — Pte. Ltd. ${Date.now()}`;
  }

  static todayMMDDYYYY(): string {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}-${dd}-${d.getFullYear()}`;
  }
}
