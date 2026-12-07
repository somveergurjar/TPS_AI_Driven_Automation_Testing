# External: smoke / regression plan

Tags: every describe is `@regression @external`; smoke tests also carry `@smoke`.

## Smoke (7)
| Test | Why |
|---|---|
| TC_EXT_001 Registry page loads | Module opens |
| TC_EXT_002 Grid columns and filters | List renders |
| TC_EXT_003 Add External opens form | Entry to create flow |
| TC_EXT_004 Own page tabs | View an organisation |
| TC_EXT_007 Create external organisation | Core create |
| TC_EXT_008 Edit organisation details | Core edit |
| TC_EXT_012 New user inherits org role | Core user creation |

## Regression
46 tests in 5 files (includes the 7 smoke).

## Untagged files
None (no zz-* files).

## Skip / fixme (conditional, not smoke)
TC_EXT_023 (project not linked), TC_EXT_024 (needs 2+ grants), TC_EXT_040 (fewer than 2 grants) skip at runtime.
