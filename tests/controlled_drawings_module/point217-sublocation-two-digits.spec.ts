/**
 * Client point 217: "Example in add new sub location to also show as 2 digits. Could we also have auto correct to 2 digits? e.g. user types 1, when saved it
 * auto defaults to 01. If the user types 01 it stays 01, but always 2 digits." Retest 19 Nov 2026 after the fix was deployed.
 * Creates its OWN system + area on the designated project (ENV.testProject); the system and its sub-locations stay as test data.
 * Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point217-sublocation-two-digits.spec.ts --project=chromium --workers=1
 */
import { test } from '@playwright/test';
import { apiAs } from '../support/api';
import { ENV } from '../../config/env';
import { shot, flat } from '../support/scratch';
const rec = (id: string, v: string, n: string) => console.log(`RESULT | ${id} | ${v} | ${n.replace(/\s+/g, ' ').slice(0, 600)}`);

/** Server-side behaviour without the UI: does the API itself normalise / validate Skid Seq? (reads the stored value back from the list, the POST body has no skidSeq) */
async function apiChecks(api: any, areaId: number) {
  const tag = String(Date.now()).slice(-5);
  for (const [typed, want] of [['3', '03'], ['03', '03'], ['5 ', '05'], ['', '']] as Array<[string, string]>) {
    const name = `QA 217 API ${tag} ${typed.trim() || 'blank'}`;
    const r = await api.write('POST', `/api/areas/${areaId}/sublocations`, { name, skidModule: 'X', skidSeq: typed }, `p217: API skidSeq ${JSON.stringify(typed)} on own area`);
    const list = ((await api.get(`/api/areas/${areaId}/sublocations`)).body ?? []) as any[];
    const stored = list.find(x => x.name === name)?.skidSeq;
    rec(`217-api-${JSON.stringify(typed)}`, want === '' ? (r.status >= 400 || stored === undefined ? 'PASS' : 'FAIL') : (stored === want ? 'PASS' : 'FAIL'), `POST skidSeq ${JSON.stringify(typed)} -> ${r.status}; stored ${JSON.stringify(stored)} (wanted ${want === '' ? 'rejected' : JSON.stringify(want)})`);
  }
}
test('217 API only on an existing own area', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser }) => {
  test.skip(!process.env.P217_AREA, 'set P217_AREA=<revisionAreaId of a QA P217 area>');
  const sa = await apiAs(browser, 'superAdmin');
  try { await apiChecks(sa.api, parseInt(process.env.P217_AREA!)); } finally { await sa.close(); }
});
test('217 sub-location Skid Seq two digits', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const p = sa.page; const api = sa.api;
  const stamp = String(Date.now()).slice(-6); const SYS = `QA P217 ${stamp}`; const CODE = 'Q' + stamp.slice(-3);
  try {
    const c = await api.write('POST', `/api/projects/${ENV.testProject.id}/pids`, { title: SYS }, 'p217: own system for the sub-location test');
    rec('217-setup-system', c.ok ? 'OBSERVE' : 'FAIL', `${c.status} ${c.text.slice(0, 160)}`);
    const pj = (await api.get(`/api/projects/${ENV.testProject.id}`)).body;
    const pid = pj.pids.find((x: any) => x.title === SYS) ?? pj.pids[pj.pids.length - 1];
    const R = pid.revisions[pid.revisions.length - 1].revisionId;
    const ar = await api.write('POST', `/api/revisions/${R}/areas`, { code: CODE, name: 'QA P217 AREA' }, 'p217: own area');
    let areaId = ar.body?.revisionAreaId;
    rec('217-setup-area', ar.ok ? 'OBSERVE' : 'FAIL', `${ar.status} area ${areaId}`);

    await p.goto('/'); await p.waitForTimeout(1500);
    await p.locator('aside, nav').first().getByText('Projects', { exact: true }).first().click(); await p.waitForTimeout(2500);
    await p.locator('main').locator('input').first().fill(ENV.testProject.number).catch(() => {}); await p.waitForTimeout(2000);
    await p.getByText(ENV.testProject.number).first().click(); await p.waitForTimeout(3000);
    const sysNo: string = pid.number ?? pid.pidNumber;
    await p.locator(`text=${sysNo}`).first().click(); await p.waitForTimeout(1200);
    await p.locator(`text=${sysNo}-R00`).first().click(); await p.waitForTimeout(2500);
    await p.locator('div:has(> button:has-text("Drawings"))').locator('button:has-text("Areas")').first().click(); await p.waitForTimeout(3000);

    // the area is created in the UI so the Areas tab is guaranteed to show it
    if (!(await p.locator('main tr:has-text("' + CODE + '")').count())) {
      await p.getByRole('button', { name: /Add Area/ }).first().click(); await p.waitForTimeout(1000);
      const ad = p.locator('.fixed, [role=dialog]').last();
      await ad.getByPlaceholder('e.g. 010').fill(CODE); await ad.getByPlaceholder('e.g. Inlet Area').fill('QA P217 AREA');
      await ad.getByRole('button', { name: /^Save$/ }).click(); await p.waitForTimeout(2500);
    }
    rec('217-area-row', (await p.locator('main tr:has-text("' + CODE + '")').count()) ? 'OBSERVE' : 'FAIL', flat(await p.locator('main').innerText()).slice(0, 200));
    const areasNow = ((await api.get(`/api/revisions/${R}/areas`)).body ?? []) as any[];
    rec('217-areas-api', 'OBSERVE', `revision ${R}: ${JSON.stringify(areasNow).slice(0, 300)}`);
    areaId = (areasNow.find((a: any) => a.code === CODE) ?? areasNow[0])?.revisionAreaId ?? areaId;
    const openDlg = async () => {
      const row = p.locator('main tr:has-text("' + CODE + '")').first();
      await row.locator('button').first().click();
      await p.waitForTimeout(1200);
      return p.locator('.fixed, [role=dialog]').last();
    };
    const d0 = await openDlg();
    const fields = await d0.locator('input').evaluateAll(a => a.map((e: any) => `${e.placeholder}:max=${e.maxLength}`));
    rec('217-placeholder', /e\.g\. 01/.test(fields.join(' ')) ? 'PASS' : 'FAIL', `Skid Seq example shows 2 digits: ${fields.join(' | ')}`);
    await d0.getByRole('button', { name: /Cancel/ }).click(); await p.waitForTimeout(600);

    const cases: Array<[string, string]> = [['1', '01'], ['01', '01'], ['7', '07'], ['10', '10'], ['0', '00'], ['00', '00'], ['99', '99'], ['abc', ''], ['-1', ''], ['1.5', ''], ['123', '12']];
    let n = 0;
    for (const [typed, want] of cases) {
      n++;
      const name = `QA 217 SUB ${n}`;
      const dlg = await openDlg();
      await dlg.locator('input').nth(0).fill(name); await dlg.locator('input').nth(1).fill('U');
      await dlg.locator('input').nth(2).pressSequentially(typed); await p.waitForTimeout(300);
      const inBox = await dlg.locator('input').nth(2).inputValue();
      await dlg.getByRole('button', { name: /^Save$/ }).click(); await p.waitForTimeout(2200);
      const msg = (await p.locator('[role=alert], [role=status], [class*=oast], .text-red-500, .text-red-600').allInnerTexts().catch(() => [])).map(flat).join(' / ');
      const subs = ((await api.get(`/api/areas/${areaId}/sublocations`)).body ?? []) as any[];
      const row = subs.find(x => x.name === name);
      const stored = row?.skidSeq;
      const still = p.locator('.fixed, [role=dialog]').last().getByRole('button', { name: /^Save$/ });
      if (await still.count()) await p.locator('.fixed, [role=dialog]').last().getByRole('button', { name: /Cancel/ }).click().catch(() => {});
      await p.waitForTimeout(600);
      const ok = want === '' ? !row : stored === want;
      rec(`217-ui-${JSON.stringify(typed)}`, ok ? 'PASS' : 'FAIL', `typed ${JSON.stringify(typed)} (box kept ${JSON.stringify(inBox)}) -> stored ${JSON.stringify(stored)} (wanted ${want === '' ? 'rejected' : JSON.stringify(want)}); message: ${msg || 'none'}`);
    }
    await shot(p, 'r_217_after');

    await apiChecks(areaId);
  } finally { await sa.close(); }
});
