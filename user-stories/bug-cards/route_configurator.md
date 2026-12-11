# Bug cards — Route Configurator

Spec: `tests/route_configurator_module/route-configurator.spec.ts`; cases: `tests/route_configurator_module/ROUTE_CONFIGURATOR_TEST_CASES.md`.

### BC-RC-001: Route Configurator full pass (Locations, Durations, Templates, Rules, role guard)
**Task / source:** Purchase Guidance & Delivery Planning PDFs + developer video, 09 Dec 2026
**Where:** MASTER DATA → Route Configurator (Super Admin)
**Status:** Functional checks pass (as of 09 Dec 2026); UI consistency defects BC-RC-002..011 found by manual testing the same day
**Steps:** CRUD + validation on all four tabs with own "QA RC" / QA_RC_ records; role probes for engineer, clientAdmin, workshop, plantOwner
**Expected / Actual:** all validations hold (empty/whitespace/negative/duplicate-by-case refused, new items inactive, System templates locked, 6-leg cap, leg chaining); other roles get 403 + redirect
**Re-run:** `SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | PASS 67/67 + roles 4/4 | automation (did not flag the native delete confirm; case-duplicate check covered Locations/Durations, not Rules)
**Test data left:** none (own records deleted by exact prefix)

### BC-RC-002: Validation shown as a banner above the buttons, not inline under the field
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Medium
**Steps:** New Rule: Save with empty Name, or with no outcome
**Expected:** red border + message under the field / Outcomes section, as in other modules
**Actual:** UI: messages "Rule name is required." / "A rule needs at least one outcome…" / "Item class code: enter at least one value." appear in one pink banner above Cancel/Save; field not marked
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-003: "Rule name is required." stays after the name is typed
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Medium
**Steps:** Save with empty name, then type a name and edit other fields
**Expected:** message clears once Name has a value
**Actual:** UI: name filled, banner still says "Rule name is required."
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-004: Dropdown placeholder "— None —" instead of "Select …"
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** New Rule → Outcomes → Route template / Fabrication location
**Expected:** "Select Route Template" / "Select Fabrication Location" like other modules
**Actual:** UI: "— None —" as placeholder and first option
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-005: Condition row overflows the dialog after Add condition; operator/value cut off, no labels
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Medium
**Steps:** New Rule → + Add condition
**Expected:** field · operator · value · delete inside the dialog, labelled
**Actual:** UI: operator list (is / is not / contains) hangs outside the dialog; value hidden; horizontal scrollbar in the form; purpose of the row unclear
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-006: Ship From is free text; any value and case accepted
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** New Rule → Ship From → type "denmark" or any text → Save
**Expected:** country dropdown (same list as Plant Owner sites)
**Actual:** UI: plain input; "denmark" saved lower case; PG view then reports "denmark (country unknown)". Same root as BC-PG-005
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-007: Label casing mixed; entered values not upper case
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** New Rule dialog / Rules table
**Expected:** field labels upper case like section labels and existing modules; values shown upper case
**Actual:** UI: "Route template", "Fabrication location", "Typical lead time (weeks)" vs "Ship From" vs NAME/OUTCOMES; values "Test 1", "denmark" kept as typed
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-008: Rules table has a "#" serial-number column
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** Route Configurator → Rules
**Expected:** no S No column, as on other list screens
**Actual:** UI: "#" column with numbers + up/down reorder arrows. Question: reorder control must move if the column goes (rule order decides the winner)
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-009: Two conditions: delete icon overlaps the value box; form 1554 px wide in a 768 px dialog
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Medium
**Steps:** New/Edit Rule → + Add condition twice → scroll right
**Expected:** row fits the dialog
**Actual:** UI: bin icon on top of "Type a value"; labels/outcomes scroll out of view; error banner names no row. Reproduced by zz-rc-overlap-probe (cancelled, nothing saved)
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-010: Delete rule uses the browser's native confirm()
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** Rules → bin icon
**Expected:** app's own confirmation dialog, like Archive PO Package / Review Milestone Changes
**Actual:** UI: "dev.liveaccess.ai says — Delete the rule \"Test1\"? This can't be undone." OK/Cancel (dialog type confirm, no in-app modal). Cancel pressed, nothing deleted. Same pattern as BC-PG-012
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-011: The same rule name can be saved twice (exact or case-only), no warning
**Task / source:** manual UI review by the user, 09 Dec 2026 (screenshots in the artifact "Route Configurator Bug Report")
**Where:** MASTER DATA → Route Configurator → Rules (Super Admin)
**Status:** Not Fixed (as of 09 Dec 2026) — severity Low
**Steps:** Rules list
**Expected:** refused, as for Locations (RC-22) and Durations (RC-40)
**Actual:** UI: "Test1" and "test1" both saved and active; automation 09 Dec 2026: two rules with the exact name "QA RC DUP 875616" both saved with "Rule created", no warning (both deleted)
**Re-run:** manual; overlap and delete prompt: `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-overlap-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | manual (user) + automation check

### BC-RC-012: Route Template Sort order accepts a negative number
- Status: Not fixed (09 Dec 2026). Severity: Low.
- Steps: Route Templates → New/Edit Template → SORT ORDER -23 → Save.
- Expected: only 0 or positive whole numbers; inline error otherwise.
- Actual: saved silently; API stores sortOrder -23 (verified on own QA_RC_NEG_* template, then deleted).
- Probe: zz-rc-overlap-probe.spec.ts "negative sort".

### BC-RC-013: Templates info line doesn't say custom templates can be deleted
- Status: Not fixed (09 Dec 2026). Severity: Low.
- Actual: info line only reads "Standard (System) templates can be edited or deactivated but not deleted, and their code is fixed."; custom templates can be deleted ("Route template deleted" toast) but this is not stated.
- Expected: line covers custom templates too (edit, deactivate, delete).
- Also: template delete uses native confirm "Delete the route template "…"? This can't be undone." (same as BC-RC-010).

### BC-RC-014: New-record defaults differ between tabs
- Status: Not fixed (09 Dec 2026, script). Low. New Rule inactive, no order field; New Template Active + Sort order 50; Location/Duration Active.

### BC-RC-015: Country fields use browser datalist, still free text
- Status: Not fixed (09 Dec 2026, script). Low. Location COUNTRY (list=route-location-countries, 10 options) and Duration ORIGIN/DESTINATION (list=route-duration-countries); "QAZLAND…" saved.

### BC-RC-016: Ticking Default on a location silently replaces the existing default
- Status: Not fixed (09 Dec 2026, tester screenshots; not re-run, every type already has a default so a test save would change a non-own record). Medium. Only static text "(one default per type)".

### BC-RC-017: Route Duration accepts 0.4 weeks
- Status: Not fixed / question (09 Dec 2026, script). Low. Stored 0.4; input step=0.5 min=0.

### BC-RC-018: Same origin and destination country accepted (Sea)
- Status: Not fixed / question (09 Dec 2026, script). Low. Own QAZLAND→QAZLAND Sea saved, deleted.

History 09 Dec 2026: BC-RC-002 banner also in Templates/Locations/Durations (+ "An inactive location can't be the default."); BC-RC-004 also Template leg Mode "—"; BC-RC-010 also Delete duration and Delete template native confirm.

### BC-RC-019: Route Template validation as banner ("Code and name are required.") — Not fixed, Medium (09 Dec 2026, script)
### BC-RC-020: Route Template leg Mode empty value is only "—" — Not fixed, Low
### BC-RC-021: Location validation as banner ("Name is required.", "An inactive location can't be the default.") — Not fixed, Medium
### BC-RC-022: Route Duration validation as one combined banner — Not fixed, Medium
### BC-RC-023: Delete duration uses native browser confirm — Not fixed, Low (script, own row)
(Split out of BC-RC-002 / 004 / 010 at the tester's request so each reported point has its own card.)

### Spec check vs client doc section 5 (09 Dec 2026, read-only probe "spec coverage")
- Missing conditions: Supplier region (e.g. Europe), Consolidation required. No explicit System/Skid type (only "System (P&ID title)", "Equipment type").
- Missing outcomes: Ship To, Transit duration, Procurement allowance. Fabrication location limited to TPS Workshop / Client Site.
- Precedence: app shows 5 fixed levels; spec has 7. "System/skid-type default" and "Supplier/manufacturer rule" are merged into one top-to-bottom list; "System default" absent; exception = any rule flagged, not only item family.
- Priority: up/down order exists (priority 1..n), but whole rule is first-match-wins, so per-outcome priority between two rules is unclear (question).
- Verified downstream: all 503 PG items on 2609-01 use rule "Test1" (lead time 10, source Rule, template Direct to Site); rule 2 "test1" route Via Workshop never applied → first-match-wins per rule. Skid-routes endpoint 200, no overrides. No standard template ends at Workshop. Procurement allowance absent from PG item data.
- Totals (updated 09 Dec 2026): 30 requirements: 13 implemented, 10 partial, 7 missing = 60% (impl 1, partial 0.5). Conditions 72%, Outcomes 50%, Examples 58%, Precedence 57%, Priority 50%.
- Level 1 equipment override VERIFIED: PG "+ Add route" → Planned Shipment Route on own QPG2-ABV001 → source "Equipment route (User Override)" beats rule Test1; cleared, back to Rule.
- Minor: Fabrication location condition shows raw WORKSHOP / CLIENTSITE vs outcome "TPS Workshop" / "Client Site".
- Gap report artifact: "Route Configurator vs Client Spec: Gap Report" (slug 1fee50df-c651-4f40-a94f-73690404e36e). 8 open questions listed there.
- Note: 09 Dec 2026 probe screenshots show Route Configurator labels/data now in upper case; re-check BC-RC-007.

### Checked, not reproduced: no toast when adding a rule
**Source:** user report, 09 Dec 2026
**Result:** dev shows "Rule created" (New Rule Save), "Rule updated" (Edit Save), "Rule deleted" (Delete), "Rule activated" (toggle). Own probe rules created and deleted by automation (zz-rc-overlap-probe.spec.ts "toast per action").
**Status:** Needs steps from the tester (which dialog / fields; whether the save failed)

History 10 Dec 2026 (requirements run, `route-configurator-requirements.spec.ts`): BC-RC-011 **Not fixed**: API accepts "QA RC … DUP" and the same name in lower case (both 200, 2 records, RCQ-N05). BC-RC-012 **Not fixed**: template sort order −5 accepted via API (RCQ-T09). BC-RC-015 **Fixed**: Location COUNTRY and Duration ORIGIN/DESTINATION are now fixed dropdowns (10 countries), see BC-RC-026 for the missing countries. BC-RC-017 **Not fixed**: 0.4 week still accepted (RCQ-D01). BC-RC-018 **Not fixed**: same origin and destination still accepted (RCQ-D02). BC-RC-007: labels, badges and values now upper case (RC-11 / RC-21 / RC-52 / RC-78 / RC-81 checks adjusted), treat as fixed.

### BC-RC-025: Route Configurator requirement coverage run (rules file + positive / negative / edge cases)
**Task / source:** user, 10 Dec 2026: cover 100% of the Route Configurator requirement in the client document "Purchase Guidance & Delivery Planning" (S5, Route-Duration notes, 18 Nov / 30 Nov answers) with positive, negative and edge cases
**Where:** Master Data → Route Configurator; engine checked on 2609-01 Purchase Guidance with own QPG2 tags
**Status:** Partially fixed (10 Dec 2026): 2 FAIL (BC-RC-011, BC-RC-012), 15 OBSERVE, 6 BLOCKED (roles without credentials); screens 68/68, roles 4/4, engine 30/0/5
**Steps:** see `tests/route_configurator_module/ROUTE_CONFIGURATOR_TEST_CASES.md`; rules in `ROUTE_CONFIGURATOR_RULES.md` (RCR-01..65)
**Expected:** every RCR rule holds
**Actual:** engine matches the client answers: inactive rule ignored, all conditions AND, values OR, case-insensitive, contains / notEquals, first active match wins, Ship To TPS Workshop for Via Workshop, legs Air to Workshop / Sea to site, Skid/Module override beats rule (reason required, preview, global rule unchanged, reset), equipment manual route beats all, project default Direct to Site. Latest PO = Latest Dispatch − lead time (no procurement allowance) on all 503 items. Differences from the client document (OBSERVE, open questions in the rules file): 5-level precedence incl. "Exception rules" vs Q15's 4 levels (an exception rule below a normal rule still wins); rule order arrows exist although Q15 says priorities are not configurable; no Supplier Region / Consolidation Required condition; a rule's lead time (12) overrides Master Equipment lead time (Q18 says Master Equipment); example 4 as a separate rule never fires (route already derived from fabrication); max 12 conditions per rule for 13 fields.
**Re-run:** `SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator-requirements.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:** 10 Dec 2026 | new UI items checked against the doc: Regions tab (supported by S5 ex.3 / Q14), System Types tab (supported by S5 'system or skid type'; 0 P&IDs assigned), Ship To outcome (supported by S5 ex.6 / Q14), Ship From dropdown (conflicts with Q14; 10-country list vs 44+ countries in Regions). All six example rules were switched ACTIVE by the user after creation | automation
**History:** 10 Dec 2026 | dev data reset through the UI (user request): TEST1, test3, Test1, TEST3, TEST6 deleted; six Section 5 example rules created inactive (Control Tops by Alfa Laval; Hot Water System; Valve Matrix; Europe + consolidation via Denmark and Workshop; Fabrication TPS Workshop; Fabrication Client Site). UI changed the same day: new Regions and System Types tabs, Supplier region / Consolidation required / System type conditions, Ship From country dropdown, Ship To outcome, Notes removed, help text now says each outcome comes from the first matching rule that sets it | automation
**History:** 10 Dec 2026 | block F (user questions): 25 PASS, 8 OBSERVE, Plant Owner step timed out (slow dev). New: outcomes merge across rules (F08), template + fabrication pairs contradict examples 4/5 (F13/F14), screen text "routes are entered manually" vs automatic Direct to Site (F04), rule pointing to an inactive template silently falls back to Direct to Site (F12), skid override needs a fabrication (F20a), Engineer can save skid + equipment overrides, dev TEST1 (active exception, fabrication condition) beats every Skid/Module override (F20). Questions re-validated to 8 in ROUTE_CONFIGURATOR_RULES.md | automation
**History:** 10 Dec 2026 | roles re-run (block D extended to all roles + all 4 tabs + reorder): engineer, clientAdmin, installation, workshop, partner, plantOwner PASS (GET 403, every POST 403, reorder 403, URL redirected, no menu link); pd, external, affiliate, expert, epc, globalAgent BLOCKED (no login in .env) | automation
**History:** 10 Dec 2026 | A 49/2/9, B 30/0/5, C 11/0/1, D 2/0/0/6 blocked; screens 68/0 after updating checks to the 10 Dec UI (country dropdown, upper case) | automation
**Test data left:** none (own QA RC records deleted, probe skid restored, equipment route restored)

### BC-RC-026: Country dropdown has only 10 countries (no Norway)
**Task / source:** found in BC-RC-025, 10 Dec 2026
**Status:** Open question (10 Dec 2026). Low/Medium.
**Steps:** Locations → New Location → COUNTRY; Route Durations → New Duration → ORIGIN / DESTINATION
**Expected:** any origin / destination country or region can be entered; durations are found by country/region (Q14)
**Actual:** UI: fixed list CHINA, DENMARK, FRANCE, GERMANY, ITALY, SWEDEN, SINGAPORE, UNITED KINGDOM, USA, VIETNAM. A project in Norway (or any other country) cannot get a duration row from the screen. API: free text still accepted (own "QALAND" rows saved by the spec)
**Re-run:** RC-12b in `route-configurator.spec.ts`

### BC-RC-027: API lets a rule point to an inactive Route Template
**Task / source:** RCQ-N12, 10 Dec 2026
**Status:** Not fixed (10 Dec 2026). Low.
**Steps:** POST `/api/route-configurator/rules` with `routeTemplateId` of an inactive template
**Expected:** refused (or at least hidden). Note: the UI also offers inactive templates, marked "(inactive)"
**Actual:** API 200, rule saved with the inactive template
**Re-run:** RCQ-N12

### BC-RC-028: A location can be saved without a country
**Task / source:** RCQ-L04, 10 Dec 2026
**Status:** Open question (10 Dec 2026). Low.
**Expected:** a location used in route legs needs a country, otherwise its legs can never be timed from the Route-Duration Table (Q14)
**Actual:** API 200 with `country: null`; UI COUNTRY shows "Optional"
**Re-run:** RCQ-L04

### BC-RC-029: Integration happy path Master Equipment → Route Configurator → Purchase Guidance
**Task / source:** user request 10 Dec 2026 (client doc S5, S6, S7, Q14, Q15, Q17, Q18, 30 Nov #1)
**Status:** Partially verified (10 Dec 2026). Blocked by BC-RC-030.
**Steps:** route-configurator-integration.spec.ts (all data entered through the screens)
**Result:** Master lead time and Ship From reach Purchase Guidance (source Master). S5 example 6 (Control Top + Alfa Laval → Direct to Site) works. S5 example 1 (Hot Water System → TPS Workshop, Via Workshop) works. The item-family exception is kept inside a Hot Water P&ID. Supplier→Workshop goes by Air and Workshop→Site by Sea. A Route Duration from the UI (SWEDEN→GERMANY Air 2 wk) times the leg: dispatch = required − 14 days, PO = dispatch − 8 wk master lead time, no procurement allowance. With two matching rules, the first match decides the whole route (Q15).
**Observe:** RCI-09: a rule can set its own Ship From (DENMARK), but the effective Ship From comes from the master (ALFA LAVAL KOLDING). Q14 says Ship From is a master-list field, so a Ship From on a rule is redundant or confusing.
**Not reached:** S5 example 3 (Europe + Consolidation → via Denmark), because of BC-RC-030.
**Re-run:** command in TASK_REGISTRY

### BC-RC-030: Route Configurator page crashes after Regions / System Types were removed
**Task / source:** found during the BC-RC-029 run, 10 Dec 2026
**Status:** Not fixed (10 Dec 2026). High (page unusable).
**Actual:** GET /api/route-configurator no longer returns `regions` or `systemTypes`. The condition fields systemType and supplierRegion are gone. /route-configurator shows "Something went wrong loading this page". The Areas-tab System type select has no Hot Water System option. Active rules "HOT WATER SYSTEM - TPS WORKSHOP", "VALVE MATRIX - TPS WORKSHOP" and "EUROPE + CONSOLIDATION - VIA DENMARK" still store systemType/supplierRegion conditions.
**Expected:** the page loads. Doc S5 lists system/skid type as a rule condition and example 3 uses Supplier Region = Europe, so these conditions are required. If the tabs are removed, the conditions must still have a source.
**Re-run:** zz-rc-systype-probe.spec.ts, then the integration spec

### BC-RC-031: Huge Typical lead time gave a generic "Failed to save the rule."
**Task / source:** tester's manual pass 10 Dec 2026
**Where:** Route Configurator → New Rule → Typical lead time (weeks)
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** reported: 99999999999999999999 → "Failed to save the rule.", API 400 "$.typicalLeadTimeWeeks: The input was not valid." Later build: "Typical lead time can be at most 104 weeks." under the field, no request sent (field max=104). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m04_DJ8MeWUf9uzV.png, mv_03_lead_overflow.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` (MV-03; deletes its rule by exact name if it ever saves)
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation

### BC-RC-032: "+ Add condition" was a link, not a button like the existing "+ New Rule"
**Task / source:** tester's manual pass 10 Dec 2026 ("keep that button as per existing")
**Where:** Route Configurator → New Rule
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** later build shows a solid "+ Add Condition" button matching "+ New Rule". Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m05_j9zgJAJm45xN.png, mv_04_add_condition.png
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation (screenshot)

### BC-RC-033: Typical lead time "+2" accepted silently (saved as 2); "-8" blocked
**Task / source:** tester's manual finding 10 Dec 2026; doc S3 "Durations must be positive"
**Where:** Route Configurator → New Rule → Typical lead time (weeks)
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** New Rule → name + Route Template → lead time "-8" → Save; then "+2" → Save
**Expected:** both signs treated alike: "+" refused with the field message (or not typeable)
**Actual / UI:** "-8" → "Typical lead time must be more than 0 weeks.", not saved. "+2" → no message, POST 200 with typicalLeadTimeWeeks 2, rule saved with 2 (input drops the "+"). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/rc_plus2_tester.png, rc_minus8_message.png
**Re-run:** `SHD=<tmp> npx playwright test tests/route_configurator_module/zz-rc-plus-lead.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Not Fixed | manual (tester) + automation
**Test data left:** none (own rule "QA RC PLUS <n>" deleted by exact name)

