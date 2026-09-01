# Access Renewals Module Test Cases

> **Spec Files Location:** `tests/access_renewals_module/`
> **How to Run All:** `npx playwright test tests/access_renewals_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/access_renewals_module/ --grep "TC_AR_001" --project=chromium --headed`

**Source:** `user-stories/Access_Renewals_Module_TestCases.md` (TC-01 through TC-16, renumbered `TC_AR_001`–`TC_AR_016` below), `user-stories/Access_Renewals_Module_ClientFeedback_Tracker.md` (Docs A/B/C cross-document resolution), `user-stories/Access_Management_Module_UserStory.md` (AC-14 to AC-18, BR-11, BR-13), `user-stories/Access_Management_Module_UIConcept.md` (slides 33, 37-42), and `user-stories/User_Management_Module_TestCases.md` (Live Verification Findings, 2026-08-20).

---

## ⚠️ BLOCKED / NOT EXECUTABLE AGAINST THE LIVE BUILD

**As of the 2026-08-20 Live Verification Findings in `user-stories/User_Management_Module_TestCases.md`, there is NO reachable UI for Access Renewals or Access Reviews anywhere in the live application.** Confirmed live: no "Access Renewals" entry exists in the sidebar (only Dashboard, Global Search, Master Data group, Plant Owners, Externals, Projects, Users, Audit Log are present); the Manage Access page shows only **Profile | Project Access | Audit** tabs — no fourth **"Requests"** tab exists, anywhere, for any organisation family or TPS profile.

**Every test case in this document is written from spec/deck/dev-note material only (the 48-slide UI Concept deck slides 33 & 37–42, and the "Access_Renewal_Users.docx.pdf" self-service walkthrough referenced in the feedback tracker) and is currently BLOCKED — none of it can be executed, automated, or marked pass/fail against the live build until the Access Renewals feature actually ships.**

Do not soften, remove, or "resolve" this caveat by editing test cases to match a workaround — leave these test cases written exactly as the intended target behavior, and re-verify this blocking note against a fresh build before ever attempting to execute any of them.

---

## Test Data & Environment Rules

- Never modify, edit, or delete any pre-existing production/seed record in the app, under any circumstances.
- All testing must happen inside one single dedicated Project named **"Automation Testing Project"** — create it once under the Projects module if it does not already exist, and reuse it for all future test activity across all modules. Do not create a second one.
- Once this feature ships, create only 2-3 dedicated test users/grants per category (not one record per individual test case) and reuse them across the related test cases in that category. Name every test record following the pattern **"Automation Testing <FunctionName>"**, e.g. "Automation Testing Renewals Expired Grant", "Automation Testing Renewals Post-Closure". The step that creates a record must specify this naming convention.
- At the end of each test category, clean up dedicated test records by **disabling** the associated user account (never deleting), without touching any unrelated pre-existing record.

## Key Business Rules Under Test (do not contradict)

1. Access Renewals handles requests to extend an **expired/expiring project grant** only — it never creates new grants and never changes profile/role/category scope, only the start date and calculated expiry.
2. Renewal requests are **self-service**: the affected user logs into their own account and submits from **Profile → Project Access → Renew** on the specific grant row (confirmed by Doc C, resolving the earlier open question about whether this was Super-Admin-proxy-only).
3. Two separate lists exist: **Submitted renewal requests** (work queue, user-submitted only) and **Renewal History** (completed Approved/Rejected decisions, read-only/final).
4. "Expiring (≤30 days)" and "Expired" counts are **monitoring alerts only** — they never auto-generate a queue entry; the user must actively submit a request.
5. Approving sets a new **Renewal Start** date; **Expiry is system-calculated** (18 months or project closure by default, except Plant Owner grants of any profile, which never expire per the corrected BR-11 — Plant Owner should never appear in this module's alerts or queue at all).
6. Approval **never widens access scope** — the existing profile/role/category set on the grant is preserved unchanged; only start/expiry dates change.
7. A **fixed-expiry override** is available to TPS as an opt-in checkbox ("Set a fixed expiry instead of the standard term") during review — used for post-closure exceptions (e.g. punch-list/commissioning support).
8. Renewal is scoped to **exactly one project grant at a time** — other grants for the same user are never affected by a decision on one grant.
9. This module is distinct from **Access Reviews** (internal-only offboarding/monitoring: no sign-in 120 days, email delivery failed, suspend/disable) — no overlap in queues between the two.
10. TPS Affiliate users also go through this same self-service renewal flow (not External/Plant Owner-exclusive); Super Admin and Engineer never need renewal since they hold global scope from creation.

---

# 1. Page Load & UI Structure (Spec-Only, Blocked)

**Spec File:** `access-renewals-page-load.spec.ts`

# TC_AR_001 - Verify Access Renewals Sidebar Entry Exists
Steps
Login as Super Admin
Inspect the ACCESS MANAGEMENT section of the sidebar
Expected Result
An "Access Renewals" entry is present and navigates to the Access Renewals dashboard
STATUS: BLOCKED — confirmed absent from the live sidebar as of 2026-08-20; do not mark this passing until the entry is confirmed present in a current build

# TC_AR_002 - Verify Access Renewals Dashboard Shows Three Counters
Steps
Open Access Renewals
Inspect the top of the dashboard
Expected Result
Three distinct counters are shown: Pending, Expiring in 30 days, Expired today
STATUS: BLOCKED — no dashboard exists live to verify against

# TC_AR_003 - Verify a Person's Own Manage Account Page Shows a "Requests" Tab
Steps
Open Manage Account for any Plant Owner, External, or TPS Affiliate user
Inspect the tab bar
Expected Result
A 4th tab, "Requests," is present between Project Access and Audit, showing that person's own submitted renewal requests (Submitted On, Project, Request Status, Outcome, View action)
STATUS: BLOCKED — confirmed live as only Profile | Project Access | Audit (3 tabs); the Requests tab does not exist

---

# 2. Core Functional / CRUD — Submitting a Renewal Request (Self-Service)

**Spec File:** `access-renewals-submit.spec.ts`

# TC_AR_004 - Submit a Renewal Request From an Expired Grant
Steps
Log in as a user (e.g. External) whose grant on "Automation Testing Project" has status EXPIRED
Navigate to Profile → Project Access → [expired project] → Renew
Confirm current access info is shown read-only (project, current role/profile categories, expiry date)
Enter Requested Start and Reason, then Submit
Expected Result
Request appears in Access Renewals → Submitted renewal requests queue for TPS review
Original grant remains EXPIRED — submitting a request does NOT restore access by itself

# TC_AR_005 - Submit a Renewal Request From an Expiring (Not Yet Expired) Grant
Steps
Repeat TC_AR_004 for a grant whose status shows "Expiring" (within the 30-day warning window), not yet expired
Expected Result
Request submits successfully; the grant stays ACTIVE/EXPIRING (not forced to Expired) until TPS decides
Behavior does not differ structurally from the expired-grant case, only the "current access" framing shown on the form

# TC_AR_006 - Verify Renewal Request Form Keeps Profile/Role Unchanged
Steps
Open the Renew form for a user with a specific profile/role (e.g. External "Automation")
Inspect all visible fields
Expected Result
No profile/role/category selector is exposed anywhere on the request form — only Requested Start and Reason are entered; the request always keeps the existing profile/role

# TC_AR_007 - Verify TPS Affiliate Users Can Also Submit Renewal Requests
Steps
Log in as a TPS Affiliate user with an expiring/expired project grant
Navigate to Profile → Project Access → Renew
Expected Result
The same self-service Renew flow is available and behaves identically to the External/Plant Owner case

# TC_AR_008 - Verify a Submitted Request Is Visible on the User's Own Requests Tab
Steps
After submitting a renewal request, return to the requester's own Profile → Requests tab
Expected Result
The submitted request appears with Status = Pending and an "Awaiting TPS review" outcome text, plus a View action showing the full request detail

---

# 3. Core Functional / CRUD — TPS Review (Approve / Reject)

**Spec File:** `access-renewals-review.spec.ts`

# TC_AR_009 - Review and Approve a Pending Renewal Request
Steps
As Super Admin/Engineer, open a pending renewal request from Access Renewals
Confirm read-only context: user, organisation/role, project, current role-based access, expired/expiring date, request reason
Enter/confirm Renewal Start, enter a Decision Note, click Approve Renewal
Expected Result
A new Expiry is calculated and displayed before confirming
On approval: request moves from Submitted queue → Renewal History with status APPROVED, new Start/Expiry recorded
The underlying project grant's Access State updates accordingly (e.g. EXPIRED → ACTIVE/SCHEDULED depending on Renewal Start)
Access scope/category (profile/role) remains completely unchanged — approval only updates dates

# TC_AR_010 - Reject a Pending Renewal Request
Steps
Open a pending request and click Reject
Expected Result
Request moves to Renewal History with status REJECTED, New Start/Expiry shown as "—"
The underlying project grant remains in its prior (expired/unrenewed) state — rejection does not alter the grant

# TC_AR_011 - Verify Decision Note Is Required on Approval
Steps
Attempt to click Approve Renewal with Decision Note left blank
Expected Result
Submission is blocked with inline validation requiring Decision Note

# TC_AR_012 - Verify the Fixed-Expiry Override Checkbox Mechanic
Steps
On the TPS Decision panel for a pending request, check "Set a fixed expiry instead of the standard term"
Expected Result
A conditional Fixed Expiry Date field appears and becomes required
Approving with this checked stores the TPS-specified fixed date instead of the system-calculated default

# TC_AR_013 - Post-Closure Exception Renewal (Dated Extension After Project Closes)
Steps
Using "Automation Testing Project" set to CLOSED, submit a renewal request for a user needing continued access for commissioning/punch-list work
As TPS, review and approve with a specific fixed expiry via the checkbox mechanic in TC_AR_012, citing the support reason in the Decision Note
Expected Result
System allows a dated post-closure exception grant to be approved even though the project is closed
The grant becomes active with the TPS-approved fixed expiry, not the default 18-month rule
The exception reason is recorded distinctly in the Decision Note / Audit Log

---

# 4. Core Functional / CRUD — Dashboard, Queue & History

**Spec File:** `access-renewals-dashboard.spec.ts`

# TC_AR_014 - Verify Pending Count Reflects Only User-Submitted Requests
Steps
Open the Access Renewals dashboard
Compare the Pending counter and list against grants that are simply Expiring/Expired with no request submitted
Expected Result
Pending count and list contain only actual submitted renewal requests — an expiring/expired grant with no request submitted does NOT appear in the actionable Pending list, only (if at all) in the monitoring counts

# TC_AR_015 - Verify "Expiring in 30 Days" and "Expired Today" Are Monitoring-Only
Steps
Note the counts under "Expiring in 30 days" and "Expired today"
Attempt to find a corresponding actionable queue item for a grant in these counts that has no submitted request
Expected Result
These counts are informational only — no renewal action is required or queued for them unless/until the user actually submits a request

# TC_AR_016 - Verify Renewal History Shows Approved / Rejected / Total Counters Matching the Table
Steps
Open Access Renewals → Renewal History
Expected Result
Counters shown: Approved / Rejected / Total decisions, matching the table contents exactly
Table shows New Start/Expiry only for Approved rows ("—" for Rejected)

# TC_AR_017 - Verify Renewal History Is Read-Only / Final
Steps
Attempt to edit or re-review a completed (Approved or Rejected) entry from Renewal History
Expected Result
No action is available to reopen or change a completed decision — Renewal History is a permanent record, not a working queue

# TC_AR_018 - Verify a User Can Resubmit After a Prior Rejection
Steps
After a renewal request is Rejected, have the same user submit a new renewal request on the same (still-expired) project grant
Expected Result
The new request is accepted and enters the Pending queue
Renewal History retains both the prior Rejected entry and, once decided, the new entry as separate rows for the same user/project — matching the confirmed multi-row-per-user/project pattern from the client dev-note walkthrough

---

# 5. Negative Test Cases

**Spec File:** `access-renewals-negative.spec.ts`

# TC_AR_019 - Verify Required Fields on the Renewal Request Form
Steps
Attempt to submit a renewal request with Requested Start or Reason left blank
Expected Result
Form blocks submission; both fields are marked required with inline validation

# TC_AR_020 - Verify Submitting a Request Does NOT Restore Access
Steps
Submit a renewal request per TC_AR_004
Immediately attempt to access the previously-expired project's content as that same user
Expected Result
Access remains denied — the request alone has no effect until TPS approves it

# TC_AR_021 - Verify Approval Never Widens Access Scope
Steps
Approve a renewal request for a user whose original grant had a specific, narrow category set
Re-inspect the user's permitted categories on that project after approval
Expected Result
Permitted categories are identical to before the renewal — only the dates changed, never the scope

# TC_AR_022 - Verify Plant Owner Grants Never Appear in the Renewal Queue or Alerts
Steps
Inspect a Plant Owner user's Commercial & Technical (and Technical Only) grants, which never expire per the corrected BR-11
Check the Expiring/Expired counters and the Submitted queue for any reference to these grants
Expected Result
Plant Owner grants of any profile never generate a renewal-required state, an expiring/expired alert, or a queue entry — this exception must be respected end-to-end

# TC_AR_023 - Verify Rejecting a Renewal Does Not Silently Alter the Grant
Steps
Reject a pending request
Re-inspect the underlying grant record immediately after rejection
Expected Result
Grant remains exactly in its prior expired/unrenewed state — no start/expiry field is modified by a rejection

---

# 6. Edge Cases

**Spec File:** `access-renewals-edge-cases.spec.ts`

# TC_AR_024 - Verify Renewal Scope Is Strictly Single-Project
Steps
On a user with grants on multiple projects (e.g. AP01 active, "Automation Testing Project" expired), submit and approve a renewal for "Automation Testing Project" only
Expected Result
AP01 (and any other unrelated grant for the same user) remains completely unaffected — renewal review/approval is scoped to exactly one project grant at a time

# TC_AR_025 - Verify Full Grant Lifecycle State Transition
Steps
Track a single grant through: SCHEDULED → ACTIVE → EXPIRING (warning) → EXPIRED → (renewal requested) → PENDING in Access Renewals → APPROVED → back to ACTIVE with new dates
Expected Result
Each transition matches the documented model — Grant Status values are only Scheduled/Active/Expired/Revoked; "Expiring" is a calculated UI warning, never a stored status value on its own

# TC_AR_026 - Verify Access Renewals and Access Reviews Never Overlap
Steps
Confirm Access Renewals (user-facing renewal requests/decisions) is a distinct module from Access Reviews (internal-only account monitoring: no sign-in 120 days, email delivery failed, suspend/disable)
Expected Result
No overlap in queues — a renewal request never appears in Access Reviews, and an internal review flag never appears in the Access Renewals queue

# TC_AR_027 - Verify Behavior When Submitting a Second Pending Request for the Same Grant Before the First Is Decided
Steps
Submit a renewal request for a grant, then attempt to submit a second request for the same still-pending grant before TPS decides on the first
Expected Result
Document actual behavior against this open question (per the feedback tracker, this is unconfirmed) — either the second submission is blocked with a "request already pending" message, or it is accepted and both must be reconciled; whichever the live build does, verify it does not silently create two conflicting Pending entries for the same grant without any indication to the reviewer

# TC_AR_028 - Verify a Post-Closure Renewal's Fixed Expiry Does Not Retroactively Change the Default Term for Other Users
Steps
Approve one user's post-closure renewal on "Automation Testing Project" with a fixed expiry exception
Check a second, unrelated user's still-pending or already-decided renewal on the same closed project
Expected Result
The fixed-expiry exception applies only to the specific grant it was approved for — it does not become a new default term applied to any other user's grant on the same project

---

# 7. Integration Test Cases (with Other Modules)

**Spec File:** `access-renewals-integration.spec.ts`

# TC_AR_029 - Verify Renewal Requests Originate From an Existing Grant Shown in the Users Module's Project Access Tab
Steps
Open a user's record via Users → [their tab] → Project Access
Locate an expired/expiring project row
Expected Result
A "Renew" action is available directly on that row, and initiating it carries forward the exact same grant context (Project, current profile/role, expiry) into the renewal request — the renewal is not a separate, disconnected record

# TC_AR_030 - Verify Approving a Renewal Updates the Same Grant Visible in the Users Module
Steps
Approve a renewal request for a user's project grant
Navigate to that user's record via Users → [their tab] → Project Access
Expected Result
The same grant row now shows the new Start/Expiry and an updated Access State (e.g. EXPIRED → ACTIVE) — this is the same underlying grant record updated, not a new one created

# TC_AR_031 - Verify Approval Does Not Alter Profile/Role/Category Scope Visible Elsewhere
Steps
Before approving a renewal, note the user's Organisation Role (External) or Project Profile (Plant Owner) or Access Profile category set (Affiliate) as shown on their Manage Account / Profile tab
Approve the renewal
Re-check the same fields on Manage Account / Profile
Expected Result
All profile/role/category values are identical before and after approval — renewal touches only the grant's Start/Expiry, never the account-level or grant-level profile/role fields shown in the Users module

# TC_AR_032 - Verify a Disabled Account Cannot Submit or Have Renewal Requests Actioned
Steps
Disable a test user's account while they have a pending renewal request
Attempt to have that user log in and view their Requests tab
Attempt to Approve the now-orphaned pending request as TPS
Expected Result
Login is blocked immediately (per the global Disable Account kill switch)
TPS review of the pending request should still be possible for audit/closure purposes, but any approval must not re-enable login — Account Status and Grant Status remain governed independently, consistent with the Users module's Account Status rules

# TC_AR_033 - Verify a Renewal Decision Is Recorded in the Global Audit Log
Steps
Approve (or reject) a renewal request
Open the global Audit Log (ADMIN section)
Expected Result
An entry exists recording the renewal decision, Changed By (the reviewing TPS user), Affected User, Project, and before/after Details — consistent with the audit requirements already verified for other account/grant changes in the Users module

---

# How to Add a New Test Case

Follow these steps when adding a new test case to this module:

**Step 1 — Add the entry to this file**
Copy the template below, fill all fields, and paste it under the appropriate section:

```
# TC_AR_XXX - <Short Descriptive Title>
Steps
<Step 1>
<Step 2>
<Step 3>
Expected Result
<Expected outcome 1>
<Expected outcome 2>
```

**Step 2 — Add the implementation to the correct spec file**

| Category | File |
|---|---|
| Page Load & UI Structure | `access-renewals-page-load.spec.ts` |
| Submitting a Renewal Request | `access-renewals-submit.spec.ts` |
| TPS Review (Approve/Reject) | `access-renewals-review.spec.ts` |
| Dashboard, Queue & History | `access-renewals-dashboard.spec.ts` |
| Negative Test Cases | `access-renewals-negative.spec.ts` |
| Edge Cases | `access-renewals-edge-cases.spec.ts` |
| Integration Test Cases | `access-renewals-integration.spec.ts` |

**Step 3 — Use this Playwright script template:**
```typescript
// TC_AR_XXX
test.skip('TC_AR_XXX – <Title>', async ({ page }) => {
  // SKIPPED: Access Renewals has no reachable UI in the live build as of 2026-08-20.
  // Remove test.skip once the feature ships and this note is updated.
  test.setTimeout(60_000);

  await page.goto('/access-renewals');

  // Action
  // ... interact with the renewal request / review forms ...

  // Assertion
  await expect(page.locator('...')).toBeVisible();
});
```

**Step 4 — Run the new test in headed mode to confirm it passes (once the feature ships):**
```bash
npx playwright test tests/access_renewals_module/ --grep "TC_AR_XXX" --project=chromium --headed
```

---

*Document maintained by QA Automation | Last Updated: 2026-08-26 | Status: BLOCKED — pending Access Renewals UI ship date*
