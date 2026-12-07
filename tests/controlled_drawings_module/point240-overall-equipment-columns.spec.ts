// Point 240 (client LA Staging comments): "Missing Spare Part Link and Doc Link in the overall equipment. The columns visible should be the same as for System (mostly)".
// Read-only. Compares Project Overall > Overall Equipment (Column Settings list, visible headers, export) with System > Equipment on the designated project,
// for Super Admin, TPS Engineer and Client Admin, and checks the API row fields behind the two links.
//
// Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point240-overall-equipment-columns.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Prints RESULT | 240-xx | PASS/FAIL/OBSERVE | note
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs, RoleName, hasCreds } from '../support/loginFlow';
import { apiAs } from '../support/api';
import { ControlledDrawingsHelpers } from './setup';
import { rec, shot, flat, saveJson } from '../support/scratch';

const P = ENV.testProject.id;
const PN = ENV.testProject.number;
const LINK = /spare.?part|doc(ument)?s?\b.*link|link.*doc|document/i;

const heads = (page: Page) => page.locator('thead th').evaluateAll(t => t.map((x: any) => x.innerText.trim().split('\n')[0]).filter(Boolean));

/** Open Column Settings and return every column name with its checked state. */
async function columnSettings(page: Page): Promise<{ name: string; on: boolean }[]> {
  await page.getByRole('button', { name: /column/i }).first().click({ timeout: 8000 });
  await page.locator('text=Column Settings').first().waitFor({ timeout: 8000 });
  await page.waitForTimeout(600);
  const seen = new Map<string, boolean>();
  for (let i = 0; i < 40; i++) { // the list scrolls: read, scroll, repeat until nothing new appears
    const batch = await page.evaluate(() => {
      const reset = Array.from(document.querySelectorAll('button')).find(e => (e.textContent || '').trim() === 'Reset Default');
      let panel: Element | null = reset ?? null;
      while (panel && panel.parentElement && !(panel.textContent || '').includes('Column Settings')) panel = panel.parentElement;
      panel = panel ?? document.body;
      const rows: { name: string; on: boolean }[] = [];
      panel.querySelectorAll('[role=checkbox], input[type=checkbox], button').forEach((cb: Element) => {
        const row = cb.parentElement; const name = ((row?.textContent) || '').replace(/\s+/g, ' ').trim();
        if (!row || !name || name.length > 60 || /Select All|Deselect All|Reset Default|Column Settings/.test(name)) return;
        const on = cb.getAttribute('aria-checked') === 'true' || (cb as HTMLInputElement).checked === true || cb.getAttribute('data-state') === 'checked' || !!cb.querySelector('svg');
        rows.push({ name, on });
      });
      panel.querySelectorAll('div').forEach(d => { const st = getComputedStyle(d); if (/(auto|scroll)/.test(st.overflowY) && d.scrollHeight > d.clientHeight + 5) (d as HTMLElement).scrollBy(0, 300); });
      return rows;
    });
    const before = seen.size; batch.forEach(r => seen.set(r.name, r.on));
    if (i > 3 && seen.size === before) break;
    await page.waitForTimeout(250);
  }
  return [...seen.entries()].map(([name, on]) => ({ name, on }));
}

async function overall(page: Page) {
  const h = new ControlledDrawingsHelpers(page);
  await h.openProjectBySearchTerm(PN);
  await page.locator('text=PROJECT OVERALL').first().click(); await page.waitForTimeout(1200);
  await page.locator('button:has-text("Overall Equipment")').first().click();
  await page.waitForTimeout(2500);
  // column choice is saved per user across sessions: if a previous run left 'No columns selected', restore the default first
  if (await page.locator('text=No columns selected').count()) { await page.getByRole('button', { name: /column/i }).first().click(); await page.getByRole('button', { name: 'Reset Default' }).click(); await page.keyboard.press('Escape'); }
  await page.locator('tbody tr').first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(1500);
}

for (const role of ['superAdmin', 'engineer', 'clientAdmin'] as RoleName[]) {
  test(`point 240 - overall equipment columns vs system equipment - ${role}`, { tag: ['@regression', '@controlled_drawings'] }, async ({ page, browser }) => {
    test.setTimeout(600000);
    if (!hasCreds(role)) { rec(`240-${role}`, 'BLOCKED', 'role not configured'); return; }
    await loginAs(page, role);
    const id = `240-${role}`;
    try {
      // ---- Overall Equipment
      await overall(page);
      const ovHeads = await heads(page);
      rec(`${id}-overall-visible`, 'OBSERVE', `visible headers: ${ovHeads.join(' | ')}`);
      const ovSet = await columnSettings(page);
      rec(`${id}-overall-settings`, 'OBSERVE', `Column Settings (${ovSet.length}): ${ovSet.map(c => (c.on ? '[x] ' : '[ ] ') + c.name).join(' | ')}`);
      await shot(page, `p240_${role}_overall_colsettings`);
      const ovLink = ovSet.filter(c => LINK.test(c.name));
      rec(`${id}-overall-has-links`, ovLink.length >= 2 ? 'PASS' : 'FAIL', `spare-part / document link columns in Overall Equipment settings: ${JSON.stringify(ovLink)}`);
      await page.keyboard.press('Escape');

      // ---- System > Equipment (first system on the project that has equipment)
      const h = new ControlledDrawingsHelpers(page);
      await page.goto(`${ENV.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' });
      await h.openProjectBySearchTerm(PN); await page.waitForTimeout(1500);
      const sa = await apiAs(browser, 'superAdmin');
      const pj = (await sa.api.get(`/api/projects/${P}`)).body;
      let sysCols: { name: string; on: boolean }[] = [];
      for (const pid of [...pj.pids].reverse().slice(0, 12)) {
        const rev = pid.revisions[pid.revisions.length - 1];
        const n = ((await sa.api.get(`/api/revisions/${rev.revisionId}/equipment`, { pageSize: 5 })).body?.items ?? []).length;
        if (!n) continue;
        await page.locator(`text=${pid.number}`).first().click().catch(() => {}); await page.waitForTimeout(800);
        await page.locator(`text=${rev.revisionNumber ?? pid.number + '-R00'}`).first().click().catch(() => {}); await page.waitForTimeout(1500);
        await page.locator('button:has-text("Equipment")').first().click().catch(() => {}); await page.waitForTimeout(2500);
        try { sysCols = await columnSettings(page); } catch { sysCols = []; }
        if (sysCols.length) { rec(`${id}-system-source`, 'OBSERVE', `${pid.number} rev ${rev.revisionId}, visible headers: ${(await heads(page)).join(' | ')}`); break; }
        await page.goto(`${ENV.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' }); await h.openProjectBySearchTerm(PN); await page.waitForTimeout(1200);
      }
      rec(`${id}-system-settings`, sysCols.length ? 'OBSERVE' : 'BLOCKED', `System Column Settings (${sysCols.length}): ${sysCols.map(c => (c.on ? '[x] ' : '[ ] ') + c.name).join(' | ')}`);
      if (sysCols.length) await shot(page, `p240_${role}_system_colsettings`);
      const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const ovNames = new Set(ovSet.map(c => norm(c.name)));
      const missing = sysCols.filter(c => !ovNames.has(norm(c.name))).map(c => c.name);
      const extra = ovSet.filter(c => !new Set(sysCols.map(x => norm(x.name))).has(norm(c.name))).map(c => c.name);
      rec(`${id}-parity`, sysCols.length ? (missing.length ? 'FAIL' : 'PASS') : 'BLOCKED', `in System but missing from Overall: [${missing.join(', ')}]; only in Overall (expected: project-level cols): [${extra.join(', ')}]`);
      saveJson(`p240_${role}`, { ovHeads, ovSet, sysCols, missing, extra });
    } catch (e: any) {
      rec(`${id}-crash`, 'FAIL', String(e.message).split('\n')[0].slice(0, 240));
      await shot(page, `p240_${role}_crash`).catch(() => {});
    }
  });
}

test('point 240 - API: link fields on project equipment rows vs system rows', { tag: ['@regression', '@controlled_drawings'] }, async ({ browser }) => {
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  const ov = (await api.get(`/api/projects/${P}/equipment`, { lastId: 0, pageSize: 5 })).body?.items?.[0] ?? {};
  const pj = (await api.get(`/api/projects/${P}`)).body;
  let sys: any = {};
  for (const pid of [...pj.pids].reverse().slice(0, 12)) {
    const rev = pid.revisions[pid.revisions.length - 1];
    sys = ((await api.get(`/api/revisions/${rev.revisionId}/equipment`, { pageSize: 5 })).body?.items ?? [])[0];
    if (sys) break;
  }
  const lk = (o: any) => Object.keys(o ?? {}).filter(k => LINK.test(k));
  rec('240-api-overall-keys', 'OBSERVE', `project equipment row keys (${Object.keys(ov).length}): ${Object.keys(ov).join(',')}`);
  rec('240-api-system-keys', 'OBSERVE', `system equipment row keys (${Object.keys(sys ?? {}).length}): ${Object.keys(sys ?? {}).join(',')}`);
  rec('240-api-link-fields', lk(ov).length >= lk(sys).length && lk(ov).length ? 'PASS' : 'FAIL', `overall link-ish keys=${JSON.stringify(lk(ov))} system link-ish keys=${JSON.stringify(lk(sys))}`);
  const onlySys = Object.keys(sys ?? {}).filter(k => !(k in ov));
  rec('240-api-missing-from-overall', onlySys.length ? 'OBSERVE' : 'PASS', `keys in System row but not in Overall row: ${onlySys.join(',')}`);
});

// 240-DATA: the two link columns carry real values, toggle off/on, and survive Reset Default (UI only, no data written; column prefs are per-browser).
for (const role of ['superAdmin', 'engineer'] as RoleName[]) {
  test(`point 240 - link columns data + toggle - ${role}`, { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => {
    test.setTimeout(400000);
    await loginAs(page, role);
    const id = `240-data-${role}`;
    try {
      await overall(page);
      const hs = await heads(page);
      const iS = hs.indexOf('LINKED SPARE PARTS'), iD = hs.indexOf('LINKED DOCUMENTS');
      rec(`${id}-visible`, iS >= 0 && iD >= 0 ? 'PASS' : 'FAIL', `LINKED SPARE PARTS at ${iS}, LINKED DOCUMENTS at ${iD} (of ${hs.length} headers)`);
      for (let i = 0; i < 6; i++) { await page.mouse.move(700, 500); await page.mouse.wheel(0, 4000); await page.waitForTimeout(700); }
      const rows: string[][] = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim())));
      const col = (i: number) => rows.map(r => r[i] ?? '');
      const nz = (a: string[]) => a.filter(v => v && v !== '-' && v !== '0' && v !== '—' && v !== '–');
      rec(`${id}-values`, 'OBSERVE', `rows=${rows.length}; spare cells non-empty=${nz(col(iS)).length} samples=${JSON.stringify([...new Set(nz(col(iS)))].slice(0, 5))}; doc cells non-empty=${nz(col(iD)).length} samples=${JSON.stringify([...new Set(nz(col(iD)))].slice(0, 5))}; empty sample=${JSON.stringify(col(iD).slice(0, 3))}`);
      await shot(page, `p240_${role}_link_cols`);
      // toggle: Deselect All -> link headers gone; Select All -> back; Reset Default -> back
      const open = async () => { await page.getByRole('button', { name: /column/i }).first().click(); await page.locator('text=Column Settings').first().waitFor(); await page.waitForTimeout(500); };
      await open(); await page.getByRole('button', { name: 'Deselect All', exact: true }).click(); await page.waitForTimeout(600);
      const none = await heads(page);
      rec(`${id}-deselect`, !none.includes('LINKED SPARE PARTS') && !none.includes('LINKED DOCUMENTS') ? 'PASS' : 'FAIL', `headers after Deselect All: ${none.length}`);
      await page.getByRole('button', { name: 'Select All', exact: true }).click(); await page.waitForTimeout(600);
      const all = await heads(page);
      rec(`${id}-selectall`, all.includes('LINKED SPARE PARTS') && all.includes('LINKED DOCUMENTS') ? 'PASS' : 'FAIL', `headers after Select All: ${all.length}`);
      await page.getByRole('button', { name: 'Reset Default' }).click(); await page.waitForTimeout(600);
      const def = await heads(page);
      rec(`${id}-reset-default`, def.includes('LINKED SPARE PARTS') && def.includes('LINKED DOCUMENTS') ? 'PASS' : 'FAIL', `default visible headers: ${def.length}; link cols in default: spare=${def.includes('LINKED SPARE PARTS')} doc=${def.includes('LINKED DOCUMENTS')}`);
      await page.keyboard.press('Escape');
    } catch (e: any) { rec(`${id}-crash`, 'FAIL', String(e.message).split('\n')[0].slice(0, 240)); await shot(page, `p240_${role}_data_crash`).catch(() => {}); }
  });
}
