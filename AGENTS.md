Work queue: [`QUEUE.md`](QUEUE.md).
Claim protocol: [`docs/claim-protocol.md`](docs/claim-protocol.md).

# AGENTS.md: AV by Dave

Execution contract for agents that change, check, and release this repository. Read [`CLAUDE.md`](CLAUDE.md) for project orientation, then use this file for commands, CI, and guardrails.

## Scope

`DaveHomeAssist/avbydave` owns all of [avbydave.com](https://avbydave.com). It was split from [`DaveHomeAssist/system-by-dave`](https://github.com/DaveHomeAssist/system-by-dave) on 2026-12-15. `systembydave.com` and `housevideo.app` remain in `DaveHomeAssist/system-by-dave`. Do not apply that repository's workflows, publish paths, or leftover script names here.

This repository builds and deploys the site itself. `.github/workflows/pages.yml` (`Deploy Pages`) is the only GitHub Actions workflow.

## Claim work first

Claim queued work in [`QUEUE.md`](QUEUE.md) on `main` before starting it. Follow [`docs/claim-protocol.md`](docs/claim-protocol.md) for claim, handoff, block, and completion. Implement on a feature branch and open a pull request against `main`.

## Build, test, and CI

Use Node 24 (`.nvmrc`; Deploy Pages sets `node-version: 24`). Install with `npm ci`. Python 3 is required: `npm run verify` builds the AV Search index through `scripts/gen_sitemap.py`.

Local contract checks, matching the `contract` job after install:

```sh
npm ci
npm run verify
npm run build
```

`npm run verify` runs, in order:

- `node scripts/stage_domain_sites.mjs --check`
- `node scripts/sync_av_search.cjs --check`
- `npm run verify:equipment-lab`
- `npm run verify:rehearsal-capture`
- `npm run verify:throwline`
- `npm run verify:kb`
- `npm run verify:av`
- `npm run test:unit`

`npm run build` runs `node scripts/stage_domain_sites.mjs --out _sites` and `node scripts/verify_published_site.mjs _sites/avbydave`. Staging turns `av-home/index.html` into `/` and adds the 404 page, `robots.txt`, the sitemap, `CNAME`, the redirects in `scripts/domain-sites.json`, and `source.json`.

The `contract` job also runs:

- `python3 -m unittest discover -s .github/scripts -p 'test_*.py' -v`
- `python3 .github/scripts/pages_artifact_ready.py --probe-access`
- `npx playwright install --only-shell chromium`
- `npm run test:av-home-browser`
- `npm run test:pixelforge-redirect`

Pull requests against `main` run the `contract` job only. A push to `main` runs all 10 Deploy Pages jobs: `contract`, `site-browser`, `av-video`, `equipment-lab`, `panels`, `retained`, two `retained-consoles` matrix slices, `av-contracts`, and `deploy`. Those jobs include the **Committed builds match their source** steps and the browser suites. `deploy` waits for every other job, then stages `_sites/avbydave` and publishes GitHub Pages for `avbydave.com`.

A pull request that changes AV source can run the heavier jobs by hand: Actions, Deploy Pages, Run workflow on the branch. The deploy job runs only on `main`. Job details and known exceptions are in [`docs/ci-checks.md`](docs/ci-checks.md).

After changing generated surfaces, rebuild and commit any output CI diffs:

| Change | Rebuild | Where the build writes | CI "Committed builds match their source" |
| --- | --- | --- | --- |
| Console shell or a pack it bundles (`apps/av-suite/`, department packs) | `npm run build:av-suite` | `av/` | `av/` |
| Equipment Lab | `npm run build:equipment-lab` | `equipment-lab/` | `equipment-lab/` |
| Calculator | `npm run build:av-calculator` | `av-calculator/assets` | `av-calculator/` |
| AV Video, AV Audio, Show Ops, Show Control, Front Office, Lighting, Infrastructure, The Shop | matching `npm run build:*` | gitignored `apps/<app>/dist` fixtures | `av-video/`, `av-audio/`, `show-ops/`, `show-control/`, `front-office/`, `av-lighting/`, `infrastructure/`, `the-shop/` |
| Learn articles in `data/kb/` | `npm run build:kb` | `learn/` | covered by `npm run verify:kb` |
| Rehearsal Capture pin | `npm run build:rehearsal-capture` | `rehearsal-capture/`, `run-review/` | covered by `npm run verify:rehearsal-capture` |
| Searchable public routes, Field Notes, or plain search words (`data/av-search-plain-words.json`) | `npm run sync:av-search` | `av-search/catalog.json` | covered by `npm run verify` |

Retained browser probes serve the `apps/<app>/dist` fixtures. Department packs also ship inside the committed `av/` console build, so rebuild the suite after pack source changes. Do not hand-edit generated bundles, Learn pages, or Rehearsal Capture output. See [`docs/rehearsal-capture.md`](docs/rehearsal-capture.md) before changing that pin.

`js/sbd-registry.js` is the AV tool inventory. After adding or changing a cached asset, bump `SBD_REGISTRY.version` so `av-suite-worker.js` rolls its cache.

## Standing guardrails

- Merges and deploys are autonomous when green (Dave, Dec 15).
- Never remove analytics. Keep `js/sbd-events.js` and the `analytics` block in `js/sbd-launch-config.js` published.
- Never spend money, change pricing or billing (the Field Kit stays $12), delete branches or files destructively, or send external messages without Dave's yes. Leftover branch deletions need Dave's yes and stay `blocked`. Follow `QUEUE.md` and this file for that local rule. [`docs/claim-protocol.md`](docs/claim-protocol.md) remains the canonical protocol text.
- Never put `DaveRobertson9353@gmail.com` anywhere public. `avbydave@gmail.com` is the public contact.
- Every page links `favicon.svg`, `favicon.ico`, and `apple-touch-icon.png`.
- First visits default to dark. The shared preference key is `av-theme-mode.v1`. A saved choice still wins.
- No Frozen, WST, FMP, or venue content in public material.
