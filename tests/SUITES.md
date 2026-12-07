# Test suites and groups (TestNG-style)

Every real test carries tags in its title options: **one group** (`@smoke` or `@regression`) and **one module** tag. Client-point tests also carry `@client_bug`. Run by group, per module or for all modules. `zz-*` probes carry no tags and are never part of a suite.

| Group | Meaning | When to run |
|---|---|---|
| `@smoke` | Few fast checks per module: page loads, happy path, one role check | After every deploy |
| `@regression` | Full module coverage, includes the client-point tests | Before a release, and for every module a new feature touches |
| `@client_bug` | Subset of regression: one test per client / general-comment point, so a fixed bug cannot return | Nightly, or with regression |
| `@load` | Load/performance (Expert Categories). Never part of smoke/regression | On demand only |

Module tags: `controlled_drawings`, `documents`, `spare_quotation`, `notification`, `client`, `login`, `tag`, `equipment`, `external`, `plant_owner`, `users`, `expert_categories`, `access_management`, `access_renewals`.

## Run

```
npm run suite -- smoke                       # all modules, one after another, summary table at the end
npm run suite -- regression                  # all modules
npm run suite -- regression documents sq     # chosen modules (aliases: cd doc sq notif po ext eq ec am ar)
npm run suite -- client_bug                  # every client-point test
npm run suite -- smoke --workers=1           # extra flags go to Playwright
npm run test:smoke:doc                       # one module, plain Playwright (also :cd :sq :notif :client :login :tag :po :ext :eq :users :ec)
```

The runner health-checks dev first. If the login page does not answer it prints `BLOCKED` and runs nothing, so an outage is not read as a regression. A module with no test in the group is shown as `EMPTY`, never skipped silently. Exit code is 1 if any module has a failure. The last line is `RESULT | SUITE-<group> | PASS/FAIL | ...`.

## New tests and new features (enforced automatically)

`scripts/check-tags.js` fails when a real spec has no group tag or no module tag, when a spec sits loose in `tests/` root, when a folder is not a registered module, or when a registered module has no `@smoke` test. It runs before `npm test` (pretest), at the start of every `npm run suite`, and in the git pre-commit hook (`.githooks/pre-commit`, switched on by `npm install` or `git config core.hooksPath .githooks`). `zz-*` probes are exempt.

**Adding a test to an existing module:** tag it, `test('name', { tag: ['@regression', '@documents'] }, async ...)`. A client point also gets `'@client_bug'`. A fast core check gets `'@smoke'`. Several tests can share one `test.describe(..., { tag: [...] }, ...)`.

**Adding a new module / new feature area (checklist):**
1. Create `tests/<module>/` with a `setup.ts` (reuse `tests/support` helpers, no own login).
2. Register it in `scripts/suites.config.js` (tag, display name, folder; optional alias).
3. Write at least one `@smoke` test (page opens, one happy path, one role check) and the feature's `@regression` tests.
4. Add a `test:smoke:<alias>` / `test:regression:<alias>` pair to `package.json` if you want the short npm form (`npm run suite -- smoke <alias>` already works without it).
5. Run `npm run check:tags`, then `npm run suite -- smoke <alias>`, then register it in `tests/TASK_REGISTRY.md`.
6. Before the release: `npm run suite -- smoke` plus `npm run suite -- regression <every module the feature touches>`; any test that passed on the last green run and fails now blocks the release.

## Status (24 Nov 2026)

- Every one of the 14 modules now has at least one smoke test. Smoke tests added today for Expert Categories (2), Access Management (3) and Access Renewals (3); all 8 passed on dev (Access Management failed once, then passed twice after the first-row check was tightened, so treat it as watch-for-flake).
- Group sizes on Chromium: 1,796 tests listed; tagging was added to 36 older specs that had no group (total unchanged by that step).
- Baselines of the full smoke and regression runs are not recorded yet: do one full `npm run suite -- smoke` and `npm run suite -- regression` on a healthy dev and save the summary tables here.
- Newly tagged `@regression` tests that have never been re-run as a group: notification (cd-bell-latency, cd-n12-followup, d20-d26, d26-create-project, lifecycle) and `purchase-guidance-view` (feature vanished from dev 18 Nov). Expect some failures or BLOCKED on the first full run.
- `document_module/client-bugs-regression.spec.ts` is tagged but NOT YET VERIFIED (see TASK_REGISTRY).
