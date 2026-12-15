# avbydave.com

Source for https://avbydave.com (AV by Dave): the home page, the console at `/av/`,
the Field Kit, the Equipment Lab, the privacy policy and every AV tool page.

This repository builds and deploys the site itself. It was split out of
[DaveHomeAssist/system-by-dave](https://github.com/DaveHomeAssist/system-by-dave) on
2026-12-15 with the history of every file it kept. Commits before that date are the
system-by-dave history of those files, plus the earlier `Publish avbydave from ...`
artifact commits.

## Build and check

```sh
npm ci
npm run verify   # site staging check, AV Search index, Equipment Lab pins, unit tests
npm run build    # stages _sites/avbydave and checks it (sitemap, favicons, privacy, Field Kit, console entry)
npm run test:av-home-browser   # "Get behind the console" entry in a headless browser
```

`scripts/stage_domain_sites.mjs` turns the source into the published site:
`av-home/index.html` becomes `/`, and it adds the 404 page, robots.txt, the sitemap,
CNAME, the redirects in `scripts/domain-sites.json` and `source.json` (provenance).

## Deploy

`.github/workflows/pages.yml` runs the checks on every push and pull request. Pushes to
`main` stage the site and deploy GitHub Pages (custom domain avbydave.com).
