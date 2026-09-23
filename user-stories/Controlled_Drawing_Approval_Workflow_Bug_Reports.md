# Controlled Drawing Approval Workflow — Bug Reports (Manual Test, 2026-09-09 to 2026-09-10)

**Tested on:** `https://dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (only project used, per instruction)
**Tester:** SG_USER_ADMIN (Super Admin), ROGGER_CLIENT (Client — access to 2609-01 granted 2026-09-10 to enable client-side Flow B–E testing)
**Test drawings used:** `2609-01-UT01` (Flow A — No Client Approval), `2609-01-LA01` (Flow B — Client Approval Required)
**Reference:** `approval_workflow_redesign_tracker.md`, `tests/controlled_drawings_module/approval_workflow_redesign_test_cases.md` (Flows A–K), `Controlled_Drawing_Approval_Workflow_UIConcept_Reference.md`

**2026-09-10 update:** Re-tested against the client-provided updated tracker/test-case documents (Flows A–K, Phases 0–8 + Section H). BUG-B1 below is re-classified per the updated tracker's own confirmed decision (see note under BUG-B1). One new blocking defect found: **BUG-C1**.

---

## Flow A — No Client Approval Route (drawing 2609-01-UT01)

### BUG-A1: "TPS review started" event is logged twice on drawing creation

**Steps to reproduce:**
1. Open Project 2609-01 → Drawings tab → Add Drawing.
2. Fill Title, Drawing Type, Category. Leave Client Approval Required = No. Create Drawing.
3. Open the new drawing → upload Issue PDF + Source File → Confirm Upload.
4. Go to Approval Details tab → check Approval History table.

**Expected:** One "Record created" event, followed by one "TPS review started" event.

**Actual:** "TPS review started" appears **twice**, same timestamp, both rows.

**Extra defect on the same rows:** the **User** column is blank ("—") on both "TPS review started" rows — it should show the user who confirmed the upload (SG_USER_ADMIN).

**Also reproduced on:** Flow B (drawing 2609-01-LA01) — same duplicate, same blank User. Not route-specific.

---

### BUG-A2: Approval History wording drops the word "engineering" from TPS approval event

**Steps to reproduce:**
1. On drawing 2609-01-UT01 (or any drawing), complete TPS review (click "Complete TPS Review" / "TPS Release for Client Review").
2. Go to Approval Details tab → Approval History table.
3. Read the Details column for the "TPS approved" row.

**Expected:** `Internal engineering approval completed`

**Actual:** `Internal approval completed` — the word "engineering" is missing.

**Also reproduced on:** Flow B (drawing 2609-01-LA01) — identical text, same missing word.

---

### BUG-A3: New drawing shows an undocumented "RESERVED / AWAITING FILE" status badge

**Steps to reproduce:**
1. Create any new Controlled Drawing (Add Drawing → Create Drawing).
2. Without uploading any files yet, look at the top status badge on the drawing's own detail page.

**Expected:** A status matching the documented model — "Awaiting File" (per the workflow spec tables).

**Actual:** Badge reads **"RESERVED / AWAITING FILE"** — "RESERVED" is not a documented status anywhere in the approval workflow spec.

---

## Flow B — Client Approval Required Route (drawing 2609-01-LA01)

### BUG-B1: "Time left to reverse" countdown wrongly appears on a Client-Approval-Required drawing

**Steps to reproduce:**
1. Create a drawing with Client Approval Required = **Yes**.
2. Upload Issue PDF + Source File → Confirm Upload.
3. Go to Approval Details → Open Approval Review → click "TPS Release for Client Review".
4. Look at the Reverse Approval section, below "Available within 6 hours of approval only".

**Expected:** This route already shows a **live countdown in the top page badge** ("RELEASE SCHEDULED - CLIENT REVIEW IN HH:MM:SS"). The separate inline **"Time left to reverse: HH:MM:SS"** badge is meant to appear only for the No-Client-Approval route (which has no top-badge countdown of its own) — it should never show alongside the Yes-route's own top countdown.

**Actual:** Both countdowns show at the same time on this Yes-route drawing — the top badge countdown AND the inline "Time left to reverse" badge, duplicating the same information.

**RE-CLASSIFIED 2026-09-10 — NOT A BUG:** The updated tracker's own "0B.5-e follow-up, 8 Sep 2026" entry documents that the dev team deliberately widened this badge's scope so the inline "Time left to reverse" indicator also shows during the Yes-route's pre-release hold window. This is confirmed intended behavior, not a defect. Leaving this entry in place for audit-trail purposes only — do not action.

*(See BUG-A1 and BUG-A2 above — both also confirmed reproducing on this same Flow B drawing.)*

---

### BUG-C1: No Super Admin UI path exists to grant "Client Approval Authority" — blocks all client-side approve/reject/recall actions

**Steps to reproduce:**
1. As Super Admin, open Edit Project (2609-01) → User Access tab → grant a Plant Owner/Client user (ROGGER_CLIENT) project access via "Set Access" (Plant Owner Profile: Commercial & Technical, Start Date: today). Save.
2. Confirm the grant took effect: log in as that client — project 2609-01 now appears in their project list, and the Approval Register / drawing Approval Details page are both visible.
3. On the drawing's Approval Details page (`2609-01-LA01-R00`, status "Released for Client Review"), look at the Client Status card.

**Expected:** Per the tracker's Section H ("Client Approval Authority permission model"), a client with valid project access who is the assigned client contact should either (a) already have approval authority by default, or (b) have a clear, discoverable Super Admin control to grant it.

**Actual:** The Client Status card shows: *"You do not have Client Approval Authority for this project. Contact your Super Admin to request access."* — but there is **no such control anywhere in the Super Admin UI**. Checked and confirmed absent from all of:
- Edit Project → User Access → Set Access modal (only exposes Plant Owner Profile + Start Date)
- Edit Project → Externals tab (unrelated — links EPC/Installation/Workshop organisations, not client approval rights)
- Edit Project → Project Details tab
- Users → Manage Account page for the client user
- Add Plant Owner User creation form (not even settable at account creation)

**Impact:** This is a hard blocker for exercising the client-side steps of Flows B, C, D, and E (Approve, Reject, Recall's client-visible effects, Decision Records submitted by the client) — the permission this whole redesign phase (Section H) is built around cannot be granted through the product's own admin surface, for any client, on any project.

**Evidence:** `user-stories/evidence/BUG_C1_no_client_approval_authority.png`

---

### BUG-F1: "Change Route" button is completely non-functional

**Steps to reproduce:**
1. Create a fresh drawing (either Client Approval Required = Yes or No), upload Issue PDF + Source File, leave it at "Pending TPS Review" (do not approve yet).
2. Reach it via Approval Review context: Project Overall → Approvals → click into the drawing (not the plain Drawings tab).
3. Confirm you're in Approval Review context: header shows "Client Review Required: Yes/No | Change Route | Back to Approval Register" per `[Phase4-a/b]`.
4. Click **Change Route**.

**Expected:** Per the tracker's Phase 4, a modal opens showing the real current value and the exact Yes→No (or No→Yes) impact message, with Reason (+ "Other" follow-up text) and a confirmation checkbox before the change can be confirmed.

**Actual:** Nothing happens. No modal, no dialog, no toast, no navigation, no console error, no JS exception, no native `confirm()`/`prompt()` dialog (checked explicitly with a Playwright dialog listener) — the button is a complete no-op. Reproduced on both a Yes-route drawing (2609-01-LA09) and a No-route drawing (2609-01-LA10), and reproduced on a repeated double-click.

**Impact:** This is a hard blocker for all of Flow F (Phase 4, Change Route) — steps 2 through 10 all depend on the modal actually opening. Currently there is no way to change a drawing's Client Approval Required route after creation through the UI.

**Evidence:** `user-stories/evidence/BUG_F1_change_route_no_op.png`

---

### BUG-H1: "Revision basis" note and "View R00 Decision Records" shortcut never render on a new revision

**Steps to reproduce:**
1. On an already-decided drawing (2609-01-LA02, R00 Approved), open **Revision History** → **Create New Revision**.
2. Fill Revision Reason (a dropdown, e.g. "Design update") and Revision Notes (free text, e.g. "Updated per site survey feedback (QA-R01-TEST).") — both required/optional fields the create form itself exposes.
3. Upload Issue PDF + Source File, submit → R01 is created ("Draft / Pending TPS Review").
4. Check R01's **Overview** tab and **Approval Details** tab (both plain Drawing Detail mode and Approval Review mode via "Open Approval Review").

**Expected:** Per the tracker's Phase 6, a "Revision basis: [typed reason]" note should render on the new revision, and a "View R00 Decision Records" shortcut should appear to jump back to the prior revision's evidence.

**Actual:** Neither element appears anywhere on R01 — not the typed Revision Reason, not the Revision Notes text, not a shortcut link to R00's Decision Records. The Overview tab's Drawing Overview card has no field for either at all; the data appears to be silently dropped after submission rather than displayed.

**Impact:** Loses the stated purpose of Phase 6 — connecting a new revision back to why it exists and what informed it. A reviewer opening R01 has no way to see the revision reason/notes that were typed in at creation time.

**Evidence:** `user-stories/evidence/BUG_H1_missing_revision_basis.png`

---

### BUG-K1: No "last eligible approver removed" alert email is sent when the guardrail's own trigger condition fires

**Steps to reproduce:**
1. On project 2609-01, confirm ROGGER_CLIENT is the only user with granted project access (the project's only eligible client approver).
2. Go to Edit Project → User Access → click **Revoke** next to ROGGER_CLIENT → **Save Changes**.
3. Note the exact time (confirmed via Audit Log: `PROJECTACCESS | ROGGER_CLIENT | REVOKE`, 09/11/2026, 15:39 GMT+8).
4. Check the inbox of every Super Admin on the project — in this case `somveer@mail.megamindstechnologies.com` (the `SG_USER_ADMIN` login).

**Expected:** Per Section H-a, removing the last eligible client approver should trigger an alert email to every Super Admin, with a working "Manage Project Access" deep link.

**Actual:** **No email arrived at all**, confirmed directly by the user checking the inbox around the exact revoke timestamp. The Audit Log's own "REVOKE — DETAILS" modal (User, Project, Profile, Access Was Valid From, Previous Expiry) has no field indicating an alert was queued or sent either — there's no trace of the notification anywhere in the product, not just an unconfirmed email.

**Impact:** Section H-a's core safety mechanism — warning Super Admins the moment a project has zero eligible client approvers — does not fire. A project can silently end up with no one able to approve drawings, and nobody is told.

**Evidence:** `user-stories/evidence/BUG_K1_no_approver_alert.png`

---

## Label Consistency

### BUG-L1: Field labels are ALL CAPS in the creation form but Title Case on the drawing's own Overview tab

**Steps to reproduce:**
1. Project 2609-01 → Drawings tab → Add Drawing. Note the field labels: `TITLE`, `DRAWING TYPE`, `CATEGORY`, `SCOPE`, `ORIGIN`, `CLIENT APPROVAL REQUIRED` — all shown in uppercase.
2. Create the drawing, then open its Overview tab.
3. Compare the same fields there: `Title`, `Scope`, `Client Approval Required`, etc.

**Expected:** The same field, same data, should read consistently across both screens.

**Actual:** The creation modal renders labels in uppercase (CSS text-transform); the Overview tab renders the identical labels in plain Title Case. Two different label styles for the same fields depending on which screen you're on.

---

### BUG-L2: "Project Stage" shows different casing on two tabs of the same drawing

**Steps to reproduce:**
1. Open any drawing → Overview tab → find "Project Stage".
2. Open the same drawing → Approval Details tab → find "Project Stage" again.

**Expected:** Same value, same casing, on both tabs.

**Actual:** Overview tab shows **`DRAFT`** (all caps). Approval Details tab shows **`Draft`** (Title Case). Same field, same underlying value, inconsistent casing.

---

### BUG-L3: Drawing tab bar is missing "Linked Systems" and "Supporting Files" as their own tabs

**Steps to reproduce:**
1. Open any Controlled Drawing's detail page.
2. Look at the tab bar.

**Expected (per the approval workflow spec):** Overview | Linked Systems | Supporting Files | Approval Details | Revision History (5 tabs).

**Actual:** Only 4 tabs shown — **Overview | Linked Objects | Approval Details | Revision History**. "Linked Systems" has been renamed to "Linked Objects," and "Supporting Files" has no tab of its own — it's embedded inside the Overview tab instead.

---

## Client-Side Notification & Routing (reported by client Claus Siegaard via chat, 2026-09-15; partially re-verified live)

### BUG-C2: Client is routed to the TPS-only "Record Decision Received Outside LiveAccess" modal instead of their own Approve/Reject screen

**Reported by:** Claus Siegaard (client), via chat screenshots, 2026-09-15.

**Steps to reproduce (as reported by client):**
1. Client receives the "drawing pending your review" notification email (TPS LiveAccess branded, per the Slide 43/Slide 25 email templates).
2. Client clicks the **"View Drawing in LiveAccess"** button in the email.
3. Client is prompted to log in — succeeds.
4. Client is **not** taken directly to the drawing's approval screen (separate complaint — see note below).
5. Once the client navigates to the drawing, the screen shown is the **"Record Decision Received Outside LiveAccess"** modal (Client Decision toggle, Client Representative, Decision Date, Response Channel, Decision Summary, file uploads) — the same modal documented in `Controlled_Drawing_Approval_Workflow_UIConcept_Reference.md` Slide 23 as **TPS/Super-Admin-only**.
6. Client cannot complete an approval from this screen — reported directly as *"and I could not approve..."*.

**Expected:** Per spec (Flow D step 1 of `approval_workflow_redesign_test_cases.md`: "Button visibility ... absent for client"), a client should never see this modal at all. The client's own approval screen should show a simple Approve/Reject decision box (the "Direct Client Decision" view, Slide 17).

**Actual:** Client is shown the TPS-only decision-recording modal and cannot approve through it.

**Live re-verification status (2026-09-15, using client login on drawing 2609-01-LA08):** Could not be fully reproduced end-to-end yet — this specific client test account currently has **no Client Approval Authority granted** (see BUG-C1), so it hits a different wall first: a plain "You can view this approval request, but you are not authorised to approve or reject drawings for this project" message, rather than reaching either the correct Approve/Reject screen or the incorrect TPS-only modal. Since BUG-C1 also means there is no UI path to grant this test account approval authority, full reproduction of BUG-C2 is currently **blocked by BUG-C1**. Claus's own account evidently does have some level of approval capability (he reached a decision-entry form, just the wrong one), so this is not a duplicate of BUG-C1 — it's a distinct, likely-related defect in role-based screen routing.

**Impact:** If confirmed, this is a hard blocker for the entire client-approval flow for any client who does have approval rights — they would be functionally unable to approve/reject drawings via the intended UI.

**Evidence:** Client-provided chat screenshots (email + modal), not yet reproduced with an authorised client account.

---

### BUG-N1: Client does not receive the "drawing released for client review" notification email

**Reported by:** Live testing, 2026-09-15, using client account `somveergurjar.megaminds+11@gmail.com` (ROGGER_CLIENT) on drawing `2609-01-LA08`.

**Steps to reproduce:**
1. Drawing `2609-01-LA08` (Client Approval Required = Yes) was released for client review — confirmed via its own Approval History: "11 Sept 2026, 02:35 (GMT+8) — Released for Client Review — System — Client approval requested".
2. Checked the inbox for `somveergurjar.megaminds+11@gmail.com` (the client on this project) for the corresponding notification email.
3. Checked spam/junk folder as well.

**Expected:** Per Slide 43 ("Drawing Approval Notifications"), each drawing released for client review should notify all eligible approvers on the project via email.

**Actual:** No email arrived — checked both inbox and spam, confirmed absent.

**Note:** This account currently has no Client Approval Authority granted (BUG-C1), so it's unconfirmed whether "eligible approver" even applies to it — the missing email could be a symptom of BUG-C1 (not eligible, so not notified) rather than a fully independent defect. Re-test once an account with confirmed approval authority is available, to isolate whether this is BUG-C1's downstream effect or a separate notification-pipeline bug (same pattern as BUG-K1, where a different required notification silently failed to send).

**Impact:** Without this email, a client has no prompt to know a drawing needs their review at all — compounds BUG-C2's severity (even a client who *does* have approval rights may not be notified to act).

---

## Issue #88 Verification — Drawing Register vs. Approval Register "active revision" discrepancy (client: Ju Lin, drawing 2608-08-PN01)

**Verified:** 2026-09-23, live on `https://dev.liveaccess.ai`, project **2609-01 / SG_INSURE'S_AUTOMATION** only, using a fresh Project-scope drawing built end-to-end (`2609-01-LA20`: R00 approved by client → Active; R01 created, TPS-approved, released, then rejected by client — all client decisions recorded via Super Admin's "Record Decision Received Outside LiveAccess" modal, since `CLIENT_ADMIN_EMAIL`/ROGGER_CLIENT still cannot self-approve — see BUG-C1). Checked as Super Admin, TPS Engineer, and Client (ROGGER_CLIENT).

### Client's reported bug — NOT REPRODUCED (as described)

**Client's claim:** a rejected latest-revision drawing shows under the Approval Register's "Outstanding" tab, and the "↳ R04 active" secondary-line UI is missing there (even though Drawing Register has it).

**Actual, on a fresh reproduction:** `2609-01-LA20` (R01, Rejected, R00 still Active) correctly appears **only under the "Rejected" tab**, not "Outstanding" — confirmed for Super Admin, TPS Engineer, and Client roles. The secondary line **"↳ R00 active" is present and correct** in the Approval Register row, identical in wording/placement to the Drawing Register row, for all three roles. Drawing Register row (Super Admin/Engineer): `2609-01-LA20 | R01 | LAYOUT | PROJECT | ... | REJECTED | ↳ R00 active | RELEASED FOR CLIENT REVIEW | REJECTED`. Approval Register "Rejected" tab row (Client): `2609-01-LA20 | R01 | LAYOUT | PROJECT | ... | REJECTED ↳ R00 active | RELEASED FOR CLIENT REVIEW | REJECTED`.

**Caveat:** this does not conclusively clear the client's own drawing (2608-08-PN01, R00–R08, 8 revisions deep) — it is possible the bug is specific to a longer revision chain, or to a decision recorded via a real client login rather than the Super Admin's outside-LiveAccess modal, neither of which this session could fully replicate (client-side rejection is blocked by BUG-C1; a deep multi-revision chain was not built, given time). Recommend re-testing directly against 2608-08-PN01 if/when accessible, or building an 8-revision chain, before closing #88 as not-a-bug.

### BUG-D1 (new): Client's Approval Register "All" tab silently omits already-decided (Rejected) drawings

**Steps to reproduce:**
1. As Client (ROGGER_CLIENT), open Project 2609-01 → Approvals.
2. On the "All" tab (no filters applied), read the full row list.
3. Compare against the "Rejected" tab's row list.

**Expected:** "All" should be a superset of every other tab — every drawing visible in "Rejected" should also appear in "All".

**Actual:** `2609-01-LA20` (Rejected, latest rev R01) is **absent from the "All" tab** for the Client role — only two other still-pending ("AWAITING") drawings show there — but the same drawing **is present and correctly rendered** (with the "↳ R00 active" line) under the "Rejected" tab. Not reproduced for Super Admin/Engineer, who see it under "All" as expected — this appears to be a Client-role-specific filtering defect on the "All" tab.

**Evidence:** `bug88chk_08_client_approvals_tab.png`, `client_full_all_tab.png`, `client_rejected_tab.png` (session scratchpad, not committed to repo).

**Impact:** Medium — a client landing on the default "All" tab could believe there is nothing to review or nothing has happened on a drawing that was in fact already rejected, since it's invisible there; they'd only see it by proactively clicking "Rejected".

---

## Summary Table

| ID | Title | Flow/Area | Severity suggestion |
|---|---|---|---|
| BUG-A1 | Duplicate "TPS review started" event with blank user | Flow A & B (shared) | Medium — audit trail accuracy |
| BUG-A2 | "Internal approval completed" missing the word "engineering" | Flow A & B (shared) | Low — copy/wording only |
| BUG-A3 | Undocumented "RESERVED / AWAITING FILE" status badge | Flow A | Low — needs client confirmation on wording |
| BUG-B1 | ~~Duplicate reversal countdown shown on Yes-route drawing~~ — **re-classified 2026-09-10, confirmed intended per tracker 0B.5-e follow-up** | Flow B | N/A — not a bug |
| BUG-C1 | No Super Admin UI path to grant "Client Approval Authority" — blocks all client approve/reject/recall testing | Flows B–E (client-side) | **High — blocks client-decision functionality entirely** |
| BUG-F1 | "Change Route" button is a complete no-op — no modal, dialog, or error on click | Flow F | **High — blocks the entire Change Route feature** |
| BUG-H1 | "Revision basis" note and "View R00 Decision Records" shortcut never render on a new revision | Flow H | Medium — feature silently missing, no error |
| BUG-K1 | No "last eligible approver removed" alert email is sent — confirmed via live inbox check | Flow K | **High — core Section H-a safety mechanism doesn't fire** |
| BUG-L1 | Field labels: uppercase in modal vs. Title Case in Overview | Label Consistency (low priority per instruction) | Low — visual polish |
| BUG-L2 | "Project Stage" casing differs between Overview and Approval Details tabs | Label Consistency (low priority per instruction) | Low — visual polish |
| BUG-L3 | Missing "Linked Systems" / "Supporting Files" as separate tabs | Label Consistency / Structure | Medium — deviates from spec navigation model |
| BUG-C2 | Client routed to TPS-only "Record Decision Received Outside LiveAccess" modal instead of own Approve/Reject screen | Client-side routing (reported by Claus Siegaard) | **High — blocks client approval; not yet fully reproduced, blocked by BUG-C1** |
| BUG-N1 | Client does not receive "released for client review" notification email (checked inbox + spam) | Client-side notifications | High — client has no prompt to act; may be downstream of BUG-C1 |
| Issue #88 | Client-reported "rejected drawing shows under Outstanding, missing ↳ active-rev line" — **not reproduced** on a fresh drawing; correctly lands under "Rejected" with the secondary line intact, all 3 roles | Approval Register (client: Ju Lin) | See caveat — re-test against client's own 8-revision drawing before closing |
| BUG-D1 | Client role's Approval Register "All" tab omits already-decided (Rejected) drawings that the "Rejected" tab shows correctly | Approval Register (Client role only) | Medium — client can miss a decided drawing on the default tab |

---

*Filed 2026-09-09 from live manual testing against project 2609-01 / SG_INSURE'S_AUTOMATION; updated 2026-09-10 against the client's revised tracker/test-case documents (Flows A–K). Marked evidence screenshots are stored under `user-stories/evidence/`. Per instruction, the BUG-L1/L2/L3 casing-consistency items remain informational/low-priority suggestions, not blockers.*
