# Users module: smoke / regression plan

Tags: describes carry `@regression @users`; smoke tests also carry `@smoke`.

## Smoke (6)
| Test | Why |
|---|---|
| TC_USR_001 | Users page opens with 3 tabs |
| TC_USR_002 | Each tab loads its list |
| TC_USR_010 | Create a Plant Owner user (Entry A) |
| TC_USR_011 | Create an External user (Entry A) |
| TC_USR_014 | Create a Plant Owner user (Entry B) |
| TC_USR_018 | Manage Account screen opens with Save Changes |

## Regression
All other tests in the 6 spec files (39 total tests in module, incl. the 6 smoke).

## Untagged files
None (no zz-* files). setup.ts is a helper.

## skip / fixme (conditional test.skip inside body, not smoke)
TC_USR_030 (no Disable control), TC_USR_035 (depends on TC_USR_034), TC_USR_039 (no Engineer creds / not exposed). Negative file is regression only.
