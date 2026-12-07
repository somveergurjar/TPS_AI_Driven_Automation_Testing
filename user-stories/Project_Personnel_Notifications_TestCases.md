# Project Personnel & Notifications — Client Rule (Point 144) + Test Cases

> **Update 2026-11-02:** the web section is superseded by `tests/notification/NOTIFICATION_MASTER_TEST_CASES.md`. Client answers D20–D26 settle NTF-W-006 (same user as PE and PD is **allowed**, one alert), NTF-W-007 (suspended users are shown with a "Suspended" indicator and are not selectable) and NTF-W-079 (no email/alert while suspended, nothing back-filled). Mobile cases below are unchanged — whether D20–D26 apply to mobile is open (master Q40).

Source: Client PDF point 144 (LA Staging general comments) + Notification Matrix screenshot.
Scope: Web portal and Mobile app are tested **separately** (Sections 5 and 6).

---

## 1. Client Requirement (verbatim)

### 144. Project Personnel and Notifications

**A. Project Personnel Assignment**
During project registration, the following TPS personnel must be assignable:
- **Project Engineer**: Required. A project may operate with only a Project Engineer.
- **Project Director**: Optional.

These assignments determine which TPS personnel receive project-specific notifications.

**B. Notification Rules**
Notifications are limited to events requiring action or attention. Routine activity is recorded in the Audit Log without generating unnecessary notifications.
- Notify only users involved in the affected project.
- Plant Owner and External users must have access to the relevant project, drawing or approval.
- The Project Engineer and Project Director must be assigned to the affected project.
- Drawing approvers must have the required Drawing Approval Authority.
- Do not notify users based only on their organisation or general role.

**Notification Matrix** (to be further discussed if the client has other suggestions/recommendations)
An **X** means a notification is sent through that channel. A **blank** cell means no notification is sent, although the event may still be recorded in the Audit Log.

---

## 2. Notification Matrix (transcribed from screenshot)

Email recipients: **PD** = Assigned Project Director, **PE** = Assigned Engineer, **AIU** = Affected Individual Users, **APP** = Assigned Approvers, **PO** = Relevant Plant Owners, **EXT** = Relevant Externals.
Web Portal Alerts recipients: **SA** = Super Admin, **PD** = Assigned Project Director, **PE** = Assigned Engineer.

| # | Notification event | Email | Web Portal Alert |
|---|--------------------|-------|------------------|
| N1 | Account invitation issued or re-sent | AIU | — |
| N2 | Account invitation delivery failed | — | SA |
| N3 | Project Engineer / Project Director added, removed or reassigned within a specific project | — | PD, PE |
| N4 | Project access granted | AIU | — |
| N5 | Project access amended, renewed or revoked | AIU | — |
| N6 | Access grant expiring in 30 days | AIU | — |
| N7 | Access grant expired | AIU | — |
| N8 | Drawing submitted for client review | APP | — |
| N9 | Client approves or rejects a drawing | APP, PO, EXT | PD, PE |
| N10 | Client response reminder — 3 days after drawing submitted for client review | APP | PD, PE |
| N11 | Client response overdue | APP | SA, PD, PE |
| N12 | Drawing recalled or withdrawn, where permitted | APP | PD, PE |
| N13 | External decision (approved/rejected) recorded by TPS | PD, PE, APP, PO | PD, PE |
| N14 | Critical access, security or email-delivery failure | — | SA |

> Reading note: N12 shows only one X in the email "Assigned Approvers" column and none in PO/EXT. N13 email = PD, PE, APP, PO (not AIU/EXT). Confirm both against the client's source file if the screenshot is ambiguous.

---

## 3. Features Identified

| ID | Feature | Rule source |
|----|---------|-------------|
| F1 | Assign Project Engineer at project registration (mandatory) | 144-A |
| F2 | Assign Project Director at project registration (optional) | 144-A |
| F3 | Project with Project Engineer only is valid | 144-A |
| F4 | Notifications only for action/attention events; routine activity → Audit Log only | 144-B |
| F5 | Recipient must be involved in the affected project (project-scoped) | 144-B |
| F6 | Plant Owner / External recipient must have access to project/drawing/approval | 144-B |
| F7 | PE/PD recipient must be assigned to the affected project | 144-B |
| F8 | Approver recipient must hold Drawing Approval Authority | 144-B |
| F9 | No notification based on organisation / general role alone | 144-B |
| F10 | Email channel per matrix (N1, N4–N10 …) | Matrix |
| F11 | Web Portal Alert channel per matrix (N2, N3, N9–N14 …) | Matrix |
| F12 | Blank cell = no notification, event still in Audit Log | Matrix |
| F13 | Account-invitation notifications (issued/re-sent/failed) | N1, N2 |
| F14 | Project personnel change notifications | N3 |
| F15 | Access lifecycle notifications (grant/amend/renew/revoke/expiring 30d/expired) | N4–N7 |
| F16 | Drawing client-review lifecycle (submit, approve/reject, 3-day reminder, overdue, recall/withdraw) | N8–N12 |
| F17 | External decision recorded by TPS | N13 |
| F18 | Critical access/security/email-delivery failure alert to Super Admin | N14 |

### Assumptions / open questions (confirm with client)
1. The matrix defines Email and **Web Portal Alerts** only. Mobile is assumed to show the **same in-app alerts as Web Portal Alerts** (and push if enabled) and to receive the **same emails** — Mobile cases below are written on that assumption. Confirm whether mobile push is in scope.
2. "Affected Individual Users" for N4–N7 — assumed to be the user whose access/invitation changed.
3. "Where permitted" for recall/withdraw (N12): which statuses allow recall?
4. N11 "overdue": what is the overdue threshold (assumed > 3 days reminder point; exact SLA unknown)?
5. Is the 3-day reminder (N10) calendar or business days? Is it sent once or repeatedly?
6. N3 — does the removed PE/PD also get notified, or only the remaining assigned ones?
7. Can a project have 0 Project Engineers after reassignment? (Rule says PE is required.)

---

## 4. Test Data Conventions

- Project: use the single designated test project from the current scope (re-check before execution).
- Users needed: Super Admin, Project Director (assigned), Project Engineer (assigned), unassigned TPS Engineer, Approver (with Approval Authority), user without Approval Authority, Plant Owner user (with and without project access), External user (with and without access), Affected Individual User.
- Verify **Email** via test inbox; verify **Web Portal Alert** via bell/notification panel; verify **Audit Log** entry for every event.
- Priority: P1 = core rule, P2 = important, P3 = edge.

---

## 5. WEB Test Cases

### 5.1 Project Personnel Assignment (F1–F3)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-001 | Positive | P1 | Register project with Project Engineer + Project Director | Create project → select PE and PD → Save | Project saved; both listed as assigned personnel |
| NTF-W-002 | Positive | P1 | Register project with Project Engineer only | Create project → select PE, leave PD empty → Save | Project saved successfully; PD shown empty/"—" |
| NTF-W-003 | Negative | P1 | Register project without Project Engineer | Leave PE empty, fill other fields → Save | Validation error "Project Engineer is required"; project not created |
| NTF-W-004 | Negative | P1 | Register project with PD only (no PE) | Select PD, leave PE empty → Save | Blocked; PE required message |
| NTF-W-005 | Negative | P2 | Non-TPS user selectable as PE/PD | Open PE dropdown, search a Plant Owner/External user | Only TPS personnel are listed/selectable |
| NTF-W-006 | Boundary | P2 | Same user as both PE and PD | Select same TPS user in both fields → Save | Per client decision: either allowed (user receives one notification, no duplicate) or blocked with clear message — record behavior |
| NTF-W-007 | Boundary | P3 | Deactivated/suspended TPS user in PE dropdown | Open PE dropdown | Disabled/suspended users not selectable |
| NTF-W-008 | Boundary | P3 | PE dropdown with large user list/search | Type 1 char, 2 chars, exact full name, no-match string | Search filters correctly; no-match shows empty state |
| NTF-W-009 | Positive | P1 | Edit project: reassign PE (N3) | Open project → change PE → Save | Change saved; Audit Log entry created |
| NTF-W-010 | Negative | P1 | Edit project: remove the only PE | Clear PE → Save | Blocked; PE required |
| NTF-W-011 | Positive | P2 | Add PD to a project that had none | Edit project → select PD → Save | PD added; PD receives web alert (N3) |
| NTF-W-012 | Positive | P2 | Remove optional PD | Edit → clear PD → Save | Saved; project still valid with PE only |

### 5.2 Account Invitation (N1, N2)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-013 | Positive | P1 | Invitation issued → email to the invited user | Invite new user | Email received by the affected user only; Audit Log entry; no web alert to SA/PD/PE |
| NTF-W-014 | Positive | P1 | Invitation re-sent | Click Resend on pending invitation | New email to affected user; no duplicate to others |
| NTF-W-015 | Positive | P1 | Invitation delivery failed → SA web alert | Invite user with undeliverable address (bounce) | Super Admin sees web alert "delivery failed"; no email to PD/PE/APP |
| NTF-W-016 | Negative | P1 | Invitation failure → PD/PE not alerted | Same as above, login as assigned PD/PE | No alert for N2 (only SA per matrix) |
| NTF-W-017 | Negative | P2 | Invitation issued → no web alert | Check SA/PD/PE bell after N1 | No web alert for N1 |
| NTF-W-018 | Boundary | P2 | Re-send repeatedly (rapid 5 clicks) | Click Resend 5× quickly | Rate-limit/debounce or one email per valid action; no mail storm |
| NTF-W-019 | Boundary | P3 | Email address at max length (254 chars) / special chars | Invite with long valid email | Invitation sent and email delivered, or clear validation error |
| NTF-W-020 | Negative | P2 | Invalid email format | Invite `abc@` | Validation error; no email, no alert |

### 5.3 Project Access Lifecycle (N4–N7)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-021 | Positive | P1 | Project access granted | Grant user access to project | Affected user gets email; no web alert to anyone |
| NTF-W-022 | Positive | P1 | Access amended | Change user's access level/duration | Email to affected user |
| NTF-W-023 | Positive | P1 | Access renewed | Renew access | Email to affected user |
| NTF-W-024 | Positive | P1 | Access revoked | Revoke access | Email to affected user |
| NTF-W-025 | Positive | P1 | Expiry warning at exactly 30 days | Grant with expiry = today + 30 days (or wait for job) | One email to affected user |
| NTF-W-026 | Boundary | P1 | Expiry in 31 days | Expiry = today + 31 | No expiring email yet |
| NTF-W-027 | Boundary | P1 | Expiry in 29 days (job runs after 30-day point) | Expiry = today + 29 | Decide/record: email already sent at 30d, not duplicated on 29d |
| NTF-W-028 | Boundary | P2 | Expiry in 1 day / expiring today | Expiry = tomorrow / today | No extra "30 days" email; expiry email only when it actually expires |
| NTF-W-029 | Positive | P1 | Access expired | Let grant pass its end date | "Access expired" email to affected user |
| NTF-W-030 | Negative | P1 | Renewed before 30 days → no expiry warning | Renew so new expiry > 30 days | No "expiring in 30 days" email |
| NTF-W-031 | Negative | P1 | Revoked access → no later expiry emails | Revoke, then reach original expiry date | No expiring/expired emails after revocation |
| NTF-W-032 | Negative | P1 | Access events do not reach PD/PE/SA | Check their bells and inbox after N4–N7 | No web alert / no email (blank cells) |
| NTF-W-033 | Negative | P2 | Other users on same org not notified | Grant access to user A; check user B same org | User B gets nothing (rule F9) |
| NTF-W-034 | Boundary | P3 | Leap-day / month-end expiry | Expiry on 29 Feb or 31st | 30-day calc correct |

### 5.4 Personnel Change on Project (N3)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-035 | Positive | P1 | PE reassigned | Replace PE on project | Web alert to assigned PD and PE (project's current assignees); no email |
| NTF-W-036 | Positive | P1 | PD added | Add PD | Web alert to PD/PE of that project |
| NTF-W-037 | Positive | P1 | PD removed | Remove PD | Web alert generated per matrix; Audit Log entry |
| NTF-W-038 | Negative | P1 | Unassigned TPS engineer not alerted | Login as TPS engineer on a different project | No alert (rule F5/F7) |
| NTF-W-039 | Negative | P2 | Personnel change sends no email | Check inbox of PD/PE/SA | No email |
| NTF-W-040 | Negative | P2 | Super Admin not alerted for N3 | Check SA bell | No N3 alert |
| NTF-W-041 | Boundary | P3 | Reassign then immediately reassign back | Two quick changes | Each change produces its own alert; no stale/duplicate |

### 5.5 Drawing Client-Review Lifecycle (N8–N12)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-042 | Positive | P1 | Drawing submitted for client review | Submit drawing | Email to assigned approvers with Approval Authority; no web alert |
| NTF-W-043 | Negative | P1 | Approver without Drawing Approval Authority | Project has user lacking authority | That user gets no email (F8) |
| NTF-W-044 | Negative | P1 | Approver not assigned to project | Approver from org but not on project | No email (F5, F9) |
| NTF-W-045 | Positive | P1 | Client approves drawing | Client approves | Email: APP, PO, EXT; Web alert: PD, PE |
| NTF-W-046 | Positive | P1 | Client rejects drawing | Client rejects with reason | Same recipients as approve; content shows rejection |
| NTF-W-047 | Negative | P1 | Plant Owner without project access | PO user lacks access to the drawing | No email (F6) |
| NTF-W-048 | Negative | P1 | External without access | External lacks access | No email (F6) |
| NTF-W-049 | Negative | P2 | SA not alerted on approve/reject | Check SA bell | No N9 alert |
| NTF-W-050 | Positive | P1 | 3-day reminder | Drawing pending 3 days | Email APP; web alert PD, PE |
| NTF-W-051 | Boundary | P1 | Pending 2 days 23h | Wait/simulate < 3 days | No reminder |
| NTF-W-052 | Boundary | P1 | Pending exactly 3 days | Simulate exactly 72h | Reminder sent once |
| NTF-W-053 | Negative | P1 | Decision made before day 3 | Approve on day 2 | No reminder sent |
| NTF-W-054 | Negative | P2 | Reminder not repeated daily | Observe days 4–5 | No duplicate reminder (unless overdue) |
| NTF-W-055 | Positive | P1 | Response overdue | Pending beyond overdue threshold | Email APP; web alert SA, PD, PE |
| NTF-W-056 | Boundary | P2 | Just before / at overdue threshold | Simulate threshold −1 / exact | Alert only at/after threshold |
| NTF-W-057 | Negative | P2 | Overdue not sent after decision/recall | Approve/recall, then pass threshold | No overdue notification |
| NTF-W-058 | Positive | P1 | Drawing recalled | Recall where permitted | Email APP; web alert PD, PE |
| NTF-W-059 | Positive | P2 | Drawing withdrawn | Withdraw where permitted | Same as recall |
| NTF-W-060 | Negative | P1 | Recall where not permitted | Try recall in non-permitted status | Action blocked; no notification |
| NTF-W-061 | Negative | P2 | Recall → PO/EXT not emailed | Check PO/EXT inbox | No email (blank per matrix) |
| NTF-W-062 | Boundary | P3 | Reminder timing across timezone / DST change | Submit near midnight/DST | Reminder fires at correct 3-day mark |

### 5.6 External Decision Recorded by TPS (N13)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-063 | Positive | P1 | TPS records external approval | Record approved decision | Email: PD, PE, APP, PO; Web alert: PD, PE |
| NTF-W-064 | Positive | P1 | TPS records external rejection | Record rejected decision | Same recipients |
| NTF-W-065 | Negative | P1 | Externals not emailed | Check EXT inbox | No email (matrix) |
| NTF-W-066 | Negative | P1 | Unassigned PD/PE not notified | Check other PD/PE | None |
| NTF-W-067 | Negative | P2 | PO without access | PO lacks access | No email |
| NTF-W-068 | Negative | P2 | Required decision missing (no approve/reject chosen) | Save without decision | Validation error; no notification |

### 5.7 Critical Failure (N14) & Cross-cutting Rules (F4, F9, F12)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-W-069 | Positive | P1 | Critical security/access failure | Trigger critical access/security event | Web alert to Super Admin only |
| NTF-W-070 | Positive | P1 | Email-delivery failure (system-level) | Break SMTP / simulate | SA web alert |
| NTF-W-071 | Negative | P1 | N14 no email, no PD/PE alert | Check PD/PE/others | None |
| NTF-W-072 | Negative | P1 | Routine activity (view, edit draft, login) | Perform routine actions | No notification; Audit Log entry exists |
| NTF-W-073 | Negative | P1 | Blank-cell channel check (full matrix sweep) | For each event N1–N14 verify every blank cell | No email/alert on blank channels |
| NTF-W-074 | Negative | P1 | Org-wide / role-wide leakage | Same org / same role users not on project | Receive nothing (F9) |
| NTF-W-075 | Positive | P2 | Audit Log records every notified event | Open Audit Log after each event | Entry with event, actor, timestamp |
| NTF-W-076 | Positive | P2 | Web alert UI: unread badge, mark read, click-through | Open bell | Badge count correct; click opens related drawing/project; read state persists |
| NTF-W-077 | Boundary | P2 | Many alerts (0, 1, 99, 100+) | Generate alerts | Badge shows exact / "99+"; list scrolls/paginates |
| NTF-W-078 | Boundary | P3 | Recipient appears in multiple columns (user is PE and APP) | Event N9/N13 | Receives one email per channel, no duplicates |
| NTF-W-079 | Negative | P2 | Deactivated/suspended recipient | Event fires for suspended user | No email/alert sent to them |
| NTF-W-080 | Negative | P2 | Recipient with bounced/blank email | Event fires | Failure logged; SA alerted (N2/N14); other recipients unaffected |
| NTF-W-081 | Positive | P3 | Email content check | Open each email | Correct subject, project, drawing ref, action link; link opens correct page after login |
| NTF-W-082 | Negative | P2 | Email deep-link by user without access | Forward link to non-access user | Access denied; no data leaked |

---

## 6. MOBILE Test Cases

Assumption: mobile surfaces the same **in-app alerts** as Web Portal Alerts (and push if enabled) and users receive the same **emails** (opened on device). Mobile role scope follows `Web_Mobile_Latest_Scope_ClientRules.md` / `Mobile_App_Role_Tier_Workflow_UserStory.md`.

### 6.1 Project Personnel (F1–F3)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-M-001 | Positive | P1 | View assigned PE and PD on project (mobile) | Open project details | PE and PD (if any) shown correctly |
| NTF-M-002 | Positive | P2 | Project with PE only | Open such project | PD shown empty/"—", no crash |
| NTF-M-003 | Negative | P1 | Project creation/registration on mobile (if supported) without PE | Submit without PE | PE required validation |
| NTF-M-004 | Positive | P1 | PE reassigned on web → reflected on mobile | Reassign PE on web, refresh mobile | New PE shown after refresh |
| NTF-M-005 | Boundary | P3 | Very long personnel name | Assign PE with 100-char name | Text truncates/wraps, no layout break |

### 6.2 Email Notifications opened on Mobile

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-M-006 | Positive | P1 | Invitation email → open link on phone | Tap link in invitation email | Opens app/mobile web to registration; account setup works |
| NTF-M-007 | Positive | P1 | Access granted/amended/renewed/revoked email on phone | Open email | Content readable; link opens correct project or login |
| NTF-M-008 | Positive | P1 | Access expiring (30 days) / expired email | Open email | Correct dates; link works |
| NTF-M-009 | Positive | P1 | Drawing submitted email → approver opens on phone | Tap action link | Opens the drawing/approval after login |
| NTF-M-010 | Negative | P1 | Email link opened by user without access | Open on another account | Access denied; no data shown |
| NTF-M-011 | Negative | P2 | Expired/used invitation link on phone | Tap old link | Clear "link expired" message |
| NTF-M-012 | Boundary | P3 | Email on small screen (320px) | Open in mail client | No broken layout; buttons tappable |

### 6.3 In-app Alerts (Mobile equivalent of Web Portal Alerts)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-M-013 | Positive | P1 | SA receives invitation-failed alert (N2) | Trigger failed invitation; login SA on mobile | Alert visible in notification list |
| NTF-M-014 | Positive | P1 | PD/PE receive personnel-change alert (N3) | Reassign personnel | PD/PE see alert on mobile |
| NTF-M-015 | Positive | P1 | PD/PE receive client approve/reject alert (N9) | Client decides | Alert on mobile for PD, PE |
| NTF-M-016 | Positive | P1 | PD/PE receive 3-day reminder alert (N10) | Pending 3 days | Alert shown |
| NTF-M-017 | Positive | P1 | SA/PD/PE receive overdue alert (N11) | Pending beyond threshold | Alert shown to all three |
| NTF-M-018 | Positive | P1 | PD/PE receive recall/withdraw alert (N12) | Recall drawing | Alert shown |
| NTF-M-019 | Positive | P1 | PD/PE receive external-decision alert (N13) | TPS records decision | Alert shown |
| NTF-M-020 | Positive | P1 | SA receives critical failure alert (N14) | Trigger event | Alert shown to SA only |
| NTF-M-021 | Negative | P1 | Unassigned PE/PD gets nothing | Login as TPS user not on project | No alert (F5, F7) |
| NTF-M-022 | Negative | P1 | Plant Owner / External / AIU receive no in-app alert for these events | Login each role | Nothing in list (blank cells) |
| NTF-M-023 | Negative | P1 | Approver without authority | Login as such user | No approval notification |
| NTF-M-024 | Negative | P2 | Routine activity creates no alert | Perform view/edit | No alert |
| NTF-M-025 | Positive | P2 | Tap alert deep-links | Tap alert | Opens related project/drawing; marked read |
| NTF-M-026 | Positive | P2 | Unread badge & mark-as-read persist | Read alert, relaunch app | Badge decrements; state persists, syncs with web |
| NTF-M-027 | Boundary | P2 | Badge counts 0 / 1 / 99 / 100+ | Generate alerts | Correct count, "99+" cap, no overflow |
| NTF-M-028 | Boundary | P2 | Large list scroll/pagination | 200+ alerts | Smooth scroll, loads more, no duplicates |
| NTF-M-029 | Boundary | P3 | Empty state | New user, no alerts | "No notifications" empty state |

### 6.4 Push / Delivery Conditions (apply if mobile push is in scope — confirm)

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-M-030 | Positive | P2 | Push received app in foreground | Trigger N9 for PE | In-app banner/alert shown |
| NTF-M-031 | Positive | P2 | Push received app in background / killed | Trigger event | System notification; tap opens correct screen |
| NTF-M-032 | Negative | P2 | Push permission denied | Deny OS permission; trigger event | No push; alert still in in-app list; no crash |
| NTF-M-033 | Negative | P2 | Logged out user / logged-out device | Logout, trigger event | No push to logged-out device; alert waiting on next login |
| NTF-M-034 | Negative | P2 | Role changed / access revoked while logged in | Revoke access, trigger event | No further alerts for that project |
| NTF-M-035 | Boundary | P3 | Offline then online | Trigger event while offline, reconnect | Alert appears after sync, once only |
| NTF-M-036 | Boundary | P3 | Multiple devices same user | Login on 2 devices | Alert on both; read on one clears on other |
| NTF-M-037 | Boundary | P3 | Rapid burst of 10 events | Trigger events quickly | All delivered in order, none lost/duplicated |
| NTF-M-038 | Boundary | P3 | Device time/timezone changed | Change device timezone | Timestamps correct per user timezone; server-driven timing unaffected |

### 6.5 Cross-platform Consistency

| TC ID | Type | Priority | Scenario | Steps | Expected |
|-------|------|----------|----------|-------|----------|
| NTF-M-039 | Positive | P1 | Same event, same recipients on Web and Mobile | Trigger N9, compare | Identical recipient set and wording |
| NTF-M-040 | Positive | P2 | Read on web → read on mobile | Read alert on web | Mobile shows read after sync |
| NTF-M-041 | Negative | P1 | No notification outside matrix on mobile | Sweep N1–N14 blank cells | Nothing extra shown |

---

## 7. Coverage Summary

| Area | Web | Mobile |
|------|-----|--------|
| Personnel assignment | 12 | 5 |
| Invitations | 8 | (in 6.2) |
| Access lifecycle | 14 | (in 6.2) |
| Personnel change | 7 | (in 6.3) |
| Drawing lifecycle | 21 | (in 6.3) |
| External decision | 6 | (in 6.3) |
| Critical + cross-cutting | 14 | 7 + 6.4/6.5 |
| **Total** | **82** | **41** |

Positive / Negative / Boundary mix is tagged per row in the **Type** column.
