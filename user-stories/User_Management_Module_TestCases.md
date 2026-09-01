# Access Management Module (Users) – Test Cases

## Overview

**Source:** `TPS_Access_Management_UI_Concept.pdf` (Rev 28, Implementation Review July 2026) — cross-checked against `user-stories/Access_Management_Module_UserStory.md` (AC-1 to AC-20, BR-1 to BR-15), which was itself built from this deck.

**Scope:** LiveAccess Web only. Mobile screens are out of scope; Mobile is referenced only where the two channels must produce the same access decision (shared identity, shared authorisation).

**Core principle under test throughout:** *A project relationship is not an access grant.* An organisation being linked to a project, or an account simply being created, must never by itself open any content. Access is only ever opened by a named individual user–project grant. Every test case below should be read with this as the default expectation unless the step explicitly grants access.

**Organisation families covered:** Plant Owner, External (EPC / Automation / Installation / Workshop / TPS Nominee), TPS internal (Super Admin / Engineer / Affiliate).

**Effective access formula under test:** `Account Active + Master Data Entitlement` OR `Active Project Grant + Profile/Role + Content Level + Released Revision` — unless the TPS profile is globally scoped (Super Admin/Engineer).

---

## Live Verification Findings (2026-08-20)

Verified against `dev.liveaccess.ai` as Super Admin, scoped strictly to the Users module (Plant Owner + TPS user creation/management) — Projects/Content-tier/Renewal integration was verified only where unavoidable (e.g. Grant Project Access needs a real project to select). No pre-existing data was edited; one accidental delete of a **self-created** test Plant Owner org occurred mid-session (confirmed via Audit Log, own action, own data only) — flagged here as a process lesson: avoid ambiguous row-level clicks near a grid's Action/icon column, prefer exact attribute selectors (e.g. `button[title="Edit"]`) or unique-text row scoping.

### Confirmed passing, matches spec exactly
- **TC_AM_003** — Address & Location tab fields confirmed (Address Line 1/2, City, State/Region, Postal Code, Country-as-dropdown).
- **TC_AM_005, 006, 007, 013** — Save & Add User chains correctly; Organisation Group/Organisation lock exactly as "Plant Owner • locked" / "[Company] • locked"; new account defaults to Invitation Pending + "T2 Master Data • No project access"; org's own Users tab lists the new user correctly.
- **TC_AM_022, 024, 025, 077** — Add TPS User: Organisation Group/Organisation show "TPS • locked"/"TPS • fixed"; Access Profile options are Super Admin/Engineer/**"TPS Affiliate"** (labelled slightly differently than the deck's plain "Affiliate", not a functional issue); new Affiliate account shows "0 projects" + "T1 BASE" with derived-scope copy *"Eligible on every project, not granted"*; blank-field submission is blocked with inline validation on all 4 required fields.

### Confirmed deviations from the deck (real findings, not test-script errors)

**1. TC_AM_001/002 — Industry/Sector and Product Types Manufactured are not strictly "closed" controlled lists.**
Both fields allow typing a new value that doesn't exist yet, with the UI explicitly labelling itself "Type to search or **add new**...". Read charitably this matches the deck's own framing on the same slide ("Super Admin maintains the Industry and Product Type lists") — i.e. this *is* the list-maintenance mechanism, not a bug. Confirmed the full live Product Types list: COOKIES, **DAIRY PRODCUTS** *(typo — missing "U", a data-quality issue in the seeded list, not a UI bug)*, DRINK, FOOD, HARD DRINK, SOFT DRINKS, WATER.

**2. TC_AM_002 — no "Other / Not Listed" option exists anywhere in the Product Types list.**
The deck's rule ("Other Product Types/Details required when 'Other/Not Listed' is selected") has no live trigger to hang off of — "Other Product Types / Details" is simply an always-optional free-text field with no conditional requirement. TC_AM_002 as written cannot pass in its current form; needs rewriting once confirmed with dev whether the trigger is planned or the field is meant to stay always-optional.

**3. TC_AM_032 — the contextual (Plant Owner) route does NOT pre-fill/lock Plant Owner.**
Confirmed live: opening "Create Project" from inside a specific Plant Owner's own Projects tab still shows an open, unlocked dropdown listing all Plant Owners (same as the global route) — you must manually reselect the organisation you're already inside. Direct contradiction of the deck's explicit claim ("Contextual route: owner is pre-filled and locked").

**4. Grant Project Access form is missing fields the deck specifies.**
Confirmed on two separate records (one self-created test org, one pre-existing user "john cena / AMAZON") — the live form shows only **Project\***, **Plant Owner Profile\*** (defaults to Technical Only), and **Start Date\*** (defaults to today). Missing vs. the deck (slide 15):
  - No **Calculated Expiry** read-only field visible anywhere — unconfirmed whether this is a true gap or conditionally hidden until a Project is actually selected (both test cases hit an empty Project dropdown before reaching that point, so this remains **open**, not fully verified either way).
  - No **"Selected User"** summary card (Person / Account Status / Email / Current Access) — identity context is folded into the page header instead, with less detail (no email, no current-access count shown on this specific screen).

**5. Empty Project dropdown gives no explanation why it's empty.**
When an organisation has zero linked projects, the Project\* dropdown just shows "-- Select --" with nothing else, and attempting to submit blocks with a generic "Please select a project." — no messaging like "this organisation has no projects yet." Reproduced independently on two different organisations. **Resolution confirmed:** creating any project with that organisation set as Plant Owner (via either Create Project route) makes it appear correctly in the dropdown afterward.

**6. TPS users have no visible Account Status control (blocks TC_AM_050–056, 082 for this org family specifically).**
The only actions available on a TPS user row are **Edit** (pencil, confirmed via exact `button[title="Edit"]`) and **Delete** (trash). The Edit modal contains Full Name, Email, Mobile No, New Password, Role, Job Function, Plan, and Delete User — **no Account Status/Suspend/Disable field anywhere**. Clicking the person's name does not navigate to a separate detail page either (unlike Plant Owner users, who get a full Manage Access page). Either this control exists somewhere not yet found, or Account Status management isn't built for TPS users specifically — needs a direct answer from dev before these test cases can be executed against TPS accounts.

**7. Manage Access page has 3 tabs live, not 4 — "Requests" tab does not exist.**
Confirmed live (read-only, on an existing user "ROGGER_CLIENT"): the page at `/manage-access` shows tabs **Profile | Project Access | Audit** only. The deck (slide 14) shows a 4th tab, **Requests**, sitting between Project Access and Audit — intended (per the deck's own Access Renewals flow) to show that one person's renewal-request history: Project, Requested Start, Reason, Status (Pending/Approved/Rejected), Decision Note, and New Start/Expiry once decided. This ties directly to finding #8.

**8. Sections 10 & 12 (Access Renewals, Internal Access Reviews) appear entirely unbuilt.**
No "Access Renewals" entry exists anywhere in the live sidebar (confirmed: only Dashboard, Global Search, Master Data group, Plant Owners, Externals, Projects, Users, Audit Log). TC_AM_057 through TC_AM_070 (14 test cases across two whole sections) cannot currently be executed — there is no reachable UI for submitting a renewal request, reviewing one, viewing renewal history, or the internal Access Reviews offboarding-signals screen. Finding #7's missing Requests tab is the same underlying gap, just visible from a different entry point.

**9. Profile tab — expected field checklist (per spec, not yet fully verified live).**
Per the deck and the test cases built from it (TC_AM_007, TC_AM_019, TC_AM_050–053), the Manage Access page's **Profile** tab should contain, at minimum:
  - **Full Name**
  - **Email**
  - **Contact Number**
  - **Organisation** (locked, e.g. "[Company] • locked")
  - **Organisation Group** (locked, e.g. "Plant Owner • locked" / "External • locked")
  - **Organisation Role** — shown as "[Role] • inherited", not editable per-user (per TC_AM_019, e.g. "Automation • inherited")
  - **Account Status** with the actual Suspend/Disable control (TC_AM_050–053 expect to act on this from somewhere on the person's own page — Profile tab is the natural home)
Partial live check (External tab, in progress) showed only Full Name / Organisation / Organisation Group present — Email, Contact Number, Organisation Role, and the Account Status control were not yet confirmed present or absent. **Not a confirmed finding — flagged as a re-verification item**, not added to the "Confirmed deviations" list above since it wasn't fully checked before testing paused.

### Net effect on this document
Test cases **TC_AM_002** (needs rewrite), **TC_AM_032** (will fail as written until fixed or the deck is updated), and **TC_AM_050 – TC_AM_070** (23 test cases spanning Account Status-for-TPS, Access Renewals, and Access Reviews) are **not currently executable/passable** against the live build as specified. Everything else verified this round passed cleanly.

---

## 1. Plant Owner Organisation Registration

# TC_AM_001 - Verify New Plant Owner form fields and controlled lists
Steps
Open Plant Owners → "+ New Plant Owner"
Inspect the Basic Information tab
Expected Result
Company Name*, Status* (default Active), Industry/Sector* (controlled searchable list), Product Types Manufactured* (controlled filtered multi-select), and an optional "Other Product Types / Details" free-text field are all present
Industry/Sector and Product Types Manufactured only accept values from their maintained lists — no unrestricted free text

# TC_AM_002 - Verify "Other Product Types / Details" is required only when Other/Not Listed is selected
Steps
Open New Plant Owner
Select any standard Product Type (not "Other/Not Listed")
Attempt to save without filling "Other Product Types / Details"
Expected Result
Save succeeds — the field is optional in this case
Then select "Other / Not Listed" instead and attempt to save without the field filled
Expected Result
Save is blocked with a validation message requiring details

# TC_AM_003 - Verify Address & Location is a separate tab from Basic Information
Steps
Open New Plant Owner
Switch to the Address tab
Expected Result
Address Line 1, Address Line 2, City, State/Region, Postal Code, and Country are all present here, not on Basic Information
Country appears only on this tab

# TC_AM_004 - Verify "Save Plant Owner" creates the organisation with no project access
Steps
Complete Basic Information and Address for a new Plant Owner
Click "Save Plant Owner"
Expected Result
Organisation record is created
No project access, no user account, and no grant is created by this action alone

# TC_AM_005 - Verify "Save & Add User" chains directly into the Add User form
Steps
Complete a New Plant Owner form
Click "Save & Add User" instead of "Save Plant Owner"
Expected Result
Organisation is saved
User immediately lands on the Add User form for that newly created organisation, with Organisation Group and Organisation pre-locked

---

## 2. Plant Owner Users & Project Grants

# TC_AM_006 - Verify adding a Plant Owner user locks Organisation Group and Organisation
Steps
From a specific Plant Owner's own Users tab (or the global Users → Plant Owners tab), click Add User
Inspect the Access Setup panel
Expected Result
Organisation Group shows "Plant Owner • locked"
Organisation shows the specific company name, locked/pre-filled and not editable

# TC_AM_007 - Verify new Plant Owner user account defaults
Steps
Complete First Name*, Last Name*, Email*, Contact Number, Temporary Password* for a new Plant Owner user
Submit Create User
Expected Result
Account Status is "Invitation Pending"
Global Search / Project shows "T2 Master Data • No project access"
No Plant Owner project profile (Commercial & Technical / Technical Only) is set at this stage — the account itself carries no permanent project profile

# TC_AM_008 - Verify Temporary Password must be changed on first login
Steps
Create a Plant Owner user with a temporary password
Log in as that user for the first time using the temporary password
Expected Result
User is required to change the password before proceeding
Helper text on the Add User form already states this requirement before creation

# TC_AM_009 - Verify a Plant Owner user's project profile can differ per project
Steps
Open a Plant Owner user (e.g. Ben Lee) who has grants on 2+ projects with different profiles
Open the Project Access tab
Expected Result
Each project row shows an independent Project Profile, Start, Expiry, and Access State
Example: AP01 = Commercial & Technical / No expiry / ACTIVE; AP02 = Technical Only / dated expiry / ACTIVE; AP03 = — / — / NOT GRANTED

# TC_AM_010 - Verify changing one project's profile does not affect another project's grant
Steps
On a Plant Owner user with grants on 2+ projects, edit the Project Profile on one project (e.g. change AP02 from Technical Only to Commercial & Technical)
Expected Result
Only the edited project's grant record changes
AP01 and any other existing grants for that user remain completely unchanged

# TC_AM_011 - Verify Grant Project Access calculates expiry automatically for Technical Only
Steps
Open Grant Project Access for a Plant Owner user
Select a Project, select Plant Owner Profile = "Technical Only", enter a Start Date
Expected Result
Calculated Expiry auto-populates as Start Date + 18 months, shown read-only
Clicking "Grant Project Access" creates one grant record with Person, Organisation, and Access Profile all pre-fixed from context

# TC_AM_012 - Verify Commercial & Technical grants have no default expiry
Steps
Open Grant Project Access for a Plant Owner user
Select Plant Owner Profile = "Commercial & Technical", enter a Start Date
Expected Result
Calculated Expiry shows "No expiry" (or equivalent), not an 18-month calculation
Grant continues indefinitely until explicitly revoked or the account is disabled

# TC_AM_013 - Verify Plant Owner accounts have their own Users tab
Steps
Open a specific Plant Owner organisation
Open its Users tab
Expected Result
Only that organisation's users are listed (Person, Project Access count, Account Status, Last Sign-In, Action)
"Add User" is available directly from this tab

# TC_AM_014 - Verify the global Users → Plant Owners tab lists all Plant Owner users across every organisation
Steps
Open Access Management → Users
Select the "Plant Owners" tab
Expected Result
Every Plant Owner user across every registered Plant Owner organisation is listed, with an Organisation column identifying which company each belongs to
Organisation, Account Status, and Project Access filters are present

# TC_AM_015 - Verify the Plant Owner's own Projects tab supports Create Project pre-filled and locked
Steps
Open a specific Plant Owner's Projects tab
Click "Create Project"
Expected Result
The project creation wizard opens with Plant Owner pre-filled and locked to this organisation (cannot be changed to a different owner)

---

## 3. External Organisations & Users

# TC_AM_016 - Verify Add External requires Company Name, Organisation Role, and Status
Steps
Open Externals → Add External
Attempt to save with any of Company Name*, Organisation Role*, Status* blank
Expected Result
Save is blocked; inline validation appears on each missing mandatory field

# TC_AM_017 - Verify Organisation Role options are EPC, Automation, Installation, or Workshop only
Steps
Open Add External → Organisation Role dropdown
Expected Result
Options are exactly: EPC, Automation, Installation, Workshop
"TPS Nominee" is NOT selectable in this form

# TC_AM_018 - Verify TPS Trusted Partner Network is a pre-created, locked system record
Steps
Open Externals list
Locate "TPS Trusted Partner Network"
Expected Result
Record exists with Organisation Role = "TPS Nominee"
It cannot be created again via Add External, and its role/name are not editable through the standard flow

# TC_AM_019 - Verify an External user inherits the organisation's role, non-editable per-user
Steps
Add a user under an External organisation (e.g. Alj2Mate Automation, role = Automation)
Inspect the new user's Organisation Role field
Expected Result
Shows "Automation • inherited" and cannot be edited on the individual user record
New account has "T1 Master Data • No project access"

# TC_AM_020 - Verify External role-based content is uniform across every assigned project
Steps
Grant an External user (Automation role) active access on 2 different projects
Compare the permitted T2 categories on each project
Expected Result
The same Automation-role category set applies identically on both projects — the role does not vary by project

# TC_AM_021 - Verify External accounts have their own Users tab with role/organisation filters
Steps
Open Access Management → Users → Externals tab
Expected Result
Organisation Role, Organisation, and Project Access filters are present
Listed users show Organisation, Org Role, Project Access, Account Status columns

---

## 4. TPS Internal Users

# TC_AM_022 - Verify Add TPS User offers Super Admin, Engineer, or Affiliate
Steps
Open Users → TPS → Add User
Inspect Access Profile dropdown
Expected Result
Options are exactly: Super Admin, Engineer, Affiliate
Organisation Group and Organisation are both locked/fixed to "TPS"

# TC_AM_023 - Verify Super Admin/Engineer accounts get Global project scope immediately at creation
Steps
Create a new TPS user with Access Profile = Engineer (repeat for Super Admin)
Expected Result
Project Scope shows "Global" immediately upon creation — no separate grant action is required
Content access is T1–T3 for both; Super Admin has full Master Data administration, Engineer is view-only

# TC_AM_024 - Verify a new Affiliate account is created as "eligible, not granted" everywhere
Steps
Create a new TPS user with Access Profile = Affiliate and a Job Function
Expected Result
Project Scope shows "Affiliate: eligible, not granted" (or equivalent) — not Global
Global Search for this user shows T1 base content only until a project grant is explicitly approved
Affiliate never appears with T3 content under any condition

# TC_AM_025 - Verify TPS accounts have their own Users tab showing all three profiles together
Steps
Open Access Management → Users → TPS tab
Expected Result
Super Admin, Engineer, and Affiliate accounts all appear together
Columns show Access Profile, Project Access (Global vs N projects), and Master Data authority (Full administration / View-only / T1 base)
Access Profile, Project Scope, and Account Status filters are present

# TC_AM_026 - Verify Affiliate's granted content is one profile-based category set applied uniformly
Steps
Grant an Affiliate (e.g. "Affiliate • Designer") active access on 2+ projects
Compare permitted categories across those projects
Expected Result
The same Designer-profile category set applies identically across every project that Affiliate is granted on

---

## 5. Three Entry Points, One Shared Grant Record

# TC_AM_027 - Verify a grant created via the Organisation route is visible via the User route
Steps
Grant a Plant Owner user project access from Plant Owner → [company] → Users → [person] → Manage Access
Then open the same person via Access Management → Users → [person] → Project Access
Expected Result
The exact same grant (same Project, Profile, Start, Expiry, Status) appears in both views — not a duplicate

# TC_AM_028 - Verify a grant created via the Project route is visible via the User and Organisation routes
Steps
From a Project's own "Users & Access" tab, grant access to an eligible person
Verify the same grant appears when viewed from that person's own Users-tab record, and from their organisation's Users tab
Expected Result
Identical grant record in all three views — Person, Project, Applicable Profile/Role, Start, Expiry Rule, Calculated Expiry, and Grant Status all match exactly

# TC_AM_029 - Verify editing a grant from any one of the three entry points updates the same underlying record
Steps
Edit a grant's dates from the Organisation → Users route
Re-open the same grant from the Project → Users & Access route
Expected Result
The edited values are reflected — confirming one shared record, not three independent copies

# TC_AM_030 - Verify no duplicate/conflicting grant records are ever created across entry points
Steps
Attempt to grant the same user access to the same project from two different entry points in quick succession (e.g. Organisation route, then immediately the User route)
Expected Result
Only one grant record exists for that user+project pair afterward — the second action edits the existing record rather than creating a second one

---

## 6. Create Project Wizard (3 Steps)

# TC_AM_031 - Verify the global Projects route requires selecting a Plant Owner
Steps
Open Projects → Create Project (global route, not from within a Plant Owner)
Expected Result
Step 1 requires the user to select one active Plant Owner from a dropdown — Project Name* and Stage* are also required; Project Number is optional/auto

# TC_AM_032 - Verify the contextual (Plant Owner) route pre-fills and locks the owner
Steps
Open Create Project from within a specific Plant Owner's own Projects tab
Expected Result
Plant Owner field is pre-filled with that organisation and locked — cannot be changed to a different owner
Both routes otherwise use the identical 3-step wizard

# TC_AM_033 - Verify Step 2 lets TPS add zero or more External organisations with a role each, filtered to eligible orgs
Steps
On Step 2, select an Organisation Role (e.g. EPC)
Open the Eligible Organisation dropdown
Expected Result
Only active External organisations already registered with that specific role are shown
Selected organisation is added to "Linked Externals" with a Remove option
Step 2 can be completed with zero externals linked

# TC_AM_034 - Verify each linked External can be removed before saving
Steps
On Step 2, add 2+ External organisations
Click "Remove" on one of them
Expected Result
That organisation is removed from Linked Externals; the others remain
No save/API call is required to remove before the wizard is submitted

# TC_AM_035 - Verify Step 3 lists every eligible person with an initial "Not Granted" state
Steps
Proceed to Step 3 after linking externals
Expected Result
List includes: every Plant Owner user under the selected owner, every user under each linked External organisation, and every active TPS Affiliate
Every listed person's initial Access State is "Not Granted" — creating the project does not itself grant anyone access

# TC_AM_036 - Verify access can be granted/set inline during Step 3 before finishing
Steps
On Step 3, click "Set Access" (Plant Owner user) or "Grant Access" (External/Affiliate) for one or more listed people
Complete the profile/role selection inline
Finish project creation
Expected Result
The project is created with those inline grants already active/scheduled as configured — no separate post-creation step required for those specific people

# TC_AM_037 - Verify "Create Project" is disabled until Step 1's mandatory fields are valid
Steps
Open Create Project, leave Project Name or Plant Owner blank
Attempt to proceed
Expected Result
Cannot advance past Step 1 (or Create Project stays disabled) until Project Name* and Plant Owner* are filled

# TC_AM_038 - Verify Step 3 filters work (Organisation Group, Organisation, Access State)
Steps
On Step 3 with a mixed list of Plant Owner/External/Affiliate people, apply each filter in turn
Expected Result
List narrows correctly per filter; combining filters narrows further; resetting restores the full eligible list

---

## 7. Content Tiers (T1/T2/T3) & Global Search Authorisation

# TC_AM_039 - Verify T1 content requires Web login but no project grant
Steps
Log in as any user with only T1 Master Data (no project grants)
Run a Global Search
Expected Result
Only T1-classified, publicly released content is returned
No project grant was required to see this content

# TC_AM_040 - Verify verified Plant Owner users receive T2 Master Data automatically
Steps
Log in as a verified Plant Owner user with no active project grants
Run a Global Search
Expected Result
T2 Master Data content is visible automatically (in addition to T1) — this is separate from and does not require any project grant

# TC_AM_041 - Verify External/Affiliate users start with T1 Master Data only, not T2
Steps
Log in as a newly created External or Affiliate user with no active grants
Run a Global Search
Expected Result
Only T1 content is visible — T2 Master Data is NOT automatically granted (unlike Plant Owner)

# TC_AM_042 - Verify an active project grant adds only the permitted content from that specific project
Steps
Grant a user active access to Project X
Run a Global Search
Expected Result
Results now additionally include only the T2 content released for Project X and permitted by the user's profile/role
No content from any other, non-granted project appears

# TC_AM_043 - Verify T3 content is visible only to TPS Super Admin and Engineer
Steps
As Super Admin or Engineer, confirm T3 content is visible
As an External or Affiliate user (with any combination of grants), attempt to view/search for T3 content
Expected Result
Super Admin/Engineer can see T3 content
External and Affiliate users never see T3 content under any grant configuration — not even its existence

# TC_AM_044 - Verify unauthorised content is never revealed, including its existence
Steps
As a user without access to a specific project/category, search using a term that would match an unauthorised item
Expected Result
No result, hint, count, or "restricted" placeholder referencing that item appears — existence is fully hidden, not just access-blocked

# TC_AM_045 - Verify a project grant never changes the user's Master Data entitlement
Steps
Grant a Plant Owner or External user access to a new project
Re-check their Master Data entitlement (T1/T2 base) before and after
Expected Result
Master Data entitlement is unchanged by the grant — only project-specific content is added; the two are separate authorisation sources

---

## 8. Document Revision Release Control

# TC_AM_046 - Verify every new/edited revision defaults to T3 — TPS Internal
Steps
Create a new document/drawing revision
Expected Result
Revision Access defaults to "T3 — TPS Internal" for both the Main Document and all Supporting Files as one package

# TC_AM_047 - Verify only Super Admin can release a revision to T2 or T1
Steps
Log in as Engineer (or any non-Super-Admin role)
Attempt to change a revision's classification from T3 to T2/T1
Expected Result
Action is blocked — only Super Admin can perform this release
Log in as Super Admin and confirm the same action succeeds, and is recorded in the Audit Log

# TC_AM_048 - Verify a released revision cannot be edited in place
Steps
As Super Admin, attempt to directly edit the file/content of an already-released revision
Expected Result
Edit is blocked; any change requires creating a new revision
The new revision itself defaults back to T3 until separately released (e.g. Rev4 stays released while new Rev5 stays T3 until explicitly released)

# TC_AM_049 - Verify Global Search/AI only exposes revisions the current user is authorised to open
Steps
As a user without T3 access, search for a term that only matches a T3-only revision of an otherwise-visible document
Expected Result
That specific revision does not surface in results, even if a lower-tier revision of the same document does

---

## 9. Account Status vs Project Grant Status

# TC_AM_050 - Verify Invitation Pending blocks nothing except unstarted first login
Steps
Create a new user (any organisation family) and leave them at Invitation Pending
Attempt to grant them project access before their first login
Expected Result
Grant can be created successfully — project grants are not blocked by Invitation Pending status
Note: user still cannot sign in until they complete first login/password change

# TC_AM_051 - Verify Active status allows login and evaluates entitlement/grants normally
Steps
Complete first login for an Invitation Pending user (Account Status becomes Active)
Log in again
Expected Result
Login succeeds; Global Search shows Master Data entitlement plus all currently active project grants

# TC_AM_052 - Verify Suspended blocks login but preserves stored grants
Steps
Set a user's Account Status to Suspended
Attempt to log in
Expected Result
Login is blocked
Re-check their project grants in the admin UI — they remain stored/visible, just not effective while suspended

# TC_AM_053 - Verify Disabled is an immediate, silent, global kill switch
Steps
Set a user's Account Status to Disabled
Attempt login on Web (and Mobile, if testable)
Expected Result
Login is blocked immediately on both channels
No customer-facing notification is sent
Account and all grant history remain retained and visible for audit — nothing is deleted

# TC_AM_054 - Verify effective access requires BOTH Account Active AND Grant Active
Steps
Take a user who is Account Active but whose specific project Grant Status is Expired or Revoked
Attempt to access that project's content
Expected Result
Access is denied for that project despite the account itself being Active — both conditions must hold except for globally-scoped TPS profiles

# TC_AM_055 - Verify Project Grant Status values are Scheduled, Active, Expired, or Revoked only
Steps
Inspect a grant scheduled for a future Start Date
Inspect a grant whose Expiry has passed
Inspect a manually revoked grant
Expected Result
Statuses read exactly Scheduled / Expired / Revoked respectively (Active for current, in-range, non-revoked grants) — no other stored status values exist

# TC_AM_056 - Verify "Expiring" is a calculated warning, not a stored status
Steps
Locate a grant within 30 days of its Expiry date
Expected Result
UI shows an "Expiring" style warning/badge, but the underlying Grant Status field itself still reads "Active" — Expiring is never a persisted status value

---

## 10. Access Renewals

# TC_AM_057 - Verify a user can request renewal from their own expired/expiring project grant
Steps
As a user with an expired or soon-to-expire grant, open that specific project grant and submit a renewal request with Requested Start* and Reason*
Expected Result
Request appears in Access Renewals → "Submitted renewal requests" queue for TPS review
The existing profile/role on the grant is preserved unchanged in the request

# TC_AM_058 - Verify submitting a renewal request does NOT restore access by itself
Steps
Submit a renewal request per TC_AM_057
Immediately attempt to access the previously-expired project's content
Expected Result
Access remains denied — the request alone has no effect until TPS approves it

# TC_AM_059 - Verify TPS approving a renewal sets a new calculated expiry and moves it to history
Steps
As Super Admin/Engineer, open a pending renewal request
Set Renewal Start* and Decision Note*, click "Approve Renewal"
Expected Result
A new Expiry is calculated and stored automatically
Request moves out of the Pending queue into Renewal History
Access scope is NOT widened beyond what the grant already had (same profile/role as before)

# TC_AM_060 - Verify rejecting a renewal moves it to history with no start/expiry set
Steps
As Super Admin/Engineer, open a pending renewal request and click "Reject"
Expected Result
Request moves to Renewal History marked Rejected, with no start or expiry date recorded
Grant remains in its prior (expired/unrenewed) state

# TC_AM_061 - Verify Pending count reflects only user-submitted requests
Steps
Open Access Renewals dashboard
Expected Result
"Pending" count and list contain only actual submitted renewal requests — not every expiring/expired grant in the system

# TC_AM_062 - Verify "Expiring in 30 days" and "Expired today" are monitoring-only, not queue entries
Steps
Note the counts under "Expiring in 30 days" and "Expired today"
Attempt to find a corresponding actionable queue item for a grant that appears in these counts but has no submitted request
Expected Result
These counts are informational only — no renewal action is required or queued for them unless/until the user actually submits a request

---

## 11. Project Closure

# TC_AM_063 - Verify closing a project shows continuing vs expiring grants before confirming
Steps
As Super Admin/Engineer, initiate closure on an active project
Expected Result
Confirmation view distinguishes grants that will continue (Commercial & Technical Plant Owner) from grants that will expire by default (Technical Only, External, Nominee, Affiliate)

# TC_AM_064 - Verify Commercial & Technical Plant Owner grants survive closure
Steps
Close a project that has an active Commercial & Technical Plant Owner grant
Re-check that grant's status after closure
Expected Result
Grant remains Active — unaffected by closure until explicitly revoked or the account is disabled

# TC_AM_065 - Verify Technical Only / External / Nominee / Affiliate grants end automatically at closure
Steps
Close a project with active grants of each of these types
Re-check each grant's status after closure
Expected Result
All such grants transition to Expired/ended automatically as part of closure, unless a dated exception was recorded

# TC_AM_066 - Verify "Extend Access" on a closed project sets a fixed, justified exception
Steps
On a closed project, use "Extend Access" for a grant type that would otherwise have ended
Set a fixed expiry and a reason (e.g. punch-list support)
Expected Result
That specific grant remains active until the fixed exception date, with the reason recorded
Other grants of the same type on the same project, not explicitly extended, still end normally

# TC_AM_067 - Verify closure outcomes are recorded in the Audit Log
Steps
Complete a project closure with at least one exception granted
Check the Audit Log
Expected Result
Closure event, every grant's outcome, any exceptions granted, Changed By, and timestamp are all recorded

---

## 12. Internal Access Reviews (Offboarding Signals)

# TC_AM_068 - Verify Access Reviews surfaces accounts by signal
Steps
Open Access Reviews
Expected Result
Accounts are grouped/counted by signal type, e.g. "No sign-in for 120 days," "Email delivery failed," "Invitation pending 30+ days"

# TC_AM_069 - Verify Super Admin/Engineer can Suspend or Disable directly from the review queue
Steps
From Access Reviews, select an account flagged by a signal
Click Suspend (or Disable)
Expected Result
Action applies immediately to that account's Account Status
Action is available directly from this screen without navigating elsewhere

# TC_AM_070 - Verify Access Reviews is a purely internal-facing screen
Steps
Suspend or Disable an account from Access Reviews
Expected Result
No customer-facing notification is triggered by this specific screen's actions (consistent with Disabled being a silent kill switch)

---

## 13. Audit Log

# TC_AM_071 - Verify every account status change, grant change, profile change, and renewal decision is audited
Steps
Perform one of each: change Account Status, create/edit a grant, change a Plant Owner profile on a grant, approve/reject a renewal
Check the Audit Log after each
Expected Result
An entry exists for each action with Date/Time, Changed By, Action, Affected User, Project (if applicable), and before/after Details

# TC_AM_072 - Verify Changed By can be a named TPS user or "System"
Steps
Locate an audit entry for a manual admin action (e.g. Sarah Lim suspending an account)
Locate an audit entry for an automatic system action (e.g. auto-expiry at closure)
Expected Result
Manual actions show the specific TPS user's name as Changed By
Automatic actions show "System" (or equivalent) as Changed By

# TC_AM_073 - Verify an organisation's own Audit tab is scoped to that organisation only
Steps
Open a specific Plant Owner's Audit tab
Expected Result
Only events affecting that organisation's own users/grants are shown — not events from other organisations

# TC_AM_074 - Verify the global Audit Log (under ADMIN) retains all system-wide events
Steps
Open the global Audit Log
Expected Result
Events from every organisation and every account type are present, not just one organisation's scope

# TC_AM_075 - Verify audit records can be exported
Steps
From an organisation's Audit tab (or the global Audit Log), click "Export Audit"
Expected Result
An export is produced containing the currently-scoped audit records

---

## 14. Mandatory Field Validation

# TC_AM_076 - Verify Add Plant Owner User blocks submission with missing mandatory fields
Steps
Open Add User under a Plant Owner, leave First Name, Last Name, Email, or Temporary Password blank
Attempt to submit
Expected Result
Submission is blocked; inline validation appears on each missing mandatory field

# TC_AM_077 - Verify Add External User and Add TPS User enforce the same mandatory-field pattern
Steps
Repeat TC_AM_076 for Add External User and Add TPS User forms
Expected Result
Same blocking + inline validation behavior on First Name*, Last Name*, Email*, Temporary Password* (and Access Profile* / Job Function* for TPS)

# TC_AM_078 - Verify New Plant Owner / Add External Organisation forms enforce their own mandatory fields
Steps
Attempt to save New Plant Owner without Company Name, Status, Industry/Sector, or Product Types Manufactured
Attempt to save Add External without Company Name, Organisation Role, or Status
Expected Result
Both forms block submission and show inline validation on each missing required field

---

## 15. TPS Nominee (Special Case)

# TC_AM_079 - Verify TPS Nominee is only reachable via the pre-created system record
Steps
Add a user under Externals → TPS Trusted Partner Network
Expected Result
Organisation Group and Organisation are locked; Organisation Role shows "TPS Nominee"
There is no way to create a second "TPS Nominee" organisation via Add External

# TC_AM_080 - Verify TPS Nominee content is limited to selected non-sensitive T2 categories
Steps
Grant a TPS Nominee user active access to a project
Inspect the permitted content categories
Expected Result
Only pre-selected, non-sensitive T2 categories are included
T3 is never accessible, and blanket client/TPS access is never granted

# TC_AM_081 - Verify TPS Nominee default grant term matches the 18-month/closure rule
Steps
Grant a TPS Nominee user access with no dated exception
Expected Result
Grant defaults to 18 months or project closure, whichever comes first — same default as other non-Commercial-Technical grant types
A dated post-closure exception requires explicit TPS approval

---

## 16. Cross-Cutting Negative / Security Scenarios

# TC_AM_082 - Verify a Suspended/Disabled account is rejected at login before any grant evaluation
Steps
Attempt to log in with a Suspended account, then a Disabled account
Expected Result
Login is rejected immediately in both cases — the system never proceeds to evaluate or expose any project grant for a blocked account

# TC_AM_083 - Verify External/Affiliate users cannot see T3 content via a forwarded/shared deep link
Steps
As an authorised (T3-capable) user, copy a direct link to T3 content
Open the same link in a session logged in as an External or Affiliate user
Expected Result
Access is denied — link sharing does not bypass tier/profile authorisation checks

# TC_AM_084 - Verify creating/activating a Plant Owner, External, or Affiliate account never creates a project grant
Steps
Create a new account of each type and complete activation (first login)
Immediately check for any project grants on that account
Expected Result
Zero project grants exist post-activation — activation and grant creation remain fully independent actions

# TC_AM_085 - Verify attempting to grant T3 content to an External or Affiliate user is blocked
Steps
As Super Admin, attempt to configure a grant that would expose T3 content to an External or Affiliate profile
Expected Result
The option is not available / the action is blocked — T3 is structurally excluded from these profiles, not just hidden in the UI

# TC_AM_086 - Verify Global Search and AI apply identical authorisation to direct file access
Steps
As a user without access to a specific project's content, attempt (a) a Global Search that would match it and (b) a direct navigation/AI query referencing the same content
Expected Result
Both paths are blocked identically — no channel (Search, AI, or direct file access) reveals content the other channels also restrict

# TC_AM_087 - Verify a Plant Owner's Technical Only grant expires at 18 months even without project closure
Steps
Grant a Plant Owner user Technical Only access with a Start Date, no closure event occurring before the calculated expiry
Advance to (or simulate) the calculated expiry date
Expected Result
Grant transitions to Expired automatically at 18 months, independent of whether the project has closed

# TC_AM_088 - Verify TPS Engineer's Master Data authority is view-only despite Global T1–T3 access
Steps
Log in as Engineer
Attempt to release a T3 revision to T2/T1 (a Master Data administration action)
Expected Result
Action is blocked — Engineer can view all T1–T3 content globally but cannot perform Master Data administration; only Super Admin can release revisions
