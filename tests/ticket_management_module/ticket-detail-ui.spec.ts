// UI: ticket detail (header, status/assignee edits, activity log, Reactivate) and the discussion (comment, mention, quote reply,
// reaction, edit, delete, 15-minute note, rendering of hostile HTML, internal notes).
// Cases: TKT-DET-*, TKT-STA-*, TKT-CMT-*, TKT-INT-13, TKT-AUD-02/03 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-detail-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { shot } from '../support/scratch';
import { LONG_REASON, T, TICKET_URL, base, comment, create, detail, apiSessions, closeMine, go, uiSession, userId, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: UiSess; let api: Sess, engApi: Sess;
let code = '', extCode = '', engId = 0;
const open = async (c: string) => { await go(sa.page, 'superAdmin', TICKET_URL(c)); await sa.page.getByText(/discussion/i).first().waitFor({ timeout: 30000 }); await sa.page.waitForTimeout(1500); };
const composer = (p: Page) => p.locator('.ProseMirror').last();
const post = async (text: string) => { await composer(sa.page).click(); await sa.page.keyboard.type(text); await sa.page.getByRole('button', { name: /^(Comment|Reply)$/ }).click(); await sa.page.waitForTimeout(2000); };

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer']); api = s.superAdmin!; engApi = s.engineer!;
  engId = await userId(engApi);
  sa = await uiSession(browser, 'superAdmin');
  code = (await create(api, base('detail ui', { descriptionHtml: '<p>Detail <b>bold</b> text</p>' }))).body.ticketCode;
  extCode = (await create(api, base('detail external', { isInternal: false }))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(api); await sa?.close(); await api?.close(); await engApi?.close(); });

test.describe('Ticket detail and discussion (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-DET-01 detail shows ID, visibility label, category, title, status/category/priority, assignee, reporter, created, due date, description, activity log, linked tickets, discussion', { tag: '@smoke' }, async () => {
    await open(code);
    const txt = (await sa.page.locator('main').innerText()).replace(/\s+/g, ' ');
    for (const k of [code, 'INTERNAL', 'STATUS', 'CATEGORY', 'PRIORITY', 'ASSIGNEE', 'REPORTER', 'CREATED', 'DUE DATE', 'DESCRIPTION', 'ACTIVITY LOG', 'LINKED TICKETS', 'DISCUSSION', 'created this ticket']) expect(txt.toUpperCase(), k).toContain(k.toUpperCase());
    expect(txt).toContain('QA TKT');
    expect(await sa.page.locator('main b, main strong').filter({ hasText: 'bold' }).count(), 'description formatting lost').toBeGreaterThan(0);
    await shot(sa.page, 'tkt-detail');
  });

  test('TKT-STA-02/AUD-02 change status to Closed in the UI: saved, Reactivate appears, activity log row with actor', { tag: '@smoke' }, async () => {
    await open(code);
    await sa.page.locator('input[placeholder="Select"]').first().click(); await sa.page.waitForTimeout(400);
    await sa.page.locator('li', { hasText: /^closed$/i }).first().click(); await sa.page.waitForTimeout(2500);
    expect((await detail(api, code)).body.statusIsClosed, 'status not saved').toBe(true);
    await sa.page.reload(); await sa.page.waitForTimeout(3000);
    expect(await sa.page.getByRole('button', { name: /Reactivate/i }).isVisible().catch(() => false), 'no Reactivate button on a closed ticket').toBe(true);
    expect((await sa.page.locator('main').innerText()).toLowerCase()).toContain('changed status to closed');
  });

  test('TKT-STA-03/05 Reactivate asks for a reason: empty is blocked, with a reason the ticket is In Progress and the reason is in the discussion', { tag: '@smoke' }, async () => {
    await sa.page.getByRole('button', { name: /Reactivate/i }).click(); await sa.page.waitForTimeout(1000);
    const confirm = sa.page.getByRole('button', { name: /Reactivate ticket/i });
    expect(await confirm.isEnabled(), 'confirm enabled with no reason').toBe(false);
    await sa.page.locator('.fixed .ProseMirror').click(); await sa.page.keyboard.type(LONG_REASON);
    const req = sa.page.waitForRequest(r => r.url().includes('/reopen'));
    await confirm.click(); const r = await req;
    observe('STA-03', `reopen request body ${r.postData()}`);
    await sa.page.waitForTimeout(3000);
    const d = (await detail(api, code)).body;
    expect(d.statusIsClosed, 'still closed').toBe(false);
    expect(JSON.stringify(d.comments)).toContain('answer was incomplete');
    expect(d.activity.map((a: any) => a.action).join(' ').toLowerCase()).toMatch(/reopen|reactivat|in progress/);
  });

  test('TKT-CMT-01/20 post a comment; the hover bar offers React / Reply / Edit / Delete on own comment; "editable for N more min" note', { tag: '@smoke' }, async () => {
    await post('first ui comment');
    const c = sa.page.getByText('first ui comment').first(); await c.hover(); await sa.page.waitForTimeout(500);
    for (const t of ['React', 'Reply', 'Edit', 'Delete']) expect(await sa.page.locator(`button[title="${t}"]`).last().isVisible(), `hover action ${t}`).toBe(true);
    expect((await sa.page.locator('main').innerText()), 'no edit-window note').toMatch(/editable for \d+ more min/i);
    await shot(sa.page, 'tkt-comment-hover');
  });

  test('TKT-CMT-13 edit own comment shows "(edited)"', async () => {
    await sa.page.getByText('first ui comment').first().hover(); await sa.page.locator('button[title="Edit"]').last().click(); await sa.page.waitForTimeout(800);
    await sa.page.locator('.ProseMirror', { hasText: 'first ui comment' }).first().click(); await sa.page.keyboard.press('End'); await sa.page.keyboard.type(' EDITED');
    await sa.page.getByRole('button', { name: /^Save$/ }).last().click(); await sa.page.waitForTimeout(2000);
    const txt = (await sa.page.locator('main').innerText());
    expect(txt).toContain('EDITED'); expect(txt, 'no (edited) marker').toMatch(/\(edited\)/i);
  });

  test('TKT-CMT-08 reply with quote shows the original above the answer', async () => {
    await sa.page.getByText('first ui comment').first().hover(); await sa.page.locator('button[title="Reply"]').last().click(); await sa.page.waitForTimeout(800);
    await post('quoted answer');
    const d = (await detail(api, code)).body.comments.find((c: any) => c.body.includes('quoted answer'));
    expect(d?.quotedCommentId, 'quotedCommentId missing').toBeTruthy();
    expect((await sa.page.locator('main').innerText()), 'quote not rendered above the answer').toMatch(/first ui comment[\s\S]*quoted answer/i);
  });

  test('TKT-CMT-11 reaction: click React, pick thumbs-up, count 1; click again removes it', async () => {
    await sa.page.getByText('quoted answer').first().hover(); await sa.page.locator('button[title="React"]').last().click(); await sa.page.waitForTimeout(600);
    await sa.page.getByText('👍').first().click(); await sa.page.waitForTimeout(1800);
    expect(JSON.stringify((await detail(api, code)).body.comments), 'reaction not saved').toContain('👍');
    await sa.page.locator('button', { hasText: '👍' }).first().click(); await sa.page.waitForTimeout(1800);
    expect(JSON.stringify((await detail(api, code)).body.comments.map((c: any) => c.reactions)), 'reaction not removed on second click').not.toContain('👍');
  });

  test('TKT-CMT-05 @mention: typing @ lists project members, choosing one inserts a highlighted mention that is saved as a mention', async () => {
    await composer(sa.page).click(); await sa.page.keyboard.type('hello @'); await sa.page.waitForTimeout(1500);
    const options = await sa.page.locator('[role=listbox] *, [class*="mention"] *, ul li').allInnerTexts();
    observe('CMT-05', `picker entries: ${options.slice(0, 6).join(' | ')}`);
    expect(options.length, 'mention picker did not open').toBeGreaterThan(0);
    await sa.page.keyboard.press('Enter'); await sa.page.keyboard.type(' please check');
    const req = sa.page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/comments'));
    await sa.page.getByRole('button', { name: /^(Comment|Reply)$/ }).click(); const r = await req;
    observe('CMT-05', `comment body ${r.postData()?.slice(0, 200)}`);
    expect(r.postData() ?? '', 'no mention id sent').toMatch(/mentionUserIds":\[\d+/);
  });

  test('TKT-CMT-16/10 delete own comment: tombstone "This message was deleted"', async () => {
    await sa.page.getByText('quoted answer').first().hover(); await sa.page.locator('button[title="Delete"]').last().click(); await sa.page.waitForTimeout(800);
    const ok = sa.page.getByRole('button', { name: /^(Delete|Yes|Confirm)/ }).last();
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await sa.page.waitForTimeout(2000);
    expect((await sa.page.locator('main').innerText()), 'no deleted tombstone').toMatch(/this message was deleted/i);
  });

  test('TKT-SEC-05 hostile HTML stored through the API is rendered inert in the discussion and description', async () => {
    const c = (await create(api, base('render xss', { descriptionHtml: '<p>d</p><img src=x onerror="window.__xss=1"><script>window.__xss=2</script>' }))).body.ticketCode;
    await comment(api, c, '<p>c</p><img src=x onerror="window.__xss=3"><a href="javascript:window.__xss=4">link</a><script>window.__xss=5</script>');
    await sa.page.evaluate(() => { (window as any).__xss = 0; });
    await open(c); await sa.page.waitForTimeout(2500);
    const link = sa.page.locator('main a', { hasText: 'link' }).first();
    if (await link.count()) await link.click().catch(() => {});
    await sa.page.waitForTimeout(800);
    expect(await sa.page.evaluate(() => (window as any).__xss ?? 0), 'stored script ran in the browser').toBe(0);
    expect(await sa.page.locator('main img[src="x"]').count(), 'raw <img src=x> rendered').toBe(0);
    expect(await sa.page.locator('main a[href^="javascript"]').count(), 'javascript: link rendered').toBe(0);
  });

  test('TKT-INT-13 External ticket: the composer lets TPS staff post an internal note (hidden from the client)', async () => {
    await open(extCode);
    const txt = (await sa.page.locator('main').innerText()).replace(/\s+/g, ' ');
    const has = /internal note|internal only|visible to tps only|not visible to client/i.test(txt) || await sa.page.getByRole('checkbox', { name: /internal/i }).count() > 0;
    check('INT-13', has, has ? 'internal-note control found' : 'no way in the UI to write an internal note on an External ticket (client asked for it 27 Nov)');
    expect(txt).toMatch(/EXTERNAL/i);
    await shot(sa.page, 'tkt-external-detail');
  });

  test('TKT-DET-06 title is editable in the header (client expects to correct a typo)', async () => {
    await open(code);
    const editable = await sa.page.locator('main h1, main h2, main input').filter({ hasText: /QA TKT/ }).count() + await sa.page.locator('main input[value*="QA TKT"]').count();
    await sa.page.locator('main').getByText(/QA TKT/).first().dblclick().catch(() => {});
    const inputs = await sa.page.locator('main input[value*="QA TKT"], main textarea').count();
    check('DET-06', inputs > 0, `title edit control found: ${inputs > 0} (${editable})`);
    void T;
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
