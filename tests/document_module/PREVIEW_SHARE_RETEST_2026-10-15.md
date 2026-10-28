# Preview and Share: retest of PS-01 to PS-07 (dev.liveaccess.ai, 15 Oct 2026)

Original report: https://claude.ai/artifact/JRVkfmz8X6HDLhTAFqE7Y3 (tested 13 Oct 2026)

| ID | Priority | Result | Evidence |
|----|----------|--------|----------|
| PS-01 | High | **Not fixed** | Client (UAT NAMETEST / ROGGER_CLIENT) has no access to 2609-01 (project list shows only 2607-04). Opening the shared link still lists SD00052 and SD00051. `GET /api/pid-revision-documents/uploaded/135` returns 200 with document data, and `GET /api/pid-revision-documents/58/download` returns 200 with a signed URL. |
| PS-02 | Medium | **Fixed** | Project 2609-01 → Documents → All Project Documents: every row now has Preview, Share and Download. |
| PS-03 | Medium | **Not fixed** (still open question) | After granting the client access, the system link and the project Documents tab both list SD00051 and SD00052, but the Actions cell has no buttons. Client confirmation still needed on whether they should get Preview/Share/Download. |
| PS-04 | Low | **Fixed** | `/document?open=999999&rev=999999` and the old deleted-document link (`open=395`) now show "This document was not found or is no longer available. The link may be outdated, or the item may have been deleted." with a Go back button. |
| PS-05 | Low | **Fixed** | `/document?open=abc&rev=xyz` sends no NaN requests and shows the not-found message. The id is now treated as 0, so one `GET /api/document/0` returns 404. |
| PS-06 | Low | **Fixed** | Drawing 2609-01-GA28 Overview "Share Issue PDF" now copies `/projects/drawing?id=443&rev=532&slot=IssuePdf` (pinned to a revision). |
| PS-07 | Low | **Fixed** (partly) | Signed download URL now expires about 5 minutes after it is issued (was about 60). It can still be fetched without login during that window. |

Scripts: `tests/zz-docshare-retest-client.spec.ts` (PS-01, PS-07), `zz-docshare-retest-admin.spec.ts` (PS-02, PS-04, PS-06), `zz-docshare-retest-grant.spec.ts` (PS-03), `zz-docshare-revoke.spec.ts` (cleanup).

Notes
- The client account's display name is now "UAT NAMETEST" (it was ROGGER_CLIENT); same login as CLIENT_ADMIN_EMAIL.
- The client's access to 2609-01 was granted temporarily for PS-03 and revoked again (REVOKED confirmed in a fresh session).
- For the client account, a hard page load (reload or typing the URL) returns to the login page; the shared link only opened when loaded in a second tab of an already logged-in session.
- On this retest, Edit Project Access uses "Save Changes", and Revoke asks for a reason and then "Confirm Revocation".
