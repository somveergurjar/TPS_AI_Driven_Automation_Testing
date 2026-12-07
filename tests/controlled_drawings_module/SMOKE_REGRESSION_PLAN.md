# Controlled Drawings: proposed @smoke / @regression / @excluded grouping

Status: PROPOSAL only (read-only classification, 2026-11-16). No spec was edited and nothing was run. Tags are not applied anywhere yet.
Sources: CLAUDE.md, README.md and CONTROLLED_DRAWINGS_LATEST_MASTER_TEST_CASES.md in this folder, plus describe/test titles and `expect(` counts of every `*.spec.ts`.

## 0. Findings that drive the grouping

1. **All 160 `zz-*` files contain zero `expect(` calls.** They print `PASS|FAIL|OBSERVE` lines to the console (`out(...)`, `res(...)`), so Playwright reports them green even when the product is wrong. They cannot gate a build as they are. The master file (section 1.3) states they are "exploratory and retest scripts kept on purpose".
2. **6 non-zz files are also log-only** (no `expect(`): `point148-duplicate-drawing`, `point148-duplicate-linked`, `point150-route-change-consistency`, `point10-d1-d8-retest`, `point121-system-document-links`, `point48b-frozen-system-document-snapshot`. They fail only on `throw new Error(...)` (script problems), never on a product verdict.
3. **Only 20 non-zz files hold real Playwright assertions** (`point02` to `point25`, `duplicate-filename-warning`, `point199-duplicate-supporting-files`, `point10-max-upload-file-size`). These are the only files that can honestly carry @smoke or @regression today.
4. **The real-assertion specs target the old fixtures, not the house-rule project.** `setup.ts` `CONTROLLED_DRAWINGS_TEST_BED` points at project 2607-01 (search term `CONTROL DRAWING`, systems 2607-01-P01/P04/P05, drawings 2607-01-UT02/EL02) and `GLOBALSEARCH_VISIBILITY` (2607-05). CLAUDE.md says Controlled Drawings work runs on the single designated project (currently 2609-01). The zz scripts and point10/point199 use 2609-01 / `ENV.testProject`. See question Q1.
5. **Coverage gaps for the smoke brief.** No assertion-bearing spec covers: create Project, create System, create Area, Equipment tab, Release for client review, Client approve/reject, Revoke access. Those flows exist only inside log-only zz phase scripts (section 6 lists the best conversion candidates). So the smoke set below is the best that real assertions allow; it covers login, create drawing, upload/submit, TPS approve, reverse approval, equipment/system linking, approval lock, role access.

## 1. Summary counts

Test counts are `test()` bodies as written in the source (loops counted per iteration where the loop count is fixed). zz files each hold essentially one `test()` (a few hold 2 to 7; `zz-point174-explore` holds 4 plus skips). Counts for zz are therefore approximate (about 200).

| Group | Files | Tests | Proposed tag |
|---|---|---|---|
| Real-assertion point specs, excluding point10-max | 19 | 28 | 13 @smoke (also regression) + 15 @regression |
| `point10-max-upload-file-size.spec.ts` (assertions, 15 GB limit) | 1 | 18 (2 conditional skip, 1 `test.fail`) | @regression (slow, see section 3) |
| Log-only non-zz retest scripts | 6 | 10 (point148 x2 roles x2 files = 4, point150 = 3, others 1 each) | @regression-candidate, NOT in the run until they get `expect()` |
| `zz-*` phased retest scripts (PASS/FAIL logging) | about 62 | about 70 | @excluded now; conversion backlog (section 4B) |
| `zz-*` explore / probe / read-only dump | about 55 | about 62 | @excluded |
| `zz-*` evidence / screenshot capture | 7 | 7 | @excluded |
| `zz-*` setup / grant / revoke / cleanup / restore helpers | about 36 | about 40 | @excluded |
| `setup.ts` | 1 | 0 | helper, not a test |
| Total spec files | 185 (24 `point*`/dup + 160 zz + ... see note) | about 258 | |

Note: 160 zz + 24 point/dup-named files = 184, plus `duplicate-filename-warning.spec.ts` and the named point files; the exact file split is in sections 2 to 4. Per-file counts in section 3 are exact for non-zz files.

Proposed run sizes: @smoke 13 tests; @regression 13 + 15 + 18 = 46 tests (smoke included), plus 10 log-only candidates once converted.

## 2. SMOKE (13 tests)

All use Super Admin via `helpers.login()` unless noted. "Self-contained" means the test creates its own record (timestamped title) and needs no earlier test, email or manual step. All depend on the fixed test bed in `setup.ts` existing (see Q1).

| # | File | Exact test title | Why critical | Self-contained | Roles |
|---|---|---|---|---|---|
| 1 | `point17-18-release-lag-status.spec.ts` | `TC_CTRLDWG_P1718_001 – Immediately after TPS approval, status does not jump to "Awaiting client response" / "Submitted to client"` | Core chain: login, open project, create drawing, upload Issue PDF + source file, submit, approve via Approval Register, status check | Yes (creates own drawing) | Super Admin |
| 2 | `point19-approval-reversal-history.spec.ts` | `TC_CTRLDWG_P19_001 – Reversing a TPS approval keeps the full Approval History, including the reversal itself as a new event` | Create, upload, approve, reverse; history integrity (audit trail) | Yes | Super Admin |
| 3 | `point05-07-equipment-linking.spec.ts` | `TC_CTRLDWG_P07_001 – More than one equipment tag can be linked to a single system drawing at creation time` | Create drawing with multiple equipment links (equipment tab data used by drawings) | Yes (needs fixture system with 2 tags) | Super Admin |
| 4 | `point05-07-equipment-linking.spec.ts` | `TC_CTRLDWG_P05_001 – Equipment links can be managed after the drawing has been created, via a "Linked Objects" tab with an Edit control` | Post-creation edit of equipment links | Yes | Super Admin |
| 5 | `point22-23-post-creation-system-linking.spec.ts` | `TC_CTRLDWG_P22_23_001 – A Project-scope drawing can be linked to multiple systems, each with its own tracked Effective From/Until, and remains editable pre-approval` | Project-scope drawing, multi-system linking with dates (valid-input happy path) | Yes (`createIsolatedMultiSystemDrawing`) | Super Admin |
| 6 | `point05-22-lock-after-tps-approval.spec.ts` | `TC_CTRLDWG_LOCK_001 – Linked Systems and Linked Objects both lose their Edit control once TPS-approved` | Approval locks edits (business rule) | Yes (creates + approves own drawing in 2607-05) | Super Admin |
| 7 | `point25-project-level-equipment-linking.spec.ts` | `TC_CTRLDWG_P25_001 – Equipment selected at creation on a single-system Project-level drawing persists to Linked Objects` | Project-level create with equipment persists (data integrity) | Yes (project `GLOBALSEARCH_VISIBILITY`) | Super Admin |
| 8 | `point20-21-approval-register-and-header-label.spec.ts` | `TC_CTRLDWG_P20_001 – Clicking REVIEW in the Approval Register lands directly on the Approval Details tab` | Approval Register to review navigation | **No** (read-only on fixed drawing 2607-01-UT02) | Super Admin |
| 9 | `point03-revision-creation-gating.spec.ts` | `TC_CTRLDWG_P03_001 – "Create New Revision" is disabled at System level while the current revision is Awaiting File` | Revision gating rule before approval | **No** (fixed system 2607-01-P04) | Super Admin |
| 10 | `point13-audit-log-access-restriction.spec.ts` | `TC_CTRLDWG_P13_001 – Super Admin sees Audit Log in the sidebar` | Core access by role | Yes (read-only) | Super Admin |
| 11 | `point13-audit-log-access-restriction.spec.ts` | `TC_CTRLDWG_P13_002 – TPS Engineer sees Audit Log in the sidebar` | Core access by role (skips if ENGINEER creds absent) | Yes | TPS Engineer |
| 12 | `point13-audit-log-access-restriction.spec.ts` | `TC_CTRLDWG_P13_003 – Client Admin does NOT see Audit Log in the sidebar` | Role restriction (skips if CLIENT_ADMIN creds absent) | Yes | Client Admin |
| 13 | `point14-15-client-view-revision-snapshot.spec.ts` | `TC_CTRLDWG_P14_CLIENT_001 – Client role viewing a different revision must NOT see a blank/unavailable page` | Client can open drawing revisions (client login path); describe-level skip if no client creds | **No** (pre-existing fixture drawing, read-only) | Client Admin |

Smoke runtime note: items 1 to 7 each create and upload a drawing (minutes each). If 13 is too slow, the minimum viable smoke is #1, #2, #3, #10, #11, #12 (6 tests).

## 3. REGRESSION (smoke 1 to 13 are also regression)

Flag legend: GUARD = retest guard for a client point that was reported broken and then fixed (a failure means the fix regressed).

### 3A. Real-assertion specs, non-smoke tests

| File | Count (total in file) | Non-smoke tests that go to @regression | Flags |
|---|---|---|---|
| `duplicate-filename-warning.spec.ts` | 2 | `TC_CTRLDWG_DUPFILE_001 – Selecting two files with the same original filename in one batch is deduplicated with a warning`; `TC_CTRLDWG_DUPFILE_002 – Uploading a filename that already exists on the drawing (post-commit) is blocked with a warning` | Point 11, GUARD |
| `point02-blank-linked-to.spec.ts` | 1 | `TC_CTRLDWG_P02_001 – A system-scope drawing with no other links shows a blank "Linked To" field, not a placeholder value` | Point 2, GUARD |
| `point03-revision-creation-gating.spec.ts` | 2 | `TC_CTRLDWG_P03_002 – "Create New Revision" is enabled at System level once the current revision is Approved/Active` (P03_001 is smoke) | Point 3 |
| `point04-no-supporting-files-tab.spec.ts` | 2 | `TC_CTRLDWG_P04_001 – Drawing detail tab bar has no separate "Supporting Files" tab`; `TC_CTRLDWG_P04_002 – Supporting Files are shown as a card on the Overview tab, with a lock note before TPS approval boundary` | Point 4, GUARD |
| `point08-client-approval-required-label.spec.ts` | 2 | `TC_CTRLDWG_P08_001 – Add Controlled Drawing modal shows "Client Approval Required", not "Approval Required"`; `TC_CTRLDWG_P08_002 – Drawing Overview field is labeled "Client Approval Required"` | Point 8, GUARD (label) |
| `point09-electrical-accepted-formats.spec.ts` | 1 | `TC_CTRLDWG_P09_001 – Electrical Source File upload shows accepted formats and a "Manage accepted formats" control` | Point 9; read-only (never submits shared config) |
| `point14-15-revision-snapshot-view.spec.ts` | 1 | `TC_CTRLDWG_P1415_002 – Opening historical R00 on an Electrical drawing shows a frozen snapshot consistently across all tabs` | Points 14/15, GUARD |
| `point17-18-release-lag-status.spec.ts` | 2 | `TC_CTRLDWG_P1718_002 – [Finding] "Approve — TPS" control is only reachable via the Approval Register, not by navigating directly to a drawing's own Approval Details tab` | Documents a standing finding, not a fixed bug; revisit if the finding is fixed |
| `point20-21-approval-register-and-header-label.spec.ts` | 2 | `TC_CTRLDWG_P21_001 – Header status badge for a TPS-approved/client-rejected drawing does not show the stale "Draft / Pending internal approval" combo label` | Point 21, GUARD |
| `point22-2607-05-post-creation-linking.spec.ts` | 1 | `TC_CTRLDWG_P22_2607-05_001 – A System can be linked to an existing drawing after creation, via Linked Systems Edit` | Point 22; overlaps smoke #5 |
| `point199-duplicate-supporting-files.spec.ts` | 2 | `FIL-16 / TC_CD199_001 – Same filename but different content is kept, with an explanatory note`; `FIL-17 / TC_CD199_002 – Two files with identical bytes in one batch: the second is skipped with a pre-save warning` | Point 199, GUARD; project 2609-01 |

Subtotal 15 regression-only (plus the 13 smoke = 28 tests in 19 files).

### 3B. `point10-max-upload-file-size.spec.ts` (18 tests, item 10, GUARD, project 2609-01)

All @regression but heavy: uses sparse test files and blocks `*.blob.core.windows.net`; some tests set 240 to 420 s timeouts. Suggest tagging the whole file `@regression @slow`.
Titles: `TC_CD10_05 / FIL-20`, `TC_CD10_01/02 / FIL-18`, `TC_CD10_03 / FIL-19`, `TC_CD10_06 / FIL-21`, `TC_CD10_07 / FIL-22`, `TC_CD10_08 / FIL-23` (wrapped in `test.fail(KNOWN_OPEN)`, open defect F-10-02), `TC_CD10_09 / FIL-24`, `TC_CD10_10 / FIL-25`, `TC_CD10_11 / FIL-26`, `TC_CD10_12 / FIL-27`, `TC_CD10_13 / FIL-28`, `TC_CD10_14 / FIL-29`, `TC_CD10_15 / FIL-30`, `TC_CD10_16 / FIL-31`, `TC_CD10_99 – retest summary: no defect case failed in this group`, `TC_CD10_17 / FIL-32`, plus `TC_CD10_18 / FIL-33` and `TC_CD10_19 / FIL-34` which only run when `P10_REAL=1` (so effectively 16 always-on tests).
`TC_CD10_99` has no product assertion of its own (summary check); keep only if it genuinely asserts, otherwise exclude.

### 3C. Log-only non-zz specs: regression CANDIDATES (not in the run until converted)

| File | Tests | What it guards |
|---|---|---|
| `point148-duplicate-drawing.spec.ts` | 2 (loop over roles TPS Engineer, Super Admin): `P148 duplicate drawing rules – TPS Engineer` / `– Super Admin` | Point 148 duplicate-title warning rules. GUARD |
| `point148-duplicate-linked.spec.ts` | 2 (same role loop): `P148b linked object + revision lock – <role>` | Point 148 linked-object duplicate and revision lock. GUARD |
| `point150-route-change-consistency.spec.ts` | 3: `P150 flow A – TPS Engineer changes route, Super Admin releases`; `P150 flow C – drawing created during Quotation stage, route changed later`; `P150 flow B – Super Admin changes route (with toggles), Super Admin releases` | Point 150 Client Status after route change; waits for the 6 h hold window (timeout 900 s). GUARD |
| `point10-d1-d8-retest.spec.ts` | 1: `Item 10 – retest of D1, D2, D3, D4, D5, D8 (one login, one drawing)` | Item 10 defects D1-D8; 2,100 s timeout. GUARD |
| `point121-system-document-links.spec.ts` | 1: `point 121 - document linked to master equipment: open vs frozen System revision` | Point 121; 1,200 s; creates documents (`QA121 LINK nnnnnn`) |
| `point48b-frozen-system-document-snapshot.spec.ts` | 1: `point 48b - frozen System keeps Master Document link + revision` | Point 48b; 2,400 s |

These write real verdict lines but fail only on `throw`. Adding `expect()` on their PASS/FAIL booleans would make them usable regression tests.

## 4. EXCLUDED

### 4A. Excluded outright (no verdict, or not a test)

All of the following have zero `expect(` and either explore, dump, capture, set up, grant/revoke, or clean up.

Explore / probe / read-only dump (about 55 files):
`zz-nov04-access-explore`, `zz-nov04-access-form-explore`, `zz-nov04-point146-capture`, `zz-nov04-point146-scan`, `zz-nov04-security-api` (read-only GET probe, 2 tests), `zz-point100-list`, `zz-point100-system`, `zz-point103-explore`, `zz-point103-explore2`, `zz-point109-explore`, `zz-point111-explore`, `zz-point111-explore2`, `zz-point111-explore3`, `zz-point111-explore4`, `zz-point111-probe`, `zz-point112-explore`, `zz-point112-explore2`, `zz-point112-probe2` to `zz-point112-probe9`, `zz-point115-explore`, `zz-point115-verify`, `zz-point115-verify2`, `zz-point115-verify3`, `zz-point121h-api-discover`, `zz-point121i-api-shapes`, `zz-point121k-row-actions`, `zz-point146-explore`, `zz-point146-register`, `zz-point148-capture`, `zz-point148-explore`, `zz-point148-revision`, `zz-point149-explore`, `zz-point149-explore2`, `zz-point149-explore3`, `zz-point149-rename-explore`, `zz-point149-audit-la89`, `zz-point150-accesscheck`, `zz-point150-consistency-check`, `zz-point150-existing`, `zz-point150-stage`, `zz-point154-d5`, `zz-point154-explore`, `zz-point154-read`, `zz-point156-explore`, `zz-point163-explore`, `zz-point163-loginprobe`, `zz-point163-r2a`, `zz-point163-r2b`, `zz-point163-r2d`, `zz-point163-r2e`, `zz-point163-r3x`, `zz-point163-retest-state`, `zz-point164-explore-types`, `zz-point174-explore` (4 tests incl. a restore step), `zz-point197-explore`, `zz-point197-probe`, `zz-point197-survey`, `zz-point22-link`, `zz-point22-link2`, `zz-point22-p09`, `zz-point22-sys`, `zz-point22-sys-list`, `zz-point32-caret-jump`, `zz-point48b-explore`, `zz-point68-explore`, `zz-point68-modal-explore`, `zz-point68-probe`, `zz-point68-eng-check`, `zz-point68-bulk-area-retest` (note: setup step of point 68, creates the system used by `zz-point68-bulk-area-moves`).

Evidence / screenshot capture (7): `zz-point112-screenshots`, `zz-point112-shot3`, `zz-point112-shot45`, `zz-point112-shot5b`, `zz-point144fhi-evidence`, `zz-point68-evidence-shots`, `zz-point149-retest-unchanged`.

Setup / grant / revoke / restore / cleanup (about 36): `zz-point112-revert`, `zz-point112-verify-revoked`, `zz-point154-revoke`, `zz-point163-revoke`, `zz-revoke-uat-r2`, `zz-point150-stagecheck`, `zz-point163-grant`, `zz-point163-retest-setup`, `zz-point163-create`, `zz-point163-release`, `zz-point121b-explore`, `zz-point121c-verify-equip`, `zz-point121d-create-equip`, `zz-point121e-tag-and-link`, `zz-point121f-add-area`, `zz-point121g-explore-tag`, `zz-point121j-doc-actions` (archives own test doc), `zz-point22-audit`, `zz-point22-create`, `zz-point112-routeb`, `zz-point112-routeb2`, `zz-point112-routeb3` (drive a drawing to R03 and compare Overview vs Approval Details; log-only), `zz-point105-stale-reverse`, `zz-point150-client-actions` (and `2`, `3`: log-only client-side action capture with always-revoke), `zz-point150-client`, `zz-point144fhi-phases`, `zz-point144fhi-api`, `zz-point144fhi-api2`, `zz-point144-api-retest-2026-10-29`.

Note: `zz-point150-client-actions2.spec.ts` and `...-actions3.spec.ts` both declare the title `p150 client side round 2` (duplicate titles; actions3 is the selector-fixed version of actions2, so actions2 is superseded).

### 4B. zz phased retest scripts: excluded now, CONVERSION BACKLOG (logs PASS/FAIL, but no `expect`)

These carry real business verdicts and should become regression once converted (turn `out(...)` PASS/FAIL into `expect`, remove the `P*_PHASE` env split or wrap in one serial test). They are env-phase driven and order dependent, so they are not smoke-eligible even after conversion.

`zz-nov04-last-approver` (last-approver revoke, project 2611-01 only), `zz-point24-phases` (4 tests, 4 skips, phase-gated), `zz-point76-phases`, `zz-point77-phases`, `zz-point77-file`, `zz-point83-stale`, `zz-point83-audit`, `zz-point149-audit-verify`, `zz-point149-rename-cases`, `zz-point149-rename-states`, `zz-point149-rename-lock-api`, `zz-point149-rename-audit-api`, `zz-point149-retest-title`, `zz-point149-retest-buttons`, `zz-point150-guard`, `zz-point154-client`, `zz-point154-reject-replay`, `zz-point155-r2`, `zz-point155-r3`, `zz-point155-r4`, `zz-point156-phases`, `zz-point163-phases`, `zz-point163-r01release`, `zz-point163-r2c`, `zz-point163-r3`, `zz-point163-verify`, `zz-point163-retest-client`, `zz-point163-retest-clientapi`, `zz-point164-phases` (5 tests incl. 3 skips), `zz-point174-block`, `zz-point174-history`, `zz-point174-release` (2 tests, 2 skips), `zz-point174-zero`, `zz-point192-phases`, `zz-point197-fresh`, `zz-point197-api`, `zz-point197-authz`, `zz-point197-security`, `zz-point197-pdfstale`, `zz-point199-drawing-ui`, `zz-point204-sin-edit-retest-1106`, `zz-point68-204-retest-1106`, `zz-point68-bulk-area-moves` (3 tests, serial, reuses state file), `zz-point68-roles-and-dup` (3 tests: 1 + 2-role loop), `zz-point22-julin`, `zz-point100`.

Best candidates for the missing smoke flows once converted: release and client review = `zz-point163-r3` / `zz-point163-phases`; revoke = `zz-point163-revoke` plus `zz-nov04-last-approver`; client approve/reject = `zz-point154-client`; create System = `zz-point156-phases` (`sys-create`) and `zz-point197-fresh`; Area/bulk area = `zz-point68-bulk-area-*`.

Several of these mutate shared access (grant/revoke ROGGER_CLIENT or UAT NAMETEST, strip all approvers in `zz-point174-zero`). They must never join an unattended regression run unless converted to self-restoring tests.

## 5. skip / fixme list

No `test.fixme` exists in the module. Skips:

| File | Condition | Effect |
|---|---|---|
| `point13-audit-log-access-restriction.spec.ts` | `test.skip(!TEST_CONFIG.tpsEngineer.email, ...)` in P13_002; `test.skip(!TEST_CONFIG.clientAdmin.email, ...)` in P13_003 | Skip if `.env` creds missing (smoke #11, #12) |
| `point14-15-client-view-revision-snapshot.spec.ts` | describe-level `test.skip(!TEST_CONFIG.clientAdmin.email, ...)` | Skip if client creds missing (smoke #13) |
| `point10-max-upload-file-size.spec.ts` | describe `Item 10 D` `test.skip(!process.env.P10_REAL, ...)` | `TC_CD10_18`, `TC_CD10_19` only run with `P10_REAL=1`; `TC_CD10_16` annotates "skipped" per missing role creds; `test.fail(KNOWN_OPEN)` on `TC_CD10_08` and `TC_CD10_19` (known open defects F-10-02, F-10-06) |
| `zz-point103-explore2.spec.ts` | 1 skip | excluded file |
| `zz-point121j-doc-actions.spec.ts` | 1 skip | excluded file |
| `zz-point24-phases.spec.ts` | 4 phase skips | excluded (conversion backlog) |
| `zz-point164-phases.spec.ts` | 3 skips | excluded (conversion backlog) |
| `zz-point174-explore.spec.ts` | 9 skips | excluded |
| `zz-point174-release.spec.ts` | 2 skips | excluded |

## 6. Questions for the user (business judgement)

1. **Which project is smoke allowed to run on?** The real-assertion specs hard-code 2607-01 (`CONTROL DRAWING`, P01/P04/P05, UT02, EL02) and 2607-05 (`GLOBALSEARCH_VISIBILITY`), while CLAUDE.md restricts Controlled Drawings work to 2609-01. Should the smoke specs be re-pointed to 2609-01 (needs equivalent fixtures: a system with 2 equipment, an approved primary system, an awaiting-file system, a TPS-approved/client-rejected drawing, an electrical drawing), or are 2607-01/2607-05 still acceptable for read-only/own-data specs?
2. **Are the gaps acceptable for smoke?** Release for client review, client approve/reject and revoke access have no assertion-bearing test. Should I plan a small new self-contained spec for each (and convert `zz-point163-*` / `zz-point154-client` / `zz-point163-revoke`), or is "approve + reverse + role access" enough for smoke?
3. **Is "Create Project" / "Create System" / "Create Area" in the smoke definition?** Projects are shared, long-lived data (never deleted); System creation exists only in `zz-point156-phases` and `zz-point197-fresh`. Do you want these created in smoke, or treated as setup done once per environment?
4. **Smoke weight and time budget.** Seven of the 13 smoke tests create and upload a drawing, so the set is probably 15 to 25 minutes. Is that acceptable, or should smoke be the 6-test minimum listed in section 2?
5. **Role-skip tests in smoke.** P13_002, P13_003 and P14_CLIENT_001 silently skip when creds are absent. Should a missing credential count as a smoke failure instead of a skip?
6. **The "finding" test `TC_CTRLDWG_P1718_002`** asserts a known gap (Approve only via the Approval Register). Keep it as regression (a pass means the gap still exists), or drop it because it encodes a defect?
7. **`test.fail(KNOWN_OPEN)` cases in point10** (TC_CD10_08, TC_CD10_19): keep in regression (flags when dev fixes them) or park until the defects are fixed?
8. **Log-only non-zz and zz phase scripts:** do you want them converted to real `expect()` regression tests (a sizeable job, especially the ones that need a client grant/revoke), or left as manual retest tools and excluded permanently?
9. **Overlapping coverage:** `point22-2607-05-post-creation-linking` overlaps `point22-23-post-creation-system-linking`, and `point14-15-*` pairs differ only by role. Fold overlaps into single tests, or keep separate?

## 7. Applied (2026-11-16)

Decisions taken by the user: both project sets stay in use (the 2607-01 / 2607-05 fixture specs are NOT re-pointed; 2609-01 specs stay on 2609-01); no false greens, so assertions were added where the scripts only logged; no test was run against dev in this step.

### Tags
- `@regression` + `@controlled_drawings` on the 22 top-level describes of the 18 real-assertion point specs, `duplicate-filename-warning`, `point199-duplicate-supporting-files` and `point10-max-upload-file-size` (4 describes, also `@slow`). No describe is nested; titles are unique inside each file.
- `{ tag: '@smoke' }` on the 13 tests of section 2 (inherit `@regression` + `@controlled_drawings` from the describe).
- The 6 converted scripts (below) carry `@regression` + `@controlled_drawings` (point10-d1-d8 also `@slow`), no `@smoke`.
- No `zz-*` file is tagged or converted.
- Final counts from `--list`: `@smoke` + `@controlled_drawings` = 13 tests in 10 files (matches section 2). `@regression` + `@controlled_drawings` = 56 tests in 25 files (46 real-assertion + 10 converted: P148 x2, P148b x2, P150 x3, point10-d1-d8, point121, point48b). Whole chromium project lists without error (1600 tests in 542 files).
- `npx tsc --noEmit` could not run: `typescript` is not installed in `node_modules` (`npx tsc` refuses). Playwright's own transpile loaded every spec during `--list` with no error.

### Smoke tests that can skip silently (decision)
P13_002 (needs `ENGINEER_*`), P13_003 and P14_CLIENT_001 (need `CLIENT_ADMIN_*`) keep their `test.skip(...)` when the credential is missing. A smoke run that reports these as "skipped" means the credential is missing in `.env`, not that the role check passed. Read the skipped count of every smoke run (expected 0 skipped); treat 1 or more skipped smoke tests as a failed run until the credential is set.

### Converted log-only scripts (what was added, behaviour against the app unchanged)
All logging lines are kept. The existing PASS/FAIL boolean of each check now also feeds `expect.soft(...)` through the script's own result helper, so every check runs and every failing check is reported with its message (`<role/flow> | <case> | <detail>`).

| Script | Project | Assertions added |
|---|---|---|
| `point148-duplicate-drawing.spec.ts` (x2 roles) | 2609-01 | `res()` asserts all cases: P1 unique title no warning / created; P2 duplicate title warns, names the existing drawing, says may continue, still warns for different type/category, duplicate is allowed with distinct number; P3 same title+type+category warns and is stronger; N1 cancel creates nothing; P4 case/space variant warns; N2 number and revision not editable; N3 no duplicate (number, revision) pair, distinct numbers; P5 linked base created, same link warns, different link weaker |
| `point148-duplicate-linked.spec.ts` (x2 roles) | 2609-01 | `res()` asserts N2 revision locked at R00; P5 same linked object warns; same-link warning stronger than different-link; different/no-link give the standard warning |
| `point150-route-change-consistency.spec.ts` (flows A, B, C) | 2609-01 | `out()` asserts every S0/S1/S2/S3 status check, N1 modal validation (flow B), N2 cancel, E1 toggles, N3 route lock after release, point 146 wording checks, cross-screen consistency, N4 server guard |
| `point10-d1-d8-retest.spec.ts` | 2609-01 | `rec()` asserts each defect verdict D1, D1b, D2, D3, D4, D5, D8: FIXED / ATOMIC pass; NOT FIXED, NOT ATOMIC, INCONCLUSIVE and ERROR fail. D3b stays informational. Steps skipped through `P10_ONLY` are not asserted |
| `point121-system-document-links.spec.ts` | 2609-01 | `rec()` asserts every verdict: FAIL and INCONCLUSIVE fail the test, PASS and OBSERVE pass (121-A/B/D API and UI, preconditions, setup, cleanup) |
| `point48b-frozen-system-document-snapshot.spec.ts` | 2609-01 | same `rec()` rule: setup, FROZEN precondition, 48b-2 / 48b-3 / 48b-4 API and UI snapshot checks, cleanup. Phases not run (`P48B_PHASE`) are not asserted |

Notes for whoever runs them:
- A converted test now FAILS when the product is wrong, which is the point; first runs may therefore be red for open defects (for example D1b NOT ATOMIC, P150 findings). That is a real signal, not a script error.
- `point150` step N4 replays the change-route call it captured, on the drawing the script created, expecting a 4xx. This was already in the script and was left unchanged; it touches only the script's own record, but note it against the "never replay a captured request body" rule when this file is next reworked.
- Slow and serial: P150 waits for the 6 h hold window (900 s timeout), point10-d1-d8 2,100 s, point121 1,200 s, point48b 2,400 s. Keep them out of the quick smoke run.

### Projects used by each tagged spec
- 2607-01 / 2607-05 fixtures (`CONTROLLED_DRAWINGS_TEST_BED`, `GLOBALSEARCH_VISIBILITY`): `point02` to `point09`, `point13` (role/sidebar only), `point14-15-*`, `point17-18`, `point19`, `point20-21`, `point22-23`, `point22-2607-05`, `point25`, `point05-22-lock`, `duplicate-filename-warning`.
- 2609-01 (`ENV.testProject`): `point199`, `point10-max-upload`, and the six converted scripts.

### Remaining gaps (no assertion-bearing test yet; none were converted in this step)
| Flow | Best zz conversion source |
|---|---|
| Create Project | none in the module (no zz script creates a project; projects are shared long-lived data) |
| Create System | `zz-point156-phases` (`sys-create`), `zz-point197-fresh` |
| Create Area / bulk area | `zz-point68-bulk-area-moves`, `zz-point68-bulk-area-retest`, `zz-point68-roles-and-dup` |
| Release for client review | `zz-point163-r3`, `zz-point163-phases`, `zz-point163-release` |
| Client approve / reject | `zz-point154-client`, `zz-point154-reject-replay` |
| Revoke access | `zz-point163-revoke`, `zz-nov04-last-approver` (project 2611-01) |

These sources are phase/env driven and several mutate shared access (grant/revoke), so converting them means making each self-restoring first (see section 4B).
