// Profile → Notification Preferences, as DEPLOYED (re-written 2026-10-26; the 2026-10-22 version used the demo labels).
//   Switches: "Email Notifications" and "Web Portal Alerts / Notifications" (role="switch"), Save Changes / Cancel.
//   API:      GET/PUT /api/notifications/preferences { emailNotificationsEnabled, webAlertsEnabled } (PUT → 204)
// Run headed:  HEADLESS=false npx playwright test tests/notification/notification-preferences-ui.spec.ts --project=chromium --workers=1 --headed
// Every test leaves the Super Admin exactly as found (the saved state is read in beforeAll and restored through the API).
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { API, RoleKey, hasCreds, openRoleSession, getUnreadCount, BELL, PANEL_TITLE } from './helpers';
import {
  Prefs, PREFS_URL, EMAIL_SW, WEB_SW, getPrefs, putPrefs, restorePrefs, profileFirstName, openProfilePage, swState,
} from './prefs-helpers';

// default mode on purpose: one failing test must not hide the rest; each test re-syncs the form and server in beforeEach.

const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE', note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);

let page: Page; let token: string; let firstName = ''; let closeCtx: () => Promise<void>; let ctx: BrowserContext;
let orig: Prefs;
const puts: Array<{ body: string; status?: number }> = [];

const save = () => page.getByRole('button', { name: 'Save Changes' });
const cancel = () => page.getByRole('button', { name: 'Cancel' });
const web = () => page.locator(WEB_SW);
const email = () => page.locator(EMAIL_SW);
const bodyText = async () => page.locator('body').innerText();
const pref = async (request: import('@playwright/test').APIRequestContext) => (await getPrefs(request, token)).body!;

/** Set a switch in the UI only if it differs (does not save). */
async function setUi(sel: string, on: boolean) {
  if ((await swState(page, sel)) !== on) await page.locator(sel).click();
}
/** Click Save and return the PUT that it produced + whether a success message appeared. */
async function saveAndWait() {
  const before = await bodyText();
  const n = puts.length;
  const respP = page.waitForResponse(r => r.url() === PREFS_URL && r.request().method() === 'PUT', { timeout: 6000 }).catch(() => null);
  await save().click();
  const resp = await respP;
  await page.waitForTimeout(1500);
  const after = await bodyText();
  const added = after.split('\n').map(l => l.trim()).filter(l => l && !before.includes(l));
  const error = added.some(l => /could not|couldn.t|failed|unable|try again|required|invalid|error/i.test(l));
  const toast = !error && added.some(l => /(updated|saved)/i.test(l));
  return { newPuts: puts.slice(n), status: resp?.status(), toast, error, added };
}

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(240_000);
  const s = await openRoleSession(browser, 'superAdmin', p => {
    p.on('request', r => { if (r.url() === PREFS_URL && r.method() === 'PUT') puts.push({ body: r.postData() ?? '' }); });
    p.on('response', r => { if (r.url() === PREFS_URL && r.request().method() === 'PUT') { const last = puts[puts.length - 1]; if (last && last.status === undefined) last.status = r.status(); } });
  });
  page = s.page; token = s.token; ctx = s.context; closeCtx = () => s.context.close();
  firstName = await profileFirstName(request, token);
  orig = (await getPrefs(request, token)).body!;
  console.log('ORIGINAL PREFS (Super Admin)', JSON.stringify(orig), 'firstName', firstName);
});
test.afterAll(async ({ request }) => {
  if (token) console.log('RESTORED', await restorePrefs(request, token, orig));
  await closeCtx?.();
});
/**
 * Put server AND form back to the saved state. The Profile page does not re-read the preferences when it is revisited
 * (finding NT-PREF-29), so a restore through the API alone leaves the form showing old values — sync the form too.
 */
async function syncUi(request: import('@playwright/test').APIRequestContext) {
  await restorePrefs(request, token, orig);
  await openProfilePage(page, firstName);
  const e = await swState(page, EMAIL_SW), w = await swState(page, WEB_SW);
  if (e !== orig.emailNotificationsEnabled || w !== orig.webAlertsEnabled) {
    await setUi(EMAIL_SW, orig.emailNotificationsEnabled); await setUi(WEB_SW, orig.webAlertsEnabled);
    await save().click(); await page.waitForTimeout(1500);
  }
  await restorePrefs(request, token, orig);
}
test.beforeEach(async ({ request }) => { await syncUi(request); });
test.afterEach(async ({ request }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
  await syncUi(request);
});

// ───────────────────────────── FUNCTIONAL / POSITIVE ─────────────────────────────
test.describe('A. Functional and positive', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PREF-01 section sits below Change Password with title and sub-text', async () => {
    const cp = await page.getByText('Change Password', { exact: true }).first().boundingBox();
    const np = await page.getByText('Notification Preferences', { exact: true }).boundingBox();
    expect(np!.y).toBeGreaterThan(cp!.y);
    await expect(page.getByText('Choose how you want to be notified about approvals, drawings and project updates.')).toBeVisible();
  });

  test('NT-PREF-02 two switches with the deployed labels and helper text', async () => {
    await expect(page.locator('#pref-email')).toHaveText('Email Notifications');
    await expect(page.locator('#pref-in-app')).toHaveText('Web Portal Alerts / Notifications');
    await expect(page.getByText('Receive updates and alerts in your email inbox.')).toBeVisible();
    await expect(page.getByText('Receive alerts in the bell icon inside the portal.')).toBeVisible();
    await expect(email()).toHaveAttribute('role', 'switch');
    await expect(web()).toHaveAttribute('role', 'switch');
  });

  test('NT-PREF-03 loaded switch states equal the server values', async ({ request }) => {
    const p = await pref(request);
    expect(await swState(page, EMAIL_SW)).toBe(p.emailNotificationsEnabled);
    expect(await swState(page, WEB_SW)).toBe(p.webAlertsEnabled);
  });

  test('NT-PREF-04 info banner: account emails are always sent', async () => {
    await expect(page.getByText(/Account emails, such as the welcome \/ account activation email, forgot password and sign-up emails, will always be sent\./)).toBeVisible();
  });

  test('NT-PREF-05 toggling flips On/Off at once but sends nothing until Save', async () => {
    const n = puts.length;
    const before = await swState(page, WEB_SW);
    await web().click();
    expect(await swState(page, WEB_SW)).toBe(!before);
    await expect(web().locator('xpath=..').getByText(before ? 'Off' : 'On', { exact: true })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(puts.length).toBe(n);
  });

  test('NT-PREF-06 keyboard: switches take focus, Space and Enter toggle, accessible name resolves', async () => {
    await web().focus();
    const a = await swState(page, WEB_SW);
    await page.keyboard.press('Space');
    expect(await swState(page, WEB_SW)).toBe(!a);
    await page.keyboard.press('Enter');
    const enterToggles = (await swState(page, WEB_SW)) === a;
    rec('NT-PREF-06b', 'OBSERVE', `Enter key ${enterToggles ? 'also toggles' : 'does not toggle'} the switch`);
    const labelId = await web().getAttribute('aria-labelledby');
    expect(((await page.locator(`#${labelId}`).innerText()) || '').length).toBeGreaterThan(3);
  });

  test('NT-PREF-07 Email toggle + Save persists; Web unchanged', { tag: '@smoke' }, async ({ request }) => {
    const target = !orig.emailNotificationsEnabled;
    await setUi(EMAIL_SW, target);
    const r = await saveAndWait();
    expect(r.newPuts.length).toBe(1);
    const p = await pref(request);
    expect(p.emailNotificationsEnabled).toBe(target);
    expect(p.webAlertsEnabled).toBe(orig.webAlertsEnabled);
    await openProfilePage(page, firstName);
    expect(await swState(page, EMAIL_SW)).toBe(target);
    expect(await swState(page, WEB_SW)).toBe(orig.webAlertsEnabled);
  });

  test('NT-PREF-08 Web toggle + Save persists; Email unchanged', async ({ request }) => {
    const target = !orig.webAlertsEnabled;
    await setUi(WEB_SW, target);
    const r = await saveAndWait();
    expect(r.newPuts.length).toBe(1);
    const p = await pref(request);
    expect(p.webAlertsEnabled).toBe(target);
    expect(p.emailNotificationsEnabled).toBe(orig.emailNotificationsEnabled);
    await openProfilePage(page, firstName);
    expect(await swState(page, WEB_SW)).toBe(target);
    expect(await swState(page, EMAIL_SW)).toBe(orig.emailNotificationsEnabled);
  });

  test('NT-PREF-09 all four combinations persist (UI → API → UI)', async ({ request }) => {
    for (const [e, w] of [[true, true], [true, false], [false, true], [false, false]] as const) {
      await setUi(EMAIL_SW, e); await setUi(WEB_SW, w);
      await saveAndWait();
      const p = await pref(request);
      expect([p.emailNotificationsEnabled, p.webAlertsEnabled], `API after saving email=${e} web=${w}`).toEqual([e, w]);
      await openProfilePage(page, firstName);
      expect([await swState(page, EMAIL_SW), await swState(page, WEB_SW)], `UI after revisit email=${e} web=${w}`).toEqual([e, w]);
    }
    await expect(page.getByText(/will always be sent/)).toBeVisible();
  });

  test('NT-PREF-10 Cancel discards unsaved changes: nothing sent, server unchanged, reopened form shows the saved values', async ({ request }) => {
    const n = puts.length;
    await setUi(EMAIL_SW, !orig.emailNotificationsEnabled);
    await setUi(WEB_SW, !orig.webAlertsEnabled);
    await cancel().click();
    await page.waitForTimeout(1200);
    const leftProfile = !/\/profile/.test(page.url());
    rec('NT-PREF-10a', 'OBSERVE', `Cancel ${leftProfile ? 'leaves the Profile page (goes to ' + new URL(page.url()).pathname + ')' : 'stays on Profile and resets the form'}`);
    expect(puts.length).toBe(n);
    expect(await pref(request)).toEqual(orig);
    await openProfilePage(page, firstName);
    const shown = [await swState(page, EMAIL_SW), await swState(page, WEB_SW)];
    rec('NT-PREF-10b', JSON.stringify(shown) === JSON.stringify([orig.emailNotificationsEnabled, orig.webAlertsEnabled]) ? 'PASS' : 'FAIL', `form after Cancel + reopen shows email=${shown[0]} web=${shown[1]} (saved: ${orig.emailNotificationsEnabled}/${orig.webAlertsEnabled})`);
    expect(shown).toEqual([orig.emailNotificationsEnabled, orig.webAlertsEnabled]);
  });

  test('NT-PREF-11 leaving the page without Save does not persist', async ({ request }) => {
    await setUi(WEB_SW, !orig.webAlertsEnabled);
    await openProfilePage(page, firstName); // leaves via the sidebar and returns
    expect(await swState(page, WEB_SW)).toBe(orig.webAlertsEnabled);
    expect((await pref(request)).webAlertsEnabled).toBe(orig.webAlertsEnabled);
  });

  test('NT-PREF-12 Save sends exactly one PUT with both booleans, answers 204 and shows a success message', async () => {
    await setUi(WEB_SW, !orig.webAlertsEnabled);
    const r = await saveAndWait();
    expect(r.newPuts.length).toBe(1);
    const b = JSON.parse(r.newPuts[0].body);
    expect(Object.keys(b).sort()).toEqual(['emailNotificationsEnabled', 'webAlertsEnabled']);
    expect(typeof b.emailNotificationsEnabled).toBe('boolean');
    expect(typeof b.webAlertsEnabled).toBe('boolean');
    expect(r.status).toBe(204);
    rec('NT-PREF-12', r.toast ? 'PASS' : 'FAIL', `PUT ${r.status}; new page text: ${JSON.stringify(r.added.slice(0, 4))}`);
    expect(r.toast, 'a success message appears after Save').toBe(true);
  });

  test('NT-PREF-13 Save keeps the session, the password fields and the profile fields untouched', async () => {
    const first = await page.locator('input').nth(1).inputValue().catch(() => '');
    await setUi(EMAIL_SW, !orig.emailNotificationsEnabled);
    await saveAndWait();
    expect(page.url()).toContain('/profile');
    await expect(page.getByPlaceholder('Enter Current Password')).toHaveValue('');
    expect(await page.locator('input').nth(1).inputValue().catch(() => '')).toBe(first);
  });

  test('NT-PREF-14 persists for a brand-new login (server side, not browser storage)', async ({ browser, request }) => {
    const target = !orig.webAlertsEnabled;
    await setUi(WEB_SW, target);
    await saveAndWait();
    const s2 = await openRoleSession(browser, 'superAdmin');
    await openProfilePage(s2.page, firstName);
    expect(await swState(s2.page, WEB_SW)).toBe(target);
    await s2.context.close();
    expect((await pref(request)).webAlertsEnabled).toBe(target);
  });

  test('NT-PREF-15 Web alerts OFF: bell still present and opens; unread-count still answers', async ({ request }) => {
    await setUi(WEB_SW, false);
    await saveAndWait();
    const bell = page.locator(BELL).first();
    await expect(bell).toBeVisible();
    await bell.click();
    await expect(page.getByText(PANEL_TITLE).first()).toBeVisible();
    await bell.click();
    expect((await getUnreadCount(request, token)).status).toBe(200);
  });

  test('NT-PREF-28 clicking the label text toggles the switch (usability)', async () => {
    const before = await swState(page, WEB_SW);
    await page.locator('#pref-in-app').click();
    const after = await swState(page, WEB_SW);
    rec('NT-PREF-28', 'OBSERVE', `clicking the label text ${after !== before ? 'toggles' : 'does NOT toggle'} the switch`);
  });
});

// ───────────────────────────── NEGATIVE / EDGE ─────────────────────────────
test.describe('B. Negative and edge', { tag: ['@regression', '@notification'] }, () => {
  test('NT-PREF-17 Save with no change: no error, state unchanged (and what is sent)', async ({ request }) => {
    const enabled = await save().isEnabled();
    const r = await saveAndWait();
    rec('NT-PREF-17', 'OBSERVE', `Save enabled when nothing changed = ${enabled}; PUTs sent = ${r.newPuts.length}; success message = ${r.toast}; new text = ${JSON.stringify(r.added.slice(0, 4))}`);
    expect(await pref(request)).toEqual(orig);
    expect(r.newPuts.every(p => p.status === undefined || p.status === 204)).toBe(true);
  });

  test('NT-PREF-18 double-clicking Save sends only one request', async () => {
    await setUi(WEB_SW, !orig.webAlertsEnabled);
    const n = puts.length;
    await save().dblclick();
    await page.waitForTimeout(2000);
    expect(puts.length - n).toBe(1);
  });

  test('NT-PREF-19 eleven rapid clicks end in the right state and Save stores it', async ({ request }) => {
    for (let i = 0; i < 11; i++) await web().click({ delay: 0 });
    expect(await swState(page, WEB_SW)).toBe(!orig.webAlertsEnabled);
    await saveAndWait();
    expect((await pref(request)).webAlertsEnabled).toBe(!orig.webAlertsEnabled);
  });

  test('NT-PREF-20 server error on Save (500): the user is told and the saved state is not changed', async ({ request }) => {
    await page.route(PREFS_URL, r => r.request().method() === 'PUT' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' }) : r.continue());
    await setUi(WEB_SW, !orig.webAlertsEnabled);
    const r = await saveAndWait();
    await page.unroute(PREFS_URL);
    rec('NT-PREF-20', !r.toast && r.error ? 'PASS' : 'FAIL', `after a 500: success shown = ${r.toast}; error shown = ${r.error}; text = ${JSON.stringify(r.added.slice(0, 3))}`);
    expect(r.toast, 'must not claim success on a 500').toBe(false);
    expect(r.error, 'should tell the user the preference save failed').toBe(true);
    expect(await pref(request)).toEqual(orig);
  });

  test('NT-PREF-21 network failure on Save: the user is told and the saved state is not changed', async ({ request }) => {
    await page.route(PREFS_URL, r => r.request().method() === 'PUT' ? r.abort('failed') : r.continue());
    await setUi(EMAIL_SW, !orig.emailNotificationsEnabled);
    const r = await saveAndWait();
    await page.unroute(PREFS_URL);
    rec('NT-PREF-21', !r.toast && r.error ? 'PASS' : 'FAIL', `network failure: success shown = ${r.toast}; error shown = ${r.error}; text = ${JSON.stringify(r.added.slice(0, 3))}`);
    expect(r.toast).toBe(false);
    expect(r.error).toBe(true);
    expect(await pref(request)).toEqual(orig);
  });

  test('NT-PREF-22 preferences cannot be loaded (GET 500): page stays usable, switches are not shown as a false default', async () => {
    await page.getByText('Dashboard', { exact: true }).first().click();
    await page.route(PREFS_URL, r => r.request().method() === 'GET' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : r.continue());
    await page.locator(`text=${firstName}`).first().click();
    await page.getByText('Profile', { exact: true }).first().click();
    await page.waitForURL(/\/profile/);
    await page.waitForTimeout(2500);
    const hasProfile = await page.getByText('Profile Information').isVisible();
    const sw = await page.locator(WEB_SW).count();
    rec('NT-PREF-22', 'OBSERVE', `profile page rendered = ${hasProfile}; switches shown = ${sw}; web aria-checked = ${sw ? await page.locator(WEB_SW).getAttribute('aria-checked') : 'n/a'}; Save enabled = ${await save().isEnabled().catch(() => 'n/a')}`);
    await page.unroute(PREFS_URL);
    expect(hasProfile).toBe(true);
  });

  test('NT-PREF-23 slow load: switches are not usable until the saved values arrive', async () => {
    await page.getByText('Dashboard', { exact: true }).first().click();
    await page.route(PREFS_URL, async r => { if (r.request().method() === 'GET') { await new Promise(res => setTimeout(res, 4000)); } await r.continue(); });
    await page.locator(`text=${firstName}`).first().click();
    await page.getByText('Profile', { exact: true }).first().click();
    await page.waitForURL(/\/profile/);
    await page.waitForTimeout(1200);
    const visible = await page.locator(WEB_SW).count();
    const disabled = visible ? await page.locator(WEB_SW).isDisabled() : null;
    const saveOn = await save().isEnabled().catch(() => null);
    const shownWhileLoading = visible ? `email=${await page.locator(EMAIL_SW).getAttribute('aria-checked')} web=${await page.locator(WEB_SW).getAttribute('aria-checked')}` : 'n/a';
    rec('NT-PREF-23', visible && disabled === false ? 'FAIL' : 'PASS', `1.2 s into a 4 s GET: switch present = ${visible}, switch disabled = ${disabled}, Save enabled = ${saveOn}, switches show ${shownWhileLoading} (saved: email=${orig.emailNotificationsEnabled} web=${orig.webAlertsEnabled})`);
    await page.waitForTimeout(4000);
    await page.unroute(PREFS_URL);
    expect(visible === 0 || disabled === true, 'switch must not be operable before the server values load').toBe(true);
  });

  test('NT-PREF-24 stale form: a change made elsewhere is overwritten by Save (last write wins)', async ({ request }) => {
    // The form below was loaded with the original values. Another session (simulated by the API) turns Web alerts the other way.
    const other = !orig.webAlertsEnabled;
    await putPrefs(request, token, { emailNotificationsEnabled: orig.emailNotificationsEnabled, webAlertsEnabled: other });
    await setUi(EMAIL_SW, !orig.emailNotificationsEnabled); // this stale form changes only Email
    await saveAndWait();
    const final = await pref(request);
    const kept = final.webAlertsEnabled === other;
    rec('NT-PREF-24', 'OBSERVE', `other session set web=${other}; stale form saved email only → final web=${final.webAlertsEnabled} (${kept ? 'newer change kept' : 'newer change LOST: Save sends both values from the stale form'})`);
  });

  test('NT-PREF-29 returning to Profile shows the value the server holds now (re-read on every visit)', async ({ request }) => {
    test.fail(true, 'KNOWN DEFECT NT-PREF-29: Profile does not re-read preferences on revisit; stale values are shown and re-saved');
    const other = !orig.emailNotificationsEnabled;
    await putPrefs(request, token, { emailNotificationsEnabled: other, webAlertsEnabled: orig.webAlertsEnabled }); // changed elsewhere
    await openProfilePage(page, firstName);
    const shown = await swState(page, EMAIL_SW);
    rec('NT-PREF-29', shown === other ? 'PASS' : 'FAIL', `server email=${other}, form shows ${shown} after leaving and returning (0 GET requests on revisit)`);
    expect(shown).toBe(other);
  });

  test('NT-PREF-26 narrow screens: switches, banner and Save/Cancel stay reachable', async () => {
    for (const [w, h] of [[768, 1024], [375, 800]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(600);
      await web().scrollIntoViewIfNeeded();
      const reachable = (await web().isVisible()) && (await save().isVisible()) && (await cancel().isVisible());
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      rec(`NT-PREF-26@${w}`, reachable && !overflowX ? 'PASS' : 'OBSERVE', `reachable=${reachable} horizontalScroll=${overflowX}`);
      expect(reachable).toBe(true);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });
});

// ───────────────────────────── EVERY ROLE ─────────────────────────────
test.describe('C. Every role has the same working section', { tag: ['@regression', '@notification'] }, () => {
  const roles: RoleKey[] = ['engineer', 'pd', 'clientAdmin', 'external', 'affiliate'];
  for (const role of roles) {
    test(`NT-PREF-27 ${role}: section present; Web toggle + Save persists; state restored`, async ({ browser, request }) => {
      test.setTimeout(240_000);
      test.skip(!hasCreds(role), `no .env credentials for ${role}`);
      const s = await openRoleSession(browser, role);
      let saved: Prefs | null = null;
      try {
        const g = await getPrefs(request, s.token);
        saved = g.body;
        const fn = await profileFirstName(request, s.token);
        await openProfilePage(s.page, fn);
        const present = (await s.page.locator(WEB_SW).count()) > 0 && (await s.page.locator(EMAIL_SW).count()) > 0;
        rec(`NT-PREF-27/${role}`, present ? 'PASS' : 'FAIL', `section present=${present}; GET prefs=${g.status} ${JSON.stringify(g.body)}`);
        expect(present).toBe(true);
        const target = !saved!.webAlertsEnabled;
        const before = await s.page.locator('body').innerText();
        await s.page.locator(WEB_SW).click();
        await s.page.getByRole('button', { name: 'Save Changes' }).click();
        await s.page.waitForTimeout(2200);
        const after = await s.page.locator('body').innerText();
        const added = after.split('\n').map(l => l.trim()).filter(l => l && !before.includes(l)).filter(l => l !== 'On' && l !== 'Off');
        const persisted = (await getPrefs(request, s.token)).body!.webAlertsEnabled === target;
        rec(`NT-PREF-27/${role}/save`, persisted ? 'PASS' : 'FAIL', persisted ? 'preference saved' : `NOT saved — page says ${JSON.stringify(added.slice(0, 3))}`);
        expect(persisted, `Web toggle + Save must persist for ${role}; page said ${JSON.stringify(added.slice(0, 3))}`).toBe(true);
      } finally {
        if (saved) console.log(`RESTORED ${role}`, await restorePrefs(request, s.token, saved));
        await s.context.close();
      }
    });
  }
});
