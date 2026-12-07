Project Module


User Story:
I want to create and manage projects, their people, systems, equipment, documents, drawings and approvals using the Projects module,
So that each project is controlled in one place and every user sees only what their role and project access allow.


Objective:
The Projects module will allow authorized users to:
Search, create, view and edit projects
Assign project personnel, link Externals and manage user access
Raise tickets and add systems with controlled revisions
Manage areas, equipment and spare parts per system revision
Manage documents and controlled drawings, and track approvals


Functional Overview:
Project list: Project, Client, Stage, Actions (tickets, edit), "Search Projects..." and "Create Project"
Expanded project: Project Overall (equipment, drawing and document counts), Tickets and Systems
Edit Project: Project Details (with Project Personnel), Externals, User Access
Project Overall: Overall Equipment, Documents, Drawings, Approvals
System Revision: Overview, Areas, Equipment, Deleted Equipment, Added Equipment, Spare Parts, Documents, Drawings


Roles and Access:

| Role          | Open projects | Create / Edit project | Add System / New Ticket | User Access        | Drawing approval        |
|---------------|---------------|-----------------------|-------------------------|--------------------|-------------------------|
| Super Admin   | All           | Yes                   | Yes                     | Grant, edit, revoke| TPS review and override |
| Engineer      | All           | View only             | Yes                     | Grant, edit, revoke| TPS review, no override |
| Affiliate     | Granted only  | No                    | No                      | No                 | No                      |
| Client user   | Granted only  | No                    | No                      | No                 | Only if eligible        |
| External user | Granted only  | No                    | No                      | No                 | Only if eligible        |


Business Rules:
Project Number and Plant Owner cannot be changed after creation.
Project Name, Plant Owner and at least one Project Engineer are mandatory. Project Director is optional.
Project stages are Draft, Quotation, Won, In Execution and Closed.
A project is created in three steps: Project Details, Externals, User Access.
A new revision is allowed only after the current one is TPS-approved and released, or after it is rejected or recalled.
Each user's document and drawing counts include only what that user may see.
A first revision (R00) has no Added Equipment tab.*
Linking an External gives no user access until access is granted.
System, drawing and revision numbers are generated automatically.
Released and superseded revisions are read-only.
In Execution stage, releasing the primary P&ID for client review freezes the System revision. Quotation stage stays editable.
Quotation stage drawings need no client approval.
A drawing needs its Issue PDF and source file before review.
Client approval route: TPS review, 6-hour hold, release, then client Approve or Reject.
Internal route: TPS approval, 6-hour reversal window, then Active. Client sees it only after Grant Authorized Access.
Reverse, override and recall need a reason.
Client and External users never see TPS Internal content.
Approval actions are recorded in the drawing's Approval History.
Dates show as DD MMM YY, with GMT+8 for times.


Acceptance Criteria:

--- Project list and setup ---

AC-01: View and Search Projects
Given the user opens Projects
When the list loads or a search is entered
Then Project number and name, Client, Stage and Actions should show for permitted projects only
And search should filter the list

AC-02: Create Project
Given the Super Admin clicks "Create Project"
When Continue is clicked with mandatory fields empty
Then "Project Name is required.", "Plant Owner is required." and "At least one Project Engineer is required." should show
And Externals and User Access should stay disabled until step 1 is complete
And finishing the three steps should create one project, while Cancel creates none

AC-03: Expand Project
Given a project is in the list
When it is expanded
Then Project Overall counts, open ticket count and systems with latest status and revision should show
And the counts should match the registers

AC-04: Project Details and Personnel
Given the user opens Edit Project
When Project Details is viewed
Then it should be read-only until Edit is clicked
And Project Number and Plant Owner should stay locked
And a missing Project Engineer should show "Project Engineer Not Assigned"
And personnel changes should be audited and notified

AC-05: Project Externals
Given the Super Admin is on the Externals tab
When an Organisation Role and eligible organisation are added
Then it should appear under Linked Externals and its users under User Access
And Remove should be blocked while its users have access

AC-06: User Access
Given the user opens User Access
When the list is viewed
Then Person, Organisation, Profile/Role, Access State, Start/Expiry and Action should show with filters
And access can be granted, edited and revoked with a reason
And a Plant Owner user needs a profile before access is granted

--- Tickets and systems ---

AC-07: Create Ticket
Given the user clicks "New Ticket"
When Title, Category and Assignee are saved
Then the ticket should be created with the shown number and the open count updated
And "Internal Only" tickets should be visible to TPS users only and stay that way

AC-08: Add System
Given the user clicks "Add System"
When a System Name is entered and "Create & Open" is clicked
Then the system should be created with the next number and opened

AC-09: System Revisions
Given a system is expanded
When its revisions are viewed
Then each should show number, status, date and creator
And "Create New Revision" should be disabled with "The current revision must be TPS-approved and released before a new revision can be created." when not allowed
And when allowed it should open a pop-up with Revision Change Notes, Cancel and Create Revision

--- System Revision ---

AC-10: Overview
Given a System Revision is open
When Overview loads
Then revision details and Primary P&ID Drawing status should show
And "Open P&ID Drawing" and "Open Approval Review" should open that drawing

AC-11: Areas
Given the Areas tab is open
When areas and sub-locations are added, edited or deleted
Then the list and count should update
And Area Code and Location should be mandatory

AC-12: Equipment
Given the Equipment tab is open
When equipment is added, deleted or bulk uploaded
Then the list and count should update
And filters, Columns, Export CSV, Bulk Area Update and Bulk Delete should work

AC-13: Deleted and Added Equipment
Given equipment has been deleted or added
When the matching tab is opened
Then Tag, Description, Location, Sub-Location, user and date should show

AC-14: Spare Parts
Given equipment has linked spare parts
When Spare Parts is opened
Then each part should show its Supplier ID, categories and linked equipment, with filters

AC-15: System Documents and Drawings
Given a System Revision is open
When Documents or Drawings is opened
Then system items and linked project items should show
And upload and add actions should follow role and freeze rules

--- Project Overall ---

AC-16: Overall Equipment
Given Project Overall is open
When Overall Equipment loads
Then equipment from all systems should show with filters, Columns and Export CSV of all rows

AC-17: Documents
Given the Documents tab is open
When it loads
Then all project documents should show with filters and sorting
And selected files can be downloaded as ZIP and new ones uploaded

AC-18: Drawings
Given the Drawings tab is open
When it loads
Then each drawing should show number, revision, type, category, title, scope, origin, links and statuses
And Add Drawing and Internal Details should show to TPS only

AC-19: Approval Register
Given the Approvals tab is open
When it loads
Then Outstanding should be selected, with All, Approved / Active, Rejected and Recalled
And each row should offer the correct next action

--- Role views ---

AC-20: Counts by Role
Given a user expands a granted project
When the summary row shows
Then equipment, drawing, document, approval and ticket counts should match what that user can open
And each count should match its register

AC-21: Engineer View
Given the Engineer opens Edit Project
When the tabs are viewed
Then Project Details and Externals should be read-only, with no Edit, Remove or Add External
And User Access should allow Grant, Edit and Revoke

--- Control ---

AC-22: Drawing Approval
Given a drawing has its required files
When it goes through its approval route
Then statuses should match on every screen
And the client should see it only after release

AC-23: Revision Control
Given a revision is approved, rejected or recalled
When a new revision is created
Then the old one should stay as a read-only record

AC-24: Role Access
Given a non-TPS user is logged in
When they open a screen, link or API
Then only granted projects and released content should be accessible


--- Drawing creation ---

AC-25: Add Drawing Fields
Given a TPS user clicks "Add Drawing"
When the pop-up opens
Then Title, Drawing Type and Category should be mandatory
And Category should stay disabled until a type is chosen and reset when the type changes
And Scope, Origin and Revision should be read-only

AC-26: Categories and Numbering
Given a Drawing Type and Category are chosen
When the number is previewed
Then P&ID should use P, UT, PN or CIP, Layout LA, Component GA/3D GA and Electrical EL
And each sequence should be automatic and read-only

AC-27: Link to Systems and Approval Toggle
Given the Add Drawing pop-up is open
When Systems are searched and selected
Then linking should be optional and show in Linked To
And "Client Approval Required" should default by project stage, locked to No in Quotation

AC-28: Duplicate Drawing
Given a drawing with the same title exists
When the title is saved again
Then a warning should show before saving
And a duplicate drawing number or revision should be refused

AC-29: Edit Drawing Title
Given a drawing is Awaiting File
When its title is edited
Then the title should be trimmed, saved in capitals and audited
And Type, Category and Number should stay locked, and the title locked after both files are uploaded

--- Drawing grid and detail ---

AC-30: Grid Controls
Given the Drawings tab is open
When filters, Columns, Internal Details or Reset Filters are used
Then rows and columns should update
And Origin should show only with Internal Details on, and Linked To should show compactly

AC-31: Drawing Detail
Given a drawing is opened
When its tabs are viewed
Then header, overview, linked objects, revision history and approval details should show
And status should match on every tab

AC-32: Linked Systems and Equipment
Given a drawing revision is not yet TPS-approved
When Systems or equipment are linked
Then each tag should be listed once
And links should lock after TPS approval and not change older revisions

--- Drawing files ---

AC-33: Required File Package
Given a drawing is Awaiting File
When Issue PDF and source file are uploaded
Then status should move to Draft / Pending TPS Review only when both are in
And the source format should follow the drawing type: DWG, STP/STEP or the electrical list

AC-34: File Size and Replace
Given files are being uploaded
When a file is too large or the package is replaced
Then the source and supporting file limit of 15 GiB and PDF limit of 100 MB should be enforced with a message
And replace should need both files and stop after TPS approval

AC-35: Supporting Files
Given a drawing allows changes
When supporting files are added
Then they should default to TPS Internal and keep their names
And a duplicate name should be skipped with a message, and changes blocked after TPS review

--- Approval actions ---

AC-36: TPS Review
Given a drawing is Draft / Pending TPS Review
When TPS completes the review or releases for client review
Then a 6-hour window should start with the right status for the route

AC-37: Reverse and Override
Given a drawing is inside the 6-hour window
When Reverse Approval or Override - Release Now is used
Then a reason should be required
And override should be Super Admin only

AC-38: Authorized Access
Given an internal-route drawing is Active
When the Super Admin grants or revokes Authorized Access
Then the client should gain or lose access
And revoking should need a reason

AC-39: Change Route
Given TPS review is not complete
When Client Approval Required is changed
Then a reason and confirmation should be required and audited
And every screen should show the new route

AC-40: Client Response
Given a drawing is awaiting the client
When an eligible user approves or rejects
Then rejection should need reasons, comments and acknowledgement
And only the first decision should be recorded, and others should view only

AC-41: Decision Outside LiveAccess
Given a drawing is awaiting the client
When TPS records a decision received by other means
Then representative and a non-future date should be required, with evidence by channel

AC-42: Recall
Given a drawing is released and not answered
When TPS recalls it
Then a reason should be required
And status should show Recalled and the client should be unable to respond

AC-43: Decision Records
Given a client decision exists
When TPS adds a decision record or revision input
Then it should be added without changing status
And the client should not add after the outcome

--- History and revisions ---

AC-44: Approval History
Given actions have been taken on a drawing
When Approval History is viewed
Then each event should show once, newest first, filtered by role
And approval actions should not appear in the master Audit Log

AC-45: Drawing Revision
Given a drawing is Active, Rejected or Recalled
When Create New Revision is used
Then Issue PDF, source file and reason should be taken, carrying forward nothing by default
And the old revision should open read-only, with the Active one marked until replaced

AC-46: Download and Stamp
Given an Issue PDF is downloaded
When the drawing is Active, Recalled or Superseded
Then the PDF stamp should state the real status and time

--- Equipment ---

AC-47: Add and Edit Equipment
Given an editable System revision is open
When equipment is added or edited
Then tag, area, supplier and Supplier ID should save
And changing supplier or family code should behave without losing other entries

AC-48: Bulk Upload
Given an editable revision is open
When an equipment file is uploaded
Then a preview should show errors before saving
And Client Tag should not overwrite the TPS tag, and chosen existing rows only should update

AC-49: Bulk Area Update
Given equipment rows are selected
When their area is changed
Then sub-locations should match the new area
And a preview count should show before saving

AC-50: Purchase Guidance View
Given Overall Equipment is open
When the view is switched or purchase data edited
Then purchase data should show and save per equipment (build availability to confirm)

--- Documents and spare parts ---

AC-51: Document Upload and Linking
Given a TPS user is on Documents
When a document is uploaded and linked to a System or equipment
Then it should appear in both Project Overall and System views
And visibility should default to TPS Internal

AC-52: Frozen Revision Documents
Given a System revision is frozen
When master documents or links change
Then the frozen revision should keep what it had at the freeze

AC-53: Project Spare Parts
Given equipment has spare parts
When spare parts are viewed for a revision
Then all related equipment and categories should show

--- Stage, notifications and audit ---

AC-54: Stage Effects
Given projects are in Quotation and In Execution
When a primary P&ID is released
Then Quotation should stay editable
And In Execution the System revision should be frozen with a message

AC-55: Notifications
Given access, release, decision or recall happens
When notifications are sent
Then only the assigned TPS personnel and eligible project users should receive them

AC-56: Approval Authority
Given the Super Admin manages access
When "Eligible for Drawing Approval" is ticked or removed
Then it should be off by default
And removing the last approver should alert Super Admins

AC-57: Audit Visibility
Given project actions have happened
When the Audit Log is viewed
Then Super Admin should see all, Engineer project and drawing events, others only their own

AC-58: Client Pending Count
Given a client has drawings awaiting decision
When the pending approvals link is clicked
Then only client-pending drawings should be counted
And the Approval Register should open


Existing Behaviour (followed as is):
An existing project with no Project Engineer shows "Project Engineer Not Assigned".
In Execution stage, the System revision freezes once the primary P&ID is released for client review.
Stage offers Draft, Quotation, Won, In Execution and Closed.
The project list says "Client" and the project form says "Plant Owner".
Create New Revision has a Revision Change Notes field.
R00 shows Deleted Equipment but no Added Equipment tab. Later revisions show both.


Not Verified:
Whether a project without a Project Engineer can be saved.
Whether any stage change is restricted.
Whether Revision Change Notes are mandatory.
Whether duplicate tag numbers are accepted when added.
Whether every part of a frozen revision is read-only (earlier checks noted gaps).


Verification (3 Dec 2026, projects 2609-01 and 2611-01):
13 read-only automated checks passed: tests/controlled_drawings_module/project-module-flow.spec.ts
Not exercised: anything that saves data, wizard steps 2 and 3, and revision creation.
Test cases and AC coverage: test-cases/project-module/Project_Module_TestCases.md


Observed on User Screenshots of 2603-01 (not verified by script):
2603-01-P01: System Revision is R05, but project Drawings and Approvals show the drawing at R04. R05 Overview shows status N/A while the list shows Awaiting File.
2603-01-P01-R05: Tag A2-ABV15 is listed twice in Equipment.
2603-01-P01: R02 is Draft while R03 and R04 are Superseded.
Create New Ticket: Due Date shows MM/DD/YYYY, not the project date format.


Sources:
Screenshots of 3 Dec 2026 (project 2603-01)
tests/controlled_drawings_module/CONTROLLED_DRAWINGS_LATEST_MASTER_TEST_CASES.md
user-stories/Project_Module_System_Revision_UserStory.md
user-stories/LA_Staging_General_Comments_Tracker.md
user-stories/TPS_Roles_Reference_SuperAdmin_Engineer_Affiliate.md
Detailed drawing and approval criteria: user-stories/Project_Module_Drawings_Approvals_UserStory.md
