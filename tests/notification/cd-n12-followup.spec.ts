// Follow-up on the N12 items created by cd-n12-recall.spec.ts: bell badge, click-through, read state, independence between users, access control.
import { test } from '@playwright/test';
import { API, BELL, PANEL_TITLE, RoleKey, openRoleSession, getNotifications, getUnreadCount, authHeaders } from './helpers';

const OUT = process.env.SHD || '.';
const log = (k: string, v: unknown) => console.log(`NTF2 | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);

test('CD N12 follow-up: badge, click-through, read state, isolation', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(900_000);
  const calls: string[] = [];
  const pe = await openRoleSession(browser, 'engineer', p => p.on('request', r => { if (r.url().startsWith(API) && r.method() !== 'GET') calls.push(`${r.method()} ${r.url().replace(API, '')} ${r.postData() ?? ''}`); }));
  const pd = await openRoleSession(browser, 'pd');
  const aff = await openRoleSession(browser, 'affiliate');
  const cli = await openRoleSession(browser, 'clientAdmin');

  // 1. fresh login: is the badge shown and correct?
  for (const [n, s] of [['PE', pe], ['PD', pd]] as const) {
    const badge = await s.page.locator(BELL).first().locator('span').allInnerTexts();
    log(`badge on fresh login ${n}`, badge);
    await s.page.screenshot({ path: `${OUT}/n12f_badge_${n}.png` });
  }
  const peList = await getNotifications(request, pe.token);
  const peItem: any = peList.body!.items[0], id = peItem.notificationId;
  const pdItem: any = (await getNotifications(request, pd.token)).body!.items[0];
  log('ids', { pe: id, pd: pdItem.notificationId });

  // 2. access control: other users must not read or change PE's item
  for (const [n, s] of [['PD', pd], ['Affiliate', aff], ['Client', cli]] as const) {
    for (const [m, path] of [['GET', `/api/notifications/${id}`], ['PUT', `/api/notifications/${id}/read`], ['POST', `/api/notifications/${id}/read`], ['PATCH', `/api/notifications/${id}`], ['DELETE', `/api/notifications/${id}`]] as const) {
      const r = await request.fetch(`${API}${path}`, { method: m, headers: authHeaders(s.token), data: m === 'GET' ? undefined : {} });
      log(`${n} ${m} ${path}`, `${r.status()} ${(await r.text()).slice(0, 80)}`);
    }
  }
  const afterAttack = (await getNotifications(request, pe.token)).body!.items[0] as any;
  log('PE item after other users tried to touch it', { isRead: afterAttack.isRead, unread: (await getUnreadCount(request, pe.token)).count });

  // 3. PE: open bell, click the item, see what happens
  await pe.page.locator(BELL).first().click();
  await pe.page.waitForTimeout(1500);
  calls.length = 0;
  const urlBefore = pe.page.url();
  await pe.page.getByText('was recalled from client review.').first().click();
  await pe.page.waitForTimeout(4000);
  log('click-through', { urlBefore, urlAfter: pe.page.url(), nonGetCalls: calls.slice(0, 6) });
  await pe.page.screenshot({ path: `${OUT}/n12f_after_click.png` });
  log('page text after click', (await pe.page.locator('main').innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 6));
  const after = (await getNotifications(request, pe.token)).body!.items[0] as any;
  log('PE item after click', { isRead: after.isRead, unread: (await getUnreadCount(request, pe.token)).count });
  await pe.page.locator(BELL).first().click().catch(() => {});
  await pe.page.waitForTimeout(1200);
  await pe.page.screenshot({ path: `${OUT}/n12f_bell_after_read.png` });

  // 4. independence: PD's copy must still be unread
  const pdAfter = (await getNotifications(request, pd.token)).body!.items[0] as any;
  log('PD item after PE read theirs', { isRead: pdAfter.isRead, unread: (await getUnreadCount(request, pd.token)).count });
  for (const s of [pe, pd, aff, cli]) await s.context.close();
});
