# Controlled Drawings — Client Feedback Item 104

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), ROGGER_CLIENT (Client)
**Date:** 2026-09-30

Source: client feedback item #104 (numbered per the client's "Comments to Controlled Dwgs" tracking doc / `General comments - LA Staging 19 Aug26 (2).pdf`, item 104). Tested end-to-end on two existing fixture drawings already in project 2609-01: `2609-01-LA01-R00` (Active/Client Approved) and `2609-01-LA03-R00` (Rejected). One new append-only Decision Record was added to LA01-R00 as part of testing, logged with a "QA test point 104..." purpose for traceability, matching prior convention.

**Note on test setup:** the Client account (ROGGER_CLIENT / `somveergurjar.megaminds+11@gmail.com`) had its project access to 2609-01 in state **REVOKED** (set 10 Sept 2026) at the start of this pass — a side effect of an earlier, unrelated test round — so it had no visible projects at all. This is a project-level User Access action, still confined to 2609-01, so access was temporarily restored (Edit Project → User Access → Set Access, same Commercial & Technical profile and 09-10-2026 start date it already had) to run the client-side checks below, then reverted back to REVOKED immediately afterward, confirmed by re-checking the client's Projects list (only 2607-04 visible again, same as before this pass started).

---

## Item 104 — Decision records after Approved/Rejected outcome

> **Client:** cannot add records after Approved. **TPS:** may add append-only records that don't change status or the package. **Amendments:** need a new revision.
>
> Full PDF wording (item 104): "Decision Records after Approved and Rejected outcomes. When client has already approved the drawing, they do not have option to append any decision record or revision input in case it contradicts the Approval. After Approved, the client cannot add further Decision Records or Revision Inputs. TPS may add append-only records. TPS records must not change the client's approval, drawing status or locked package. Any drawing amendment requires a new revision."

### TC_GC_104a - Client Has No Add-Record Control on an Approved Drawing
Steps
1. Log in as Client (ROGGER_CLIENT).
2. Open `2609-01-LA01-R00` (Client Status: **Approved**) → Approval Details tab.
3. Inspect all visible buttons/controls on the page, then expand "Decision Records & Revision Inputs" via "Open Register" and inspect its controls too.
4. Also click "Open Approval Review" to confirm it does not surface a decision-submission form now that the drawing is already Approved.
Expected Result
- No "Add Decision Record / Revision Input" button (or any equivalent add/append control) is visible to the Client anywhere on the Approval Details tab or in the expanded register, before or after clicking "Open Approval Review".

**Status: PASS (verified 2026-09-30).** On `2609-01-LA01-R00` (TPS Status Approved, Client Status Approved), the Client's Approval Details tab shows only read-only controls: "Open Approval Review", "What does approval mean?" and "Open Register" / "View Details" on existing rows. The expanded "Decision Records & Revision Inputs" register lists the two records visible at the Client's access level (a Client Markup entry and one Client-access "Correspondence" entry from an earlier round) but has **no** "Add Decision Record / Revision Input" button — that control only appears for TPS accounts (see TC_GC_104b). Clicking "Open Approval Review" reloads the same read-only Approval Details view; it does not open a decision-submission form, since the drawing is already Approved and needs no further client action. Evidence: `user-stories/evidence/GC_PT104_client_approved_no_add_control.png`, `user-stories/evidence/GC_PT104_client_approved_register_no_add_button.png`.

### TC_GC_104b - TPS Can Add an Append-Only Record on an Approved Drawing Without Changing Status or Package
Steps
1. Log in as Super Admin.
2. Open `2609-01-LA01-R00` (Approved) → Approval Details tab → "Open Register".
3. Record the current TPS Status, Client Status, Issue PDF filename and Source File filename (Overview tab) before making any change.
4. Click "Add Decision Record / Revision Input", fill Record Type = Decision Record, Provided By = TPS, Purpose = "QA test point 104 — TPS append-only Decision Record added after client Approved outcome (verifying it does not change status/package)", Access = Client Access, then click "Add Record".
5. Re-check TPS Status, Client Status, and the Overview tab's Drawing File Package (Issue PDF / Source File) after the add.
Expected Result
- The "Add Decision Record / Revision Input" control is available to TPS on an Approved drawing.
- The new record is added successfully and appears in Approval History as a new "Supporting evidence added by TPS" event, without altering any prior record.
- TPS Status and Client Status remain **Approved** / **Approved** after the add.
- The Drawing File Package (Issue PDF `2609-01-LA01-R00-PDF.pdf`, Source File `2609-01-LA01-R00-SOURCE.dwg`) is unchanged and still shown as locked ("the file package can no longer be replaced once this revision has been TPS-approved").

**Status: PASS (verified 2026-09-30).** As Super Admin, "Add Decision Record / Revision Input" was visible and functional on the Approved `2609-01-LA01-R00`. Submitting the form produced a "Decision record added successfully" toast and a new Approval History row: "30 Sept 2026, 15:46 (GMT+8) — Supporting evidence added by TPS — SG_USER_ADMIN — Decision Record | QA test point 104…", appended below (not replacing) the existing history. After the add, TPS Status and Client Status were both still **APPROVED**, and the Overview tab's Drawing File Package still showed the same `2609-01-LA01-R00-PDF.pdf` / `2609-01-LA01-R00-SOURCE.dwg` files, still locked. Evidence: `user-stories/evidence/GC_PT104_tps_add_decision_record_form.png`, `user-stories/evidence/GC_PT104_tps_package_unchanged_after_add.png`.

### TC_GC_104c - Same Client-Blocked / TPS-Append-Only Behaviour Confirmed on a Rejected Drawing
Steps
1. Log in as Client (ROGGER_CLIENT). Open `2609-01-LA03-R00` (Client Status: **Rejected**) → Approval Details tab → "Open Register". Inspect for any add-record control.
2. Log in as Super Admin. Open the same `2609-01-LA03-R00` → Approval Details tab → "Open Register". Inspect for the "Add Decision Record / Revision Input" control (presence/enabled state only — not submitted, to avoid adding further test data on top of the existing fixture).
Expected Result
- The Client sees no add-record control on the Rejected drawing either (same restriction as Approved).
- TPS still sees the "Add Decision Record / Revision Input" control, present and not disabled, on the Rejected drawing.

**Status: PASS (verified 2026-09-30).** On `2609-01-LA03-R00` (Rejected), the Client's expanded register shows the same read-only shape as the Approved case — "Hide" and "View Details" only, no add control. The Super Admin's expanded register on the same drawing shows "Add Decision Record / Revision Input" present and clickable (not disabled). This confirms the append-only behaviour described in the source PDF ("Decision Records after Approved **and Rejected** outcomes") holds for Rejected too, on both sides. Evidence: `user-stories/evidence/GC_PT104_client_rejected_register_no_add_button.png`, `user-stories/evidence/GC_PT104_tps_rejected_add_button_present.png`.
**Documentation note (not a bug):** tracker row 104's own summary text only mentions "Approved" ("Client: cannot add records after Approved"); the underlying source PDF sentence explicitly covers "Approved **and** Rejected outcomes". The app's actual behaviour already matches the fuller PDF wording (confirmed above) — this is only a gap in the tracker's one-line summary, not in the product. Worth a follow-up edit to the tracker's item-104 description to also name Rejected, so a future reader doesn't assume the restriction is Approved-only.

### Not covered
- "Amendments need a new revision" (the third clause of item 104) is the same "new revision gating" behaviour already covered elsewhere in the tracker (see the Cross-references note: "New revision gating: 93, 110, 116 and 100") and was not re-tested here to avoid duplicating those points.
- The `2609-01-LA01-R00` Approval History already contained one older row — "10 Sept 2026, 19:44 — Supporting evidence added by client — ROGGER_CLIENT — Correspondence" — recorded by a previous test round, timestamped *after* that drawing's Approved decision. Today's live UI check (TC_GC_104a) found no way to reproduce that from the Client side — no add control exists for the Client on an Approved (or Rejected) drawing in the current build. This older row is left as-is (untouched, matching the "append-only, never edit history" rule) and is noted here for transparency, not treated as a live finding since it could not be reproduced today.

---

## Summary

| Item | Result |
|---|---|
| 104a — Client has no add-record control (Approved) | **PASS** |
| 104b — TPS can add append-only record (Approved), status/package unchanged | **PASS** |
| 104c — Same behaviour confirmed on Rejected | **PASS** (tracker wording gap noted, not a product bug) |
