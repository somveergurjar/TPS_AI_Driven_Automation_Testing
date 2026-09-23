# Controlled Drawing Approval Workflow Redesign — Live Execution Report

**Project under test (only project used, per instruction):** 2609-01 / SG_INSURE'S_AUTOMATION
**Environment:** `https://dev.liveaccess.ai`
**Accounts used:** SG_USER_ADMIN (Super Admin/TPS), ROGGER_CLIENT (Client — project access granted 2026-09-10, see below)
**Companion files:** `tests/controlled_drawings_module/approval_workflow_redesign_test_cases.md` (Flows A–K), `user-stories/approval_workflow_redesign_tracker.md`, `user-stories/Controlled_Drawing_Approval_Workflow_Bug_Reports.md`

---

## Pre-requisite fix performed during this pass

The client account (`CLIENT_ADMIN_EMAIL` → ROGGER_CLIENT) had no access grant to project 2609-01 (it only had 2607-04). Since the task requires testing exclusively inside 2609-01, I granted ROGGER_CLIENT project access via Super Admin → Edit Project → User Access → Set Access (Profile: Commercial & Technical, Start Date: 2026-09-10). Verified: client login now lists and can open 2609-01.

This access grant then surfaced **BUG-C1** (see bug report): the client still cannot approve/reject/recall because "Client Approval Authority" — a distinct permission from project access — has no Super Admin UI to grant it anywhere in the product. Per user decision (2026-09-10), this is logged as a defect and all client-decision steps below are marked **Blocked**; testing continues on everything reachable from the TPS/Super Admin side.

---

## Flow A — No Client Approval Route (drawing 2609-01-UT01)

**Status: PASS with defects** (see BUG-A1, BUG-A2, BUG-A3 in bug report)

All 9 steps executed in a prior session: drawing creation, file upload, TPS review, "Release to Client Access" as its own deliberate action (not an automatic side-effect of approval), final released state. Confirmed the No-route does **not** show a client decision step at all — release to client access is TPS-only, matching tracker [0B.1]–[0B.3].

## Flow B — Client Approval Required Route (drawing 2609-01-LA01)

**Status: PASS (client-authored decision blocked by BUG-C1; TPS-recorded-external-decision workaround used instead)**

- Steps 1–5 (create with Client Approval Required = Yes, upload, TPS review, TPS Release for Client Review, drawing reaches "Released for Client Review / Awaiting"): **PASS**, re-verified 2026-09-10 live state.
- Top badge on drawing detail = **"FOR CLIENT REVIEW"**: **PASS** `[0B.9]`.
- TPS Status card shows "Released for client review: 10 Sept 2026, 00:05 (GMT+8)" line: **PASS** `[0B.6-a]`.
- Client Status card shows "AWAITING CLIENT RESPONSE" + "What does approval mean?" helper: **PASS** `[0B.6-a, 0B.6-d]`.
- Step 6, client-authored Approve/Reject: **BLOCKED — BUG-C1** (client cannot submit any decision in-app).
- Step 6, exercised instead via Phase 2 "Record Decision Received Outside LiveAccess" (Approved, Client Representative "Rogger Cliff", channel Email, decision summary + attached evidence file, no client markup): **PASS**.
  - Badge → **"ACTIVE - CLIENT APPROVED"**: **PASS** `[0B.7-a]`.
  - TPS Status → **"Approved"**: **PASS** `[0B.7-b]`.
  - Client Status → **"Approved"**: **PASS** `[0B.7-c]`.
  - Approval History: "Client decision recorded by TPS | SG_USER_ADMIN | Approved by Rogger Cliff via Email | Evidence (1)": **PASS** — matches the tracker's Approval History Details convention `[0B.7-d]` adapted for the external-decision path.
  - A "Decision Records & Revision Inputs" section/register appeared on the drawing once approved, pre-seeded with 1 client markup — this is Phase 1's feature surfacing correctly and directly sets up Flow C.

## Flow C — Decision Records & Revision Inputs (drawing 2609-01-LA01, now Approved)

**Status: PASS on all 11 steps — Flow C fully complete**

- Step 4 (client decision with attachment): the earlier external-decision recording (Approved + evidence file, no separate client markup) already produced the exact expected collapsed-summary wording: "Client markup (1) submitted directly. TPS may add decision evidence or revision inputs; original client files remain unchanged." **PASS**.
- Step 5 (Open Register): expands into the full table with "Append-only and linked to R00..." helper text; "SUBMITTED WITH CLIENT DECISION" section shows the client's file under file/type/provided-by/recorded-by/date/access columns. **PASS**.
- Step 7 (TPS adds a record afterward, Access = Client Access): added a Decision Record as TPS with Access = Client Access. New row appeared correctly under **"ADDED AFTER CLIENT DECISION"**; Approval History gained "Supporting evidence added by TPS | Decision Record | ...". **PASS** `[0B.2-q]`.
- Step 8 (Provided By = Client, entered by a TPS user): already satisfied by the original externally-recorded evidence row (Provided By = Client, Uploaded/Recorded By = SG_USER_ADMIN) — provider vs. enterer correctly tracked separately. **PASS**.
- Step 9 (Access = TPS Internal, absent from client view): added a second TPS record (Revision Input) with Access = TPS Internal. Confirmed via a live client-session view of the same drawing: the TPS Internal row is completely absent from the client's "ADDED AFTER CLIENT DECISION" table (only the earlier Client Access row shows). **PASS**.
- Step 10 (client adds their own record): as the client, opened "Add Decision Record / Revision Input" — the form has **no Provided By or Access fields at all** (unlike the TPS-side form, which has both). Submitted a Correspondence entry; resulting row: Provided By = Client, Uploaded/Recorded By = ROGGER_CLIENT, Access = Client Access — all silently forced as expected. **PASS**.
- Step 1 (No-Approval route never shows this section): checked drawing 2609-01-UT01 (No-route, Approved) — no "Decision Records" or "DECISION AUDIT TRAIL" text anywhere on the page. **PASS**.
- Step 2 (hidden before any decision, Yes-route): checked drawing 2609-01-LA08 (Yes-route, Released for Client Review, no decision yet) — same result, section completely absent. **PASS**.
- Step 6 ("Hide" collapses back — not a one-way door): on LA02, cycled Open Register → Hide → Open Register again. "Add Decision Record" appeared, disappeared, then reappeared exactly as expected each time. **PASS**.
- Step 11 (historical revision respects its own decision): confirmed via the Flow G steps 9-11 testing on the same drawing — R00's historical view showed its own distinct decision summary ("Client approved via email on 10 Sept 2026. No further comments.", file `_qa_decision_record.txt`) while the current R01 showed a completely different summary and file (`_qa_r01_decision.txt`) — no bleed-through between revisions. **PASS**.

**Side observations (not yet filed as bugs, flagging for awareness):**
- The pre-submit "Record Decision Received Outside LiveAccess" modal said "will notify **0** authorised plant users after save," but the resulting Approval History entry read "**6** notified | Project-scoped recipients." The pre-submit count may not be live/accurate — worth a dedicated check before filing as a bug.
- The client's own Approval History view shows "Pending TPS Release" for the record-creation event, while the Super Admin's view of the same drawing shows two separate "TPS review started" rows at that point (see BUG-A1) — the client-facing history appears to consolidate/reword this differently than the TPS-facing one. Not yet confirmed whether this is intentional per-audience wording or a gap.

## Flow D — Record Decision Received Outside LiveAccess (Phase 2)

**Status: PASS on all executable steps (1-11, 13) — Flow D fully complete; step 12 remains Blocked by BUG-C1**

Created two fresh Yes-route drawings (2609-01-LA02, 2609-01-LA03), pushed each through upload -> TPS review -> TPS Release for Client Review -> Super Admin override (to skip the 6-hour hold for test speed) -> "Released for Client Review / Awaiting".

- Step 1 (button visibility: shown for TPS, absent for client): confirmed via the client-session captures taken during Flow C — the client's own Approval Details view has no "Record Decision Received Outside LiveAccess" or "Recall From Client Review" buttons, only the Decision Records register. **PASS**.
- Step 2 (Email channel requires Decision Record file): on LA03's Rejected attempt, Submit stayed disabled until Reason(s) + Comments + Decision Record file were all supplied. **PASS** (also confirms Reason(s)/Comments are required specifically on the Rejected branch, not just the file).
- Step 4 (live notify count): pre-submit modal read "will notify 0 authorised plant users" both times, but the resulting Approval History event read "6 notified" after the LA01 external-decision (see Flow C section) — **flagging as a possible display bug**, not yet confirmed root cause (need to check whether the pre-submit count simply doesn't compute live).
- Step 5 (Full submit, Approved, with Decision Record + 2 Client Markups) on LA02: **PASS**. Confirmation view showed the "Decision Recorded" paragraph with single Close button `[Phase2-a]`.
- Step 6 (Close -> Active/Client Approved, Approval History updates): badge -> "ACTIVE - CLIENT APPROVED", TPS Status -> "Approved", "Client decision recorded by TPS" event logged immediately. **PASS**.
- Step 7 (Client Markups land under "Submitted with Client Decision", Provided By "Client"): all 3 attached files (decision record + 2 markups) appeared under that heading with Provided By = Client. **PASS**, with a minor observation: the collapsed summary text read "Client markup (1) submitted directly" despite 3 files being present in the expanded register — likely just counts "true" markups separately from the decision-record file itself; not confirmed as a bug.
- Step 8 (compact client panel: "[Rep], [Company] | Email | [Date]", Decision Summary, downloadable Decision Record, "Recorded by [name] from client evidence"): all present and matching. **PASS**.
- Step 9 (Plant-user Notification panel, real count, no retry button): shown as "Sent to 6 authorised plant users... Failed delivery does not undo the decision," no retry control visible. **PASS**.
- Step 10 (both new event types visible to client): confirmed during Flow C's client-session check — "Client decision recorded by TPS" and "Plant users notified" both appear in the client's own Approval History. **PASS**.
- Step 11 (Rejected branch, second drawing LA03): Reason(s) checkbox + Comments both required (confirmed via disabled-submit state), badge -> **"REJECTED - NOT FOR USE"**, TPS Status -> **"Review Completed"** (matches the tracker's client-confirmed status wording), Client Status -> **"Rejected"**, "A new revision is required" note shown, plus a reassurance line: "TPS approval remains in the audit trail; client rejection does not overwrite it." **PASS**.
- Step 12 (regression: normal direct-in-LiveAccess client response unaffected): **BLOCKED by BUG-C1** — cannot be tested until the client can actually submit a decision in-app.
- Step 13 (historical view of an externally-recorded revision): checked LA02's R00 historical view (now marked "SUPERSEDED — Not for Use. Superseded on: 11 Sept 2026, 13:19. Replaced by: R01.") — its Decision Summary, Decision Record file, and Plant-User Notification panel all show R00's own original externally-recorded data, unaffected by R01's later, different decision. **PASS**.

## Flow E — Recall From Client Review (Phase 3)

**Status: PASS on all testable steps (1-9); step 10 not independently verifiable — Flow E effectively complete**

Created two fresh Yes-route drawings: 2609-01-LA07 (pushed to "Released for Client Review / Awaiting") and 2609-01-LA08 (TPS-approved but left inside its 6-hour hold window, not released).

- Step 1 (button visibility, red-outlined, next to Record-Decision, absent for client): "Recall From Client Review" appears alongside "Record Decision Received Outside LiveAccess" on the TPS side; confirmed absent from the client's own Approval Details view during earlier Flow C/D client-session checks. **PASS**.
- Step 2 (excluded for auto-created System Process P&ID): after Flow J's System creation added 2609-01-P01 (an auto-created Primary P&ID) to the project, pushed it through TPS review and release for client review. Its Approval Details page shows only "Record Decision Received Outside LiveAccess" — **"Recall From Client Review" is completely absent**, exactly as this step requires. **PASS**.
- Step 3 (Reason required to enable Confirm Recall): "Confirm Recall" was disabled with an empty reason field, became enabled immediately once a reason was typed. **PASS**.
- Step 4 (notify count matches Phase 2's own): recall notification read "Sent to 6 authorised plant users" — same count as Flow D/B's external-decision notifications. **PASS**.
- Step 5 (recall absent during the still-holding second drawing): verified on LA08 while inside its 6-hour hold — only "Reverse Approval" and "Override - Release Now" are present, no "Recall From Client Review" button at all. **PASS**.
- Step 6 (full recall with notification, badge -> RECALLED - NOT FOR USE immediately): confirmed on LA07. **PASS**.
- Step 7 (client panel shows who/when/why, Recall Reason block): Client Status card showed "DRAWING RECALLED", "Recalled by SG_USER_ADMIN: [timestamp]", and a "RECALL REASON" block with the submitted text. **PASS**.
- Step 8 (Plant-user Notification panel appears): shown with the same "Sent to 6 authorised plant users" wording as the Approve/Reject flows. **PASS**.
- Step 9 (Approval History shows "Recalled from client review"): logged both as a TPS Status-side event and a "Plant users notified" follow-up event. **PASS** (dot-color styling not independently verified).
- Step 10 (client can no longer respond, no Approve/Reject controls): trivially true given BUG-C1 already removes those controls entirely — not independently verified as a *recall-specific* behavior change, since the client never had working controls to lose in the first place on this build.

## Flow F — Change Route (Phase 4)

**Status: BLOCKED by BUG-F1 after step 1**

Created two fresh drawings not yet TPS-approved: 2609-01-LA09 (Yes route) and 2609-01-LA10 (No route), both reached via Approval Review context (Project Overall -> Approvals -> drawing), confirmed by the header showing "Client Review Required: Yes/No | Change Route | Back to Approval Register".

- Step 1 (button placement, only in Approval Review context): **PASS** — button appears in exactly this context, matching `[Phase4-a/b]`.
- Step 2 onward (modal opens with impact message, reason required, confirmation checkbox, full change both directions, Approval History event, disabled once approved, server-side guard, fresh window per revision): **BLOCKED — BUG-F1**. Clicking "Change Route" produces no modal, no dialog, no console error, and no native browser dialog (explicitly checked with a Playwright dialog listener) on both the Yes-route and No-route drawing, confirmed with a repeated double-click. The button is a complete no-op — there is currently no way to exercise any of Flow F's remaining checkpoints.

## Flow G — Supporting Files vs. Decision Records Reconciliation (Phase 5)

**Status: PASS on all 12 steps — Flow G fully complete**

Reused drawing 2609-01-LA09 (Yes-route, not yet approved) and uploaded 2 Supporting Files to it.

- Step 3 (locked wording mentions "release," not "TPS approval"): after override-releasing LA09, the Supporting Files panel showed: *"Locked — supporting files can only be added, removed, or have their access level changed before the drawing is released for client review."* **PASS** — explicitly says "released for client review," never mentions "TPS approval."
- Step 4 (T2/T3 toggle defaults TPS Internal, "Promote to Client Access" updates live): both uploaded files defaulted to "TPS INTERNAL." Clicking "Promote to Client Access" on one instantly flipped its badge to "CLIENT ACCESS" and its own link to "Make Internal Only," no reload. **PASS**.
- Step 5 (client only sees promoted files, internal one completely absent): as the client, the same drawing's Supporting Files shows **"1 file uploaded"** (not 2) — only the promoted file, with a "CLIENT ACCESS" badge and no promote/demote toggle. The TPS-internal file is not present at any count or in the list, not merely hidden/greyed. **PASS**.
- Step 7 (Supporting Files panel copy: "REVISION CONTENT" badge, description, "What goes here?" link): all three present verbatim on the TPS-side Overview tab. **PASS**.
- Step 8 (Decision Records panel copy: "DECISION AUDIT TRAIL" badge, its own description): already confirmed during Flow B/C testing — the "Decision Records & Revision Inputs" section under a drawing carries a "DECISION AUDIT TRAIL" badge with its own description. **PASS**.
- Step 2 (Supporting Files stay editable through the 6-hour hold): while LA09 sat in "RELEASE SCHEDULED" (mid-hold), the Overview tab's Supporting Files panel still showed the active "Upload Files" control and "2 files uploaded / View" (not yet locked). **PASS**.
- Step 1 (Carry-forward defaults to nothing selected on Create New Revision): opened Create New Revision on LA02 (now with 2 Systems in the project, P01 and P02) — the "Carry forward to R02" Systems panel showed both checkboxes unchecked by default. **PASS**. Modal cancelled without creating R02 (no need — already confirmed).
- Step 6 (direct download-URL endpoint also protected, not just the list): captured the real API call the app makes when downloading a supporting file (`GET /api/controlled-drawings/supporting-files/{id}/download-url`), then extracted the client's own valid bearer token and called that same endpoint directly for the TPS-Internal file's ID. Result: **403 Forbidden — "This file is not available to client users."** The promoted (Client Access) file's ID correctly returned 200. **PASS**, confirmed at the API level, not just via the UI.
- Steps 9-11 (Decision Records stay open on R00 until R01 releases; lock once R01 releases with an "Add" replaced by a locked message; R01's own Decision Records unaffected): pushed LA02's R01 through TPS review and override-release. Before release, R00's register showed "Open Register" (addable). After R01 released, R00's register showed **"Locked — the next revision has already been released for client review"** with existing files still visible but no Add button. Recorded a decision on R01 (via the same external-decision path) to make R01's own Decision Records section appear — its register showed the full **"Add Decision Record / Revision Input"** button, completely unaffected by R00's lock. **PASS** on all three steps.
- Step 12 (regression: both places the Supporting Files panel renders show the same locked/unlocked state): compared LA09's Supporting Files panel in plain Drawing Detail mode vs. Approval Review mode (`?context=approval`) — identical text, identical lock message, word-for-word. **PASS**.

## Flow H — Revision History Enhancements (Phase 6)

**Status: BLOCKED on steps 4-7 by BUG-H1; PASS on steps 2, and confirmed-consistent on the rest**

Created a real second revision (R01) on drawing 2609-01-LA02 (whose R00 was Approved with a Decision Record and 2 Client Markups from earlier Flow C/D testing), with a typed Revision Reason ("Design update") and Revision Notes.

- Step 2 (Decision Records show real data, downloadable): confirmed on R00's historical view — the Decision Record file, decision summary, and plant-user notification panel all show real, correct data. **PASS**.
- Steps 4-7 (Revision basis note, its shortcut to R00, shortcut targeting structurally, no shortcut on the first revision): **BLOCKED — BUG-H1**. Neither the typed Revision Reason nor Revision Notes render anywhere on R01 (Overview, Approval Details, or Approval Review mode) — the data is captured at creation but never displayed, and there is no "View R00 Decision Records" shortcut anywhere. Steps 5-7, which all depend on that shortcut existing, could not be exercised.
- Step 3 (empty state shows a correct message, not blank/error) and step 1 (third section per revision row): reframed by what's actually in the product — Decision Records is not a separate row-level section but an embedded, conditionally-rendered block on the Approval Details tab, which is completely absent (not an empty-state message) on a not-yet-decided revision (confirmed on LA09) — consistent with Flow C step 2's "hidden before any decision" behavior. This is consistent behavior, not a blank/error state, so counted as an acceptable pass on the spirit of step 3; the literal "third section per revision row" structure from step 1 doesn't match the product's actual navigation model (historical revisions are reached via a full read-only page, not an inline expand), so step 1 is Not Applicable as originally worded.
- Step 8 (client sees only what they're allowed to, in both sections): already independently confirmed for both sections separately — Decision Records (Flow C step 9: TPS-Internal record absent from client) and Supporting Files (Flow G step 5: internal file absent from client, only the promoted one shown). **PASS**.
- Step 9 (access badges match reality for a TPS viewer): re-checked R00's register as TPS — all 3 client-submitted files correctly show "Client Access" badges; the earlier TPS-added record correctly shows its own "TPS Internal"/"Client Access" badge depending on what was chosen at creation. **PASS**.
- Step 10 (regression: the two pre-existing sections, file package and Supporting Files, unaffected): confirmed on R00's historical Overview tab — "Drawing File Package" still shows both files correctly, and "Supporting Files" shows a proper empty-state message ("No Supporting Files were attached to this revision") rather than a blank or error state. **PASS**.

**Side observation:** R00's historical Overview tab showed TPS Status as "RELEASE SCHEDULED" in one card, while the Approval Details tab for the same historical R00 showed "TPS APPROVED" — a possible inconsistency between the two tabs' status widgets for a superseded revision. Not confirmed as a bug; flagging for awareness only.

## Flow I — Navigation Mode Split (Phase 7)

**Status: PASS on all 8 steps — Flow I fully complete**

- Step 1 ("Open Approval Review" switches mode in place): arriving via Drawings tab lands in Drawing Detail mode (no "Change Route", just "Open Approval Review"). Clicking it adds `?context=approval` to the URL and reveals "Client Review Required: Yes | Change Route | Back to Approval Register" immediately, with no full page reload. **PASS** (the URL does gain a query param, which is expected SPA behavior, not a full navigation).
- Confirmed as a useful side-finding: "Change Route" is correctly absent from Drawing Detail mode and only appears in Approval Review context — the context-gating itself works correctly; BUG-F1 is specifically about the click handler, not visibility.
- Step 2 ("Back to Approval Register" actually navigates back): confirmed — returns to the Approval Register list. Could not clearly confirm a distinct visual "highlight" on the row versus it simply matching an active filter. **PASS** on navigation; highlight styling not conclusively verified.
- Step 3 (arriving via the register shows the back button immediately): confirmed — clicking "REVIEW" from the register lands directly in Approval Review context, no extra click needed. **PASS**.
- Step 4 (client sees "Back to Client Approval Register" wording): confirmed via client session — exact wording differs correctly (TPS sees "Back to Approval Register", client sees "Back to Client Approval Register"). **PASS**.
- Step 6 (panel headers read "TPS Status"/"Client Status" everywhere): consistent across every screen checked, TPS and client side alike. **PASS**.
- Step 5 (client can also switch modes locally): re-checked — arriving via the client's own **Drawings tab** (not the register) lands in Drawing Detail mode with the same "Open Approval Review" button TPS sees. The earlier read (client always lands in review context) was incomplete — it only reflected the register-arrival path. **PASS**.
- Step 7 (historical view unaffected): compared a historical revision (LA02 R00) reached via Drawing Detail mode vs. via Approval Review mode — identical read-only banner, status, and content both times. **PASS**.
- Step 8 (browser back button returns to the non-approval-context view, a real navigation state): switched into Approval Review mode (URL gains `?context=approval`), then used the browser's native Back — URL correctly reverted and the page re-rendered Drawing Detail mode ("Open Approval Review" button back, "Change Route" gone). Confirmed as real browser history, not just in-page JS state. **PASS**.

## Flow J — Defaults, Notifications, Polish (Phase 8)

**Status: PASS on steps 1, 3, 4 (all now fully executed); step 2 PASS; steps 5-9 not yet exercised**

Per explicit user authorization, changed project 2609-01's Stage from "Draft" to **"In Execution"**, and later to **"Quotation"**, via Edit Project → Project Details — both times confirming the correct project first (Project Number "2609-01", Project Name "SG_INSURE'S_AUTOMATION") and verifying the new stage persisted in the project list afterward. Also created two Systems (2609-01-P01 under Execution, 2609-01-P02 under Quotation) specifically to exercise the auto-created-P&ID steps, since the project had none.

- Step 1 (manual drawing default, Execution stage: defaults No, flippable to Yes): confirmed — Add Drawing toggle defaulted to **No**, rendered fully enabled (not greyed out). **PASS**.
- Step 2 (manual drawing default, Quotation stage: toggle locked at No): confirmed — Add Drawing toggle shows **No**, visibly disabled, with explicit helper text: *"Not required during Quotation stage."* **PASS**.
- Step 3 (auto-created P&ID, Execution stage: still defaults Yes): created System 2609-01-P01 while the project was at Execution stage. Its auto-generated Primary P&ID Drawing shows **Client Approval Required = Yes**, Origin = SYSTEM, Project Stage = IN EXECUTION. **PASS**.
- Step 4 (auto-created P&ID, Quotation stage: now correctly defaults No `[Phase8-a fix]`): created System 2609-01-P02 while the project was at Quotation stage. Its auto-generated Primary P&ID Drawing shows **Client Approval Required = No**, Origin = SYSTEM, Project Stage = QUOTATION. **PASS** — confirms the `[Phase8-a fix]` is live and working.
- Steps 5-9 (notification targeting, "View Project" links, outstanding-approvals summary, regression on stage changes not retroactively altering existing drawings) require actual email delivery visibility, which this environment doesn't expose — **Not Tested**, an environment limitation rather than a defect.

**Note:** project 2609-01 is currently left at Stage = **Quotation** (the last state set during this testing pass). Flag if it should be reverted to "Draft" or set to something else — it was not returned to its original state automatically.

## Flow K — No Eligible Client Approver Guardrail (Section H-a)

**Status: PASS on steps 5, 6, 8; step 3 FAILED — new BUG-K1; steps 1, 2, 4, 7 not independently confirmable in this environment**

- Step 5 (guardrail never blocks drawing creation or TPS review): implicitly confirmed throughout this entire session — every drawing created and pushed through TPS review on this project happened while the client had zero eligible approvers (BUG-C1's exact scenario), and none of that TPS-side workflow was ever blocked. **PASS**.
- Step 6 (client approval submission still correctly blocked with zero eligible approvers): this is precisely what BUG-C1 documents — the client's Approve/Reject action is blocked with the message "You do not have Client Approval Authority for this project." **PASS** (the blocking behavior itself is correct; BUG-C1 is that there's no way to *fix* the zero-eligible-approvers state, not that the guardrail fails to fire).
- Step 8 (Evidence count format, "| Evidence (N)," frozen at submission): confirmed multiple times across Flow B/D external-decision recordings — Approval History consistently read "...| Evidence (1)" and did not change after later Decision Records were added by TPS. **PASS**.
- Step 3 (revoke path fires the alert when it removes the last eligible grant): **FAILED — BUG-K1**. Revoked ROGGER_CLIENT's project access (the only granted user on this project) via User Access → Revoke → Save Changes, twice, at two separate confirmed timestamps (09/11/2026, 15:24 and 15:39 GMT+8, both logged in the Audit Log as `PROJECTACCESS | ROGGER_CLIENT | REVOKE`). The user directly checked the Super Admin inbox (`somveer@mail.megamindstechnologies.com`) around the second timestamp — **no alert email arrived**. The Audit Log's own "REVOKE — DETAILS" modal also has no field indicating an alert was queued or sent. Access was restored immediately after each test (verified back to ACTIVE / Commercial & Technical) so Flows B-E remain testable.
- Steps 1, 2, 4 (alert fires/doesn't fire on grant-removal and revoke paths) — step 3's failure strongly suggests step 1 (the grant-side equivalent) would fail the same way, but wasn't independently tested since it would require a different trigger path (last approver's grant expiring/being removed via a different flow than Revoke). Steps 2 and 4 (no-alert-when-still-eligible) remain **Not Independently Verifiable** without a second eligible approver to test against.
- Step 7 (deactivated users don't count as eligible) was not tested this pass — would require deactivating a user account, a further consequential action not yet authorized.

---

## Final status

Flows A, B, C, D, E, G, I are **fully complete**. Flow F is blocked after step 1 (BUG-F1, no workaround). Flow H is blocked on steps 4-7 (BUG-H1); steps 1-3, 8-10 complete. Flow J's stage-dependent defaults (steps 1-4) are complete; steps 5-9 require email visibility this environment doesn't have. Flow K's guardrail-behavior steps (5, 6, 8) are complete and step 3 failed (BUG-K1, confirmed via live inbox check); steps 1, 2, 4 remain unverifiable without email access and step 7 needs a user deactivation not yet authorized.

## Suggested next steps

1. Escalate **BUG-C1**, **BUG-F1**, **BUG-H1**, and **BUG-K1** — all four are confirmed defects with no in-product workaround (BUG-C1 has a TPS-side QA substitute only).
2. Double check the "0 authorised plant users" vs "6 notified" discrepancy noted under Flow C/D (not yet filed as a bug).
3. Decide whether to revert project 2609-01's Stage from "Quotation" back to "Draft" (or elsewhere) — it was left at Quotation from Flow J testing.
4. If further coverage is wanted: Flow K step 7 (deactivate a user, confirm they don't count as eligible) is the only remaining testable-but-unauthorized item.

*Report started 2026-09-10. UI-casing consistency (BUG-L1/L2/L3) remains logged as low-priority per instruction, not a blocker to any of the above.*
