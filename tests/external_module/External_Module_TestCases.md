# External Module Test Cases

> **Spec Files Location:** `tests/external_module/`
> **How to Run All:** `npx playwright test tests/external_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/external_module/ --grep "TC_EXT_001" --project=chromium --headed`

**Source:** `user-stories/Access_Management_Module_UserStory.md` (AC-5, AC-6, AC-8, AC-9, AC-19, AC-20, BR-1, BR-4, BR-5, BR-7, BR-9 to BR-12), `user-stories/Access_Management_Module_UIConcept.md` (slides 18-20, 25, 45), `user-stories/Access_Management_Module_ClientFeedback_Tracker.md` (section 3 — External Registry), `user-stories/Access_Management_Role_Editability_Reference.md`, and split out of `user-stories/User_Management_Module_TestCases.md` (sections 3, 15 as they relate to External specifically).

**Scope:** The External organisation family — EPC / Automation / Installation / Workshop / TPS Nominee — organisation registration, the External organisation's own Users tab (Add User / Manage Account / Disable Account), and Grant Project Access for External users. Cross-module behavior (global Users module, Access Renewals, Projects) is covered in section 7 (Integration).

---

## Test Data & Environment Rules

- Never modify, edit, or delete any pre-existing production/seed record in the app, under any circumstances.
- All testing must happen inside one single dedicated Project named **"Automation Testing Project"** — create it once under the Projects module if it does not already exist, and reuse it for all future test activity across all modules. Do not create a second one.
- Create only 2-3 dedicated test External organisations/users per category (not one record per individual test case) and reuse them across the related test cases in that category. Name every test record following the pattern **"Automation Testing <FunctionName>"**, e.g. "Automation Testing External CRUD", "Automation Testing External Negative", "Automation Testing External Disable Flow". The step that creates a record must specify this naming convention.
- At the end of each test category, clean up dedicated test records by **disabling** them (never deleting), without touching any unrelated pre-existing record.

## Key Business Rules Under Test (do not contradict)

1. Organisation Group ("External") is fixed for the life of the account — never editable.
2. **Organisation Role** (EPC, Automation, Installation, Workshop, TPS Nominee) is fixed at the organisation level and inherited uniformly by every user in that organisation — it is NOT editable per-user, shown as "[Role] • inherited" and locked on every Add User / Manage Account screen.
3. **TPS Nominee** always maps to the single pre-created, locked "TPS Trusted Partner Network" system record — never created via the standard Add External flow, and cannot be selected as an Organisation Role option on that form.
4. External users automatically receive **T1 Master Data only** (not T2, unlike Plant Owner) — an active project grant later adds only the role-permitted T2 categories for that project, uniformly across every project that user is granted.
5. Default grant term for External users is **18 months or project closure, whichever first**, unless TPS approves a dated post-closure exception. (Contrast with Plant Owner, which never expires — see the Plant Owner Module test cases.)
6. T3 content is never visible to an External user, under any grant configuration.
7. Organisation/Organisation Group is never directly editable on an existing account. Changing a person's org requires: (a) Disable the existing account, (b) Create a brand-new account with a new email under the new organisation.
8. "Delete User" is replaced everywhere with **"Disable Account"**.
9. Manage Account (edit mode) resembles Create User visually, but: title = "Manage Account", primary button = "Save Changes", Organisation is locked/read-only, Email is read-only after creation, no Temporary Password field, no editable Tier field.
10. One email = one account, forever — the disabled-account "Open Account" flow applies identically to External as to Plant Owner.

---

# 1. Page Load & UI Structure

**Spec File:** `external-page-load.spec.ts`

# TC_EXT_001 - Verify External Registry Page Loads Successfully
Steps
Login to the application as Super Admin
Navigate to Externals from the sidebar
Observe page loading behavior
Expected Result
Externals registry page loads without error
Grid/list of existing External organisations is visible, no blank screen or crash

# TC_EXT_002 - Verify External Registry Grid Columns and Filters
Steps
Login as Super Admin
Navigate to Externals
Inspect the grid columns and available filters
Expected Result
Columns include Organisation (blue/clickable font), Organisation Role, Projects, Users, Status
Filters for Organisation Role, Status, and Organisation are present (per client feedback tracker item 3b)

# TC_EXT_003 - Verify "Add External" Button Opens the Registration Form
Steps
Login as Super Admin
Navigate to Externals
Click "Add External"
Expected Result
Add External form opens with Company Name*, Organisation Role*, and Status* fields

# TC_EXT_004 - Verify an External Organisation's Own Page Shows Overview / Users / Projects / Audit Tabs
Steps
Login as Super Admin
Open any existing External organisation record
Inspect the tab bar
Expected Result
Tabs present: Overview, Users, Projects, Audit
Each tab loads its respective content without error

---

# 2. Organisation Registration (CRUD)

**Spec File:** `external-crud.spec.ts`

# TC_EXT_005 - Verify Add External Form Fields
Steps
Login as Super Admin
Open Add External
Inspect the form
Expected Result
Company Name* (text), Organisation Role* (dropdown), and Status* (defaults to Active) are all present

# TC_EXT_006 - Verify Organisation Role Options Are Exactly EPC, Automation, Installation, Workshop
Steps
Open Add External → Organisation Role dropdown
Expected Result
Options are exactly: EPC, Automation, Installation, Workshop
"TPS Nominee" is NOT selectable in this form

# TC_EXT_007 - Verify Creating a New External Organisation
Steps
Complete Company Name = "Automation Testing External CRUD", Organisation Role = "Automation", Status = Active
Save
Expected Result
Organisation record is created and appears in the Externals registry with the correct Organisation Role
No user account and no project grant is created by this action alone

# TC_EXT_008 - Verify Editing an Existing External Organisation's Basic Details
Steps
Open the "Automation Testing External CRUD" organisation
Edit the Company Name or Status via View/Edit
Save the change
Expected Result
Updated values are persisted and reflected immediately on the organisation's Overview tab

# TC_EXT_009 - Verify External Organisations Are Never Hard-Deleted (Deactivate Instead)
Steps
Open the "Automation Testing External CRUD" organisation (has users/history)
Locate the row-level action in the registry
Expected Result
Action available is "View/Edit" — no delete/trash icon is present for an organisation with any user, project, or audit history
Setting Status to Inactive is the only way to retire the record

# TC_EXT_047 - Verify a Genuinely Empty External Organisation Can Still Be Deleted
Steps
Create a brand-new External test organisation with zero users, zero projects, and zero audit history
Locate its row-level action in the registry
Expected Result
A Delete action is available for this specific zero-history record — distinct from TC_EXT_009, which covers an organisation that already has history and must show View/Edit only
Clean up by deleting this specific empty test record (safe — it has no history to preserve)

# TC_EXT_048 - Verify Duplicate External Company Name Triggers a Warning
Steps
Note an existing External test organisation's Company Name (e.g. "Automation Testing External CRUD")
Attempt to create a second, new External organisation using the exact same Company Name
Expected Result
A duplicate-name warning is shown before/at save, per the client feedback tracker (item 3c) — this is the organisation family the requirement was explicitly raised for
Note: if the live build does not yet show this warning, log it as NOT YET IMPLEMENTED per the tracker's own status, not as an accepted gap

# TC_EXT_049 - Verify "Stage" Has Been Renamed to "Project Stage" on the External Registry
Steps
Open the Externals registry grid and inspect the Stage-related column/field
Expected Result
The field/column previously labeled "Stage" now reads "Project Stage" (per client feedback tracker item 3a)
Confirm it reads from the same Draft / Quotation / Won / In Execution / Closed enum used elsewhere in the app, not a separate field, before treating the rename as complete

# TC_EXT_050 - Verify External Organisation Status Reads "Inactive" (Not "Obsolete")
Steps
Open an existing/test External organisation and set its Status to the retired value
Inspect the Status field on the organisation and the Status column in the registry
Expected Result
Displayed value reads "Inactive" everywhere — the legacy "Obsolete" label does not appear (per client feedback tracker item 1h/section 4, this applies globally, not just to Plant Owner)

# TC_EXT_051 - Verify Whether an External Organisation's Own Organisation Role Is Editable After Creation
Steps
Open View/Edit on an existing External organisation record itself (not a per-user Manage Account screen)
Attempt to change its Organisation Role
Expected Result
Document the actual observed behavior. Per `Access_Management_Role_Editability_Reference.md`, whether the organisation-level Role is editable after creation (distinct from the per-user inherited lock already covered in TC_EXT_016) is NOT demonstrated anywhere in the spec — log the finding rather than asserting pass/fail against an undocumented expectation

# TC_EXT_010 - Verify TPS Trusted Partner Network Is a Pre-Created, Locked System Record
Steps
Open the Externals list
Locate "TPS Trusted Partner Network"
Expected Result
Record exists with Organisation Role = "TPS Nominee"
It cannot be created again via Add External, and its role/name are not editable through the standard flow

---

# 3. External Users — Add User / Manage Account / Disable Account (CRUD)

**Spec File:** `external-crud.spec.ts`

# TC_EXT_011 - Verify Adding an External User Locks Organisation Group and Organisation
Steps
From the "Automation Testing External CRUD" organisation's own Users tab, click Add User
Inspect the Access Setup panel
Expected Result
Organisation Group shows "External • locked"
Organisation shows the specific company name, locked/pre-filled and not editable/selectable

# TC_EXT_012 - Verify a New External User Inherits the Organisation's Role, Non-Editable
Steps
Complete First Name, Last Name, Email, Contact Number, Temporary Password and submit
Inspect the new user's Organisation Role field
Expected Result
Organisation Role shows "Automation • inherited" (matching the org's registered role) and cannot be edited on the individual user record
New account has "T1 Master Data • No project access"

# TC_EXT_013 - Verify Mandatory Field Validation on Add External User
Steps
Open Add User under the External test organisation
Leave First Name, Last Name, Email, or Temporary Password blank and attempt to submit
Expected Result
Submission is blocked; inline validation appears on each missing mandatory field

# TC_EXT_014 - Verify Temporary Password Must Be Changed on First Login
Steps
Create an External test user with a temporary password
Log in as that user for the first time using the temporary password
Expected Result
User is required to change the password before proceeding

# TC_EXT_015 - Verify Manage Account Screen Title, Button, and Locked Fields
Steps
Open the "Automation Testing External CRUD" user created in TC_EXT_012
Click Manage Account (edit)
Expected Result
Screen title reads "Manage Account"
Primary action button reads "Save Changes"
Organisation field is locked/read-only
Email field is read-only
No Temporary Password field is present

# TC_EXT_016 - Verify Organisation Role Remains Locked on Manage Account
Steps
On Manage Account for the External test user, inspect the Organisation Role field
Expected Result
Field displays "[Role] • inherited" and is not editable — matches the Add User screen's lock behavior exactly

# TC_EXT_017 - Verify Editable Fields on Manage Account (External)
Steps
On Manage Account for an External user, edit First Name, Last Name, and Contact Number
Save Changes
Expected Result
All three fields are editable and updated values persist
Organisation Group, Organisation, Organisation Role, and Email remain unchanged and non-editable throughout

# TC_EXT_018 - Verify No Tier (T1/T2/T3) Field Exists on External Manage Account
Steps
Open Manage Account for any External user
Inspect all visible fields
Expected Result
No editable "Tier" or "Plan" field is present anywhere on the screen
An optional read-only Access Summary may be shown, but nothing on it is editable

# TC_EXT_019 - Verify Disable Account Replaces Delete User for External Users
Steps
Open the External test user's row-level actions
Inspect available actions
Expected Result
Action available is "Disable Account" — there is no "Delete User" affordance anywhere for an External user account
Clicking Disable Account requires explicit confirmation before it takes effect

# TC_EXT_020 - Verify Disabling an External Account Blocks Login Immediately
Steps
Disable the "Automation Testing External Disable Flow" test user's account (create this dedicated record first if not already present)
Attempt to log in as that user
Expected Result
Login is blocked immediately
Account Status shows "Disabled"
Account and its access history remain visible in the UI for audit — nothing is deleted

---

# 4. Project Access Grants (CRUD)

**Spec File:** `external-crud.spec.ts`

# TC_EXT_021 - Verify Grant Project Access Form Fields for an External User
Steps
Open Grant Project Access for the "Automation Testing External CRUD" user
Inspect the form
Expected Result
Project* (dropdown, scoped to "Automation Testing Project"), and Start Date* are present
Organisation Role (inherited) and person/organisation context are pre-fixed and read-only

# TC_EXT_022 - Verify External Grants Default to 18 Months or Closure
Steps
On Grant Project Access, select a Project and a Start Date, and submit
Expected Result
Calculated Expiry auto-populates as Start Date + 18 months (or the project's closure date, whichever comes first), shown read-only
This confirms External's default expiry differs from Plant Owner's "no expiry" rule

# TC_EXT_023 - Verify Grant Project Access Creates One Grant Record
Steps
Complete and submit Grant Project Access for the test user on "Automation Testing Project"
Expected Result
Exactly one user–project grant record is created with Person, Organisation, and Organisation Role all pre-fixed from context

# TC_EXT_052 - Verify Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending"
Steps
Immediately after creating a new External test user, before that user ever logs in (Account Status still "Invitation Pending")
Attempt Grant Project Access for that user
Expected Result
Grant is created successfully — first login/password change is not a prerequisite for granting project access, per the client feedback tracker's open question (section 5, Q2), which must be explicitly confirmed by this test rather than assumed

# TC_EXT_024 - Verify External Role-Based Content Is Uniform Across Every Assigned Project
Steps
Grant the test External user (Automation role) active access on 2 distinct test projects
Compare the permitted T2 categories on each project
Expected Result
The same Automation-role category set applies identically on both projects — the role does not vary by project

# TC_EXT_025 - Verify a Grant Record Is Not Duplicated Across Entry Points
Steps
Grant the test user access to "Automation Testing Project" from the org's own Users tab
Immediately re-open the same user via Access Management → Users → Externals tab → Project Access
Expected Result
The exact same grant (Project, Role, Start, Expiry, Status) appears — not a duplicate record

# TC_EXT_026 - Verify TPS Nominee Users Are Limited to Selected Non-Sensitive T2 Categories
Steps
Add a user under Externals → TPS Trusted Partner Network
Grant that user active access to "Automation Testing Project"
Inspect the permitted content categories
Expected Result
Organisation Group and Organisation are locked; Organisation Role shows "TPS Nominee"
Only pre-selected, non-sensitive T2 categories are included — T3 is never accessible, and blanket client/TPS access is never granted

---

# 5. Negative Test Cases

**Spec File:** `external-negative.spec.ts`

# TC_EXT_027 - Verify Add External Cannot Be Saved With Mandatory Fields Missing
Steps
Open Add External
Leave Company Name, Organisation Role, or Status blank
Attempt to save
Expected Result
Save is blocked; inline validation appears on each missing mandatory field

# TC_EXT_028 - Verify Duplicate Email Is Rejected on an Active External Account
Steps
Attempt to create a second External user using the exact same email already tied to an active "Automation Testing External Negative" test account
Expected Result
Save is blocked with a duplicate-email validation error

# TC_EXT_029 - Verify Duplicate Email on a Disabled Account Shows "Open Account" Instead of a Plain Error
Steps
Disable a dedicated "Automation Testing External Negative" test account
Attempt to create a brand-new External user using that same (now-disabled) account's email
Expected Result
The system shows: "An existing disabled account uses this email. Open the account to review and reactivate it." with an "Open Account" button
Clicking "Open Account" navigates to the existing disabled account — it does NOT create a new account and does NOT change that account's org/role

# TC_EXT_030 - Verify Organisation Field Cannot Be Changed on an Existing External User
Steps
Open Manage Account for an existing External user
Attempt to change the Organisation field to a different External company
Expected Result
Organisation field is locked/read-only and cannot be changed under any circumstance
The only supported path is: disable the existing account, then create a brand-new account with a new email under the new organisation

# TC_EXT_031 - Verify Attempting to Grant T3 Content to an External User Is Blocked
Steps
As Super Admin, attempt to configure a grant/content-release that would expose T3 content to an External user's role
Expected Result
The option is not available / the action is blocked — T3 is structurally excluded from External profiles, not merely hidden in the UI

# TC_EXT_032 - Verify Attempting to Grant Access With No Project Selected Is Blocked
Steps
Open Grant Project Access for an External user
Leave the Project field unselected and attempt to submit
Expected Result
Submission is blocked with a required-field validation message on Project

# TC_EXT_033 - Verify a Suspended/Disabled External Account Cannot Log In
Steps
Set the "Automation Testing External Disable Flow" account to Suspended, attempt login, then set it to Disabled and attempt login again
Expected Result
Login is rejected in both cases before any project grant is evaluated

---

# 6. Edge Cases

**Spec File:** `external-edge-cases.spec.ts`

# TC_EXT_034 - Verify an External Organisation With Zero Projects Displays Correctly
Steps
Open an External organisation that has zero linked projects
Inspect its Projects tab and its "Projects" registry column
Expected Result
Projects tab shows an empty state (no crash, no broken grid)
Registry column shows 0, not blank or an error

# TC_EXT_035 - Verify an External User With Zero Project Grants Displays Correctly
Steps
Open the External test user immediately after creation (before any Grant Project Access)
Inspect their Project Access tab
Expected Result
Project Access tab shows 0 projects / empty state
Account Status and T1 Master Data entitlement are still correctly displayed despite zero grants

# TC_EXT_036 - Verify a Grant Expiring Exactly at the 18-Month Boundary Transitions Correctly
Steps
Grant an External user access with a Start Date such that the calculated 18-month expiry has already passed (or simulate/advance the date if supported)
Inspect the grant's Access State
Expected Result
Grant transitions to Expired automatically at 18 months, independent of whether the project has closed

# TC_EXT_037 - Verify Reactivating a Disabled External Account Restores Only Its Original Org/Role
Steps
Open a disabled External test account via "Open Account"
Reactivate the account
Expected Result
Account returns to Active status with exactly the same Organisation and Organisation Role it had before being disabled
Reactivation provides no mechanism to change Organisation or role

# TC_EXT_038 - Verify Long Input Strings Are Handled Without Breaking the Layout
Steps
Create an External test organisation with a very long Company Name (150+ characters) and a user with a long First/Last Name (100+ characters)
Save both
Expected Result
Values save without server error
Registry and Manage Account screens truncate or wrap the long text gracefully without breaking layout

# TC_EXT_039 - Verify Special Characters in Company Name and User Names Are Handled Safely
Steps
Create an External test organisation and user using special characters (e.g. `Fabrication Hub — Pte. Ltd.`, accented characters, emoji) in Company Name / First Name
Save
Expected Result
Values save and display correctly without corruption
No script executes and no server error occurs

# TC_EXT_040 - Verify an External User With Grants on Many Projects, All Same Role Category, Displays Correctly
Steps
Grant the "Automation Testing External CRUD" test user access to 5 or more distinct test projects
Open the Project Access tab
Expected Result
All grants are listed independently with correct Start/Expiry/State per row
The Organisation Role and permitted category set are identical on every row (uniform inheritance is preserved at scale)

---

# 7. Integration Test Cases (with Other Modules)

**Spec File:** `external-integration.spec.ts`

# TC_EXT_041 - Verify a User Created via External's Own Users Tab Appears Identically in the Global Users Module
Steps
Create a new External user from the "Automation Testing External CRUD" organisation's own Users tab (Entry Point A)
Navigate to the global Users module → Externals tab
Locate the newly created user
Expected Result
The user appears in the global Users → Externals tab with identical Name, Organisation, Organisation Role, Project Access, and Account Status values
This is the same single underlying record, not a duplicate

# TC_EXT_042 - Verify a Grant Created From the External Organisation's Own Users Tab Is Visible From the Global Users Module
Steps
Grant project access to an External user from the organisation's own Users tab
Open the same user via the global Users module → Externals tab → Project Access
Expected Result
The exact same grant (Project, Role, Start, Expiry, Status) is visible — not a duplicate or divergent record

# TC_EXT_043 - Verify Disabling an Account From the Global Users Module Reflects Back on the External Organisation's Own Users Tab
Steps
From the global Users module → Externals tab, Disable Account for the test user
Navigate back to the originating External organisation's own Users tab
Expected Result
The same user shows Account Status = Disabled on the organisation's own Users tab as well

# TC_EXT_044 - Verify an External Organisation Appears as an Eligible Link Option in Project Creation Step 2
Steps
Create or open a test project via the Create Project wizard
On Step 2, select Organisation Role = "Automation"
Inspect the Eligible Organisation dropdown
Expected Result
Only active External organisations registered with that specific role are shown, including the "Automation Testing External CRUD" test organisation
Selected organisation is added to "Linked Externals" with a Remove option

# TC_EXT_045 - Verify Linked External Users Appear as Eligible in Step 3 of Project Creation
Steps
Continuing from TC_EXT_044, proceed to Step 3 (User Access)
Expected Result
Every user under the linked External organisation appears in the eligible-person list with an initial Access State of "Not Granted"

# TC_EXT_046 - Verify Global Search Reflects an External User's T1-Only Entitlement Without Any Grant
Steps
Log in as an External test user who has zero project grants
Run a Global Search
Expected Result
Only T1 content is visible — T2 Master Data is NOT automatically granted (unlike Plant Owner), confirming the org-family-specific entitlement difference is correctly enforced end-to-end

---

# 8. Audit Trail & Global Date Format

**Spec File:** `external-audit.spec.ts`

# TC_EXT_053 - Verify the Organisation's Own Audit Tab Shows "Changed By" as Name + Role
Steps
Perform an action on an External test org/user that generates an audit entry (e.g. disable a test user)
Open the organisation's own Audit tab
Expected Result
Changed By column shows the format "<Person Name> · <Role>" (e.g. "Sarah Lim · Super Admin"), not a bare username or ID

# TC_EXT_054 - Verify System-Triggered Events Show "Live Access System" as Changed By
Steps
Trigger a system-driven event if reachable from this module (e.g. an automatic 18-month expiry recalculation)
Inspect the resulting Audit tab entry
Expected Result
Changed By shows the literal string "Live Access System" for automatic/system-driven actions, not a blank value or a TPS user's name
Note: if no system-triggered event is reachable/testable from the External module specifically, mark this case as not executable here and cross-reference the Users/Access Renewals module instead

# TC_EXT_055 - Verify Audit Entries Use a "Project / Scope" Column, Not "Module"
Steps
Open the External organisation's own Audit tab
Expected Result
Column header reads "Project / Scope" (not "Module")
Project-related entries show "<Project Number> — <Project Name>"; account-level (non-project) entries show the literal value "Account"

# TC_EXT_056 - Verify Routine Login Does Not Create an Audit Entry
Steps
Note the current audit entry count for an External test user
Log in as that user
Recheck the organisation's own Audit tab
Expected Result
No new audit row is created for the successful login itself — Last Sign-In updates on the user's own profile, but the Audit tab must not fill up with routine login events

# TC_EXT_057 - Verify Grant Dates Use the Confirmed Global Date Format
Steps
Open an External user's Project Access tab where a grant has a Start Date and its calculated 18-month (or closure) Expiry
Expected Result
Dates display in the confirmed cross-module format, e.g. "13 Aug 2026 | Expires 13 Feb 2028" — not a raw ISO string or an inconsistently formatted date

---

# How to Add a New Test Case

Follow these steps when adding a new test case to this module:

**Step 1 — Add the entry to this file**
Copy the template below, fill all fields, and paste it under the appropriate section:

```
# TC_EXT_XXX - <Short Descriptive Title>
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
| Page Load & UI Structure | `external-page-load.spec.ts` |
| Organisation Registration (CRUD) | `external-crud.spec.ts` |
| Users — Add/Manage/Disable (CRUD) | `external-crud.spec.ts` |
| Project Access Grants (CRUD) | `external-crud.spec.ts` |
| Negative Test Cases | `external-negative.spec.ts` |
| Edge Cases | `external-edge-cases.spec.ts` |
| Integration Test Cases | `external-integration.spec.ts` |
| Audit Trail & Global Date Format | `external-audit.spec.ts` |

**Step 3 — Use this Playwright script template:**
```typescript
// TC_EXT_XXX
test('TC_EXT_XXX – <Title>', async ({ page }) => {
  test.setTimeout(60_000);

  // Pre-condition
  await page.goto('/externals');

  // Action
  // ... interact with the External registry / org / user forms ...

  // Assertion
  await expect(page.locator('...')).toBeVisible();
});
```

**Step 4 — Run the new test in headed mode to confirm it passes:**
```bash
npx playwright test tests/external_module/ --grep "TC_EXT_XXX" --project=chromium --headed
```

---

*Document maintained by QA Automation | Last Updated: 2026-08-27*


---

## Client UAT retest cross-reference (added 2026-10-09)

The client UAT points that touch Externals are written up in `tests/access_management_module/Access_Management_Suite_Universal_TestCases.md`, section 6:

- **AM7** (Organisation Role change on an unused External): TC_AM7_001 to TC_AM7_004. TC_AM7_001 currently FAILS: the Role dropdown is disabled on a new External with no users, projects or grants, although the API allows the change.
- **AM8** (Inactive organisation lifecycle): TC_AM8_001 to TC_AM8_010. Inactivating and reactivating an External still has no impact review, reason or confirmation (TC_AM8_001, 002, 008, 010 FAIL). Sessions, login block, labels, grant blocks and grant states pass.
- **AM4 / AM2** (Engineer is view-only on Externals): TC_AM2_001, TC_AM4_001, TC_AM4_002.
