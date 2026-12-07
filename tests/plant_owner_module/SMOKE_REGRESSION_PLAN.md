# Plant Owner: smoke / regression plan

Tags: every describe is `@regression @plant_owner`; smoke tests also carry `@smoke`.

## Smoke (7)
| Test | Why |
|---|---|
| TC_PO_001 Registry page loads | Module opens |
| TC_PO_002 Registry grid columns | List renders |
| TC_PO_003 + New Plant Owner opens form | Entry to create flow |
| TC_PO_004 Own page tabs | View a plant owner |
| TC_PO_008 Save Plant Owner creates org | Core create |
| TC_PO_011 Edit basic information | Core edit |
| TC_PO_014 New user account defaults | Core user creation |

## Regression
51 tests in 5 files (includes the 7 smoke).

## Untagged files
None (no zz-* files).

## Skip / fixme (conditional, not smoke)
TC_PO_024-030 and TC_PO_047 skip when "Automation Testing Project" is unavailable; TC_PO_028/029 also skip without a second project; TC_PO_042 skips when no reactivate control exists.
