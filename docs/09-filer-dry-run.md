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

## Run 2 (Dec 14, rules v2)
Same 6,261 attachments, rules v2 installed. Only `analyze` was re-run.

| Result | Run 1 | Run 2 |
|---|---|---|
| Skipped: small images, logos, invites | 3,676 | 3,676 |
| Skipped: automated emails (receipts, deliveries) | n/a | 329 |
| Skipped: billing with no project | n/a | 112 |
| Duplicate | 1,254 | 1,166 |
| Already in Drive | 97 | 97 |
| **Would file to a project** | 490 | **415** |
| **Company paperwork** (to Licensing & Compliance) | n/a | **80** |
| To review | 744 | **386** |

Of the 881 real files that need a decision, rules now place **495 (56%)**. The "To review" pile is half the size of run 1. The 415 project files are also more accurate: insurance documents no longer get pulled into 37 E 67th, and "sender history" fell from 104 to 13 matches.

By project: 37 E 67th Basement & 1A 275, 10 S Harbor Dr 105, 72 Georgica 22, 40 Payne 7, 258 Riverside 4, 515 Park 1, 333 CPW 1.

**Addresses in email that aren't in the project list:**
- **44 W 12th**: 11 attachments, almost certainly a current job with no Drive folder. Ask Emi.
- 164 E 71st (2), 24 E 81st (1), 1016 Madison Ave (1), 167 E 65th (1): possibly bids or prospects.
- 3200 Harrison St (4) is the personal Evanston, IL house, so ignore it.
- "37E67" was a false flag. Fixed after the run (`37E67` now reads as 37 E 67).

## Status
- Rules v2 are installed and saved in Apps Script, and match `apps-script/Filer.gs`.
- **Next:** an AI pass over the 386 "To review" items using Claude Haiku. It decides project, folder, or "Not Alta business". This needs `ANTHROPIC_API_KEY` in Script Properties (Jacob). Estimated cost: under $0.50.
- Then: build the master project directory (projects, people, emails, job numbers) from the Results sheet plus the old Project Directory, and send Jacob the review sheet.
