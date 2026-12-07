User Story:
I want to add, view, edit and search External organisations, manage their users and control their project access using the Externals module,
So that each delivery partner user sees only the project content their organisation role and project access allow, with a full audit history.

Objective:
The Externals Module will allow authorized users to:
View the External list and total records
Search with column filters and reset them
Add and edit External organisations
Assign and change the Organisation Role
View an External (Overview, Users, Projects and Audit)
Set an External Active or Inactive
Add and manage External users
Link and remove Externals on projects
Grant, edit, revoke and renew project access
Assign Drawing Approval Authority
Export and review the audit history

Functional Overview:
The Externals Module contains:

Page header: "Externals" with "External • <n> records", "Reset Filters" and "Add External"
External list: Organisation, Organisation Role, Projects, Users, Status, Actions
Dropdown filters: Organisation, Organisation Role, Status
Actions: View (eye icon) and Edit (pencil icon)
Add External and Edit External popups: Company Name, Organisation Role, Status
View page header: company name, status badge, "External • <role>", back arrow and Edit button
Overview tab: Organisation Details
Users tab with "Add User"
Projects tab
Audit tab with "Export Audit"
Add External User page, Manage Access page and Grant Project Access form
Remove, Inactivate and Reactivate confirmation popups

Roles and Access:

| Role          | Open page | Add / Edit / Delete | Suspend / Reactivate | Grant / Revoke access |
|:--------------|:---------:|:-------------------:|:--------------------:|:---------------------:|
| Super Admin   | Yes       | Yes                 | Yes                  | Yes                   |
| Engineer      | View only | No                  | No                   | Yes (eligible users)  |
| Client Admin  | No*       | No*                 | No*                  | No*                   |
| PD            | No*       | No*                 | No*                  | No*                   |
| Plant Owner   | No*       | No*                 | No*                  | No                    |
| Affiliate     | No*       | No*                 | No*                  | No                    |
| External user | No        | No*                 | No                   | No                    |
| Expert        | No*       | No*                 | No*                  | No*                   |

External users see only their granted projects. * means the rule still needs confirmation.

What an External user can do:

| Function                          | External user                          |
|:----------------------------------|:---------------------------------------|
| Land after login                  | Project list, no Dashboard             |
| Projects                          | Granted projects only                  |
| Documents                         | View register and download allowed files |
| Drawings                          | View released drawings, no Add Drawing |
| Drawing approval                  | Only with Drawing Approval Authority   |
| Tickets                           | Only tickets open to them, never Internal |
| Access renewal                    | Request for own expiring or expired access |
| Manage organisations or users     | No                                     |

Business Rules:
Registering an External or linking it to a project gives no user access.
Company Name, Organisation Role and Status are mandatory.
Organisation Roles are Automation, EPC, Installation, Network, Partners and Workshop.
Every user inherits the organisation's role, which cannot be changed per user.
The Organisation Role can be changed only while the External has no users, project links, grants or history, with a reason.
Status is Active or Inactive.
Email is unique and cannot be changed after creation.
A user cannot be moved to another organisation.
Project access lasts 18 months by default and ends when the project closes, unless an exception is approved.
Only Super Admin adds or removes Externals on a project and approves renewals.
What a user can open depends on the Document Access Matrix column for the role.
T3 and Internal content is never visible to External users.
Records with history are never deleted.
Drawing Approval Authority is off by default and assigned only by Super Admin.

Acceptance Criteria:

--- List, search and filter ---

AC-01: View External List

Given the Super Admin is logged in
When the Externals page opens
Then the header should show "Externals" and "External • <n> records"
And the list should show Organisation, Organisation Role, Projects, Users, Status and Actions
And role and status should show as badges, and Projects and Users as counts
And each row should have View and Edit icons

AC-02: Filters and Reset

Given the user is on the External list
When a value is chosen or typed in the Organisation, Organisation Role or Status filter
Then only matching rows should show and the record count should match
And the role filter should list Automation, EPC, Installation, Network, Partners and Workshop
And filters should work together, and no match should show an empty state
And "Reset Filters" should restore the full list

AC-03: Counts and Scrolling

Given the user is on the External list
When the list has many records
Then every record should be reachable with headers and filters aligned
And Projects and Users counts should match the View tabs

AC-04: Delete Rule

Given the user is on the External list
When an External's actions are viewed
Then no delete icon should show for a record with users, projects or history
And it can be set Inactive instead

--- Add and edit ---

AC-05: Open Add External

Given the user is on the External list
When "Add External" is clicked
Then a popup should open with Company Name*, Organisation Role* and Status* (default Active)
And TPS Nominee should not be a role option

AC-06: Mandatory Fields

Given the Add External popup is open
When it is saved with a mandatory field empty
Then a message should show for that field
And nothing should be saved

AC-07: Duplicate Company Name

Given the Add External popup is open
When an existing Company Name is saved
Then a possible-duplicate warning should show

AC-08: Save, Cancel and Close

Given valid details are entered
When the user saves
Then one External should be created with 0 projects and 0 users
And the record count should increase
And Cancel or Close should save nothing

AC-09: Text Input

Given the Add or Edit popup is open
When long text or special characters are entered
Then they should save and display without breaking the layout or running script

AC-10: Edit External

Given the Super Admin opens Edit from the list or view page
When valid changes are saved
Then they should show in the list and view page and be audited
And saving without a role change should not ask for a reason
And Cancel should keep the old values

AC-11: Change Organisation Role

Given an External has no users, links, grants or history
When the role is changed
Then a reason should be required
And the new role should be saved and audited

AC-12: Locked Organisation Role

Given an External has had a user or project link
When it is edited
Then the role should be locked on screen and by API

AC-13: Locked System Record

Given the TPS Trusted Partner Network record exists
When it is edited
Then all fields and Save should be disabled

--- View page ---

AC-14: View Header and Tabs

Given the user is on the External list
When View is clicked
Then the page should show company name, status badge, "External • <role>", back arrow and Edit button
And tabs should be Overview, Users, Projects and Audit

AC-15: Overview Tab

Given the user is on the External view page
When Overview is open
Then it should show Company Name, Organisation Role, Status and Created (GMT+8)
And values should match the list

AC-16: Users Tab

Given the user is on the External view page
When the Users tab is clicked
Then it should show the record count and Add User
And columns should be Person (name and email), Account Status, Last Sign-In (GMT+8) and Action
And only this organisation's users should show
And the action icon should open Manage Access

AC-17: Projects Tab

Given the user is on the External view page
When the Projects tab is clicked
Then it should show the record count and linked projects only
And columns should be Project, Plant Owner, Project Stage, Users with Access and Action
And the project link should open the project
And the action icon should open that project's user access

AC-18: Audit Tab

Given the user is on the External view page
When the Audit tab is clicked
Then it should show the event count and only this organisation's events
And columns should be Date / Time (GMT+8), Performed By, Action, Affected User, Project and Details
And entries should be read-only, newest first

AC-19: Export Audit

Given the user is on the External view page
When "Export Audit" is clicked
Then a file should download with the same columns
And it should include all events, not only those on screen

--- Users and accounts ---

AC-20: Add External User

Given the Super Admin clicks Add User from the External or from Users > Externals
When valid details are saved
Then one user should be created and visible in both places
And Organisation Group, Organisation and Organisation Role should be locked from the External

AC-21: User Mandatory Fields

Given the Add User page is open
When it is submitted with a mandatory field empty
Then a message should show and no user should be created

AC-22: New Account Defaults

Given a new user has been created
When the account is opened
Then it should show Invitation Pending, the inherited role and no project access
And a new password should be required at first login

AC-23: Duplicate Email

Given the Add User page is open
When an existing email is entered
Then it should be rejected
And a disabled account's email should offer "Open Account"

AC-24: Manage Account

Given the Super Admin opens Manage Access
When the account is edited
Then name and contact should be editable
And email, organisation and role should be locked, with no Tier field

AC-25: Suspend and Reactivate

Given a user account is active
When it is suspended with a reason
Then login should be blocked and history kept
And reactivation should restore only still-valid access
And no "Delete User" should be offered

AC-26: Expert Details

Given an External user is marked as an expert
When the profile is opened
Then Category, Sub-category, Years, LinkedIn and Bio should show
And only Super Admin should change the expert setting
And non-experts should show no expert fields

--- Project linking and access ---

AC-27: Link External to Project

Given the Super Admin is on a project's Externals
When a role and an active External are selected
Then only Externals with that role should be offered
And its users should appear in User Access at once, as Not Granted

AC-28: Remove External from Project

Given an External's users have Active or Scheduled access
When removal is attempted
Then it should be blocked and the grants listed
And it should be allowed after each is revoked with a reason, and be audited

AC-29: Grant Project Access

Given an eligible user is selected
When project and start date are saved
Then access should be granted with the inherited role
And the end date should default to 18 months
And a missing project should be blocked

AC-30: Single Grant Record

Given a user has access to a project
When it is edited from any screen
Then the same record should update, with no duplicate

AC-31: Role Across Projects

Given a user has access to several projects
When the access list is opened
Then each grant should show its own dates and state
And the same role rules should apply to all

AC-32: Revoke Access

Given a user has access
When it is revoked with a reason
Then access to that project should end immediately
And other projects should not change

AC-33: Expiry and Project Closure

Given a user has access
When the end date passes or the project closes
Then access should expire
And an approved exception should keep only that user's access

AC-34: Drawing Approval Authority

Given the Super Admin grants or edits access
When approval authority is set
Then it should be off by default and available only to Super Admin
And the Engineer should not see it

--- Access renewal ---

AC-35: Request Renewal

Given an External user is logged in
When Renew is used on an expiring or expired project
Then Requested Start and Reason should be required
And the role should not be changeable
And submitting should not restore access

AC-36: Decide Renewal

Given a renewal is pending
When the Super Admin approves or rejects with a note
Then approval should set new dates without widening access
And rejection should change nothing
And the Engineer should not be able to decide

--- What the External user sees ---

AC-37: Login Landing and Profile

Given an External user is logged in
When login completes
Then the project list should open, without Dashboard
And the profile line should show the organisation role, not "External"

AC-38: Project Isolation

Given an External user is logged in
When they use a screen, URL or API for an ungranted project
Then access should be denied and nothing revealed

AC-39: Document Access

Given an External user is logged in
When documents are listed, previewed or downloaded
Then only files allowed for the role should be available
And Internal documents should never show
And they should not edit or upload documents

AC-40: Drawing Access

Given an External user is logged in
When drawings are opened
Then only drawings allowed for the role and release state should show
And Add Drawing and Internal Details should be hidden
And every listed drawing should open

AC-41: Drawing Approval

Given an External user is logged in
When a drawing is awaiting a client decision
Then Approve and Reject should show only with approval authority

AC-42: Tickets

Given an External user is logged in
When tickets are opened
Then only tickets open to them should show
And Internal tickets and notes should never show

AC-43: Search

Given an External user is logged in
When they search
Then results should include general data and granted project content only
And T3 content should never appear

AC-44: Restricted Pages

Given an External user is logged in
When they open Externals, Plant Owners, Users or Audit pages
Then access should be blocked
And the Audit tab should be hidden

AC-45: Notifications

Given a drawing decision is made
When notifications are sent
Then External users with access should get the email defined for the event
And users without access should get nothing

--- Status, security and general ---

AC-46: Inactivate External

Given the Super Admin sets an External Inactive
When the change is confirmed
Then an impact review and reason should be required
And sessions should end and login should show "Your External organisation is inactive. Please contact your administrator."
And users should show "Blocked – Organisation Inactive"
And Add User, links, grants and renewals should be disabled

AC-47: Reactivate External

Given an External is Inactive
When it is reactivated with a reason
Then only active users with valid access should resume
And no dates should be reset

AC-48: Engineer Restrictions

Given the Engineer is logged in
When they open Externals
Then lists and tabs should be view only, with the same values as Super Admin
And Add, Edit and Add User should be hidden and refused by API
And they can grant and revoke for eligible users

AC-49: Date Format

Given any page shows dates
When it loads
Then all dates should use DD MMM YY with GMT+8 stated

AC-50: Data Persistence

Given data has been saved
When the page is refreshed or the user logs in again
Then the data should remain
And double-clicking Save should create one record

Open Points:
OP-1: The list and filter show "Network"; earlier documents and the sidebar say "Global Agents". Confirm the correct label.
OP-2: TPS Nominee is not in the role filter. Confirm it is removed and what happens to existing nominee users.
OP-3: Confirm whether External users get T1 or T2 general search data.
OP-4: Earlier tests found Suspend only. Confirm whether Disable exists.
OP-5: Confirm Temporary Password or emailed password at user creation.
OP-6: Confirm whether the Engineer can add External users (client point 30 says yes; the AM4 retest requires no).
OP-7: Users with Access shows 15 for an External with 2 users. Confirm what it counts.
OP-8: Confirm whether Externals see Audit Log in the menu.

Possible Defects To Retest (seen on screens of 3 Dec 2026 or in earlier runs):
Audit tab lists routine LOGIN events; client feedback asked to exclude them.
Audit columns are "Performed By" and "Project" with "—"; feedback asked for Name and Role, "Project / Scope" and "Account".
Organisation names are not blue clickable links.
"1 records" wording on the Projects tab.
Audit shows exactly 50 events; check whether older events are cut off.
Inactivating an External had no impact review or reason (AM8, 9 Oct 2026).
An External could open and edit documents, including Internal ones (client point 137, not retested).
Documents download check could be bypassed (PD-AM-03 and 04, Oct 2026).

Coverage Map:

| AC | Title | Existing TC_EXT | Automation |
|---|---|---|---|
| AC-01 | View External List | 1,2 | Automated |
| AC-02 | Filters and Reset | 2 | Partly |
| AC-03 | Counts and Scrolling | 34 | Partly |
| AC-04 | Delete Rule | 9,47 | Partly |
| AC-05 | Open Add External | 3,5,6 | Automated |
| AC-06 | Mandatory Fields | 27 | Automated |
| AC-07 | Duplicate Company Name | 48 | None |
| AC-08 | Save, Cancel and Close | 7 | Partly |
| AC-09 | Text Input | 38,39 | Automated |
| AC-10 | Edit External | 8 | Partly |
| AC-11 | Change Organisation Role | 51 | Automated (AM7 script) |
| AC-12 | Locked Organisation Role | 51 | Partly |
| AC-13 | Locked System Record | 10 | Automated |
| AC-14 | View Header and Tabs | 4 | Automated |
| AC-15 | Overview Tab | 4 | Partly |
| AC-16 | Users Tab | 11,41 | Partly |
| AC-17 | Projects Tab | 34,49 | Partly |
| AC-18 | Audit Tab | 53,54,55,56 | Partly |
| AC-19 | Export Audit | - | None |
| AC-20 | Add External User | 11,12,41 | Automated |
| AC-21 | User Mandatory Fields | 13 | Automated |
| AC-22 | New Account Defaults | 12,14,35 | Partly |
| AC-23 | Duplicate Email | 28,29 | Partly |
| AC-24 | Manage Account | 15,16,17,18,30 | Partly |
| AC-25 | Suspend and Reactivate | 19,20,33,37,43 | Partly |
| AC-26 | Expert Details | - | Partly (bug card BC-AM-213) |
| AC-27 | Link External to Project | 44,45 | Partly |
| AC-28 | Remove External from Project | - | Automated (AM11 script) |
| AC-29 | Grant Project Access | 21,22,23,32,52 | Partly |
| AC-30 | Single Grant Record | 25,42 | Automated |
| AC-31 | Role Across Projects | 24,40 | Partly |
| AC-32 | Revoke Access | - | Partly (scripts) |
| AC-33 | Expiry and Project Closure | 36 | None |
| AC-34 | Drawing Approval Authority | - | Partly (AM2 retest) |
| AC-35 | Request Renewal | - | Access Renewals suite |
| AC-36 | Decide Renewal | - | Access Renewals suite |
| AC-37 | Login Landing and Profile | - | Partly (point 212) |
| AC-38 | Project Isolation | 26,31 | Partly |
| AC-39 | Document Access | - | Matrix scripts |
| AC-40 | Drawing Access | - | Point 151 scripts |
| AC-41 | Drawing Approval | - | Controlled Drawings suite |
| AC-42 | Tickets | - | Ticket suite |
| AC-43 | Search | 31,46 | Partly |
| AC-44 | Restricted Pages | - | None |
| AC-45 | Notifications | - | Notification suite (email manual) |
| AC-46 | Inactivate External | 50 | Partly |
| AC-47 | Reactivate External | - | Partly |
| AC-48 | Engineer Restrictions | - | Partly (AM4 retest) |
| AC-49 | Date Format | 57 | None |
| AC-50 | Data Persistence | - | Partly |

"Automated" means a script exists, not that it passed on the current build.

Sources:
Screens of 3 Dec 2026 (list, filter, Overview, Users, Projects, Audit)
tests/external_module/ (test cases and five spec files)
tests/access_management_module/, tests/access_renewals_module/, tests/controlled_drawings_module/, tests/document_module/
user-stories/ (Access Management, Access Renewals, client feedback and LA Staging trackers, bug cards)
tests/notification/NOTIFICATION_MASTER_TEST_CASES.md
