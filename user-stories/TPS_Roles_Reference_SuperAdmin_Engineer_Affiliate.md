# TPS Internal Roles — Functional Reference (Super Admin / Engineer / Affiliate)

Source: TPS Access Management UI Concept (Rev 28) — for dev reference / bug discussion.
See also: [Access_Management_Module_UIConcept.md](Access_Management_Module_UIConcept.md)

---

## 1. Quick comparison

| | Super Admin | Engineer | Affiliate |
|---|---|---|---|
| **Project scope** | Global — automatically has ALL projects from account creation | Global — automatically has ALL projects from account creation | Individual — 0 projects at creation; only what's explicitly granted |
| **Content tiers visible** | T1, T2, T3 (all) | T1, T2, T3 (all) | T1 always; T2 only inside granted projects; T3 never |
| **Master Data authority** | Full administration (can release document revisions T3→T2/T1, manage controlled lists e.g. Industry/Product Type) | View-only (can see everything, cannot release/administer) | No authority — pure consumer |
| **Master Data entitlement (own account)** | T1–T3, fixed | T1–T3, fixed | T1 BASE, fixed — never changes |
| **How they gain project access** | N/A — already global | N/A — already global | Must be explicitly granted, one project at a time |
| **Default grant term** | N/A | N/A | 18 months or project closure, whichever first (TPS may approve a dated exception) |
| **Manually editable tier field?** | **No** — not in spec | **No** — not in spec | **No** — not in spec (see flag below) |

---

## 2. Super Admin

**What it is:** The TPS administrator account — full control of the system.

**Functionally:**
- Has every project automatically, the moment the account is created. No grant process needed.
- Sees all content tiers: T1 (Public), T2 (Project Client), T3 (TPS Internal).
- Only role that can **release** a document revision from its default T3 to T2 or T1 (recorded in Audit Log).
- Only role that manages controlled classification lists (e.g. Plant Owner Industry/Sector, Product Types).
- Manages all organisations (Plant Owners, Externals, TPS), all users, all projects, renewals, and the Audit Log.

**What it does NOT have:** No "tier" or "plan" setting on its own account — access is total by role definition, not by a configurable field.

---

## 3. Engineer

**What it is:** Global TPS technical staff — same project reach as Super Admin, but without administrative authority over Master Data.

**Functionally:**
- Has every project automatically, same as Super Admin — global scope at creation.
- Sees all content tiers: T1, T2, T3.
- **View-only** on Master Data — cannot release document revisions or manage controlled lists (that's Super Admin only).
- Can approve dated post-closure exceptions for project grants (e.g. extending access for punch-list/support work after a project closes).

**What it does NOT have:** No "tier" or "plan" setting — same as Super Admin, access is total by role definition.

---

## 4. Affiliate

**What it is:** A restricted, project-scoped TPS internal role (typically a Designer or similar function) — for staff who should NOT have blanket global access.

**Functionally:**
- Starts with **0 projects** and **T1 BASE** Master Data at account creation. This is the fixed default — always.
- Never sees T3 content, under any circumstance.
- To gain T2 content, TPS must explicitly **Grant Access** to a specific project (via Project → Users & Access, or via the Affiliate's own Project Access tab under Users → TPS).
- The category set of content they can see (e.g. "Affiliate • Designer") is **inherited from their profile**, not chosen per grant — unlike Plant Owner, where the project profile (Commercial & Technical vs Technical Only) IS chosen individually on each grant.
- Once granted, T2 access applies **only to that specific project** — not globally, and not to any other project they haven't been granted.
- Grant defaults to 18 months or project closure, whichever comes first; TPS/Engineer/Super Admin can approve a dated exception.
- Their **Master Data column stays "T1 BASE" permanently**, even after being granted projects. T2 access shows up as **Project Access** (e.g. "1 project"), not as a Master Data tier change.

### Affiliate access — before vs after grant

| State | Project Access | Master Data column | What they can actually see |
|---|---|---|---|
| No grants (default) | 0 projects | T1 BASE | T1 public content only |
| Granted Project A | 1 project | T1 BASE (unchanged) | T1 public + Affiliate-profile T2 content for Project A only |

---

## 5. ⚠️ Flagged discrepancy — "Plan: Tier-1/Tier-2" field

Current build's **Edit User** modal shows a **Plan** dropdown (Tier-1 / Tier-2) — currently observed only on TPS Affiliate accounts.

**Per the client-provided spec, this should not exist for any role, including Affiliate and Super Admin.** Master Data entitlement is documented as fixed/derived from Organisation Group + Access Profile — not a manually editable field anywhere in the system. The only place a T1/T2/T3 tier is *ever* manually changed is at the **document revision level**, by Super Admin, when releasing content (T3 default → T2/T1) — that is a completely separate mechanism from a user's own account tier.

**Action needed:**
- Confirm with dev whether this "Plan" field is intentional (a feature added beyond the reference deck) or should be removed.
- If intentional, clarify what selecting Tier-2 actually does — does it change the Master Data entitlement directly, bypassing the project-grant mechanism entirely? That would contradict the documented model where Affiliate T2 access must always come from an explicit project grant.
- Check whether the same "Plan" field also appears on Super Admin / Engineer edit forms — it should not, since those roles have no documented use for a tier concept (already global/full access).
