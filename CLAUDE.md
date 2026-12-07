# TPS automation testing — standing instructions

These apply to every testing or retest task in this repo, in any module.

## When the user gives a testing task

1. **Find the module** in the table below.
2. **Look for existing code first.** Open [tests/TASK_REGISTRY.md](tests/TASK_REGISTRY.md) and run `grep -r "point<N>" tests/` (and the task's keywords). The user has said: if the code already exists, do not write it again, just run the test cases and report.
   - Script exists and covers the flow: **run it and report.** No rewrite.
   - Script exists but misses part of the flow: **extend that file.**
   - Nothing relevant: write a new spec under that module's `tests/<module>/` folder, reuse `tests/support` helpers ([tests/support/README.md](tests/support/README.md)), and make it re-runnable (creates its own data, cleans up by exact name, prints a verdict line).
   - A script that only lives in a session scratchpad is not reusable. Port it into the repo the moment it is used a second time.
3. **Register it automatically, in the same turn, without being asked:**
   - add or update the row in `tests/TASK_REGISTRY.md` (task, module, last result, exact re-run command);
   - add or update the bug card in the module's file under `user-stories/bug-cards/` (format in its README). New task means a new card; a repeat means a new dated History line on the same card;
   - update the module's tracker row where one exists (for client points: `user-stories/LA_Staging_General_Comments_Tracker.md`).
4. **Report with the verdict first:** Fixed / Not Fixed / Partially fixed, then, if not fixed, the exact error and the blocker. Give API status/body and UI behaviour separately.
5. **PMS tickets are separate.** Bug cards are local notes. Logging in the PMS (portal.megaminds.live) happens only through the `pms-bug-reporter` agent and always after asking the user which developer to assign.

## Module map

| Module | Tests | Master test cases / tracker | Bug cards |
|---|---|---|---|
| Controlled Drawings (projects, systems, areas, equipment tab, drawings, approvals) | `tests/controlled_drawings_module` | `CONTROLLED_DRAWINGS_LATEST_MASTER_TEST_CASES.md`; `user-stories/LA_Staging_General_Comments_Tracker.md`; `user-stories/Controlled_Drawings_Module_ClientFeedback_Tracker.md` | `user-stories/bug-cards/controlled_drawings.md` |
| Documents | `tests/document_module` | `README.md`, `PROJECT_DOCUMENTS_ACCESS_MATRIX_TESTING.md` | `user-stories/bug-cards/document.md` |
| Access Management, Plant Owners, Externals, Users | `tests/access_management_module`, `plant_owner_module`, `external_module`, `users_module` | `Access_Management_Suite_Universal_TestCases.md` (section 6 for client UAT points), `user-stories/Access_Management_Module_ClientFeedback_Tracker.md` | new `bug-cards/access_management.md` on first use |
| Access Renewals | `tests/access_renewals_module` | `Access_Renewals_Module_TestCases.md` | `user-stories/Access_Renewals_Module_Bug_Reports.md` |
| Notifications | `tests/notification` | `NOTIFICATION_MASTER_TEST_CASES.md` | new `bug-cards/notification.md` on first use |
| Spare Quotations | `tests/spare_quotation_module` | `SPARE_QUOTATION_MASTER_TEST_CASES.md` | new `bug-cards/spare_quotation.md` on first use |
| Expert Categories (Master Data, Super Admin only) | `tests/expert_categories_module` (api, ui, load specs) | none yet, rules are in the bug-card file | `user-stories/bug-cards/expert_categories.md` |
| Ticket Management (tickets, comments, ticket settings, ticket bell) | `tests/ticket_management_module` | `TICKET_MANAGEMENT_MASTER_TEST_CASES.md`; `user-stories/ticket-management/TPS_Ticket_Management_Flow_and_Scope.md` | `user-stories/bug-cards/ticket_management.md` |
| Equipment, Tag, Login, Client | `tests/equipment_module`, `tag_module`, `login_module`, `client_module` | `user-stories/Equipment_Module_UserStories.md`, `tag_module_userStories.md`, `Client_Module_User_Story.md` | new file per module on first use |

## House rules

- Controlled Drawings work runs on the single designated project only (currently 2609-01). Re-check before each task.
- Debug scripts, screenshots and state files go to the session scratchpad via `SHD`, never the repo root. Evidence worth keeping goes to `user-stories/evidence/`. No evidence PNGs in git.
- Keep `zz-*.spec.ts` scripts, but inside the module folder they belong to (never loose in `tests/` root). Record what they cover in the module's `ZZ_SCRIPTS_MOVED.md` / master doc instead of deleting them. They are gitignored, so local only.
- Probe writes only on records the script created. Never replay a captured request body. Delete test data by exact name only.
- Use the shared helpers (`ENV.roles`, `loginAs`, `loginAndSettle`); never re-write login or read `process.env` in specs.
- Every real test carries a group tag (`@smoke` or `@regression`, plus `@client_bug` for client points) and a module tag; a new module is registered in `scripts/suites.config.js` and gets a `@smoke` test. `npm run check:tags` enforces this (runs on `npm test`, `npm run suite`, and pre-commit). Run groups with `npm run suite -- <group> [module]`. See [tests/SUITES.md](tests/SUITES.md). Never tag a probe.
- Do not commit or push unless asked.
- Bug/issue artifacts and reports must embed the screenshots as evidence, each with a red circle on the faulty spot and a one-line caption. Use the images the user pasted (publish them as files next to the page, overlay an SVG ellipse). Never publish a text-only bug page.
