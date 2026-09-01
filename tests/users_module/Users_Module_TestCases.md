# Users Module Test Cases

> **Spec Files Location:** `tests/users_module/`
> **How to Run All:** `npx playwright test tests/users_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/users_module/ --grep "TC_USR_001" --project=chromium --headed`

**Source:** `user-stories/Access_Management_Module_UserStory.md` (AC-2, AC-6 to AC-9, AC-13, AC-19, AC-20, all BRs), `user-stories/Access_Management_Module_UIConcept.md` (slides 21-27, 33, 36, 46-48), `user-stories/Access_Management_Module_ClientFeedback_Tracker.md` (sections 2, 9), `user-stories/Access_Management_Role_Editability_Reference.md`, `user-stories/TPS_Roles_Reference_SuperAdmin_Engineer_Affiliate.md`, `user-stories/Users_Module_Creation_Flow_DevNote.md`, and split out of `user-stories/User_Management_Module_TestCases.md` (sections 4, 5, 9, 13, 14, 16, plus the Live Verification Findings — re-verified and renumbered under the `TC_USR_` prefix).

**Scope:** This is the single source-of-truth global Users module — the 3-tab (Plant Owners / Externals / TPS) list of every user account in the system, both creation entry points, Manage Account / Manage Access, Account Status / Disable Account behavior, and role/organisation lock rules across all three organisation families. Organisation-family-specific CRUD (Add User from an org's own Users tab, org-scoped Grant Project Access) is also covered here where it demonstrates the "one shared record" principle — see the Plant Owner and External module documents for the organisation-registration side of those families.

---

## Test Data & Environment Rules

- Never modify, edit, or delete any pre-existing production/seed record in the app, under any circumstances.
- All testing must happen inside one single dedicated Project named **"Automation Testing Project"** — create it once under the Projects module if it does not already exist, and reuse it for all future test activity across all modules. Do not create a second one.
- Create only 2-3 dedicated test users per organisation family per category (not one record per individual test case) and reuse them across the related test cases in that category. Name every test record following the pattern **"Automation Testing <FunctionName>"**, e.g. "Automation Testing Users PlantOwner CRUD", "Automation Testing Users TPS Negative", "Automation Testing Users Disable Flow". The step that creates a record must specify this naming convention.
- At the end of each test category, clean up dedicated test records by **disabling** them (never deleting), without touching any unrelated pre-existing record.

## Key Business Rules Under Test (do not contradict — these come from confirmed 2026-08-26 client feedback and supersede older UI Concept deck wording where they conflict)

1. **Engineer and Super Admin (TPS global-access roles): "Manage Account" shows ONLY account/profile information — no Project Access / Manage Access configuration tab**, since these roles already have global access from account creation. A "Project Access" or "Requests" tab must NOT appear for these two profiles.
2. **Organisation/Organisation Group is NEVER directly editable on an existing account, for any organisation family.** The only supported workflow to move a person to a different org/role is: (a) Disable the existing account as a separate explicit action, (b) Create a brand-new account via Add User under the new organisation with a NEW email. The old disabled account is never reactivated into the new org — it stays disabled permanently as a historical record.
3. **"Delete User" is replaced everywhere with "Disable Account."** Accounts with any access history must never be permanently deletable, in any of the 3 tabs.
4. **Manage Account** (renamed from "Edit User") visually resembles the Create User form, but: screen title = "Manage Account", primary button = "Save Changes", Organisation field is locked/read-only, Email is read-only after creation, and there is no Temporary Password field in edit mode.
5. **One email = one account, forever.** An email tied to ANY account (active or disabled) can never be reused for a second account of a different role/org. Creating a new account with an email tied to a DISABLED account must show: *"An existing disabled account uses this email. Open the account to review and reactivate it."* with an **"Open Account"** button that navigates to the existing disabled account — it does NOT create a new account and does NOT change that account's org/role.
6. **Reactivation only ever restores an account to exactly what it was before** (same org, same role) — never a mechanism for changing org/role.
7. **No Tier (T1/T2/T3) field anywhere in Edit/Manage Account**, for any role including TPS Affiliate — Tier classifies content, not the user account. Edit screen may show a read-only "Access Summary" but nothing on it is editable. (Note: the live build has previously shown a "Role" dropdown and a "Plan: Tier-1/Tier-2" dropdown on the TPS Affiliate Edit User modal — this is a documented deviation from spec; test cases below explicitly check for and flag its presence.)
8. **TPS role (Access Profile: Super Admin/Engineer/Affiliate) is not editable after creation** per the reference spec, matching the Organisation Group lock pattern — a "Role" dropdown appearing editable on an existing TPS account is a flagged deviation, not accepted behavior.
9. Two entry points exist for user creation (Organisation-first and Users-module-first) and must produce an identical account, visible identically from both the organisation's own Users tab and the corresponding global Users tab — this is one shared record, never a duplicate.

---

# 1. Page Load & UI Structure

**Spec File:** `users-page-load.spec.ts`

# TC_USR_001 - Verify Users Module Page Loads Successfully
Steps
Login to the application as Super Admin
Navigate to Access Management → Users from the sidebar
Observe page loading behavior
Expected Result
Users module page loads without error, showing 3 tabs

# TC_USR_002 - Verify the 3 Tabs Are Plant Owners / Externals / TPS
Steps
Login as Super Admin
Navigate to Users
Inspect the tab bar
Expected Result
Exactly 3 tabs are present: Plant Owners, Externals, TPS
Each tab loads its respective user list without error when clicked

# TC_USR_003 - Verify Plant Owners Tab Filters
Steps
Open Users → Plant Owners tab
Inspect available filters
Expected Result
Organisation, Account Status, and Project Access filters are present

# TC_USR_004 - Verify Externals Tab Filters
Steps
Open Users → Externals tab
Inspect available filters
Expected Result
Organisation Role, Organisation, and Project Access filters are present

# TC_USR_005 - Verify TPS Tab Filters
Steps
Open Users → TPS tab
Inspect available filters
Expected Result
Access Profile, Project Scope, and Account Status filters are present

# TC_USR_056 - Verify the TPS Tab's Legacy "Prospects" Role Is Documented, Not Silently Ignored
Steps
Open Users → TPS tab → Access Profile filter
Inspect the full list of values offered
Expected Result
If a "Prospects" value still appears alongside Super Admin / Engineer / Affiliate, log this as a known open item per the client feedback tracker (item 7c) — the client has not yet decided whether to keep, retire, or rename this to align with "TPS Nominee"
Do not treat its presence or absence as a pass/fail condition until the client decides; simply record the current state

# TC_USR_006 - Verify Manage Account Page Loads for a Plant Owner/External User
Steps
Open any existing Plant Owner or External user record
Click Manage Account
Expected Result
Manage Account page loads showing tabs: Profile, Project Access, Audit (3 tabs — no "Requests" tab, matching the confirmed live build)

# TC_USR_007 - Verify Manage Account Page for a TPS Super Admin/Engineer Shows No Project Access Tab
Steps
Open an existing TPS user with Access Profile = Super Admin (repeat for Engineer)
Click Manage Account
Expected Result
Only account/profile information is shown — no Project Access or Manage Access configuration tab appears for these two profiles, since they already have global access

---

# 2. Core CRUD — User Creation (Entry Point A: Organisation-First)

**Spec File:** `users-crud-entry-a.spec.ts`

# TC_USR_008 - Verify Entry Point A Locks Organisation Group and Pre-Fills Organisation (Plant Owner)
Steps
Open a specific Plant Owner organisation's own Users tab
Click Add User
Expected Result
Organisation Group shows "Plant Owner • locked"
Organisation is locked/pre-filled to that specific company (not a selectable dropdown)

# TC_USR_009 - Verify Entry Point A Locks Organisation Group and Pre-Fills Organisation (External)
Steps
Open a specific External organisation's own Users tab
Click Add User
Expected Result
Organisation Group shows "External • locked"
Organisation is locked/pre-filled to that specific company (not a selectable dropdown)

# TC_USR_010 - Verify Entry Point A Creates a Plant Owner User With Correct Defaults
Steps
From a Plant Owner organisation's own Users tab, create "Automation Testing Users PlantOwner CRUD" with First Name, Last Name, Email, Contact Number, Temporary Password
Expected Result
Account Status = "Invitation Pending"
No project access granted
Master Data entitlement = T2 automatic (Plant Owner default)

# TC_USR_011 - Verify Entry Point A Creates an External User With Correct Defaults
Steps
From an External organisation's own Users tab, create "Automation Testing Users External CRUD" with the same required Identity & Login fields
Expected Result
Account Status = "Invitation Pending"
No project access granted
Master Data entitlement = T1 only (External default)
Organisation Role shows "[Role] • inherited"

---

# 3. Core CRUD — User Creation (Entry Point B: Users-Module-First)

**Spec File:** `users-crud-entry-b.spec.ts`

# TC_USR_012 - Verify Entry Point B Locks Organisation Group but Makes Organisation a Selectable Dropdown (Plant Owner)
Steps
Open Users → Plant Owners tab → Add User
Inspect the Access Setup panel
Expected Result
Organisation Group shows "Plant Owner • locked"
Organisation is a selectable dropdown (must be explicitly chosen), unlike Entry Point A

# TC_USR_013 - Verify Entry Point B Locks Organisation Group but Makes Organisation a Selectable Dropdown (External)
Steps
Open Users → Externals tab → Add User
Inspect the Access Setup panel
Expected Result
Organisation Group shows "External • locked"
Organisation is a selectable dropdown
Organisation Role auto-populates as "[Role] • inherited" once an organisation is selected

# TC_USR_014 - Verify Entry Point B Creates a Plant Owner User With Identical Defaults to Entry Point A
Steps
From Users → Plant Owners tab → Add User, select an organisation and create "Automation Testing Users PlantOwner EntryB" with the same Identity & Login fields as TC_USR_010
Expected Result
Account Status, Master Data entitlement (T2), and "No project access" state are identical to the Entry Point A result — the two entry points produce the same account shape

# TC_USR_015 - Verify Add TPS User From Users Module (Only Entry Point for TPS)
Steps
Open Users → TPS tab → Add User
Inspect the form and select Access Profile = Affiliate with a Job Function
Expected Result
Organisation Group and Organisation are both locked/fixed to "TPS" — there is only one TPS organisation, so no Entry-Point-A-style contextual route exists for TPS
Access Profile dropdown offers exactly: Super Admin, Engineer, Affiliate

# TC_USR_016 - Verify Super Admin/Engineer Get Global Project Scope Immediately at Creation
Steps
Create a new TPS user with Access Profile = Engineer (repeat for Super Admin)
Expected Result
Project Scope shows "Global" immediately upon creation — no separate grant action is required
Super Admin has full Master Data administration; Engineer is view-only

# TC_USR_017 - Verify a New TPS Affiliate Account Is Created "Eligible, Not Granted"
Steps
Create a new TPS user with Access Profile = Affiliate and a Job Function
Expected Result
Project Scope shows "eligible, not granted" (or equivalent) — not Global
Master Data column shows "T1 BASE"
Global Search for this user shows T1 base content only until a project grant is explicitly approved

---

# 4. Core CRUD — Manage Account / Manage Access

**Spec File:** `users-manage-account.spec.ts`

# TC_USR_018 - Verify Manage Account Screen Title and Primary Button
Steps
Open Manage Account for any existing test user (any organisation family, excluding Super Admin/Engineer)
Expected Result
Screen title reads "Manage Account" (not "Edit User")
Primary action button reads "Save Changes"

# TC_USR_019 - Verify Manage Account Visually Resembles the Create User Form
Steps
Compare the Manage Account screen layout against the Add User (create) form for the same organisation family
Expected Result
Field groupings and overall layout match the create form, aside from the documented differences (locked Organisation, read-only Email, no Temporary Password field, no Tier field)

# TC_USR_020 - Verify Organisation Field Is Locked/Read-Only on Manage Account
Steps
Open Manage Account for a Plant Owner user (repeat for an External user)
Attempt to change the Organisation field
Expected Result
Organisation is locked/read-only in both cases — cannot be changed to a different organisation

# TC_USR_021 - Verify Email Is Read-Only After Account Creation
Steps
Open Manage Account for any existing user
Attempt to edit the Email field
Expected Result
Email is read-only; no edit is possible after initial account creation, because it is the user's unique login identity and audit reference

# TC_USR_022 - Verify No Temporary Password Field Exists in Manage Account
Steps
Open Manage Account for any existing user
Inspect the full form
Expected Result
No Temporary Password field is present — it is a creation-only field

# TC_USR_023 - Verify Editable Fields on Manage Account
Steps
On Manage Account, edit First Name, Last Name, and Contact Number for a test user
Click Save Changes
Expected Result
All three fields are editable and updated values persist after Save Changes
Organisation Group, Organisation, and Email remain unchanged

# TC_USR_024 - Verify No Editable Tier (T1/T2/T3) Field Exists on Manage Account for Any Role
Steps
Open Manage Account for a Plant Owner user, an External user, and a TPS Affiliate user in turn
Inspect all visible fields on each
Expected Result
No editable "Tier" or "Plan" (T1/T2/T3) field is present on any of the three
If the live build shows a "Plan: Tier-1/Tier-2" dropdown (previously observed on TPS Affiliate accounts), log this explicitly as a confirmed deviation from the documented business rule — it must not be treated as expected/passing behavior

# TC_USR_025 - Verify Optional Read-Only Access Summary on Manage Account
Steps
Open Manage Account for a user with at least one active project grant
Look for an "Access Summary" section
Expected Result
If present, Access Summary shows Organisation group, applicable profile/inherited role, Global Search entitlement, and individually granted projects — all fields on it are read-only, none are editable

# TC_USR_026 - Verify TPS Access Profile (Role) Is Not Editable After Creation
Steps
Open Manage Account / Edit for an existing TPS Affiliate account
Inspect the Role/Access Profile field
Expected Result
Access Profile should be locked/non-editable, matching the Organisation Group lock pattern documented in `Access_Management_Role_Editability_Reference.md`
If the live build instead shows an editable "Role" dropdown (a previously flagged deviation), log this as a confirmed defect rather than accepted behavior — do not verify a scope-widening role change (e.g. Affiliate → Engineer) actually succeeds, since that would itself be a bug

# TC_USR_027 - Verify Grant Project Access / Manage Access Is Reachable From a Person's Own Record (Plant Owner/External/Affiliate)
Steps
Open a Plant Owner user's record, then an External user's record, then a TPS Affiliate user's record
Locate the Project Access / Manage Access action on each
Expected Result
All three organisation families that use per-grant access (Plant Owner, External, Affiliate) expose a Project Access tab/action
Super Admin and Engineer records do NOT expose this tab (see TC_USR_007)

# TC_USR_057 - Verify "Set Access" and "Grant Access" Actions Are Either Functionally Distinct or Confirmed as Duplicates
Steps
Locate both a "Set Access" action/label and a "Grant Access" action/label if both appear anywhere in the Users module for the same record
Exercise each one and compare the resulting behavior
Expected Result
Document the actual observed behavior of each. Per `Users_Module_Creation_Flow_DevNote.md`, no functional distinction between the two has been defined yet — this remains an OPEN QUESTION; log findings rather than asserting a specific expected pass/fail behavior

# TC_USR_058 - Verify Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending" (Any Organisation Family)
Steps
Immediately after creating a new test user via any of the 3 tabs, before that user ever logs in
Attempt Grant Project Access / Manage Access for that user
Expected Result
Grant is created successfully for all three organisation families — first login/password change is not a prerequisite for granting project access, per the client feedback tracker's open question (section 5, Q2), which must be explicitly confirmed by this test rather than assumed

---

# 5. Core CRUD — Account Status & Disable Account

**Spec File:** `users-account-status.spec.ts`

# TC_USR_028 - Verify Account Status Values Are Invitation Pending / Active / Suspended / Disabled
Steps
Inspect Account Status on a newly created user, then after first login, then after Suspend, then after Disable
Expected Result
Values observed, in order: Invitation Pending → Active → Suspended → Disabled
No other Account Status value is ever shown

# TC_USR_029 - Verify Disable Account Replaces Delete User in All 3 Tabs
Steps
Inspect the row-level actions available for a user in the Plant Owners tab, the Externals tab, and the TPS tab
Expected Result
"Disable Account" is the action shown in all three tabs — no "Delete User" affordance exists anywhere in the Users module, for any organisation family

# TC_USR_030 - Verify Disabling an Account Blocks Login Immediately and Silently
Steps
Disable the "Automation Testing Users Disable Flow" test account (create if not already present)
Attempt to log in as that user
Expected Result
Login is blocked immediately
No customer-facing notification is sent
Account and all grant history remain retained and visible for audit — nothing is deleted

# TC_USR_031 - Verify Suspended Blocks Login but Preserves Stored Grants
Steps
Set a test user's Account Status to Suspended
Attempt to log in
Re-check their project grants in the admin UI
Expected Result
Login is blocked
Grants remain stored/visible, just not effective while suspended

# TC_USR_032 - Verify Account Status Is Independent of Project Grant Status
Steps
Take a user who is Account Active but whose specific project Grant Status is Expired or Revoked
Attempt to access that project's content
Expected Result
Access is denied for that project despite the account itself being Active — both Account Active AND Grant Active must hold, except for globally-scoped TPS profiles

---

# 6. Negative Test Cases

**Spec File:** `users-negative.spec.ts`

# TC_USR_033 - Verify Duplicate Email Is Rejected on an Active Account (Any Organisation Family)
Steps
Attempt to create a second account (any tab) using the exact same email already tied to an active test account in a different tab
Expected Result
Save is blocked with a duplicate-email validation error, regardless of which of the 3 tabs the attempt is made from

# TC_USR_034 - Verify Duplicate Email on a Disabled Account Triggers the "Open Account" Flow, Not a Plain Error
Steps
Disable a dedicated test account (e.g. "Automation Testing Users Disable Flow")
Attempt to create a brand-new account, in any tab, using that same now-disabled account's email
Expected Result
The system shows: "An existing disabled account uses this email. Open the account to review and reactivate it." with an "Open Account" button
No new account is created by this attempt

# TC_USR_035 - Verify "Open Account" Navigates to the Existing Disabled Account Without Creating or Altering Anything
Steps
Following TC_USR_034, click "Open Account"
Expected Result
Navigation lands on the existing disabled account's own record (same org, same role as before)
No new account was created; the disabled account's org/role are unchanged by this navigation

# TC_USR_036 - Verify Mandatory Field Validation Is Identical Across All 3 Add User Forms
Steps
Attempt to submit Add User with First Name, Last Name, Email, or Temporary Password blank — repeat once each for Plant Owners, Externals, and TPS tabs
Expected Result
Same blocking + inline validation behavior on all 3 tabs (plus Access Profile*/Job Function* required specifically on the TPS tab)

# TC_USR_037 - Verify Organisation Group Cannot Be Changed on Any Existing Account
Steps
Attempt to change Organisation Group on an existing Plant Owner user, an External user, and a TPS user via any available edit path
Expected Result
Organisation Group is locked/non-editable in all three cases, with no exceptions or hidden edit path

# TC_USR_038 - Verify Attempting to Reuse an Active Account's Email Under a Different Organisation Is Blocked
Steps
Attempt to create a new account under a different Organisation Group using an email tied to an existing ACTIVE account (not a disabled one)
Expected Result
Save is blocked with a plain duplicate-email validation error (the "Open Account" flow applies only to disabled accounts, per rule — an active account's email is simply rejected, no navigation offered)

# TC_USR_039 - Verify a Non-Super-Admin Role Cannot Perform Master Data Release Actions Reachable From This Module
Steps
Log in as Engineer (or any non-Super-Admin profile)
Attempt any Master Data administration action surfaced from the Users module context (e.g. releasing a revision if linked from a user's Access Summary)
Expected Result
Action is blocked for all roles except Super Admin

---

# 7. Edge Cases

**Spec File:** `users-edge-cases.spec.ts`

# TC_USR_040 - Verify Re-Registering With a New Email After Disabling an Old Account Creates a Fully Separate Record
Steps
Disable a test account tied to email A
Create a brand-new account using a different email B but otherwise-identical name/details, under a different organisation
Expected Result
New account (email B) is created successfully as a fully separate record
The original disabled account (email A) remains disabled, unchanged, and is never merged or reactivated into the new organisation

# TC_USR_041 - Verify Reactivating a Disabled Account Restores Only Its Original Org/Role, Never a New One
Steps
Reactivate a disabled test account via "Open Account"
Expected Result
Account returns to Active status with exactly the same Organisation Group, Organisation, and role/profile it had before being disabled
No org/role change occurs as part of reactivation

# TC_USR_042 - Verify a User With Zero Project Grants Displays Correctly in All 3 Tabs
Steps
Inspect a newly created Plant Owner user, External user, and TPS Affiliate user, each with zero grants, from their respective global Users tab
Expected Result
All three display "0 projects" (or equivalent empty state) without error, with correct Master Data entitlement shown per org-family default

# TC_USR_043 - Verify Long Input Strings on Add User / Manage Account Are Handled Without Breaking Layout
Steps
Create a test user with a very long First/Last Name (100+ characters) via Entry Point B
Save, then open Manage Account for that user
Expected Result
Value saves without server error
Both the tab listing and Manage Account screen truncate or wrap the long text gracefully

# TC_USR_044 - Verify Special Characters in User Names Are Handled Safely
Steps
Create a test user using special characters (accented characters, apostrophes, emoji) in First Name / Last Name
Save and reopen Manage Account
Expected Result
Values save and display correctly without corruption
No script executes and no server error occurs

# TC_USR_045 - Verify a Disabled Account Re-Entry Attempt With the Same Email Is Handled Consistently on Repeated Attempts
Steps
Attempt to create a new account with a disabled account's email twice in a row (do not complete "Open Account" either time)
Expected Result
Both attempts show the identical "Open Account" prompt — the system does not degrade into a plain error or a different message on a repeated attempt, and no duplicate account is ever created

# TC_USR_046 - Verify Switching Between the 3 Tabs Preserves Correct Form State on Add User
Steps
Open Users → Plant Owners tab → Add User, partially fill the form, then switch to the Externals tab and reopen Add User
Expected Result
The External tab's Add User form starts fresh with Organisation Group locked to "External" — no leftover state or field values from the Plant Owners tab's form bleed into it

---

# 8. Integration Test Cases (with Other Modules)

**Spec File:** `users-integration.spec.ts`

# TC_USR_047 - Verify a User Created via Plant Owner's Own Users Tab (Entry Point A) Appears Identically in Users → Plant Owners Tab (Entry Point B's List)
Steps
Create a user from a specific Plant Owner organisation's own Users tab
Navigate to Access Management → Users → Plant Owners tab
Locate the user
Expected Result
Same single record appears with identical Name, Organisation, Project Access, and Account Status — no duplication, and editing from either view updates the same record

# TC_USR_048 - Verify a User Created via External's Own Users Tab Appears Identically in Users → Externals Tab
Steps
Create a user from a specific External organisation's own Users tab
Navigate to Access Management → Users → Externals tab
Locate the user
Expected Result
Same single record appears with identical Name, Organisation, Organisation Role, Project Access, and Account Status — no duplication

# TC_USR_049 - Verify Granting Access in the Users Module Reflects Back on the Originating Plant Owner's Own Users Tab
Steps
From Users → Plant Owners tab, grant a user project access via Manage Access
Navigate to that user's originating Plant Owner organisation's own Users tab
Expected Result
The same grant (Project, Profile, Start, Expiry, Status) is reflected there — same underlying record, viewed from a different entry point

# TC_USR_050 - Verify Granting Access in the Users Module Reflects Back on the Originating External Organisation's Own Users Tab
Steps
From Users → Externals tab, grant a user project access via Manage Access
Navigate to that user's originating External organisation's own Users tab
Expected Result
The same grant is reflected there identically

# TC_USR_051 - Verify Disabling an Account From the Users Module Disables It Everywhere (Org's Own Users Tab Too)
Steps
From Users → Plant Owners tab (or Externals tab), Disable Account for a test user
Navigate to that user's originating organisation's own Users tab
Expected Result
Account Status shows Disabled in both places immediately and consistently — disabling in one view disables everywhere the account appears

# TC_USR_052 - Verify a Grant Created via the Project Route Is Visible From the Users Module
Steps
From a Project's own "Users & Access" tab, grant access to an eligible person
Open the same person via Access Management → Users → [their tab] → Project Access
Expected Result
Identical grant record is visible — Person, Project, Applicable Profile/Role, Start, Expiry Rule, Calculated Expiry, and Grant Status all match exactly

# TC_USR_053 - Verify No Duplicate/Conflicting Grant Records Are Created Across the Three Entry Points
Steps
Attempt to grant the same user access to the same project from two different entry points in quick succession (e.g. Organisation route, then immediately the Users-module route)
Expected Result
Only one grant record exists for that user+project pair afterward — the second action edits the existing record rather than creating a second one

# TC_USR_054 - Verify the "New Delete User" Affordance Has Been Replaced Everywhere It Historically Appeared
Steps
Check for any remaining "Delete User" button across: Users module (all 3 tabs), an organisation's own Users tab (Plant Owner and External), and any Manage Account screen
Expected Result
"Disable Account" is the only account-removal-adjacent action found in every one of these locations — no leftover "Delete User" affordance remains anywhere

# TC_USR_055 - Verify a TPS Affiliate's Project Access Tab Reflects Grants Made From the Project's Users & Access Tab
Steps
From a Project's Users & Access tab, Grant Access to an eligible TPS Affiliate
Open that Affiliate's record via Users → TPS tab → Project Access
Expected Result
The grant is visible with matching Project, Profile ("Affiliate • [Job Function]"), Start, Expiry, and Access State

---

# 9. Audit Trail & Global Date Format

**Spec File:** `users-audit.spec.ts`

# TC_USR_059 - Verify Audit "Changed By" Shows Name + Role Format
Steps
Perform an action on a test user that generates an audit entry (e.g. disable a test account)
Open the relevant Audit tab (person's own record or the organisation's own Audit tab)
Expected Result
Changed By column shows the format "<Person Name> · <Role>" (e.g. "Sarah Lim · Super Admin"), not a bare username or ID

# TC_USR_060 - Verify System-Triggered Events Show "Live Access System" as Changed By
Steps
Trigger a system-driven event (e.g. an automatic expiry or project-closure-driven access change) affecting a test user
Inspect the resulting Audit entry
Expected Result
Changed By shows the literal string "Live Access System" for automatic/system-driven actions, not a blank value or a TPS user's name

# TC_USR_061 - Verify Audit Uses a "Project / Scope" Column, Not "Module" (Literal "Account" for Non-Project Events)
Steps
Open an Audit tab for a test user or organisation
Expected Result
Column header reads "Project / Scope" (not "Module")
Project-related entries show "<Project Number> — <Project Name>"; account-level (non-project) entries show the literal value "Account"

# TC_USR_062 - Verify the Explicit Audited-Event List Is Covered and Routine Login Is Excluded
Steps
Across test users, trigger each of: account creation, invitation sent, activation (first login/password change), suspension, disabling, a project grant, a renewal decision (if reachable), a profile change, and an expiry
Then separately perform a routine successful login and recheck the Audit tab
Expected Result
Each of the enumerated event types produces its own Audit entry
The routine login does NOT produce a new Audit entry — Last Sign-In updates on the user's own profile only, per client feedback tracker item 2e

# TC_USR_063 - Verify the Global Audit Log (ADMIN Section) Is Visible to Super Admin Only
Steps
Log in as Super Admin and confirm the global Audit Log is visible/reachable from the sidebar
Log out and log in as Engineer (or any non-Super-Admin profile) and attempt to reach the same Audit Log
Expected Result
Super Admin can view the global Audit Log
Non-Super-Admin roles are blocked from viewing it, per the client's current decision (tracker item 2d) — note that this may later open to additional roles (e.g. Engineer) without rearchitecture, but as of now access must be restricted to Super Admin only

# TC_USR_064 - Verify Dates Across the Users Module Use the Confirmed Global Date Format
Steps
Inspect dates shown across the Users module: Last Sign-In, a project grant's Start Date, and a project grant's calculated Expiry
Expected Result
All dates display in the confirmed cross-module format, e.g. "13 Aug 2026" (with "| Expires 13 Feb 2028" style suffix where an expiry applies) — not a raw ISO string or an inconsistently formatted date

---

# How to Add a New Test Case

Follow these steps when adding a new test case to this module:

**Step 1 — Add the entry to this file**
Copy the template below, fill all fields, and paste it under the appropriate section:

```
# TC_USR_XXX - <Short Descriptive Title>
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
| Page Load & UI Structure | `users-page-load.spec.ts` |
| Creation — Entry Point A | `users-crud-entry-a.spec.ts` |
| Creation — Entry Point B | `users-crud-entry-b.spec.ts` |
| Manage Account / Manage Access | `users-manage-account.spec.ts` |
| Account Status & Disable Account | `users-account-status.spec.ts` |
| Negative Test Cases | `users-negative.spec.ts` |
| Edge Cases | `users-edge-cases.spec.ts` |
| Integration Test Cases | `users-integration.spec.ts` |
| Audit Trail & Global Date Format | `users-audit.spec.ts` |

**Step 3 — Use this Playwright script template:**
```typescript
// TC_USR_XXX
test('TC_USR_XXX – <Title>', async ({ page }) => {
  test.setTimeout(60_000);

  // Pre-condition
  await page.goto('/users');

  // Action
  // ... interact with the tab, Add User form, or Manage Account screen ...

  // Assertion
  await expect(page.locator('...')).toBeVisible();
});
```

**Step 4 — Run the new test in headed mode to confirm it passes:**
```bash
npx playwright test tests/users_module/ --grep "TC_USR_XXX" --project=chromium --headed
```

---

*Document maintained by QA Automation | Last Updated: 2026-08-27*
