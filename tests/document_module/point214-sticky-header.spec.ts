// Point 214 — "Can we freeze the header as we scroll downwards?" (Documents grid)
// Per role: open /document, record header-row position, scroll the page and every scrollable
// ancestor of the grid to the bottom, re-measure. Verdict line per role: RESULT | 214-<role> | PASS/FAIL | ...
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs, hasCreds, RoleName } from '../support/loginFlow';
import { rec, shot } from '../support/scratch';

const ROLES: RoleName[] = ['superAdmin', 'engineer', 'pd', 'clientAdmin', 'external', 'affiliate', 'epc', 'installation', 'workshop', 'globalAgent', 'partner', 'expert', 'plantOwner'];

async function measure(page: Page) {
  return page.evaluate(() => {
    const hdr = (document.querySelector('thead') || document.querySelector('[role="columnheader"]')?.parentElement) as HTMLElement | null;
    if (!hdr) return null;
    const r = hdr.getBoundingClientRect();
    const th = hdr.querySelector('th,[role="columnheader"]') as HTMLElement | null;
    const row = document.querySelectorAll('tbody tr').length;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), rows: row, pos: th ? getComputedStyle(th).position : '', hdrPos: getComputedStyle(hdr).position, vh: innerHeight };
  });
}

async function scrollAll(page: Page) {
  return page.evaluate(() => {
    const t = document.querySelector('table') || document.querySelector('[role="grid"],[role="table"]');
    const els: HTMLElement[] = [];
    let e: HTMLElement | null = t as HTMLElement | null;
    while (e) { if (e.scrollHeight > e.clientHeight + 5 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) els.push(e); e = e.parentElement; }
    els.forEach(x => (x.scrollTop = x.scrollHeight));
    window.scrollTo(0, document.documentElement.scrollHeight);
    return els.length;
  });
}

async function openProjectDocs(page: Page) {
  await page.goto(ENV.urls.projects, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await page.locator('input[placeholder*="Search"]').first().fill(ENV.testProject.number);
  await page.waitForTimeout(3000);
  await page.getByText(ENV.testProject.number, { exact: false }).first().click();
  await page.waitForTimeout(4000);
  await page.getByText('PROJECT OVERALL').click();
  await page.waitForTimeout(5000);
  await page.getByText('Documents', { exact: true }).first().click();
  await page.waitForSelector('table', { timeout: 30000 });
  await page.waitForTimeout(3000);
}

for (const role of ROLES) {
  for (const view of ['master', 'project'] as const) {
    test(`214 sticky header — ${role} — ${view}`, { tag: ['@regression', '@client_bug', '@documents'] }, async ({ page }) => {
      test.setTimeout(240000);
      test.skip(!hasCreds(role), `no creds for ${role}`);
      const id = `214-${role}-${view}`;
      await loginAs(page, role);
      if (view === 'master') {
        await page.goto(ENV.urls.document, { waitUntil: 'domcontentloaded' });
        const ok = await page.waitForSelector('table', { timeout: 30000 }).catch(() => null);
        if (!ok || !page.url().includes('/document')) { rec(id, 'N/A', `no master Document menu (landed ${page.url()})`); return; }
        await page.waitForTimeout(3000);
      } else {
        try { await openProjectDocs(page); } catch (e) { rec(id, 'BLOCKED', `cannot open project Documents tab: ${String(e).slice(0, 120)}`); return; }
      }
      await page.setViewportSize({ width: 1400, height: 500 });
      await page.waitForTimeout(500);
      const before = await measure(page);
      if (!before) { rec(id, 'BLOCKED', 'header element not found'); return; }
      const scrollers = await scrollAll(page);
      await page.waitForTimeout(700);
      const after = await measure(page);
      await shot(page, `${id}-scrolled`);
      const visible = !!after && after.top >= -1 && after.top < after.vh - after.h;
      const note = `rows=${before.rows} scrollers=${scrollers} headerTop ${before.top}->${after!.top} position=${before.pos}/${before.hdrPos}`;
      if (before.rows < 4) rec(id, 'BLOCKED', `too few rows to scroll; ${note}`);
      else rec(id, visible ? 'PASS' : 'FAIL', note);
    });
  }
}
