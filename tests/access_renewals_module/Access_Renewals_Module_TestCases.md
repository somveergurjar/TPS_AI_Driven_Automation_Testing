# Access Renewals Module Test Cases

> **Spec Files Location:** `tests/access_renewals_module/`
> **How to Run All:** `npx playwright test tests/access_renewals_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/access_renewals_module/ --grep "TC_AR_001" --project=chromium --headed`

**Source:** `user-stories/Access_Renewals_Module_UserStory.md` (AC-R1–R13, AC-U1–U8 — canonical spec, includes client-confirmed Q1–Q5 answers dated 2026-09-02), `user-stories/Access_Renewals_Module_ClientFeedback_Tracker.md`, `user-stories/access_renewables_module_OverviewInShort.md`, `user-stories/Access_Renewals_Module_TestCases.md` (original TC-01–16), `user-stories/Access_Management_Module_UserStory.md` (AC-14–18, BR-11, BR-13), `user-stories/Access_Management_Module_UIConcept.md` (slides 33, 37–42).

---

## Status Note (supersedes the prior BLOCKED banner)

As of 2026-08-20 this module had no reachable live UI. As of this revision the UI is reachable and has been manually walked through (sidebar entry, dashboard, submission form, TPS Decision panel all confirmed present). Test cases below are written to be executed, not spec-only. Where a test case exercises behavior the client has since corrected (Q1–Q5, 2026-09-02) and the live build has NOT yet been updated to match, this is marked **KNOWN DEFECT/GAP** in the Expected Result — run the test anyway and record actual vs. expected; do not silently mark these as blocked.

## Test Data & Environment Rules

- Never modify, edit, or delete any pre-existing production/seed record, under any circumstances.
- All testing happens inside one single dedicated Project named **"Automation Testing Project"** — create once under Projects if it doesn't exist, reuse for all future test activity across all modules. Do not create a second one.
- Create only 2–4 dedicated test users/grants per category (not one record per test case) and reuse them across related test cases. Name every test record **"Automation Testing <FunctionName>"**, e.g. "Automation Testing Renewals Expired Grant External", "Automation Testing Renewals Expiring Affiliate".
- At the end of each category, clean up by **disabling** the associated user account (never deleting), without touching any unrelated pre-existing record.
- Minimum fixture set needed for full coverage:
  - 1 External user with an EXPIRED grant on Automation Testing Project
  - 1 External user with an EXPIRING (≤30 days) grant on Automation Testing Project
  - 1 TPS Affiliate user with an EXPIRED grant on Automation Testing Project
  - 1 External user with grants on **two** projects (one expired on Automation Testing Project, one active elsewhere) — for scope-isolation checks
  - 1 External user with **two or more** expired project grants — for multi-project simultaneous submission (Q2)
  - 1 Plant Owner user with a long-standing Commercial & Technical and/or Technical Only grant — for the never-expires exclusion checks
  - 1 Engineer account and 1 Super Admin account

## Key Business Rules Under Test (do not contradict — client-confirmed 2026-09-02 unless noted)

1. Renewal only extends time on an existing grant — never creates a grant, never changes profile/role/category scope.
2. Submission is self-service: the affected user submits from Profile → Project Access → Renew on their own account. Never Super-Admin-proxied.
3. Two separate lists: Submitted renewal requests (Pending work queue, user-submitted only) and Renewal History (completed Approved/Rejected, read-only/final).
4. "Expiring (≤30 days)" and "Expired" counts are monitoring alerts only — never auto-generate a queue entry.
5. Approving sets a new Renewal Start; Expiry is system-calculated (18 months or project closure) except Plant Owner grants of any profile, which never expire.
6. Approval never widens access scope — only start/expiry dates change.
7. Fixed-expiry override is an opt-in checkbox during review, used for post-closure exceptions.
8. Renewal is scoped to exactly one project grant at a time.
9. Distinct from Access Reviews (internal-only offboarding/monitoring) — no queue overlap.
10. TPS Affiliate users go through the same self-service renewal flow as External. Plant Owner grants never expire so never reach this flow in practice.
11. **(Q5)** Only **Super Admin** can approve/reject renewal requests. Engineer cannot — this corrects the deck's slide 41/47 wording.
12. **(Q4)** Renewal Start and Decision Note are TPS-only fields, filled in exclusively by Super Admin during review — never by the requester, never pre-filled from the user's submission.
13. **(Q2)** A user may submit one renewal request per expired/expiring project independently; multiple simultaneous requests across different projects for the same user are valid, not a conflict.
14. **(Q1)** An expired-access project must still appear in the Projects module, locked with an "Access Expired" label and a Renew shortcut — it must not disappear from the list entirely.
15. **(Q3)** A "Requests" tab must exist on the user's own Profile, listing their submitted requests with the ability to view the original submitted details (Requested Start, Reason) per request.

---

## Priority & Execution Order

Run **P1 (Functional)** sections first — they prove the module actually works end-to-end. Then P2, then P3. Do not spend time on P3 if a P1 section is failing; fix/report the functional break first.

| Priority | Sections | Why |
|---|---|---|
| **P1 — Functional (run first)** | 9 (Happy Path Flows), 2 (Submitting), 3 (TPS Review), 8B (Submitter → Super Admin) | Core request lifecycle: submit → appear for review → approve/reject → grant updates. If any of these fail, the module is not functionally usable regardless of anything else. |
| **P2 — Supporting Functional** | 4 (Dashboard/Queue/History), 5 (Projects Module Visibility), 8A (Integration with other modules) | Correctness of surrounding views and cross-module consistency, once the core lifecycle is confirmed working. |
| **P3 — Structural / Defensive** | 1 (Page Load & UI Structure), 6 (Negative), 7 (Edge Cases) | Access control, validation, and boundary conditions — important, but they assume the P1 flow already works and are testing around its edges. |

**Suggested run order:** 055–060 → 007–013 → 014–023 → 049–054 → 024–027 → 028–030 → 043–048 → 001–006 → 031–036 → 037–042

---

# 1. Page Load & UI Structure — Priority: P3

**Spec File:** `access-renewals-page-load.spec.ts`

## TC_AR_001 - Access Renewals Sidebar Entry (Super Admin)
Steps
1. Log in as Super Admin
2. Inspect the ACCESS MANAGEMENT section of the sidebar
Expected Result
- An "Access Renewals" entry is present and navigates to the Access Renewals dashboard

## TC_AR_002 - Access Renewals Dashboard Counters (Submitted view)
Steps
1. Open Access Renewals (default/Submitted view)
2. Inspect the top of the dashboard
Expected Result
- Three counters shown: Pending, Expiring in 30 days, Expired today
- Header/subtext confirms this view is the pending/submitted queue, distinct from history

## TC_AR_003 - Access Renewals Dashboard Counters (History view)
Steps
1. Open Access Renewals → Renewal History
2. Inspect the top of the dashboard
Expected Result
- Three counters shown: Approved, Rejected, Total decisions
- Counters match the table row counts exactly

## TC_AR_004 - Requests Tab Presence on User's Own Profile (Q3)
Steps
1. Log in as any External or TPS Affiliate user
2. Open Profile and inspect the tab bar
Expected Result
- A tab bar including Profile | Project Access | Requests is present (Requests confirmed required by client, Q3)
- **KNOWN GAP:** if only Profile | Project Access appear (no Requests tab), record this as an open gap against AC-U5 — do not mark as passing

## TC_AR_005 - Engineer Sidebar Visibility of Access Renewals
Steps
1. Log in as Engineer
2. Inspect the sidebar
Expected Result
- Document whether "Access Renewals" is visible to Engineer at all (spec does not explicitly confirm view-only access is retained after Q5's approval restriction — see AC-R13); record actual behavior

## TC_AR_006 - Non-Reviewer Roles Cannot Reach the Module
Steps
1. Log in as External, Plant Owner, or TPS Affiliate
2. Inspect the sidebar; attempt to navigate directly to the Access Renewals URL if constructible from an authorized session
Expected Result
- No "Access Renewals" entry appears in the sidebar for any of these roles
- Direct navigation (if attempted) is blocked/redirected, not rendered

---

# 2. Core Functional — Submitting a Renewal Request (Self-Service) — Priority: P1

**Spec File:** `access-renewals-submit.spec.ts`

## TC_AR_007 - Submit From an Expired Grant (External)
Steps
1. Log in as the External user with an EXPIRED grant on Automation Testing Project
2. Navigate to Profile → Project Access → [expired project row] → Renew
3. Confirm current access info is shown read-only (project, current role/profile categories, expiry date)
4. Enter Requested Start and Reason, then Submit
Expected Result
- Request appears in Access Renewals → Submitted renewal requests queue
- Original grant remains EXPIRED — submitting does NOT restore access by itself

## TC_AR_008 - Submit From an Expiring (Not Yet Expired) Grant
Steps
1. Repeat TC_AR_007 for the External user whose grant shows "Expiring" (≤30-day window), not yet expired
Expected Result
- Request submits successfully
- Grant stays ACTIVE/EXPIRING (not forced to Expired) until Super Admin decides
- The "current access" framing on the form reflects "expiring" rather than "expired," but the structural flow is identical

## TC_AR_009 - Request Form Keeps Profile/Role Unchanged
Steps
1. Open the Renew form for a user with a specific profile/role
2. Inspect all visible fields
Expected Result
- No profile/role/category selector is exposed anywhere on the form
- Only Requested Start and Reason are entered

## TC_AR_010 - TPS Affiliate Can Also Submit
Steps
1. Log in as the TPS Affiliate user with an expired/expiring grant
2. Navigate to Profile → Project Access → Renew
Expected Result
- The same self-service Renew flow is available and behaves identically to the External case

## TC_AR_011 - Submitted Request Visible on User's Own Requests Tab (Q3)
Steps
1. After submitting a renewal request, return to Profile → Requests
Expected Result
- The submitted request appears with Status = Pending and outcome text "Awaiting TPS review"
- A View/click-through action shows the original submitted details (Requested Start, Reason) exactly as entered (client-confirmed, Q3)
- **KNOWN GAP** if the Requests tab or this detail view does not exist — record against AC-U5

## TC_AR_012 - Requester Cannot Fill or See TPS Decision Fields (Q4)
Steps
1. On the Renew submission form, inspect all fields available to the requester
Expected Result
- Renewal Start and Decision Note fields are NOT present anywhere on the requester's submission form — these are Super-Admin-only fields filled in later during review, never by the user and never pre-filled from the submission (client-confirmed, Q4)

## TC_AR_013 - Submit Renewal Requests for Multiple Expired Projects Simultaneously (Q2)
Steps
1. Log in as the External user holding two or more expired/expiring project grants
2. Submit a renewal request on the first expired project
3. Without waiting for a decision, submit a second renewal request on the second expired project
Expected Result
- Both requests are accepted independently and appear as two separate Pending entries in the Access Renewals queue, each tagged to its own project
- Neither submission blocks or interferes with the other (client-confirmed, Q2)

---

# 3. Core Functional — TPS Review (Approve / Reject) — Priority: P1

**Spec File:** `access-renewals-review.spec.ts`

## TC_AR_014 - Review a Pending Request
Steps
1. As Super Admin, open a pending renewal request from Access Renewals (via row action or "Review next request")
Expected Result
- Read-only context shown: user, organisation/role, project, current role-based access, expired/expiring date, and the requester's submitted Reason and Requested Start
- No profile/role/category field is editable on this screen

## TC_AR_015 - Approve a Pending Renewal Request
Steps
1. Enter Renewal Start and a Decision Note, click Approve Renewal
Expected Result
- A new Expiry is calculated and displayed before confirming
- On approval: request moves from Submitted queue → Renewal History with status APPROVED, new Start/Expiry recorded
- The underlying project grant's Access State updates accordingly (e.g. EXPIRED → ACTIVE/SCHEDULED depending on Renewal Start)
- Access scope/category (profile/role) remains completely unchanged

## TC_AR_016 - Reject a Pending Renewal Request
Steps
1. Open a pending request and click Reject
Expected Result
- Request moves to Renewal History with status REJECTED, New Start/Expiry shown as "—"
- The underlying project grant remains in its prior (expired/unrenewed) state — rejection does not alter the grant

## TC_AR_017 - Decision Note Is Required on Approval
Steps
1. Attempt to click Approve Renewal with Decision Note left blank
Expected Result
- Submission is blocked with inline validation requiring Decision Note

## TC_AR_018 - Fixed-Expiry Override Checkbox Mechanic
Steps
1. On the TPS Decision panel, check "Set a fixed expiry instead of the standard term"
Expected Result
- A conditional Fixed Expiry Date field appears and becomes required
- Approving with this checked stores the TPS-specified fixed date instead of the system-calculated default

## TC_AR_019 - Post-Closure Exception Renewal
Steps
1. Using "Automation Testing Project" set to CLOSED, submit a renewal request for a user needing continued access for commissioning/punch-list work
2. As Super Admin, review and approve with a specific fixed expiry via TC_AR_018's mechanic, citing the support reason in the Decision Note
Expected Result
- System allows a dated post-closure exception grant to be approved even though the project is closed
- The grant becomes active with the approved fixed expiry, not the default 18-month rule
- The exception reason is recorded distinctly in the Decision Note / Audit Log

## TC_AR_020 - Only Super Admin Can Approve/Reject (Q5)
Steps
1. Log in as Engineer
2. Attempt to open a pending renewal request and locate Approve/Reject controls
Expected Result
- Engineer must not be able to approve or reject any renewal request (client-confirmed, Q5)
- Record whether Engineer can view the request read-only, or cannot reach the module/request at all — either behavior is acceptable as long as no decision action is exposed

## TC_AR_021 - Engineer and the Fixed-Expiry / Post-Closure Path Specifically
Steps
1. Log in as Engineer
2. Attempt to reach a post-closure exception approval (fixed-expiry checkbox) specifically, since the deck (slides 41/47) named Engineer for this path
Expected Result
- Document actual behavior against Q5: if Engineer cannot perform this either, that further corrects the deck's slide 41/47 wording — flag as a follow-up client confirmation item rather than assuming pass/fail

## TC_AR_022 - "Review Next Request" Shortcut
Steps
1. From the Access Renewals Submitted queue, click "Review next request" without selecting a specific row
2. Approve or reject that request, then click "Review next request" again
Expected Result
- The button opens the same TPS Decision review panel as clicking Review on a specific row
- After deciding one request, clicking again advances to the next remaining Pending item, not the one just decided
- Document the ordering rule actually used (oldest submitted first, soonest-expiring first, or table order) since this is undocumented in any spec source

## TC_AR_023 - "View Latest" Shortcut on Renewal History
Steps
1. From Renewal History, click "View Latest"
2. Approve or reject a new request, then click "View Latest" again
Expected Result
- Opens a strictly read-only detail view of the most recently decided entry (no Approve/Reject/Edit controls present, consistent with TC_AR_026)
- After a new decision, "View Latest" now points to that newest entry, not the previous one

---

# 4. Dashboard, Queue & History — Priority: P2

**Spec File:** `access-renewals-dashboard.spec.ts`

## TC_AR_024 - Pending Count Reflects Only User-Submitted Requests
Steps
1. Open the Access Renewals dashboard
2. Compare the Pending counter/list against grants that are simply Expiring/Expired with no request submitted
Expected Result
- Pending count and list contain only actual submitted renewal requests — an expiring/expired grant with no request submitted does NOT appear in the actionable Pending list

## TC_AR_025 - "Expiring in 30 Days" and "Expired Today" Are Monitoring-Only
Steps
1. Note the counts under "Expiring in 30 days" and "Expired today"
2. Attempt to find a corresponding actionable queue item for a grant in these counts that has no submitted request
Expected Result
- These counts are informational only — no renewal action is required or queued for them unless/until the user actually submits a request

## TC_AR_026 - Renewal History Is Read-Only / Final
Steps
1. Attempt to edit or re-review a completed (Approved or Rejected) entry from Renewal History
Expected Result
- No action is available to reopen or change a completed decision

## TC_AR_027 - User Can Resubmit After a Prior Rejection
Steps
1. After a renewal request is Rejected, have the same user submit a new renewal request on the same (still-expired) project grant
Expected Result
- The new request is accepted and enters the Pending queue
- Renewal History retains both the prior Rejected entry and, once decided, the new entry as separate rows for the same user/project

---

# 5. Projects Module Visibility (Q1) — Priority: P2

**Spec File:** `access-renewals-projects-visibility.spec.ts`

## TC_AR_028 - Expired-Access Project Remains Visible in Projects Module (Q1)
Steps
1. Log in as a user with an EXPIRED grant on Automation Testing Project
2. Open the Projects module (sidebar → Projects)
Expected Result
- Automation Testing Project is still listed — not hidden entirely
- The entry is shown locked, with an "Access Expired" label
- **KNOWN DEFECT:** if the project does not appear at all (list shows "No projects found matching your filters" when this is the only/last grant), this contradicts the client-confirmed answer to Q1 — record as a defect against AC-U8, do not mark passing

## TC_AR_029 - Renew Shortcut Directly From Projects Module (Q1)
Steps
1. From the locked project entry in TC_AR_028, locate a Renew action/shortcut
2. Click it
Expected Result
- Clicking Renew from this entry opens the same Renew request form as Profile → Project Access → Renew (Requested Start + Reason), without requiring separate navigation to Profile
- **KNOWN GAP** if no such shortcut exists on this screen yet — record against AC-U8

## TC_AR_030 - Expiring (Not Yet Expired) Project Remains Fully Accessible in Projects Module
Steps
1. Log in as the user with an EXPIRING (not yet expired) grant
2. Open the Projects module
Expected Result
- The project appears normally (not locked) since access has not actually lapsed yet — only an EXPIRED grant should trigger the locked "Access Expired" treatment

---

# 6. Negative Test Cases — Priority: P3

**Spec File:** `access-renewals-negative.spec.ts`

## TC_AR_031 - Required Fields on the Renewal Request Form
Steps
1. Attempt to submit a renewal request with Requested Start or Reason left blank
Expected Result
- Form blocks submission; both fields are marked required with inline validation

## TC_AR_032 - Submitting a Request Does NOT Restore Access
Steps
1. Submit a renewal request per TC_AR_007
2. Immediately attempt to access the previously-expired project's content as that same user
Expected Result
- Access remains denied — the request alone has no effect until Super Admin approves it

## TC_AR_033 - Approval Never Widens Access Scope
Steps
1. Approve a renewal request for a user whose original grant had a specific, narrow category set
2. Re-inspect the user's permitted categories on that project after approval
Expected Result
- Permitted categories are identical to before the renewal — only the dates changed, never the scope

## TC_AR_034 - Plant Owner Grants Never Appear in the Renewal Queue or Alerts
Steps
1. Inspect a Plant Owner user's Commercial & Technical (and Technical Only) grants, which never expire per the corrected BR-11
2. Check the Expiring/Expired counters and the Submitted queue for any reference to these grants
Expected Result
- Plant Owner grants of any profile never generate a renewal-required state, an expiring/expired alert, or a queue entry

## TC_AR_035 - Rejecting a Renewal Does Not Silently Alter the Grant
Steps
1. Reject a pending request
2. Re-inspect the underlying grant record immediately after rejection
Expected Result
- Grant remains exactly in its prior expired/unrenewed state — no start/expiry field is modified by a rejection

## TC_AR_036 - Non-Super-Admin Cannot Approve via Direct Action (Q5)
Steps
1. As Engineer (or, if reachable, any other non-Super-Admin role), attempt to trigger an Approve/Reject action on a pending request by any available UI path
Expected Result
- The action is blocked or unavailable in every case — approval capability is exclusively Super Admin's

---

# 7. Edge Cases — Priority: P3

**Spec File:** `access-renewals-edge-cases.spec.ts`

## TC_AR_037 - Renewal Scope Is Strictly Single-Project
Steps
1. On a user with grants on multiple projects (e.g. one active elsewhere, "Automation Testing Project" expired), submit and approve a renewal for "Automation Testing Project" only
Expected Result
- The other project's grant for the same user remains completely unaffected

## TC_AR_038 - Full Grant Lifecycle State Transition
Steps
1. Track a single grant through: SCHEDULED → ACTIVE → EXPIRING (warning) → EXPIRED → (renewal requested) → PENDING in Access Renewals → APPROVED → back to ACTIVE with new dates
Expected Result
- Each transition matches the documented model — Grant Status values are only Scheduled/Active/Expired/Revoked; "Expiring" is a calculated UI warning, never a stored status value on its own

## TC_AR_039 - Access Renewals and Access Reviews Never Overlap
Steps
1. Confirm Access Renewals (user-facing renewal requests/decisions) is a distinct module from Access Reviews (internal-only account monitoring: no sign-in 120 days, email delivery failed, suspend/disable)
Expected Result
- No overlap in queues — a renewal request never appears in Access Reviews, and an internal review flag never appears in the Access Renewals queue

## TC_AR_040 - Second Pending Request for the SAME Grant Before the First Is Decided
Steps
1. Submit a renewal request for a grant
2. Attempt to submit a second request for the SAME still-pending grant (same project) before Super Admin decides on the first
Expected Result
- Distinct from Q2 (which covers different projects): document actual behavior for this same-grant case — either the second submission is blocked with a "request already pending" message, or it is accepted and both must be reconciled; whichever the live build does, verify it does not silently create two conflicting Pending entries for the same grant with no indication to the reviewer
- Also check: does the Project Access row's Renew action visually change (e.g. to "Pending") once a request already exists for that grant, or does it remain identically clickable with no indicator?

## TC_AR_041 - Post-Closure Fixed Expiry Does Not Change the Default Term for Other Users
Steps
1. Approve one user's post-closure renewal on "Automation Testing Project" with a fixed expiry exception
2. Check a second, unrelated user's still-pending or already-decided renewal on the same closed project
Expected Result
- The fixed-expiry exception applies only to the specific grant it was approved for — it does not become a new default term applied to any other user's grant on the same project

## TC_AR_042 - Expiring Grant Crosses Into Expired While Request Is Still Pending
Steps
1. Submit a renewal request while a grant is still in the "Expiring" (not yet expired) window
2. Allow the grant's expiry date to pass without Super Admin deciding on the request
Expected Result
- The already-submitted Pending request is not dropped, duplicated, or auto-rejected by the underlying grant crossing into EXPIRED
- The grant's displayed state updates to EXPIRED, but the request remains a single, intact Pending entry awaiting the same decision

---

# 8B. End-to-End: External / TPS Affiliate Submission → Super Admin Visibility — Priority: P1

**Spec File:** `access-renewals-submitter-to-reviewer.spec.ts`

Purpose: prove the hand-off itself — a request submitted by an External or TPS Affiliate user must reliably surface on the Super Admin side, with the correct fields carried across, for both roles independently.

## TC_AR_049 - External User's Request Appears in Super Admin's Queue
Steps
1. Log in as the External user with an EXPIRED grant on Automation Testing Project
2. Submit a renewal request (Requested Start + Reason) via Profile → Project Access → Renew
3. Log out; log in as Super Admin
4. Open Access Renewals → Submitted renewal requests
Expected Result
- The request appears as a new row in the Submitted queue
- Organisation column shows the External company name (not "TPS" or blank)
- Project column shows "Automation Testing Project"
- Access/Request column shows the prior Expired date and the Requested Start the user entered
- Pending counter increments by exactly 1 for this submission

## TC_AR_050 - TPS Affiliate User's Request Appears in Super Admin's Queue
Steps
1. Log in as the TPS Affiliate user with an EXPIRED (or expiring) grant on Automation Testing Project
2. Submit a renewal request via Profile → Project Access → Renew
3. Log out; log in as Super Admin
4. Open Access Renewals → Submitted renewal requests
Expected Result
- The request appears as a new row in the Submitted queue
- Organisation column shows "TPS • Affiliate" (or equivalent Affiliate labeling), distinguishing it from an External company row
- Project, Requested Start, and prior access state are carried through identically to the External case (TC_AR_049) — no structural difference in how the two roles' requests surface

## TC_AR_051 - Both an External and a TPS Affiliate Request Appear Simultaneously, Correctly Attributed
Steps
1. With the External request from TC_AR_049 and the Affiliate request from TC_AR_050 both still Pending, open Access Renewals as Super Admin
Expected Result
- Both rows are visible in the same Submitted queue
- Each row's Organisation/User columns correctly attribute the request to the right user and the right organisation family (External company vs. TPS • Affiliate) — no mixing, no duplication, no row showing the wrong requester
- Pending counter reflects both (increments by 2 total across TC_AR_049–050)

## TC_AR_052 - Submitted Request Fields Match Exactly What the Requester Entered
Steps
1. As External (or Affiliate) user, submit a request with a specific, distinguishable Reason text (e.g. "Automation Testing Renewals Reason 001") and a specific Requested Start date
2. As Super Admin, open that exact request from the queue
Expected Result
- The Reason text and Requested Start shown to Super Admin match character-for-character / date-for-date what the requester actually entered — no truncation, default-value substitution, or off-by-one date shift

## TC_AR_053 - Super Admin Sees the Request Immediately, No Manual Refresh/Delay Required
Steps
1. As External or Affiliate user, submit a renewal request
2. Without any artificial wait, switch to an already-open Super Admin session on the Access Renewals page and reload
Expected Result
- The new request is visible on the very next load — no polling delay, caching lag, or need to navigate away and back multiple times

## TC_AR_054 - Requester's Own Requests Tab Reflects the Same Submission Super Admin Sees (Q3)
Steps
1. As the same External or Affiliate user from TC_AR_049/050, after submitting, open their own Profile → Requests tab
2. Compare against what Super Admin sees in the Submitted queue for that same request
Expected Result
- Both sides reference the same single underlying request record: same Project, same Requested Start/Reason, same Pending status — not two disconnected records
- **KNOWN GAP:** if the Requests tab does not exist yet (Q3), this can only be partially verified from the Super Admin side alone — record as blocked-by-gap, not a false pass

---

# 8A. Integration Test Cases (with Other Modules) — Priority: P2

**Spec File:** `access-renewals-integration.spec.ts`

## TC_AR_043 - Renewal Requests Originate From an Existing Grant Shown in the Users Module
Steps
1. Open a user's record via Users → [their tab] → Project Access
2. Locate an expired/expiring project row
Expected Result
- A "Renew" action is available directly on that row, and initiating it carries forward the exact same grant context (Project, current profile/role, expiry) into the renewal request — not a separate, disconnected record

## TC_AR_044 - Approving a Renewal Updates the Same Grant Visible in the Users Module
Steps
1. Approve a renewal request for a user's project grant
2. Navigate to that user's record via Users → [their tab] → Project Access
Expected Result
- The same grant row now shows the new Start/Expiry and an updated Access State (e.g. EXPIRED → ACTIVE) — the same underlying grant record updated, not a new one created

## TC_AR_045 - Approval Does Not Alter Profile/Role/Category Scope Visible Elsewhere
Steps
1. Before approving a renewal, note the user's Organisation Role (External) or Access Profile category set (Affiliate) as shown on their Manage Account / Profile tab
2. Approve the renewal
3. Re-check the same fields on Manage Account / Profile
Expected Result
- All profile/role/category values are identical before and after approval — renewal touches only the grant's Start/Expiry

## TC_AR_046 - A Disabled Account Cannot Submit or Have Renewal Requests Actioned Normally
Steps
1. Disable a test user's account while they have a pending renewal request
2. Attempt to have that user log in and view their Requests tab
3. Attempt to Approve the now-orphaned pending request as Super Admin
Expected Result
- Login is blocked immediately (global Disable Account kill switch)
- Super Admin review of the pending request should still be possible for audit/closure purposes, but any approval must not re-enable login — Account Status and Grant Status remain governed independently

## TC_AR_047 - A Renewal Decision Is Recorded in the Global Audit Log
Steps
1. Approve (or reject) a renewal request
2. Open the global Audit Log (ADMIN section)
Expected Result
- An entry exists recording the renewal decision, Changed By (Super Admin), Affected User, Project, and before/after Details

## TC_AR_048 - Renewed/Extended Grant Re-Surfaces in Global Search
Steps
1. Confirm a user's content is excluded from Global Search while their grant is EXPIRED
2. Approve their renewal
3. Search again as that user
Expected Result
- The project's permitted content becomes visible in Global Search again immediately upon approval — an extended/renewed grant is not left excluded due to stale entitlement caching

---

# 9. End-to-End Happy Path Flows — Priority: P1

**Spec File:** `access-renewals-happy-path.spec.ts`

Purpose: each case below walks one full lifecycle, start to finish, in a single continuous run — submission through to restored access — with no negative/edge branches. Use these as the primary smoke/regression flows; the sectioned test cases above cover the individual assertions in depth.

## TC_AR_055 - Happy Path: External User, Expired Grant, Approved
Steps
1. Log in as the External user with an EXPIRED grant on Automation Testing Project
2. Go to Profile → Project Access → locate the EXPIRED row → click Renew
3. Confirm read-only current access info is shown; enter Requested Start and Reason; Submit
4. Confirm the grant is still EXPIRED and the project's content is still inaccessible
5. Log out; log in as Super Admin
6. Open Access Renewals → Submitted renewal requests; confirm the request appears (Pending count +1)
7. Open the request; confirm read-only context matches what the user submitted
8. Enter Renewal Start and a Decision Note; confirm the calculated new Expiry is displayed; click Approve Renewal
9. Confirm the request now appears in Renewal History as APPROVED with the new Start/Expiry
10. Open Users → [that user] → Project Access; confirm the same grant row now shows Access State ACTIVE with the new dates
11. Log out; log in as the External user again
12. Confirm the project is now accessible, and (if built) Profile → Requests shows this request as Approved with an outcome message
Expected Result
- Every step succeeds in sequence with no manual workaround
- End state: grant ACTIVE with new Start/Expiry, profile/role/category unchanged throughout, request closed out in History, access restored only after approval — never before

## TC_AR_056 - Happy Path: TPS Affiliate User, Expired Grant, Approved
Steps
1. Repeat TC_AR_055 exactly, substituting the TPS Affiliate user in place of the External user
Expected Result
- Identical end-to-end outcome to TC_AR_055 — the flow does not structurally differ by requester role
- Organisation column on the Super Admin side correctly shows "TPS • Affiliate" throughout the queue and history

## TC_AR_057 - Happy Path: Expiring (Not Yet Expired) Grant, Approved Before Lapse
Steps
1. Log in as the External (or Affiliate) user whose grant shows "Expiring" (≤30-day window), not yet expired
2. Go to Profile → Project Access → locate the EXPIRING row → click Renew
3. Enter Requested Start and Reason; Submit
4. Confirm the grant remains ACTIVE/EXPIRING (not forced to Expired) and the project stays fully accessible throughout
5. Log in as Super Admin; open the request from the Submitted queue; enter Renewal Start + Decision Note; Approve
6. Confirm Renewal History shows APPROVED with the new Start/Expiry
7. Confirm the grant's Access State remains ACTIVE with the new dates now applied (no interruption of access at any point in this flow, since it never actually expired)
Expected Result
- Access is never interrupted in this flow — the entire point of renewing before expiry
- Grant transitions cleanly from ACTIVE/EXPIRING → ACTIVE with extended dates

## TC_AR_058 - Happy Path: Post-Closure Exception, Approved With Fixed Expiry
Steps
1. With "Automation Testing Project" set to CLOSED, log in as a user needing continued access for punch-list/commissioning support whose grant has expired
2. Submit a renewal request as normal (Requested Start + Reason referencing the support need)
3. Log in as Super Admin; open the request; enter Renewal Start; check "Set a fixed expiry instead of the standard term"; enter a specific Fixed Expiry Date; enter a Decision Note citing the post-closure support reason; Approve Renewal
4. Confirm Renewal History shows APPROVED with the exact fixed expiry date entered (not the system-calculated 18-month default)
5. Confirm the grant is ACTIVE despite the project being CLOSED, and the exception reason is visible in the Decision Note / Audit Log
Expected Result
- System permits and correctly records a dated post-closure exception end-to-end, distinct from the standard-term flow

## TC_AR_059 - Happy Path: Reject, Then Resubmit and Get Approved
Steps
1. Log in as the External user; submit a renewal request on an expired grant
2. As Super Admin, open the request and click Reject (grant remains EXPIRED, unchanged)
3. Log back in as the same user; confirm the grant is still EXPIRED and Renew is available again
4. Submit a new renewal request on the same grant
5. As Super Admin, open this second request and Approve it with Renewal Start + Decision Note
6. Confirm Renewal History now shows two rows for this same user/project — one REJECTED, one APPROVED — and the grant is now ACTIVE with the approved dates
Expected Result
- Full reject → resubmit → approve cycle completes cleanly with both historical decisions preserved as separate, correctly ordered rows

## TC_AR_060 - Happy Path: Multi-Project User, Renew One, Other Untouched, Both Traceable End-to-End
Steps
1. Log in as the External user holding two expired project grants (Project A and Project B)
2. Submit a renewal request for Project A only
3. As Super Admin, confirm only Project A's request appears in the queue; approve it
4. Confirm Project A's grant is now ACTIVE with new dates, while Project B's grant remains untouched and still EXPIRED
5. Log back in as the user; submit a renewal request for Project B
6. As Super Admin, approve Project B's request as well
7. Confirm both grants are now ACTIVE, each with independently correct dates, and Renewal History shows two separate, correctly attributed rows (one per project)
Expected Result
- Each project's renewal lifecycle completes independently end-to-end with zero cross-contamination between the two grants at any step

---

# How to Add a New Test Case

Follow these steps when adding a new test case to this module:

**Step 1 — Add the entry to this file**
Copy the template below, fill all fields, and paste it under the appropriate section:

```
## TC_AR_XXX - <Short Descriptive Title>
Steps
1. <Step 1>
2. <Step 2>
Expected Result
- <Expected outcome 1>
- <Expected outcome 2>
```

**Step 2 — Add the implementation to the correct spec file**

| Category | File |
|---|---|
| Page Load & UI Structure | `access-renewals-page-load.spec.ts` |
| Submitting a Renewal Request | `access-renewals-submit.spec.ts` |
| TPS Review (Approve/Reject) | `access-renewals-review.spec.ts` |
| Dashboard, Queue & History | `access-renewals-dashboard.spec.ts` |
| Projects Module Visibility | `access-renewals-projects-visibility.spec.ts` |
| Negative Test Cases | `access-renewals-negative.spec.ts` |
| Edge Cases | `access-renewals-edge-cases.spec.ts` |
| Integration Test Cases | `access-renewals-integration.spec.ts` |
| End-to-End Submitter → Super Admin | `access-renewals-submitter-to-reviewer.spec.ts` |
| End-to-End Happy Path Flows | `access-renewals-happy-path.spec.ts` |

**Step 3 — Use this Playwright script template:**
```typescript
// TC_AR_XXX
test('TC_AR_XXX – <Title>', async ({ page }) => {
  test.setTimeout(60_000);

  await page.goto('/access-renewals');

  // Action
  // ... interact with the renewal request / review forms ...

  // Assertion
  await expect(page.locator('...')).toBeVisible();
});
```

**Step 4 — Run the new test in headed mode to confirm it passes:**
```bash
npx playwright test tests/access_renewals_module/ --grep "TC_AR_XXX" --project=chromium --headed
```

---

## Coverage Summary

| Area | Test Cases |
|---|---|
| Page load / role visibility | TC_AR_001–006 |
| Submission (self-service) | TC_AR_007–013 |
| TPS review (approve/reject) | TC_AR_014–023 |
| Dashboard/queue/history | TC_AR_024–027 |
| Projects module visibility (Q1) | TC_AR_028–030 |
| Negative | TC_AR_031–036 |
| Edge cases | TC_AR_037–042 |
| Integration | TC_AR_043–048 |
| End-to-end: External/Affiliate submission → Super Admin visibility | TC_AR_049–054 |
| End-to-end happy path flows (full lifecycle smoke tests) | TC_AR_055–060 |

**Known defects/gaps to track to resolution (do not mark passing until fixed):**
- TC_AR_004 / TC_AR_011 / TC_AR_054 — Requests tab missing (Q3 gap)
- TC_AR_028 / TC_AR_029 — Projects module hides expired-access project instead of showing locked + Renew shortcut (Q1 defect)
- TC_AR_005 / TC_AR_021 — Engineer's exact access level to the module and to the post-closure exception path needs a follow-up client confirmation (Q5 follow-up)
- TC_AR_040 — same-grant duplicate pending request behavior still unconfirmed by client

---

*Document maintained by QA Automation | Last Updated: 2026-09-02 | Status: Executable — UI confirmed reachable; execute against live build and update per-case PASS/FAIL/DEFECT status.*


> **zz probe scripts (moved here 24 Nov 2026):** see [ZZ_SCRIPTS_MOVED.md](ZZ_SCRIPTS_MOVED.md) for what each one covers and its re-run command.
