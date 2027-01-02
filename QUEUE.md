# AV by Dave — Queue (Dec 21, 2026 – Jan 4, 2027)

> **One task list:** `DB | Agent Work Queue` in Dave's Notion is the task list for every agent, and its page holds the full rules. This file is this repo's claim lock and working copy of those rows. Claim here first by push, then set the matching row (Queue Key `avbydave/Q-001`) to agree. Every new task gets a row too. Close both in the same session, with the date, the result and a commit or PR link. If the two disagree, check git and the PR, then correct both. If you cannot write to Notion, update this file and say so in your report.

## How to Claim
- **Sync first:** `git fetch origin && git pull --rebase origin main`, then read this file.
- **Claim atomically:** pick the highest-priority `open` task whose dependencies are `done`; set `status: claimed`, `claimed_by` (`<agent>:<host-or-bot>`, e.g. `grokbot:tally`, `codex:mickey`, `claude:duncan`), `claimed_at`, `lease_until` (+2h, ET `-05:00`); commit `queue: claim Q-XXX (<agent>)` and push to `main`. One active claim per agent unless tasks are independent.
- **On push conflict:** `git pull --rebase`; if another agent claimed it, abort and pick the next `open` task. Never force-push or overwrite an active claim. Reclaim only if `lease_until` expired >15 min and the branch/PR has no commits in 30 min.
- **Finish:** done → `[x]`, `status: done`, proof in `notes:`, commit `queue: complete Q-XXX (<agent>)`. Blocked → `status: blocked`, `claimed_by: none`, blocker in `notes:`. Handoff → push WIP branch, `status: open`, `claimed_by: none`, resume notes + branch.
- **Guardrails:** merges and deploys are autonomous when green (Dave, Dec 15). Park as `blocked` (never run autonomously): spending money, destructive deletions (incl. leftover branch deletions), and external sends. Notion writes are allowed. Never remove analytics.
- Full protocol: [`docs/claim-protocol.md`](docs/claim-protocol.md) (synced from `/home/box/Dave/queues/CLAIM-PROTOCOL.md` on the Grok Bot box). Source plan: Tally's 2-week queue refresh, Dec 21 2026 (~11:30 PM ET). Claims are made in this file.

## Phase 1 — Land and confirm what others depend on (Dec 22 – Dec 23)

- [x] **Q-001** — Confirm Vite Dependabot alert #2 fix (Owner: Sentinel)
  - `status:` `done`
  - `claimed_by:` `claude:cloud`
  - `claimed_at:` `2026-12-28T00:12:33-05:00`
  - `lease_until:` `2026-12-28T02:12:33-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/commit/1a377822abbcf5feaaf9d1249ba8f4e1dbd90734`
  - `done_when:` Dependabot alert #2 (critical, GHSA-p4f5-76q4-ffq7, dev dependency) is closed/fixed, resolved Vite in `package-lock.json` is >= 6.4.6 (`package.json` had `"vite": "^6.4.5"`), `npm run verify` and `npm run build` pass, and Deploy Pages on main is green.
  - `notes:` Done Dec 28 2026, 12:57 AM ET by claude:cloud. Vite 6.4.5 → 6.4.6 in `1a377822` (`package.json`, `package-lock.json`). Verified on Node 24: `npm run verify`, `npm run build`, all 11 app builds and typechecks, app unit tests; committed bundles unchanged. Deploy Pages `52232968511` green (10 of 10 jobs) at `0bfd5883`, which contains it. `0bfd5883` also fixes `probe_av_cue_links.mjs`, which failed Deploy Pages after #29 because named shows restored the saved run it had cleared. Not read back: Dependabot alert #2 itself (GitHub returned 403 to this session) and live `source.json` (host blocked from cloud). The claim made in `3187e4b` was reset to open by a later queue push.

- [x] **Q-002** — Live-verify #11 on https://avbydave.com/
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-21T23:48:36-05:00`
  - `lease_until:` `2026-12-22T01:48:36-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` All three readbacks recorded with the live `sourceCommit` from https://avbydave.com/source.json: (1) https://avbydave.com/blog/ canonical = `https://avbydave.com/blog/`; (2) Equipment Lab list >= 80 px at iPhone 13 landscape (750x342) in `/av/?app=equipment-lab`; (3) published Cartoni checklist carries `favicon.svg`, `favicon.ico`, `apple-touch-icon`.
  - `notes:` Verified live Dec 21 2026, 11:49 PM ET by grokbot:tally. Live `sourceCommit` `a8e11c82c1fe6c5cc6aa034af0b6f478ca4b8fa5` (https://avbydave.com/source.json). (1) PASS: https://avbydave.com/blog/ has `<link rel="canonical" href="https://avbydave.com/blog/">` and `og:url` `https://avbydave.com/blog/`. (2) PASS: headless Chromium (Playwright) at 750x342, iPhone UA, `/av/?app=equipment-lab`: `.lab-list` height 101 px (clientHeight 101, scrollHeight 2502, 46 cards, 2 visible), visible and fully in viewport; `.lab-library` rows `63px 101px`. (3) PASS: published Cartoni checklists https://avbydave.com/equipment-lab/data/models/cartoni.maxima30.reference/checklist.html and https://avbydave.com/equipment-lab/viewers/ion/camera/assets/cartoni.maxima30.reference/checklist.html both link `/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`; all three icons return 200. #11 merged Dec 21 2026, 5:16 PM ET (`32fc0247`).

- [x] **Q-003** — Field Notes single-repo repoint
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:48:03-05:00`
  - `lease_until:` `2026-12-29T09:48:03-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` Dave's decision recorded; if retiring: the outside Codex publisher task is identified and targets only `DaveHomeAssist/avbydave`; Matrix updates/removes dual-publish steps in `system-by-dave/docs/engineering-daily.md`; Notion `REF | AV by Dave | Video Engineering Daily` updated.
  - `notes:` needs Dave: retire systembydave.com/demos/engineering-daily/ or keep dual-publishing, and identify outside Codex publisher task. 057 and 058 landed in both repos; both `release.json` identical (latest 058). Legacy files stay in place. Decided Dec 29, easy to change: keep publishing to both sites. Notes 056 to 064 landed in both repositories, and the systembydave.com copy names avbydave.com/blog/ as its canonical page.

- [x] **Q-004** — Notion status catch-up on `PRJ | AV by Dave` and `DB | AV by Dave | Issues`
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T08:43:34-05:00`
  - `lease_until:` `2026-12-29T10:43:34-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` `PRJ | AV by Dave` roadmap line (46/50) and Issues rows still marked "Awaiting deploy confirmation" reflect the current state.
  - `notes:` Unblocked Dec 24: there is no Notion write hold. Dave never asked for one. Done Dec 29 with Dave's OK. Project page status and open items re-checked, and nine Issues rows corrected against the live commit 1b38405. All 16 findings are done. Read back.

## Phase 2 — Verify the Field Notes publisher on one repo (after Q-003; ~Dec 23 – Dec 29)

- [x] **Q-005** — Verify Field Note 059 single-repo run + `system-by-dave` clean check + Matrix cleanup handoff
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:48:05-05:00`
  - `lease_until:` `2026-12-29T09:48:05-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` Field Note 059 lands only in `DaveHomeAssist/avbydave`, checks green, live at `avbydave.com/blog/`, `av-search/catalog.json` updated; `system-by-dave` main has no new commit touching `demos/engineering-daily/`, `docs/engineering-daily.md` or `CHANGELOG.md` since the repoint and `av-search/` is still absent there. Cleanup handoff to Matrix only after both pass and Dave approves deletion. If Dave keeps dual-publishing, record that and drop this task.
  - `notes:` depends on Q-003 and Dave's deletion approval. No deletion without Dave's yes. Dropped Dec 29 by its own rule, because dual publishing stays (Q-003). Nothing was deleted.

## Phase 3 — Roadmap 46/50 → 50/50 (Venue-Neutral plan; needs Dave's device/time)

- [ ] **Q-006** — Roadmap 46/50 → 49/50 physical phone + screen-reader walkthrough (#1, #44, #48)
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` Dave (or a person with a physical phone and VoiceOver/TalkBack) runs the walkthrough script for #1 Quick projection, #44 Gig entry and #48 Accessibility; each result is recorded; ledger moves to 49/50 if #43 stays open.
  - `notes:` needs Dave on physical phone + VoiceOver/TalkBack; script ready (plan, Dec 11).

- [ ] **Q-007** — Roadmap #43 Field Kit card packs
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` The two proof PDFs are in the paid kit folder, physical print and operator review done, Field Kit page, download page and Console Guide copy updated with previews.
  - `notes:` held with Field Kit $12 launch pending signed-out Drive access. Price stays $12.

## Phase 4 — Recorded follow-ups from reconciliation and CI (unblocked code work, after Phase 1)

- [x] **Q-008** — Build fresh `probe_av_offline_transition` fixture pair from `avbydave` history
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-21T23:50:37-05:00`
  - `lease_until:` `2026-12-22T01:50:37-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/13`
  - `done_when:` The AV offline-update test runs against a new fixture pair taken from `avbydave` history (not the two October commits lost in the split), and passes; `docs/ci-checks.md` "Needs work" entry updated. Adding it to required CI is a separate decision.
  - `notes:` Merged Dec 22 2026, 12:01 AM ET (`d30c6d7f9c6369f8ac4fea3407aae29440c050d9`, PR #13). Restored `scripts/probe_av_offline_transition.mjs` + `npm run test:av-offline-transition` using `avbydave` fixtures `0b40327d` (`v20261017-audio-speaker-status`) → `a437be77` (`v20261018-visibility-compatibility`), updated `docs/ci-checks.md`. Verified: `test:av-offline-transition` PASS, `npm run verify` pass, 15 Python tests OK, `npm run build` pass (846 files), `test:av-home-browser` pass, hosted `contract` CI green, Codex review clean.

- [x] **Q-009** — Fix show-board viewport probe (`data-av-viewport`) and first-visit explainer probe (320 px Hide button 44 px target)
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-22T00:02:00-05:00`
  - `lease_until:` `2026-12-22T02:02:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/14`
  - `done_when:` `scripts/probe_show_board_viewport.cjs` no longer waits on a `data-av-viewport` marker the page does not set (probe updated or marker restored) and passes; `scripts/launch/probe_home_explainer.mjs` (`npm run probe:home-explainer`) passes on hosted Chrome with the 320 px Hide button a visible 44 px target; `docs/ci-checks.md` updated.
  - `notes:` Merged Dec 22 2026, 12:17 AM ET (`ca4bde6360ba4b3c1268d11d8cbe276883a425d7`, PR #14). Updated `scripts/probe_show_board_viewport.cjs` to follow `/show-board.html` → `/av/?app=show-ops` Show board at 375×812 (no retired `data-av-viewport`), updated `apps/av-suite/src/shell.css` + rebuilt `av/assets/av-suite.css` so `.suite-intro__actions` wraps with `min-width: 44px` at 320 px, tightened `probe_home_explainer.mjs` to check width >= 44 px too, and updated `docs/ci-checks.md` + `docs/show-board.md`. Verified: both probes PASS (Chromium + Chrome), `npm run verify`, `npm run build` (846 files), `test:av-home-browser`, `test:show-ops-browser`, hosted `contract` CI green (`50978478429`), Codex review clean (0 findings).

- [x] **Q-010** — "All issues" panel follow-ups
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-22T00:18:00-05:00`
  - `lease_until:` `2026-12-22T02:18:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/15`
  - `done_when:` In the order listed in `docs/all-issues.md` "Not built yet": (1) selecting the exact source row after opening its panel; (2) a count badge on each Rail entry; (3) a standalone log for problems with no source row. Each covered by `apps/av-suite/src/issues.test.ts` / `npm run test:av-issues-panel-browser`, checks green, deployed.
  - `notes:` Merged Dec 22 2026, 12:32 AM ET (`4cdaaf4142eab7d7d1cb438238dfcd03a17be6b9`, PR #15); committed-CSS rebuild for `equipment-lab` and `av-calculator` folded into PR #16 (`65bbefc4`) and deployed live at `c08018e5` (Deploy Pages run `50988395233`, Dec 22 1:28 AM ET). Implemented (1) source-row reveal + focus/highlight across panels (preserving pending Shop edits, scoping focus to requested panel, clearing Video filters only on explicit reveal), (2) Rail department open-issue count badges within 44 px target using theme tokens, and (3) versioned standalone log `sbd.avSuite.issues.v1` with resolved-entry pruning at the 200-item cap.

- [x] **Q-011** — `/av/` load speed: lazy-load Equipment Lab gear JSON and re-measure PSI mobile
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-22T00:32:00-05:00`
  - `lease_until:` `2026-12-22T02:32:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/16`
  - `done_when:` Equipment Lab data is lazy-loaded out of the ~1.57 MB `/av/` entry bundle (~40% Equipment Lab gear JSON), checks green, deployed, and PSI mobile for `/av/` re-measured with before/after recorded.
  - `notes:` Merged & deployed live Dec 22 2026, 1:28 AM ET (PR #16 `65bbefc4` + test-race fix PR #17 `c08018e516840ac6b2c56e2fdc1440e724c0ed68`; Deploy Pages run `50988395233` passed all 10 jobs; live `source.json` verified `c08018e5`, 848 files). Live `/av/assets/av-suite.js` dropped from 1,621,453 B raw (~391 KB transferred) to 977,971 B raw (~304 KB transferred; -40% raw / -22% wire); lazy chunk `av-suite-equipment-lab-data.js` (624,697 B) verified NOT fetched on `/av/` and fetched on `/av/?app=equipment-lab` with 0 console/page errors. Mobile Lighthouse 12.8.2 on `https://avbydave.com/av/` (2 runs, simulated throttling, `/var/tmp/q011/`; unauthenticated PSI API returns 429 from box IP): Performance 68/80 → 93/93, FCP 3.1s/3.1s → 1.1s/1.1s, LCP 4.2s/3.8s → 3.2s/3.2s, TBT 490ms/200ms → 50ms/50ms, Accessibility 99/99, CLS 0/0, page weight 542 KiB → 458 KiB (caveat: box CPU benchmark was higher on the after runs, ~2700 vs 1550/1743).

- [x] **Q-012** — C5 Console Guide → Equipment Lab link
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:31:26-05:00`
  - `lease_until:` `2026-12-29T09:31:26-05:00`
  - `branch_or_pr:` `1e2ea2d`
  - `done_when:` Dave's decision recorded; if linking, Console Guide links to Equipment Lab and the link is verified live.
  - `notes:` needs Dave: Ion Xe vs classic Ion (Console Guide desk list has Ion Xe; Lab models the classic Ion). Whether to link the family or leave it. Done Dec 29: both Ion Xe rows link to the original Ion model in Equipment Lab, labeled as the older desk. Easy to change.

- [x] **Q-013** — Job relink rename behavior
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:31:22-05:00`
  - `lease_until:` `2026-12-29T09:31:22-05:00`
  - `branch_or_pr:` `1e2ea2d`
  - `done_when:` Dave's decision recorded in `docs/job-links.md`; code only after that.
  - `notes:` needs Dave: offer rename on relink to second job or keep current name. Decided Dec 29, easy to change: a relink keeps the plan name, and a Rename plan button offers the new job's name. Recorded in docs/job-links.md.

## Phase 5 — Backlog hygiene and lower-priority items (if capacity remains)

- [x] **Q-014** — Re-verify pre-split `DB | AvByDave | Issue Backlog` rows against live `avbydave.com`
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-22T00:13:00-05:00`
  - `lease_until:` `2026-12-22T02:13:00-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` A read-only verification report lists each open pre-split row (e.g. demos hub overflow, `storage.persist()`, accessibility re-check, LED Wall TBT, tablet 720–1099 px drag/resize) as done / still-open / not applicable on live `avbydave.com`, with evidence.
  - `notes:` Verified Dec 22 2026, 12:13–12:35 AM ET by grokbot:tally (read-only). Report: `/home/box/Dave/tally/issue-backlog-live-verification-2026-12-22.md`. Live `sourceCommit`: `ca4bde6360ba4b3c1268d11d8cbe276883a425d7`. All 16 open rows (4 In progress, 12 Not started) checked: done 0, still-open 7 (rows 3 `/av/` speed [Q-011], 4 `storage.persist()` missing on teleprompter/show timer, 6 draw-panels menu placement at 1440 px, 11 Throwline TBT [3D bot lane], 14 LED Wall TBT, 15 accessibility re-check [238/240 axe runs clean, 2 findings at 320 px + Pause film aria-name + <12 px text + 22×44 teleprompter color inputs], 16 tablet 720–1099 px drag/resize), not-applicable 3 (rows 1 systembydave header [Matrix], 2 demos hub redirect, 5 blank Notion row), held-for-dave 6 (rows 7, 8, 9, 10, 12, 13 — all Q-015). Notion write-back was not done in this run; Notion writes are allowed (Dave, Dec 24: there is no hold).

- [x] **Q-016** — Field Kit conversion: show the product at the Buy button and link it from matching Learn articles
  - `status:` `done`
  - `claimed_by:` `claude:mickey`
  - `claimed_at:` `2026-12-23T18:56:00-05:00`
  - `lease_until:` `2026-12-23T20:56:00-05:00`
  - `branch_or_pr:` `feat/field-kit-conversion`
  - `done_when:` `/field-kit/` shows the four kit previews and the 14-day refund on its first panel, a second Buy button follows the "What's inside" previews and obeys the `checkoutOpen` switch, the Learn articles on EDID/HDCP and genlock carry a Field Kit card, price stays $12, `js/sbd-events.js` and `js/sbd-launch-config.js` are unchanged, checks pass, and the change is read back live.
  - `notes:` Requested by Dave Dec 23 2026 (ship the top unblocked revenue move). Done Dec 23 2026 by claude:mickey in `3bf1db5f193e11233585e0bc523ebbec362c8809`; Deploy Pages 51468592585 green (10 of 10 jobs), live `sourceCommit` matches. Read back live 7:17 PM ET at 1440x900 and 390x844: four previews loaded, 14-day refund line shown, both Buy buttons go to the same Stripe link, price $12, no page errors. All four Learn cards live with their pictures loaded. `npm run smoke:field-kit-checkout` PASS. Live `js/sbd-events.js` and `js/sbd-launch-config.js` match `ce9e647` byte for byte. Follow-up `2d6820a360e3054bdc1126506938da114c36f7e5`: the Buy, download and Console Guide buttons had near-black text on dark green in light mode (2.9:1, older than this item); they now use `--av-brand-ink`, 6.24:1 read back live 8:20 PM ET, and `probe:field-kit` checks it. Its Deploy Pages run 51471985378 passed on attempt 2; attempt 1 hung in "Install browsers" until the 30-minute limit. No test purchase was made. `test:av-accessibility` keyboard journey fails on Mickey with or without this change; it passed in CI.

- [ ] **Q-015** — Held-for-Dave backlog rows
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `ad2798d`
  - `done_when:` Dave decides each row: PixelForge domain ownership (GitHub PixelForge #92), production error collection (DIAG-1), beehiiv subscribe URL, DMARC/CAA/security.txt (registrar access), rollback runbook/required checks on main (branch protection approval).
  - `notes:` No action until Dave decides. Analytics row stays as is (never remove analytics; analytics decisions are Dave's). Dec 29: rollback runbook done in `docs/rollback.md`. PixelForge stays where it is, with avbydave.com/pixelforge redirecting to it. No outside error collection, because the site says it uploads nothing. Left: registrar sign in for DMARC and CAA, the beehiiv address, and a branch protection setting on main.

## Phase 6 — User journey gaps (added Dec 24 at Dave's request; not sized against the Jan 4 window)

Source: user journey audit, Dec 24 2026, live commit `2d6820a3`. Tested in Chromium with emulated phones; not tested on Safari or a physical phone.

- [x] **Q-017** — (P1) Rename "Export show" so it names the department it exports
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-27T23:48:00-05:00`
  - `lease_until:` `2026-12-28T01:48:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/27`
  - `done_when:` The console export button and its help text name the open department, the label matches the file it saves in every pack, and checks are green.
  - `notes:` Merged Dec 27 2026, 11:59 PM ET (`5de4aba76c40f44b84e2bb377c926ed3b45f5dfa`, PR #27). Header button, Menu › Project export, aria-label, and tooltip now name the open department and saved file across all 10 packs (disabled with open-department guidance when none is open). Verified: `npm run verify`, `npm run build` (844 files), `typecheck:av-suite`, `test:av-video` (142 tests), `test:av-export-label-browser` (all 10 packs), `test:av-home-browser`, `test:av-suite-browser`, `test:show-ops-browser`, `test:av-families-browser`, `test:av-job-links-browser`, `test:equipment-lab-browser`, hosted `contract` CI green (`52227757151`).

- [x] **Q-018** — (P1) Add whole show export and restore
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-27T23:59:00-05:00`
  - `lease_until:` `2026-12-28T01:59:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/28`
  - `done_when:` One file exported from a console with several saved departments restores every one of them in a clean browser, covered by a browser test. Restore previews what it will replace. Single department files still import.
  - `notes:` Merged Dec 28 2026, 12:12 AM ET (`d334b7731cc9d626ccdaeb6c6ba10d36ab4d2b96`, PR #28). Added versioned `av-show.json` (`schemaVersion: 1`) carrying every saved department, standalone All issues log, and calculator inputs with reusable `show` payload for Q-019 (keeping theme/layout/device preferences out). Menu › Project adds **Export whole show** and **Restore whole show** alongside Q-017 per-department export; restore previews file contents and saved data to replace, leaving storage untouched on cancel or invalid file, while single-department files still import. Verified: `npm run verify`, `npm run build`, `typecheck:av-suite`, `test:av-video` (148 tests), `test:av-whole-show-browser`, `test:av-export-label-browser`, `test:av-suite-browser`, `test:show-ops-browser`, `test:av-home-browser`, hosted `contract` CI green (`52229048107`).

- [x] **Q-019** — (P1) Add named shows: new, duplicate, switch
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-28T00:12:00-05:00`
  - `lease_until:` `2026-12-28T02:12:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/29`
  - `done_when:` Two named shows survive save, switch and reload, existing single plan data migrates without loss, and a browser test covers both.
  - `notes:` Merged Dec 28 2026, 12:25 AM ET (`c4a1c7e59f22e56b8789b4bc163748bb797681f4`, PR #29). Added versioned named-shows registry `sbd.avSuite.shows.v1` built on Q-018's whole-show payload, migrating existing single-plan data without loss while keeping theme/layout preferences global. Added header show switcher + Menu › Project actions (Switch, New, Duplicate, Rename) and kept Q-018 whole-show export/restore and Q-017 per-department export/import working with the active show. Verified: `npm run verify`, `npm run build`, `typecheck:av-suite`, `test:av-video` (154 tests), `test:av-named-shows-browser`, `test:av-whole-show-browser`, `test:av-export-label-browser`, `test:av-suite-browser`, `test:show-ops-browser`, `test:av-home-browser`, hosted `contract` CI green (`52230771410`).

- [x] **Q-020** — (P1) Remove the false "changed in another tab" banner on the Teleprompter
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-27T23:48:00-05:00`
  - `lease_until:` `2026-12-28T01:48:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/26`
  - `done_when:` Opening the second window remote leaves the reader clear, a real edit in another tab still warns, and a test covers both cases.
  - `notes:` Merged Dec 27 2026, 11:57 PM ET (`dffab0e0d428ada2d2fd3e085809b7b58eaa4db0`, PR #26). Second-window remote now acts as a control surface and no longer writes reader script/preferences (`teleprompter.script.v1`, `teleprompter.preferences.v1`), keeping the reader banner clear while real edits in another reader tab still warn. Verified: `npm run verify`, `npm run build`, `test:teleprompter-remote` (19 passed), `probe:teleprompter-remote` (57 passed), `probe:import-xss` (2 passed), hosted `contract` CI green (`52227685605`).

- [x] **Q-021** — (P1) Teleprompter phone remote: deploy the relay, or stop offering it until then
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-27T23:48:00-05:00`
  - `lease_until:` `2026-12-28T01:48:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/26`
  - `done_when:` Either a phone pairs and drives the reader live, or no page or control offers a phone remote while the relay address is empty.
  - `notes:` Merged Dec 27 2026, 11:57 PM ET (`dffab0e0d428ada2d2fd3e085809b7b58eaa4db0`, PR #26) — option 2 shipped: while `js/teleprompter-remote-config.js` has an empty `TELEPROMPTER_RELAY_URL`, the phone pairing dialog stays hidden (incl. from assistive tech), Remote opens the same-browser remote window, and leftover pairing links do not present a phone remote. Relay code remains intact so setting a relay URL re-enables phone pairing; Cloudflare relay deployment (`apps/teleprompter-relay/README.md`) still waits on Dave's Cloudflare account. Verified: `test:teleprompter-remote` (19 passed), `probe:teleprompter-remote` (57 passed, covering both empty and configured relay), hosted `contract` CI green (`52227685605`).

- [x] **Q-022** — (P1) Load one linked example show inside the console
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-28T00:25:00-05:00`
  - `lease_until:` `2026-12-28T02:25:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/30`
  - `done_when:` From an empty console, one action fills Show Ops, Audio and Video with the same fictional show without leaving `/av/`, existing saved work is never replaced without a confirmation, and a browser test covers it.
  - `notes:` Merged Dec 28 2026, 12:36 AM ET (`67cd4c068ec7001682771a044e789af755f4cd9e`, PR #30). Added **Load example show** on the `/av/` first-visit intro and in Menu › Project: one click fills Show Ops, Audio, and Video with the fictional Northline Recital at Cedar Hall (2027-03-14) without leaving `/av/`, integrated with Q-018 whole-show payload and Q-019 named-shows registry. Empty consoles load immediately; existing saved work requires explicit confirmation listing what will be replaced (Cancel leaves saved work untouched). Verified: `npm run verify`, `npm run build`, `typecheck:av-suite`, `test:av-video`, `test:av-example-show-browser`, `test:av-named-shows-browser`, `test:av-whole-show-browser`, `test:av-export-label-browser`, `test:av-suite-browser`, `test:show-ops-browser`, `test:av-home-browser`, hosted `contract` CI green (`52232652919`).

- [x] **Q-023** — (P2) Add plain word synonyms to search
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-28T19:16:12-05:00`
  - `lease_until:` `2026-12-28T21:16:12-05:00`
  - `branch_or_pr:` `ac1ce61`
  - `done_when:` In `/av-search/`, each of these returns a relevant result: church, rider, floor plan, packing list, livestream, crew schedule, invoice, inventory, hdmi not working, wireless mic frequencies, how big a screen. A test holds the list.
  - `notes:` Done Dec 28 2026 by claude:av-by-dave-thread in `ac1ce613a6c6f7f7e76a7a26d26e365daae10226`; Deploy Pages run 52415699076 passed and all 11 phrases were read back live. Everyday words live in `data/av-search-plain-words.json`; run `npm run sync:av-search` after editing it. Where no tool exists (invoice, livestream, inventory, crew calendar) the result says what the page does not do. `scripts/av_search_share.test.mjs` holds the list. Journeys 14 and 20 updated in `docs/user-journeys.md`.

- [x] **Q-024** — (P2) Add edit, remove and dates in Front Office
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T02:01:00-05:00`
  - `lease_until:` `2026-12-29T04:01:00-05:00`
  - `branch_or_pr:` `37a22e5`
  - `done_when:` Clients, venues and jobs can be edited and removed, removing a linked record warns first, jobs have a date, older files still import, and tests cover it.
  - `notes:` Shipped in `37a22e5` and live 2026-12-29 ([run](https://github.com/DaveHomeAssist/avbydave/actions/runs/52470663108), all jobs passed; `source.json` read back). Removing a client or venue keeps its jobs with that field empty; removing a job names linked saved plans and leaves them unchanged. Checks: `front-office/model.test.mjs`, `job.test.ts`, `probe_front_office_console.mjs`.

- [x] **Q-025** — (P2) Build a crew call sheet with a calendar file
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T03:46:33-05:00`
  - `lease_until:` `2026-12-29T05:46:33-05:00`
  - `branch_or_pr:` `c3903e4`
  - `done_when:` Crew entries have a call time field, the printed page is a call sheet with show name, times, roles and contacts, and an .ics file downloads.
  - `notes:` Shipped in `c3903e4` and live 2026-12-29 at `2c991f8` ([run](https://github.com/DaveHomeAssist/avbydave/actions/runs/52491371760), all jobs passed; `source.json` read back). Contract: `docs/crew-call-sheet.md`. The first run failed on a timing race in `scripts/av_show_site.test.mjs`, fixed in `2c991f8`.

- [x] **Q-026** — (P2) Add clean print to every pack and shorten the Cue Sheet print
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T06:30:50-05:00`
  - `lease_until:` `2026-12-29T08:30:50-05:00`
  - `branch_or_pr:` `1689645`
  - `done_when:` Audio, Video, Lighting, Infrastructure, The Shop, Show Control and Front Office each have a Print button whose output has no app controls, and an 8 cue Cue Sheet prints on two pages or fewer.
  - `notes:` Cue Sheet gave 12 pages for 8 cues at default Chromium PDF settings on Dec 24. Done Dec 29 at 1689645, live. Eight departments have a Print button in the header and Menu that opens a plain sheet (`apps/shared/av-console/printSheet.ts`, each pack's `src/print.ts`). Cue Sheet prints 8 cues on one landscape page. Proven by `npm run test:av-print-browser` in run 52513241083.

- [x] **Q-027** — (P2) Link Learn and the simple tools from home, add work samples and a brief form
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:32:03-05:00`
  - `lease_until:` `2026-12-29T09:32:03-05:00`
  - `branch_or_pr:` `1e2ea2d`
  - `done_when:` Home links directly to Learn, Teleprompter, Show Timer, Cue Sheet and StagePlotter; work samples and a show brief form are live.
  - `notes:` Links slice shipped Dec 28 by grokbot:tally: `e3c759c`, Deploy Pages run 52394355350 10/10 green, live `source.json` = e3c759c; home Tools section links `/learn/`, `/teleprompter.html`, `/show-timer.html`, `/cue-sheet.html`, `/stage-plot.html`, all verified 200 on desktop 1440x900 and mobile 390x844. Remaining work samples and brief form stay blocked on Dave: which work samples to show, and where submitted briefs go. Do not mark done until those ship. Done Dec 29: Contact has a brief form that opens the visitor's own email app to avbydave@gmail.com or copies the text, beside links to work already public. Show photos can be added when Dave picks them.

- [x] **Q-028** — (P3) Clean up small page defects
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T06:43:24-05:00`
  - `lease_until:` `2026-12-29T08:43:24-05:00`
  - `branch_or_pr:` `1c9710e`
  - `done_when:` Tool text is 12 px or larger, `/stickers/` and `/privacy-policy.html` do not scroll at page level at 1440x900, `/console-guide/` opens offline after a first visit, and the StagePlotter title no longer says System by Dave.
  - `notes:` Overlaps the under 12 px text and accessibility findings in Q-014; fix once. Done Dec 29: live, run 52520551516 passed 10 of 10.

## Phase 7 — Documentation from the user journey audit (added Dec 24)

- [x] **Q-029** — (P1) Create `docs/user-journeys.md`
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-28T16:47:55-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `63991ba`
  - `done_when:` The file holds the five simulated people, the 24 journeys with actions, expected outcome and current status, and the automated check that proves each one or "none".
  - `notes:` Done Dec 28 2026 by claude:av-by-dave-thread in `63991ba1b37b71d346139684cee73c3a2ed2dd53`; `npm run verify`, `npm run build` and Deploy Pages run 52393128183 passed. The file keeps the Dec 24 audit result (10 complete, 11 partial, 3 broken) apart from the Dec 28 recheck at `2cdec01` (14 complete, 9 partial, 1 not possible). Checks: 8 journeys fully proven, 9 in part, 7 none. The five people are labeled simulated. When a task changes a journey, update its row there.

- [x] **Q-030** — (P1) Create `AGENTS.md` and `CLAUDE.md`, and put the claim protocol in the repo
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-27T23:48:00-05:00`
  - `lease_until:` `2026-12-28T01:48:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/25`
  - `done_when:` Both files exist and match how this repo is built, checked and released, and the full claim protocol is readable from the repo.
  - `notes:` Merged Dec 27 2026, 11:57 PM ET (`0500a5690194ae216de5e5f1e711d811e7e6795d`, PR #25). Added root `AGENTS.md`, `CLAUDE.md` (verified against `package.json`, `.github/workflows/pages.yml`, and local leftover-branch-deletion guardrail), and verbatim `docs/claim-protocol.md` from `/home/box/Dave/queues/CLAIM-PROTOCOL.md`. Verified: `npm run verify`, `npm run build` (844 files, 43 sitemap URLs; agent docs not published), hosted `contract` CI green (`52227578651`).

- [x] **Q-031** — (P2) Move or link the 13 docs that live only in `system-by-dave`
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:29:21-05:00`
  - `lease_until:` `2026-12-29T09:29:21-05:00`
  - `branch_or_pr:` `9765fddd69791a7f03fb4857999b6f99e32cb998`
  - `done_when:` Each doc path that avbydave files mention resolves here or links to its real location.
  - `notes:` av-console, av-suite-consolidation-stage0, av-suite-shell, av-workspace, fmp-model-catalog-contract, gear-reference-contract, kb-contract, launch/README, launch/analytics, launch/checkout, launch/email, teleprompter-remote, throwline-catalog-contract. Done Dec 29: 12 docs copied here and maintained here; fmp-model-catalog-contract is a pointer to system-by-dave, where the FMP models live. Links inside them that stayed behind point to system-by-dave on GitHub.

- [x] **Q-032** — (P2) Correct `CLAUDE.md` in `system-by-dave`
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:47:27-05:00`
  - `lease_until:` `2026-12-29T09:47:27-05:00`
  - `branch_or_pr:` `system-by-dave@a7b73d18`
  - `done_when:` It no longer describes AV source that moved to avbydave on Dec 15, and points here instead.
  - `notes:` File is in Matrix's lane; coordinate there. Done Dec 29: CLAUDE.md there points here, and the documents that moved carry a superseded note.

- [x] **Q-033** — (P2) Fill the TBD fields in `catalog.project.json`
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:30:08-05:00`
  - `lease_until:` `2026-12-29T09:30:08-05:00`
  - `branch_or_pr:` `37eb839`
  - `done_when:` Roadmap, known issues, changelog and status hold current facts with no TBD left, or an unknown is stated plainly.
  - `notes:` Take facts from this queue and the docs; do not invent any. Done Dec 29. Hardware requirements say Not measured, because nobody has measured them.

- [x] **Q-034** — (P2) Mark the September spec and UX audit as superseded
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T08:43:37-05:00`
  - `lease_until:` `2026-12-29T10:43:37-05:00`
  - `branch_or_pr:` `system-by-dave@a7b73d18`
  - `done_when:` The September consolidation spec in `system-by-dave` and the September UX and screenflow audit in Notion each open with a superseded note naming the current source.
  - `notes:` Both predate the current console. Repository half done Dec 29. Left: the superseded note on the Notion audit page, which needs Dave to say Notion may be edited. Notion half done Dec 29 with Dave's OK: a superseded note at the top names the current sources. Original text unchanged. Read back.

- [x] **Q-035** — (P2) Settle the two roadmaps
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:31:17-05:00`
  - `lease_until:` `2026-12-29T09:31:17-05:00`
  - `branch_or_pr:` `37eb839`
  - `done_when:` One roadmap is named as governing, and the other says so.
  - `notes:` needs Dave: say which governs, the A0 to A6 phases or the 46 of 50 venue neutral ledger. Decided Dec 29, easy to change: this queue governs the work, the 50 item venue neutral plan governs acceptance, and the A0 to A6 phases are history. Recorded in docs/roadmap.md. The Notion pages are not updated yet.

## Phase 8 — Journeys still partial or unproven (added Jan 1, 2027)

Source: the open rows in [`docs/user-journeys.md`](docs/user-journeys.md). Outside the holds on Signal Path, the Field Kit and the anticipatory UX features.

- [x] **Q-048** — (P2) Let the tech rider use the stage plot saved in this browser
  - `status:` `done`
  - `claimed_by:` `claude:cloud-thread`
  - `claimed_at:` `2027-01-01T23:12:01-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `d2ba217`
  - `done_when:` In Show Ops, a button fills the rider from the plot saved by StagePlotter without a file, never changes that plot, and explains a missing, empty or unreadable plot. A browser test proves it with a plot made in StagePlotter.
  - `notes:` Journey 14. Same pattern as the saved Audio plan button. Files: `apps/show-ops/src/TechRider.tsx`, `scripts/av_tech_rider.test.mjs`, the `av/` build. Done January 2, 2027: 10 of 10 release jobs passed in [run 53246900376](https://github.com/DaveHomeAssist/avbydave/actions/runs/53246900376) and the button is in the live console build.

- [x] **Q-049** — (P2) Prove the Show Timer stage view and the simple tools offline
  - `status:` `done`
  - `claimed_by:` `claude:cloud-thread`
  - `claimed_at:` `2027-01-01T23:15:19-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `99aebb7`
  - `done_when:` Browser checks that run on each push to main prove journey 12 (countdown, warning, danger and overrun states, stage view in and out) and journey 22 (Cue Sheet, Teleprompter, Show Timer, StagePlotter, Learn and Equipment Lab reopen offline after one visit). Any defect found is fixed.
  - `notes:` Journeys 12 and 22 had no or partial automated proof. Chromium only; not a physical phone result. Defect found and fixed: five tools never saved themselves for offline use on a direct first visit. Learn is saved by a visit to any tool, not by opening only an article, to spare readers a download of about 15 MB. Done January 2, 2027: 10 of 10 release jobs passed in [run 53247867387](https://github.com/DaveHomeAssist/avbydave/actions/runs/53247867387).

- [x] **Q-050** — (P2) Measure the teleprompter's scroll, pause and pace
  - `status:` `done`
  - `claimed_by:` `claude:cloud-thread`
  - `claimed_at:` `2027-01-01T23:25:33-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `53f8054`
  - `done_when:` A browser check on each push to main types a script, plays it, and proves the text moves at the speed shown, holds still on pause, resumes from there and restarts at the top. Any defect found is fixed.
  - `notes:` Journey 9 proved only that Play starts the reader. Files: `scripts/probe_av_simple_tools.mjs`, `docs/user-journeys.md`. The reader moves at 60 px a second when it shows 60. No defect found. Done January 2, 2027: 10 of 10 release jobs passed in [run 53251555122](https://github.com/DaveHomeAssist/avbydave/actions/runs/53251555122).

- [x] **Q-051** — (P1) Update the two build packages with published security advisories
  - `status:` `done`
  - `claimed_by:` `claude:cloud-thread`
  - `claimed_at:` `2027-01-01T23:26:34-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `3491238`
  - `done_when:` `npm audit` reports 0 vulnerabilities, the checks pass, and the built files do not change.
  - `notes:` `ws` (high, 4 advisories) and `semver` (moderate), both build and test tools only. Lock file change. `ws` 8.23.4, `semver` 6.3.2, 0 advisories left. Done January 2, 2027: 10 of 10 release jobs passed in [run 53251555122](https://github.com/DaveHomeAssist/avbydave/actions/runs/53251555122).

- [x] **Q-052** — (P1) Let an offline update take over while a page is open
  - `status:` `done`
  - `claimed_by:` `claude:cloud-thread`
  - `claimed_at:` `2027-01-01T23:59:49-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `5b07acd`
  - `done_when:` After an interrupted update, an open page finishes the next one within its 45 second limit, and the show-site upgrade check passes however the timing falls.
  - `notes:` Found when that check failed in [run 53248136391](https://github.com/DaveHomeAssist/avbydave/actions/runs/53248136391), which released nothing. The page asked the old worker for its version every second, which kept it busy. In plain Chromium the old code stuck for over 50 seconds; now about 35 at worst, Chrome's own idle limit. Files: `js/av-offline.js`, `scripts/av_show_site.test.mjs`. Done January 2, 2027: 10 of 10 release jobs passed in [run 53251555122](https://github.com/DaveHomeAssist/avbydave/actions/runs/53251555122).

## Scheduled publishing

- [x] **Q-047** (P2) Publish the January 1 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2027-01-01T11:00:19-05:00`
  - `lease_until:` `2027-01-01T13:00:19-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/37`
  - `done_when:` Verify the homepage, January calendar, reader, source, search and story card on the AV site.
  - `notes:` 2027-01-01. Verified 066 on both sites, the source, channel swap, gray ramp and all 26 story files per site. Retired readers and card paths remain unavailable. [PR 37](https://github.com/DaveHomeAssist/avbydave/pull/37) merged at `bcea04ef92e0dcf664741c892eaac8b6481b379e`. [Pages 53165909593](https://github.com/DaveHomeAssist/avbydave/actions/runs/53165909593) passed. Confirmed the offline catalog upgrade.

- [ ] **Q-045** (P2) Publish the December 30 Field Note on the blog
  - `status:` `open`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` December 30, 2026. Preserve earlier Field Notes and all date gaps. Lock released January 1, 2027: the claim expired December 30, its branch is not on GitHub, and no December 30 note is published (065 is December 29, 066 is January 1). Left for the Field Notes publisher, who holds the authoring file: publish it late or drop it and keep the gap.

- [x] **Q-044** (P2) Publish the December 29 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2026-12-29T08:08:29-05:00`
  - `lease_until:` `2026-12-29T10:08:29-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/35`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` 2026-12-29. Verified 065 on both sites, including the interactive reader and all story hashes. [PR 35](https://github.com/DaveHomeAssist/avbydave/pull/35) merged as `9ed3d0d1efafd371c466eab9ccec3702afd474fe`.

- [x] **Q-041** (P2) Publish the December 28 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2026-12-28T08:04:36-05:00`
  - `lease_until:` `2026-12-28T10:04:36-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/avbydave/pull/31`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` 2026-12-28. Verified 064 on both sites, including the interactive reader and all story hashes. [PR 31](https://github.com/DaveHomeAssist/avbydave/pull/31) merged as `e14510e8a3b4752de145add0c3f90eb93fe9bac4`.

- [x] **Q-038** (P2) Publish the December 27 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2026-12-27T08:03:27-05:00`
  - `lease_until:` `2026-12-27T10:03:27-05:00`
  - `branch_or_pr:` `verify/avbd-field-note-063`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` 2026-12-27. Verified 063 on both sites, including the interactive reader and all story hashes. [PR 24](https://github.com/DaveHomeAssist/avbydave/pull/24) merged as `83441f3e1171a8c216209487a595d245520263cf`.

- [x] **Q-037** (P2) Publish the December 26 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2026-12-26T08:06:19-05:00`
  - `lease_until:` `2026-12-26T10:06:19-05:00`
  - `branch_or_pr:` `verify/avbd-field-note-062`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` 2026-12-26. Verified 062 on both sites, including the interactive countdown and all story hashes. [PR 23](https://github.com/DaveHomeAssist/avbydave/pull/23) merged as `4e32534397852c42f9cf16d0b85f5f509697f9c9`.

- [x] **Q-036** (P2) Publish the December 25 Field Note on the blog
  - `status:` `done`
  - `claimed_by:` `codex:air`
  - `claimed_at:` `2026-12-25T08:03:52-05:00`
  - `lease_until:` `2026-12-25T10:03:52-05:00`
  - `branch_or_pr:` `none`
  - `done_when:` Verify the homepage, calendar, interactive reader, search and card on the production site.
  - `notes:` Daily release for December 25, 2026. Keep earlier releases intact. Dropped, nothing published: the claim expired December 25 and the published record runs from December 24 (061) to December 26 (062), so the gap stays. The shared task list already says Dropped. Checked against `release.json` at `ea8b199`, January 1, 2027.

- [x] **Q-039** — (P1) Give live deploys their own concurrency queue
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-28T00:56:08-05:00`
  - `lease_until:` `2026-12-28T02:56:08-05:00`
  - `branch_or_pr:` `claude/deploy-concurrency`
  - `done_when:` Pull request checks can no longer cancel a waiting main deploy, every required check still gates the deploy, an older run cannot publish over a newer one, tests cover it, and a deploy is read back live.
  - `notes:` Done Dec 28 2026, 1:10 AM ET by claude:av-by-dave-thread in `714327ea01d488dba2f021c615fbb0c2e53362bd`. Only the `deploy` job queues now (`pages-deploy`, `queue: max`, never cancelled); checks share no group. `.github/scripts/pages_release_order.py` skips publishing when a newer main commit is already live. Deploy Pages run 52235703772 passed 10 of 10 jobs and live `sourceCommit` matches. A manual branch run (52235524758) checked at the same time as main deploys. Limits are in `docs/ci-checks.md`.

- [x] **Q-040** — (P1) Regression tests for whole show export and restore
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-28T01:11:06-05:00`
  - `lease_until:` `2026-12-28T03:11:06-05:00`
  - `branch_or_pr:` `5658060`
  - `done_when:` An invented show with every department restores to an independent expected state, and damaged, cut off or unsupported files and failed writes leave the saved show unchanged.
  - `notes:` Done Dec 28 2026 by claude:av-by-dave-thread in `5658060047efea5615eef9c296765ea1ab954c58`; Deploy Pages run 52237617122, live `sourceCommit` matches. Defect found and fixed: when storage filled up during a restore, the undo could fail and leave departments mixed, or leave the named show out of step. `restoreActiveShow` now changes both or neither. Tests: `apps/av-suite/src/showRestore.test.ts` (all departments, cut off, damaged, unsupported, full storage) and `test:av-whole-show-browser`. Not covered: the similar undo in `applyRecords`, used when switching shows.

- [x] **Q-042** — (P2) Cue Sheet tab labels clip at mid widths
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-29T01:50:00-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `05f7077 (#34)`
  - `done_when:` On `/cue-sheet.html` no tab label (e.g. "Connections") is clipped or overlapped from 1001 to 1279 px wide, tab height stays 44 px, and a browser check asserts it.
  - `notes:` From Dave's Dec 29 screenshot. Tabs share the row equally (`css/av-viewport.css:5`, `flex:1; min-width:0`) so "Connections" needs 101 px but gets 77 px at 1015 px. Not in scope: theme (screenshot matched a saved `light` preference; default is dark and correct), the small left shift in the screenshot (did not reproduce), under-12 px labels (Q-028). Done Dec 29 2026 by grokbot:tally: squash-merged #34 as `05f7077b0dec26a21262321ac809997d2627b7cc`. Deploy Pages run 52468604862 passed 10 of 10 jobs (finished 2:07 AM ET). Live `source.json` `sourceCommit` = `05f7077b`, matching the merge commit. Live browser check on `/cue-sheet.html` with a fresh profile, Connections selected: at 1015x1010, 1180x900 and 1440x900 all 12 tabs have scrollWidth <= clientWidth, tab height 44 px (45.2 px at 1440), document scrollWidth = clientWidth, no console errors, opens dark; at 390x844 the tab row is the dropdown (Connections selected), no overflow, no console errors. `/stage-plot.html` smoke check at 1180 and 1440: 200, no clipped tabs, no overflow, no console errors.

- [x] **Q-046** — (P1) Fix the flaky show-site cache upgrade test blocking Deploy Pages
  - `status:` `done`
  - `claimed_by:` `grokbot:tally`
  - `claimed_at:` `2026-12-31T08:05:00-05:00`
  - `lease_until:` `none`
  - `branch_or_pr:` `84d3d4b` (#36)
  - `done_when:` `scripts/av_show_site.test.mjs` "the interrupted upgrade completes" passes reliably, a push to main finishes Deploy Pages 10/10, and live `source.json` matches.
  - `notes:` Deploy Pages 52772620091 (Dec 30, on QUEUE-only commit 090ac7a) failed this assertion; ed894a4 passed with identical code, so it is a race, not a content defect. No re-run; fix the test or worker race. Done Dec 31 2026 by grokbot:tally. Root cause: Chrome left the new service worker in `waiting` after install, so the old cache generation stayed active; #36 (`84d3d4b`) posts `SKIP_WAITING` to an installed worker from `js/av-offline.js` and bumps the cache generation to `v20261231-show-site-upgrade`. Deploy Pages run 52987319778 on `84d3d4b` passed 10 of 10 jobs. Live `source.json` `sourceCommit` is `84d3d4b0a70c12dc32bdfd08f514fb5b0416cc3e`, matching the merge commit. Failure rate on the CI command: 12/15 before, 20/20 after.

## Held / later (not in this window unless Dave lifts the hold)
- Signal Path course (hold).
- Field Kit $12 launch (hold, pending signed-out Drive access). Checked Dec 23 2026 by claude:mickey: checkout is live at $12, and the download folder opens signed out with all 7 files, so that condition is met.
- Deleting leftover branches `verify/avbd-field-note-056/057/058`, `fix/equipment-lab-landscape-list` (needs Dave's yes).
- `system-by-dave` Field Notes file deletion (Matrix; needs Dave's deletion approval, see Q-005).

## Conflicts and notes
- LED viewing rule (B4): the Issues row says Dave must pick between the LED Wall Calculator rule and the Field Kit acuity rule, but `c56e7a09` (Dec 21, 8:58 PM ET, Claude) moved the LED Wall Calculator to the Field Kit acuity figure (pitch × 3438 mm). Not confirmed whether Dave chose that; flag, don't re-ask until checked.
- Out of Tally's lane, listed only: systembydave.com header/"moved" pages (Matrix), Throwline engine loading (3D bot).
- Capacity/ownership: no capacity stated in any source; the two-week fit is an estimate. Ownership: Tally for avbydave.com; Sentinel for the Vite patch; Matrix for `system-by-dave` files; the Field Notes publisher is an outside Codex task.

- [x] **Q-043** — (P1) Changing the open show must change everything or nothing
  - `status:` `done`
  - `claimed_by:` `claude:av-by-dave-thread`
  - `claimed_at:` `2026-12-29T07:43:52-05:00`
  - `lease_until:` `2026-12-29T09:43:52-05:00`
  - `branch_or_pr:` `42b27dd`
  - `done_when:` When browser storage fails while switching, creating or duplicating a named show, the saved departments, drafts and show list are exactly as they were, proven by a test that fails every write in turn.
  - `notes:` Found while closing Q-040. Before the fix, a failed switch left the list pointing at the new show with the old show's departments loaded, and the next sync could overwrite the new show. Done Dec 29: live as 7d1cee1, run 52525565831 passed 10 of 10.
