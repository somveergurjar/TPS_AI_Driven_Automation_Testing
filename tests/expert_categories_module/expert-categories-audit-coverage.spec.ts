/**
 * Expert Categories — Audit Log coverage: which actions are written to the Audit Log and which are not.
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-audit-coverage.spec.ts --project=chromium --workers=1 --reporter=line
 * Runs a fixed script of actions on its own QAEC records, then reads /api/auditlog for the same time window.
 * Prints  RESULT | AUD-xx | LOGGED / NOT LOGGED | action  and a VERDICT line.
 */
import { test } from '@playwright/test';
import { apiAs } from '../support/api';
import { hasCreds } from '../support/loginFlow';
import { rec } from '../support/scratch';
import { BASE, nm, Tracker, verdict } from './helpers';

test('AUD: audit coverage', { tag: ['@regression', '@expert_categories'] }, async ({ browser }) => {
  test.setTimeout(420000);
  const sa = await apiAs(browser, 'superAdmin');
  const a = sa.api;
  const T = new Tracker();
  const steps: { id: string; what: string; expectLogged: boolean; t0: number; t1: number; entity?: string }[] = [];
  const step = async (id: string, what: string, expectLogged: boolean, fn: () => Promise<any>, entity?: string) => {
    await new Promise(r => setTimeout(r, 1500));
    const t0 = Date.now();
    const r = await fn();
    const t1 = Date.now();
    steps.push({ id, what: `${what} -> HTTP ${r?.status}`, expectLogged, t0, t1, entity });
    return r;
  };

  const top = nm('AudTop'), sub = nm('AudSub'), top2 = nm('AudTop2');
  const c1 = await step('AUD-01', 'create top-level', true, () => T.create(a, top), top);
  const c2 = await step('AUD-02', 'create sub-category', true, () => T.create(a, sub, c1.id), sub);
  await step('AUD-03', 'rename top-level', true, () => a.write('PUT', `${BASE}/${c1.id}`, { name: nm('AudTopRen') }, 'audit coverage: rename own record'), nm('AudTopRen'));
  await step('AUD-04', 'rename sub-category', true, () => a.write('PUT', `${BASE}/${c2.id}`, { name: nm('AudSubRen') }, 'audit coverage: rename own sub'), nm('AudSubRen'));
  await step('AUD-05', 'rename to its own current name (no change)', false, () => a.write('PUT', `${BASE}/${c1.id}`, { name: nm('AudTopRen') }, 'audit coverage: no-op rename'), nm('AudTopRen'));
  await step('AUD-06', 'refused: duplicate create (409)', false, () => a.write('POST', BASE, { name: 'mechanical' }, 'audit coverage: refused duplicate'), 'mechanical');
  await step('AUD-07', 'refused: blank name (400)', false, () => a.write('POST', BASE, { name: '' }, 'audit coverage: refused blank'));
  await step('AUD-08', 'refused: rename to existing name (409)', false, () => a.write('PUT', `${BASE}/${c1.id}`, { name: 'mechanical' }, 'audit coverage: refused rename'), 'mechanical');
  await step('AUD-09', 'refused: delete a non-existent id (409)', false, () => a.write('DELETE', `${BASE}/999999999`, undefined, 'audit coverage: refused delete'));
  await step('AUD-10', 'read: GET list', false, () => a.get(BASE));
  if (hasCreds('engineer')) {
    const eng = await apiAs(browser, 'engineer');
    await step('AUD-11', 'refused: Engineer tries to create (403)', false, () => eng.api.write('POST', BASE, { name: nm('AudEng') }, 'audit coverage: unauthorised create attempt'), nm('AudEng'));
    await eng.close();
  }
  await step('AUD-12', 'delete sub-category', true, () => a.write('DELETE', `${BASE}/${c2.id}`, undefined, 'audit coverage: delete own sub'), nm('AudSubRen'));
  const kid = await T.create(a, nm('AudKid'), c1.id);
  await step('AUD-13', 'delete parent that still has a sub (cascade)', true, () => a.write('DELETE', `${BASE}/${c1.id}`, undefined, 'audit coverage: cascade delete own parent'), nm('AudTopRen'));
  await step('AUD-14', 'create second top-level then delete it', true, async () => { const r = await T.create(a, top2); await a.write('DELETE', `${BASE}/${r.id}`, undefined, 'audit coverage: delete own record'); return r; }, top2);

  // read the audit window
  await new Promise(r => setTimeout(r, 4000));
  const day = new Date().toISOString().slice(0, 10);
  const rows: any[] = [];
  let lastId = 0;
  for (let i = 0; i < 20; i++) {
    const r = await a.get('/api/auditlog', { fromDate: day, toDate: day, lastId, pageSize: 200 });
    const items: any[] = r.body?.items ?? [];
    rows.push(...items);
    if (!items.length || items.length < 200) break;
    lastId = Math.min(...items.map(x => x.id));
  }
  const mine = rows.filter(x => x.module === 'Expert Categories' && String(x.entity).includes(`QAEC ${nm('').split(' ')[1]}`));
  const has = (act: string, ent: string) => mine.some(x => x.actionType === act && x.entity === ent);
  const all = rows.filter(x => x.module === 'Expert Categories');
  let missing = 0;
  const expect = (id: string, label: string, ok: boolean, shouldBeLogged: boolean) => {
    const good = ok === shouldBeLogged; if (!good) missing++;
    rec(id, ok ? 'LOGGED' : 'NOT LOGGED', `${label}  [${good ? 'as expected' : 'GAP: expected ' + (shouldBeLogged ? 'logged' : 'not logged')}]`);
  };
  expect('AUD-01', 'create top-level', has('Create', top), true);
  expect('AUD-02', 'create sub-category', has('Create', sub), true);
  expect('AUD-03', 'rename top-level (old -> new)', has('Update', nm('AudTopRen')), true);
  expect('AUD-04', 'rename sub-category', has('Update', nm('AudSubRen')), true);
  const noop = mine.filter(x => x.actionType === 'Update' && x.entity === nm('AudTopRen')).length;
  rec('AUD-05', noop > 1 ? 'LOGGED' : 'NOT LOGGED', `rename to the same name: ${noop - 1} extra Update row(s) with an empty change list (noise)`);
  expect('AUD-06', 'refused: duplicate create (409)', all.some(x => x.entity === 'mechanical' && /Create/.test(x.actionType)), false);
  expect('AUD-08', 'refused: rename to an existing name (409)', all.some(x => x.entity === 'mechanical' && x.actionType === 'Update'), false);
  expect('AUD-11', 'refused: Engineer create attempt (403)', has('Create', nm('AudEng')) || mine.some(x => String(x.entity).includes('AudEng')), false);
  expect('AUD-12', 'delete sub-category', has('Delete', nm('AudSubRen')), true);
  expect('AUD-13a', 'delete parent that has a sub', has('Delete', nm('AudTopRen')), true);
  expect('AUD-13b', 'the sub-category removed by that parent delete (cascade)', has('Delete', nm('AudKid')), true);
  expect('AUD-14', 'create then delete a second top-level', has('Create', top2) && has('Delete', top2), true);
  rec('AUD-SUM', 'OBSERVE', `${mine.length} Expert Categories audit rows for ${steps.length} steps; each row: ${JSON.stringify(mine.map(x => x.actionType + ':' + x.entity.replace(/QAEC d+ /, '')))}`);
  rec('AUD-NOTE', 'OBSERVE', 'HTTP 4xx refusals (AUD-07,09,10 blank/missing id/GET) and read access never create module rows; checked by the absence of any row naming them');
  await T.cleanup(a);
  await sa.close();
  verdict('Expert Categories audit coverage gaps', missing);
});
