/**
 * Expert Categories — open behaviour gaps: other roles on archive/restore and page access, archive of a
 * parent with a sub-category, archive/restore audit rows, no-match message, delete guard for in-use sub.
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-gaps.spec.ts --project=chromium --workers=1 --reporter=list
 * Writes only to its own "QAEC <run> GAP" records (removed by exact id). Existing categories are read only.
 * Output: RESULT | GAP-xx | OBSERVE/PASS/FAIL | note
 */
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, RoleApi } from '../support/api';
import { hasCreds, RoleName } from '../support/loginFlow';
import { rec, shot, flat } from '../support/scratch';
import { BASE, nm, Tracker, list, flatten } from './helpers';

test('Expert Categories open gaps', { tag: ['@regression', '@expert_categories'] }, async ({ browser }) => {
  test.setTimeout(900000);
  const obs = (id: string, note: string) => rec(id, 'OBSERVE', note);
  const T = new Tracker();
  const sa = await apiAs(browser, 'superAdmin');
  const { api, page } = sa;
  await page.setViewportSize({ width: 1440, height: 900 });
  const calls: string[] = [];
  page.on('request', r => { if (r.url().includes(BASE) && r.method() !== 'GET') calls.push(`${r.method()} ${r.url().replace(/^.*\/api/, '/api')}`); });
  const find = async (id?: number) => flatten(await list(api)).find(c => c.id === id) as any;
  const state = async (id?: number) => { const c = await find(id); return c ? JSON.stringify({ ...c, subCategories: c.subCategories?.length }) : 'not in list'; };
  const openList = async () => {
    await page.locator('aside, nav').getByText('Expert Categories', { exact: true }).first().click();
    await page.locator('tbody tr').first().waitFor({ timeout: 30000 });
  };
  const row = (n: string) => page.locator('tbody tr', { has: page.getByText(n, { exact: true }) }).first();
  try {
    const P = nm('GAP parent');
    const parent = await T.create(api, P);
    const sub = await T.create(api, nm('GAP sub'), parent.id);
    const same = await T.create(api, P, parent.id);
    obs('GAP-01', `sub-category with the same name as its parent -> ${same.status}`);
    if (same.id) await api.write('DELETE', `${BASE}/${same.id}`, undefined, 'remove own same-name sub');

    // archive a parent that has a sub-category
    const arc = await api.write('POST', `${BASE}/${parent.id}/archive`, { reason: 'QA gap check' }, 'archive own QAEC parent');
    obs('GAP-02', `archive parent with a sub -> ${arc.status} ${arc.text.slice(0, 120)}; parent ${await state(parent.id)}; sub ${await state(sub.id)}`);
    const edit = await api.write('PUT', `${BASE}/${sub.id}`, { name: nm('GAP sub edited') }, 'edit own sub under archived parent');
    obs('GAP-03', `edit sub while parent archived -> ${edit.status} ${edit.text.slice(0, 120)}`);
    await openList();
    await page.locator('thead input').first().fill(P);
    await page.waitForTimeout(800);
    obs('GAP-04', `rows for archived parent: ${(await page.locator('tbody tr').allInnerTexts()).map(flat).join(' || ')}`);
    await shot(page, 'gap-archived-parent');

    // restore through the UI to learn the endpoint
    await row(P).locator('button[title^="Restore"], button[title^="Unarchive"]').first().click();
    await page.waitForTimeout(800);
    const confirm = page.locator('div.fixed').getByRole('button', { name: /Restore|Unarchive|Confirm/i });
    if (await confirm.count()) await confirm.last().click();
    await page.waitForTimeout(2000);
    const restore = calls[calls.length - 1] ?? '';
    obs('GAP-05', `restore call: ${restore || 'none seen'}; parent ${await state(parent.id)}; sub ${await state(sub.id)}`);

    // no-match message
    await page.locator('thead input').first().fill('zzzz-no-such-category');
    await page.waitForTimeout(800);
    obs('GAP-06', `no-match text: "${flat(await page.locator('main').innerText()).slice(-200)}"`);
    await shot(page, 'gap-no-match');
    await page.getByText('Reset Filters').first().click();
    await page.waitForTimeout(800);

    // delete guard when only a sub-category is in use (read only, nothing is confirmed)
    const cats = await list(api);
    const usedSubParents = cats.filter(c => c.subCategories.some(s => s.usageCount > 0));
    const only = usedSubParents.find(c => c.usageCount === 0) ?? usedSubParents[0];
    if (!only) obs('GAP-07', 'no existing sub-category is in use, cannot observe');
    else {
      const del = row(only.name).locator('td:last-child button').last();
      obs('GAP-07', `parent "${only.name}" own usage=${only.usageCount}, used subs=${only.subCategories.filter(s => s.usageCount > 0).length}: Delete disabled=${await del.isDisabled()}, tooltip "${await del.getAttribute('title')}" (not clicked)`);
    }

    // other roles: archive / restore on own records, page access, list and audit read
    const target = await T.create(api, nm('GAP active'));
    const archived = await T.create(api, nm('GAP archived'));
    await api.write('POST', `${BASE}/${archived.id}/archive`, { reason: 'QA gap check' }, 'archive own QAEC record for role probe');
    const restorePath = restore.match(/^(\w+) (\S+)$/);
    const day = new Date().toISOString().slice(0, 10);
    const roles: RoleName[] = ['engineer', 'pd', 'clientAdmin', 'external', 'affiliate', 'expert'];
    for (const role of roles) {
      if (!hasCreds(role)) { obs(`GAP-R-${role}`, 'no credentials, not tested'); continue; }
      let r: RoleApi | undefined;
      try {
        r = await apiAs(browser, role);
        const get = await r.api.get(BASE);
        const a = await r.api.write('POST', `${BASE}/${target.id}/archive`, { reason: 'QA role probe' }, `${role} tries to archive own QAEC record`);
        let rs = 'not probed';
        if (restorePath) rs = String((await r.api.write(restorePath[1] as 'POST', restorePath[2].replace(`/${parent.id}`, `/${archived.id}`), undefined, `${role} tries to restore own QAEC record`)).status);
        const audit = await r.api.get('/api/auditlog', { fromDate: day, toDate: day, lastId: 0, pageSize: 1 });
        const menu = await r.page.locator('aside, nav').getByText('Expert Categories', { exact: true }).count();
        await r.page.goto(ENV.urls.expertCategories, { waitUntil: 'domcontentloaded' });
        await r.page.waitForTimeout(5000);
        const heading = await r.page.getByRole('heading', { name: 'Expert Categories' }).count();
        obs(`GAP-R-${role}`, `list ${get.status}, archive ${a.status}, restore ${rs}, audit ${audit.status}, menu=${menu}, direct visit -> ${r.page.url().replace(ENV.baseUrl, '') || '/'} heading=${heading}`);
      } catch (e: any) { obs(`GAP-R-${role}`, `not tested: ${flat(String(e.message)).slice(0, 140)}`); }
      finally { await r?.close(); }
    }

    // audit rows for archive / restore on own records
    const audit = await api.get('/api/auditlog', { fromDate: day, toDate: day, lastId: 0, pageSize: 200 });
    const mine = ((audit.body as any)?.items ?? []).filter((x: any) => String(x.entity).includes(P));
    obs('GAP-08', `audit rows for the parent (${audit.status}): ${mine.map((x: any) => `${x.actionType} ${JSON.stringify(x.auditData ?? x.contextData ?? '').slice(0, 160)}`).join(' || ') || 'none'}`);
  } finally {
    await T.cleanup(api);
    obs('GAP-CLEAN', `own records left: ${flatten(await list(api)).filter(c => c.name.startsWith(nm(''))).length}`);
    await sa.close();
  }
});
