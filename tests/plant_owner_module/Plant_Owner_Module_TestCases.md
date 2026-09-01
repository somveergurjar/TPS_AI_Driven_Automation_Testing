# Plant Owner Module Test Cases

> **Spec Files Location:** `tests/plant_owner_module/`
> **How to Run All:** `npx playwright test tests/plant_owner_module/ --project=chromium --headed --workers=1`
> **How to Run by ID:** `npx playwright test tests/plant_owner_module/ --grep "TC_PO_001" --project=chromium --headed`

**Source:** `user-stories/Access_Management_Module_UserStory.md` (AC-1 to AC-4, AC-9, AC-10, AC-19, AC-20, BR-1 to BR-3, BR-9 to BR-12), `user-stories/Access_Management_Module_UIConcept.md` (slides 10-17, 28-32), `user-stories/Access_Management_Module_ClientFeedback_Tracker.md`, `user-stories/Access_Management_Role_Editability_Reference.md`, and split out of `user-stories/User_Management_Module_TestCases.md` (sections 1, 2, 6, 9, 15 as they relate to Plant Owner specifically).

**Scope:** The Plant Owner organisation family only — organisation registration, the Plant Owner's own Users tab (Add User / Manage Account / Disable Account), and Grant Project Access for Plant Owner users. Cross-module behavior (global Users module, Access Renewals, Projects) is covered in section 7 (Integration) and in the respective module's own test-case document.

---

## Test Data & Environment Rules

- Never modify, edit, or delete any pre-existing production/seed record in the app, under any circumstances.
- All testing must happen inside one single dedicated Project named **"Automation Testing Project"** — create it once under the Projects module if it does not already exist (with this Plant Owner's test organisation linked), and reuse it for all future test activity across all modules. Do not create a second one.
- Create only 2-3 dedicated test Plant Owner organisations/users per category (not one record per individual test case) and reuse them across the related test cases in that category. Name every test record following the pattern **"Automation Testing <FunctionName>"**, e.g. "Automation Testing Plant Owner CRUD", "Automation Testing Plant Owner Negative", "Automation Testing Plant Owner Disable Flow". The step that creates a record must specify this naming convention.
- At the end of each test category, clean up dedicated test records by **disabling** them (never deleting), without touching any unrelated pre-existing record.

## Key Business Rules Under Test (do not contradict)

1. Organisation Group ("Plant Owner") is fixed for the life of the account — never editable. Organisation itself is locked on the Add User form when entered via the org's own Users tab.
2. Plant Owner Project Profile (Commercial & Technical / Technical Only) is never set at account creation — it is chosen per project grant only, and can differ per project for the same user.
3. Plant Owner users automatically receive **T2 Master Data** regardless of any project grant.
4. **No grant type for Plant Owner ever expires automatically** (per the client's 2026-08-10 correction to BR-11: "Any user under Plant owner will not have any access expiry" — this supersedes the older Technical Only = 18 months reading for Plant Owner specifically; 18 months/closure applies to External users only).
5. Organisation/Organisation Group is never directly editable on an existing account. Changing a person's org requires: (a) Disable the existing account, (b) Create a brand-new account with a new email under the new organisation. The old disabled account is never reactivated into a new org.
6. "Delete User" is replaced everywhere with **"Disable Account"** — Plant Owner user accounts with any access history must never be permanently deletable.
7. Manage Account (edit mode) resembles Create User visually, but: title = "Manage Account", primary button = "Save Changes", Organisation is locked/read-only, Email is read-only after creation, no Temporary Password field.
8. One email = one account, forever, across every organisation family — see Section 5 (Negative) and Section 6 (Edge Cases) for the disabled-account-reuse flow.
9. No Tier (T1/T2/T3) field appears anywhere on Manage Account for a Plant Owner user — Tier classifies content, not the account. A read-only Access Summary may be shown instead.

---

# 1. Page Load & UI Structure

**Spec File:** `plant-owner-page-load.spec.ts`

# TC_PO_001 - Verify Plant Owner Registry Page Loads Successfully
Steps
Login to the application as Super Admin
Navigate to Plant Owners from the sidebar
Observe page loading behavior
Expected Result
Plant Owners registry page loads without error
URL should contain `/plant-owners` (or equivalent route)
Grid/list of existing Plant Owner organisations is visible, no blank screen or crash

# TC_PO_002 - Verify Plant Owner Registry Grid Columns
Steps
Login as Super Admin
Navigate to Plant Owners
Inspect the grid column headers
Expected Result
Company Name, Users count, Active Projects, and Status columns are visible
Company Name, Users, and Active Projects are rendered as clickable blue-font links
No "Type" or "Category" column is present (both were confirmed removed per client feedback)
No org-level "Last Login" column is present (login belongs to a person, not an organisation)

# TC_PO_003 - Verify "+ New Plant Owner" Button Opens the Registration Form
Steps
Login as Super Admin
Navigate to Plant Owners
Click "+ New Plant Owner"
Expected Result
New Plant Owner form opens with a "Basic Information" tab and an "Address" tab
Basic Information tab is active/selected by default

# TC_PO_004 - Verify a Plant Owner's Own Page Shows Overview / Users / Projects / Audit Tabs
Steps
Login as Super Admin
Open any existing Plant Owner organisation record
Inspect the tab bar
Expected Result
Tabs present: Overview, Users, Projects, Audit
Each tab loads its respective content without error when clicked

# TC_PO_005 - Verify the Plant Owner's Own Users Tab Loads Correctly
Steps
Login as Super Admin
Open a Plant Owner organisation
Click the Users tab
Expected Result
Only that organisation's users are listed (Person, Project Access count, Account Status, Last Sign-In, Action)
"Add User" action is available directly from this tab

---

# 2. Organisation Registration (CRUD)

**Spec File:** `plant-owner-crud.spec.ts`

# TC_PO_006 - Verify New Plant Owner Basic Information Fields
Steps
Login as Super Admin
Open "+ New Plant Owner"
Inspect the Basic Information tab
Expected Result
Company Name* (text), Status* (defaults to Active), Industry/Sector* (controlled searchable list), Product Types Manufactured* (controlled filtered multi-select), and an optional "Other Product Types / Details" free-text field are all present

# TC_PO_007 - Verify New Plant Owner Address Tab Fields
Steps
On the New Plant Owner form, switch to the Address tab
Expected Result
Address Line 1, Address Line 2, City, State/Region, Postal Code, and Country fields are present here (not on Basic Information)
Country is presented as a dropdown

# TC_PO_008 - Verify "Save Plant Owner" Creates the Organisation Only
Steps
Complete Basic Information (Company Name = "Automation Testing Plant Owner CRUD") and Address for a new Plant Owner
Click "Save Plant Owner"
Expected Result
Organisation record is created and appears in the Plant Owners registry
No user account and no project grant is created by this action alone

# TC_PO_009 - Verify "Save & Add User" Chains Into the Add User Form
Steps
Complete a New Plant Owner form (Company Name = "Automation Testing Plant Owner Chain Flow")
Click "Save & Add User" instead of "Save Plant Owner"
Expected Result
Organisation is saved
User immediately lands on the Add User form for that newly created organisation, with Organisation Group and Organisation both pre-locked to it

# TC_PO_010 - Verify Product Types Manufactured Accepts Multiple Selections
Steps
On New Plant Owner, open Product Types Manufactured
Select 2 or more product types
Expected Result
Both selections are retained as chips/tags in the field
Saving the organisation persists all selected values

# TC_PO_011 - Verify Editing an Existing Plant Owner's Basic Information
Steps
Open the "Automation Testing Plant Owner CRUD" organisation created in TC_PO_008
Edit the Industry/Sector or Product Types field via View/Edit
Save the change
Expected Result
Updated values are persisted and reflected immediately on the organisation's Overview tab

# TC_PO_012 - Verify Plant Owner Organisations Are Never Hard-Deleted (Deactivate Instead)
Steps
Open the "Automation Testing Plant Owner CRUD" organisation (has users/history)
Locate the row-level action in the registry
Expected Result
Action available is "View/Edit" — no delete/trash icon is present for an organisation that has any user, project, or audit history
Setting Status to Inactive is the only way to retire the record; the record itself is never removed

# TC_PO_052 - Verify a Genuinely Empty Plant Owner Organisation Can Still Be Deleted
Steps
Create a brand-new Plant Owner test organisation with zero users, zero projects, and zero audit history
Locate its row-level action in the registry
Expected Result
A Delete action is available for this specific zero-history record — distinct from TC_PO_012, which covers an organisation that already has history and must show View/Edit only, per the client feedback tracker's carve-out ("delete may remain available only for a genuinely empty org record created in error")
Clean up by deleting this specific empty test record (safe — it has no history to preserve)

# TC_PO_053 - Verify Plant Owner Status Value Reads "Inactive" (Not "Obsolete")
Steps
Open an existing/test Plant Owner organisation and set its Status to the retired value
Inspect the Status field on the organisation and the Status column in the registry
Expected Result
Displayed value reads "Inactive" everywhere — the legacy "Obsolete" label does not appear
Note: the behavioral question of what happens to existing users/access when set to Inactive is still an OPEN QUESTION per the client feedback tracker (section 5, Q1) — record the actual observed behavior (does it block only new grants, or cascade-suspend existing users?) as a finding rather than asserting a specific expected outcome until the client confirms

# TC_PO_054 - Verify Duplicate Plant Owner Company Name Triggers a Warning
Steps
Note an existing Plant Owner test organisation's Company Name (e.g. "Automation Testing Plant Owner CRUD")
Attempt to create a second, new Plant Owner organisation using the exact same Company Name
Expected Result
A duplicate-name warning is shown before/at save — per the client feedback tracker (item 3c), flagged as likely applicable symmetrically to Plant Owner registration even though it was raised under the External Registry section
Note: if the live build does not yet show this warning, log it as NOT YET IMPLEMENTED per the tracker's own status, not as an accepted gap

---

# 3. Plant Owner Users — Add User / Manage Account / Disable Account (CRUD)

**Spec File:** `plant-owner-crud.spec.ts`

# TC_PO_013 - Verify Adding a Plant Owner User Locks Organisation Group and Organisation
Steps
From the "Automation Testing Plant Owner CRUD" organisation's own Users tab, click Add User
Inspect the Access Setup panel
Expected Result
Organisation Group shows "Plant Owner • locked"
Organisation shows the specific company name, locked/pre-filled and not editable/selectable

# TC_PO_014 - Verify New Plant Owner User Account Defaults
Steps
Complete First Name, Last Name, Email (e.g. `po.crud.user1@automationtesting.test`), Contact Number, and Temporary Password for a new Plant Owner user
Submit Create User
Expected Result
Account Status is "Invitation Pending"
Global Search/Project shows "T2 Master Data • No project access"
No Plant Owner project profile (Commercial & Technical / Technical Only) is set at this stage

# TC_PO_015 - Verify Mandatory Field Validation on Add Plant Owner User
Steps
Open Add User under the Plant Owner test organisation
Leave First Name, Last Name, Email, or Temporary Password blank and attempt to submit
Expected Result
Submission is blocked; inline validation appears on each missing mandatory field

# TC_PO_016 - Verify Temporary Password Must Be Changed on First Login
Steps
Create a Plant Owner test user with a temporary password
Log in as that user for the first time using the temporary password
Expected Result
User is required to change the password before proceeding
Helper text on the Add User form already stated this requirement before creation

# TC_PO_017 - Verify Manage Account Screen Title, Button, and Locked Fields
Steps
Open the "Automation Testing Plant Owner CRUD" user created in TC_PO_014
Click Manage Account (edit)
Expected Result
Screen title reads "Manage Account" (not "Edit User")
Primary action button reads "Save Changes"
Organisation field is locked/read-only
Email field is read-only (not editable)
No Temporary Password field is present anywhere on this screen

# TC_PO_018 - Verify Manage Account Resembles the Create User Form Layout
Steps
Compare the Manage Account screen layout against the Add User (create) form for the same organisation
Expected Result
Field groupings and layout visually match the create form except for the differences called out in TC_PO_017 (title, button label, locked Organisation, read-only Email, no Temporary Password)

# TC_PO_019 - Verify Editable Fields on Manage Account (Plant Owner)
Steps
On Manage Account for a Plant Owner user, attempt to edit First Name, Last Name, and Contact Number
Save Changes
Expected Result
All three fields are editable and the updated values persist after Save Changes
Organisation Group, Organisation, and Email remain unchanged and non-editable throughout

# TC_PO_020 - Verify No Tier (T1/T2/T3) Field Exists on Plant Owner Manage Account
Steps
Open Manage Account for any Plant Owner user
Inspect all visible fields
Expected Result
No editable "Tier" or "Plan" (T1/T2/T3) field is present anywhere on the screen
An optional read-only "Access Summary" (Organisation group, applicable profile, Global Search entitlement, individually granted projects) may be shown, but nothing on it is editable

# TC_PO_021 - Verify Disable Account Replaces Delete User for Plant Owner Users
Steps
Open the Plant Owner test user's row-level actions (from the org's own Users tab)
Inspect available actions
Expected Result
Action available is "Disable Account" — there is no "Delete User" affordance anywhere for a Plant Owner user account
Clicking Disable Account requires explicit confirmation before it takes effect

# TC_PO_022 - Verify Disabling a Plant Owner Account Blocks Login Immediately
Steps
Disable the "Automation Testing Plant Owner Disable Flow" test user's account (create this dedicated record first if not already present)
Attempt to log in as that user
Expected Result
Login is blocked immediately
Account Status shows "Disabled"
Account and its access history remain visible in the UI for audit — nothing is deleted

# TC_PO_023 - Verify Disabled Account History Is Retained, Not Removed
Steps
After disabling the test user in TC_PO_022, reopen their account record
Expected Result
The account still appears in the org's Users tab and in Audit history
All prior grants/history remain visible and intact — the record is never removed from any list

---

# 4. Project Access Grants (CRUD)

**Spec File:** `plant-owner-crud.spec.ts`

# TC_PO_024 - Verify Grant Project Access Form Fields for a Plant Owner User
Steps
Open Grant Project Access for the "Automation Testing Plant Owner CRUD" user
Inspect the form
Expected Result
Project* (dropdown, scoped to "Automation Testing Project"), Plant Owner Profile* (Commercial & Technical / Technical Only), and Start Date* are present
Person, Organisation, and Access Profile context are pre-fixed and read-only

# TC_PO_025 - Verify Commercial & Technical Grants Show "No Expiry"
Steps
On Grant Project Access, select Plant Owner Profile = "Commercial & Technical" and a Start Date
Expected Result
Calculated Expiry shows "No expiry" (or equivalent) — never a dated calculation
Grant continues indefinitely until explicitly revoked or the account is disabled

# TC_PO_026 - Verify Technical Only Grants Also Show "No Expiry" for Plant Owner (per client correction)
Steps
On Grant Project Access, select Plant Owner Profile = "Technical Only" and a Start Date
Expected Result
Calculated Expiry shows "No expiry" for this Plant Owner user, per the client's confirmed correction that no Plant Owner grant of any profile expires automatically
Note: if the live build instead calculates an 18-month expiry for Technical Only, log this as a deviation from the confirmed business rule (BR-11 as corrected 2026-08-10), not as an accepted default

# TC_PO_027 - Verify Grant Project Access Creates One Grant Record
Steps
Complete and submit Grant Project Access for the test user on "Automation Testing Project"
Expected Result
Exactly one user–project grant record is created with Person, Organisation, and Access Profile all pre-fixed from context
Grant Status shows Scheduled or Active depending on the Start Date entered

# TC_PO_055 - Verify Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending"
Steps
Immediately after creating a new Plant Owner test user, before that user ever logs in (Account Status still "Invitation Pending")
Attempt Grant Project Access for that user
Expected Result
Grant is created successfully — first login/password change is not a prerequisite for granting project access, per the client feedback tracker's open question (section 5, Q2), which must be explicitly confirmed by this test rather than assumed

# TC_PO_028 - Verify a Plant Owner User's Project Profile Can Differ Per Project
Steps
Grant the test user Commercial & Technical on "Automation Testing Project"
Grant the same user Technical Only on a second distinct test project (create one if needed, following the same naming convention)
Open the user's Project Access tab
Expected Result
Each project row shows an independent Project Profile, Start, Expiry, and Access State
The two grants do not overwrite or influence each other

# TC_PO_029 - Verify Editing One Project's Profile Does Not Affect Another Project's Grant
Steps
On the multi-project test user from TC_PO_028, edit the Project Profile on one project only (e.g. change Technical Only to Commercial & Technical)
Expected Result
Only the edited project's grant record changes
The other project's existing grant remains completely unchanged

# TC_PO_030 - Verify a Plant Owner Grant Record Is Not Duplicated Across Entry Points
Steps
Grant the test user access to "Automation Testing Project" from the org's own Users tab
Immediately re-open the same user via Access Management → Users → Plant Owners tab → Project Access
Expected Result
The exact same grant (Project, Profile, Start, Expiry, Status) appears — not a duplicate record

---

# 5. Negative Test Cases

**Spec File:** `plant-owner-negative.spec.ts`

# TC_PO_031 - Verify New Plant Owner Cannot Be Saved With Mandatory Fields Missing
Steps
Open "+ New Plant Owner"
Leave Company Name, Status, Industry/Sector, or Product Types Manufactured blank
Attempt to save
Expected Result
Save is blocked; inline validation appears on each missing mandatory field

# TC_PO_032 - Verify Industry/Sector and Product Types Only Accept Controlled-List Values
Steps
Open New Plant Owner
Attempt to type an arbitrary, non-listed free-text value directly into Industry/Sector without selecting from the list
Expected Result
Value is not accepted as a final selection unless chosen from (or explicitly added to) the maintained controlled list — unrestricted free text is not saved as-is
Note: if the live build allows unrestricted free text to be saved directly, log as a deviation per the client feedback tracker (item 1g)

# TC_PO_033 - Verify Duplicate Email Is Rejected on an Active Plant Owner Account
Steps
Attempt to create a second Plant Owner user using the exact same email already tied to an active "Automation Testing Plant Owner Negative" test account
Expected Result
Save is blocked with a duplicate-email validation error
No second account is created for that email

# TC_PO_034 - Verify Duplicate Email on a Disabled Account Shows "Open Account" Instead of a Plain Error
Steps
Disable a dedicated "Automation Testing Plant Owner Negative" test account
Attempt to create a brand-new Plant Owner user using that same (now-disabled) account's email
Expected Result
Instead of a plain validation error, the system shows: "An existing disabled account uses this email. Open the account to review and reactivate it." with an "Open Account" button
Clicking "Open Account" navigates to the existing disabled account — it does NOT create a new account and does NOT change that account's org/role

# TC_PO_035 - Verify Organisation Field Cannot Be Changed on an Existing Plant Owner User
Steps
Open Manage Account for an existing Plant Owner user
Attempt to change the Organisation field to a different Plant Owner company
Expected Result
Organisation field is locked/read-only and cannot be changed under any circumstance
The only supported path to move a person to a different organisation is: disable the existing account, then create a brand-new account with a new email under the new organisation

# TC_PO_036 - Verify Email Field Cannot Be Changed After Account Creation
Steps
Open Manage Account for an existing Plant Owner user
Attempt to edit the Email field
Expected Result
Email field is read-only; no edit is possible after initial account creation

# TC_PO_037 - Verify Attempting to Grant Access With No Project Selected Is Blocked
Steps
Open Grant Project Access for a Plant Owner user
Leave the Project field unselected and attempt to submit
Expected Result
Submission is blocked with a required-field validation message on Project

# TC_PO_038 - Verify a Suspended/Disabled Plant Owner Account Cannot Log In
Steps
Set the "Automation Testing Plant Owner Disable Flow" account to Suspended, attempt login, then set it to Disabled and attempt login again
Expected Result
Login is rejected in both cases before any project grant is evaluated
No customer-facing notification is sent on Disable

---

# 6. Edge Cases

**Spec File:** `plant-owner-edge-cases.spec.ts`

# TC_PO_039 - Verify a Plant Owner Organisation With Zero Projects Displays Correctly
Steps
Open a Plant Owner organisation that has zero linked projects
Inspect its Projects tab and its "Active Projects" registry column
Expected Result
Projects tab shows an empty state (no crash, no broken grid)
"Active Projects" count on the registry shows 0, not blank or an error

# TC_PO_040 - Verify a Plant Owner User With Zero Project Grants Displays Correctly
Steps
Open the Plant Owner test user immediately after creation (before any Grant Project Access)
Inspect their Project Access tab
Expected Result
Project Access tab shows 0 projects / empty state
Account Status and T2 Master Data entitlement are still correctly displayed despite zero grants

# TC_PO_041 - Verify Re-Registering a Disabled Account's Email Under a New Org Requires a New Email
Steps
Following on from TC_PO_034, attempt to bypass "Open Account" and instead complete a brand-new account using a genuinely different email but otherwise-identical name/details
Expected Result
A new, separate account is created successfully with its own new email
The original disabled account remains disabled and unchanged — it is never merged, reactivated into the new org, or altered by the new account's creation

# TC_PO_042 - Verify Reactivating a Disabled Plant Owner Account Restores Only Its Original Org/Role
Steps
Open the disabled test account from TC_PO_034/041 via "Open Account"
Reactivate the account
Expected Result
Account returns to Active status with exactly the same Organisation and role it had before being disabled
Reactivation provides no mechanism to change Organisation or role during the process

# TC_PO_043 - Verify Long Input Strings Are Handled Without Breaking the Layout
Steps
Create a Plant Owner test organisation with a very long Company Name (150+ characters) and a Plant Owner user with a long First/Last Name (100+ characters)
Save both
Expected Result
Values save without server error
Registry and Manage Account screens truncate or wrap the long text gracefully without breaking the layout

# TC_PO_044 - Verify Special Characters in Company Name and User Names Are Handled Safely
Steps
Create a Plant Owner test organisation and user using special characters (e.g. `O'Brien & Sons — Ltd.`, accented characters, emoji) in Company Name / First Name
Save
Expected Result
Values save and display correctly without corruption
No script executes and no server error occurs (basic XSS/input-sanitization check)

# TC_PO_045 - Verify a Plant Owner User With Grants on Many Projects Displays Correctly
Steps
Grant the "Automation Testing Plant Owner CRUD" test user access to 5 or more distinct test projects with a mix of Commercial & Technical and Technical Only profiles
Open the Project Access tab
Expected Result
All grants are listed independently with correct Profile/Start/Expiry/State per row
No row's data bleeds into another row's display

---

# 7. Integration Test Cases (with Other Modules)

**Spec File:** `plant-owner-integration.spec.ts`

# TC_PO_046 - Verify a User Created via Plant Owner's Own Users Tab Appears Identically in the Global Users Module
Steps
Create a new Plant Owner user from the "Automation Testing Plant Owner CRUD" organisation's own Users tab (Entry Point A)
Navigate to the global Users module → Plant Owners tab
Locate the newly created user
Expected Result
The user appears in the global Users → Plant Owners tab with identical Name, Organisation, Project Access, and Account Status values
This is the same single underlying record, not a duplicate — editing it from either view updates the same record

# TC_PO_047 - Verify a Grant Created From the Plant Owner's Own Users Tab Is Visible From the Global Users Module
Steps
Grant project access to a Plant Owner user from the organisation's own Users tab
Open the same user via the global Users module → Plant Owners tab → Project Access
Expected Result
The exact same grant (Project, Profile, Start, Expiry, Status) is visible — not a duplicate or divergent record

# TC_PO_048 - Verify Disabling an Account From the Global Users Module Reflects Back on the Plant Owner's Own Users Tab
Steps
From the global Users module → Plant Owners tab, Disable Account for the test user
Navigate back to the originating Plant Owner organisation's own Users tab
Expected Result
The same user shows Account Status = Disabled on the organisation's own Users tab as well — the disable action is reflected everywhere the account appears, immediately and consistently

# TC_PO_049 - Verify Plant Owner's Contextual "Create Project" Route Pre-Fills the Owner (or Log Deviation)
Steps
From the "Automation Testing Plant Owner CRUD" organisation's own Projects tab, click "Create Project"
Expected Result
Plant Owner field is pre-filled and locked to this organisation in Step 1 of the wizard
Note: if the live build instead shows an open, unlocked dropdown (a previously confirmed live deviation from spec), log this as a defect rather than silently accepting it

# TC_PO_050 - Verify a Plant Owner User Appears as Eligible in Step 3 of Project Creation
Steps
Create a new test project under "Automation Testing Plant Owner CRUD" via the Create Project wizard
Reach Step 3 (User Access)
Expected Result
Every user under the selected Plant Owner (including the test users created earlier) appears in the eligible-person list with an initial Access State of "Not Granted"

# TC_PO_051 - Verify Global Search Reflects a Plant Owner User's T2 Master Data Entitlement Without Any Grant
Steps
Log in as a Plant Owner test user who has zero project grants
Run a Global Search
Expected Result
T2 Master Data content is visible automatically (in addition to T1) — this entitlement is independent of and requires no project grant

---

# 8. Audit Trail & Global Date Format

**Spec File:** `plant-owner-audit.spec.ts`

# TC_PO_056 - Verify the Organisation's Own Audit Tab Shows "Changed By" as Name + Role
Steps
Perform an action on a Plant Owner test org/user that generates an audit entry (e.g. disable a test user)
Open the organisation's own Audit tab
Expected Result
Changed By column shows the format "<Person Name> · <Role>" (e.g. "Sarah Lim · Super Admin"), not a bare username or ID

# TC_PO_057 - Verify System-Triggered Events Show "Live Access System" as Changed By
Steps
Trigger a system-driven event if reachable from this module (e.g. an automatic status recalculation)
Inspect the resulting Audit tab entry
Expected Result
Changed By shows the literal string "Live Access System" for automatic/system-driven actions, not a blank value or a TPS user's name
Note: if no system-triggered event is reachable/testable from the Plant Owner module specifically, mark this case as not executable here and cross-reference the Users/Access Renewals module instead

# TC_PO_058 - Verify Audit Entries Use a "Project / Scope" Column, Not "Module"
Steps
Open the Plant Owner organisation's own Audit tab
Expected Result
Column header reads "Project / Scope" (not "Module")
Project-related entries show "<Project Number> — <Project Name>"; account-level (non-project) entries show the literal value "Account"

# TC_PO_059 - Verify Routine Login Does Not Create an Audit Entry
Steps
Note the current audit entry count for a Plant Owner test user
Log in as that user
Recheck the organisation's own Audit tab
Expected Result
No new audit row is created for the successful login itself — Last Sign-In updates on the user's own profile, but the Audit tab must not fill up with routine login events

# TC_PO_060 - Verify Grant Dates Use the Confirmed Global Date Format
Steps
Open a Plant Owner user's Project Access tab where a grant has a Start Date (and an Expiry where applicable)
Expected Result
Dates display in the confirmed cross-module format, e.g. "13 Aug 2026" (with an "| Expires 13 Feb 2028" style suffix where an expiry applies) — not a raw ISO string or an inconsistently formatted date

---

# How to Add a New Test Case

Follow these steps when adding a new test case to this module:

**Step 1 — Add the entry to this file**
Copy the template below, fill all fields, and paste it under the appropriate section:

```
# TC_PO_XXX - <Short Descriptive Title>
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
| Page Load & UI Structure | `plant-owner-page-load.spec.ts` |
| Organisation Registration (CRUD) | `plant-owner-crud.spec.ts` |
| Users — Add/Manage/Disable (CRUD) | `plant-owner-crud.spec.ts` |
| Project Access Grants (CRUD) | `plant-owner-crud.spec.ts` |
| Negative Test Cases | `plant-owner-negative.spec.ts` |
| Edge Cases | `plant-owner-edge-cases.spec.ts` |
| Integration Test Cases | `plant-owner-integration.spec.ts` |
| Audit Trail & Global Date Format | `plant-owner-audit.spec.ts` |

**Step 3 — Use this Playwright script template:**
```typescript
// TC_PO_XXX
test('TC_PO_XXX – <Title>', async ({ page }) => {
  test.setTimeout(60_000);

  // Pre-condition
  await page.goto('/plant-owners');

  // Action
  // ... interact with the Plant Owner registry / org / user forms ...

  // Assertion
  await expect(page.locator('...')).toBeVisible();
});
```

**Step 4 — Run the new test in headed mode to confirm it passes:**
```bash
npx playwright test tests/plant_owner_module/ --grep "TC_PO_XXX" --project=chromium --headed
```

---

*Document maintained by QA Automation | Last Updated: 2026-08-27*
