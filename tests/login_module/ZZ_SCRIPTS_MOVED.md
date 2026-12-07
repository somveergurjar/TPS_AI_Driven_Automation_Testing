# zz probe scripts in login_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-login-code.spec.ts | First sign-in of a newly registered user (LC_EMAIL, LC_PASSWORD, LC_TAG): pauses for the emailed verification code (file). | `SHD=<tmp> npx playwright test tests/login_module/zz-login-code.spec.ts --project=chromium --workers=1` |
| zz-signup-explore.spec.ts | Sign-up form exploration (read-only, no submit). | `SHD=<tmp> npx playwright test tests/login_module/zz-signup-explore.spec.ts --project=chromium --workers=1` |
| zz-signup-user.spec.ts | Self-registers a test user from env (SU_EMAIL, SU_PASSWORD, SU_NAME, SU_MOBILE), then waits for the verification code in a file. | `SHD=<tmp> npx playwright test tests/login_module/zz-signup-user.spec.ts --project=chromium --workers=1` |
