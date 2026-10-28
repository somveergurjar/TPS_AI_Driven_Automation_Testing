# Controlled Drawings — Client Feedback Item 114

**Tested on:** `dev.liveaccess.ai`, Project **2609-01 / SG_INSURE'S_AUTOMATION** (designated project scope)
**Accounts used:** SG_USER_ADMIN (Super Admin); ROGGER_CLIENT (Client) login was attempted but not usable this round — see TC_GC_114e setup note
**Date:** 2026-09-30

Source: client feedback item #114 (numbered per the client's "Comments to Controlled Dwgs" tracking doc / `General comments - LA Staging 19 Aug26 (2).pdf`, item 114). Tested by (a) reading the existing, pre-existing Approval History on fixtures `2609-01-LA01-R00` (Route A, Client Approved), `2609-01-LA03-R00` (Route A, Client Rejected) and `2609-01-UT02-R00` (Route B) as historical baselines, and (b) driving two **brand-new, live event chains** on the fixed Pending-TPS-Review fixtures `2609-01-LA07-R02` (Route A — Client Review Required) and `2609-01-LA42-R00` (Route B — Client Review Required: No) through TPS review-complete → reversal → re-complete → release → client-decision, to capture exactly what label text the *current* code generates today, not just what's frozen in old records.

**Live actions taken (all scoped to project 2609-01 only):**
- `2609-01-LA07-R02` (Route A, was "PENDING TPS REVIEW"): clicked **TPS Release for Client Review** (produced the "TPS review completed" event), then **Reverse Approval** (produced "TPS review reversed", reason: "QA test point 114 — verifying live Approval History label for TPS review reversal on a Route A drawing"), then **TPS Release for Client Review** again, then Super-Admin **Override - Release Now** (reason: "QA test point 114 — overriding reversal window to release LA07 to client..."), then **Record Decision Received Outside LiveAccess → REJECTED** (Client Representative "Rogger Cliff (QA test point 114)", channel Email, reason "Technical correction required", comments/decision summary "QA test point 114 — drawing dimensions do not match site survey…", one dummy evidence file `decision_record.txt` attached). Final state: `2609-01-LA07-R02` is now **REJECTED - NOT FOR USE** (TPS Status still "RELEASED FOR CLIENT REVIEW", Client Status "REJECTED"). This is a genuine, intentional state change to this fixture — it was previously a clean Pending-TPS-Review drawing usable for other points' "not yet released" scenarios; it is not anymore. Left as-is per the task's "drive through full lifecycle, your call" guidance, and documented here for anyone reusing this fixture later.
- `2609-01-LA42-R00` (Route B, was "PENDING TPS REVIEW"): clicked **Complete TPS Review**. Final state: `2609-01-LA42-R00` is now **REVIEW COMPLETED – APPROVAL SCHEDULED** (inside its 6-hour reversal window at the time of this pass), not reversed back. Also a genuine, intentional state change for future reference.
- No pre-existing history record was edited or deleted on any drawing (including LA01/LA03/UT02, which were read-only in this pass).

---

## Item 114 — Approval History labels (Route A relabeling + underlying status logic)

> **Full PDF wording (item 114):** "For approval history, for route with Client approval required, we should not have 'TPS approved' to be consistent. Before the client decides, the events should be: TPS review started → TPS review completed → Reversal window started → [TPS review reversed, if reversed] → Released for Client Review → Client approved or Client rejected. It should not record TPS approved or TPS approval reversed during the internal review stage. When the client approves: Client Status becomes Approved. TPS Status becomes Approved. Drawing Status becomes Active. Audit records Client approved and Revision became Active. If the client rejects it, there is no TPS approved event. The TPS Status remains Released for Client Review, while the Client Status becomes Rejected. The repeated review and reversal entries in the screenshot are acceptable because audit history must retain every action, but their labels should be changed: **TPS approved → TPS review completed**, **TPS approval reversed → TPS review reversed**, **Internal engineering approval completed → Internal engineering review completed**. For Route B, where client approval is not required, TPS approved and TPS approval reversed are correct because TPS approval is the final approval route."
>
> Tracker paraphrase: Route A: "TPS approved"→"TPS review completed", "TPS approval reversed"→"TPS review reversed", "Internal engineering approval completed"→"…review completed". On client approval: Client Status and TPS Status both become Approved, drawing becomes Active. On client rejection: no TPS approved event. Route B: "TPS approved" labels are correct (unchanged).

### TC_GC_114a - Route A: "TPS approved" Relabeled to "TPS review completed" (live event)
Steps
1. Log in as Super Admin (SG_USER_ADMIN).
2. Open `2609-01-LA07-R02` (Route A, "Client Review Required: Yes"), confirmed **PENDING TPS REVIEW** → Approval Details → Open Approval Review.
3. Click **TPS Release for Client Review** (the control whose own copy reads "Confirms TPS review is complete and schedules the drawing for client review after 6 hours").
4. Read the newly-created top row of the Approval History table.
5. Cross-check against the pre-existing historical Approval History on `2609-01-LA01-R00` (Route A, Client Approved) and `2609-01-LA03-R00` (Route A, Client Rejected), both created before this pass.
Expected Result
- The event for "TPS review is complete" reads **"TPS review completed"**, not "TPS approved", per the requested relabeling.

**Status: PASS on the live/fresh event — but with a real historical-data gap.** On `2609-01-LA07-R02`, clicking "TPS Release for Client Review" produced a new Approval History row: **"TPS review completed" — SG_USER_ADMIN — "Internal engineering review completed"** (30 Sept 2026, 20:30). This is the exact wording the client asked for, confirmed **live, freshly generated by the current code** — not just old copy. Repeating the action later in the same pass (release → reverse → release again) produced the identical correct label a second time (20:34), confirming it isn't a one-off. **However**, the pre-existing historical fixtures `2609-01-LA01-R00` and `2609-01-LA03-R00` — both created earlier, before this pass — still display the **old** label in their own Approval History: **"TPS approved" — SG_USER_ADMIN — "Internal approval completed"** (see TC_GC_114c for the full row text). The PDF explicitly says "the repeated review and reversal entries... are acceptable because audit history must retain every action, but their labels should be changed" — implying old/repeated entries should also show the corrected wording, which is not the case here: the relabeling only applies to newly-generated events going forward; it has not been retroactively applied to already-stored history. Evidence: `user-stories/evidence/GC_PT114_la07_after_release_tps_review_completed_label.png` (fresh "TPS review completed" event), `user-stories/evidence/GC_PT114_la01_historical_client_approved.png` and `user-stories/evidence/GC_PT114_la03_historical_client_rejected.png` (old "TPS approved" wording still showing today).

### TC_GC_114b - Route A: "TPS approval reversed" Relabeled to "TPS review reversed" (live event)
Steps
1. Continuing from TC_GC_114a on `2609-01-LA07-R02`, now in "RELEASE SCHEDULED" state (inside the 6-hour reversal window).
2. Click **Reverse Approval**, fill the mandatory "Reason for reversing approval" field, click **Confirm Reversal**.
3. Read the newly-created top row of the Approval History table and the drawing's resulting status.
Expected Result
- The event for reversing the scheduled release reads **"TPS review reversed"**, not "TPS approval reversed".
- The drawing returns to Draft / Pending TPS Review (per the reversal button's own copy: "Cancels the scheduled client release and returns the drawing to Draft for amendment").

**Status: PASS (live, fresh event).** Confirming the reason and clicking "Confirm Reversal" produced toast "TPS approval reversed successfully" and a new Approval History row: **"TPS review reversed" — SG_USER_ADMIN — "TPS review reversed"** (30 Sept 2026, 20:33). The drawing's TPS Status reverted to **PENDING TPS REVIEW** ("DRAFT / PENDING TPS REVIEW" banner), matching the button's stated behaviour. The corrected label is used correctly on this fresh event. (No pre-existing fixture in the reachable set had a *reversal* event at all to cross-check against historical wording — this sub-claim could only be verified live, which it was.) Evidence: `user-stories/evidence/GC_PT114_la07_after_reversal_confirmed.png`.

### TC_GC_114c - Route A: "Internal engineering approval completed" Relabeled (live event vs. historical wording)
Steps
1. Re-examine the "DETAILS" column text under the "TPS review completed" event captured in TC_GC_114a on `2609-01-LA07-R02`.
2. Compare against the same field on the historical `2609-01-LA01-R00` (Route A) and `2609-01-UT02-R00` (Route B) fixtures.
Expected Result
- The description text under the completion event should read something ending in "…review completed" (the PDF's requested target is specifically **"Internal engineering review completed"**), not "Internal engineering approval completed" (or any "approval completed" variant).

**Status: PASS on the live event — same historical gap as TC_GC_114a.** On the fresh `2609-01-LA07-R02` event, the detail text reads exactly **"Internal engineering review completed"** — matching the PDF's requested target wording precisely, both on the first completion (20:30) and the second (20:34) after reversal/re-release. On the historical `2609-01-LA01-R00` (Route A, created before this pass), the same field instead reads **"Internal approval completed"** (not even matching the PDF's stated "before" text, "Internal engineering approval completed" — it's missing "engineering" too, suggesting this pre-existing record's copy predates even the client's originally-quoted "current" label). Either way, it does not say "review completed" — confirming, again, that only newly-generated events pick up the fix. Route B's historical fixture `2609-01-UT02-R00` (unaffected by design, see TC_GC_114f) shows **"Internal engineering approval completed"** (the original full phrase, correctly still unchanged for Route B). Evidence: `user-stories/evidence/GC_PT114_la07_after_release_tps_review_completed_label.png`, `user-stories/evidence/GC_PT114_la01_historical_client_approved.png`, `user-stories/evidence/GC_PT114_ut02_historical_route_b.png`.

### TC_GC_114d - On Client Approval: Client Status + TPS Status Both Become Approved, Drawing Becomes Active
Steps
1. Open the historical fixture `2609-01-LA01-R00` (Route A, already client-Approved by an earlier test round) → Approval Details tab.
2. Read TPS Status, Client Status, and the drawing's status banner.
Expected Result
- TPS Status = Approved, Client Status = Approved, drawing status banner shows Active (per PDF: "Client Status becomes Approved. TPS Status becomes Approved. Drawing Status becomes Active.").

**Status: PASS.** `2609-01-LA01-R00`'s Approval Details tab shows **TPS Status: APPROVED** ("Approved by SG_USER_ADMIN"), **Client Status: APPROVED** ("Client approved drawing 2609-01-LA01 R00 via email on 10 Sept 2026…"), and the drawing's top status banner reads **"ACTIVE - CLIENT APPROVED"**. This matches the requirement exactly; the underlying status-transition logic is unaffected by the relabeling change (only the Approval History event *labels* changed, not the status fields themselves, which were already correct). Evidence: `user-stories/evidence/GC_PT114_la01_historical_client_approved.png`.

### TC_GC_114e - On Client Rejection: No "TPS approved" Event, TPS Status Stays "Released for Client Review"
Steps
1. Attempted to log in as Client (ROGGER_CLIENT / CLIENT_ADMIN_EMAIL) to reject a drawing directly — see setup note below on why this path was not usable this round.
2. Instead, as Super Admin on the freshly-prepared `2609-01-LA07-R02` (now "RELEASED FOR CLIENT REVIEW" / "AWAITING CLIENT RESPONSE" after TC_GC_114a/b's live chain plus a Super-Admin override release), used **Record Decision Received Outside LiveAccess** → selected **REJECTED**, filled Client Representative, Decision Date, Response Channel (Email), Reason ("Technical correction required"), Comments/Decision Summary, and attached a dummy evidence file, then submitted.
3. Read the FULL final Approval History top-to-bottom for any event with the label "TPS approved", and read the final TPS Status / Client Status.
Expected Result
- No event anywhere in the Approval History reads "TPS approved".
- TPS Status remains "Released for Client Review"; Client Status becomes "Rejected" (per PDF: "The TPS Status remains Released for Client Review, while the Client Status becomes Rejected").

**Status: PASS on `2609-01-LA07-R02`'s fresh chain — but the pre-existing `2609-01-LA03-R00` fixture visibly contradicts this today.** After submitting the rejection, `2609-01-LA07-R02`'s complete Approval History (10 rows, from "Record created" through to "Client decision recorded by TPS — Rejected by Rogger Cliff (QA test point 114) via Email") contains **zero "TPS approved" events** — only "TPS review completed" (×2), "TPS review reversed", "Released for Client Review", "Released via Super Admin override" and the final rejection record. TPS Status stayed **RELEASED FOR CLIENT REVIEW** throughout; Client Status became **REJECTED**; the drawing's status banner shows "REJECTED - NOT FOR USE" — matching the PDF's requirement precisely. **However**, the historical fixture `2609-01-LA03-R00` (Route A, already Client-Rejected by an earlier round, untouched this pass) *does* show a "TPS approved" event in its Approval History, and its own on-screen help copy explicitly states **"TPS approval remains in the audit trail; client rejection does not overwrite it."** — directly describing the very behaviour the client's point asked to remove. This is consistent with the same "old events aren't retroactively relabeled/rebuilt" gap found in TC_GC_114a/c: since `2609-01-LA03-R00`'s reject flow ran before this fix, its stored event chain still includes the old "TPS approved" step. On a rejection processed **today** (as demonstrated on LA07), the new code path never creates a "TPS approved"-labelled event at all — the requirement is met for current/future rejections, but not for this already-existing record still visible in production.
**Setup note (Client login path):** `CLIENT_ADMIN_EMAIL` (ROGGER_CLIENT) did show project 2609-01 in an initial access check, but on a later attempt in the same pass its Projects list showed only 2607-04, with 2609-01 no longer listed — the same access-flapping/REVOKED behaviour already documented in the point-104 pass. Rather than spend further time restoring/toggling that shared account's access (a project-scoped User Access setting, not something this point is actually testing), the TPS-recorded "Record Decision Received Outside LiveAccess" path was used instead — the same mechanism already used to produce the LA01/LA03 fixtures' own "Client decision recorded by TPS" / "via Email" entries, so it's a like-for-like substitute for a genuine client-side reject action, not a workaround that changes what's being verified (the Approval History label logic, which is server-side and identical regardless of which role triggers the decision-recording endpoint).
Evidence: `user-stories/evidence/GC_PT114_la07_rejected_final.png`, `user-stories/evidence/GC_PT114_la03_historical_client_rejected.png` (old "TPS approved" event + the contradicting help text still live today), `user-stories/evidence/GC_PT114_client_projects_list.png` / `GC_PT114_client_drawings_filtered.png` (client access flapping, 2609-01 not listed on the later attempt).

### TC_GC_114f - Route B: "TPS approved" Labels Remain Correct/Unchanged (live event)
Steps
1. Open `2609-01-LA42-R00` (Route B, "Client Review Required: No"), confirmed **PENDING TPS REVIEW**.
2. Click **Complete TPS Review** (the single-step Route B approval action — no separate release/reversal-window step is shown for "Client Review Required: No").
3. Read the newly-created Approval History rows.
4. Cross-check against the historical `2609-01-UT02-R00` (Route B, already Approved by an earlier round).
Expected Result
- The completion event still reads **"TPS approved"** (unchanged), since Route B has no client-review stage and "TPS approval is the final approval route" per the PDF.

**Status: PASS (live, fresh event, and consistent with historical data).** Clicking "Complete TPS Review" on `2609-01-LA42-R00` produced toast "Drawing approved by TPS successfully" and a fresh Approval History row: **"TPS approved" — SG_USER_ADMIN — "Internal engineering approval completed"** (30 Sept 2026, 20:50), immediately followed by "Reversal window started" and "Client approval not required" rows. This exactly matches the historical `2609-01-UT02-R00` fixture, which likewise shows **"TPS approved" / "Internal engineering approval completed"** unchanged. Confirms the Route A relabeling in TC_GC_114a–c is correctly scoped to Route A only and has not leaked into Route B, on both a fresh live event and pre-existing data. Evidence: `user-stories/evidence/GC_PT114_ga06_route_b_after_action.png` (LA42's fresh event; filename retained from the original working title before the target fixture was switched from GA06 to LA42 to avoid disturbing point 108's GA06 fixture), `user-stories/evidence/GC_PT114_ut02_historical_route_b.png`.

### Not covered
- A genuine client-side (ROGGER_CLIENT login) rejection was not exercised due to that account's flapping project access — see the TC_GC_114e setup note. The TPS-recorded "Record Decision Received Outside LiveAccess" substitute exercises the same server-side status/label logic and is treated as sufficient for this point, which is about Approval History label text and status fields, not about which role's UI triggers the decision-recording endpoint.
- Whether historical (pre-fix) Approval History entries could or should be retroactively migrated to the new labels is a product/data question, not something this pass can resolve — it is called out as a finding in TC_GC_114a/c/e for the dev team's awareness, not treated as a separate bug ticket here.

---

## Summary

| Item | Result |
|---|---|
| 114a — Route A "TPS approved" → "TPS review completed" | **PASS** on fresh/live events (`2609-01-LA07-R02`, confirmed twice); pre-existing historical events on `2609-01-LA01-R00` / `2609-01-LA03-R00` still show the old "TPS approved" label — not retroactively relabeled. |
| 114b — Route A "TPS approval reversed" → "TPS review reversed" | **PASS** (live event on `2609-01-LA07-R02`; no historical reversal event existed to cross-check). |
| 114c — Route A "Internal engineering approval completed" → "…review completed" | **PASS** on fresh/live events (reads exactly "Internal engineering review completed"); historical `2609-01-LA01-R00` still shows old wording ("Internal approval completed"). |
| 114d — On client approval: Client Status + TPS Status → Approved, drawing → Active | **PASS** (`2609-01-LA01-R00`). |
| 114e — On client rejection: no "TPS approved" event; TPS Status stays "Released for Client Review" | **PASS** on the fresh chain (`2609-01-LA07-R02`, rejected live this pass); the pre-existing `2609-01-LA03-R00` fixture still shows a "TPS approved" event and explanatory copy directly contradicting this point — same historical-data gap as 114a/c. |
| 114f — Route B "TPS approved" labels correct/unchanged | **PASS** on fresh/live event (`2609-01-LA42-R00`) and consistent with historical data (`2609-01-UT02-R00`). |

**Overall: PASS.** Every sub-claim passes on a freshly-generated event chain — the relabeling has genuinely been implemented in the current code, correctly scoped to Route A only, with exact wording matching the client's request ("TPS review completed", "TPS review reversed", "Internal engineering review completed") and the underlying status/rejection logic (114d, 114e) is correct. One observation, not a defect: **pre-existing Approval History entries created before this fix was deployed were not retroactively relabeled** — `2609-01-LA01-R00` and `2609-01-LA03-R00` (both still live, visible production records) continue to display "TPS approved" / "Internal approval completed" today, and `2609-01-LA03-R00`'s own help text ("TPS approval remains in the audit trail; client rejection does not overwrite it.") still describes the pre-fix behaviour. **Client-confirmed acceptable (2026-09-30):** the fix only needs to apply to new events going forward; historical records are not required to be backfilled/migrated.
