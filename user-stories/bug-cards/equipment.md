# Equipment (Master Data) — bug cards

Format: see README.md in this folder.

### BC-EQ-001: Planning section missing on New Equipment → Commercial, shown on Edit
**Task / source:** tester's manual pass 10 Dec 2026; Purchase Guidance doc S7 "Typical lead time (to be added in Master Equipment as a new field)", Q14 "ship from in master list"
**Where:** Master Data → Equipment → New Equipment → Commercial tab
**Status:** Fixed (as of 10 Dec 2026, later build)
**Steps:** open New Equipment → Commercial; compare with an existing equipment → Commercial
**Expected:** PLANNING (Typical Lead Time, Ship From, Dispatch Country) on both
**Actual / UI:** reported: only "9. Commercial" on New, Planning on Edit. Later build: New Equipment → Commercial shows PLANNING with all three fields (no save made). Evidence: user-stories/evidence/purchase_guidance/2026-12-10/manual/m06_TV8FWJ85eP4y.png, m07_XZbxIBMx8WNZ.png, mv_05_new_commercial.png
**Re-run:** `SHD=<tmp> npx playwright test tests/purchase_guidance_module/zz-pg3-manual-verify.spec.ts --project=chromium --workers=1 --retries=0 --trace=off --reporter=line` (MV-05)
**History:**
- 10 Dec 2026 | Reported | manual (tester)
- 10 Dec 2026 | Fixed | automation
**Test data left:** none
