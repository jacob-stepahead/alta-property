# Walkthrough call: Alta Property (Thu Dec 17, 30 min)

**With:** Emi Girardi, Meaghan Egan. **Goal:** show what the filer does, confirm the decisions below, and agree on a go-live date. Nothing is switched on during this call.

## 1. What we built (5 min)
- **The filer.** It reads email attachments in Meaghan's and Emi's inboxes (and ap@ once approved) and decides the project, the folder and a clean file name (`MM-DD-YYYY - Description - Address`). Anything it isn't sure about goes to a short review list.
- **Tested on the last 90 days of real email, read-only.** Nothing moved. Show the test numbers (see Results, below).
- **It learns.** When Emi moves a file it put in the wrong place, it remembers that email thread, and the sender once two corrections agree. It never learns a sender who works on several jobs (lumber yards, plumbers), because that would misfile other jobs.
- **Project list:** thanks for filling it in. Her answers are already loaded.

## 2. Decisions we need (15 min)
1. **25 CPW 20G** had no folder. File its documents in the existing 25 CPW folder, or create "25 CPW - 20G"?
2. **New folders:** OK to create `01 - Active Projects / 44 W 12th St` and `02 - Completed Projects / 24 E 81st St`, with the standard subfolders (01 Drawings ... 08 Documents)?
3. **Insurance:** what to call the subfolder under `03 - Alta Property Resources / Licensing & Compliance`? (e.g. "Insurance & COIs")
4. **ap@altaproperty.com:** OK for the filer to read it? That's where supplier invoices go.
5. **Unsure files:** a "To review" folder in Drive, a Gmail label, or both? Plus a daily list in the morning summary.
6. **Naming:** happy with `MM-DD-YYYY - Description - Address`? Should invoices and receipts be filed at all, or only drawings, schedules, photos and documents?
7. **Supplier invoices:** Emi said invoices show the job address (e.g. "37 EAST 67"). We'll have the filer read inside supplier PDFs to find it. Any supplier that uses a PO number instead?
8. **Personal mail:** the filer skips anything it sees as personal. Anything else it should never touch?

## 3. Go-live plan (5 min)
- **Next few days (StepAhead):**
  - Turn on real filing, with the daily automatic run and the review list.
  - Have the filer read supplier PDFs.
  - Learn from Emi's moves in Drive.
- **Go-live:** target [date]. The first week is "suggest mode" for anything uncertain. Emi checks the review list daily, and it gets more automatic as it learns.
- **After that:** the calendar reader (site visits, inspections, deliveries) and the 7:30 am morning summary, both suggest-only at first.
- **Access:**
  - We'll ask Emi to approve write access in the Google admin console. It takes 2 minutes, and we'll walk her through it.
  - Afterwards: change the admin password and give StepAhead its own admin login.

## 4. ChatGPT (5 min, if time)
Each person connects Gmail, Calendar and Drive in ChatGPT Business. We can do it live or send a 1-page guide.

## Results to show
See "Test results Dec 17" in `docs/09-filer-dry-run.md`.
