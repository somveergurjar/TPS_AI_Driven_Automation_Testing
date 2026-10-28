# Controlled Drawings — Client Feedback Item 107

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope), System **2609-01-P03 (PT94 VERIFICATION SYSTEM)** only
**Accounts used:** SG_USER_ADMIN (Super Admin)
**Date:** 2026-09-30

Source: client feedback item #107 (numbered per the client's "Comments to Controlled Dwgs" tracking doc / `General comments - LA Staging 19 Aug26 (2).pdf`, item 107): *"When equipment linking, there should be only unique tag number showing up. Below shows A1-ABV01 a total of 7 or 8 times."* The client's original screenshot showing the literal 7-8x repetition is not available — only this text description. Tracker paraphrase (row 107): "The tag list shows duplicates (A1-ABV01 appears 7–8 times). Show unique tags only."

This point was previously PARKED during the point 108 QA pass, because at that time project 2609-01 had **zero** equipment records anywhere, so there was no tag list to inspect for duplicates either way (see point 108's file, "Aside (point 107 context)"). Since then, point 108 created a real equipment fixture: Master Equipment **`E11767`** (Supplier ID `QA-PT108-EQ-001`), tagged into System **`2609-01-P03`** as **`QA1-TEST01`** (Area `QA1` / "QA POINT121 AREA"), and linked as "Linked Equipment" on drawing `2609-01-GA06-R01`.

**Setup/links added this round (all scoped to project 2609-01, System P03 only):**
- No second Master Equipment record was created — per the task guardrail, this round reused the existing `E11767` / `QA1-TEST01` tag and deliberately increased its **fan-out** (the number of places it's linked from) to make a duplicate-tag rendering bug more likely to surface, rather than inventing a new equipment record.
- Created one new, isolated Component GA/3D (category EQUIPMENT) drawing under System `2609-01-P03`, title `QA PT107 FANOUT <timestamp>`, drawing number **`2609-01-GA08-R00`** (status AWAITING FILE, left in Draft — not TPS-reviewed, no PDFs uploaded, harmless).
- Linked `QA1-TEST01` to `2609-01-GA08-R00` via its own Linked Objects → Linked Equipment → Edit → Save (confirmed persisted). This gives `QA1-TEST01` **two live drawing links** at once (`2609-01-GA06-R01` and the new `2609-01-GA08-R00`), on top of its one System-tag record and its one Area association — the exact kind of multi-join fan-out (equipment × drawings, equipment × areas) that a naive un-deduplicated query would be most likely to multiply in a list.
- (Note: the third drawing originally linked during point 108, `2609-01-LA42-R00`, has since become TPS-approved by a later round — its Linked Objects tab now reads "Linked equipment can no longer be changed — this revision has already been TPS-approved" and shows "No equipment linked to this drawing," so it could not be used as a second live link this round; `2609-01-GA08-R00` was created instead specifically to restore a genuine 2-drawing fan-out.)
- No existing drawing, System, Area, or equipment record was edited or deleted. The only master-data/global item still in the catalog is the pre-existing `E11767` from point 108 (not new).

---

## Item 107 — Equipment linking tag list shows duplicates

> "When equipment linking, there should be only unique tag number showing up. Below shows A1-ABV01 a total of 7 or 8 times."
>
> Tracker paraphrase: The tag list shows duplicates (A1-ABV01 appears 7–8 times). Show unique tags only.

### Reproduction plan
The client's report describes one tag number appearing 7-8 times in a single list/dropdown — most plausibly a rendering/query bug where a list is built by joining equipment against something that fans it out (once per drawing link, once per Area, once per spare-part association, etc.) instead of deduplicating by the equipment's own tag number. This round surveyed every place in the app where a list or dropdown of equipment tags is shown for project 2609-01 / System P03, checked each for duplication with the tag as it stood after point 108 (1 System-tag record, 1 Area, 1 drawing link), then deliberately added a second live drawing link (`2609-01-GA08-R00`) to increase the join fan-out, and re-checked every list again.

### TC_GC_107a - Master Data → Global Equipment List
Steps
1. As Super Admin, open Master Data → Equipment (`/equipment`, "Equipment List — Global Equipment Data", 11,629 records).
2. Filter the **Supplier Identification Number** column by `QA-PT108-EQ-001` (the unique master key for the fixture equipment).
3. Repeat after the fan-out escalation (TC_GC_107e's second drawing link added).

Expected Result
- Exactly one row (`E11767`) regardless of how many drawings/areas it is linked to elsewhere — this is the master catalog record, not a join view.

**Status: PASS.** Before the fan-out escalation: 1 row. After linking `QA1-TEST01` to a second drawing (`2609-01-GA08-R00`): still exactly **1 row** (confirmed via `table tbody tr` count = 1, and via the row's own text dump showing a single `E11767 / QA-PT108-EQ-001 / ALFA LAVAL / ... / EQUIPMENT / SOLENOID VALVE` record). No duplication. Evidence: `user-stories/evidence/GC_PT107_04_masterdata_equipment_list.png`, `GC_PT107_23_masterdata_supplierid_filtered.png` (post-fan-out, 1 row).

### TC_GC_107b - System P03 Revision "Equipment" Tab (Project Equipment) and "Added Equipment" Tab
Steps
1. Open System `2609-01-P03` → `2609-01-P03-R01` → **Equipment** tab ("Project Equipment" — the list of tags formally tagged into this System revision).
2. Open the **Added Equipment** tab ("Added Items" — the audit-style list of tag-to-location addition events for this revision).
3. Repeat both after the fan-out escalation (2nd drawing link added).

Expected Result
- `QA1-TEST01` / `E11767` appears exactly once in each list, since only one tag/addition event exists for this equipment in this System, regardless of how many drawings later link to that same tag.

**Status: PASS.** Both tabs show **"1 Items"** with a single `QA1-TEST01` / `E11767` row, both before and after the fan-out escalation — unchanged. Evidence: `user-stories/evidence/GC_PT107_01_system_p03_equipment_tab.png` (before), `GC_PT107_20_system_equipment_tab_after_fanout.png` (after, still 1), `GC_PT107_debug_added_equipment_tab.png` / `GC_PT107_27_added_equipment_tab_after_fanout.png` (Added Equipment tab, still 1 before and after).

**Note:** the "Add Equipment"/"Add Equipment to Revision" modal used in the point 108 round (to tag `E11767` into System P03 in the first place) was **not reachable again this round** — the Equipment tab's toolbar now only offers "Reset Filters / Export CSV / Columns," no "Add Equipment" button, and the Areas tab's single Area row (`QA1`) is not clickable into any add-equipment picker either. This looks like either a permission/workflow-state change since the point 108 round or a control that only appears in a different context; it was not investigated further since the task's guardrail is to avoid creating a second Master Equipment record, and the existing tag was already reusable for the fan-out plan without it. Flagging as a minor gap, not a point-107 finding.

### TC_GC_107c - System P03 "Areas" Tab (equipment-to-area association)
Steps
1. Open System `2609-01-P03-R01` → **Areas** tab ("Revision Areas").
2. Inspect the single Area row (`QA1` / "QA POINT121 AREA", the Area the fixture tag's prefix was composed under) for any duplicate rendering.

Expected Result
- One row per Area, no duplication tied to how many drawings/tags reference it.

**Status: PASS.** "1 Areas," single `QA1` row, unchanged before/after the fan-out escalation. No "Add Equipment" or equipment-picker control was reachable from this tab or from clicking the Area's own code link (it is not a clickable drill-in in the current build). Evidence: `user-stories/evidence/GC_PT107_07_areas_tab.png`, `GC_PT107_09_area_QA1_detail.png`.

### TC_GC_107d - System P03 "Drawings" Tab, "Linked To" Column (equipment × drawings join)
Steps
1. Open System `2609-01-P03-R01` → **Drawings** tab (System drawings and project drawings linked to this system) — this is the one list confirmed to be a genuine join across Drawings × Linked-Equipment.
2. Inspect the "Linked To" column for each drawing row, both before and after adding the second live equipment-drawing link (`2609-01-GA08-R00`).

Expected Result
- Each drawing row's own "Linked To" cell shows that drawing's own linked tag(s) once — not the same tag repeated multiple times within one cell, and not extra phantom rows for the same drawing.

**Status: PASS.** Before the escalation: 3 drawing rows (`P03` itself, `LA42`, `GA06`), with `QA06`'s "Linked To" cell showing `QA1-TEST01` once, `LA42`'s cell showing its own unrelated System-link chip, `P03`'s cell blank (—). After creating `GA08` and linking `QA1-TEST01` to it: **4 drawing rows**, and `QA1-TEST01` now appears in **two separate rows' own cells** (`GA06`'s and `GA08`'s) — each cell still shows it exactly **once**, which is the correct behaviour (2 distinct drawings each legitimately linked to the same tag is not the "same tag repeated in one list" bug the client described). No row or cell showed the tag duplicated within itself. Evidence: `user-stories/evidence/GC_PT107_10_2609_01_GA06_linked_objects.png` (pre-escalation Drawings-tab screenshot embedded a view of this column), `GC_PT107_21_system_drawings_tab_after_fanout.png` (post-escalation, 4 rows, tag correctly attributed once per relevant row).

### TC_GC_107e - Drawing "Linked Objects" → "Linked Equipment" Section + Edit Modal (Available/Linked Equipment picker)
This is the most likely candidate for the client's literal complaint — a picker/dropdown offering equipment to link to a drawing is exactly the kind of UI where a naive per-join-row query would show the same tag repeated.

Steps
1. Open `2609-01-GA06-R01` (pre-existing fixture, already linked to `QA1-TEST01`) → Linked Objects tab → inspect "Linked Equipment" display, then click **Edit** to open the Available/Linked Equipment picker modal.
2. Repeat on the newly created `2609-01-GA08-R00` after linking `QA1-TEST01` to it.
3. Repeat the check on `2609-01-GA06-R01` a second time **after** `QA1-TEST01` had been linked to two drawings simultaneously (GA06 + GA08) — the fan-out condition — to see whether the picker's "Available Equipment" or "Linked Equipment" list on one drawing starts listing the tag multiple times once it's linked elsewhere too.
4. Also checked `2609-01-LA42-R00` (the drawing used for this same fixture during the point 108 round) — found it has since become TPS-approved, so its Linked Equipment Edit control is locked ("Linked equipment can no longer be changed — this revision has already been TPS-approved") and shows "No equipment linked to this drawing" — not usable as a repro surface this round.

Expected Result
- `QA1-TEST01` appears exactly once in the Available/Linked Equipment picker on each drawing, regardless of how many other drawings it is also linked to.

**Status: PASS.** On `2609-01-GA06-R01`: Edit button enabled, modal shows `QA1-TEST01` once, both before and after the fan-out escalation (linking it to GA08 as well did not cause it to appear twice on GA06's own picker). On the new `2609-01-GA08-R00`: same result — `QA1-TEST01` appeared once in the picker, was moved to Linked, saved, and persisted correctly on reload, still showing once. `2609-01-LA42-R00` is TPS-approved and its Edit control is correctly locked (consistent with point 108's finding on the same status rule), so it could not be used as an additional repro surface. Evidence: `user-stories/evidence/GC_PT107_11_2609_01_GA06_edit_modal.png` (pre-escalation), `GC_PT107_16_new_drawing_edit_modal.png` / `GC_PT107_17_after_click_qa1.png` / `GC_PT107_18_after_save.png` (GA08 linking flow), `GC_PT107_22_2609_01_GA06_edit_modal_after_fanout.png` and `GC_PT107_22_2609_01_GA08_edit_modal_after_fanout.png` (post-escalation, both still show the tag once), `GC_PT107_10_2609_01_LA42_linked_objects.png` (LA42 locked, no equipment linked).

### TC_GC_107f - Global Search
Steps
1. Use the left-nav "Global Search" and search for `QA1-TEST01`.

Expected Result
- If the tag is indexed at all, it should return one result per underlying record, not duplicates.

**Status: Inconclusive / not applicable.** The search returned **zero** results for `QA1-TEST01` — Global Search does not appear to index equipment tag numbers at all in this build (or requires a different search trigger/permission than tried). Since there is nothing to deduplicate, this location is not a candidate for the client's reported bug and was not investigated further. Evidence: `user-stories/evidence/GC_PT107_24_global_search.png`.

### TC_GC_107g - Spare Parts Tab (equipment × spare-part join) and Add Drawing Modal (equipment picker at drawing-creation time)
Steps
1. Open System `2609-01-P03-R01` → **Spare Parts** tab, to check whether equipment-to-spare-part linking exists as another possible fan-out join.
2. Open the **Add Drawing** modal from the System's Drawings tab (Type = Component GA/3D, Category = EQUIPMENT, matching `GA06`/`GA08`'s own type) to check whether drawing creation itself offers an equipment-tag picker.

Expected Result
- If either surface exists and lists equipment tags, check for duplication; if the surface doesn't exist or doesn't list tags, that's a valid "not applicable" finding.

**Status: Not applicable / no duplication surface found.** The Spare Parts tab reads **"No spare parts yet — Spare parts linked to equipment in this revision will appear here"** — zero spare parts exist under System P03, and no "Add" control was found that would let this round create one within the 2609-01 guardrail without adding more unrelated master data, so this join could not be exercised. The Add Drawing modal has no equipment-tag select/picker field at all (Title, Drawing Type, Category, Scope, Origin, Revision, Client Approval Required, Link to System — equipment is linked afterward via Linked Objects, not at creation time), so it is not a candidate surface either. Evidence: `user-stories/evidence/GC_PT107_26_spare_parts_tab.png`, `GC_PT107_25_add_drawing_modal_fields.png`.

---

## Conclusion

Across every place in the app where project 2609-01 / System P03's equipment tags are listed or picked — the global Master Data Equipment catalog, the System revision's own Equipment and Added Equipment tabs, the Areas tab, the System's Drawings tab "Linked To" join column, and the per-drawing Linked Equipment display/Edit picker on two different drawings — the fixture tag `QA1-TEST01` (`E11767`) rendered **exactly once** in every list, both in its original point-108 state (1 System-tag record, 1 Area, 1 drawing link) and after this round deliberately escalated its fan-out to 2 simultaneous live drawing links (the join dimension considered most likely to trigger a naive un-deduplicated query, matching the client's "equipment linking" framing). No list anywhere showed the tag repeated, let alone 7-8 times.

**This does not disprove the client's report** — their screenshot showed a different tag (`A1-ABV01`) with a much higher fan-out (7-8x) than could be reconstructed here without violating the single-equipment-record guardrail or fabricating a scenario not evidenced by the available description. But within the reproduction attempted — genuine multi-drawing linking of one real equipment tag, checked across every list surface found in the app — the duplication described does not reproduce on current staging.

---

## Summary

| Item | Result |
|---|---|
| 107 — Equipment linking tag list shows duplicates | **PASS — not reproducible** with the available data and a genuine attempt to trigger it. Surveyed 7 distinct list/picker surfaces for equipment tags under project 2609-01 / System P03 (TC_GC_107a–g): global Equipment catalog, System Equipment/Added Equipment tabs, Areas tab, System Drawings-tab join column, and the Linked Equipment Edit picker on 2 different drawings. Reused the existing fixture tag `QA1-TEST01` and deliberately escalated its fan-out from 1 to 2 simultaneous live drawing links (new fixture drawing `2609-01-GA08-R00` created and linked for this purpose) — the tag rendered exactly once everywhere, before and after. Two surfaces (Spare Parts join, Global Search) were checked but found not applicable (empty / not indexed). Not a false positive: the specific 7-8x repetition described by the client could not be reconstructed without a higher fan-out than this round's guardrails allowed to build from a single tag. |
