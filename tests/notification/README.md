# Notification module — test suite

Everything about notifications (bell, mute, profile preferences, matrix events N1–N14, ticket alerts, transactional emails) lives in this folder.

| File | Purpose |
|---|---|
| [NOTIFICATION_MASTER_TEST_CASES.md](NOTIFICATION_MASTER_TEST_CASES.md) | Rules, decisions, **open questions**, corrected matrix, 499 test cases (32 personnel/suspension/role cases added 2026-11-02 from the client answers, D20–D26, plus the §7.1 minimum-email policy; sections N–Q added 2026-10-26: pop-up contents/counts/read-unread/closing, Super Admin and Client Admin, per-role end-to-end, extra API/security), findings, coverage map. **Update this first** when a rule changes. |
| [matrix.ts](matrix.ts) | The notification matrix as data (recipients per channel, N11 removed, always-sent emails). |
| [helpers.ts](helpers.ts) | Role logins from `.env`, token capture, API helpers, bell locator. |
| [notification-matrix-contract.spec.ts](notification-matrix-contract.spec.ts) | 11 checks that the matrix data matches the client's rules. No browser/network. |
| [notification-api.spec.ts](notification-api.spec.ts) | API + security tests (auth, tampering, IDOR, injection, pagination, isolation, headers). 10 `fixme` for unbuilt endpoints. |
| [notification-bell-ui.spec.ts](notification-bell-ui.spec.ts) | Bell/panel UI as deployed, per-role bell, logged-out access. 3 known-gap markers, 4 `fixme`. |
| [notification-preferences-ui.spec.ts](notification-preferences-ui.spec.ts) | Profile → Notification Preferences (Email / In-App switches, Save/Cancel). **Auto-skips until the feature is on `/profile`.** |
| [notification-preferences-ui.spec.ts](notification-preferences-ui.spec.ts) | Profile → Notification Preferences **as deployed** (Email / Web Portal Alerts switches, Save/Cancel, errors, edge cases, every role). |
| [notification-preferences-api.spec.ts](notification-preferences-api.spec.ts) | `GET/PUT /api/notifications/preferences`: validation, security, IDOR, concurrency; who holds N10 reminders. |
| [notification-toggle-effect.spec.ts](notification-toggle-effect.spec.ts) | What the switch does to real alerts (Kyle = PD, Volvo = PE; events from personnel changes). |
| [notification-lifecycle.spec.ts](notification-lifecycle.spec.ts) | Suspended TPS Engineers: assignment gate, session, alerts while suspended (suspends and reactivates Kyle and Volvo; safety net in afterAll). |
| [notification-bell-behaviour.spec.ts](notification-bell-behaviour.spec.ts) | Pop-up contents, counts, read/unread, Mark all read (irreversible), pagination, closing. |
| [prefs-helpers.ts](prefs-helpers.ts) | Preferences API, bell snapshot and personnel helpers shared by the suites above. |
| `zz-explore-*.spec.ts` | Read-only exploration scripts kept as evidence of what was observed (not part of regression). |

## Run

```bash
npx playwright test tests/notification --project=chromium --workers=1 --grep-invert explore
# one file
npx playwright test tests/notification/notification-api.spec.ts --project=chromium --workers=1
```

Use `--workers=1`: each file shares one login per role (the dev login is flaky when scripted). If `test-results` gets wiped mid-run, add `--output=<some other folder>`.

Needs in `.env`: `USER_EMAIL/PASSWORD` (Super Admin). Optional for per-role and isolation tests: `ENGINEER_*`, `AFFILIATE_*`, `CLIENT_ADMIN_*`, `EXTERNAL_*`. Optional: `NOTIF_API_URL` (defaults to the dev API).

## Status (2026-11-02)

Client answered the 7 personnel/suspension questions (master §2.1, D20–D26). Executed 2026-11-02 — results in master §12.8 (`notification-d20-d26.spec.ts`, `zz-recall-state.spec.ts` + `cd-n12-recall.spec.ts` with `MODE`/`N12_*` switches). `notification-lifecycle.spec.ts` still suspends the only PE and will now be refused (D23) — rework before reuse. Old note: suspends Volvo, the only Engineer on 2609-01; rework it once D23 (block suspending the last active PE) is deployed.

## Status (2026-10-26)

Full headed run on dev: see **section 12** of the master file (results, findings F-8…F-17 (F-18 retracted)). Highlights: Super Admin receives the 3-day reminder (F-8); suspended engineers still get alerts created (F-9); Web OFF means the alert is not created at all; Client Admin / External cannot save preferences without a mobile number (F-10). Run headed with `HEADLESS=false npx playwright test tests/notification/<file> --project=chromium --workers=1 --headed`.

## Status (2026-10-22)

Last run: **73 passed, 0 failed, 33 skipped**. Feature is partly built: bell + list/unread-count API exist; tabs, mark-read, mute and Profile preferences do not. Skipped tests switch on by themselves (preferences) or need a one-line change (`test.fixme` → `test`) once the dev delivers the endpoint/UI.

## Rules of thumb

- **Emails are verified manually** (no test inbox). Rows marked `MAN` in the master file are the manual checklist.
- Event-generating tests (`E2E`) only on the project the user designates **2609-01 / SG_INSURE'S_AUTOMATION** (D12) with uniquely named records.
- No `page.reload()` / `goto()` after login — it bounces the dev session to `/login`; use sidebar navigation.
- `test.fail(...)` lines mark known gaps (F-1…F-3). When the dev fixes one the test turns red — delete the marker.
