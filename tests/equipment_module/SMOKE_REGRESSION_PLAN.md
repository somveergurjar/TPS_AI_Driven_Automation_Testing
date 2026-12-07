# Equipment module: smoke / regression plan

Tags: describes carry `@regression @equipment`; smoke tests also carry `@smoke`.

## Smoke (7)
| Test | Why |
|---|---|
| TC_EQ_LIST_001 | Equipment page opens |
| TC_EQ_LIST_002 | List grid loads with rows/columns |
| TC_EQ_CREATE_001 | Create equipment with valid mandatory data |
| TC_EQ_CREATE_003 | New Equipment button opens the create form |
| TC_EQ_FILTER_001 | Core search/filter by TPS ID |
| TC_EQ_SPLINK_002 | Core linking of a spare part |
| TC_EQ_E2E_001 | Happy-path create, link, save, search, delete |

## Regression
All other tests in the 7 spec files (49 total tests in module, incl. the 7 smoke).

## Untagged files
None (no zz-* files in this module). setup.ts is a helper.

## skip / fixme
None.
