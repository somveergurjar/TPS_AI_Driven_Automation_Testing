# Purchase Guidance View — test cases (Overall Equipment list)

New feature from the client document of 17 Nov 2026 ("1. Use the Existing Overall Equipment List"). Spec: [purchase-guidance-view.spec.ts](purchase-guidance-view.spec.ts). Bug card: BC-CD-PG in `user-stories/bug-cards/controlled_drawings.md`. Registry row: `tests/TASK_REGISTRY.md`.

Designated project **2609-01** only. Roles: Super Admin, TPS Engineer, PD, External, Client Admin.

## Status of this suite (18 Nov 2026)

| Item | State |
|---|---|
| Feature on dev when testing started | Live (view selector, 19+1 columns, Edit Purchase Data, Bulk Edit, history, `PATCH /api/projects/{id}/equipment/purchase`) |
| Feature on dev later the same day | **Gone.** Selector and Edit Purchase Data no longer render; `GET /api/projects/43/equipment/purchase/options` = 404 for Super Admin; project equipment list no longer carries `purchaseStatus`, `isWriteLocked`, `purchaseFieldSources`. A dev redeploy rolled it back or overwrote it. |
| What was proven while it was live | Rows marked **LIVE** below (manual probes, `zz-purchase-guidance-explore*.spec.ts`) |
| What is written but not yet run against the live feature | Rows marked **AUTO** (`purchase-guidance-view.spec.ts`). The spec first checks the backend is deployed and reports `PG-ENV BLOCKED` instead of false failures. Re-run it when the build is back. |

The 75 FAILs printed by the first full API run were all HTTP 404s from the missing backend; they are not product findings and are not counted anywhere.

## Spec vs build (what the client asked, what was built)

| Client document | Built | Verdict |
|---|---|---|
| Keep Overall Equipment List, no separate Procurement Register/Dashboard | No such sidebar item or tab; view lives inside Overall Equipment | matches (LIVE) |
| Selectable view: Equipment View / Purchase Guidance View | Two buttons, default Equipment View | matches (LIVE) |
| 19 columns in the given order | All 19 present in that order | matches (LIVE) |
| (not mentioned) | extra column **PURCHASE STATUS** between Model Information and Ordered | needs confirmation |
| (not mentioned) | **Edit Purchase Data** mode, Bulk Edit, Review & Save, per-row history, frozen-revision lock | needs confirmation (document describes a view, not editing) |
| Same underlying records, no duplicate entry | Same API rows; values saved in Purchase view appear in Equipment View and in the System-level revision API | matches (LIVE, API) |
| Switching views must not affect existing list | Equipment View columns identical to the pre-feature set except PURCHASE STATUS | matches (LIVE) |

Open questions from the client's own comment (Q1): which equipment appears (latest active P&ID only? Draft P&IDs? what happens to a PO when a P&ID revision removes an ordered item). Not testable yet: needs a second System revision; the build shows rows of the latest revision per system only (observed), removal behaviour is unknown.

## Findings (LIVE, before the rollback)

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| F-PG-01 | **High** | **PO Date is not stored.** Save returns `200 {succeeded:true, updatedFields:1}`, history logs `null -> 2026-11-18`, but `poDate` stays `null` in both `GET /api/projects/43/equipment` and `GET /api/revisions/{R}/equipment`. Reproduced 3 times on 3 rows with ISO `yyyy-MM-dd` and a PO No. present. | explore5/7/8 |
| F-PG-02 | Medium | After such a save the grid shows `-` with an **Override** badge in the PO Date cell (value gone, marker stays). | screenshot pg_editor_PO_DATE |
| F-PG-03 | Medium | **Ordered** never changes: not editable in Purchase view, and saving Purchase Status = `Ordered` (with a PO No.) leaves Ordered = NO. Nothing visible sets it. | explore7 |
| F-PG-04 | Low | Header counter shows "100 records" until the list is scrolled; column filters only search rows already loaded, so filtering for a tag beyond row 100 says "No items found matching your filters". Same in Equipment View (pre-existing). | explore3 |
| F-PG-05 | Low | Text inputs cap at 150/150/305/305/550 characters (maxlength) but the server limits are 100/100/255/255/500. The inline message ("Remarks can be at most 500 characters (520 entered)") and the server agree, so users are protected. | explore6/9 |
| F-PG-06 | Low | Escape does not close the Bulk Edit modal (Cancel does). | explore9 |
| F-PG-07 | Low | Client Admin account is not assigned to 2609-01: project list shows only 2607-04, equipment list and PATCH return 403. `GET .../purchase/options` returns 200 to that user for any project id (static metadata, harmless). Client Admin behaviour on the designated project cannot be tested. | explore5 |
| F-PG-08 | Info | `PATCH` with an empty `changes` list returns 200 (no-op); display text is upper-cased by the grid (e.g. `NO`, `ÜNÏÇØDÉ`). | explore5/6 |

## Test cases

Legend: **LIVE** proven by a probe while the feature was deployed. **AUTO** automated in the spec, not yet run live. **n/a** needs data or access we do not have.

### A. View selector and columns (UI)

| ID | Case | Roles | State |
|---|---|---|---|
| PG-UI-01 | No separate Procurement Register / Dashboard in sidebar or project tabs | SA | LIVE + AUTO |
| PG-UI-02 | Both buttons "Equipment View" and "Purchase Guidance View" inside Overall Equipment | SA, Eng, PD, Ext | LIVE + AUTO |
| PG-UI-03 | Default view is Equipment View, active button styled | SA | LIVE + AUTO |
| PG-UI-04/08 | Subtitles: "Consolidated equipment list…" / "Purchase guidance from latest active P&ID revisions" | SA | LIVE + AUTO |
| PG-UI-05/06 | 19 spec columns present, in the client's order | SA, Eng, PD, Ext | LIVE + AUTO |
| PG-UI-07 | Columns not in the document (PURCHASE STATUS) reported | SA | LIVE (observation) |
| PG-UI-09 | Columns picker absent in Purchase view | SA | LIVE (observation) |
| PG-UI-10/11/12 | Purchase CSV has the 20 grid columns, all rows (not first page only), contains own rows | SA, Eng, PD, Ext | AUTO (CSV downloads LIVE: `purchase-guidance-43.csv`) |
| PG-UI-13 | Three rapid round-trips between views, no console errors | SA | AUTO |
| PG-UI-14..20 | Tag filter, no-match text, case-insensitive, wildcard characters, Reset Filters, sort asc/desc, filter kept/reset on switching view | SA | AUTO (tag filter + no-match LIVE) |
| PG-SSOT-count/rows/values | Same row set and same values for all shared columns in both views | SA | AUTO |
| PG-UI-view-persist | Selected view after full reload | SA | AUTO (observation) |

### B. Edit Purchase Data, Review & Save, Bulk Edit (UI)

| ID | Case | State |
|---|---|---|
| PG-EDIT-01/02 | Banner text; Bulk Edit/Undo/Discard All/Review & Save disabled when nothing pending | LIVE + AUTO |
| PG-EDIT-ro-* | TAG NO, SIN, Model, Ordered, TPS ID, P&ID, Manufacturer cells are read-only | LIVE (Ordered, SIN, Tag) + AUTO |
| PG-EDIT-03..09 | Pending marker "Unsaved", count on button, nothing sent before confirm, Review dialog content, Keep Editing, Undo, Discard All | LIVE (3,6,7,8) + AUTO |
| PG-EDIT-10..16 | 8 changes on 2 rows: dialog count, toast "Saved 8 changes on 2 rows.", one PATCH with `expectedOldValue` per change, API read-back, grid refresh with Override badge | LIVE (single change) + AUTO |
| PG-EDIT-17..20 | Same value = no change; clear text value; Review shows Current -> New | AUTO |
| PG-HIST-ui | History dialog columns (Date GMT+8, User, P&ID Rev, Field, Old, New, Source, Override reason) and entry | LIVE + AUTO |
| PG-SSOT-ui | Value saved in Purchase view appears in Equipment View | AUTO |
| PG-BULK-01..10 | Select rows, modal (Field, New value, Apply to N rows), 10 fields listed, pending not saved, Cancel, Escape, select-all, Clear | LIVE (modal) + AUTO |
| PG-EDIT-exit-pending / tabswitch | Close edit mode or switch tab with pending changes | AUTO (observation) |
| PG-LOCK-ui / select | Frozen-revision row: lock icon + tooltip, no editor, checkbox state | LIVE + AUTO |

### C. Validation (UI inline + API) — must match the existing wording ("… can be at most N characters (M entered)")

| ID | Case | State |
|---|---|---|
| PG-VAL-ui-po101 / shipFrom / shipTo / deliveryAddress / remarks | N+1 characters: inline message, Review & Save disabled | LIVE (Remarks 520) + AUTO |
| PG-VAL-ui-status-options / yesno-options | 7 statuses + "– Not set –"; Yes/No without blank | LIVE + AUTO |
| PG-VAL-ui-date-future | Calendar greys out days after today | LIVE (screenshot) + AUTO |
| PG-VAL-\<field\>-max / over | API boundaries: PO 100/101, Ship From 100/101, Ship To 255/256, Delivery 255/256, Remarks 500/501; stored value unchanged on refusal | LIVE (all 10) + AUTO |
| PG-VAL-status-* | each of the 7 statuses accepted, `Bogus` refused with allowed list, case, clear | LIVE + AUTO |
| PG-VAL-\<yes/no\>-* | Yes/No accepted, "Maybe" refused, null refused (cannot be cleared), JSON boolean = 400 | LIVE + AUTO |
| PG-VAL-date-* | PO Date needs a PO No. ("A PO Date needs a PO No."), bad formats refused, future/1800 (observation) | LIVE (needs-PO, bad formats) + AUTO |
| PG-DATE-persist / -revision-api / -ui-persist | **Valid PO Date must be stored and shown** (F-PG-01) | LIVE (fails) + AUTO |
| PG-VAL-readonly-* | tagNumber, modelInformation, ordered, revisionId, SIN, tpsId refused "is not an editable purchase field" | LIVE (3) + AUTO |
| PG-VAL-id-* / unknown-field / null-changes / malformed / max-2000 | unknown ids -> notFound, 2,001 changes refused ("Save at most 2,000 at a time") | LIVE + AUTO |
| PG-VAL-trim / whitespace-only / html-stored / unicode / newline / sql-text | text handling | LIVE (html, unicode) + AUTO |
| PG-UI-xss | HTML-looking Remarks shown as literal text, no script runs | AUTO |

### D. Concurrency, atomicity, security (API)

| ID | Case | State |
|---|---|---|
| PG-CONF-stale | stale `expectedOldValue` -> 422 conflict "was changed by someone else… Refresh the list", nothing overwritten | LIVE + AUTO |
| PG-CONF-idempotent | same value = no-op, no history row | AUTO |
| PG-CONF-ui / -message | a second user saves first, UI save does not overwrite and tells the user | AUTO |
| PG-ATOM-mixed / multi / dup | one bad row rejects the whole save; 4 changes on 3 rows; same cell twice | LIVE (mixed) + AUTO |
| PG-SEC-mass-assign | extra properties (source, revisionId, isWriteLocked) ignored | AUTO |
| PG-SEC-cross-project | own row id sent to another project is refused | AUTO |
| PG-SEC-anon-* | no token -> 401 on options, list, history, PATCH | LIVE (options, list, PATCH) + AUTO |
| PG-API-method-* | PUT/POST/DELETE on the purchase endpoint -> 405 | LIVE (PUT, POST) + AUTO |
| PG-API-01..08 | list fields, cursor paging, no duplicates, options contract | LIVE + AUTO |
| PG-HIST-shape / order / source / unknown | history contract, newest first, source "User" | LIVE + AUTO |
| PG-LOCK-api / flag | frozen row: `isWriteLocked=true`; identical-value PATCH probe only (a real write on a frozen row is not attempted: house rule, no own frozen System) | LIVE flag; AUTO probe |

### E. Roles

| Role | API | UI | State |
|---|---|---|---|
| Super Admin | read + write | full | LIVE + AUTO |
| TPS Engineer | read + write (reached conflict check, not 403) | selector, edit, history name | LIVE (API) + AUTO |
| PD | read + write | selector, Edit button | LIVE (API) + AUTO |
| External | read 200, PATCH **403** | Edit button must be hidden | LIVE (API) + AUTO |
| Client Admin | list **403**, PATCH 403 (not assigned to 2609-01) | **BLOCKED**: project not visible | LIVE (API); UI blocked |
| No token | 401 | – | LIVE |

### F. Regression of the existing module

| ID | Case | State |
|---|---|---|
| PG-REG-01 | Equipment View keeps its full column set | LIVE (every header recorded while the feature was live is still there; only PURCHASE STATUS is gone with the feature, no new header) + AUTO |
| PG-REG-02/03/06 | Columns, Export CSV, Reset Filters, column filters still there; no Edit Purchase Data in Equipment View | AUTO |
| PG-REG-04/05/07 | Equipment View loads all rows by scroll, CSV rows = list rows, switching back restores the grid | AUTO |
| PG-REG-tab-* | Documents, Drawings, Approvals tabs still load | AUTO |
| PG-REG-taglink / detail | Tag No link still opens equipment detail | AUTO |
| existing specs | `point220-equipment-export-csv-full-list.spec.ts` (Equipment tab export) re-run after the feature is back | pending |
| Existing Edit/Add Equipment form limits for PO/Ship/Remarks vs the new limits | compare maxlength | **not done** (navigation to the system equipment tab timed out in the probe) |

## Re-run

```
SHD=<tmp> npx playwright test tests/controlled_drawings_module/purchase-guidance-view.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
```
Optional `PG_ONLY=api|ui-sa|ui-roles`, `PG_CLEAN=1` (tries to delete the QA PG system at the end). First line printed is `PG-ENV`; if it says BLOCKED the build is not deployed. Verdict lines: `PG-VERDICT-API`, `PG-VERDICT-UI-SA`, `PG-VERDICT-UI-<role>`.

Own data: system `QA PG <n>` (currently 2609-01-P42, rev 186, equipment QPG-ABV001..006, ids 10696-10701) is reused on every run; purchase values on those rows are reset to blank at the start and end of each block. Probe scripts kept (read-only unless noted): `zz-purchase-guidance-explore.spec.ts` .. `explore10`; explore3/5/6/7 write only to the QPG rows.
