# zz probe scripts in document_module (moved here from tests/ root, 2026-11-24)

Kept per house rule (CLAUDE.md). They are gitignored (.gitignore: zz-*.spec.ts), so they exist on the local machine only. Read the header before running; many need env vars (SHD, ROLE, MAILBOX...) and some write data.

| Script | What it covers (first header line) | Re-run |
|---|---|---|
| zz-docshare-evidence.spec.ts | Evidence capture for the PS-03 / PS-07 report: annotated screenshots (red = wrong, green = as expected). | `SHD=<tmp> npx playwright test tests/document_module/zz-docshare-evidence.spec.ts --project=chromium --workers=1` |
| zz-docshare-retest-admin.spec.ts | Preview/Share retest (PS-02, PS-04 deleted, PS-06) as Super Admin | `SHD=<tmp> npx playwright test tests/document_module/zz-docshare-retest-admin.spec.ts --project=chromium --workers=1` |
| zz-docshare-retest-client.spec.ts | Preview/Share retest (PS-01, PS-07): client with NO access to 2609-01 opens a shared system-document link | `SHD=<tmp> npx playwright test tests/document_module/zz-docshare-retest-client.spec.ts --project=chromium --workers=1` |
| zz-docshare-retest-grant.spec.ts | Preview/Share retest PS-03: temporarily grant NAMETEST access to 2609-01, look at the row actions on the | `SHD=<tmp> npx playwright test tests/document_module/zz-docshare-retest-grant.spec.ts --project=chromium --workers=1` |
| zz-docshare-revoke.spec.ts | Cleanup for zz-docshare-retest-grant: set the client's access to 2609-01 back to REVOKED | `SHD=<tmp> npx playwright test tests/document_module/zz-docshare-revoke.spec.ts --project=chromium --workers=1` |
| zz-point183-expected.spec.ts | Builds the "expected" mock for 183: same Client document screen with Visibility removed from the DOM (illustration only). | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-expected.spec.ts --project=chromium --workers=1` |
| zz-point183-ext.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-ext.spec.ts --project=chromium --workers=1` |
| zz-point183-peek.spec.ts | 183 deep check: document detail, equipment detail, drawing detail as Client / External | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-peek.spec.ts --project=chromium --workers=1` |
| zz-point183-r2.spec.ts | Point 183 retest round 2 (20 Oct): Visibility field must not be shown to Client / External. ROLE=clientadmin/external. | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-r2.spec.ts --project=chromium --workers=1` |
| zz-point183-r2b.spec.ts | Point 183 r2b (20 Oct): every project the role can see, every document row: any Visibility / access-level text or label? ROLE=clientadmin/external. | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-r2b.spec.ts --project=chromium --workers=1` |
| zz-point183-r2c.spec.ts | Point 183 r2c (20 Oct): Documents list column picker + filter options + any "access"-worded text in a document detail. ROLE=clientadmin/external, PROJ. | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-r2c.spec.ts --project=chromium --workers=1` |
| zz-point183-retest.spec.ts | 183 retest (13 Oct): open a document as Client Admin and look for the Visibility field | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-retest.spec.ts --project=chromium --workers=1` |
| zz-point183-visibility.spec.ts | Point 183: "Visibility" field must not be shown to Client and External users. Sweep screens per role. | `SHD=<tmp> npx playwright test tests/document_module/zz-point183-visibility.spec.ts --project=chromium --workers=1` |
| zz-point48-julin.spec.ts | GC 48 vs Ju Lin's Master Document Editing Rule (16 Sep). QA doc D00392 for editable cases; D00392 only is modified (supporting file + notes). | `SHD=<tmp> npx playwright test tests/document_module/zz-point48-julin.spec.ts --project=chromium --workers=1` |
| zz-point48-locked.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/document_module/zz-point48-locked.spec.ts --project=chromium --workers=1` |
| zz-point48-new-record.spec.ts | GC point 48 retest with a NEW record: Super Admin uploads supporting files on a T2 / Client Access document. | `SHD=<tmp> npx playwright test tests/document_module/zz-point48-new-record.spec.ts --project=chromium --workers=1` |
| zz-point48-project-explore.spec.ts | GC 48 re-verify vs Ju Lin 16 Sep rule. Exploration on project 2609-01 ONLY. | `SHD=<tmp> npx playwright test tests/document_module/zz-point48-project-explore.spec.ts --project=chromium --workers=1` |
| zz-point48-save.spec.ts | no header comment | `SHD=<tmp> npx playwright test tests/document_module/zz-point48-save.spec.ts --project=chromium --workers=1` |
