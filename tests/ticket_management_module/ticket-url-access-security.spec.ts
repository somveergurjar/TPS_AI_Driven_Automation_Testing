// Ticket URL access security: the ticket URL (project id, ticket code, ?number=&name=) is visible in the address bar / header.
// Is that a leak? Answer = only if the server serves the ticket to someone who must not see it.
// Cases: TKT-URL-01..10 (see master test cases section "URL access"). Probe writes only on tickets this script creates (title "QA TKT <run> url ...").
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-url-access-security.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { rec, shot } from '../support/scratch';
import { hasCreds, RoleName } from '../support/loginFlow';
import { PID, PNUM, T, TICKET_URL, base, create, detail, patch, comment, closeMine, apiSession, uiSession, go, bad, expect, check, finish, Sess, openCreate, dialog, pick } from './helpers';

test.describe.configure({ mode: 'serial' });
const CANDIDATES: RoleName[] = ['clientAdmin', 'external', 'affiliate', 'workshop', 'epc', 'partner', 'globalAgent', 'expert', 'installation', 'plantOwner'];
let sa: Sess, eng: Sess | undefined;
const outsiders: Sess[] = [];
let intCode = '', extCode = '';
const MARK = `URLSECRET${Date.now()}`;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  sa = (await apiSession(browser, 'superAdmin'))!;
  eng = hasCreds('engineer') ? await apiSession(browser, 'engineer').catch(() => undefined) : undefined;
  const i = await create(sa, base('url internal', { isInternal: true, descriptionHtml: `<p>${MARK} internal</p>` }));
  const e = await create(sa, base('url external', { isInternal: false, descriptionHtml: `<p>${MARK} external</p>` }));
  intCode = i.body?.ticketCode; extCode = e.body?.ticketCode;
  rec('URL-00', 'OBSERVE', `internal ${intCode}, external ${extCode}`);
  const cands: Sess[] = [];
  for (const r of CANDIDATES) {
    if (!hasCreds(r)) { rec('URL-00', 'OBSERVE', `${r}: no credentials in .env`); continue; }
    try { const s = await apiSession(browser, r); if (s) cands.push(s); } catch (err: any) { rec('URL-00', 'OBSERVE', `${r}: login failed ${String(err.message).slice(0, 80)}`); }
  }
  for (const s of cands) {
    const l = await s.api.get(`/api/tickets/projects/${PID}`, { pageSize: 5 });
    const gi = (await s.api.get(`/api/tickets/${intCode}`)).status, ge = (await s.api.get(`/api/tickets/${extCode}`)).status;
    rec('URL-00', 'OBSERVE', `${s.role}: project list ${l.status} (${(l.body?.items ?? []).length} items) | internal ticket ${gi} | external ticket ${ge}`);
    if (bad(gi) && bad(ge)) outsiders.push(s); else await s.close();
  }
  rec('URL-00', 'OBSERVE', `outsiders (cannot open either ticket): ${outsiders.map(o => o.role).join(', ') || 'none'}`);
});
test.afterAll(async () => { await closeMine(sa); for (const s of [sa, eng, ...outsiders]) await s?.close(); });

test.describe('Ticket URL access security', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-URL-01 an outsider (no access to the project) cannot read, edit or comment a ticket by its code (API)', async () => {
    check('URL-01a', outsiders.length > 0, outsiders.length ? `${outsiders.length} outsider account(s): ${outsiders.map(o => o.role).join(', ')}` : 'no account without access to the project found, IDOR could not be exercised');
    for (const o of outsiders) for (const code of [intCode, extCode]) {
      const g = await o.api.get(`/api/tickets/${code}`);
      expect(bad(g.status), `${o.role} GET ${code} -> ${g.status}`).toBe(true);
      expect(g.text.includes(MARK), `${o.role} GET ${code} body leaked the description`).toBe(false);
      expect(g.text.includes('url internal') || g.text.includes('url external'), `${o.role} GET ${code} body leaked the title`).toBe(false);
      for (const sub of ['comments', 'attachments', 'activity']) {
        const x = await o.api.get(`/api/tickets/${code}/${sub}`);
        expect(x.status === 200 && x.text.length > 20, `${o.role} GET ${code}/${sub} -> ${x.status} with data`).toBe(false);
      }
      const p = await patch(o, code, { priority: 'Low' });
      expect(bad(p.status), `${o.role} PATCH ${code} -> ${p.status}`).toBe(true);
      const c = await comment(o, code, '<p>outsider comment</p>');
      expect(bad(c.status), `${o.role} POST comment ${code} -> ${c.status}`).toBe(true);
      rec('URL-01', 'OBSERVE', `${o.role} ${code}: GET ${g.status}, PATCH ${p.status}, comment ${c.status}`);
    }
    const d = (await detail(sa, extCode)).body;
    expect(d.priority, 'ticket was changed by an outsider').toBe('Medium');
    expect((d.comments ?? []).length, 'outsider comment stored').toBe(0);
  });

  test('TKT-URL-02 a member who is not assigned sees none of the ticket via the project list (200 with no ticket data)', async () => {
    for (const o of outsiders) {
      const r = await o.api.get(`/api/tickets/projects/${PID}`, { pageSize: 200 });
      expect(r.text.includes(MARK) || r.text.includes('url internal') || r.text.includes('url external'), `${o.role} list contains the unassigned ticket`).toBe(false);
      rec('URL-02', 'OBSERVE', `${o.role}: list ${r.status}, ${(r.body?.items ?? []).length} item(s)`);
    }
  });

  test('TKT-URL-10 a TRUE non-member (project the account does not belong to) is refused on every ticket endpoint and in the browser', async ({ browser }) => {
    const projects = ((await sa.api.get('/api/projects', { page: 1, pageSize: 100 })).body?.items ?? []) as any[];
    const mem: Record<string, number[]> = {};
    for (const o of outsiders) mem[o.role] = (((await o.api.get('/api/projects', { page: 1, pageSize: 100 })).body?.items ?? []) as any[]).map(p => p.projectId);
    const X = projects.find(p => p.projectId !== PID && outsiders.some(o => !mem[o.role].includes(p.projectId)));
    check('URL-10a', !!X, X ? `foreign project ${X.projectId} ${X.projectNumber}` : 'no project found that a test account does not belong to');
    if (!X) return;
    const t = await sa.api.write('POST', `/api/tickets/projects/${X.projectId}`, base('url foreign project', { isInternal: false, descriptionHtml: `<p>${MARK} foreign</p>` }), 'QA TKT ticket in a foreign project');
    const code = t.body?.ticketCode; check('URL-10b', !!code, `SA created ${code} in project ${X.projectId}`);
    if (!code) return;
    const nons = outsiders.filter(o => !mem[o.role].includes(X.projectId));
    for (const o of nons) {
      const g = await o.api.get(`/api/tickets/${code}`);
      const l = await o.api.get(`/api/tickets/projects/${X.projectId}`, { pageSize: 5 });
      const m = await o.api.get(`/api/tickets/projects/${X.projectId}/members`);
      const nc = await o.api.get(`/api/tickets/projects/${X.projectId}/next-code`);
      const c = await comment(o, code, '<p>non-member comment</p>');
      const p = await patch(o, code, { priority: 'Low' });
      const w = await o.api.write('POST', `/api/tickets/projects/${X.projectId}`, base('url non-member create'), 'QA TKT non-member create (must be refused)');
      if (w.body?.ticketCode) await patch(sa, w.body.ticketCode, { statusId: 5 }).catch(() => {});
      for (const [n, r] of [['GET ticket', g], ['list', l], ['members', m], ['next-code', nc], ['comment', c], ['patch', p], ['create', w]] as const) expect(bad(r.status), `${o.role} ${n} -> ${r.status}`).toBe(true);
      expect(g.text.includes(MARK), `${o.role} leaked the ticket text`).toBe(false);
      rec('URL-10', 'OBSERVE', `${o.role}: ticket ${g.status}, list ${l.status}, members ${m.status}, next-code ${nc.status}, comment ${c.status}, patch ${p.status}, create ${w.status}`);
    }
    const r0 = nons[0];
    if (r0) {
      const ui = await uiSession(browser, r0.role);
      await go(ui.page, r0.role, `${ENV.baseUrl}/projects/${X.projectId}/tickets/${code}?number=${X.projectNumber}&name=${encodeURIComponent(X.name ?? '')}`);
      await ui.page.waitForTimeout(9000);
      const txt = (await ui.page.locator('body').innerText().catch(() => '')).replace(/s+/g, ' ');
      expect(txt.includes(MARK), `${r0.role} saw the foreign ticket in the browser`).toBe(false);
      rec('URL-10', 'OBSERVE', `${r0.role} browser: ${txt.slice(txt.indexOf('Projects/'), txt.indexOf('Projects/') + 120)}`);
      await ui.close();
    }
    await patch(sa, code, { statusId: 5 });
  });

  test('TKT-URL-03 an outsider opening the ticket URL in the browser sees no ticket data (UI)', async ({ browser }) => {
    for (const o of outsiders.slice(0, 2)) {
      const ui = await uiSession(browser, o.role);
      for (const [label, code] of [['internal', intCode], ['external', extCode]] as const) {
        await go(ui.page, o.role, TICKET_URL(code));
        await ui.page.waitForTimeout(8000);
        const txt = (await ui.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
        await shot(ui.page, `url-${o.role}-${label}`).catch(() => {});
        expect(txt.includes(MARK) || txt.includes('url internal') || txt.includes('url external'), `${o.role} saw ${label} ticket data at ${ui.page.url()}`).toBe(false);
        rec('URL-03', 'OBSERVE', `${o.role} ${label}: ends on ${ui.page.url().replace(ENV.baseUrl, '')}, visible: ${txt.slice(0, 160)}`);
      }
      await ui.close();
    }
    check('URL-03a', outsiders.length > 0, 'UI case ran with at least one outsider');
  });

  test('TKT-URL-04 not signed in: the ticket URL redirects to login and shows no data', async ({ browser }) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    await page.goto(TICKET_URL(extCode), { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(6000);
    const txt = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    expect(page.url().includes('/login') || !txt.includes(MARK), `anonymous at ${page.url()}`).toBe(true);
    expect(txt.includes(MARK), 'anonymous saw ticket data').toBe(false);
    rec('URL-04', 'OBSERVE', `anonymous ends on ${page.url().replace(ENV.baseUrl, '')}; title "${await page.title()}"`);
    await ctx.close();
  });

  test('TKT-URL-05 the URL carries only project id, ticket code, number and name: no token, e-mail, or ticket text', async () => {
    const u = TICKET_URL(extCode);
    rec('URL-05', 'OBSERVE', u.replace(ENV.baseUrl, ''));
    expect(/token|password|secret|@|session|jwt/i.test(u.split('?')[1] ?? ''), 'sensitive word in query string').toBe(false);
    expect(u.includes(MARK), 'ticket text in the URL').toBe(false);
  });

  test('TKT-URL-06 URL tampering: wrong project id / number / name for a ticket the user may see (UI)', async ({ browser }) => {
    const ui = await uiSession(browser, 'superAdmin');
    const cases: Array<[string, string]> = [
      ['wrong project id 1', `${ENV.baseUrl}/projects/1/tickets/${extCode}?number=${PNUM}&name=x`],
      ['wrong number', `${ENV.baseUrl}/projects/${PID}/tickets/${extCode}?number=0000-00&name=x`],
      ['name with html', `${ENV.baseUrl}/projects/${PID}/tickets/${extCode}?number=${PNUM}&name=${encodeURIComponent('<img src=x onerror=window.__xss=1>')}`],
      ['name with script', `${ENV.baseUrl}/projects/${PID}/tickets/${extCode}?number=${PNUM}&name=${encodeURIComponent('"><script>window.__xss=1</script>')}`],
      ['code in lower case', `${ENV.baseUrl}/projects/${PID}/tickets/${extCode.toLowerCase()}?number=${PNUM}&name=x`],
      ['unknown code', `${ENV.baseUrl}/projects/${PID}/tickets/${PNUM}-T9999?number=${PNUM}&name=x`],
    ];
    for (const [label, url] of cases) {
      await go(ui.page, 'superAdmin', url);
      await ui.page.waitForTimeout(6000);
      const xss = await ui.page.evaluate(() => (window as any).__xss).catch(() => undefined);
      const txt = (await ui.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
      expect(xss, `script executed through the URL (${label})`).toBeUndefined();
      rec('URL-06', 'OBSERVE', `${label}: shows ticket=${txt.includes(MARK)} | ${txt.slice(60, 200)}`);
    }
    await ui.close();
  });

  test('TKT-URL-07 sequential code guessing as an outsider answers the same for existing and non-existing codes (no oracle)', async () => {
    for (const o of outsiders.slice(0, 2)) {
      const exist = (await o.api.get(`/api/tickets/${extCode}`)).status;
      const ghost = (await o.api.get(`/api/tickets/${PNUM}-T9999`)).status;
      rec('URL-07', 'OBSERVE', `${o.role}: existing ${exist}, non-existing ${ghost}`);
      expect(exist, `${o.role}: existing ticket answers ${exist} but a non-existing one ${ghost} (code guessing tells which exist)`).toBe(ghost);
    }
  });

  test('TKT-URL-08 the engineer (with access) opens the same URL: works, and the page title does not repeat ticket text', async ({ browser }) => {
    if (!eng) { rec('URL-08', 'OBSERVE', 'no engineer session'); return; }
    const ui = await uiSession(browser, 'engineer');
    await go(ui.page, 'engineer', TICKET_URL(extCode));
    await ui.page.waitForTimeout(12000);
    const txt = (await ui.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await shot(ui.page, 'url-engineer-external').catch(() => {});
    rec('URL-08', 'OBSERVE', `engineer on ${extCode}: loaded=${txt.includes(MARK)} title="${await ui.page.title()}" | ${txt.slice(60, 220)}`);
    expect(txt.includes('Loading ticket...') && !txt.includes(MARK), 'ticket page stays on "Loading ticket..." for an authorised engineer').toBe(false);
    await ui.close();
  });

  test('TKT-URL-09 error bodies for a refused ticket carry no stack trace, SQL text or other users data', async () => {
    for (const o of outsiders.slice(0, 2)) {
      const r = await o.api.get(`/api/tickets/${intCode}`);
      expect(/exception|stack|at [A-Z][\w.]+\(|select .* from|sqlstate|microsoft\.|system\./i.test(r.text), `${o.role}: ${r.text.slice(0, 120)}`).toBe(false);
    }
  });

  test('TKT-URL-11 project id swapped in the URL (client changes 43 to another id): Create ticket and every write is refused, nothing lands in the other project', async ({ browser }) => {
    const cli = outsiders.find(o => o.role === 'clientAdmin');
    if (!cli) { check('URL-11a', false, 'no clientAdmin session'); return; }
    const projects = ((await sa.api.get('/api/projects', { page: 1, pageSize: 200 })).body?.items ?? []) as any[];
    const mine = (((await cli.api.get('/api/projects', { page: 1, pageSize: 200 })).body?.items ?? []) as any[]).map(p => p.projectId);
    const foreign = projects.filter(p => !mine.includes(p.projectId));
    rec('URL-11', 'OBSERVE', `clientAdmin belongs to project ids [${mine.join(',')}]; ${foreign.length} foreign project(s) exist`);
    // API: read every foreign project, write on a sample
    let leaks = 0;
    for (const p of foreign) {
      const g = await cli.api.get(`/api/tickets/projects/${p.projectId}`, { pageSize: 5 });
      if (g.status < 400) { leaks++; check('URL-11b', false, `clientAdmin read tickets of foreign project ${p.projectId} -> ${g.status}`); }
    }
    rec('URL-11', 'OBSERVE', `foreign project lists answered with data: ${leaks} of ${foreign.length}`);
    const T0 = T('url swap');
    for (const p of foreign.slice(0, 6)) {
      const w = await cli.api.write('POST', `/api/tickets/projects/${p.projectId}`, { title: T0, categoryId: 1, priority: 'Medium' }, 'QA TKT client create on a foreign project (must be refused)');
      if (w.body?.ticketCode) await patch(sa, w.body.ticketCode, { statusId: 5 }).catch(() => {});
      expect(bad(w.status), `clientAdmin POST create on foreign project ${p.projectId} -> ${w.status} ${w.body?.ticketCode ?? ''}`).toBe(true);
    }
    // mass assignment: body says another project, URL says the client's own
    const own = mine.includes(PID) ? PID : mine[0];
    const mix = await cli.api.write('POST', `/api/tickets/projects/${own}`, { title: T('url mass project'), categoryId: 1, priority: 'Medium', projectId: foreign[0]?.projectId }, 'QA TKT client create with a foreign projectId in the body');
    if (mix.body?.ticketCode) {
      await patch(sa, mix.body.ticketCode, { statusId: 5 }).catch(() => {});
      expect(mix.body.ticketCode.startsWith(own === PID ? PNUM : ''), `body projectId overrode the URL project: ticket ${mix.body.ticketCode}`).toBe(true);
      const mv = await patch(cli, mix.body.ticketCode, { projectId: foreign[0]?.projectId });
      const after = (await detail(sa, mix.body.ticketCode)).body;
      expect(String(after?.ticketCode).startsWith(PNUM), `ticket moved to another project by PATCH: ${after?.ticketCode}`).toBe(true);
      rec('URL-11', 'OBSERVE', `mass-assignment create ${mix.body.ticketCode}, move attempt -> ${mv.status}`);
    }
    // UI: exactly what the tester did, project 1 in the address bar
    const fp = foreign[0];
    const ui = await uiSession(browser, 'clientAdmin');
    await go(ui.page, 'clientAdmin', `${ENV.baseUrl}/projects/${fp.projectId}/tickets?number=${PNUM}&name=${encodeURIComponent(ENV.testProject.name)}`);
    await ui.page.waitForTimeout(6000);
    const seen: string[] = [];
    ui.page.on('response', r => { if (r.url().includes('/api/tickets/') && r.request().method() !== 'GET') seen.push(`${r.request().method()} ${r.url().split('/api')[1]} -> ${r.status()}`); });
    const btn = ui.page.getByRole('button', { name: /New Ticket/i }).first();
    rec('URL-11', 'OBSERVE', `UI project ${fp.projectId}: New Ticket button visible=${await btn.isVisible().catch(() => false)}`);
    if (await btn.isVisible().catch(() => false)) {
      await openCreate(ui.page);
      const d = dialog(ui.page);
      await ui.page.waitForTimeout(3000);
      await d.locator('input[placeholder^="e.g."]').fill(T('url swap ui'));
      await pick(ui.page, d, 'Select category', 'Technical Query').catch(() => {});
      await d.locator('input[placeholder="Select assignee"]').click().catch(() => {});
      await ui.page.waitForTimeout(800);
      const opts = await ui.page.getByRole('option').count();
      rec('URL-11', 'OBSERVE', `UI assignee options offered: ${opts}`);
      await d.getByRole('button', { name: /^Create Ticket$/i }).click().catch(() => {});
      await ui.page.waitForTimeout(6000);
      await shot(ui.page, 'url-swap-create');
      rec('URL-11', 'OBSERVE', `UI create attempt requests: ${seen.join(' | ') || 'none sent (blocked by form validation)'}`);
      expect(seen.some(s => /-> 2\d\d/.test(s)), `UI created a ticket in foreign project ${fp.projectId}: ${seen.join(' | ')}`).toBe(false);
    }
    await ui.close();
    const lst = ((await sa.api.get(`/api/tickets/projects/${fp.projectId}`, { pageSize: 500 })).body?.items ?? []) as any[];
    expect(lst.filter(i => String(i.title).includes('url swap')).map(i => i.ticketCode), `QA tickets that landed in foreign project ${fp.projectId}`).toEqual([]);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
