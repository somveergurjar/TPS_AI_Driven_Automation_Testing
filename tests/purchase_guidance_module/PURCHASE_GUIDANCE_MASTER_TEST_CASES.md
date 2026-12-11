# Purchase Guidance — master test cases

Source: "Purchase Guidance – User Guide" + "New – Purchase Guidance & Delivery Planning" (client PDFs, Dec 2026) and the developer walkthrough video (2026-12-04).
Project: **2609-01 only** (id 43). Own data: System `QA PG2 <stamp>`, area `QPG2`, tags `QPG2-ABV001..008`, packages/sites named `QA PG2 …`.
Helpers: [setup.ts](setup.ts). Route Configurator cases: [../route_configurator_module/ROUTE_CONFIGURATOR_TEST_CASES.md](../route_configurator_module/ROUTE_CONFIGURATOR_TEST_CASES.md).

| Spec | Section | Group | Run |
|---|---|---|---|
| [purchase-guidance-view.spec.ts](purchase-guidance-view.spec.ts) | A, B, F | @smoke | `npm run suite -- smoke pg` |
| [po-packages.spec.ts](po-packages.spec.ts) | G | @regression | `npx playwright test tests/purchase_guidance_module/po-packages.spec.ts --project=chromium --workers=1` |
| [milestones.spec.ts](milestones.spec.ts) | C | @regression | same pattern |
| [milestones-requirements.spec.ts](milestones-requirements.spec.ts) | C, E, K, Q | @regression | same pattern, `-g "MSR A"` … `"MSR F"` |
| [site-location.spec.ts](site-location.spec.ts) | D | @regression | same pattern |
| [access-roles.spec.ts](access-roles.spec.ts) | E | @regression | same pattern |
| [purchase-guidance-e2e.spec.ts](purchase-guidance-e2e.spec.ts) | H | @regression | same pattern |

Each line prints `RESULT | <id> | PASS/FAIL/OBSERVE/BLOCKED | note`, then a verdict line `PG2-VERDICT-<block>`.

## A. Purchase Guidance View (read mode)
| ID | Type | Case |
|---|---|---|
| PGV-01/02 | F | "Equipment View / Purchase Guidance View" switch (role=tab); selected state |
| PGV-03 | F | subtitle: latest revision of every System, Draft included |
| PGV-04..07 | F/Case | 29 columns in order; all headers UPPER; Country of Origin before Ship From; PRIORITY first |
| PGV-08/09 | F/Case | toolbar buttons exist; Title Case |
| PGV-10..14 | F | progress "x% purchased (n of m)"; % maths; no "ordered" / Outstanding; legend counts; total excludes Client Supplied / Not Required / Cancelled |
| PGV-15 | F | legend segment click filters |
| PGV-20 | Scroll | lazy load: 100 rows, scroll loads the rest |
| PGV-21..25 | Search | TAG NO filter; case-insensitive; no-match (NEG); trimmed spaces (EDGE); AND of two filters |
| PGV-26/27 | F | Reset Filters clears all; sort header |
| PGV-30..32 | F | priority dot; tooltip says what is missing; new rows Not Assessed |
| PGV-35..37 | F | Export CSV name, purchase columns, filtered rows |
| PGV-40..46 | F | "What should I purchase next?": headline, urgency counts, filters, resolved statuses excluded, reason on select, Show all items |

## B. Inline editing (Edit Purchase Data)
| ID | Type | Case |
|---|---|---|
| PGV-50..52 | F/NEG | banner; Bulk Edit / Undo / Review & Save disabled with nothing selected; select-all |
| PGV-53/54 | NEG | Purchase Status cannot be set to **Purchased** by hand (only via PO upload); options = API |
| PGV-55..59 | NEG/EDGE | Not Required needs a reason; empty/whitespace blocked; maxlength = API; Cancel keeps value |
| PGV-60/61 | F | Unsaved badge, Review & Save counter; Cancelled with reason |
| PGV-62 | EDGE | Ship From / Ship To / Remarks UI maxlength vs API limit (100/255/500) |
| PGV-63 | NEG | PO NO., PO DATE, PO PRICE, PO PACKAGE, DELIVERY ADDRESS read-only |
| PGV-64 | F | Lead time override per project |
| PGV-65/66 | NEG | over-limit Ship From flagged before save; Undo |
| PGV-67..71 | F | row selection counter; Bulk Edit fields; Yes/No; Remarks bulk |
| PGV-72..77 | F | Review dialog (old → new); Confirm & Save stores everything; no badges left |
| PGV-78/79 | F | row history with field/old/new/source + reason |
| PGV-80/81 | F | Discard All (confirm); Stop editing |

## C. Project Milestones

### Business rules (confirmed 11 Dec 2026 — client doc section 3 + Q3–Q11, checked on staging)
| # | Rule | Source | Status |
|---|---|---|---|
| R1 | One Milestones tab per project (Project → Milestones); entered and kept up to date for the whole project life | doc S3, Q11 | Working |
| R2 | Inputs: Client DAP Date (required), Workshop-to-Site weeks, FAT allowance weeks (default 3), Fabrication weeks; all in **calendar weeks** (Q4) | doc S3, Q4 | Working |
| R3 | Transport & customs, Procurement allowance, Contingency are **not** inputs (removed) | Q5, Q17 | Working |
| R4 | Ship-Out = DAP − W2S; FAT start = Ship-Out − FAT; Fabrication start = FAT start − Fabrication; Material Required at Workshop = Fabrication start (FAT start if Fabrication N/A, Ship-Out if both N/A); Site-required = DAP | doc S3, Q3, Q6 | Working |
| R5 | One Fabrication duration per project (not per item) | Q8 | Working |
| R6 | FAT and Fabrication can be ticked **Not Applicable**: input disabled, row N/A, no pencil, any override on that row dropped | doc S3 | Working |
| R7 | Every calculated row shows its source (SYSTEM CALCULATED / USER OVERRIDE) and the formula; dates recalculate live while typing | doc S3 | Date live; **formula text only after Save (BC-PG-042)** |
| R8 | Ship-Out, FAT start and Fabrication start can be overridden with a date (pencil → Apply / Cancel); shows "USER OVERRIDE · SYSTEM: <date>"; downstream rows follow the override | doc S3, Q3 | Working |
| R9 | An override is never changed by later recalculation; only system rows move. "Reset to System Calculation" (↺) puts the row back | doc S3 | Working |
| R10 | Holidays (Q9): user adds weeks or overrides the date (with reason when In Execution) | Q9 | Working |
| R11 | Durations: whole numbers 1–104; negative, 0 (except FAT), letters, decimals refused. Order must hold: Fabrication < FAT < Ship-Out < DAP | doc S3 | Working |
| R12 | Client DAP in the past is accepted with no warning | — | Open question to client |
| R13 | Before Save an impact review shows previous → new dates and Equipment affected / priority changed / orders may be late; Cancel saves nothing. Direct-to-Site rows are not affected by workshop dates (affected can be 0) | doc S3 | Working |
| R14 | Reason is required only when the project is **In Execution** (max 500 chars); not before | doc S3, Q10 | Working |
| R15 | Who can edit: Super Admin and the **assigned** Project Engineer. Non-assigned engineer = view only; Client Admin, Workshop, Plant Owner = no tab, API 403 | doc S3, guide 2.7 | **Non-assigned engineer can edit and save (BC-PG-040)** |
| R16 | History records: milestone, previous / new value, system vs override source, reason, user, time. Audit Log lists it under module Projects, section Milestones | doc S3 | Working; **affected equipment count not stored (BC-PG-017)** |
| R17 | Milestone dates feed Purchase Guidance: required-at-workshop / site dates, latest order dates, priority groups. With no DAP there are no required dates and rows stay **Missing Information** | doc S3, S4 | Working |
| R18 | After confirmation, notify the assigned Project Engineer and Project Director when a change makes items overdue / high priority | doc S3 | **Not built** (client question, Q21/Q22 dropped alerts) |
| R19 | Milestones "may be entered during project creation" | doc S3, Q11 | **Not built** — wizard has Project Details / Externals / User Access only (client question) |
| R20 | A change after confirmation keeps "Confirmed" (no re-confirmation) | — | Open question to client |
| R21 | Two people saving at once: last write wins, no conflict warning | — | Observe |
| R22 | Unsaved edits are lost silently when leaving the tab; Escape does not close the override editor or History; no success toast on Save | — | Low (BC-PG-043) |
| R23 | Preview under load: one call ~0.3 s, 20 at once ~21 s each | — | **BC-PG-041** |

Stage and site rules for milestones are in section K; roles in section E; full test-to-rule map in section Q.

| ID | Type | Case |
|---|---|---|
| MS-01..05 | Calc | DAP 2027-06-30, W2S 6 → Ship-Out 2027-05-19; FAT 3 → 2027-04-28; Fab 8 → 2027-03-03; Material = Fab Start; Site-required = DAP |
| MS-06/07 | Calc | FAT N/A → Fab from Ship-Out; both N/A → Material = Ship-Out |
| MS-08..11 | NEG/EDGE | negative weeks; FAT 0; missing DAP; leap year |
| MS-20..29 | F/Case | labels, hints, headers, rows, 3 Override buttons, buttons, FAT default 3, missing list |
| MS-30..33 | NEG | negative / letters / decimal weeks; Save without DAP |
| MS-40..44 | F | live recalculation; formula text (clean "−"); N/A toggles |
| MS-50..55 | F/EDGE | Override cancel/apply; downstream follows override; Ship-Out after DAP warning |
| MS-60..64 | F | Save stored; system date kept with override; persists; missing list clears; Confirm enabled (not clicked) |
| MS-70 | F | History |
| MS-98 | Cleanup | inputs restored |
| MSR-A01..A49 | F/NEG/EDGE | R2–R17 on 2609-01 (removed inputs, formulas, overrides, reset, reason In Execution, validation, past DAP, impact review, audit, Purchase Guidance knock-on) |
| MSR-F01..F53 | F | every control on 2612-01: badge, Save enable/disable, both N/A boxes, 3 pencils, Apply/Cancel/Escape, ↺ reset, review dialog, History, back arrow, unsaved change |

## D. Site location
| ID | Type | Case |
|---|---|---|
| SITE-01..05 | F/Case | Sites tab; labels UPPER; required fields; maxlengths 200/500/100/100/20/200/64/200/1000 |
| SITE-10..14 | NEG/Case | empty, whitespace name, no address, unknown country refused; country search case-insensitive |
| SITE-15..17 | F/NEG | save; listed; case-only duplicate refused |
| SITE-20..22 | F/NEG | edit; API postal > 20 and empty name refused |
| SITE-30..33 | F | project Delivery Site dropdown → address auto-filled read-only; Cancel changes nothing |
| SITE-40..43 | F | deactivate; hidden; Show deactivated; API omits inactive |

## E. Access
| ID | Case |
|---|---|
| ACC-SA-* | Super Admin reads all endpoints |
| ACC-EN-01..05 | engineer (project PE) edits packages/purchase fields; Route Configurator 403 + UI redirect |
| ACC-MS (MSR-B10/B20..23, MSR-D*) | Milestones (rule C-R15): Super Admin + assigned engineer edit; non-assigned engineer must be view only (today editable, PUT 200 = BC-PG-040); clientAdmin / workshop / plantOwner no tab, 403 on GET / history / preview / PUT; no or forged token 401 |
| ACC-<role>-01..05 | clientAdmin / workshop / plantOwner / pd / external / affiliate: packages, milestones, guidance, options, route config blocked; equipment list carries no purchase fields; POST package refused; no menu entries |

## F. Planned route + Equipment View regression
| ID | Case |
|---|---|
| PGV-85..92 | "+ Add route" dialog text; 4 start templates; durations per leg; negative refused; saved summary/legs/total; Ship To from route end; ROUTE SOURCE override; Clear route |
| PGV-95..97 | Equipment View has no purchase-only columns / Edit Purchase Data; switching back restores |

## G. PO Packages
PKG-01..59 (see the spec header): list + casing; New dialog (supplier, ID preview, Ship To, 1000-char description, Cancel); ID format and letter advance incl. Z→AA;
details (currency, price negative/letters); candidate search (Supplier ID / Tag No.), other-package exclusion, Replacement/Supplementary; unlink with reason;
documents (subcategories, duplicate-file refused, Packing List ≠ Purchased, PO needs PO No./Date, PO → Purchased, PO No./Date to equipment, repeat upload modes);
link after PO → Purchased; history; archive (reason, whitespace, read-only, items leave Purchased, ID never reused); status reviews + "Mark as reviewed" note.

## H. End to end
E2E-01..: milestones saved → own row To Be Purchased → priority leaves Missing Information → package → link → PO upload → Purchased + PO No. in the view → archive → back to review → milestones restored.

## I. Integration (pg-integration.spec.ts) — 09 Dec 2026: 54 pass / 1 fail / 5 observe
INT-01..19 package documents: Order Confirmation → Purchased, non-status subcategories, document history, revision without duplicate event, Replace needs reason, badge, Package ID click, dot panel.
INT-20..32 spec change: Reset → Unallocated Purchased Item, disposition options, history, reassign candidates, Retain as Project Spare creates no Spare Parts record (Q25), "Unallocated purchased" quick filter.
INT-35..38 Q24: non-critical edit keeps Purchased; Supplier ID change needs Reset/Amended (409 `procurementConfirmationRequired`); Amended needs reason + PO; Amended keeps Purchased.
INT-40..47 lead time in the dot panel: explanation, reason required, negative refused, override stored per master equipment (project), latest PO recalculated, master unchanged (Q18), history, Reset to master (native confirm).
INT-50..56 Ship From from Master badge (no data), delivery address by Ship To, skid routes, workshop location (no address configured).
INT-60..62 Supplier Quotation visibility locked to T3. INT-70..72 Audit Log. INT-80..83 non-assigned engineer on 2607-04 (canEdit false, POST 403, PATCH 200 = BC-PG-008, UI View only).

## J. Security / API (pg-security.spec.ts) — 32 pass / 7 fail / 4 observe
SEC-01..03 no token / forged token / anonymous write → 401. SEC-10..15 cross-project ids (2609-01 package via 2611-01 URL), foreign equipment link refused, unknown project. SEC-20..24 engineer authorisation (canEdit, PATCH, route config 403, site create 403). SEC-30..35 stored XSS in description/remarks rendered as text, SQL-like input stored literally. SEC-40..45 mass assignment ignored, Package ID + supplier immutable, negative price, unknown currency, 1000-char limit, invalid Ship To. SEC-50..55 upload type / empty / renamed exe / path traversal / unknown subcategory. SEC-60..65 stale expectedOldValue, read-only PO No., manual Purchased refused, Not Required needs reason, CSV formula injection. SEC-70..72 archived package read-only, double archive, archive needs reason. SEC-80 response headers.

## K. Project stage + execution-stage review (project-stage.spec.ts, project 2611-01) — final run 23 / 1 / 7
**Business rules (confirmed 11 Dec 2026, also run on 2612-01 by MSR-E):**
- K-R1 Stage is changed only in Edit Project → Save Changes (`PUT /api/projects/{id}`); there is no stage PATCH endpoint (404). Create Project does not offer In Execution.
- K-R2 Draft → Quotation → Won: no milestone review needed (Q10).
- K-R3 Won → In Execution needs a **confirmed site** ("I confirm this is the actual project delivery location", badge "Confirmed by <user> on <date>") and then the mandatory **Milestone Review** dialog (DAP, durations, every calculated date with source, Override, History; Confirm disabled while DAP is empty). Cancel keeps the old stage.
- K-R4 The API refuses In Execution without confirmed milestones: 400 "Complete and confirm the Project Milestones review…".
- K-R5 Once In Execution, milestones cannot be cleared (400) and every change needs a reason.
- K-R6 Q10 "open **or** changed to In Execution": a project already In Execution with unconfirmed milestones should prompt on open — today it only shows "Not confirmed" (open item, see milestones issues page).
- K-R7 Site tick must stay ticked once confirmed — today it is lost on re-edit and blocks the move (BC-PG-011).
- K-R8 Site comes from the Plant Owner's active sites (Q11, can be more than one); fields fill read-only.
ST-01..05 existing In Execution project without milestones/site (prompt on open, badge, confirm checkbox disabled). ST-10..16 In Execution → Won; Won → In Execution blocked without site; message. ST-20..26 own site → Delivery Site list (active only), read-only auto-fill, confirm, badge "Confirmed by …". ST-30..35 milestones entered + Confirm milestones. ST-39..45 confirm checkbox on re-edit, Milestone Review dialog (content, Confirm disabled with empty DAP, Confirm → In Execution), cannot clear milestones in execution, history, deactivate site in use.

## L. Engineer → client end to end (pg-engineer-client-e2e.spec.ts) — 21–23 pass / 16 fail / 3 blocked
EC-01..10 assigned engineer: canEdit, To Be Purchased, creates package, links, uploads Purchase Order → Purchased, PO document Internal Only, guidance Purchased, UI progress bar / PG view / New PO Package. EC-<role>-01..08 for clientAdmin, plantOwner, workshop (external, pd, affiliate: no credentials): PO document hidden (list + direct), purchase fields on the row, guidance 403, UI entry points, PG view content, unallocated-purchased API. EC-20..22 engineer archives (reason required), history attributes the engineer.

## M. Coverage matrix (requirement → tests → status, 09 Dec 2026)
| Requirement (PDF section) | Tests | Status |
|---|---|---|
| PG view columns, priority legend, filters, sort, scroll, export | PGV-01..30, SEC-65 | Covered — BC-PG-006 (filter trim), BC-PG-010 (CSV) |
| Edit Purchase Data, reason dialogs, Bulk Edit, Review & Save, limits | PGV-40..70 | Covered — BC-PG-003, BC-PG-004 |
| Purchase Status rules (manual Purchased refused, Not Required reason) | PGV-5x, SEC-62..64 | Covered — pass |
| Priority / latest PO date / lead time / long lead | PGV, INT-40..47, E2E-02 | Covered — pass |
| Lead-time override per project, history, reset (Q18) | INT-40..47 | Covered — pass (BC-PG-012 native confirm) |
| Planned route, route source, delivery address by Ship To | PGV-8x, INT-50..56, route-configurator spec | Covered — Master badge and workshop address untestable (no data / config) |
| Project Milestones: inputs, calculation, overrides + reason, reset, review dialog, history | MS-01..64, ST-30..43 | Covered — pass; BC-PG-006 notes |
| Execution-stage review, mandatory confirmation (Q10) | ST-01..45 | Covered — BC-PG-011 |
| Site location: Plant Owner sites, Delivery Site, read-only, confirm | SITE-01..33, ST-20..26 | Covered — BC-PG-005, BC-PG-011 |
| PO Packages: create, ID format, link/unlink, documents, PO → Purchased, archive, reviews | PKG-01..60, INT-01..19, SEC-40..72 | Covered — BC-PG-001, BC-PG-009 |
| Spec change after purchase: Reset / Amended, Unallocated Purchased Items, disposition, reassign (Q24/Q25) | INT-20..38 | Covered — pass |
| Supplier Quotation T3 lock (Q29), PO document Internal only | INT-60..62, EC-06 | Covered — pass |
| Access: engineer, non-assigned engineer, client roles (Q32) | ACC-*, INT-80..83, SEC-20..24, EC-* | Covered — BC-PG-002, BC-PG-007, BC-PG-008; pd / external / affiliate blocked (no credentials) |
| Audit Log (Q33) | INT-70..72 | Covered — pass |
| Security (auth, IDOR, XSS, injection, upload, concurrency) | SEC-* | Covered — BC-PG-009, BC-PG-010, BC-PG-012 |
| Label / casing consistency | screens across specs | Reviewed — BC-PG-013 |
| Alerts (S10) — out of scope, traffic light replaces them (Q21/Q22) | ALR-01..12 | Covered — no alerts (BC-PG-021); ALR-12 late forecast open |
| Cross-browser | Chrome only (user decision 09 Dec 2026) | Firefox / WebKit not run |

## O. Requirement gaps (pg-requirements-gaps.spec.ts) — added 10 Dec 2026
Own rows QPG2-ABV006 (X) / 007 (Y); 2609-01 milestones, lead-time override, routes and skid values restored in `finally`.
| ID | Doc | Case |
|---|---|---|
| GAP-A01 | S7 | X To Be Purchased + manual route Supplier → Project Site, Sea 2 wk (no missing duration) |
| GAP-A02..08 | Q18 / S3 | lead-time override: no reason / blank reason / negative / text / 0 / 9999 refused (1–104 wk); decimal 2.5 OBSERVE |
| GAP-A10/11 | Q19 | long lead boundary 7 wk = no, 8 wk = yes |
| GAP-A12..15 | S7, Q6, Q17 | Direct to Site: required at Site = DAP; Latest Dispatch = DAP − route; Latest PO = Dispatch − lead time (no procurement allowance); daysToLatestPo |
| GAP-A-BAND | Q19 / 30 Nov | DAP moved so latest PO is −30, −1, 0, 1, 7, 8, 14, 15, 60 days away → Overdue / Buy Now (0–7) / Buy Next (8–14) / Later |
| GAP-B01..04 | 30 Nov 4 | priority dot colour per band: red / orange / yellow / grey (reached through the legend segment) |
| GAP-B10/11 | S9 | legend count = API; Overdue segment filters (B11a: transient "0 matching" while loading) |
| GAP-B12..14 | S8 | "What should I purchase next?" puts Overdue first; reason text (urgency, destination, lead time, shipping weeks) in API and inline card |
| GAP-C01..06 | Q20 / 30 Nov | counted = total − resolved; % maths; groups add up once; Client Supplied / Not Required / Cancelled leave the total; UI "x% purchased (n of m)" |
| GAP-D01..06 | S3 Impact Review | UI: DAP +7 d → Review Milestone Changes lists previous / recalculated dates, affected equipment, priority changed, orders now late; Cancel saves nothing |
| GAP-D10..12 | S3 Validation | preview warns Fabrication after FAT, FAT after Ship-Out; 0-wk Workshop-to-Site OBSERVE |
| GAP-D20..25 | S3 User Overrides | In Execution override without reason refused; stored as User Override with system value; untouched by upstream recalculation; history (user, date, old/new, source, reason); affected count (BC-PG-017); Reset to System |
| GAP-E01..15 | S6, Q15, Q16 | own skid: listed with rule Fabrication Location; preview (rule / current / new value, all items, manual kept); blank reason refused; override → X Via Workshop / Ship To TPS Workshop; Y manual route kept; global rules unchanged; history with reason + affectedCount; reset manual Ship To (BC-PG-018) |
| GAP-E20..22 | S6 | Areas tab "Skid/Module Fabrication Locations" panel, row + reason, columns |
| GAP-F01..07 | Q1 | throw-away System "QA PG3 Q1 …": item Purchased via package + PO; later revision without it → Unallocated Purchased Items – Disposition Required, PO kept. **BLOCKED**: a new revision needs the current one TPS-approved and released (409) |
| PERF-01..10 | — | API medians (5 calls) + 5 parallel guidance calls; ≤ 3 s PASS |
| PERF-20..24 | — | screens: PG view first rows, scroll-load, "What should I purchase next?", Milestones, PO Packages; ≤ 5 s PASS (BC-PG-019) |

### Build changes seen 10 Dec 2026 (specs updated, not defects)
- System Calculated fields (Purchase Status, Ship To) need `overrideReason` on PATCH (S12) — `chg()` / `resetRows` send it; review dialog has an OVERRIDE REASON column.
- Labels, data and reasons stored / shown in UPPER CASE — description, site name, reason and label checks compare without case.
- New PO Package dialog stays open on "Add Linked Equipment" after Create.
- Milestones table has an ACTION column; progress shows a decimal ("1.2% purchased").
- RC integration keeps QPG2-ABV901/902 in the fixture system → view filters use "QPG2-ABV0".
- `resetRows` also clears manual equipment routes left by earlier runs.

## P. Alerts (PDF section 10) — out of scope; reminders through the traffic light (added 10 Dec 2026)

### Rules
- **R-ALR-1** Section 10 lists 7 portal + email alerts. Client answer to Q21/Q22 (PDF lines 770-771): *"We do not need alerts now, the 'traffic light system' and progress indicator will be the 'reminder'."* No procurement alert may appear in the bell or in email.
- **R-ALR-2** The section 3 impact summary line "New alerts that will be generated" falls away with the alerts; its absence is not a defect.
- **R-ALR-3** Each cancelled alert is covered by an on-screen indicator in the Purchase Guidance View (QA mapping, not client wording):

| Cancelled alert | On-screen replacement |
|---|---|
| Latest purchase date approaching | Priority Buy Now / Buy Next |
| Latest purchase date overdue | Priority Overdue |
| Long-lead item not ordered | Priority Buy Now / Overdue (driven by lead time) |
| Missing supplier, lead time or destination | Priority Missing Information + tooltip naming the missing field |
| New equipment added but not assessed | Purchase Status Not Assessed + "not yet assessed" count in the progress indicator |
| Delivery forecast later than required date | **No separate indicator** — shows only as Overdue; open question for the client |
| Milestone changes affecting purchase plans | Review Milestone Changes impact dialog before save; priorities recalculated |

- **R-ALR-4** Re-open this section only if the client brings alerts back; then Q21 (recipients, frequency, repeat rule) and Q22 (weeks before latest PO date) need answers first.

### Test cases
| ID | Type | Case | Expected | Covered by |
|---|---|---|---|---|
| ALR-01 | NEG | Engineer bell: list all notifications (API, every page) | 0 procurement alerts (purchase date, overdue, long lead, supplier, lead time, destination, forecast, not assessed, milestone) | zz-pg-alerts-probe — PASS 10 Dec (83 notifications, 0 hits) |
| ALR-02 | NEG | Super Admin bell: same | 0 procurement alerts | zz-pg-alerts-probe — PASS 10 Dec (69 / 0) |
| ALR-03 | NEG | Notification preferences | No procurement alert category; only email / web switches | zz-pg-alerts-probe — PASS (200 `{emailNotificationsEnabled, webAlertsEnabled}`) |
| ALR-04 | NEG | Email inbox of the assigned engineer after an item turns Overdue | No procurement alert email | Not run — not needed while R-ALR-1 holds |
| ALR-05 | F | Latest PO date within the Buy Now window, not ordered | Priority Buy Now (traffic light) | PGV-30, GAP-B01..04, INT-40..47 |
| ALR-06 | F | Latest PO date in the past, not ordered | Priority Overdue (red) | GAP-B01..04, INT-40..47 |
| ALR-07 | F | Long lead time pushes latest PO date to today/past | Priority Buy Now / Overdue | INT-40..47, E2E-02 |
| ALR-08 | F | Supplier, lead time or Ship To missing | Priority Missing Information; tooltip names the field | PGV-31/32 |
| ALR-09 | F | New equipment added to a revision | Purchase Status Not Assessed; counted in progress indicator | PGV-32, PGV-10..14 |
| ALR-10 | F | Change DAP / milestone | Review Milestone Changes dialog lists affected equipment, priority changes, orders now late; no "new alerts" line | GAP-D01..06, BC-PG-021 |
| ALR-11 | F | Click a legend segment (Overdue, Buy Now, Missing Information) | List filters to those items (the "reminder" view) | PGV-15 |
| ALR-12 | Gap | Delivery forecast later than required date | No dedicated indicator — raise as client question | Open |

## N. Not testable / gaps to confirm with the product owner
- Procurement alerts: removed from scope (Q21/Q22) — rules + replacement checks in section P.
- Q1 removed-by-revision: needs a TPS-approved + released revision (approval workflow with a six-hour window) — BLOCKED in automation; do once by hand or approve the throw-away System "QA PG3 Q1 …" (2609-01-P84).
- Several POs on one item ("show 2 + expand"): no item with two active POs can be built without a second supplier PO flow; not seen in the UI.
- "Warn if selected equipment has conflicting suppliers" (PO section): no warning appeared when linking; package supplier is fixed at create, so the case could not be produced — confirm the intended trigger.
- Changing a PO header after upload (PO No./Date edit): no UI found.
- Skid fabrication override: covered 10 Dec 2026 on an own skid (section O, GAP-E*); global rules untouched.
- pd, external, affiliate roles: no credentials in env.

## Q. Project Milestones — full requirement pass (milestones-requirements.spec.ts, added 11 Dec 2026)
Business rules from this pass are folded into the tab sections: C (Milestones, R1–R23), E (roles, ACC-MS), K (stage / site, K-R1–R8). Issues page with circled screenshots: https://claude.ai/artifact/EDhMjHXqkYsn9ypPZ5hTLS.
Source: client doc section 3 "Project Milestones" (+ 16 Nov diagrams) and Q3–Q11 answers (Ju Lin). Blocks: A doc rules on 2609-01, B API negative / security, C performance, D role-wise UI, E new project lifecycle on **2612-01 (id 45) "SG_INSURE'S_MILESTONE_AUTOMATION"** — the one new project the user allowed (11 Dec 2026), created by block E only if missing.
Run: `SHD=<tmp> npx playwright test tests/purchase_guidance_module/milestones-requirements.spec.ts --project=chromium --workers=1 --trace=off --reporter=line [-g "MSR A"]`

### Requirement → test (every doc line)
| Doc line | Tests | Result 11 Dec 2026 |
|---|---|---|
| New Project Milestones tab in each project (Q11: new tab) | MS-20, MSR-D01 | PASS |
| Milestones "may be entered during project creation" | MSR-E01 (wizard has no milestone fields; In Execution not offered at create) | GAP → client question (Q11 answer allows a tab) |
| Maintained throughout the project | MSR-E20 (Draft), MSR-E51 (In Execution) | PASS |
| Dates feed purchase priorities / required delivery dates | MSR-A31 (DAP +7 d → required date +7 d on 500 rows), MSR-A32, GAP-A12..15 | PASS (priorities unchanged: all rows Missing Information) |
| Input: Client DAP Date (required) | MS-10, MS-33, MSR-E11, MSR-E32, MSR-E44 | PASS (MS-33b: Save without DAP opens the review first) |
| Input: Workshop Ship-Out Date (required) — Q3: calculated, can be overridden | MSR-A02, MS-50..58, MSR-E51 | PASS |
| Input: Fabrication start date or duration / FAT start date or duration | MS-01..07, MS-50..54 (duration + date override) | PASS |
| Input: Site-required date — Q6 same as DAP | MS-05, MSR-A15 | PASS |
| Transport & customs, Procurement allowance, Contingency — Q5/Q17 removed | MSR-A01 | PASS (absent in UI + API) |
| Optional milestones marked Not Applicable | MS-06/07/42..44, MSR-A49, MSR-B36 | PASS |
| System Calculated: clearly marked, formula shown | MS-41, MSR-A03, MSR-C12 | PASS after save / **FAIL BC-PG-042** (formula keeps the old weeks until Save) |
| System Calculated: editable by an authorised user | MSR-B21, MSR-D01 / client roles MSR-B10, D-* | PASS / **FAIL BC-PG-040** (non-assigned engineer can edit: B22b, D02) |
| System Calculated: recalculate when a dependent milestone changes | MS-40, MSR-A14 | PASS |
| Example "15 working days" → Q4 3 calendar weeks | MS-28, MSR-E10, MSR-A04 | PASS |
| User Override marked as User Override | MSR-A16 | PASS ("USER OVERRIDE · SYSTEM: <date>") |
| Override records user, date, previous and new value | MSR-A18 | PASS |
| Reason required when In Execution (and not before) | MSR-A10/A11, MSR-E50 / MSR-E20, E22 | PASS |
| Override unchanged by later automatic recalculation; only system fields recalculated | MSR-A13, MSR-A14, GAP-D22 | PASS |
| Reset to System Calculation action | MS-58, MSR-A17, MSR-E54 | PASS |
| Q9 extra weeks for holidays (user changes weeks / overrides with reason) | MSR-E51 | PASS |
| Q8 one Fabrication duration per project | MSR-A05 | PASS |
| Route Configurator before the backward calculation; Via Workshop vs Direct to Site formulas | GAP-A12..15, MSR-A34, route-configurator-integration.spec.ts | see RC cards |
| Note: no confirmed Route-Duration / RC data at launch → manual planning assumptions | GAP-A01 (manual route), GAP-E (skid override) | PASS |
| Execution-Stage Review mandatory when moving to In Execution, steps 1–6 | MSR-E40..E46, ST-30..43 | PASS (BC-PG-011 site tick lost: E43c) |
| Must not enter In Execution until milestones completed + confirmed (incl. API) | MSR-E31 (API PUT refused 400), MSR-E46 | PASS |
| Q10: Draft / Quotation / Won — review not mandatory | MSR-E12, MSR-E30 | PASS |
| Validation: Fabrication before FAT, FAT before Ship-Out, Ship-Out before DAP | MSR-A40..A42, MS-55, GAP-D10/11 | PASS |
| Validation: Site-required aligned with delivery milestone | MSR-A15 | PASS |
| Validation: durations positive (calendar weeks) | MSR-A43, A45..A47, MS-08, MSR-B30 | PASS (1–104 wk) |
| Recalculate Required-at-Workshop / Site / latest purchase dates / priority groups | MSR-A31, MSR-A32 | PASS |
| Impact summary before saving (equipment affected, previous vs recalculated, priority, late orders) | MS-59, GAP-D01..06, MSR-A33 | PASS (new alerts line dropped, R-ALR-2) |
| User confirms the impact before saving | MS-59, GAP-D05 | PASS |
| Audit: created / changed, previous + new, calculated vs overridden, user + time, reason | MSR-E21, MSR-A18, MSR-B51 | PASS |
| Audit: number of affected equipment | MSR-A19 | **FAIL BC-PG-017** |
| Audit Log module lists milestone changes | MSR-A20 | PASS (module Projects, section Milestones) |
| Notify Project Engineer + Project Director after confirmation when a change makes items overdue / high priority | MSR-E56 | NOT IMPLEMENTED — alerts dropped by Q21/Q22; client question |
| Q11 site location from a Plant Owner sites dropdown (can be > 1) | MSR-E00/E40a, SITE-*, ST-20..26 | PASS |

### Non-functional
| ID | Area | Case |
|---|---|---|
| MSR-B01..03 | Security | no token / forged token 401 on GET, history, preview, PUT; DELETE 405 |
| MSR-B10 | Roles (API) | clientAdmin / workshop / plantOwner 403 on all four |
| MSR-B20..23 | Roles / IDOR | assigned engineer reads + saves; non-assigned engineer PUT on 2607-04 → 200 (BC-PG-040) |
| MSR-B30..40 | Validation | negative / text weeks, invalid / impossible dates, unknown override key, override on N/A, 5000-char reason (limit 500), clearing In Execution, no body, unknown project |
| MSR-B50..52 | Injection | mass assignment (isConfirmed, confirmedBy, projectId, stage) ignored; XSS / SQL-like reason stored literally and rendered as text |
| MSR-B60..63 | Concurrency / load | parallel saves consistent (last write wins, no concurrency check); 20 parallel previews ~21 s each (BC-PG-041) |
| MSR-C01..11 | Performance | GET 115 ms, history 123 ms, preview 286 ms, PUT 110 ms medians; 10 parallel 2.5 s; tab 0.9–3.4 s; live date recalculation 160 ms; formula text stale before Save (BC-PG-042) |
| MSR-D01..D-* | Roles (UI) | assigned engineer editable; non-assigned engineer editable (BC-PG-040); client roles no tab; pd / external / affiliate no credentials |

### Open questions for the client (doc vs build)
1. "Milestones may be entered during project creation" — the Create Project wizard has no milestone fields; entry is only in the Milestones tab. Enough per Q11, or add a wizard step?
2. "Notify the assigned Project Engineer and Project Director where a milestone change causes an item to become overdue or high priority" — not built; Q21/Q22 dropped alerts. Is this milestone notification dropped too?
3. A milestone change after confirmation keeps "Confirmed" (MSR-E52). Should a change on an In Execution project need re-confirmation?
4. Client DAP Date in the past is accepted with no warning (MSR-A48). Wanted?

### F. Every control on the Milestones tab (2612-01, block "MSR F") — 11 Dec 2026: 32 pass / 0 fail / 4 observe
| Control | Cases |
|---|---|
| Confirmed badge / Confirm milestones button | F01 badge = API confirmedBy + time; F02 button gone once confirmed |
| Save | F03 disabled with no change; F04 enabled after a change; F05 disabled again when the value is typed back; F53 disabled after saving |
| FABRICATION NOT APPLICABLE | F10 input disabled + row N/A; F11 Material Required = FAT start; F12 no pencil on the N/A row; F13 untick restores |
| FAT NOT APPLICABLE | F14 input disabled + row N/A (FAT override dropped); F15 both ticked → Material Required = Ship-Out |
| Pencil (override) on Ship-Out / FAT / Fabrication | F20 opens date + Apply / Cancel; F21 Escape (observe: stays open); F22 Cancel keeps the date; F23 Apply → USER OVERRIDE + "SYSTEM: <date>"; F24 Material Required follows; F26 pencil kept on an overridden row; MS-50..54 |
| Reset icon (↺) | F25 shown only on an overridden row, aria-label/title "Reset to System Calculation"; F27 Fabrication reset; F28 FAT reset; MS-58 Ship-Out reset |
| Review dialog | F50 previous → new + equipment affected; F51 Cancel saves nothing; F52 Save changes stores (reason box filled when In Execution) |
| History | F40 columns WHEN, USER, MILESTONE, PREVIOUS, NEW, REASON; F41 rows = API; F42 no filter/search inside (none in the doc); F43 closes with X (Escape does not) |
| Navigation | F30 unsaved change + other tab (observe: lost silently, no warning); F31 back arrow → Projects list |
| Inputs | DAP / W2S / FAT / Fabrication typing, live recalculation, negative / letters / decimal: MS-30..44, MSR-C11 |
