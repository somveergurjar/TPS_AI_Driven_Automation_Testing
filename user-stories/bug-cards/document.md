# Bug cards — Documents module

Format and rules: [README.md](README.md). Scripts: [tests/TASK_REGISTRY.md](../../tests/TASK_REGISTRY.md).

### BC-DOC-SMOKE-01: Create-document smoke tests fail, Document Name is empty at Save
**Task / source:** first run of the new @smoke group for Documents (16 Nov 2026), dev environment, default Super Admin login.
**Where:** New Document form, Overview tab; tests `1.34`, `TC-DMU-E2E-001`, `TC-DMU-E2E-003`, `TC-DMU-EDIT-001`, `TC-DMU-01a`.
**Status:** **Partly resolved, test-side.** Root cause of 5 failures: the tests typed the Document Name into the first enabled text input, which is now the header Global Search box, so the real Document Name stayed empty. Fixed in the Documents specs by targeting the field by its placeholder ("ENTER DOCUMENT NAME"). After the fix 7 of 10 smoke pass; 3 still fail (E2E-001 equipment-linking validation, EDIT-001 initial create, 01a revision-history tab), causes not yet isolated; the app also refuses identical files ("Duplicate file ... D00399"), which the unique-copy helper may not always avoid.
**Steps:** fill Document Name, pick Category, Document Type, Scope, Provided By, choose the Main Document file, click Save Document.
**Expected:** success toast, document appears in the list.
**Actual:** no success toast. The failure snapshot shows "Document Name is required." under an empty name field, the file "staged, not yet saved", and the banner "This looks similar to existing documents ... + 143 more". One run also showed "Duplicate file: This file already exists in Master Documents as D00399". The same 5 fail with --workers=1.
**Open question:** either choosing the main file (or the similar-documents check) clears Document Name in the app, or the tests/helper need updating after a UI change. A probe to read the field after each step did not get past the document list (New Document click timed out), so this is not proven.
**Re-run:** `npm run test:smoke:doc` (registry row "Smoke / regression grouping").
**History:**
- 16 Nov 2026 | Not Fixed: 5 of 10 documents smoke fail at Save, cause not isolated | Claude
- 16 Nov 2026 | Name typed into header Global Search (test selector bug); selector fixed; 7 of 10 smoke pass, 3 still failing | Claude
**Test data left:** none created by the failed saves (nothing saved); older TEST DOCUMENT rows D00228+ exist from earlier runs.

### BC-DOC-205: Document count does not match between Project list and Documents tab
**Task / source:** client point 205 (Projects row said 0 DOCUMENTS, Documents tab said 1, project 2610-06). Client later said "working as expected but there is a refresh page issue".
**Where:** Projects list expanded row ("N EQUIPMENT · N DRAWINGS · N DOCUMENTS") vs project Documents tab, tested on 2609-01
**Status:** **Fixed** (as of 6 Nov 2026) for the client flow. A row left open while another session adds a document still does not live-update until collapse and expand.
**Steps:** expand the project row, open the Documents tab, upload one Project document, press the header back arrow, read the row without reloading.
**Expected:** the row shows the same count as the Documents tab and the API, no page reload needed.
**Actual (6 Nov):** row 105, tab 105, API 105 immediately after the back arrow. Cross-session probe: same-page row stayed 67 while API was 68, collapse and expand then showed 68 (on 5 Nov collapse and expand did not refresh). API `overview-counts.documentCount` matched `all-documents` length for every role every time; one transient 500 on `GET /api/projects/43/all-documents` for Super Admin and Engineer right after a create, 200 on three retries.
**Re-run:** registry row "205".
**History:**
- 5 Nov 2026 | Not Fixed: row stale until full reload (three roles) | Claude
- 6 Nov 2026 | Fixed for client flow; collapse/expand now refreshes; no live push for other sessions | Claude, after dev redeploy
**Test data left:** none (all QA205 documents deleted, Super Admin count back to 104).

### BC-DOC-214: Freeze the grid header while scrolling down
**Task / source:** client point 214 (Documents grid, header + filter row should stay visible when scrolling).
**Where:** master Documents grid (`/document`, Super Admin only menu) and project Documents tab on 2609-01.
**Status:** **Fixed** where measurable (17 Nov 2026). Header `position: sticky`, header top unchanged after scrolling to the bottom.
**Expected:** header and filter row remain visible after scrolling to the last row.
**Actual:** master grid (SA, Engineer, PD): top 143 -> 143, 50 rows. Project tab (Affiliate, EPC, Installation, Workshop, Partner, Expert, Plant Owner, External, Global Agent): top 256 -> 79, still visible. Not measured: Super Admin, Engineer, PD, Client Admin on the Project tab (navigation to the tab timed out twice; Client Admin click on the project timed out).
**Re-run:** registry row "214".
**History:**
- 17 Nov 2026 | Fixed, 12 of 12 measured combos pass, 4 not measured | Claude
**Test data left:** none (read-only).
