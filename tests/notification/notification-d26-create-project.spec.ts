// Answer 7 / D26 (2026-11-02): create the project "SG_insure_automation_2" (user-approved, cannot be reverted — there is no delete) and watch every bell.
// Plant Owner = ROGGER CLIFF (same as 2609-01), Stage = In Execution (same), Engineer = VOLVO USER'S, Director = KYLE CHAPS, no externals, no client user access
// (not needed for the alerts). Email Notifications is switched OFF for Volvo and Kyle during the run and restored after. Given .env logins only.
import { test, Page } from '@playwright/test';
import { API, BELL, RoleKey, authHeaders, hasCreds, openRoleSession } from './helpers';
import { getPrefs, putPrefs, restorePrefs, Prefs } from './prefs-helpers';

const NAME = 'SG_insure_automation_2';
const OBS: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'affiliate', 'clientAdmin', 'external', 'epc'];
const LBL: Record<string, string> = { superAdmin: 'SuperAdmin', engineer: 'Volvo(PE)', pd: 'Kyle(PD)', affiliate: 'Affiliate', clientAdmin: 'ClientAdmin', external: 'External', epc: 'EPC' };
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const rec = (id: string, v: string, note: string) => console.log(`DRESULT | ${id} | ${v} | ${note}`);
type Item = { notificationId: number; type: string; message: string; createdAt?: string };
type Sess = { page: Page; token: string; close: () => Promise<void> };
const S: Partial<Record<RoleKey, Sess>> = {};
const orig: Partial<Record<RoleKey, Prefs>> = {};

test('create SG_insure_automation_2 and observe the "assigned" alerts', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(900_000);
  const items = async (r: RoleKey): Promise<Item[]> => {
    const x = await request.get(`${API}/api/notifications?pageSize=100`, { headers: authHeaders(S[r]!.token) });
    return x.status() === 200 ? ((await x.json()).items as Item[]) : [];
  };
  try {
    for (const r of OBS) if (hasCreds(r)) { const s = await openRoleSession(browser, r); S[r] = { page: s.page, token: s.token, close: () => s.context.close() }; }
    for (const r of ['engineer', 'pd'] as RoleKey[]) { orig[r] = (await getPrefs(request, S[r]!.token)).body!; await putPrefs(request, S[r]!.token, { emailNotificationsEnabled: false, webAlertsEnabled: true }); }
    const before: Partial<Record<RoleKey, Set<number>>> = {};
    for (const r of OBS) if (S[r]) before[r] = new Set((await items(r)).map(i => i.notificationId));
    const listIds = async () => {
      const ids = new Map<number, string>();
      for (let p = 1; p <= 8; p++) {
        const x = await request.get(`${API}/api/projects?page=${p}&pageSize=50`, { headers: authHeaders(S.superAdmin!.token) });
        const arr = ((await x.json()).items ?? []) as Array<{ projectId: number; projectNumber: string; name: string }>;
        arr.forEach(a => ids.set(a.projectId, `${a.projectNumber} ${a.name}`)); if (arr.length < 50) break;
      }
      return ids;
    };
    const idsBefore = await listIds();
    rec('SETUP', 'OBSERVE', `projects before: ${idsBefore.size}; name already used: ${[...idsBefore.values()].some(v => v.includes(NAME))}`);

    // ── wizard step 1 ──
    const page = S.superAdmin!.page; page.setDefaultTimeout(40_000);
    await page.click('text=Projects'); await page.waitForTimeout(2500);
    await page.locator('button:has-text("Create Project")').first().click(); await page.waitForTimeout(2500);
    const number = await page.locator('input:visible').nth(1).inputValue().catch(() => '?');
    rec('wizard-number', 'OBSERVE', `project number prefilled: ${number}`);
    await page.locator('input[placeholder*="Upgrade Line" i]').first().fill(NAME);
    await page.locator('select').nth(0).selectOption({ label: 'ROGGER CLIFF' });
    await page.locator('select').nth(1).selectOption({ label: 'In Execution' });
    // NT-N3-22 — no Engineer picked: must be blocked
    await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(1500);
    const stillStep1 = /step 1 of 3/i.test(await page.locator('main').innerText());
    const msg = flat((await page.locator('main').innerText()).split('\n').filter(l => /required|select|engineer/i.test(l) && !/^PROJECT ENGINEER/i.test(l.trim())).slice(0, 3).join(' | '));
    rec('NT-N3-22', stillStep1 ? 'PASS' : 'FAIL', `Continue with no Project Engineer → ${stillStep1 ? 'stays on step 1' : 'MOVED ON'}; messages: ${msg || '(none shown)'}`);
    await page.locator('select').nth(2).selectOption({ label: "VOLVO USER'S — TPS Engineer" });
    await page.locator('select').nth(3).selectOption({ label: 'KYLE CHAPS — TPS Engineer' });
    await page.screenshot({ path: `${process.env.SHD || '.'}/create_step1.png`, fullPage: true });
    await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(1800);
    rec('wizard-step2', 'OBSERVE', flat((await page.locator('main').innerText()).slice(0, 160)));
    await page.getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(1800);
    rec('wizard-step3', 'OBSERVE', flat((await page.locator('main').innerText()).slice(0, 200)));
    await page.screenshot({ path: `${process.env.SHD || '.'}/create_step3.png`, fullPage: true });

    // ── create, then watch every bell ──
    const t0 = Date.now();
    await page.getByRole('button', { name: 'Save Project' }).click();
    const first: Partial<Record<RoleKey, number>> = {};
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(1500);
      for (const r of OBS) if (S[r] && first[r] === undefined && (await items(r)).some(it => !before[r]!.has(it.notificationId))) first[r] = Math.round((Date.now() - t0) / 100) / 10;
      if (first.engineer !== undefined && first.pd !== undefined && i > 4) break;
    }
    await page.waitForTimeout(4000);
    const got: Partial<Record<RoleKey, Item[]>> = {};
    for (const r of OBS) if (S[r]) got[r] = (await items(r)).filter(it => !before[r]!.has(it.notificationId));
    const idsAfter = await listIds();
    const created = [...idsAfter.entries()].filter(([id]) => !idsBefore.has(id));
    rec('created', created.length === 1 ? 'PASS' : 'FAIL', `new projects: ${created.map(([id, n]) => `${id} ${n}`).join(' ; ') || 'none'}`);
    const pid = created[0]?.[0];
    if (pid) {
      const p = await (await request.get(`${API}/api/projects/${pid}/personnel`, { headers: authHeaders(S.superAdmin!.token) })).json();
      rec('personnel-of-new-project', 'OBSERVE', `PE=${JSON.stringify((p.projectEngineers ?? []).map((e: any) => e.fullName))} PD=${p.projectDirector?.fullName}`);
    }
    const cnt = (r: RoleKey) => got[r]?.length ?? -1;
    rec('NT-N3-11/D26 Engineer alert', cnt('engineer') === 1 ? 'PASS' : 'FAIL', `Volvo new alerts ${cnt('engineer')}, first seen ${first.engineer ?? 'never'} s after clicking Create: ${(got.engineer ?? []).map(i => `[${i.type}] ${flat(i.message).slice(0, 140)}`).join(' || ')}`);
    rec('NT-N3-11/D26 Director alert', cnt('pd') === 1 ? 'PASS' : 'FAIL', `Kyle new alerts ${cnt('pd')}, first seen ${first.pd ?? 'never'} s after clicking Create: ${(got.pd ?? []).map(i => `[${i.type}] ${flat(i.message).slice(0, 140)}`).join(' || ')}`);
    const stray = OBS.filter(r => !['engineer', 'pd'].includes(r) && S[r] && cnt(r) > 0);
    rec('NT-ROLE creation isolation', stray.length === 0 ? 'PASS' : 'FAIL', stray.length ? `unexpected alerts: ${stray.map(r => `${LBL[r]}=${cnt(r)} ${got[r]!.map(i => flat(i.message).slice(0, 80)).join('|')}`).join('; ')}` : `Super Admin (creator, not assigned), Affiliate, Client Admin, External, EPC got none`);
    // bell screenshots for the proof page
    for (const r of ['engineer', 'pd'] as RoleKey[]) {
      try { const p2 = S[r]!.page; await p2.locator(BELL).first().click(); await p2.waitForTimeout(2000); await p2.screenshot({ path: `${process.env.SHD || '.'}/create_bell_${r}.png` }); await p2.locator(BELL).first().click().catch(() => {}); } catch { /* optional */ }
    }
    if (pid) { await page.click('text=Projects').catch(() => {}); await page.waitForTimeout(2500); await page.screenshot({ path: `${process.env.SHD || '.'}/create_after.png`, fullPage: true }); }
  } finally {
    for (const r of ['engineer', 'pd'] as RoleKey[]) if (S[r] && orig[r]) rec(`prefs-restore-${r}`, 'OBSERVE', JSON.stringify(await restorePrefs(request, S[r]!.token, orig[r]!)).slice(0, 80));
    for (const r of OBS) await S[r]?.close().catch(() => {});
  }
});
