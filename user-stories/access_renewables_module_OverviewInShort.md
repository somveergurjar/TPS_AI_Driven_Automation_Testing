Access Renewals Module — Functional Summary
Roles
Requesters (submit only): External, Plant Owner (in theory — grants never actually expire), TPS Affiliate
Reviewers (approve/reject): Super Admin ONLY — confirmed by client (Q5); Engineer cannot approve renewal requests despite being named alongside Super Admin for the post-closure fixed-expiry exception in the deck (slides 41/47) — that exception path needs re-verification given this answer.
Never involved: Engineer never requests (global scope from creation) and, per Q5, does not review either; Affiliate/External/Plant Owner never review
Core Rules
Renewal only extends time on an existing grant — never creates a grant, never changes profile/role/category.
Submission is self-service — user logs into their own account, not proxied by Super Admin.
Submitting a request does NOT restore access — access stays blocked until TPS approves.
Approval sets Renewal Start; Expiry is system-calculated (18 months/closure default) unless the fixed-expiry override checkbox is used.
Approval never widens scope — profile/role/category stay identical before/after.
Renewal is scoped to one grant at a time — other projects/grants for the same user are untouched.
An expired/expiring user can submit a renewal request for every expired project grant they hold — each request is tagged to one specific project, so multiple simultaneous requests (one per expired project) are expected and valid (Q2).
Decision Note / Renewal Start fields on the TPS Decision panel are filled in only by the reviewing TPS user (Super Admin) at review time — the requester never sees or fills these; they are not pre-filled from the user's submission (Q4).
Plant Owner grants (any profile) never expire — must never appear in alerts or queue.
Pending queue = only user-submitted requests. Expiring (≤30d)/Expired counters = monitoring-only alerts, no auto-queue entry.
Renewal History = completed Approved/Rejected decisions, read-only/final, never reopenable.
Access Renewals is a separate module from Access Reviews (internal offboarding: no sign-in 120d, email failed, suspend/disable) — no data/queue overlap.
Process Flow
Step 1 — Grant approaches/reaches expiry
User's grant shows ACTIVE + "Expiring" badge (≤30 days) or EXPIRED, in Profile → Project Access.

Step 2 — User submits request
Profile → Project Access → click Renew on that row → form shows read-only current access + editable Requested Start + Reason (both required) → Submit.

Step 3 — Request lands in queue
Appears in Access Renewals → Submitted renewal requests (Pending). Grant itself stays unchanged (still EXPIRED/EXPIRING) — no access restored yet.

Step 4 — TPS reviews
Super Admin/Engineer opens the request (via row REVIEW or "Review next request") → sees read-only context + enters Renewal Start + Decision Note (required) → optional fixed-expiry checkbox → Approve or Reject.

Step 5a — Approved
Grant flips EXPIRED → ACTIVE with new Start/Expiry → moves to Renewal History (APPROVED) → visible updated in Users module too.

Step 5b — Rejected
Grant stays exactly as before (no field changes) → moves to Renewal History (REJECTED, New Start/Expiry = "—") → user can resubmit later; History keeps both old and new rows.

Step 6 — Verify invariants
Scope unchanged, single-project isolation, Plant Owner absence, audit log entry created, monitoring counts vs. queue stay distinct.

Client-Confirmed Decisions (resolved)
Q1 — Projects module must show an expired-access project, not hide it: locked, with an "Access Expired" label and a Renew shortcut, matching Profile → Project Access. Current build (fully hiding it) is a DEFECT against this answer — needs a fix + retest.
Q2 — A user with multiple expired project grants can submit one renewal request per project; simultaneous requests across different projects are valid and expected, not a conflict.
Q3 — Requests tab on the user's own Profile is confirmed required. Clicking into a submitted request must show the original details the user filled in (Requested Start, Reason) — not just status/outcome. Still missing in current build — needs to be built + retested.
Q4 — Decision Note and Renewal Start are TPS-only fields, filled in by Super Admin during review; never editable or pre-filled by the requester. Confirms these fields are correctly locked from the user's side.
Q5 — Only Super Admin can approve renewal requests. Engineer cannot. This narrows the "Reviewers" role list above and means the deck's slide 41/47 wording ("Engineer or Super Admin") is stale/incorrect for the base approval flow — needs re-verification for the fixed-expiry/post-closure path specifically, since that may still be Engineer-eligible or may also need correction.

Still Open / Needs Testing
No duplicate-request indicator — row still shows active "Renew" after a request is already Pending for that specific project; needs check since Q2 confirms multiple requests across different projects are fine, but same-project double submission is still unconfirmed.
"Review next request" / "View latest" buttons — undocumented in spec, functionally assumed as queue shortcuts, need explicit testing.
Engineer's access to the Access Renewals module itself (view-only vs. no access at all) needs re-confirming now that Q5 rules out Engineer approving.