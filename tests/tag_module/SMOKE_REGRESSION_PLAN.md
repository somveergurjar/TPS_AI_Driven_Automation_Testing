# Tag module: smoke / regression plan

Run: `npx playwright test --project=chromium --grep "(?=.*@smoke)(?=.*@tag)"`

## Smoke (5)
| Test | Why |
|---|---|
| tag-list-ui TC-01 list UI and columns | module opens |
| tag-create-delete-persistence TC-10 create tag | core create |
| tag-create-delete-persistence TC-11 delete tag | core delete |
| tag-filters TC-03 prefix filter | core search |
| tag-modal-validation TC-06 New Tag modal opens with fields | entry to create |

## Regression
60 tests in 9 files (all, including smoke). tag-comprehensive-automation has 4 describes, each tagged.

## Not smoke
Negative/edge cases (TC_TAG_014-032), performance, demo and duplicate-coverage files (tag-demo, tag-positive-testcases, tag-test-cases-033-038, tag-e2e-flow).

## Untagged
None. No skip/fixme.
