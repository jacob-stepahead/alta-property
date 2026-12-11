# Action plan (written December 11, 2026)

## Where we stand

- **Approved, not started.** Meaghan approved the proposal on Nov 5. The kickoff call was Dec 1, and Emi sent the admin login (Google Workspace and ChatGPT Business) that day.
- **Late.** Nothing has been built yet. The proposal promised "up and running within one week of the setup call," which means **Dec 8. We are three days past that.** Alta hasn't chased us, but we should reset expectations today.
- **No invoice sent.** No email shows a deposit invoice, so the 50% ($750) hasn't been requested.
- **Unknown.** No notes from the Dec 1 call exist anywhere. Jacob: add what was agreed to the README.

## Today (Friday Dec 11)

1. **Email Emi** (draft below) with three things:
   - a short status update and a new go-live date
   - the $750 deposit invoice
   - four quick questions
2. **Add Filipe to this repo:** Settings → Collaborators.
3. **Split the work:**
   - **Jacob:** client and access. Admin console, approvals, the API account, emails.
   - **Filipe:** the build in this repo, with Claude Code.

### Draft email to Emi

> Subject: Alta setup: this week's update
>
> Hi Emi,
>
> Thank you for sending the login details. Here is where we are and what comes next.
>
> We are setting up the filing, calendar and morning summary now, and plan to have them running by Thursday, December 17. Photos and project records follow the week of December 21, then we test with you into January.
>
> Four quick questions when you have a moment:
> 1. For each active project, does the architect use a job number? For example, 10 S Harbor Dr drawings arrive labeled "2604."
> 2. Where do your project photos live today: phone camera roll, iCloud, or somewhere else?
> 3. How many completed projects would you like included in the project records?
> 4. Could you create a separate login for us, such as stepahead@altaproperty.com, with admin access? That way you can change the shared admin password and remove our access whenever you like.
>
> I have also attached the invoice for the first half of the project ($750).
>
> Best,
> Jacob

## The build, step by step

Claude writes nearly all the code. Two kinds of steps need a person: anything that requires signing in to Alta's accounts or clicking "Allow," and the judgment calls only the client can make.

| # | Step | Who does it | Hands-on time |
| --- | --- | --- | --- |
| 1 | Sign in to Alta's admin account; create the `stepahead@` admin user (or keep the shared login until Emi does) | Jacob | 20 min |
| 2 | Create the OpenAI API account in Alta's name, add a card, set a $20 monthly limit, make a key | Jacob (or Emi, with her card) | 15 min |
| 3 | Cover both inboxes: a Google Cloud project and a service account with domain-wide delegation, approved in the admin console | Claude writes the exact steps; Jacob clicks through | 45 min |
| 4 | Write the engine in Apps Script: filer, calendar reader (suggest mode), morning summary, shared log, dry-run switch | **Claude Code** | Claude: a few hours. Filipe: about 2 hours reviewing |
| 5 | Inventory the Drive and build the master project directory sheet | **Claude** writes the script; Filipe runs it; Emi fills in the job numbers | 1 hour, plus Emi's reply |
| 6 | Standardize the folders: eight subfolders everywhere, Current and Superseded drawings, fix the duplicate and the architect-named files | **Claude** writes the script; Filipe runs it in dry-run first, then live | 1 hour |
| 7 | Replay the last 2 to 3 months of email through the filer in dry run, check every decision, adjust the rules | Claude proposes fixes; **a person checks the decisions** | 3 to 4 hours |
| 8 | Switch on filing, the calendar in suggest mode, and the 7:30am summary | Filipe | 30 min |
| 9 | Photo drop: plus-address email, HEIC conversion, AI captions, photo index | **Claude Code** | Filipe: 1 to 2 hours testing |
| 10 | Project records for active projects: AI drafts from the worksheets and drawings, Emi reviews | **Claude** drafts; **Emi** checks the facts | 2 to 3 hours for us |
| 11 | Connect ChatGPT Business to Gmail, Calendar and Drive; test "What flooring did we use at 25 CPW?" | Jacob, on a 20-minute call with Emi | 30 min |
| 12 | One-page guide and a 20-minute walkthrough with Meaghan and Emi | **Claude** writes the guide; Jacob presents | 1 hour |
| 13 | Testing weeks: daily check of the "To review" folder and calendar suggestions, then switch the calendar to automatic; records for completed projects | Filipe, 15 to 20 min a day; Claude drafts records | About 5 hours over 3 weeks |

## Time estimate

- **Hands-on time for us:** about 20 to 25 hours across both founders, from now through the end of testing. Claude writes the code, scripts, records and guide.
- **Calendar time:**
  - **Core live** (filing, calendar suggestions, morning summary): 4 working days after the API key and inbox access are sorted. **Target: Thursday Dec 17.**
  - **Everything live** (photos, active-project records, ChatGPT connected): **Tuesday Dec 22.**
  - **Testing:** three weeks, with the holidays in between, ending around **mid-January**.
- **What could slow us down:**
  - Emi's replies (job numbers, photos, reviewing records), especially over the holidays
  - Google's admin approvals for domain-wide delegation
  - HEIC photo conversion inside Apps Script, which may need a small outside helper

## How much Claude can do

**Claude can do (about 80% of the work):**
- All the code: filer, calendar reader, morning summary, photos, record drafting, Drive scripts, tests and the dry-run mode
- The step-by-step setup instructions for every admin-console screen
- Drafting each project record from the worksheets and drawings
- Checking dry-run results and proposing rule fixes
- The client guide, status emails and invoice text
- With the built-in browser on Jacob's computer, clicking through admin screens while Jacob watches. Jacob types the passwords himself; Claude never sees them.

**A person must do:**
- Sign in to Alta's accounts and approve each "Allow" screen and 2-step code
- Put a card on the OpenAI API account
- Decide anything that shapes the client relationship: dates, scope, price, what to tell Meaghan
- Confirm that filing decisions and record facts are right. Mistakes here cost trust, so a person signs off.
- Run the walkthrough call with the client
