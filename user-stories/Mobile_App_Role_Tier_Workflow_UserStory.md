# TPS LiveAccess 24-7 - Mobile App Role & Tier Workflow (v1.1)

Source: `TPS LiveAccess 24-7 - Mobile App Workflow (v1.1) (2).pdf`

## 1. Roles Overview

**TPS Role (Internal):**
1. Super Admin
2. Engineer

**Other Role (External / App users):**
1. Client
2. Automation
3. Prospects
4. Consultant — *pending development, based on discussion with Ju-lin*

## 2. Super Admin & Engineer

- Always have **T3 (TIER-3 / TPS Internal)** assigned.
- New engineer added → automatically assigned T3 by default.
- Engineer accounts are TPS-internal and always have **full, unscoped access**.
- "Add New User" fields: Full Name, Email, Mobile No, Password, Role, Plan (auto TIER-3, not editable for these roles).

## 3. Client Role

- Super Admin can assign **T2** or **T1** tier.
- Access to specific mobile app features is determined by the tier assigned.
- **If no tier is assigned → user cannot access the mobile app.**
- Client role users **must** be assigned to a registered Client entity ("Assigned Client" field) — required for data scoping.
- "Add New User" fields: Full Name, Email, Mobile No, Password, Role = Client, Assigned Client (required), Plan (TIER-1 / TIER-2).

## 4. Automation & Consultant Roles

- Super Admin can assign **T2** or **T1** tier, along with **multiple client access**.
- Access to the mobile app depends on both the tier and the assigned client/plant access.
- **If no tier is assigned → no access to mobile app.**
- Automation users are scoped to a specific **Automation Supplier** (e.g., AU2MATE) for data access.
- "Add New User" fields: Full Name, Email, Mobile No, Password, Role = Automation, Automation Supplier (required), Plan (TIER-1 / TIER-2).
- Consultant role: same tiering model as Automation, but the role is **not yet implemented** (pending dev, per discussion with Ju-lin).

## 5. Prospects Role

- Auto-assigned to users who self-register via the mobile app's registration page.
- Default tier on self-registration: **T1**.
- Super Admin can manually create a Prospects user and assign **T2** tier **without** allocating any client — this makes the user a **non-client mobile access user**.
- Prospects role users **cannot access the TPS web portal** (mobile-only).
- Note: TIER-1 searches public document results, falling back to an LLM-generated answer if none exist. TIER-2 requires one or more assigned clients to scope project data.

## 6. Tier / Domain Validation Rule

- If a user's tier is set to **T2**, their email domain must be a **valid (non-public) domain**.
- Public email domains (Gmail, Yahoo, etc.) are **rejected** for T2 — user creation with T2 will not be allowed for these domains.

## 7. User List Display

The user list (admin panel) shows, per user:
- User (name)
- Contact (email + mobile)
- Role (with icon: Prospects / Automation / Super Admin / Engineer / Client, plus supplier badge e.g. "HTEN" for Automation)
- Last Login (GMT+8)
- Status (Tier: TIER-1 / TIER-2 / TIER-3)
- Actions (edit / delete)

## 8. Summary Table

| Role | Tier Options | Default Tier | Client/Supplier Requirement | Web Portal Access | Mobile App Access |
|---|---|---|---|---|---|
| Super Admin | T3 only | T3 (auto) | None | Yes | Yes (full/unscoped) |
| Engineer | T3 only | T3 (auto) | None | Yes | Yes (full/unscoped) |
| Client | T1, T2 | None (must be set) | Assigned Client required | Yes | Only if tier assigned |
| Automation | T1, T2 | None (must be set) | Automation Supplier + multiple client access | Yes | Only if tier assigned |
| Consultant | T1, T2 (planned) | — | Same as Automation (planned) | Pending dev | Pending dev |
| Prospects | T1 (self-reg), T2 (admin-assigned) | T1 | None (T2 admin-created can skip client) | **No** | Yes |

## 9. Role-wise Access Level & Verification Level

| Role | Access Level (Web Portal) | Access Level (Mobile App) | Data Scope | Verification Level (to gain access) |
|---|---|---|---|---|
| Super Admin | Full access — all modules | Full, unscoped access | Global (all clients/plants) | T3 auto-assigned, no verification needed |
| Engineer | Full access — all modules | Full, unscoped access | Global (all clients/plants) | T3 auto-assigned, no verification needed |
| Client | Full portal access | Feature access per tier (T1/T2) | Scoped to their own Assigned Client entity | Must have tier set + Assigned Client selected; T2 requires valid company email domain |
| Automation | Full portal access | Feature access per tier (T1/T2) | Scoped to Automation Supplier + assigned client/plant(s) | Must have tier set + Automation Supplier + at least one client access; T2 requires valid company email domain |
| Consultant | Pending development | Pending development | Same model as Automation (planned) | Pending development |
| Prospects | **No access** | Feature access per tier (T1/T2) | T1 = public/shared knowledge base only; T2 = scoped to assigned client(s) if any, else non-client access | Self-reg → auto T1, no verification; Admin-created T2 → requires valid company email domain, client optional |

### Verification level detail (by tier)

| Tier | Verification Requirement | Data Source |
|---|---|---|
| T1 | No domain check; default/basic tier | Public document results, LLM-generated fallback answer |
| T2 | Company email domain required (Gmail/Yahoo/public domains rejected) | Scoped to assigned client(s)/plant(s) |
| T3 | Internal only — auto-assigned to Super Admin/Engineer, not user-selectable | Full/unscoped, all data |

**Visual reference (Role & Tier Access Artifact):** https://claude.ai/code/artifact/1cf2bae6-92f4-4ab2-bbdd-ae9c2f0775c6

## 10. Key Rules to Remember

- **No tier assigned = no mobile app access** (for Client, Automation, Consultant).
- **T2 requires a valid company email domain** — public domains (Gmail/Yahoo) are blocked.
- **Prospects cannot access the web portal**, only the mobile app.
- **Super Admin / Engineer are always T3**, always full/unscoped access, cannot be downgraded via the tier field.
- **Automation/Consultant** need both a tier AND client/plant access assigned to gain app access.
