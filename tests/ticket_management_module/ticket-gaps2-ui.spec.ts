// Gap-closing UI cases from the 07 Dec 2026 staging run and the QA manual list (★ rows in TICKET_MANAGEMENT_MASTER_TEST_CASES.md).
// Cases: TKT-STA-13 (UI), TKT-NAV-15/16/17/18, CRE-26/27/28, LST-17/18/19/20/21/22, DET-12/13/14/15, STA-14/15/16/17, CMT-24/25/26/27/28/29/30/31/32/33/34/35,
//        ATT-16/18/19/20/21/22, NOT-13/15/16, LAY-06/07/09
// Roles: Super Admin + one client-side reporter (Plant Owner when configured, else Client Admin).
// Tickets come from the API (TKT_REALISTIC=1 gives plant-style titles for shared / staging projects) and are closed in afterAll.
// Dialogs that would delete or post are cancelled; the Create pop-up is never submitted. TKT_WAIT_EDIT=1 adds the 16-minute
// live-expiry check of the edit window.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-gaps2-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=1800000
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { hasCreds, RoleName } from '../support/loginFlow';
import { shot } from '../support/scratch';
import { PID, RUN, T, TICKET_URL, made, detail, comment, patch, closeMine, apiSessions, uiSession, go, openCreate, dialog, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
const REAL = process.env.TKT_REALISTIC === '1';
const title = (real: string, qa: string) => (REAL ? `${real} (ref ${RUN})` : T(qa));
let sa: Sess, cl: Sess; let clRole: RoleName = 'plantOwner';
let ui: UiSess, cui: UiSess;
let catId = 1, closedId = 5, clId = 0;
let main = '', closed = '', oq = '';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Contents 4 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj\n4 0 obj<</Length 60>>stream\nBT /F1 18 Tf 60 520 Td (P&ID 2612-01-PID-001 Rev C) Tj ET\nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const DXF = Buffer.from('0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n100\n21\n0\n0\nENDSEC\n0\nEOF\n');
const upload = (who: Sess, code: string, name: string, buffer: Buffer, mimeType: string) =>
  who.request.post(`${ENV.apiUrl}/api/tickets/${code}/attachments`, { headers: { authorization: who.token }, multipart: { files: { name, mimeType, buffer } } });
const mk = async (who: Sess, real: string, qa: string, extra: any = {}) => {
  const r = await who.api.write('POST', `/api/tickets/projects/${PID}`, { title: title(real, qa), categoryId: catId, priority: 'Medium', isInternal: false, ...extra }, 'QA TKT create ticket for UI gap cases');
  if (r.body?.ticketCode) made.push(r.body.ticketCode);
  return r.body?.ticketCode as string;
};
const open = async (p: Page, role: RoleName, code?: string) => {
  await go(p, role, TICKET_URL(code));
  await p.locator('input[placeholder*="Search tickets"], [contenteditable=true]').first().waitFor({ state: 'attached', timeout: 45000 }); // list search is hidden below 1024 px
  await p.waitForTimeout(2500);
};
const composer = (p: Page) => p.locator('[contenteditable=true]').last();
const chips = async (p: Page) => Object.fromEntries((await p.locator('button').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(t => /·\s*\d+$/.test(t)).map(t => { const m = t.match(/^(.*?)\s*·\s*(\d+)$/)!; return [m[1].toLowerCase(), Number(m[2])]; }));
const bubble = (p: Page, text: string) => p.locator('main').getByText(text, { exact: false }).last();
const native = (p: Page) => { const got: string[] = []; const h = async (d: any) => { got.push(`${d.type()}: ${d.message()}`); await d.dismiss().catch(() => {}); }; p.on('dialog', h); return { got, off: () => p.off('dialog', h) }; };
const covered = (p: Page, sel: string) => p.evaluate((s) => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false; const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!hit && !e.contains(hit) && !hit.contains(e); }).length, sel);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(1_200_000);
  if (!hasCreds('plantOwner')) clRole = 'clientAdmin';
  const s = await apiSessions(browser, ['superAdmin', clRole]);
  sa = s.superAdmin!; cl = s[clRole]!;
  const cats = ((await sa.api.get('/api/ticket-settings/categories')).body ?? []) as any[];
  catId = cats.find(c => /technical/i.test(c.name))?.id ?? cats[0]?.id ?? 1;
  closedId = (((await sa.api.get('/api/ticket-settings/statuses')).body ?? []) as any[]).find(x => x.isClosed)?.id ?? 5;
  main = await mk(cl, 'Instrument air dryer AD-01: spare filter element part number', 'gaps2 ui main');
  clId = (await detail(cl, main)).body?.reporter?.id ?? 0;
  await comment(sa, main, '<p>The dryer uses a 1 micron coalescing element. We are checking the exact part number with the vendor.</p>');
  await comment(cl, main, '<p>Thanks. Current element was installed in March, pressure drop is now 0.6 bar.</p>');
  await upload(cl, main, 'AD-01_Nameplate.png', PNG, 'image/png');
  await upload(cl, main, '2612-01-PID-001_RevC.pdf', PDF, 'application/pdf');
  await upload(cl, main, 'AD-01_GA_RevA.dxf', DXF, 'application/dxf');
  closed = await mk(cl, 'Boiler feed pump P-410: confirm mechanical seal flush plan', 'gaps2 ui closed');
  await comment(sa, closed, '<p>Plan 11 is correct for this service. Closing as answered.</p>');
  await patch(sa, closed, { statusId: closedId });
  oq = await mk(cl, 'Sample cooler SC-03: confirm cooling water flow rate', 'gaps2 ui oq');
  await comment(sa, oq, `<p><span data-type="mention" data-id="${clId}">@reporter</span> what is the design cooling water flow on site?</p>`, { mentionUserIds: [clId] });
  ui = await uiSession(browser, 'superAdmin', { width: 1600, height: 900 });
  cui = await uiSession(browser, clRole, { width: 1600, height: 900 });
});
test.afterAll(async () => { await closeMine(sa); await ui?.close(); await cui?.close(); await sa?.close(); await cl?.close(); });

test.describe('Staging gap cases (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-NAV-15/16/18 page header, active sidebar item, tab title count vs bell', { tag: '@smoke' }, async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const header = (await p.locator('header h1, h1').first().innerText().catch(() => '')).trim();
    check('NAV-15', !/projects\/\d+\/tickets/i.test(header), `page header reads "${header}"`);
    const side = await p.evaluate(() => {
      const links = [...document.querySelectorAll('aside a, aside button, nav a, nav button')] as HTMLElement[];
      const bg = links.map(a => getComputedStyle(a).backgroundColor + '|' + getComputedStyle(a).color);
      const common = bg.sort((a, b) => bg.filter(x => x === a).length - bg.filter(x => x === b).length).pop();
      return links.filter(a => /^(projects|tickets)$/i.test(a.innerText.trim())).map(a => ({ t: a.innerText.trim(), active: a.getAttribute('aria-current') === 'page' || getComputedStyle(a).backgroundColor + '|' + getComputedStyle(a).color !== common }));
    });
    check('NAV-16', side.some(s => s.active), `sidebar Projects/Tickets active state: ${JSON.stringify(side)}`);
    const tab = await p.title();
    const badge = (await p.locator('button[title=Notifications]').innerText().catch(() => '')).trim() || '0';
    const n = tab.match(/^\((\d+)\)/)?.[1];
    check('NAV-18', !n || n === badge.replace('+', ''), `tab "${tab}" vs bell "${badge}"`);
    await shot(p, 'tkt-gaps2-header');
  });

  test('TKT-NAV-17 the client-side role can reach tickets from the menu or a dashboard panel', async () => {
    const p = cui.page;
    await go(p, clRole, `${ENV.baseUrl}/dashboard`);
    await p.waitForTimeout(3000);
    const menu = await p.locator('aside, nav').first().innerText().catch(() => '');
    const body = await p.locator('body').innerText();
    check('NAV-17', /\btickets\b/i.test(menu) || /my tickets/i.test(body), `${clRole} menu: ${menu.replace(/\s+/g, ' ').slice(0, 160)}`);
  });

  test('TKT-CRE-26/27/28 Create pop-up: default assignees for the client side, client in the picker, letter case', async () => {
    const p = cui.page;
    await open(p, clRole);
    await openCreate(p).catch(async () => { await p.getByRole('button', { name: /^\+?\s*New$/i }).first().click(); await p.getByText(/CREATE NEW TICKET/i).first().waitFor({ timeout: 15000 }); });
    await p.waitForTimeout(2500);
    const d = dialog(p);
    const boxes = d.locator('input[type=checkbox]');
    const summary = (await d.innerText()).match(/(\d+) of (\d+) selected/i);
    const ticked = summary ? Number(summary[1]) : await boxes.evaluateAll(bs => bs.filter(b => (b as HTMLInputElement).checked && !/internal/i.test(b.closest('label, div')?.textContent ?? '')).length);
    observe('CRE-26', `assignee summary in pop-up: ${summary?.[0] ?? 'none'}`);
    check('CRE-26', ticked <= 2, `${ticked} assignees pre-selected for ${clRole}`);
    const heading = (await d.getByText(/create new ticket/i).first().innerText()).trim();
    const btn = (await d.getByRole('button', { name: /create ticket/i }).first().innerText()).trim();
    const ph = await d.locator('input[placeholder], [data-placeholder], textarea[placeholder]').evaluateAll(es => es.map(e => e.getAttribute('placeholder') ?? e.getAttribute('data-placeholder') ?? ''));
    const caps = (s: string) => s.length > 3 && s === s.toUpperCase();
    check('CRE-28', caps(heading) === caps(btn) && new Set(ph.filter(x => x.length > 5).map(caps)).size <= 1, `heading "${heading}", button "${btn}", placeholders ${JSON.stringify(ph)}`);
    await shot(p, 'tkt-gaps2-create-client');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    if (await d.isVisible().catch(() => false)) await d.getByRole('button', { name: /cancel/i }).first().click().catch(() => {});
    // CRE-27: the + Assignee picker of a ticket (SA view) offers the client as an assignee?
    await open(ui.page, 'superAdmin', main);
    await ui.page.getByRole('button', { name: /assignee/i }).first().click().catch(() => {});
    await ui.page.waitForTimeout(1200);
    const clientTags = await ui.page.getByText(/^client$/i).filter({ visible: true }).count();
    const reporterTags = await ui.page.getByText(/^reporter$/i).filter({ visible: true }).count();
    check('CRE-27', clientTags === 0 || reporterTags > 0, `${clientTags} client user(s) offered as assignee in + Assignee, labelled "Client" not "Reporter"`);
    await shot(ui.page, 'tkt-gaps2-assignee-picker');
    await ui.page.keyboard.press('Escape');
    await ui.page.getByRole('button', { name: /^cancel$/i }).first().click().catch(() => {});
  });

  test('TKT-LST-17/21 status chips equal the API counts; one chip per status; chip and Status dropdown agree', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const c = await chips(p);
    const items = ((await sa.api.get(`/api/tickets/projects/${PID}`, { pageSize: 500 })).body?.items ?? []) as any[];
    const api = { all: items.length, closed: items.filter(t => t.statusIsClosed).length, open: items.filter(t => !t.statusIsClosed).length, awaiting: items.filter(t => !t.statusIsClosed && t.isAwaitingResponse).length };
    observe('LST-17', `chips ${JSON.stringify(c)}; API ${JSON.stringify(api)}`);
    check('LST-17', c['all'] === api.all && c['closed'] === api.closed && (c['open'] ?? api.open) === api.open, 'chip counts vs API counts');
    const statuses = (((await sa.api.get('/api/ticket-settings/statuses')).body ?? []) as any[]).map(s => String(s.name).toLowerCase());
    check('LAY-07', Object.keys(c).filter(k => k !== 'all').every(k => statuses.includes(k)), `chip names ${JSON.stringify(Object.keys(c))} vs status names ${JSON.stringify(statuses)}`);
    await p.getByRole('button', { name: /^Filter/ }).first().click();
    const sel = p.locator('select').filter({ has: p.locator('option', { hasText: /closed/i }) }).first();
    if (await sel.count()) {
      await sel.selectOption({ label: (await sel.locator('option', { hasText: /closed/i }).first().innerText()).trim() });
      await p.getByRole('button', { name: 'Done', exact: true }).click();
      await p.waitForTimeout(1500);
      const after = await chips(p);
      check('LST-21', after['all'] === api.closed, `Status dropdown Closed → All chip ${after['all']} (closed tickets ${api.closed})`);
      await p.getByRole('button', { name: /^Filter/ }).first().click();
      await p.getByText(/clear filters/i).first().click().catch(() => {});
      await p.getByRole('button', { name: 'Done', exact: true }).click().catch(() => {});
    } else observe('LST-21', 'no Status dropdown in the filter');
  });

  test('TKT-LST-18/19/20 filter pop-up dismiss, search clear button, assignee filter with several assignees', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    await p.getByRole('button', { name: /^Filter/ }).first().click(); await p.waitForTimeout(600);
    const cat = p.getByText(/^category$/i).first();
    await p.mouse.click(1200, 650); await p.waitForTimeout(600);
    const afterClick = await cat.isVisible().catch(() => false);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    const afterEsc = await cat.isVisible().catch(() => false);
    check('LST-18', !afterClick && !afterEsc, `pop-up open after outside click ${afterClick}, after Esc ${afterEsc}`);
    await shot(p, 'tkt-gaps2-filter');
    const assignee = p.locator('select').filter({ has: p.locator('option', { hasText: /super admin/i }) }).first();
    if (afterEsc || await assignee.isVisible().catch(() => false)) {
      if (await assignee.count()) {
        await assignee.selectOption({ label: (await assignee.locator('option', { hasText: /super admin/i }).first().innerText()).trim() });
        await p.getByRole('button', { name: 'Done', exact: true }).click(); await p.waitForTimeout(1500);
        const shown = (await chips(p))['all'];
        const me = (await detail(sa, main)).body?.comments?.find((x: any) => /super admin/i.test(x.author?.name ?? ''))?.author?.id;
        const items = ((await sa.api.get(`/api/tickets/projects/${PID}`, { pageSize: 500 })).body?.items ?? []) as any[];
        const want = items.filter(t => JSON.stringify(t.assignees ?? t.assignee ?? '').includes(`"id":${me}`)).length;
        check('LST-20', shown === want, `Assignee = SUPER ADMIN shows ${shown}, API tickets with SUPER ADMIN among assignees ${want}`);
        await p.getByRole('button', { name: /^Filter/ }).first().click();
        await p.getByText(/clear filters/i).first().click().catch(() => {});
        await p.getByRole('button', { name: 'Done', exact: true }).click().catch(() => {});
      }
    } else await p.getByRole('button', { name: 'Done', exact: true }).click().catch(() => {});
    const s = p.locator('input[placeholder*="Search tickets"]');
    await s.fill('pump'); await p.waitForTimeout(800);
    const clear = await s.evaluate(e => { const box = e.closest('div')!; return !!box.querySelector('button, [role=button], [aria-label*="clear" i]'); });
    check('LST-19', clear, 'no clear (×) control in the ticket list search');
    await s.fill('');
  });

  test('TKT-LST-22 list preview shows the full sender name or "You"', async () => {
    const p = cui.page;
    await open(p, clRole, main);
    const prev = await p.locator('main').evaluate(m => [...m.querySelectorAll('*')].filter(e => e.children.length === 0 && /^[A-Za-z][\w .'-]{0,30}:\s/.test(e.textContent ?? '')).map(e => (e.textContent ?? '').split(':')[0]).slice(0, 20));
    const names = (((await sa.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'external' })).body ?? []) as any[]).map(m => String(m.name ?? m.fullName ?? ''));
    const cut = prev.filter(x => x !== 'You' && !names.some(n => n.toLowerCase() === x.toLowerCase()) && names.some(n => n.toLowerCase().startsWith(x.toLowerCase() + ' ')));
    check('LST-22', cut.length === 0, `preview prefixes cut to first word: ${JSON.stringify(cut)} (all ${JSON.stringify(prev)})`);
  });

  test('TKT-DET-12/13/14/15 client description edit visible to TPS; title edit; Details panel beside chat; priority / due date shown', async () => {
    const r = await cl.api.write('PUT', `/api/tickets/${main}/description`, { descriptionHtml: '<p>Need the part number of the 1 micron coalescing element for dryer AD-01 (pressure drop now 0.6 bar).</p>' }, 'QA TKT client edits own description');
    observe('DET-12', `client PUT description ${r.status}`);
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const chat = await p.locator('main').innerText();
    check('DET-12', /(updated|edited|changed) the description/i.test(chat), 'description edit by the client is not shown in the conversation');
    await p.getByRole('button', { name: 'Details', exact: true }).click().catch(() => {}); await p.waitForTimeout(1200);
    const panel = p.locator('aside, div').filter({ hasText: /^DETAILS/ }).last();
    const titleEdit = await p.locator('main').evaluate(m => { const t = [...m.querySelectorAll('*')].find(e => /^title$/i.test(e.textContent?.trim() ?? '')); return !!t?.parentElement?.querySelector('button'); });
    check('DET-13', titleEdit, 'no Edit control for the title in Details');
    const hidden = await covered(p, 'main p');
    check('DET-14', hidden === 0, `${hidden} conversation paragraphs covered by the Details panel`);
    const txt = await p.locator('main').innerText();
    check('DET-15', /\b(low|medium|high|urgent)\b/i.test(txt) && /due/i.test(txt), 'priority or due date not shown on the ticket');
    await shot(p, 'tkt-gaps2-details');
    void panel;
  });

  test('TKT-STA-13 (UI) reporter: Close button offered when the API allows the reporter to close', async () => {
    const p = cui.page;
    await open(p, clRole, main);
    const btn = await p.getByRole('button', { name: /close ticket/i }).count();
    observe('STA-13', `${clRole} sees ${btn} Close button(s) on an open ticket they reported`);
    check('STA-13', btn > 0, `${clRole} Close button on own open ticket: ${btn} (the API accepts close by the reporter)`);
  });

  test('TKT-STA-15/16 closed ticket: composer locked; TKT-STA-14 reactivate dialog text matches the result (client)', async () => {
    const p = cui.page;
    await open(p, clRole, closed);
    const editable = await composer(p).isEditable().catch(() => false);
    const body = await p.locator('main').innerText();
    check('STA-16', !editable || /reactivate to reply|ticket is closed/i.test(body), 'reply box is active on a Closed ticket');
    const re = p.getByRole('button', { name: /reactivate/i }).first();
    if (await re.count()) {
      await re.click(); await p.waitForTimeout(800);
      const dlg = (await p.locator('div.fixed').last().innerText()).replace(/\s+/g, ' ');
      const promised = dlg.match(/back to ([A-Z][a-z]+(?: [A-Z][a-z]+)*)/)?.[1] ?? '';
      await p.locator('div.fixed [contenteditable=true], div.fixed textarea').last().click();
      await p.keyboard.type('The seal flush plan question came up again during the pump overhaul; we need the plan drawing.');
      await p.locator('div.fixed').last().getByRole('button', { name: /reactivate/i }).last().click();
      await p.waitForTimeout(2500);
      let now = ''; for (let i = 0; i < 3 && !now; i++) { const d = (await detail(sa, closed)).body; now = String(d?.status?.name ?? d?.status ?? ''); if (!now) await p.waitForTimeout(2000); }
      check('STA-14', !promised || now.toLowerCase() === promised.toLowerCase(), `dialog says "${promised}", status after reactivate "${now}"`);
    } else observe('STA-14', `${clRole} has no Reactivate button`);
    const sp = ui.page;
    await open(sp, 'superAdmin', closed);
    const close = sp.getByRole('button', { name: /close ticket/i }).first();
    if (await close.count()) {
      await close.click(); await sp.waitForTimeout(800);
      const dlg = sp.locator('div.fixed').last();
      const reason = await dlg.locator('textarea, [contenteditable=true], input[type=text]').count();
      check('STA-15', reason > 0, 'Close dialog asks no reason / resolution');
      await shot(sp, 'tkt-gaps2-close-dialog');
      await dlg.getByRole('button', { name: /cancel/i }).click();
    }
  });

  test('TKT-STA-17 / LAY-06 close dialog warns about open questions; title letter case in header vs dialog', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', oq);
    const head = (await p.locator('main').getByText(new RegExp(oq.replace(/-/g, '.'))).first().locator('xpath=ancestor::div[2]').innerText().catch(() => '')).split('\n').find(l => l.length > 20 && !/^\d/.test(l)) ?? '';
    await p.getByRole('button', { name: /close ticket/i }).first().click(); await p.waitForTimeout(800);
    const dlg = p.locator('div.fixed').last(); const txt = (await dlg.innerText()).replace(/\s+/g, ' ');
    check('STA-17', /1 question is still open|open question/i.test(txt), `Close dialog: ${txt.slice(0, 200)}`);
    const t = (await detail(sa, oq)).body?.title ?? '';
    const inHead = (await p.locator('main').innerText()).includes(t.toUpperCase()) ? 'upper' : 'as typed';
    const inDlg = txt.includes(t.toUpperCase()) ? 'upper' : txt.toLowerCase().includes(t.toLowerCase()) ? 'as typed' : 'absent';
    check('LAY-06', inHead === inDlg, `title case: header ${inHead}, Close dialog ${inDlg}`);
    await dlg.getByRole('button', { name: /cancel/i }).click();
    void head;
  });

  test('TKT-CMT-24/25/27 edit countdown ticks without reload, "(edited)" label, message date and timezone', async () => {
    const text = 'Pressure drop reading taken at 08:30, 0.62 bar across the after-filter.';
    await comment(sa, main, `<p>${text}</p>`);
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const note = async () => Number((await p.locator('main').getByText(/for \d+ more min/).last().innerText().catch(() => '')).match(/(\d+) more/)?.[1] ?? NaN);
    const n1 = await note();
    check('CMT-24', n1 >= 14 && n1 <= 15, `fresh comment shows "${n1} more min" (window 15)`);
    await p.waitForTimeout(65_000);
    const n2 = await note();
    check('CMT-24', n2 === n1 - 1, `after 65 s without reload: ${n1} → ${n2}`);
    const id = Math.max(0, ...(((await detail(sa, main)).body?.comments ?? []) as any[]).filter(x => String(x.body ?? '').includes('0.62 bar')).map(x => Number(x.id)));
    if (id) await sa.api.write('PUT', `/api/tickets/${main}/comments/${id}`, { bodyHtml: `<p>${text.replace('0.62', '0.64')}</p>` }, 'QA TKT edit own comment');
    await open(cui.page, clRole, main);
    const around = await bubble(cui.page, '0.64 bar').locator('xpath=ancestor::div[3]').innerText().catch(() => '');
    check('CMT-25', /edited/i.test(around), `client view of the edited message: ${around.replace(/\s+/g, ' ').slice(0, 160)}`);
    const ts = cui.page.locator('main').getByText(/^(\d+[mhd] ago|just now|\d{1,2}:\d{2})$/).last();
    await ts.hover().catch(() => {}); await cui.page.waitForTimeout(800);
    const tip = (await ts.getAttribute('title').catch(() => '')) || (await ts.evaluate(e => e.closest('[title]')?.getAttribute('title') ?? '').catch(() => '')) || (await cui.page.locator('[role=tooltip]').innerText().catch(() => ''));
    const shown = await ts.innerText().catch(() => '');
    check('CMT-27', /\d{4}|\d{1,2} \w{3}/.test(tip + ' ' + shown) && /GMT|UTC|[+-]\d{1,2}(:\d\d)?\b/.test(tip + ' ' + shown), `message time "${shown}", tooltip "${tip}"`);
    if (process.env.TKT_WAIT_EDIT === '1') {
      test.setTimeout(1_500_000);
      await p.waitForTimeout(15 * 60_000);
      const still = await p.locator('main').getByText(/for \d+ more min/).count();
      await bubble(p, '0.64 bar').hover();
      const icons = await p.locator('button[aria-label*="edit" i]:visible, button[title*="edit" i]:visible').count();
      check('CMT-24', still === 0 && icons === 0, `16 min later without reload: countdown notes ${still}, edit icons on hover ${icons}`);
    } else observe('CMT-24', 'live expiry not run (TKT_WAIT_EDIT=1)');
  });

  test('TKT-CMT-26/29/30 delete uses the app modal; reaction latency own + other party; reaction bar overlap', async () => {
    const text = 'Vendor confirmed: element part number will follow by Wednesday.';
    await comment(sa, main, `<p>${text}</p>`);
    const p = ui.page; const q = cui.page;
    await open(p, 'superAdmin', main); await open(q, clRole, main);
    const b = bubble(p, text); await b.scrollIntoViewIfNeeded(); await b.hover(); await p.waitForTimeout(500);
    const n = native(p);
    await p.locator('button[aria-label*="delete" i]:visible, button[title*="delete" i]:visible').first().click().catch(() => {});
    await p.waitForTimeout(800); n.off();
    check('CMT-26', n.got.length === 0, `browser dialog used for Delete: ${n.got.join(' | ')}`);
    if (!n.got.length) await p.locator('div.fixed').last().getByRole('button', { name: /cancel/i }).click().catch(() => {});
    await b.hover(); await p.waitForTimeout(400);
    const bar = p.locator('[aria-label="React with 👍"]:visible').first();
    const barBox = await bar.locator('xpath=..').boundingBox().catch(() => null);
    const t0 = Date.now(); await bar.click().catch(() => {});
    let own = NaN; for (let i = 0; i < 60; i++) { if (await p.locator('main button', { hasText: /👍\s*\d/ }).count()) { own = Date.now() - t0; break; } await p.waitForTimeout(50); }
    let other = NaN; for (let i = 0; i < 60; i++) { if (await q.locator('main button', { hasText: /👍\s*\d/ }).count()) { other = Date.now() - t0; break; } await q.waitForTimeout(100); }
    check('CMT-29', own < 1000 && other < 3000, `reaction shown to reactor after ${own} ms, to the other party after ${other} ms (no reload)`);
    const overlap = barBox ? await p.evaluate(bb => [...document.querySelectorAll('main *')].filter(e => e.children.length === 0 && /^[A-Z][A-Z ]{3,}$/.test(e.textContent?.trim() ?? '')).some(e => { const r = e.getBoundingClientRect(); return r.width && !(r.right < bb.x || r.left > bb.x + bb.width || r.bottom < bb.y || r.top > bb.y + bb.height); }), barBox) : false;
    check('CMT-30', !overlap, `hover reaction bar overlaps a sender name: ${overlap}`);
    await shot(p, 'tkt-gaps2-reaction');
    await p.locator('main button', { hasText: /👍\s*\d/ }).last().click().catch(() => {});
  });

  test('TKT-CMT-28 in-ticket search: one character / digit, hint wording, clear', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    await p.locator('button[aria-label="Search in this chat"]').first().click();
    await p.waitForTimeout(600);
    const box = p.locator('input:focus');
    await box.fill('8').catch(() => {}); await p.waitForTimeout(1200);
    const near = ((await p.locator('main').innerText()).match(/type at least[^\n]*/i) ?? [''])[0];
    check('CMT-28', !near, `one-character search "8": hint "${near}"`);
    await p.keyboard.press('Escape');
  });

  test('TKT-CMT-31/32/33/34/35 blank lines, Image button, send with attachment x3, avatar clipping, activity case', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const n = native(p);
    await p.locator('button[title*="image" i], button[aria-label*="image" i]').first().click().catch(() => {});
    await p.waitForTimeout(800); n.off();
    check('CMT-32', !n.got.some(g => /prompt/i.test(g)), `Image button: ${n.got.join(' | ') || 'no browser prompt'}`);
    await composer(p).click();
    await p.keyboard.type('Please call me once the vendor answers.');
    for (let i = 0; i < 4; i++) await p.keyboard.press('Shift+Enter'); // Enter alone sends
    await p.getByRole('button', { name: 'Send', exact: true }).last().click(); await p.waitForTimeout(3000);
    const h = await bubble(p, 'Please call me once the vendor answers.').locator('xpath=ancestor::div[2]').boundingBox();
    const ref = await bubble(p, 'Vendor confirmed').locator('xpath=ancestor::div[2]').boundingBox();
    check('CMT-31', !!h && !!ref && h.height <= ref.height * 1.4, `bubble with trailing blank lines ${h?.height} px vs one-line bubble ${ref?.height} px`);
    let stuck = 0;
    for (let i = 1; i <= 3; i++) {
      const msg = `Site photo ${i} of the dryer outlet attached.`;
      await composer(p).click(); await p.keyboard.type(msg);
      await p.locator('input[type=file]').last().setInputFiles({ name: `AD-01_Outlet_${i}.png`, mimeType: 'image/png', buffer: PNG });
      await p.waitForTimeout(800);
      await p.getByRole('button', { name: 'Send', exact: true }).last().click({ timeout: 30000 });
      let ok = false; for (let k = 0; k < 30; k++) { if (await bubble(p, msg).count()) { ok = true; break; } await p.waitForTimeout(500); }
      if (!ok || await p.getByText(/uploading…|uploading\.\.\./i).count()) stuck++;
    }
    check('CMT-33', stuck === 0, `${stuck} of 3 sends with attachment did not show within 15 s or stayed "Uploading…"`);
    const clipped = await covered(p, 'main [class*="rounded-full"]');
    check('CMT-34', clipped === 0, `${clipped} avatars covered / clipped`);
    const lines = (await p.locator('main').innerText()).split('\n').filter(l => / (assigned|removed|updated|changed) /.test(l));
    const mixed = lines.filter(l => /[A-Z]{3,} (assigned|removed) [A-Z]{2,}/.test(l));
    check('CMT-35', mixed.length === 0, `activity lines mixing ALL CAPS names with lowercase verbs: ${mixed.length}`);
  });

  test('TKT-ATT-16/21/22 11 files at once, composer with 9 files, duplicate file warning', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    const files = Array.from({ length: 11 }, (_, i) => ({ name: `AD-01_Inspection_${String(i + 1).padStart(2, '0')}.png`, mimeType: 'image/png', buffer: PNG }));
    const imgs0 = await p.locator('main img').count();
    await p.locator('input[type=file]').last().setInputFiles(files); await p.waitForTimeout(1500);
    const named = new Set(((await p.locator('main').innerText()).match(/AD-01_INSPECTION_\d\d\.PNG/gi) ?? []).map(x => x.toUpperCase())).size;
    const listed = Math.max(named, (await p.locator('main img').count()) - imgs0); // images show as thumbnails without names
    const limitMsg = ((await p.locator('main').innerText()).match(/up to \d+ files[^\n]*/i) ?? [''])[0];
    check('ATT-16', listed <= 10, `${listed} of 11 files kept in the composer; message "${limitMsg}"`);
    const conv = await p.evaluate(() => {
      // height of the scrolling conversation: the nearest scrollable ancestor of the last message
      let e = [...document.querySelectorAll('main *')].filter(x => x.children.length === 0 && /dryer outlet attached|Vendor confirmed|dryer uses a 1 micron/i.test(x.textContent ?? '')).pop() as HTMLElement | undefined;
      while (e && !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e = e.parentElement as HTMLElement;
      return e ? e.getBoundingClientRect().height : -1;
    });
    if (conv < 0) observe('ATT-21', 'conversation scroll area not found');
    if (conv >= 0) check('ATT-21', conv >= 200, `conversation area ${Math.round(conv)} px high with ${listed} files waiting`);
    await shot(p, 'tkt-gaps2-eleven-files');
    for (let i = 0; i < 12; i++) await p.locator('main button[aria-label*="remove" i]:visible, main button[title*="remove" i]:visible').first().click({ timeout: 1000 }).catch(() => {});
    await p.locator('input[type=file]').last().setInputFiles({ name: 'AD-01_Nameplate.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(1200);
    check('ATT-22', /already|duplicate|exists/i.test(await p.locator('body').innerText()), 'no warning when re-attaching AD-01_Nameplate.png already on the ticket');
    for (let i = 0; i < 3; i++) await p.locator('main button[aria-label*="remove" i]:visible, main button[title*="remove" i]:visible').first().click({ timeout: 1000 }).catch(() => {});
  });

  test('TKT-ATT-18/19/20 DXF name click, PDF preview zoom, Files tab names and tooltips', async () => {
    const p = ui.page;
    await open(p, 'superAdmin', main);
    await p.getByRole('button', { name: 'Details', exact: true }).click().catch(() => {});
    await p.getByText(/^files/i).first().click().catch(() => {}); await p.waitForTimeout(1500);
    const tab = p.locator('aside, div').filter({ hasText: /^DETAILS/ }).last();
    const pop = p.context().waitForEvent('page', { timeout: 8000 }).catch(() => null);
    await p.getByText('AD-01_GA_RevA.dxf').first().click().catch(() => {});
    const np = await pop;
    if (np) { await np.waitForLoadState().catch(() => {}); const t = (await np.locator('body').innerText().catch(() => '')).trim(); check('ATT-18', t.length > 0 || !/^about:blank/.test(np.url()), `DXF name opens ${np.url().slice(0, 80)} with ${t.length} chars`); await np.close(); }
    else observe('ATT-18', 'no new tab on DXF name click');
    const files = await p.evaluate(() => {
      const tabEl = [...document.querySelectorAll('button, a, div, span')].find(e => /^files\s*·\s*\d+$/i.test((e as HTMLElement).innerText?.trim() ?? ''));
      let box: HTMLElement | null = tabEl as HTMLElement; while (box && !/^DETAILS/.test(box.innerText.trim())) box = box.parentElement; // panel heading is CSS-uppercased
      if (!box) return null;
      const icons = [...box.querySelectorAll('button')].filter(b => !b.innerText.trim() && b.querySelector('svg') && !b.getAttribute('title') && !b.getAttribute('aria-label') && b.getBoundingClientRect().width).length;
      return { icons, imgs: box.querySelectorAll('img').length, named: /AD-01_Nameplate/i.test(box.innerText) };
    });
    observe('ATT-20', `Files tab: ${JSON.stringify(files)}`);
    check('ATT-20', !!files && files.icons === 0, `${files?.icons} icon-only buttons in the Files tab without a tooltip / label`);
    check('ATT-20', !!files && (files.imgs === 0 || files.named), 'image tile in the Files tab shows no file name');
    await p.getByText('2612-01-PID-001_RevC.pdf').first().click().catch(() => {}); await p.waitForTimeout(3000);
    const zoom = await p.locator('button[aria-label*="zoom" i], button[title*="zoom" i], button:has-text("%"), button[aria-label*="fit" i]').count();
    check('ATT-19', zoom > 0, 'PDF preview has no zoom / fit-width control');
    await shot(p, 'tkt-gaps2-pdf-preview');
    await p.keyboard.press('Escape');
    void tab;
  });

  test('TKT-NOT-13/15/16 opening a ticket marks its notifications read; clicked entry stays read; entries carry a date', async () => {
    const bellApi = async () => { for (const l of ['/api/notifications', '/api/tickets/my/updates']) { const r = await cl.api.get(l, { pageSize: 100 }); if (r.ok) return (r.body?.items ?? []) as any[]; } return [] as any[]; };
    await comment(sa, oq, '<p>Reminder: we need the cooling water flow to size the new sample cooler.</p>');
    await new Promise(r => setTimeout(r, 3000));
    const before = (await bellApi()).filter(i => JSON.stringify(i).includes(oq) && !i.isRead).length;
    await open(cui.page, clRole, oq); await cui.page.waitForTimeout(3000);
    const after = (await bellApi()).filter(i => JSON.stringify(i).includes(oq) && !i.isRead).length;
    check('NOT-13', before === 0 || after === 0, `unread notifications for ${oq}: ${before} before opening, ${after} after`);
    await comment(sa, main, '<p>Part number received: see the quotation attached later today.</p>');
    await new Promise(r => setTimeout(r, 3000));
    const q = cui.page;
    await q.locator('button[title=Notifications]').click(); await q.waitForTimeout(1500);
    const entry = q.getByText(/part number received|replied|new message/i).first();
    const id = (await bellApi()).find(i => JSON.stringify(i).includes(main) && !i.isRead)?.notificationId;
    const panelText = await q.locator('body').innerText();
    check('NOT-16', /\d{1,2}[ /.-](\w{3}|\d{1,2})[ /.-]\d{2,4}|yesterday|\d+ ?d ago/i.test(panelText.slice(0, 4000)), 'bell entries show time only, no date');
    check('NOT-16', /view all/i.test(panelText), 'no "View all" link in the bell panel');
    await entry.click().catch(() => {}); await q.waitForTimeout(2500);
    if (id) { const it = (await bellApi()).find(i => i.notificationId === id); check('NOT-15', it?.isRead === true, `clicked notification ${id} isRead=${it?.isRead} after refetch`); }
    else observe('NOT-15', 'no unread entry for the reply found');
  });

  test('TKT-LAY-09 ticket page at 1280 / 1024 / 768 / 390: no horizontal scroll, header text not cut', async () => {
    const p = ui.page;
    for (const w of [1280, 1024, 768, 390]) {
      await p.setViewportSize({ width: w, height: 860 });
      await open(p, 'superAdmin', main);
      const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
      check('LAY-09', m.sw <= m.iw + 1, `${w}px: page ${m.sw}px wide`);
      await shot(p, `tkt-gaps2-width-${w}`);
    }
    await p.setViewportSize({ width: 1600, height: 900 });
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
