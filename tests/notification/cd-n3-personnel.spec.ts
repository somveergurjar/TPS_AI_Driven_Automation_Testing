// Matrix N3 — "Project Engineer / Project Director added, removed or reassigned" → in-app alert (no email). Project 2609-01 ONLY.
// Client rule D18: PD reassigned → outgoing PD, incoming PD and the assigned PE(s). PE reassigned → outgoing PE, incoming PE and the assigned PD.
// Never unrelated TPS users, never all Super Admins. Super Admin is the only one allowed to change personnel; a reason is required.
//
// Actor = Super Admin (not assigned to the project, so it must receive nothing). Observers with a readable bell: VOLVO USER'S (PE),
// KYLE CHAPS (PD), JIMMY ANDERSON (Affiliate, unrelated). The "other" TPS user is AUTOMATION TESTING USERS TPS ENGINEER CRUD (its bell
// cannot be read — no working login). Final state is ALWAYS restored: PE = VOLVO USER'S, PD = KYLE CHAPS.
import { test, expect, Page, Browser } from '@playwright/test';
import fs from 'fs';
import { ControlledDrawingsHelpers } from '../controlled_drawings_module/setup';
import { API, RoleKey, TEST_PROJECT, authHeaders, openRoleSession, getNotifications } from './helpers';

const OUT = process.env.SHD || '.';
const log = (k: string, v: unknown) => console.log(`NTF5 | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const OTHER = /AUTOMATION TESTING USERS TPS ENGINEER CRUD/i;
const results: Array<Record<string, unknown>> = [];
type Item = { notificationId: number; type: string; message: string; createdAt: string };

test('CD N3 personnel change alerts', { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
  test.setTimeout(2_400_000);
  const roles: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'affiliate'];
  const s: Partial<Record<RoleKey, { page: Page; token: string; close: () => Promise<void> }>> = {};
  const writes: string[] = [];
  for (const r of roles) {
    const x = await openRoleSession(browser as Browser, r, r === 'superAdmin' ? p => p.on('request', q => { if (q.url().startsWith(API) && q.method() !== 'GET') writes.push(`${q.method()} ${q.url().replace(API, '')} ${(q.postData() || '').slice(0, 400)}`); }) : undefined);
    s[r] = { page: x.page, token: x.token, close: () => x.context.close() };
  }
  const sa = s.superAdmin!.page; const h = new ControlledDrawingsHelpers(sa); sa.setDefaultTimeout(40000);
  const items = async (r: RoleKey) => ((await getNotifications(request, s[r]!.token, '?pageSize=100')).body!.items as unknown as Item[]);
  const ids = async () => { const m: Record<string, Set<number>> = {}; for (const r of roles) m[r] = new Set((await items(r)).map(i => i.notificationId)); return m; };
  const personnel = async () => (await (await request.get(`${API}/api/projects/43/personnel`, { headers: authHeaders(s.superAdmin!.token) })).json()) as any;
  const label = (p: any) => `PE=[${(p.projectEngineers || []).map((e: any) => e.fullName).join(', ')}] PD=${p.projectDirector?.fullName ?? '-'}`;
  const record = (id: string, what: string, verdict: string, note: string) => { results.push({ id, what, verdict, note }); log(`${verdict} ${id}`, { what, note }); };

  /** Opens Edit Project and returns the personnel form (diagnostic text kept). */
  const openEdit = async () => {
    await sa.keyboard.press('Escape').catch(() => {});
    await sa.locator('a:has-text("Dashboard"), button:has-text("Dashboard")').first().click().catch(() => {}); await sa.waitForTimeout(2500);
    await h.openProjectBySearchTerm(TEST_PROJECT.number);
    await sa.getByRole('button', { name: 'Edit Project', exact: true }).click(); await sa.waitForTimeout(3000);
    await sa.getByText(/^project personnel$/i).first().waitFor({ state: 'visible', timeout: 40000 });
    await sa.getByText(/^project personnel$/i).first().locator('xpath=following::button[1]').click(); await sa.waitForTimeout(2000);
  };
  const dirSelect = () => sa.locator('select').filter({ has: sa.locator('option', { hasText: /^None$/ }) }).first();
  const addPeSelect = () => sa.locator('select').filter({ has: sa.locator('option', { hasText: /Project Engineer.../i }) }).first();
  const optionByName = async (sel: ReturnType<typeof dirSelect>, rx: RegExp) => {
    const opts = await sel.locator('option').allInnerTexts();
    const o = opts.find(t => rx.test(t)); if (!o) throw new Error(`option not found: ${rx} in ${JSON.stringify(opts.slice(0, 8))}`);
    return o;
  };
  const chipRemove = (rx: RegExp) => sa.locator('span, div').filter({ hasText: rx }).filter({ has: sa.locator('button') }).last().locator('button').last();
  const reasonBox = () => sa.getByPlaceholder(/Recorded in the Audit Log/i).first();
  const saveBtn = () => sa.getByRole('button', { name: 'Save Personnel' });

  /** Apply one personnel change, save, and report which bells got new items within `wait` seconds. */
  const change = async (id: string, what: string, apply: () => Promise<void>, reason: string | null, expect: Partial<Record<RoleKey, number>>, notes = '') => {
    if (process.env.N3_ONLY && !process.env.N3_ONLY.split(',').includes(id)) return;
    const before = await ids(); const pBefore = label(await personnel());
    try {
      await openEdit(); await apply();
      if (reason !== null) await reasonBox().fill(reason);
      await sa.screenshot({ path: `${OUT}/n3_${id}_form.png`, fullPage: true });
      writes.length = 0; const t0 = Date.now();
      const saveDisabled = await saveBtn().isDisabled().catch(() => false);
      if (!saveDisabled) await saveBtn().click({ timeout: 8000 }).catch(() => {}); await sa.waitForTimeout(4000);
      const msgs = (await sa.locator('body').innerText()).split('\n').filter(l => /required|saved|success|updated|error|cannot|must|at least/i.test(l)).slice(0, 5);
      // wait up to 25 s for the expected alerts, then read everybody
      let got: Record<string, Item[]> = {};
      for (let t = 0; t < 25; t += 3) {
        got = {}; for (const r of roles) got[r] = (await items(r)).filter(i => !before[r].has(i.notificationId));
        if (Object.entries(expect).every(([r, n]) => got[r].length >= (n as number))) break;
        await new Promise(res => setTimeout(res, 3000));
      }
      const counts = Object.fromEntries(roles.map(r => [r, got[r].length]));
      const want = { superAdmin: 0, engineer: 0, pd: 0, affiliate: 0, ...expect } as Record<string, number>;
      const ok = roles.every(r => counts[r] === want[r]);
      const pAfter = label(await personnel());
      record(id, what, notes.startsWith('OBSERVE') ? 'OBSERVE' : ok ? 'PASS' : 'FAIL', `saveDisabled=${saveDisabled}; ${notes} before: ${pBefore} → after: ${pAfter}; expected ${JSON.stringify(want)}; got ${JSON.stringify(counts)}; messages ${JSON.stringify(Object.fromEntries(roles.map(r => [r, got[r].map(i => `${i.type}: ${i.message}`)])))}; ui=${JSON.stringify(msgs)}; apiWrites=${JSON.stringify(writes.slice(0, 3))}; ${Math.round((Date.now() - t0) / 1000)}s`);
    } catch (e) { await sa.screenshot({ path: `${OUT}/n3_${id}_error.png`, fullPage: true }).catch(() => {}); record(id, what, 'ERROR', String(e).slice(0, 300)); }
  };

  const original = await personnel();
  log('personnel at start', label(original));
  try {
    // T0 diagnostics: what does the personnel form look like?
    await openEdit();
    log('personnel form text', (await sa.locator('main').innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 60));
    log('director options', await dirSelect().locator('option').allInnerTexts());
    log('add-PE options', await addPeSelect().locator('option').allInnerTexts().catch(() => []));
    await sa.screenshot({ path: `${OUT}/n3_00_form.png`, fullPage: true });

    // T1 PD reassigned Kyle -> OTHER : outgoing Kyle + PE(VOLVO) are readable; incoming OTHER is not.
    await change('N3-01', 'Director reassigned (KYLE → other TPS Engineer): outgoing Director and the Engineer are alerted; Super Admin and Affiliate are not',
      async () => { const d = dirSelect(); await d.selectOption({ label: await optionByName(d, OTHER) }); }, 'NTF N3 test: director reassigned', { pd: 1, engineer: 1 });
    // T2 PD reassigned back OTHER -> Kyle : incoming Kyle + PE
    await change('N3-02', 'Director reassigned back (other → KYLE): incoming Director and the Engineer are alerted',
      async () => { const d = dirSelect(); await d.selectOption({ label: await optionByName(d, /KYLE CHAPS/i) }); }, 'NTF N3 test: director restored', { pd: 1, engineer: 1 });
    // T3 PE replaced VOLVO -> OTHER : outgoing VOLVO + PD(Kyle)
    await change('N3-03', "Engineer replaced (VOLVO USER'S → other): outgoing Engineer and the Director are alerted",
      async () => { await chipRemove(/VOLVO USER'S/i).click(); const a = addPeSelect(); await a.selectOption({ label: await optionByName(a, OTHER) }); }, 'NTF N3 test: engineer replaced', { engineer: 1, pd: 1 });
    // T4 PE restored OTHER -> VOLVO : incoming VOLVO + PD(Kyle)
    await change('N3-04', "Engineer restored (other → VOLVO USER'S): incoming Engineer and the Director are alerted",
      async () => { await chipRemove(OTHER).click(); const a = addPeSelect(); await a.selectOption({ label: await optionByName(a, /VOLVO USER'S/i) }); }, 'NTF N3 test: engineer restored', { engineer: 1, pd: 1 });
    // T5 add a second PE (client rule open Q6)
    await change('N3-05', 'A second Engineer is ADDED (observe who is alerted — client rule open)',
      async () => { const a = addPeSelect(); await a.selectOption({ label: await optionByName(a, OTHER) }); }, 'NTF N3 test: second engineer added', {}, 'OBSERVE ');
    // T6 remove the second PE
    await change('N3-06', 'The second Engineer is REMOVED (observe who is alerted)',
      async () => { await chipRemove(OTHER).click(); }, 'NTF N3 test: second engineer removed', {}, 'OBSERVE ');
    // LIFE-01 same person as PE and PD
    await change('LIFE-01', "Same person as Engineer AND Director (VOLVO USER'S in both): observe whether it saves and who is alerted",
      async () => { const d = dirSelect(); await d.selectOption({ label: await optionByName(d, /VOLVO USER'S/i) }); }, 'NTF test: same person in both roles', {}, 'OBSERVE ');
    // T7 negative: empty reason
    await change('N3-07', 'NEGATIVE: change the Director with an EMPTY reason → blocked, nothing saved, nobody alerted',
      async () => { const d = dirSelect(); await d.selectOption({ label: await optionByName(d, OTHER) }); }, '', {});
    // T8 negative: remove the last Engineer
    await change('N3-08', 'NEGATIVE: remove the ONLY Engineer → blocked (at least one required), nobody alerted',
      async () => { await chipRemove(/VOLVO USER'S/i).click(); }, 'NTF N3 test: remove last engineer', {});
    // T9 no real change, just a reason
    await change('N3-09', 'NEGATIVE: save with a reason but NO change → nobody alerted',
      async () => {}, 'NTF N3 test: no change', {});
  } finally {
    const now = await personnel();
    if (label(now) !== label(original)) {
      log('RESTORING personnel', { now: label(now), original: label(original) });
      try {
        await openEdit();
        const d = dirSelect(); if (original.projectDirector) await d.selectOption({ label: await optionByName(d, new RegExp(original.projectDirector.fullName, 'i')) }).catch(() => {});
        for (const e of now.projectEngineers || []) if (!(original.projectEngineers || []).some((o: any) => o.userId === e.userId)) await chipRemove(new RegExp(e.fullName.replace(/[.*+?^${}()|[\]\\']/g, '.'), 'i')).click().catch(() => {});
        for (const o of original.projectEngineers || []) if (!(now.projectEngineers || []).some((e: any) => e.userId === o.userId)) { const a = addPeSelect(); await a.selectOption({ label: await optionByName(a, new RegExp(o.fullName.replace(/[.*+?^${}()|[\]\\']/g, '.'), 'i')) }).catch(() => {}); }
        await reasonBox().fill('NTF N3 test complete - restoring original personnel'); await saveBtn().click(); await sa.waitForTimeout(4000);
      } catch (e) { log('RESTORE FAILED — fix personnel manually', String(e).slice(0, 200)); }
    }
    const fin = await personnel();
    record('CLEANUP', 'Personnel restored (PE = VOLVO USER\'S, PD = KYLE CHAPS)', label(fin) === label(original) ? 'PASS' : 'FAIL', label(fin));
    fs.writeFileSync(`${OUT}/cd_n3_result.json`, JSON.stringify(results, null, 2));
    for (const r of roles) await s[r]?.close().catch(() => {});
  }
  // Real assertions on every recorded verdict. OBSERVE rows are rules the client has not decided (Q25 second PE/PD, D20 wording): annotated, not asserted.
  for (const r of results) {
    if (r.verdict === 'OBSERVE') { test.info().annotations.push({ type: 'observe (client rule open)', description: `${r.id}: ${r.what}` }); continue; }
    expect.soft(r.verdict, `${r.id} ${r.what} :: ${String(r.note).slice(0, 600)}`).toBe('PASS');
  }
  const ran = results.map(r => r.id);
  const wanted = process.env.N3_ONLY ? process.env.N3_ONLY.split(',') : ['N3-01', 'N3-02', 'N3-03', 'N3-04', 'N3-07', 'N3-08', 'N3-09'];
  for (const id of wanted) expect.soft(ran, `${id} must have run`).toContain(id);
  expect.soft(ran, 'personnel must be restored').toContain('CLEANUP');
});
