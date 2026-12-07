// Item 10 "Max Upload File Size Indicator": retest of defects D1, D2, D3, D4, D5 and D8 after the dev fixes (2026-11-05).
// Project 2609-01 ONLY. One login, ONE brand-new Component GA/3D drawing for everything, and no page.reload()/page.goto()
// (the dev session drops on those). Every defect is checked in its own step, so one failing step never hides another.
// No oversize payload ever leaves the machine: sizes over 15 GiB are refused at the large-file-upload-token call (HTTP 400)
// before any data moves. The only real transfers are small (1 MiB), the 45 MB D8 file (throttled) and the Issue PDF boundary
// files (110 MiB / 100 MiB / 100,000,000 B) that D3 is about.
// Verdicts are printed as "P10-RETEST D<n> FIXED | NOT FIXED | ERROR: <evidence>" and a JSON copy is written to P10_OUT.

import { test, expect, Page } from '@playwright/test';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { watchToken } from '../support/api';
import { ControlledDrawingsHelpers, SELECTORS } from './setup';

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const LIMIT = 15 * GIB;                                   // 15 GiB = 16,106,127,360 bytes
const API = ENV.apiUrl;
const TOKEN_RE = /\/revision\/(\d+)\/large-file-upload-token/;

/** Sparse file of an exact size with a unique 64-byte header (so the exact-copy guard never refuses it). */
function sparse(dir: string, name: string, size: number, header: string): string {
  const p = path.join(dir, name);
  fs.closeSync(fs.openSync(p, 'w'));
  if (process.platform === 'win32') { try { execFileSync('fsutil', ['sparse', 'setflag', p]); } catch { /* best effort */ } }
  const fd = fs.openSync(p, 'r+');
  fs.writeSync(fd, `${header} ${Date.now()}-${Math.random()}`.padEnd(64, ' ').slice(0, 64));
  fs.ftruncateSync(fd, size);
  fs.closeSync(fd);
  return p;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const clean = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');
const quantities = (msg: string) => [...msg.matchAll(/(\d[\d,.]*)\s*(GiB|GB|MiB|MB|KiB|KB|bytes?)\b/gi)].map(m => `${m[1]} ${m[2]}`.toLowerCase());
/** "This file is 15 GiB, which is over the maximum allowed file size of 15 GiB." reads as a contradiction. */
const contradictory = (msg: string) => { const q = quantities(msg); return q.length >= 2 && q[0] === q[q.length - 1]; };

test('Item 10 – retest of D1, D2, D3, D4, D5, D8 (one login, one drawing)', { tag: ['@regression', '@controlled_drawings', '@slow'] }, async ({ browser }) => {
  test.setTimeout(2_100_000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd10r-'));
  const sp = (name: string, size: number, header: string) => sparse(dir, name, size, header);
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page: Page = await context.newPage();
  const results: Record<string, { verdict: string; detail: string }> = {};
  // Logs the verdict AND asserts it (soft, so one defect never hides the others). FIXED / ATOMIC pass; INFO is informational
  // (D3b); NOT FIXED, NOT ATOMIC, INCONCLUSIVE and ERROR fail the test.
  const rec = (id: string, verdict: string, detail: string) => {
    results[id] = { verdict, detail }; console.log(`P10-RETEST ${id} ${verdict}: ${detail}`);
    if (verdict !== 'INFO') expect.soft(['FIXED', 'ATOMIC'], `P10-RETEST ${id} ${verdict}: ${detail}`).toContain(verdict);
  };
  const note = (s: string) => console.log(`P10-RETEST note: ${s}`);
  const shot = (name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true }).catch(() => {});
  // P10_ONLY=D3b,D2,D1,D8 runs just those steps (the login, drawing and safety guard always run).
  const only = (process.env.P10_ONLY ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const step = async (id: string, fn: () => Promise<void>) => {
    if (only.length && !only.includes(id)) return;
    try { await fn(); }
    catch (e) { rec(id, 'ERROR', clean(String((e as Error).message)).split('\n').slice(0, 3).join(' | ')); await shot(`${id}-error`); }
  };
  const wait = (ms: number) => page.waitForTimeout(ms);

  // ── network watchers ──────────────────────────────────────────────────────────────────────────────────────────
  interface TokenCall { status: number; req: any; body: any }
  const tokenCalls: TokenCall[] = [];
  const byReq = new WeakMap<object, TokenCall>();
  const apiCalls: Array<{ method: string; path: string; status: number }> = [];
  const getBodies = new Map<string, string>();
  let lastRevisionSeen = 0;
  let createdNo = '';
  page.on('response', async r => {
    if (r.request().method() === 'POST' && /\/api\/controlled-drawings\/project\/\d+$/.test(r.url())) {
      const j: any = await r.json().catch(() => ({})); if (j?.drawingNo) createdNo = j.drawingNo;
    }
  });
  page.on('request', r => {
    const m = /\/revision\/(\d+)\//.exec(r.url()); if (m && r.url().startsWith(API)) lastRevisionSeen = Number(m[1]);
    if (!TOKEN_RE.test(r.url())) return;
    let req: any = {}; try { req = JSON.parse(r.postData() ?? '{}'); } catch { /* not json */ }
    const c: TokenCall = { status: 0, req, body: null }; byReq.set(r, c); tokenCalls.push(c);
  });
  page.on('response', async r => {
    const c = byReq.get(r.request()); if (c) { c.status = r.status(); c.body = await r.json().catch(() => ({})); }
    const u = r.url(); const method = r.request().method();
    if (!u.startsWith(API)) return;
    if (method !== 'GET') apiCalls.push({ method, path: u.slice(API.length).split('?')[0], status: r.status() });
    else if (/\/controlled-drawings\//i.test(u) && /json/.test(r.headers()['content-type'] ?? '')) { try { getBodies.set(u, await r.text()); } catch { /* redirect / aborted */ } }
  });

  const readToken = watchToken(page);
  const authHeaders = () => ({ authorization: readToken(), 'content-type': 'application/json' });
  const bodyText = async () => norm(await page.locator('body').innerText());
  const MSG = /over the|exceed|too large|larger than|maximum|not allowed|limit|failed|error|cannot|invalid|too big/i;
  const msgTexts = async () => (await page.getByText(MSG).allInnerTexts()).map(norm).filter(Boolean);
  const clearStaged = async () => {
    for (let i = 0; i < 10; i++) {
      const c = page.locator('button:has-text("Cancel")').first();
      if (!(await c.count()) || !(await c.isVisible().catch(() => false))) break;
      await c.click().catch(() => {}); await wait(300);
    }
  };
  /** Waits for a NEW size/limit/error text (not in `base`) or for the file to show as stored. */
  async function outcome(base: string[], maxMs: number, storedRe?: RegExp): Promise<{ kind: 'message' | 'stored' | 'none'; ms: number; text: string }> {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      if (storedRe && await page.getByText(storedRe).first().isVisible().catch(() => false)) return { kind: 'stored', ms: Date.now() - t0, text: '' };
      const nt = (await msgTexts()).filter(t => !base.includes(t));
      if (nt.length) return { kind: 'message', ms: Date.now() - t0, text: nt.join(' || ') };
      await wait(500);
    }
    return { kind: 'none', ms: Date.now() - t0, text: '' };
  }
  const isSizeMsg = (t: string) => /(size|MB|GB|MiB|GiB|large|maximum|exceed|limit|bigger)/i.test(t) && !/^upload failed\.? please try again\.?$/i.test(t.trim());

  // ── files (all sparse; nothing big is ever read or sent) ──────────────────────────────────────────────────────
  const f = {
    plus1Stp: sp('plus1.stp', LIMIT + 1, 'ISO-10303-21; plus1'),
    big20Stp: sp('big20.stp', 20_000_000_000, 'ISO-10303-21; 20gb'),
    big20Bin: sp('big20.bin', 20_000_000_000, 'bin 20gb'),
  };

  let revisionId = 0;
  let drawingNo = '';
  try {
    // ── login once, create ONE Component GA/3D drawing on 2609-01 ────────────────────────────────────────────
    const h = new ControlledDrawingsHelpers(page);
    await loginAs(page, 'superAdmin', 6);
    for (let i = 0; i < 10 && !readToken(); i++) await wait(1000);
    await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
    await wait(2500);
    await h.openProjectBySearchTerm(ENV.testProject.number);
    await h.openProjectDrawingsTab();
    // Let the Drawings list finish loading first: if Create is clicked while it is still loading (2-3 s now), the app keeps
    // a stale list without the new drawing and does not open it.
    await page.locator('tr:has-text("2609-01-")').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await wait(3000);
    const title = `AUTOMATION TEST P10 RETEST ${Date.now().toString().slice(-6)}`;      // the app stores titles in upper case and its filter is case-sensitive
    await page.locator(SELECTORS.addDrawingButton).first().click();
    await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 });
    await page.fill(SELECTORS.drawingTitleInput, title);
    await page.locator('select').first().selectOption({ label: 'Component GA/3D' });
    await wait(800);
    await page.locator(SELECTORS.createDrawingButton).click();
    const opened = await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 25000 }).then(() => true).catch(() => false);
    if (!opened) {
      // Seen on dev: the server creates the drawing (HTTP 200) and the list refreshes, but the app does not open the new drawing.
      // Open it from the list by its drawing number (newest first, so it is on the first page); no reload (that drops the session).
      note(`the app stayed on the Drawings list after Create (created ${createdNo || '?'}); opening it from the list`);
      if (createdNo) await h.openDrawingByDrawingNumber(createdNo); else await h.openDrawingByTitle(title);
    }
    await page.locator('text=Loading drawing details').waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
    await wait(2500);
    drawingNo = createdNo || norm(await page.getByText(/^\d{4}-\d{2}-[A-Z]+\d+-R\d+$/).first().innerText().catch(() => ''));
    note(`drawing "${title}" = ${drawingNo}; token seen=${!!readToken()}`);
    await shot('00-new-drawing');

    // ── bootstrap + safety guard: a 1 KiB Supporting file gives the revision id; then the API must refuse oversize sizes
    //    BEFORE any oversize file is selected in this (storage-unblocked) browser. If it does not, the run stops here.
    {
      const supIn = page.locator('input[type="file"]').last();
      tokenCalls.length = 0;
      await supIn.setInputFiles(sp('boot-1kb.bin', 1024, 'bin boot'), { timeout: 60000 });
      await wait(1500);
      await page.getByRole('button', { name: /Upload \d+ Files?/ }).first().click();
      const t0 = Date.now();
      while (!tokenCalls[0]?.status && Date.now() - t0 < 45000) await wait(300);
      revisionId = tokenCalls[0]?.req?.revisionId || lastRevisionSeen;
      note(`bootstrap: revision ${revisionId}; 1 KiB Supporting token HTTP ${tokenCalls[0]?.status}`);
      const guardUrl = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
      for (const size of [LIMIT + 1, 20_000_000_000]) {
        const r = await page.request.post(guardUrl, { headers: authHeaders(), data: { revisionId, fileSlot: 'SupportingFile', originalFileName: 'guard.bin', fileSize: size, contentType: 'application/octet-stream', contentHash: null } });
        const m = ((await r.json().catch(() => ({}))) as any).message ?? '';
        if (r.status() !== 400 || !/over the maximum allowed/i.test(m)) throw new Error(`GUARD: fileSize ${size} was not refused by the API (HTTP ${r.status()} "${String(m).slice(0, 80)}"); stopping before any oversize file is selected`);
      }
      await page.getByText(/boot-1kb\.bin/).first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
      await wait(1500);
    }

    // ───────────────────────────────── D4: the size message must not contradict itself ─────────────────────────────────
    await step('D4', async () => {
      const src = page.locator('input[type="file"][accept=".stp,.step"]').first();
      const ui: Record<string, string> = {};
      for (const [label, file] of [['15 GiB + 1 byte', f.plus1Stp], ['20 GB', f.big20Stp]] as Array<[string, string]>) {
        tokenCalls.length = 0;
        await src.setInputFiles(file, { timeout: 120000 });
        await wait(1500);
        await page.locator('button:has-text("Confirm Upload")').first().click();
        const t0 = Date.now();
        while (!tokenCalls[0]?.status && Date.now() - t0 < 30000) await wait(300);
        if (tokenCalls[0]?.req?.revisionId) revisionId = tokenCalls[0].req.revisionId;
        await wait(1000);
        ui[label] = norm((await page.getByText(/over the maximum allowed file size/i).allInnerTexts()).join(' || '));
        note(`D4 UI "${label}": token status ${tokenCalls[0]?.status}; message: ${ui[label]}`);
        await shot(`D4-${label.replace(/\W+/g, '_')}`);
        await clearStaged();
      }
      if (!revisionId) revisionId = lastRevisionSeen;
      const r = await page.request.post(`${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`, {
        headers: authHeaders(),
        data: { revisionId, fileSlot: 'SupportingFile', originalFileName: 'x.bin', fileSize: LIMIT + 1, contentType: 'application/octet-stream', contentHash: null },
      });
      const apiMsg: string = ((await r.json().catch(() => ({}))) as any).message ?? '';
      note(`D4 API (15 GiB + 1): HTTP ${r.status()}; message: ${apiMsg}`);
      const all = { 'UI 15 GiB+1': ui['15 GiB + 1 byte'], 'UI 20 GB': ui['20 GB'], 'API 15 GiB+1': apiMsg };
      const bad = Object.entries(all).filter(([k, m]) => (m ? contradictory(m) : k.startsWith('API')));
      rec('D4', bad.length ? 'NOT FIXED' : 'FIXED', Object.entries(all).map(([k, m]) => `${k}: "${m || '(no message captured)'}"${m && contradictory(m) ? ' [reads "X over X"]' : ''}`).join(' ; '));
    });

    // ───────────────────────────────── D5: negative / missing / malformed size is rejected ─────────────────────────────────
    await step('D5', async () => {
      const url = `${API}/api/controlled-drawings/revision/${revisionId}/large-file-upload-token`;
      const base: any = { revisionId, fileSlot: 'SupportingFile', originalFileName: 'p10-d5.bin', contentType: 'application/octet-stream', contentHash: null };
      const cases: Array<[string, any, number | null]> = [
        ['fileSize -1', { ...base, fileSize: -1 }, 400],
        ['fileSize missing', { ...base }, 400],
        ['fileSize -9999999999', { ...base, fileSize: -9999999999 }, 400],
        ['fileSize "-5" (string)', { ...base, fileSize: '-5' }, 400],
        ['fileSize -1.5', { ...base, fileSize: -1.5 }, 400],
        ['fileSize 1.5', { ...base, fileSize: 1.5 }, 400],
        ['fileSize "abc"', { ...base, fileSize: 'abc' }, 400],
        ['fileSize null', { ...base, fileSize: null }, 400],
        ['fileSize 0 (info only)', { ...base, fileSize: 0 }, null],
        ['fileSize 1 (valid)', { ...base, fileSize: 1 }, 200],
        ['fileSize 15 GiB - 1 (valid)', { ...base, fileSize: LIMIT - 1 }, 200],
        ['fileSize 15 GiB (valid)', { ...base, fileSize: LIMIT }, 200],
        ['fileSize 15 GiB + 1', { ...base, fileSize: LIMIT + 1 }, 400],
        ['fileSize 20,000,000,000', { ...base, fileSize: 20_000_000_000 }, 400],
        ['fileSize 1e12', { ...base, fileSize: 1e12 }, 400],
        ['fileSize int64 max (string)', { ...base, fileSize: '9223372036854775807' }, 400],
      ];
      const lines: string[] = []; const wrong: string[] = []; let negFail = 0;
      for (const [label, data, want] of cases) {
        const r = await page.request.post(url, { headers: authHeaders(), data });
        const text = (await r.text()).slice(0, 110).replace(/"uploadUrl":"[^"]+"/, '"uploadUrl":"<sas>"');
        lines.push(`${label} -> ${r.status()}${want == null ? ' (info)' : ''}`);
        if (want != null && r.status() !== want) { wrong.push(`${label}: got ${r.status()} want ${want} ${text.slice(0, 60)}`); if (/-|missing/.test(label)) negFail++; }
        if (r.status() === 400 && !(text.length > 8 && !/at [\w.$]+ \(|System\.|exception|stack ?trace/i.test(text))) wrong.push(`${label}: unclear/leaky 400 body "${text}"`);
        note(`D5 ${label} -> ${r.status()} ${text}`);
      }
      const noToken = await page.request.post(url, { data: { ...base, fileSize: 1 } });
      lines.push(`no auth -> ${noToken.status()}`);
      if (noToken.status() !== 401) wrong.push(`no auth: got ${noToken.status()} want 401`);
      rec('D5', negFail === 0 && wrong.length === 0 ? 'FIXED' : 'NOT FIXED', wrong.length ? `still wrong: ${wrong.join(' ; ')}` : `all ${cases.length} size cases behave (negatives/missing/malformed -> 400, valid -> 200); ${lines.join(', ')}`);
    });

    // ───────────────────────────────── D3: Issue PDF limit is stated and enforced with a message ─────────────────────────────────
    // One Issue PDF attempt: pick the file; if no message shows on selection, press Confirm Upload and wait for an outcome.
    async function issuePdfAttempt(label: string, file: string, maxWait: number) {
      const base = await msgTexts();
      await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(file, { timeout: 60000 });
      let o = await outcome(base, 4000);                              // refusal on selection?
      let via = 'on selection';
      if (o.kind === 'none') {
        const confirm = page.locator('button:has-text("Confirm Upload")').first();
        if (await confirm.isVisible().catch(() => false)) await confirm.click();
        o = await outcome(base, maxWait, /-R00-PDF\.pdf/);
        via = 'after Confirm Upload';
      }
      await shot(`D3-${label.replace(/\W+/g, '_')}`);
      const prompt = o.kind === 'message' && isSizeMsg(o.text) && o.ms <= 20000;
      const desc = `${o.kind}${o.text ? ` "${o.text.slice(0, 160)}"` : ''} ${via} in ${(o.ms / 1000).toFixed(1)}s`;
      note(`D3 ${label}: ${desc}`);
      if (o.kind === 'message') await clearStaged();
      return { o, prompt, desc };
    }

    await step('D3', async () => {
      const pdfIn = page.locator('input[type="file"][accept=".pdf"]').first();
      const slotText = norm(await pdfIn.locator('xpath=ancestor::div[contains(@class,"border")][1]').innerText());
      const labelOk = /max\s*\d+/i.test(slotText);
      const sub: Record<string, string> = {}; const bad: string[] = [];
      const attempt = async (label: string, file: string, maxWait: number, _mustStore = false) => {
        const r = await issuePdfAttempt(label, file, maxWait);
        sub[label] = r.desc;
        return r;
      };
      // (1) clearly over any reading of "100 MB": must be accepted or refused PROMPTLY with a size message
      const a = await attempt('110 MiB (115,343,360 B)', sp('pdf110.pdf', 110 * MIB, '%PDF-1.4 pdf110'), 90000);
      const statedMb = Number(/max\s*(\d+)\s*MB/i.exec(slotText)?.[1] ?? 0);
      if (a.o.kind === 'stored' && !(statedMb >= 116)) bad.push(`110 MiB was accepted although the slot says max ${statedMb || '?'} MB`);
      else if (!(a.prompt || a.o.kind === 'stored')) bad.push(`110 MiB: ${sub['110 MiB (115,343,360 B)']}`);
      // (2) the old failing case: 104,857,600 B (shown as "100.00 MB")
      if (a.o.kind !== 'stored' && a.o.kind !== 'none') {
        const b = await attempt('100 MiB (104,857,600 B)', sp('pdf100mib.pdf', 100 * MIB, '%PDF-1.4 pdf100mib'), 130000);
        if (!(b.prompt || b.o.kind === 'stored')) bad.push(`100 MiB: ${sub['100 MiB (104,857,600 B)']}`);
        // (3) exactly the stated limit in decimal MB must be accepted (this file becomes the drawing's Issue PDF)
        if (b.o.kind !== 'stored' && b.o.kind !== 'none') {
          const c = await attempt('100,000,000 B', sp('pdf100m.pdf', 100_000_000, '%PDF-1.4 pdf100m'), 150000, true);
          if (c.o.kind !== 'stored') bad.push(`100,000,000 B (the stated limit) was not accepted: ${sub['100,000,000 B']}`);
        }
      } else if (a.o.kind === 'none') bad.push('110 MiB: no outcome within 90 s (upload hanging); later boundary files not tried');
      rec('D3', labelOk && bad.length === 0 ? 'FIXED' : 'NOT FIXED', `slot text "${slotText}"${labelOk ? '' : ' [no limit shown]'}; ${Object.entries(sub).map(([k, v]) => `${k}: ${v}`).join(' ; ')}${bad.length ? ` ;; PROBLEMS: ${bad.join(' | ')}` : ''}`);
    });

    // D3b (extra, informational): where is the server's real Issue PDF cap? The screen's "MB" is MiB (110 MiB shows as "110.0 MB").
    // 100,000,000 B was accepted and 104,857,600 B failed, so this file (100,000,001 B) shows whether the cap is decimal 100 MB.
    await step('D3b', async () => {
      const r = await issuePdfAttempt('100,000,001 B', sp('pdf100m1.pdf', 100_000_001, '%PDF-1.4 pdf100m1'), 150000);
      rec('D3b', 'INFO', `100,000,001 B (just over decimal 100 MB, under 100 MiB): ${r.desc}`);
    });

    // ───────────────────────────────── D2: a refused Supporting file must leave the queue ─────────────────────────────────
    await step('D2', async () => {
      const supIn = () => page.locator('input[type="file"]').last();
      const readyRe = /(\d+)\s+files?\s+ready to upload/i;
      const ready = async () => readyRe.exec(await bodyText())?.[1] ?? '0';
      const uploadBtn = () => page.getByRole('button', { name: /Upload \d+ Files?/ }).first();
      tokenCalls.length = 0;
      await supIn().setInputFiles(f.big20Bin, { timeout: 120000 });
      await wait(2000);
      const queuedBefore = await ready();
      await uploadBtn().click();
      const t0 = Date.now();
      while (!tokenCalls[0]?.status && Date.now() - t0 < 30000) await wait(300);
      const status = tokenCalls[0]?.status;
      await wait(1500);
      const shownAtOnce = /over the maximum allowed file size/i.test(await bodyText());
      await shot('D2-1-just-refused');
      await wait(7000);                                                  // the toast is gone by now
      const queuedAfter = await ready();
      const btnAfter = await uploadBtn().isVisible().catch(() => false);
      const stillShown = /over the maximum allowed file size/i.test(await bodyText());
      await shot('D2-2-after-toast');
      note(`D2: queued before=${queuedBefore}; token HTTP ${status}; message at once=${shownAtOnce}; after 8 s: queued=${queuedAfter}, Upload button visible=${btnAfter}, refusal still on screen=${stillShown}`);
      // a later valid upload must neither re-send the refused file nor be blocked by it
      tokenCalls.length = 0;
      await supIn().setInputFiles(sp('d2-small.bin', 1 * MIB, 'bin d2 small'), { timeout: 60000 });
      await wait(1500);
      const queuedWithSmall = await ready();
      // the card keeps a running "N files uploaded" line; the valid file must raise it by one
      const uploadedCount = async () => Number(/(\d+)\s+files?\s+uploaded/i.exec(await bodyText())?.[1] ?? 0);
      const uploadedBefore = await uploadedCount();
      await uploadBtn().click().catch(() => {});
      let uploaded = false;
      const t1 = Date.now();
      while (Date.now() - t1 < 90000) {
        if ((await uploadedCount()) > uploadedBefore) { uploaded = true; break; }
        await wait(1000);
      }
      await shot('D2-3-after-valid-upload');
      const resent = tokenCalls.filter(c => c.req?.originalFileName === 'big20.bin').length;
      const smallOk = tokenCalls.some(c => c.req?.originalFileName === 'd2-small.bin' && c.status === 200);
      note(`D2: after picking a 1 MiB file: queued=${queuedWithSmall}; token calls=${tokenCalls.map(c => `${c.req?.originalFileName}:${c.status}`).join(', ')}; refused file re-sent ${resent}x; valid file uploaded=${uploaded}`);
      const problems: string[] = [];
      if (queuedAfter !== '0' || btnAfter) problems.push(`refused file still queued (${queuedAfter} file(s) ready, Upload button ${btnAfter ? 'shown' : 'hidden'})`);
      if (queuedWithSmall !== '1') problems.push(`queue shows ${queuedWithSmall} file(s) after adding one valid file (expected 1)`);
      if (resent > 0) problems.push(`refused file sent to the server again ${resent}x`);
      if (!smallOk || !uploaded) problems.push('the valid file did not upload');
      rec('D2', problems.length ? 'NOT FIXED' : 'FIXED', problems.length ? problems.join(' ; ') : `refused (HTTP ${status}); queue empty afterwards; valid file uploaded; refused file not re-sent. Refusal text: ${stillShown ? 'stays on screen' : 'disappears after a few seconds'}`);
    });

    // ───────────────────────────────── D1: Replace File Package is atomic ─────────────────────────────────
    await step('D1', async () => {
      const storedPdf = () => page.getByText(/-R00-PDF\.pdf/).first().isVisible().catch(() => false);
      if (!(await storedPdf())) {
        await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(sp('pkg1.pdf', 1 * MIB, '%PDF-1.4 pkg1'));
        await wait(800); await h.confirmPendingFileUpload();
        await page.getByText(/-R00-PDF\.pdf/).first().waitFor({ timeout: 120000 });
      }
      await wait(1500);
      await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(sp('pkg1.stp', 1 * MIB, 'ISO-10303-21; pkg1'));
      await page.locator('button:has-text("Confirm Upload")').first().waitFor({ state: 'visible', timeout: 15000 });
      await wait(3000);
      await page.locator('button:has-text("Confirm Upload")').first().click();
      await page.getByText('DRAFT / PENDING TPS REVIEW').first().waitFor({ timeout: 150000 });
      await page.getByRole('button', { name: /Replace File Package/i }).waitFor({ timeout: 30000 });
      await wait(2000);
      await shot('D1-0-package-stored');

      // server-side view of the stored package (re-read from the API, not from the screen)
      const leaves = (o: any, p = '', out: Record<string, string> = {}): Record<string, string> => {
        if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) leaves(v, p ? `${p}.${k}` : k, out); else out[p] = String(o);
        return out;
      };
      const VOLATILE = /(url|sas|token|expir|signature|etag|updated|modified|viewed|time|date|progress|count)/i;
      const isDetail = (u: string) => { const t = getBodies.get(u)!; if (!t || t.length > 300000 || !t.trimStart().startsWith('{')) return false; try { const j = JSON.parse(t); return !Array.isArray(j.items) && !Array.isArray(j.data) && !!drawingNo && t.includes(drawingNo); } catch { return false; } };
      const stateUrls = () => [...getBodies.keys()].filter(u => new RegExp(`/revision/${revisionId}(/|\\?|$)`).test(u) || isDetail(u));
      // every non-volatile field of this revision's own detail responses (file names, sizes, hashes, status ...)
      const snapshot = async () => {
        const out: Record<string, string> = {};
        for (const u of stateUrls()) {
          const r = await page.request.get(u, { headers: authHeaders() }).catch(() => null);
          if (!r || !r.ok()) continue;
          let j: any; try { j = await r.json(); } catch { continue; }
          for (const [k, v] of Object.entries(leaves(j))) if (!VOLATILE.test(k)) out[`${u.replace(API, '').split('?')[0]}#${k}`] = v;
        }
        return out;
      };
      const sizesOf = async () => ((await page.locator('body').innerText()).match(/\d+(?:\.\d+)? ?(?:KB|MB|GB|GiB|KiB|MiB)\b/g) ?? []).join(' | ');
      const before = await snapshot(); const uiBefore = await sizesOf();
      note(`D1 state URLs read: ${stateUrls().map(u => u.replace(API, '').split('?')[0]).join(', ') || '(none)'}; ${Object.keys(before).length} fields; sample: ${Object.entries(before).filter(([k]) => /pdf|source|size|hash|name/i.test(k)).slice(0, 8).map(([k, v]) => `${k.split('#')[1]}=${String(v).slice(0, 40)}`).join(', ')}`);

      // (a) Replace with a new Issue PDF + a Source over 15 GiB
      apiCalls.length = 0; tokenCalls.length = 0;
      const pdf2 = sp('pkg2.pdf', 1 * MIB, '%PDF-1.4 pkg2');
      await page.getByRole('button', { name: /Replace File Package/i }).click();
      await wait(2000);
      await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(pdf2);
      await wait(2000);
      await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(f.big20Stp, { timeout: 30000 });
      await wait(3000);
      const onSelect = norm((await page.getByText(/over the maximum allowed file size/i).allInnerTexts()).join(' || '));
      await shot('D1-1-oversize-selected');
      const confirm = page.locator('button:has-text("Confirm Replace")').first();
      const confirmEnabled = await confirm.isEnabled().catch(() => false);
      if (confirmEnabled) await confirm.click({ timeout: 5000 }).catch(() => {});
      await wait(15000);                                                 // the Issue PDF POST runs next to the token call; its answer lands later
      const afterConfirm = norm((await page.getByText(/over the maximum allowed file size/i).allInnerTexts()).join(' || '));
      await shot('D1-2-after-confirm');
      const writes = apiCalls.map(c => `${c.method} ${c.path} -> ${c.status}`);
      // any write that stores something: the Issue PDF POST (/upload), a token or a finalize; the duplicate checks are read-only
      const pdfStored = apiCalls.filter(c => c.method !== 'GET' && c.status >= 200 && c.status < 300 && !/duplicate|package-check/i.test(c.path));
      await clearStaged();
      await wait(1000);
      if (await page.locator('button:has-text("Confirm Replace")').first().isVisible().catch(() => false)) { await page.keyboard.press('Escape'); await wait(1000); }
      await wait(1500);
      const after = await snapshot(); const uiAfter = await sizesOf();
      const changed = Object.keys({ ...before, ...after }).filter(k => before[k] !== after[k]);
      note(`D1 refused attempt: message on selection="${onSelect}"; after Confirm="${afterConfirm}"; Confirm Replace enabled=${confirmEnabled}; writes=[${writes.join('; ')}]; token calls=[${tokenCalls.map(c => c.status).join(',')}]`);
      note(`D1 stored package afterwards: ${changed.length} file fields changed [${changed.slice(0, 6).join(', ')}]; UI sizes before [${uiBefore}] after [${uiAfter}]`);
      const problems: string[] = [];
      if (!onSelect && !afterConfirm) problems.push('no size message was shown for the 18.63 GiB Source');
      if (pdfStored.length) problems.push(`a write succeeded while the Source was refused: ${pdfStored.map(c => `${c.method} ${c.path} ${c.status}`).join(', ')}`);
      if (changed.length) problems.push(`the stored package changed (${changed.length} fields, e.g. ${changed.slice(0, 3).join(', ')})`);
      if (uiBefore !== uiAfter) problems.push(`file sizes on screen changed: [${uiBefore}] -> [${uiAfter}]`);
      if (Object.keys(before).length === 0) note('D1: no file fields found in the API snapshot; verdict rests on the write log and the screen');

      // (b) regression: a valid Replace (new PDF + new small Source) must still replace BOTH files
      const pdf3 = sp('pkg3.pdf', 2 * MIB, '%PDF-1.4 pkg3'); const stp3 = sp('pkg3.stp', 2 * MIB, 'ISO-10303-21; pkg3');
      apiCalls.length = 0;
      await page.getByRole('button', { name: /Replace File Package/i }).click();
      await wait(2000);
      await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(pdf3);
      await wait(2000);
      await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(stp3, { timeout: 30000 });
      await wait(2500);
      await shot('D1-3-valid-replace-staged');
      await page.locator('button:has-text("Confirm Replace")').first().click();
      const dialogClosed = await page.locator('button:has-text("Confirm Replace")').first().waitFor({ state: 'hidden', timeout: 150000 }).then(() => true).catch(() => false);
      await wait(4000);
      await shot('D1-4-valid-replace-done');
      const afterValid = await snapshot();
      const validChanged = Object.keys({ ...after, ...afterValid }).filter(k => after[k] !== afterValid[k]);
      const has = (re: RegExp) => apiCalls.some(c => c.method === 'POST' && re.test(c.path) && c.status >= 200 && c.status < 300);
      const issuePdfPosted = has(/\/revision\/\d+\/upload$/), sourceFinalized = has(/large-file-upload-finalize$/);
      note(`D1 valid replace: dialog closed=${dialogClosed}; Issue PDF POST ok=${issuePdfPosted}; Source finalize ok=${sourceFinalized}; ${validChanged.length} stored fields changed [${validChanged.slice(0, 6).map(k => k.split('#')[1]).join(', ')}]; writes=[${apiCalls.map(c => `${c.method} ${c.path} -> ${c.status}`).join('; ')}]`);
      if (!(dialogClosed && issuePdfPosted && sourceFinalized)) problems.push(`regression: a valid Replace File Package did not complete (dialog closed=${dialogClosed}, Issue PDF stored=${issuePdfPosted}, Source finalized=${sourceFinalized})`);
      const sensitive = validChanged.length > 0;      // the snapshot can only vouch for "unchanged" if it saw the valid replace change something
      if (!sensitive) note('D1: the API snapshot did not change after the valid replace, so "unchanged" rests on the write log (no upload, token or finalize call during the refused attempt)');
      rec('D1', problems.length ? 'NOT FIXED' : 'FIXED', problems.length ? problems.join(' ; ') : `oversize Source refused ("${onSelect || afterConfirm}"; shown ${onSelect ? 'on selection' : 'after Confirm Replace'}), Confirm Replace ${confirmEnabled ? 'still enabled' : 'blocked'} but no upload/token/finalize call was made (only the read-only duplicate check), stored package ${sensitive ? 'verified unchanged through the API (and the same fields DID change on the valid replace)' : 'unchanged per the write log'}; a valid replace still completes (Issue PDF stored, Source finalized)`);
    });

    // ───────────────────────────────── D8: picking a second file during a running Supporting upload ─────────────────────────────────
    await step('D8', async () => {
      const supIn = () => page.locator('input[type="file"]').last();
      const A = 'd8-first-45mb.bin', B = 'd8-second-1mb.bin';
      const fileA = sp(A, 45 * MIB, 'bin d8 first'); const fileB = sp(B, 1 * MIB, 'bin d8 second');
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: -1, uploadThroughput: 1.5 * MIB });   // ~30 s upload
      const lines = async () => (await page.locator('body').innerText()).split('\n').map(norm).filter(l => /supporting|ready to upload|uploading|finaliz|uploaded|d8-|queued|%|failed/i.test(l));
      try {
        await supIn().setInputFiles(fileA, { timeout: 60000 });
        await wait(2000);
        note(`D8 after picking A: ${(await lines()).join(' | ').slice(0, 300)}`);
        await shot('D8-0-first-picked');
        await page.getByRole('button', { name: /Upload \d+ Files?/ }).first().click();
        await page.getByText(/uploading(?![a-z])/i).first().waitFor({ state: 'visible', timeout: 30000 });
        await wait(1500);
        await shot('D8-1-first-uploading');
        const input = supIn();
        const disabled = await input.isDisabled().catch(() => false);
        const picked = await input.setInputFiles(fileB, { timeout: 15000 }).then(() => true).catch(() => false);
        tokenCalls.length = 0;
        const t0 = Date.now(); const samples: Array<{ t: number; key: string; hasA: boolean; hasB: boolean; ready: string }> = [];
        while (Date.now() - t0 < 10000) {
          const txt = await bodyText();
          samples.push({ t: Date.now() - t0, key: txt.replace(/\d+/g, '#'), hasA: txt.includes(A), hasB: txt.includes(B), ready: /(\d+)\s+files?\s+ready to upload/i.exec(txt)?.[1] ?? '' });
          await wait(250);
        }
        await shot('D8-2-second-picked');
        const firstB = samples.find(s => s.hasB)?.t ?? -1;
        const firstReady2 = samples.find(s => s.ready === '2')?.t ?? -1;
        const flips = samples.reduce((n, s, i) => n + (i > 0 && s.key !== samples[i - 1].key ? 1 : 0), 0);
        const onlyFirst = samples.every(s => s.hasA && !s.hasB && s.ready !== '2');
        note(`D8 second pick: input disabled=${disabled}; setInputFiles ok=${picked}; B visible after ${firstB} ms; "2 files" after ${firstReady2} ms; text changed ${flips}x in 10 s; only first file ever shown=${onlyFirst}`);
        note(`D8 lines during upload: ${(await lines()).join(' | ').slice(0, 400)}`);
        // let the first upload finish, then both files must be accounted for
        const tEnd = Date.now();
        while (Date.now() - tEnd < 150000 && /uploading(?![a-z])/i.test(await bodyText())) await wait(2000);
        await wait(2500);
        await shot('D8-3-first-finished');
        let txt = await bodyText();
        const aDone = /uploaded successfully/i.test(txt) && txt.includes(A);
        let bState = txt.includes(B) ? (/ready to upload/i.test(txt) ? 'listed, ready to upload' : 'listed') : 'not shown';
        note(`D8 after the first upload: A uploaded=${aDone}; B ${bState}; lines: ${(await lines()).join(' | ').slice(0, 300)}`);
        let bUploaded = false;
        const btn = page.getByRole('button', { name: /Upload \d+ Files?/ }).first();
        if (await btn.isVisible().catch(() => false)) {
          await btn.click(); const t2 = Date.now();
          while (Date.now() - t2 < 90000) { txt = await bodyText(); if (/uploaded successfully/i.test(txt) && txt.includes(B) && !/uploading/i.test(txt)) { bUploaded = true; break; } await wait(1500); }
          await shot('D8-4-second-uploaded');
        } else bUploaded = /uploaded successfully/i.test(txt) && txt.includes(B);
        const problems: string[] = [];
        const shownFast = (firstB >= 0 && firstB <= 3000) || (firstReady2 >= 0 && firstReady2 <= 3000) || disabled;
        if (!shownFast) problems.push(`second file not shown within 3 s (B first visible at ${firstB} ms, "2 files" at ${firstReady2} ms, picker disabled=${disabled})`);
        if (onlyFirst) problems.push('list kept showing only the first file during the upload');
        if (flips > 40) problems.push(`list re-rendered ${flips}x in 10 s (looping)`);
        if (!aDone) problems.push('first file did not finish uploading');
        if (!bUploaded) problems.push(`second file never uploaded (${bState})`);
        rec('D8', problems.length ? 'NOT FIXED' : 'FIXED', problems.length ? problems.join(' ; ') : `second file listed within ${firstB >= 0 ? firstB : firstReady2} ms (picker disabled=${disabled}); no loop (${flips} text changes in 10 s, progress digits normalised); both files uploaded`);
      } finally {
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
      }
    });

    // ───────────────────────────────── D1b (extra): the Issue PDF step fails AFTER the Source was stored ─────────────────────────────────
    // The fixed flow sends the Source first (token, finalize) and the Issue PDF last (POST /upload), so a failing PDF POST could
    // leave a mixed package. The PDF POST is aborted here with 1 MiB files (route buffering is safe at that size).
    await step('D1b', async () => {
      const isDraft = () => page.getByText('DRAFT / PENDING TPS REVIEW').first().isVisible().catch(() => false);
      if (!(await isDraft())) {
        if (!(await page.getByText(/-R00-PDF\.pdf/).first().isVisible().catch(() => false))) {
          await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(sp('pkgb1.pdf', 1 * MIB, '%PDF-1.4 pkgb1'));
          await wait(800); await h.confirmPendingFileUpload();
          await page.getByText(/-R00-PDF\.pdf/).first().waitFor({ timeout: 120000 });
        }
        await wait(1500);
        await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(sp('pkgb1.stp', 1 * MIB, 'ISO-10303-21; pkgb1'));
        await page.locator('button:has-text("Confirm Upload")').first().waitFor({ state: 'visible', timeout: 15000 });
        await wait(3000);
        await page.locator('button:has-text("Confirm Upload")').first().click();
        await page.getByText('DRAFT / PENDING TPS REVIEW').first().waitFor({ timeout: 150000 });
      }
      await page.getByRole('button', { name: /Replace File Package/i }).waitFor({ timeout: 30000 });
      await wait(2000);
      apiCalls.length = 0; tokenCalls.length = 0;
      const abortedPosts: string[] = [];
      const PDF_POST = /\/revision\/\d+\/upload$/;
      await page.route(PDF_POST, async route => {
        if (route.request().method() === 'POST') { abortedPosts.push(route.request().url().replace(API, '')); await route.abort('failed'); } else await route.continue();
      });
      try {
        await page.getByRole('button', { name: /Replace File Package/i }).click();
        await wait(2000);
        await page.locator('input[type="file"][accept=".pdf"]').first().setInputFiles(sp('pkgb2.pdf', 1 * MIB, '%PDF-1.4 pkgb2'));
        await wait(2000);
        await page.locator('input[type="file"][accept=".stp,.step"]').first().setInputFiles(sp('pkgb2.stp', 1 * MIB, 'ISO-10303-21; pkgb2'), { timeout: 30000 });
        await wait(2500);
        await page.locator('button:has-text("Confirm Replace")').first().click();
        await wait(30000);
        await shot('D1b-after-failed-pdf-post');
      } finally { await page.unroute(PDF_POST).catch(() => {}); }
      const writes = apiCalls.map(c => `${c.method} ${c.path} -> ${c.status}`);
      const sourceFinalized = apiCalls.some(c => /large-file-upload-finalize$/.test(c.path) && c.status >= 200 && c.status < 300);
      const compensating = apiCalls.filter(c => c.method === 'DELETE' || /rollback|revert|restore|cancel|discard/i.test(c.path));
      const shown = (await msgTexts()).filter(t => /fail|error|could not|try again|unable/i.test(t)).slice(0, 3).join(' | ');
      note(`D1b: Issue PDF POST aborted ${abortedPosts.length}x; writes=[${writes.join('; ')}]; compensating calls=[${compensating.map(c => `${c.method} ${c.path}`).join('; ')}]; message on screen="${shown}"`);
      await page.keyboard.press('Escape').catch(() => {});
      await clearStaged();
      if (abortedPosts.length === 0) rec('D1b', 'INCONCLUSIVE', 'the Issue PDF POST was never sent (the flow stopped earlier)');
      else if (sourceFinalized && compensating.length === 0) rec('D1b', 'NOT ATOMIC', `the Source was finalized (stored) and then the Issue PDF upload failed with nothing rolled back: the drawing now has the NEW Source with the OLD Issue PDF. Message shown: "${shown}"`);
      else rec('D1b', 'ATOMIC', `Issue PDF upload failed; ${sourceFinalized ? 'compensating call(s) ' + compensating.map(c => c.path).join(', ') : 'the Source was not stored either'}. Message shown: "${shown}"`);
    });
  } finally {
    const out = process.env.P10_OUT || os.tmpdir();
    try { fs.writeFileSync(path.join(out, 'p10-d1-d8-retest-results.json'), JSON.stringify({ when: new Date().toISOString(), drawing: drawingNo, revisionId, results }, null, 2)); } catch { /* ignore */ }
    console.log(`P10-RETEST SUMMARY drawing=${drawingNo} revision=${revisionId}\n` + ['D1', 'D1b', 'D2', 'D3', 'D3b', 'D4', 'D5', 'D8'].map(k => `  ${k}: ${results[k]?.verdict ?? 'NOT RUN'}`).join('\n'));
    await context.close().catch(() => {});
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
});
