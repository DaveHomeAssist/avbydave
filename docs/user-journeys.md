# User journeys

What five kinds of visitor try to do on avbydave.com, whether each journey works
today, and which automated check proves it.

**The five people are simulated.** They are informed judgments written for an audit,
not interviews, survey answers or usage data. Do not quote them as research.

## Evidence used here

| Evidence | Date | Revision | What it is |
| --- | --- | --- | --- |
| Audit | 2026-12-24 | [`2d6820a`](https://github.com/DaveHomeAssist/avbydave/commit/2d6820a360e3054bdc1126506938da114c36f7e5) | The original walk through all 24 journeys. Historical: it does not change. |
| Current status | 2026-12-28 | [`2cdec01`](https://github.com/DaveHomeAssist/avbydave/commit/2cdec01f48319e9e9b658211866b071c2a599fd0) | What works now, from the three sources below. |

Current status rests on:

1. [Deploy Pages run 52360134227](https://github.com/DaveHomeAssist/avbydave/actions/runs/52360134227),
   where all 10 jobs passed at `2cdec01`.
2. A hand check on December 28 of a local copy of that code, in Chromium with an
   emulated phone. It covered journeys 2, 4, 8, 9, 12, 15, 16, 20, 22 and 23, plus the
   live addresses for 11 and 24.
3. For anything else, the audit result, where the code behind the journey has not
   changed since `2d6820a`.

Updates since that recheck, each proven by its own check:

- Journeys 14 and 20, December 28, [`ac1ce61`](https://github.com/DaveHomeAssist/avbydave/commit/ac1ce613a6c6f7f7e76a7a26d26e365daae10226): plain word search (Q-023).
- Journey 16, December 29, [`37a22e5`](https://github.com/DaveHomeAssist/avbydave/commit/37a22e58a19854c34ebbac47183be88880099573): edit, remove and dates in Front Office (Q-024).
- Journey 15, December 29, [`c3903e4`](https://github.com/DaveHomeAssist/avbydave/commit/c3903e41a636a4d301c127eded43fbb503cf380a): crew call sheet and calendar file (Q-025).
- Journeys 4 and 8, December 29, [`1689645`](https://github.com/DaveHomeAssist/avbydave/commit/1689645e1d96f363e001953582fd00757d94ef39): a clean print for every department and a one page Cue Sheet (Q-026).
- Journey 14, January 1, [`d2ba217`](https://github.com/DaveHomeAssist/avbydave/commit/d2ba217): the tech rider reads the stage plot saved in this browser (Q-048).
- Journeys 12 and 22, January 1: a browser check for each, and a fix. Cue Sheet, Teleprompter, Show Timer, StagePlotter and Equipment Lab used to work offline only after a visit to the console, the Console Spec Guide, Throwline or the LED calculator. Each now saves itself on its own first visit (Q-049).
- Journey 9, January 2: the scroll is measured against the speed shown, with pause, resume and restart (Q-050).

Status: 🟩 completes, 🟨 partial or unproven, 🟥 not possible.

| | 🟩 | 🟨 | 🟥 |
| --- | --- | --- | --- |
| Audit, December 24 | 10 | 11 | 3 |
| Current, January 1 | 21 | 2 | 1 |

Journeys 3, 4, 8, 10, 14, 15, 16, 17, 18, 20 and 23 moved to 🟩. Nothing moved down.

## The five people (simulated)

| | Person | Works in | Device | Comes for |
| --- | --- | --- | --- | --- |
| A | Freelance video tech, late 20s | Corporate events | Laptop and phone | Planning and running several client shows at once |
| B | Volunteer lead, 60s, retired teacher | House of worship | iPad | Getting through a service without AV vocabulary |
| C | Drama teacher and stage manager, 40s | School and community theatre | Chromebook | Cues, script and a crew of students |
| D | Event planner, 30s | Corporate marketing | Phone, then laptop | Hiring someone, or handing over a clear brief |
| E | Operations manager, 50s | Rental shop and venue | Desktop | Gear, crew, power and jobs across a team |

## The 24 journeys

"Was" is the audit result. "Now" is the current status.

| # | Who | Actions | Expected outcome | Was | Now | What happens now |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | B, C | Home, Console tab, pick a gig type, start its checklist | A checklist to print and follow | 🟩 | 🟩 | Works, including added phases and the printable page |
| 2 | A, B | Load a gig sample, then open Audio or Video | The whole show is filled in | 🟨 | 🟨 | A gig sample still fills only Show Ops. The separate example show (journey 3) fills Show Ops, Audio and Video |
| 3 | All | Try a demo from an empty console | A working example in place | 🟨 | 🟩 | **Load example show** fills three departments without leaving `/av/` (Q-022) |
| 4 | A, E | Build a video plan, save, reopen, print | A clean document | 🟨 | 🟩 | Saves and reopens. Print in the header opens a plain sheet with no app controls |
| 5 | A | Plan a projector in Throwline, then deliver it | A job sheet or file for the crew | 🟩 | 🟩 | Job sheet, handoff page, CSV and model files are produced |
| 6 | A | Size an LED wall, send it to Video | The wall appears in the video plan | 🟩 | 🟩 | Works through Import LED wall in Displays |
| 7 | C, A | Write cues, import to Show Control, log each Go | A saved run log | 🟩 | 🟩 | Works. The import is a reviewed copy, not a live link |
| 8 | C | Print the cue sheet | One or two pages | 🟨 | 🟩 | 8 cues print on one landscape page. It was 12 pages in the audit |
| 9 | B, C | Read a script on the Teleprompter | Smooth scrolling text | 🟩 | 🟩 | Scrolls on an emulated phone |
| 10 | C | Control the Teleprompter from a second window | Remote control with a clear reader | 🟨 | 🟩 | Works, and the false "changed in another tab" banner is gone (Q-020) |
| 11 | B, C | Control the Teleprompter from a phone | Pair, then drive the reader | 🟥 | 🟥 | Still not possible: no relay is deployed. The page no longer offers it (Q-021) |
| 12 | B, C | Run a countdown and stage view | A readable clock with warnings | 🟩 | 🟩 | The countdown, its warning, final seconds and overrun, and stage view all work on a desktop and a phone size |
| 13 | A, D | Generate advance questions, make them a job | The job opens in Front Office | 🟩 | 🟩 | Works through a file download and import |
| 14 | A, E | Build a tech rider from audio, stage plot and needs | A printable rider | 🟨 | 🟩 | The one page rider works and search finds it. One button brings in the stage plot saved in this browser |
| 15 | E, C | Add crew and print a call sheet | Times, roles and contacts on one page | 🟨 | 🟩 | Crew have a role, call time, release time and contact. The call sheet prints them under the show name, and an `.ics` file downloads |
| 16 | E | Add a client, venue and job, keep them current | Records that can be corrected | 🟨 | 🟩 | Clients, venues and jobs can be edited and removed, and jobs have a show date. Removing names the linked jobs or plans first |
| 17 | A, E | Keep two shows in one browser | Switch between them | 🟥 | 🟩 | Named shows can be created, duplicated, renamed and switched (Q-019) |
| 18 | A, E | Export the show, restore on another device | The whole show in one file | 🟥 | 🟩 | One file restores every department, or changes nothing if it fails (Q-018, Q-040) |
| 19 | E | Build a pull and pack list | Items tracked to loaded | 🟩 | 🟩 | Works |
| 20 | B, C, D | Search in plain words | The right tool or article | 🟨 | 🟩 | All 11 phrases listed in Q-023 reach a relevant page. Where no tool exists, as with "invoice", the result says so. Other everyday words may still find nothing |
| 21 | B, C | Learn a concept or look up equipment | A clear answer | 🟩 | 🟩 | 15 articles and 46 equipment entries are listed in search |
| 22 | A, B | Load a tool, then lose the internet | It still opens | 🟩 | 🟩 | Cue Sheet, Teleprompter, Show Timer, StagePlotter, Equipment Lab and the Console Spec Guide reopen after one visit, and Learn is saved with them. Opening only a Learn article does not save it, so a reader is not sent the whole set, about 15 MB. A browser set to save data is skipped too |
| 23 | D | Decide on Dave and send a brief | Proof of work, then a simple form | 🟨 | 🟩 | Contact has a short brief form that opens the visitor's email app or copies the text, beside links to production experience, a rehearsal review, a projection study and Field Notes (Q-027) |
| 24 | A, B | Buy the $12 Field Kit | Payment, then the files | 🟨 | 🟨 | The page and payment link open. No purchase has been made, so payment and delivery are unproven |

## The check that proves each journey

"Full" means the check covers the expected outcome. "Part" names what is missing.
"None" means no automated check covers it. Every check listed runs on each push to
`main` unless noted. Not every one runs on pull requests: see [CI checks](ci-checks.md).

| # | Proof | Automated check | Not covered by it |
| --- | --- | --- | --- |
| 1 | Full | `scripts/av_gig_templates.test.mjs` | |
| 2 | None | none | `scripts/av_gig_templates.test.mjs` proves only the Show Ops half |
| 3 | Full | `npm run test:av-example-show-browser` | |
| 4 | Full | `npm run test:av-video-browser` and `npm run test:av-print-browser` | |
| 5 | Full | `npm run test:throwline-browser` | |
| 6 | Part | `npm run test:av-planner-imports-browser` | The wall is seeded as saved data, not typed into the calculator |
| 7 | Part | `scripts/probe_show_control_console.mjs`, through `npm run test:av-retained-browser` | Cues are seeded, not typed in Cue Sheet, and it runs on the retained standalone build |
| 8 | Full | `npm run test:av-print-browser` | Letter and A4 in Chromium. Not checked on a physical printer |
| 9 | Full | `npm run test:av-simple-tools-browser` and `npm run probe:teleprompter-remote` | Chromium. Speed measured against the number shown, not on a physical screen |
| 10 | Full | `npm run probe:teleprompter-remote` | |
| 11 | None | none | `npm run probe:teleprompter-remote` proves the offer is hidden, and that pairing works against a local test relay |
| 12 | Full | `npm run test:av-simple-tools-browser` | Chromium. Not read from across a room |
| 13 | Full | `scripts/av_gig_templates.test.mjs` | |
| 14 | Full | `scripts/av_tech_rider.test.mjs` and `scripts/av_search_share.test.mjs` | |
| 15 | Full | `scripts/probe_show_ops_console.mjs`, through `npm run test:av-retained-browser`, and `show-ops/callsheet.test.mjs` | Crew call details, the printed sheet, the calendar file and older files. Not checked in a real calendar app |
| 16 | Full | `scripts/probe_front_office_console.mjs`, through `npm run test:av-retained-browser`, and `front-office/model.test.mjs` | Adding, editing, dating, removing with its warnings, and files without dates |
| 17 | Full | `npm run test:av-named-shows-browser` | |
| 18 | Full | `npm run test:av-whole-show-browser` and `apps/av-suite/src/showRestore.test.ts` | |
| 19 | Part | `scripts/probe_the_shop_console.mjs`, through `npm run test:av-retained-browser` | Items are seeded, and moving one to loaded is not exercised |
| 20 | Part | `scripts/av_search_share.test.mjs` | Holds the 11 phrases, not every everyday word |
| 21 | Full | `npm run test:learn-browser` and `npm run test:equipment-lab-browser` | |
| 22 | Full | `npm run test:av-simple-tools-browser`, `npm run test:av-workspace` and `scripts/av_show_site.test.mjs` | Chromium with the server stopped. Not checked on a physical phone |
| 23 | Full | `npm run test:av-home-browser` | The form and links. Not checked: an email arriving |
| 24 | None | none | `scripts/field_kit_launch.test.mjs` guards the link and page rules. `npm run smoke:field-kit-checkout` is run by hand and never buys |

Seventeen journeys have full proof, four have part and three have none.

## Limits

- Not tried: Safari on these journeys, physical phones or tablets, screen readers,
  real users, a real purchase, or a deployed phone relay.
- The current status describes `2cdec01` plus the updates listed at the top. Later commits can change it.

## Keeping this current

- When a task changes a journey, update its "Now" cell, its check and the counts in the
  same change, and set the new date and revision. Leave "Was" alone.
- Turn a journey 🟩 only when its whole expected outcome works, not when its task closes.
- Task status lives in [`QUEUE.md`](../QUEUE.md), not here.
