# Drive and admin findings (Dec 13)

Read-only look from the admin@altaproperty.com account. Nothing in Alta's Drive was changed.

## Workspace
- 5 users: meaghan@, emi@, ap@ (accounts payable), admin@, mobolaji@ (Mobolaji Aturu, role unknown).
- One shared drive, "Alta Property" (ID `0AC4zcWWir-LaUk9PVA`, about 1 GB). admin@ is already a Manager, so no permission change was needed.

## Build workspace (private to admin@)
- Apps Script project "StepAhead - Alta build (private)": https://script.google.com/u/2/home/projects/1AMxVsMoV3L3dJbRvntJRZ9QfWb-DCT_mFkVXo4KBaKp-KaQZHc6Kx7bi/edit
- Inventory sheet "StepAhead - Alta Drive inventory (private)", 462 rows: https://docs.google.com/spreadsheets/d/1yeywgcNuFKJTduOroFWqY6G4APpo9oMJqe6eUSRnGDM/edit
- Scopes granted so far: Drive (read) and Sheets (create), on the admin account only.

## Drive layout (actual, not the SOP)
```
01 - Active Projects/   40 Payne Ave, 10 S Harbor Dr, 37 E 67th - Basement & 1A
02 - Completed Projects/ 333 CPW, 37 E 67th St - 5AB/6AB, 258 Riverside Drive, 515 Park Ave,
                         180 E 75th St, 59 E 64th St, 25 CPW, 48 1/2 East 7th St, 72 Georgica Close
03 - Alta Property Resources/
```
Each project uses `01 - DRAWINGS, 02 - SCHEDULES, 03 - PROGRESS PHOTOS, 04 - FINAL PHOTOS`. Some projects also have `05 - INSPO PHOTOS`, `06 - RENDERINGS`, `07 - DESIGN DETAILS` and `08 - DOCUMENTS`.

The "Digital File Structure.pdf" SOP (Sep 2025) describes a different, bigger structure that was never adopted. Ignore it; the filer targets the real layout above.

## What this means for the filer
- **Naming convention is real and mostly followed:** `MM-DD-YYYY - Description - Address`. There are a few outliers to clean up in the preview: architect-style names (`2026.09.16 2604 Roof Plan.pdf`), `.pdf` suffixes, 2-digit years (`11-21-25`), and "Lane" vs "Ave" for 40 Payne.
- **Duplicates exist.** Examples: 10 S Harbor exterior elevations twice (12 MB each), 37 E 67th structural plans twice, 25 CPW cabinet drawings twice, and `IMG_4360 2.HEIC`. The filer's de-dupe check is worth building.
- **Architect job numbers seen:** 2604 (10 S Harbor), P2025-128 and M01281081 (37 E 67th).
- **Photos:** progress photos are nearly empty. Only 1 file (10 S Harbor) is in 03 - PROGRESS PHOTOS across active jobs, so the photo drop fills a real gap. Lots of HEIC files, so HEIC handling matters.
- **Schedules:** appliance schedules are Google Sheets, edited Dec 8 to 11. They are actively used.
- **Odd file:** "Happy Thanksgiving" Google Doc sitting in 37 E 67th 5AB/6AB final photos.

## Existing records we can reuse
- **Project Directory** (Google Sheet, May 2025): address, trade/role, company, contact. 16 rows, stale. It is missing 10 S Harbor and has no emails or phones. Use it as the seed for the master directory, then fill from email.
- **00 0105 Project Directory.docx** (Jun 2026): not yet read.
- **Project Inspections** sheet (May 2025): only 4 rows, abandoned. The calendar reader should replace it.
- **Daily Worker Log** sheet (Aug 2025): not yet read.

## Big finding: Alta started setting up ChatGPT on their own (Dec 7)
Folder `03 - Alta Property Resources / Chat GPT Onboarding`, created Dec 7, holds:
- "Chat GPT Instructions" (Google Doc): a 5-phase plan written with ChatGPT. It covers a master doc, Projects in ChatGPT Business, uploading real documents, "technical education" from completed townhouse drawings, and test-and-correct. It includes long prompts for teaching ChatGPT to read drawings: outlet counts, recessed lights, takeoffs.
- Four Word manuals dated Dec 7, 2026, V1.0: 01 Master Company Profile, 02 AI Operating Instructions, 03 Construction & Technical Knowledge Manual, 04 AI Education & Knowledge Development Program.

Facts from manual 01:
- Legal name MEG II Design LLC dba Alta Property; President Meaghan Egan.
- It references a separate "Girardi Design", to be kept out of the workspace. That is likely Emi's own practice.

**Why it matters:**
1. They did this five days after kickoff, during the week we promised go-live and missed it. They are moving without us.
2. Their real priority is **reading drawings** (outlet heights, counts, takeoffs), which matches Meaghan's outlet-height example from the intro call. Our plan treats this as "Project records." It should move up.
3. These manuals overlap our chat-window layer. We should use them, not compete. Plan: put them, plus our project records and directory, into the ChatGPT Project's knowledge at go-live.
