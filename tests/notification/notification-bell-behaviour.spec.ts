// The bell pop-up as built (2026-10-26): contents, unread count/badge, read / mark-all-read, pagination, closing, and the read API.
// Recipients with real items: KYLE (PD) and VOLVO (PE) on 2609-01. Events come from Super Admin personnel changes (matrix N3).
// NOTE: "Mark all read" is not reversible (there is no mark-unread control), so it is run once, on Kyle's bell, after everything else.
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { API, BELL, PANEL_TITLE, RoleKey, authHeaders, getNotifications, getUnreadCount, openRoleSession } from './helpers';
import { bellSnapshot, getPersonnel, refreshViaSidebar, setPersonnel } from './prefs-helpers';

test.describe.configure({ mode: 'serial' });
const rec = (id: string, verdict: 'PASS' | 'FAIL' | 'OBSERVE', note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);
const KYLE = 10877, VOLVO = 10787;
const S: Partial<Record<RoleKey, { page: Page; token: string; close: () => Promise<void> }>> = {};
let origPersonnel: { pe: number[]; pd: number | null } | null = null;
let n = 0;
type Item = { notificationId: number; userId: number; type: string; message: string; entityType: string; entityId: number; isRead: boolean; createdAt: string };

const items = async (request: APIRequestContext, r: RoleKey, q = '?pageSize=100') => ((await getNotifications(request, S[r]!.token, q)).body?.items ?? []) as unknown as Item[];
const unread = async (request: APIRequestContext, r: RoleKey) => (await getUnreadCount(request, S[r]!.token)).count!;
async function fire(request: APIRequestContext, kind: 'remove' | 'restore') {
  const r = await setPersonnel(request, S.superAdmin!.token, [VOLVO], kind === 'remove' ? null : KYLE, `NTF bell test ${++n} ${kind}`);
  expect([200, 204]).toContain(r.status);
  await new Promise(res => setTimeout(res, 9000));
}
const GMT = /\d{1,2} \w{3} \d{2}, \d{2}:\d{2} \(GMT\+8\)/;
const fmt = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 8 * 3600_000);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${d.getUTCDate()} ${mon} ${String(d.getUTCFullYear()).slice(2)}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} (GMT+8)`;
};
const panelOpen = async (page: Page) => page.getByText(PANEL_TITLE).first().isVisible().catch(() => false);
const markAll = (page: Page) => page.getByText(/mark all (as )?read/i).first();

test.beforeAll(async ({ browser, request }) => {
  test.setTimeout(400_000);
  for (const r of ['superAdmin', 'pd', 'engineer'] as RoleKey[]) {
    const s = await openRoleSession(browser, r);
    S[r] = { page: s.page, token: s.token, close: () => s.context.close() };
  }
  const p = (await getPersonnel(request, S.superAdmin!.token)).body!;
  origPersonnel = { pe: p.projectEngineers.map(e => e.userId), pd: p.projectDirector?.userId ?? null };
  expect(origPersonnel).toEqual({ pe: [VOLVO], pd: KYLE });
});
test.afterAll(async ({ request }) => {
  if (origPersonnel && S.superAdmin) console.log('PERSONNEL RESTORED', (await setPersonnel(request, S.superAdmin.token, origPersonnel.pe, origPersonnel.pd, 'NTF bell test: restore')).status);
  for (const r of Object.keys(S) as RoleKey[]) await S[r]!.close().catch(() => {});
});

test.describe('A. Pop-up contents', { tag: ['@regression', '@notification'] }, () => {
  test('BH-01 header, rows, timestamps and order match the API', async ({ request }) => {
    const page = S.pd!.page;
    await refreshViaSidebar(page);
    const snap = await bellSnapshot(page, true);
    const api = (await items(request, 'pd', '?pageSize=10'));
    const times = snap.lines.filter(l => GMT.test(l));
    const msgs = snap.lines.filter(l => !GMT.test(l) && !/^notifications$/i.test(l) && !/mark all/i.test(l) && !/view all/i.test(l) && !/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,/.test(l) && l.length > 12);
    rec('BH-01a', times.length === Math.min(10, api.length) ? 'PASS' : 'FAIL', `rows with a timestamp = ${times.length}; API page = ${api.length}; header present = ${snap.lines.some(l => /^notifications$/i.test(l))}; "Mark all read" = ${snap.lines.some(l => /mark all/i.test(l))}; footer link = ${snap.lines.some(l => /view all/i.test(l))}`);
    rec('BH-01b', JSON.stringify(msgs.slice(0, api.length).map(m => m.slice(0, 40))) === JSON.stringify(api.map(i => i.message.slice(0, 40))) ? 'PASS' : 'FAIL', `UI order vs API order (newest first); first UI: "${msgs[0]?.slice(0, 60)}" first API: "${api[0]?.message.slice(0, 60)}"`);
    const t0 = fmt(api[0].createdAt);
    rec('BH-01c', times[0] === t0 ? 'PASS' : 'FAIL', `newest row time "${times[0]}" vs API createdAt in GMT+8 "${t0}"`);
    expect(times.length).toBe(Math.min(10, api.length));
  });

  test('BH-02 every row names the project and says who/what changed; nothing sensitive', async ({ request }) => {
    const all = await items(request, 'pd');
    const bad = all.filter(i => /@|password|token|<script|<img/i.test(i.message));
    const noProject = all.filter(i => i.type === 'ProjectPersonnelChanged' && !/2609-01|\d{4}-\d{2}/.test(i.message));
    rec('BH-02', bad.length === 0 && noProject.length === 0 ? 'PASS' : 'FAIL', `${all.length} items; types: ${[...new Set(all.map(i => i.type))].join(', ')}; sensitive-looking = ${bad.length}; missing project no. = ${noProject.length}`);
    expect(bad.length).toBe(0);
  });

  test('BH-03 each role only sees its own items (no item belongs to another user)', async ({ request }) => {
    for (const [r, uid] of [['pd', KYLE], ['engineer', VOLVO]] as const) {
      const mine = await items(request, r);
      rec(`BH-03/${r}`, mine.every(i => i.userId === uid) ? 'PASS' : 'FAIL', `${mine.length} items, all userId=${uid}: ${mine.every(i => i.userId === uid)}`);
      expect(mine.every(i => i.userId === uid)).toBe(true);
    }
  });
});

test.describe('B. Counts', { tag: ['@regression', '@notification'] }, () => {
  test('BH-04 badge rule: nothing at 0, exact number up to the cap, capped form above', async ({ request }) => {
    const out: string[] = [];
    for (const r of ['superAdmin', 'pd', 'engineer'] as RoleKey[]) {
      await refreshViaSidebar(S[r]!.page);
      const u = await unread(request, r);
      const b = (await S[r]!.page.locator(BELL).first().locator('span').allInnerTexts()).map(s => s.trim()).filter(Boolean).join('/') || '-';
      out.push(`${r}: unread=${u} badge="${b}"`);
      const expectOk = u === 0 ? b === '-' : (u <= 9 ? b === String(u) : b === '9+');
      rec(`BH-04/${r}`, expectOk ? 'PASS' : 'OBSERVE', `unread=${u}, badge="${b}" (rule seen so far: exact up to 9, "9+" from 10)`);
    }
  });

  test('BH-05 a new event raises the badge and API count by one for the recipient only', { tag: '@smoke' }, async ({ request }) => {
    const before = { pd: await unread(request, 'pd'), engineer: await unread(request, 'engineer'), sa: await unread(request, 'superAdmin') };
    await fire(request, 'remove');
    const after = { pd: await unread(request, 'pd'), engineer: await unread(request, 'engineer'), sa: await unread(request, 'superAdmin') };
    rec('BH-05', after.pd === before.pd + 1 && after.engineer === before.engineer + 1 && after.sa === before.sa ? 'PASS' : 'FAIL', `PD ${before.pd}→${after.pd}, PE ${before.engineer}→${after.engineer}, Super Admin ${before.sa}→${after.sa}`);
    expect(after.pd).toBe(before.pd + 1);
    expect(after.engineer).toBe(before.engineer + 1);
    expect(after.sa).toBe(before.sa);
    await fire(request, 'restore'); // put the Director back; creates a second event
  });

  test('BH-06 pagination: 10 rows per page; paging with lastId returns every item once', async ({ request }) => {
    const all = await items(request, 'engineer');
    const seen: number[] = []; let last = ''; let pages = 0; let hasMore = true;
    while (hasMore && pages < 20) {
      const r = await getNotifications(request, S.engineer!.token, `?pageSize=10${last}`);
      const b = r.body!; pages++; seen.push(...(b.items as unknown as Item[]).map(i => i.notificationId)); hasMore = b.hasMore; last = `&lastId=${b.lastId}`;
    }
    const unique = new Set(seen).size;
    rec('BH-06', unique === seen.length && seen.length === all.length ? 'PASS' : 'FAIL', `pages=${pages}, ids walked=${seen.length}, unique=${unique}, total via pageSize=100: ${all.length}`);
    expect(unique).toBe(seen.length);
    expect(seen.length).toBe(all.length);
    // UI: how many rows does the panel show, and can the rest be reached?
    const page = S.engineer!.page;
    await refreshViaSidebar(page);
    const s1 = await bellSnapshot(page, true);
    const rows = s1.lines.filter(l => GMT.test(l)).length;
    rec('BH-06b', rows >= Math.min(10, all.length) ? 'OBSERVE' : 'FAIL', `panel shows ${rows} of ${all.length} alerts; "View all notifications" link = ${s1.lines.some(l => /view all/i.test(l))}`);
  });
});

test.describe('C. Read, unread and the read API', { tag: ['@regression', '@notification'] }, () => {
  test('BH-07 clicking an unread alert: PUT /read 204, opens the target, count −1, the other recipient stays unread', async ({ request }) => {
    const page = S.pd!.page;
    await refreshViaSidebar(page);
    const list = await items(request, 'pd');
    const target = list.find(i => !i.isRead)!;
    const peCopy = (await items(request, 'engineer')).find(i => i.type === target.type && !i.isRead);
    const uBefore = await unread(request, 'pd'); const peBefore = await unread(request, 'engineer');
    await page.locator(BELL).first().click(); await page.waitForTimeout(1500);
    const putP = page.waitForResponse(r => /\/api\/notifications\/\d+\/read/.test(r.url()) && r.request().method() === 'PUT', { timeout: 8000 }).catch(() => null);
    const urlBefore = page.url();
    await page.getByText(target.message.slice(0, 30)).first().click();
    const put = await putP;
    await page.waitForTimeout(2500);
    const uAfter = await unread(request, 'pd'); const peAfter = await unread(request, 'engineer');
    const nowItem = (await items(request, 'pd')).find(i => i.notificationId === target.notificationId);
    rec('BH-07a', put?.status() === 204 && nowItem?.isRead && uAfter === uBefore - 1 ? 'PASS' : 'FAIL', `PUT ${put?.status()}; item read=${nowItem?.isRead}; PD unread ${uBefore}→${uAfter}`);
    rec('BH-07b', 'OBSERVE', `click opened: ${urlBefore.replace(/^https?:\/\/[^/]+/, '')} → ${page.url().replace(/^https?:\/\/[^/]+/, '')} (entity ${target.entityType} #${target.entityId})`);
    rec('BH-07c', peAfter === peBefore ? 'PASS' : 'FAIL', `the Engineer's own copy untouched: unread ${peBefore}→${peAfter}${peCopy ? '' : ' (no comparable copy)'}`);
    expect(put?.status()).toBe(204);
    expect(uAfter).toBe(uBefore - 1);
    expect(peAfter).toBe(peBefore);
  });

  test('BH-08 reading again: idempotent; foreign and unknown ids; unauthenticated; wrong verbs', async ({ request }) => {
    const mine = (await items(request, 'pd')).find(i => i.isRead)!;
    const foreign = (await items(request, 'engineer'))[0];
    const u0 = await unread(request, 'pd'); const peU0 = await unread(request, 'engineer');
    const put = (id: string | number, tok?: string, m = 'PUT') => request.fetch(`${API}/api/notifications/${id}/read`, { method: m, headers: tok ? authHeaders(tok) : {}, failOnStatusCode: false });
    const a1 = await put(mine.notificationId, S.pd!.token); const a2 = await put(mine.notificationId, S.pd!.token);
    rec('BH-08a', a1.status() === 204 && a2.status() === 204 && (await unread(request, 'pd')) === u0 ? 'PASS' : 'FAIL', `read twice → ${a1.status()},${a2.status()}; count unchanged ${u0}→${await unread(request, 'pd')}`);
    const f = await put(foreign.notificationId, S.pd!.token);
    const stillUnread = (await items(request, 'engineer')).find(i => i.notificationId === foreign.notificationId)?.isRead === foreign.isRead;
    rec('BH-08b', f.status() >= 400 && stillUnread ? 'PASS' : (stillUnread ? 'OBSERVE' : 'FAIL'), `PD marks the Engineer's item → ${f.status()}; Engineer's item unchanged = ${stillUnread} (403/404 preferred; 204 is misleading)`);
    const codes: string[] = [];
    for (const id of ['0', '-1', '999999999', 'abc', '00000000-0000-0000-0000-000000000000']) { const r = await put(id, S.pd!.token); codes.push(`${id}→${r.status()}`); expect(r.status()).toBeLessThan(500); }
    rec('BH-08c', 'OBSERVE', `unknown / malformed ids: ${codes.join(', ')} (compare with the foreign-id answer ${f.status()} for an existence oracle)`);
    const un = await put(mine.notificationId); const bad = await put(mine.notificationId, S.pd!.token + 'x');
    rec('BH-08d', un.status() === 401 && bad.status() === 401 ? 'PASS' : 'FAIL', `no token ${un.status()}, bad token ${bad.status()}`);
    const verbs: string[] = [];
    for (const m of ['POST', 'PATCH', 'DELETE', 'GET']) { const r = await put(mine.notificationId, S.pd!.token, m); verbs.push(`${m}→${r.status()}`); expect(r.status(), m).toBeGreaterThanOrEqual(400); }
    rec('BH-08e', 'PASS', `other verbs on /read: ${verbs.join(', ')}`);
    expect(await unread(request, 'engineer')).toBe(peU0);
    expect(un.status()).toBe(401);
  });

  test('BH-09 ten parallel reads of one alert: count drops once', async ({ request }) => {
    const target = (await items(request, 'engineer')).find(i => !i.isRead)!;
    const u0 = await unread(request, 'engineer');
    const rs = await Promise.all(Array.from({ length: 10 }, () => request.fetch(`${API}/api/notifications/${target.notificationId}/read`, { method: 'PUT', headers: authHeaders(S.engineer!.token), failOnStatusCode: false })));
    const u1 = await unread(request, 'engineer');
    rec('BH-09', rs.every(r => r.status() === 204) && u1 === u0 - 1 ? 'PASS' : 'FAIL', `statuses ${[...new Set(rs.map(r => r.status()))].join(',')}; unread ${u0}→${u1}`);
    expect(u1).toBe(u0 - 1);
  });
});

test.describe('D. Closing the pop-up', { tag: ['@regression', '@notification'] }, () => {
  test('BH-10 bell click toggles; Escape, outside click and navigation (known gaps); reopen is fresh', async () => {
    const page = S.engineer!.page;
    await refreshViaSidebar(page);
    const bell = page.locator(BELL).first();
    await bell.click(); await page.waitForTimeout(800);
    const opened = await panelOpen(page);
    await bell.click(); await page.waitForTimeout(500);
    const closedByBell = !(await panelOpen(page));
    await bell.click(); await page.waitForTimeout(800);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const closedByEsc = !(await panelOpen(page));
    if (!closedByEsc) { await page.mouse.click(700, 500); await page.waitForTimeout(500); }
    const closedByOutside = !(await panelOpen(page));
    if (!closedByEsc && !closedByOutside) await bell.click();
    await bell.click(); await page.waitForTimeout(800);
    await page.getByText('Global Search', { exact: true }).first().click(); await page.waitForTimeout(1200);
    const closedByNav = !(await panelOpen(page));
    if (!closedByNav) await bell.click();
    rec('BH-10', opened && closedByBell ? 'PASS' : 'FAIL', `open=${opened}; closed by bell click=${closedByBell}; by Escape=${closedByEsc}; by outside click=${closedByOutside}; by navigating to another module=${closedByNav}`);
    rec('BH-10b', closedByEsc && closedByOutside && closedByNav ? 'PASS' : 'FAIL', 'Escape / outside click / navigation should each close the panel (known gaps F-1, F-2, F-3)');
    expect(opened && closedByBell).toBe(true);
  });

  test('BH-11 reopening after closing shows the current list (no stale copy) and the badge matches', async ({ request }) => {
    const page = S.engineer!.page;
    await refreshViaSidebar(page);
    const s1 = await bellSnapshot(page, true);
    const u = await unread(request, 'engineer');
    const rows = s1.lines.filter(l => GMT.test(l)).length;
    rec('BH-11', rows > 0 && (u >= 10 ? s1.badge.join('') === '9+' : s1.badge.join('') === String(u)) ? 'PASS' : 'OBSERVE', `rows=${rows}, badge=${s1.badge.join('/') || '-'}, API unread=${u}`);
  });
});

test.describe('E. Mark all read (irreversible — run last, on the Director only)', { tag: ['@regression', '@notification'] }, () => {
  test('BH-12 Mark all read clears every unread alert including those beyond the first page; alerts stay listed; the other user is untouched', async ({ request }) => {
    const page = S.pd!.page;
    await refreshViaSidebar(page);
    const total = (await items(request, 'pd')).length;
    const u0 = await unread(request, 'pd'); const peU = await unread(request, 'engineer');
    await page.locator(BELL).first().click(); await page.waitForTimeout(1500);
    const ctl = markAll(page);
    const present = await ctl.count();
    const reqP = page.waitForRequest(r => r.url().startsWith(API) && r.method() !== 'GET' && /notif/i.test(r.url()), { timeout: 8000 }).catch(() => null);
    if (present) await ctl.click();
    const req = await reqP; await page.waitForTimeout(2500);
    const u1 = await unread(request, 'pd'); const after = (await items(request, 'pd')).length;
    const stillOpen = await panelOpen(page);
    rec('BH-12a', present && u1 === 0 ? 'PASS' : 'FAIL', `control present=${!!present}; request=${req ? req.method() + ' ' + req.url().replace(API, '') : 'none seen'}; PD unread ${u0}→${u1} (page size is 10, so ${u0 > 10 ? 'items beyond the first page were included' : 'all unread were on the first page'})`);
    rec('BH-12b', after === total ? 'PASS' : 'FAIL', `alerts still listed: ${total}→${after}; panel stays open=${stillOpen}`);
    rec('BH-12c', (await unread(request, 'engineer')) === peU ? 'PASS' : 'FAIL', `Engineer's unread untouched: ${peU}→${await unread(request, 'engineer')}`);
    const badge = (await page.locator(BELL).first().locator('span').allInnerTexts()).map(s => s.trim()).filter(Boolean);
    rec('BH-12d', badge.length === 0 ? 'PASS' : 'FAIL', `badge after Mark all read: ${badge.join('/') || 'hidden'}`);
    if (stillOpen) await page.locator(BELL).first().click();
    expect(u1).toBe(0);
    expect(after).toBe(total);
  });

  test('BH-13 Mark all read again with nothing unread: no error; next event is unread again', async ({ request }) => {
    const page = S.pd!.page;
    await page.locator(BELL).first().click(); await page.waitForTimeout(1200);
    const errBefore = (await page.locator('body').innerText());
    if (await markAll(page).count()) await markAll(page).click();
    await page.waitForTimeout(1500);
    const errAfter = (await page.locator('body').innerText());
    const newErr = /error|failed|something went wrong/i.test(errAfter) && !/error|failed|something went wrong/i.test(errBefore);
    await page.locator(BELL).first().click().catch(() => {});
    const u = await unread(request, 'pd');
    await fire(request, 'remove');
    const u2 = await unread(request, 'pd');
    await fire(request, 'restore');
    rec('BH-13', !newErr && u === 0 && u2 === 1 ? 'PASS' : 'FAIL', `second Mark all read: error shown=${newErr}; unread ${u}; new event → ${u2}`);
    expect(newErr).toBe(false);
    expect(u2).toBe(1);
  });
});
