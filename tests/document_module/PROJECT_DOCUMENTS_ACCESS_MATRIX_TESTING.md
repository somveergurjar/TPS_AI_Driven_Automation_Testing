# Project Documents access matrix, dev.liveaccess.ai, project 2609-01 (19 Oct 2026)

Matrix source: client sheet rows 2 to 27 (screenshots in 2 rounds). Round 1 = rows 2 to 14 ("Project Upload only"), round 2 = rows 15 to 27 ("All upload locations: Master, Project, System"). Rows 2 and 3 of the app are one sheet row (URS / RFQ), so 26 sheet rows = 27 document types. Greyed TPS Nominee column (mobile only) is not tested.

"Access" = document listed (`GET /api/projects/43/all-documents` and the Project Documents tab) and Preview / Download (`GET /api/project-documents/43/preview|download`) return 200. Blank cell = not listed and Preview / Download return 403.

## Test data on dev
27 project-level documents "QA MATRIX <type>" (PD00064 to PD00090), Authorized Access, Provided By TPS, project 2609-01. Kept for retests.

## Matrix as transcribed (X = access)
| Sheet row | Document type | PO C&T / EPC | PO Tech | Automation | Installation | Workshop | Affiliates | Global Agents / Partners / Experts |
|---|---|---|---|---|---|---|---|---|
| 2 | User Requirement Specification, Request for Quotation | X | | X | X | | | |
| 3, 4 | Commercial Contract, Commercial Quotation | X | | | | | | |
| 5 | Site Requirement / Project Standard | X | X | X | X | | X | |
| 6 | Utility Information | X | X | X | X | | X | X |
| 7 to 9 | Correspondence, Project Schedule, Planning / Activity | X | X | X | X | | X | |
| 10 | Progress Report | X | X | X | X | | X | X |
| 11 to 14 | Meeting Minutes, Action List, Change Request, Risk Assessment | X | X | X | X | | X | |
| 15, 16, 17 | P&ID / Process, Flowsheet, Utility / CIP / Pneumatic | X | X | X | X | X | X | X |
| 18 | Layout / GA | X | X | X | X | | X | X |
| 19 | Piping / Isometric | X | X | | X | | X | |
| 20 | Equipment / Component | X | X | X | X | X | X | X |
| 21 | Electrical | X | X | X | X | | X | |
| 22 | Civil / Foundation / Openings | X | X | | X | | X | |
| 23 | Equipment 3D Model | X | X | | X | X | X | X |
| 24 | TPS FAT / Acceptance Test Protocol | X | X | | | X | | X |
| 25 | Manufacturing Inspection Protocol / ITP | X | X | | X | X | | X |
| 26 | Workshop FAT Report | X | X | | X | X | | |
| 27 | Test & Inspection Records | (row is empty in the sheet) | | | | | | |

## Results (list, UI list, Preview, Download, all 27 documents per role)
| Role (login) | Rows 2 to 26 | Row 27 (empty in sheet) | Result |
|---|---|---|---|
| PO Commercial & Technical (UAT NAMETEST, temporary grant) | 26 of 26 match | visible | **PASS** |
| EPC (john doe) | 26 of 26 | visible | **PASS** |
| PO Technical Only | 26 of 26 | visible | **PASS** |
| Automation (ACCESS RENEWALS) | 26 of 26 | hidden | **PASS** |
| Installation (VOLVO SPHERE) | 26 of 26 | visible | **PASS** |
| Workshop (MICHEAL JOHNSON) | 26 of 26 | visible | **PASS** |
| Global Agents (GEORGE KALLIS) | 26 of 26 | hidden | **PASS** |
| Partners (MICHEAL BRACEBELL) | 26 of 26 | hidden | **PASS** |
| Experts (EXPERT USER-SG) | 26 of 26 | hidden | **PASS** |
| **TPS Affiliates (JIMMY ANDERSON)** | **19 of 26**; sees all 27 | visible | **FAIL** |
| Super Admin (reference) | all | visible | PASS |

The UI list (All and Project filters) matches the API for every role in round 1; round 2 was checked on the API and listing only.

## Defects / open points
- **PD-AM-01 (Medium) NOT FIXED / client to confirm:** TPS Affiliates see, preview and download 7 document types their matrix cells leave blank: rows 2 (URS, RFQ), 3, 4 (commercial) and 24, 25, 26 (TPS FAT, ITP, Workshop FAT Report), plus row 27 which is empty in the sheet. Affiliates currently see every project document. Either the app ignores the matrix for Affiliates or the cells are wrong.
- **PD-AM-02 (High) NOT FIXED, same family as PS-01 / BUG-151-02:** a REVOKED PO C&T user (UAT NAMETEST) still lists and downloads 23 of 27 project documents with 200 (everything except the 4 commercial ones).
- **Row 27 (Test & Inspection Records) is empty in the sheet.** Observed: visible to PO C&T, EPC, PO Tech, Installation, Workshop, Affiliates; hidden from Automation, Global Agents, Partners, Experts. Client must fill the row before this can pass or fail.

## Not covered, and why
- **System-level upload (round 2 says "all upload locations"):** project 2609-01 is In Execution, so Upload Document is not offered on a system's Documents tab (documents frozen, BR-28). Changing the project stage would disturb other tests, so system-level visibility per type is untested. Needs a project in Quotation stage, or your OK to use one.
- **Master-level documents:** only Super Admin has the Master "Document" menu; all other roles have only Global Search and Projects, so there is nothing to test for them. Global Search returned no documents even for Super Admin.
- TPS Nominee, expired (not revoked) access, upload / delete rights per role (Affiliate shows Upload Document and Delete, others do not), Internal Only visibility per role, other projects.

## State left on dev
UAT NAMETEST REVOKED. 27 QA MATRIX documents on 2609-01. Scripts: `matrix_scripts/` (`node matrix.js [ROLES]`, `node ui.js`, `node upload.js new`).

---

# Round 3: sheet rows 28 to 42 plus negative and boundary cases (19 Oct 2026)

Rows 28 to 42 transcribed from the client sheet (all "All upload locations"). 15 more documents uploaded (PD00091 to PD00105 plus one Internal Only visibility document PD00106 "QA MATRIX INTERNAL ONLY PROGRESS REPORT"). Photo / Video needs a Remarks / Summary and an image file. Now 42 documents x 10 roles x (list, Preview, Download) were checked.

## Matrix rows 28 to 42 as transcribed (X = access)
| Row | Document type | PO C&T / EPC | PO Tech | Automation | Installation | Workshop | Affiliates | Global Agents / Partners / Experts |
|---|---|---|---|---|---|---|---|---|
| 28 to 32 | Fabrication Drawing / 3D Model, Marked-Up / As-Built Drawing, Welding Qualification Records, Material Traceability Records, Calibration Certificate (Workshop / Fabrication) | X | X | | X | X | | |
| 33, 34 | Deviation / NCR Register, Fabrication / As-Built Dossier | X | X | | | X | | |
| 35 | SAT Report | X | X | | X | | | X |
| 36, 37 | Commissioning Report, Punch List | X | X | X | X | | | X |
| 38 | As-Built Plant Dossier | X | X | | X | | | X |
| 39 | Packing List | X | X | | X | X | | |
| 40 | Commercial Invoice | X | | | | X | | |
| 41 | Certificate of Origin | X | X | | | | | |
| 42 | Photo / Video | X | X | X | X | | X | X |

TPS Nominee (greyed) ignored as before. Rows 27 (empty) unchanged.

## Results rows 2 to 42 (list, Preview, Download)
| Role | Result | Detail |
|---|---|---|
| PO C&T (UAT NAMETEST, granted), EPC | **PASS** | Sees all rows with an X (all 40 rows tested); row 27 visible (empty in sheet) |
| PO Technical Only | **PASS** | 35 of 35, nothing from rows 2 to 4, 40 |
| Automation | **PASS** | 21 of 21 |
| Installation | **PASS** | 34 of 34 |
| Workshop | **PASS** | 17 of 17 |
| Global Agents, Partners, Experts | **PASS** | 15 of 15 each |
| **TPS Affiliates** | **FAIL** | Sees all 42 documents; the matrix allows 20 (rows 5 to 23 and 42). 22 document types are visible that should be hidden |

## Test case catalogue (every role, every round)
| Code | Case | Type |
|---|---|---|
| M-n | Document type n listed in the UI and list API only for roles with X; Preview and Download 200 for X and 403 for blank | Positive and negative |
| EC-P1/P2 | Allowed document downloads a non-empty file; Preview 200 | Positive |
| EC-N1 to N3 | No token / invalid token on download and list = 401 | Negative |
| EC-N5, N6 | Direct Download / Preview of a hidden document = 403 | Negative |
| EC-N7, N8 | Hidden filePath with an allowed or made-up documentName = 403 | Negative |
| EC-N9 | Path traversal (`..`) from an allowed folder to a hidden file = blocked | Negative |
| EC-N10, N11 | Hidden path in upper case / double URL-encoded not served | Negative |
| EC-N13, N14 | Hidden document absent from the list API and from list query parameters | Negative |
| EC-N4, B1, B2 | Wrong, non-existent and non-numeric project id in the URL | Boundary |
| EC-B3 to B8 | Missing, empty and oversized parameters, non-existent file, other project's path | Boundary |
| EC-B9, B10 | Exact visible count equals the matrix; paging parameters do not widen access | Boundary |
| EC-V1, V2 | Internal Only document hidden from list and Download = 403 | Negative |
| UI-1 | Name filter with a hidden document name returns 0 rows; allowed name returns the row | Negative / positive |
| UI-2 | Download ZIP offered only to TPS roles (Affiliate, Super Admin); never to client or external roles | Negative |
| Probe | Variants of the hidden path: project id 1 and 999999, backslashes, leading slash, ./ segment, trailing space, skipAudit, missing documentName | Negative |

## Results of the negative and boundary cases
- **PASS for every role:** EC-N1 to N3 (401), N7, N8 (not for roles where the chosen "hidden" document is row 27), N9 (traversal blocked), N13, N14, B2 to B5, B10, V1 and V2 for all roles except Affiliate, UI-1 for all roles except Affiliate, UI-2.
- **FAIL, new defects below:** EC-N4 and EC-B1 (project id), EC-N11 behaviour, EC-B6/B7/B8 (no file-existence or project check), and the backslash and leading-slash variants.
- For PO C&T, EPC and the other roles the "hidden document" in EC-N5 to N14 / EC-B9 was Test & Inspection Records (row 27, empty in the sheet), which the app shows them; those lines are noise from the empty row, not defects.

## New defects (round 3)
- **PD-AM-03 (Critical, security):** the role and matrix check is skipped when the project id in the URL is not the document's project. `GET /api/project-documents/1/download?filePath=<hidden path>&documentName=…` (also `/999999/`) returns 200 and a signed URL, and the blob downloads (PDF, 462045 bytes). `/api/project-documents/1/preview?…` returns the PDF itself. Reproduced with Workshop and PO Technical Only reading Commercial Contract (blank for them) and with the revoked PO C&T (no project access at all). With the correct id 43 the same call returns 403. Any authenticated user who knows or guesses the path can read any project document.
- **PD-AM-04 (High, security):** using backslashes instead of slashes in `filePath` bypasses the check. Workshop, PO Technical Only and the revoked PO C&T all downloaded Commercial Contract (blob 200, application/pdf, 462045 bytes).
- **PD-AM-05 (Medium):** download returns 200 and a signed URL for files that do not exist (the blob then returns 404) and for a 3000-character path, instead of 404 / 400. A leading slash or `./` segment returns 500. The request also accepts a `skipAudit=true` parameter from the caller (used by the ZIP feature); confirm that a client cannot use it to avoid the audit trail.
- **PD-AM-06 (confirm):** TPS Affiliates see and download the Internal Only document (PD00106). Every other role correctly gets nothing. Confirm whether Internal Only means TPS staff including Affiliates.
- **PD-AM-01 updated:** Affiliates see 22 hidden types, not 7 (rows 2 to 4, 24 to 26 and 28 to 41, plus row 27).
- PD-AM-02 (revoked PO C&T still lists and downloads documents) re-confirmed, now 37 of 42 (it behaves like Plant Owner Technical Only).

## Still open / not covered
Row 27 empty; sheet rows after 42 to come; System-level upload (project In Execution freeze) and Master level; TPS Nominee; expired access; upload/delete rights per role; revoke state for roles other than PO C&T.

State on dev: UAT NAMETEST REVOKED; 43 QA MATRIX documents (PD00064 to PD00106) on 2609-01. Scripts in `matrix_scripts/`: `matrix.js` (matrix), `edge.js` (negative/boundary API), `probe.js` (bypass variants), `uifilter.js` (UI filter), `zip2.js`, `internal.js`, `upload.js`.

---

# Round 4: sheet rows 43 to 66 plus retest (20 Oct 2026)

23 more documents (PD00107 to PD00129); 65 matrix documents + 1 Internal Only (PD00106) on 2609-01. Row 66 (Other / Review Required) not testable: the OTHER category has no document types. Calibration Certificate (row 55) is a separate type under Compliance & Certificates (named "QA MATRIX COMPLIANCE CALIBRATION CERTIFICATE"). The upload form rejects files whose content already exists in the project (duplicate file check); test files are made unique.

## Matrix rows 43 to 65 (X = access)
Columns: PO C&T / EPC (all X), PO Tech (all X), then Automation, Installation, Workshop, Affiliates, Global Agents / Partners / Experts:
| Row | Type | Auto | Install | Workshop | Affil | GA/P/E |
|---|---|---|---|---|---|---|
| 43 | IOM Manual | X | X | | X | X |
| 44, 46, 47, 48 | Process Data, Design Basis, Technical Specification, Functional Description | X | X | | X | |
| 45 | Datasheet | X | X | | X | X |
| 49 | Service Report | | | | | |
| 50 to 53 | EU DoC, Manufacturer DoC, Food Contact Compliance, Hygiene Certificate | | | | | X |
| 54, 60, 61 | Material Certificate, Shelf Life, Batch / Lot | | | | | |
| 55 | Calibration Certificate | X | | | | |
| 56 | Pressure / Leak Test Certificate | | X | | | |
| 57, 59 | ATEX / IECEx, RoHS / REACH | X | X | | | X |
| 58 | PED Documentation | | X | | | X |
| 62 | SOP / Work Instruction | X | X | | X | |
| 63, 64, 65 | Training Material, Troubleshooting Guide, Best Practice | X | X | | X | X |

## Results, rows 2 to 65 (UI functional + list + Preview + Download)
| Role | Should see | Sees | Result |
|---|---|---|---|
| PO C&T (granted), EPC | 64 | 65 (64 + empty row 27) | PASS |
| PO Technical Only | 59 | 60 | PASS |
| Automation | 34 | 34 | PASS |
| Installation | 48 | 49 | PASS |
| Workshop | 17 | 18 | PASS |
| Global Agents, Partners, Experts | 27 each | 27 each | PASS |
| **TPS Affiliates** | **30** | **65** (+ Internal Only) | **FAIL**; also Upload and Delete shown |

UI functional cases (all roles): UI-1 list equals matrix, UI-2 Preview/Share/Download present, UI-3 Upload/Delete hidden for non-TPS, UI-4 Download ZIP only for TPS, UI-5 Preview opens viewer, UI-6 Download saves file, UI-7 Share confirms link, UI-8 hidden-name filter returns 0, UI-9 allowed-name filter returns the row, UI-10 unknown name returns 0, UI-11 script / SQL text in filter safe. All pass for the 9 matching roles; Affiliate fails UI-1 and UI-8.

## Retest of earlier defects (20 Oct)
| Defect | Status | Detail |
|---|---|---|
| PD-AM-03 wrong project id | **Partly fixed** | 403 now for Workshop, PO Tech, Installation, GA, Partners, Experts and revoked PO C&T. **Still open for Automation (ACCESS RENEWALS):** project id 1 serves the hidden Commercial Contract (download and preview 200) and also an allowed doc under id 1; id 999999 returns 403. Logged as **PD-AM-07**. |
| PD-AM-04 backslash bypass | **Not fixed** | All 8 roles tested download the hidden Commercial Contract (200, PDF). |
| PD-AM-05 signed URL for missing files / 500 | **Not fixed** | Same as before. |
| PD-AM-02 revoked PO C&T | **Not fixed** | 60 of 65 documents still listed and downloadable. |
| PD-AM-01 / 06 Affiliates | **Not fixed** | 65 of 65 and Internal Only visible. |

Scripts: `matrix.js`, `edge.js`, `probe.js`, `ui2.js` (UI functional), `uifilter.js`, `upload.js new3`. State on dev: UAT NAMETEST REVOKED; 66 QA MATRIX documents on 2609-01.
