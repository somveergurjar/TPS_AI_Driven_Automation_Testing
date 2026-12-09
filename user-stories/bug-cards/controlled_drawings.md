# Bug cards — Controlled Drawings module

Format and rules: [README.md](README.md). Scripts: [tests/TASK_REGISTRY.md](../../tests/TASK_REGISTRY.md). Client points are also tracked in [LA_Staging_General_Comments_Tracker.md](../LA_Staging_General_Comments_Tracker.md).

### BC-CD-068: Bulk Area Update copies wrong sub-areas
**Task / source:** client point 68 plus the 2 Nov addition (target area got blank and extra sub-areas; U01/U02 HOT WATER SYSTEM should be the only ones). Reported "not working as expected" again after the 5 Nov round.
**Where:** project 2609-01, system revision, Equipment tab, "Bulk Area Update" modal
**Status:** **Fixed** (as of 6 Nov 2026). Three edge findings from 5 Nov not re-run.
**Steps:** create own system with source area (U01 + U02 HOT WATER SYSTEM plus an unused V09 decoy) and target area; add 3 equipment; Bulk Area Update moves 2 tags from source to target in the real modal.
**Expected:** target gets exactly U01 + U02 HOT WATER SYSTEM, no blank or unused sub-location, source unchanged, preview line matches what is created, moved equipment opens without error.
**Actual (6 Nov):** target sub-locations exactly U01 + U02; no blank row; decoy not copied; source still has 3; preview "create 2" and 2 created; PATCH bulk-area returned 204; moved tag opens in Edit with no 4xx/5xx and shows HOT WATER SYSTEM.
**Re-run:** see registry row "68".
**History:**
- 5 Nov 2026 | Fixed for client example, 4 open edge findings (preview undercount, silent relabel when target holds same Skid/Seq, API accepts duplicate Skid/Seq, Client Admin reads areas of a project it cannot open) | Claude
- 6 Nov 2026 | Fixed; preview undercount now fixed; other three not re-run | Claude, after dev redeploy
**Test data left:** system 2609-01-P25 (5 Nov) and 2609-01-P26 rev 169 (6 Nov), areas P68S/P68T...

### BC-CD-204: Default Tag and Supplier ID not given for a new system
**Task / source:** client point 204, reported "not working as expected, still not getting default Tag and Supplier ID for new system" (6 Nov 2026). Screenshot link was not reachable and no written definition exists.
**Where:** Add Equipment on a brand-new system revision
**Status:** **Fine per user** (as of 6 Nov 2026). No automated pass/fail exists.
**Steps:** open Add Equipment on a new system.
**Expected:** unknown, not documented.
**Actual (6 Nov, before the user's check):** every field blank (Supplier, Item Family, Supplier ID, Area Code, Tag Prefix, Sequence, Tag No "-"); choosing Supplier + Family did not pre-fill Supplier ID (3 masters exist for ALFA LAVAL / SOLENOID_VALVE).
**Re-run:** registry row "204" (captures the blank form only).
**History:**
- 6 Nov 2026 | script saw blank form, reported unconfirmed | Claude
- 6 Nov 2026 | user observed it working now | user
**Test data left:** none beyond 2609-01-P26.

### BC-CD-204-SIN: Supplier Identification No cannot be modified in Edit Equipment
**Task / source:** "Additional issue" sent with point 204 on 6 Nov 2026 (screenshot of Edit Equipment, Supplier Identification Number (Master Key) highlighted).
**Where:** Edit Equipment modal on 2609-01-P26-R00
**Status:** **Fixed** (as of 6 Nov 2026).
**Steps:** open an equipment row, open the Supplier Identification Number dropdown, pick another master, Save Changes.
**Expected:** the new Supplier ID is saved and shown.
**Actual:** `PUT /api/revisions/169/equipment/10287` returned 204, the API read back the new value, the modal closed. B to A and A to B both persisted. The first save of the day showed "Saving..." for more than 4.5 s before completing, so a slow save can look like a failed one.
**Re-run:** registry row "Supplier Identification No".
**History:** 6 Nov 2026 | Fixed | Claude
13 Nov 2026 | Dev (Supravat Sarkar) reports 500 on PUT .../equipment/10287 for a record whose Location was changed (PO fields blank). Rerun on own data (2609-01, P31): PUT .../equipment/10301 -> 204, persisted, reopen OK. Not reproduced; reporter's record 10287 not tested. Side: GET /api/tag/for-project/43 -> 500 when Edit modal opens | Claude
**Test data left:** ABV30 on 2609-01-P26 is back to its original Supplier ID.

### BC-CD-48B: Closed Execution Systems still resolve latest Master Document links and revisions
**Task / source:** Point 48b (NEW), client LA Staging comments, added 5 Nov 2026. A frozen System revision must keep the exact Master Document link and revision captured at the freeze; open ones follow the latest.
**Where:** project 2609-01. Own frozen system 2609-01-P29-R00 (rev 173), fixture 2609-01-P03-R01 (rev 135, frozen), open system 2609-01-P27-R00 (rev 171).
**Status:** **Fixed** (as of 6 Nov 2026) for new links, new document revisions and a supporting file added after the freeze. Not tested: a new System revision created from a frozen one inheriting the latest links (and Rejected/Recalled/Superseded content), and the Super Admin supporting-file lock banner from the JLL87 comment. Side finding: 121-D quick filters on System > Documents still missing (separate point).
**Steps:** 1) create own System, add E11767, create document D00440 linked to E11767 (Rev0). 2) Upload primary P&ID PDF + DWG, TPS Release for Client Review, Super Admin Override - Release Now; lock endpoint turns isFrozen=true; snapshot of linked/uploaded saved. 3) Create New Revision on the document with a new file (Rev1). 4) Add a supporting file to the document. 5) Compare frozen vs open System via API and UI.
**Expected:** frozen System still shows the document at Rev0 and nothing else changes; open System shows Rev1.
**Actual:** API: GET /api/pid-revision-documents/linked/173 (frozen) still Rev0/Rev0 and whole linked + uploaded JSON identical to the freeze snapshot after the new revision and after the supporting file; linked/171 (open) shows Rev1/Rev1. UI: frozen System > Documents row D00440 REV0, open System row D00440 REV1. 48b-1 (doc linked after the freeze never appears in a frozen System) PASS in the point 121 run the same day. Caveat: I did not independently confirm that the supporting file was saved on the document, only that the frozen snapshot did not change.
**Re-run:** registry row 48b.
**History:** 6 Nov 2026 | Fixed (links, revisions, supporting-file snapshot) | Claude; earlier same day: partial, blocked for lack of a frozen fixture with a linked doc
**Test data left:** frozen system 2609-01-P29 (cannot be removed), document QA48B DOC 308928 archived, older QA121 LINK documents still active, open system 2609-01-P27.

### BC-CD-211: Changing Supplier or Item Family Code must auto-reset the selected Supplier Identification Number
**Task / source:** client point 211 (LA Staging general comments), 2026-11-17. Screenshot: Add Equipment to Revision, Supplier + Item Family Code highlighted
**Where:** project 2609-01, own system (QA P211 ..., e.g. 2609-01-P34) R00 > Equipment tab > Add Equipment modal, Super Admin
**Status:** Fixed (as of 2026-11-17)
**Steps:** 1. Supplier ALFA LAVAL, family SOLENOID_VALVE, Supplier ID QA_SQ_EQ_A_... selected. 2. Change family to BALL_VALVE. 3. Restore, then change supplier to ALPHA VALVES LTD.
**Expected:** Supplier ID cleared each time (old value no longer valid).
**Actual:** API: none called (no save). UI: family change -> Supplier ID empty; supplier change -> Supplier ID empty. Observation: after a supplier change the Item Family Code keeps its old value (SOLENOID_VALVE) even though it was picked under the previous supplier; the client text does not ask for this, confirm with the client.
**Re-run:** see tests/TASK_REGISTRY.md (point211)
**History:** 2026-11-17 | Fixed | Claude | first run, family + supplier change by selecting an option
**Test data left:** system 2609-01-P34 "QA P211 ..." (no equipment saved; delete via UI if wanted)

### BC-CD-219: System Spare Parts tab loses one of the equipment a spare part is related to
**Task / source:** client point 219 (LA Staging general comments), 2026-11-17. Screenshots from 2611-02-P01-R00 and 2611-02-P02-R00: spare 9611923021 is linked to equipment 9612194002 and 9612194003 (Equipment tab shows both), the Spare Parts tab shows only part of that relation; same on P02 for 9611921814 vs 9613100409.
**Where:** project 2609-01 (designated), own system 2609-01-P25 rev 165, Spare Parts tab, Super Admin. Client project 2611-02 not touched.
**Status:** Fixed on test data (as of 2026-11-17); not confirmed on the client's own 2611-02 data
**Steps:** 1. Add a second master equipment (B) to the system next to A. 2. Link one spare part (1037) to A and B. 3. GET /api/revisions/165/spare-parts. 4. Open the system Spare Parts tab.
**Expected:** every linked equipment is shown for the spare part.
**Actual:** API 200: ONE row for spare 1037, equipmentSupplierIdentificationNo = "QA_SQ_EQ_A_..., QA_SQ_EQ_B_..." (comma-joined), linkedEquipmentCount=2. UI: the row's equipment cell shows both SINs. Note: the client's own screenshot 1 also shows both SINs in one cell, so the visible symptom there may be cell width/wrapping or per-project data.
**Re-run:** registry row 219.
**History:** 2026-11-17 | Fixed (test data) | Claude | first run; read-only scan found no shared spare part in 2609-01, so data was seeded
**Test data left:** none (spare 1037 relinked to B only, added equipment line deleted). Screenshot in session scratchpad only.

### BC-CD-220: Equipment tab "Export CSV" does not download the whole list
**Task / source:** client point 220 (LA Staging general comments), 2026-11-17. Client system 2611-02-P01-R00 "NEW MIXING SYSTEM": list shows 563 items, the exported CSV stops at about B2-MW50 / B2-PT50 while the list continues (B2-SB50, B2-SB51, B2-STR01 ... C0-ABA90 ...). User asked to verify on the two SG_INSURE automation projects with a system that has more equipment, list vs CSV.
**Where:** project 2609-01, own system 2609-01-P41 "QA P220 024039" R00 > Equipment tab > Export CSV, Super Admin. Second project 2611-01 (SG_INSURE_AUTOMATION_2) also checked read-only. Client project 2611-02 not touched. (2607-04 SG_INSURE'S also exists, not used.)
**Status:** Fixed on test data (as of 2026-11-17): 390 rows in the list = 390 rows in the CSV. Not confirmed on the client's own 563-item data. 2611-01 NOT verified: none of its 5 systems has any equipment.
**Steps:** 1. Seed 390 equipment (195 distinct tag+supplier ID, each twice, like the client's repeated tags). 2. Open the Equipment tab (list loads the first 100 rows, API cursor `lastId`). 3. Click Export CSV before scrolling. 4. Scroll the list to the end. 5. Compare API (all pages), UI rows and CSV rows by tag + supplier ID, as multisets.
**Expected:** CSV rows = list rows (counter "390 Items"), nothing missing.
**Actual:** API: GET /api/revisions/185/equipment?pageSize=100 -> 100 rows, totalCount 390, hasMore true (page 2 needs `lastId=<last id>`; `pageSize=500` returns all). UI: counter "390 Items", scrolling loads the rest, 195 distinct rows seen. CSV: `equipment-export-<ts>.csv`, 390 data rows, nothing missing or extra. Export is complete even though only 100 rows were loaded when clicked.
**Re-run:** registry row 220.
**History:** 2026-11-17 | Fixed (test data) | Claude | first run; spec seeds on 2609-01 only (single-project rule), 2611-01 has no equipment so its export is BLOCKED
**Test data left:** system 2609-01-P41 "QA P220 024039" with 390 equipment (a retry bug seeded 130 twice more; cannot be deleted, reused by re-runs). Helpers zz-point220-explore*.spec.ts / zz-point220-state.spec.ts kept.

### BC-CD-PG: Purchase Guidance View on the Overall Equipment list (new feature, client document 17 Nov 2026)
**Task / source:** user, 18 Nov 2026. Client document "1. Use the Existing Overall Equipment List": keep one list, add a selectable Equipment View / Purchase Guidance View, 19 reused columns, no separate register. Client's own open question Q1 (which equipment appears, draft P&IDs, removed ordered items) is still unanswered.
**Where:** project 2609-01, Projects > 2609-01 > PROJECT OVERALL > Overall Equipment. Own system 2609-01-P42 "QA PG ..." rev 186, equipment QPG-ABV001..006. Roles Super Admin, Engineer, PD, External, Client Admin.
**Status:** **Blocked** (as of 2026-11-18). The feature vanished from dev during testing, so the full suite has not been run against it. Findings below were proven by hand-probes while it was live.
**Steps:** 1. Open Overall Equipment, switch to Purchase Guidance View, compare columns and rows with Equipment View. 2. Edit Purchase Data: single and multi-cell edit, Bulk Edit, Review & Save, history. 3. API `PATCH /api/projects/43/equipment/purchase` boundaries, conflicts, atomicity, roles. 4. Re-check the existing Equipment View.
**Expected:** per the document: same records, 19 columns, existing list unaffected; saved values stored and shown.
**Actual:** UI (live): selector present, default Equipment View, all 19 columns in the client's order plus an undocumented PURCHASE STATUS column and an undocumented Edit Purchase Data mode; Purchase CSV downloads; inline validation matches the server wording; frozen row shows lock + tooltip. API (live): contract, boundaries (PO 100, Ship From 100, Ship To 255, Delivery 255, Remarks 500), status list, Yes/No rules, 2,000-change cap, optimistic-concurrency conflict (422), atomic save, 401 without token, 403 for External and Client Admin writes all behave as designed. **F-PG-01 (High): PO Date is not stored** (PATCH 200 succeeded, history logged, list API and revision API both return poDate=null; 3 reproductions, ISO yyyy-MM-dd, PO No. present). F-PG-02: empty PO Date cell keeps an Override badge. F-PG-03: Ordered never changes (not editable; Purchase Status = Ordered does not set it). F-PG-04: header counter "100 records" and filters only cover loaded rows (also in Equipment View). F-PG-05: input maxlength 150/150/305/305/550 looser than the enforced 100/100/255/255/500. F-PG-06: Escape does not close Bulk Edit. F-PG-07: Client Admin account has no access to 2609-01, so its view cannot be tested. Later the same day: purchase endpoints 404 for Super Admin, selector gone, list lacks purchaseStatus/isWriteLocked/purchaseFieldSources (rollback / redeploy).
**Re-run:** registry row "Purchase Guidance View". First output line `PG-ENV`; full case list in tests/controlled_drawings_module/PURCHASE_GUIDANCE_VIEW_TEST_CASES.md.
**History:** 2026-11-18 | Blocked, 1 High defect found live (F-PG-01) | Claude | first run; suite written, backend disappeared before it could run; first full run printed 75 FAILs that were all 404s from the missing backend and are not findings
**Test data left:** system 2609-01-P42 "QA PG ..." rev 186 with 6 equipment (cannot be removed unless `PG_CLEAN=1` delete works); PO No./remarks values on QPG-ABV001..006 may be left from probes (the spec resets them).

### BC-CD-236: New system revision shows a different equipment count (client point 236)
**Task / source:** client point 236 "Creating a new system rev - why is the qty different?" (screenshot: 2611-02-P01-R00 563 items, R01 645 items), retest asked 2026-11-18
**Where:** Project > System > Equipment tab, revisions of the same system
**Status:** Blocked (as of 2026-11-18)
**Steps:** read-only: for each system with 2+ revisions compare badge count vs rows and baseline + added - deleted = new count.
**Expected:** a new revision starts with the baseline's equipment; any difference is explained by the Added / Deleted Equipment tabs.
**Actual:** project 2611-02 is not on dev; 2609-01 and 2611-01 multi-revision systems are empty except P03 (R00 0 -> R01 1, one added, consistent). No system with equipment allows a new revision (canCreateNewRevision=false), so the 563 -> 645 case cannot be created.
**Re-run:** see tests/TASK_REGISTRY.md (point236)
**History:** 2026-11-18 | Blocked | Claude | first run
**Test data left:** none

### BC-CD-217: Sub-location Skid Seq auto-corrects to 2 digits (client point 217)
**Task / source:** client point 217 (was ON HOLD), retest 2026-11-19 after dev fix
**Where:** System revision > Areas > "+" Add New Sub-Location
**Status:** Fixed in the UI (as of 2026-11-19). "1" becomes "01", "7" "07", "0" "00", "10" stays, maximum 2 characters, example shows 01, "01" is treated as a duplicate of "1". Open: API does not normalise ("3" stays "3", blank accepted); UI accepts non-digits ("abc" stored as "AB", "-1", "1.") - ask whether Skid Seq may be alphanumeric.
**Re-run:** see tests/TASK_REGISTRY.md (point217)
**History:** 2026-11-19 | Fixed (UI) | Claude | first run
**Test data left:** systems 2609-01-P43 to P47 (QA P217 ...) with areas and sub-locations

### BC-CD-217-TAG: Tag Sequence No must auto-correct to 2 digits (Add Equipment to Revision)
**Task / source:** client point 217 as flagged by dev with screenshot (area code A23, Tag Sequence No "1": "Tag Sequence No must be at least 2 digits", Tag No shows A23-1); retest 2026-11-19
**Where:** System revision > Equipment > Add Equipment, Tag Configuration
**Status:** Not Fixed (as of 2026-11-19). Typing 1 keeps "1" (Tag No 010-ABV1); with the prefix empty and Add Equipment pressed the error "at least 2 digits" is still shown. Typing 01 and 10 are accepted as typed. (The separate Add New Sub-Location Skid Seq field DOES auto-correct, see BC-CD-217.)
**Re-run:** see tests/TASK_REGISTRY.md (points 209, 213, 217, 218)
**History:** 2026-11-19 | Not Fixed | Claude | retest after dev fix
**Test data left:** none

### BC-CD-218-SP: System Spare Parts tab filters (client point 218)
**Status:** Partially fixed (as of 2026-11-19): vertical divider before Reset Filters present, no cut-off text; the Category filter box is 176px in a 337px column while the other two fill their columns.
**History:** 2026-11-19 | Partially fixed | Claude | retest with the dev's screenshot (system Spare Parts tab, not the master Spare Part list)
**History (218, 2026-11-19 later):** Category filter on the system Spare Parts tab: opens with 8 categories, typing narrows, pick/Enter filter, Reset works for 7 of 8 categories. NOT OK: picking REPLACEMENT on 2609-01-P21 returns 4 of 5 rows and hides QA_SQ_D although it has a REPLACEMENT category (same result as REC. REPLACEMENT INTERVAL). Re-run: `-g "Category filter"` on tests/controlled_drawings_module/point209-213-217-218-retest.spec.ts.

- 2026-11-19 retest after dev fix (points 209/213/217/218, spec point209-213-217-218-retest.spec.ts + point217-sublocation-two-digits.spec.ts): 209 FIXED (message fully visible, sidebar labels wrap, no clipping); 213 FIXED; 217 FIXED (Tag Sequence No pads to 2 digits; sub-location Skid Seq pads; open: Skid Seq accepts AB / -1 / 1.); 218 PARTLY (divider, column fit, cut text fixed; Category filter REPLACEMENT still hides QA_SQ_D; no "no match" text). Note: Cost is now required before the category-quantity message shows.

### BC-CD-240: Overall Equipment list missing Spare Part Link and Doc Link columns (client point 240)
**Task / source:** client point 240 (screenshot of project 2611-02 Column Settings without the two link columns), retest 2026-11-20 on 2609-01
**Where:** Project > Overall Equipment > Columns (Column Settings)
**Status:** Fixed for the link columns (as of 2026-11-20). LINKED SPARE PARTS and LINKED DOCUMENTS are in Column Settings (81 columns total) and visible by default (65 default columns); cells show values such as "S00002 · SP-002+21" and "D00425 · QA121 LINK 252906+15", "–" when none. Deselect All, Select All and Reset Default work for Super Admin and Engineer. Open: (1) parity with System > Equipment only partly checked: the System list read (2609-01-P42, 72 columns) has STATUS, COST PRICE, CURRENCY CODE, MODEL SERIES CODE, BOM/COMPATIBLE PARENT columns, ARCHIVE columns, CAN BE USED AS SPARE which Overall lacks, but that scrape looked like the archive/master style list, so confirm which tab the client means; (2) Client Admin not testable (test account cannot see 2609-01); (3) Export CSV with the link columns not checked; (4) column choice is saved per user across sessions, so a half-finished test leaves "No columns selected".
**Re-run:** see tests/TASK_REGISTRY.md (point240)
**History:** 2026-11-20 | Fixed (link columns) | Claude | first run
2026-11-20 | Fixed (link columns), re-run | Claude | 6 specs: 4 PASS-groups (SuperAdmin + Engineer visible/values/toggle/reset), Client Admin still BLOCKED, System parity unreadable (0 columns scraped)
**Test data left:** none (UI only; column choice reset to default for Super Admin and Engineer)

### BC-CD-237: Bulk (mass) uploaded equipment: Edit Equipment shows blank Item Family Code (client point 237, added 18 Nov 2026)
**Task / source:** client point 237 (screenshot: Edit Equipment, Supplier ARMATEC, Item Family Code empty); retest 2026-11-20 on 2609-01
**Where:** System revision > Equipment > Bulk Upload > Preview > Import, then Edit Equipment on the imported row
**Status:** BLOCKED, verdict not reached (as of 2026-11-20). Could not import a row through the UI. Preview marks Tag Prefix red and the Tag Prefix cell dropdown shows "No tags available" (empty box) / "No tag matching" for every value tried (ABV = the master's own prefix, ABA, TAG; the Tag repository has 146 prefixes). Import Data answers "Please fix all highlighted errors before importing." Area code and Skid/Sub-location errors were solved by creating the area and U01 sub-location first.
**Possible separate finding:** Bulk Upload preview Tag Prefix list is empty although the Tag repository has 146 prefixes (needs confirming with dev; may be the master-prefix scope).
**Re-run:** see tests/TASK_REGISTRY.md (point237). Prints 237-VERDICT. To finish, a master with Item Family Code AND a Tag Prefix that the preview accepts is needed (client's ARMATEC DVC1311510081 does not exist on this dev; only 1 master item has a family code).
**History:** 2026-11-20 | Blocked | Claude | first run
**Test data left:** systems 2609-01-P50 to P56 (QA P237 ...) with area P237nnn and sub-location U01, no equipment
**History (237, 2026-11-20 later):** Blocked again after the user asked to use a project system. P03-R01 (has equipment) is a locked Draft with no Bulk Upload button. Re-ran on open system 2609-01-P61-R00 with 1 equipment row seeded via API (same area, SIN, prefix): preview still rejects Tag Prefix for ABV and TEST ("Please fix all highlighted errors before importing"), no row created. Spec now seeds its own row on the latest QA P237 system (P237_SYSTEM / P237_PREFIX override). Test data left: QA P237 systems P50-P61, one seeded equipment row on P61 and P62.
**History (237, 2026-11-20 third run):** Still Blocked. Root cause found for the block (NEW finding F-237-BU): the Bulk Upload "Preview Upload Data" Tag Prefix cell says "No tags available" / "No tag matching" for tags that exist and are ACTIVE in the Tag repository (ABV, TEST confirmed via /api/tag/list). The preview page makes no tag-list request at all; opening the Tag page first in the same session, re-picking the Supplier ID, and creating the area / sub-location first did not help. Result: Import Data is always refused ("Please fix all highlighted errors before importing"), so mass upload cannot be used at all and 237 cannot be checked. Spec env switches: P237_SYSTEM, P237_PREFIX, P237_VISIT_TAG, P237_REPICK.
**History (237, 2026-11-20 fourth run):** user said the Bulk Upload preview was fixed; re-ran, identical: Tag Prefix ABV still red in the preview, Import refused, no row created. Still Blocked.

### BC-CD-245-247: Project EQL Bulk Upload: Client Tag must not overwrite TPS Tag No; Update Existing preview (client points 245, 247; 246 related)
**Task / source:** client points 245, 246, 247 (General comments PDF (7), 26 Nov 2026); verification 2026-11-26 on 2609-01-P61-R00 (system revision > Equipment tab > Bulk Upload; Project > Overall Equipment has no Bulk Upload button)
**Where:** System revision > Equipment > Bulk Upload > Validation Summary > Preview > Import Data
**Status:** 247 PARTIALLY FIXED (audit entry missing for A3-ABV15) (manual UI verify 2026-11-26, see History); 245/246 and automation still blocked. Earlier: BLOCKED. UI: new flow exists (auto "Validating file...", VALIDATION SUMMARY with New / Updates / No Change / Error counts, All/New/Updates/No Change/Error filter chips, Import Data footer text "New rows are created and selected updates are applied; No Change and deselected rows are left as they are", backend GET /revisions/{rev}/equipment/bulk-upload-existing-keys). But an exact existing row (same SIN, area, prefix ABV, seq, plus Client Tag) is classed 1 Error: Tag Prefix cell red "No tag matching ABV" (same defect as F-237-BU), so Update Existing / Current vs New / select-deselect / confirm / audit cannot be reached. API: legacy POST /api/revisions/{rev}/equipment/bulk always inserts (identical re-post insertedCount 1, duplicate rows in one file insertedCount 2, no update, no error), so API-level 245/246 cannot be shown either; matching lives in the UI. Client Tag field name in the payload unknown (tagManual / clientTag both ignored on insert).
**Questions for the user/dev:** which prefix passes the preview on this dev; which API/payload applies updates (revisionEquipmentId?); where the audit history of accepted changes is shown.
**Re-run:** `SHD=<tmp> npx playwright test tests/controlled_drawings_module/zz-point245-explore2.spec.ts --project=chromium --workers=1` (UI probe) and `zz-point245-api-probe.spec.ts` (API probe)
**History:** 2026-11-26 | Blocked | Claude | first run
**Test data left:** on 2609-01-P61-R00: areas P245nnn and P237nnn with seeded rows (several duplicates of the same SIN/tag created by the API probe); delete by exact area code if needed

**History (146, 2026-11-26):** Partially verified via `point150-route-change-consistency.spec.ts` (re-run command in tests/TASK_REGISTRY.md). Flow B (Super Admin, route No->Yes, release, early release): Client Status PENDING TPS RELEASE then AWAITING CLIENT RESPONSE, never NOT REQUIRED once Yes; route locked after TPS approval; no "TPS approval" wording in history: 34 PASS. 3 FAIL in flow B: change-route modal Confirm button NOT disabled with no reason, NOT disabled until checkbox ticked (BR-09 says reason + confirmation required), and 3 toggles logged 4 history events. Flows A (Engineer) and C (Quotation-stage drawing, the 13 Oct case) did NOT run: the Engineer session stays on Dashboard "Loading..." and the new drawing row is never found (failed twice). Verdict for Quotation stage: not reached. 2 Nov note (R00 visible to client after R01) not tested, per user: original 146 only.
**History (247, 2026-11-26 verify on user's P71 records):** Not verified. P71-R00 holds 6 equipment rows the user added (e.g. AR1-ABV23, Client Tag C000111). Uploaded a 1-row file with that exact SIN 961540045794 / AR1 / ABV / 23 + a new Client Tag: preview resolved Location INLET AREA and Tag No AR1-ABV23 (match found, GET bulk-upload-existing-keys 200) but classed the row 1 Error (Tag Prefix red), chips 0 New / 0 Updates / 0 No Change / 1 Error; Tag Prefix list "No tags available". Update Existing, Current vs New, select/deselect, confirm and audit not reachable by automation. Script zz-point245-explore2.spec.ts now takes P245_SYS and builds the row from an existing client-tagged ABV row.

**History (247, 2026-11-26 headed, prefix filled by hand in the UI):** Still Not Fixed/blocked. Re-typed Supplier ID, cleared Tag Prefix, typed/picked ABV in the preview cell: row stays Error, row text 'No tag matching "ABV"', chips 0 New / 0 Updates / 0 No Change / 1 Error, Updates filter shows 0 rows, no checkboxes. Row inputs show the existing match resolved (Location INLET AREA, Tag No AR1-ABV23). Import not clicked (would overwrite the user's record).

**History (247, 2026-11-26 later):** PARTIALLY FIXED, supersedes the Fixed line below. Audit Log filtered on A3-ABV15 (27 Oct-26 Nov, action ALL) shows no entries although the import applied Client Tag CSG00123 -> C000333; A3-ZZT23 from the same import has its UPDATE entry. Accepted change not recorded. Pending: check the record's own history icon.
**History (247, 2026-11-26 evening, manual UI verify with the user on 2609-01-P71-R00):** FIXED. File of 5 rows (A094-ABV23 same, A3-ABV33 + leftover sample PO/inspection data, A3-ZZT23 Client Tag C000111->C000222, A3-ABV15 CSG00123->C000333, A3-ABV45 new). Preview chips 1 New / 3 Updates / 1 No Change / 0 Errors; Update popup shows matched equipment, Current vs New, "Apply this update" checkbox, "TPS Tag No is never changed"; "2 of 3 updates selected" + Select all/Deselect all; confirm dialog "Apply updates to existing equipment?" (1 new, 2 updated, 1 deselected, 1 unchanged). After Confirm: list ZZT23=C000222, ABV15=C000333, ABV45=C000444 created, deselected ABV33 and A094-ABV23 unchanged, Tag Nos unchanged. Audit Log: A3-ZZT23 UPDATE by SG_USER_ADMIN G 26 Nov 20:04, CLIENT TAG C000111 -> C000222; A3-ABV33 no entry. Open: A3-ABV45 (New row) has NO audit entry (confirm expected); A3-ABV15 audit entry not seen; PO Date 40920 previewed as 01/12/2012 (check vs client date format); Client Tag C000111 accepted on 5 records (no uniqueness check). Test data to restore: ABV15 back to CSG00123, ZZT23 back to C000111.
**History (245/247, 2026-11-26 later):** Still BLOCKED in automated sessions. The user's manual run on 2609-01-P71-R00 (new system EQL TASK TESTING, areas AR1/A3, SIN 961540045794, ABV, Client Tags C0001/CSG001231) imported fine: preview showed New/Update chips, "1 of 1 updates selected" + Select all / Deselect all, UPDATE (1) badge, highlighted cells, note "Only filled cells are applied; the TPS Tag No is kept". Automation with the same data (fresh systems P72/P74/P75 and the user's P71; Super Admin and Engineer; 1920px; Add Equipment opened first; clear + retype ABV; re-pick SIN) always gets row error "Tag prefix not found" and an empty Tag Prefix list ("No tags available"). Cause of the difference in session/account not found. Spec: point245-247-eql-bulk-upload.spec.ts (env P245_SYS, P245_ROLE, P245_WARM). Test data left: systems QA P245 EQL (P72, P74, P75) with an area each, no equipment; area Q/A* rows on P61, P71 (areas only, no equipment).
**History (245/247, 2026-11-26 evening):** ROOT CAUSE of the "Tag prefix not found / No tags available" block found: the Preview's Tag Prefix list comes from GET /tag/for-project/43, which is VERY SLOW on dev (arrived ~45 s after Preview in two runs; in the last 3 runs it did not arrive within 6 to 10 min; a direct API call exceeded 10 s). While it is pending the preview shows "No tags available" / "Tag prefix not found", classes every row as Error and gives no loading indicator (NEW finding F-245-TAGLIST, also explains F-237-BU). When the list does load, values pre-filled from the file still stay Error until each Tag Prefix cell is cleared and ABV re-picked from the list. Run 2 (list loaded): U1 PASS (2 New, 0 Errors; created; TPS Tag No AR1-ABV119; Client Tag stored on the row that had one). U2 (Update / No Change / New classes, Deselect all, apply) NOT YET RUN: runs 3 to 8 failed on my own navigation bugs and then on the tag list not arriving. Spec waits for the list and stops if rows stay in Error (user rule).

**History (247, 2026-11-27 retest, automated point245-247-eql-bulk-upload.spec.ts on 2609-01-P71-R00):** Issues 1 and 3 FIXED. U1 (2 new rows) PASS. U3: preview 1 New / 1 Update / 0 Errors, "1 of 1 updates selected", confirm dialog "Apply updates to existing equipment?" ("Each applied update is recorded in the audit history with its current and new value"), after Confirm the update applied (client tag C-UPD-333) and `/api/auditlog` has an Update entry (SG_USER_ADMIN G) for the updated row and an entry for the bulk-created new row AR1-ABV335. Not re-tested: PO Date format (issue 4), Client Tag uniqueness question, the original A3-ABV15 entry (past import). Spec extended with U3; U2 code is now unreachable (early return). Test data left: AR1-ABV105/106/111/112/333/335/382/383 etc. (own rows, delete by exact tag).
**History (247, 2026-11-27 recheck, zz-point247-recheck.spec.ts):** `/api/auditlog` for 26 Nov DOES hold A3-ABV15 Update (12:04:10Z, source bulk_upload, Client Tag CSG00123 -> C000333), 0.2 s after A3-ZZT23's. So the entry exists; the Audit Log page filter on A3-ABV15 (27 Oct-26 Nov) returned nothing on 26 Nov: UI filter/date-range issue or delayed visibility, re-check the page. A3-ABV45 (created 26 Nov) still has no entry; new rows created 27 Nov do, so new-row audit looks fixed after that build. Client Tag C000111 is on 4 rows (was 5). PO Date format still not tested.
**History (247, 2026-11-27 UI evidence, zz-point247-audit-ui.spec.ts):** Audit Log PAGE (range 28 Oct-27 Nov) filtered on Item shows A3-ABV15 UPDATE 26 Nov 20:04 (plus 16:19 and a 15:55 bulk upload row); A3-ZZT23 UPDATE 20:04; A3-ABV45 appears only as the batch row "1 ITEM IMPORTED, 2 UPDATED" BULK UPLOAD 20:04 (no per-item row for the new record). Earlier "No audit logs found" was the page still LOADING (slow list; waited ~2 min). Screens: user-stories/evidence/GC_PT247_audit_ui_*.png. PO Date still untested.
**History (247, 2026-11-27 final retest of the 4 PMS-style items):** (1) accepted update missing from Audit Log: FIXED (API + Audit Log page). (2) Tag Prefix list empty / row wrongly Error: NOT FIXED (first upload: GET /tag/for-project returns after ~40 s, rows stay 2 Errors until ABV is re-picked by hand; no loading indicator). (3) new equipment not in Audit Log: FIXED (entry in /api/auditlog for new rows; page shows batch row "N ITEM IMPORTED"). (4) PO Date format: FIXED, popup shows "12 Jan 12" for file value 40920 (app style dd Mon yy). Evidence: user-stories/evidence/GC_PT247_po_date_popup.png. Spec check U4 added.

### BC-CD-PRJ-FLOW: Project module business flow check
**Task / source:** user request, user story coverage for the Project module, 3 Dec 2026
**Where:** 2609-01 and 2611-01, Projects module
**Status:** Open question (as of 3 Dec 2026): no failure in the read-only checks; existing behaviour accepted 3 Dec; unverified items listed in the story
**Steps:** run the Re-run command
**Expected:** screens and role gating match the user story
**Actual:** 13/13 pass. Observed: R00 has no Added Equipment tab, later revisions do. Save flows not exercised
**Re-run:** npx playwright test tests/controlled_drawings_module/project-module-flow.spec.ts --project=chromium --workers=1
**History:** 3 Dec 2026 | read-only checks pass | Claude | first run
**Test data left:** none

### BC-CD-PID-AI-REVIEW: AI P&ID Tag Review before client release
**Task / source:** client ask (pasted 8 Dec 2026): review each P&ID standalone for reused tags, components missing a tag, tagging/numbering errors, skipped running numbers; highlight + comment on the PDF and save back on the original
**Where:** dev, 2609-01, primary (auto-created) P&ID of a System: Overview > Issue PDF chip ("1 tag error") > "P&ID Tag Review" panel. Super Admin page /pid-review-settings (AI prompt "Untagged Equipment Check", not editable). Standalone page /pid-tag-review exists but hidden from menu (showPageInMenu=false)
**Status:** Working (as of 8 Dec 2026); 3 observations open
**Steps:** new System 2609-01-P81 (QA PIDREV 758760), areas B1,B2,B3,C0,C1,C2,C3,C8,C9, upload TPS-P2501-01-01 Rev F as Issue PDF + DWG, open chip
**Expected:** reused / missing / skipped / format findings, highlighted on PDF, Mark OK, save on original
**Actual:** 332 tags read, findings E-01 Reused C0-PHE70 (Error), I-01 B2-ABV21 skipped, I-02 C8-ASV71/72 skipped. AI untagged-equipment check: "Nothing found" (Run again works, 200). Tabs Findings / Equipment List / Running numbers (154) / All tags (332) / Marked-up PDF all open. Mark OK + Undo work (drawing-accepted 200). Save on original: 200 "Saved on the Issue PDF. The clean file is kept as a supporting file: ... clean copy before tag review ... .pdf". Release blocked while Equipment tab empty ("The Equipment List must be checked before release for client review")
**Observations:** (1) With no Areas on the System the check returns 0 findings and no warning other than the area banner: reuse/gaps are per area, so a System without areas looks clean. (2) A1 could not be added (area codes unique per project, A1 owned by P01): 94 tags stay without area and are not checked. (3) I-02 likely false positive: ASV71/72 exist inside the C8 VC1 cluster (C8-VC01 has ASV70-72), gaps are computed per skid/VC separately. E-01 needs engineer judgement (PHE70 drawn as two sections of one PHE?)
**Re-run:** SHD=<tmp> npx playwright test tests/controlled_drawings_module/pid-tag-review-ai.spec.ts --project=chromium --workers=1 --retries=0 --headed --reporter=line
**History:** 8 Dec 2026 | Working, 1 passed (7 min headed) | Claude | first run; .env Super Admin switched to somveer@mail.megamindstechnologies.com (old gmail account rejected)
**History:** 8 Dec 2026 later | Audit NOT logged: Mark OK / Undo / AI Run again / Save on original leave no row in /api/auditlog, Audit Log page, Approval Details or Revision History (uploads, system and area creation ARE logged). Issues PID-01..07 (counts disagree 3 vs 2; false gap C8-ASV71/72; no Areas = 0 findings "No tag problems" (repro P82); A1 owned by P01 so 94 tags unchecked; TAGS FOUND counts labels; actions not audited; Save on original overwrites Issue PDF silently) published with circled screenshots: https://claude.ai/artifact/M3FYdfYGk2ZCbrVwKeHJvt | Claude | spec pid-tag-review-audit.spec.ts
**History:** 8 Dec 2026 evening | User-reported UI issues (2611-01 P01/P06) re-checked on P81, spec pid-tag-review-ui-issues.spec.ts: CONFIRMED U1 Run again = inline strip, Mark OK / Mark all OK / tabs stay usable (PID-08); U2 Equipment List tile "-" vs tab (0) (PID-09); U6 casing mix (tabs Title vs sentence, "Missing tag" vs "MISSING TAGS") + 2 placeholders cut off 193/197 px in 162 px (PID-13); U7 Mark all OK inline strip, no dialog, row Mark OK still clickable (PID-14). From user evidence only: "13 to review" chip vs Missing 14 / Review 15 / AI 2 (PID-11), duplicate message x3 + GUID name (PID-12), All marked OK view (PID-15), drawing no. P2602-08-5100 on 2611-01-P06 (PID-16). NOT reproduced: "Open existing record" link (PID-10); amber same-name links DO open. NEW: exact copy of P82's Issue PDF accepted with no duplicate error (PID-17). Page updated: https://claude.ai/artifact/M3FYdfYGk2ZCbrVwKeHJvt | Claude
**History:** 8 Dec 2026 night | API security + performance, spec pid-tag-review-api-security-perf.spec.ts: 12 pass (no token 401 on all routes, forged/alg:none tokens 401, bad ids 4xx no 500, wrong methods 405, no CORS for foreign origin, security headers present, 5 000-key bulk rejected 400). FAIL: Mark OK accepts unknown key and script text, 200 (PID-18). ISSUE: two AI checks at once both run (PID-19). PERF FAIL: summary p95 262 ms -> 3 177 ms with 10 parallel, analyze p50 3.5 s -> 11.8 s with 5 parallel (PID-20); ~1 MB per open, re-analysed each open (PID-21); summary 204 vs analyze 404 for unknown id (PID-22). Role rules BLOCKED (only Super Admin in .env). Page updated | Claude
**History:** 8 Dec 2026 late | Re-captured live with circled evidence images (zz-pidrev-api-evidence.spec.ts): Mark OK fake + script keys 200 (cleanup 204); 2 parallel AI checks both 200 (14.2 s / 12.8 s); summary 0.16-0.77 s alone vs up to 2.56 s with 10, analyze 2.97 s vs up to 12.08 s with 5, 1.04 MB per open; summary 204 vs analyze 404. Performance merged into one issue: page now PID-18 Mark OK keys, PID-19 parallel AI, PID-20 performance (was 20+21), PID-21 204 vs 404 (was 22); 21 issues total | Claude
**Test data left:** System 2609-01-P82 "QA PIDREV 376541" (no areas, P&ID + DWG). System 2609-01-P81 "QA PIDREV 758760" (rev 226, drawing rev 754) with 9 areas, P&ID + DWG, a clean-copy supporting file
