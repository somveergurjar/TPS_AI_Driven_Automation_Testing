# Spare Quotations - proposed smoke / regression / excluded grouping

Status: PROPOSAL (read-only classification, nothing tagged yet). Tag mechanism suggestion: add `@smoke` / `@regression` to test titles (Playwright `--grep @smoke`) or keep a file/ID list; `@excluded` = never in a run (move to `tests/spare_quotation_module/_tools/` or `testIgnore`). Counts are static `test(` / `test.fixme(` calls in source; parametrised loops expand to more at run time (SQ-API-01/02/03, SQ-NEG-xx, SQ-ROLE-02/04/05, SQ-SEC-02/11/12/15/16, SQ-UI-14, SQ-STD-07, SQ-CUS-13, SQ-CHG-02/12 are loops).

Business-critical flows used (README + master file): create quote (all 9 bases) -> add lines / charges -> pricing arithmetic (Minimum Order Fee 300 below 1,000, COO, discount rules) -> Generate/Issue -> PDF -> revision -> role access (Super Admin, Engineer, PD-Engineer, Client Admin, External, Affiliate).

## 1. Summary counts

| Group | Count | Notes |
|---|---|---|
| @smoke | 16 titles (about 30 runtime executions because 4 are loops) | 14 run unguarded; 2 are guarded by `SQ_ALLOW_ISSUE=1` (opt-in smoke-plus) |
| @regression (incl. smoke) | 221 static tests in 11 `sq-*` files | of which about 40 are `test.fail(true, 'F-SQ-xx')` known-defect guards, about 60 need `SQ_ALLOW_ISSUE=1`/issued quote/credentials, about 20 are observation tests |
| @excluded | 94 files-worth: 91 `zz-*` files (93 tests) + 3 `sq-retest-bug-report-ui*.spec.ts` (4 tests) + `SQ-ISS-00` (empty body) | none of them can fail, except `zz-restore-rule1`/`zz-retest-issue-4nov` (see section 4) |
| Blocked `test.fixme` | 79 named (in `sq-blocked-until-data.spec.ts`) | never in any run; always show as skipped |

Reconciliation with the 359 `test()` calls: 221 regression + 79 fixme + 1 `SQ-ISS-00` + 4 retest-ui + 93 zz = 398 declarations (the 359 figure probably excludes the fixme loop, which is one source line). Treat as approximate.

## 2. SMOKE (quick, self-contained, happy path)

All smoke tests use the Super Admin or Engineer token on the single test project 2609-01 and clean up their own drafts. "Self-contained" = creates its own data; the ones marked "needs seed" depend on the QA spare-parts seed (S01035-S01039 on P12/P21/P22, master file section 13); that is a standing data precondition, not a manual step.

| # | File | Exact test title | Why critical | Self-contained | Roles |
|---|---|---|---|---|---|
| 1 | sq-quote-api.spec.ts | `SQ-API-03 create draft, basis ${b.value}` (loop of 9; smoke = all 9, API-only, seconds each; or restrict to `CustomSelection` + `TwoYearOperating`) | Create quote works for every Quotation Basis | yes | Super Admin |
| 2 | sq-quote-api.spec.ts | SQ-API-03b default charges on a new draft: COO only (client country is not Kuwait, no parts) | New draft default pricing | yes | Super Admin |
| 3 | sq-quote-api.spec.ts | SQ-API-08 list: fields present, Draft/Issued filters return only that status | Quote list works | yes | Super Admin |
| 4 | sq-quote-api.spec.ts | SQ-CHG-10 add Freight: line + totals | Add charge | yes | Super Admin |
| 5 | sq-quote-api.spec.ts | SQ-CHG-01 valid override: stored, flagged, totals recomputed | Override charge (audited business action) | yes | Super Admin |
| 6 | sq-quote-api.spec.ts | SQ-CHG-16 arithmetic invariant: other charges = Σ charge totals; final = after-discount + other | Pricing calculation | yes | Super Admin |
| 7 | sq-quote-api.spec.ts | SQ-PR-01 rules match the client document (15 Oct) | Pricing rules are the basis of every price (read-only GET) | yes | Super Admin |
| 8 | sq-data-flows.spec.ts | SQ-CUS-05 eligible-parts lists only the parts linked to each P&ID (P12: 3, P21: 5, P22: 5); S01037 is not offered under P12 | Parts selection data feeds every quote | needs seed | Super Admin |
| 9 | sq-data-flows.spec.ts | `SQ-STD-07 ${basis}: every line quantity equals the master column; totals add up; TPS quote has no discount` (loop; smoke = one basis, e.g. TwoYearOperating, or all) | Standard basis loads parts, quantities and totals | needs seed | Super Admin |
| 10 | sq-data-flows.spec.ts | SQ-PRC-08a subtotal 990.50 (< 1,000) → Minimum Order Fee 300 is added | Core pricing rule | needs seed | Super Admin |
| 11 | sq-data-flows.spec.ts | SQ-PRC-08b subtotal exactly 1,000.00 → no Minimum Order Fee | Boundary of the same rule | needs seed | Super Admin |
| 12 | sq-engineer.spec.ts | SQ-ENG-06 start a Custom Selection quote from the UI: lands in the builder, createdByRole TPS, status Draft, one COO line | UI create flow, TPS role | yes | Engineer |
| 13 | sq-engineer.spec.ts | SQ-ENG-11 add a part through the UI (P&ID filter → tick → Add Selected): line appears, discount 0 % for a TPS quote, totals match the API | UI add lines + totals | needs seed | Engineer |
| 14 | sq-roles-access.spec.ts | SQ-ROLE-01 Super Admin: Pricing Rules + Spare Quotes group; plus `SQ-ROLE-02 ${role} (TPS Engineer): Spare Quotes yes, Pricing Rules no` (engineer, pd); plus SQ-ROLE-03 Client Admin sees the customer "Spare Parts" menu and no TPS entries | Core role access by menu (counted as 1 smoke group, 4 executions) | yes (shared login) | Super Admin, Engineer, PD, Client Admin |
| 15 | sq-roles-access.spec.ts | `SQ-SEC-12 ${role}: cannot create, override, add charge, clear, customise, restore or delete` (external, affiliate) | Write access denied to non-quote roles | yes | External, Affiliate |
| 16 | sq-data-flows.spec.ts | SQ-ISS-01 Generate on a priced draft → Issued, R00, issue date set, expiry one month later, no DIY discount (TPS-created) | Issue is the central business outcome. GUARDED `SQ_ALLOW_ISSUE=1` (sends client email, undeletable quote) so it is opt-in "smoke-plus", also SQ-ISS-08 Export PDF: available for the issued quote (application/pdf, %PDF, named <project>-<quote>-R00.pdf) for PDF | yes (creates its own quote) but irreversible | Super Admin |

Smoke candidates deliberately NOT chosen: `SQ-UI-14` (9 UI loops, slow, API-001..03 already cover create), `SQ-UI-23`/`SQ-UI-25` (UI override/charge dialogs, regression), `SQ-PDF-05`/`SQ-PDF-06` (best PDF arithmetic checks, but depend on a pre-existing issued quote `PQ1084` or the newest Issued quote and on `pdftotext` being installed, so not self-contained), `SQ-ISS-04` revision (guarded, chained after SQ-ISS-01 in a serial group).

Note on smoke 1/9/14/15: loop tests share one title template; tagging must be applied to the loop's title string.

## 3. REGRESSION per file (smoke is included)

Counts are static `test(` calls. KD = `test.fail(true, 'F-SQ-xx')` known-defect guards (pass while defect exists, go RED when dev fixes, then delete marker). G = guarded/dependent on issued quote or creds (skips otherwise).

| File | Tests | Notes |
|---|---|---|
| sq-quote-api.spec.ts | 43 | API contract, validation, arithmetic, security. KD 8 (F-SQ-01..08 etc: SQ-NEG create rules via `KNOWN`, SQ-API-07b F-SQ-08, SQ-CHG-02/12 F-SQ-04/07, SQ-CHG-03/04 F-SQ-06, SQ-SEC-05 F-SQ-03). Observation tests (record behaviour, verify they have an `expect` that can fail): SQ-CHG-06, SQ-CHG-07, SQ-CHG-13, SQ-CHG-14, SQ-API-12, SQ-SEC-04. |
| sq-roles-access.spec.ts | 13 | Menus, routes, API per role. KD 2 (F-SQ-09: SQ-SEC-10, SQ-SEC-13). Observation: SQ-SEC-16. Skips if a role has no credentials. SQ-SEC-13 self-skips if Client Admin has a grant on the test project. |
| sq-ui.spec.ts | 27 | UI list, dialogs, builder. KD 2 (SQ-UI-04 F-SQ-12 date format; SQ-UI-26 F-SQ-14 thousands separators). SQ-UI-05 skips when Issued quotes exist. Observation: SQ-UI-28 (Save Draft), SQ-UI-42 (Restore no confirmation). Serial UI groups. |
| sq-pricing-customer-ui.spec.ts | 6 | Pricing Rules screen (read-only) + customer pages. 4 skip without Client Admin credentials. |
| sq-data-flows.spec.ts | 32 | Needs seed on 2609-01. KD 4 (SQ-CUS-11 F-SQ-15, SQ-CUS-13 F-SQ-16, SQ-ISS-03b F-SQ-20, SQ-ISS-02 F-SQ-17 CRITICAL). Issue/PDF/revision group (SQ-DRF-08, SQ-ISS-01/08/08b/03/03b/02/04) is G: `SQ_ALLOW_ISSUE=1` and each run leaves undeletable quotes. Observation: SQ-DATA-02, SQ-STD-18. |
| sq-engineer.spec.ts | 50 | Engineer UI/API/security. KD 10 (F-SQ-01,02,03,04,07,08,15,16,17). Group `SQ-ENG-70..75` is G (`SQ_ALLOW_ISSUE=1`). SQ-ENG-60/61 skip if no Issued/Pending quote exists. Observation: SQ-ENG-05, SQ-ENG-35, SQ-ENG-56, SQ-ENG-57, SQ-ENG-61. |
| sq-audit-log.spec.ts | 14 | Audit rows for override and pricing-rule change. SQ-AUD-50 edits a shared pricing rule (guarded `SQ_ALLOW_RULE_WRITES=1`, restores in `finally`; run **alone/serially**, never parallel). Observation: SQ-AUD-13, SQ-AUD-20. |
| sq-pdf.spec.ts | 14 | PDF content. KD 7 (F-SQ-23, 23b, 24, 25, 26, 27). Not self-contained: reads the Issued quote `PQ1084` (env `SQ_PDF_QUOTE`) or newest Issued; needs `pdftotext` on PATH; skips if missing. |
| sq-notifications.spec.ts | 4 | SQ-NTF-02/03/04 skip until a Pending/Issued notification exists (needs prior guarded issue run); SQ-NTF-04 and SQ-NTF-05 observation-like. |
| sq-retest-bug-report.spec.ts | 17 | RETEST-GUARD file for fixed bugs of the 28 Oct bug report: B-01 (price edit reason), B-02 (invalid pricing refused; 1e12 still open), B-03 (Standard locked), G-02, NEW-1 (master price reaches line; fixed 4 Nov), G-03 (empty generate 4xx), G-01/I-01/I-02/E-03 (guarded `SQ_ALLOW_ISSUE=1`, depend on existing PQ1439 for the immutability test), D-01..D-04, E-01, E-02, E-04, T-06, T-07/T-08. Keep as regression: they assert on fixed behaviour. Open items per memory (B-02 1e12, G-01 100% discount, T-04, T-05) mean a few will legitimately fail. |
| sq-blocked-until-data.spec.ts | 1 real (`SQ-DATA-00`) | SQ-DATA-00 is the "red when data exists" switch; now passes because test data was seeded 2026-10-27. Regression: yes (cheap precondition check, could also be smoke gate). `SQ-ISS-00` is an empty test, excluded. 79 `test.fixme` listed in section 5. |

Retest-guard files (fixed-bug IDs): `sq-retest-bug-report.spec.ts` (B-01..T-08 above); the F-SQ-xx `test.fail` markers across files are guards that flip RED when the dev fixes the defect (not regressions, they are the reverse: "fix detection").

Total regression static tests: 43+13+27+6+32+50+14+14+4+17+1 = 221.

## 4. EXCLUDED (@excluded): no assertions / exploration / evidence / seed / repair

| File(s) | Reason |
|---|---|
| sq-retest-bug-report-ui.spec.ts (2), sq-retest-bug-report-ui2.spec.ts (1), sq-retest-bug-report-ui3.spec.ts (1) | `sq-` prefixed but 0 `expect(`: UI retest scripts that `console.log('RESULT …')` and save evidence PNGs; manual verdict. (Their API equivalents are in sq-retest-bug-report.spec.ts.) |
| zz-capture-concept-screens, zz-evidence-d03, zz-evidence-i01, zz-evidence-i01-shot, zz-evidence-recon2, zz-evidence-screens, -screens2, -screens3, -screens4, -screens5, zz-record-superadmin-video | Screenshot/video evidence capture, no assertions (zz-evidence-screens2/3 contain `.test()`/regex only). |
| zz-explore-* (addparts, audit, audit2, builder, charges, client-admin, create-delete, customer, customize, data, engineer, engineer2, generate, issued, issued2, issued3, lineactions, linking, linking2, links, links2, manual-findings, manual-findings2, nav, newquote, notifications, pricing-state, project, quotes, quotes2, quotes3, recipients, roles, standard, tags, tags2, tags3) | Read-only exploration with console output, 0 assertions. Some write (create/delete own drafts): explore-engineer/engineer2, manual-findings/2, issued2. |
| zz-client-builder-actions, zz-client-builder-duplicates, zz-client-builder-explore | Client builder exploration, no assertions. |
| zz-observe-flow, zz-observe-pending | Observation logging, no assertions. |
| zz-probe-api-edge, -deleted, -double-charge, -engineer-pending, -fee-override, -ids, -lines, -triage | One-off API probes; most write, no assertions (findings are covered by the F-SQ test.fail guards). |
| zz-retest-charge-withdraw-4nov, zz-retest-pdf-client, zz-retest-pdf-client-probe, zz-retest-pdf-download, zz-retest-pdf-layout, zz-retest-ui, zz-retest-ui2 | Dated retest/evidence scripts, log output only. |
| zz-verify-engineer-audit, -engineer-role, -generate-engineer, -price-edit, -price-edit2, -withdraw-reason | Verification runs with console verdicts, no `expect`. |
| zz-final-state, zz-seed-check | State dump, no assertions. |
| zz-seed-add-equipment, -equipment-bulk, -equipment-family, -equipment-prefix, -relink, -spares, -system1, -system2, -systems-api | Seed/build QA master data (WRITE to shared project 2609-01). Keep out of every run; run by hand only. |
| zz-cleanup-strays | Deletes leftover drafts (data cleanup). Never in a run. |
| zz-restore-rule1 | One-off REPAIR: PUTs shared pricing rule 1 to unit charge 250. DANGEROUS, writes shared config (3 `expect`s are only post-repair checks). Excluded. |
| zz-retest-issue-4nov | The only zz file with a real assertion (priced quote Issues) but it issues 2 undeletable quotes, hard-coded to Engineer, one-off dated retest. Excluded; coverage already in SQ-ISS-01 / SQ-ENG-70 / G-01 / I-01. |
| sq-blocked-until-data.spec.ts : `SQ-ISS-00 issuing is allowed only with SQ_ALLOW_ISSUE=1` | Empty body (intentionally empty); excluded. |

(Per CLAUDE.md house rule, `zz-*` files are kept, not deleted; "excluded" only removes them from runs.)

## 5. Skip / fixme / blocked list (never smoke)

A. `test.fixme` (79 entries via the `BLOCKED` array in `sq-blocked-until-data.spec.ts`, titles printed as `${id} ${title}  [blocked: ${why}]`). Reason codes: DATA (no equipment/part link; the seed of 2026-10-27 partly removes this, so many may now be unblockable), ISSUE (needs `SQ_ALLOW_ISSUE=1`), OTHER (client rule/dev clock/second account). Groups: SQ-STD-03/08/11/14/15/17, SQ-CUS-02/04/06/07 and others, SQ-TPS-09/12, SQ-INT-01..08, SQ-E2E-01..07 (all need DATA+ISSUE). SQ-E2E-01..07 and SQ-INT-* are the future smoke/regression end-to-end candidates once unblocked. Also standalone `test.fixme` calls in zz-* files (excluded anyway).

B. Env-guarded `test.skip` blocks:
- `SQ_ALLOW_ISSUE=1`: whole describe `SQ-ISS` in sq-data-flows.spec.ts (SQ-DRF-08, SQ-ISS-01, 08, 08b, 03, 03b, 02, 04); whole describe `SQ-ENG issue, PDF, revision, withdraw as Engineer` (SQ-ENG-70..75); `issuing` describe in sq-retest-bug-report.spec.ts (G-01, I-01/I-02/E-03); SQ-ISS-00.
- `SQ_ALLOW_RULE_WRITES=1`: SQ-AUD-50.
- Data/credential skips: SQ-ROLE-* and SQ-SEC-* (no creds for a role); SQ-AUD-31, SQ-CUST-01..04 (no Client Admin creds); SQ-SEC-13 (Client Admin already granted); SQ-UI-05 (Issued quotes exist); SQ-ENG-60/61 (no Issued/Pending quote); SQ-NTF-02/03/04 (no notification yet); sq-pdf.spec.ts all 14 (no issued quote or `pdftotext` missing); I-01 group (PQ1439 not Issued); SQ-ISS-08/03/03b/02/04 (`issued` quote not created).

C. Order/manual-step dependence: SQ-ISS-* chain (later tests reuse the quote issued in SQ-ISS-01; serial), sq-pdf (needs an issued quote created earlier), sq-notifications (needs an earlier issue run), sq-retest-bug-report I-01 (existing PQ1439), UI groups in sq-ui.spec.ts (serial, share one draft). None are smoke except SQ-ISS-01 (own quote).

D. Known-defect guards (`test.fail(true, 'F-SQ-xx')`): about 33 tests (7 in sq-pdf, 10 in sq-engineer, 8 in sq-quote-api, 4 in sq-data-flows, 2 in sq-roles-access, 2 in sq-ui). They PASS while the bug exists and go RED when fixed. Never smoke; regression only as "fix detectors" (the team must delete the marker when the dev fixes). F-SQ-17 (issued quote not immutable, CRITICAL) is in SQ-ISS-02 and SQ-ENG-72.

## 6. Questions for the user (business-criticality)

1. Is Issue (Generate Quotation) allowed in the smoke run? It emails the client, notifies Super Admins and leaves an undeletable quote each run. If not, smoke has no issue/PDF coverage at all. Alternative: a dedicated test/sandbox project or a mailbox-suppressed environment.
2. PDF in smoke: accept a dependency on an existing Issued quote (PQ1084) plus `pdftotext`, or rewrite `SQ-PDF-05/06` to issue their own quote first?
3. Known-defect guards (`test.fail`): include them in regression (so the build goes red when a dev fixes a bug and nobody removes the marker), or keep them in a separate non-blocking group?
4. Observation tests (SQ-CHG-06/07/13/14, SQ-AUD-13/20, SQ-SEC-16, SQ-ENG-05/35/56/57/61, SQ-UI-28/42, SQ-DATA-02, SQ-STD-18): keep as regression only if each has an `expect` that can fail; otherwise exclude. Need an owner decision per Q-SQ item (Q-SQ-14/15/16/20/49/50/51).
5. Customer-side flow (Client Admin: Get Quote, My Quotes, My Orders) is only covered by 4 UI tests (SQ-CUST-*), with no E2E (SQ-E2E-01 is fixme). Is the DIY customer flow business-critical enough to put one test into smoke once unblocked?
6. Should `SQ-DATA-00` (seed present) be a smoke gate, so a missing seed fails fast instead of 20 data-flow tests failing?
7. Is the retest-bug-report file (`sq-retest-bug-report.spec.ts`) permanent regression, or temporary until the 28 Oct bug-report items are closed (open: B-02 1e12, G-01 100% discount, T-04, T-05)?
8. SQ-AUD-50 edits a shared pricing rule (restores in `finally`). Keep in regression behind its flag, or drop given the incident of 2026-10-27 (empty PUT reset a live rule)?

## 7. Applied (2026-11-16)

Tags are now in the spec files. Verified with `--list` only (no run against dev). Counts (runtime, loops expanded): `@smoke` + `@spare_quotation` = 34 tests in 5 files; `@regression` + `@spare_quotation` = 331 tests in 11 files (every smoke test is also regression); `@observation` = 2; whole project still lists (1600 tests, 542 files).

What changed
- Every top-level `test.describe` in the 11 `sq-*` files (audit-log, blocked-until-data excluded, data-flows, engineer, pricing-customer-ui, quote-api, retest-bug-report, roles-access, ui) got `{ tag: ['@regression', '@spare_quotation'] }`. `sq-pdf` and `sq-notifications` have no describes, so each top-level test carries the tag itself.
- Smoke (14 titles, 34 executions): SQ-API-03 (x9), 03b, API-08, CHG-10, CHG-01, CHG-16, PR-01 (quote-api); SQ-CUS-05, STD-07 (loop), PRC-08a, PRC-08b (data-flows); SQ-ENG-06, ENG-11 (engineer); SQ-ROLE-01, ROLE-02 (x2), ROLE-03, SEC-12 (x2) (roles-access); plus SQ-DATA-00 (seed present) as the fail-fast gate (plan question 6, decided yes).
- NOT smoke: SQ-ISS-01, SQ-ISS-08, SQ-PDF-* (irreversible / client email / need an existing issued quote). The SQ-ISS and SQ-ENG-70..75 groups stay @regression behind their `SQ_ALLOW_ISSUE=1` skip. SQ-PDF and SQ-NTF are read-only and self-skip, so they stay @regression.
- Observation tests: most already assert something that can fail (no 5xx, status 200, field absent), so they stay @regression (SQ-CHG-06/07/13/14, API-12, SEC-03/04/16, DATA-02, STD-18, ENG-05/35/56/57/61, UI-42). Two had no failable assertion and moved out of regression to `@observation` only: SQ-AUD-20 (event matrix, own describe; SQ-AUD-21 split into its own @regression describe) and SQ-NTF-04.
- Assertion added: SQ-UI-28 Save Draft now expects feedback (a write request or a toast), per master R-28 / F-SQ-12 / Q-SQ-28, guarded with `test.fail(true, 'F-SQ-12 ...')` like the other known-defect guards; it goes red when the dev adds feedback, then remove the marker.

Left untagged (on purpose)
- all `zz-*` files (91), `sq-blocked-until-data` fixme loop (79 skipped) and `SQ-ISS-00` (empty body).
- `sq-retest-bug-report-ui.spec.ts`, `-ui2`, `-ui3`: log-only (they print RESULT lines and save screenshots, no pass/fail booleans), so no expects added.

Open items
- SQ-NTF-04: master F-SQ-22 says the double bell item is a defect, but the test does not assert it. Decide: add `test.fail` + `expect(count).toBe(1)` like the other F-SQ guards, then it can move to @regression.
- SQ-AUD-20: master marks the audit event matrix as undecided (Q-SQ-19); stays @observation until the client decides.
- A `@regression` run includes about 33 `test.fail` known-defect guards and guarded groups that skip without `SQ_ALLOW_ISSUE=1`.
