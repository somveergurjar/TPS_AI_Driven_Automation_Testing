# Point 151: access matrix for controlled drawings

Client comment: "Testing the access matrix for controlled drawings and the below has not yet been updated."
Test project: 2609-01 (project id 43), dev.liveaccess.ai. Status: **in progress, round 1 (15 Oct 2026)**.

## 1. The matrix as the client gave it

In the app, the client's "Category" is the drawing **Type** and the client's "Primary Document Type" is the drawing **Category**.
X = eligible (an X is not a grant and not a release). Blank = no default access.

| # | Type (client: Category) | Category (client: Primary Doc Type) | PO C&T / EPC | PO Tech Only | Automation | Installation | Workshop | TPS Affiliates | In 2609-01 now |
|---|---|---|---|---|---|---|---|---|---|
| 1 | P&ID | Process | X | X | X | X | | X | 17 drawings |
| 2 | P&ID | Utility | X | X | X | X | | X | 13 |
| 3 | P&ID | Pneumatic | X | X | X | X | | X | none |
| 4 | P&ID | CIP | X | X | (blank, to confirm) | X | | X | none |
| 5 | Layout | General | X | X | X | X | X | X | 98 |
| 6 | Layout | Process | X | X | X | X | X | X | 2 |
| 7 | Layout | Utility | X | X | X | X | | X | none |
| 8 | Layout | CIP | X | X | X | X | | X | none |
| 9 | Layout | Electrical | X | X | X | X | | X | none |
| 10 | Layout | Piping | X | X | | X | | X | none |
| 11 | Layout | Foundation / Openings | X | X | | X | | X | none |
| 12 | Component GA/3D | Equipment | X | X | X | X | X | X | 31 |
| 13 | Electrical | Electrical | X | X | X | X | | X | none |

The Global Agents, Partners, Experts and TPS Nominee columns are not transcribed yet (the TPS Nominee column is greyed in the client's file). Re-read them from the PDF before testing those roles. The Automation marks on rows 3 and 4 are hard to read in the screenshot.

## 2. Logins we hold

| Login (.env) | Who it is | Matrix column | Can be tested now? |
|---|---|---|---|
| USER_EMAIL | SG_USER_ADMIN, Super Admin | not in matrix (global) | reference list only |
| ENGINEER_EMAIL | VOLVO USER'S, TPS Engineer | not in matrix (global) | not needed |
| AFFILIATE_EMAIL | JIMMY ANDERSON, TPS Affiliate | TPS Affiliates | **Yes** (already has 2609-01) |
| CLIENT_ADMIN_EMAIL | UAT NAMETEST, Client, profile Commercial & Technical | PO Commercial & Technical | **Yes** after a temporary grant (resting state REVOKED) |
| PO_TECH_EMAIL | QA PO TECHNICAL ONLY. Was an unlinked General User; **assigned to plant owner ROGGER CLIFF** (Users → General Users → Assign to Organisation) and given **Technical Only** access to 2609-01 on 15 Oct 2026 (ACTIVE) | PO Technical Only | **Yes** |
| EXTERNAL_EMAIL | ACCESS RENEWALS, External, organisation **EXTERNAL AMAZON**, role **Automation**. Organisation added to 2609-01 (Edit Project → Externals) and the user given access on 15 Oct 2026 (ACTIVE) | Automation | **Yes** |
| none | Installation, Workshop, Global Agents, Partners, Experts | | **No logins yet** (activation mails to 10minutemail never arrived) |

## 3. Round 1 results

Method: log in as the role, read the project's drawing list (`GET /api/controlled-drawings?projectId=43`, same list the Drawings tab uses), group by Type / Category, and compare with the Super Admin list (161 drawings).

| Role | Visible | By Type / Category | Matrix says | Result |
|---|---|---|---|---|
| Super Admin (reference) | 161 | Component GA/3D / Equipment 31, Layout / General 98, Layout / Process 2, P&ID / Process 17, P&ID / Utility 13 | | |
| TPS Affiliate | 161 of 161 | same as Super Admin | X on all 13 rows | **Matches** for the 5 types that exist |
| PO Commercial & Technical | 66 of 161 | Equipment 17/31, General 32/98, Layout-Process 2/2, P&ID-Process 12/17, P&ID-Utility 3/13 | X on all 13 rows | **No type is blocked** (matches). The missing 95 are hidden by release/approval state, not by type. Opening a hidden drawing directly returns 403 (good). |
| PO Technical Only | 66 of 161 | same as PO C&T | X on all 13 rows | **Matches** (no type blocked); hidden drawing detail returns 403 |
| Automation (EXTERNAL AMAZON) | 66 of 161 | same as PO C&T | X on rows 1 to 3, 5 to 9, 12, 13 (all 5 types in 2609-01 are X) | **Matches** for the 5 types that exist; blank cells (Piping, Foundation) not testable yet |

Key finding: all three non-TPS roles see the identical 66 drawings. What separates visible from hidden is **Client Approval Required**: 62 of 62 drawings with it set to Yes are visible, and only 4 of 99 with it set to No. Drawing type or category plays no part for these roles yet, so the blank cells of the matrix are not proven to be enforced. Workshop (blank for P&ID, which has 15 client-visible drawings) is the cleanest test of this.

Notes on the 66 vs 161
- The client list shows only drawings that are past TPS review or released in some way: Active/Approved, Draft + TPS Approved (awaiting, recalled, rejected), and some Draft/Reserved + Pending TPS + Locked.
- It hides 17 Active/Approved (client NotRequired), 24 Draft/Pending/Locked and 52 Reserved/Pending/Locked, plus 2 Reserved/Awaiting.
- Visible versus hidden is explained by Client Approval Required, see above.
## 4. What is not covered yet

- Rows 3, 4, 7 to 11 and 13 have no drawings in 2609-01. Testing them needs new test drawings of those types (Add Drawing on 2609-01), which I have not created.
- Blank cells (the real negative tests) exist for Workshop (blank for all P&ID rows) and for Automation on Layout / Piping and Layout / Foundation. Workshop has no usable login (ZZ P151 WORKSHOP users are still INVITE PENDING). Automation blanks need drawings of those types with Client Approval Required = Yes; the Add Drawing form only offers Type and Category, so how that flag is set is still to be found.
- Needed: a Workshop login (or its activation link), and Installation and the other external roles for the remaining columns.

Test state left on dev: QA PO TECHNICAL ONLY linked to ROGGER CLIFF with ACTIVE Technical Only access on 2609-01; EXTERNAL AMAZON linked to 2609-01 with ACCESS RENEWALS ACTIVE (expires 15 Apr 28); UAT NAMETEST (PO C&T) REVOKED.
Scripts: `tests/zz-point151-roles.spec.ts`, `zz-point151-drawings.spec.ts`, `zz-point151-api.spec.ts`, `zz-point151-diff.spec.ts`, `zz-point151-grant.spec.ts` (grant or revoke 2609-01 access), `zz-point151-whois.spec.ts`.

## 5. Round 2 (15 Oct 2026): role users created by the client

Logins added to `.env` (WORKSHOP_*, GLOBAL_AGENT_*, PARTNER_*, EXPERT_*). Note: the Workshop address given was +1001 (MICKEAL CLERK, org SG AUTOMATION TEST WORKSHOP, INVITE PENDING, 0 projects, cannot sign in). The Workshop user actually active on 2609-01 is **+1091** (MICHEAL JOHNSON, org SG AUTOMATION TEST WORKSHOP-1), so `.env` uses +1091.

| Matrix column | Login | Visible | By Type / Category | Matrix says for the 5 types in 2609-01 | Result |
|---|---|---|---|---|---|
| Workshop | MICHEAL JOHNSON (+1091) | **51 of 161** | Equipment 17, Layout General 32, Layout Process 2, **P&ID 0** | X only on Layout General, Layout Process, Component GA/3D Equipment; blank for P&ID | **PASS**: all 15 client-visible P&ID drawings are hidden (list and Drawings tab show 0 P&ID rows); opening one directly returns 403. Other visible drawings open (200). |
| Global Agents | GEORGE KALLIS (+1101) | 66 | same as PO C&T | X on all | **PASS** |
| Partners | MICHEAL BRACEBELL (+20111) | 66 | same as PO C&T | X on all | **PASS** |
| Experts | EXPERT USER-SG (+560, org PARTNER'S SG TESTING, role Partners) | 66 | same as PO C&T | X on all | **PASS** (whether the Expert add-on flag is set on this user is not shown in the UI) |

Observation (not a matrix failure): for every role, 20 drawings in Draft or Reserved + Pending TPS + Locked state appear in the list but return 403 when opened (client sees a row it cannot open). Drawings that are Draft/Approved (awaiting, recalled, rejected), Active and Superseded all open.

### Status by matrix column after round 2

| Column | Status |
|---|---|
| Plant Owner C&T | Tested, PASS |
| Plant Owner Technical Only | Tested, PASS |
| Automation | Tested, PASS for the 5 existing types; blank cells (Piping, Foundation, maybe P&ID CIP) untested, no such drawings |
| Installation | **Pending**: no login yet (orgs FLIPKART and AUTOMATION TESTING AM7 ROLE are linked to 2609-01) |
| EPC (shares column 1) | **Pending**: no login yet (org AUTOMATION TESTING EXTERNAL CRUD linked) |
| Workshop | Tested, PASS (the key negative test) |
| TPS Affiliates | Tested, PASS |
| TPS Nominee | **Not tested**: signs in on mobile only; org TPS Trusted Partner Network is linked, one active user (PROSPECT USER) |
| Global Agents | Tested, PASS |
| Partners | Tested, PASS |
| Experts | Tested, PASS |
| Rows with no drawings in 2609-01 (Pneumatic, CIP, Layout Utility/CIP/Electrical/Piping/Foundation, Electrical) | **Pending**: need test drawings of those types |

Scripts: `zz-point151-workshop.spec.ts` (Workshop vs P&ID), `zz-point151-diff.spec.ts` and `zz-point151-api.spec.ts` (run with `P151_WHO=<ROLE>`), `zz-point151-ualist.spec.ts` (project user access list), `zz-point151-projext.spec.ts` (project externals).

## 6. Round 3 (15 Oct 2026): negative and edge cases

Main negative role: Workshop (blank for all P&ID rows). Controls: Plant Owner Technical Only (X everywhere) and Super Admin.

| # | Case | Expected | Actual | Result |
|---|---|---|---|---|
| N1 | No token, or a made-up token, on drawing list and detail | 401 | 401 | PASS |
| N2 | Workshop opens detail of each of the 161 drawings | All 30 P&ID refused | 30 of 30 P&ID = 403 (including P&ID not visible to anyone else); 39 non-P&ID = 200; 92 non-P&ID that are pending/locked = 403 | PASS |
| N3 | Workshop widens the list with query parameters (`drawingType=P&ID`, `type`, `category=Process`, `pageSize=500`, `search`, `includeAll`) | still no P&ID | 51 drawings, 0 P&ID every time | PASS |
| N4 | Workshop reads the approval register | no P&ID rows | 14 rows, 0 P&ID mentions (PO Tech 17 rows with 3, Super 115 with 20) | PASS |
| N5 | Workshop calls the sub-routes of a P&ID (`revision/{id}/approval-evidence`, `supporting-files`) | refused or no data | 200 with an empty list for every hidden drawing; real items only for drawings it can see | PASS (no data leak) but inconsistent with the detail route (see D5) |
| N6 | Workshop Drawings tab | no P&ID anywhere | 51 rows, 0 P&ID, Type filter offers only Component GA/3D and Layout, filter "2609-01-P" gives "No item found", no Add Drawing button, Approvals tab 14 rows and no P&ID | PASS |
| N7 | Workshop opens P&ID deep links (`/projects/drawing?id=406` and `449`) | blocked with a message | "This drawing isn't available to your account. Drawings in this category aren't included in your account's access." | PASS |
| N8 | Add Drawing button by role | only roles allowed to create | Super Admin only (Affiliate, Plant Owner, all externals: none) | PASS |
| N9 | Global Search for a drawing number | no leak | Global Search only searches documents; it finds no drawings even for Super Admin | n/a |
| N10 | Revoke Workshop, then re-grant | revoked = nothing; re-grant restores | revoked: list empty, detail 403; re-granted: 50 on first page, Component GA/3D and Layout only | PASS |
| N11 | Revoke Plant Owner users (Commercial & Technical, Technical Only) | nothing | **list 200 with drawings including P&ID, detail 200, approval register 200** | **FAIL (D1)** |
| N12 | Write attempt `POST /api/controlled-drawings` with an empty body | 403 for non-creators | 405 for every role including Super Admin (wrong path), so inconclusive | NOT TESTED |

### Defects and observations
- **D1 (High): a revoked Plant Owner still reads the project's drawings.** UAT NAMETEST (Commercial & Technical) and QA PO TECHNICAL ONLY, both REVOKED on 2609-01 in the admin screen and signed in again fresh, still get 200 on the drawing list (including P&ID), drawing detail, approval register, project record and project documents. A revoked External (Workshop) gets an empty drawing list and a 403 on detail, so revocation works for externals but not for Plant Owners. Same family as PS-01.
- **D2 (Medium):** for a revoked External the project (`projects/43`) and project documents (`project-documents/43`) endpoints still return 200 (drawings are blocked, documents and project data are not).
- **D3 (Low):** opening `/projects/drawing?id=99999999` shows an empty drawing page ("No files uploaded yet") instead of a not-found message.
- **D4 (Info):** a hidden drawing returns 403 and a non-existent one 404, so the existence of a drawing can be guessed.
- **D5 (Info):** sub-routes return 200 with an empty list for hidden drawings instead of 403.
- **D6 (Info):** 20 Draft or Reserved drawings pending TPS review are listed but cannot be opened (403).
- **D7 (Not investigated):** project-level Add Drawing (Layout / Piping and Layout / General) showed "Failed to create drawing. Please try again." in the modal; the cause was not found, so no Piping or Foundation drawing was created.

### Still not covered
Automation blank cells (Layout / Piping and Foundation) because no such drawing could be created; the 8 matrix rows without drawings; Installation, EPC and TPS Nominee roles; expired (not revoked) access; approve/release/upload actions per role; access to other projects.
Scripts: `zz-point151-negative-api.spec.ts`, `zz-point151-negative-ui.spec.ts`, `zz-point151-leak.spec.ts`, `zz-point151-role-ui.spec.ts`, `zz-point151-revoked.spec.ts`, `zz-point151-gsearch.spec.ts`, `zz-point151-create-blank-types.spec.ts`, `zz-point151-discover.spec.ts`.
Test state at the end: Workshop ACTIVE, PO Technical Only ACTIVE, Automation ACTIVE, UAT NAMETEST REVOKED. No test drawings were created.

TPS Nominee: **out of scope for point 151** per the user (signs in on mobile only); not counted as pending.

## 7. Round 4 (16 Oct 2026): EPC and Installation

Logins added to `.env` (EPC_*, INSTALLATION_*).

| Matrix column | Login | Result |
|---|---|---|
| EPC (shares column 1 with Plant Owner Commercial & Technical) | john doe (ronuhikauto-9723@yopmail.com), org **xavier coney** | Org xavier coney was not on the project: it was added under Edit Project → Externals (role EPC) and john doe was granted access (ACTIVE). Sees **66 of 161**, same types as Plant Owner (P&ID, Layout, Component GA/3D), no drawing outside the Super Admin list; hidden drawing detail 403. **PASS** |
| Installation | JAMES BOND (+12345), org FLIPKART (already linked) | Account is ACTIVE and was granted access to 2609-01 (ACTIVE), but sign-in returns "Invalid email or password" with the common password, so the drawing check **could not run**. Needs the correct password or a reset. |

Test state added: xavier coney linked to 2609-01; john doe and JAMES BOND ACTIVE on 2609-01.

## 8. Round 5 (16 Oct 2026): Installation

JAMES BOND (+12345) could not sign in, so the client supplied a new Installation user: **VOLVO SPHERE** (mittuquezeha-4194@yopmail.com, org FLIPKART, already linked to 2609-01, ACTIVE access). `.env` INSTALLATION_EMAIL now points to this user.

| Matrix column | Login | Result |
|---|---|---|
| Installation | VOLVO SPHERE | Sees **66 of 161**, same split as Plant Owner (P&ID 15, Layout 34, Component GA/3D 17), nothing outside the Super Admin list, hidden drawing detail 403. **PASS** (X on every row) |

All tested roles now match the matrix (10 of 10; TPS Nominee out of scope). Open: Automation blank cells, the 8 rows without drawings, BUG-151-01 to 04.

## 9. Round 6 (16 Oct 2026): Installation role in depth (screens and API)

Matrix (client's clearer image, 16 Oct): Installation has an X on all 13 rows. Login VOLVO SPHERE (FLIPKART). Report: https://claude.ai/artifact/8iLnCum6tyJXoo32LeZcga

- Positive 12 of 12 pass: sign-in and menu, project list (1 project), 66 drawings on screen and in the API, all 5 existing types visible, Type filter, search (any letter case), one drawing of each of the 5 rows opens with the right number, type and category and its Issue PDF previews (200), Share link pinned to the revision, Download saves the file, Approvals tab 17 rows, Documents tab 2 rows.
- Negative 13 of 14 pass, 1 not verified: no Add Drawing, Edit Project or Internal Details; 11 admin pages by address return to Projects; users, externals, clients, global search settings return 403; 95 hidden drawings return 403 on detail and never 200 on Issue PDF preview or download; hidden drawing link says "This drawing isn't available yet"; 18 locked rows greyed, not clickable, tooltip; 401 for no, garbage or edited token; revoke leaves no project and the drawing link says "You don't have access to this drawing", re-grant restores access; other projects' drawing lists empty. Create, edit and delete routes could not be reached (guessed routes return 405 for every role).
- Edge: BUG-151-04 confirmed (non-existent or non-numeric drawing id opens an empty page). **New BUG-151-05 (Medium):** `GET /api/projects/{id}` and `projects/{id}/overview-counts` return 200 with the full project record for projects the user has no access to (projects 1 and 2), the same size Super Admin gets. BUG-151-02 confirmed for Installation (project and project documents stay 200 after revoke).
- Matrix reading from the new image: Automation is blank on P&ID CIP, Layout Piping and Layout Foundation / Openings; Global Agents, Partners and Experts appear to have no X on the last row (Electrical / Electrical). Not testable now (no such drawings).

Scripts: `zz-point151-installation-ui.spec.ts`, `-neg.spec.ts`, `-locked.spec.ts`, `-pertype.spec.ts`, `-projects.spec.ts`, `-revoked-ui.spec.ts`.

## 10. Retest 2026-10-22: BUG-151-01 to 05 after the dev fix

Method: each user signed in fresh; revoked state set in Edit Project, User Access (VOLVO SPHERE and QA PO TECHNICAL ONLY revoked for the test and re-granted; UAT NAMETEST was already REVOKED). API status and body size reported separately from the screen.

| Bug | Verdict | API | UI |
|---|---|---|---|
| BUG-151-01 revoked Plant Owner reads drawings | **NOT FIXED** (partly improved) | UAT NAMETEST (C&T) and QA PO TECHNICAL ONLY, both REVOKED: drawing list **200 with 50 items incl. P&ID**, approval register **200 (2,536 bytes)**, project record 200, all-documents list 200 (42 KB), project-documents list empty (2 bytes). Improved: drawing detail, P&ID detail and issue-PDF preview now 403 (before: 200) | Revoked Technical Only user sees "No projects found" and "You don't have access to this drawing" |
| BUG-151-02 revoked External still gets project and documents | **FIXED** | VOLVO SPHERE (Installation) REVOKED: `projects/43`, `overview-counts`, `project-documents/43`, `all-documents` all 403, drawing list empty, approval register empty | "No projects found", drawing link "You don't have access to this drawing" |
| BUG-151-03 project-level Add Drawing fails | **NOT FIXED for Layout; P&ID works** | `POST controlled-drawings/project/43` Layout/General, Piping, Foundation / Openings: **409** "Violation of UNIQUE KEY constraint UX_ControlledDrawing_ProjectDrawingNo ... duplicate key (43, 2609-01-LA00)". P&ID/CIP: 200, created 2609-01-CIP01 (id 491) | Modal shows the raw SQL error and the auto-assigned number preview already reads 2609-01-LA00. Cause: the LA sequence wrapped past LA99. Raw database text is shown to the user |
| BUG-151-04 non-existent drawing id opens empty page | **FIXED for a missing id; non-numeric id still empty** | n/a | `/projects/drawing?id=99999999`: "This drawing could not be found". `?id=abc`: still an empty drawing shell (— values, AWAITING FILE) |
| BUG-151-05 `projects/{id}` readable without access | **FIXED** | Installation (VOLVO SPHERE): projects 1, 2, 3, 4, 5, 10, 20, 42, 44 and 999999: record and overview-counts both 403 (Super Admin gets 200). Own project 43 still 200 | n/a |

Open: BUG-151-01 and 03 go back to the developers. Test state: VOLVO SPHERE and QA PO TECHNICAL ONLY ACTIVE, UAT NAMETEST REVOKED; test drawing 2609-01-CIP01 (title P151 RETEST CIP 271338) added. Scripts: `zz-point151-retest-api.spec.ts`, `-retest-ui.spec.ts`, `-retest-access.spec.ts`, `-retest-adddrawing.spec.ts`, `-retest-state.spec.ts`.
