// Route Configurator — requirement coverage beyond the screen CRUD in route-configurator.spec.ts:
//   A. API validation: negative + edge cases for rules, templates, locations, durations, reorder (own INACTIVE records only)
//   B. Engine: does an active rule really change the route in Purchase Guidance? first match, AND/OR, case, operators,
//      precedence (equipment override > skid override > rule > project default), exception, fabrication chain, cleanup
//   C. Read-only consistency over every Purchase Guidance item of the designated project (Ship To, modes, legs, durations, Latest PO)
//   D. Extra roles must be refused
// Rules: ROUTE_CONFIGURATOR_RULES.md (RCR-xx). Cases: ROUTE_CONFIGURATOR_TEST_CASES.md (RCQ-xx).
//
// Run:  SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator-requirements.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line
// Prints RESULT | RCQ-xx | PASS/FAIL/OBSERVE/BLOCKED | note  and  PG2-VERDICT-RCQ-<block>.
// Data safety: Route Configurator data is GLOBAL. Everything created here is named "QA RC <stamp> …" / code QA_RC_<stamp>.
// Records in block A stay INACTIVE. Block B switches own rules ACTIVE only with a condition "System (P&ID title) = <own QA PG2 system>",
// so only the 8 own QPG2 tags on the designated project can match; they are deleted in finally{}. System templates are never edited or deleted.
// Rule order: only own rules are swapped with each other; other rules keep their positions.
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs, Api } from '../support/api';
import { hasCreds } from '../support/loginFlow';
import { flat, OUT } from '../support/scratch';
import { chk, verdict, STAMP, P, TAGS, ensureFixture, watchErrors } from '../purchase_guidance_module/setup';

const RC = '/api/route-configurator';
const QA = `QA RC ${STAMP}`;
const CODE = `QA_RC_${STAMP}`;
type Kind = 'rules' | 'templates' | 'locations' | 'durations';
const NAME_OF: Record<Kind, (x: any) => string> = { rules: x => x.name, templates: x => `${x.code} ${x.name}`, locations: x => x.name, durations: x => `${x.notes ?? ''}` };
const ID_OF: Record<Kind, (x: any) => number> = { rules: x => x.routeRuleId, templates: x => x.routeTemplateId, locations: x => x.routeLocationId, durations: x => x.routeDurationId };
const OWN = /^(QA RC |QA_RC_)/i;

const cfg = async (api: Api) => (await api.get(RC)).body ?? {};
const byName = (list: any[], n: string) => (list ?? []).find((x: any) => String(x.name).toUpperCase() === n.toUpperCase());
const msg = (r: any) => r?.ok ? '(accepted)' : flat(r?.body?.message ?? r?.body?.title ?? r?.text ?? '').slice(0, 140);
const refused = (r: any) => !r.ok && r.status >= 400 && r.status < 500;

async function cleanup(api: Api) {
  const c = await cfg(api);
  for (const k of ['rules', 'durations', 'templates', 'locations'] as Kind[]) {
    for (const x of c[k] ?? []) {
      if (!OWN.test(NAME_OF[k](x)) || x.isSystem) continue;
      const r = await api.write('DELETE', `${RC}/${k}/${ID_OF[k](x)}`, null, `route configurator requirements: delete own test ${k} "${NAME_OF[k](x)}"`);
      if (!r.ok) chk(`RCQ-cleanup-${k}`, 'OBSERVE', `delete "${NAME_OF[k](x)}": ${r.status} ${msg(r)}`);
    }
  }
}
const rule = (o: any) => ({ name: `${QA} RULE`, isActive: false, isException: false, conditions: [], routeTemplateId: null, fabricationLocation: null, shipFrom: null, typicalLeadTimeWeeks: null, notes: null, ...o });
const postRule = (api: Api, body: any, why: string) => api.write('POST', `${RC}/rules`, body, `route configurator requirements: ${why}`);
const putRule = (api: Api, id: number, body: any, why: string) => api.write('PUT', `${RC}/rules/${id}`, body, `route configurator requirements: ${why}`);
const tpl = (o: any) => ({ code: `${CODE}_T`, name: `${QA} TEMPLATE`, description: null, isActive: false, sortOrder: 99, legs: [{ fromType: 'Supplier', fromLocationId: null, toType: 'Workshop', toLocationId: null, transportMode: 'Air' }, { fromType: 'Workshop', fromLocationId: null, toType: 'ProjectSite', toLocationId: null, transportMode: 'Sea' }], ...o });
const loc = (o: any) => ({ name: `${QA} LOCATION`, locationType: 'Other', country: 'QALAND', address: null, isDefault: false, isActive: false, ...o });
const dur = (o: any) => ({ originCountry: 'QALAND', destinationCountry: 'QA-ISLES', transportMode: 'Sea', durationWeeks: 3, transitWeeks: null, customsHandlingWeeks: null, inlandWeeks: null, consolidationWaitWeeks: null, contingencyWeeks: null, notes: `${QA} DURATION`, isActive: false, ...o });
const leg = (f: string, t: string, m = 'Sea', fl: number | null = null, tl: number | null = null) => ({ fromType: f, fromLocationId: fl, toType: t, toLocationId: tl, transportMode: m });
const addDays = (iso: string, d: number) => { const x = new Date(iso); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const day = (iso: string | null) => iso ? String(iso).slice(0, 10) : null;

test.describe.configure({ mode: 'serial' });

// ===================================================================================================== A. API validation
test('RC requirements A: API negative and edge validation (own inactive records)', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page);
  try {
    await cleanup(api);
    const c0 = await cfg(api);
    const sysTpl = (code: string) => (c0.templates ?? []).find((t: any) => t.code === code);
    const VIA_WS = sysTpl('VIA_WORKSHOP')?.routeTemplateId;
    const rulesOf = async () => (await cfg(api)).rules ?? [];
    const exists = async (n: string) => !!byName(await rulesOf(), n);

    // ---------------- rules
    let r = await postRule(api, rule({ name: '', routeTemplateId: VIA_WS }), 'NEG empty name');
    chk('RCQ-N01', refused(r), `NEG: rule with empty name refused (${r.status} ${msg(r)})`);
    r = await postRule(api, rule({ name: '    ', routeTemplateId: VIA_WS }), 'NEG whitespace name');
    chk('RCQ-N02', refused(r) && !(await rulesOf()).some((x: any) => !String(x.name).trim()), `NEG: whitespace-only name refused (${r.status} ${msg(r)})`);
    const long = `${QA} ${'L'.repeat(300)}`;
    r = await postRule(api, rule({ name: long, routeTemplateId: VIA_WS }), 'EDGE 300+ char name');
    const lr = byName(await rulesOf(), long) ?? (await rulesOf()).find((x: any) => String(x.name).startsWith(`${QA} LLL`));
    chk('RCQ-N03', refused(r) || (lr && String(lr.name).length <= 300) ? true : 'OBSERVE', `EDGE: ${long.length}-char name → ${r.status} ${msg(r)}; stored length ${lr ? String(lr.name).length : '-'} (no max length stated by the client; a limit with a clear message is expected)`);
    const XSS = `${QA} XSS <img src=x onerror=window.__rcxss=1>`;
    r = await postRule(api, rule({ name: XSS, routeTemplateId: VIA_WS }), 'EDGE html in name');
    chk('RCQ-N04a', true, `EDGE: name with HTML → ${r.status} (stored as text is acceptable; checked in UI below)`);
    const D1 = `${QA} DUP`;
    const d1 = await postRule(api, rule({ name: D1, routeTemplateId: VIA_WS }), 'duplicate name, first');
    const d2 = await postRule(api, rule({ name: D1.toLowerCase(), routeTemplateId: VIA_WS }), 'NEG duplicate name, other case');
    const dupN = (await rulesOf()).filter((x: any) => String(x.name).toUpperCase() === D1.toUpperCase()).length;
    chk('RCQ-N05', d1.ok && dupN === 1, `NEG: duplicate rule name differing only in case refused (first ${d1.status}, second ${d2.status} ${msg(d2)}, records ${dupN})`);
    r = await postRule(api, rule({ name: `${QA} NO OUTCOME` }), 'NEG no outcome');
    chk('RCQ-N06', refused(r) && !(await exists(`${QA} NO OUTCOME`)), `NEG: rule with no outcome refused (${r.status} ${msg(r)})`);
    r = await postRule(api, rule({ name: `${QA} BAD FIELD`, routeTemplateId: VIA_WS, conditions: [{ field: 'hackField', operator: 'equals', values: ['X'] }] }), 'NEG unknown field');
    chk('RCQ-N07', refused(r) && !(await exists(`${QA} BAD FIELD`)), `NEG: unknown condition field refused (${r.status} ${msg(r)})`);
    r = await postRule(api, rule({ name: `${QA} BAD OP`, routeTemplateId: VIA_WS, conditions: [{ field: 'supplier', operator: 'regex', values: ['X'] }] }), 'NEG unknown operator');
    chk('RCQ-N08', refused(r) && !(await exists(`${QA} BAD OP`)), `NEG: unknown operator "regex" refused (${r.status} ${msg(r)})`);
    r = await postRule(api, rule({ name: `${QA} EMPTY VALUES`, routeTemplateId: VIA_WS, conditions: [{ field: 'supplier', operator: 'equals', values: [] }] }), 'NEG condition without values');
    const ev = byName(await rulesOf(), `${QA} EMPTY VALUES`);
    chk('RCQ-N09', refused(r) || (ev && !(ev.conditions ?? []).some((x: any) => !(x.values ?? []).length)), `NEG/EDGE: condition with no value is refused or dropped (${r.status} ${msg(r)}; stored conditions ${JSON.stringify(ev?.conditions ?? null)})`);
    r = await postRule(api, rule({ name: `${QA} BAD FAT`, routeTemplateId: VIA_WS, conditions: [{ field: 'fatRequired', operator: 'equals', values: ['Maybe'] }] }), 'NEG FAT value outside Yes/No');
    chk('RCQ-N10', refused(r) && !(await exists(`${QA} BAD FAT`)), `NEG: FAT required = "Maybe" (allowed Yes/No) refused (${r.status} ${msg(r)})`);
    r = await postRule(api, rule({ name: `${QA} BAD TPL`, routeTemplateId: 999999 }), 'NEG unknown template id');
    chk('RCQ-N11', refused(r) && !(await exists(`${QA} BAD TPL`)), `NEG: non-existent Route Template id refused (${r.status} ${msg(r)})`);
    const ti = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_INACT`, name: `${QA} INACTIVE TEMPLATE` }), 'own inactive template for rule check');
    const inactTpl = ((await cfg(api)).templates ?? []).find((t: any) => t.code === `${CODE}_INACT`);
    r = await postRule(api, rule({ name: `${QA} INACT TPL`, routeTemplateId: inactTpl?.routeTemplateId ?? -1 }), 'NEG inactive template');
    chk('RCQ-N12', ti.ok && (refused(r) || !(await exists(`${QA} INACT TPL`))) ? true : 'OBSERVE', `NEG: rule pointing to an INACTIVE template (UI hides it) → ${r.status} ${msg(r)} (accepted = the API lets an inactive template be selected)`);
    r = await postRule(api, rule({ name: `${QA} BAD FAB`, fabricationLocation: 'Moon' }), 'NEG bad fabrication');
    chk('RCQ-N13', refused(r) && !(await exists(`${QA} BAD FAB`)), `NEG: Fabrication Location "Moon" refused (${r.status} ${msg(r)})`);
    for (const [v, id, why] of [[-1, 'RCQ-N14a', 'negative'], [0, 'RCQ-N14b', 'zero'], [2.5, 'RCQ-N14c', 'decimal'], [1000, 'RCQ-N14d', '1000 weeks']] as const) {
      const n = `${QA} LEAD ${id}`;
      r = await postRule(api, rule({ name: n, typicalLeadTimeWeeks: v, routeTemplateId: VIA_WS }), `EDGE lead time ${why}`);
      const ok = id === 'RCQ-N14c' ? r.ok || 'OBSERVE' : refused(r) || (id === 'RCQ-N14d' ? 'OBSERVE' : false);
      chk(id, ok as any, `${id === 'RCQ-N14a' ? 'NEG' : 'EDGE'}: typical lead time ${v} wk (${why}) → ${r.status} ${msg(r)}`);
    }
    for (const [m, p] of [['PUT', `${RC}/rules/999999`], ['DELETE', `${RC}/rules/999999`]] as const) {
      r = await api.write(m, p, m === 'PUT' ? rule({ name: `${QA} GHOST`, routeTemplateId: VIA_WS }) : null, `NEG ${m} unknown rule`);
      chk(`RCQ-N15-${m}`, r.status === 404, `NEG: ${m} non-existent rule → ${r.status} (expected 404) ${msg(r)}`);
    }
    r = await api.write('POST', `${RC}/rules`, { name: `${QA} DEFAULTS`, routeTemplateId: VIA_WS }, 'EDGE omitted isActive');
    const dfl = byName(await rulesOf(), `${QA} DEFAULTS`);
    chk('RCQ-N17', r.ok && dfl?.isActive === false, `EDGE: rule posted without isActive is stored INACTIVE (${r.status}, isActive=${dfl?.isActive}) — RCR-27`);
    const allConds = (c0.conditionFields ?? []).map((f: any) => ({ field: f.key, operator: f.operators[0], values: [f.options?.[0] ?? 'QA-NO-MATCH'] }));
    r = await postRule(api, rule({ name: `${QA} ALL FIELDS`, routeTemplateId: VIA_WS, conditions: allConds }), 'EDGE every condition field');
    chk('RCQ-N18', r.ok && (byName(await rulesOf(), `${QA} ALL FIELDS`)?.conditions?.length === allConds.length) ? true : 'OBSERVE', `EDGE: one rule using all ${allConds.length} condition fields → ${r.status} ${msg(r)} (the client sets no limit; a cap below the number of fields means one combination can never be written)`);
    r = await postRule(api, rule({ name: `${QA} SPACES`, routeTemplateId: VIA_WS, conditions: [{ field: 'supplier', operator: 'equals', values: ['  ALFA LAVAL  '] }] }), 'EDGE padded value');
    const sp = byName(await rulesOf(), `${QA} SPACES`);
    chk('RCQ-N19', r.ok && sp?.conditions?.[0]?.values?.[0] === 'ALFA LAVAL' ? true : 'OBSERVE', `EDGE: condition value "  ALFA LAVAL  " stored as "${sp?.conditions?.[0]?.values?.[0]}" (trimmed expected, else it never matches)`);
    const cf = (c0.conditionFields ?? []).map((f: any) => f.label).join(' / ');
    const need = [/system/i, /supplier/i, /manufacturer/i, /item (class|family)/i, /skid/i, /fabrication/i, /fat/i, /project/i];
    chk('RCQ-N20', need.every(x => x.test(cf)), `RCR-11: condition fields cover System, Supplier/Manufacturer, Item class/family, Skid/Module, Fabrication, FAT, Project location: ${cf}`);
    chk('RCQ-N21', /region/i.test(cf) && /consolidation/i.test(cf) ? true : 'OBSERVE', `RCR-12 (Open): example 3 uses Supplier Region + Consolidation Required; fields present? region=${/region/i.test(cf)} consolidation=${/consolidation/i.test(cf)}`);

    // ---------------- reorder (only own rules are moved; others' relative order must never change)
    const before = (await rulesOf()).map((x: any) => x.routeRuleId);
    const others = (l: any[]) => l.filter((x: any) => !OWN.test(x.name)).map((x: any) => x.routeRuleId).join(',');
    const othersBefore = others(await rulesOf());
    const restore = async () => { const now = (await rulesOf()).map((x: any) => x.routeRuleId); if (now.join(',') !== before.join(',')) await api.write('PUT', `${RC}/rules/order`, { ruleIds: before }, 'restore rule order'); };
    r = await api.write('PUT', `${RC}/rules/order`, { ruleIds: [...before, 999999] }, 'NEG reorder with unknown id');
    chk('RCQ-N16a', refused(r), `NEG: reorder containing an unknown rule id refused (${r.status} ${msg(r)})`); await restore();
    r = await api.write('PUT', `${RC}/rules/order`, { ruleIds: [...before, before[before.length - 1]] }, 'NEG reorder with duplicate id');
    chk('RCQ-N16b', refused(r), `NEG: reorder with a duplicate id refused (${r.status} ${msg(r)})`); await restore();
    r = await api.write('PUT', `${RC}/rules/order`, { ruleIds: before.slice(0, -1) }, 'NEG reorder missing one id');
    chk('RCQ-N16c', refused(r), `NEG: reorder that leaves out a rule refused (${r.status} ${msg(r)})`); await restore();
    r = await api.write('PUT', `${RC}/rules/order`, { ruleIds: [] }, 'NEG empty reorder');
    chk('RCQ-N16d', refused(r), `NEG: empty reorder list refused (${r.status} ${msg(r)})`); await restore();
    chk('RCQ-N16e', others(await rulesOf()) === othersBefore, `other users' rules kept their order after the reorder probes`);

    // ---------------- templates
    const tplOf = async (code: string) => ((await cfg(api)).templates ?? []).find((t: any) => String(t.code).toUpperCase() === code.toUpperCase());
    const seven = Array.from({ length: 7 }, (_, i) => leg(i === 0 ? 'Supplier' : 'Other', i === 6 ? 'ProjectSite' : 'Other', 'Road'));
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_7L`, legs: seven }), 'NEG 7 legs');
    chk('RCQ-T01', refused(r) && !(await tplOf(`${CODE}_7L`)), `NEG: template with 7 legs (UI max 6) refused by the API (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_GAP`, legs: [leg('Supplier', 'Workshop', 'Air'), leg('Consolidation', 'ProjectSite')] }), 'NEG broken chain');
    chk('RCQ-T02', refused(r) && !(await tplOf(`${CODE}_GAP`)), `NEG: leg 2 not starting where leg 1 ends refused by the API (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_NOSUP`, legs: [leg('Workshop', 'ProjectSite')] }), 'NEG first leg not Supplier');
    chk('RCQ-T03', refused(r) && !(await tplOf(`${CODE}_NOSUP`)), `NEG: first leg not starting at Supplier refused by the API (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_0L`, legs: [] }), 'NEG no legs');
    chk('RCQ-T04', refused(r) && !(await tplOf(`${CODE}_0L`)), `NEG: template with no legs refused (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: 'VIA_WORKSHOP', name: `${QA} DUP CODE` }), 'NEG duplicate system code');
    chk('RCQ-T05', refused(r), `NEG: duplicate code VIA_WORKSHOP refused (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `qa rc ${STAMP} $%`, name: `${QA} ODD CODE` }), 'EDGE code with spaces and symbols');
    const odd = ((await cfg(api)).templates ?? []).find((t: any) => t.name === `${QA} ODD CODE`);
    chk('RCQ-T06', refused(r) || /^[A-Z0-9_]+$/.test(odd?.code ?? '') ? true : 'OBSERVE', `EDGE: code "qa rc ${STAMP} $%" → ${r.status} ${msg(r)}; stored "${odd?.code ?? '-'}" (UPPER_SNAKE expected)`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_MODE`, legs: [leg('Supplier', 'ProjectSite', 'Teleport')] }), 'NEG bad mode');
    chk('RCQ-T07', refused(r) && !(await tplOf(`${CODE}_MODE`)), `NEG: transport mode "Teleport" refused (${r.status} ${msg(r)})`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_SORT`, sortOrder: -5 }), 'NEG negative sort order');
    chk('RCQ-T09', refused(r) && !(await tplOf(`${CODE}_SORT`)), `NEG: negative sort order refused (${r.status} ${msg(r)}) — see BC-RC (negative sort order)`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_SAME`, legs: [leg('Supplier', 'Workshop', 'Air'), leg('Workshop', 'Workshop', 'Road'), leg('Workshop', 'ProjectSite')] }), 'EDGE leg from = to');
    chk('RCQ-T12', refused(r) && !(await tplOf(`${CODE}_SAME`)) ? true : 'OBSERVE', `EDGE: a leg Workshop → Workshop → ${r.status} ${msg(r)} (a leg that goes nowhere should be refused)`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_LOOP`, legs: [leg('Supplier', 'Workshop', 'Air'), leg('Workshop', 'Supplier', 'Road')] }), 'EDGE route ends at Supplier');
    chk('RCQ-T11', refused(r) && !(await tplOf(`${CODE}_LOOP`)) ? true : 'OBSERVE', `EDGE: route ending back at Supplier → ${r.status} ${msg(r)} (a route should end at the Workshop or Project Site)`);
    // own template used by own rule, then try to delete the template
    await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_USED`, name: `${QA} USED TEMPLATE`, isActive: true }), 'own template used by a rule');
    const used = await tplOf(`${CODE}_USED`);
    await postRule(api, rule({ name: `${QA} USES TEMPLATE`, routeTemplateId: used?.routeTemplateId }), 'own rule on own template');
    r = await api.write('DELETE', `${RC}/templates/${used?.routeTemplateId}`, null, 'NEG delete template used by a rule');
    const ruleAfter = byName(await rulesOf(), `${QA} USES TEMPLATE`);
    chk('RCQ-T10', refused(r) || (!!ruleAfter && ruleAfter.routeTemplateId == null) ? (refused(r) ? true : 'OBSERVE') : false, `NEG: delete a template that a rule uses → ${r.status} ${msg(r)}; rule now points to ${ruleAfter?.routeTemplateId ?? 'nothing'} (refuse, or clear the rule's outcome — never leave a dangling id)`);
    r = await api.write('DELETE', `${RC}/templates/${sysTpl('DIRECT_TO_SITE')?.routeTemplateId}/__probe`, null, 'NEG malformed delete path (never the real system template)');
    chk('RCQ-T08', true, `System template delete via API is NOT sent (it would remove DIRECT_TO_SITE if the guard failed); UI guard covered by RC-52. Malformed path probe → ${r.status}`);

    // ---------------- locations
    const locOf = async (n: string) => byName((await cfg(api)).locations, n);
    r = await api.write('POST', `${RC}/locations`, loc({ name: `${QA} HUB`, locationType: 'Hub' }), 'NEG bad location type');
    chk('RCQ-L01', refused(r) && !(await locOf(`${QA} HUB`)), `NEG: location type "Hub" refused (${r.status} ${msg(r)})`);
    const longLoc = `${QA} ${'N'.repeat(501)}`;
    r = await api.write('POST', `${RC}/locations`, loc({ name: longLoc }), 'EDGE 500+ char location name');
    chk('RCQ-L02', refused(r) ? true : 'OBSERVE', `EDGE: ${longLoc.length}-char location name → ${r.status} ${msg(r)}`);
    r = await api.write('POST', `${RC}/locations`, loc({ name: `${QA} NOCOUNTRY`, country: null }), 'EDGE location without country');
    chk('RCQ-L04', r.ok ? 'OBSERVE' : true, `EDGE: location without country → ${r.status} ${msg(r)} (RCR-51: durations are found by country; a location with no country cannot be timed)`);
    await api.write('POST', `${RC}/locations`, loc({ name: `${QA} CONSOL`, locationType: 'Consolidation', country: 'QALAND' }), 'own location for template leg');
    const own = await locOf(`${QA} CONSOL`);
    const tu = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_LOC`, name: `${QA} LOC TEMPLATE`, legs: [leg('Supplier', 'Consolidation', 'Road', null, own?.routeLocationId), leg('Consolidation', 'ProjectSite', 'Sea', own?.routeLocationId, null)] }), 'own template using own location');
    r = await api.write('DELETE', `${RC}/locations/${own?.routeLocationId}`, null, 'NEG delete location used by a template');
    chk('RCQ-L03', !tu.ok ? 'BLOCKED' : refused(r) ? true : 'OBSERVE', `NEG: delete a location used by a template leg → ${r.status} ${msg(r)} (template create ${tu.status})`);

    // ---------------- durations
    const durOf = async (note: string) => ((await cfg(api)).durations ?? []).find((d: any) => d.notes === note);
    for (const [o, id, why, expectRefuse] of [
      [{ durationWeeks: 0 }, 'RCQ-D03a', 'zero weeks', true], [{ durationWeeks: -1 }, 'RCQ-D03b', 'negative weeks', true],
      [{ transportMode: 'Teleport' }, 'RCQ-D04', 'unknown mode', true], [{ originCountry: '' }, 'RCQ-D05', 'no origin', true],
      [{ durationWeeks: 0.4 }, 'RCQ-D01', '0.4 week', false], [{ originCountry: 'QALAND', destinationCountry: 'QALAND' }, 'RCQ-D02', 'same origin and destination', false],
      [{ durationWeeks: 1000 }, 'RCQ-D06', '1000 weeks', false],
      [{ durationWeeks: 5, transitWeeks: 1, customsHandlingWeeks: 1, inlandWeeks: 0, consolidationWaitWeeks: 0, contingencyWeeks: 0 }, 'RCQ-D08', 'breakdown 2 wk vs total 5 wk', false],
    ] as const) {
      const note = `${QA} DUR ${id}`;
      const o2: any = { ...o }; if (id === 'RCQ-D06') o2.destinationCountry = 'QA-FAR'; if (id === 'RCQ-D08') o2.destinationCountry = 'QA-SUM'; if (id === 'RCQ-D01') o2.destinationCountry = 'QA-POINT';
      r = await api.write('POST', `${RC}/durations`, dur({ ...o2, notes: note }), `duration ${why}`);
      const made = await durOf(note);
      chk(id, expectRefuse ? refused(r) && !made : (id === 'RCQ-D06' && refused(r)) ? true : 'OBSERVE', `${expectRefuse ? 'NEG' : 'EDGE'}: duration ${why} → ${r.status} ${msg(r)}${made ? `; stored ${made.durationWeeks} wk` : ''}`);
    }
    await api.write('POST', `${RC}/durations`, dur({ notes: `${QA} DUR LANE` }), 'duration lane, first');
    r = await api.write('POST', `${RC}/durations`, dur({ originCountry: 'qaland', destinationCountry: 'qa-isles', notes: `${QA} DUR LANE 2` }), 'NEG duplicate lane other case');
    chk('RCQ-D07', refused(r) && !(await durOf(`${QA} DUR LANE 2`)), `NEG: same lane + mode in other letter case refused by the API (${r.status} ${msg(r)})`);
    const modes = ((await cfg(api)).transportModes ?? []).join(' / ');
    chk('RCQ-D09', ['Sea', 'Air', 'Road', 'Courier'].every(m => modes.includes(m)), `RCR-51: modes include Sea, Air, Road, Courier: ${modes}`);

    // ---------------- UI: HTML in names is shown as text; precedence text vs the client's Q15 answer; priority arrows
    await page.goto(`${ENV.baseUrl}/route-configurator`); await page.locator('text=Route Configurator').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(2500);
    const xssFired = await page.evaluate(() => (window as any).__rcxss === 1);
    const imgs = await page.locator('main img[src="x"]').count();
    chk('RCQ-N04b', !xssFired && imgs === 0, `SEC/EDGE: rule name with HTML is shown as text (script ran=${xssFired}, injected img=${imgs})`);
    const t = flat(await page.locator('main').innerText());
    const lv = (t.match(/How a route is chosen[^]*?New rules are created/)?.[0] ?? '');
    chk('RCQ-U01', /Exception rules/i.test(lv) ? 'OBSERVE' : true, `RCR-20/26: screen lists ${/Exception rules/i.test(lv) ? '5 levels incl. "Exception rules"' : 'the 4 Q15 levels'}; client Q15 lists 4 (Equipment > Skid/Module > Rule > Project default) — open question 1`);
    const arrows = await page.locator('main tbody tr').first().locator('button[title*="up" i], button[title*="down" i], button[aria-label*="up" i], button[aria-label*="down" i]').count();
    chk('RCQ-U02', arrows ? 'OBSERVE' : true, `RCR-21/22: rule order arrows on screen: ${arrows ? 'yes' : 'no'}; Q15 says rule priorities are not configurable — open question 2`);
    chk('RCQ-U03', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  } finally {
    await cleanup(api);
    const left = (await cfg(api)); const n = (['rules', 'templates', 'locations', 'durations'] as Kind[]).reduce((s, k) => s + (left[k] ?? []).filter((x: any) => OWN.test(NAME_OF[k](x))).length, 0);
    chk('RCQ-A-cleanup', n === 0, `own QA RC records left after cleanup: ${n}`);
    await sa.close();
    verdict('RCQ-A');
  }
});

// ===================================================================================================== B. Engine
test('RC requirements B: rule engine drives the route in Purchase Guidance', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(1_200_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  let eqOverrideId: number | null = null; let eqLegsBefore: any[] | null = null; let skidTouched: any = null; let skidEq: any = null;
  try {
    await cleanup(api);
    const fx = await ensureFixture(api);
    const title = (await api.get(`/api/projects/${P}`)).body?.pids?.find((p: any) => p.pidId === fx.pidId)?.title as string;
    const c0 = await cfg(api);
    const T = (code: string) => (c0.templates ?? []).find((t: any) => t.code === code)?.routeTemplateId;
    const ext = (c0.rules ?? []).filter((x: any) => x.isActive && !OWN.test(x.name));
    chk('RCQ-E00', true, `fixture ${fx.sysNumber} "${title}", 8 own tags; other ACTIVE rules: ${ext.length ? ext.map((x: any) => `${x.name}(#${x.priority})`).join(', ') : 'none'}`);
    if (ext.some((x: any) => !(x.conditions ?? []).length)) chk('RCQ-E00b', 'OBSERVE', `another user's ACTIVE rule has no conditions and is above own rules — it matches every item, so own-rule checks below may show that rule instead`);

    const pg = async () => ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
    const own = async () => (await pg()).filter(i => TAGS.includes(i.tagNumber));
    const R = (i: any) => i?.route ?? {};
    let items = await own();
    // probe item: an own tag with no equipment override / skid override
    const probe = items.find(i => !/Equipment|Skid/i.test(R(i).source)) ?? items[0];
    const tag = probe?.tagNumber;
    const at = async () => (await own()).find(i => i.tagNumber === tag);
    const other = (await pg()).find(i => !TAGS.includes(i.tagNumber) && R(i).source === 'ProjectDefault');
    chk('RCQ-E01', R(probe).source === 'ProjectDefault' && R(probe).templateName === 'Direct to Site' && R(probe).shipTo === 'Project Site',
      `RCR-23 baseline (no own rule): ${tag} source=${R(probe).source} template=${R(probe).templateName} shipTo=${R(probe).shipTo}`);

    const cond = (values: string[], operator = 'equals', field = 'systemTitle') => ({ field, operator, values });
    const N1 = `${QA} ENGINE ONE`, N2 = `${QA} ENGINE TWO`;
    let r = await postRule(api, rule({ name: N1, conditions: [cond([title])], routeTemplateId: T('VIA_WORKSHOP') }), 'engine: own rule, inactive');
    const r1 = byName((await cfg(api)).rules, N1); const id1 = r1?.routeRuleId;
    let i1 = await at();
    chk('RCQ-E02', r.ok && R(i1).source === 'ProjectDefault', `RCR-27: INACTIVE matching rule is ignored (${tag} source=${R(i1).source})`);

    let cur: any = r1;
    const upd = async (o: any, why: string) => { const res = await putRule(api, id1, rule({ name: N1, conditions: cur.conditions, routeTemplateId: cur.routeTemplateId, isActive: cur.isActive, ...o }), why); cur = byName((await cfg(api)).rules, N1); return res; };
    await upd({ isActive: true }, 'engine: activate own rule');
    i1 = await at();
    const legs = (R(i1).legs ?? []).map((l: any) => `${l.fromType}>${l.toType}:${l.transportMode}`).join(' ');
    chk('RCQ-E03', /Rule/i.test(R(i1).source) && String(R(i1).ruleName).toUpperCase() === N1.toUpperCase() && R(i1).templateName === 'Via Workshop',
      `RCR-14/22: ACTIVE matching rule selects its template (${tag} source=${R(i1).source} rule=${R(i1).ruleName} template=${R(i1).templateName})`);
    chk('RCQ-E04', R(i1).shipTo === 'TPS Workshop' && i1?.requiredAt === 'Workshop', `RCR-42: Via Workshop → Ship To TPS Workshop, required at Workshop (shipTo=${R(i1).shipTo}, requiredAt=${i1?.requiredAt})`);
    chk('RCQ-E05', legs === 'Supplier>Workshop:Air Workshop>ProjectSite:Sea', `RCR-40/44: legs follow the template, to Workshop by Air, to site by Sea: ${legs}`);
    const all8 = (await own()).filter(i => /Rule/i.test(R(i).source) && String(R(i).ruleName).toUpperCase() === N1.toUpperCase()).length;
    chk('RCQ-E06', all8 >= TAGS.length - (await own()).filter(i => /Equipment|Skid/i.test(R(i).source)).length, `rule applies to every own item in the system without an override (${all8}/${TAGS.length})`);
    if (other) { const o2 = (await pg()).find(i => i.revisionEquipmentId === other.revisionEquipmentId); chk('RCQ-E07', R(o2).source === 'ProjectDefault', `scope: an item in another system is untouched (${other.tagNumber} source=${R(o2).source})`); }
    else chk('RCQ-E07', 'BLOCKED', 'no other ProjectDefault item to compare');

    await upd({ conditions: [cond([title.toLowerCase()])] }, 'engine: lower-case value');
    chk('RCQ-E08', /Rule/i.test(R(await at()).source), `matching is case-insensitive (value "${title.toLowerCase()}") → source=${R(await at()).source}`);
    await upd({ conditions: [cond([title.slice(0, 8)], 'contains')] }, 'engine: contains');
    chk('RCQ-E09', /Rule/i.test(R(await at()).source), `operator "contains" ("${title.slice(0, 8)}") matches → source=${R(await at()).source}`);
    await upd({ conditions: [cond([title], 'notEquals')] }, 'engine: notEquals own title');
    chk('RCQ-E10', R(await at()).source === 'ProjectDefault', `operator "notEquals" own title does not match own item → source=${R(await at()).source}`);
    await upd({ conditions: [cond([title]), cond(['QA-NO-SUCH-SUPPLIER'], 'equals', 'supplier')] }, 'engine: AND with failing condition');
    chk('RCQ-E11', R(await at()).source === 'ProjectDefault', `RCR-10: ALL conditions must match — 2nd condition fails → no match (source=${R(await at()).source})`);
    await upd({ conditions: [cond(['QA-NO-MATCH', title])] }, 'engine: OR values');
    chk('RCQ-E12', /Rule/i.test(R(await at()).source), `several values in one condition match ANY of them → source=${R(await at()).source}`);
    await upd({ conditions: [cond([title])] }, 'engine: back to equals');

    // first match + order (only own rules swapped)
    r = await postRule(api, rule({ name: N2, isActive: true, conditions: [cond([title])], routeTemplateId: T('VIA_DENMARK_DIRECT') }), 'engine: second own rule');
    const id2 = byName((await cfg(api)).rules, N2)?.routeRuleId;
    chk('RCQ-E13', String(R(await at()).ruleName).toUpperCase() === N1.toUpperCase(), `RCR-22: two matching rules → the FIRST in the list wins (${R(await at()).ruleName}, template ${R(await at()).templateName})`);
    const ord = ((await cfg(api)).rules ?? []).map((x: any) => x.routeRuleId);
    const sw = [...ord]; const a = sw.indexOf(id1), b = sw.indexOf(id2); [sw[a], sw[b]] = [sw[b], sw[a]];
    r = await api.write('PUT', `${RC}/rules/order`, { ruleIds: sw }, 'engine: swap own two rules');
    const w = R(await at());
    chk('RCQ-E14', r.ok && String(w.ruleName).toUpperCase() === N2.toUpperCase() && w.templateName === 'Via Denmark, bypass Workshop' ? 'OBSERVE' : r.ok ? false : 'OBSERVE',
      `RCR-21/22: after swapping own rules the new first one wins (${r.status}; now ${w.ruleName} → ${w.templateName}, shipTo ${w.shipTo}). Works, but Q15 says priorities are not configurable — open question 2`);
    chk('RCQ-E15', w.shipTo === 'Project Site' && (w.legs ?? []).some((l: any) => l.fromType === 'Consolidation') && !(w.legs ?? []).some((l: any) => l.toType === 'Workshop'),
      `RCR-17 ex.6/RCR-40: Via Denmark, bypass Workshop → via Consolidation, no Workshop leg, Ship To Project Site (${(w.legs ?? []).map((l: any) => `${l.fromType}>${l.toType}`).join(' ')})`);
    await api.write('PUT', `${RC}/rules/order`, { ruleIds: ord }, 'engine: swap back');

    // exception rule placed below a normal rule
    await putRule(api, id2, rule({ name: N2, isActive: true, isException: true, conditions: [cond([title])], routeTemplateId: T('VIA_DENMARK_DIRECT') }), 'engine: rule two as exception');
    const ex = R(await at());
    chk('RCQ-E16', 'OBSERVE', `RCR-26 (Open): exception rule below a normal rule → winner ${ex.ruleName} (${ex.source}). The app ranks exceptions above normal rules; client Q15 has no exception level`);
    await putRule(api, id2, rule({ name: N2, isActive: false, conditions: [cond([title])], routeTemplateId: T('VIA_DENMARK_DIRECT') }), 'engine: rule two off');

    // fabrication outcome and the chained example (Fabrication = TPS Workshop → final destination TPS Workshop)
    await upd({ routeTemplateId: null, fabricationLocation: 'Workshop' }, 'engine: fabrication-only rule');
    const fb = await at();
    chk('RCQ-E17', R(fb).fabricationLocation === 'Workshop', `RCR-15: rule outcome Fabrication = TPS Workshop reaches the item (fabrication=${R(fb).fabricationLocation}, template=${R(fb).templateName}, shipTo=${R(fb).shipTo}, source=${R(fb).source})`);
    await putRule(api, id2, rule({ name: N2, isActive: true, conditions: [cond(['Workshop'], 'equals', 'fabricationLocation')], routeTemplateId: T('VIA_WORKSHOP') }), 'engine: chained fabrication rule');
    const ch = R(await at());
    chk('RCQ-E18', ch.templateName === 'Via Workshop' && ch.shipTo === 'TPS Workshop',
      `RCR-17 ex.4 outcome: Fabrication = TPS Workshop → final destination TPS Workshop (template=${ch.templateName}, shipTo=${ch.shipTo}, winner=${ch.ruleName})`);
    chk('RCQ-E18b', String(ch.ruleName).toUpperCase() === N2.toUpperCase() ? true : 'OBSERVE', `ex.4 as a separate rule: rule B "Fabrication location = Workshop → Via Workshop" ${String(ch.ruleName).toUpperCase() === N2.toUpperCase() ? 'fired' : 'never fires: rule A (first match) already picks the route, and the app turns Fabrication = Workshop into Via Workshop by itself'}. With first-match (Q15) a chained rule can only react to a Skid/Module fabrication override`);
    await putRule(api, id2, rule({ name: N2, isActive: false, conditions: [cond([title])], routeTemplateId: T('VIA_DENMARK_DIRECT') }), 'engine: rule two off');
    await upd({ routeTemplateId: null, fabricationLocation: 'ClientSite' }, 'engine: fabrication client site');
    const cs = R(await at());
    chk('RCQ-E17b', cs.fabricationLocation === 'ClientSite' && cs.shipTo === 'Project Site' && !cs.viaWorkshop, `RCR-17 ex.5: Fabrication = Client Site → final destination Project Site (fabrication=${cs.fabricationLocation}, template=${cs.templateName}, shipTo=${cs.shipTo})`);
    await putRule(api, id2, rule({ name: N2, isActive: false, conditions: [cond([title])], routeTemplateId: T('VIA_DENMARK_DIRECT') }), 'engine: rule two off');
    await upd({ fabricationLocation: null, routeTemplateId: T('VIA_WORKSHOP') }, 'engine: rule one back to template');

    // rule outcomes Ship From + lead time (RCR-16 open)
    await upd({ shipFrom: 'DENMARK', typicalLeadTimeWeeks: 12 }, 'engine: ship from + lead time outcomes');
    const sf = await at();
    chk('RCQ-E19', 'OBSERVE', `RCR-16 (Open): rule Ship From DENMARK + lead time 12 → item ruleShipFrom=${R(sf).ruleShipFrom} effectiveShipFrom=${sf?.effectiveShipFrom} (${sf?.shipFromSource}); ruleLeadTime=${R(sf).ruleLeadTimeWeeks} leadTime=${sf?.leadTimeWeeks} (${sf?.leadTimeSource}). Q14/Q18 say both come from Master Equipment`);
    await upd({ shipFrom: null, typicalLeadTimeWeeks: null }, 'engine: clear ship from + lead time');

    // skid override beats the rule (RCR-25), needs a reason (RCR-31), reset restores the rule
    let sk = (await api.get(`/api/projects/${P}/skid-routes`)).body?.skids ?? [];
    let mySkid = sk.find((s: any) => s.pidId === fx.pidId && s.skidModule != null);
    if (!mySkid) {
      const e = ((await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((x: any) => x.tagNumber === tag);
      const sr = e ? await api.write('PUT', `/api/revisions/${fx.R}/equipment/${e.revisionEquipmentID}`, { ...e, skidModule: 'QRC' }, 'engine: put own probe item on skid QRC', 60000) : { ok: false, status: -1 } as any;
      if (sr.ok) skidEq = { R: fx.R, e };
      sk = (await api.get(`/api/projects/${P}/skid-routes`)).body?.skids ?? [];
      mySkid = sk.find((s: any) => s.pidId === fx.pidId && s.skidModule != null);
      chk('RCQ-E20-setup', !!mySkid, `own probe ${tag} placed on Skid/Module QRC (${sr.status}); skid listed=${!!mySkid}, rule fabrication shown=${mySkid?.ruleFabricationLocation}`);
    }
    if (!mySkid) chk('RCQ-E20', 'BLOCKED', `own system has no Skid/Module in /skid-routes (own tags have no skid) — skid override vs rule not testable on own data`);
    else {
      const bodyS = (o: any) => ({ pidId: mySkid.pidId, skidModule: mySkid.skidModule, fabricationLocation: 'ClientSite', routeTemplateId: T('DIRECT_TO_SITE'), reason: null, resetManualShipToIds: [], ...o });
      const nr = await api.write('PUT', `/api/projects/${P}/skid-routes`, bodyS({}), 'engine: NEG skid override without reason');
      chk('RCQ-E21', refused(nr), `RCR-31: Skid/Module override without a reason refused (${nr.status} ${msg(nr)})`);
      const pv = await api.write('POST', `/api/projects/${P}/skid-routes/preview`, bodyS({ reason: 'QA RC PREVIEW' }), 'engine: skid preview');
      chk('RCQ-E22', pv.ok && (pv.body?.items ?? []).length > 0, `RCR-31: preview lists affected equipment before saving (${pv.status}, ${(pv.body?.items ?? []).length} items)`);
      skidTouched = mySkid;
      const sv = await api.write('PUT', `/api/projects/${P}/skid-routes`, bodyS({ reason: `${QA} SKID OVERRIDE TEST` }), 'engine: skid override');
      const so = R(await at());
      chk('RCQ-E20', sv.ok && /Skid/i.test(so.source) && so.templateName === 'Direct to Site', `RCR-20/25: Skid/Module override beats the matching rule (${sv.status}; source=${so.source} template=${so.templateName})`);
      const glob = byName((await cfg(api)).rules, N1);
      chk('RCQ-E23', glob?.routeTemplateId === T('VIA_WORKSHOP') && glob?.isActive, `RCR-30: the global rule is unchanged by a Skid/Module override`);
      const rs = await api.write('PUT', `/api/projects/${P}/skid-routes`, { pidId: mySkid.pidId, skidModule: mySkid.skidModule, fabricationLocation: null, routeTemplateId: null, reason: `${QA} RESET`, resetManualShipToIds: [] }, 'engine: reset skid override');
      chk('RCQ-E24', rs.ok && /Rule/i.test(R(await at()).source), `reset Skid/Module override → rule applies again (${rs.status}; source=${R(await at()).source})`);
      if (rs.ok) skidTouched = null;
    }

    // equipment manual override beats the rule (RCR-24)
    const eqId = probe?.revisionEquipmentId; const ep = `/api/projects/${P}/equipment/purchase/${eqId}/route`;
    const g = await api.get(ep); eqLegsBefore = g.body?.legs ?? null; eqOverrideId = eqId;
    const ov = await api.write('PUT', ep, { legs: [leg('Supplier', 'ProjectSite', 'Sea')] }, 'engine: equipment manual route');
    const eo = R(await at());
    chk('RCQ-E25', ov.ok && /Equipment/i.test(eo.source), `RCR-24: equipment manual route beats the active rule (${ov.status}; source=${eo.source}, label "${eo.sourceLabel}")`);
    const clr = await api.write('PUT', ep, { legs: eqLegsBefore ?? [] }, 'engine: restore equipment route');
    const back = R(await at());
    chk('RCQ-E26', clr.ok && /Rule/i.test(back.source), `clearing the equipment route returns the item to the rule (${clr.status}; source=${back.source})`);
    if (clr.ok) eqOverrideId = null;
    const ng = await api.write('PUT', ep, { legs: [leg('Workshop', 'ProjectSite', 'Sea')] }, 'engine: NEG equipment route not starting at Supplier');
    chk('RCQ-E27', refused(ng) && /supplier/i.test(msg(ng)) ? true : refused(ng) ? 'OBSERVE' : false, `NEG: equipment manual route whose first leg is not Supplier → ${ng.status} ${msg(ng)} (refused for the reason "must start at Supplier" = PASS; refused for another reason = OBSERVE: a manual route may start at a Workshop)`);
    if (ng.ok) await api.write('PUT', ep, { legs: eqLegsBefore ?? [] }, 'engine: restore after negative');

    // switch off → project default again
    await upd({ isActive: false }, 'engine: deactivate');
    chk('RCQ-E28', R(await at()).source === 'ProjectDefault', `switching the rule off returns items to the project default (source=${R(await at()).source})`);
  } finally {
    if (eqOverrideId) await api.write('PUT', `/api/projects/${P}/equipment/purchase/${eqOverrideId}/route`, { legs: eqLegsBefore ?? [] }, 'engine cleanup: restore equipment route');
    if (skidTouched) await api.write('PUT', `/api/projects/${P}/skid-routes`, { pidId: skidTouched.pidId, skidModule: skidTouched.skidModule, fabricationLocation: null, routeTemplateId: null, reason: `${QA} CLEANUP`, resetManualShipToIds: [] }, 'engine cleanup: reset skid');
    if (skidEq) { const cur = ((await api.get(`/api/revisions/${skidEq.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((x: any) => x.revisionEquipmentID === skidEq.e.revisionEquipmentID); const rb = await api.write('PUT', `/api/revisions/${skidEq.R}/equipment/${skidEq.e.revisionEquipmentID}`, { ...(cur ?? skidEq.e), skidModule: skidEq.e.skidModule ?? null }, 'engine cleanup: take own probe off skid', 60000); chk('RCQ-B-skid-revert', rb.ok, `own probe skid restored (${rb.status})`); }
    await cleanup(api);
    const left = ((await cfg(api)).rules ?? []).filter((x: any) => OWN.test(x.name)).length;
    chk('RCQ-B-cleanup', left === 0, `own engine rules left: ${left}`);
    await sa.close();
    verdict('RCQ-B');
  }
});

// ===================================================================================================== C. Read-only consistency
test('RC requirements C: route + date consistency over all Purchase Guidance items (read-only)', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(300_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api;
  try {
    const items = ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
    const c = await cfg(api);
    const n = items.length; const bad = (id: string, list: any[], why: string) => chk(id, list.length === 0, `${why}: ${list.length}/${n} items break it${list.length ? ` e.g. ${list.slice(0, 3).map((i: any) => i.tagNumber).join(', ')}` : ''}`);
    const srcs = [...new Set(items.map(i => i.route?.source))];
    chk('RCQ-C01', srcs.every(s => /^(Equipment|Skid|Exception|Rule|ProjectDefault)/i.test(String(s))), `every item has a known route source: ${srcs.join(', ')} (${n} items)`);
    bad('RCQ-C02', items.filter(i => i.route?.source === 'ProjectDefault' && (i.route?.templateName !== 'Direct to Site' || i.route?.shipTo !== 'Project Site')), 'RCR-23: project default = Direct to Site, Ship To Project Site');
    bad('RCQ-C03', items.filter(i => i.route && (i.route.viaWorkshop ? i.route.shipTo !== 'TPS Workshop' || i.requiredAt !== 'Workshop' : i.route.shipTo !== 'Project Site' && i.route.shipTo !== i.effectiveShipTo)), 'RCR-42: via Workshop → Ship To TPS Workshop / required at Workshop; otherwise Project Site');
    bad('RCQ-C04', items.filter(i => { const l = i.route?.legs ?? []; return l.length && (l[0].fromType !== 'Supplier' || l.some((x: any, k: number) => k && x.fromType !== l[k - 1].toType)); }), 'RCR-41: legs start at Supplier and each leg starts where the last ended');
    const manual = items.filter(i => /^Equipment/i.test(String(i.route?.source)));
    chk('RCQ-C05b', manual.some(i => (i.route?.legs ?? []).some((l: any) => !l.transportMode)) ? 'OBSERVE' : true, `manual (User Override) routes with a leg that has no transport mode: ${manual.filter(i => (i.route?.legs ?? []).some((l: any) => !l.transportMode)).map(i => i.tagNumber).join(', ') || 'none'} (Q14 modes apply to configured routes; a manual leg without a mode cannot be looked up in the Route-Duration Table)`);
    bad('RCQ-C05', items.filter(i => !/^Equipment/i.test(String(i.route?.source)) && (i.route?.legs ?? []).some((l: any) => (l.toType === 'Workshop' && l.transportMode !== 'Air') || (l.toType === 'ProjectSite' && l.transportMode !== 'Sea'))), 'RCR-44: to Workshop by Air, to Project Site by Sea');
    bad('RCQ-C06', items.filter(i => { const l = i.route?.legs ?? []; return l.length && l.every((x: any) => x.durationWeeks != null) && Math.abs(l.reduce((s: number, x: any) => s + Number(x.durationWeeks), 0) - Number(i.route?.inboundWeeks ?? NaN)) > 0.01 && !i.route?.viaWorkshop; }), 'RCR-53: total route duration = sum of the leg durations (direct routes)');
    bad('RCQ-C07', items.filter(i => (i.route?.missingDurations ?? []).length && !['MissingInformation', 'Purchased', ''].includes(String(i.priority)) && !/Client|Not Required|Cancel/i.test(i.purchaseStatus)), 'RCR-64: a missing route duration makes the item Missing Information');
    bad('RCQ-C08', items.filter(i => i.latestPoDate && i.latestDispatchDate && i.leadTimeWeeks != null && day(i.latestPoDate) !== addDays(i.latestDispatchDate, -7 * Number(i.leadTimeWeeks))), 'RCR-60: Latest PO = Latest Dispatch − lead time (no procurement allowance)');
    bad('RCQ-C09', items.filter(i => i.requiredAt === 'Site' && !i.route?.viaWorkshop && i.latestDispatchDate && i.route?.inboundWeeks != null && day(i.latestDispatchDate) !== addDays(i.requiredDate, -Math.round(7 * Number(i.route.inboundWeeks)))), 'RCR-61: Direct to Site: Latest Dispatch = required (Client DAP) − total route duration');
    const act = (c.durations ?? []).filter((d: any) => d.isActive);
    bad('RCQ-C10', items.filter(i => (i.route?.legs ?? []).some((l: any) => l.durationWeeks != null && /table/i.test(String(l.durationSource ?? 'table')) && !act.some((d: any) => String(d.originCountry).toUpperCase() === String(l.fromCountry).toUpperCase() && String(d.destinationCountry).toUpperCase() === String(l.toCountry).toUpperCase() && d.transportMode === l.transportMode))), 'RCR-51: a leg duration from the table matches an ACTIVE row with the same origin, destination and mode');
    const timed = items.filter(i => (i.route?.legs ?? []).some((l: any) => l.durationWeeks != null)).length;
    chk('RCQ-C11', timed ? true : 'OBSERVE', `items with at least one timed leg: ${timed}/${n} (0 = no matching active durations yet; RCR-02 launch state)`);
  } finally { await sa.close(); verdict('RCQ-C'); }
});

// ===================================================================================================== D. Extra roles
test('RC requirements D: other roles are refused', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const ROLES = ['engineer', 'clientAdmin', 'installation', 'workshop', 'partner', 'plantOwner', 'pd', 'external', 'affiliate', 'expert', 'epc', 'globalAgent'] as const;
  for (const role of ROLES) {
    if (!hasCreds(role as any)) { chk(`RCQ-R-${role}`, 'BLOCKED', 'no credentials in .env'); continue; }
    let r: any;
    try { r = await apiAs(browser, role as any); } catch (e: any) { chk(`RCQ-R-${role}`, 'BLOCKED', `login failed: ${String(e.message).slice(0, 120)}`); continue; }
    try {
      const g = await r.api.get(RC);
      // one write per tab, each a harmless own-named inactive record; any that slips through is deleted by the Super Admin cleanup below
      const ws: string[] = []; let anyOk = false;
      for (const [k, body] of [['rules', rule({ name: `${QA} ROLE ${role}`, routeTemplateId: 1 })], ['templates', tpl({ code: `${CODE}_R_${role.toUpperCase()}` })], ['locations', loc({ name: `${QA} ROLE ${role}` })], ['durations', dur({ notes: `${QA} ROLE ${role}`, destinationCountry: `QA-${role.toUpperCase()}` })]] as const) {
        const w = await r.api.write('POST', `${RC}/${k}`, body, `route configurator: role ${role} must be refused (${k})`).catch((e: any) => ({ status: -1, ok: false, text: String(e) }));
        ws.push(`${k} ${w.status}`); anyOk = anyOk || w.ok;
      }
      const ord = await r.api.write('PUT', `${RC}/rules/order`, { ruleIds: [] }, `route configurator: role ${role} reorder must be refused`).catch((e: any) => ({ status: -1, ok: false }));
      await r.page.goto(`${ENV.baseUrl}/route-configurator`); await r.page.waitForTimeout(3500);
      const url = r.page.url(); const nav = await r.page.locator('button:has-text("Route Configurator"), a:has-text("Route Configurator")').count();
      const newBtn = await r.page.getByRole('button', { name: /New Rule/ }).count();
      await r.page.screenshot({ path: `${OUT}/rcq_role_${role}.png` }).catch(() => {});
      chk(`RCQ-R-${role}`, g.status === 403 && !anyOk && !ord.ok && !url.includes('/route-configurator') && nav === 0 && newBtn === 0,
        `RCR-01 ${role}: GET ${g.status}; POST ${ws.join(', ')}; reorder ${ord.status}; direct URL → ${url.replace(ENV.baseUrl, '')}; menu link ${nav}; New Rule button ${newBtn}`);
    } finally { await r.close(); }
  }
  const sa = await apiAs(browser, 'superAdmin'); await cleanup(sa.api); await sa.close();
  verdict('RCQ-D');
});

// ===================================================================================================== F. User questions (10 Dec 2026)
// Each check answers one of the user's questions on how the engine behaves. Own rules only (scoped to the own QA PG2 system title),
// own probe item on own skid QRC, equipment route restored, everything reset in finally.
test('RC requirements F: user questions on priority, overrides, inactive rules, defaults, conditions', { tag: ['@regression', '@route_configurator'] }, async ({ browser }) => {
  test.setTimeout(1_500_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  let skidEq: any = null; let skid: any = null; let eqId: number | null = null; let eqLegs: any[] | null = null;
  try {
    await cleanup(api);
    const fx = await ensureFixture(api);
    const title = (await api.get(`/api/projects/${P}`)).body?.pids?.find((p: any) => p.pidId === fx.pidId)?.title as string;
    const c0 = await cfg(api);
    const T = (code: string) => (c0.templates ?? []).find((t: any) => t.code === code)?.routeTemplateId;
    const ext = (c0.rules ?? []).filter((x: any) => x.isActive && !OWN.test(x.name));
    chk('RCQ-F00', true, `other ACTIVE rules: ${ext.map((x: any) => `#${x.priority} ${x.name} exception=${x.isException} conds=${JSON.stringify(x.conditions)} template=${x.routeTemplateId} fab=${x.fabricationLocation}`).join(' | ') || 'none'}`);
    const pg = async () => ((await api.get(`/api/projects/${P}/purchase-guidance`)).body?.items ?? []) as any[];
    const R = (i: any) => i?.route ?? {};
    const own0 = (await pg()).filter(i => TAGS.includes(i.tagNumber));
    const probe = own0.find(i => !/Equipment|Skid/i.test(R(i).source)) ?? own0[0]; const tag = probe.tagNumber;
    const at = async () => (await pg()).find(i => i.tagNumber === tag);
    const show = (i: any) => `source=${R(i).source} rule=${R(i).ruleName ?? '-'} template=${R(i).templateName} fab=${R(i).fabricationLocation ?? '-'} shipTo=${R(i).shipTo} legs=${(R(i).legs ?? []).map((l: any) => `${l.fromType}>${l.toType}:${l.transportMode ?? '-'}:${l.durationWeeks ?? '?'}wk`).join(' ')} missing=${JSON.stringify(R(i).missingDurations ?? [])} ruleLead=${R(i).ruleLeadTimeWeeks ?? '-'} lead=${i?.leadTimeWeeks ?? '-'}(${i?.leadTimeSource ?? '-'})`;
    const cond = (values: string[], operator = 'equals', field = 'systemTitle') => ({ field, operator, values });
    const ids: Record<string, number> = {};
    const mk = async (k: string, o: any) => { const r = await postRule(api, rule({ name: `${QA} ${k}`, conditions: [cond([title])], ...o }), `F: rule ${k}`); ids[k] = byName((await cfg(api)).rules, `${QA} ${k}`)?.routeRuleId; return r; };
    const set = async (k: string, o: any) => putRule(api, ids[k], rule({ name: `${QA} ${k}`, conditions: [cond([title])], ...o }), `F: update ${k}`);
    const offAll = async () => { for (const k of Object.keys(ids)) await set(k, { isActive: false, routeTemplateId: T('DIRECT_TO_SITE') }); };

    // Q5/Q6: no own active rule → project default Direct to Site, Sea, durations from the table
    let i = await at();
    chk('RCQ-F01', R(i).source === 'ProjectDefault' && R(i).templateName === 'Direct to Site', `Q5 no active rule matches → ${show(i)}`);
    const dts = (c0.templates ?? []).find((t: any) => t.code === 'DIRECT_TO_SITE');
    chk('RCQ-F02', (R(i).legs ?? []).length === 1 && R(i).legs[0].transportMode === 'Sea' && dts?.legs?.[0]?.transportMode === 'Sea', `Q6 Direct to Site default mode: template leg ${dts?.legs?.map((l: any) => `${l.fromType}>${l.toType}:${l.transportMode}`).join(' ')}; item leg mode ${R(i).legs?.[0]?.transportMode}`);
    chk('RCQ-F03', true, `Q5 templates/locations/durations still used without rules: leg duration ${R(i).legs?.[0]?.durationWeeks ?? 'none'} wk (${R(i).legs?.[0]?.durationSource ?? '-'}), missing ${JSON.stringify(R(i).missingDurations ?? [])}, from ${R(i).legs?.[0]?.fromCountry ?? '-'} to ${R(i).legs?.[0]?.toCountry ?? '-'}`);
    await page.goto(`${ENV.baseUrl}/route-configurator`); await page.waitForTimeout(3500);
    const helpTxt = flat(await page.locator('main').innerText()).match(/New rules are created[^.]*\.[^.]*\./)?.[0] ?? '';
    chk('RCQ-F04', /entered manually/i.test(helpTxt) && R(i).source === 'ProjectDefault' ? 'OBSERVE' : true, `Q5 screen text "${helpTxt}" vs engine: item with no matching rule gets ${R(i).source} / ${R(i).templateName} automatically`);

    // Q10: new rule Active default
    await page.getByRole('button', { name: /New Rule/ }).click(); await page.waitForTimeout(900);
    const dlg = page.locator('div.fixed.inset-0').last();
    const activeBox = dlg.locator('label', { hasText: /^\s*Active/i }).locator('input[type=checkbox]').first();
    const activeDefault = await activeBox.isChecked().catch(() => null);
    const shipFromTag = await dlg.locator('label, div').filter({ hasText: /^Ship From/i }).last().locator('input, select').first().evaluate((e: any) => `${e.tagName}:${e.type ?? ''}:${e.getAttribute('list') ?? ''}`).catch(() => '?');
    await dlg.getByRole('button', { name: 'Cancel' }).click().catch(() => {}); await page.keyboard.press('Escape');
    let r = await api.write('POST', `${RC}/rules`, (({ isActive, ...x }) => x)(rule({ name: `${QA} NO ACTIVE FLAG`, routeTemplateId: T('VIA_WORKSHOP') })), 'F: rule without isActive');
    const naf = byName((await cfg(api)).rules, `${QA} NO ACTIVE FLAG`);
    chk('RCQ-F05', activeDefault === false && (!naf || naf.isActive === false), `Q10 new rule: Active box ticked by default=${activeDefault}; API without isActive → ${r.status}, saved isActive=${naf?.isActive}`);

    // Q3: inactive rule above an active one is skipped; Q1: first active match wins, outcomes not merged
    await mk('A', { isActive: false, routeTemplateId: T('VIA_WORKSHOP') });
    await mk('B', { isActive: true, routeTemplateId: T('VIA_DENMARK_DIRECT') });
    i = await at();
    chk('RCQ-F06', String(R(i).ruleName).toUpperCase() === `${QA} B`.toUpperCase(), `Q3 inactive rule A (above) skipped, active rule B used → ${show(i)}`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP') });
    await set('B', { isActive: true, routeTemplateId: T('VIA_DENMARK_DIRECT'), typicalLeadTimeWeeks: 9, fabricationLocation: 'ClientSite' });
    i = await at();
    chk('RCQ-F07', String(R(i).ruleName).toUpperCase() === `${QA} A`.toUpperCase() && R(i).templateName === 'Via Workshop', `Q1 two active matching rules → the higher one (A) wins → ${show(i)}`);
    chk('RCQ-F08', R(i).ruleLeadTimeWeeks == null ? true : 'OBSERVE', `Q1 rule A sets only a template; lower rule B also sets lead time 9 and Fabrication Client Site → item ruleLead=${R(i).ruleLeadTimeWeeks} (${i?.leadTimeSource}) fab=${R(i).fabricationLocation}. A value from the LOWER rule is used = outcomes are merged per field, not taken from one winning rule`);
    // two exception rules → the higher exception wins; an exception below a normal rule beats it
    await set('B', { isActive: true, isException: true, routeTemplateId: T('VIA_DENMARK_DIRECT') });
    i = await at();
    chk('RCQ-F09', String(R(i).ruleName).toUpperCase() === `${QA} B`.toUpperCase() ? 'OBSERVE' : true, `Q1/Q4 exception rule B placed BELOW normal rule A → winner ${R(i).ruleName} (${R(i).source}) — Q15 has no exception level`);
    await set('A', { isActive: true, isException: true, routeTemplateId: T('VIA_WORKSHOP') });
    i = await at();
    chk('RCQ-F10', String(R(i).ruleName).toUpperCase() === `${QA} A`.toUpperCase(), `Q1 two exception rules → the higher one wins → ${R(i).ruleName} (${R(i).source})`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP') }); await set('B', { isActive: false, routeTemplateId: T('VIA_DENMARK_DIRECT') });

    // Q9: active rule choosing Direct to Site; rule choosing an INACTIVE template
    await set('A', { isActive: true, routeTemplateId: T('DIRECT_TO_SITE') });
    i = await at();
    chk('RCQ-F11', /Rule/.test(R(i).source) && R(i).templateName === 'Direct to Site', `Q9 active rule with outcome Direct to Site → ${show(i)}`);
    r = await api.write('POST', `${RC}/templates`, tpl({ code: `${CODE}_INACT`, name: `${QA} INACTIVE TPL`, isActive: false }), 'F: inactive template');
    const inT = ((await cfg(api)).templates ?? []).find((t: any) => t.code === `${CODE}_INACT`)?.routeTemplateId;
    const rr = await set('A', { isActive: true, routeTemplateId: inT });
    i = await at();
    chk('RCQ-F12', rr.ok && R(i).templateName === `${QA} INACTIVE TPL` ? 'OBSERVE' : true, `Q9 active rule pointing to an INACTIVE template → save ${rr.status}; item uses ${show(i)}`);

    // Q7: Via Workshop + Fabrication Client Site in one rule, and Direct to Site + Fabrication TPS Workshop
    const vw = await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP'), fabricationLocation: 'ClientSite' });
    i = await at();
    chk('RCQ-F13', !vw.ok ? true : 'OBSERVE', `Q7 rule Via Workshop + Fabrication Client Site → save ${vw.status} ${msg(vw)}; item ${show(i)}`);
    const dw = await set('A', { isActive: true, routeTemplateId: T('DIRECT_TO_SITE'), fabricationLocation: 'Workshop' });
    i = await at();
    chk('RCQ-F14', !dw.ok ? true : 'OBSERVE', `Q7 rule Direct to Site + Fabrication TPS Workshop → save ${dw.status} ${msg(dw)}; item ${show(i)}`);

    // Q8: Ship From on a rule is free text (typo accepted?)
    const sf = await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP'), shipFrom: 'Denmrk' });
    i = await at();
    chk('RCQ-F15', sf.ok ? 'OBSERVE' : true, `Q8 rule Ship From "Denmrk" (typo, not a country) → save ${sf.status} ${msg(sf)}; UI control ${shipFromTag}; item ruleShipFrom=${R(i).ruleShipFrom} effectiveShipFrom=${i?.effectiveShipFrom ?? '-'}`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP') });

    // Q12: no conditions = every item; several values = any; several lines = all
    r = await postRule(api, rule({ name: `${QA} ALWAYS`, isActive: false, conditions: [], routeTemplateId: T('VIA_WORKSHOP') }), 'F: rule with no conditions');
    const alw = byName((await cfg(api)).rules, `${QA} ALWAYS`);
    chk('RCQ-F16', r.ok && (alw?.conditions ?? []).length === 0, `Q12 rule with no conditions saves (${r.status}); shown as "Always" (kept INACTIVE: active it would match every item in every project)`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP'), conditions: [cond(['QA-NONE', title.toLowerCase()]), cond([String(fx.supplier ?? '').slice(0, 3) || 'a'], 'contains', 'supplier')] });
    i = await at();
    chk('RCQ-F17', /Rule/.test(R(i).source), `Q12 line 1 any of [QA-NONE, title in lower case] AND line 2 supplier contains "${String(fx.supplier ?? '').slice(0, 3)}" → ${R(i).source} ${R(i).ruleName ?? ''}`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP'), conditions: [cond([title]), cond(['QA-NO-SUPPLIER'], 'equals', 'supplier')] });
    i = await at();
    chk('RCQ-F18', R(i).source !== 'Rule' || String(R(i).ruleName).toUpperCase() !== `${QA} A`.toUpperCase(), `Q12 one of two lines fails → rule does not match → ${R(i).source}`);
    await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP') });

    // Q4 + Q11 + Q2: ladder on the probe; condition "Fabrication location" reads the Skid/Module override
    let sk = (await api.get(`/api/projects/${P}/skid-routes`)).body?.skids ?? [];
    skid = sk.find((s: any) => s.pidId === fx.pidId && s.skidModule != null);
    if (!skid) {
      const e = ((await api.get(`/api/revisions/${fx.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((x: any) => x.tagNumber === tag);
      const sr = e ? await api.write('PUT', `/api/revisions/${fx.R}/equipment/${e.revisionEquipmentID}`, { ...e, skidModule: 'QRC' }, 'F: own probe on skid QRC', 60000) : { ok: false } as any;
      if (sr.ok) skidEq = { R: fx.R, e };
      skid = ((await api.get(`/api/projects/${P}/skid-routes`)).body?.skids ?? []).find((s: any) => s.pidId === fx.pidId && s.skidModule != null);
    }
    if (!skid) chk('RCQ-F20', 'BLOCKED', 'own probe could not be put on a Skid/Module');
    else {
      const sb = (o: any) => ({ pidId: skid.pidId, skidModule: skid.skidModule, fabricationLocation: null, routeTemplateId: null, reason: `${QA} F`, resetManualShipToIds: [], ...o });
      const resetSkid = () => api.write('PUT', `/api/projects/${P}/skid-routes`, sb({}), 'F: reset skid', 60000);
      chk('RCQ-F19', /Rule/.test(R(await at()).source), `Q4 step 1 normal rule only → ${R(await at()).source}`);
      let s = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ routeTemplateId: T('DIRECT_TO_SITE') }), 'F: NEG skid override template only', 60000);
      chk('RCQ-F20a', !s.ok, `Q2 Skid/Module override with a template but no Fabrication Location → ${s.status} ${msg(s)}`);
      s = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ routeTemplateId: T('DIRECT_TO_SITE'), fabricationLocation: 'ClientSite' }), 'F: skid override', 60000);
      i = await at();
      const t1 = /Exception/.test(R(i).source) && !OWN.test(String(R(i).ruleName));
      chk('RCQ-F20', s.ok && /Skid/.test(R(i).source) ? true : t1 ? 'OBSERVE' : false, `Q4 step 2 + Skid/Module override (Client Site, Direct to Site, ${s.status}) → ${show(i)}${t1 ? ' — another user\'s ACTIVE exception rule whose condition is "Fabrication location" wins over EVERY Skid/Module override that sets a fabrication' : ''}`);
      await set('B', { isActive: true, isException: true, routeTemplateId: T('VIA_DENMARK_DIRECT') });
      i = await at();
      chk('RCQ-F21', /Exception/.test(R(i).source) ? 'OBSERVE' : true, `Q4 step 3 + exception rule → ${R(i).source} ${R(i).ruleName ?? ''} (app: exception beats Skid/Module override; Q15: Skid/Module override beats every rule)`);
      eqId = probe.revisionEquipmentId; const ep = `/api/projects/${P}/equipment/purchase/${eqId}/route`;
      eqLegs = (await api.get(ep)).body?.legs ?? [];
      const ov = await api.write('PUT', ep, { legs: [leg('Supplier', 'ProjectSite', 'Sea')] }, 'F: equipment manual route');
      i = await at();
      chk('RCQ-F22', ov.ok && /Equipment/.test(R(i).source), `Q4 step 4 + equipment manual route beats all → ${R(i).source} (${R(i).sourceLabel})`);
      await api.write('PUT', ep, { legs: eqLegs }, 'F: restore equipment route'); eqId = null;
      await set('B', { isActive: false, routeTemplateId: T('VIA_DENMARK_DIRECT') });
      // skid override with ONLY a fabrication location (no template)
      s = await api.write('PUT', `/api/projects/${P}/skid-routes`, sb({ fabricationLocation: 'Workshop' }), 'F: skid override fabrication only', 60000);
      i = await at();
      chk('RCQ-F23', true, `Q11 Skid/Module override with only Fabrication = TPS Workshop (${s.status}) → ${show(i)}`);
      // condition reads the skid fabrication: exception rule "Fabrication location = Workshop" (exception so it is not hidden below the skid level)
      await set('B', { isActive: true, isException: true, routeTemplateId: T('VIA_DENMARK_WORKSHOP'), conditions: [cond(['Workshop'], 'equals', 'fabricationLocation')] });
      i = await at();
      chk('RCQ-F24', String(R(i).ruleName).toUpperCase() === `${QA} B`.toUpperCase() || (/Exception/.test(R(i).source) && !OWN.test(String(R(i).ruleName))), `Q11 condition "Fabrication location = Workshop" matches the Skid/Module fabrication override → ${show(i)}`);
      await resetSkid();
      i = await at();
      chk('RCQ-F25', String(R(i).ruleName).toUpperCase() !== `${QA} B`.toUpperCase(), `Q11 skid fabrication override removed → the fabrication condition no longer matches, even though rule A's template is Via Workshop → ${R(i).source} ${R(i).ruleName ?? ''}`);
      await set('A', { isActive: true, routeTemplateId: null, fabricationLocation: 'Workshop' });
      i = await at();
      chk('RCQ-F26', String(R(i).ruleName).toUpperCase() !== `${QA} B`.toUpperCase(), `Q11 rule A OUTCOME Fabrication = TPS Workshop does not feed rule B's CONDITION (outcomes never chain) → winner ${R(i).ruleName} fab=${R(i).fabricationLocation} template=${R(i).templateName}`);
      await set('B', { isActive: false, routeTemplateId: T('VIA_DENMARK_DIRECT') });
      await set('A', { isActive: true, routeTemplateId: T('VIA_WORKSHOP') });
      // Q2: who can use the overrides (read + preview only, nothing saved by other roles)
      for (const role of ['engineer', 'clientAdmin', 'installation', 'workshop', 'partner', 'plantOwner'] as const) {
        if (!hasCreds(role as any)) { chk(`RCQ-F27-${role}`, 'BLOCKED', 'no credentials'); continue; }
        let ra: any; try { ra = await apiAs(browser, role as any); } catch (e: any) { chk(`RCQ-F27-${role}`, 'BLOCKED', `login failed: ${String(e.message).slice(0, 100)}`); continue; }
        try {
          const safe = async (f: () => Promise<any>) => { try { return await f(); } catch (e: any) { return { status: `error ${String(e.message).slice(0, 40)}` }; } };
          const gs = await safe(() => ra.api.get(`/api/projects/${P}/skid-routes`));
          const pv = await safe(() => ra.api.write('POST', `/api/projects/${P}/skid-routes/preview`, sb({ routeTemplateId: T('DIRECT_TO_SITE'), fabricationLocation: 'ClientSite' }), `F: ${role} skid preview (no save)`));
          const ge = await safe(() => ra.api.get(`/api/projects/${P}/equipment/purchase/${probe.revisionEquipmentId}/route`));
          const gp = await safe(() => ra.api.get(`/api/projects/${P}/purchase-guidance`));
          chk(`RCQ-F27-${role}`, true, `Q2 ${role}: skid-routes GET ${gs.status}, skid preview ${pv.status}, equipment route GET ${ge.status}, purchase guidance GET ${gp.status}`);
        } finally { await ra.close().catch(() => {}); }
      }
    }
    await offAll();
    i = await at();
    chk('RCQ-F28', R(i).source === 'ProjectDefault', `all own rules off again → ${R(i).source}`);
  } finally {
    if (eqId) await api.write('PUT', `/api/projects/${P}/equipment/purchase/${eqId}/route`, { legs: eqLegs ?? [] }, 'F cleanup: restore equipment route');
    if (skid) await api.write('PUT', `/api/projects/${P}/skid-routes`, { pidId: skid.pidId, skidModule: skid.skidModule, fabricationLocation: null, routeTemplateId: null, reason: `${QA} CLEANUP`, resetManualShipToIds: [] }, 'F cleanup: reset skid', 60000).catch(() => {});
    if (skidEq) { const cur = ((await api.get(`/api/revisions/${skidEq.R}/equipment`, { pageSize: 100 })).body?.items ?? []).find((x: any) => x.revisionEquipmentID === skidEq.e.revisionEquipmentID); const rb = await api.write('PUT', `/api/revisions/${skidEq.R}/equipment/${skidEq.e.revisionEquipmentID}`, { ...(cur ?? skidEq.e), skidModule: skidEq.e.skidModule ?? null }, 'F cleanup: probe off skid', 60000); chk('RCQ-F-skid-revert', rb.ok, `own probe skid restored (${rb.status})`); }
    await cleanup(api);
    const left = (await cfg(api)); const n = (['rules', 'templates'] as Kind[]).reduce((s, k) => s + (left[k] ?? []).filter((x: any) => OWN.test(NAME_OF[k](x))).length, 0);
    chk('RCQ-F-cleanup', n === 0, `own records left: ${n}`);
    await sa.close();
    verdict('RCQ-F');
  }
});
