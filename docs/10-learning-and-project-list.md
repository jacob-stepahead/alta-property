# Learning from corrections, and the project list for Emi

Jacob chose two accuracy improvements on Dec 14: **learn from Emi's corrections** (item 3) and **have Emi confirm the project list once** (item 4).

## 1. Learning from corrections (`apps-script/Learning.gs`)

**How it works (plain words):** when someone tells the filer "this file actually belongs to X", it remembers three things:
1. **That exact file** always goes to X.
2. **The email thread** goes to X next time.
3. **The sender** goes to X next time, but only after **2 or more corrections that agree**. If someone's corrections point to different jobs (a supplier who works on several jobs), they never become a sender rule. This is shown as "conflict (not used)" in the Learned sheet.

Corrections from a person always beat the automatic rules. Learned rules come before the history guesses (thread history, known contact) and are allowed even for delivery notices, because a person confirmed them.

**Dry run (now):** the Results sheet has two yellow columns: **Q "Correct project"** (a dropdown of projects plus "Not Alta business", "Company paperwork", "Skip") and **R "Correct folder"**. Fill only rows that are wrong, then run `learnFromResults()`. Answers move to the **Corrections** sheet, the **Learned** sheet is rebuilt, and the next `analyze()` applies them.

**At go-live (to build with write access):**
- The filer logs every file it moves (file ID, sender, thread, project, folder).
- A daily check compares each logged file's current folder with where it was put. If Emi moved it, or dragged it out of "To review" into a project, that's recorded as a correction, the same way as above.
- Emi never fills in a sheet. She just moves files in Drive like she does today.

**Tested (Dec 14):** `selfTestLearning()` corrects 2 files from one sender, re-runs the filer, counts what changed, then removes the test.
- **Single-job sender (a compliance service):** 12 emails were unsure. After 2 corrections, the 2 corrected files were fixed and **10 more files were filed on their own.** Learning works.
- **Multi-job supplier (Trade Supply Group), first version:** 2 corrections made **100** of their files follow, which would have been wrong because they deliver to several jobs. **Fixed:** anyone the directory has seen on more than one job never becomes a sender rule. Re-test: the 2 corrected files were fixed and 0 others followed. Their threads and exact files still learn.
- The test was removed afterwards, and Results and the AI suggestions were restored.

## 2. Project list for Emi (`apps-script/ProjectList.gs`)

`buildProjectChecklist()` created **"Alta Property - Project list (please check)"** in the admin account's My Drive: https://docs.google.com/spreadsheets/d/1gAH6PZSyMaJy8xs-vIvbu7CDBxLi-LrlRSWN6VrL9Rg/edit

- **Projects tab:** one row per job, with status, Drive folder, and our guesses from email (other names and job numbers, client, architect, main suppliers). Two yellow columns are for Emi: **"Is this right? (Yes / Fix)"** and **"Corrections or extra names"**. It also lists 6 possible new jobs found in email (44 W 12th St, 164 E 71st St, 167 E 65th St, 24 E 81st St, 1016 Madison Ave, 1 CPW).
- **Questions tab:** 6 short questions:
  1. Are the job statuses right?
  2. Are the possible new jobs real?
  3. Should Meaghan's own house (40 Payne) be filed?
  4. Do supplier orders carry a job name or PO number?
  5. Should the ap@ inbox be included?
  6. Is the insurance and licensing folder OK?

**How the filer uses it.** `analyze()` reads the list every run:
- Guessed names are used **only after Emi marks the row "Yes"**. Anything she types in "Corrections or extra names" is used right away.
- A job she sets to **Active** (for example 44 W 12th) becomes a project.
- **Not a job** turns a project off.
- **Safety filters:**
  - A word that names a different job is never used. For example, the AI guessed "10 S Harbor Drive" as a keyword for 40 Payne, and it was dropped.
  - A word listed for two jobs is never used (e.g. "North Haven").
  - Town names are never used.
  - Words shorter than 4 characters are never used.

**Review pass (Dec 14, Claude):** cleaned the pre-filled guesses before Emi sees them:
- Removed noise from "other names": room names, product names, invoice numbers, town names and Con Ed case numbers. Kept addresses and job numbers.
- Removed a wrong client (an electrician listed as a client) and a cabinet maker listed as a client.
- Removed Alta's own LLC and law or insurance firms listed as "suppliers".
- Added architects from the old Project Directory and the drawing file names.
- Marked uncertain guesses with "?". Left the 10 S Harbor client blank.

This was done with a one-off script that was removed afterwards. No code change.

**Not shared yet.** Per the no-contact rule, the list stays in the admin account until we email Emi. It's written to be sent as is.

## Note
In Apps Script the file is named `LearningLearning.gs` (a typo when creating it). The browser pane wouldn't rename it. Contents are identical to `apps-script/Learning.gs`, so rename it by hand when convenient.
