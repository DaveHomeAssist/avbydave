# All issues panel

One list of every open problem across the console (reconciliation D, 2026-12-20).

## Design

A derived index, not a second store. Each application keeps flagging problems on its
own rows in its own words. It also exposes a pure mapper from its saved document to
a list of issues (`apps/<application>/src/issues.ts`, registered as `issues` on its
`PackDef`). The shell reads the saved documents, runs the mappers and shows the
result in the **All issues** panel (`suite:issues`, under Show Ops in Add panel).
The panel writes nothing. An issue is fixed on its source row.

| Application | What counts | Opens |
|---|---|---|
| Video | Route, display, shot or cue with status `issue` | Patch, Displays & Projection, Cameras, Playback |
| Audio | Channel with input `problem`, patch `issue` or line check `issue`; speaker zone `issue` | Inputs, Patch, Line check, Speakers |
| Lighting | Fixture with status `issue` | Fixtures |
| Infrastructure | Any record its own Issues panel lists (same `issueFor` rule) | Power, Network, Cable |
| The Shop | Item on `hold`; an item with a blocker note that is not ready is watch | Worklist |
| Show Control | A held run; a cue with a flagged status | On Deck, Cues |
| Show Ops | Room `Blocked`; open task with a blocker note | Rooms, Tasks |
| Front Office | Imported advance ask with status `issue`, tied to its job | Jobs |

Severity has two levels. Blocking: issue, problem, blocked, hold. Watch: watch,
waiting. Any other status word is not an issue (`severityOf`).

## Behavior

- Filters: department, severity and job. The job comes from each plan's `jobId`
  (`docs/job-links.md`); Front Office asks carry their own job.
- A row opens the panel that holds its source record, beside the list when the view
  has room and otherwise in that application's own view.
- The list reads saved plans only. It is rebuilt when a plan is saved here or in
  another tab, and only while the panel is on screen.
- An unreadable plan is named in a notice and never hides the others.

## Not built yet

- Selecting the exact source row after opening its panel.
- A count badge on each Rail entry.
- A standalone log for problems that have no source row.

Checks: `apps/av-suite/src/issues.test.ts` (every mapper against its application's
status lists) and `npm run test:av-issues-panel-browser`.
