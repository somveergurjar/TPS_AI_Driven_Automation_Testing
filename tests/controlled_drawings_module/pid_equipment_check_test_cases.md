# Controlled Drawings — P&ID vs Equipment tab check (new)

**Title:** LiveAccess checks a System's Process P&ID against the same System's Equipment tab and raises findings
**Sources:** LA build plan (8 rules, Teams), Arjun Poduval's reply of 12 Jan 2026, reference drawing `TPS-P2501-01-01 New Mixing System PID Rev F 28-01-2026.pdf`, bulk-upload file `PIDEquipmentFormat_Mixing System (Revision Equipment).csv`
**Test project:** 2609-01 / SG_INSURE'S_AUTOMATION (designated). The client-tag cases also need a client-tag project like 2602-08.
**Accounts:** Super Admin, TPS Engineer, Project Director of 2609-01, Project Director of another project, Client Admin, External or Affiliate
**ID scheme:** `TC_PID_<section>-<nn>`. Status values follow the master file: PASS / FAIL / PARTIAL / BLOCKED / NOT EXECUTED.

---

## 1. Business rules under test

| ID | Rule | Source |
|---|---|---|
| BR-PID-01 | Each Equipment-tab item is compared with the P&ID by its **Tag No** and its **Client Tag**. | Plan 1 |
| BR-PID-02 | The Tag No is read in the P&ID's order: `1010-TK011` is compared as `TK-1010-011`. For TPS tags this is **Area + SubArea + Eqt prefix + Number**. | Plan 1, Arjun |
| BR-PID-03 | **Skid/Module and Skid Seq** are not written on the P&ID and are left out of the comparison. | Plan 1 |
| BR-PID-04 | If an item's Tag Prefix is not the same as the letters drawn on the P&ID, its **Client Tag** must equal the drawn tag exactly (for example `AV-1010-310`). Otherwise the item shows as **missing**. | Plan 2 |
| BR-PID-05 | Same prefix and number on the P&ID and in the Equipment tab but a **different area** is flagged as an **error** (P&ID `TK-1020-011`, Equipment `TK-1010-011`). | Plan 3 |
| BR-PID-06 | **Every** tag on the P&ID is checked, including instruments and valves. | Plan 4 |
| BR-PID-07 | A tag from **another area / system** drawn on this P&ID (for example `TCV-5120-631` on the 5110 P&ID) is checked against the Equipment tab of **that** system (5120). | Plan 5 |
| BR-PID-08 | A finding marked **OK** counts as resolved. | Plan 6 |
| BR-PID-09 | Only **any TPS Engineer**, the **Project Director of this project** and **Super Admin** can mark a finding OK. | Plan 7 |
| BR-PID-10 | Project stage **Draft, Quotation, Won**: a **"Check P&ID only"** option exists and nothing is blocked. **In Execution**: both the P&ID and the Equipment List are always checked. | Plan 8 |
| BR-PID-11 | Client-tag P&IDs (example project 2602-08): LA checks against the **exact client tag**. Some clients include the drawing number (`HV-5110-30`), others do not (`HV030`). LA must handle both. | Arjun |

### 1.1 Open questions to confirm before sign-off (expected results below assume the answer in brackets)

| # | Question | Assumed |
|---|---|---|
| Q1 | Rule 3 says skid is ignored, but this CSV has the same tag inside and outside skids and in two skids: `A1-MBA80` (no skid), `A1-U01-MBA80`, `A1-U02-MBA80`; `C0-ABV70` (no skid), `VC01`, `VC02`. Are these one tag, or must the drawing's skid boxes (`A1 U1`, `A1 U2`, `VC1 C0`, `VC2 C0`) be used? | Skid boxes on the drawing are used when present; otherwise one finding "duplicate in Equipment tab" |
| Q2 | Several CSV rows share one tag (component rows with different Supplier Identification Numbers, e.g. `A1 ABV 01` × 8). One finding per tag or per row? | One per tag |
| Q3 | What does "blocked" mean in In Execution: is TPS Release of the primary P&ID blocked while findings are open? | Release blocked until every finding is matched or OK |
| Q4 | Comparison case and separators: is `hv-5110-30` equal to `HV-5110-30`; is `HV-5110-030` equal to `HV-5110-30`; is `VC1` equal to `VC01`, `U1` equal to `U01`? | Case-insensitive; separators and leading zeros normalised for TPS tags only; client tags exact |
| Q5 | Does an OK carry over to the next P&ID revision or the next check run? | Carries over only if the same tag and finding type recur |
| Q6 | Items marked EXISTING / beyond the BATTERY LIMIT, off-page references (`V52Q5001`, `V17Q5001`, `R02W01`, `R02W02`, `M11W04`, `UHT-1`, `Pasteurizer-1`) — checked or ignored? | Ignored, or listed as "external / not checked" |
| Q7 | Rule 7 when the other system does not exist in the project (or the user cannot see it). | Finding "system not found", not a crash |
| Q8 | Tag Prefix with trailing space in the CSV (`ST ` for ST80 / ST81) | Trimmed |

---

## 2. Reference fixture: what the Rev F drawing and the CSV should produce

Derived by hand from the drawing text and the CSV. Use it as the oracle when the check is run on the P2501-01-01 data uploaded into 2609-01 (a new System, created by the test, never a shared one).

### 2.1 Should MATCH (spot checks)

| Area / skid on drawing | Drawn tag | CSV row |
|---|---|---|
| B1 VACUUM PUMP SYSTEM | P60, STR60, SV60, MNV60, MBA60, NV60, H60, ABV60 | B1 P 60, STR 60, SV 60, MNV 60, MBA 60, NV 60, H 60, ABV 60 |
| B2 VACUUM MIXING SYSTEM | M01, M02, WT01, WT02, PT50, LF50, LG50, MW50, LS50, SX50, TT01, LS01 | B2 rows with the same prefix and number |
| B2 | ABV22, ABV23 (drawn as "Dummy Valve") | B2 ABV 22, ABV 23 |
| C0 product cooling | PHE70, P70, P71, FT70, TT70, PI70 | C0 PHE 70, P 70, P 71, FT 70, TT 70, PI 70 |
| C1 / C2 / C3 tanks | LT01, AG01, ABV20, ABV01, ABV72, MW50, SX50, LS50, EF01–EF04 | C1/C2/C3 rows |
| VC3 C9 FILTER VC | FT70, PT70, SX70, SX71, STR70, STR71, ASV71, ASV72, ABV73 | C9 … VC 03 rows |
| VC4 C9 PRODUCT TRANSFER VC | ABV74, ABV75, ASV73, ASV74, MXV70 | C9 … VC 04 rows |
| A1 U1 / A1 U2 heating units | BHE80, P80, LS80, TT80, ACV80, AR80, CV80, CV81, ST80, ST81, STR80 | A1 … U 01 and U 02 rows |

### 2.2 Should raise a finding (expected)

| # | Drawing | Equipment tab | Expected finding |
|---|---|---|---|
| F1 | `VSD01`, `VSD50`, `VSD60`, `VSD70`, `VSD71` drawn | no VSD rows | Missing in Equipment tab (instrument/drive, rule 6) |
| F2 | `T301` (Mixing Vacuum tank 1000 L) drawn in B2 | no T row | Missing in Equipment tab |
| F3 | `SMV01` drawn at each circulation tank | C1/C2/C3 `SMV 50` | `SMV01` missing; `SMV50` not on drawing |
| F4 | Bottom VC of each tank shows `MXV71`, `MXV72` | C1/C2/C3 VC02 has `MXV72`, `MXV73` | `MXV71` missing in Equipment; `MXV73` not on drawing |
| F5 | `AS60` drawn in B1 | no AS row (B1 has no ASV60 either) | Missing in Equipment tab |
| F6 | `DH301`, `DH302`, `DH303`, `H22C01`, `H22C02`, `PH20`, `MT20`, `M50`, `H61`, `ABV02`, `MCA70` drawn | no matching rows | Missing in Equipment tab (confirm each is a real tag, not a label) |
| F7 | C8 `ASV73` and `ASV74` drawn | CSV has `ASV 73` twice with 9615400416 and `ASV 74` once | Data check: possible typo in the CSV; not a P&ID finding |
| F8 | — | CSV rows whose tag is not on the drawing (for example `C1/C2/C3 MXV 73`, `C1 SMV 50`) | "Not on P&ID" (only In Execution, where the Equipment List is checked too) |

### 2.3 Must NOT be read as tags (negative oracle)

Utility and media labels (`STEAM`, `CONDENSATE`, `WATER`, `SEAL WATER`, `AIR`, `CHWS`, `CHWR`, `CIP-SK`, `CIP-RK`, `FRUIT CONC.`), pipe sizes (`63.5 OD`, `50.8 OD`, `38.1 OD`, `25.4 OD`, `25 OD`, `2.5"`, `1 1/2"`), capacity text (`8KLPH`, `12KLPH`, `22 Liters`, `TANK 30000 L`), part numbers (`P/N 9613360081`, `P/N 4940512340`, `P/N 3287083377`), line numbers (`L-C0-P71-DISCHARGE-TO-C0-PHE70-H`), connection notes (`A1/B1 MAIN INLET HW`, `T2 INLET WHOLE MILK`), title block (`P2501-01-01`, `REV F`, `NTS`, `CVR: 33955731`, `UEN: 201930208G`), area box labels (`A1`, `B2`, `C0`, `VC1`, `U1`), bare instrument letters without a number (`PI`, `TT`, `LSL`, `LSH`, `LT`, `FT`, `M`, `Y`, `SX`, `VSD`).

---

## 3. Test cases

### 3.1 ENT — Entry point and UI (match the existing Controlled Drawings look)

| ID | Steps | Expected | Role |
|---|---|---|---|
| TC_PID_ENT-01 | Open System → Overview → Primary P&ID panel, and the P&ID drawing page. | A P&ID check action is visible in the same place and style as the existing drawing actions (same button component, colour, size, icon spacing as "View in Approval Register" / "Create New Revision"). | SA |
| TC_PID_ENT-02 | Run the check on a System whose P&ID has **no file uploaded** (Awaiting File). | Action disabled with a tooltip/helper text saying a file is needed; no request sent. | SA |
| TC_PID_ENT-03 | Run the check on a System with an **empty Equipment tab**. | Every drawn tag is reported as missing; no error or blank page. | SA |
| TC_PID_ENT-04 | Results screen headers and labels. | Every column header and label is present and spelled exactly per the final spec; casing follows the module convention: grid headers uppercase (as in `LINKED TO`), status badges stored in normal case and shown uppercase by CSS, section headings normal case, buttons title case. Record DOM text and computed `text-transform` for each. | SA |
| TC_PID_ENT-05 | Summary counts. | Totals (checked, matched, missing, area error, not on P&ID, resolved/OK) add up; the counts equal the number of rows under each filter. | SA |
| TC_PID_ENT-06 | Every button on the result screen (run / re-run, Check P&ID only, filter, search, Mark OK, cancel/confirm in dialogs, close, export if present). | Each one does what its label says, shows a loading state, can't be double-submitted, and gives a toast/confirmation in the module's existing wording style. | SA |
| TC_PID_ENT-07 | Empty / zero-findings state. | A clear "no findings" message, not an empty table. | SA |
| TC_PID_ENT-08 | Long result list (> 50 rows). | All findings reachable (pagination or scroll); filters search the full set, not only rendered rows (known grid cap, see README). | SA |
| TC_PID_ENT-09 | Reload the page and navigate away and back. | Last check result and OK marks persist. | SA |
| TC_PID_ENT-10 | Historical revision (R00 when R01 exists). | Results shown read-only with the existing "Selected Revision … Read-Only" banner; no Run / Mark OK. | SA |

### 3.2 TAG — Tag reading and matching (BR-PID-01 to 03, 06)

| ID | Steps | Expected |
|---|---|---|
| TC_PID_TAG-01 | Equipment Tag No `1010-TK011`, drawing shows `TK-1010-011`. | Match. |
| TC_PID_TAG-02 | TPS tag built from Area + SubArea + Eqt prefix + Number (this drawing: area box `B1` + `P60`). | Match to CSV row `B1 / P / 60`. |
| TC_PID_TAG-03 | Item with Skid/Module `U`, Skid Seq `01` (`A1 BHE 80 U 01`), drawing shows `BHE80` in the `A1 U1` box. | Match; skid not required in the drawn tag. |
| TC_PID_TAG-04 | Same tag with and without skid (`A1 MBA80` no skid, `A1 MBA80 U01`, `A1 MBA80 U02`). | Behaviour as agreed in Q1: no false "match" of three items to one drawn tag, no silent drop. |
| TC_PID_TAG-05 | Several CSV rows for one tag (`A1 ABV 01` × 8 component rows). | One tag result, not 8 (Q2). |
| TC_PID_TAG-06 | Leading zeros: Tag Seq `01` vs drawn `01`; drawn `1` vs Seq `01`. | Match per Q4. |
| TC_PID_TAG-07 | Tag Prefix with trailing space (`ST ` 80). | Match `ST80` (trimmed). |
| TC_PID_TAG-08 | Lower-case or mixed-case entry in Equipment (`abv01`). | Per Q4; must not crash. |
| TC_PID_TAG-09 | Drawn text merged by the PDF (`TT01LS01`, `ABV71ABV73`). | Both tags read separately. |
| TC_PID_TAG-10 | Same tag drawn more than once in one area (e.g. `ABV70` several times in C0). | One result, not duplicates. |
| TC_PID_TAG-11 | Every instrument and valve class on the drawing: TT, PT, FT, LT, LS, PI, TI, SX, MW, LF, LG, ABV, ASV, MBV, MXV, MNV, MBA, ABA, NV, SV, CV, ACV, SFV, SMV, AV, STR, ST, AR, EF, H, M, P, AG, SB, WT, PHE, BHE. | Each class is checked (rule 6); compare with §2.1. |
| TC_PID_TAG-12 | Labels in §2.3. | None appears as a tag or finding. |
| TC_PID_TAG-13 | Rotated / vertical text on the drawing (side labels such as `ABV71`, `ASV70` near tanks). | Read correctly. |

### 3.3 CLT — Client Tag (BR-PID-04, BR-PID-11)

| ID | Steps | Expected |
|---|---|---|
| TC_PID_CLT-01 | Tag Prefix `HV`, drawing shows `AV-1010-310`, Client Tag `AV-1010-310`. | Match by Client Tag. |
| TC_PID_CLT-02 | Same, Client Tag empty. | Item shows **missing**. |
| TC_PID_CLT-03 | Same, Client Tag `AV-1010-311` (wrong number). | Missing. |
| TC_PID_CLT-04 | Client P&ID with drawing number in the tag: drawn `HV-5110-30`, Client Tag `HV-5110-30`. | Match. |
| TC_PID_CLT-05 | Client P&ID without drawing number: drawn `HV030`, Client Tag `HV030`. | Match. |
| TC_PID_CLT-06 | Drawn `HV-5110-30`, Client Tag `HV030`. | Not a match (exact rule) unless Q4 says otherwise. |
| TC_PID_CLT-07 | Drawn `HV-5110-30`, Client Tag `HV-5110-030` / `hv-5110-30` / ` HV-5110-30 ` (spaces). | Per Q4; spaces trimmed. |
| TC_PID_CLT-08 | Tag Prefix matches drawing letters and Client Tag also filled but different. | Matched by Tag No; Client Tag not required (rule 2 applies only when prefixes differ). Confirm. |
| TC_PID_CLT-09 | Two items with the same Client Tag. | Duplicate flagged; not both silently matched. |
| TC_PID_CLT-10 | This CSV: Tag No and Client Tag columns are empty on every row. | Matching falls back to Area + Prefix + Seq; no "missing client tag" noise where prefixes agree. |

### 3.4 ARE — Area (BR-PID-05, BR-PID-07)

| ID | Steps | Expected |
|---|---|---|
| TC_PID_ARE-01 | Drawing `TK-1020-011`, Equipment `TK-1010-011`. | **Error** (area mismatch), shown differently from "missing". |
| TC_PID_ARE-02 | Same prefix+number exists in several areas legitimately (`ABV70` in A1, C0, C1, C8, C9). | Each matched to its own area; no false area errors. |
| TC_PID_ARE-03 | Tag drawn near an area box border (`ABV79` between C0 and C9). | Assigned to the right area (CSV says C9). |
| TC_PID_ARE-04 | Duplicate area box labels (`A1 U1` appears twice on Rev F). | No crash; result per Q1. |
| TC_PID_ARE-05 | Tag of another area drawn on this P&ID (`TCV-5120-631` on the 5110 P&ID). | Checked against the 5120 System's Equipment tab: match if there, missing if not. |
| TC_PID_ARE-06 | Other system does not exist in the project. | Clear finding (Q7), no error page. |
| TC_PID_ARE-07 | Other system exists but its revision is Superseded / Rejected / Recalled. | Checked against the current open revision; state which revision was used. |
| TC_PID_ARE-08 | Items marked EXISTING / beyond BATTERY LIMIT and off-page references (§1.1 Q6). | Per Q6; never a false "missing". |

### 3.5 OK — Marking findings OK (BR-PID-08, BR-PID-09)

| ID | Steps | Expected | Role |
|---|---|---|---|
| TC_PID_OK-01 | Mark a finding OK. | Confirmation dialog (existing style), optional/required comment per spec; finding shows OK / Resolved badge; counts update. | Eng |
| TC_PID_OK-02 | Same as Project Director of 2609-01. | Allowed. | PD |
| TC_PID_OK-03 | Same as Super Admin. | Allowed. | SA |
| TC_PID_OK-04 | Engineer **not** assigned to this project. | Allowed ("any Engineer"). Confirm. | Eng (other) |
| TC_PID_OK-05 | Project Director of **another** project. | Mark OK hidden or disabled; API returns 403. | PD (other) |
| TC_PID_OK-06 | Client Admin, External, Affiliate, Installation, Workshop. | Cannot see Mark OK; API call returns 403. Whether they see the findings at all — confirm. | each |
| TC_PID_OK-07 | Who / when on an OK. | Actor name and timestamp shown, and recorded in the drawing's history (approval audits stay in the drawing, not the master Audit Log, per point 164). | SA |
| TC_PID_OK-08 | Undo an OK (if offered). | Returns to open; counts update; history keeps both entries. | SA |
| TC_PID_OK-09 | Two users mark the same finding OK at the same time. | One record; no error. | Eng + SA |
| TC_PID_OK-10 | Re-run the check after marking OK. | OK kept for the same finding (Q5). | SA |
| TC_PID_OK-11 | New P&ID revision uploaded. | Per Q5. | SA |
| TC_PID_OK-12 | Comment field: empty, 1 char, max length, max+1, emoji, HTML `<script>`. | Validation messages match the module's style; script stored as text. | SA |

### 3.6 STG — Project stage behaviour (BR-PID-10)

Set the stage on 2609-01 only and restore it afterwards (master §1.2).

| ID | Steps | Expected |
|---|---|---|
| TC_PID_STG-01 | Stage Draft. | "Check P&ID only" option present; open findings block nothing (P&ID release, Add Equipment, new revision). |
| TC_PID_STG-02 | Stage Quotation. | Same as STG-01. |
| TC_PID_STG-03 | Stage Won. | Same as STG-01. |
| TC_PID_STG-04 | Stage In Execution. | No "Check P&ID only"; P&ID and Equipment List always both checked; Equipment-only items reported as "not on P&ID". |
| TC_PID_STG-05 | In Execution with open findings, try TPS Release for Client Review of the primary P&ID. | Blocked per Q3 with a clear message; allowed once all are matched or OK. |
| TC_PID_STG-06 | Change stage Quotation → In Execution after a P&ID-only check. | Next check includes the Equipment List; existing OKs kept. |
| TC_PID_STG-07 | Stage label wording on the screen. | Same wording/casing as the project's Stage field (Draft, Quotation, Won, In Execution). |

### 3.7 NEG — Negative and edge

| ID | Steps | Expected |
|---|---|---|
| TC_PID_NEG-01 | Scanned (image-only) P&ID PDF. | Clear message that tags could not be read; no "all missing" storm without a warning. |
| TC_PID_NEG-02 | Corrupt / password-protected PDF. | Error message; no partial results saved. |
| TC_PID_NEG-03 | Multi-sheet P&ID. | All sheets read. |
| TC_PID_NEG-04 | DWG source only, no PDF. | Supported or clear message. |
| TC_PID_NEG-05 | Very large drawing (A0, many tags). | Completes within the agreed time; progress shown; page not frozen. |
| TC_PID_NEG-06 | Run twice quickly / refresh during the check. | One result set; no duplicates. |
| TC_PID_NEG-07 | Equipment soft-deleted (Deleted Equipment tab). | Not used for matching; drawn tag becomes missing. |
| TC_PID_NEG-08 | Equipment edited after the check (tag fixed). | Re-run clears the finding. |
| TC_PID_NEG-09 | System frozen (BR-28) or historical revision. | Check is read-only or disabled per spec; Mark OK still possible? — confirm. |
| TC_PID_NEG-10 | Direct API call for another project's System / no token. | 403 / 401; no data leaked. |
| TC_PID_NEG-11 | Special characters in tags (`E#0717010`, `1/2 GG-SS`, `232.5 & 990.53 (BAR/ PSI)` are Supplier IDs in the CSV). | Supplier ID column is never used as a tag. |

### 3.8 AUD — History

| ID | Steps | Expected |
|---|---|---|
| TC_PID_AUD-01 | Run check, mark OK, undo. | Each action is recorded with actor, time and details in the drawing's history; wording and casing match the existing Approval History rows. |

---

## 4. Execution log

| Date | Result |
|---|---|
| 2026-12-07 | **NOT EXECUTED (BLOCKED).** Discovery probe `zz-pid-check-discover.spec.ts` could not log in: dev returned "Invalid email or password" for the Super Admin account in `.env` (3 runs × 4 attempts). `.env` has no Engineer, PD or Client credentials, so no other role could be used. Whether the check is deployed on dev is not confirmed. Every case above is NOT EXECUTED. |
| 2026-12-08 | **AI P&ID Tag Review (standalone P&ID check) WORKING** on dev with new System 2609-01-P81 + Rev F P&ID, spec `pid-tag-review-ai.spec.ts` (headed). Login fixed (.env Super Admin = dev admin account). Findings: E-01 reused C0-PHE70; I-01 B2-ABV21 skipped; I-02 C8-ASV71/72 skipped (likely false positive, they exist in C8 VC1). Equipment-tab comparison not yet run (Equipment tab empty: release blocked with "The Equipment List must be checked before release for client review"). Bug card BC-CD-PID-AI-REVIEW. |

**To unblock:** update `USER_PASSWORD` in `.env`, add `ENGINEER_*`, `PD_*` and `CLIENT_ADMIN_*` credentials, confirm with dev that the check is on dev and where its button is, and get answers to Q1–Q8.
