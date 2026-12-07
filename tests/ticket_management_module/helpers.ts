// Shared helpers for the Ticket Management specs (API and UI).
// - Sessions are cached per role in the OS temp folder (never the repo): a spec file reuses a still-valid token / browser state
//   instead of paying the 1-3 minute dev login again. If the cache is stale it logs in normally.
// - A failed assertion made with `expect` from here is a FINDING: recorded as `RESULT | FAIL`, attached to the test as an
//   annotation, and the run goes on. The last test of every file calls `finish()` which fails the file when findings exist.
import { test, expect as pwExpect, Browser, BrowserContext, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ENV } from '../../config/env';
import { Api } from '../support/api';
import { loginAs, hasCreds, RoleName } from '../support/loginFlow';
import { rec, shot } from '../support/scratch';

export const PID = ENV.testProject.id;
export const PNUM = ENV.testProject.number;
export const RUN = new Date().toISOString().slice(5, 16).replace(/[-:T]/g, '');
export const T = (s: string) => `QA TKT ${RUN} ${s}`;
export const bad = (s: number) => s >= 400 && s < 500;
export const LONG_REASON = 'QA TKT reopen because the answer was incomplete';
export const TICKET_URL = (code?: string) =>
  `${ENV.baseUrl}/projects/${PID}/tickets${code ? '/' + code : ''}?number=${PNUM}&name=${encodeURIComponent(ENV.testProject.name)}`;

const CACHE = process.env.TKT_CACHE || path.join(os.tmpdir(), 'tkt-session-cache');
fs.mkdirSync(CACHE, { recursive: true });
const tokFile = (r: string) => path.join(CACHE, `token-${r}.json`);
const stFile = (r: string) => path.join(CACHE, `state-${r}.json`);

// ---------- findings ----------
export const findings: string[] = [];
export function expect(actual: any, msg?: string): any {
  const wrap = (m: any): any => new Proxy(m, {
    get(t, p) {
      const v = t[p];
      if (p === 'not') return wrap(v);
      if (typeof v !== 'function') return wrap(v);
      return (...a: any[]) => {
        try { return v.apply(t, a); } catch (e: any) {
          const clean = String(e.message).split(String.fromCharCode(10)).map(x => x.trim()).filter(Boolean).slice(0, 3).join(' ').split(String.fromCharCode(27)).join('');
          const line = `${test.info().title.split(' ')[0]} | ${msg ?? ''} | ${clean.slice(0, 260)}`;
          findings.push(line); console.log('RESULT | FAIL | ' + line);
          test.info().annotations.push({ type: 'finding', description: line });
        }
      };
    },
  });
  return wrap(pwExpect(actual, msg));
}
export const check = (id: string, ok: boolean, note: string) => { rec(id, ok ? 'PASS' : 'FAIL', note); if (!ok) { findings.push(`${id} | ${note}`); test.info().annotations.push({ type: 'finding', description: `${id} ${note}` }); } };
export const observe = (id: string, note: string) => rec(id, 'OBSERVE', note);
/** Last test of a file: fails the file when any finding was recorded. */
export function finish() {
  const text = findings.join(String.fromCharCode(10));
  console.log('FINDINGS ' + findings.length + String.fromCharCode(10) + text);
  pwExpect(findings, text).toEqual([]);
}

// ---------- API sessions ----------
export interface Sess { role: RoleName; api: Api; token: string; request: APIRequestContext; close: () => Promise<void>; }
export async function apiSession(browser: Browser, role: RoleName): Promise<Sess | undefined> {
  if (!hasCreds(role)) { console.log(`no creds for ${role}`); return undefined; }
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const mk = (token: string): Sess => ({ role, token, api: new Api(ctx.request, token), request: ctx.request, close: () => ctx.close() });
  try {
    const cached = fs.existsSync(tokFile(role)) ? JSON.parse(fs.readFileSync(tokFile(role), 'utf8')).token : '';
    if (cached) {
      const r = await ctx.request.get(`${ENV.apiUrl}/api/tickets/my/summary`, { headers: { authorization: cached } });
      if (r.status() === 200) return mk(cached);
    }
  } catch { /* fall through to a real login */ }
  const page = await ctx.newPage();
  let token = '';
  page.on('request', r => { if (r.url().startsWith(ENV.apiUrl)) { const a = r.headers()['authorization']; if (a && !token) token = a; } });
  await loginAs(page, role);
  for (let i = 0; i < 15 && !token; i++) await page.waitForTimeout(1000);
  if (!token) throw new Error(`signed in as ${role} but no API token was seen`);
  fs.writeFileSync(tokFile(role), JSON.stringify({ token, at: Date.now() }));
  await ctx.storageState({ path: stFile(role) }).catch(() => {});
  await page.close();
  return mk(token);
}
export async function apiSessions(browser: Browser, roles: RoleName[]): Promise<Partial<Record<RoleName, Sess>>> {
  const out: Partial<Record<RoleName, Sess>> = {};
  for (const r of roles) { try { const s = await apiSession(browser, r); if (s) out[r] = s; } catch (e: any) { console.log(`login ${r} failed: ${e.message}`); } }
  return out;
}

// ---------- API actions ----------
export const base = (title: string, extra: any = {}) => ({ title: T(title), categoryId: 1, priority: 'Medium', ...extra });
export const made: string[] = [];
export async function create(who: Sess, body: any, why = 'create QA TKT ticket') {
  const r = await who.api.write('POST', `/api/tickets/projects/${PID}`, body, why);
  if (r.ok && r.body?.ticketCode) made.push(r.body.ticketCode);
  return r;
}
export const detail = (who: Sess, code: string) => who.api.get(`/api/tickets/${code}`);
export const comment = (who: Sess, code: string, bodyHtml: string, extra: any = {}) => who.api.write('POST', `/api/tickets/${code}/comments`, { bodyHtml, ...extra }, 'QA TKT comment');
export const patch = (who: Sess, code: string, data: any) => who.api.write('PATCH', `/api/tickets/${code}`, data, 'QA TKT edit own ticket');
export async function listAll(who: Sess) { return ((await who.api.get(`/api/tickets/projects/${PID}`, { pageSize: 500 })).body?.items ?? []) as any[]; }
const idFile = path.join(CACHE, 'user-ids.json');
/** Numeric user id of a session (cached; learnt once from a ticket the user creates and closes). */
export async function userId(who: Sess): Promise<number> {
  const ids = fs.existsSync(idFile) ? JSON.parse(fs.readFileSync(idFile, 'utf8')) : {};
  if (ids[who.role]) return ids[who.role];
  const r = await create(who, base('who am i'));
  await patch(who, r.body.ticketCode, { statusId: 5 });
  ids[who.role] = (await detail(who, r.body.ticketCode)).body.reporter.id;
  fs.writeFileSync(idFile, JSON.stringify(ids));
  return ids[who.role];
}
/** Reopen a closed ticket. The reason is a rich-text field; tries the likely body keys and returns the one that worked. */
export async function reopen(who: Sess, code: string, why = 'QA TKT reopen') {
  const html = '<p>' + LONG_REASON + '</p>';
  let last: any;
  for (const key of ['reasonHtml', 'bodyHtml', 'reason', 'reasonText']) {
    last = await who.api.write('POST', `/api/tickets/${code}/reopen`, { [key]: html }, why);
    if (last.status < 300) return { ...last, key };
    if (last.status !== 400) return { ...last, key };
  }
  return { ...last, key: '' };
}
/** Close every ticket this run made (clean-up by exact code). */
export async function closeMine(sa?: Sess) { if (sa) for (const c of made) await patch(sa, c, { statusId: 5 }).catch(() => {}); }

// ---------- UI sessions ----------
export interface UiSess { context: BrowserContext; page: Page; close: () => Promise<void>; }
export async function uiSession(browser: Browser, role: RoleName, viewport = { width: 1440, height: 900 }): Promise<UiSess> {
  const open = async (state?: string) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport, ...(state ? { storageState: state } : {}) });
    return { context, page: await context.newPage() };
  };
  if (fs.existsSync(stFile(role))) {
    const s = await open(stFile(role));
    await s.page.goto(`${ENV.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await s.page.waitForTimeout(3000);
    if (!s.page.url().includes('/login')) return { ...s, close: () => s.context.close() };
    await s.context.close();
  }
  const s = await open();
  await loginAs(s.page, role);
  await s.context.storageState({ path: stFile(role) }).catch(() => {});
  return { ...s, close: () => s.context.close() };
}
/** Go to a URL; if the dev session dropped, sign in again once and retry. */
export async function go(page: Page, role: RoleName, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(1500);
  if (page.url().includes('/login')) { await loginAs(page, role); await page.goto(url, { waitUntil: 'domcontentloaded' }); }
}

// ---------- UI actions ----------
export const dialog = (page: Page) => page.locator('div.fixed').filter({ hasText: /CREATE NEW TICKET/i }).last();
export async function openCreate(page: Page) {
  await page.getByRole('button', { name: /New Ticket/i }).first().click();
  await page.getByText(/CREATE NEW TICKET/i).first().waitFor({ timeout: 15000 });
}
/** The pop-up is ready when the next ticket ID is shown and the assignee is filled in. */
export async function waitLoaded(page: Page) {
  const d = dialog(page);
  await d.getByText(new RegExp(PNUM + '-T[0-9]+')).first().waitFor({ timeout: 20000 });
  for (let i = 0; i < 20; i++) { if ((await d.locator('input[placeholder="Select assignee"]').inputValue().catch(() => '')).length) break; await page.waitForTimeout(500); }
}
/** Pick an option in the app's searchable select (input with a placeholder). */
export async function pick(page: Page, scope: ReturnType<Page['locator']>, placeholder: string, option: string | RegExp, nth = 0) {
  const input = scope.locator(`input[placeholder="${placeholder}"]`).nth(nth);
  await input.click();
  await page.waitForTimeout(300);
  const opt = page.getByRole('option', { name: option }).first();
  if (await opt.count()) await opt.click();
  else await page.locator('ul li, [role=listbox] *, div[class*="absolute"] button, div[class*="absolute"] div').filter({ hasText: option }).first().click();
}
export async function listPage(page: Page, role: RoleName) {
  await go(page, role, TICKET_URL());
  await page.getByRole('button', { name: /New Ticket/i }).first().waitFor({ timeout: 30000 });
  await page.locator('tbody tr').first().waitFor({ timeout: 30000 }).catch(() => {});
}
export async function createViaUi(page: Page, title: string, opts: { category?: string; internal?: boolean; description?: string } = {}) {
  await openCreate(page);
  const d = dialog(page);
  await waitLoaded(page);
  if (opts.internal === false) { await d.locator('input[type=checkbox]').first().uncheck(); await page.waitForTimeout(2500); }
  await d.locator('input[placeholder^="e.g."]').fill(title);
  await pick(page, d, 'Select category', opts.category ?? 'Technical Query');
  if (opts.description) { await d.locator('.ProseMirror').click(); await page.keyboard.type(opts.description); }
  const seen: any[] = []; const reqs: string[] = [];
  const onResp = (r: any) => { if (r.request().method() === 'POST' && r.url().includes('/api/tickets/projects/')) seen.push(r); };
  const onReq = (r: any) => { if (r.method() !== 'GET' && r.url().includes('/api/')) reqs.push(r.method() + ' ' + r.url().split('/api')[1]); };
  page.on('response', onResp); page.on('request', onReq);
  await d.getByRole('button', { name: /^Create Ticket$/i }).click();
  for (let i = 0; i < 60 && !seen.length; i++) await page.waitForTimeout(500);
  page.off('response', onResp); page.off('request', onReq);
  if (!seen.length) { await shot(page, 'tkt-create-stuck').catch(() => {}); throw new Error('Create Ticket: no POST seen in 30 s; other writes: ' + reqs.join(' | ') + '; pop-up: ' + (await d.innerText().catch(() => 'closed')).replace(/s+/g, ' ').slice(0, 300)); }
  const r = seen[0];
  const body = await r.json().catch(() => ({}));
  if (body.ticketCode) made.push(body.ticketCode);
  return { status: r.status(), code: body.ticketCode as string | undefined };
}

/** Next ticket number preview; undefined when the endpoint refuses the role. */
export async function nextCode(who: Sess): Promise<string | undefined> {
  const r = await who.api.get(`/api/tickets/projects/${PID}/next-code`);
  return r.ok ? r.body?.ticketCode : undefined;
}
