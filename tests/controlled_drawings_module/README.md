# Controlled Drawings Module Playwright Tests

Playwright coverage for the Controlled Drawings feature (Projects → Systems → Drawings → Revisions → Approvals), tracked against `user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md`.

## Test Structure

- `setup.ts` — configuration, selectors, and helper methods, including the fixed test bed (`CONTROLLED_DRAWINGS_TEST_BED`) used across specs
- `point02-blank-linked-to.spec.ts` — Point 2: blank "Linked To" when a drawing has no other links (read-only)
- `point03-revision-creation-gating.spec.ts` — Point 3: "Create New Revision" disabled until TPS approval (read-only)
- `point04-no-supporting-files-tab.spec.ts` — Point 4: Supporting Files tab removed, folded into Overview/Revision History (read-only)
- `point05-07-equipment-linking.spec.ts` — Points 5 & 7: multi-equipment link at creation + post-creation equipment link editing (creates 1 isolated drawing)
- `point08-client-approval-required-label.spec.ts` — Point 8: "Approval Required" renamed to "Client Approval Required" (read-only)
- `point09-electrical-accepted-formats.spec.ts` — Point 9: electrical accepted-formats list + "Manage accepted formats" control (read-only — never submits the Add form, since that edits shared global config)
- `point13-audit-log-access-restriction.spec.ts` — Point 13: Audit Log visible to Super Admin/Engineer, hidden from Client Admin (read-only, multi-role login; role tests skip if credentials aren't set)
- `duplicate-filename-warning.spec.ts` — Point 11: duplicate original-filename upload warning on Supporting Files (creates 1 isolated drawing)
- `point17-18-release-lag-status.spec.ts` — Points 17 & 18: status must not jump to "Awaiting client response" immediately after TPS approval (creates + approves 1 isolated drawing); also captures the standing finding that "Approve — TPS" is only reachable via the Approval Register
- `point19-approval-reversal-history.spec.ts` — Point 19: reversing a TPS approval preserves the full Approval History instead of wiping it (creates + approves + reverses 1 isolated drawing)
- `point20-21-approval-register-and-header-label.spec.ts` — Point 20: Approval Register → REVIEW lands on Approval Details; Point 21: header badge no longer shows the stale "Draft / Pending internal approval" combo (read-only)
- `point22-23-post-creation-system-linking.spec.ts` — Points 22 & 23: Project-scope drawings can be linked to multiple systems after creation, each with its own independent Effective From/Until (creates 1 isolated drawing)
- `point25-project-level-equipment-linking.spec.ts` — Point 25: single-system Project-level equipment linking persists correctly at creation (creates 1 isolated drawing under project 2607-05). Baseline case only — see the tracker for a confirmed bug where linking 2+ systems at once on this same flow drops all equipment silently (repro: `2607-04-GA22`).
- `point22-2607-05-post-creation-linking.spec.ts` — Point 22: a System can be linked to an existing drawing after creation via Linked Systems Edit, confined to project 2607-05 (creates 1 isolated drawing).
- `point05-22-lock-after-tps-approval.spec.ts` — Points 5 & 22: both Linked Systems and Linked Objects lose their Edit control once TPS-approved (creates + approves 1 isolated drawing in 2607-05).
- `point14-15-revision-snapshot-view.spec.ts` — Points 14 & 15: opening a historical revision (R00) shows a frozen, read-only snapshot across Overview/Linked Systems/Linked Objects/Approval Details, with a separate "Current Revision" link — verified on a non-Primary-P&ID (Electrical) drawing (read-only, uses pre-existing 2607-01-EL02).
- `point14-15-client-view-revision-snapshot.spec.ts` — Point 14 (client-view gap): confirms the Client role does NOT see a blank/unavailable page when viewing a different revision than the one currently displayed — the PDF's own screenshot showed this failing for client view specifically, separate from the Super Admin case (read-only, uses pre-existing 2607-04-LA02; requires CLIENT_ADMIN_EMAIL/PASSWORD in .env, skips otherwise).

## Known environment limitation — grid row cap

The "All Project Drawings" grid (and at least one heavily-used System's own Drawings tab) renders a maximum of ~50 rows with no pagination and no lazy-load on scroll; column filters only search the already-rendered rows, not the full dataset server-side. A drawing created past that point can become invisible through that particular view even though it exists and works. If a helper here starts failing to find a drawing it just created, don't assume the app broke — check whether the target System/project has quietly grown past ~50 drawings (a real risk from repeated automation runs against the same fixture) and either filter more precisely or rotate to a less-polluted System, per the note in `setup.ts` on `CONTROLLED_DRAWINGS_TEST_BED.systemWithTwoEquipment`.

## Safety model — read before adding tests here

This module's specs run against `dev.liveaccess.ai` shared test data, not a disposable sandbox. Every spec in this directory must follow these rules:

1. **Never delete or modify a pre-existing record.** Do not click delete/reject/reverse-approval actions on any drawing, system, or project that already exists.
2. **New test data only, uniquely named.** If a test needs to write something, it creates a brand-new record with a timestamped title (see `createIsolatedTestDrawing()` in `setup.ts`) so repeated runs never collide and nothing shared gets touched.
3. **No cleanup/delete step.** Controlled Drawings are audit records by design — this repo does not delete them from automation, even ones the automation itself created. New test drawings accumulate under the fixed test system (`2607-01-P03`) over time; that's expected, not a leak to fix.
4. **Read-only assertions wherever possible.** Prefer inspecting existing fixed records (approval states, revision history, tab structure) over creating new state, when the point being verified doesn't require a fresh write.

The fixed test bed lives in project **2607-01 "CONTROL DRAWING"**, system **2607-01-P03** (has 2 equipment tags, useful for equipment-link tests). See the tracker doc for what data/states already exist elsewhere in that project (Electrical drawings, rejected approvals, multi-system links, etc.) before creating new records for a scenario that might already exist.

## Configuration

Tests read credentials and URLs from `config/env.ts` (backed by `.env` — see `.env.example`). No credentials are hardcoded in this module.

## Running the Tests

```bash
# All Controlled Drawings tests
npx playwright test tests/controlled_drawings_module/

# Single file
npx playwright test tests/controlled_drawings_module/duplicate-filename-warning.spec.ts

# Headed, for debugging
npx playwright test tests/controlled_drawings_module/ --headed
```
