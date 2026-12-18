# Dec 18 call with Emi: decisions

Jacob ran the call (10am Fri Dec 18). Answers to the 11 questions, and what changed in the code.

| # | Question | Answer | What we did |
|---|---|---|---|
| 1 | 25 CPW 20G folder | Two separate jobs. 20H is the real project with the existing "25 CPW" folder. 20G was a small closet job; little or no new mail expected. Keep them separate. | `Filer.gs`: 20G no longer files into the 25 CPW folder. It gets its own folder `02 - Completed Projects / 25 CPW - 20G` (created at go-live). |
| 2 | Create folders for 44 W 12th and 24 E 81st | Create the 44 W 12th folder. 24 E 81st is **not a project**. | 44 W 12th set to Active (folder created at go-live under `01 - Active Projects`). 24 E 81st set to "Not a job", so its mail is skipped. `FINAL_STATUS` makes these win over the project list sheet. |
| 3 | Insurance subfolder | One subfolder called `Insurance`. | Insurance paperwork now goes to `03 - Alta Property Resources / Licensing & Compliance / Insurance`. Licenses, W-9s and other paperwork stay in `Licensing & Compliance`. |
| 4 | File invoices? | Yes, into an Invoices subfolder in each project. | Invoices go to `09 - INVOICES` inside the project (numbered to match the existing 01-08 subfolders). Invoices with no project now go to review instead of being skipped. |
| 5 | Naming: date - type - address | Confirmed. | No change. |
| 6 | Suppliers that use only a PO number | Emi doesn't know the full list. Some put the job address plus a PO, some only a PO. | PO-only invoices go to review. Emi knows the job when she sees the file; the filer learns from her answer. |
| 7 | OK to read ap@ | Yes. | No change (already in `USERS`). |
| 8 | Anything off limits | Nothing. | No change. Our own rule stays: never move files out of the externally shared folders (05 INSPO / 07 DESIGN DETAILS). |
| 9 | Review folder or Gmail label | A review folder in Drive. Emi will check it. Jacob offered an email alert when the folder piles up; she agreed. | To build: review folder, and an email to Emi when it holds more than a set number of files. |
| 10 | Go-live date | Early next week. Emi is fine with it; someone just needs to approve access. | Building now (`Live.gs`, see `13-live-filer.md`). |
| 11 | ChatGPT setup | We have the organization (admin) login, not the personal accounts. | We set up and check the organization account. Each person connects their own Gmail, Calendar and Drive; we tell them how. |
| - | Renderings | Discuss the first week of January. | Parked until January. |

## Still to build for go-live

1. Write access (Drive write, Gmail label) and the admin approval (about 2 minutes with the admin login).
2. Create folders: `44 W 12th St` (Active), `25 CPW - 20G` (Completed), `Insurance`, `09 - INVOICES` per project as needed, and the review folder.
3. Live filing: copy each attachment into its folder with the agreed name.
4. Daily trigger.
5. Review folder plus the email alert to Emi.
6. Learn from Emi's moves: when she moves a file out of the review folder, record the answer so similar files file themselves next time.
7. AI reads inside unsure PDFs and images before sending them to review.
8. ChatGPT Business: connect Drive, Calendar and email per person; move over Emi's existing prompts.
9. Calendar reader and morning summary.
