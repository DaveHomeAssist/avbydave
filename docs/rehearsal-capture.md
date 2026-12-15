# Rehearsal Capture release

`/rehearsal-capture/` is built from a separate private source repository, which builds the viewer. This repository pins one committed viewer build and gives it the AV by Dave shell.

- `apps/rehearsal-capture/release.json` records the source repository, commit, file path and SHA-256 of the pinned viewer. `apps/rehearsal-capture/upstream/rehearsal-review.html` is that file, byte for byte. Do not edit it by hand.
- `apps/rehearsal-capture/avbydave.css` is the site palette.
- `scripts/build_rehearsal_capture.mjs` rewrites the viewer's metadata, breadcrumb, skip link, theme storage key and palette, and writes `rehearsal-capture/index.html` and the `run-review/` forward. Every edit names the exact text it replaces and fails the build if the viewer changed.
- `node scripts/build_rehearsal_capture.mjs --check` (part of `npm run verify`) fails when the output drifted from the pin.

## Updating the viewer

1. Change and test the viewer in the source repository, build it and commit `viewer/dist/rehearsal-review.html`.
2. Here: `node scripts/build_rehearsal_capture.mjs --sync <path to that checkout>`. It re-pins the commit and file hash and rebuilds the page.
3. Commit `apps/rehearsal-capture/`, `rehearsal-capture/index.html` and `run-review/index.html`.

## Theme

Dave's decision (2026-12-15): a first visit with nothing saved opens dark, before the first paint. A saved choice wins: `av-theme-mode.v1` (`light`, `dark`, `system`, or the console's `white` and `black`) and the earlier Rehearsal Capture keys. `scripts/rehearsal_first_visit.test.mjs` covers both.
