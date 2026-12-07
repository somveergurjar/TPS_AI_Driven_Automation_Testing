# Bug cards: Spare Quotations / Spare Parts

### BC-SQ-216: Bulk Upload preview will not accept a typed decimal
**Task / source:** client point 216 (LA Staging general comments): in Preview Upload Data the numeric cell (Price/Cost) would not take a decimal place when typed; copy-paste worked
**Where:** Spare Part > Bulk Upload > pick xlsx > Preview > Cost cell, Super Admin
**Status:** Fixed (as of 2026-11-17)
**Steps:** 1. Bulk Upload with a 1-row xlsx (Cost 615). 2. Preview. 3. Select the Cost cell, type 615.75, 232.36, 0.5.
**Expected:** every typed decimal is kept as typed.
**Actual:** all three kept exactly (input type=number step=any). No API write fired (preview only, Import not clicked). Note: the Price column the client screenshot showed is gone; preview now has only Cost, in line with the earlier "no Sell Price in master data" comment. A file with a "Price" header leaves Cost empty (not tested as a bug).
**Re-run:** see tests/TASK_REGISTRY.md (point216)
**History:** 2026-11-17 | Fixed | Claude | first run
**Test data left:** none (nothing imported)

### BC-SQ-210: Spare Part will not save although equipment is linked
**Task / source:** client point 210 (LA Staging general comments), screenshot shows red text "...Link the spare part to its equipment or set a supplier." with 1 linked equipment
**Where:** Spare Part > New Spare Part > Equipment Linking tab, Super Admin
**Status:** Fixed for the create flow (2026-11-17). NOT FIXED for edit-existing (2026-11-21): Spare Part Detail > Equipment Linking shows 0 linked after a save with 1 link; saving an edit fails
**Steps:** 1. New Spare Part, fill identification, categories, commercial. 2. Equipment Linking: click first available equipment (counter shows 1). 3. Save Spare Part.
**Expected:** saves without the link/supplier validation error.
**Actual:** API POST /api/spare-parts/bulk 200 (insertedCount 1, errorCount 0). UI: toast "Spare part saved successfully", back on list, no validation error.
**Re-run:** see tests/TASK_REGISTRY.md (point210)
**History:** 2026-11-17 | Fixed (create flow) | Claude | first run
**History:** 2026-11-21 | NOT FIXED (edit flow) | Claude | create part with 1 equipment (POST bulk 200), reopen Detail: linked counter 0. Edit description + Save: PUT /api/spare-parts/{id}/equipment 204 (sends empty list) then PUT /api/spare-parts/{id} 400 "Supplier is required for margin and Insights. Link the spare part to its equipment or set a supplier." Error text also clipped by the sidebar (see 209)
**Test data left:** none (parts deleted, 204)

### BC-SQ-209: Sidebar menu labels cut off
**Task / source:** client point 209 (LA Staging general comments): "Words are cut off", sidebar shows "Expert Catego...", "Spare Quo...", "Access Renew...". Earlier dev answer: no drag-resize, hover to see full name
**Where:** left sidebar on Spare Part Detail page (own part S01044), Super Admin, 1280x720
**Status:** Not fixed (as of 2026-11-17)
**Steps:** 1. Create a spare part, open its Detail. 2. Look at the sidebar menu.
**Expected:** full module names readable (wider menu, wrap, or resizable).
**Actual:** sidebar still 192px; "Expert Categories", "Spare Quotes" (shown as "Spare Quo..."), "Access Renewals", plus "Shift Management", "Global Search Settings" and the user name are clipped with an ellipsis. Only the native hover title carries the full name. No drag handle.
**Re-run:** see tests/TASK_REGISTRY.md (point209)
**History:** 2026-11-17 | Not fixed | Claude | first run
**Test data left:** none (part S01044 deleted, 204)

### BC-SQ-221-234: Spare Quotation round, client points 221-234 (235 excluded)
**Task / source:** client points 221-234 in "General comments - LA Staging 19 Aug26 (7).pdf"; retest requested 2026-11-18 (functional, then negative/edge, then API)
**Where:** TPS Super Admin Spare Quotes (Quotations, Orders, Pricing Rules), Client Admin CLIENT ROLE_SG My Quotes / Get Quote, project 2609-01
**Status:** Partially fixed (as of 2026-11-18). Fixed: 221b/c (Critical and Strategic combined, Replacement and All Project basis removed; API 400 "no longer offered"), 221d scope radios + unique components + min 1 + Critical qty 1, customise hides filters, 222a thousands comma, 222b5 (equal heights, buttons below list), 222c client project dropdown, 223 (client list has 0 TPS drafts), 224 Orders/Order Confirmations, 225 number lead time min 1 working weeks, 227 terms text + order line, 228 OC terms text, 229 total weight, 230 no orphan heading, 231 all 159 tags printed, 233 Remarks on quote + OC PDF, 234 Export to Excel (field picker, one row per line, numeric cells). NOT fixed: 221a Custom Selection has no "All Project Spare Parts" scope and no Supplier/Manufacturer filter; 222b1 no x on each filter (only Reset Filters); 221d 30% not configurable (Pricing Rules has 4 rules, no quantity factor); 221d relabel reads "Two-Year Operating Spares — Custom Spare Parts Selection" not "Custom Spare Parts Selection — Based on …", and the issued PDF shows "2-YEAR OPERATING SPARE" (no relabel, singular). Open: 229 Country of Origin untestable (seed parts have none), 226 logo needs visual check; Excel puts all tags/P&IDs of a consolidated component into one cell; API accepts selectionScope "Nonsense" (200); OC lead time typed "2.5" becomes 25. Blocked: 232 email (no inbox access), 236 (see BC-CD-236).
**Steps:** 1. New Quote dialog options/scope. 2. Custom Selection builder filters. 3. Standard quotes via API: unique lines, qty rules. 4. Customise, delete, restore. 5. Register/Orders/client views. 6. Issue own quote, read PDF text (terms, header, tags, remarks). 7. Upload PO, create+issue OC, OC PDF, Export Excel. 8. Negative: bad bases, qty 0/-1/1.5/1e9, remarks 2000/2001, second OC, issued OC edit/delete, no token.
**Expected:** per points 221-234.
**Actual:** see Status; full run log lines are printed as RESULT lines by the spec.
**Re-run:** see tests/TASK_REGISTRY.md (points 221-234)
**History:** 2026-11-18 | Partially fixed | Claude | first run
**Test data left:** issued PQ1661 (+ OC-0001), PQ1634 + OC id 1 (draft OC), PQ1633 (Pending TPS Review, cannot be deleted); drafts created by the run are deleted.

**History:** 2026-11-18 (later) | 232 Fixed: quote email (PQ1661, PQ1634) and OC email (OC-0001) received by the 2 ROGGER CLIFF client users, numbers/values match; attachment+subject unconfirmed | 226 logo and 229 line separator/wide tag text Fixed (PDF rendered to PNG) | 229 Country of Origin NOT FIXED: master S01039 countryOfOrigin=ITALY, but eligible-parts, quote line (PQ1661) and PDF all null/absent | Claude

### BC-SQ-218: Spare Part register filter function (client point 218)
**Task / source:** client point 218 "Spare Parts Management Register. Can we also have the filter function?"; dev note "header column expand with length of column data, reset filters vertical slash is missing"
**Where:** Spare Part (master list), Super Admin
**Status:** Partially fixed (as of 2026-11-19). Filters work, divider before Reset Filters present. Still open: text cells cut off, counter does not change with filter, filter does not find S00018 (only first 50 of 1,038 rows loaded).
**Re-run:** see tests/TASK_REGISTRY.md (point218)
**History:** 2026-11-19 | Partially fixed | Claude | first run after dev fix
**History:** 2026-11-23 (extras) | 222a Fixed (client login + 390-1280 px); 226 NOT FIXED on caps (footer mixed case, country printed twice) and postal code 06877 also on client PDF | Claude
**Test data left:** none

### BC-SQ-209-R2: Sidebar labels cut off (retest after fix)
**Status:** Not fixed (as of 2026-11-19): Expert Categories, Spare Quotes, Access Renewals, Shift Management, Global Search Settings and the user name still ellipsised at 192px (same as 2026-11-17).
**History:** 2026-11-19 | Not fixed | Claude | retest after dev fix (spec point209)

**History (221-234 failed cases):** 2026-11-19 | 222b1 Fixed; 221d 30% exists (Pricing Rules, Quotation Settings, Recommended Quantity Factor = 30 %, earlier Not fixed was wrong; effect of changing it not tested); 221a, 221d label, 229/226 Country of Origin, API selectionScope validation Not fixed | Claude
**History (corrected 2026-11-19):** BC-SQ-218 above tested the master Spare Part list; the dev's screenshot is the system revision Spare Parts tab, see BC-CD-218-SP. 209: the validation error ("Category is required for margin and Insights. Enter at least one category quantity.") is now a fully visible toast; the sidebar menu words are still cut off (Not fixed).

### BC-SQ-OPEN-23NOV: Spare Quotation open issues (artifact LBhTitr4oYjRgDDSSiXvnz) + Quotation PDF layout issues (artifact 4thTeZ9cJWHqsjkK1vtFtZ)
**Task / source:** user, 2026-11-23, "verify as senior QA, assigned project, roles with access"
**Where:** 2609-01 SG_INSURE'S_AUTOMATION; Super Admin + TPS Engineer (Client Admin has no grant on 2609-01, not tested)
**Status:** Fixed (as of 2026-11-24); open only: Quotations list has no search, wording F-SQ-35. Fixed: NEW-1, B-03, G-02, G-03, D-02, E-02, T-04, T-05 (CORRECTED same day: inline red message "Enter an amount greater than 0." / "Enter a plain amount such as 125.50." shown, my first run only looked for toasts), PDF #1,2,3,4,5,6,8,10. Not fixed: PDF #7 (other charges have no qty/rate), PDF #9 partly (title and footer present, wording differs from client format). E-02 rule still needs client confirmation.
**Actual:** API: B-02 now 400 for 1e12; T-06 400 for 0/-5/1e12; B-03 400; E-02 403 (add line, add charge, delete). UI: Standard draft has no editable boxes; priced quote issues (PQ1720 Super Admin, PQ1721 Engineer, final 1,341.50); empty-quote Generate shows "Cannot issue a quote with no spare part lines."
**Re-run:** see tests/TASK_REGISTRY.md (SQ open issues 23 Nov)
**History:** 2026-11-23 | Partially fixed | Claude | API 14/17 (G-02 marker heuristic, D-02 script used removed basis 'Strategic', T-08 462.06 vs 462.08 rounding), UI + PDF by hand
**Test data left:** PQ1720, PQ1721 Issued (undeletable) plus Pending quotes from the G-01 run; the UI run's drafts were deleted

### BC-SQ-239: Client tag numbers in the spare part quotation (client point 239)
**Task / source:** client point #239, Spare Part Quotation: Managing Client Tag numbers; user request 23 Nov 2026
**Where:** project 2609-01 (own system 2609-01-P62), Spare Quotes builder + New Quote dialog; Client Admin on 2607-04
**Status:** Partially fixed (as of 2026-11-23)
**Steps:** seed own equipment/parts with distinct, empty, mixed-case, lowercase, special-char, unicode, 120-char and whitespace-only client tags; create drafts; set each tag mode by API and UI; check line text, eligible-parts, search and filter, reload persistence; repeat as Engineer, Client Admin, External, Affiliate.
**Expected:** setting Display Client Tags / TPS Tags; customer-generated quotes default to Client Tags; TPS users choose any option; TPS tag fallback when no client tag; search and filter by either tag.
**Actual:** Fixed: selector (TPS Tags / Client Tags / Both (Client + TPS)); `PUT /api/spare-part-quotes/{revisionId}/tag-display` persists, invalid values 400; wrong case ("client", "CLIENT") accepted 200 (observation); TPS-created default TPS; customer-created default Client; customer sees read-only "Tag numbers: Client Tags" and the PUT returns 403 empty body; fallback to TPS tag works in all modes; Add Spare Parts search and All Equipment Tags filter match both tags (case-insensitive); tag text kept exactly as typed. NOT verified: PDF per mode (needs one irreversible issue, not authorised), Client Admin fallback and search (account sees only 2607-04, 0 eligible parts, revisions not active). Open: Quotations list has no search or filter at all (0 inputs). Related existing finding F-SQ-09: External and Affiliate get 200 with 40 quote rows from the list endpoint (client name, project, value), Client Admin can GET quotes on 2609-01 without a grant. Regression: sq-ui (10 fail), sq-engineer (5 fail), sq-data-flows (7 fail, `pidGroups is not iterable`), point221-236-failed-retest (1 fail) fail from UI/menu drift (menu now Quotations / Pending review / Follow-up / Orders; New Quote dialog has a second select), not from tag data; sq-roles-access 26 pass.
**Re-run:** see tests/TASK_REGISTRY.md (Point 239)
**History:** 2026-11-23 | Partially fixed | Claude + 3 agents | 24 pass, 1 skipped (incl. P239-18 dialog flow x3: project 2609-01, Custom Selection, TPS/Client/Both, add parts, tag text correct incl. fallback); roles Super Admin, Engineer, Client Admin, External, Affiliate
**Test data left:** none from the main spec (cleaned by exact id; system 2609-01-P62 kept for reuse). Agents' P239_ draft ids cleaned by customer token; P239_CAP1 client tag may remain on one equipment line

### BC-SQ-241-242: Custom Selection manufacturer dropdown and All Project Spare Parts scope (client points 241, 242)
**Task / source:** client points #241 and #242 (screenshots, project 2611-02), user request 23 Nov 2026: "verify as senior QA, functionality and UI, status"
**Where:** 2609-01 (only allowed project), Spare Quotes > Quotations > Custom Selection draft, Super Admin
**Status:** Fixed (as of 2026-11-23) on 2609-01
**Steps:** seed own manufacturers/parts (P241_), open a Custom Selection draft, open the supplier dropdown, filter by every manufacturer, combine with P&ID scope / search, pick All Project Spare Parts, add parts after the draft was opened, Add All Filtered / Add Selected.
**Expected:** 241: dropdown lists every manufacturer of the project and each filter returns that manufacturer's parts. 242: All Project Spare Parts lists every spare part of the project, including parts added later.
**Actual:** API and UI match: 9 manufacturers shown/9 in API, each filter equals API rows, 75/75 rows in All Project Spare Parts, 77/77 after adding 2 parts (also in new draft), new manufacturer appears in dropdown, Add All Filtered/Selected add exact lines. Observations: filter renamed "All Suppliers" (client text says Manufacturer); underscores displayed as spaces; dropdown is filtered by the currently selected supplier until cleared (switch needs clear first); added parts stay listed with tick + Undo Last Add. Client's 2611-02 not testable here.
**Re-run:** see tests/TASK_REGISTRY.md (Points 241 + 242)
**History:** 2026-11-23 | Fixed | Claude | 6 tests pass, ~35 checks; ~6 dropdown picks needed a retry (switch-without-clear behaviour)
**Test data left:** system 2609-01-P241_SYS (kept for reuse); parts, equipment and drafts deleted by exact id

### BC-SQ-243: Manufacturer shown on all spare quotes, underscore removed (client point 243)
**Where:** 2609-01, Spare Quotes > Quotations builder (all bases), issued quote PDF
**Status:** Fixed for UI and PDF (as of 2026-11-23); one data-level observation open
**Steps:** own drafts for Two-Year, Consumables and Wear, Critical and Strategic, Overhaul, Commissioning and a customised (Custom Selection) quote; compare each line manufacturerName with the master part and the builder; issue ONE own Two-Year quote (customised first) and read its PDF text.
**Expected:** every quote type shows the manufacturer per line; "ALFA_LAVAL" reads "ALFA LAVAL".
**Actual:** API and builder show the manufacturer on all six quote types (6/5/4/48/42/6 lines, 0 differences from master). Issued PDF PQ1812: manufacturers printed ("ALFA LAVAL1", "ALFA LAVAL"), no underscore. Open: the stored/API value still contains the underscore (ALFA_LAVAL1) and the UI/PDF strip it; Excel export and e-mail not checked; PDF checked on Two-Year only. Client example project 2611-02 does not exist on dev for Super Admin (only 2611-01). Side observation: an uncustomised Two-Year quote with the same 6 priced lines went to Pending TPS Review on Generate, a customised one issued.
**Re-run:** see tests/TASK_REGISTRY.md (Point 243)
**History:** 2026-11-23 | Partially fixed | Claude | API + UI pass, PDF not verified
**History:** 2026-11-23 (later) | Fixed (UI + PDF) | Claude | PQ1812 issued, PDF shows manufacturer without underscore; 2611-02 not present
**Test data left:** issued quote PQ1812 (cannot be deleted); possible stray drafts PQ1782, PQ1789, PQ1808 from timed-out runs, to be confirmed and deleted by exact id

### BC-SQ-244: Order Confirmation PDF header too crowded on the right (client point 244)
**Task / source:** client point #244 (screenshot, OC-0002 of project 2611-02), user request 23 Nov 2026
**Where:** 2609-01, Spare Quotes > Orders > OC > Export PDF (`GET /api/spare-part-order-confirmations/{id}/pdf`), Super Admin
**Status:** Fixed (as of 2026-11-23), API download and UI Export PDF button; client e-mail PDF not yet compared
**Expected:** right side of header not crowded; some info moved left.
**Actual:** 5 header fields in the right column, 5 in the left (client shot: 10 right). Basis wraps to 2 lines; no Deliver To block on these OCs (no delivery address in data).
**Re-run:** tests/TASK_REGISTRY.md (Point 244 and Point 244 UI side)
**History:** 2026-11-23 | Fixed | Claude | API: OC-0001/OC-0002 PDFs checked, PNG reviewed
**History:** 2026-11-23 | Fixed | Claude | UI: Orders > OC-0002 > Export PDF, same split (point244-oc-pdf-ui.spec.ts)
**Test data left:** none (read-only)

### BC-SQ-222a-226-230: register comma, PDF header/logo, orphan P&ID heading (client points 222a, 226, 230)
**Task / source:** client points 222a, 226, 230 (LA Staging general comments), user request 23 Nov 2026
**Where:** 2609-01, Spare Quotes > Quotations / Orders (UI), quote PDFs `GET /api/spare-part-quotes/{rev}/pdf`, Super Admin
**Status:** Partially fixed (as of 2026-11-23): 222a Fixed, 230 Fixed, 226 NOT fully fixed
**Actual (corrected):** 226 postal code prints 06877 on all quote and OC PDFs (client 19 Nov: 068877); Freight totals line blank on PQ1812/PQ1672 (EXCLUDED on PQ1720/1721, client wants TBA); Caps consistency header vs footer not checked. 222a also: Value cell stays on one line. 230: every spare-part entry starts at top of a page; only terms paragraphs split across pages. (earlier detail:) 222a: 23 register values >= 1000 all show thousands comma. 226: PQ1812/1721/1720/1672 PDFs carry all 14 header/footer checklist items, logo renders. 230: 0 stranded P&ID headings across 2-5 page PDFs. Observation: total line wording is "FINAL QUOTATION VALUE (EXCL. FREIGHT)" (older check expected "EXCLUDING FREIGHT, TAXES AND DUTIES").
**Re-run:** tests/TASK_REGISTRY.md (Points 222a / 226 / 230 and extras)
**History:** 2026-11-23 | Fixed | Claude | read-only recheck on 4 issued quotes (checked against my reading of the old spec only)
**History:** 2026-11-23 (later) | 222a Fixed, 230 Fixed, 226 Partially fixed | Claude | rechecked against the client PDF text: postal code 06877 vs 068877, Freight line blank on 2 of 4 quotes
**Test data left:** none

**History (cont.):** 2026-11-24 | Fixed | Claude + agents | PDF per mode OK (PQ2253 issued, undeletable); Client Admin 8/8 on 2609-01 (point239-client-admin.spec.ts, existing grant 15); drifted specs updated and green; slow dev bundle needs TIMEOUT_NAVIGATION=120000 TIMEOUT_ACTION=30000 TIMEOUT_ELEMENT=30000

### BC-SQ-NOV: Client-confirmed scope of "Spare Quote improvement docs" (3 Nov 2026 input) vs dev build
**Task / source:** user 2026-11-25: artifact "Spare Quotes UI Concepts" (proposal) + Google Doc "Spare Quote improvement docs" (client input 3 Nov). The doc is final where they differ. Cover 100% functionality, edge, negative, API and security with Super Admin, Client Admin, TPS Engineer.
**Where:** 2609-01, Spare Quotes (Quotations, Pending review, Follow-up, Orders, Insights), Spare Parts master, client Get Quote / My Quotes / My Orders
**Status:** Partially fixed (as of 2026-11-25): order process, renewal, guided quoting, review rules, Superseded By and Insights are built and mostly correct; 7 defects open (F-NOV-01..07) + F-SQ-12; DO / Invoice / Packing List not built; guarded cases not yet run
**Steps:** run sq-nov-confirmed-scope.spec.ts (112 cases, O/R/G/V/I/S groups)
**Expected:** every client-confirmed rule in master file section 16.1
**Actual:** 75 passed first run, groups re-run 17 passed. Open: F-NOV-01 30 MB PO upload = 502 HTML page; F-NOV-02 no follow-up owner, PUT /follow-up/{rev} = 403 "Only the follow-up owner can record outcomes." for everyone; F-NOV-03 Insights Engineer 403 (doc says Super Admin, Engineer); F-NOV-04 Insights filter-options suppliers[] and categories[] empty; F-NOV-05 grossMargin 0 / marginPercent null (OC line unitCostSnapshot null); F-NOV-06 100% "No supplier"; F-NOV-07 PO date 1900-01-01 accepted; F-SQ-12 dates 11/27/2026. UI: all screens render; Client Admin sees no Follow-up / Insights / Pending review
**Re-run:** see tests/TASK_REGISTRY.md (SQ-NOV row)
**History:** 2026-11-25 | Partially fixed | Claude | first full run, details in SPARE_QUOTATION_MASTER_TEST_CASES.md section 16
**Test data left:** none from the spec (PQ2253 PO removed again; drafts, draft OCs, P_NOV parts deleted by id). Not run (need go-ahead): SQ_ALLOW_ISSUE / SQ_ALLOW_RULE_WRITES groups

**History (cont.):** 2026-11-25 (later) | Partially fixed | Claude | full run with SQ_ALLOW_ISSUE=1 + SQ_ALLOW_RULE_WRITES=1: 90 passed, 23 skipped (fixme), I14 test-side fix re-run passed. Renew of PQ2253 -> R01 Pending TPS Review (parts have no price); auto-issue PQ2281 OK; unpriced PQ2282 pending with reason. Left: PQ2253 R01, PQ2281, PQ2282 (undeletable); drafts PQ2254, PQ2259, PQ2262, PQ2268, PQ2271, PQ2277, PQ2280 to delete by id. Follow-up owner setting restored to null.

**History (cont.):** 2026-11-25 (full data) | Partially fixed | Claude | sq-nov-fulldata.spec.ts: complete own parts (cost, supplier, category qty, equipment link). Verified: prices, arithmetic, fee boundary, issue, PDF, OC, Insights deltas/margin/filters/shares, renew at new price, archived to review, reorder refresh + flagged resolve, client issue, role/security matrix. Retracted F-NOV-04 (suppliers), F-NOV-05, F-NOV-06 (data gaps). Open: F-NOV-04b category filter empty, F-NOV-12 supplier via equipment only = No supplier, F-NOV-09 hidden quote readable by id (Client Admin), F-NOV-08, F-NOV-10, F-NOV-11 (API), F-NOV-13; earlier F-NOV-01, 02, 03, 07, F-SQ-12. Data left: P_NOV2_FA..FE (parts, linked to E11768, equipment line on P25 rev 165), quotes PQ2291 (pending), Q1 issued + OC-0003, Q2 R00/R01/R02, reorder drafts issued/pending, client-issued quote; none deletable.
