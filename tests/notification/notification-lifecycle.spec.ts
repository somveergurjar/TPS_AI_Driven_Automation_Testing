// Notifications only reach ACTIVE TPS Engineers — not suspended ones (user rule, 2026-10-26). Project 2609-01 only.
// Subjects: KYLE CHAPS (Project Director, id 10877) and VOLVO USER'S (Project Engineer, id 10787); each is suspended through the Super Admin's
// Users module (Manage Access → Profile → Suspend Account, reason required) and reactivated again. Final state is restored in afterAll:
// both ACTIVE, PE = VOLVO, PD = KYLE, switches as found.
//
// "Disabled": the TPS Users tab has only Active / Invitation Pending / Suspended and no "Disable Account" control (Profile tab offers
// Suspend Account / Reactivate Account) — recorded as a finding, not tested as a state.
//
// Event source: Super Admin removes / sets the Director (matrix N3). Removing → outgoing PD + PE alerted; setting → incoming PD + PE alerted.
import { test, expect, Page, APIRequestContext, Browser } from '@playwright/test';
import { API, RoleKey, authHeaders, getNotifications, getUnreadCount, openRoleSession } from './helpers';
import { UsersModuleHelpers, SELECTORS } from '../users_module/setup';
import { Prefs, getPersonnel, getPrefs, putPrefs, restorePrefs, setPersonnel } from './prefs-helpers';
import { TEST_CONFIG } from '../controlled_drawings_module/setup';

// each subject block is serial inside; a failure in one block must not skip the other
const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE', note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);
const KYLE = 10877, VOLVO = 10787, DEMO = 10870 /* already suspended */, JIMMY = 10845 /* TPS Affiliate */;

type Sess = { page: Page; token: string; close: () => Promise<void>; orig: Prefs };
const S: Partial<Record<RoleKey, Sess>> = {};
let pn = 0;
let origPersonnel: { pe: number[]; pd: number | null } | null = null;

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
type Item = { notificationId: number; type: string; message: string; createdAt: string };
const list = async (request: APIRequestContext, token: string) => ((await getNotifications(request, token, '?pageSize=100')).body?.items ?? []) as unknown as Item[];
const isActive = async (request: APIRequestContext, userId: number) => {
  const r = await request.get(`${API}/api/users?page=1&pageSize=100&orgFamily=Tps`, { headers: authHeaders(S.superAdmin!.token) });
  return ((await r.json()).items as Array<{ userId: number; isActive: boolean }>).find(u => u.userId === userId)?.isActive;
};
async function fire(request: APIRequestContext, kind: 'remove' | 'restore') {
  const r = await setPersonnel(request, S.superAdmin!.token, [VOLVO], kind === 'remove' ? null : KYLE, `NTF lifecycle ${++pn} ${kind}`);
  await new Promise(res => setTimeout(res, 9000));
  return r;
}

/** Suspend / reactivate through the Super Admin UI. */
async function setSuspended(request: APIRequestContext, nameRx: RegExp, userId: number, suspend: boolean) {
  const page = S.superAdmin!.page;
  const h = new UsersModuleHelpers(page);
  await page.getByText('Users', { exact: true }).first().click();
  await page.waitForTimeout(2500);
  await h.selectTab('TPS');
  await page.waitForTimeout(1500);
  const row = page.locator(SELECTORS.tableRows).filter({ hasText: nameRx }).first();
  await h.openManageAccessForRow(row);
  await page.waitForTimeout(1500);
  const pt = page.locator(SELECTORS.profileTab).first();
  if (await pt.count()) await pt.click();
  await page.waitForTimeout(1000);
  if (suspend) {
    await page.locator(SELECTORS.suspendAccountBtn).first().click();
    await page.waitForTimeout(800);
    await page.locator('textarea:visible').first().fill('NTF lifecycle test: checking notifications for a suspended engineer');
    await page.getByRole('button', { name: 'Confirm Suspension' }).click();
  } else {
    await page.getByRole('button', { name: /Reactivate Account/i }).first().click();
    await page.waitForTimeout(800);
    if (await page.locator('textarea:visible').count()) await page.locator('textarea:visible').first().fill('NTF lifecycle test: reactivate');
    const confirm = page.getByRole('button', { name: /confirm|reactivate/i }).last();
    await confirm.click();
  }
  await page.waitForTimeout(3000);
  for (let i = 0; i < 6 && (await isActive(request, userId)) === suspend; i++) await page.waitForTimeout(2000);
  expect(await isActive(request, userId), `${suspend ? 'suspend' : 'reactivate'} took effect`).toBe(!suspend);
}

/** A fresh login attempt in its own context: does the app let a suspended user in? */
async function tryLogin(browser: Browser, role: RoleKey) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  const email = role === 'pd' ? process.env.PD_EMAIL! : process.env.ENGINEER_EMAIL!;
  const password = role === 'pd' ? process.env.PD_PASSWORD! : process.env.ENGINEER_PASSWORD!;
  await p.goto(TEST_CONFIG.loginUrl, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('input[type="email"], input[name="email"], input[placeholder*="mail" i]', { timeout: 60_000 }).catch(() => {});
  await p.fill(SELECTORS.emailInput, email);
  await p.fill(SELECTORS.passwordInput, password);
  await p.click(SELECTORS.loginButton);
  await p.waitForTimeout(5000);
  const stayed = p.url().includes('/login');
  const msg = flat((await p.locator('body').innerText()).split('\n').filter(l => /suspend|disabled|inactive|not active|invalid|deactivated|blocked/i.test(l)).slice(0, 3).join(' | '));
  await ctx.close();
  return { stayed, msg };
}

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(480_000);
  for (const r of ['superAdmin', 'pd', 'engineer'] as RoleKey[]) {
    const s = await openRoleSession(browser, r);
    S[r] = { page: s.page, token: s.token, close: () => s.context.close(), orig: (await getPrefs(request, s.token)).body! };
    console.log(`ORIGINAL PREFS ${r}`, JSON.stringify(S[r]!.orig));
  }
  const p = (await getPersonnel(request, S.superAdmin!.token)).body!;
  origPersonnel = { pe: p.projectEngineers.map(e => e.userId), pd: p.projectDirector?.userId ?? null };
  console.log('ORIGINAL PERSONNEL', JSON.stringify(origPersonnel));
  expect(origPersonnel).toEqual({ pe: [VOLVO], pd: KYLE });
  expect(await isActive(request, KYLE)).toBe(true);
  expect(await isActive(request, VOLVO)).toBe(true);
});

test.afterAll(async ({ request }) => {
  // Safety net: never leave an engineer suspended or the project without its people.
  for (const [id, rx] of [[KYLE, /KYLE/i], [VOLVO, /VOLVO/i]] as const) {
    if ((await isActive(request, id).catch(() => true)) === false) {
      console.log(`SAFETY NET: ${id} still suspended — reactivating`);
      await setSuspended(request, rx, id, false).catch(e => console.log('SAFETY NET FAILED', String(e).slice(0, 160)));
    }
  }
  if (origPersonnel && S.superAdmin) console.log('PERSONNEL RESTORED', (await setPersonnel(request, S.superAdmin.token, origPersonnel.pe, origPersonnel.pd, 'NTF lifecycle: restore personnel')).status);
  for (const r of ['pd', 'engineer', 'superAdmin'] as RoleKey[]) if (S[r]) console.log(`PREFS RESTORED ${r}`, await restorePrefs(request, S[r]!.token, S[r]!.orig));
  for (const r of Object.keys(S) as RoleKey[]) await S[r]!.close().catch(() => {});
});

test.describe('A. Who can be given the Director / Engineer role (D14: Active TPS Engineer or Super Admin only)', () => {
  test('LC-01 assigning a suspended user, an affiliate, or an unknown id is refused', { tag: ['@regression', '@notification'] }, async ({ request }) => {
    const cases: Array<[string, number[], number | null]> = [
      ['suspended Demo Engineer as Director', [VOLVO], DEMO],
      ['suspended Demo Engineer as an extra Engineer', [VOLVO, DEMO], KYLE],
      ['TPS Affiliate (Jimmy) as Director', [VOLVO], JIMMY],
      ['TPS Affiliate (Jimmy) as an extra Engineer', [VOLVO, JIMMY], KYLE],
      ['unknown user id 99999999 as Director', [VOLVO], 99999999],
    ];
    for (const [label, pe, pd] of cases) {
      const r = await setPersonnel(request, S.superAdmin!.token, pe, pd, `NTF eligibility ${label}`);
      const now = (await getPersonnel(request, S.superAdmin!.token)).body!;
      const changed = now.projectDirector?.userId !== KYLE || now.projectEngineers.length !== 1;
      rec(`LC-01/${label}`, r.status >= 400 && r.status < 500 && !changed ? 'PASS' : 'FAIL', `PUT → ${r.status} ${r.raw.slice(0, 90)}; personnel changed = ${changed}`);
      if (changed) await setPersonnel(request, S.superAdmin!.token, [VOLVO], KYLE, 'NTF eligibility: restore');
      expect(r.status, label).toBeLessThan(500);
      expect(r.status, `${label} must be refused`).toBeGreaterThanOrEqual(400);
    }
  });
});

for (const subject of [
  { role: 'pd' as RoleKey, label: 'Project Director (Kyle)', id: KYLE, rx: /KYLE/i, control: 'engineer' as RoleKey },
  { role: 'engineer' as RoleKey, label: "Project Engineer (Volvo)", id: VOLVO, rx: /VOLVO/i, control: 'pd' as RoleKey },
]) {
  test.describe(`B. Suspended ${subject.label}`, () => {
    test.describe.configure({ mode: 'serial' });
    let beforeIds = new Set<number>(); let beforeCtl = new Set<number>(); let oldToken = '';

    test(`LC-${subject.role}-01 suspend: signed out at once, cannot sign in, old session is dead`, { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
      test.setTimeout(300_000);
      await putPrefs(request, S[subject.role]!.token, { ...S[subject.role]!.orig, webAlertsEnabled: true });
      await putPrefs(request, S[subject.control]!.token, { ...S[subject.control]!.orig, webAlertsEnabled: true });
      oldToken = S[subject.role]!.token;
      beforeIds = new Set((await list(request, oldToken)).map(i => i.notificationId));
      beforeCtl = new Set((await list(request, S[subject.control]!.token)).map(i => i.notificationId));
      await setSuspended(request, subject.rx, subject.id, true);
      const t = await request.get(`${API}/api/notifications/unread-count`, { headers: authHeaders(oldToken) });
      const g = await request.get(`${API}/api/notifications/preferences`, { headers: authHeaders(oldToken) });
      const p = await request.put(`${API}/api/notifications/preferences`, { headers: authHeaders(oldToken), data: S[subject.role]!.orig });
      rec(`LC-${subject.role}-01a`, t.status() === 401 && g.status() === 401 && p.status() === 401 ? 'PASS' : 'FAIL',
        `old session after suspension: unread-count ${t.status()}, GET prefs ${g.status()}, PUT prefs ${p.status()} (dialog promises "signed out straight away")`);
      const login = await tryLogin(browser, subject.role);
      rec(`LC-${subject.role}-01b`, login.stayed ? 'PASS' : 'FAIL', `suspended user ${login.stayed ? 'cannot sign in' : 'GOT IN'}; message: ${login.msg || '(none shown)'}`);
      expect(login.stayed).toBe(true);
      expect(t.status(), 'a suspended user must not keep a working session').toBe(401);
    });

    test(`LC-${subject.role}-02 events raised while suspended: the suspended user is not alerted, the active one still is`, { tag: ['@regression', '@notification'] }, async ({ request }) => {
      const r1 = await fire(request, 'remove');
      const r2 = await fire(request, 'restore');
      const ctl = (await list(request, S[subject.control]!.token)).filter(i => !beforeCtl.has(i.notificationId));
      rec(`LC-${subject.role}-02a`, 'OBSERVE', `personnel remove → ${r1.status}; set Director back to Kyle → ${r2.status} ${r2.raw.slice(0, 100)} (Kyle suspended: is a suspended user accepted as Director?)`);
      rec(`LC-${subject.role}-02b`, ctl.length >= 1 ? 'PASS' : 'FAIL', `active ${subject.control} received ${ctl.length} alert(s) from the same events: ${ctl.map(c => c.message.slice(0, 55)).join(' | ')}`);
      expect(ctl.length, 'the active recipient must still be alerted').toBeGreaterThanOrEqual(1);
    });

    test(`LC-${subject.role}-03 after reactivation: nothing was stored for the suspended period; alerts resume`, { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
      test.setTimeout(300_000);
      await setSuspended(request, subject.rx, subject.id, false);
      await S[subject.role]!.close().catch(() => {});
      const s = await openRoleSession(browser, subject.role);
      S[subject.role] = { ...S[subject.role]!, page: s.page, token: s.token, close: () => s.context.close() };
      const missed = (await list(request, s.token)).filter(i => !beforeIds.has(i.notificationId));
      rec(`LC-${subject.role}-03a`, missed.length === 0 ? 'PASS' : 'FAIL', `items created while suspended and visible after reactivation: ${missed.length}${missed.length ? ' → ' + missed.map(m => m.message.slice(0, 60)).join(' | ') : ''}`);
      const prefsKept = JSON.stringify((await getPrefs(request, s.token)).body) === JSON.stringify({ ...S[subject.role]!.orig, webAlertsEnabled: true });
      rec(`LC-${subject.role}-03b`, prefsKept ? 'PASS' : 'OBSERVE', `switches after reactivation: ${JSON.stringify((await getPrefs(request, s.token)).body)}`);
      // put the project back exactly as it was, then prove alerts reach the reactivated user again
      const mark = new Set((await list(request, s.token)).map(i => i.notificationId));
      await setPersonnel(request, S.superAdmin!.token, [VOLVO], null, `NTF lifecycle ${++pn} resume-remove`);
      await new Promise(res => setTimeout(res, 9000));
      await setPersonnel(request, S.superAdmin!.token, [VOLVO], KYLE, `NTF lifecycle ${++pn} resume-restore`);
      await new Promise(res => setTimeout(res, 9000));
      const resumed = (await list(request, s.token)).filter(i => !mark.has(i.notificationId));
      rec(`LC-${subject.role}-03c`, resumed.length >= 1 ? 'PASS' : 'FAIL', `alerts after reactivation: ${resumed.length} new (${resumed.map(r => r.message.slice(0, 50)).join(' | ')})`);
      expect(resumed.length, 'alerts must resume after reactivation').toBeGreaterThanOrEqual(1);
      expect(missed.length, 'nothing should have been created for the suspended period').toBe(0);
    });
  });
}
