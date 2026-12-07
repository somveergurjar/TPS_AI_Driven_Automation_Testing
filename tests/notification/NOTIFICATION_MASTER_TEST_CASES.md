# Notifications — Master Rules, Open Questions and Test Cases (Web)

Last updated: 2026-11-02 (client answers on personnel / suspension in §2.1; results in §12) · Scope: **Web portal only** (mobile to follow when the client shares details) · Environment: dev (`https://dev.liveaccess.ai`), API `tps-api-development-…azurewebsites.net`

This file is the single place for notification rules, decisions, open questions, test cases and coverage. Change it **first** whenever a rule changes, then update the scripts. Scripts live next to it (see [README.md](README.md)).

It **replaces the matrix and the web section** of `user-stories/Project_Personnel_Notifications_TestCases.md` (82 web cases written before the red review marks and the profile/mute decisions). Mobile cases in that file are kept as-is for later.

---

## 1. Sources

| # | Source | What it gives |
|---|---|---|
| S1 | Client PDF Point 144 (new 28 Sep) | Project Engineer (required) / Project Director (optional); notification rules 144-B |
| S2 | Notification Matrix screenshot (with red/strikethrough review marks) | Who gets what, per channel |
| S3 | Ticket-management spec §6/§7 + Ju Lin / Akash comments (15 Oct) | Bell panel: tabs All / Mentions / Assigned to me, blue dot, Mark all as read, click-through; platform events to be integrated; mute so items appear in the list without pop-ups; enable/disable in the profile |
| S4 | Demo screen of **Profile → Notification Preferences** (shared 2026-10-22) | Email Notifications switch, In-App Notifications switch, "Security and account emails, such as password reset and account activation, will always be sent", Save Changes / Cancel |
| S5 | User answers, 2026-10-22 | Decisions D1–D8 below |
| S6 | Existing CD master NOT-01…NOT-05, BR-55 | Project access email, appointment email, release email scoping, external decision/recall emails |
| S7 | **Ju Lin's answers, received 2026-11-02** (7 questions on same-person roles, suspension, last Engineer, second Engineer, project creation) | Decisions D20–D26 and the answer log in §2.1 |

---

## 2. Decisions (confirmed 2026-10-22)

| ID | Decision |
|---|---|
| D1 | **Red marks on the matrix = removed/wrong.** Row N11 "Client response overdue" is struck out → **no notification at all**. The red Super Admin X on N10 is **not expected**. N3 (PE/PD added/removed/reassigned): PE/PD currently get an *email* — that is wrong; it must be an **in-app notification only**. |
| D2 | Two **separate** controls in **Profile**, below Change Password: **Email Notifications** and **Web Portal Alerts / Notifications** (deployed label; the demo said "In-App Notifications") (each On/Off). Applied with **Save Changes**; **Cancel** discards. |
| D3 | The bell-panel **mute** is a **separate setting** from the Profile In-App switch (confirmed 2026-10-22). The reference image shows a **gear icon** at the top right of the panel beside "Mark all as read"; whether mute lives behind that gear is **on hold** until the client's demo. |
| D4 | **SUPERSEDED BY THE BUILD (2026-10-26, §12.2): Web OFF means the alert is not created at all (no back-fill). Awaiting client confirmation, Q24.** Original text: Mute **and** Profile In-App OFF both mean **silent**: **no pop-up**, but items **still appear in the bell list** and **the unread badge still counts them** (confirmed 2026-10-22). |
| D5 | Emails that are **always delivered even when Email Notifications is OFF**: forgot-password/reset, new sign-up/verification, account invitation (N1), access **revoked** / **expired** (N5, N7). The profile banner states: "Security and account emails, such as password reset and account activation, will always be sent." |
| D6 | **Email verification is manual** (no test inbox available). Email cases are written as manual steps; in-app (bell) and API are automated. |
| D7 | Scope: matrix events N1–N14, ticket bell (All / Mentions / Assigned to me), transactional emails. **Web only.** |
| D8 | The feature is **partially built**. Tests were written against the demo and the deployed API; scripts that need the unbuilt UI skip themselves and switch on automatically. |
| D9 | Bell mute and Profile In-App are **two independent settings**. |
| D10 | Design principle (user): **easy for the end user** — plain labels, visible state, few clicks, easy undo. Covered by the UX-review rows NT-BELL-36, NT-MUTE-22…24. |
| D11 | Reference bell panel (image supplied 2026-10-22): header **Notifications** + **Mark all as read** + gear; tabs **All / Mentions / Assigned to me**; rows with avatar initials, bold actor + action + linked ticket id, snippet, project code, relative time, blue dot; footer **View all notifications**. |
| D12 | **Test project for all event-generating tests: 2609-01 / SG_INSURE'S_AUTOMATION** (already assigned; confirmed 2026-10-22). Users already assigned to it are used as-is. |
| D13 | **Project personnel rules (client answers, received 2026-10-22).** Project Engineer (PE) and Project Director (PD) are **project-specific assignments, not system roles**. Create Project form: PE **required**, PD **optional**. Shown in a **Project Personnel** section in Project Details (no separate tab); **only Super Admin** can add, remove or reassign. |
| D14 | **Selection list** = **Active** TPS users with Access Profile **TPS Engineer** or **TPS Super Admin** only. **Not** TPS Affiliates, Plant Owners, Externals or General Users. |
| D15 | **Counts:** one **or more** PEs; **zero or one** PD. |
| D16 | Every personnel change needs a **reason** and writes **old assignment, new assignment, actor, timestamp** to the Audit Log. A PD cannot change assignments (unless acting through a Super Admin account). |
| D17 | Assignment **does not create project access** (TPS Engineers and Super Admins already have global access); it only sets responsibility and notification routing. |
| D18 | **N3 recipients:** initial assignment → the assigned PE(s) and PD. PE reassigned → **outgoing PE, incoming PE and the assigned PD**. PD reassigned → **outgoing PD, incoming PD and the assigned PE**. **Never** unrelated TPS users, **never** all Super Admins. |
| D19 | **Existing projects without a PE** are out of scope for this test phase (no such projects should exist after launch). |
| D20 | **Same person in both roles (client, 2026-11-02, answer 1).** A user **can** be both Project Engineer and Project Director (not expected to be used often). The user gets **one** portal alert per event, **not one per role**. The alert **may** state that the user receives it as both Engineer and Director (optional wording — see Q32). |
| D21 | **Suspended assigned person (answer 2).** The assignment **stays visible with a "Suspended" indicator**. A suspended user **does not count** as an active assigned Engineer/Director. **No emails and no personal portal alerts** are created for them while suspended. The events **remain in project activity and audit history**. On **reactivation** the existing assignment becomes **active again**, but **old alerts are not generated retrospectively**. |
| D22 | **Account states (answer 3).** TPS accounts can only be **Suspended** — "as far as I know" there is **no Disable option and no delete**. (Matches the build, §12.3. Conflicts with Users module TC_USR_028–030, Q34.) |
| D23 | **Suspension is blocked for the only active Project Engineer (answer 4).** The system must **block the suspension** when the user is the only active PE of one or more projects; the message names those projects and says to **assign another active PE to each project before suspending**. |
| D24 | **A project must always have an active Project Engineer (answer 5, see D23).** So the "Project Engineer Not Assigned" state is **not expected to occur**; the earlier questions about where it shows, which release action it blocks, and who is alerted when a released drawing has no active Engineer fall away (kept as guard cases NT-LIFE-09/10, Q26/Q27). |
| D25 | **Personnel change alerts (answer 6).** **Every active assigned Engineer** gets **one** portal alert for the event. Saving the personnel form with **only a reason and no actual assignment change** creates **no alert** and **no assignment-change audit event**; preferably the **Save button is disabled** when nothing changed ("preferably" = nice-to-have, not a hard rule). Whether the **Director** is also alerted when a *second* Engineer is added is **not stated** (Q25). |
| D26 | **Project creation (answer 7).** The selected PE and PD get their **"Assigned to Project" portal alerts immediately after the project is successfully created**. If the same user is selected for both roles, **one consolidated alert** is sent. |
| ON HOLD | **Pop-up/toast behaviour (Q2)** and **notification wording for matrix events and emails (Q11)** — the user wants these parked until clearer. Rows tagged Q2/Q11 are written but not scheduled. |

### 2.1 Client answers of 2026-11-02 (Ju Lin) — the seven questions as asked, and what was answered

| # | Question (as sent) | Answer (client) | Becomes |
|---|---|---|---|
| 1 | Can the same TPS user be both Project Engineer and Project Director? If yes, and a drawing is recalled, one alert or two? | Yes, a user can hold 2 roles (not used often). **One** portal alert, not one per role. The alert may indicate the user is receiving it as both Engineer and Director. | D20; NT-LIFE-01…03, NT-N3-21 |
| 2 | Project Director suspended: name still shown, inactive, or removed? Is an alert still created so they see it after reactivation? | Assignment stays visible with a **Suspended** indicator. A suspended user is **not** an active assigned Director. **No emails, no personal portal alerts** while suspended. Events remain in project activity and audit history. On reactivation the assignment is active again, but old alerts must **not** be generated retrospectively. | D21; NT-LIFE-04…06, 11, 12, 17…19 |
| 3 | Same when the account is disabled — is "Disable Account" the only way a user leaves? | As far as the client knows there is only **suspended**; **no option to disable** an account. | D22; NT-LIFE-07 (N/A) |
| 4 | Only Project Engineer suspended/disabled: does the system stop it? Where does "Project Engineer Not Assigned" show, and which action is blocked? | **Yes — the system blocks the suspension** if the user is the only active PE of the listed projects; assign another active PE to each project first. | D23; NT-LIFE-08, 20…22 |
| 5 | Drawing released, then no active Engineer: who is alerted on recall / client decision? Super Admin told? | A project must have an active PE — **see answer 4** (so this state should not occur). | D24; NT-LIFE-09, 10 |
| 6 | Second PE added (not replacing): who is alerted? Personnel form saved with only a reason: alert or audit entry? | **Every active assigned Engineer** gets one portal alert. Reason-only save: **no alert**; Save preferably disabled; **no audit event** required for a no-change submission. | D25; NT-N3-13, 23, 26, 27 |
| 7 | Project created with Engineer and Director picked: do they get "assigned" alerts then? | **Yes**, immediately after successful creation. Same user in both roles: **one consolidated alert**. | D26; NT-N3-11, 24, 25 |

**Status update 2026-11-02 (later same day): dev HAS built D23 (block suspending the only active PE), D24 and D25 (second PE alerts every active PE) — executed results in §12.8.** Earlier text of this paragraph, written before that: **SPECIFIED, AWAITING DEVELOPMENT.** The client has answered, but the dev team has **not built** these changes yet. Cases written from D20–D26 are **prepared only** — do not run them or log failures against the current build until the dev says the change is deployed. Rows tagged "(pending dev)" below describe the **target** behaviour; any "build 2026-10-xx" remark in a row is history from earlier runs, not a verdict on the new rules.

**Rules that will change dev behaviour (for the dev hand-off):** D23 (block suspending the only active PE — nothing blocks it today), D25 (every active PE alerted when a second PE is added — today only the PD is), D21 (suspended-assignment indicator, and no alerts while suspended — F-9 was already fixed on 2026-10-29), D26 (alerts at project creation). D20, the reason-only save and D22 already match the earlier observations. `notification-lifecycle.spec.ts` suspends Volvo, the only PE on 2609-01; leave it as is until D23 is deployed, then rework it.

---

## 3. Notification matrix (corrected by D1)

Email: **PD** Assigned Project Director · **PE** Assigned Engineer · **AIU** Affected Individual User · **APP** Assigned Approvers (with Drawing Approval Authority) · **PO** Relevant Plant Owners · **EXT** Relevant Externals.
In-app (bell): **SA** Super Admin · **PD** · **PE**. Blank = **no notification** (event still goes to Audit Log).

| # | Event | Email | In-app | Always sent when Email OFF | Client status in matrix doc |
|---|---|---|---|---|---|
| N1 | Account invitation issued or re-sent | AIU | — | **Yes** | tested (Item 2 in Excel) |
| N2 | Account invitation delivery failed | — | SA | n/a | — |
| N3 | Project Engineer / Project Director added, removed or reassigned within a specific project | — | PD, PE | n/a | not tested; PE/PD email is a known defect |
| N4 | Project access granted | AIU | — | No | tested |
| N5 | Project access amended, renewed or **revoked** | AIU | — | **Revoked only** (Q-N5) | tested |
| N6 | Access grant expiring in 30 days | AIU | — | No | tested |
| N7 | Access grant expired | AIU | — | **Yes** | tested |
| N8 | Drawing submitted for client review | APP | — | No | tested (Item 3) |
| N9 | Client approves or rejects a drawing | APP, PO, EXT | PD, PE | No | tested (Item 4) |
| N10 | Client response reminder — 3 days after submission | APP | PD, PE | No | tested, waiting results |
| ~~N11~~ | ~~Client response overdue~~ **REMOVED** | — | — | — | struck out |
| N12 | Drawing recalled or withdrawn, where permitted | APP | PD, PE | No | tested (Item 6) |
| N13 | External decision (approved/rejected) recorded by TPS | PD, PE, APP, PO | PD, PE | No | tested (Item 5) |
| N14 | Critical access, security or email-delivery failure | — | SA | n/a | — |

Executable copy: [matrix.ts](matrix.ts), guarded by `notification-matrix-contract.spec.ts` (NT-MTX-01…11).

---

## 4. Recipient rules (Point 144-B) — apply to **every** event

| R# | Rule |
|---|---|
| R1 | Notify only users **involved in the affected project**. |
| R2 | Plant Owner and External users must **have access** to the relevant project, drawing or approval. |
| R3 | PE and PD must be **assigned** to the affected project. |
| R4 | Drawing approvers must hold the **Drawing Approval Authority**. |
| R5 | **Never** notify based only on organisation or general role. |
| R6 | Only events that **need action or attention** notify; routine activity (view, edit draft, login) is **Audit Log only**. |
| R7 | A blank matrix cell = no notification on that channel. |
| R8 | **Suspended users are not recipients — no email, no in-app alert, no back-fill on reactivation (client, D21, 2026-11-02).** Users whose project access is revoked or expired: assumed from R1–R2, still to confirm (Q9). |

---

## 5. What exists today (explored read-only, 2026-10-22, Super Admin)

> **Superseded in part (2026-10-26):** the bell now holds real items, has a **Mark all read** link, `PUT /api/notifications/{id}/read` (204), per-user read state and the built item types listed in §11. Tabs, mute and Profile preferences were still not seen. The table below is the first-day snapshot; §8 N–Q and §11 hold the current baseline.

| Area | Observation |
|---|---|
| Bell | Present in the top bar next to the date on every page. Panel header "Notifications" (stored mixed case, shown uppercase by CSS). Empty state "No notifications yet." No tabs, mute switch, mark-read control or items yet. |
| API | `GET /api/notifications?pageSize=&lastId=` → `{items[], hasMore, lastId, pageSize}` (default 20; bell asks `pageSize=10`). `GET /api/notifications/unread-count` → `{count}`. No/invalid token → 401. Guessed mark-read / preferences / settings URLs → 404 (not authoritative — real URLs unknown). |
| Profile | `/profile` exists (Profile Information, Change Password). **No Notification Preferences section yet.** `GET /api/users/profile` returns name, email, mobile, role, 2FA flag, company — no preference fields yet. |
| Login | Screen has **Sign Up** and **Forgot Password?** links and a "Continue to Verification" step (verification code → likely emailed; see NT-TXN-17). |

### Findings from the run

| ID | Severity | Finding | Test |
|---|---|---|---|
| F-1 | Low (a11y) | Bell panel does **not** close on **Escape**. | NT-BELL-05 (known gap) |
| F-2 | Low | ~~Panel does not close on outside click~~ **FIXED (verified 2026-10-26).** | NT-BELL-06 |
| F-3 | Low | ~~Panel stays open after navigating~~ **FIXED (verified 2026-10-26).** | NT-BELL-13 |
| F-4 | Info / hardening | API returns `Access-Control-Allow-Origin: *` (also on preflight) for any origin on every endpoint. Not exploitable while auth is a bearer header (no cookies, `Allow-Credentials` not sent) — tighten to the portal origin. | NT-SEC-11 (annotated) |
| F-5 | Info | ~~Profile has no Notification Preferences yet~~ **Deployed** (2026-10-26) with the labels "Email Notifications" and "Web Portal Alerts / Notifications"; API `GET/PUT /api/notifications/preferences` `{emailNotificationsEnabled, webAlertsEnabled}`. See §12. | NT-PREF-* |
| F-6 | Test-env | Scripted `page.reload()`/`goto()` after login bounces the dev session to `/login`. Specs navigate with sidebar clicks and capture API calls from before login. | — |
| F-7 | **CONFIRMED as F-10** | Save Changes validates the whole profile; Client Admin and External accounts with no mobile number cannot save preferences ("Mobile number is required."). | NT-PREF-27 |

F-1…F-3 are tracked as `test.fail(…)` — green today, they turn red the moment the dev fixes them, then the marker is removed. Not logged in PMS yet (needs an assignee — ask).

---

## 6. Open questions — **nothing below is assumed** (Q1, Q3, Q17 resolved 2026-10-22; Q2, Q11 on hold)

Tests that depend on an answer are tagged **Q#** in the *Auto* column and written with the most likely reading, to be confirmed.

| Q | Question | Why it matters |
|---|---|---|
| Q1 | ~~Bell mute same as Profile In-App?~~ **RESOLVED (D9): separate.** Position of the mute (gear?) still pending the client demo. | MUTE-01 |
| Q2 | **ON HOLD.** Pop-up/toast: where, how long, which events. Not defined yet. | MUTE-02/03 |
| Q3 | ~~Does the badge count muted items?~~ **RESOLVED (D4): yes.** | — |
| Q4 | Does **Mark all as read** act on the current tab only or all tabs? Is there **per-item mark as unread** (you wrote "mark as read and unread")? Where is that control? | READ-03, READ-08 |
| Q5 | **N5**: only *revoked* is always sent (D5 lists "revoked / expired")? Are *amended* and *renewed* suppressed by Email OFF? | N5-04/05 |
| Q6 | ~~Who is notified on a personnel change?~~ **RESOLVED (D18, D25).** Adding a second PE: every active assigned Engineer is alerted. **Whether the PD is also alerted is Q25.** | N3-13 |
| Q7 | **N10**: 3 days = calendar or business days? Sent **once** or repeatedly? Which timezone for the 3-day mark (GMT+8)? | N10-02/07/09 |
| Q8 | **N12** "where permitted": which statuses allow recall/withdraw? | N12-03 |
| Q9 | ~~Suspended users excluded?~~ **RESOLVED for suspended (D21): yes, no email/alert, no back-fill.** Still open: users with **revoked/expired project access** (assumed yes from R1–R2). | REC-08/09 |
| Q10 | Does the **actor** get notified of their own action (e.g. PE who recalls is also PD)? | REC-12 |
| Q11 | **ON HOLD.** Titles and wording per event and email. The reference image fixes the in-app item pattern (actor + action + ticket id); matrix-event and email copy still to come. Proposed fields are in section 9. | NT-MAIL, NT-N*-content |
| Q12 | **Retention**: how long are notifications kept; is there a max list size; does the list refresh live (push/polling) or only on open? | BELL-21, NFR |
| Q13 | N14 storms: if SMTP is down, one alert per failed email or grouped? | N14-07 |
| Q14 | Ticket notifications: does the author get notified of their own comment/mention? Does editing a comment to add a mention notify? Reply-with-quote notifies the quoted author? | TKT-07/13/18 |
| Q15 | Is the **2-hour unread-mention email** subject to Email OFF? (assumed yes) | TKT-11 |
| Q16 | Does **login verification code** email always send (assumed yes — security)? Does **password reset for a suspended user** send (conflicts with D21 — see Q37)? | TXN-16/17 |
| Q17 | ~~Test project?~~ **RESOLVED (D12): 2609-01 / SG_INSURE'S_AUTOMATION.** | all E2E |
| Q18 | Do unsubscribe/"manage preferences" links appear in emails? | MAIL-12 |
| Q19 | Rule 144-B says never notify "based only on organisation or general role" and "only users involved in the affected project", yet N2 and N14 go to **every Super Admin by role**. Confirm this is the intended exception. | NT-SA-06, NT-N2-04 |
| Q20 | **Client Admin** has no column in the matrix. Confirm Client Admin gets nothing unless they are also an approver (email) or Plant Owner/External with access. | NT-CA-01…04 |
| Q21 | Badge cap: **"9+"** is built (11 unread). Is that the final rule, and does the badge count items not yet loaded into the list? | NT-CNT-02, NT-BELL-17 |
| Q22 | ~~RESOLVED 2026-10-26: it was the Super Admin's bell (F-8).~~ The N10 reminder items seen on 2026-10-26: whose bell was it, and is that account the assigned PE/PD on 2609-01? Is there one reminder per submission? | NT-N10-09…11, NT-SA-05 |
| Q24 | Is "alert lost while Web is OFF, never back-filled when switched back ON" the intended rule? (build does this; D4 said "listed silently") | NT-MUTE-02/07, TE-02/03 |
| Q23 | After a user's access is revoked, should old items stay in their list (history, link denied) or be removed? | NT-SEC-28 |
| Q25 | **Second PE added:** answer 6 says "every active assigned Engineer" is alerted. Is the **Project Director also alerted** (as in D18 for a reassignment)? Does the **newly added** PE get the "assigned" alert while the existing PE gets a "changed" alert? Same question when **one of two PEs is removed**. | NT-N3-13, 26 |
| Q26 | **Last active PE:** answer 4 blocks *suspension*. Which **other routes** must also keep ≥1 active PE — changing the user's Access Profile away from TPS Engineer/Super Admin, removing/replacing the PE in the personnel form (already blocked), bulk actions? Is the **Director** suspension intentionally **not** blocked? What is the **exact block message** and is it enforced in the API too? | NT-LIFE-08, 10, 20, 21 |
| Q27 | **Projects that already have no active PE** (e.g. a PE suspended before this rule; D19 says legacy projects are out of scope): how are they handled — flagged, or left alone? Test data: Demo Engineer (id 10870) is already suspended. | NT-LIFE-10 |
| Q28 | **Suspended indicator:** where does it show (Project Details personnel section, Edit Project, project list?) and with what text? | NT-LIFE-04, 17 |
| Q30 | **Replacing a suspended** PE/PD with an active person: is it allowed? If someone replaced them meanwhile, what happens to the old person on reactivation ("existing assignment becomes active again" — does that still hold)? | NT-LIFE-12 |
| Q32 | **Same user in both roles:** the alert "may indicate" both roles — is that wording required or optional? Does the one-alert rule also apply when only **one** of the two roles is changed/removed (user keeps the other)? | NT-LIFE-02, NT-N3-21 |
| Q33 | "Events remain available in **project activity and audit history**": which screens (Approval History, project Audit Log, a "project activity" feed)? | NT-LIFE-19 |
| Q34 | **"Disable Account" / "Disabled" status conflict.** Users module (TC_USR_028–030, `users-account-status.spec.ts` asserts it), Plant Owner TC_PO_032, External TC_EXT_027 and the Access Management suite still describe a Disabled status; Ju Lin says "as far as I know … no option to disable", and the build shows only Active / Invitation Pending / Suspended. Which is current? (Those docs are not edited until confirmed.) | NT-LIFE-07, TC_USR_028–030 |
| Q35 | **Can a TPS user expire?** (QUESTIONS_FOR_DEV #10 — **not answered** in the 2026-11-02 reply.) | NT-LIFE-13 |
| Q36 | **Actor vs "assigned" alert (conflict D18/D26 vs NT-SA-07/Q10):** a Super Admin who assigns **themselves** as PE/PD, or creates a project and picks themselves — do they get the "assigned" alert, or is an actor never alerted for their own action? | NT-N3-28, NT-SA-07 |
| Q37 | **Conflict D21 vs D5:** "no emails while suspended" — does it also cover the **always-sent** mails (password reset, invitation re-send, revoke, expiry) and **non-TPS suspended users** (Plant Owner, External, Approver)? Does suspend/reactivate itself send a mail? | NT-TXN-16, NT-ROLE-10, NT-LIFE-28 |
| Q38 | A recall with the "Notify authorised plant users" box **unticked**: is the **TPS project team (PE/PD) still copied by email**? (BR-55 says recall emails copy the team; CD master only says plant users are not notified.) Decides whether the in-app checks can run with zero emails. | §7.1, EM-1 |
| Q39 | ~~May tests create a new project?~~ **RESOLVED 2026-11-02 (user): approved later the same day — project "SG_insure_automation_2" (2611-01, id 44) was created; see §12.9. Only one project was created, so NT-N3-24/25 (same person at creation, Engineer-only) stay not run.** | NT-N3-24/25 |
| Q40 | Do D20–D26 apply to the **mobile** app too? Old mobile cases NTF-M-014 etc. (`user-stories/Project_Personnel_Notifications_TestCases.md`) were not touched. | mobile |

---

## 7. Test data, roles and how to verify

| Item | Value |
|---|---|
| Roles available in `.env` | Super Admin (`USER_*`), TPS Engineer (`ENGINEER_*`), Client Admin (`CLIENT_ADMIN_*`), External (`EXTERNAL_*`), Affiliate (`AFFILIATE_*`), PO Tech (`PO_TECH_*`) and the point-151 role users. PD/APP/AIU need a **named user with the right assignment/authority** on the test project — record them here when assigned. |
| Event-generating tests | Only on **2609-01 / SG_INSURE'S_AUTOMATION** (D12). Use uniquely named records; never edit existing ones. |
| **In-app** | Bell badge, panel list, API list/unread-count (automated). |
| **Email** | **Manual** (D6): for each MAN row, record recipient mailbox, subject, body, link, and whether *nothing* arrived (wait ≥ 5 min for "no email" checks). |
| **Audit Log** | Master Audit Log for project/user/access events; **approval events live in the drawing's Approval History only** (BR-50). |
| State restore | Preference tests restore both switches to ON in `afterEach`. |

### 7.1 Email policy for this phase — fire the minimum (set 2026-11-02; user has little mailbox access)

**Default: no test fires an email.** All cases for D20–D26 are **in-app (bell) checks** and need **no email**: N3 personnel alerts are in-app only, and suspend / blocked-suspend / reactivate are admin actions on the Users module. Run them as they are. Rules to keep email at the minimum:

1. **Email-firing events are run only when the user says so**, one at a time, on **2609-01 only** (D12).
2. **Recall (N12) with "Notify authorised plant users…" UNTICKED** for every in-app-only check (NT-LIFE-05/11/19 etc.): CD master BR-07 / S-21 say unticked = plant users are **not** notified ("Plant users not notified"); PE/PD bell alerts still arrive (Run 2). Whether the TPS project team is still **copied** by email on an unticked recall is **not stated** (BR-55) — see Q38.
3. **Set Email Notifications = OFF** on every test PE/PD account except the one mailbox being verified, so an unexpected event email cannot go out. Always-sent emails (reset password, invitation, revoke, expiry — D5) ignore this switch, so **do not trigger those** (no password resets, re-invites, revokes or expiries) in this phase.
4. **No new project is created** (user decision 2026-11-02: creation cases skipped).
5. "No email arrived" is only a **PASS if the mailbox was actually readable** (wait ≥ 5 min). Otherwise record **NOT VERIFIABLE**, never PASS.

**Minimal email set — the only manual email checks for D20–D26 (max 2 sends):**

| Set | Fires | Covers | Condition |
|---|---|---|---|
| EM-1 | **One** N12 recall **with the tickbox ticked** on a throw-away drawing of 2609-01, PD suspended, one PE active with Email ON | NT-LIFE-05, 11, 18, NT-REC-07: suspended PD gets **no** email; active PE and plant approver get theirs | Needs a mailbox you can read for the **suspended PD** (to prove "nothing") and the PE. If not available → NOT VERIFIABLE and skip; in-app part still runs with the tickbox unticked |
| EM-2 | ~~One project creation~~ **DROPPED 2026-11-02 (no project creation)** — originally: one project creation | NT-N3-11/24/25 side question: does a "project created" email exist (point 144 says it lists Engineer/Director) and does a same-person PE+PD get one mail, not two | Needs the PE mailbox; skip if unreadable |

Not fired in this phase unless the user asks: N1, N4, N5, N6, N7, N8, N9, N10, N13 emails and every NT-TXN reset/verification mail. NT-N3-04 (no email after a personnel change) is checked **once**, on the first change only.

Legend — **Auto**: `AUTO` runs today · `AUTO✗` known-gap marker (`test.fail`) · `WAIT` script written, activates when the feature ships · `FIXME` placeholder in spec · `MAN` manual (email inbox) · `E2E` needs seeded event data (manual now, script after build) · `Q#` depends on an open question · `UX review` end-user usability check (D10), judged by a person against the stated principle.
**P**: P1 core · P2 important · P3 edge. **Type**: F functional · N negative · B boundary · I integration · S security · A API · U usability/a11y.

---

## 8. Test cases

### A. Bell and list (NT-BELL)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-BELL-01 | F | P1 | Log in, look at the top bar | Bell icon visible next to the date | AUTO |
| NT-BELL-02 | F | P1 | Click the bell | Panel opens with header "Notifications" (uppercase) | AUTO |
| NT-BELL-03 | F | P1 | Account with no items, open panel | "No notifications yet."; no badge | AUTO |
| NT-BELL-04 | A | P1 | Open panel, watch network | `GET /api/notifications?pageSize=10` with bearer token, 200 | AUTO |
| NT-BELL-05 | U | P3 | Open panel, press Escape | Panel closes | AUTO✗ (F-1) |
| NT-BELL-06 | U | P3 | Open panel, click elsewhere on the page | Panel closes | AUTO✗ (F-2) |
| NT-BELL-07 | F | P2 | Click bell twice | Opens then closes | AUTO |
| NT-BELL-08 | A | P1 | Load dashboard | `unread-count` called, 200, integer ≥ 0, badge hidden at 0 else equals count | AUTO |
| NT-BELL-09 | F | P2 | Visit Profile and Global Search | Bell present on every page | AUTO |
| NT-BELL-10 | U | P3 | Open panel at 1024 / 768 px | Panel inside viewport, no clipping | AUTO |
| NT-BELL-11 | F | P1 | Log in as Engineer / Affiliate / Client Admin / External | Each sees a bell and the panel header | AUTO |
| NT-BELL-12 | S | P1 | Open `/dashboard` logged out | Redirect to login; **no** notification API call | AUTO |
| NT-BELL-13 | U | P3 | Open panel, click a sidebar item | Panel closes on the new page | AUTO✗ (F-3) |
| NT-BELL-14 | F | P1 | Generate one event for the user | Item follows the reference image: avatar initials, bold actor + action, linked ticket/drawing id, one-line snippet, project code, relative time, blue dot; badge +1. Wording of platform events is on hold (Q11) | E2E Q11 |
| NT-BELL-15 | F | P1 | Generate 3 events in order | Newest first | E2E |
| NT-BELL-16 | B | P1 | Generate 25 events | First 10 load; scrolling/“load more” fetches next page (`lastId`, `hasMore`), no duplicates, none missing | E2E |
| NT-BELL-17 | B | P2 | Badge with 1, 9, 10, 99, 100, 250 unread | Exact number up to the cap, capped form above. **Observed 2026-10-23: 11 unread shows "9+"**, so the "99+" assumption is wrong — record the real cap (NT-CNT-02, Q21) | E2E Q21 |
| NT-BELL-18 | F | P1 | Item arrives while the page is open | Badge/list update without manual refresh (or on next open — record) | E2E Q12 |
| NT-BELL-19 | B | P3 | Very long project/drawing name in an event | Text wraps/truncates; panel layout intact | E2E |
| NT-BELL-20 | F | P1 | Tabs All / Mentions / Assigned to me | Three tabs present, All selected by default | FIXME |
| NT-BELL-21 | F | P1 | Unread item, then **Mark all as read** (link in the panel header) | Blue dot and badge cleared. **Built** ("Mark all read" link) — script pending, see NT-RU-02 | AUTO-TODO |
| NT-BELL-22 | F | P1 | Click an item | Opens the related ticket/drawing/project; item marked read. **Built** for drawing items — see NT-RU-01 | AUTO-TODO |
| NT-BELL-23 | F | P1 | Mute control inside the panel (separate from the Profile switch; gear icon is the candidate location — on hold) | Present and operable | FIXME |
| NT-BELL-24 | S | P1 | Event whose project/drawing name contains `<img src=x onerror=alert(1)>` | Shown as text; no script runs | E2E |
| NT-BELL-25 | B | P3 | Timestamp format | Consistent with product format (`dd Mon yyyy, HH:MM (GMT+8)`) — confirm | E2E Q11 |
| NT-BELL-26 | U | P2 | Keyboard only | Tab reaches bell; Enter/Space opens; items focusable; visible focus ring | AUTO-TODO |
| NT-BELL-27 | U | P3 | Screen reader | Bell has an accessible name that includes the unread count; panel has a role/label | AUTO-TODO |
| NT-BELL-28 | F | P2 | Two browser sessions, same user | Read state and badge agree after refresh/poll | E2E |
| NT-BELL-29 | N | P2 | Session expires with panel open | Redirect to login (API sends `X-Session-Ended`); no raw error in the panel | E2E |
| NT-BELL-30 | N | P2 | API returns 500 for the list | Panel shows a friendly error/retry; bell still usable | AUTO-TODO |
| NT-BELL-31 | F | P2 | Each role with no events | Own empty state; no other user's items | AUTO |
| NT-BELL-32 | F | P1 | Panel header (reference image) | Title **Notifications**, **Mark all as read** link and a **gear** icon at the top right | FIXME |
| NT-BELL-33 | F | P2 | Panel footer | **View all notifications** link opens the full list; hidden or disabled when the list is empty (confirm) | FIXME |
| NT-BELL-34 | F | P2 | Item anatomy (reference image) | Avatar initials, **bold actor + action**, linked ticket/drawing id, one-line snippet, project code, relative time, type icon | E2E |
| NT-BELL-35 | B | P2 | Relative time | Just now / Nm ago / Nh ago / yesterday / date, consistent and correct across the 59-minute and 23-hour boundaries | E2E |
| NT-BELL-36 | U | P1 | End-user clarity | Unread rows are visually distinct (blue dot **and** tinted row), meaning not carried by colour alone | UX review |

### B. Read / unread (NT-READ)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-READ-01 | F | P1 | New event | Item unread (blue dot), badge +1 | E2E |
| NT-READ-02 | F | P1 | Click an unread item | Opens target; dot removed; badge −1; persists after refresh | E2E |
| NT-READ-03 | F | P1 | Mark all as read | All dots cleared, badge 0 (current tab or all tabs?) | E2E Q4 |
| NT-READ-04 | B | P2 | Mark all as read with 0 unread | No error; nothing changes | E2E |
| NT-READ-05 | F | P1 | Read items, log out, log in | Read state persists (server side) | E2E |
| NT-READ-06 | I | P2 | Read in session A | Session B shows read after refresh | E2E |
| NT-READ-07 | I | P1 | Same event notifies PD and PE; PD reads it | PE's copy remains unread | E2E |
| NT-READ-08 | F | P2 | Mark a read item as unread | Dot returns; badge +1 | E2E Q4 |
| NT-READ-09 | B | P2 | Double-click an unread item quickly | Badge decrements once only | E2E |
| NT-READ-10 | B | P1 | 60 unread items, only 10 loaded, Mark all as read | **All 60** become read (not just the loaded page) | E2E |
| NT-READ-11 | N | P2 | Click an item whose target was deleted / user lost access | Friendly "not available" message; item still marked read; no data leak | E2E |
| NT-READ-12 | F | P2 | Read an item | Item stays in the list (not deleted) | E2E |
| NT-READ-13 | A | P1 | Mark read (API) | See NT-API-20…24 | FIXME |
| NT-READ-14 | I | P1 | Unread-count API vs badge vs number of blue dots | All equal | AUTO (API-11, once items exist) |

### C. Tabs (NT-TAB)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-TAB-01 | F | P1 | All tab | Every notification for the user | E2E |
| NT-TAB-02 | F | P1 | Mentions tab | Only items where the user was @mentioned | E2E |
| NT-TAB-03 | F | P1 | Assigned to me tab | Only assignment items | E2E |
| NT-TAB-04 | F | P2 | Matrix platform events (N2, N3, N9…) | Show under All; confirm whether they appear in the other tabs (Q) | E2E Q11 |
| NT-TAB-05 | B | P2 | Empty tab | Tab-specific empty state | E2E |
| NT-TAB-06 | F | P2 | Switch tabs and back | Selection and scroll behave consistently; no duplicate requests flood | E2E |
| NT-TAB-07 | F | P2 | Unread counts per tab (if shown) | Sum consistent with badge | E2E Q |

### D. Preferences and mute (NT-PREF, NT-MUTE)

**Profile → Notification Preferences** (script `notification-preferences-ui.spec.ts`, auto-skips until deployed)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-PREF-01 | F | P1 | Open Profile | Section **below Change Password**; title "Notification Preferences"; sub-text "Choose how you want to be notified about approvals, drawings and project updates." | WAIT |
| NT-PREF-02 | F | P1 | Look at the section | Two switches: **Email Notifications** ("Receive updates and alerts in your email inbox.") and **Web Portal Alerts / Notifications** ("Receive alerts in the bell icon inside the portal.") | AUTO — PASS 2026-10-26 |
| NT-PREF-03 | F | P1 | Existing user opens it | Both **On** | WAIT |
| NT-PREF-04 | F | P1 | Read the banner | Deployed text: "Account emails, such as the welcome / account activation email, forgot password and sign-up emails, will always be sent." | AUTO — PASS 2026-10-26 |
| NT-PREF-05 | F | P2 | Click a switch | Label flips On↔Off immediately (unsaved) | WAIT |
| NT-PREF-06 | U | P2 | Keyboard | Switch focusable, Space toggles, `role=switch` + `aria-checked` | WAIT |
| NT-PREF-07 | F | P1 | Email OFF → Save → leave and reopen | Email Off persists; In-App still On | WAIT |
| NT-PREF-08 | F | P1 | In-App OFF → Save → reopen | In-App Off persists; Email still On | WAIT |
| NT-PREF-09 | F | P1 | Both OFF → Save → reopen | Both Off; banner still shown | WAIT |
| NT-PREF-10 | F | P1 | Toggle, **Cancel** | Change discarded; switch back to saved state | WAIT |
| NT-PREF-11 | N | P2 | Toggle, navigate away without saving, return | Not persisted | WAIT |
| NT-PREF-12 | A | P1 | Save | One request carrying both values (inspect payload) | WAIT |
| NT-PREF-13 | F | P2 | Save preferences | Change Password fields untouched; user stays logged in | WAIT |
| NT-PREF-14 | I | P1 | Save, log out, log in (new session) | Value read from server, not browser storage | WAIT |
| NT-PREF-15 | I | P1 | In-App OFF | Bell still works, panel opens, unread-count API answers (silent ≠ removed) | WAIT Q1 |
| NT-PREF-16 | S | P1 | Unauthenticated PUT of preferences | 401/403/404/405 | WAIT |
| NT-PREF-17 | N | P1 | Account with empty required **Last Name**: toggle + Save | Preferences are saved, or the validation message is clear and the switch state is not lost (F-7) | E2E |
| NT-PREF-18 | F | P2 | Successful Save | Success toast/message | E2E Q11 |
| NT-PREF-19 | N | P2 | Server error on Save | Error shown; switches not silently shown as saved | E2E |
| NT-PREF-20 | F | P1 | **New** user (sign-up/invite) first login | Defaults On/On | E2E |
| NT-PREF-21 | I | P1 | User A turns Email OFF | User B (same project/role) unaffected | E2E |
| NT-PREF-22 | S | P1 | Super Admin / other role tries to change another user's preferences via API | Rejected; target unchanged | FIXME (API-27) |
| NT-PREF-23 | F | P1 | Every role (Engineer, Client Admin, External, Affiliate, PO) opens Profile | Section present and works | E2E |
| NT-PREF-24 | B | P3 | Double-click Save | One save, no duplicate request/state flicker | E2E |
| NT-PREF-25 | N | P2 | Change a switch on one tab, open Profile in a second tab | Second tab shows the saved value after revisit | E2E |

**Mute / silent behaviour** (bell-panel mute and Profile In-App OFF — D3, D4; relationship pending Q1)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-MUTE-01 | F | P1 | Mute control in the bell panel (candidate: gear icon, top right — on hold) | Present; On/Off state clear to an end user | FIXME |
| NT-MUTE-02 | F | P1 | Muted (or In-App OFF); trigger an event for that user | **No pop-up**; item **is** in the list; **badge counts it** (D4) | E2E Q2 |
| NT-MUTE-03 | F | P1 | Unmuted; trigger an event | Pop-up shows (and item in list) | E2E Q2 |
| NT-MUTE-04 | F | P1 | Mute, log out, log in | Mute state persists | E2E |
| NT-MUTE-05 | I | P1 | Toggle mute in the bell; then the Profile In-App switch | The other control is **unchanged** (independent, D9) | E2E |
| NT-MUTE-06 | N | P1 | Mute/In-App OFF | **Emails unaffected** (Email switch governs email) | E2E |
| NT-MUTE-07 | F | P1 | Un-mute after events arrived while muted | Items already in the list, unread, nothing "replayed" as pop-ups | E2E |
| NT-MUTE-08 | F | P1 | **Email OFF**; trigger N4, N6, N8, N9, N10, N12, N13 for the user | **No email** for each; in-app unaffected; Audit Log unaffected | MAN |
| NT-MUTE-09 | F | P1 | **Email OFF**; trigger forgot-password, sign-up/verification, N1 invitation, N5 revoke, N7 expiry | **All delivered** | MAN |
| NT-MUTE-10 | F | P1 | Email OFF + In-App ON | Bell items arrive; no notification emails | E2E |
| NT-MUTE-11 | F | P1 | Email ON + In-App OFF | Emails arrive; bell items silent but listed | MAN |
| NT-MUTE-12 | F | P1 | Both OFF | Only the always-sent emails arrive; bell list still collects items silently | MAN |
| NT-MUTE-13 | B | P2 | Email OFF → events → Email back ON | No retro-active/back-filled emails for events missed | MAN Q |
| NT-MUTE-14 | B | P2 | Switch changed at the same moment an event fires | Event follows the setting at the time it fired; no crash | E2E |
| NT-MUTE-15 | F | P1 | SA with In-App OFF; trigger N14/N2 | Item still in list (silent); can't be fully hidden | E2E Q |
| NT-MUTE-16 | N | P2 | Email OFF; N2 invitation failed | SA still sees in-app alert (N2 has no email channel) | E2E |
| NT-MUTE-17 | N | P2 | Email OFF for PO; N9 | PO receives no email; others unaffected | MAN |
| NT-MUTE-18 | F | P2 | Mute applies to ticket alerts too | No pop-up for comments/mentions/assignments; items listed | E2E Q |
| NT-MUTE-19 | I | P1 | Bell mute **ON**, Profile In-App **ON**; trigger an event | Silent (no pop-up); item listed; badge counts it; Profile switch still shows On (independent, D9) | E2E |
| NT-MUTE-20 | I | P1 | Bell mute **OFF**, Profile In-App **OFF**; trigger an event | Silent; item listed; badge counts it | E2E Q |
| NT-MUTE-21 | I | P1 | All four combinations of bell mute x Profile In-App | Pop-up only when **both** allow it (expected; confirm), item always listed | E2E Q |
| NT-MUTE-22 | U | P1 | End-user view: is the muted state obvious at a glance? | Visible indicator on or near the bell, plain-language label, tooltip; no jargon | UX review |
| NT-MUTE-23 | U | P1 | Find and use mute from any page | Reachable in 2 clicks or fewer; takes effect immediately without page reload; same control undoes it | UX review |
| NT-MUTE-24 | U | P2 | Profile section wording | Email vs In-App difference is clear from the helper text; the always-sent security note is visible without scrolling the card | UX review |

### E. Matrix events (NT-N#)

Each event: positive recipients per channel, every blank cell, scoping rules R1–R5, audit log, content. **Content** rows use the proposed fields in §9 until Q11 is answered.

#### N1 Account invitation issued / re-sent

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N1-01 | F | P1 | Invite a new user | Email to **that user only** | MAN |
| NT-N1-02 | F | P1 | Click Resend on a pending invitation | New email to that user only | MAN |
| NT-N1-03 | N | P1 | After N1-01 check SA/PD/PE bells and other mailboxes | No in-app alert; no other email | E2E+MAN |
| NT-N1-04 | F | P1 | Invited address has Email OFF (existing user re-invited) | Email **still delivered** (D5) | MAN |
| NT-N1-05 | F | P2 | Content | Activation link, inviter/org, validity period, product name | MAN Q11 |
| NT-N1-06 | F | P2 | Audit Log | Invitation entry with actor, target, time | E2E |
| NT-N1-07 | N | P2 | Invite `abc@` / blank / 255+ char email | Validation error; nothing sent; no alert | E2E |
| NT-N1-08 | B | P2 | Click Resend 5× rapidly | Throttled / debounced; no mail storm | MAN |
| NT-N1-09 | N | P2 | Resend to an already-active user | Blocked with message; no email | E2E |
| NT-N1-10 | N | P3 | Use an old invitation link after a newer one was issued | "Link expired/superseded" message | MAN |

#### N2 Account invitation delivery failed → SA in-app

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N2-01 | F | P1 | Invite an undeliverable address (bounce) | Super Admin gets an in-app alert | E2E |
| NT-N2-02 | N | P1 | Same, check PD/PE | No alert | E2E |
| NT-N2-03 | N | P1 | Same, check mailboxes | No email to anyone (SA, PD, PE, APP) | MAN |
| NT-N2-04 | F | P2 | Two Super Admins exist | **Each** gets the alert (confirm) | E2E Q |
| NT-N2-05 | F | P2 | Content | Failed address, reason (bounce), time, link to the user/invitation | E2E Q11 |
| NT-N2-06 | N | P2 | Successful invitation | No N2 alert | E2E |
| NT-N2-07 | F | P2 | SA with In-App OFF | Item listed silently | E2E |

#### N3 Project Engineer / Director added, removed or reassigned → PD, PE in-app (no email)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N3-01 | F | P1 | Reassign the PE on 2609-01 (replace A with B) | In-app alert to the **outgoing PE (A), incoming PE (B) and the assigned PD**; no email | E2E |
| NT-N3-02 | F | P1 | Initial assignment of PE and PD | In-app alert to the assigned PE(s) and PD | E2E |
| NT-N3-03 | F | P1 | Remove the optional PD | In-app alert to the outgoing PD and the assigned PE(s); project still valid with PE only | E2E |
| NT-N3-04 | N | P1 | After the **first** change only, check PE/PD mailboxes | **No email** (known defect today — D1). One check, not after every change (§7.1). NOT VERIFIABLE if no mailbox access | MAN |
| NT-N3-05 | N | P1 | Check SA bell | No N3 alert | E2E |
| NT-N3-06 | N | P1 | TPS engineer or Super Admin **not** assigned to this project | No alert — never unrelated TPS users, never all Super Admins (D18) | E2E |
| NT-N3-07 | F | P1 | Audit Log | Personnel change entry (who, old → new) | E2E |
| NT-N3-08 | N | P1 | Remove the only PE / save without PE | Blocked "Project Engineer is required"; no alert. **D24 sharpens this to "at least one *active* PE":** if the project has one active and one suspended PE, removing the active one must also be blocked (see NT-N3-30) | E2E |
| NT-N3-10 | B | P3 | Reassign then immediately reassign back | Two alerts, in order, none stale | E2E |
| NT-N3-11 | F | P2 | Register a **new** project with PE (+PD) — **EXECUTED 2026-11-02 on new project 2611-01 SG_insure_automation_2 (id 44): PASS, see §12.9** | **Immediately after the project is successfully created**, the selected PE(s) and the PD each get an "Assigned to Project" in-app alert (D18, **D26**); record the delay between save and the alert appearing | E2E |
| NT-N3-12 | F | P2 | PE with Web alerts OFF | **As built (2026-10-26): the alert is not created at all, no back-fill** (D4 superseded; "listed silently" was the old rule). Client confirmation open (Q24). The other assigned person (switch ON) still gets theirs | E2E Q24 |
| NT-N3-13 | F | P1 | Add a **second** PE to a project that already has one (nobody replaced) | **Every active assigned Engineer — the already-assigned PE and the new PE — gets one in-app alert (D25).** Whether the **PD** is also alerted is **not stated** — record it (Q25). **(pending dev — earlier build alerted only the PD; do not run until the change is deployed)** | E2E Q25 |
| NT-N3-14 | F | P1 | Reassign the **PD** (replace X with Y) | In-app alert to the **outgoing PD, incoming PD and the assigned PE(s)** (D18) | E2E |
| NT-N3-15 | N | P1 | Save a personnel change with an empty **Reason for change** | Blocked; nothing saved, no alert (D16) | E2E |
| NT-N3-16 | F | P1 | Audit Log after a change | Entry with old assignment, new assignment, actor, timestamp and reason (D16) | E2E |
| NT-N3-17 | S | P1 | Engineer, PD, Affiliate, client, external try to edit Project Personnel (UI and API) | Not offered in the UI; API rejects (401/403); nothing changes (D13, D16) | E2E |
| NT-N3-18 | N | P1 | Open the PE and PD pickers | Only **Active** TPS Engineer / TPS Super Admin users; no Affiliates, Plant Owners, Externals, General Users; suspended users absent (D14) | E2E |
| NT-N3-19 | N | P1 | Assign a user as PE/PD | No project access is created or changed by the assignment (D17) | E2E |
| NT-N3-20 | N | P1 | Try to remove the last remaining PE | Blocked: at least one PE required (D15) — and at least one **active** PE (D24, NT-N3-30) | E2E |
| NT-N3-21 | F | P1 | Pick the same user as PE and PD | **Allowed (D20)**; UI accepts it and the personnel API lists the user in both roles. **One** alert per event, not two (build 2026-10-22: one combined item — matches). Alert text may name both roles (optional, Q32) | E2E |
| NT-N3-22 | N | P1 | Create Project without a PE | Blocked "Project Engineer is required"; PD optional (D13) | E2E |
| NT-N3-23 | N | P1 | Open Edit Personnel, type only a **Reason for change**, change nobody | **No alert** to anyone and **no assignment-change audit event** (D25). **Save Personnel is preferably disabled** — record whether it is (build 2026-10-22: disabled, no alert) | E2E |
| NT-N3-24 | F | P1 | Register a new project (**SKIPPED by user decision 2026-11-02**) and pick the **same user** as PE and PD | The user gets **one consolidated** "Assigned to Project" alert, not two (D26, D20) | E2E |
| NT-N3-25 | F | P2 | Register a new project (**SKIPPED by user decision 2026-11-02**) with a PE and **no PD** | The PE gets the alert; no PD alert and no error (PD optional, D13) | E2E |
| NT-N3-26 | F | P2 | Remove **one of two** Project Engineers (the other stays) | Remaining active PE alerted (D25); outgoing PE and PD per D18. Exact audience for this case beyond D18/D25 is **not stated** — record it (Q25) | E2E Q25 |
| NT-N3-27 | N | P1 | Call the personnel API with the **same** PE/PD and a new reason (no UI) | 200/204 accepted or refused — record; **no alert and no assignment-change audit event** either way (D25) | E2E |
| NT-N3-28 | F | P1 | **Conflict check.** A Super Admin who is *not* currently assigned edits 2609-01 personnel and assigns **themselves** as PE (no new project needed) | D18/D26 say the incoming PE gets an "assigned" alert; NT-SA-07 / Q10 say an actor gets no alert for their own action. **Record which one the build follows; do not mark PASS/FAIL until the client answers (Q36)** | E2E Q36 |
| NT-N3-29 | F | P1 | **Conflict check.** Project with PE A + PE B + PD; replace **A with C** | D18 lists outgoing A, incoming C and the PD; D25 says **every active assigned Engineer** — so **B** also. Record all four recipients; expected per D25: A, B, C, PD (B and PD not settled for this exact case, Q25) | E2E Q25 |
| NT-N3-30 | N | P1 | Project with one **active** PE and one **suspended** PE: in the personnel form remove the active one (keep the suspended) | D24 (project must have an active PE): expected **blocked**. The form-level message is not stated — record it (Q26). No alert, nothing saved | E2E Q26 |
| NT-LIFE-01 | F | P1 | Pick the **same** TPS user as Project Engineer **and** Project Director (VOLVO USER'S in both) | **Allowed (D20).** UI accepts it, personnel API lists the user in both roles (build 2026-10-22: allowed) | E2E |
| NT-LIFE-02 | F | P1 | Same user in both roles; recall a released drawing (N12) | That user gets **exactly one** bell item, not two (D20). The text **may** say they receive it as both Engineer and Director — record whether it does (Q32) | E2E |
| NT-LIFE-03 | F | P1 | Same user in both roles; client approves (N9) and a decision is recorded outside LiveAccess (N13) | One item each, not duplicated (D20) | E2E |
| NT-LIFE-04 | F | P1 | **Suspend** the assigned Project Director (PE stays active); open Project Details / Edit Project | **Director assignment stays visible with a "Suspended" indicator**; not removed, not shown as plain active (D21). Picker does not offer suspended users (D14). Record the indicator's wording and position (Q28) | E2E |
| NT-LIFE-05 | F | P1 | Director suspended; recall a released drawing (**tickbox UNTICKED** to avoid plant-user emails, §7.1) | The active Engineer still gets the item. **No alert is created for the suspended Director** (D21). Recall does not fail or warn because of it. The "no email" half is checked only in EM-1 | E2E (+ MAN in EM-1) |
| NT-LIFE-06 | F | P1 | **Reactivate** the suspended Director (events happened while suspended) | Assignment is **active again** and the Director sees **no alert from the suspended period — nothing is back-filled** (D21). New events alert them again. Build 2026-10-29: matches (F-9 fixed) | E2E |
| NT-LIFE-07 | F | P1 | ~~**Disable Account** for the assigned Director~~ | **Not applicable (D22)** — client: only Suspend exists, no Disable, no delete. Build agrees (§12.3). Reopen only if the client or the Users module shows a Disable control (Q34) | N/A |
| NT-LIFE-08 | N | P1 | Suspend the user who is the **only active** Project Engineer of project 2609-01 (UI: Manage Access → Profile → Suspend Account, reason entered) | **Suspension is blocked (D23).** Message names the project(s) where this user is the only active PE and tells the admin to assign another active PE first; the user stays **Active**, session still works, nothing changes on the project, **no alert**. Record the exact message (Q26). **(pending dev — not built yet)** | E2E |
| NT-LIFE-09 | N | P1 | Project with **two** PEs, one of them suspended: try to suspend the other | **Blocked** — a suspended PE does not count as active (D21 + D23). Same message | E2E |
| NT-LIFE-10 | N | P1 | Look for any route that leaves a project with **no active PE** (suspend, replace with nobody, change the user's Access Profile away from TPS Engineer/Super Admin, bulk action) | Every route is refused or leaves ≥1 active PE (D24). **Only suspension and the personnel form are stated by the client; the other routes are open (Q26)** — record what each does. Cases "release / recall / client decision with no active Engineer" and the "Project Engineer Not Assigned" label are **not expected to occur** (D24) — if the label ever appears, log a defect | E2E Q26 |
| NT-LIFE-11 | F | P2 | Director suspended **and** one of two PEs suspended (other PE active); trigger N12 (**tickbox UNTICKED**, §7.1) | Only the active PE is alerted; **nobody suspended gets an item or email**; no error; Approval History/Audit still written (D21) | E2E |
| NT-LIFE-12 | N | P2 | Replace a suspended Engineer/Director with an active person | Observe whether it is allowed (not stated, Q30). **If allowed:** the suspended outgoing person gets **no alert** (D21) and nothing on reactivation; incoming and other assigned people per D18/D25 | E2E Q30 |
| NT-LIFE-13 | F | P2 | "Expired": confirm whether a TPS user account or TPS access can expire (expiry exists for project grants of Plant Owners / Externals) | If TPS users cannot expire, record "not applicable" and the reason. **Still unanswered by the client (Q35)** | E2E Q35 |
| NT-LIFE-14 | N | P2 | Suspended assigned person tries to sign in | Login blocked ("User account is inactive"); no email or alert is sent to them about it (silent, D21) | E2E |
| NT-LIFE-15 | N | P1 | A Super Admin or Engineer opens the personnel picker while a candidate is suspended | Suspended users are not offered (D14). (A "disabled" candidate cannot exist, D22) | E2E |
| NT-LIFE-16 | S | P1 | An assigned Director / Engineer / Affiliate tries to change project personnel through the API with a no-change payload | 401/403, nothing changes (D13, D16) | E2E |
| NT-LIFE-17 | F | P1 | Suspend one of **two** PEs (other active) and open Edit Project | The suspended PE stays listed with the **Suspended** indicator and is **not counted as active** (D21); suspension is allowed (the other PE is active) | E2E |
| NT-LIFE-18 | N | P1 | MANUAL, **EM-1 only (one recall, §7.1)**: Director suspended, PE active with Email ON, one recall with the tickbox ticked | **No email reaches the suspended Director's mailbox** (D21); the active PE and the plant approver still get theirs. N9 and N13 are **not** fired for this (same D21 rule, covered by the in-app cases) | MAN |
| NT-LIFE-19 | F | P2 | While the Director is suspended, trigger N12, then open project activity / Approval History / Audit Log | The recall event is **recorded** in project activity and audit history even though the suspended person got no alert (D21). Which screen is "project activity" is open (Q33) | E2E Q33 |
| NT-LIFE-20 | N | P1 | Suspend the assigned **Project Director** when the PE is active | Allowed — the client blocks only the last active **PE** (D23); PD is optional (D13). Record the result (Q26) | E2E Q26 |
| NT-LIFE-21 | S | P1 | Call the suspend endpoint directly (API, Super Admin token) for the only active PE | Refused with the same rule, not only in the UI (D23); user stays Active | E2E |
| NT-LIFE-22 | N | P2 | After a **blocked** suspension (NT-LIFE-08) | No "account suspended" audit/user-activity entry, no alert for the user or the project people, user can still use the bell (D23) | E2E |
| NT-LIFE-23 | F | P2 | Same person is PE **and** PD and is the only active PE; try to suspend | Blocked (they are the only active PE, D23) — the block applies even though they also hold the PD role | E2E |
| NT-LIFE-24 | B | P3 | **Race:** two Super Admin sessions suspend PE-A and PE-B (the only two PEs) at the same moment | D23/D24: at most one suspension succeeds; the project is never left with no active PE. Record what happens if both go through | E2E |
| NT-LIFE-25 | F | P2 | User is the **only** active PE of project X but **one of two** on project Y; try to suspend | Blocked; the message lists **X and not Y** (D23: "the only active PE of the following projects"). Exact wording: Q26 | E2E |
| NT-LIFE-26 | S | P1 | Try to suspend / reactivate a TPS user as Engineer, PD, Affiliate, Client Admin, Plant Owner, External (UI where offered, API otherwise) | Refused (401/403) and nothing changes. This feature does **not** change who may suspend — record which roles can today and confirm no role gains or loses the right | E2E |
| NT-LIFE-27 | N | P3 | A Super Admin who is the **only active PE** of a project tries to suspend **their own** account | Blocked by D23 (or by the existing self-suspend rule — record which message) | E2E |
| NT-LIFE-28 | N | P3 | Does suspend / reactivate itself send the user an email or alert? | Observe only, on the accounts already used in NT-LIFE-04/06, **without firing anything extra** (§7.1); NOT VERIFIABLE without a readable mailbox. Interacts with Q37 | MAN Q37 |

#### N4 Project access granted → AIU email

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N4-01 | F | P1 | Grant a user access to the test project | Email to **that user**: project no. + name, role, approval-authority status, **View Project** link (BR-55) | MAN |
| NT-N4-02 | N | P1 | Check SA/PD/PE bells, their mailboxes | Nothing | E2E+MAN |
| NT-N4-03 | N | P1 | Other users of the same organisation | Nothing (R5) | MAN |
| NT-N4-04 | F | P1 | Grant with **Eligible for Drawing Approval** ticked | Access email **and** appointment email with register link + outstanding-approvals summary (NOT-02) | MAN |
| NT-N4-05 | F | P2 | Email OFF for the grantee | No email (not an exempt event) | MAN |
| NT-N4-06 | F | P2 | Link in email | Opens Projects page for a user with access; login first if signed out | MAN |
| NT-N4-07 | F | P2 | Audit Log | GRANT entry (profile, dates) | E2E |

#### N5 Access amended / renewed / revoked → AIU email

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N5-01 | F | P1 | Amend access level/dates | Email to that user | MAN |
| NT-N5-02 | F | P1 | Renew access | Email to that user | MAN |
| NT-N5-03 | F | P1 | Revoke (reason required in UI) | Email to that user (reason handling per Q11) | MAN |
| NT-N5-04 | F | P1 | Email OFF; revoke | **Still sent** (D5) | MAN |
| NT-N5-05 | F | P2 | Email OFF; amend / renew | Suppressed (confirm Q5) | MAN Q5 |
| NT-N5-06 | N | P1 | Each case: SA/PD/PE bells and mailboxes | Nothing | E2E+MAN |
| NT-N5-07 | N | P2 | After revoke, user logs in | Cannot open the project; the email link shows access denied | E2E |

#### N6 Access expiring in 30 days → AIU email

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N6-01 | F | P1 | Grant with expiry = today + 30 days | One email at the 30-day point | MAN |
| NT-N6-02 | B | P1 | Expiry = today + 31 days | No email yet | MAN |
| NT-N6-03 | B | P1 | Expiry = today + 29 days (job missed 30) | Defined behaviour; never duplicated | MAN Q |
| NT-N6-04 | B | P1 | Job runs twice the same day / restarts | Exactly one email | MAN |
| NT-N6-05 | N | P1 | Renewed to > 30 days before the warning | No warning | MAN |
| NT-N6-06 | N | P1 | Revoked, then the 30-day point passes | No warning | MAN |
| NT-N6-07 | F | P2 | Email OFF | Suppressed (not exempt) | MAN |
| NT-N6-08 | B | P3 | Expiry on 29 Feb / month-end / DST change | 30-day date correct | MAN |

#### N7 Access expired → AIU email

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N7-01 | F | P1 | Grant passes its end date | "Access expired" email to that user, once | MAN |
| NT-N7-02 | N | P1 | Revoked earlier | No expiry email | MAN |
| NT-N7-03 | N | P1 | Renewed before expiry | No expiry email | MAN |
| NT-N7-04 | F | P1 | Email OFF | **Still sent** (D5) | MAN |
| NT-N7-05 | I | P1 | After expiry | User can no longer open the project/drawings | E2E |
| NT-N7-06 | N | P1 | SA/PD/PE | Nothing | E2E+MAN |

#### N8 Drawing submitted for client review → APP email

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N8-01 | F | P1 | Release a drawing for client review | Email to each approver **on this project with Drawing Approval Authority**; no in-app | MAN |
| NT-N8-02 | N | P1 | Client user without approval authority | No email (R4) | MAN |
| NT-N8-03 | N | P1 | Approver of another project | No email (R1) | MAN |
| NT-N8-04 | N | P1 | PD/PE/SA/PO/EXT | Nothing (blank cells) | E2E+MAN |
| NT-N8-05 | F | P1 | Two eligible approvers | Each gets one email | MAN |
| NT-N8-06 | F | P2 | Recall then resubmit | New email for the new submission | MAN |
| NT-N8-07 | F | P2 | Email OFF for the approver | Suppressed | MAN |
| NT-N8-08 | F | P2 | Content | Project, drawing no./revision/title, submitted by/at, link to the approval | MAN Q11 |
| NT-N8-09 | I | P1 | BUG-N1 regression (client reported no email) | Email received by the eligible client approver | MAN |

#### N9 Client approves / rejects → email APP, PO, EXT · in-app PD, PE

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N9-01 | F | P1 | Client approves | Email: APP, PO (with access), EXT (with access). In-app: assigned PD, PE | E2E+MAN |
| NT-N9-02 | F | P1 | Client rejects with reason | Same recipients; content shows rejection and reason | E2E+MAN |
| NT-N9-03 | N | P1 | PO without project/drawing access | No email (R2) | MAN |
| NT-N9-04 | N | P1 | External without access | No email (R2) | MAN |
| NT-N9-05 | N | P1 | Super Admin | No in-app alert | E2E |
| NT-N9-06 | N | P1 | TPS engineer/director not assigned | No alert (R3) | E2E |
| NT-N9-07 | B | P2 | A user is both PE and approver | One email + one in-app (no duplicates per channel) | E2E+MAN |
| NT-N9-08 | F | P2 | PE with In-App OFF | Item listed silently; PO with Email OFF gets no email | E2E+MAN |
| NT-N9-09 | F | P2 | Audit | Event in the **drawing's Approval History** (not master Audit Log, BR-50) | E2E |

#### N10 Client response reminder (3 days) → email APP · in-app PD, PE

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N10-01 | F | P1 | Drawing pending 3 days | Email APP; in-app PD, PE | E2E+MAN |
| NT-N10-02 | B | P1 | Pending 2 d 23 h / exactly 72 h | None / exactly one reminder | E2E Q7 |
| NT-N10-03 | N | P1 | Super Admin | **No** alert (D1 — red X removed) | E2E |
| NT-N10-04 | N | P1 | Decision recorded on day 2 | No reminder | E2E |
| NT-N10-05 | N | P1 | Recalled before day 3 | No reminder | E2E |
| NT-N10-06 | N | P2 | Days 4, 5, 6 | No repeat reminder (confirm) | E2E Q7 |
| NT-N10-07 | B | P2 | Resubmitted after recall | Timer restarts from the new submission | E2E |
| NT-N10-08 | B | P3 | Weekend / DST / near midnight GMT+8 | Fires at the correct 3-day mark | E2E Q7 |
| NT-N10-09 | F | P1 | Read the reminder item as built | "`<ref>` is awaiting a client response (reminder sent)." with timestamp. **Seen 2026-10-26** in a bell supplied by the user: GA46-R00 and GA43-R00 at 25 Oct 08:24, EL03-R00 at 23 Oct 08:25 (GMT+8). Whose bell it was is **not yet confirmed** (Q22) | E2E Q22 |
| NT-N10-10 | N | P1 | Check **every** role's bell for those three drawings (SA unassigned, SA assigned, PE, PD, Client Admin, Affiliate, External) | Only the assigned PE and PD have the items; any other role having one is a defect against D1 | AUTO |
| NT-N10-11 | B | P1 | One drawing, one submission, days 3 to 7 | Exactly one reminder item per submission (confirm Q7); new submission restarts the timer | E2E Q7 |
| NT-N10-12 | I | P2 | Reminder items in the PE/PD list | Counted in badge and API, marked read by click, open the drawing approval page | AUTO |

#### N11 Client response overdue — **REMOVED** (D1)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N11-01 | N | P1 | Drawing pending 4, 7 and 30 days | **No** overdue email, **no** in-app alert for SA, PD, PE, APP | E2E |
| NT-N11-02 | N | P1 | Search the bell lists of SA/PD/PE and approver mailboxes | No "overdue" item or mail exists at any time | E2E+MAN |

#### N12 Drawing recalled / withdrawn → email APP · in-app PD, PE

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N12-01 | F | P1 | Recall where permitted | Email APP; in-app PD, PE | E2E+MAN |
| NT-N12-02 | F | P2 | Withdraw where permitted | Same | E2E+MAN |
| NT-N12-03 | N | P1 | Recall in a status where it is not permitted | Action blocked; nothing sent | E2E Q8 |
| NT-N12-04 | N | P1 | PO / EXT / SA | Nothing | E2E+MAN |
| NT-N12-05 | N | P2 | After recall | No N10 reminder later | E2E |
| NT-N12-06 | F | P2 | Content | Reason given, who recalled, drawing/revision | MAN Q11 |

#### N13 External decision recorded by TPS → email PD, PE, APP, PO · in-app PD, PE

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N13-01 | F | P1 | Record "approved" from client evidence | Email PD, PE, APP, PO; in-app PD, PE | E2E+MAN |
| NT-N13-02 | F | P1 | Record "rejected" | Same; content shows rejection | E2E+MAN |
| NT-N13-03 | N | P1 | Externals | **No email** | MAN |
| NT-N13-04 | N | P1 | Affected Individual Users, SA | Nothing | E2E+MAN |
| NT-N13-05 | N | P1 | PO without access; unassigned PD/PE | Nothing (R2, R3) | E2E+MAN |
| NT-N13-06 | N | P2 | Save without choosing a decision | Validation error; nothing sent | E2E |
| NT-N13-07 | B | P2 | One person in several columns | One email + one in-app | E2E+MAN |
| NT-N13-08 | F | P3 | Attachments | None attached (infrastructure limit, NOT-04) | MAN |

#### N14 Critical access / security / email-delivery failure → SA in-app only

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-N14-01 | F | P1 | Trigger a critical access/security event | In-app alert to Super Admin(s) only | E2E |
| NT-N14-02 | F | P1 | Email-delivery failure (SMTP down) | SA in-app alert (cannot rely on email) | E2E |
| NT-N14-03 | N | P1 | PD, PE, others | Nothing | E2E |
| NT-N14-04 | N | P1 | Any mailbox | No email | MAN |
| NT-N14-05 | F | P2 | Content | What failed, scope, time | E2E Q11 |
| NT-N14-06 | F | P2 | SA with In-App OFF | Item listed silently | E2E |
| NT-N14-07 | B | P2 | 20 failures in a minute | Grouped or rate-limited; bell not flooded | E2E Q13 |

### F. Recipient rules and cross-cutting (NT-REC)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-REC-01 | N | P1 | Same-project vs other-project users, any project event | Only users on the project are notified (R1) | E2E |
| NT-REC-02 | N | P1 | PO/EXT with and without access, N9/N13 | Notified only with access (R2) | MAN |
| NT-REC-03 | N | P1 | PE/PD assigned vs not, any PD/PE event | Only assigned (R3) | E2E |
| NT-REC-04 | N | P1 | Approver with vs without authority | Only with authority (R4) | MAN |
| NT-REC-05 | N | P1 | Same organisation / same role, not on project | Nothing (R5) | E2E+MAN |
| NT-REC-06 | N | P1 | View a drawing, edit a draft, log in, log out | No notification; Audit Log entry present where it applies (R6) | E2E |
| NT-REC-07 | N | P1 | **Suspended** recipient (assigned PE/PD) | No email, no in-app item, nothing back-filled after reactivation (R8, D21 — client-confirmed 2026-11-02). Detail in NT-LIFE-04…06, 18. In-app part runs always; the email part only in EM-1 (§7.1) | E2E (+ MAN in EM-1) |
| NT-REC-08 | N | P2 | User whose access is revoked | No project event reaches them afterwards | E2E+MAN |
| NT-REC-09 | N | P2 | User whose access expired | Same | E2E+MAN |
| NT-REC-10 | I | P2 | Access revoked **between** event and delivery | Not delivered | E2E |
| NT-REC-11 | B | P1 | Duplicate role on one user (PE and PD) | **One** in-app alert per event, not one per role (D20, D26); max one email per event (email rule not stated by the client for this case — record) | E2E |
| NT-REC-12 | F | P3 | Actor is also a recipient | Defined behaviour (Q10) | E2E Q10 |
| NT-REC-13 | F | P2 | Project with PE only | PD-based rows do not error; PE still notified | E2E |
| NT-REC-14 | N | P1 | **Blank-cell sweep**: for every event N1–N14 check every blank cell (email and in-app) | Nothing arrives anywhere outside the matrix | E2E+MAN |
| NT-REC-15 | F | P2 | Event with no eligible recipient (no approvers) | No error; Audit Log still records; SA alerted only if N14 applies | E2E |
| NT-REC-16 | I | P2 | Every notified event | Matching Audit Log / Approval History entry (event, actor, time) | E2E |

### G. Ticket bell (NT-TKT)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-TKT-01 | F | P1 | New comment on a ticket I belong to | Bell item; All tab; unread | E2E |
| NT-TKT-02 | F | P1 | @mention me | Item in All and **Mentions** | E2E |
| NT-TKT-03 | F | P1 | Assign a ticket to me | Item in All and **Assigned to me** | E2E |
| NT-TKT-04 | F | P2 | Status change on my ticket | Item in the list | E2E |
| NT-TKT-05 | N | P1 | Mention a non-member | Not offered (only members mentionable) | E2E |
| NT-TKT-06 | N | P1 | Comment on a project I am not a member of | No item | E2E |
| NT-TKT-07 | F | P2 | Own comment / own mention / self-assign | No self-notification (confirm) | E2E Q14 |
| NT-TKT-08 | F | P1 | Click item | Opens that ticket; marked read | E2E |
| NT-TKT-09 | F | P1 | @mention unread for **2 hours** | Email to the mentioned user | MAN |
| NT-TKT-10 | N | P1 | Read within 2 hours | No email | MAN |
| NT-TKT-11 | N | P1 | Email OFF | No 2-hour email (confirm) | MAN Q15 |
| NT-TKT-12 | B | P2 | Still unread at 4 hours | Exactly one email | MAN |
| NT-TKT-13 | F | P3 | Reply with quote | Quoted author notified (confirm) | E2E Q14 |
| NT-TKT-14 | F | P2 | Reassign ticket | New assignee notified; previous assignee (confirm) | E2E |
| NT-TKT-15 | N | P2 | Deleted comment that mentioned me | Item stays or turns "message deleted" without leaking text | E2E |
| NT-TKT-16 | F | P2 | Mention two users | Each gets their own item | E2E |
| NT-TKT-17 | N | P2 | Edit comment to add a mention | Defined behaviour (confirm) | E2E Q14 |
| NT-TKT-18 | F | P2 | Mute / In-App OFF | No pop-up for ticket alerts; items listed | E2E Q |
| NT-TKT-19 | B | P2 | 150 ticket events | Pagination and "99+" | E2E |

### H. Transactional / security emails (NT-TXN) — **always sent, even with Email OFF**

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-TXN-01 | F | P1 | Login → Forgot Password, valid account, Email **ON** | Reset email arrives; link works once | MAN |
| NT-TXN-02 | F | P1 | Same with **Email OFF** | Reset email **still arrives** | MAN |
| NT-TXN-03 | F | P1 | Same with **both OFF** | Still arrives | MAN |
| NT-TXN-04 | F | P1 | Sign Up with a new email | Verification/activation email arrives; account works after verifying | MAN |
| NT-TXN-05 | N | P1 | Sign Up with an already-registered email | Clear message; no duplicate account; no leak of account details | E2E |
| NT-TXN-06 | S | P1 | Forgot password for an **unknown** email | Same generic response as a valid one (no account enumeration) | E2E |
| NT-TXN-07 | S | P1 | Reuse a reset link / use an expired one | Rejected with a clear message | MAN |
| NT-TXN-08 | S | P2 | Request 10 resets in a minute | Rate-limited; no mail storm | MAN |
| NT-TXN-09 | F | P1 | Invitation with Email OFF (N1) | Delivered (D5) | MAN |
| NT-TXN-10 | F | P1 | Account activation email | Delivered regardless of preferences | MAN |
| NT-TXN-11 | F | P1 | Access revoked / expired with Email OFF (N5, N7) | Delivered (D5) | MAN |
| NT-TXN-12 | N | P2 | Any transactional email | Does **not** create a bell item | E2E |
| NT-TXN-13 | S | P1 | Email body | No password, token in plain text beyond the one-time link; no internal IDs | MAN |
| NT-TXN-14 | F | P2 | Change Password in Profile | Confirmation email (if designed) always sent | MAN Q |
| NT-TXN-15 | F | P2 | User with In-App OFF only | Transactional emails unaffected | MAN |
| NT-TXN-16 | N | P3 | Reset for a **suspended** user | Conflict to resolve first: D21 says "no emails while suspended" but D5 says reset mails are always sent — **do not fire until Q37 is answered** (§7.1) | MAN Q37 |
| NT-TXN-17 | F | P1 | Login "Continue to Verification" code (if emailed) | Arrives even with Email OFF | MAN Q16 |

### I. Email content and format (NT-MAIL)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-MAIL-01 | F | P1 | Every email in §9 | Subject, sender name/address consistent; product name | MAN Q11 |
| NT-MAIL-02 | F | P1 | Project reference | Project number **and** name | MAN |
| NT-MAIL-03 | F | P1 | Action link | Opens the correct page after login (View Project → Projects page, BR-55) | MAN |
| NT-MAIL-04 | S | P1 | Click link while signed out | Login first, then the target; no data before login | MAN |
| NT-MAIL-05 | S | P1 | Click link as a user **without** access | Access denied; no data shown | MAN |
| NT-MAIL-06 | F | P2 | Timestamps | `dd Mon yyyy, HH:MM (GMT+8)` | MAN Q11 |
| NT-MAIL-07 | B | P2 | Very long project/drawing names, accents, `& < >` quotes | Rendered correctly, not truncated badly, no broken HTML | MAN |
| NT-MAIL-08 | F | P3 | Plain-text fallback | Readable; link present | MAN |
| NT-MAIL-09 | U | P3 | Mobile mail client / 320 px | No broken layout; buttons tappable | MAN |
| NT-MAIL-10 | F | P2 | One event, one recipient | Exactly one email per recipient (no duplicates) | MAN |
| NT-MAIL-11 | S | P2 | Dynamic text with `<script>` / HTML | Escaped in the email | MAN |
| NT-MAIL-12 | F | P3 | Manage-preferences / unsubscribe link | Present or absent per decision; if present, links to Profile → Notification Preferences | MAN Q18 |

### J. Integration (NT-INT)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-INT-01 | I | P1 | Full drawing flow: create → release for client review → client approves | N8 email, N9 email + in-app, Approval History entries, bell counts all consistent | E2E+MAN |
| NT-INT-02 | I | P1 | Grant **Eligible for Drawing Approval** to a user, release a drawing; then remove it and release another | User receives the first, not the second (R4) | E2E+MAN |
| NT-INT-03 | I | P1 | Change PE on the project, then trigger N9 | New PE gets the alert; old PE does not | E2E |
| NT-INT-04 | I | P1 | Revoke access, then trigger an event for that project | User gets nothing | E2E+MAN |
| NT-INT-05 | I | P1 | Same event: email vs in-app content | Same facts (project, drawing, action, actor) | E2E+MAN |
| NT-INT-06 | I | P1 | Badge ↔ `unread-count` ↔ blue dots ↔ list length | Always agree | AUTO (partial) |
| NT-INT-07 | I | P2 | Scheduled jobs N6, N7, N10 | Idempotent after restart/redeploy; no duplicates, none lost | E2E |
| NT-INT-08 | I | P2 | Two events in the same second for one user | Both delivered, ordered, none lost | E2E |
| NT-INT-09 | I | P2 | SMTP unavailable then restored | Failure → N14 to SA; later mail delivery behaviour defined (retry/none) | E2E Q13 |
| NT-INT-10 | I | P2 | Project closed/archived (stage change) | Pending reminders stop | E2E Q |
| NT-INT-11 | I | P2 | User role changed while logged in | Next event follows the new role; open bell shows no foreign items | E2E |
| NT-INT-12 | I | P2 | Profile toggles + matrix: run NT-MUTE-08…12 across N4, N6, N8, N9, N10, N12, N13 | Consistent behaviour on every event | MAN |

### K. API (NT-API)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-API-01 | A | P1 | `GET /api/notifications` with token | 200; `{items, hasMore, lastId, pageSize}` | AUTO |
| NT-API-02 | A | P2 | Default and explicit page size | Default 20; `pageSize=10` honoured | AUTO |
| NT-API-03 | A | P2 | `pageSize=1` | ≤ 1 item; empty ⇒ `hasMore=false` | AUTO |
| NT-API-04 | A | P1 | `pageSize` = `0, -1, abc, 1.5, 999999, 2147483648, %00, space` | Never 5xx; never more than a sane page; no stack trace | AUTO |
| NT-API-05 | A | P2 | `lastId` = `0, -5, abc, huge, SQL string` | Never 5xx | AUTO |
| NT-API-06 | A | P3 | Response type/time | JSON, < 3 s | AUTO |
| NT-API-07 | A | P2 | Walk all pages with `lastId` | Unique ids; terminates | AUTO |
| NT-API-10 | A | P1 | `GET /api/notifications/unread-count` | 200; integer ≥ 0 | AUTO |
| NT-API-11 | A | P1 | Count vs list | Count = unread items across pages (bites once items exist) | AUTO |
| NT-API-12 | A | P1 | After an event | Count +1; list shows it | E2E |
| NT-API-20 | A | P1 | Mark one read | Count −1, `isRead=true`. **Built:** `PUT /api/notifications/{id}/read` → 204 (see NT-RU-01/07/08/09) | AUTO-TODO |
| NT-API-21 | A | P2 | Mark already-read | Idempotent 200 | FIXME |
| NT-API-22 | A | P2 | Mark unread | Count +1 | FIXME |
| NT-API-23 | A | P1 | Mark all read | Caller's count 0; others unchanged | FIXME |
| NT-API-24 | A | P1 | Mark another user's item | 403/404; unchanged. **Observed 204** with no change (NT-RU-09) | AUTO✗ |
| NT-API-25 | A | P1 | Get preferences | `{emailEnabled, inAppEnabled}` default true | FIXME |
| NT-API-26 | A | P2 | Put non-boolean values | 400 | FIXME |
| NT-API-27 | A | P1 | Put for another user id | Ignored/403 | FIXME |
| NT-API-28 | A | P1 | Persist across sessions | Same values | FIXME |
| NT-API-29 | A | P1 | In-App OFF, trigger event | Item exists; count increments (silent, D4) | FIXME |
| NT-API-30 | A | P2 | Email OFF, trigger exempt vs non-exempt event | Exempt mail sent; non-exempt not (server log/mail log) | MAN |

### L. Security (NT-SEC)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-SEC-01 | S | P1 | No token on list, unread-count, list+query | 401 | AUTO |
| NT-SEC-02 | S | P1 | Garbage / empty bearer / wrong scheme / `null` / `alg=none` JWT | 401, no leak | AUTO |
| NT-SEC-03 | S | P1 | Tampered signature | 401 | AUTO |
| NT-SEC-04 | S | P1 | Session token is opaque (not a JWT): flip first/middle char, truncate, append | 401 each | AUTO |
| NT-SEC-05 | S | P1 | Token in query string | 401 | AUTO |
| NT-SEC-06 | S | P1 | Unauthenticated POST/PUT/PATCH/DELETE on `/api/notifications` | Never 2xx | AUTO |
| NT-SEC-07 | S | P1 | Unauthenticated mark-read / delete / mark-all | Never 2xx | AUTO |
| NT-SEC-08 | S | P1 | `userId`, `recipientId`, `email`, `all=true` params | Ignored; list unchanged (IDOR) | AUTO |
| NT-SEC-09 | S | P1 | Malformed ids on detail route | No stack trace / SQL / framework detail | AUTO |
| NT-SEC-10 | S | P1 | SQLi/XSS/template/path payloads in query | No 5xx; not reflected | AUTO |
| NT-SEC-11 | S | P2 | Foreign `Origin` | No credentialed CORS; wildcard noted (F-4) | AUTO |
| NT-SEC-12 | S | P1 | Each role's list | Only own items; no id shared across roles | AUTO |
| NT-SEC-13 | S | P1 | Role A reads role B's notification id | 403/404 | AUTO (needs items) |
| NT-SEC-14 | S | P2 | Cache headers | Not publicly cacheable | AUTO |
| NT-SEC-15 | S | P2 | Plain HTTP API URL | Refused or redirected to HTTPS | AUTO |
| NT-SEC-16 | S | P1 | Event text containing HTML/script (project/drawing/user names) | Escaped in bell **and** email (stored XSS) | E2E |
| NT-SEC-17 | S | P1 | **Internal-only alerts** (N2, N3, N14) | Never returned to PO/EXT/AIU via the API even when guessing parameters | E2E |
| NT-SEC-18 | S | P1 | Email deep link by wrong user / tampered token | Denied; no data | MAN |
| NT-SEC-19 | S | P2 | Rate limit on resend invitation / forgot password / list polling | Throttled (429) with no data leak | E2E |
| NT-SEC-20 | S | P2 | CRLF / header injection in a name used in email subject | Not interpreted; subject safe | MAN |
| NT-SEC-21 | S | P2 | Mass assignment on preferences PUT (`isAdmin`, `userId`, `role`) | Ignored | FIXME |
| NT-SEC-22 | S | P2 | Notification ids sequential? | Uniform 404 for foreign and non-existent ids (no oracle) | E2E |
| NT-SEC-23 | S | P2 | Logs / email | No passwords, tokens or full PII in server logs or email bodies | MAN |
| NT-SEC-24 | S | P2 | Token expiry mid-session | 401 + `X-Session-Ended`; UI goes to login | E2E |

### M. Non-functional and boundary (NT-NFR)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-NFR-01 | B | P2 | 1,000 notifications for a user | List first page < 3 s; scrolling smooth; badge instant | E2E |
| NT-NFR-02 | B | P2 | Polling/refresh load (Q12) | Interval documented; no request storm | E2E Q12 |
| NT-NFR-03 | B | P3 | Browsers | Chrome, Firefox, Safari, Edge render bell/panel/profile identically | AUTO-TODO |
| NT-NFR-04 | U | P3 | Dark/high-contrast, 200 % zoom | Badge and blue dot remain visible | MAN |
| NT-NFR-05 | B | P3 | Timezone | Stored UTC, shown GMT+8 consistently | E2E |
| NT-NFR-06 | B | P3 | Unicode names (Chinese, Arabic, emoji) | Rendered correctly in bell and email | E2E |

### N. Bell pop-up as built: contents, counts, read / unread, closing (NT-POP, NT-CNT, NT-RU, NT-CLS)

Added 2026-10-26 to cover the pop-up end to end. The bell now holds real items (types in §11) and has a **Mark all read** link and `PUT /api/notifications/{id}/read`. Rows here extend, and never contradict, NT-BELL / NT-READ; where a row repeats one it says so. Wording of the messages is still on hold (Q11), so content rows pin the **as-built** text and will be re-baselined when the client gives the final copy.

#### Pop-up contents (NT-POP)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-POP-01 | F | P1 | Open the panel for a user who has items | Header "Notifications", **Mark all read** link, rows newest first; each row = message, timestamp `dd Mon yy, HH:mm (GMT+8)`, blue dot when unread | AUTO |
| NT-POP-02 | F | P1 | One event of each built type | Message text as built: **Recalled** "`<ref>` was recalled from client review." · **ClientResponded** "`<ref>` was approved / rejected by the client." · **ExternalDecision** "External decision recorded for `<ref>`: approved / rejected." · **ProjectPersonnelChanged** "You are no longer the Project Director on `<project>`…" / "You have been assigned as Project Director…" / "The Project Director assignment … has changed. Reason: …" · **N10 reminder** "`<ref>` is awaiting a client response (reminder sent)." | AUTO (N10 on dev clock) |
| NT-POP-03 | F | P1 | Compare the drawing reference in the message with the drawing that raised it | Same drawing number **and** revision (e.g. `2609-01-GA46-R00`); no other drawing's reference | E2E |
| NT-POP-04 | F | P1 | Compare the timestamp with the real time of the action | Equals the API `createdAt` converted to GMT+8, within a minute of the action | E2E |
| NT-POP-05 | N | P1 | Read the text of every item type | No password, token, internal id, e-mail address or another user's private data; reason text only in the N3 items meant for the changed role | E2E |
| NT-POP-06 | F | P1 | Items from two projects in one list | Each row names its own project/drawing; no mix-up | E2E |
| NT-POP-07 | F | P2 | Two events in the same second | Both listed, newest-first order is stable on reopen | E2E |
| NT-POP-08 | B | P2 | Very long drawing reference / reason / Unicode name | Text wraps, panel not widened, no overflow outside the card | E2E |
| NT-POP-09 | S | P1 | Reason or project name containing `<img onerror>` / `<script>` | Rendered as text in the bell (see NT-BELL-24, NT-SEC-16) | E2E |
| NT-POP-10 | F | P2 | Item whose drawing was later renamed or whose status moved on | Item text stays as written when the event happened; click still opens the drawing | E2E |
| NT-POP-11 | F | P1 | Each role's list (SA, PE, PD, APP, PO, EXT, Client Admin, Affiliate) | Only item types that role may receive per §3; e.g. no `ProjectPersonnelChanged` in an unrelated Super Admin's list | AUTO |
| NT-POP-12 | N | P2 | List request fails (500 / offline) | Friendly error or retry, no raw JSON, bell still closable | AUTO-TODO |

#### Counts (NT-CNT) — badge, API and list must always agree

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-CNT-01 | I | P1 | For each role: badge number, `GET /unread-count`, blue dots after scrolling the whole list | All three equal | AUTO |
| NT-CNT-02 | B | P1 | Unread = 0, 1, 9, 10, 11, 99, 100 | 0 → no badge; exact number up to the cap; above the cap the capped form. **Observed:** 11 unread shows **"9+"**; the earlier "99+" assumption in NT-BELL-17 is not what is built — record the real rule | E2E Q21 |
| NT-CNT-03 | F | P1 | New event while the panel is closed | After the next load/refresh the badge is +1 for exactly the recipients in §3, unchanged for everyone else | E2E |
| NT-CNT-04 | F | P1 | New event while the panel is open | List shows it on reopen (or live — record which, Q12); badge +1 | E2E Q12 |
| NT-CNT-05 | F | P1 | Click one unread item | Badge −1 exactly once; stays after logout/login | E2E |
| NT-CNT-06 | B | P1 | **11 unread** (page size is 10) → Mark all read | Badge 0 and **all 11** read, including the one not yet loaded (see NT-READ-10) | E2E |
| NT-CNT-07 | N | P1 | Click the same unread item rapidly 5 times; click read items | Badge never below 0, never decremented twice for one item | E2E |
| NT-CNT-08 | I | P1 | One event, two recipients (PE and PD) | Each badge +1; reading it in one bell leaves the other unread | E2E |
| NT-CNT-09 | I | P1 | Same person is PE **and** PD | One item, badge +1 (not +2) | E2E |
| NT-CNT-10 | N | P1 | Event that must not reach a user (SA unassigned, Affiliate, Client, External, other project) | That user's badge and API count unchanged | AUTO |
| NT-CNT-11 | I | P1 | In-App OFF or bell muted, event fires | Item listed and **badge counts it** (D4) | E2E |
| NT-CNT-12 | F | P2 | Navigate between modules, return to Dashboard | Badge keeps its value; no flash to 0 or stale number | AUTO |
| NT-CNT-13 | F | P2 | Log out and in again | Same count | AUTO |
| NT-CNT-14 | I | P2 | Two sessions of one user, read in A | B shows the new count after refresh | E2E |
| NT-CNT-15 | N | P1 | Tester finding UI-04 "badge 3, panel shows 1": open the panel while the list is still loading, then after it loads; compare with API | Badge, list and API agree once loaded; if they differ, capture the API bodies at that moment | E2E |
| NT-CNT-16 | I | P2 | Mark one item read, then compare per-tab counts if tabs exist | Sum of tabs consistent with badge | E2E Q |
| NT-CNT-17 | A | P1 | Walk every page of `GET /api/notifications` for each role | Number of `isRead=false` equals `unread-count` | AUTO |

#### Read / unread (NT-RU)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-RU-01 | F | P1 | Click an unread item | `PUT /api/notifications/{id}/read` → 204; dot gone; badge −1; opens `/liveaccess/drawing?id=<entityId>&context=approval` | AUTO |
| NT-RU-02 | F | P1 | Click **Mark all read** | Dots gone, badge hidden, panel stays open; record the request URL/verb used | AUTO |
| NT-RU-03 | B | P1 | Mark all read with 0 unread | No error, no change | AUTO |
| NT-RU-04 | F | P1 | Click an already-read item | Still opens the target; count unchanged; no error | AUTO |
| NT-RU-05 | F | P2 | Look for a **mark as unread** control (per item or menu) | If present: dot returns, badge +1, survives reload; if absent: record "not built" (Q4) | E2E Q4 |
| NT-RU-06 | I | P1 | PE reads, PD has not | PD's copy stays unread | AUTO |
| NT-RU-07 | A | P1 | `PUT …/{id}/read` twice | 204 both times; count −1 once | AUTO |
| NT-RU-08 | A | P1 | `PUT …/read` with a non-existent id (`0`, `-1`, `999999999`, `abc`, a GUID) | Defined answer, never 5xx, no stack trace; compare with the foreign-id answer to check for an existence oracle | AUTO |
| NT-RU-09 | S | P1 | `PUT …/read` for **another user's** id (as PD, Affiliate, Client, External, Super Admin) | Target's item stays unread; answer 403/404 preferred. **Observed 204** (QUESTIONS_FOR_DEV #3) | AUTO✗ |
| NT-RU-10 | A | P1 | `PUT …/read` without token / bad token | 401 | AUTO |
| NT-RU-11 | S | P2 | `PUT …/read` with a body `{ "isRead": false, "userId": <other> }` | Body ignored; only the caller's own item can change | AUTO |
| NT-RU-12 | A | P2 | `POST`, `PATCH`, `DELETE` on `/api/notifications/{id}/read` and `/api/notifications/{id}` | Never 2xx (observed: POST 405, PATCH/DELETE 404) | AUTO |
| NT-RU-13 | I | P1 | Click an item whose target the user no longer has access to | Item marked read; "You don't have access to this drawing"; no drawing data | AUTO |
| NT-RU-14 | B | P2 | Mark all read while a new event arrives | New item stays unread; no item lost | E2E |
| NT-RU-15 | F | P2 | Read an item, reopen the panel | Item still listed (read items are not removed) | AUTO |
| NT-RU-16 | U | P2 | Keyboard: Tab to an item, Enter | Opens it and marks read, same as a click | AUTO-TODO |
| NT-RU-17 | A | P2 | 10 concurrent `PUT …/read` on one id | Count −1 once; all calls succeed | AUTO |

#### Closing the pop-up (NT-CLS) — extends NT-BELL-05/06/07/13 (known gaps F-1…F-3, tester finding)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-CLS-01 | F | P1 | Close with the bell, reopen | Current list and badge (re-fetched), not a stale copy | AUTO |
| NT-CLS-02 | F | P1 | Close with Escape, outside click, or by moving to another module | Closes in each case. **Today only the bell click closes it** (F-1, F-2, F-3) | AUTO✗ |
| NT-CLS-03 | F | P1 | Click an item | Panel closes on the target page (record whether it stays open) | AUTO |
| NT-CLS-04 | F | P2 | Click **Mark all read** / click on empty space inside the panel | Panel stays open | AUTO |
| NT-CLS-05 | U | P2 | Close with Escape, then check focus | Focus returns to the bell button | AUTO-TODO |
| NT-CLS-06 | F | P2 | Panel open, browser Back / Forward | Panel closed on arrival | AUTO |
| NT-CLS-07 | N | P2 | Panel open, log out, log in | Panel closed; no previous user's items visible at any moment | AUTO |
| NT-CLS-08 | B | P3 | Open and close 20 times fast | No request flood, no stuck or duplicated panel | AUTO |
| NT-CLS-09 | F | P2 | Close while the list is still loading | No error; next open renders the fresh list | AUTO |
| NT-CLS-10 | F | P3 | Scroll the list, close, reopen | Scroll position behaviour is consistent (record: reset or kept) | E2E |
| NT-CLS-11 | F | P2 | Panel open, open another top-bar overlay (profile menu) | Only one overlay open at a time | AUTO |
| NT-CLS-12 | U | P2 | 768 px width and 200 % zoom | Panel and its close affordance fully reachable | AUTO |

### O. Super Admin and Client Admin (NT-SA, NT-CA)

Added 2026-10-26. The client's matrix has **no Client Admin column**; Super Admin is a recipient only for N2 and N14 (in-app), plus any PD/PE item **when assigned** as Project Engineer or Director on that project (§3, D13, D18).

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-SA-01 | F | P1 | Super Admin **not assigned** to 2609-01; trigger N3, N9, N12, N13 | Bell stays empty (D18, NT-N9-05, NT-N13-04) | AUTO |
| NT-SA-02 | F | P1 | Make the Super Admin the **Project Engineer** (or Director) of 2609-01; trigger N3, N9, N12, N13 | Receives each PE/PD in-app item; N3, N9, N12 reach the bell with **no email**, N13 also by email (PE/PD column) | E2E + MAN |
| NT-SA-03 | N | P1 | Super Admin assigned as PE; Email Notifications OFF; trigger N3, N9, N12 | Bell items still arrive; no emails (this is the "bell only" case) | E2E + MAN |
| NT-SA-04 | N | P1 | Super Admin assigned as PE on 2609-01, event on **another** project | Nothing (R1, R3) | E2E |
| NT-SA-05 | F | P1 | Super Admin assigned as PE/PD, N10 reminder | In-app item only because assigned; **never** because of the Super Admin role (D1, NT-N10-03) | E2E Q22 |
| NT-SA-06 | F | P1 | N2 (undeliverable invite) and N14 | Each Super Admin gets the in-app item, no email, no PD/PE/other role | E2E needs dev |
| NT-SA-07 | N | P2 | Super Admin performs the action (assign, recall, record decision) but is not assigned | Actor gets no item for their own action (Q10) | E2E Q10 |
| NT-SA-08 | N | P2 | Super Admin with In-App OFF; N2 / N14 / assigned PE item | Item listed, no pop-up, badge counts it | E2E |
| NT-CA-01 | N | P1 | Client Admin who is **not** an approver or plant owner; run N3, N8, N9, N10, N12, N13 on 2609-01 | Bell empty and no email (R4, R5, matrix has no Client Admin column) | E2E + MAN |
| NT-CA-02 | F | P1 | Client Admin who holds Drawing Approval Authority; N8, N9, N10, N12 | Gets the **APP** emails only; **no** bell item (APP has no in-app column) | E2E + MAN |
| NT-CA-03 | F | P2 | Client Admin who is also a Plant Owner with project access; N9, N13 | Gets the PO email only, once; no bell item | E2E + MAN |
| NT-CA-04 | N | P2 | Client Admin with REVOKED / expired access, any event | Nothing arrives (R2, R8) | E2E + MAN |
| NT-CA-05 | F | P1 | Client Admin opens Profile | Notification Preferences works; bell and panel present (NT-BELL-11, NT-PREF-23) | AUTO |
| NT-CA-06 | S | P1 | Client Admin calls `GET /api/notifications`, `PUT …/read` and `PUT /api/projects/{id}/personnel` | Own items only; personnel change 403 | AUTO |

### P. End-to-end flows per role (NT-E2E)

Every flow runs on **2609-01**, uses uniquely named drawings, and takes a **snapshot of every role's bell and count after every step** (the silent-step sweep). Email checks are manual (D6). Cleanup: client access re-revoked, personnel restored.

| ID | Role (recipient) | Flow | Expected at the end | Auto |
|---|---|---|---|---|
| NT-E2E-01 | Super Admin as actor | Assign PE/PD (N3) → release → recall (N12) → record external decision (N13) | PE and PD bells carry the matching items; the acting Super Admin's bell is empty | E2E |
| NT-E2E-02 | Super Admin as assigned PE | Same flow with the Super Admin set as PE | Super Admin's bell carries N3, N12, N13 and N9 (when a client decides) with correct counts; read/unread works; Email OFF still gives the bell items | E2E + MAN |
| NT-E2E-03 | Super Admin by role | Invite an undeliverable address (N2); trigger a delivery failure (N14) | Alert in every Super Admin bell only | E2E needs dev |
| NT-E2E-04 | Project Engineer | Assigned (N3) → client approves (N9) → client rejects another (N9) → recall (N12) → read one → Mark all read → log out/in | Items in order, count 3 → 2 → 0, read state persists, drawing links open the right drawing | E2E |
| NT-E2E-05 | Project Director | Same as PE, with PD only; then PD removed (N3 outgoing) | Own items; PE's read state untouched; outgoing alert received | E2E |
| NT-E2E-06 | Same person as PE and PD | Create project (D26), recall, client decision | One item per event, not two (D20); creation gives one consolidated "assigned" alert | E2E |
| NT-E2E-07 | Client approver (APP) | Submitted (N8 email) → portal approves → recall/reminder | Emails only; bell stays empty at every step | E2E + MAN |
| NT-E2E-08 | Plant Owner / External with access | Client decides (N9), TPS records decision (N13) | Emails (PO; EXT on N9 only); no bell item; after revoke, nothing | E2E + MAN |
| NT-E2E-09 | Affected user (AIU) | Grant (N4) → amend/renew (N5) → expiry warning (N6) → expiry (N7) | Emails only; bell empty throughout | E2E + MAN |
| NT-E2E-10 | Client Admin | Run NT-CA-01 and NT-CA-02 | As in §O | E2E + MAN |
| NT-E2E-11 | PE with preference combinations | Email ON/OFF × In-App ON/OFF, one N9 each | Bell item every time (silent when In-App OFF); email only when Email ON; counts match | E2E + MAN |
| NT-E2E-12 | Personnel change mid-flow | Release → change PE → client decides | New PE gets N9, old PE does not (NT-INT-03) | E2E |
| NT-E2E-13 | Access revoked mid-flow | Revoke PO/Client → event | Revoked user receives nothing; old items open "no access" | E2E |
| NT-E2E-14 | Time-based | N10 reminder at 3 days, N6 at 30 days, N7 at expiry on the dev clock | Once each, to the right recipients; none for N11 | E2E needs dev |

### R. Role-by-role check of D20–D26 (NT-ROLE) — added 2026-11-02, in-app only, no email fired

Every role is checked against the same five events on 2609-01: **N3 add second PE · N3 reassign · project creation alert (D26, only if Q39 approved) · suspension of an assigned person · recall (tickbox unticked)**. Accounts in `.env`: Super Admin, TPS Engineer, Affiliate, Client Admin, External, PO Tech; Kyle = PD, Volvo = PE.

| ID | Type | P | Role and situation | Expected | Auto |
|---|---|---|---|---|---|
| NT-ROLE-01 | F | P1 | **Super Admin, not assigned** — performs every event above | Own bell empty for all five (NT-SA-01); may change personnel and suspend (existing right). Self-assign case is open (NT-N3-28, Q36) | E2E |
| NT-ROLE-02 | F | P1 | **Super Admin assigned as the only active PE** | Gets the PE alerts (NT-SA-02); **cannot be suspended** (D23) — block applies to Super Admins too | E2E |
| NT-ROLE-03 | F | P1 | **Super Admin assigned as both PE and PD** | One alert per event, not two (D20) | E2E |
| NT-ROLE-04 | F | P1 | **TPS Engineer assigned PE (active)**, project has two PEs | Alerted when the second PE is added/removed (D25); **cannot** open or save the personnel form (403, NT-N3-17); cannot suspend others (NT-LIFE-26) | E2E |
| NT-ROLE-05 | F | P1 | **TPS Engineer assigned PD only** | Gets PD alerts; suspending this user is allowed (NT-LIFE-20, Q26); shown "Suspended" afterwards (D21) | E2E |
| NT-ROLE-06 | N | P1 | **TPS Engineer NOT assigned** to 2609-01 | Nothing for N3, creation, suspension of others, or recall (R3, D18) | E2E |
| NT-ROLE-07 | N | P1 | **TPS Affiliate** (JIMMY ANDERSON) | Not offered in the PE/PD picker; setting them by API → 400 (LC-01); no alerts; cannot change personnel or suspend | E2E |
| NT-ROLE-08 | N | P1 | **Client Admin** | No alert from any of the five; personnel and suspend APIs refused; revoked access → 403 on personnel (SEC-05) | E2E |
| NT-ROLE-09 | N | P1 | **Plant Owner / External with project access** | No bell item from N3, creation or suspension; sees no personnel change; their own suspension blocks login only (existing rule) | E2E |
| NT-ROLE-10 | N | P2 | **Assigned Approver (APP) who is suspended** | D21 says no emails while suspended. Applies to non-TPS users and always-sent mails? **Q37 — do not fire** | MAN Q37 |
| NT-ROLE-11 | N | P2 | **General user / user with revoked access** | Nothing from any of the five events | E2E |
| NT-ROLE-12 | S | P1 | **Any suspended user** | Sign-in refused ("User account is inactive"), old token 401 on bell and preferences, no alert created for them (D21, LC-*-01) | E2E |
| NT-ROLE-13 | F | P1 | **Reactivated user (PE, then PD)** | Assignment active again; bell shows nothing from the suspended period; a new event reaches them (D21) | E2E |

### Q. Additional API and security cases (NT-API-31…, NT-SEC-25…)

| ID | Type | P | Scenario / steps | Expected | Auto |
|---|---|---|---|---|---|
| NT-API-31 | A | P1 | Item schema of every item | `notificationId`, `userId` (= caller), `type`, `message`, `entityType`, `entityId`, `isRead` (bool), `createdAt` (ISO) present with the right types; no extra personal data | AUTO |
| NT-API-32 | A | P1 | Types per role | Only the types allowed for that role in §3; none outside the matrix | AUTO |
| NT-API-33 | A | P2 | Ordering | `createdAt` descending across all pages | AUTO |
| NT-API-34 | A | P2 | New event arrives between page 1 and page 2 (`lastId` paging) | No duplicate, none missed | E2E |
| NT-API-35 | A | P2 | `pageSize` above the server cap | Capped, never 5xx | AUTO |
| NT-API-36 | A | P2 | Find the Mark-all-read request the UI sends | Record verb/URL; unauthenticated → 401; other users' counts unchanged | AUTO |
| NT-API-37 | A | P2 | 100 list requests in a few seconds | No 5xx; rate limit if any is clean | AUTO |
| NT-SEC-25 | S | P1 | As each role, `POST /api/notifications` with a crafted body | Never 2xx: nobody can forge an alert for someone else | AUTO |
| NT-SEC-26 | S | P1 | Old token after logout, after suspend of the user ("disable" does not exist, D22) | 401; no list returned | E2E |
| NT-SEC-27 | S | P1 | Click-through as a user with revoked access / as External | No drawing data. **Observed:** Client REVOKED passes; External still sees TPS-internal approval details (ROL-07, QUESTIONS_FOR_DEV #6) | AUTO |
| NT-SEC-28 | S | P2 | Old items of a user whose access was revoked | List still shows them (history) but the link is denied; confirm this is intended (Q23) | E2E Q23 |
| NT-SEC-29 | S | P2 | `GET /api/projects/{id}/personnel` as every role incl. revoked client | Observed 200 with names and e-mails for all; expected 403 without project access (open finding) | AUTO✗ |

---

## 9. Proposed notification content (**pending Q11 — please confirm or give the real copy**)

| Event | In-app title (proposed) | Must contain |
|---|---|---|
| N1 | — (email only) | Invitee name, inviter/org, activation link, validity |
| N2 | "Invitation could not be delivered" | Recipient address, failure reason, time |
| N3 | "Project personnel changed" | Project no./name, role (PE/PD), added/removed/reassigned, who by, old → new |
| N4 | — (email only) | Project no./name, role, approval-authority status, View Project link |
| N5 | — | Project, what changed (amended/renewed/revoked), dates, reason (revoke) |
| N6 | — | Project, expiry date, days left (30), renew instruction |
| N7 | — | Project, expiry date, what happens next |
| N8 | — (email only) | Project, drawing no./revision/title, submitted by/at, review link |
| N9 | "Client approved / rejected drawing" | Project, drawing/revision, decision, rep/company, reason (reject), link |
| N10 | "Client response pending for 3 days" | Project, drawing/revision, submitted at, link |
| N12 | "Drawing recalled / withdrawn" | Project, drawing/revision, who, reason, link |
| N13 | "External decision recorded" | Project, drawing/revision, decision, recorded by, evidence source, link |
| N14 | "Critical access/security/email failure" | What failed, scope, time |
| Ticket | "<Name> commented / mentioned you / assigned you …" | Ticket T####, project, snippet, link |

---

## 10. Coverage traceability

| Requirement | Test IDs |
|---|---|
| 144-A personnel assignment, PE required, PD optional | NT-N3-02/03/08/11/13 (+ earlier file NTF-W-001…012) |
| Client answers 2026-11-02 (D20–D26): same person in both roles, suspended assignee, last active PE, second PE, no-change save, project creation | NT-LIFE-01…28, NT-N3-11/13/21/23…30, NT-REC-07/11, NT-E2E-06, NT-ROLE-01…13 |
| 144-B R1–R8 recipient scoping | NT-REC-01…16, NT-N*-negatives |
| Matrix N1–N14, each channel, each blank cell | NT-N1…N14, NT-REC-14, NT-MTX-01…11 |
| D1 red marks | NT-MTX-02/03/04, NT-N3-04, NT-N10-03, NT-N11-01/02 |
| Bell: list, badge, tabs, read/unread, click-through | NT-BELL, NT-READ, NT-TAB |
| Mute / silent | NT-MUTE-01…18, NT-PREF-15 |
| Profile preferences (Email / In-App, Save/Cancel) | NT-PREF-01…25 |
| Email OFF, exempt emails (forgot password, sign-up, N1, N5 revoke, N7) | NT-MUTE-08/09, NT-TXN-01…17, NT-N1-04, NT-N5-04, NT-N7-04 |
| Ticket notifications + 2-hour mention email | NT-TKT-01…19 |
| Audit Log parity / R6 | NT-REC-06/16, NT-N*-Audit |
| API (functional) | NT-API-01…30 |
| Security | NT-SEC-01…24, NT-TXN-06/07/08/13, NT-MAIL-04/05/11 |
| Integration | NT-INT-01…12 |
| Pop-up contents, wording as built | NT-POP-01…12, NT-N10-09…12 |
| Counts: badge = API = list, caps, per-user, silent items | NT-CNT-01…17, NT-READ-14, NT-INT-06 |
| Read / unread, mark all, click-through, API read call | NT-RU-01…17, NT-READ-01…14, NT-API-20…24/31…37 |
| Closing the pop-up (Escape, outside click, navigation, focus, Back) | NT-CLS-01…12, NT-BELL-05/06/07/13 |
| Super Admin: bell only for N2/N14 or when assigned PE/PD | NT-SA-01…08, NT-N2-04, NT-N9-05, NT-N10-03/10 |
| Client Admin (no matrix column) | NT-CA-01…06, Q20 |
| End-to-end per recipient role | NT-E2E-01…14 |
| API security additions (forging, token reuse, foreign/non-existent ids, schema) | NT-SEC-25…29, NT-API-31…37, NT-RU-08…12 |

Count: **499 documented cases** (467 + 32 added 2026-11-02: NT-N3-24…30, NT-LIFE-17…28, NT-ROLE-01…13 (new section R); NT-LIFE-07 is now N/A; NT-LIFE-09/10 rewritten) — A 36 · B 14 · C 7 · D 49 (PREF 25, MUTE 24) · E 155 (incl. NT-LIFE-01…28, NT-N3-01…30; N10 now 12) · F 16 · G 19 · H 17 · I 12 · J 12 · K 28 · L 29 · M 6 · **N 58 (POP 12, CNT 17, RU 17, CLS 12)** · **O 14 (SA 8, CA 6)** · **P 14 (E2E)** · **R 13 (ROLE)** — plus 11 matrix-contract checks (NT-MTX-01…11) that exist only as script. Section Q (7 API + 5 security rows) is counted inside K and L. Rows added 2026-10-26: 102; no duplicate ids.

Scripts for sections N–Q are **not written yet** (the 2026-10-26 additions are documentation only; run on the user's go-ahead).

Last run (2026-10-22, chromium, dev): **73 passed, 0 failed, 33 skipped** (3 of the passes are the known-gap markers F-1…F-3). Skipped = 16 preference tests waiting for the feature, 16 `FIXME` placeholders (mark-read/preferences API, tabs, mute, panel header/footer) and NT-SEC-13, which needs a second role that already has notifications.

---

## 11. Controlled Drawings execution log (in-app bell only, project 2609-01)

Scope per user (2026-10-22): Controlled Drawings only, in-app only, no email checks. Project personnel at the time of the run: **Project Engineer = VOLVO USER'S**, **Project Director = KYLE CHAPS** (set by the user; login `PD_*` in `.env`). Scripts: `cd-n12-recall.spec.ts` (driver, snapshots every bell after every step), `cd-n12-followup.spec.ts` (click-through, read state, access control), `zz-cd-baseline.spec.ts` (read-only baseline of all bells).

### Run 1 — 2026-10-22: N12 Recall From Client Review (drawing 2609-01-GA39 "NTF N12 recall 613924", Component GA/3D, Route A)

| Step (actor) | Expected | Result |
|---|---|---|
| S0 baseline, 6 bells | all empty | **PASS** all 0 |
| S1 Super Admin grants client access (N4, email only) | no bell item | **PASS** none |
| S2 Engineer creates drawing + uploads files (routine) | no bell item | **PASS** none |
| S3 Engineer clicks TPS Release for Client Review | no bell item | **PASS** none |
| S4 Super Admin Override – Release Now (N8, email only) | no bell item | **PASS** none |
| S5 Super Admin Recall From Client Review ("notify authorised plant users" ticked by default) | PE and PD get one item; Super Admin, Affiliate, Client, External none | **PASS** PE 1, PD 1, others 0 |
| Cleanup: client access | back to REVOKED | **PASS** |

**Item as built:** `{notificationId, userId, type:"ControlledDrawingRecalled", message:"2609-01-GA39-R00 was recalled from client review.", entityType:"ControlledDrawing", entityId, isRead, createdAt}`; bell row shows the message, a blue dot and `22 Oct 26, 20:24 (GMT+8)`. Badge shows `1` after a fresh login.

Follow-up checks (PASS unless noted): click opens `/liveaccess/drawing?id=<entityId>&context=approval`; click sends `PUT /api/notifications/{id}/read`; item becomes read and the badge goes to 0; the **Project Director's copy stays unread** (read state is per user); other users' `GET`/`PATCH`/`DELETE` on that id → 404 and `POST …/read` → 405.

**Observations (not failures):**
1. `PUT /api/notifications/{id}/read` returns **204 for another user's id** (PD, Affiliate, Client all got 204) but the item stayed unread. No effect on data, but a 403/404 would be cleaner and consistent with the GET/DELETE answers. Check whether a non-existent id also gives 204 (then no existence leak).
2. The bell badge did **not** update on a page that was already open (Engineer's tab); the item appeared when the panel was opened and the badge was right after a fresh login. Live refresh is open question Q12.
3. Message wording has no actor, reason or title (e.g. no "recalled by …" or drawing title) and does not follow the reference image's pattern (avatar, bold actor, snippet). Wording is on hold (Q11).
4. The recall dialog's "Notify authorised plant users and close this client-review request" is **ticked by default**. Not yet run with it cleared: does the in-app item to PE/PD still go out? (CD-N12-02.)
5. Personnel changes made on 2609-01 by the user the same day (PE assigned, Director set to KYLE CHAPS) produced **no bell item** for the Engineer or Kyle before this run. Per D18 these should alert (initial assignment, Director reassigned). Recorded as N3 **not built yet**; re-test with a deliberate change.

### Still to run (Controlled Drawings, in-app)
N9 client approves / rejects · N13 Record Decision Received Outside LiveAccess · N12 with "notify" cleared · N3 personnel change (needs approval to change 2609-01 personnel) · N10 (3-day reminder, needs a time shift) · N11 none at any age · the silent-action sweep (edit title, link, Change Route, new revision) · access control and stale-page cases.

### Run 2 — 2026-10-22: N9, N13, N12 variants, N3 personnel (project 2609-01, in-app only)

Scripts: `cd-notification-suite.spec.ts` (N9, N13 negatives, N12 notify cleared, hold negatives, bell checks), `cd-n13-followup.spec.ts` (N13 latency, Rejected, invalid form), `cd-n3-personnel.spec.ts` and `cd-n3-access.spec.ts` (personnel change alerts and API access). Matrix web-portal columns compared: **no difference found** for the rows tested.

| Case | Expected | Result |
|---|---|---|
| N9 client approves | PE + PD one item each; others none | **PASS** — "2609-01-GA40-R00 was approved by the client." (type `ControlledDrawingClientResponded`) |
| N9 client rejects (reason) | same | **PASS** — "…GA41-R00 was rejected by the client." |
| N12 recall with "notify" cleared | observe | **OBSERVE** — PE and PD still get the item (alert does not depend on the tickbox) |
| N12 recall offered after approval / during hold | not offered, nothing sent | **PASS** / **PASS** |
| Reverse Approval in the hold, release/override, create, upload, view | no item for anyone | **PASS** |
| N13 Approved recorded outside LiveAccess | PE + PD one item each | **PASS** (run 1: "External decision recorded for 2609-01-GA42-R00: approved.", created at the moment of recording) |
| N13 Rejected (Meeting, no file, reason ticked) | same | **PASS** — visible after **7 s** |
| N13 invalid form (no representative, no date, no file) | blocked, nothing sent | **PASS** — "Client representative is required." / "Decision date is required." / "A decision record file is required for this channel." |
| Bell for PE and PD: newest first, count = unread, drawing reference, click-through, badge −1, per-user read state | as stated | **PASS** (all) |
| Super Admin, Affiliate, Client, External | never get an item | **PASS** |
| N3 Director replaced / restored | outgoing (or incoming) Director + Engineer alerted; SA, Affiliate not | **PASS** — "You are no longer the Project Director on 2609-01…" / "You have been assigned as Project Director…"; Engineer: "The Project Director assignment … has changed. Reason: …" |
| N3 Engineer replaced / restored | outgoing (or incoming) Engineer + Director alerted | **PASS** |
| N3 second Engineer added / removed | observe | **OBSERVE** — only the Director is alerted; the existing Engineer is not |
| Same person as Engineer and Director | observe | **OBSERVE** — allowed (API accepts `projectDirectorId` = an Engineer id); that person gets **one combined item**, not two |
| N3 empty reason | blocked | **PASS** — "A reason for the change is required." |
| N3 remove the only Engineer | blocked | **PASS** — "At least one Project Engineer is required." |
| N3 save with no change | no alert | **PASS** — Save Personnel stays disabled |
| `PUT /api/projects/{id}/personnel` by Engineer, Director, Affiliate, Client, External | 403, nothing changes | **PASS** (403 each, personnel unchanged); anonymous → 401 |
| Client with REVOKED access opens a notification link | no drawing data | **PASS** — "You don't have access to this drawing" |
| External opens a notification link | observe | **OBSERVE** (ROL-07) — sees TPS-internal approval details |

**Correction:** the earlier note that personnel changes "produced no alert" was wrong. The personnel-change alert (N3) is built and meets the client rule D18.

**API:** `PUT /api/projects/{id}/personnel` body `{projectEngineerIds:[…], projectDirectorId:<id|null>, reason:"…"}`; item type `ProjectPersonnelChanged`; message includes the reason.

**New observation:** `GET /api/projects/{id}/personnel` returns 200 with names **and emails** of the Engineer and Director to **every** role, including a Client whose access is **REVOKED** (UAT NAMETEST at the time). Compare BUG-151-05 (project readable without access). Question for dev: should a user without project access read it?

### Still to run
Lifecycle (suspend / disable / reactivate the assigned Director or Engineer, no active Engineer): waiting for the user's OK to suspend Kyle and VOLVO USER'S temporarily. N10 and N11: need a clock shift or manual trigger from dev.

### Found by the tester (2026-10-23), compared with the existing findings

| Tester finding | Existing finding | Decision |
|---|---|---|
| The bell pop-up does not close on a click outside it or when moving to another module | UI-02 / NT-BELL-06, NT-BELL-13 | **Duplicate**, merged ("also found by you") |
| Badge says 3 but the panel shows one alert | none | **New** (UI-04), not reproduced: API/badge/list agreed in every run; Director had 11 unread, badge "9+", panel scrolls; asked the tester for steps |
| Alerts take time to appear | none | **New** (UI-05), not reproduced: list request 0.17–0.38 s, alerts on screen in 0.29–0.45 s (4 openings, Director) |

Also noticed: the panel asks for 10 alerts at a time (Director had 11 unread) and the bell now has a "Mark all read" link. Neither is tested yet.


---

## 12. Execution results — 2026-10-26 (headed Chromium, dev, project 2609-01)

Scope the user set: Profile → Notification Preferences (the Email / Web-alert switches), what the switch does to real alerts, alerts only for **active** TPS Engineers, API and security, edge cases, bell behaviour. Order run: functional → positive → negative → edge → API/security.
All shared accounts were put back as found: Super Admin Email **OFF** / Web ON (that is how it was found), every other account ON/ON, Kyle (Director) and Volvo (Engineer) Active, PE = VOLVO USER'S, PD = KYLE CHAPS, Demo Engineer still suspended (as found).

### 12.1 Scripts and totals

| Script | Tests | Pass | Fail | Notes |
|---|---|---|---|---|
| `notification-preferences-ui.spec.ts` (Profile UI, NT-PREF-01…29) | 31 | 27 | 4 | fails = NT-PREF-23, 29, 27/Client Admin, 27/External (real defects) |
| `notification-preferences-api.spec.ts` (NT-PAPI / NT-PSEC / NT-PEDGE / NT-PN10) | 40 | 39 | 1 | fail = NT-PN10-01 (Super Admin holds N10 reminders). NT-PEDGE-03 timed out once in a 30-request burst, passed on re-run (slowest 1.4 s) |
| `notification-toggle-effect.spec.ts` (TE-01…08) | 8 | 8 | 0 | |
| `notification-lifecycle.spec.ts` (LC-01, suspended PD, suspended PE) | 7 | 5 | 2 | fails = LC-pd-03, LC-engineer-03 (alerts created while suspended) |
| `notification-bell-behaviour.spec.ts` (BH-01…13) | 13 | 13 | 0 | BH-10b records Escape still not closing (known F-1) |
| Existing `notification-bell-ui` / `notification-api` / `matrix-contract` | 83 | 75 + 1 expected-fail | 0 | NT-BELL-06 and NT-BELL-13 known-gap markers removed (fixed); NT-BELL-03 made data-aware |

### 12.2 What the Web switch does (the user's question)

| Case | Result |
|---|---|
| TE-01 both ON, event | **PASS** — alert created, unread +1, badge +1, listed in panel (PD and PE) |
| TE-02 Web **OFF** for the PD, event | **PASS against "OFF = not shown"** — **no alert is created** (list +0, unread +0, not in panel); the PE (ON) still gets it |
| TE-03 Web back ON | alerts resume; **the alert raised while OFF never appears** (no back-fill): 20 → 21 items |
| TE-04 Email OFF, Web ON | bell alert arrives — switches are independent |
| TE-05 Email ON / Web OFF; both OFF | no alert created in either case |
| TE-06 Web OFF for the PE only | PE gets nothing, PD (ON) still gets it |
| TE-07 OFF survives logout/login | **PASS** |
| NT-PAPI-08/09 | Web OFF does **not** hide or delete existing items (list and unread-count identical ON vs OFF) — suppression happens when the alert is created |

> **Decision D4 (2026-10-22) is contradicted by the build:** D4 said "OFF = silent, item still listed, badge counts it". The deployed behaviour is "OFF = the alert is **not created at all**", which matches the user's statement of 2026-10-26 ("on shows the notification and vice versa"). Needs the client's confirmation that "lost while OFF, never back-filled" is intended (new question Q24).
> Email delivery for the Email switch is **not verified** (no inbox, D6) — manual.

### 12.3 Suspended / disabled engineers

> **Re-read against the client's answers of 2026-11-02 (§2.1, D21–D24):** the two FAIL rows below (alerts created while suspended) are now **confirmed defects of the rule**, and F-9 was retested fixed on 2026-10-29. **Not yet run:** the "Suspended" indicator on the project, "suspension of the only active PE is refused" (D23 — the existing lifecycle script suspends Volvo, the only PE on 2609-01, and must be reworked first), and the second-PE alert (D25).

| Case | Result |
|---|---|
| "Disabled" state for a TPS user | **does not exist** — TPS Users tab has Active / Invitation Pending / Suspended; Profile offers Suspend Account / Reactivate Account only |
| LC-01 assign a suspended user, a TPS Affiliate or an unknown id as Director/Engineer | **PASS** — 400 "Project Personnel must be Active TPS users with the TPS Engineer or TPS Super Admin Access Profile", personnel unchanged |
| Suspend (reason required): old session | **PASS** — unread-count, GET and PUT preferences all 401 straight away; login shows "User account is inactive" |
| Event while the Director is suspended | **FAIL** — an alert "You are no longer the Project Director…" **was created for the suspended Director** and was visible after reactivation |
| Events while the Engineer is suspended | **FAIL** — 2 alerts created for the suspended Engineer, visible after reactivation |
| Active recipient during the same events | **PASS** — still alerted |
| After reactivation | **PASS** — switches kept, new alerts arrive again |
| Setting a *suspended* user as Director | rejected (400) |

### 12.4 Findings (new, not yet logged in PMS — an assignee is needed first)

| ID | Severity | Finding | Test |
|---|---|---|---|
| F-8 | **High** | The 3-day client-response reminder (N10, type `ControlledDrawingResponseReminder`) is delivered to the **Super Admin** who is not Engineer/Director of 2609-01 (3 items: GA46, GA43, EL03). Client rule D1 / R3 say the Super Admin must not get it. This was the bell in the user's screenshot (answers Q22). | NT-PN10-01 |
| F-9 | **High** | Alerts are created (and kept) for **suspended** TPS Engineers (Director and Engineer cases above). Rule: only active TPS Engineers. | LC-pd-03, LC-engineer-03 |
| F-10 | Medium | Client Admin and External users with no mobile number **cannot save notification preferences** in the UI: Save Changes validates the whole profile ("Mobile number is required."). The API accepts the change (204). | NT-PREF-27 |
| F-11 | Medium | Profile **does not re-read preferences** when revisited (0 GET requests). A stale value is shown, and the next Save silently writes it back (lost update). | NT-PREF-29, 24 |
| F-12 | Medium | The bell panel lists only the **newest 10** alerts. Scrolling goes through those 10 only; there is no "load more" and no "View all notifications". A user with 37 alerts cannot reach 27 of them; the badge counts them and Mark all read clears them unseen. | BH-06b, evidence F12 |
| F-13 | Low | While the preferences are loading (fresh session) the switches are disabled but **display the default ON/ON** instead of the saved values (e.g. saved Email OFF); Save Changes is enabled but sends nothing (verified: no PUT, server unchanged). The earlier "switch usable while loading" result (NT-PREF-23) came from a cached revisit and is the same root cause as F-11. | NT-PREF-23, evidence F13 |
| F-14 | Low | Wording: success message is "Profile updated successfully." for a preference-only change; failure says "Profile saved, but your notification preferences could not be saved." Cancel leaves the page (goes to the Dashboard) instead of resetting the form. | NT-PREF-12/20/10a |
| F-15 | Low | `PUT /api/notifications/{id}/read` returns 204 for **another user's** id and for non-existent ids (0, −1, 999999999) — consistent (no existence oracle) but misleading; `abc` and a GUID give 404. | BH-08 |
| F-16 | Low | `PUT /api/notifications/preferences` accepts an empty object, unknown field names and a 2 MB payload with 204 (silent no-op / no size cap); a partial payload updates only the field sent; duplicate JSON keys and case-variant names are accepted. | NT-PAPI-11/13/14 |
| F-17 | Low | Validation errors expose framework detail (`System.Boolean`, JSON line/byte position, `traceId`). | NT-PAPI-10b |
| ~~F-18~~ | — | **RETRACTED 2026-10-26.** Clicking a personnel alert opens the Edit Project page of 2609-01 (the URL path is `/projects`, the page is the right one). Verified on the evidence screenshot; it was a wrong first reading. | BH-07b |
| F-4 | Info | CORS `*`, no `Cache-Control` on the preferences GET, no HSTS / nosniff. Plain HTTP redirects (301). | NT-PSEC-07/08 |
| F-1 | Low | Escape still does not close the panel. **F-2 (outside click) and F-3 (navigation) are FIXED.** | NT-BELL-05/06/13, BH-10 |

Positives worth keeping on record: all malformed or invalid values (strings, numbers, null, arrays, objects, wrong content types, truncated JSON, SQL/script strings) are rejected with 400/415 and change nothing; 12 forms of broken credentials all give 401; mass assignment (`userId`, `role`, `isAdmin`) and IDOR attempts (query/path) have no effect; POST/PATCH/DELETE give 405; 20 parallel conflicting PUTs end in one complete pair; preferences are per user; the badge, API count and list agree; read state is per user; Mark all read (`PUT /api/notifications/read-all`) clears items beyond the first page and keeps them listed; reading is idempotent and concurrent reads count once.

### 12.5 Not verified / still open

- Email behaviour of the Email switch (no inbox): manual rows NT-MUTE-08…13.
- Events other than N3 under Web OFF (N9/N12/N13 need the 5-minute drawing flow); N10 timing (dev clock).
- N2 / N14 (Super Admin alerts): cannot be triggered without a bounce / failure.
- Super Admin assigned as PE/PD (NT-SA-02/03), Client Admin as approver (NT-CA-02), "Disabled" account (not available).
- Open questions Q19–Q23 stand (Q22 is answered by F-8); **new Q24**: is "alert lost while Web is OFF, never back-filled" the intended rule (it replaces D4)?


### 12.6 Manual findings from the tester (2026-10-26), checked against the report

Five issues came from manual testing (Lightshot screenshots). Each was compared with §12.4 and reproduced with a frame recorder (`zz-evidence-manual.spec.ts`).

| # | Tester finding | Verdict | Where recorded |
|---|---|---|---|
| 1 | Toggle "wiggles" once at login when preferences are disabled | **Confirmed.** Switches show ON and dimmed for ~0.4 s, then the knobs slide to the saved OFF in ~135 ms. Same root cause as F-13, which is now extended | F-13 |
| 2 | Inconsistent UI of the Notification Preferences box | **Confirmed.** Blue border (rgb 191,219,254), ring shadow and 12 px bottom padding versus grey border, no shadow, 24 px on the sibling cards | **F-19** (Low) |
| 3 | Toggles blink when Save Changes is pressed | **Confirmed.** Switches and buttons dim during "Saving…" (~0.5 s), then the card jumps 16 px down (switch top 644 → 660 px) | **F-20** (Low) |
| 4 | Notification panel loads even with only 3 alerts | **Confirmed as a UX issue.** "Loading…" for 250–600 ms on dev; two requests (unread-count + list) on every open | **F-21** (Low) |
| 5 | Panel not closed on outside click or when changing module | **Not reproduced.** 12 sidebar modules, 7 outside-click spots and 3 slow-page cases all closed the panel. The tester's screenshot (12:48 PM) predates the first retest by about an hour, so a fix may have been deployed in between. Kept as an "Unconfirmed" item | **F-22** |

The "F-2 and F-3 fixed" verdict in §12.4 is therefore conditional: it holds for every case retested, but one manual report disagrees. Ask the tester to repeat the steps on the current build and record browser, window size and whether the page behind was still loading.

---

### 12.7 Read-only verification of the client answers — 2026-11-02 (script `zz-verify-answers-readonly.spec.ts`)

**Constraint set by the user:** given `.env` logins only; **no suspending, no personnel saves, no project creation, no changes to users or projects.** Result: 5 tests passed; the only non-GET request was the sign-in `POST /api/auth/login` (nothing written). The Edit Personnel form was opened and a reason typed but **never saved**; the Create Project wizard was opened and **never submitted**. Pending-dev cases (§2.1) were **not** run.

| Answer / rule | Status | Evidence |
|---|---|---|
| 1 / D20 same user in both roles | **PARTLY VERIFIED** | Director picker offers the Engineer (PASS). Earlier run (22 Oct): same person → **one** combined bell item. Recall with one user in both roles **not re-run** (needs a personnel change). No existing project has one user in both roles |
| 2 / D21 suspended assignee | **NOT TESTED** (needs a suspension) | "Suspended" indicator cannot be seen: the only suspended TPS user (DEMO ENGINEER) is not assigned to any project. History: alerts created for suspended users were F-9, retested **fixed** 29 Oct |
| 3 / D22 no Disable | **VERIFIED** | TPS status filter = All / Active / Invitation Pending / Suspended; no Disabled. (Other docs still say Disabled — Q34) |
| 4–5 / D23–D24 block suspending the only active PE | **NOT TESTED** (needs a suspension) | Last evidence 26 Oct and 29 Oct: Volvo (only PE of 2609-01) was suspended successfully → **block not built then**. **Data conflict found:** 8 projects have **no Engineer at all** today — 2603-01 … 2603-08 (legacy; D19 says out of scope, but D24 says every project must have one → Q27) |
| 6 / D25 reason-only save | **VERIFIED (UI)** | Save Personnel is **disabled** with nothing changed **and** with only a reason typed. "No alert / no audit" not re-proven (needs a save); 22 Oct run: no alert |
| 6 / D25 second PE alerts every active PE | **NOT TESTED — pending dev** | 22 Oct: only the Director was alerted |
| 7 / D26 alerts at project creation | **VERIFIED later 2026-11-02 — see §12.9** | Create Project step 1 shows Project Engineer (required mark) and Project Director. Needs approval (Q39) |
| D14 picker | **VERIFIED** | Director picker lists only TPS Engineer / TPS Super Admin; no suspended user |
| Role isolation of personnel alerts | **VERIFIED (data)** | `ProjectPersonnelChanged` items: Kyle (PD) 36, Volvo (PE) 34; Super Admin, Affiliate, Client Admin, External, EPC, Installation **0** |
| F-8 still visible | **OBSERVED** | Super Admin bell still holds 3 `ControlledDrawingResponseReminder` items (old, 2609-01) |

**Overall status:** 3 answers verified (3, 6-UI, D14) · 1 partly (1) · 4 **cannot be proven without suspending or editing** (2, 4/5, 6-alerts, 7) — they stay pending dev and need your approval to run. New finding: 8 projects without an Engineer (2603-01…08).

---

### 12.8 Execution of the D20–D26 cases — 2026-11-02 (user approved changes, with revert to the active positions)

Scripts: `notification-d20-d26.spec.ts` (personnel + suspension), `zz-recall-state.spec.ts` + `cd-n12-recall.spec.ts` (recall with the tickbox **unticked**, so no plant-user email), `zz-restore-volvo.spec.ts` (repair, see below). Given `.env` logins only; project 2609-01; Email Notifications set OFF for Volvo and Kyle during the run and back to ON/ON afterwards; **no email fired, no project created**.

**Dev has built D23, D24 and D25** since the earlier checks (the "pending dev" labels in the case rows are now answered below).

| Case | Result | Evidence |
|---|---|---|
| NT-N3-23/27 reason-only, same people (API) | **PASS** | PUT → 200, **no alert for anyone** |
| NT-N3-21 / LIFE-01 / D20 same user PE+PD | **PASS** | PUT PE=Volvo PD=Volvo → 200 (allowed); Volvo got **exactly 1** alert (not 2), Kyle (outgoing PD) 1, nobody else. The single alert text names the new Director role only — "may name both roles" (Q32) not observed |
| NT-N3-13 add a second PE | **PASS (D25 now built)** | Existing PE Volvo **1 alert**; the **Director also got 1** (answers Q25: PD is alerted) |
| NT-N3-26 remove one of two PEs | **OBSERVE** | Remaining PE Volvo 1, Director Kyle 1 |
| NT-N3-29 replace one PE of two (incoming Kyle is also PD) | **PASS** | Outgoing Volvo 1; Kyle **1 consolidated** alert (PE+PD) |
| NT-N3-28 Super Admin assigns **self** as PE | **OBSERVE** | The acting Super Admin **did get an "assigned" alert** (actor is alerted; client to settle Q36) |
| NT-N3-08/20 remove the last PE | **PASS** | 400 "At least one Project Engineer is required."; no alert, personnel unchanged |
| NT-N3-30 remove the only **active** PE (keep suspended PE) | **PASS (D24 built)** | 400 "At least one active Project Engineer is required." |
| NT-LIFE-20/17 suspend PD + one of two PEs (other PE active) | **PASS** | Allowed, Kyle suspended |
| NT-ROLE-12 / LIFE-14 suspended user | **PASS** | Old session → 401; sign-in refused "User account is inactive" |
| NT-LIFE-04/17 assignment stays | **PASS** | Personnel still lists Kyle as PE **and** PD while suspended (my first verdict "FAIL" was only the ID order PE=[K,V], not a defect) |
| **D21 "Suspended" indicator** | **PARTLY — wording differs** | Edit Project shows **"INACTIVE"** next to the suspended person, not "Suspended" (the project overview does not list personnel, so there is no second place to check). Client wording and place → Q28 |
| D14 pickers with a suspended assignee | **OBSERVE** | Director picker still offers Kyle (current PD); add-PE picker does not |
| NT-LIFE-11/05 events while PD suspended | **PASS** | Active PE Volvo got the alerts; suspended Kyle unreadable |
| NT-LIFE-12 replace suspended PD by active Volvo | **OBSERVE** | Allowed (200) |
| NT-LIFE-09/21 suspend the only active PE (Kyle suspended) | **PASS (D23 built)** | 400 "This user is the only active Project Engineer assigned to the following projects: 2609-01 — SG_INSURE'S_AUTOMATION. Assign another active Project Engineer to each project before suspending…" — **matches the client text** |
| NT-LIFE-08 / LIFE-23 only PE (also when same person is PD) | **PASS** | Same 400 message, user stays Active |
| NT-LIFE-06 reactivate + resume | **PASS** | Kyle active again, assignment kept, new event reaches him; alerts raised while he was suspended **not back-filled** (his bell held only the item created before suspension) |
| **NT-LIFE-24 race — suspend both PEs at the same moment** | **PASS (one blocked)** | One request 204, the other **400** — project is never left with no active PE |
| NT-LIFE-26 other roles suspend/update a user | **PASS** | Engineer, Director, Affiliate, Client Admin, External, EPC → **403** each (no-change payload on the already-suspended Demo Engineer; Demo unchanged) |
| NT-LIFE-16 / ROLE-04/07/08 other roles change personnel | **PASS** | 403 each; personnel unchanged |
| NT-ROLE isolation | **PASS** | In every event above Affiliate, Client Admin, External and EPC bells got **0** new items |

**Incident I caused (repaired, reported for the record):** the race test replayed the UI's suspend call against Volvo's user id. That call is a **full-profile update** (`PUT /api/users/{id}` carrying name, email, mobile, tier…), so it **overwrote Volvo's record (id 10787) with Kyle's name, email and mobile and suspended it**. The user's Audit tab showed it ("Full Name: VOLVO USER'S → KYLE CHAPS; Email: ashish@… → somveergurjar…"). Repaired the same day with `zz-restore-volvo.spec.ts` (name, first/last name, email from `.env`, mobile read earlier that day, Tier3 / not expert like every TPS Engineer); verified: Volvo active, name/email/mobile back, both users sign in, personnel = PE Volvo / PD Kyle, preferences ON/ON. Not verifiable from the audit: Volvo's original tier and expert flag (inferred from every other TPS Engineer being Tier3 / not expert). The spec now builds the suspend body from the target's own record, and a rule is saved in memory.

**Not run:** NT-N3-11/24/25 (project creation — cannot be reverted, Q39), NT-LIFE-25 (needs another project), NT-LIFE-27 (would suspend the test Super Admin's own login), NT-LIFE-18/28 and EM-1/EM-2 (no readable mailbox — NOT VERIFIABLE), NT-LIFE-03 (N9/N13 same-user flows — heavy client flows, not run), NT-LIFE-13 (TPS expiry — no control found, Q35).

**Recall runs (N12, tickbox unticked — confirmed on the dialog screenshot, so no plant-user email; two throw-away drawings 2609-01-GA86 and GA87 now sit in RECALLED state; client access granted for the flow and revoked again):**

| Case | Result | Evidence |
|---|---|---|
| NT-LIFE-02 / D20 recall with **one person as PE and PD** | **PASS** | Volvo's unread 65 → 66 (**+1**) and his bell shows one "2609-01-GA86-R00 was recalled from client review." — one alert, not two. Kyle (active, **not assigned**) +0; Super Admin, Affiliate, Client, External +0 |
| NT-LIFE-05 / 11 recall while the **Director is suspended** (Kyle = PD and second PE, Volvo active) | **PASS** | Volvo +1 ("GA87-R00 was recalled…"); suspended Kyle created **0** items for the recall — after reactivation his bell held **no item created since before the suspension** (no creation while suspended, no back-fill, D21). Others +0 |
| NT-ROLE-06 unassigned TPS Engineer (Kyle in run 1) | **PASS** | Nothing for the recall |
| NT-LIFE-19 recall recorded in project activity while PD suspended | **PASS (partly)** | Drawing shows RECALLED FROM CLIENT REVIEW / DRAWING RECALLED in Approval History; which screen the client calls "project activity" is still Q33 |

**New findings from this run**

| ID | Severity | Finding |
|---|---|---|
| F-23 | Low | **D21 indicator wording:** Edit Project shows **"INACTIVE"** next to the suspended person (and "(Inactive)" in the Director picker), not "Suspended" (screenshot `d21_indicator.png`). CORRECTION 2026-11-02: an earlier version of this row also said the project Details page shows nothing — personnel are shown only on Edit Project, the project overview never lists them, so that part was wrong. Q28 |
| F-24 | Info | When a Super Admin assigns **themselves** as Engineer they **receive** the "assigned" alert (actor alerted) — conflicts with NT-SA-07 "actor gets none"; client to decide (Q36) |
| F-25 | Info | The single alert for a person who is both PE and PD names only the **new** role in its first sentence (Q32 "may name both roles") |
| T-1 | Test tooling | `cd-n12-recall.spec.ts` diff used `i.id`, but items carry `notificationId`; its "newItems" counters are unreliable — use the unread counters / bell text (this run did). Baseline step crashed on an empty snapshot and was fixed |

**Final state (verified after the run):** Kyle ACTIVE and Director, Volvo ACTIVE and the only Engineer (`PE=[10787] PD=10877`), both preferences Email ON / Web ON (as found), client UAT NAMETEST access REVOKED (as found), Demo Engineer still suspended (as found), Super Admin untouched. Created and left behind: 2 recalled test drawings (GA86, GA87) and many "NTF D20-26" personnel-change entries in the audit/bells of Kyle and Volvo.

### 12.9 Answer 7 executed — project creation (2026-11-02, user approved: "create project as SG_insure_automation_2")

Script `notification-d26-create-project.spec.ts`. New project **2611-01 "SG_INSURE_AUTOMATION_2"** (project id 44; the name field and the saved name are upper-cased), Plant Owner ROGGER CLIFF, stage In Execution, Engineer VOLVO USER'S, Director KYLE CHAPS, no externals, **no client user access** (step 3 lists three ROGGER CLIFF client users, all NOT GRANTED; not needed for the alerts, so not granted). The final wizard button is **"Save Project"**. Email OFF for Volvo and Kyle during the run, restored to ON afterwards.

| Case | Result | Evidence |
|---|---|---|
| NT-N3-22 Continue with no Engineer | **PASS** | Wizard stays on step 1 (no project created) |
| NT-N3-11 create with Engineer + Director | **PASS** | 1 new project; personnel read back PE = Volvo, PD = Kyle |
| D26 Engineer alert | **PASS** | Volvo: exactly 1 new alert, seen **2.7 s** after clicking Save Project — "You have been assigned as Project Engineer on 2611-01 — SG_INSURE_AUTOMATION_2." |
| D26 Director alert | **PASS** | Kyle: exactly 1 new alert, seen **2.8 s** after — "You have been assigned as Project Director on 2611-01 — SG_INSURE_AUTOMATION_2." |
| Role isolation | **PASS** | Creating Super Admin (not assigned), Affiliate, Client Admin, External, EPC: nothing |
| NT-N3-24 / 25 | **NOT RUN** | each needs another new project (cannot be deleted); the same-person rule is covered on personnel changes (answer 1) |

Left behind: project 2611-01 (no delete exists). Note a first attempt stopped at the final click (wrong button name in the script) before anything was created; no project was left by it.


> **zz probe scripts (moved here 24 Nov 2026):** see [ZZ_SCRIPTS_MOVED.md](ZZ_SCRIPTS_MOVED.md) for what each one covers and its re-run command.
