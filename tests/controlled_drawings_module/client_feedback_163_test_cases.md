# Controlled Drawings — Client Feedback Item 163

**Title:** Dwg LA18 — Creating a New Internal Revision Removes the Released Revision
**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), VOLVO USER'S (TPS Engineer), ROGGER_CLIENT (client; access granted for the run and revoked afterwards)
**Date:** 2026-10-07
**Fixture:** new drawing `2609-01-LA98` ("AUTOMATION TEST P163 685158", Layout / General, Client Approval Required = No). An earlier run created `2609-01-LA97` the same way; it was not used for the final results.
**Spec:** `zz-point163-phases.spec.ts` (phases `sa`, `client`, `eng`, `client-r00`, `client-revs`, `sa-revs`), plus `zz-point163-revoke.spec.ts` for cleanup.

## Reported behaviour

On the client's UAT, LA18-R00 was released and visible to the client. After R01 was created as a new internal revision, the whole drawing disappeared from the client's Drawing Register (search "LA18" returned "No items found matching your filters"). In the Super Admin view, R00's Approval Details lost its earlier details.

## Rules this point must satisfy (from the client's Expected list)

1. The client keeps seeing and downloading R00 while R01 is Draft, Pending TPS Review, T3 or otherwise unreleased.
2. R01 stays hidden from the client.
3. Creating R01 does not change R00's release, visibility or access status.
4. The register switches from R00 to R01 only after R01 is separately released and authorised.
5. R01 may appear in Revision History with its status, but its details, files and actions stay locked until TPS releases it.
6. Register, search results and direct download links keep resolving to R00.

## How R00 reaches the client (needed to set up the precondition)

For a drawing with Client Approval Required = No: TPS Engineer **Complete TPS Review** → Super Admin **Override - Release Now** (skips the 6-hour reversal window) → Super Admin **Grant Authorized Access** (Approval Details → Open Approval Review → Grant Authorized Access → Grant Access). Until the Grant step, the client sees nothing. The register visibility then moves from T3 - Internal Only to T2 - Authorized Access.

## Test cases

### TC_GC_163a — Precondition: released R00 is visible to the client before R01 exists
**Steps:** Release LA98-R00 as above. Log in as the client, open project 2609-01 → Drawings, filter Drawing No "LA98".
**Expected:** One row, R00, ACTIVE, APPROVED, Client "NOT REQUIRED". Drawing opens; Overview lists the R00 issue PDF; Approval Details shows "Released for client access".
**Status: PASS.** Evidence: `GC_PT163_client_before_register.png`, `GC_PT163_client_before_Approval_Details.png`.

### TC_GC_163b — Creating R01 does not remove the drawing from the client register (the reported bug)
**Steps:** As TPS Engineer, open LA98 → Revision History → Create New Revision (PDF + source file, reason "Design update") → Create R01. Log in as the client, filter Drawing No "LA98".
**Expected:** The LA98 row is still listed and still shows R00 ACTIVE / APPROVED.
**Status: PASS (the reported behaviour did not reproduce).** Engineer view shows `2609-01-LA98-R01`, "DRAFT / PENDING TPS REVIEW". Client register still returns `2609-01-LA98 R00 … ACTIVE APPROVED NOT REQUIRED`. Evidence: `GC_PT163_eng_after_r01.png`, `GC_PT163_client_after_register.png`.

### TC_GC_163c — Searching the client register by drawing number resolves to R00 after R01 exists
**Steps:** As the client, type "LA98" in the Drawing No filter after R01 was created.
**Expected:** Exactly one result, the R00 row (not "No items found").
**Status: PASS.** Same evidence as TC_GC_163b.

### TC_GC_163d — Client can still download R00 after R01 exists
**Steps:** As the client, open LA98 → Revision History → click `2609-01-LA98-R00-PDF.pdf`.
**Expected:** The file downloads.
**Status: PASS.** Browser download event fired with filename `2609-01-LA98-R00-PDF.pdf`. Evidence: `GC_PT163_client_r00b_after_pdf_click.png`.

### TC_GC_163e — R00's release status and access are unchanged by R01 creation
**Steps:** As the client, open LA98 → Approval Details after R01 exists.
**Expected:** Same as before R01: APPROVED, "Released for client access: 07 Oct 2026, 19:45 (GMT+8)", "Released via Grant Authorized Access by SG_USER_ADMIN", history rows intact.
**Status: PASS.** Text identical to TC_GC_163a. Evidence: `GC_PT163_client_after_Approval_Details.png`.

### TC_GC_163f — The unreleased R01 stays locked when the client opens it
**Steps:** As the client, open LA98 → Revision History → click the R01 row.
**Expected:** R01 details, files and actions are not shown.
**Status: PASS.** The page shows "It hasn't been released for your review. Check back once TPS has released it." with only a "Go Back" button on every tab. Evidence: `GC_PT163_client_revs_R01_Overview.png`.

### TC_GC_163g — R01 file download is rejected for the client
**Steps:** As the client, click `2609-01-LA98-R01-PDF.pdf` in Revision History.
**Expected:** No file is delivered.
**Status: PASS.** No download or new page. The API call `…/api/controlled-drawings/revision/497/download` returned **403**. Evidence: `GC_PT163_client_r00b_after_r01_pdf_click.png`.

### TC_GC_163h — R01's file name is not exposed to the client in Revision History
**Steps:** As the client, open LA98 → Revision History while R01 is unreleased.
**Expected (per rule 5):** R01 may be listed with its status, but its files stay locked, so its file name should not appear as a clickable file.
**Status: FAIL (minor).** The list shows `R01 · DRAFT · ISSUE PDF · 2609-01-LA98-R01-PDF.pdf · PENDING TPS REVIEW`, and the file name is a clickable control. Clicking it gives the 403 from TC_GC_163g with no on-screen message. The file itself is protected; the name and the silent failure are the gap. Evidence: `GC_PT163_client_r00_revhist.png`.

### TC_GC_163i — Super Admin's frozen R00 snapshot keeps its approval details
**Steps:** As Super Admin, open LA98 (current revision R01) → Revision History → R00 → Approval Details.
**Expected:** Banner "Selected Revision: R00 — Read-Only … CURRENT REVISION: R01". Approval details are still present (the client's screenshot showed them blank).
**Status: PASS (not reproduced).** The banner is present, and Approval Details still show "Approved by VOLVO USER'S", the release timestamp, "Released via Grant Authorized Access", and the history rows "Released for Client Access", "Client approval not required", "TPS approved", "Revision R00 created". Evidence: `GC_PT163_sa_revs_R00_Approval_Details.png`.

### TC_GC_163j — Super Admin register shows R01 as current with "R00 active" and T3
**Steps:** As Super Admin, filter Drawing No "LA97" in the project Drawings tab after R01 was created.
**Expected:** The row reflects R01 as the working revision while R00 stays active.
**Status: PASS.** `2609-01-LA97 R01 … DRAFT ↳ R00 active PENDING TPS REVIEW T3 - INTERNAL ONLY`. Evidence: `GC_PT163_sa_after_r01.png`.

### TC_GC_163k — Register switches from R00 to R01 only after R01 is separately released
**Steps:** On LA98 (R01 still Draft / Pending TPS Review): Engineer Complete TPS Review → Super Admin Override - Release Now → Super Admin Grant Authorized Access. Then as the client check the register, Revision History and both downloads.
**Expected:** Register moves to R01; R00 stays reachable; R01 files now download.
**Status: PASS (executed 2026-10-08).** Before the grant the client register showed R00 (TC_GC_163b). After: `2609-01-LA98 R01 … ACTIVE APPROVED NOT REQUIRED`. Revision History: `R01 ACTIVE · 2609-01-LA98-R01-PDF.pdf · APPROVED` and `R00 SUPERSEDED · 2609-01-LA98-R00-PDF.pdf`. R01 PDF download returns 200 (it was 403 before release). R00 PDF still downloads (200). R00 opens as "Selected Revision: R00 — Read-Only … CURRENT REVISION: R01". Super Admin release line: "Released for client access: 08 Oct 2026, 16:00 — Released via Grant Authorized Access by SG_USER_ADMIN". Evidence: `GC_PT163_k_client_register.png`, `GC_PT163_k_client_revhist.png`, `GC_PT163_k_client_r00_selected.png`, `GC_PT163_k_sa_after_r01_grant.png`.

### TC_GC_163l — Variant from the client's UAT: R01 created during the reversal window with supporting files
**Context:** The client's drawing title was "UAT – SUPPORTING FILES REVERSAL WINDOW". If their bug depends on supporting files added to R00 or R01, the plain flow above would not trigger it.
**Status: NOT EXECUTED.** Needs the client's exact steps or a supporting-files variant on 2609-01.

## Summary

| Case | Result |
|---|---|
| 163a precondition | PASS |
| 163b register keeps the drawing | PASS |
| 163c search resolves to R00 | PASS |
| 163d R00 download | PASS |
| 163e R00 status unchanged | PASS |
| 163f R01 locked page | PASS |
| 163g R01 download blocked (403) | PASS |
| 163h R01 file name hidden | FAIL (minor) |
| 163i Super Admin R00 snapshot | PASS |
| 163j Super Admin register row | PASS |
| 163k R01 release switches register | PASS |
| 163l supporting-files variant | NOT EXECUTED |

**Overall:** the reported disappearance did not reproduce on dev with the plain flow. One minor gap (TC_GC_163h) and two open cases.

## State left behind

- ROGGER_CLIENT's access to 2609-01 was revoked at the end (row reads REVOKED).
- `2609-01-LA97` and `2609-01-LA98` remain in the project, each with R00 and R01 (audit records are not deleted from automation).

## Retest 2026-10-22 (TC_GC_163h only)

Drawing `2609-01-EL12` (Electrical, R00 ACTIVE and released via Grant Authorized Access; R01 created as Draft with unique files). Client = UAT NAMETEST (temporary grant, revoked again).

| ID | Check | API | UI | Result |
|---|---|---|---|---|
| 163h | R01 file name hidden from client | client drawing list still shows the drawing at R00 | Revision History lists `2609-01-EL12-R01-PDF.pdf` as greyed plain text with no preview/share/download icons; clicking it sends no file request and shows no message; opening R01 shows "It hasn't been granted authorized access yet." | **NOT FIXED as written** (name still shown). The silent-403 click path of the original report is gone. |

State left behind: EL12 has R00 released to client access and an unreleased R01 Draft; UAT NAMETEST REVOKED. Scripts: `zz-point163-retest-setup.spec.ts`, `-retest-client.spec.ts`, `-retest-clientapi.spec.ts`, `-retest-state.spec.ts`.
