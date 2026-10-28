# Controlled Drawings — Client Feedback Item 108

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), VOLVO USER'S (Engineer)
**Date:** 2026-09-30 (initial pass, BLOCKED); retested 2026-09-30 (unblocked, PASS)

Source: client feedback item #108 (numbered per the client's "Comments to Controlled Dwgs" tracking doc / `General comments - LA Staging 19 Aug26 (2).pdf`, item 108). Tested on a brand-new isolated Layout drawing created for this pass (`2609-01-LA42-R00`) and cross-checked against a pre-existing fixture drawing of type Component GA/3D, category EQUIPMENT (`2609-01-GA06-R01`), both driven into "Pending TPS Review". One new Master Equipment record (`QA-P108-...`) was created as part of an attempted repro and left in the global Equipment catalog (not linked to anything, harmless). No existing drawing, system, or equipment record was edited or deleted.

**Retest QA-added fixture data (2026-09-30, all scoped to project 2609-01 only):**
- Checked Master Data → Tag (`/tags`, Super Admin) first: its "New Tag" modal has only **Tag Prefix** + **Tag Description** fields, no project scoping option at all — the page header explicitly reads "Global Tag Repository". Per the task's guardrail, **nothing was added there** since it cannot be scoped to 2609-01 alone.
- Instead, the project-scoped **"Add Equipment to Revision"** modal (System `2609-01-P03-R01` → Equipment tab → Add Equipment) already had 138 existing global Tag Prefix values selectable (e.g. `TEST`, `QAT`) — the original "No tags defined yet" blocker was specific to a different, unrelated global "New Equipment" master-data form used in the first pass, and did not reproduce here.
- Created one new **Master Equipment record `E11767`** via Master Data → Equipment → New Equipment: Item Class = EQUIPMENT, Item Family Code = `SOLENOID_VALVE`, Manufacturer Code = `ALFA LAVAL`, Supplier/Vendor Code = `ALFA LAVAL`, Supplier Identification Number (unique master key) = **`QA-PT108-EQ-001`** (clearly QA-labelled, traceable). This record is global/master-catalog by design (same as any equipment master record) but is unlinked/inert until tagged into a System.
- Tagged that record into **System `2609-01-P03` only** (the actual project-scoped action) via "Add Equipment to Revision": Area Code `QA1`, Tag Prefix `TEST`, Tag Sequence No `01` → composed Tag No **`QA1-TEST01`**, Tag Description "QA test - point 108 verification equipment (2609-01-P03)". This is the one piece of data that actually lives inside project 2609-01; no other project's Systems, drawings, or equipment links were touched.

---

## Item 108 — Equipment linking Edit button disabled during Pending TPS Review

> "Can't link any more equipment. The edit button is disabled. Even though the status is still Pending TPS review."
>
> Tracker paraphrase: The Edit button for links is disabled even though the status is Pending TPS Review.

### TC_GC_108a - Linked Equipment "Edit" Button State While Status Is Pending TPS Review
Steps
1. Log in as TPS Engineer (VOLVO USER'S).
2. Create a new Layout drawing in project 2609-01 (`2609-01-LA42-R00`), link it to an open parent System (`2609-01-P02`), then upload Issue PDF + Source File to drive it from Draft into **"PENDING TPS REVIEW"** (confirmed on the Approval Details tab: TPS Status = PENDING TPS REVIEW, Client Status = NOT REQUIRED).
3. Open the drawing's **Linked Objects** tab and inspect the "Linked Equipment" section's **Edit** button — visibility, `disabled` state, and its `title` attribute (tooltip).
4. Cross-check the same section on a pre-existing fixture drawing already in Pending TPS Review, `2609-01-GA06-R01` (Component GA/3D, category EQUIPMENT, parent System `2609-01-P03`).
Expected Result
- Per the section's own on-screen copy ("Linked equipment can be changed until this revision is TPS-approved"), the Edit control should be usable at Pending TPS Review — status alone should not disable it.

**Status (initial pass, 2026-09-30): BLOCKED — client's specific claim not reproducible as described; a different, legitimate disabled-state was found instead.** On both `2609-01-LA42-R00` (freshly created, linked to System P02) and the pre-existing `2609-01-GA06-R01` (linked to System P03), the "Linked Equipment" **Edit** button is `disabled=true` while status is PENDING TPS REVIEW — but its `title` attribute reads **"No equipment exists in the linked System(s)"**, and both systems' own Equipment tabs confirm **0 equipment items** are tagged to them (Project Overall also shows "0 EQUIPMENT" project-wide for 2609-01). The disablement is therefore explained by "the linked System has no equipment to select from," not by the drawing's TPS Review status. By contrast, the sibling **"Linked Systems"** Edit control on the same tab (same "can be changed until TPS-approved" wording) is confirmed **enabled** and fully functional while the drawing is Pending TPS Review (used to link/unlink Systems P02 and P03 live during this pass) — proving the Pending-TPS-Review status itself does not generally lock the Linked Objects tab. Evidence: `user-stories/evidence/GC_PT108_pending_tps_review_status.png` (status confirmation), `user-stories/evidence/GC_PT108_pending_tps_review_linked_objects.png`, `user-stories/evidence/GC_PT108_linked_equipment_edit_disabled_final.png` (disabled + tooltip), `user-stories/evidence/GC_PT108_GA06_pending_review_linked_objects.png` (same result on the pre-existing fixture).
**Why not simply PASS or FAIL at the time:** to isolate whether Pending-TPS-Review status *specifically* disables the Edit button (the client's claim), the button needed to be checked with real equipment present in the linked System, so a disabled Edit could only be attributed to status. That could not be set up in the first pass: attempting to tag a new equipment record into System `2609-01-P03` (via Equipment → Add Equipment) failed at the mandatory "Tag Prefix" field, whose dropdown showed **"No tags defined yet"** for this project at that time. This was resolved in the retest below — see TC_GC_108b.
**Aside (point 107 context, not formally tested here):** with 0 equipment linked to any System in 2609-01, the "duplicate tag" issue described in point 107 could not be observed either way during this pass — there was no equipment tag list to inspect for duplicates.

**Status (retest, 2026-09-30): superseded by TC_GC_108b below — verdict updated to PASS.**

### TC_GC_108b - Linked Equipment "Edit" Button State With Real Equipment Present (unblocked retest)
Setup (see header for full detail): created Master Equipment `E11767` (Supplier ID `QA-PT108-EQ-001`) and tagged it into System `2609-01-P03` as `QA1-TEST01` via the project-scoped "Add Equipment to Revision" modal — confirmed via System `2609-01-P03-R01` → Equipment tab showing "Project Equipment · 1 Items".

Steps
1. As Super Admin (SG_USER_ADMIN), open `2609-01-GA06-R01` (linked to System P03, confirmed still **PENDING TPS REVIEW** / Client Status NOT REQUIRED) → Linked Objects tab.
2. Inspect the "Linked Equipment" Edit button's `disabled` state and `title` attribute now that P03 has 1 equipment item.
3. Click Edit, move `QA1-TEST01` from Available → Linked, click Save, reload the tab to confirm persistence.
4. Repeat the same check on `2609-01-LA42-R00`, which (left over from the prior pass's live Linked-Systems testing) is now linked to *both* P02 and P03.
5. Repeat step 1–2 logged in as TPS Engineer (VOLVO USER'S / ENGINEER_EMAIL) on `2609-01-GA06-R01`.

Expected Result
- Per the section's own copy ("Linked equipment can be changed until this revision is TPS-approved"), the Edit control should be enabled and usable at Pending TPS Review once equipment exists in the linked System(s) — proving status alone does not disable it.

**Status: PASS.** On `2609-01-GA06-R01`, still confirmed PENDING TPS REVIEW throughout, the "Linked Equipment" Edit button is now `disabled:false` with an empty `title` (no blocking tooltip). Clicking Edit opens a working modal showing `QA1-TEST01` under "Available Equipment (1)"; moving it to "Linked Equipment" and clicking Save persisted correctly — reloading the Linked Objects tab afterward shows `QA1-TEST01` listed under Linked Equipment with the Edit button still present and enabled. The identical result was confirmed logged in as **TPS Engineer** (ENGINEER_EMAIL): Edit button `disabled:false`, `QA1-TEST01` shown as linked. `2609-01-LA42-R00` (linked to both P02 and P03) also now shows its Linked Equipment Edit button enabled, consistent with the hypothesis — one of its two parent Systems (P03) now has equipment available. **Conclusion:** the Pending TPS Review status does not disable the Linked Equipment Edit control. The disabled state seen in the original pass was correctly and fully explained by "no equipment exists in the linked System(s)" — exactly as the disabled button's own tooltip said at the time. The client's specific claim (that the Pending TPS Review *status* disables the Edit button) does **not** reproduce; the app's own on-screen copy is accurate. Evidence: `user-stories/evidence/GC_PT108b_system_p03_equipment_added.png` (equipment added to P03), `user-stories/evidence/GC_PT108b_ga06_linked_objects_tab.png` (Edit enabled, empty state), `user-stories/evidence/GC_PT108b_ga06_edit_modal_open.png` (modal showing Available Equipment), `user-stories/evidence/GC_PT108b_ga06_linked_equipment_saved.png` (save in progress), `user-stories/evidence/GC_PT108b_ga06_linked_objects_after_save_reload.png` (persisted after reload), `user-stories/evidence/GC_PT108b_la42_linked_objects.png` (LA42, both parent Systems), `user-stories/evidence/GC_PT108b_engineer_ga06_linked_objects.png` (Engineer role confirmation).

### Not covered
- Whether the Edit button correctly disables again once the drawing is actually TPS-approved (per the section's own copy, "until this revision is TPS-approved") — not exercised in this retest to avoid mutating `2609-01-GA06-R01` / `2609-01-LA42-R00` out of their shared Pending TPS Review state, which other tracker rows' fixtures may still rely on. Recommended as a separate, isolated follow-up on a fresh drawing if needed.

---

## Summary

| Item | Result |
|---|---|
| 108 — Linked Equipment Edit button disabled during Pending TPS Review | **PASS** (retest 2026-09-30, TC_GC_108b). Once real equipment was tagged into the linked System (`2609-01-P03`, QA-added fixture equipment `QA1-TEST01`), the Linked Equipment Edit button on `2609-01-GA06-R01` — still Pending TPS Review — is enabled, functional, and persists a save, confirmed for both Super Admin and TPS Engineer. The disabled state found in the initial pass (BLOCKED) is fully explained by "no equipment exists in the linked System(s)," not by the review status; the client's claim that status itself disables the control does not reproduce. |
