// UI: discussion board layout (client comment 27 Nov): wider discussion by default, draggable divider, remembered per user.
// Cases: TKT-LAY-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-layout-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { shot } from '../support/scratch';
import { TICKET_URL, base, create, apiSessions, closeMine, go, uiSession, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'default' });
let sa: UiSess, eng: UiSess; let api: Sess; let code = '';
const widths = async (p: Page) => p.evaluate(() => {
  const d = [...document.querySelectorAll('main *')].find(e => /^DISCUSSION/i.test((e as HTMLElement).innerText?.trim() || '') && e.children.length < 4);
  let n: HTMLElement | null = d as HTMLElement; let disc = 0;
  while (n && n !== document.body) { const w = n.getBoundingClientRect().width; if (w > 300 && w < window.innerWidth - 200) { disc = w; break; } n = n.parentElement; }
  return { disc, total: (document.querySelector('main') as HTMLElement)?.getBoundingClientRect().width ?? 0 };
});
const divider = (p: Page) => p.locator('[class*="cursor-col-resize"], [role="separator"], [class*="resize"]').first();

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  api = (await apiSessions(browser, ['superAdmin'])).superAdmin!; sa = await uiSession(browser, 'superAdmin'); eng = await uiSession(browser, 'engineer');
  code = (await create(api, base('layout'))).body.ticketCode;
});
test.afterAll(async () => { await closeMine(api); for (const s of [sa, eng]) await s?.close(); await api?.close(); });

test.describe('Discussion layout (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-LAY-01 default: the discussion gets at least half of the page (client wants it as the main focus)', async () => {
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(3500);
    const w = await widths(sa.page);
    observe('LAY-01', `discussion ${Math.round(w.disc)} px of ${Math.round(w.total)} px`);
    check('LAY-01', w.disc >= w.total * 0.5, `discussion ${Math.round(w.disc)} of ${Math.round(w.total)} px (${Math.round(100 * w.disc / (w.total || 1))}%)`);
    await shot(sa.page, 'tkt-layout-default');
  });

  test('TKT-LAY-02 a divider exists and dragging it to the left widens the discussion (min width respected)', async () => {
    const d = divider(sa.page);
    check('LAY-02', await d.count() > 0, 'draggable divider between ticket details and discussion');
    if (!(await d.count())) return;
    const before = await widths(sa.page); const box = (await d.boundingBox())!;
    await sa.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await sa.page.mouse.down();
    await sa.page.mouse.move(box.x - 180, box.y + box.height / 2, { steps: 12 }); await sa.page.mouse.up(); await sa.page.waitForTimeout(800);
    const after = await widths(sa.page);
    check('LAY-02', after.disc > before.disc + 80, `discussion width ${Math.round(before.disc)} -> ${Math.round(after.disc)}`);
    const b2 = (await d.boundingBox())!;
    await sa.page.mouse.move(b2.x + 2, b2.y + 50); await sa.page.mouse.down(); await sa.page.mouse.move(2, b2.y + 50, { steps: 10 }); await sa.page.mouse.up();
    const extreme = await widths(sa.page);
    check('LAY-02', extreme.total - extreme.disc >= 120, `dragged to the far left: left panel keeps ${Math.round(extreme.total - extreme.disc)} px`);
    await shot(sa.page, 'tkt-layout-dragged');
  });

  test('TKT-LAY-03 the chosen layout is remembered after reload; another user is not affected', async () => {
    const d = divider(sa.page); if (!(await d.count())) { check('LAY-03', false, 'no divider, nothing to remember'); return; }
    await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(3000);
    const b = (await d.boundingBox())!; await sa.page.mouse.move(b.x + 2, b.y + 50); await sa.page.mouse.down(); await sa.page.mouse.move(b.x - 150, b.y + 50, { steps: 10 }); await sa.page.mouse.up(); await sa.page.waitForTimeout(800);
    const set = await widths(sa.page);
    await sa.page.reload(); await sa.page.waitForTimeout(4000);
    const after = await widths(sa.page);
    check('LAY-03', Math.abs(after.disc - set.disc) < 25, `after reload ${Math.round(set.disc)} -> ${Math.round(after.disc)}`);
    await go(eng.page, 'engineer', TICKET_URL(code)); await eng.page.waitForTimeout(3500);
    const other = await widths(eng.page);
    check('LAY-03', Math.abs(other.disc - set.disc) > 25 || Math.abs(other.total - set.total) > 5, `engineer layout ${Math.round(other.disc)} vs Super Admin ${Math.round(set.disc)}`);
  });

  test('TKT-LAY-04 small windows (1024 / 768 px): no horizontal scroll, composer reachable', async () => {
    for (const w of [1024, 768]) {
      await sa.page.setViewportSize({ width: w, height: 800 }); await go(sa.page, 'superAdmin', TICKET_URL(code)); await sa.page.waitForTimeout(2500);
      const over = await sa.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check('LAY-04', over <= 2, `${w}px overflow ${over}px`);
      check('LAY-04', await sa.page.getByRole('button', { name: /^Comment$/ }).isVisible().catch(() => false), `${w}px Comment button visible`);
    }
    await sa.page.setViewportSize({ width: 1440, height: 900 });
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
