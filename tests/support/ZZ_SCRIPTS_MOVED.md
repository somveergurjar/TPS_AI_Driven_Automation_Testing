# zz probe scripts in support (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-p178-selftest.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/support/zz-p178-selftest.spec.ts --project=chromium --workers=1` |
| zz-point32-standalone-modules.spec.ts | GC point 32 – caret-jump check on modules reachable from the sidebar. Read-only, nothing is saved. | `SHD=<tmp> npx playwright test tests/support/zz-point32-standalone-modules.spec.ts --project=chromium --workers=1` |
