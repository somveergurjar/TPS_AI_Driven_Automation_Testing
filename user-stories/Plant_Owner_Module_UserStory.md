User Story:
I want to add, view, edit, search and export Plant Owner organisations, manage their users and control their project access using the Plant Owners module,
So that each Plant Owner user sees only the projects they have been granted, with a full audit history.

Objective:
The Plant Owners Module will allow authorized users to:
View the Plant Owner list and total records
Search with column filters and reset them
Export the list to CSV
Add a Plant Owner, with field validation
View a Plant Owner (Overview, Users, Projects and Audit on one page)
Edit a Plant Owner
Set a Plant Owner Active or Inactive
Add and manage Plant Owner users
Grant, edit and revoke project access
Assign Drawing Approval Authority
See the audit history

Functional Overview:
The Plant Owners Module contains:

Page header: "Plant Owners" with "Plant Owner • <n> records"
"Reset Filters", "Export CSV" and "+ New Plant Owner" buttons
Plant Owner list: Company Name, Country, Product Types Manufactured, Industry / Sector, Last Login (GMT+8), Status, Active Projects, Users, Actions
Column filters under Company Name, Country, Product Types Manufactured, Industry / Sector, Last Login and Status
Actions: View (eye icon) and Edit (pencil icon)
New Plant Owner page: Basic Information and Address & Location tabs, with Cancel, Save Plant Owner and Save & Add User
View page: company name, status badge, Edit icon, and Overview, Users, Projects and Audit tabs
Add User, Manage Account and Grant Project Access forms

Roles and Access:

| Role             | Open page | Add / Edit / Delete | Suspend / Reactivate | Grant / Revoke access |
|------------------|-----------|---------------------|----------------------|-----------------------|
| Super Admin      | Yes       | Yes                 | Yes                  | Yes                   |
| Engineer         | View only | No                  | No                   | Yes (eligible users)  |
| Client Admin     | No*       | No*                 | No*                  | No*                   |
| PD               | No*       | No*                 | No*                  | No*                   |
| External         | No*       | No*                 | No*                  | No                    |
| Affiliate        | No*       | No*                 | No*                  | No                    |
| Plant Owner user | No        | No*                 | No                   | No                    |
| Expert           | No*       | No*                 | No*                  | No*                   |

Export CSV is allowed for Super Admin; other roles need confirmation. * means the rule still needs confirmation.

Business Rules:
Registering an organisation or making it a project owner gives no user access.
Company Name, Status, Industry / Sector and Product Types Manufactured are mandatory.
Status is Active (default) or Inactive.
Address fields are optional.
Industry / Sector can be searched or a new value added.
Product Types Manufactured allows more than one value.
Email is unique and cannot be changed after creation.
A user cannot be moved to another organisation.
The project profile is Commercial & Technical or Technical Only, chosen for each project.
Plant Owner access never expires.
Technical Only users cannot see commercial documents.
Records with history are never deleted.
Drawing Approval Authority is off by default and assigned only by Super Admin.

Acceptance Criteria:

AC-01: View Plant Owner List

Given the Super Admin is logged in
When the Plant Owners page opens
Then the header should show "Plant Owners" and "Plant Owner • <n> records"
And the list should show Company Name, Country, Product Types Manufactured, Industry / Sector, Last Login (GMT+8), Status, Active Projects, Users and Actions
And each row should have View and Edit icons
And Status should show as an ACTIVE or INACTIVE badge, and empty values as "-"

AC-02: Search, Filter and Reset

Given the user is on the Plant Owner list
When a value is typed or selected in a column filter
Then only matching rows should show and the count should match
And text search should accept part of a value in any letter case
And filters on more than one column should work together
And no match should show an empty state
And "Reset Filters" should clear every filter and restore the full list

AC-03: Delete Organisation

Given the user is on the Plant Owner list
When an organisation has users, projects or history
Then it should not be deletable
And it can be set Inactive instead

AC-04: Open New Plant Owner Page

Given the user is on the Plant Owner list
When "+ New Plant Owner" is clicked
Then the page "New Plant Owner" (Create New Organisation Record) should open on Basic Information
And it should show Company Name*, Status* (default ACTIVE), Industry / Sector* ("Type to search or add new..."), Product Types Manufactured* ("-- Select --") and Other Product Types / Details
And the Address & Location tab should show Address Line 1, Address Line 2, City, State / Region, Postal Code and Country ("-- Select --")
And Cancel, Save Plant Owner and Save & Add User should show on both tabs

AC-05: Mandatory Field Validation

Given the New Plant Owner page is open
When the user saves with mandatory fields empty
Then each empty field should have a red border and its message
And "Company Name is required."
And "Industry / Sector is required."
And "Product Types Manufactured is required."
And nothing should be saved, from either save button
And each message should clear when the field is filled
And spaces only should not count as a value

AC-06: Duplicate Company Name

Given the user is on the New Plant Owner form
When the user enters an existing Company Name and saves
Then a possible-duplicate warning is shown

AC-07: Save Plant Owner

Given the New Plant Owner page is open
When valid data is entered and "Save Plant Owner" is clicked
Then one organisation should be created with the data from both tabs
And it should appear in the list and the record count should increase
And "Save & Add User" should save it and open Add User
And "Cancel" or the back arrow should save nothing
And switching tabs before saving should keep the entered data

AC-08: Text Input Handling

Given the user is on the New Plant Owner form
When the user enters long text or special characters
Then the values are saved without breaking the layout or running script
When the user types in the middle of a text field
Then the caret stays in place

AC-09: View Plant Owner

Given the user is on the Plant Owner list
When the View (eye) icon is clicked
Then one page should open with the company name, status badge, "Plant Owner", a back arrow and an Edit icon
And it should have the tabs Overview, Users, Projects and Audit, with Overview open
And Overview should show Basic Information (Company Name, Status, Industry / Sector, Product Types Manufactured, Other Product Types / Details, Active Projects)
And Overview should show Address & Location (Address Line 1, Address Line 2, City, State / Region, Postal Code, Country)
And empty values should show "-", and values should match the list
And the Edit icon should show only on Overview
And the back arrow should return to the list

AC-10: Edit Plant Owner

Given the Super Admin is on the list or the Overview tab
When the Edit (pencil) icon is clicked
Then the form should open with the saved values on both tabs
And valid changes should be saved, shown in View and the list, and audited
And the same mandatory field messages as Add should apply
And Cancel should keep the old values
And Status can be changed between Active and Inactive (see AC-32)

AC-11: Users Tab

Given the user is on the View page
When the Users tab is clicked
Then only that organisation's users should show, with Person, Project Access, Account Status, Last Sign-In and Action
And the number of users should match the Users count in the list
And Add User should show to Super Admin only
And no users should show an empty state

AC-12: Projects Tab

Given the user is on the View page
When the Projects tab is clicked
Then only projects owned by this organisation should show
And clicking a project name should open that project
And the active projects should match the Active Projects count
And no projects should show an empty state

AC-13: Create Project and Plant Owner Locking

Given the user is on the organisation Projects tab
When the user clicks "Create Project"
Then Plant Owner is pre-filled and locked
When the user creates a project from the global Projects page
Then one active Plant Owner must be selected
When an existing project is edited
Then Plant Owner is read-only

AC-14: Add User From Both Entry Points

Given the user is on the organisation Users tab or Users > Plant Owners page
When the user clicks "Add User"
Then First Name*, Last Name*, Email*, Contact Number and Temporary Password* are shown (see OP-3)
And Organisation Group shows "Plant Owner • locked"
When the form is opened from the organisation
Then Organisation is locked
When the form is opened from the Users page
Then Organisation is selectable
When the user saves
Then one single user record is visible in both places

AC-15: New Account Defaults

Given the user is on the Add User form
When a user is created
Then Account Status is "Invitation Pending", with T2 Master Data and 0 projects
And no project profile is stored on the account
When the new user logs in for the first time
Then a password change is required, and the new password must differ from the temporary one (OP-10)

AC-16: Email Rules

Given the user is on the Add User form
When the email belongs to an active account in any organisation family
Then it is rejected as duplicate
When the email belongs to a disabled account
Then "An existing disabled account uses this email. Open the account to review and reactivate it." is shown with "Open Account"
When an existing account is edited
Then Email is read-only

AC-17: Manage Account

Given the user is on the Manage Account page
When the page loads
Then the title is "Manage Account" and the button is "Save Changes"
And the tabs are Profile, Project Access and Audit
When the Super Admin edits the account
Then First Name, Last Name and Contact Number are editable
And Email, Organisation Group and Organisation are read-only
And no Temporary Password or editable Tier / Plan field is shown

AC-18: Suspend, Reactivate and Disable

Given the user is on the Manage Account page
When the Super Admin suspends the account with a reason and confirmation
Then sessions end, login is blocked, and grants and dates are kept
When the account is reactivated
Then only still-valid grants resume, under the original organisation, with no date changes
When the account is disabled
Then access is permanently and silently blocked and history is retained
When the user looks for "Delete User"
Then it is not available

AC-19: General User Mapping

Given the user is on the General User's account page
When the Super Admin assigns a self-registered user to a Plant Owner
Then the same account moves to the Plant Owners tab
And its Registration Source is unchanged

AC-20: Grant Eligibility

Given the user is on the project User Access tab
When the eligible list loads
Then only users of the project's owning Plant Owner are listed among Plant Owner users
And their initial state is "Not Granted"

AC-21: Grant Project Access Form

Given the user is on the Grant Project Access form
When the form opens
Then it shows Project* (this organisation's projects only), Plant Owner Profile* (Commercial & Technical / Technical Only), Start Date* and expiry "No expiry"
When the user submits without a project or with a past Start Date
Then the grant is blocked with a message
When the account is still Invitation Pending
Then the grant can still be created (OP-2)

AC-22: One Shared Grant Record

Given the user is on the Grant Project Access form
When access is granted or edited from the organisation Users tab, Users module, project User Access or organisation Projects tab
Then all routes read and update the same record, with no duplicate

AC-23: Profile Per Project

Given the user is on the Project Access tab
When the Super Admin changes the profile on one project
Then only that grant changes, and other projects keep their own profile

AC-24: No Expiry

Given the user is on the Project Access tab
When time passes or the project is closed
Then both profiles stay valid with "No expiry"
When the user opens Access Renewals or the grant
Then Plant Owner grants are absent from counts and queue and have no Renew button

AC-25: Grant Status and Revoke

Given the user is on the Project Access tab
When the Start Date is in the future
Then the grant is Scheduled and gives no access
When the grant is revoked with a reason
Then access to that project ends immediately, other projects are unaffected
When access is granted again
Then it is a new, audited decision

AC-26: Project Isolation

Given the user is on the Projects page as a Plant Owner user
When the user browses, searches, or uses a direct URL or API
Then no other client's project and no ungranted project is accessible
And no title, ID, file name, count or existence is revealed

AC-27: Document Access by Profile

Given the user is on the project documents page as a Plant Owner user
When the profile is Commercial & Technical
Then all Document Access Matrix rows marked X are visible, including Commercial Contract, Commercial Quotation and Request for Quotation
When the profile is Technical Only
Then the commercial categories are hidden
When the user requests a T3, Internal Only or hidden file by list, preview or download
Then access is denied

AC-28: Drawings Access

Given the user is on the project drawings page as a Plant Owner user
When the list loads
Then only client-visible drawings are shown, and each listed drawing can be opened
When a hidden drawing is opened directly
Then 403 is returned

AC-29: Drawing Approval Authority

Given the user is on the project User Access tab
When access is granted
Then approval authority is off by default
When the Super Admin assigns it
Then only that user can approve or reject for that project
And the checkbox appears in every grant and edit route
When the user has no authority, or is revoked, suspended or the organisation is inactive
Then no Approve / Reject controls are available and the API rejects the action

AC-30: Global Search

Given the user is on the Global Search page as a Plant Owner user
When the user has no grant
Then non-client-specific T1/T2 Master data is returned
When a project is granted
Then that project's permitted content is added
When the grant is revoked
Then that content is removed

AC-31: Plant Owner Self-Service Boundary

Given the user is on the application as a Plant Owner user
When the user logs in
Then the profile line shows "Plant Owner"
When the user opens Plant Owners, Externals, Users or the main Audit Log, by menu, URL or API
Then access is blocked

AC-32: Inactivate and Reactivate Organisation

Given the user is on the organisation detail page
When the Super Admin sets the organisation Inactive
Then an impact review (users, grants, projects, pending approvals), reason and confirmation are required, and Cancel changes nothing
When the organisation is Inactive
Then sessions end and login shows "Your Plant Owner organisation is inactive. Please contact your administrator."
And users show "Blocked – Organisation Inactive", Add User and grant are disabled, Revoke still works
And account and grant statuses are unchanged and Edit Project keeps the owner selected
When the organisation is reactivated with a reason
Then only active users with valid grants resume

AC-33: Notifications

Given the user is on the project with a Plant Owner user
When a drawing approval decision is made and the user has access
Then the user receives an email and no in-app alert
When the user has no access or is revoked
Then no email is sent
When a Project Engineer or Director is selected
Then Plant Owner users are not listed

AC-34: Audit Tab

Given the user is on the View page
When the Audit tab is clicked
Then only this organisation's history should show
And each entry should show date and time (GMT+8), who changed it, the action, the affected user, project or account, and the details
And creating, editing and status changes should each add an entry
And entries should not be editable or deletable

AC-35: Date Format

Given the user is on the Plant Owners module
When any date is shown, including audit detail popups
Then it uses DD MMM YY or DD MMM YYYY consistently (OP-9), never numeric or ISO

AC-36: Data Persistence

Given the user is on the Plant Owners module
When the user refreshes, navigates away and back, or logs in again
Then organisations, users and grants are unchanged

AC-37: Export CSV

Given the user is on the Plant Owner list
When "Export CSV" is clicked
Then a CSV file should download
And it should contain the list columns, without Actions
And it should include all matching records, not only those on screen
And with filters applied, it should include only the filtered records
And names with commas or special characters should stay in one cell

AC-38: Counts in the List

Given the user is on the Plant Owner list
When the Active Projects or Users count is viewed or clicked
Then it should match the organisation's data
And clicking it should open the related Projects or Users tab

AC-39: Long Values and Scrolling

Given the user is on the Plant Owner list
When the list has long values or more columns than fit
Then long names should be shortened with "..." and readable in full
And horizontal and vertical scrolling should keep headers and filters aligned with their columns
And clicking a company name should open that organisation

AC-40: Edit and Navigation Safety

Given the user has the Add or Edit form open
When the page is refreshed or the browser Back button is used
Then no partial record should be saved
And double-clicking a save button should create only one record


---
Roles Table (who can do what)
--------------------------------------------------------------------

Y = allowed, N = blocked (control hidden or disabled AND the API rejects it), View = read only

| Action | Super Admin | TPS Engineer | TPS Affiliate | Plant Owner user | External user | Not logged in |
|---|---|---|---|---|---|---|
| Open Plant Owner registry and org tabs | Y | View | N | N | N | N |
| Create / edit Plant Owner organisation | Y | N | N | N | N | N |
| Set organisation Inactive / Active | Y | N | N | N | N | N |
| Delete an empty organisation created in error | Y | N | N | N | N | N |
| Add Plant Owner user / Resend Invitation | Y | N | N | N | N | N |
| Verify user / map user to organisation | Y | N | N | N | N | N |
| Edit Plant Owner user details | Y | N | N | Own profile only (to confirm) | N | N |
| Suspend / reactivate / disable user | Y | N | N | N | N | N |
| Create project / edit Project Details | Y | N | N | N | N | N |
| Grant / edit / revoke project access | Y | Y (already eligible users only) | N | N | N | N |
| Amend saved grant dates | Y (with reason) | N | N | N | N | N |
| Assign Drawing Approval Authority | Y | N | N | N | N | N |
| View main Audit Log | Y | Y | N | N | N | N |
| Open own granted projects | Y (all) | Y (all) | Granted only | Granted only | Granted only | N |
| Approve / reject drawings as client | n/a | n/a | N | Only with Approval Authority | Only with Approval Authority | N |
| Request access renewal | N | N | Y | N (no expiry) | Y | N |

Roles by Plant Owner access state

| Plant Owner user state | Login | Global Search (Master data) | Project list | Project documents / drawings | Drawing approval |
|---|---|---|---|---|---|
| Invitation Pending, first login not done | Only to set password | N | N | N | N |
| Active, no project grant | Y | T1 + T2 non-client-specific | Empty | N | N |
| Active, Commercial & Technical grant | Y | T1 + T2 + granted project | Granted project | All released content including commercial categories | Only with authority |
| Active, Technical Only grant | Y | T1 + T2 + granted project | Granted project | Released technical content, no commercial categories | Only with authority |
| Active, Scheduled grant (future start) | Y | T1 + T2 | Hidden | N | N |
| Active, Revoked grant | Y | T1 + T2 | Removed | N (UI and direct API) | N |
| Suspended | N | N | N | N | N |
| Disabled | N | N | N | N | N |
| Organisation Inactive | N | N | N | N | N |


--------------------------------------------------------------------
Role-wise Flow
--------------------------------------------------------------------

End to end

1. Super Admin creates the Plant Owner organisation (no access created)
2. Super Admin adds a user under it (account only, no project access)
3. Super Admin creates a project with that Plant Owner as owner (eligibility only)
4. Super Admin or Engineer grants the named user access with a profile and start date
5. Plant Owner user logs in, changes password and sees only the granted project
6. Super Admin optionally assigns Drawing Approval Authority; the user approves or rejects drawings
7. Super Admin or Engineer revokes the grant, or Super Admin suspends the user / inactivates the organisation
8. Every step above is recorded in the Audit Log

Super Admin flow
Plant Owners > + New Plant Owner > Save & Add User > Create User > Projects > Create Project (3 steps) > User Access > Set Access > (Approval Authority) > Audit

TPS Engineer flow
Plant Owners (view only) > Projects > project > User Access > grant / edit / revoke for an eligible user

Plant Owner user flow
Invitation > first login > set password > Projects (granted only) > Documents / Drawings > Approve or Reject (if appointed) > Global Search > Profile > Sign Out


--------------------------------------------------------------------
Open Points (confirm with client / dev before marking Pass or Fail)
--------------------------------------------------------------------

| ID | Point | Rule assumed in this story |
|---|---|---|
| OP-1 | What exactly happens to access and projects when an owner is Inactive | AC-32 (Operating Rules v2.0) |
| OP-2 | Must the user log in before a project can be granted | No |
| OP-3 | Temporary Password field vs auto-generated emailed password (Web/Mobile latest scope) | Field still exists; update AC-14/15 once confirmed |
| OP-4 | Is there a Disable action? Build has shown Suspend only; client unsure | Both described; Disable cases run only if the control exists |
| OP-5 | Do user tiers T1/T2 still exist (AM16 and the visibility-only proposal) | T2 automatic until confirmed |
| OP-6 | Must a Plant Owner user accept an invitation and pass Verification before the first grant | Operating Rules rule 42 says yes; not confirmed on the build |
| OP-7 | Can a Plant Owner company have its own admin to manage its users | No, TPS only |
| OP-8 | Departed employee keeps access (no expiry): domain restriction or periodic review | Manual revoke only |
| OP-9 | Two-digit or four-digit year | Either, but consistent |
| OP-10 | Temporary password expiry and reuse as permanent password | Reuse should be blocked; expiry undecided |
| OP-11 | Does "Users" count include suspended and pending accounts | All accounts |
| OP-12 | Can a Plant Owner user see an Audit Log menu (seen in a client screenshot) | No (Operating Rules rule 110) |
| OP-13 | Unfinalised matrix rows (e.g. Test & Inspection Records) | Not asserted |
| OP-15 | Client asked to remove the Last Login column; it is still shown (screen, 3 Dec 2026) | Described as shown; confirm |
| OP-16 | Overview shows Active Projects as "-" while the list shows 0 | Confirm which is intended |
| OP-14 | Expert add-on for Plant Owner users (AM12.1) | Super Admin toggle; detail belongs to Expert Categories |


--------------------------------------------------------------------
Known Issues From Earlier Runs (retest, do not assume still open)
--------------------------------------------------------------------

| Ref | Issue | Last seen |
|---|---|---|
| PD-AM-02 | Revoked Plant Owner user still lists and downloads project documents | Oct 2026 |
| PD-AM-03 / 04 | Document download check bypassed with another project id or backslash path | Oct 2026 |
| TC_PO_049 | Contextual Create Project does not lock the Plant Owner | Aug 2026 |
| TC_PO_002 | Organisation-level Last Login column present | Aug 2026 |
| Point 89 | Approval eligibility checkbox missing in some routes | Not tested |
| Point 151 | Client sees some drawings in the list that return 403 when opened | Oct 2026 |


Technical Notes:

- Use Playwright for test automation
- Test across Chrome, Firefox
- Ensure all laptop responsiveness flow
- Validate all form validation messages
- Test navigation flow and back button behavior
- Check API status/body and UI behaviour separately
- Write only on records the test created; never delete records with history
- Web only; Mobile is out of scope except that authorisation outcomes must match

Definition of Done:

- All acceptance criteria have test cases
- Every role in the Roles Table has a positive and a negative case
- Manual exploratory testing completed
- Automated test scripts created and passing
- Test results documented
- Bugs logged for any failures

Sources:

- user-stories/Access_Management_Module_UserStory.md, Access_Management_Module_UIConcept.md
- user-stories/Access_Management_Module_ClientFeedback_Tracker.md, Access_Management_Role_Editability_Reference.md
- user-stories/LA_Staging_General_Comments_Tracker.md (points 3-11, 32, 89, 144, 175-178, 212, AM1-AM18)
- tests/access_management_module/ (Operating Rules v2.0 reference, universal test cases, gap verification)
- tests/plant_owner_module/ (existing test cases and specs)
- tests/document_module/PROJECT_DOCUMENTS_ACCESS_MATRIX_TESTING.md
- tests/controlled_drawings_module/POINT_151_ACCESS_MATRIX_TESTING.md
- tests/notification/NOTIFICATION_MASTER_TEST_CASES.md

--------------------------------------------------------------------
Test Environment
--------------------------------------------------------------------

application url :
https://dev.liveaccess.ai/login

test credential :
Super Admin            - <USER_EMAIL / USER_PASSWORD from .env>
TPS Engineer           - <ENGINEER_EMAIL / ENGINEER_PASSWORD from .env>
TPS Affiliate          - <AFFILIATE_EMAIL / AFFILIATE_PASSWORD from .env>
Project Director       - <PD_EMAIL / PD_PASSWORD from .env>
Plant Owner (C&T)      - <CLIENT_ADMIN_EMAIL / CLIENT_ADMIN_PASSWORD from .env>
Plant Owner (Tech Only)- <PO_TECH_EMAIL / PO_TECH_PASSWORD from .env>
Plant Owner (general)  - <PLANT_OWNER_EMAIL / PLANT_OWNER_PASSWORD from .env>
External               - <EXTERNAL_EMAIL / EXTERNAL_PASSWORD from .env>

Test project : 2609-01 only (moving pointer, re-check before each run)
