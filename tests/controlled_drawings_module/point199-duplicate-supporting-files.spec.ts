// spec: tests/controlled_drawings_module/CONTROLLED_DRAWINGS_LATEST_MASTER_TEST_CASES.md §6.3 FIL-16, FIL-17
// Point 199 (exact-copy upload guard) on a drawing's Supporting Files, project 2609-01 ONLY.
// Files are only selected, never committed: the "Upload N Files" button is not clicked, so no
// data is created. Uses the existing drawing 2609-01-EL02 (override with P199_DRAWING_NO).

import { test, expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loginWithRetry } from '../support/loginFlow';
import { ControlledDrawingsHelpers, SELECTORS, TEST_CONFIG } from './setup';

const DRAWING_NO = process.env.P199_DRAWING_NO ?? '2609-01-EL02';

function pdf(dir: string, name: string, tag: string): string {
  const p = path.join(dir, name);
  fs.writeFileSync(p, `%PDF-1.4\n% ${tag} ${Date.now()}-${Math.random()}\n%%EOF\n`);
  return p;
}

async function openDrawing(page: Page, h: ControlledDrawingsHelpers) {
  await loginWithRetry(page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
  await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
  await page.waitForTimeout(2500);
  await page.click('text=Projects');
  await page.locator(SELECTORS.projectSearchInput).waitFor({ state: 'visible', timeout: 60000 });
  await page.fill(SELECTORS.projectSearchInput, ENV.testProject.number);
  await page.locator(`text=${ENV.testProject.number}`).first().click();
  await page.locator('text=PROJECT OVERALL').waitFor({ state: 'visible', timeout: 60000 });
  await h.openProjectDrawingsTab();
  await page.getByText(new RegExp(`^${DRAWING_NO}$`)).first().click();
  await page.locator('text=Overview').first().waitFor({ state: 'visible' });
  await page.locator('text=Loading drawing details').waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

test.describe('Controlled Drawings: duplicate Supporting Files guard (point 199, project 2609-01)', { tag: ['@regression', '@controlled_drawings'] }, () => {
  test('FIL-16 / TC_CD199_001 – Same filename but different content is kept, with an explanatory note', async ({ page }) => {
    test.setTimeout(240000);
    const h = new ControlledDrawingsHelpers(page);
    await openDrawing(page, h);
    const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'cd199a-'));
    const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'cd199b-'));
    const a = pdf(dirA, 'SAMENAME.pdf', 'variant A');
    const b = pdf(dirB, 'SAMENAME.pdf', 'variant B with different and longer content');

    const checks: Array<{ status: number; blocked: boolean }> = [];
    page.on('response', async r => {
      if (r.url().includes('/file-duplicates/check')) checks.push({ status: r.status(), blocked: (await r.json().catch(() => ({}))).blocked });
    });
    await (await h.supportingFilesInput()).setInputFiles(a);
    await page.waitForTimeout(3000);
    await (await h.supportingFilesInput()).setInputFiles(b);
    await page.waitForTimeout(3000);

    await expect(page.getByText('Same name as a listed file, different content — both kept: SAMENAME.pdf')).toBeVisible(); // UI
    await expect(page.getByText('2 files ready to upload')).toBeVisible();
    await expect(page.locator(SELECTORS.duplicateSkippedMessage)).toHaveCount(0);   // not "Already added, skipped"
    expect(checks.length).toBeGreaterThanOrEqual(2);                                // API
    expect(checks.every(c => c.status === 200 && c.blocked === false)).toBe(true);
  });

  test('FIL-17 / TC_CD199_002 – Two files with identical bytes in one batch: the second is skipped with a pre-save warning', async ({ page }) => {
    test.setTimeout(240000);
    const h = new ControlledDrawingsHelpers(page);
    await openDrawing(page, h);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd199c-'));
    const one = pdf(dir, 'IDENT-ONE.pdf', 'identical');
    const two = path.join(dir, 'IDENT-TWO.pdf');
    fs.copyFileSync(one, two);

    await (await h.supportingFilesInput()).setInputFiles([one, two]);
    await page.waitForTimeout(4000);

    await expect(page.getByText('Exact copy already staged, skipped: IDENT-TWO.pdf (same as IDENT-ONE.pdf)')).toBeVisible();
    await expect(page.getByText('1 file ready to upload')).toBeVisible();
  });
});
