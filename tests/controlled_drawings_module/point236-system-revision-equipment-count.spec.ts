/**
 * Client point 236: "Creating a new system rev - why is the qty different?" (R00 shows 563 equipment items, the new R01 shows 645).
 * READ-ONLY. For every system of the designated project (ENV.testProject) with more than one revision, compares per revision:
 *   - the count the Equipment tab shows (API totalCount of page 1) against the rows actually returned (paged through),
 *   - the revision against the previous one: rows carried over, rows only in the new revision (Added), rows missing from the new revision (Deleted),
 *     so   count(new) = count(baseline) + added - deleted   can be shown, and an unexplained difference is flagged.
 * Run: SHD=<tmp> npx playwright test tests/controlled_drawings_module/point236-system-revision-equipment-count.spec.ts --project=chromium --workers=1
 */
import { test } from '@playwright/test';
import { apiAs, Api } from '../support/api';
import { ENV } from '../../config/env';
import { rec, saveJson } from '../support/scratch';

async function allRows(api: Api, rev: number) {
  const items: any[] = []; let total = 0; let last: any;
  for (let i = 0; i < 60; i++) {
    const q: Record<string, string | number> = { pageSize: 100 }; if (last != null) q.lastId = last;
    const r = await api.get(`/api/revisions/${rev}/equipment`, q);
    if (!r.ok || !r.body) return { total: -1, items, status: r.status };
    if (i === 0) total = r.body.totalCount ?? 0;
    items.push(...(r.body.items ?? [])); if (!r.body.hasMore) break; last = r.body.lastRevisionEquipmentId;
  }
  return { total, items, status: 200 };
}
const key = (e: any) => e.equipmentId ?? e.masterEquipmentId ?? `${e.tagNo ?? e.tagNumber}|${e.supplierIdentificationNo ?? e.supplierIdentificationNumber}|${e.revisionEquipmentId}`;

test('236 equipment counts across system revisions', { tag: ['@regression', '@client_bug', '@controlled_drawings'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const sa = await apiAs(browser, 'superAdmin');
  try {
    const sys = ((await sa.api.get(`/api/projects/${process.env.P236_PROJECT_ID ?? ENV.testProject.id}/pids`)).body as any[]) ?? [];
    const multi = sys.filter(s => (s.revisions ?? []).length > 1);
    rec('236-scope', 'OBSERVE', `project ${process.env.P236_PROJECT_ID ?? ENV.testProject.number}: ${sys.length} systems, ${multi.length} with more than one revision`);
    const out: any[] = [];
    let first = true;
    for (const s of multi) {
      const revs = [...s.revisions].sort((a: any, b: any) => a.revisionId - b.revisionId);
      const data: any[] = [];
      for (const r of revs) {
        const d = await allRows(sa.api, r.revisionId);
        if (first && d.items[0]) { rec('236-row-keys', 'OBSERVE', Object.keys(d.items[0]).join(',')); first = false; }
        data.push({ rev: r, ...d });
        rec(`236-${r.revisionNumber}`, d.total === d.items.length ? 'PASS' : 'FAIL', `${r.status}: Equipment tab count ${d.total}, rows returned ${d.items.length}${d.total === d.items.length ? '' : ' (badge and list disagree)'}`);
      }
      for (let i = 1; i < data.length; i++) {
        const base = data[i - 1], cur = data[i];
        const bk = new Map<any, number>(), ck = new Map<any, number>();
        base.items.forEach((e: any) => bk.set(key(e), (bk.get(key(e)) ?? 0) + 1));
        cur.items.forEach((e: any) => ck.set(key(e), (ck.get(key(e)) ?? 0) + 1));
        let added = 0, deleted = 0;
        for (const [k, n] of ck) added += Math.max(0, n - (bk.get(k) ?? 0));
        for (const [k, n] of bk) deleted += Math.max(0, n - (ck.get(k) ?? 0));
        const explained = base.items.length + added - deleted === cur.items.length;
        rec(`236-diff-${cur.rev.revisionNumber}`, explained ? 'PASS' : 'FAIL',
          `${base.rev.revisionNumber} (${base.rev.status}) ${base.items.length} -> ${cur.rev.revisionNumber} (${cur.rev.status}) ${cur.items.length}: added ${added}, deleted ${deleted}; baseline + added - deleted = ${base.items.length + added - deleted}`);
        out.push({ system: s.pidNumber, from: base.rev.revisionNumber, to: cur.rev.revisionNumber, fromCount: base.items.length, toCount: cur.items.length, added, deleted, fromStatus: base.rev.status, toStatus: cur.rev.status });
      }
    }
    saveJson('p236_counts', out);
  } finally { await sa.close(); }
});
