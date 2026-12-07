// Gap-closing UI cases: rich description and comment rendering (list, table, link, bold, code), mention picker filter + Esc,
// assignee dropdown, attachment remove-before-create, date format, and timings (Tickets page first row, bell open, bell polling).
// Cases: TKT-CRE-16, CMT-07/19/23, ASG-08, ATT-14, LST-16, AUD-09, NOT-12, PERF-05/06 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Nothing is created through the pop-up (it is cancelled); tickets come from the API and are closed again in afterAll.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-gaps-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { shot } from '../support/scratch';
import { PID, TICKET_URL, base, comment, create, detail, apiSessions, closeMine, dialog, go, listPage, openCreate, uiSession, waitLoaded, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: UiSess; let api: Sess;
let code = '';
const open = async (c: string) => { await go(sa.page, 'superAdmin', TICKET_URL(c)); await sa.page.getByText(/discussion/i).first().waitFor({ timeout: 30000 }); await sa.page.waitForTimeout(1800); };
const composer = (p: Page) => p.locator('.ProseMirror').last();

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  api = (await apiSessions(browser, ['superAdmin'])).superAdmin!;
  sa = await uiSession(browser, 'superAdmin');
  code = (await create(api, base('gaps ui', {
    dueDate: '2027-02-03',
    descriptionHtml: '<p>Intro <a href="https://example.com/qa">a link</a></p><ul><li>first item</li><li>second item</li></ul><table><tr><th>H1</th><th>H2</th></tr><tr><td>c1</td><td>c2</td></tr></table>',
  }))).body.ticketCode;
  await comment(api, code, '<p><strong>bold text</strong> and <em>italic</em></p><ul><li>list one</li><li>list two</li></ul><p><code>inline_code()</code></p><p><span style="color:#d00000">red words</span></p>');
  await comment(api, code, '<table><tr><th>Tag</th><th>Qty</th></tr><tr><td>P-101</td><td>4</td></tr></table>');
});
test.afterAll(async () => { await closeMine(api); await sa?.close(); await api?.close(); });

test.describe('Gap-closing cases (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-CRE-16 description with list, table and link is stored and rendered as a list, a table and a clickable link', { tag: '@smoke' }, async () => {
    await open(code);
    const main = sa.page.locator('main');
    expect(await main.locator('li', { hasText: 'first item' }).count(), 'bullet list not rendered').toBeGreaterThan(0);
    expect(await main.locator('table td', { hasText: 'c2' }).count(), 'table in the description not rendered').toBeGreaterThan(0);
    const a = main.locator('a[href="https://example.com/qa"]');
    expect(await a.count(), 'link not rendered').toBeGreaterThan(0);
    observe('CRE-16', `link target "${await a.first().getAttribute('target').catch(() => '')}" rel "${await a.first().getAttribute('rel').catch(() => '')}"`);
    await shot(sa.page, 'tkt-gap-description');
  });

  test('TKT-CMT-19/23 a table and bold / italic / list / code / colour in a comment survive the round trip and render', async () => {
    await open(code);
    const main = sa.page.locator('main');
    check('CMT-19', await main.locator('table td', { hasText: 'P-101' }).count() > 0, 'pasted-Excel-style table in a comment renders as a table');
    check('CMT-23', await main.locator('strong, b').filter({ hasText: 'bold text' }).count() > 0, 'bold');
    check('CMT-23', await main.locator('em, i').filter({ hasText: 'italic' }).count() > 0, 'italic');
    check('CMT-23', await main.locator('li', { hasText: 'list two' }).count() > 0, 'list');
    check('CMT-23', await main.locator('code', { hasText: 'inline_code' }).count() > 0, 'inline code');
    const red = main.getByText('red words').first();
    const colour = await red.evaluate(e => getComputedStyle(e).color).catch(() => '');
    observe('CMT-23', `colour of "red words": ${colour} (stored comment html: ${JSON.stringify((await detail(api, code)).body.comments[0].body).slice(0, 160)})`);
    check('CMT-23', /rgb\(2\d\d, ?0, ?0\)|rgb\(208, ?0, ?0\)/.test(colour), `text colour kept (computed ${colour})`);
    await shot(sa.page, 'tkt-gap-comment-format');
  });

  test('TKT-CMT-07 mention picker: opens on @, narrows while typing, unmatched text lists nobody, Esc closes it, nothing is posted', async () => {
    await open(code);
    const members = ((await api.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'internal' })).body as any[]) ?? [];
    const names = members.map(m => String(m.name ?? m.fullName ?? m.displayName ?? '')).filter(n => n.length > 3);
    // the picker is a positioned, unclassed block listing member names: read the longest positioned block that mentions a member
    const popup = () => sa.page.evaluate((ns: string[]) => [...document.querySelectorAll('body *')]
      .filter(e => { const st = getComputedStyle(e); return (st.position === 'absolute' || st.position === 'fixed') && ns.some(n => (e as HTMLElement).innerText?.toLowerCase().includes(n.toLowerCase())); })
      .map(e => (e as HTMLElement).innerText).sort((a, b) => b.length - a.length)[0] ?? '', names);
    const listed = (txt: string) => names.filter(n => txt.toLowerCase().includes(n.toLowerCase()));
    let posted = 0; const on = (r: any) => { if (r.method() === 'POST' && r.url().includes('/comments')) posted++; }; sa.page.on('request', on);
    await composer(sa.page).click(); await sa.page.keyboard.type('@'); await sa.page.waitForTimeout(1500);
    const all = listed(await popup());
    observe('CMT-07', `picker on "@" lists ${all.length} of ${names.length} members`);
    expect(all.length, 'picker did not open on @').toBeGreaterThan(0);
    const seed = (all[0] ?? 'zzz').slice(0, 3);
    await sa.page.keyboard.type(seed); await sa.page.waitForTimeout(1200);
    const narrowed = listed(await popup());
    observe('CMT-07', `after "@${seed}": ${narrowed.length} listed`);
    check('CMT-07', narrowed.length > 0 && narrowed.length < all.length && narrowed.every(n => n.toLowerCase().includes(seed.toLowerCase())), `typing narrows the list (${narrowed.length} of ${all.length})`);
    for (let i = 0; i < seed.length; i++) await sa.page.keyboard.press('Backspace');
    await sa.page.keyboard.type('zzqqxx'); await sa.page.waitForTimeout(1200);
    expect(listed(await popup()), 'unmatched text still lists members').toEqual([]);
    for (let i = 0; i < 6; i++) await sa.page.keyboard.press('Backspace');
    await sa.page.waitForTimeout(800);
    await sa.page.keyboard.press('Escape'); await sa.page.waitForTimeout(700);
    check('CMT-07', listed(await popup()).length === 0, 'Esc closes the picker');
    sa.page.off('request', on);
    expect(posted, 'typing in the composer posted a comment').toBe(0);
  });

  test('TKT-ASG-08 assignee dropdown in the Create pop-up lists project members only and tags the current user "Me"', async () => {
    await listPage(sa.page, 'superAdmin'); await openCreate(sa.page); await waitLoaded(sa.page);
    const d = dialog(sa.page);
    const input = d.locator('input[placeholder="Select assignee"]');
    const mine = (await input.inputValue()).trim();
    await input.click(); await sa.page.waitForTimeout(1200);
    const opts = (await d.locator('ul li').allInnerTexts()).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    observe('ASG-08', `${opts.length} options: ${opts.slice(0, 8).join(' | ')}`);
    const members = ((await api.api.get(`/api/tickets/projects/${PID}/members`, { visibility: 'internal' })).body as any[]) ?? [];
    const names = members.map(m => String(m.name ?? m.fullName ?? m.displayName ?? '').toLowerCase()).filter(Boolean);
    expect(opts.length, 'no assignee options').toBeGreaterThan(0);
    const strangers = names.length ? opts.filter(o => !names.some(n => o.toLowerCase().endsWith(n))) : [];
    expect(strangers, 'option that is not a project member').toEqual([]);
    const own = opts.find(o => o.toLowerCase().includes(mine.toLowerCase())) ?? '';
    const extra = own.replace(/^\S+\s/, '').toLowerCase().replace(mine.toLowerCase(), '').trim();   // text beside the name (initials removed)
    check('ASG-08', /\bme\b|\byou\b/.test(extra), `current user "${mine}" carries a "Me" tag in the list (row: "${own || 'not found'}")`);
    await sa.page.keyboard.press('Escape');
    await d.getByRole('button', { name: 'Cancel' }).click().catch(() => {});
  });

  test('TKT-ATT-14 attach two files in the pop-up, remove one before creating; only the other stays; nothing is created', async () => {
    await listPage(sa.page, 'superAdmin'); await openCreate(sa.page); await waitLoaded(sa.page);
    const d = dialog(sa.page);
    expect((await d.innerText()).replace(/\s+/g, ' '), 'drag-and-drop / browse hint').toMatch(/drop files or browse/i);
    await d.locator('input[type=file]').setInputFiles([
      { name: 'qa-tkt-keep.txt', mimeType: 'text/plain', buffer: Buffer.from('keep') },
      { name: 'qa-tkt-drop.txt', mimeType: 'text/plain', buffer: Buffer.from('drop') },
    ]);
    await sa.page.waitForTimeout(800);
    expect(await d.getByText('qa-tkt-keep.txt').count(), 'first file not listed').toBe(1);
    expect(await d.getByText('qa-tkt-drop.txt').count(), 'second file not listed').toBe(1);
    let created = 0; const on = (r: any) => { if (r.method() === 'POST' && /\/api\/tickets\/projects\/\d+$/.test(r.url())) created++; }; sa.page.on('request', on);
    await d.locator('button[aria-label="Remove qa-tkt-drop.txt"]').click(); await sa.page.waitForTimeout(700);
    check('ATT-14', await d.getByText('qa-tkt-drop.txt').count() === 0 && await d.getByText('qa-tkt-keep.txt').count() === 1, 'removed file gone, other kept');
    await d.getByRole('button', { name: 'Cancel' }).click(); await sa.page.waitForTimeout(800);
    sa.page.off('request', on);
    expect(created, 'Cancel created a ticket').toBe(0);
  });

  test('TKT-LST-16/AUD-09 dates: every written-out date is dd/mm/yyyy (no ISO / US / month-name style) and the stored due date is shown', async () => {
    await listPage(sa.page, 'superAdmin');
    const grab = (s: string) => s.match(/\b\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}\b|\b\d{4}-\d{2}-\d{2}T[\d:.]+Z?\b|\b\d{1,2} [A-Z][a-z]{2,8} \d{4}\b|\b[A-Z][a-z]{2} \d{1,2}, \d{4}\b/g) ?? [];
    const listText = await sa.page.locator('tbody').innerText();
    const head = (await sa.page.locator('thead').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await open(code);
    const main = sa.page.locator('main');
    const titles = await main.evaluate(e => [...e.querySelectorAll('[title]')].map(x => x.getAttribute('title') ?? '').join(' | '));
    const detailText = (await main.innerText()) + ' | ' + titles;
    const dates: Record<string, string[]> = { list: grab(listText), 'detail / activity log': grab(detailText) };
    observe('LST-16', `list columns: ${head}; written-out dates: list ${dates.list.length}, detail ${dates['detail / activity log'].length}; relative times: ${(detailText.match(/\b(just now|\d+ ?[mhd] ago)\b/gi) ?? []).slice(0, 3).join(', ') || 'none'}`);
    for (const [where, ds] of Object.entries(dates)) {
      const wrong = ds.filter(x => !/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/.test(x));
      check(where === 'list' ? 'LST-16' : 'AUD-09', wrong.length === 0, `${where}: ${ds.length} written-out dates, not dd/mm/yyyy: ${[...new Set(wrong)].slice(0, 4).join(', ') || 'none'}`);
    }
    const dueInput = main.locator('input[type=date]').first();
    if (await dueInput.count()) {
      const v = await dueInput.inputValue();
      observe('LST-16', `due date is a native date control, value ${v}; its on-screen format follows the browser locale (${await sa.page.evaluate(() => navigator.language)})`);
      check('LST-16', v === '2027-02-03', `stored due date 2027-02-03 is shown in the control (value ${v})`);
    } else {
      check('LST-16', /03\/02\/2027/.test(detailText), 'stored due date 2027-02-03 is shown on the ticket as 03/02/2027');
    }
  });

  test('TKT-PERF-05/NOT-12 Tickets page shows its first row within 4 s; the bell opens within 2 s', async () => {
    const t0 = Date.now();
    await sa.page.goto(TICKET_URL(), { waitUntil: 'domcontentloaded', timeout: 90000 });
    await sa.page.locator('tbody tr').first().waitFor({ timeout: 30000 });
    const first = Date.now() - t0;
    observe('PERF-05', `Tickets page first row after ${first} ms`);
    expect(first, 'first row').toBeLessThan(4000);
    const bell = sa.page.locator('button[title="Notifications"]').first();
    if (!(await bell.count())) { observe('NOT-12', 'bell button not found by title'); return; }
    const t1 = Date.now(); await bell.click();
    await sa.page.getByText(/mark all as read|all|mentions|assigned/i).first().waitFor({ timeout: 10000 });
    const ms = Date.now() - t1;
    observe('NOT-12', `bell panel visible after ${ms} ms`);
    expect(ms, 'bell open').toBeLessThan(2000);
    await shot(sa.page, 'tkt-gap-bell');
  });

  test('TKT-PERF-06 bell unread-count polling: requests per minute on an idle page are recorded and not excessive', async () => {
    await open(code);
    const hits: number[] = []; const on = (r: any) => { if (/unread-count|\/my\/updates/.test(r.url())) hits.push(Date.now()); };
    sa.page.on('request', on); await sa.page.waitForTimeout(60_000); sa.page.off('request', on);
    observe('PERF-06', `${hits.length} unread-count / updates requests in 60 s on an idle ticket page`);
    expect(hits.length, 'polling requests per minute').toBeLessThanOrEqual(30);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
