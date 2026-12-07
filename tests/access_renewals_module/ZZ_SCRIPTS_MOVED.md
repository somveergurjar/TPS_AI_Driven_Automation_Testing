# zz probe scripts in access_renewals_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-ar-retest-bug1.spec.ts | Access Renewals retest (2 Nov): bug 1 — Renew at the External user's Projects list → Profile > Project Access renew icon. Opens the form, never submits. | `SHD=<tmp> npx playwright test tests/access_renewals_module/zz-ar-retest-bug1.spec.ts --project=chromium --workers=1` |
| zz-ar-retest-bug2.spec.ts | Access Renewals retest (2 Nov): bug 2 — "Review Next Request" with an empty Pending queue (API response mocked client-side; nothing written). | `SHD=<tmp> npx playwright test tests/access_renewals_module/zz-ar-retest-bug2.spec.ts --project=chromium --workers=1` |
| zz-ar-retest-bug4.spec.ts | Access Renewals retest (2 Nov): bug 4 — fixed-expiry checkbox click area. Clicks only, nothing submitted. | `SHD=<tmp> npx playwright test tests/access_renewals_module/zz-ar-retest-bug4.spec.ts --project=chromium --workers=1` |
| zz-ar-retest-explore.spec.ts | Access Renewals retest (2 Nov): read-only exploration of the Super Admin Access Renewals screens. | `SHD=<tmp> npx playwright test tests/access_renewals_module/zz-ar-retest-explore.spec.ts --project=chromium --workers=1` |
