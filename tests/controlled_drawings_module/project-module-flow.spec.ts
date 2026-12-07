/**
 * Project module business flow (user-stories/Project_Module_UserStory.md,
 * test-cases/project-module/Project_Module_TestCases.md).
 * READ-ONLY: forms and dialogs are opened, validated empty and cancelled. Nothing is saved.
 * Projects: ENV.testProject (2609-01) and 2611-01 only.
 * Run: npx playwright test tests/controlled_drawings_module/project-module-flow.spec.ts --project=chromium --workers=1
 */
import { test, expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs, hasCreds, RoleName } from '../support/loginFlow';
import { rec } from '../support/scratch';

const P1 = ENV.testProject.number;
const P2 = '2611-01';
const SEARCH = 'input[placeholder="Search Projects..."]';
const TAGS = { tag: ['@regression', '@controlled_drawings'] };
const SMOKE = { tag: ['@smoke', '@regression', '@controlled_drawings'] };

const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
const text = async (p: Page) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');

async function signIn(page: Page, role: RoleName) {
  test.skip(!hasCreds(role), `no credentials for ${role}`);
  await page.setViewportSize({ width: 1600, height: 900 });
  await loginAs(page, role);
  await button(page, 'Projects').first().click();
  await expect(page.locator(SEARCH)).toBeVisible({ timeout: 60_000 });
}
async function search(page: Page, term: string) {
  await page.fill(SEARCH, term);
  await page.waitForTimeout(2500);
}
async function expand(page: Page, num: string) {
  await search(page, num);
  await page.getByText(num, { exact: true }).first().click();
  await expect(page.getByText(/\d+ EQUIPMENT/i).first()).toBeVisible({ timeout: 60_000 });
}
async function openEdit(page: Page, num: string) {
  await search(page, num);
  await expect(page.getByText(num, { exact: true }).first()).toBeVisible();
  await button(page, 'Edit Project').or(page.locator('[title="Edit Project"]')).first().click();
  await expect(page.getByPlaceholder('e.g. Upgrade Line 4')).toBeVisible({ timeout: 60_000 });
}
const tab = async (page: Page, name: string) => {
  await button(page, name).or(page.getByText(name, { exact: true })).last().click();
  await page.waitForTimeout(3000);
};

test.describe('Project module flow', () => {
  test.describe.configure({ timeout: 240_000 });

  test('PRJ-LIST list columns, search and no-match', SMOKE, async ({ page }) => {
    await signIn(page, 'superAdmin');
    for (const h of ['PROJECT', 'CLIENT', 'STAGE', 'ACTIONS']) await expect(page.getByText(new RegExp(`^${h}$`, 'i')).first()).toBeVisible();
    await expect(button(page, /create project/i).first()).toBeVisible();
    await search(page, P1);
    await expect(page.getByText(P1, { exact: true })).toHaveCount(1);
    await expect(page.getByText(P2, { exact: true })).toHaveCount(0);
    await search(page, 'zz-no-such-project');
    await expect(page.getByText(/^\d{4}-\d{2,3}$/)).toHaveCount(0);
  });

  test('PRJ-CRE create wizard: mandatory fields, stages, cancel', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await button(page, /create project/i).first().click();
    await expect(page.getByText(/Step 1 of 3/)).toBeVisible({ timeout: 30_000 });
    await expect(button(page, 'Externals').last()).toBeDisabled();
    await expect(button(page, 'User Access')).toBeDisabled();
    const stages = await page.locator('select', { has: page.locator('option', { hasText: 'In Execution' }) }).first().locator('option').allInnerTexts();
    expect(stages).toEqual(['Draft', 'Quotation', 'Won', 'In Execution', 'Closed']);
    await button(page, 'Continue').click();
    for (const m of ['Project Name is required.', 'Plant Owner is required.', 'At least one Project Engineer is required.']) await expect(page.getByText(m)).toBeVisible();
    await button(page, 'Cancel').last().click();
    await expect(page.locator(SEARCH)).toBeVisible({ timeout: 30_000 });
  });

  test('PRJ-EXP expanded project counts and Add System validation', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await expand(page, P1);
    const body = await text(page);
    expect(body).toMatch(/\d+ EQUIPMENT · \d+ DRAWINGS · \d+ DOCUMENTS/i);
    expect(body).toMatch(/TICKETS \d+ OPEN/i);
    await expect(button(page, 'New Ticket').first()).toBeVisible();
    await button(page, 'Add System').first().click();
    await expect(page.getByText('Add New System')).toBeVisible();
    await button(page, 'Create & Open').click();
    await expect(page.getByText('System Name is required.')).toBeVisible();
    await button(page, 'Cancel').last().click();
    await expect(page.getByText('Add New System')).toHaveCount(0);
  });

  test('PRJ-DET details are read-only; number and plant owner stay locked in edit', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await openEdit(page, P1);
    const name = page.getByPlaceholder('e.g. Upgrade Line 4');
    const owner = page.locator('select', { has: page.locator('option', { hasText: 'Select Plant Owner' }) }).first();
    const number = name.locator('xpath=preceding::input[1]');
    await expect(name).toBeDisabled();
    await expect(owner).toBeDisabled();
    await expect(button(page, 'Edit Project Personnel')).toBeVisible();
    await button(page, 'Edit').first().click();
    await expect(name).toBeEnabled();
    const numberLocked = await number.evaluate((e: HTMLInputElement) => e.disabled || e.readOnly);
    const ownerLocked = await owner.isDisabled();
    rec('PRJ-DET', numberLocked && ownerLocked ? 'PASS' : 'FAIL', `in edit mode: Project Number locked=${numberLocked}, Plant Owner locked=${ownerLocked}`);
    await button(page, /^cancel$/i).last().click();
    await expect(name).toBeDisabled();
    expect.soft(numberLocked, 'Project Number locked after creation').toBe(true);
    expect.soft(ownerLocked, 'Plant Owner locked after creation').toBe(true);
  });

  test('PRJ-EXT externals and user access tabs', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await openEdit(page, P1);
    await tab(page, 'Externals');
    await expect(page.getByText(/LINKED EXTERNALS \(\d+\)/i)).toBeVisible();
    await expect(button(page, 'Add External')).toBeDisabled();
    await tab(page, 'User Access');
    for (const h of ['PERSON', 'ORGANISATION', 'PROFILE / ROLE', 'ACCESS STATE', 'START / EXPIRY', 'ACTION']) await expect(page.getByText(new RegExp(`^${h}$`, 'i')).first()).toBeVisible();
    await expect(button(page, 'Reset Filters')).toBeVisible();
  });

  test('PRJ-ROL-ENG engineer: view-only project data, can manage user access', TAGS, async ({ page }) => {
    await signIn(page, 'engineer');
    await expect(button(page, /create project/i)).toHaveCount(0);
    await openEdit(page, P1);
    await expect(button(page, 'Edit')).toHaveCount(0);
    await expect(button(page, 'Edit Project Personnel')).toHaveCount(0);
    await tab(page, 'Externals');
    await expect(button(page, 'Remove')).toHaveCount(0);
    await expect(button(page, 'Add External')).toHaveCount(0);
    await tab(page, 'User Access');
    await expect(button(page, 'Grant Access').first()).toBeVisible({ timeout: 30_000 });
  });

  for (const role of ['affiliate', 'clientAdmin', 'external'] as RoleName[]) {
    test(`PRJ-ROL ${role}: granted projects only, no create actions`, TAGS, async ({ page }) => {
      await signIn(page, role);
      await expect(button(page, /create project/i)).toHaveCount(0);
      await search(page, P2);
      await expect(page.getByText(P2, { exact: true })).toHaveCount(0);
      await expand(page, P1);
      await expect(button(page, 'Add System')).toHaveCount(0);
      await expect(button(page, 'New Ticket')).toHaveCount(0);
      await expect(button(page, 'Edit Project')).toHaveCount(0);
      rec(`PRJ-ROL-${role}`, 'OBSERVE', (await text(page)).match(/\d+ EQUIPMENT · [^T]*?PENDING/i)?.[0] ?? 'counts not read');
    });
  }

  test('PRJ-REV Create New Revision is gated and its dialog can be cancelled', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await expand(page, P2);
    await page.getByText(`${P2}-P01`, { exact: true }).first().click();
    const blocked = page.getByTitle('The current revision must be TPS-approved and released before a new revision can be created.');
    await expect(blocked.first()).toBeVisible();
    await expand(page, P1);
    await page.getByText(`${P1}-P04`, { exact: true }).first().click();
    await page.getByText('Create New Revision').first().click();
    await expect(page.getByPlaceholder('Describe the changes in this revision...')).toBeVisible();
    await expect(button(page, 'Create Revision')).toBeVisible();
    await button(page, 'Cancel').last().click();
    await expect(page.getByPlaceholder('Describe the changes in this revision...')).toHaveCount(0);
  });

  // Observed 3 Dec 2026: a first revision (R00) has no "Added Equipment" tab; later revisions do.
  for (const [sys, rev, added] of [['P04', 'R00', 0], ['P02', 'R01', 1]] as const) {
    test(`PRJ-REVTABS ${sys} ${rev} system revision tabs`, TAGS, async ({ page }) => {
      await signIn(page, 'superAdmin');
      await expand(page, P1);
      await page.getByText(`${P1}-${sys}`, { exact: true }).first().click();
      await page.getByText(`${P1}-${sys}-${rev}`, { exact: true }).first().click();
      for (const t of ['Overview', 'Areas', 'Equipment', 'Deleted Equipment', 'Spare Parts', 'Documents', 'Drawings']) {
        await expect(page.getByText(t, { exact: true }).first(), t).toBeVisible({ timeout: 60_000 });
      }
      await expect(page.getByText('Added Equipment', { exact: true })).toHaveCount(added);
      await expect(button(page, /Open P&ID Drawing/)).toBeVisible();
      await expect(button(page, /Open Approval Review/)).toBeVisible();
    });
  }

  test('PRJ-OVR project overall tabs and counts match the expanded row', TAGS, async ({ page }) => {
    await signIn(page, 'superAdmin');
    await expand(page, P1);
    const counts = (await text(page)).match(/(\d+) EQUIPMENT · (\d+) DRAWINGS · (\d+) DOCUMENTS/i)!;
    await page.getByText(/project overall/i).first().click();
    await tab(page, 'Overall Equipment');
    await expect(page.getByText(/\d+ records/i)).toBeVisible({ timeout: 90_000 });
    const equipment = (await text(page)).match(/(\d+) records/i)![1];
    await expect(button(page, 'Export CSV')).toBeVisible();
    await tab(page, 'Documents');
    await expect(page.getByText(/\d+ documents/i).first()).toBeVisible({ timeout: 90_000 });
    const documents = (await text(page)).match(/(\d+) documents/i)![1];
    await expect(button(page, 'Download ZIP')).toBeDisabled();
    await tab(page, 'Drawings');
    await expect(button(page, /Add Drawing/)).toBeVisible({ timeout: 90_000 });
    await expect(button(page, 'Internal Details')).toBeVisible();
    await tab(page, 'Approvals');
    for (const c of ['All', 'Outstanding', 'Approved / Active', 'Rejected', 'Recalled']) await expect(button(page, c)).toBeVisible();
    rec('PRJ-OVR', 'OBSERVE', `row: equipment ${counts[1]}, documents ${counts[3]}; tabs: equipment ${equipment}, documents ${documents}`);
    expect.soft(equipment, 'equipment count').toBe(counts[1]);
    expect.soft(documents, 'document count').toBe(counts[3]);
  });
});
