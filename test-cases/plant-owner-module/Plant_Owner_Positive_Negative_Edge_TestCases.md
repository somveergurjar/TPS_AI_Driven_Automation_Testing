# Plant Owners Module: Positive, Negative and Edge Test Cases

**User story:** `user-stories/Plant_Owner_Module_UserStory.md` (AC-01 to AC-40 and the Roles and Access table)
**Status:** written, not executed, not automated.

## Test data rules
- Super Admin unless the case names another role.
- Create own records named "Automation Testing <FunctionName>"; never change existing records.
- Project cases run on 2609-01 only (re-check before running).
- Clean up by revoke, suspend or Inactive. Delete only an empty organisation the test created.
- For blocked actions check both the screen and the API.
- Expected results marked **(confirm)** depend on an unconfirmed rule: record what happens, do not mark Pass or Fail.

---

# 1. Positive test cases

| ID | Priority | Test case | Steps | Expected result | AC |
|---|---|---|---|---|---|
| PO_POS_001 | P1 | List page loads | Open Plant Owners | Header, record count, Reset Filters, Export CSV, New Plant Owner | 01 |
| PO_POS_002 | P1 | List columns | Scroll across the list | All nine columns; View and Edit icons; status badges | 01 |
| PO_POS_003 | P1 | Filter by each column | Use each of the six filters in turn | Only matching rows; count matches | 02 |
| PO_POS_004 | P2 | Combined filters and reset | Apply two filters, then Reset Filters | Both apply; full list returns | 02 |
| PO_POS_005 | P1 | Export all | Click Export CSV | File downloads with all records and columns, no Actions | 37 |
| PO_POS_006 | P1 | Export filtered | Filter, then Export CSV | Only filtered records | 37 |
| PO_POS_007 | P1 | Open Add page | Click New Plant Owner | Both tabs, fields, defaults and three buttons | 04 |
| PO_POS_008 | P1 | Add with mandatory fields only | Fill Company Name, Industry, Product Type; save | Created with status ACTIVE; count increases | 07 |
| PO_POS_009 | P1 | Add with all fields | Fill both tabs; save | Every value shown in View | 07 |
| PO_POS_010 | P2 | Multiple product types | Select three types; save | All three saved | 07 |
| PO_POS_011 | P2 | Add a new industry | Type a new value and add it | Saved and selectable later | 04 |
| PO_POS_012 | P1 | Save & Add User | Fill form; click Save & Add User | Organisation saved; Add User opens with it locked | 07 |
| PO_POS_013 | P1 | View organisation | Click the eye icon | Name, status, four tabs; Overview values match | 09 |
| PO_POS_014 | P1 | Edit organisation | Click the pencil; change values on both tabs; save | Updated in View and list | 10 |
| PO_POS_015 | P1 | Users tab | Open Users | Only this organisation's users; count matches list | 11 |
| PO_POS_016 | P1 | Projects tab | Open Projects; click a project | Own projects only; project opens | 12 |
| PO_POS_017 | P1 | Audit tab | Create then edit; open Audit | Both entries with time, person, action and details | 34 |
| PO_POS_018 | P2 | Counts open tabs | Click Active Projects and Users counts | Matching tab opens | 38 |
| PO_POS_019 | P2 | Create project from organisation | Projects tab > Create Project | Plant Owner pre-filled and locked | 13 |
| PO_POS_020 | P1 | Add user from organisation | Users tab > Add User; save | User created; organisation locked | 14 |
| PO_POS_021 | P1 | Add user from Users page | Users > Plant Owners > Add User | Same result; visible in both places | 14 |
| PO_POS_022 | P1 | New account defaults | Open the new user | Invitation Pending, T2, no project access | 15 |
| PO_POS_023 | P1 | First login | Log in with the temporary password; set a new one | Login completes **(confirm password method)** | 15 |
| PO_POS_024 | P2 | Manage Account | Change name and contact; Save Changes | Saved and audited | 17 |
| PO_POS_025 | P1 | Suspend and reactivate | Suspend with reason; reactivate | Login blocked then restored; grants kept | 18 |
| PO_POS_026 | P2 | Map General User | Assign a test General User to the organisation | Same account moves; source unchanged | 19 |
| PO_POS_027 | P1 | Eligible users | Open project User Access | Owner's users listed as Not Granted | 20 |
| PO_POS_028 | P1 | Grant Commercial & Technical | Grant with today's date | Active, No expiry | 21, 24 |
| PO_POS_029 | P1 | Grant Technical Only | Grant with today's date | Active, No expiry | 21, 24 |
| PO_POS_030 | P1 | One record across screens | Grant on one screen; open the others | Same single record | 22 |
| PO_POS_031 | P2 | Different profile per project | Set different profiles on two sanctioned projects | Independent (blocked while only one project is allowed) | 23 |
| PO_POS_032 | P1 | Revoke | Revoke with a reason | Access ends immediately; audited | 25 |
| PO_POS_033 | P1 | C&T documents | Log in as C&T user; view and download | Allowed documents including commercial | 27 |
| PO_POS_034 | P1 | Technical Only documents | Log in as Technical Only; view and download | Technical documents open | 27 |
| PO_POS_035 | P1 | Drawings | Open a client-visible drawing | Opens | 28 |
| PO_POS_036 | P1 | Drawing approval | Give authority; approve a test drawing | Approval recorded | 29 |
| PO_POS_037 | P1 | Global Search with grant | Search project content | Granted content appears | 30 |
| PO_POS_038 | P1 | Reactivate organisation | Inactivate then reactivate own organisation | Only valid access resumes | 32 |
| PO_POS_039 | P1 | Approval email | Record a client decision | User with access gets an email, no in-app alert | 33 |
| PO_POS_040 | P1 | Engineer view | As Engineer open list, View and tabs | Visible, no change controls | Roles |
| PO_POS_041 | P1 | Engineer grants access | As Engineer grant and revoke an eligible user | Allowed and audited | Roles |

---

# 2. Negative test cases

| ID | Priority | Test case | Steps | Expected result | AC |
|---|---|---|---|---|---|
| PO_NEG_001 | P1 | Save empty form | Click Save Plant Owner | Three "is required." messages; nothing saved | 05 |
| PO_NEG_002 | P1 | Save & Add User empty | Click Save & Add User | Same messages; Add User does not open | 05 |
| PO_NEG_003 | P1 | Company Name missing | Fill the rest; save | "Company Name is required." | 05 |
| PO_NEG_004 | P1 | Industry missing | Fill the rest; save | "Industry / Sector is required." | 05 |
| PO_NEG_005 | P1 | Product Types missing | Fill the rest; save | "Product Types Manufactured is required." | 05 |
| PO_NEG_006 | P2 | Spaces only | Enter spaces in Company Name; save | Rejected as empty | 05 |
| PO_NEG_007 | P1 | Duplicate company name | Reuse own test name | Duplicate warning | 06 |
| PO_NEG_008 | P2 | Cancel Add | Fill form; Cancel | Nothing created | 07 |
| PO_NEG_009 | P2 | Clear mandatory field in Edit | Clear Company Name; save | Message; old value kept | 10 |
| PO_NEG_010 | P2 | Cancel Edit | Change values; Cancel | Old values kept | 10 |
| PO_NEG_011 | P2 | Filter with no match | Enter an unknown value | Empty state, no error | 02 |
| PO_NEG_012 | P1 | Delete organisation with history | Look for delete; try the API on own record | Not offered; API rejects | 03 |
| PO_NEG_013 | P1 | Add user with fields missing | Submit empty Add User | Message on each mandatory field | 14 |
| PO_NEG_014 | P2 | Invalid email format | Enter "abc@" | Rejected | 16 |
| PO_NEG_015 | P1 | Duplicate email | Use an existing test email | Rejected | 16 |
| PO_NEG_016 | P2 | Disabled account email | Use a disabled test email | "Open Account" message **(confirm Disable exists)** | 16 |
| PO_NEG_017 | P1 | Change email or organisation | Try in Manage Account and by API | Read-only; API rejects | 17 |
| PO_NEG_018 | P2 | Reuse temporary password | Set the same password as permanent | Rejected **(confirm)** | 15 |
| PO_NEG_019 | P1 | Suspended user login | Log in | Refused | 18 |
| PO_NEG_020 | P1 | Grant without project | Submit with no project | Blocked with message | 21 |
| PO_NEG_021 | P1 | Past start date | Enter yesterday | Rejected | 21 |
| PO_NEG_022 | P1 | Grant user of another owner | By API grant a non-eligible test user | Rejected | 20 |
| PO_NEG_023 | P1 | Revoke without reason | Confirm with empty reason | Blocked | 25 |
| PO_NEG_024 | P1 | Revoked user access | Open project, documents, drawings and file APIs | All denied | 25, 26 |
| PO_NEG_025 | P1 | Other owner's project | Request it by URL and API | Denied; nothing revealed | 26 |
| PO_NEG_026 | P1 | Technical Only opens commercial file | Request by id and path | Denied | 27 |
| PO_NEG_027 | P1 | Download check bypass | Use another project id, then backslashes in path | Denied | 27 |
| PO_NEG_028 | P1 | Hidden drawing | Open by URL | Refused | 28 |
| PO_NEG_029 | P1 | Approve without authority | Open awaiting drawing; try the API | No buttons; API rejects | 29 |
| PO_NEG_030 | P1 | Search without grant | Search for project content | Not returned | 30 |
| PO_NEG_031 | P1 | Plant Owner user opens admin pages | Open Plant Owners, Externals, Users, Audit Log and APIs | Blocked | 31 |
| PO_NEG_032 | P1 | Engineer add, edit, delete | Check screen; call APIs on own record | No controls; 403 | Roles |
| PO_NEG_033 | P1 | Engineer suspend | Try suspend or reactivate | Blocked | Roles |
| PO_NEG_034 | P1 | Engineer approval authority | Check grant forms and API | Not available | 29 |
| PO_NEG_035 | P1 | Client Admin | Try open, add/edit, suspend, grant | Blocked **(confirm)** | Roles |
| PO_NEG_036 | P1 | PD | Same four actions | Blocked **(confirm)** | Roles |
| PO_NEG_037 | P1 | External | Same four actions | Blocked; grant is a firm No, others **(confirm)** | Roles |
| PO_NEG_038 | P1 | Affiliate | Same four actions | Blocked; grant is a firm No, others **(confirm)** | Roles |
| PO_NEG_039 | P1 | Expert | Same four actions | Blocked **(confirm)** | Roles |
| PO_NEG_040 | P1 | Not logged in | Open the page and call APIs without token | Login redirect; 401 | 31 |
| PO_NEG_041 | P1 | Inactive organisation | Log in as its user | Blocked with the inactive message | 32 |
| PO_NEG_042 | P1 | Add or grant while Inactive | Try on screen and by API | Disabled; API rejects | 32 |
| PO_NEG_043 | P1 | Email without access | Record a decision for a revoked user | No email | 33 |
| PO_NEG_044 | P2 | Change audit entries | Look for edit/delete; try API | Not possible | 34 |

---

# 3. Edge test cases

| ID | Priority | Test case | Steps | Expected result | AC |
|---|---|---|---|---|---|
| PO_EDGE_001 | P2 | Very long company name | Save 150 and 500 characters | Saved or limited with a message; no server error; layout intact | 08 |
| PO_EDGE_002 | P2 | Special characters | Use `O'Brien & Sons, "Ltd"`, accents, emoji | Shown exactly | 08 |
| PO_EDGE_003 | P1 | Script and SQL text | Enter `<script>` and `' OR 1=1 --` in fields and filters | Treated as text; nothing runs | 08 |
| PO_EDGE_004 | P2 | Leading and trailing spaces, other case | Save a duplicate with spaces or lower case | Treated as duplicate | 06 |
| PO_EDGE_005 | P2 | Edit mid-text | Type in the middle of a name or address | Cursor stays | 08 |
| PO_EDGE_006 | P2 | All product types | Select every type | Saved; shortened cleanly in list | 07, 39 |
| PO_EDGE_007 | P2 | Switch tabs before saving | Fill both tabs and switch repeatedly | Data kept | 07 |
| PO_EDGE_008 | P1 | Double-click save | Double-click each save button | One record | 40 |
| PO_EDGE_009 | P2 | Refresh or browser Back mid-form | Leave a part-filled form | Nothing saved | 40 |
| PO_EDGE_010 | P2 | Two sessions edit one record | Save different values from each | No corruption; result is clear to the user | 10 |
| PO_EDGE_011 | P2 | Network failure on save | Go offline and save | Error shown; data kept; no partial record | 40 |
| PO_EDGE_012 | P2 | Empty organisation | View a new organisation's tabs | Empty states; counts 0 | 11, 12, 38 |
| PO_EDGE_013 | P3 | Active Projects with none | Compare list and Overview | Same value (list shows 0, Overview showed "-") | 38 |
| PO_EDGE_014 | P2 | Empty optional fields | View a record with no address | "-" shown | 09 |
| PO_EDGE_015 | P3 | Long list scrolling | Scroll both ways; reach the last record | Headers aligned; all records reachable | 39 |
| PO_EDGE_016 | P2 | Export special characters | Export names with commas, quotes, accents | Columns and characters intact | 37 |
| PO_EDGE_017 | P3 | Export with no results | Filter to nothing; export | Header-only file or a message | 37 |
| PO_EDGE_018 | P2 | Export formula text | Export a name starting with `=` | Not run as a formula when opened | 37 |
| PO_EDGE_019 | P3 | Filter then navigate back | Filter, open a record, go back | Behaviour is consistent; count matches rows | 02 |
| PO_EDGE_020 | P2 | Future start date | Grant starting tomorrow | Scheduled; no access today | 25 |
| PO_EDGE_021 | P2 | Grant while Invitation Pending | Grant before first login | Allowed; content only after login **(confirm)** | 21 |
| PO_EDGE_022 | P2 | Revoke then grant again | Revoke, re-grant | One record; history kept | 22, 25 |
| PO_EDGE_023 | P1 | Revoke during open session | Revoke while the user is viewing | Next request denied | 25 |
| PO_EDGE_024 | P1 | Inactivate during open session | Inactivate while the user is logged in | Session ends | 32 |
| PO_EDGE_025 | P2 | Cancel inactivation | Open impact review; Cancel | Nothing changes | 32 |
| PO_EDGE_026 | P2 | Reactivate with mixed users | Active, suspended and scheduled users | Only valid access resumes | 32 |
| PO_EDGE_027 | P2 | Closed project | Close a project created for this test, with approval | Plant Owner access stays | 24 |
| PO_EDGE_028 | P2 | Edit project of inactive owner | Open Edit Project | Owner still selected | 32 |
| PO_EDGE_029 | P2 | Date format | Check list, Audit and popups | One format; GMT+8 | 35 |
| PO_EDGE_030 | P2 | Persistence | Refresh, log out and in | Data unchanged | 36 |
| PO_EDGE_031 | P3 | Browsers and screen size | Firefox and 1366x768 | Usable, no overlap | 39 |
