Access Management Module – LiveAccess Web (TPS Access Management UI Concept, Rev 28)

User Story
As a TPS Super Admin, I want to manage Plant Owner, External and TPS organisations, their users, and per-project access grants through a single Web administration console, so that every person's access to Documents, Drawings, Equipment Lists and Spare Parts is explicit, time-bound, auditable, and never inherited automatically from a company relationship.

Module Overview
This is the Web implementation of LiveAccess's access-control system. Mobile is referenced only where identity/access decisions must stay consistent with Web (same email/password/reset/Account Status, same Master Data entitlement, same project grants, same profile/role and release rules). Mobile subscription checkout, guest-search UI, and other Mobile-only screens are out of scope for Web.

Core sections in this story:
1. Organisation families (Plant Owner, External, TPS) and their access profiles/roles
2. Content classification (T1/T2/T3) and Global Search authorisation
3. The user–project grant model (three entry points, one shared record)
4. Account Status vs Project Grant Status
5. Access Renewals workflow
6. Project closure / offboarding / internal review workflow
7. Document revision release control

Key Principle
"A project relationship is not an access grant." An organisation being linked to a project (e.g., Alj2Mate Automation linked to AP01) only creates eligibility for that company to supply users — it grants no person any access. Access is only opened by a named individual user–project grant.

Effective access formula: Account Active + Master Data Entitlement, OR Active Project Grant + Profile/Role + Content Level + Released Revision — unless the TPS profile is globally scoped (Super Admin/Engineer).

---

Roles, Organisations & Access Summary (quick reference for testing)

ORGANISATION FAMILY: PLANT OWNER
- Description: The accountable plant organisation (the client/customer).
- Project Profile (per grant): Commercial & Technical, or Technical Only — selected individually on each user–project grant, can differ per project for the same user.
- Project Scope: Individually assigned per user.
- Master Data / Content Access: T2 Master Data automatically for all verified Plant Owner users; project content only through named grants filtered by that project's selected profile.
- Default grant term: Commercial & Technical continues indefinitely after project closure until revoked or account disabled. Technical Only defaults to 18 months or project closure, whichever first, unless TPS approves a dated exception.

ORGANISATION FAMILY: EXTERNAL
- Description: A delivery partner with one fixed organisation role, inherited by every user in that organisation: EPC, Automation, Installation, Workshop, or TPS Nominee.
- Special case — TPS Nominee: uses a single pre-created, locked system organisation record ("TPS Trusted Partner Network"). Not created via "Add External". Intended for trusted TPS partners; grants only selected non-sensitive T2 categories, never T3, never blanket access.
- Project Scope: Individually assigned per user.
- Master Data / Content Access: T1 Master Data by default; active project grants add released T2 project content permitted by the inherited organisation role (same category set across every project that user is assigned to).
- Default grant term: 18 months or project closure, unless TPS approves a dated post-closure exception (e.g., commissioning/punch-list support).

ORGANISATION FAMILY: TPS (internal)
- Description: TPS's own protected internal organisation. Every TPS user has one of three Access Profiles:
  - Super Admin — Project Scope: Global (all projects) from account creation. Content: T1–T3 (all tiers). Master Data authority: Full administration (only Super Admin can release a revision to T1/T2).
  - Engineer — Project Scope: Global from account creation. Content: T1–T3 (all tiers). Master Data authority: View-only.
  - Affiliate — Project Scope: Individually assigned; eligible in every project but access remains "Not Granted" until TPS explicitly grants it. Content: one profile-based T2 category set (e.g., "Affiliate • Designer"), applied uniformly across every assigned project. Never receives T3.
- Default grant term (Affiliate): 18 months or project closure by default; Engineer/Super Admin may approve a dated post-closure exception.

Content Tiers (apply to Documents, Drawings, Equipment Lists, Spare Parts)
- T1 — Public: Available to everyone. Mobile allows guest access; Web requires login. No project grant required.
- T2 — Project/Client: Authorised project content. Requires Master Data entitlement OR an active project grant to that specific project; must also be a released revision matching the applicable profile/role.
- T3 — TPS Internal: TPS-only. Only Super Admin and Engineer can see it. Never visible to External or Affiliate users, regardless of grant.

Global Search Composition
Search results = Master Data entitlement (T1 by default; T2 automatic for verified Plant Owners; T2 via active Mobile T2 Trial/Paid plan on Mobile only) + permitted content from every currently active project grant. Unauthorised content is never revealed (existence is hidden, not just blocked).

Account Status (controls login; global per person)
- Invitation Pending — account exists, first login/password change not completed.
- Active — login allowed; Global Search entitlement and active grants apply.
- Suspended — login temporarily blocked; grants remain stored but not effective.
- Disabled — login permanently blocked (global kill switch, immediate, no customer notification); account/grant history retained for audit.

Project Grant Status (controls one user–project relationship)
- Scheduled, Active, Expired, Revoked. "Expiring" is a calculated warning (e.g., within 30 days), not a stored status value.

---

Navigation / IA (Super Admin console)
- MANAGEMENT: Plant Owners (O), Externals (E), Projects (P)
- ACCESS MANAGEMENT: Users (U), Access Renewals (R)
- ADMIN: Audit Log (L)

---

Acceptance Criteria

### AC-1: Create a Plant Owner organisation
Given a Super Admin opens Plant Owners → "+ New Plant Owner"
When they complete the Basic Information tab (Company Name*, Status* default Active, Industry/Sector* from a controlled searchable list, Product Types Manufactured* as a controlled filtered multi-select, Other Product Types/Details as optional free text required only when "Other/Not Listed" is chosen) and the Address tab (Address Line 1/2, City, State/Region, Postal Code, Country)
Then they can "Save Plant Owner" (organisation only) or "Save & Add User" (chains into Add User)
And no project access is created by this action alone

### AC-2: Add a Plant Owner user
Given a Super Admin is on a Plant Owner's Users tab (or the global Users → Plant Owners tab) and clicks Add User
When they enter First Name*, Last Name*, Email*, Contact Number, and a Temporary Password* (must be changed on first login)
Then Organisation Group is locked to "Plant Owner" and Organisation is locked/selected to the specific company
And the created account has Account Status "Invitation Pending" and "T2 Master Data • No project access"
And the Plant Owner project profile (Commercial & Technical / Technical Only) is NOT set at account creation — it is selected later, per project grant

### AC-3: Plant Owner profile can differ per project
Given a Plant Owner user (e.g., Ben Lee) has grants on multiple projects
When the Super Admin views the user's Project Access tab
Then each row shows an independent Project Profile, Start, Expiry, and Access State (e.g., AP01 = Commercial & Technical / No expiry / ACTIVE; AP02 = Technical Only / dated expiry / ACTIVE; AP03 = Not Granted)
And changing the profile on one project must not affect any other project's grant

### AC-4: Grant Project Access to a Plant Owner user
Given a Super Admin opens "Grant Project Access" for a specific user
When they select Project*, Plant Owner Profile* (Commercial & Technical / Technical Only), and Start Date*
Then Calculated Expiry is derived automatically (e.g., Technical Only → 18 months from start) and displayed read-only
And clicking "Grant Project Access" creates one user–project grant record with Person, Organisation, and Access Profile all pre-fixed from context

### AC-5: Create an External organisation
Given a Super Admin opens Externals → "Add External"
When they enter Company Name* and select Organisation Role* (EPC, Automation, Installation, or Workshop) and Status*
Then the organisation is created with that fixed role inherited by every user added under it
And "TPS Nominee" is NOT selectable here — "TPS Trusted Partner Network" is a pre-created, locked system record

### AC-6: External user inherits the organisation role
Given a Super Admin adds a user under an External organisation (e.g., Alj2Mate Automation)
Then the new user's Organisation Role field shows "Automation • inherited" and cannot be edited per-user
And the account is created with "T1 Master Data • No project access"
And an active project grant later adds only the role-permitted T2 categories for that project — uniformly, the same category set applies across every project that user is granted

### AC-7: Add a TPS internal user
Given a Super Admin opens Users → TPS → Add User
When they select Access Profile* (Super Admin, Engineer, or Affiliate) and Job Function
Then selecting Super Admin or Engineer creates the account with Project Scope = Global immediately (no grant needed)
And selecting Affiliate creates the account as "eligible, not granted" in every project — Global Search shows T1 base only until a project grant is approved

### AC-8: TPS Nominee users
Given a Super Admin adds a user under Externals → TPS Trusted Partner Network
Then Organisation Group and Organisation are locked, Organisation Role shows "TPS Nominee"
And granted project access is limited to selected non-sensitive T2 categories only, never T3, never blanket client/TPS access

### AC-9: Three entry points update one shared grant record
Given access can be granted from (a) an Organisation's Users tab, (b) Access Management → Users → a person, or (c) a Project's Users & Access tab
When a grant is created or edited from any one of these three routes for the same user + project
Then the same underlying user–project grant record is updated (User, Project, Applicable Profile/Role, Start, Expiry Rule, Calculated Expiry, Grant Status) — no duplicate or conflicting records are created

### AC-10: Project creation wizard (3 steps)
Given a Super Admin uses "Create Project" from either the global Projects route (must select a Plant Owner) or a Plant Owner's contextual route (owner pre-filled and locked)
Then Step 1 captures Project Number (optional/auto), Project Name*, Plant Owner*, Stage*
And Step 2 lets them add zero or more External organisations, each assigned an Organisation Role, filtered to eligible organisations already registered with that role; each linked organisation can be removed before saving
And Step 3 lists every eligible person (Plant Owner users under the selected owner, External users under linked organisations, every active TPS Affiliate) with an initial Access State of "Not Granted," and allows granting/setting access inline before finishing
And "Create Project" only becomes available after Step 1's mandatory fields are valid

### AC-11: Global Search respects entitlement + grants only
Given a user has T1 Master Data only and no active project grants
When they run a Global Search
Then only T1-classified, publicly released content is returned
And when the same user is later granted active access to a project
Then subsequent searches additionally surface only the T2 content released for that project and permitted by the user's profile/role — nothing else, and unauthorised items are not revealed even as existence hints

### AC-12: Document revision default classification and release
Given a new document/drawing revision is created
Then its Revision Access defaults to "T3 — TPS Internal" for both the Main Document and all Supporting Files as one package
And only a Super Admin can change the revision level to T2 or T1 ("release" it), with the decision recorded in the Audit Log
And a released revision cannot be edited in place — any change requires creating a new revision, which itself defaults back to T3 until separately released (e.g., Rev4 stays released while new Rev5 stays T3 until explicitly released)

### AC-13: Account Status controls login independent of grants
Given a user's Account Status is changed to Suspended or Disabled
Then the user cannot sign in to Web or Mobile
And all of that user's project grants remain stored in the system but are not effective while suspended/disabled
And Disabled specifically acts as an immediate, silent kill switch (no customer-facing notification) and account/grant history is retained for audit

### AC-14: User submits a project access renewal request
Given a user's project grant is expired or approaching expiry
When they submit a renewal request with Requested Start* and Reason* from that specific project grant
Then the request appears in Access Renewals → "Submitted renewal requests" queue for TPS review
And the existing profile/role on that grant is preserved unchanged — the request only asks for more time
And submitting the request does NOT restore access by itself

### AC-15: TPS reviews a renewal request
Given a Super Admin/Engineer opens a pending renewal request
When they set Renewal Start* and a Decision Note*, then click "Approve Renewal" or "Reject"
Then an approval calculates and stores a new Expiry automatically, moves the request out of the pending queue into Renewal History, and does not widen the grant's access scope beyond what it already had
And a rejection also moves to Renewal History with no start/expiry set

### AC-16: Access Renewals dashboard separates queue from monitoring
Given a Super Admin opens Access Renewals
Then "Pending" shows only user-submitted renewal requests awaiting review
And "Expiring in 30 days" and "Expired today" are informational monitoring counts only — they do not themselves create queue entries requiring action

### AC-17: Project closure triggers a review, not a blanket lockout
Given a Super Admin closes/completes a project
Then Commercial & Technical Plant Owner grants on that project continue unaffected until explicitly revoked or the account is disabled
And Technical Only, External, Nominee, and Affiliate grants on that project end automatically at closure by default
And the Super Admin/Engineer can use "Extend Access" on a closed project to set a fixed expiry + reason (e.g., punch-list/support work) as a dated exception
And the closure outcome, any exceptions granted, Changed By, and timestamp are recorded in the Audit Log

### AC-18: Internal Access Reviews / offboarding signals
Given the Access Reviews screen surfaces accounts by signal (e.g., "No sign-in for 120 days," "Email delivery failed," "Invitation pending 30+ days")
When a Super Admin reviews an account
Then they can Suspend or Disable it directly from that queue
And this is a purely internal-facing screen — it does not notify the affected external customer

### AC-19: Audit Log captures every account and grant change
Given any account status change, grant creation/edit, profile change, or renewal decision occurs
Then an Audit entry is recorded with Date/Time, Changed By (a named TPS user or "System"), Action, Affected User, Project (if applicable), and before/after Details
And each organisation's own Audit tab is scoped to that organisation's events, while the global Audit Log (under ADMIN) retains all system-wide events
And audit records can be exported ("Export Audit")

### AC-20: Mandatory field validation across Add User / Add Org forms
Given any Add Plant Owner / Add External / Add TPS User / New Plant Owner / Add External Organisation form
When required fields (marked *) are left empty and the user attempts to submit
Then the system should block submission and show inline validation on each missing mandatory field

---

Business Rules

BR-1: An organisation link (Plant Owner registered, External linked to a project, TPS account created) never grants project access by itself — access requires a separate, named user–project grant.
BR-2: Plant Owner users automatically receive T2 Master Data; External and Affiliate users automatically receive T1 Master Data only.
BR-3: Plant Owner Project Profile (Commercial & Technical / Technical Only) is selected independently on every user–project grant and may differ across projects for the same user.
BR-4: External organisation role (EPC, Automation, Installation, Workshop, TPS Nominee) is fixed at the organisation level and inherited uniformly by every user in that organisation, applied identically across every project that user is granted.
BR-5: TPS Nominee always maps to the single pre-created, locked "TPS Trusted Partner Network" record and is never created via the standard Add External flow.
BR-6: TPS Super Admin and Engineer receive Global project scope automatically at account creation; TPS Affiliate is eligible in every project but starts "Not Granted" and requires an explicit per-project grant.
BR-7: T3 content is never visible to External or Affiliate users under any circumstance.
BR-8: A new/edited document revision always defaults to T3 — TPS Internal; only Super Admin can release it to T2 or T1, and the release decision is audited.
BR-9: A released revision is locked from in-place edits; any change requires a new revision, which itself starts at T3 again.
BR-10: Account Status (Invitation Pending / Active / Suspended / Disabled) is evaluated independently of Project Grant Status (Scheduled / Active / Expired / Revoked); effective access requires both Account Active and Grant Active, except for globally-scoped TPS profiles.
BR-11 (updated per client confirmation, Aug 10 comment thread — see Access_Management_Module_ClientFeedback_Tracker.md item 7a): ALL Plant Owner grants (both Commercial & Technical and Technical Only) survive project closure indefinitely, with no automatic expiry, until revoked or the account is disabled. The 18-months-or-closure default expiry applies only to External users' grants, not Plant Owner. (Superseded the earlier reading that Technical Only Plant Owner grants also expired at 18 months/closure — the client explicitly corrected this: "Any user under Plant owner will not have any access expiry.") Open risk flagged by TPS in the same thread, not yet resolved: since Plant Owner access never expires automatically, an employee who leaves their company retains login access indefinitely unless someone manually revokes it — a corporate-domain-restriction idea was proposed but not finalized.
BR-12: Disabling an account is an immediate, global, silent (no customer notification) block on all login and all stored grants across Web and Mobile; the account and its history are retained for audit, not deleted.
BR-13: A renewal request preserves the existing profile/role of the grant — TPS reviews only the requested time extension, never a scope change, in that workflow.
BR-14: Global Search and AI must apply the same authorisation checks (Master Data entitlement + active grants + content tier + release + profile/role) as direct file access — unauthorised content must never be revealed, including its existence.
BR-15: Every account/grant/renewal/closure change must be recorded in the Audit Log with Changed By, timestamp, and before/after values.

---

Technical Notes
- Use Playwright for test automation across Chrome and Firefox.
- This story covers Web implementation only; where Mobile behavior is referenced (T1 guest search, Mobile T2 Trial/Paid), test only that Web produces the equivalent authorization decision — do not test Mobile screens.
- Test all three grant entry points (Organisation → Users, Users → person, Project → Users & Access) independently and verify they converge on identical stored grant state.
- Test tier-crossing scenarios explicitly: External/Affiliate users must never see T3 content in Search or direct navigation, even via a shared/forwarded link.
- Validate calculated-expiry logic per profile/role default term (Commercial & Technical = no default expiry until revoked/disabled; Technical Only/External/Nominee/Affiliate = 18 months or closure).
- Validate that Suspended/Disabled accounts are rejected at login before any grant evaluation occurs.

Definition of Done
- All acceptance criteria have test cases, including negative/edge cases (e.g., attempting to grant T3 to an Affiliate, attempting login while Suspended, attempting to edit a released revision in place).
- Manual exploratory testing completed across all three organisation families and all TPS access profiles.
- Automated test scripts created and passing.
- Test results documented; bugs logged for any failures.
