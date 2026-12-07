# Ticket Management — Master Rules, Open Questions and Test Cases (Web)

Last updated: 2026-11-27 · Scope: **Web portal** · Environment: dev (`https://dev.liveaccess.ai`), API `tps-api-development-…azurewebsites.net` · Test project: **2609-01** (`ENV.testProject`)

Single place for ticket rules, decisions, open questions, test cases and results. Change it **first** when a rule changes, then update the scripts (see [README.md](README.md)).

---

## 1. Sources

| # | Source | What it gives |
|---|---|---|
| S1 | "TPS Ticket Management: Flow & Scope for Confirmation" PDF (Akash Kathiriya, 14 Oct 2026) | Scope, roles, 7 prototype screens, ticket fields, discussion rules, notification rules. Local copy: `user-stories/ticket-management/TPS_Ticket_Management_Flow_and_Scope.md` |
| S2 | Reviewer/dev comment threads on S1 (Claus Siegaard 14 Oct, Ju Lin 15 Oct, Akash replies) | Saved filter, project stage on ticket, re-open, attachment view mode, tables in comments, Azure Blob, platform notifications + mute, T0001, read receipts, email-thread (deferred) |
| S3 | Client comments pasted 27 Nov 2026 (the "latest client comments") | Draggable discussion/sidebar layout remembered per user; only **In progress / Closed** + **automatic Awaiting Response**; **Internal only** checkbox (default checked), External tickets visible to client, internal notes inside external ticket, no internal→external switch; **reopen**; platform web notifications inside the ticket system (info only); **TPS sees all tickets, others only when assigned**; future: topic before title |
| S4 | Live dev build, probed 27 Nov 2026 (bundle + API) | Real endpoints, 3 statuses, 7 categories, 15-minute edit window, `isInternal`, `isInternalNote`, `waitingOn`, `statusIsClosed`, `isAwaitingResponse` |

## 2. Rules the tests assert (confirmed unless marked)

| ID | Rule | Source |
|---|---|---|
| R1 | Tickets belong to one **project** (not a P&ID or revision). | S1 |
| R2 | Ticket ID = `<project number>-T<running number>`, automatic, not editable. **Client asked for more digits; dev answered "start from T0001" (4 digits)**. Assert `^<project>-T\d{4,}$` and flag a 3-digit ID as a defect against S2. Running number is per project and never reused. | S1, S2 |
| R3 | Required: **Title**, **Category**. Optional: Status, Priority (Low/Medium/High/Urgent, default Medium), Due date, Description, Attachments. Assignee defaults to the creator. | S1 |
| R4 | Statuses are configurable. S3 says two main statuses (**In Progress**, **Closed**) plus **Awaiting Response**, set **automatically** by the system. Build has exactly these three (Awaiting Response `isAutomatic=true`). S1's older list (To Do, Answered) is **superseded**. A new ticket starts as **In Progress** (S1 said To Do). | S1, S3, S4 |
| R5 | "Awaiting Response" is set by the system when a ticket is assigned and the assignee has not responded. **Exact trigger not specified, see Q1.** | S3 |
| R6 | A closed ticket can be **re-opened** at any time; the activity log records Closed → Open. | S2, S3 |
| R7 | **Internal only** checkbox on create (internal users only): checked = default = internal; unchecked = external. External users **never see** the option and their tickets are always External. Internal → External change is **impossible**. Ticket list and header carry a visibility label (Internal / External). | S3 |
| R8 | In an External ticket the internal team can post **internal notes** hidden from client users. | S3 (client asked "let me know what you think") |
| R9 | `@` mention: only project members; for Internal tickets internal users only; for External tickets clients/externals are selectable too. | S1, S3 |
| R10 | Comment: reply with quote, reactions, "(edited)", edit/delete own comment within **15 minutes**; deleted comment leaves "This message was deleted". | S1, S4 |
| R11 | Multiple attachments per ticket and per comment, stored in Azure Blob; **view/preview mode** (no download needed for snips). | S1, S2 |
| R12 | Visibility: **all tickets and history are visible to TPS users** even when not assigned. **Other users see a ticket only if assigned to it** (S3). Conflicts with S1 "people see the tickets of the projects they belong to", see Q2. | S3 |
| R13 | Activity log: who changed status/assignee/other fields and when; includes Closed → Open. | S1, S2 |
| R14 | Project stage (Quotation vs Project) at creation is stored on the ticket. | S2 |
| R15 | Ticket Settings (statuses, categories): Administrator (Super Admin) adds, renames, reorders (drag), deletes. Applies to all projects. | S1 |
| R16 | Notifications bell: unread count, tabs All / Mentions / Assigned to me, blue dot, Mark all as read, click opens the ticket. Platform events (e.g. client approved drawing) also appear, information only. Mute/enable in profile. | S1, S2, S3 |
| R17 | Email if a mentioned user leaves the message unread for **2 hours**. | S1 |
| R18 | Filters (status, category, assignee, priority) + search; **active/pending shown first**; user can **save own default filter**. | S2 |
| R19 | Discussion board gets more width; divider between sidebar and board is draggable; layout remembered per user. | S3 |
| R20 | Ticket icon + count badge beside each project (amber when something waits on me); Projects page strip with open / waiting / overdue; Dashboard "My Tickets" with Assigned-to-me and Waiting-for-me counters and Reply button. | S1 |

## 3. Open questions (to the client / dev)

| # | Question | Why it matters |
|---|---|---|
| Q1 | What exactly triggers **Awaiting Response**? Assigned and assignee has not commented for N hours? On assignment immediately? What clears it (any comment by assignee, or by anyone)? | R5 cannot be asserted without it |
| Q2 | S1 says access follows the project; S3 says non-TPS see a ticket **only if assigned**. Which wins for an **External ticket** on a project the client user belongs to but is not assigned to? Can the client user see the other external tickets of their project? | Drives the whole role matrix |
| Q3 | Who can **close** and who can **reopen**: assignee only, creator, any TPS user, client? | Permission tests |
| Q4 | Are internal notes (R8) approved? Who can post them (all TPS users?) and can the client ever learn a note exists (count, "N hidden")? | Leak test |
| Q5 | After a ticket's **assignee is reassigned to a client user**, does an Internal ticket stay invisible to them? (Internal tickets must not be assignable to clients.) | Leak test |
| Q6 | Client creates a ticket on a project at **Quotation stage**: allowed? | R14 |
| Q7 | Max attachment size and allowed types? Virus/extension block? | Negative upload tests |
| Q8 | Can a ticket or comment be **deleted** by anyone (ticket delete)? Dev has no ticket delete endpoint. | Test data cannot be removed |
| Q9 | Should the 15-minute edit window apply to Super Admin too? | R10 |
| Q10 | Due date in the past: allowed? Overdue rule for the "overdue" count? | Edge |

## 4. Roles and accounts

| Role | `ENV.roles` key | Expected ticket rights |
|---|---|---|
| Super Admin | `superAdmin` | Everything incl. Ticket Settings |
| TPS Engineer (Project Engineer on 2609-01) | `engineer` | Create/comment/assign/close; sees all tickets; **no** Ticket Settings |
| Project Director | `pd` | Same as Engineer (confirm) |
| Client Admin | `clientAdmin` | External tickets only, no Internal option, only where allowed (Client Admin account sees 2607-04 not 2609-01, see memory) |
| External user / Affiliate / EPC / Installation / Workshop / Global Agent / Partner / Expert | `external`, `affiliate`, `epc`, … | External tickets only when assigned (R12) |
| Anonymous | none | 401 on every endpoint |

## 5. Test cases

Legend: **P** priority 1 high … 3 low · **T** type: F functional, N negative, E edge, API, SEC, UI, PERF, AUD · **A** automation: `api` = `ticket-api.spec.ts`, `ui` = `ticket-ui.spec.ts`, `man` = manual, `def` = not testable yet.

### 5.1 Navigation and visibility (NAV)

| ID | P | T | Role | Case | Expected | A |
|---|---|---|---|---|---|---|
| TKT-NAV-01 | 1 | UI | SA | Sidebar ADMIN group | "Ticket Settings" entry present | ui |
| TKT-NAV-02 | 1 | SEC | Engineer, PD | Sidebar | "Ticket Settings" **not** shown | ui |
| TKT-NAV-03 | 1 | SEC | Engineer | Open `/ticket-settings` by URL | Redirect or access denied, no data editable | ui |
| TKT-NAV-04 | 1 | UI | SA | Dashboard | "My Tickets" panel with Assigned-to-me and Waiting-for-me counters | ui |
| TKT-NAV-05 | 2 | F | any | Counters equal API `/api/tickets/my/summary` | Equal | api |
| TKT-NAV-06 | 2 | UI | any | Waiting ticket row | ID, project, who waits, how long, Reply opens the ticket | man |
| TKT-NAV-07 | 1 | UI | SA | Projects list | Ticket icon + count per project; amber when waiting on me | ui |
| TKT-NAV-08 | 2 | F | SA | Count badge = open tickets of the project (API) | Equal; closed excluded | api |
| TKT-NAV-09 | 2 | UI | SA | Expanded project | Tickets strip: open, waiting, overdue, Open tickets, New Ticket | ui |
| TKT-NAV-10 | 2 | UI | SA | Systems list in expanded project | Unchanged, no ticket info | man |
| TKT-NAV-11 | 1 | UI | SA | Open tickets | Project Tickets page, breadcrumb Projects / 2609-01 / Tickets | ui |
| TKT-NAV-12 | 2 | UI | SA | All Tickets page (cross-project) | Shows only tickets the user may see (prototype not yet shared) | def |
| TKT-NAV-13 | 3 | UI | any | Header back arrow from detail | Returns to the list, filters kept | man |
| TKT-NAV-14 | 2 | E | SA | Direct URL `/projects/<id>/tickets/<code>` of a non-existing code | Not-found state, no crash | ui |

### 5.2 Ticket ID (ID)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-ID-01 | 1 | F | Create first ticket on a project | `<project>-T0001` format (≥4 digits) | api |
| TKT-ID-02 | 1 | F | Create two tickets | Numbers increase by 1, no gaps, no reuse | api |
| TKT-ID-03 | 1 | N | Send `ticketCode` / `id` in the create body | Ignored; server number used | api |
| TKT-ID-04 | 2 | N | PATCH `ticketCode` | Ignored or 400, code unchanged | api |
| TKT-ID-05 | 2 | E | Create 5 tickets in parallel | 5 distinct IDs, no duplicate, no 500 | api |
| TKT-ID-06 | 2 | F | Separate projects number independently | Each project has its own sequence | api |
| TKT-ID-07 | 3 | F | `next-code` preview equals the created code | Equal (when nobody else creates) | api |
| TKT-ID-08 | 2 | UI | Create dialog shows the ID read-only | Not editable | ui |

### 5.3 Create ticket (CRE)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-CRE-01 | 1 | F | Title + category only | Created, status In Progress, priority Medium, assignee = creator, reporter = creator | api |
| TKT-CRE-02 | 1 | F | All fields (title, category, status, priority, due date, assignee, description, isInternal) | Saved exactly; detail returns the same | api |
| TKT-CRE-03 | 1 | N | Empty title | 400, message names Title | api |
| TKT-CRE-04 | 1 | N | Whitespace-only title | 400 | api |
| TKT-CRE-05 | 1 | N | No category / `categoryId` 0 / unknown id | 400 (never 500) | api |
| TKT-CRE-06 | 2 | N | Title 1000 chars / 10 000 chars | Limit enforced (400) or stored without 500; UI truncates sensibly | api |
| TKT-CRE-07 | 2 | E | Title with unicode, emoji, quotes, `<script>`, `'; DROP` | Stored as text, rendered escaped, no script runs | api |
| TKT-CRE-08 | 2 | N | Invalid priority ("Critical", 9, null) | 400 | api |
| TKT-CRE-09 | 2 | N | Invalid `statusId` (unknown, a closed status on create?) | 400 or documented behaviour | api |
| TKT-CRE-10 | 2 | N | Due date: bad format, 0001-01-01, 9999-12-31, past date | 400 for bad format; past date see Q10 | api |
| TKT-CRE-11 | 1 | N | Assignee not a project member / unknown id / suspended user | 400 | api |
| TKT-CRE-12 | 1 | SEC | Client user assigns to a TPS user not on the ticket's audience | Rule R12, no leak | api |
| TKT-CRE-13 | 2 | N | Project id unknown / not accessible | 404 / 403, no ticket created | api |
| TKT-CRE-14 | 2 | N | Description HTML with `<script>`, `onerror=`, `javascript:` link | Sanitised on save or on render | api |
| TKT-CRE-15 | 2 | E | Description 1 MB | Rejected cleanly or saved, no 500 | api |
| TKT-CRE-16 | 2 | F | Description with list, table, link, image | Stored and rendered | ui |
| TKT-CRE-17 | 2 | UI | Required markers on Title and Category, error under field, focus on first error | As spec | ui |
| TKT-CRE-18 | 2 | UI | "Create another ticket" keeps the pop-up open and clears title/description, keeps category | Per prototype | ui |
| TKT-CRE-19 | 2 | UI | Cancel / X / Esc with typed data | Closes without creating; (ask-to-discard optional) | ui |
| TKT-CRE-20 | 2 | UI | Double-click Create Ticket | Exactly one ticket | ui |
| TKT-CRE-21 | 1 | F | Project stage stored (Quotation vs Project) | `projectStage` (or equivalent) on the ticket detail | api |
| TKT-CRE-22 | 2 | F | Create with attachment in the same pop-up | Ticket created, files attached, listed on detail | ui |
| TKT-CRE-23 | 3 | UI | Attachment upload fails after create | Message "TKT created, but its files could not be attached" and ticket exists | man |
| TKT-CRE-24 | 1 | SEC | Create without token / expired token | 401 | api |
| TKT-CRE-25 | 2 | SEC | Mass assignment: send `reporterUserId`, `createdAt`, `statusIsClosed`, `isAwaitingResponse` | Ignored | api |

### 5.4 Internal / External (INT)

| ID | P | T | Role | Case | Expected | A |
|---|---|---|---|---|---|---|
| TKT-INT-01 | 1 | F | SA / Engineer | Create dialog shows "Internal only", **checked by default** | Present, checked | ui |
| TKT-INT-02 | 1 | F | SA | Create with checked | `isInternal=true`; label Internal in list and header | api+ui |
| TKT-INT-03 | 1 | F | SA | Create with unchecked | `isInternal=false`; label External | api+ui |
| TKT-INT-04 | 1 | SEC | Client / External | Create dialog | **No** Internal-only option | ui |
| TKT-INT-05 | 1 | SEC | Client / External | API create with `isInternal=true` | Ignored/400; ticket is External | api |
| TKT-INT-06 | 1 | SEC | Client / External | API create without the field | Ticket External | api |
| TKT-INT-07 | 1 | SEC | Client / External | GET list of project | Internal tickets **absent** | api |
| TKT-INT-08 | 1 | SEC | Client / External | GET detail of an Internal ticket by code | 403/404, no title/description in the body | api |
| TKT-INT-09 | 1 | SEC | Client / External | GET attachments / comments / url of an Internal ticket | 403/404 | api |
| TKT-INT-10 | 1 | SEC | SA | PATCH `isInternal` false on an Internal ticket | **Rejected** (R7) | api |
| TKT-INT-11 | 2 | N | SA | PATCH `isInternal` true on an External ticket | Rejected or documented | api |
| TKT-INT-12 | 1 | SEC | Client | Notification/bell, dashboard counters, badges, search, All Tickets | Never expose Internal ticket id/title/count | api |
| TKT-INT-13 | 1 | F | Engineer | Post an **internal note** in an External ticket | Visible to TPS with an "Internal note" marker | api+ui |
| TKT-INT-14 | 1 | SEC | Client | GET detail of that External ticket | The internal note is **absent** (also in `comments`, `activity`, reactions, quoted text) | api |
| TKT-INT-15 | 1 | SEC | Client | Quote/reply cannot reference an internal note id | 400/404 | api |
| TKT-INT-16 | 2 | SEC | Client | Post a comment with `isInternalNote=true` | Rejected/ignored | api |
| TKT-INT-17 | 2 | SEC | Client | Mention picker in External ticket | Lists clients/externals + TPS; never lists users outside the project | api |
| TKT-INT-18 | 2 | F | Engineer | Mention picker in Internal ticket | Internal users only | api |
| TKT-INT-19 | 2 | SEC | Client | Internal-note attachments | Not downloadable by client (attachment URL) | api |
| TKT-INT-20 | 2 | SEC | Client | Notification for an internal note | Never delivered to client users | api |
| TKT-INT-21 | 1 | SEC | Client | Assigned to a ticket, then Internal | N/A, see Q5; assert Internal cannot be assigned to a client | api |

### 5.5 Visibility by role (VIS)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-VIS-01 | 1 | F | Super Admin, Engineer, PD list a project | **All** tickets (internal + external), regardless of assignee (R12) | api |
| TKT-VIS-02 | 1 | F | TPS user not assigned opens history | Full comments, activity log | api |
| TKT-VIS-03 | 1 | SEC | Client user not assigned to an External ticket | Per Q2; record behaviour, flag mismatch vs S3 | api |
| TKT-VIS-04 | 1 | SEC | Client user assigned to an External ticket | Sees it with its External comments | api |
| TKT-VIS-05 | 1 | SEC | Client of project A reads tickets of project B | 403/404 / empty | api |
| TKT-VIS-06 | 1 | SEC | User without any project access calls `/api/tickets/projects/<id>` | 403/404, not 200 empty list leaking totals | api |
| TKT-VIS-07 | 2 | SEC | Suspended user's token | 401/403 | man |
| TKT-VIS-08 | 2 | SEC | Revoked project access: previously visible ticket | Disappears immediately | man |
| TKT-VIS-09 | 2 | SEC | Sequential-ID guessing: codes T0001..T0050 as a client | Internal ones answer the same as non-existing (no oracle: 404 not 403) | api |
| TKT-VIS-10 | 2 | F | Dashboard counters per role | Count only tickets the role may see | api |

### 5.6 List, search, filters, views (LST)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-LST-01 | 1 | F | Default sort: **active/pending first, closed last** (S2) | Closed after all open | api+ui |
| TKT-LST-02 | 1 | F | Columns: ID, title, category, status, priority, assignee, visibility label | Present | ui |
| TKT-LST-03 | 1 | F | Search by title fragment, ID, case-insensitive | Matching rows only | ui |
| TKT-LST-04 | 1 | F | Filter status / category / assignee / priority, each | Only matching | ui |
| TKT-LST-05 | 2 | F | Combine filters; Reset Filters | Intersection; reset restores | ui |
| TKT-LST-06 | 2 | E | Search with `%`, `_`, `'`, `<b>`, emoji, 500 chars | No error, escaped, empty state | ui |
| TKT-LST-07 | 2 | UI | Empty state (project without tickets, filter without match) | Friendly message | ui |
| TKT-LST-08 | 1 | F | **Save my default filter**, log out/in | Same filter applied; per user, not shared | ui |
| TKT-LST-09 | 2 | F | List / Board toggle | Board: one column per status, cards show ID, title, category, priority, assignee | ui |
| TKT-LST-10 | 2 | F | Board shows the same set as List | Equal | ui |
| TKT-LST-11 | 3 | UI | Drag card between columns (if built) | Status changes + activity log | man |
| TKT-LST-12 | 2 | F | Unread marker: bold + blue dot after someone else comments; cleared after opening | As spec | ui |
| TKT-LST-13 | 2 | PERF | Project with 500+ tickets | API pages with `lastTicketId` / `hasMore`; first page < 3 s | api |
| TKT-LST-14 | 2 | E | Pagination boundary (pageSize 0, -1, 10 000, non-number) | 400 or clamped, no 500 | api |
| TKT-LST-15 | 2 | UI | Long title / long names / narrow window 768 / 390 px | No overlap, no horizontal scroll | ui |
| TKT-LST-16 | 3 | UI | Date format follows the global rule (`dd/mm/yyyy` per client) | Consistent | ui |

### 5.7 Detail and edit (DET)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-DET-01 | 1 | F | Detail shows title, status, category, priority, assignee, reporter, created, due, description, attachments, activity log, linked tickets | All present | ui |
| TKT-DET-02 | 1 | F | PATCH title / category / priority / due date | Saved; activity log row each | api |
| TKT-DET-03 | 1 | N | PATCH title empty, category invalid, priority invalid | 400, unchanged | api |
| TKT-DET-04 | 2 | F | Clear due date | Null saved | api |
| TKT-DET-05 | 1 | F | PUT description (rich text, table) | Saved, rendered, activity entry | api |
| TKT-DET-06 | 2 | SEC | Description XSS payload (`<img onerror>`, `<svg onload>`, `<a href=javascript:>`) | No script executes in detail view | ui |
| TKT-DET-07 | 2 | E | Concurrent edits from two users | Last write wins or conflict message, no corruption | man |
| TKT-DET-08 | 1 | SEC | Who can edit: member, assignee, creator, client | Per Q3; non-permitted gets 403 | api |
| TKT-DET-09 | 2 | N | PATCH unknown ticket code | 404 | api |
| TKT-DET-10 | 3 | F | Linked Tickets tab | Present (relations, if any) | ui |
| TKT-DET-11 | 3 | F | Ticket code in other case (`2609-01-t0001`) | 404 or case-insensitive, consistent | api |

### 5.8 Status workflow (STA)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-STA-01 | 1 | F | New ticket status | In Progress | api |
| TKT-STA-02 | 1 | F | Assignee/Engineer changes status In Progress → Closed | Saved; `statusIsClosed=true`; activity log | api |
| TKT-STA-03 | 1 | F | **Reopen** closed ticket (`POST /reopen`) | In Progress; activity "Closed → In Progress"; unread for assignee | api |
| TKT-STA-04 | 1 | N | Reopen a ticket that is not closed | 400/409 | api |
| TKT-STA-05 | 1 | N | Reopen without permission (client on internal ticket, non-assignee) | 403/404 | api |
| TKT-STA-06 | 1 | F | **Awaiting Response** set automatically per Q1 trigger | Status becomes Awaiting Response and `isAwaitingResponse=true`; shown on assignee's "waiting for me" | api |
| TKT-STA-07 | 1 | N | Set Awaiting Response manually via PATCH | Rejected (automatic status) | api |
| TKT-STA-08 | 1 | F | Assignee replies | Awaiting Response clears (per Q1) | api |
| TKT-STA-09 | 2 | N | Set status to unknown id / deleted status | 400 | api |
| TKT-STA-10 | 2 | F | Comment on a closed ticket | Allowed or blocked per Q3; consistent between UI and API | api |
| TKT-STA-11 | 2 | AUD | Every status change writes an activity row with actor + time + old → new | Present | api |
| TKT-STA-12 | 3 | E | Close and reopen 10 times | Log has 20 rows, order correct | api |

### 5.9 Assignment (ASG)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-ASG-01 | 1 | F | Default assignee = creator | Yes | api |
| TKT-ASG-02 | 1 | F | Assignee or Engineer reassigns to another member | Saved, activity "assigned X", new assignee notified | api |
| TKT-ASG-03 | 1 | N | Reassign to non-member / unknown / suspended | 400 | api |
| TKT-ASG-04 | 1 | SEC | Non-assignee client reassigns | 403 | api |
| TKT-ASG-05 | 2 | F | Self-assign, reassign to same user | No duplicate notification, no log noise | api |
| TKT-ASG-06 | 2 | F | Dashboard: ticket moves from my "assigned" list to the new assignee's | Counts update | api |
| TKT-ASG-07 | 2 | E | Assignee later suspended or removed from the project | Ticket stays; shows suspended indicator; no notifications to them | man |
| TKT-ASG-08 | 2 | UI | Assignee dropdown lists project members only, "Me" tag on self | As prototype | ui |

### 5.10 Discussion (CMT)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-CMT-01 | 1 | F | Post a comment | Appears at the end with author, time; ticket unread for others | api+ui |
| TKT-CMT-02 | 1 | N | Empty / whitespace comment | 400, no post | api |
| TKT-CMT-03 | 2 | E | 20 000-char comment, emoji, RTL text | Stored/limited, no 500 | api |
| TKT-CMT-04 | 1 | SEC | Comment HTML with script / event handlers | Sanitised | api |
| TKT-CMT-05 | 1 | F | @mention a project member | Mention stored (`data-type=mention`, `data-id`), mentioned user notified (Mentions tab) | api+ui |
| TKT-CMT-06 | 1 | N | @mention a non-member / unknown id | Rejected or ignored, no notification | api |
| TKT-CMT-07 | 2 | F | Mention picker opens on `@`, filters while typing, Esc closes | As spec | ui |
| TKT-CMT-08 | 1 | F | Reply with quote | Original shown above; `quotedCommentId` stored | api |
| TKT-CMT-09 | 2 | N | Quote a comment of another ticket / non-existing id | 400/404 | api |
| TKT-CMT-10 | 2 | F | Quote of a deleted comment | Shows "This message was deleted" | api |
| TKT-CMT-11 | 1 | F | React (thumbs-up) toggles on/off, count correct, one per user per emoji | As spec | api |
| TKT-CMT-12 | 2 | N | Reaction with empty / very long / HTML emoji string | 400 | api |
| TKT-CMT-13 | 1 | F | Edit own comment within 15 min | Saved, "(edited)" | api |
| TKT-CMT-14 | 1 | N | Edit own comment after 15 min | 403/400; UI hides icon | man (needs clock) |
| TKT-CMT-15 | 1 | SEC | Edit/delete **someone else's** comment | 403 | api |
| TKT-CMT-16 | 1 | F | Delete own comment within 15 min | "This message was deleted", reactions/attachments handled | api |
| TKT-CMT-17 | 2 | N | Edit a deleted comment | 400/404 | api |
| TKT-CMT-18 | 2 | F | Super Admin edit/delete others (Q9) | Per answer | api |
| TKT-CMT-19 | 2 | F | Tables in comments (S2 🔍) | Pasted Excel table renders | ui |
| TKT-CMT-20 | 2 | UI | Hover icons: react, reply, edit, delete only where allowed | As spec | ui |
| TKT-CMT-21 | 3 | PERF | Ticket with 300 comments | Opens < 3 s, scroll to latest | api |
| TKT-CMT-22 | 2 | E | Two users post at the same second | Both kept, order stable | api |
| TKT-CMT-23 | 3 | F | Comment text colour/format toolbar from screenshot (colours, bold, list, code) | Round-trips | ui |

### 5.11 Attachments (ATT)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-ATT-01 | 1 | F | Upload 1 file to a ticket | Listed with name and size | api |
| TKT-ATT-02 | 1 | F | Upload several files in one call | All listed | api |
| TKT-ATT-03 | 1 | F | Upload to a comment (`commentId`) | Shown on that comment | api |
| TKT-ATT-04 | 1 | F | **View mode**: GET `/attachments/{id}/url` returns a URL that renders image/PDF inline without download | Works (S2) | api+ui |
| TKT-ATT-05 | 1 | N | Empty file (0 bytes), no file | 400 | api |
| TKT-ATT-06 | 1 | N | Oversize file (limit per Q7) | 413/400 with message | api |
| TKT-ATT-07 | 1 | SEC | `.exe`, `.html`, `.svg` with script, double extension, `../` name | Rejected or safe | api |
| TKT-ATT-08 | 2 | E | Same file name twice | Both kept or clear rule | api |
| TKT-ATT-09 | 2 | E | Unicode/long (255+) file name | Handled | api |
| TKT-ATT-10 | 1 | SEC | Attachment SAS URL of an Internal ticket requested by a client | 403/404; URL expiry short | api |
| TKT-ATT-11 | 2 | F | Delete attachment (own, other's) | Per rules, removed from list | api |
| TKT-ATT-12 | 2 | SEC | `commentId` of another ticket | 400/404 | api |
| TKT-ATT-13 | 2 | PERF | 25 MB file upload time | Reported | api |
| TKT-ATT-14 | 3 | UI | Drag-and-drop and browse; remove before create | As prototype | ui |
| TKT-ATT-15 | 3 | def | Request Super Admin to file the document under Project/Master Documents with remarks (S2 🔍) | Not built | def |

### 5.12 Ticket Settings (SET)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-SET-01 | 1 | F | Super Admin opens Ticket Settings | Statuses and Categories lists with edit/delete, Add | ui |
| TKT-SET-02 | 1 | F | GET statuses/categories for every logged-in role | 200 | api |
| TKT-SET-03 | 1 | SEC | PUT categories as Engineer / Client with the **unchanged** list | 403 | api |
| TKT-SET-04 | 1 | F | Add category, rename, reorder, delete (own test category only) | Saved, order kept after reload; new category selectable on create | api |
| TKT-SET-05 | 1 | N | Add duplicate name (case-insensitive), empty, whitespace, 200 chars, HTML | 400 | api |
| TKT-SET-06 | 1 | N | Delete a category **in use** | Blocked with message or tickets keep the name; no orphan | api |
| TKT-SET-07 | 1 | N | Delete / rename the system status or the automatic Awaiting Response status | Blocked (`isSystem`, `isAutomatic`) | api |
| TKT-SET-08 | 2 | F | Add a status, tickets can use it; `isClosed` flag decides "closed" | Works | api |
| TKT-SET-09 | 2 | N | Delete the last closed status | Blocked (close would be impossible) | api |
| TKT-SET-10 | 2 | AUD | Every settings change in Audit Log | Entry with actor, old → new | ui |
| TKT-SET-11 | 3 | UI | Drag to reorder; keyboard alternative | Works | ui |
| TKT-SET-12 | 2 | E | Two admins edit at once | No data loss | man |

### 5.13 Notifications (NOT)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-NOT-01 | 1 | F | Assigned to me → bell entry in tab "Assigned to me", blue dot, count +1 | As spec | api+ui |
| TKT-NOT-02 | 1 | F | Mentioned → entry in "Mentions" | As spec | api+ui |
| TKT-NOT-03 | 1 | F | New comment on my ticket → entry; **not** for the author of the comment | As spec | api |
| TKT-NOT-04 | 1 | F | Mark one / all as read | Count 0, dots cleared, persists after reload | api+ui |
| TKT-NOT-05 | 1 | F | Click entry opens that ticket | Correct code | ui |
| TKT-NOT-06 | 1 | SEC | Client never receives Internal-ticket / internal-note entries | None | api |
| TKT-NOT-07 | 2 | F | Status change entry for assignee/reporter | Present | api |
| TKT-NOT-08 | 2 | F | Platform events (client approved drawing, PE changed) appear as information-only entries (S3) | Present, no action button | def |
| TKT-NOT-09 | 2 | F | Mute / disable in Profile: no pop-up, list rule per notification suite D4 | Per notification master | man |
| TKT-NOT-10 | 2 | man | Email after 2 h unread mention | Mail received once; none if read within 2 h | man |
| TKT-NOT-11 | 3 | E | Many notifications (100+): paging `lastId` | Pages without duplicates | api |
| TKT-NOT-12 | 3 | PERF | Bell opens < 2 s | Measured | ui |

### 5.14 Layout (LAY)

| ID | P | T | Case | Expected | A |
|---|---|---|---|---|---|
| TKT-LAY-01 | 2 | UI | Default sidebar narrower, discussion wider (S3) | Discussion has the larger share | ui |
| TKT-LAY-02 | 2 | UI | Drag the divider; min/max respected | Resizes | ui |
| TKT-LAY-03 | 2 | UI | Layout remembered per user after reload and re-login; other user unaffected | Persisted | ui |
| TKT-LAY-04 | 3 | UI | Small windows (1024, 768) | No overlap | ui |

### 5.15 Audit log (AUD)

Check Admin → **Audit Log** (Super Admin) and the ticket's own Activity Log after each write.

| ID | P | Case | Expected | A |
|---|---|---|---|---|
| TKT-AUD-01 | 1 | Ticket created | Activity "created this ticket" (actor, time); Audit Log entry if the platform logs ticket entities | api/ui |
| TKT-AUD-02 | 1 | Status, assignee, priority, category, due date, title changes | One activity row each, old → new, actor, time | api |
| TKT-AUD-03 | 1 | Close → reopen | Both rows, in order | api |
| TKT-AUD-04 | 2 | Comment create/edit/delete | Audit entry (author, time); deleted keeps a tombstone | ui |
| TKT-AUD-05 | 2 | Attachment add/delete | Logged | api |
| TKT-AUD-06 | 2 | Ticket Settings change | Audit Log entry | ui |
| TKT-AUD-07 | 1 | Client user cannot see internal activity rows | Absent | api |
| TKT-AUD-08 | 2 | Failed (403) attempts | Not logged as changes; no partial write | api |
| TKT-AUD-09 | 2 | Activity time/zone and format | Consistent with global date rule | ui |

### 5.16 API and security (SEC) — whole surface

| ID | P | Case | Expected | A |
|---|---|---|---|---|
| TKT-SEC-01 | 1 | Every endpoint without a token | 401 | api |
| TKT-SEC-02 | 1 | Garbage / expired token | 401 | api |
| TKT-SEC-03 | 1 | IDOR: valid code of a ticket in another project / client | 403/404 | api |
| TKT-SEC-04 | 1 | SQL/NoSQL-style payloads in title, search, code path, query params | No 500, no data change | api |
| TKT-SEC-05 | 1 | Stored XSS in title, description, comment, file name, category name | Rendered inert in list, detail, bell, board, dashboard | ui |
| TKT-SEC-06 | 2 | Verb tampering: DELETE ticket, PUT ticket, POST on GET-only routes | 404/405, no side effect | api |
| TKT-SEC-07 | 2 | Mass assignment on PATCH/POST (reporter, ids, flags) | Ignored | api |
| TKT-SEC-08 | 2 | Over-posting `projectId` in body of project route | Path project wins | api |
| TKT-SEC-09 | 2 | Response bodies carry no email, password hash, token, internal ids not needed | Clean | api |
| TKT-SEC-10 | 2 | Error bodies contain no stack trace / SQL | Clean | api |
| TKT-SEC-11 | 2 | CORS / content-type: JSON endpoints reject wrong content type | 415/400 | api |
| TKT-SEC-12 | 2 | Rate / flood: 50 comments in 10 s | Limited or slow but no 500 | api |
| TKT-SEC-13 | 2 | Replay of a read token after logout | Per platform behaviour | man |

### 5.17 Performance (PERF)

| ID | P | Case | Target | A |
|---|---|---|---|---|
| TKT-PERF-01 | 2 | Dashboard My Tickets + badges (5 API calls) | each < 2 s, `project-badges` with 50 projects < 3 s | api |
| TKT-PERF-02 | 2 | Project list endpoint with N tickets, p50/p95 over 20 calls | p95 < 3 s | api |
| TKT-PERF-03 | 2 | Ticket detail with 100 comments + 10 attachments | < 3 s | api |
| TKT-PERF-04 | 2 | Create ticket latency p95 over 10 creates | < 3 s | api |
| TKT-PERF-05 | 3 | UI: Tickets page time to first row | < 4 s | ui |
| TKT-PERF-06 | 3 | Bell unread-count polling interval (observed requests/min) | Not excessive | ui |

### 5.18 Deferred / not testable yet

| ID | Item | Status |
|---|---|---|
| TKT-DEF-01 | Read receipts per ticket and per reply (S2) | 🔍 to be checked by dev |
| TKT-DEF-02 | Client email → ticket, reply by LA **and** email thread, cc handling (S2) | ⏳ after initial module |
| TKT-DEF-03 | Request Super Admin to file attachment in Project/Master Documents (S2) | 🔍 |
| TKT-DEF-04 | Topics/categories before the title (S3, future) | future |
| TKT-DEF-05 | All Tickets page and Board prototypes (S1 "to follow") | verify Board; All Tickets page route not found on dev (`/all-tickets`, `/tickets` redirect to dashboard) |

### 5.19 Dashboard integration (DSH), automated in ticket-dashboard-integration-ui.spec.ts

| ID | P | Case | Expected |
|---|---|---|---|
| TKT-DSH-01 | 1 | My Tickets panel on the Dashboard of every role that can use tickets | Present (clients have no Dashboard: decision) |
| TKT-DSH-02 | 1 | Cards, tab counts and unread number equal /my/summary, /my/assigned, /my/waiting, unread-count | Equal |
| TKT-DSH-03 | 1 | Waiting row: ID, project, label, who waits, how long, Reply opens that ticket | As spec |
| TKT-DSH-04 | 2 | Assigned tab equals the API list; ID link opens the ticket | Equal |
| TKT-DSH-05 | 1 | View all and Open all tickets lead to a working page | FAIL today: stay on /dashboard |
| TKT-DSH-06 | 1 | Updates tab holds ticket events (assign, mention, reply) | FAIL today: general notices only |
| TKT-DSH-07 | 1 | Project icon count = badge API, amber when waiting on me, click opens the project Tickets page | Count and amber OK; click FAILS for TPS roles |
| TKT-DSH-08 | 2 | Reply lowers the replier waiting count; other party gets an update | Count OK; update missing |
| TKT-DSH-09 | 2 | Close lowers assignee count and project badge | OK |
| TKT-DSH-10 | 3 | Bell badge equals unread (9+ above 9) | OK |
| TKT-LAY-05 | 1 | No overlapping or cut-off text in the ticket header at any width or divider position | FAIL when the divider is dragged left |

## 6. Test data and cleanup

- All created tickets are titled `QA TKT <run id> …`. **There is no ticket delete endpoint** (Q8), so tickets are undeletable: they stay as test data, each run closes its own tickets at the end. Settings tests only touch categories/statuses named `QA TKT …` and delete them by exact id.
- Run on project **2609-01** only (`ENV.testProject`).
- No write probe on shared config: the settings 403 test sends the list **unchanged**.

## 7. Results log

See §8 after each run, and the bug card `user-stories/bug-cards/ticket_management.md`.

## 8. Automation map and results

### 8.1 Gap-closing specs (added 27 Nov 2026)

`ticket-gaps-api.spec.ts` (14 tests) and `ticket-gaps-ui.spec.ts` (9 tests) script every case that had no assertion yet. Last run on dev, project 2609-01:

| Spec | Cases | Result |
|---|---|---|
| gaps-api | ID-06, CRE-06/09/12/13, VIS-04, INT-19/20, DET-11, STA-10, ASG-05/06, ATT-08/09, CMT-18, NOT-07/11, SEC-03/07, PERF-03 | 11 of 13 cases clean. **SEC-03 IDOR asserted nothing**: the Client Admin account has no refused project to attack (0 tried), needs a second client account. Findings: ASG-02 (new assignee gets no `/my/updates` entry on reassign), NOT-07 (no entry when the ticket is closed, either direction). Both are the known F-TKT-25 gap (ticket events never reach the bell feed). ID-06: sequence is per project (OK), next code of 2603-01 is `2603-01-T001`, 3 digits (same as F-TKT-01) |
| gaps-ui | CRE-16, CMT-07/19/23, ASG-08, ATT-14, LST-16, AUD-09, PERF-05/06, NOT-12 | 7 of 8 cases clean. Finding: ASG-08, the assignee list has no "Me" tag on the current user (F-TKT-28). Timings: Tickets page first row 2.1 s, bell opens in 135 ms, **0** unread-count requests in 60 s idle (no polling) |

Observed, not asserted (open question, behaviour recorded as `OBSERVE`): CRE-09 (closed / automatic status on create), CRE-12 (client assigns a TPS user), STA-10 (comment on a closed ticket, Q3), CMT-18 (SA edits others' comments, Q9), ATT-08/09 (same / unicode / 300-char file names).

### 8.2 Cases whose number is not in a spec title (covered under a combined title)

| Case | Covered by |
|---|---|
| ID-04 | workflow-api `TKT-DET-02/03/04/09` (PATCH `ticketCode` ignored) |
| CRE-21, STA-01 | create-api `TKT-CRE-01` (defaults incl. In Progress, project stage) |
| CRE-24, SEC-02 | security-perf-api `TKT-SEC-01/02` (POST create without token = 401) |
| CRE-25, SEC-08 | create-api `TKT-ID-03/CRE-25` (reporter, createdAt, flags, `projectId` in body ignored); PATCH variant in gaps-api `TKT-SEC-03/07` |
| INT-12, VIS-10 | visibility-api `TKT-NAV-08/INT-12`, `TKT-NAV-05` (counters / badges per role) |
| VIS-09 | visibility-api `TKT-INT-07/08/09/21` (internal answers like a non-existing code) |
| LST-06, LST-07 | list-ui `TKT-LST-02/03` (odd search text, empty state) |
| DET-10 | detail-ui `TKT-DET-01` (Linked Tickets section present) |
| NAV-06 | dashboard-integration-ui `TKT-DSH-03` (waiting row, Reply opens the ticket) |
| NOT-05 | dashboard-integration-ui `TKT-DSH-06/10` (clicking an entry opens that ticket) |
| SET-10 | audit-ui `TKT-AUD-06` (settings changes in the Audit Log) |
| AUD-07 | visibility-api `TKT-INT-13..16/AUD-07` (client never sees internal activity) |
| SEC-10 | security-perf-api `TKT-SEC-04/09` (no stack trace / SQL text) |
| PERF-01/02/04 | security-perf-api `TKT-PERF` (list p50/p95, summary, badges, detail, create) |

### 8.3 Not scripted on purpose

| Case | Why |
|---|---|
| NAV-10, NAV-13, CRE-23, DET-07, LST-11, SET-12 | Manual: need a human eye, two simultaneous admins, a forced upload failure, or a drag-and-drop board that is not built |
| VIS-07, VIS-08, ASG-07 | Manual: need a user suspended / removed from the project. A write on a real user must never be scripted or replayed (see memory: no write probes on shared config) |
| CMT-14, SEC-13 | Manual: need a clock 15 minutes ahead / a logout-token policy decision |
| SET-08 | Not applicable in this build: the three statuses are fixed (SET-07/09 assert that) |
| SET-11 | Drag-to-reorder of categories: the reorder itself is asserted through the API in `TKT-SET-04`; the drag gesture is manual so no shared setting is touched |
| NOT-08, NOT-09, NOT-10, ATT-15, NAV-12, DEF-01..05 | Deferred: feature not built, or needs an e-mail / notification-settings API the repo does not have |
