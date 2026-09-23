# Access Management — Operating Rules v2.0 & Staging UAT Checklist v2.0 — Reference

Source docs (from Julin/client, 2026-09-22):
- `LiveAccess_Access_Management_Operating_Rules_v2_0.docx` — the spec (governs behavior)
- `LiveAccess_Access_Management_Staging_UAT_Checklist_v2_0.docx` — 292 test cases derived from the spec, **not yet executed** (every P/F/N/A/B box is blank, cover page states "assumes no case has passed")

**This file only compiles/indexes both documents' points for reference — no testing was performed to produce this file.**

---

## ⚠️ We already have related work — do not start from zero

| Existing file | What it covers | Relationship to the new docs |
|---|---|---|
| `tests/access_management_module/Access_Management_Code_Level_Gap_Verification.md` | **GAP-01 to GAP-09**, a code-level gap audit already cross-referenced against this exact Operating Rules v2.0 + Staging UAT Checklist v2.0 (same filenames cited in its header). Maps each gap to specific new Test IDs (e.g. GAP-02 → IDN-05, IDN-06, PLN-02). | **Direct overlap — read this first.** It already flags e.g. self-registration defaulting to Tier1 instead of Tier2 (contradicts the new T2-by-default rule), no safeguard against disabling the last Super Admin, Document Access Matrix using different field names than literal T1/T2/T3, no reachable Web registration UI found on `dev.liveaccess.ai` at all. Several items are marked "Blocked" or "Inconclusive" — still open. |
| `user-stories/User_Management_Module_TestCases.md` | 88 `TC_AM_` cases, built from an **older** `TPS_Access_Management_UI_Concept.pdf` (Rev 28, July 2026) | **Same module, older/conflicting model.** Its live findings recorded new accounts defaulting to "Invitation Pending" status — this directly conflicts with the new Operating Rules v2.0 rule that registration = Active T2 immediately, no invitation/approval gate. Also documents a missing "Access Renewals" sidebar entry and missing "Requests" tab, matching GAP-08 above. **Needs reconciliation, not reuse as-is.** |
| `user-stories/Access_Renewals_Module_TestCases.md` | Covers only the renewal-request slice (equivalent to new Section 10, REN-01–REN-19), from the same older Rev 28 deck | Narrower scope, same staleness concern as above. |
| `user-stories/Access_Management_Module_ClientFeedback_Tracker.md` | Living log of client Q&A on this module | Still relevant as background; doesn't cover this new checklist's scope. |

**Bottom line:** parts of this new 292-case checklist are already partially investigated (esp. the 9 code-level gaps). The rest — especially Sections 2, 6–9, 11, 13–15 — has no prior coverage at all under this new rules model.

---

## Part 1 — Operating Rules v2.0: all numbered points, condensed

### 2. Non-negotiable principles (1–11)
1. Access belongs to named people — org relationship ≠ access for everyone in it.
2. Eligibility ≠ access — org-project link only makes users selectable; still need a named grant.
3. Account status and org status are separate — Active account + Inactive org = blocked, shown as "Blocked — Organisation Inactive".
4. One shared project-access record per user per project across all entry routes — no duplicates.
5. Check each access type separately — search/AI use, source identification, open/download are independent checks.
6. Never expose another client's project info to a Plant Owner — client confidentiality overrides T1/T2/T3 and tags.
7. Plant Owner access (both profiles) has no expiry — only revocation/suspension/org-inactive blocks it.
8. User Tier ≠ Visibility — Tier is account-level (Global Search/support), Visibility is per document-revision (T1/T2/T3).
9. Drawing approval authority is separate from view access.
10. Security changes (suspend/disable/grant/revoke/profile/role/renewal) must record actor, timestamp, reason.
11. Historical records (users, grants, renewals, events) are never deleted.
- Registration required for all features — no Guest Search.
- Registration = platform access only, not project access. No invite/org/email-verification/Super Admin approval gate.
- Organisation directory must never be exposed during registration.
- Storing a document in Master Documents library ≠ granting access to it.

### 3. Canonical access evaluation (12–18)
12. Active accounts sign in; Suspended/Disabled cannot. Inactive mapped org blocks all its users even if account/grants are Active.
13. TPS Super Admin/Engineer get global project scope, not grant-dependent.
14. Automatic T2 ≠ document access. Plant Owner/External/Affiliate need an effective project grant for open/download.
15. Plant Owner/External/Affiliate need an Active grant to the requested project.
16. Document Access Matrix: X = eligible, blank = no default access. X ≠ grant, ≠ release.
17. Visibility: Master Doc revisions may be T1/T2/T3; Project-uploaded revisions T2/T3 only. T3 never available to Plant Owner/External/Nominee/Affiliate.
18. Approval/admin/edit actions each need their own separate permission even if content is visible.

### 4. Controlled terms & records
Key terms: Organisation Group, Organisation Role, Access Profile, User Tier, Project Grant, Document Access Matrix, Master Document, Project-linked Master Document, Project-uploaded Document, Submitted Company Name, Registered General User, Project Access Invitation, Project Access Verification, Visibility, Drawing Approval Authority.

### 4.1 Organisation groups & access basis
19. TPS Nominee is an External organisation role (not an internal TPS Access Profile — those are Super Admin/Engineer/Affiliate only).
- Table: Registered General User (no scope) / Plant Owner (individually granted) / External incl. TPS Nominee (individually granted) / TPS Super Admin (global) / TPS Engineer (global) / TPS Affiliate (individually granted).

### 5. Roles and action authority
Action matrix (Super Admin / Engineer / Plant Owner-External-Affiliate):
- Create/change orgs & fixed roles: Y/N/N
- Suspend/reactivate/disable accounts: Y/N/N
- Send invitations, verify users, map orgs: Y/N/N
- Change TPS Access Profile: Y/N/N
- Create/edit Project Details: Y/N/N
- Link/unlink External orgs: Y/N/N
- Grant/edit/revoke eligible user access: Y / Y (already-eligible only) / N
- Approve/reject renewals & exceptions: Y/N/N
- Assign Drawing Approval Authority: Y/N/N
- Administer Master Data: Y / View-only / N
- View main Audit Log: Y/Y/N
- **Engineer boundary**: can grant/edit/revoke for already-eligible/linked users post-verification only; cannot verify, map orgs, edit Project Details, add/remove Externals, or assign Drawing Approval Authority.

### 5.1 TPS global accounts (20–24)
20. Manage Account stays available for Engineer/Super Admin (identity/contact/password/profile).
21. No project-grant-style controls shown for global users.
22. Only Super Admin changes TPS Access Profile (Affiliate/Engineer/Super Admin editable); requires confirmation + reason + audit.
23. Last Active Super Admin can't be downgraded/suspended/disabled until another exists.
24. New TPS profile applies immediately; prior grants/history retained but don't determine new global access; downgrade to Affiliate removes global scope immediately with no auto-reactivated grants; profile change never unblocks an inactive account.

### 6. Organisation management
**6.1 Plant Owner orgs (25–27)**: org must exist before Verification/grant; one accountable owner per project; Inactive is org-status-only term (users use Active/Suspended/Disabled).
**6.2 External orgs (28–31)**: one role per org inherited by all its users; role locked once used (needs controlled migration to change); only Super Admin links/unlinks orgs from projects — removal blocked if Active/Scheduled grants exist until resolved; Inactive org blocks all its mapped users, records untouched.
**6.3 TPS Nominee (32–34)**: External role tied to locked "TPS Trusted Partner Network" record; every nominee needs individual grant, never gets T3; follows same duration/closure/renewal/revocation rules as other External grants; mixed lists use "Access Profile / Role" column heading.

### 7. Account lifecycle & identity (35–41)
Account Status table: Active (login OK, evaluated normally) / Suspended (no login, grants preserved) / Disabled (no login, retained as history).
35. Registration = Active T2 immediately, no controlled org mapping/grant/verification gate.
36. Login email unique + read-only, can't be reused even on a Disabled account.
37. Returning person → Super Admin reactivates existing identity, doesn't duplicate; prior grants don't auto-reactivate.
38. Org/group transfer is out of scope this release — fields become read-only after Verification maps them; no duplicate-email workaround.
39. Registered identity data stays separate from controlled project data until Verification.
40. Suspension is temporary — reactivation restores only still-valid grants, doesn't extend expiry.
41. Disablement is explicit and permanent-offboarding; re-enable requires deliberate Super Admin review.

**7.1 Edit Account**: shows read-only T2 (non-global users) / derived read-only T3 (Engineer/Super Admin). No T1/trial/Tier Basis/Tier End Date in current release.

**7.2 Web/Mobile self-registration**: one shared flow/identity; org optional (free-text "Submitted Company Name" only, not a controlled org); directory never exposed; account Active T2 immediately, no verification gate; shows Account Status Active / User Tier T2 / Controlled Organisation Not Linked / Project Access 0 Projects; invitation+verification required only before first project grant; invitation is project-specific, can't be reused for another project.

### 8. Project eligibility & individual grants
**8.1 Eligibility sources (42–46)**: Plant Owner/External eligibility requires accepted invitation + passed Verification, on top of org being Active/linked; Affiliate always eligible but never auto-granted; Super Admin/Engineer excluded from all per-project grant lists (shown as "Global" instead); "Not Granted" is a display state, not a stored status.
**8.2 One shared project-grant record**: 4 entry routes (Organisation>Users>Manage Access, Users>Manage Access, Project>Users&Access, Plant Owners>Projects>Manage Project Access) all read/write the same grant.
47. Grant stores: profile/role, Original Start Date, every access period, Project Access Status, Drawing Approval Authority, immutable history. Renewal request is separate Pending object linked to it.
48–49. Same-person-same-project = one record across all routes; different projects/people = separate records.
50. Dates editable pre-save, future start = Scheduled; post-save read-only for Engineer, Super Admin can amend with reason+audit.
51. No backdating — access never starts before approval.
52. Engineer/Super Admin can change profile for eligible user; only Super Admin amends dates or Drawing Approval Authority; Project field always read-only.
53. Revoke = immediate, actor+reason recorded, doesn't touch account or other projects.

**8.3 Project Grant Status**: Scheduled (future start, no access) / Active (subject to checks) / Expired (renewal may apply) / Revoked (new decision needed). User-facing table: Scheduled=hidden from Projects list, Active=shown, Expiring=shown+Renew, Expired=removed from list+Renew, Revoked=removed from list+no action. Expired/Revoked stay visible in Profile>Project Access as history.

### 9. Duration, expiry, project closure (54–57)
Plant Owner: No expiry, continues after closure. External/TPS Nominee/Affiliate: 18 months default, adjustable End Date, Expired at closure (post-closure exception possible). TPS Engineer/Super Admin: global while active, unaffected by project closure.
54. End Date auto = Start + 18 months, adjustable before save, must be > Start Date.
55. Project closure → all current External/Nominee/Affiliate grants Expired; Plant Owner continues No expiry; Super Admin/Engineer keep global access.
56. Controlled post-closure extension — user requests, Super Admin approves/extends directly; project stays closed; only that user's access extends.
57. Expiry ends only that project grant — account, other grants, automatic T2 unaffected; expired-project content excluded from Global Search.

### 10. Renewal requests (58–67)
**10.1 User workflow**: Renew shown only for expiring/expired External/Nominee/Affiliate (not Plant Owner — no expiry); starts from Profile>Project Access; keeps existing scope, requests only new period; reason required; Pending doesn't restore access; only one Pending request per grant at a time.
**10.2 Requests tab columns**: Submitted, Project, Requested Start, Request Status, Decision, Action(View).
**10.3 TPS review (64–67)**: Access Renewals queue shows only actual submitted requests (not Expiring/Expired monitoring counts); Super Admin decides Start/End/note per project; End Date defaults 18 months from renewal Start, adjustable; approved period added to same relationship, history preserved; completed requests move to Renewal History (read-only).

### 11. Suspension, disablement, offboarding (68–75)
68. Suspend = temporary, ends sessions, preserves grants/dates.
69. Disable = permanent, blocks login/search/AI/all grants, history stays visible to TPS.
70. Inactive org blocks all its users everywhere (Web/Mobile/search/AI/downloads); shown as "Blocked — Organisation Inactive"; underlying records unchanged; login message: "Your organisation is inactive. Please contact your administrator."
- Impact review required before org inactivation (shows affected users/grants/projects/pending approvals); cancel = no change.
- Reactivation review required (restores only still-valid access; no date extension; no reset of Suspended/Disabled/Expired/Revoked).
71. No automatic customer notifications on internal suspend/disable actions.
72. Reason required for: suspend, reactivate, disable, org inactivate/reactivate, revoke, date amendment, TPS profile change, post-closure exception.

**11.1 Reinstatement (73–75)**: reactivating an account doesn't override Expired/Revoked grants, inactive org, or ended exception; time spent Suspended/Disabled doesn't extend grant dates; restoring former Engineer/Super Admin needs confirmation the profile is still appropriate.

### 12. Content levels, User Tiers, Global Search, AI
**12.1 Visibility classifications**: T1-Public (Master Docs only, usable in Global Search, source still needs project/global access), T2-Authorised Access (Master or project content; outside project = shared search if T2; inside project = full check chain), T3-TPS Internal (Super Admin/Engineer only).
76. "Visibility" is the field name — classifies a revision, doesn't itself grant access.
77. Every new ordinary document revision needs Visibility; Master=T1/T2/T3, Project-uploaded=T2/T3 only; unselected defaults to T3.
78. No approval step for ordinary documents (that's Controlled Drawings' separate workflow).
79. New revision required for content changes — never silently inherits prior Visibility.
80. Project-uploaded Documents restricted to T2/T3 — UI/API must reject T1.

**12.2 User Tier/search/AI enforcement**
81. Plant Owner/External/Affiliate can only list/preview/open/download docs through an authorised project grant — no direct Master Documents library browsing.
82. Every Active registered T2 user gets non-client-specific T1/T2 Master answers; project content added only by individual named grants; T3 follows TPS profile; unavailable Master source's identity/link omitted.
83. External document access needs matrix X for that role AND every other check; X ≠ blanket T2 access. Matrix applies by Organisation Role (not per-supplier). Commercial info excluded from External/EPC by default, separate from Plant Owner Commercial & Technical.
84. Answer/reference/file checks are all separate — same checks across all channels.
85. Never reveal an inaccessible document's title/ID/filename/URL/snippet/count/existence.
86. Another client's project info always excluded for a Plant Owner — even if mislabeled T1/T2, even after copying/tag removal/re-linking; same-client ungranted project also excluded.
87. Shared search path uses only permitted non-client-specific Master info — mixed content is ineligible for the shared path.
88. Permissions checked before info reaches AI (account/org/tier/profile/source/client/grant/matrix/visibility) — excluded info never influences the answer.
89. Source name/link shown only when project-authorised + all file checks pass; open/download re-checks fresh each time.
90. Account/profile/project/document changes apply immediately — no stale cached results/history/references.

### 13. Drawing Approval Authority (91–96)
91. Off by default — granting project access ≠ appointing an approver.
92. Only Super Admin assigns/removes it, per user per project.
93. Requires effective account + Active org + effective grant + drawing awaiting response; org inactivation blocks it immediately.
94. Non-authority users see approval info read-only, no Approve/Reject controls.
95. Changes apply immediately to pending approvals, audited with before/after.
96. UI label: "Can approve drawings for this project" or "Client Drawing Approver" — no ambiguous wording.

### 14. UI workflow & consistency (97–106)
97. Continue/Save&Continue only in the 3-step project creation wizard.
98. No duplicate Edit button inside Edit Project — Save Changes/Cancel only.
99. Tabs (not forced sequence) during project editing.
100. External link add/remove persist per-action, no page-level Continue.
101. User Access grant/edit/revoke are per-row actions; Edit Project Access form uses "Edit Project Access — [User Name]" heading + Save Changes button; Grant Project Access is new-grant only.
102. Engineer sees Project Details/Externals read-only; can grant/edit/revoke for existing eligible users; cannot create accounts or assign Drawing Approval Authority.
103–106. One canonical label/casing per status across all views; Title Case for stored labels; correct status family per entity type (orgs=Active/Inactive, accounts=Active/Suspended/Disabled, Obsolete=Equipment/Spares only); mixed lists use "Access Profile / Role" column, TPS Nominee shown as External role.

### 15. Audit & traceability (107–111)
107. All material events recorded: registration, verification, email-ownership confirmation, org mapping/creation/inactivation, invitations, activation, suspension, reactivation, disablement, profile changes, project links, grants, expiry, renewal, revocation, document classification/linkage, approval authority, access exceptions.
108. Each entry: event type, affected user/org/project, before/after values, effective dates, actor, timestamp, reason, originating route.
109. Same underlying event stream shown (filtered differently) through org/user/project views.
110. Main Audit Log restricted to TPS Engineer + Super Admin only.
111. Audit and completed renewal records are read-only, non-deletable.

### 16. Acceptance scenarios & boundaries
- 12 minimum acceptance scenario rows (org-link-only, org-removal-review, Plant-Owner-no-expiry, External-expiry, suspend/inactive-org, Engineer-read-only, renewal-Pending, no-authority-read-only, search-exclusion, no-grant-general-Q&A, mislabeled-T1-exclusion, TPS-Nominee-inherited-role, multi-project-search-scope, matrix-X-role-eligibility, commercial-info-EPC-denial, Master-Equipment-linkage, unlinked-Master-Doc, direct-project-upload, Web/Mobile-registration, optional-org-registration, unregistered-user-denial, first-grant-doesn't-change-T2, last-grant-revoked-T2-remains, External-grant-added, T2-no-grant, project-specific-invitation).
- **16.2 boundaries table** — Included now vs Not included (Guest access, selectable T1, User Tier trials/expiry, automated billing, HR/CRM auto-provisioning, self-service email change, org/group transfer UI, separate date-correction workflow, automatic status rewriting, supplier-specific matrix narrowing, auto-conversion of Project-uploaded→Master — all explicitly OUT of scope this release).
- **16.3 Registration current T2/future T1**: T1 (future, only for users with no Scheduled/Active grant, T1-only search, no chat/video) vs T2 (current default, T1+T2 search, chat/video) vs T3 (Engineer/Super Admin derived). A user with any Scheduled/Active grant must stay T2. After final grant ends, stays T2 until Super Admin deliberately downgrades.

### 17. Document precedence
Operating rules + later recorded decisions > UI examples. Controlled Drawings/Approvals rules govern drawing workflow overlap. **Known UI correction flagged in the doc itself**: any screen calculating a Technical Only Plant Owner expiry must be fixed to show "No expiry"; Renewal control must never appear for any Plant Owner grant.

### Appendix A — UI Conformance Checklist
Checks-per-workflow: Identity, Status, Eligibility, Visibility, Actions, Dates, History, Audit.
Test account combos: Super Admin, Engineer, Affiliate (with/without grant), Plant Owner ×2 profiles, External ×5 roles, approver/non-approver pair, Active/Suspended/Disabled, registrant before/after invitation/Verification.
12 core end-to-end test journeys (org-link-only, Plant-Owner-no-expiry, External-lifecycle, renewal, suspension-return, disable-duplicate-email, Engineer-boundary, TPS-profile-change, drawing-approval, Web/Mobile-registration, User-Tier-and-registration, search-and-AI-access).

---

## Part 2 — Staging UAT Checklist v2.0: all 292 test case IDs by section

| # | Section | ID range | Count | Focus |
|---|---|---|---|---|
| 1 | Test Run Setup & Acceptance Controls | SET-01 – SET-10 | 10 | Test data/environment/evidence prep |
| 2 | Organisation Records, Roles, Eligibility | ORG-01 – ORG-17 | 17 | Org create/role-lock/inactivate/link-unlink/reactivate |
| 3 | User Registration, Creation, Invitation, Identity | IDN-01 – IDN-31 | 31 | Web/Mobile registration parity, email uniqueness, invitation/verification flow, org-directory privacy |
| 4 | Account Status, Sessions, Offboarding | LIF-01 – LIF-14 | 14 | Suspend/disable/reactivate, org-inactive blocking, last-admin safeguard, concurrency |
| 5 | TPS Profiles, Global Scope, Admin Boundaries | TPS-01 – TPS-17 | 17 | Super Admin/Engineer/Affiliate scope, profile-change audit, last-admin lock |
| 6 | Project Setup & External-Org Linking | PRJ-01 – PRJ-14 | 14 | Create/edit-project UX, Engineer read-only boundary, External link/unlink |
| 7 | Eligibility Lists & One Shared User-Project Grant | GRT-01 – GRT-22 | 22 | Single-grant-across-routes proof, Scheduled/Active/Expired/Revoked lifecycle, date amendment |
| 8 | Plant Owner Access Profiles & No-Expiry Rule | OWN-01 – OWN-13 | 13 | Commercial&Technical / Technical Only, confirmed No-expiry rule |
| 9 | External/TPS Nominee/Affiliate Grant Duration | EXT-01 – EXT-19 | 19 | 18-month default, adjustable End Date, closure treatment, post-closure extension |
| 10 | Renewal Request & Decision Workflow | REN-01 – REN-19 | 19 | Submit/approve/reject renewal, Pending-doesn't-restore-access |
| 11 | Drawing Approval Authority & Action Permissions | DAP-01 – DAP-12 | 12 | Per-user/per-project approver flag, separate from view access |
| 12 | User Tiers, Document Sources, Global Search & AI | PLN-01 – PLN-14, SEC-01 – SEC-44 | 58 | T2-by-default registration, client isolation, Visibility, Master vs Project-uploaded docs (**largest, most security-critical section**) |
| 13 | Registers, UI Consistency, Shared History | UIA-01 – UIA-17 | 17 | Canonical wording/casing, one shared history across routes |
| 14 | Audit, Resilience, Concurrency, Data Integrity | RES-01 – RES-16 | 16 | Audit completeness, race conditions, idempotency, timezone |
| 15 | Final Reconciliation & Acceptance Gate | FIN-01 – FIN-13 | 13 | Cross-cutting reconciliation across all prior sections |
| 16 | Gap Log & Retest Control | — | — | Template only (blank) |
| 17 | Acceptance & Sign-off | — | — | Template only (blank, unsigned) |
| 18 | Open Decisions & Deferred Enhancements | OD-01 – OD-11 | 11 (not counted in 292) | Unresolved business decisions — flag to client, don't guess |

**Total executable test cases: 292** (10+17+31+14+17+14+22+13+19+19+12+58+17+16+13 = 292 ✓)

### Section 18 — Open Decisions still unresolved (need client answer before those cases can be marked Pass/Fail)
- OD-01: exact days-before-expiry for "Expiring" warning + Renew button
- OD-02: exact 18-month calendar rule for 29th–31st start dates + expiry-time boundary/timezone
- OD-04: additional evidence fields / max duration for post-closure extensions
- OD-05: controlled process for changing an in-use External org's role (org/group transfer is deferred)
- OD-06: whether/how a Disabled account can be re-enabled in UI
- OD-08: mandatory audit/download event list + retention period
- OD-09: whether no-expiry Plant Owner grants need periodic review reminders
- OD-10: Mobile parity timing if Web ships first
- OD-11: future T1 implementation details (not required for current pass/fail)

---

## Recommended next step

Don't execute all 292 blind — reconcile first:
1. Read `Access_Management_Code_Level_Gap_Verification.md` fully — it already covers 9 gaps mapped to ~20 of these Test IDs.
2. Decide whether `User_Management_Module_TestCases.md` (88 cases, older Rev 28 model) gets retired, rewritten, or kept as a separate historical record — it conflicts with the new registration/tier rules in several places (e.g. "Invitation Pending" default status).
3. Ask Julin the process questions already drafted in this conversation (who executes, what evidence format, deadline, which Open Decisions block which sections).
4. Only then start real execution against staging, section by section, logging into Section 16's Gap Log format.
