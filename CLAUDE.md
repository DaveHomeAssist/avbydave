Work queue: [`QUEUE.md`](QUEUE.md).
Claim protocol: [`docs/claim-protocol.md`](docs/claim-protocol.md).

# CLAUDE.md: AV by Dave

Project orientation for coding sessions in this repository. Read this file for what the repo is and how it ships, then read [`AGENTS.md`](AGENTS.md) for the execution contract.

## Scope

**AV by Dave** is Dave Robertson's public AV site: the home page, the console at `/av/`, the Field Kit, the Equipment Lab, Learn, Field Notes, and the other AV tool pages.

- Production: [avbydave.com](https://avbydave.com)
- Repository: `DaveHomeAssist/avbydave`
- Hosting: GitHub Pages from `main`, custom domain `avbydave.com`
- Split: this repository was split from [`DaveHomeAssist/system-by-dave`](https://github.com/DaveHomeAssist/system-by-dave) on 2026-12-15 and owns all of `avbydave.com`. `systembydave.com` and `housevideo.app` remain in `DaveHomeAssist/system-by-dave`.

This repository builds and deploys the site itself. Nothing that guards avbydave.com depends on `system-by-dave`.

## Architecture

- `av-home/index.html` is the public home page. Staging publishes it at `/`.
- The console lives at `/av/`. Source is `apps/av-suite/`; the committed build is `av/`. Department packs under `apps/` mount in that shell. Legacy family URLs such as `/av-video/` and `/front-office/` redirect into `/av/?app=...`.
- `js/sbd-registry.js` is the AV tool inventory: names, routes, storage keys, and offline assets.
- `scripts/domain-sites.json` lists the pages, assets, redirects, and storage keys this repository publishes. `scripts/stage_domain_sites.mjs` stages the site. `scripts/verify_published_site.mjs` checks the staged tree.
- Learn pages under `learn/` are generated from `data/kb/` by `scripts/build_kb.mjs`. Do not hand-edit those HTML files.
- Field Notes publish at `/blog/` from `demos/engineering-daily/`. See [`docs/engineering-daily.md`](docs/engineering-daily.md).
- Rehearsal Capture is a pinned viewer rebuilt by `scripts/build_rehearsal_capture.mjs`. See [`docs/rehearsal-capture.md`](docs/rehearsal-capture.md).
- The Field Kit price and Stripe Payment Link live in `js/sbd-launch-config.js`. The published price is $12.
- Privacy policy source is `docs/avbydave/privacy-policy.src`. Staging writes `privacy-policy.html` and the noindex `/privacy/` alias.
- Shared theme preference is `av-theme-mode.v1`. First visits open dark.

## Repository map

- `av-home/`: home page source
- `av/`: committed console build
- `apps/`: Vite/TypeScript sources for the console and department packs
- `field-kit/`, `equipment-lab/`, `learn/`, `ProjectorThrow/`, `rehearsal-capture/`: public product surfaces
- `js/`, `css/`: shared browser runtime, registry, theme, and rail
- `scripts/`: staging, generators, verifiers, and browser probes
- `docs/`: CI notes, Field Notes publishing, Rehearsal Capture, and focused contracts
- `.github/workflows/pages.yml`: Deploy Pages
- `QUEUE.md`: this repository's claim lock
- `docs/claim-protocol.md`: full cross-agent claim protocol

## Build, test, and CI

Use Node 24 (`.nvmrc`; Deploy Pages sets `node-version: 24`). Install with `npm ci`. Python 3 is required because `npm run verify` generates the AV Search sitemap through `scripts/gen_sitemap.py`.

```sh
npm ci
npm run verify   # staging check, AV Search index, Equipment Lab pins, Rehearsal Capture, Throwline, Learn, AV suite checks, unit tests
npm run build    # stages _sites/avbydave and checks sitemap, favicons, privacy, Field Kit, console entry
```

`npm run verify` runs `stage_domain_sites.mjs --check`, `sync_av_search.cjs --check`, `verify:equipment-lab`, `verify:rehearsal-capture`, `verify:throwline`, `verify:kb`, `verify:av`, and `test:unit`.

Pull requests against `main` run the `contract` job only: publisher-contract tests, Pages metadata probe, `npm run verify`, `npm run build`, `npm run test:av-home-browser`, and `npm run test:pixelforge-redirect`.

A push to `main` runs all 10 Deploy Pages jobs: `contract`, `site-browser`, `av-video`, `equipment-lab`, `panels`, `retained`, two `retained-consoles` matrix slices, `av-contracts`, and `deploy`. Those jobs include **Committed builds match their source** and the browser suites. `deploy` waits for every other job, then publishes GitHub Pages.

Manual `workflow_dispatch` on a branch runs the check jobs. Deploy runs only on `main`. See [`docs/ci-checks.md`](docs/ci-checks.md) and [`AGENTS.md`](AGENTS.md) for rebuild commands after source changes.

Live provenance is `https://avbydave.com/source.json` (`sourceRepository` is `DaveHomeAssist/avbydave`).

## Standing guardrails

- Merges and deploys are autonomous when green (Dave, Dec 15).
- Never remove analytics. Keep `js/sbd-events.js` and the `analytics` block in `js/sbd-launch-config.js` published.
- Never spend money, change pricing or billing (the Field Kit stays $12), delete branches or files destructively, or send external messages without Dave's yes. Leftover branch deletions need Dave's yes and stay `blocked`. Follow `QUEUE.md` and this file for that local rule. [`docs/claim-protocol.md`](docs/claim-protocol.md) remains the canonical protocol text.
- Never put `DaveRobertson9353@gmail.com` anywhere public. `avbydave@gmail.com` is the public contact.
- Every page links `favicon.svg`, `favicon.ico`, and `apple-touch-icon.png`.
- First visits default to dark. The shared preference key is `av-theme-mode.v1`. A saved choice still wins.
- No Frozen, WST, FMP, or venue content in public material.

## Where to look next

- Execution contract and rebuild table: [`AGENTS.md`](AGENTS.md)
- Human setup notes: [`README.md`](README.md)
- CI jobs and exceptions: [`docs/ci-checks.md`](docs/ci-checks.md)
- Claim, handoff, and completion: [`QUEUE.md`](QUEUE.md) and [`docs/claim-protocol.md`](docs/claim-protocol.md)
- npm scripts: [`package.json`](package.json)
