// Who may change project personnel? PUT /api/projects/43/personnel with a NO-CHANGE payload (current PE and PD) from every role.
// Client rule D13/D16: only Super Admin. A no-change payload means nothing can break even if a role is wrongly allowed.
import { test } from '@playwright/test';
import fs from 'fs';
import { API, RoleKey, openRoleSession, authHeaders } from './helpers';
const OUT = process.env.SHD || '.';
test('CD personnel API access control', async ({ browser, request }) => {
  test.setTimeout(900_000);
  const out: Array<Record<string, unknown>> = [];
  const roles: RoleKey[] = ['superAdmin', 'engineer', 'pd', 'affiliate', 'clientAdmin', 'epc'];
  const toks: Partial<Record<RoleKey, string>> = {}; const ctxs: Array<() => Promise<void>> = [];
  for (const r of roles) { const s = await openRoleSession(browser, r); toks[r] = s.token; ctxs.push(() => s.context.close()); }
  const cur = await (await request.get(`${API}/api/projects/43/personnel`, { headers: authHeaders(toks.superAdmin!) })).json() as any;
  const body = { projectEngineerIds: (cur.projectEngineers || []).map((e: any) => e.userId), projectDirectorId: cur.projectDirector?.userId ?? null, reason: 'NTF access test, no change' };
  console.log('NTF6 | payload', JSON.stringify(body));
  for (const r of roles) {
    const get = await request.get(`${API}/api/projects/43/personnel`, { headers: authHeaders(toks[r]!) });
    out.push({ role: r, op: 'GET personnel', status: get.status() });
    if (r === 'superAdmin') continue;
    const put = await request.put(`${API}/api/projects/43/personnel`, { headers: authHeaders(toks[r]!), data: body });
    out.push({ role: r, op: 'PUT personnel (no-change payload)', status: put.status(), body: (await put.text()).slice(0, 120) });
  }
  const anon = await request.put(`${API}/api/projects/43/personnel`, { data: body });
  out.push({ role: 'anonymous', op: 'PUT personnel', status: anon.status() });
  const after = await (await request.get(`${API}/api/projects/43/personnel`, { headers: authHeaders(toks.superAdmin!) })).json() as any;
  out.push({ role: 'check', op: 'personnel unchanged', same: JSON.stringify(after) === JSON.stringify(cur) });
  for (const o of out) console.log('NTF6 | ' + JSON.stringify(o));
  fs.writeFileSync(`${OUT}/cd_n3_access.json`, JSON.stringify(out, null, 2));
  for (const c of ctxs) await c().catch(() => {});
});
