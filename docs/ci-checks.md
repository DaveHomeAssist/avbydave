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
| `deploy` | main only | waits for every job above, then stages and deploys GitHub Pages |

A pull request that changes AV source can run the heavy jobs by hand: Actions, Deploy Pages, Run workflow on the branch (the deploy job only runs on main).

## Known exceptions

- `scripts/verify_av_suite.js` no longer reads `index.html`, `tools.html`, `cueforge.html` or `sitemap.xml` at the repository root. Those belong to systembydave.com. The homepage doorway, Tools directory card and CueForge boundary checks stay in system-by-dave. This repository's home page is `av-home/index.html`, checked in the same script, and the staged sitemap is checked by `verify_published_site.mjs`.
- First visits open dark (Dave, 2026-12-15). `verify_av_themes.js`, `probe_av_themes.js` and `probe_equipment_lab.mjs` expect dark for Equipment Lab, OnTrack and the standalone Throwline stage where system-by-dave expected light.
- The "290 of 290 offline files saved" step in the AV Suite shell browser check is occasionally flaky. One manual run of the same commit is acceptable; do not edit the test to hide it.
- `scripts/av_troubleshooting.test.mjs` skips its game packs test: it opens `demos/fault-finding.html`, which systembydave.com serves and avbydave does not.
- Not ported, because they test files avbydave does not serve: the systembydave.com `/demos/` hub probe, the gear reference and KB/Learn builders (they need private-term inputs), the workbook withdrawal check (reads `tools.html`), and the Equipment Lab WebKit smoke (scheduled).

## Rehearsal Capture

See [rehearsal-capture.md](rehearsal-capture.md).
