# Ticket Management — bug cards

Module: tickets, comments, attachments, Ticket Settings, ticket bell. Cases: `tests/ticket_management_module/TICKET_MANAGEMENT_MASTER_TEST_CASES.md`. Scripts: `tests/ticket_management_module/README.md`. Re-run commands: `tests/TASK_REGISTRY.md`.

### BC-TKT-001: Full API + UI pass on the new Ticket module (all roles, project 2609-01)
**Task / source:** user request 27 Nov 2026 (client PDF 14 Oct + client comments 27 Nov)
**Where:** dev API `/api/tickets/*`, `/api/ticket-settings/*`, UI Tickets pages, Ticket Settings, Dashboard; project 2609-01; roles Super Admin, Engineer, Client Admin, External
**Status:** Partially fixed. Core flows work, 20+ findings open (as of 2026-11-27, table below)
**Re-run:** every file in `tests/ticket_management_module/ticket-*-api.spec.ts` and `ticket-*-ui.spec.ts` (see README; always `--workers=1`)
**History:** 2026-11-27 | first full run, 7 API files + 8 UI files | Claude | API files all run; each ends with the findings summary test red while findings exist. UI files iterated until selectors were right; last runs: create 9/10, detail 12/13, client 6/7, nav 9/10 (rest are the findings tests)
**History:** 2026-11-30 | full UAT re-run, 19 files | Claude | PARTIALLY FIXED. 159 passed, 18 red, 5 not run. No F-TKT finding fixed, no new one. 16 red = TKT-ZZ findings tests. 2 run problems: ATT-06/13 15 MB upload timed out at the 10 s test limit (limit unverified); settings-ui TKT-SET-04 rename input selector not found (SET-04 rename, SET-05, SET-06 UI not executed). Follow-up: raise upload timeout, fix selector.
**Test data left:** about 170 tickets `QA TKT <run> ...` on 2609-01 (no delete endpoint; closed at end of runs). Ticket category `<img src=x onerror=alert(1)>` (id 9) from an early run may still be in Ticket Settings: delete by hand. A stray `QA TKT ... cat` category may also remain.

## Findings (open)

| Id | Finding | Evidence (API / UI) | Severity |
|---|---|---|---|
| F-TKT-01 | Ticket ID has 3 digits (`2609-01-T003`); client agreed `T0001` | create response and pop-up show T003 | Medium |
| F-TKT-02 | Project stage at creation (Quotation / Project) is not returned on the ticket | detail JSON has no stage field | Medium (may be stored, not exposed) |
| F-TKT-03 | Due date `0001-01-01` returns **500** `TICKETS_ERROR`; `9999-12-31` accepted | POST create | Medium |
| F-TKT-04 | Hostile HTML is stored as sent (`<script>`, `onerror=`, `javascript:`) in description, comments and description PUT. In the browser the script does NOT run (`window.__xss` stays 0), but a raw `<img src=x>` is rendered in the discussion/description | API detail body; UI detail check | High (defence relies on the browser, not on the server) |
| F-TKT-05 | PATCH `title` returns 204 but the title does not change; empty title accepted (204); due date cannot be cleared with `null`; UI header title is not editable | API + UI | Medium |
| F-TKT-06 | Reopen works with body key `reasonHtml` (earlier "blocked" note withdrawn). Reason is required (400 without). | POST /reopen | Info |
| F-TKT-07 | Quote of a non-existing comment id, or of a comment of another ticket, is accepted (200) | POST comments | Low |
| F-TKT-08 | A client can quote an internal-note comment id (200). The note text is not shown to the client | POST comments as client | High (leak path) |
| F-TKT-09 | Assignment and @mention create **no entry** in the target's ticket updates (`/api/tickets/my/updates` only holds drawing reminders) and the unread count does not rise (tested with the correct field `mentionUserIds`) | engineer bell after assign + mention | High |
| F-TKT-10 | Mention of a non-existing user id accepted (200) | POST comments | Low |
| F-TKT-11 | Category name `<img src=x onerror=alert(1)>` was accepted once (204); later runs answered 400. Rendered as text in Ticket Settings | PUT categories | Medium |
| F-TKT-12 | Uploads: `.bin` refused as file type; path-like names `..%2f..%2fx.txt` and `..\..\x.txt` accepted; empty file refused | attachments run | Low |
| F-TKT-13 | `GET next-code` works for client users and reveals the number of internal tickets | next-code as Client Admin | Low |
| F-TKT-14 | A client asking `members?visibility=internal` receives the TPS staff list (14 TPS names) | members endpoint | Medium (staff names to clients) |
| F-TKT-15 | List is not "open first": closed tickets precede open ones inside a category group (sorted by ID); the client was told active/pending sit on top | list UI | Medium |
| F-TKT-16 | No way to save a personal default filter (client-agreed 14 Oct) | list UI | Medium |
| F-TKT-17 | Default discussion width is 48% of the page (equal to the left panel); the client wants it as the main focus. Divider is draggable and remembered | layout UI | Low |
| F-TKT-18 | No internal-note control on External tickets for TPS staff in the composer, although the API supports `isInternalNote` | detail UI | Medium |
| F-TKT-19 | Ticket events (create, status, assignee, comments) are in the per-ticket Activity Log and in Admin > Audit Log; **Ticket Settings changes are not in the Audit Log** | audit UI | Medium |
| F-TKT-20 | Create pop-up: after "Create another ticket" the title is not cleared; a double click on Create Ticket creates more than one request/ticket (needs manual confirm) | create UI | Medium (verify by hand) |
| F-TKT-21 | Ticket icon on a Project row shows the count ("7 open tickets") but the expanded project has no Tickets strip (open / waiting / overdue / Open tickets / New Ticket) as in the prototype | projects UI | Low |
| F-TKT-22 | Not confirmed yet (check by hand): mention picker did not open in the test; deleted comment tombstone text not found; My Tickets panel not found for Client Admin; Settings rename flow | detail / client / settings UI | To verify |

## Added 27 Nov 2026 (Dashboard integration + manual re-check) — report: https://claude.ai/artifact/W7PFTQRqZecjzKBvD2WrXq

| Id | Finding | Evidence | Severity |
|---|---|---|---|
| F-TKT-23 (D-01) | Dashboard My Tickets: "View all" and "Open all tickets" stay on /dashboard (tooltip: All Tickets page prototype to follow) | SA + Engineer | High |
| F-TKT-24 (D-02) | Dashboard project-row ticket icon shows the right count and amber, but a click opens /projects, not the project Tickets page (Client Admin gets the right page) | SA + Engineer | High |
| F-TKT-25 (D-03) | My Tickets > Updates (23 / 77 unread) is the general notification feed (quotes, drawings), equal to the bell count; ticket events never appear; SA unread 23 to 23 after Engineer replied on SA ticket | API /my/updates 0 of 20 mention a ticket | High |
| F-TKT-26 (D-04) | Ticket header: no minimum width for the left panel. Reporter name overlaps CREATED, values cut (IN PR / TECH / MEDIU), assignee blank. Engineer default layout is clean at 1920/1440/1280/1024 | overlap spec | High |
| F-TKT-27 (D-05) | Client Admin / External have no Dashboard and no My Tickets panel; waiting tickets only show as an amber badge on the project icon. Decision needed | client dashboard | Medium |

Withdrawn after re-test: F-TKT-20 (double click creates 1 ticket; Create another clears the title), F-TKT-22 (mention picker works; Delete works with a native browser confirm), F-TKT-18 (the internal-note checkbox exists on External tickets). F-TKT-17 stays (48% default width).

Dashboard checks that pass: counters, tab counts, waiting row, Reply target, assigned list, icon counts and amber, bell badge, live updates after close and reply (spec ticket-dashboard-integration-ui.spec.ts).

## Added 27 Nov 2026 (gap-closing specs `ticket-gaps-api` and `ticket-gaps-ui`)

Scripted every master-doc case that had no assertion: 21 cases (13 API + 8 UI). 18 clean, 3 record findings (ASG-02, NOT-07, ASG-08); each file's last test (TKT-ZZ) is red while findings exist.

| Id | Finding | Evidence | Severity |
|---|---|---|---|
| F-TKT-28 (ASG-08) | Create pop-up assignee list shows no "Me" tag on the current user (row is just `SG SG_USER_ADMIN G`); master doc expects the prototype "Me" tag | UI, 14 options listed, all project members | Low |
| extends F-TKT-25 (ASG-02) | Reassigning with PATCH `assigneeUserId` gives the new assignee **no** entry in `/api/tickets/my/updates` (only 0 entries for that ticket after 3 s) | API as Engineer | High (same root cause) |
| extends F-TKT-25 (NOT-07) | Closing a ticket produces no bell entry for the other party, in either direction (assignee closes to reporter; reporter closes to assignee) | API as SA + Engineer | High (same root cause) |
| extends F-TKT-01 (ID-06) | Other project 2603-01 next code is `2603-01-T001`, 3 digits. Numbering is per project, which is correct | GET `/next-code` (read only) | Medium |

Passing (new): per-project sequence; 1000 and 10000 char titles never 500; unknown status and unknown project refused on create; client-assigned External ticket visible to that client with the internal note hidden; internal-note attachment hidden and its view URL refused for the client, no bell entry; lower-case code never 500; comment on a closed ticket does not reopen it; same-user reassign adds no log row; same / unicode / 300-char file names never 500; paging by `lastId` without duplicates; PATCH mass assignment ignored; detail with 100 comments + 10 attachments 0.6 s; description list / table / link render; comment table, bold, italic, list, code, colour render; mention picker narrows and Esc closes; attachment remove before create; no written-out dates in other than dd/mm/yyyy (dates are shown relative, due date is a native date control); first row 2.1 s, bell 135 ms.

**Not exercised:** SEC-03 IDOR across projects. The Client Admin account has no project other than 2609-01 whose list it is refused, so the script found 0 foreign projects to attack and asserted nothing. It needs a second client account that lacks access to 2609-01 (or an External with no project), then it runs unchanged.

Open questions recorded, not asserted: closed / automatic status on create, client assigns a TPS user, comment on closed ticket (Q3), SA edits others' comments (Q9).

## Working as designed (verified)
401 without a token on 19 endpoints; clients never see Internal tickets (list, detail, comments, attachments, same 404 as a non-existing ticket); the Internal flag cannot be switched afterwards; client-created tickets are External; clients cannot see internal notes; a client sees an External ticket **only when assigned** (matches the 27 Nov rule "others only if assigned"); status Awaiting Response is automatic (assignment, and when someone else comments) and clears on the assignee's reply; it cannot be set by hand; reopen needs a reason and is logged; categories in use cannot be deleted (409); duplicate / empty / 200-char category names refused; non-admin PUT on settings refused; DELETE and PUT on a ticket answer 405; edit/delete of other users' comments refused; 15-minute edit note shown on own comments; Ticket Settings only for Super Admin; Create pop-up has Internal only ticked by default, not offered to clients; response times under 0.5 s (list p95 about 400 ms).

## 28 Nov 2026: role-wise defect report with steps + evidence (v2 of https://claude.ai/artifact/W7PFTQRqZecjzKBvD2WrXq)

Re-captured screenshots/API evidence with `tests/ticket_management_module/zz-evidence-defects*.spec.ts` (local probes, writes only on QA TKT tickets). Report numbering: D-01..D-13 (browser) and X-01..X-04 (API only), role matrix per defect.

**Corrections to earlier findings**
- F-TKT-28 (no "Me" tag): WITHDRAWN. The "ME" tag is shown beside the Assignee box in the Create pop-up (SA + Client Admin).
- F-TKT-21 (no Tickets strip in expanded project): WITHDRAWN. Strip exists ("TICKETS 7 OPEN", Open tickets, New Ticket).
- F-TKT-12 path-like file name: not a defect, stored as `.._2f.._2fx.txt` (neutralised).
- F-TKT-19 part "Ticket Settings not in Audit Log": NOT CONFIRMED. Audit Log Module filter "tick" and Section filter "categ" returned no rows but the filter may need exact values. Check by hand.

**New evidence**
- F-TKT-14 also visible in the UI: Client Admin Create pop-up Assignee list shows TPS names; members endpoint (internal) returns 27, 14 TPS.
- F-TKT-09/25: Engineer bell after assign + @mention on 2609-01-T215 shows only drawing reminders; unread 77 before and after; `/my/updates` has no ticket entry.
- F-TKT-15: Bug group in the list: T082 Closed, T137..T163 In Progress, T174 Closed, T175 In Progress (mixed).
- F-TKT-13: next-code as Client Admin returns 2609-01-T215 (counts Internal tickets).
- Test data left: tickets 2609-01-T212..T216 (QA TKT titles).


### BC-TKT-002: Ticket URL in the header / address bar, access by URL (Engineer view, then outsiders)
**Task / source:** user request 30 Nov 2026 (screenshot: Volvo TPS Engineer on /projects/43/tickets/2609-01-T001?number=2609-01&name=SG_INSURE'S_AUTOMATION, "Loading ticket...")
**Where:** UI route /projects/{id}/tickets/{code}?number=&name=, API /api/tickets/{code}, /api/tickets/projects/{id}/*; dev
**Status:** Fixed / no security defect. A URL carries only project id, ticket code, project number and project name: not a secret. Access is decided by the server.
**Re-run:** `tests/ticket_management_module/ticket-url-access-security.spec.ts` (11 tests, run command in TASK_REGISTRY)
**History:** 2026-11-30 | first run, 11/11 passed, 0 findings | Claude | roles: Super Admin (creates), Engineer, Client Admin, External, Workshop, EPC, Partner, Global Agent, Expert, Installation, Plant Owner, anonymous
**Results:**
- Member of the project but not assigned (Client Admin, External, Workshop, EPC, Partner, Global Agent, Expert, Installation, Plant Owner): GET / PATCH / comment on someone else's ticket = 404 for Internal and External; browser shows "TICKET NOT FOUND"; project list returns 200 without that ticket.
- True non-member (project 2603-01, ticket 2603-01-T002 created by the script): ticket, list, members, next-code, comment, patch and create all 404 for 8 roles.
- Anonymous: URL redirects to /login, no data. Existing and non-existing codes both answer 404 (no code-guessing oracle). Error bodies carry no stack/SQL.
- URL tampering as Super Admin: "<img onerror>" and "<script>" in ?name= did not execute. Lower-case code works.
**Observations (not asserted, low):** page header/breadcrumb take project number and name from the query string (a hand-edited URL shows a fake name; wrong project id 1 or wrong number with a valid code still opens the ticket, since the code decides). Engineer first load of a ticket showed "Loading ticket..." for several seconds (screenshot), the page then loaded on retest.
**Test data left:** tickets 2609-01-T216..T229 and 2603-01-T001/T002 (QA TKT titles, closed). No delete endpoint.

**History:** 2026-11-30 | URL-11 added after user screenshot (Client Admin, /projects/1/tickets, Create dialog opens) | Claude | clientAdmin belongs to projects 24, 43. Of 32 foreign projects 0 returned ticket data; POST create on 6 of them refused; a body projectId pointing at another project was ignored (ticket stayed 2609-01); PATCH projectId=204 but ticket unchanged. Browser: Create dialog opens on project 1 and shows the project name from the URL, but members / next-code / lastTick answer 404 so no assignee can be chosen and the form never posts. UI submit with a valid assignee could not be driven (no members). No ticket landed in project 1.
**Valid low finding (BC-TKT-002 / UI):** the Create dialog and New Ticket button are offered on a project the user does not belong to (misleading, server refuses).

### BC-TKT-003: Staging exploratory run + QA manual list (project 2612-01 MRI INSURE)
**Task / source:** user requests 07 Dec 2026 (ticket functionality, attachments, closed/reactivated tickets, bell, audit; QA's 13 manual findings with screenshots)
**Where:** staging.liveaccess.ai, project 2612-01 (id 26), tickets 2612-01-T001..T003; roles Plant Owner, Super Admin
**Status:** Not Fixed (as of 2026-12-07). 61 findings open, to be fixed later
**Steps / evidence:** full list with steps, expected/actual and circled screenshots: `Ticket_Management_Issues.md` (workspace root, sections I, A–H) and artifact https://claude.ai/artifact/FJiusK1n9te9k6wJuuQ3ir
**Key items:** ticket module absent from the central Audit Log (0 of 88 entries); opening a ticket doesn't mark its notifications read; messages accepted on Closed tickets; Plant Owner can Reactivate but not Close; Filter pop-up doesn't close on outside click; native confirm() for delete; no date/time/timezone on messages; client description edit invisible to admin; open questions only via @mention
**QA manual list verdicts:** 10 valid, I4 reactions not reproduced (0.45 s), I5 counts correct (label issue), I10 not a bug (reporter stays a participant)
**History:** 2026-12-07 | Plant Owner suspended during an open ticket, then reactivated (manual probe) | Claude | client signed out at once, can't log in, not assignable or mentionable; Super Admin sees no Suspended marker, online dot stays green, replies post with no warning, their notifications are lost after reactivation (K1-K7). Account restored: ACTIVE, 29 tickets, access kept. Cases TKT-VIS-11..15 added
**Re-run:** `tests/ticket_management_module/ticket-gaps2-api.spec.ts` and `ticket-gaps2-ui.spec.ts` (staging env vars in the module README). New cases added to the master doc as ★ rows (TKT-NAV-15..18, CRE-26..28, LST-17..22, DET-12..15, STA-13..17, ASG-09, CMT-24..35, ATT-16..22, NOT-13..18, LAY-06..09, AUD-10..12, OQ-01..07)
**History:** 2026-12-07 | exploratory + manual-list verification | Claude | 61 findings, artifact published
**History:** 2026-12-07 | scripted ★ cases on staging: gaps2-api 8/9 + ZZ red, gaps2-ui 18/19 + ZZ red | Claude | NOT FIXED. Corrections: B2 withdrawn (Plant Owner can close), A4/A11/A6 not reproduced, message edits show "· edited". New: open question not cleared by the mentioned user's reply (OQ-02), unread-total 429 after 6-8 polls (NOT-18)
**Test data left:** staging 2612-01-T001 (title has garbled "Â€“" from a test-script encoding error; 11 assignees removed at 06:51 UTC), T002 (closed then reactivated), T003. No delete endpoint
