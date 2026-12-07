# Access Renewals Module — Bug Reports (Manual Test, 2026-09-14)

**Tested on:** `https://dev.liveaccess.ai`, Project **2608-16 / UPDATE LINE-SG-AUTOMATION TESTING** (only project used, per instruction)
**Tester:** SG_USER_ADMIN (Super Admin), ACCESS RENEWALS / EXTERNAL AMAZON (External requester)
**Reference:** `tests/access_renewals_module/Access_Renewals_Module_TestCases.md`

---

## BUG-AR1: Renewal Start field accepts unrealistic/invalid future dates with no validation

**Steps to reproduce:**
1. As Super Admin, open a pending renewal request → TPS Decision panel.
2. In the Renewal Start field, type an unrealistic date, e.g. `07-31-2323`.
3. Enter a Decision Note, click Approve Renewal.

**Expected:** The Start Date field should reject/block dates that are unrealistic (e.g. hundreds of years in the future) with inline validation — approval should not be allowed to proceed.

**Actual:** The system accepted `07-31-2323` with no warning, calculated Expiry as `01-31-2325` (start + 18 months), and approved the request. This bad record is now permanently stored in Renewal History, which is read-only/final and cannot be corrected.

---

## BUG-AR2: Renewal Start field is pre-filled instead of starting blank

**Steps to reproduce:**
1. As Super Admin, open any pending renewal request → TPS Decision panel.
2. Look at the Renewal Start field before typing anything.

**Expected:** Per the docs (business rule 12 / Q4), Renewal Start must never be pre-filled from the user's submission and is a TPS-only field filled in exclusively by Super Admin. It should start blank, forcing a deliberate entry.

**Actual:** The field auto-fills with the current date by default. Combined with BUG-AR1, this makes it easy for a Super Admin to approve with an unintended/unchecked date.

---

## BUG-AR3: "PRIOR ACCESS STATE" incorrectly shows "No expiry" for External user requests

**Steps to reproduce:**
1. Log in as the External user (ACCESS RENEWALS / EXTERNAL AMAZON).
2. Go to Profile → Requests tab.
3. Compare the "PRIOR ACCESS STATE" column across rows.

**Expected:** Per business rule 10 and TC_AR_034, "No expiry" should only ever appear for **Plant Owner** grants (which never expire). For an External user, this column should show the grant's real prior state, e.g. "Expired 03-14-2025" or "Expiring 03-14-2025" — same format as the top row.

**Actual:** Most rows for this External user show "No expiry" instead of the actual expired/expiring date. Only 2 of 7 rows show the correct "Expiring 03-14-2025" label.

---

## BUG-AR4: Invalid approved record (BUG-AR1) surfaces on the requester's own Requests tab

**Steps to reproduce:**
1. Log in as the External user.
2. Go to Profile → Requests tab.
3. Find the row for the request approved in BUG-AR1.

**Expected:** Since BUG-AR1 should never have been approved with an invalid date, this row should not exist in this form.

**Actual:** The Requests tab shows "Approved — access renewed through 01-31-2325" as if it were a legitimate outcome, confirming the bad record from BUG-AR1 propagates to the requester's own view.

---

## BUG-AR5 (Minor/Cosmetic): Inconsistent text casing in Requests tab table

**Steps to reproduce:**
1. Log in as the External user → Profile → Requests tab.
2. Compare casing across columns.

**Expected:** Consistent visual treatment across the table (or an intentional, documented distinction between structured fields and free text).

**Actual:** Project names, status badges (PENDING/REJECTED/APPROVED) are UPPERCASE; "Reason" and "Outcome" columns are lowercase/sentence-case free text (e.g. "i wans to rnew this projects" — also contains a typo, "rnew"). Not functionally broken, but visually inconsistent.

---

*Document maintained by QA Automation | Last Updated: 2026-09-14*

---

## Retest 2026-11-02 (client round: Renew btn / Review Next Request / "monitor" label / checkbox click area)

**Env:** `https://dev.liveaccess.ai`. Super Admin = SG_USER_ADMIN (bugs 2, 3, 4); External requester = ACCESS RENEWALS / EXTERNAL AMAZON, `EXTERNAL_EMAIL` (bug 1). Scripts: `tests/zz-ar-retest-bug1.spec.ts`, `-bug2`, `-bug4`, `-explore`.

| # | Issue | Role | Verdict |
|---|---|---|---|
| 1 | Renew button looked disabled at user end | External | **Fixed** — solid indigo `bg-indigo-600`, white text, opacity 1, not `disabled`; click on Projects list opens Profile → Project Access, renew icon opens "Request Project Access Renewal" form. |
| 2 | "Review Next Request" disappears when Pending is empty | Super Admin | **Fixed (empty state simulated)** — with GET `/api/project-access-renewals/pending` mocked to `[]` and counts.pending=0 the button stays on screen, greyed out, next to "No pending renewal requests." Not verified against a real empty queue (the one live request, 2603-05 DEMO 2, was left untouched). |
| 3 | Remove "• monitor" label from Expiring/Expired cards, like Pending | Super Admin | **Not fixed** — cards still read "Expiring in 30 days • monitor" and "Expired • monitor"; Pending card has no suffix. |
| 4 | Fixed-expiry checkbox toggles from outside the box | Super Admin | **Fixed** — grid probe: toggles only within the 16x16 box (±6px); 10px+ outside and the whole rest of the row (to far right) do nothing. Clicking the label text also does not toggle (consistent with "only that place"). |

Side observations (not in the client list): Projects-list Renew stays enabled on 2603-05 though a request is already pending (Profile → Project Access correctly shows "Renewal Pending" there); Super Admin "Expired" tab shows a renew action icon per row, which sits oddly against BR-2 (self-service only).
