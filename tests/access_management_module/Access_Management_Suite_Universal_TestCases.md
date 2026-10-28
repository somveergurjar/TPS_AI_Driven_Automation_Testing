# Access Management Suite — Universal Test Cases (Plant Owners / Externals / Projects / Users / Access Renewals)

> **Spec Files Location (planned):** `tests/access_management_module/`
> **How to Run All:** `npx playwright test tests/access_management_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/access_management_module/ --grep "TC_PRJ_001" --project=chromium --headed`

## Purpose

This is the single consolidated test-case document for the five modules shown in the app's left sidebar under **MANAGEMENT** (Plant Owners, Externals, Projects) and **ACCESS MANAGEMENT** (Users, Access Renewals). It reconciles and supersedes the per-module documents listed below into one file, organized module-by-module, with every case grouped into Positive / Functional / Negative / Edge categories, cross-tagged into a Sanity Suite and a Regression Suite, and carrying an explicit Priority. It does not replace the per-module files (which retain their own Playwright spec-file mappings); it is the execution-ready master list.

### Source files (precedence order)

1. `tests/access_management_module/Operating_Rules_and_UAT_Checklist_v2_0_Reference.md` — **governs.** Condenses the client's Operating Rules v2.0 (111 numbered rules) and indexes the 292-case Staging UAT Checklist v2.0. Any conflict between this file and an older doc is resolved in favor of this one.
2. `tests/access_management_module/Access_Management_Code_Level_Gap_Verification.md` — 9–10 confirmed/blocked live gaps (GAP-01 through GAP-10-equivalent), cross-referenced against the same rules doc.
3. `tests/plant_owner_module/Plant_Owner_Module_TestCases.md`, `tests/external_module/External_Module_TestCases.md`, `tests/users_module/Users_Module_TestCases.md`, `tests/access_renewals_module/Access_Renewals_Module_TestCases.md` — per-module source material, reorganized (not duplicated wholesale) into this file's 4-category structure.
4. `user-stories/User_Management_Module_TestCases.md` — older Rev-28-based model; reconciled against the Operating Rules doc, not copied where it conflicts (e.g. its "Invitation Pending" default assumption is superseded by Rule 35's Active-T2-immediately model, but the underlying UI finding that accounts CAN get stuck at Invitation Pending is preserved as a known gap).
5. `user-stories/Access_Management_Module_UserStory.md` + `user-stories/Access_Management_Module_UIConcept.md` — canonical acceptance criteria / UI structure, including the Projects module (slides 16, 28–34 and AC-10 are the primary source for the Projects section below, since no dedicated TestCases.md exists yet for Projects).
6. `user-stories/Users_Module_Creation_Flow_DevNote.md` — two user-creation entry points (org-first / Users-module-first) must produce identical records.
7. `user-stories/Access_Management_Module_ClientFeedback_Tracker.md` — confirmed client decisions (Tier excluded from Edit Account, duplicate-email-on-disabled-account "Open Account" flow, email immutable post-creation, Manage Account rename, Audit format, etc.) — treated as settled requirements.

**Precedence: `Operating_Rules_and_UAT_Checklist_v2_0_Reference.md` governs; older docs (UI Concept deck Rev 28, `User_Management_Module_TestCases.md`) are reconciled against it, not treated as equally authoritative.** Where an older doc's assumption conflicts with the Operating Rules doc, the test case below follows the Operating Rules doc and marks the conflict explicitly in its Expected Result as **"KNOWN GAP/CONFLICT — see Operating_Rules_and_UAT_Checklist_v2_0_Reference.md rule N"**, per this repo's established convention (see `Access_Renewals_Module_TestCases.md`'s KNOWN DEFECT/GAP markers).

---

## Test Data & Environment Rules

- **Never** modify, edit, or delete any pre-existing production/seed record, under any circumstances.
- **All project-scoped testing happens inside exactly one designated test project.** Per project memory this is currently **2609-01**. This is a **moving pointer** — re-confirm the current designated test project with the user before executing any case in this file if used in a later session; do not assume 2609-01 is still current without checking.
- Where a case needs a *named* Plant Owner/External test organisation rather than a project, create/reuse a single dedicated org per family (do not create a second one) and name it "Automation Testing <FunctionName>".
- Name every test record (user, org, grant) **"Automation Testing <FunctionName>"**, e.g. "Automation Testing Users PlantOwner CRUD", "Automation Testing Renewals Expired Grant External".
- Create only 2–4 dedicated test users/grants per category (not one record per test case) and reuse them across related cases in that category.
- Clean up strictly via **disable/deactivate** — never delete a record that has any history. A genuinely empty, zero-history record created in error may be deleted (see TC_PO/TC_EXT "empty org" cases).
- Do not touch any unrelated pre-existing record.

---

## Sanity Suite

Smallest set of cases proving each module's core functionality end-to-end. Every ID below also appears in its module's own section with a matching Suite tag (Sanity or Sanity+Regression).

| Module | Sanity Case IDs |
|---|---|
| Plant Owners | TC_PO_001, TC_PO_006, TC_PO_009, TC_PO_013, TC_PO_017, TC_PO_021, TC_PO_024 |
| Externals | TC_EXT_001, TC_EXT_006, TC_EXT_009, TC_EXT_013, TC_EXT_017, TC_EXT_021, TC_EXT_025 |
| Projects | TC_PRJ_001, TC_PRJ_005, TC_PRJ_009, TC_PRJ_013, TC_PRJ_017, TC_PRJ_020 |
| Users | TC_USR_001, TC_USR_006, TC_USR_012, TC_USR_020, TC_USR_026, TC_USR_030, TC_USR_034 |
| Access Renewals | TC_AR_001, TC_AR_006, TC_AR_010, TC_AR_016, TC_AR_020, TC_AR_024, TC_AR_034 |

## Regression Suite

Regression = the **full test case set** (all Positive + Functional + Negative + Edge cases, across all 5 modules) unless a case is explicitly marked **Sanity** only (not Sanity+Regression). Sanity-only cases in this file (excluded from being independently re-tagged as pure Regression, since they are already covered by the Sanity pass that precedes every Regression run): none — every case in this file is tagged **Sanity+Regression** or **Regression**; no case is Sanity-exclusive, because each Sanity case is drawn from the full set rather than being a distinct abbreviated case.

## Priority & Execution Order

| Priority | Sections | Why |
|---|---|---|
| **P1 — run first** | Positive + Functional sections (§1.1–1.2, §2.1–2.2, §3.1–3.2, §4.1–4.2, §5.1–5.2) across all 5 modules | Prove core CRUD, grant, status-transition, and renewal flows work end-to-end. If any of these fail, downstream Negative/Edge results are not meaningful. |
| **P2 — run second** | Negative sections (§1.3, §2.3, §3.3, §4.3, §5.3) | Validation, locking, and access-control boundaries — assume the P1 flow already works. |
| **P3 — run third** | Edge Case sections (§1.4, §2.4, §3.4, §4.4, §5.4) | Boundary conditions, data integrity at scale, cross-module consistency, long-tail states. |

**Suggested run order across modules:** Plant Owners → Externals → Projects (Projects links both) → Users (global view of all 3 org families) → Access Renewals (depends on grants existing from the prior four).

---

# 1. Plant Owners

## 1.1 Positive Test Cases

### TC_PO_001 - Plant Owner Registry Loads With Correct Grid Columns
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Super Admin
2. Navigate to Plant Owners from the sidebar
3. Inspect the grid column headers
Expected Result
- Registry loads without error; URL contains `/plant-owners` (or equivalent)
- Columns: Company Name, Users, Active Projects, Status — all present
- Company Name, Users, Active Projects rendered as clickable blue-font links
- No "Type", "Category", or org-level "Last Login" column present (confirmed removed per client feedback tracker items 1a–1c)

### TC_PO_002 - New Plant Owner Form Structure and Fields
**Priority:** P1 | **Suite:** Regression
Steps
1. Click "+ New Plant Owner"
2. Inspect Basic Information tab, then switch to Address tab
Expected Result
- Basic Information (default tab): Company Name*, Status* (defaults Active), Industry/Sector* (controlled searchable list), Product Types Manufactured* (controlled filtered multi-select), optional "Other Product Types / Details" free text
- Address tab: Address Line 1/2, City, State/Region, Postal Code, Country (dropdown) — not on Basic Information

### TC_PO_003 - Product Types Manufactured Accepts Multiple Selections
**Priority:** P2 | **Suite:** Regression
Steps
1. On New Plant Owner, select 2+ Product Types
2. Save
Expected Result
- Both selections retained as chips/tags and persisted on save

### TC_PO_004 - Plant Owner's Own Page Shows Overview / Users / Projects / Audit Tabs
**Priority:** P1 | **Suite:** Regression
Steps
1. Open an existing Plant Owner organisation record
Expected Result
- Tabs present: Overview, Users, Projects, Audit; each loads without error

### TC_PO_005 - Plant Owner's Own Users Tab Lists Only That Org's Users
**Priority:** P1 | **Suite:** Regression
Steps
1. Open a Plant Owner org → Users tab
Expected Result
- Only that organisation's users listed: Person, Project Access count, Account Status, Last Sign-In, Action
- "Add User" available directly from this tab

### TC_PO_006 - "Save Plant Owner" Creates the Organisation Only
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Complete Basic Information (Company Name = "Automation Testing Plant Owner CRUD") + Address
2. Click "Save Plant Owner"
Expected Result
- Organisation created and appears in registry
- No user account and no project grant created by this action alone (Operating Rules rule 2/25: org existence ≠ access)

### TC_PO_007 - "Save & Add User" Chains Into Add User With Org Pre-Locked
**Priority:** P1 | **Suite:** Regression
Steps
1. Complete New Plant Owner form (Company Name = "Automation Testing Plant Owner Chain Flow")
2. Click "Save & Add User"
Expected Result
- Organisation saved; user lands on Add User form with Organisation Group and Organisation both pre-locked to the new org

### TC_PO_008 - Grant Project Access Form Fields for a Plant Owner User
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Grant Project Access for the "Automation Testing Plant Owner CRUD" user
Expected Result
- Project* (dropdown scoped to the designated test project), Plant Owner Profile* (Commercial & Technical / Technical Only), Start Date* present
- Person, Organisation, Access Profile context pre-fixed and read-only (Operating Rules rule 52: Project field always read-only)

### TC_PO_009 - Grant Project Access Creates Exactly One Grant Record
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Complete and submit Grant Project Access for the test user on the designated test project
Expected Result
- Exactly one user–project grant record created with Person, Organisation, Access Profile pre-fixed from context
- Grant Status shows Scheduled or Active depending on Start Date (Operating Rules rule 47/50)

## 1.2 Functional Test Cases

### TC_PO_010 - Editing an Existing Plant Owner's Basic Information
**Priority:** P2 | **Suite:** Regression
Steps
1. Open "Automation Testing Plant Owner CRUD" → View/Edit
2. Edit Industry/Sector or Product Types
3. Save
Expected Result
- Updated values persisted and reflected immediately on Overview tab

### TC_PO_011 - Commercial & Technical Grant Shows "No Expiry"
**Priority:** P1 | **Suite:** Regression
Steps
1. On Grant Project Access, select Plant Owner Profile = "Commercial & Technical" + Start Date
Expected Result
- Calculated Expiry shows "No expiry" — never a dated calculation (Operating Rules rule 54/Section 9; client correction to BR-11, confirmed 2026-08-10: "Any user under Plant owner will not have any access expiry")
- Grant continues indefinitely until explicitly revoked or account disabled

### TC_PO_012 - Technical Only Grant Also Shows "No Expiry" for Plant Owner
**Priority:** P1 | **Suite:** Regression
Steps
1. On Grant Project Access, select Plant Owner Profile = "Technical Only" + Start Date
Expected Result
- Calculated Expiry shows "No expiry" for this Plant Owner grant, per the client's confirmed correction (supersedes the older 18-months reading which applies to External only)
- **KNOWN GAP/CONFLICT** if the live build instead calculates an 18-month expiry — see `Operating_Rules_and_UAT_Checklist_v2_0_Reference.md` Section 9/Rule 54 and Section 17's own flagged UI correction: "any screen calculating a Technical Only Plant Owner expiry must be fixed to show 'No expiry'"

### TC_PO_013 - New Plant Owner User Account Defaults and Entitlement
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. From the org's own Users tab, Add User with First Name/Last Name/Email/Contact Number/Temporary Password
2. Submit Create User
Expected Result
- Account Status created; Global Search shows "T2 Master Data • No project access" immediately (Operating Rules rule 3/Section 4.1: Plant Owner = T2 automatic, org-level, independent of project grants)
- No Plant Owner project profile is set at this stage — selected only per grant (Operating Rules rule 2/BR-3)
- **Note (Code-Level Gap Verification GAP-10-equivalent):** account may display "Invitation Pending" and not auto-progress; the correct expected transition per Operating Rules rule 35/Section 7.2 is that Active T2 happens immediately with no invitation/approval gate for the *registration* path — Users-module-created accounts still carry a Temporary-Password/forced-first-login gate (see TC_PO_014) that is distinct from self-registration and is not itself a gap. Live builds have shown accounts stuck at "Invitation Pending" past first login on some records (Demo Client, tied to a "Specialist Network" toggle) — if reproduced, log as **KNOWN GAP**, not accepted behavior.

### TC_PO_014 - Invitation Pending → Active Transitions Purely via First-Login Password Change (No Email Step)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Create a Plant Owner test user with a Temporary Password (no email/invitation step is sent)
2. Log in as that user for the first time using the Temporary Password
3. Complete the forced password change
Expected Result
- Account Status transitions from "Invitation Pending" to "Active" purely as a result of completing first login + forced password change — there is no invitation/activation email step anywhere in this flow (matches `user-stories/User_Management_Module_TestCases.md` TC_AM_050/TC_AM_051 and Operating Rules rule 35/Section 7.2)
- Helper text on the Add User form already stated the password-change requirement before creation

### TC_PO_015 - Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending"
**Priority:** P1 | **Suite:** Regression
Steps
1. Immediately after creating a new Plant Owner test user (before their first login), attempt Grant Project Access
Expected Result
- Grant created successfully — first login/password change is not a prerequisite for granting project access (client feedback tracker section 5, Q2; matches `User_Management_Module_TestCases.md` TC_AM_050)

### TC_PO_016 - Manage Account Screen Title, Button, and Locked Fields
**Priority:** P1 | **Suite:** Regression
Steps
1. Open the test user → Manage Account (edit)
Expected Result
- Title "Manage Account" (not "Edit User"); primary button "Save Changes"
- Organisation field locked/read-only; Email read-only; no Temporary Password field present (client feedback tracker 9a–9c)

### TC_PO_017 - Editable Fields on Manage Account (Plant Owner)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. On Manage Account, edit First Name, Last Name, Contact Number
2. Save Changes
Expected Result
- All three editable and persist after save
- Organisation Group, Organisation, Email remain unchanged and non-editable

### TC_PO_018 - No Tier (T1/T2/T3) Field on Plant Owner Manage Account
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for any Plant Owner user
2. Inspect all fields
Expected Result
- No editable "Tier"/"Plan" field present (Operating Rules Section 7.1; client feedback tracker 9e)
- Optional read-only "Access Summary" may be shown, nothing on it editable

### TC_PO_019 - A Plant Owner User's Project Profile Can Differ Per Project
**Priority:** P1 | **Suite:** Regression
Steps
1. Grant the test user Commercial & Technical on the designated test project
2. Grant the same user Technical Only on a second distinct test project (create if needed under the same naming convention)
3. Open the user's Project Access tab
Expected Result
- Each project row shows an independent Project Profile, Start, Expiry, Access State
- The two grants do not overwrite or influence each other

### TC_PO_020 - Editing One Project's Profile Does Not Affect Another Project's Grant
**Priority:** P2 | **Suite:** Regression
Steps
1. On the multi-project test user from TC_PO_019, edit the Project Profile on one project only
Expected Result
- Only the edited project's grant record changes; the other remains unchanged

### TC_PO_021 - Disable Account Replaces Delete User; Blocks Login Immediately
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Open the test user's row-level actions → confirm "Disable Account" (no "Delete User" anywhere)
2. Disable "Automation Testing Plant Owner Disable Flow"
3. Attempt to log in as that user
Expected Result
- Only "Disable Account" action available; requires explicit confirmation
- Login blocked immediately; Account Status shows "Disabled"
- Account and access history remain visible for audit — nothing deleted (Operating Rules rule 69)

### TC_PO_022 - A Plant Owner Grant Record Is Not Duplicated Across Entry Points
**Priority:** P1 | **Suite:** Regression
Steps
1. Grant access from the org's own Users tab
2. Re-open the same user via Access Management → Users → Plant Owners tab → Project Access
Expected Result
- Same grant (Project, Profile, Start, Expiry, Status) appears — not a duplicate (Operating Rules rule 4/48, Section 8.2's 4 entry routes)

### TC_PO_023 - Duplicate Plant Owner Company Name Triggers a Warning
**Priority:** P2 | **Suite:** Regression
Steps
1. Attempt to create a second new Plant Owner org using an existing test org's exact Company Name
Expected Result
- Duplicate-name warning shown before/at save (client feedback tracker item 3c, flagged as symmetrically applicable to Plant Owner)
- If not yet implemented, log as NOT YET IMPLEMENTED per the tracker, not an accepted gap

### TC_PO_024 - Grant Project Access Reachable via a Plant Owner User's Own Record and Reflects Consistently
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Open a Plant Owner user's own record → locate Project Access / Manage Access action
2. Grant access
3. Reopen the same user via the global Users module → Plant Owners tab → Project Access
Expected Result
- Action reachable from the person's own record (Operating Rules Section 8.2 entry route "Users>Manage Access")
- Exact same grant visible from the global Users module view — one shared record

### TC_PO_025 - Plant Owner User Created via Org's Own Users Tab Appears Identically in Global Users Module
**Priority:** P2 | **Suite:** Regression
Steps
1. Create a user from the org's own Users tab
2. Navigate to global Users module → Plant Owners tab
Expected Result
- Identical Name, Organisation, Project Access, Account Status; same underlying record, not a duplicate

### TC_PO_026 - Global Search Reflects T2 Master Data Without Any Grant
**Priority:** P2 | **Suite:** Regression
Steps
1. Log in as a Plant Owner test user with zero project grants
2. Run a Global Search
Expected Result
- T2 Master Data content visible automatically (in addition to T1) — independent of and requires no project grant

### TC_PO_027 - Audit Tab Shows "Changed By" as Name + Role and Correct "Project / Scope" Column
**Priority:** P2 | **Suite:** Regression
Steps
1. Disable a Plant Owner test user (generates an audit entry)
2. Open the organisation's own Audit tab
Expected Result
- Changed By format "<Person Name> · <Role>" (client feedback tracker 2a)
- Column header reads "Project / Scope" (not "Module"); account-level entries show literal "Account" (tracker 2b)
- Routine login does NOT create an audit entry (tracker 2e)

## 1.3 Negative Test Cases

### TC_PO_028 - New Plant Owner Cannot Be Saved With Mandatory Fields Missing
**Priority:** P1 | **Suite:** Regression
Steps
1. Leave Company Name, Status, Industry/Sector, or Product Types Manufactured blank
2. Attempt to save
Expected Result
- Save blocked; inline validation on each missing mandatory field

### TC_PO_029 - Duplicate Email Rejected on an Active Account; "Open Account" Shown for a Disabled One
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to create a second Plant Owner user with an email already tied to an active test account
2. Separately, disable a test account, then attempt to create a new user with that same (now-disabled) email
Expected Result
- Step 1: save blocked with a plain duplicate-email validation error
- Step 2: shows "An existing disabled account uses this email. Open the account to review and reactivate it." with an "Open Account" button; clicking it navigates to the existing account, does NOT create a new one, does NOT change org/role (client feedback tracker 9d, Operating Rules rule 36)

### TC_PO_030 - Organisation and Email Fields Cannot Be Changed on an Existing Plant Owner User
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for an existing Plant Owner user
2. Attempt to change Organisation; separately attempt to edit Email
Expected Result
- Both locked/read-only under all circumstances
- Only supported path to move orgs: disable existing account, create a brand-new account with a new email under the new org (Operating Rules rule 38, client feedback tracker 9b)

### TC_PO_031 - Grant Project Access Blocked With No Project Selected
**Priority:** P2 | **Suite:** Regression
Steps
1. Open Grant Project Access, leave Project unselected, submit
Expected Result
- Submission blocked with a required-field validation message on Project

### TC_PO_032 - Suspended/Disabled Plant Owner Account Cannot Log In
**Priority:** P1 | **Suite:** Regression
Steps
1. Set test account to Suspended, attempt login
2. Set the same account to Disabled, attempt login again
Expected Result
- Login rejected in both cases before any project grant is evaluated; no customer-facing notification sent on Disable (Operating Rules rule 71)

## 1.4 Edge Cases

### TC_PO_033 - Plant Owner Org and User With Zero Projects/Grants Display Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Open a Plant Owner org with zero linked projects; inspect Projects tab and registry "Active Projects" column
2. Open a Plant Owner user with zero grants; inspect Project Access tab
Expected Result
- Both show correct empty states (0 / empty state), no crash, no blank column

### TC_PO_034 - Reactivating a Disabled Plant Owner Account Restores Only Its Original Org/Role
**Priority:** P2 | **Suite:** Regression
Steps
1. Open a disabled test account via "Open Account", reactivate
Expected Result
- Returns to Active with exactly the same Organisation and role; no mechanism to change org/role during reactivation (Operating Rules rule 37/40)

### TC_PO_035 - Long Input Strings and Special Characters Handled Safely
**Priority:** P3 | **Suite:** Regression
Steps
1. Create a Plant Owner org with a 150+ character Company Name and a user with a 100+ character name
2. Separately create a test org/user using special characters (`O'Brien & Sons — Ltd.`, accented characters, emoji)
Expected Result
- All values save without server error; layouts truncate/wrap gracefully; no script executes, no corruption

### TC_PO_036 - A Genuinely Empty Plant Owner Organisation Can Still Be Deleted
**Priority:** P3 | **Suite:** Regression
Steps
1. Create a brand-new Plant Owner test organisation with zero users/projects/audit history
2. Locate its row-level action
Expected Result
- A Delete action is available for this specific zero-history record only (client feedback tracker 1f/"BR-16"-equivalent) — distinct from any org with history, which must show View/Edit only
- Clean up by deleting this record (safe, no history)

### TC_PO_037 - A Plant Owner User With Grants on Many Projects Displays Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Grant the test user access to 5+ distinct test projects with a mix of Commercial & Technical / Technical Only
Expected Result
- All grants listed independently with correct Profile/Start/Expiry/State per row; no row bleeds into another

---

# 2. Externals

## 2.1 Positive Test Cases

### TC_EXT_001 - Externals Registry Loads With Correct Grid Columns and Filters
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Super Admin → Externals from sidebar
2. Inspect grid columns and filters
Expected Result
- Columns: Organisation (blue/clickable), Organisation Role, Projects, Users, Status
- Filters for Organisation Role, Status, Organisation present (client feedback tracker item 3b)
- No blank screen/crash

### TC_EXT_002 - Add External Form Fields and Role Options
**Priority:** P1 | **Suite:** Regression
Steps
1. Click "Add External"
2. Inspect the form, then the Organisation Role dropdown
Expected Result
- Company Name*, Organisation Role*, Status* (defaults Active) present
- Organisation Role options are exactly: EPC, Automation, Installation, Workshop — "TPS Nominee" is NOT selectable here (Operating Rules rule 32/Section 6.3)

### TC_EXT_003 - External Organisation's Own Page Shows Overview / Users / Projects / Audit Tabs
**Priority:** P1 | **Suite:** Regression
Steps
1. Open an existing External organisation record
Expected Result
- Tabs present: Overview, Users, Projects, Audit; each loads without error

### TC_EXT_004 - Creating a New External Organisation
**Priority:** P1 | **Suite:** Regression
Steps
1. Complete Company Name = "Automation Testing External CRUD", Organisation Role = "Automation", Status = Active
2. Save
Expected Result
- Organisation created and appears in registry with correct role
- No user account and no project grant created by this action alone

### TC_EXT_005 - TPS Trusted Partner Network Is a Pre-Created, Locked System Record
**Priority:** P1 | **Suite:** Regression
Steps
1. Locate "TPS Trusted Partner Network" in the Externals list
Expected Result
- Record exists with Organisation Role = "TPS Nominee"; cannot be created again via Add External; role/name not editable through the standard flow (Operating Rules rule 32)

### TC_EXT_006 - Adding an External User Locks Organisation Group/Organisation and Inherits Role
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. From "Automation Testing External CRUD" org's own Users tab, click Add User
2. Complete Identity & Login fields, submit
Expected Result
- Organisation Group "External • locked"; Organisation locked/pre-filled to the specific company
- New user's Organisation Role shows "Automation • inherited" (matching org), not editable per-user (Operating Rules rule 30/BR-4)
- New account has "T1 Master Data • No project access" (Operating Rules Section 4.1)

### TC_EXT_007 - Temporary Password Must Be Changed on First Login, and Invitation Pending → Active Requires No Email Step
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Create an External test user with a Temporary Password
2. Log in as that user for the first time using the Temporary Password
3. Complete the forced password change
Expected Result
- User is required to change the password before proceeding
- Account Status transitions Invitation Pending → Active purely from completing this first-login/password-change step — no invitation/activation email step anywhere in this flow (matches `tests/external_module/External_Module_TestCases.md` TC_EXT_014 and Operating Rules rule 35/Section 7.2)

### TC_EXT_008 - Grant Project Access Form Fields for an External User
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Grant Project Access for the test user
Expected Result
- Project* (dropdown scoped to the designated test project) and Start Date* present
- Organisation Role (inherited) and person/organisation context pre-fixed and read-only

### TC_EXT_009 - External Grants Default to 18 Months or Project Closure
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. On Grant Project Access, select a Project and Start Date, submit
Expected Result
- Calculated Expiry auto-populates as Start Date + 18 months (or project closure date, whichever first), read-only (Operating Rules Section 9, rule 54)
- Confirms this differs from Plant Owner's "no expiry" rule

## 2.2 Functional Test Cases

### TC_EXT_010 - Editing an Existing External Organisation's Basic Details
**Priority:** P2 | **Suite:** Regression
Steps
1. Open "Automation Testing External CRUD" → View/Edit
2. Edit Company Name or Status, save
Expected Result
- Updated values persisted and reflected immediately on Overview tab

### TC_EXT_011 - Manage Account Screen Title, Button, and Locked Fields (External)
**Priority:** P1 | **Suite:** Regression
Steps
1. Open the test user → Manage Account
Expected Result
- Title "Manage Account", button "Save Changes"; Organisation locked; Email read-only; no Temporary Password field
- Organisation Role field shows "[Role] • inherited" and is not editable, matching the Add User screen's lock

### TC_EXT_012 - Editable Fields on Manage Account (External)
**Priority:** P1 | **Suite:** Regression
Steps
1. On Manage Account, edit First Name, Last Name, Contact Number
2. Save Changes
Expected Result
- All three editable, persist after save
- Organisation Group, Organisation, Organisation Role, Email remain unchanged and non-editable

### TC_EXT_013 - No Tier Field on External Manage Account
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Open Manage Account for any External user, inspect all fields
Expected Result
- No editable "Tier"/"Plan" field present; optional read-only Access Summary may be shown

### TC_EXT_014 - Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending"
**Priority:** P1 | **Suite:** Regression
Steps
1. Immediately after creating a new External test user, before login, attempt Grant Project Access
Expected Result
- Grant created successfully (client feedback tracker section 5, Q2)

### TC_EXT_015 - External Role-Based Content Is Uniform Across Every Assigned Project
**Priority:** P2 | **Suite:** Regression
Steps
1. Grant the test External user (Automation role) active access on 2 distinct test projects
2. Compare permitted T2 categories on each
Expected Result
- Same Automation-role category set applies identically on both — role does not vary by project (Operating Rules BR-4-equivalent)

### TC_EXT_016 - TPS Nominee Users Limited to Selected Non-Sensitive T2 Categories
**Priority:** P1 | **Suite:** Regression
Steps
1. Add a user under Externals → TPS Trusted Partner Network
2. Grant active access to the designated test project
3. Inspect permitted content categories
Expected Result
- Organisation Group/Organisation locked; Organisation Role shows "TPS Nominee"
- Only pre-selected non-sensitive T2 categories included; T3 never accessible; no blanket client/TPS access (Operating Rules Section 6.3, rule 32–34)

### TC_EXT_017 - A Grant Record Is Not Duplicated Across Entry Points
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Grant access from the org's own Users tab
2. Re-open the same user via Access Management → Users → Externals tab → Project Access
Expected Result
- Same grant (Project, Role, Start, Expiry, Status) appears — not a duplicate

### TC_EXT_018 - Disable Account Replaces Delete User; Blocks Login Immediately
**Priority:** P1 | **Suite:** Regression
Steps
1. Confirm only "Disable Account" action available on the External test user
2. Disable "Automation Testing External Disable Flow"; attempt login
Expected Result
- No "Delete User" affordance anywhere; disabling requires confirmation
- Login blocked immediately; Account Status "Disabled"; history retained

### TC_EXT_019 - An External Organisation Appears as an Eligible Link Option in Project Creation, and Linked Users Become Eligible
**Priority:** P1 | **Suite:** Regression
Steps
1. Via Create Project wizard Step 2, select Organisation Role = "Automation"
2. Inspect the Eligible Organisation dropdown, select the test org, proceed to Step 3
Expected Result
- Only active External orgs registered with that role are shown, including "Automation Testing External CRUD"
- Selected org added to "Linked Externals" with a Remove option
- Every user under the linked org appears in Step 3's eligible-person list with initial Access State "Not Granted"

### TC_EXT_020 - Global Search Reflects T1-Only Entitlement Without Any Grant
**Priority:** P2 | **Suite:** Regression
Steps
1. Log in as an External test user with zero project grants
2. Run Global Search
Expected Result
- Only T1 content visible — T2 Master Data is NOT automatically granted (unlike Plant Owner)

### TC_EXT_021 - Audit Tab Shows Correct "Changed By" Format and "Project / Scope" Column
**Priority:** P2 | **Suite:** Sanity+Regression
Steps
1. Disable an External test user (generates an audit entry)
2. Open the organisation's own Audit tab
Expected Result
- Changed By format "<Person Name> · <Role>"; column header "Project / Scope" (not "Module"); routine login does NOT create an audit entry

## 2.3 Negative Test Cases

### TC_EXT_022 - Add External Cannot Be Saved With Mandatory Fields Missing
**Priority:** P1 | **Suite:** Regression
Steps
1. Leave Company Name, Organisation Role, or Status blank, attempt save
Expected Result
- Save blocked; inline validation on each missing field

### TC_EXT_023 - Duplicate Email Rejected on Active Account; "Open Account" Shown for Disabled Account
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to create a second External user with an email tied to an active test account
2. Disable a test account, then attempt to create a new user with that same email
Expected Result
- Step 1: blocked with plain duplicate-email error
- Step 2: "An existing disabled account uses this email. Open the account to review and reactivate it." with "Open Account" — does not create a new account or change org/role

### TC_EXT_024 - Organisation Field Cannot Be Changed on an Existing External User
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for an existing External user, attempt to change Organisation
Expected Result
- Locked/read-only under all circumstances; only path is disable + new account under new org

### TC_EXT_025 - T3 Content Cannot Be Granted to an External User
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. As Super Admin, attempt to configure a grant/content-release exposing T3 content to an External user's role
Expected Result
- Option not available / action blocked — T3 is structurally excluded from External profiles (Operating Rules rule 17, BR-7)

### TC_EXT_026 - Grant Project Access Blocked With No Project Selected
**Priority:** P2 | **Suite:** Regression
Steps
1. Open Grant Project Access, leave Project unselected, submit
Expected Result
- Submission blocked with required-field validation on Project

### TC_EXT_027 - Suspended/Disabled External Account Cannot Log In
**Priority:** P1 | **Suite:** Regression
Steps
1. Set test account to Suspended, attempt login; then Disabled, attempt login again
Expected Result
- Login rejected in both cases before any project grant is evaluated

## 2.4 Edge Cases

### TC_EXT_028 - External Org and User With Zero Projects/Grants Display Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Open an External org with zero linked projects; inspect Projects tab and registry column
2. Open an External user with zero grants; inspect Project Access tab
Expected Result
- Correct empty states; no crash; T1 Master Data entitlement still correctly shown despite zero grants

### TC_EXT_029 - A Grant Expiring Exactly at the 18-Month Boundary Transitions Correctly
**Priority:** P2 | **Suite:** Regression
Steps
1. Grant an External user access with a Start Date such that the calculated 18-month expiry has already passed (or advance date if supported)
2. Inspect Access State
Expected Result
- Grant transitions to Expired automatically at 18 months, independent of project closure status

### TC_EXT_030 - Reactivating a Disabled External Account Restores Only Its Original Org/Role
**Priority:** P2 | **Suite:** Regression
Steps
1. Open a disabled External test account via "Open Account", reactivate
Expected Result
- Returns to Active with exactly the same Organisation and Organisation Role; no org/role change mechanism during reactivation

### TC_EXT_031 - Long Input Strings and Special Characters Handled Safely
**Priority:** P3 | **Suite:** Regression
Steps
1. Create an External org with a 150+ character Company Name and a user with a 100+ character name
2. Separately, use special characters (`Fabrication Hub — Pte. Ltd.`, accented characters, emoji)
Expected Result
- All values save without server error; layouts handle gracefully; no script executes, no corruption

### TC_EXT_032 - An External User With Grants on Many Projects, Same Role Category, Displays Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Grant the test user access to 5+ distinct test projects
Expected Result
- All grants listed independently with correct Start/Expiry/State per row; Organisation Role and permitted category set identical on every row

---

# 3. Projects

> **Note on source basis:** No dedicated per-module TestCases.md exists yet for Projects. This section is built from `user-stories/Access_Management_Module_UserStory.md` AC-10 (3-step creation wizard) and `user-stories/Access_Management_Module_UIConcept.md` slides 16, 28–34, combined with `Operating_Rules_and_UAT_Checklist_v2_0_Reference.md` Section 6 (Organisation management / External org linking, rule 31), Section 8.2 (4 entry routes including "Project>Users&Access"), Section 14 (UI workflow rules 97–102), and the Operating Rules doc's own PRJ-01–PRJ-14 section focus (create/edit-project UX, Engineer read-only boundary, External link/unlink). The exact live click-path to a per-project grant screen was **not confirmed reachable** in a prior session (`Access_Management_Code_Level_Gap_Verification.md` Note 3/Note 6 — clicking a project row landed on the Controlled Drawings "Systems" view instead of an Access Management Project Details/Externals/User Access tabbed screen). Cases below are written to the spec's intended behavior; any case depending on that unconfirmed navigation carries an explicit "Needs live verification" note.

## 3.1 Positive Test Cases

### TC_PRJ_001 - Projects Registry Loads and Project Row Opens the Project's Own Page
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Super Admin → Projects from sidebar (MANAGEMENT section)
2. Inspect the grid, then open the designated test project's row
Expected Result
- Registry loads without error; grid of existing projects visible
- Project row opens the project's own Access Management page showing Overview, Externals, Users & Access, Audit tabs (UI Concept slide 31)
- **Needs live verification** — a prior session found opening a project row instead landed on the Controlled Drawings "Systems" view; confirm the correct Access Management tabbed screen is reachable in the current build, see `Access_Management_Code_Level_Gap_Verification.md` Note 3/6

### TC_PRJ_002 - Create Project Wizard — Global Route Requires Selecting a Plant Owner (Step 1)
**Priority:** P1 | **Suite:** Regression
Steps
1. From the global Projects route, click "Create Project"
2. Complete Step 1: Project Number (optional/auto), Project Name*, Plant Owner*, Stage*
Expected Result
- Plant Owner is an open, unlocked selectable dropdown on this route (UI Concept slide 28, AC-10)
- "Create Project" / Continue only becomes available once Step 1's mandatory fields are valid (Operating Rules rule 97)

### TC_PRJ_003 - Create Project Wizard — Contextual Route Pre-Fills and Locks the Plant Owner (Step 1)
**Priority:** P1 | **Suite:** Regression
Steps
1. From a Plant Owner organisation's own Projects tab, click "Create Project"
Expected Result
- Plant Owner field is pre-filled and locked to that organisation in Step 1 (AC-10, UI Concept slide 16/28)
- Both this route and the global route use the same 3-step wizard, ending in one identical project record

### TC_PRJ_004 - Create Project Wizard Step 2 — Linking External Organisations by Role
**Priority:** P1 | **Suite:** Regression
Steps
1. On Step 2, select Organisation Role* (e.g. "Automation")
2. Select an Eligible Organisation* filtered to that role, click "+ Add External"
3. Repeat for a second role
Expected Result
- Eligible Organisation dropdown shows only active External orgs registered with the selected role
- Each added organisation appears in "Linked Externals" with a Remove option, added/removed per-action with no page-level Continue required (Operating Rules rule 100)
- Zero or more organisations may be linked; step is not mandatory to proceed

### TC_PRJ_005 - Create Project Wizard Step 3 — Eligible-Person List Populated Correctly
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Proceed to Step 3 (User Access) with a Plant Owner selected and at least one External org linked in Step 2
Expected Result
- Step 3 lists every eligible person: all users under the selected Plant Owner, all users under every linked External organisation, and every active TPS Affiliate
- Every listed person shows an initial Access State of "Not Granted" (AC-10, UI Concept slide 30)
- Filters present: Organisation Group, Organisation, Access State

### TC_PRJ_006 - Granting Access Inline During Step 3 Creates a Valid Grant
**Priority:** P1 | **Suite:** Regression
Steps
1. On Step 3, use "Set Access" (Plant Owner user) or "Grant Access" (External/Affiliate user) for one eligible person
2. Complete the project profile/role and Start Date where applicable, finish project creation
Expected Result
- The grant is created as part of project creation and is visible identically from the person's own Project Access tab afterward (Operating Rules Section 8.2, one shared grant record)

### TC_PRJ_007 - Project's Own Page Shows Overview / Externals / Users & Access / Audit Tabs, Not Forced Sequential
**Priority:** P1 | **Suite:** Regression
Steps
1. Open an existing project's own page
2. Click between tabs in a non-sequential order (e.g. Audit, then Overview, then Users & Access)
Expected Result
- All four tabs load correctly regardless of click order — tabs, not a forced sequence, govern project editing (Operating Rules rule 99)
- **Needs live verification — navigation path not yet confirmed, see Gap Verification Note 3/6**

### TC_PRJ_008 - Users & Access Tab Lists Eligible People With Per-Row Grant/Edit/Revoke Actions
**Priority:** P1 | **Suite:** Regression
Steps
1. Open the project's Users & Access tab
Expected Result
- Person, Organisation, Access Profile/Role, Access State, Start/Expiry columns shown
- Grant/Edit/Revoke are per-row actions, not a page-level bulk action (Operating Rules rule 101)
- **Needs live verification — navigation path not yet confirmed, see Gap Verification Note 3/6**

### TC_PRJ_009 - Grant Access From the Project's Own Users & Access Tab Updates the Same Shared Grant Record
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. From Users & Access, click "Grant Access" for an eligible External or Affiliate person not yet granted
2. Complete Start Date and (for Plant Owner) Project Profile
3. Reopen the same person via the global Users module → their tab → Project Access
Expected Result
- Named user, organisation, and profile/role are pre-fixed and read-only on the grant form; Project field always read-only (Operating Rules rule 52)
- The same grant (Project, Profile/Role, Start, Expiry, Status) is visible from the Users module — same underlying record (Operating Rules Section 8.2, "Project>Users&Access" is one of the 4 entry routes)

## 3.2 Functional Test Cases

### TC_PRJ_010 - No Duplicate Edit Button Inside Edit Project
**Priority:** P2 | **Suite:** Regression
Steps
1. Open an existing project → Edit Project
2. Inspect the action buttons
Expected Result
- Only "Save Changes"/Cancel present — no duplicate "Edit" button inside the edit view itself (Operating Rules rule 98)

### TC_PRJ_011 - Edit Project Access Form Uses Correct Heading and Save Button
**Priority:** P2 | **Suite:** Regression
Steps
1. From Users & Access, click "Edit" on an existing granted person's row
Expected Result
- Form heading reads "Edit Project Access — [User Name]"; primary button "Save Changes" (Operating Rules rule 101)
- Distinct from "Grant Project Access", which is new-grant only
- **Needs live verification — navigation path not yet confirmed, see Gap Verification Note 6**

### TC_PRJ_012 - External Link/Remove on an Existing Project Persists Per-Action
**Priority:** P1 | **Suite:** Regression
Steps
1. On an existing project's Externals tab, add a new linked External org, then remove a different already-linked one
Expected Result
- Each add/remove persists immediately on its own action — no page-level "Continue" gating either change (Operating Rules rule 100)

### TC_PRJ_013 - Removing a Linked External Org Is Blocked While Active/Scheduled Grants Exist
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. With a user from a linked External org holding an Active or Scheduled grant on the project, attempt to remove that org's link from the project
Expected Result
- Removal is blocked until the Active/Scheduled grants are resolved (revoked/expired) — only Super Admin can link/unlink External orgs from projects at all (Operating Rules rule 31, Section 6.2)

### TC_PRJ_014 - Only Super Admin Can Link/Unlink External Organisations
**Priority:** P1 | **Suite:** Regression
Steps
1. Log in as Engineer, attempt to add or remove a linked External org on the project's Externals tab
Expected Result
- Action is not available/blocked for Engineer — link/unlink is Super Admin-only (Operating Rules rule 31, Section 5 action matrix)

### TC_PRJ_015 - Engineer Sees Project Details and Externals as Read-Only, but Can Grant/Edit/Revoke for Eligible Users
**Priority:** P1 | **Suite:** Regression
Steps
1. Log in as Engineer, open the project's Overview/Project Details and Externals tabs
2. Then attempt Grant/Edit/Revoke on an already-eligible user in Users & Access
Expected Result
- Project Details and Externals are read-only for Engineer (Operating Rules rule 102)
- Engineer CAN grant/edit/revoke for already-eligible/linked users post-verification (Operating Rules Section 5 action matrix: "already-eligible only")
- Engineer cannot create accounts or assign Drawing Approval Authority
- **Needs live verification — Engineer's reachable navigation into this screen was inconclusive in a prior session, see Gap Verification Note 3**

### TC_PRJ_016 - Project Closure Triggers a Review, Not a Blanket Lockout
**Priority:** P1 | **Suite:** Regression
Steps
1. Close the designated test project (or a dedicated closure-test project)
2. Inspect grant states for a Plant Owner user (Commercial & Technical), a Plant Owner user (Technical Only), an External user, and a TPS Affiliate
Expected Result
- Plant Owner grants of any profile continue unaffected — No expiry, unaffected by closure (Operating Rules Section 9, rule 55; corrected BR-11)
- External/TPS Nominee/Affiliate grants transition to Expired at closure by default
- TPS Engineer/Super Admin keep global access, unaffected

### TC_PRJ_017 - Post-Closure Exception Extension Is Available and Scoped to One User
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. On a closed project, as Super Admin, use "Extend Access" for one External user needing continued commissioning/punch-list support
2. Set a fixed expiry + reason
Expected Result
- The project stays closed; only that user's access extends with the fixed expiry (Operating Rules rule 56)
- Reason is required and recorded in Audit Log

### TC_PRJ_018 - Project Creation Ends With Named-User Selection and "Not Granted" Defaults
**Priority:** P2 | **Suite:** Regression
Steps
1. Complete a full project creation through Step 3 without granting any access
2. Finish project creation
3. Open Users & Access on the newly created project
Expected Result
- Every eligible person still shows "Not Granted" — creating/linking an organisation or finishing the wizard never grants access by itself (Operating Rules rule 2/AC-10)

### TC_PRJ_019 - Audit Tab Records Project-Level Access Changes
**Priority:** P2 | **Suite:** Regression
Steps
1. Grant or revoke access to a user from the project's Users & Access tab
2. Open the project's Audit tab
Expected Result
- Entry recorded with event type, affected user, before/after values, effective dates, actor, timestamp, reason, originating route ("Project>Users&Access") — Operating Rules rule 108

### TC_PRJ_020 - A Plant Owner User's Project Profile Can Be Set/Edited From the Project's Own Users & Access Tab
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. From Users & Access, use "Set Access" on an eligible Plant Owner user, select Project Profile (Commercial & Technical or Technical Only) and Start Date
2. Reopen the same user from the Plant Owner org's own Users tab
Expected Result
- Grant created and visible identically from the org's own Users tab — one shared record across the entry route

## 3.3 Negative Test Cases

### TC_PRJ_021 - Create Project Blocked With Step 1 Mandatory Fields Missing
**Priority:** P1 | **Suite:** Regression
Steps
1. Leave Project Name, Plant Owner, or Stage blank on Step 1
2. Attempt to proceed/Continue
Expected Result
- Continue/Save&Continue is not available until Step 1's mandatory fields are valid (Operating Rules rule 97, AC-10)

### TC_PRJ_022 - Non-Super-Admin Cannot Create or Edit Project Details
**Priority:** P1 | **Suite:** Regression
Steps
1. Log in as Engineer (or any non-Super-Admin/non-Engineer role reachable), attempt to create a new project or edit an existing project's Project Details
Expected Result
- Action blocked/unavailable — create/edit Project Details is Super Admin-only (Operating Rules Section 5 action matrix)

### TC_PRJ_023 - No Backdated Access Start Date Accepted
**Priority:** P2 | **Suite:** Regression
Steps
1. On Grant Access from the project's Users & Access tab, attempt to enter a Start Date before today (or before the approval date)
Expected Result
- Submission blocked or the date is rejected — access never starts before approval (Operating Rules rule 51)

### TC_PRJ_024 - An Ineligible Person Cannot Be Granted Access on the Project
**Priority:** P2 | **Suite:** Regression
Steps
1. Attempt to grant project access (via any route) to a person who is neither a Plant Owner user under the selected owner, a user under a linked External org, nor an active TPS Affiliate
Expected Result
- The person does not appear as selectable/eligible on the project's Users & Access grant form

## 3.4 Edge Cases

### TC_PRJ_025 - A Project With Zero Linked External Organisations Displays Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Create/open a project with zero linked External orgs
2. Inspect the Externals tab and Step 3's eligible-person list
Expected Result
- Empty state shown correctly (no crash); Step 3 still lists Plant Owner users and active Affiliates even with zero linked Externals

### TC_PRJ_026 - A Project With Zero Eligible Users Completes Creation Without Error
**Priority:** P3 | **Suite:** Regression
Steps
1. Create a project under a brand-new Plant Owner org that has zero users and link zero External orgs
2. Complete Step 3 with an empty eligible-person list
Expected Result
- Wizard completes without error; project is created with 0 users w/ access

### TC_PRJ_027 - Same Person/Project Grant Is Not Duplicated Across All Three Non-Project Entry Points Plus the Project Route
**Priority:** P2 | **Suite:** Regression
Steps
1. Grant the same user access to the same project from the Project's Users & Access tab
2. Immediately attempt the same grant again from the Users module → the person's Project Access
Expected Result
- Only one grant record exists afterward — the second action edits the existing record rather than creating a second one (Operating Rules rule 48/Section 8.2)

### TC_PRJ_028 - Editing Dates Post-Save Is Read-Only for Engineer, Amendable by Super Admin With Reason
**Priority:** P2 | **Suite:** Regression
Steps
1. As Engineer, attempt to amend a saved grant's Start/End Date
2. As Super Admin, amend the same dates with a reason
Expected Result
- Engineer: dates are read-only post-save
- Super Admin: can amend with reason + audit trail entry (Operating Rules rule 50)

### TC_PRJ_029 - A Project With a Large Number of Linked Externals and Eligible Users Displays Correctly
**Priority:** P3 | **Suite:** Regression
Steps
1. Link 5+ External organisations across different roles to one test project
2. Open Step 3 / Users & Access
Expected Result
- All eligible users from every linked org are listed without truncation or cross-row data bleed

---

# 4. Users

## 4.1 Positive Test Cases

### TC_USR_001 - Users Module Loads With 3 Tabs and Correct Per-Tab Filters
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Super Admin → Access Management → Users
2. Inspect the tab bar, then each tab's filters
Expected Result
- Exactly 3 tabs: Plant Owners, Externals, TPS; each loads its list without error
- Plant Owners tab filters: Organisation, Account Status, Project Access
- Externals tab filters: Organisation Role, Organisation, Project Access
- TPS tab filters: Access Profile, Project Scope, Account Status

### TC_USR_002 - Manage Account Tab Structure Differs Correctly by Role (Grant-Based Roles vs. Global TPS)
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for a Plant Owner or External user
2. Separately, open Manage Account for a TPS Super Admin (repeat for Engineer)
Expected Result
- Plant Owner/External: tabs Profile, Project Access, Audit
- Super Admin/Engineer: only account/profile information — no Project Access/Manage Access configuration tab appears, since these roles already have global access from account creation (Operating Rules rule 20–21)

### TC_USR_003 - Entry Point A (Organisation-First) Locks Organisation Group and Pre-Fills Organisation
**Priority:** P1 | **Suite:** Regression
Steps
1. Open a specific Plant Owner organisation's own Users tab → Add User (repeat for a specific External org)
Expected Result
- Organisation Group shows "Plant Owner • locked" (or "External • locked")
- Organisation is locked/pre-filled to the specific company — not a selectable dropdown

### TC_USR_004 - Entry Point B (Users-Module-First) Locks Organisation Group but Makes Organisation a Selectable Dropdown
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Users → Plant Owners tab → Add User (repeat for Externals tab)
Expected Result
- Organisation Group locked to the active tab's family
- Organisation is a selectable dropdown that must be explicitly chosen, unlike Entry Point A
- For Externals: Organisation Role auto-populates as "[Role] • inherited" once an organisation is selected

### TC_USR_005 - Entry Point A and Entry Point B Produce Identical Account Defaults (Plant Owner)
**Priority:** P1 | **Suite:** Regression
Steps
1. Via Entry Point A, create "Automation Testing Users PlantOwner CRUD" with Identity & Login fields
2. Via Entry Point B, create "Automation Testing Users PlantOwner EntryB" with the same fields
Expected Result
- Both accounts produce identical default state: Account Status, T2 Master Data entitlement, "No project access" — the two entry points produce the same account shape (Users_Module_Creation_Flow_DevNote.md)

### TC_USR_006 - Adding a TPS User (Only Entry Point) and Access Profile Options
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Open Users → TPS tab → Add User
Expected Result
- Organisation Group and Organisation both locked/fixed to "TPS" — no Entry-Point-A-style contextual route exists for TPS (only one TPS organisation)
- Access Profile dropdown offers exactly: Super Admin, Engineer, Affiliate

### TC_USR_007 - Super Admin/Engineer Get Global Project Scope Immediately at Creation
**Priority:** P1 | **Suite:** Regression
Steps
1. Create a new TPS user with Access Profile = Engineer (repeat for Super Admin)
Expected Result
- Project Scope shows "Global" immediately upon creation — no separate grant action required (Operating Rules rule 13)
- Super Admin has full Master Data administration; Engineer is view-only

### TC_USR_008 - A New TPS Affiliate Account Is Created "Eligible, Not Granted"
**Priority:** P1 | **Suite:** Regression
Steps
1. Create a new TPS user with Access Profile = Affiliate and a Job Function
Expected Result
- Project Scope shows "eligible, not granted" — not Global; Master Data shows "T1 BASE"
- Global Search shows T1 base content only until a project grant is explicitly approved (Operating Rules Section 4.1, "Affiliate always eligible but never auto-granted")

### TC_USR_009 - Invitation Pending → Active Requires Only First-Login Password Change (No Invitation Email), Verified Across All 3 Tabs
**Priority:** P1 | **Suite:** Regression
Steps
1. Create a Plant Owner user and an External user, each with a Temporary Password
2. Log in as each for the first time using the Temporary Password and complete the forced password change
Expected Result
- Both transition Invitation Pending → Active purely from this step, with no invitation/activation email anywhere in the flow — matching `user-stories/User_Management_Module_TestCases.md` TC_AM_050/TC_AM_051 and Operating Rules rule 35/Section 7.2

### TC_USR_010 - Manage Account Screen Title and Primary Button
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for any existing test user (excluding Super Admin/Engineer)
Expected Result
- Screen title "Manage Account" (not "Edit User"); primary action button "Save Changes"

### TC_USR_011 - Grant Project Access / Manage Access Is Reachable From a Person's Own Record for All Grant-Based Roles
**Priority:** P1 | **Suite:** Regression
Steps
1. Open a Plant Owner user's, an External user's, and a TPS Affiliate user's own record
2. Locate the Project Access / Manage Access action on each
Expected Result
- All three expose a Project Access tab/action
- Super Admin and Engineer records do NOT expose this tab (per TC_USR_002)

### TC_USR_012 - Manage Account Page Loads Showing Profile / Project Access / Audit Tabs for Grant-Based Roles
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Open any existing Plant Owner or External user → Manage Account
Expected Result
- 3 tabs shown: Profile, Project Access, Audit — no separate "Requests" tab on this specific 3-tab live build (matches confirmed live finding); cross-reference §5 for the Access Renewals module's own Requests-tab requirement gap

## 4.2 Functional Test Cases

### TC_USR_013 - Organisation Field Is Locked/Read-Only on Manage Account (All Families)
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for a Plant Owner user, then an External user, then a TPS user
2. Attempt to change Organisation on each
Expected Result
- Organisation is locked/read-only in all three cases

### TC_USR_014 - Email Is Read-Only After Account Creation
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for any existing user, attempt to edit Email
Expected Result
- Email is read-only — unique login identity and audit reference, immutable post-creation (client feedback tracker 9b)

### TC_USR_015 - No Temporary Password Field Exists in Manage Account
**Priority:** P2 | **Suite:** Regression
Steps
1. Open Manage Account for any existing user, inspect the full form
Expected Result
- No Temporary Password field present — creation-only field (client feedback tracker 9c)

### TC_USR_016 - Editable Fields on Manage Account
**Priority:** P1 | **Suite:** Regression
Steps
1. Edit First Name, Last Name, Contact Number for a test user, click Save Changes
Expected Result
- All three editable and persist; Organisation Group, Organisation, Email unchanged

### TC_USR_017 - No Editable Tier (T1/T2/T3) Field Exists on Manage Account for Any Role
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account for a Plant Owner user, an External user, and a TPS Affiliate user in turn
2. Inspect all visible fields on each
Expected Result
- No editable "Tier"/"Plan" (T1/T2/T3) field present on any of the three (client feedback tracker 9e, Operating Rules Section 7.1)
- If the live build shows a "Plan: Tier-1/Tier-2" dropdown (previously observed on TPS Affiliate accounts), log this explicitly as a confirmed deviation — do not treat as expected/passing

### TC_USR_018 - Optional Read-Only Access Summary on Manage Account
**Priority:** P3 | **Suite:** Regression
Steps
1. Open Manage Account for a user with at least one active project grant, look for "Access Summary"
Expected Result
- If present: shows Organisation group, applicable profile/inherited role, Global Search entitlement, and individually granted projects — all read-only

### TC_USR_019 - TPS Access Profile (Role) Is Not Editable After Creation
**Priority:** P1 | **Suite:** Regression
Steps
1. Open Manage Account/Edit for an existing TPS Affiliate account, inspect the Role/Access Profile field
Expected Result
- Access Profile locked/non-editable (matching Organisation Group lock pattern)
- If the live build shows an editable "Role" dropdown (a previously flagged deviation), log as a confirmed defect — do not verify a scope-widening role change (e.g. Affiliate → Engineer) actually succeeds, since that itself would be a bug

### TC_USR_020 - Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending" (All 3 Families)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Immediately after creating a new test user via each of the 3 tabs, before any login, attempt Grant Project Access / Manage Access
Expected Result
- Grant created successfully for all three organisation families — first login/password change is not a prerequisite (client feedback tracker section 5, Q2)

### TC_USR_021 - Account Status Values and Correct Transition Order
**Priority:** P1 | **Suite:** Regression
Steps
1. Inspect Account Status on a newly created user, then after first login, then after Suspend, then after Disable
Expected Result
- Values observed, in order: Invitation Pending → Active → Suspended → Disabled; no other value ever shown

### TC_USR_022 - Disable Account Replaces Delete User in All 3 Tabs
**Priority:** P1 | **Suite:** Regression
Steps
1. Inspect row-level actions in Plant Owners, Externals, and TPS tabs
Expected Result
- "Disable Account" is the action shown in all three tabs — no "Delete User" affordance anywhere

### TC_USR_023 - Disabling an Account Blocks Login Immediately and Silently
**Priority:** P1 | **Suite:** Regression
Steps
1. Disable a test account
2. Attempt to log in as that user
Expected Result
- Login blocked immediately; no customer-facing notification sent; account and grant history retained and visible for audit

### TC_USR_024 - Suspended Blocks Login but Preserves Stored Grants
**Priority:** P1 | **Suite:** Regression
Steps
1. Set a test user's Account Status to Suspended, attempt login
2. Re-check their project grants in the admin UI
Expected Result
- Login blocked; grants remain stored/visible, just not effective while suspended

### TC_USR_025 - Account Status Is Independent of Project Grant Status
**Priority:** P1 | **Suite:** Regression
Steps
1. Take a user who is Account Active but whose specific project Grant Status is Expired or Revoked
2. Attempt to access that project's content
Expected Result
- Access denied for that project despite Account Active — both Account Active AND Grant Active must hold, except for globally-scoped TPS profiles (Operating Rules rule 15)

### TC_USR_026 - A User Created via an Org's Own Users Tab Appears Identically in the Corresponding Global Users Tab
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Create a user from a Plant Owner org's own Users tab (repeat for External)
2. Navigate to Access Management → Users → the corresponding tab
Expected Result
- Same single record appears with identical Name, Organisation, Project Access, Account Status — editing from either view updates the same record

### TC_USR_027 - Granting Access via the Users Module Reflects Back on the Originating Organisation's Own Users Tab
**Priority:** P2 | **Suite:** Regression
Steps
1. From Users → Plant Owners tab (or Externals tab), grant a user project access via Manage Access
2. Navigate to the originating organisation's own Users tab
Expected Result
- The same grant is reflected there identically — same underlying record, viewed from a different entry point

### TC_USR_028 - A Grant Created via the Project Route Is Visible From the Users Module
**Priority:** P1 | **Suite:** Regression
Steps
1. From a Project's own Users & Access tab, grant access to an eligible person
2. Open the same person via Access Management → Users → their tab → Project Access
Expected Result
- Identical grant record visible — Person, Project, Applicable Profile/Role, Start, Expiry Rule, Calculated Expiry, Grant Status all match exactly

### TC_USR_029 - No Duplicate/Conflicting Grant Records Are Created Across Entry Points
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to grant the same user access to the same project from two different entry points in quick succession (e.g. Organisation route, then immediately the Users-module route)
Expected Result
- Only one grant record exists afterward — the second action edits the existing record rather than creating a second one

### TC_USR_030 - Audit "Changed By" Shows Name + Role Format and Excludes Routine Login
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Disable a test account (generates an audit entry)
2. Open the relevant Audit tab
3. Separately, log in normally as a test user and recheck the Audit tab
Expected Result
- Changed By column shows "<Person Name> · <Role>"
- Column header reads "Project / Scope" (not "Module"); account-level entries show literal "Account"
- The routine login does NOT produce a new Audit entry — Last Sign-In updates on the user's own profile only (client feedback tracker 2e)

### TC_USR_031 - System-Triggered Events Show "Live Access System" as Changed By
**Priority:** P2 | **Suite:** Regression
Steps
1. Trigger a system-driven event (e.g. automatic expiry or project-closure-driven access change) affecting a test user
2. Inspect the resulting Audit entry
Expected Result
- Changed By shows the literal string "Live Access System", not a blank value or a TPS user's name (client feedback tracker 2c)

### TC_USR_032 - Global Audit Log (ADMIN Section) Is Visible to Super Admin Only
**Priority:** P2 | **Suite:** Regression
Steps
1. Log in as Super Admin, confirm the global Audit Log is reachable from the sidebar
2. Log out, log in as Engineer, attempt to reach the same Audit Log
Expected Result
- Super Admin can view it; Engineer (and all other non-Super-Admin roles) are blocked, per Operating Rules rule 110 and client feedback tracker 2d

### TC_USR_033 - Dates Across the Users Module Use the Confirmed Global Date Format
**Priority:** P3 | **Suite:** Regression
Steps
1. Inspect Last Sign-In, a project grant's Start Date, and its calculated Expiry
Expected Result
- All dates display as "13 Aug 2026" with "| Expires 13 Feb 2028" style suffix where applicable — not a raw ISO string

## 4.3 Negative Test Cases

### TC_USR_034 - Duplicate Email Is Rejected on an Active Account (Any Organisation Family)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Attempt to create a second account (any tab) using an email already tied to an active test account in a different tab
Expected Result
- Save blocked with a duplicate-email validation error, regardless of which tab the attempt is made from (Operating Rules rule 36)

### TC_USR_035 - Duplicate Email on a Disabled Account Triggers the "Open Account" Flow, Not a Plain Error
**Priority:** P1 | **Suite:** Regression
Steps
1. Disable a dedicated test account
2. Attempt to create a brand-new account, in any tab, using that same now-disabled account's email
3. Click "Open Account"
Expected Result
- Shows "An existing disabled account uses this email. Open the account to review and reactivate it." with an "Open Account" button
- No new account created; clicking "Open Account" navigates to the existing account without altering its org/role

### TC_USR_036 - Mandatory Field Validation Is Identical Across All 3 Add User Forms
**Priority:** P2 | **Suite:** Regression
Steps
1. Attempt to submit Add User with First Name, Last Name, Email, or Temporary Password blank — repeat once each for Plant Owners, Externals, TPS tabs
Expected Result
- Same blocking + inline validation on all 3 tabs (plus Access Profile*/Job Function* required on the TPS tab)

### TC_USR_037 - Organisation Group Cannot Be Changed on Any Existing Account
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to change Organisation Group on an existing Plant Owner, External, and TPS user via any available edit path
Expected Result
- Locked/non-editable in all three cases, no hidden edit path

### TC_USR_038 - Reusing an Active Account's Email Under a Different Organisation Is Blocked
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to create a new account under a different Organisation Group using an email tied to an existing ACTIVE account
Expected Result
- Blocked with a plain duplicate-email validation error — "Open Account" applies only to disabled accounts

### TC_USR_039 - A Non-Super-Admin Cannot Perform Master Data Release Actions Reachable From This Module
**Priority:** P2 | **Suite:** Regression
Steps
1. Log in as Engineer (or any non-Super-Admin), attempt any Master Data administration action surfaced from the Users module context
Expected Result
- Action blocked for all roles except Super Admin

## 4.4 Edge Cases

### TC_USR_040 - Re-Registering With a New Email After Disabling an Old Account Creates a Fully Separate Record
**Priority:** P2 | **Suite:** Regression
Steps
1. Disable a test account tied to email A
2. Create a brand-new account using a different email B but otherwise-identical name/details, under a different organisation
Expected Result
- New account (email B) created as a fully separate record; original disabled account (email A) remains disabled, unchanged, never merged or reactivated into the new org

### TC_USR_041 - Reactivating a Disabled Account Restores Only Its Original Org/Role
**Priority:** P2 | **Suite:** Regression
Steps
1. Reactivate a disabled test account via "Open Account"
Expected Result
- Returns to Active with exactly the same Organisation Group, Organisation, and role/profile it had before — no org/role change occurs

### TC_USR_042 - A User With Zero Project Grants Displays Correctly in All 3 Tabs
**Priority:** P3 | **Suite:** Regression
Steps
1. Inspect a newly created Plant Owner, External, and TPS Affiliate user, each with zero grants
Expected Result
- All three display "0 projects" (or equivalent) without error, correct Master Data entitlement per org-family default

### TC_USR_043 - Long Input Strings and Special Characters Handled Safely
**Priority:** P3 | **Suite:** Regression
Steps
1. Create a test user with a 100+ character First/Last Name via Entry Point B
2. Separately create a test user using special characters (accented, apostrophes, emoji)
Expected Result
- All values save without server error; both listing and Manage Account screen handle gracefully; no script executes, no corruption

### TC_USR_044 - A Disabled Account Re-Entry Attempt With the Same Email Is Handled Consistently on Repeated Attempts
**Priority:** P3 | **Suite:** Regression
Steps
1. Attempt to create a new account with a disabled account's email twice in a row (do not complete "Open Account" either time)
Expected Result
- Both attempts show the identical "Open Account" prompt; no degradation to a plain error; no duplicate account created

### TC_USR_045 - Switching Between the 3 Tabs Preserves Correct Form State on Add User
**Priority:** P3 | **Suite:** Regression
Steps
1. Open Plant Owners tab → Add User, partially fill the form, switch to Externals tab, reopen Add User
Expected Result
- External tab's Add User form starts fresh with Organisation Group locked to "External" — no leftover state bleeds in

### TC_USR_046 - "Set Access" and "Grant Access" Actions — Functional Distinction or Confirmed Duplicate
**Priority:** P3 | **Suite:** Regression
Steps
1. Locate both a "Set Access" and a "Grant Access" action for the same or different record types
2. Exercise each and compare resulting behavior
Expected Result
- Document actual observed behavior. Per `Users_Module_Creation_Flow_DevNote.md` section 4, no functional distinction has been confirmed — **OPEN QUESTION**, log findings rather than asserting expected pass/fail

---

# 5. Access Renewals

> Cases below are reorganized from `tests/access_renewals_module/Access_Renewals_Module_TestCases.md` (TC_AR_001–060) into the 4-category structure, condensed and re-tagged with Priority/Suite; the KNOWN GAP/DEFECT markers from that source file are preserved.

## 5.1 Positive Test Cases

### TC_AR_001 - Access Renewals Sidebar Entry and Dashboard Counters (Submitted View)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Super Admin, inspect ACCESS MANAGEMENT sidebar section
2. Open Access Renewals (default/Submitted view)
Expected Result
- "Access Renewals" entry present, navigates to the dashboard
- Three counters shown: Pending, Expiring in 30 days, Expired today; header confirms this is the pending/submitted queue, distinct from history

### TC_AR_002 - Renewal History Dashboard Counters
**Priority:** P2 | **Suite:** Regression
Steps
1. Open Access Renewals → Renewal History
Expected Result
- Three counters shown: Approved, Rejected, Total decisions; counters match table row counts exactly

### TC_AR_003 - Requests Tab Presence on User's Own Profile (Q3)
**Priority:** P1 | **Suite:** Regression
Steps
1. Log in as any External or TPS Affiliate user, open Profile, inspect the tab bar
Expected Result
- Tab bar including Profile | Project Access | Requests present (client-confirmed requirement, Q3)
- **KNOWN GAP:** if only Profile | Project Access appear, record as an open gap — do not mark passing

### TC_AR_004 - Submit From an Expired Grant (External)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as an External user with an EXPIRED grant on the designated test project
2. Navigate to Profile → Project Access → [expired row] → Renew
3. Confirm read-only current access info shown; enter Requested Start and Reason, Submit
Expected Result
- Request appears in Access Renewals → Submitted queue
- Original grant remains EXPIRED — submitting does NOT restore access by itself (Operating Rules Section 10.1)

### TC_AR_005 - Submit From an Expiring (Not Yet Expired) Grant
**Priority:** P1 | **Suite:** Regression
Steps
1. Repeat TC_AR_004 for a user whose grant shows "Expiring" (≤30-day window), not yet expired
Expected Result
- Request submits successfully; grant stays ACTIVE/EXPIRING (not forced to Expired) until Super Admin decides

### TC_AR_006 - TPS Affiliate Can Also Submit a Renewal Request
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as a TPS Affiliate user with an expired/expiring grant, navigate to Profile → Project Access → Renew
Expected Result
- Same self-service Renew flow available, behaves identically to the External case (Operating Rules rule 60, "same self-service renewal flow as External")

### TC_AR_007 - Submitted Request Visible on User's Own Requests Tab (Q3)
**Priority:** P2 | **Suite:** Regression
Steps
1. After submitting, return to Profile → Requests
Expected Result
- Request appears with Status = Pending, outcome "Awaiting TPS review"; View action shows original submitted details (Requested Start, Reason) exactly as entered
- **KNOWN GAP** if the Requests tab/detail view does not exist — record against Q3

## 5.2 Functional Test Cases

### TC_AR_008 - Request Form Keeps Profile/Role Unchanged
**Priority:** P1 | **Suite:** Regression
Steps
1. Open the Renew form for a user with a specific profile/role, inspect all visible fields
Expected Result
- No profile/role/category selector anywhere on the form; only Requested Start and Reason entered (Operating Rules rule 1)

### TC_AR_009 - Requester Cannot Fill or See TPS Decision Fields (Q4)
**Priority:** P1 | **Suite:** Regression
Steps
1. On the Renew submission form, inspect all fields available to the requester
Expected Result
- Renewal Start and Decision Note are NOT present — Super-Admin-only fields, filled during review, never pre-filled from submission (Operating Rules rule 65, Q4)

### TC_AR_010 - Submit Renewal Requests for Multiple Expired Projects Simultaneously (Q2)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. As an External user with two+ expired/expiring project grants, submit a renewal request on the first, then without waiting for a decision submit a second on the second project
Expected Result
- Both accepted independently as two separate Pending entries, each tagged to its own project; neither blocks the other (Q2)

### TC_AR_011 - Review a Pending Request Shows Correct Read-Only Context
**Priority:** P1 | **Suite:** Regression
Steps
1. As Super Admin, open a pending renewal request
Expected Result
- Read-only context shown: user, org/role, project, current role-based access, expired/expiring date, requester's Reason and Requested Start
- No profile/role/category field editable on this screen

### TC_AR_012 - Approve a Pending Renewal Request
**Priority:** P1 | **Suite:** Regression
Steps
1. Enter Renewal Start and a Decision Note, click Approve Renewal
Expected Result
- New Expiry calculated and displayed before confirming
- Request moves Submitted queue → Renewal History as APPROVED with new Start/Expiry; grant's Access State updates (e.g. EXPIRED → ACTIVE/SCHEDULED)
- Access scope/category (profile/role) remains completely unchanged (Operating Rules rule 66)

### TC_AR_013 - Reject a Pending Renewal Request
**Priority:** P1 | **Suite:** Regression
Steps
1. Open a pending request and click Reject
Expected Result
- Request moves to Renewal History as REJECTED, New Start/Expiry shown as "—"; underlying grant remains in prior state, unaltered

### TC_AR_014 - Decision Note Required on Approval
**Priority:** P2 | **Suite:** Regression
Steps
1. Attempt to click Approve Renewal with Decision Note blank
Expected Result
- Submission blocked with inline validation requiring Decision Note

### TC_AR_015 - Fixed-Expiry Override Checkbox and Post-Closure Exception Renewal
**Priority:** P1 | **Suite:** Regression
Steps
1. On the TPS Decision panel, check "Set a fixed expiry instead of the standard term", enter a Fixed Expiry Date
2. Using a CLOSED test project, submit and approve a renewal for a user needing continued commissioning/punch-list access, citing the reason in the Decision Note
Expected Result
- Conditional Fixed Expiry Date field appears/becomes required; approving stores the TPS-specified date instead of the system default
- Dated post-closure exception is approved even though the project is closed; exception reason recorded distinctly in Decision Note/Audit Log (Operating Rules rule 56)

### TC_AR_016 - Only Super Admin Can Approve/Reject (Q5)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as Engineer, attempt to open a pending renewal request and locate Approve/Reject controls
Expected Result
- Engineer must not be able to approve/reject any request (Operating Rules rule 11/Section 5, client-confirmed Q5)
- Record whether Engineer can view read-only or cannot reach the module at all — either is acceptable as long as no decision action is exposed

### TC_AR_017 - "Review Next Request" and "View Latest" Shortcuts
**Priority:** P3 | **Suite:** Regression
Steps
1. From the Submitted queue, click "Review next request" without selecting a row, decide, click again
2. From Renewal History, click "View Latest", decide a new request, click again
Expected Result
- "Review next request" opens the same TPS Decision panel and advances to the next remaining Pending item after each decision
- "View Latest" opens a strictly read-only detail view of the most recently decided entry and updates after each new decision

### TC_AR_018 - Pending Count Reflects Only User-Submitted Requests; Expiring/Expired Counts Are Monitoring-Only
**Priority:** P1 | **Suite:** Regression
Steps
1. Compare the Pending counter/list against grants that are simply Expiring/Expired with no request submitted
Expected Result
- Pending contains only actual submitted requests — an expiring/expired grant with no request never appears in it (Operating Rules rule 64)
- "Expiring in 30 days"/"Expired today" are informational only, no queue entry required

### TC_AR_019 - Renewal History Is Read-Only/Final; User Can Resubmit After Rejection
**Priority:** P2 | **Suite:** Regression
Steps
1. Attempt to edit/re-review a completed (Approved or Rejected) entry
2. After a Rejected decision, have the same user submit a new request on the same still-expired grant
Expected Result
- No action available to reopen/change a completed decision (Operating Rules rule 67)
- New request accepted into Pending queue; History retains both the prior Rejected entry and, once decided, the new entry as separate rows

### TC_AR_020 - Expired-Access Project Remains Visible in Projects Module, Locked, With a Renew Shortcut (Q1)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Log in as a user with an EXPIRED grant on the designated test project, open the Projects module
2. Locate the Renew shortcut on the locked entry, click it
Expected Result
- Project is still listed, shown locked, with an "Access Expired" label — not hidden entirely (client-confirmed Q1)
- **KNOWN DEFECT:** if the project does not appear at all (e.g. "No projects found matching your filters"), this contradicts Q1 — record as a defect, do not mark passing
- Renew shortcut opens the same Renew form as Profile → Project Access → Renew, without separate navigation; **KNOWN GAP** if absent

### TC_AR_021 - Expiring (Not Yet Expired) Project Remains Fully Accessible in Projects Module
**Priority:** P2 | **Suite:** Regression
Steps
1. Log in as the user with an EXPIRING (not expired) grant, open Projects module
Expected Result
- Project appears normally (not locked) — only an EXPIRED grant triggers the locked treatment

### TC_AR_022 - Renewal Requests Originate From an Existing Grant Shown in the Users Module and Update the Same Grant
**Priority:** P1 | **Suite:** Regression
Steps
1. Open a user's record via Users → their tab → Project Access, locate an expired/expiring row, note the Renew action
2. Approve a renewal for that grant
3. Re-open the same user's Project Access
Expected Result
- Renew action carries forward the exact same grant context (Project, current profile/role, expiry) — not a separate record
- After approval, the same grant row shows the new Start/Expiry and updated Access State

### TC_AR_023 - Approval Does Not Alter Profile/Role/Category Scope Visible Elsewhere
**Priority:** P1 | **Suite:** Regression
Steps
1. Before approving, note the user's Organisation Role/Access Profile category set on Manage Account/Profile
2. Approve the renewal, re-check the same fields
Expected Result
- All profile/role/category values identical before and after approval

### TC_AR_024 - A Renewal Decision Is Recorded in the Global Audit Log
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. Approve (or reject) a renewal request
2. Open the global Audit Log (ADMIN section)
Expected Result
- Entry exists recording the decision, Changed By (Super Admin), Affected User, Project, before/after Details

### TC_AR_025 - Renewed/Extended Grant Re-Surfaces in Global Search Immediately
**Priority:** P2 | **Suite:** Regression
Steps
1. Confirm a user's content is excluded from Global Search while their grant is EXPIRED
2. Approve their renewal, search again as that user
Expected Result
- Project's permitted content becomes visible in Global Search again immediately — no stale entitlement caching (Operating Rules rule 90)

### TC_AR_026 - Happy Path: External User, Expired Grant, Approved (Full Lifecycle)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. As the External user with an EXPIRED grant, submit a renewal (Requested Start + Reason)
2. Confirm grant still EXPIRED and content still inaccessible
3. As Super Admin, open the request, enter Renewal Start + Decision Note, confirm calculated Expiry, Approve Renewal
4. Confirm request in Renewal History as APPROVED; confirm Users module shows the same grant ACTIVE with new dates
5. Log back in as the user, confirm project accessible again
Expected Result
- Every step succeeds in sequence; end state: grant ACTIVE with new Start/Expiry, profile/role unchanged throughout, request closed in History, access restored only after approval — never before

### TC_AR_027 - Happy Path: TPS Affiliate User, Expired Grant, Approved
**Priority:** P1 | **Suite:** Regression
Steps
1. Repeat TC_AR_026 exactly, substituting a TPS Affiliate user
Expected Result
- Identical end-to-end outcome; Organisation column on Super Admin side correctly shows "TPS • Affiliate" throughout

### TC_AR_028 - Happy Path: Post-Closure Exception, Approved With Fixed Expiry
**Priority:** P2 | **Suite:** Regression
Steps
1. With the test project CLOSED, submit a renewal request as normal for a user needing continued support
2. As Super Admin, approve with Renewal Start, "Set a fixed expiry" checked, Fixed Expiry Date, and a Decision Note citing the reason
Expected Result
- Renewal History shows APPROVED with the exact fixed expiry entered (not the 18-month default); grant is ACTIVE despite the project being CLOSED; exception reason visible in Decision Note/Audit Log

## 5.3 Negative Test Cases

### TC_AR_029 - Required Fields on the Renewal Request Form
**Priority:** P1 | **Suite:** Regression
Steps
1. Attempt to submit a renewal request with Requested Start or Reason blank
Expected Result
- Form blocks submission; both fields marked required with inline validation

### TC_AR_030 - Submitting a Request Does NOT Restore Access
**Priority:** P1 | **Suite:** Regression
Steps
1. Submit a renewal request per TC_AR_004
2. Immediately attempt to access the previously-expired project's content as that user
Expected Result
- Access remains denied — the request alone has no effect until Super Admin approves it

### TC_AR_031 - Approval Never Widens Access Scope
**Priority:** P1 | **Suite:** Regression
Steps
1. Approve a renewal for a user with a narrow category set, re-inspect permitted categories after approval
Expected Result
- Permitted categories identical to before — only dates changed

### TC_AR_032 - Plant Owner Grants Never Appear in the Renewal Queue or Alerts
**Priority:** P1 | **Suite:** Regression
Steps
1. Inspect a Plant Owner user's Commercial & Technical/Technical Only grants
2. Check Expiring/Expired counters and the Submitted queue for any reference to these grants
Expected Result
- Plant Owner grants of any profile never generate a renewal-required state, alert, or queue entry (Operating Rules Section 10.1 — "not Plant Owner, no expiry"; Operating Rules Section 17's flagged UI correction: Renewal control must never appear for any Plant Owner grant)

### TC_AR_033 - Rejecting a Renewal Does Not Silently Alter the Grant
**Priority:** P2 | **Suite:** Regression
Steps
1. Reject a pending request, re-inspect the underlying grant record immediately after
Expected Result
- Grant remains exactly in its prior expired/unrenewed state — no start/expiry field modified by rejection

### TC_AR_034 - Non-Super-Admin Cannot Approve via Direct Action (Q5)
**Priority:** P1 | **Suite:** Sanity+Regression
Steps
1. As Engineer (or any reachable non-Super-Admin role), attempt to trigger Approve/Reject on a pending request by any available UI path
Expected Result
- Action blocked/unavailable in every case — approval capability is exclusively Super Admin's

### TC_AR_035 - A Disabled Account Cannot Submit or Have Renewal Requests Actioned Normally
**Priority:** P2 | **Suite:** Regression
Steps
1. Disable a test user's account while they have a pending renewal request
2. Attempt to have that user log in and view Requests; attempt to Approve the now-orphaned request as Super Admin
Expected Result
- Login blocked immediately (global Disable kill switch)
- Super Admin review remains possible for audit/closure, but approval must not re-enable login — Account Status and Grant Status remain governed independently

## 5.4 Edge Cases

### TC_AR_036 - Renewal Scope Is Strictly Single-Project
**Priority:** P2 | **Suite:** Regression
Steps
1. On a user with grants on multiple projects (one active elsewhere, test project expired), submit and approve a renewal for the test project only
Expected Result
- The other project's grant for the same user remains completely unaffected

### TC_AR_037 - Full Grant Lifecycle State Transition
**Priority:** P2 | **Suite:** Regression
Steps
1. Track a single grant through: SCHEDULED → ACTIVE → EXPIRING (warning) → EXPIRED → renewal requested → PENDING → APPROVED → back to ACTIVE with new dates
Expected Result
- Each transition matches the documented model; "Expiring" is a calculated UI warning, never a stored status value on its own (Operating Rules Section 8.3)

### TC_AR_038 - Access Renewals and Internal Access Reviews Never Overlap
**Priority:** P3 | **Suite:** Regression
Steps
1. Confirm Access Renewals (user-facing) is distinct from internal Access Reviews (no sign-in 120 days, email delivery failed, suspend/disable)
Expected Result
- No overlap in queues either direction

### TC_AR_039 - Second Pending Request for the SAME Grant Before the First Is Decided
**Priority:** P3 | **Suite:** Regression
Steps
1. Submit a renewal request for a grant
2. Attempt a second request for the SAME still-pending grant before Super Admin decides on the first
Expected Result
- Only one Pending request per grant at a time is the documented rule (Operating Rules Section 10.1) — document actual behavior: blocked with "request already pending", or accepted (flag as gap if so); also check whether the row's Renew action visually indicates a pending request already exists

### TC_AR_040 - Post-Closure Fixed Expiry Does Not Change the Default Term for Other Users
**Priority:** P3 | **Suite:** Regression
Steps
1. Approve one user's post-closure renewal with a fixed expiry exception
2. Check a second, unrelated user's still-pending/decided renewal on the same closed project
Expected Result
- The fixed-expiry exception applies only to the specific grant it was approved for (Operating Rules rule 56)

### TC_AR_041 - Expiring Grant Crosses Into Expired While Request Is Still Pending
**Priority:** P3 | **Suite:** Regression
Steps
1. Submit a renewal request while a grant is still "Expiring" (not yet expired)
2. Allow the grant's expiry date to pass without a decision
Expected Result
- The already-submitted Pending request is not dropped, duplicated, or auto-rejected; the grant's displayed state updates to EXPIRED, but the request remains a single intact Pending entry

### TC_AR_042 - Multi-Project User: Renew One, Other Untouched, Both Traceable End-to-End
**Priority:** P2 | **Suite:** Regression
Steps
1. As a user with two expired project grants (A and B), submit and approve a renewal for A only
2. Confirm A is ACTIVE with new dates, B remains EXPIRED and untouched
3. Submit and approve a renewal for B
Expected Result
- Each project's renewal lifecycle completes independently with zero cross-contamination between the two grants at any step

---

# Coverage Summary

| Module | Positive | Functional | Negative | Edge | Total |
|---|---|---|---|---|---|
| 1. Plant Owners | 9 (TC_PO_001–009) | 18 (TC_PO_010–027) | 5 (TC_PO_028–032) | 5 (TC_PO_033–037) | 37 |
| 2. Externals | 9 (TC_EXT_001–009) | 12 (TC_EXT_010–021) | 6 (TC_EXT_022–027) | 5 (TC_EXT_028–032) | 32 |
| 3. Projects | 9 (TC_PRJ_001–009) | 11 (TC_PRJ_010–020) | 4 (TC_PRJ_021–024) | 5 (TC_PRJ_025–029) | 29 |
| 4. Users | 12 (TC_USR_001–012) | 21 (TC_USR_013–033) | 6 (TC_USR_034–039) | 7 (TC_USR_040–046) | 46 |
| 5. Access Renewals | 7 (TC_AR_001–007) | 21 (TC_AR_008–028) | 7 (TC_AR_029–035) | 7 (TC_AR_036–042) | 42 |
| **Total** | **46** | **83** | **28** | **29** | **186** |

Section 6 adds 38 client-UAT retest cases for points AM1 to AM9 (`TC_AM1_*` to `TC_AM9_*`). They are tracked separately and are not part of the 186 above.

---

# 6. Client UAT Retest Cases (LA Staging "General comments", points AM1 to AM9)

> Source: the client's cumulative "General comments - LA Staging 19 Aug26 (3).pdf", UAT section "Access Management" (AM1 to AM9, with the 2 Oct additions AM1.1 to AM1.4 and Ju Lin's margin comments to 6 Oct 2026).
> Living tracker with every round: `user-stories/LA_Staging_General_Comments_Tracker.md` (rows AM1 to AM9).
> Accounts: Super Admin SG_USER_ADMIN (`USER_EMAIL`), Engineer VOLVO USER'S (`ENGINEER_EMAIL`), Affiliate JIMMY ANDERSON (`AFFILIATE_EMAIL`), External demo123@gmail.com (`EXTERNAL_EMAIL`, ACCESS RENEWALS in EXTERNAL AMAZON).
> "Last result" is the latest known outcome. Dates are 2026.

## 6.1 AM1: Super Admin changes a TPS user's Access Profile (with AM1.1 to AM1.4)

Test user: AUTOMATION TESTING USERS DISABLE FLOW OPENACCT (TPS Affiliate). Always restore the original profile after a change. Never use the signed-in Super Admin as the target.

### TC_AM1_001 - Edit Account page: Organisation Group locked, Access Profile editable (AM1.2)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Super Admin: Users > TPS, open the test user's Manage Account icon, then the pencil (Edit).
2. Read the Access Setup section.
Expected Result
- Page title "Manage Account / Edit Account".
- "Organisation Group" shows "TPS • LOCKED" and cannot be edited.
- "Access Profile" is a dropdown with Super Admin, Engineer, TPS Affiliate, with the hint "Editable only by another Super Admin."

### TC_AM1_002 - Both edit entry points reach the same interface (AM1.2)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Open the user via the Users > TPS list Manage Account icon, and note the URL.
2. Click the pencil on the profile and note the URL and the form.
Expected Result
- Both routes use `/manage-account` and the same Edit Account form, fields, validation and save behaviour. There is no second editor that skips the review, reason, confirmation, session notice or audit.

### TC_AM1_003 - Impact review, mandatory reason and confirmation before saving
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** PASS (9 Oct)
Steps
1. Edit Account, change Access Profile, click Save Changes.
2. Without typing a reason, check the Save button in the dialog. Then enter a reason and save.
Expected Result
- "Reason for Change" dialog with an IMPACT box ("TPS Affiliate → Engineer", signed out of web and mobile at once, gains global project scope).
- REASON is required: Save stays disabled while it is empty. Cancel leaves the profile unchanged.

### TC_AM1_004 - Session notice after the change
**Priority:** P2 | **Suite:** Regression | **Last result:** PASS (banner only, 9 Oct)
Steps
1. Complete TC_AM1_003.
Expected Result
- Banner: "Account updated. <user> will be signed out and must sign in again to use the new Access Profile."
- Not yet verified with a signed-in target user (the test user's invitation is still pending).

### TC_AM1_005 - Left alignment of values and form fields (AM1.1)
**Priority:** P3 | **Suite:** Regression | **Last result:** PASS (9 Oct, measured)
Steps
1. Open the read-only profile and the Edit Account form.
Expected Result
- Read-only profile values start at one common left edge with `text-align: left`.
- Every input and dropdown in the edit form is left-aligned. (Ask Ju Lin whether she also wants values closer to the labels.)

### TC_AM1_006 - Own Access Profile is read-only for the signed-in user (AM1.3)
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** PASS (9 Oct, two different Super Admins)
Steps
1. Sign in as a Super Admin, open your own profile > Edit.
Expected Result
- No dropdown. Text "SUPER ADMIN • LOCKED - You cannot change your own Access Profile. Another Super Admin must do it."
- Other fields (name, mobile, job function) stay editable.

### TC_AM1_007 - Backend rejects a self-change request (AM1.3)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. As a Super Admin, send `PUT /api/users/{own id}` with `roleName` set to a different profile and a reason.
2. Use a throwaway account (promote an Engineer test user to Super Admin first, restore afterwards). Never run this on the only Super Admin.
Expected Result
- HTTP 400 `{"message":"You cannot change your own Access Profile. Another Super Admin must do it."}` and the profile is unchanged.

### TC_AM1_008 - Audit record content for an Access Profile change (AM1.4)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Change the test user's profile with a reason, then open the user's Audit tab and the main Audit Log.
Expected Result
- Action "ACCESS PROFILE CHANGED" (not UPDATE), field "Access Profile" (not ROLE), previous and new value, acting Super Admin, full reason.
- The main Audit Log lists the affected user's name.

### TC_AM1_009 - Audit date, time and timezone are shown and consistent (AM1.4)
**Priority:** P2 | **Suite:** Regression | **Last result:** FAIL (9 Oct)
Steps
1. Read the date of the same event in the user's Audit tab and in the main Audit Log.
Expected Result
- Both views show date, time and GMT+8, and the same date for the same event.
- Actual: user Audit tab has no timezone and shows 10/09/2026 (MM/DD); main Audit Log shows 09/10/2026 (DD/MM). Related: client point 178 (DD MMM YY).

### TC_AM1_010 - Audit shows an explicit "Successful" outcome (AM1.4)
**Priority:** P2 | **Suite:** Regression | **Last result:** FAIL (9 Oct)
Steps
1. Read the audit row for a completed change in both views.
Expected Result
- An outcome of "Successful" is displayed. Actual: neither view has an outcome field.

### TC_AM1_011 - Exactly one audit event per change
**Priority:** P2 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Make one change and count the new Access Profile audit rows.
Expected Result
- One event is added.

### TC_AM1_012 - Last Active Super Admin cannot be downgraded
**Priority:** P1 | **Suite:** Regression | **Last result:** NOT RE-RUN (base AM1 rule)
Steps
1. As Super Admin A with exactly one other Super Admin B, try to downgrade B, then A.
Expected Result
- The change that would leave no Active Super Admin is refused with a clear message. Needs a second Super Admin test account to run safely.

## 6.2 AM2 and AM4: Engineer permissions on Externals, Plant Owners and users

Engineer = VOLVO USER'S. Compare against Super Admin SG_USER_ADMIN.

### TC_AM2_001 - Engineer cannot add or remove an External on a project
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. As Engineer open project 2609-01 > Edit Project > Externals.
Expected Result
- Organisation Role and Eligible Organisation dropdowns are disabled. No Add External, no Remove. Linked Externals are visible read-only.

### TC_AM2_002 - "Eligible for Drawing Approval" not available to the Engineer
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (29 Sep)
Steps
1. As Engineer open Edit Project > User Access and open the Grant Access and Set Access forms.
Expected Result
- The checkbox is absent. Only Organisation Role / Plant Owner Profile and Start Date show.

### TC_AM4_001 - Engineer can view Plant Owners and Externals, with no change controls
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** PASS (9 Oct)
Steps
1. As Engineer open Plant Owners and Externals: list, detail, Overview, Users, Projects, Audit.
Expected Result
- Everything opens read-only. No New, Edit, Add User or Resend Invitation. The Action column is empty.

### TC_AM4_002 - No Add User on an External that already has users
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct, EXTERNAL AMAZON)
Steps
1. As Engineer open an External with users > Users tab.
Expected Result
- No Add User button; empty Action column.

### TC_AM4_003 - Plant Owner Projects tab has no Save footer for the Engineer
**Priority:** P2 | **Suite:** Regression | **Last result:** PASS (9 Oct, CHUBB)
Steps
1. As Engineer open a Plant Owner > Projects.
Expected Result
- Only the project rows and a view icon. No Cancel / Save Project footer.

### TC_AM4_004 - Direct requests from the Engineer are rejected
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (create External 403 on 9 Oct; edit Plant Owner 403 on 29 Sep)
Steps
1. As Engineer send `POST /api/externals` (empty body) and `PUT /api/clients/{id}` with the record's own current values.
Expected Result
- HTTP 403 for both. Nothing changes.

### TC_AM4_005 - Other Plant Owner and External write endpoints reject the Engineer
**Priority:** P2 | **Suite:** Regression | **Last result:** INCONCLUSIVE (500 for both roles on a dummy ID)
Steps
1. As Engineer call delete Plant Owner, add Plant Owner contact and link External to a project.
Expected Result
- 403. Needs a dev-side check, since it is not safe to run on real data.

## 6.3 AM3: TPS Affiliate rights

Affiliate = JIMMY ANDERSON (grant access to the designated test project first).

### TC_AM3_001 - Affiliate cannot create, review, release, recall or record decisions
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (28 Sep)
Steps
1. As Affiliate, check Add Drawing, Create New Revision, Add System, Complete TPS Review, TPS Release, Recall, Record Decision, Change Route, Release Now, Reverse Approval.
Expected Result
- All absent. View, download and upload to an open revision are allowed.

### TC_AM3_002 - Affiliate can replace the file package before lock
**Priority:** P2 | **Suite:** Regression | **Last result:** FAIL (28 Sep, not retested)
Steps
1. As Affiliate open an unlocked drawing (Draft / Pending TPS Review).
Expected Result
- "Replace File Package" is available (matrix: Affiliate = Yes). Actual: missing.

### TC_AM3_003 - Affiliate can delete a supporting file before lock
**Priority:** P2 | **Suite:** Regression | **Last result:** FAIL (28 Sep, not retested)
Steps
1. As Affiliate upload a supporting file, then Remove it.
Expected Result
- The file is removed. Actual: `DELETE /api/controlled-drawings/supporting-files/{id}` returns 403 with no message in the UI.

## 6.4 AM6, AM7 and AM9: Externals and Plant Owner organisation records

### TC_AM6_001 - Locked system record shows stored values read-only
**Priority:** P3 | **Suite:** Regression | **Last result:** PASS (28 Sep; client says moot, TPS Trusted Partner Network no longer exists)
Steps
1. Open the locked record's Edit screen.
Expected Result
- Stored Organisation Role and Status are shown disabled; Save is disabled; `PUT` returns 409.

### TC_AM7_001 - Organisation Role is editable on an External that has never been used
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** PASS (12 Oct; FAIL on 9 Oct, fixed)
Steps
1. Super Admin: Externals > Add External (role Automation). Leave it with no users, projects or grants.
2. Open Edit from the list and from the detail page.
Expected Result
- Organisation Role dropdown is enabled, and a reason is required for the change.
- Actual 12 Oct: dropdown enabled on a new External (id 14); reason required; PUT 204. Script tests/zz-am7-retest.spec.ts. (9 Oct: dropdown was disabled although the API flag was true.)

### TC_AM7_002 - Server accepts a role change on an unused External and audits it
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. As Super Admin send `PUT /api/externals/{id}` with a new `organisationRole` and a reason.
Expected Result
- 204. Audit: "Organisation Role: A → B; Reason: ...", acting Super Admin, date and time.

### TC_AM7_003 - Role locks after the first user or project link
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Add the first user to the External (use a real-looking name, for example Daniel Whitmore with a mailbox you own).
2. Re-open Edit and try `PUT` with another role.
Expected Result
- `canChangeOrganisationRole` is false, the dropdown is disabled, `PUT` returns 409 "Organisation Role is locked because this organisation already has users, project associations, grants, or access history." Linking then unlinking a project also leaves it locked (28 Sep).

### TC_AM7_004 - Company name, status, address and contact stay editable after the lock
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. On a locked External change only the Company Name, save, then restore it.
Expected Result
- "External updated successfully.", no "Reason required" error.

### TC_AM9_001 - Edit Project keeps an Inactive Plant Owner selected
**Priority:** P2 | **Suite:** Regression | **Last result:** Closed by client ("Done and closed", Ju Lin)
Steps
1. Make a Plant Owner Inactive, open one of its projects > Edit Project.
Expected Result
- The Plant Owner field still shows the Inactive owner, not "Select Plant Owner...".
### TC_AM11_001 - Removing an External from a project is blocked while a user holds an Active or Scheduled grant
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (12 Oct; NOT TESTED before, Ju Lin 7 Oct says not resolved)
Steps
1. On 2609-01 link AUTOMATION TESTING EXTERNAL CRUD, grant one of its users access (Active).
2. Project Edit > Externals > Remove on that org.
3. Revoke the grant with a reason from the dialog, then confirm removal. Re-add the org. Check Audit Log.
Expected Result
- Dialog lists the user and grant, confirm is disabled until revoked; revoke requires a reason; after removal the user is gone from User Access; on re-add the user is REVOKED; Audit Log shows GRANT, REVOKE, UNLINK, LINK. Script tests/zz-am11-retest.spec.ts.


## 6.5 AM8: Inactive organisation lifecycle (Plant Owners and Externals)

Plant Owner data: ZZTEST PLANT OWNER / 2608-17 (29 Sep). External data: EXTERNAL AMAZON (9 Oct). Always reactivate afterwards and revoke any test grants.

### TC_AM8_001 - Impact review before making an organisation Inactive
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** Plant Owner PASS (29 Sep); **External FAIL (9 Oct)**
Steps
1. Edit the organisation, set Status to Inactive, click Save.
Expected Result
- A dialog lists affected users, Active and Scheduled grants, projects and pending approvals.
- Actual (External): no dialog; the status changes instantly with "External updated successfully."

### TC_AM8_002 - Reason and confirmation are required, and Cancel changes nothing
**Priority:** P1 | **Suite:** Regression | **Last result:** Plant Owner PASS (29 Sep); **External FAIL (9 Oct)**
Steps
1. Open the dialog from TC_AM8_001, try to confirm without a reason, then Cancel.
Expected Result
- Reason is mandatory; Cancel leaves the organisation Active. Actual (External): no reason or confirmation.

### TC_AM8_003 - Existing sessions end and new logins are blocked
**Priority:** P1 | **Suite:** Sanity+Regression | **Last result:** External PASS (9 Oct: API 200 before, 401 after, reload to login); Plant Owner login block PASS (28 Sep)
Steps
1. Sign in as a user of the organisation, set the organisation Inactive, call `/api/projects` and reload, then try a new login.
Expected Result
- 401 and the login page; new login shows "Your External organisation is inactive. Please contact your administrator."

### TC_AM8_004 - "Blocked - Organisation Inactive" label everywhere (points 175)
**Priority:** P2 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. While Inactive, check the Users registry, the user profile header, the organisation Users tab and the project User Access register.
Expected Result
- The label reads exactly "Blocked – Organisation Inactive", never "Blocked by Organisation". Underlying account statuses are unchanged.

### TC_AM8_005 - Add User, new links, grants, renewals and extensions are disabled
**Priority:** P1 | **Suite:** Regression | **Last result:** Add User and grant PASS (9 Oct); new project links, renewals and extensions NOT TESTED
Steps
1. While Inactive, try Add User on the organisation, and Grant Project Access for one of its users.
Expected Result
- Add User disabled with "reactivate it before adding users." Grant control disabled with "Project access cannot be granted because the user's organisation is Inactive."

### TC_AM8_006 - Backend rejects a stale or direct grant (point 177)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. While Inactive send `POST /api/project-access/grant` for one of its users.
Expected Result
- HTTP 400 "<org> is Inactive. Project access can't be granted, changed, renewed or extended until the External is reactivated." No grant created.

### TC_AM8_007 - Grant states on the project route (point 176)
**Priority:** P1 | **Suite:** Regression | **Last result:** PASS (9 Oct)
Steps
1. Create one Active grant and one Scheduled grant for users of the organisation, then set it Inactive and open Edit Project > User Access.
Expected Result
- Active and Scheduled keep their status and add "Blocked – Organisation Inactive". Expired and Revoked stay as they are. The organisation shows as Inactive. Grant, edit, renew and extend are disabled; Revoke still works.

### TC_AM8_008 - Impact review, reason and confirmation before reactivating
**Priority:** P1 | **Suite:** Regression | **Last result:** Plant Owner PASS (29 Sep); **External FAIL (9 Oct)**
Steps
1. Set the Inactive organisation back to Active and Save.
Expected Result
- Dialog shows which users and grants may resume and requires a reason. Actual (External): instant change, no dialog.

### TC_AM8_009 - Reactivation restores only Active users and valid grants
**Priority:** P1 | **Suite:** Regression | **Last result:** Plant Owner PASS (29 Sep); External PARTIAL (all 3 users came back Active; Suspended and Disabled case NOT TESTED)
Steps
1. Before inactivating, have one Active, one Suspended and one Scheduled grant user. Inactivate, then reactivate.
Expected Result
- Active users resume; Suspended and Disabled stay blocked; Scheduled, Expired and Revoked grants unchanged; no dates reset.

### TC_AM8_010 - Audit of inactivation and reactivation
**Priority:** P2 | **Suite:** Regression | **Last result:** **FAIL for Externals (9 Oct)**
Steps
1. Open the organisation's Audit tab after both actions.
Expected Result
- Each entry records the reason and the affected users and grants. Actual (External): only "Status: Active → Inactive" and "Status: Inactive → Active".

---


# How to Add a New Test Case

Follow the pattern already established per module in the corresponding per-module document (`tests/plant_owner_module/`, `tests/external_module/`, `tests/users_module/`, `tests/access_renewals_module/`); Projects does not yet have a dedicated spec-file mapping — new Projects cases should note this in a comment until `tests/access_management_module/` spec files are created for it. Copy the template below, fill all fields, and paste it under the appropriate category:

```
### TC_<PREFIX>_XXX - <Short Descriptive Title>
**Priority:** P1/P2/P3 | **Suite:** Sanity / Regression / Sanity+Regression
Steps
1. <Step 1>
2. <Step 2>
Expected Result
- <Expected outcome 1>
- <Expected outcome 2>
```

---

*Document maintained by QA Automation | Last Updated: 2026-10-09 (added section 6, client UAT AM1 to AM9) | Status: Consolidated master list — reconciled against Operating Rules v2.0 / UAT Checklist v2.0; execute against live build and record per-case PASS/FAIL/DEFECT. Test project pointer (currently 2609-01) must be re-confirmed before execution.*
