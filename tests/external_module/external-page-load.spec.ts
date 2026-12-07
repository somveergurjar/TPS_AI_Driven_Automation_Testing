// spec: tests/external_module/External_Module_TestCases.md (Section 1 — Page Load & UI Structure)
// seed: tests/external_module/setup.ts

import { test, expect } from '@playwright/test';
import { ExternalModuleHelpers, SELECTORS } from './setup';

test.describe('External Module - Page Load & UI Structure', { tag: ['@regression', '@external'] }, () => {
  let helper: ExternalModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new ExternalModuleHelpers(page);
    await helper.login();
    await helper.navigateToExternalsModule();
  });

  // TC_EXT_001
  test('TC_EXT_001 – Verify External Registry Page Loads Successfully', { tag: '@smoke' }, async ({ page }) => {
    await expect(page.locator(SELECTORS.pageHeader)).toBeVisible();
    await expect(page.locator(SELECTORS.externalsTable)).toBeVisible();
    // No blank screen: at least the header row is present, no crash text.
    const bodyText = await page.evaluate(() => document.body.innerText);
    expect(bodyText.length).toBeGreaterThan(50);
  });

  // TC_EXT_002
  test('TC_EXT_002 – Verify External Registry Grid Columns and Filters', { tag: '@smoke' }, async ({ page }) => {
    await expect(page.locator(SELECTORS.colOrganisation)).toBeVisible();
    await expect(page.locator(SELECTORS.colOrgRole)).toBeVisible();
    await expect(page.locator(SELECTORS.colProjects)).toBeVisible();
    await expect(page.locator(SELECTORS.colUsers)).toBeVisible();
    await expect(page.locator(SELECTORS.colStatus)).toBeVisible();

    // Organisation is rendered as a clickable/blue-styled cell (cursor-pointer on td).
    const firstOrgCell = page.locator('table tbody tr td').first();
    await expect(firstOrgCell).toHaveClass(/cursor-pointer/);

    // Filters for Organisation Role, Status, and Organisation are present (client feedback tracker item 3b).
    await expect(page.locator(SELECTORS.organisationFilter)).toBeVisible();
    await expect(page.locator(SELECTORS.orgRoleFilter)).toBeVisible();
    await expect(page.locator(SELECTORS.statusFilter)).toBeVisible();
  });

  // TC_EXT_003
  test('TC_EXT_003 – Verify "Add External" Button Opens the Registration Form', { tag: '@smoke' }, async ({ page }) => {
    await helper.openAddExternalModal();
    await expect(page.locator(SELECTORS.addExternalModalHeading)).toBeVisible();
    await expect(page.locator('label:has-text("Company Name")')).toBeVisible();
    await expect(page.locator('label:has-text("Organisation Role")')).toBeVisible();
    await expect(page.locator('label:has-text("Status")')).toBeVisible();

    // Close without saving
    await page.locator(SELECTORS.modalCancelButton).first().click();
  });

  // TC_EXT_004
  test('TC_EXT_004 – Verify an External Organisation\'s Own Page Shows Overview / Users / Projects / Audit Tabs', { tag: '@smoke' }, async ({ page }) => {
    // Open any existing organisation record (first row).
    const firstRow = page.locator(SELECTORS.externalsTableRows).first();
    await firstRow.locator('td').first().click();
    await page.waitForTimeout(700);

    await expect(page.locator(SELECTORS.orgTabOverview)).toBeVisible();
    await expect(page.locator(SELECTORS.orgTabUsers)).toBeVisible();
    await expect(page.locator(SELECTORS.orgTabProjects)).toBeVisible();
    await expect(page.locator(SELECTORS.orgTabAudit)).toBeVisible();

    // Each tab loads its content without error — spot check Users and Projects.
    await helper.goToOrgTab('Users');
    await expect(page.locator('body')).not.toContainText(/error|exception/i);

    await helper.goToOrgTab('Projects');
    await expect(page.locator('body')).not.toContainText(/error|exception/i);

    await helper.goToOrgTab('Audit');
    await expect(page.locator('body')).not.toContainText(/error|exception/i);

    await helper.goToOrgTab('Overview');
    await expect(page.locator(SELECTORS.overviewCompanyNameValue)).toBeVisible();
  });
});
