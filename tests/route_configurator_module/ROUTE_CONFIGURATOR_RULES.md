# Route Configurator — requirement rules

Source: client document **"New - Purchase Guidance & Delivery Planning.pdf"**: Section 5 "Route Configurator" (p.8–9), the Route-Duration Table notes (p.3–4, p.6–7), Section 6 (p.9), Section 7 (p.10), Section 12 (p.13) and the client answers of **18 Nov 26** (p.15–19) and **30 Nov 26** (p.24–25).

Where a later client answer replaces Section 5, the later answer is the rule, and the replaced text is quoted under "Was".
Each rule has an ID (`RCR-xx`). Test cases in [ROUTE_CONFIGURATOR_TEST_CASES.md](ROUTE_CONFIGURATOR_TEST_CASES.md) point back to these IDs.

Status: **Confirmed** = stated by the client. **Open** = the document contradicts itself or is silent; needs a client answer before it can pass or fail.

## A. Access and set-up

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-01 | Only Super Admin can open and change the Route Configurator (rules UI, templates, locations, durations). Other roles get no menu link, no page, and the API refuses them. | S5 "configurable rules UI for Super Admin"; S6 "Super Admin configures the default rules globally"; Q32 | Confirmed |
| RCR-02 | At launch the Route Configurator and Route-Duration Table hold no confirmed business data. They must exist so Super Admin can fill them and switch them on later, **without code changes or data migration**. Until then users enter routes and one combined duration manually. | p.4 note; p.6 Ju Lin 16 Nov | Confirmed |
| RCR-03 | Before the configurator is active, the delivery path is entered manually: by Skid/Module (Areas tab) or per equipment line (inline). Denmark consolidation can be chosen with a checkbox; once the configurator is active it becomes automatic. | Q7, Q13 | Confirmed |

## B. Rules: conditions and outcomes

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-10 | A rule has conditions; **all** conditions must match (the examples combine conditions with "+"). | S5 examples | Confirmed |
| RCR-11 | Conditions include at least: System or skid type, Supplier or manufacturer, Item class or family, Skid/Module assignment, Fabrication location, FAT requirement, Project location. The list is "not limited to" these. | S5 | Confirmed |
| RCR-12 | The examples also use **Supplier Region** and **Consolidation Required** as conditions. | S5 example 3 | Open: are these fields, or worked out from country? |
| RCR-13 | A rule outcome can select a **complete Route Template**, not only Ship From / Ship To. | S5 | Confirmed |
| RCR-14 | The first matching rule **selects a complete Route Template**. | Q15 (18 Nov) | Confirmed |
| RCR-15 | Outcome **Default Fabrication Location** (TPS Workshop / Client Site). The Skid/Module screen shows the fabrication location calculated by the Route Configurator. | S5; S6 | Confirmed |
| RCR-16 | Outcomes **Ship From, Typical lead time, Transit duration, Procurement allowance**. Was in S5; later answers move them: Ship From comes from Master Equipment (Q14, 30 Nov #1); lead time from Master Equipment with a project override (Q18); transit from the Route-Duration Table (diagram p.4); procurement allowance removed (Q17). | S5 → Q14, Q17, Q18 | Open: should a rule still be able to set Ship From / lead time? |
| RCR-17 | The six example rules can be entered: Hot Water System → TPS Workshop; Valve Matrix → TPS Workshop; Europe + Consolidation → via Denmark; Fabrication TPS Workshop → final destination TPS Workshop; Fabrication Client Site → final destination Project Site; Control Top + Alfa Laval → Ship From Denmark, Ship To Project Site, bypass TPS Workshop. | S5 | Confirmed (example 3's template is Open) |

## C. Which source wins (precedence)

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-20 | Fixed order, highest first: **1** Equipment manual override → **2** Skid/Module manual override → **3** Route Configurator rule → **4** Project default. | Q15 "Simplified Precedence" | Confirmed. Was: the 7-level list in S5 |
| RCR-21 | The precedence is fixed. **Rule priorities are not configurable. Only the conditions are configurable.** | Q15 | Confirmed. Was: S5 "Rule priorities should be configurable" |
| RCR-22 | Rules are **one ordered list**; the **first matching** rule wins. | Q15 #3 | Confirmed. Open: can Super Admin change the order? |
| RCR-23 | **Project default** is used when no rule matches: Direct to Site. | Q15 #4 | Confirmed |
| RCR-24 | **Equipment manual override:** a route selected for one equipment item always wins. | Q15 #1; S6 last para | Confirmed |
| RCR-25 | **Skid/Module override** applies to all equipment in that Skid/Module unless an equipment override exists. All equipment are eligible. | Q15 #2; Q16 | Confirmed |
| RCR-26 | Item-family exceptions (e.g. Control Tops) are kept when a Skid/Module override is applied. | S6 | Open: Q15 has no exception level |
| RCR-27 | Only **active** rules are evaluated (configuration is switched on by Super Admin). | p.4 note ("populate and activate") | Confirmed |

## D. Skid/Module override behaviour (shown in the project, driven by the configurator)

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-30 | The Skid/Module screen shows the rule-derived Fabrication Location; the Engineer may override it for that project and Skid/Module only. The global rule does not change. | S6 | Confirmed |
| RCR-31 | Before saving: show the original rule value, preview affected equipment, recalculate default Ship To, require a reason, record audit. | S6 | Confirmed |
| RCR-32 | Equipment with a manual Ship To keeps it unless the Engineer chooses to reset it to the new Skid/Module default. | S6 | Confirmed |

## E. Route Templates and Locations

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-40 | Four templates: **Direct to Site** (Supplier → Project Site), **Via Workshop** (Supplier → Workshop → Project Site), **Via Denmark and Workshop** (Supplier → Denmark → Workshop → Project Site), **Via Denmark, Bypass Workshop** (Supplier → Denmark → Project Site). | p.4 diagram | Confirmed |
| RCR-41 | Routes can have several legs, including an intermediate consolidation location. Each leg has Ship From and Ship To locations and a transport mode. | p.7 | Confirmed |
| RCR-42 | **Ship To** follows the route: Direct-to-Site → Project Site; Via Workshop → TPS Workshop. | Q14 | Confirmed |
| RCR-43 | **Ship From** comes from Master Equipment and is inherited by project equipment; it can be overridden per project. | Q14; 30 Nov #1 | Confirmed |
| RCR-44 | Transport mode: anything to the Workshop by **air**; anything to the client by **sea**, except spare parts. | Q14 | Confirmed |
| RCR-45 | Ship From / Ship To show origin and final destination; individual legs are not tracked in the first release. | p.7 Ju Lin; Q14 | Confirmed |
| RCR-46 | A Locations list (TPS Workshop, Denmark Consolidation Location, …) is implied by route legs needing named locations and by durations depending on country. No Locations tab is named. | p.7; Q14 | Open |

## F. Route-Duration Table

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-50 | Every leg of the selected template gets its duration from the Route-Duration Table; the backward milestone calculation then uses them. | p.3 green note; p.4 diagram | Confirmed |
| RCR-51 | Duration is found by **origin country/region + destination country/region + transport mode** (Sea, Air, Road or Courier). | Q14 | Confirmed |
| RCR-52 | One **combined** duration covers shipping, inland transport, customs, handling and contingency; components need not be entered separately. | p.6 Ju Lin 16 Nov | Confirmed |
| RCR-53 | Transit duration of a multi-leg route = total of all legs. | S7 | Confirmed |
| RCR-54 | Durations must be positive; durations are in **calendar weeks**. | p.5 Validation; Q4 | Confirmed |
| RCR-55 | User may add extra weeks (holidays, shutdowns) to a route duration. | Q9; Q3 | Confirmed (project level, outside this screen) |

## G. Effect on Purchase Guidance (the output of the configurator)

| ID | Rule | Source | Status |
|---|---|---|---|
| RCR-60 | Latest PO = Latest Dispatch − Equipment Lead Time. Procurement allowance is **not** subtracted. | p.4 diagram; Q17 | Confirmed |
| RCR-61 | Direct to Site: Latest Dispatch = Client DAP − Total Route Duration. | p.4 diagram | Confirmed |
| RCR-62 | Via Workshop: Latest Dispatch = Material Required − Inbound Route Duration. | p.4 diagram | Confirmed |
| RCR-63 | Rule-derived values are marked **System Calculated**; manually changed values are marked **User Override**. | S12 | Confirmed |
| RCR-64 | A missing route duration or lead time leaves the item as **Missing Information** (outlined dot, hover shows what is missing). | 30 Nov #4 | Confirmed |
| RCR-65 | Audit should capture everything (rule and override changes). | Q33 | Confirmed |

## H. How the app behaves today (tested 10 Dec 2026, block F of the requirements spec)

These are facts measured on dev, not requirements. "Doc" says whether the client document agrees.

| ID | Behaviour on dev | Check | Doc |
|---|---|---|---|
| RCR-70 | Rules are one list checked top to bottom; the first **active** rule whose conditions all match wins. An inactive rule is skipped and the next active rule is used. | F06, F07 | Agrees (Q15 #3, RCR-27) |
| RCR-71 | If two rules match and only the lower one sets a value (e.g. lead time), the item still takes that value from the lower rule: outcomes are merged field by field. | F08 | Q15 says the first match selects a complete template; silent on other outcomes. See question 3 |
| RCR-72 | A rule ticked **Exception** beats every normal rule wherever it sits, and beats the Skid/Module override. Of two exception rules, the higher wins. | F09, F10, F21 | Q15: no exception level. S6: exceptions kept under a Skid/Module override. See question 1 |
| RCR-73 | Order as built: Equipment manual route → Exception rule → Skid/Module override → normal rule → Project default. | F19–F22 | Q15 has 4 levels. See question 1 |
| RCR-74 | With no matching active rule the item gets **Project default = Direct to Site** automatically. The screen text says "With no active rules, routes are entered manually". | F01, F04 | Q15 #4 vs p.4 / Q7 / Q13. See question 6 |
| RCR-75 | Direct to Site = one leg Supplier → Project Site by **Sea**. | F02 | Agrees (Q14) |
| RCR-76 | Templates, locations and durations work without any active rule: the chosen route's legs are timed from active duration rows; with no matching row the item shows Missing Information. | F03 | Agrees (RCR-50, RCR-64) |
| RCR-77 | New rules are inactive by default (UI box unticked; API without the flag saves inactive). | F05 | Agrees (p.4 "populate and activate") |
| RCR-78 | A rule can combine **any** template with **any** fabrication location. Via Workshop + Client Site saves and ships to TPS Workshop with fabrication Client Site; Direct to Site + TPS Workshop saves and ships to Project Site with fabrication TPS Workshop. | F13, F14 | Contradicts S5 examples 4 and 5. See question 4 |
| RCR-79 | Rule **Ship From** is free text; a typo ("Denmrk") is saved and passed to the item. | F15 | Q14: Ship From comes from Master Equipment. See question 3 |
| RCR-80 | Conditions: no conditions = matches every item ("Always"); lines are AND; values in a line are OR; case-insensitive. | F16–F18 | Agrees (S5 examples) |
| RCR-81 | The condition "Fabrication location (Skid/Module override)" reads **only** the Skid/Module override. It never reads another rule's outcome (outcomes do not chain). | F23–F26 | S5 example 4 written as a rule needs chaining. See question 4 |
| RCR-82 | A Skid/Module override must include a Fabrication Location; template only → 400 "Choose a Fabrication Location for the route template." | F20a | Agrees with S6 (override is of the fabrication location) |
| RCR-83 | Who can override: Super Admin and **Engineer** can preview and save a Skid/Module override and edit an equipment manual route. Client Admin, Installation, Workshop, Partner: 403 on all of it. Rules stay Super Admin only. | F27, D | Agrees (S6 "Engineer may override"; RCR-01) |
| RCR-84 | A rule that points to an **inactive** template saves; the item then silently gets Direct to Site while still showing the rule name. | F12 | Doc silent; developer defect, not a client question |
| RCR-85 | Dev data 10 Dec: the developers' rule **TEST1** is active, Exception, condition "Fabrication location = Client Site or Workshop". It therefore beats **every** Skid/Module override that sets a fabrication location, in every project. | F00, F20 | Data issue on dev; shows the effect of RCR-72 |
| RCR-86 | **Regions tab** (added 10 Dec): named country groups for the "Supplier region" condition. EUROPE = 44 countries incl. Norway. The New Region list offers every country. | discover | Supported: S5 example 3 "Supplier Region = Europe"; Q14 "country/region". The tab itself is not named in the document. Closes RCR-12 as "derived from country" |
| RCR-87 | **System Types tab** (added 10 Dec): list of system / skid types (HOT WATER SYSTEM, VALVE MATRIX) for the "System type" condition, assigned per P&ID on the Areas tab. 0 P&IDs have a type yet, so rules using it match nothing. | discover | Supported: S5 condition "System or skid type"; examples 1 and 2. Not named as a tab |
| RCR-88 | Rule outcome **Ship To** (From the route / Project Site / Default Workshop / TPS Workshop / Default Consolidation / Denmark Consolidation / TPS other Locations); help text: must be a stop on the route, up to the Workshop. | discover | Supported: S5 example 6 "Ship To Project Site"; Q14 Ship To follows the route. No conflict while it must be a stop on the route |
| RCR-89 | Rule outcome **Ship From** is now a country dropdown with the same 10 countries as Locations / Durations, while the Regions tab lists every country. | discover | Field: conflicts with Q14 / 30 Nov #1 (Ship From from Master Equipment). List: Q14 country/region; the 10-country list is inconsistent with the Regions list |

## Open questions to send to the client (validated 10 Dec 2026)

Only points where the app does something the document does not say, or the document contradicts itself. Each was reproduced on dev.

1. **Exception level (RCR-72/73).** Q15 lists 4 fixed levels with no exception level. Section 6 says item-family exceptions are kept under a Skid/Module override. The app has a 5th level, "Exception rules", above the Skid/Module override; an exception rule anywhere in the list wins. Which is right: Q15 (no exception level) or Section 6 (exceptions beat Skid/Module overrides)?
2. **Rule order (RCR-21/22).** Q15: "Rule priorities are not configurable." The app has ↑ / ↓ arrows, and moving a rule changes which rule wins. Should Super Admin be able to reorder rules? If not, what decides the order?
3. **Ship From and lead time on a rule (RCR-16/71/79).** Q14: Ship From comes from Master Equipment. Q18: lead time comes from Master Equipment. The app lets a rule set both; a rule lead time replaced Master Equipment on the item, a free-text Ship From with a typo was accepted, and a lead time from a lower matching rule was used. Should these two rule outcomes be removed?
4. **Template vs fabrication location (RCR-78/81).** S5 examples 4 and 5: Fabrication TPS Workshop → final destination TPS Workshop; Fabrication Client Site → final destination Project Site. The app lets a rule pair Via Workshop with Client Site (ships to TPS Workshop) and Direct to Site with TPS Workshop (ships to Project Site). Should the fabrication location decide the template, or should these pairs be refused?
5. **Supplier region (RCR-12, RCR-86).** Added 10 Dec as a Regions tab (country groups). Confirm: is the region worked out from the supplier's country, and which country counts (Country of origin or Ship From)?
6. **No active rules (RCR-74).** p.4, Q7 and Q13: until the configurator is active, routes are entered manually. Q15 #4: project default Direct to Site. The app gives every unmatched item Direct to Site automatically, while its own screen text says routes are entered manually. Which applies before the configurator is switched on?
7. **Countries (RCR-51).** Q14: durations by origin / destination country or region. The screen offers a fixed list of 10 countries (no Norway). Which countries or regions must be available?
8. **Whole weeks (RCR-54).** Q4 / p.5: durations in calendar weeks. The app accepts 0.4 week (a dev row CHINA → CHINA 0.4 is active). Whole weeks only?

Document-only points (no app conflict):
- RCR-17 example 3: "route via Denmark" = Via Denmark and Workshop, or Via Denmark bypass Workshop?
- 30 Nov: the client will "get back on" the Route Configurator and templates. Not received yet.

Dropped after testing (not a client question): rule condition cap of 12, location without country, inactive template in a rule (RCR-84, developer defect), manual legs without a mode, Locations tab (extra, not a conflict), duration breakdown ≠ total (breakdown is informational per RCR-52).
