# Document Module — Enhancement Test Plan
Source requirement doc: `specs/documentModuleUpdation.md`

## Overview
This plan covers the new client-requested enhancements to the Documents / Controlled Drawings module (Master, Project, System uploads): the new `Provided By` field, common `Document ID` sequencing, `Supporting Files/ Photo`, the `Visibility` access hierarchy, `Expiry / Due Date` for certificates, the `Tags → Keywords` rename and suggested-keyword workflow, `Origin`/`Scope` relabeling and visibility, Master-doc appearance rules, linking restrictions, and duplicate-upload warnings.

Order of execution: **Functional → Negative → Edge Cases** (matches this document's section order).

### Assumptions
- All UI label text asserted below must match the requirement doc verbatim: `Document ID`, `Document Name`, `Origin`, `Scope`, `Linked To`, `Category`, `Document Type`, `Provided By`, `Supplier`, `Supplier Document ID`, `Keywords`, `Visibility`, `Revisions`, `Expiry / Due Date`, `Supporting Files/ Photo`, `Remarks / Summary`. Any mismatch (e.g. leftover `Tags` or `Source` label) is a defect, not a test-plan error.
- Note: the source doc uses `Document ID` in the field table but `Doc ID` once in note (b). Treat both as referring to the same field — flag to the client/dev if the UI itself shows two different labels in two places.
- Tests must **never modify or delete pre-existing/production document records**. Every test creates its own uniquely-named document (e.g. `TEST-DOC-<CASE>-<timestamp>`) and cleans it up after verification, exactly like the existing client/tag module suites.
- Requires at least one test user per role: TPS internal user, SuperAdmin, and two client users on two different projects (Client A / Project A, Client B / Project B) to validate the Visibility + Project-wall rules.
- Requires at least one Certificate-type Document Type and one content-rich Document Type (e.g. Troubleshooting Guide, Knowledge Base) configured in the environment.
- "Upload form" below means whichever of the three entry points is under test: **Project Upload**, **System Upload**, or **Master Upload** — repeat the case once per applicable context unless noted otherwise.

---

## A. FUNCTIONAL TEST CASES

### A1. Revisions & Document ID

**TC-DMU-01 — First revision is Rev 0**
**Steps:**
1. Log in and open Project Upload. Create `TEST-DOC-01-PRJ-<timestamp>` with mandatory fields filled and save.
2. Repeat step 1 on System Upload with `TEST-DOC-01-SYS-<timestamp>`.
3. Repeat step 1 on Master Upload with `TEST-DOC-01-MST-<timestamp>`.
4. Open each saved document and check the Revision value.
**Expected Result:** All three documents show `Rev 0` as the first revision.

**TC-DMU-02 — Document ID auto-generates**
**Steps:**
1. Open Project Upload, fill mandatory fields, save.
2. Confirm the `Document ID` field was populated automatically and was not editable before save.
3. Repeat for System Upload and Master Upload.
**Expected Result:** `Document ID` is present, non-blank, and read-only in all three contexts.

**TC-DMU-03 — Common Document ID sequence across contexts**
**Steps:**
1. Note the current highest `Document ID` in the system (any context).
2. Create one document each in Project, System, and Master uploads, one after another.
3. Record the `Document ID` assigned to each.
**Expected Result:** IDs increment from one shared running sequence — no two of the three share the same ID, and none restart from a low number scoped to its own context.

**TC-DMU-01a — Revision History tab shows full revision details after document creation**
**Steps:**
1. Create a document (any context), uploading one file as the Main Document/first revision, and save successfully.
2. Open the saved document and go to the `Revision History` tab.
**Expected Result:** A `Create New Revision` button is visible above the table. The table lists one row with: `Revision` = `Rev0` tagged with a `LATEST` badge, `File Name` matching the uploaded file, `Uploaded By` showing the acting user, `Uploaded On` showing a valid timestamp, and an `Action` column with a working download control.

**TC-DMU-04 — Revisions auto-managed**
**Steps:**
1. Open an existing (test) document and note current revision number.
2. Upload a new revision of the same document.
3. Reopen the document and check the Revisions field/history.
**Expected Result:** Revision number auto-increments (e.g. Rev 0 → Rev 1); the field itself is not manually editable.

### A2. Core Header Fields

**TC-DMU-05 — Document Name required**
**Steps:**
1. Open Project Upload, leave `Document Name` blank, fill other mandatory fields, click Save.
2. Repeat for System Upload and Master Upload.
**Expected Result:** Field is marked required (e.g. `*`), accepts free text when filled, and forms cannot be identified as savable without it (validation covered in Negative section — here just confirm the field/label/required marker exists).

**TC-DMU-06 — Origin auto-populates per context**
**Steps:**
1. Create and save a document via Project Upload; inspect `Origin`.
2. Create and save a document via System Upload; inspect `Origin`.
3. Create and save a document via Master Upload; inspect `Origin`.
**Expected Result:** Origin reads `Project Upload`, `System Upload`, `Master Upload` respectively, and the field is read-only in all three.

**TC-DMU-07 — "Source" relabeled to "Origin"**
**Steps:**
1. Open the Documents grid/listing and its column headers.
2. Open the Controlled Drawings grid/listing and its column headers and filter panel.
3. Search the UI for any remaining occurrence of the label `Source`.
**Expected Result:** No visible label reads `Source`; the field is labeled `Origin` everywhere.

**TC-DMU-08 — Origin hidden from customer**
**Steps:**
1. Log in as a TPS internal user and confirm the `Origin` column/field is visible on a document.
2. Log out, log in as a client user, open the same document (one they're authorized to view).
**Expected Result:** `Origin` is visible to the TPS user but not shown anywhere in the client-facing view.

**TC-DMU-09 — Origin has 3 values for Documents**
**Steps:**
1. Open the `Origin` filter/dropdown on the Documents module (wherever Origin is selectable/filterable).
**Expected Result:** Exactly 3 values available: `Project`, `System`, `Master`.

**TC-DMU-10 — Origin has 2 values for Controlled Drawings**
**Steps:**
1. Open the `Origin` filter/dropdown on the Controlled Drawings module.
**Expected Result:** Exactly 2 values available: `Project`, `System` — no `Master`.

**TC-DMU-11 — Scope auto = Project**
**Steps:**
1. Create a document via Project Upload without linking it to any System.
2. Save and inspect the `Scope` field.
**Expected Result:** `Scope` = `Project`, read-only.

**TC-DMU-12 — Scope auto-switches to System when linked**
**Steps:**
1. Create a document via Project Upload.
2. Link the document to a System (using whatever linking control is provided).
3. Re-check the `Scope` field.
**Expected Result:** `Scope` switches from `Project` to `System` once the System link is set.

**TC-DMU-13 — Scope auto = System**
**Steps:**
1. Create a document via System Upload.
2. Inspect `Scope`.
**Expected Result:** `Scope` = `System`, read-only.

**TC-DMU-14 — Scope user-selectable for Master**
**Steps:**
1. Open Master Upload and locate the `Scope` control.
**Expected Result:** User can select one of `Equipment`, `Spare Part`, `General`.

**TC-DMU-15 — Scope has 5 values for Documents**
**Steps:**
1. Open the `Scope` filter/dropdown on the Documents module, checking both Master and Project/System contexts.
**Expected Result:** Full value set across contexts is exactly 5: `Project`, `System`, `Equipment`, `Spare Part`, `General` — with `General` selectable only under Master.

**TC-DMU-16 — Scope has 3 values for Controlled Drawings**
**Steps:**
1. Open the `Scope` filter/dropdown on the Controlled Drawings module.
**Expected Result:** Exactly 3 values: `Project`, `System`, `Equipment`.

**TC-DMU-17 — Linked To defaults to "-" for Project**
**Steps:**
1. Create a document via Project Upload without linking to Equipment/Spare Part.
2. Inspect `Linked To`.
3. Now link it to a specific Equipment item and re-check `Linked To`.
**Expected Result:** Shows `-` (implying Project Overall) by default; updates to show the linked Equipment once explicitly linked.

**TC-DMU-18 — Linked To defaults to "-" for System**
**Steps:**
1. Repeat TC-DMU-17 steps using System Upload.
**Expected Result:** Shows `-` (implying Current System) by default; updates once explicitly linked to Equipment/Spare Part.

**TC-DMU-19 — Scope = Equipment/Spare Part requires a linked record**
**Steps:**
1. Open Master Upload, set `Scope` = `Equipment` without linking anything.
2. Check for inline validation text under the `Scope` field.
3. Repeat with `Scope` = `Spare Part`.
**Expected Result:** Inline red text appears directly under `Scope`: `At least one linked Equipment is required for Scope = Equipment.` (or the Spare Part equivalent: `At least one linked Spare Part is required for Scope = Spare Part.`). Note: there is no separate `Linked To` input field on this form — the requirement is enforced via the `Equipment Linking` / `Spare Parts Linking` tabs, and surfaced as inline validation under `Scope` itself.

**TC-DMU-19a — Linking an Equipment/Spare Part record clears the Scope validation and allows save**
**Steps:**
1. Set `Scope` = `Equipment`, fill all other mandatory fields (Document Name, Category, Document Type, Provided By, Remarks if required, Main Document).
2. Go to the `Equipment Linking` tab and link at least one Equipment record.
3. Return to `Overview` and confirm the inline `Scope` validation is gone.
4. Save — should succeed.
5. Repeat steps 1-4 with `Scope` = `Spare Part` and the `Spare Parts Linking` tab.
**Expected Result:** Linking the matching record clears the inline validation under `Scope`; save completes successfully in both cases.

**TC-DMU-19b — Scope = General requires no linking**
**Steps:**
1. Open Master Upload, set `Scope` = `General`, fill all other mandatory fields (Document Name, Category, Document Type, Provided By, Remarks if required, Main Document).
2. Do **not** visit the `Equipment Linking` or `Spare Parts Linking` tabs.
3. Click Save.
**Expected Result:** No inline validation appears under `Scope`; save succeeds without linking anything — the linking requirement in TC-DMU-19 applies only to `Scope` = `Equipment`/`Spare Part`, not `General`.

**TC-DMU-20 — Category required & cascading**
**Steps:**
1. Open each of Project/System/Master Upload forms.
2. Attempt to view `Document Type` options before selecting a `Category`.
3. Select a `Category` and re-check `Document Type` options.
**Expected Result:** `Category` is marked required; `Document Type` options are limited/driven by the selected `Category` (matches the reference Excel mapping).

**TC-DMU-21 — Document Type required & cascades from Category**
**Steps:**
1. In each context, select two different `Category` values in turn and note the `Document Type` list for each.
**Expected Result:** `Document Type` is required, and its option list changes based on the selected `Category`.

**TC-DMU-21a — Category = `Commercial / Shipping` → Document Type list**
**Steps:**
1. Open the upload form, select `Category` = `Commercial / Shipping`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `Packing List`, `Commercial Invoice`, `Certificate of Origin` — no more, no fewer, no misspellings.

**TC-DMU-21b — Category = `Compliance & Certificates` → Document Type list**
**Steps:**
1. Select `Category` = `Compliance & Certificates`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `EU Declaration of Conformity`, `Manufacturer Declaration of Conformity`, `Food Contact Compliance`, `Hygiene Certificate`, `Material Certificate`, `Calibration Certificate`, `Pressure / Leak Test Certificate`, `ATEX / IECEx Certificate`, `PED Documentation`, `RoHS / REACH Declaration`, `Shelf Life Certificate`, `Batch / Lot Certificate`.

**TC-DMU-21c — Category = `Knowledge / Training` → Document Type list**
**Steps:**
1. Select `Category` = `Knowledge / Training`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `SOP / Work Instruction`, `Training Material`, `Troubleshooting Guide`, `Best Practice / Lessons Learned`.

**TC-DMU-21d — Category = `Other` → Document Type list**
**Steps:**
1. Select `Category` = `Other`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Option is exactly `Review Required`. (Easy to miss — this is the only category that maps to it; an earlier pass of this plan initially failed to locate `Review Required` under any of the other categories before finding it here.)

**TC-DMU-21e — Category = `Photo / Video` → Document Type list**
**Steps:**
1. Select `Category` = `Photo / Video`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Option is exactly `Photo / Video`.

**TC-DMU-21f — Category = `Quality / Inspection` → Document Type list**
**Steps:**
1. Select `Category` = `Quality / Inspection`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `Inspection Report`, `FAT Protocol`, `FAT Report`, `SAT Report`, `Commissioning Report`, `Punch List`, `NCR / Deviation Report`, `Welding Documentation`, `Surface Finish Report`, `As-Built Fabrication Dossier`.

**TC-DMU-21g — Category = `Reference Drawings` → Document Type list**
**Steps:**
1. Select `Category` = `Reference Drawings`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `P&ID / Process`, `Flowsheet`, `Utility / CIP / Pneumatic`, `Layout / GA`, `Piping / Isometric`, `Equipment / Component`, `Electrical`, `Civil / Foundation / Openings`, `3D Model`, `Markup / As-Built`.

**TC-DMU-21h — Category = `Technical / Process` → Document Type list**
**Steps:**
1. Select `Category` = `Technical / Process`.
2. Open the `Document Type` dropdown and record every option shown.
**Expected Result:** Options are exactly `IOM Manual`, `Process Data`, `Datasheet`, `Design Basis`, `Technical Specification`, `Functional Description`, `Service Report`.

**Note for all of TC-DMU-21a–21h:** any extra, missing, or misspelled option is a defect — file it against that specific category, not as a generic "cascading is broken" note. Content matters; option order within a category does not.

### A3. Provided By / Supplier

**TC-DMU-22 — Provided By field present & required**
**Steps:**
1. Open Project Upload and locate the `Provided By` field.
2. Open its dropdown and list all options.
3. Repeat for System Upload and Master Upload.
**Expected Result:** Field exists, is marked required, and offers exactly: `Customer`, `TPS`, `Supplier`, `Consultant`, `Contractor`, `Fabricator`, `Other`.

**TC-DMU-23 — Supplier shown conditionally**
**Steps:**
1. Open an upload form, set `Provided By` = `Customer` and `Scope` = `Project`/`System` (not Equipment/Spare Part) — check whether `Supplier` is visible.
2. Change `Provided By` to `Supplier` — re-check.
3. Reset `Provided By`, instead set `Scope` = `Equipment` — re-check.
**Expected Result:** `Supplier` is hidden in step 1, visible in steps 2 and 3.

**TC-DMU-24 — Supplier required for Equipment/Spare Part scope**
**Steps:**
1. Set `Scope` = `Equipment`, leave `Supplier` blank, attempt Save.
2. Repeat with `Scope` = `Spare Part`.
**Expected Result:** `Supplier` is marked required in both cases (full blocking behavior covered in Negative section).

**TC-DMU-25 — Supplier filters Equipment/Spare Part ID list**
**Steps:**
1. Set `Scope` = `Equipment`, open `Equipment ID` dropdown, note the full list.
2. Select a `Supplier`, reopen `Equipment ID` dropdown.
3. Repeat for `Spare Part ID` with `Scope` = `Spare Part`.
**Expected Result:** After selecting a Supplier, the ID dropdown shows only records belonging to that Supplier.

**TC-DMU-26 — Supplier Document ID optional**
**Steps:**
1. Fill all other mandatory fields, leave `Supplier Document ID` blank, save.
2. Repeat for all three upload contexts.
**Expected Result:** Save succeeds without a `Supplier Document ID` value in each context.

### A4. Keywords (renamed from Tags)

**TC-DMU-27 — "Tags" relabeled to "Keywords"**
**Steps:**
1. Open Project, System, and Master Upload forms and locate the keyword-entry field.
2. Search the UI (filters, columns, forms) for any remaining `Tags` label.
**Expected Result:** Field is labeled `Keywords` everywhere; chips/pills visual design unchanged from the old Tags UI.

**TC-DMU-28 — Auto-selected suggested keywords by Document Type**
**Steps:**
1. Open Master (or Project/System) Upload, select Document Type = `Troubleshooting Guide` (or environment's equivalent content-rich type).
2. Observe the `Keywords` section.
**Expected Result:** 3–6 suggested keyword chips appear automatically; for `Troubleshooting Guide` they match `Root Cause`, `Corrective Action`, `Fault Finding`, `Service`, `Maintenance` (per reference Excel).

**TC-DMU-29 — Expandable broad keyword chips**
**Steps:**
1. With a content-rich Document Type selected, locate and click `+ Add equipment/topic keywords`.
**Expected Result:** Section expands to reveal chips: `Mixer`, `Tank`, `Pump`, `Valve`, `Valve Matrix`, `CIP`, `Utility`, `Mechanical`, `Electrical`, `Automation`, `Leakage`, `Vibration`, `Pressure`, `Flow`, `Temperature`, `Safety`, `Damage`.

**TC-DMU-30 — Tapping a broad chip selects it**
**Steps:**
1. Expand the broad-keyword section (TC-DMU-29).
2. Click on 2–3 chips (e.g. `Pump`, `Valve`).
**Expected Result:** Each tapped chip becomes a selected keyword pill in the main Keywords area.

**TC-DMU-31 — Custom keyword via Enter**
**Steps:**
1. Click into the custom-keyword input.
2. Type a free-text value (e.g. `Cable Tray`) and press `Enter`.
**Expected Result:** Text becomes a pill, stored exactly as typed (no autocorrect/matching to any master list).

**TC-DMU-32 — Remove keyword pill via "x"**
**Steps:**
1. With at least one suggested, broad, and custom keyword pill present, click the `x` on each in turn.
**Expected Result:** Each pill is removed immediately on click, regardless of its origin (suggested/broad/custom).

**TC-DMU-33 — Keywords shown only for content-rich types**
**Steps:**
1. Select a non-content-rich Document Type (e.g. a plain drawing/spec type) — check whether `Keywords` section renders.
2. Select `Knowledge Base` on Master Upload — check again.
3. Select a designated content-rich type on Project/System Upload — check again.
**Expected Result:** Hidden in step 1; visible in steps 2 and 3.

### A5. Visibility

**TC-DMU-34 — Visibility defaults to Internal Only**
**Steps:**
1. Open a fresh upload form in each of Project, System, Master contexts and check the default `Visibility` value.
**Expected Result:** Defaults to `Internal Only` in all three, without the user changing it.

**TC-DMU-35 — Master Visibility options**
**Steps:**
1. Open Master Upload, open the `Visibility` dropdown.
**Expected Result:** Options are exactly `Internal Only`, `Client Access`, `Public`.

**TC-DMU-36 — Project/System Visibility options**
**Steps:**
1. Open Project Upload, open the `Visibility` dropdown.
2. Repeat for System Upload.
**Expected Result:** Options are exactly `Internal Only`, `Client Access` — no `Public`.

**TC-DMU-37 — Master doc visible outside project (Client Access/Public)**
**Steps:**
1. As SuperAdmin, set a Master document's `Visibility` to `Client Access`.
2. Log in as a client user not tied to any specific project context for this document, search/browse Master Documents.
3. Repeat with `Visibility` = `Public`.
**Expected Result:** Client can view the Master document in both cases, independent of project assignment.

**TC-DMU-38 — Project/System Client Access limited to assigned clients**
**Steps:**
1. As SuperAdmin, set a Project A document's `Visibility` to `Client Access`.
2. Log in as Client A (assigned to Project A) and locate the document.
**Expected Result:** Client A can view the document.

**TC-DMU-39 — Normal search respects visibility**
**Steps:**
1. As Client A, run a normal (non-AI) search for a term matching only an `Internal Only` document and only a `Client Access` document they're authorized for.
**Expected Result:** Only the authorized `Client Access` document appears in results; the `Internal Only` one never appears.

**TC-DMU-40 — AI/LLM search respects visibility**
**Steps:**
1. As Client A, ask the AI/LLM search a question whose answer would come from an `Internal Only` document's content.
**Expected Result:** The AI does not surface content or citations from documents the user isn't authorized to see.

### A6. Expiry / Due Date, Uploads, Remarks

**TC-DMU-41 — Expiry/Due Date only for Certificates**
**Steps:**
1. Open an upload form, select Document Type = a Certificate type — check for `Expiry / Due Date`.
2. Select a non-Certificate type — check again.
**Expected Result:** Field visible only when Document Type is a Certificate.

**TC-DMU-42 — Expiry/Due Date accepts a date**
**Steps:**
1. With a Certificate type selected, enter a valid future date into `Expiry / Due Date` and save.
**Expected Result:** Document saves successfully with the date persisted and visible on reopen.

**TC-DMU-43 — Main Upload stores Primary File**
**Steps:**
1. Upload a file via the Main Upload control and save.
2. Reopen the document.
**Expected Result:** The uploaded file is retrievable/downloadable as the document's Primary File.

**TC-DMU-44 — Supporting Files/Photo section present & optional**
**Steps:**
1. Open any upload form and locate `Supporting Files/ Photo`.
2. Save the document without adding anything to this section.
**Expected Result:** Section is visible as a secondary/optional area; save succeeds without any supporting file.

**TC-DMU-45 — Supporting Files accepts various evidence types**
**Steps:**
1. Open a document (or its edit/revision view) and attach a photo file under `Supporting Files/ Photo`.
2. Attach a video file.
3. Attach an email/markup file.
**Expected Result:** All attach successfully under the same document/revision alongside the Main Upload.

**TC-DMU-45a — "No main document" checkbox removes Main Document requirement**
**Steps:**
1. Open an upload form and check `This record has no main document`.
2. Observe the `Main Document *` section (previously marked required).
**Expected Result:** The required marker/validation on `Main Document` is removed or the upload control becomes optional/hidden once the checkbox is checked.

**TC-DMU-45b — Single Supporting File is promoted to Main Document**
**Steps:**
1. Open an upload form, fill all other mandatory fields, and check `This record has no main document`.
2. Do **not** upload anything under `Main Document`.
3. Upload exactly **one** file under `Supporting Files/ Photo` (e.g. a technical datasheet PDF).
4. Observe the inline message under `Document Files` before saving.
5. Save the document.
6. Reopen the saved document and inspect the Main Document / Supporting Files areas.
**Expected Result:** Confirmed live — with exactly one file staged, the UI shows the inline hint: `Add at least one more file — a "no main document" record needs 2 or more files, otherwise this will just be treated as Main Document.` After save, the single uploaded file is shown as the document's **Main Document** (Primary File), not as a Supporting File.

**TC-DMU-45c — Promoted single file creates a revision entry**
**Steps:**
1. Following on from TC-DMU-45b, open the `Revision History` tab of the saved document.
**Expected Result:** A revision (`Rev 0`) exists in the Revision History tab for the promoted file, exactly as if it had been uploaded directly as the Main Document.

**TC-DMU-45d — Two or more Supporting Files with no Main Document is accepted as-is (no promotion)**
**Steps:**
1. Check `This record has no main document`.
2. Upload **two or more** files under `Supporting Files/ Photo` (no Main Document).
3. Confirm the inline hint message (`Add at least one more file...`) disappears once the second file is added.
4. Save the document.
5. Reopen the document and inspect Main Document / Supporting Files / Revision History.
**Expected Result:** With 2+ files, the record is accepted as a genuine "no main document" record — no single file is auto-promoted to Main Document, matching the checkbox's own description ("Select this when all uploaded files are equally important, such as a group of photos or videos"). Confirm with the tester what the Revision History tab shows in this case (e.g. no revision, or a revision with no primary file), since this is the one behavior not yet directly observed live.

**TC-DMU-45e — Remarks/Summary becomes mandatory when a single Supporting File is promoted to Main Document**
**Steps:**
1. Check `This record has no main document`.
2. Do **not** upload anything under `Main Document`.
3. Upload exactly **one** file under `Supporting Files/ Photo` (triggers the TC-DMU-45b promotion).
4. Leave `Remarks / Summary` blank and click `Save Document`.
5. Now fill `Remarks / Summary` with any non-blank text and click `Save Document` again.
**Expected Result:** In step 4, save is blocked with a required-field validation message on `Remarks / Summary`, even if the Document Type is not one of the normally-required types (Knowledge Base, Photo/Video, Troubleshooting, Lessons Learned, Review Required) — the single-file promotion to Main Document itself forces Remarks/Summary to become mandatory for that save. In step 5, save succeeds once Remarks/Summary is filled. Note: this rule is additive to — not a replacement of — the existing Document-Type-based Remarks requirement in TC-DMU-47.

**TC-DMU-N16 — "No main document" checked but zero files uploaded blocks save**
**Steps:**
1. Check `This record has no main document`.
2. Upload nothing under Main Document or Supporting Files.
3. Attempt to save.
**Expected Result:** Save is blocked — at least one file (main or supporting) is still required overall.

**TC-DMU-46 — Remarks/Summary optional by default**
**Steps:**
1. Select a Document Type not in the required-Remarks list (see TC-DMU-47), leave `Remarks / Summary` blank, save.
**Expected Result:** Save succeeds.

**TC-DMU-47 — Remarks/Summary required for specific types**
**Steps:**
1. Select Document Type = `Knowledge Base`, leave `Remarks / Summary` blank, attempt save.
2. Repeat for `Photo/Video`, `Troubleshooting`, `Lessons Learned`, `Review Required`.
**Expected Result:** Each attempt is blocked with a required-field indicator on `Remarks / Summary` (validation message covered in Negative section).

### A7. Master-Doc Linking Rules

**TC-DMU-48 — Equipment-scope Master doc surfaces via matching Equipment ID**
**Steps:**
1. Create a Master document with `Scope` = `Equipment`, linked to Supplier Equipment ID `EQ-TEST-01`.
2. Open a Project/System that does **not** use `EQ-TEST-01` — check its document register.
3. Open a Project/System that **does** use `EQ-TEST-01` — check its document register.
**Expected Result:** Master doc absent from the register in step 2; present in step 3.

**TC-DMU-49 — Spare-part-scope Master doc surfaces via matching Spare Part ID**
**Steps:**
1. Repeat TC-DMU-48 using `Scope` = `Spare Part` and a test Spare Part ID.
**Expected Result:** Same pattern — visible only in the project/system actually using that Spare Part ID.

**TC-DMU-50 — General-scope Master doc does not auto-appear**
**Steps:**
1. Create a Master document with `Scope` = `General`.
2. Open any Project/System document register without manually linking this document.
3. Run a search that would match this document's name/keywords.
**Expected Result:** Absent from step 2's register; only discoverable via manual link or step 3's search.

**TC-DMU-51 — Linking dropdown scoped to current Project/System**
**Steps:**
1. Open a Project/System document and its `Equipment ID` / `Spare Part ID` linking control.
2. Compare the listed options against the full Equipment/Spare Part master catalogue.
**Expected Result:** Only items already included in that specific Project/System are listed — not the full catalogue.

**TC-DMU-52 — Controlled Drawings quick filter removed, Scope filter available**
**Steps:**
1. Open the Controlled Drawings listing and check for a "quick filter" control.
2. Check for a `Scope` filter.
**Expected Result:** No quick filter present; `Scope` filter is available and functional.

### A8. Duplicate Detection

**TC-DMU-53 — Duplicate warning is non-blocking**
**Steps:**
1. Create and save a document with Supplier = `Supplier A`, Supplier Document ID = `SDI-100`.
2. Create a second document with the same Supplier and Supplier Document ID, attempt save.
**Expected Result:** A duplicate warning appears; the user is still able to proceed and save the second document.

---

## B. NEGATIVE TEST CASES

**TC-DMU-N01 — Document Name blank blocks save**
**Steps:**
1. Open an upload form, leave `Document Name` blank, fill all other mandatory fields, click Save.
2. Repeat for all three contexts.
**Expected Result:** Validation error shown (e.g. "Document Name is required"); save is blocked; form remains open.

**TC-DMU-N02 — Category blank blocks save**
**Steps:**
1. Leave `Category` blank, fill everything else, click Save.
**Expected Result:** Validation error shown; save blocked.

**TC-DMU-N03 — Document Type blank blocks save**
**Steps:**
1. Leave `Document Type` blank, fill everything else, click Save.
**Expected Result:** Validation error shown; save blocked.

**TC-DMU-N04 — Provided By blank blocks save**
**Steps:**
1. Leave `Provided By` blank, fill everything else, click Save.
**Expected Result:** Validation error shown; save blocked.

**TC-DMU-N05 — Scope = Equipment/Spare Part with no linked record blocks save**
**Steps:**
1. Set `Scope` = `Equipment`, do not link any Equipment on the `Equipment Linking` tab, fill every other mandatory field, click Save.
2. Repeat with `Scope` = `Spare Part` and the `Spare Parts Linking` tab.
**Expected Result:** Save is blocked; inline validation reads `At least one linked Equipment is required for Scope = Equipment.` (or the Spare Part equivalent). Note: this is enforced independently of `Supplier` — `Supplier` itself is not forced to required merely by `Scope` = Equipment/Spare Part in the current build (confirmed live; flag to the client if this contradicts the intended spec rule in Other Note #8).

**TC-DMU-N06 — Confirms N05: no separate "Linked To" field exists to leave blank**
**Steps:**
1. On Master Upload, set `Scope` = `Equipment` or `Spare Part` and attempt save without visiting the `Equipment Linking`/`Spare Parts Linking` tab.
**Expected Result:** Same blocking behavior and message as TC-DMU-N05 — this case is effectively a duplicate of N05 given the confirmed UI (kept for traceability back to the original spec wording "Linked To ... Required depending on Scope").

**TC-DMU-N07 — Non-SuperAdmin cannot escalate Visibility**
**Steps:**
1. Log in as a regular TPS user (not SuperAdmin).
2. Open an upload/edit form and attempt to set `Visibility` to `Client Access` or `Public`.
**Expected Result:** Option is disabled/hidden, or the save is rejected with a permissions error — document remains `Internal Only`.

**TC-DMU-N08 — Client cannot open Internal Only doc via deep link**
**Steps:**
1. As TPS/SuperAdmin, note the direct URL of an `Internal Only` document.
2. Log in as a client user with an otherwise-valid session, navigate directly to that URL.
**Expected Result:** Access denied / not-found response — content is not rendered.

**TC-DMU-N09 — Client cannot open Client Access doc outside their project**
**Steps:**
1. As SuperAdmin, set a Project B document to `Client Access`.
2. Log in as Client A (assigned only to Project A), attempt direct URL access to that document.
**Expected Result:** Access denied — Client A cannot view it despite `Client Access` visibility.

**TC-DMU-N10 — Cross-project leakage via search blocked**
**Steps:**
1. As Client A, run global search and AI/LLM search for a term unique to a Project B `Client Access` document.
**Expected Result:** No results/citations from the Project B document appear for Client A.

**TC-DMU-N11 — Expiry/Due Date hidden for non-Certificate types**
**Steps:**
1. Select a non-Certificate Document Type and confirm `Expiry / Due Date` is not shown/editable.
**Expected Result:** Field absent or disabled; not part of the savable form for this type.

**TC-DMU-N12 — Keywords hidden for non-content-rich types**
**Steps:**
1. Select a Document Type outside the content-rich/Knowledge-Base set and confirm `Keywords` does not render.
**Expected Result:** Keywords section is not shown.

**TC-DMU-N13 — Remarks/Summary blank blocks save for required types**
**Steps:**
1. Select Document Type = `Knowledge Base`, leave `Remarks / Summary` blank, click Save.
2. Repeat for `Photo/Video`, `Troubleshooting`, `Lessons Learned`, `Review Required`.
**Expected Result:** Validation error on `Remarks / Summary` in each case; save blocked.

**TC-DMU-N17 — Save blocked when single-file promotion occurs and Remarks/Summary is blank**
**Steps:**
1. Check `This record has no main document`, upload exactly one file under `Supporting Files/ Photo`, leave `Main Document` empty.
2. Leave `Remarks / Summary` blank and click `Save Document`.
**Expected Result:** Save is blocked with a required-field validation message on `Remarks / Summary` — this applies regardless of the selected Document Type, since it's driven by the single-file promotion (TC-DMU-45b), not by the Document-Type list in TC-DMU-N13.

**TC-DMU-N14 — Out-of-scope Equipment/Spare Part ID not selectable**
**Steps:**
1. On a Project/System document, open the `Equipment ID`/`Spare Part ID` dropdown.
2. Search for an ID that exists in the master catalogue but is not part of this Project/System.
**Expected Result:** That ID does not appear as a selectable option.

**TC-DMU-N15 — No leftover quick filter on Controlled Drawings**
**Steps:**
1. Open Controlled Drawings listing, inspect all filter controls present.
**Expected Result:** No "quick filter" control remains; only standard column filters plus `Scope` are present.

---

## C. EDGE CASES

**TC-DMU-E01 — Duplicate warning by Supplier + Supplier Document ID (reuse allowed)**
**Steps:**
1. Save Document 1 with Supplier = `Supplier A`, Supplier Document ID = `SDI-200`.
2. Save Document 2 with the same Supplier and Supplier Document ID.
**Expected Result:** Warning shown on Document 2; save still completes.

**TC-DMU-E02 — Duplicate warning by Document Name alone**
**Steps:**
1. Save Document 1 named `TEST-DOC-DUPNAME`.
2. Save Document 2 with the same name but different Supplier Document ID/file.
**Expected Result:** Warning triggers on matching name alone.

**TC-DMU-E03 — Duplicate warning by file name alone**
**Steps:**
1. Save Document 1 uploading a file named `evidence-001.pdf`.
2. Save Document 2 (different name/metadata) uploading a file with the same filename `evidence-001.pdf`.
**Expected Result:** Warning triggers on matching file name alone.

**TC-DMU-E04 — Certificate with blank Expiry saves successfully**
**Steps:**
1. Select a Certificate Document Type, leave `Expiry / Due Date` blank, fill other mandatory fields, save.
**Expected Result:** Save succeeds; document has no expiry set.

**TC-DMU-E05 — Switching Provided By away from Supplier clears/hides Supplier**
**Steps:**
1. Set `Provided By` = `Supplier`, fill `Supplier`.
2. Change `Provided By` to `Customer` (with `Scope` not Equipment/Spare Part).
3. Save.
**Expected Result:** `Supplier` field hides/clears without blocking save.

**TC-DMU-E06 — Scope change from Equipment to General clears Linked To/Supplier requirement**
**Steps:**
1. On Master Upload, set `Scope` = `Equipment`, fill `Linked To` and `Supplier`.
2. Change `Scope` to `General`.
3. Save without `Linked To`/`Supplier`.
**Expected Result:** Fields hide/clear as no longer relevant; save succeeds without them.

**TC-DMU-E07 — Project doc auto-switches Scope on System link, Origin unchanged**
**Steps:**
1. Create a document via Project Upload (`Origin` = `Project Upload`, `Scope` = `Project`).
2. Link it to a System.
3. Recheck both `Origin` and `Scope`.
**Expected Result:** `Scope` becomes `System`; `Origin` remains `Project Upload`.

**TC-DMU-E08 — Duplicate custom keyword matching existing chip is not re-added**
**Steps:**
1. Select a suggested/broad keyword chip (e.g. `Pump`).
2. Type `Pump` into the custom-keyword input and press Enter.
**Expected Result:** No second `Pump` pill is created.

**TC-DMU-E09 — Removing all keywords still allows save**
**Steps:**
1. Remove every auto-selected/suggested keyword pill from the Keywords section.
2. Save the document.
**Expected Result:** Save succeeds with zero keywords.

**TC-DMU-E10 — Very long custom keyword handled gracefully**
**Steps:**
1. Type an unusually long string (150+ characters) into the custom-keyword input and press Enter.
**Expected Result:** No layout break; value either wraps, truncates, or is rejected with a clear message — never a broken/overflowing UI.

**TC-DMU-E11 — Empty Supporting Files does not block Main Upload save**
**Steps:**
1. Upload only a Main Upload file, leave `Supporting Files/ Photo` empty, save.
**Expected Result:** Save succeeds.

**TC-DMU-E12 — Multiple Supporting File kinds attach together**
**Steps:**
1. To a single document/revision, attach a photo, a video, and a markup/email file all under `Supporting Files/ Photo` in the same session.
2. Save.
**Expected Result:** All attachments persist together under that document/revision.

**TC-DMU-E13 — SuperAdmin escalates Visibility, client gains access**
**Steps:**
1. As SuperAdmin, change a Project A document's `Visibility` from `Internal Only` to `Client Access`.
2. Log in as Client A (assigned to Project A), search for/open the document.
**Expected Result:** Client A can now view the document.

**TC-DMU-E14 — Conservative default holds regardless of other fields**
**Steps:**
1. Create a document with `Provided By` = `Customer` and `Scope` = `Project` (fields that might suggest client relevance).
2. Check the default `Visibility` before any manual change.
**Expected Result:** Still defaults to `Internal Only`.

**TC-DMU-E15 — Equipment-scope Master doc requires exact ID match, not just type**
**Steps:**
1. Create a Master document scoped to Equipment ID `EQ-TEST-02` (a specific pump).
2. Open a Project/System that uses a *different* pump (different Equipment ID, same equipment type/category).
**Expected Result:** The Master document does **not** appear in that Project/System's register — only an exact Equipment ID match would surface it.

---

## E. CLIENT-REPORTED DEFECTS (Manual QA)

Found by manual testing outside this automated plan. Tracked here so they're not lost, and so each has a regression case to re-run once fixed. None are fixed yet — a "not reproduced" status below means the automated repro path didn't match the manual one, **not** that the bug is resolved; don't treat it as a pass until confirmed fixed.

| Bug | Title | Status | Note |
|---|---|---|---|
| BUG-01 | Required field validation not triggered for a mandatory field | Dropped | Field not specified; drop for now per client instruction. Re-open if a specific field is identified. |
| BUG-02 | Expiry Date allows selection of past dates | **Confirmed** | Reproduced live: `2020-01-01` accepted into Expiry/Due Date on a Calibration Certificate doc with no native validation message. |
| BUG-03 | Field placeholder text not uppercase as per existing workflow | **Fixed** | Re-verified 2026-07-30: `Category`'s placeholder option now reads `SELECT CATEGORY...` (uppercase). No longer reproduces the sentence-case wording originally reported. |
| BUG-04 | Visibility field incorrectly displays a View icon | **Fixed** | Re-verified 2026-07-30: no icon element exists anywhere in the `Visibility` label's container — just the plain text label and its `<select>`. No longer reproduces. |
| BUG-05 | Keyword count incorrect; duplicate keywords not validated | **Confirmed — still open** | Re-verified 2026-07-30 with a screenshot: the main `Keywords N selected` badge (next to the "Keywords" label) is accurate, but a SEPARATE second badge next to `+ Add equipment/topic keywords` still incorrectly shows `1 selected` with zero broad chips ever touched. An earlier automated check only looked at the first (correct) badge and produced a false "fixed" reading — corrected to check the actual second badge. The duplicate-keyword half (TC-DMU-E08) remains separately confirmed fixed (the E2E happy-path tests' duplicate-keyword check passes live). |
| BUG-06 | Provided By / Scope dropdown values not populated until page refresh | Not reproduced | Options were present immediately on my first navigation to New Document this session (Scope: 4 options, Provided By: 8 options). May need an actual hard refresh (F5) or slower network to reproduce — not confirmed fixed. |
| BUG-07 | Hyphen (-) separator missing in a displayed value | **Fixed** | Re-verified 2026-07-30: a document created with `Provided By` != `Supplier` shows `-` in the `SUPPLIER` listing column, not a blank string. |
| BUG-08 | Main Document not displayed in the Document listing | **Needs re-scoping** | Re-verified 2026-07-30: the listing no longer has a "NO MAIN DOCUMENT"/"MAIN DOCUMENT" column at all (current columns: Document ID, Supplier Doc ID, Document Name, Category, Document Type, Scope, Provided By, Visibility, Supplier, Revisions, Expiry/Due Date, Linked Equipment, Linked Spares, Remarks, Keywords, Last Updated On, Actions). The original bug's premise (a blank cell in that column) no longer applies since the column itself was removed/renamed — closest current proxy is the `REVISIONS` column (`Rev0` implies a Main Document exists). Needs the client to confirm whether this was intentionally redesigned or if a "Main Document" indicator column should be reinstated. |
| BUG-09 | Custom Keywords not displayed in the listing after creation | **Fixed** | Re-verified 2026-07-30: a document saved with a unique custom keyword shows that keyword in the listing's `KEYWORDS` column, and it also appears correctly when reopening the document for edit. |
| BUG-10 | Previously selected items reappear after saving an updated selection | Inconclusive | Test was confounded by BUG-09 (the "before" keyword never displayed in the first place, so "reappearing" couldn't be isolated). Needs a repro on a field where the "before" state is confirmed visible first. |
| BUG-11 | Supporting document marked as Main Document doesn't work | **Not a bug — false report, closed (2026-07-30)** | Re-tested with screenshots. Clicking "Save Document" with "No main document" checked + exactly 1 Supporting File correctly shows a confirmation modal ("Only One File Added — This file will be saved as your Main Document, not a Supporting File. Continue?"). Clicking **Continue** completes the save normally ("Document saved successfully" toast, record appears in listing). The original report likely never clicked Continue on this modal, making it look like Save did nothing. The automated tests were fixed to click Continue. |
| BUG-12 | Record can be saved without uploading mandatory Main File | Not reproduced | Save was correctly blocked with no Main Document and the "no main document" checkbox unchecked. May need the exact category/type combo used manually — not confirmed fixed. |
| BUG-13 | Remarks/Summary incorrectly required during Edit for non-Photo/Video categories | Not reproduced | Editing a `Technical/Process → Service Report` doc showed Remarks/Summary correctly optional. May need a different category/type — not confirmed fixed. |
| BUG-14 | Label should be renamed from "TPS ID" to "Document ID" | **Fixed** | Originally found in the first exploration pass. Confirmed fixed (2026-07-30): both the New Document form field label and the Document List column header now read "Document ID", not "TPS ID". |
| BUG-15 | File type labels inconsistent, should use the same label | **Confirmed (wording changed since original report)** | Re-verified 2026-07-30: the `SUPPORTING FILES` button no longer reads "Add Files" — it now reads `Upload Files` (plural). Still inconsistent with the `MAIN DOCUMENT` button's `Upload File` (singular): same action, different label. Partially addressed, not fully fixed. |
| BUG-16 | Extra white space displayed in the UI | **Confirmed** | Visible empty gap below the `SUPPORTING FILES` section on the Document create form (right-hand column), below the "Photos, videos, markups, emails, evidence" helper text. |
| BUG-17 | Editing a "no main document" record down to zero files is not blocked | **Confirmed — critical** | Reproduced live: create a document with "No main document" checked and 2 Supporting Files (no promotion, saves as a genuine no-main-document record per TC-DMU-45d). Reopen for edit, delete both Supporting Files (soft-delete, pending state), click Save. Save succeeds with zero validation errors, leaving a saved document with **no Main Document and no Supporting Files at all**. The same "at least one file required" rule that correctly blocks this at creation time (TC-DMU-N16) is not re-enforced when editing an existing record down to zero files. Additionally, reopening an already-broken zero-file record shows no inline validation hint at all under the (mandatory-marked) Supporting Files field — the live hint text shown during creation ("A 'no main document' record must include at least one Supporting File.") does not reappear on reopen either. |
| BUG-18 | Editing a "no main document" record down to exactly 1 file does not trigger promotion | **Confirmed — critical** | Reproduced live: create a document with "No main document" checked and 2 Supporting Files. Reopen for edit, delete ONE of the two Supporting Files (leaving exactly 1), click Save. Unlike the same 1-file scenario at creation time (TC-DMU-45b, where the single file is promoted to Main Document with a Rev 0 entry), editing down to 1 file does **not** trigger promotion: "No main document" stays checked, the remaining file stays listed as a Supporting File (not promoted), and the Revision History tab shows the empty-state message "This record has no main document — its files are managed from the Overview tab." with no revision entry. The Document List's REVISIONS column for such a record shows "Initial" instead of "Rev0"/"R00" — expected behavior once promotion is fixed is for it to show "Rev0" like any record with a true Main Document. |
| BUG-19 | Validation message casing inconsistent with checkbox label | **Confirmed — minor** | Reproduced live (screenshot-confirmed): checking "No main document" (capital N) and clicking Save with zero Supporting Files shows the inline validation message `A "no main document" record must include at least one Supporting File.` — using lowercase `"no main document"` inside quotes instead of matching the checkbox's own capitalization, `"No main document"`. |

### Regression test cases — run these after every new deployment until each shows fixed

**TC-DMU-BUG02 — Expiry Date must reject past dates**
**Steps:**
1. Open Master Upload, select a Certificate Document Type (e.g. `Calibration Certificate`).
2. In `Expiry / Due Date`, enter a date before today (e.g. `2020-01-01`).
3. Check for a validation message; attempt Save.
**Expected Result:** Past date is rejected (native `min` validation or an explicit error message) — not silently accepted. **Currently FAILS** (BUG-02): date accepted, no validation message.

**TC-DMU-BUG03 — Dropdown placeholder text must be uppercase**
**Steps:**
1. Open Master Upload and inspect the placeholder text (before any selection) inside `Category`, `Document Type`, `Scope`, `Provided By`.
**Expected Result:** Placeholder text renders uppercase, matching Equipment's `TYPE TO SEARCH OR ADD NEW...` pattern. **Currently PASSES** (BUG-03 fixed, confirmed 2026-07-30): shows `SELECT CATEGORY...` etc.

**TC-DMU-BUG04 — No stray icon on Visibility label**
**Steps:**
1. Open Master Upload and inspect the `VISIBILITY` field label.
**Expected Result:** No unrelated icon renders next to the label. **Currently PASSES** (BUG-04 fixed, confirmed 2026-07-30): no icon present.

**TC-DMU-BUG05 — Keyword-selected count must be accurate**
**Steps:**
1. Open Master Upload, select a Document Type with 3 suggested keyword chips (e.g. Photo/Video → `Site Finding`, `Commissioning`, `Installation`), which auto-select.
2. Without touching `+ Add equipment/topic keywords`, read the `X selected` badge next to it.
**Expected Result:** Badge shows `0` (nothing selected in that sub-section) — not `1`. If the badge is meant to be a form-wide total, it should show `3`. **Currently FAILS — still open** (BUG-05, re-confirmed with screenshot 2026-07-30): the `+ Add equipment/topic keywords` badge shows `1 selected` with zero interaction.

**TC-DMU-BUG06 — Provided By/Scope options must populate on first load, no refresh needed**
**Steps:**
1. Log in fresh (new session/incognito), and on the very first navigation to Document → New Document (no prior page visited this session), immediately check `Provided By` and `Scope` dropdown option counts without any extra wait.
**Expected Result:** Both dropdowns are fully populated immediately. **Status: not reproduced** with normal navigation in prior passes — retest specifically on a true cold/first-ever load, ideally exactly mirroring the client's manual repro (hard refresh via F5).

**TC-DMU-BUG07 — Supplier column must show "-" when empty, not blank**
**Steps:**
1. Create and save a document with `Provided By` ≠ `Supplier` (so `Supplier` stays unset).
2. Open the Document listing, locate the row, inspect the `SUPPLIER` cell.
**Expected Result:** Cell shows `-`, consistent with other empty columns (`SUPPLIER DOC ID`, `KEYWORDS`). **Currently PASSES** (BUG-07 fixed, confirmed 2026-07-30).

**TC-DMU-BUG08 — Main Document must be reflected in the listing**
**Steps:**
1. Create and save a document with a Main Document file uploaded.
2. Open the Document listing, locate the row, inspect the Main-Document-related column (`NO MAIN DOCUMENT`).
**Expected Result:** Column reflects that a Main Document exists (filename or a clear indicator) — not blank. **Status: needs re-scoping** (BUG-08) — the "NO MAIN DOCUMENT"/"MAIN DOCUMENT" column referenced by the original report no longer exists in the current listing at all (re-verified 2026-07-30); automated coverage checks the `REVISIONS` column (`Rev0`) as the closest current proxy instead.

**TC-DMU-BUG09 — Custom Keywords must be reflected in the listing and on reopening**
**Steps:**
1. Create and save a document with one custom keyword typed and entered.
2. Open the Document listing, locate the row, inspect the `KEYWORDS` cell.
3. Reopen the same document for edit and check whether the custom keyword appears in the form.
**Expected Result:** The keyword is visible in both the listing cell and the reopened edit form. **Currently PASSES** (BUG-09 fixed, confirmed 2026-07-30).

**TC-DMU-BUG10 — Updated selection must persist correctly on reopen (retest after BUG-09 is fixed)**
**Steps:**
1. Once BUG-09 is fixed: open an existing document, confirm a keyword/linked item is visibly set.
2. Remove it, select a different one, save.
3. Reopen the document.
**Expected Result:** Reopened document reflects the new selection, not the old one. **Status: inconclusive** — blocked by BUG-09 masking the "before" state in earlier attempts; must be retested once BUG-09 is confirmed fixed.

**TC-DMU-BUG11 — Save must work for the "no main document" + Supporting Files flow**
**Steps:**
1. Check `This record has no main document`.
2. Upload exactly 1 file under `Supporting Files`.
3. Click `Save Document`.
4. Repeat separately with 2+ files under Supporting Files.
**Expected Result:** Save succeeds in both cases — 1 file is promoted to Main Document with a `Rev 0` entry created; 2+ files save as a genuine no-main-document record. **Currently PASSES** (BUG-11 closed as not-a-bug 2026-07-30) — for the 1-file case, a confirmation modal ("Only One File Added... Continue?") must be accepted first; Save then completes normally.

**TC-DMU-BUG12 — Save must be blocked without a mandatory Main File**
**Steps:**
1. Open Master Upload, fill every other mandatory field, leave `Main Document` empty and the "no main document" checkbox unchecked.
2. Click `Save Document`.
**Expected Result:** Save is blocked (Main Document required). **Status: not reproduced** — correctly blocked in the latest automated pass; retest if the client can share the exact category/type/flow they used when this happened.

**TC-DMU-BUG13 — Remarks/Summary must stay optional on Edit for non-required categories**
**Steps:**
1. Open an existing document whose Document Type is *not* one of `Knowledge Base`/`Photo-Video`/`Troubleshooting`/`Lessons Learned`/`Review Required` for Edit.
2. Check whether `Remarks / Summary` shows a required marker.
**Expected Result:** Remains optional (no `*`), matching Create-mode behavior for the same type. **Status: not reproduced** on `Technical/Process → Service Report`; retest across other categories if the client can specify which one showed this.

**TC-DMU-BUG14 — Auto-ID field must be labeled "Document ID"**
**Steps:**
1. Open Master Upload and inspect the label on the auto-generated ID field.
**Expected Result:** Label reads `Document ID` (or `Doc ID`, per the source spec) — not `TPS ID`. **Currently PASSES** (BUG-14 fixed, confirmed 2026-07-30).

**TC-DMU-BUG15 — Main Document and Supporting Files upload buttons must use the same label**
**Steps:**
1. Open Master Upload, `Document Files` section.
2. Compare the `Main Document` upload button label against the `Supporting Files` upload button label.
**Expected Result:** Both use the same label for the same action. **Currently FAILS** (BUG-15, wording changed since original report — re-verified 2026-07-30): `Upload File` (Main Document) vs `Upload Files` (Supporting Files) — singular/plural mismatch, no longer "Add Files".

**TC-DMU-BUG16 — No unexplained empty space below Supporting Files**
**Steps:**
1. Open Master Upload and scroll the right-hand `Document Files` column past the `Supporting Files` section.
**Expected Result:** No unexplained empty gap/box appears below it. **Currently FAILS** (BUG-16).

**TC-DMU-BUG17 — Editing down to zero files must still be blocked**
**Steps:**
1. Create a document with "No main document" checked and exactly 2 Supporting Files (no Main Document). Save — succeeds as a genuine no-main-document record.
2. Reopen the document for edit.
3. Delete both Supporting Files (soft-delete/pending state).
4. Click Save Document.
**Expected Result:** Save should be blocked with a validation message requiring at least one file (Main Document or Supporting File), matching the same rule enforced at creation time (TC-DMU-N16). **Currently FAILS — critical** (BUG-17): Save succeeds with zero errors, persisting a document with no files at all.

**TC-DMU-BUG18 — Editing down to exactly 1 file must trigger promotion to Main Document**
**Steps:**
1. Create a document with "No main document" checked and exactly 2 Supporting Files. Save — succeeds as a genuine no-main-document record.
2. Reopen the document for edit.
3. Delete exactly ONE of the two Supporting Files (soft-delete/pending state), leaving 1.
4. Click Save Document.
5. Reopen the document again and check the Revision History tab and the Document List's REVISIONS column.
**Expected Result:** The remaining single file should be promoted to Main Document with a Rev 0 entry, matching the same rule already correct at creation time (TC-DMU-45b) — Revision History should show "Rev0"/"LATEST", and the Document List should show "Rev0" (not "Initial"). **Currently FAILS — critical** (BUG-18): no promotion occurs; the file stays a Supporting File, "No main document" stays checked, and Revision History shows its no-main-document empty state.

**TC-DMU-BUG19 — Validation message must match the checkbox's capitalization**
**Steps:**
1. Open a New Document form and check "No main document".
2. Leave Supporting Files empty and click Save Document.
3. Read the inline validation message that appears below the Supporting Files section.
**Expected Result:** The message should reference the field using the same capitalization as the checkbox label, `"No main document"`. **Currently FAILS — minor** (BUG-19): message reads `A "no main document" record must include at least one Supporting File.` with a lowercase `n`.

### Post-deployment regression checklist
After any new deployment that touches the Document module, re-run **TC-DMU-BUG02 through BUG19** (BUG-01 stays dropped, BUG-10 stays blocked until BUG-09 is confirmed fixed) before touching anything else in this plan:
1. Run each case exactly as written above.
2. Update its **Status** in the table (`Confirmed` → `Fixed` once verified, or leave `Confirmed`/`Not reproduced` unchanged if still broken/unclear).
3. Only after all `Confirmed` ones flip to `Fixed` should the full A/B/C functional pass be re-run to catch any regressions the fix introduced elsewhere.
4. Any bug that flips to `Fixed` should stay in this table (don't delete the row) — mark it `Fixed` so there's a record, and note the date.

---

## D. END-TO-END HAPPY PATH

**TC-DMU-E2E-001 — Equipment Scope: create, link, keywords count/duplicate, verify listing**
**Steps:**
1. Click `+ New Document`, fill Document Name, select a content-rich Category/Document Type (Keywords section appears), Provided By.
2. Select `Scope` = `Equipment`. Click Save without linking — confirm blocked with inline validation.
3. Go to `Equipment Linking` tab, select one available Equipment record; return to Overview — validation clears.
4. Note the auto-selected suggested Keyword chip count (N). Expand `+ Add equipment/topic keywords`, tap 2 broad chips (total = N+2).
5. Type a duplicate of an existing chip's exact text into the custom-keyword input, press Enter — confirm no duplicate pill is created (total stays N+2).
6. Type a genuinely new custom keyword, press Enter (total = N+3).
7. Fill Remarks/Summary, upload a Main Document file, click Save Document.
8. Go to Document list, filter by Document Name/ID.
**Expected Result:** Save succeeds with toast "Document created successfully". Listing row matches all entered values: Document Name, Category, Document Type, Scope = Equipment, Provided By, Linked Equipment = 1, Keywords, Remarks.

**TC-DMU-E2E-002 — Spare Part Scope: create, link, keywords count/duplicate, verify listing**
**Steps:** Same as TC-DMU-E2E-001, with `Scope` = `Spare Part` and linking done via the `Spare Parts Linking` tab.
**Expected Result:** Save succeeds; listing row shows Scope = Spare Part, Linked Spares = 1, plus the same Keywords count/duplicate and full-detail-match checks as TC-DMU-E2E-001.

**TC-DMU-E2E-003 — General Scope: create, keywords count/duplicate, verify listing**
**Steps:** Same as TC-DMU-E2E-001, with `Scope` = `General` and **no** linking tab visited at all.
**Expected Result:** Save succeeds without ever showing a linking validation; listing row shows Scope = General, Linked Equipment and Linked Spares both empty/`-`, plus the same Keywords count/duplicate and full-detail-match checks as TC-DMU-E2E-001.

**Known-bug overlap:** in all three, the Keywords "X selected" count check is expected to fail against `BUG-05`, and the duplicate-keyword check is expected to fail against `TC-DMU-E08` — both already logged as confirmed live defects. These E2E cases will flip green automatically once those are fixed.

**TC-DMU-EDIT-002 — Delete a Supporting File in edit mode and verify removal**
**Steps:**
1. Create a document with a Main Document file and one Supporting File, then save.
2. Reopen it from the listing (exact match by Document Name — never a bare `.first()` on a filtered list).
3. Click the Delete (trash icon) button on the Supporting File's row.
4. Click Save Document.
5. Reopen the same document again from the listing.
**Expected Result:** Step 3 is a soft-delete — the row does not disappear immediately but flips to a red/line-through "pending removal" state with an "Undo remove" button. Step 4 succeeds. Step 5 confirms the Supporting Files section shows no entries — proving the delete persisted server-side, not just a local unsaved UI change. Only the document created in step 1 is ever touched.

**TC-DMU-EDIT-001 — Edit a self-created document**
**Steps:**
1. Create a document with known values (unique Document Name, Category, Document Type, Scope = General, Provided By, one Main Document file) and save.
2. From the Document List, filter by the created Document Name and click the row.
3. Check the Category and Document Type fields on the reopened form.
4. Change Document Name to a new unique value, and change Remarks/Summary text.
5. Click Save Document.
6. Return to the Document List, filter by the new Document Name.
**Expected Result:** Step 2 opens the same form pre-filled with the saved values in edit mode (breadcrumb shows the document name, Save Document button present). Step 3: Category and Document Type should show the values set at creation. Step 5 succeeds with a success toast. Step 6: the row shows the updated Document Name and Remarks; the old name no longer matches any row. Only the document created in step 1 is ever touched — never a pre-existing record.

## Execution Notes
- Run in the order above: **Functional (A) → Negative (B) → Edge (C)** — matches this document.
- All created test documents use a unique name pattern (e.g. `TEST-DOC-DMU-<case-id>-<timestamp>`) and are deleted/archived after verification; never edit or delete pre-existing production documents.
- Visibility/project-wall cases (A5, N07–N10, E13) require the two-client/two-project fixture described in Assumptions — flag as blocked/skipped if that fixture isn't available in the environment.
- Any label mismatch found while executing (e.g. UI still shows `Tags` or `Source`) should be filed as a defect referencing the exact field and screen, not silently worked around in the test.
