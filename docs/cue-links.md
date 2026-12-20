# Cue links from Video to Show Control

Show Control owns the cue list. Since 2026-12-20 (reconciliation B5) a Video
camera shot or playback cue can point at one of its cues.

- Shots and playback cues have an optional `cueId`. Plans saved before this
  load unchanged, and the free text `cue` field stays valid on its own.
- When a Show Control run is saved in this browser (`sbd.showControl.v1`), the
  shot and cue editors show a Show Control cue picker. Picking a cue stores its
  id and copies its number into the cue text. Unlinking keeps the text.
- The run is read only from Video. Nothing is written to Show Control.
- If a saved run no longer has the linked cue, the record reports "Linked cue
  was removed" in its checks and in Planning checks. The link is kept until the
  operator picks a replacement or unlinks. With no saved run, links are
  neither offered nor judged.
- Cue ids follow the cue. When a run is rebuilt from the same Cue Sheet, or the
  same CueForge cue list, each cue keeps the id it had (matched on the source
  row's own id), so a reorder, insert or delete in the source does not move a
  link. New cues get an id no earlier cue used. The import preview says how many
  cues matched. Code: `keepCueIds` in `show-control/model.mjs`.
- A link can still report "Linked cue was removed" after a rebuild from a
  different source, from source rows that carry no id, or after New run, since
  nothing ties the old cue to a new one. Runs saved before 2026-12-20 load
  unchanged and keep their ids.

Out of scope: Teleprompter and Show Timer following the live cue.

Code: `apps/av-video/src/cueLinks.ts`. Checks:
`apps/av-video/src/cueLinks.test.ts`, `npm run test:av-cue-links-browser`,
`show-control/model.test.mjs` and the Show Control retained probe.
