Controlled Drawings Module — Client Feedback Tracker (Source PDF: "Comments to Controlled Dwgs (11 Aug 26)")

Purpose: Running status of each numbered client comment — what was raised, what the dev team has done or asked, and how it ties back to existing/observed app behavior. This is the working log; once a point is fully settled it should be folded into a proper Controlled Drawings user story + test cases (neither exists in this repo yet — see prior analysis).

Status legend: DONE (implemented) | VERIFIED (live-tested on dev.liveaccess.ai, project 2607-01 "CONTROL DRAWING") | ANSWERED (dev clarified behavior, no client reply needed) | OPEN-QUESTION (sent to client, awaiting reply) | NOT YET ADDRESSED

## Live verification pass — 2026-08-18

Tested against `https://dev.liveaccess.ai`, project **2607-01 "CONTROL DRAWING"** (Volvo Spare), which has ready-made data for nearly every scenario in the PDF (23 drawings across P&ID/Electrical/Component GA-3D types, System/Project/Equipment scopes, and Draft/Awaiting/Approved/Rejected states). Verified as Super Admin (`somveer@...`), TPS Engineer (`ashish@...`), and Client Admin (`somveergurjar.megaminds+11@...`).

---

## Status Summary

| # | Topic | Status |
|---|-------|--------|
| 1 | System-level Add Drawing — allowed types | CLOSED — no change (Component GA/3D only stays) |
| 2 | Blank "Linked To" when no other links | VERIFIED, automated — GA05 detail shows "—" |
| 3 | Gate "Create New Revision" until current rev TPS-approved | VERIFIED, automated — System-level "+ Create New Revision" is greyed on Awaiting-File P04, active/blue on Approved P01 |
| 4 | Remove Supporting Files tab; fold into Revision History | VERIFIED, automated — tab bar is Overview / Linked Systems (or Objects) / Approval Details / Revision History only |
| 5 | Equipment link management after drawing creation | VERIFIED, automated — GA05 "Linked Objects" tab has an Edit button, copy reads "Linked equipment can be changed until this revision is TPS-approved" |
| 6 | Revision-effective System↔Drawing linking (non-retroactive) | PARTIALLY VERIFIED — see note below, re-open only for the multi-system/project-level case |
| 7 | Multi-equipment link on one drawing | VERIFIED, automated — end-to-end (System-level only — see note; Project-level "new drawing" has no equipment picker at all, that's tracked separately under #25) |
| 8 | Approval Required → Client Approval Required; mandatory TPS approval; quotation defaults | VERIFIED, automated — Add Drawing modal + Drawing Overview both show "Client Approval Required" |
| 9 | Electrical drawing accepted formats — governance model | VERIFIED, automated, IMPLEMENTED — "Manage accepted formats" link on the electrical Source File uploader opens a modal listing DWG/DXF/ZIP/ZW1 with an Add control. Ahead of tracker's prior "not yet implemented" status. |
| 10 | Max upload file size | IMPLEMENTED differently from the earlier decision (2026-10-29): 15 GiB cap with a "max 15 GB" note on Source File and Supporting Files; Issue PDF has no note and a ~100 MB cap. PARTIAL — 10 findings in `tests/controlled_drawings_module/client_feedback_10_test_cases.md` (F-10-01 to F-10-10); needs client confirmation (master C-16). **Dev fixes retested 2026-11-05:** FIXED — Replace File Package refuses an oversize Source without storing the new Issue PDF (D1), refused Supporting file leaves the queue (D2), API rejects negative/missing/zero `fileSize` (D5), second file picked during a running upload is queued with no loop (D8). NOT FIXED — Issue PDF at exactly 104,857,600 B ("100.00 MB" on screen) still fails after about 80 s with "Upload failed. Please try again." although the slot now says "max 100 MB" (D3); message for 15 GiB + 1 still reads "15 GiB … over … 15 GiB" (D4). New gap F-10-11: if the Issue PDF POST fails after the Source was finalized, nothing is rolled back. D6 and D7 not retested. |
| 11 | Duplicate-filename upload warning | VERIFIED, automated — end-to-end, real duplicate upload tested twice (same batch + post-commit), see note |
| 12 | Audit Log completeness + project filter | NOT YET ADDRESSED |
| 13 | Restrict Audit Log access to TPS SuperAdmin/Engineer only | VERIFIED, automated — TPS Engineer sidebar has Audit Log; Client Admin sidebar does not |
| 14 | Revision snapshot view (opening R02 shows R02, not R03) | NOT YET ADDRESSED |
| 15 | Detail/snapshot view for non-Primary-P&ID drawing types | NOT YET ADDRESSED |
| 16 | Visual clarity: which revision a download actually pulls | DECIDED — new behavior required (NOT YET IMPLEMENTED) |
| 17 | 6-hour TPS→client release lag; status shouldn't jump to "awaiting client" early | VERIFIED, automated — fresh isolated drawing created, approved, checked immediately: no premature "Awaiting client response"/"Submitted to client" (supersedes the earlier INCONCLUSIVE read on stale archival data) |
| 18 | Same lag-time correction on client-side view | VERIFIED, automated — same test as #17 |
| 19 | Approval reversal should be logged in Approval History, not wipe it | NOT YET ADDRESSED |
| 20 | Approval Register → clicking drawing/Review should land on Approval Details | VERIFIED, automated — REVIEW on 2607-01-UT02 lands directly on the Approval Details tab |
| 21 | Header label bug when client has rejected (shows "Draft/Pending internal approval") | VERIFIED, automated — UT02 (TPS approved, client rejected) header now shows plain "DRAFT", not the old compound label |
| 22 | Allow linking systems after drawing creation | NOT YET ADDRESSED |
| 23 | Linked Systems must be revision-specific, not overall-drawing-level | NOT YET ADDRESSED |
| 24 | Active-revision behavior when a later revision is rejected then re-created | ANSWERED |
| 25 | Equipment linking available on "Create Revision" but not "Create New Drawing" (Project-level) | NOT YET ADDRESSED |
| 26 | GMT+8 label on approval timestamps; general validation/visual consistency | NOT YET ADDRESSED |
| 27 | (folded into 26 — caps/label consistency, disabled-control helper text) | NOT YET ADDRESSED |

---

## Round 3 — Dev-claimed "Completed" list, deployment verification (2026-08-19)

Dev/PM supplied a completed-items list covering points 1–9, 11, 13–15, 17–25 (skipping 10, 12, 16, 26, 27 — not claimed done this round). Verified against `dev.liveaccess.ai` with real Playwright tests wherever possible; test suite now has **21 passing tests**. Full regression on the 13 previously-covered points held with zero breakage.

| # | Claimed | Verdict | Evidence |
|---|---|---|---|
| 1 | No change (confirmed earlier) | ✅ Matches prior CLOSED decision | n/a |
| 2–5, 7–9, 11, 13, 17, 18, 20, 21 | Fixed | ✅ Re-confirmed, automated | Existing specs, all still green |
| 14 | Frozen historical revision snapshot | ✅ Confirmed | Opened R00 on a 2-revision drawing: *"Selected Revision: R00 — Read-Only... frozen historical snapshot"* + *"CURRENT REVISION: R01"* link, exactly as specced |
| 15 | Same snapshot behavior for non-Primary-P&ID types | ✅ Confirmed | Repeated on an Electrical drawing (EL02) — identical behavior |
| 19 | Reversal preserves Approval History | ✅ Confirmed, automated | `TC_CTRLDWG_P19_001` — full chain (Record created → TPS review started → TPS approved → **TPS approval reversed**) survives reversal, nothing wiped |
| 22 | Systems linkable/unlinkable post-creation | ✅ Confirmed, automated | `TC_CTRLDWG_P22_23_001` — Edit button + "Available Systems ↔ Linked Systems" two-list panel, editable pre-approval, locked post-approval (confirmed separately on UT07) |
| 23 | Linked Systems revision-specific | ✅ Confirmed, automated | Same test — each linked system carries its own independent Effective From/Until pair, not one shared value across the drawing |
| 24 | Already discussed/finalized | ✅ No new test needed | n/a |
| 6 | Revision-effective linking **+ Super Admin backdating exception** | ⚠️ PARTIAL | Base revision-effective model confirmed (already found working in Round 1). The **new** part — "a Super Admin can also backdate a link to an older System revision as an exception" — has **no visible UI**. Opened the Edit panel on Linked Systems: it's a plain two-list Available/Linked toggle with no date picker, no revision selector, no "effective from" override control of any kind. Either this exception path is hidden somewhere I didn't find, or it isn't built yet — needs a direct answer from dev, don't mark this closed. |

### New finding — grid row cap with no pagination (not in the original 27 points)
The **"All Project Drawings"** grid (project-level, and confirmed the same limitation on at least one heavily-used System's own Drawings tab) renders **exactly 50 rows with no pagination control and no lazy-load on scroll** — verified by scrolling and re-counting (50 before, 50 after). Column filters also only search within the already-rendered rows, not server-side across the full dataset — so a drawing created after row 50 can become invisible and unfindable through that view, even though it exists and works correctly (confirmed by finding it via a different, smaller-scoped System tab instead). This will bite real users once a project accumulates >50 controlled drawings, which is plausible over a project's lifetime given how fast this test project alone grew past that. Recommend either real pagination or a "load more" affordance, and server-side filtering.

### Process note for future rounds
This round's own test data (repeated `2607-01-P03` usage across sessions) tripped the exact same 50-row limitation and broke 4 previously-passing tests. Fixed by rotating the equipment-linking test fixture to `2607-01-P05` (also has 2 equipment tags, far less accumulated clutter) and by having `openDrawingByTitle` filter the Title column first rather than scanning the raw list. If P05 also gets heavily polluted over time, rotate again — fighting the grid's row cap with cleverer locators doesn't fix the underlying limitation.

## Automated regression coverage added (2026-08-19)

Points 2, 3, 4, 5, 7, 8, 9, 11, 13, 17, 18, 20, 21 now have real Playwright specs under `tests/controlled_drawings_module/` (19 tests total, all green against `dev.liveaccess.ai`, chromium). See that directory's README.md for the full file list and the module's no-delete/no-modify safety rules (new isolated test drawings only, uniquely titled; no cleanup step; role-restriction and Manage-accepted-formats checks are read-only).

**New finding surfaced while building the Points 17/18 test** (not in the original 27-point PDF): the **"Approve — TPS" button is only reachable by opening a drawing via the Approval Register's REVIEW link — it does not appear when navigating directly to a drawing's own Approval Details tab**, even for the exact same drawing, same Pending-TPS-review state, same Super Admin session. Confirmed via accessibility-tree inspection, not just visual — direct-tab navigation renders no Approve control at all; Register-linked navigation renders it correctly. Covered by `TC_CTRLDWG_P1718_002` (`point17-18-release-lag-status.spec.ts`), tagged `[Finding]` so it reads as a regression guard rather than an assumption. Worth relaying to the client/dev alongside Point 20 — it's adjacent to that inconsistency but distinct (Point 20 was about landing on the wrong *tab*; this is a control that's simply missing outside one specific navigation path).

## Live verification notes — Point 11 deep-dive (2026-08-18, third pass)

Tested against drawing 2607-01-GA06 (the test drawing created during the Point 7 pass), using two local files that share the exact same original filename `TESTFILE.pdf` but different byte content, uploaded as Supporting Files:

1. **Same-batch duplicate:** selected `TESTFILE.pdf` (variant A) into the Supporting Files picker, then — before committing — selected a second file also named `TESTFILE.pdf` (variant B) into the same picker. The UI immediately showed **"Already added, skipped: TESTFILE.pdf"** in orange, and only one copy stayed queued in "Ready to Upload." Confirms the warning fires within a single pending batch.
2. **Post-commit duplicate (the closer real-world case):** clicked "Upload 1 File" to actually commit variant A — it now appears as a permanent Supporting File with download/delete controls. Then, as a **separate, later action**, selected `TESTFILE.pdf` again in the Supporting Files picker. Same result: **"Already added, skipped: TESTFILE.pdf"**, no second file added, the already-uploaded one unchanged.

**Verdict: PASS.** The warning correctly compares against the *original* filename (not the internal standardized name, since Supporting Files don't get renamed the way Issue PDF/Source File do) and catches the duplicate both in-batch and against already-persisted files. This answers the client's own uncertainty in the PDF ("Since the filename will be changed to a standard name after it is finally uploaded... Possible?") — yes, it's implemented and working for Supporting Files. Not tested: whether the same check applies to the Issue PDF / Source File slots specifically, since those are single-file slots where a second upload just replaces the first rather than being a true "duplicate" scenario — flag if you want that distinction checked too.

## Live verification notes — Point 7 deep-dive (2026-08-18, second pass)

Tested both creation paths for multi-equipment linking, per request, with a real write (not just modal inspection):

**Case A — System-level Add Drawing (e.g. from inside System 2607-01-P03, which has 2 equipment tags):** The Equipment Link panel now reads **"Select one or more — optional"** (the client's own PDF screenshot, page 7, showed "Select one — optional" with radio-button-style circles). Live, the items render as checkboxes. I selected both `001-TAG 111` and `001-CREATE-177738364413712`, both showed green checkmarks simultaneously, and submitted the form for real. Result: new drawing **2607-01-GA06** was created with **`LINKED TO: 001-CREATE-177738364413712, 001-TAG 111`** — both tags persisted on one drawing record, confirmed by re-opening the drawings list afterward. **This is a genuine end-to-end pass, not just a UI-state check.**

**Case B — Project-level Add Drawing (from the project's own "All Project Drawings" → Add Drawing, not from inside a System):** Selecting Drawing Type = Component GA/3D auto-locks Category to Equipment, but the side panel stays **"LINK TO SYSTEM"** (a multi-select checkbox list of Systems, confirming the Point 6/23 multi-system-linking UI exists too) — there is **no equipment-picker at all** in this flow. This reproduces PDF Point 25 exactly: *"Can link eqt in Project Overall Dwg during 'create rev'. But during 'create new dwg', I have no option to link Eqt."* Point 25 is still open — this pass re-confirms it rather than resolving it. I did not force-approve an existing project-level equipment drawing to test the "Create Revision" side of Point 25 (that would mean altering approval state on shared test data), so Point 25's other half — whether the equipment picker appears correctly during Create Revision — is still unverified.

**Conclusion for Point 7:** PASS for its literal scope ("more than 1 eqt in a **system** drawing"). The Project-level gap is real but belongs to Point 25, not a regression of Point 7.

## Live verification notes

**Point 6/23 — bigger finding than expected.** The "Linked Systems" tab on a system-scope drawing (2607-01-P01) already renders `EFFECTIVE FROM: R00` / `EFFECTIVE UNTIL: Ongoing` columns and states outright: *"This drawing was created under a specific System and can't be linked to others — each link is effective from the System's current revision at the time it was made, not retroactively."* That is exactly the recommended behavior from PDF Point 23. This looks implemented for the single-system case. What I could NOT verify live: the multi-system Project-level scenario from the PDF's own example (one drawing linked to P01, P02, and P03 with different Effective From values, R00 not rewritten by R01's changes) — the test project didn't have a project-level drawing linked to more than one system to check against. Recommend re-scoping Point 6/23 from "not yet addressed" down to "verify the multi-system edit/removal flow specifically," rather than treating it as fully open.

**Point 9 — ahead of where the tracker had it.** The "Manage accepted formats" modal is live and functional (lists DWG/DXF/ZIP/ZW1, has an Add control), so the Super Admin self-service capability the client asked for already exists in some form — worth having the client confirm this satisfies their ask rather than scoping it as new work.

**Point 3 — one nuance worth flagging to the client/dev, not a bug.** The System-level "Create New Revision" link (on the Systems accordion) correctly gates on approval status: greyed on P04 (Awaiting File, unapproved), active/blue on P01 (Approved + Active). However, the *drawing-level* "Create New Revision" button (inside a Primary P&ID drawing's own Revision History tab) is disabled even when that revision is fully Approved + Active. This is likely intentional — Primary P&ID drawings appear to be revisioned only via their parent System's revision cycle, not independently — but it's worth a one-line confirmation from dev that this is by design and not an over-broad disable condition, since it wasn't explicit in the original PDF ask.

**Points 17/18 — could not get a clean read.** The only TPS-approved-awaiting-release drawing available in this test project has "Submitted to client" logged a day *after* "Client approved" in its own Approval History — timestamps look like leftover/inconsistent seed data rather than the current release-lag logic. Recommend re-testing this pair against a drawing approved fresh today rather than relying on this project's historical data.

**Not independently re-tested this pass** (evaluated from the earlier PDF-only read, not re-confirmed live): Point 7 (multi-equipment picker) and Point 11 (duplicate-filename warning) — both would need an actual write action (selecting equipment / re-uploading a same-named file) rather than passive navigation. Flag if you want these re-verified with real actions rather than inference from the modal being present.

---

## Detail — Points With New Q&A This Round

### Point 1 — System-level Add Drawing: which types are allowed?
**Client comment (PDF):** "Why is there no option to choose other drawings under system? Drawing Type and Category is greyed out. Except for P&ID + Process, the rest of type and category should be available."

**Dev question back to client:**
> "This reverses what you specifically asked for on 7 July (System-level Add Drawing = Component GA/3D only, everything else added at Project level instead). Want us to now allow all types at System level too, except P&ID + Process which stays reserved?"

**Client answer:** "Ok keep as Component GA/3D for now. I forgot what I decided the last round."

**Status:** CLOSED — no change. Current greyed-out behavior at System level (only Component GA/3D selectable, everything else created at Project level) is confirmed correct and matches the 7 July decision. The original PDF comment (#1) is retracted by the client once reminded of their own prior decision.
**Action:** No code change. Update/confirm test cases assert Drawing Type/Category are disabled at System-level Add Drawing except Component GA/3D, and that P&ID/Process and all other types are only creatable at Project level. Also worth writing the 7 July decision down properly now (see note below) so it isn't re-litigated a third time.
**Relation to existing functionality:** Confirms the "Add Controlled Drawing" modal's Drawing Type/Category enablement logic (screenshot p.1) stays as-is; ties into the drawing-numbering scheme (GA vs P&ID prefixes) used throughout the rest of the PDF (#7, #25).

### Point 6 — Project-level drawings linked to Systems: revision-effective, non-retroactive linking
**Client comment (PDF, full text):**
> Project-level drawings linked to Systems. Drawing-revision applicability is non-retroactive. If a Project drawing is linked to System 1 while the current System revision is R03, the drawing should not appear under historical revisions R00, R01 or R02 because it did not exist or apply at that time.
>
> Please make the System link revision-effective:
> - The drawing should default to Effective From = current System revision, in this example R03.
> - It should carry forward automatically to future System revisions unless withdrawn or unlinked.
> - Historical superseded revisions before R03 must remain unchanged.
> - If the drawing stops applying from a future revision, record an Effective Until revision.
> - Retrospective linking to older revisions should only be available as an exceptional Super Admin action.
>
> Suggested link history: System 1 | Effective From: R03 | Effective Until: Current | Status: Active
>
> The key principle is that linking a drawing today must not retrospectively change the drawings shown under older System revisions.
>
> See below, the project level dwg was created when this system is at R2. But the drawing will also show up in the previous rev of the system. [bug — screenshot]
>
> Further explanation:
> - Each System revision stores the exact controlled-drawing revision applicable to that System revision; it must not resolve dynamically to the latest drawing revision.
> - If Layout R00 applies to System A R01 and is inherited into System A R02, both historical System revisions must continue to show and download Layout R00.
> - When System A R03 is created, it initially inherits Layout R00. If Layout R01 is then created under System A R03, only System A R03 may move to Layout R01 after that drawing revision becomes Active.
> - While Layout R01 is Awaiting File, Draft, under TPS review or awaiting client response, Layout R00 remains the Active applicable drawing for System A R03.
> - Activating Layout R01 must never change System A R01 or R02 to Layout R01. Layout R00 remains accessible from those historical System revisions even after it is globally marked Superseded.

**Status:** ✅ Round 6 (2026-08-27) — reproduced from scratch in project **2608-16 "UPDATE LINE- SG -AUTOMATION TESTING"** (the now-designated sandbox for all Controlled Drawings test work — see project-scope note below), since 2608-16 started with zero Systems/drawings. Built the fixture live: created System `2608-16-P01`, uploaded+TPS-approved+released its Primary P&ID (R00), advanced it to R01 (R00 → Superseded), then created a Project-level Component GA/3D drawing (`2608-16-GA01`) linked to the System while at R01.

1. **Base revision-effective linking (single-system case)** — ✅ confirmed. `2608-16-GA01`'s Linked Systems tab showed `EFFECTIVE FROM: R01` / `EFFECTIVE UNTIL: Ongoing` immediately after creation.
2. **Reported bug — drawing bleeding into older System revisions** — ✅ did **NOT** reproduce. Opening System `2608-16-P01-R00` (now Superseded) shows a `"Superseded Revision — This revision is null and void. Reference only."` banner, and its own Drawings tab lists only R00's own Primary P&ID — `2608-16-GA01` (linked at R01) correctly does **not** appear there. On this fresh, isolated test the non-retroactive behavior held.
3. **Super Admin backdating exception — ✅ FOUND, reversing the earlier "not found" verdict.** It is not on the drawing's own Linked Systems Edit panel (where it was searched for previously) — it's on the **System's historical revision's own Drawings tab**: a `Link Existing Drawing (Retrospective)` button, visible on `2608-16-P01-R00`'s Drawings tab. Opening it lists eligible existing drawings (`2608-16-GA01` appeared) with a confirmation step and a `Link to R00` action.
   - **Behavior tested end-to-end:** clicking `Link to R00` changed `2608-16-GA01`'s Linked Systems row from `EFFECTIVE FROM: R01` to `EFFECTIVE FROM: R00`, `EFFECTIVE UNTIL: Ongoing` — i.e. it **rewrites** the existing link's start point rather than adding a second historical row alongside it.
   - **Carry-forward still correct after backdating:** re-checked System R01's own Drawings tab afterward — `2608-16-GA01` still appears there too, confirming the backdated link still carries forward to the current revision (not just visible at R00).
   - **Not yet verified:** whether this control is actually gated to Super Admin only (only tested as Super Admin so far — a TPS Engineer or Client role pass is still needed to confirm it's hidden/disabled for them, per the client's "exceptional Super Admin action" requirement).
4. **Multi-system Project-level Effective-From table** (the PDF's own worked example, one drawing across P01/P02/P03 with different Effective From values) — still not independently re-verified in 2608-16 (would need a second System created there first).

**Action:** Point 6 can likely move toward CLOSED once (3)'s role-gating is confirmed — the core mechanism (non-retroactive default + Super Admin retrospective override + correct carry-forward) is now demonstrated working end-to-end. Worth a regression test capturing this exact flow. Minor cosmetic note: the System-scoped Drawings grid's `LINKED TO` column showed `—` for `2608-16-GA01` both before and after backdating (also `—` for the System's own Primary P&ID row) — looks like that column reflects equipment links, not the parent System, so likely not a bug, but worth a one-line confirmation from dev.

**Project-scope note:** All Round 6 testing above was done in project **2608-16**, not the prior 2607-xx test bed — see the user's explicit instruction to confine all Controlled Drawings work to 2608-16 going forward. `2608-16-P01` (System) and `2608-16-GA01` (drawing) are new fixture data created there for this test; not cleaned up per this module's no-delete convention.
**Relation to existing functionality:** Directly extends Point 24's revision-chain rule (rejected revisions never resolve as Active) and feeds Point 23 (Linked Systems must be revision-specific — already ✅ confirmed for the single-system case). The "must not resolve dynamically to the latest drawing revision" principle here is the same frozen-snapshot principle Points 14/15 already implement for viewing a drawing's own revision history — this point applies that same principle to the System→Drawing link itself, not just the drawing's own file history.

### Point 9 — Electrical drawing format governance
**Client comment:** Native electrical source required; accepted formats DWG/DXF/EPLAN ZW1/ZIP; "accepted list should remain configurable so another electrical design tool can be added without changing the workflow."

**Dev question back to client:**
> "Should your team be able to add a new [electrical file format] yourselves at any time, or should we add it whenever you ask us to?"

**Client answer:** "Yes if possible can we have a set up so TPS Super Admin can add the file type?"

**Status:** DECIDED, NOT YET IMPLEMENTED — this is now a confirmed net-new admin feature: a Settings screen (Super Admin only) to manage the accepted electrical file-format allowlist (seed: DWG, DXF, EPLAN ZW1, ZIP), used by the electrical drawing upload control's validation.
**Action:** Needs its own user story + test cases (CRUD on format list, permission gate matching Point 13's Super-Admin-only pattern, and a regression check that the upload control's accepted-formats validation reads from this list rather than a hardcoded set).
**Relation to existing functionality:** Sits alongside existing admin surfaces (Users, Access Management, Audit Log) as a new Settings section; the permission model should reuse the Super-Admin-only gating already established for Audit Log (Point 13).

### Point 10 — Max upload file size
**Client comment:** Asked what the max upload size is and to surface it as a note at the file-upload control.

**Dev question back to client:**
> "Right now the upload limit for a drawing file is 100 MB. Could you let us know roughly how large your biggest file might get — especially for electrical drawings — so we can set the limit accordingly."

**Client answer:** "Any issue if there is no limit?"

**Status (updated 2026-10-29):** IMPLEMENTED WITH A 15 GB CEILING, not "no limit". Live on dev: the Source File uploader says "max 15 GB", Supporting Files says "Max 15 GB per file", and the API refuses larger files at `large-file-upload-token` (HTTP 400, "This file is N GB, which is over the maximum allowed file size of 15 GB."). The enforced number is 15 GiB (16,106,127,360 bytes). The **Issue PDF** uploader has no note and fails above about 100 MB. Results, evidence and findings: `tests/controlled_drawings_module/client_feedback_10_test_cases.md` and `point10-max-upload-file-size.spec.ts`. Open: client to confirm 15 GB is acceptable and whether the Issue PDF must match; a real 15 GiB transfer has not been run.

*Earlier status (superseded):* DECIDED, NOT YET IMPLEMENTED — client wanted the cap removed rather than raised. Recommend flagging back to the client that "no limit" client-side still needs a sane technical ceiling (server/storage/timeout constraints) — don't implement literally unbounded uploads without checking backend/storage cost implications first.
**Action:** Confirm with client/infra whether "no limit" means "remove the visible cap and use a generous technical max (e.g. 1–2 GB)" vs. truly unlimited, then update the upload-control copy accordingly (Point 26 also asks for max-size to be shown at the control — if effectively unlimited, that note may become unnecessary or reworded).
**Relation to existing functionality:** Same upload control as Point 8's Drawing File Package (Issue PDF + Source File) and Point 26's format/size/duplicate-warning ask — these should land as one consistent upload-control change.

### Point 16 — Which revision a download actually pulls
**Client comment:** ACTIONS download may be mistaken as downloading the newer (unapproved) revision shown in the row.

**Dev response back to client:**
> "We already display a small 'R02 active' note under the status, and the download button always pulls that active revision's file, not the newer empty one. Is that clear enough as-is, or would you prefer something more visible?"

**Client answer:** "This one is a little tricky, I get what you mean, but when users are using it, it's not so intuitive. I propose we do not allow any downloads on R3 in this case, but when click on the R02 Active note under status, can it bring user to the R02 drawing instead so it is obvious to them they are downloading a R02 and not a R03."

**Status:** DECIDED, NOT YET IMPLEMENTED — two concrete new requirements:
1. **Disable the download action on a non-active revision row** (e.g. R03 while it's Awaiting File/Draft/under review) — download should not be offered at all on a row that isn't the current Active revision, removing the ambiguity entirely rather than relying on a label.
2. **Make the "↳ R02 active" note a clickable link** that navigates to R02's own drawing/revision snapshot view — directly wiring this into the Point 14/15 revision-snapshot feature (opening a specific revision must show that revision's own Overview/files/approvals, not redirect to the latest).
**Action:** New acceptance criteria to add once this becomes a formal user story: (a) Actions column shows no download control on non-active revision rows, only on the Active row; (b) "R02 active" text is a link; (c) clicking it opens the R02 snapshot per Point 14/15's behavior, not the R03 page currently shown.
**Relation to existing functionality:** This resolution depends on Point 14/15 (revision snapshot view) actually working first — right now clicking into a historical revision incorrectly shows the latest revision's data (PDF pp.12–13), so Point 16's fix is blocked on Point 14/15 being implemented.

### Point 24 — Active revision behavior across reject → new revision
**Client comment:** "What happens if R02 is approved and active, then R03 is rejected and R04 is created?"

**Dev answer:**
> "R02 stays the active, current revision throughout. Since R03 was rejected, it never actually took effect — it just gets marked as superseded once R04 is created, and R04 starts its own fresh review from there. So the drawing being used/downloaded stays R02 the whole time, until R04 (or whichever revision eventually gets approved) formally replaces it."

**Status:** ANSWERED — this is a behavior clarification, not a bug fix. Worth capturing as an explicit rule so it gets test coverage: *a rejected revision is never "active"; it is marked Superseded only at the point a subsequent revision is created, and the previously-Active revision remains Active/current until a later revision is actually approved.*
**Relation to existing functionality:** This directly extends the revision-chain rules already laid out in Point 6 ("Each System revision stores the exact controlled-drawing revision applicable... must not resolve dynamically") and Point 14/15's snapshot-view requirement — a snapshot of R03 should show it as Rejected→Superseded, never as if it were ever Active. This scenario needs a dedicated regression test case once the module gets formal test coverage, since it's a state-machine edge case (reject → skip → supersede) that's easy to get wrong in implementation.

---

## Round 4 — Point 25 re-verification + new bug (2026-08-21)

Client's PDF re-confirmed Point 5's spec in more detail (Linked Objects tab must show both fixed parent System and equipment tags; equipment editable pre-review only, scoped to current System; locked once TPS review starts — matches what's already built). Live-tested Point 25 specifically: the Project-level "Add Controlled Drawing" modal for Component GA/3D now DOES have an Equipment Link panel (previously fully missing) — gated behind selecting a System first, which is correct since equipment belongs to a System.

**New bug found — multi-system equipment silently fails to save:** Created `2607-04-GA22` in project 2607-04, linking 2 Systems (`2607-04-P05`, `2607-04-P06`) with one equipment tag selected per system. After save, Linked Objects tab shows **0 linked equipment** ("No equipment linked") despite both tags being selected at creation — a real data-loss bug, not a UI-only glitch. The tab's "Parent System" field also only shows one of the two linked Systems, which is a separate design gap for multi-system Project-scope drawings (the Linked Objects tab was designed around Point 5's single-System assumption and doesn't yet have a clear model for multi-system equipment attribution).

**Isolated the bug's boundary — single-system case works fine:** `TC_CTRLDWG_P25_001` (new, automated, `point25-project-level-equipment-linking.spec.ts`) creates a Project-level Component GA/3D drawing linked to exactly **one** System with one equipment tag, via project `2607-05` (which conveniently has only 1 System/1 equipment tag — no multi-system data available there to test that side). Result: **PASS** — the equipment tag persists correctly to Linked Objects. This confirms the bug is specific to the **multi-system selection path**, not equipment-linking in general.

**Status:** Point 25's original ask (equipment picker exists on Create New Drawing) — RESOLVED. New bug (multi-system equipment not persisting) — needs a dev fix; not yet covered by an automated regression test since it requires a project with 2+ Systems (2607-04, not 2607-05) and touches a specific project's live data rather than the safer 2607-05 sandbox this suite otherwise prefers.

**Recommend to dev:**
1. Fix equipment persistence when 2+ Systems are selected at once in Project-level Add Drawing
2. Decide how Linked Objects should represent equipment when a drawing has multiple linked Systems — per-system grouping, or drop the singular "Parent System" label for this drawing type

## Round 5 — Points 14/15 including the client-view gap (2026-08-21)

Point 14's original PDF flagged TWO distinct issues: (a) opening a historical revision shows the wrong (current) revision's data instead of a frozen snapshot, and (b) a SEPARATE client-side bug — "for client view, I also went to R02, I get a blank when I click on the drawing" (screenshot: *"This drawing isn't available yet. It hasn't been released for your review."*). The first pass this round only tested (a) as Super Admin and missed (b) entirely — caught on review and retested properly.

**(a) Super Admin / TPS snapshot — ✅ CONFIRMED**, `point14-15-revision-snapshot-view.spec.ts`: tested on `2607-01-EL02` (Electrical, non-Primary-P&ID — directly covers Point 15). Opening R00 shows the *"Selected Revision: R00 — Read-Only... frozen historical snapshot"* banner + *"Current Revision: R01"* link, consistently across Overview, Linked Systems, Linked Objects, and Approval Details — each tab shows R00's own frozen data, not R01's. Revision History still shows the full R00+R01 chain. No upload/replace controls anywhere on the historical view.

**(b) Client-view — ✅ CONFIRMED FIXED**, `point14-15-client-view-revision-snapshot.spec.ts`: tested as Client role (`ROGGER_CLIENT`, scoped to client "Rogger Cliff" — project 2607-04, not 2607-01) on `2607-04-LA02`. Clicking to view a different revision (R00, Active) while R01 (Draft) was displayed correctly showed the same frozen-snapshot banner — **no blank/unavailable page**. The originally-reported client-side bug appears fixed.

**Navigation notes worth keeping for future client-role tests:**
- The Client role's "Drawing No." cell in "All Project Drawings" is plain text, not a clickable link — a drawing must be reached via the Approvals tab's own "Review" button instead (same register-only-navigation pattern already confirmed for TPS Engineers' "Approve" control).
- Client credentials in `.env` are scoped to one specific client ("Rogger Cliff" → projects 2607-04/2607-05) — they cannot access other clients' projects (e.g. 2607-01 "Volvo Spare"), so client-role tests must pick a target project matching the configured client account.

**Caveat:** the client-view test used R00 in "Active" status (not "Superseded"), since no genuinely superseded historical revision with client access existed as test data at the time. This exercises the same underlying revision-switch mechanism but isn't a byte-for-byte match of the PDF's exact scenario — worth a follow-up test once a fully superseded, client-visible revision exists.

## Open items still needing this treatment
Points 6, 12, 14, 15, 19, 22, 23, 25, 26, 27 have no dev response captured yet — same "comment → question/answer → relation to existing functionality" treatment should be applied to these once you have dev's take, so the tracker stays complete before this gets converted into a formal user story + test case doc.

## Dependency note
Point 16's fix is blocked on Point 14/15 (revision snapshot view) being implemented first — don't schedule 16 ahead of 14/15.

## New scope carved out this round (not in original 27, needs its own story)
- **Electrical File Format Settings** (from Point 9): Super Admin CRUD screen for the accepted electrical file-format allowlist.
- **Upload size cap removal/rework** (from Point 10): pending confirmation of a sane technical ceiling before removing the visible 100MB limit.
- **Non-active-revision download lockout + active-revision deep link** (from Point 16): download control hidden on non-active rows; "active" note becomes a link into that revision's snapshot.
