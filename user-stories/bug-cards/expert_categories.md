# Bug cards — Expert Categories module

Format and rules: [README.md](README.md). Scripts: [tests/TASK_REGISTRY.md](../../tests/TASK_REGISTRY.md). Page: dev `/expert-categories` (Master Data), API `/api/expert-categories` (GET list, POST create, PUT /{id} rename, DELETE /{id}; no GET by id).

### BC-EC-01: Missing-id errors, cascade delete and look-alike names
**Task / source:** user request 16 Nov 2026, full functional/negative/validation test of the new Expert Categories module.
**Where:** API and Super Admin page, dev.
**Status:** **Fixed** (24 Nov 2026). Original text below is the 16 Nov finding. UI validation and the core flows pass.
**Steps:** see `expert-categories-api.spec.ts` (EC-F28, EC-N32, EC-N33, EC-F26/27, EC-N31).
**Expected:** rename/delete of an id that does not exist returns 404; deleting a parent with sub-categories is refused or clearly confirmed; visually identical names are treated as duplicates.
**Actual:**
- API: `PUT` and `DELETE /api/expert-categories/999999999` and a second `DELETE` of a deleted id return **409**, not 404 (EC-N32, N33, F28).
- API: `DELETE` of a parent that still has sub-categories returns **204** and removes the sub-categories too (cascade). The UI blocks it only when usage > 0, the API has no such guard for children (EC-F26/27). Whether the API also deletes a used sub-category was not probed (would destroy real data).
- API: a name containing a zero-width character is accepted next to the same visible name (EC-N31). A sub-category may share its parent's name or another top-level name (EC-F11/12, allowed, observe only).
- UI: Escape and clicking outside do not close the modal (EC-U26/27, observe). New rows append at the end, no alphabetical order (EC-U43).
**Re-run:** registry rows "Expert Categories ...".
**History:**
- 16 Nov 2026 | Not Fixed, first run | Claude
- 24 Nov 2026 | **Fixed**: missing id on PUT/DELETE and second DELETE now 404 (EC-N32/N33/F28); DELETE of a parent with sub-categories is refused with 409 unless `?includeSubCategories=true` (the page sends it after its cascade confirmation); zero-width character is stripped so the look-alike is a 409. Sub named like its parent or another top-level category still accepted (decision item). | Claude
**Test data left:** none expected; `QAEC Recon` leftovers from discovery are removed by exact name by the API spec.

### BC-EC-02: Duplicate-name rule can be beaten by simultaneous requests
**Task / source:** same request, load/performance part.
**Where:** `POST /api/expert-categories`, `PUT /api/expert-categories/{id}`
**Status:** **Fixed** (24 Nov 2026). Original 16 Nov finding below.
**Steps:** 10 simultaneous `POST` with the same name; two records renamed to the same name at once (EC-L10, EC-L14).
**Expected:** exactly one wins, the rest get 409.
**Actual:** 7 of 10 identical creates were accepted and 7 records with the same name were stored; both simultaneous renames returned 204 and two records carry the same name. No 5xx. The check is application-level only, there is no unique index.
**Impact:** a double-click is safe in the UI (EC-U45 passes), but two admins or a retry from a script can create duplicates that the UI then cannot rename or tell apart.
**Re-run:** registry row "Expert Categories: load + performance + write races".
**History:**
- 16 Nov 2026 | Not Fixed, first run | Claude
- 24 Nov 2026 | **Fixed**: 10 simultaneous identical creates -> 1 stored (200 + 9x 409); 2 simultaneous renames to one name -> 204 + 409; 20 parallel unique creates fine; no 5xx (EC-L10..L15). | Claude
**Test data left:** none (all QAEC records deleted by exact id).

### BC-EC-04: Audit Log coverage for Expert Categories
**Task / source:** user questions 16 Nov 2026, "any records showing under the audit logs?" and "which logs are not added?"
**Status:** **Fixed** (24 Nov 2026). Original 16 Nov finding: **Gap: the sub-categories removed by a parent delete (cascade) get no Delete row** (AUD-13b: parent Delete row written, child gone from the list, no row for the child). My earlier line that cascaded children were audited was wrong: those rows came from my own cleanup deleting children first. Refused calls (409/400/403) and reads are not logged (as expected). A rename to the same name writes an Update row with an empty change list (noise).
**Earlier note (superseded where it says cascade is audited):** Audit Log (`/audit-log`, API `/api/auditlog`) has module "Expert Categories". For 16 Nov it held 161 Create, 36 Update, 148 Delete rows from the test runs, performed by the acting user with a timestamp.
**Actual:** Create row = name + subject Category/Sub-Category. Rename = `oldValue` -> `newValue` with outcome "Successful". Delete = name + parent. A parent delete also writes one Delete row per cascaded sub-category (so the cascade in BC-EC-01 is at least audited). Refused calls (409/400) are not logged.
**Minor notes:** (a) a rename to the same name is logged as an Update with an empty `changes` list (noise); (b) rows do not record the category's parent on Create/Rename of a sub-category beyond the subject text; (c) audit timestamps are UTC in the API, shown GMT+8 in the page.
**Re-run:** `SHD=<tmp> npx playwright test tests/expert_categories_module/zz-expert-categories-audit-readonly.spec.ts --project=chromium --workers=1 --reporter=line` (read-only, `AUDIT_DAY=YYYY-MM-DD` optional).
**History:**
- 16 Nov 2026 | audit trail present for create/rename/delete | Claude
- 24 Nov 2026 | **Fixed**: confirmed cascade delete writes a Delete row for the parent and for each removed sub-category (zz-ec-cascade-audit.spec.ts C5). Rename to the same name no longer writes an empty Update row (AUD-05). | Claude
**Test data left:** none (read-only).

### BC-EC-05: Security pass
**Task / source:** user request 16 Nov 2026, verify the module once from the API and security side.
**Status:** **Partially fixed** (24 Nov 2026: only rate limiting / lockout and the Audit Log read-access question remain; see History). 16 Nov text: access control, input handling, CORS, token checks and audit integrity pass. Open: (1) **Not Fixed** 400 responses leak framework internals (`System.Nullable`1[System.Int64]`, `LineNumber`, `BytePositionInLine`); (2) no rate limiting (120 parallel reads, none 429) and no login lockout (12 wrong-password logins, all 401); (3) no CSP / X-Frame-Options / Referrer-Policy on the API, `Server: Kestrel` shown; (4) `PUT` with `parentCategoryId` returns 204 and silently ignores it; (5) Engineer and PD can read the whole Audit Log (200), Client Admin / External / Affiliate get 403, confirm intent.
**Passed:** 401 for no/invalid/tampered token; 403 for Engineer, PD, Client Admin, External, Affiliate on create, rename, delete (record unchanged); extra body fields ignored; 2 MB name 400; 415 for text/plain, form, XML; unknown-origin CORS preflight gets no allow-origin; audit PUT/DELETE/POST 404/404/405, no forged row; audit actor is the token owner.
**Re-run:** registry row "Expert Categories: security".
**History:**
- 16 Nov 2026 | first run, 1 fail + 4 gaps | Claude
- 24 Nov 2026 | **Partially fixed**: error text no longer leaks System.* / LineNumber / BytePositionInLine (traceId kept, fine); CSP, X-Frame-Options DENY, Referrer-Policy present, Server header hidden; PUT with parentCategoryId -> 400. **Still open: no rate limiting (120 parallel reads: 114 OK, 6 timed out at 10 s, 0 x 429) and no login lockout (12 wrong-password logins all 401).** Engineer and PD still read the Audit Log (200), confirm intent. | Claude
**Test data left:** none expected (deleted by exact id).

### BC-EC-03: Performance baseline (no defect)
**Status:** **Fine** (16 Nov 2026). Single list call p50 133 ms / p95 212 ms; 50 parallel reads 50/50 OK, p95 913 ms; 20 reads + 10 writes at once p95 2.15 s; UI cold load about 2.1 s with 86 rows, expanding a 40-sub parent 324 ms. No paging, search or sort exists, the full tree is returned every time (7 KB at 57 categories), fine at this size, would matter at several hundred.
**History:**
- 16 Nov 2026 | baseline recorded | Claude

### BC-EC-06: Client UAT list, 12 UI points (24 Nov 2026)
**Task / source:** client list (Google doc "Expert Categories" points 1-13), user request 24 Nov 2026 to verify all except point 2 (duplicate sub-category), functional first, then negative/positive/edge and UI consistency against the Tag module.
**Where:** dev `/expert-categories` (Super Admin), compared with `/tag`.
**Status:** **Fixed** for points 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13. Point 2 not tested (excluded).
**Evidence (script `expert-categories-client-points.spec.ts`):** 1 "N experts" opens a popup listing expert name, type and organisation; 3 Cancel and confirm buttons identical to Tag; 4 toast "Category saved successfully" same colour/size/position as Tag's; 5 "Save Category" with save icon; 6 header and footer dividers 1px, close X at the same offset as Tag; 7 "21 records" = 8 top-level + 13 sub-categories; 8 filters on Name, Sub-Categories, Used by, Status (dropdown), Last changed, plus Reset Filters; 9 stored and shown in uppercase, lowercase typed is saved uppercase; 10 columns and headers line up; 11 "Name is required." red text and red border same as Tag; 12 clicking the name opens the "Edit Category" popup (no inline edit); 13 headers "Edit Category" / "Edit Sub-Category", button "Save Changes", label "NAME *" in both Add and Edit.
**Minor notes (not blocking):** (a) trash icon svg is 16px in a 28px button, Tag uses 15px in 27px; (b) Status filter "Unused" also shows an in-use parent as context for an unused sub-category; (c) first column filter box is 20px narrower because of the expand-chevron gutter; (d) the list API (`GET /api/expert-categories`) now omits archived rows, so API totals are lower than the page count; (e) seed rows INGREDIENTS and APPLICATIONS were renamed and restored by hand at 08:41-08:53 UTC on 24 Nov via the shared Super Admin login (audit log rows, not from the scripts); names are correct again. Annotated screenshots: https://claude.ai/artifact/HPanMvBWKbScJ2ShFAoD2n.
**Older specs after the redesign (24 Nov):** names are now stored uppercase (helpers `nm()` updated); API spec passes except nothing open (zero-width character is now stripped, reported as observe). `expert-categories-ui.spec.ts` U01-U33 pass, U40-U78 are stale (old inline-rename and Delete-only flow, Add Sub popup now has a read-only parent field) and are superseded by the client-points spec.
**Re-run:** registry row "Expert Categories client UAT list".
**History:**
- 24 Nov 2026 | Fixed (12 points) | Claude
**Test data left:** none from this run. Older leftover: archived `QAEC 7333034 TORENAME` (used by 1 expert, cannot be deleted).

### BC-EC-07: Archive confirmation popup and no edit of archived categories (27 Nov 2026)
**Task / source:** user request 27 Nov 2026, two new features: (1) popup before archiving, (2) no editing once archived. Script `expert-categories-archive.spec.ts` (ARC-00..14).
**Where:** dev `/expert-categories` (Super Admin) and `POST /api/expert-categories/{id}/archive`, `PUT /{id}`.
**Status:** **Fixed** (both features).
**Evidence:** (1) Archive icon opens "Archive Category" popup ("It will no longer be offered to experts for new picks"), mandatory REASON ("Reason is required" with it empty, popup stays), Cancel sends no request and keeps it active; confirm calls `POST .../archive` 204, row shows ARCHIVED with the reason. (2) Archived row actions are only Restore, Delete (no Edit/Add Sub-Category); clicking the name opens a read-only "View Category" popup ("This category is archived. Restore it from the list to make changes."), only Close. API `PUT` on archived id -> **409** "This category is archived. Restore it before editing it."; add sub-category under it -> 409 "Restore it before adding sub-categories to it."; name unchanged. After Restore the Edit popup works again.
**Re-run:** registry row "Archive confirmation popup".
**History:**
- 27 Nov 2026 | **Fixed**: ARC-00..14 all pass | Claude
**Test data left:** none (test category deleted by exact id).

### BC-EC-08: Open behaviour gaps (observation run, 2 Dec 2026)
**Task / source:** user request, observe the untested behaviour before writing test scenarios. Script `expert-categories-gaps.spec.ts`.
**Where:** dev `/expert-categories`, API `/api/expert-categories`.
**Status:** **Observed, no defect confirmed.**
**Actual:** archiving a parent archives its sub-category; restore brings both back; edit of the sub while archived -> 409. Archive/restore by Engineer, PD, Client Admin, External, Affiliate, Expert -> 403; list GET -> 200 for all six; direct page visit redirects away (External landed on /login). Audit Log has Create, Archive, Restore, Delete rows. No-match text "No categories found matching your filters." and the count shows 0 records while filtered. Sub with the parent's name accepted (200). Engineer and PD read the Audit Log (200), others 403. Create button label is "New Category"; table has an Archive Reason column.
**Not tested:** archiving a category in use; deleting a parent whose sub is in use while the parent itself is unused (no such data on dev).
**History:**
- 2 Dec 2026 | observed | Claude
**Test data left:** none.
