# Bug cards: Access Management / Externals / Users

### BC-AM-212: Profile label should show external type, not "External"
**Task / source:** client point 212 (LA Staging general comments): show "Automation", "EPC", "Workshop" etc. instead of "External"; Plant Owner stays "Plant Owner"
**Where:** sidebar footer (user name + role line), logged in as each external-type test user
**Status:** Fixed (as of 2026-11-17): 6 external types + Plant Owner verified; Expert not verified
**Steps:** 1. Log in as each external-type user. 2. Read the role line under the name in the sidebar footer.
**Expected:** type name instead of "External".
**Actual:** Automation user shows "Automation", EPC "EPC", Installation "Installation", Workshop "Workshop", Global Agent "Global Agents". No user shows "External".
**Re-run:** see tests/TASK_REGISTRY.md (point212)
**History:** 2026-11-17 | Fixed (5 of 7 types) | Claude | first run; Partner login failed 4 times, later roles blocked by the run timeout
2026-11-17 | Fixed | Claude | rerun with Partner (+560) and Plant Owner (+9876) accounts: "Partners" and "Plant Owner" shown
**Test data left:** none (read-only)

### BC-AM-213: Expert details on user profile (client point 213)
**Task / source:** client point 213 "Added user as an expert. Can you also have the expert details (category, etc) on their profile?"; dev note "why the expert module field mentioned even if not required"
**Where:** Users > Externals > user > Edit Account
**Status:** Partially fixed (as of 2026-11-19). Expert Profile block (Category, Sub-category, Years, LinkedIn, Bio) is on the Edit Account page; years/LinkedIn/bio show the saved values; the block is hidden for non-expert users. Category shows "Select..." for GLORIA COX though the API holds "Electrical" (value not in the current category list, probably old data) - needs an expert whose category exists to confirm.
**Re-run:** see tests/TASK_REGISTRY.md (point213)
**History:** 2026-11-19 | Partially fixed | Claude | first run
**Test data left:** none
**History:** 2026-11-19 (corrected, screen = Users > person > Profile tab) | Fixed | Claude | expert user shows Category, Sub-category, Years, LinkedIn, Bio; the "EXPERT PROFILE" row is gone; non-expert (SAM CURRAN) shows no expert rows. The earlier Partially fixed entry tested the Edit Account page, not the screen in the dev's screenshot.
