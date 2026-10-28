# Controlled Drawings — Client Feedback Item 164

**Title:** After R01 is created, the historical TPS Status details for R00 disappear from Approval Details (only the status label remains)
**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin), VOLVO USER'S (TPS Engineer), ROGGER_CLIENT (client; access granted for the run and revoked afterwards)
**Date:** 2026-10-08
**Fresh data created for this point (Client Approval Required = Yes):**
- `2609-01-LA00` "AUTOMATION TEST p164 REJ 262658" — released for client review, then **rejected by the client**, then R01 created. Mirrors the client's LA19 example.
- `2609-01-GA09` "AUTOMATION TEST p164 REC 262658" (Component GA/3D) — released for client review, then **recalled by Super Admin**, then R01 created. Mirrors the client's LA20 example.
**Spec:** `zz-point164-phases.spec.ts` (phases `eng-create`, `eng-upload-rec`, `sa-release`, `client-reject`, `sa-before`, `eng-r01`, `sa-after`), plus `zz-point163-revoke.spec.ts` for cleanup.

## Reported behaviour

After R01 is created, R00's **TPS Status** card in Approval Details shows only its status label ("Released for client review" on the rejected drawing, "Recalled from client review" on the recalled one) and an empty box where the approver, timestamps and override line used to be. The client's "before R01" screenshot of the recalled drawing showed those details.

## Rule

R00 is a frozen historical revision and must keep its complete TPS approval and release information (decision, reviewer, timestamps). Creating R01 must create a separate approval record and not change or remove anything recorded against R00.

## Test cases

### TC_GC_164a — Precondition: rejected drawing shows full TPS Status before R01
**Steps:** Release LA00-R00 for client review (Super Admin override), client rejects ("Technical correction required"). As Super Admin and Engineer open Approval Details.
**Expected:** TPS Status card lists approver, approval time, release time, override line.
**Status: PASS.** Card shows `RELEASED FOR CLIENT REVIEW · Approved by VOLVO USER'S · 08 Oct 2026, 14:01 · Released for client review: 08 Oct 2026, 14:35 · "TPS approval remains in the audit trail; client rejection does not overwrite it." · Released early via Super Admin override by SG_USER_ADMIN · 08 Oct 2026, 14:35`. Evidence: `GC_PT164_sa-before_REJ_SA.png`, `GC_PT164_eng_before_REJ.png`.

### TC_GC_164b — Rejected drawing: R00 TPS Status keeps its details after R01 (Engineer view)
**Steps:** As Engineer, Revision History → Create New Revision → Create R01. Open Revision History → R00 → Approval Details.
**Expected:** Banner "Selected Revision: R00 — Read-Only"; TPS Status card unchanged.
**Status: PASS (not reproduced).** R01 created (`2609-01-LA00-R01`, DRAFT / PENDING TPS REVIEW). R00's card still shows the label, "Approved by VOLVO USER'S", both timestamps and the override line. Evidence: `GC_PT164_eng_after_REJ.png`.

### TC_GC_164c — Rejected drawing: same check as Super Admin
**Status: PASS (not reproduced).** Same lines present. Banner also shows "Superseded — Not for Use. Superseded on: 08 Oct 2026, 14:46. Replaced by: R01." Evidence: `GC_PT164_sa-after_REJ_SA.png`.

### TC_GC_164d — Precondition: recalled drawing shows full TPS Status before R01
**Steps:** Release GA09-R00 for client review (override), then Super Admin → Recall From Client Review (reason "Point 164 test recall") → Confirm Recall.
**Expected:** TPS Status card shows approver and release details; Client Status shows recall reason and plant-user notification.
**Status: PASS.** TPS card: `RECALLED FROM CLIENT REVIEW · Approved by VOLVO USER'S · 08 Oct 2026, 14:28 · Released for client review: 08 Oct 2026, 14:35 · Released early via Super Admin override by SG_USER_ADMIN`. Evidence: `GC_PT164_sa-before_REC_SA.png`, `GC_PT164_eng_before_REC.png`.

### TC_GC_164e — Recalled drawing: R00 TPS Status keeps its details after R01 (Engineer view)
**Status: PASS (not reproduced).** R01 created (`2609-01-GA09-R01`). R00's card is identical to TC_GC_164d. Evidence: `GC_PT164_eng_after_REC.png`.

### TC_GC_164f — Recalled drawing: same check as Super Admin (the client's LA20 screenshot view)
**Status: PASS (not reproduced).** The card is visibly populated, not an empty box. Evidence: `GC_PT164_sa-after_REC_SA.png`.

### TC_GC_164g — Client Status card and Approval History on R00 also survive R01
**Status: PASS.** Rejected drawing: "Client rejected: 08 Oct 2026, 14:40 · REASON(S) Technical correction required · Recorded by ROGGER_CLIENT". Recalled drawing: "Recalled by SG_USER_ADMIN · RECALL REASON · Sent to 2 authorised plant users". Approval History rows (record created, TPS review, reversal window, override release, client rejected / recalled) are all still listed.

### TC_GC_164h — R01 gets its own separate approval record
**Steps:** As Super Admin, open the current revision (R01) of LA00 and GA09 → Approval Details.
**Expected:** R01 has its own TPS and Client Status cards and its own history, with nothing copied from R00.
**Status: PASS** (executed 2026-10-08, after first being left unrun). Both drawings: TPS card `PENDING TPS REVIEW · Uploaded by TPS: 08 Oct 2026 (R01 time)` with the "TPS Release for Client Review" action; Client card `PENDING TPS RELEASE`; history has only `TPS review started` and `Record created — Revision R01 created`. No R00 release, override, rejection or recall entries appear on R01. Evidence: `GC_PT164_sa_r01_REJ.png`, `GC_PT164_sa_r01_REC.png`.

### TC_GC_164i — Explanatory note on the rejected card after R01
**Steps:** Compare the rejected drawing's R00 TPS card while R00 is current and after R01 exists.
**Status: PASS with observation.** The line "TPS approval remains in the audit trail; client rejection does not overwrite it." shows while R00 is current and is gone once R00 is superseded. All decision data (approver, times, override line) stays. Decide with the client whether the note should also stay on the frozen snapshot.

### TC_GC_164j — Uppercase and label casing in Approval Details
**Steps:** Read DOM text and computed `text-transform` of badges and headings on R00 and R01.
**Expected:** The same kind of label uses the same casing everywhere.
**Status: PASS (consistent), with two small notes.** Status badges (`Pending TPS Review`, `Rejected`, `Released for Client Review`, `Recalled from Client Review`, `Drawing Recalled`, `Pending TPS Release`) are stored in normal case and shown uppercase by CSS; section headings (`TPS Status`, `Client Status`, banner text) stay normal case. The header badges `DRAFT / PENDING TPS REVIEW` and `REJECTED - NOT FOR USE` are already uppercase in the text. Notes: (1) the same event is spelled `Recalled from Client Review` in the badge and `Recalled from client review` in the history row; (2) the header badge uses a plain hyphen (`REJECTED - NOT FOR USE`) while the banner text uses em dashes.

### TC_GC_164k — Audit Log entries that exist are valid
**Steps:** Admin → Audit Log, search project 2609-01, open VIEW on the R01 create, R01 upload, project access grant and revoke rows.
**Expected:** Correct module, drawing number, revision, actor, timestamp and details.
**Status: PASS.** `CREATE 2609-01-LA00 (REV: R01) by VOLVO USER'S 08/10/2026 14:46` → details: project 2609-01 — SG_INSURE'S_AUTOMATION, NEW REVISION R01, REVISION REASON DESIGN UPDATE. `UPLOAD` → 1 file, `2609-01-LA00-R01-SOURCE.DWG`, SOURCE FILE, linked to the drawing. `GA09 R01 CREATE` identical pattern. `PROJECT ACCESS GRANT` (14:30) shows profile, start date 2026-09-10, no expiry; `REVOKE` (14:51) shows previous validity, previous expiry and the reason. Evidence: `GC_PT164_audit_detail_*.png`.
**Casing notes:** the detail view uppercases values, including the file extension (`.DWG` for a `.dwg` file) and the revocation reason (typed "Point 163 test cleanup", shown "POINT 163 TEST CLEANUP"). Check this is display-only.

### TC_GC_164l — Approval actions are NOT in the master Audit Log (by design)
**Rule (confirmed by the product owner 2026-10-08):** approval-related audits are shown only inside the drawing, in the Approval History on the Approval Details tab. They are not written to the master Audit Log module.
**Steps:** Load the full Audit Log (650 rows, with and without the project search) and look for TPS review, release, override, recall, plant-user notification and client rejection events between 14:01 and 14:51.
**Expected:** None of them appear in the master Audit Log. Only module-level events (login, drawing create, upload, project access) appear.
**Status: PASS.** The only non-login rows for 2609-01 that day are drawing CREATE and UPLOAD and project access GRANT and REVOKE. (This was first logged as a FAIL on 2026-10-08 before the rule above was known; corrected.)

### TC_GC_164m — Every approval action is recorded in the drawing's Approval History with actor, time and details
**Steps:** As Super Admin open R00 → Approval Details → Approval History on LA00 (rejected) and GA09 (recalled). Click View Details on every row that has it.
**Expected:** One row per action, with the right user, timestamp, a details line and, where a reason or comment was entered, that text.
**Status: PASS.** LA00 (7 rows, newest first): Client rejected (ROGGER_CLIENT, 14:40, "Authenticated LiveAccess decision | Revision R00 | No attachment supplied", View Details comment "Technical correction required"); Released for Client Review (SG_USER_ADMIN, 14:35, "Client approval requested"); Released via Super Admin override (SG_USER_ADMIN, 14:35, comment "Point 164 test release"); Reversal window started, TPS review completed, TPS review started, Record created (VOLVO USER'S, 14:01). GA09 (8 rows): Plant users notified ("Notified 2 plant users"); Recalled from client review (SG_USER_ADMIN, 14:35, comment "Point 164 test recall"); Released for Client Review; Released via Super Admin override; Reversal window started and TPS review completed (14:28); TPS review started (14:13); Record created (14:06). Evidence: `GC_PT164_hist_detail_REJ_0.png`, `GC_PT164_hist_detail_REJ_3.png`, `GC_PT164_hist_detail_REC_1.png`.
**Observations:** (1) The client's rejection row shows only the selected reason in View Details; the free-text comment ("Point 164 client side reject test.") is shown in the Client Status card but not in the history detail. (2) The engineer's "TPS Release for Client Review" click shows as "TPS review completed" plus "Reversal window started"; the "Released for Client Review" row is attributed to SG_USER_ADMIN because the override performed the actual release.

### TC_GC_164n — Approval History is preserved on R00 after R01 exists
**Status: PASS.** The same rows listed in 164m are present on the frozen R00 after R01 was created (see TC_GC_164g). R01's own history starts fresh (TC_GC_164h).

## Summary

| Case | Result |
|---|---|
| 164a rejected, before R01 | PASS |
| 164b rejected, after R01, Engineer | PASS |
| 164c rejected, after R01, Super Admin | PASS |
| 164d recalled, before R01 | PASS |
| 164e recalled, after R01, Engineer | PASS |
| 164f recalled, after R01, Super Admin | PASS |
| 164g Client Status and history retained | PASS |
| 164h R01 has its own approval record | PASS |
| 164i note on rejected card after R01 | PASS (observation) |
| 164j label casing in Approval Details | PASS (2 notes) |
| 164k existing Audit Log entries valid | PASS (casing note) |
| 164l approval actions absent from master Audit Log (by design) | PASS |
| 164m every action in Approval History with actor, time, details | PASS (2 observations) |
| 164n Approval History preserved on R00 after R01 | PASS |

**Overall for point 164: PASSED.** The disappearing TPS Status details did not reproduce for either example. Approval audits live in the drawing's Approval History (not in the master Audit Log), as intended.

## Side findings (not part of 164)

- **Drawing number sequence:** the second Layout drawing failed with "Failed to create drawing. Please try again." while the form showed number `2609-01-LA00` (the first Layout drawing had already taken LA00 after LA97/LA98). It looks like the two-digit LA series on 2609-01 is used up and wrapped. Not investigated further.
- **Test clutter:** repeated create attempts left `2609-01-GA10` and `2609-01-GA11` with the same title as GA09, both stuck at "Awaiting file".

## State left behind

ROGGER_CLIENT access to 2609-01 was revoked at the end (row reads REVOKED). Test drawings LA00 and GA09 (each R00 + R01), plus GA10 and GA11, remain in the project.
