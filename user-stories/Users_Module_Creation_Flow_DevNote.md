Users Module — User Creation Entry Points & Shared Record Behavior (Dev Reference)

Source: TPS Access Management UI Concept (Rev 28), cross-checked with Access Management — Workflow Document (client clarification doc)
Purpose: Confirm expected behavior for how user accounts are created and where they should be visible afterward, so implementation can be verified against spec.

---

## 1. There is one set of user records, not three

The "Users" module is a single global list of every user account in the system, presented as **3 tabs**: Plant Owners, Externals, TPS. A user is never duplicated across tabs — they belong to exactly one tab, determined by which organisation type they were created under.

Reference: *"Users section listing everyone in the system, split into three tabs — Plant Owners, Externals, and TPS."* (Workflow doc, p.10)

---

## 2. Two entry points exist for creating a user — both must produce the identical account

**Entry Point A — Organisation-first**
Path: Plant Owners → [specific company] → Users tab → Add User
(Same pattern for Externals → [specific company] → Users tab → Add User)

- `Organisation Group` — locked (Plant Owner or External, matching the org you're inside)
- `Organisation` — **locked/pre-filled** to the specific company whose page you're on (not selectable)

**Entry Point B — Users-module-first**
Path: Access Management → Users → [Plant Owners / Externals / TPS tab] → Add User

- `Organisation Group` — locked (matches whichever tab is active)
- `Organisation` — **selectable dropdown** (must be chosen explicitly, since there's no originating company context)

**TPS tab is the exception**: `Organisation` is always fixed to "TPS" regardless of entry point (there is only one TPS organisation), so only `Access Profile` (Super Admin / Engineer / Affiliate) is selected.

### Expected behavior to verify
- Both entry points use the identical set of Identity & Login fields: First Name*, Last Name*, Email*, Contact Number, Temporary Password* (must force change on first login)
- Both entry points must produce an account with identical default state:
  - Account Status = "Invitation Pending"
  - No project access granted
  - Master Data entitlement set per org-type default (Plant Owner = T2 automatic; External = T1 only; TPS Affiliate = T1 base, eligible-not-granted; TPS Super Admin/Engineer = global scope, T1–T3)
- After creation via **either** route, the user must appear in **both**:
  1. That specific organisation's own Users tab
  2. The corresponding tab in the global Users module (Plant Owners / Externals / TPS)

There is no "redirect" between these — it is the same underlying record surfaced through two different filtered views. No duplicate record should ever be created.

---

## 3. Regression check for dev/QA

To confirm this is implemented correctly:
1. Create User A via Entry Point A (from a specific Plant Owner's own page)
2. Create User B via Entry Point B (from Access Management → Users → Plant Owners tab, selecting the same or a different company)
3. Verify both users appear correctly in:
   - Their respective organisation's own Users tab
   - The global Users → Plant Owners tab
4. Verify editing/granting access to either user from any of these views updates the same single record (no divergence between views)
5. Repeat the same check for External

---

## 4. Not yet confirmed — do not implement as final without checking

The following remain open questions with the client as of this writing and should not be treated as settled requirements:
- Whether Plant Owner/External organisations ever receive their own admin-level login to manage/create their own users, or whether user creation is always a TPS Super Admin action performed on their behalf
- Exact functional difference (if any) between "Set Access" and "Grant Access" action labels seen on different rows of the same screen

Do not build self-service user-creation permissions for Plant Owner/External accounts until this is confirmed.
