# TPS Ticket Management: Flow & Scope for Confirmation

- Source: Google Drive file `1_b-k_xeY4pjJGt8ghOiMxct_KBcQU4D9` (a .docx), "TPS Ticket Management Flow & Scope for Confirmation"
- Author: Akash Kathiriya (dev side), dated Oct 14, 2026
- Reviewers: Claus Siegaard (14 Oct), Ju Lin / julin.lau@tps.ltd (15 Oct)
- Captured: 2026-10-16, including all 23 comment entries (12 reviewer comments + 11 dev replies)
- Note: the design theme will follow the existing web portal UI. The document only confirms flow and scope.

> Gaps in the source:
> - The "Points for you to confirm" section that the doc refers to is not in the exported text.
> - The "Additional comments by Ju Lin (15 Oct 26)" heading is followed only by comment threads.
> - The 9 prototype screen images are embedded in the docx but were not reviewed here. Only their text descriptions are captured.

---

## 1. Scope at a glance

Tickets belong to a **project only**. They are not linked to a P&ID/system or to a revision.

| Area | Included |
|---|---|
| Ticket ID | Auto-generated per project, e.g. `2603-01-T001` |
| Ticket details | Title, category, status, priority, due date, assignee, rich-text description, file attachments |
| Discussion | Comment thread per ticket with @mentions, reply with quote, reactions, edit and delete within a time limit |
| Configuration | Statuses and categories can be added, renamed and removed in Ticket Settings |
| Visibility | Ticket icon with count on each project, Tickets page per project, All Tickets page, My Tickets on the dashboard |
| Alerts | Notification bell for comments, mentions and assignments |
| Views | List and Board (by status) |

## 2. Who can do what

Access follows the project: people see and use the tickets of the projects they belong to. The roles below are proposed and still to be confirmed.

| Role | Can do |
|---|---|
| Project member | Create tickets, comment, @mention other project members, react, attach files, edit or delete own comments within the time limit |
| Assignee | Everything a member can, plus change the ticket status and reassign it to another member |
| Ticket creator | Same as a member. Becomes the default assignee when the ticket is created |
| Administrator | Manage statuses and categories in Ticket Settings, plus everything above |

## 3. End-to-end flow

"Ticket flow · 5 steps, 1 decision" (diagram in the doc). Anyone on the project raises a ticket and its discussion stays in one place.

## 4. Screens (7 prototypes; All Tickets and Board follow separately)

Names, numbers and tickets in the screens are sample data.

1. **Dashboard**
   - The existing Active Quotes and Projects cards and the Quotes/Projects table are unchanged.
   - A new **My Tickets** panel on the right has two counters: tickets assigned to me, and tickets waiting for my response.
   - Each waiting ticket shows its ID, project, who is waiting and for how long, and a **Reply** button that opens the ticket.
   - A ticket icon with a count sits beside each project in the table.
2. **Projects list**
   - A ticket icon with a count badge sits beside each project. The badge turns **amber** when something is waiting on me.
   - The expanded project shows a Tickets strip with open, waiting and overdue counts, an **Open tickets** button and a **New Ticket** button.
   - Project overall details and the Systems list (P&IDs, revisions) are unchanged and carry no ticket information.
3. **Project Tickets page**
   - A table of all tickets of one project with ticket ID, title, category, status, priority and assignee.
   - Search, filters (status, category, assignee, priority), a List/Board toggle and a New Ticket button.
   - Tickets with unread activity are bold with a blue dot.
4. **Create Ticket** (single-screen pop-up)
   - The ticket ID (e.g. 2603-01-T009) is auto-generated and not editable.
   - Title and category are required. Status, priority and due date are optional.
   - The assignee defaults to the creator and can be changed.
   - The description editor supports lists, tables, images and links.
   - Files are attached in the same pop-up.
   - A **Create another ticket** option keeps the pop-up open for entering several tickets in a row.
5. **Ticket detail and discussion**
   - Left side: title, status, category, priority, assignee, reporter, due date, description (with table), attachments, and tabs for the activity log and linked tickets.
   - Right side: the discussion thread. Comments can @mention a project member, quote another message in a reply, and carry reactions.
   - Hovering a comment shows icons to react, reply, edit and delete.
   - Edit and delete are offered only on your own comments, for a limited time. A deleted comment shows "This message was deleted".
   - The comment box at the bottom takes text, @mentions and attachments.
6. **Notifications**
   - The bell shows the unread count.
   - Tabs: All, Mentions, Assigned to me.
   - Unread items have a blue dot. **Mark all as read** clears them. Clicking an item opens the ticket.
7. **Ticket Settings**
   - Administrators add, rename, reorder (drag) and delete statuses and categories.
   - The list applies to **all projects** in the first release.

**Prototype to follow:** the All Tickets page (tickets across all projects for the logged-in user) and the Board view (cards under each status). Both are in the proposed scope, and their screens will be shared separately.

## 5. Ticket fields

| Field | Rule |
|---|---|
| Ticket ID | Automatic: project number, then `T` and a running number (2603-01-T001). Cannot be edited. |
| Title | Required |
| Category | Required. Chosen from the configurable list |
| Status | Chosen from the configurable list. New tickets start as **To Do** |
| Priority | Low, Medium, High, Urgent |
| Due date | Optional |
| Assignee | Defaults to the creator. Can be changed to any project member |
| Description | Rich text: bold, italic, lists, tables (paste from Excel or Word), images, links |
| Attachments | Multiple files per ticket and per comment |

## 6. Discussion rules

- Type `@` to mention a person. Only project members can be mentioned.
- Reply with quote shows the original message above the answer.
- A person can edit or delete their own comment for a limited time (**proposed: 15 minutes**). A deleted comment leaves "This message was deleted" so the thread still reads correctly.
- Reactions (e.g. thumbs-up) replace short replies like "OK".
- Edited comments show "(edited)".
- The activity log records who changed the status, assignee or other fields, and when.

## 7. Notifications and visibility

- **Bell icon (top bar):** unread count. It opens a list of new comments, @mentions, assignments and status changes. Clicking an item opens the ticket.
- **Project icon badge:** shows the open ticket count of each project. It turns amber when something is waiting on me.
- **Unread marker:** tickets with new activity are bold with a blue dot in lists.
- **Email alert:** if a user is @mentioned in a ticket and the message stays unread for **2 hours**, an email is sent to that user.

---

## 8. Reviewer comments and developer answers (all threads)

Status key: ✅ Agreed/committed · 🔍 To be checked · ⏳ Deferred

| # | Anchor in doc | Reviewer comment | Developer reply | Status |
|---|---|---|---|---|
| 0→1 | "Ticket ID" | **Claus (14 Oct):** There will be "many" open internal tickets for weeks as P&IDs are developed. Open tickets must be sorted apart from closed ones so open/active/pending is easy to find. | **Akash:** There will be a filter with different criteria, and active/pending tickets are shown on top by default. Users can save their own default filter, so it is applied whenever they return. | ✅ |
| 2→3 | "2603-01-T001" | **Claus:** The LA will be used from the **quotation stage** too, so tickets follow 2603-01 from start to finish. We must differentiate "somehow" whether a ticket was raised during quotation or project stage. Once an enquiry becomes an order/project, what was agreed in the contract is the truth, not an old ticket. | **Akash:** On each ticket creation, the current project status is stored against the ticket, so the project stage at creation is known. | ✅ |
| 4→5, 6 | (no text anchor) | **Claus:** Can we reopen a ticket? Topics believed closed often reappear weeks later, so it makes sense to keep them together. | **Akash:** Yes, closed tickets can be re-opened. The activity log also records that the status changed from Closed to Open again. | ✅ |
| 7→8 | (no text anchor) | **Claus:** Need a **view mode for attachments**. We can't have to download small snips etc. just to see them. | **Akash:** Yes, a view mode will be added. | ✅ |
| 9→10 | (no text anchor) | **Ju Lin (15 Oct):** When a user uploads a document or drawing to a ticket discussion, can they have the option to **request a Super Admin to file it** under either Project Documents or Master Documents? The user should be able to add optional remarks. | **Akash:** Will check possibilities. | 🔍 |
| 11→13 | (discussion tables) | **Claus:** It looks like it's possible to create tables in the discussion. Great. | **Akash:** Will check allowing table creation in the discussion section too. | 🔍 (see note A) |
| 12→14 | (attachments) | **Claus:** What happens to files attached, then downloaded and re-attached with comments? How and where are they stored? | **Akash:** All files are stored in **Azure Blob Storage**. If a file needs a comment added, it has to be downloaded, commented, and uploaded again as the updated document. | ✅ info |
| 15→16 | "6. Notifications" | **Ju Lin:** There are also general notifications, e.g. Project Engineer or Project Director added/removed/reassigned within a project, or Client approves/rejects a drawing. Can these be integrated here? Also users should be able to **mute notifications** so they still appear in the list without pop-up alerts. | **Akash:** Yes. Those notifications currently sent by email will be added here. Enable/disable will be a setting in the user's **profile**. | ✅ |
| 17→18 | "T001" | **Claus:** Not sure Txxx is enough. Txxxx? | **Akash:** OK, numbering will **start from T0001** (4 digits). | ✅ (see note B) |
| 19→20 | "Additional comments by Ju Lin" | **Ju Lin, point 2:** New scenario. Client emails TPS → TPS puts it in the ticket system → when replying, can the reply go to **both client LA and email**, ideally as the original email so the thread isn't broken? Client can later reply via LA or email, and both must keep the thread intact. If the client cc'd e.g. 5 others, they also need to be notified and kept in the loop via LA or email. | **Akash:** This is a critical feature. Replying within the same email thread needs extra handling, so it will be checked **after the initial ticket module is complete**. | ⏳ |
| 21→22 | "Additional comments by Ju Lin" | **Ju Lin, point 1:** Can we see whether a user has read the ticket and each individual reply (like WhatsApp)? | **Akash:** Let us check possibilities. | 🔍 |

## 9. Notes for QA and test design

- **A. Rich text in comments.** The Scope table lists tables under the ticket *description* only. Table support inside the discussion is not yet committed (🔍).
- **B. Ticket ID format changed.** The doc still shows `2603-01-T001`, but the reply says `T0001`. Test cases should assert **`<project>-T0001`**, pending a doc update. Please confirm with the dev team.
- **C. Open or deferred items, not testable yet:**
  - Super Admin "request filing" to Project/Master Documents.
  - Read receipts per ticket and reply.
  - Email-thread two-way sync and cc handling.
  - Tables in comments.
- **D. Committed additions that go beyond the original doc, so they need test cases:**
  - Saved per-user default filter, with active/pending shown first.
  - Re-open closed ticket, recorded in the activity log.
  - Project stage (quotation vs project) stored on the ticket.
  - Attachment view/preview mode.
  - Platform events (engineer/director changes, client drawing approval/rejection) in the bell list.
  - Notification mute toggle in the profile.
  - Files stored in Azure Blob Storage.
- **E. Unconfirmed values:**
  - The 15-minute edit/delete window is only "proposed".
  - The 2-hour unread-mention email delay should be asserted as given.
  - The role model is "to be confirmed".
  - The "Points for you to confirm" list was not available in the export.
