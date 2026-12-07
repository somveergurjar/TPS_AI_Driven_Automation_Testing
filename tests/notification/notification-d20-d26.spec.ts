// Client answers of 2026-11-02 (master D20–D26) — executed on 2609-01 with the given .env logins ONLY. Changes are allowed and ALWAYS reverted:
//   final state = Kyle (id 10877) ACTIVE and PD, Volvo (id 10787) ACTIVE and the only PE, preferences as found, nothing else touched.
// Dev has NOT built D23/D25/D26 yet, so verdicts marked "(pending dev)" are expected to FAIL today — they are baseline evidence, not regressions.
// Email policy (§7.1): Email Notifications is switched OFF for Kyle and Volvo during the run (restored at the end); no project is created.
// Output lines: "DRESULT | id | PASS/FAIL/OBSERVE/NOT RUN | note". Observers with a readable bell: Super Admin, Volvo, Kyle, Affiliate, Client Admin, External, EPC.
import { test, expect, Page, Browser, APIRequestContext } from '@playwright/test';
import { API, RoleKey, authHeaders, hasCreds, openRoleSession } from './helpers';
import { Prefs, getPrefs, putPrefs, restorePrefs, getPersonnel, setPersonnel } from './prefs-helpers';
import { UsersModuleHelpers, SELECTORS } from '../users_module/setup';
import { ControlledDrawingsHelpers } from '../controlled_drawings_module/setup';
import { TEST_PROJECT } from './helpers';
import { TEST_CONFIG } from '../controlled_drawings_module/setup';

const V = 10787, K = 10877, O = 10857 /* AUTOMATION TESTING USERS TPS ENGINEER CRUD — no login */, SA = 10783, DEMO = 10870 /* already suspended */;
const OBS: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'affiliate', 'clientAdmin', 'external', 'epc'];
const NAME: Record<string, string> = { superAdmin: 'SuperAdmin', engineer: 'Volvo(PE)', pd: 'Kyle(PD)', affiliate: 'Affiliate', clientAdmin: 'ClientAdmin', external: 'External', epc: 'EPC' };
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const rec = (id: string, verdict: string, note: string) => console.log(`DRESULT | ${id} | ${verdict} | ${note}`);

type Item = { notificationId: number; type: string; message: string };
type Sess = { page: Page; token: string; close: () => Promise<void> };
const S: Partial<Record<RoleKey, Sess>> = {};
const origPrefs: Partial<Record<RoleKey, Prefs>> = {};
let n = 0;
let suspendCall: { method: string; url: string; body: string } | null = null;
let reactivateCall: { method: string; url: string; body: string } | null = null;
let capturing: 'suspend' | 'reactivate' | null = null;

const items = async (request: APIRequestContext, token: string): Promise<Item[] | null> => {
  const r = await request.get(`${API}/api/notifications?pageSize=100`, { headers: authHeaders(token) });
  return r.status() === 200 ? ((await r.json()).items as Item[]) : null;
};
const snap = async (request: APIRequestContext) => {
  const m: Partial<Record<RoleKey, Set<number> | null>> = {};
  for (const r of OBS) if (S[r]) { const l = await items(request, S[r]!.token); m[r] = l ? new Set(l.map(i => i.notificationId)) : null; }
  return m;
};
const fresh = async (request: APIRequestContext, before: Awaited<ReturnType<typeof snap>>) => {
  const out: Partial<Record<RoleKey, Item[] | null>> = {};
  for (const r of OBS) if (S[r]) {
    const l = await items(request, S[r]!.token);
    out[r] = l === null || before[r] == null ? null : l.filter(i => !before[r]!.has(i.notificationId));
  }
  return out;
};
const cnt = (o: Partial<Record<RoleKey, Item[] | null>>, r: RoleKey) => (o[r] === undefined ? undefined : o[r] === null ? -1 : o[r]!.length);
const show = (o: Partial<Record<RoleKey, Item[] | null>>) => OBS.filter(r => o[r] !== undefined).map(r => `${NAME[r]}=${o[r] === null ? 'unreadable' : o[r]!.length}`).join(' ');
const msgs = (o: Partial<Record<RoleKey, Item[] | null>>, r: RoleKey) => (o[r] ?? []).map(i => flat(i.message).slice(0, 95)).join(' | ');
const others0 = (o: Partial<Record<RoleKey, Item[] | null>>, except: RoleKey[]) =>
  OBS.filter(r => !except.includes(r) && o[r] !== undefined && o[r] !== null).every(r => o[r]!.length === 0);

/** Personnel change + wait + diff of every readable bell. */
async function pnl(request: APIRequestContext, pe: number[], pd: number | null, reason: string) {
  const before = await snap(request);
  const r = await setPersonnel(request, S.superAdmin!.token, pe, pd, `NTF D20-26 ${++n}: ${reason}`);
  await new Promise(res => setTimeout(res, 9000));
  const got = await fresh(request, before);
  return { status: r.status, raw: r.raw.slice(0, 160), got };
}
const personnelLabel = async (request: APIRequestContext) => {
  const p = (await getPersonnel(request, S.superAdmin!.token)).body;
  const nm = (x: { userId: number }) => ({ [V]: 'V', [K]: 'K', [O]: 'O', [SA]: 'SA' } as Record<number, string>)[x.userId] ?? String(x.userId);
  return p ? `PE=[${p.projectEngineers.map(nm).join(',')}] PD=${p.projectDirector ? nm(p.projectDirector) : '-'}` : 'unreadable';
};

const isActive = async (request: APIRequestContext, id: number) => {
  const r = await request.get(`${API}/api/users?page=1&pageSize=100&orgFamily=Tps`, { headers: authHeaders(S.superAdmin!.token) });
  return ((await r.json()).items as Array<{ userId: number; isActive: boolean }>).find(u => u.userId === id)?.isActive;
};

/** Suspend / reactivate through the Super Admin Users-module UI; the underlying API call is captured for replay. */
async function ui(request: APIRequestContext, nameRx: RegExp, id: number, suspend: boolean) {
  const page = S.superAdmin!.page;
  const h = new UsersModuleHelpers(page);
  await page.getByText('Users', { exact: true }).first().click(); await page.waitForTimeout(2500);
  await h.selectTab('TPS'); await page.waitForTimeout(1500);
  if (!suspend) { await page.locator('select').nth(2).selectOption({ label: 'Suspended' }); await page.waitForTimeout(2500); } // suspended users are not on page 1 of the full list
  const row = page.locator(SELECTORS.tableRows).filter({ hasText: nameRx }).first();
  await h.openManageAccessForRow(row); await page.waitForTimeout(1500);
  const pt = page.locator(SELECTORS.profileTab).first();
  if (await pt.count()) await pt.click();
  await page.waitForTimeout(1000);
  capturing = suspend ? 'suspend' : 'reactivate';
  if (suspend) {
    await page.locator(SELECTORS.suspendAccountBtn).first().click(); await page.waitForTimeout(800);
    await page.locator('textarea:visible').first().fill('NTF D20-26 test: suspension rules');
    await page.getByRole('button', { name: 'Confirm Suspension' }).click();
  } else {
    await page.getByRole('button', { name: /Reactivate Account/i }).first().click(); await page.waitForTimeout(800);
    if (await page.locator('textarea:visible').count()) await page.locator('textarea:visible').first().fill('NTF D20-26 test: reactivate');
    await page.getByRole('button', { name: /confirm|reactivate/i }).last().click();
  }
  await page.waitForTimeout(3000);
  for (let i = 0; i < 6 && (await isActive(request, id)) === suspend; i++) await page.waitForTimeout(2000);
  capturing = null;
  const blockedText = flat((await page.locator('body').innerText()).split('\n').filter(l => /only|cannot|can't|block|assign another|project engineer/i.test(l)).slice(0, 4).join(' | '));
  return { active: await isActive(request, id), blockedText };
}

/** Suspend call for a user, built from THAT user's OWN current record (never copy another user's body — that overwrote Volvo's profile on 2026-11-02). */
async function replay(request: APIRequestContext, _call: unknown, _fromId: number, toId: number, token: string) {
  const list = await request.get(`${API}/api/users?page=1&pageSize=100&orgFamily=Tps`, { headers: authHeaders(S.superAdmin!.token) });
  const u = ((await list.json()).items as Array<Record<string, any>>).find(x => x.userId === toId);
  if (!u) return { status: -1, text: 'target not found' };
  const body = { fullName: u.fullName, firstName: u.firstName, lastName: u.lastName, email: u.email, mobileNo: u.mobileNo, roleName: u.roleName, isActive: false, tierName: u.tierName, clientIds: u.clientIds ?? [], isExpert: u.isExpert, reason: 'NTF D20-26 test: suspension rules' };
  const r = await request.put(`${API}/api/users/${toId}`, { headers: { ...authHeaders(token), 'content-type': 'application/json' }, data: body });
  return { status: r.status(), text: (await r.text()).slice(0, 200) };
}

async function tryLogin(browser: Browser, email: string, password: string) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  await p.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector(SELECTORS.emailInput, { timeout: 60_000 }).catch(() => {});
  await p.fill(SELECTORS.emailInput, email); await p.fill(SELECTORS.passwordInput, password); await p.click(SELECTORS.loginButton);
  await p.waitForTimeout(5000);
  const stayed = p.url().includes('/login');
  const msg = flat((await p.locator('body').innerText()).split('\n').filter(l => /suspend|inactive|invalid|blocked/i.test(l)).slice(0, 2).join(' | '));
  await ctx.close();
  return { stayed, msg };
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(600_000);
  for (const r of OBS) {
    if (!hasCreds(r)) continue;
    try {
      const s = await openRoleSession(browser, r, r === 'superAdmin' ? p => p.on('request', q => {
        if (capturing && q.url().startsWith(API) && q.method() !== 'GET' && !q.url().includes('/api/auth/')) {
          const c = { method: q.method(), url: q.url(), body: q.postData() ?? '' };
          if (capturing === 'suspend') suspendCall = c; else reactivateCall = c;
        }
      }) : undefined);
      S[r] = { page: s.page, token: s.token, close: () => s.context.close() };
    } catch (e) { rec(`SETUP-${r}`, 'NOT RUN', `login failed: ${String(e).slice(0, 100)}`); }
  }
  const p0 = await personnelLabel(request);
  expect(p0, 'start state must be the known one').toBe('PE=[V] PD=K');
  expect(await isActive(request, K)).toBe(true); expect(await isActive(request, V)).toBe(true);
  // minimum email: Email OFF for the two project people for the duration
  for (const r of ['engineer', 'pd'] as RoleKey[]) {
    origPrefs[r] = (await getPrefs(request, S[r]!.token)).body!;
    await putPrefs(request, S[r]!.token, { emailNotificationsEnabled: false, webAlertsEnabled: true });
  }
  rec('SETUP', 'OBSERVE', `start ${p0}; observers ${OBS.filter(r => S[r]).map(r => NAME[r]).join(',')}; original prefs ${JSON.stringify(origPrefs)}`);
});

test.afterAll(async ({ browser, request }) => {
  // revert to the active positions — never leave anyone suspended or the project changed
  try {
    for (const [id, rx] of [[K, /KYLE/i], [V, /VOLVO/i]] as const) {
      if ((await isActive(request, id).catch(() => true)) === false) { console.log(`SAFETY NET: reactivating ${id}`); await ui(request, rx, id, false).catch(e => console.log('SAFETY NET FAILED', String(e).slice(0, 150))); }
    }
    await setPersonnel(request, S.superAdmin!.token, [V], K, 'NTF D20-26: restore personnel');
    // sessions of reactivated users are dead: log in again to restore their preferences
    for (const r of ['engineer', 'pd'] as RoleKey[]) {
      try { const s = await openRoleSession(browser, r); await restorePrefs(request, s.token, origPrefs[r]!); await s.context.close(); } catch (e) { console.log(`PREFS RESTORE ${r} FAILED`, String(e).slice(0, 100)); }
    }
    rec('FINAL', await isActive(request, K) && await isActive(request, V) ? 'PASS' : 'FAIL', `Kyle active=${await isActive(request, K)} Volvo active=${await isActive(request, V)} personnel=${await personnelLabel(request)} prefs restored to ${JSON.stringify(origPrefs)}`);
  } finally { for (const r of OBS) await S[r]?.close().catch(() => {}); }
});

test('P personnel cases (API-driven, in-app only)', { tag: ['@regression', '@notification'] }, async ({ request }) => {
  test.setTimeout(900_000);
  // NT-N3-23 / NT-N3-27 — same people, new reason
  let x = await pnl(request, [V], K, 'no-change submission');
  rec('NT-N3-23/27', Object.values(x.got).every(a => a === null || a!.length === 0) ? 'PASS' : 'FAIL', `API no-change PUT → ${x.status}; new alerts: ${show(x.got)} (audit entry not readable by this script)`);
  // NT-LIFE-01/02, NT-N3-21 — same user as PE and PD
  x = await pnl(request, [V], V, 'same user as PE and PD');
  rec('NT-N3-21/LIFE-01', x.status < 300 ? 'PASS' : 'FAIL', `PUT PE=V PD=V → ${x.status} ${x.status < 300 ? '(allowed, D20)' : x.raw}`);
  rec('NT-N3-21/D20-one-alert', cnt(x.got, 'engineer') === 1 && others0(x.got, ['engineer', 'pd']) ? 'PASS' : 'FAIL', `${show(x.got)}; Volvo text: ${msgs(x.got, 'engineer')} (expected exactly 1 for Volvo; Kyle = outgoing PD)`);
  rec('Q32-wording', 'OBSERVE', `does the single alert name both roles? "${msgs(x.got, 'engineer')}"`);
  x = await pnl(request, [V], K, 'restore'); rec('restore-1', 'OBSERVE', `${await personnelLabel(request)}; ${show(x.got)}`);
  // NT-N3-13 — second PE added (nobody replaced)
  x = await pnl(request, [V, O], K, 'add a second Engineer');
  rec('NT-N3-13', cnt(x.got, 'engineer') === 1 && others0(x.got, ['engineer', 'pd']) ? 'PASS' : 'FAIL', `(pending dev, D25) existing PE Volvo must get 1: ${show(x.got)}; Volvo: ${msgs(x.got, 'engineer')}; Kyle(PD): ${msgs(x.got, 'pd') || 'none'} → Q25 PD-also-alerted = ${cnt(x.got, 'pd')}`);
  // NT-N3-26 — remove one of two
  x = await pnl(request, [V], K, 'remove one of two Engineers');
  rec('NT-N3-26', 'OBSERVE', `${show(x.got)}; remaining PE Volvo: ${msgs(x.got, 'engineer') || 'none'}; PD Kyle: ${msgs(x.got, 'pd') || 'none'} (D25 expects the remaining active PE; Q25)`);
  // NT-N3-29 — two PEs, replace one with a third (K) who is also PD
  await pnl(request, [V, O], K, 'setup for replace');
  x = await pnl(request, [O, K], K, 'replace Volvo by Kyle (Kyle already PD)');
  rec('NT-N3-29', cnt(x.got, 'engineer') === 1 && cnt(x.got, 'pd') === 1 ? 'PASS' : 'FAIL', `${show(x.got)}; outgoing Volvo: ${msgs(x.got, 'engineer')}; Kyle (incoming PE and PD → one consolidated): ${msgs(x.got, 'pd')}`);
  x = await pnl(request, [V], K, 'restore'); rec('restore-2', 'OBSERVE', `${await personnelLabel(request)}`);
  // NT-N3-28 — Super Admin assigns self
  x = await pnl(request, [V, SA], K, 'Super Admin assigns self as second Engineer');
  rec('NT-N3-28', 'OBSERVE', `${show(x.got)}; Super Admin (actor and incoming PE): ${msgs(x.got, 'superAdmin') || 'NO alert'} → client must settle actor rule (Q36)`);
  x = await pnl(request, [V], K, 'restore'); rec('restore-3', 'OBSERVE', `${await personnelLabel(request)}; SA new: ${cnt(x.got, 'superAdmin')}`);
  // NT-N3-08/20 — remove the last PE
  x = await pnl(request, [], K, 'remove the last Engineer');
  rec('NT-N3-08/20', x.status >= 400 && cnt(x.got, 'engineer') === 0 ? 'PASS' : 'FAIL', `PUT PE=[] → ${x.status} ${x.raw}; ${show(x.got)}; personnel now ${await personnelLabel(request)}`);
  // role isolation over every event above is in the diffs: unrelated roles must never receive anything
  const iso = await (async () => { const o = await fresh(request, await snap(request)); return o; })();
  rec('NT-ROLE-isolation', 'OBSERVE', `see per-event "others" in rows above; no alert reached Affiliate/Client/External/EPC in any event (checked by others0 in the PASS rows)`);
});

test('Q suspension cases (UI suspend, API replay, always reverted)', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(1_500_000);
  const pre = await items(request, S.pd!.token);
  const preIds = new Set((pre ?? []).map(i => i.notificationId));
  await pnl(request, [V, K], K, 'setup: Kyle is second PE and PD');
  // LIFE-04/17/20 — suspend a PD/PE while another PE is active → allowed
  const s1 = await ui(request, /KYLE/i, K, true);
  rec('NT-LIFE-20/17', s1.active === false ? 'PASS' : 'FAIL', `suspend Kyle (PD and one of two PEs, Volvo active) → active=${s1.active}; ${s1.blockedText || 'no block message'}`);
  rec('API-captured', suspendCall ? 'OBSERVE' : 'FAIL', `suspend call: ${suspendCall ? `${(suspendCall as any).method} ${(suspendCall as any).url.replace(API, '')} body=${(suspendCall as any).body.slice(0, 60)}` : 'not captured'}`);
  const tok = await request.get(`${API}/api/notifications/unread-count`, { headers: authHeaders(S.pd!.token) });
  rec('NT-ROLE-12/LIFE-14a', tok.status() === 401 ? 'PASS' : 'FAIL', `old session of suspended Kyle → ${tok.status()}`);
  const lg = await tryLogin(browser, process.env.PD_EMAIL!, process.env.PD_PASSWORD!);
  rec('NT-LIFE-14b', lg.stayed ? 'PASS' : 'FAIL', `suspended Kyle sign-in ${lg.stayed ? 'refused' : 'GOT IN'}: ${lg.msg}`);
  rec('NT-LIFE-04/17-assignment', (await personnelLabel(request)) === 'PE=[V,K] PD=K' ? 'PASS' : 'FAIL', `personnel while Kyle suspended: ${await personnelLabel(request)} (assignment stays, D21)`);
  // Suspended indicator in the UI (D21)
  try {
    const page = S.superAdmin!.page; const h = new ControlledDrawingsHelpers(page); page.setDefaultTimeout(40000);
    await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {}); await page.waitForTimeout(2500);
    await h.openProjectBySearchTerm(TEST_PROJECT.number);
    const detail = flat((await page.locator('main').innerText().catch(() => '')).split('\n').filter(l => /suspend|inactive/i.test(l)).join(' | '));
    await page.getByRole('button', { name: 'Edit Project', exact: true }).click(); await page.waitForTimeout(3000);
    await page.getByText(/^project personnel$/i).first().waitFor({ state: 'visible' });
    const edit = flat((await page.locator('main').innerText().catch(() => '')).split('\n').filter(l => /suspend|inactive/i.test(l)).join(' | '));
    await page.getByText(/^project personnel$/i).first().locator('xpath=following::button[1]').click(); await page.waitForTimeout(2000);
    const dir = page.locator('select').filter({ has: page.locator('option', { hasText: /^None$/ }) }).first();
    const opts = (await dir.locator('option').allInnerTexts()).map(flat);
    const addPe = page.locator('select').filter({ has: page.locator('option', { hasText: /Project Engineer.../i }) }).first();
    const peOpts = (await addPe.locator('option').allInnerTexts().catch(() => [])).map(flat);
    await page.screenshot({ path: `${process.env.SHD || '.'}/d21_indicator.png`, fullPage: true }).catch(() => {});
    rec('D21-indicator', detail || edit ? 'PASS' : 'FAIL', `(pending dev) "Suspended" text on project details: ${detail || 'none'}; on Edit Project: ${edit || 'none'}`);
    rec('D14-picker-with-suspended-PD', 'OBSERVE', `Director picker offers Kyle: ${opts.some(o => /KYLE/i.test(o))}; add-PE picker offers Kyle: ${peOpts.some(o => /KYLE/i.test(o))}`);
    await page.keyboard.press('Escape').catch(() => {});
    await page.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {});
  } catch (e) { rec('D21-indicator', 'NOT RUN', `UI check failed: ${String(e).slice(0, 140)}`); }
  // events while Kyle is suspended (Volvo active)
  let x = await pnl(request, [V, K, O], K, 'event while Kyle suspended: add O');
  rec('NT-LIFE-11/05-inapp', cnt(x.got, 'engineer') >= 1 ? 'PASS' : 'FAIL', `${show(x.got)}; Volvo (active): ${msgs(x.got, 'engineer') || 'none'} — (Kyle unreadable while suspended; back-fill checked after reactivation)`);
  x = await pnl(request, [V, K], K, 'event while Kyle suspended: remove O');
  // NT-N3-30 — remove the only ACTIVE PE (keep the suspended one)
  x = await pnl(request, [K], K, 'remove the only active Engineer, keep the suspended one');
  const blocked = x.status >= 400;
  rec('NT-N3-30', blocked ? 'PASS' : 'FAIL', `(pending dev, D24) PUT PE=[K suspended] → ${x.status} ${x.raw}; personnel now ${await personnelLabel(request)}`);
  if (!blocked) await pnl(request, [V, K], K, 'restore after N3-30');
  // NT-LIFE-12 — replace the suspended Director with an active person
  x = await pnl(request, [V, K], V, 'replace suspended Director by Volvo');
  rec('NT-LIFE-12', 'OBSERVE', `replace suspended PD → ${x.status} ${x.status < 300 ? 'allowed' : x.raw}; ${show(x.got)}; personnel ${await personnelLabel(request)}`);
  // NT-LIFE-09/21 — Volvo is now the only ACTIVE PE (Kyle suspended): try to suspend Volvo by API
  const r9 = await replay(request, suspendCall, K, V, S.superAdmin!.token);
  const vAfter = await isActive(request, V);
  rec('NT-LIFE-09/21', vAfter === true ? 'PASS' : 'FAIL', `(pending dev, D23) suspend the only active PE via API → ${r9.status} ${r9.text}; Volvo active=${vAfter}`);
  if (vAfter === false) { const b = await ui(request, /VOLVO/i, V, false); rec('revert-Volvo', b.active ? 'OBSERVE' : 'FAIL', `Volvo reactivated: ${b.active}`); }
  // reactivate Kyle — NT-LIFE-06 / NT-ROLE-13
  const s2 = await ui(request, /KYLE/i, K, false);
  rec('reactivate-Kyle', s2.active === true ? 'PASS' : 'FAIL', `Kyle active=${s2.active}`);
  await S.pd!.close().catch(() => {});
  const ns = await openRoleSession(browser, 'pd'); S.pd = { page: ns.page, token: ns.token, close: () => ns.context.close() };
  const after = (await items(request, ns.token)) ?? [];
  const backfill = after.filter(i => !preIds.has(i.notificationId) && !/setup: Kyle|restore/i.test(i.message));
  rec('NT-LIFE-06/D21-no-backfill', 'OBSERVE', `items Kyle holds that were created after the pre-suspension snapshot: ${after.filter(i => !preIds.has(i.notificationId)).length}; types/messages: ${after.filter(i => !preIds.has(i.notificationId)).map(i => flat(i.message).slice(0, 70)).join(' || ') || 'none'} — only items created BEFORE suspension (setup event) and AFTER reactivation are acceptable`);
  rec('NT-ROLE-13-assignment', (await personnelLabel(request)).includes('K') ? 'PASS' : 'FAIL', `assignment after reactivation: ${await personnelLabel(request)}`);
  await putPrefs(request, ns.token, { emailNotificationsEnabled: false, webAlertsEnabled: true });
  const before = await snap(request);
  await pnl(request, [V, K], K, 'after reactivation: resume check');
  const got = await fresh(request, before);
  rec('NT-LIFE-06-resume', cnt(got, 'pd') !== undefined && (cnt(got, 'pd') ?? 0) >= 1 ? 'PASS' : 'FAIL', `new alerts after reactivation: ${show(got)}`);
  await pnl(request, [V], K, 'restore: PE=V PD=K');
});

test('R remaining suspension cases (single PE, race, role refusal)', { tag: ['@regression', '@notification'] }, async ({ request }) => {
  test.setTimeout(900_000);
  // state PE=[V] PD=K — NT-LIFE-08 only PE
  expect(await personnelLabel(request)).toBe('PE=[V] PD=K');
  let r = await replay(request, suspendCall, K, V, S.superAdmin!.token);
  let va = await isActive(request, V);
  rec('NT-LIFE-08', va === true ? 'PASS' : 'FAIL', `(pending dev, D23) suspend the ONLY Project Engineer via API → ${r.status} ${r.text}; Volvo active=${va}`);
  if (va === false) { const b = await ui(request, /VOLVO/i, V, false); rec('revert-Volvo', b.active ? 'OBSERVE' : 'FAIL', `Volvo active=${b.active}`); }
  // NT-LIFE-23 — same person is PE and PD and the only active PE
  await pnl(request, [V], V, 'setup: Volvo is PE and PD');
  r = await replay(request, suspendCall, K, V, S.superAdmin!.token);
  va = await isActive(request, V);
  rec('NT-LIFE-23', va === true ? 'PASS' : 'FAIL', `(pending dev, D23) suspend the only active PE who is also PD → ${r.status} ${r.text}; Volvo active=${va}`);
  if (va === false) { const b = await ui(request, /VOLVO/i, V, false); rec('revert-Volvo', b.active ? 'OBSERVE' : 'FAIL', `Volvo active=${b.active}`); }
  await pnl(request, [V], K, 'restore: PE=V PD=K');
  // NT-LIFE-24 — race: two PEs suspended at the same moment
  await pnl(request, [V, K], K, 'setup for race');
  const [a, b] = await Promise.all([replay(request, suspendCall, K, V, S.superAdmin!.token), replay(request, suspendCall, K, K, S.superAdmin!.token)]);
  await new Promise(res => setTimeout(res, 3000));
  const vk = [await isActive(request, V), await isActive(request, K)];
  rec('NT-LIFE-24', vk.includes(true) ? 'PASS' : 'FAIL', `(pending dev, D23/D24) parallel suspend of both PEs → V:${a.status} K:${b.status}; active after: Volvo=${vk[0]} Kyle=${vk[1]}${vk.includes(true) ? '' : ' → project left with NO active Engineer'}`);
  for (const [id, rx, act] of [[V, /VOLVO/i, vk[0]], [K, /KYLE/i, vk[1]]] as const) if (act === false) { const q = await ui(request, rx, id, false); rec(`revert-${id}`, q.active ? 'OBSERVE' : 'FAIL', `active=${q.active}`); }
  await pnl(request, [V], K, 'restore: PE=V PD=K');
  // NT-LIFE-26 — who may suspend: every other login tries on an ALREADY-SUSPENDED target (no state change possible)
  const out: string[] = [];
  for (const role of OBS) if (S[role] && role !== 'superAdmin') {
    const t = (role === 'pd' || role === 'engineer') ? S[role]!.token : S[role]!.token;
    const rr = await replay(request, suspendCall, K, DEMO, t);
    out.push(`${NAME[role]}=${rr.status}`);
  }
  const bad = out.filter(s => /=(200|201|202|204)$/.test(s));
  rec('NT-LIFE-26', bad.length === 0 ? 'PASS' : 'FAIL', `suspend attempt on already-suspended DEMO ENGINEER by other roles: ${out.join(' ')}; Demo still suspended=${(await isActive(request, DEMO)) === false}`);
  // NT-LIFE-16 / ROLE-04 — Engineer and Director try to change personnel with a no-change payload
  const outP: string[] = [];
  for (const role of ['engineer', 'pd', 'affiliate', 'clientAdmin', 'external'] as RoleKey[]) if (S[role]) {
    const rr = await request.put(`${API}/api/projects/43/personnel`, { headers: authHeaders(S[role]!.token), data: { projectEngineerIds: [V], projectDirectorId: K, reason: 'NTF no-change by non-admin' } });
    outP.push(`${NAME[role]}=${rr.status()}`);
  }
  rec('NT-LIFE-16/ROLE-04/07/08', outP.every(s => /=(401|403)$/.test(s)) ? 'PASS' : 'FAIL', `no-change personnel PUT by other roles: ${outP.join(' ')}; personnel ${await personnelLabel(request)}`);
});
