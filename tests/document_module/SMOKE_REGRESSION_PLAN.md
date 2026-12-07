# Document module: proposed @smoke / @regression / @excluded grouping

Status: PROPOSAL only. No spec was edited or run. Classification is from reading titles, headers and the helper code in `setup.ts`.

## 1. Summary counts

Static `test(` / `test.skip(` calls: 118 in 24 spec files. Runtime count is higher because two files generate tests in loops:
- `document-updation-category-doctype.spec.ts`: 1 loop call becomes 8 tests (TC-DMU-21a..21h), so 10 tests in the file.
- `document-duplicate-upload-guard.spec.ts`: TC_DOCDUP_003 runs once per non-TPS role (up to 4, each skipped if that role's credentials are missing).
- `zz-preview-share-phases.spec.ts` has 13 internal `for` loops, but it is one `test()`.

| Group | Static test() calls | Notes |
|---|---|---|
| @smoke | 10 | all also @regression |
| @regression (incl. smoke) | 107 | 118 minus 5 zz minus 6 parked |
| parked (skipped) | 6 | 1.26 plus BUG06/10/12/13/16 |
| @excluded | 5 (zz-*) + matrix_scripts folder | zero `expect()` calls in all five zz specs |

Check: 107 + 6 + 5 = 118.

### Config facts
- `playwright.config.ts` has `testDir: './tests'` and `testIgnore` only for `zz-inspect.spec.ts` and `seed.spec.ts`. None of the five `zz-*.spec.ts` files in this module is ignored, so a plain `npx playwright test tests/document_module` currently RUNS them (they only print, never fail, and write to dev). They need a tag exclusion or a testIgnore entry.
- Every spec except the dup-guard role loop logs in through `DocumentModuleHelpers.login()` with `TEST_CONFIG.credentials` from `setup.ts` (single default account, presumably TPS Super Admin; confirm). Role coverage in the Playwright specs is therefore one role only.

### matrix_scripts folder
Plain Node `.js` files (`edge.js internal.js lib.js matrix.js nav.js probe.js types.js ui.js ui2.js uifilter.js upload.js zip2.js point205-client-flow-row-check.js`, plus `photo.jpg`). They are NOT Playwright tests. Playwright's default testMatch is `*.spec.*` / `*.test.*`, so they are never picked up. They are standalone scripts: `lib.js` requires `@playwright/test` and drives `chromium` itself; run with `node`, results printed, not in the HTML/Allure reports. They hold the Project Documents access matrix (`matrix.js`, role x document type) and the point 205 count check (`point205-client-flow-row-check.js`, prints `VERDICT 205`). Role/access coverage and the "count shown on project" check live ONLY here, so a TestNG-style run cannot include them without porting to a spec.

## 2. SMOKE (10)

All use the default account from `setup.ts`. All create their own data and delete by exact name unless noted.

| File | Exact test title | Why critical | Self-contained | Roles |
|---|---|---|---|---|
| document-page-load.spec.ts | `1.1. Document Page Loads Successfully` | Module opens after login | yes (read-only) | default login |
| document-page-load.spec.ts | `1.7. Rows Load Correctly in Document List` | List renders data | yes (needs existing rows on dev; read-only) | default login |
| document-actions.spec.ts | `1.35. New Document Button Available for Authorized User` | Entry point to create a document | yes (read-only) | default login |
| document-updation-e2e-happypath.spec.ts | `TC-DMU-E2E-003 – General scope: create, keywords, verify listing (no linking)` | Core create + upload + view in listing, simplest scope, no linking dependency | yes, creates and deletes by name | default login |
| document-updation-e2e-happypath.spec.ts | `TC-DMU-E2E-001 – Equipment scope: create, link, keywords, verify listing` | Create with equipment linking (most used scope). Header notes the duplicate-keyword check overlaps open defect TC-DMU-E08, so it may be red for a known reason | yes, but depends on equipment existing to link | default login |
| document-actions.spec.ts | `1.34. Delete Action — Self-Contained Create, Delete and Verify` | Create then delete with confirm modal; verifies row disappears | yes, `finally` cleanup | default login (needs delete permission) |
| document-updation-edit.spec.ts | `TC-DMU-EDIT-001 – Edit a self-created document and verify the change in the listing` | Edit/update flow | yes, cleans both names | default login |
| document-revision-happy-path.spec.ts | `TC_REV_HP_003 – User can upload a valid revision file using Choose files and Upload Revision` | Revision upload happy path. Contains a `test.skip(true)` branch if the file input is not found | yes (own form, no save needed) | default login |
| document-updation-revision-history.spec.ts | `TC-DMU-01a – Revision History shows Rev0/LATEST with file name, uploader, date and a download action` | View revision history and download action after create | yes, creates and cleans | default login |
| document-filters.spec.ts | `1.15. Filter by Document Name` | Search/view of a specific document | yes (read-only, uses existing rows) | default login |

Candidates considered and left out of smoke: `1.24. Document Download Functionality` (self-skips when the list is empty); `TC_DOCDUP_001` (self-contained, but it is the first of a `describe.serial` group and creates a persistent document with no cleanup); `TC_DOC_IDENTIFICATION_007` (negative path, fine as first regression); `1.10. Total Record Count Matches Backend` (only asserts `>= 0`, too weak to be a gate).

Gap: nothing in the Playwright specs covers "document count shown on project" or role-based access (client asked for both in smoke). Only matrix_scripts do. See questions.

## 3. REGRESSION (107 static calls, smoke included)

| File | Tests | Notes / retest guards |
|---|---|---|
| document-page-load.spec.ts | 8 | 1.6 "Visual Layout Matches Expected Design" is fragile; 1.5 UI-break check |
| document-grid.spec.ts | 6 | 1.10 is weak (>= 0); 1.32 has a self-skip when no data |
| document-filters.spec.ts | 12 | 1.13 to 1.22, 1.30, 1.31 plus helper; read-only |
| document-actions.spec.ts | 16 runnable (17 minus skipped 1.26) | 1.23, 1.24, 1.28, 1.33 self-skip if list empty or button missing |
| document-identification-validation.spec.ts | 17 | TC_DOC_IDENTIFICATION_001..016, 019; validation messages and trimming. 010 saves a real document |
| document-revision-happy-path.spec.ts | 12 | TC_REV_HP_001..010; 002, 003, 006, 009 contain conditional `test.skip(true)` branches |
| document-updation-category-doctype.spec.ts | 10 at runtime (2 static + 8 loop) | exact option lists: breaks whenever the client changes document types, expected to be maintained |
| document-updation-master-fields.spec.ts | 3 | TC-DMU-14, 22, 35 exact option sets (Scope, Provided By, Visibility) |
| document-updation-scope-linking.spec.ts | 5 | TC-DMU-19 (two), 19a (two), 19b. Note duplicate titles: two tests named `TC-DMU-19`, two named `TC-DMU-19a`; tags will need a suffix to be unique |
| document-updation-promotion.spec.ts | 2 | TC-DMU-N17, TC-DMU-45e (retest guard for the promoted-file Remarks rule) |
| document-updation-delete-supporting-file.spec.ts | 1 | TC-DMU-EDIT-002 |
| document-updation-bug17-zero-files.spec.ts | 1 | RETEST GUARD, client bug BUG-17 |
| document-updation-bug18-promotion-on-edit.spec.ts | 1 | RETEST GUARD, client bug BUG-18 |
| document-updation-bug19-validation-casing.spec.ts | 1 | RETEST GUARD, client bug BUG-19 |
| document-updation-bug-regressions.spec.ts | 8 runnable (13 minus 5 skipped) | RETEST GUARDS for BUG02, 03, 04, 05, 07, 08, 09, 15. File header says some are "EXPECTED TO FAIL on purpose" for still-open bugs; per-test comments say which. Cannot tell from titles without running which are red today. Suggest tag `@known-open` for those |
| document-updation-e2e-happypath.spec.ts | 3 | smoke 2 of 3; E2E-002 Spare Part scope is regression only |
| document-updation-edit.spec.ts | 1 | smoke |
| document-updation-revision-history.spec.ts | 1 | smoke |
| document-duplicate-upload-guard.spec.ts | 5 static (TC_DOCDUP_001, 002, 003 x up to 4 roles, 004) | RETEST GUARD for client point 199 (duplicate upload). `describe.serial`, order-dependent (002..004 share the document created by 001), creates Master Documents with no cleanup. Run as one block; not smoke |

Regression = 118 - 5 zz - 6 parked = 107 static calls (category file counted as 3 static).

## 4. EXCLUDED

| File | Reason |
|---|---|
| zz-point199-master-form.spec.ts (2 tests: `p199 master issue4 identical files one form`, `p199 master issue3 save right after choosing file`) | exploration, 0 assertions, prints lines. The real assertions for the same points are in document-duplicate-upload-guard.spec.ts |
| zz-point199-retest-api.spec.ts (`199-issue1 file-duplicates/check leak by role`) | 0 assertions, role-leak probe printed to console. Issue 1 is guarded by TC_DOCDUP_003 |
| zz-preview-share-explore.spec.ts (`ps explore`) | 0 assertions, read-only exploration |
| zz-preview-share-explore2.spec.ts (`ps explore2`) | 0 assertions, read-only exploration, borrows ControlledDrawingsHelpers |
| zz-preview-share-phases.spec.ts (`ps phase`) | 0 assertions, 13 internal loops, writes AUTOMATION TEST PS documents, archives and deletes; evidence/retest harness for Preview/Share. Documented in `PREVIEW_SHARE_RETEST_2026-10-15.md`. Keep per repo rule |
| matrix_scripts/*.js | standalone Node scripts, not Playwright. Access matrix and point 205 are the only role/count coverage. Run by hand per `tests/TASK_REGISTRY.md` |

## 5. Skip / fixme list

Static, unconditional:
- document-actions.spec.ts: `1.26. Unauthorized User Cannot Delete Document` (needs TEST_RESTRICTED_EMAIL / TEST_RESTRICTED_PASSWORD)
- document-updation-bug-regressions.spec.ts, all `test.skip` with a reason ("not reproduced"):
  - `TC-DMU-BUG06 – Provided By/Scope options must populate on first load, no refresh needed`
  - `TC-DMU-BUG10 – Updated selection must persist correctly on reopen (blocked by BUG-09)`
  - `TC-DMU-BUG12 – Save must be blocked without a mandatory Main File`
  - `TC-DMU-BUG13 – Remarks/Summary must stay optional on Edit for non-required categories`
  - `TC-DMU-BUG16 – No unexplained empty space below Supporting Files`
No `test.fixme` and no `test.only` anywhere.

Conditional (runtime) skips: document-actions 1.23, 1.24, 1.25, 1.28, 1.33 (empty list or missing button); document-grid 1.32 (no documents); document-revision-happy-path TC_REV_HP_002, 003, 006, 009 (control not found); document-duplicate-upload-guard TC_DOCDUP_003 (missing role credentials in .env).

Order-dependent: document-duplicate-upload-guard (serial block). Everything else is independent, though config has `fullyParallel: true` with 4 workers and tests that create documents share one dev tenant, so filters by exact name are required (already done).

## 6. Questions for the user

1. Role coverage: smoke "access by key roles" is not available in Playwright specs (one default login). Should I port a small slice of `matrix_scripts/matrix.js` (for example Super Admin, Client Admin, Affiliate on 3 document types) into a spec, or leave the matrix as a manual script?
2. "Count shown on project": only `matrix_scripts/point205-client-flow-row-check.js` covers it. Port it into a spec for smoke (it creates and deletes a `QA205 ` project document)?
3. Which account is `TEST_CONFIG.credentials` in `setup.ts`? Confirm it is TPS Super Admin and has delete permission (needed for 1.34).
4. Bug cards: BUG02/03/04/05/07/08/09/15 are guards for client bugs, some intentionally failing. Put the known-red ones in a separate `@known-open` tag so regression stays green?
5. The five zz specs run by default today. Add them to `testIgnore` or just exclude by tag/grep?
6. Duplicate titles (TC-DMU-19 x2, TC-DMU-19a x2) block clean tag-by-title filtering. Okay to rename with Equipment / Spare Part suffixes?
7. The 8 category tests and 1.10 / 1.6 are maintenance-heavy or weak. Keep in regression as is?
