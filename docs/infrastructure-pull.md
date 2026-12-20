# Infrastructure pull from saved plans

Infrastructure can build rows from the plans that already describe them
(reconciliation C4, 2026-12-20). Project has **Pull from saved plans**.

| Source | Read from | Rows |
| --- | --- | --- |
| Video | `sbd.avVideo.v1` routes | One cable row per route with a source or destination; connector in the name |
| Audio | `sbd.avAudio.v1` signal flow connections | One cable row per connection; level in the name |
| Lighting | `sbd.avLighting.v1` fixtures | One network row per universe in use, with its fixture count |

## Rules

- Only saved plans are read, never drafts, and the three plans are never
  written. An unreadable plan is skipped with a notice and is not treated as
  empty.
- The pull is previewed with counts per source. Apply changes only the unsaved
  working plan; Save is still required.
- A pulled row carries `pulled: { pack, id }`. A later pull refreshes the name
  and ends of rows it made and keeps the operator's status, location and
  issue. Hand made and imported rows are never touched.
- When the source record is gone, the row is kept and marked
  `pulled.removed`; it reports "Source removed from Video" (or Audio,
  Lighting) in Issues and in All issues. If the source returns, the mark
  clears on the next pull.

Code: `pullFromPlans` in `infrastructure/model.mjs`. Checks:
`infrastructure/model.test.mjs` and `npm run test:infrastructure-pull-browser`.
