# User story: Pricing Rules (Spare Part Quotation)

LiveAccess Web, Master Data > Pricing Rules. Based on the client documents and the dev build as recorded up to 25 Nov 2026.

## Story

As a **TPS Super Admin**, I want to maintain the spare-part pricing rules and quotation settings in one place, so that every quotation calculates prices, charges and validity the same way without manual work.

## Access

| Role | Pricing Rules screen and API |
|---|---|
| Super Admin | Allowed |
| TPS Engineer, Client Admin, External, Affiliate | No menu entry; API answers 403 |
| Not signed in | 401 |

## Rules

| Rule | Value | Applies when |
|---|---|---|
| COO signed by authorities | EUR 250.00 per order | Added to a new quote |
| Invoice signed by authorities | EUR 250.00 | Customer country is Kuwait |
| Minimum Order Fee | EUR 300.00 | Spare-parts total after discount is below EUR 1,000.00 |
| Spare Part Sales Price | cost ÷ 0.60 | Selling price of every spare part, rounded to cents |

## Quotation settings

| Setting | Current value |
|---|---|
| Quotation validity | 1 month from issue date |
| Reminder days before expiry | 7 and 2 |
| Order e-mail (printed on the quote PDF) | claus.siegaard@tps.ltd |
| Follow-up owner | Not set on dev (should be Claus) |
| Recommended quantity factor | 30% |

## Acceptance criteria

**AC1. View the rules**
Given a Super Admin opens Pricing Rules
Then the four rules are listed with amount, default quantity, condition and status
And amounts use the 1,000.00 format
And no "Hours" charge appears.

**AC2. Access is restricted**
Given any role other than Super Admin
When they open the page by URL or call the API
Then the rules and settings are neither shown nor changed.

**AC3. Charges on a quote**
Given a Draft quote with spare parts
Then each active rule whose condition is met adds its charge
And the customer sees quantity, rate and total but cannot edit them.

**AC4. Minimum Order Fee**
Given a spare-parts total after discount below EUR 1,000.00
Then the EUR 300.00 fee is added
And the Draft shows "Add approximately EUR X of spare parts to avoid the minimum-order fee."
And at EUR 1,000.00 or more the fee is removed.

**AC5. Sales price**
Given a spare part with a cost
Then its selling price is cost ÷ divisor, for example cost 100.00 gives 166.67.

**AC6. Recommended quantity**
Given a Two-Year Operating, Consumables and Wear, or Critical and Strategic quote
Then each part's quantity is 30% of its total base quantity, rounded up, minimum 1.

**AC7. Override on one quote**
Given a TPS user overrides a charge on a quote
Then a reason is mandatory, the override is written to the Audit Log, and the rule itself does not change.

**AC8. Changing a rule**
Given a rule is changed
Then an empty body, text, a negative amount or a zero divisor is refused and the rule stays unchanged
And the change is written to the Audit Log with old and new values.

**AC9. Issued quotes stay fixed**
Given a rule or price changes
Then issued quotes keep their values
And new drafts and renewals use the new values.

## Open points

1. Can rules be edited on screen? The charge table is read-only, but the API accepts updates.
2. Is the Minimum Order Fee applied to TPS-created quotes as well as customer quotes? The build applies it to the quotes tested; the client has not ruled.
3. What are the allowed limits for amounts, divisor, validity months, reminder days and quantity factor?
4. Should changes to quotation settings be written to the Audit Log?
5. Client-created quotes carry a 10% discount, but no rule on this page shows it. Should it be configurable here?
6. Should Overhaul and Commissioning quotes also use the 30% factor?
7. The PDF terms say "valid for 30 calendar days", while the setting is 1 month. Which wording is correct?

## Known gap to re-check

On 27 Oct 2026, updating a rule with an empty body reset it to 0.00 and Inactive (F-SQ-10). AC8 covers this; it has not been confirmed as fixed.
