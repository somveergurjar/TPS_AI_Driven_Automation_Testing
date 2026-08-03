DOCUMENTS
1.           First revision should be Rev 0

 
 
The Header/ fields for Documents should be as follows, it is same at Master Documents, Project and System.
Field
Project Upload
System Upload
Master Upload
Dropdown
Document ID
Auto
Auto
Auto
No. Auto.
Document Name
Required
Required
Required
No. Free text
Origin
Auto = Project Upload
Auto = System Upload
Auto = Master Upload
No. Auto
Scope
Auto = Project (if linked to system, then Scope =System)
Auto = System
(if linked to Eqt, then Scope =Eqt, same for Spare parts.)
User selects: Equipment / Spare Part / General
Only for Master Upload (Equipment / Spare Part / General)
Linked To
Auto = Project Overall*
Auto = Current System*
Required depending on Scope
No.
Category
Required
Required
Required
Refer to Excel (Cascading)
Document Type
Required
Required
Required
Refer to Excel (Cascading)
Provided By
Required
Required
Required
Customer; TPS; Supplier; Consultant; Contractor; Fabricator; Other
Supplier
If relevant
If relevant
If relevant
Only show if Provided By = Supplier, or Scope = Equipment / Spare Part
Supplier Document ID
Optional
Optional
Optional
No
Keywords
 
Optional; show only for selected content-rich documents
Optional; show only for selected content-rich documents
Show for Knowledge Base and selected content-rich documents
No fixed dropdown. Show suggested keyword chips where relevant, allow free text keywords
Visibility
Default to: Internal Only
Default to: Internal Only
Default to: Internal Only
Internal Only
Client Access
Public
 
Revisions
Auto
Auto
Auto
No
Expiry/Due Date
 
Only for Certificates
Only for Certificates
Only for Certificates
Date
Main Upload
 
 
 
 
Supporting Files/ Photo
 
 
 
 
Remarks / Summary
Optional, but required for Knowledge Base
Optional, but required for Knowledge Base
Optional, but required for Knowledge Base and Photo/Video
Free Text.
Mandatory summary 
For Knowledge Base, Photo/Video, Troubleshooting, Lessons Learned, and Review Required, make Remarks / Summary required. Otherwise the AI may have files but not enough human context.
 

 
 
New header includes:
a)          [Provided By] -  field to capture who issued or supplied the document, because Origin only tells where the file was uploaded in LiveAccess, while [Provided By] tells the actual source of the document, such as Customer, TPS, Supplier, Consultant, Contractor, or Other.
b)          [Doc ID] should also apply to documents uploaded under Project and System. Please confirm whether there are any concerns with using one common running number sequence across Master, Project, and System documents.
c)          [Supporting Files/ Photo] All document records should support optional Supporting Files. The main uploaded document remains the Primary File, while photos, videos, markups, emails, or evidence files can be attached as supporting files under the same document/revision. This should be optional and shown as a secondary section so normal uploads remain simple
d)          [Visibility] 
Visibility controls who can see the document. Project access controls which project a client is allowed to enter. Both rules must pass.
Suggested structure:
Document Location                                Visibility                   Who Can See
Master Documents                                   Internal Only           TPS users only
Master Documents                                   Client Access          Logged-in / authorised clients
Master Documents                                   Public                        Anyone allowed to access public content
Project / System Documents                 Internal Only           TPS users only
Project / System Documents                 Client Access          Only client users assigned to that specific project
 
Key rules to add:
Project wall is mandatory
A client can only see documents from projects they are assigned to. They must never see another client’s project, even if the document is marked Client Access.
 
Internal Only always wins
If a document is Internal Only, the client cannot see it, even if it belongs to their project.
 
Master docs are different
Master docs marked Client Access or Public can be visible outside a specific project, because they are not project-confidential.
 
Search must follow the same rules
Normal search and AI/LLM search must only return documents the user is allowed to see.
 
Default visibility should be conservative
Project/System uploads should default to Internal Only, but anything sensitive should start as Internal Only. Only SuperAdmin can change documents to Client Access or Public.
 
Visibility should follow a simple hierarchy: Internal Only → Client Access → Public. Internal Only is TPS-only. Client Access means logged-in clients can see the document, but Project/System documents are still restricted by project involvement. Public is the least restricted and is available for all who can log into Live Access.
 
e)          For certificate-type documents, show  one optional field: [Expiry / Due Date]. This is used for reminder/alert purposes. If the certificate does not expire, the field can be left blank.

f)            Renaming from [Tags] to [Keywords]  - we are no longer treating them as a clean controlled taxonomy.
Search Keywords are intended for AI/search retrieval, not for formal classification or reporting. They do not need to be fully standardised. It is acceptable for users to enter practical site words, abbreviations, or equipment terms as they naturally use them, because LiveAccess will index these keywords together with the document content, summary, and linked records.
 
-               Still keep the current chips/pills design, but now  for keywords.
-               To have a place to add custom keyword. When the user types a custom keyword and presses Enter, it should become a pill/chip. Custom keywords become pills, but they do not need to be standardised or matched to a master tag list. Store them as entered.
-               For some content-rich document types, there is standard suggested keyword pills to display by default.. 

Workflow below:
1. Auto-selected suggested keywords (refer to excel)
Only 3-6 highly relevant keywords based on Document Type.
Example for Troubleshooting Guide (see excel sheet):
Root Cause; Corrective Action; Fault Finding; Service; Maintenance
2. Optional helping keywords  (refer to excel)
Show a small expandable list like:
+ Add equipment/topic keywords
When expanded, show broad chips:
Mixer; Tank; Pump; Valve; Valve Matrix; CIP; Utility; Mechanical; Electrical; Automation; Leakage; Vibration; Pressure; Flow; Temperature; Safety; Damage
User taps only what applies.
3. Custom keyword input
For specific words:
Cable Tray; 24VDC; Load Cell; Earthing
So the user flow is:
Suggested keywords:
[Root Cause] [Corrective Action] [Fault Finding]
 
+ Add equipment/topic keywords
[Mixer] [Tank] [Pump] [Valve] [Electrical] [Leakage] [Vibration] ...
 
Add custom keyword:
[ type here ]
 
This prevents irrelevant keywords from being added automatically, while still allowing users to quickly select common suggested keywords. Users can also remove any selected keyword by clicking the “x” on the keyword pill.
 
 
 
 
Since Controlled drawings doesn’t have the quick filter, we can also omit from here. User can filter based on the field “Scope”. Below the field “Source” is wrong. It should be “Origin” and must be hidden from customer.   

 
 
Other notes (Probably already understood and captured, but just in case )
 
1.           For Project/System uploads, the default project or system link is implied by Scope. Therefore display Linked To = - unless the user specifically links the document to equipment or spare parts.
 
2.           Important rule:
Origin tells where the document was uploaded.
Scope tells what the document is mainly about.
 
 
3.           For Documents, Origin has 3 : Project, System, Master
For Controlled drawings, Origin has 2: Project and System (There are no controlled drawings created in Master).
 
4.           For Documents, Scope has 5: Project, System, Equipment, Spare Part, General(this only for Master)
For Controlled drawings, Scope has 3: Project, System, Equipment
 
5.           For Master docs, make the rule explicit:
-               Equipment-scope master docs appear in projects/systems only when the matching supplier equipment ID is used.
-               Spare-part-scope master docs appear only when the matching spare part ID is used.
-               “General” docs do not automatically appear in project/system document registers unless manually linked or searched.
6.           Only equipment and spare parts that are already included in the relevant Project or System should appear as available options for linking. This prevents users from linking a document to items that are not part of that project/system context.
7.           Duplicate detection - LA should warn if a user uploads a document with the same supplier, supplier document ID, document name, or file name. Not block necessarily, just warn.
8.           For documents with Scope = Equipment or Scope = Spare Part, Supplier should be required. Once the user selects the supplier, the available Equipment ID / Spare Part ID list should be filtered to show only records from that supplier
 
 
