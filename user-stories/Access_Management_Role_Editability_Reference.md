# Access Management — Role & Role-Type Editability Reference

Source: TPS Access Management UI Concept (Rev 28). See also:
[Access_Management_Module_UIConcept.md](Access_Management_Module_UIConcept.md) |
[TPS_Roles_Reference_SuperAdmin_Engineer_Affiliate.md](TPS_Roles_Reference_SuperAdmin_Engineer_Affiliate.md)

---

## Question: Can Plant Owner, External and TPS users have their role edited?

Two different things get asked here — keep them separate:

1. **Organisation Group** — is the account type itself (Plant Owner / External / TPS) changeable?
2. **Role within that type** — is the specific role/profile (Project Profile, Organisation Role, Access Profile) changeable?

---

## 1. Organisation Group — never editable, for any type

Locked for all three, no exceptions. Every Add User screen explicitly shows:

> "Organisation Group * • locked"

(confirmed on slides 12, 20, 26, 46 of the reference deck)

Once an account is created as Plant Owner, External, or TPS, **it stays that type forever**. There is no documented conversion path from one Organisation Group to another.

---

## 2. Role within each type

| Type | Role field | Editable after creation? | Notes |
|---|---|---|---|
| **Plant Owner** | No single fixed role. Uses **Project Profile** (Commercial & Technical / Technical Only), selected **per project grant** | ✅ Yes — but only per-grant, via Edit on that specific project row | Documented in spec: slide 14 shows Edit action on a grant; slide 17's Audit tab shows a real example — "Profile changed: Technical → Commercial" |
| **External** | **Organisation Role** (EPC, Automation, Installation, Workshop, TPS Nominee) — set once at the organisation level, **inherited** by every user under it | ❌ Not editable at the user level — shown as "Organisation Role • INHERITED" and locked in Add User form (slides 20, 25) | Whether the *organisation's* role can be edited after creation (separate from the user) is not demonstrated anywhere in the deck |
| **TPS** | **Access Profile** (Super Admin, Engineer, Affiliate) — chosen once, at user creation | ❌ Not shown as editable anywhere in the 48-slide spec | Deck only shows the creation flow (slide 26, 48); no screen exists for changing an existing TPS user's Access Profile |

---

## 3. Known deviation — flag for dev

The actual build's **Edit User** modal (for a TPS Affiliate account) shows:
- A **"Role"** dropdown (currently set to "TPS Affiliate")
- A **"Plan"** dropdown (Tier-1 / Tier-2)

**Neither of these is documented in the reference spec.** Per the spec:
- TPS Access Profile should not be user-editable after creation.
- Master Data tier should never be manually editable for any role (it's system-derived from Organisation Group + Access Profile).

### Open questions for dev/client
1. Is the Role dropdown on TPS Edit User intentional, or should Access Profile be locked after creation (matching Organisation Group's locked behavior)?
2. If a TPS user's Access Profile IS changed (e.g. Affiliate → Engineer), what happens to their existing project grants? Affiliate is grant-based/individual; Engineer is global — switching could leave stale/orphaned grants or unexpectedly widen access.
3. Does the "Plan: Tier-1/Tier-2" field actually change Master Data entitlement directly? If yes, that bypasses the documented project-grant mechanism entirely (see companion file for full discussion).
4. Does the Role dropdown also appear for External users, or only TPS? (Not yet checked.)

---

## Quick-reference summary

- **Organisation Group** (Plant Owner/External/TPS): locked, always, no exceptions.
- **Plant Owner role** (Project Profile): editable, but only per individual project grant — this is correct, documented behavior.
- **External role** (Organisation Role): fixed/inherited at the user level — not editable per spec.
- **TPS role** (Access Profile): not documented as editable — but appears editable in the current build. **Flag this with dev.**
