# AV by Dave checks

avbydave.com builds and deploys from this repository (`.github/workflows/pages.yml`). The AV source, its builds and its browser checks moved here from DaveHomeAssist/system-by-dave on 2026-12-15, so nothing that guards avbydave.com depends on that repository.

## What runs

| Job | Runs on | Checks |
| --- | --- | --- |
| `contract` | every push and pull request | publisher contract, `npm run verify` (stage check, AV Search index, Equipment Lab release / transport / catalog / stable keys, Rehearsal Capture pin, `verify:av`, unit tests), `npm run build` (stage and verify the published site), the home page entry in a browser |
| `site-browser` | pushes to main, manual runs | AV themes, LED wall configurator, Field Notes archive probe and history tests, bounded workspaces, teleprompter remote, Rehearsal Capture first visit and saved data |
| `av-video` | pushes to main, manual runs | AV Video type check, tests, build, browser; AV Suite shell type check, build, browser, content tests, AV Search, canvas menus; committed builds match source |
| `equipment-lab` | pushes to main, manual runs | Equipment Lab verify, type check, build, browser; committed build matches source |
| `panels` | pushes to main, manual runs | AV Audio, Show Ops, Show Control, Front Office, Lighting and Calculator panels (type check, tests, build, browser); committed builds match source |
| `retained`, `retained-consoles` | pushes to main, manual runs | the retained fixture consoles, Infrastructure and The Shop, split across jobs by `AV_RETAINED_FROM` / `AV_RETAINED_UNTIL` |
| `av-contracts` | pushes to main, manual runs | Throwline browser runtime, bounded workspaces in WebKit, OnTrack, theme readiness, themes at 390 and 1280, calculator, cue and stage viewports, Cue Sheet editing, console guide, accessibility journey, short screens, AV families, first-visit explainer, import safety, AV Audio flow, Show Ops crew, Learn in a browser |
| `deploy` | main only | waits for every job above, then stages and deploys GitHub Pages |

A pull request that changes AV source can run the heavy jobs by hand: Actions, Deploy Pages, Run workflow on the branch (the deploy job only runs on main).

## Known exceptions

- `scripts/verify_av_suite.js` no longer reads `index.html`, `tools.html`, `cueforge.html` or `sitemap.xml` at the repository root. Those belong to systembydave.com. The homepage doorway, Tools directory card and CueForge boundary checks stay in system-by-dave. This repository's home page is `av-home/index.html`, checked in the same script, and the staged sitemap is checked by `verify_published_site.mjs`.
- First visits open dark (Dave, 2026-12-15). `verify_av_themes.js`, `probe_av_themes.js` and `probe_equipment_lab.mjs` expect dark for Equipment Lab, OnTrack and the standalone Throwline stage where system-by-dave expected light.
- The "290 of 290 offline files saved" step in the AV Suite shell browser check is occasionally flaky. One manual run of the same commit is acceptable; do not edit the test to hide it.
- `scripts/av_troubleshooting.test.mjs` skips its game packs test: it opens `demos/fault-finding.html`, which systembydave.com serves and avbydave does not.
- Not ported, because they test files avbydave does not serve: the systembydave.com /demos/ hub probe and the AV nav funnel probe (it drives the /demos/ hub), the gear reference (needs FMP files), the workbook withdrawal check (reads tools.html), the brand reference, AOM show board and public viewport probes (systembydave.com pages), the baseball scorecard import case in the import safety probe, and the CueForge boundary probe (cueforge.html).
- One recorded case run that system-by-dave's AV Video job carried is not ported: it drives private content that does not belong in this public repository.
- Needs work, not required in CI yet: the AV offline-update test (probe_av_offline_transition) was pinned to two October commits that do not exist after the history split and needs a fresh fixture pair; the Equipment Lab WebKit smoke currently fails two iPhone 13 landscape checks (lab-list 338x74 in a 338x151 panel); the show-board viewport probe waits for a data-av-viewport marker the page no longer sets.; and the first-visit explainer probe (probe:home-explainer, local only as in system-by-dave), which passes locally but on hosted Chrome reports the 320 px Hide button as not a visible 44 px target.
- Learn: the private-term list is not stored here. data/kb/boundary.json keeps the structural rules only; set AVBD_KB_PRIVATE_TERMS (comma separated) to enforce private terms. kb.test.mjs uses a fixture term.
- verify_throwline_release.js no longer reads CHANGELOG.md (it stayed in system-by-dave) and only requires the Throwline page to read its stored theme preference, because first visits now open dark.
- probe_ontrack.mjs and probe_home_explainer.mjs follow the dark default and the Suite's own storage keys.

## Rehearsal Capture

See [rehearsal-capture.md](rehearsal-capture.md).
