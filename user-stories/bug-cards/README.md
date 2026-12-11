# Bug cards

One card per task or bug the user gives for testing, kept in the file of the module it belongs to. A card is created the first time a task comes in and gets a new dated line every time it is retested, so the history of one issue stays in one place.

| Module | Card file |
|---|---|
| Controlled Drawings (projects, systems, areas, equipment tab, drawings, approvals) | [controlled_drawings.md](controlled_drawings.md) |
| Documents (master documents, project documents, counts) | [document.md](document.md) |
| Access Renewals | [../Access_Renewals_Module_Bug_Reports.md](../Access_Renewals_Module_Bug_Reports.md) (existing BUG-ARn format, keep using it) |
| Controlled Drawing approval workflow | [../Controlled_Drawing_Approval_Workflow_Bug_Reports.md](../Controlled_Drawing_Approval_Workflow_Bug_Reports.md) (existing format) |
| Expert Categories (Master Data) | [expert_categories.md](expert_categories.md) |
| Spare Quotations / Spare Parts | [spare_quotation.md](spare_quotation.md) |
| Ticket Management (tickets, comments, ticket settings) | [ticket_management.md](ticket_management.md) |
| Purchase Guidance (PG view, PO Packages, Milestones, Sites) | [purchase_guidance.md](purchase_guidance.md) |
| Route Configurator (Master Data) | [route_configurator.md](route_configurator.md) |
| Any other module | create `<module>.md` here on first use and add it to this table |

## Card format

```
### BC-<MODULE>-<id>: <short title>
**Task / source:** client point or ticket number, who raised it, date
**Where:** project / system / page
**Status:** Fixed | Not Fixed | Partially fixed | Blocked | Fine per user | Open question   (as of <date>)
**Steps:** numbered, what the script or tester does
**Expected:** ...
**Actual:** verbatim error or observed values (API status/body and UI behaviour separately)
**Re-run:** exact command from tests/TASK_REGISTRY.md
**History:** one line per retest: date | result | by | note
**Test data left:** ids to clean up, or "none"
```

Rules: the card status line always leads with Fixed / Not Fixed; a "Not Fixed" card must carry the exact error and the blocker. Cards are local notes. Logging a bug in the PMS is a separate step that always asks the user for the assignee first.
