// Purchase Guidance access by role on project 2609-01 (read-only probes + one engineer write on its own fixture row).
// Spec: purchase data is internal (T3) — Super Admin / project engineer edit; client, workshop and plant-owner roles must not see or reach it.
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section E.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/access-roles.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { P, chk, verdict, ensureFixture, readRow, purchasePatch, chg } from './setup';

const READS = {
  packages: `/api/projects/${P}/po-packages`,
  pkgAccess: `/api/projects/${P}/po-packages/access`,
  milestones: `/api/projects/${P}/milestones`,
  guidance: `/api/projects/${P}/purchase-guidance`,
  options: `/api/projects/${P}/equipment/purchase/options`,
  routeCfg: `/api/route-configurator`,
};
const PURCHASE_KEYS = ['purchaseStatus', 'poNumber', 'poDate', 'actualPOPrice', 'shipFrom', 'shipTo', 'routeSummary'];

test('Purchase Guidance access by role', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const sa = await apiAs(browser, 'superAdmin'); const fx = await ensureFixture(sa.api);
  for (const [k, u] of Object.entries(READS)) chk(`ACC-SA-${k}`, (await sa.api.get(u)).status === 200, `Super Admin GET ${k} 200`);

  // engineer (project PE): edit allowed on own row, route configurator not
  if (ENV.roles.engineer?.email) {
    const en = await apiAs(browser, 'engineer');
    const acc = (await en.api.get(READS.pkgAccess)).body;
    chk('ACC-EN-01', acc?.canEdit === true, `engineer (project PE) canEdit PO packages: ${JSON.stringify(acc)}`);
    chk('ACC-EN-02', (await en.api.get(READS.milestones)).status === 200 && (await en.api.get(READS.guidance)).status === 200, `engineer reads milestones + guidance`);
    chk('ACC-EN-03', (await en.api.get(READS.routeCfg)).status === 403, `engineer blocked from Route Configurator (Super Admin only)`);
    const row = await readRow(sa.api, fx.ids[7]);
    const r = await purchasePatch(en.api, [chg(fx.ids[7], 'remarks', 'qa pg2 engineer edit', row?.remarks ?? '')], 'engineer edits own fixture row');
    chk('ACC-EN-04', r.status < 300 && (await readRow(sa.api, fx.ids[7]))?.remarks === 'qa pg2 engineer edit', `engineer saves a purchase field (${r.status})`);
    await purchasePatch(sa.api, [chg(fx.ids[7], 'remarks', null, 'qa pg2 engineer edit')], 'reset engineer edit');
    await en.page.goto(`${ENV.baseUrl}/route-configurator`); await en.page.waitForTimeout(2500);
    chk('ACC-EN-05', !en.page.url().includes('/route-configurator') || /not authori[sz]ed|access denied|403/i.test(await en.page.locator('body').innerText()), `engineer UI: /route-configurator redirected/denied (${en.page.url()})`);
    await en.close();
  } else chk('ACC-EN', 'BLOCKED', 'no engineer credentials');

  for (const role of ['clientAdmin', 'workshop', 'plantOwner', 'pd', 'external', 'affiliate'] as const) {
    if (!(ENV.roles as any)[role]?.email) { chk(`ACC-${role}`, 'BLOCKED', `no ${role} credentials in env`); continue; }
    const s = await apiAs(browser, role);
    const st: Record<string, number> = {}; for (const [k, u] of Object.entries(READS)) st[k] = (await s.api.get(u)).status;
    chk(`ACC-${role}-01`, [st.packages, st.milestones, st.guidance, st.routeCfg].every(x => x === 403 || x === 404), `${role}: packages ${st.packages}, milestones ${st.milestones}, guidance ${st.guidance}, routeCfg ${st.routeCfg} → all blocked`);
    chk(`ACC-${role}-02`, st.options === 403 || st.options === 404, `${role}: /equipment/purchase/options ${st.options} (should be blocked like the rest)`);
    const eq = await s.api.get(`/api/projects/${P}/equipment`, { pageSize: 5 });
    const leaked = eq.status === 200 ? PURCHASE_KEYS.filter(k => (eq.body?.items ?? []).some((e: any) => e[k] !== undefined && e[k] !== null)) : [];
    chk(`ACC-${role}-03`, leaked.length === 0, `${role}: equipment list ${eq.status} carries no purchase fields (${leaked.join(', ') || 'none'})`);
    const w = await s.api.write('POST', READS.packages, { supplierId: 1, shipTo: 'ProjectSite', description: 'QA PG2 must fail' }, `${role} must not create packages`);
    chk(`ACC-${role}-04`, w.status === 403 || w.status === 404, `${role}: POST package ${w.status}`);
    if (w.status < 300) { const id = w.body?.poPackageId; if (id) await sa.api.write('POST', `${READS.packages}/${id}/archive`, { reason: 'QA PG2 cleanup of a package created by a role that should be blocked' }, 'cleanup'); }
    await s.page.goto(`${ENV.baseUrl}/projects`); await s.page.waitForTimeout(2500);
    chk(`ACC-${role}-05`, (await s.page.getByText('PO Packages', { exact: true }).count()) === 0 && (await s.page.getByText('Route Configurator', { exact: true }).count()) === 0, `${role} UI: no PO Packages / Route Configurator entry`);
    await s.close();
  }
  await sa.close();
  verdict('ACC');
});
