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

## Run 3 (Dec 14): AI pass on "To review"
`aiReview()` (in `apps-script/AiReview.gs`) sent the 386 "To review" attachments, grouped into 197 emails, to Claude Haiku 5.5. It sends only the subject, sender, the first 1,500 characters of the email, and file names. Suggestions are written to columns M-P of Results. Nothing moved. Cost: a few cents. (The first try cut long answers short, so `max_tokens` was raised from 800 to 2000 and the pass re-run.)

| AI says | Attachments |
|---|---|
| Belongs to a known project | 7 |
| Company paperwork | 53 |
| New project (address not in list) | 13 |
| Not Alta business (personal) | 77 |
| Unsure | 236 |

**Overall, for the 881 real files: 645 (73%) now have an automatic answer.** That is 422 to a project folder, 133 company paperwork, 77 personal, and 13 flagged as new jobs. **236 (27%) stay unsure** and would go to Emi's review list.

What the unsure ones are:
- 99 supplier and delivery emails (lumber, freight, material orders) that don't say which job.
- 49 photos with no context.
- 13 that name a client but no address (for example "Susan" kitchen renderings).
- 75 others.

**These are the next thing to improve**, in this order:
1. **Project directory with client names, vendors and job numbers.** Then "Susan's kitchen" or a supplier's PO maps to a job. This is the biggest win.
2. **Learning from Emi's choices.** Once she files an unsure item, the same sender or thread goes there next time.
3. Leftovers go to the morning summary as "3 files need a home", not silently into Drive.

**New-job candidates the AI found:** 44 W 12th St (8, plus 3 from the rules), 164 E 71st St (2), 167 E 65th St (1), 1 CPW (1). 3200 Harrison St, Evanston, IL is personal. Confirm the real ones with Emi.

## Run 4 (Dec 14): project directory + accuracy fixes
New `apps-script/Directory.gs`:
- **Search.** Searches both inboxes (12 months) for each project's address variants: 4,700 emails.
- **Threads and Contacts sheets.** Builds a **Threads** sheet (about 1,190 email threads tied to one project) and a **Contacts** sheet (about 320 people; about 200 tied mostly to one project, which are usable for filing).
- **Profiles sheet.** Claude Haiku writes one row per project: client names, architect, key vendors, keywords and a one-line summary. This is the start of the knowledge base Meaghan asked for. *Client names stay in the sheet, not in this repo.*
- **Two new matching rules in `analyze()`:**
  - *thread history*: an earlier email in the same thread named the project.
  - *known contact*: the sender, or the recipient when Alta sent it, works on only one project.
- **The AI pass gets the profiles too.**

**Bug fixed:** Gmail rate-limits bursts (HTTP 429), and the earlier runs silently lost about 45% of fetched emails. `fetchAllRetry_()` in `Access.gs` now retries them. Data was re-collected.

**Accuracy check (spot review of samples), and what was fixed:**
- **Delivery threads.** Gmail groups all "Prince Lumber Delivery" or "Out for Delivery" notices into one thread across different jobs, so *thread history* filed them all under one job. Fix: history-based rules are never used for delivery or order notices, or for emails that name an address we don't know (for example "44 West 12th").
- **Insurance broker.** The broker's emails often mention 37 E 67th (COIs), so *known contact* sent all insurance mail there. Fix: contacts whose mail is mostly insurance or licensing are not used. More insurance words were added to the company-paperwork rule.
- **40 Payne is Meaghan's own home** (her residence and cottage project), so its address appears in personal mail. Fix: 40 Payne matches on subject only.
- **AI overconfidence.** With profiles, the AI guessed projects from vendors (for example, "Trade Supply Group delivery goes to 59 E 64th"). Fix: strict prompt. It picks a project only if the email names the address, the client or a job keyword. Vendors work on many jobs. Insurance is always company paperwork.

**Result (840 real files):**

| | Count |
|---|---|
| Rules: project folder | 428 |
| Rules: company paperwork | 86 |
| AI: project / paperwork / personal / new job | 7 / 47 / 80 / 20 |
| **Automatic answer** | **668 (80%)** |
| Unsure, goes to Emi's review list | 172 (20%) |

Run 3 showed 73% and an intermediate run showed 90%, but both counted wrong matches. 80% is the honest number after the fixes. Rules of thumb now: the filer never guesses from a vendor alone, and anything uncertain goes to review.

**Still to verify:** a human check of a random sample of "Would file" rows (target: at least 95% correct). Some Profile fields are wrong (e.g. an electrician listed as a client). Emi should review the Profiles sheet at handoff; it becomes the knowledge base.

**What would push past 80%:**
1. **Emi's answers.** Each time she files an unsure item, the sender or thread is learned. The biggest unsure group is supplier delivery notices, which name no job. Once Emi files a few per supplier, the PO or sales-order numbers can be matched.
2. **Ask Alta for job numbers and POs.** If their supplier accounts use a job name or PO per project, the delivery notices become matchable.
3. **The 44 W 12th question.** Once confirmed as a project, about 11 more files match.

## Test results Dec 17 (Emi's answers loaded, 3 inboxes)
What changed:
- Emi's project list was loaded: 44 W 12th St and 24 E 81st St were added, 25 CPW was split into 20H and 20G, 6 addresses are marked not a job, client and contact names were added, and her notes were ignored.
- The ap@ inbox was added (read-only).
- The directory was rebuilt (about 1,420 threads, 326 contacts).

Last 90 days, meaghan@ + emi@ + ap@: 6,040 attachments, of which **888 are real files that need a decision**.

| | Files |
|---|---|
| Rules: project folder | 434 (44 W 12th now gets 43) |
| Rules: company paperwork | 82 |
| Rules: not an Alta job (Emi's list) | 53 |
| AI: personal / paperwork / project | 74 / 45 / 3 |
| **Automatic answer** | **691 (78%)** |
| Unsure, goes to the review list | 197 (22%) |

The rate is slightly lower than the 80% on Dec 14 because ap@ adds supplier invoices whose job address sits inside the PDF. **About 64 of the 197 unsure files are supplier invoices or delivery PDFs.** Reading inside the PDF (Emi's answer to question 4) is the next improvement.

## Status
- Rules v2 and the AI pass are installed in Apps Script and match `apps-script/`.
- Directory, profiles, rules v3 and the strict AI prompt are installed. Next: the calendar reader (suggest mode) and the morning summary.
