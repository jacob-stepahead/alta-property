# Filer dry run

The test run of the email filer. It reads 90 days of email attachments from Meaghan's and Emi's inboxes and says where each file *would* go. **Nothing is moved, renamed or labeled.** Results go to a private sheet in admin@'s own Drive.

- Code: `apps-script/Filer.gs` (uses `Access.gs` for read-only access)
- Results sheet: "StepAhead - Filer dry run (private)", https://docs.google.com/spreadsheets/d/1rnVPwI5zM47lbQpQmtxG1xkitFSmOu5n_eYYtlwc9cY/edit. Tabs: Summary, Results, Raw.
- How to run: in the Apps Script editor, run `collectAttachments` (repeat until the log says DONE), then `analyze`. `analyze` can be re-run any time after changing rules, without re-reading email.

## Run 1 (Dec 13, rules v1)
Collected **6,261 attachments** from about 1,800 emails in about 70 seconds. Meaghan: about 800 emails with attachments. Emi: about 1,000.

| Result | Count |
|---|---|
| Skipped: small images, logos, invites | 3,676 |
| Duplicate (same file in both inboxes, or sent twice) | 1,254 |
| Already in Drive | 97 |
| **Would file** | **490** |
| To review | 744 |

Of the 1,234 real, unique files, 40% were matched by rules alone. Of the 490 matched: 181 by subject, 108 by file name, 104 by sender history, 75 by email thread, 22 by email text.

### What was wrong in run 1, and the fixes (rules v2, in the repo)
1. **Noise in "To review."** USPS Informed Delivery (151), Trade Supply Group delivery photos (114), QuickBooks, Stripe, DocuSign, FedEx and similar. **Fix:** skip automated senders and delivery or receipt emails.
2. **Insurance paperwork filed under a project.** The broker once emailed about 37 E 67th, so "sender history" sent all their insurance documents (GL policy, NYSIF, binders, CG endorsements) to that project. **Fix:** COIs, policies, binders and licenses go to `03 - Alta Property Resources / Licensing & Compliance` unless the file name itself names a project. Sender history now needs at least 2 emails from that sender that all point to the same single project.
3. **Billing with no project** (statements, order acknowledgements, wire instructions). **Fix:** skipped. Accounting isn't this tool's job.
4. **Wrong folder from the subject.** "Survey & Elevations / Window Schedule" sent drawings to Schedules. **Fix:** decide the folder from the file name first, and use the subject only if the file name says nothing.
5. **"37E 67 st" not matched** (no space). **Fix:** "37E" is now read as "37 E". Added 35 E 67th (the neighbor's roof license agreement) as part of 37 E 67th.
6. **Ugly proposed names** ("37 Street-Basement...", "Screenshot at PM"). **Fix:** each project has an address pattern that's removed cleanly; screenshots are named "Screenshot".
7. **New:** the filer flags street addresses that aren't in the project list, for example **"44 W12"** (invoice #1099, "44 W12 1st fl"). That may be a new job. Ask Emi at handoff.

### Personal email
Both inboxes mix work and personal mail: a school tour, an Evanston, IL house project, a club committee, pet care. Rules can't separate these cleanly. Plan: the AI step reads only "To review" items and can mark them "Not Alta business". Anything still unclear stays in To review for Emi. Mention at handoff that the filer only touches attachments it can tie to a project or to company paperwork.

## Status
Rules v2 are written and tested offline, but **not yet installed**. The browser connection dropped before the update could be pasted into Apps Script. Next: paste `Filer.gs` v2, re-run `analyze`, compare with run 1, then add the AI step for "To review" (needs `ANTHROPIC_API_KEY` in Script Properties).
