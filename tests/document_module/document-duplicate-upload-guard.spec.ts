// spec: tests/document_module/README.md "Duplicate upload guard (point 199)"
// Covers the exact-copy upload guardrail on the Master Document form (SHA-256 of the file
// bytes checked through POST /api/file-duplicates/check) and the four retest issues:
//   1. the check must not leak internal record IDs/names to non-TPS roles
//   3. Save clicked straight after choosing a file must not be lost
//   4. identical files inside one unsaved form must be warned about
// Tests run in order and share the document created by TC_DOCDUP_001. Each run creates
// one Master Document (D00xxx) with a unique file. There is no cleanup: documents are not
// deleted by automation in this repo.

import { test, expect, Page } from '@playwright/test';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loginWithRetry } from '../support/loginFlow';

const DUP_CHECK = '/file-duplicates/check';

const NON_TPS_ROLES: Array<{ role: string; email?: string; password?: string }> = [
  { role: 'Affiliate', email: process.env.AFFILIATE_EMAIL, password: process.env.AFFILIATE_PASSWORD },
  { role: 'Client Admin', email: process.env.CLIENT_ADMIN_EMAIL, password: process.env.CLIENT_ADMIN_PASSWORD },
  { role: 'External', email: process.env.EXTERNAL_EMAIL, password: process.env.EXTERNAL_PASSWORD },
  { role: 'Plant Owner Technical', email: process.env.PO_TECH_EMAIL, password: process.env.PO_TECH_PASSWORD },
];

function uniquePdf(dir: string, name: string, tag: string): string {
  const p = path.join(dir, name);
  fs.writeFileSync(p, `%PDF-1.4\n% ${tag} ${Date.now()}-${Math.random()}\n%%EOF\n`);
  return p;
}
const sha256 = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function openNewDocumentForm(page: Page, docName: string) {
  await loginWithRetry(page, process.env.USER_EMAIL!, process.env.USER_PASSWORD!);
  await page.locator('a:has-text("Document"), button:has-text("Document")').first().click();
  await page.waitForSelector('table', { timeout: 30000 });
  await page.locator('button:has-text("New Document")').click();
  await page.locator('input[type="text"]:not([disabled])').first().fill(docName);
  const sel = (label: string) => page.locator(`label:has-text("${label}")`).first().locator('xpath=following-sibling::select[1]');
  await sel('Category').selectOption({ index: 1 });
  await sel('Document Type').selectOption({ index: 1 });
  await sel('Scope').selectOption({ label: 'General' });
  await sel('Provided By').selectOption({ label: 'TPS' });
  await page.waitForTimeout(500);
}

test.describe.serial('Document Module: duplicate upload guard (point 199)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docdup-'));
  const seedFile = uniquePdf(dir, 'DUPGUARD-SEED.pdf', 'seed');
  const seedHash = sha256(seedFile);
  let seedDocId = '';
  let seedDocName = '';

  test('TC_DOCDUP_001 – Save clicked immediately after choosing the main file is not silently ignored', async ({ page }) => {
    test.setTimeout(240000);
    seedDocName = `AUTOMATION DUPGUARD ${Date.now()}`;
    await openNewDocumentForm(page, seedDocName);

    let created: { status: number; body: string } | null = null;
    page.on('response', async r => {
      if (r.request().method() === 'POST' && /\/api\/document$/.test(r.url())) created = { status: r.status(), body: await r.text().catch(() => '') };
    });
    await page.locator('input[type="file"]').first().setInputFiles(seedFile);
    await page.locator('button:has-text("Save Document")').first().click(); // no wait for the duplicate check

    await expect.poll(() => created?.status, { timeout: 30000 }).toBe(201);   // API: document created
    seedDocId = JSON.parse(created!.body).documentId;
    expect(seedDocId).toMatch(/^D\d+/);
    await expect(page.locator('button:has-text("Save Document")')).toHaveCount(0, { timeout: 15000 }); // UI: left the form
  });

  test('TC_DOCDUP_002 – Selecting the same bytes (different filename) in a new form is blocked; TPS Super Admin sees the existing record', async ({ page }) => {
    test.setTimeout(240000);
    await openNewDocumentForm(page, `AUTOMATION DUPGUARD COPY ${Date.now()}`);
    const copy = path.join(dir, 'RENAMED-COPY.pdf');
    fs.copyFileSync(seedFile, copy);

    const answered = page.waitForResponse(r => r.url().includes(DUP_CHECK));
    await page.locator('input[type="file"]').first().setInputFiles(copy);
    const res = await answered;
    expect(res.status()).toBe(200);                                            // API
    const body = await res.json();
    expect(body.blocked).toBe(true);
    expect(body.existing.displayId).toBe(seedDocId);
    expect(body.existing.name).toBe(seedDocName);
    await expect(page.getByText(/already exists|exact copy/i).first()).toBeVisible(); // UI
  });

  for (const r of NON_TPS_ROLES) {
    test(`TC_DOCDUP_003 – ${r.role} gets a generic blocked message with no record ID or name`, async ({ page, request }) => {
      test.setTimeout(240000);
      test.skip(!r.email || !r.password, `${r.role} credentials not set in .env`);
      await loginWithRetry(page, r.email!, r.password!);
      const token = await page.evaluate(() => localStorage.getItem('authToken'));
      expect(token).toBeTruthy();
      const api = (process.env.API_URL ?? 'https://tps-api-development-bmcjbhcma3e7ecaq.southeastasia-01.azurewebsites.net') + '/api';
      const res = await request.post(api + DUP_CHECK, {
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        data: { contentHash: seedHash, scope: 'Master' },
      });
      expect(res.status()).toBe(200);                                          // API
      const body = await res.json();
      expect(body.blocked).toBe(true);
      expect(body.existing).toBeNull();                                        // no record details
      const text = JSON.stringify(body);
      expect(text).not.toContain(seedDocId);
      expect(text).not.toContain(seedDocName);
      expect(body.message).toMatch(/already exists in the system/i);
    });
  }

  test('TC_DOCDUP_004 – Two identical files in one unsaved form: warning shown, second copy skipped', async ({ page }) => {
    test.setTimeout(240000);
    await openNewDocumentForm(page, `AUTOMATION DUPGUARD ONEFORM ${Date.now()}`);
    const main = uniquePdf(dir, 'ONEFORM-MAIN.pdf', 'oneform');
    const twin = path.join(dir, 'ONEFORM-SUPPORT-COPY.pdf');
    fs.copyFileSync(main, twin);
    const inputs = page.locator('input[type="file"]');

    let answered = page.waitForResponse(r => r.url().includes(DUP_CHECK)).catch(() => null);
    await inputs.first().setInputFiles(main);
    await answered;
    await page.waitForTimeout(500);
    answered = page.waitForResponse(r => r.url().includes(DUP_CHECK)).catch(() => null);
    await inputs.last().setInputFiles(twin);                                   // Supporting Files input
    await answered;

    await expect(page.getByText(/exact copy of "ONEFORM-MAIN\.pdf"/i)).toBeVisible();
    await expect(page.getByText(/Already added or an exact duplicate, skipped: ONEFORM-SUPPORT-COPY\.pdf/i)).toBeVisible();
  });
});
