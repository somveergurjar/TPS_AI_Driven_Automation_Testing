# Controlled Drawings — Client Feedback Items 77, 80, 81, 82, 83, 85, 86

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), VOLVO USER'S (Engineer), ROGGER_CLIENT (Client)
**Date:** 2026-09-21

Source: client feedback items #77, #80, #81, #82, #83, #85, #86 (numbered per the client's "Comments to Controlled Dwgs" tracking doc). Tested end-to-end; drawings 2609-01-LA07, LA08, LA09, P01, LA01, LA03, UT02 were used as fixtures and some had their state advanced (recalled/approved/granted) as part of testing — all actions logged with "QA test..." reasons in the Approval History for traceability.

---

## Item 77 — Decision Record "View Details" action

> Every record in the Decision Records & Revision Inputs table should expose a "View Details" action showing Record Type, Provided By, Purpose, Description/Notes, Attached File, Access, Uploaded/Recorded By, and Date/Time.

### TC_CD_077 - Decision Record Register Row Shows Full Detail on "View Details"
Steps
1. Log in as Super Admin.
2. Open a drawing with at least one recorded client decision (e.g. `2609-01-LA03-R00`, Rejected) → Approval Details tab.
3. Scroll to "Decision Records & Revision Inputs" → click "Open Register".
4. Click "View Details" on a row in the register table.
Expected Result
- A "Decision Record Details" modal opens showing: Record Type, Provided By, Purpose, Description/Notes, Attached File (downloadable), Access, Uploaded/Recorded By, Date and Time.

**Status: PASS (verified 2026-09-21).** Confirmed on `2609-01-LA03-R00`: register row (`_qa_decision_record.txt`, Client Markup) → "View Details" opens the "Decision Record Details" modal with all 8 fields populated (Purpose and Description/Notes correctly show "—" when not provided). Evidence: `user-stories/evidence/CD_PT77_decision_record_details_modal.png`.
**Note:** the register/"Open Register" section only renders once a drawing has at least one client decision or TPS-added record — a drawing with no decisions yet (e.g. a bare Recall with no prior client response) shows no Decision Records section at all, which is expected/by-design, not a gap.

---

## Item 80 — TPS Status wording after recall

> After a drawing is recalled from client review, the TPS Status field should read "Recalled from Client Review", not a generic "Review Completed".

### TC_CD_080 - TPS Status Shows Recall-Specific Wording
Steps
1. Log in as Super Admin.
2. Open a drawing that has been recalled from client review (e.g. `2609-01-LA07-R00`) → Approval Details tab / Overview tab.
3. Inspect the TPS Status badge/field.
Expected Result
- TPS Status reads **"RECALLED FROM CLIENT REVIEW"**, not "Review Completed".

**Status: PASS (verified 2026-09-21).** Confirmed on `2609-01-LA07-R00`: TPS Status field shows "RECALLED FROM CLIENT REVIEW" on both the Overview tab (drawing banner) and Approval Details tab. Evidence: `user-stories/evidence/CD_PT80_recalled_tps_status_wording.png`.

---

## Item 81 — PDF stamp correctness after recall

> The downloaded Issue PDF should carry a status stamp reflecting the recalled state (not a stale "for client review" stamp).

### TC_CD_081 - Downloaded PDF Stamp Reflects Recalled Status
Steps
1. Log in as Super Admin.
2. Open a recalled drawing (e.g. `2609-01-LA07-R00`) → Overview tab.
3. Download the Issue PDF via the download icon next to the file name.
4. Open the downloaded file and inspect the stamp.
Expected Result
- The PDF's visible stamp reflects "RECALLED — NOT FOR USE" (or equivalent), consistent with the in-app banner, not a stale "FOR CLIENT REVIEW" stamp.

**Status: BLOCKED — NOT VERIFIABLE with current test data.** The "Issue PDF" attached to every drawing in project 2609-01 is a plain-text QA placeholder (e.g. `2609-01-LA07-R00-PDF.pdf` downloads as a 49-byte `.txt`-style file: `"QA test file for LA07 - unique content ..."`), not a real rendered PDF, so there is no actual stamp baked into the file to inspect. The app's own in-page banner correctly shows "RECALLED - NOT FOR USE" (see item 80 evidence), but that is the UI badge, not the PDF's internal stamp.
**To close this out:** upload a real PDF file to a test drawing revision in 2609-01, run it through Approve → Release for Client Review → Recall, then download and visually inspect the stamped PDF.

---

## Item 82 — Recall without notifying plant users

> When TPS recalls a drawing without notifying plant users, the record should explicitly state that TPS chose not to notify (not just omit the notification line).

### TC_CD_082 - Recall With Notify Unchecked Shows Explicit "Not Notified" Note
Steps
1. Log in as Super Admin.
2. Open a drawing "Released for Client Review" (e.g. `2609-01-P01-R00`) → Approval Details tab.
3. Click "Recall From Client Review", fill in a Recall Reason, **uncheck** "Notify authorised plant users and close this client-review request".
4. Click "Confirm Recall".
Expected Result
- Plant-User Notification section explicitly states TPS chose not to notify (not silent/blank).

**Status: PASS (verified 2026-09-21).** Confirmed on `2609-01-P01-R00`: after recalling with the notify checkbox unchecked, the Approval Details page shows **"PLANT-USER NOTIFICATION: Not notified — TPS chose not to notify authorised plant users on this recall."**, and a matching "Plant users not notified" row is added to Approval History. (The notify-checked case, "Sent to N authorised plant users", was already confirmed working on LA03/LA07 during this pass.) Evidence: `user-stories/evidence/CD_PT82_recall_notify_unchecked_result.png`.

---

## Item 83 — Recall race condition / stale-state error message

> If a client approves a drawing while a TPS user's page is still showing the pre-approval state (not refreshed), attempting Recall should surface a specific message explaining why it's blocked, not a generic "please try again" error.

### TC_CD_083 - Stale Recall Attempt on a Just-Approved Drawing Shows Specific Error
Steps
1. Session A (Super Admin): open a "Released for Client Review" drawing's Approval Details tab (e.g. `2609-01-LA09-R00`) and leave the page open, unrefreshed.
2. Session B (Super Admin, separate browser context): open the same drawing and record an "Approved" decision via "Record Decision Received Outside LiveAccess".
3. Back on Session A (still on the stale page, no refresh): click "Recall From Client Review", fill in a reason, and inspect the dialog before/after clicking "Confirm Recall".
Expected Result
- The Recall dialog surfaces a specific message identifying that the drawing is already approved and can no longer be recalled — not a generic error.

**Status: PASS (verified 2026-09-21).** Reproduced the exact race condition across two live browser sessions on `2609-01-LA09-R00`. On the stale Session A, opening the Recall dialog surfaced: **"This revision has already been approved by the client and can no longer be recalled."** — a specific, actionable message. Separately confirmed that on any freshly-loaded already-Approved drawing (`2609-01-LA01-R00`), the Recall button does not render at all, which structurally prevents the scenario from ever reaching a stale user on a fresh page load. Evidence: `user-stories/evidence/CD_PT83_recall_stale_state_specific_error.png`.

---

## Item 85 — TPS-internal wording should not be shown to the client

> The client-facing Approval Details view should not show TPS-internal explanatory text such as "Client can approve or reject in LiveAccess. If the decision arrives by email, letter or meeting, TPS records it here."

### TC_CD_085 - Client View Does Not Show TPS-Internal "What does approval mean?" Wording
Steps
1. Log in as Client (ROGGER_CLIENT, no Client Approval Authority on 2609-01).
2. Open a drawing "Released for Client Review" (e.g. `2609-01-P01-R00`) → Approval Details tab.
3. Inspect the "What does approval mean?" text under Client Status.
Expected Result
- The client sees client-appropriate wording, not the TPS-internal sentence about recording decisions received outside LiveAccess.

**Status: PASS (verified 2026-09-21).** Confirmed on `2609-01-P01-R00`: the client's "What does approval mean?" text reads **"You can view this approval request, but you are not authorised to approve or reject drawings for this project. Contact TPS if approval authority is required."** The internal TPS-only sentence ("Client can approve or reject in LiveAccess. If the decision arrives by email, letter or meeting, TPS records it here.") only appears on the Super Admin/TPS side of the same screen, never on the client's. Evidence: `user-stories/evidence/CD_PT85_client_approval_details_no_internal_wording.png`.
**Note:** this account still lacks Client Approval Authority (pre-existing gap, see BUG-C1 in `Controlled_Drawing_Approval_Workflow_Bug_Reports.md`), so the *eligible*-client wording variant was not directly observable this pass — only that the internal TPS sentence is correctly withheld.

---

## Item 86 — Client-Approval-Not-Required flow (full scenario)

> For drawings where client approval is not required: (1) no "Release to Client Access" button should exist; (2) during the six-hour reversal window, Engineer may use Reverse Approval but only Super Admin may use Override – Release Now, and R00 stays hidden (T3) from external users; (3) once the window ends, R00 becomes Active internally automatically; (4) "Grant Authorized Access" then appears for Super Admin only; (5) not shown to Engineers; (6) clicking it moves the drawing from T3 to T2; (7) the drawing becomes visible/downloadable in the client's Drawings tab; (8) it must NOT appear in the client's Approvals tab.

### TC_CD_086a - No "Release to Client Access" Button Exists Anywhere
Steps
1. As Super Admin and as Engineer, step through a No-Approval-Required drawing's full lifecycle (Draft → Pending TPS Review → Approval Scheduled → Active) on its Approval Details tab.
2. At each stage, inspect all visible action buttons.
Expected Result
- No button labeled "Release to Client Access" exists at any stage; only "Grant Authorized Access" (post-Active) is used to expose the drawing to the client.

**Status: PASS (verified 2026-09-21).** Stepped `2609-01-UT02-R00` through its full lifecycle; the only client-exposure control observed at any stage is "Grant Authorized Access" (Super Admin, post-Active). No "Release to Client Access" button exists anywhere in the flow.

### TC_CD_086b - During the 6-Hour Window: Engineer Gets Reverse Approval Only, Super Admin Gets Both
Steps
1. As Super Admin, complete TPS Review on a No-Approval-Required drawing (e.g. `2609-01-UT02-R00`) to enter the six-hour reversal window.
2. Log in as Engineer, open the same drawing's Approval Details tab.
3. Inspect "Reverse Approval" and "Override - Release Now" buttons for both roles.
Expected Result
- Both roles see "Reverse Approval" enabled.
- Only Super Admin can actually use "Override - Release Now"; Engineer sees it but cannot use it.

**Status: PASS (verified 2026-09-21).** On `2609-01-UT02-R00` during its six-hour window: Engineer's "Reverse Approval" button is enabled; "Override - Release Now" is visibly present but **disabled**, with tooltip `title="Super Admin only"` (attempting to click it as Engineer times out — Playwright confirms `element is not enabled`). Super Admin has both buttons enabled. Evidence: `user-stories/evidence/CD_PT86_engineer_override_disabled_during_window.png`.

### TC_CD_086c - Revision Auto-Activates Internally After the Window (or Override)
Steps
1. As Super Admin, use "Override - Release Now" on a drawing within its six-hour window (fast-forwarding past the wait, since the window itself cannot be waited out in a live test pass).
2. Inspect the resulting TPS Status and Approval History.
Expected Result
- TPS Status becomes "Approved" / drawing status "Active" internally, via an automatic system event, without requiring a separate manual step.

**Status: PASS (verified 2026-09-21).** On `2609-01-UT02-R00`, Override - Release Now produced an immediate "TPS Approval Became Effective" (`SYSTEM`) event and TPS Status flipped to "APPROVED" / drawing badge to "ACTIVE" — the same mechanism that would fire automatically at the natural six-hour mark.

### TC_CD_086d - "Grant Authorized Access" Visible to Super Admin Only, Not Engineer
Steps
1. After the drawing above becomes Active/Approved internally, reload its Approval Details tab as Super Admin.
2. Reload the same page as Engineer.
Expected Result
- Super Admin sees a "Grant Authorized Access" button.
- Engineer does not see this button at all.

**Status: PASS (verified 2026-09-21).** On `2609-01-UT02-R00` (Active/Approved, not yet granted): Super Admin's fresh page shows "Grant Authorized Access" (count = 1). Engineer's fresh page shows the same TPS/Client Status but **no** "Grant Authorized Access" button (count = 0). Evidence: `user-stories/evidence/CD_PT86_super_admin_grant_authorized_access_visible.png`, `user-stories/evidence/CD_PT86_engineer_no_grant_button_after_override.png`.

### TC_CD_086e - Granting Access Flips the Drawing to Client-Visible (T3 → T2)
Steps
1. As Super Admin, click "Grant Authorized Access" and confirm.
2. Inspect the resulting Approval Details state.
Expected Result
- Status changes to reflect client access is now released; a "Revoke Client Access" action replaces "Grant Authorized Access".

**Status: PASS (verified 2026-09-21).** On `2609-01-UT02-R00`: after confirming "Grant Access", Approval History logs "Released for Client Access", and the page now shows "Revoke Client Access" in place of the grant button — confirming the tier flip.

### TC_CD_086f/g - Drawing Appears (Downloadable) in Client Drawings Tab, But Not in Client Approvals Tab
Steps
1. Log in as Client (ROGGER_CLIENT).
2. Open project 2609-01 → Drawings tab; check for the granted drawing.
3. Open the Approvals tab; check for the same drawing.
Expected Result
- The drawing appears in the client's Drawings tab (Active/Approved/Not Required, actionable/downloadable).
- The drawing does NOT appear in the client's Approvals tab (since no client approval was required).

**Status: PASS (verified 2026-09-21).** Confirmed on `2609-01-UT02-R00`: it appears in the client's **Drawings** tab as `ACTIVE / APPROVED / NOT REQUIRED`. In the client's **Approvals** tab, the register returns "No items found matching your filters." — the drawing is correctly absent, since client approval was never required for it. Evidence: `user-stories/evidence/CD_PT86_client_drawings_tab_shows_no_approval_drawing.png`, `user-stories/evidence/CD_PT86_client_approvals_tab_excludes_no_approval_drawing.png`.

---

## Summary

| Item | Result |
|---|---|
| 77 — Decision Record "View Details" | **PASS** |
| 80 — TPS Status wording after recall | **PASS** |
| 81 — PDF stamp after recall | **BLOCKED** — no real PDF fixture in test project; UI badge confirmed correct, file-level stamp unverifiable |
| 82 — Recall notify-unchecked note | **PASS** |
| 83 — Recall stale-state specific error | **PASS** |
| 85 — Internal wording hidden from client | **PASS** |
| 86 — Client-approval-not-required flow (a–g) | **PASS** (all sub-checks) |
