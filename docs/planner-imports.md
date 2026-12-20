# Planner imports into Displays & Projection

Video's Displays & Projection panel reads the results of the two specialist
planners so nothing is typed twice (reconciliation C2, 2026-12-20).

| Source | Where it is read from | Record created |
| --- | --- | --- |
| Throwline job | `throwline:jobs:v2` (jobs saved in the planner) or a `throwline-job` JSON export through Project import | One projection record: screen, screen size, aspect, projector, lens, throw distance |
| LED Wall Calculator | `avCalculator.v1` (the wall currently set in the calculator) | One display record: name, type, resolution, aspect, refresh, cabinet layout in notes |

## Rules

- Both planners are read only. Video never writes to their storage.
- Every import goes through the existing Review import dialog. Cancel changes
  nothing, and Undo removes the record.
- The plan keeps a source copy in `imports`, and the record's `origin` is the
  fingerprint of that copy. The copy holds only what the record is built from
  (the Throwline `state` and `summary`; the calculator's `led*` fields), so a
  new export time or an unrelated calculator field is not a new source. The
  same source is refused a second time; a changed job or wall imports as a new
  record and the earlier one is kept.
- Throwline writes a `summary` of readable labels beside `state` in its job
  export and saved jobs (additive; export `version` stays 2). Jobs saved before
  that still import: the fields are formatted from `state`, with ids where no
  model name was stored.
- The LED raster follows the whole-cabinet rules of `calculateLedWall()` in
  `js/av-calculator.js`. `apps/av-video/src/plannerImports.ts` holds the same
  rules until the shared formula core (reconciliation B4) replaces both.
- The calculator has no processor model, so the processor field is left for
  the operator.

Code: `apps/av-video/src/plannerImports.ts`, `previewImport` in
`apps/av-video/src/model.ts`. Checks: `apps/av-video/src/plannerImports.test.ts`
and `npm run test:av-planner-imports-browser`.
