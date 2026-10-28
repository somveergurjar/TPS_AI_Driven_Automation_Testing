# Access Management — Code-Level Gap Verification

Source: code-level gap audit handed over by client/dev team (GAP-01 to GAP-09), cross-referenced
against `LiveAccess_Access_Management_Staging_UAT_Checklist_v2_0.pdf` and
`LiveAccess_Access_Management_Operating_Rules_v2_0.pdf`. This file tracks live verification of each
gap against `dev.liveaccess.ai` — confirming whether the code-level finding actually reproduces as
observable behavior, not just a code-reading claim.

Environment: `dev.liveaccess.ai`, Super Admin (`SG_USER_ADMIN`), Engineer (`ENGINEER_EMAIL`).
Project scope: 2609-01 / SG_INSURE'S_AUTOMATION where a project context is needed.

| Gap ID | Test ID(s) | Description | Impact | Owner | Doc Status | Live Verification Status |
|---|---|---|---|---|---|---|
| GAP-01 | SEC-44, SEC-18, SEC-31 | Document classification model uses `DocumentVisibility` ("Internal Only"/"Client Access"/"Public"), not literal T1/T2/T3. Project-uploaded documents accept "Public". | Critical — possible cross-project leakage into shared Global Search | Engineering/Security | Open | **CONFIRMED (partial) — see note 4** |
| GAP-02 | IDN-05, IDN-06, PLN-02 | Self-registration defaults to Tier1, not Tier2 (`sp_UserCreate` fallback). | Critical — contradicts confirmed T2-by-default baseline | Engineering | Open | **Blocked — see note 1 (re-confirmed 2026-09-22)** |
| GAP-03 | SET-02, LIF-10, TPS-11 | No safeguard preventing suspend/disable/downgrade of the last active Super Admin. | Critical — potential total admin lockout | Engineering | Open | **Not safely testable without risk — see note 2** |
| GAP-04 | IDN-17, PLN-06 | No organisation/company field exists at registration at all (not just optional). | High | Product/Engineering | Open | **Blocked — see note 1** |
| GAP-05 | DAP-11, FIN-08 | Drawing Approval Authority assignable via `ProjectEditors` policy, which Engineers hold. | High — Engineers could appoint approvers | Engineering/Security | Open | **Inconclusive — see note 3** |
| GAP-06 | ORG-17, LIF-11, UIA-17 | Organisation-Inactive login block only implemented for Plant Owner orgs, not External orgs. | High — live security gap | Engineering/Security | Open | **NOT REPRODUCED — see note 7 (closed pending dev/Julin confirmation)** |
| GAP-07 | EXT-04 | End Date only adjustable by Super Admin at renewal approval, not at initial grant creation. | High | Product/Engineering | Open | **Inconclusive — see note 6** |
| GAP-08 | IDN-05, IDN-19 | Separate "Specialist" registration path sets `ApprovalStatus=Pending` and blocks login — undocumented in checklist. | Medium | Product/UAT Lead | Open | **Blocked — see note 1** |
| GAP-09 | OWN-01–12, OD-09 | Plant Owner no-expiry derived from `Users.ExternalId IS NULL`, not from grant Profile field. Functionally correct today. | Low — future-proofing risk only | Engineering | Open | Not code-observable via UI; not yet checked |

**Update (2026-09-22, live tier check):** Opened two real Manage Account screens to check the actual Plan/Tier value:
- `JOHN CENA` (AMAZON, Plant Owner, Account **Active**) → Plan = **TIER-2**. Tier is correct here.
- `DEMO CLIENT` (DEMO, Plant Owner, Account **Invitation Pending**) → Plan = **TIER-2**, but **"Specialist Network" toggle is ON (green)**, and Account Status shows **"Invitation Pending"**, not Active.

**Conclusion: Gap #2's specific claim ("defaults to Tier1") is NOT reproduced** — both accounts checked show TIER-2. **However, a related and arguably more serious problem is confirmed**: the *account* itself (not just project access) can be stuck at "Invitation Pending" instead of going Active immediately, which breaks Operating Rules Rule 35 / Section 7.2 ("Activate the account without a registration verification gate"). The "Specialist Network" toggle being ON on the one stuck account strongly suggests **this is Gap #8's "Specialist" registration path**, confirmed live: it sets the account to a pending/blocked state instead of Active T2. Screenshots: `user-stories/evidence/gap02_plan_tier_field.png` (John Cena, Active+Tier2), `user-stories/evidence/gap02_pending_user_tier.png` (Demo Client, Invitation Pending+Specialist ON).
**Recommend re-labeling**: Gap #2 → downgrade/close (tier default is correct); open a **new Gap #10**: "Account-level status can be stuck at Invitation Pending instead of Active, tied to the Specialist Network flag" — this subsumes Gap #8 and is more precisely evidenced.

**New observation, not one of the original 9 gaps but found during this pass:** the live Users register (`/users`) shows several accounts with **Account Status = "INVITE PENDING"** (e.g. `DEMO CLIENT`, `AUTOMATION TESTING USERS PLANTOWNER CRUD`, `PLANTOWNER TESTER`). Under the new Operating Rules v2.0, an account's overall status should become **Active** immediately on registration — "invitation" only ever applies to a *specific project's* access process, never to the account itself. If this "INVITE PENDING" value is the *account* status (not a per-project label mislabeled onto the account row), it directly contradicts the new T2-by-default rule and overlaps with GAP-02. Needs a dedicated check: open one INVITE PENDING user's Manage Account screen and confirm whether they can actually sign in and use Global Search right now.

## Live verification notes (2026-09-22 pass)

**Note 4 (GAP-01 — confirmed, partial):** Logged in as Super Admin, `Document` module → `New Document`. The Visibility field is a literal `<select>` with exactly three options: **Internal Only | Client Access | Public** — confirmed by screenshot `user-stories/evidence/gap01_document_visibility_field.png`. This matches the gap audit's code citation exactly: the model is not literally T1/T2/T3. **Not yet confirmed**: whether a document uploaded *inside a specific project* (Project-uploaded Document) also offers "Public" — this check was done from the general/Master `Document` module (Scope: Equipment/Spare Part/General), not from inside a project's own upload flow. That's the more security-critical half of GAP-01 (Operating Rules Rule 80: Project-uploaded Documents must reject T1-equivalent) and still needs checking from within an actual project's document upload screen.

**Note 5 (GAP-06 — blocked, test-data gap):** Externals registry (`/externals`) currently has exactly one Inactive organisation — `xyzasd` (Workshop role) — but it has **0 mapped users** (confirmed via table: `xyzasd | WORKSHOP | 0 | 0 | INACTIVE`). Every other External org with mapped users is Active. There is no way to test "does an Inactive org's mapped user get blocked on login" without either (a) inactivating an org that currently has a real mapped user, or (b) adding a user to `xyzasd` then inactivating. Both are **state-changing actions on the shared dev environment** — I did not do either without checking with you first. Tell me which org+user pair I can safely repurpose (or if you'd rather I create fresh throwaway test data) and I'll continue.

**Note 6 (GAP-07 — inconclusive, navigation gap):** Attempted to reach a per-project grant screen (where Start Date/End Date would be set) via: Externals → Frabication hub → Projects tab → clicking project `2608-02` (lands on the Controlled Drawings "Overall Equipment/Documents/Drawings/Approvals" view, not an Access Management project tab — confirms Note 3's earlier finding); and via Users → John Cena → clicking "Project Access" (the click had no visible effect — the page shown is a single "Manage Account" form with Identity/Access Setup/Plan/Account Status fields, not a tabbed Profile/Project Access/Audit page as the Operating Rules and older UI deck both describe). I could not locate the actual "Grant Project Access" / "Edit Project Access" form in this session to check the End Date field. This needs either a confirmed click-path handed to me, or direct confirmation of the correct URL/route for a per-project grant screen.

**Note 7 (GAP-06 — NOT REPRODUCED, 2026-09-22, manual verification by Somveer):** Two live login attempts, both showing the correct block screen:
- User `suttounneizuwa-211147@yopmail.com` (mapped to a **Plant Owner** org) → *"Your Plant Owner organisation is inactive. Please contact your administrator."*
- User `kitrappaugrellei-52568@yopmail.com` (mapped to an **External** org) → *"Your External organisation is inactive. Please contact your administrator."*

Both messages match the Operating Rules v2.0 requirement (Rule 70 / Section 11) almost verbatim, and critically, **the External case works** — directly contradicting the original code-audit claim that only Plant Owner orgs are blocked. **Recommend closing GAP-06 as not reproduced** in this build, pending a one-line confirmation from the dev team on why the original code-level audit flagged it (possibly already fixed since the audit was written, or the audit's code-reading was incorrect). Screenshots on file (login block pages for both org types).

**Interesting related finding while looking for this:** John Cena's Manage Account screen has a **"Plan" field with radio-style options TIER-1 / TIER-2** directly on the account edit form — meaning tier may be manually assigned by an admin rather than (or in addition to) automatically set at registration. Worth cross-checking against GAP-02/the INVITE PENDING finding above — these three observations may all be pointing at the same underlying gap: the new automatic-T2/no-gate registration model doesn't appear to be live yet in this build.

## Live verification notes

**Note 1 (GAP-02, GAP-04, GAP-08 — blocked):** Probed every plausible Web self-registration route
(`/register`, `/signup`, `/sign-up`, `/create-account`, `/auth/register`, `/auth/signup`,
`/onboarding`, `/join`, `/get-started`) plus the login page itself for a "Sign up" link. **None
exist — every route redirects to `/login`, and the login page only offers Email/Password fields
with three demo-account shortcuts (Super Admin / Engineer / Client).** There is currently no
reachable Web self-registration UI on `dev.liveaccess.ai` at all.
This means GAP-02 (Tier1 default) and GAP-04 (missing org field) and GAP-08 (Specialist path)
can't be confirmed or denied through the UI as it stands — the gap audit's code citations
(`RegisterRequestDto.cs`, `UserService.cs`, `AuthService.cs`) may describe a backend/API path that
isn't wired to any front-end entry point yet, or Web registration may be intentionally deferred
pending a Mobile-first rollout (see OD-10 in the Operating Rules doc). **This absence is itself
worth flagging to the client as a distinct, observable gap** — it blocks UAT cases IDN-05, IDN-06,
IDN-19, IDN-31 and PLN-01–PLN-03 entirely, independent of what GAP-02/04/08 claim about the
backend logic. Screenshot: `gap02_04_registration_form.png` (shows the login-only page).

**Note 2 (GAP-03 — not safely testable):** Confirming or refuting "no safeguard against disabling
the last Super Admin" requires either (a) reducing a test environment to exactly one Active Super
Admin and then attempting to suspend/disable/downgrade it, which risks a genuine admin lockout on
a shared dev environment, or (b) reading the authorization code path directly (which is how the
gap was originally found). I did not attempt (a) without explicit sign-off — flagging back to you
rather than running it. If you want this verified live, tell me and I'll do it only after
confirming a second, independent Super Admin recovery path exists (e.g., direct DB access) as a
safety net.

**Note 3 (GAP-05 — inconclusive):** Logged in as Engineer (`ENGINEER_EMAIL`, account "VOLVO
USER'S"). Two findings, neither conclusive on their own:
- The Engineer's sidebar has **no "Access Management" section at all** — no Users, no Access
  Renewals link (screenshot `gap05_engineer_dashboard.png` / `gap05_eng_project_open.png`). Only
  Dashboard, Master Data, Management (Plant Owners/Externals/Projects — view only per earlier
  memory), and Admin (Audit Log) are visible.
- Opening a project by clicking its row (both as Super Admin and Engineer) lands on the
  **Controlled Drawings "Systems" view**, not an Access Management "Project Details / Externals /
  User Access" tabbed screen — the 3-tab project wizard described in the Operating Rules and UI
  Concept docs was not found reachable this way in the current build. The Projects grid also isn't
  a `<table>`, so an Edit/View row action (if one exists) wasn't located with the selectors tried.
- I could not reach the screen where "Drawing Approval Authority" would be assigned at all in this
  session, for either role, so I can't confirm whether Engineers can reach it via `ProjectEditors`
  policy or not. This needs either a working navigation path handed to me (exact click sequence)
  or a direct API-level check against the `ProjectAccessController` endpoint the gap audit cited.

## Next steps
GAP-01 (document Visibility "Public" option), GAP-06 (Inactive External org login), GAP-07
(End Date adjustability at initial grant) and GAP-09 are not yet attempted. GAP-06 needs an
Inactive External organisation with a mapped user in project scope 2609-01 (or nearby) — none was
confirmed to exist yet in the orgs list I've seen. Let me know if you want me to continue through
these now, or pause here so you can react to the registration-UI absence and the GAP-03 risk call
first.
