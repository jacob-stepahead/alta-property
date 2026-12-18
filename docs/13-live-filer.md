# Live filer (go-live build)

Code: `apps-script/Live.gs`. Built Dec 18 after the call with Emi (see `12-dec-18-call-decisions.md`).

## What it does, in plain words

Every hour it:

1. **Collects** new emails with attachments from the last 3 days in meaghan@, emi@ and ap@ (read-only). Emails older than 90 days drop off the working sheet.
2. **Decides** where each file goes, using the same rules as the dry run (`analyze()`).
3. **Asks the AI** about files the rules could not place. Each answer is saved in the `AiCache` sheet, so an email is only ever sent to the AI once.
4. **Copies** each file into its folder with the agreed name (`date - what it is - address`), or into `00 - TO REVIEW` if it is unsure. Every copy is logged in the `Filed` sheet.
5. **Learns** from Emi: if she moves a file out of review, or moves a file we filed, the folder it lands in becomes a correction. Trashing a file means "not worth keeping".
6. **Alerts** Emi by email when the review folder holds 10 or more files (at most once a day).

## Safety rules built in

- It only adds copies. It never moves, renames or deletes anything already in Drive, and never changes email.
- Files the AI marks as personal or not Alta business are never copied.
- Nothing is ever filed into `05 - INSPO PHOTOS` or `07 - DESIGN DETAILS`, because those folders are shared outside Alta. Those files go to review instead.
- Unsure files from before go-live are not dumped into review (Script Property `BACKFILL_REVIEW` = `yes` changes that).
- A lock stops two runs from overlapping. Each run stops after 5 minutes and the next run continues.

## Modes and switches

| Function | What it does |
|---|---|
| `testFiler()` | Files the last 14 days into a private folder in admin@'s own Drive (`StepAhead - Filer TEST (private)`). Alta sees nothing. |
| `goLive()` | Switches to the Alta Property shared drive, files from `LIVE_START` (default: 90 days back), and starts the hourly run. |
| `pauseFiler()` | Stops the hourly run. Nothing already filed is touched. |
| `installTrigger()` | Starts the hourly run again. |

## New access needed (one approval)

`appsscript.json` now asks for: Drive (to create folders and copies), send email (for the alert to Emi), and triggers (for the hourly run). Gmail stays read-only. Jacob approves this once when the new code is first run.

## Decisions still open

- How far back to file at go-live. Default is 90 days for files we are confident about; unsure older files are left out of review.
- Folder name for invoices: `09 - INVOICES` (matches the numbered folders). Rename if Emi prefers plain `Invoices`.
