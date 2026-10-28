# AM1.1 – AM1.4 Test Report (TPS Access Profile edit)

- **Source:** "General comments – LA Staging 19 Aug26 (3).pdf", "Added 2 Oct" (AM1.1–AM1.4)
- **Run date:** 9 Oct 2026, dev.liveaccess.ai
- **Tester account:** SG_USER_ADMIN (Super Admin). Test user: AUTOMATION TESTING USERS DISABLE FLOW OPENACCT (TPS Affiliate → Engineer → back to TPS Affiliate). For the self-change API test, VOLVO USER'S (Engineer) was promoted to Super Admin and restored to Engineer afterwards.
- **Evidence folder:** `user-stories/evidence/am1x/` (screenshots, `results.json`, `results2.json`, `am1_3_self_change_api.txt`)

## Summary

| Req | Cases | Pass | Fail | Verdict |
|---|---|---|---|---|
| AM1.1 Alignment all to the left | 2 | 2 | 0 | **Fixed** |
| AM1.2 One consistent edit interface, labels | 6 | 6 | 0 | **Fixed** |
| AM1.3 No self-change of Access Profile | 4 | 4 | 0 | **Fixed** (UI and backend) |
| AM1.4 Access Profile audit record | 10 | 8 | 2 | **Not fully fixed** |

## Test cases

### AM1.1 – Alignment

| ID | Expected | Actual | Result | Proof |
|---|---|---|---|---|
| AM1.1-a | Read-only profile: values left-aligned, not right-aligned | All 8 values start at the same left edge (x = 919) with `text-align: left` | PASS | [v1](evidence/am1x/v1_view_profile.png) |
| AM1.1-b | Edit form: every input and dropdown text left-aligned | All 6 controls `text-align: start` | PASS | [v2](evidence/am1x/v2_edit_account.png) |

### AM1.2 – One edit interface

| ID | Expected | Actual | Result | Proof |
|---|---|---|---|---|
| AM1.2-a | Pencil on the profile opens Manage Account › Edit Account | Opens "MANAGE ACCOUNT / Edit Account" at `/manage-account` | PASS | [v2](evidence/am1x/v2_edit_account.png) |
| AM1.2-b | Organisation Group shows "TPS • LOCKED" and cannot be edited | "TPS • LOCKED" is a non-editable grey block (not an input or dropdown) | PASS | [v8](evidence/am1x/v8_org_group_locked.png) |
| AM1.2-c | Access Profile offers TPS Affiliate / Engineer / Super Admin, editable by another Super Admin | Options: Super Admin, Engineer, TPS Affiliate. Dropdown enabled. Hint "Editable only by another Super Admin." | PASS | [v2](evidence/am1x/v2_edit_account.png) |
| AM1.2-d | Both entry points (Users › TPS › Manage Account icon, and profile pencil) reach the same interface | The list's Manage Account icon opens the read-only profile at `/manage-account`. Its pencil opens Edit Account at the same URL. There is no second, different edit page. | PASS | [v1](evidence/am1x/v1_view_profile.png) |
| AM1.2-e | The route enforces impact review, mandatory reason and confirmation | "Reason for Change" dialog shows IMPACT (TPS Affiliate → Engineer, signed out, gains global scope). Reason is required, and Save stays disabled while it is empty. | PASS | [v3](evidence/am1x/v3_reason_impact_dialog.png) |
| AM1.2-f | Session update after the change | Banner: "Account updated. … will be signed out and must sign in again to use the new Access Profile." | PASS | [v4](evidence/am1x/v4_after_save.png) |

### AM1.3 – No self-change

| ID | Expected | Actual | Result | Proof |
|---|---|---|---|---|
| AM1.3-a | Own Access Profile read-only for the signed-in Super Admin | SG_USER_ADMIN's own Edit Account shows "SUPER ADMIN • LOCKED — You cannot change your own Access Profile. Another Super Admin must do it." No dropdown. | PASS | [v7](evidence/am1x/v7_self_edit_locked.png) |
| AM1.3-b | Other fields stay editable for self | First name, last name and job function are editable | PASS | [v7](evidence/am1x/v7_self_edit_locked.png) |
| AM1.3-c | Same lock for a second Super Admin (VOLVO, temporarily promoted) | Same "LOCKED" message, no dropdown | PASS | [v9](evidence/am1x/v9_volvo_self_edit_locked.png) |
| AM1.3-d | Backend rejects a self-change request | As VOLVO (Super Admin), `PUT /api/users/10787` (own id) with `roleName: "Engineer"` returned **400** `{"message":"You cannot change your own Access Profile. Another Super Admin must do it."}` | PASS | [am1_3_self_change_api.txt](evidence/am1x/am1_3_self_change_api.txt) |

### AM1.4 – Audit record

| ID | Expected | Actual | Result | Proof |
|---|---|---|---|---|
| AM1.4-a | Event recorded as "Access Profile Changed" | Action = ACCESS PROFILE CHANGED (was UPDATE) | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-b | Changed field labelled "Access Profile" (not ROLE) | Details: "Access Profile: TPS Affiliate → Engineer" | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-c | Previous and new value | TPS Affiliate → Engineer | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-d | Acting Super Admin name | SG_USER_ADMIN | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-e | Full reason | "QA AM1.4 full coverage - will revert" shown in full | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-h | One event per change | Exactly one event was added for the one change made in this run. (`results.json` shows 3 only because it also counted my earlier test runs.) | PASS | [v5](evidence/am1x/v5_user_audit_tab.png) |
| AM1.4-i | Affected user's name in the log | Main Audit Log lists "AUTOMATION TESTING USERS DISABLE FLOW OPENACCT" as the item | PASS | [v6](evidence/am1x/v6_main_audit_log.png) |
| **AM1.4-f** | **Date, time and timezone shown** | **FAIL, see Defect 1** | **FAIL** | [v5](evidence/am1x/v5_user_audit_tab.png), [v6](evidence/am1x/v6_main_audit_log.png) |
| **AM1.4-g** | **Explicit "Successful" outcome shown** | **FAIL, see Defect 2** | **FAIL** | [v5](evidence/am1x/v5_user_audit_tab.png), [v6](evidence/am1x/v6_main_audit_log.png) |

## Defects

### Defect 1 (AM1.4-f): the user's Audit tab shows no timezone, and its date format disagrees with the main Audit Log

- **Expected:** date, time and timezone on the audit record (Ju Lin's table: "The list shows the date, time and GMT+8"). The same event should show the same date everywhere.
- **Actual:**
  - Manage Account › Audit tab: the column is `DATE / TIME` with no timezone, and the event is shown as **10/09/2026, 15:39** (MM/DD/YYYY).
  - Main Audit Log: the column is `DATE (GMT+8)`, and the same event is shown as **09/10/2026, 15:39** (DD/MM/YYYY).
  - 9 October therefore reads "10/09" in one place and "09/10" in the other, which is ambiguous.
- **Impact:** the user can misread the date. This also conflicts with the client's global date-format rule.
- **Proof:** [user Audit tab](evidence/am1x/v5_user_audit_tab.png) vs [main Audit Log](evidence/am1x/v6_main_audit_log.png), same timestamp 15:39.

### Defect 2 (AM1.4-g): no "Successful" outcome on the audit record

- **Expected:** the audit row shows an explicit outcome, "Successful" (Ju Lin's table: "Successful outcome – Fail – No explicit Successful outcome is displayed").
- **Actual:** the user Audit tab has only DATE / TIME, PERFORMED BY, ACTION and DETAILS. The main Audit Log has Module, Section, Item, Action, Performed By, Date and Details. Neither has an outcome, so this row is unchanged since her original finding.
- **Proof:** [v5](evidence/am1x/v5_user_audit_tab.png), [v6](evidence/am1x/v6_main_audit_log.png).

## Not covered

- The "last Active Super Admin cannot be downgraded" rule is in base AM1, not AM1.1–1.4, and was not re-run.
- Whether the affected user's session is actually ended was not tested, because the test user's invitation is still pending. Only the on-screen message was checked.
- The AM1.1 pass is a measurement of text alignment. Ju Lin may want the values nearer the labels, which is a visual question for her.

## Test data restored

OPENACCT is back to TPS Affiliate and VOLVO USER'S is back to Engineer. Each change added audit entries to those users' history (reasons start with "QA …").

## Defect artifacts (ready to attach to a bug)

Each has steps, expected, actual and annotated proof screenshots (red boxes):

- AM1.4-DEF1, date and timezone: [HTML](evidence/am1x/defects/AM1_4_DEF1_date_timezone_mismatch.html), [PNG](evidence/am1x/defects/AM1_4_DEF1_date_timezone_mismatch.png)
- AM1.4-DEF2, no "Successful" outcome: [HTML](evidence/am1x/defects/AM1_4_DEF2_no_successful_outcome.html), [PNG](evidence/am1x/defects/AM1_4_DEF2_no_successful_outcome.png)
