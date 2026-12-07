// Ticket Settings (API): read for all roles, write only Super Admin, category rules. Statuses are fixed in this build.
// Cases: TKT-SET-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Writes: only categories named "QA TKT ..." which are added and removed again. Non-admin write checks send the list UNCHANGED.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-settings-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test } from '@playwright/test';
import { rec } from '../support/scratch';
import { T, base, create, detail, patch, listAll, closeMine, apiSessions, bad, expect, finish, Sess, PID } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: Sess, eng: Sess, cli: Sess, ext: Sess | undefined;
let original: any[] = [];
const cats = async () => (await sa.api.get('/api/ticket-settings/categories')).body as any[];
const put = (items: any[]) => sa.api.write('PUT', '/api/ticket-settings/categories', { items }, 'QA TKT settings test (restored in afterAll)');
const strip = (l: any[]) => l.map(c => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  const s = await apiSessions(browser, ['superAdmin', 'engineer', 'clientAdmin', 'external']);
  sa = s.superAdmin!; eng = s.engineer!; cli = s.clientAdmin!; ext = s.external;
  original = await cats();
});
test.afterAll(async () => {
  // move any QA ticket off a QA category, then drop the QA categories (never touches the real ones)
  try {
    const live = await cats(); const junk = live.filter(c => /^QA TKT/.test(c.name));
    if (junk.length) {
      for (const t of (await listAll(sa)).filter(t => junk.some(j => j.id === t.categoryId))) await patch(sa, t.ticketCode, { categoryId: original[0].id });
      await put(strip(live.filter(c => !/^QA TKT/.test(c.name))));
    }
  } catch { /* best effort */ }
  await closeMine(sa);
  for (const s of [sa, eng, cli, ext]) await s?.close();
});

test.describe('Ticket Settings (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-SET-02 statuses and categories readable by every role; statuses are In Progress / Awaiting Response (automatic) / Closed', { tag: '@smoke' }, async () => {
    for (const who of [sa, eng, cli, ext].filter(Boolean) as Sess[]) {
      expect((await who.api.get('/api/ticket-settings/categories')).status, who.role).toBe(200);
      expect((await who.api.get('/api/ticket-settings/statuses')).status, who.role).toBe(200);
    }
    const st = (await sa.api.get('/api/ticket-settings/statuses')).body as any[];
    expect(st.map(s => s.name)).toEqual(['In Progress', 'Awaiting Response', 'Closed']);
    expect(st.find(s => s.name === 'Awaiting Response').isAutomatic).toBe(true);
    expect(st.find(s => s.name === 'Closed').isClosed).toBe(true);
  });

  test('TKT-SET-03 non-admin roles cannot write categories (list sent UNCHANGED)', { tag: '@smoke' }, async () => {
    const same = strip(original);
    for (const who of [eng, cli, ext].filter(Boolean) as Sess[]) {
      const w = await who.api.write('PUT', '/api/ticket-settings/categories', { items: same }, `security: ${who.role} PUT with the unchanged list`);
      expect(w.status, `${who.role} may edit ticket settings: ${w.status}`).toBeGreaterThanOrEqual(400);
    }
    expect(await cats()).toEqual(original);
  });

  test('TKT-SET-04 add, use, rename, reorder a category; new category selectable on create', async () => {
    const name = T('cat');
    const add = await put([...strip(original), { name, sortOrder: original.length + 1 }]);
    expect(add.status, add.text).toBeLessThan(300);
    const mine = (await cats()).find(c => c.name === name); expect(mine, 'new category missing').toBeTruthy();
    const t = await create(sa, base('uses new category', { categoryId: mine.id })); expect(t.status, t.text).toBe(200);
    expect((await detail(sa, t.body.ticketCode)).body.category).toBe(name);
    const renamed = T('cat renamed');
    expect((await put(strip(await cats()).map(c => c.id === mine.id ? { ...c, name: renamed } : c))).status).toBeLessThan(300);
    expect((await detail(sa, t.body.ticketCode)).body.category, 'ticket does not show the renamed category').toBe(renamed);
    const live = strip(await cats()); const first = live[0];
    expect((await put([...live.slice(1), { ...first, sortOrder: 99 }])).status).toBeLessThan(300);
    expect((await cats())[0].id, 'order not applied').not.toBe(first.id);
    await put(strip(await cats()).sort((a, b) => original.findIndex(o => o.id === a.id) - original.findIndex(o => o.id === b.id)).map((c, i) => ({ ...c, sortOrder: i + 1 })));
  });

  test('TKT-SET-05 invalid names refused: duplicate (any case), empty, spaces, 200 chars, HTML', async () => {
    const k = strip(await cats()); const seen: string[] = [];
    for (const [label, nm] of [['duplicate', original[0].name.toUpperCase()], ['empty', ''], ['spaces', '   '], ['200 chars', 'x'.repeat(200)], ['html', '<img src=x onerror=alert(1)>']] as const) {
      const r = await put([...k, { name: nm, sortOrder: 99 }]); seen.push(`${label}=${r.status}`);
      expect(r.status, `${label} -> ${r.text.slice(0, 100)}`).toBeLessThan(500);
      expect(r.ok, `${label} name accepted`).toBe(false);
      if (r.ok) await put(k);
    }
    rec('SET-05', 'OBSERVE', seen.join(' | '));
  });

  test('TKT-SET-06 a category in use cannot be deleted (409) and the ticket keeps it', async () => {
    const live = await cats(); const mine = live.find(c => /^QA TKT/.test(c.name)); expect(mine, 'QA category from SET-04').toBeTruthy();
    const t = await create(sa, base('in use', { categoryId: mine.id }));
    const r = await put(strip(live.filter(c => c.id !== mine.id)));
    rec('SET-06', 'OBSERVE', `delete in use -> ${r.status} ${r.text.slice(0, 140)}`);
    expect(bad(r.status), 'category in use was deleted').toBe(true);
    expect((await detail(sa, t.body.ticketCode)).body.category).toBeTruthy();
    await patch(sa, t.ticketCode ?? t.body.ticketCode, { categoryId: original[0].id });
  });

  test('TKT-SET-07/09 statuses are not editable through the settings endpoint', async () => {
    const st = (await sa.api.get('/api/ticket-settings/statuses')).body;
    const r = await sa.api.write('PUT', '/api/ticket-settings/statuses', { items: st }, 'negative: statuses are fixed (same list)');
    rec('SET-07', 'OBSERVE', `PUT statuses with the unchanged list -> ${r.status}`);
    expect((await sa.api.get('/api/ticket-settings/statuses')).body).toEqual(st);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void PID;
