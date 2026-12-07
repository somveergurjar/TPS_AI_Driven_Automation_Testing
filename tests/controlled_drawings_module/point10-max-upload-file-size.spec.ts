// spec: tests/controlled_drawings_module/client_feedback_10_test_cases.md  (master §6.3 FIL-14, FIL-18 to FIL-40, BR-46)
// Item 10, "Max Upload File Size Indicator": the 15 GB limit on Source File and Supporting Files uploads.
// Project 2609-01 ONLY, brand-new Component GA/3D drawings (Awaiting File). Test files are SPARSE (a 20 GB file costs
// almost no disk) and are deleted afterwards. No large payload is ever sent:
//   - sizes over the limit are refused by the API at the "large-file-upload-token" call, before any data moves;
//   - the one at-the-limit case runs with the Azure Blob host blocked by DNS, so only the token call is observed.
// Open defects use test.fail(): the suite stays green now and flags itself ("unexpectedly passed") when the app is fixed.
// Still open on 2026-11-05: D4 (TC_CD10_08, message "15 GiB over 15 GiB") and D3 at exactly 100 MiB (TC_CD10_19).
// Fixed on 2026-11-05 and run as normal tests: D1 (TC_CD10_17), D2 (TC_CD10_10), D3 label (TC_CD10_03), D5 (TC_CD10_14).
// The D1 to D8 retest with the evidence lives in point10-d1-d8-retest.spec.ts (see client_feedback_10_test_cases.md section 6).
// P10_REAL=1 adds the Issue PDF boundary (real uploads of about 50 MB and 100 MiB to dev).

import { test, expect, chromium, Browser, Page } from '@playwright/test';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loginWithRetry } from '../support/loginFlow';
import { API, openRoleSession, authHeaders, hasCreds } from '../notification/helpers';
import { ControlledDrawingsHelpers, SELECTORS, TEST_CONFIG } from './setup';

// The Azure Blob host is blocked by DNS for this whole file (the Replace test opens its own unblocked browser).
test.use({ launchOptions: { args: ['--host-resolver-rules=MAP *.blob.core.windows.net ~NOTFOUND'] } });

const GIB = 1024 ** 3;
const LIMIT = 15 * GIB;                       // enforced limit: 15 GiB = 16,106,127,360 bytes (the screen says "15 GB")
const OVER_MSG = /over the maximum allowed file size of 15(\.00)? Gi?B/;
const OVER_MSG_20 = /This file is 18\.63 Gi?B, which is over the maximum allowed file size of 15(\.00)? Gi?B\./;
// P10_RETEST=1: run the defect cases as plain assertions (no test.fail marker) to see whether each defect is fixed.
const KNOWN_OPEN = !process.env.P10_RETEST;
// In a retest a failing defect case is recorded and reported by the last test of the group, so the serial chain keeps running.
const deferred: string[] = [];
async function deferFail(label: string, fn: () => Promise<void>) {
  if (KNOWN_OPEN) return fn();
  try { await fn(); console.log(`P10 RESULT ${label}: PASS (fixed)`); }
  catch (e) { const m = String((e as Error).message).replace(/\x1b\[[0-9;]*m/g, '').split('\n').slice(0, 6).join(' | '); deferred.push(label); console.log(`P10 RESULT ${label}: FAIL (not fixed) – ${m}`); }
}
const TOKEN_URL = /\/revision\/(\d+)\/large-file-upload-token/;

let dir = '';
const f: Record<string, string> = {};

/** Sparse file of an exact size with a unique 64-byte header (so the exact-copy guard never refuses it). */
function sparse(name: string, size: number, header: string): string {
  const p = path.join(dir, name);
  fs.closeSync(fs.openSync(p, 'w'));
  if (process.platform === 'win32') { try { execFileSync('fsutil', ['sparse', 'setflag', p]); } catch { /* best effort */ } }
  const fd = fs.openSync(p, 'r+');
  fs.writeSync(fd, `${header} ${Date.now()}-${Math.random()}`.padEnd(64, ' ').slice(0, 64));
  fs.ftruncateSync(fd, size);
  fs.closeSync(fd);
  return p;
}

interface TokenCall { status: number; body: any; req: any }
function watchTokenCalls(page: Page) {
  const calls: TokenCall[] = [];
  let blobFailures = 0;
  const byRequest = new WeakMap<object, TokenCall>();
  page.on('request', r => {
    if (!TOKEN_URL.test(r.url())) return;
    const c: TokenCall = { status: 0, body: null, req: JSON.parse(r.postData() ?? '{}') };
    byRequest.set(r, c);
    calls.push(c);
  });
  page.on('response', async r => {
    const c = byRequest.get(r.request());
    if (!c) return;                                  // response of a call made before reset()
    c.status = r.status();
    c.body = await r.json().catch(() => ({}));
  });
  page.on('requestfailed', r => { if (r.url().includes('blob.core')) blobFailures++; });
  return { calls, blob: () => blobFailures, reset: () => { calls.length = 0; blobFailures = 0; } };
}

async function newGaDrawing(page: Page, tag: string): Promise<void> {
  const h = new ControlledDrawingsHelpers(page);
  await loginWithRetry(page, TEST_CONFIG.credentials.email, TEST_CONFIG.credentials.password);
  await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
  await page.waitForTimeout(2500);
  await h.openProjectBySearchTerm('2609-01');
  await h.openProjectDrawingsTab();
  // Create must not race the initial list load (2-3 s now): a stale list stops the app opening the new drawing.
  await page.locator('tr:has-text("2609-01-")').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const title = `AUTOMATION TEST P10 ${tag.toUpperCase()} ${Date.now().toString().slice(-6)}`;   // the app stores titles in upper case and its filter is case-sensitive
  await page.locator(SELECTORS.addDrawingButton).first().click();
  await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
  await page.fill(SELECTORS.drawingTitleInput, title);
  await page.locator('select').first().selectOption({ label: 'Component GA/3D' });   // Layout numbers on 2609-01 are used up
  await page.waitForTimeout(800);
  await page.locator(SELECTORS.createDrawingButton).click();
  // The drawing usually opens by itself after Create; if the app stays on the (refreshed) Drawings list, open the new row
  // from it (upper-case title filter). No page.reload(): the dev session drops on a reload.
  await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 25000 }).catch(async () => { await h.openDrawingByTitle(title); });
  await page.locator('text=Loading drawing details').waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(2000);
}

const lastInput = async (page: Page) => { const i = page.locator('input[type="file"]'); return i.nth((await i.count()) - 1); };
const confirmUpload = (page: Page) => page.locator('button:has-text("Confirm Upload")').first();
async function clearStaged(page: Page) {
  for (let i = 0; i < 10; i++) {
    const c = page.locator('button:has-text("Cancel")').first();
    if (!(await c.count()) || !(await c.isVisible().catch(() => false))) break;
    await c.click().catch(() => {});
    await page.waitForTimeout(300);
  }
}

test.beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd10-'));
  f.exactStp = sparse('exact.stp', LIMIT, 'ISO-10303-21; exact');
  f.plus1Stp = sparse('plus1.stp', LIMIT + 1, 'ISO-10303-21; plus1');
  f.big20Stp = sparse('big20.stp', 20_000_000_000, 'ISO-10303-21; 20gb');
  f.big20Bin = sparse('big20.bin', 20_000_000_000, 'bin 20gb');
  f.exactBin = sparse('exact.bin', LIMIT, 'bin exact');
  f.decimal15Stp = sparse('dec15.stp', 15_000_000_001, 'ISO-10303-21; dec15');
});
test.afterAll(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });

// ───────────────────────── A. At the limit, with the Azure Blob host blocked (no payload leaves the machine) ─────────────────────────
test.describe('Item 10 A: at-the-limit uploads reach the upload stage (storage host blocked)', { tag: ['@regression', '@controlled_drawings', '@slow'] }, () => {
  test('TC_CD10_05 / FIL-20 – exactly 15 GiB (and 15,000,000,001 bytes) are accepted by the API and start uploading', async ({ page }) => {
    test.setTimeout(240000);
    const w = watchTokenCalls(page);
    await newGaDrawing(page, 'limit');
    for (const file of [f.decimal15Stp, f.exactStp]) {
      w.reset();
      await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(file, { timeout: 120000 });
      await page.waitForTimeout(1500);
      await confirmUpload(page).click();
      await expect.poll(() => w.calls[0]?.status ?? 0, { timeout: 20000 }).not.toBe(0);
      expect(w.calls[0].status).toBe(200);                                         // API: token issued
      expect(w.calls[0].body.uploadUrl).toBeTruthy();
      await expect(page.getByText(OVER_MSG)).toHaveCount(0);                       // UI: no size error
      await expect.poll(() => w.blob(), { timeout: 20000 }).toBeGreaterThan(0);    // the browser tried to PUT blocks (blocked by DNS)
      await page.reload({ waitUntil: 'domcontentloaded' });                        // abandon the stuck upload
      await page.waitForTimeout(6000);
    }
  });
});

// ───────────────────────── B. Over the limit, indicators, API (nothing is uploaded) ─────────────────────────
test.describe('Item 10 B: indicator, rejection and API behaviour', { tag: ['@regression', '@controlled_drawings', '@slow'] }, () => {
  test.describe.configure({ mode: 'serial' });
  let page: Page;
  let token = '';
  let revisionId = 0;
  let w: ReturnType<typeof watchTokenCalls>;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    test.setTimeout(240000);                                                        // login + drawing creation is slow when other workers log in too
    page = await (await browser.newContext()).newPage();
    page.on('request', r => { const a = r.headers()['authorization']; if (a && r.url().startsWith(API)) token = a; });
    w = watchTokenCalls(page);
    await newGaDrawing(page, 'limits');
  });
  test.afterAll(async () => { await page.context().close(); });

  test('TC_CD10_01/02 / FIL-18 – Source File and Supporting Files show the 15 GB limit', async () => {
    await expect(page.getByText(/STP\/STEP required for Component GA\/3D - max 15 Gi?B/)).toBeVisible();
    await expect(page.getByText(/Max 15 Gi?B per file/)).toBeVisible();
  });

  test('TC_CD10_03 / FIL-19 – the Issue PDF slot also states a maximum size', async () => {
    const pdfSlot = page.locator('input[type="file"][accept=".pdf"]').first().locator('xpath=ancestor::div[contains(@class,"border")][1]');
    await expect(pdfSlot).toContainText(/max|GB|MB/i);
  });

  test('TC_CD10_06 / FIL-21 – selecting a 20 GB file is not blocked on screen; the refusal comes only after Confirm Upload', async () => {
    w.reset();
    await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(f.big20Stp, { timeout: 120000 });
    await page.waitForTimeout(2500);
    await expect(confirmUpload(page)).toBeEnabled();                                // UI: staged, no warning
    await expect(page.getByText(OVER_MSG)).toHaveCount(0);
    expect(w.calls.length).toBe(0);                                                 // API: nothing sent on selection
    await confirmUpload(page).click();
    await expect(page.getByText(OVER_MSG_20).first()).toBeVisible();   // inline, stays
    expect(w.calls[0].status).toBe(400);
    expect(w.blob()).toBe(0);
    revisionId = w.calls[0].req.revisionId;
    expect(revisionId).toBeGreaterThan(0);
    await clearStaged(page);
  });

  test('TC_CD10_07 / FIL-22 – 15 GiB + 1 byte on Source File is refused (inline message)', async () => {
    w.reset();
    await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(f.plus1Stp, { timeout: 120000 });
    await page.waitForTimeout(2000);
    await confirmUpload(page).click();
    await expect(page.getByText(OVER_MSG).first()).toBeVisible();
    console.log('P10 D4 UI message (Source, +1 byte):', await page.getByText(OVER_MSG).first().innerText());
    expect(w.calls[0].req.fileSize).toBe(LIMIT + 1);
    expect(w.calls[0].status).toBe(400);
    await clearStaged(page);
  });

  test('TC_CD10_08 / FIL-23 – the 15 GiB + 1 message reads as a contradiction', async () => {
    test.fail(KNOWN_OPEN, 'F-10-02: message says "This file is 15 GB, which is over the maximum allowed file size of 15 GB."');
    const m: string = (await (await page.request.post(`${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`, {
      headers: { ...authHeaders(token), 'content-type': 'application/json' },
      data: { revisionId, fileSlot: 'SupportingFile', originalFileName: 'x.bin', fileSize: LIMIT + 1, contentType: 'application/octet-stream', contentHash: null },
    })).json()).message;
    console.log('P10 D4 message:', m);
    await deferFail('TC_CD10_08 (D4)', async () => {
      expect(m).toMatch(/over the maximum allowed file size/);
      expect(m).not.toMatch(/This file is (\S+ \S+), which is over the maximum allowed file size of \1/);
    });
  });

  test('TC_CD10_09 / FIL-24 – Supporting Files: the refusal message appears', async () => {
    w.reset();
    await (await lastInput(page)).setInputFiles(f.big20Bin, { timeout: 120000 });
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: /Upload \d+ Files?/ }).first().click();
    await expect(page.getByText(OVER_MSG_20).first()).toBeVisible();   // UI: toast (and the result list)
    await page.screenshot({ path: test.info().outputPath('supporting-refused.png'), fullPage: true });
    expect(w.calls[0].status).toBe(400);
    expect(w.calls[0].req.fileSlot).toBe('SupportingFile');
  });

  test('TC_CD10_10 / FIL-25 – a refused Supporting file is removed from the queue', async () => {
    await page.waitForTimeout(6000);                                                // let the toast go
    await deferFail('TC_CD10_10 (D2)', async () => {
      await expect(page.getByText(/1 file ready to upload/)).toHaveCount(0);
      // and a later Upload click must not send the refused file again
      w.reset();
      const small = sparse('d2-small.bin', 1024 * 1024, 'bin d2 small');
      await (await lastInput(page)).setInputFiles(small, { timeout: 60000 });
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /Upload \d+ Files?/ }).first().click();
      await page.waitForTimeout(6000);
      expect(w.calls.filter(c => c.req.originalFileName === 'big20.bin').length, 'refused file sent again').toBe(0);
    });
  });

  test('TC_CD10_11 / FIL-26 – API: no or invalid token gives 401', async ({ request }) => {
    const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
    const data = { revisionId, fileSlot: 'SupportingFile', originalFileName: 'x.bin', fileSize: 1024, contentType: 'application/octet-stream', contentHash: null };
    expect((await request.post(url, { data })).status()).toBe(401);
    expect((await request.post(url, { data, headers: { authorization: 'not-a-token' } })).status()).toBe(401);
  });

  test('TC_CD10_12 / FIL-27 – API boundary table (15 GiB - 1, 15 GiB, + 1, 20 GB, 1 TB, int64 max)', async ({ request }) => {
    const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
    const call = async (fileSize: unknown) => request.post(url, {
      headers: { ...authHeaders(token), 'content-type': 'application/json' },
      data: { revisionId, fileSlot: 'SupportingFile', originalFileName: 'p10-api.bin', fileSize, contentType: 'application/octet-stream', contentHash: null },
    });
    for (const [size, status] of [[LIMIT - 1, 200], [LIMIT, 200], [15_000_000_001, 200], [LIMIT + 1, 400], [20_000_000_000, 400], [1e12, 400], ['9223372036854775807', 400]] as Array<[unknown, number]>) {
      const r = await call(size);
      expect(r.status(), `fileSize ${size}`).toBe(status);
      if (status === 400) expect((await r.json()).message).toMatch(OVER_MSG);
    }
  });

  test('TC_CD10_13 / FIL-28 – API: malformed sizes are rejected with a clear message', async ({ request }) => {
    const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
    const base = { revisionId, fileSlot: 'SupportingFile', originalFileName: 'p10-api.bin', contentType: 'application/octet-stream', contentHash: null };
    for (const [label, size] of [['abc', 'abc'], ['1.5', 1.5], ['null', null]] as Array<[string, unknown]>) {
      expect((await request.post(url, { headers: { ...authHeaders(token), 'content-type': 'application/json' }, data: { ...base, fileSize: size } })).status(), label).toBe(400);
    }
  });

  test('TC_CD10_14 / FIL-29 – API: a negative or missing file size must not be accepted', async ({ request }) => {
    const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
    const base = { revisionId, fileSlot: 'SupportingFile', originalFileName: 'p10-api.bin', contentType: 'application/octet-stream', contentHash: null };
    const post = async (d: object) => { const r = await request.post(url, { headers: { ...authHeaders(token), 'content-type': 'application/json' }, data: d }); console.log(`P10 D5 body ${JSON.stringify(d).slice(-40)} -> ${r.status()} ${(await r.text()).slice(0, 140)}`); return r; };
    await deferFail('TC_CD10_14 (D5) fileSize -1', async () => { expect((await post({ ...base, fileSize: -1 })).status()).toBe(400); });
    await deferFail('TC_CD10_14 (D5) fileSize missing', async () => { expect((await post(base)).status()).toBe(400); });
  });

  test('TC_CD10_15 / FIL-30 – API: slot and extension rules (Issue PDF cannot use the large-file path; .exe refused as Source)', async ({ request }) => {
    const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
    const post = (d: object) => request.post(url, { headers: { ...authHeaders(token), 'content-type': 'application/json' }, data: { revisionId, contentType: 'application/octet-stream', contentHash: null, fileSize: 1024, ...d } });
    const a = await post({ fileSlot: 'IssuePdf', originalFileName: 'x.pdf' });
    expect(a.status()).toBe(400);
    expect((await a.json()).message).toBe("fileSlot must be 'SourceFile' or 'SupportingFile'.");
    const b = await post({ fileSlot: 'SourceFile', originalFileName: 'evil.exe' });
    expect(b.status()).toBe(400);
    expect((await b.json()).message).toContain('Allowed: .stp, .step');
  });

  test('TC_CD10_16 / FIL-31 – API: the same limit applies to the Engineer and the Affiliate', async ({ browser }) => {
    test.setTimeout(240000);
    for (const role of ['engineer', 'affiliate'] as const) {
      if (!hasCreds(role)) { test.info().annotations.push({ type: 'skipped', description: `${role}: no credentials in .env` }); continue; }
      const s = await openRoleSession(browser, role);
      const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
      const mk = (fileSize: number) => s.context.request.post(url, { headers: { ...authHeaders(s.token), 'content-type': 'application/json' }, data: { revisionId, fileSlot: 'SupportingFile', originalFileName: 'p10-api.bin', fileSize, contentType: 'application/octet-stream', contentHash: null } });
      expect((await mk(LIMIT)).status(), `${role} at limit`).toBe(200);
      expect((await mk(20_000_000_000)).status(), `${role} over limit`).toBe(400);
      await s.context.close();
    }
  });

  test('TC_CD10_99 – retest summary: no defect case failed in this group', async () => {
    expect(deferred, 'defect cases still failing').toEqual([]);
  });
});

// ───────────────────────── C. Existing drawing: Replace File Package ─────────────────────────
test.describe('Item 10 C: Replace File Package with an oversize Source File', { tag: ['@regression', '@controlled_drawings', '@slow'] }, () => {
  test('TC_CD10_17 / FIL-32 – an oversize Source must not change the Issue PDF (the package is replaced as a pair)', async () => {
    test.setTimeout(420000);
    // Storage NOT blocked here: a real 1 MiB package is built. The file-level launch args also reach this browser, so the
    // last --host-resolver-rules switch (an unrelated host) overrides the Azure block.
    const ownBrowser = await chromium.launch({ headless: process.env.HEADLESS !== 'false', args: ['--host-resolver-rules=MAP unused.example.invalid ~NOTFOUND'] });
    const page = await (await ownBrowser.newContext()).newPage();
    try {
    const h = new ControlledDrawingsHelpers(page);
    const w = watchTokenCalls(page);
    const uploads: Array<{ status: number }> = [];
    page.on('response', r => { if (/\/revision\/\d+\/upload$/.test(r.url()) && r.request().method() === 'POST') uploads.push({ status: r.status() }); });
    await newGaDrawing(page, 'replace');
    // small, unique, real package (Issue PDF direct, Source via Azure; a few KB each)
    const pdf1 = sparse('pkg1.pdf', 1024 * 1024, '%PDF-1.4 pkg1');                // 1 MiB each: the sizes proven in the probes
    const stp1 = sparse('pkg1.stp', 1024 * 1024, 'ISO-10303-21; pkg1');
    await (await h.issuePdfInput()).setInputFiles(pdf1);
    await page.waitForTimeout(800); await h.confirmPendingFileUpload(); await page.waitForTimeout(2500);
    await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(stp1);
    await expect(confirmUpload(page)).toBeVisible();
    await page.waitForTimeout(3000);                                               // the "already uploaded before" notice re-renders the slot
    await confirmUpload(page).click();
    await expect(page.getByText('DRAFT / PENDING TPS REVIEW').first()).toBeVisible({ timeout: 120000 });   // Source finalized too
    await expect(page.getByRole('button', { name: /Replace File Package/i })).toBeVisible({ timeout: 30000 });
    // replace with a new unique PDF and a 20 GB Source
    const pdf2 = path.join(dir, 'pkg2.pdf'); fs.writeFileSync(pdf2, `%PDF-1.4\n% pkg2 ${Date.now()}-${Math.random()}\n%%EOF\n`);
    uploads.length = 0; w.reset();
    await page.getByRole('button', { name: /Replace File Package/i }).click();
    await page.waitForTimeout(2000);                                               // the dialog renders after the click
    await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(pdf2);
    await page.waitForTimeout(2000);                                               // duplicate check re-renders the dialog
    await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(f.big20Stp, { timeout: 30000 });
    const confirm = page.locator('button:has-text("Confirm Replace")').first();
    if (await confirm.isEnabled().catch(() => false)) await confirm.click({ timeout: 5000 }).catch(() => {});   // the refusal is shown after Confirm Replace
    await expect(page.getByText(OVER_MSG).first()).toBeVisible({ timeout: 30000 });   // UI: Source refused (client-side, 2026-11-05 build)
    await page.screenshot({ path: test.info().outputPath('replace-1-refused.png'), fullPage: true });
    await page.waitForTimeout(10000);                                              // any Issue PDF POST would have started by now
    console.log(`P10 D1: token calls=${JSON.stringify(w.calls.map(c => c.status))}; issue-pdf POSTs=${JSON.stringify(uploads)}`);
    expect(uploads.length, 'no Issue PDF POST while the Source is refused').toBe(0);   // API: nothing is stored (BR-41)
    expect(w.calls.filter(c => c.status === 200).length, 'no upload token while the Source is refused').toBe(0);
    } catch (e) {
      await page.screenshot({ path: test.info().outputPath('replace-failure.png'), fullPage: true }).catch(() => {});
      throw e;
    } finally { await ownBrowser.close(); }
  });
});

// ───────────────────────── D. Issue PDF direct upload (real transfers, opt-in) ─────────────────────────
test.describe('Item 10 D: Issue PDF boundary (P10_REAL=1)', { tag: ['@regression', '@controlled_drawings', '@slow'] }, () => {
  test.skip(!process.env.P10_REAL, 'set P10_REAL=1 to send real files of about 50 MB and 100 MiB to dev');
  test('TC_CD10_18 / FIL-33 – 50 MB Issue PDF is accepted', async ({ page }) => {
    test.setTimeout(420000);
    const h = new ControlledDrawingsHelpers(page);
    await newGaDrawing(page, 'pdf50');
    const p = sparse('pdf50.pdf', 50 * 1024 * 1024, '%PDF-1.4 pdf50');
    await (await h.issuePdfInput()).setInputFiles(p);
    await page.waitForTimeout(1500); await h.confirmPendingFileUpload();
    await expect(page.getByText(/-R00-PDF\.pdf/)).toBeVisible({ timeout: 240000 });
  });
  test('TC_CD10_19 / FIL-34 – a 100 MiB Issue PDF must be accepted or refused with a message naming the limit', async ({ page }) => {
    test.fail(KNOWN_OPEN, 'F-10-06: the upload dies after about 80 s with net::ERR_FAILED and "Upload failed. Please try again."');
    test.setTimeout(420000);
    const h = new ControlledDrawingsHelpers(page);
    await newGaDrawing(page, 'pdf100');
    const p = sparse('pdf100.pdf', 100 * 1024 * 1024, '%PDF-1.4 pdf100');
    await (await h.issuePdfInput()).setInputFiles(p);
    await page.waitForTimeout(1500); await h.confirmPendingFileUpload();
    await expect(page.getByText(/-R00-PDF\.pdf|maximum allowed file size/)).toBeVisible({ timeout: 240000 });
  });
});
