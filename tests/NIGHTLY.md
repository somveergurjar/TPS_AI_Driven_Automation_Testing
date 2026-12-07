# Nightly runs and module owner agents

## What runs
`node scripts/nightly.js` runs every module's `@smoke` then `@regression` tests, then compares with the previous run
(`reports/nightly/latest.json`) and writes `reports/nightly/<date>/summary.md`:
new failures (passed before, fails now), fixed tests, build-fingerprint change, and dependent modules at risk.
No AI tokens are used by the run itself.

| Command | Meaning |
|---|---|
| `npm run nightly` | all modules, smoke + regression |
| `npm run nightly:smoke` | all modules, smoke only |
| `node scripts/nightly.js --modules equipment,tag` | only these |
| `node scripts/nightly.js --changed equipment` | equipment plus everything that depends on it |

Exit code: 0 no new failures, 1 new failures, 3 dev unreachable (BLOCKED, nothing run).

## Where it runs
| Situation | How |
|---|---|
| PC on or asleep at midnight | `powershell -ExecutionPolicy Bypass -File scripts\schedule-nightly-windows.ps1` (wakes the PC). Remove with `-Remove`. |
| PC fully off | Only the GitHub workflow `.github/workflows/nightly.yml` (midnight IST = 18:30 UTC). Needs the secret `TPS_ENV_FILE` (whole .env content) and the file on `main`. The Windows task, if the PC was off, runs when it is next switched on. |

## Module owner agents
`scripts/modules.manifest.js` holds, per module: owned folder, master doc, bug card, and `dependsOn`. `npm run gen:agents`
writes one agent per module into `QA Agent Team/team/owner-<module>.md` (local only). John routes to them (see his
"Module owners" section). The dependency graph is a first reading of the repo: review it.

## Not built yet
Coverage inventory and the "100%" gate, the visual layout checks (cut-off, overlap, responsive, consistency) and Argos,
and dedicated cross-module integration specs. Integration today = dependent modules are flagged and their owners are
asked to re-run.
