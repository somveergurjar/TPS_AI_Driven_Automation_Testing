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
