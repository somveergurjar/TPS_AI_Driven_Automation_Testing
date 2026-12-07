# Plant Owner Module Test Cases (full coverage, role-wise)

**User story:** `user-stories/Plant_Owner_Module_UserStory.md` (AC-1 to AC-40, OP-1 to OP-16)

**How this set is organised**
- Part 1: new role-wise cases (`TC_PO_ROLE_*`)
- Part 2: new cases for criteria not covered before (`TC_PO_061` onwards)
- Part 3: existing cases `TC_PO_001` to `TC_PO_060`; full steps stay in `tests/plant_owner_module/Plant_Owner_Module_TestCases.md`
- Part 4: traceability, AC to test cases

**Status of new cases:** written, not executed, not yet automated.

## Test data and rules
- Project: 2609-01 only (re-check the pointer before each run).
- Create own records named "Automation Testing <FunctionName>". Never change seed records.
- Write probes only on records the test created. Build request bodies from that record, never replay a captured one.
- Clean up by revoke / suspend / Inactive, never by deleting records with history.
- For every blocked action check both: UI (control hidden or disabled) and API (401/403, nothing changed).
- Accounts come from `ENV.roles` (`tests/support`); PO Tech uses `PO_TECH_*`.

---

# Part 1. Role-wise test cases

## 1.1 Super Admin

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_001 | P1 | Run the full flow: create org, add user, create or use project, grant Commercial & Technical, log in as the user | Each step succeeds; the user sees only the granted project | 7, 14, 21, 26 |
| TC_PO_ROLE_002 | P1 | Open registry and Overview, Users, Projects, Audit of an org | All load; New, Edit, Add User controls present | 1, 9 |
| TC_PO_ROLE_003 | P1 | Edit org, suspend and reactivate own test user, inactivate and reactivate own test org | All succeed with reason where required, and are audited | 10, 18, 32 |
| TC_PO_ROLE_004 | P1 | Grant, edit profile, revoke on own test user | All succeed; one record; audit has three entries | 22, 25, 34 |
| TC_PO_ROLE_005 | P1 | Assign then remove Drawing Approval Authority | Saved and audited with before and after | 29 |

## 1.2 TPS Engineer

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_006 | P1 | Open registry and all org tabs | Visible read-only; same field values as Super Admin (no empty fields) | 9, 11 |
| TC_PO_ROLE_007 | P1 | Look for New Plant Owner, Edit, Add User, Resend Invitation, Projects tab Save footer | None offered | 11, BR-11 |
| TC_PO_ROLE_008 | P1 | API with Engineer token: create, update, delete a Plant Owner (own test record); create user under it | 403 for each; record unchanged | BR-11 |
| TC_PO_ROLE_009 | P1 | Project > User Access: grant, edit, revoke an eligible Plant Owner user | Allowed; audited with Engineer as actor | 22, 25 |
| TC_PO_ROLE_010 | P1 | Try to assign Drawing Approval Authority in every grant / edit form, then by API | No control; API rejects | 29 |
| TC_PO_ROLE_011 | P2 | Edit start date of a saved grant | Read-only; API rejects | 21 |
| TC_PO_ROLE_012 | P2 | Try to suspend a Plant Owner user, create a project, inactivate the org | Blocked in UI and API | 18, 32 |
| TC_PO_ROLE_013 | P2 | Open main Audit Log | Allowed | 34 |

## 1.3 TPS Affiliate and Project Director

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_014 | P1 | Affiliate: look for Plant Owners menu and open `/plant-owners` directly | No menu; page blocked | 31 |
| TC_PO_ROLE_015 | P1 | Affiliate: API list, create, update Plant Owner; grant access to a Plant Owner user | 403; nothing changed | BR-11 |
| TC_PO_ROLE_016 | P2 | Project Director (assigned): open Plant Owner pages and try changes | Rights equal those of the account's Access Profile; the assignment adds no Plant Owner admin rights | BR-11 |

## 1.4 Plant Owner user, Commercial & Technical

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_017 | P1 | Log in; read sidebar and profile line | Only granted-user menus; line reads "Plant Owner"; no Plant Owners, Externals, Users | 31 |
| TC_PO_ROLE_018 | P1 | Open Projects | Only granted projects of own organisation | 26 |
| TC_PO_ROLE_019 | P1 | Open project documents; compare with the matrix | Every row marked X for C&T is visible, including commercial categories; T3 and Internal Only absent | 27 |
| TC_PO_ROLE_020 | P1 | Preview and download one visible document | Both succeed (200) and are audited | 27 |
| TC_PO_ROLE_021 | P1 | Open drawings; open a client-visible one, then a hidden one by URL and API | Visible opens; hidden returns 403; every listed row can be opened | 28 |
| TC_PO_ROLE_022 | P1 | Open `/plant-owners`, `/externals`, `/users`, `/audit-log` directly and call their APIs | Blocked / 403; no data in the response | 31 |
| TC_PO_ROLE_023 | P2 | Try to create or change a grant (own or colleague's) by API | 403 | BR-11 |
| TC_PO_ROLE_024 | P2 | Look for Request Renewal and Access Renewals; check the renewals queue as Super Admin | No Renew control; this user absent from counts and queue | 24 |

## 1.5 Plant Owner user, Technical Only

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_025 | P1 | Open project documents | Technical rows visible; no commercial categories in list, search or counts | 27 |
| TC_PO_ROLE_026 | P1 | Call preview / download for a commercial document by id and path | 403 | 27 |
| TC_PO_ROLE_027 | P1 | Open drawings | Same release rules as AC-28; hidden returns 403 | 28 |
| TC_PO_ROLE_028 | P2 | Same user with C&T on a second sanctioned project | Commercial content appears only in the C&T project (blocked while only one project is sanctioned) | 23 |

## 1.6 Plant Owner user without effective access

| ID | Priority | State | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_029 | P1 | Active, no grant | Empty project list; T1/T2 non-client-specific search only; project URL and API 403 | 26, 30 |
| TC_PO_ROLE_030 | P1 | Scheduled grant (future start) | Project hidden; documents and drawings 403 | 25 |
| TC_PO_ROLE_031 | P1 | Revoked grant, session already open | Next request is blocked; list, preview, download, drawings and search all deny (retest PD-AM-02) | 25, 27 |
| TC_PO_ROLE_032 | P1 | Suspended | Session ends; login refused; grants kept | 18 |
| TC_PO_ROLE_033 | P1 | Disabled (only if the control exists, OP-4) | Login refused; history retained; no email sent | 18 |
| TC_PO_ROLE_034 | P1 | Organisation Inactive | Session ends; login shows the Plant Owner inactive message | 32 |
| TC_PO_ROLE_035 | P2 | Invitation Pending with a grant | No content until first login and password change | 15, 21 |

## 1.7 Drawing approval authority

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_036 | P1 | PO user with grant, no authority, opens a drawing awaiting client response | Read-only; no Approve / Reject; API rejects | 29 |
| TC_PO_ROLE_037 | P1 | PO user with authority approves a test drawing | Recorded in Approval History; emails per matrix | 29, 33 |
| TC_PO_ROLE_038 | P1 | Remove authority, revoke, or suspend while a decision is pending | Approve / Reject disappear and API rejects at once | 29 |

## 1.8 External, other Plant Owner, anonymous

| ID | Priority | Steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_ROLE_039 | P1 | External user opens Plant Owner pages and APIs | Blocked / 403 | 31 |
| TC_PO_ROLE_040 | P1 | User of Plant Owner B requests Plant Owner A's project, documents, drawings, files by id | 403 / 404; no name, count or existence revealed | 26 |
| TC_PO_ROLE_041 | P1 | Download with another project id in the URL, and with backslashes in `filePath` | Denied (retest PD-AM-03, PD-AM-04) | 27 |
| TC_PO_ROLE_042 | P1 | Not logged in: open `/plant-owners`; call APIs without token | Redirect to login; 401 | 31 |

---

# Part 2. Additional test cases

| ID | Priority | Title and steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_061 | P2 | Filter the registry by each filter, partial and mixed case | Only matching rows | 2 |
| TC_PO_062 | P3 | Click Reset Filters | Filters cleared; full list | 2 |
| TC_PO_063 | P2 | Add an org and watch the total count, Users count and Active Projects count | Counts match the data without a manual reload | 2 |
| TC_PO_064 | P3 | Click the Users and Active Projects counts | Opens that org's Users / Projects | 1 |
| TC_PO_065 | P3 | Compare Action icons on Plant Owners and Externals | Consistent (point 11) | 3 |
| TC_PO_066 | P3 | Choose "Other / Not Listed" and leave details blank | Blocked with message; log as not implemented if the option is absent | 4 |
| TC_PO_067 | P2 | Fill the form and click Cancel | Nothing saved | 7 |
| TC_PO_068 | P2 | Type in the middle of Company Name and address fields, new and edit | Caret stays in place (point 32) | 8 |
| TC_PO_069 | P3 | Open each org tab and look for Edit | Only on Overview (point 7) | 9 |
| TC_PO_070 | P2 | Click a project name in the Projects tab | Opens that project (point 5) | 12 |
| TC_PO_071 | P2 | Edit an existing project | Plant Owner and Project Number read-only | 13 |
| TC_PO_072 | P1 | Set the permanent password equal to the temporary one | Rejected (OP-10) | 15 |
| TC_PO_073 | P2 | Assign a self-registered General User to a test org | Same record moves to Plant Owners; Registration Source kept | 19 |
| TC_PO_074 | P2 | Enter a past Start Date | Rejected | 21 |
| TC_PO_075 | P1 | Close a test project that has both profiles granted (only on a project created for this, with approval) | Both stay Active, "No expiry" | 24 |
| TC_PO_076 | P1 | Revoke without a reason, then with one | Blocked, then revoked immediately; other grants unchanged | 25 |
| TC_PO_077 | P2 | Re-grant after revoke | Same single relationship; history kept | 22, 25 |
| TC_PO_078 | P2 | Open grant and edit forms in all four routes and look for the approval checkbox (Super Admin) | Present in every route (point 89) | 29 |
| TC_PO_079 | P1 | Global Search before grant, with grant, after revoke | Project content appears only while granted | 30 |
| TC_PO_080 | P1 | Inactivate own test org, open the dialog, Cancel | Impact list shown; reason required; nothing changes | 32 |
| TC_PO_081 | P1 | While Inactive check labels, Add User, grant (UI and API), revoke | "Blocked – Organisation Inactive"; add and grant blocked (API 400); revoke works | 32 |
| TC_PO_082 | P2 | Edit Project of an Inactive owner | Owner still selected, marked inactive | 32 |
| TC_PO_083 | P1 | Reactivate with Active, Suspended and Scheduled-grant users | Only valid access resumes; no dates reset | 32 |
| TC_PO_084 | P1 | Client approval decision on a test drawing | PO with access gets the email, no in-app alert | 33 |
| TC_PO_085 | P1 | Same event for a PO without access or revoked | No email | 33 |
| TC_PO_086 | P2 | Open Project Engineer and Director pickers and search a PO user | Not listed | 33 |
| TC_PO_087 | P1 | Create, edit, suspend, grant, edit grant, revoke; read Audit | One entry each with actor, before/after, reason | 34 |
| TC_PO_088 | P3 | Export audit | File matches on-screen rows | 34 |
| TC_PO_089 | P2 | Open GRANT and REVOKE audit detail popups | Dates in the app format, not ISO | 35 |
| TC_PO_090 | P2 | Refresh, navigate away and back, re-login after creating org, user, grant | All persist | 36 |
| TC_PO_091 | P3 | Run registry and forms on Firefox and a 1366x768 screen; use browser Back | No layout break or lost state | Tech notes |
| TC_PO_092 | P2 | Double-click Save Plant Owner and Grant | One record only | 7, 22 |

---

## Cases from the 3 Dec 2026 screens

| ID | Priority | Title and steps | Expected result | AC |
|---|---|---|---|---|
| TC_PO_093 | P1 | List header and columns: open Plant Owners | Title, record count, three buttons, nine columns, View and Edit icons | 1 |
| TC_PO_094 | P1 | Filter each of the six filter columns, one at a time | Only matching rows; count matches | 2 |
| TC_PO_095 | P2 | Combine two filters; then use a value with no match; then Reset Filters | Filters combine; empty state; full list restored | 2 |
| TC_PO_096 | P1 | Click Save Plant Owner with all fields empty | Red borders and the three exact "... is required." messages; nothing saved | 5 |
| TC_PO_097 | P1 | Click Save & Add User with all fields empty | Same messages; Add User does not open | 5 |
| TC_PO_098 | P2 | Fill fields one by one; try spaces only in Company Name | Each message clears; spaces only is rejected | 5 |
| TC_PO_099 | P1 | Fill both tabs, switch between them, save | Data kept; all values shown in View | 7 |
| TC_PO_100 | P1 | Click the eye icon on an own test record | Header, status badge, four tabs; Overview values match the list; empty values "-" | 9 |
| TC_PO_101 | P1 | Click the pencil icon, change a field on each tab, save | Prefilled form; changes shown in View and list; audit entry | 10 |
| TC_PO_102 | P2 | Clear a mandatory field in Edit and save; then Cancel | Message shown; old values kept | 10 |
| TC_PO_103 | P2 | Open Users, Projects and Audit tabs; compare counts with the list | Correct data and counts; empty states | 11, 12, 34 |
| TC_PO_104 | P1 | Export CSV with no filter | All records and columns, no Actions column | 37 |
| TC_PO_105 | P1 | Export CSV with a filter applied | Only filtered records | 37 |
| TC_PO_106 | P2 | Export a name containing a comma, quote and accent | One cell, readable | 37 |
| TC_PO_107 | P1 | Export CSV as each non Super Admin role | Record behaviour; rule to be confirmed | 37 |
| TC_PO_108 | P3 | Click Active Projects and Users counts | Matching tab opens | 38 |
| TC_PO_109 | P3 | Scroll the list both ways; hover a shortened name; click a name | Aligned headers; full name readable; organisation opens | 39 |
| TC_PO_110 | P2 | Refresh or browser Back with a part-filled form; double-click save | No partial or duplicate record | 40 |

Where an older case expects a different column set or no Last Login column (TC_PO_002), see AC-01 and OP-15.

---

# Part 3. Existing test cases (TC_PO_001 to TC_PO_060)

Specs are `tests/plant_owner_module/plant-owner-<name>.spec.ts`. "Not automated" means no spec exists.

Where an older case differs from the user story, follow the story: TC_PO_021 to 023 (live control may be Suspend, OP-4); TC_PO_017 to 019 (older specs describe a read-only "Manage Access" page from Aug 2026, re-check).

| ID | Title | AC | Spec |
|---|---|---|---|
| TC_PO_001 | Verify Plant Owner Registry Page Loads Successfully | AC-1 | page-load |
| TC_PO_002 | Verify Plant Owner Registry Grid Columns | AC-1 | page-load |
| TC_PO_003 | Verify "+ New Plant Owner" Button Opens the Registration Form | AC-4 | page-load |
| TC_PO_004 | Verify a Plant Owner's Own Page Shows Overview / Users / Projects / Audit Tabs | AC-9 | page-load |
| TC_PO_005 | Verify the Plant Owner's Own Users Tab Loads Correctly | AC-11 | page-load |
| TC_PO_006 | Verify New Plant Owner Basic Information Fields | AC-4 | crud |
| TC_PO_007 | Verify New Plant Owner Address Tab Fields | AC-4 | crud |
| TC_PO_008 | Verify "Save Plant Owner" Creates the Organisation Only | AC-7 | crud |
| TC_PO_009 | Verify "Save & Add User" Chains Into the Add User Form | AC-7 | crud |
| TC_PO_010 | Verify Product Types Manufactured Accepts Multiple Selections | AC-4 | crud |
| TC_PO_011 | Verify Editing an Existing Plant Owner's Basic Information | AC-10 | crud |
| TC_PO_012 | Verify Plant Owner Organisations Are Never Hard-Deleted (Deactivate Instead) | AC-3 | crud |
| TC_PO_013 | Verify Adding a Plant Owner User Locks Organisation Group and Organisation | AC-14 | crud |
| TC_PO_014 | Verify New Plant Owner User Account Defaults | AC-15 | crud |
| TC_PO_015 | Verify Mandatory Field Validation on Add Plant Owner User | AC-14 | crud |
| TC_PO_016 | Verify Temporary Password Must Be Changed on First Login | AC-15 | crud |
| TC_PO_017 | Verify Manage Account Screen Title, Button, and Locked Fields | AC-17 | crud |
| TC_PO_018 | Verify Manage Account Resembles the Create User Form Layout | AC-17 | crud |
| TC_PO_019 | Verify Editable Fields on Manage Account (Plant Owner) | AC-17 | crud |
| TC_PO_020 | Verify No Tier (T1/T2/T3) Field Exists on Plant Owner Manage Account | AC-17 | crud |
| TC_PO_021 | Verify Disable Account Replaces Delete User for Plant Owner Users | AC-18 | crud |
| TC_PO_022 | Verify Disabling a Plant Owner Account Blocks Login Immediately | AC-18 | crud |
| TC_PO_023 | Verify Disabled Account History Is Retained, Not Removed | AC-18 | crud |
| TC_PO_024 | Verify Grant Project Access Form Fields for a Plant Owner User | AC-21 | crud |
| TC_PO_025 | Verify Commercial & Technical Grants Show "No Expiry" | AC-24 | crud |
| TC_PO_026 | Verify Technical Only Grants Also Show "No Expiry" for Plant Owner (per client correction) | AC-24 | crud |
| TC_PO_027 | Verify Grant Project Access Creates One Grant Record | AC-21 | crud |
| TC_PO_028 | Verify a Plant Owner User's Project Profile Can Differ Per Project | AC-23 | crud |
| TC_PO_029 | Verify Editing One Project's Profile Does Not Affect Another Project's Grant | AC-23 | crud |
| TC_PO_030 | Verify a Plant Owner Grant Record Is Not Duplicated Across Entry Points | AC-22 | crud |
| TC_PO_031 | Verify New Plant Owner Cannot Be Saved With Mandatory Fields Missing | AC-5 | negative |
| TC_PO_032 | Verify Industry/Sector and Product Types Only Accept Controlled-List Values | AC-4 | negative |
| TC_PO_033 | Verify Duplicate Email Is Rejected on an Active Plant Owner Account | AC-16 | negative |
| TC_PO_034 | Verify Duplicate Email on a Disabled Account Shows "Open Account" Instead of a Plain Error | AC-16 | negative |
| TC_PO_035 | Verify Organisation Field Cannot Be Changed on an Existing Plant Owner User | AC-17 | negative |
| TC_PO_036 | Verify Email Field Cannot Be Changed After Account Creation | AC-16 | negative |
| TC_PO_037 | Verify Attempting to Grant Access With No Project Selected Is Blocked | AC-21 | negative |
| TC_PO_038 | Verify a Suspended/Disabled Plant Owner Account Cannot Log In | AC-18 | negative |
| TC_PO_039 | Verify a Plant Owner Organisation With Zero Projects Displays Correctly | AC-12 | edge-cases |
| TC_PO_040 | Verify a Plant Owner User With Zero Project Grants Displays Correctly | AC-15 | edge-cases |
| TC_PO_041 | Verify Re-Registering a Disabled Account's Email Under a New Org Requires a New Email | AC-16 | edge-cases |
| TC_PO_042 | Verify Reactivating a Disabled Plant Owner Account Restores Only Its Original Org/Role | AC-18 | edge-cases |
| TC_PO_043 | Verify Long Input Strings Are Handled Without Breaking the Layout | AC-8 | edge-cases |
| TC_PO_044 | Verify Special Characters in Company Name and User Names Are Handled Safely | AC-8 | edge-cases |
| TC_PO_045 | Verify a Plant Owner User With Grants on Many Projects Displays Correctly | AC-23 | edge-cases |
| TC_PO_046 | Verify a User Created via Plant Owner's Own Users Tab Appears Identically in the Global Users Module | AC-14 | integration |
| TC_PO_047 | Verify a Grant Created From the Plant Owner's Own Users Tab Is Visible From the Global Users Module | AC-22 | integration |
| TC_PO_048 | Verify Disabling an Account From the Global Users Module Reflects Back on the Plant Owner's Own Users Tab | AC-18 | integration |
| TC_PO_049 | Verify Plant Owner's Contextual "Create Project" Route Pre-Fills the Owner (or Log Deviation) | AC-13 | integration |
| TC_PO_050 | Verify a Plant Owner User Appears as Eligible in Step 3 of Project Creation | AC-20 | integration |
| TC_PO_051 | Verify Global Search Reflects a Plant Owner User's T2 Master Data Entitlement Without Any Grant | AC-30 | integration |
| TC_PO_052 | Verify a Genuinely Empty Plant Owner Organisation Can Still Be Deleted | AC-3 | not automated |
| TC_PO_053 | Verify Plant Owner Status Value Reads "Inactive" (Not "Obsolete") | AC-32 | not automated |
| TC_PO_054 | Verify Duplicate Plant Owner Company Name Triggers a Warning | AC-6 | not automated |
| TC_PO_055 | Verify Grant Project Access Can Be Completed While Account Status Is Still "Invitation Pending" | AC-21 | not automated |
| TC_PO_056 | Verify the Organisation's Own Audit Tab Shows "Changed By" as Name + Role | AC-34 | not automated |
| TC_PO_057 | Verify System-Triggered Events Show "Live Access System" as Changed By | AC-34 | not automated |
| TC_PO_058 | Verify Audit Entries Use a "Project / Scope" Column, Not "Module" | AC-34 | not automated |
| TC_PO_059 | Verify Routine Login Does Not Create an Audit Entry | AC-34 | not automated |
| TC_PO_060 | Verify Grant Dates Use the Confirmed Global Date Format | AC-35 | not automated |

---

# Part 4. Traceability

| AC | Test cases |
|---|---|
| 1 | 001, 002, 064, ROLE_002 |
| 2 | 061, 062, 063 |
| 3 | 012, 052, 065 |
| 4 | 003, 006, 007, 010, 032, 066 |
| 5 | 031 |
| 6 | 054 |
| 7 | 008, 009, 067, 092, ROLE_001 |
| 8 | 043, 044, 068 |
| 9 | 004, 069, ROLE_006 |
| 10 | 011, ROLE_003 |
| 11 | 005, ROLE_007 |
| 12 | 039, 070 |
| 13 | 049, 071 |
| 14 | 013, 015, 046 |
| 15 | 014, 016, 040, 072, ROLE_035 |
| 16 | 033, 034, 036, 041 |
| 17 | 017, 018, 019, 020, 035 |
| 18 | 021, 022, 023, 038, 042, 048, ROLE_032, ROLE_033 |
| 19 | 073 |
| 20 | 050 |
| 21 | 024, 027, 037, 055, 074, ROLE_011 |
| 22 | 030, 047, 077, 092, ROLE_009 |
| 23 | 028, 029, 045, ROLE_028 |
| 24 | 025, 026, 075, ROLE_024 |
| 25 | 076, 077, ROLE_030, ROLE_031 |
| 26 | ROLE_018, ROLE_029, ROLE_040 |
| 27 | ROLE_019, 020, 025, 026, 031, 041 |
| 28 | ROLE_021, ROLE_027 |
| 29 | 078, ROLE_005, 010, 036, 037, 038 |
| 30 | 051, 079, ROLE_029 |
| 31 | ROLE_014, 017, 022, 039, 042 |
| 32 | 053, 080, 081, 082, 083, ROLE_034 |
| 33 | 084, 085, 086 |
| 34 | 056, 057, 058, 059, 087, 088 |
| 35 | 060, 089 |
| 36 | 090 |
| 37 | 104, 105, 106, 107 |
| 38 | 108 |
| 39 | 109 |
| 40 | 110 |

Numbers without a prefix are `TC_PO_<number>`. ROLE numbers are `TC_PO_ROLE_<number>`.

**Note on IDs:** `tests/access_management_module/Access_Management_Suite_Universal_TestCases.md` reuses `TC_PO_001` to `TC_PO_037` with different meanings. The numbering here follows the Plant Owner module file and its specs.

## Suggested run order
1. Smoke: TC_PO_001, 002, 003, 004, 008, 011, 014
2. Security: ROLE_008, 015, 022, 026, 031, 040, 041, 042
3. Role flows: rest of Part 1
4. Functional: Parts 2 and 3
