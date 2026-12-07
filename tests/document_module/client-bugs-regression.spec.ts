// Documents module: client / general-comment (GC) bug regression, one named test per point.
// Re-run all:   npx playwright test tests/document_module/client-bugs-regression.spec.ts --project=chromium --workers=1
// Re-run one:   add  --grep "GC183"   (or GC48)
// Each test prints   RESULT | <id> | PASS/FAIL/BLOCKED | <note>   and creates/cleans up only its own data (QA-GC48-*).
// Tracker rows: user-stories/LA_Staging_General_Comments_Tracker.md. Bug cards: user-stories/bug-cards/document.md.
import { test, expect, Page } from '@playwright/test';
import path from 'path';
import { loginAs, hasCreds, RoleName } from '../support/loginFlow';
import { rec, flat } from '../support/scratch';
import { DocumentModuleHelpers, SELECTORS, uniqueFixtureCopy } from './setup';

// Sidebar navigation (a full page.goto after login drops the dev session).
async function openMenu(page: Page, label: string) {
  await page.locator('nav, aside').getByText(label, { exact: true }).first().click({ timeout: 20000 });
  await page.waitForTimeout(3000);
}

// ---------------------------------------------------------------------------------------------
// GC183: the "Visibility" field must not be shown to Client and External users.
// Control: Super Admin DOES see it (proves the detector works), so a PASS for client roles is meaningful.
// ---------------------------------------------------------------------------------------------
async function visibleVisibilityHits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = w.nextNode())) {
      const t = (n.nodeValue || '').trim();
      if (!/visibility/i.test(t) || t.length > 120) continue;
      const el = n.parentElement!;
      if (!el.getBoundingClientRect().width || getComputedStyle(el).visibility === 'hidden') continue;
      out.push(t);
    }
    return out;
  });
}

test.describe('GC183 Visibility field hidden from Client and External', () => {
  test('GC183-control Super Admin sees Visibility on a document form', { tag: ['@regression', '@client_bug', '@documents'] }, async ({ page }) => {
    test.setTimeout(180000);
    await loginAs(page, 'superAdmin');
    await openMenu(page, 'Document');
    await page.locator('main button:text-is("New Document")').click();
    await page.waitForTimeout(2500);
    const hits = await visibleVisibilityHits(page);
    rec('GC183-control', hits.length ? 'PASS' : 'FAIL', `Super Admin visible "Visibility" labels: ${JSON.stringify(hits)}`);
    expect(hits.length, 'Super Admin must still see Visibility (detector sanity)').toBeGreaterThan(0);
  });

  for (const role of ['clientAdmin', 'external'] as RoleName[]) {
    test(`GC183-${role} no Visibility on project Documents list or detail`, { tag: ['@regression', '@client_bug', '@documents'] }, async ({ page }) => {
      test.setTimeout(600000);
      test.skip(!hasCreds(role), `no credentials for ${role} in .env`);
      await loginAs(page, role);
      await openMenu(page, 'Projects');
      await page.getByText(/^\d{4}-\d{2}$/).first().waitFor({ timeout: 30000 }).catch(() => {});
      const projects = [...new Set((await page.getByText(/^\d{4}-\d{2}$/).allInnerTexts()).map(s => s.trim()))].slice(0, 2);
      if (!projects.length) { rec(`GC183-${role}`, 'BLOCKED', 'role sees no projects'); test.skip(true, 'no projects visible'); }

      const leaks: string[] = [];
      let scannedDocs = 0;
      for (const proj of projects) {
        const projLink = page.getByText(proj, { exact: true }).first();
        if (!(await projLink.isVisible().catch(() => false))) await openMenu(page, 'Projects');
        await projLink.click({ timeout: 20000 }).catch(async e => {
          console.log('GC183 diag, cannot click project', proj, '| url', page.url(), '| body', flat(await page.locator('body').innerText()).slice(0, 400));
          throw e;
        });
        await page.waitForTimeout(2500);
        leaks.push(...(await visibleVisibilityHits(page)).map(h => `${proj} project page: ${h}`));
        await page.locator('text=PROJECT OVERALL').first().click().catch(() => {});
        await page.waitForTimeout(2000);
        const docTab = page.locator('[role="tab"]:has-text("Documents"), a:has-text("Documents"), button:has-text("Documents")').first();
        if (!(await docTab.count())) continue;
        await docTab.click();
        await page.locator('table tbody tr').first().waitFor({ timeout: 20000 }).catch(() => {});
        leaks.push(...(await visibleVisibilityHits(page)).map(h => `${proj} documents list: ${h}`));
        const rows = await page.locator('table tbody tr').count();
        for (let i = 0; i < Math.min(rows, 3); i++) {
          await page.locator('table tbody tr').nth(i).locator('td').nth(1).click({ timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(2500);
          leaks.push(...(await visibleVisibilityHits(page)).map(h => `${proj} document #${i}: ${h}`));
          scannedDocs++;
          await page.goBack().catch(() => {});
          await page.waitForTimeout(1500);
          if (!(await page.locator('table tbody tr').count())) await docTab.click({ timeout: 5000 }).catch(() => {});
          await page.locator('table tbody tr').first().waitFor({ timeout: 15000 }).catch(() => {});
        }
      }
      const verdict = leaks.length ? 'FAIL' : scannedDocs ? 'PASS' : 'BLOCKED';
      rec(`GC183-${role}`, verdict, `projects=${projects.join(',')} documentsOpened=${scannedDocs} leaks=${JSON.stringify(leaks).slice(0, 300)}`);
      expect(leaks, 'no "Visibility" text may be visible to this role').toEqual([]);
      test.skip(scannedDocs === 0, 'no documents visible to this role, nothing was verified (BLOCKED)');
    });
  }
});

// ---------------------------------------------------------------------------------------------
// GC48: a document at T2 / Authorized (client) access still lets Super Admin upload supporting files.
// "Client Access only controls visibility, it does not lock the document." Creates and deletes its own record.
// ---------------------------------------------------------------------------------------------
test.describe('GC48 supporting files stay editable at client access', () => {
  test('GC48 Super Admin can add a supporting file to a T2 document', { tag: ['@regression', '@client_bug', '@documents'] }, async ({ page }) => {
    test.setTimeout(300000);
    const name = `QA-GC48-${Date.now().toString().slice(-7)}`;
    const docs = new DocumentModuleHelpers(page);
    try {
      await loginAs(page, 'superAdmin'); // retrying login, the helper's own login() has no retry
      await openMenu(page, 'Document');
      await docs.navigateToNewDocument();
      const sel = (label: string) => page.locator(`label:has-text("${label}")`).first().locator('xpath=following-sibling::select[1]');
      await page.locator('input[placeholder="ENTER DOCUMENT NAME"]').first().fill(name);
      await sel('Category').selectOption({ index: 1 });
      await sel('Document Type').selectOption({ index: 1 });
      await sel('Scope').selectOption({ label: 'General' });
      await sel('Provided By').selectOption({ label: 'TPS' });
      const opts = await sel('Visibility').locator('option').allInnerTexts();
      const t2 = opts.find(o => /T2|authori[sz]ed|client/i.test(o));
      expect(t2, `a client-level Visibility option must exist, got ${JSON.stringify(opts)}`).toBeTruthy();
      await sel('Visibility').selectOption({ label: t2! });
      await page.locator('input[type="file"]').first().setInputFiles(uniqueFixtureCopy(path.resolve(__dirname, '../../test-data/calibration-certificate-rev1.pdf')));
      await page.waitForTimeout(800);
      await page.locator('button:has-text("Save Document")').first().click();
      await page.waitForTimeout(4500);

      // reopen from the grid, the record is now saved at client access
      await docs.navigateToDocumentModule();
      await docs.waitForDocumentGrid();
      await docs.applyFilter(SELECTORS.documentNameFilter, name);
      const row = page.locator('table tbody tr').filter({ hasText: name }).first();
      await row.waitFor({ state: 'visible', timeout: 15000 });
      await row.locator('td').nth(1).click();
      await page.waitForTimeout(3000);

      const body = flat(await page.locator('body').innerText());
      const lockedBanner = /files? (are|is) locked|locked|read[- ]?only/i.test(body);
      const uploadEnabled = await page.locator('input[type="file"]').first().isEnabled().catch(() => false);
      const shownVis = await sel('Visibility').evaluate((e: HTMLSelectElement) => e.options[e.selectedIndex]?.text).catch(() => '?');
      rec('GC48', !lockedBanner && uploadEnabled ? 'PASS' : 'FAIL', `visibility="${shownVis}" lockedBanner=${lockedBanner} uploadEnabled=${uploadEnabled}`);
      expect(lockedBanner, 'no "locked" banner at client access').toBe(false);
      expect(uploadEnabled, 'file upload must stay enabled at client access').toBe(true);
    } finally {
      await docs.deleteDocumentByName(name);
    }
  });
});
