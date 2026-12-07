# zz probe scripts in equipment_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-point37-bulk-ports.spec.ts | GC point 37 retest: Bulk Upload – ports for an EXISTING equipment must give a clear error, not be silently dropped. | `SHD=<tmp> npx playwright test tests/equipment_module/zz-point37-bulk-ports.spec.ts --project=chromium --workers=1` |
| zz-point37-retest2.spec.ts | GC point 37 retest: Bulk Upload – ports for an EXISTING equipment must give a clear error, not be silently dropped. | `SHD=<tmp> npx playwright test tests/equipment_module/zz-point37-retest2.spec.ts --project=chromium --workers=1` |
| zz-point37-retest4.spec.ts | GC point 37 retest: Bulk Upload – ports for an EXISTING equipment must give a clear error, not be silently dropped. | `SHD=<tmp> npx playwright test tests/equipment_module/zz-point37-retest4.spec.ts --project=chromium --workers=1` |
