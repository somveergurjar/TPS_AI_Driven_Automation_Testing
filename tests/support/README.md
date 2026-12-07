# Shared code — use this before writing your own

| Need | Use | Where |
|---|---|---|
| Base URL, login URL, page URLs, timeouts | `ENV.baseUrl`, `ENV.loginUrl`, `ENV.urls.*`, `ENV.timeouts.*` | `config/env.ts` |
| Credentials for any role | `ENV.roles.<role>` (`superAdmin`, `engineer`, `pd`, `clientAdmin`, `external`, `affiliate`, `epc`, `installation`, `workshop`, `globalAgent`, `partner`, `expert`) | `config/env.ts` |
| Login form selectors | `ENV.loginSelectors` | `config/env.ts` |
| Log in as a role (retries, handles the flaky dev login) | `await loginAs(page, 'engineer')` | `tests/support/loginFlow.ts` |
| Log in with explicit credentials, retrying | `loginWithRetry(page, email, password)` | `tests/support/loginFlow.ts` |
| Log in and wait for the app to settle (what module helper classes call) | `loginAndSettle(page, email?, password?)` | `tests/support/loginFlow.ts` |
| Raw login prefix, caller does its own waiting/verification | `performLogin(page, { email, password })` | `tests/support/loginFlow.ts` |
| Is a role configured in `.env` | `hasCreds('engineer')` | `tests/support/loginFlow.ts` |
| The designated test project (id / number / name) | `ENV.testProject` — change the pointer there only | `config/env.ts` |
| Backend API base URL | `ENV.apiUrl` | `config/env.ts` |
| Be a role and call the API in one line | `const sa = await apiAs(browser, 'superAdmin'); await sa.api.get('/api/...')` | `tests/support/api.ts` |
| Authenticated API calls (reads free; writes need a reason, `API_READONLY=1` blocks them) | `new Api(request, token)` → `.get()`, `.write(method, path, data, reason)` | `tests/support/api.ts` |
| Read the bearer token the app sends | `watchToken(page)` before login | `tests/support/api.ts` |
| Scratch (zz-) scripts: result line, masked screenshot, JSON dump | `rec`, `shot`, `saveJson`, `maskEmails`, `flat` — output goes to `SHD` | `tests/support/scratch.ts` |
| Wait for a page to stop changing | `waitForStable` | `tests/support/waitForStable.ts` |

## Rules

1. Never read `process.env` in a spec for credentials or URLs — go through `ENV`.
2. Never write a new `login()`. A module's `setup.ts` class method is `loginAndSettle(this.page, …)`.
3. Never hard-code the project number, the API URL, or `https://dev.liveaccess.ai/...`. Add the route to `ENV.urls` and use that.
4. New role account → add it to `ENV.roles` and `.env.example`, nowhere else.
5. Module-specific selectors and page actions stay in that module's `setup.ts`; anything used by two modules moves here.
6. Specs that change shared live state (suspend users, edit project personnel) must be run with `--workers=1`.


> **zz probe scripts (moved here 24 Nov 2026):** see [ZZ_SCRIPTS_MOVED.md](ZZ_SCRIPTS_MOVED.md) for what each one covers and its re-run command.
