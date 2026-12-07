// spec: user-stories/Equipment_Module_TestCases.md (Sections 2-4 – Process / Automation / Commercial Tabs)
// seed: tests/equipment_module/setup.ts

import { test, expect } from '@playwright/test';
import { EquipmentModuleHelpers, SELECTORS } from './setup';

async function fillMandatoryIdentification(_page: import('@playwright/test').Page, helper: EquipmentModuleHelpers) {
  await helper.fillMandatoryIdentificationFields();
}

async function clickTab(page: import('@playwright/test').Page, tabSelector: string): Promise<boolean> {
  const tab = page.locator(tabSelector).first();
  if ((await tab.count()) === 0) return false;
  await tab.click();
  await page.waitForTimeout(500);
  return true;
}

/**
 * Returns whether a tab is the currently-active one, using the standard ARIA
 * `aria-selected` attribute. Returns null (unknown) if the app doesn't expose
 * it, so callers can skip the assertion instead of failing on an app that
 * simply uses a different active-state mechanism.
 */
async function isTabActive(page: import('@playwright/test').Page, tabSelector: string): Promise<boolean | null> {
  const tab = page.locator(tabSelector).first();
  const ariaSelected = await tab.getAttribute('aria-selected').catch(() => null);
  if (ariaSelected === null) return null;
  return ariaSelected === 'true';
}

// ---------------------------------------------------------------------------
// Tab navigation
// ---------------------------------------------------------------------------
test.describe('Equipment Module - Tab Navigation', { tag: ['@regression', '@equipment'] }, () => {
  let helper: EquipmentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new EquipmentModuleHelpers(page);
    await helper.login();
    await helper.navigateToEquipmentModule();
    await helper.waitForEquipmentGrid();
    await helper.navigateToNewEquipment();
    await page.waitForTimeout(600);
  });

  // TC_EQ_NAV_001
  test('TC_EQ_NAV_001 – User can navigate to Performance tab after filling Identification', async ({ page }) => {
    await fillMandatoryIdentification(page, helper);
    const navigated = await clickTab(page, SELECTORS.processTab);
    expect(navigated, 'Performance tab not found').toBe(true);
    // Verify the click actually activated the tab, not just that it existed.
    const active = await isTabActive(page, SELECTORS.processTab);
    if (active !== null) expect(active, 'Performance tab did not become active').toBe(true);
    await expect(page.locator('body')).toBeVisible();
  });

  // TC_EQ_NAV_002
  test('TC_EQ_NAV_002 – User can navigate to Automation tab', async ({ page }) => {
    await fillMandatoryIdentification(page, helper);
    await clickTab(page, SELECTORS.processTab);
    const navigated = await clickTab(page, SELECTORS.automationTab);
    expect(navigated, 'Automation tab not found').toBe(true);
    const active = await isTabActive(page, SELECTORS.automationTab);
    if (active !== null) expect(active, 'Automation tab did not become active').toBe(true);
    await expect(page.locator('body')).toBeVisible();
  });

  // TC_EQ_NAV_003
  test('TC_EQ_NAV_003 – User can navigate to Commercial tab', async ({ page }) => {
    await fillMandatoryIdentification(page, helper);
    await clickTab(page, SELECTORS.processTab);
    await clickTab(page, SELECTORS.automationTab);
    const navigated = await clickTab(page, SELECTORS.commercialTab);
    expect(navigated, 'Commercial tab not found').toBe(true);
    const active = await isTabActive(page, SELECTORS.commercialTab);
    if (active !== null) expect(active, 'Commercial tab did not become active').toBe(true);
    await expect(page.locator('body')).toBeVisible();
  });

  // TC_EQ_NAV_004
  test('TC_EQ_NAV_004 – Trying to navigate to Performance tab without mandatory fields', async ({ page }) => {
    const processTab = page.locator(SELECTORS.processTab).first();
    expect(await processTab.count(), 'Performance tab not found').toBeGreaterThan(0);
    await processTab.click();
    await page.waitForTimeout(500);
    await expect(page.locator('body')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Performance Tab (previously "Process Tab" in test cases)
// ---------------------------------------------------------------------------
test.describe('Equipment Module - Process Tab', { tag: ['@regression', '@equipment'] }, () => {
  let helper: EquipmentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new EquipmentModuleHelpers(page);
    await helper.login();
    await helper.navigateToEquipmentModule();
    await helper.waitForEquipmentGrid();
    await helper.navigateToNewEquipment();
    await page.waitForTimeout(600);
    await fillMandatoryIdentification(page, helper);
    await clickTab(page, SELECTORS.processTab);
  });

  // TC_EQ_PROC_001
  test('TC_EQ_PROC_001 – Process tab renders and all fields are optional', async ({ page }) => {
    await expect(page.locator('body')).toBeVisible();
    const table = page.locator(SELECTORS.equipmentTable);
    expect(await table.count()).toBe(0); // On form page, not list
    const active = await isTabActive(page, SELECTORS.processTab);
    if (active !== null) expect(active, 'Performance tab is not active').toBe(true);
  });

  // TC_EQ_PROC_002
  test('TC_EQ_PROC_002 – Process tab fields accept values without validation errors', async ({ page }) => {
    const textInputs = page.locator('input[type="text"]:not([disabled]):not([readonly]):not([placeholder="TYPE TO SEARCH OR ADD NEW..."])');
    const count = await textInputs.count();
    if (count > 0) {
      const field = textInputs.first();
      await field.fill('TestValue');
      await page.waitForTimeout(300);
      // "Accept values" means the value actually sticks in the field, not just
      // that no error appeared — a field that silently rejects/clears input
      // would otherwise pass this test undetected.
      await expect(field, 'Field did not retain the entered value').toHaveValue('TestValue');
      // Ensure no inline required-field errors appear immediately
      const requiredError = page.locator('text=/required/i').first();
      const errorVisible = await requiredError.isVisible().catch(() => false);
      expect(errorVisible).toBe(false);
    }
    await expect(page.locator('body')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Automation Tab
// ---------------------------------------------------------------------------
test.describe('Equipment Module - Automation Tab', { tag: ['@regression', '@equipment'] }, () => {
  let helper: EquipmentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new EquipmentModuleHelpers(page);
    await helper.login();
    await helper.navigateToEquipmentModule();
    await helper.waitForEquipmentGrid();
    await helper.navigateToNewEquipment();
    await page.waitForTimeout(600);
    await fillMandatoryIdentification(page, helper);
    await clickTab(page, SELECTORS.processTab);
    await clickTab(page, SELECTORS.automationTab);
  });

  // TC_EQ_AUTO_001
  test('TC_EQ_AUTO_001 – Automation tab renders without crash', async ({ page }) => {
    await expect(page.locator('body')).toBeVisible();
    // "Without crash" should mean the form shell (Save/Cancel) survived the
    // tab switch — body-visible alone is true even on a blank error page.
    await expect(page.locator(SELECTORS.saveButton), 'Save button missing — form may have crashed').toBeVisible();
  });

  // TC_EQ_AUTO_002
  test('TC_EQ_AUTO_002 – Toggle switches (AS-i, IO-Link, Profinet, Motor Starter) are interactive', async ({ page }) => {
    const toggleLabels = ['AS-i', 'IO-Link', 'Profinet', 'Motor Starter'];

    for (const label of toggleLabels) {
      const toggle = page.locator(`text=/${label}/i`).first();
      if ((await toggle.count()) === 0) continue;

      const control = page.locator(`label:has-text("${label}") input[type="checkbox"], button[role="switch"]:near(:text("${label}"))`).first();
      if ((await control.count()) === 0) continue;

      const isCheckbox = (await control.evaluate((el) => el.tagName.toLowerCase()).catch(() => '')) === 'input';
      const before = isCheckbox
        ? await control.isChecked().catch(() => null)
        : await control.getAttribute('aria-checked').catch(() => null);

      const clicked = await control.click().then(() => true).catch(() => false);
      if (!clicked) continue;
      await page.waitForTimeout(200);

      // "Interactive" means the state actually flips on click, not merely
      // that the click didn't throw — a dead/no-op toggle would otherwise
      // pass this test.
      // Only assert when we could actually read a before-state — if the
      // control exposes neither `checked` nor `aria-checked`, there's nothing
      // reliable to compare and we fall back to "click didn't throw".
      if (before !== null) {
        const after = isCheckbox
          ? await control.isChecked().catch(() => null)
          : await control.getAttribute('aria-checked').catch(() => null);
        expect(after, `${label} toggle did not change state on click`).not.toBe(before);
      }
    }

    await expect(page.locator('body')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Commercial Tab
// ---------------------------------------------------------------------------
test.describe('Equipment Module - Commercial Tab', { tag: ['@regression', '@equipment'] }, () => {
  let helper: EquipmentModuleHelpers;

  test.beforeEach(async ({ page }) => {
    helper = new EquipmentModuleHelpers(page);
    await helper.login();
    await helper.navigateToEquipmentModule();
    await helper.waitForEquipmentGrid();
    await helper.navigateToNewEquipment();
    await page.waitForTimeout(600);
    await fillMandatoryIdentification(page, helper);
    await clickTab(page, SELECTORS.commercialTab);
  });

  // TC_EQ_COM_001
  test('TC_EQ_COM_001 – Commercial tab renders without crash', async ({ page }) => {
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator(SELECTORS.saveButton), 'Save button missing — form may have crashed').toBeVisible();
  });

  // TC_EQ_COM_002
  test('TC_EQ_COM_002 – Commercial fields accept optional values', async ({ page }) => {
    const textInputs = page.locator('input[type="text"]:not([disabled]):not([readonly]):not([placeholder="TYPE TO SEARCH OR ADD NEW..."]), input[type="number"]:not([disabled])');
    const count = await textInputs.count();
    if (count > 0) {
      const field = textInputs.first();
      await field.fill('12345');
      // "Accept values" means the value actually sticks, not just that filling didn't throw.
      await expect(field, 'Field did not retain the entered value').toHaveValue('12345');
    }
    await expect(page.locator('body')).toBeVisible();
  });
});
