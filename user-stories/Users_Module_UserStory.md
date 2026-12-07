# Users Module: User Story

**Updated:** 4 Dec 2026. Based on repository business rules, 8 screenshots of the live screens and the answers of 4 Dec 2026. Not tested against the live build.

## User Story

I want to register, view, manage and control user accounts and their project access using the **Users module**,
So that every person has one account and only the access that was explicitly given to them.

## Objective

The Users module will allow authorized users to:
1. View and search users by type
2. Add Plant Owner, External and TPS users
3. Receive self-registered users from web and mobile
4. Assign a General User to an organisation
5. View and edit a user's profile
6. Grant, edit, revoke and restore project access
7. Review a user's access requests
8. Control account status
9. Mark users as Experts and manage network access
10. View and export audit history

## Functional Overview

The Users module contains:
1. **Plant Owners tab:** Person, Organisation, Project Access, Account Status, Actions
2. **Externals tab:** the same, plus Organisation Role
3. **TPS tab:** Person, Job Function, Access Profile, Project Access, Master Data, Actions
4. **General Users tab:** Person, Organisation, Organisation Role, Project Access, Account Status, Registration Source, Actions
5. **Add User**
6. **User detail:** Profile, Project Access, Requests, Audit
7. **Web Sign Up, mobile self-registration and Forgot Password**

### Registration to project access
1. A person signs up on web or mobile. The account is Active at once, with no admin approval to sign in.
2. It appears in Users > General Users: not linked, no role, 0 projects.
3. A Super Admin assigns it to a Plant Owner or External organisation. The same account moves to that tab.
4. A project invitation is sent and the email is verified.
5. A Super Admin, or an Engineer for eligible users, grants project access.

## Acceptance Criteria

### A. User list

**AC-01: Tabs**
Given the user is on the Users page
When the page loads
Then Plant Owners, Externals, TPS and General Users tabs are shown, and each account appears in only one

**AC-02: Search**
Given the user is on any tab
When they type a name or email in Search
Then only matching users of that tab are listed

**AC-03: Plant Owner filters**
Given the user is on the Plant Owners tab
When they filter by Organisation, Account Status, Project Access, Expert or Network
Then only users matching all selected filters are listed

**AC-04: External filters**
Given the user is on the Externals tab
When they filter by Organisation Role, Organisation, Account Status, Project Access, Expert or Network
Then only matching users are listed

**AC-05: TPS filters**
Given the user is on the TPS tab
When they filter by Access Profile, Project Scope, Account Status, Expert or Network
Then only matching users are listed

**AC-06: General User filters**
Given the user is on the General Users tab
When they search or filter by Account Status
Then only matching unlinked users are listed

**AC-07: Reset Filters**
Given filters are applied
When the user clicks Reset Filters
Then all filters return to default and the full list is shown

**AC-08: TPS access display**
Given the user is on the TPS tab
When the list loads
Then Super Admin shows Global and Admin, Engineer shows Global and View-only, and Affiliate shows its assigned projects and T1 Base

### B. Adding users

**AC-09: Add from the Users module**
Given the user is on the Plant Owners or Externals tab
When they click Add User
Then Organisation Group is locked and an organisation must be selected

**AC-10: Add from an organisation**
Given the user is on an organisation's Users tab
When they click Add User
Then Organisation Group and Organisation are pre-filled and locked

**AC-11: Add TPS user**
Given the user is on the TPS tab
When they click Add User
Then Organisation is fixed to TPS, and Access Profile (Super Admin, Engineer, Affiliate) and Job Function are required

**AC-12: Mandatory fields**
Given the Add User form is open
When First Name, Last Name or Email is missing
Then saving is blocked with a message on each field

**AC-13: Inherited role**
Given an External organisation is selected
When the form loads
Then its role is shown as inherited and cannot be changed

**AC-14: New account defaults**
Given valid details are entered
When the Super Admin creates the user
Then the account shows Invite Pending with no project grant (Super Admin and Engineer are Global)

**AC-15: Password by email**
Given the user is on the Add User form
When the Super Admin creates the user
Then no password is typed by the admin, and the system emails a password to the user
When the user first signs in with it
Then they must change it and the account becomes Active

**AC-16: Duplicate email**
Given an email belongs to an existing account
When it is used again
Then creation is blocked

**AC-17: Disabled account email**
Given an email belongs to a disabled account
When it is used again
Then a message and an Open Account button are shown, and nothing is created

**AC-18: Inactive organisation**
Given the organisation is Inactive
When the user tries to add a user
Then Add User is disabled

### C. Self-registration and password

**AC-19: Web Sign Up**
Given a visitor is on the login page
When they click Sign Up and submit First Name, Last Name, Email, Mobile and Password
Then the account is created and they are asked to sign in

**AC-20: First login**
Given a web-registered user
When they sign in
Then their role is General User and they land on Global Search

**AC-21: Listing**
Given someone has self-registered
When the Super Admin opens General Users
Then the account shows Not Linked, role None, 0 Projects, Active

**AC-22: Registration Source**
Given self-registered accounts exist
When the list loads
Then each shows "Web — Self-registration" or "Mobile App — Self-registration"

**AC-23: No project access**
Given a General User is signed in
When they search or open projects
Then no project or client-specific content is shown

**AC-24: App prompt**
Given a person has registered on web
When registration completes
Then they are encouraged to download the app

**AC-60: Forgot password, registered email**
Given the user is on the login page
When they use Forgot Password with a registered email
Then they can reset the password and sign in with the new one

**AC-61: Forgot password, unregistered email**
Given the user is on the Forgot Password screen
When they enter an email that is not registered
Then no reset is sent

### D. Organisation assignment

**AC-25: Assign to organisation**
Given the user is on the General Users tab
When the Super Admin clicks the organisation icon, chooses Plant Owner or External, selects an organisation and clicks Assign
Then the account is linked to it

**AC-26: Same account**
Given a General User was assigned
When the tabs are refreshed
Then the account leaves General Users, appears in the new tab, and keeps its email, password and Registration Source

**AC-27: Permission**
Given an Engineer or other user
When they try to assign an organisation
Then it is refused on screen and by the API

### E. Profile and editing

**AC-28: Open a user**
Given the user is on a user list
When they click Manage Account
Then the header shows name, organisation, group, account status and an Expert badge where applicable

**AC-29: Profile details**
Given the Profile tab is open
When it loads
Then it shows First Name, Last Name, Mobile, Email, Organisation and Organisation Group, plus Category and Sub-category for Experts

**AC-30: Edit**
Given the Profile tab is open
When a Super Admin clicks the pencil, changes name or mobile and saves
Then the changes are saved and audited

**AC-31: Locked fields**
Given edit mode is open
When the user views Email, Organisation and Organisation Group
Then they are read-only, and no tier field exists

**AC-32: TPS Access Profile**
Given a Super Admin is editing another TPS user
When they change Access Profile and give a reason and confirmation
Then it is saved, the user is signed out and the change is audited

**AC-33: Own profile**
Given a Super Admin is editing themselves
When they view Access Profile
Then it is locked, and the API rejects a change

**AC-34: Last Super Admin**
Given only one Active Super Admin exists
When someone tries to downgrade, suspend or disable them
Then the action is blocked

### F. Project access

**AC-62: Invitation and verification**
Given a user has been assigned to an organisation and has no project grant
When they have not accepted a project invitation and verified their email
Then the first project grant is not allowed
And the invitation applies only to that project

**AC-35: List**
Given the Project Access tab is open
When it loads
Then it shows Project, Profile Rule, Start, Expiry, Access State and Action

**AC-36: Grant**
Given the Project Access tab is open
When the user clicks Grant Project Access and selects project, profile or role and start date
Then a grant is created, Active now or Scheduled for a future date

**AC-37: Plant Owner grant**
Given a Plant Owner user
When access is granted
Then Technical Only or Commercial & Technical is chosen and Expiry shows No expiry

**AC-38: External and Affiliate expiry**
Given an External or Affiliate user
When access is granted
Then expiry defaults to 18 months and the grant ends at project closure unless an exception is approved

**AC-39: Eligible projects**
Given the grant form is open
When the project list loads
Then only projects the user is eligible for are listed

**AC-40: Edit**
Given an Active grant
When the pencil is used
Then only that grant changes

**AC-41: Revoke**
Given an Active grant
When the revoke icon is used with a reason
Then the state becomes Revoked and access ends at once

**AC-42: Restore**
Given a Revoked grant
When the restore icon is used
Then access is granted again on the same record

**AC-43: One record**
Given access is changed from the Users, organisation or Project screen
When the others are opened
Then they show the same grant

**AC-44: TPS global users**
Given a Super Admin or Engineer
When their record is opened
Then no per-project grant controls are shown

### G. Requests

**AC-45: List**
Given the Requests tab is open
When it loads
Then it shows Submitted On, Project, Request Status, Outcome and Action, or "No project access requests yet."

**AC-46: Renewal request**
Given an expiring or expired External or Affiliate grant
When the user submits a start date and reason
Then it shows as Pending and access is not restored yet

**AC-47: Decision**
Given a Pending request
When a Super Admin approves or rejects it
Then the outcome is recorded, and approval sets the new expiry without widening access

### H. Account status

**AC-48: Statuses**
Given a user list
When it loads
Then status shows Active, Invite Pending, Suspended, Disabled or Blocked – Organisation Inactive

**AC-49: Suspend**
Given an Active user
When a Super Admin suspends them with a reason
Then sessions end, sign-in is blocked and grants are kept

**AC-50: Reactivate**
Given a Suspended user
When a Super Admin reactivates them
Then only still-valid grants resume, with no date changes

**AC-51: Disable**
Given a user
When a Super Admin disables them
Then access is permanently blocked, history is kept and there is no Delete User

**AC-52: Inactive organisation**
Given an organisation becomes Inactive
When its users act or sign in
Then they are blocked and shown as Blocked – Organisation Inactive, with grants unchanged

### I. Experts and network access

**AC-53: Enable Expert**
Given a Plant Owner, External or TPS user
When a Super Admin enables Expert with categories and a reason
Then the badge and categories appear and the change is audited

**AC-54: Video support**
Given an Expert
When they are Active with Video Support on
Then they can provide Expert Support

**AC-63: Network access enabled**
Given Network is enabled for a user
When they use the mobile app
Then they have network access and can connect with network users

**AC-64: Network access not enabled**
Given Network is not enabled for a user
When they use the mobile app
Then they have no network access

### J. Audit

**AC-55: View**
Given the user's Audit tab is open
When it loads
Then it shows Date/Time (GMT+8), Performed By, Action and Details, newest first

**AC-56: Content**
Given an account, profile, expert, grant or status change
When it is saved
Then an entry records old value, new value, who and reason

**AC-57: Export**
Given the Audit tab is open
When the user clicks Export Audit
Then that user's audit records are downloaded

**AC-65: Main Audit Log**
Given an Engineer is signed in
When they try to open the main Audit Log by menu, link or API
Then access is refused
And a Super Admin can open it

### K. Permissions

**AC-58: Engineer**
Given an Engineer is signed in
When they open user data
Then it is read-only, except grants for eligible users

**AC-59: Other users**
Given a Plant Owner, External, Affiliate or General User
When they try to open user management by link or API
Then access is refused

## Differences between the screens and the rules (to confirm)
1. The user Audit tab records LOGIN and LOGOUT; feedback says routine logins should not be logged.
2. The user Audit tab has no "Project / Scope" column.
3. The Requests tab shows on a Plant Owner, whose access never expires, and has no Requested Start column.
4. General Users cuts off "Not Linked" as "NOT LINK...".
5. Externals shows the role "Network" for a Global Agents organisation; the rules call it Global Agent.

## Notes on earlier documents
- AC-65 replaces Operating Rules v2.0 rule 110, which lets Engineers view the main Audit Log.
- AC-15 replaces the Temporary Password steps still used by the current specs.
- AC-62 needs a live check: on 15 Oct 2026 a General User was assigned to an organisation and granted access, and no invitation step is recorded.

## Not yet seen on screen
Add User form (AC-09 to AC-18), edit mode (AC-30 to AC-34), Assign popup (AC-25), Forgot Password (AC-60, AC-61).

## Sources
`Access_Management_Module_UserStory.md`, `Access_Management_Module_ClientFeedback_Tracker.md`, `LA_Staging_General_Comments_Tracker.md` (AM1-AM18), `Web_Mobile_Latest_Scope_ClientRules.md`, `Operating_Rules_and_UAT_Checklist_v2_0_Reference.md`, `tests/login_module/web-registration.spec.ts`. Existing test cases: `tests/users_module/Users_Module_TestCases.md`.
