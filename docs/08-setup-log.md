# Setup log

Everything StepAhead has set up inside Alta's Google Workspace, in order, with how to undo it.
**Rule for the build phase:** read-only, and nothing that Alta can see. No labels, moved files, calendar events or emails.

## Who does what
- **Claude** works in the Claude desktop app's browser pane, signed in as admin@altaproperty.com.
- **Jacob** types passwords, accepts terms, and clicks Google's "Allow" screens. Claude never sees the password.
- **Admin console:** the browser pane can't open admin.google.com (the site approval won't stick), so Jacob does Admin console steps in his own browser, in an incognito window.

## Dec 13, 2026

| # | What | Where | Who | Undo |
|---|---|---|---|---|
| 1 | Confirmed 5 users and 1 shared drive; admin@ is already a Manager of the "Alta Property" shared drive. No change made. | Admin console | Claude | n/a |
| 2 | Created Apps Script project **"StepAhead - Alta build (private)"** in admin@'s own Drive | script.google.com | Claude | Delete the project |
| 3 | Ran `inventory()`: read-only listing of the shared drive into **"StepAhead - Alta Drive inventory (private)"** in admin@'s My Drive (462 rows). Scopes allowed: Drive read, Sheets. | Apps Script | Claude ran it, Jacob clicked Allow | Delete the sheet |
| 4 | Read key files (Chat GPT onboarding docs, Project Directory, Inspections, Digital File Structure SOP). Findings are in `07-drive-findings.md`. | Drive | Claude | n/a |
| 5 | Created Google Cloud project **StepAhead Alta Build**: ID `stepahead-alta-build`, number `36475817494`, under the altaproperty.com organization | console.cloud.google.com | Claude | Shut down the project |
| 6 | Enabled APIs: Gmail, Calendar, Drive, IAM, IAM Service Account Credentials | Cloud console | Claude | Disable the APIs |
| 7 | Created service account **alta-reader@stepahead-alta-build.iam.gserviceaccount.com**, OAuth client ID `112114986933177816266`. **No key was created.** | Cloud console | Claude | Delete the service account |
| 8 | Gave admin@altaproperty.com the role **Service Account Token Creator** on the project, so the script can sign requests as alta-reader without a key file | Cloud IAM | Claude | Remove the role |
| 9 | Google Auth Platform (consent screen): app "StepAhead Alta Build", audience **Internal**, support email admin@, developer contact jacob@yourstepahead.ai | Cloud console | Claude filled it in, Jacob accepted the policy | n/a |
| 10 | **Domain-wide delegation** for client ID `112114986933177816266`, with these scopes only: `gmail.readonly`, `calendar.readonly`, `drive.readonly` | Admin console → Security → API controls | Jacob (own browser) | **Delete this entry: it cuts off all access instantly** |
| 11 | Linked the Apps Script project to Cloud project `36475817494`; set the script time zone to America/New_York; added the manifest scopes (see `apps-script/appsscript.json`) | Apps Script settings | Claude | Change the project back |
| 12 | Added `Access.gs` (token helper plus `testAccess()` smoke test). Code mirrors `apps-script/` in this repo. | Apps Script | Claude | Delete the file |

| 13 | Ran `testAccess()`. **Read access works for both users.** meaghan@: 196,594 messages; 500+ with attachments in the last 90 days; 3 events in the next 7 days. emi@: 12,576 messages; 500+ with attachments in the last 90 days; 3 events in the next 7 days. The script's permissions were approved by Jacob in his own browser, because the pane's consent pop-up didn't work. | Apps Script | Claude ran it, Jacob approved | n/a |

| 14 | Added `Filer.gs` (dry run). Ran `collectAttachments` (6,261 attachments, 90 days, both inboxes) and `analyze`. Results sheet in admin@'s My Drive. Nothing moved. See `09-filer-dry-run.md`. | Apps Script | Claude | Delete the sheet |

| 15 | Installed `Filer.gs` rules v2 and re-ran `analyze` (run 2). Small fix for "37E67" saved afterwards. | Apps Script | Claude | n/a |

| 16 | Jacob added `ANTHROPIC_API_KEY` (dedicated key, $25/month cap) to Script Properties. | Apps Script settings | Jacob | Delete the property, or revoke the key in the Claude Console |
| 17 | Added `AiReview.gs` and ran `aiReview()` twice (Claude Haiku 5.5, about 400 small requests total). Suggestions in Results columns M-P. | Apps Script | Claude | n/a |

| 18 | Added `Directory.gs`; ran `buildDirectory` (read-only Gmail search, 12 months) and `buildProfiles` (Claude Haiku, 13 requests). New sheets DirHits, Threads, Contacts, Profiles in the dry-run spreadsheet. | Apps Script | Claude | Delete the sheets |
| 19 | Fixed silent loss of rate-limited Gmail requests; re-collected attachments; rules v3 and a stricter AI prompt; re-ran `analyze` and `aiReview` (run 4). | Apps Script | Claude | n/a |

| 20 | Added `Learning.gs` (named `LearningLearning.gs` in Apps Script) and `ProjectList.gs`. Ran `buildProjectChecklist()`, which created "Alta Property - Project list (please check)" in admin@'s My Drive (not shared). Ran `selfTestLearning()` twice (test corrections added, then removed). Re-ran `aiReview`. | Apps Script | Claude | Delete the sheet; delete the files |

| 21 | Dec 17: loaded Emi's project list answers (code), added ap@ to the read-only inboxes, rebuilt the directory and profiles, re-collected 90 days and re-ran analyze and aiReview. | Apps Script | Claude | n/a |

**Note on volume:** Meaghan's mailbox is large (about 197k messages), so the dry run should start with the last 60 to 90 days and attachments only.

## How the access works (plain words)
The script runs as admin@. When it needs to read, for example, Meaghan's inbox:
1. It asks Google to sign a short note that says "alta-reader wants to read meaghan@'s mail."
2. It trades that note for a one-hour pass.

The Admin console entry (step 10) is what lets alta-reader act for Alta users, and it allows **read-only** scopes only. With those scopes it cannot send, delete, label, move, or create anything. No password or key file exists to leak.

## Not done yet (go-live only)
- Write scopes: `gmail.modify` for labels, `drive` for filing, `calendar.events` for events. Add them to the step-10 entry at go-live, after Alta has seen the dry-run results.
- Claude API key in Script Properties (`ANTHROPIC_API_KEY`). Jacob pastes it himself.
- Timers (triggers). None are installed.

## Notes
- The admin account shows an "Important account alert" badge (probably recovery info or 2-step verification). Not touched. Mention it to Emi at handoff.
- The admin password was shared by Emi on Dec 1. Rotate it at handoff, and move StepAhead to its own admin user (see README, Security).
