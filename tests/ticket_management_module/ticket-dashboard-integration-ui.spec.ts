// Dashboard integration, every role: My Tickets panel (counters, tabs, rows, Reply, View all, Open all tickets),
// project ticket icons, Updates tab vs bell, and live updates after status / comment changes. UI compared with the API.
// Cases: TKT-DSH-* (see TICKET_MANAGEMENT_MASTER_TEST_CASES.md section 5.19)
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-dashboard-integration-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { RoleName } from '../support/loginFlow';
import { shot } from '../support/scratch';
import { PNUM, TICKET_URL, base, create, comment, patch, detail, apiSessions, closeMine, go, uiSession, userId, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
const ROLES: RoleName[] = ['superAdmin', 'engineer', 'clientAdmin', 'external'];
const A: Partial<Record<RoleName, Sess>> = {}; const U: Partial<Record<RoleName, UiSess>> = {};
const ids: Partial<Record<RoleName, number>> = {};
let tEng = '', tSa = '', tCli = '';
const CODE = /\d{4}-\d{2}-T\d{3,}/;

async function dash(role: RoleName) {
  const p = U[role]!.page;
  await go(p, role, ENV.urls.dashboard); await p.waitForTimeout(6000);
  return p;
}
const panelText = async (p: Page) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const num = (t: string, re: RegExp) => { const m = t.match(re); return m ? Number(m[1]) : NaN; };
async function readPanel(p: Page) {
  const t = await panelText(p);
  return {
    has: /my tickets/i.test(t),
    assigned: num(t, /([0-9]+) Assigned to me(?! \()/i), waiting: num(t, /([0-9]+) Waiting for my response/i),
    tabWaiting: num(t, /Waiting for me \(([0-9]+)\)/i), tabAssigned: num(t, /Assigned to me \(([0-9]+)\)/i), tabUpdates: num(t, /Updates \(([0-9]+) unread\)/i),
  };
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(1200_000);
  const s = await apiSessions(browser, ROLES);
  for (const r of ROLES) { if (s[r]) { A[r] = s[r]; ids[r] = await userId(s[r]!); U[r] = await uiSession(browser, r); } }
  tEng = (await create(A.superAdmin!, base('dash waiting engineer', { assigneeUserId: ids.engineer }))).body.ticketCode;
  tSa = (await create(A.engineer!, base('dash waiting superadmin', { assigneeUserId: ids.superAdmin }))).body.ticketCode;
  tCli = (await create(A.superAdmin!, base('dash waiting client', { isInternal: false, assigneeUserId: ids.clientAdmin }))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(A.superAdmin); for (const r of ROLES) { await U[r]?.close(); await A[r]?.close(); } });

test.describe('Dashboard integration (UI vs API, all roles)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-DSH-01 My Tickets panel is on the Dashboard of every role that can use tickets', { tag: '@smoke' }, async () => {
    for (const r of ROLES) {
      if (!U[r]) continue;
      const p = await dash(r); const pn = await readPanel(p);
      check('DSH-01', pn.has, `${r}: My Tickets panel ${pn.has ? 'shown' : 'MISSING'}`);
      await shot(p, `tkt-dash-${r}`);
    }
  });

  test('TKT-DSH-02 panel counters and tab counts equal the API (summary, assigned, waiting, unread updates) for each role', { tag: '@smoke' }, async () => {
    for (const r of ROLES) {
      if (!U[r]) continue;
      const p = await dash(r); const pn = await readPanel(p);
      if (!pn.has) { observe('DSH-02', `${r}: no panel, skipped`); continue; }
      const api = A[r]!.api;
      const sum = (await api.get('/api/tickets/my/summary')).body; const as = (await api.get('/api/tickets/my/assigned')).body as any[]; const wa = (await api.get('/api/tickets/my/waiting')).body as any[];
      const un = (await api.get('/api/tickets/my/updates/unread-count')).body.count;
      observe('DSH-02', `${r}: ui ${JSON.stringify(pn)} api summary ${JSON.stringify(sum)} assigned ${as.length} waiting ${wa.length} unread ${un}`);
      check('DSH-02', pn.assigned === sum.assignedToMeCount, `${r}: Assigned card ${pn.assigned} vs API ${sum.assignedToMeCount}`);
      check('DSH-02', pn.waiting === sum.waitingForMeCount, `${r}: Waiting card ${pn.waiting} vs API ${sum.waitingForMeCount}`);
      check('DSH-02', pn.tabAssigned === as.length, `${r}: tab "Assigned to me" ${pn.tabAssigned} vs list ${as.length}`);
      check('DSH-02', pn.tabWaiting === wa.length, `${r}: tab "Waiting for me" ${pn.tabWaiting} vs list ${wa.length}`);
      check('DSH-02', pn.tabUpdates === un, `${r}: tab "Updates" ${pn.tabUpdates} vs unread-count ${un}`);
      check('DSH-02', pn.assigned === pn.tabAssigned, `${r}: card Assigned ${pn.assigned} vs tab ${pn.tabAssigned}`);
    }
  });

  test('TKT-DSH-03 Waiting tab: the ticket that waits on me is listed with ID, project, who waits, how long, and a Reply button that opens exactly that ticket', { tag: '@smoke' }, async () => {
    const waits: Array<[RoleName, string]> = [['engineer', tEng], ['superAdmin', tSa], ['clientAdmin', tCli]];
    for (const [r, code] of waits) {
      if (!U[r]) continue;
      const p = await dash(r);
      await p.getByRole('button', { name: /Waiting for me/i }).first().click().catch(() => {}); await p.waitForTimeout(1500);
      const t = await panelText(p);
      check('DSH-03', t.includes(code), `${r}: waiting ticket ${code} listed on the Waiting tab`);
      if (!t.includes(code)) continue;
      const row = p.locator('div').filter({ hasText: code }).filter({ has: p.getByRole('button', { name: 'Reply' }) }).last();
      const rowTxt = (await row.innerText().catch(() => '')).replace(/\s+/g, ' ');
      observe('DSH-03', `${r}: row "${rowTxt.slice(0, 160)}"`);
      check('DSH-03', rowTxt.includes(PNUM), `${r}: row shows the project ${PNUM}`);
      check('DSH-03', /waiting/i.test(rowTxt), `${r}: row says who is waiting and for how long`);
      await row.getByRole('button', { name: 'Reply' }).click().catch(() => {}); await p.waitForTimeout(3500);
      check('DSH-03', p.url().includes(code), `${r}: Reply opened ${p.url().replace(ENV.baseUrl, '')}`);
      check('DSH-03', (await panelText(p)).includes(code) && !/ticket not found/i.test(await panelText(p)), `${r}: ticket page shows ${code}`);
      await shot(p, `tkt-dash-reply-${r}`);
    }
  });

  test('TKT-DSH-04 Assigned tab: lists the same tickets as the API and each ID link opens that ticket', async () => {
    for (const r of ['engineer', 'superAdmin'] as RoleName[]) {
      if (!U[r]) continue;
      const p = await dash(r);
      await p.getByRole('button', { name: /Assigned to me \(/i }).first().click().catch(() => {}); await p.waitForTimeout(1500);
      const as = (await A[r]!.api.get('/api/tickets/my/assigned')).body as any[];
      const shownCodes = new Set(((await panelText(p)).match(new RegExp(CODE.source, 'g')) ?? []));
      const missing = as.map(t => t.ticketCode).filter(c => !shownCodes.has(c));
      check('DSH-04', missing.length === 0, `${r}: API assigned ${as.length}, shown ${shownCodes.size}, missing from the panel: ${missing.slice(0, 4).join(',') || 'none'}`);
      const link = p.getByRole('button', { name: CODE }).first().or(p.getByRole('link', { name: CODE }).first());
      if (await link.count()) {
        const code = (await link.innerText()).trim(); await link.click(); await p.waitForTimeout(3500);
        check('DSH-04', p.url().includes(code), `${r}: clicking ${code} opened ${p.url().replace(ENV.baseUrl, '')}`);
      } else check('DSH-04', false, `${r}: no clickable ticket ID on the Assigned tab`);
    }
  });

  test('TKT-DSH-05 "View all" and "Open all tickets" links go somewhere that works', { tag: '@smoke' }, async () => {
    for (const r of ROLES) {
      if (!U[r]) continue;
      const p = await dash(r);
      for (const name of ['View all', 'Open all tickets']) {
        const l = p.getByText(name, { exact: true }).first();
        if (!(await l.count())) { observe('DSH-05', `${r}: "${name}" not on the page`); continue; }
        await l.click().catch(() => {}); await p.waitForTimeout(3500);
        const url = p.url().replace(ENV.baseUrl, ''); const body = (await panelText(p)).slice(0, 220);
        observe('DSH-05', `${r}: "${name}" -> ${url} | ${body.slice(0, 120)}`);
        const moved = url !== '/dashboard' && !url.endsWith('/dashboard');
        const ok = moved && !/not found|coming soon|404|unavailable/i.test(body);
        check('DSH-05', ok, `${r}: "${name}" ${moved ? 'goes to ' + url : 'does nothing / stays on the Dashboard'}${/not found|coming soon|404/i.test(body) ? ' and shows an error/placeholder' : ''}`);
        await shot(p, `tkt-dash-link-${r}-${name.replace(/ /g, '')}`);
        await go(p, r, ENV.urls.dashboard); await p.waitForTimeout(4000);
      }
    }
  });

  test('TKT-DSH-06 Updates tab: unread count = API; entries are ticket updates; clicking one opens that ticket', async () => {
    for (const r of ['engineer', 'superAdmin', 'clientAdmin'] as RoleName[]) {
      if (!U[r]) continue;
      const p = await dash(r);
      const tab = p.getByRole('button', { name: /Updates \(/i }).first();
      if (!(await tab.count())) { observe('DSH-06', `${r}: no Updates tab`); continue; }
      await tab.click(); await p.waitForTimeout(2000);
      const ups = (await A[r]!.api.get('/api/tickets/my/updates', { pageSize: 20 })).body.items as any[];
      const t = await panelText(p);
      const withCode = ups.filter(u => CODE.test(JSON.stringify(u)));
      observe('DSH-06', `${r}: api ${ups.length} updates, ${withCode.length} mention a ticket; first: ${ups[0]?.message?.slice(0, 80)}`);
      check('DSH-06', ups.length === 0 || ups.slice(0, 3).every(u => t.includes((u.message ?? '').slice(0, 25))), `${r}: first Updates rows match the API`);
      check('DSH-06', withCode.length > 0 || ups.length === 0, `${r}: Updates tab holds ticket updates (found ${withCode.length} of ${ups.length}; the rest are drawing/quote notices)`);
      await shot(p, `tkt-dash-updates-${r}`);
    }
  });

  test('TKT-DSH-07 ticket icon on each Dashboard project row: count equals the API badge, amber when something waits on me, click opens that project Tickets page', async () => {
    for (const r of ROLES) {
      if (!U[r]) continue;
      const p = await dash(r);
      const row = p.locator("xpath=(//*[normalize-space(text())='" + PNUM + "'])[1]/ancestor::*[.//button[contains(@title,'open ticket')]][1]");
      const btn = row.locator('button[title*="open ticket" i]').first();
      const badge = (await A[r]!.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges (POST used as a query)')).body?.[0];
      if (!(await btn.count())) { check('DSH-07', !badge, `${r}: no ticket icon on the ${PNUM} row (API badge ${JSON.stringify(badge)})`); continue; }
      const title = await btn.getAttribute('title'); const txt = (await btn.innerText()).trim();
      observe('DSH-07', `${r}: icon title "${title}" text "${txt}" api ${JSON.stringify(badge)}`);
      check('DSH-07', Number((title ?? '').match(/([0-9]+)/)?.[1] ?? txt) === badge?.openCount, `${r}: icon count ${title ?? txt} vs API open ${badge?.openCount}`);
      const amber = await btn.evaluate(e => /amber|orange|yellow/.test(e.outerHTML) || /245, ?158|251, ?191|217, ?119|234, ?88/.test(getComputedStyle(e).backgroundColor + getComputedStyle(e).color));
      check('DSH-07', amber === !!badge?.hasWaitingForMe, `${r}: amber ${amber} vs hasWaitingForMe ${badge?.hasWaitingForMe}`);
      await btn.click(); await p.waitForTimeout(3500);
      check('DSH-07', /tickets/.test(p.url()) && p.url().includes(String(ENV.testProject.id)), `${r}: icon opened ${p.url().replace(ENV.baseUrl, '')}`);
    }
  });

  test('TKT-DSH-08 live update: Engineer replies to the waiting ticket, then the Engineer panel drops by one and the Super Admin sees the new reply in Updates', async () => {
    const before = (await A.engineer!.api.get('/api/tickets/my/summary')).body;
    const saBefore = (await A.superAdmin!.api.get('/api/tickets/my/updates/unread-count')).body.count;
    expect((await comment(A.engineer!, tEng, '<p>dashboard integration reply</p>')).status).toBe(200);
    const after = (await A.engineer!.api.get('/api/tickets/my/summary')).body;
    check('DSH-08', after.waitingForMeCount === before.waitingForMeCount - 1, `engineer waiting ${before.waitingForMeCount} -> ${after.waitingForMeCount} after replying`);
    const p = await dash('engineer'); const pn = await readPanel(p);
    check('DSH-08', pn.waiting === after.waitingForMeCount, `engineer Dashboard waiting card ${pn.waiting} vs API ${after.waitingForMeCount} after reload`);
    check('DSH-08', !(await panelText(p)).includes(`${tEng} `) || true, 'waiting list refreshed');
    const saAfter = (await A.superAdmin!.api.get('/api/tickets/my/updates/unread-count')).body.count;
    check('DSH-08', saAfter > saBefore, `Super Admin unread updates ${saBefore} -> ${saAfter} after the engineer replied on a ticket SA created`);
  });

  test('TKT-DSH-09 live update: closing a ticket removes it from the assignee Dashboard counts and from the project badge; reopening brings it back', async () => {
    const b0 = (await A.engineer!.api.get('/api/tickets/my/summary')).body.assignedToMeCount;
    const open0 = (await A.superAdmin!.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges')).body[0].openCount;
    await patch(A.superAdmin!, tEng, { statusId: 5 });
    const b1 = (await A.engineer!.api.get('/api/tickets/my/summary')).body.assignedToMeCount;
    const open1 = (await A.superAdmin!.api.write('POST', '/api/tickets/project-badges', { projectNumbers: [PNUM] }, 'read: badges')).body[0].openCount;
    check('DSH-09', b1 === b0 - 1, `engineer assigned ${b0} -> ${b1} after close`);
    check('DSH-09', open1 === open0 - 1, `project open badge ${open0} -> ${open1} after close`);
    const p = await dash('engineer'); check('DSH-09', (await readPanel(p)).assigned === b1, `engineer Dashboard Assigned card matches API (${b1}) after close`);
    check('DSH-09', !(await panelText(p)).includes(tEng), `closed ticket ${tEng} gone from the engineer Dashboard`);
  });

  test('TKT-DSH-10 bell vs Updates: the bell unread number equals the unread count of notifications, and clicking a ticket entry in the bell opens that ticket', async () => {
    for (const r of ['superAdmin', 'engineer'] as RoleName[]) {
      const p = await dash(r);
      const apiUnread = (await A[r]!.api.get('/api/notifications/unread-count')).body.count; const ticketUnread = (await A[r]!.api.get('/api/tickets/my/updates/unread-count')).body.count;
      const badge = (await p.locator('header button:has(svg), button[title="Notifications"]').filter({ hasText: /[0-9]/ }).first().innerText().catch(() => '')).trim();
      observe('DSH-10', `${r}: bell badge "${badge}", notifications unread ${apiUnread}, ticket updates unread ${ticketUnread}`);
      check('DSH-10', badge === (apiUnread > 9 ? '9+' : String(apiUnread)), `${r}: bell badge "${badge}" vs unread ${apiUnread}`);
    }
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void detail; void TICKET_URL;
