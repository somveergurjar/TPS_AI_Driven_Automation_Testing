# Notification module: smoke / regression / excluded plan (proposal)

Status: PROPOSAL, read-only classification. No spec was edited or run. Sources: README.md, NOTIFICATION_MASTER_TEST_CASES.md (§2 D1-D26, §3 matrix, §7.1 email policy), and every spec's describe/test titles.

Proposed tag mechanics (not applied): add `@smoke` / `@regression` to the test title or use `tag:` in the test options, run with `--grep @smoke`. Always `--workers=1` (shared dev login is flaky).

## 1. Summary counts

The "194 test() calls" figure is inflated: it counts substring hits (regex `.test(`, etc.). Counting real definitions:

| Bucket | Files | Test definitions (expanded runs) |
|---|---|---|
| Spec files in total | 59 | |
| `notification-*.spec.ts` (assertion-based) | 10 | 132 (about 144 once the role / value loops expand; incl. 16 `test.fixme` stubs in that number's complement, see below) |
| `cd-*.spec.ts` (observe-and-report scripts, no `expect`) | 7 | 7 (8 runs: bell-latency loops 2 roles) |
| `zz-*.spec.ts` | 42 | about 110 in total (grep inflated), none has a Playwright assertion |
| `test.fixme` stubs (unbuilt features) | 2 files | 16 (10 in notification-api, 6 in notification-bell-ui) |

Proposed classification:

| Tag | Count | Notes |
|---|---|---|
| @smoke | 11 | all in 5 files, all assertion-based, all API or bell UI, none email-dependent |
| @regression (includes smoke) | 119 definitions | 132 minus 9 excluded or blocked (see section 3), then cd-* promotion candidates not counted |
| @regression-candidate (needs `expect` added first) | 5 cd-* files | produce PASS/FAIL console lines but Playwright always reports green |
| @excluded | 42 zz files + 3 notification-* + 2 cd-* | see section 4 |
| Needs manual mailbox check | 0 automated | every email row in the master file is `MAN`; none of the specs verifies email |

Key finding: the only specs that actually generate approval-type events in the UI (`cd-notification-suite`, `cd-n12-recall`, `cd-n13-followup`, `cd-n3-personnel`) never call `expect`. Their verdicts are `console.log` lines (`PASS`/`FAIL`/`OBSERVE`), so a CI run is always green. They cannot be smoke until assertions are added.

Also: per the matrix (§3), N8 (drawing submitted) and the approval emails are EMAIL ONLY. In-app (bell) fires for approve/reject (N9, PD+PE), N12 recall, N13 external decision and N3 personnel. "Approval submit" has no in-app alert, so it can only be a manual mailbox check.

## 2. SMOKE (11)

| # | File | Exact test title | Why critical | Self-contained | Roles |
|---|---|---|---|---|---|
| 1 | notification-api.spec.ts | `NT-API-01 valid token → 200 and page shape {items, hasMore, lastId, pageSize}` | in-app list endpoint works | yes (beforeAll login, read-only) | Super Admin |
| 2 | notification-api.spec.ts | `NT-API-10 valid token → 200 and {count: integer >= 0}` | unread-count endpoint works | yes | Super Admin |
| 3 | notification-api.spec.ts | `NT-SEC-12 per-user isolation: each role gets its own unread count and its own items` | right recipient only (R1); auto-skips if fewer than 2 roles in .env | yes | Super Admin + any 2nd role |
| 4 | notification-bell-ui.spec.ts | `NT-BELL-01 bell icon is visible in the top bar on the dashboard` | bell exists | yes | Super Admin |
| 5 | notification-bell-ui.spec.ts | `NT-BELL-02 clicking the bell opens the panel with the "Notifications" header` | in-app panel opens | yes | Super Admin |
| 6 | notification-bell-ui.spec.ts | `NT-BELL-08 unread-count: called on load, 200, integer ≥ 0, equals the API value, and the badge matches it` | badge equals server truth | yes | Super Admin |
| 7 | notification-bell-ui.spec.ts | `NT-BELL-11 engineer: bell visible, panel opens, panel shows header` | the project-facing role has a working bell (title is templated per role; take the `engineer` run) | yes | Project Engineer (ENGINEER_* in .env) |
| 8 | notification-bell-behaviour.spec.ts | `BH-05 a new event raises the badge and API count by one for the recipient only` | core: an event fires (N3 personnel change via API) and reaches the right recipients (PD + PE, not Super Admin); restores personnel | yes for data (beforeAll asserts PE=Volvo, PD=Kyle on 2609-01 and afterAll restores); needs 3 logins; about 20 s of fixed waits | Super Admin (actor), PD (Kyle), PE (Volvo) |
| 9 | notification-bell-behaviour.spec.ts | `BH-07 clicking an unread alert: PUT /read 204, opens the target, count −1, the other recipient stays unread` | read/unread works end to end | NO: it needs an unread PD alert, normally produced by BH-05 earlier in the same serial run. Run BH-05 and BH-07 together | PD, PE |
| 10 | notification-preferences-api.spec.ts | `NT-PAPI-03 PUT accepts all four combinations (204, empty body) and GET reflects each` | preferences happy path (valid input) | yes (own account, restored in afterAll) | Super Admin and the other roles' beforeAll logins |
| 11 | notification-preferences-ui.spec.ts | `NT-PREF-07 Email toggle + Save persists; Web unchanged` | profile switch + Save works in the UI | yes (restored in afterAll) | Super Admin |

Smoke caveats: #8 and #9 change real data on shared project 2609-01 (personnel removed/restored, one alert marked read), so they are "smoke with side effects". If the user wants strictly read-only smoke, drop #8, #9, #10, #11 and the set is 7.

## 3. REGRESSION (smoke included), per file

"Defs" = test definitions; loops expand to more runs.

| File | Defs | Regression? | Notes / retest guards |
|---|---|---|---|
| notification-matrix-contract.spec.ts | 11 | all | pure data check on matrix.ts, no browser, no network, fastest. NT-MTX-02 guards D1 (N11 removed); NT-MTX-03/04 guard D1 (no PE/PD email on N3, no Super Admin on N10) |
| notification-api.spec.ts | 24 (+10 fixme) | 24, minus conditional skips | NT-SEC-12 and NT-SEC-13 skip without a 2nd role (NT-SEC-13 also skips if role B has no items). NT-API-04/05/SEC-01/02/04/06 are loops. NT-API-11 only asserts once items exist. Serial file |
| notification-bell-ui.spec.ts | 13 (+6 fixme) | 12 | NT-BELL-03 skips when the account already has notifications (always skips today). NT-BELL-05 carries `test.fail(true)` (known gap F-1: Escape does not close the panel): it turns red when the dev fixes it, then delete the marker. NT-BELL-11 loops engineer/affiliate/clientAdmin/external and skips without creds. NT-BELL-06 and -13 had their `test.fail` removed after the dev fix: these are now real retest guards for F-2 and F-3 |
| notification-bell-behaviour.spec.ts | 13 | all, ORDER-DEPENDENT | serial; BH-05 creates alerts that BH-07 consumes; BH-12/BH-13 (Mark all read) are irreversible for the Director and must stay last. BH-10 (closing) prints known gaps via `rec` plus `expect` |
| notification-preferences-api.spec.ts | 28 | all | NT-PSEC-04/05 skip without Client Admin / PD logins. NT-PEDGE-01..03 fire 20-30 rapid PUTs (rate-limit risk). Needs ENGINEER, PD, CLIENT_ADMIN, EXTERNAL, AFFILIATE logins or tests degrade |
| notification-preferences-ui.spec.ts | 27 | all | NT-PREF-29 carries `test.fail(true)`: KNOWN DEFECT (stale Profile values on revisit); flips red when fixed. NT-PREF-27 loops roles and skips without creds. README line "auto-skips until built" is stale: the feature is deployed |
| notification-toggle-effect.spec.ts | 8 | partial | event-firing via N3; TE-02/03/05/08 print OBSERVE against two readings of D4 (client decision pending, Q24), so they cannot fail on the disputed outcome. TE-01/04/06 are the firm ones. Serial; changes Kyle/Volvo prefs and personnel, restored in afterAll |
| notification-lifecycle.spec.ts | 4 defs / 7 runs | BLOCKED, not regression yet | README says it must be reworked: it suspends the only PE, which D23 now refuses. Fix before tagging |
| cd-notification-suite.spec.ts | 1 | candidate | covers N9 approve/reject (PD+PE in-app), N12, N13, negatives, deep-link security, with PASS/FAIL/OBSERVE only in console. Needs `expect` per checkpoint. Up to 1 hour, grants then revokes client access on 2609-01 (cleanup failure leaves client access granted) |
| cd-n12-recall.spec.ts | 1 | candidate | N12 recall to PE+PD only, same limitation. Env switches `N12_SKIP`, `N12_UNTICK`, `N12_TAG` |
| cd-n13-followup.spec.ts | 1 | candidate | N13 record decision approved/rejected, latency, invalid-form negative |
| cd-n3-personnel.spec.ts | 1 | candidate | N3 D18 recipients; restores PE/PD at the end; `N3_ONLY` switch; only `throw` on option-not-found |
| cd-n3-access.spec.ts | 1 | candidate | who may PUT personnel (Super Admin only, D13/D16); no-change payload so safe. Cheapest to promote (about 6 status asserts) |

## 4. EXCLUDED

| File(s) | Count | Reason |
|---|---|---|
| zz-cd-baseline, zz-cd-pd-check, zz-cd-personnel, zz-state-check, zz-recall-state, zz-recover-state, zz-restore-volvo | 7 | state snapshots and recovery utilities, no assertions (zz-restore-volvo and zz-recover-state are manual cleanup tools: keep, never schedule) |
| zz-debug-audit-volvo, zz-debug-tier-pattern, zz-debug-user-audit, zz-debug-user-records, zz-debug-volvo-row | 5 | debug dumps |
| zz-defect-screenshots, zz-evidence-affiliate, zz-evidence-bugs, zz-evidence-fix, zz-evidence-manual, zz-evidence-open-defects-2026-11-03 | 6 | screenshot / evidence capture |
| zz-explore-create-wizard, -panel-scroll, -panel-slow, -prefs-live, -prefs-roles, -prefs-stale, -profile-api, -profile-page, -project-exists, -role-accounts, -sa-items, -save-while-loading, -suspend-dialog, -ui, -user-apis, -users-lifecycle | 16 | read-only exploration, README says "not part of regression" (`--grep-invert explore`) |
| zz-retest-defects-2026-10-29, zz-retest-defects-2026-11-03, zz-retest-f20-dim, zz-retest-f4-f21-2026-10-30, zz-retest-tickets-2026-10-29, zz-retest-ui04-static, zz-retest-who-got-what, zz-verify-answers-readonly | 8 | dated one-off retests with `DRESULT`/`RESULT` console lines and no `expect`. Several write (suspend Kyle, one Volvo update): never in a scheduled run. Candidates for promotion are in question 3 |
| notification-d20-d26.spec.ts | 3 | observe-and-report (DRESULT lines), a few verdicts are "pending dev" and expected to FAIL; suspends users; 3 `expect`s only in setup |
| notification-d26-create-project.spec.ts | 1 | creates project `SG_insure_automation_2`, irreversible (no delete); one-shot, not re-runnable |
| cd-n12-followup.spec.ts | 1 | exploration of existing N12 items, no assertions, depends on items left by cd-n12-recall, takes screenshots |
| cd-bell-latency.spec.ts | 1 (2 runs) | timing probe, logs only |
| `test.fixme` stubs (NT-API-20..29, NT-BELL-20..23, 32, 33) | 16 | unbuilt features (tabs, mark-read API, mute, preferences contract); move to regression when the dev delivers |

## 5. skip / fixme / manual-email / demo list

- `test.fixme` (empty bodies): notification-api NT-API-20 to NT-API-29 (10); notification-bell-ui NT-BELL-20, 21, 22, 23, 32, 33 (6).
- Conditional `test.skip`: NT-API (SEC-12, SEC-13), NT-BELL-03 (account not empty), NT-BELL-11 (no creds), NT-PSEC-04/05, NT-PREF-27.
- Expected-fail (`test.fail(true)`): NT-BELL-05 (Escape), NT-PREF-29 (stale prefs).
- Order-dependent: whole bell-behaviour file (BH-05 then BH-07; BH-12/13 last); all `serial` files (api, bell-ui, bell-behaviour, toggle-effect, d20-d26); lifecycle subjects.
- Irreversible or non-restorable: BH-12/BH-13 (Mark all read), notification-d26-create-project.
- Observe-only ("built vs demo"): everything using `rec('…','OBSERVE')`; D4 (Web OFF = no alert vs silent) is superseded by the build but still awaiting client confirmation (Q24), so TE-02/03/05/08 do not gate.
- Email-dependent, MANUAL MAILBOX CHECK, never smoke (no spec verifies mail): N1 invitation, N4/N5/N6/N7 access emails, N8 drawing submitted, N9 / N10 / N12 / N13 emails to APP/PO/EXT, section H transactional emails (reset, activation), section I email content. Email switch tests (NT-PAPI, NT-PREF, TE-xx) only check the stored flag, not mail delivery. The §7.1 policy is "fire the minimum" because the user has little mailbox access.
- Demo-based: preferences UI was written against a demo then re-aligned to the deployed labels ("Web Portal Alerts"); the README still lists the old demo-based file name twice.

## 6. Questions for the user

1. Is side-effect smoke acceptable (BH-05/BH-07 change personnel on 2609-01 and mark one alert read, plus preferences saves)? Otherwise smoke shrinks to 7 read-only tests and "event fires for the right recipient" has no smoke coverage.
2. The approval flows (N9 approve/reject, N12 recall, N13) only exist as no-assertion scripts of up to 1 hour. Do you want them converted to real `expect` checks (then 1 of them, N12 recall, becomes the natural smoke for "approval event reaches PE+PD"), or kept as manual-run scripts?
3. Which `zz-retest-*` scripts (e.g. zz-retest-defects-2026-11-03, zz-retest-tickets, zz-retest-who-got-what) should be promoted to regression guards for fixed defects? Today none can fail.
4. notification-lifecycle.spec.ts: rework for D23 now, or leave blocked?
5. D4 (Web OFF: alert not created vs silent) is still unconfirmed by the client: keep TE-02/03/05/08 as observe-only until Q24 is answered?
6. Should the two known-defect markers (NT-BELL-05, NT-PREF-29) stay inside regression as expected-fail, or be quarantined until fixed?
7. Do a time budget and CI runner exist? Dev login drops on parallel logins, so even smoke needs `--workers=1` and about 5 separate logins.

## 7. Applied (2026-11-16)

Tags written; nothing was run against dev. Verified with `--list` only: `@smoke + @notification` = 9 tests in 5 files; `@regression + @notification` = 170 tests in 12 files (smoke included); whole project still lists (1600 tests, 542 files). `tsc` is not installed in node_modules, so type checking was limited to Playwright's own transpile of the listing (no errors).

**Tagging.** Every top-level describe in notification-matrix-contract, -api, -bell-ui, -bell-behaviour, -preferences-api, -preferences-ui, -toggle-effect has `{ tag: ['@regression', '@notification'] }`. The "not built yet" fixme describes, notification-lifecycle (blocked by D23), d20-d26, d26-create-project, cd-n12-followup, cd-bell-latency and all zz-* are untagged and unedited.

**Smoke (9, final):** NT-API-01, NT-API-10, NT-BELL-01, -02, -08, NT-BELL-11 (engineer run only; the other three roles carry no smoke tag), BH-05, NT-PAPI-03, NT-PREF-07. Changes versus section 2:
- BH-07 left out: it consumes an unread alert that BH-05 creates, so it is not self-contained. It stays regression.
- NT-SEC-12 left out: it can skip when fewer than two role logins exist.
- BH-05 is self-contained (fires its own personnel event, restores it). It now also asserts the Engineer count goes up by one (before it only asserted PD and Super Admin).
- None is email dependent.

**cd-* conversion (now real `expect`, tagged @regression, not smoke because they take up to an hour):**
- cd-notification-suite: every recorded verdict must be PASS/OBSERVE/SKIP (FAIL, ERROR, INCONCLUSIVE fail via `expect.soft`), plus required checkpoints (N9-01/02, N12-NEG-01/02, N13-01/02, RTN-01, BELL-PE/PD-03, CLEANUP) must exist, and client access must have been granted. Also asserted in the CD_ONLY_N9 early-exit mode.
- cd-n12-recall: each routine step must create zero new bell items for every observer; step S5 (recall) exactly 1 for Engineer and PD, 0 for others (N12, D18); CLEANUP revoke must be ok. Bug fixed on the way: snapshots keyed on `i.id`, which does not exist (API field is `notificationId`), so every diff was 0 and the script could never see a new item.
- cd-n13-followup: N13-NEG-02, N13-01, N13-02, CLEANUP must be PASS.
- cd-n3-personnel: every non-OBSERVE verdict must be PASS (N3-01..04 D18, N3-07/08/09 negatives, CLEANUP); required ids must have run (respects `N3_ONLY`).
- cd-n3-access: every non-Super-Admin PUT personnel must be 4xx, anonymous 401, personnel unchanged (D13/D16).
- Undecided rules are annotated, not asserted (OBSERVE becomes a Playwright annotation): N12-02 (recall with notify cleared), N13-NEG-01/03, ROL-07 external deep link, N3-05/06 and LIFE-01 (Q25, D20 wording).

**Remaining and why.**
- notification-toggle-effect: tagged @regression, but TE-02/03/05/07/08 stay observe-only (D4 / Q24 undecided, no guess); only TE-01/04/06 can fail.
- Known-defect markers `test.fail` (NT-BELL-05, NT-PREF-29) stay in regression as expected-fail.
- notification-lifecycle stays blocked until reworked for D23. zz-retest-* promotion (question 3) not done: they are excluded by rule.
- The new assertions are untested against dev by instruction; the first live run may expose genuine failures (for example routine steps in cd-n12-recall that now count correctly for the first time).
