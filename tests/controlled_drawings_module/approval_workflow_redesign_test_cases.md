# Approval Workflow Redesign — Test Cases (Flows A–K)

Companion to `user-stories/approval_workflow_redesign_tracker.md`. This file holds the actual
executable test flows — Flow A through Flow K — covering all 11 phases/sections of the Controlled
Drawing Approval Workflow Redesign (Phase 0 through Phase 8, plus Section H).

**Scope discipline (per user instruction, 2026-09-10):** Every test in this file must be executed
against project **2609-01 / SG_INSURE'S_AUTOMATION** only. Do not create test data in any other
project.

**How to use this file:** each Flow is a continuous, real lifecycle walkthrough (not isolated unit
checks) — this is deliberate, since Phase 0B alone touches ~40 individually-tracked items, and
testing them one at a time would need dozens of separately-staged drawings. Where a check needs
its exact wording confirmed word-for-word, the tracker ID in brackets (e.g. `[0B.4-a/b]`) points to
the source tracker's own detailed item — cross-reference `approval_workflow_redesign_tracker.md`
(or the original shared tracker document) for the full deck-slide evidence behind each ID.

**Execution status legend used in the companion execution report:** ✅ Pass · 🐞 Defect found ·
⚠️ Partial/undetermined · ⏭️ Not yet executed.

---

## Flow A — No-Client-Approval drawing, start to finish

1. Create a drawing with **Client Approval Required = No**. Upload the required files.
   **Check**: top badge shows DRAFT / PENDING TPS REVIEW.
2. Open Approval Details as TPS/Super Admin. **Check**: approve button reads **"Complete TPS
   Review"**, no helper text below it `[0B.4-a/b]`.
3. Click approve. **Check**: top badge stays DRAFT (no countdown — Yes-route only). TPS Status
   shows **"Review Completed – Approval Scheduled"** `[0B.2-d]`. TPS card shows "Completed by
   [name] · [date]" `[0B.6-b]`. Reverse Approval shows its helper line `[0B.5-b]` plus the
   "Time left to reverse: HH:MM:SS" countdown `[0B.5-e]`; Override is visible-but-disabled if not
   Super Admin `[0B.5-d]`.
4. Click **"Release to Client Access"**, confirm the modal `[0B.1-a]`. **Check**: badge → ACTIVE,
   TPS Status → "Approved" immediately. New blue "Released early via Release to Client Access, by
   [name]" card with the real current time `[0B.1-l]`. Approval History shows "Released for Client
   Access" and "TPS Approval Became Effective" `[0B.1-d]`.
5. Switch to the client user. **Check**: drawing is now visible/downloadable `[0B.1-a]`. Approval
   History (client view) shows "Released for Client Access" but **not** "TPS Approval Became
   Effective" `[0B.3-a]`.
6. Back as TPS: click **"Revoke Client Access"**, type a reason, confirm `[0B.1-g]`. **Check**:
   client loses access; "Client Access Revoked" event appears both sides. TPS Status still reads
   **"Approved"** (not reverted to "Review Completed…") `[0B.1-k-2]`. Reverse/Override do **not**
   reappear `[0B.1-k-2]`.
7. Click **"Release to Client Access"** again — confirm it re-releases cleanly `[0B.1-g Test 4]`.
8. If this drawing is an auto-created P&ID: check the linked System's own "Create New Revision" is
   unlocked `[0B.1-n]`.
9. Download the Issue PDF. **Check**: stamp reads "STATUS: ACTIVE – TPS APPROVED" with the same
   real release time as step 4 `[0B.1-c Test 5, 0B.1-l Test 2]`.

## Flow B — Client-Approval-Required drawing, both outcomes

1. Create a drawing with **Client Approval Required = Yes**. Upload the required files.
   **Check**: Client panel shows **"Pending TPS Release"** with helper text `[0B.4-c/d]`.
2. Open Approval Details. **Check**: approve button reads **"TPS Release for Client Review"** with
   helper text `[0B.4-a/b]`.
3. Click approve. **Check**: top badge becomes a **live countdown** — "RELEASE SCHEDULED - CLIENT
   REVIEW IN HH:MM:SS" `[0B.5-a]`. TPS Status → "Release Scheduled" `[0B.2-b]`. TPS card: "Completed
   by [name] · [date]" `[0B.6-b]`. Client card: "Scheduled for client release: [date] (GMT+8)"
   `[0B.5-c]`. Reverse shows two helper lines plus a duplicate "Time left to reverse" badge
   `[0B.5-b, 0B.5-e follow-up]`; Override is visible-but-disabled for non-Super-Admin `[0B.5-d]`.
4. **Branch (throwaway drawing)** — repeat steps 1–3, click **Reverse Approval**, type a reason,
   confirm `[0B.1-e]`. **Check**: returns to Draft/Pending TPS Review, reversal shows in Approval
   History with your reason. Discard, return to main flow.
5. On the main drawing: wait out the window or (Super Admin) click **Override - Release Now**,
   type a reason, confirm `[0B.1-f]`. **Check**: top badge → **"FOR CLIENT REVIEW"** `[0B.9]`. TPS
   Status → "Released for Client Review" `[0B.2-e]`. TPS card gains "Released for client review:
   [time]" `[0B.6-c]`. Client card → "Awaiting Client Response" + helper line `[0B.6-a, 0B.6-d]`.
6. **Branch — pick one outcome (fresh copy for the other if you want both):**
   - **Approve**: as client, approve with no attachment. **Check**: badge → **"ACTIVE - CLIENT
     APPROVED"** `[0B.7-a]`. TPS Status → "Approved" `[0B.7-b]`. Client Status → "Approved"
     `[0B.7-c]`. Approval History Details: "Authenticated LiveAccess decision | Revision R0X | No
     attachment supplied" `[0B.7-d]`.
   - **Reject**: as client, select Rejected. **Check**: Attachment label has no "(optional)"
     `[0B.10-b]`, helper text about what to attach appears `[0B.10-a]`. Submit stays disabled until
     the acknowledgement checkbox is ticked `[0B.10-c/d]`. Submit. **Check**: badge → **"REJECTED -
     NOT FOR USE"** `[0B.8-a]`. Client Status → "Rejected" `[0B.8-b]`. TPS panel shows the
     reassurance line `[0B.8-c]`.

## Flow C — Decision Records & Revision Inputs (Phase 1)

**Preconditions**: two Client-Approval-Required drawings at "released, awaiting client response"
(Flow B step 5) — main + a throwaway for the branch in step 9. A No-Client-Approval drawing for
step 1.

1. **No-Approval route never shows this section** `[Phase1-a]`.
2. **Hidden before any decision**, Yes-route.
3. **Client responds, no attachment.** Approve with nothing attached. **Check**: section appears
   collapsed: "No attachment supplied. The authenticated client action is the decision record; TPS
   may add decision evidence or revision inputs when needed."
4. **With an attachment instead** (use throwaway drawing, Reject + attach a file). **Check**:
   collapsed summary reads "Client markup (1) submitted directly. TPS may add decision evidence or
   revision inputs; original client files remain unchanged."
5. **Open Register.** Expands into the table + "Append-only and linked to R0X..." with the real
   revision number. The client's attachment appears under **"Submitted with Client Decision"**.
   Click the file — confirm it downloads.
6. **Hide** collapses back — not a one-way door.
7. **TPS adds a record afterward.** Helper text about not changing the decision shows. Submit with
   Access = Client Access. **Check**: new row under **"Added After Client Decision"** `[0B.2-q]`.
   Approval History gains "Supporting evidence added by TPS."
8. **Provided By = Client**, added by a TPS user — confirms provider vs. enterer tracked separately.
9. **Access = TPS Internal** — confirm completely absent from the client's own view.
10. **Client adds their own record.** No Access/Provided By fields shown — silently forced.
11. **Historical revision respects its own decision** — view an older revision, confirm section
    reflects that revision's own state.

## Flow D — Record Decision Received Outside LiveAccess (Phase 2)

**Preconditions**: three Client-Approval-Required drawings released, awaiting response — one for
Approved, one for Rejected, one fresh for the regression check. A known authorised-plant-user count.

1. **Button visibility.** "Record Decision Received Outside LiveAccess" shows for TPS; absent for
   client.
2. **Written channel (Email) requires the Decision Record file** — submit stays disabled without it.
3. **Verbal channel (Meeting) accepts a Decision Summary instead** — clear both, confirm disabled
   again + "No written decision record available" line.
4. **Live notify count is real**, not a placeholder.
5. **Full submit — Approved**, with a Decision Record file + 2 Client Markup files. **Check**: modal
   swaps to confirmation view with the exact deck paragraph, single "Close" button `[Phase2-a]`.
6. **Close.** Badge/Client Status move to Active/Client Approved. Approval History shows "Client
   decision recorded by TPS" immediately, "Plant users notified" shortly after.
7. **Client Markups land under "Submitted with Client Decision"**, Provided By "Client."
8. **Client panel shows compact layout**: "[Rep], [Company] | Email | [Date]," Decision Summary
   block, downloadable Decision Record, "Recorded by [real name] from client evidence."
9. **Plant-user Notification panel** shows real count, no retry button.
10. **Both new event types visible to the client too.**
11. **Rejected branch** (second drawing): Reason(s)/Comments required; "A new revision is
    required" note; badge → REJECTED - NOT FOR USE.
12. **Regression**: a normal direct-in-LiveAccess response (third drawing) is completely unaffected.
13. **Historical view** of an old externally-recorded revision shows that revision's own data.

## Flow E — Recall From Client Review (Phase 3)

**Preconditions**: main drawing released/awaiting response; second drawing still in its 6-hour hold;
an auto-created P&ID if available; known plant-user count.

1. **Button visibility**: "Recall From Client Review" red-outlined, next to Record-Decision button;
   absent for client.
2. **Excluded for auto-created System Process P&ID.**
3. **Reason required** to enable Confirm Recall.
4. **Notify count matches Phase 2's own.**
5. **Can't recall too early** — button absent during the still-holding second drawing.
6. **Full recall with notification.** Badge → **"RECALLED - NOT FOR USE"** immediately.
7. **Client panel shows who/when/why**, Recall Reason block.
8. **Plant-user Notification panel appears.**
9. **Approval History shows "Recalled from client review,"** red dot, visible both sides.
10. **Client can no longer respond** — no Approve/Reject controls.
11. **Removed from Outstanding Approvals lists**, shows red styling everywhere.
12. **Known gap, not a bug**: Approval Register's own "Outstanding" filter tab may still list it.
13. **New revision can still be created** on the recalled drawing.
14. **Full history retained** — the old recalled revision still shows "Drawing Recalled" once
    superseded.

## Flow F — Change Route (Phase 4)

**Preconditions**: two fresh, not-yet-approved drawings — one Yes, one No. Reach via Approval
Review context (Project Overall > Approvals > Review), not the plain Drawings tab.

1. **Button placement**: "Change Route" next to "Client Review Required: Yes/No," left of "View in
   Approval Register" — only in Approval Review context, never in Drawing Detail mode, System
   views, or client views `[Phase4-a/b]`.
2. **Modal reflects real current value** — exact Yes→No impact message.
3. **Reason required; "Other" needs a follow-up text field.**
4. **Confirmation checkbox required.**
5. **Full change, Yes → No.** Approve button text, Client panel, Approval Register membership all
   update live, no reload.
6. **Full change, No → Yes** — mirror check, exact impact message.
7. **Approval History shows "Approval route changed,"** visible to client.
8. **Disabled once TPS approves**, with the exact tooltip text.
9. **Server-side guard** — a stale-page attempt after approval is rejected, not silently accepted.
10. **A new revision gets its own fresh Change-Route window.**

## Flow G — Supporting Files vs. Decision Records Reconciliation (Phase 5)

**Preconditions**: a Client-Approval-Required drawing at R00, not yet approved, 2+ Supporting Files
already uploaded.

1. **Carry-forward defaults to nothing selected** on Create New Revision `[Phase5-e]`.
2. **Supporting Files stay editable through the 6-hour hold** — locked only at actual release, not
   at approval `[Phase5-a step 2]`.
3. **Locked wording mentions "release," not "TPS approval."**
4. **T2/T3 toggle**: defaults TPS Internal, "Promote to Client Access" updates the badge live.
5. **Client only sees promoted files** — the internal one is completely absent, not hidden.
6. **Direct download-URL endpoint is also protected**, not just the list.
7. **Supporting Files panel copy**: "REVISION CONTENT" badge, description, "What goes here?" link.
8. **Decision Records panel copy**: "DECISION AUDIT TRAIL" badge, its own description/examples.
9. **Decision Records stay open on R00's historical view** until R01's own release is initiated.
10. **Decision Records lock once R01 releases** — "Add" button replaced with a locked message.
11. **R01's own Decision Records are unaffected** by R00's lock.
12. **Regression**: both places the Supporting Files panel renders show the same locked/unlocked
    state.

## Flow H — Revision History Enhancements (Phase 6)

**Preconditions**: a drawing with 2+ revisions — R00 with a decision + Supporting File + Decision
Record, R01 created afterward with its own Revision Reason.

1. **Third section appears** per revision row: drawing package, Supporting Files, **Decision
   Records & Revision Inputs**.
2. **Decision Records show real data**, downloadable.
3. **Empty state** shows a correct "None recorded/attached" message, not a blank/error.
4. **Revision basis note** — "Revision basis: [typed reason]" now renders `[Phase6-b]`.
5. **"View R00 Decision Records" shortcut** expands R00, scrolls to it, briefly highlights.
6. **Shortcut targets structurally**, not by parsing the reason text — verify with a non-matching
   reason string.
7. **No shortcut on the very first revision.**
8. **Client sees only what they're allowed to**, in both sections.
9. **Access badges match reality** for a TPS viewer.
10. **Regression**: the two pre-existing sections (file package, Supporting Files) unaffected.

## Flow I — Navigation Mode Split (Phase 7)

**Preconditions**: a released, awaiting-response drawing reachable both via Drawings tab and via
the Approval Register's own Review button.

1. **"Open Approval Review" switches mode in place** — no navigation, same URL, controls reveal
   immediately `[Phase7-a]`.
2. **"Back to Approval Register" actually navigates back**, with this drawing highlighted.
3. **Arriving via the register shows the back button immediately.**
4. **Client sees "Back to Client Approval Register"** wording.
5. **Client can also switch modes locally.**
6. **Panel headers read "TPS Status"/"Client Status"** everywhere `[Phase7-c]`.
7. **Historical view unaffected.**
8. **Browser back button** returns to the non-approval-context view — a real navigation state.

## Flow J — Defaults, Notifications, Polish (Phase 8)

**Preconditions**: a project you can check at both Quotation and Execution stage (2609-01's own
current stage — check live rather than assume); a drawing already awaiting approval; two client
users, one eligible to approve, one not.

1. **Manual drawing default, Execution stage**: Client Approval Required defaults to **No**, can
   still be flipped to Yes.
2. **Manual drawing default, Quotation stage**: toggle locked/disabled at No.
3. **Auto-created P&ID, Execution stage**: still defaults **Yes**.
4. **Auto-created P&ID, Quotation stage**: now correctly defaults **No** `[Phase8-a fix]`.
5. **"View Project" links** land on the real Projects page, not a profile page, both emails.
6. **Notification goes only to eligible, project-scoped approvers** — not other users on the same
   project, not users from a different project.
7. **Outstanding-approvals summary** appears in the appointment email when relevant.
8. **No summary line** when nothing is outstanding.
9. **Regression**: stage changes don't retroactively alter existing drawings' approval requirement.

## Flow K — No Eligible Client Approver Guardrail (Section H-a)

**Preconditions**: a project with exactly one eligible client approver; Super Admin access to
check alert emails; ability to deactivate a user.

1. **Alert fires** when the last eligible approver is removed — every Super Admin gets an email
   with a working "Manage Project Access" deep link.
2. **No alert** when someone else is still eligible.
3. **Revoke path fires the same alert** when it removes the last eligible grant.
4. **Revoke path skips the alert** when it doesn't change the eligible count.
5. **Guardrail never blocks drawing creation or TPS review.**
6. **Client approval submission is still correctly blocked** with zero eligible approvers (existing
   403).
7. **Deactivated users don't count as eligible** — confirm via the `IsActive`/`IsDeleted` fix.
8. **Evidence count on an outside-LiveAccess decision**: Approval History Details ends with
   "| Evidence (N)," frozen at submission, unaffected by later additions.

---

## Coverage Notes

- These 11 flows, run end to end, exercise all ~150 individually-tracked items across Phase 0
  through Phase 8 and Section H — this is the "100% functional coverage" pass for this module.
- Per-item granular test sections (one per tracker ID, e.g. `0B.1-a` through `0B.10-d`) exist in
  the original shared test-cases source document for isolated re-testing of a single fix without
  re-running a whole flow — use those only when a specific flow-level check fails and you need to
  isolate it.
- **Integration points to verify while executing these flows** (not separate tests — check inline):
  Approval Register / Project Drawings list / System's own P&ID Drawings tab must always agree with
  the Drawing Detail page's own TPS/Client Status at every step (this was the source of multiple
  real bugs per the tracker's Progress Log — `getApprovalDisplay()` drift). Global Audit Log entries
  for every Reverse/Override/Recall/Change-Route action. Email notifications for release, external
  decision, recall, and the no-eligible-approver guardrail.

---

*Companion execution report: `Controlled_Drawing_Approval_Workflow_Execution_Report.md` (live test
results against project 2609-01 / SG_INSURE'S_AUTOMATION, dated per execution).*
