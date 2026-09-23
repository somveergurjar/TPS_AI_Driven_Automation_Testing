# Controlled Drawings — Client Feedback Items 17 & 18 (Role Visibility)

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), ROGGER_CLIENT (Client)
**Date:** 2026-09-14

Source: client feedback items #17 and #18 (verbatim, screenshots).

---

## Item 17 — Externals shouldn't have "Internal Details" / "Add Drawing"

> "Externals shouldn't have the 'internal details' and 'add drawing' functionality."

### TC_CD_017 - Client/External Cannot See Internal Details or Add Drawing on System Drawings Tab
Steps
1. Log in as Client (or External).
2. Open a project → System → Revision → Drawings tab (e.g. `2609-01-P02-R00`).
3. Inspect the top-right action buttons on the Drawings table.
Expected Result
- Only "Reset Filters" and "Columns" are present.
- "Internal Details" and "+ Add Drawing" buttons are NOT visible (these are Super-Admin/TPS-internal-only actions).

**Status: PASS (verified 2026-09-14).** Confirmed via Client account (ROGGER_CLIENT) on `2609-01-P02-R00` — no "Internal Details" or "+ Add Drawing" buttons present; only Reset Filters/Columns shown. Evidence: `user-stories/evidence/CD_BUG17_client_view.png`.
**Follow-up:** re-verify on a system revision that actually has drawing rows (this one had 0 drawings) to rule out empty-state-specific behavior, and repeat with a true External-role account (only Client was directly testable this pass).

---

## Item 18 — Approval Details for Externals

> "For approval details for External: They should see the same as a client — Eligible for Drawing Approval = Yes: may approve or reject. Not eligible: same read-only information, without decision controls."

### TC_CD_018a - Not-Eligible Client/External Sees Read-Only Approval Details, No Decision Controls
Steps
1. Log in as a Client/External account that does NOT have Client/Drawing Approval Authority on the project.
2. Open a drawing currently in "Released for Client Review" (Approval Details tab).
3. Inspect the Client Status panel.
Expected Result
- TPS Status and Client Status sections are fully visible, read-only (Approved by, dates, Approval History table all shown).
- No Approve/Reject buttons are present.
- A message clearly states the account lacks approval authority.

**Status: PASS (verified 2026-09-14).** Confirmed via Client account (ROGGER_CLIENT, no Client Approval Authority on 2609-01) on drawing `2609-01-LA08-R00`: full read-only TPS/Client Status + Approval History shown, and the exact message "You do not have Client Approval Authority for this project. Contact your Super Admin to request access." appears instead of decision controls. Evidence: `user-stories/evidence/CD_BUG18_client_approval_view.png`.

### TC_CD_018b - Eligible Client/External Sees Approve/Reject Controls
Steps
1. Log in as a Client/External account that DOES have Client/Drawing Approval Authority on the project.
2. Open the same kind of drawing ("Released for Client Review").
3. Inspect the Client Status panel.
Expected Result
- Same read-only TPS Status / history as the not-eligible case, PLUS visible Approve/Reject decision controls.
- External role's Approval Details view is structurally identical to the Client role's (no separate/degraded UI for External).

**Status: NOT YET VERIFIED.** No test account with Client/Drawing Approval Authority was available this pass — `ROGGER_CLIENT` itself is not eligible on 2609-01, and the External test user (`demo123@gmail.com` / ACCESS RENEWALS) has no access to 2609-01 at all. To close this out: grant Client/Drawing Approval Authority to a test account on this project (or use one that already has it) and re-run.
