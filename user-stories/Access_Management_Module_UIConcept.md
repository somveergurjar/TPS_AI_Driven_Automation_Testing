# TPS Access Management — UI Concept (Rev 28, Implementation Review, July 2026)

Source: `TPS_Access_Management_UI_Concept.pdf` (48 slides)

---

## 1. Cover — Access belongs to people, not companies

Plant Owners, Externals, TPS access profiles and content-level controls.

---

## 2. Implementation scope: LiveAccess Web

Mobile is shown only where the two channels must apply the same identity and access decisions.

1. **Web administration** — Build organisation, account, project-grant, renewal, audit, search-authorisation and offboarding workflows.
2. **Mobile reference** — Use the comparison only to keep access outcomes consistent; Mobile screen design is outside this deck.
3. **Shared identity** — The same email, password, reset flow and Account Status apply across Mobile and Web.
4. **Shared authorisation** — Both channels read the same Master Data entitlement, project grants, profile/role rules and release state.
5. **Out of scope** — Mobile subscription checkout, guest-search UI and other Mobile features are not Web deliverables.

> The Web team implements the shared account, grant and search rules — not the Mobile interface.

---

## 3. A project relationship is not an access grant

A company link creates eligibility; only a named user grant opens permitted project content.

**Organisation Link** — Alj2Mate Automation is linked to AP01. Organisation Role: AUTOMATION. The company becomes eligible to supply users to the project. **No person receives access yet.**

**≠**

**Individual Grant** — Marcus Lim can access Project AP01.
- Organisation Role: Automation — inherited
- Role-Based Project Content: Automation categories — uniform across assigned projects
- Project Grant: 01 Aug 2026 – 31 Jan 2028
- Status: ACTIVE, AUDITED

> Formula: Account Active + Master Data Entitlement OR Active Project Grant + Profile/Role + Content Level + Released Revision

---

## 4. Three organisation families apply one shared access model

The organisation chooses the rule family; Master Data entitlement and project access remain separate.

| | Plant Owner | External | TPS |
|---|---|---|---|
| Description | The accountable plant organisation | A delivery partner with a fixed role | A protected internal organisation |
| Key field | Project Profile: Commercial & Technical or Technical Only — selected per grant | Organisation Role: EPC, Automation, Installation, Workshop or TPS Nominee | Access Profile: Super Admin, Engineer or Affiliate |
| Project Scope | Individually assigned | Individually assigned | Global for Super Admin/Engineer; assigned for Affiliate |
| Content Access | T2 Master Data automatically; project content only through named grants and that project's profile | T1 Master Data; active grants add released T2 project content allowed by the inherited role | Super Admin/Engineer: T1–T3 • Affiliate: granted T2 project content only |

> Creating a Plant Owner, External or Affiliate account does not grant project access. Plant Owner users receive T2 Master Data automatically; External and Affiliate users start with T1 Master Data.
> Content includes Documents, Drawings, Equipment Lists and Spare Parts.

---

## 5. Content eligibility is determined by profile or role

The organisation group selects the rule family; the profile or role determines the eligible content categories.

| | Plant Owner | External | TPS |
|---|---|---|---|
| Description | Two project profiles | A fixed organisation role | Three internal profiles |
| Eligibility Basis | Profile selected on each user–project grant | Role inherited from the External organisation | TPS access profile |
| Options | Commercial & Technical or Technical Only | EPC, Automation, Installation, Workshop or TPS Nominee | Super Admin, Engineer or Affiliate |
| Category Result | Commercial categories included or excluded for that project | One role-based category set across every assigned project | Super Admin/Engineer: all • Affiliate: one profile-based category set |

> The organisation group chooses the rule family. The profile or role determines which project categories the named user may open.
> Content includes Documents, Drawings, Equipment Lists and Spare Parts.

---

## 6. Document category / role access matrix

Table listing "Available in UI", Category, Primary Document Type, and X marks for: Plant Owner - Commercial & Technical (also EPC), Plant Owner - Technical Only, Automation, Installation, Workshop, TPS Affiliates, TPS Nominees.

Key rows (Available in UI → Category → Document Type):
- Project Upload only → Project Requirements → User Requirement Specification / Request for Quotation — PO Comm&Tech, Automation, Installation
- (unlabeled, red text) → Commercial Contract — PO Comm&Tech only
- (unlabeled, red text) → Commercial Quotation — PO Comm&Tech only
- Project Upload only → Project Requirements → Site Requirement / Project Standard — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Requirements → Utility Information — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Nominees
- Project Upload only → Project Communication → Correspondence / Clarification — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Project Schedule — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Planning / Activity — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Progress Report — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Nominees
- Project Upload only → Project Management → Meeting Minutes — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Action List / Open Points — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Change Request — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- Project Upload only → Project Management → Risk Assessment — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop
- All Upload locations (Master, Project, System) → Reference Drawings → P&ID / Process — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Affiliates, TPS Nominees
- All Upload locations → Reference Drawings → Flowsheet — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Affiliates, TPS Nominees
- All Upload locations → Reference Drawings → Utility/CIP/Pneumatic — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Affiliates, TPS Nominees
- All Upload locations → Reference Drawings → Layout/GA — PO Comm&Tech, PO Tech Only, Automation, Installation, TPS Affiliates, TPS Nominees
- All Upload locations → Reference Drawings → Piping/Isometric — PO Comm&Tech, PO Tech Only, Installation, TPS Affiliates
- All Upload locations → Reference Drawings → Equipment/Component — PO Comm&Tech, PO Tech Only, Automation, Installation, Workshop, TPS Affiliates, TPS Nominees
- All Upload locations → Reference Drawings → Electrical — PO Comm&Tech, PO Tech Only, Automation, Installation, TPS Affiliates
- All Upload locations → Reference Drawings → Civil/Foundation/Openings — PO Comm&Tech, PO Tech Only, Installation, TPS Affiliates
- All Upload locations → Reference Drawings → 3D Model — PO Comm&Tech, PO Tech Only, Installation, Workshop, TPS Affiliates
- All Upload locations → Reference Drawings → Markup/As-Built - HL (red text) — PO Comm&Tech, PO Tech Only, Installation, Workshop, TPS Affiliates
- All Upload locations → Quality/Inspection → Inspection Report - HL (red text) — PO Comm&Tech, PO Tech Only, Installation, Workshop, TPS Nominees
- All Upload locations → Quality/Inspection → FAT Protocol - TPS (red text) — PO Comm&Tech, PO Tech Only, Workshop, TPS Nominees
- All Upload locations → Quality/Inspection → FAT Report - HL (Split this up, according to w…) (red text) — PO Comm&Tech, PO Tech Only, Workshop, TPS Nominees
- All Upload locations → Quality/Inspection → SAT Report-Site — PO Comm&Tech, PO Tech Only, Installation, TPS Nominees
- All Upload locations → Quality/Inspection → Commissioning Report-Site — PO Comm&Tech, PO Tech Only, Automation, Installation, TPS Nominees
- All Upload locations → Quality/Inspection → Punch List-Site — PO Comm&Tech, PO Tech Only, Automation, Installation, TPS Nominees
- All Upload locations → Quality/Inspection → Welding Documentation - HL (red text) — PO Comm&Tech, PO Tech Only, Installation, Workshop, TPS Nominees

*(Note: rows in red text appear to be flagged/open items pending confirmation — worth checking with client whether "Commercial Contract", "Commercial Quotation", "Markup/As-Built - HL", "Inspection Report - HL", "FAT Protocol - TPS", "FAT Report - HL", "Welding Documentation - HL" are finalized document type names/splits.)*

---

## 7. T1, T2 and T3 classify content; channel and grants determine visibility

Global Search evaluates Master Data entitlement separately from the user's active project grants.

**T1 — Public**
- Available to everyone
- Channel Rule: Mobile guest allowed • Web login required
- Project Grant: Not required for T1 Master Data
- Content Rule: T1 revisions are public-classified

**T2 — Project Client**
- Authorised project content
- Eligibility: Master Data entitlement or active project grant
- Project Content: Active grant to that project
- Content Rule: Released T2 + applicable profile/role

**T3 — TPS Internal**
- TPS-only internal content
- Eligible Users: TPS Super Admin and Engineer only
- Affiliate: Excluded — assigned T2 only
- Content Rule: T3 is never external or Affiliate

> T2 Master Data and T2 project content have different authorisation sources. A project grant adds permitted project content; it does not change the user's Master Data entitlement.
> For External and Affiliate users, T2 Master Data is visible only when linked and released to an assigned project.

---

## 8. Mobile and Web share access decisions — but not every entry point

The Web column is the implementation scope; Mobile is a consistency reference.

1. Not logged in — Mobile: T1 public Master Data search | Web: Login required
2. Logged-in T1 user — Mobile: T1 Master Data | Web: T1 Master Data
3. Verified Plant Owner — Mobile: T1 + T2 Master Data automatically | Web: Same
4. Mobile T2 Trial/Paid — Mobile: T1 + T2 Master Data | Web: No equivalent subscription plan
5. Active project grant — Both: Add only the permitted content from that user's assigned project

> Same account and grants across channels; Mobile guest UI and subscription payment are outside Web scope.

---

## 9. Global Search combines a base entitlement with active project grants

Each result must pass the relevant content-level, release, profile/role and access-state checks.

**Base Entitlement — Master Data Search**
- Scope: T1 by default
- Plant Owner: Verified users receive T2 Master Data automatically
- Applies to: Logged-in Web and Mobile

**Mobile Plan — T2 Trial/Paid**
- Channel: Mobile app only
- Adds: T2 Master Data during the active plan
- Never adds: Project access

**Project Grant — Named user → project**
- Requires: Account Active + Grant Active
- Adds: Permitted project content to Global Search
- Ends: At expiry or revocation; closure ends applicable grants unless TPS approves an exception

> Search Result = Master Data entitlement + permitted content from every active project grant.
> Mobile subscription is channel-specific • Project grants are shared • Unauthorised content is never revealed.

---

## 10. Plant Owner registration uses controlled business classifications

This creates the organisation only; Super Admin maintains the Industry and Product Type lists.

**New Plant Owner form** (Basic Information tab):
- Company Name * — e.g. "Meadow Foods Pte Ltd"
- Status * — Active
- Industry / Sector * — controlled list, e.g. "Food & Beverage"
- Product Types Manufactured * — controlled multi-select, e.g. "Dairy Products • Beverages"
- Other Product Types / Details — free text, e.g. "Plant-based oat beverages and cultured oat products"

> Registered as Plant Owner • Controlled lists only • Product Types is multi-select • 'Other / Not Listed' requires details • No project access is created.

Actions: Cancel / Save Plant Owner / Save & Add User

---

## 11. Plant Owner fields use controlled classification lists

Super Admin maintains the lists; users select Other when a product type is not listed.

**Tab 1 — Basic Information** (creates and classifies the Plant Owner record):
1. Company Name — Required
2. Status — Required
3. Industry / Sector — Controlled searchable list
4. Product Types Manufactured — Controlled filtered multi-select
5. Other Product Types / Details — Optional free text; required when 'Other / Not Listed' is selected

**Tab 2 — Address & Location** (stores the organisation's physical address):
Address Line 1, Address Line 2, City, State/Region, Postal Code, Country.

---

## 12. Add a user from the Plant Owner profile

The organisation is fixed; TPS creates the account first and grants projects separately.

Path: Plant Owners → Meadow Foods → Users → Add User

**Identity & Login:** First Name*, Last Name*, Email*, Contact Number, Temporary Password* (must be changed on first login).

**Access setup:**
- Organisation Group * — Plant Owner • locked
- Organisation * — Meadow Foods Pte Ltd • locked
- Account Status — Invitation Pending
- Global Search/Project — T2 Master Data • No project access

> Plant Owner project profile is selected later on each grant; the account itself has no permanent project profile.

---

## 13. Plant Owner profiles are selected per project grant

The organisation list shows account state; expiry is visible only inside Manage Access and project views.

Meadow Foods Pte Ltd — Plant Owner • Active. Tabs: Overview, Users, Projects, Audit.

Users list example:
| Person | Project Access | Account Status | Last Sign-in |
|---|---|---|---|
| Amelia Ng | 2 projects | ACTIVE | 01 Aug 2026 |
| Ben Lee | 1 project | ACTIVE | 30 Jul 2026 |
| Chen Wei | 0 projects | INVITATION PENDING | — (Resend Invitation) |

- **Account Status**: Invitation Pending, Active, Suspended or Disabled — controls login to LiveAccess.
- **Project access**: Manage Access shows each project's profile, dates, access state and renewal history.

---

## 14. Plant Owner access profiles can differ by project

Ben Lee may receive Commercial & Technical on one project and Technical Only on another.

Ben Lee — Meadow Foods • Plant Owner • Account Active. Tabs: Profile, Project Access, Requests, Audit.

| Project | Profile | Start | Expiry | State | Action |
|---|---|---|---|---|---|
| AP01 — Line Upgrade | Commercial & Technical | 01 Aug 2026 | No expiry | ACTIVE | Edit |
| AP02 — Controls | Technical Only | 15 Feb 2026 | 14 Aug 2027 | ACTIVE | Renew |
| AP03 — Packing Line | — | — | — | NOT GRANTED | Grant |

History: 30 Jul 2026 AP02 grant created with Technical Only profile; 01 Jul 2026 AP01 profile confirmed as Commercial & Technical.

---

## 15. Grant Project Access — Ben Lee

The person is fixed; TPS selects the project profile and effective start date.

Path: Plant Owners → Meadow Foods → Users → Ben Lee → Manage Access

Selected user: Ben Lee, Active, ben@meadow.co, 2 projects, Meadow Foods Pte Ltd.

Project grant form:
- Project * — AP03 — Packing Line
- Plant Owner Profile * — Technical Only
- Start Date * — 01 Aug 2026
- Calculated Expiry — 31 Jan 2028 (18 months)

> Commercial & Technical continues after closure until revoked or the account is disabled. Technical Only defaults to 18 months or closure; TPS may approve a dated exception.

---

## 16. Create Project is available from both project entry points

This Plant Owner route pre-fills and locks Meadow Foods; the global Projects route asks TPS to select the owner.

Meadow Foods Pte Ltd Projects (3):
| Project | Stage | Users w/ Access | Next Grant Expiry | Status |
|---|---|---|---|---|
| AP01 — Line Upgrade | Active | 4 users | 14 Aug 2027 | ACTIVE |
| AP02 — Controls | Active | 2 users | 14 Aug 2027 | ACTIVE |
| AP03 — Packing Line | Draft | 0 users | — | DRAFT |

- **Contextual route**: Plant Owner is pre-filled and locked.
- **One wizard and record**: Both buttons open the same three-step flow; only authorised TPS users can create projects.

---

## 17. The Audit tab records every account and project-access change

The organisation view is scoped to Meadow Foods; the global Audit Log retains all system events.

| Date/Time | Changed By | Action | Affected User | Project | Details |
|---|---|---|---|---|---|
| 03 Aug 2026 09:15 | Sarah Lim | Grant created | Ben Lee | AP02 Controls | Technical Only; exp. 14 Aug 2027 |
| 02 Aug 2026 11:20 | Sarah Lim | Account suspended | Chen Wei | — | All login blocked |
| 01 Aug 2026 16:45 | Aaron Tan | Profile changed | Amelia Ng | AP01 Line Upgrade | Technical → Commercial |

- **Organisation scope**: Shows Meadow Foods account and grant events.
- **Audit detail**: Store Changed By, timestamp and before/after values. Changed By may be a TPS user or System.

---

## 18. External organisations are controlled records with a fixed role

The organisation role is selected once and inherited by its users.

| Organisation | Org Role | Projects | Users | Status |
|---|---|---|---|---|
| Alj2Mate Automation | AUTOMATION | 3 | 5 | ACTIVE |
| ABC Engineering | EPC | 2 | 3 | ACTIVE |
| TPS Trusted Partner Network | TPS NOMINEE | 1 | 2 | ACTIVE |

Add External form: Company Name* (e.g. "Fabrication Hub"), Organisation Role* (e.g. "Workshop"), Status* (Active).

> System record: TPS Trusted Partner Network is pre-created and locked; it is not created through Add External.

---

## 19. External users inherit the organisation's registered role

Each named user receives individual project access; dates belong to each project grant.

Alj2Mate Automation — External • Automation • Active.

Organisation Role: AUTOMATION — inherited by every user in this organisation.

| Person | Job Function | Project Access | Account Status |
|---|---|---|---|
| Marcus Lim | Controls Engineer | 2 projects | ACTIVE |
| Farah Aziz | Project Manager | 1 project | ACTIVE |
| Wei Jun | Commissioning Eng. | 0 projects | INVITATION PENDING (Resend Invitation) |

> The role is inherited. Manage Access shows each project's dates and access state.

---

## 20. Add a user from the External organisation profile

The External organisation and inherited role are fixed; creating the account grants no project access.

Path: Externals → Alj2Mate Automation → Users → Add User

**Access setup:**
- Organisation Group * — External • locked
- Organisation * — Alj2Mate Automation • locked
- Organisation Role • Inherited — Automation
- Global Search/Project — T1 Master Data • No project access

> Company context and role are locked. An active project grant later adds the role-permitted T2 project content.

---

## 21. Plant Owner accounts have their own Users tab

Only Plant Owner users are listed; expiry is shown within each user's project grants.

Users → tabs: Plant Owners, Externals, TPS. Filters: Organisation, Account Status, Project Access.

| Person | Organisation | Project Access | Account Status |
|---|---|---|---|
| Amelia Ng | Meadow Foods | 2 projects | ACTIVE |
| Ben Lee | Meadow Foods | 1 project | ACTIVE |
| Chen Wei | Meadow Foods | 0 projects | INVITE PENDING (Manage Account) |

> Plant Owner rule: All verified Plant Owner users have T2 Master Data; Manage Access controls their individual project grants and project-specific profiles.

---

## 22. External accounts have their own Users tab

Only External users are listed; each user inherits the selected organisation's registered role.

Filters: Organisation Role, Organisation, Project Access.

| Person | Organisation | Org Role | Project Access | Account Status |
|---|---|---|---|---|
| Marcus Lim | Alj2Mate Automation | Automation | 2 projects | ACTIVE |
| Farah Aziz | InstallPro Asia | Installation | 1 project | ACTIVE |
| Ryan Teo | TPS Trusted Partner Network | TPS Nominee | 1 project | ACTIVE |

> External rule: Roles and content categories are inherited uniformly across assigned projects; grants remain individual.

---

## 23. TPS accounts have their own Users tab

Super Admin, Engineer and Affiliate appear together; project scope and Master Data authority are explicit.

Filters: Access Profile, Project Scope, Account Status.

| Person | Job Function | Access Profile | Project Access | Master Data |
|---|---|---|---|---|
| Aaron Tan | Engineering | Engineer | Global | VIEW-ONLY |
| Sarah Lim | Administration | Super Admin | Global | ADMIN |
| Lena Koh | Designer | Affiliate | 3 projects | T1 BASE |

> TPS authority: Engineer and Super Admin are global; only Super Admin changes Master Data. Affiliate receives only granted T2 project content.

---

## 24. Add a Plant Owner user from the Users tab

The Plant Owners tab locks the organisation group; TPS selects the company and creates the account.

Path: Users → Plant Owners → Add User

**Access setup:**
- Organisation Group * — Plant Owner • locked
- Organisation * — Meadow Foods Pte Ltd (selectable dropdown, unlike the org-scoped route)
- Account Status — Invitation Pending
- Global Search/Project — T2 Master Data • No project access

> T2 Master Data is automatic; the Plant Owner profile is selected separately on every user–project grant.

---

## 25. Add an External user from the Users tab

The selected tab locks External; the organisation supplies its registered role automatically.

Path: Users → Externals → Add User

**Access setup:**
- Organisation Group * — External • locked
- Organisation * — Alj2Mate Automation (selectable dropdown)
- Organisation Role • Inherited — Automation
- Global Search/Project — T1 Master Data • No project access

> The inherited role sets one category rule across assigned projects; TPS Nominee locks TPS Trusted Partner Network.

---

## 26. Add a TPS user from the Users tab

TPS is fixed; the selected profile determines global scope or Affiliate eligibility.

Path: Users → TPS → Add User

**Access setup:**
- Organisation Group * — TPS • locked
- Organisation * — TPS • fixed
- Access Profile * — Affiliate (dropdown)
- Job Function * — Designer
- Project Scope • Derived — Affiliate: none until granted

> Engineer and Super Admin receive global project scope at creation. Affiliate is T2 project-only and remains ungranted until approved.

---

## 27. TPS Affiliate remains under TPS with T2 project access

The Affiliate profile defines one T2 project-category set across every assigned project.

Lena Koh — TPS • Affiliate • Designer. Tabs: Profile, Project Access, Requests, Audit.

| Project | Profile Rule | Start | Expiry | Access State |
|---|---|---|---|---|
| AP01 — Line Upgrade | Affiliate • Designer | 01 Aug 2026 | 31 Jan 2028 | ACTIVE |
| AP02 — Controls | Affiliate • Designer | 15 Feb 2025 | 14 Aug 2026 | EXPIRING |
| AP03 — Packing Line | Affiliate • Designer | 01 Jan 2025 | 30 Jun 2026 | EXPIRED |

History: 30 Jul 2026 AP01 renewal: start 01 Aug 2026; expiry 31 Jan 2028. 01 Jul 2026 AP03 access expired.

---

## 28. The global Projects route requires a Plant Owner

Projects → Create Project asks an authorised TPS user to select one active Plant Owner.

Create New Project — Step 1 of 3 • Project Details:
- Project Number — e.g. 2607-02
- Project Name * — e.g. "Upgrade Line 4"
- Plant Owner * — e.g. Meadow Foods Pte Ltd
- Stage * — Draft

> Global route: select one Plant Owner. Contextual route: owner is pre-filled and locked. Both use this same wizard.

---

## 29. Add only the External organisations needed for the project

Choose an Organisation Role, select a filtered organisation, then repeat only as needed.

Step 2 of 3 • Externals. Organisation Role* dropdown (e.g. EPC), Eligible Organisation* dropdown filtered by role (e.g. ABC Engineering), + Add External.

Linked Externals (3) example:
- WORKSHOP — Fabrication Hub
- AUTOMATION — Alj2Mate Automation
- TPS NOMINEE — TPS Trusted Partner Network

> Eligible Organisation shows active External organisations registered with the selected role. One example of each role is shown; a real project may omit a role or link several organisations with the same role.
> **Implementer note**: External roles must remain configurable; TPS Nominee always maps to the locked system record.

---

## 30. Project creation ends with named-user selection

Step 3 lists eligible people; TPS chooses who receives access and when it begins.

Step 3 of 3 • User Access. Filters: Organisation Group, Organisation, Access State.

| Person | Organisation | Profile/Role | Access State | Action |
|---|---|---|---|---|
| Amelia Ng | Meadow Foods | Select Plant Owner profile | NOT GRANTED | Set Access |
| Marcus Lim | Alj2Mate Automation | Automation • inherited | NOT GRANTED | Grant Access |
| Lena Koh | TPS | Affiliate • Designer | NOT GRANTED | Grant Access |

> Eligible users are listed below; eligibility never means access is already granted.
> **Eligibility rules**: Plant Owner users come from the selected owner • External users come from linked organisations • Every active Affiliate is selectable.

---

## 31. Manage access from the Project's eligible-person list

The list contains Plant Owner users, linked External users and every active TPS Affiliate.

AP01 — Upgrade Line 4 — Meadow Foods Pte Ltd • Draft. Tabs: Overview, Externals, Users & Access, Audit.

| Person | Organisation | Access Profile/Role | Access State | Start/Expiry |
|---|---|---|---|---|
| Amelia Ng | Meadow Foods | Commercial + Technical | ACTIVE | 01 Aug 2026 \| No expiry |
| Marcus Lim | Alj2Mate | Automation | ACTIVE | 01 Feb 2026 – 31 Jul 2027 |
| Noah Tan | TPS | Affiliate • Designer | NOT GRANTED | — (Grant Access) |

> Eligible people • one shared grant record • active TPS Affiliates are pre-listed.
> **Automatic expiry**: Commercial & Technical continues after closure until revoked/disabled • Other grants: 18 months or closure by default; TPS may approve a dated exception.

---

## 32. Grant Access — Noah Tan

Opened from Noah Tan's row; project, organisation, user and Affiliate profile are fixed.

Path: Grant Access — Noah Tan (AP01 — Upgrade Line 4 • Meadow Foods Pte Ltd)

- Named User: Noah Tan • fixed
- Organisation: TPS • fixed
- Access Profile: Affiliate • inherited
- Start Date: 01 Aug 2026
- Calculated Expiry: 31 Jan 2028
- Grant Status: SCHEDULED
- Content Access: Affiliate profile categories
- Default Term: 18 months

> One shared user–project grant: Plant Owner profile is selected per project. External and Affiliate roles are inherited. This row form updates the same grant used by the user and organisation routes.

---

## 33. Account Status and Project Grant Status are separate

One controls login to LiveAccess; the other controls access to one project.

1. **Account Status** — Invitation Pending, Active, Suspended or Disabled. A suspended or disabled account cannot sign in anywhere.
2. **Project Grant Status** — Scheduled, Active, Expired or Revoked. Each status applies to one user–project grant only.
3. **Expiring warning** — Expiring is a calculated warning before expiry — not a stored Grant Status.
4. **Automatic expiry** — Commercial & Technical continues after closure until revoked or disabled. Other grants end at 18 months or closure by default; TPS may approve a dated exception.
5. **Global TPS exception** — Engineer and Super Admin receive global project scope at account creation; Affiliate uses individual grants.

> Effective access requires Account Active AND Grant Active — unless the TPS profile is globally scoped.

---

## 34. Three entry points update one user–project grant

The starting context changes; all routes update the same user–project grant.

| | Organisation | User | Project |
|---|---|---|---|
| Path | Plant Owner/External → Users | Access Management → Users | Project → Users & Access |
| Fixed Context | Organisation | Person | Project |
| TPS Chooses | Person + project + project profile where applicable + start | Project + project profile where applicable + start | Eligible person + project profile where applicable + start |
| Best For | One company's people | One person across projects | Several people; active TPS Affiliates are pre-listed |

> One shared record: User • Project • Applicable Profile/Role • Start • Expiry Rule • Calculated Expiry • Grant Status.
> *Plant Owner profile is per grant • External/Affiliate category rules are inherited • Global TPS has no grant.*

---

## 35. Build the access rules behind the screens

These controls prevent organisation relationships from becoming unintended blanket access.

1. **Shared identity** — Mobile and Web use the same account, password, reset flow and Account Status.
2. **Content and search** — T1/T2/T3 belongs to content revisions; Master Data entitlement and active grants determine Global Search scope.
3. **Project grants** — Store user, project, applicable profile/role, start, expiry rule, calculated expiry and state.
4. **One enforcement service** — Files, Global Search and AI must apply the same account, grant, profile/role and release checks.
5. **Audit and offboarding** — Record Changed By and before/after values; internal reviews can suspend or disable departed users.

> Implementation priority: centralise authorisation so no channel can reveal unauthorised content.

---

## 36. Account activation is separate from project access

Account Status controls whether the person can sign in; project grants are evaluated only after login is active.

1. **Account created** — TPS records the person, organisation and temporary password, then sends the activation email.
2. **Invitation Pending** — The account exists but the person has not completed first login and password change.
3. **Active** — Login is allowed. Global Search entitlement and active project grants determine visible content.
4. **Suspended** — Login is temporarily blocked; project grants remain stored but are not effective.
5. **Disabled** — Login is permanently blocked; retain account and grant history for audit.

> Creating or activating a Plant Owner, External or Affiliate account never creates a project grant.

---

## 37. A user requests renewal from the affected project grant

The request keeps the existing profile or role and asks TPS only for more time.

Path: Users → Marcus Lim → Project Access → AP03 → Request Renewal

- Renewal Request: Marcus Lim, Alj2Mate Automation • Automation
- Project: AP03 — Packing Line
- Current Access: Automation role categories, Expired 30 Jun 2026
- Reason: "Commissioning support continues through September."
- Requested Start *: 01 Jul 2026
- Reason *: "Commissioning support is continuing"

> TPS will review this AP03 renewal only. Other project grants are unchanged.
> Submitting a request does not restore access. TPS may approve a fixed post-closure expiry for justified support work.

---

## 38. Access Renewals keeps submitted requests separate from monitoring

Only user-submitted renewals enter the work queue; expiring and expired counts are alerts.

Counters: 7 Pending / 4 Expiring in 30 days (monitor) / 2 Expired today (monitor).

| User | Organisation | Project | Access/Request |
|---|---|---|---|
| Marcus Lim | Alj2Mate Automation | AP01 Line Upgrade | Expired 30 Jun, New start 01 Jul |
| Priya Rao | Meadow Foods (Technical Only) | AP02 Controls | Expiring 15 Aug, New start 16 Aug |
| Lena Koh | TPS • Affiliate | AP03 Packing Line | Expiring 31 Aug, New start 01 Sep |

---

## 39. Renewal History keeps completed decisions out of the queue

Approved renewals store a new effective start and system-calculated expiry.

Counters: 18 Approved / 3 Rejected / 21 Total decisions.

| User | Organisation | Project | New Start/Expiry | Decision |
|---|---|---|---|---|
| Marcus Lim | Alj2Mate Automation | AP01 Line Upgrade | 01 Jul 2026 – 31 Dec 2027 | APPROVED |
| Priya Rao | Meadow Foods | AP02 Controls | — | REJECTED |
| Lena Koh | TPS • Affiliate | AP03 Packing Line | 01 Sep 2026 – 29 Feb 2028 | APPROVED |

---

## 40. TPS reviews one project renewal at a time

Approval sets a new start date; expiry is calculated automatically. Access scope remains unchanged.

Review Renewal Request — Marcus Lim, Alj2Mate Automation • Automation. Project: AP03 — Packing Line. Current role-based access: Automation role categories, Expired 30 Jun 2026. Request reason: "Commissioning support continues through September."

TPS decision: Renewal Start* 01 Jul 2026; Decision Note* "Approved for commissioning support"; Fixed expiry: 31 Dec 2027 (a post-closure exception remains active until this date). Actions: Reject / Approve Renewal.

> Decision moves to Renewal History and records the new start and expiry; it does not widen access.

---

## 41. Project closure triggers an access review — not a blanket lockout

Commercial Plant Owner access continues; other grants end unless TPS approves a dated exception.

1. **Confirm closure** — Show continuing Commercial & Technical grants and the grants that will expire by default.
2. **Keep owner archive access** — Commercial & Technical Plant Owner grants continue until revoked or the account is disabled.
3. **Expire other grants by default** — Technical Only, External, Nominee and Affiliate grants end at closure unless TPS records an exception.
4. **Show Extend Access on closed projects** — Engineer or Super Admin sets a fixed expiry and reason for punch-list or support work.
5. **Enforce and audit** — Remove content only for ended grants; continuing or extended grants remain available in Search and AI.

> Record closure, grant outcomes, exceptions, Changed By and timestamp in the Audit Log.

---

## 42. Internal reviews and Account Status protect departed-user access

Disabled is the global kill switch: it blocks Web and Mobile login, search and every stored grant immediately, without notifying the customer.

Counters: 6 Review due / 3 No sign-in 120 days / 1 Email delivery failed.

| User | Organisation | Signal | Last Review | Action |
|---|---|---|---|---|
| Amelia Ng | Meadow Foods | No sign-in for 120 days | 03 May 2026 | REVIEW |
| Wei Jun | Alj2Mate Automation | Email delivery failed | 15 Apr 2026 | SUSPEND |
| Chen Wei | Meadow Foods | Invitation pending 30 days | 30 Jun 2026 | DISABLE |

---

## 43. One authorisation model governs files, Global Search and AI

Master Data entitlement and project grants are separate inputs to the same enforcement service.

**Content revision example**: Document Category* — "Commercial Proposal"; Revision Access* — "T3 — TPS Internal • default". Permitted Audience: Plant Owner • Commercial + Technical • T2; External • EPC • T2; TPS • Affiliate • T2; TPS • Engineer • T3.

> A Plant Owner's project profile can include or exclude commercial project content. Access is stored at revision level. New revisions default to T3; release never occurs automatically.

**Enforcement rules:**
1. **Plant Owner** — T2 Master Data automatically; active project grants add released T2 content filtered by the project's profile.
2. **External, Affiliate and TPS Nominee** — T1 Master Data; active grants add only the T2 project categories defined by the inherited role/profile.
3. **TPS Engineer** — All projects and T1–T3 content; Master Data is view-only.
4. **TPS Super Admin + Search** — Super Admin manages Master Data. Search and AI hide the existence of every unauthorised item.

---

## 44. Every document revision starts internal and is released deliberately

Revision-level control prevents a newly uploaded file from inheriting an older release decision.

1. **Create revision** — Every new revision defaults to T3 — TPS Internal, including its Main Document and Supporting Files.
2. **Super Admin releases** — Only Super Admin can change an ordinary revision to T2 or T1; record the decision in Audit Log.
3. **Release the package** — The Main Document and Supporting Files inherit the revision level as one complete package.
4. **Lock released files** — A released revision cannot be edited in place; changes require a new revision.
5. **Re-index safely** — Global Search and AI expose only revisions the current user is authorised to open.

> Example: Rev4 may remain released while new Rev5 stays T3 until Super Admin releases it.

---

## 45. TPS Nominee is a controlled External role

Trusted friends or partners help promote TPS through selected, non-sensitive project content.

**System Record**: TPS Trusted Partner Network — Organisation Group: External; Organisation Role: TPS Nominee.
**Search + Project**: T1 Master Data + granted T2 project content; Project Scope: Individually assigned; T3 Access: None.
**Role-based access**: Selected non-sensitive categories, applies across every assigned project. Not included: Blanket client or TPS access.

**Nominee rules — explanatory summary:**
- Intended users: Trusted TPS partners
- Default project term: 18 months; dated post-closure exception requires TPS approval
- Never includes: T3 or blanket project access (External role)

> TPS Trusted Partner Network is pre-created. Organisation and role stay locked when adding nominee users.

---

## 46. Users tabs set the Organisation Group context

Select Plant Owners, Externals or TPS before Add User; the form then locks that group.

**Plant Owners tab** — Organisation Group locked: Plant Owner. Organisation* dropdown (e.g. Meadow Foods). Master Data: T2 automatic | Project profile: selected per grant. Project access: None at account creation.

**Externals tab** — Organisation Group locked: External. Organisation* dropdown (e.g. Alj2Mate Automation). Role: Automation • inherited. Master Data: T1 default | Project access: None at account creation.

**TPS tab** — Organisation Group locked: TPS. Organisation: TPS • fixed. Access Profile* dropdown (e.g. Affiliate). Project scope: Affiliate: assigned only. Engineer/Super Admin: global at creation • Affiliate: only granted T2 project content.

> The selected Users tab drives the form state; switch tabs to add a user from another organisation group.

---

## 47. TPS users have three access profiles

Rules summary — Super Admin and Engineer are global; Affiliate is eligible but individually granted.

| | Super Admin | Engineer | Affiliate |
|---|---|---|---|
| Scope | Global • T1–T3 | Global • T1–T3 | Assigned • T2 project only |
| Project Scope | Global | Global | Individual |
| Master Data | Full administration | View-only | — |
| Content | — | — | One profile category set across assigned projects |

**Creation outcomes — summary:**
- Super Admin + Engineer: Global project access starts at account creation.
- Affiliate: Eligible in every project; access remains Not Granted.
- Project Grant: TPS approves each Affiliate grant → T2 profile categories.

> Affiliate grants default to 18 months or closure; Engineer or Super Admin may approve a dated post-closure exception.

---

## 48. Add a TPS user from the Users tab (implementation UI)

This is the implementation UI: TPS is fixed and the chosen profile determines the creation outcome.

Path: Users → TPS → Add User

**Identity & Login:** First Name*, Last Name*, Email*, Contact Number, Temporary Password* (must be changed on first login).

**Access setup:**
- Organisation Group * — TPS • locked
- Organisation * — TPS • fixed
- Access Profile * — Affiliate (dropdown)
- Job Function * — Designer
- Project Scope • Derived — Affiliate: eligible, not granted

> Super Admin and Engineer receive global project access at creation. Affiliate appears in every project as eligible but requires an approved T2 grant.

---

## Key cross-cutting rules (summary)

- **Organisation link ≠ access grant.** Company eligibility (org-project link, org role) is separate from a named user's individual project grant.
- **Three organisation families**: Plant Owner, External, TPS — each with its own eligibility basis (project profile / org role / access profile) but one shared grant record structure.
- **Content tiers**: T1 (Public), T2 (Project Client), T3 (TPS Internal). New revisions default to T3; only Super Admin releases to T2/T1.
- **Account Status** (Invitation Pending / Active / Suspended / Disabled) is independent of **Project Grant Status** (Scheduled / Active / Expired / Revoked). Effective access = Account Active AND Grant Active, except globally-scoped TPS profiles (Super Admin, Engineer).
- **Default grant term**: 18 months or project closure, whichever first, unless TPS approves a dated exception. Plant Owner Commercial & Technical is the exception — it continues indefinitely after closure until revoked or disabled.
- **Three entry points** (Organisation → Users, Access Management → Users, Project → Users & Access) all write to the same one shared user–project grant record.
- **One enforcement service** must govern Files, Global Search, and AI consistently — unauthorized content/items must never be revealed (not even their existence).
- Creating/activating a Plant Owner, External, or Affiliate account **never** creates a project grant by itself.
- Renewal requests are user-submitted and reviewed one project-grant at a time; approving a renewal does not widen scope, only resets start/expiry.
- Project closure triggers a review, not a blanket lockout — Plant Owner Commercial & Technical persists; other grant types expire by default unless an exception is recorded.
- Disabled account status is the global kill switch across Web + Mobile, applied silently (no customer notification).

## Open items worth flagging with the client

- Slide 6 (document/role matrix) has several rows in red text with unresolved naming: "Commercial Contract", "Commercial Quotation", "Markup/As-Built - HL", "Inspection Report - HL", "FAT Protocol - TPS", "FAT Report - HL (Split this up, according to w…)" [cut off], "Welding Documentation - HL" — confirm whether these are finalized categories or still pending decisions.
