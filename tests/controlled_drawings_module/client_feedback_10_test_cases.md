# Controlled Drawings — Item 10: Max Upload File Size Indicator

**Tested on:** `dev.liveaccess.ai`, project **2609-01 / SG_INSURE'S_AUTOMATION** only · **Date:** 2026-10-29 · **Tester:** QA automation (Super Admin; Engineer and Affiliate for the API checks)
**Spec:** `point10-max-upload-file-size.spec.ts` · **Master IDs:** FIL-14, FIL-18 to FIL-40, BR-46 · **Tracker:** point 10 (and the Point 26 ask to show max size at the control)

**Retest 2026-11-05:** the developers fixed D1 to D5 and D8 of the findings report (this file's F-10-05, F-10-03, F-10-01/06, F-10-02, F-10-04 and the tester-observed picker loop). Results are in section 6 and in the "Retest" column of section 4. Spec: `point10-d1-d8-retest.spec.ts`.

**What changed:** the tracker said the client wanted the 100 MB cap removed and nothing was visible in the live pass. The build now shows **"max 15 GB"** on the Source File uploader and **"Max 15 GB per file"** on Supporting Files, and the server enforces it. The Issue PDF uploader shows no size note.

**How it was tested (no big payload was ever sent):** sparse files (a 20 GB file costs almost no disk) were selected in the real UI on brand-new Component GA/3D drawings. Sizes over the limit are refused by the API at `POST /api/controlled-drawings/revision/{id}/large-file-upload-token`, before any data moves. For sizes at or under the limit the Azure Blob host was blocked by DNS, so only the token call and the start of the upload were observed. Real uploads were limited to 1 MB to 1 GiB and to the Issue PDF (50 MB to 101 MB).

## 1. Upload architecture seen on the wire (needed to read the results)

| Slot | Path | Where the size is checked |
|---|---|---|
| Issue PDF | one `POST /api/controlled-drawings/revision/{id}/upload` (multipart, straight to the app server), shows "Uploading…" with no percentage | **No size check and no note.** Works up to 100,000,000 bytes, fails at 104,857,600 (see FIL-34) |
| Source File and Supporting Files | `POST …/large-file-upload-token` (size is sent) → browser `PUT` of 4 parallel blocks to Azure Blob → `POST …/large-file-upload-finalize`; shows "Uploading… N%" | **Server, at the token call.** Limit is **15 GiB = 16,106,127,360 bytes** |
| Exact-copy guard | `POST /api/file-duplicates/check` with a content hash | Skipped for large files (see FIL-36) |

The screen says "15 GB"; the enforced limit is **15 GiB** (binary). The file chooser also shows binary sizes ("15360.00 MB" for 15 GiB).

## 2. Test cases and results

Legend: PASS · FAIL (defect) · INFO (observation, no expectation set) · NOT RUN. "Auto" = in the spec. "Probe" = run once with a throwaway script, results recorded here.

### 2.1 Functional — indicator and messages

| ID | Master | Scenario | Expected | Result 2026-10-29 | Auto |
|---|---|---|---|---|---|
| TC_CD10_01 | FIL-18 | New GA/3D drawing (Awaiting File): read the Source File helper line | "STP/STEP required for Component GA/3D - max 15 GB" | PASS | yes |
| TC_CD10_02 | FIL-18 | Read the Supporting Files helper line | "Max 15 GB per file" | PASS | yes |
| TC_CD10_03 | FIL-19 | Read the Issue PDF helper line | A maximum size is stated, like the other two | **FAIL F-10-01**: only "PDF required"; real cap is about 100 MB | yes (`test.fail`) |
| TC_CD10_04 | FIL-14 | Screen label matches the enforced limit | One unit, one number | **FAIL F-10-08**: label "15 GB", enforced 15 GiB (16,106,127,360 B); 15,000,000,001 B and 16,000,000,000 B pass | probe |
| TC_CD10_06 | FIL-21 | Select a 20 GB Source file | A size warning appears at selection, before any request | INFO **F-10-09**: staged normally, "Confirm Upload" enabled, no request sent; the refusal comes only after Confirm (about 0.3 s round trip) | yes |
| TC_CD10_07 | FIL-22 | Source: 15 GiB + 1 byte, Confirm Upload | Refused, red inline message under the slot, nothing uploaded | PASS: inline message stays, token 400, 0 blob requests | yes |
| TC_CD10_08 | FIL-23 | Read the message for 15 GiB + 1 | A number larger than the limit | **FAIL F-10-02**: "This file is 15 GB, which is over the maximum allowed file size of 15 GB." (rounding). 20,000,000,000 B reads "18.63 GB … 15 GB" (fine) | yes (`test.fail`) |
| TC_CD10_09 | FIL-24 | Supporting Files: 20 GB, Upload 1 File | Refusal message shown | PASS (but only as a red toast at the top, gone after about 8 s); the file stays listed as "1 file ready to upload" | yes |
| TC_CD10_10 | FIL-25 | After the refusal, read the queue | The refused file is removed or marked, later uploads are not blocked | **FAIL F-10-03**: it stays queued; every later Upload click re-sends it and fails again (uncaught page error "Upload failed") | yes (`test.fail`) |

### 2.2 Positive — at and under the limit

| ID | Master | Scenario | Expected | Result | Auto |
|---|---|---|---|---|---|
| TC_CD10_05 | FIL-20 | Source: 15,000,000,001 B and exactly 15 GiB, Confirm Upload (Azure blocked) | API issues a token (200), the upload starts, no size error | PASS: token 200 for both, 12 block PUT attempts (4 parallel × 3 retries), no message. **The full transfer was not run** | yes |
| TC_CD10_20 | FIL-20 | Source and Supporting: 15 GB − 1, 15 GB, 15 GB + 1 (decimal) and 15 GiB − 1, 15 GiB | All accepted | PASS (token 200, blocked upload started) for both slots | probe |
| TC_CD10_35 | FIL-35 | Real commits on a new drawing: Issue PDF 1 MB, Source 101 MB, Supporting 1 MB, 101 MB, 1 GiB | All stored, status Awaiting File → Draft after both package files | PASS. Finalize returned `newStatus: Draft`; supporting rows created with the right `fileSize` | probe |
| TC_CD10_18 | FIL-33 | Issue PDF 50 MB (also 75 MiB, and 100,000,000 B) | Accepted | PASS: `POST …/upload` 200 each | `P10_REAL=1` |
| TC_CD10_21 | FIL-14 | Zero-byte file on Issue PDF, Source, Supporting | Rejected, or accepted deliberately | INFO: staged and the API issues a token for size 0. Not committed, so the stored result is unknown | probe |

### 2.3 Negative — over the limit and wrong input

| ID | Master | Scenario | Expected | Result | Auto |
|---|---|---|---|---|---|
| TC_CD10_22 | FIL-22 | Source and Supporting: 16 GB (16,000,000,000 B) | Accepted (it is under 15 GiB) | PASS (accepted). Note a 16 GB file passing a "15 GB" limit confuses users — see F-10-08 | probe |
| TC_CD10_23 | FIL-22 | Source and Supporting: 20 GB | Refused with the size in the message | PASS: "This file is 18.63 GB, which is over the maximum allowed file size of 15 GB." (400) | yes |
| TC_CD10_19 | FIL-34 | Issue PDF 100 MiB (104,857,600 B) | Accepted, or refused with a message naming the limit | **FAIL F-10-06**: about 80 s of uploading, then `net::ERR_FAILED`, UI "Upload failed. Please try again." Same 101 MB file uploads fine through Source/Supporting | `P10_REAL=1` (`test.fail`) |
| TC_CD10_24 | FIL-36 | Same 101 MB file staged twice (second drawing) | Exact-copy guard refuses it | PASS: "Duplicate file … Open existing record" | probe |
| TC_CD10_25 | FIL-36 | Files of 1 GiB and larger: is the exact-copy guard still called? | Yes | **FAIL F-10-07**: no `/file-duplicates/check` request and `contentHash: null` in the token body for 1 GiB, 2 GiB+1 and 15 GB files (present for 101 MB). Exact copies of big files are not detected. Cut-off lies between 101 MB and 1 GiB (not pinned) | probe |

### 2.4 Existing drawing, Replace File Package, route change

| ID | Master | Scenario | Expected | Result | Auto |
|---|---|---|---|---|---|
| TC_CD10_17 | FIL-32 | Drawing in Draft with a package: Replace File Package with a new small PDF and a 15 GiB + 1 Source | The pair is replaced together or not at all (BR-41) | **FAIL F-10-05**: Source refused (token 400, inline message) but `POST …/upload` for the new Issue PDF returned **200** in the same action, so the drawing now holds the new PDF with the old Source | yes (`test.fail`) |
| TC_CD10_26 | FIL-37 | Replace File Package with the same PDF again | Exact-copy guard refuses it | PASS: 409 "This file already exists in this project as the Issue PDF of Drawing …" | probe |
| TC_CD10_27 | FIL-37 | Replace with Source of exactly 15 GiB (Azure blocked) | Token 200, upload starts | PASS | probe |
| TC_CD10_28 | FIL-38 | Change Route No → Yes on the drawing, then Supporting Files 20 GB and exactly 15 GiB | Same limit: 400 and 200 | PASS. Replace File Package stays available in Draft | probe |
| TC_CD10_29 | FIL-39 | Storage unreachable (Azure blocked): watch an accepted upload | An error appears, or retries stop with a message | INFO: stays at "Uploading… 0%" with a Cancel button for the 9 to 12 s observed; 4 parallel PUTs retried 3 times. Longer waits not observed | probe |

### 2.5 API security (POST …/large-file-upload-token, revision created by this run)

| ID | Master | Scenario | Expected | Result | Auto |
|---|---|---|---|---|---|
| TC_CD10_11 | FIL-26 | No authorization header; garbage token | 401 | PASS (both 401) | yes |
| TC_CD10_12 | FIL-27 | `fileSize` 15 GiB − 1, 15 GiB, 15,000,000,001 → 200; 15 GiB + 1, 20 GB, 1 TB, 2^53−1, int64 max → 400 with the size in the message | as listed | PASS ("931.32 GB", "8388608 GB", "8589934592 GB" shown) | yes |
| TC_CD10_13 | FIL-28 | `fileSize` "abc", 1.5, null | 400 | PASS (400, but the text is a .NET model error: "The dto field is required.") | yes |
| TC_CD10_14 | FIL-29 | `fileSize` −1; property missing | 400 | **FAIL F-10-04**: both return 200 with a SAS token; 0 and the string "1024" are also accepted | yes (`test.fail`) |
| TC_CD10_15 | FIL-30 | `fileSlot` "IssuePdf" or "Foo"; Source file named `evil.exe` | 400 | PASS: "fileSlot must be 'SourceFile' or 'SupportingFile'."; "Invalid file type for Source File (Component GA/3D). Allowed: .stp, .step". So the Issue PDF can never use the large-file path | yes |
| TC_CD10_16 | FIL-31 | Engineer and Affiliate: 15 GiB and 20 GB | Same limit | PASS (200 and 400). Affiliate access to 2609-01 was granted 2026-09-28 and not re-verified, so 200 for the Affiliate is consistent with FIL-13 | yes |
| TC_CD10_30 | FIL-40 | Body `revisionId` differs from the URL | 400 | INFO F-10-10: 200; the URL wins | probe |
| TC_CD10_31 | FIL-40 | `originalFileName` `../../../etc/passwd.bin`; 400-character name | Sanitised or refused | INFO F-10-10: both 200; Supporting `blobPath` uses a GUID, but `safeFileName` is echoed unchanged. What is stored and shown after finalize was not read | probe |
| TC_CD10_32 | FIL-40 | Revision 99999999; revision "abc" | 404 | INFO: 400 "Revision 99999999 not found."; 404 for "abc" | probe |

### 2.6 Performance (single run, one office connection; use for relative comparison only)

| Upload | Time | Rate | Note |
|---|---|---|---|
| Issue PDF 1 MB (direct POST) | 4 s | — | |
| Issue PDF 50 MB / 75 MiB / 100,000,000 B (direct POST) | 36 s / 53 s / 27 s | 1.4 / 1.4 / 3.7 MB/s | no percentage shown |
| Issue PDF 101 MB and 100 MiB (direct POST) | fails after about 81 s | — | F-10-06 |
| Source 101 MB (blob) | 80 s + "Finalizing…" | about 1.3 MB/s | percentage shown |
| Supporting 1 MB / 101 MB / 1 GiB (blob) | 2 s / 69 s / about 173 s | 0.5 / 1.5 / 6 MB/s | |
| Selecting a 20 GB file | under 4 s, no hashing, no memory spike seen | — | |
| Token call (accept or refuse) | about 0.2 to 0.4 s | — | |

At about 6 MB/s a 15 GiB upload would take about 45 minutes. **Not run** (see section 3).

### 2.7 Headed re-run with 15.3 GiB `.pdf` / `.stp` / `.dwg` files, upload timings and package release (2026-10-30)

Run on project 2609-01, headed Chromium, as TPS Engineer (create + upload), then Super Admin. Files were sparse 16,428,249,907 B (15.3 GiB) each. Drawing: Layout 2609-01-LA103-R00 (the Source slot says "DWG required for P&ID/Layout - max 15 GB"); the Component GA/3D drawing was used for the same checks with `.stp`.

| Check | Result |
|---|---|
| Source File (Layout), 15.3 GiB `.pdf` and `.stp` | Refused on screen before any API call: "Please upload a DWG file — you selected a .pdf file." (same for `.stp`). No Confirm Upload button. The type check runs first, so the size message never appears for a wrong type. |
| Source File (Component GA/3D), 15.3 GiB `.dwg` and `.pdf` | "Please upload a STP/STEP file — you selected a .dwg file." (same for `.pdf`). Same behaviour. |
| Source File, 15.3 GiB of the right type (`.dwg` on Layout, `.stp` on GA/3D) | Confirm Upload shown; after click the API returns 400 in about 0.4 s: "This file is 15.3 GB, which is over the maximum allowed file size of 15 GB." (declared 16,428,249,907 B) |
| Supporting Files, 15.3 GiB `.pdf`, `.stp`, `.dwg` | All three: same 400 and message in 0.4 to 0.5 s (any extension is accepted in this slot, so only the size check applies) |
| Refused Supporting files stay queued (F-10-03 seen again) | The next upload re-sent the three refused 15.3 GiB files first (3 extra token calls, all 400) before the new file's token call (200). That adds about 0.5 to 2 s per real upload and shows the user three repeated errors. |
| Real upload, Issue PDF 50 MB (direct POST) | 28.9 s and 36 s on earlier runs; no percentage on screen |
| Real upload, Source `.dwg` 100 MB (blob) | 17.8 s (about 5.6 MB/s); token 0.5 s, finalize 0.4 s |
| Real upload, Supporting 1 MB / 100 MB | 2.0 s / 25.8 s (about 3.9 MB/s; 15.9 s, about 6.3 MB/s on the repeat) |
| Status after Issue PDF + Source upload | DRAFT, TPS status PENDING TPS REVIEW |
| TPS Engineer: Complete TPS Review (route No) | "Drawing approved by TPS successfully"; status REVIEW COMPLETED – APPROVAL SCHEDULED; buttons become Reverse Approval and Override - Release Now |
| Super Admin: Override - Release Now, then Grant Authorized Access | "Authorized access granted successfully"; "Released for client access: 30 Oct 26, 16:19 (GMT+8)"; client status NOT REQUIRED / "Client approval not required for this drawing" |
| Client view | **Not run.** The client test account (CLIENT ROLE_SG, org ROGGER CLIFF) is REVOKED on 2609-01 since 12 Oct 26, so it cannot open the project. The Edit Project Access panel now reads "EDIT PROJECT ACCESS — CLIENT ROLE_SG" with Plant Owner Profile, Start Date and "Eligible for Drawing Approval"; there is no grant or reinstate control that I could identify, so I did not change it. |

Drawings left on 2609-01 by this pass: Layout 2609-01-LA103 (released, full package) and LA104 (Draft, uploaded, created by a mistaken re-run), plus three Component GA/3D "AUTOMATION TEST p10 headed …" drawings.

## 3. Not run, and why

- **Full 15 GiB transfer and finalize**: it would store 15 GiB on the shared dev storage account for about 45 minutes and cannot be deleted after approval. So it is not known whether `large-file-upload-finalize` re-checks the real blob size. Run it only with agreement (suggested: one drawing, Supporting Files, exactly 15 GiB).
- **Declared-versus-real size**: ask for a token with a small `fileSize`, upload a larger blob, then finalize. Not run, same reason.
- **Locked revisions** (after TPS review completes, in the reversal window, after release): token calls and the Supporting Files lock were not re-tested for size.
- **Client and External roles, cross-project access (IDOR)**: not run (single-project scope; Client is revoked at rest).
- **New revision (R01) carry-forward**, zero-byte commit, extensions allowed for Supporting Files (only `.bin` was used).
- **Mobile and other browsers**: Chromium only.

## 4. Findings

| ID | Severity | Finding | Where | Retest 2026-11-05 (section 6) |
|---|---|---|---|---|
| F-10-01 | Medium | Issue PDF uploader has no size note and a hidden cap of about 100 MB, while the other two slots promise 15 GB | TC_CD10_03, 19 | **PARTLY FIXED (D3)**: slot says "max 100 MB" and a clearly oversize file is refused at once; the file at exactly the stated limit still fails (see F-10-06) |
| F-10-02 | Low | Message for 15 GiB + 1 reads "15 GB … over … 15 GB" | TC_CD10_08 | **NOT FIXED (D4)**: unit is now GiB, message still reads "15 GiB … over … 15 GiB" |
| F-10-03 | Medium | Supporting Files: refusal is a short toast only, and the refused file stays queued and is re-sent on every Upload click | TC_CD10_09, 10 | **FIXED (D2)** |
| F-10-04 | Low | API accepts a negative, zero or missing `fileSize` | TC_CD10_14 | **FIXED (D5)** |
| F-10-05 | High | Replace File Package is not atomic: a refused Source still stores the new Issue PDF (contradicts BR-41) | TC_CD10_17 | **FIXED (D1)** for the oversize-Source case; related gap F-10-11 |
| F-10-06 | Medium | Issue PDF above about 100 MB uploads for about 80 s, then fails with a generic message (no early check) | TC_CD10_19 | **NOT FIXED (D3)** at exactly 104,857,600 B ("100.00 MB" on screen): 80.7 s, then "Upload failed. Please try again." |
| F-10-07 | Medium | Exact-copy guard is skipped for files of 1 GiB and larger | TC_CD10_25 | not retested (D6) |
| F-10-08 | Low | Label says GB, limit is GiB; a 16 GB file passes a "15 GB" limit | TC_CD10_04, 22 | labels now say "15 GiB" (Source, Supporting, Replace dialog "15.00 GiB"); not otherwise retested |
| F-10-09 | Low | No size check on selection; the user learns only after Confirm | TC_CD10_06 | unchanged for Source and for the Replace dialog (message appears after Confirm); the Issue PDF slot now checks on selection |
| F-10-10 | Low | API echoes unsanitised file names and accepts URL/body revision mismatch and over-long names; 400 instead of 404 for a missing revision | TC_CD10_30 to 32 | not retested |
| F-10-11 | Medium | Replace File Package: the Source is finalized before the Issue PDF is posted; if the Issue PDF POST fails nothing is rolled back (new Source, old Issue PDF) | RT-D1b (new) | **NEW 2026-11-05** (D1b) |

## 5. Test data left on 2609-01 (all titled "AUTOMATION TEST p10 …", created by this run)

About 35 throwaway Component GA/3D drawings, numbers roughly **2609-01-GA48 to GA80**. Each run of the spec adds three more (titles "p10 limit", "p10 limits", "p10 replace"; the opt-in `P10_REAL` cases add two). The ones with content: **GA52** (Draft, package present, Issue PDF replaced during FIL-37, Route changed to Yes, three supporting files of 1 MB, 101 MB and 1 GiB, Source of 101 MB), **GA61, GA63, GA64** (Issue PDF of 50 MB, 100,000,000 B and 75 MiB), and the "p10 replace" drawings (a 1 MiB package each, Draft, with the Issue PDF replaced by the F-10-05 defect). The others are empty Awaiting File drawings. Layout numbers on 2609-01 were already used up, so GA numbering keeps climbing; consider a clean-up pass by the project owner. No drawing was edited or deleted outside this set, and no shared configuration was written.

## 6. Retest after the developer fixes — 2026-11-05 (D1 to D5 and D8)

**Scope:** only the six items the developers reported as fixed. D6 (exact-copy guard for files of 1 GiB and larger) and D7 (performance) were not in that list and were not retested.
**Run:** `point10-d1-d8-retest.spec.ts` (headless Chromium, Super Admin, project 2609-01, one login, new Component GA/3D drawings, no page reload because a reload drops the dev session). `P10_ONLY=D3b,D2,D1,D8,D1b` runs a subset. Final full run: drawing 2609-01-GA129; reruns: GA130 (D3b, D2, D1, D8), GA131 (D1b).
**Verdicts:** D5, D2, D8 **FIXED** · D1 **FIXED** for the reported case (related gap D1b open) · D3 **NOT FIXED** (partly) · D4 **NOT FIXED**.

| ID | Master | Scenario | Result 2026-11-05 |
|---|---|---|---|
| RT-D1 | FIL-32 | Drawing in Draft with a package. Replace File Package with a new 1 MiB Issue PDF and an 18.63 GiB Source, press Confirm Replace | **FIXED.** UI: red message under the Source "This file is 18.63 GiB, which is over the maximum allowed file size of 15.00 GiB." appears after Confirm Replace (not on selection); the dialog stays open and Confirm Replace stays enabled. API: the only call is `POST /api/file-duplicates/check` → 200 (read only); no `large-file-upload-token`, no `…/upload`, no finalize (before the fix `…/upload` returned 200 here). A valid Replace still completes: package-check 200, token 200, finalize 200, `…/upload` 200, dialog closes. Caveat: the app does not expose file size or hash, so "package unchanged" rests on the call log, not on reading the stored files back. |
| RT-D1b | FIL-32 | Same dialog, valid 1 MiB PDF and Source, but the Issue PDF POST is aborted (simulated failure) | **OPEN, new (F-10-11).** The Source is finalized first (token 200, finalize 200), the Issue PDF POST is last. When it fails the UI shows only "Upload failed. Please try again." and no rollback or compensating call is made, so the drawing most likely holds the new Source with the old Issue PDF. Inferred from the call log; the stored files were not read back. |
| RT-D2 | FIL-24, FIL-25 | Supporting Files: 20 GB file, Upload; then add a valid 1 MiB file, Upload | **FIXED.** API: token call 400. UI: panel "Failed for other reasons (1): "big20.bin" — This file is 18.63 GiB, which is over the maximum allowed file size of 15 GiB." stays until closed with ×; the queue is empty ("1 file ready to upload" gone, Upload button hidden). The next valid file shows "1 file ready to upload", its token call is 200, the card goes to "2 files uploaded", and the refused file is not sent again (0 extra token calls; before the fix 3). The refusal now stays on screen like the Source slot. Repeated on two drawings (GA129, GA130). |
| RT-D3a | FIL-19 | Read the Issue PDF helper line | **FIXED.** "PDF required - max 100 MB". |
| RT-D3b | FIL-34 | Issue PDF 110 MiB (115,343,360 B) | **FIXED.** Refused on selection, 0.0 s: "This file is 110.0 MB, which is over the maximum allowed Issue PDF size of 100 MB." |
| RT-D3c | FIL-33 | Issue PDF 100,000,000 B and 100,000,001 B | **PASS.** Both accepted after Confirm Upload (93.2 s and 98.1 s, about 1 MB/s, no percentage). |
| RT-D3d | FIL-34 | Issue PDF 104,857,600 B (100 MiB; the screen shows it as "100.00 MB", exactly the stated limit) | **NOT FIXED.** Not refused on selection; after Confirm Upload it fails after 80.7 s with only "Upload failed. Please try again." (no size message). The screen's "MB" is MiB (110 MiB reads "110.0 MB"), so the client accepts up to 104,857,600 B while the server stops somewhere between 100,000,001 and 104,857,600 B (exact value not located; a request-body cap that includes the multipart overhead is a possible cause, not confirmed). |
| RT-D4 | FIL-23 | Read the message for 15 GiB + 1 byte | **NOT FIXED.** API 400 body and the Source inline message both read "This file is 15 GiB, which is over the maximum allowed file size of 15 GiB." (unit changed from GB to GiB, contradiction unchanged). 20,000,000,000 B reads "18.63 GiB … 15 GiB" (fine). The Replace dialog writes the limit as "15.00 GiB", the other screens as "15 GiB". |
| RT-D5 | FIL-29 | `large-file-upload-token` with negative, missing and malformed `fileSize` | **FIXED.** `-1`, missing, `-9999999999`, `"-5"` and `0` → 400 `{"message":"File size must be greater than zero."}`; `-1.5`, `1.5`, `"abc"`, `null` → 400 .NET validation error ("One or more validation errors occurred."); `1`, 15 GiB − 1 and 15 GiB → 200; 15 GiB + 1, 20,000,000,000, 1e12 and int64 max → 400 with the size in the message; no authorization → 401. |
| RT-D8 | tester | Supporting Files: 45 MB file uploading (throttled to 1.5 MB/s), pick a second 1 MiB file about 2 s into the upload | **FIXED.** The card shows "2 files ready to upload — uploading d8-first-45mb.bin now (+1 more queued)" within 0.3 s with "Uploading… 0%" and Cancel; the page text changed once in 10 s (no loop); when the first file finishes the second uploads on its own: "Uploaded successfully (2): d8-first-45mb.bin, d8-second-1mb.bin". The same result on two runs (GA129, GA130). The second file's name is not listed while it waits, only "+1 more queued". |

**Test data added on 2609-01 by this retest:** drawings titled "AUTOMATION TEST P10 …" — seen: GA116, GA117, GA120, GA122 and GA125 to GA131; the runs that stopped at setup also left other empty Awaiting File drawings in that range (not counted). With content: GA129 (100,000,000 B Issue PDF, 1 MiB Source, Supporting files of 1 KiB, 1 MiB, 45 MB, 1 MiB), GA130 (100,000,001 B Issue PDF), GA131 (1 MiB package, the failed replace). The sparse test files were deleted after each run.

**Harness notes (dev behaviour seen while retesting, not defects of this module):** `page.reload()` or a direct `page.goto()` drops the session; two logins of the same account at once end the first session (run strictly one at a time); after Create the app sometimes stays on the Drawings list instead of opening the new drawing (open it from the list by its drawing number); titles are stored in upper case and the title filter is case-sensitive.
