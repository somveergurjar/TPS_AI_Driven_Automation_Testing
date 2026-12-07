# Client module: smoke / regression plan

Tags: describes carry `@regression @client`; smoke tests carry `@smoke` (also regression).
Run: `npx playwright test --project=chromium --grep "(?=.*@smoke)(?=.*@client)"`

## Smoke (8)
| Test | Why |
|---|---|
| TC-CL-01 listing page loads | module opens |
| TC-CL-08 Client Name filter | core list search |
| TC-CL-17 + New Client opens form | entry to create |
| TC-CL-19 create with mandatory fields | core create |
| TC-CL-20 new client appears in listing | create is visible |
| TC-CL-33 update name saves | core edit |
| TC-CL-39 confirm delete removes client | core delete |
| TC-CL-E2E-01 create, filter, edit, delete | full lifecycle |

## Regression
59 tests in 7 files (all, including smoke).

## Untagged
None (no zz-* files).

## Skip / fixme
Conditional `test.skip()` inside TC-CL-10 (Status filter, when the control is missing). Not smoke.
