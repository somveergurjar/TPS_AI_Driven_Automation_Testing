# Bug cards — Purchase Guidance (PG view, PO Packages, Milestones, Site location)

Source: "Purchase Guidance – User Guide" + "New – Purchase Guidance & Delivery Planning" PDFs and the developer walkthrough video (Dec 2026).
Project 2609-01 (id 43) only. Specs: `tests/purchase_guidance_module/*.spec.ts`; cases: `tests/purchase_guidance_module/PURCHASE_GUIDANCE_MASTER_TEST_CASES.md`.

### BC-PG-001: PO No. / PO Date from the Purchase Order upload are not stored on the equipment rows
**Task / source:** Purchase Guidance v2 test pass, 09 Dec 2026 (guide: "PO No. and PO Date are copied to every linked item")
**Where:** 2609-01 → PO Packages → package → Documents → Upload Purchase Order (PO No. + PO Date)
**Status:** Partially fixed (as of 09 Dec 2026): PG view shows the PO No.; the equipment record does not
**Steps:** 1 create package, link QPG2-ABV001/002; 2 upload a Purchase Order with PO No. `QA-PO-<stamp>`, PO Date 2026-12-01; 3 poll `GET /api/projects/43/equipment` for 40 s
**Expected:** rows show `poNumber` = QA-PO-<stamp>, `poDate` = 2026-12-01; PG view PO NO. / PO DATE filled
**Actual:** API: rows become `purchaseStatus: "Purchased"` but `poNumber: null`, `poDate: null` (3 runs). UI: package document list shows PO NO. QA-PO-305581 / 2026-12-01, and the PG view PO NO. column shows the number (E2E-10: QA-E2E-800866), so the view reads it from the package. The equipment row's own `poNumber` / `poDate` (used by the Equipment list API and other consumers) stay null.
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/po-packages.spec.ts --project=chromium --workers=1 --trace=off --reporter=line` (check PKG-43) and `purchase-guidance-e2e.spec.ts` (E2E-07/10)
**History:** 09 Dec 2026 | Partially fixed | automation | 4 runs, same result. Same symptom as the 18 Nov "PO Date not stored" defect
- 10 Dec 2026 | Not Fixed | automation | PKG-43 / E2E-07: rows Purchased, `poNumber`/`poDate` still null after PO upload (3 runs, new packages 2609-01-PO1DN…PO1EE)
- 11 Dec 2026 | Not Fixed | automation | PKG-43: PO upload sets linked rows Purchased, `poNumber`/`poDate` still null (3 runs, packages 2609-01-PO1EP/ER/EU)
- 11 Dec 2026 | Not Fixed | automation | ordered happy path pg-ordered-happy-path.spec.ts HP-15 (3 runs, 2609-01-PO1FO/FP/FQ): QPG2-ABV902 Purchased, guidance + PG view show PO No. QA-HP-…, equipment row `poNumber`/`poDate`/`deliveryAddress` null
**Test data left:** archived packages `2609-01-PO1A*` "QA PG2 …" (IDs are never reused by design)

### BC-PG-002: Purchase data reachable by client, workshop and plant-owner roles
**Task / source:** Purchase Guidance v2, 09 Dec 2026 (purchase data is T3 TPS-internal)
**Where:** API, project 2609-01
**Status:** Not Fixed (as of 09 Dec 2026)
**Steps:** log in as clientAdmin / workshop / plantOwner; GET `/api/projects/43/equipment/purchase/options` and `/api/projects/43/equipment?pageSize=5`
**Expected:** 403 like `/po-packages`, `/milestones`, `/purchase-guidance` (which are 403 for these roles); no purchase fields in the equipment list
**Actual:** API: `/equipment/purchase/options` → 200 for all three roles; `/equipment` → 200 with `purchaseStatus` filled. UI: PO Packages / Route Configurator entries correctly absent.
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/access-roles.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Not Fixed | automation | pd / external / affiliate not tested (no credentials)
- 10 Dec 2026 | Not Fixed | automation | ACC-*-02/03: `/equipment/purchase/options` 200 and `purchaseStatus` in `/equipment` for clientAdmin, workshop, plantOwner
**Test data left:** none

### BC-PG-003: Inline edit text limits in the UI are larger than the API limits
**Where:** Overall Equipment → Purchase Guidance View → Edit Purchase Data
**Status:** Not Fixed (as of 09 Dec 2026)
**Expected:** input maxlength = API limit (Ship From 100, Ship To 255, Remarks 500) or the review flags over-long values
**Actual:** UI maxlength Ship From 150, Ship To 305, Remarks 550. A 120-char Ship From can be typed; "Review Purchase Changes" does not flag it; the API refuses it at save.
**Re-run:** `purchase-guidance-view.spec.ts` (PGV-62, PGV-65)
**History:** 09 Dec 2026 | Not Fixed | automation
- 10 Dec 2026 | Not Fixed | automation | PGV-62: UI maxlength Ship From 150 / Ship To 305 / Remarks 550 vs API 100/255/500. Over-limit Ship From is now flagged in the cell ("SHIP FROM CAN BE AT MOST 100 CHARACTERS (120 ENTERED)") and not queued

### BC-PG-004: Reason dialog — "Set Not Required" / "Set Cancelled" enabled with an empty reason
**Where:** PG view edit mode → Purchase Status → Not Required / Cancelled
**Status:** Open question (as of 09 Dec 2026) — button is enabled while the reason is empty ("A reason is required"); see PGV-56/57 for whether clicking it is refused
**Re-run:** `purchase-guidance-view.spec.ts` (PGV-56, PGV-57)
**History:** 09 Dec 2026 | Open | automation
- 10 Dec 2026 | Fixed | automation | PGV-55..59 pass: empty / whitespace reason keeps "Set Not Required" / "Set Cancelled" disabled

### BC-PG-005: Plant Owner site accepts a free-text country
**Where:** Plant Owners → ROGGER CLIFF → Sites → Add Site → COUNTRY ("Type to search…")
**Status:** Not Fixed (as of 09 Dec 2026)
**Expected:** only a country from the list can be saved
**Actual:** API stored `country: "Narnia"` and `country: "denm"` (typed text, nothing picked). UI saved without a warning.
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/site-location.spec.ts --project=chromium --workers=1 --trace=off --reporter=line` (SITE-13)
**History:** 09 Dec 2026 | Not Fixed | automation
- 10 Dec 2026 | Not Fixed | automation | SITE-13: country "Narnia" stored; SITE-14: country search "denm" not case-insensitive
**Test data left:** sites "QA PG2 SITE …" on client ROGGER CLIFF, all deactivated (no hard delete exists)

### BC-PG-006: Smaller observations (confirm with dev)
**Status:** Open question (as of 09 Dec 2026)
- Archiving a package sends linked items back to To Be Purchased AND lists them under PO Packages → "Purchase Status reviews" ("Reverted…", Mark as reviewed). Corrected 09 Dec 2026 (an earlier note said nothing was listed). Open question: should the status wait for the review instead of reverting at once?
- PG view column filter does not trim spaces ("␣␣QPG2-ABV001␣␣" finds nothing) (PGV-24).
- Equipment View also shows PURCHASE STATUS / PURCHASE STATUS REASON (PGV-95b).
- Milestones: Save without Client DAP Date opens "Review Milestone Changes" instead of blocking at once (MS-33b); decimal weeks (2.5) accepted (MS-32). Working: Ship-Out after DAP blocked in the review, override reason required while In Execution, affected-equipment list, Reset to System Calculation.
- Milestones cannot be cleared once set on an In Execution project (PUT with empty values → 400 "can't be left empty"). Test values stay on 2609-01: DAP 2027-06-30, Workshop-to-Site 6 wk, FAT 3 wk, Fabrication 8 wk, NOT confirmed.
- dev console: CORS error on `/api/projects/43/all-documents` on every project page load (PKG-99 / PGV-99).
**History:** 09 Dec 2026 | Open | automation
- 10 Dec 2026 | Open | automation | PGV-24 (filter not trimmed) and CORS console error on `/all-documents` (PKG-99/PGV-99) still seen; MS-32/33b unchanged. PGV-95b closed as intended (S2: Purchase Status replaces Ordered in the existing list)
- 11 Dec 2026 | Open | automation | CORS console error on `/all-documents` still seen on every PO Packages page load (PKG-99). Archive → Purchase Status reviews works: reverted rows listed, "Mark N as reviewed" disabled until a note, reviewed row leaves the list (PKG-56..59)
- Removed 09 Dec 2026: "LEAD TIME cannot be overridden" — not a defect; the override is in the row's priority-dot panel (Override lead time / Change override / Reset to master), verified INT-40..47.

### BC-PG-007: Client roles see the Purchase Guidance View, the unallocated-purchased banner and its API
**Task / source:** Purchase Guidance v2 engineer → client E2E, 09 Dec 2026 (Q32: "No Client nor Externals should see any of the Purchase fields, progress bar")
**Where:** 2609-01 → Overall Equipment, logged in as clientAdmin (CLIENT ROLE_SG), plantOwner, workshop
**Status:** Not Fixed (as of 09 Dec 2026)
**Steps:** 1 engineer buys QPG2-ABV008 (package + Purchase Order); 2 log in as each client role, open 2609-01; 3 click "Purchase Guidance View"; 4 GET `/api/projects/43/equipment/unallocated-purchased`
**Expected:** no Purchase Guidance View toggle, no purchase banner, API 403 (like `/purchase-guidance`, which is 403)
**Actual:** UI: toggle "Purchase Guidance View" shown to all 3 roles; clicking it shows "Unallocated Purchased Items – Disposition Required 6 — Ordered items no longer assigned to a Tag. Their PO and history are kept." and the table hangs on "Loading…". API: `/equipment/unallocated-purchased` → 200 with 6 items for all 3 roles; equipment row carries `purchaseStatus: "Purchased"` (see BC-PG-002). Working: the Purchase Order document is not in the client's project documents (list and direct GET 404), PO document visibility "Internal Only", `/purchase-guidance` 403.
**Evidence:** `ec_clientAdmin_pg_view.png` (scratchpad run ec4/ec6)
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/pg-engineer-client-e2e.spec.ts --project=chromium --workers=1 --trace=off --reporter=line` (EC-<role>-05..08)
**History:** 09 Dec 2026 | Not Fixed | automation | 2 clean runs; pd / external / affiliate not tested (no credentials)
- 10 Dec 2026 | Not Fixed | automation | EC-*-02/05/06/07/08: clientAdmin, plantOwner, workshop see the PG view toggle, unallocated-purchased banner/API (200, 7 items) and the view hangs on "Loading..."
**Test data left:** archived package 2609-01-PO1DM (engineer)

### BC-PG-008: Engineer not assigned to a project gets 200 on the purchase-data PATCH
**Task / source:** Purchase Guidance v2 security, 09 Dec 2026
**Where:** API `PATCH /api/projects/24/equipment/purchase` (2607-04, engineer VOLVO USER'S not assigned)
**Status:** Not Fixed / suspected (as of 09 Dec 2026)
**Steps:** engineer token; send one change whose value equals the current value (no-op, by house rule we never change another project's data)
**Expected:** 403 before any field is compared (`/po-packages/access` says `canEdit: false`; POST package → 403)
**Actual:** 200 `{"succeeded":true,"updatedRows":0,"updatedFields":0}`. The permission check does not run before the change comparison, so a real change may also go through. Needs a dev check or a disposable project to prove.
**Re-run:** `pg-security.spec.ts` (SEC-21) and `pg-integration.spec.ts` (INT-82)
**History:** 09 Dec 2026 | Not Fixed | automation | 6 runs
- 10 Dec 2026 | Not Fixed | automation | INT-82 / SEC-21: non-assigned engineer no-op PATCH on 2607-04 → 200

### BC-PG-009: PO Package document upload accepts .exe / .html and keeps "../" in the file name
**Where:** API `POST /api/projects/43/po-packages/{id}/documents` (multipart), own packages
**Status:** Not Fixed (as of 09 Dec 2026)
**Expected:** only document types (pdf, office, images) accepted; file name stripped of path parts
**Actual:** `.exe` (application/x-msdownload) → 200, `.html` → 200, exe bytes renamed `.pdf` → 200; file name `../../../qa_pg2_traversal.pdf` stored and returned as-is. Working: 0-byte file refused ("Choose the file to upload."), unknown subcategory 400, duplicate content 409.
**Re-run:** `pg-security.spec.ts` (SEC-50..54)
**History:** 09 Dec 2026 | Not Fixed | automation
- 10 Dec 2026 | Not Fixed | automation | SEC-50/51/54: .exe and .html accepted (200), stored name `../../../qa_pg2_traversal.pdf`
- 11 Dec 2026 | Not Fixed | automation | SEC-50/51/54: .exe / .html still 200, `../../../qa_pg2_traversal.pdf` stored as-is; exe renamed .pdf 200 (SEC-53)
**Test data left:** documents on archived packages "QA PG2 … up exe/html/fake/trav"

### BC-PG-010: Export CSV does not neutralise formula cells
**Where:** 2609-01 → Purchase Guidance View → Export CSV
**Status:** Not Fixed (as of 09 Dec 2026)
**Steps:** Remarks of own row QPG2-ABV007 = `=HYPERLINK("http://example.invalid","x")`; Export CSV
**Expected:** cell starting with = + - @ is prefixed (e.g. `'=`) so Excel does not run it
**Actual:** exported as `"=HYPERLINK(""http://example.invalid"",""x"")"` — opens as a live formula
**Re-run:** `pg-security.spec.ts` (SEC-65)
**History:** 09 Dec 2026 | Not Fixed | automation
- 10 Dec 2026 | Not Fixed | automation | SEC-65: `=HYPERLINK(...)` exported as-is

### BC-PG-011: Execution-stage rules not enforced for an existing project; site confirmation lost on edit
**Task / source:** spec "Execution-Stage Review", "Site location", Q10; guide 7.3. Project 2611-01 (user-approved for stage tests)
**Where:** Projects → 2611-01 → Edit Project → Project Site Location / Stage; Milestones tab
**Status:** Partially fixed (as of 11 Dec 2026)
**Actual / UI:**
- 2611-01 was In Execution with no milestones and no site. Opening it showed no review prompt (Q10: "When a project is open/changed to In Execution, the user must review and complete the required milestones"). ST-01/ST-02, first run.
- Edit Project showed site badge "Preliminary" with "It must be confirmed before the project can move to In Execution" on a project already In Execution (ST-04).
- After the site was confirmed ("Confirmed by SG_USER_ADMIN G on 09 Dec 26"), opening Edit again shows "I confirm this is the actual project delivery location" UNticked; changing the stage then fails with "Confirm the Project Site Location before moving the project to In Execution." although the badge says Confirmed. Re-ticking lets it continue (ST-39).
- Deactivating a site that a project uses is allowed without a warning (API 200); the project keeps the copied address (ST-44/45) — confirm intended.
- 2609-01 (11 Dec 2026): stage "In Execution" with **no Delivery Site** (`siteLocation: null`) and **milestones not confirmed** (`isConfirmed: false`, badge "Not confirmed"). Opening the project and the Milestones tab showed no review prompt. Doc: S4 "must be confirmed before the project enters In Execution"; S3 "The project must not enter In Execution until the required milestones have been completed and the assumptions confirmed"; User Guide "Milestones must be confirmed before the project can move to In Execution"; Q10 "When a project is open/changed to In Execution, the user must review and complete the required milestones". Impact: Project Site has no country, so no route duration matches and every item shows Missing Information (499 of 506) until a site is set.
**Working:** Won → In Execution blocked without a confirmed site; Delivery Site lists active sites only and fills read-only fields; confirm checkbox disabled until a site is chosen; "Milestone Review — moving to In Execution" dialog shows DAP, durations, every calculated date with source, Override, History; Confirm disabled with empty DAP; Confirm milestones → In Execution; milestones cannot be cleared once In Execution (400); history recorded.
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/project-stage.spec.ts --project=chromium --workers=1 --trace=off --reporter=line`
**History:** 09 Dec 2026 | Partially fixed | automation | 8 runs
- 10 Dec 2026 | Not re-run | automation | project-stage spec not run: 2611-01 is already In Execution with confirmed milestones, so ST-01/02/04/10..16 only re-test if it is moved back to Won
- 11 Dec 2026 | Not Fixed | automation | reproduced on the new project 2612-01 (milestones-requirements.spec.ts MSR-E43c): Won → In Execution review cancelled, Edit Project re-opened shows "Confirmed by SG_USER_ADMIN G on 11 Dec 26" but saving In Execution says "Confirm the Project Site Location before moving the project to In Execution."; re-ticking lets it go on. Evidence: user-stories/evidence/purchase_guidance/2026-12-11/msr_site_confirm_lost.png. Rest of the stage flow PASS (MSR-E30..E46): Draft → Quotation → Won without review, API PUT to In Execution refused 400 "Complete and confirm the Project Milestones review…", mandatory review dialog, Confirm disabled with empty DAP, confirm → In Execution
- 11 Dec 2026 | Not Fixed | automation | 2609-01 found In Execution with no Delivery Site and unconfirmed milestones, no review prompt on open (pg-ordered-happy-path.spec.ts HP-03a/HP-06b). Own site "QA PG2 SITE HP 469173" (Denmark) then set and confirmed through Edit Project so the happy path could run; milestones left unconfirmed. Evidence: user-stories/evidence/purchase_guidance/2026-12-11/hp_2609_in_execution_not_confirmed.png
**Test data left:** 2611-01 now In Execution with confirmed milestones (DAP 2027-09-30, 6/3/10 wk) and site "QA PG2 SITE STAGE 680550" (deactivated by ST-44; address kept); deactivated sites "QA PG2 SITE STAGE …" on ROGGER CLIFF

### BC-PG-012: Low-severity API / UI consistency
**Status:** Open question (as of 09 Dec 2026)
- `GET /api/projects/44/po-packages/{2609-01 package}/history` → 200 `[]` while get/links/documents → 404 (no data leaked, inconsistent) (SEC-10).
- `GET /api/projects/999999/po-packages` → 200 `[]` instead of 404 (SEC-15).
- Lead-time "Reset to master" uses the browser's native confirm() ("Reset the lead time to the master Typical Lead Time for this project?"); every other confirmation uses the app's modal (INT-47).
- Non-assigned engineer can call milestone `/preview` on 2607-04 (200, read-only) (SEC-22).
**History:** 09 Dec 2026 | Open | automation
- 10 Dec 2026 | Open | automation | SEC-10 (history 200 []) and SEC-15 (unknown project 200 []) unchanged; INT-47 native confirm unchanged
- 11 Dec 2026 | Open | automation | SEC-10 / SEC-15 unchanged

### BC-PG-013: Button label casing differs inside the module
**Status:** Open question (as of 09 Dec 2026) — compared with existing screens; needs a product decision on one style
- Title Case (matches existing modules): New PO Package, Export CSV, Reset Filters, Edit Equipment Data, Edit Purchase Data, Bulk Edit, Review & Save, Save Changes (Edit Project), Save Site, Add Site.
- Sentence case (new in this module): Save changes (milestone review), Confirm milestones, Save route, Clear route, Mark as reviewed, Override lead time, Change override, Reset to master, Save override, Stop editing.
- Data casing: route rule "Test1" (another user's) stores Ship From `denmark` in lower case; it appears as "denmark" in the dot panel / route table and "DENMARK" in upper-cased grid cells.
**History:** 09 Dec 2026 | Open | automation (labels read from screenshots and button lists of the specs)
- 10 Dec 2026 | Open | automation | today's build stores and shows most data and labels in UPPER CASE (milestone labels/rows/formulas, site names, package descriptions, reasons, review values); buttons stay mixed ("Save changes", "Confirm milestones", "Mark as reviewed" vs "Review & Save", "Export CSV"). Specs updated to compare without case

### BC-PG-014: Purchase Guidance View toolbar does not fit at 1280 px
**Task / source:** Purchase Guidance retest 10 Dec 2026 (UI consistency)
**Where:** 2609-01 → Overall Equipment → Purchase Guidance View (and Equipment View), browser width 1280
**Status:** Not Fixed (as of 10 Dec 2026)
**Steps:** open the Overall Equipment tab at 1280 × 720
**Expected:** title, view switch and toolbar buttons on one readable row (or wrapped cleanly)
**Actual / UI:** "Equipment List" heading and its subtitle are squeezed into a ~70 px column (one word per line); the "Equipment View | Purchase Guidance View" switch is clipped ("quipment View" / "Purchase Guidance Vie"); "Export CSV" wraps to two lines; the "Columns" button is cut off at the right edge. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/pgv_toolbar_1280.png
**Re-run:** any PG spec screenshot (`pgv_end.png`) from `purchase-guidance-view.spec.ts`
**History:**
- 10 Dec 2026 | Not Fixed | automation
- 10 Dec 2026 | Not Fixed | manual (tester) | also on a wide screen: once a legend filter is on ("Clear: Overdue" appears) Export CSV wraps onto two lines. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m10_bESpWc-yEtxX.png
**Test data left:** none

### BC-PG-015: Column filters only search the rows already loaded; a filter with no loaded match cannot load more
**Task / source:** retest 10 Dec 2026 (S8 filtering, S9 "clicking a segment should filter the equipment list")
**Where:** PG view, 506 items on 2609-01 (list loads 100 at a time)
**Status:** Not Fixed (as of 10 Dec 2026)
**Steps:** 1 open PG view; 2 type an existing tag (QPG2-ABV006, row ~450) in the TAG NO filter before scrolling
**Expected:** the item is found (filter on the whole list)
**Actual / UI:** "0 matching in the first 300 of 506 records (scroll to load more)" + "No items found matching your filters." — with no rows there is nothing to scroll, so the item cannot be reached without clearing the filter and scrolling first. Clicking the Overdue legend segment shows "0 matching in the first 100 of 506 records" for a few seconds until the background load finishes (GAP-B11a). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/filter_loaded_rows_only.png
**Re-run:** `pg-requirements-gaps.spec.ts -g "A-E"` (GAP-B11a) and `purchase-guidance-view.spec.ts` (PGV-21 needs loadAllRows first)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: legend PURCHASED on a fresh list: 0 rows at 2.5 s ("0 matching in the first 100 of 506"), all 7 only after 17.8 s
- 10 Dec 2026 | Open, seen again | pg-legend-columns-csv: under load, fresh click on legend PURCHASED showed 0 rows ("0 matching in the first 300 of 506 records") while the count said 7; on a quiet server the same click showed all 7 (intermittent, depends on how many rows lazy-loaded)
- 10 Dec 2026 | Not Fixed | automation
**Test data left:** none

### BC-PG-016: Manual "Via Workshop" planned route sets Ship To = Project Site
**Task / source:** retest 10 Dec 2026; client Q14 "Ship To is determined by the route: Direct-to-Site → Project Site, Via Workshop → TPS Workshop"
**Where:** PG view → Edit Purchase Data → PLANNED ROUTE "+ Add route" → Start from "Via Workshop" → Save route (own row QPG2-ABV005)
**Status:** Not Fixed (as of 10 Dec 2026)
**Expected:** Ship To = TPS Workshop (as Q14, and as the Skid/Module override path does: GAP-E11 → Ship To TPS Workshop, required at Workshop)
**Actual / UI:** route saved "Supplier → TPS Workshop → Project Site · Total 5 wk", ROUTE SOURCE "EQUIPMENT ROUTE (USER OVERRIDE)", but SHIP TO = "Project Site" (PGV-90). The dialog text says "Ship From and Ship To are set from the route's start and end", which contradicts Q14 for workshop routes. Re-opening the dialog still shows "Current Ship To: –". "Clear route" then did not remove the route (PGV-92). API: an equipment route leg ending at Workshop without a name is refused ("Leg 1 end: enter the workshop name.") while the UI template fills it. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/route_via_workshop_shipto.png
**Re-run:** `purchase-guidance-view.spec.ts` (PGV-85..92)
**History:**
- 10 Dec 2026 | Not Fixed | automation
**Test data left:** own row QPG2-ABV005 route is cleared by resetRows at the start of every PG spec

### BC-PG-017: Milestone audit history does not record the number of affected equipment
**Task / source:** S3 "Audit and Notifications: … Number of affected equipment items"
**Where:** `GET /api/projects/43/milestones/history`; Milestones → History
**Status:** Not Fixed (as of 10 Dec 2026)
**Actual / API:** entries carry fieldKey, old/new value, old/new source, reason, changedBy, changedAtUtc — no affected count (GAP-D24). UI: Milestones → History columns WHEN | USER | MILESTONE | PREVIOUS | NEW | REASON. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/milestone_history_no_count.png The impact review before save does show "Equipment affected: 506" and the Skid/Module history does store `affectedCount`, so the number is known but not kept for milestones.
**Re-run:** `pg-requirements-gaps.spec.ts -g "A-E"` (GAP-D24)
**History:**
- 10 Dec 2026 | Not Fixed | automation
- 11 Dec 2026 | Not Fixed | automation | MSR-A19: history keys milestoneHistoryId, fieldKey, fieldLabel, oldValue, newValue, oldSource, newSource, reason, changedBy, changedByName, changedAtUtc — still no affected count; preview reports equipmentImpact.affectedCount 506
**Test data left:** milestone history rows "QA PG2 <stamp> OVERRIDE" on 2609-01 (values restored)

### BC-PG-018: Skid/Module override "reset manual Ship To" does not move an item with a manual equipment route
**Task / source:** S6 "preserve that value unless the Engineer explicitly chooses to reset it to the new Skid/Module default"
**Where:** `PUT /api/projects/43/skid-routes` with `resetManualShipToIds: [11056]` (own row QPG2-ABV007 on own skid QG3xxx)
**Status:** Open question (as of 10 Dec 2026)
**Actual / API:** preview correctly lists QPG2-ABV007 as a manual override that is kept (GAP-E05) and the plain override leaves it on its equipment route (GAP-E12, correct per Q15). Saving again with its id in `resetManualShipToIds` returns 200 but the item stays `route.source = Equipment` (GAP-E15). UI (re-run with zz-pg3-issue-shots): X "SKID/MODULE OVERRIDE: TPS WORKSHOP", Y still "EQUIPMENT ROUTE (USER OVERRIDE)". Evidence: user-stories/evidence/purchase_guidance/2026-12-10/skid_reset_y_still_equipment.png Confirm whether the reset is meant only for a manual Ship To value (not a manual route); if it is meant for both, this is a defect.
**Re-run:** `pg-requirements-gaps.spec.ts -g "A-E"` (GAP-E01..E15)
**History:**
- 10 Dec 2026 | Open | automation
**Test data left:** none (skid value, override and routes restored)

### BC-PG-019: Purchase Guidance View is slow to show its first rows
**Task / source:** retest 10 Dec 2026, performance block (no SLA in the client doc; limit used 5 s)
**Where:** Overall Equipment → click "Purchase Guidance View" (506 items)
**Status:** Open (as of 10 Dec 2026)
**Actual:** first rows after 16.2 s (run 1), 10.1 s (run 2) and 9.1 s (run 3, zz-pg3-issue-shots; the browser got the purchase-guidance response 7.5 s after the click) (PERF-20). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/pgv_first_load_loading.png ("Loading..." at 4 s) The API behind it is fast: `GET /purchase-guidance` median 481 ms, 5 parallel calls slowest 2.99 s; equipment page median 978 ms (max 3.2 s); other screens: "What should I purchase next?" 0.7 s, Milestones 0.9 s, PO Packages 0.06 s; scroll-load of all rows 5.9 s.
**Re-run:** `pg-requirements-gaps.spec.ts -g performance`
**History:**
- 10 Dec 2026 | Open | automation
- 10 Dec 2026 | Open | manual (tester) | full list also slow: "200 matching in the first 200 of 506 records … Loading the rest of the list (200 of 506)" while the legend already shows totals. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m19_nwZfho42sm82.png
**Test data left:** none

### BC-PG-020: Low-severity wording / input observations (10 Dec 2026)
**Status:** Open question (as of 10 Dec 2026)
- Review Purchase Changes dialog shows an "Override" badge on every CURRENT value, also untouched defaults (NOT ASSESSED, NO, empty remarks), while OVERRIDE REASON says "NOT REQUIRED" — the badge does not mean anything to the user there.
- Reason text grammar: "The latest purchase date was 9 Dec 2026 (1 days ago)".
- Decimal lead time 2.5 wk accepted (GAP-A08); Workshop-to-Site 0 wk accepted with no warning (GAP-D12) — doc: "Durations must be positive".
- Impact review has no "New alerts that will be generated" line — expected, alerts removed from scope (Q21/Q22).
**History:**
- 10 Dec 2026 | Open | automation


### BC-PG-021: Section 10 Alerts not implemented (out of scope per client, Q21/Q22)
**Status:** Not a defect / Out of scope  
**Doc:** section 10 lists 7 portal + email alerts. Client answer (lines 770-771): "We do not need alerts now, the traffic light system and progress indicator will be the reminder". Section 3 impact summary line "New alerts that will be generated" falls away with it.  
**Check:** zz-pg-alerts-probe.spec.ts: Engineer 83 / Super Admin 69 bell notifications, 0 procurement alerts.  
**History:** 2026-12-10 | Not implemented (expected) | Claude | probe run on dev, Chrome

### BC-PG-021: Moving to another project's Purchase Guidance View keeps showing the previous project's rows
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** 2609-01 PG view → back arrow → Projects → 2603-05 → Overall Equipment
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** 1 open 2609-01 PG view; 2 back arrow, open 2603-05; 3 Overall Equipment (PG view stays selected)
**Expected:** only 2603-05 data (it has no PG items → empty message)
**Actual / UI:** header 2603-05 but 100 rows of 2609-01 (P&ID 2609-01-P03…, QA1-TEST01, 010-ABV10) with blank priority columns, subtitle "100 records"; still there after 6 s and after loading (MV-15). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/mv_14_empty_project.png
**Doc:** S1 single source of truth; S7 project milestones
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` -g "project switch"
**History:**
- 10 Dec 2026 | Not Fixed | manual + automation
**Test data left:** none

### BC-PG-022: Record count differs between views: PG View 506, Equipment View 505
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** 2609-01 → Overall Equipment, subtitles
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** PG view: wait for load, note "N records"; switch to Equipment View, note "N records"
**Expected:** same count or an explanation
**Actual / UI:** PG 506 (API 506) vs Equipment 505 (tester earlier: 505 vs 504). PG uses latest revision incl. Draft; Equipment View latest active revisions; 3 Systems have a Draft latest revision (P02-R01, P03-R01, P14-R02). Confirm whether Drafts should count; show the reason (MV-06). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m08_RY0HkXDE6OCN.png, m09_vze2JPAiEFn8.png
**Doc:** S1 "single source of truth … Equipment View | Purchase Guidance View"
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Not Fixed | manual + automation
**Test data left:** none

### BC-PG-023: Empty project: PG view "No active equipment found" while Equipment View has 3 records
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** 2603-05 → Overall Equipment → Purchase Guidance View
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** open 2603-05 → Overall Equipment (Equipment View: 3 records) → Purchase Guidance View
**Expected:** the same 3 items, or a message that matches the Drafts-inclusive subtitle
**Actual / UI:** "Latest revision of each System, incl. Drafts • 0 records" + "No active equipment found for this project." while Equipment View says "latest active P&ID revisions • 3 records" (MV2-14). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m18_d4M6Fz1hcw57.png, mv2_14_fresh_empty.png
**Doc:** S1 one list, two views
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` -g fresh
**History:**
- 10 Dec 2026 | Not Fixed | manual + automation
**Test data left:** none

### BC-PG-024: Unallocated purchased filter: subtitle keeps "506 records"
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** 2609-01 PG view → legend "Unallocated purchased 9"
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** click "Unallocated purchased" in the legend
**Expected:** subtitle shows "9 matching" like the other legend filters
**Actual / UI:** table shows the 9 items; subtitle still "506 records" (MV-17). Legend 9 = API 9; all 9 are QPG2-ABV001 copies from automation runs ("Equipment replaced"). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m20_QhW0gcjaOzFR.png
**Doc:** S11 Unallocated Purchased Items filter
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Not Fixed | manual + automation
**Test data left:** none

### BC-PG-025: "Consolidation required" checkbox takes 7–10 s to change, no progress shown
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** PG view → priority dot → panel → Consolidation required (own row QPG2-ABV008)
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Steps:** click the checkbox once
**Expected:** tick changes at once, saves in ~1 s
**Actual / UI:** tick changed after 9.6 s; PUT /api/projects/43/purchase-guidance/consolidation/21 200 after 6.9 s; no spinner, a second click flips it back (MV-09). Value restored. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m12_aXzLGTU37oPt.png, mv_09_consolidation.png
**Doc:** Q13 "can we have a checkbox for that?"
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Not Fixed | manual + automation
**Test data left:** none

### BC-PG-026: Export CSV has no UTF-8 BOM: Excel shows "Site Â· 30 Jun 27"
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Where:** PG view → Export CSV → open in Excel
**Status:** Partially fixed (as of 10 Dec 2026, later build)
**Steps:** Export CSV; open in Excel
**Expected:** "SITE · 30 JUN 27" as on screen
**Actual / UI:** file is UTF-8 without BOM → "Â·". Casing part fixed in the later build: headers and values now UPPER CASE as on screen (MV-11). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m14_n8FKf99Li3so.png, m15_xQcS7-zXkjbJ.png
**Doc:** S1 reuse existing columns (same values as screen)
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Partially fixed | manual + automation
**Test data left:** none

### BC-PG-027: Panel Route Duration shown twice ("UNKNOWN / UNKNOWN")
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** later build shows one "UNKNOWN" (MV-01). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m01_sBJdeY5kATNI.png, mv_01_panel.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation

### BC-PG-028: Blue frame around the whole progress bar when a legend segment is selected (client demo has none)
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** no frame on the later build (MV-02). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m02_vUQOOr88F4Qi.png, m03_aQHwTNbCWyBY.png (client demo), mv_02_segment_selected.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation

### BC-PG-029: Purchase guidance side panel looked messy (repeated missing-info text)
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** later build: centred dialog, each fact once (MV-08) — tester to re-check layout. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m11_unesD1u6YGgD.png, mv_01_panel.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation

### BC-PG-030: Lead-time override validation message under the buttons
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Fixed (as of 10 Dec 2026, later build)
**Actual:** later build: "Lead time is required." / "Reason is required." / "Must be more than 0 and at most 104 weeks." under the fields (MV-10, MV2-10). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m13_d0ReKYHw1Rho.png, mv_10_leadtime_validation.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation

### BC-PG-031: Horizontal scrollbar visible only after scrolling
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Not reproduced (as of 10 Dec 2026, later build)
**Actual:** at 1920×870 the bar is visible (y 855/870) (MV2-12); ask tester for zoom/window size. Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m16_P6_lTfyP5pbM.png, mv2_12_load.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Not reproduced | automation

### BC-PG-032: Header/toolbar/progress area scrolls with the list (Master Data keeps it fixed)
**Task / source:** tester's manual pass 10 Dec 2026, verified by script
**Status:** Not reproduced (as of 10 Dec 2026, later build)
**Actual:** at 1920×870 Export CSV stays at y 174 while the list scrolls; Master Data same (MV2-13, MV-13b). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m17_VfRlHAKPcC45.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` / `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify2.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line`
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Not reproduced | automation

### BC-PG-034: Export CSV leaves SHIP FROM empty when the value comes from Master Equipment
**Task / source:** user request 10 Dec 2026 "match the CSV with the listing"
**Where:** 2609-01 → Overall Equipment → Purchase Guidance View → Export CSV
**Status:** Open (as of 10 Dec 2026)
**Actual / UI:** listing shows SHIP FROM "ALFA LAVAL KOLDING" (QPG2-ABV901) and "QA SUPPLIER STOCKHOLM" (QPG2-ABV902) with a "Master" badge; the CSV has an empty SHIP FROM for both rows (full export and every filtered export). All other 28 columns match cell by cell for all 506 rows.
**Expected:** CSV carries the same effective value the listing shows (as it already does for LEAD TIME: "12 WK (MASTER)").
**Re-run:** `pg-legend-columns-csv.spec.ts` (PGD-16-val-SHIP FROM, PGD-22-*-val-SHIP FROM)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: SHIP FROM still empty in CSV for QPG2-ABV901 / 902 (Master values); other 10 Ship From values match
- 10 Dec 2026 | Open | automation
**Test data left:** none (read-only)

### BC-PG-035: Export CSV ignores the "Unallocated purchased" view
**Where:** Purchase Guidance View → click "UNALLOCATED PURCHASED n" → Export CSV
**Status:** Open (as of 10 Dec 2026)
**Actual:** the view lists the unallocated items (8 on the re-run, 9 on the first run, all PI-00000x copies of own tag QPG2-ABV001, no P&ID); Export CSV downloads all 506 project rows. Every other legend filter exports exactly the filtered rows.
**Expected:** export what is shown, or disable/hide Export in that view.
**Open question:** Unallocated purchased (8) > Purchased (7): all entries are repeat "Retain as Project Spare" items of one automation tag; confirm repeated replacements should each create a Purchased Item.
**Re-run:** `pg-legend-columns-csv.spec.ts` (PGD-22-Unallocated purchased-*, PGD-06)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: Unallocated view 8 items, CSV 506 rows, no PI- numbers
- 10 Dec 2026 | Open | automation
**Test data left:** none (read-only)

### BC-PG-036: Case / empty-cell consistency between listing and CSV
**Status:** Open (as of 10 Dec 2026)
- Headers: listing and CSV both upper case, same order (PASS). CSV adds one column not in the listing: PRIORITY REASON.
- CSV values are upper case and match the listing's displayed case (PASS, 0 case-only differences over 506 rows x 29 columns). Note: the listing gets upper case for REQUIRED, LEAD TIME, ROUTE SOURCE, PURCHASE STATUS, GOODS INSPECTION APPROVED, FAT REQUIRED, SAT REQUIRED, REMARKS from CSS only (the API stores mixed case), so copy/paste from the screen gives mixed case.
- Cell badges inside the upper-case table are mixed case: Review, Override, System, Long lead, Master.
- Empty cells use two markers: "-" (U+002D) and "–" (U+2013), depending on the column.
- LEAD TIME: listing "12 wk" + Master badge, CSV "12 WK (MASTER)".
**Re-run:** `pg-legend-columns-csv.spec.ts` (PGD-14, PGD-16-*, PGD-17, PGD-18, PGD-19)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: still "-" and "–"; badges Override / System / Long lead / Master in mixed case
- 10 Dec 2026 | Open | automation

### BC-PG-033: LATEST PO DATE shows "–" and a "Long lead" badge together
**Task / source:** tester's manual finding 10 Dec 2026; Q19 (long lead ≥ 8 wk), 30 Nov Missing Information answer
**Where:** 2609-01 → Purchase Guidance View → LATEST PO DATE (QPG2-ABV901, QPG2-ABV902)
**Status:** Not Fixed (as of 10 Dec 2026, later build)
**Expected:** no date → show why (missing route duration) or only "–"; "Long lead" belongs with LEAD TIME
**Actual / UI:** "–" + purple "Long lead" badge in the date cell. API: isLongLead true, latestPoDate null, priority MissingInformation, missing route duration (ABV901 12 wk Master, DENMARK → Project Site; ABV902 8 wk Master, SWEDEN → Project Site). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/longlead_dash_tester.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-longlead-dash.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` (read-only)
**History:**
- 10 Dec 2026 | Not Fixed | manual (tester) + automation (API)
**Test data left:** none (ABV901/902 belong to the RC integration fixture)

### BC-PG-037: Edit Purchase Data text boxes allow more characters than the server accepts
**Where:** Purchase Guidance View → Edit Purchase Data → SHIP FROM / SHIP TO / REMARKS cell (own row QPG2-ABV007)
**Status:** Open (as of 11 Dec 2026)
**Actual:** input maxlength 150 / 305 / 550, API limit 100 / 255 / 500 (from `/equipment/purchase/options`). Typing 120 chars in Ship From is accepted by the box, then the cell shows "Ship From can be at most 100 characters (120 entered)" and the value is not queued; the API refuses it (400). So no bad data is saved, but the box lets the user type 50 characters too many.
**Expected:** input maxlength = API limit (100 / 255 / 500).
**Re-run:** `purchase-guidance-view.spec.ts` (PGV-62, PGV-65)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: box 150 / 305 / 550 vs API 100 / 255 / 500
- 10 Dec 2026 | Open | automation
- 11 Dec 2026 | Open | retest
**Test data left:** none (own row, nothing saved)

### BC-PG-038: Column filter does not ignore leading/trailing spaces
**Where:** Purchase Guidance View → TAG NO filter
**Status:** Open (as of 11 Dec 2026)
**Actual:** " QPG2-ABV001 " (spaces around, e.g. pasted) finds no row; "QPG2-ABV001" finds it.
**Expected:** spaces around the filter text are ignored.
**Re-run:** `purchase-guidance-view.spec.ts` (PGV-24)
**History:**
- 11 Dec 2026 | Not fixed | retest `pg-legend-columns-csv.spec.ts -g Retest`: "  QPG2-ABV001  " finds 0 rows
- 10 Dec 2026 | Open | automation
**Test data left:** none

### BC-PG-039: PO Packages: no toast on create / archive, and inline validation differs between dialogs
**Task / source:** user report 11 Dec 2026 (screenshot of New PO Package dialog), verified by probe
**Where:** 2609-01 → PO Packages → New PO Package / package → Details / Archive PO Package
**Status:** Open (as of 11 Dec 2026)
**Steps:** 1 New PO Package, leave Supplier empty, touch and leave the fields, click Create; 2 choose a supplier, Create; 3 Details: type a PO price without currency, then choose EUR and Save changes; 4 Archive PO Package with a reason
**Expected:** one feedback style for the module: a missing required field says what is missing next to it (as other modules do, e.g. "Title is required."), and every successful create / save / archive shows a success toast (other modules: "Category saved successfully", "Spare part saved successfully").
**Actual:**
- Create: no toast. The dialog silently switches to the new package's "Add Linked Equipment" tab (DOM watched for 6 s: no toast / alert node).
- New dialog validation: no inline message for the empty Supplier, even after touching the field and clicking the greyed Create button. Only the red `*` and a grey "select the supplier" hint inside the read-only Package ID box; the button has no tooltip saying why it is disabled.
- Details: price without currency shows a red inline "Choose the currency." (twice: under the field and above Save) and Save stays enabled. So this dialog validates inline, the New dialog doesn't.
- Save changes: a green inline "Saved." text, not a toast. A third feedback style in the same module.
- Archive: no toast; the package just turns ARCHIVED. Unlink and Archive reason: button disabled, no message.
- Side note: the PO PRICE input is a narrow box next to the currency select; the typed value is barely visible (see v5_after_save.png).
**Evidence:** `user-stories/evidence/purchase_guidance/BC-PG-039/` (user_new_dialog, v1_untouched, v3_create_clicked_empty, v4_after_create, details_choose_currency_twice, v5_after_save, v6_after_archive)
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg5-pkg-validation-probe.spec.ts --project=chromium --workers=1 --trace=off --reporter=line` (PROBE lines 1-…6-)
**History:**
- 11 Dec 2026 | Open | automation probe | create / archive toasts [], save = inline "Saved.", New dialog reds = only "*"
**Test data left:** archived package 2609-01-PO1FI "QA PG2 854083 VALIDATION PROBE"

### BC-PG-040: Engineer not assigned to a project can edit and save its Project Milestones
**Task / source:** doc section 3 "System-Calculated Values: remain editable by an authorised user"; guide 2.7 (non-assigned engineer = view only); user task 11 Dec 2026 (milestone role-wise testing)
**Where:** Projects → 2607-04 (engineer VOLVO USER'S is NOT assigned) → Milestones; `PUT /api/projects/24/milestones`
**Status:** Open (as of 11 Dec 2026) — High
**Steps:** 1 log in as the Engineer; 2 open 2607-04 → Milestones; 3 type values and Save; API: PUT /api/projects/24/milestones with the engineer's token
**Expected:** view only, like PO Packages on the same project ("Only Super Admin or an assigned engineer…", canEdit false, POST 403): inputs disabled, no Save / Confirm / Override; API 403
**Actual / API:** PUT → **200** and the record is stored (`exists: true`). An invalid body gets a 400 validation message first, so the access check is not done before validation (MSR-B22). Preview → 200 (SEC-22).
**Actual / UI:** Milestones tab fully editable: inputs enabled, pencil (override) buttons, Save visible (MSR-D02). Evidence: user-stories/evidence/purchase_guidance/2026-12-11/msr_role_engineer_2607-04.png (circle the inputs and the Save button)
**Working:** assigned engineer can edit 2609-01 (MSR-B21, D01); clientAdmin / workshop / plantOwner get 403 on GET / history / preview / PUT and see no Milestones tab (MSR-B10, D-*); no token / forged token 401 (MSR-B01/02)
**Related:** BC-PG-008 (same gap on the purchase-data PATCH)
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/milestones-requirements.spec.ts -g "MSR B|MSR D" --project=chromium --workers=1 --trace=off --reporter=line`
**History:**
- 11 Dec 2026 | Open | automation | B22b 200, D02 tab editable + Save
**Test data left:** 2607-04 now has an EMPTY milestone record (all inputs null, FAT 3, not confirmed) written by the B22b probe

### BC-PG-041: Milestone preview slows to ~21 s each when 20 run at once
**Task / source:** user task 11 Dec 2026 (milestone performance testing)
**Where:** `POST /api/projects/43/milestones/preview` (runs on every input change in the Milestones tab and before Save)
**Status:** Open (as of 11 Dec 2026) — Medium
**Actual / API:** single preview median 286 ms; 10 mixed parallel GET/preview 2.5 s in total; **20 parallel previews: median 21.2 s, slowest 23.4 s** (all 200, no 5xx) (MSR-C03/C05, B62/B63). The preview re-computes the impact on all 506 equipment rows each time.
**Expected:** ≤ 3 s per call under 20 concurrent users (several engineers editing milestones at the same time)
**Working:** GET milestones 115 ms, history 123 ms, PUT save 110 ms; Milestones tab table shown in 3.4 s
**Re-run:** `… milestones-requirements.spec.ts -g "MSR B|MSR C" …`
**History:**
- 11 Dec 2026 | Open | automation
**Test data left:** none

### BC-PG-042: "How it is calculated" keeps the old weeks after an input change (date already recalculated)
**Task / source:** doc section 3 "Display the assumption or formula used" + "Recalculate when a dependent milestone changes"; user task 11 Dec 2026
**Where:** 2609-01 → Milestones → change Workshop-to-Site duration (6 → 7), before Save
**Status:** Open (as of 11 Dec 2026) — Low
**Expected:** the DATE and the HOW IT IS CALCULATED text change together: "CLIENT DAP − 7 WK WORKSHOP-TO-SITE DURATION"
**Actual / UI:** the date updates in ~160 ms (12 MAY 27 = DAP 30 Jun 27 − 7 wk) but the formula still reads "CLIENT DAP − 6 WK WORKSHOP-TO-SITE DURATION" 1.5 s later; it only changes after Save. The user sees a date that does not match the formula next to it (MSR-C12). Evidence: user-stories/evidence/purchase_guidance/2026-12-11/msr_formula_stale.png (circle the formula cell)
**Actual / API:** POST /milestones/preview returns "Client DAP − 7 wk Workshop-to-Site duration" (zz-ms-formula-probe), so the UI shows the saved formula instead of the preview one
**Re-run:** `… milestones-requirements.spec.ts -g "MSR C" …`
**History:**
- 11 Dec 2026 | Open | automation
**Test data left:** none (not saved)

### BC-PG-043: Milestones tab small usability gaps (no unsaved-changes warning, Escape, no save toast)
**Task / source:** user request 11 Dec 2026 "check every button, checkbox, edit and reset"; consistency with other modules
**Where:** 2612-01 → Milestones
**Status:** Open (as of 11 Dec 2026) — Low (confirm with dev / client)
**Actual / UI:**
- Change an input (FAT 3 → 4), click another project tab and come back: the edit is gone and no "unsaved changes" warning was shown (MSR-F30).
- Escape does not close the inline override editor (MSR-F21) or the Milestone History dialog (only the X closes it) (MSR-F43).
- Save changes stores the values but shows no success toast (MSR-F52); other modules show one.
**Working:** every control behaves as the doc says (MSR-F 32/0): both Not Applicable checkboxes, 3 pencils, Apply / Cancel, reset icons, Save enable/disable, review dialog, History columns/rows, back arrow.
**Re-run:** `… milestones-requirements.spec.ts -g "MSR F" …`
**History:**
- 11 Dec 2026 | Open | automation
**Test data left:** 2612-01 milestones restored (DAP 2027-10-29, 6/3/8 wk, FAT user override 26 Aug 27 kept as before)
