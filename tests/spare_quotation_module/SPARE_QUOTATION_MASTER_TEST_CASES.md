# Spare Part Quotations — Master Rules, Open Questions and Test Cases

Last updated: 2026-10-27 · Module: **Spare Part Quotations** (menu "Spare Quotes" for TPS, "Spare Parts" for customers) · Environment: dev (`https://dev.liveaccess.ai`), API `tps-api-development-…azurewebsites.net` · **Test project: 2609-01 / SG_INSURE'S_AUTOMATION (project id 43)** — the only project this suite may create or change anything on (user instruction 2026-10-27, "SG automation").

This is the single place for the module's rules, open questions, findings, test cases and coverage. **Change it first when a rule changes**, then update the scripts. Scripts live next to it (see [README.md](README.md)).

> **Status in one line:** the module is already built on dev (list, New Quote dialog, builder shell, charges, override, delete, Pricing Rules, audit). Test data was missing at first (project 2609-01 had **0 equipment**); it was built on 2026-10-27 (QA spare parts S01035–S01039 on three P&IDs) and the Standard basis, adding parts, duplicates, pricing, Pending TPS Review, issue, revision and PDF were then exercised. What still cannot be tested: the customer DIY flow and its 10% discount (no customer account with a grant on 2609-01), non-active revisions (frozen), and PDF content. **242 automated checks pass today** (37 of them document a known defect and flip red when it is fixed), **90 more are written but not run** (79 need an answer, a customer account or an unfrozen non-active revision; 8 issue a quotation and run only with `SQ_ALLOW_ISSUE=1`; 3 are guards). Test data now exists on 2609-01 (section 13). **21 defects** and **51 open questions** are recorded below. Coverage numbers are in section 11.

---

## 1. Sources

| # | Source | What it gives |
|---|---|---|
| S1 | **SPARE PART QUOTE FORMAT (16 Sep 26).pdf** | The target look of the issued quotation (2 pages): layout, columns, P&ID grouping, totals block, TERMS text, footer |
| S2 | **Spare Part Quote Prototype.pdf** — original proposal (Super Admin prototype) | 7-step Super Admin flow, pricing rule "cost / 0.6", categories, summary panel |
| S3 | **TPS Ju Lin comments, 14 Oct 26** (inside the prototype PDF) | Customer DIY workflow (§1–11), TPS workflow, draft-visibility rules, answers to Q-1…Q-6 |
| S4 | **Ju Lin additions, 15 Oct 26** (red text) | Hours removed; COO EUR 250; Invoice EUR 250 for Kuwait; Minimum order fee EUR 300 below EUR 1,000; charges at the END of the quote |
| S5 | **Live dev build, observed 2026-10-27** | Menus, routes, API contract, dialogs, audit behaviour (section 4) |
| S6 | Existing project rules | Global date format `13 Aug 2026` + GMT+8 (Access Management tracker, CD Point 26); notification suite conventions |

The UI in S1–S3 is a **proposal**. Where the build differs from the documents, this file records the difference and asks (section 6) — it never decides which side is right.

---

## 2. How the module works (analysis)

### 2.1 Purpose
Let a **customer** build a spare-part quotation for their own project in a few clicks (the "DIY" flow, with an automatic 10% discount) and let **TPS** build or review quotations for any authorised customer (no automatic discount, cost price visible, freight/manual charges, override with reason, revisions, withdrawal).  Both use **one quotation engine and one reusable builder**; menus, permissions, visible fields and actions differ by role.

### 2.2 Actors
| Actor | What they do | As built (observed) |
|---|---|---|
| Customer (Client Admin, other customer roles — which? Q-SQ-21) | Request a quote, build/customise a draft, generate (issue) it, see My Quotes / My Orders | Client Admin sees menu **Spare Parts → Get Quote / My Quotes / My Orders** |
| TPS Super Admin | Everything: any customer/project, charges, overrides, review Pending TPS Review, revisions, withdraw, Pricing Rules | Sees **Pricing Rules** and **Spare Quotes → Quotations / History** |
| TPS Engineer (assigned PE/PD) | "Authorised TPS users assigned to that customer/project" may view customer drafts read-only | Sees **Spare Quotes**, not Pricing Rules; can create drafts (Q-SQ-20) |
| External / Affiliate | Not mentioned in the documents | No menu; API behaviour see F-SQ-09 |
| System | Autosave, status moves, expiry after validity, notifications, PDF | Autosave seen for charges; expiry/notifications not testable yet |

### 2.3 End-to-end flow (as documented)
```
Select Project ─► Select Quotation Basis ─┬─► Standard basis (8) ─► system loads Master-recommended parts + qty for ALL eligible P&IDs,
                                          │                         grouped under P&ID headings; filters = view only; selector hidden
                                          │      └─► "Customize This Selection" ─► confirm ─► CUSTOM SPARE PARTS SELECTION / Based on <basis>*
                                          │                                          └─► "Restore Recommended Selection" (may return to Standard)
                                          └─► Custom Selection ─► empty draft ─► P&ID (mandatory) → Supplier → Equipment Tag → Spare Part (multi)
                                                                   ─► Add Selected / Add All Filtered Parts ─► duplicate rules ─► result message
Draft (autosave) ─► Generate Quotation ─┬─► all info present ─► ISSUED (immutable snapshot, PDF, email to client, bell to Super Admins)
                                        └─► info/price missing ─► PENDING TPS REVIEW (bell to Super Admins) ─► TPS completes ─► ISSUED
ISSUED ─► EXPIRED (validity 1 month / +30 days, configurable later; bell to client)
       ─► WITHDRAWN (TPS only, incorrect/no longer valid; bell to client)
       ─► correction = NEW REVISION R01, R02 … (never overwrite)
```

### 2.4 Status model (client §10 and Q-6)
| Status | Entered when | Notification (Q-6) |
|---|---|---|
| Draft | quote started | none (and no routine notification to TPS for customer drafts) |
| Pending TPS Review | Generate pressed but required information/pricing missing | bell → Super Admins |
| Issued | Generate pressed, everything present | email to client **with PDF** + bell → Super Admins |
| Expired | validity reached (1 month; "can change later") | bell → client |
| Withdrawn | TPS marks an issued quote incorrect / no longer valid | bell → client |

API status strings seen so far: only `Draft`. `Issued` is accepted as a list filter. The other names are inferred from the document — see Q-SQ-47.

### 2.5 Data relationships the quote depends on
`Project → P&ID (system) → P&ID revision → Equipment (tag) → linked Spare Part (master catalog, with quantity per basis: 2-Year Operating, Consumable/Wear, Replacement, Overhaul, Critical, Strategic, Commissioning)`.
P&ID grouping is **derived**, never typed (Q-1). A quotation line keeps Project, P&ID and Equipment-Tag references and the PDF stays grouped by P&ID.

### 2.6 Pricing engine (as documented)
| Item | Rule | Source |
|---|---|---|
| List price / unit | from master spare part (prototype: **cost / 0.6**; latest format shows "LIST PRICE / UNIT") | S2, S1 — conflict, Q-SQ-01 |
| DIY discount | **10%** of the spare-parts subtotal, only when the **customer** builds the quote; kept after customisation; **not** for TPS-created; lost after TPS takes over (future) | S3 |
| Net price / unit | list × (1 − discount) | S1 |
| Net value | net price × qty | S1 |
| Other charges | COO signed by authorities **EUR 250 per order**; Invoice signed by authorities **EUR 250 if customer country = Kuwait**; Minimum order fee **EUR 300 if spare-parts value < EUR 1,000**; Hours **removed**; Freight separate (TPS) | S4, S3 |
| Final value | spare parts after discount + other charges | S1 |
| Currency | EUR, "EXW SUPPLIER AND IN EUR", exclusive of taxes | S1 terms |

Worked example from the format PDF (used as the arithmetic oracle for SQ-PRC-*): lines 150.00 + 40.00 + 300.50 + 450.00 + 450.00 + 2,000.00 + 1,300.50 + 560.50 = **5,251.50**; discount 10% = **525.15**; after discount **4,726.35**; other charges 500 + 250 + 250 = **1,000.00** (Hours line is now removed); final **5,726.35**. The sample's own numbers check out; the Q-1 screenshot of the same quote shows different unit prices (S0001: 1,000.00 × 3 = 3,000.00 vs 50.00 × 3 = 150.00) — **inconsistent between two sample images** (Q-SQ-02).

---

## 3. Rule register

`Built?` = observed on dev 2026-10-27: **Yes** (seen working) · **Partly** · **No/Different** · **n/t** (not testable: needs data or an issued quote) · **Future** (client marked future enhancement — excluded).

| ID | Rule | Source | Built? |
|---|---|---|---|
| R-01 | Customer selects a Project; project pre-selection from Project/System pages is **future** | S3 §1 | Yes (select); Future (preselect) |
| R-02 | "Category" is renamed **Quotation Basis**; options: All Project Spare Parts, Two-Year Operating Spares, Consumables and Wear Parts, Replacement Spares, Overhaul Spares, Critical Spares, Strategic Spares, Commissioning Spares, Custom Selection (all but Custom = Standard) | S3 §2 | Yes — 9 options, same order |
| R-03 | Changing the Basis replaces the recommended selection; confirm before removing lines; customised draft → choose clear or keep as Custom | S3 §2 | No — builder has no basis selector (Q-SQ-37) |
| R-04 | Standard basis auto-loads **all** Master-recommended parts + quantities for **all eligible P&IDs**, sorted under P&ID headings | S3 §3 | n/t (no data) |
| R-05 | Eligible P&ID = latest customer-visible Active/Approved revision; exclude Draft, Rejected, Recalled, Superseded | S3 §3 | n/t |
| R-06 | P&ID and Supplier filters only change the view | S3 §3, §5 | n/t |
| R-07 | Quantity from the P&ID/Equipment–Spare Part relationship; common parts appear separately under each P&ID | S3 §3 | n/t |
| R-08 | All Project Spare Parts: default qty 1 per P&ID occurrence unless another controlled quantity applies | S3 §3 | n/t |
| R-09 | Standard: selector and Add buttons hidden/disabled until **Customize This Selection** | S3 §3 | **Yes** — Add panel absent, banner "Recommended parts and quantities are locked. Click "Customize This Selection" above to edit." |
| R-10 | Qty change / delete / remove P&ID / add part on Standard → confirmation text with the actual basis name | S3 §3 | Partly — **Customize This Selection** opens the dialog with the exact text ("…change this quotation to "Custom Spare Parts Selection — Based on Two-Year Operating Spares." Continue?", buttons Cancel / Continue); triggering it from a quantity change / delete needs parts |
| R-11 | After confirm: editable quantities, removable parts/P&IDs, addable parts; label **CUSTOM SPARE PARTS SELECTION** + **Based on <actual basis>\*** | S3 §3 | Partly — one-line label "Two-Year Operating Spares — Custom Spare Parts Selection" (Q-SQ-27) |
| R-12 | **Restore Recommended Selection** restores full Master list; may return to Standard | S3 §3, §9 | Yes on an empty draft — returns to Standard at once, **no confirmation** (toast "Restored to the recommended selection"); with parts n/t (Q-SQ-48) |
| R-13 | 10% DIY discount continues after customisation | S3 §3 | n/t |
| R-14 | Custom Selection: empty draft, cascading filters + selector enabled, add/remove/qty free, **Add Selected** and **Add All Filtered Parts** | S3 §4 | Yes (empty draft, buttons present, disabled until a P&ID) |
| R-15 | Filter order Basis → P&ID → Supplier → Equipment Tag → Spare Part; Project/Basis/P&ID mandatory; Spare Part disabled until a P&ID; Supplier/Tag optional and limited to the P&ID; parts limited to the P&ID | S3 §5 | Partly (disabled states seen; options n/t) |
| R-16 | Spare Part field searchable by TPS ID, supplier part number, description; multi-select | S3 §5 | n/t (placeholder text matches) |
| R-17 | Different P&ID: allowed, info message "This part is also included under P&ID P01. Total quotation quantity after adding: 2."; shown separately | S3 §7 | n/t |
| R-18 | Same P&ID: no second line; prompt "This spare part already exists under P&ID P01 with quantity 1. Do you want to add another 1 and change the total quantity to 2?" with **Increase to 2 / Keep Quantity 1 / Cancel** | S3 §7 | n/t |
| R-19 | Headings "Same Part, Different P&ID" and "Same Part, Same P&ID" precede the two cases | S3 §7 | n/t |
| R-20 | Add Selected → individual duplicate warning; Add All Filtered → one summary; existing quantities unchanged unless confirmed | S3 §7 | n/t |
| R-21 | After adding: grouped under P&IDs, totals updated, "Already in Quote" marker, filters kept, message "12 parts added, 2 quantities updated and 1 part skipped." | S3 §8 | n/t |
| R-22 | Autosave; leaving the page keeps the draft; missing price/information → **Pending TPS Review**, never auto-issued | S3 §8 | Partly — charge changes persist; Pending n/t |
| R-23 | Issued quote cannot be cleared or deleted; cancel = Withdrawn, history kept | S3 §8 | n/t |
| R-24 | Draft actions — both modes: Delete Draft, Reset Filters; custom/customised only: Undo Last Add, Remove line, Remove all lines under a P&ID, Clear Quote; Standard-origin only: Restore Recommended Selection | S3 §9 | Partly — Delete Draft, Reset Filters, Clear Quote, Restore present; Undo/Remove n/t |
| R-25 | A Standard quote must not allow removals while labelled Standard | S3 §9 | n/t |
| R-26 | Every destructive action on several lines needs confirmation | S3 §9 | Yes for Clear Quote and Delete Draft |
| R-27 | Generate Quotation → immutable issued snapshot; later change = new revision R01…; statuses Draft / Pending TPS Review / Issued / Expired / Withdrawn | S3 §10 | n/t (issue is irreversible — guarded) |
| R-28 | Save Draft (plus autosave); Generate Quotation (validates; missing → Pending TPS Review); **Export PDF only after Issued** | S3 §10 | Partly — Save Draft sends no request and shows nothing (observation); Export PDF correctly absent in Draft |
| R-29 | Customer UI and the issued quotation mirror "SPARE PART QUOTE FORMAT (16 Sep 26)" | S3 §11 | n/t |
| R-30 | One reusable builder, role-based permissions | S3 TPS | Yes (one builder; role differences = access defects F-SQ-09) |
| R-31 | TPS: any authorised customer/project; create on behalf; view cost price; freight, standard and manual charges; review missing-info quotes; revisions/withdraw; override price/discount only with permission | S3 TPS | Partly (create on behalf, freight/manual, override seen; cost price n/t) |
| R-32 | 10% DIY discount only for customer-created quotes; TPS-created none | S3 TPS | Yes for TPS-created (discount 0); customer path n/t |
| R-33 | TPS may view a customer's draft read-only, marked **Customer Draft**; only authorised TPS assigned to that customer/project; no edit/price/issue/submit without Take Over (**future**); viewing does not affect discount | S3 TPS | Partly — SA cannot delete a customer draft (403) ✔; label/visibility n/t |
| R-34 | No routine notifications to TPS for customer drafts; TPS notified only when a quote is submitted for review or help is requested | S3 TPS | n/t |
| R-35 | P&ID grouping derived from Project → P&ID → Equipment Tag → Linked Spare Part; never assigned manually; same for customer and TPS; user cannot assign a part to an unrelated P&ID | Q-1 | n/t (API tamper test SQ-CUS-11) |
| R-36 | Non-spare charges come from a fixed list in **Pricing Rules**; COO + Invoice unit charge and default qty 1 predefined; customer sees qty/rate/total, cannot edit; TPS may override **with a reason**, recorded in the audit log; Freight separate | Q-2 | Yes (rules table, default COO line, override + reason + audit) |
| R-37 | Hours removed; COO = EUR 250 per order; Invoice = EUR 250 for customers with country = Kuwait; Minimum order fee: below EUR 1,000 → EUR 300, else none | S4 | Partly — values match; Invoice/Minimum not triggered yet (Q-SQ-08/09) |
| R-38 | Extra charges at the **end** of the quote (not the beginning) | S4 | n/t (PDF); builder summary lists them after the parts |
| R-39 | Menus — customer: Management > Spare Parts: Request a Quote / My Quotations / Orders / History; TPS: Master Data > Spare Parts: Spare Parts / Spare Part Quotations / Pricing Rules / Orders / History | Q-4 | **Different** — see F-SQ-12, Q-SQ-23 |
| R-40 | Project/System entry points are **future**; the builder must accept a preselected Project and optional P&ID later; lines keep Project/P&ID/Equipment-Tag; PDF grouped by P&ID | Q-4 | Future / n/t |
| R-41 | Cost of equipment is not needed in a spare-part quotation | Q-5 | Yes — no cost field in the API response |
| R-42 | Notifications: Draft none; Pending → Super Admins (bell); Issued → client email+PDF and Super Admins (bell); Expired → client (bell); Withdrawn → client (bell) | Q-6 | n/t |
| R-43 | PDF content and layout (title, header block, columns, P&ID groups, line text, totals block, TERMS, footer lines) | S1 | n/t |
| R-44 | Quote validity: "+30 days issue date" on the PDF vs "1 month" in the comments | S1 vs S3 | n/t — Q-SQ-04 |
| R-45 | Take Over Draft, reason + audit on takeover, TPS-assisted quotation, customer informed of takeover | S3 TPS | **Future** — excluded from this phase |

---

## 4. As-built observations (dev, 2026-10-27)

### 4.1 Menus and routes
| Role | Menu | Route |
|---|---|---|
| Super Admin | **Pricing Rules** (top-level, under Master Data) | `/pricing-rules` |
| Super Admin, Engineer, PD-Engineer | **Spare Quotes** ▸ **Quotations** · **History** | `/spare-parts/quotations` · `/spare-parts/orders-history` |
| (builder) | — | `/spare-parts/quote/{id}` |
| Client Admin | **Spare Parts** ▸ **Get Quote** · **My Quotes** · **My Orders** | `/spare-parts/request-quote` · `/spare-parts/my-quotations` · `/spare-parts/orders-history` |
| External, Affiliate | none | — |

Page titles: "Spare Part Quotations", "Orders / History", "Request a Quote", "My Quotations", "Pricing Rules" (subtitle "Charge Configuration • 3 rules").

### 4.2 API contract (all under `/api/spare-part-quotes`)
| Call | Body / query | Result |
|---|---|---|
| `GET ?pageSize=&status=&lastId=` | status e.g. `Issued` | `{items[], hasMore, lastId, pageSize}`, **oldest first** |
| `GET /{id}` | — | full quote: `quoteNumber PQnnnn`, `revNo`, `status`, `quotationBasis`, `isCustomised`, `createdByRole TPS/Client`, client address fields (`clientCountry`), `pidGroups[]`, `chargeLines[]`, `sparePartsSubtotal`, `discountAmount`, `sparePartsTotalAfterDiscount`, `otherChargesTotal`, `finalQuotationValue`, `withdrawnReason`, `issuedAt`, `expiresAt` |
| `POST /` | `{projectId, quotationBasis}` | 200 + quote (status Draft, R00, default COO line) |
| `DELETE /{id}?revisionId=` | — | 204 |
| `PUT /{id}/charges/{chargeLineId}/override` | `{unitCharge, reason}` | 200 + quote |
| `POST /{id}/charges/manual` | `{chargeType: Freight\|ManualCharge, description, unitCharge}` | 200 + quote |
| `POST /{id}/clear` | — | 204 |
| `POST /{id}/customize?revisionId=` · `POST /{id}/restore-recommended?revisionId=` | — | 204 / 200; customise sets `isCustomised: true` and keeps `quotationBasis`. Observed: customise twice → 204, customise a **Custom Selection** draft → 204, restore a never-customised draft → 200 (all accepted; Q-SQ-48) |
| `GET /eligible-parts?projectId=&forRevisionId=` | — | array (empty for 2609-01) |
| `GET /pricing-rules` · `PUT /pricing-rules/{id}` | — | rules `{pricingRuleId, ruleType, unitCharge, defaultQty, conditionField, conditionValue, thresholdAmount, isActive}`; **PUT exists although the screen is read-only** |

`quotationBasis` values: `AllProjectSpareParts`, `TwoYearOperating`, `ConsumableWearPart`, `Replacement`, `Overhaul`, `Critical`, `Strategic`, `Commissioning`, `CustomSelection`. Charge types: `CooSignedByAuthorities`, `InvoiceSignedByAuthorities`, `MinimumOrderFee`, `Freight`, `ManualCharge`. Quote number is a **global counter** (`PQ0002` → `PQ0172` during the first test day), never reused after a delete; the screens show `<project>-PQnnnn (R00)`.

### 4.3 Dialogs and texts (verbatim)
- **New Spare Part Quote**: `1. SELECT PROJECT` (typeahead "Search projects…", suggestion `2609-01 — SG_INSURE'S_AUTOMATION`), `2. SELECT QUOTATION BASIS`, buttons Cancel / **Start Quote** (disabled until a project is chosen).
- **Builder header**: `2609-01-PQ0003` + badge `Draft`, subtitle = basis label (`Custom Selection`; for a customised standard quote `Two-Year Operating Spares — Custom Spare Parts Selection`). Buttons: Restore Recommended Selection (standard-origin only), Clear Quote, Delete Draft.
- **Add Spare Parts** panel: `ALL P&IDS`, `ALL SUPPLIERS`, `ALL EQUIPMENT TAGS`, search "Search TPS ID, supplier part no, description…", **Add Selected (0)**, **Add All Filtered Parts**, **Reset Filters**; hint "Select a P&ID above to see its spare parts."; empty state "No spare parts added yet."
- **Summary**: Spare Parts Subtotal (before discount) · Spare Parts Total (after discount) · charge lines (each with **Override**, badge `OVERRIDDEN`) · Final Quotation Value · **Add Charge (Freight / Manual)** · **Save Draft** · **Generate Quotation**.
- **Override**: title `Override: <charge>`, `NEW AMOUNT (EUR)` (number, min 0, step 0.01), `REASON (REQUIRED)`, button **Override Charge** (disabled until a reason). Toast "Charge overridden".
- **Add charge row**: type list `Freight` / `Manual Charge`, `Amount (EUR)`, **Add**, **Cancel**.
- **Clear Quote**: "This removes all spare part lines but keeps the draft itself." **Delete Draft**: "This cancels the draft entirely. This cannot be undone from here."

### 4.4 Audit Log (what the module writes today)
Module **Spare Part Quotes**; sections **Charge Override** and **Pricing Rules**; actions **Override Charge Line** and **Update Pricing Rule** (vocabulary also contains **Create Revision**). Row fields: project, entity, `contextData` = `Quote PQ0001 (R00)`, `auditData` = `Unit charge: 250.00 -> 2,500.00. Reason: test`. Full table in section 9.

---

## 5. Findings (defects and observations, not yet in PMS — ask the user for an assignee first)

Severity is a tester's view. "Marker" = the `test.fail()` that documents it in the scripts (turns red when fixed — then delete the marker).

| ID | Sev | Finding | Evidence | Marker / test |
|---|---|---|---|---|
| **F-SQ-01** | High | `POST /spare-part-quotes` accepts **any** `quotationBasis` string (`Foo`, `Custom Selection`, empty, whitespace, `'; DROP TABLE…`, `<script>…`, 10 000 characters) → 200; stored and shown raw in the list | SQ-NEG-04/05/08–12 | `KNOWN` map in sq-quote-api |
| **F-SQ-02** | High | Missing, `0`, negative or non-existent `projectId` → **HTTP 500** (unhandled) instead of 400/404 | SQ-NEG-03/13/14/15 | same |
| **F-SQ-03** | Low | Model-binding errors (400) expose .NET type names and DTO field names (`System.Nullable…`, `$.projectId`, `dto`) | SQ-SEC-05 | `test.fail` |
| **F-SQ-04** | High | Override accepts **negative**, **missing** (becomes 0), `1e15` amounts and a 20 000-character reason; only the UI blocks them (input `min=0`). A negative override drives the quote total negative | SQ-CHG-02 | `OVERRIDE_KNOWN` |
| **F-SQ-05** | Low | Override with the **same** amount (250 → 250) and a 2-character reason is accepted and audited as a change | SQ-CHG-07, SQ-AUD-13 | observation |
| **F-SQ-06** | **Critical** | **Charge-line ownership is not checked**: `PUT /quotes/A/charges/{line of quote B}/override` changes quote **B** (999 instead of 250); an unknown charge-line id returns 200 and does nothing | SQ-CHG-03/04 | `test.fail` |
| **F-SQ-07** | High | Manual charge accepts **negative**, **missing** (→ 0), `1e15`, 20 000-character description; unknown/reserved/`Hours` type → **HTTP 500** (reserved types COO/Invoice/Minimum should be refused) | SQ-CHG-12 | `CHARGE_KNOWN` |
| **F-SQ-08** | Medium | **Delete Draft only hides the draft**: afterwards `GET /{id}` still returns 200 (status `Draft`), override/add-charge still work, second DELETE returns 204, nothing is audited. Rule says delete "cancels the draft entirely" | SQ-API-07b | `test.fail` |
| **F-SQ-09** | **Critical** | **Access control on quotes**: (a) **External and Affiliate** receive quote rows from the list endpoint although detail returns 403; (b) a **Client Admin with no grant on 2609-01** can list/read that project's quotes, read `eligible-parts`, see them under *My Quotes*, and **create a quote on it** (`createdByRole: Client`) | SQ-SEC-10, SQ-SEC-13, SQ-CUST-03 | `test.fail` |
| **F-SQ-10** | High | `PUT /pricing-rules/{id}` accepts an **empty body** and resets the rule (unit charge 0.00, Inactive) with no validation; the screen is read-only, the API is not. (It is audited — "Unit charge: 250.00 -> 0.00 … Active: True -> False" — and was restored; found by a tester probe at 08:33 UTC, restored by 08:5x UTC. Two audit rows exist for it.) | probe | SQ-AUD-50 (guarded) |
| ~~F-SQ-11~~ | — | **RETRACTED 2026-10-27.** I first thought a Standard draft lacked *Customize This Selection*; that came from PQ0002, which someone had already customised. A fresh Standard draft behaves as specified: Customize button, lock banner, no Add panel, no Restore, no Clear. The only remaining difference is the one-line customised label (Q-SQ-27) | SQ-UI-40/41/42 pass | — |
| **F-SQ-12** | Low | As built differs from the document: menus (Q-4), list date `10/27/2026` instead of `DD MMM YYYY`, status casing (`DRAFT` in the list, `Draft` in the builder), **Save Draft** sends no request and shows no feedback, **no pagination / sort / search** on the list (loads 100 oldest-first) | SQ-UI-04, SQ-UI-28, SQ-API-08 | `test.fail` (date) |
| ~~F-SQ-13~~ | — | **Resolved 2026-10-27** — project 2609-01 had 0 equipment; seeded (section 13) | SQ-DATA-00 passes | — |
| **F-SQ-14** | Low | Builder amounts have **no thousands separator** (`EUR 2500.00`, `EUR 1234567.89`); the Pricing Rules screen and the client's quote format do (`1,000.00`) | SQ-UI-26 | `test.fail` |
| **F-SQ-15** | High | Adding a line with a part that is **not linked to the P&ID**, or an unknown P&ID / part, returns **HTTP 500** (should be a clean refusal; the rule "user must not assign a part to an unrelated P&ID" is only enforced by the 500) | SQ-CUS-11 | `test.fail` |
| **F-SQ-16** | High | Line quantity **0, negative and 1 000 000 000 are accepted** (qty 0 creates a 0-quantity line; −1 goes through the "increase" prompt); the UI input only has `min=1` | SQ-CUS-13 | `test.fail` |
| **F-SQ-17** | **Critical** | **An Issued quotation is not immutable.** Override, add charge, clear, customise, **add line**, quantity edit and line removal all succeed on an Issued quote (PQ0681 went from EUR 1,351.00 to EUR 6.00 in one probe, then "Create Corrective Revision" copied the damaged content). Only delete is refused (400) | SQ-ISS-02 | `test.fail` |
| **F-SQ-18** | Low | The status badge shows the raw value **`PendingTpsReview`** (one word) instead of "Pending TPS Review"; list/builder casing also differs (`DRAFT` vs `Draft`) | zz-explore-generate | observation (Q-SQ-26) |
| ~~F-SQ-19~~ | — | *Not a defect* — I suspected the server lets a Standard draft change quantities; it refuses (4xx). Kept as a passing regression guard | SQ-STD-16 | A |
| **F-SQ-20** | Medium | `POST /{id}/issue` on an **already Issued** quote returns **200** (it returned 500 on a quote that had lost its lines) — issuing twice must be refused and must not move the issue/expiry dates | SQ-ISS-03b | `test.fail` |
| **F-SQ-21** | Medium | **Inconsistent id semantics:** GET, charges, lines, clear, issue, PDF and revisions take the **revision id** in the path; DELETE, customise and restore take the **quote id** plus `?revisionId=`. The two ids differ as soon as any corrective revision exists (my suite read the wrong quote until I found this). Every endpoint accepts *any* valid id, so passing a quote id silently acts on a different quote | zz-probe-ids | observation |
| **F-SQ-22** | Medium | Every **Issued** quote raises the same bell item for the Super Admin **twice**, seconds apart ("Quote PQ1084 (R00) was issued — 1,351.00 EUR."); Pending TPS Review raises one. Pending and Issued bell items themselves are correct | SQ-NTF-04 | `test.fail` |
| *obs* | — | Audit Log does **not** record: create draft, delete draft, add Freight/Manual charge, clear quote (Q-SQ-19). Charge override and pricing-rule change **are** recorded | SQ-AUD-20 | — |

Other observations without a defect label: `Access-Control-Allow-Origin` behaviour on the quote API (SQ-SEC-04 records it); clicking the menu entry of the page you are already on does not refresh the list; Escape handling of the New Quote dialog is recorded by SQ-UI-13.

---

## 6. Open questions (answer these and I will turn the matching cases from "observation" or "blocked" into real checks)

**Blocking — answered 2026-10-27:** Q-SQ-07 → *build the data myself* (done, section 13); Q-SQ-45 → *issuing on 2609-01 is allowed* (client mailbox not named — Q-SQ-35); Q-SQ-21 → *grant and revoke UAT NAMETEST on 2609-01* (not yet executed: that account is currently granted only on 2607-04); Q-SQ-09 → *keep the client in ITALY* (Invoice-Kuwait positive case dropped). Original wording kept below.

| ID | Question |
|---|---|
| **Q-SQ-07** | **Test data.** 2609-01 has 0 equipment, so no part can be quoted. Shall I build it (add equipment linked to spare parts on a Draft P&ID revision, then approve it to Active through the existing flow) or will the dev seed it? I need ≥ 2 Active P&IDs, ≥ 6 spare parts with quantities in every basis column, one part shared by two P&IDs, one P&ID with Draft/Recalled latest revision, parts with and without supplier/price, and part totals both below and above EUR 1,000. |
| **Q-SQ-45** | **Issuing.** "Generate Quotation" sends an email with PDF to the client and cannot be undone (only Withdrawn). May I issue quotes on 2609-01, and to which mailbox should the client email go (the project's client is ROGGER CLIFF)? Until you say yes, no test issues anything. |
| **Q-SQ-21** | **Customer test account.** The Client Admin (UAT NAMETEST) has no grant on 2609-01. May I grant it on 2609-01 (and revoke after) so the customer DIY flow, 10% discount, "Customer Draft" and TPS-read-only rules can be tested? Which other customer roles may build quotes (Client User, Plant Owner, External)? |
| **Q-SQ-09** | **Kuwait.** The Invoice charge needs a customer whose country is Kuwait. 2609-01's client ROGGER CLIFF is ITALY. Is there a Kuwait client/project I may use, or may I change the country of a test client temporarily? |

**Pricing**

| ID | Question |
|---|---|
| Q-SQ-01 | Is **List Price/Unit** = master spare-part **Price** × (1 ÷ 0.6) (prototype "cost / 0.6") or is the master price already the list price? Which field is "cost", who sees it (TPS only)? |
| Q-SQ-02 | The two sample images of the same quote show different unit prices (S0001: 50.00 vs 1,000.00). Which one is the reference? |
| Q-SQ-05 | Which master columns feed each basis (2-YEAR OPERATING, CONSUMABLE / WEAR PART, REPLACEMENT, OVERHAUL, CRITICAL, STRATEGIC, COMMISSIONING — quantities or flags)? What is "another controlled quantity" for All Project Spare Parts? |
| Q-SQ-08 | Minimum order fee: compare **before or after** the 10% discount? Exactly 1,000.00 → no fee? Does it apply to a quote with no parts (today a new draft shows only COO)? Does it apply to TPS-created quotes? |
| Q-SQ-10 | COO "EUR 250 for each order": once per quote, per revision, or per issued order? Should an empty draft already carry it (it does today)? |
| Q-SQ-11 | Extra charges "at the end of the quote": the PDF is clear, but should the **builder summary** also list them after the parts (it does) and in which order (COO, Invoice, Minimum fee, Freight, Manual)? |
| Q-SQ-12 | Who may override (Super Admin only? Engineer?) — "required permission" — minimum reason length, may the amount be 0 (waive) or higher than list? Maximum amount? |
| Q-SQ-13 | Confirm **Hours** is gone everywhere (rules screen, builder, PDF, API charge types) and that nothing similar (time-based charge) is planned. |
| Q-SQ-14 | May a charge be 0 or negative (credit)? |
| Q-SQ-15 | Override to the same value: refuse, ignore, or accept? |
| Q-SQ-16 | Freight: one line per quote or many? Is "Manual Charge" description free text (limit)? May customers ever add charges (they must not)? |
| Q-SQ-17 | Clear Quote keeps charge lines (including overridden COO and Freight). Intended? |
| Q-SQ-41 | After a part is added, do later master changes (price, link removed, part Inactive) change the draft (live) or not (snapshot at add / at issue)? |
| Q-SQ-40 | Are Inactive/Obsolete spare parts and archived equipment excluded from eligible parts? |

**Flow and rules**

| ID | Question |
|---|---|
| Q-SQ-03 | Quote number: the sample shows `P2501-01-PQ0001` (per-project counter, "P" prefix); the build shows `2609-01-PQ0172 (R00)` with a **global** counter. Which is final? |
| Q-SQ-04 | Validity: PDF says "+30 days issue date", comments say "1 month". Which? Expiry at 23:59 of which time zone? Who triggers Expired? |
| Q-SQ-06 | "Latest customer-visible Active or Approved revision" — which internal/client approval states make a revision customer-visible? |
| Q-SQ-18 | Delete Draft: real delete or hide? Should a deleted draft stay readable/editable by id (it does — F-SQ-08)? |
| Q-SQ-24 | Orders / History: only **Issued**? Or Issued + Expired + Withdrawn? What is an "order" — does accepting a quote create one (not described)? |
| Q-SQ-31 | Exactly what is "required pricing or information missing" that sends Generate to **Pending TPS Review** (part without price? missing HS code/weight? supplier missing? P&ID without equipment?) |
| Q-SQ-33 | Can an Expired or Withdrawn quote be revised? Is the previous revision auto-marked Superseded/Withdrawn when R01 is issued? |
| Q-SQ-34 | Who may create revisions (TPS only per the TPS list)? Does the customer see old revisions? Does R01 start as a Draft copy? |
| Q-SQ-37 | The builder has no Quotation Basis selector, but §2 describes changing the basis on an existing draft. Where is it supposed to be? |
| Q-SQ-38 | May a quote be started on a project in stage Draft / Quotation / Won / In Execution / Closed? |
| Q-SQ-42 | Two users on the same draft: last write wins or locking? |
| Q-SQ-44 | Which address/country does a quote use: the **client record** (ROGGER CLIFF → ITALY, copied into the quote today) or a project ship-to/delivery address? Does the copied address freeze at issue? This decides the Kuwait rule. |
| Q-SQ-46 | May an **empty** quote (no parts, only COO) be issued? |
| Q-SQ-49 | P12 shows **Awaiting File** in the UI (no drawing yet) but its revision status is **Active** and its spare parts ARE offered to quotes. Is a P&ID without an approved drawing eligible? Also: Draft/Rejected/Recalled/Superseded revisions are frozen once released, so the exclusion rule (R-05) cannot be seeded in this project. |
| Q-SQ-50 | Standard bases load **quantity-0 lines** (e.g. Strategic: S01036 ×0). Should parts whose recommended quantity is 0 be left out of the quotation? |
| Q-SQ-51 | The line table has inline-editable **List price** and **Discount %** inputs for TPS. Are those the "price/discount override only with the required permission"? Is the change audited (override of a charge is; a price/discount edit was not seen)? Which endpoints? (not captured yet) |
| Q-SQ-48 | Customise/Restore edge rules: should *Customize* be refused on a Custom-Selection draft and on an already customised one, *Restore* on a never-customised draft (all accepted today)? Should **Restore** ask for confirmation when it discards custom edits (rule "destructive actions on several lines need confirmation"; it asks nothing today)? |
| Q-SQ-47 | Exact API/status names for Pending TPS Review, Expired, Withdrawn (needed for assertions). |

**Roles and access**

| ID | Question |
|---|---|
| Q-SQ-20 | Which TPS roles may create/issue quotes: Super Admin only, or any TPS Engineer? "Authorised TPS users assigned to that customer/project" — assigned as Project Engineer/Director? May an unassigned Engineer open a customer draft? May TPS Affiliates use the module? |
| Q-SQ-22 | Should a customer see a **TPS-created draft** under My Quotes (they do today)? |
| Q-SQ-29 | Which projects does the New Quote dialog offer a customer — only those with an active access grant? |
| Q-SQ-32 | Confirm Take Over Draft, "Customer Draft" takeover audit/notification are out of this phase (tests excluded). |

**Screens, wording, format**

| ID | Question |
|---|---|
| Q-SQ-23 | Final menu names: built = customer **Get Quote / My Quotes / My Orders**, TPS **Pricing Rules** + **Spare Quotes ▸ Quotations / History**; document = customer **Request a Quote / My Quotations / Orders / History**, TPS **Master Data ▸ Spare Parts ▸ Spare Parts / Spare Part Quotations / Pricing Rules / Orders / History**. Which wording and grouping are final? |
| Q-SQ-25 | Date format in lists (`10/27/2026` today) and money format (no thousands separator today) — follow the global rule `13 Aug 2026` GMT+8 and `1,234.50`? |
| Q-SQ-26 | Status casing: `DRAFT` (list, uppercase by style) vs `Draft` (builder badge). One convention? Exact label "Pending TPS Review"? |
| Q-SQ-27 | Customised header: two lines "CUSTOM SPARE PARTS SELECTION" / "Based on Two-Year Operating Spares*" (document) vs one line (build). Which? |
| Q-SQ-28 | Save Draft: should it confirm ("Draft saved")? Today it does nothing visible. |
| Q-SQ-30 | Quotations list: order (oldest first today), pagination, search/filter by project/status/date, "Created" format? |
| Q-SQ-35 | PDF/email: file name, email subject/body, recipients (creator only? all client users of the project?), sender address. |
| Q-SQ-39 | Dashboard card **Active Quotes** shows "—": is it related to spare quotes? |

**Audit**

| ID | Question |
|---|---|
| Q-SQ-19 | Which activities must be in the Audit Log? Today: override ✔, pricing-rule change ✔. Not logged: create draft, delete draft, add Freight/Manual charge (a financial change), clear quote. Planned: customise, restore, generate/issue, revision, withdraw, expire, PDF export (the log already has a *Download* action), TPS opening a customer draft? |
| Q-SQ-36 | Confirm F-SQ-01/02/04/06/07 are defects to log (invalid basis/project/amounts accepted, 500s, cross-quote override). |
| Q-SQ-43 | Draft quotes soft-deleted by the tests stay in the database and consume numbers (the counter is at PQ0172 after one test day). Can the dev purge QA drafts, or is a number gap acceptable? |

---

## 7. Test data, preconditions and safety rules

**Fixtures.** Project 2609-01 (id 43) — client ROGGER CLIFF (country ITALY) — 20 P&IDs `2609-01-P01…P20`, **0 equipment**. Accounts from `.env`: Super Admin (`USER_*`), Engineer (`ENGINEER_*`, PE of the project), PD (`PD_*`, Kyle Chaps), Client Admin (`CLIENT_ADMIN_*`, UAT NAMETEST — **no grant** on 2609-01), External (`EXTERNAL_*`), Affiliate (`AFFILIATE_*`, Jimmy Anderson). Quote **PQ0002** (TPS, Two-Year Operating, COO line only) existed before this suite — **never touch it**.

**Safety rules the scripts follow**
1. Writes only on 2609-01 and only on drafts the script itself created; every draft is deleted in `afterAll` (customer-created drafts are deleted with the customer's own session — Super Admin gets 403).
2. **No test issues a quotation** (email + PDF, irreversible) unless `SQ_ALLOW_ISSUE=1` and the user has agreed (Q-SQ-45).
3. **No test changes a pricing rule** unless `SQ_ALLOW_RULE_WRITES=1`; that test restores the original values in `finally` and re-reads them. *(Lesson: an unguarded probe of `PUT /pricing-rules/1` with an empty body reset the COO rule on 2026-10-27; it was restored and verified — never send write probes to shared configuration.)*
4. Sidebar navigation only after login — a scripted `page.goto()` bounces the dev session to `/login`; one login per role per file; `--workers=1`.
5. Emails are verified manually (no test inbox).
6. Quote numbers and soft-deleted drafts cannot be cleaned up by the suite (F-SQ-08, Q-SQ-43).

---

## 8. Test cases

**Type:** FUN functional · POS positive · NEG negative · EDGE edge/boundary · API · SEC security · INT integration · E2E end-to-end · UI · CON consistency · AUD audit.
**Auto:** **A** automated, passing · **K** automated, documents a known defect (`test.fail`, F-SQ-xx) · **O** automated observation (records the behaviour, no verdict — a question is open) · **B** blocked (named `test.fixme` in [sq-blocked-until-data.spec.ts](sq-blocked-until-data.spec.ts); reason in brackets) · **M** manual.
The `SQ-API/NEG/CHG/SEC` cases run in [sq-quote-api.spec.ts](sq-quote-api.spec.ts), role/access cases in [sq-roles-access.spec.ts](sq-roles-access.spec.ts), screens in [sq-ui.spec.ts](sq-ui.spec.ts) and [sq-pricing-customer-ui.spec.ts](sq-pricing-customer-ui.spec.ts), audit in [sq-audit-log.spec.ts](sq-audit-log.spec.ts).

### 8.1 Access, menus, roles
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-ROLE-01 | FUN | Super Admin menu | Pricing Rules + Spare Quotes group | A | R-39 |
| SQ-ROLE-02 | FUN | Engineer and PD-Engineer menu | Spare Quotes yes, Pricing Rules no | A | R-39 |
| SQ-ROLE-03 | FUN | Client Admin menu | "Spare Parts" group; no Pricing Rules / Spare Quotes / Audit Log | A | R-39 |
| SQ-ROLE-04 | SEC | External and Affiliate menu | no spare-part entries | A | R-39 |
| SQ-ROLE-05 | SEC | External/Affiliate/Client Admin/Engineer open `/pricing-rules` and `/spare-parts/quotations` by SPA navigation without a menu entry | Pricing screen never shown to non-Super-Admin; quotation screen never shown to External/Affiliate | A (×8, records landing page) | R-39 |
| SQ-CUST-01 | UI | Customer menu names | Get Quote / My Quotes / My Orders (document: Request a Quote / My Quotations / Orders-History) | O | Q-SQ-23 |
| SQ-CUST-02 | UI | Request a Quote page | title, two labels, nine bases, Start Quote disabled; offers 2609-01 to a customer without a grant? recorded | A / O | R-02 |
| SQ-CUST-03 | SEC | My Quotes lists only the customer's accessible projects | no 2609-01 row | K F-SQ-09 | R-33 |
| SQ-CUST-04 | UI | My Orders page | "Orders / History", "No quotes found." | A | Q-SQ-24 |
| SQ-SEC-10 | SEC | List endpoint for External/Affiliate | 403 or empty | K F-SQ-09 | — |
| SQ-SEC-11 | SEC | External/Affiliate detail, eligible-parts, pricing-rules | 403 | A | — |
| SQ-SEC-12 | SEC | External/Affiliate create, override, add charge, clear, delete | all 403; quote untouched | A | — |
| SQ-SEC-13 | SEC | Client Admin without a grant: list, detail, eligible, create | no rows / 403 | K F-SQ-09 | R-33 |
| SQ-SEC-14 | SEC | Client Admin: pricing rules, override, add charge, delete on a TPS draft | 403 | A | R-36 |
| SQ-SEC-15 | SEC | Engineer / PD (assigned): read yes, pricing-rules 403 | as stated | A | R-31 |
| SQ-SEC-16 | FUN | Engineer / PD create a draft | recorded (rule open) | O | Q-SQ-20 |
| SQ-SEC-17 | SEC | Customer response of a TPS draft has no cost/margin/list-price keys | none | A | R-31, R-41 |
| SQ-TPS-01 | FUN | TPS selects any authorised customer/project; list shows only authorised | [B: Q-SQ-20] | B | R-31 |
| SQ-TPS-03 | SEC | Cost price visible to TPS only | [B: DATA, Q-SQ-01] | B | R-31 |
| SQ-TPS-06…09 | FUN/SEC | TPS reads a customer draft read-only labelled "Customer Draft"; cannot edit/price/issue; only assigned TPS; viewing keeps the discount | [B: customer draft] | B | R-33 |
| SQ-TPS-02 | POS | TPS-created quote has `createdByRole = TPS` | TPS | A (inside SQ-API-03) | R-31 |
| SQ-TPS-04 | POS | TPS adds Freight / Manual charge | see SQ-CHG-10/11 | A | R-31 |
| SQ-TPS-05 | POS | TPS overrides COO with a reason | see SQ-CHG-01 | A | R-36 |
| SQ-TPS-10 | INT | Customer drafts raise no routine notification to TPS | [B: customer draft] | B | R-34 |
| SQ-TPS-12 | FUN | TPS creates revisions / withdraws | [B: ISSUE] | B | R-31 |

### 8.2 List, navigation, New Quote dialog
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-UI-01 | UI | Spare Quotes → Quotations / History | routes `/spare-parts/quotations`, `/spare-parts/orders-history` | A | R-39 |
| SQ-UI-02 | UI | Quotations list | title, "N quote(s)" equals API count (singular/plural), headings QUOTE NUMBER / PROJECT / QUOTATION BASIS / STATUS / VALUE / CREATED, New Quote button | A | — |
| SQ-UI-03 | UI/CON | List row | number `2609-01-PQnnnn (R00)`, project name, basis label, DRAFT, `EUR 250.00` | A | — |
| SQ-UI-04 | CON | List date | `DD MMM YYYY` | K F-SQ-12 | Q-SQ-25 |
| SQ-UI-05 | UI | History empty state | "Orders / History", "0 quotes", "No quotes found." | A | Q-SQ-24 |
| SQ-UI-10 | UI/CON | New Quote dialog | title, labels `1. SELECT PROJECT` / `2. SELECT QUOTATION BASIS`, exactly the nine option labels **and values** in the agreed order, Start Quote disabled | A | R-02 |
| SQ-UI-11 | EDGE | Project typeahead | `2609-01 — SG_INSURE'S_AUTOMATION`; no-match → nothing offered, Start disabled; `'`, `%`, `<script>`, spaces do not break the dialog | A | — |
| SQ-UI-12 | NEG | Cancel after choosing a project | dialog closes, nothing created | A | — |
| SQ-UI-13 | EDGE | Escape key | behaviour recorded (same as Cancel expected) | O | — |
| SQ-UI-14 | POS | Start a quote from the UI with each of the 9 bases | draft created, correct basis stored, builder URL `/spare-parts/quote/{id}` | A (×9) | R-02 |
| SQ-UI-15 | EDGE | Double-click Start Quote | exactly one draft | A (added 2026-10-27) | — |
| SQ-EDGE-01 | EDGE | Browser Back/Forward/refresh inside the builder (sidebar-only rule) | state restored, no duplicate | M | — |
| SQ-EDGE-02 | EDGE | Session expires while the builder is open | login prompt, draft kept | M | — |
| SQ-EDGE-03 | EDGE | Project with very long name / unicode / apostrophe in dialog, list, builder header | no clipping, no escaping bug | M (name `SG_INSURE'S_AUTOMATION` has an apostrophe — covered in SQ-UI-11) | — |
| SQ-PERF-01 | EDGE | List with > 100 quotes | all reachable (today: 100 oldest only, no paging) | B [needs 100+ visible quotes; F-SQ-12] | Q-SQ-30 |

### 8.3 Builder shell — Custom Selection draft (no parts needed)
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-UI-20 | FUN | Header and controls of a Custom draft | number, `Draft` badge, "Custom Selection"; Clear Quote, Delete Draft, Add Selected (0), Add All Filtered Parts, Reset Filters, Save Draft, Generate Quotation, Override, Add Charge present; **no** Restore Recommended Selection, **no** Customize This Selection, **no** Export PDF | A | R-24, R-28 |
| SQ-UI-21 | FUN | Add-parts panel before choosing a P&ID | Add Selected / Add All / Supplier / Equipment Tag / search disabled; hint and empty-state texts | A | R-15 |
| SQ-UI-22 | CON | Summary labels and default line | labels verbatim; COO EUR 250.00; no Hours, no Invoice (non-Kuwait), no Minimum fee (no parts) | A | R-36, R-37 |
| SQ-UI-23 | FUN | Override dialog | fields/labels, `min=0`, `step=0.01`, default 250, button disabled until a non-blank reason; submit → badge OVERRIDDEN, totals; negative input behaviour recorded | A / O | R-36 |
| SQ-UI-24 | NEG | Override dialog Cancel | nothing changes | A | — |
| SQ-UI-25 | FUN | Add Charge row | types Freight / Manual Charge; Add disabled until amount; total updates; Cancel hides | A | R-31 |
| SQ-UI-26 | CON | Large amount | `EUR 1,234,567.89` | K F-SQ-14 | Q-SQ-25 |
| SQ-UI-27 | SEC | `<img onerror>` in a charge description | shown as text, not executed | A | — |
| SQ-UI-28 | UX | Save Draft | feedback expected; observed none, no request | O | Q-SQ-28 |
| SQ-UI-29 | FUN | Leave and come back | changes persist (autosave) | A | R-22 |
| SQ-UI-30 | FUN | Clear Quote dialog | verbatim text; Cancel keeps; confirm keeps the draft | A | R-24, R-26 |
| SQ-UI-31 | FUN | Delete Draft dialog | verbatim text; Cancel keeps; confirm → list without the draft | A | R-24, R-26 |
| SQ-UI-32 | UI | Back arrow | returns to the list (landing page recorded) | O | — |
| SQ-UI-40 | FUN | Fresh Two-Year Operating draft is Standard | Customize This Selection shown; banner "Recommended parts and quantities are locked…"; no Add panel, no Restore, no Clear; Delete Draft shown; no Export PDF | A | R-09, R-24 |
| SQ-UI-41 | FUN | Customize This Selection | dialog text verbatim with the actual basis, buttons Cancel / Continue; Cancel keeps Standard; Continue → Custom (Restore, Clear, Add panel appear; `isCustomised` true; basis kept) | A | R-10, R-11 |
| SQ-UI-42 | FUN | Restore Recommended Selection (empty draft) | back to Standard at once; no confirmation recorded | A / O | R-12, Q-SQ-48 |
| SQ-API-10 / 11 | API | customise / restore through the API | flag flips, basis kept | A | R-11, R-12 |
| SQ-API-12 | EDGE | customise twice · restore never-customised · customise/restore a Custom-Selection draft | recorded (all accepted, no 5xx) | O | Q-SQ-48 |
| SQ-API-13 | API | customised quote keeps default charges, discount 0 | 250.00 | A | — |
| SQ-NEG-50 | NEG | customise/restore with unknown id, wrong revisionId, text id | 4xx, quote unchanged | A | — |

### 8.4 Standard Quotation Basis — all [B: DATA]
| ID | Type | Case | Expected | Rule |
|---|---|---|---|---|
| SQ-STD-01 | FUN | Standard basis loads all Master-recommended parts and quantities for every eligible P&ID, grouped under P&ID headings | complete, nothing missing, nothing extra | R-04 |
| SQ-STD-02 | FUN | Order | P&IDs by number; parts sorted inside each | R-04 |
| SQ-STD-03 | INT | Eligible revisions | latest Active/Approved only; Draft / Rejected / Recalled / Superseded excluded (2609-01 has all five states) | R-05 |
| SQ-STD-04 | FUN | Quantities | equal the equipment–spare-part relationship quantity | R-07 |
| SQ-STD-05 | FUN | Common part | appears separately under every P&ID | R-07 |
| SQ-STD-06 | FUN | All Project Spare Parts | qty 1 per P&ID occurrence unless a controlled quantity applies | R-08 |
| SQ-STD-07 | FUN | Seven category bases | each loads its own master column (7 cases) | R-02 |
| SQ-STD-08 | FUN | P&ID / Supplier filter | view only; totals and other P&IDs unchanged | R-06 |
| SQ-STD-09 | FUN | Selector and Add buttons | hidden — automated now (SQ-UI-40, no data needed) | R-09 |
| SQ-STD-10 | FUN | Customize This Selection | button present — automated now (SQ-UI-40/41) | R-09 |
| SQ-STD-11 | FUN | Qty change / delete / remove P&ID / add part | confirmation names the **actual** basis (8 bases × 4 actions sampled) | R-10 |
| SQ-STD-12 | FUN | After confirm | label `CUSTOM SPARE PARTS SELECTION` / `Based on <actual basis>*`; edits enabled — controls and one-line label **automated** (SQ-UI-41); editing parts needs data | R-11 |
| SQ-STD-13 | NEG | Cancel on the confirmation | nothing changes — **automated** (SQ-UI-41) | R-10 |
| SQ-STD-14 | FUN | Restore Recommended Selection | full list restored; returns to Standard when equal; hidden for Custom-origin | R-12, R-24 |
| SQ-STD-15 | FUN | Change basis | confirmation; customised → clear or keep as Custom | R-03 |
| SQ-STD-16 | SEC | Standard rejects removal without Customize (UI and API) | refused | R-25 |
| SQ-STD-17 | UX | Standard basis with no eligible parts | explicit empty-state message (today silent) | — |

### 8.5 Custom selection and adding parts — [B: DATA] unless stated
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-CUS-01 | FUN | Custom starts empty | `pidGroups = []`, only default charges | A (inside SQ-API-03) | R-14 |
| SQ-CUS-02 | FUN | Filter order Basis → P&ID → Supplier → Equipment Tag → Spare Part | as stated | B | R-15 |
| SQ-CUS-03 | FUN | Spare Part disabled until a P&ID | disabled | A (SQ-UI-21) | R-15 |
| SQ-CUS-04 | FUN | Supplier / Tag options | only values of the selected P&ID; optional | B | R-15 |
| SQ-CUS-05 | FUN | Spare Part list | only parts linked to the P&ID | B | R-15, R-35 |
| SQ-CUS-06 | FUN | Search | by TPS ID, supplier part no., description; partial; case-insensitive; special characters | B | R-16 |
| SQ-CUS-07 | FUN | Multi-select | `Add Selected (n)` counts | B | R-16 |
| SQ-CUS-08 | FUN | Add Selected | grouped under the P&ID; Project/P&ID/Equipment Tag kept | B | R-14, R-35 |
| SQ-CUS-09 | FUN | Add All Filtered Parts | respects filters | B | R-14 |
| SQ-CUS-10 | FUN | Change P&ID, add more | earlier lines stay | B | R-15 |
| SQ-CUS-11 | SEC | Unrelated P&ID | refused (API tamper) | B | R-35 |
| SQ-CUS-12 | FUN | Reset Filters | filters only | B | R-24 |
| SQ-CUS-13 | EDGE | Quantity 0, negative, decimal, huge, blank, text | validated | B | — |

### 8.6 Duplicates — all [B: DATA]
SQ-DUP-01 different P&ID (info text, allowed) · SQ-DUP-02 same P&ID (no new line; Increase to 2 / Keep Quantity 1 / Cancel) · SQ-DUP-03 Add Selected = individual warning · SQ-DUP-04 Add All Filtered = one summary, quantities unchanged · SQ-DUP-05 the two headings exist · SQ-DUP-06 "Already in Quote" marker · SQ-DUP-07 result message counts + singular/plural · SQ-DUP-08 filters stay. Rules R-17…R-21.

### 8.7 Draft handling
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-DRF-01 | FUN | Every change autosaves | persisted | B (charges covered by SQ-UI-29) | R-22 |
| SQ-DRF-02 | FUN | Leaving the page keeps the draft | persisted | A (SQ-UI-29) | R-22 |
| SQ-DRF-03…07 | FUN | Undo Last Add · Remove line · Remove all under a P&ID (confirm) · Clear Quote with parts (confirm) · Delete Draft with parts | per R-24, R-26 | B | R-24 |
| SQ-DRF-08 | FUN | Missing price/information → Pending TPS Review on Generate | status moves, nothing issued | B [+Q-SQ-31] | R-22 |
| SQ-DRF-09 | FUN | Totals recompute after every change | arithmetic | B | — |
| SQ-DRF-10 | EDGE | Two sessions, one draft | defined behaviour | B [Q-SQ-42] | — |

### 8.8 Pricing rules, charges, calculations
| ID | Type | Case | Expected | Auto | Rule |
|---|---|---|---|---|---|
| SQ-PR-01 | API | Rules match the client document | COO 250 qty 1; Invoice 250 qty 1, Country = Kuwait; Minimum fee 300, threshold 1,000; Hours absent; all active | A | R-36, R-37 |
| SQ-PR-02…06 | UI | Pricing Rules screen | title, subtitle "Charge Configuration • 3 rules", 5 headings, 3 rows, no Hours, no edit controls | A | R-36 |
| SQ-PR-07 | CON | Thousands separator on that screen | `1,000.00` | A | — |
| SQ-PR-08 | SEC | Pricing-rules API: Engineer / Client Admin / External 403; no token 401 | as stated | A (SQ-API-01/02, exploration) | R-36 |
| SQ-PR-09 | NEG | `PUT /pricing-rules/{id}` with empty / negative / text body | 400, rule unchanged | B [guarded, F-SQ-10] | — |
| SQ-CHG-01 | POS | Override with reason | stored, flagged, totals recomputed, persisted | A | R-36 |
| SQ-CHG-02 | NEG | Override rejected: empty/whitespace/missing/null reason, text/null amount, empty body | 4xx, unchanged | A (7) | R-36 |
| SQ-CHG-02 | NEG | Override rejected: **negative**, **missing amount**, **1e15**, **20 000-char reason** | 4xx | K F-SQ-04 (4) | — |
| SQ-CHG-03 | SEC | Override a line of another quote via this quote's URL | refused, other quote untouched | K F-SQ-06 | — |
| SQ-CHG-04 | NEG | Unknown charge-line id | 404 | K F-SQ-06 | — |
| SQ-CHG-05 | EDGE | 3-decimal amount | rounded or refused, never stored with 3 decimals | O | — |
| SQ-CHG-06 | EDGE | Override to 0 | recorded (Q-SQ-14) | O | — |
| SQ-CHG-07 | EDGE | Override to the same value | recorded (Q-SQ-15, F-SQ-05) | O | — |
| SQ-CHG-10 | POS | Add Freight | line + totals (370.50) | A | R-31 |
| SQ-CHG-11 | POS | Add Manual Charge with description | stored | A | R-31 |
| SQ-CHG-12 | NEG | Add charge rejected: text/null amount, empty body | 4xx | A (3) | — |
| SQ-CHG-12 | NEG | Add charge rejected: negative, missing amount, 1e15, 20 000-char description, unknown type, reserved COO / Invoice / Minimum, removed Hours | 4xx, no 500 | K F-SQ-07 (9) | — |
| SQ-CHG-13 | EDGE | Zero amount | recorded (Q-SQ-14) | O | — |
| SQ-CHG-14 | EDGE | Two Freight lines | recorded (Q-SQ-16) | O | — |
| SQ-CHG-15 | SEC | Markup in description stored | accepted; shown as text (SQ-UI-27) | A | — |
| SQ-CHG-16 | FUN | Arithmetic invariant | other = Σ charges; final = after-discount + other; line = qty × unit | A | — |
| SQ-CHG-17 | FUN | Clear Quote keeps draft and charge lines | status Draft, no parts, 2 charge lines | A | R-24 |
| SQ-NEG-40 | NEG | Clear unknown id | 404 | A | — |
| SQ-PRC-01…16 | FUN/EDGE | Net price, net value, subtotal (5,251.50), discount (525.15), customer 10%, customised keeps 10%, TPS none, Minimum fee 999.99/1,000.00/1,000.01, fee base, Invoice Kuwait-only, COO once, inactive rule, rule change vs issued, cost/0.6, half-cent rounding, cost visibility | per sample PDF arithmetic and R-32, R-37 | B [DATA, Q-SQ-01/05/08/09/21] | R-32, R-37 |

### 8.9 Issue, revision, expiry, withdrawal, PDF, notifications — all guarded
Not run without `SQ_ALLOW_ISSUE=1` and the user's agreement (Q-SQ-45); most also need parts [DATA].
| ID | Case | Rule |
|---|---|---|
| SQ-ISS-01 | Generate validates the draft | R-27 |
| SQ-ISS-02 | Issued snapshot immutable (edit/override/charge/clear/delete refused) | R-27 |
| SQ-ISS-03 | Issued cannot be cleared/deleted; cancel = Withdrawn, history kept | R-23 |
| SQ-ISS-04 / 05 | TPS creates R01; customer cannot | R-27, R-31 |
| SQ-ISS-06 | Withdraw (reason) | R-27 |
| SQ-ISS-07 | Expired after validity (dev clock) | R-27, R-44 |
| SQ-ISS-08 | Export PDF only after Issued | R-28 |
| SQ-ISS-09 | Illegal status changes refused | R-27 |
| SQ-ISS-10 | Revision numbering; quote number unchanged | R-27 |
| SQ-ISS-11 | Orders / History lists Issued | Q-SQ-24 |
| SQ-ISS-12 | Issue an empty quote | Q-SQ-46 |
| SQ-PDF-01…10 | Title/header/address/number/date/expiry; column set; P&ID groups; line text; extra charges at the end, no Hours; totals arithmetic; TERMS + footer verbatim; multi-page; long/special text; TPS quote shows no discount | R-29, R-38, R-43 |
| SQ-NTF-01…05 | Draft none; Pending → Super Admins; Issued → client email+PDF (manual) + Super Admins; Expired → client; Withdrawn → client | R-42 |

### 8.10 API validation and security (Super Admin session)
| ID | Type | Case | Expected | Auto |
|---|---|---|---|---|
| SQ-API-01 / 02 | SEC | No token / garbage token on all 9 endpoints | 401 (18 checks) | A |
| SQ-API-03 | API | Create with each of 9 bases | 200, Draft, R00, `PQnnnn`, project/client, basis stored, role TPS, no issue/expiry/withdraw, discount 0 | A (×9) |
| SQ-API-03b | API | Default charges on a new draft | only COO (250 × 1), no Invoice (client ITALY), no Hours, subtotal 0, final 250 | A |
| SQ-API-04 | API | Numbering | increases, never reused after delete | A |
| SQ-API-05 | SEC | Mass assignment (status, role, discount, number, revision, totals, createdBy) | ignored | A |
| SQ-NEG-01…23 | NEG | Create rejected: {} · no basis · no project · bad basis ×9 · project 0/-1/unknown/"abc"/null/43.5/array/2^63 · JSON array · bare string · text/plain | 4xx, nothing created | A for 13, K for 10 (F-SQ-01 ×7, F-SQ-02 ×4 — 03, 13, 14, 15) |
| SQ-API-06 | API | GET unknown id | 404 | A |
| SQ-NEG-30 | NEG | GET `/{id}` = abc, -1, 0, 1.5, SQL text, %00, 20-digit | 4xx, no 5xx (7) | A |
| SQ-API-07 | API | DELETE: wrong revisionId rejected and quote survives; right one → 204 and gone from list | as stated | A |
| SQ-API-07b | API | Deleted draft is really gone (GET 404, 2nd DELETE 404, not editable) | — | K F-SQ-08 |
| SQ-NEG-31 / 32 | NEG | DELETE without revisionId · unknown id | no 5xx · 404 | O · A |
| SQ-API-08 | API | List fields, order recorded, Draft/Issued filters | as stated | A / O |
| SQ-API-09 | EDGE | `pageSize=1` → 1 item + `hasMore` | — | A |
| SQ-NEG-33 | NEG | List with pageSize 0 / -1 / abc / 1 000 000, status Bogus / SQL, lastId abc / -5 | no 5xx (8) | A |
| SQ-SEC-01…05 | SEC | Unknown route no leak · PUT/DELETE on collection refused · 1 MB body · CORS header recorded · .NET type names in 400 | — | A · A(2) · O · O · K F-SQ-03 |
| SQ-API-xx | API | Eligible-parts: shape, unknown project, no access | [B: DATA] for shape | B |

### 8.11 Integration and end-to-end — all [B]
SQ-INT-01 master price change · -02 part Inactive · -03 link removed · -04 P&ID revision superseded after drafting · -05 client country change (Kuwait) · -06 project stage · -07 access revoked mid-draft · -08 Dashboard "Active Quotes" card.
SQ-E2E-01 customer DIY Standard → issue → My Orders · -02 customise → "Based on…" → issue · -03 Custom across 2 P&IDs with duplicates · -04 TPS on behalf (parts + freight + COO override, no discount) · -05 missing info → Pending TPS Review → Super Admin completes · -06 revision R01 then withdraw · -07 expiry. Each E2E runs the *same* flow per the document, from Request a Quote to Orders/History, and checks the bell, the email (manual) and the Audit Log at each step.

### 8.12 Consistency checks (uppercase, dropdown values, labels, formats)
| ID | Case | Expected | Auto |
|---|---|---|---|
| SQ-CON-01 | Quotation-basis **labels and API values** identical in New Quote dialog, Request a Quote, builder subtitle, list, PDF | one vocabulary, 9 entries | A (dialog + customer page) / B (builder, PDF) |
| SQ-CON-02 | Status vocabulary identical in list, builder, History, notifications, PDF | one casing (today DRAFT vs Draft) | O |
| SQ-CON-03 | Money format everywhere `EUR 1,234.50` | separators, 2 decimals | K F-SQ-14 |
| SQ-CON-04 | Date format `13 Aug 2026`, GMT+8 | list, builder, audit (audit shows `27 OCT 26, 15:10` GMT+8) | K F-SQ-12 |
| SQ-CON-05 | Button/label wording per document (Add Selected, Add All Filtered Parts, Customize This Selection, Restore Recommended Selection, Increase to 2, Keep Quantity 1, Cancel, Save Draft, Generate Quotation, Export PDF) | verbatim | A (those present) / B |
| SQ-CON-06 | Confirmation texts verbatim | as document | A (Clear, Delete) / B |
| SQ-CON-07 | P&ID heading `P&ID 2604-01-P01-R00 NEW MIXING SYSTEM` in builder and PDF | same | B |
| SQ-CON-08 | Charge names (`COO Signed by Authorities`) same in rules screen, builder, audit, PDF (document uses upper case) | same words | A (rules, builder, audit) / B |
| SQ-CON-09 | Placeholder / filter names `ALL P&IDS`, `ALL SUPPLIERS`, `ALL EQUIPMENT TAGS` | verbatim | A |
| SQ-CON-10 | Menu and page titles vs document | per Q-SQ-23 | O |
| SQ-CON-11 | Dropdown: no duplicate / blank option, same order everywhere | — | A |
| SQ-UX-01 | Keyboard: Tab order, Enter submits dialogs, Escape closes, focus returns | M | M |
| SQ-UX-02 | Responsive width 768 / 375 px: dialog, summary, Generate button reachable | M | M |

---

## 9. Audit Log coverage

Module filter value **Spare Part Quotes**. Rows carry project, entity, `contextData` (quote number + revision), `auditData` (old → new + reason), actor, time (shown GMT+8 as `27 OCT 26, 15:10`).

| Activity | Logged today? | Expected | Case | Question |
|---|---|---|---|---|
| Charge override (reason, old → new, quote, project, actor) | **Yes** | Yes — explicit client rule | SQ-AUD-10…14, 40 | — |
| Pricing-rule change (old → new unit charge/threshold/active) | **Yes** | Yes | SQ-AUD-50 (guarded); seen once | — |
| Rejected override (bad input) | No row ✔ | No row | SQ-AUD-12 | — |
| Create draft | **No** | ? | SQ-AUD-20 | Q-SQ-19 |
| Delete draft | **No** | ? | SQ-AUD-20 | Q-SQ-19 |
| Add Freight / Manual charge | **No** | ? (financial change) | SQ-AUD-20 | Q-SQ-19 |
| Clear Quote | **No** | ? | SQ-AUD-20 | Q-SQ-19 |
| Add/remove part, quantity change, customise, restore | n/t | ? | [B: DATA] | Q-SQ-19 |
| Generate / issue, revision, withdraw, expire | n/t | Yes (vocabulary already has *Create Revision*) | [B: ISSUE] | Q-SQ-19 |
| Export PDF (*Download* action exists) | n/t | ? | [B: ISSUE] | Q-SQ-19 |
| TPS opens a customer draft | n/t | ? | — | Q-SQ-19, Q-SQ-32 |
| Quote reads (list, detail, eligible) | No ✔ | No (noise) | SQ-AUD-21 | — |
| Audit rows editable/deletable via API | No ✔ | No | SQ-AUD-30 | — |
| Audit API for a customer | 4xx ✔ | 403 | SQ-AUD-31 | — |
| Audit API without token | 401 ✔ | 401 | SQ-AUD-32 | — |

---

## 10. Coverage map — rule → cases

| Rules | Cases | Status |
|---|---|---|
| R-01, R-02 | SQ-UI-10, SQ-UI-14, SQ-CUST-02, SQ-API-03, SQ-CON-01, SQ-CON-11 | automated |
| R-03 | SQ-STD-15 | blocked (Q-SQ-37) |
| R-04 … R-08 | SQ-STD-01…07 | blocked (DATA) |
| R-09 … R-13 | SQ-STD-09…14, SQ-UI-40/41/42, SQ-API-10…13 | R-09, R-10 (dialog), R-11, R-12 automated on empty drafts; with-parts versions blocked |
| R-14, R-15, R-16 | SQ-CUS-01…13, SQ-UI-20/21 | empty-draft and disabled states automated; rest blocked |
| R-17 … R-21 | SQ-DUP-01…08 | blocked (DATA) |
| R-22, R-24, R-26 | SQ-UI-29/30/31, SQ-DRF-01…10, SQ-CHG-17 | automated for charges/clear/delete; rest blocked |
| R-23, R-27, R-28 | SQ-ISS-01…12, SQ-UI-20 (no Export PDF in Draft) | blocked (ISSUE) |
| R-25 | SQ-STD-16 | blocked |
| R-29, R-43 | SQ-PDF-01…10 | blocked (ISSUE) |
| R-30, R-31 | SQ-ROLE-*, SQ-SEC-*, SQ-TPS-* | automated for access; rest blocked |
| R-32 | SQ-API-03 (TPS none) · SQ-PRC-05/06 | TPS automated; customer blocked |
| R-33, R-34 | SQ-SEC-13, SQ-CUST-03, SQ-TPS-06…10 | access defects automated (K); rest blocked |
| R-35 | SQ-CUS-05/11 | blocked |
| R-36, R-37 | SQ-PR-*, SQ-CHG-*, SQ-API-03b, SQ-AUD-10, SQ-PRC-* | rules and override automated; Minimum/Invoice blocked |
| R-38 | SQ-PDF-05 | blocked |
| R-39 | SQ-ROLE-01…05, SQ-CUST-01, SQ-UI-01 | automated (differences recorded) |
| R-40, R-45 | — | future, excluded |
| R-41 | SQ-SEC-17 | automated |
| R-42 | SQ-NTF-01…05 | blocked |
| R-44 | SQ-ISS-07 | blocked |

Every R-xx is covered by at least one case ID; "blocked" means the case is written and named but cannot run until its blocker (section 6) is answered. **100% coverage is therefore reached on paper now and on execution as each blocker is cleared** — see the blocker list at the top of section 6.

---

### 8.13 Data-driven cases executed on 2026-10-27 (spec: [sq-data-flows.spec.ts](sq-data-flows.spec.ts))

| ID | Type | Case | Result |
|---|---|---|---|
| SQ-CUS-05 · SQ-DATA-01/02 | INT | eligible-parts lists only parts linked to each P&ID (P12 3, P21 5, P22 5); only P&IDs with equipment appear; P12 "Awaiting File" counts as Active (Q-SQ-49) | A / O |
| SQ-STD-01/02 | FUN | TwoYearOperating loads all three P&IDs ordered by number, each with its own parts | A |
| SQ-STD-07 (×7) · SQ-STD-06 | FUN | every line quantity equals the master column of the chosen basis; All Project Spare Parts = 1 per occurrence; subtotal, discount 0, final = after-discount + other charges | A (8) |
| SQ-STD-05 | FUN | common part appears separately under each P&ID and carries `appearsUnderOtherPID` | A |
| SQ-STD-18 | EDGE | quantity-0 lines are listed (Q-SQ-50) | O |
| SQ-STD-16 | SEC | a Standard draft refuses quantity edits server-side | A |
| SQ-PRC-08 a–d | EDGE | Minimum Order Fee: 990.50 → +300; 1,000.00 → none; 1,002.00 → none; appears/disappears as quantity edits and removal cross the threshold | A (4) |
| SQ-PRC-10 · 11 · 17 | FUN | no Invoice charge for an ITALY client; COO once; a part with no price lists at 0.00 | A (3) |
| SQ-DUP-01/02/03/06 | FUN | different P&ID → allowed with `alsoUnderOtherPID`/`otherPIDNumber`/total; same P&ID → `requiresConfirmation` (1 → 2), no second line; `confirmIncrease` → quantity 2 on the same line; `alreadyInQuote` flag | A (4) |
| SQ-CUS-11 · SQ-CUS-13 | NEG | unrelated P&ID; qty 0 / −1 / 1e9 | K F-SQ-15 · K F-SQ-16 (×3) |
| SQ-CUS-13 | NEG | qty 1.5 / "abc" / null → 400 | A (3) |
| SQ-DRF-09 | FUN | quantity edit recalculates; 0 / negative on edit recorded | A / O |
| SQ-DRF-08 *(guarded)* | FUN | missing price → Generate moves the draft to `PendingTpsReview` (no client email); the quote can no longer be deleted | A |
| SQ-ISS-01 *(guarded)* | FUN | Generate on a priced draft → `Issued`, R00, expiry = issue date + **one calendar month**, discount 0, totals 801.00 + 250 + 300 = 1,351.00 | A |
| SQ-ISS-03 · 03b *(guarded)* | NEG | delete of an issued quote refused; second issue accepted | A · K F-SQ-20 |
| SQ-ISS-02 *(guarded)* | SEC | immutability of an issued quote | K F-SQ-17 |
| SQ-ISS-04 · 08 · 08b *(guarded)* | FUN | Create Corrective Revision → R01 Draft; PDF download (`application/pdf`, `%PDF`, named `<project>-<quote>-R00.pdf`); PDF of a Draft recorded | A |

Guarded cases (`SQ_ALLOW_ISSUE=1`) were run once on 2026-10-27; each run leaves undeletable Pending/Issued quotes, so they stay off by default.

---

## 11. Run results and coverage (dev, 2026-10-27, Chromium; 4 parallel workers, one worker per spec file, audit spec run alone)

| Spec | Passed | of which known-defect markers | Not run |
|---|---|---|---|
| sq-quote-api | 124 | 28 | 0 |
| sq-roles-access | 26 | 2 | 0 |
| sq-ui | 34 | 2 | 1 (History empty state — issued quotes now exist) |
| sq-pricing-customer-ui | 6 | 0 | 0 |
| sq-data-flows | 34 | 4 | 8 guarded issue cases |
| sq-blocked-until-data | 1 (`SQ-DATA-00`) | 0 | 79 named `fixme` + 1 guard |
| sq-audit-log | 13 | 0 | 1 guarded (`SQ-AUD-50`) |
| sq-notifications | 4 | 1 | 0 |
| **Total** | **242 passed, 0 failed** | **37 documenting a defect** | **90** |

### Coverage — honest measures

| Measure | Result |
|---|---|
| **Written coverage** — in-scope rules with at least one named case | **43 / 43 = 100 %** (R-40, R-45 are client-marked *future*) |
| **Executed coverage by cases** | **242 / 332 = 73 %** (205 pass cleanly, 37 pass by documenting a defect); 75 % counting the 8 issue cases that ran once with the flag |
| **Executed coverage by rules** (≥ 1 executed case, even partly) | **32 / 43 = 74 %** (R-42 now executed for the bell part) — newly executed: R-04, R-07, R-08, R-17, R-18, R-20 (partly), R-23 (partly), R-27, R-29 (partly: PDF exists, content not parsed), R-35 |
| Still not executed | R-03 (no basis selector), R-05 (non-active revisions are frozen), R-06, R-10 with parts, R-13/R-23/R-33/R-34 customer paths (no customer grant on 2609-01), R-16 search, R-19 headings, R-21 result message (UI), R-25 UI, R-38/R-43 PDF content, R-42 notifications, R-37 Invoice-Kuwait positive (dropped: client stays ITALY) |

### Clean-up state after the run
Visible quotes: pre-existing **PQ0002**, **PQ0664–666** (drafts from another session — not touched), plus quotes that cannot be deleted: **Pending TPS Review** PQ0680, 0714, 0752, 0802, 0947, 1081 and **Issued** PQ0805, 0950, 1084 (EUR 1,351.00, TPS-created; some were hit by early runs that used the wrong id — F-SQ-21). Pricing rules are back to COO 250.00 / Invoice 250.00 Kuwait / Minimum fee 300.00 at 1,000.00, all Active. Soft-deleted drafts remain in the database (F-SQ-08).

---

## 12. How to run

See [README.md](README.md).

```bash
npx playwright test -c playwright.sq.config.ts "spare_quotation_module/sq-(quote-api|roles|ui|pricing|blocked|data-flows)"   # 4 workers, ~4.5 min
npx playwright test -c playwright.sq.config.ts "spare_quotation_module/sq-audit"                                             # alone, ~1 min (audit markers need a quiet system)
SQ_ALLOW_ISSUE=1 npx playwright test -c playwright.sq.config.ts "spare_quotation_module/sq-data-flows"                       # adds the 8 issue cases (leaves undeletable quotes)
```

---

## 13. Test-data seeding (2026-10-27, user decision: "I build it")

**User answers, later on 2026-10-27:** (1) customer account — the user sent a screenshot of the Super Admin's own profile (SG_USER_ADMIN G, somveer@mail.megamindstechnologies.com); that is not a customer, so the customer cases stay blocked until a customer login with a grant on 2609-01 is supplied; (2) P12 "Awaiting File" but Active — *take your decision* → kept as built and recorded (Q-SQ-49); (3) quantity-0 lines — the user did not follow the question → decided: kept as an observation (Q-SQ-50), explained in plain words in the reply; (4) mailbox for the issue e-mail — *on my mail* (somveer@mail.megamindstechnologies.com, which is also the `createdByEmail` of the TPS-created quotes). The e-mail + PDF itself is verified manually: issued quotes PQ0715, PQ0753, PQ0805, PQ0950, PQ1084.

User decisions: **build the data myself**; **issuing on 2609-01 allowed** (client mailbox not named — Q-SQ-35); **grant/revoke UAT NAMETEST** (not executed yet); **keep the client in ITALY**; **use equipment with prefix ABV** (see the finding below — that option did not work and own QA equipment was created instead).

| What | Result | API found |
|---|---|---|
| QA spare parts S01035 (100.00), S01036 (250.50), S01037 (1,500.00), S01038 (**no price**), S01039 (45.25) with distinct quantities per basis | **Done** | `POST /api/spare-parts/bulk {items}` |
| QA master equipment A (E11768) and B (E11769): supplier ALFA LAVAL, family SOLENOID_VALVE, tag prefix ABV | **Done** | `POST /api/equipment/bulk {items}` (needs `tagDescription`) |
| Spare ↔ equipment links: A → S01035, S01036, S01039; B → S01037, S01038 | **Done** | `PUT /api/spare-parts/{id}/equipment {equipmentIds}` |
| Systems on 2609-01: **P21** (A+B), **P22** (A+B), **P12** (A only, existing) | **Done** — all three revisions have status Active | `POST /api/projects/43/pids {title}` · `POST /api/revisions/{id}/areas {code,name}` (area codes unique per project) · `POST /api/revisions/{id}/equipment/bulk` |
| Non-active revisions with equipment (Draft / Rejected / Recalled) | **Not possible here** — released revisions are frozen ("Create a new System revision to make changes") | — |

Findings while seeding: the **Add Equipment** dialog needs an Item Family **and** a Tag Prefix; no master equipment had both (only 22 equipment carry a family, none a prefix) and the Equipment screen has no Tag Prefix field, so prefixes can only arrive through the bulk endpoint. Editing shared equipment E00016/E00017 was deliberately **not** done: the edit dialog warns that systems already released raise engineer-review items.

Leftover QA records (safe to delete): spare parts S01035–S01039; equipment E11768/E11769 (E11766/E11767 and S01035-link experiments earlier); systems 2609-01-P21 and P22 (areas 010/020), area 030 on P12; quotes listed in section 11.

---

## Retest of the 28 Oct bug report (3 Nov 2026)

Specs: `sq-retest-bug-report.spec.ts` (API, red test = still open), `zz-retest-ui.spec.ts`, `zz-retest-ui2.spec.ts` (UI). Environment dev, project 2609-01. Roles: Super Admin, TPS Engineer.

| Id | Result | Evidence |
|---|---|---|
| B-01 | Fixed | Edit without reason 400; with reason 200 and audit row "Override Line Pricing"; UI shows "Price override ... REASON (REQUIRED)" dialog |
| B-02 | **Not fixed (partly)** | -5, 150, -10, `{}` now 400; price 1e12 still **HTTP 500** (1e9 is a clean 400 "between 0 and 1,000,000") |
| B-03 | Fixed | Standard price edit 400, line unchanged |
| B-04 | Fixed | Summary reads "Less Discount (50.0%)" |
| G-01 | Not verifiable as intended | Typed price on unpriced part goes to PendingTpsReview, but so does every other quote (see NEW-1) |
| G-02 | **Not fixed** | "PRICE MISSING" badge now shows, but on every line incl. priced parts; API has no marker field |
| G-03 | Fixed | 400 "Cannot issue a quote with no spare part lines." |
| I-01 | Fixed | PQ1439: override/add charge/add line/customise/clear/qty/price/remove all 400 or no change; total stays 6.00 |
| I-02 | Fixed | Second issue 400; issue and expiry dates unchanged |
| D-01 | Fixed | qty 0, -1, 1e9 all 400 |
| D-02 | **Not fixed** | Strategic loads S01036 and S01039 with qty 0 (needs client rule) |
| D-03 | Fixed | unrelated P&ID, unknown P&ID, unknown part all 400 |
| D-04 | Fixed | tags on eligible parts and on quote lines (PDF not rechecked) |
| E-01 | Fixed (limited) | Engineer sees 27 quotes, all 2609-01, 0 customer drafts; whether he is assigned on other projects not checked |
| E-02 | **Not fixed** | Engineer can add line (200), add charge (200), delete (204) on a Super Admin draft |
| E-03 | Partly | "Issue Quote" and "Create Revision" now audited; Withdraw not exercised |
| E-04 | Fixed | Engineer sees his own override row |
| M-01 | Not tested | no mailbox access |
| T-01/T-02 | Fixed | after deleting 2 lines the boxes are untickable only for the 3 remaining parts and Add All Filtered is enabled |
| T-04 | **Not fixed (changed)** | Add stays enabled for 0 and -5, no message; clicking with -5 saved Freight 5.00 (sign dropped) with no toast |
| T-05 | **Not fixed** | field still accepts 0001, 5e2, -5 |
| T-06 | Fixed | -5, 0, 1e12 all 400 |
| T-07 | Fixed | negative price/discount 400 |
| T-08 | Fixed | 6 x 77.09 at 99.9%: net value 0.46, discount 462.08 |
| T-03 | Open, needs client | fee follows after-discount value (750.00 -> fee 300.00) |
| T-09 | Fixed | "EUR 3,000.00" |
| T-10 | Fixed | no "—" line on the part row |
| **NEW-1** | **New defect, High** | `masterListPricePerUnit` is null on every quote line although the master price exists (S01035 = 100.00). Every line shows PRICE MISSING and **every Generate now ends in PendingTpsReview**, so no quote can be issued (PQ1482-1484, PQ1506 are stuck Pending and cannot be deleted) |

### Retest 3 Nov 2026 - verified through the frontend UI

Specs: `sq-retest-bug-report-ui.spec.ts`, `-ui2.spec.ts`, `-ui3.spec.ts` (type/click in the builder, read dialogs, toasts and the saved values after a page reload; the API only creates the starting draft). Evidence PNGs are kept outside the repo.

| Id | UI result | What the screen does |
|---|---|---|
| B-01 | Fixed | Typing a price or discount opens "Price override / Discount override ... REASON (REQUIRED)"; Save with a reason keeps it (77 x 2 -> subtotal 154.00). After Cancel the box still shows the unsaved 77 (cosmetic) |
| B-02 / T-07 | Fixed, poor message | -5, 1,000,000,000,000, 2,000,000, discount 150 and -2: dialog stays open, red toast "Failed to update pricing." (no reason why), nothing saved after reload. 55 saves normally |
| B-03 | **Not fixed** | Standard draft says "locked" but both boxes (price, discount) are enabled and open the override dialog; the save is refused with "Failed to update pricing." and nothing changes |
| B-04 | Fixed | "Less Discount (50.0%) (EUR 750.00)" |
| G-01 | Inconclusive | Engineer typed price 5 on unpriced S01038 (line then shows PRICE MISSING 5.00) and Generate -> PendingTpsReview (PQ1559). Same result for priced quotes (NEW-1) |
| G-02 | **Not fixed** | PRICE MISSING badge appears on priced and unpriced lines alike |
| G-03 | **Not fixed (message)** | Generate on an empty quote shows only "Failed to issue quote." (server now answers 400 with a clear text, UI does not show it) |
| I-01 / I-02 | Fixed | Issued PQ1439 shows only Export PDF, Create Corrective Revision, Withdraw; no Override links, Add Charge, Add Spare Parts, Clear, Generate or line boxes |
| D-01 | Fixed (UI) | Qty box cannot be emptied, ignores "-" and "."; 0 and negative cannot be entered. The picker has no quantity field. Upper limit not verified |
| D-02 | **Not fixed** | Strategic Standard draft still lists S01036 and S01039 with QTY 0 on every P&ID |
| D-04 | Fixed | tag (010-ABV10) shown on each line |
| E-01 | Fixed | Engineer list: 24 rows, only 2609-01, no CLIENT drafts |
| E-02 | **Not fixed** | Engineer on a Super Admin draft: Delete Draft, Clear Quote, Generate enabled; adding Freight 3.00 succeeded |
| E-03 / E-04 | Fixed except Withdraw | Audit Log filtered to Spare Part Quotes shows ISSUE QUOTE, CREATE REVISION, OVERRIDE LINE PRICING, OVERRIDE CHARGE LINE for Engineer and Super Admin; Withdraw not exercised |
| T-01 / T-02 | Fixed | after deleting 2 lines their checkboxes are enabled again and Add All Filtered is enabled |
| T-04 | **Not fixed** | Add enabled for 0 (click does nothing, no message) and for -5 (saved as Freight EUR 5.00, sign dropped, no message) |
| T-05 | **Not fixed** | 0001 saved as 1.00, 5e2 saved as 500.00 |
| T-09 / T-10 | Fixed | "EUR 1,500.00"; no "—" on the part row |
| NEW-1 | Confirmed in UI | every line shows PRICE MISSING and Generate ends in PendingTpsReview |

### Retest 4 Nov 2026 (API + frontend)

Specs: `sq-retest-bug-report.spec.ts` (run with `SQ_ALLOW_ISSUE=1`), `sq-retest-bug-report-ui*.spec.ts`, `zz-retest-issue-4nov.spec.ts` (issues PQ1595 and PQ1596 on 2609-01), `zz-retest-charge-withdraw-4nov.spec.ts` (withdrew PQ1596).

| Id | Result | Evidence |
|---|---|---|
| NEW-1 | Fixed | masterListPricePerUnit reaches the line (100 / 250.5 / 45.25); a priced Engineer quote Generates to **Issued** (PQ1595) |
| B-01, B-04, D-01, D-03, D-04, E-04, T-06, T-07, T-08, T-09, T-10 | Fixed | unchanged from 3 Nov; T-08 net value 0.46, discount 462.08; tag 030-ABV10 on eligible parts and lines |
| B-02 | **Not fixed (partly)** | price 1e12 still HTTP 500 and in the UI only "Failed to update pricing."; -5, 2,000,000, discount 150 / -2 show a clear message ("List price must be between 0 and 1,000,000.", "Discount must be between 0 and 100.") |
| B-03 | Fixed | Standard draft lines have no editable boxes; API 400, isCustomised false |
| G-01 | **Not fixed (partly)** | unpriced part with typed price 5 -> PendingTpsReview (fixed); priced part with 100% discount (net 0.00) is still Issued (PQ1596) |
| G-02 | Fixed (UI) | PRICE MISSING badge only on the unpriced line S01038; the API still has no marker field |
| G-03 | Fixed | API 400 and the screen shows "Cannot issue a quote with no spare part lines." |
| I-01 / I-02 | Fixed | fresh Issued PQ1595: override, add charge, add line, price, clear all 400, value 750 -> 750; second Generate 400, dates unchanged |
| D-02 | Fixed | Strategic Standard draft: no qty 0 lines |
| E-01 | Fixed | Engineer sees 32 quotes, all 2609-01, no customer drafts |
| E-02 | Fixed | add line / add charge / delete on a Super Admin draft = 403; screen shows no Delete Draft, Clear Quote, Generate or Add Charge |
| E-03 | Fixed | Audit Log lists Issue Quote, Create Revision, Withdraw Quote |
| T-04 | **Not fixed** | Add is enabled for 0 and -5, clicking saves nothing and shows no message (the -5 -> 5.00 sign drop of 3 Nov is gone) |
| T-05 | **Not fixed** | field still accepts 0001, 5e2, -5; Add saves nothing and shows no message; 12.50 saves |
| T-03 | Open, needs client | unchanged |
| M-01 | Not tested | no mailbox |
| T-01 / T-02 | Not rerun | fixed on 3 Nov |

### Retest 23 Nov 2026 (open-issues artifact + PDF layout artifact; Super Admin + TPS Engineer, 2609-01)

| Id | Result | Evidence |
|---|---|---|
| NEW-1 | Fixed | priced quotes Issued as Super Admin (PQ1720) and Engineer (PQ1721), final 1,341.50; masterListPricePerUnit = price |
| B-02 | Fixed (API) | 1e12 now 400 (was 500); UI keeps old value, no dialog |
| B-03 | Fixed | no editable boxes on Standard draft, API 400 |
| G-02 | Fixed (UI) | badge only on the unpriced line |
| G-03 | Fixed | message "Cannot issue a quote with no spare part lines." |
| D-02 | Fixed | CriticalStrategic / Overhaul / Commissioning have no qty 0 lines (basis `Strategic` no longer offered, API 400) |
| E-02 | Fixed | Engineer: 403 on Super Admin draft, no Delete/Clear/Generate/Add Charge on screen |
| T-04 / T-05 | Fixed (corrected) | inline red message under the field ("Enter an amount greater than 0." / "Enter a plain amount such as 125.50."), nothing saved; first run missed it (looked for toasts only). Evidence spec zz-evidence-t04-t05-23nov |
| PDF #1-6, 8, 10 | Fixed | email fits, headings wrap, no stray dash (manufacturer + part no), currency once, one address, separate terms, TAG line present |
| PDF #7 | **Not fixed** | other charges: total only |
| PDF #9 | Partly | title PART QUOTE and footer present; client's two footer lines are worded differently |

## Point 239: client tag numbers in the quotation (23 Nov 2026)
Rules: R-239-1 setting TPS Tags / Client Tags / Both (Client + TPS); R-239-2 customer-generated quote defaults to Client; R-239-3 TPS user may select any option; R-239-4 missing client tag falls back to the TPS tag; R-239-5 search and filter by either tag number.
Cases (spec `point239-client-tags.spec.ts`): P239-01 default TPS (positive) · 02/03 eligible-parts client vs TPS tag, no client tag (edge) · 04A/C/D/F mixed case, lowercase, special chars, unicode kept exactly (edge) · 05 120-char tag · 06 each mode persists, lines change · 07 fallback in every mode · 08 invalid values 400 (negative) · 08b wrong case accepted 200 (observation) · 09 unknown id / no token · 10 and 10b CRUD of client tag, new and existing lines follow · 11 whitespace-only = no client tag · 12 UI selector, reload persistence · 13 search box finds both tags · 14 All Equipment Tags filter · 15 Quotations list has no search (open question) · 16 label/header case · 17 PDF per mode, immutability after issue (needs SQ_ALLOW_ISSUE=1). Role probes: Client Admin default Client, read-only label, PUT 403 (zz-p239-client-admin*); External/Affiliate (zz-p239-ext); Engineer same as Super Admin (zz-p239-engineer-probe).
Open: Q-239-1 should the customer be able to pick a mode (build shows read-only Client)? Q-239-2 should the Quotations list be searchable by tag? Q-239-3 should a TPS-created quote default to Client when the client's project has client tags?

## UI drift 23 Nov 2026 (specs updated to the live behaviour; not tag-data regressions)
Found by a TPS Engineer run and a full re-run of the module on 23 Nov 2026. Each item is a **product change** (spec updated) unless marked **defect**. Replaces, where they differ, section 4 (as-built 27 Oct) and the 9-basis assumption of section 8.

| Area | Was (27 Oct) | Now (23 Nov) | Specs changed |
|---|---|---|---|
| Sidebar, Super Admin | Spare Quotes > Quotations / History | Quotations / Pending review / Follow-up / Orders / Insights. Engineer sees the same without **Insights** | sq-ui SQ-UI-01, sq-engineer SQ-ENG-01 |
| Orders page | `/spare-parts/orders-history`, title "Orders / History", Issued quotes, "No quotes found." | `/spare-parts/orders`, title **Order Confirmations**, "N order confirmations - drafts and issued orders", columns ORDER CONFIRMATION / QUOTATION / CLIENT / PROJECT / CLIENT PO / PO DATE / STATUS / ISSUED / LINES / VALUE | SQ-UI-05, SQ-ENG-03 |
| Quotations list | 6 columns, loaded instantly | 7 columns (new **VALID UNTIL**, plus a blank actions column with **Renew Quotation** on issued rows and a "CONVERTED - OC-nnnn" link on ordered quotes); the page first shows "0 quotes / Loading..." (slow dev list) | SQ-UI-02/03/04, SQ-ENG-02 |
| New Quote dialog | 2 labels, 1 select (9 bases) | + **3. Quotation scope** radios (Project-Wide Consolidated default / Multiple-Project / Factory-Wide Consolidated) and a **Tag numbers** select (TPS Tags default / Client Tags / Both (Client + TPS)); **2 selects** so `locator('select')` is ambiguous | SQ-UI-10/14/15, SQ-ENG-04/06, SQ-CUST-02 |
| Quotation bases | 9 (All Project, Two-Year, Consumables, Replacement, Overhaul, Critical, Strategic, Commissioning, Custom) | **6**: TwoYearOperating, ConsumableWearPart, **CriticalStrategic** (new), Overhaul, Commissioning, CustomSelection. `AllProjectSpareParts`, `Replacement`, `Critical`, `Strategic` -> API **400** "That quotation basis is no longer offered..." | helpers.ts BASES / REMOVED_BASES, SQ-API-03/03c, SQ-STD-03, SQ-ENG-17/40 |
| Standard quote content | one group per P&ID, qty = master column | Two-Year / Consumables / Critical+Strategic are **project-wide consolidated**: one group "Project-wide", every part once with its `pidNumbers` list, `selectionScope` ProjectWide, `qtyFactorPercent` 30, `isConsolidated` true, qty = ceil(30 % x total base quantity over all P&ID occurrences), min 1 (verified for the QA parts, SQ-STD-04). **Overhaul and Commissioning stay per-P&ID** (`isConsolidated` false, no scope) - observation, client has not ruled (new Q-SQ-54) | sq-data-flows SQ-STD-01/02/04/05/07/18/19 |
| Zero-quantity lines | loaded as qty-0 lines (D-02) | **gone** (D-02 fixed): every loaded line has qty >= 1 | SQ-STD-18 |
| Custom label | "Two-Year Operating Spares - Custom Spare Parts Selection" | "Custom Spare Parts Selection - Based on Two-Year Operating Spares" + project-wide hint (Q-SQ-27 closed); toast "Quote is now a Custom Selection..." | SQ-UI-41 |
| Builder, Custom draft | add-parts panel inert until a P&ID is chosen, hint "Select a P&ID above..." | filters live from the start: "All Project Spare Parts" (scope/P&ID), All Suppliers, All Equipment Tags, search "...description, tag..."; "No spare parts match the current filters. 0 parts listed"; **Tag numbers** selector on every draft; Remarks box + **Save Remarks**; hint "Minimum Order Fee EUR 300.00 applies below EUR 1,000.00" is always shown (the fee is charged only once parts exist) | SQ-UI-21/22, SQ-ENG-11 |
| Minimum Order Fee | added at issue/recalc | added as soon as the first line is added (subtotal < 1,000) - e.g. a customer draft with one 200.00 line has 2 charge lines | SQ-ENG-21 (compares with the state before the writes) |
| Issued quote buttons | Export PDF / Create Corrective Revision / Withdraw | Export PDF / **Create Order Confirmation** / **Renew Quotation** / Create Corrective Revision / Withdraw | SQ-ENG-60/71 |
| Pricing Rules | 3 rules (COO, Invoice, Minimum Order Fee) | **4 rules**: + **Spare Part Sales Price = cost / divisor 0.60** (`SparePartSalesPriceDivisor`); a "QUOTATION SETTINGS" block was added | SQ-PR-01, SQ-PR-02..06 |
| Bell text | "Quote PQnnnn (R00) needs pricing review." | "Quote PQnnnn (R00) needs TPS review: <part> - NO PRICE" | SQ-NTF-02 |
| Eligible parts | 13 rows, 3 P&IDs | 70 rows on 12+ P&IDs (more seed data on 2609-01; QA parts S01035-39 sit on 12 P&IDs) | SQ-CUS-05, SQ-DATA-01, SQ-ENG-30 |
| PDF | "SPARE PART QUOTATION", Email/Date, overlapping headings, no TAG, no footer | "PART QUOTE", **Contact: claus.siegaard@tps.ltd**, **Issue date**, wrapped headings "LIST PRICE/ UNIT", thousands separators, LEAD TIME column, TAG line, one address block, long **TERMS AND CONDITIONS**, footer with UEN; "FINAL QUOTATION VALUE (EXCL. FREIGHT) EUR n". Project-wide quotes print each part once with "P&ID: a, b, c" | sq-pdf |
| Auth | JWT bearer | opaque bearer token (not 3 parts) | SQ-ENG-50 |
| Request timeouts | default 10 s | dev calls often need 15-40 s; `QuoteApi` now passes a 60 s timeout (a 10 s timeout caused false failures on create) | helpers.ts |

### Defects found FIXED by this run (markers `test.fail` removed)
F-SQ-01 (any basis string accepted: now 400; only the lower-case enum name `customselection` is still accepted, recorded as observation), F-SQ-02 (missing / 0 / negative / unknown projectId: now 4xx), F-SQ-07 partly (negative, missing and 1e15 manual-charge amounts now refused; unknown/reserved type and 20 000-char description are still open), F-SQ-15 (unrelated / unknown P&ID or part: now 4xx), F-SQ-16 (quantity 0 / negative / 1e9 now refused), F-SQ-23 title and F-SQ-23b address, F-SQ-25 contact e-mail, F-SQ-26 heading overlap, F-SQ-27 TAG line (PDF). F-SQ-24 (footer) is **partly** fixed: UEN/registered office present, the client's "computer-generated document" sentence is worded differently - marker kept.

### New observations
- **F-SQ-28 (observation, ask the client):** an Engineer opening a **customer** draft sees the banner "Customer Draft - Read-Only" and every write is 403, **except** the Remarks box: `PUT /api/spare-part-quotes/{revisionId}/remarks` answers 200 and stores the text (printed on the PDF). Evidence zz-probe-drift3-23nov.spec.ts. Is TPS allowed to write remarks on a customer's draft?
- **F-SQ-06 still open (cross-quote write):** the path id of a write is a REVISION id, so a draft's QUOTE id is the revision id of some other quote. `PUT /spare-part-quotes/{other revision id}/charges/{charge line of draft B}/override` succeeded once as Engineer on a customer draft (200 instead of 403) when the quote id collided with an Engineer-owned revision. sq-engineer SQ-ENG-22 therefore asserts 403 only for the draft's own revision id and notes the cross-quote case.
- Quotations list loads every row (49 on 23 Nov, `hasMore` false). helpers `openQuoteFromList` now waits for "Loading...", and when a new draft is not in the list it opens it through the app router (`history.pushState` + `popstate`) using the revision id that `QuoteApi` recorded (NUM_REV).
- Project picker in the New Quote dialog lists only the first ~25 matches (searching "26" ends at 2607-05, so 2609-01 is not offered until its own number is typed).
- Q-SQ-54 Overhaul / Commissioning stay per-P&ID while the other standard bases are consolidated - intended? Q-SQ-55 does "Insights" (Super Admin) belong in the Engineer menu?
- Q-SQ-53 (= F-SQ-28 above) may TPS edit the Remarks of a customer draft? Q-SQ-56 the customer's My Quotations list still shows TPS drafts of a project the customer has no grant on (2607-04-PQ0665/666, F-SQ-09 unchanged).
- Customer side (Client Admin) 23 Nov: Get Quote = "Request a Quote" with 6 bases + quotation scope radios (no Tag numbers select: customer is fixed to Client tags), project box placeholder "Select a project", and a new block **"Start from an earlier order" / Reorder** (lists OC-0001, OC-0002; "Reorder creates a new draft. Prices, lead times and availability are read from Master Data today."). My Quotes: 7 columns incl. VALID UNTIL and Renew Quotation. My Orders: `/spare-parts/orders`, "Order Confirmations - N order confirmations - issued orders, read-only", 9 columns, ISSUED rows only.
- Test-run environment note (23-24 Nov): the dev front end served a 4 MB bundle at ~180 KB/s, so `page.goto('/login')` often exceeded 30 s. Run slow days with `TIMEOUT_NAVIGATION=120000 TIMEOUT_ACTION=30000 TIMEOUT_ELEMENT=30000 npx playwright test ... --timeout=240000`.

---

## 16. Client-confirmed scope of the "Spare Quote improvement docs" (3 Nov 2026), added 25 Nov 2026

**Sources compared.** (A) Artifact "Spare Quotes UI Concepts" = QA/product proposal of 5 additions (mockups, sample data). (B) Google Doc "Spare Quote improvement docs" = **TPS input of 3 Nov 2026** (the client's rulings). **Rule used: where A and B differ, B (the client's doc) is final.** Spec: [sq-nov-confirmed-scope.spec.ts](sq-nov-confirmed-scope.spec.ts) (IDs `SQ-NOV-<O|R|G|V|I|S><nn>`). Roles verified: Super Admin, TPS Engineer, Client Admin (External / Affiliate on the API where credentials exist). Project 2609-01 only.

### 16.1 Decision register: what is final

| # | Proposal in the artifact | Client ruling in the doc | Final | Cases |
|---|---|---|---|---|
| 1 | **Accept Quotation** button + order dialog (PO no., file, address, date) + Orders board (Received / Confirmed / Shipped / Delivered) | Not required: POs arrive by e-mail; **the issued Order Confirmation is TPS's acceptance**. Quote PDF must say "To place an order, please send your Purchase Order to claus.siegaard@tps.ltd, quoting the quotation number and revision." PO is uploaded **as a PDF for reference only**, linked to the quotation revision and the OC. OC has its own number/status; lead time + delivery terms completed before issue. DO / Commercial Invoice / Packing List, partial deliveries, multi-supplier inbound shipments: infrastructure designed now, detailed flow from Claus later | **Doc** (no Accept; OC chain) | O01-O22, O30-O37 |
| 2 | Reminder at day 23/28, Accept / **Request extension** / Renew, outcome select (Won/Lost...) | One-month validity with expiry shown; reminder before expiry by notification; **Accept removed; Extend Validity removed**; **Renew Quotation** before or after expiry = next revision, latest master prices, recalculated, new validity, previous revision unchanged; auto-issue if all parts valid, **otherwise TPS review** (archived / unavailable). Follow-up list for all authorised TPS users; **only the assigned owner (Claus for now) records outcomes**, others read-only; owner configurable | **Doc** | R01-R22 |
| 3 | Hint "Add about EUR X...", lead time "2 wks in stock", Reorder from earlier order **or saved list** | Hint text "Add approximately EUR X of spare parts to avoid the minimum-order fee." real time, basis = spare-parts total **after discount**; **Lead time shows TBD** (TPS cannot confirm before the supplier; confirmed at OC stage); Reorder = new draft, current prices/availability from Master Data, source = **issued OC only**, archived/unavailable parts flagged; no Accept; **saved lists deferrable** | **Doc** | G01-G15 |
| 4 | Owner, due time, escalation, internal notes, override approval by Super Admin | **Routine review not needed**: current Master prices, quote auto-issues; review only for archived / obsolete / unavailable / no valid price; Master Spare Parts needs a **Superseded By** link; **a spare part must always have a price** | **Doc** (owner / SLA / notes / approvals dropped) | V01-V13 |
| 5 | Tiles: quotes issued, quote-to-order, **median time to issue, EUR expired unordered**; funnel; fix-these-prices | Remove median time and expired-unordered. Show quotes issued (count + value), confirmed orders (count + value), conversion, **gross margin value + %**, top clients / suppliers / parts by confirmed order value, supplier share and customer share (value + %), filters Client / Project / Supplier / Category / Year-Month-custom range; charts (donut for share, line/bar for trend); **TPS users only (Super Admin, Engineer)**; purchases = **issued OCs**; converted = linked OC issued; margin = selling value minus spare-part cost, excluding taxes and freight | **Doc** | I01-I19 |

### 16.2 What exists on dev (25 Nov 2026) and what is missing

Built: VALID UNTIL + days left, Renew Quotation (list + quote), Follow-up page + API, Quotation Settings (validity, reminder days, order e-mail, owner, qty factor), Order Confirmations (draft / issue / PDF, per-line lead time, PO upload), Reorder from an issued OC, minimum-order-fee hint, lead time TBD, Superseded By, mandatory cost, Insights page + API, Pending review page. Not built: DO / Commercial Invoice / Packing List / shipments (all 404), saved lists, follow-up owner not configured (F-NOV-02), no evidence yet for the reminder scheduler (R20).

### 16.3 Rules (R-NOV)
1 no Accept / Extend anywhere (UI, API) · 2 quote PDF carries the PO instruction sentence · 3 order e-mail comes from Quotation Settings · 4 issued quote and issued OC are immutable · 5 OC only from an Issued quotation revision **after the client PO PDF is uploaded** (API: "Upload the client PO first.") · 6 OC number only when Issued · 7 validity = issue date + validityMonths · 8 reminder days list (default 7,2) · 9 outcomes are recorded by the follow-up owner only · 10 hint X = ceil((threshold - after-discount total) / (1 - discount rate)), Draft only · 11 lead time TBD on quotes, weeks per OC line · 12 reorder: Draft, issued-OC source, master prices · 13 pending review only with a reason · 14 Superseded By: not itself, must exist, no loop · 15 cost required and above zero · 16 Insights: Super Admin only on dev, values from issued OCs, margin from the cost snapshot.

### 16.4 Results of the first full run (25 Nov 2026; Super Admin + Engineer + Client Admin; External / Affiliate have no credentials)

112 tests: **75 passed, 31 skipped (guarded / data / fixme), 6 failed on the first run.** The 6 were test-side (stale route, collapsing menu group, regex) or known defects that had to be split out, and were fixed; the re-run of those groups gave 17 passed, 1 skipped. Known defects are marked `test.fail(true, 'F-NOV-xx')`: the case passes while the defect exists and goes red when it is fixed.

| ID | Verdict | Evidence |
|---|---|---|
| **F-NOV-01** | NOT FIXED | 30 MB client-PO upload answers **502 Bad Gateway (HTML page)**, expected 413/400 (O20b) |
| **F-NOV-02** | NOT FIXED (config) | `followUpOwnerUserId` = null on dev. API `PUT /follow-up/{rev}` by Super Admin = **403 "Only the follow-up owner can record outcomes."**, so nobody can record an outcome; doc says Claus is the owner (R09, R11). Owner options list = 13 TPS users only (R10 OK) |
| **F-NOV-03** | DOC vs BUILD | Doc: Insights for "Super Admin, Engineer"; build: Engineer API 403 + no menu (I02, Q-SQ-55) |
| **F-NOV-04** | NOT FIXED | `/spare-part-insights/filter-options` has `suppliers: []`, `categories: []`: the doc's Supplier / Category filters and the "Alfa Laval" example (I10) cannot run (I09) |
| **F-NOV-05** | NOT FIXED | Insights `grossMargin` 0, `marginPercent` null, `linesWithoutCost` 10: OC lines have `unitCostSnapshot` null (I11) |
| **F-NOV-06** | NOT FIXED | 100% of confirmed value in supplier "No supplier" (I12). Master PUT demands a supplier or equipment link, the seeded parts have none |
| **F-NOV-07** | NOT FIXED | OC draft accepts PO date 1900-01-01 (O13b) |
| F-SQ-12 | still open | Quotations list dates are 11/27/2026 (MM/DD/YYYY), also the new VALID UNTIL column; rule is DD MMM YYYY (R04b) |

Passing highlights: no Accept / Extend on an Issued quote for Super Admin, Engineer, Client Admin (O01); PDF carries the PO sentence, printed in capitals (O02); issued quote and issued OC immutable (O04, O17); OC fields and PDFs for 3 roles (O05, O18); OC refused on a Draft quote, bad ids and before PO upload (O08, O09, O09b); PO upload / download / delete round trip, 4 bad file types, auth (O19-O21); OC lead-time validation, no duplicate OC, role refusals (O11-O14, O16); expiry = issue + 1 month for every issued quote, daysLeft consistent (R02, R03); follow-up role matrix and content (R06-R08, R10, R14); renew negatives (R16); hint text, real-time update, threshold flip, Draft only, customer view (G01-G04); lead time TBD in UI and PDF (G05, G06); reorder from OC-0002 creates a Draft linked to the OC, Draft OC refused, role matrix (G07-G11); Pending review menu and reasons on every quote created after 18 Nov (V01, V02); Superseded By set / self / unknown / loop / clear, cost required on create and edit, role refusals (V05-V10); Insights role matrix, tiles, breakdowns, conversion 2/15, shares add up, filters incl. unknown ids, 16 malformed inputs never 500, UI shows the headings and charts (I01, I03-I08, I13-I16); security matrix, forged tokens, error-body leaks (S01-S05).

**Observations for the client (no verdict invented):** quote PDF Terms say "VALID FOR 30 CALENDAR DAYS" while the rule is one month; Insights confirmed value = spare-parts total only (OC charges such as COO EUR 250 excluded: 309,808 vs 310,308); 19 older Pending TPS Review quotes (27 Oct - 4 Nov) have no review reason; converted quotes are listed last in Follow-up; whether the client may see Draft OCs (O07 records it).

### 16.5 Not executed yet (need a go-ahead or data); all registered, none dropped

| Group | Cases | Why not run | How to run |
|---|---|---|---|
| Issuing / renewal | R17 renew, O15 issue-before-complete refusal, V03 auto-issue, V04 unpriced part to Pending review | Each leaves an undeletable Issued/Pending quote and mails the client users | `SQ_ALLOW_ISSUE=1` |
| Settings | R12, R13 (owner records outcome + negative inputs), R22 settings validation | Temporarily changes the shared Quotation Settings (restored in afterAll) | `SQ_ALLOW_RULE_WRITES=1` |
| Data-dependent | R18 (archived part on renew), R19 (changed master price on renew), G13 (archived part flagged on reorder), G14, V11, V12, I17, I18 | Need an own part inside an own issued quote / an OC issued with freight; OC issue is irreversible | after a go-ahead, build P_NOV fixtures |
| Time-dependent | R20 reminders at 7 / 2 days, R21 expired quote | Needs a quote close to or past expiry (oldest expire 27 Nov 2026) | run on 27-28 Nov |
| Not built | O30-O36 DO / Invoice / Packing List / partial shipments / inbound suppliers / PO-differs flow, G15 saved lists | Client: detailed flow from Claus later | `test.fixme` names keep them visible; O37 goes red when the endpoints appear |
| Manual | e-mail delivery (R15 checks the bell only), PDF look of a renewed quote | no inbox | manual |

### 16.6 Open questions for the client (new)
Q-NOV-1 Insights for Engineer too (doc says yes, build says no)? · Q-NOV-2 Should Insights order value include OC charges (COO / Invoice)? · Q-NOV-3 PDF Terms "30 calendar days" vs "one month": which wording? · Q-NOV-4 May the client see Draft OCs? · Q-NOV-5 Which user account is Claus (follow-up owner)? · Q-NOV-6 PO date range / future dates allowed? · Q-NOV-7 Maximum PO upload size to show in the message (today a 502)? · Q-NOV-8 Does Reorder take the OC quantities only, or the whole quotation?

### 16.7 How to run
```bash
SHD=<tmp> TIMEOUT_NAVIGATION=120000 TIMEOUT_ACTION=30000 TIMEOUT_ELEMENT=30000 npx playwright test tests/spare_quotation_module/sq-nov-confirmed-scope.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --retries=0 --timeout=300000
# guarded groups (user go-ahead needed):  SQ_ALLOW_ISSUE=1   and/or   SQ_ALLOW_RULE_WRITES=1
```
Needs `pdftotext` on PATH for the PDF cases (they skip without it). A full run takes about 15 minutes on the slow dev front end. Test data: reads PQ2253 (own issued quote from the point-239 run), attaches and removes a PO on it, creates and deletes draft quotes, draft OCs and `P_NOV_*` spare parts by exact id. `zz-probe-nov-triage.spec.ts` and `zz-explore-nov-doc-features.spec.ts` are local evidence only.

### 16.8 Full run with both guards on (25 Nov 2026, SQ_ALLOW_ISSUE=1 + SQ_ALLOW_RULE_WRITES=1, user go-ahead "fully run")

Result: **90 passed, 23 skipped (fixme / not built / data), 1 failed (I14, test-side menu toggle, fixed and re-run: passed).** Guarded cases that ran and passed: R17 renew, O15 incomplete OC refused, V03 auto-issue, V04 unpriced part to review, R12 / R13 owner records outcome + negative inputs (owner temporarily set, settings restored: `followUpOwnerUserId` null again).

New facts from the guarded cases:
- **R17 Renew of PQ2253** created **PQ2253 R01 in Pending TPS Review** with reason "S01345... S01350 NO PRICE": the P239 test parts have no price in master, so renewal correctly goes to TPS review (doc rule); the previous revision R00 stayed Issued and unchanged. A renewal that auto-issues needs all parts priced: covered by V03.
- **V03** priced quote auto-issued (PQ2281, Issued, no reviewReason). **V04** unpriced part: PQ2282 Pending TPS Review, reason "S01038 ... NO PRICE".
- Data left by the guarded run (undeletable by design): PQ2253 R01, PQ2281, PQ2282. Issuing mailed ROGGER CLIFF client users.
- **Leftover Drafts** (not deleted: could not be removed by the suite): PQ2254 (TPS), PQ2259, PQ2262, PQ2268, PQ2271, PQ2277, PQ2280 (created by the Client Admin account, reorder / hint tests). Delete by exact id with the Client Admin session once the user agrees.

### 16.9 Open issues and not-implemented list (as of 25 Nov 2026)

**Open defects:** F-NOV-01 (oversize PO 502), F-NOV-02 (no follow-up owner configured: nobody can record outcomes), F-NOV-03 (Insights Engineer 403 vs doc), F-NOV-04 (Insights supplier / category filter lists empty), F-NOV-05 (gross margin 0: no cost snapshot on OC lines), F-NOV-06 (100% "No supplier"), F-NOV-07 (PO date 1900 accepted), F-SQ-12 (date format MM/DD/YYYY incl. VALID UNTIL).

**Client-confirmed functionality NOT implemented:** Delivery Order, Commercial Invoice, Packing List generation; shipment entry (actual quantities, packages, dimensions, weight, country of origin, shipment date); partial deliveries / multiple shipments per OC; inbound supplier shipments with their own freight and documents; PO-differs-from-quotation revise-first control; saved lists for reorder (deferrable); configured follow-up owner (setting exists, empty); working supplier / category Insights filters and margin; Insights for Engineer (if the doc stands).

**Cases still without an automated verdict (fixme, need data or time):** R18 archived part on renew, R19 changed master price on renew, R20 reminder at 7 / 2 days (needs time; oldest quotes expire 27 Nov), R21 expired quote, R22 settings validation, G13 / G14 reorder flags archived parts and refreshes availability, V11 archive impact, V12 pending-review resolution, V13 removed proposal items absent, I17 / I18 Insights after a fresh OC and freight exclusion, I19 export (not requested).

### 16.10 Doc-only traceability matrix (requirements taken ONLY from the Google Doc "Spare Quote improvement docs", 3 Nov 2026; the artifact is not a source)

Status words: **Verified** = a passing case proves it on dev · **Defect** = built but wrong · **Not implemented** = nothing on dev · **Not proven** = exists or is plausible, but no case has proven it yet (fixture or time needed). The artifact-only case V13 ("proposal items absent") was removed from the spec.

| Doc § | Requirement stated in the doc | Status | Evidence / case |
|---|---|---|---|
| 1 | "Accept Quote" function not required; no Accept / online order action | Verified | O01 (Super Admin, Engineer, Client Admin), O04 |
| 1 | Issued OC is TPS's formal acceptance; OC has own number and status | Verified | O05, O06 |
| 1.1 | Quotation created and issued through LiveAccess by the client or TPS | Not proven | SA issue proven (V03); **client-issued quote not tested** |
| 1.1 | Once issued, quotation is read-only | Verified | O04 |
| 1.1 | Quote PDF says "To place an order, please send your Purchase Order to claus.siegaard@tps.ltd, quoting the quotation number and revision." | Verified (printed in CAPITALS) | O02 |
| 1.2 | New revision when changes are required; issued revisions stay read-only | Verified (earlier suite SQ-ENG-60/71 + O04) | corrective revision exists |
| 1.2 | If the client's PO differs, TPS must revise the quotation before generating the OC | **Not implemented** (no system control) | no case possible; process rule |
| 1.3 | Client PO uploaded as PDF for reference; no PO line data needed; PDF linked to quotation revision and OC | Verified | O19, O20, O10 (OC shows the PO file) |
| 1.4 | OC generated from the agreed revision, references quotation number/revision and client PO number | Verified | O05, O10 |
| 1.4 | PO number, PO date, PO PDF recorded or linked on the OC | Verified for the issued OCs (poNumber, poDate, PO file present); the edit call itself only observed | O05, O13 (weak) |
| 1.4 | Lead time, delivery terms and other required information complete before issuance | Verified | O15 (issue of an incomplete draft refused), missingFields on draft O10 |
| 1.4 | Issued OC is the controlling document | Verified | O17 |
| 1.5 | Delivery Order, Commercial Invoice, Packing List generated from issued OC + master data + shipment details | **Not implemented** | O37 (404), O30-O32 |
| 1.5 | Shipment quantities, package count, dimensions, weight, country of origin, shipment date entered before generation | **Not implemented** | O30-O32 |
| 1.5 | Partial deliveries and multiple shipments against one OC | **Not implemented** | O33 |
| 1.5 | Inbound supplier shipments from different suppliers/countries plus outbound client deliveries, each with freight and shipping documents | **Not implemented** | O34 |
| 1.5 | Infrastructure designed now to support these stages (Claus sends detail later) | **Not implemented** (no shipment API at all) | O37 |
| 2 | Issued quotation valid one month and displays expiry date | Verified; date shown as 11/27/2026 (**Defect F-SQ-12**, global format rule) | R02, R04, R04b |
| 2 | Client receives a reminder before expiry via notification | Not proven (bell text found for quotes inside 7 days, loose check; no scheduler evidence) | R15, R20 |
| 2 | Accept option removed | Verified | O01 |
| 2 | Client can select Renew Quotation before or after expiry | Before expiry verified; **after expiry not proven** (no expired quote yet; PQ0805 / PQ0002 expire 27 Nov) | R04, R17, R21 |
| 2 | Renewal copies quotation to next revision, new one-month validity, previous revision unchanged | Revision + previous unchanged: Verified (R01 created, R00 identical). New one-month validity: **not proven** (R01 went to review, no expiry yet) | R17 |
| 2 | Renewal retrieves latest applicable master prices and recalculates | **Not proven** (no price change fixture) | R19 |
| 2 | Renewal auto-issues when all prices and parts are valid | **Not proven** (renewal tested only on parts without price; auto-issue proven on Generate, not on Renew) | V03, R17 |
| 2 | Unavailable or archived part: renewal goes to TPS review | Missing price: Verified (R01 Pending TPS Review). Archived / unavailable: **not proven** | R17, R18 |
| 2 | Extend Validity removed | Verified (no extend endpoint) | R05 |
| 2 | Follow-up shows quotations approaching expiry with remaining validity | Verified | R07 |
| 2 | All authorised TPS users may view the follow-up list | Verified for Super Admin and Engineer | R06, R14 |
| 2 | Claus is the assigned person for follow-up actions and recording outcomes | **Defect F-NOV-02**: no owner set, nobody can record | R09, R11 |
| 2 | Other TPS users read-only unless assigned | Verified (Engineer refused 403) | R08 |
| 2 | Follow-up ownership configurable | Verified (owner set to a test user and restored) | R12, R10 |
| 3 | Fee hint updates in real time, same basis as Pricing Rules (spare-parts total after discount) | Verified | G01, G02 |
| 3 | Hint wording "Add approximately EUR X of spare parts to avoid the minimum-order fee." | Verified (exact text) | G01 |
| 3 | Quotation shows TBD under Lead Time; confirmed lead time entered at OC stage | Verified (UI + PDF + OC line lead time) | G05, G06, O12 |
| 3 | Reorder creates a new draft, does not duplicate old prices | Verified draft + link to OC | G07 |
| 3 | Reorder refreshes current prices, lead times and availability from Master Data | **Not proven** (no price change fixture; lead time is TBD) | G08, G14 |
| 3 | Archived / unavailable / no-longer-applicable parts from an earlier order flagged for replacement or removal | **Not proven** (API returns flaggedLines; no archived-part fixture) | G13 |
| 3 | "Earlier order" = an issued Order Confirmation only | Verified (Draft OC refused, only issued offered) | G09, G11 |
| 3 | No online Accept / order placement | Verified | O01 |
| 3 | Saved lists (deferrable) | Not implemented (allowed by the doc) | G15 |
| 4 | No routine TPS review; current Master prices auto-issue the quotation | Verified | V03 |
| 4 | TPS review only when an item is archived, obsolete, unavailable or has no valid replacement price | No-price: Verified (V04, reason shown). Archived / obsolete / unavailable: **not proven** | V04, V11, V12 |
| 4 | Master Spare Parts has a Superseded By link to the replacement part | Verified (doc believed it missing; it exists and validates self / loop / unknown id) | V06-V08 |
| 4 | A spare part must always have a price | Verified (cost required on create and edit) | V09 |
| 5 | Insights for authorised TPS users (Super Admin, Engineer) only | **Defect F-NOV-03**: Engineer refused; Client / External refused is correct | I01, I02, I16 |
| 5 | Median time to issue and EUR expired unordered NOT shown | Verified | I03 |
| 5 | Number and value of quotations issued | Verified | I03, I06 |
| 5 | Number and value of confirmed orders | Verified | I03, I05 |
| 5 | Quote-to-order conversion rate | Verified (2 of 15 = 13.3) | I06 |
| 5 | Gross margin value and percentage | **Defect F-NOV-05** (0 / empty: no cost snapshot) | I11 |
| 5 | Top clients, suppliers, spare parts by confirmed order value | Clients, parts: Verified. Suppliers: **Defect F-NOV-06** (all "No supplier") | I04, I12 |
| 5 | Supplier share and customer share by value and percentage | Customer: Verified. Supplier: **Defect F-NOV-06** | I07, I12 |
| 5 | Combined filters Client, Project, Supplier, Spare-part category, timeframe (year, month, custom range) | Client, project, timeframe: Verified (API). Supplier, category: **Defect F-NOV-04** (lists empty) | I08, I09 |
| 5 | Worked examples (Alfa Laval for a client + project in 2026, its % of client orders and of all orders) | **Defect / cannot run**: no supplier or category data | I10 |
| 5 | Summary figures, tables and charts (donut for supplier share, line/bar for trend) | Charts present (SVG); chart types not individually confirmed; supplier donut has no meaningful data | I14 |
| 5 | Purchases counted from issued OCs, not quotations; converted = linked OC issued | Verified | I05, I06 |
| 5 | Margin excludes taxes and freight | **Not proven** (margin is 0) | I11, I18 |

**Count (57 doc requirement lines; rows with mixed status are counted by their first status):** about 30 Verified, 8 Defect (F-SQ-12, F-NOV-02, F-NOV-03, F-NOV-04, F-NOV-05, F-NOV-06 and two rows that depend on them), 7 Not implemented (all of §1 step 5 and the PO-differs control), 11 Not proven (renew after expiry, renew with a changed price, renew auto-issue, archived / obsolete / unavailable part on renew, issue and reorder, reminder notification, client-issued quote, new validity after renewal, Insights margin exclusions). Defects that are **not** from the doc (own QA findings): F-NOV-01 oversize PO 502, F-NOV-07 PO date 1900.

### 16.11 Full-data verification (25 Nov 2026, spec [sq-nov-fulldata.spec.ts](sq-nov-fulldata.spec.ts), 46 cases, SQ_ALLOW_ISSUE=1)

**Why:** the first rounds used seed parts with no supplier, no cost snapshot and no category data, so Insights looked broken. This round builds complete own master data and checks the numbers against independently computed expectations.

**Fixtures (own, "P_NOV2 ... SAFE TO DELETE"):** FA cost 100 (supplier ALFA LAVAL, 2-year qty), FB cost 60 (BURKERT, consumable), FC cost 300 (ALFA LAVAL, overhaul), FD cost 90 (NO supplier on the part, supplier only on the linked equipment, critical), FE cost 24 (BURKERT, strategic). All linked to QA equipment E11768. A part becomes quotable only after a system line of its equipment exists (line added to own test system P25, rev 165, tag seq in state file). Ids in `$SHD/nov2-state.json`.

**Verified with full data (all passing):** selling price = cost / 0.60 rounded to cents (8 costs 0.01 to 99,999.99); eligible parts carry the price; quote arithmetic (line value, subtotal, COO, final to the cent); line discount 10% (net, discount amount, total, final); Freight added to charges; minimum-order-fee boundary (9 x 100.00 = 900 fee, 10 x 100.00 = 1,000.00 no fee) and hint amount; fee with discount (135.00 + 300 + 250 = 685.00, hint 962); quantity edge cases; auto-issue; PDF shows every line, total, final, PO sentence; OC needs the PO, copies lines, cost snapshot per line, lead time 4 weeks, issues with OC number; OC PDF; Insights after issuing: quotations +1, quoted value delta, orders +1, confirmed value +parts total, conversion +1, **gross margin = independent sum(qty x (price - cost))** (920.01 on this order, 40.0 %), margin excludes charges and the Freight line; supplier filter ALFA LAVAL = 1,650.01 value / 660.01 margin / 40.0 %, BURKERT = 500.00 / 200.00; supplier share values add to confirmed value and percentages match; the doc's example (ALFA LAVAL for client + project + 2026, % of client orders, % of all orders); client, project, month, custom range, other year filters; top parts by value; UI figures equal API figures; **renewal after a master price change by the Client Admin** (R01 Issued, FA at 216.67, totals recalculated, new one-month validity, R00 unchanged, second renew refused "A newer revision already exists"); **archived part on renew goes to Pending TPS Review** with reason "ARCHIVED (replacement S01368)"; **reorder at today's prices** (FA 216.67 not 166.67, archived FB flagged with replacement FE, resolve swaps FB for FE at qty and price 40.00, draft then issues); **client creates and issues** a quotation itself; role cross-checks.

**Role and security checks that pass:** Client Admin read 200 but every write on the issued quote and OC (remarks, charges, clear, withdraw, revision, OC edit / issue / delete / lead time) 4xx, follow-up / insights / settings / pricing rules 403, settings PUT leaves settings unchanged; Engineer reads, 403 on insights / settings / owner options / follow-up write / master spare-part cost edit; External and Affiliate refused everywhere tested; mass assignment (status, ocNumber, finalValue, issuedAt, createdBy) ignored or refused; DELETE / POST on read-only endpoints 404/405, text/plain body 400/415, 2 MB JSON body < 500, no stack traces.

**Defects confirmed with full data** (marked `test.fail(true, 'F-NOV-xx')`, they go red when fixed):
| ID | Severity | Finding |
|---|---|---|
| F-NOV-04b | Medium | `categories[]` of `/spare-part-insights/filter-options` stays empty although all ordered parts have category quantities (UI: "Category is required for margin and Insights"). Category filter unusable |
| F-NOV-12 | Medium | Part FD has no supplier on the part, only on the linked equipment (ALFA LAVAL). Master accepts it ("supplier OR equipment link"), but Insights books its 150.00 under "No supplier" |
| F-NOV-09 | Medium (security) | Client Admin list hides 13 quotes (TPS Drafts of 2607-04 and 2609-01), but `GET /api/spare-part-quotes/{revisionId}` of PQ0664 returns 200 to the Client Admin |
| F-NOV-08 | Low | Bulk API accepts a part with every category quantity 0; only the UI form refuses it |
| F-NOV-10 | Low | `PUT /lines/{id}/pricing` accepts list price 0.00 and discount 100 (net value 0.00); only Generate refuses: "S01366 has a net value of 0.00. Lower the discount or remove the line." |
| F-NOV-11 | Low (API) | `sparePartsSubtotal` is already net of the line discount (1,333.34 with a 100.00 discount on 1,433.34); `discountAmount` 100 is shown again. The UI computes its own correct "before discount" 1,433.34 |
| F-NOV-13 | Low | Master cost 1,000,000,000,000 and 10.005 (3 decimals) accepted (no upper bound, no 2-decimal rule) |

**Retracted after full data (they were data gaps, not code defects):** F-NOV-04 suppliers filter empty, F-NOV-05 margin 0, F-NOV-06 100% "No supplier". With supplier, cost and category quantity on the parts they work (see proof screenshots). The old Insights lines without cost snapshot (10 lines, "10 lines without cost excluded") are historical data.

**Observations (no verdict):** client-created quotations carry a 10% line discount by default (SA-created: 0%), source not visible in Pricing Rules (Q-NOV-9); Generate with an unresolved archived reorder line is not blocked, it goes to Pending TPS Review; draft lines follow master price changes live; Insights value is the spare-parts total only, the page says so.

**Still not proven:** reminder notification at 7 / 2 days (needs the time window, quotes expire from 27 Nov), renew after expiry (no expired quote yet), lead time refresh on reorder (lead time is TBD by design).
