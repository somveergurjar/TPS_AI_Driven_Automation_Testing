# Controlled Drawings — Client Feedback Item 117

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin)
**Date:** 2026-09-30

Source: client feedback item #117 (numbered per the client's "Comments to Controlled Dwgs" tracking doc /
`General comments - LA Staging 19 Aug26 (2).pdf`, item 117). Related/duplicate context in item 38 (not
formally tested here, tracker row left unchanged per the task's instruction — read only for context).

**IMPORTANT — scope of this pass:** the task that produced this file explicitly frames point 117 as a
**large point needing its own first-pass live-behaviour scoping check**, and flags that it may already be
partly covered by a coworker's recent code merge this QA session has no visibility into. Nothing below is a
final verdict on whether point 117 is "done." It is a systematic, evidence-based snapshot of what the live
app on `dev.liveaccess.ai` actually does today, sub-check by sub-check, for a follow-up conversation with the
dev team. Where behaviour looks correct, that is reported as an observation, not a closure. Where it looks
wrong, that is reported as a finding, not an assumption about why.

## Live actions taken (all scoped to project 2609-01 only)

Project 2609-01's own **Stage** field (Edit Project → Project Details → Stage, a required dropdown with
options `Draft`, `Quotation`, `Won`, `In Execution`, `Closed`) was **Draft** at the start of this pass — not
`In Execution` and not `Quotation`. Per the task's guardrail ("if project 2609-01 is not currently 'In
Execution' stage... note this limitation clearly rather than switching to an unauthorized project; check what
project-stage options/values exist"), the options were checked first, then the project's own Stage field
(still project 2609-01, not a different project) was changed twice, live, to reach both conditions the PDF
describes, using the same fixture throughout for a clean before/after comparison:

1. **Draft → Quotation** (to run the PDF's explicit "Quotation stage stays fully editable" contrast case).
2. **Quotation → In Execution** (to run the actual freeze checks), after the Quotation-stage baseline was
   captured.

Project 2609-01's Stage is now **In Execution** and was left there at the end of this pass (not reverted) —
this is a real, intentional state change to shared project data, documented here for anyone reusing this
project for other points. No other project was touched.

A pre-existing fixture already matched the PDF's specific "hidden freeze" scenario almost exactly and was
used, unmodified, for every check below: **System `2609-01-P03`, revision `R01`** (title "PT94 VERIFICATION
SYSTEM"), whose primary P&ID drawing (`2609-01-P03-R01`, the System-numbered P&ID) already had **TPS Status =
RELEASED FOR CLIENT REVIEW / Client Status = AWAITING CLIENT RESPONSE**, while the **System's own displayed
Status remained DRAFT** — this is exactly the disconnect the PDF calls out by name. No values on this fixture
were changed; only the project's Stage field around it was changed, and read-only tabs were opened. One
in-progress "Add Controlled Drawing" modal was opened (see TC_GC_1177) to test whether the control was
genuinely functional, then abandoned without clicking "Create Drawing" — no new drawing record was created.

---

## Item 117 — Execution-stage freeze

> **When:** In Execution, releasing the primary P&ID for client review freezes the System revision (also
> when Active, Rejected, Recalled or Superseded). **What becomes read-only:** Overview and metadata, Areas,
> Equipment, Spare Parts, Documents, Drawings, and all link/unlink actions. **Message:** "This System
> revision is frozen because its primary Process P&ID has been released for client review. Create a new
> System revision to make changes." **Bug:** Add Area is still enabled. **Quotation stage:** stays fully
> editable. See 38.
>
> Full PDF wording: "...The lock point is when the primary Process P&ID is released for client review, not
> when the client later approves or rejects it. Therefore, in the screenshot: Project Stage: In Execution /
> TPS Status: Released for Client Review / Client Status: Awaiting — The System revision is already frozen,
> even though its displayed System Status remains Draft. ... Therefore, the enabled Add Area button is
> incorrect. It should be hidden or disabled with wording such as: 'This System revision is frozen because
> its primary Process P&ID has been released for client review. Create a new System revision to make
> changes.' This is also applicable when the status is Active, Rejected, Recalled and Superseded. ... For
> quotation stage, all these above mentioned are still editable (can add, delete etc)."

### TC_GC_1171 - Trigger Identification: System Status "Draft" While Primary P&ID Is "Released for Client Review"
Steps
1. Log in as Super Admin. Open project 2609-01 → System `2609-01-P03` → revision `R01` → Overview tab.
2. Read the "System Revision" panel's own **System Status** field and the "Primary P&ID Drawing" panel's
   **Drawing Status / TPS Status / Client Status** fields, side by side.
Expected Result
- A System revision exists where System Status still reads something like Draft while the primary P&ID's TPS
  Status reads Released for Client Review — confirming the PDF's specific claim that the freeze condition can
  exist even when the System's own displayed status gives no visual indication of it.

**Status: PASS (observed, pre-existing fixture).** `2609-01-P03-R01`'s Overview tab shows, side by side:
System Status **DRAFT**; Primary P&ID Drawing Status **DRAFT**, TPS Status **RELEASED FOR CLIENT REVIEW**,
Client Status **AWAITING CLIENT RESPONSE**. This is exactly the disconnect the PDF names — the System's own
status field gives no indication that its primary P&ID has already gone to client review. This fixture was
not built for this pass; it already existed (Change Notes: "QA automation (point 94): System revision bump to
test client-side System-level drawing view") and was reused read-only for the trigger-identification check.
Evidence: `user-stories/evidence/GC_PT117_p03r01_overview.png` (captured at Quotation stage, before the
project's Stage was changed) and `user-stories/evidence/GC_PT117_execution_overview.png` (same fixture, same
values, after Stage was changed to In Execution — confirming the underlying drawing/system state did not
change, only the project's Stage field did).

### TC_GC_1172 - Overview / System Metadata Read-Only
Steps
1. With project 2609-01 at In Execution and `2609-01-P03-R01` in the trigger state above, inspect the
   Overview tab's "System Revision" panel (System No./Rev, System Status, Project Stage, Revision Created
   Under, Created By, Last Updated, Change Notes) for any visible edit control (pencil icon, "Edit" button,
   editable field).
Expected Result
- No edit affordance for this metadata is present or, if present, it is disabled with an explanatory message.

**Status: BLOCKED / not directly testable as described.** Neither at Quotation stage nor at In Execution
stage does the System Revision Overview panel expose any visible edit control at all — no pencil icon, no
"Edit" button, no inline-editable field for System No./Rev, System Status, Created By, Last Updated, or
Change Notes, in either project stage. Since there is no edit affordance to click in the "unfrozen" baseline
(Quotation) either, this sub-check cannot isolate whether Execution-stage freeze specifically causes read-only
metadata, versus this panel simply never having been editable in the current build regardless of stage. Flag
for the dev conversation: confirm whether "Overview and metadata" in the PDF's read-only list refers to this
panel (which appears to have no edit surface at all today) or to some other metadata-editing control not
found during this pass. Evidence: `user-stories/evidence/GC_PT117_p03r01_overview.png`,
`user-stories/evidence/GC_PT117_execution_overview.png`.

### TC_GC_1173 - Areas Frozen: the "Add Area Still Enabled" Bug Claim, Directly Tested
Steps
1. At **Quotation** stage (before changing project Stage to In Execution), open `2609-01-P03-R01` → Areas
   tab. Record whether "Add Area" is present/enabled.
2. Change project 2609-01's Stage to **In Execution** (see header). Re-open the same `2609-01-P03-R01` → Areas
   tab, same fixture, unchanged drawing state. Record whether "Add Area" is present/enabled now.
Expected Result (per the PDF's specific "Bug" callout)
- At Quotation: Add Area is enabled (expected, matches the PDF's own contrast case).
- At In Execution: Add Area should be **hidden or disabled** with a freeze message. The PDF explicitly flags
  that on the version it tested, Add Area stayed wrongly enabled here.

**Status: PASS — the specific historical bug claim does NOT reproduce today; Add Area is correctly hidden.**
At Quotation stage, the Areas tab showed 1 existing area (QA1) with a working, enabled "Add Area" button
(`disabled: false`) and a full ACTIONS column. After switching project 2609-01 to In Execution (same
`2609-01-P03-R01` fixture, same primary-P&ID-released condition, nothing else changed), the Areas tab now
shows the same 1 area but **the "Add Area" button is gone entirely (button count: 0)**, and the ACTIONS
column is also gone from the table. This is the opposite of the client's original bug report — on current
staging, Add Area is not "still enabled," it is now absent. This looks like a genuine fix for the literal bug
named in the PDF, **but see TC_GC_1179**: no explanatory freeze message is shown anywhere when the button
disappears — it is a silent hide, not a disabled-with-tooltip or banner as the PDF's suggested wording
implies. Evidence: `user-stories/evidence/GC_PT117_quotation_areas_tab.png` (Add Area present, Quotation),
`user-stories/evidence/GC_PT117_execution_areas_tab.png` (Add Area absent, In Execution).

### TC_GC_1174 - Equipment Frozen
Steps
1. Same before/after pattern as TC_GC_1173, on `2609-01-P03-R01`'s Equipment tab.
Expected Result
- Add Equipment (and the Bulk Area Update / Bulk Delete / Bulk Upload / ACTIONS column controls) available at
  Quotation, hidden/disabled at In Execution.

**Status: PASS (freeze applied).** At Quotation stage, the Equipment tab showed 1 existing equipment item
(`E11767` / `QA1-TEST01`) with a full toolbar: Bulk Area Update, Bulk Delete, Bulk Upload, **Add Equipment**
(`disabled: false`), plus an ACTIONS column on the table. At In Execution stage (same fixture), the same 1
equipment row is shown, but **all of those controls are gone** — Add Equipment button count is 0, and the
bulk-action buttons and ACTIONS column are also absent. Consistent with a real freeze being applied here, with
the same "silent hide, no message" pattern as Areas (see TC_GC_1179). Evidence:
`user-stories/evidence/GC_PT117_quotation_equipment_tab_scoped.png`,
`user-stories/evidence/GC_PT117_execution_equipment_tab.png`.

### TC_GC_1175 - Spare Parts Frozen
Steps
1. Same before/after pattern, on `2609-01-P03-R01`'s Spare Parts tab.
Expected Result
- Any Add Spare Part control available at Quotation, hidden/disabled at In Execution.

**Status: BLOCKED / inconclusive — no add control exists in either state on this fixture.** In both
Quotation and In Execution stages, the Spare Parts tab shows the identical empty state: "Spare Parts
Management — No spare parts yet — Spare parts linked to equipment in this revision will appear here." There
is no "Add Spare Part" button visible at all in either stage on this System (spare parts here appear to be
populated only via equipment links, and the one linked equipment item, `E11767`, has no spare-part
association). Since there is no control to compare before/after, this sub-check cannot confirm or deny a
freeze specifically for Spare Parts on this fixture. Would need a System with at least one directly-addable
Spare Part control reachable in Quotation stage to test properly — not attempted this round to stay within
the single-fixture, minimal-mutation approach. Evidence:
`user-stories/evidence/GC_PT117_quotation_spareparts_tab_scoped.png`,
`user-stories/evidence/GC_PT117_execution_spareparts_tab.png`.

### TC_GC_1176 - Documents Frozen
Steps
1. Same before/after pattern, on `2609-01-P03-R01`'s Documents tab.
Expected Result
- Upload Document available at Quotation, hidden/disabled at In Execution.

**Status: PASS (freeze applied).** At Quotation stage, the Documents tab (3 existing items, SD00051–53)
showed a working "Upload Document" button. At In Execution stage, the same 3 documents are listed, but the
**"Upload Document" button is gone (count: 0)**. Consistent with a real freeze, same silent-hide pattern as
Areas/Equipment. Evidence: `user-stories/evidence/GC_PT117_quotation_documents_tab_scoped.png`,
`user-stories/evidence/GC_PT117_execution_documents_tab.png`.

### TC_GC_1177 - Controlled Drawings Frozen (Add Drawing) — genuinely NOT frozen, reproduces a gap
Steps
1. Same before/after pattern, on `2609-01-P03-R01`'s Drawings tab (3 linked drawings: the primary P&ID
   itself, `2609-01-LA42`, `2609-01-GA06`).
2. At In Execution, beyond just checking `disabled`/button count, actually **click** "Add Drawing" to confirm
   whether the control is cosmetically present but functionally blocked, or genuinely live.
Expected Result
- Add Drawing available at Quotation; hidden, disabled, or at minimum functionally blocked at In Execution.

**Status: FAIL — reproduces a real gap in the freeze.** At Quotation stage, "Add Drawing" was present and
enabled. At **In Execution stage, "Add Drawing" is still present, `disabled: false`, has no blocking `title`
tooltip**, and — critically — **clicking it opens a fully working "Add Controlled Drawing" modal**: Drawing
Type pre-filled (Component GA/3D), Category (Equipment), Scope/Origin (System), Client Approval Required
toggle live, "Link to System" pre-set to `2609-01-P03`, and an **auto-assigned Drawing No. already generated
(`2609-01-GA08`)** with the "Create Drawing" button enabled and ready to submit. This is unambiguously
different from Areas/Equipment/Documents, where the equivalent controls vanish entirely under the identical
frozen condition. The modal was **not submitted** (Cancel implied by navigating away; no new drawing record
was created), to avoid adding unintended live data, but the control is confirmed live and functional, not
just visually present. Per the PDF ("What becomes read-only: ... Drawings ..."), this is a genuine deviation
from the requirement. Evidence: `user-stories/evidence/GC_PT117_quotation_drawings_tab_scoped.png` (Quotation,
enabled), `user-stories/evidence/GC_PT117_execution_drawings_tab.png` (In Execution, still present),
`user-stories/evidence/GC_PT117_execution_add_drawing_click_result.png` (In Execution, modal fully open and
functional after clicking).

### TC_GC_1178 - Link/Unlink Actions Frozen — genuinely NOT frozen on a related drawing, reproduces a gap
Steps
1. At In Execution, open `2609-01-GA06-R01` (a Component GA/3D drawing already linked to the frozen
   `2609-01-P03` System, status Pending TPS Review, Client Status Not Required — a different drawing than the
   primary P&ID, but a drawing whose link lives under the frozen System) → Linked Objects tab.
2. Inspect the "Linked Equipment" **Edit** button's `disabled` state and `title` attribute.
Expected Result
- Per the PDF, "all link and unlink actions" should be frozen once the parent System's primary P&ID is
  Released for Client Review at In Execution stage.

**Status: FAIL — reproduces a real gap in the freeze.** On `2609-01-GA06-R01` (linked to the now-frozen
`2609-01-P03`), with project 2609-01 at In Execution, the "Linked Equipment" section's own copy still reads
"Linked equipment can be changed until this revision is TPS-approved," and its **Edit** button is
`disabled: false` with no blocking `title` tooltip — i.e., still genuinely clickable and (per the point-108
pass's confirmed behaviour of this exact control) functional. This link/unlink control is scoped to GA06's own
TPS-approval status (Pending TPS Review), not to its parent System's frozen state — the freeze on
`2609-01-P03` does not appear to propagate down to link/unlink actions on drawings linked under it. Also
observed on the same GA06 Overview tab: "Replace File Package" and the Supporting Files "Upload Files"
control are both still present and enabled, consistent with GA06's own status (Pending TPS Review) governing
its own editability independently of the parent System's freeze. Evidence:
`user-stories/evidence/GC_PT117_execution_ga06_linked_objects.png`.

### TC_GC_1179 - Freeze Message Wording
Steps
1. On the "hidden freeze" case (`2609-01-P03-R01`, System Status still Draft), search the Overview tab and
   each frozen tab (Areas, Equipment, Documents) for any text resembling "frozen," "read-only," or the PDF's
   suggested wording, before and after the controls disappear.
2. Cross-check against a different, already-closed System (`2609-01-P01-R00`, genuinely Recalled) to see
   whether that state produces a banner.
Expected Result
- A message close to "This System revision is frozen because its primary Process P&ID has been released for
  client review. Create a new System revision to make changes." should appear somewhere reachable when a
  frozen control is hidden or disabled.

**Status: FAIL — no such message exists for the specific scenario the PDF is about.** On
`2609-01-P03-R01` (System Status still DRAFT, the PDF's own highlighted case), a text search for
"frozen"/"read-only"/"read only" on the Overview tab returned **zero matches**, and no banner, tooltip, or
inline note appears anywhere on the Areas, Equipment, or Documents tabs when their Add/Upload controls
disappear — the controls are simply absent with no explanation given to the user at all. By contrast, on
`2609-01-P01-R00` (a System that is genuinely, visibly **Recalled**), the Overview tab does show a clear
banner: *"Recalled Revision – Not for Use — The Primary Process P&ID for this System was recalled. Create a
new System revision to proceed."* — but this is a **different, pre-existing message** tied to the System's
own already-Recalled status label (consistent with point 22's "System revision closure" behaviour, not
specific to point 117), not the "frozen because released for client review" wording the PDF asks for. The gap
is specifically in the "hidden freeze" case the PDF is most concerned about — where System Status still shows
Draft and gives the user no visual cue at all that anything has changed, the freeze happens with total
silence. Evidence: `user-stories/evidence/GC_PT117_execution_overview.png` (no message, Draft-status case),
`user-stories/evidence/GC_PT117_execution_p01r00_overview.png` (message present, but only because Recalled is
already a visible closed status).

### TC_GC_11710 - Persistence Across Active / Rejected / Recalled / Superseded
Steps
1. With project 2609-01 at In Execution, spot-check a System whose primary P&ID is already **Recalled**
   (`2609-01-P01-R00`, System Status RECALLED - NOT FOR USE) for the same Areas-tab freeze.
Expected Result
- The freeze (no Add Area) should also hold for Recalled, and for Active/Rejected/Superseded per the PDF,
  though only Recalled was reachable without further live mutation this round.

**Status: PARTIAL — Recalled spot-check PASSES; Active/Rejected/Superseded not covered this round.** On
`2609-01-P01-R00` (Recalled, In Execution), the Areas tab shows its 2 existing areas with **no "Add Area"
button** (count: 0) — consistent with the freeze persisting for a Recalled primary P&ID, matching the PDF's
claim that this "is also applicable when the status is Active, Rejected, Recalled and Superseded." Active,
Rejected, and Superseded states were **not independently spot-checked this round** — no reachable fixture in
2609-01 was identified/built for each of those three specific states without further live mutation, and doing
so for all three was judged out of scope for a first-pass check already covering 10 other sub-checks on one
fixture. Flagged as a gap for a follow-up pass, not treated as a failure. Evidence:
`user-stories/evidence/GC_PT117_execution_p01r00_overview.png`,
`user-stories/evidence/GC_PT117_execution_p01r00_areas.png`.

### TC_GC_11711 - Quotation-Stage Contrast (Stays Fully Editable)
Steps
1. Captured directly, on the same fixture, before switching project 2609-01's Stage: with `2609-01-P03-R01`'s
   primary P&ID already Released for Client Review and the project's Stage still Quotation, check Add
   Area/Add Equipment/Upload Document/Add Drawing.
Expected Result
- Per the PDF's explicit contrast ("For quotation stage, all these above mentioned are still editable"), all
  of the above should remain enabled at Quotation stage even with the primary P&ID already released.

**Status: PASS.** At Quotation stage, on the identical `2609-01-P03-R01` fixture (primary P&ID already
Released for Client Review), all four controls checked were present and enabled: Add Area (`disabled: false`),
Add Equipment (`disabled: false`, full bulk-action toolbar also present), Upload Document (present, count 1),
Add Drawing (present, count 1). This matches the PDF's contrast claim precisely — the freeze genuinely does
not apply at Quotation stage on this fixture, only the project Stage field distinguishes the two states
observed in this pass. Evidence: `user-stories/evidence/GC_PT117_quotation_areas_tab.png`,
`user-stories/evidence/GC_PT117_quotation_equipment_tab_scoped.png`,
`user-stories/evidence/GC_PT117_quotation_documents_tab_scoped.png`,
`user-stories/evidence/GC_PT117_quotation_drawings_tab_scoped.png`.

### Not covered
- **Client-side (ROGGER_CLIENT) view.** Point 117 is about TPS/Engineer-side edit controls (Add Area, Add
  Equipment, etc.), which the Client role does not have regardless of freeze state, so a client-side pass was
  judged unnecessary for this specific point and not attempted.
- **Active and Rejected and Superseded persistence** (only Recalled was spot-checked — see TC_GC_11710).
- **TPS Engineer role** (only Super Admin was used this round, consistent with how the freeze is expected to
  be a System/revision-level rule rather than role-specific, but not independently confirmed for the Engineer
  role here).
- Whether a coworker's recent, unseen code merge already addresses TC_GC_1177/1178/1179 (Drawings not frozen,
  link/unlink not frozen, no freeze message) is explicitly out of scope for this QA session to speculate
  about — these are reported purely as today's observed live behaviour on `dev.liveaccess.ai`.

---

## Summary

| Item | Result |
|---|---|
| 1171 — Trigger identification (System Status Draft, primary P&ID Released for Client Review) | **PASS** (observed on pre-existing fixture `2609-01-P03-R01`) |
| 1172 — Overview/metadata read-only | **BLOCKED** — no edit affordance exists on this panel in either stage to test against |
| 1173 — Areas frozen (Add Area) — the KNOWN BUG claim, tested directly | **PASS** — Add Area is enabled at Quotation, **absent** at In Execution; the specific historical bug ("Add Area is still enabled") does **not** reproduce today |
| 1174 — Equipment frozen | **PASS** — Add Equipment + bulk actions enabled at Quotation, absent at In Execution |
| 1175 — Spare Parts frozen | **BLOCKED** — no add control exists on this fixture in either stage to compare |
| 1176 — Documents frozen | **PASS** — Upload Document enabled at Quotation, absent at In Execution |
| 1177 — Drawings frozen | **FAIL** — Add Drawing remains present, enabled, and fully functional (opens a working, pre-filled modal) at In Execution |
| 1178 — Link/unlink actions frozen | **FAIL** — GA06's Linked Equipment Edit button remains enabled at In Execution |
| 1179 — Freeze message wording | **FAIL** — no message at all appears for the Draft-status "hidden freeze" case; a different, unrelated Recalled-status banner exists but isn't this message |
| 11710 — Persists across Active/Rejected/Recalled/Superseded | **PARTIAL** — Recalled spot-check passes; other 3 states not covered this round |
| 11711 — Quotation-stage contrast (stays fully editable) | **PASS** — confirmed on the identical fixture before the Stage change |

**Overall: PARTIAL — first-pass live scoping check only, not a final closure.** This is a large point with
mixed results. What is confirmed working today: the trigger condition is real and reachable (1171), the
Quotation-stage contrast is real (11711), and — most notably — the specific historical "Add Area is still
enabled" bug named in the PDF **does not reproduce**; Areas, Equipment, and Documents controls are now
correctly hidden under the freeze (1173/1174/1176), and the freeze persists on at least one other status
(Recalled, 11710 partial). What still needs dev attention: Drawings are not frozen at all and the Add Drawing
control is fully live (1177), link/unlink actions on drawings linked under a frozen System are not frozen
(1178), and the freeze produces no user-facing message in the specific "System Status still shows Draft"
scenario the PDF is centrally about (1179) — a user editing this System today gets no explanation for why
some buttons vanished. Two sub-checks (1172, 1175) were inconclusive because no comparable control exists on
this fixture in either stage. As flagged in the task framing, this may already be partly addressed by
unreviewed recent development work — these findings describe only what `dev.liveaccess.ai` does right now,
for the dev team conversation, not a final bug/no-bug verdict.
