Access Renewals Module – LiveAccess Web (TPS Access Management UI Concept, Rev 28 + Access_Renewal_Users.docx.pdf + client Q&A, 2026-09-02)

User Story (Super Admin)
As a TPS Super Admin, I want to review and decide on user-submitted project-access renewal requests from a dedicated Access Renewals module, so that expiring or expired access is only extended through an explicit, audited decision — never silently or automatically.

User Story (External / TPS Affiliate user)
As an External or TPS Affiliate user whose project access is expiring or has expired, I want to submit a renewal request for that specific project from my own account, and track its status afterward, so that I can regain access without needing anyone to act on my behalf until TPS makes a decision.

Note on Plant Owner: Plant Owner grants (Commercial & Technical or Technical Only) never expire (confirmed correction to BR-11), so a Plant Owner user never has a reason to reach this module — no renewal request, no alert, no queue entry. Plant Owner is intentionally excluded from the acceptance criteria below; if a Plant Owner grant is ever observed generating a renewal alert, that is a defect against BR-11, not a missing feature.

Roles
- Reviewer (approve/reject): Super Admin ONLY. Engineer does NOT have approval rights on renewal requests (client-confirmed, 2026-09-02) — this corrects the deck's slide 41/47 wording ("Engineer or Super Admin"), which is now understood to be stale for the base approval flow and needs re-verification specifically for the fixed-expiry/post-closure exception path.
- Requester (submit only, self-service): External, TPS Affiliate.
- Never involved: Plant Owner (grants never expire); Engineer and Super Admin never request (both hold global project scope from account creation, so neither ever has an expiring grant of their own).

Key Business Rules
1. Renewal only extends time on an existing grant — it never creates a grant and never changes profile/role/category scope.
2. Submission is self-service: the affected user logs into their own account and submits from Profile → Project Access → Renew on the specific expiring/expired row. Never Super-Admin-proxied.
3. Submitting a request does NOT restore access by itself — the grant stays in its prior state until Super Admin approves.
4. Two separate lists exist: Submitted renewal requests (Pending work queue) and Renewal History (completed Approved/Rejected decisions, read-only/final).
5. "Expiring (≤30 days)" and "Expired" counts are monitoring alerts only — they never auto-generate a queue entry; the user must actively submit a request.
6. Approval sets a new Renewal Start; Expiry is system-calculated (18 months or project closure by default) unless Super Admin opts into the "Set a fixed expiry instead of the standard term" checkbox.
7. Approval never widens scope — the grant's existing profile/role/category set is preserved unchanged; only Start/Expiry dates change.
8. Renewal Start and Decision Note are TPS-only fields — filled in exclusively by Super Admin during review, never by the requester, and never pre-filled from the user's submission (client-confirmed, Q4).
9. A user may hold multiple expired/expiring project grants at once; each renewal request is tagged to exactly one project, so submitting one request per expired project is valid and expected — this is not a conflict (client-confirmed, Q2).
10. Renewal is scoped to exactly one project grant at a time — a decision on one grant never affects the same user's other project grants.
11. This module is distinct from Access Reviews (internal-only offboarding/monitoring: no sign-in 120 days, email delivery failed, suspend/disable) — no overlap in queues between the two.

Navigation / IA
- User's own Profile: Profile | Project Access | Requests (Requests tab confirmed required by client, Q3 — not yet present in the current build)
- Super Admin console: ACCESS MANAGEMENT → Access Renewals (Pending queue + Renewal History)

---

Acceptance Criteria — Super Admin (Reviewer)

### AC-R1: View the Access Renewals dashboard
Given a Super Admin opens Access Renewals
Then three counters are shown: Pending, Expiring in 30 days, Expired today
And "Expiring" and "Expired" are monitoring-only counts — they never list an actionable item unless a request has actually been submitted for that grant

### AC-R2: Review a pending renewal request
Given a Super Admin opens a pending request from the Submitted renewal requests queue (directly via Review, or via "Review next request")
Then read-only context is shown: user, organisation/role, project, current profile/role-based access, expired/expiring date, and the requester's submitted Reason and Requested Start
And no profile/role/category field is editable anywhere on this screen

### AC-R3: Approve a renewal request
Given a Super Admin is reviewing a pending request
When they enter Renewal Start and a Decision Note (required) and click Approve Renewal
Then the system displays the calculated new Expiry before confirming
And on confirmation: the request moves from the Submitted queue to Renewal History with status APPROVED, storing the new Start/Expiry
And the underlying project grant's Access State updates accordingly (e.g., EXPIRED → ACTIVE)
And the grant's profile/role/category scope remains unchanged from before the request

### AC-R4: Decision Note is required
Given a Super Admin attempts to click Approve Renewal with Decision Note left blank
Then submission is blocked with inline validation requiring Decision Note

### AC-R5: Fixed-expiry override
Given a Super Admin is reviewing a pending request
When they check "Set a fixed expiry instead of the standard term"
Then a conditional Fixed Expiry Date field appears and becomes required
And approving with this checked stores the Super-Admin-specified fixed date instead of the system-calculated default
And this exception applies only to this specific grant — it never becomes a new default term applied to any other user's grant, including on the same project

### AC-R6: Post-closure exception renewal
Given a project is CLOSED and a user needs continued access for commissioning/punch-list work
When the Super Admin approves that user's renewal request using the fixed-expiry override (AC-R5), citing the support reason in the Decision Note
Then the system allows this dated post-closure exception grant to be approved even though the project is closed
And the exception reason is recorded distinctly in the Decision Note / Audit Log

### AC-R7: Reject a renewal request
Given a Super Admin opens a pending request and clicks Reject
Then the request moves to Renewal History with status REJECTED, New Start/Expiry shown as "—"
And the underlying project grant remains in its prior (expired/unrenewed) state — no Start/Expiry field is modified by a rejection

### AC-R8: Renewal History is read-only
Given a Super Admin opens Renewal History
Then Approved/Rejected/Total counters are shown, matching the table contents exactly
And no action exists to reopen or change a completed (Approved or Rejected) entry — it is a permanent record

### AC-R9: Multiple requests, one user, one project, over time
Given a user's request on a given project grant was previously Rejected
When that same user later submits a new renewal request on the same (still-expired) grant
Then the new request is accepted into the Pending queue
And Renewal History retains both the prior Rejected entry and the new entry as separate rows for the same user/project

### AC-R10: Approval never widens scope, and is single-grant scoped
Given a Super Admin approves a renewal for a user who holds grants on multiple projects
Then only the specific grant reviewed is updated — every other grant for that same user (on this or another project) is completely unaffected
And the approved grant's permitted categories are identical before and after — only the dates changed

### AC-R11: Plant Owner exclusion is enforced end-to-end
Given a Plant Owner user holds Commercial & Technical and/or Technical Only grants
Then none of those grants ever appear in the Expiring/Expired counters or the Submitted queue, regardless of how old the grant is

### AC-R12: Renewal decisions are audited
Given a Super Admin approves or rejects a renewal request
Then an entry is created in the global Audit Log recording Changed By (the Super Admin), Affected User, Project, and before/after Details

### AC-R13: Only Super Admin can approve or reject
Given an Engineer account attempts to access the Access Renewals review actions
Then Engineer must not be able to Approve or Reject any renewal request (client-confirmed, Q5) — dev to confirm whether Engineer retains read/view access to the module or is excluded from it entirely, and whether this restriction also applies to the fixed-expiry/post-closure exception path specifically, since the deck's slide 41/47 wording named Engineer for that path

---

Acceptance Criteria — External / TPS Affiliate User (Requester)

### AC-U1: See expiring/expired access on Profile → Project Access
Given an External or TPS Affiliate user opens Profile → Project Access
Then each project grant row shows Project, Profile, Start, Expiry, and Access State
And a grant within 30 days of expiry is visually flagged "Expiring"; a lapsed grant shows "EXPIRED" — both states expose a Renew action on that row

### AC-U2: Submit a renewal request
Given an External or TPS Affiliate user clicks Renew on an expiring or expired project row
Then the form shows read-only current access info (project, current role/profile categories, expiry date)
And exposes exactly two editable, required fields: Requested Start and Reason — no profile/role/category selector is present anywhere on this form
When the user submits
Then the request appears in the Super Admin's Access Renewals → Submitted renewal requests queue
And the original grant remains in its prior state (e.g., still EXPIRED) — submitting a request does not restore access by itself

### AC-U3: Required fields on the request form
Given a user attempts to submit with Requested Start or Reason left blank
Then the form blocks submission and marks both fields as required with inline validation

### AC-U4: Submit renewal requests across multiple expired projects
Given a user holds expired or expiring grants on more than one project
Then the user can submit a separate renewal request for each expired/expiring project independently — one request per project, all valid simultaneously (client-confirmed, Q2)

### AC-U5: Track submitted requests on the Requests tab
Given a user has submitted one or more renewal requests
When they open Profile → Requests (new tab, confirmed required by client, Q3 — not yet present in the current build)
Then each submitted request is listed with Submitted On, Project, Request Status (Pending/Approved/Rejected), and an Outcome summary (e.g., "Awaiting TPS review", "Access renewed until 10 Jul 2027", "Support period completed")
And clicking into a specific request shows the original details the user filled in at submission time (Requested Start, Reason) — not just the current status (client-confirmed, Q3)

### AC-U6: Resubmit after rejection
Given a user's prior renewal request on a grant was Rejected
Then the user can submit a new renewal request on that same (still-expired) grant
And both the prior Rejected request and the new request appear as separate rows in their own Requests tab

### AC-U7: Access remains blocked until approval
Given a user has submitted a renewal request that is still Pending
When they attempt to access that project's content
Then access remains denied — only an Approve decision by Super Admin restores access

### AC-U8: Expired-access project stays visible in the Projects module
Given a user's project grant has expired
When they open the Projects module
Then the project must still appear in the list — not disappear entirely — shown as locked with an "Access Expired" label
And a Renew shortcut is available directly on that entry, taking the user to the same Renew request form as AC-U2, without requiring navigation via Profile → Project Access (client-confirmed, Q1 — current build incorrectly hides the project entirely; this is a defect to fix, not expected behavior)

---

Open Items for Development (from client Q&A, 2026-09-02)
1. Q1 defect: Projects module currently hides an expired-access project entirely instead of showing it locked with a Renew shortcut (see AC-U8). Needs fix + retest.
2. Q3 gap: Requests tab does not yet exist on the user's Profile (see AC-U5). Needs to be built, including the click-through to original submitted details.
3. Q5 follow-up: Engineer's role in Access Renewals needs clarification beyond "cannot approve" — confirm whether Engineer has any view access to the module, and whether the fixed-expiry/post-closure exception path (deck slides 41/47) is also Super-Admin-only or remains an Engineer-eligible exception (see AC-R13).
4. Still unconfirmed: whether a second request can be submitted for the SAME project grant while an earlier request on that same grant is still Pending (distinct from Q2, which confirms multiple DIFFERENT-project requests are fine). Current build shows no duplicate-request indicator on the Project Access row.
5. Still undocumented in any spec source: exact behavior of the "Review next request" (Access Renewals queue) and "View latest" (Renewal History) shortcut buttons — assumed to be queue-navigation conveniences pending explicit dev confirmation.

---

*Document created 2026-09-02 from `Access_Renewals_Module_TestCases.md`, `Access_Renewals_Module_ClientFeedback_Tracker.md`, `access_renewables_module_OverviewInShort.md`, and client Q&A (Q1–Q5, 2026-09-02). Share with development for implementation; update this story (not just the tracker) once Open Items 1–5 are resolved.*
