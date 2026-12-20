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
- Show Control cue ids are positional (`cue-1`, `cue-2`) when a run is built
  from a Cue Sheet or CueForge import, so rebuilding a run can move a link to
  a different cue. Check links after replacing a run.

Out of scope: Teleprompter and Show Timer following the live cue.

Code: `apps/av-video/src/cueLinks.ts`. Checks:
`apps/av-video/src/cueLinks.test.ts` and `npm run test:av-cue-links-browser`.
