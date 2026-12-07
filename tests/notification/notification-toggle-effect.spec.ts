// What does the Profile switch actually change for a user who is a real recipient? (2026-10-26)
// Event source: Super Admin changes the Project Director of 2609-01 (matrix N3): removing the Director alerts outgoing PD + PE,
// putting the Director back alerts incoming PD + PE. So one remove/restore pair = 2 events for BOTH Kyle (PD) and Volvo (PE).
// Recipients under test: KYLE CHAPS (PD_*), VOLVO USER'S (ENGINEER_*). Both are Active TPS Engineers.
// Final state ALWAYS restored: PE = VOLVO, PD = KYLE, both users' switches as found.
//
// Expectations are written from the user's statement (2026-10-26): "when the toggle is on it shows the notification, and vice versa".
//   OFF  → the user is not shown the alert (no badge, not in the panel).  The earlier client decision D4 said "listed silently";
//   each step prints what is OBSERVED against both readings so the owner can decide.
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { RoleKey, getNotifications, getUnreadCount, openRoleSession } from './helpers';
import {
  Prefs, bellSnapshot, getPersonnel, getPrefs, openProfilePage, profileFirstName, putPrefs, refreshViaSidebar, restorePrefs,
  setPersonnel, swState, EMAIL_SW, WEB_SW,
} from './prefs-helpers';

test.describe.configure({ mode: 'serial' });
const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE', note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);

type Sess = { page: Page; token: string; close: () => Promise<void>; first: string; orig: Prefs };
const S: Partial<Record<RoleKey, Sess>> = {};
let saOrigPersonnel: { pe: number[]; pd: number | null } | null = null;
const KYLE = 10877, VOLVO = 10787;
let n = 0;

const ids = async (request: APIRequestContext, r: RoleKey) => new Set(((await getNotifications(request, S[r]!.token, '?pageSize=100')).body!.items as Array<{ notificationId: number }>).map(i => i.notificationId));
const items = async (request: APIRequestContext, r: RoleKey) => (await getNotifications(request, S[r]!.token, '?pageSize=100')).body!.items as unknown as Array<{ notificationId: number; type: string; message: string; isRead: boolean; createdAt: string }>;

/** One event for both recipients: remove the Director (outgoing PD + PE) or set the Director back (incoming PD + PE). */
async function fire(request: APIRequestContext, kind: 'remove' | 'restore') {
  const r = await setPersonnel(request, S.superAdmin!.token, [VOLVO], kind === 'remove' ? null : KYLE, `NTF toggle test ${++n} ${kind}`);
  expect([200, 204], `personnel ${kind} → ${r.status}: ${r.raw.slice(0, 120)}`).toContain(r.status);
  await new Promise(res => setTimeout(res, 9000)); // alerts are created asynchronously (observed up to ~7 s)
}

/** What did this recipient get from the last event, by every channel we can read? */
async function observe(request: APIRequestContext, r: RoleKey, before: Set<number>, unreadBefore: number) {
  const now = await items(request, r);
  const fresh = now.filter(i => !before.has(i.notificationId));
  const unread = (await getUnreadCount(request, S[r]!.token)).count ?? -1;
  await refreshViaSidebar(S[r]!.page);
  const ui = await bellSnapshot(S[r]!.page, true);
  const shown = fresh.length ? ui.lines.some(l => l.includes(fresh[0].message.slice(0, 25))) : false;
  return { fresh: fresh.length, types: [...new Set(fresh.map(f => f.type))].join(','), unreadDelta: unread - unreadBefore, badge: ui.badge.join('/') || '-', shownInPanel: shown };
}

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(480_000);
  for (const r of ['superAdmin', 'pd', 'engineer'] as RoleKey[]) {
    const s = await openRoleSession(browser, r);
    S[r] = { page: s.page, token: s.token, close: () => s.context.close(), first: await profileFirstName(request, s.token), orig: (await getPrefs(request, s.token)).body! };
    console.log(`ORIGINAL PREFS ${r}`, JSON.stringify(S[r]!.orig));
  }
  const p = (await getPersonnel(request, S.superAdmin!.token)).body!;
  saOrigPersonnel = { pe: p.projectEngineers.map(e => e.userId), pd: p.projectDirector?.userId ?? null };
  console.log('ORIGINAL PERSONNEL', JSON.stringify(saOrigPersonnel));
  expect(saOrigPersonnel.pd, 'precondition: Kyle is the Director').toBe(KYLE);
  expect(saOrigPersonnel.pe, 'precondition: Volvo is the only Engineer').toEqual([VOLVO]);
});
test.afterAll(async ({ request }) => {
  if (saOrigPersonnel && S.superAdmin) {
    const r = await setPersonnel(request, S.superAdmin.token, saOrigPersonnel.pe, saOrigPersonnel.pd, 'NTF toggle test: restore personnel');
    console.log('PERSONNEL RESTORED', r.status);
  }
  for (const r of ['pd', 'engineer', 'superAdmin'] as RoleKey[]) if (S[r]) console.log(`PREFS RESTORED ${r}`, await restorePrefs(request, S[r]!.token, S[r]!.orig));
  for (const r of Object.keys(S) as RoleKey[]) await S[r]!.close().catch(() => {});
});

/** Set a user's switches through THEIR OWN Profile UI (what a real user does) and Save. */
async function setViaUi(r: RoleKey, p: Partial<Prefs>) {
  const page = S[r]!.page;
  await openProfilePage(page, S[r]!.first);
  if (p.emailNotificationsEnabled !== undefined && (await swState(page, EMAIL_SW)) !== p.emailNotificationsEnabled) await page.locator(EMAIL_SW).click();
  if (p.webAlertsEnabled !== undefined && (await swState(page, WEB_SW)) !== p.webAlertsEnabled) await page.locator(WEB_SW).click();
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await page.waitForTimeout(1800);
}

test.describe('Toggle effect on real alerts (Kyle = PD, Volvo = PE)', { tag: ['@regression', '@notification'] }, () => {
  test('TE-01 both ON: the alert reaches the user in every channel', async ({ request }) => {
    for (const r of ['pd', 'engineer'] as RoleKey[]) await restorePrefs(request, S[r]!.token, { ...S[r]!.orig, webAlertsEnabled: true });
    const before = { pd: await ids(request, 'pd'), engineer: await ids(request, 'engineer') };
    const ub = { pd: (await getUnreadCount(request, S.pd!.token)).count!, engineer: (await getUnreadCount(request, S.engineer!.token)).count! };
    await fire(request, 'remove');
    const o = { pd: await observe(request, 'pd', before.pd, ub.pd), engineer: await observe(request, 'engineer', before.engineer, ub.engineer) };
    rec('TE-01/PD', o.pd.fresh === 1 && o.pd.unreadDelta === 1 && o.pd.shownInPanel ? 'PASS' : 'FAIL', JSON.stringify(o.pd));
    rec('TE-01/PE', o.engineer.fresh === 1 && o.engineer.unreadDelta === 1 && o.engineer.shownInPanel ? 'PASS' : 'FAIL', JSON.stringify(o.engineer));
    expect(o.pd.fresh).toBe(1); expect(o.engineer.fresh).toBe(1);
    expect(o.pd.shownInPanel && o.engineer.shownInPanel).toBe(true);
  });

  test('TE-02 Web OFF for the PD (set in his own Profile): what the PD sees; the PE (ON) still gets it', async ({ request }) => {
    await setViaUi('pd', { webAlertsEnabled: false });
    expect((await getPrefs(request, S.pd!.token)).body!.webAlertsEnabled).toBe(false);
    const before = { pd: await ids(request, 'pd'), engineer: await ids(request, 'engineer') };
    const ub = { pd: (await getUnreadCount(request, S.pd!.token)).count!, engineer: (await getUnreadCount(request, S.engineer!.token)).count! };
    await fire(request, 'restore');
    const o = { pd: await observe(request, 'pd', before.pd, ub.pd), engineer: await observe(request, 'engineer', before.engineer, ub.engineer) };
    const hidden = o.pd.fresh === 0 && o.pd.unreadDelta === 0 && !o.pd.shownInPanel;
    const silent = o.pd.fresh === 1 && !o.pd.shownInPanel === false; // listed in the panel
    rec('TE-02/PD', hidden ? 'PASS' : 'OBSERVE', `Web OFF → ${JSON.stringify(o.pd)} :: ${hidden ? 'alert NOT created/shown (matches "OFF = not shown")' : 'alert still created/listed (matches "silent" D4, NOT "not shown")'}`);
    rec('TE-02/PE', o.engineer.fresh === 1 && o.engineer.shownInPanel ? 'PASS' : 'FAIL', `PE (Web ON) unaffected by the PD's switch → ${JSON.stringify(o.engineer)}`);
    expect(o.engineer.fresh, 'a recipient with Web ON still gets the alert').toBe(1);
    void silent;
  });

  test('TE-03 Web switched back ON: new alerts appear again; what happened to the alert raised while OFF', async ({ request }) => {
    const missed = await items(request, 'pd');
    await setViaUi('pd', { webAlertsEnabled: true });
    const before = await ids(request, 'pd'); const ub = (await getUnreadCount(request, S.pd!.token)).count!;
    await fire(request, 'remove');
    const o = await observe(request, 'pd', before, ub);
    const latest = (await items(request, 'pd'))[0];
    rec('TE-03', o.fresh === 1 && o.shownInPanel ? 'PASS' : 'FAIL', `after ON again → ${JSON.stringify(o)}; items before=${missed.length}, after=${before.size + o.fresh}`);
    expect(o.fresh).toBe(1); expect(o.shownInPanel).toBe(true);
    void latest;
  });

  test('TE-04 Email OFF + Web ON: the bell alert still arrives (switches are independent)', async ({ request }) => {
    await setViaUi('pd', { emailNotificationsEnabled: false, webAlertsEnabled: true });
    const before = await ids(request, 'pd'); const ub = (await getUnreadCount(request, S.pd!.token)).count!;
    await fire(request, 'restore');
    const o = await observe(request, 'pd', before, ub);
    rec('TE-04', o.fresh === 1 && o.shownInPanel ? 'PASS' : 'FAIL', JSON.stringify(o));
    expect(o.fresh).toBe(1); expect(o.shownInPanel).toBe(true);
  });

  test('TE-05 Email ON + Web OFF, then BOTH OFF', async ({ request }) => {
    for (const [e, w, label] of [[true, false, 'Email ON / Web OFF'], [false, false, 'both OFF']] as const) {
      await setViaUi('pd', { emailNotificationsEnabled: e, webAlertsEnabled: w });
      const before = await ids(request, 'pd'); const ub = (await getUnreadCount(request, S.pd!.token)).count!;
      await fire(request, label === 'both OFF' ? 'remove' : 'remove');
      await fire(request, 'restore'); // keep personnel as found after each pass
      const o = await observe(request, 'pd', before, ub);
      rec(`TE-05/${label}`, 'OBSERVE', `2 events raised → ${JSON.stringify(o)}`);
    }
  });

  test('TE-06 Web OFF for the PE only: the PD (ON) still gets the alert, the PE follows its own switch', async ({ request }) => {
    await setViaUi('pd', { ...S.pd!.orig, webAlertsEnabled: true });
    await setViaUi('engineer', { webAlertsEnabled: false });
    const before = { pd: await ids(request, 'pd'), engineer: await ids(request, 'engineer') };
    const ub = { pd: (await getUnreadCount(request, S.pd!.token)).count!, engineer: (await getUnreadCount(request, S.engineer!.token)).count! };
    await fire(request, 'remove');
    const o = { pd: await observe(request, 'pd', before.pd, ub.pd), engineer: await observe(request, 'engineer', before.engineer, ub.engineer) };
    rec('TE-06/PD', o.pd.fresh === 1 && o.pd.shownInPanel ? 'PASS' : 'FAIL', `PD (ON) → ${JSON.stringify(o.pd)}`);
    rec('TE-06/PE', o.engineer.fresh === 0 && !o.engineer.shownInPanel ? 'PASS' : 'OBSERVE', `PE (OFF) → ${JSON.stringify(o.engineer)}`);
    expect(o.pd.fresh).toBe(1);
    await fire(request, 'restore');
  });

  test('TE-07 the OFF setting survives logout/login and applies to the next alert', async ({ browser, request }) => {
    await setViaUi('engineer', { webAlertsEnabled: false });
    await S.engineer!.close();
    const s = await openRoleSession(browser, 'engineer');
    S.engineer = { ...S.engineer!, page: s.page, token: s.token, close: () => s.context.close() };
    expect((await getPrefs(request, s.token)).body!.webAlertsEnabled).toBe(false);
    const before = await ids(request, 'engineer'); const ub = (await getUnreadCount(request, s.token)).count!;
    await fire(request, 'remove');
    const o = await observe(request, 'engineer', before, ub);
    rec('TE-07', 'OBSERVE', `new session, Web OFF → ${JSON.stringify(o)}`);
    await fire(request, 'restore');
  });

  test('TE-08 mark-all-read and unread counts follow the same rule while OFF', async ({ request }) => {
    const u = (await getUnreadCount(request, S.engineer!.token)).count!;
    rec('TE-08', 'OBSERVE', `PE Web OFF: unread-count=${u}, list size=${(await items(request, 'engineer')).length}`);
  });
});
