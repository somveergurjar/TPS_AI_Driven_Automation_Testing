# Controlled Drawing Approval Workflow — UI Concept Reference (Full Deck Walkthrough)

Source: `LiveAccess_TPS_Approval_UI_Approval.pdf` (46 slides). This document reads the deck slide by slide, in order, and for each slide states: what it shows, which module/screen/tab it belongs to, and which functional area/build phase it maps to (per `approval_workflow_redesign_tracker.md`). Use this alongside the tracker (implementation detail, decisions, code) and the test-cases file (`approval_workflow_redesign_test_cases.md`, execution steps) — this file's job is purely "what does each slide mean and where does it live in the app."

**Module:** Controlled Drawings (a sub-feature of Project Overall / Drawings). Every slide in this deck concerns one drawing record's approval lifecycle — never Access Management, Access Renewals, or any other module.

---

## Slide 1 — Controlled drawing approval journey (title/overview)
**What it shows:** The full 5-stage lifecycle diagram for one drawing: Draft (Pending TPS) → TPS approved (6-hour hold) → Released (Client review) → Client decision (Approve/Reject) → Active (Client approved) or Rejected (Not for use).
**Where it lives:** This is the conceptual map of the whole feature — not one screen. Every later slide is a close-up of one box in this diagram.
**Maps to:** Overview of the entire tracker (Phases 0B through 8).

## Slide 2 — Four approval routes, one controlled drawing record
**What it shows:** The drawing record supports four distinct paths from one shared record:
- **A. Client decides in LiveAccess** — Client Approval Required = Yes; TPS review → 6-hour hold → client review → client picks Approved/Rejected.
- **B. TPS records an external decision** — client responded by email/letter/meeting; TPS records it on their behalf.
- **C. Client approval not required** — TPS approval is the only approval; drawing stays T3/Internal until Engineer manually releases to T2.
- **D. Controlled exceptions** — Reverse (during the 6-hour hold) and Recall (after release, before client responds).
**Where it lives:** Drawing Detail → **Approval Details** tab, in Approval Review Mode.
**Maps to:** This slide is the master map for Phase 0B (routes A & C), Phase 2 (route B), and Phase 3 (route D's Recall half — Reverse already existed).

## Slide 3 — Approval register to update header
**What it shows:** The Approval Register table's column headers. Red strikethrough shows "TPS Approval"/"Client Approval" being renamed to "TPS **STATUS**"/"Client **STATUS**".
**Where it lives:** Project Overall → Approvals → Approval Register (also mirrored in the Project Drawings list and a System's own P&ID Drawings tab).
**Maps to:** **0B.2-g** — column header rename, applied across all drawing tables, not just the register.

## Slide 4 — Time stamp on drawings
**What it shows:** The exact wording and timestamp format baked into the **downloaded Issue PDF's watermark stamp**, for every state, split by route (Client Approval Required vs. No Client Approval Required) — including Project Stage line, and the Recalled/Superseded terminal states.
**Where it lives:** The generated Issue PDF file itself (not a screen) — produced when a drawing's file is downloaded.
**Maps to:** Phase 0 item 4 (PDF stamp wording), later corrected multiple times as 0B.1-c/0B.1-l affected what the stamp should say once release timing became route-aware.

## Slide 5 — Controlled Drawing Approval and Client Access Rules
**What it shows:** Plain-text rule sets for both routes: exact button names ("Release for Client Review" / "Release to Client Access"), what triggers the 6-hour window, what happens after it, and exactly when the Client Approval/Drawing Registers do or don't show the drawing.
**Where it lives:** Governs the **Approval Details** tab's action buttons and the visibility rules for **Client Approval Register** + **Client Drawing Register**.
**Maps to:** Origin slide for **Phase 0B.1** (Release to Client Access), **0B.4** (button labels), **0B.1-b/0B.1-h** (register exclusions).

## Slide 6 — Approval Workflow table (Client Approval Required = Yes)
**What it shows:** A full stage table: Drawing Status / TPS Status / Client Status / Client Visibility, for every stage from "Drawing created" through "Superseded." Also states the design rationale (don't show the client "TPS approved" as if the drawing is already usable).
**Where it lives:** Drives the wording shown in **Approval Details** tab's TPS/Client status cards, and the equivalent columns in every drawing list/register.
**Maps to:** **0B.2-a through 0B.2-e** (status wording per stage), **0B.6-a/0B.6-e** (panel-specific wording corrections).

## Slide 7 — Approval Audit table (Client approval required)
**What it shows:** Which Approval History events are TPS-only vs. also client-visible, plus a "recommended client timeline" example.
**Where it lives:** **Approval Details** tab → Approval History section (bottom of the tab).
**Maps to:** **0B.3-a** (role-based event filtering) and **0B.3-b** (client-facing event relabeling).

## Slide 8 — No client approval required: TPS-Only Approval Workflow
**What it shows:** The mirror of slide 6, but for the No-Client-Approval route — including the "Review Completed – Approval Scheduled" 6-hour-hold wording and the rule that the engineer must deliberately flip T3→T2; nothing auto-exposes to the client.
**Where it lives:** Same **Approval Details** tab, No-Approval route.
**Maps to:** **0B.2-d** (hold-state wording), **Phase 0B.1** (Release to Client Access action), the whole No-Approval branch of **0B.1-c**.

## Slide 9 — TPS Review and Access Audit (No Client Approval Required)
**What it shows:** The audit-event table equivalent of slide 7, but for the No-Approval route — including the new events needed: "TPS approval became effective," "Released for Client Access," "Client Access Revoked."
**Where it lives:** Approval History section, No-Approval route.
**Maps to:** **0B.1-a** (Release to Client Access + its event), **0B.1-d** (TPS-approval-became-effective event), **0B.1-g** (Revoke Client Access + its event), **0B.1-e/f** (Reverse/Override reason requirement).

## Slide 10 — Two routes, one drawing record (Navigation Model)
**What it shows:** Introduces **Drawing Detail Mode** (read-only) vs. **Approval Review Mode** (action-enabled) as two entry contexts into the exact same drawing page — not two separate pages.
**Where it lives:** The Drawing Detail page's overall routing/mode concept, applying to every tab but especially **Approval Details**.
**Maps to:** **Phase 7** (Navigation Mode Split) — the foundational concept for that whole phase.

## Slide 11 — Drawing Detail Mode is read-only
**What it shows:** A concrete screenshot: Drawing Detail Mode shows status/history only, no action buttons, with an "Open Approval Review" link. Red annotations correct the flow ("Open Approval Review should go to the approval details directly, not the register") and raise the access-control question about whether Client role should ever reach this route directly.
**Where it lives:** Drawing Detail page → **Approval Details** tab, Drawing Detail Mode.
**Maps to:** **Phase7-a** (local mode switch, not navigation), **Phase7-c** (panel header rename to "TPS/Client Status"), and the still-open access-control question about Client-role direct route access.

## Slide 12 — Approval Review Mode contains the controlled actions
**What it shows:** Same drawing, same shell, now in Approval Review Mode — action button ("Approval- TPS Release for Client Review") is live, "Back to Approval Register" is shown, and a "Change Route" control with "Client Review Required: Yes" appears.
**Where it lives:** Drawing Detail page → **Approval Details** tab, Approval Review Mode, reached via Project Overall > Approvals > Approval Review.
**Maps to:** **Phase7-b** (back-to-register button), first appearance of **Phase 4**'s "Change Route" control placement.

## Slide 13 — Client Approval Required — Slides (table of contents)
**What it shows:** Pure navigation diagram: Step 1 TPS Review → Step 2 Six-Hour Hold → Step 3 Client Review (splitting into Direct Client Decision [Approved/Rejected] and Decision Received Outside LiveAccess [Approved/Rejected]) → Recall a Client Review.
**Where it lives:** N/A — organizational slide only.
**Maps to:** Table of contents for slides 14–29 (Phases 0B.4/0B.5, Phase 1, Phase 2, Phase 3).

## Slide 14 — Before TPS approval (Step 1 · TPS Review)
**What it shows:** The Approval Details screen before TPS clicks approve — button reads "TPS Release for Client Review" with helper text; Client panel shows "Pending TPS approval Release" and is locked.
**Where it lives:** **Approval Details** tab, pre-approval state, Yes-route.
**Maps to:** **0B.4-a/b** (button label + helper text), **0B.4-c/d** (Client panel locked-state wording).

## Slide 15 — TPS approved: reversal window active (Step 2 · Six-Hour Hold)
**What it shows:** Live countdown badge "RELEASE SCHEDULED - CLIENT REVIEW IN 05:58:12"; TPS card shows "Review Completed / Completed by [name] · [date]"; Reverse Approval Release + Override - Release Now buttons with helper text (Override is Super-Admin-only, with a note it should show visible-but-disabled for others); Client card shows "Scheduled for client release: [date]".
**Where it lives:** **Approval Details** tab, 6-hour hold window, Yes-route.
**Maps to:** **0B.5-a** (countdown badge), **0B.5-b** (Reverse helper text), **0B.5-c** (Client panel scheduling line), **0B.5-d** (Override visible-but-disabled).

## Slide 16 — Released for client review (Step 3 · Client Review)
**What it shows:** Post-release screen — TPS card "Completed by... / Released for client review: 22:19"; Client card "Awaiting Client Response" with helper text about LiveAccess vs. outside-LiveAccess decisions; two action buttons appear side by side: **"Record Decision Received Outside LiveAccess"** (blue) and **"Recall From Client Review"** (red-outlined).
**Where it lives:** **Approval Details** tab, released-awaiting-response state, Yes-route.
**Maps to:** **0B.6-a/b/c/d** (panel wording), **0B.9** (missing "FOR CLIENT REVIEW" top badge), entry point for **Phase 2** and **Phase 3**.

## Slide 17 — Client approves directly in LiveAccess (Client View)
**What it shows:** The client's own screen after approving — top badge "ACTIVE - CLIENT APPROVED"; both TPS and Client panels show "Approved"; Approval History row shows real audit Details ("Authenticated LiveAccess decision | Revision R05 | No attachment supplied").
**Where it lives:** **Approval Details** tab, Client's own view, fully-approved state.
**Maps to:** **0B.7-a** (top badge), **0B.7-c** (Client panel label), **0B.7-d** (real Approval History Details text).

## Slide 18 — Client approves directly in LiveAccess (TPS View)
**What it shows:** TPS's view of the same approved drawing — same statuses, plus a **Decision Records & Revision Inputs** entry point (collapsed summary + "Open Register") that doesn't exist in the client's own view of the same drawing (slide 17).
**Where it lives:** **Approval Details** tab, TPS's own view.
**Maps to:** **Phase 1** (Decision Records & Revision Inputs) — first appearance, confirms it's shown even on a clean approval, and corroborates **Phase 4**'s Change Route disabled state.

## Slide 19 — Decision Records & Revision Inputs, populated
**What it shows:** The expanded register with real rows: File / Record Type / Provided By / **Uploaded / Recorded By** columns — establishing two separate identity concepts (who the record is "from" vs. who actually clicked upload).
**Where it lives:** **Approval Details** tab → Decision Records & Revision Inputs panel → "Open Register."
**Maps to:** **Phase 1** schema design (the extra identity field, `ProvidedBy` vs. `CreatedBy`).

## Slide 20 — Add Decision Record / Revision Input (spec)
**What it shows:** Plain-text field spec for the "Add Decision Record / Revision Input" modal: Record Type (Decision Record / Client Markup / Revision Input / Meeting Minutes / Correspondence / Other), Provided By, Record Date, Files, Description/Notes, Access, "Use as input for next revision," plus required helper text.
**Where it lives:** Modal opened from the Decision Records & Revision Inputs panel.
**Maps to:** **Phase 1** — the Add-record form itself.

## Slide 21 — Direct Client Decision - Rejected Outcome (TPS View)
**What it shows:** Top badge "REJECTED - NOT FOR USE"; Client panel shows Reason/Comments read-only; Decision Records panel shows a dynamic collapsed summary ("Client markup (1) submitted directly..."); TPS panel shows reassurance text that rejection doesn't overwrite TPS's own approval record; bottom banner: "Previous approved revision stays Active."
**Where it lives:** **Approval Details** tab, rejected outcome.
**Maps to:** **0B.8-a/b/c** (badge, Client label, TPS reassurance text).

## Slide 22 — Post-decision evidence, TPS adds missing markups
**What it shows:** The fully expanded Decision Records register with **two grouped sections**: "Submitted with Client Decision" (client's own files, same timestamp as the decision) and "Added by TPS After Client Decision" (later additions, different timestamps/uploaders) — columns File/Record Type/Provided By/Uploaded-Recorded By/Date-Time/Access. A tooltip (partially cut off) states the client can view this register but can't add more docs after rejecting.
**Where it lives:** Same Decision Records & Revision Inputs panel, expanded register view.
**Maps to:** **Phase 1** grouping logic (`IsSubmittedWithDecision`), and the client write-restriction resolved in Open Question 5.

## Slide 23 — Record a client decision received outside LiveAccess (form)
**What it shows:** The full modal for TPS to log a decision the client communicated outside the app: Client Decision (Approved/Rejected toggle), Client Representative, Decision Date, Reason/Comments, Response Channel, Decision Summary/Conversation Record, Decision Record (file), Client Markups/Revision Inputs (with a "No client markup was provided" checkbox), live notify count ("will notify 4 authorised plant users after save"), Cancel/Record Decision buttons.
**Where it lives:** Modal opened from the **"Record Decision Received Outside LiveAccess"** button (slide 16's blue button).
**Maps to:** **Phase 2** (the entire feature) — this is its primary spec slide.

## Slide 24 — Response Channel / Decision Evidence rules
**What it shows:** A table of which Response Channels require a file (Email/Letter/Messaging App = Required) vs. optional (Meeting/Phone-Video/In-Person/Other), plus the fallback rule: if no file, Decision Summary + Client Rep + Decision Date + TPS user + auto-notification are all required.
**Where it lives:** Governs validation logic inside the same modal from slide 23.
**Maps to:** **Phase 2**, step 6 (form validation rules).

## Slide 25 — Email draft template
**What it shows:** The exact notification email sent after recording an external decision — subject line format, body content (project/drawing/title + every decision field + attachments + a "View record in LiveAccess" link + a reply-to-correct instruction).
**Where it lives:** Not a screen — an email sent to the client representative, authorised project users, and CC'd TPS project team.
**Maps to:** **Phase 2**, step 5 (notification email).

## Slide 26 — Decision received outside LiveAccess — Approved Outcome
**What it shows:** The Approval Details page after TPS records an external Approved decision: Client panel shows "[Rep], [Company] | [Channel] | [Date]" + "Recorded by TPS from client evidence"; a new **Plant-user notification** panel ("Sent to 4 authorised plant users"); Approval History shows the new "Plant users notified" and "Client decision recorded by TPS" events.
**Where it lives:** **Approval Details** tab, after an external decision is recorded.
**Maps to:** **Phase 2**, step 7 (confirmation) and step 8 (Client panel layout + Plant-user notification panel).

## Slide 27 — Decision received outside LiveAccess — Rejected Outcome
**What it shows:** Same as slide 26 but for a Rejected decision — corroborates most content, adds "TPS may retry recipients" to the notification panel.
**Where it lives:** Same as slide 26, rejected branch.
**Maps to:** **Phase 2**, step 8 (rejected-branch display).

## Slide 28 — Recall a released revision before the client decides
**What it shows:** The Recall feature's screen: "Recall From Client Review" button next to "Record Decision Received Outside LiveAccess"; modal with Recall Reason (required) + "Notify authorised plant users and close this client-review request" checkbox + Confirm Recall; states Recall is only available before the client responds, excluded for the auto-created System Process P&ID, and (contradicted elsewhere in the deck) marked "Only available for SuperAdmin."
**Where it lives:** **Approval Details** tab, Yes-route, released-awaiting-response state.
**Maps to:** **Phase 3** (Recall) — primary spec slide. The Super-Admin-only claim here was resolved by the client: both Engineer and Super Admin can recall.

## Slide 29 — Recall a released revision — full behavior spec
**What it shows:** A decision matrix mapping situation → correct action (still in 6-hour hold → Reverse; released, no response → Recall; responded outside LiveAccess → Record Decision; already decided → don't recall, create new revision instead). Lists everything Recall must do: set statuses, remove from Outstanding Approvals, block client submission, lock revision, require reason, log audit event, notify plant users, keep prior Active revision, allow new revision creation.
**Where it lives:** Governs the backend rules behind the Recall action from slide 28.
**Maps to:** **Phase3-a** (the full Recall requirement list) — this is its authoritative source.

## Slide 30 — No Client Approval Required: UI Reference
**What it shows:** Since no separate mockups exist for the No-Approval route, this table gives the exact required behavior for every UI element (TPS card, Client card, primary action, 6-hour window, post-window state, Client release action, register visibility rules, audit history) plus the exact confirmation modal text for "Release to Client Access."
**Where it lives:** **Approval Details** tab, No-Approval route (reuses the same layout as the Yes-route).
**Maps to:** **0B.1-a** (Release to Client Access modal spec), **0B.1-b/0B.1-h** (register exclusion rules), resolves an open question about whether the drawing should be fully absent vs. masked in the Client Drawing Register.

## Slide 31 — Changing the Client Approval Requirement After Drawing Creation
**What it shows:** The "Change Route" button's rules: enabled before TPS review completes, disabled after; Yes→No removes from register + sets T3; No→Yes adds to register as Pending TPS Release. States it's visible only to authorised TPS users, only in Approval Review action-mode, hidden from Drawing Detail/System/Register/client views.
**Where it lives:** **Approval Details** tab, Approval Review Mode only.
**Maps to:** **Phase 4** (Change Route) — visibility/placement spec (**Phase4-a/b**).

## Slide 32 — Proposed Modal - Change Client Approval Requirement
**What it shows:** The exact modal content: Current/New requirement, Reason dropdown (5 options), per-direction impact message text, confirmation checkbox, Cancel/Confirm Change buttons, and the exact audit fields recorded (previous/new requirement, reason, changed by, timestamp, resulting access level + register visibility).
**Where it lives:** Modal opened by the "Change Route" button (slide 31).
**Maps to:** **Phase 4** — the modal's full field spec.

## Slide 33 — Supporting Files vs Decision Records/Revision Inputs (reference table)
**What it shows:** Side-by-side comparison: Purpose, When available, Visibility, Lock point — for both file areas. (Note: this table's own text, "Appears only after the client rejects," was later overridden by the client's direct answer that it shows on *either* Approved or Rejected.)
**Where it lives:** Governs two panels: **Overview** tab's Supporting Files panel, and **Approval Details** tab's Decision Records panel.
**Maps to:** **Phase 5** (Supporting Files vs. Decision Records reconciliation) — its primary reference table.

## Slide 34 — Workflow: R00 created → released → client approves/rejects
**What it shows:** Numbered step-by-step: file upload rules at creation, what locks at release, what happens on Approved (no Decision Records panel needed per this slide — later overridden) vs. Rejected (Decision Records becomes available, append-only, visible to both parties).
**Where it lives:** Same two panels as slide 33.
**Maps to:** **Phase5-a** (Supporting Files lock timing verification), and more evidence (later overridden) for Phase 1's visibility rule.

## Slide 35 — Workflow continued: R01 created + Carry Forward rule
**What it shows:** R01 gets its own open Supporting Files area; R00's stays locked but visible; R00's rejection evidence stays open temporarily until R01 releases. Explicit rule: **do not auto-carry-forward** Supporting Files into a new revision — the engineer must opt in per file. Gives exact suggested helper text for both panels.
**Where it lives:** **Overview** tab → "Create New Revision" modal's file carry-forward picker.
**Maps to:** **Phase5-e** (carry-forward default bug fix — this is its source), **Phase5-c** (Decision Records lock timing), **Phase5-d** (helper text).

## Slide 36 — Revision History as the Complete Revision Record
**What it shows:** Each revision row in Revision History should expand to show 3 sections: drawing file package, Supporting Files, and (new) Decision Records & Revision Inputs. Adds a "Revision basis" note and a "View R00 Decision Records" shortcut with an exact 4-step behavior (stay on tab, expand R00, scroll to its Decision Records, briefly highlight). Also states the precise lock trigger: locks when TPS initiates the *next* revision's release.
**Where it lives:** **Revision History** tab.
**Maps to:** **Phase 6** (Revision History Enhancements) — full spec, plus the authoritative version of Phase5-c's lock-timing rule.

## Slide 37 — Client Approval Authority Is Controlled at Project-User Level
**What it shows:** A new project-specific permission, "Can Approve Controlled Drawings," default No, Super-Admin-only to grant/revoke; users without it can view but not decide; audit requirements; and the guardrail — alert Super Admin if no active client user has the permission at all (without blocking drawing creation/TPS review).
**Where it lives:** **Manage Project Access** screen (Access Management module) — a permission toggle per user-project grant, which then governs what that user sees on **Approval Details**.
**Maps to:** **Section H** (Client Approval Authority) — mostly already-shipped by a coworker; **H-a** is the new guardrail alert.

## Slide 38 — External Approval Access and Authority
**What it shows:** Same concept as slide 37, but named for Plant Owner/External users specifically ("Eligible for Drawing Approval" checkbox); confirms view-vs-submit split and the "first valid decision closes the request" race-safety rule.
**Where it lives:** Same **Manage Project Access** screen.
**Maps to:** **Section H** — confirmed to reuse the exact same underlying flag/mechanism as slide 37, not a second system.

## Slide 39 — Default Client Approval Requirements by Project Stage
**What it shows:** Quotation stage → all drawings default to No; Execution stage → auto-created Process P&ID defaults to Yes, everything else defaults to No. States defaults aren't retroactive when a project's stage later changes.
**Where it lives:** **"Add Controlled Drawing"** modal's Client Approval Required toggle default, and the System-creation flow's auto-created Process P&ID.
**Maps to:** **Phase8-a** (default-by-stage bug fix).

## Slide 40 — Client Rejection: Comments and Supporting Attachments
**What it shows:** Field rules for the client's own Reject form: Reason(s) required, Comments required, attachment encouraged-not-mandatory; new helper text under the upload field; instruction not to label the field "(optional)"; a submission warning; and a new required "authorisation acknowledgement" gating the submit button alongside Reason/Comments.
**Where it lives:** **Approval Details** tab, client's own "Record client response" form, Rejected selection.
**Maps to:** **0B.10-a/b/c/d** (all four items sourced from this slide).

## Slide 41 — Add Decision Record / Revision Input (client-side flow) + append-only rules
**What it shows:** After the client submits Approved/Rejected, they themselves see an "Add Decision Record / Revision Input" button to add more evidence afterward — the strongest evidence that clients (not just TPS) can write to this register. Confirms records are append-only, notify the TPS project team, and get a distinct Approval History event ("Supporting evidence added by client"). Explicitly defers linking later evidence into the next revision ("This will come next stage, for now it is unlinked").
**Where it lives:** Same Decision Records & Revision Inputs panel, client's own view.
**Maps to:** **Phase1-b** (client write access — this slide is what reversed the earlier TPS-only call), and the deliberately-deferred linking mechanism (out of scope for now).

## Slide 42 — Project Access Notifications
**What it shows:** Every user added to a project gets one automatic email confirming project number/name, role/access level, drawing-approval-authority status, and a link to the project.
**Where it lives:** Sent automatically when a Super Admin grants a user project access (Access Management module).
**Maps to:** **Phase8-b** (fixed the broken "View Project" link in this exact email).

## Slide 43 — Drawing Approval Notifications
**What it shows:** When "Eligible for Drawing Approval" is enabled, the user gets an appointment email confirming authority, a register link, and an outstanding-approvals summary. Each drawing released for client review notifies all eligible approvers; first decision closes the request for everyone else. Explicit rule: ordinary project users get access notifications but NOT approval-request emails.
**Where it lives:** Sent automatically (a) when eligibility is granted, and (b) each time a drawing releases for client review.
**Maps to:** **Phase8-c** (fixed recipient targeting — was emailing every client user, not just eligible/project-scoped ones), **Phase8-d** (added the missing outstanding-approvals summary).

## Slide 44 — TPS Engineer and Super Admin Permissions (master table)
**What it shows:** The full permissions matrix for every Controlled-Drawing action (Grant approval authority, Change Route, Record External Decision, Add Decision Evidence, Reverse, Release Now, **Recall**, Release-to-Client-Access) — Engineer vs. Super Admin. Also includes a second table ("Added by JU Lin") covering general project/org admin actions (Create/edit project, change stage, link Externals) — all Super-Admin-only, Engineer: No.
**Where it lives:** Reference table, not a screen — cross-checked against actual `[Authorize]` policies in the codebase.
**Maps to:** **Section L** (Permissions Summary Table) — this slide's "Recall: Yes/Yes" row is what resolved the Slide 28 vs. Slide 44 contradiction (Open Question 1).

## Slide 45 — Future Enhancements for LiveAccess (explicitly out of scope)
**What it shows:** Three deferred features: Project Access Matrix (a formal sign-off document at project registration), Project Stage Baselines + CVO (Change/Variation Order) identification, and Multi-Stage External Approval (separate EPC + Plant Owner approvals — this build supports only one external decision per revision).
**Where it lives:** N/A — none of this is built or being built in this effort.
**Maps to:** "Explicitly out of scope for now" section of the tracker.

## Slide 46 — File Placement (found late, not in the original PDF export)
**What it shows:** Disambiguation guide for Supporting Files vs. Decision Records: category badges ("REVISION CONTENT" / "DECISION AUDIT TRAIL"), shorter alternate panel descriptions, concrete example bullet lists for each upload box, and a new UX pattern — a disambiguating question inside each upload box ("Would this file still matter if no client decision had occurred?" / "Does this file prove a decision or explain why the design must change?").
**Where it lives:** Same two panels as slides 33–35 — Supporting Files (Overview tab) and Decision Records & Revision Inputs (Approval Details tab).
**Maps to:** **Phase5-f** — the collapsible "What goes here?" help sections on both panels.

---

## Cross-Reference: Slide → Tracker Phase (quick lookup)

| Slides | Phase / Section |
|---|---|
| 3, 6, 7, 8, 9 | 0B.2 (status wording), 0B.3 (audit filtering) |
| 4 | Phase 0 item 4 (PDF stamp) |
| 5, 30 | 0B.1 (Release to Client Access / Revoke) |
| 10, 11, 12 | Phase 7 (Navigation Mode Split) |
| 13, 14, 15, 16 | 0B.4, 0B.5, 0B.6 (button/panel wording through the lifecycle) |
| 17–22, 41 | Phase 1 (Decision Records & Revision Inputs) |
| 23–27 | Phase 2 (Record Decision Received Outside LiveAccess) |
| 28, 29 | Phase 3 (Recall) |
| 31, 32 | Phase 4 (Change Route) |
| 33–36 | Phase 5 (Supporting Files reconciliation), Phase 6 (Revision History) |
| 37, 38 | Section H (Client Approval Authority) |
| 39 | Phase 8 (defaults by project stage) |
| 40 | 0B.10 (rejection form) |
| 42, 43 | Phase 8 (notifications) |
| 44 | Section L (permissions table) |
| 45 | Out of scope |
| 46 | Phase 5 (file-placement help text) |

---

*Document created 2026-09-09 as a companion reference to `approval_workflow_redesign_tracker.md` (implementation decisions/status) and `approval_workflow_redesign_test_cases.md` (execution steps). This file does not track status — it only maps slide content to module/screen/phase. Refer to the tracker for what's actually built vs. still open.*
