# zz probe scripts in external_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-am11-audit.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/external_module/zz-am11-audit.spec.ts --project=chromium --workers=1` |
| zz-am11-explore.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/external_module/zz-am11-explore.spec.ts --project=chromium --workers=1` |
| zz-am11-retest.spec.ts | AM11 retest: removing an External from a project while a user has an Active grant. | `SHD=<tmp> npx playwright test tests/external_module/zz-am11-retest.spec.ts --project=chromium --workers=1` |
| zz-am7-retest.spec.ts | AM7 retest vs Ju Lin 3 Oct comment: brand-new External (0 users/projects/grants) must have an editable Organisation Role. | `SHD=<tmp> npx playwright test tests/external_module/zz-am7-retest.spec.ts --project=chromium --workers=1` |
