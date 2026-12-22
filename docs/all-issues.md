# All issues panel

One list of every open problem across the console (reconciliation D, 2026-12-20).

## Design

A derived index for problems that already live on a source row. Each application
keeps flagging problems on its own rows in its own words. It also exposes a pure
mapper from its saved document to a list of issues (`apps/<application>/src/issues.ts`,
registered as `issues` on its `PackDef`). The shell reads the saved documents, runs
the mappers and shows the result in the **All issues** panel (`suite:issues`, under
Show Ops in Add panel). A derived issue is fixed on its source row.

Problems with no source row go in a standalone log (`sbd.avSuite.issues.v1`). That
log is the only store the panel writes.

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
| Standalone | A problem entered in All issues with no source row | Stays in All issues |

Severity has two levels. Blocking: issue, problem, blocked, hold. Watch: watch,
waiting. Any other status word is not an issue (`severityOf`).

## Behavior

- Filters: department, severity and job. The job comes from each plan's `jobId`
  (`docs/job-links.md`); Front Office asks carry their own job.
- A derived row opens the panel that holds its source record, beside the list when
  the view has room and otherwise in that application's own view, then selects,
  focuses and highlights that exact row.
- Each Rail department entry shows its open derived-issue count. The badge is in
  the accessible name, uses the theme danger tokens, stays inside the 44 px
  target, and updates when a plan is saved here or in another tab.
- Standalone issues can be added, resolved and removed in All issues. The log is
  `{ version: 1, items: [...] }`. An unreadable or unsupported log is named in a
  notice, left unchanged, and never hides derived issues.
- The list reads saved plans and the standalone log. It is rebuilt when a plan or
  the log is saved here or in another tab. Rail counts use the same index.
- An unreadable plan is named in a notice and never hides the others.

Checks: `apps/av-suite/src/issues.test.ts` (every mapper against its application's
status lists, Rail counts and the standalone log) and `npm run test:av-issues-panel-browser`.
