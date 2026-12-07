// UI: overlapping / cut-off text on the ticket detail page at different window widths and panel widths, plus the
// comment Delete button (the browser confirm box is accepted). Screenshots go to SHD.
// Cases: TKT-LAY-05, TKT-CMT-16 in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-overlap-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { shot } from '../support/scratch';
import { TICKET_URL, base, comment, create, apiSessions, closeMine, go, uiSession, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
let eng: UiSess, sa: UiSess; let api: Sess; let code = '';

/** Leaf text elements in the ticket header/meta area whose boxes overlap each other, and inputs/selects whose text is cut off. */
async function overlaps(p: Page) {
  return p.evaluate(() => {
    const root = document.querySelector('main') as HTMLElement;
    const leaves = [...root.querySelectorAll('*')].filter(e => e.children.length === 0 && (e.textContent || '').trim().length > 1) as HTMLElement[];
    const vis = leaves.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < window.innerHeight; });
    const hits: string[] = [];
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      if (vis[i].contains(vis[j]) || vis[j].contains(vis[i])) continue;
      const a = vis[i].getBoundingClientRect(), b = vis[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 3) hits.push(`"${vis[i].textContent!.trim().slice(0, 24)}" over "${vis[j].textContent!.trim().slice(0, 24)}"`);
    }
    const cut = [...root.querySelectorAll('input[type=text]')].filter(i => (i as HTMLInputElement).scrollWidth > (i as HTMLInputElement).clientWidth + 2).map(i => `"${(i as HTMLInputElement).value}" cut at ${Math.round((i as HTMLInputElement).clientWidth)}px`);
    const left = [...root.querySelectorAll('*')].find(e => /^2609-01-T/.test((e.textContent || '').trim()) && e.children.length === 0)?.closest('div[class*="rounded"]') as HTMLElement | null;
    return { hits: [...new Set(hits)].slice(0, 6), cut, leftWidth: left ? Math.round(left.getBoundingClientRect().width) : 0 };
  });
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  api = (await apiSessions(browser, ['superAdmin'])).superAdmin!;
  eng = await uiSession(browser, 'engineer'); sa = await uiSession(browser, 'superAdmin');
  code = (await create(api, base('overlap check'))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(api); await eng?.close(); await sa?.close(); await api?.close(); });

test.describe('Ticket detail: overlap and cut-off text (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  for (const w of [1920, 1440, 1280, 1024]) {
    test(`TKT-LAY-05 no overlapping or cut-off text in the ticket header at ${w}px (Engineer, default layout)`, async () => {
      await eng.page.setViewportSize({ width: w, height: 900 });
      await go(eng.page, 'engineer', TICKET_URL(code)); await eng.page.waitForTimeout(4000);
      const o = await overlaps(eng.page);
      observe('LAY-05', `${w}px engineer: left panel ${o.leftWidth}px, overlaps ${JSON.stringify(o.hits)}, cut ${JSON.stringify(o.cut)}`);
      check('LAY-05', o.hits.length === 0, `${w}px: overlapping text ${o.hits.join(' | ') || 'none'}`);
      check('LAY-05', o.cut.length === 0, `${w}px: cut-off values ${o.cut.join(' | ') || 'none'}`);
      await shot(eng.page, `tkt-overlap-${w}`);
    });
  }

  test('TKT-LAY-05 Super Admin saved layout (divider dragged left earlier): header overlap and cut-off values', async () => {
    await sa.page.setViewportSize({ width: 1920, height: 900 });
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(4000);
    const o = await overlaps(sa.page);
    observe('LAY-05', `SA 1920px: left panel ${o.leftWidth}px, overlaps ${JSON.stringify(o.hits)}, cut ${JSON.stringify(o.cut)}`);
    check('LAY-05', o.hits.length === 0 && o.cut.length === 0, `SA layout: overlap ${o.hits.join(' | ') || 'none'}; cut ${o.cut.join(' | ') || 'none'}`);
    await shot(sa.page, 'tkt-overlap-sa');
  });

  test('TKT-LAY-05 drag the divider as far left as it goes: the left panel must keep a readable minimum width', async () => {
    await sa.page.setViewportSize({ width: 1440, height: 900 });
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(3500);
    const d = sa.page.locator('[class*="cursor-col-resize"], [role="separator"], [class*="resize"]').first();
    if (!(await d.count())) { check('LAY-05', false, 'no divider found'); return; }
    const b = (await d.boundingBox())!;
    await sa.page.mouse.move(b.x + b.width / 2, b.y + 60); await sa.page.mouse.down(); await sa.page.mouse.move(2, b.y + 60, { steps: 14 }); await sa.page.mouse.up(); await sa.page.waitForTimeout(800);
    const o = await overlaps(sa.page);
    check('LAY-05', o.hits.length === 0 && o.cut.length === 0, `divider fully left: left panel ${o.leftWidth}px, overlap ${o.hits.join(' | ') || 'none'}, cut ${o.cut.join(' | ') || 'none'}`);
    await shot(sa.page, 'tkt-overlap-dragged');
    const b2 = (await d.boundingBox())!;   // put the divider back to roughly the middle for later runs
    await sa.page.mouse.move(b2.x + b2.width / 2, b2.y + 60); await sa.page.mouse.down(); await sa.page.mouse.move(720, b2.y + 60, { steps: 14 }); await sa.page.mouse.up();
  });

  test('TKT-CMT-16 Delete own comment: the browser confirm is accepted, a DELETE is sent and the thread shows "This message was deleted"', async () => {
    await comment(api, code, '<p>overlap-delete-me</p>'); await comment(api, code, '<p>overlap-keep-me</p>');
    await sa.page.setViewportSize({ width: 1440, height: 900 });
    const dialogs: string[] = []; const del: string[] = [];
    sa.page.on('dialog', d => { dialogs.push(`${d.type()}: ${d.message()}`); d.accept().catch(() => {}); });
    sa.page.on('request', r => { if (r.method() === 'DELETE') del.push(r.url().split('/api')[1]); });
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(4000);
    await sa.page.getByText('overlap-delete-me').first().hover(); await sa.page.waitForTimeout(500);
    await sa.page.locator('button[title="Delete"]').first().click(); await sa.page.waitForTimeout(3000);
    observe('CMT-16', `browser dialogs ${JSON.stringify(dialogs)}; DELETE requests ${JSON.stringify(del)}`);
    const txt = (await sa.page.locator('main').innerText()).replace(/\s+/g, ' ');
    check('CMT-16', del.length === 1, `Delete sent ${del.length} DELETE request(s)`);
    check('CMT-16', /this message was deleted/i.test(txt), 'thread shows "This message was deleted"');
    expect(txt.toLowerCase(), 'other comment must stay').toContain('overlap-keep-me');
    await shot(sa.page, 'tkt-delete-result');
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
