> **Note:** This file is the client-provided implementation tracker for the Controlled Drawing Approval Workflow Redesign (Phases 0–8 + Section H, slides 1–45 of `LiveAccess_TPS_Approval_UI_Approval.pdf`). Saved here verbatim as the canonical reference for QA execution — see `tests/controlled_drawings_module/approval_workflow_redesign_test_cases.md` for the companion test-case file (Flows A–K + per-item test sections), and `Controlled_Drawing_Approval_Workflow_Execution_Report.md` for live test execution results against project **2609-01 / SG_INSURE'S_AUTOMATION**.
>
> This tracker documents *implementation* status (dev-side progress log, decisions, open questions) — it is not itself a test script. Do not re-derive test steps from the Progress Log section; use the test-cases file for that.

---

**Full tracker content**: given the size of this document (11 phases, ~150 tracked items, a multi-thousand-line reverse-chronological progress log), the complete verbatim tracker is maintained in the conversation history / client-provided source file (`approval_workflow_redesign_tracker.md`, shared 2026-09-10) rather than duplicated a second time in this stub. Refer to that source for:

- Recommended Build Order (Phase 0 → Phase 0B → Phases 1–8 → Section H)
- Full item reference (0B.1 through 0B.10, Phase1-a/b/c, Phase3-a, Phase4-a/b, Phase5-a through Phase5-f, Phase6-a through Phase6-d, Phase7-a/b/c, Phase8-a through Phase8-d, Section H-a)
- Resolved Open Questions 1–5 (Recall permissions, event-log wording, Approval History Details text, TPS status wording, Decision Records client access)
- The full reverse-chronological Progress Log (every migration, every file touched, every "what to test" note)
- Appendix: slide-by-slide quick reference (all 46 slides)

**Quick-reference summary of what's tracked (for QA orientation):**

| Phase | Scope | Status per tracker |
|---|---|---|
| Phase 0 | Quick wins (permission enforcement, ReviseAndResubmit guard, retrospective-link removal, slide-4 label alignment) | Complete |
| Phase 0B | Status vocabulary + access gaps (0B.1–0B.10: Release to Client Access, TPS/Client status wording, Approval History filtering, button labels, six-hour window, rejection screen) | Complete |
| Phase 1 | Decision Records & Revision Inputs (new data model, register table, Add form) | Complete, 9/9 steps |
| Phase 2 | Record Decision Received Outside LiveAccess | Complete, 9/9 steps |
| Phase 3 | Recall From Client Review | Complete, 6/6 steps |
| Phase 4 | Change Route (change Client Approval Required post-creation) | Complete, 6/6 steps |
| Phase 5 | Supporting Files vs. Decision Records Reconciliation | Complete, 8/8 steps |
| Phase 6 | Revision History Enhancements | Complete, 4/4 steps |
| Phase 7 | Navigation Mode Split (Drawing Detail vs. Approval Review) | Complete, 3/3 steps (one open access-control question flagged, not blocking) |
| Phase 8 | Defaults, Notifications, Polish | Complete, 5/5 steps |
| Section H | Client Approval Authority permission model + H-a guardrail | Complete |

**Known, deliberately-deferred gaps (not bugs to report against, per the tracker's own notes):**
- Approval Register's "Outstanding" filter still counts a Recalled drawing as outstanding (needs its own backend fix, out of frontend scope).
- Historical-view Reason(s)/Comments/Attachment blocks on the Client Status card can show the *current* revision's data instead of the viewed historical revision's, for the base direct-response path (pre-existing gap, not introduced by this redesign).
- No real email delivery-status tracking (fire-and-forget send only, by design call).
- No email attachments on external-decision/recall notification emails (infrastructure limitation — `IOtpEmailSender` has no attachment support).
- "View Project" links in notification emails go to the generic Projects page, not a deep link to the specific project (deliberately scoped down — `Projects.tsx` has no cold-navigation deep-link support).

**Client-confirmed answers baked into the build (do not re-litigate without new evidence):**
1. Both Engineer and Super Admin can Recall.
2. Approval History event text should match current status vocabulary, not literal old deck phrasing.
3. "Released for client review" logs as "client access and response is now enabled."
4. TPS's own status line: "Approved" only for a clean approval outcome; "Review Completed" for rejected/revise-resubmit; "Released for Client Review" while still pending (a deliberate, flagged deviation from a stricter reading).
5. Decision Records & Revision Inputs: visible to Client too (not TPS-only); Client blocked from adding more after Reject, not blocked after Approve.
