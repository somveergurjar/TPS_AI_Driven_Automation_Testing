// Gap-closing API cases from the 07 Dec 2026 staging run (★ rows in TICKET_MANAGEMENT_MASTER_TEST_CASES.md):
// close / reactivate role matrix and resulting status, edited comment flag and the 15-minute edit window on the server,
// notification counters, read state and event matrix, 429 on repeated polling, open questions, STEP upload, central Audit Log.
// Cases: TKT-STA-13/14, ASG-09, CMT-24 (server side), CMT-25, NOT-14/17/18, OQ-01/02/04/05/07, ATT-17, AUD-10/11
// Roles: Super Admin + one client-side reporter (Plant Owner when configured, else Client Admin). Works on dev (2609-01) and,
// with BASE_URL / API_URL / TEST_PROJECT_* set, on staging. TKT_REALISTIC=1 uses plant-style titles instead of "QA TKT ..."
// (use it on shared/staging projects). TKT_WAIT_EDIT=1 also runs the 16-minute edit-window expiry check.
// Writes only on tickets this run created; each is closed again in afterAll.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-gaps2-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=1800000
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { hasCreds, RoleName } from '../support/loginFlow';
import { rec } from '../support/scratch';
import { PID, RUN, T, made, detail, comment, patch, closeMine, apiSessions, bad, expect, check, observe, finish, Sess } from './helpers';

test.describe.configure({ mode: 'serial' });
const REAL = process.env.TKT_REALISTIC === '1';
const title = (real: string, qa: string) => (REAL ? `${real} (ref ${RUN})` : T(qa));
let sa: Sess, cl: Sess; let clRole: RoleName = 'plantOwner';
let saId = 0, clId = 0, catId = 1, closedId = 5;
let main = '';      // External ticket reported by the client side, SA assigned
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const STEP = Buffer.from("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('SV-230 valve body'),'2;1');\nFILE_NAME('SV-230_Body.step','2026-12-07',(''),(''),'','','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n");
const upload = (who: Sess, code: string, name: string, buffer: Buffer, mimeType: string) =>
  who.request.post(`${ENV.apiUrl}/api/tickets/${code}/attachments`, { headers: { authorization: who.token }, multipart: { files: { name, mimeType, buffer } } });
const mention = (id: number, name: string, text: string) => `<p><span data-type="mention" data-id="${id}">@${name}</span> ${text}</p>`;
const mk = async (who: Sess, real: string, qa: string, extra: any = {}) => {
  const r = await who.api.write('POST', `/api/tickets/projects/${PID}`, { title: title(real, qa), categoryId: catId, priority: 'Medium', isInternal: false, ...extra }, 'QA TKT create ticket for gap cases');
  if (r.body?.ticketCode) made.push(r.body.ticketCode);
  return r;
};
const status = async (who: Sess, code: string) => { const d = (await detail(who, code)).body; return { name: String(d?.status?.name ?? d?.status ?? ''), closed: !!d?.statusIsClosed, d }; }; // status is a string on staging, an object on older builds
/** Bell API differs per build: /api/notifications/* (staging) or /api/tickets/my/updates/* (dev). */
async function bell(who: Sess) {
  for (const [list, count] of [['/api/notifications', '/api/notifications/unread-count'], ['/api/tickets/my/updates', '/api/tickets/my/updates/unread-count']]) {
    const c = await who.api.get(count);
    if (c.ok) {
      const items = ((await who.api.get(list, { pageSize: 100 })).body?.items ?? []) as any[];
      return { count: Number(c.body?.count ?? c.body?.unreadCount ?? c.body ?? 0), items, list };
    }
  }
  return { count: NaN, items: [] as any[], list: '' };
}
/** Reopen with a plant-style reason (body key reasonHtml, see F-TKT-06). */
const reopen = async (who: Sess, code: string, why: string) => {
  const r = await who.api.write('POST', `/api/tickets/${code}/reopen`, { reasonHtml: '<p>The question came up again during shutdown planning, please review.</p>' }, why);
  return { ...r, key: 'reasonHtml' };
};
/** The create-comment response carries no id on staging: find the newest comment with this text. */
const idOf = async (who: Sess, code: string, text: string) => Math.max(0, ...(((await detail(who, code)).body?.comments ?? []) as any[]).filter(c => String(c.body ?? c.bodyHtml ?? '').includes(text)).map(c => Number(c.id)));
const of = (items: any[], code: string) => items.filter(i => JSON.stringify(i).includes(code));

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  if (!hasCreds('plantOwner')) clRole = 'clientAdmin';
  const s = await apiSessions(browser, ['superAdmin', clRole]);
  sa = s.superAdmin!; cl = s[clRole]!;
  const cats = ((await sa.api.get('/api/ticket-settings/categories')).body ?? []) as any[];
  catId = cats.find(c => /technical/i.test(c.name))?.id ?? cats[0]?.id ?? 1;
  const sts = ((await sa.api.get('/api/ticket-settings/statuses')).body ?? []) as any[];
  closedId = sts.find(x => x.isClosed)?.id ?? 5;
  const r = await mk(cl, 'Cooling tower pump P-305: high vibration on NDE bearing', 'gaps2 main');
  main = r.body?.ticketCode;
  clId = (await detail(cl, main)).body?.reporter?.id ?? 0;
  await comment(sa, main, '<p>Noted. Please share the last vibration readings (mm/s) for the NDE bearing.</p>');
  saId = ((await detail(sa, main)).body?.comments ?? []).find((c: any) => String(c.body ?? '').includes('last vibration readings'))?.author?.id ?? 0;
  observe('SETUP', `client role ${clRole} id ${clId}, SA id ${saId}, ticket ${main}, category ${catId}, closed status ${closedId}`);
});
test.afterAll(async () => { await closeMine(sa); await sa?.close(); await cl?.close(); });

test.describe('Staging gap cases (API)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-STA-13/14 close / reactivate matrix: reporter, Super Admin; status after reactivate is In Progress', { tag: '@smoke' }, async () => {
    const code = (await mk(cl, 'Heat exchanger E-112: gasket replacement approval', 'gaps2 matrix')).body.ticketCode;
    await comment(sa, code, '<p>Gasket spec EPDM 3 mm is approved, please go ahead at the next stop.</p>');
    const clClose = await patch(cl, code, { statusId: closedId });
    const afterCl = await status(sa, code);
    observe('STA-13', `${clRole} PATCH close: ${clClose.status}, closed now ${afterCl.closed}`);
    if (!afterCl.closed) { const saClose = await patch(sa, code, { statusId: closedId }); expect(saClose.status, 'Super Admin closes').toBeLessThan(300); }
    const clReopen = await reopen(cl, code, 'QA TKT reporter reactivates');
    const afterRe = await status(sa, code);
    observe('STA-13', `${clRole} reopen: ${clReopen.status} (key ${clReopen.key}), status now "${afterRe.name}"`);
    check('STA-13', (clClose.status < 300) === (clReopen.status < 300), `reporter close ${clClose.status}, reactivate ${clReopen.status}: not symmetric (Q3)`);
    observe('STA-13', `API lets the reporter close: ${clClose.status < 300} (the UI spec checks whether a Close button is offered)`);
    if (clReopen.status < 300) check('STA-14', /in progress/i.test(afterRe.name), `after reactivate the status is "${afterRe.name}" (dialog promises In Progress)`);
  });

  test('TKT-ASG-09 removing assignees notifies them and the activity names them', async () => {
    const code = (await mk(sa, 'Dosing skid DS-02: confirm PLC tag list for FT-221', 'gaps2 unassign')).body.ticketCode;
    const put = (ids: number[], why: string) => sa.api.write('PUT', `/api/tickets/${code}/assignees`, { assigneeUserIds: ids }, why);
    const add = await put([saId, clId], 'QA TKT assign reporter for unassign check');
    const before = of((await bell(cl)).items, code).length;
    const rem = await put([saId], 'QA TKT remove reporter from assignees');
    const d = (await detail(sa, code)).body;
    observe('ASG-09', `PUT assignees add ${add.status}, remove ${rem.status}; assignees now ${JSON.stringify((d?.assignees ?? []).map((a: any) => a.id))}`);
    if (add.status < 300 && rem.status < 300) {
      await new Promise(res => setTimeout(res, 3000));
      const after = of((await bell(cl)).items, code);
      check('ASG-09', after.length > before, `removed assignee notified: ${after.length > before} (entries for the ticket: ${after.map(i => i.type).join(',') || 'none'})`);
      check('ASG-09', /removed/i.test(JSON.stringify(d?.activity ?? [])), 'activity has a "removed" row');
    } else observe('ASG-09', `assignee change refused (${add.text.slice(0, 120)}): check by hand`);
  });

  test('TKT-CMT-25 an edited comment carries editedAt for the other party; TKT-CMT-24 server refuses edits after 15 minutes', async () => {
    await comment(sa, main, '<p>Vibration limit for this pump is 7.1 mm/s (ISO 10816 class II).</p>');
    const id = await idOf(sa, main, '7.1 mm/s');
    const e = await sa.api.write('PUT', `/api/tickets/${main}/comments/${id}`, { bodyHtml: '<p>Vibration limit for this pump is 4.5 mm/s (ISO 10816 class II, rigid).</p>' }, 'QA TKT edit own comment');
    check('CMT-25', e.status < 300, `edit own comment just posted: ${e.status} ${e.text.slice(0, 120)}`);
    const seen = ((await detail(cl, main)).body?.comments ?? []).find((x: any) => x.id === id);
    check('CMT-25', !!seen?.editedAt, `client view of the edited comment: editedAt=${seen?.editedAt}`);
    if (process.env.TKT_WAIT_EDIT !== '1') { observe('CMT-24', 'expiry not run (set TKT_WAIT_EDIT=1 to wait 16 minutes)'); return; }
    test.setTimeout(1_500_000);
    await new Promise(res => setTimeout(res, 16 * 60_000));
    const late = await sa.api.write('PUT', `/api/tickets/${main}/comments/${id}`, { bodyHtml: '<p>Vibration limit for this pump is 4.5 mm/s.</p>' }, 'negative: edit after the 15-minute window');
    const lateDel = await sa.api.write('DELETE', `/api/tickets/${main}/comments/${id}`, undefined, 'negative: delete after the 15-minute window');
    check('CMT-24', bad(late.status) && bad(lateDel.status), `after 16 min edit ${late.status}, delete ${lateDel.status} (expected 4xx)`);
  });

  test('TKT-NOT-14/18 bell counters agree with the ticket unread counters; 10 quick polls never answer 429', async () => {
    await comment(sa, main, '<p>Also confirm the coupling alignment was checked after the last overhaul.</p>');
    await new Promise(res => setTimeout(res, 2500));
    const b = await bell(cl);
    const tot = await cl.api.get('/api/tickets/unread-total');
    const list = ((await cl.api.get(`/api/tickets/projects/${PID}`, { pageSize: 500 })).body?.items ?? []) as any[];
    const listUnread = list.reduce((n, t) => n + (Number(t.unreadCount) || 0), 0);
    const total = Number(tot.body?.count ?? tot.body?.total ?? tot.body ?? NaN);
    observe('NOT-14', `bell ${b.count} (${b.list}), tickets/unread-total ${tot.status}:${tot.text.slice(0, 60)}, list unread sum ${listUnread}`);
    if (tot.ok) check('NOT-14', total === listUnread, `tickets/unread-total ${total} vs list unread ${listUnread}`);
    const codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await cl.api.get('/api/tickets/unread-total')).status);
    check('NOT-18', !codes.includes(429), `10 polls: ${codes.join(',')}`);
  });

  test('TKT-NOT-17 event matrix: which ticket events reach the reporter\'s bell', async () => {
    const code = (await mk(cl, 'Chiller CH-01 tie-in: confirm nozzle orientation on GA', 'gaps2 events')).body.ticketCode;
    const seen = async (label: string, fn: () => Promise<any>) => {
      const n0 = of((await bell(cl)).items, code).length;
      await fn(); await new Promise(res => setTimeout(res, 2500));
      const items = of((await bell(cl)).items, code);
      const got = items.length > n0;
      rec('NOT-17', got ? 'PASS' : 'OBSERVE', `${label}: ${got ? items[0]?.type ?? 'entry' : 'no entry'}`);
      return got;
    };
    const reply = await seen('reply', () => comment(sa, code, '<p>N3 nozzle faces north-east, see GA rev B section C-C.</p>'));
    const ment = await seen('mention', () => comment(sa, code, mention(clId, 'reporter', 'can you confirm the flange rating is PN16?'), { mentionUserIds: [clId] }));
    await seen('description edit', () => sa.api.write('PUT', `/api/tickets/${code}/description`, { descriptionHtml: '<p>Confirm nozzle N3 orientation and flange rating on the CH-01 GA.</p>' }, 'QA TKT description edit'));
    await seen('attachment only', () => upload(sa, code, 'CH-01_GA_RevB_markup.png', PNG, 'image/png'));
    const close = await seen('close', () => patch(sa, code, { statusId: closedId }));
    await seen('reply on closed', () => comment(sa, code, '<p>Closing note: orientation confirmed on site.</p>'));
    const re = await seen('reopen', () => reopen(sa, code, 'QA TKT reopen for event matrix'));
    check('NOT-17', reply && ment && close && re, `required by R16: reply ${reply}, mention ${ment}, close ${close}, reopen ${re}`);
  });

  test('TKT-OQ-01/02/04/05/07 open questions: mention creates one per user, the reply clears it, internal notes never count for clients', async () => {
    const code = (await mk(cl, 'CIP return line: request updated isometric for spool SP-14', 'gaps2 oq')).body.ticketCode;
    const q = async (who: Sess) => { const d = (await detail(who, code)).body; return { total: Number(d?.openQuestionsTotal ?? NaN), mine: Number(d?.openQuestionsForMe ?? NaN) }; };
    const q0 = await q(cl);
    if (Number.isNaN(q0.total)) { observe('OQ', 'build has no openQuestionsTotal / openQuestionsForMe: open questions not built'); return; }
    await comment(sa, code, mention(clId, 'reporter', 'which weld standard should the new spool follow?'), { mentionUserIds: [clId] });
    const mid = await idOf(sa, code, 'which weld standard');
    const q1 = await q(cl);
    check('OQ-01', q1.total === q0.total + 1 && q1.mine === q0.mine + 1, `after mention: total ${q0.total}→${q1.total}, for me ${q0.mine}→${q1.mine}`);
    await comment(cl, code, '<p>Please follow ASME B31.3, same as the existing CIP lines.</p>');
    const q2 = await q(cl);
    check('OQ-02', q2.mine === q0.mine, `after the mentioned user replied: for me ${q1.mine}→${q2.mine}`);
    const both = await comment(cl, code, mention(saId, 'TPS', 'and can the spool be delivered with the next batch?'), { mentionUserIds: [saId] });
    observe('OQ-04', `client mentions SA: SA view ${JSON.stringify(await q(sa))}`);
    const note = await comment(sa, code, mention(clId, 'reporter', 'internal: check stock of 2" sch10 pipe first'), { mentionUserIds: [clId], isInternalNote: true });
    const q3 = await q(cl);
    check('OQ-05', q3.mine === q2.mine, `internal-note mention changed the client's open questions ${q2.mine}→${q3.mine} (note ${note.status})`);
    if (mid) {
      const before = await q(sa);
      const del = await sa.api.write('DELETE', `/api/tickets/${code}/comments/${mid}`, undefined, 'QA TKT delete own mention comment');
      observe('OQ-07', `delete mention comment ${del.status}: SA view ${JSON.stringify(before)} → ${JSON.stringify(await q(sa))}`);
    }
    void both;
  });

  test('TKT-ATT-17 STEP / STP files are accepted for GA / 3D drawings', async () => {
    const r1 = await upload(sa, main, 'SV-230_Valve_Body.step', STEP, 'application/octet-stream');
    const r2 = await upload(sa, main, 'SV-230_Valve_Body.stp', STEP, 'application/octet-stream');
    check('ATT-17', r1.status() < 300 && r2.status() < 300, `.step ${r1.status()}, .stp ${r2.status()} ${(await r1.text()).slice(0, 120)}`);
  });

  test('TKT-AUD-10/11 central Audit Log has ticket events and attachment downloads for this run', async () => {
    const att = ((await detail(sa, main)).body?.attachments ?? [])[0];
    if (att?.id) await sa.api.get(`/api/tickets/${main}/attachments/${att.id}/url`);
    await new Promise(res => setTimeout(res, 3000));
    const day = new Date().toISOString().slice(0, 10);
    const r = await sa.api.get('/api/auditlog', { fromDate: day, toDate: day, pageSize: 500 });
    const rows = (r.body?.items ?? r.body ?? []) as any[];
    const txt = JSON.stringify(rows);
    const opts = JSON.stringify((await sa.api.get('/api/auditlog/filter-options')).body ?? {});
    observe('AUD-10', `auditlog ${r.status}, ${rows.length} rows today; modules: ${opts.slice(0, 300)}`);
    check('AUD-10', /ticket/i.test(opts), 'Audit Log module list has no Tickets entry');
    check('AUD-10', txt.includes(main), `no Audit Log row mentions ${main} (created, commented, edited this run)`);
    if (att?.id) check('AUD-11', new RegExp(String(att.fileName ?? att.name ?? 'zz').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(txt) && /download|preview|view/i.test(txt), `no Audit Log row for viewing / downloading ${att.fileName ?? att.name}`);
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
