# Access Renewals Module — Test Cases

Source: TPS Access Management UI Concept (Rev 28), slides 32-33, 37-41.
See also: [Access_Management_Module_UIConcept.md](Access_Management_Module_UIConcept.md)

---

## Module overview (recap before testing)

- **Access Renewals** handles requests to extend an **expired/expiring project grant** — it does NOT create new grants and does NOT change profile/role/category scope, only the start date and calculated expiry.
- Two separate lists live under this module:
  1. **Submitted renewal requests** (work queue) — only user-submitted requests land here.
  2. **Renewal History** — completed decisions (Approved/Rejected), removed from the active queue.
- **Expiring (≤30 days)** and **Expired** counts are **monitoring alerts only** — they do NOT auto-generate a request; the user/org must actively submit one.
- Approving sets a **new start date**; expiry is **system-calculated** (default rule: 18 months or project closure, except Plant Owner Commercial & Technical which has no fixed expiry).
- This module is distinct from **Access Reviews** (slide 42) — that's internal-only offboarding/monitoring (no sign-in, suspend/disable), not renewals.

---

## Test cases

### TC-01 — Submit a renewal request from an expired grant
**Preconditions:** A user (e.g. External) has a project grant with status EXPIRED.
**Steps:**
1. Navigate to Users → [User] → Project Access → [expired project] → Request Renewal.
2. Confirm current access info is shown read-only (project, current role/profile categories, expiry date).
3. Enter Requested Start date and Reason (required).
4. Submit.
**Expected:** Request appears in Access Renewals → Submitted renewal requests queue. Original grant remains EXPIRED (submitting a request does NOT restore access) — per slide 37: "Submitting a request does not restore access."

### TC-02 — Submit a renewal request from an expiring (not yet expired) grant
**Preconditions:** Grant status shows "Expiring" (within 30-day warning window), not yet expired.
**Steps:** Same as TC-01 but from an EXPIRING grant.
**Expected:** Request submitted successfully; grant stays ACTIVE/EXPIRING until the decision is made — behavior should not differ structurally from expired-grant renewal, only the "current access" framing.

### TC-03 — Required fields on renewal request form
**Steps:** Attempt to submit with Requested Start or Reason left blank.
**Expected:** Form blocks submission; both fields marked required (slide 37: "Requested Start *", "Reason *").

### TC-04 — Renewal request keeps profile/role unchanged
**Steps:** Submit a renewal request for a user with a specific profile (e.g. Plant Owner "Technical Only", or External "Automation").
**Expected:** Request form does NOT expose a profile/role selector — only start date + reason (slide 37: "The request keeps the existing profile or role and asks TPS only for more time"). Confirm no field lets the requester change category scope.

### TC-05 — Access Renewals dashboard counters
**Steps:** Open Access Renewals landing page.
**Expected:** Three distinct counters shown:
- Pending (submitted, awaiting TPS decision)
- Expiring in 30 days (monitor only)
- Expired today (monitor only)
Confirm Pending count matches actual number of rows in "Submitted renewal requests" table, and Expiring/Expired counts do NOT include items unless a request was separately submitted for them (slide 38).

### TC-06 — Submitted queue shows only user-submitted requests
**Steps:** Compare grants that are Expiring/Expired (visible via monitoring alert) against the Submitted renewal requests table.
**Expected:** Only grants with an actual submitted renewal request appear in the queue table — an expiring/expired grant with NO request submitted should NOT appear in the actionable list, only in the alert count (slide 38: "Only user-submitted renewals enter the work queue; expiring and expired counts are alerts").

### TC-07 — Review Renewal Request — Approve
**Preconditions:** A pending renewal request exists.
**Steps:**
1. Click Review on a pending request.
2. Confirm read-only context shown: user, organisation/role, project, current role-based access, expired/expiring date, request reason.
3. Enter/confirm Renewal Start date.
4. Enter Decision Note (required).
5. Click Approve Renewal.
**Expected:**
- Fixed/calculated expiry is displayed before confirming (slide 40: "Fixed expiry: 31 Dec 2027...").
- On approval: request moves from Submitted queue → Renewal History with status APPROVED, new Start/Expiry recorded.
- The underlying project grant's Access State updates to reflect the new dates (e.g. EXPIRED → ACTIVE/SCHEDULED depending on start date).
- Access scope/category (profile/role) remains **unchanged** — approval only updates dates, never widens content access (slide 40: "it does not widen access").

### TC-08 — Review Renewal Request — Reject
**Steps:** Open a pending request → click Reject (no separate confirmation fields required beyond what's shown).
**Expected:**
- Request moves to Renewal History with status REJECTED, New Start/Expiry shown as "—" (slide 39 example: Priya Rao / AP02 Controls / REJECTED / "—").
- Underlying project grant remains in its prior state (still expired/not renewed) — rejection does not alter the grant.

### TC-09 — Decision Note required on approval
**Steps:** Attempt to Approve Renewal with Decision Note left blank.
**Expected:** Blocked — Decision Note is marked required (slide 40: "Decision Note *").

### TC-10 — Renewal History — Approved count and detail
**Steps:** Open Access Renewals → Renewal History.
**Expected:** Counters shown: Approved / Rejected / Total decisions, matching table contents exactly (slide 39: 18 Approved, 3 Rejected, 21 Total). Table shows New Start/Expiry only for Approved rows.

### TC-11 — Renewal History is read-only / final
**Steps:** Attempt to edit or re-review a completed (Approved or Rejected) entry from Renewal History.
**Expected:** No action available to reopen or change a completed decision — Renewal History is a record, not a working queue (slide 39: "Renewal History keeps completed decisions out of the queue").

### TC-12 — Post-closure exception renewal (dated extension after project closes)
**Preconditions:** Project AP03 is CLOSED. A user (e.g. External Automation) needs continued access for commissioning/punch-list work.
**Steps:**
1. Submit renewal request for the closed project's grant, citing support/commissioning reason.
2. TPS reviews and approves with a specific fixed expiry (e.g. per slide 40 example: Marcus Lim, AP03, approved with fixed expiry 31 Dec 2027 despite project closure).
**Expected:** System allows a dated post-closure exception grant to be approved even though the project itself is closed; the grant becomes active with the TPS-approved fixed expiry, not the default 18-month rule. Confirm this is recorded distinctly (e.g. reason/decision note references the exception).

### TC-13 — Plant Owner Commercial & Technical — no expiry / different renewal behavior
**Preconditions:** Plant Owner user with Commercial & Technical profile grant (e.g. Ben Lee, AP01, "No expiry" per slide 14).
**Steps:** Check whether such a grant ever appears in Expiring/Expired counters or requires renewal.
**Expected:** Commercial & Technical grants should NOT expire automatically and should NOT appear in renewal alerts — they continue until explicitly revoked or the account is disabled (slide 15, 33, 41). Confirm this exception is respected — this profile should never generate a renewal-required state.

### TC-14 — Renewal scope is single-project only
**Preconditions:** A user has grants on multiple projects (e.g. AP01 active, AP03 expired).
**Steps:** Submit and approve a renewal for AP03 only.
**Expected:** AP01 (and any other unrelated grant for the same user) remains completely unaffected — renewal review/approval is scoped to exactly one project grant at a time (slide 37: "TPS will review this AP03 renewal only. Other project grants are unchanged.").

### TC-15 — Access Renewals vs Access Reviews — module separation
**Steps:** Confirm Access Renewals (user-facing renewal requests/decisions) is a distinct module/menu item from Access Reviews (slide 42 — internal-only account monitoring: no sign-in 120 days, email delivery failed, suspend/disable actions).
**Expected:** No overlap in queues — a renewal request should never appear in Access Reviews, and an internal review flag (e.g. "no sign-in 120 days") should never appear in the Access Renewals queue.

### TC-16 — Access state transition verification
**Steps:** Track a single grant through its full lifecycle: SCHEDULED → ACTIVE → EXPIRING (warning) → EXPIRED → (renewal requested) → PENDING in Access Renewals → APPROVED → back to ACTIVE with new dates.
**Expected:** Each state transition matches the documented model (slide 33): Grant Status values are only Scheduled/Active/Expired/Revoked; "Expiring" is a calculated UI warning, never a stored status value on its own.

---

## Notes / things to double check against actual build

- Confirm whether "Expiring in 30 days" is a fixed 30-day window or configurable — spec only states the number, not the rule source.
- Confirm whether a user can submit multiple renewal requests for the same project grant before one is decided (spec doesn't clarify duplicate-prevention behavior).
- Confirm whether rejecting a renewal request notifies the requester, and whether they can resubmit after rejection.
