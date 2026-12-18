# Alta Property: AI Office Assistant

StepAhead (Jacob Rafiy, Filipe Botas) is building an always-on office assistant for Alta Property.

**The client.** Alta Property (altaproperty.com) is a small luxury residential general contractor that also does interior design, working in Manhattan and the Hamptons.

- **Meaghan Egan** is the owner. She is not technical.
- **Emi Girardi** is the project manager, their Google Workspace admin, and our day-to-day contact. She prefers ChatGPT.

## Status as of December 11, 2026

| Date | What happened |
| --- | --- |
| Oct 21 | Intro call with Meaghan |
| Oct 22 to 26 | Emi answered our questions and sent Drive screenshots |
| Oct 28 | Proposal sent: $1,500 fixed, live within one week, three weeks of testing, maintenance extra |
| Nov 5 | Meaghan approved it: "This looks great." She was traveling, so the start moved to early December |
| Dec 1, 12pm ET | Kickoff call with Meaghan |
| Dec 1 | Emi emailed the login for an admin account (admin@altaproperty.com), which covers both Google Workspace and the new ChatGPT Business workspace. **The password is not stored in this repo.** It is in the "Next Steps" email thread |
| Dec 2 | Jacob replied: "We will get to work" |
| Dec 2 to 11 | No further email with Alta. No deposit invoice sent. Nothing built yet |

**Deadline:** the proposal promised the system would go live within one week of the kickoff call, which was **December 8. We have missed it.** The new targets are: core live **Dec 17**, everything live **Dec 22**, testing through mid-January. **Start with [docs/06-action-plan.md](docs/06-action-plan.md).** Dec 13: admin access confirmed, Drive inventoried, and **read-only access to Meaghan's and Emi's mail and calendars is working** (see [docs/08-setup-log.md](docs/08-setup-log.md)), see [docs/07-drive-findings.md](docs/07-drive-findings.md).

**Not recorded anywhere yet (Jacob, please fill in):**
- What was decided on the Dec 1 call
- Whether the 50% deposit was paid
- How many completed projects get records (left blank in the proposal)
- Where their photos live today
- The architect's job number for each active project

## Security first

The admin password was sent by plain email, and it is shared by Workspace and ChatGPT.

- **Never commit it** to this repo or paste it into code. API keys go in Apps Script's Script Properties, not in the code.
- **Once setup is done, ask Emi to change the password and turn on 2-step verification.**
- A cleaner option: Emi creates a dedicated `stepahead@altaproperty.com` admin user we can hand back when the job ends.
- **The proposal says "We never hold your passwords."** Holding their admin password breaks that promise, so the dedicated account is the fix.

**About the proposal copy here:** `sources/proposal/` is our working copy, and it still shows the [NUMBER] and [START DATE] placeholders. Check whether the version emailed on Oct 28 had them filled in.

## Where to start

1. Read [docs/01-context.md](docs/01-context.md): who they are, what they asked for, and every decision so far.
2. Read [docs/02-system-design.md](docs/02-system-design.md): how each piece works and why we chose this setup.
3. Work from [docs/06-action-plan.md](docs/06-action-plan.md): what to do now, who does it, and how long it takes. [docs/03-build-plan.md](docs/03-build-plan.md) has the technical detail.
4. Check [docs/04-risks-and-open-questions.md](docs/04-risks-and-open-questions.md) before promising anything new.

## What's in this repo

| Path | Contents |
| --- | --- |
| `docs/01-context.md` | Client, needs in their own words, timeline of decisions |
| `docs/02-system-design.md` | Architecture, the filer, calendar, photos, project records, the alternatives we rejected |
| `docs/03-build-plan.md` | Week-one tasks in order, with what "done" means for each |
| `docs/04-risks-and-open-questions.md` | Known risks and untested promises |
| `docs/05-pricing.md` | Effort estimate and how the price got to $1,500 |
| `docs/06-action-plan.md` | Current plan: today's tasks, the step-by-step build with owners, time estimate, what Claude can do |
| `docs/08-setup-log.md` | Everything set up inside Alta's Google Workspace (Cloud project, reader account, read-only delegation), who did it, and how to undo each step |
| `docs/09-filer-dry-run.md` | Filer test run: numbers, what went wrong, the fixes, and what's next |
| `docs/10-learning-and-project-list.md` | How the filer learns from Emi's corrections, and the project list and questions for Emi to confirm |
| `docs/11-walkthrough-agenda.md` | Agenda and decisions for the Dec 17 walkthrough with Emi and Meaghan |
| `docs/12-dec-18-call-decisions.md` | Emi's answers from the Dec 18 call, the code changes they caused, and what is left for go-live |
| `docs/13-live-filer.md` | The live filer: what it does each hour, safety rules, test and go-live switches, new access needed |
| `apps-script/` | Exact code installed in the admin account's Apps Script project |
| `docs/07-drive-findings.md` | Dec 13 read-only audit from the admin account: real Drive layout, duplicates, existing directory, and Alta's own ChatGPT setup (Dec 7) |
| `sources/meeting-transcript.md` | Oct 21 intro call, cleaned up with speaker names |
| `sources/meeting-transcript-raw.txt` | The same call, raw export |
| `sources/email-thread.md` | Every email with Alta, Oct 22 to Dec 2 (password removed) |
| `sources/drive-audit.md` | What their Google Drive looks like, file by file |
| `sources/proposal/` | The proposal as a PDF and as text |
| `sources/screenshots/` | Emi's eight Drive screenshots |

The same material also lives in two Claude Docs. Jacob can share them with you:
- [Engagement brief for review](https://claude.ai/artifact/Fm3GGsfKZYRZMHRLGxGpbS)
- [Pre-meeting research](https://claude.ai/code/artifact/d59ffc00-9eb8-4105-8155-8d35b926b6f2). Written before the first call; it focused on contractor pain points that turned out to be the wrong ones.
