# zz probe scripts in notification (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-point144fhi-api-probe.spec.ts | Points 144f/144h/144i: discover the API surface for notifications / email logs (read-only GETs). Super Admin session. | `SHD=<tmp> npx playwright test tests/notification/zz-point144fhi-api-probe.spec.ts --project=chromium --workers=1` |
| zz-yopmail-r2.spec.ts | Read-only: list the yopmail inbox of a test user (MAILBOX env) and open messages matching a subject filter. | `SHD=<tmp> npx playwright test tests/notification/zz-yopmail-r2.spec.ts --project=chromium --workers=1` |
| zz-yopmail-read.spec.ts | Read-only: open every message in the yopmail inbox of MAILBOX and print subject, sender, time and body text. | `SHD=<tmp> npx playwright test tests/notification/zz-yopmail-read.spec.ts --project=chromium --workers=1` |
