# Web & Mobile — Latest Confirmed Client Scope (Reference)

**Status:** Latest client-confirmed rules for these specific features, as of this writing. This file is the source of truth for the points below whenever they're asked about — supersedes any prior/older doc on the same point (e.g. `Mobile_App_Role_Tier_Workflow_UserStory.md` v1.1, and the previously-confirmed "manual Temporary Password, no email" answer given for Users-module account creation — see **Conflict** note below).

---

## Web

### 1. Web Login for All
All mobile app users can now log into the web portal. (Previously mobile-only roles, e.g. Prospects per the v1.1 mobile doc, gain web access — needs reconciliation with that doc's "Prospects role users cannot access the TPS web portal (mobile-only)" statement, which is now superseded.)

### 2. Password Generation
- The **"Temporary Password" field is removed** from the user creation form.
- The system **auto-generates a random password** and **emails it to the user**.

**⚠️ Conflict with previously-confirmed behavior:** In this same session, we answered a client question about Cheryl Ong (External user, "Invitation Pending") by confirming — based on `TC_EXT_014`, `TC_AM_050/051`, and Operating Rules rule 35 — that the flow was: admin sets a Temporary Password manually on the creation form, shares it out-of-band, and the account goes Active on first login with **no invitation email involved**. **This new rule directly reverses that**: no Temporary Password field at all, and the system **does** auto-email a generated password. Once this is confirmed as final:
- `tests/access_management_module/Access_Management_Suite_Universal_TestCases.md` (TC_USR/TC_EXT/TC_PO Positive & Functional sections covering account creation and Invitation Pending → Active) needs rewriting to match — password field removed from creation-form negative/mandatory-field cases, and a new case added for "creation triggers an auto-generated-password email."
- `tests/access_management_module/Operating_Rules_and_UAT_Checklist_v2_0_Reference.md` rule 35 / Section 7.2 wording ("no invite/... gate") needs a client-confirmed amendment — does auto-emailing a password count as the "invitation" the rule says doesn't exist, or is it considered a separate credential-delivery step that doesn't reintroduce an approval/verification gate?
- The Cheryl Ong answer given earlier should be treated as **provisional, pending this confirmation** — if this password-generation rule is finalized, the correct answer becomes "yes, an email should have been sent automatically; the alias not receiving it is a real defect to investigate," not "no email is expected."

---

## Mobile

### 3. Edit/Delete Window
- Messages can be edited/deleted within a short window after sending (e.g. **2 minutes**).
- **Locking logic:** a message becomes locked from editing once **either** (a) the recipient replies, **or** (b) the time window expires — whichever happens first.

### 4. Searchability
Chat history must be **fully searchable**.

### 5. Storage
All chat history and attachments are stored **permanently**.

### 6. File Attachments
Allowed, but **restricted to safe formats** (e.g. images, videos, PDFs) — to prevent malware. (Open question for later: is this an allow-list enforced client-side, server-side, or both? Not yet specified.)

### 7. Voice Messages
Allowed, stored **permanently**.

### 8. Shift Management
- Specialists set their own availability (e.g. 9am–4pm) in their **local time zone**.
- Used for **call routing** only.
- **Not visible to users.**

### 9. Bottom Navigation Bar
Approved as proposed. Icons: **Global Search, Specialists, TPS Global, More.**

### 10. "Support" Button
Leads to a screen offering **chat** or **video call** options.

---

## Open items / not yet specified (flag before building or writing test cases)

- Password auto-generation: complexity rules, expiry (does the auto-generated password ever expire if unused?), and whether it still forces a change on first login like the old Temporary Password did.
- File attachment size limits are not stated — only format restriction.
- Whether the 2-minute edit/delete window is configurable (per-org, per-role) or a fixed global constant.
- Whether "fully searchable" chat history includes attachments/voice message transcripts, or text messages only.
- Whether Shift Management interacts with the existing Access Management "Access Profile" model at all, or is entirely separate (current read: separate — it's routing-only, not an access/permission concept).
