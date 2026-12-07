# Expert Categories — Archive test cases (added 27 Nov 2026)

Script: `expert-categories-archive.spec.ts` · Bug card: BC-EC-07 · Role: Super Admin · Result 27 Nov 2026: **all pass**.

Re-run: `SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-archive.spec.ts --project=chromium --workers=1 --reporter=list`

## Feature 1 — Confirmation popup before archive

| ID | Case | Expected | Result |
|---|---|---|---|
| ARC-01 | Click the Archive icon on an active category | "Archive Category" popup opens, names the category, explains it will no longer be offered to experts, has a REASON field, Cancel and Archive buttons | Pass |
| ARC-02 | Popup buttons | Cancel present | Pass |
| ARC-03 / 03b | Before confirming | No archive request is sent | Pass |
| ARC-04 | Click Cancel | Popup closes, category stays active, no request | Pass |
| ARC-04b | Click Archive with empty REASON | Refused, "Reason is required", popup stays, still active | Pass |
| ARC-05 | Enter a reason and confirm | `POST /api/expert-categories/{id}/archive` 204; row shows ARCHIVED and the reason | Pass |

## Feature 2 — Archived category cannot be edited

| ID | Case | Expected | Result |
|---|---|---|---|
| ARC-06 | Reload after archiving | Row still ARCHIVED | Pass |
| ARC-07 / 08 | Row actions on archived row | Only Restore and Delete; no Edit, no Add Sub-Category | Pass |
| ARC-09 | Click the archived category name | Read-only "View Category" popup (archive reason, Close only), no editable field, no Save | Pass |
| ARC-10 | API `PUT /{id}` on archived id | 4xx refusal (409 "Restore it before editing it") | Pass |
| ARC-11 | After the refused rename | Name unchanged | Pass |
| ARC-12 | API add sub-category under archived parent | Refused, 409 (observe) | Pass |
| ARC-13 | Restore the category | Returns to active status | Pass |
| ARC-14 | Click name after restore | Edit popup (Save Changes) available again | Pass |

## Not covered / ideas
- Archive of a category that is in use by experts (usage > 0) and of a sub-category.
- Archive and restore by non-Super-Admin roles (blocked from the page already; API 403 covered in the security spec for create/rename/delete only).
- Audit Log rows for Archive/Restore (read-only check: `zz-ec-audit-updates-today.spec.ts`).
