## Bug evidence rule

When a UI or functional issue is found, always produce a **marked screenshot** — never report a bug from text alone.

`npm run mark` does **not exist** in this repo (no such script in `package.json`, no marking tool anywhere in the codebase) — do not reference or attempt to run it.

**Actual working method:**
1. Take a real screenshot of the screen where the issue appears (Playwright `page.screenshot()`, full page or viewport as appropriate).
2. Highlight the exact area the bug is about — draw a dashed circle/ellipse (or box, if the issue spans a rectangular region like a whole row) directly over the problem element, with a short inline label naming what's wrong (e.g. "blank user", "missing word", "duplicate").
3. Present it alongside the bug's numbered reproduction steps and an Expected vs. Actual comparison — see `Controlled_Drawing_Approval_Workflow_Bug_Reports.md` for the write-up format and the published Bug Log artifact for the visual format.
4. Never report a functional or UI bug without this — a plain description or an unmarked screenshot on its own is not enough; the reader must be able to see exactly where the issue is at a glance.
