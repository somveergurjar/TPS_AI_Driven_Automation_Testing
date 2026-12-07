# Spare Part Quotations — test suite

Everything about the **Spare Part Quotations** module (customer "Request a Quote" DIY flow, TPS quotation builder, Pricing Rules, Orders/History, audit trail) lives in this folder.

| File | Purpose |
|---|---|
| [SPARE_QUOTATION_MASTER_TEST_CASES.md](SPARE_QUOTATION_MASTER_TEST_CASES.md) | **Source of truth.** Rule analysis (R-01…R-45), as-built behaviour, findings F-SQ-01…14, open questions Q-SQ-01…47, ~313 executable test cases + manual UX checks (functional / positive / negative / edge / API / security / integration / E2E / consistency), audit-log coverage, rule→case coverage map, run results. **Update it first** when a rule changes. |
| [helpers.ts](helpers.ts) | `SQ_PROJECT` (2609-01), the 9 Quotation Basis values/labels, `QuoteApi` (create/get/list/delete/override/add-charge/clear/pricing-rules with automatic clean-up tracking), audit helpers (`auditMarker`, `auditSince`), sidebar navigation helpers. Role logins and the API base come from `../notification/helpers`. |
| [sq-quote-api.spec.ts](sq-quote-api.spec.ts) | API contract, validation, arithmetic, negative and security cases (Super Admin session). |
| [sq-roles-access.spec.ts](sq-roles-access.spec.ts) | Menus, routes and API access per role: Super Admin, Engineer, PD-Engineer, Client Admin, External, Affiliate. |
| [sq-nov-confirmed-scope.spec.ts](sq-nov-confirmed-scope.spec.ts) | **Client-confirmed scope of the 3 Nov 2026 doc** (order process / OC / PO PDF, follow-up and renewal, guided quoting, review + Superseded By, Insights, role + security matrix). 112 cases, IDs SQ-NOV-*. Rules, decisions (doc beats artifact), findings F-NOV-01..07 and the not-yet-run list: master file section 16. |
| [sq-nov-fulldata.spec.ts](sq-nov-fulldata.spec.ts) | **Full-data verification of the 3 Nov doc**: builds complete own parts, checks price / quote / OC / Insights numbers against independent expectations, renew and reorder at changed prices, archived parts, client issue, role + security cross-checks. 46 cases FD-A..FD-E. Results and findings F-NOV-04b..13: master file section 16.11. |
| [sq-ui.spec.ts](sq-ui.spec.ts) | List, New Quote dialog (all 9 bases), builder shell, Override / Add Charge / Clear / Delete dialogs, persistence, text and number consistency. |
| [sq-pricing-customer-ui.spec.ts](sq-pricing-customer-ui.spec.ts) | Pricing Rules screen and the customer-side pages (Get Quote / My Quotes / My Orders). |
| [sq-audit-log.spec.ts](sq-audit-log.spec.ts) | What the Audit Log records for quotes: override, pricing-rule change, and the activities that are **not** logged. |
| [sq-blocked-until-data.spec.ts](sq-blocked-until-data.spec.ts) | ~106 cases registered as named `test.fixme` (Standard basis, custom selection, duplicates, pricing calculations, issue/revision/PDF/notifications, integration, E2E) + `SQ-DATA-00`, the switch that goes red when test data exists. |
| `zz-explore-*.spec.ts`, `zz-probe-*.spec.ts`, `zz-restore-rule1.spec.ts`, `zz-cleanup-strays.spec.ts`, `zz-final-state.spec.ts` | Read-only exploration / one-off probes and repairs kept as evidence of what was observed (not regression). `zz-restore-rule1` and `zz-cleanup-strays` change data — read them before re-running. |

## Run

```bash
# whole module (regression)
npx playwright test spare_quotation_module/sq- --project=chromium --workers=1 --output=<scratch folder>
# one file
npx playwright test tests/spare_quotation_module/sq-quote-api.spec.ts --project=chromium --workers=1
# headed
HEADLESS=false npx playwright test tests/spare_quotation_module/sq-ui.spec.ts --project=chromium --workers=1 --headed
```

Use `--workers=1` (one shared login per file; the dev login is flaky when scripted). A full run is ~15 minutes.

Needs in `.env`: `USER_EMAIL/PASSWORD` (Super Admin). For role cases: `ENGINEER_*`, `PD_*`, `CLIENT_ADMIN_*`, `EXTERNAL_*`, `AFFILIATE_*` (specs skip a role that has no credentials). Optional: `SQ_PROJECT_ID / SQ_PROJECT_NUMBER / SQ_PROJECT_NAME` if the designated test project moves, `NOTIF_API_URL`.

### Guard flags (default OFF)

| Flag | Unlocks | Why guarded |
|---|---|---|
| `SQ_ALLOW_ISSUE=1` | cases that press **Generate Quotation** | sends an email with PDF to the client, notifies Super Admins, irreversible (only Withdrawn) — needs the user's go-ahead (Q-SQ-45) |
| `SQ_ALLOW_RULE_WRITES=1` | `SQ-AUD-50` (edits a pricing rule, restores it in `finally`) | pricing rules are shared configuration |

## Rules of thumb

- **Only project 2609-01 / SG_INSURE'S_AUTOMATION** is touched. Drafts are created by the script and deleted in `afterAll` (a customer-created draft can only be deleted by the customer's own session — Super Admin gets 403; the role spec handles it).
- **Never touch PQ0002** (existing TPS draft). Never send write probes to shared configuration (pricing rules) — see section 7 of the master file.
- Navigate with the sidebar only after login; `page.goto()` to an inner route drops the dev session. Clicking the menu entry of the page you are already on does not refetch — `openSpareQuotes()` bounces through the other page.
- `test.fail(true, 'F-SQ-xx …')` marks a **known defect**: the case passes while the defect exists and turns **red when the dev fixes it** — then delete the marker. `SQ-DATA-00` does the same for the missing test data.
- `annotations` of type `observed` record behaviour the client has not ruled on (open questions) — no verdict is invented.
- Emails are verified manually (no test inbox). Quote numbers and soft-deleted drafts cannot be cleaned up by the suite (F-SQ-08, Q-SQ-43).

## Update 2026-10-27 (later) — test data exists, parallel run, id rule

- **New spec:** [sq-data-flows.spec.ts](sq-data-flows.spec.ts) — Standard basis content and quantities per basis, pricing arithmetic, Minimum Order Fee boundaries, duplicates, quantity edge cases, and (guarded by `SQ_ALLOW_ISSUE=1`) Pending TPS Review, issue, expiry, immutability, revision and PDF. It relies on the seed in master file section 13 (QA spare parts S01035–S01039 on P12 / P21 / P22 of 2609-01).
- **Fast run:** `npx playwright test -c playwright.sq.config.ts "spare_quotation_module/sq-(quote-api|roles|ui|pricing|blocked|data-flows)"` (4 workers, one per file, ~4.5 min); run `sq-audit` **alone** afterwards. Totals: 238 passed (36 document a defect), 90 not run.
- **ID rule (F-SQ-21):** GET / charges / lines / clear / issue / pdf / revisions take the **revision** id in the path; DELETE / customize / restore take the **quote** id plus `?revisionId=`. `QuoteApi` handles it (`rid()`); raw `request` calls in specs must use `rid(id)`. The ids only differ after a corrective revision exists.
- **Issuing leaves undeletable quotes** (Pending TPS Review and Issued cannot be deleted) — keep `SQ_ALLOW_ISSUE` off unless you intend it.
- `zz-seed-*.spec.ts` build the QA master data / systems (they write); `zz-cleanup-strays.spec.ts` deletes this suite's leftover drafts (never PQ0002 or PQ0664–666).
