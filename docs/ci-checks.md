# AV by Dave checks

avbydave.com builds and deploys from this repository (`.github/workflows/pages.yml`). The AV source, its builds and its browser checks moved here from DaveHomeAssist/system-by-dave on 2026-12-15, so nothing that guards avbydave.com depends on that repository.

## What runs

| Job | Runs on | Checks |
| --- | --- | --- |
| `contract` | every push and pull request | publisher contract, `npm run verify` (stage check, AV Search index, Equipment Lab release / transport / catalog / stable keys, Rehearsal Capture pin, `verify:av`, unit tests), `npm run build` (stage and verify the published site), the home page entry in a browser |
| `site-browser` | pushes to main, manual runs | AV themes, LED wall configurator, Field Notes archive probe and history tests, bounded workspaces, teleprompter remote, Rehearsal Capture first visit and saved data, page defects, Show Timer states and stage view, teleprompter scroll speed, show tools reopening offline |
| `av-video` | pushes to main, manual runs | AV Video type check, tests, build, browser; AV Suite shell type check, build, browser, content tests, AV Search, canvas menus; committed builds match source |
| `equipment-lab` | pushes to main, manual runs | Equipment Lab verify, type check, build, browser; committed build matches source |
| `panels` | pushes to main, manual runs | AV Audio, Show Ops, Show Control, Front Office, Lighting and Calculator panels (type check, tests, build, browser); committed builds match source |
| `retained`, `retained-consoles` | pushes to main, manual runs | the retained fixture consoles, Infrastructure and The Shop, split across jobs by `AV_RETAINED_FROM` / `AV_RETAINED_UNTIL` |
| `av-contracts` | pushes to main, manual runs | Throwline browser runtime, bounded workspaces in WebKit, Equipment Lab WebKit smoke, OnTrack, theme readiness, themes at 390 and 1280, calculator, cue and stage viewports, Cue Sheet editing, console guide, accessibility journey, short screens, AV families, import safety, AV Audio flow, Show Ops crew, Learn in a browser |
| `deploy` | main only | waits for every job above, then stages and deploys GitHub Pages |

A pull request that changes AV source can run the heavy jobs by hand: Actions, Deploy Pages, Run workflow on the branch (the deploy job only runs on main).

## Deploy queue

Checks never wait for each other or for a deploy. Only the `deploy` job queues, in the `pages-deploy` group: one deploy runs at a time, a running deploy is never cancelled, and `queue: max` keeps every waiting deploy (up to 100). Before Dec 28 2026 the whole workflow shared one group, so starting a pull request check cancelled a main deploy that was waiting.

Checks finish at different times, so an older commit can reach the queue after a newer one is live. `.github/scripts/pages_release_order.py` runs inside the queue, just before publishing, and skips the publish step when a newer commit on main has already been published. A newer commit that failed its checks, or was pushed with `[skip ci]`, does not hold an older one back. If GitHub cannot answer, the deploy fails instead of publishing; re-run it.

- A skipped run still shows a green `deploy` job with a "Deploy skipped" notice, and GitHub's deployments list still records it. `https://avbydave.com/source.json` is the proof of what is live.
- Re-running an old run no longer rolls the site back. Revert the commit on main instead: [rollback steps](rollback.md).

`.github/scripts/test_pages_release_order.py` covers both rules in the `contract` job.

## Known exceptions

- `scripts/verify_av_suite.js` no longer reads `index.html`, `tools.html`, `cueforge.html` or `sitemap.xml` at the repository root. Those belong to systembydave.com. The homepage doorway, Tools directory card and CueForge boundary checks stay in system-by-dave. This repository's home page is `av-home/index.html`, checked in the same script, and the staged sitemap is checked by `verify_published_site.mjs`.
- First visits open dark (Dave, 2026-12-15). `verify_av_themes.js`, `probe_av_themes.js` and `probe_equipment_lab.mjs` expect dark for Equipment Lab, OnTrack and the standalone Throwline stage where system-by-dave expected light.
- The "290 of 290 offline files saved" step in the AV Suite shell browser check is occasionally flaky. One manual run of the same commit is acceptable; do not edit the test to hide it.
- `scripts/av_troubleshooting.test.mjs` skips its game packs test: it opens `demos/fault-finding.html`, which systembydave.com serves and avbydave does not.
- Not ported, because they test files avbydave does not serve: the systembydave.com /demos/ hub probe and the AV nav funnel probe (it drives the /demos/ hub), the gear reference (needs FMP files), the workbook withdrawal check (reads tools.html), the brand reference, AOM show board and public viewport probes (systembydave.com pages), the baseball scorecard import case in the import safety probe, and the CueForge boundary probe (cueforge.html).
- One recorded case run that system-by-dave's AV Video job carried is not ported: it drives private content that does not belong in this public repository.
- The show-board viewport probe is local only and is not a required hosted check. `node scripts/probe_show_board_viewport.cjs` follows `/show-board.html` into `/av/?app=show-ops` and checks the current Show Ops Show board at 375×812: day, rooms, session, turns, Save and reload, theme, and print. Set `VIEWPORT_BASE` to use an already running server; otherwise the probe serves this repository itself. The retired standalone board and its `data-av-viewport` marker are gone.
- The first-visit explainer probe is local only, as in system-by-dave, and is not a required hosted check. `npm run probe:home-explainer` runs `scripts/launch/probe_home_explainer.mjs` in headless Chromium. It opens `/av/` at 320, 390, 667×375 and 1280, then checks the first-visit card, 44 px actions (including Hide at phone widths), keyboard Dismiss, remembered close, deep links, and the light palette. At 320 px the action row wraps when a wider fallback font would otherwise push Hide out of view.
- The AV offline-update test is local only, as in system-by-dave, and is not a required hosted check. `npm run test:av-offline-transition` runs `scripts/probe_av_offline_transition.mjs`. It needs full git history, serves two published trees from this repository, and walks a returning client through an old cache install, saved Video data, a network-first Rail refresh under the previous worker, Rail customization, worker activation, old-cache removal, and an offline reload. Default fixtures are `0b40327dd4f11bc93588438b2c1aec002195204f` (`v20261017-audio-speaker-status`, published from system-by-dave `85194a85`) and `a437be7781d15bd68149f51d9bfe527ca7dd25f6` (`v20261018-visibility-compatibility`, published from system-by-dave `f7dc4595`). Those trees still serve the standalone `/av-video/` workspace; later trees redirect that route into `/av/`. Override the pair with `AV_OFFLINE_OLD_REVISION` / `AV_OFFLINE_NEW_REVISION`, or with checked-out directories `AV_OFFLINE_OLD_ROOT` / `AV_OFFLINE_NEW_ROOT`. The pre-split pins `adf1f1ed` and `55bec1af` are not in this history.
- Learn: the private-term list is not stored here. data/kb/boundary.json keeps the structural rules only; set AVBD_KB_PRIVATE_TERMS (comma separated) to enforce private terms. kb.test.mjs uses a fixture term.
- verify_throwline_release.js no longer reads CHANGELOG.md (it stayed in system-by-dave) and only requires the Throwline page to read its stored theme preference, because first visits now open dark.
- probe_ontrack.mjs and probe_home_explainer.mjs follow the dark default and the Suite's own storage keys.

## Rehearsal Capture

See [rehearsal-capture.md](rehearsal-capture.md).
