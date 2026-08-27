

                                      Document Module - Updation


User Story
As an authorized user (TPS internal user or authorised client), I want the Document Module (Master, Project and System uploads) to capture the correct source, visibility, keywords and supporting files for every document, so that documents are properly classified, searchable, and only visible to the people who are allowed to see them.

Module Overview
The Document Module Updation covers:
Common header fields across Master Upload, Project Upload and System Upload
A new "Provided By" field to capture the actual source of the document
A single common Document ID numbering sequence across Master, Project and System documents
Optional Supporting Files / Photo attached under the same document/revision
A 3-level Visibility hierarchy (Internal Only -> Client Access -> Public) with project-wall enforcement
Expiry / Due Date field, shown only for Certificate-type documents
Renaming of "Tags" to "Keywords" with a suggested / broad / custom keyword workflow
Correct labelling of "Origin" (renamed from "Source", hidden from customers) and "Scope"
Rules for how Master documents appear inside Project / System document registers
Restrictions on which Equipment / Spare Part records can be linked
Duplicate-document warning (non-blocking) at upload time

Document Header Fields
The header fields below apply the same way to Master Documents, Project Documents and System Documents, unless noted otherwise.

Field
Description
Document ID
Auto-generated. One common running sequence shared across Master, Project and System uploads.
Document Name
Required. Free text.
Origin
Auto-set based on where the document was uploaded (Master Upload / Project Upload / System Upload). Read-only, hidden from customer-facing views.
Scope
For Project Upload: Auto = Project (or System, if linked to a system).
For System Upload: Auto = System (or Equipment / Spare Part, if linked to one).
For Master Upload: user selects Equipment / Spare Part / General.
Linked To
Auto = Project Overall (Project Upload) / Auto = Current System (System Upload). Required depending on Scope for Master Upload. Displays "-" unless the document is specifically linked to equipment or spare parts.
Category
Required. Cascading dropdown, values per the Category-to-Document-Type mapping.
Document Type
Required. Cascading dropdown, dependent on the selected Category.
Provided By
Required. Dropdown: Customer; TPS; Supplier; Consultant; Contractor; Fabricator; Other.
Supplier
Shown only if Provided By = Supplier, or Scope = Equipment / Spare Part. Required when Scope = Equipment or Scope = Spare Part; selecting a Supplier filters the Equipment ID / Spare Part ID list to that supplier only.
Supplier Document ID
Optional.
Keywords
Optional; shown only for selected content-rich document types (and always for Knowledge Base). No fixed dropdown - shows suggested keyword chips plus free-text custom keyword entry.
Visibility
Dropdown: Internal Only / Client Access / Public. Defaults to Internal Only for all upload types.
Revisions
Auto-generated. First revision is always Rev 0.
Expiry / Due Date
Shown only when Document Type = Certificate. Optional date field used for reminder/alert purposes; can be left blank if the certificate does not expire.
Main Upload
The primary file for the document/revision.
Supporting Files / Photo
Optional secondary section. Accepts photos, videos, markups, emails or evidence files attached under the same document/revision as the Main Upload.
Remarks / Summary
Optional free text, except required for Knowledge Base, Photo/Video, Troubleshooting, Lessons Learned, and Review Required document types.

Provided By Functionality
Provided By captures the actual source of the document (Customer, TPS, Supplier, Consultant, Contractor, Fabricator, Other), separate from Origin, which only records where in LiveAccess the file was uploaded.
Behaviour
Provided By is a required field on every document, regardless of Origin.
Selecting Provided By = Supplier reveals the Supplier field.

Common Document ID Functionality
Document ID is auto-generated and shared across Master, Project and System uploads as a single running number sequence - there is no separate numbering per upload type.
Behaviour
Document ID is read-only and assigned automatically on save.
Numbering must never repeat or collide across Master, Project and System documents.

Supporting Files / Photo Functionality
Every document record supports an optional Supporting Files section in addition to the Main Upload (Primary File).
Behaviour
Supporting Files is optional and displayed as a secondary, collapsible section so a normal single-file upload stays simple.
Supported attachment types include photos, videos, markups, emails and other evidence files.
If a document is saved with "This record has no main document" checked:
- Exactly 1 Supporting File is promoted automatically to Main Document, and a Rev 0 entry is created for it.
- 2 or more Supporting Files are saved as a genuine no-main-document record (no promotion).

Visibility Functionality
Visibility controls who can see a document, following a strict hierarchy: Internal Only -> Client Access -> Public.

Document Location
Visibility
Who Can See
Master Documents
Internal Only
TPS users only
Master Documents
Client Access
Logged-in / authorised clients
Master Documents
Public
Anyone allowed to access public content
Project / System Documents
Internal Only
TPS users only
Project / System Documents
Client Access
Only client users assigned to that specific project

Business Rules
Project wall is mandatory: a client can only see documents belonging to projects they are assigned to, even if a document is marked Client Access.
Internal Only always wins: an Internal Only document is never visible to a client, regardless of project assignment.
Master documents marked Client Access or Public can be visible outside a specific project, since they are not project-confidential.
Normal search and AI/LLM search must only return documents the requesting user is allowed to see under these same rules.
Visibility defaults to Internal Only on every upload type; only a SuperAdmin can change a document to Client Access or Public.

Expiry / Due Date Functionality
Expiry / Due Date is shown only when Document Type = Certificate (Master, Project or System).
Behaviour
Field is optional; used for reminder/alert purposes.
If a certificate does not expire, the field may be left blank.
Field is hidden for all non-Certificate document types.

Keywords Functionality (renamed from Tags)
Keywords replace Tags and are intended for AI/search retrieval rather than formal classification. They are shown only for selected content-rich document types (always for Knowledge Base), and are indexed together with document content, summary and linked records.
Behaviour
Suggested Keywords: 3-6 auto-selected chips relevant to the selected Document Type (per the Category/Document Type - Keyword mapping), e.g. Troubleshooting Guide -> Root Cause; Corrective Action; Fault Finding; Service; Maintenance.
Optional Helping Keywords: an expandable "+ Add equipment/topic keywords" control reveals a broader set of chips (e.g. Mixer; Tank; Pump; Valve; Valve Matrix; CIP; Utility; Mechanical; Electrical; Automation; Leakage; Vibration; Pressure; Flow; Temperature; Safety; Damage). User taps only the ones that apply.
Custom Keywords: a free-text input where typing a keyword and pressing Enter converts it into a pill/chip (e.g. Cable Tray; 24VDC; Load Cell; Earthing). Custom keywords are stored exactly as entered and are not matched against any master tag list.
Any selected keyword (suggested, helping, or custom) can be removed by clicking the "x" on its pill.
The selected-keyword count shown to the user must equal the actual number of keyword pills currently applied.

Origin and Scope Labelling
Origin tells where the document was uploaded; Scope tells what the document is mainly about. The field previously labelled "Source" is renamed to "Origin" and must be hidden from customer-facing views.
Origin values
For Documents: Project, System, Master (3 values).
For Controlled Drawings: Project, System (2 values - Controlled Drawings are never created in Master).
Scope values
For Documents: Project, System, Equipment, Spare Part, General (General applies only to Master).
For Controlled Drawings: Project, System, Equipment (3 values).
Quick filter note: Controlled Drawings do not use a quick filter; users filter these by the Scope field instead.

Master Document Visibility in Project / System Registers
Equipment-scope Master documents appear in a Project/System document register only when the matching supplier Equipment ID is used in that Project/System.
Spare-part-scope Master documents appear only when the matching Spare Part ID is used in that Project/System.
General-scope Master documents do not automatically appear in any Project/System document register unless manually linked or found via search.

Equipment / Spare Part Linking Restriction
Only Equipment and Spare Part records that are already included in the current Project or System are available as linking options.
Behaviour
The Equipment Linking / Spare Parts Linking pickers must be pre-filtered to the current Project/System context.
Users must not be able to link a document to equipment or spare parts that are not part of that Project/System.
For Scope = Equipment or Scope = Spare Part, Supplier is required; selecting a Supplier filters the Equipment ID / Spare Part ID list to that supplier only.

Duplicate Document Detection
LiveAccess should warn (not block) the user when uploading a document that matches an existing document on Supplier, Supplier Document ID, Document Name, or file name.
Behaviour
The warning is advisory only - the user can still proceed and save.
The warning should clearly reference the matching existing document (e.g. by Document ID / Supplier).

Save Document Functionality
Save Document Button
A Save Document button is available on every document create/edit form.
Behaviour
Saves newly created document details, including Provided By, Visibility, Keywords, Supporting Files and (where applicable) Expiry/Due Date.
Saves updated information when editing an existing document.
Successfully saved documents are displayed in the relevant document listing (Master / Project / System) immediately.
Field-level validation (Category/Document Type required, Provided By required, Supplier required for Scope = Equipment/Spare Part, at least one linked Equipment/Spare Part required when Scope = Equipment/Spare Part) must block Save until resolved, with a clear inline message.

Acceptance Criteria
AC-01 - Common Header Fields
Given a user opens Master Upload, Project Upload or System Upload,
When the document form loads,
Then all header fields (Document ID, Document Name, Origin, Scope, Linked To, Category, Document Type, Provided By, Supplier, Supplier Document ID, Keywords, Visibility, Revisions, Expiry/Due Date, Main Upload, Supporting Files, Remarks/Summary) should behave per the rules defined for that upload type.

AC-02 - Provided By is Required
Given a user is creating or editing a document,
When Provided By is left blank and Save Document is clicked,
Then the system should block save and display a validation message for Provided By.

AC-03 - Supplier Shown Conditionally
Given a document form is open,
When Provided By = Supplier is selected, or Scope = Equipment / Spare Part,
Then the Supplier field should become visible and, for Scope = Equipment/Spare Part, required.

AC-04 - Common Document ID Sequence
Given documents are created under Master, Project and System uploads,
When each is saved,
Then all assigned Document IDs should come from one shared running sequence with no duplicates across upload types.

AC-05 - Supporting Files Optional Upload
Given a user is on the Document Files section,
When the user adds one or more files under Supporting Files without a Main Upload,
Then the system should apply the no-main-document promotion rule (1 file -> promoted to Main Document with Rev 0; 2+ files -> saved as supporting files only).

AC-06 - Visibility Default
Given a new document is being created (Master, Project or System),
When the form loads,
Then Visibility should default to Internal Only.

AC-07 - Visibility Hierarchy Enforced
Given a document is marked Client Access or Public,
When a client user who is not assigned to the related project attempts to view it,
Then the document should not be visible to that client, unless it is a Master document marked Client Access or Public.

AC-08 - Internal Only Always Wins
Given a document belongs to a client's assigned project,
When that document is marked Internal Only,
Then the client should not be able to see the document.

AC-09 - Expiry/Due Date Only for Certificates
Given a document form is open,
When Document Type is set to Certificate,
Then the Expiry/Due Date field should be shown (optional); for any other Document Type, the field should remain hidden.

AC-10 - Keywords Renamed and Workflow
Given a content-rich Document Type is selected (or Knowledge Base),
When the Keywords section loads,
Then it should show 3-6 auto-selected suggested keyword chips, an expandable helping-keywords list, and a custom keyword input that converts Enter-submitted text into a pill.

AC-11 - Keyword Count Accuracy
Given a user has selected N keyword chips (suggested, helping, or custom combined),
When the Keywords section displays a count,
Then the displayed count should equal N exactly.

AC-12 - Origin Hidden from Customers
Given a customer/client user views a document,
When the document details are rendered,
Then the Origin field should not be shown to that client.

AC-13 - Equipment/Spare Part Linking Restricted to Context
Given a user is linking a document to Equipment or Spare Parts,
When the linking picker is opened,
Then only Equipment/Spare Part records already included in the current Project/System should be selectable.

AC-14 - Duplicate Document Warning
Given a user uploads a document whose Supplier, Supplier Document ID, Document Name, or file name matches an existing document,
When the user attempts to save,
Then the system should display a non-blocking warning referencing the matching document, and still allow Save to proceed.

AC-15 - Remarks/Summary Required for Specific Types
Given Document Type is Knowledge Base, Photo/Video, Troubleshooting, Lessons Learned, or Review Required,
When Remarks/Summary is left blank and Save Document is clicked,
Then the system should block save and display a validation message for Remarks/Summary.

AC-16 - Master Doc Visibility in Project/System Register
Given a Master document has Scope = Equipment or Scope = Spare Part,
When a Project/System uses the matching supplier Equipment ID or Spare Part ID,
Then that Master document should appear in the Project/System document register automatically; a Scope = General Master document should not appear unless manually linked or searched.


# Steps to be follow

1.Create the functional test cases
2.Covers the all edge cases
3.Peforme the negative test cases
4.Add the assesation/validation then passed the test cases only
