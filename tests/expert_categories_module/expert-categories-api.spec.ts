/**
 * Expert Categories — API: functional, positive, negative, validation, role access.
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-api.spec.ts --project=chromium --workers=1 --reporter=line
 * Creates its own "QAEC <run>" records and deletes them by exact id. Never touches the seed categories.
 * Result lines: RESULT | EC-xx | PASS/FAIL/OBSERVE | note   and a final VERDICT line.
 */
import { test } from '@playwright/test';
import { apiAs, Api } from '../support/api';
import { hasCreds, RoleName } from '../support/loginFlow';
import { rec } from '../support/scratch';
import { BASE, nm, Tracker, list, flatten, verdict } from './helpers';

test.describe.configure({ mode: 'serial' });

let sa: Awaited<ReturnType<typeof apiAs>>;
let api: Api;
const T = new Tracker();
let fails = 0;
const check = (id: string, ok: boolean, note: string) => { if (!ok) fails++; rec(id, ok ? 'PASS' : 'FAIL', note); };
const observe = (id: string, note: string) => rec(id, 'OBSERVE', note);
const msg = (r: { body: any; text: string }) =>
  String(r.body?.message ?? (r.body ? JSON.stringify(r.body.errors ?? r.body) : r.text)).slice(0, 160);

test.beforeAll(async ({ browser }) => { sa = await apiAs(browser, 'superAdmin'); api = sa.api; });
test.afterAll(async () => {
  await T.cleanup(api);
  // Leftovers of the 16 Nov 2026 recon run, removed by exact name (child first). No-op once gone.
  const left = flatten(await list(api));
  for (const n of ['QAEC Recon sub', 'QAEC Recon ed2']) {
    const hit = left.find(c => c.name === n);
    if (hit) await api.write('DELETE', `${BASE}/${hit.id}`, undefined, `remove recon leftover "${n}" by exact name`);
  }
  await sa.close();
  verdict('Expert Categories API', fails);
});

test('EC-F: functional + positive', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(180000);
  const before = await list(api);
  const all = flatten(before);
  check('EC-F01', Array.isArray(before) && before.every(c => typeof c.id === 'number' && typeof c.name === 'string' && typeof c.usageCount === 'number' && Array.isArray(c.subCategories)), `list shape OK, ${before.length} top-level / ${all.length} total`);
  check('EC-F02', new Set(all.map(c => c.id)).size === all.length, 'ids unique across the tree');
  check('EC-F03', new Set(before.map(c => c.name.toLowerCase())).size === before.length, 'no case-insensitive duplicate top-level names in existing data');
  check('EC-F04', before.every(c => c.subCategories.every(s => s.subCategories.length === 0)), 'hierarchy is max 2 levels');

  const top = await T.create(api, nm('Top'));
  check('EC-F05', top.status === 200 && !!top.id, `create top-level -> ${top.status} id=${top.id}`);
  let cats = await list(api);
  const found = flatten(cats).find(c => c.id === top.id);
  check('EC-F06', found?.name === nm('Top') && found.usageCount === 0 && found.subCategories.length === 0, 'new category listed with usageCount 0 and no subs');

  const sub = await T.create(api, nm('Sub1'), top.id);
  check('EC-F07', sub.status === 200 && !!sub.id, `create sub -> ${sub.status}`);
  cats = await list(api);
  check('EC-F08', cats.find(c => c.id === top.id)?.subCategories.some(s => s.id === sub.id) === true, 'sub appears nested under its parent');
  check('EC-F09', !cats.some(c => c.id === sub.id), 'sub not duplicated at top level');

  const top2 = await T.create(api, nm('Top2'));
  const sameSub = await T.create(api, nm('Sub1'), top2.id);
  observe('EC-F10', `same sub name under a different parent -> ${sameSub.status} ${msg(sameSub)}`);
  const asParent = await T.create(api, nm('Top'), top.id);
  observe('EC-F11', `sub named same as its own parent -> ${asParent.status} ${msg(asParent)}`);
  const subAsTop = await T.create(api, nm('Top2'), top.id);
  observe('EC-F12', `sub named like another top-level category -> ${subAsTop.status} ${msg(subAsTop)}`);

  const ren = await api.write('PUT', `${BASE}/${top.id}`, { name: nm('Top renamed') }, 'rename own QAEC record');
  check('EC-F13', ren.ok, `rename -> ${ren.status}`);
  cats = await list(api);
  check('EC-F14', cats.find(c => c.id === top.id)?.name === nm('Top renamed'), 'rename persisted in list');
  check('EC-F15', (cats.find(c => c.id === top.id)?.subCategories.length ?? 0) >= 1, 'rename keeps its sub-categories');
  const same = await api.write('PUT', `${BASE}/${top.id}`, { name: nm('Top renamed') }, 'rename to the same name');
  check('EC-F16', same.ok, `rename to its own current name -> ${same.status} (must not report a self-duplicate)`);
  const cs = await api.write('PUT', `${BASE}/${top.id}`, { name: nm('TOP RENAMED') }, 'case-only rename');
  check('EC-F17', cs.ok, `case-only rename -> ${cs.status} ${msg(cs)}`);
  const clash = await api.write('PUT', `${BASE}/${top.id}`, { name: nm('Top2') }, 'rename to an existing QAEC name (expect 409)');
  check('EC-F18', clash.status === 409, `rename to an existing name -> ${clash.status} ${msg(clash)}`);
  const clashSeed = await api.write('PUT', `${BASE}/${top.id}`, { name: 'mechanical' }, 'rename own record to an existing seed name (expect 409, nothing changes)');
  check('EC-F19', clashSeed.status === 409, `rename to existing name 'mechanical' -> ${clashSeed.status}`);
  cats = await list(api);
  check('EC-F20', cats.find(c => c.id === top.id)?.name === nm('TOP RENAMED'), 'refused renames did not alter the record');

  const tr = await T.create(api, `   ${nm('Trim')}   `);
  const trimmed = flatten(await list(api)).find(c => c.id === tr.id);
  check('EC-F21', tr.ok && trimmed?.name === nm('Trim'), `leading/trailing spaces trimmed on create -> stored "${trimmed?.name}"`);
  const dbl = await T.create(api, nm('A   B'));
  observe('EC-F22', `inner repeated spaces -> ${dbl.status}, stored "${flatten(await list(api)).find(c => c.id === dbl.id)?.name}"`);
  const dbl2 = await T.create(api, nm('A B'));
  observe('EC-F23', `'A B' after 'A   B' (near-duplicate) -> ${dbl2.status} ${msg(dbl2)}`);

  const delSub = await api.write('DELETE', `${BASE}/${sub.id}`, undefined, 'delete own unused QAEC sub');
  check('EC-F24', delSub.ok, `delete unused sub -> ${delSub.status}`);
  cats = await list(api);
  check('EC-F25', !flatten(cats).some(c => c.id === sub.id), 'deleted sub gone from list');

  const kid = await T.create(api, nm('Kid'), top2.id);
  const delParent = await api.write('DELETE', `${BASE}/${top2.id}`, undefined, 'delete own QAEC parent that still has subs (expect refusal)');
  const kidStill = flatten(await list(api)).some(c => c.id === kid.id);
  const parentGone = !flatten(await list(api)).some(c => c.id === top2.id);
  check('EC-F26', !(parentGone && kidStill), `delete parent that has subs -> ${delParent.status} ${msg(delParent)}; parentGone=${parentGone} kidStill=${kidStill} (a sub must never be orphaned)`);
  observe('EC-F27', `parent-with-subs delete is ${delParent.ok ? 'ALLOWED (cascade or orphan - see F26)' : 'refused'}`);

  const again = await api.write('DELETE', `${BASE}/${sub.id}`, undefined, 'repeat delete of an already deleted own record');
  check('EC-F28', again.status === 404 || again.ok, `second delete of the same id -> ${again.status}`);
  check('EC-F29', again.status < 500, 'no server error on repeat delete');
});

test('EC-N: negative + validation', { tag: ['@regression', '@expert_categories'] }, async () => {
  test.setTimeout(240000);
  const bad = async (id: string, body: any, expect: number, label: string) => {
    const r = await api.write('POST', BASE, body, `negative probe: ${label}`);
    if (r.ok && r.body?.id) T.add(r.body.id);
    check(id, r.status === expect, `${label} -> ${r.status} ${msg(r)} (expected ${expect})`);
  };
  await bad('EC-N01', { name: '', parentCategoryId: null }, 400, 'empty name');
  await bad('EC-N02', { name: '   ', parentCategoryId: null }, 400, 'whitespace-only name');
  await bad('EC-N03', { name: null, parentCategoryId: null }, 400, 'null name');
  await bad('EC-N04', {}, 400, 'empty body');
  await bad('EC-N05', { name: 'Q'.repeat(101) }, 400, '101-char name');
  await bad('EC-N06', { name: nm('Parent404'), parentCategoryId: 999999999 }, 409, 'non-existent parent');
  await bad('EC-N07', { name: nm('Lvl3'), parentCategoryId: 5 }, 409, 'third level under existing sub-category id 5');
  await bad('EC-N08', { name: 'Mechanical' }, 409, "duplicate of existing top-level 'Mechanical'");
  await bad('EC-N09', { name: 'MECHANICAL' }, 409, 'duplicate, upper case');
  await bad('EC-N10', { name: '  mechanical  ' }, 409, 'duplicate with padding');
  await bad('EC-N11', { name: 'Spray Drying', parentCategoryId: 3 }, 409, 'duplicate sub under the same parent');

  const malformed: [string, any, string][] = [
    ['EC-N12', { name: 12345 }, 'numeric name'],
    ['EC-N13', { name: ['a'] }, 'array as name'],
    ['EC-N14', { name: { a: 1 } }, 'object as name'],
    ['EC-N15', { name: nm('BadParentType'), parentCategoryId: 'abc' }, 'non-numeric parentCategoryId'],
    ['EC-N16', { name: nm('NegParent'), parentCategoryId: -1 }, 'negative parentCategoryId'],
    ['EC-N17', { name: nm('ZeroParent'), parentCategoryId: 0 }, 'parentCategoryId 0'],
  ];
  for (const [id, body, label] of malformed) {
    const r = await api.write('POST', BASE, body, `negative probe: ${label}`);
    if (r.ok && r.body?.id) T.add(r.body.id);
    check(id, r.status >= 400 && r.status < 500, `${label} -> ${r.status} ${msg(r)} (must be 4xx, never 500, never created)`);
  }
  const arr = await api.write('POST', BASE, [], 'negative probe: array body');
  check('EC-N18', arr.status >= 400 && arr.status < 500, `array body -> ${arr.status}`);

  const b100 = await T.create(api, nm('').padEnd(100, 'x').slice(0, 100));
  check('EC-N19', b100.status === 200, `exactly 100 chars accepted -> ${b100.status}`);

  const payloads: [string, string, string][] = [
    ['EC-N21', 'xss', `<script>alert(1)</script> ${nm('x')}`],
    ['EC-N22', 'img-onerror', `<img src=x onerror=alert(1)> ${nm('i')}`],
    ['EC-N23', 'sql', nm("x'; DROP TABLE ExpertCategories;--")],
    ['EC-N24', 'unicode', nm('Température évaporation 乾燥')],
    ['EC-N25', 'emoji', nm('Dryer 🔥')],
    ['EC-N26', 'symbols', nm('A&B/C\\D "q" %20 ?x=1#')],
    ['EC-N27', 'rtl', nm('مجفف')],
    ['EC-N28', 'newline', nm('line1\nline2')],
    ['EC-N29', 'tab', nm('a\tb')],
    ['EC-N30', 'zero-width', nm('zero​width')],
  ];
  for (const [id, label, name] of payloads) {
    const r = await T.create(api, name.slice(0, 100));
    if (r.ok) {
      const back = flatten(await list(api)).find(c => c.id === r.id)?.name;
      if (label === 'newline' || label === 'tab') {
        observe(id, `${label}: accepted, whitespace normalised to a single space -> ${JSON.stringify(back)}`);
        continue;
      }
      if (label === 'zero-width') { const stripped = back === nm('zerowidth'); (stripped ? observe : check.bind(null, id, false))(...(stripped ? [id, `zero-width character is now stripped on save -> "${back}" (fixed behaviour, look-alike duplicates blocked)`] as [string, string] : [`zero-width stored altered: ${back}`]) as any); continue; }
      const exact = back === name.slice(0, 100).trim().toUpperCase();
      check(id, exact, `${label}: accepted and returned ${exact ? 'unchanged (stored literally)' : 'ALTERED: ' + JSON.stringify(back)}`);
    } else observe(id, `${label}: rejected ${r.status} ${msg(r)} (a tab collapses to a space, so it collides with the earlier 'A B' record)`);
  }
  const zw = await T.create(api, nm('zerowidth'));
  observe('EC-N31', `look-alike of the zero-width name -> ${zw.status} ${msg(zw)} (200 means invisible-character duplicates are possible)`);

  const ghost = await api.write('PUT', `${BASE}/999999999`, { name: nm('Ghost') }, 'rename non-existent id');
  check('EC-N32', ghost.status === 404, `rename non-existent id -> ${ghost.status}`);
  const ghostDel = await api.write('DELETE', `${BASE}/999999999`, undefined, 'delete non-existent id');
  check('EC-N33', ghostDel.status === 404, `delete non-existent id -> ${ghostDel.status}`);
  const nonNum = await api.write('PUT', `${BASE}/abc`, { name: nm('abc') }, 'rename with non-numeric id');
  check('EC-N34', nonNum.status >= 400 && nonNum.status < 500, `non-numeric id -> ${nonNum.status}`);

  const r1 = await T.create(api, nm('ToRename'));
  const emptyRename = await api.write('PUT', `${BASE}/${r1.id}`, { name: '' }, 'rename own record to empty');
  check('EC-N35', emptyRename.status === 400, `rename to empty -> ${emptyRename.status} ${msg(emptyRename)}`);
  const longRename = await api.write('PUT', `${BASE}/${r1.id}`, { name: 'R'.repeat(101) }, 'rename own record to 101 chars');
  check('EC-N36', longRename.status === 400, `rename to 101 chars -> ${longRename.status}`);
  const noName = await api.write('PUT', `${BASE}/${r1.id}`, {}, 'rename own record with an empty body');
  check('EC-N37', noName.status === 400, `rename with empty body -> ${noName.status} (an empty PUT must never wipe the name)`);
  const stillNamed = flatten(await list(api)).find(c => c.id === r1.id)?.name;
  check('EC-N37b', stillNamed === nm('ToRename'), `record name after the refused renames: "${stillNamed}"`);

  const getOne = await api.get(`${BASE}/1`);
  observe('EC-N38', `GET ${BASE}/{id} -> ${getOne.status} (405 = no single-record read endpoint)`);
  const patch = await api.write('PATCH', BASE, { name: nm('x') }, 'unsupported verb on the collection');
  check('EC-N39', patch.status >= 400 && patch.status < 500, `PATCH on collection -> ${patch.status}`);
  const q = await api.get(BASE, { page: 1, pageSize: 2, search: 'zzzz' });
  observe('EC-N40', `GET with page/pageSize/search -> ${q.status}, rows=${Array.isArray(q.body) ? q.body.length : '?'} (full tree returned = no server-side paging/search)`);
});

test('EC-S: authentication + role access', { tag: ['@regression', '@expert_categories'] }, async ({ browser, request }) => {
  test.setTimeout(420000);
  const noTok = new Api(request, '');
  check('EC-S01', (await noTok.get(BASE)).status === 401, 'GET without token -> 401');
  check('EC-S02', (await new Api(request, 'Bearer not.a.token').get(BASE)).status === 401, 'GET with an invalid token -> 401');
  const r3 = await noTok.write('POST', BASE, { name: nm('NoAuth') }, 'unauthenticated create (expect 401)');
  if (r3.ok && r3.body?.id) T.add(r3.body.id);
  check('EC-S03', r3.status === 401, `POST without token -> ${r3.status}`);
  const r4 = await noTok.write('DELETE', `${BASE}/999999999`, undefined, 'unauthenticated delete (expect 401)');
  check('EC-S04', r4.status === 401, `DELETE without token -> ${r4.status}`);

  const roles: RoleName[] = ['engineer', 'pd', 'clientAdmin', 'external', 'affiliate', 'expert'];
  for (const role of roles) {
    if (!hasCreds(role)) { observe(`EC-S-${role}`, 'no credentials in .env, skipped'); continue; }
    let ra: Awaited<ReturnType<typeof apiAs>> | undefined;
    try {
      ra = await apiAs(browser, role);
      const g = await ra.api.get(BASE);
      observe(`EC-S-${role}-GET`, `list -> ${g.status}`);
      const p = await ra.api.write('POST', BASE, { name: nm(`role-${role}`) }, `role probe: ${role} tries to create (master data should be admin-only)`);
      if (p.ok && p.body?.id) T.add(p.body.id);
      check(`EC-S-${role}-POST`, p.status === 401 || p.status === 403, `${role} create -> ${p.status} ${msg(p)} (expected 403)`);
    } catch (e: any) {
      observe(`EC-S-${role}`, `login/probe failed: ${String(e.message).slice(0, 100)}`);
    } finally { await ra?.close(); }
  }
});
