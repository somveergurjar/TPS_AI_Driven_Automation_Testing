# zz probe scripts in users_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-access-explore.spec.ts | Access matrix users: explore Users module + project User Access for the new PO Technical Only user. Project 2609-01 only. | `SHD=<tmp> npx playwright test tests/users_module/zz-access-explore.spec.ts --project=chromium --workers=1` |
| zz-am123-firstlogin.spec.ts | AM12.3 retest: does a freshly self-registered web user see any "download the app" prompt after first login? | `SHD=<tmp> npx playwright test tests/users_module/zz-am123-firstlogin.spec.ts --project=chromium --workers=1` |
| zz-am123-web-registration.spec.ts | AM12.3 retest (2026-10-23): web registration + post-registration prompt to download the app. | `SHD=<tmp> npx playwright test tests/users_module/zz-am123-web-registration.spec.ts --project=chromium --workers=1` |
