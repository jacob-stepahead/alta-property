# System design

## The big picture

There are two separate layers.

1. **The engine.** Small automations (Google Apps Script) that live inside Alta's own Google account and run on a timer around the clock. They do the filing, the calendar, the photos and the morning summary. The engine does not run through ChatGPT.
2. **The chat window.** ChatGPT Business, connected to their Gmail, Calendar and Drive. Meaghan and Emi use it to ask questions.

**Where AI is used.** The engine calls an AI model through an API for three narrow jobs:

- the filer, only when its rules can't decide
- reading emails for appointments
- describing photos

The API account and key belong to Alta. Since they chose ChatGPT, the default is OpenAI, but this choice is independent of the chat app. The key lives in Script Properties, never in the code. At their email volume the cost is a few dollars a month.

```
Both inboxes ──► Filer ─────────────► Project folders + Gmail labels
             └─► Calendar reader ───► Shared calendar (suggest mode first)
Photo drop ────► Photo describer ───► Photo library + photo index
(timer) ───────► Morning summary ───► Their inboxes at 7:30am ET

ChatGPT Business ── reads Gmail, Calendar, Drive ──► answers questions
```

## 1. Organized Drive

- Every project, active and completed, uses the same eight subfolders:
  01 DRAWINGS, 02 SCHEDULES, 03 PROGRESS PHOTOS, 04 FINAL PHOTOS, 05 INSPO PHOTOS, 06 RENDERINGS, 07 DESIGN DETAILS, 08 DOCUMENTS.
- 01 DRAWINGS gets two subfolders, **Current** and **Superseded**, so the latest set is always obvious.
- **One master project directory** (a Google Sheet in 03 Alta Property Resources) replaces the two competing directories there now. Columns: project, status, folder link, address, nicknames, client, architect, designer, architect job number, known contact emails.
- **This sheet is their control panel.** Adding a new project is one row, and the filer reads it every run.

## 2. The filer

Every 10 minutes, for each new email with attachments in either inbox:

1. **Skip what isn't a real file:** signature logos, tiny images, calendar invites.
2. **Match it to a project.** Try each step in order and stop at the first hit:
   1. **Words.** The subject, body or file name contains something from the directory: an address, a nickname ("25 CPW"), a client name, or an architect job number ("2604" means 10 S Harbor Dr).
   2. **Thread.** Earlier emails in the same thread were already filed to a project.
   3. **Sender.** The sender is a known contact for exactly one project.
   4. **AI.** Only when the first three fail. The AI gets the subject, sender, first lines, file names and the project list, and answers with a project name or "unsure."
   5. **Review.** If the AI is still unsure, the file goes to a "To review" folder and appears in the morning summary.
3. **Pick the subfolder** from the file type and name: drawings, schedules, documents or photos.
4. **Skip duplicates.** If the same attachment was already saved, including from the other inbox, don't save it again. One shared log sheet makes this work.
5. **Save, rename and record.** Use Alta's naming (`MM-DD-YYYY - Drawing Type - Address`), add a Gmail label for the project, and write a row to the log.

**New senders.** Nobody has to maintain a list. A new sender usually still matches on the project name or the thread. If not, the file waits in "To review." Emi picks the project once, and that sender is added to the project's contacts, so the next email files itself.

**Two inboxes.** An Apps Script normally runs as the person who installed it. With the admin account there are two ways to cover both inboxes:
- **(a)** Install the script separately in Meaghan's and Emi's accounts. This needs each person to sign in once.
- **(b)** Set up a Google Cloud service account with domain-wide delegation, so one script reads both inboxes. The admin console allows this. It is cleaner, but the permission is powerful, so scope it to Gmail, Drive and Calendar only.

Decide which before building. Option (b) is better if we can do it ourselves with the admin login.

**Never move files out of 05 INSPO PHOTOS or 07 DESIGN DETAILS.** They are shared with people outside Alta, and moving a file changes who can see it.

## 3. Calendar and morning summary

1. For each new email, the script asks the AI one question: does this set, change or cancel a site visit, client meeting, subcontractor meeting, inspection, delivery or travel date? If yes, the AI returns the date, time, time zone, place, people and project.
2. **Week one runs in suggest mode.** Proposed events go to a "Suggested events" sheet with an approve checkbox, and approved events get written to the shared calendar. Once it proves accurate, switch to automatic.
3. Before adding anything, check for an existing event from the same email thread. A rescheduled meeting should move, not duplicate.
4. **Watch time zones.** They work with architects in Milan.
5. **The morning summary** is an email at 7:30am ET covering today and tomorrow, conflicts (overlaps and city-to-Hamptons travel), files waiting in "To review," and emails still waiting on a reply.

**Privacy note:** this step sends email text to the AI API. OpenAI doesn't train on API data by default, but the text is still processed. Tell the client plainly. A simple keyword pre-filter (meeting, visit, inspection, delivery, flight, Tuesday...) cuts down how much email gets sent.

## 4. Photo library

- **The photo drop.** They email photos to a plus address such as `emi+photos@altaproperty.com`, or upload them to a "Photo inbox" folder from the Drive app.
- **What the script does with each photo:**
  1. Convert iPhone HEIC files to JPEG.
  2. Take the project from the email subject line, or ask about it in the morning summary.
  3. Have the AI write a one-line description.
  4. Rename the photo and file it in the right project folder.
  5. Add a row to the photo index sheet.
- **Label inspiration photos as inspiration,** so nobody presents someone else's work as Alta's.
- **To test:** whether HEIC converts cleanly inside Apps Script. If not, use a small outside function for the conversion.

## 5. Project records

The AI drafts one page per project (a Google Doc in the project folder) from:

- **the Selection and Specification Worksheets:** appliances, doors and hardware, fireplace, flooring, paint, plumbing and lighting
- **the drawings:** outlet heights and other electrical details live only in the drawing notes

Emi checks each record before it goes live. Start with the active projects. Completed projects come during the testing weeks, up to the number agreed (left blank in the proposal).

## 6. The chat window

**ChatGPT Business** connects to Gmail, Calendar and Drive, with Emi approving the connection as admin.

- **Test question:** "What flooring did we use at 25 CPW?" The answer is in the Flooring worksheet.
- **Check that it can see inside the shared drive,** not just personal "My Drive" folders.
- **It searches; it doesn't remember.** Each question triggers a fresh search. It works best on text, which is why the project records and photo descriptions matter.

## Why this setup

| Option | Verdict |
| --- | --- |
| **Chosen:** automations in their Google account, plus an AI API, plus ChatGPT | Always on, nothing to host, cheap, Alta owns it, easy to inspect and fix |
| ChatGPT Dots | Requires a $100+ a month plan per person, with no date for Plus. Doesn't know their rules |
| Claude Duet | Open to US Pro, Max and Ultra since Nov 13, but not on Team or Enterprise. Research preview; background checks use up plan limits; they prefer ChatGPT. Optional for Meaghan personally |
| Meta Muse | Consumer product; hardest sell given the privacy worries |
| Zapier, Make, n8n | They already gave up on Zapier. Per-task pricing, and project matching still needs custom logic |
| Gemini in Workspace | Already visible in their Drive and can answer questions there. Worth checking whether its Workspace automations could replace the calendar piece |
| Our own server (e.g. Cloudflare) | More flexible, but adds hosting and Google sign-in management. Use it only if HEIC conversion needs it |
