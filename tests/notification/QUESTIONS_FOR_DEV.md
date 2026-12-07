# Questions for the dev: notifications and project personnel

While testing the Controlled Drawings notifications on 2609-01 I came across a few situations where I don't know what the system should do. Could you tell me the expected behaviour for each?

## Things I saw while testing

1. On the recall screen the box "Notify authorised plant users and close this client-review request" is ticked by default. I recalled once with it ticked and once with it cleared, and the Project Engineer and Project Director got the bell alert both times. Is that right, or should the alert depend on that box?

2. When the client approves or rejects, or when we record the decision outside LiveAccess, the Engineer and Director get the alert, but the bell number on a page that was already open did not change. I only saw the alert after I opened the bell again. Does the bell update by itself, or only when the page reloads?

3. If I mark someone else's notification as read (using that notification's id), the server says OK (204) but nothing changes. Should it say not found or not allowed instead?

4. The bell panel only closes when I click the bell again. Escape, clicking outside, or going to another page leaves it open. Is that how it should be?

5. The alert text is only "2609-01-GA40-R00 was approved by the client." It doesn't say who did it, the drawing title or the reason. Is that the final wording?

6. When I open the notification link as an External user who has access to the project, I can see the approval details, including "Released early via Super Admin override by SG_USER_ADMIN" and the approver names. Should an External see those?

## Cases that came to my mind while testing personnel

7. **ANSWERED 2026-11-02 (Ju Lin): yes, one alert, not two — master D20.** Can the same TPS user be both Project Engineer and Project Director? If yes, and a drawing is recalled, does that person get one alert or two?

8. **ANSWERED 2026-11-02: stays visible with a Suspended indicator, no alerts/emails while suspended, nothing back-filled on reactivation — D21.** If the Project Director's account is suspended, what should happen on the project? Is the name still shown, shown as inactive, or removed? When a drawing is recalled, is an alert still created for that person, so they see it when the account is activated again?

9. **ANSWERED 2026-11-02: only Suspend exists, no Disable (client: "as far as I know") — D22.** Same question when the account is disabled. I know there is no delete, only "Disable Account", so is that the only way a user leaves?

10. **STILL OPEN — not covered by the 2026-11-02 reply (Q35).** Can a TPS user expire? I only see expiry on project access for Plant Owners and Externals. Does it apply to TPS Engineers at all?

11. **ANSWERED 2026-11-02: the system must block the suspension; assign another active PE first — D23/D24.** If the only Project Engineer is suspended or disabled, does the system stop it, or does the project stay with no Engineer? Where does "Project Engineer Not Assigned" show? And which action is blocked until someone is assigned: TPS Release for Client Review, the override release, or creating the drawing?

12. **ANSWERED 2026-11-02: "a project must have an active PE, see point 4" — the state should not occur (D24).** If a drawing is already released and then there is no active Engineer, who gets the alert when it is recalled or the client decides? Does the Super Admin get told?

13. **ANSWERED 2026-11-02: every active assigned Engineer gets one alert; reason-only save = no alert, no audit event, Save preferably disabled — D25.** If I add a second Project Engineer (not replacing anyone), who gets the alert? And if I save the personnel form with only a reason and no change, is there an alert or an audit entry?

14. **ANSWERED 2026-11-02: yes, immediately after successful creation; same user in both roles = one consolidated alert — D26.** When someone creates a project and picks the Engineer and Director at that time, do they get the "assigned" alert right then?

## Reminder and overdue

15. How can I test the 3-day reminder without waiting 3 days? Is there a way to trigger the job or move the date on dev?

16. Is the 3 days calendar days or working days, in which time zone, and is the reminder sent only once? Does it start again for a new revision, and does it stop once the drawing is decided or recalled?

17. The client struck out the "overdue" row. Can you confirm there is no overdue alert anywhere in the code?

## Delivery

18. When I record a decision outside LiveAccess the alert appears after about 7 seconds. Is that normal? Is it created straight away or by a background job? And if one person's alert fails, are the others still sent and does the action still finish?

## Another one from the personnel testing

19. The call that returns the project's Engineer and Director (names and emails) answers 200 for every role, even for the client user whose access to 2609-01 is revoked. Should someone without access to the project be able to read it?

20. **Per answer 13 the existing Engineer should be alerted — dev change pending; re-check after deployment.** I tried adding a second Project Engineer and then removing it. Only the Director got an alert, the Engineer who was already there got nothing. Is that what you want?

## Found by the tester on the bell

21. I opened the bell and the number on it said 3 but the panel showed only one alert. I could not repeat it when I tried again. When could the number and the list differ, for example while the list is still loading or when some alerts are filtered out?

22. Sometimes the alerts take a while to appear after I open the bell. When I measured it the list came back in under half a second. Is there a case where it is slower, for example the first open after signing in?

## Bell counts and the Super Admin alerts

23. When I had 11 unread alerts the bell number said "9+". Is "9+" the final rule (and is it the same for 10 unread), and does the number count alerts that are not loaded into the list yet?

24. How can I trigger the Super Admin alerts on dev? For "invitation could not be delivered" and "critical access, security or email failure" I need either a way to make them happen or a test endpoint. Do both go to every Super Admin?

25. I saw the 3-day reminder alerts ("… is awaiting a client response (reminder sent)") in a bell. Please confirm they go only to the Project Engineer and Project Director of that project and never to a Super Admin who is not assigned, and that it is one reminder per submission.

## Follow-ups after Ju Lin's answers of 2026-11-02 (still to ask — master §6 Q25–Q35)

26. When a second Project Engineer is added, is the Project Director also alerted (as for a reassignment)? Does the new Engineer get an "assigned" alert and the existing one a "changed" alert? Same for removing one of two Engineers. (Q25)
27. Besides suspending the only active Engineer, which other actions must be blocked so a project never has no active Engineer — changing that user's Access Profile away from TPS Engineer/Super Admin, bulk actions? Is suspending the Director intentionally not blocked? Is the block enforced in the API as well as the screen, and what is the exact message? (Q26)
28. Are there projects that already have no active Engineer today (for example one whose Engineer was suspended before this rule)? How should they be handled? (Q27)
29. Where does the "Suspended" indicator show, and with what text? (Q28)
30. Can a suspended Engineer or Director be replaced by someone else? If so, and the old person is reactivated later, are they still assigned? (Q30)
31. For a person who is both Engineer and Director, the answer says the alert "may" say so — must it name both roles? And does the one-alert rule also apply if only one of their two roles changes? (Q32)
32. Which screens are "project activity and audit history" where events stay visible while someone is suspended? (Q33)
33. The Users module test cases say a "Disable Account" action exists; Ju Lin says there is none. Which is right? (Q34)

## Conflicts found while checking the new rules against every role (2026-11-02; master Q36–Q40)

34. If a Super Admin assigns themselves as Engineer (or picks themselves when creating a project), do they get the "assigned" alert, or is the person doing the action never alerted? (Q36)
35. "No emails while suspended" — does it also cover password-reset, invitation, revoke and expiry mails, and suspended Plant Owners / Externals / Approvers? Does suspending or reactivating someone send them a mail? (Q37)
36. On a recall with "Notify authorised plant users" unticked, is the TPS project team still copied by email? (Q38)
37. May we create a new project on dev to test the "assigned at creation" alerts, and who removes it afterwards? (Q39)
38. Do these personnel and suspension rules apply to the mobile app too? (Q40)
39. Several test documents (Users, Plant Owner, External, Access Management) still describe a "Disable Account" status. Which is current? (Q34)
