Spare Part Quotation Module – LiveAccess Web (SPARE PART QUOTE FORMAT 16 Sep 26 + Spare Part Quote Prototype with TPS comments 14/15 Oct 26 + dev build observed 27–28 Oct 2026)

Business Logic and User Stories, role-wise: Super Admin, TPS Engineer, Client Admin

How to read this file
- "Rule" = stated in the client documents (rule ids R-xx and Q-x refer to tests/spare_quotation_module/SPARE_QUOTATION_MASTER_TEST_CASES.md).
- "To confirm" = not stated by the client; written as the proposed behaviour and listed in section 8 (Q-SQ-xx).
- Behaviour is written as it should work. Where dev differs, the bug id of the Spare Quotation Bug Report is given in brackets, for example (bug B-02).

---

## 1. Purpose

A customer builds a spare-part quotation for their own project in a few clicks (the "DIY" flow, with an automatic 10% discount). TPS builds or reviews quotations for any authorised customer and project, adds freight and manual charges, overrides a charge with a reason, issues, revises and withdraws. Both use one quotation engine and one builder; menus, visible fields and actions differ by role.

## 2. Roles and access

| Role | Menu | What the role is for |
|---|---|---|
| Super Admin (TPS) | Master Data > Pricing Rules; Spare Quotes > Quotations, History | Everything: any customer and project, charges and overrides, review of Pending TPS Review, revisions, withdrawal, Pricing Rules |
| TPS Engineer (Project Engineer / Director assigned to the customer or project) | Spare Quotes > Quotations, History. No Pricing Rules | Builds and issues TPS quotations for assigned projects; views customer drafts read-only |
| Client Admin (customer) | Spare Parts > Get Quote, My Quotes, My Orders | Self-service quotation for the projects they have access to |
| External, TPS Affiliate | none | No access to the module (not mentioned in the documents; to confirm) |

Only a Client Admin account is documented for customers. Whether other customer roles (Client User, Plant Owner) may build quotes is open (Q-SQ-21).

## 3. Business logic (applies to every role unless a role is named)

### 3.1 Lifecycle and statuses (R-27, R-42)
```
Select project -> select Quotation Basis -> Draft (autosave)
Draft -> Generate Quotation -> all information and prices present -> ISSUED
                            -> something missing                  -> PENDING TPS REVIEW -> TPS completes -> ISSUED
ISSUED -> EXPIRED   (validity one month after the issue date; may change later)
       -> WITHDRAWN (TPS only: incorrect or no longer valid; the quote and its history stay)
       -> correction = new revision R01, R02 ... (an issued quote is never overwritten)
```
| Status | Entered when | Notification |
|---|---|---|
| Draft | quote started | none; no routine notification to TPS for customer drafts (R-34) |
| Pending TPS Review | Generate pressed while price or information is missing | bell to Super Admins |
| Issued | Generate pressed, everything present | e-mail with the PDF to the client, bell to Super Admins |
| Expired | validity reached | bell to the client |
| Withdrawn | TPS marks an issued quote incorrect or no longer valid | bell to the client |

BL-01. A quote is never issued automatically when a price is missing. The master price decides: a price typed into a line must not make a no-price part "priced" (bug G-01).
BL-02. Generate on a quote with no spare parts is refused with a clear message ("Add at least one spare part"), never an error (bug G-03).
BL-03. Generate on an already Issued quote is refused; issue date and expiry do not move and no second e-mail or notification is sent (bug I-02).
BL-04. An issued quote is an immutable snapshot: no price, discount, quantity, charge, part or clear/customise change. Delete is refused. Corrections go through "Create Corrective Revision" (R01 ...) (bug I-01).
BL-05. Draft, Delete Draft and Clear Quote ask for confirmation when several lines are affected (R-26). Export PDF exists only after Issued (R-28).

### 3.2 Quotation basis and part selection (R-02 to R-25)
BL-06. Quotation Basis options: All Project Spare Parts, Two-Year Operating Spares, Consumables and Wear Parts, Replacement Spares, Overhaul Spares, Critical Spares, Strategic Spares, Commissioning Spares (all "Standard") and Custom Selection.
BL-07. Standard basis loads the master-recommended parts and quantities for all eligible P&IDs (latest customer-visible Active revision; Draft, Rejected, Recalled and Superseded are excluded), grouped under P&ID headings. The part selector is hidden and lines are locked (parts, quantities, prices) until "Customize This Selection" is confirmed. After that the quote is labelled "<basis> - Custom Spare Parts Selection" and "Restore Recommended Selection" returns to Standard (bug B-03).
BL-08. Custom Selection starts empty. Filters in order: P&ID (mandatory) > Supplier > Equipment Tag > Spare Part (search by TPS ID, supplier part number or description; multi-select). Add Selected and Add All Filtered Parts add the ticked or all filtered parts.
BL-09. The P&ID grouping is derived from Project > P&ID > Equipment Tag > linked Spare Part, never typed. A part cannot be added under a P&ID it is not linked to; the answer is a clean refusal (bug D-03). Every line keeps its Project, P&ID and Equipment Tag; the equipment tag is shown on the line and as a "TAG:" line in the PDF (bug D-04).
BL-10. Duplicates: same part under a different P&ID is allowed with the message "This part is also included under P&ID P01. Total quotation quantity after adding: 2."; same part under the same P&ID asks "Increase to 2 / Keep Quantity 1 / Cancel". Add All Filtered shows one summary message.
BL-11. When a line is deleted its part becomes selectable again at once, and Add All Filtered Parts and Add Selected work for it without reopening the quote (bugs T-01, T-02).
BL-12. A part whose recommended quantity is 0 is left out of a Standard quote or clearly marked "not recommended" (to confirm, bug D-02).

### 3.3 Pricing (R-32, R-36, R-37)
| Item | Rule |
|---|---|
| List price / unit | from the master spare part; read-only on the quote (to confirm: master price or cost / 0.6, Q-SQ-01) |
| DIY discount | 10% of the spare-parts subtotal, only when the customer builds the quote; kept after customisation; never on a TPS-created quote |
| Net price / unit, net value | list x (1 - discount) and x quantity; calculated with the exact price and rounded once, so net value and discount amount agree to the cent (bug T-08) |
| Other charges | at the end of the quote. COO signed by authorities: EUR 250 per order. Invoice signed by authorities: EUR 250 if the customer country is Kuwait. Minimum order fee: EUR 300 if the spare-parts value is below EUR 1,000, otherwise none. Hours: removed. Freight and manual charges: TPS only |
| Final value | spare parts after discount + other charges, in EUR, exclusive of taxes |
| Pricing Rules | the fixed list of charges (unit charge, default quantity, condition, threshold). The customer sees quantity, rate and total and cannot edit |

BL-13. The summary label shows the real discount and its type. "Less Special Discount (10%)" appears only for the DIY discount on a customer quote; a manual TPS discount is labelled as such (bug B-04).
BL-14. Validation applies on the server, not only in the browser: price 0 or more within a sensible maximum, discount 0 to 100, quantity a whole number of 1 or more within a maximum, manual charge amount above 0 within a maximum, two decimals. An invalid or empty request is refused (4xx) with a message and the data stays unchanged; no total can be negative (bugs B-02, D-01, T-06, T-07).
BL-15. A part without a master price shows a "Price missing" warning when it is loaded or added; a quote with such a line goes to Pending TPS Review on Generate (bug G-02).
BL-16. The minimum order fee is judged on the spare-parts value the summary names. Whether the threshold is tested before or after the discount, and whether exactly EUR 1,000.00 gets no fee, is to confirm (Q-SQ-08, bug T-03).
BL-17. Price and discount changes on a line are an override: only with the required permission, with a mandatory reason, written to the Audit Log (R-36, Q-2; bug B-01).
BL-18. Amounts use a thousands separator (1,500.00) and dates "13 Aug 2026" GMT+8, as in the quote format and the PDF (bug T-09).

### 3.4 Charges, audit and documents
BL-19. A charge override needs a reason and is recorded in the Audit Log (module Spare Part Quotes, section Charge Override, "Unit charge: 250.00 -> 2,500.00. Reason: ..."). Issue, corrective revision, withdraw and pricing-rule changes are logged too, with user, time, quote number and revision (bug E-03).
BL-20. The PDF mirrors "SPARE PART QUOTE FORMAT (16 Sep 26)": title PART QUOTE, header block (Email, Date, Expiry, Quote Number), P&ID groups, columns TPS ID / Description / Qty / List price/unit / Discount / Net price/unit / Net value, totals block, TERMS, footer lines. See the PDF Layout Issues page for the gaps.
BL-21. The issue e-mail goes to the client users entitled to that project, with the PDF attached (recipients to confirm, Q-SQ-35).

---

## 4. User story and acceptance criteria — Super Admin

As a TPS Super Admin, I want to create, price, issue, revise and withdraw spare-part quotations for any customer and project, and to maintain the charge rules, so that every quotation the client receives is correct, traceable and issued by an authorised person.

Key rules
1. Super Admin is the only role that opens Pricing Rules and reviews quotes in Pending TPS Review.
2. A TPS-created quote never carries the 10% DIY discount.
3. Every override is reasoned and audited; every issued quote is final.

### AC-SA1: Start a quotation on behalf of a customer
Given a Super Admin opens Spare Quotes > Quotations and chooses New Quote
When they pick a project (typeahead) and a Quotation Basis and click Start Quote
Then a Draft R00 is created with the COO charge line already present, createdByRole TPS and discount 0%
And Start Quote stays disabled until a project is chosen

### AC-SA2: Build the quote
Given a Super Admin is in the builder of a Draft
When they use the P&ID, Supplier, Equipment Tag and Spare Part filters and Add Selected or Add All Filtered Parts
Then lines appear grouped by P&ID with the tag and totals updated, duplicate rules of BL-10 apply, and deleted parts become selectable again at once (BL-11)

### AC-SA3: Quantities, price and discount are validated
Given a Super Admin edits quantity, list price or discount on a line
Then quantity must be a whole number of 1 or more, price 0 or more, discount 0 to 100, on the screen and on the server
And a price or discount change needs the override permission and a reason and is written to the Audit Log (BL-17)

### AC-SA4: Override a charge
Given a Super Admin clicks Override on a charge line
When they enter a new amount (0 or more, two decimals) and a mandatory reason and click Override Charge
Then the line shows OVERRIDDEN, the final value follows, the toast "Charge overridden" appears and an Audit Log row records old and new amount and the reason
And Override Charge stays disabled until a reason is typed

### AC-SA5: Add a Freight or Manual charge
Given a Super Admin opens Add Charge (Freight / Manual)
When they enter an amount above 0 and click Add
Then the charge is added at the end of the quote
And an amount of 0, a negative amount, "0001", "5e2" or a sign is refused with a message next to the field (bugs T-04, T-05)

### AC-SA6: Minimum order fee and other charges
Given a quote below EUR 1,000 in spare-parts value
Then the Minimum Order Fee of EUR 300 is shown with COO, and it disappears when the value reaches the threshold (BL-16)
And the Invoice charge appears only for a customer whose country is Kuwait

### AC-SA7: Generate with validation
Given a Super Admin clicks Generate Quotation
Then a quote with a complete price list becomes Issued (R00, expiry one month later, PDF created, e-mail sent, bell to Super Admins)
And a quote with a missing price becomes Pending TPS Review; an empty quote shows "Add at least one spare part" (BL-01, BL-02)

### AC-SA8: Review a Pending TPS Review quote
Given a quote submitted by a customer or a TPS user is in Pending TPS Review
When the Super Admin completes the missing prices and clicks Generate
Then the quote becomes Issued and the client receives the e-mail with the PDF

### AC-SA9: Issued quote is final; revise and withdraw
Given a quote is Issued
Then no editing control is available and every write is refused (BL-04)
And Export PDF, Create Corrective Revision (creates R01 as a new Draft of the same quote number) and Withdraw (reason mandatory, stored on the quote, bell to the client) are offered
And a second Generate on the same quote is refused (BL-03)

### AC-SA10: Pricing Rules
Given a Super Admin opens Pricing Rules
Then the three rules are listed (COO 250, Invoice 250 for Country = Kuwait, Minimum Order Fee 300 with threshold 1,000) with amounts in the 1,000.00 format
And any change to a rule is validated (empty body or amount below 0 refused) and written to the Audit Log

### AC-SA11: Audit Log
Given a Super Admin filters the Audit Log to module Spare Part Quotes
Then every override, issue, corrective revision, withdraw and pricing-rule change is listed with user, time, quote number and revision

---

## 5. User story and acceptance criteria — TPS Engineer

As a TPS Engineer assigned to a customer or project, I want to build and issue spare-part quotations for my projects and to see what a customer is drafting without changing it, so that I can support the customer without touching quotes I am not responsible for.

Key rules
1. The Engineer sees Spare Quotes > Quotations and History but not Pricing Rules (the Pricing Rules API answers 403).
2. Scope is the customer or project the Engineer is assigned to (to confirm, Q-SQ-20 and Q-SQ-51; the build currently offers every project).
3. A TPS-created quote never carries the DIY discount.
4. A customer draft is read-only for the Engineer; taking it over is a future enhancement (R-33, R-45).

### AC-EN1: Menu and pages
Given a TPS Engineer logs in
Then the sidebar shows Spare Quotes with Quotations and History, and no Pricing Rules and no customer "Spare Parts" group
And the Quotations list count equals the API count; History lists only Issued quotes and is read-only

### AC-EN2: Start and build a quote for an assigned project
Given an Engineer chooses New Quote
Then the project list offers only the projects the Engineer is assigned to
And the Draft is created R00, createdByRole TPS, discount 0%, with the COO line
And the builder works as for the Super Admin (AC-SA2), including the validation of AC-SA3 and the list, quantity and discount rules of BL-14

### AC-EN3: Charges and overrides
Given an Engineer works on their own draft
When they add a Freight charge or override a charge
Then the reason is mandatory, the override is written to the Audit Log under the Engineer's name, and the Engineer can see that entry afterwards (to confirm, Q-SQ-12 and bug E-04)

### AC-EN4: Generate with validation
Given an Engineer clicks Generate Quotation on a TPS quote
Then a fully priced quote is Issued (R00, expiry one month later) and the Super Admins are notified
And a quote with a missing price, or with a price only typed into the line, goes to Pending TPS Review for every role including the Engineer (BL-01)
And an empty quote is refused with a message (BL-02)

### AC-EN5: Customer drafts are read-only
Given a customer has a Draft on a project the Engineer is assigned to
When the Engineer opens it
Then the banner "Customer Draft - Read-Only" is shown, lines are visible, and no input or action button is available
And every write attempt (override, charge, clear, customise, restore, add line, quantity, remove line, delete, issue) is answered 403 and the draft stays Draft
And a customer draft of a project the Engineer is not assigned to is not listed or readable

### AC-EN6: Another TPS user's draft
Given a draft was created by the Super Admin or another TPS user
Then the Engineer can view it, and can change or delete it only if the project assignment rule allows it (to confirm, Q-SQ-20 and bug E-02)

### AC-EN7: Issued quotes
Given an Engineer opens an Issued quote from History
Then Export PDF, Create Corrective Revision and Withdraw (with a mandatory reason) are available as in AC-SA9, every write is refused, and a corrective revision is a new Draft R01 (whether the Engineer may withdraw is to confirm)

### AC-EN8: Notifications
Given quotes move to Pending TPS Review or Issued
Then the Engineer receives no routine notification for customer drafts (R-34); who is notified for TPS quotes of the Engineer is to confirm

---

## 6. User story and acceptance criteria — Client Admin

As a Client Admin of a customer company, I want to build a spare-part quotation for my own project, adjust the recommended parts and quantities, and generate it myself, so that I get a priced quotation with my automatic 10% discount without waiting for TPS.

Key rules
1. The Client Admin sees only Spare Parts > Get Quote, My Quotes and My Orders, and only the projects they hold an active access grant on.
2. The 10% DIY discount applies automatically to the spare-parts subtotal of a quote the customer builds, and stays after customisation.
3. The customer changes parts and quantities only. List price, discount, charge amounts, overrides and Freight are not editable.
4. The customer never sees cost price or TPS-only fields.

### AC-CA1: Menu and project scope
Given a Client Admin logs in
Then the menu shows Spare Parts with Get Quote, My Quotes and My Orders, and no Spare Quotes, Pricing Rules or Audit Log
And the project picker offers only projects with an active grant; a Client Admin without a grant on a project cannot list, read or create quotes on it (bug-register finding F-SQ-09)

### AC-CA2: Request a quote
Given a Client Admin opens Get Quote
When they select the project and a Quotation Basis and start the quote
Then a Draft R00 with createdByRole Client is created, the 10% discount applies to the subtotal, and the COO line is present

### AC-CA3: Standard basis
Given a Standard basis is chosen
Then all master-recommended parts and quantities for all eligible P&IDs are loaded, grouped by P&ID, the Add panel is hidden and the banner says the selection is locked
And "Customize This Selection" asks for confirmation ("...change this quotation to "Custom Spare Parts Selection - Based on <basis>." Continue?"); after Continue quantities can be edited, lines removed and parts added, and the 10% discount continues
And Restore Recommended Selection returns to the Standard list

### AC-CA4: Custom Selection and duplicates
Given a Custom Selection draft
When the Client Admin picks a P&ID and adds parts
Then only parts linked to that P&ID are offered, duplicates follow BL-10, deleted parts become selectable again at once (BL-11), and a part cannot be placed under an unrelated P&ID

### AC-CA5: Quantity only
Given the Client Admin edits a line
Then Qty accepts a whole number of 1 or more
And List price/unit, Discount and charge amounts are read-only and no Override, Add Charge, Freight or manual-charge control is shown
And the summary shows Spare Parts Subtotal, "Less Special Discount (10%)", Spare Parts Total, COO, Minimum Order Fee when below EUR 1,000 and, for Kuwait, the Invoice charge, in 1,000.00 format

### AC-CA6: Generate
Given the Client Admin clicks Generate Quotation
Then a complete, priced quote becomes Issued with the PDF and an e-mail, and appears in My Quotes
And a quote with a missing price or information becomes Pending TPS Review, the Super Admins are notified, and the status badge reads "Pending TPS Review"
And an empty quote shows "Add at least one spare part"

### AC-CA7: Issued, expired and withdrawn quotes
Given a quote of the Client Admin is Issued
Then it is read-only, Export PDF is available and the PDF matches the quote format
And on expiry (one month after issue) or on withdrawal by TPS the Client Admin receives a bell notification and the quote stays visible with its status and the withdrawal reason
And the Client Admin cannot withdraw, delete or revise an issued quote

### AC-CA8: Own drafts only
Given a Client Admin has Drafts
Then they can edit, clear and delete only their own drafts, and they cannot open another company's quotes
And a TPS-created draft appears under My Quotes only when TPS has issued it for them (to confirm, Q-SQ-22)

### AC-CA9: Autosave
Given a Client Admin leaves the builder
Then the Draft is kept with all lines and can be continued from My Quotes

---

## 7. Permission matrix

Y = allowed, N = not allowed, R = read-only, ? = to confirm

| Action | Super Admin | TPS Engineer | Client Admin |
|---|---|---|---|
| See Spare Quotes menu | Y | Y | N (own "Spare Parts" menu) |
| See Pricing Rules | Y (view, audited change) | N | N |
| Create a quote | any customer and project | assigned projects ? | own granted projects |
| Automatic 10% DIY discount | N | N | Y |
| Edit quantity and parts (draft) | Y | Y (own draft) | Y (own draft) |
| Edit list price or discount | Y, reason + audit | Y, reason + audit ? | N |
| Override a charge | Y, reason + audit | Y, reason + audit ? | N |
| Add Freight or manual charge | Y | Y | N |
| See cost price | ? | ? | N |
| Generate Quotation | Y | Y (not on a customer draft) | Y (own draft) |
| Review Pending TPS Review | Y | ? | N |
| View a customer draft | Y, read-only | assigned only, read-only | own only |
| Edit or delete a customer draft | N (take over is future) | N | own only |
| Export PDF of an issued quote | Y | Y | own quotes |
| Create corrective revision | Y | Y | N |
| Withdraw an issued quote | Y | ? | N |
| See Spare Part Quotes in Audit Log | Y | ? | N |
| Notifications | pending, issued | none for customer drafts | issued e-mail, expired, withdrawn |

## 8. Open points that need a client answer

| ID | Question |
|---|---|
| Q-SQ-01 | List price = master price, or cost / 0.6? Who sees cost? |
| Q-SQ-08 | Minimum order fee: tested before or after the discount? Exactly 1,000.00? On a quote with no parts? On a TPS quote? |
| Q-SQ-12 | Who may override a charge or a line price or discount; minimum reason length; may the amount be 0 or above list? |
| Q-SQ-14 | May a charge be 0 or negative (credit)? |
| Q-SQ-20 | Which TPS roles may create, issue and withdraw; what does "assigned to that customer or project" mean; may an unassigned Engineer open a customer draft? |
| Q-SQ-21 | Which other customer roles may build quotes? |
| Q-SQ-22 | Does a customer see a TPS-created draft? |
| Q-SQ-35 | Issue e-mail: subject, recipients (all users of the client or only those with project access), sender, file name. |
| Q-SQ-51 | Project scope of an Engineer: every project or assigned only? |
| Rounding | Round the net price first or the net value once (the build rounds the net price first)? |
| Quantity 0 | Is a part with recommended quantity 0 left out of a Standard quote? |

## 9. Traceability to the Spare Quotation Bug Report

| Business logic | Bug ids |
|---|---|
| BL-01, BL-02, BL-03, BL-04 | G-01, G-03, I-02, I-01 |
| BL-07, BL-13 | B-03, B-04 |
| BL-09, BL-10, BL-11, BL-12 | D-03, D-04, D-02, T-01, T-02 |
| BL-14, BL-15, BL-17 | B-01, B-02, D-01, G-02, T-04 to T-07 |
| BL-16, BL-18 | T-03, T-08, T-09 |
| BL-19 | E-03, E-04 |
| AC-EN5, AC-EN6, AC-CA1 | E-01, E-02, F-SQ-09 |
