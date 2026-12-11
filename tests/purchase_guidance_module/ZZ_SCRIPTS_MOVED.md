
- `zz-pg3-issue-shots.spec.ts` (10 Dec 2026): screenshots for BC-PG-017 (Milestones History), BC-PG-018 (skid reset, own skid QG4xxx on QPG2-ABV006/007, restored in finally) and BC-PG-019 (PG View loading timeline). Feeds `reports/issues_2026-12-10/index.html` (published as "Purchase Guidance issues").
- `zz-pg-alerts-probe.spec.ts` (10 Dec 2026): read-only; lists every bell notification for Engineer + Super Admin and searches for the 7 section-10 procurement alert types. Result: none (client removed alerts, Q21/Q22).

- `zz-pg3-manual-verify.spec.ts` + `zz-pg3-manual-verify2.spec.ts` (10 Dec 2026): verify the tester's manual findings (BC-PG-021..032, BC-EQ-001, BC-RC-031/032). Read-only except the Consolidation toggle on own row QPG2-ABV008 (set back) and a refused rule save.
- `zz-pg3-longlead-dash.spec.ts` (10 Dec 2026, read-only): long-lead items without a latest PO date (BC-PG-033).

- `zz-po-packages-ui-explore.spec.ts` (11 Dec 2026): read-only screenshots + text dump of Project → PO Packages tab and package dialog tabs (Super Admin, 2609-01), used for the UI redesign proposal. No writes.
- `zz-pg5-pkg-validation-probe.spec.ts` (11 Dec 2026): New PO Package inline validation + toast on create / Details save / archive; evidence for BC-PG-039.
- `zz-ms-discover.spec.ts` (11 Dec 2026, read-only): milestone / history API shapes, project stages, milestone endpoints and texts used by the web bundle.
- `zz-ms-wizard-probe.spec.ts` (11 Dec 2026, read-only): Create Project wizard step 1 fields and options (no In Execution at create), engineer's projects. Closed without saving.
- `zz-ms-formula-probe.spec.ts` (11 Dec 2026, no write): preview formula text for 7 wk Workshop-to-Site (BC-PG-042: API has the new formula, UI keeps the saved one).
- `zz-ms-nodap-probe.spec.ts` (11 Dec 2026, read-only): Purchase Guidance behaviour for a project with no Client DAP / milestones.
- `zz-ms-issue-shots.spec.ts` (11 Dec 2026, no save): screenshots + bounding boxes for the milestone issues page (reports/milestones_issues_2026-12-11, artifact https://claude.ai/artifact/EDhMjHXqkYsn9ypPZ5hTLS).
- `zz-hp-state-probe.spec.ts`, `zz-hp-state-probe2.spec.ts`, `zz-hp-row-probe.spec.ts` (11 Dec 2026, read-only): state before/after the ordered happy path (RC config, milestones, 2611-01 has no equipment, QPG2-ABV902 row/guidance/package docs and history).
