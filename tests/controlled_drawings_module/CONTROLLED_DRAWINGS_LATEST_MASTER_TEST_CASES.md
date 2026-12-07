# Controlled Drawings — LATEST Master Test Cases, Business Rules and Change-Impact Guide

**Version:** 1.3 (latest) · **Built:** 2026-10-08 · **Last updated:** 2026-10-29 (Item 10 upload size limit: BR-46, FIL-14, FIL-18 to FIL-40) · **Environment:** `dev.liveaccess.ai` · **Project scope:** 2609-01 / SG_INSURE'S_AUTOMATION only (moving pointer, re-check before every run)

This is the single reference for the Controlled Drawings module. It holds:

1. the **latest business rules** (§2), with the older rules they replaced listed in the conflict register (§8);
2. every **field and its allowed values** (§3);
3. a **string registry** of exact on-screen wording (§4), so a rename can be traced to the tests it touches;
4. **status tables** per route and stage (§5);
5. **test scenarios** with input values, expected result and last known result (§6);
6. a **roles and permissions matrix** (§7);
7. a **change-impact map** (§9) and a client-point traceability table (§10).

It consolidates, and for the module replaces as a starting point, these files (they stay as evidence and history):
`user-stories/Project_Module_Drawings_Approvals_UserStory.md`, `Project_Module_Approvals_Tab_UserStory.md`, `Project_Module_System_Revision_UserStory.md`, `Controlled_Drawing_Approval_Workflow_UIConcept_Reference.md`, `approval_workflow_redesign_tracker.md`, `Controlled_Drawings_Module_ClientFeedback_Tracker.md`, `LA_Staging_General_Comments_Tracker.md`, and `tests/controlled_drawings_module/*test_cases.md`.

**Precedence when sources disagree:** (1) the user's most recent written instruction, (2) the latest client-confirmed tracker row, (3) behaviour observed live on dev in the most recent test round, (4) the UI concept deck, (5) the original 2026-07 user story. Every disagreement found is recorded in §8.

**Result legend:** PASS · FAIL · PARTIAL · BLOCKED (cannot be tested with current data) · NOT TESTED · NEW (rule known, no test run yet). A date in brackets is the last run.

---

## 0. How to use this file when something changes

1. **Find what changed** (label, button, status, field option, file name pattern, permission, default, email, audit entry, rule).
2. **Label, button or status wording changed:** find the old text in §4 (string registry). The "Used in" column lists the scenario IDs to re-run. Update the registry row first, then every scenario that quotes it.
3. **Rule changed:** edit the rule in §2, then the scenarios whose "Rule" column names it, then add a line to §8 stating what it replaced.
4. **Field or option list changed:** update §3, then scenarios CRT, FIL, OUT, RTE, DEC that use it.
5. **A file was renamed or a naming pattern changed:** see §3.7 (file naming) and §9 row "file naming". Check downloads, Approval History file names, audit upload rows, PDF stamp text and the Revision History list.
6. **Look up the change in §9 (impact map)** to see which areas to regression-run even when the change looks local.
7. After the run, update the "Last result" column and the date. Do not delete older results: strike them through and add the new one, so history stays visible.

Regression order when unsure: CRT → FIL → RTA/RTB → RCL/OUT/RTE → DEC → REV → REG/APR → HIS → LNK/SYS → ROL.

---

## 1. Scope, accounts and test data

### 1.1 Accounts (credentials live in `.env`, never in this file)

| Name used here | Role | `.env` keys | Notes |
|---|---|---|---|
| SG_USER_ADMIN | Super Admin | `USER_EMAIL` / `USER_PASSWORD` | Can do everything, including Override, Grant Authorized Access, grant client access. |
| VOLVO USER'S | TPS Engineer | `ENGINEER_EMAIL` / `ENGINEER_PASSWORD` | Create, review, reverse, recall, record decisions. No Override, no Grant Authorized Access, cannot assign approval authority. |
| ROGGER_CLIENT (Rogger Cliff) | Client, Plant Owner profile "Commercial & Technical" | `CLIENT_ADMIN_EMAIL` / `CLIENT_ADMIN_PASSWORD` | Resting state on 2609-01 is **REVOKED**. Grant before a client test (Edit Project → User Access → Set Access → Save → Save Project). Revoke afterwards (a reason is required; "Confirm Revocation" stays disabled without one). Read the row back to confirm REVOKED. Eligible for drawing approval only when "Eligible for Drawing Approval" is ticked on grant. |
| JIMMY ANDERSON | TPS Affiliate | `AFFILIATE_EMAIL` / `AFFILIATE_PASSWORD` | Grant access on the current test project first. |

### 1.2 Rules for running tests

- Use **project 2609-01 only**. Create new, uniquely titled drawings (`AUTOMATION TEST <topic> <6 digits>`). Never edit or delete existing records. Audit records are never deleted.
- Drawing numbers are auto-assigned. Layout (`LA`) numbers on 2609-01 look used up (see CRT-10): use another type (for example Component GA/3D, which needs a `.stp` source file) when Layout creation fails.
- Do not use more than one login per automated run if avoidable; the dev login page is flaky when scripts reload quickly. Working recipe: clear cookies → open login → wait for the email field (60 s) → fill → click → wait for URL change → wait 3 s → navigate with sidebar clicks, not a hard reload of `/dashboard`.
- The Approval Register opens on the **Outstanding** chip. Click **All** before searching for rejected, recalled or active drawings.
- Grids render at most about 50 rows with no pagination (REG-06). Filter by Title or Drawing No. first.
- Test-data left behind on 2609-01 is documented in the per-point files (LA97, LA98, LA00, GA09, GA10, GA11 and earlier).

### 1.3 Automation map

| Spec file (tests/controlled_drawings_module/) | Covers |
|---|---|
| `setup.ts` | helpers, config, fixtures |
| `point02…point25-*.spec.ts`, `duplicate-filename-warning.spec.ts` | client points 2–25 (see README) |
| `point148-*`, `point150-route-change-consistency.spec.ts` | duplicate drawing, route change |
| `point10-max-upload-file-size.spec.ts` | item 10: 15 GB limit on Source File and Supporting Files (indicator, boundary sizes, refusal messages, API token endpoint incl. roles, Replace File Package with an oversize Source). Sparse test files, Azure host blocked, nothing large is uploaded. `P10_REAL=1` adds the Issue PDF 50 MB / 100 MiB real uploads. Defects are `test.fail()`. Report: `client_feedback_10_test_cases.md` |
| `zz-point149-*` | Edit Drawing Title (rename) validation, audit, lock |
| `zz-point154-*`, `zz-point150-client-*` | client response, double submit, client actions |
| `zz-point163-phases.spec.ts`, `zz-point163-r01release.spec.ts` | R01 creation and release vs client register |
| `zz-point164-phases.spec.ts` | R00 approval details after R01, history, audit location |
| `zz-point163-revoke.spec.ts` | always run last in client tests: sets ROGGER_CLIENT back to REVOKED |
| `zz-point24-phases.spec.ts` | point 24: native source file hidden from client, TPS download in Draft, download audit |
| `zz-point32-caret-jump.spec.ts` | point 32: caret jumps to the end while editing in the Add Drawing modal (read-only) |
| `zz-point76-phases.spec.ts`, `zz-point77-phases.spec.ts` | points 76 and 77: "Use as input" removed, add rules after Approved vs Rejected; Decision Record View Details |
| `zz-point100*.spec.ts` | point 100: disabled Create New Revision shows its reason (also the system list variant) |
| `zz-point103-explore.spec.ts`, `zz-point109-explore.spec.ts`, `zz-point115-*.spec.ts` | points 103, 109, 115: Supporting Files lock, Engineer release bypass, Outstanding register |
| `zz-point105-stale-reverse.spec.ts` | point 105: Reverse TPS approval on a stale page after Super Admin Override |
| `zz-point111-*.spec.ts`, `zz-point112-*.spec.ts` | points 111 and 112: Create New Revision error; Overview vs Approval Details on R00 to R03 (probes, Route B, screenshots, revoke check) |
| `zz-point121*.spec.ts` | point 121: create Equipment, tag, link into a System, add Area (setup and verification steps) |
| `zz-point146-*.spec.ts`, `zz-point148-*.spec.ts` | points 146 and 148: Change Route No to Yes; duplicate drawing capture |
| `zz-point149-*`, `zz-point150-*`, `zz-point154-*` | rename, route-change and client-response checks (see rows above) |
| `tests/zz-point32-*`, `zz-point34-*`, `zz-point37-*`, `zz-point48-*`, `zz-point55*` (in `tests/`, not this folder) | points 32 (other modules), 34 (equipment change in audit log), 37 (bulk upload ports for existing equipment), 48 (Master Document editing rule), 55 (Documents quick filters, Internal Details toggle) |
| `tests/zz-point166-*.spec.ts` (in `tests/`) | point 166: audit visibility by role, UI and direct API as Engineer and Super Admin |

The `zz-*` scripts are exploratory and retest scripts kept on purpose, so any point can be re-run. They are untracked in git (not pushed). The pass or fail result of each point lives in section 11 and in the tracker, not in the script. Remove or rewrite one once its point has a proper `pointNN-*.spec.ts`.

---

## 2. Business rules (latest)

Rule IDs are referenced by the scenarios. "Src" gives the origin; "Chg" marks rules changed late.

### 2.1 Routes and lifecycle

| ID | Rule | Src |
|---|---|---|
| BR-01 | **Route A** = Client Approval Required **Yes**. Lifecycle: Awaiting File → Draft / Pending TPS Review → TPS Release for Client Review → 6-hour hold → Released for client review → client Approved or Rejected, or TPS Recalls. | deck s1–6 |
| BR-02 | **Route B** = Client Approval Required **No**. TPS approval alone completes the revision. Lifecycle: Awaiting File → Draft / Pending TPS Review → Complete TPS Review → 6-hour reversal window → TPS approval becomes effective (drawing Active, internal only, T3) → Super Admin **Grant Authorized Access** → client can see and download (T2). | deck s8; tracker 86, 109 |
| BR-03 | Route B has **no "Release to Client Access" button** anywhere in the flow. The only client-exposure control is **Grant Authorized Access**, Super Admin only, not visible to the Engineer. Revoke Client Access reverses it. | tracker 86a/86d; 109 · Chg |
| BR-04 | The reversal window is **6 hours** (the original 24-hour rule is obsolete). Inside the window: **Reverse Approval** (Super Admin and Engineer, reason required) returns the drawing to Draft / Pending TPS Review. **Override - Release Now** is **Super Admin only**; the Engineer sees it disabled with tooltip "Super Admin only". | deck s15; tracker 86b |
| BR-05 | A reversal or override after the release already happened must say so (stale page): "Drawing has already been released to client" (tracker 105, not yet verified). Reversal and override each need a typed reason. | tracker 105 |
| BR-06 | **Route A releases to the client only after the window ends or Super Admin overrides.** During the window the client sees nothing and the client Approval Register must not list the drawing. | deck s5 |
| BR-07 | **Recall From Client Review**: Super Admin and Engineer; only after release and before the client responds; reason required; optional "notify authorised plant users and close this client-review request"; not offered for the auto-created System Process P&ID; not offered once approved. Result: RECALLED - NOT FOR USE, permanent; TPS Status "Recalled from Client Review"; Client Status "Drawing Recalled"; removed from Outstanding Approvals; client cannot respond; a new revision may be created. | deck s28–29; tracker 80–83, 91 |
| BR-08 | **Record Decision Received Outside LiveAccess**: Super Admin and Engineer. Approved or Rejected. Decision date may not be in the future. Channel rules in §3.5. Notifies authorised plant users; first valid decision closes the request. | deck s23–27; tracker 106a |
| BR-09 | **Change Route** (Client Approval Required Yes ↔ No): only in Approval Review mode, only before TPS review completes, authorised TPS users only, reason required, confirmation required, audited ("Approval route changed"). Yes→No removes the drawing from the client approval register and sets T3. No→Yes adds it as Pending TPS Release. The server rejects a stale attempt after approval. Each new revision gets its own window. | deck s31–32; tracker 146, 150 |
| BR-10 | **Defaults by project stage**: Quotation stage → every new drawing is No and the toggle is locked. Execution stage → manual drawings default No (can be flipped to Yes); the auto-created Process P&ID defaults Yes. Not retroactive when the stage later changes. | deck s39; Phase 8 |
| BR-11 | **Client approval authority** is a project-user permission ("Eligible for Drawing Approval", default No). Only Super Admin grants or revokes it (the checkbox is gone from the Engineer's forms). A user without it can view the approval request but not approve or reject. The first valid decision closes the request for all approvers. | deck s37–38; AM2 |
| BR-12 | **No-eligible-approver guardrail**: when the last eligible client approver is removed or deactivated, every Super Admin gets an email with a "Manage Project Access" link. It never blocks drawing creation or TPS review. Approval submission is still blocked with zero eligible approvers (403). | deck s37; Section H-a |
| BR-13 | **Client Status is derived from the drawing's current route and current decision**, never from how or when the drawing was created. Route Yes: Pending TPS Release → Scheduled for client release → Awaiting Client Response → Approved / Rejected / Drawing Recalled. The note "Created during Quotation stage — client approval not required" applies only while the route is No. The same value must appear on the review page, Approval Details, Drawings list, Approval Register and client view, and a drawing awaiting the client never shows an ACTIVE badge (it shows FOR CLIENT REVIEW). Open decision for the client: are Quotation-created drawings exempt from client approval? If yes, Change Route to Yes must be blocked (or the change must override the exemption). | tracker 146, 150 |
| BR-14 | **A client decision is recorded exactly once.** A second click, a replay on a slow network or a second approver must not create a second "Client approved" or "Client rejected" record or history row; the first valid decision closes the request for everyone. | deck s38; tracker 154 |

### 2.2 Revisions, visibility and registers

| ID | Rule | Src |
|---|---|---|
| BR-20 | Creating a new revision creates a **separate approval record**. R00 stays a frozen read-only snapshot: banner "Selected Revision: R00 — Read-Only", link "CURRENT REVISION: R01". R00's TPS Status card (decision, reviewer, timestamps), Client Status card and Approval History must stay complete. | tracker 14/15, 163, 164 |
| BR-21 | **Create New Revision** is allowed only when the current revision is TPS-approved Active, Rejected or Recalled. Not allowed while awaiting the client response or during "Review Completed – Approval Scheduled". When blocked, show the reason and point to creating a new System revision (tracker 93, 100, 110, 116 — client requirements; live verification pending). Allowed actions while awaiting response: wait, recall, record decision. | tracker 93/100/110/116 |
| BR-22 | **Active pointer**: a Draft or Rejected R01 under an Active R00 shows "↳ R00 active" in the status cell. The drawing in use stays R00 until a later revision is approved. A rejected revision is never Active. | tracker 24, 97 |
| BR-23 | **Client view of a new revision**: until R01 is released, the client Drawing Register keeps showing R00 (ACTIVE) and R01 opens to "It hasn't been released for your review. Check back once TPS has released it." R01's files must not download (403) and R01's file name should not be listed (open gap). The client Approval Register keeps R00's status. After R01 is released and authorised, the register switches to R01 and R00 becomes SUPERSEDED but stays reachable read-only. | tracker 95, 163 |
| BR-24 | **Download rule**: the download action is offered only on the Active revision's row; the "↳ Rxx active" note links to that revision's snapshot (client decision, not yet implemented). | tracker 16 |
| BR-25 | **Visibility tiers** (labels): `T3 - TPS Internal` (shown "T3 - INTERNAL ONLY" in registers), `T2 - Authorized Access`, `T1 - Public`. "Client Access" was renamed "Authorized Access". A pending client proposal would remove tiers as user concepts (see §8). | tracker 102, 118 |
| BR-26 | **Approval Register**: chips All, Outstanding, Approved / Active, Rejected, **Recalled** (Superseded was removed; Recalled is not grouped with Rejected). Default chip is Outstanding. A drawing inside the 6-hour window ("Review Completed – Approval Scheduled") belongs under Outstanding, not Approved / Active. A released drawing must appear under Outstanding. A Drawing Status column was added. Client register: keeps showing a Recalled revision until the new one is released, then lists it under Outstanding. TPS register switches to the new revision immediately. Route B drawings never appear in the client Approvals tab. | tracker 90–92, 115, 86g |
| BR-27 | **Navigation modes**: Drawing Detail mode is read-only with "Open Approval Review" (switches mode in place, no navigation). Approval Review mode shows actions and "Back to Approval Register" ("Back to Client Approval Register" for clients). Panel headers read "TPS Status" and "Client Status". | Phase 7 |
| BR-28 | **Execution-stage freeze**: in Execution stage, once the primary P&ID is released for client review (also when Active, Rejected, Recalled, Superseded), the System revision is frozen: Overview/metadata, Areas, Equipment, Spare Parts, Documents, Drawings and all link/unlink actions are read-only, with the message "This System revision is frozen because its primary Process P&ID has been released for client review. Create a new System revision to make changes." Quotation stage stays fully editable. | tracker 117 |
| BR-29 | **Linked Systems are revision-effective and non-retroactive**: a link defaults to Effective From = the System's current revision, carries forward, and never changes older System revisions. Only a Super Admin can link retrospectively (button "Link Existing Drawing (Retrospective)" on a historical System revision's Drawings tab). | tracker 6, 23 |
| BR-30 | **Linked Systems and Linked Equipment are editable only until the revision is TPS-approved**, then locked ("can no longer be changed — this revision has already been TPS-approved"). The equipment Edit button is disabled only when the linked System has no equipment ("No equipment exists in the linked System(s)"). Equipment tag lists show each tag once. | tracker 5, 107, 108 |
| BR-31 | **Overview status must equal Approval Details status** for every revision of a drawing (R00 to R03 and beyond), including historical and superseded ones, on both routes. | tracker 112 |

### 2.3 Files, supporting files and decision records

| ID | Rule | Src |
|---|---|---|
| BR-40 | **Required file package**: Issue PDF for every type; source file DWG for P&ID and Layout, STP/STEP (or approved native) for Component GA/3D, DWG/DXF/ZIP/ZW1 (configurable list, Super Admin) for Electrical. Type decides the format; Category does not. Status leaves Awaiting File only when every required file is in. | story AC-61–69; tracker 9 |
| BR-41 | **Replace File Package** needs both files together and is unavailable after TPS approval ("the file package can no longer be replaced once this revision has been TPS-approved"). | story AC-75–77; 104 |
| BR-42 | **Supporting Files lock timeline**: before TPS review completes, changes allowed; during the reversal window, blocked (reverse first); after release, fixed (new revision needed); Rejected and Recalled, closed. Default access TPS Internal; promoting to Authorized Access updates the badge; the client sees only promoted files, and direct download URLs are protected too. Carry-forward to a new revision defaults to **nothing selected**. | tracker 103; Phase 5 |
| BR-43 | **Decision Records & Revision Inputs**: absent on Route B; hidden before any decision on Route A; visible to the client; append-only; TPS (Super Admin, Engineer) can add after Approved or Rejected without changing status, package or approval; the **client cannot add after Approved or Rejected** (tracker 104, supersedes the deck's client-write slide); lock when the next revision's release is initiated; amendments need a new revision. | tracker 104; deck s41; Phase 5 |
| BR-44 | **Duplicate drawing rules**: duplicate title allowed with a warning before saving; duplicate Drawing Number not allowed; duplicate revision for the same Drawing Number not allowed; same title + type + category + scope + linked object gives a **stronger** warning (not implemented yet). | tracker 148 |
| BR-45 | **Edit Drawing Title** (pencil in the Actions column). Type and Category are locked after creation and the Drawing Number never changes. The title may be corrected only while the drawing is **Awaiting File** (before TPS review starts, i.e. before both files are uploaded); after that the name is locked and changes go through a new revision. Title is required (UI: "Title is required."), leading and trailing spaces are trimmed, it is saved in upper case, a duplicate of another title shows an inline warning but can be saved, Cancel changes nothing. Each real rename writes one master Audit Log UPDATE with field TITLE, old value, new value and actor; blocked saves write nothing. The server must also reject empty, whitespace-only and over-long titles and a rename after TPS review (HTTP 400 "Title can only be changed while the drawing is still Awaiting File, before TPS review has started"). | tracker 149; Ju Lin 3 Oct; retest 7 Oct |
| BR-46 | **Upload size limit.** Source File and Supporting Files accept up to **15 GiB (16,106,127,360 bytes)** per file; the screen shows "max 15 GB" / "Max 15 GB per file". The server refuses larger files at `large-file-upload-token` (HTTP 400, "This file is N GB, which is over the maximum allowed file size of 15 GB.") before any data is sent; the UI shows it inline under the Source slot and as a toast on Supporting Files. The limit does not depend on role, route or Change Route. The **Issue PDF** is a separate direct upload with **no size note and an effective cap of about 100 MB** (100,000,000 B passes, 104,857,600 B fails with a generic "Upload failed. Please try again."). Replace File Package must replace both files or neither. Exact-copy detection (BR-44) is skipped for files of 1 GiB and larger. | tracker 10, 26; observed 2026-10-29 · Chg |

### 2.4 History, audit, stamps and formats

| ID | Rule | Src |
|---|---|---|
| BR-50 | **Approval-action audits live only inside the drawing**, in the Approval History on the Approval Details tab. They are **not** in the master Audit Log. The master log holds module-level events (login, drawing create and upload, new revision create with reason, rename, project access grant/revoke). | user, 2026-10-08 |
| BR-51 | **Approval History wording**: Route A: "TPS review started", "TPS review completed" (detail "Internal engineering review completed"), "Reversal window started", "TPS review reversed", "Released for Client Review", client "Client approved" or "Client rejected". No "TPS approved" event on Route A. Route B: "TPS approved" (detail "Internal engineering approval completed"), "TPS approval reversed", "TPS Approval Became Effective" (SYSTEM). Only new events use the new labels; old history is not back-filled (client accepted). | tracker 114 |
| BR-52 | **History is role-filtered**: TPS sees every event; the client does not see "TPS Approval Became Effective" and sees client-facing wording. History is most-recent-first, never wiped by reversal. | deck s7–9; tracker 19 |
| BR-53 | **PDF stamp** (downloaded Issue PDF) states the real status and timestamp: e.g. "STATUS: ACTIVE – TPS APPROVED" (Route B), recalled, and "SUPERSEDED – NOT FOR USE, Superseded on [datetime the later revision became Active] (GMT+8), Superseded by R03". A Rejected revision stays Rejected and never becomes Superseded. | deck s4; tracker 98 |
| BR-54 | **Timestamps** in drawing screens: `08 Oct 2026, 14:35 (GMT+8)`. Audit Log list: `08/10/2026, 14:35`. Badges are stored in normal case and shown uppercase by CSS; headings stay normal case. | observed 2026-10-08 |
| BR-55 | **Notifications**: project access email on grant; appointment email when "Eligible for Drawing Approval" is enabled (with an outstanding-approvals summary when relevant); drawing-released email goes only to eligible, project-scoped approvers; external-decision and recall emails notify authorised plant users and copy the TPS project team. "View Project" links go to the Projects page. | deck s42–43; Phase 8 |
| BR-56 | **Master Audit Log visibility by role.** Super Admin sees every event, including logins, user management and Access Profile events (project access grant and revoke with the profile). Engineer sees only relevant project and drawing audit information: no Users module or login events and no Access Profile events, enforced in the API as well as the screen. Whether master-data events (Tag, Equipment, Document, Spare Part) count as relevant is a pending client question. Affiliate and Client see only their own account activity and authorised projects. Login events are always recorded. External users do not get the Audit tab beyond Project Access and requests/renewals. | tracker 166, 132 |
| BR-57 | **External and Client view of Approval Details** is pending a client ruling: whether the tab is shown at all, which parts (final TPS and Client status only, or full history), whether the "Released early via Super Admin override" line is hidden, and whether internal user names are masked as "TPS". Until the client answers, current behaviour (External sees TPS approver names and the full history) is recorded as observed, not as expected. History events must not be duplicated ("Client approved" and "Revision became Active" once each). Internal Details, Add Drawing and the Origin column are already hidden from External and Client. | External Approval Details query, 2026-10-07 |
| BR-58 | **Decided drawings stay in the registers.** A rejected drawing appears only under Rejected (never Outstanding) for Super Admin, Engineer and Client, with the secondary line "↳ R00 active" in the Drawing Register and the Approval Register. The client Approval Register "All" chip includes already-decided drawings. | tracker 88, 97 |

---

## 3. Field and value reference

### 3.1 Add Controlled Drawing (modal title "Add Controlled Drawing", subtext "Creates an official controlled drawing record")

| Field | Type | Required | Allowed values and behaviour |
|---|---|---|---|
| Title | text | yes | Free text. Blank → red outline and "Title is required." |
| Drawing Type | select | yes | `P&ID`, `Layout`, `Component GA/3D`, `Electrical`. Blank → "Drawing type is required." |
| Category | select | yes | Disabled with placeholder "SELECT TYPE FIRST" until a type is chosen. P&ID: Process, Utility, Pneumatic, CIP. Layout: General, Process, Utility, CIP, Electrical, Piping, Foundation / Openings. Component GA/3D: Equipment (auto-locked). Electrical: list not captured. Changing the type clears the category. Blank → "Category is required." |
| Scope | read-only | — | `PROJECT` from the project Drawings tab. `SYSTEM` when created from a System (Component GA/3D only at System level; client decision 7 July, confirmed). |
| Origin | read-only | — | Equals Scope. |
| Revision | read-only | — | `R00`. |
| Client Approval Required | toggle | — | Yes / No. Default and lock depend on project stage (BR-10). |
| Drawing No. (auto-assigned) | read-only, lock icon | — | Placeholder "Select a drawing type to preview the number". Updates when type or category changes. |
| Link to System | multi-select, optional | no | Search box "Search systems…". Row text "`<system code> – <system name>`". Footer "N systems in this project". Zero selections allowed. For Component GA/3D an equipment panel appears after a System is chosen. |
| Buttons | | | `Create Drawing`, `Cancel`. |

### 3.2 Drawing number prefixes

| Type | Category | Prefix | Example |
|---|---|---|---|
| P&ID | Process | `P` | 2607-04-P01 |
| P&ID | Utility | `UT` | 2607-04-UT02 |
| P&ID | Pneumatic | `PN` | 2607-04-PN01 |
| P&ID | CIP | `CIP` | 2607-04-CIP02 |
| Layout | any | `LA` | 2609-01-LA98 |
| Component GA/3D | Equipment | `GA` | 2609-01-GA09 |
| Electrical | any | `EL` | 2607-04-EL01 |

Each P&ID category has its own counter. Other types count per type; category never changes prefix or sequence. Observed sequence width is two digits (`LA97`, `LA98`, `LA00`): see CRT-10.

### 3.3 After creation: initial values

Status badge `AWAITING FILE`; TPS Status `N/A`; Client Status `N/A`; Revision `R00`; Approval History first row "Record created — Revision R00 created". Both TPS and Client actions unavailable.

### 3.4 Approval, route and recall dialogs

| Dialog | Fields | Rules |
|---|---|---|
| Reverse Approval | Reason for reversing approval (required) → "Confirm Reversal" | Inside the 6-hour window only. History "TPS review reversed" (A) or "TPS approval reversed" (B). |
| Override - Release Now | Reason (textarea, required) → "Confirm Override" | Super Admin only. Cannot be undone. History "Released via Super Admin override" with the reason as its comment. |
| Grant Authorized Access (Route B) | optional reason → "Grant Access" | Super Admin only. History "Released for Client Access". Then "Revoke Client Access" appears. |
| Revoke Client Access | reason (required) | History "Client Access Revoked"; TPS Status stays Approved; Reverse and Override do not reappear. |
| Recall From Client Review | Recall Reason (required); checkbox "Notify authorised plant users and close this client-review request"; "Confirm Recall" | Checked: panel "Sent to N authorised plant users" and history "Plant users notified". Unchecked: "Not notified — TPS chose not to notify authorised plant users on this recall." and history "Plant users not notified". |
| Change Route | Current and new requirement; Reason dropdown (5 options, "Other" opens a follow-up text field); confirmation checkbox → "Confirm Change" | Impact message differs per direction. Audit fields: previous and new requirement, reason, changed by, timestamp, resulting access and register visibility. |
| Create New Revision | Issue PDF, source file, Revision Reason (dropdown, e.g. "Design update"), carry-forward picker, link changes → "Create R01" (button reads "Create R<nn>") | Carry-forward defaults to none. Master Audit Log row: CREATE, new revision, revision reason. |

### 3.5 Record Decision Received Outside LiveAccess

| Field | Rule |
|---|---|
| Client Decision | Approved / Rejected toggle |
| Client Representative | required |
| Decision Date | required, **not in the future** |
| Reason(s) and Comments | required when Rejected ("A new revision is required" note) |
| Response Channel | Email, Letter, Messaging App → Decision Record file **required**. Meeting, Phone/Video, In-Person, Other → file optional |
| Decision Summary / Conversation Record | required when no file |
| Decision Record (file) | see channel rule |
| Client Markups / Revision Inputs | optional, with checkbox "No client markup was provided" |
| Notify line | live count, "will notify N authorised plant users after save" |
| Result | modal switches to a confirmation view with one "Close" button; client panel shows "[Rep], [Company] \| Email \| [Date]" and "Recorded by [name] from client evidence"; Plant-user Notification panel shows the real count |

### 3.6 Client response form and Decision Records

| Form | Fields |
|---|---|
| Client "Record client response" | Options: Approved / Rejected (older story also listed Approved with Comments and Revise and Resubmit; not shown in current builds). **Rejected:** Reason(s) required (Technical correction required, Missing information, Mismatch with project scope/specification, Drawing quality/readability issue, Wrong drawing or revision, Other); Comments required; Attachment label without "(optional)" plus helper text; acknowledgement checkbox "I acknowledge…" gates "Record Response". **Approved:** attachment optional. Approval History details: "Authenticated LiveAccess decision \| Revision R0X \| No attachment supplied". |
| Add Decision Record / Revision Input (TPS) | Record Type (Decision Record, Client Markup, Revision Input, Meeting Minutes, Correspondence, Other); Provided By; Record Date; Files; Description/Notes; Access (TPS Internal / Client Access); "Use as input for next revision"; button "Add Record". Success toast "Decision record added successfully"; history "Supporting evidence added by TPS". |
| Decision Record Details modal (View Details) | Record Type, Provided By, Purpose, Description/Notes, Attached File (downloadable), Access, Uploaded/Recorded By, Date and Time ("—" for empty fields). |

### 3.7 File naming and file lists

- Pattern: `{Drawing No.}-{Revision}-PDF.pdf` and `{Drawing No.}-{Revision}-SOURCE.{ext}` (examples: `2609-01-LA98-R01-PDF.pdf`, `2609-01-LA98-R01-SOURCE.dwg`). Supporting files keep their **original** filename.
- Duplicate supporting filename in the same batch or already stored: message "Already added, skipped: `<file name>`" in orange; nothing is added.
- Master Audit Log uppercases the file name in the detail view (`…SOURCE.DWG`); confirm it is display-only.

### 3.8 Registers

- **Project Drawings grid**: Drawing No. (link), Rev, Type, Category, Title, Scope, [Origin when Internal Details is on, between Scope and Linked To], Linked To, Drawing Status (with "↳ Rxx active" pointer), TPS Status, Client Status, Actions. Buttons: Reset Filters, Columns (Select All, Deselect All, Reset Default; Origin disabled until Internal Details is on), Internal Details (TPS only), + Add Drawing (TPS only). Each column has its own filter. Verify exact column order live after any change.
- **Approval Register**: header "Approval Register", subtext "Approval status for all controlled drawings in this project." Columns Drawing No., Rev, Type, Scope, Title, Drawing Status, TPS Status, Client Status, Actions (REVIEW). Chips and default in BR-26.

---

## 4. String registry (exact on-screen wording)

Change here first when wording changes. "Used in" lists scenario IDs to re-run.

| ID | Exact text (DOM case) | Where | Used in |
|---|---|---|---|
| S-01 | `AWAITING FILE` | status badge / Drawing Status | CRT-08, FIL-04 |
| S-02 | `DRAFT / PENDING TPS REVIEW` | header badge | FIL-04, RTA-01, RTB-01 |
| S-03 | `RELEASE SCHEDULED - CLIENT REVIEW IN HH:MM:SS` | header badge, Route A hold | RTA-02 |
| S-04 | `FOR CLIENT REVIEW` | header badge | RTA-05 |
| S-05 | `ACTIVE - CLIENT APPROVED` / `ACTIVE` | header badge (A / B) | RTA-06, RTB-03 |
| S-06 | `REJECTED - NOT FOR USE` | header badge | RTA-08, REV-04 |
| S-07 | `RECALLED - NOT FOR USE` | header badge | RCL-05, REV-04 |
| S-08 | `Pending TPS Review`, `Release Scheduled`, `Review Completed – Approval Scheduled`, `Released for Client Review`, `Approved`, `Recalled from Client Review` | TPS Status | RTA-*, RTB-*, RCL-05 |
| S-09 | `Pending TPS Release`, `Scheduled for client release: [date] (GMT+8)`, `Awaiting Client Response`, `Approved`, `Rejected`, `Drawing Recalled`, `Not Required` | Client Status | RTA-*, RTB-*, RCL-05 |
| S-10 | `TPS Release for Client Review` (A) / `Complete TPS Review` (B) | primary action | RTA-01, RTB-01 |
| S-11 | `Reverse Approval`, `Override - Release Now`, `Confirm Override`, `Super Admin only` (tooltip) | window actions | RTA-03/04, RTB-02 |
| S-12 | `Grant Authorized Access`, `Grant Access`, `Revoke Client Access`, `Released for Client Access` | Route B exposure | RTB-04/05 |
| S-13 | `Record Decision Received Outside LiveAccess`, `Recall From Client Review`, `Confirm Recall` | Route A actions | OUT-*, RCL-* |
| S-14 | `Change Route`, `Confirm Change`, `Client Review Required: Yes/No` | route change | RTE-* |
| S-15 | `Open Approval Review`, `Back to Approval Register`, `Back to Client Approval Register`, `What does approval mean?` | navigation | NAV-* |
| S-16 | `Create New Revision`, `Create R01`, `Replace File Package` | revision / files | REV-*, FIL-06 |
| S-17 | `Selected Revision: R00 — Read-Only`, `This is a frozen historical snapshot. Reference only — no changes can be made here.`, `CURRENT REVISION: R01`, `Superseded — Not for Use. Superseded on: … Replaced by: R01.` | historical revision banner | REV-02, REV-07 |
| S-18 | `It hasn't been released for your review. Check back once TPS has released it.` | client view of unreleased revision | REV-05 |
| S-19 | `You can view this approval request, but you are not authorised to approve or reject drawings for this project. Contact TPS if approval authority is required.` (current) / `You do not have Client Approval Authority for this project. Contact your Super Admin to request access.` (older) | client without authority | RTA-10 |
| S-20 | `This revision has already been approved by the client and can no longer be recalled.` | stale recall | RCL-07 |
| S-21 | `Not notified — TPS chose not to notify authorised plant users on this recall.` / `Sent to N authorised plant users` | recall panel | RCL-04 |
| S-22 | History events: `Record created`, `TPS review started`, `TPS review completed`, `TPS approved`, `Reversal window started`, `TPS review reversed`, `TPS approval reversed`, `Released for Client Review`, `Released via Super Admin override`, `TPS Approval Became Effective`, `Client approval not required`, `Released for Client Access`, `Client Access Revoked`, `Client approved`, `Client rejected`, `Client decision recorded by TPS`, `Plant users notified`, `Plant users not notified`, `Recalled from client review`, `Supporting evidence added by TPS`, `Supporting evidence added by client`, `Approval route changed` | Approval History | HIS-* |
| S-23 | History details: `Internal engineering review completed` (A), `Internal engineering approval completed` (B), `Six-hour reversal period in effect`, `Client approval requested`, `Submitted for internal review`, `Revision R00 created`, `Client access released early via Super Admin override`, `Authenticated LiveAccess decision \| Revision R0X \| No attachment supplied` | Approval History | HIS-* |
| S-24 | `T3 - TPS Internal` (dropdown) / `T3 - INTERNAL ONLY` (register), `T2 - Authorized Access`, `T1 - Public` | visibility | FIL-07, RTB-04, REG-* |
| S-25 | `Title is required.`, `Drawing type is required.`, `Category is required.`, `SELECT TYPE FIRST`, `Failed to create drawing. Please try again.` | create modal | CRT-02, CRT-10 |
| S-26 | `Already added, skipped: <file>` | supporting file duplicate | FIL-09 |
| S-27 | `Linked equipment can be changed until this revision is TPS-approved`, `No equipment exists in the linked System(s)`, `Linked equipment can no longer be changed — this revision has already been TPS-approved` | Linked Objects | LNK-* |
| S-28 | `This System revision is frozen because its primary Process P&ID has been released for client review. Create a new System revision to make changes.` (expected, not shown today) | freeze | SYS-04 |
| S-29 | `REVISION CONTENT` / `DECISION AUDIT TRAIL` badges, `What goes here?` | Supporting Files / Decision Records panels | DEC-*, FIL-07 |
| S-30 | `Approval Register`, chips `All`, `Outstanding`, `Approved / Active`, `Rejected`, `Recalled` | Approvals tab | APR-* |
| S-31 | `Decision record added successfully`, `Approval route changed: No -> Yes` | toast / history | DEC-07, RTE-07 |
| S-32 | `STP/STEP required for Component GA/3D - max 15 GB` (Source File; other types: `DWG required for P&ID/Layout - max 15 GB`), `Max 15 GB per file` (Supporting Files), `PDF required` (Issue PDF, no size) | upload helper lines | FIL-18, FIL-19 |
| S-32b | Since 2026-11-05 the same lines read `… - max 15 GiB`, `Max 15 GiB per file` and `PDF required - max 100 MB` | upload helper lines | FIL-18, FIL-19 |
| S-33 | `This file is <N> GiB, which is over the maximum allowed file size of 15 GiB.` (inline under Source; panel "Failed for other reasons" on Supporting Files; Replace dialog says `15.00 GiB`; was GB before 2026-11-05). Issue PDF: `This file is 110.0 MB, which is over the maximum allowed Issue PDF size of 100 MB.` | size refusal | FIL-22, FIL-23, FIL-27 |
| S-34 | `fileSlot must be 'SourceFile' or 'SupportingFile'.` | API, large-file token | FIL-30 |
| S-35 | `Invalid file type for Source File (Component GA/3D). Allowed: .stp, .step` | API, large-file token | FIL-30 |

---

## 5. Status tables

### 5.1 Route A (Client Approval Required = Yes)

| Stage | Header badge | TPS Status | Client Status | Client sees? | Available actions |
|---|---|---|---|---|---|
| Created, no files | AWAITING FILE | N/A | N/A | No | upload files, Edit title, Change Route |
| Files uploaded | DRAFT / PENDING TPS REVIEW | Pending TPS Review | Pending TPS Release (locked, with helper text) | No | TPS Release for Client Review, Change Route, replace file package |
| 6-hour hold | RELEASE SCHEDULED - CLIENT REVIEW IN HH:MM:SS | Release Scheduled (card: "Completed by [name] · [date]") | Scheduled for client release: [date] (GMT+8) | No | Reverse Approval (SA, Eng), Override - Release Now (SA); Change Route disabled |
| Released | FOR CLIENT REVIEW | Released for Client Review | Awaiting Client Response | Yes (Outstanding) | Record Decision outside LiveAccess, Recall; client Approve/Reject if eligible |
| Client approved | ACTIVE - CLIENT APPROVED | Approved | Approved | Yes | add decision record (TPS), new revision |
| Client rejected | REJECTED - NOT FOR USE | Released for Client Review (reassurance text: TPS approval stays in the audit trail) | Rejected | Yes | add decision record (TPS), new revision |
| Recalled | RECALLED - NOT FOR USE | Recalled from Client Review | Drawing Recalled | Client keeps seeing the recalled revision until the next is released | new revision |
| Later revision active | stamp "SUPERSEDED – NOT FOR USE" | — | — | read-only snapshot | none |

### 5.2 Route B (Client Approval Required = No)

| Stage | Header badge | TPS Status | Client Status | Visibility | Available actions |
|---|---|---|---|---|---|
| Files uploaded | DRAFT / PENDING TPS REVIEW | Pending TPS Review | Not Required | T3 | Complete TPS Review, Change Route |
| Window running (6 h) | DRAFT until effective | Review Completed – Approval Scheduled | Not Required | T3 | Reverse Approval (SA, Eng), Override (SA only); countdown "Time left to reverse: HH:MM:SS" |
| Effective | ACTIVE | Approved (event "TPS Approval Became Effective", SYSTEM) | Not Required | T3, internal only | Grant Authorized Access (SA only) |
| Granted | ACTIVE | Approved | Not Required | T2 | Revoke Client Access (reason) ; client sees it in Drawings tab, **not** in Approvals tab |
| Revoked | ACTIVE | Approved (does not revert) | Not Required | T3 | Grant Authorized Access again |

### 5.3 Revision rules in one place

R00 Active + R01 Draft → registers show R01 as working revision with "↳ R00 active"; client keeps R00. R01 released and authorised → client register switches to R01, R00 → SUPERSEDED (read-only, downloadable). R02 Rejected while R01 Active → R01 stays Active and shows as the active pointer. Recalled revisions stay Recalled.

---

## 6. Test scenarios

Columns: **ID** · **Scenario and input values** · **Expected** · **Role** · **Rule** · **Last result**.

### 6.1 REG — Registers and grids (project Drawings tab)

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| REG-01 | Open project → Drawings. Read columns left to right. | Columns per §3.8; status columns named "TPS Status" / "Client Status". | SA, Eng, Client | §3.8, tracker 0B.2-g | NOT TESTED (re-verify order live) |
| REG-02 | Check Drawing No. cell, Scope cell, Linked To cell for a drawing with no link and one with two systems. | Drawing No. is a link; Scope is a badge; Linked To shows "—" or a comma-separated list. | SA | story AC-03–06 | PASS (2026-08, pt 2) |
| REG-03 | Type `LA` in Drawing No. filter, then Type = Layout, then clear one. | Filters are independent and combine with AND; clearing one keeps the other; empty result shows "No items found matching your filters." | SA | story AC-11–24 | NOT TESTED |
| REG-04 | Columns → Deselect All → Reset Default; Select All. | Applies at once, no save; Origin checkbox disabled until Internal Details is on; Reset restores defaults. | SA | story AC-26–33 | NOT TESTED |
| REG-05 | Click Internal Details. | Origin column appears between Scope and Linked To; equals Scope; button shows active state; click again hides it. | SA, Eng | story AC-34–37 | NOT TESTED |
| REG-06 | Create more than 50 drawings in a project (or open a busy one), scroll. | Known limit: about 50 rows render, no pagination, filters work only on rendered rows. Record the count; use Title filter to find new rows. | SA | tracker round 3 | KNOWN GAP |
| REG-07 | Client and External open System → Drawings tab. | Only Reset Filters and Columns; no Internal Details, no + Add Drawing. | Client | tracker 17 | PASS (2026-09-14; empty-state only, repeat with rows and a true External) |
| REG-08 | Drawing with R00 Active and R01 Draft. | Status cell shows "DRAFT" and "↳ R00 active". | SA | BR-22 | PASS (2026-10-07, LA97) |
| REG-09 | R02 Rejected while R01 Active. | Rejected row shows "ACTIVE → R01" in both registers. | SA, Client | tracker 97 | NOT TESTED |
| REG-10 | System → Drawings after a new revision exists. | Shows the same revision as the Approval Register and Project Drawings (R01), not R00. Client view too. | SA, Client | tracker 94, 96 | NOT TESTED |
| REG-11 | Return from a drawing to the grid after filtering. | Filters and column settings are preserved. | SA | story AC-45 | NOT TESTED |
| REG-12 | Click a Drawing No. as client. | Opens the drawing (observed 2026-10). Older note said text only; re-verify. | Client | tracker round 5 | PASS (2026-10-08) |

### 6.2 CRT — Create drawing

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| CRT-01 | + Add Drawing. | Modal "Add Controlled Drawing" with subtext "Creates an official controlled drawing record"; fields per §3.1. | SA, Eng | §3.1 | PASS (2026-10, pt 8, 107g) |
| CRT-02 | Click Create Drawing with Title blank; with no type; with type but no category. | Red outline and S-25 messages; modal stays open; no record created. | SA | story AC-106–110 | NOT TESTED |
| CRT-03 | Pick each type; read the Category list. | Lists exactly as §3.1; changing type clears category; GA/3D auto-locks Equipment. | SA | §3.1 | NOT TESTED |
| CRT-04 | Pick P&ID + Utility, then Layout + Piping, then GA/3D, then Electrical. | Previews `…-UTnn`, `…-LAnn`, `…-GAnn`, `…-ELnn`; read-only with lock icon; category change under Layout/GA/Electrical never changes prefix or sequence; P&ID categories have separate counters. | SA | §3.2 | NOT TESTED |
| CRT-05 | Open modal from project Drawings; from a System Drawings tab. | Project: Scope and Origin PROJECT, Revision R00 locked. System: Component GA/3D only, other types greyed, Scope SYSTEM. | SA | tracker 1 | PASS (2026-08, closed) |
| CRT-06 | Title `AUTOMATION TEST demo 123456`, Type Layout, Category General, Client Approval Required Yes, no system. Create. | Row appears without reload: R00, LAYOUT, GENERAL, PROJECT, Linked To "—", AWAITING FILE, TPS N/A, Client N/A. | SA | §3.3 | PASS (2026-10-07/08) |
| CRT-07 | Link to System: type "P0" in search; select P02 and P03; create. | List shows "code – name"; footer count; Linked To shows both, comma separated; zero selections also allowed. | SA | story AC-131–136 | PASS (2026-09-30, pt 108) |
| CRT-08 | New drawing after creation: open Approval Details. | S-01, TPS N/A, Client N/A; first history row "Record created / Revision R00 created". | SA | §3.3 | PASS |
| CRT-09 | Defaults by stage: set 2609-01 to Quotation, open modal; set to In Execution, open modal; create an auto P&ID. | Quotation: toggle locked at No. Execution: default No, can flip to Yes; auto P&ID defaults Yes (and No when created in Quotation). Existing drawings unchanged by a stage change. Restore the stage afterwards. | SA | BR-10 | PARTIAL (Phase 8 flows; pt 150 shows Quotation-created drawings misbehave on route change) |
| CRT-10 | Create Layout drawings until the number runs out (observed after LA97, LA98, LA00). | Expected: a clear number or an explicit error when the series is full. Observed: "Failed to create drawing. Please try again." with the preview still showing LA00. | Eng | §3.2 | OPEN FINDING (2026-10-08, unexplained; ask dev what follows LA99) |
| CRT-11 | Duplicate title: create a drawing with a title that already exists (also with different case or extra spaces). | Inline warning while typing: "A controlled drawing with the same title already exists in this project. Existing drawing: <no>-R00 — \"<title>\". You may continue if this is a separate drawing."; saving creates a second drawing with a new number. Same title + type + category + scope + linked object must give a **stronger** warning (suggested: "An identical controlled drawing already exists in this project (same title, type, category, scope and linked object). This may be a duplicate…", red or orange style, still allows continuing). | SA, Eng | BR-44 | PARTIAL: title-only warning PASS (case and space variants too); stronger warning FAIL, same yellow text whether system, other system or none is chosen (2026-10-01, `point148-*.spec.ts`) |
| CRT-12 | Replay the create call with an existing Drawing Number (five forms), and create-revision with the existing revision label R04, and forced R03 and R04. | Number is auto-assigned and ignored if supplied (LA67 supplied, LA68 to LA72 assigned). Revision replays return HTTP 409 "The current revision must be TPS-approved and released before a new revision can be created." | SA, Eng | BR-44 | PASS (2026-10-01) |
| CRT-13 | Project-level GA/3D with 1 System + 1 equipment tag; then 2 Systems + 1 tag each. | 1 System: tag saved to Linked Objects. 2 Systems: expected both saved; observed 0 saved (data loss) and Parent System shows one only. | SA | tracker 25 | 1 System PASS; 2 Systems FAIL (2026-08-21, `2607-04-GA22`, re-verify) |
| CRT-14 | Edit Drawing Title on an Awaiting File drawing (LA93, LA95): ` p149 aud step one ` (spaces), same title again, `Special chars <b>x</b> 日本`, another drawing's title, 150 characters, empty, 5 spaces, Cancel. | Valid rename: toast "Title updated successfully", list updated, spaces trimmed, saved in upper case. Empty and whitespace: "Title is required.", nothing sent. Duplicate: inline warning, save allowed. Special characters, HTML and emoji saved as plain text. Cancel: no request. One audit UPDATE (field TITLE, old, new, actor) per real rename; Super Admin rename logged with the Super Admin as actor. **Open defects:** (1) server accepts empty, whitespace-only, 1,000 and 5,000 character titles (only null gets 400) and the modal has no max length; (2) saving an unchanged title still says "Title updated successfully" and writes an audit entry with old = new (5 saves = 5 entries); (3) a long title pushes the New Value column out of the audit popup. Esc does not close the modal (Cancel does). | SA, Eng | BR-45 | PARTLY FIXED (2026-10-07): UI, lock, audit values PASS; defects 1 to 3 FAIL; Client Admin NOT TESTED (no access to 2609-01) |
| CRT-15 | Pencil on Draft / Pending TPS Review, Released, Approved, Active and Rejected drawings; API rename on those (LA89 locked, id 396). | No pencil on any of them. API returns HTTP 400 with the Awaiting File message and writes no audit entry. | SA, Eng | BR-45 | PASS (2026-10-07) |
| CRT-16 | TPS Affiliate tries to create a drawing or revision. | Not possible (control hidden or server 403). | Affiliate | AM3 | PARTIAL (AM3: 2 gaps, one on supporting-file delete) |

### 6.3 FIL — Files and Supporting Files

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| FIL-01 | Open an Awaiting File drawing. | Panel "File package required": "Upload both the Issue PDF and the Source File to move this drawing to Draft." Two zones ISSUE PDF and SOURCE FILE. | SA, Eng | story AC-59–60 | PASS (used in every create flow) |
| FIL-02 | Upload `test-data/calibration-certificate-rev1.pdf` as Issue PDF and `primary-pid-source-file/DRAWING-SOURCE.dwg` as source on a Layout. | Accepted; after the last required file the status becomes S-02. | SA, Eng | BR-40 | PASS (2026-10) |
| FIL-03 | GA/3D: Issue PDF + `component-source-file/DRAWING-SOURCE.stp`. Electrical: PDF + DWG. | Accepted per type; wrong type (for example `.stp` on a Layout) is rejected with a message naming the expected format. | SA | BR-40 | PASS for GA/3D (2026-10-08); wrong-type message NOT TESTED |
| FIL-04 | Upload only the PDF. | Status stays AWAITING FILE. | SA | story AC-68 | NOT TESTED |
| FIL-05 | Read uploaded file names. | `{Drawing No.}-{Rev}-PDF.pdf` and `…-SOURCE.{ext}`, each with a download icon. | SA | §3.7 | PASS |
| FIL-06 | Replace File Package before approval; after TPS approval. | Before: both files required together, same validation, status unchanged, no new revision. After: control gone with the message "the file package can no longer be replaced once this revision has been TPS-approved". | SA, Eng | BR-41 | PASS after approval (2026-09-30, pt 104); before-approval NOT TESTED |
| FIL-07 | Supporting Files: upload one file, default access, promote to Authorized Access; log in as client. | Default TPS Internal; promote updates the badge live; client sees only promoted files; a direct download URL for an internal file is rejected. | SA, Client | BR-42 | PARTIAL (Phase 5 flows, execution report) |
| FIL-08 | Supporting Files timeline: change before TPS review completes; during the window; after release; on Rejected or Recalled. | Allowed; blocked (reverse first); fixed (new revision needed); closed. Locked wording says "release", not "TPS approval". | SA, Eng | BR-42 | PASS (2026-09-30, pt 103) |
| FIL-09 | Select `TESTFILE.pdf` twice in one batch, then again after committing it. | S-26 both times; one copy only. | SA | tracker 11 | PASS (2026-08-18) |
| FIL-10 | Create New Revision: look at the carry-forward picker. | Nothing selected by default; R00 files stay locked and visible. | SA | BR-42 | NOT TESTED (Flow G step 1) |
| FIL-11 | Electrical drawing → "Manage accepted formats". | Lists DWG, DXF, ZIP, ZW1 with an Add control (Super Admin). **Do not submit the Add form** (edits global config). | SA | tracker 9 | PASS (read-only) |
| FIL-12 | Download the Issue PDF in each state (Route B active, recalled, superseded). | Stamp wording per BR-53 with the real time. Needs a real PDF fixture (current fixtures are plain-text placeholders). | SA | BR-53 | BLOCKED (pt 81) |
| FIL-13 | Affiliate uploads and deletes a supporting file on an open revision. | Upload OK; delete before lock expected to work. Observed delete returns 403 with no UI error. | Affiliate | AM3 | FAIL (2026-09-28) |
| FIL-14 | Upload size limit (overall). | 15 GB shown and enforced on Source File and Supporting Files; Issue PDF consistent with that. | SA | BR-46, tracker 10 | PARTIAL (2026-10-29): Source and Supporting enforce 15 GiB; Issue PDF has no note and a ~100 MB cap (F-10-01, F-10-06); label GB vs enforced GiB (F-10-08). Superseded decision: see C-16. **Retest 2026-11-05:** labels now read "15 GiB"; Issue PDF slot says "max 100 MB" and refuses 110 MiB on selection; a file at exactly 104,857,600 B still fails after about 80 s with a generic message (RT-D3d, section 6 of `client_feedback_10_test_cases.md`) |
| FIL-18 | New GA/3D drawing: read the Source File and Supporting Files helper lines. | "STP/STEP required for Component GA/3D - max 15 GB" and "Max 15 GB per file" (S-32). | SA | BR-46 | PASS (2026-10-29), auto |
| FIL-19 | Read the Issue PDF helper line. | A maximum size is stated, like the other two slots. | SA | BR-46 | FAIL (2026-10-29): only "PDF required" (F-10-01). **FIXED 2026-11-05**: "PDF required - max 100 MB" (RT-D3a) |
| FIL-20 | Source: 15,000,000,001 B and exactly 15 GiB; Source and Supporting 15 GB − 1, 15 GB, 15 GiB − 1 (Azure blocked). | Accepted; token 200; upload starts; no size message. | SA | BR-46 | PASS (2026-10-29), auto. Full transfer not run |
| FIL-21 | Select a 20 GB Source file. | A warning at selection, or at least none that blocks wrongly. | SA | BR-46 | INFO (2026-10-29): staged with "Confirm Upload" enabled; refusal only after Confirm (F-10-09), auto |
| FIL-22 | Source and Supporting: 15 GiB + 1 byte, 16 GB, 20 GB. | 15 GiB + 1 and 20 GB refused (400, S-33), 16 GB accepted. Nothing uploaded. | SA | BR-46 | PASS (2026-10-29), auto |
| FIL-23 | Read the refusal text for 15 GiB + 1. | States a size larger than the limit. | SA | BR-46 | FAIL (2026-10-29): "This file is 15 GB, which is over … 15 GB" (F-10-02), auto `test.fail`. **STILL FAILS 2026-11-05 (RT-D4)**: now "This file is 15 GiB, which is over the maximum allowed file size of 15 GiB." (API body and Source inline message) |
| FIL-24 | Supporting Files: refused 20 GB file. | Visible message; the queue is not left in a broken state. | SA | BR-46 | PASS for the toast; queue part see FIL-25 (2026-10-29), auto. 2026-11-05 (RT-D2): refusal is now a "Failed for other reasons (1)" panel that stays until closed |
| FIL-25 | Supporting Files: read the queue after a refusal. | The refused file is removed or marked and does not block later uploads. | SA | BR-46 | FAIL (2026-10-29): stays queued, re-sent on every Upload click (F-10-03). **FIXED 2026-11-05 (RT-D2)**: queue empty after the refusal, a later valid file uploads, refused file not re-sent |
| FIL-26 | API token call with no or garbage token. | 401. | none | BR-46 | PASS (2026-10-29), auto |
| FIL-27 | API boundary: 15 GiB − 1, 15 GiB, 15,000,000,001 → 200; 15 GiB + 1, 20 GB, 1 TB, int64 max → 400. | as listed | SA | BR-46 | PASS (2026-10-29), auto |
| FIL-28 | API `fileSize` "abc", 1.5, null. | 400. | SA | BR-46 | PASS (2026-10-29), auto (text is a model-binding error) |
| FIL-29 | API `fileSize` −1 or missing. | 400. | SA | BR-46 | FAIL (2026-10-29): 200 with a SAS token (F-10-04). **FIXED 2026-11-05 (RT-D5)**: 400 "File size must be greater than zero." for −1, missing, 0 and "-5" |
| FIL-30 | API slot and extension: `IssuePdf`, `Foo`, `evil.exe` as Source. | 400 with S-34 / S-35. | SA | BR-40, BR-46 | PASS (2026-10-29), auto |
| FIL-31 | API limit as Engineer and Affiliate. | Same 200 / 400. | Eng, Affiliate | BR-46 | PASS (2026-10-29), auto |
| FIL-32 | Replace File Package with a new PDF and an oversize Source. | Neither file changes (BR-41). | SA | BR-41, BR-46 | FAIL (2026-10-29): Source refused, new Issue PDF stored (F-10-05). **FIXED 2026-11-05 (RT-D1)** for the oversize Source: refused after Confirm Replace, no upload/token/finalize call; **open gap F-10-11 (RT-D1b)**: if the Issue PDF POST fails after the Source was finalized nothing is rolled back |
| FIL-33 | Issue PDF 50 MB, 75 MiB, 100,000,000 B. | Accepted. | SA | BR-46 | PASS (2026-10-29), `P10_REAL=1` |
| FIL-34 | Issue PDF 100 MiB (104,857,600 B). | Accepted, or refused with a message naming the limit. | SA | BR-46 | FAIL (2026-10-29): about 80 s then `net::ERR_FAILED` and a generic message (F-10-06), `P10_REAL=1` + `test.fail`. **STILL FAILS 2026-11-05 (RT-D3d)**: 80.7 s, then "Upload failed. Please try again."; 110 MiB is refused at once with a message and 100,000,000 / 100,000,001 B are accepted |
| FIL-35 | Real commits: Issue PDF 1 MB, Source 101 MB, Supporting 1 MB / 101 MB / 1 GiB. | Stored; Awaiting File → Draft after both package files; timings per `client_feedback_10_test_cases.md` §2.6. | SA | BR-40 | PASS (2026-10-29), probe |
| FIL-36 | Exact-copy guard by size: 101 MB duplicate; 1 GiB and larger. | Refused in both cases. | SA | BR-44, BR-46 | PARTIAL (2026-10-29): 101 MB refused; ≥ 1 GiB skipped, `contentHash: null` (F-10-07), probe |
| FIL-37 | Replace File Package: same PDF again; Source exactly 15 GiB. | 409 duplicate; token 200. | SA | BR-41, BR-44 | PASS (2026-10-29), probe |
| FIL-38 | Change Route No → Yes, then Supporting 20 GB and 15 GiB. | Same 400 / 200. | SA | BR-09, BR-46 | PASS (2026-10-29), probe |
| FIL-39 | Storage unreachable during an accepted upload. | An error appears, retries stop with a message. | SA | BR-46 | INFO (2026-10-29): "Uploading… 0%" with Cancel for the 9 to 12 s observed, probe |
| FIL-40 | API hygiene: body/URL revision mismatch, `../` in the file name, 400-character name, missing revision. | Refused or sanitised; 404 for a missing revision. | SA | BR-46 | INFO (2026-10-29): all accepted (200), missing revision 400 (F-10-10), probe. Not run: full 15 GiB transfer, size spoof at finalize, locked revisions, Client/External, cross-project, R01 carry-forward |
| FIL-15 | Promote supporting docs after release. | Button disabled or an error shown, never a silent no-op. | SA | tracker 106b | NOT TESTED |

### 6.4 RTA — Route A (client approval required)

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| RTA-01 | New drawing Yes, files uploaded. Open via Approvals → REVIEW. | Badge S-02; primary button "TPS Release for Client Review" with helper text; Client card "Pending TPS Release" with helper text. | Eng, SA | BR-01 | PASS |
| RTA-02 | Click TPS Release for Client Review. | Badge becomes the live countdown S-03; TPS "Release Scheduled", card "Completed by [name] · [date]"; Client "Scheduled for client release: [date] (GMT+8)"; Reverse shows two helper lines and a "Time left to reverse" badge; Override disabled for non-Super-Admin. Client sees nothing. | Eng | BR-04/06 | PASS (Flow B) |
| RTA-03 | Reverse Approval with reason "QA reversal". | Returns to S-02; history "TPS review reversed" with the reason; drawing editable again. | Eng, SA | BR-04 | PASS (2026-09-30, pt 114b) |
| RTA-04 | Override - Release Now with reason "QA override". | Badge "FOR CLIENT REVIEW"; TPS "Released for Client Review", card gains "Released for client review: [time]" and the blue "Released early via Super Admin override" line; Client "Awaiting Client Response"; history "Released for Client Review" and "Released via Super Admin override" (comment = reason). | SA | BR-04 | PASS (2026-10-08) |
| RTA-05 | Engineer opens the window screen. | Override visible but disabled (title "Super Admin only"); Reverse enabled. | Eng | BR-04 | PASS (2026-09-21, pt 86b) |
| RTA-06 | Eligible client approves with no attachment. | Badge S-05; TPS "Approved"; Client "Approved"; history "Authenticated LiveAccess decision \| Revision R0X \| No attachment supplied"; no "TPS approved" event on Route A. | Client (eligible) | BR-51 | PASS (client approval completed on 2609-01-LA56-R00, 2026-09-30; status logic also seen on LA01, pt 114d) |
| RTA-07 | Eligible client selects Rejected: tick "Technical correction required", comment "Point test reject", tick acknowledgement, Record Response. Before that, click Record Response with nothing filled. | Empty: stays on form with an error. Attachment label has no "(optional)"; helper text shown; submit disabled until the acknowledgement is ticked. | Client (eligible) | §3.6 | Submission PASS (2026-10-08); label, helper and empty-submit checks PASS in Flow B (2026-09) and re-checked in pt 150 specs |
| RTA-08 | After rejection. | Badge S-06; TPS Status stays "Released for Client Review" with the reassurance line; Client "Rejected" with reason(s), comment, "Recorded by: ROGGER_CLIENT"; history "Client rejected" (View Details shows the selected reason); previous Active revision stays Active. | SA, Eng | BR-51 | PASS (2026-10-08) |
| RTA-09 | Point 154: eligible client opens a released drawing, selects Rejected, ticks "Technical correction required", writes a comment, ticks the acknowledgement, then clicks Record Response twice quickly with the network throttled (slow 3G). Repeat for Approved. | Exactly one decision is recorded: one "Client rejected" (or "Client approved") history row, one Client Status change. The second click is ignored or the button is disabled while the request is in flight. No error shown to the client. | Client | BR-14 | UNKNOWN (spec `zz-point154-*.spec.ts` exists; no result recorded in the repo) |
| RTA-16 | Two eligible approvers open the same released drawing; both submit within seconds (one Approved, one Rejected). | The first valid decision is recorded; the second approver gets a message that the request is already closed; history has one decision. | Client x2 | BR-14 | NOT TESTED |
| RTA-10 | Client without approval authority opens a released drawing. | Full read-only TPS/Client status and history; no Approve/Reject; message S-19; TPS-internal sentence ("Client can approve or reject in LiveAccess. If the decision arrives by email, letter or meeting, TPS records it here.") is **not** shown. | Client | BR-11, tracker 85 | PASS (2026-09-21) |
| RTA-11 | Eligible client sees the same drawing (grant ROGGER_CLIENT access with "Eligible for Drawing Approval" ticked). | Same read-only TPS data plus Approve/Reject controls; External role sees the identical structure. | Client | BR-11 | PASS for ROGGER_CLIENT (2026-10-08, reject recorded); True External role NOT VERIFIED |
| RTA-12 | Two eligible approvers; one decides. | Second approver is told the request is closed; one record only. | Client | BR-11 | NOT TESTED |
| RTA-13 | Stale page: open Approval Details, let Super Admin override in another session, then Reverse on the stale page. | Message "Drawing has already been released to client" (not a hang). | SA | BR-05, tracker 105 | NOT TESTED |
| RTA-14 | Client-visible history. | Hides "TPS Approval Became Effective"; shows client-facing wording; client register shows the drawing only after release. | Client | BR-52 | PARTIAL |
| RTA-15 | Client opens a Quotation-created drawing (route changed to Yes) from the Client Approval Register, selects Approved, Record Response. | Client Status Awaiting Client Response before, Approved after (see RTE-07). | Client | BR-09 | FAIL (2026-10-01, LA74): NOT REQUIRED before and after; approval itself is recorded ("Client response recorded successfully", ACTIVE - CLIENT APPROVED, "Client approved", "Revision became Active") |

### 6.5 RTB — Route B (no client approval)

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| RTB-01 | Drawing with No; Approval Details as TPS. | Button "Complete TPS Review" with no helper text; Client Status "Not Required". Click it. | Eng, SA | BR-02 | PASS (2026-10-08) |
| RTB-02 | After clicking: Engineer and Super Admin each open the page. | Both see Reverse Approval; only Super Admin can use Override; countdown "Time left to reverse"; history "TPS approved / Internal engineering approval completed", "Reversal window started", "Client approval not required". | Eng, SA | BR-04, BR-51 | PASS (2026-09-21, 2026-09-30 pt 114f) |
| RTB-03 | Override - Release Now. | At once: system event "TPS Approval Became Effective", TPS "Approved", badge ACTIVE. Still internal (T3). | SA | BR-02 | PASS (2026-09-21) |
| RTB-04 | Super Admin opens Approval Details; then Engineer. | Super Admin: "Grant Authorized Access" button. Engineer: no such button. Grant dialog, "Grant Access" → "Released for client access: [time]", "Released via Grant Authorized Access by [name]", button becomes "Revoke Client Access". | SA, Eng | BR-03 | PASS (2026-09-21, 2026-10-07) |
| RTB-05 | Revoke Client Access with reason; then grant again. | Client loses access; "Client Access Revoked" visible both sides; TPS Status stays Approved; Reverse and Override do not return; regrant works. | SA | §3.4 | PASS (Flow A, execution report) |
| RTB-06 | Client opens project Drawings and Approvals after the grant. | Drawings: row ACTIVE / APPROVED / NOT REQUIRED, downloadable. Approvals tab: "No items found matching your filters." | Client | BR-26 | PASS (2026-09-21) |
| RTB-07 | Search every stage for a "Release to Client Access" button. | None exists. | SA, Eng | BR-03 | PASS (2026-09-21) |
| RTB-08 | Engineer tries to release to the client by any route (including API). | Not possible; only Super Admin may grant. | Eng | tracker 109 | PASS |
| RTB-09 | Create the drawing while the project is in Quotation, then Change Route No→Yes. | Client Status moves from Not Required to Pending TPS Release everywhere. | SA | tracker 146, 150 | 146 PASS on a normal drawing; 150 FAIL on a Quotation-created drawing (2026-10-01) |

### 6.6 OUT — Record decision received outside LiveAccess

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| OUT-01 | Open a released Route A drawing as TPS and as client. | Button visible to TPS only. | SA, Eng, Client | BR-08 | PASS |
| OUT-02 | Channel Email, no file. | Submit disabled until a Decision Record file is attached. | SA | §3.5 | PASS (Flow D) |
| OUT-03 | Channel Meeting, no file, then summary entered, then cleared. | Summary alone enables submit; clearing disables again with "No written decision record available". | SA | §3.5 | PASS (Flow D) |
| OUT-04 | Decision Date = tomorrow. | Rejected with a validation message. | SA | BR-08, tracker 106a | NOT TESTED |
| OUT-05 | Approved: Email, Decision Record file + 2 markup files, Client Representative "Rogger Cliff (QA)". | Confirmation view with the single Close button; badge S-05; history "Client decision recorded by TPS" then "Plant users notified"; markups under "Submitted with Client Decision" (Provided By Client); client card "[Rep], [Company] \| Email \| [Date]" and "Recorded by [name] from client evidence"; notification panel shows the real count, no retry button. | SA | §3.5 | PASS (Flow D, 2026-09) |
| OUT-06 | Rejected: reason "Technical correction required", comments, file. | "A new revision is required" note; badge S-06; history row "Rejected by [rep] via Email". No "TPS approved" event. | SA | BR-51 | PASS (2026-09-30, pt 114e) |
| OUT-07 | Direct client response on a third drawing. | Unaffected by the new modal. | Client | Flow D 12 | PASS |

### 6.7 RCL — Recall

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| RCL-01 | Open a released drawing as TPS and as client. | "Recall From Client Review" (red outline) beside Record Decision; absent for client. Engineer can use it. | Eng, SA, Client | BR-07 | PASS |
| RCL-02 | Auto-created System Process P&ID. | No Recall. | SA | BR-07 | PASS (Flow E) |
| RCL-03 | Open Recall with no reason. | "Confirm Recall" disabled until a reason is typed ("Point test recall"). | SA | BR-07 | PASS |
| RCL-04 | Recall with the notify box ticked; recall another with it cleared. | Ticked: "Sent to N authorised plant users" and "Plant users notified" (N matches the Record-Decision count). Cleared: S-21 explicit "Not notified" and "Plant users not notified". | SA | §3.4 | PASS (2026-09-21, pt 82; 2026-10-08) |
| RCL-05 | After recall. | Badge S-07; TPS "Recalled from Client Review" on Overview and Approval Details; Client "Drawing Recalled" with who, when, reason; history "Recalled from client review" (red dot, both sides); client cannot respond; removed from Outstanding lists. | SA | BR-07 | PASS (2026-09-21 pt 80; 2026-10-08) |
| RCL-06 | Try to recall during the hold. | No Recall button. | SA | BR-07 | PASS |
| RCL-07 | Stale page: another session records Approved; recall on the stale page. | S-20. On a fresh Approved drawing the Recall button does not render. | SA | BR-07 | PASS (2026-09-21, pt 83) |
| RCL-08 | Approval Register "Outstanding" chip after recall. | Recalled drawing not listed. Known gap: the Outstanding chip may still count it. | SA | BR-26 | KNOWN GAP |
| RCL-09 | Create a new revision on the recalled drawing; reopen the recalled revision. | Allowed; old revision keeps "Drawing Recalled" in its history; stays Recalled. | Eng | BR-07, BR-22 | PASS (2026-10-08, GA09) |
| RCL-10 | Downloaded PDF stamp after recall. | "RECALLED — NOT FOR USE" style stamp. | SA | BR-53 | BLOCKED (pt 81) |

### 6.8 RTE — Change Route

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| RTE-01 | Open a fresh unapproved drawing from Approvals → REVIEW, then from the Drawings tab, a System tab and as client. | "Change Route" next to "Client Review Required: Yes/No", only in Approval Review mode for TPS. | SA, Eng | BR-09 | PASS (Flow F) |
| RTE-02 | Open the modal on a Yes drawing. | Shows the real current value and the exact Yes→No impact message. | SA | BR-09 | PASS |
| RTE-03 | Confirm with no reason; choose "Other" with no text; no checkbox. | Blocked each time. | SA | BR-09 | PASS |
| RTE-04 | Yes→No with a reason and the checkbox. | Approve button text, Client panel and register membership update live; T3. | SA | BR-09 | PASS (2026-10-01, pt 146) |
| RTE-05 | No→Yes. | Client Status "Pending TPS Release" on review page, Approval Details, Drawings list and Register; Overview field Yes; history "Approval route changed: No -> Yes". | SA | tracker 146 | PASS (2026-10-01, LA58) |
| RTE-06 | After TPS approves. | Button disabled with the exact tooltip; stale-page attempt rejected by the server. | SA | BR-09 | PASS (2026-10-01, pt 150 guard) |
| RTE-07 | Drawing created while the project stage is Quotation (set 2609-01 to Quotation, create Layout / General with Client Approval Required No, upload files, restore In Execution), then Change Route "Client approval now required", TPS Release, Super Admin Override, client opens and approves. | Client Status follows the route on every screen: Pending TPS Release before release, Awaiting Client Response after, Approved after the client approves; badge FOR CLIENT REVIEW, not ACTIVE; explanation never says "Created during Quotation stage — client approval not required". Same on review page, Approval Details, Drawings list, Approval Register and client view. | SA, Eng, Client | BR-09, BR-10 | **FAIL** (2026-10-01, LA74): review page and client view show NOT REQUIRED next to Approve/Reject, badge ACTIVE, still NOT REQUIRED after the client approves; Drawings list and Register show AWAITING CLIENT RESPONSE (screens disagree). Normal drawings LA73 and LA79 PASS. Fix direction: derive Client Status from the route, not the creation-stage flag; decide with the client whether Quotation drawings are exempt |
| RTE-09 | After TPS release, send Change Route straight to the server (same value, and flipped to No). Also click Confirm Change with no reason, and with a reason but no tick. | Route stays unchanged and the server returns a clear 4xx (e.g. 409) with a message. The dialog says what is missing. | SA, Eng | BR-09 | PARTIAL (2026-10-01): route stays Yes (PASS) but the server returns **HTTP 500 with an empty body** (FAIL); dialog ignores the click with no inline message and the button is not disabled (minor) |
| RTE-08 | New revision after a change. | Gets its own fresh window. | SA | BR-09 | PASS (Flow F) |

### 6.9 DEC — Decision Records & Revision Inputs

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| DEC-01 | Route B drawing. | Section never shown. | SA | BR-43 | PASS |
| DEC-02 | Route A before any decision. | Section hidden. | SA | BR-43 | PASS |
| DEC-03 | Client approves with no attachment; another rejected with one attachment. | Collapsed summaries: "No attachment supplied. The authenticated client action is the decision record…" and "Client markup (1) submitted directly…". | SA | Flow C | PASS |
| DEC-04 | Open Register; Hide. | Table plus "Append-only and linked to R0X"; client's file under "Submitted with Client Decision"; Hide collapses. | SA | Flow C | PASS |
| DEC-05 | View Details on a row. | Modal with the 8 fields of §3.6; "—" for empty ones; file downloads. | SA | tracker 77 | PASS (2026-09-21) |
| DEC-06 | Client on an Approved drawing; client on a Rejected drawing. | No add control anywhere; register read-only. | Client | BR-43 | PASS (2026-09-30, pt 104a/c) |
| DEC-07 | TPS adds a Decision Record (Provided By TPS, Purpose "QA…", Access Client Access) on an Approved drawing. | Toast S-31; history "Supporting evidence added by TPS"; TPS and Client Status still Approved; package files unchanged and locked. Also present on Rejected. | SA | BR-43 | PASS (2026-09-30, pt 104b/c) |
| DEC-08 | Provided By = Client, entered by TPS; Access = TPS Internal. | Provider and enterer tracked separately; internal record absent from the client view. | SA, Client | Flow C | PASS |
| DEC-09 | Historical revision (R00) after R01 exists. | Register stays open until R01's release is initiated; then "Add" is replaced by a locked message; R01's own records unaffected. | SA | BR-43 | PASS (Flow G) |
| DEC-14 | Empty register in Revision History. | "None recorded/attached" message, no blank or error. | SA | Flow H | PASS |

### 6.10 REV — Revisions and snapshots

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| REV-01 | Revision History on a 2-revision drawing. | Every row expands into drawing package, Supporting Files and Decision Records; "Revision basis: [reason]"; "View R00 Decision Records" shortcut (not on the first revision) expands, scrolls and highlights R00. | SA | Phase 6 | PASS (Flow H); BUG-H1 reported earlier |
| REV-02 | Click R00 on a drawing that has R01. | Banner S-17 across Overview, Linked Systems/Objects, Approval Details; no upload or replace controls; works for a non-P&ID type. | SA | tracker 14/15 | PASS (2026-08-19/21) |
| REV-03 | Same as client. | Frozen snapshot banner, no blank "isn't available" page. | Client | tracker 14 | PASS (2026-08-21, Active R00) |
| REV-04 | R00 (Rejected) and R00 (Recalled) after R01 is created: read the TPS Status card, Client Status card and Approval History (Engineer and Super Admin). | Decision, reviewer, timestamps, override line, client reason or recall reason, and all history rows remain. Header badge stays REJECTED / RECALLED. | SA, Eng | BR-20 | PASS (2026-10-08, LA00 and GA09) |
| REV-05 | Client opens R01 while it is Draft / Pending TPS Review. | S-18 with only "Go Back" on every tab. | Client | BR-23 | PASS (2026-10-07) |
| REV-06 | Client clicks R01's file and R00's file in Revision History while R01 is unreleased. | R01: 403, nothing downloads. R00: downloads `…-R00-PDF.pdf`. R01's file name is **not** expected in the list. | Client | BR-23 | R00 PASS; R01 403 PASS; name hidden FAIL (minor, 2026-10-07) |
| REV-07 | Create R01 on an Active Route B drawing. | Engineer: "DRAFT / PENDING TPS REVIEW"; R01 own record (history "TPS review started", "Record created"); R00 stays Active and client-visible; super admin sees "R00 active" and T3. Master log row CREATE with reason. | Eng | BR-20/22/23 | PASS (2026-10-07) |
| REV-08 | Release R01 (Complete TPS Review → Override → Grant Authorized Access). Client opens the register, Revision History, both PDFs, R00. | Register shows R01 ACTIVE / APPROVED; Revision History R01 ACTIVE, R00 SUPERSEDED; R01 PDF 200; R00 PDF 200; R00 opens as read-only snapshot with "CURRENT REVISION: R01". | Eng, SA, Client | BR-23 | PASS (2026-10-08) |
| REV-09 | Awaiting-client-response drawing: try Create New Revision. | Blocked with the reason and a pointer to create a new System revision. | Eng | BR-21 | NOT TESTED (tracker 93, 100, 116) |
| REV-10 | Route A in "Review Completed – Approval Scheduled" (or the 6-hour hold): try Create New Revision. | Blocked. | Eng | BR-21 | NOT TESTED (tracker 110) |
| REV-11 | Drawing-level Create New Revision on an approved Primary P&ID. | Button disabled by design (revisioned through the System). | SA | tracker 3 | PASS (observed; confirm intent) |
| REV-12 | Create New Revision from an Awaiting File System. | Gated/disabled. | SA | tracker 3 | PASS (2026-08-19) |
| REV-13 | R02 Active, R03 rejected, R04 created. | R02 stays Active; R03 never Active; R04 starts its own review. R03's snapshot never shows Active. | SA | tracker 24 | NOT TESTED (regression case needed) |
| REV-14 | Superseded stamp and banner on a Rejected or Recalled R00 after R01 exists. | Per tracker 98 a Rejected revision stays Rejected and never becomes Superseded. Observed banner on R00: "Superseded — Not for Use. Superseded on … Replaced by: R01." | SA | BR-53, §8 C-07 | OPEN QUESTION |
| REV-15 | Create R01 "after an error" (Remove & Continue, identical links). | Next button enabled; R01 created. | Eng | tracker 111 | PASS (2026-09-30) |
| REV-16 | Download action on a non-active revision row. | Not offered; "↳ R02 active" opens R02's snapshot. | SA | BR-24 | NOT IMPLEMENTED |
| REV-17 | R01 on the System P&ID shows a dead download. | Greyed out. | SA | tracker 101 | NOT TESTED |
| REV-18 | Point 112, no-client-approval config: drawing with R00 to R03, each revision completed and made Active in turn (so earlier ones become historical). Open every historical revision and compare Overview approval status with Approval Details. | Overview and Approval Details show the same TPS and Client status for each revision (Approved / Not Required). | SA, Eng, Client | BR-31 | PASS (2026-09-30, four revisions) |
| REV-19 | Point 112, client-approval-required config: new drawing, R00 approved by a real client, R01 to R03 released and approved, then compare Overview and Approval Details on R00 to R02. | Same values on both tabs for every revision. | SA, Eng, Client | BR-31 | BLOCKED (2026-09-30, LA56: R00 approved; the client access grant did not always reach the client, so R01 could not be approved) |

### 6.11 APR — Approval Register

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| APR-01 | Open Approvals tab. | Header and subtext per §3.8; Outstanding chip active; columns per §3.8 including Drawing Status. | SA, Client | BR-26 | PASS (observed) |
| APR-02 | Click each chip. | All = everything; Outstanding = pending TPS or client; Approved / Active = fully approved; Rejected = client rejected; Recalled = recalled. No Superseded chip. | SA | BR-26 | PARTIAL |
| APR-03 | Drawing in the 6-hour window. | Listed under Outstanding, not Approved / Active. | SA | tracker 92 | NOT TESTED |
| APR-04 | Drawing released for client review (by drawing type). | Listed under Outstanding. | SA | tracker 115 | PASS (2026-09-30) |
| APR-05 | Status change on the Approval Details tab. | Register badges and chip membership update without a manual refresh. | SA | story AC-161 | NOT TESTED |
| APR-06 | REVIEW on a row; "Open Register"; "View in Approval Register" from a System P&ID panel. | Lands on Approval Details (not another tab); the System button opens the register (pre-scoping is an open item). | SA | tracker 20 | PASS (2026-08-19) |
| APR-07 | "Approve — TPS" reachable only via REVIEW. | Finding: the Approve control does not render when opening the drawing's own Approval Details tab directly. | SA | tracker round 3 | KNOWN BEHAVIOUR (re-verify; the screen now shows "Open Approval Review") |
| APR-08 | Client Approval Register: "All" chip after a drawing has a recorded decision; also search by title after a decision. | Already-decided drawings (Rejected, Approved) stay listed under All and under their own chip. | Client | BR-26 | OPEN (BUG-D1, 2026-09-23, LA20: missing under All, present under Rejected; SA and Engineer fine). Point 150 retest also saw a decided drawing drop out of the client register when filtered by title: unclear if intended |
| APR-09 | Client register for a recalled drawing, then after the next revision is released. | Shows the recalled revision until the new one is released, then under Outstanding. | Client | BR-26 | NOT TESTED |
| APR-10 | Point 88 repro: R00 approved to Active; create R01; release; record the client decision Rejected (LA20 style). Check the Drawing Register row, then the Approval Register tabs Outstanding, Rejected and All as Super Admin, Engineer and Client. | Drawing Register row shows the Rejected state with "↳ R00 active". Approval Register: absent from Outstanding, present under Rejected and under All, same secondary line, for all three roles. | SA, Eng, Client | BR-58 | Outstanding and Rejected placement PASS for all three roles; Client "All" FAIL (BUG-D1); tested shallow (2 revisions, decision recorded by Super Admin, not a real client login), client's 8-revision case not reproduced (2026-09-23, LA20) |
| APR-11 | Same as APR-10 for a System-scope drawing. | Same placement and secondary line. | SA, Client | BR-58 | NOT TESTED |
| APR-12 | Deep chain: R00 to R08 with real client decisions (client's 2608-08-PN01 shape), R04 Active and R08 Rejected. | Rejected R08 shows "↳ R04 active" and sits only under Rejected. | SA, Client | BR-22, BR-58 | NOT TESTED (needs a client account that can decide, then several revisions) |

### 6.12 HIS — Approval History and audit

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| HIS-01 | Route A: create → upload → release → override → client rejects. Read history top to bottom. | Rows in this order, newest first: Client rejected, Released for Client Review, Released via Super Admin override, Reversal window started, TPS review completed, TPS review started, Record created. No "TPS approved". Each with user, time and details per S-22/S-23. | SA | BR-51 | PASS (2026-10-08, LA00) |
| HIS-02 | Route A recalled. | Adds Recalled from client review and Plant users notified; View Details shows the recall reason. | SA | BR-07 | PASS (2026-10-08, GA09) |
| HIS-03 | Route B approval. | "TPS approved / Internal engineering approval completed", "Reversal window started", "Client approval not required"; after effect: "TPS Approval Became Effective" (SYSTEM) and, after grant, "Released for Client Access". | SA | BR-51 | PASS |
| HIS-04 | Reverse after approval. | Whole chain survives; reversal row added ("TPS review reversed" or "TPS approval reversed" with reason). | SA | tracker 19 | PASS (2026-08-19, `TC_CTRLDWG_P19_001`) |
| HIS-05 | View Details on override, recall and client rejection rows. | Inline comment shows the reason typed ("Point test release", "Point test recall", "Technical correction required"). The client's free-text comment shows in the Client Status card, not in the history detail. | SA | BR-52 | PASS with observation (2026-10-08) |
| HIS-06 | Client reads the history. | No "TPS Approval Became Effective"; client wording used. | Client | BR-52 | PARTIAL |
| HIS-07 | Master Audit Log (Admin → Audit Log, search project 2609-01, scroll to load all rows). | Contains LOGIN, drawing CREATE and UPLOAD, new revision CREATE (project, new revision, reason), project access GRANT and REVOKE (profile, dates, reason). Contains **none** of the approval actions (TPS review, release, override, recall, plant-user notification, client rejection). | SA | BR-50 | PASS (2026-10-08) |
| HIS-08 | Open VIEW on a revision CREATE row. | Details: PROJECT, NEW REVISION, REVISION REASON. Note values are shown uppercase. | SA | BR-54 | PASS (2026-10-08) |
| HIS-09 | Rename a drawing title (CRT-14), then check the master log. | Entry with old and new value, actor, time. | SA | BR-45 | PARTIAL |
| HIS-10 | Add a supporting document after creation. | Audited (client bug 122 says it was not). | SA | tracker 122 | NOT TESTED |
| HIS-11 | Client rejection on a no-longer-current build: pre-fix drawings. | Old rows ("TPS approved") are not back-filled; this is accepted. | SA | BR-51 | ACCEPTED |
| HIS-12 | Duplicate "TPS review started" on creation. | Logged once. | SA | bug A1 | OPEN (older bug report) |

### 6.13 LNK — Linking

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| LNK-01 | Open an unapproved drawing → Linked Systems → Edit. | Two-list "Available Systems ↔ Linked Systems"; save persists; Effective From / Until per system. | SA, Eng | BR-29/30 | PASS (2026-08-19) |
| LNK-02 | Same after TPS approval. | Edit control gone; copy says it can no longer be changed. | SA | BR-30 | PASS (2026-08-19/09-21) |
| LNK-03 | Project drawing linked while System is at R01; open System R00's Drawings tab. | Not listed on R00; listed on R01 and later. | SA | BR-29 | PASS (2026-08-27) |
| LNK-04 | Super Admin → System R00 Drawings → "Link Existing Drawing (Retrospective)" → Link to R00. | Link's Effective From becomes R00 and carries forward. Engineer and Client: control hidden or disabled. | SA | BR-29 | SA PASS (2026-08-27); role gate NOT TESTED |
| LNK-05 | Linked Equipment Edit while Pending TPS Review with equipment in the System; and with none. | Enabled and saves when equipment exists; disabled with "No equipment exists in the linked System(s)" when none. Same for Engineer. | SA, Eng | BR-30 | PASS (2026-09-30, pt 108) |
| LNK-06 | Equipment tag lists: Master Equipment, System Equipment and Added Equipment tabs, Areas, System Drawings "Linked To", picker on two drawings, with one tag linked to two drawings. | Each tag appears once everywhere; Global Search and Spare Parts not applicable. | SA | BR-30 | PASS (2026-09-30, pt 107; client's 7–8× not reproduced) |
| LNK-07 | Linked equipment once the drawing is TPS-approved. | Edit locked. | SA | BR-30 | NOT COVERED |
| LNK-08 | Point 156, Active System revision keeps its linked drawing revision. Fresh system 2609-01-P10 (Route B): link component drawing GA28 at creation, approve P10 R00 and GA28 R00, then create GA28 R01 (draft), approve it. Read P10-R00 Drawings tab each time. | Active P10-R00 keeps GA28 **R00** for ever; the draft or Active R01 never replaces it. Drawing Status column may follow the global status ("SUPERSEDED ↳ R01 active") because the client said freeze the link, not the status. | SA | BR-29, tracker 6, 156 | PASS (2026-10-12, `zz-point156-phases.spec.ts`) |
| LNK-09 | Point 156, second System revision. Create System R01 (open, after GA28 R01 is Active), approve its P&ID so R01 is Active, then create GA28 R02 as draft and approve it. Read P10-R00 (Superseded) and P10-R01 (Active). | Both keep the exact drawing revision linked when they became Active; GA28 R02 applies only to a later open System revision. | SA | BR-29, 156 | PASS for "no replacement by later drawing revisions" (R00 and R01 both stay GA28 R00 after R01 draft and R02 Active). **OPEN QUESTION C-15**: open System R01 listed GA28 **R01**, but once Active it lists GA28 **R00** (see §8). Not covered: Rejected System revision in between, Route A (client approval) activation (2026-10-12) |
| LNK-10 | Point 156 retest after dev fix, client order: linked GA R00 still DRAFT when the System revision becomes Active, then approve GA R00, create GA R01, approve GA R01. Variant A (Route B, 2609-01-P14, GA31): R01 Active with GA R00 draft. Variant B (2609-01-P16, GA29): R00 Superseded, R01 Rejected by client, R02 Active, GA R00 draft. Read every System revision Drawings tab after each step. | Active revision keeps GA **R00**; Superseded and Rejected revisions keep GA R00; GA R01 applies only to a later open revision. | SA, Eng, Client | BR-29, 156 | **FIXED** (2026-10-13). A: R01 kept GA31 R00 after approve, R01 create, R01 approve and R02 create. B: R02 kept GA29 R00 after approve and R01 create. Not covered: B after GA R01 approve, GA R02, System R03, opening GA from R02; System R00 with a draft GA (GA created from an Active R00 tab did not link). New open System R02 lists latest Draft GA R02 (C-15). Client access revoked afterwards |

### 6.14 SYS — System revision, Areas and freeze

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| SYS-01 | Open a System revision. | Tabs Overview, Areas, Equipment, Deleted Equipment, Spare Parts, Documents, Drawings; Overview shows System Revision panel (System No. / Rev, System Status, Project Stage, Revision Created Under, Created By, Last Updated "MM/DD/YYYY, HH:MM (GMT + 8 HOUR)", Change Notes) and Primary P&ID panel (Drawing No. / Rev, Drawing Status, TPS, Client, "View in Approval Register"). | SA | System story | NOT TESTED |
| SYS-02 | Areas: Add Area with blank code; blank location; code `QA1`, location `QA POINT AREA`, no description. | "Code is required." and "Location is required."; Description optional; row appears and count badge increments; "+" opens Add New Sub-Location (Name, Skid/Module, Skid Seq all required); edit and delete icons; empty state "No areas defined for this revision." | SA | System story | NOT TESTED |
| SYS-03 | Quotation stage, primary P&ID already released: Add Area, Add Equipment, Upload Document, Add Drawing. | All present and enabled. | SA | BR-28 | PASS (2026-09-30, pt 117) |
| SYS-04 | Switch to In Execution (same fixture). | Add Area, Add Equipment + bulk actions, Upload Document gone; the freeze message S-28 shown somewhere reachable; Add Drawing and link/unlink also frozen. | SA | BR-28 | Areas, Equipment, Documents PASS; **Add Drawing FAIL, link/unlink FAIL, message FAIL**; Spare Parts and Overview BLOCKED |
| SYS-05 | Freeze persists for Active, Rejected, Recalled, Superseded. | Same controls hidden. | SA | BR-28 | Recalled PASS; others NOT COVERED |
| SYS-06 | Auto-created P&ID Process default by stage. | Execution Yes; Quotation No. After creating the P&ID, the System's own Create New Revision unlocks (Route B). | SA | BR-10 | PASS (Phase 8 / Flow A 8) |
| SYS-07 | Point 117, Overview and metadata read-only under the freeze: open the System Revision Overview at In Execution with the primary P&ID released. | System Revision panel fields (System No./Rev, Status, Project Stage, Created By, Last Updated, Change Notes) have no edit control. | SA | BR-28 | BLOCKED (2026-09-30): the panel has no edit control in either stage, so the freeze cannot be isolated; ask dev which metadata the client means |
| SYS-08 | Point 117, Spare Parts frozen: Spare Parts tab with an add control, Quotation then In Execution. | Add control present at Quotation, hidden or disabled with the freeze message at In Execution. | SA | BR-28 | BLOCKED (2026-09-30): no Add Spare Part control exists on the fixture in either stage |
| SYS-09 | Point 117, trigger identification: System revision with System Status Draft while the primary P&ID is Released for Client Review. | The freeze applies although the System Status still reads Draft; the user is told why controls are gone (message S-28). | SA | BR-28 | Trigger exists PASS (2026-09-30, `2609-01-P03-R01`); message missing FAIL |

### 6.15 NAV — Navigation modes

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| NAV-01 | On a released drawing, click "Open Approval Review". | Controls reveal in place; same URL; no navigation. | SA, Client | BR-27 | PASS (Flow I) |
| NAV-02 | "Back to Approval Register". | Navigates back and highlights the drawing; shown at once when arriving via the register. Client wording "Back to Client Approval Register". | SA, Client | BR-27 | PASS |
| NAV-03 | Panel headers. | "TPS Status" and "Client Status" everywhere. | all | BR-27 | PASS |
| NAV-04 | Browser back. | Returns to the non-approval-context view. | SA | BR-27 | PASS |
| NAV-05 | Client opens a drawing route directly. | Open question: should a client reach Drawing Detail mode at all? | Client | deck s11 | OPEN |

### 6.16 ROL — Roles and permissions

See §7 for the matrix. Each row is one scenario: log in as the role, open a drawing in the stated state, confirm the control is present, absent or disabled, then replay the action through the API where the table says "server".

| ID | Scenario | Expected | Last result |
|---|---|---|---|
| ROL-01 | Engineer opens Add Project Access form. | No "Eligible for Drawing Approval" checkbox. | PASS (2026-09-29, AM2) |
| ROL-02 | Affiliate opens a released drawing. | Sees status and history; no create, review, release, reverse, recall or record-decision controls; Release Now and Reverse hidden during the window. | PASS for UI (AM3); delete supporting file 403 gap |
| ROL-03 | Client without Audit rights. | No Audit Log in the sidebar; Super Admin and Engineer have it. | PASS (2026-08-18, pt 13) |
| ROL-04 | Engineer API replay of Grant Authorized Access or Override. | 403. | PASS for UI; server replay NOT TESTED |
| ROL-05 | Engineer revoking Client Access. | Rule not documented; confirm with the client. | OPEN |
| ROL-06 | Engineer opens Admin → Audit Log; filter Module = ProjectAccess; VIEW a GRANT/REVOKE row (ROGGER_CLIENT, 2609-01). | Login and user-management events hidden (screen and API). Access Profile events (Project Access grant/revoke with profile) visible to Super Admin only. | PARTIAL (point 166, 2026-10-06): Users module rows hidden OK (API returns 0 Users rows); **Engineer still sees Project Access rows** (Grant 71, Revoke 26, GrantApprovalEligibility 3 from the API) with the profile in the VIEW dialog; also still sees Tag/Equipment/Document/Spare Part master events (client to confirm whether master data counts as "relevant"); Affiliate and Client profiles NOT TESTED |
| ROL-07 | External user opens a drawing's Approval Details tab (2609-01-LA81-R00). | Open client question: tab hidden, or only final TPS and Client status; TPS approver names, "Released early via Super Admin override by SG_USER_ADMIN" and internal steps hidden or masked as "TPS". Already fixed: Internal Details, Add Drawing and Origin are not shown to External or Client. | OPEN (query raised 2026-10-07; client questions Q1 to Q4 unanswered). Possible bug: "Client approved" and "Revision became Active" each appear twice at 01 Oct 2026, 22:42 |

### 6.17 NOT — Notifications and emails

| ID | Scenario | Expected | Last result |
|---|---|---|---|
| NOT-01 | Grant project access. | One email with project number and name, role, approval-authority status and a "View Project" link to the Projects page. | PASS (Phase 8) |
| NOT-02 | Tick Eligible for Drawing Approval. | Appointment email with register link and outstanding-approvals summary (none when nothing is outstanding). | PASS (Flow J) |
| NOT-03 | Release a drawing for client review with two client users (one eligible, one not; one on another project). | Only the eligible user on this project is emailed. | PASS (Flow J); client reports BUG-N1 (no email received) still open |
| NOT-04 | Record external decision / recall. | Email to client rep, authorised plant users, CC TPS team; no attachments (infrastructure limit). | PASS (Phase 2/3) |
| NOT-05 | Remove the last eligible approver. | Every Super Admin gets the alert email; none when another approver remains; revoke path behaves the same. | BUG-K1 reported (no email); re-verify |

### 6.18 FMT — Formats, labels and text

| ID | Scenario | Expected | Last result |
|---|---|---|---|
| FMT-01 | Approval timestamps everywhere. | `dd Mon yyyy, HH:MM (GMT+8)`. | PASS (2026-10-08) |
| FMT-02 | Status badges. | Uppercase through CSS; the stored text is normal case; section headings normal case. | PASS (2026-10-08) |
| FMT-03 | Same event spelled the same way. | Known mismatch: badge "Recalled from Client Review" vs history "Recalled from client review". Header badge hyphen vs banner em dash. | OPEN (cosmetic) |
| FMT-04 | Create form labels vs Overview labels, "Project Stage" casing, missing Linked Systems / Supporting Files tabs. | Consistent (bugs L1–L3 reported earlier). | PARTIAL: tabs were removed by design (tracker 4); label casing open |
| FMT-05 | "Client Access" vs "Authorized Access". | Only "Authorized Access" appears. | NOT TESTED (tracker 102) |
| FMT-06 | Drawing title after rename. | Saved and shown in upper case (title typed in mixed case). Confirm this is intended. | OBSERVED (2026-10-07) |

### 6.19 AUD — Master Audit Log visibility by role (point 166)

Open Admin → Audit Log. The MODULE filter lists the modules the role may see. Use project 2609-01 data (drawing CREATE and UPLOAD, project access GRANT and REVOKE for ROGGER_CLIENT) so the same rows can be compared across roles.

| ID | Scenario and input | Expected | Role | Rule | Last result |
|---|---|---|---|---|---|
| AUD-01 | Super Admin opens the log; filter Module = Users, action Login and Update. | Login and user-management events for every user are listed (350 Login of 500 rows returned, 8 Update in the retest). | SA | BR-56 | PASS (2026-10-06) |
| AUD-02 | Engineer opens the log; open the MODULE filter. | No Users rows on screen and no "Users" option in the filter. | Eng | BR-56 | PASS (2026-10-06) |
| AUD-03 | Engineer token calls `GET /api/auditlog` for 2020 to 2026 (500 rows), then with `module=Users` and with `actionType=Login`. Repeat as Super Admin. | Engineer: no Users rows; the two filtered calls return 0. Super Admin: 492 Login rows. The restriction is enforced by the backend. | Eng, SA | BR-56 | PASS (2026-10-06) |
| AUD-04 | Engineer filters Module = ProjectAccess and clicks VIEW on a GRANT and a REVOKE row (ROGGER_CLIENT, 2609-01). | Access Profile events (profile, valid-from, expiry, reason) are not listed and the API does not return them; only Super Admin sees them. | Eng | BR-56 | **FAIL** (2026-10-06): rows and VIEW detail visible; API returns 100 ProjectAccess rows (Grant 71, Revoke 26, GrantApprovalEligibility 3) |
| AUD-05 | Engineer scrolls the whole log. | Only project and drawing audit information. | Eng | BR-56 | PARTIAL: Tag Master (5), Equipment Master, Document Master and Spare Part Master events still visible; client to confirm whether master data counts |
| AUD-06 | Affiliate and Client open the log. | Only their own account activity and their authorised projects. | Affiliate, Client | BR-56 | NOT TESTED (the Affiliate login did not get past the login page in the retest) |
| AUD-07 | Log in as three users; Super Admin checks the log. | A fresh Login row for each login (for example 10/06/2026 19:17 and 19:18). Login events are never dropped. | SA | BR-56 | PASS (2026-10-06) |
| AUD-08 | External user opens the org and user pages. | Audit tab hidden; Externals see only Project Access and requests/renewals; Super Admin and Engineer still see the External org and user audit. | External | BR-56, tracker 132 | NOT TESTED |
| AUD-09 | Check the entries that must exist for drawing work (CREATE, UPLOAD, new revision with reason, rename UPDATE, project access GRANT/REVOKE) and the ones that must not (approval actions). | See HIS-07 to HIS-10. | SA | BR-50 | PASS (2026-10-08) |

---

## 7. Roles and permissions matrix

Y = allowed, — = not allowed, D = visible but disabled, S = server enforced (verify by API).

| Action | Super Admin | Engineer | TPS Affiliate | Client (eligible) | Client (not eligible) |
|---|---|---|---|---|---|
| Create drawing / revision | Y | Y | — S | — | — |
| Edit Drawing Title (editable state) | Y | Y | — | — | — |
| Upload / replace files before lock | Y | Y | Y (upload, delete before lock) | — | — |
| Complete TPS Review / TPS Release for Client Review | Y | Y | — | — | — |
| Reverse Approval (6-hour window) | Y | Y | — | — | — |
| Override - Release Now | Y | D | — | — | — |
| Grant Authorized Access / Revoke Client Access (Route B) | Y | — | — | — | — |
| Change Route (before TPS review completes) | Y | Y | — | — | — |
| Record Decision Received Outside LiveAccess | Y | Y | — | — | — |
| Recall From Client Review | Y | Y | — | — | — |
| Add Decision Record / Revision Input after outcome | Y | Y | — | — | — |
| Client approve / reject in LiveAccess | — | — | — | Y (first valid decision) | — |
| Grant or revoke "Eligible for Drawing Approval" | Y | — | — | — | — |
| Link / unlink Systems and equipment (before TPS approval) | Y | Y | — | — | — |
| Retrospective System link | Y | — | — | — | — |
| Manage accepted electrical formats | Y | — | — | — | — |
| View Audit Log | Y | Y | — | — | — |
| See Internal Details, + Add Drawing | Y | Y | — | — | — |
| View drawings, history, download | Y | Y | Y | Y (released only) | Y (released only, read-only) |

---

## 8. Open items, conflicts and watch list

### 8.1 Conflict register (older rule → what supersedes it)

| ID | Older statement | Latest | Where the old one still appears |
|---|---|---|---|
| C-01 | Reversal available 24 hours | 6 hours | story AC-85/86 |
| C-02 | Route B uses "Release to Client Access" | "Grant Authorized Access", Super Admin only | redesign test cases Flow A, tracker 0B.1 |
| C-03 | Approval Register default chip "All" | Default chip "Outstanding" | story AC-153 |
| C-04 | Approval Register chips include Superseded | Recalled replaces Superseded | story AC-152 |
| C-05 | Column names TPS Approval / Client Approval | TPS Status / Client Status; Drawing Status column added | story AC-02, AC-154 |
| C-06 | "Approval Required" | "Client Approval Required" | story AC-137 |
| C-07 | "A rejected revision never becomes Superseded" (tracker 98, 116) | Observed after R01: banner "Superseded — Not for Use … Replaced by R01" on Rejected and Recalled R00 (badge still REJECTED / RECALLED) | needs a client ruling (REV-14) |
| C-08 | Client may add decision records after outcome (deck s41; Open Question 5) | Client cannot add after Approved or Rejected | deck, tracker |
| C-09 | Supporting Files and Linked Systems are their own tabs | Folded into Overview and Revision History | story AC-40 |
| C-10 | Client response options: Approved, Approved with Comments, Revise and Resubmit, Rejected | Approved and Rejected only | story AC-99 |
| C-11 | Client's Drawing No. is plain text | Clickable | tracker round 5 |
| C-12 | No-authority client text "You do not have Client Approval Authority…" | "You can view this approval request, but you are not authorised to approve or reject… " | bug report 18 |
| C-13 | Source file Electrical "DWG or native" | Configurable list DWG, DXF, ZIP, ZW1 | story AC-65 |
| C-15 | System revision link snapshot moment (point 156) | Open System R01 lists GA28 R01 (latest Active at creation). Once R01 becomes Active it lists GA28 R00. Client rule: an Active revision keeps the drawing revision linked when it became Active, which reads as R01. Needs a client ruling: does the carried-forward link keep the pinned R00 (current behaviour) or the revision Active at activation? | observed 2026-10-12, 2609-01-P10 |
| C-16 | Tracker 10: client asked "any issue if there is no limit?", direction was to remove or raise the 100 MB cap and not show a note | Live build: **15 GiB** cap enforced on Source File and Supporting Files with a "max 15 GB" note; Issue PDF still about 100 MB with no note | tracker 10, FIL-14 · needs the client to confirm 15 GB and whether the Issue PDF should match |

### 8.2 Watch list (rules likely to change)

- **Upload limits (Item 10)**: label GB vs enforced GiB, Issue PDF cap and note, Replace File Package atomicity, exact-copy guard for large files (F-10-01 to F-10-11 in `client_feedback_10_test_cases.md`). Retest 2026-11-05: D2, D5, D8 fixed, D1 fixed for the oversize Source, D3 and D4 still open, new gap F-10-11 (partial failure of Replace File Package). Not yet run: a real 15 GiB transfer and the size check at finalize; D6 (exact-copy guard for ≥ 1 GiB) and D7 (performance) not retested.

- **Tier removal proposal:** the client proposed removing T1/T2/T3 as user tiers (visibility only). If accepted, every T-label (S-24), RTB-04, FIL-07, REG scenarios and BR-25 change. Six questions are still unanswered.
- **Authorized Access rename** (tracker 102): confirm no remaining "Client Access" text (FMT-05).
- **Number series** (CRT-10): what follows two-digit sequences.
- **Stage freeze gaps** (SYS-04): Drawings, link/unlink and the message.
- **Client approver account**: ROGGER_CLIENT is eligible only when the "Eligible for Drawing Approval" box is ticked on grant, and the grant has failed to take effect once on a repeat (access shows ACTIVE but the project is missing from the client's list). After every grant, confirm with a fresh client login before testing. A true External-role approver is still untested.
- **R01 file name visible to client** (REV-06).
- **Stronger duplicate warning** (CRT-11 rule 4).
- **Rename server validation and audit noise** (CRT-14 defects 1 to 3).
- **Quotation-created drawings after Change Route** (RTE-07, RTA-15) and the HTTP 500 on a stale route change (RTE-09).
- **Engineer sees Access Profile events** in the master Audit Log (ROL-06).
- **External users see TPS-internal Approval Details** (ROL-07), client questions unanswered.
- **Client "All" register drops decided drawings** (APR-08).
- **Create New Revision gating** while awaiting response or scheduled (REV-09/10).

### 8.3 Known bugs from earlier reports still relevant

BUG-A1 duplicate "TPS review started"; BUG-A3 "RESERVED / AWAITING FILE" badge; BUG-B1 countdown on Route A; BUG-C1 no UI path to grant approval authority (partly superseded: the path exists, grant can fail silently); BUG-C2 client routed to the TPS-only modal; BUG-D1 client "All" omits decided drawings; BUG-F1 Change Route non-functional (later fixed); BUG-H1 revision basis note missing; BUG-K1 / BUG-N1 emails missing. Re-test each against the current build before reporting.

---

## 9. Change-impact map

| If this changes… | Re-run | Also check |
|---|---|---|
| Any button label (S-10 to S-16) | scenarios listed in the registry row | helper text, tooltips, history "Details", emails that quote the button |
| Status badge or Status card wording (S-01 to S-09) | RTA, RTB, RCL, REG, APR | PDF stamp wording, client vs TPS wording, uppercase CSS, grid and register cells, filter options |
| Approval History event or detail text (S-22, S-23) | HIS-01 to HIS-05, RTA-06/08, RTB-02 | role filtering, old events not back-filled, drawing history vs master Audit Log (BR-50) |
| Route logic (who releases, 6 hours, Grant Authorized Access) | RTA-02/03/04, RTB-01 to 08, RTE | register membership (APR), client visibility, notification recipients, Change Route windows |
| Permission or role (Engineer, Affiliate, Client) | ROL, §7, then each action's scenarios as that role | UI hidden vs server 403, tooltips such as "Super Admin only" |
| Drawing type, category or prefix list | CRT-03/04, FIL-03, REG-03 | numbering counters, required source format, equipment panel for GA/3D, "Linked To" |
| File naming pattern or accepted extension | FIL-02/03/05, REV-06/07 | downloads, audit UPLOAD rows (`.DWG` uppercase display), Revision History rows, PDF stamp, supporting-file duplicate rule |
| A file or screen is renamed in the app (route, tab, page title) | REG-12, NAV-01/02, APR-06, REV-02/03 | direct URLs, "Back to…" targets, deep links in emails ("View Project", "Manage Project Access") |
| Revision logic (create, snapshot, supersede, active pointer) | REV-01 to 17, REG-08/09/10, APR | client registers (BR-23), System Drawings, PDF stamp, linked Systems effective revision |
| Visibility tiers or "Authorized Access" naming | RTB-04/06, FIL-07, REG, FMT-05 | audit text (BR-25), dropdown labels, client Drawings vs Approvals tabs |
| Project stage behaviour | CRT-09, RTE-07, SYS-03 to 06 | Add Drawing toggle lock, auto P&ID default, freeze rule, tests that set a stage (always restore it) |
| Supporting-file or Decision Record rules | FIL-07/08/10, DEC-01 to 10 | lock timing (R01 release initiation), client access, "What goes here?" text |
| Upload size limit, upload path (direct POST vs token + Azure) or the exact-copy guard | FIL-14, FIL-18 to FIL-40 (spec `point10-max-upload-file-size.spec.ts`), FIL-09, FIL-16/17 | helper lines S-32, message S-33, Issue PDF vs Source vs Supporting, Replace File Package (FIL-06), role limits, Change Route, upload timings |
| Linking, equipment, Systems | LNK-01 to 07, CRT-07/13 | revision-effective links, freeze rule, tag uniqueness |
| Notification or email content | NOT-01 to 05 | recipient scoping, links, outstanding summary |
| Audit Log design | HIS-07 to 10 | BR-50 (approval actions stay in drawing), uppercase detail values |
| Client Status logic or route/creation-stage flags | RTE-04/05/07/09, RTA-15, APR-01, CRT-09 | every screen that shows Client Status (review page, Approval Details, Drawings list, Approval Register, client view), header badge (FOR CLIENT REVIEW vs ACTIVE) |
| Audit Log visibility by role or API filters | AUD-01 to 08, ROL-03/06 | the API and the screen separately, Engineer vs Super Admin vs Affiliate vs Client, project access detail dialog |
| Decision submit handling (double click, concurrent approvers) | RTA-09, RTA-16, HIS-01 | one history row only, closed-request message |
| Date or time format | FMT-01, HIS | GMT+8 label on every timestamp |
| Test project or fixture changes | §1.2 | stale drawing names in specs, 50-row cap, number series, client access state |

---

## 10. Traceability: client points to scenarios

| Client point | Scenarios |
|---|---|
| 1 | CRT-05 |
| 2 | REG-02 |
| 3, 93, 100, 110, 116 | REV-09/10/11/12 |
| 4 | FMT-04 |
| 5 | LNK-01/02/05/07 |
| 6, 22, 23 | LNK-03/04 |
| 7, 25 | CRT-07/13 |
| 8 | CRT-01, CRT-09 |
| 9 | FIL-11 |
| 10 | FIL-14, FIL-18 to FIL-40 |
| 11 | FIL-09 |
| 13 | ROL-03 |
| 14, 15 | REV-02/03 |
| 16 | REV-16 |
| 17, 18 | REG-07, RTA-10/11 |
| 19 | HIS-04 |
| 20, 21 | APR-06 |
| 24 | REV-13 |
| 77 | DEC-05 |
| 80–83 | RCL-05/04/07, RCL-10 |
| 85 | RTA-10 |
| 86, 109 | RTB-01 to 08 |
| 88 | APR-10 to 12, REG-09 |
| 90–92, 115 | APR-01 to 04 |
| 94–97 | REG-08/09/10 |
| 98 | REV-14, FIL-12 |
| 102 | FMT-05 |
| 103 | FIL-08 |
| 104 | DEC-06/07 |
| 105 | RTA-13 |
| 106a | OUT-04 |
| 106b | FIL-15 |
| 107, 108 | LNK-06, LNK-05 |
| 111 | REV-15 |
| 112 | REV-18, REV-19 |
| 114 | HIS-01/03, RTA-06, OUT-06 |
| 117 | SYS-03 to 09 |
| 122 | HIS-10 |
| 146, 150 | RTE-04 to 09, RTA-15, RTB-09 |
| 148 | CRT-11/12 |
| 149 | CRT-14/15, HIS-09 |
| 154 | RTA-09, RTA-16 |
| 156 | LNK-08, LNK-09, LNK-10 |
| 163 | REV-05/06/07/08 |
| 164 | REV-04, HIS-01/02/05/07 |
| AM2, AM3 | ROL-01/02, FIL-13 |

---

---

## 11. Retest ledger: client points you have retested

Latest known result per point. "Artifact" links are the retest reports. A blank artifact means the result is only in the per-point file or the tracker. Scenario IDs are in §6.

| Point | Topic | Latest result | Date | Artifact / file | Master IDs |
|---|---|---|---|---|---|
| 17, 18 | Externals: no Internal Details / Add Drawing; Approval Details for non-eligible | PASS (18b eligible case later verified with ROGGER_CLIENT) | 2026-09-14, 10-08 | `client_feedback_17_18_test_cases.md` | REG-07, RTA-10/11 |
| 77, 80, 82, 83, 85, 86 | Decision record details, recall wording, notify note, stale recall, client wording, Route B flow | PASS | 2026-09-21 | `client_feedback_77_80_…` | DEC-05, RCL-04/05/07, RTA-10, RTB-01 to 08 |
| 81 | PDF stamp after recall | BLOCKED (no real PDF fixture) | 2026-09-21 | same file | FIL-12, RCL-10 |
| 88 | Rejected drawing listed under Outstanding | Not reproduced; new bug BUG-D1 (client All tab omits decided drawings) | 2026-09-23 | https://claude.ai/artifact/TYD1nHUc4QREnvFgqDuSW9 | APR-08, APR-10 to 12, REG-09 |
| 10 | Max upload file size indicator (15 GB) | PARTIAL: Source and Supporting enforce 15 GiB and show the note; API boundary, roles and Change Route PASS. FAIL: Issue PDF has no note and a ~100 MB cap; Replace File Package stores the new PDF when the Source is refused; refused Supporting file stays queued; exact-copy guard skipped for ≥ 1 GiB; negative size accepted; GB vs GiB wording. Full 15 GiB transfer not run | 2026-10-29 | `client_feedback_10_test_cases.md`, `point10-max-upload-file-size.spec.ts` | FIL-14, FIL-18 to FIL-40 |
| 103 | Supporting Files lock timeline | PASS | 2026-09-30 | tracker | FIL-08 |
| 104 | Decision records after Approved / Rejected | PASS | 2026-09-30 | `client_feedback_104_…` | DEC-06/07 |
| 107 | Duplicate equipment tags in lists | PASS, not reproducible | 2026-09-30 | `client_feedback_107_…` | LNK-06 |
| 108 | Linked Equipment Edit disabled while Pending TPS Review | PASS (disabled only when the System has no equipment) | 2026-09-30 | `client_feedback_108_…` | LNK-05 |
| 109 | Engineer bypasses the 6-hour window on Route B | PASS | 2026-09-30 | tracker | RTB-08 |
| 111 | Cannot create R01 after an error | PASS | 2026-09-30 | tracker | REV-15 |
| 112 | Overview status vs Approval Details on R00 to R03 | PARTIAL: no-client-approval config PASS; client-approval leg BLOCKED by client access not taking effect | 2026-09-30 | https://claude.ai/artifact/TdJ3Tk3c87pLtWzPH3rgRH | REV-18, REV-19 |
| 114 | Approval History labels | PASS on new events; old history not back-filled (accepted) | 2026-09-30 | `client_feedback_114_…` | HIS-01/03, RTA-06, OUT-06 |
| 115 | Released drawing missing from Outstanding | PASS | 2026-09-30 | tracker | APR-04 |
| 117 | Execution-stage freeze | PARTIAL: Areas, Equipment, Documents frozen; Add Drawing, link/unlink and the freeze message not | 2026-09-30 | https://claude.ai/artifact/CcxeEcCq4NGPzCRHStb8Rq, `client_feedback_117_…` | SYS-03 to 05 |
| 146 | Route No to Yes does not update Client Status | PASS on normal drawing | 2026-10-01 | tracker | RTE-04/05 |
| 148 | Duplicate drawing rules | PARTLY FIXED: 3 of 4 rules pass; stronger warning missing | 2026-10-01 | https://claude.ai/artifact/Jx5L2GXEg42EdHk35BG6CE | CRT-11/12 |
| 149 | Edit Drawing Title | 2026-10-22 retest: server validation FIXED (400 for empty, whitespace, over 255; UI maxlength 255), unchanged save FIXED (UI sends no request and closes quietly; a same-title API call returns 200 but writes no audit entry), long title in audit popup FIXED, Actions icon alignment FIXED (fixed slot per icon). Earlier: PARTLY FIXED 2026-10-07 | 2026-10-22 | https://claude.ai/artifact/Q1vjT7ubEDVrUTNBBEPKmj | CRT-14/15, FMT-06 |
| 150 | Client Review No to Yes, Client Status still Not Required | FAIL on Quotation-created drawings; normal drawings PASS; server returns HTTP 500 on stale route change | 2026-10-01 | https://claude.ai/artifact/HMGhVndPWo7L9wtdtS4pyA, https://claude.ai/artifact/3XmzzR7SeU2hD8XKnfcopJ | RTE-06/07/09, RTA-15 |
| 154 | "Client Rejected" recorded twice (lag + second click) | Result not recorded in the repo | | `zz-point154-*.spec.ts` | RTA-09, RTA-16 |
| 163 | R01 creation removes released R00 from client register | Fixed on dev. 163h 2026-10-22 retest NOT FIXED as written: R01 file name still listed to the client (now greyed, not clickable, no silent 403 click path) | 2026-10-22 | https://claude.ai/artifact/2bCUDXK6xpcrgzD6nKRH2Q | REV-05 to 08 |
| 164 | R00 TPS Status details vanish after R01 | Fixed on dev; approval audits correctly live in the drawing only | 2026-10-08 | https://claude.ai/artifact/8CbWmBf42g49Bh7pxhGMXU | REV-04, HIS-01/02/05/07 |
| 156 | Active System revision replaced linked GA10-R00 with GA10-R01 | FIXED (retest 2026-10-13, client order with GA R00 still Draft at activation, incl. Rejected System revision): Active revision keeps GA R00. Open: C-15, uncovered later steps in LNK-10 | 2026-10-13 | (no artifact) | LNK-08, LNK-09, LNK-10 |
| 166 | Audit Log visibility by role | PARTIAL: login events hidden from Engineer; Access Profile events still visible | 2026-10-06 | https://claude.ai/artifact/4yjjEM2NfRab3Lt6NgLKZm | AUD-01 to 09, ROL-06 |
| AM2, AM3, AM4 | Engineer and Affiliate permissions (module-relevant) | AM2 PASS, AM4 PASS (re-verified 2026-10-09: view-only, 403 on direct create/edit), AM3 FAIL (2 gaps: supporting-file delete 403, Replace File Package before lock) | 2026-09-28/29, 10-09 | tracker; `Access_Management_Suite_Universal_TestCases.md` section 6 (TC_AM2_*, TC_AM3_*, TC_AM4_*) | ROL-01/02, FIL-13 |
| — | External sees TPS-internal Approval Details | OPEN client question | 2026-10-07 | https://claude.ai/artifact/MAFadCdmUnf9t7cJZbYJvN | ROL-07 |

**Points with no result in the repo or the artifacts I could read:** 145, 147, 151 to 153, 155 to 162, 165 and 167 to 176 (the LA Staging tracker was never extended past 144 plus a few ad hoc rows). If you retested any of these, send the result or the point text and I will add scenarios and results.

*Maintenance: after every test round add the date to the "Last result" cell, move any new finding into §8, and keep §4 in step with the app. Companion files for evidence: `client_feedback_*_test_cases.md`, `approval_workflow_redesign_test_cases.md`, `user-stories/evidence/`.*

## Point 197 (System Overview Primary P&ID shortcuts), tested 2026-10-21 on 2609-01

| ID | Scenario | Result |
|---|---|---|
| P197-01 | P&ID number is clickable and opens that revision's drawing | PASS |
| P197-02 | Open P&ID Drawing present, opens that revision's Overview | PASS |
| P197-03 | Preview Issue PDF absent with no PDF, present and loads when a PDF exists | PASS (P01-R00 stored file is 28 bytes of text, viewer shows "Unable to load document") |
| P197-04 | Open Approval Review opens that revision's Approval Details, older revision (P02-R00, P03-R00) stays on R00 | PASS |
| P197-05 | API: no/garbage token 401, POST/PUT/DELETE 405, bad ids 404/400, no 500 | PASS |
| P197-06 | Client/External cannot list unreleased drawings via GET /controlled-drawings?projectId= | FAIL (47 of 50 rows returned; detail and PDF are 403) |
| P197-07 | Recalled/Rejected PDFs for Client/External | OPEN QUESTION (200 today) |
| P197-08 | Back button returns to System Overview; 375px layout | FAIL (low): Back goes to Projects list; Primary P&ID card clipped |

Full report: https://claude.ai/artifact/DBa4Up7w3y8rCpatEwkYEv. Specs: `zz-point197-*.spec.ts`. Test data left: systems 2609-01-P18, P19 (script-tag name), P20 (250-char name).

## Client answers of 2 Nov 2026 — verification run 4 Nov 2026

| ID | Check | Result |
|---|---|---|
| P146-N1 | Quotation-stage drawing, route changed No -> Yes, TPS release, Super Admin early release (new drawing 2609-01-LA106, `point150-route-change-consistency.spec.ts` flow C): Client Status never "NOT REQUIRED", history says "TPS review completed", no "TPS approval ..." / "Internal engineering approval" / "TPS Approval Became Effective" | PASS |
| P146-N2 | Read-only scan of all 244 drawings on 2609-01 (`zz-nov04-point146-scan.spec.ts`): old "TPS approval ..." wording exists only on events up to 1 Oct 2026 for client-review drawings, and on drawings whose route is No. Old entries were NOT relabelled (answer to client Q1) | OBSERVE |
| P146-N3 | Natural 6-hour expiry on a client-review drawing (no override) | NOT TESTED (needs a 6 h wait; no such drawing exists) |
| P146-N4 | Cross-screen consistency (list / register / details tab) on the new drawing | NOT COMPLETED (helper navigation flake); passed on 20 Oct |
| LA-1..LA-11 | Last-approver revoke on throw-away project 2611-01 (`zz-nov04-last-approver.spec.ts`, phases setup/override/nonlast/last/restore/finish): non-last revoke shows no warning and no alert; last approver shows the client's exact warning + "N drawings currently awaiting a client decision" + View list (lists number/title); empty reason refused ("A reason is required to revoke project access."); cancel changes nothing; confirm revokes; Super Admin, PE and PD each get `NoEligibleClientApprover`; released drawings stay Awaiting; revoke is in the master Audit Log with the reason; TPS release of a new drawing is blocked (Approval History "Release blocked - no eligible approver", no banner); after re-grant release works and the replacement approver can approve the pending drawing | PASS (see gaps) |
| LA-gaps | Super Admin override on a drawing already in the 6 h hold when the approver is removed; scheduled release firing with no approver; audit entry does not say the project is left without an approver | NOT TESTED / OBSERVE |
| 144f | Follow the matrix: N9 email = APP, PO, EXT; PE/PD in-app only. In-app verified (PE + PD one item each, Super Admin none). Email: approver (CLIENT ROLE_SG) received the N9 APPROVED mail for 2611-01-GA01 (4 Nov 19:11); user checked PD (Kyle Chaps) and PE mailboxes — no N9 email (reported by user, 4 Nov). Separate "no active approver" email did reach PD and a Volvo user (expected, last-approver case) | FIXED |

Test data left: 2611-01 drawings GA01 (Active), GA02 (Awaiting), GA03 (release scheduled); client UAT NAMETEST and QA PO TECHNICAL ONLY REVOKED on 2611-01; 2609-01 LA105 (Awaiting File, from a failed run), LA106.


> **zz probe scripts (moved here 24 Nov 2026):** see [ZZ_SCRIPTS_MOVED.md](ZZ_SCRIPTS_MOVED.md) for what each one covers and its re-run command.
