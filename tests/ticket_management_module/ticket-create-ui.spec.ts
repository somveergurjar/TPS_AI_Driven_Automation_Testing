// UI: Create Ticket pop-up (fields, required validation, Internal only, create another, cancel, double click, XSS title, attachment).
// Cases: TKT-CRE-*, TKT-INT-01/02/03, TKT-ID-08 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-create-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { shot } from '../support/scratch';
import { waitLoaded, PNUM, T, apiSessions, closeMine, createViaUi, dialog, detail, listPage, openCreate, pick, uiSession, expect, check, observe, finish, go, TICKET_URL, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let sa: UiSess; let api: Sess;
const search = async (u: UiSess, text: string) => { await u.page.locator('input[placeholder="Search tickets..."]').fill(text); await u.page.waitForTimeout(1200); };

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  sa = await uiSession(browser, 'superAdmin');
  api = (await apiSessions(browser, ['superAdmin'])).superAdmin!;
});
test.afterAll(async () => { await closeMine(api); await sa?.close(); await api?.close(); });

test.describe('Create ticket pop-up (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-CRE-17/ID-08/INT-01 pop-up: read-only ID, required markers, status In Progress, Medium, assignee = me, Internal only ticked', { tag: '@smoke' }, async () => {
    await listPage(sa.page, 'superAdmin'); await openCreate(sa.page);
    const d = dialog(sa.page); await waitLoaded(sa.page); const vals = await d.locator("input").evaluateAll(els => els.map(e => e.value).join("|"));
    const txt = (await d.innerText()).replace(/\s+/g, ' ');
    expect(txt).toMatch(new RegExp(`${PNUM}-T\\d{3,}`));
    expect(await d.locator(`input[value*="${PNUM}-T"]`).count(), 'ticket ID shown in an editable input').toBe(0);
    expect(txt).toMatch(/TITLE\s*\*/i); expect(txt).toMatch(/CATEGORY\s*\*/i);
    expect(vals, "status default").toMatch(/In Progress/i); expect(vals, "priority default").toMatch(/Medium/i); expect(txt).toMatch(/ME/);
    expect(await d.locator('input[type=checkbox]').first().isChecked(), 'Internal only must be ticked by default').toBe(true);
    expect(txt).toMatch(/Only TPS users can see this ticket/i);
    expect(txt).toMatch(/can.t be changed after the ticket is created/i);
    expect(txt, 'create-another option').toMatch(/CREATE ANOTHER TICKET/i);
    expect(txt, 'cancel / create buttons').toMatch(/Cancel[\s\S]*Create Ticket/);
    await shot(sa.page, 'tkt-create-dialog');
  });

  test('TKT-CRE-17 empty form: nothing is sent and the missing fields are named', { tag: '@smoke' }, async () => {
    let posted = false;
    sa.page.on('request', r => { if (r.method() === 'POST' && /\/api\/tickets\/projects\/\d+$/.test(r.url())) posted = true; });
    await dialog(sa.page).getByRole('button', { name: /^Create Ticket$/i }).click();
    await sa.page.waitForTimeout(1500);
    const txt = (await dialog(sa.page).innerText()).replace(/\s+/g, ' ');
    observe('CRE-17', txt.slice(0, 300));
    expect(posted, 'empty form was posted').toBe(false);
    expect(txt, 'no validation message for the empty form').toMatch(/required|enter a title|select a category|cannot be empty|please/i);
    await shot(sa.page, 'tkt-create-empty');
  });

  test('TKT-CRE-19 Cancel with typed data closes the pop-up and creates nothing', async () => {
    await dialog(sa.page).locator('input[placeholder^="e.g."]').fill(T('should not exist'));
    await dialog(sa.page).getByRole('button', { name: 'Cancel' }).click(); await sa.page.waitForTimeout(800);
    expect(await sa.page.getByText(/CREATE NEW TICKET/i).isVisible().catch(() => false), 'pop-up still open').toBe(false);
    await search(sa, T('should not exist'));
    expect(await sa.page.locator('tbody tr').count(), 'cancelled ticket exists').toBe(0);
  });

  test('TKT-CRE-01/INT-02 create with title + category: ticket appears in the list as INTERNAL, In Progress, assigned to me', { tag: '@smoke' }, async () => {
    const title = T('ui internal');
    const r = await createViaUi(sa.page, title, { category: 'Technical Query', description: 'Typed in the editor' });
    expect(r.status).toBe(200); expect(r.code, 'no ticket code returned').toBeTruthy();
    await sa.page.waitForTimeout(1500);
    await search(sa, title);
    const row = sa.page.locator('tbody tr', { hasText: title }).first();
    expect(await row.isVisible({ timeout: 15000 }).catch(() => false), 'new ticket not in the list').toBe(true);
    const t = (await row.innerText()).replace(/\s+/g, ' ');
    expect(t).toMatch(/INTERNAL/i); expect(t).toContain(r.code);
    const d = (await detail(api, r.code!)).body;
    expect(d.isInternal).toBe(true); expect(d.description).toContain('Typed in the editor'); expect(d.priority).toBe('Medium');
  });

  test('TKT-INT-03 untick Internal only: ticket is EXTERNAL in the list', async () => {
    await listPage(sa.page, 'superAdmin');
    const title = T('ui external');
    const r = await createViaUi(sa.page, title, { internal: false });
    expect(r.status).toBe(200);
    await sa.page.waitForTimeout(1500); await search(sa, title);
    const t = (await sa.page.locator('tbody tr', { hasText: title }).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    expect(t, 'external label').toMatch(/EXTERNAL/i);
    expect((await detail(api, r.code!)).body.isInternal).toBe(false);
  });

  test('TKT-CRE-18 "Create another ticket" keeps the pop-up open and clears the title', async () => {
    await listPage(sa.page, 'superAdmin');
    await openCreate(sa.page); const d = dialog(sa.page);
    await d.locator('input[placeholder^="e.g."]').fill(T('another 1'));
    await pick(sa.page, d, 'Select category', 'Bug');
    await d.locator('input[type=checkbox]').nth(1).check();
    const resp = sa.page.waitForResponse(r => r.request().method() === 'POST' && /\/api\/tickets\/projects\/\d+$/.test(r.url()));
    await d.getByRole('button', { name: /^Create Ticket$/i }).click(); await resp; await sa.page.waitForTimeout(1500);
    expect(await sa.page.getByText(/CREATE NEW TICKET/i).isVisible().catch(() => false), 'pop-up closed although "create another" was ticked').toBe(true);
    expect(await d.locator('input[placeholder^="e.g."]').inputValue(), 'title not cleared').toBe('');
    const next = (await d.innerText()).match(new RegExp(`${PNUM}-T\\d+`))?.[0];
    observe('CRE-18', `next id shown ${next}`);
    await d.getByRole('button', { name: 'Cancel' }).click();
  });

  test('TKT-CRE-20 double click on Create Ticket creates exactly one ticket', async () => {
    await listPage(sa.page, 'superAdmin');
    await openCreate(sa.page); const d = dialog(sa.page); const title = T('double click');
    await d.locator('input[placeholder^="e.g."]').fill(title); await pick(sa.page, d, 'Select category', 'Bug');
    let posts = 0; sa.page.on('request', r => { if (r.method() === 'POST' && /\/api\/tickets\/projects\/\d+$/.test(r.url())) posts++; });
    await d.getByRole('button', { name: /^Create Ticket$/i }).dblclick(); await sa.page.waitForTimeout(3500);
    const n = ((await api.api.get(`/api/tickets/projects/43`, { pageSize: 500 })).body.items as any[]).filter(t => t.title === title).length;
    expect(posts, 'requests sent').toBe(1); expect(n, 'tickets created').toBe(1);
  });

  test('TKT-CRE-07/SEC-05 title with markup is shown as text in the list (no script runs)', async () => {
    await listPage(sa.page, 'superAdmin');
    const title = T('xss ') + '<img src=x onerror="window.__xss=1">';
    await sa.page.evaluate(() => { (window as any).__xss = 0; });
    const r = await createViaUi(sa.page, title); expect(r.status).toBe(200);
    await sa.page.waitForTimeout(2000); await search(sa, 'xss');
    expect(await sa.page.evaluate(() => (window as any).__xss), 'script from the title ran').toBe(0);
    expect(await sa.page.locator('tbody img[src="x"]').count(), 'title rendered as an HTML image').toBe(0);
    await go(sa.page, 'superAdmin', TICKET_URL(r.code)); await sa.page.waitForTimeout(3000);
    expect(await sa.page.evaluate(() => (window as any).__xss ?? 0), 'script ran on the detail page').toBe(0);
    expect(await sa.page.locator('main img[src="x"]').count(), 'title rendered as HTML on the detail page').toBe(0);
  });

  test('TKT-CRE-22 attach a file in the pop-up: ticket is created and the file is listed on the ticket', async () => {
    await listPage(sa.page, 'superAdmin'); await openCreate(sa.page); const d = dialog(sa.page); const title = T('with file');
    await d.locator('input[placeholder^="e.g."]').fill(title); await pick(sa.page, d, 'Select category', 'Bug');
    await d.locator('input[type=file]').setInputFiles({ name: 'qa-tkt-note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello attachment') });
    await sa.page.waitForTimeout(800);
    expect(await d.innerText(), 'file name not shown before create').toContain('qa-tkt-note.txt');
    const resp = sa.page.waitForResponse(r => r.request().method() === 'POST' && /\/api\/tickets\/projects\/\d+$/.test(r.url()));
    await d.getByRole('button', { name: /^Create Ticket$/i }).click(); const code = (await (await resp).json()).ticketCode;
    await sa.page.waitForTimeout(3000);
    const att = ((await detail(api, code)).body.attachments as any[]).map(a => a.fileName);
    check('CRE-22', att.includes('qa-tkt-note.txt'), `attachments on ${code}: ${att.join(',') || 'none'}`);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
