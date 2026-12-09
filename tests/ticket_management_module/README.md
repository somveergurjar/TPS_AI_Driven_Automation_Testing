# Ticket Management tests

New module (client scope doc 14 Oct 2026 + client comments 27 Nov 2026). Rules, open questions and every test case: [TICKET_MANAGEMENT_MASTER_TEST_CASES.md](TICKET_MANAGEMENT_MASTER_TEST_CASES.md). Scope copy: `user-stories/ticket-management/`. Bug card: `user-stories/bug-cards/ticket_management.md`.

## Scripts (one file per area, API and UI separate)

| File | Layer | Covers (case ids) | Roles |
|---|---|---|---|
| `ticket-create-api.spec.ts` | API | ID format, create defaults, validation, special characters, mass assignment (TKT-ID, TKT-CRE) | Super Admin |
| `ticket-visibility-api.spec.ts` | API | Internal / External, role visibility, internal notes, mention picker, counters, badges (TKT-INT, TKT-VIS, TKT-NAV-05/08) | SA, Engineer, Client Admin, External |
| `ticket-workflow-api.spec.ts` | API | close / reopen / automatic Awaiting Response, assignment, field edits, activity log (TKT-STA, TKT-ASG, TKT-DET) | SA, Engineer, Client Admin |
| `ticket-discussion-api.spec.ts` | API | comments, mentions, quote, reactions, edit/delete, bell notifications (TKT-CMT, TKT-NOT) | SA, Engineer, Client Admin |
| `ticket-attachments-api.spec.ts` | API | upload, view URL, dangerous types, ownership, client isolation, size (TKT-ATT) | SA, Client Admin |
| `ticket-settings-api.spec.ts` | API | categories CRUD rules, statuses fixed, non-admin refused (TKT-SET) | all four |
| `ticket-security-perf-api.spec.ts` | API | 401 on 19 endpoints, injection, verb tampering, flood, response times (TKT-SEC, TKT-PERF) | SA, Client Admin |
| `ticket-navigation-ui.spec.ts` | UI | sidebar by role, Dashboard My Tickets, Projects badge/strip, Tickets page, not-found (TKT-NAV) | SA, Engineer, Client Admin |
| `ticket-create-ui.spec.ts` | UI | Create pop-up, required fields, Internal only, create another, cancel, double click, XSS title, attachment (TKT-CRE, TKT-INT-01..03) | SA |
| `ticket-list-ui.spec.ts` | UI | open-first sort, search, filters, reset, Board, unread marker, saved filter, narrow windows (TKT-LST) | SA, Engineer |
| `ticket-detail-ui.spec.ts` | UI | detail, status change, Reactivate with reason, comment, edit, reply quote, reaction, mention, delete, XSS render, internal note, title edit (TKT-DET, TKT-STA, TKT-CMT) | SA |
| `ticket-settings-ui.spec.ts` | UI | Ticket Settings page, add / rename / discard / validation / in-use delete (TKT-SET) | SA |
| `ticket-layout-ui.spec.ts` | UI | discussion width, draggable divider, remembered per user (TKT-LAY) | SA, Engineer |
| `ticket-client-ui.spec.ts` | UI | what a client sees: no Internal option / label / tickets / notes (TKT-INT) | Client Admin |
| `ticket-gaps-api.spec.ts` | API | numbering across projects, title limits, create status, client assigns TPS user, client-assigned External ticket, internal-note attachment + bell, case of the code, comment on closed ticket, reassign effects, file names, SA edits others, status-change bell, bell paging, IDOR, PATCH mass assignment, detail with 100 comments (TKT-ID-06, CRE-06/09/12/13, VIS-04, INT-19/20, DET-11, STA-10, ASG-05/06, ATT-08/09, CMT-18, NOT-07/11, SEC-03/07, PERF-03) | SA, Engineer, Client Admin |
| `ticket-gaps-ui.spec.ts` | UI | description / comment rendering (list, table, link, bold, code, colour), mention picker narrow + Esc, assignee list, attachment remove before create, dates, Tickets page / bell timings (TKT-CRE-16, CMT-07/19/23, ASG-08, ATT-14, LST-16, AUD-09, PERF-05/06, NOT-12) | SA |
| `ticket-gaps2-api.spec.ts` | API | staging 07 Dec ★ cases: close/reactivate matrix + status after reactivate, unassign notice, editedAt, 15-min edit window on the server (`TKT_WAIT_EDIT=1`), bell counters vs unread-total, 429 on polling, event matrix, open questions, STEP upload, central Audit Log (TKT-STA-13/14, ASG-09, CMT-24/25, NOT-14/17/18, OQ-01/02/04/05/07, ATT-17, AUD-10/11) | SA, Plant Owner (else Client Admin) |
| `ticket-gaps2-ui.spec.ts` | UI | staging 07 Dec ★ cases: header, active menu, tab count, client menu, Create pop-up defaults/case, chips vs API, filter dismiss, search ×, assignee filter, preview names, description edit visible, Details panel, closed composer, reactivate/close dialogs, edit countdown, (edited), message date, native confirm, reaction latency, in-ticket search, blank lines, Image prompt, stuck upload, avatars, 11 files, duplicate file, DXF/PDF preview, Files tab, notifications read on open, widths (TKT-NAV-15..18, CRE-26..28, LST-17..22, DET-12..15, STA-14..17, CMT-24..35, ATT-16/18..22, NOT-13/15/16, LAY-06/07/09) | SA, Plant Owner (else Client Admin) |
| `ticket-audit-ui.spec.ts` | Audit | activity log rows, platform Audit Log for tickets and settings (TKT-AUD) | SA |
| `ticket-dashboard-integration-ui.spec.ts` | UI vs API | Dashboard My Tickets for every role: cards, tabs, Reply, View all, project icons, Updates, live updates (TKT-DSH) | SA, Engineer, Client Admin, External |
| `ticket-url-access-security.spec.ts` | API + UI | ticket URL access: unassigned member, true non-member, anonymous, tampering, no code-guessing oracle (TKT-URL-01..10) | SA, Engineer, 9 other roles |
| `ticket-overlap-ui.spec.ts` | UI | overlapping / cut-off text in the ticket header, comment Delete (TKT-LAY-05, TKT-CMT-16) | SA, Engineer |
| `helpers.ts` | shared | cached sessions, findings recorder, create/pop-up helpers | |
| `zz-*.spec.ts` | probes | local only, untagged | |

Tags: `@regression` on everything, `@smoke` on the critical ones, `@ticket_management`. `npm run suite -- smoke tkt` / `npm run suite -- regression tkt`.

## How a run reports
A failed check is a **finding**: it prints `RESULT | FAIL | <case> | <what>`, is attached to the test as an annotation, and the file keeps going. The last test of each file (`TKT-ZZ findings`) fails when any finding exists, so a clean file means no open findings.

## Logins are cached
`helpers.ts` keeps API tokens and browser state in the OS temp folder (`TKT_CACHE` to change it) and reuses them while they are still valid, so only the first file pays the 1-3 minute dev login. Delete that folder to force fresh logins.

## Run
```
SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-create-api.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
SHD=<tmp> npx playwright test tests/ticket_management_module --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
```
Always `--workers=1` (shared project, shared logins).

## Running on staging
Set `BASE_URL`, `API_URL`, `TEST_PROJECT_ID/_NUMBER/_NAME`, `USER_EMAIL/_PASSWORD` (Super Admin) and `PLANT_OWNER_EMAIL/_PASSWORD` in the shell (not in the repo), a separate `TKT_CACHE` folder, and `TKT_REALISTIC=1` so the gaps2 specs create plant-style tickets instead of "QA TKT ..." on a shared project.

## Data left behind
Every ticket is titled `QA TKT <run id> ...`. There is **no ticket delete endpoint**, so tickets stay on 2609-01 (each run closes its own). A full run creates about 80 tickets, so the project list grows; ask dev for a clean-up job or a delete endpoint. Settings tests only touch categories named `QA TKT ...` and remove them.
