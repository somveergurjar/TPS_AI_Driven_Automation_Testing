# Project Module: Test Cases

Story: [Project_Module_UserStory.md](../../user-stories/Project_Module_UserStory.md)
Automation: tests/controlled_drawings_module/project-module-flow.spec.ts (read-only)
Projects: 2609-01 and 2611-01 only
Run: `npx playwright test tests/controlled_drawings_module/project-module-flow.spec.ts --project=chromium --workers=1`

## Summary (3 Dec 2026)

| Status | Cases |
|---|---|
| Passed today by automation | 26 |
| Script exists, not run today | 30 |
| Manual, not run | 45 |
| Total | 101 |

Every acceptance criterion has at least one case. That is not the same as every case having been tested.
Cases that save data need approval and records created by the test itself.

## Project list (AC-01, AC-03, AC-20)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_001 | AC-01 | Positive | Super Admin opens Projects | PROJECT, CLIENT, STAGE, ACTIONS and Create Project show | Pass 3 Dec (PRJ-LIST) |
| TC_PRJ_002 | AC-01 | Positive | Search 2609-01 | Only that project is listed | Pass 3 Dec (PRJ-LIST) |
| TC_PRJ_003 | AC-01 | Negative | Search a number that does not exist | No project rows | Pass 3 Dec (PRJ-LIST) |
| TC_PRJ_004 | AC-01 | Edge | Search by part of the project name, lower case, and with spaces around it | Matching project listed | Manual, not run |
| TC_PRJ_005 | AC-03 | Positive | Expand 2609-01 | Equipment, drawing, document and ticket counts, Systems list show | Pass 3 Dec (PRJ-EXP) |
| TC_PRJ_006 | AC-20 | Positive | Compare equipment and document counts with the registers | Counts are equal | Pass 3 Dec (PRJ-OVR), Super Admin only |
| TC_PRJ_007 | AC-20 | Positive | Compare drawing and approval counts with the registers | Counts are equal | Manual, not run |
| TC_PRJ_008 | AC-20 | Positive | Compare counts for Affiliate, Client and External | Each count matches that role's registers | Manual, not run |

## Create project (AC-02)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_009 | AC-02 | Positive | Open Create Project | Step 1 of 3; Externals and User Access disabled | Pass 3 Dec (PRJ-CRE) |
| TC_PRJ_010 | AC-02 | Positive | Open the Stage list | Draft, Quotation, Won, In Execution, Closed | Pass 3 Dec (PRJ-CRE) |
| TC_PRJ_011 | AC-02 | Negative | Continue with all fields empty | Three required messages; stays on step 1 | Pass 3 Dec (PRJ-CRE) |
| TC_PRJ_012 | AC-02 | Negative | Cancel on step 1 | Back to the list | Pass 3 Dec (PRJ-CRE) |
| TC_PRJ_013 | AC-02 | Positive | Complete all three steps | One project created, listed once | Manual, not run (creates permanent data) |
| TC_PRJ_014 | AC-02 | Negative | Use an existing project number | Rejected with a message | Manual, not run |
| TC_PRJ_015 | AC-02 | Edge | Very long name, special characters, spaces only | Spaces only rejected; others saved and shown safely | Manual, not run |
| TC_PRJ_016 | AC-02 | Edge | Double-click the final create button | Only one project | Manual, not run |

## Details and personnel (AC-04)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_017 | AC-04 | Positive | Open Edit Project | Fields read-only; Edit and Edit Project Personnel shown to Super Admin | Pass 3 Dec (PRJ-DET) |
| TC_PRJ_018 | AC-04 | Negative | Click Edit | Project Number and Plant Owner stay locked | Pass 3 Dec (PRJ-DET) |
| TC_PRJ_019 | AC-04 | Positive | Change Project Name and save, then restore | Saved and audited | Manual, not run |
| TC_PRJ_020 | AC-04 | Negative | Clear Project Name and save | Required message, nothing saved | Manual, not run |
| TC_PRJ_021 | AC-04 | Negative | Remove every Project Engineer | Blocked with required message | Manual, not run |
| TC_PRJ_022 | AC-04 | Positive | Change Engineer and Director | Audited and notified | Script exists, not run today: tests/notification/cd-n3-personnel.spec.ts |
| TC_PRJ_023 | AC-04 | Edge | Leave with unsaved changes | Save or Discard prompt | Manual, not run |

## Externals and User Access (AC-05, AC-06, AC-21)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_024 | AC-05 | Positive | Open Externals tab | Role, eligible organisation, linked list; Add External disabled until chosen | Pass 3 Dec (PRJ-EXT) |
| TC_PRJ_025 | AC-05 | Positive | Link an External, then remove it | Linked at once; its users appear in User Access | Manual, not run |
| TC_PRJ_026 | AC-05 | Negative | Remove an External whose user has access | Blocked, grants listed | Manual, not run |
| TC_PRJ_027 | AC-06 | Positive | Open User Access | Six columns and Reset Filters | Pass 3 Dec (PRJ-EXT) |
| TC_PRJ_028 | AC-06 | Positive | Grant, edit and revoke access with a reason | State, dates and audit update | Script exists, not run today: tests/notification/cd-notification-suite.spec.ts |
| TC_PRJ_029 | AC-06 | Negative | Revoke without a reason | Blocked | Manual, not run |
| TC_PRJ_030 | AC-06 | Negative | Grant a Plant Owner user without a profile | Blocked | Manual, not run |
| TC_PRJ_031 | AC-06 | Edge | Expiry before start date | Rejected | Manual, not run |
| TC_PRJ_032 | AC-21 | Negative | Engineer opens Project Details and Externals | No Edit, Edit Personnel, Remove or Add External | Pass 3 Dec (PRJ-ROL-ENG) |
| TC_PRJ_033 | AC-21 | Positive | Engineer opens User Access | Grant Access available | Pass 3 Dec (PRJ-ROL-ENG) |
| TC_PRJ_034 | AC-21 | Negative | Engineer calls project update API | 403 | Manual, not run |

## Tickets and systems (AC-07, AC-08, AC-09, AC-23)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_035 | AC-07 | Positive | Create ticket from the project | Number assigned, open count updates, Internal by default | Script exists, not run today: tests/ticket_management_module/ticket-create-ui.spec.ts |
| TC_PRJ_036 | AC-07 | Negative | Client reads an Internal ticket | Not visible | Script exists, not run today: tests/ticket_management_module/ticket-visibility-api.spec.ts |
| TC_PRJ_037 | AC-08 | Negative | Add System with empty name | "System Name is required." | Pass 3 Dec (PRJ-EXP) |
| TC_PRJ_038 | AC-08 | Positive | Create & Open a system | Next number, R00 and primary P&ID created | Manual, not run |
| TC_PRJ_039 | AC-08 | Edge | Two users add a system at once | Different numbers | Manual, not run |
| TC_PRJ_040 | AC-09 | Negative | Awaiting File revision | Create New Revision disabled with tooltip | Pass 3 Dec (PRJ-REV) |
| TC_PRJ_041 | AC-09 | Positive | Active revision | Pop-up with Change Notes, Cancel, Create Revision; Cancel creates nothing | Pass 3 Dec (PRJ-REV) |
| TC_PRJ_042 | AC-23 | Positive | Create a revision | Old revision read-only, content carried forward | Script exists, not run today: tests/controlled_drawings_module/point14-15-revision-snapshot-view.spec.ts |

## System Revision tabs (AC-10 to AC-15)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_043 | AC-10 | Positive | Open R00 and a later revision | Seven tabs on R00, eight on later revisions | Pass 3 Dec (PRJ-REVTABS) |
| TC_PRJ_044 | AC-10 | Positive | Overview | Open P&ID Drawing and Open Approval Review show | Pass 3 Dec (PRJ-REVTABS) |
| TC_PRJ_045 | AC-10 | Positive | Revision number on Overview, Drawings tab and Approval Register | Same revision and status everywhere | Manual, not run |
| TC_PRJ_046 | AC-11 | Positive | Add, edit, delete an area and sub-location | List and count update | Manual, not run |
| TC_PRJ_047 | AC-11 | Negative | Add Area with Code or Location empty | Required message | Manual, not run |
| TC_PRJ_048 | AC-11 | Edge | Sub-location Skid Seq format | Two digits | Script exists, not run today: tests/controlled_drawings_module/point217-sublocation-two-digits.spec.ts |
| TC_PRJ_049 | AC-12 | Positive | Bulk upload equipment | Rows added and audited | Script exists, not run today: tests/controlled_drawings_module/point245-247-eql-bulk-upload.spec.ts |
| TC_PRJ_050 | AC-12 | Edge | Add a tag number already used in the revision | Record the current behaviour; no uniqueness rule is confirmed | Manual, not run |
| TC_PRJ_051 | AC-12 | Positive | Bulk Area Update and Bulk Delete | Only selected rows change | Manual, not run |
| TC_PRJ_052 | AC-13 | Positive | Delete then add equipment on a later revision | Both lists show tag, location, user, date | Manual, not run |
| TC_PRJ_053 | AC-14 | Positive | Spare Parts tab with a shared spare part | Both equipment listed | Script exists, not run today: tests/controlled_drawings_module/point219-system-spare-parts-shared-equipment.spec.ts |
| TC_PRJ_054 | AC-15 | Positive | System documents and linked project documents | Both listed | Script exists, not run today: tests/controlled_drawings_module/point121-system-document-links.spec.ts |
| TC_PRJ_055 | AC-15 | Negative | Edit a frozen revision | Blocked on screen and by API | Script exists, not run today: tests/controlled_drawings_module/point48b-frozen-system-document-snapshot.spec.ts |

## Project Overall (AC-16 to AC-19)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_056 | AC-16 | Positive | Overall Equipment | Record count and Export CSV show | Pass 3 Dec (PRJ-OVR) |
| TC_PRJ_057 | AC-16 | Positive | Export CSV of a long list | All rows exported | Script exists, not run today: tests/controlled_drawings_module/point220-equipment-export-csv-full-list.spec.ts |
| TC_PRJ_058 | AC-17 | Negative | Documents with nothing selected | Download ZIP disabled | Pass 3 Dec (PRJ-OVR) |
| TC_PRJ_059 | AC-17 | Positive | Select files and Download ZIP | ZIP holds exactly the selected files | Manual, not run |
| TC_PRJ_060 | AC-18 | Positive | Drawings tab as TPS | Add Drawing and Internal Details show | Pass 3 Dec (PRJ-OVR) |
| TC_PRJ_061 | AC-19 | Positive | Approvals tab | Five filter chips | Pass 3 Dec (PRJ-OVR) |
| TC_PRJ_062 | AC-19 | Positive | Default chip and rows per chip | Outstanding by default; rows match status | Script exists, not run today: tests/controlled_drawings_module/point20-21-approval-register-and-header-label.spec.ts |

## Approval and role access (AC-22, AC-24)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_063 | AC-22 | Positive | Approval routes, reversal window, release | Statuses match on every screen | Script exists, not run today: tests/controlled_drawings_module/point150-route-change-consistency.spec.ts, point17-18-release-lag-status.spec.ts |
| TC_PRJ_064 | AC-24 | Negative | Affiliate, Client, External search 2611-01 (no grant) | Not listed | Pass 3 Dec (PRJ-ROL) |
| TC_PRJ_065 | AC-24 | Negative | Same roles expand 2609-01 | No Create Project, Add System, New Ticket or Edit Project | Pass 3 Dec (PRJ-ROL) |
| TC_PRJ_066 | AC-24 | Negative | Ungranted project by direct URL or API | Denied, nothing revealed | Manual, not run |
| TC_PRJ_067 | AC-24 | Negative | Client opens unreleased revision or its file | Not shown; download refused | Script exists, not run today: tests/controlled_drawings_module/point14-15-client-view-revision-snapshot.spec.ts |

## Added functions (AC-25 onward)

| ID | AC | Type | Steps | Expected | Status |
|---|---|---|---|---|---|
| TC_PRJ_068 | AC-25 | Positive | Add Drawing Fields: the pop-up opens | Title, Drawing Type and Category should be mandatory; Category should stay disabled until a type is chosen and reset when the type changes; Scope, Origin and Revision should be read-only | Manual, not run |
| TC_PRJ_069 | AC-26 | Positive | Categories and Numbering: the number is previewed | P&ID should use P, UT, PN or CIP, Layout LA, Component GA/3D GA and Electrical EL; each sequence should be automatic and read-only | Manual, not run |
| TC_PRJ_070 | AC-27 | Positive | Link to Systems and Approval Toggle: Systems are searched and selected | linking should be optional and show in Linked To; "Client Approval Required" should default by project stage, locked to No in Quotation | Manual, not run |
| TC_PRJ_071 | AC-28 | Positive | Duplicate Drawing: the title is saved again | a warning should show before saving; a duplicate drawing number or revision should be refused | Script exists, not run today: point148-duplicate-drawing |
| TC_PRJ_072 | AC-29 | Positive | Edit Drawing Title: its title is edited | the title should be trimmed, saved in capitals and audited; Type, Category and Number should stay locked, and the title locked after both files are uploaded | Manual, not run |
| TC_PRJ_073 | AC-30 | Positive | Grid Controls: filters, Columns, Internal Details or Reset Filters are used | rows and columns should update; Origin should show only with Internal Details on, and Linked To should show compactly | Script exists, not run today: point02-blank-linked-to |
| TC_PRJ_074 | AC-31 | Positive | Drawing Detail: its tabs are viewed | header, overview, linked objects, revision history and approval details should show; status should match on every tab | Manual, not run |
| TC_PRJ_075 | AC-32 | Positive | Linked Systems and Equipment: Systems or equipment are linked | each tag should be listed once; links should lock after TPS approval and not change older revisions | Script exists, not run today: point05-07-equipment-linking |
| TC_PRJ_076 | AC-33 | Positive | Required File Package: Issue PDF and source file are uploaded | status should move to Draft / Pending TPS Review only when both are in; the source format should follow the drawing type: DWG, STP/STEP or the electrical list | Script exists, not run today: point09-electrical-accepted-formats |
| TC_PRJ_077 | AC-34 | Positive | File Size and Replace: a file is too large or the package is replaced | the source and supporting file limit of 15 GiB and PDF limit of 100 MB should be enforced with a message; replace should need both files and stop after TPS approval | Script exists, not run today: point10-max-upload-file-size |
| TC_PRJ_078 | AC-35 | Positive | Supporting Files: supporting files are added | they should default to TPS Internal and keep their names; a duplicate name should be skipped with a message, and changes blocked after TPS review | Script exists, not run today: point199-duplicate-supporting-files |
| TC_PRJ_079 | AC-36 | Positive | TPS Review: TPS completes the review or releases for client review | a 6-hour window should start with the right status for the route | Manual, not run |
| TC_PRJ_080 | AC-37 | Positive | Reverse and Override: Reverse Approval or Override - Release Now is used | a reason should be required; override should be Super Admin only | Script exists, not run today: point19-approval-reversal-history |
| TC_PRJ_081 | AC-38 | Positive | Authorized Access: the Super Admin grants or revokes Authorized Access | the client should gain or lose access; revoking should need a reason | Manual, not run |
| TC_PRJ_082 | AC-39 | Positive | Change Route: Client Approval Required is changed | a reason and confirmation should be required and audited; every screen should show the new route | Script exists, not run today: point150-route-change-consistency |
| TC_PRJ_083 | AC-40 | Positive | Client Response: an eligible user approves or rejects | rejection should need reasons, comments and acknowledgement; only the first decision should be recorded, and others should view only | Manual, not run |
| TC_PRJ_084 | AC-41 | Positive | Decision Outside LiveAccess: TPS records a decision received by other means | representative and a non-future date should be required, with evidence by channel | Manual, not run |
| TC_PRJ_085 | AC-42 | Positive | Recall: TPS recalls it | a reason should be required; status should show Recalled and the client should be unable to respond | Manual, not run |
| TC_PRJ_086 | AC-43 | Positive | Decision Records: TPS adds a decision record or revision input | it should be added without changing status; the client should not add after the outcome | Manual, not run |
| TC_PRJ_087 | AC-44 | Positive | Approval History: Approval History is viewed | each event should show once, newest first, filtered by role; approval actions should not appear in the master Audit Log | Manual, not run |
| TC_PRJ_088 | AC-45 | Positive | Drawing Revision: Create New Revision is used | Issue PDF, source file and reason should be taken, carrying forward nothing by default; the old revision should open read-only, with the Active one marked until replaced | Script exists, not run today: point14-15-revision-snapshot-view |
| TC_PRJ_089 | AC-46 | Positive | Download and Stamp: the drawing is Active, Recalled or Superseded | the PDF stamp should state the real status and time | Manual, not run |
| TC_PRJ_090 | AC-47 | Positive | Add and Edit Equipment: equipment is added or edited | tag, area, supplier and Supplier ID should save; changing supplier or family code should behave without losing other entries | Script exists, not run today: point211-supplier-family-reset-supplier-id |
| TC_PRJ_091 | AC-48 | Positive | Bulk Upload: an equipment file is uploaded | a preview should show errors before saving; Client Tag should not overwrite the TPS tag, and chosen existing rows only should update | Script exists, not run today: point245-247-eql-bulk-upload |
| TC_PRJ_092 | AC-49 | Positive | Bulk Area Update: their area is changed | sub-locations should match the new area; a preview count should show before saving | Manual, not run |
| TC_PRJ_093 | AC-50 | Positive | Purchase Guidance View: the view is switched or purchase data edited | purchase data should show and save per equipment (build availability to confirm) | Script exists, not run today: purchase-guidance-view |
| TC_PRJ_094 | AC-51 | Positive | Document Upload and Linking: a document is uploaded and linked to a System or equipment | it should appear in both Project Overall and System views; visibility should default to TPS Internal | Script exists, not run today: point121-system-document-links |
| TC_PRJ_095 | AC-52 | Positive | Frozen Revision Documents: master documents or links change | the frozen revision should keep what it had at the freeze | Script exists, not run today: point48b-frozen-system-document-snapshot |
| TC_PRJ_096 | AC-53 | Positive | Project Spare Parts: spare parts are viewed for a revision | all related equipment and categories should show | Script exists, not run today: point219-system-spare-parts-shared-equipment |
| TC_PRJ_097 | AC-54 | Positive | Stage Effects: a primary P&ID is released | Quotation should stay editable; In Execution the System revision should be frozen with a message | Manual, not run |
| TC_PRJ_098 | AC-55 | Positive | Notifications: notifications are sent | only the assigned TPS personnel and eligible project users should receive them | Manual, not run |
| TC_PRJ_099 | AC-56 | Positive | Approval Authority: "Eligible for Drawing Approval" is ticked or removed | it should be off by default; removing the last approver should alert Super Admins | Manual, not run |
| TC_PRJ_100 | AC-57 | Positive | Audit Visibility: the Audit Log is viewed | Super Admin should see all, Engineer project and drawing events, others only their own | Script exists, not run today: point13-audit-log-access-restriction |
| TC_PRJ_101 | AC-58 | Positive | Client Pending Count: the pending approvals link is clicked | only client-pending drawings should be counted; the Approval Register should open | Manual, not run |
