# Login module: smoke / regression plan

Run: `npx playwright test --project=chromium --grep "(?=.*@smoke)(?=.*@login)"`

## Smoke (2)
| Test | Why |
|---|---|
| TC_LOGIN_001 Super Admin valid login | login works |
| TC_LOGIN_002 Client/Affiliate valid login | login works for client role |

## Regression
5 tests in 2 files (all, including smoke).

## Not smoke
web-registration.spec.ts (TC_REG_001-003): serial, email-dependent, skipped when REG_EMAIL_BASE is unset; TC_REG_003 is `test.fail` (known gap AM12.3).

## Untagged
None.
