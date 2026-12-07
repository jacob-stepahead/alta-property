# Build plan

**Promise:** live within one week of the Dec 1 kickoff call, followed by three weeks of testing.

Work in this order. Each step lists what "done" means.

## Day 1: access and safety

1. **Log in to the admin account** (password is in the email thread, not here).
   **Done when:** you can see the Admin console and the "Alta Property" shared drive.
2. **Agree on account hygiene.** Ask Emi whether we may create a dedicated `stepahead@` admin user. Note when the shared password should be changed.
3. **Decide how to cover both inboxes:** install twice, or use a service account with domain-wide delegation (see [system design](02-system-design.md#2-the-filer)).
   **Done when:** one approach is chosen and tested by reading one email from each inbox.
4. **Create the AI API account in Alta's name** (OpenAI, Alta's card) and store the key in Script Properties.
   **Done when:** a test call returns an answer.

## Days 1 to 2: Drive

5. **Inventory.** A script lists every file in the shared drive to a sheet. This is our "before" snapshot.
6. **Master project directory.** Build the sheet in 03 Alta Property Resources. Fill the active projects first: 10 S Harbor Dr, 37 E 67th Basement & 1A, 40 Payne Ave. Ask Emi for architect job numbers and contacts.
7. **Standardize folders.** Every project gets the eight subfolders, and 01 DRAWINGS gets Current and Superseded. Fix the known issues at 10 S Harbor Dr:
   - three files still carry the architect's naming
   - the 08-11 Exterior Elevations file exists twice (both 12.1 MB)

## Days 2 to 4: engine

8. **Filer.** Test it by replaying the last 2 to 3 months of email in dry-run mode (log decisions, move nothing), then check every decision by hand.
   **Done when:** most attachments match through the rules alone and the rest land in "To review."
9. **Calendar reader in suggest mode,** plus the "Suggested events" sheet with approve checkboxes.
10. **Morning summary** email at 7:30am ET.

## Days 4 to 6: photos, records, chat

11. **Photo drop:** HEIC conversion, AI description, filing, photo index.
12. **Project records** for active projects, drafted by AI and sent to Emi to review.
13. **ChatGPT Business:** connect Gmail, Calendar and Drive. Ask the 25 CPW flooring question and a question about one record.

## Day 7: handoff

14. **One-page guide for Meaghan and Emi:**
    - how to send photos
    - how to clear "To review"
    - how to approve suggested events
    - how to add a new project
15. **A short screen-share** to walk them through it.

## Weeks 2 to 4: testing and tuning

- Check every filing decision daily for the first week, then spot-check.
- Switch the calendar from suggest to automatic once it's accurate.
- Draft records for completed projects, up to the agreed cap.
- Ask whether worksheets 1, 2 and 7 exist anywhere.
- Before the testing period ends, agree on a maintenance price.
