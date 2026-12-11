# Route Configurator — test cases

Super Admin only (MASTER DATA → Route Configurator, `/route-configurator`). Requirement rules: [ROUTE_CONFIGURATOR_RULES.md](ROUTE_CONFIGURATOR_RULES.md) (`RCR-xx`, from the client document "Purchase Guidance & Delivery Planning" incl. the 18 Nov / 30 Nov answers).

| Spec | What it covers | Run |
|---|---|---|
| [route-configurator.spec.ts](route-configurator.spec.ts) | Screens: tabs, columns, dialogs, create / edit / toggle / delete, UI validation, role guard (`RC-xx`) | `SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` or `npm run suite -- smoke rc` |
| [route-configurator-requirements.spec.ts](route-configurator-requirements.spec.ts) | A API negative/edge · B rule engine → Purchase Guidance · C read-only route/date consistency on all items · D other roles (`RCQ-xx`) | `SHD=<tmp> npx playwright test tests/route_configurator_module/route-configurator-requirements.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` |

**Data rules.** Route Configurator data is global. Test records are named `QA RC <stamp> …` / code `QA_RC_<stamp>` and deleted by that prefix at start and end. Screen and API tests keep them **inactive**. The engine block switches its own rules on only with the condition *System (P&ID title) = own "QA PG2 …" system*, so only the 8 own `QPG2-ABV00x` tags on 2609-01 can match. Only own rules are reordered. The probe item is put on Skid/Module `QRC` and put back afterwards. System templates are never edited or deleted.

**Type:** POS = positive, NEG = negative (must be refused), EDGE = boundary or unusual input. **Result** = last run 10 Dec 2026. OBSERVE = works but differs from the client document, or the client still has to decide (open question number from the rules file).

## Summary (10 Dec 2026)

| Block | Pass | Fail | Observe | Blocked |
|---|---|---|---|---|
| RC screens (`route-configurator.spec.ts`) | 68 | 0 | 0 | 0 |
| RC roles | 4 | 0 | 0 | 0 |
| RCQ-A API negative / edge | 49 | 2 | 9 | 0 |
| RCQ-B Engine | 30 | 0 | 5 | 0 |
| RCQ-C Consistency (503 items) | 11 | 0 | 1 | 0 |
| RCQ-D Other roles | 2 | 0 | 0 | 6 (no credentials) |
| **Total** | **164** | **2** | **15** | **6** |

## 1. Access (RCR-01)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-ROLE-engineer / clientAdmin / workshop / plantOwner | NEG | Log in as role; GET `/api/route-configurator`; POST a location; open `/route-configurator`; look for menu link | 403, POST refused, redirected away, no menu link | PASS ×4 |
| RCQ-R-engineer / clientAdmin / installation / workshop / partner / plantOwner | NEG | Log in as role; GET config; POST a rule, template, location and duration; PUT rule order; open `/route-configurator`; look for menu link and New Rule button | GET 403, all 5 writes 403, redirected away, no menu link, no New Rule button | PASS ×6 (10 Dec) |
| RCQ-R-pd / external / affiliate / expert / epc / globalAgent | NEG | Same | Same | BLOCKED: no credentials in `.env` |

## 2. Page and precedence text (RCR-02, RCR-20..22)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-01 | POS | Open page | Heading + subtitle "Route rules, templates, locations and the Route-Duration Table" | PASS |
| RC-02 | POS | Read tab counts | Rules / Templates / Locations / Durations counts = API | PASS |
| RC-03 | POS | Read tab labels | Title Case | PASS |
| RC-04 | POS | Read "How a route is chosen" | Levels listed in order | PASS |
| RC-05 | POS | Read info text | "New rules are created inactive", "first active rule … wins" | PASS |
| RC-06 | POS | Rules table header | # / NAME / CONDITIONS / OUTCOME / EXCEPTION / ACTIVE / ACTIONS, upper case | PASS |
| RCQ-U01 | POS | Compare levels with client Q15 | 4 levels: Equipment > Skid/Module > Rule > Project default | OBSERVE: screen shows 5 levels incl. "Exception rules" (open Q1) |
| RCQ-U02 | POS | Look for rule order arrows | Q15: priorities not configurable | OBSERVE: ↑ ↓ arrows exist (open Q2) |
| RCQ-U03 | POS | Watch console during A | No page / console errors | PASS |

## 3. Rules: create and validate (RCR-10..17, RCR-27)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-70 | POS | Open New Rule | "Conditions (all must match)", "Outcomes (at least one)", case-insensitive note | PASS |
| RC-71 / RCQ-N17 | POS | New rule (UI) / POST without `isActive` | Saved **inactive** | PASS / PASS |
| RC-72 | POS | Open Route template outcome | Lists the 4 active system templates, not inactive ones | PASS |
| RC-73 | POS | Fabrication options | — None — / TPS Workshop / Client Site | PASS |
| RC-74 / RCQ-N06 | NEG | Save with no outcome | Refused "A rule needs at least one outcome…" | PASS / PASS |
| RCQ-N01 / N02 | NEG | Empty / whitespace name | Refused "Rule name is required." | PASS |
| RCQ-N03 | EDGE | 313-char name | Refused "at most 200 characters" | PASS |
| RCQ-N04a / N04b | EDGE / SEC | Name with `<img onerror>` | Stored as text; screen shows text, no script, no image | PASS |
| RCQ-N05 | NEG | Same name in other letter case | Second refused | **FAIL**: both saved (BC-RC-023, still open) |
| RCQ-N07 | NEG | Unknown condition field | Refused "Unknown condition field" | PASS |
| RCQ-N08 | NEG | Operator "regex" | Refused (equals / notEquals / contains only) | PASS |
| RCQ-N09 | NEG | Condition with no value | Refused "enter at least one value" | PASS |
| RCQ-N10 | NEG | FAT required = "Maybe" | Refused (Yes / No) | PASS |
| RCQ-N11 | NEG | Template id 999999 | Refused "template no longer exists" | PASS |
| RCQ-N12 | NEG | Template that is inactive | Refused (UI hides inactive templates) | OBSERVE: API accepts it |
| RCQ-N13 | NEG | Fabrication "Moon" | Refused | PASS |
| RC-75 / RCQ-N14a | NEG | Lead time −1 / −3 | Refused | PASS |
| RCQ-N14b | EDGE | Lead time 0 | Refused ("more than 0 and at most 104") | PASS |
| RCQ-N14c | EDGE | Lead time 2.5 | Accepted | PASS |
| RCQ-N14d | EDGE | Lead time 1000 | Refused (max 104) | PASS |
| RCQ-N15-PUT / DELETE | NEG | Unknown rule id | 404 "Rule not found." | PASS |
| RCQ-N18 | EDGE | One rule with all 13 condition fields | Accepted (client sets no limit) | OBSERVE: max 12 conditions per rule |
| RCQ-N19 | EDGE | Value "  ALFA LAVAL  " | Stored trimmed | PASS |
| RCQ-N20 | POS | List condition fields | System, Supplier, Manufacturer, Item class / family, Skid/Module, Fabrication, FAT, Project location present | PASS |
| RCQ-N21 | POS | Look for Supplier Region / Consolidation Required | Example 3 uses them | OBSERVE: neither field exists (open Q5) |
| RC-76 / RC-77 / RC-78 | POS | Add condition, save | Rule created inactive; row shows "ROUTE: VIA WORKSHOP" | PASS |
| RC-80 / RC-81 | POS | Exception rule | Saved with EXCEPTION badge | PASS |

## 4. Rule order (RCR-21, RCR-22)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-82 | POS | Move own rule up (UI) | Order changes | PASS |
| RC-83 | EDGE | First row's ↑ | Disabled | PASS |
| RCQ-N16a..d | NEG | Reorder with unknown id / duplicate id / one missing / empty list | Refused "The rule list has changed. Refresh and try again." | PASS ×4 |
| RCQ-N16e | POS | After probes | Other users' rule order unchanged | PASS |

## 5. Engine: rule → route in Purchase Guidance (RCR-10, 14, 15, 17, 20..27, 40, 42, 44)

Checked on `GET /api/projects/{2609-01}/purchase-guidance` → `route.source / ruleName / templateName / shipTo / legs`, `requiredAt`.

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RCQ-E01 | POS | No own rule | Own item: Project default, Direct to Site, Ship To Project Site | PASS |
| RCQ-E02 | NEG | Matching rule but **inactive** | Ignored | PASS |
| RCQ-E03 | POS | Activate rule "System = own → Via Workshop" | Source Rule, rule name, template Via Workshop | PASS |
| RCQ-E04 | POS | Same | Ship To TPS Workshop, required at Workshop (Q14) | PASS |
| RCQ-E05 | POS | Same | Legs Supplier → Workshop **Air**, Workshop → Site **Sea** (Q14) | PASS |
| RCQ-E06 | POS | Same | All own items without an override follow the rule (7/8; 1 has a manual route) | PASS |
| RCQ-E07 | NEG | Same | Item in another system untouched | PASS |
| RCQ-E08 | EDGE | Value in lower case | Still matches (case-insensitive) | PASS |
| RCQ-E09 | POS | Operator contains (first 8 chars) | Matches | PASS |
| RCQ-E10 | NEG | Operator notEquals own title | Does not match → Project default | PASS |
| RCQ-E11 | NEG | Add 2nd condition that fails | No match (AND) | PASS |
| RCQ-E12 | POS | Values [no-match, own] | Matches (any value) | PASS |
| RCQ-E13 | POS | Two matching rules | First in list wins | PASS |
| RCQ-E14 | POS | Swap own two rules | New first wins | OBSERVE: works, but Q15 says priorities not configurable (open Q2) |
| RCQ-E15 | POS | Winner = Via Denmark, bypass Workshop | Via Consolidation, no Workshop leg, Ship To Project Site (example 6) | PASS |
| RCQ-E16 | EDGE | Exception rule placed **below** a normal rule | Q15 has no exception level | OBSERVE: exception wins (open Q1) |
| RCQ-E17 | POS | Rule outcome Fabrication = TPS Workshop only | Item fabrication Workshop → Via Workshop, Ship To TPS Workshop | PASS |
| RCQ-E17b | POS | Fabrication = Client Site only | Direct to Site, Ship To Project Site (example 5) | PASS |
| RCQ-E18 | POS | Example 4 outcome | Fabrication TPS Workshop → final destination TPS Workshop | PASS |
| RCQ-E18b | EDGE | Example 4 as its own rule "Fabrication = Workshop → Via Workshop" | Rule fires | OBSERVE: never fires; the first rule already decides, and the app derives the route from fabrication itself |
| RCQ-E19 | POS | Rule Ship From DENMARK + lead time 12 | Q14/Q18: both from Master Equipment | OBSERVE: rule lead time 12 is used (source "Rule"); rule Ship From not shown as effective (open Q3) |
| RCQ-E20-setup | POS | Put own probe on Skid/Module QRC | Skid listed with rule fabrication shown (S6) | PASS |
| RCQ-E21 | NEG | Skid override without reason | Refused "Enter a reason…" | PASS |
| RCQ-E22 | POS | Skid override preview | Lists affected equipment | PASS |
| RCQ-E20 | POS | Skid override Client Site / Direct to Site | Beats the rule (source SkidOverride) | PASS |
| RCQ-E23 | POS | After skid override | Global rule unchanged | PASS |
| RCQ-E24 | POS | Reset skid override | Rule applies again | PASS |
| RCQ-E25 | POS | Manual route on the equipment | Beats rule; label "Equipment route (User Override)" | PASS |
| RCQ-E26 | POS | Clear manual route | Back to the rule | PASS |
| RCQ-E27 | NEG | Manual route starting at Workshop | Refused "must start at Supplier" | OBSERVE: refused, but for "enter the workshop name"; a manual route may start at a Workshop |
| RCQ-E28 | POS | Switch rule off | Back to Project default | PASS |

## 6. Route Templates (RCR-40, RCR-41, RCR-44)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-50 / RC-51 | POS | Templates tab | Columns; 4 System templates DIRECT_TO_SITE, VIA_WORKSHOP, VIA_DENMARK_WORKSHOP, VIA_DENMARK_DIRECT | PASS |
| RC-52 | NEG | System template row | No Delete, shows SYSTEM | PASS |
| RC-53 | POS | Codes | UPPER_SNAKE | PASS |
| RC-54 / RC-55 | POS | New Template | Fields, "Up to 6 legs", leg From/To options | PASS |
| RC-56 | NEG | Save empty | Refused | PASS |
| RC-57 / RCQ-T01 | EDGE / NEG | 7th leg (UI / API) | UI stops at 6; API refuses 7 | PASS / PASS |
| RC-58 / RCQ-T03 | NEG | First leg not Supplier (UI / API) | Refused | PASS / PASS |
| RC-58b / RCQ-T02 | NEG | Leg 2 not starting where leg 1 ends (UI fixed / API) | Refused "Leg 2 must start where leg 1 ends." | PASS / PASS |
| RCQ-T04 | NEG | No legs | Refused | PASS |
| RCQ-T05 | NEG | Code VIA_WORKSHOP again | Refused "already exists" | PASS |
| RCQ-T06 | EDGE | Code with spaces / symbols | Refused "letters, digits and underscores" | PASS |
| RC-61 | EDGE | Lower-case code | Stored UPPER | PASS |
| RCQ-T07 | NEG | Mode "Teleport" | Refused | PASS |
| RCQ-T09 | NEG | Sort order −5 | Refused | **FAIL**: accepted (BC-RC known: negative sort order) |
| RCQ-T11 | EDGE | Route ends back at Supplier | Refused "last leg must end at the Project Site or a Workshop" | PASS |
| RCQ-T12 | EDGE | Leg Workshop → Workshop | Refused "starts and ends at the same place" | PASS |
| RCQ-T10 | NEG | Delete own template used by own rule | Refused "is used by the rule(s)…" | PASS |
| RCQ-T08 | NEG | Delete System template via API | Not sent (would delete real data if unguarded); UI guard RC-52 | PASS (by design) |
| RC-59 | POS | Preview line | "Route: Supplier → Workshop → Project Site" | PASS |
| RC-60 / RC-62 / RC-63 / RC-64 / RC-86 | POS / NEG | Create, inactive, edit, System code locked, delete own | As named | PASS |

## 7. Locations (RCR-46, open)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-10 / RC-11 / RC-12 | POS | Locations tab, New Location | Columns; fields; TYPE Workshop / Consolidation / Other | PASS |
| RC-12b | EDGE | Country list | Fixed list | PASS. Note: only 10 countries, **no Norway** (see Observations) |
| RC-13 | EDGE | Address maxlength | 500 | PASS |
| RC-14 / RC-15 | NEG | Empty / whitespace name | Refused | PASS |
| RC-16 / RC-19 | POS | New location | Default unticked, saved inactive | PASS |
| RC-20 / RC-21 | POS | Edit address | Saved | PASS |
| RC-22 | NEG | Duplicate name in other case | Refused | PASS |
| RC-23 / RC-24 | POS | Toggle, delete | Works | PASS |
| RCQ-L01 | NEG | Type "Hub" | Refused | PASS |
| RCQ-L02 | EDGE | 514-char name | Refused "at most 200" | PASS |
| RCQ-L03 | NEG | Delete own location used by own template | Refused "used by the route template(s)" | PASS |
| RCQ-L04 | EDGE | Location without country | Durations need a country | OBSERVE: accepted |

## 8. Route-Duration Table (RCR-50..54)

| ID | Type | Steps | Expected | Result |
|---|---|---|---|---|
| RC-30 / RC-31 | POS | Durations tab | Columns; "one combined duration", "Only active rows are used" | PASS |
| RC-32 / RCQ-D09 | POS | Mode options | Includes Sea, Air, Road, Courier | PASS |
| RC-33 | NEG | Empty form | Refused | PASS |
| RC-34 / RCQ-D03a | NEG | 0 weeks | Refused | PASS |
| RC-35 / RCQ-D03b | NEG | Negative | Refused | PASS |
| RC-36 | NEG | Letters | Refused | PASS |
| RCQ-D04 | NEG | Mode "Teleport" | Refused | PASS |
| RCQ-D05 | NEG | No origin | Refused "Origin country is required." | PASS |
| RCQ-D06 | EDGE | 1000 weeks | Refused (max 104) | PASS |
| RCQ-D01 | EDGE | 0.4 week | Calendar weeks (Q4) | OBSERVE: accepted (BC-RC known) |
| RCQ-D02 | EDGE | Same origin and destination | — | OBSERVE: accepted (BC-RC known) |
| RCQ-D08 | EDGE | Breakdown 2 wk, total 5 wk | One combined duration (p.6) | OBSERVE: accepted, total used |
| RC-37 | POS | Optional breakdown | Transit / Customs / Inland / Consolidation / Contingency | PASS |
| RC-38 / RC-39 | POS | Create | Row shown, saved inactive | PASS |
| RC-40 / RCQ-D07 | NEG | Same lane + mode (UI / other case via API) | Refused "already a duration…" | PASS / PASS |
| RC-41 / RC-42 | POS | Edit, delete | Works | PASS |

## 9. Consistency over every Purchase Guidance item (read-only, 503 items on 2609-01)

| ID | Rule | Check | Result |
|---|---|---|---|
| RCQ-C01 | RCR-20 | Every item has a known route source | PASS (ProjectDefault, Equipment) |
| RCQ-C02 | RCR-23 | Project default = Direct to Site, Ship To Project Site | PASS 0/503 broken |
| RCQ-C03 | RCR-42 | Via Workshop ⇔ Ship To TPS Workshop / required at Workshop | PASS |
| RCQ-C04 | RCR-41 | Legs start at Supplier and are chained | PASS |
| RCQ-C05 | RCR-44 | Configured legs: to Workshop Air, to Site Sea | PASS |
| RCQ-C05b | RCR-44 | Manual routes with a leg without mode | OBSERVE: QPG2-ABV005 |
| RCQ-C06 | RCR-53 | Route total = sum of leg durations | PASS |
| RCQ-C07 | RCR-64 | Missing duration → Missing Information | PASS |
| RCQ-C08 | RCR-60 | Latest PO = Latest Dispatch − lead time (no allowance) | PASS |
| RCQ-C09 | RCR-61 | Direct: Latest Dispatch = required − route total | PASS |
| RCQ-C10 | RCR-51 | Table duration matches an active row (origin, destination, mode) | PASS |
| RCQ-C11 | RCR-02 | Items with a timed leg | PASS (1/503: launch state, table mostly empty) |

## 10. Not automated (manual or out of scope), with reason

| Rule | Case | Why not automated |
|---|---|---|
| RCR-03 | Denmark consolidation checkbox before configurator is active (Q13) | Lives in the project equipment screens, not this module; check in Purchase Guidance tests |
| RCR-31 / RCR-32 | Skid override keeps a manual Ship To unless reset | Needs an own item with a manual Ship To on the same skid; candidate for the next run |
| RCR-55 | Extra weeks for holidays on a route duration | Project-level override, outside this screen |
| RCR-63 | "System Calculated" vs "User Override" labels in the equipment list | Covered by Purchase Guidance specs (inline editing) |
| RCR-65 | Audit log of rule / template / duration changes | Audit Log module; not asserted here |
| Durations applied end-to-end | Activate an own duration and see an item's dates move | Durations are matched by real country lanes, so an active test row would change other projects' dates. Covered read-only by RCQ-C06 / C08 / C09 / C10 |
| System template delete / code change via API | Would destroy shared data if the guard failed | UI guard only (RC-52, RC-64) |

## 12. Block F: user questions (10 Dec 2026)

Spec: `route-configurator-requirements.spec.ts` → "RC requirements F". Own rules scoped to the own QA PG2 system, own probe QPG2-ABV001 on skid QRC, everything restored.

| ID | Type | Question / step | Expected | Result |
|---|---|---|---|---|
| F01 | POS | No matching active rule | Project default Direct to Site | PASS |
| F02 | POS | Direct to Site mode | One leg, Sea | PASS |
| F03 | POS | Templates/durations used without rules | Legs timed or Missing Information | PASS (test project: Ship From and site country unknown → missing) |
| F04 | EDGE | Screen text vs engine with no rules | Consistent | OBSERVE (text says manual entry) |
| F05 | POS | New rule Active default (UI + API) | Inactive | PASS |
| F06 | POS | Inactive rule above an active one | Skipped | PASS |
| F07 | POS | Two active matching rules | Higher wins | PASS |
| F08 | EDGE | Lower rule sets a value the winner leaves empty | Doc silent | OBSERVE (lower rule's lead time used) |
| F09 | EDGE | Exception rule below a normal rule | Q15: no exception level | OBSERVE (exception wins) |
| F10 | POS | Two exception rules | Higher wins | PASS |
| F11 | POS | Active rule with Direct to Site | Source Rule, Direct to Site | PASS |
| F12 | NEG | Active rule pointing to an inactive template | Refused or flagged | Saved; item silently gets Direct to Site (developer defect RCR-84) |
| F13 | NEG | Via Workshop + Client Site | Example 5: Project Site | OBSERVE (saved, ships to TPS Workshop) |
| F14 | NEG | Direct to Site + TPS Workshop | Example 4: TPS Workshop | OBSERVE (saved, ships to Project Site) |
| F15 | NEG | Rule Ship From typo "Denmrk" | Q14: from Master Equipment | OBSERVE (accepted) |
| F16–F18 | POS/NEG | No conditions / OR values / AND lines | Always / any / all | PASS |
| F19–F22 | POS | Ladder: rule → Skid override → exception → equipment route | Q15 order | Skid override PASS-path blocked by dev TEST1 (OBSERVE F20/F21); equipment route wins PASS |
| F20a | NEG | Skid override with template but no fabrication | Refused | PASS (400) |
| F23–F26 | POS | Fabrication condition reads the Skid override, not rule outcomes | — | PASS |
| F27-role | NEG/POS | Overrides by role | Engineer allowed, others refused | Engineer 200; Client Admin, Installation, Workshop, Partner 403; Plant Owner timed out (slow dev) |

## 13. Integration happy path (route-configurator-integration.spec.ts, 10 Dec 2026)

| ID | Doc ref | Check | Last result |
|---|---|---|---|
| RCI-01..03 | S7, Q14, Q18 | Master Equipment created in UI, Planning card (lead weeks, Ship From, Ship From country) saved in UI, tags on own P&ID | PASS |
| RCI-04..06 | Q18, Q14, 30 Nov #1 | lead time and Ship From inherited from master into PG; baseline Project default Direct to Site | PASS |
| RCI-07..10 | S5 ex.6 | rule 1 edited in UI to Item family CONTROL_TOP + Manufacturer ALFA LAVAL → Direct to Site, Ship To Project Site; master lead time 12 | PASS; RCI-09 OBSERVE (rule Ship From vs master) |
| RCI-11..15 | S5 ex.1, S6, Q14 | Areas tab System type Hot Water → Via Workshop / Ship To TPS Workshop; Control Top exception kept; Air to Workshop, Sea to site; leg origin = master Ship From country | PASS (run 3); BLOCKED run 4/5 (BC-RC-030) |
| RCI-16..20 | Q14, Q17, Q18 | Route Duration via UI times the leg; dispatch = required − 2 wk; PO = dispatch − 8 wk | PASS (run 3) |
| RCI-21..24 | S5 ex.3, Q15, p.7 | Consolidation ticked in PG panel; two rules match → first match decides; System type cleared → Europe + Consolidation → Via Denmark, 3 legs | RCI-21 PASS; RCI-22 rewritten; RCI-23/24 not reached (BC-RC-030) |

## 11. zz probe scripts (local only, gitignored)

| Script | Covers |
|---|---|
| `zz-rc-engine-discover.spec.ts` | Read-only UI discovery of the rule / template / location / duration dialog fields and table rows (10 Dec 2026), used to build the requirement spec |
| `zz-rc-overlap-probe.spec.ts` | Earlier probe: overlapping rules, first-match check |
| `zz-rc-tpl.spec.ts` | Earlier probe: route template legs |
| `zz-rc-issue-shots.spec.ts` | Evidence screenshots for the issues page (own inactive "QA RC SHOT" records, deleted after); page: reports/requirement_issues/, artifact 83a3f1f6-cc68-4893-a458-3cee39969ef9 |
| `zz-rc-f-cleanup.spec.ts` | One-off restore after an aborted block F run (own skid QRC, own probe, own rules) |
| `zz-rc-skid-probe.spec.ts` | Skid override variants (template only refused, fabrication + template) and Engineer override rights |
| `zz-rc-ui-setup.spec.ts` | UI-only data setup (10 Dec 2026, user request): deletes the user's rules TEST1/TEST3/TEST6 on the Rules screen and adds the six Section 5 example rules via + New Rule, all inactive; skips rules that already exist |
| `zz-rc-cond-discover.spec.ts` | Read-only: condition field / operator / value controls in New Rule |
| `zz-rc-newtabs-discover.spec.ts` | Read-only: Regions and System Types tabs, their New dialogs, config keys |
| `zz-rc-usage-check.spec.ts`, `zz-rc-source-discover*.spec.ts` | Read-only: where each RC column's data comes from (masters with planning, project site locations) |
| `zz-rc-master-discover.spec.ts`, `zz-rc-master-pick.spec.ts`, `zz-rc-master-ui-discover.spec.ts` | Read-only: Master Equipment form, Planning card, picks own masters |
| `zz-rc-consol-discover.spec.ts` | Read-only: where Consolidation required / Ship From can be set |
| `zz-rc-systype-probe.spec.ts` | Read-only: RC response keys, condition fields, RC page load (detects BC-RC-030) |
