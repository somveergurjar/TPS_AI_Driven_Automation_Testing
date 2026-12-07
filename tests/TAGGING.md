# Test grouping: smoke and regression

Same idea as TestNG groups. Tags go in the test definition and a run picks them with `--grep`.

| Tag | Meaning |
|---|---|
| `@smoke` | Critical business flow / basic functionality. If one fails, the build is not worth testing further. Fast and self-contained. |
| `@regression` | Must still pass whenever a new build ships. **Every `@smoke` test is also `@regression`.** |
| `@<module>` | Module tag: `@controlled_drawings`, `@spare_quotation`, `@documents`, `@notification`, ... |

Probe, explore, evidence-capture and cleanup scripts carry no tag, so no suite run picks them up.

## Writing a tag
```ts
test('Create project with valid data', { tag: ['@smoke', '@regression', '@documents'] }, async ({ page }) => { ... });
test.describe('Duplicate upload guard', { tag: ['@regression', '@documents'] }, () => { ... });
```

## Running
```
npm run test:smoke                 # all modules, smoke
npm run test:regression            # all modules, smoke + regression
npm run test:smoke:cd              # one module: cd, sq, doc, notif, client, login, tag, po, ext, eq, users
npm run test:regression:sq
```

Each module folder has a `SMOKE_REGRESSION_PLAN.md` with the reviewed smoke list and the reason for each pick.
