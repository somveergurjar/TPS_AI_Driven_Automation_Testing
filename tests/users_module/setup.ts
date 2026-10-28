// spec: tests/users_module/Users_Module_TestCases.md
// Live-verified against dev.liveaccess.ai on 2026-08-26 (Super Admin account).
//
// KNOWN GAP (verified live, see report): a legacy "Edit User" modal is still
// reachable from certain row click-paths (observed via a direct row/name click
// on the Plant Owners tab). That legacy modal shows an EDITABLE "Role" dropdown,
// an EDITABLE "Company Name" org dropdown, a "Plan: TIER-1/TIER-2" dropdown, and
// a "Delete User" button — all of which directly contradict the confirmed
// business rules (org/role lock, no Tier field, Disable replaces Delete). The
// NEW "Manage Access" page (Profile | Project Access | Requests | Audit tabs,
// reached via the row's "Manage Access" / "View Profile" button) is the
// documented, spec-compliant surface and is what these tests exercise. Tests
// below intentionally use the "Manage Access" / "View Profile" action buttons,
// never the legacy row/name click, and flag the legacy modal explicitly where
// relevant (TC_USR_020, TC_USR_024, TC_USR_026, TC_USR_029, TC_USR_054).
//
// KNOWN GAP: live Account Status control on the Manage Access → Profile tab is
// labelled "Suspend Account" — no separate "Disable Account" button was found
// there. Tests treat "Suspend Account" as the in-scope status-change control for
// the Profile tab and flag the absence of a distinct "Disable Account" button
// as a gap rather than assuming the two are the same control.

import { expect, Page, Locator } from '@playwright/test';
import { ENV } from '../../config/env';

export const TEST_CONFIG = {
  baseUrl:        ENV.baseUrl,
  loginUrl:       ENV.loginUrl,
  usersModuleUrl: ENV.urls.users,
  credentials:    ENV.credentials,
  timeouts:       ENV.timeouts,
};

export const SELECTORS = {
  // Auth
  emailInput:    'input[type="email"]',
  passwordInput: 'input[type="password"]',
  loginButton:   'button:has-text("Continue to Verification")',

  // Sidebar
  sidebarUsersLink: 'a:has-text("Users"), button:has-text("Users")',

  // Users module page
  pageHeader:     'h1:has-text("Users"), h2:has-text("Users")',
  addUserButton:  'button:has-text("Add User")',
  resetFilters:   'button:has-text("Reset Filters")',

  // Tabs (Plant Owners / Externals / TPS). Scoped to the underline-tab style
  // (`border-b-2`) used by the content-area tab bar, NOT the sidebar nav —
  // several tab labels (e.g. "Plant Owners") also exist as sidebar links, and
  // an unscoped text selector's .first() can resolve to the sidebar instead.
  tab: (name: string) => `button.border-b-2:has-text("${name}"), [role="tab"]:has-text("${name}")`,

  // Table
  table:         'table',
  tableRows:     'table tbody tr',
  noResultsRow:  'text=/No .* found/i',

  // Row actions
  manageAccessBtn: 'button[title="Manage Access"]',
  viewProfileBtn:  'button[title="View Profile"]',

  // Add User form (both entry points share this shape)
  orgGroupLockedText: 'text=/locked/i',
  orgSelect:          'select',
  firstNameInput:     'input',           // positional — see helpers
  createUserBtn:      'button:has-text("Create User")',
  saveChangesBtn:      'button:has-text("Save Changes")',
  cancelBtn:           'button:has-text("Cancel")',

  // Manage Access page — same border-b-2 underline-tab style as the Users list tabs.
  manageAccessTab:      (name: string) => `button.border-b-2:has-text("${name}"), [role="tab"]:has-text("${name}")`,
  profileTab:            'button.border-b-2:has-text("Profile")',
  projectAccessTab:      'button.border-b-2:has-text("Project Access")',
  requestsTab:           'button.border-b-2:has-text("Requests")',
  auditTab:              'button.border-b-2:has-text("Audit")',
  grantProjectAccessBtn: 'button:has-text("Grant Project Access")',
  suspendAccountBtn:     'button:has-text("Suspend Account")',
  disableAccountBtn:     'button:has-text("Disable Account")',
  deleteUserBtn:         'button:has-text("Delete User")',

  // Validation / toasts
  validationRequired: 'text=/required/i',
  toastSuccess:       'text=/successfully|created|saved|updated/i',
  toastError:         'text=/error|invalid|already/i',
  openAccountBtn:     'button:has-text("Open Account")',
  disabledAccountMsg: 'text=/disabled account uses this email/i',
};

export class UsersModuleHelpers {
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

  async navigateToUsersModule() {
    if (!this.page.url().includes('/users')) {
      await this.page.goto(TEST_CONFIG.usersModuleUrl, { waitUntil: 'domcontentloaded', timeout: TEST_CONFIG.timeouts.navigation });
    }
    await this.page.waitForLoadState('domcontentloaded', { timeout: TEST_CONFIG.timeouts.navigation });
    await this.page.waitForTimeout(500);
  }

  async selectTab(name: 'Plant Owners' | 'Externals' | 'TPS') {
    await this.page.locator(SELECTORS.tab(name)).first().click();
    await this.page.waitForTimeout(600);
  }

  async openAddUser() {
    await this.page.locator(SELECTORS.addUserButton).first().click();
    await this.page.waitForTimeout(600);
  }

  /** Locates a table row containing the given text (name or email). */
  rowByText(text: string): Locator {
    return this.page.locator(`table tbody tr:has-text("${text}")`).first();
  }

  /** Opens Manage Access (org-scoped users) or View Profile (global TPS users) for a row. */
  async openManageAccessForRow(row: Locator) {
    await row.scrollIntoViewIfNeeded().catch(() => {});
    const manageBtn = row.locator(SELECTORS.manageAccessBtn);
    const viewBtn = row.locator(SELECTORS.viewProfileBtn);
    const anyActionBtn = row.locator('td:last-child button');

    // Buttons can render slightly after the row text — wait briefly for at least one.
    await anyActionBtn.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});

    if ((await manageBtn.count()) > 0) {
      await manageBtn.first().click();
    } else if ((await viewBtn.count()) > 0) {
      await viewBtn.first().click();
    } else if ((await anyActionBtn.count()) > 0) {
      await anyActionBtn.first().click();
    } else {
      throw new Error('Neither Manage Access nor View Profile button found on row');
    }
    await this.page.waitForTimeout(1000);
  }

  async getManageAccessTabNames(): Promise<string[]> {
    const candidates = ['Profile', 'Project Access', 'Requests', 'Audit'];
    const present: string[] = [];
    for (const c of candidates) {
      const tab = this.page.locator(SELECTORS.manageAccessTab(c)).first();
      if ((await tab.count()) > 0 && await tab.isVisible().catch(() => false)) present.push(c);
    }
    return present;
  }

  async openManageAccessTab(name: string) {
    await this.page.locator(SELECTORS.manageAccessTab(name)).first().click();
    await this.page.waitForTimeout(600);
  }

  /**
   * Fills the Identity & Login section of an Add User form: First Name, Last
   * Name, Email, Contact Number (optional), Temporary Password.
   */
  async fillIdentityFields(opts: { firstName: string; lastName: string; email: string; contact?: string; tempPassword: string }) {
    const textInputs = this.page.locator('input[type="text"]');
    if ((await textInputs.count()) > 0) await textInputs.nth(0).fill(opts.firstName);
    if ((await textInputs.count()) > 1) await textInputs.nth(1).fill(opts.lastName);
    await this.page.locator('input[type="email"]').first().fill(opts.email);
    if (opts.contact) {
      const tel = this.page.locator('input[type="tel"]').first();
      if ((await tel.count()) > 0) await tel.fill(opts.contact);
    }
    await this.page.locator('input[type="password"]').first().fill(opts.tempPassword);
  }

  /** Selects an organisation from the Organisation dropdown (Entry Point B). */
  async selectOrganisation(orgName: string) {
    const select = this.page.locator('select').first();
    if ((await select.count()) > 0) {
      await select.selectOption({ label: orgName }).catch(async () => {
        // fall back to partial match
        const options = await select.locator('option').allInnerTexts();
        const match = options.find(o => o.toLowerCase().includes(orgName.toLowerCase()));
        if (match) await select.selectOption({ label: match });
      });
    }
  }

  async submitCreateUser() {
    await this.page.locator(SELECTORS.createUserBtn).first().click();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Best-effort cleanup: opens Manage Access for the given row text and clicks
   * Suspend Account (documented live control) if present. Never deletes.
   * Silent no-op if the record/control cannot be found — safe for
   * afterAll/finally blocks.
   */
  async disableTestUserByText(text: string): Promise<void> {
    if (!text) return;
    try {
      await this.navigateToUsersModule();
      for (const tabName of ['Plant Owners', 'Externals', 'TPS'] as const) {
        await this.selectTab(tabName);
        const row = this.rowByText(text);
        if ((await row.count()) > 0 && (await row.isVisible().catch(() => false))) {
          await this.openManageAccessForRow(row);
          const profileTab = this.page.locator(SELECTORS.profileTab).first();
          if ((await profileTab.count()) > 0) await profileTab.click();
          await this.page.waitForTimeout(500);
          const suspendBtn = this.page.locator(SELECTORS.suspendAccountBtn).first();
          const disableBtn = this.page.locator(SELECTORS.disableAccountBtn).first();
          if ((await disableBtn.count()) > 0) {
            await disableBtn.click();
          } else if ((await suspendBtn.count()) > 0) {
            await suspendBtn.click();
          }
          await this.page.waitForTimeout(500);
          return;
        }
      }
    } catch {
      // best-effort cleanup only
    }
  }
}

export class TestDataGenerator {
  static timestamp(): string {
    return `${Date.now()}`;
  }

  /** "Automation Testing <FunctionName> <timestamp>" naming pattern. */
  static generateName(functionName: string): { firstName: string; lastName: string; fullName: string } {
    const ts = this.timestamp();
    return {
      firstName: 'Automation Testing',
      lastName: `${functionName} ${ts}`,
      fullName: `Automation Testing ${functionName} ${ts}`,
    };
  }

  static generateEmail(prefix = 'automation.testing'): string {
    return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 9999)}@qa-test.example.com`;
  }

  static generateLongString(length = 120): string {
    return 'A'.repeat(length);
  }

  static readonly tempPassword = ENV.credentials.password;
}
